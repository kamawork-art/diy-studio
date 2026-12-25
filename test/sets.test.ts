/** 素材庫：預設與獨立建立、套用到商品、刪除（要 TEST_DATABASE_URL） */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.js";
import { B } from "../src/blocks.js";
import { createDb, migrate } from "../src/db.js";
import { getProduct, listParts, listStickers, priceDesign } from "../src/shop.js";
import { pickParts, pickStickers } from "../src/sets.js";

const url = process.env.TEST_DATABASE_URL, skip = !url;
let db: ReturnType<typeof createDb>, web: ReturnType<typeof createApp>["web"], cookie = "";
const post = async (path: string, form: Record<string, string | string[]> = {}) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(form)) for (const x of ([] as string[]).concat(v)) u.append(k, x);
  const r = await web.request(`http://localhost${path}`, { method: "POST", body: u, headers: { cookie, "sec-fetch-site": "same-origin", "content-type": "application/x-www-form-urlencoded" } });
  const s = r.headers.getSetCookie().find((x) => x.startsWith("ds_admin="));
  if (s) cookie = s.split(";")[0]!;
  return decodeURIComponent(r.headers.get("location") ?? String(r.status));
};
const get = async (path: string) => { const r = await web.request(`http://localhost${path}`, { headers: { cookie } }); assert.equal(r.status, 200, path); return r.text(); };
const idOf = (loc: string) => loc.match(/lib=([^&]+)/)![1]!;

before(async () => {
  if (skip) return;
  db = createDb(url!);
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  web = createApp({ ADMIN_PASSWORD: "test-admin-password-123", SESSION_SECRET: "x".repeat(40) }, db).web;
  await post("/admin/login", { password: "test-admin-password-123" });
  await post("/admin/products/sample");
});
after(async () => { if (!skip) await db.end(); });

test("既有資料補欄位後一律屬於預設素材庫，重跑遷移不影響", { skip }, async () => {
  for (const t of ["ds_stickers", "ds_bead_parts", "ds_products"]) await db.query(`ALTER TABLE ${t} DROP COLUMN sets`);
  await migrate(db);
  await migrate(db);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM ds_stickers WHERE sets = '{default}'")).rows[0]!.n, 12);
  assert.deepEqual((await getProduct(db, { slug: "canvas-tote" }))!.sets, ["default"]);
});

test("貼圖素材庫：空白建立、挑選、套用到商品、改名、刪除", { skip }, async () => {
  const loc = await post("/admin/sets/sticker/new", { name: "貓咪系列" }), id = idOf(loc);
  assert.match(await post("/admin/sets/sticker/new", { name: "貓咪系列" }), /同名/);
  const all = await listStickers(db), [a, b] = all;
  await post(`/admin/sets/sticker/${id}/add`, { items: [a!.id, b!.id] });
  await post(`/admin/sets/sticker/${id}/add`, { items: [a!.id] });
  assert.deepEqual((await listStickers(db)).find((x) => x.id === a!.id)!.sets, ["default", id], "重複加入不會變兩份");
  // b 只留在自己的素材庫
  await post(`/admin/stickers/${b!.id}`, { lib: id, name: b!.name, category: b!.category, sort: "0", active: "1", sets: id });
  const tote = (await getProduct(db, { slug: "canvas-tote" }))!;
  assert.equal(pickStickers(await listStickers(db, true), tote.sets).length, 11, "獨立素材庫的貼圖不會出現在預設");
  await post(`/admin/sets/sticker/default/products`, {});
  await post(`/admin/sets/sticker/${id}/products`, { products: tote.id });
  const now = (await getProduct(db, { id: tote.id }))!;
  assert.deepEqual(now.sets, [id]);
  const design = await post(`/p/canvas-tote/design`);
  assert.match(design, /^\/design\//);
  assert.deepEqual((await getProduct(db, { slug: "bead-bracelet" }))!.sets, ["default"], "貼圖設定不影響串珠商品");
  assert.match(await get(`/admin/stickers?lib=${id}`), /貓咪系列/);
  await get("/admin/stickers?lib=new");
  await post(`/admin/sets/sticker/${id}`, { op: "save", name: "貓貓" });
  await post(`/admin/sets/sticker/${id}`, { op: "delete", name: "" });
  const left = await listStickers(db);
  assert.equal(left.length, 12, "刪除素材庫不會刪掉貼圖");
  assert.ok(left.every((x) => x.sets.join() === "default"));
  assert.equal(left.find((x) => x.id === b!.id)!.active, false, "只屬於它的貼圖移到預設並停用");
  assert.deepEqual((await getProduct(db, { id: tote.id }))!.sets, ["default"], "只用這個素材庫的商品改回預設");
  assert.match(await post("/admin/sets/sticker/default", { op: "delete" }), /404/, "預設素材庫不能刪");
});

test("串珠素材庫：帶入預設、獨立零件、繩子扣頭沿用預設、至少留一個", { skip }, async () => {
  const full = idOf(await post("/admin/sets/bead/new", { name: "全部", from: "default" }));
  const total = (await listParts(db)).length;
  assert.equal((await listParts(db)).filter((x) => x.sets.includes(full)).length, total);
  assert.equal((await listParts(db)).length, total, "帶入不會多出一份，庫存只有一份");
  const own = idOf(await post("/admin/sets/bead/new", { name: "琉璃" }));
  await post("/admin/beads/new", { lib: own, sets: own, kind: "bead", name: "琉璃珠", length_mm: "10", price: "20", color: "#336699", active: "1" });
  await post("/admin/beads/letters", { lib: own, chars: "AB", length_mm: "7", price: "10" });
  const b = (await getProduct(db, { slug: "bead-bracelet" }))!;
  const before = pickParts(await listParts(db, true), b.sets);
  assert.ok(!before.some((x) => x.name === "琉璃珠"), "預設素材庫看不到");
  await post(`/admin/sets/bead/default/products`, {});
  assert.deepEqual((await getProduct(db, { id: b.id }))!.sets, ["default"], "串珠商品至少留一個素材庫");
  await db.query("UPDATE ds_products SET sets = $2 WHERE id = $1", [b.id, [own]]);
  const p = (await getProduct(db, { id: b.id }))!, parts = pickParts(await listParts(db, true), p.sets);
  assert.deepEqual([...new Set(parts.map((x) => x.kind))].sort(), ["bead", "clasp", "cord", "letter"]);
  assert.equal(parts.filter((x) => x.kind === "letter").length, 2);
  const glass = parts.find((x) => x.name === "琉璃珠")!, cord = parts.find((x) => x.kind === "cord")!, clasp = parts.find((x) => x.kind === "clasp")!;
  const doc = (beadId: string) => ({ mode: "beads", cordId: cord.id, claspId: clasp.id, wristMm: 160, slots: Array(17).fill({ beadId }) }) as any;
  assert.ok(!(await priceDesign(db, p, doc(glass.id), null)).issues.some((i) => /unavailable|目前無法/.test(i.code + i.message)));
  const other = before.find((x) => x.kind === "bead")!;
  assert.ok((await priceDesign(db, p, doc(other.id), null)).issues.some((i) => i.level === "error"), "沒開放的素材庫，伺服器會擋");
  for (const u of ["/admin/beads", `/admin/beads?lib=${own}`, `/admin/beads?lib=${own}&new=1`, `/admin/beads?id=${glass.id}`, "/admin/beads?lib=new", `/admin/products/${b.id}`]) await get(u);
});

test("換圖積木：尺寸可自訂，取消鎖定比例會拉伸並存得住", () => {
  const lib = { colors: [], parts: [] }, img = { id: "f1", w: 100, h: 50, gain: 1 };
  const cfg = B.cleanCfg({ widthMm: 200, heightMm: 200, img, blocks: [{ id: "b1", type: "swap", name: "口袋", box: { x: 10, y: 20, w: 73.5, h: 41 }, stretch: true, opts: [{ id: "o1", name: "A", price: 0, img }] }] }, { lib, id: () => "n", fonts: [] });
  assert.deepEqual([cfg.blocks[0].box, cfg.blocks[0].stretch], [{ x: 10, y: 20, w: 73.5, h: 41 }, true]);
  delete cfg.blocks[0].stretch;
  assert.equal(B.cleanCfg(cfg, { lib, id: () => "n", fonts: [] }).blocks[0].stretch, false, "舊商品維持鎖定比例");
});

test("二次編輯：接續草稿、購物車修改取代原項目、不能動別人的", { skip }, async () => {
  const p = (await getProduct(db, { slug: "canvas-tote" }))!;
  const jar = (guest: string) => async (path: string, o: { form?: Record<string, string>; json?: unknown; method?: string } = {}) =>
    web.request(`http://localhost${path}`, { method: o.method ?? (o.form || o.json ? "POST" : "GET"), headers: { cookie: `ds_guest=${guest}`, "sec-fetch-site": "same-origin", "content-type": o.json ? "application/json" : "application/x-www-form-urlencoded" }, body: o.json ? JSON.stringify(o.json) : o.form ? new URLSearchParams(o.form) : undefined });
  const me = jar("a".repeat(32)), other = jar("b".repeat(32));
  await db.query("UPDATE ds_products SET active = true WHERE id = $1", [p.id]);
  const variant = p.variants[0]!.id;
  const start = async (form: Record<string, string>) => (await me("/p/canvas-tote/design", { form })).headers.get("location")!.split("/")[2]!;
  const blank = await start({ variant });
  assert.ok(!(await (await me("/p/canvas-tote")).text()).includes("繼續上次的設計"), "空白稿不算");
  const doc = (color: string) => ({ schemaVersion: 1, mode: "print", productId: p.id, views: (p.config as any).views.map((v: any, i: number) => ({ viewId: v.id, printAreaId: v.printArea.id, layers: [], ...(i ? {} : { background: color }) })) });
  assert.equal((await me(`/api/designs/${blank}`, { method: "PUT", json: { doc: doc("#ff0000"), variantId: variant } })).status, 200);
  assert.ok((await (await me("/p/canvas-tote")).text()).includes("繼續上次的設計"));
  assert.equal(await start({ resume: "1" }), blank, "接續同一份");
  assert.notEqual(await start({ variant }), blank, "開始設計仍是新的一份");

  assert.equal((await me(`/api/designs/${blank}/cart`, { json: { doc: doc("#ff0000"), variantId: variant, qty: 2 } })).status, 200);
  const line = (await db.query("SELECT id, design_id FROM ds_cart_items WHERE owner = $1", ["a".repeat(32)])).rows[0]!;
  assert.equal((await other(`/cart/${line.id}`, { form: { op: "edit" } })).headers.get("location"), "/cart", "別人不能修改");
  const loc = (await me(`/cart/${line.id}`, { form: { op: "edit" } })).headers.get("location")!;
  const html = await (await me(loc)).text();
  assert.equal((await me(loc)).headers.get("cache-control"), "no-store", "按上一頁不會拿到舊草稿");
  assert.match(html, /data-cart="更新購物車" data-qty="2"/);
  const did = loc.split("/")[2]!.split("?")[0]!;
  assert.notEqual(did, line.design_id, "改的是另一份，購物車的先不變");
  assert.equal((await me(`/api/designs/${did}/cart`, { json: { doc: doc("#00ff00"), variantId: variant, qty: 5, cart: line.id } })).status, 200);
  const rows = (await db.query("SELECT i.id, i.qty, d.doc FROM ds_cart_items i JOIN ds_designs d ON d.id = i.design_id WHERE i.owner = $1", ["a".repeat(32)])).rows;
  assert.equal(rows.length, 1, "取代，不是多一項");
  assert.deepEqual([rows[0]!.id, rows[0]!.qty, rows[0]!.doc.views[0].background], [line.id, 5, "#00ff00"]);
  const theirs = (await other("/p/canvas-tote/design", { form: { variant } })).headers.get("location")!.split("/")[2]!;
  await other(`/api/designs/${theirs}/cart`, { json: { doc: doc("#0000ff"), variantId: variant, cart: line.id } });
  assert.equal((await db.query("SELECT qty FROM ds_cart_items WHERE id = $1", [line.id])).rows[0]!.qty, 5, "帶別人的代號也換不掉");
});
