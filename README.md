# kazumi-sync-worker

給 [Kazumi](https://github.com/Predidit/Kazumi) 使用的最小 WebDAV 伺服器，部署於 Cloudflare Workers，資料存放於 Cloudflare R2。

## 部署

Github 部署需要設定：

| 名稱                    | 說明                                                           |
| ----------------------- | -------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare API Token                                           |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Account ID                                          |

Cloudflare 部署無需設定

## 設定

WebDAV 帳密存在 Cloudflare 端：

```bash
pnpm wrangler secret put DAV_USERNAME
pnpm wrangler secret put DAV_PASSWORD
```

`wrangler.jsonc` 綁定 R2 bucket（binding 名稱 `SYNC_BUCKET`，bucket 名稱 `kazumi-sync`）。

## 防爬蟲

Cloudflare 網域規則：

```
not (
  http.request.method eq "OPTIONS" and http.request.uri.path eq "/"
  or starts_with(http.request.uri.path, "/kazumiSync/")
     and http.request.method in {"PROPFIND" "MKCOL" "PUT" "GET" "DELETE" "MOVE" "OPTIONS"}
)
```
