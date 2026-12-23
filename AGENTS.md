# AGENTS.md

> kazumi-sync-worker 規範來源。改動本專案前必讀；新增 `src/lib` 組件必須回填 §9 登記表。

## 1. 目標與範圍

Cloudflare Workers 上的最小 WebDAV 伺服器，供 Kazumi 客戶端以 R2 儲存同步資料。
只實作 Kazumi 實際會用的方法：`OPTIONS`（ping 與每次 GET/PUT 前的探測）、`PROPFIND`（readDir）、`GET`（read2File）、`PUT`（writeFromFile）、`MKCOL`（mkdir）、`DELETE`（remove）、`MOVE`（rename，`.cache`→正式檔）。
不實作：`COPY`/`LOCK`/`REPORT`/`SEARCH`/`PATCH`、管理 API、多租戶、Web UI、自動化測試套件。

## 2. 通訊規則

1. 不會的問題必須上網搜尋（優先官方文件與原始碼），禁止憑空猜測 API 行為。
2. 禁止胡編亂造：不確定的行為（狀態碼、R2 對 `/` 結尾 key 的處理）先查證再寫。
3. 禁止浪費時間試錯：同一錯誤嘗試兩次仍失敗就停下搜尋或詢問使用者。

## 3. 編碼規則

- 註釋只解釋「為什麼」或不尋常之處；禁止逐行翻譯、廢話註釋、大段說明。
- 可複用組件必須抽出 `src/lib/`；`src/index.ts` 只做「解析→鑑權→分派→回應」；`src/routes/**` 只呼叫 lib。
- `src/lib/r2/**` 是唯一可呼叫 R2 binding 的地方；`src/lib/auth/**` 是唯一可讀 Secrets 的地方。
- TypeScript `strict`，禁 `any`；套件管理只用 pnpm；不引入 Web 框架（PROPFIND/MKCOL/MOVE 非標準 method）。
- 5xx 記錄結構化日誌（method、path、status、duration），不得記錄 Authorization 或密碼；錯誤回應禁止 HTML。

## 4. 客戶端契約（webdav_client 1.2.2）

| 方法     | 必須回                 | 陷阱                                                                                      |
| -------- | ---------------------- | ----------------------------------------------------------------------------------------- |
| OPTIONS  | 200 + `DAV: 1,2`       | 不得碰 R2                                                                                 |
| PROPFIND | 207 multistatus        | 第一個 response 必須是「自己」且含 `<D:collection/>`，否則客戶端丟 `xml parse error(405)` |
| GET      | 200 + `Content-Length` | 客戶端會 `int.parse` content-length                                                       |
| PUT      | 200/201/204            | 客戶端送出前先 `OPTIONS` + `MKCOL` 父目錄                                                 |
| MKCOL    | 201                    | **不可回 409**（客戶端會逐層補建父目錄）                                                  |
| DELETE   | 200/204/404            | 404 視為成功                                                                              |
| MOVE     | 201/204                | `Destination` 為完整 URL；**不可回 409**                                                  |

- 鑑權：客戶端首個請求不帶 `Authorization` → 必須回 `401` + `WWW-Authenticate: Basic realm="..."`，客戶端才改用 Basic 重試（每個 Client 只多 1 次請求）。只處理 401/302，**不要回 302**。
- PROPFIND XML：每個 `propstat` 只能有一個 `status`（含 `200`）；`prop` 需有 displayname/resourcetype/getcontentlength/getcontenttype/getetag/getlastmodified；`getlastmodified` 須 RFC1123（`Wed, 21 Oct 2015 07:28:00 GMT`）；`href` 需 percent-encode，客戶端取最後一段當檔名比對。
- 固定開銷（無法由伺服器消除）：每次 GET 前 1 次 OPTIONS、每次 PUT 前 1 次 OPTIONS + 1 次 MKCOL；發佈一個檔案 = `DELETE tmp`→`PUT tmp`→`DELETE dest`→`MOVE`。

## 5. R2 儲存模型

- 路徑與 key 一對一：`/kazumiSync/x` → `kazumiSync/x`；僅允許 `/kazumiSync` 子樹，其餘 `403`。
- 目錄 = 以 `/` 結尾的 0-byte marker 物件（`httpd/unix-directory`）；key 佈局：`kazumiSync/`、`kazumiSync/history/`、`kazumiSync/history/changes/`、`kazumiSync/history/snapshot.json`、`kazumiSync/history/changes/<deviceId>.jsonl`、`kazumiSync/danmakuShield/<md5>.json`、`kazumiSync/{collectibles,collectchanges,histories}.tmp`、`kazumiSync/*.cache`。
- `PROPFIND` = 單次 `list(prefix)`（不帶 delimiter）＋由 key 前綴合成直屬子項（剩餘含 `/` → 子目錄去重）。
- 目錄存在 = 有 marker 或底下有物件；皆無 → 404（客戶端 `readDir` 拋錯屬預期）。
- `MKCOL` = 冪等寫 marker，回 201。`PUT` 寫 `httpMetadata.contentType: application/octet-stream`；`GET` 回 Content-Type/Length、`ETag`（`httpEtag`）、`Last-Modified`（`uploaded`）。

## 6. 請求與 R2 操作數優化

| 情境     | 允許 R2 操作             | 做法                                                          |
| -------- | ------------------------ | ------------------------------------------------------------- |
| OPTIONS  | 0                        | 靜態回應                                                      |
| GET      | 1                        | `bucket.get`                                                  |
| PUT      | 1（MKCOL 快取未命中 +1） | MKCOL 結果快取於 isolate                                      |
| DELETE   | 1                        | `bucket.delete`（不存在也回 204/404）                         |
| MOVE     | 3                        | R2 binding 無 copy/rename：`get`→`put`→`delete`               |
| PROPFIND | 1                        | 單次 `list`，結果進 TTL 快取（10s），寫操作主動失效父目錄快取 |

禁止：為確認存在而額外 `head()`、同一請求重複 `list()`、OPTIONS 路徑碰 R2、快取無上限（須 TTL + 筆數上限）。

## 7. 鑑權與安全

- 只支援 HTTP Basic（Digest 需 nonce 管理且客戶端實作受限）。帳密為 **Cloudflare Workers Secrets**：`DAV_USERNAME`、`DAV_PASSWORD`（明文），以 `wrangler secret put` 設定；**不得**經 Actions 傳遞、不得寫在 `vars`/程式碼/Git。
- 比對：帳密各自 SHA-256 後做 byte-wise 常數時間比較（XOR 累積），避免時序洩漏。
- 未通過一律 `401` + `WWW-Authenticate: Basic realm="kazumi-sync"`。
- 路徑：percent-decode 後拒絕 `..`、`.`、空 segment、控制字元 → 400；越過 `/kazumiSync` → 403（執行階段會先折疊 `..`，多數情況直接落到 403）；`MOVE` 的 `Destination` 同樣檢查。
- 單檔上限 32 MiB（`Content-Length` 與實際讀取雙重檢查）→ 413。方法白名單外 → 405 + `Allow`。`OPTIONS` 也要鑑權。

## 8. 架構與指令

```
src/index.ts            # 請求→鑑權→分派→回應
src/types.ts            # Env
src/routes/dav.ts       # 方法白名單與分派
src/routes/handlers/    # options|propfind|get|put|delete|mkcol|move（薄）
src/lib/{auth,paths,r2,dav,cache}/ + src/lib/http.ts
```

指令：`pnpm dev`（wrangler dev --local，預設 :8787，用 `.dev.vars` 帳密）、`pnpm typecheck`、`pnpm lint`、`pnpm format`、`pnpm deploy`。

## 9. src/lib 登記表（新增組件必回填）

| 元件                                           | 路徑                      | 職責                                                            |
| ---------------------------------------------- | ------------------------- | --------------------------------------------------------------- |
| parseDavPath                                   | lib/paths/parse.ts        | pathname → 安全 DavPath（解碼、拒絕 `..`/控制字元、前綴白名單） |
| toR2Key / parentDirKey / parseDestinationPath  | lib/paths/mapping.ts      | DavPath ↔ R2 key 映射、父目錄 key、Destination 解析             |
| verifyBasicAuth                                | lib/auth/basic.ts         | Basic 解析 + SHA-256 + 常數時間比對                             |
| sha256Hex / hexToBytes                         | lib/auth/hash.ts          | SHA-256 hex 雜湊與轉 bytes                                      |
| constantTimeEqual                              | lib/auth/constant-time.ts | 等長緩衝常數時間比較                                            |
| toDavEntry / toCollectionEntry / encodeDavPath | lib/dav/entry.ts          | R2Object → WebDAV 資源描述、href 編碼                           |
| buildMultistatus                               | lib/dav/multistatus.ts    | 產生客戶端可解析的 207 XML                                      |
| listDirectory                                  | lib/r2/list.ts            | 單次 list 合成直屬子項，回 self/entries                         |
| getObject / putObject / deleteObject           | lib/r2/objects.ts         | R2 物件讀寫刪薄封裝                                             |
| moveObject                                     | lib/r2/move.ts            | get→put→delete 實作 rename                                      |
| TtlCache                                       | lib/cache/ttl-cache.ts    | isolate 內 TTL 快取（上限 + 失效 API）                          |
| listingCache / knownDirectories                | lib/cache/registry.ts     | 共用快取實例                                                    |
| davResponse / isDavMethod                      | lib/http.ts               | 回應組裝與方法白名單                                            |
