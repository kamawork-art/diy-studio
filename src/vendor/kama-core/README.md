# core 1.0.0：共用小函式

只用 Web 標準 API（`crypto.subtle`、`Headers`），沒有相依。

| 函式 | 用途 |
|---|---|
| `escapeHtml(v)` | 放進 HTML 前跳脫（文字與屬性都適用） |
| `sha256(s)` | 回十六進位字串（async） |
| `timingSafeEqual(a, b)` | 固定時間比對字串或位元組 |
| `sameOrigin(headers)` | 規範第十節第 15 點的同站檢查（`Sec-Fetch-Site`，沒有就比 `Origin` 與 `Host`） |
| `assertPrefix(prefix, who?)` | 資料表前綴只准 `[a-z_][a-z0-9_]*`，建表前呼叫；空字串放行 |
| `newId(bytes?)` | 隨機十六進位編號 |

## 怎麼接
```ts
import { assertPrefix, escapeHtml } from './shared/core/index.js';
const p = assertPrefix(opts.prefix, 'mymodule');   // 之後才能拼進 SQL
```
複製：`node tools/kama-shared.mjs copy core 1.0.0 <系統資料夾>`。

## 規矩
- **新模組一律用這裡的**；舊模組下次出新版時順手換，不為此重發版。
- 要新增函式先確認至少兩個模組在用，並補測試。
