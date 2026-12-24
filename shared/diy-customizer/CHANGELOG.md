# CHANGELOG

## 0.3.0（2026-12-24）
- 新圖層：形狀 `shape`（含版型照片位置 `slot`）、`qr`；照片加裁切、外形、外框、重複鋪滿；文字加字距、行距、粗體、對齊、陰影、多行（外框改用字級倍數 `strokeEm`，取代 `strokeWidthMm`）；每面可設底色 `background`。
- 新檔 `shapes.ts`、`templates.ts`（12 款版型）、`filters.ts`；`tileOffsets()`；檢查新增 `empty_slot`。

## 0.2.0（2026-12-21）
- 圖片圖層加 `origAssetId`（去背前的原圖）。

## 0.1.0（2026-12-21）
- 第一版：疊圖與串珠兩種模式。
