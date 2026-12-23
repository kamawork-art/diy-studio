# DIY 工作室（diy-studio）

DIY 客製商店：買家在帆布袋上疊圖片和文字、或一顆一顆排串珠手鍊，下單後交給外包廠商製作出貨。
規劃書在專案文件 `claude/DIY商店-規劃文件（待確認）.md`，負責對話 **#F1 DIY 商店**。

## 現在這版（0.2.0，測試用）
- **不串會員登入**（使用者 12-20 決定，全部測完再接）：買家一律訪客；後台與廠商後台用管理密碼。
- 買家：商品列表 → 商品頁選款式 → 設計器（疊圖：上傳、**貼圖**、**去背**（點背景去掉、橡皮擦、還原筆刷，都在瀏覽器裡做）、拖曳、縮放、旋轉、翻轉、濾鏡、透明度、文字橫排／直排／弧形、復原、正背面；串珠：選珠子、排順序、字母珠、手圍、繩子扣頭、照片吊牌、長度量尺）→ 購物車 → 結帳（收件、寄送、付款、客製商品與上傳內容兩項同意）→ 訂單頁（查詢碼只顯示一次）→ 查訂單。
- 後台：總覽、訂單（改狀態照固定路線、取消退款要寫原因、指定廠商、物流單號、產生印刷檔、組裝單）、產品（視角、白胚、印刷區、禁印區、款式、可做的廠商）、串珠零件（含一次建字母珠）、貼圖（一次上傳多張、分類、上下架）、廠商（每家自己的檔案格式）、設定（運費、免運、付款期限、條款文字）、操作紀錄。
- 廠商後台：只看分給自己的訂單、下載印刷檔與組裝單、回報開始製作與出貨（要物流單號）。
- 綠界：有設金鑰才啟用（付款表單、伺服器通知驗簽、重複通知只處理一次、金額不符不改狀態、電子地圖選門市）。沒設時付款由後台確認、門市由買家自己填。
- 付款期限過了自動取消並加回庫存（Vercel Cron 每小時，要 `CRON_SECRET`）。
- 金額、長度、庫存一律在伺服器重算；印刷檔由伺服器依設計稿產生（文字用瀏覽器依印刷解析度畫好的透明 PNG）。

## 環境變數（使用者自己在 Vercel 設，不寫進程式或文件）
| 名稱 | 必要 | 說明 |
|---|---|---|
| `DATABASE_URL`（或 Neon 整合的 `POSTGRES_URL`） | ✓ | PostgreSQL |
| `ADMIN_PASSWORD` | ✓ | 管理密碼，至少 12 字；沒設就關閉後台 |
| `SESSION_SECRET` | ✓ | 至少 32 字的亂碼 |
| `CRON_SECRET` | 建議 | 付款逾期自動取消的排程用 |
| `BLOB_READ_WRITE_TOKEN` | 選 | 有設就把圖片放 Vercel Blob，沒設放資料庫（測試用） |
| `ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV` | 選 | 綠界；`ECPAY_STAGE=false` 才是正式環境 |
| `PUBLIC_BASE_URL` | 選 | 給綠界回呼用的網址，沒設用目前網址 |

## 本機
```sh
npm ci
DATABASE_URL=postgres://… ADMIN_PASSWORD=… SESSION_SECRET=… npx tsx src/dev.ts
TEST_DATABASE_URL=postgres://… npm test     # 沒設資料庫時只跑純函式測試
```

## 可點擊原型
`prototype/`：假資料、不用伺服器的單頁原型，設計器直接用 `public/` 的正式程式。
```sh
npx tsx prototype/build.ts          # 產生 prototype/dist/index.html，再更新 Artifact
npx tsx prototype/build.ts --local  # 本機測試用（不連外）
```

## 結構
- `shared/diy-customizer/`：設計器模組（設計稿格式、幾何與品質檢查、串珠長度價格、組裝單、清理不信任的輸入）。之後要放進別的系統。
- `shared/shop-core/`：商店核心（訂單狀態路線、運費、訂單編號、綠界）。
- `src/`：網站（Hono 4、伺服器產生畫面）；`public/`：設計器前端、樣式。
- 共用模組（`kama-shared.json`）：theme 1.9.0、layout 1.6.0、core 1.0.0、photo 1.0.0、audit 1.0.0；Bootstrap 5.3.8。
