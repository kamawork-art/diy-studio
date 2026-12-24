# audit 模組 v1.0.1（kama-shared）

共用的**操作紀錄**：誰、什麼時候、對哪筆資料、做了什麼、改前 → 改後。規則正本是專案文件 `claude/分工與協作規範.md` 第十節第 29 點（#A-19），畫面照 `claude/共用介面模式.md` 第三節第 10、11 點。這個模組從人寵舒途（pet-travel）抽出來，人寵舒途是第一個換上的系統。

- 存在**系統自己的資料庫**，表名前綴可以自己設。
- **只能新增**：畫面沒有修改、刪除的按鈕或路由。資料庫有觸發器擋修改、刪除和清空，只有兩種例外：
  - 保留期限到了，刪掉舊紀錄。
  - 刪帳號時把名字換掉（只能改名字，紀錄本身保留）。
- 用管理密碼做的事，記成「管理密碼」；系統自動做的事，記成「系統」。
- 密碼、金鑰、權杖不記，電話、Email、地址、身分證這類只留末幾碼。
- 後台查詢頁左邊是列表（依日期分組）、右邊是內容；可以篩選人、資料種類、日期、關鍵字，也可以匯出 CSV。

## 檔案
| 檔案 | 內容 | 依賴 |
|---|---|---|
| `core.ts` | 型別、誰做的（`userActor`／`passwordActor`／`systemActor`）、遮蔽（`redact`）、改前改後比對（`diff`）、資料層介面、記憶體版資料層 | 無 |
| `audit.ts` | 記錄器 `createAudit`：遮蔽 → 比對 → 寫入；保留期限 `purgeExpired` | 無 |
| `schema.ts` | 建表 SQL `auditSchemaSql({ prefix })`（可重複執行；含觸發器） | 無 |
| `store.ts` | SQL 資料層 `sqlAuditStore({ query, prefix })`：只吃一個 `query(sql, params)` | 無 |
| `csv.ts` | `toCsv`（BOM、一個欄位變更一列、擋公式注入）、`formatTime`（台灣時間） | 無 |
| `ui.ts` | 畫面 HTML（Bootstrap 5.3.8＋kama-theme；版面 class 和 admin 模組一樣是 `bpane`／`btree`）、`AUDIT_CSS` | 無 |
| `hono.ts` | `mountAudit(app, …)`：`GET /admin/audit`、`GET /admin/audit/export.csv` | `hono` |
| `index.ts` | 全部匯出 | |
| `test/audit.test.ts` | 測試（有 `TEST_DATABASE_URL` 時也測 PostgreSQL） | `pg`、`hono` |

模組不用 Node 專用功能，測試會檢查這一點。

## 怎麼接（以 Hono＋`pg` 為例）
1. **建表**：在系統原本的遷移裡（交易＋諮詢鎖）執行 `auditSchemaSql({ prefix: 'xxx_' })`。會建表 `xxx_audit_entries`、函式 `xxx_audit_guard()` 和兩個觸發器。
2. **記錄器**：
   ```ts
   import { createAudit, sqlAuditStore, userActor, passwordActor } from '../shared/audit/index.js';
   export const audit = createAudit({
     store: sqlAuditStore({ query: (sql, p) => pool.query(sql, p), prefix: 'xxx_' }),
     entityTypes: {
       item: { label: '項目', fields: { name: '名稱', status: '狀態' }, hide: ['memo'], mask: ['phone'], keep: ['address'] },
       role: { label: '角色' },
     },
     retentionDays: 730, // 不設＝一直保留
   });
   ```
   測試或示範模式改用 `memoryAuditStore()`。
3. **誰做的**：用自己帳號登入的寫 `userActor(帳號編號, 名字)`，管理密碼救急寫 `passwordActor()`，排程或系統自動做的寫 `systemActor('每日整理')`。
4. **記一筆**：改資料的地方，改之前先讀舊資料，改完再寫：
   ```ts
   await audit.record({ actor, action: '修改基本資料', entity: { type: 'item', id: item.id, label: item.name }, before: old, after: next });
   await audit.record({ actor, action: '整批確認', entity: { type: 'item' }, summary: '12 筆改為已確認' }); // 不針對一筆
   ```
   - `before`／`after` 可以直接放整個物件。模組會先遮蔽，再逐欄比對，只記有變的欄位。新增時不給 `before`，刪除時不給 `after`。
   - 改前和改後完全一樣，而且沒有說明時，不會記（回傳 `null`）。
   - 一個值最多記 500 字（`redact.maxLength` 可以改）。
5. **後台頁**：`mountAudit(app, { audit, path: '/admin/audit', page: (c, title, body) => 系統的後台外框(c, title, body), entityUrl: (type, id) => …可選 })`。
   - 權限由系統自己擋，例如 admin 模組的 `rules` 加 `['GET', /^\/admin\/audit/, 'audit.view']`。
   - 系統沒有 admin 模組的 `ADMIN_CSS`，或沒有 layout 模組時，把 `AUDIT_CSS` 放進頁面。
6. **保留期限**：在每天的排程裡呼叫 `await audit.purgeExpired()`。
7. **刪帳號**：`await audit.store.anonymizeActor(帳號編號, '已刪除的成員')`。這只換名字，紀錄本身保留。

## 遮蔽規則
- **整個值不記**（顯示「（不記錄）」），符合下面任一條就不記：
  - 欄位名稱符合 `password`、`secret`、`token`、`api_key`、`authorization`、`cookie`、`credential`、`private_key`、`session`、`otp`、`pin`、`hash`。
  - 值本身看起來像權杖：JWT、`Bearer …`、很長的十六進位或 base64。
  - 資料種類設定了 `hide` 的欄位。
- **只留末幾碼**：欄位名稱符合 `phone`、`mobile`、`tel`、`email`、`address`、`id_number`、`national_id`、`passport`、`line_user`、`birthday`、`bank`、`account_no`，或資料種類設定了 `mask` 的欄位。
  - 例子：`0912345678` → `•••5678`；Email 只留第一個字和網域：`o•••@example.com`。
- 名稱像個資、其實是公開資訊的欄位（例如店家地址），在資料種類設定 `keep: ['address']` 就照實記。
- 不記的欄位有改時，紀錄會寫「（不記錄）→（不記錄）」，讓人知道改過，但看不到內容。
- 欄位名稱的判斷可以用 `redact.secretKey`、`redact.piiKey` 換掉。

## 資料庫為什麼擋得住
- 觸發器 `xxx_audit_guard()` 會在修改、刪除時檢查一個只在**同一個指令**有效的開關（`set_config(…, true)`）。只有 `purge`、`anonymizeActor` 這兩個指令會打開它，連線池裡的其他指令打不開。
  - 換名字時只准改 `actor_name`，改到別的欄位就擋下來。
  - `TRUNCATE` 也會擋。
- 資料庫擁有者還是可以停用觸發器、刪表，所以要更嚴的話，給網站用的資料庫角色只開 `INSERT`、`SELECT`（紀錄表要用的 `UPDATE`、`DELETE` 照樣受觸發器限制）。

## 換上時的注意事項
- 舊的紀錄要搬過來的話，用 `store.insert` 一筆一筆寫，`changes` 給空陣列、舊的摘要放 `summary`。舊表先不要刪，退回上一版時才用得到。
- 退回方式：Vercel 立即退回上一個部署。新表留著不影響舊版。
- 驗收（寫在 PR 說明）：
  - 改一筆資料後，紀錄有正確的改前 → 改後。
  - 用管理密碼做的事記成「管理密碼」。
  - 密碼、權杖不會出現在紀錄裡。
  - 直接對資料庫下 `UPDATE`／`DELETE` 會被擋。
  - 篩選人、資料種類、日期都正確，CSV 用 Excel 打開中文正常。
  - 375／768／1280 寬度都沒有左右捲動。
