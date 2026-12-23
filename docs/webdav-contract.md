# WebDAV 客戶端契約

Kazumi 使用 Dart 套件 [`webdav_client`](https://pub.dev/packages/webdav_client) 1.2.2，伺服器實作必須滿足下列硬性期待，否則同步會直接失敗。

## 請求流程

Kazumi 發佈一個檔案（`WebDavRemoteFileCommitter.replaceFile`）時的固定序列：

```
DELETE  <dest>.cache        # 不存在時忽略
PUT     <dest>.cache
DELETE  <dest>
MOVE    <dest>.cache → <dest>   (Destination: 完整 URL, Overwrite: T)
```

讀取一個檔案時：`OPTIONS <path>` → `GET <path>`。

因此 `OPTIONS` 必須永遠回 `200` 且不得觸碰 R2；`MOVE` 不得回 `409`（客戶端收到 `409` 會逐層 `MKCOL` 補建父目錄，放大請求數）。

## 狀態碼

| 方法       | 接受                  | 說明                                    |
| ---------- | --------------------- | --------------------------------------- |
| `OPTIONS`  | `200`                 | 需 `DAV: 1, 2`、`Allow`                 |
| `PROPFIND` | `207`                 | WebDAV `multistatus` XML                |
| `GET`      | `200`                 | 需 `Content-Length`                     |
| `PUT`      | `200` / `201` / `204` |                                         |
| `MKCOL`    | `201` / `405`         | `405` 代表已存在，客戶端視為成功        |
| `DELETE`   | `200` / `204` / `404` | `404` 視為成功                          |
| `MOVE`     | `201` / `204` / `207` | `412` 代表目的地已存在且 `Overwrite: F` |

## 鑑權

客戶端初始為 `NoAuth`，第一個請求必定不帶 `Authorization`。伺服器必須回：

```
401 Unauthorized
WWW-Authenticate: Basic realm="kazumi-sync"
```

客戶端讀到 `Basic` 後改用 Basic 並重試原請求，因此每個 Client 生命週期只多一次請求。客戶端只處理 `401` 與 `302`，其餘 4xx 直接拋錯。

## PROPFIND 回應格式

客戶端解析規則（`xml.dart`）：

- 第一個 `<D:response>` 必須是「自己」且 `resourcetype` 含 `<D:collection/>`，否則丟出 `xml parse error(405)`。
- 每個 `<D:propstat>` 只能有一個 `<D:status>`，文字需含 `200`。
- `<D:prop>` 需提供 `displayname`、`resourcetype`、`getcontentlength`、`getcontenttype`、`getetag`、`getlastmodified`。
- `getlastmodified` 必須是 RFC 1123 格式（`Wed, 21 Oct 2015 07:28:00 GMT`），客戶端只解析以 `gmt` 結尾的六段格式。
- `href` 需 percent-encode；客戶端取其最後一段作為檔名，用來比對 `collectibles.tmp` 等名稱。

範例：

```xml
<?xml version="1.0" encoding="utf-8"?>
<D:multistatus xmlns:D="DAV:">
  <D:response>
    <D:href>/kazumiSync/history/</D:href>
    <D:propstat>
      <D:prop>
        <D:displayname>history</D:displayname>
        <D:resourcetype><D:collection/></D:resourcetype>
        <D:getcontentlength>0</D:getcontentlength>
        <D:getcontenttype>httpd/unix-directory</D:getcontenttype>
        <D:getetag>"9f2c..."</D:getetag>
        <D:getlastmodified>Wed, 23 Dec 2026 10:00:00 GMT</D:getlastmodified>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>
</D:multistatus>
```
