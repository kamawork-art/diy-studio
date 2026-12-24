/**
 * 整條流程（要本機 PostgreSQL：TEST_DATABASE_URL；沒設就略過）。
 * 範例資料 → 訪客設計帆布袋與串珠 → 購物車 → 結帳 → 後台確認付款、指定廠商、產生印刷檔 → 廠商開始製作、出貨 → 查訂單；
 * 另外測綠界通知：驗簽、重複通知只處理一次、金額不符不改狀態。
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db.js";
import { checkMacValue } from "../shared/shop-core/src/index.js";

const url = process.env.TEST_DATABASE_URL;
const skip = !url;
const ENV = { ADMIN_PASSWORD: "test-admin-password-123", SESSION_SECRET: "x".repeat(40), ECPAY_MERCHANT_ID: "0000000", ECPAY_HASH_KEY: "testkey000000000", ECPAY_HASH_IV: "testiv0000000000" };
let db: ReturnType<typeof createDb>;
let web: ReturnType<typeof createApp>["web"];

class Jar {
  c = new Map<string, string>();
  take(res: Response) {
    for (const s of res.headers.getSetCookie()) {
      const [kv] = s.split(";");
      const [k, ...v] = kv!.split("=");
      if (/max-age=0|expires=thu, 01 jan 1970/i.test(s)) this.c.delete(k!);
      else this.c.set(k!, v.join("="));
    }
  }
  header() {
    return [...this.c].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

async function req(jar: Jar, path: string, init: RequestInit & { form?: Record<string, string | string[]>; json?: unknown } = {}) {
  const headers = new Headers(init.headers);
  headers.set("cookie", jar.header());
  headers.set("sec-fetch-site", "same-origin");
  let body = init.body;
  if (init.form) {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(init.form)) for (const x of ([] as string[]).concat(v)) u.append(k, x);
    body = u;
    headers.set("content-type", "application/x-www-form-urlencoded");
  }
  if (init.json !== undefined) {
    body = JSON.stringify(init.json);
    headers.set("content-type", "application/json");
  }
  const res = await web.request(`http://localhost${path}`, { method: init.method ?? (body ? "POST" : "GET"), headers, body });
  jar.take(res);
  return res;
}

before(async () => {
  if (skip) return;
  db = createDb(url!);
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  web = createApp(ENV, db).web;
});
after(async () => {
  if (!skip) await db.end();
});

async function png(w: number, h: number) {
  return sharp({ create: { width: w, height: h, channels: 4, background: { r: 200, g: 60, b: 40, alpha: 1 } } }).png().toBuffer();
}
async function upload(jar: Jar, buf: Buffer, kind = "upload") {
  const fd = new FormData();
  fd.append("file", new Blob([new Uint8Array(buf)], { type: "image/png" }), "a.png");
  fd.append("kind", kind);
  const r = await req(jar, "/api/uploads", { method: "POST", body: fd });
  assert.equal(r.status, 200, await r.clone().text());
  return (await r.json()) as { id: string; width: number; height: number };
}

test("完整流程", { skip }, async () => {
  const admin = new Jar();
  const guest = new Jar();

  assert.equal((await req(guest, "/")).status, 200);
  assert.equal((await req(guest, "/admin")).status, 303, "沒登入不能進後台");

  // 後台登入（錯的密碼擋、對的進得去）
  assert.match((await req(admin, "/admin/login", { form: { password: "nope" } })).headers.get("location")!, /e=1/);
  assert.equal((await req(admin, "/admin/login", { form: { password: ENV.ADMIN_PASSWORD } })).headers.get("location"), "/admin");
  assert.equal((await req(admin, "/admin")).status, 200);

  // 跨站送出要擋
  const cross = await web.request("http://localhost/admin/products/sample", { method: "POST", headers: { cookie: admin.header(), "sec-fetch-site": "cross-site" } });
  assert.equal(cross.status, 403);

  // 範例資料＋兩家廠商
  await req(admin, "/admin/products/sample", { method: "POST" });
  await req(admin, "/admin/vendors/new", { form: { name: "印刷廠甲", format: "png", dpi: "300", fields: ["position", "name"], active: "1" } });
  await req(admin, "/admin/vendors/new", { form: { name: "串珠工坊乙", format: "pdf", dpi: "150", active: "1" } });
  const vs = (await db.query("SELECT id, name FROM ds_vendors ORDER BY name")).rows;
  const vPrint = vs.find((v) => v.name === "印刷廠甲")!.id;
  const vBead = vs.find((v) => v.name === "串珠工坊乙")!.id;
  await db.query("UPDATE ds_products SET active = true");
  const tote = (await db.query("SELECT id FROM ds_products WHERE slug = 'canvas-tote'")).rows[0]!.id;
  const bracelet = (await db.query("SELECT id FROM ds_products WHERE slug = 'bead-bracelet'")).rows[0]!.id;
  // 帆布袋兩家都能做、串珠只有乙
  await db.query("INSERT INTO ds_product_vendors VALUES ($1,$2),($1,$3),($4,$3)", [tote, vPrint, vBead, bracelet]);
  for (const p of ["/admin/products", `/admin/products/${tote}`, `/admin/products/${bracelet}`, "/admin/beads", "/admin/stickers", "/admin/vendors", "/admin/settings", "/admin/settings/shop", "/admin/settings/ai", "/admin/settings/services", "/admin/audit", "/vendor", `/admin/products/${tote}?tab=design`, `/admin/products/${bracelet}?tab=design`, `/admin/products/${tote}?tab=variants`]) {
    assert.equal((await req(admin, p)).status, 200, p);
  }
  // 0.3.0：產品與設定分段儲存，存一段不會動到另一段
  const cfgBefore = JSON.stringify((await db.query("SELECT config FROM ds_products WHERE id = $1", [tote])).rows[0]!.config);
  const pb = (await db.query("SELECT name, slug, base_price, sort FROM ds_products WHERE id = $1", [tote])).rows[0]!;
  const sv = await req(admin, `/admin/products/${tote}`, { form: { section: "basic", name: pb.name, slug: pb.slug, base_price: String(pb.base_price), sort: String(pb.sort), summary: "分段儲存測試", vendors: vPrint } });
  assert.match(decodeURIComponent(sv.headers.get("location")!), /ok=已儲存/);
  const pa = (await db.query("SELECT summary, active, config FROM ds_products WHERE id = $1", [tote])).rows[0]!;
  assert.equal(pa.summary, "分段儲存測試");
  assert.equal(JSON.stringify(pa.config), cfgBefore, "存基本資料不動印刷範圍");
  await db.query("UPDATE ds_products SET active = true WHERE id = $1", [tote]);
  await db.query("INSERT INTO ds_product_vendors VALUES ($1,$2) ON CONFLICT DO NOTHING", [tote, vBead]);
  const sd = await req(admin, `/admin/products/${bracelet}`, { form: { section: "design", wrist_min: "130", wrist_max: "210", ease_min: "5", ease_max: "20", max_slots: "60" } });
  assert.match(sd.headers.get("location")!, /tab=design&ok=/);
  assert.equal((await db.query("SELECT slug FROM ds_products WHERE id = $1", [bracelet])).rows[0]!.slug, "bead-bracelet", "存串珠設定不動基本資料");
  // 範例商品 12 款：白胚圖存成檔案、可印範圍在白胚內、重複執行不會重複建立
  const before = (await db.query("SELECT count(*)::int AS n FROM ds_products")).rows[0]!.n;
  const more = await req(admin, "/admin/products/sample-more", { form: {} });
  const after = await db.query("SELECT slug, config, cover_file FROM ds_products WHERE mode = 'print' AND slug <> 'canvas-tote'");
  assert.ok(after.rows.length >= 10, `範例商品至少 10 款，實際 ${after.rows.length}（原本 ${before}；${decodeURIComponent(more.headers.get("location") ?? "")}）`);
  for (const r of after.rows) {
    assert.ok(r.cover_file, `${r.slug} 有封面`);
    for (const v of r.config.views) {
      assert.ok(v.blankFileId, `${r.slug}/${v.id} 有白胚圖`);
      const a = v.printArea;
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.widthMm <= v.blankWidthMm && a.y + a.heightMm <= v.blankHeightMm, `${r.slug}/${v.id} 可印範圍在白胚內`);
    }
  }
  const cnt = (await db.query("SELECT count(*)::int AS n FROM ds_products")).rows[0]!.n;
  await req(admin, "/admin/products/sample-more", { form: {} });
  assert.equal((await db.query("SELECT count(*)::int AS n FROM ds_products")).rows[0]!.n, cnt, "重複執行不重複建立");
  await db.query("UPDATE ds_products SET active = true WHERE slug = 'mug'");
  const mugPage = await req(admin, "/p/mug");
  assert.equal(mugPage.status, 200);
  assert.equal((await req(admin, `/files/${after.rows.find((r) => r.slug === "mug")!.cover_file}`)).status, 200, "白胚圖讀得到");
  await db.query("UPDATE ds_products SET active = false WHERE slug = 'mug'");
  const shipBefore = JSON.stringify((await db.query("SELECT value FROM ds_settings WHERE key = 'shipping'")).rows[0]?.value ?? null);
  assert.match((await req(admin, "/admin/settings", { form: { section: "shop", email: "service@test.example", phone: "", custom: "", content: "" } })).headers.get("location")!, /\/admin\/settings\/shop\?ok=/);
  assert.equal(JSON.stringify((await db.query("SELECT value FROM ds_settings WHERE key = 'shipping'")).rows[0]?.value ?? null), shipBefore, "存商店資料不動運費");

  // ── 貼圖：範例有放、後台可以上傳／下架／刪除 ──
  assert.equal((await db.query("SELECT count(*)::int AS n FROM ds_stickers")).rows[0]!.n, 12, "建立範例時放了範例貼圖");
  const sfd = new FormData();
  sfd.append("files", new Blob([new Uint8Array(await png(300, 300))], { type: "image/png" }), "我的小狗.png");
  sfd.append("files", new Blob([new Uint8Array(Buffer.from("not an image"))], { type: "image/png" }), "壞檔.png");
  sfd.append("category", "我畫的");
  const sup = decodeURIComponent((await req(admin, "/admin/stickers/upload", { method: "POST", body: sfd })).headers.get("location")!);
  assert.match(sup, /已上傳 1 張/);
  assert.match(sup, /壞檔\.png/);
  const mySticker = (await db.query("SELECT s.id, s.file_id, s.name FROM ds_stickers s WHERE category = '我畫的'")).rows[0]!;
  assert.equal(mySticker.name, "我的小狗");
  assert.equal((await req(new Jar(), `/files/${mySticker.file_id}`)).status, 200, "貼圖大家都看得到");
  assert.equal((await req(admin, `/admin/stickers?id=${mySticker.id}`)).status, 200);

  // ── 訪客設計帆布袋 ──
  assert.equal((await req(guest, "/p/canvas-tote")).status, 200);
  const variant = (await db.query("SELECT id FROM ds_variants WHERE product_id = $1 AND name = '米白'", [tote])).rows[0]!.id;
  const r1 = await req(guest, "/p/canvas-tote/design", { form: { variant } });
  const designUrl = r1.headers.get("location")!;
  assert.match(designUrl, /^\/design\//);
  const designHtml = await (await req(guest, designUrl)).text();
  assert.match(designHtml, /"stickers":\[\{/, "設計器拿得到貼圖清單");
  assert.match(designHtml, /cutout\.js/);
  assert.equal((await req(new Jar(), designUrl)).status, 404, "別人看不到我的設計");
  const designId = designUrl.split("/")[2]!;

  const up = await upload(guest, await png(1500, 1000));
  assert.equal((await req(new Jar(), `/files/${up.id}`)).status, 404, "別人看不到我上傳的圖");
  assert.equal((await req(guest, `/files/${up.id}`)).status, 200);
  const raster = await upload(guest, await png(600, 200), "text_raster");
  const cut = await upload(guest, await sharp({ create: { width: 1500, height: 1000, channels: 4, background: { r: 200, g: 60, b: 40, alpha: 0.5 } } }).webp().toBuffer());
  const doc = {
    mode: "print",
    views: [
      {
        viewId: "front",
        printAreaId: "front",
        layers: [
          { id: "img1", type: "image", assetId: cut.id, origAssetId: up.id, pixelWidth: 1500, pixelHeight: 1000, filters: [{ kind: "grayscale" }], cx: 120, cy: 130, widthMm: 150, heightMm: 100, rotationDeg: 15, flipX: true, flipY: false, opacity: 0.8 },
          { id: "stk1", type: "image", assetId: mySticker.file_id, pixelWidth: 300, pixelHeight: 300, filters: [], cx: 60, cy: 60, widthMm: 50, heightMm: 50, rotationDeg: 0, flipX: false, flipY: false, opacity: 1 },
          { id: "txt1", type: "text", text: "你好 DIY", fontId: "sans", color: "#111111", strokeColor: null, strokeEm: 0, arrange: "horizontal", arcBend: 0, cx: 120, cy: 220, widthMm: 120, heightMm: 40, rotationDeg: 0, flipX: false, flipY: false, opacity: 1, rasterAssetId: raster.id },
        ],
      },
      { viewId: "back", printAreaId: "back", layers: [] },
    ],
  };
  const saved = await req(guest, `/api/designs/${designId}`, { method: "PUT", json: { doc, variantId: variant } });
  const sj = await saved.json();
  assert.equal(sj.price, 390);
  assert.deepEqual(sj.issues.filter((i: any) => i.level === "error"), []);

  // 文字沒有畫好的圖不能加入購物車
  const noRaster = structuredClone(doc);
  delete (noRaster.views[0]!.layers.find((l) => l.type === "text") as any).rasterAssetId;
  assert.equal((await req(guest, `/api/designs/${designId}/cart`, { json: { doc: noRaster, variantId: variant } })).status, 400);
  // 用別人的圖不能加入購物車
  const other = new Jar();
  const theirs = await upload(other, await png(100, 100));
  const stolen = structuredClone(doc);
  (stolen.views[0]!.layers[0] as any).assetId = theirs.id;
  assert.equal((await req(guest, `/api/designs/${designId}/cart`, { json: { doc: stolen, variantId: variant } })).status, 400);

  assert.equal((await req(guest, `/api/designs/${designId}/cart`, { json: { doc, variantId: variant, qty: 2 } })).status, 200);
  const inCart = (await db.query("SELECT d.doc FROM ds_cart_items i JOIN ds_designs d ON d.id = i.design_id")).rows[0]!.doc;
  assert.equal(inCart.views[0].layers[0].origAssetId, up.id, "去背前的原圖代號有留著");
  // 貼圖刪掉以後，用到它的設計照樣印得出來
  await req(admin, `/admin/stickers/${mySticker.id}`, { form: { op: "delete" } });
  assert.equal((await req(guest, `/files/${mySticker.file_id}`)).status, 200);

  // ── 串珠 ──
  const r2 = await req(guest, "/p/bead-bracelet/design", { method: "POST" });
  const beadDesign = r2.headers.get("location")!.split("/")[2]!;
  const parts = (await db.query("SELECT id, kind, name FROM ds_bead_parts")).rows;
  const cord = parts.find((p) => p.kind === "cord")!.id;
  const clasp = parts.find((p) => p.name === "龍蝦扣")!.id;
  const crystal = parts.find((p) => p.name === "白水晶 8mm")!.id;
  const charm = parts.find((p) => p.kind === "charm")!.id;
  const letters = await (await req(guest, "/api/letters?text=Amy")).json();
  assert.equal(letters.beadIds.length, 3);
  const photo = await upload(guest, await png(800, 800));
  // 手圍 160 → 要 170～185：扣頭 12＋吊牌 20＋字母 21＋白水晶 15 顆 120＝173
  const slots = [...Array(8).fill({ beadId: crystal }), ...letters.beadIds.map((b: string) => ({ beadId: b })), { beadId: charm, charmLayers: [{ id: "c1", type: "image", assetId: photo.id, pixelWidth: 800, pixelHeight: 800, filters: [], cx: 10, cy: 10, widthMm: 20, heightMm: 20, rotationDeg: 0, flipX: false, flipY: false, opacity: 1 }] }, ...Array(7).fill({ beadId: crystal })];
  const beadDoc = { mode: "beads", cordId: cord, claspId: clasp, wristMm: 160, slots };
  const bs = await (await req(guest, `/api/designs/${beadDesign}`, { method: "PUT", json: { doc: beadDoc } })).json();
  assert.equal(bs.beads.lengthMm, 173);
  assert.equal(bs.price, 150 + 30 + 15 * 12 + 3 * 10 + 60);
  assert.deepEqual(bs.issues, []);
  assert.equal((await req(guest, `/api/designs/${beadDesign}/cart`, { json: { doc: beadDoc } })).status, 200);

  // ── 結帳 ──
  assert.equal((await req(guest, "/cart")).status, 200);
  assert.equal((await req(guest, "/checkout")).status, 200);
  const bad = await req(guest, "/checkout", { form: { name: "王小明", phone: "0912", email: "a@b.example", ship: "home", pay: "credit", agree_custom: "1", agree_content: "1", address: "台北市中正區測試路 1 號" } });
  assert.match(decodeURIComponent(bad.headers.get("location")!), /手機/);
  const ok = await req(guest, "/checkout", { form: { name: "王小明", phone: "0912345678", email: "a@b.example", ship: "home", pay: "credit", agree_custom: "1", agree_content: "1", address: "台北市中正區測試路 1 號" } });
  const payUrl = ok.headers.get("location")!;
  assert.match(payUrl, /^\/pay\/DS/, "有設綠界時先去付款");
  const orderNo = payUrl.split("/")[2]!;
  const payPage = await (await req(guest, payUrl)).text();
  assert.match(payPage, /payment-stage\.ecpay\.com\.tw/);
  const expectTotal = 390 * 2 + bs.price + 120;
  assert.match(payPage, new RegExp(`name="TotalAmount" value="${expectTotal}"`));
  const orderHtml = await (await req(guest, `/orders/${orderNo}`)).text();
  const code = orderHtml.match(/查詢碼 <strong class="ds-code">([A-Z0-9]+)<\/strong>/)![1]!;
  assert.doesNotMatch(await (await req(guest, `/orders/${orderNo}`)).text(), /查詢碼 <strong/, "查詢碼只顯示一次");
  assert.equal((await db.query("SELECT count(*)::int AS n FROM ds_cart_items")).rows[0]!.n, 0, "下單後清空購物車");

  // 查訂單：錯的碼擋、對的碼可以
  const stranger = new Jar();
  assert.equal((await req(stranger, "/orders/lookup")).status, 200, "訂單查詢頁打得開");
  assert.match((await req(stranger, "/orders/lookup", { form: { no: orderNo, code: "WRONG", phone4: "5678" } })).headers.get("location")!, /e=1/);
  assert.equal((await req(stranger, "/orders/lookup", { form: { no: orderNo, code, phone4: "5678" } })).headers.get("location"), `/orders/${orderNo}`);
  assert.equal((await req(stranger, `/orders/${orderNo}`)).status, 200, "查過的裝置看得到");
  assert.equal((await req(guest, `/orders/${orderNo}`)).status, 200, "原本的裝置還是看得到");

  // ── 綠界通知 ──
  const order = (await db.query("SELECT * FROM ds_orders WHERE order_no = $1", [orderNo])).rows[0]!;
  assert.equal(order.vendor_id, vBead, "兩個商品都能做的只有乙，自動指定");
  const notify = async (amt: string) => {
    const p: Record<string, string> = { MerchantID: "0000000", MerchantTradeNo: `${orderNo}01`, RtnCode: "1", RtnMsg: "交易成功", TradeAmt: amt, TradeNo: "T2026" };
    p.CheckMacValue = checkMacValue(p, { hashKey: ENV.ECPAY_HASH_KEY, hashIv: ENV.ECPAY_HASH_IV });
    return web.request("http://localhost/ecpay/return", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(p) });
  };
  const forged = new URLSearchParams({ MerchantTradeNo: `${orderNo}01`, RtnCode: "1", TradeAmt: String(expectTotal), CheckMacValue: "0".repeat(64) });
  assert.equal((await web.request("http://localhost/ecpay/return", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: forged })).status, 400);
  assert.equal(await (await notify(String(expectTotal))).text(), "1|OK");
  assert.equal(await (await notify(String(expectTotal))).text(), "1|OK");
  const paid = (await db.query("SELECT status FROM ds_orders WHERE id = $1", [order.id])).rows[0]!.status;
  assert.equal(paid, "paid");
  assert.equal((await db.query("SELECT count(*)::int AS n FROM ds_order_events WHERE order_id = $1 AND to_status = 'paid'", [order.id])).rows[0]!.n, 1, "重複通知只處理一次");

  // ── 後台：印刷檔、組裝單 ──
  assert.equal((await req(admin, `/admin/orders?id=${order.id}`)).status, 200);
  const items = (await db.query("SELECT id, product_snapshot FROM ds_order_items WHERE order_id = $1", [order.id])).rows;
  const toteItem = items.find((i) => i.product_snapshot.mode === "print")!;
  const beadItem = items.find((i) => i.product_snapshot.mode === "beads")!;
  assert.match((await req(admin, `/admin/orders/${order.id}/items/${toteItem.id}/print`, { method: "POST" })).headers.get("location")!, /ok=/);
  const spec = (await db.query("SELECT print_spec FROM ds_order_items WHERE id = $1", [toteItem.id])).rows[0]!.print_spec;
  assert.equal(spec.files.length, 1, "只有正面有圖");
  assert.equal(spec.output.format, "pdf", "照廠商乙的設定出 PDF");
  const file = await req(admin, `/files/${spec.files[0].id}?download=${orderNo}`);
  assert.equal(file.headers.get("content-type"), "application/pdf");
  assert.equal((await req(guest, `/files/${spec.files[0].id}`)).status, 404, "買家拿不到印刷檔");
  await req(admin, `/admin/orders/${order.id}/items/${beadItem.id}/print`, { method: "POST" });
  const asm = await (await req(admin, `/admin/orders/${order.id}/items/${beadItem.id}/assembly`)).text();
  assert.match(asm, /字母 A/);
  assert.match(asm, /白水晶 8mm × 15/);
  const csv = await (await req(admin, `/admin/orders/${order.id}/items/${beadItem.id}/assembly?format=csv`)).text();
  assert.equal(csv.split("\r\n").length, 20, "標題＋19 顆");

  // 改成廠商甲：甲不能做串珠，要擋
  assert.match(decodeURIComponent((await req(admin, `/admin/orders/${order.id}/fulfil`, { form: { vendor_id: vPrint } })).headers.get("location")!), /無法製作/);
  // 不能跳過步驟
  assert.match(decodeURIComponent((await req(admin, `/admin/orders/${order.id}/status`, { form: { to: "completed" } })).headers.get("location")!), /無法由目前狀態/);
  // 取消要寫原因
  assert.match(decodeURIComponent((await req(admin, `/admin/orders/${order.id}/status`, { form: { to: "cancelled" } })).headers.get("location")!), /原因/);

  // ── 廠商後台 ──
  const vpage = await (await req(admin, `/vendor/${vBead}?id=${order.id}`)).text();
  assert.match(vpage, /王小明/);
  assert.doesNotMatch(vpage, /a@b\.example/, "廠商看不到 Email");
  assert.equal((await req(admin, `/vendor/${vPrint}?id=${order.id}`)).status, 200);
  assert.doesNotMatch(await (await req(admin, `/vendor/${vPrint}?id=${order.id}`)).text(), /王小明/, "別家廠商看不到");
  await req(admin, `/vendor/${vBead}/orders/${order.id}/status`, { form: { to: "in_production" } });
  assert.match(decodeURIComponent((await req(admin, `/vendor/${vBead}/orders/${order.id}/status`, { form: { to: "shipped" } })).headers.get("location")!), /物流單號/);
  await req(admin, `/vendor/${vBead}/orders/${order.id}/status`, { form: { to: "shipped", tracking_no: "TW123" } });
  const fin = (await db.query("SELECT status, tracking_no FROM ds_orders WHERE id = $1", [order.id])).rows[0]!;
  assert.deepEqual(fin, { status: "shipped", tracking_no: "TW123" });
  assert.match(await (await req(guest, `/orders/${orderNo}`)).text(), /TW123/);

  // 操作紀錄有寫
  assert.ok((await db.query("SELECT count(*)::int AS n FROM ds_audit_entries")).rows[0]!.n > 5);
});

test("付款期限過了自動取消並加回庫存", { skip }, async () => {
  const guest = new Jar();
  await db.query("UPDATE ds_variants SET stock = 3 WHERE name = '黑色'");
  const variant = (await db.query("SELECT id FROM ds_variants WHERE name = '黑色'")).rows[0]!.id;
  const r = await req(guest, "/p/canvas-tote/design", { form: { variant } });
  const id = r.headers.get("location")!.split("/")[2]!;
  const up = await upload(guest, await png(1200, 1200));
  const doc = { mode: "print", views: [{ viewId: "front", printAreaId: "front", layers: [{ id: "i", type: "image", assetId: up.id, pixelWidth: 1200, pixelHeight: 1200, filters: [], cx: 120, cy: 130, widthMm: 100, heightMm: 100, rotationDeg: 0, flipX: false, flipY: false, opacity: 1 }] }] };
  await req(guest, `/api/designs/${id}/cart`, { json: { doc, variantId: variant, qty: 2 } });
  await req(guest, "/checkout", { form: { name: "測試", phone: "0911111111", email: "t@t.example", ship: "home", pay: "atm", agree_custom: "1", agree_content: "1", address: "測試地址一二三號" } });
  assert.equal((await db.query("SELECT stock FROM ds_variants WHERE id = $1", [variant])).rows[0]!.stock, 1);
  await db.query("UPDATE ds_orders SET pay_deadline = now() - interval '1 minute' WHERE status = 'pending_payment'");
  const app2 = createApp({ ...ENV, CRON_SECRET: "cron-secret-for-test" }, db).web;
  assert.equal((await app2.request("http://localhost/cron/expire")).status, 403);
  const res = await app2.request("http://localhost/cron/expire", { headers: { authorization: "Bearer cron-secret-for-test" } });
  assert.deepEqual(await res.json(), { expired: 1 });
  assert.equal((await db.query("SELECT stock FROM ds_variants WHERE id = $1", [variant])).rows[0]!.stock, 3);
});
