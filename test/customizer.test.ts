import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkLayers,
  cleanBeadDesign,
  cleanPrintDesign,
  convexOverlap,
  effectiveDpi,
  layerCorners,
  printPixelSize,
  summarizeBeads,
  textToLetterBeads,
  assemblySheet,
  type BeadCatalog,
  type ImageLayer,
  type PrintArea,
} from "../shared/diy-customizer/src/index.js";

const area: PrintArea = { id: "a", x: 0, y: 0, widthMm: 200, heightMm: 200, bleedMm: 3, minDpi: 150, printDpi: 300, noPrintZones: [{ x: 0, y: 0, width: 200, height: 10 }] };
const img = (o: Partial<ImageLayer> = {}): ImageLayer => ({ id: "i1", type: "image", assetId: "f1", pixelWidth: 2400, pixelHeight: 2400, filters: [], cx: 100, cy: 100, widthMm: 100, heightMm: 100, rotationDeg: 0, flipX: false, flipY: false, opacity: 1, ...o });

test("旋轉 90 度後四個角正確", () => {
  const c = layerCorners({ cx: 0, cy: 0, widthMm: 20, heightMm: 10, rotationDeg: 90 });
  assert.deepEqual(c.map((p) => [Math.round(p.x), Math.round(p.y)]), [[5, -10], [5, 10], [-5, 10], [-5, -10]]);
});

test("重疊判斷：貼邊不算、交叉算", () => {
  const a = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  const b = a.map((p) => ({ x: p.x + 10, y: p.y }));
  const d = a.map((p) => ({ x: p.x + 5, y: p.y + 5 }));
  assert.equal(convexOverlap(a, b), false);
  assert.equal(convexOverlap(a, d), true);
});

test("解析度：2400px 放 100mm ≈ 609 dpi；放 500mm 會警告", () => {
  assert.equal(Math.round(effectiveDpi(img())!), 610);
  const issues = checkLayers({ ...area, noPrintZones: [] }, [img({ widthMm: 500, heightMm: 500 })]);
  assert.ok(issues.some((i) => i.code === "low_resolution"));
  assert.ok(issues.some((i) => i.code === "partly_outside"));
});

test("壓到禁印區是錯誤；完全在外面是錯誤；在裡面沒問題", () => {
  assert.ok(checkLayers(area, [img({ cy: 30, heightMm: 50 })]).some((i) => i.code === "no_print_zone" && i.level === "error"));
  assert.ok(checkLayers(area, [img({ cx: 600 })]).some((i) => i.code === "outside_area"));
  assert.deepEqual(checkLayers(area, [img({ cy: 110, heightMm: 80 })]), []);
});

test("印刷檔像素含出血：200mm＋6mm 在 300dpi ≈ 2433px", () => {
  assert.deepEqual(printPixelSize(area), { width: 2433, height: 2433 });
});

test("設計稿清理：數字夾在範圍內、壞圖層丟掉、未知欄位不留", () => {
  const d = cleanPrintDesign(
    { mode: "print", views: [{ viewId: "front", printAreaId: "a", layers: [img({ opacity: 9, rotationDeg: -90 }), { id: "x", type: "evil" }, { id: "t", type: "text", text: "  ", fontId: "sans" }], extra: 1 }] },
    "p1",
  )!;
  assert.equal(d.views[0]!.layers.length, 1);
  assert.equal(d.views[0]!.layers[0]!.opacity, 1);
  assert.equal(d.views[0]!.layers[0]!.rotationDeg, 270);
  assert.equal((d.views[0] as any).extra, undefined);
  assert.equal(cleanPrintDesign({ mode: "beads" }, "p1"), null);
});

test("去背：原圖代號留著；跟現在的圖一樣或格式不對就不留", () => {
  const mk = (o: Record<string, unknown>) => cleanPrintDesign({ mode: "print", views: [{ viewId: "front", printAreaId: "a", layers: [{ ...img(), ...o }] }] }, "p1")!.views[0]!.layers[0] as ImageLayer;
  assert.equal(mk({ assetId: "cut1", origAssetId: "f1" }).origAssetId, "f1");
  assert.equal(mk({ origAssetId: "f1" }).origAssetId, undefined);
  assert.equal(mk({ assetId: "cut1", origAssetId: "../etc" }).origAssetId, undefined);
});

const cat: BeadCatalog = {
  beads: new Map([
    ["b8", { id: "b8", name: "8mm", lengthMm: 8, priceTwd: 10, kind: "bead", stock: null, active: true }],
    ["la", { id: "la", name: "A", lengthMm: 7, priceTwd: 5, kind: "letter", glyph: "A", stock: 2, active: true }],
    ["off", { id: "off", name: "停用", lengthMm: 8, priceTwd: 10, kind: "bead", stock: null, active: false }],
  ]),
  cords: new Map([["c", { id: "c", name: "線", priceTwd: 0, active: true }]]),
  clasps: new Map([["k", { id: "k", name: "扣", lengthMm: 12, priceTwd: 30, active: true }]]),
};
const cfg = { basePriceTwd: 100, easeMinMm: 10, easeMaxMm: 25, maxSlots: 60, wristMinMm: 130, wristMaxMm: 210 };

test("串珠：長度剛好、價格加總", () => {
  // 160 手圍 → 要 170～185；扣頭 12＋20 顆 8mm＝172
  const d = cleanBeadDesign({ mode: "beads", cordId: "c", claspId: "k", wristMm: 160, slots: Array(20).fill({ beadId: "b8" }) }, "p")!;
  const s = summarizeBeads(d, cat, cfg);
  assert.equal(s.lengthMm, 172);
  assert.equal(s.priceTwd, 100 + 30 + 200);
  assert.deepEqual(s.issues, []);
});

test("串珠：太短、太長、停用、庫存不夠都會擋", () => {
  const base = { mode: "beads", cordId: "c", claspId: "k", wristMm: 160 };
  assert.ok(summarizeBeads(cleanBeadDesign({ ...base, slots: Array(5).fill({ beadId: "b8" }) }, "p")!, cat, cfg).issues.some((i) => i.code === "too_short"));
  assert.ok(summarizeBeads(cleanBeadDesign({ ...base, slots: Array(30).fill({ beadId: "b8" }) }, "p")!, cat, cfg).issues.some((i) => i.code === "too_long"));
  assert.ok(summarizeBeads(cleanBeadDesign({ ...base, slots: [{ beadId: "off" }] }, "p")!, cat, cfg).issues.some((i) => i.code === "bead_unavailable"));
  assert.ok(summarizeBeads(cleanBeadDesign({ ...base, slots: Array(3).fill({ beadId: "la" }) }, "p")!, cat, cfg).issues.some((i) => i.code === "out_of_stock"));
});

test("字母轉字母珠：不分大小寫、空白略過、沒有的字回報", () => {
  const r = textToLetterBeads("a A b", cat.beads.values());
  assert.deepEqual(r, { beadIds: ["la", "la"], missing: ["b"] });
});

test("組裝單：順序與備料數量", () => {
  const d = cleanBeadDesign({ mode: "beads", cordId: "c", claspId: "k", wristMm: 160, slots: [{ beadId: "b8" }, { beadId: "la" }, { beadId: "b8" }] }, "p")!;
  const s = assemblySheet(d, cat);
  assert.deepEqual(s.lines.map((l) => l.position), [1, 2, 3]);
  assert.deepEqual(s.counts.find((x) => x.beadId === "b8")?.count, 2);
});
