/** 積木商品：算價、必填與上限、上架檢查、製作單 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const win: any = {};
for (const f of ["kinds.js", "blocks.js"]) new Function("window", "document", readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8"))(win, {});
const mode = win.DSKinds.EXT.modes.custom;
const make = () => ({
  widthMm: 100, heightMm: 200, img: { id: "f1", w: 500, h: 1000 },
  lib: { colors: [{ id: "c1", name: "白", hex: "#ffffff", price: 0, active: true }, { id: "c2", name: "金", hex: "#c9992b", price: 30, active: true }], parts: [{ id: "p1", name: "掛勾", mm: 20, price: 45, color: "#cccccc", shape: "round", category: "掛勾", active: true }] },
  blocks: [
    { id: "b1", type: "color", name: "顏色", colors: ["c1", "c2"], img: null },
    { id: "b2", type: "engrave", name: "刻字", box: { x: 10, y: 10, w: 50, h: 10 }, max: 4, fonts: ["sans"], colors: ["c1"], price: 50, required: true, ph: "" },
    { id: "b3", type: "place", name: "掛勾", box: { x: 0, y: 100, w: 100, h: 50 }, parts: ["p1"], max: 2, snap: null, required: true },
    { id: "b4", type: "option", name: "容量", opts: [{ id: "o1", name: "小", price: 0 }, { id: "o2", name: "大", price: 80 }] },
  ] as any[],
});

test("積木商品：預設選第一項，必填未完成不能下單", () => {
  const cfg = make(), doc = mode.empty(cfg), r = mode.price(cfg, doc, 100);
  assert.equal(r.price, 100);
  assert.equal(r.issues.filter((i: any) => i.level === "error").length, 2);
});
test("積木商品：各積木的加價會加總；材料庫改價，所有商品一起變", () => {
  const cfg = make(), doc = mode.empty(cfg);
  Object.assign(doc.pick, { b1: "c2", b4: "o2" });
  doc.text.b2 = { t: "Coco" };
  doc.items.push({ id: "i1", b: "b3", part: "p1", x: 30, y: 120 }, { id: "i2", b: "b3", part: "p1", x: 60, y: 120 });
  const r = mode.price(cfg, doc, 100);
  assert.deepEqual([r.price, r.issues.length], [100 + 30 + 80 + 50 + 90, 0]);
  cfg.lib.parts[0]!.price = 50;
  assert.equal(mode.price(cfg, doc, 100).price, 360);
  const s = mode.sheet(cfg, doc);
  assert.ok(s.rows.some((x: any) => x[0] === "掛勾" && x[2] === 2));
  assert.ok(s.notes.some((x: string) => x.includes("Coco")));
});
test("積木商品：超過字數與數量上限會擋下", () => {
  const cfg = make(), doc = mode.empty(cfg);
  doc.text.b2 = { t: "太長的文字" };
  for (let i = 0; i < 3; i++) doc.items.push({ id: `i${i}`, b: "b3", part: "p1", x: 30, y: 120 });
  assert.equal(mode.price(cfg, doc, 100).issues.filter((i: any) => i.level === "error").length, 2);
});
test("積木商品：設定不完整不能上架；買家輸入的文字會跳脫", () => {
  const cfg = make();
  assert.deepEqual(win.DSBlocks.problems(cfg), []);
  cfg.blocks[0]!.colors = []; cfg.blocks[2]!.parts = []; cfg.blocks[3]!.opts = [];
  assert.equal(win.DSBlocks.problems(cfg).length, 3);
  const ok = make(), doc = mode.empty(ok); doc.text.b2 = { t: "<b>&" };
  assert.ok(mode.svg(ok, doc).includes("&lt;b&gt;&amp;"));
});
test("積木商品：關閉的圖層不計價、不列入製作單，也不算已完成必填", () => {
  const cfg = make(), doc = mode.empty(cfg);
  doc.text.b2 = { t: "Coco" };
  doc.items.push({ id: "i1", b: "b3", part: "p1", x: 30, y: 120, hide: true });
  const r = mode.price(cfg, doc, 100);
  assert.deepEqual([r.price, r.issues.map((i: any) => i.code)], [150, ["empty"]]);
  assert.ok(!mode.sheet(cfg, doc).rows.some((x: any) => x[0] === "掛勾"));
});
test("分層 SVG 的固定圖層：買家不用選、不計價、不列入製作單，但會畫出來", () => {
  const cfg = make(), img = { id: "line1", w: 100, h: 200, gain: 1 };
  const before = mode.price(cfg, mode.empty(cfg), 100), rows = mode.sheet(cfg, mode.empty(cfg));
  cfg.blocks.push({ id: "b9", type: "layer", name: "線條", box: { x: 0, y: 0, w: 100, h: 200 }, img, src: ["線條"] });
  const doc = mode.empty(cfg);
  assert.ok(!("b9" in doc.pick));
  assert.deepEqual(mode.price(cfg, doc, 100), before);
  assert.deepEqual(mode.sheet(cfg, doc), rows);
  assert.match(mode.svg(cfg, doc, {}), /line1/);
  const B = win.DSBlocks, x = { lib: cfg.lib, id: () => "n1", fonts: ["sans"] };
  const clean = B.cleanCfg(cfg, x), layer = clean.blocks.at(-1);
  assert.deepEqual([layer.type, layer.img.id, layer.src], ["layer", "line1", ["線條"]]);
  assert.equal(B.cleanCfg({ ...cfg, blocks: [{ id: "z", type: "layer", name: "空" }] }, x).blocks.length, 0, "沒有圖片的固定圖層不留");
  assert.ok(B.problems({ ...clean, lib: cfg.lib, blocks: [layer] }).some((t: string) => t.includes("尚未加入任何積木")), "只有固定圖層不能上架");
});
test("一起換色：跟隨的部位用同一色、只算一次價；對象不存在或互相跟隨時不生效", () => {
  const cfg = make(), im = { id: "f2", w: 10, h: 10 }, box = { x: 0, y: 0, w: 10, h: 10 };
  cfg.blocks = [{ id: "b1", type: "color", name: "左袖", colors: ["c1", "c2"], img: im, box }, { id: "b2", type: "color", name: "右袖", colors: ["c1", "c2"], img: im, box, with: "b1" }];
  const doc = mode.empty(cfg);
  Object.assign(doc.pick, { b1: "c2", b2: "c1" });
  assert.equal(mode.price(cfg, doc, 100).price, 130);
  assert.deepEqual(mode.sheet(cfg, doc).rows.map((r: any) => r[0]), ["左袖、右袖：金"]);
  const clean = (l: any[]) => win.DSBlocks.cleanCfg({ ...cfg, blocks: l }, { lib: cfg.lib, id: (p: string) => `${p}-new1`, fonts: ["sans"] }).blocks.map((b: any) => b.with);
  assert.deepEqual(clean(cfg.blocks), [undefined, "b1"]);
  assert.deepEqual(clean([{ ...cfg.blocks[0], with: "b2" }, cfg.blocks[1]]), [undefined, undefined]);
  assert.deepEqual(clean([cfg.blocks[1]]), [undefined]);
});
test("視角：同名部位跨視角一起換色、只算一次價；圖文區各面各自計價；配件不自動跟隨；製作單註明是哪一面", () => {
  const im = { id: "f2", w: 10, h: 10 }, box = { x: 10, y: 5, w: 80, h: 80 }, part = (id: string, name: string, more = {}) => ({ id, type: "color", name, colors: ["c1", "c2"], img: im, box, src: [name], ...more });
  const art = (id: string, price: number) => ({ id, type: "art", name: "圖文區", box: { x: 30, y: 25, w: 20, h: 20 }, shape: "rect", photo: true, words: true, stickers: true, price, max: 5 });
  const view = (vid: string, vname: string, blocks: any[], more = {}) => ({ vid, vname, vkind: "view", sized: true, widthMm: 100, heightMm: 100, img: im, blocks, ...more });
  const cfg: any = { ...make(), sized: true, vname: "正面", blocks: [part("b1", "衣身"), art("b2", 100)], more: [view("v1", "背面", [part("b3", "衣身"), art("b4", 150)]), view("v2", "吊牌", [part("b5", "衣身")], { vkind: "part", addon: false })] };
  const D = win.DSBlocks, doc = mode.empty(cfg);
  assert.deepEqual(Object.keys(doc.pick), ["b1", "b3", "b5"]);
  Object.assign(doc.pick, { b1: "c2", b3: "c1" });
  assert.equal(mode.price(cfg, doc, 0).price, 30);
  doc.items.push({ id: "i1", b: "b2", t: "A", mm: 5, x: 40, y: 35, font: "sans", c: "#000000" }, { id: "i2", b: "b4", t: "B", mm: 5, x: 40, y: 35, font: "sans", c: "#000000" });
  assert.equal(mode.price(cfg, doc, 0).price, 280);
  const sheet = mode.sheet(cfg, doc);
  assert.deepEqual(sheet.rows.map((r: any) => r[0]), ["衣身：金", "吊牌・衣身：白"]);
  assert.ok(sheet.notes[0].startsWith("【正面】商品實際尺寸 80 × 80 mm"));
  assert.ok(sheet.notes.some((n: string) => n.startsWith("【背面】")) && sheet.notes.some((n: string) => n.includes("距商品左 20、上 20 mm")));
  assert.ok(mode.svg(D.viewsOf(cfg)[1], doc).includes(">B</text>") && !mode.svg(cfg, doc).includes(">B</text>"));
  assert.deepEqual(D.problems(cfg), []);
  cfg.more[0].sized = false;
  assert.deepEqual(D.problems(cfg), ["背面尚未填寫商品實際寬度。"]);
  const again = D.cleanCfg(JSON.parse(JSON.stringify(cfg)), { lib: cfg.lib, id: (p: string) => `${p}-new1`, fonts: ["sans"] });
  assert.deepEqual(again.more.map((v: any) => [v.vid, v.vname, v.vkind, v.blocks.length]), [["v1", "背面", "view", 2], ["v2", "吊牌", "part", 1]]);
  assert.equal(D.cleanDoc(Object.assign(again, { lib: cfg.lib }), doc, ["sans"]).items.length, 2);
  cfg.more[0].blocks[0].solo = true;
  assert.equal(D.leadOf(cfg, cfg.more[0].blocks[0]), undefined);
});

test("文字的加工方式：加價、不合法的選擇退回第一種、雷射雕刻沒有顏色", async () => {
  const { B } = (await import("../src/blocks.js")) as any;
  if (!B) return;
  assert.equal(B.CRAFTS.laser.color, false);
  const b = { type: "engrave", crafts: [{ id: "embroidery", price: 120 }, { id: "laser", price: 80 }] };
  assert.equal(B.craftOf(b, { m: "laser" }).name, "雷射雕刻");
  assert.equal(B.craftOf(b, { m: "nope" }).id, "embroidery");
  assert.equal(B.craftOf({ type: "engrave" }, {}), undefined);
});

test("配件可加購：沒勾選不計價、不檢查、不列備料；勾選才計價；不認得的代號略過", () => {
  const im = { id: "f2", w: 10, h: 10 }, D = win.DSBlocks;
  const text = { id: "t1", type: "engrave", name: "名字", box: { x: 0, y: 0, w: 50, h: 20 }, max: 5, ph: "", fonts: ["sans"], colors: ["c1"], price: 10, required: true };
  const cfg: any = { ...make(), sized: true, blocks: [], more: [{ vid: "v9", vname: "吊牌", vkind: "part", price: 30, sized: true, widthMm: 50, heightMm: 50, img: im, blocks: [text] }] };
  const off = mode.empty(cfg), on = D.cleanDoc(cfg, { ...off, add: ["v9", "hack"], text: { t1: { t: "Coco", font: "sans" } } }, ["sans"]);
  assert.deepEqual(mode.price(cfg, off, 100), { price: 100, issues: [] });
  assert.ok(mode.sheet(cfg, off).notes.some((n: string) => n.startsWith("未加購：吊牌")));
  assert.deepEqual(on.add, ["v9"]);
  assert.equal(mode.price(cfg, on, 100).price, 140);
  assert.deepEqual(mode.sheet(cfg, on).rows.map((r: any) => r[0]), ["加購配件：吊牌"]);
  assert.equal(mode.price(cfg, { ...on, text: {} }, 100).issues[0].code, "empty");
  const again = D.cleanCfg(JSON.parse(JSON.stringify(cfg)), { lib: cfg.lib, id: (p: string) => `${p}-n`, fonts: ["sans"] });
  assert.deepEqual([again.more[0].addon, again.more[0].price], [true, 30]);
});
