# kazumi-sync-worker

給 [Kazumi](https://github.com/Predidit/Kazumi) 使用的最小 WebDAV 伺服器，部署於 Cloudflare Workers，資料存放於 Cloudflare R2。

只實作 Kazumi 客戶端實際會呼叫的方法：`OPTIONS` / `PROPFIND` / `GET` / `PUT` / `MKCOL` / `DELETE` / `MOVE`。

## 目錄

- [本地開發](#本地開發)
- [部署](#部署)
- [設定](#設定)
- [資料佈局](#資料佈局)

## 本地開發

```bash
pnpm install
cp .dev.vars.example .dev.vars   # 填入 DAV_USERNAME / DAV_PASSWORD
pnpm dev                         # http://localhost:8787/
```

Kazumi 的 WebDAV 設定填入 `http://localhost:8787/` 與 `.dev.vars` 中的帳密即可。

指令：

| 指令             | 用途                                  |
| ---------------- | ------------------------------------- |
| `pnpm dev`       | 本地 Worker + 模擬 R2                 |
| `pnpm typecheck` | `tsc --noEmit`                        |
| `pnpm lint`      | ESLint                                |
| `pnpm format`    | Prettier 寫回                         |
| `pnpm deploy`    | 手動部署（正式環境走 GitHub Actions） |

## 部署

`main` 分支每次 push 都會觸發 `.github/workflows/deploy.yml`，透過 `cloudflare/wrangler-action@v4` 部署。

Repository **Settings → Secrets and variables → Actions** 需要設定：

| 名稱                    | 說明                                                           |
| ----------------------- | -------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare API Token（Workers Scripts:Edit + R2 Storage:Edit） |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Account ID                                          |

## 設定

WebDAV 帳密只存在 Cloudflare 端，不經由 GitHub Actions 傳遞：

```bash
pnpm wrangler secret put DAV_USERNAME
pnpm wrangler secret put DAV_PASSWORD
```

`wrangler.jsonc` 綁定 R2 bucket（binding 名稱 `SYNC_BUCKET`，bucket 名稱 `kazumi-sync`），並以 `secrets.required` 確保缺少密鑰時部署直接失敗。

## 資料佈局

WebDAV 路徑與 R2 key 一對一，僅開放 `/kazumiSync` 子樹；目錄以 `/` 結尾的 0-byte marker 物件表示。

```
kazumiSync/
├── collectibles.tmp
├── collectchanges.tmp
├── histories.tmp
├── danmakuShield/<md5>.json
└── history/
    ├── snapshot.json
    └── changes/<deviceId>.jsonl
```

細節見 `AGENTS.md` 與 `docs/webdav-contract.md`。
