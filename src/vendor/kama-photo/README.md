# 照片處理模組 photo 1.0.0

收使用者上傳的照片：**檢查、縮小、去掉拍攝資訊（含 GPS 位置）、存資料庫用的 JPEG**，以及送出時的安全標頭。

- 依據：#A-52（使用者 12-18 同意，從拉屎狗現有程式抽出）；#B3 寫、#A1 收。
- 相依：`sharp`（各系統自己 `npm i sharp`）。不連網、不碰資料庫、不碰 LINE、不用 Hono。
- 拉屎狗原本有 4 處各寫一份「大小、類型檢查」，現在都走這裡。

## 做什麼、不做什麼
| 做 | 不做 |
|---|---|
| 看**檔頭**認 JPG、PNG、WebP（不信瀏覽器填的類型；SVG、GIF、HTML 偽裝的都擋） | 不存檔、不產生網址（各系統自己存） |
| 依拍攝方向轉正、長邊縮到 1600（可改）、輸出 JPEG、去掉 EXIF | 不做浮水印、不轉 HEIC |
| 防解壓縮炸彈（原圖像素上限 5000 萬） | 不從網路下載（LINE 下載照片在 line-bot 的 `media.ts`） |
| 送出時 `nosniff`、固定內容類型、公開／私人快取 | 不判斷誰看得到（各系統自己擋） |

## 怎麼用
```ts
import { processUpload, photoErrorText, photoHeaders, shrinkPhoto } from './shared/photo/index.js';

// 1) 收表單上傳（最常用）：檢查＋縮小一次做完
const up = await processUpload(form.photo, { maxBytes: 4 * 1024 * 1024 });
if ('err' in up) {
  if (up.err !== 'empty') return fail(photoErrorText(up.err));   // 沒選檔案（empty）通常不算錯
} else {
  await save(up.photo);                                            // { mime: 'image/jpeg', data: Buffer }
}

// 2) 已經拿到位元組（例如從別的服務抓來的圖）：只縮小
const photo = await shrinkPhoto(buffer, { maxSide: 800, quality: 80 });

// 3) 從資料庫取出照片送給瀏覽器
return c.body(new Uint8Array(p.data), 200, photoHeaders(p.mime, { isPublic: false, maxAge: 3600 }));
```

## 錯誤代號
`empty`（沒選檔案）、`too_large`、`bad_type`（檔頭不是 JPG／PNG／WebP）、`broken`（打不開、像素太多）。`photoErrorText(code, maxMb)` 給一般人看得懂的中文。

## 換上時要檢查
1. 傳一張手機拍的照片：位置資訊不見、長邊 ≤ 1600。
2. 把 .txt 改名成 .jpg 上傳：被擋（`bad_type`）。
3. 不選檔案直接按送出：不報「照片錯誤」。
4. 私人照片的網址沒登入打不開、回應有 `x-content-type-options: nosniff`。

## 測試
`test/photo.test.ts`（拉屎狗 repo）：縮小與去 EXIF、檔頭判斷、各種上傳錯誤、注入縮小做法、送出標頭。
