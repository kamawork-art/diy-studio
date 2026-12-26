/** 積木商品的正式流程：匯入 → 上架檢查 → 買家設計 → 伺服器算價 → 下單 → 製作單、印刷檔；以及不可信任的輸入 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db.js";

const base = process.env.TEST_DATABASE_URL;
const skip = !base;
const ENV = { ADMIN_PASSWORD: "test-admin-password-123", SESSION_SECRET: "x".repeat(40) };
const schema = "custom_flow";
let db: ReturnType<typeof createDb>;
let web: ReturnType<typeof createApp>["web"];

function client() {
  const jar = new Map<string, string>();
  return async (path: string, o: { method?: string; form?: Record<string, string>; json?: unknown; body?: FormData } = {}) => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), "sec-fetch-site": "same-origin" });
    let body: any = o.body;
    if (o.form) body = new URLSearchParams(o.form);
    if (o.json !== undefined) (body = JSON.stringify(o.json)), headers.set("content-type", "application/json");
    const r = await web.request(`http://localhost${path}`, { method: o.method ?? (body ? "POST" : "GET"), headers, body });
    for (const s of r.headers.getSetCookie()) { const [k, ...v] = s.split(";")[0]!.split("="); jar.set(k!, v.join("=")); }
    return r;
  };
}
const png = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 4, background: { r: 200, g: 60, b: 40, alpha: 1 } } }).png().toBuffer();
const upload = async (c: ReturnType<typeof client>, kind: string, w = 800, h = 400) => {
  const fd = new FormData();
  fd.append("file", new Blob([new Uint8Array(await png(w, h))], { type: "image/png" }), "a.png");
  fd.append("kind", kind);
  return ((await (await c("/api/uploads", { body: fd })).json()) as any).id as string;
};
const sample = (n: string) => JSON.parse(readFileSync(new URL(`../prototype/samples/${n}.json`, import.meta.url), "utf8"));

before(async () => {
  if (skip) return;
  const root = createDb(base!);
  await root.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await root.query(`CREATE SCHEMA ${schema}`);
  await root.end();
  db = createDb(`${base}${base!.includes("?") ? "&" : "?"}options=-c%20search_path%3D${schema}`);
  web = createApp(ENV, db).web;
});
after(async () => { if (!skip) await db.end(); });

test("積木商品：從匯入到出貨資料", { skip }, async () => {
  const admin = client(), guest = client(), other = client();
  await admin("/admin/login", { form: { password: ENV.ADMIN_PASSWORD } });
  assert.equal((await db.query("SELECT count(*)::int AS n FROM ds_lib WHERE kind = 'color'")).rows[0]!.n, 18, "材料庫有起始顏色");

  // 匯入三款示範商品
  const ids: string[] = [];
  for (const n of ["1-刻字保溫瓶", "2-毛孩照片餐墊", "3-玄關鑰匙架"]) {
    const r = await admin("/admin/products/import", { json: sample(n) });
    assert.equal(r.status, 200, await r.clone().text());
    ids.push(((await r.json()) as any).next.split("/")[3].split("?")[0]);
  }
  assert.equal((await admin("/admin/products/import", { json: { type: "x" } })).status, 400);
  for (const p of ["/admin/products/new", "/admin/lib", `/admin/products/${ids[0]}`, `/admin/products/${ids[0]}?tab=design`]) assert.equal((await admin(p)).status, 200, p);
  assert.equal((await guest("/admin/products/import", { json: sample("1-刻字保溫瓶") })).status, 303, "沒登入不能匯入");

  // 上架
  for (const id of ids) {
    const p = (await db.query("SELECT * FROM ds_products WHERE id = $1", [id])).rows[0]!;
    assert.match((await admin(`/admin/products/${id}`, { form: { section: "basic", name: p.name, slug: p.slug, base_price: String(p.base_price), sort: "0", active: "1" } })).headers.get("location")!, /ok=/);
  }
  const home = await (await guest("/")).text();
  assert.equal((home.match(/class="ds-card /g) ?? []).length, 3);
  assert.match(home, /<svg/);

  // 沒完成設定的不能上架
  const blank = (await admin("/admin/products/new", { form: { mode: "custom", name: "空的" } })).headers.get("location")!.split("/")[3]!.split("?")[0]!;
  assert.match(decodeURIComponent((await admin(`/admin/products/${blank}`, { form: { section: "basic", name: "空的", base_price: "10", active: "1" } })).headers.get("location")!), /無法上架.*底圖/);
  assert.equal((await db.query("SELECT active FROM ds_products WHERE id = $1", [blank])).rows[0]!.active, false);

  // ── 餐墊：放照片與文字 ──
  const mat = (await db.query("SELECT * FROM ds_products WHERE id = $1", [ids[1]])).rows[0]!;
  const art = mat.config.blocks.find((b: any) => b.type === "art");
  const design = (await guest(`/p/${mat.slug}/design`, { form: { x: "1" } })).headers.get("location")!.split("/")[2]!;
  assert.equal((await guest(`/design/${design}`)).status, 200);
  assert.equal((await other(`/design/${design}`)).status, 404, "別人看不到");
  const pic = await upload(guest, "upload"), ras = await upload(guest, "text_raster", 600, 180), stolen = await upload(other, "upload");
  const cx = art.box.x + art.box.w / 2, cy = art.box.y + art.box.h / 2;
  const mk = (o: any = {}) => ({ mode: "custom", pick: {}, text: {}, items: [{ id: "a", b: art.id, x: cx, y: cy, rot: 0, img: pic, w: 9, h: 9, mm: 60, ...o }, { id: "t", b: art.id, x: cx, y: cy, rot: 15, t: "生日快樂", font: "round", c: "#d5322d", mm: 20, ras: { id: ras, f: 100 } }] });
  const put = await (await guest(`/api/designs/${design}`, { method: "PUT", json: { doc: mk() } })).json() as any;
  assert.equal(put.price, mat.base_price + art.price, "伺服器算價");
  assert.equal((await db.query("SELECT doc FROM ds_designs WHERE id = $1", [design])).rows[0]!.doc.items[0].w, 800, "圖片長寬以伺服器為準");
  const noRas = mk(); delete (noRas.items[1] as any).ras;
  assert.match(JSON.stringify(await (await guest(`/api/designs/${design}/cart`, { json: { doc: noRas } })).json()), /文字仍在處理中/);
  assert.equal((await guest(`/api/designs/${design}/cart`, { json: { doc: mk({ img: stolen }) } })).status, 400, "不能用別人的圖");
  assert.equal((await guest(`/api/designs/${design}/cart`, { json: { doc: mk({ img: ras }) } })).status, 400);
  assert.equal((await guest(`/api/designs/${design}/cart`, { json: { doc: mk(), qty: 2 } })).status, 200);

  // ── 保溫瓶：選顏色＋刻字 ──
  const cup = (await db.query("SELECT * FROM ds_products WHERE id = $1", [ids[0]])).rows[0]!;
  const eng = cup.config.blocks.find((b: any) => b.type === "engrave");
  const d2 = (await guest(`/p/${cup.slug}/design`, { form: { x: "1" } })).headers.get("location")!.split("/")[2]!;
  const long = "Q".repeat(200);
  await guest(`/api/designs/${d2}`, { method: "PUT", json: { doc: { mode: "custom", pick: { hack: "x" }, text: { [eng.id]: { t: long, font: "sans", ras: { id: ras, f: 100 } } }, items: [{ b: "none", part: "x" }] } } });
  const saved = (await db.query("SELECT doc FROM ds_designs WHERE id = $1", [d2])).rows[0]!.doc;
  assert.equal(saved.text[eng.id].t.length, eng.max, "超過字數截斷");
  assert.deepEqual([saved.items.length, saved.pick.hack], [0, undefined]);
  assert.equal((await guest(`/api/designs/${d2}/cart`, { json: { doc: { ...saved, text: { [eng.id]: { t: "Coco", font: "sans", ras: { id: ras, f: 100 } } } } } })).status, 200);
  assert.match(await (await guest("/cart")).text(), /Coco/);

  // ── 下單 ──
  await db.query("INSERT INTO ds_vendors (id, name, output) VALUES ('v1', '工廠甲', '{\"format\":\"png\",\"dpi\":300}')");
  const co = await guest("/checkout", { form: { name: "王小明", phone: "0912345678", email: "a@b.example", ship: "home", pay: "atm", agree_custom: "1", agree_content: "1", address: "測試市測試路一號二樓" } });
  assert.match(co.headers.get("location")!, /^\/orders\/DS/, decodeURIComponent(co.headers.get("location")!));
  const o = (await db.query("SELECT * FROM ds_orders")).rows[0]!;
  const items = (await db.query("SELECT * FROM ds_order_items ORDER BY qty DESC")).rows;
  assert.equal(o.subtotal, items.reduce((s, i) => s + i.unit_price * i.qty, 0));

  assert.match(await (await admin(`/admin/products/${ids[0]}?tab=design`)).text(), /id="ds-builder-boot"/, "積木設定頁打得開");
  // 快速名稱：記住、不重複、可刪除
  const nm = async (json: unknown) => (await (await admin("/admin/view-names", { json })).json()) as any;
  await nm({ kind: "part", name: " 緞帶 " });
  assert.deepEqual((await nm({ kind: "part", name: "緞帶" })).names.part, ["吊牌", "包裝", "提袋", "緞帶"]);
  assert.deepEqual((await nm({ kind: "part", name: "吊牌", remove: true })).names, { view: ["背面", "右側", "左側"], part: ["包裝", "提袋", "緞帶"] });
  assert.match((await nm({ kind: "part", name: " " })).error, /名稱/);

  // 下單後改材料與商品，舊訂單不變
  const color = items[1]!.product_snapshot.config.lib.colors[0];
  assert.ok(color && items[1]!.product_snapshot.config.lib.colors.length < 18, "快照只存用到的材料");
  await admin("/admin/lib", { json: { kind: "colors", item: { ...color, name: "改名了", price: 999 } } });
  await admin(`/admin/products/${ids[0]}/delete`, { method: "POST" });

  await admin(`/admin/orders/${o.id}/status`, { form: { to: "paid" } });
  await admin(`/admin/orders/${o.id}/fulfil`, { form: { vendor_id: "v1" } });
  for (const [i, files] of [[items[0]!, 1], [items[1]!, 1]] as const) {
    assert.match((await admin(`/admin/orders/${o.id}/items/${i.id}/print`, { method: "POST" })).headers.get("location")!, /ok=/);
    const spec = (await db.query("SELECT print_spec FROM ds_order_items WHERE id = $1", [i.id])).rows[0]!.print_spec;
    assert.equal(spec.files.length, files);
    const f = await admin(`/files/${spec.files[0].id}`);
    const meta = await sharp(Buffer.from(await f.arrayBuffer())).metadata();
    const b = i.product_snapshot.config.blocks.find((x: any) => x.id === (i === items[0] ? art.id : eng.id));
    assert.ok(Math.abs(meta.width! - (b.box.w / 25.4) * 300) <= 2, "印刷檔是實際尺寸");
    assert.equal((await guest(`/files/${spec.files[0].id}`)).status, 404, "買家拿不到印刷檔");
  }
  const sheet = await (await admin(`/admin/orders/${o.id}/items/${items[1]!.id}/assembly`)).text();
  assert.match(sheet, /製作單/); assert.match(sheet, /Coco/); assert.match(sheet, new RegExp(color.name)); assert.doesNotMatch(sheet, /改名了/);
  assert.match(await (await admin(`/vendor/v1/orders/${o.id}/items/${items[0]!.id}/assembly?format=csv`)).text(), /生日快樂/);
  assert.match(await (await admin(`/vendor/v1?id=${o.id}`)).text(), /檢視製作單/);
  assert.match(await (await admin(`/admin/orders?id=${o.id}`)).text(), /<svg/);
});

test("積木設定存檔：只存認得的欄位，圖片須為後台上傳；設定缺漏自動下架", { skip }, async () => {
  const admin = client(), guest = client();
  await admin("/admin/login", { form: { password: ENV.ADMIN_PASSWORD } });
  const p = (await db.query("SELECT * FROM ds_products WHERE name LIKE '%鑰匙%'")).rows[0]!;
  const cfg = p.config, url = `/admin/products/${p.id}/config`;
  assert.equal((await guest(url, { method: "PUT", json: { cfg } })).status, 303);
  const same = await (await admin(url, { method: "PUT", json: { cfg } })).json() as any;
  assert.deepEqual([same.ok, same.active, same.problems], [true, true, []]);
  assert.deepEqual((await db.query("SELECT config FROM ds_products WHERE id = $1", [p.id])).rows[0]!.config, cfg, "沒改就完全相同");
  const priv = await upload(guest, "upload");
  assert.equal((await admin(url, { method: "PUT", json: { cfg: { ...cfg, img: { ...cfg.img, id: priv } } } })).status, 400, "買家的圖不能當商品圖");
  const xss = structuredClone(cfg);
  xss.evil = "x"; xss.blocks[0].id = '"><script>'; xss.blocks[0].name = "<img src=x onerror=alert(1)>"; xss.blocks.push({ type: "__proto__" });
  await admin(url, { method: "PUT", json: { cfg: xss } });
  const now = (await db.query("SELECT config FROM ds_products WHERE id = $1", [p.id])).rows[0]!.config;
  assert.equal(now.evil, undefined);
  assert.match(now.blocks[0].id, /^[\w-]+$/);
  assert.doesNotMatch(await (await guest(`/p/${p.slug}`)).text(), /<img src=x/);
  const off = await (await admin(url, { method: "PUT", json: { cfg: { ...cfg, blocks: [] } } })).json() as any;
  assert.equal(off.active, false);
  assert.equal((await guest(`/p/${p.slug}`)).status, 404, "下架後買家看不到");
});

test("定期清理：只刪沒下單的舊草稿與沒人用的圖，訂單用到的留著", { skip }, async () => {
  const guest = client();
  const lone = await upload(guest, "upload"), before = (await db.query("SELECT count(*)::int AS n FROM ds_order_items")).rows[0]!.n;
  const orderPics = (await db.query("SELECT design_snapshot FROM ds_order_items")).rows.flatMap((r) => (r.design_snapshot.items ?? []).map((i: any) => i.img).filter(Boolean));
  assert.ok(orderPics.length);
  await db.query("UPDATE ds_files SET created_at = now() - interval '40 days', used = false WHERE owner IS NOT NULL");
  await db.query("UPDATE ds_designs SET updated_at = now() - interval '40 days'");
  const { app } = createApp(ENV, db);
  const r = await app.storage.cleanup();
  assert.ok(r.designs > 0 && r.files > 0);
  const left = new Set((await db.query("SELECT id FROM ds_files")).rows.map((x) => x.id));
  assert.equal(left.has(lone), false);
  for (const id of orderPics) assert.ok(left.has(id), "訂單的圖還在");
  assert.equal((await db.query("SELECT count(*)::int AS n FROM ds_order_items")).rows[0]!.n, before);
  assert.ok((await db.query("SELECT 1 FROM ds_files WHERE kind = 'blank'")).rows.length, "商品圖還在");
});

test("首次使用：入口找得到、說明缺哪個設定、範例一鍵上架", { skip }, async () => {
  const short = createApp({ ADMIN_PASSWORD: "short", SESSION_SECRET: "x".repeat(40) }, db).web;
  const page = await (await short.request("http://localhost/admin/login")).text();
  assert.match(page, /ADMIN_PASSWORD：長度不足/); assert.doesNotMatch(page, /SESSION_SECRET：/); assert.doesNotMatch(page, /short/);
  await db.query("DELETE FROM ds_products");
  const admin = client(), guest = client();
  assert.match(await (await guest("/")).text(), /href="\/login"[^>]*>登入/);
  const login = await (await guest("/login")).text();
  assert.match(login, /href="\/admin\/login"[^>]*>管理員救急登入/);
  await admin("/admin/login", { form: { password: ENV.ADMIN_PASSWORD } });
  assert.match(await (await admin("/admin/products")).text(), /建立並上架範例商品/);
  const r = await admin("/admin/products/sample", { form: { publish: "1" } });
  assert.match(decodeURIComponent(r.headers.get("location")!), /已建立並上架 \d+ 款/);
  const home = await (await guest("/")).text();
  assert.ok((home.match(/class="ds-card /g) ?? []).length >= 5);
  for (const slug of (home.match(/href="\/p\/[^"]+/g) ?? []).map((x) => x.slice(6))) assert.equal((await guest(slug)).status, 200, slug);
});

test("外觀：預設不載入樣式；套用後只有前台換，後台與管理密碼頁不變；訪客不能看也不能改", { skip }, async () => {
  const admin = client(), guest = client();
  await admin("/admin/login", { form: { password: ENV.ADMIN_PASSWORD } });
  assert.doesNotMatch(await (await guest("/")).text(), /appearance\.css/, "共用預設：不多載檔案");
  const page = await admin("/admin/look");
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /共用預設/);
  const nonce = html.match(/<script nonce="([^"]+)">/)![1]!;
  assert.ok(page.headers.get("content-security-policy")!.includes(`'nonce-${nonce}'`));

  assert.equal((await guest("/admin/look")).status, 303);
  await guest("/admin/look?op=apply", { form: { id: "default" } });
  assert.equal((await guest("/appearance.css?p=e30")).status, 403, "訪客不能預覽");

  const pick = html.match(/name="id" value="([a-z][a-z0-9-]+)"/g)!.map((x) => x.match(/value="([^"]+)"/)![1]!).find((x) => x !== "default")!;
  const r = await admin("/admin/look?op=apply", { form: { id: pick } });
  assert.equal(r.status, 303, await r.clone().text());
  const home = await (await guest("/")).text();
  assert.match(home, /\/appearance\.css\?v=/);
  assert.match(await (await guest("/login")).text(), /appearance\.css/, "登入頁算前台");
  for (const p of ["/admin", "/admin/look"]) assert.doesNotMatch(await (await admin(p)).text(), /<link[^>]+appearance\.css/);
  assert.doesNotMatch(await (await guest("/admin/login")).text(), /appearance\.css/);
  assert.equal((await guest(home.match(/\/appearance\.css\?v=[^"]+/)![0])).status, 200);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM ds_audit_entries WHERE entity_type = 'appearance'")).rows[0]!.n, 1, "有操作紀錄");

  const bad = await admin("/admin/look?op=css_apply", { form: { css: "@import url(https://x.example/a.css);" } });
  assert.equal(bad.status, 400);
  await admin("/admin/look?op=reset", { form: { x: "1" } });
  assert.doesNotMatch(await (await guest("/")).text(), /appearance\.css/);
});
