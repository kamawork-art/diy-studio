/* DIY 工作室原型：所有資料都在這個頁面裡（假資料），不存任何東西。
   設計器用的是正式系統同一份程式（public/designer.js、beads.js、cutout.js），只是把「問伺服器」換成這裡的假後端。
   用 `npx tsx prototype/build.ts` 組成 prototype/dist/index.html 再更新 Artifact。 */
{
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (n) => `NT$ ${Math.round(n).toLocaleString("zh-TW")}`;
const now = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
let seq = 1;
const nid = (p) => `${p}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ───────── 假資料 ─────────
const toteSvg = (fill) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 420"><rect width="380" height="420" fill="#f4efe6"/><path d="M120 95 C120 20 260 20 260 95" fill="none" stroke="${fill === "#f3ead8" ? "#d9cbb0" : "#2b2b2b"}" stroke-width="16" stroke-linecap="round"/><rect x="40" y="90" width="300" height="320" rx="10" fill="${fill}" stroke="rgba(0,0,0,.12)" stroke-width="2"/><rect x="40" y="90" width="300" height="14" fill="rgba(0,0,0,.06)"/></svg>`)}`;
const files = new Map([["blank-ivory", toteSvg("#f3ead8")], ["blank-black", toteSvg("#2f2f33")]]);
window.__fileUrl = (id) => files.get(id) || "";
// 範例貼圖（組頁面時由 src/sample-stickers.ts 轉成 PNG 放進來）
const STICKERS = /*__STICKERS__*/ [];
STICKERS.forEach((x, i) => files.set(`stk-${i}`, x.url));

const area = (id) => ({ id, x: 70, y: 120, widthMm: 240, heightMm: 260, bleedMm: 3, minDpi: 150, printDpi: 300, noPrintZones: [] });
const FONTS = [
  { id: "sans", name: "黑體", css: '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif' },
  { id: "serif", name: "明體", css: '"Noto Serif TC","PMingLiU","Songti TC",serif' },
  { id: "round", name: "圓體", css: '"Arial Rounded MT Bold","Yuanti TC",sans-serif' },
  { id: "hand", name: "手寫", css: '"Kaiti TC","DFKai-SB","BiauKai",cursive' },
];
const S = {
  vendors: [
    { id: "v1", name: "大印刷廠", contact: "02-0000-0000（範例）", format: "png", dpi: 300, bleed: "", fields: ["position", "name", "color", "glyph", "charm"], active: true },
    { id: "v2", name: "小珠珠工坊", contact: "line：beads-demo（範例）", format: "pdf", dpi: 300, bleed: "", fields: ["position", "name", "glyph", "charm"], active: true },
  ],
  products: [
    {
      id: "tote", slug: "tote", name: "客製帆布袋", mode: "print", price: 390, summary: "正背面都能印，放上你的照片或插畫", active: true, vendors: ["v1", "v2"],
      desc: "厚磅棉質帆布袋，約 38 × 42 公分。可印範圍約 24 × 26 公分，正面、背面可以各自設計。",
      variants: [{ id: "ivory", name: "米白", delta: 0, stock: null }, { id: "black", name: "黑色", delta: 30, stock: 5 }],
      views: [
        { id: "front", name: "正面", blankFileId: "blank-ivory", blankWidthMm: 380, blankHeightMm: 420, printArea: area("front") },
        { id: "back", name: "背面", blankFileId: "blank-ivory", blankWidthMm: 380, blankHeightMm: 420, printArea: area("back") },
      ],
    },
    {
      id: "beads", slug: "beads", name: "串珠手鍊", mode: "beads", price: 150, summary: "自己挑珠子、排順序，加上名字字母", active: true, vendors: ["v2"],
      desc: "選手圍、一顆一顆排珠子，可以加字母珠拼名字，也能把照片印在吊牌上。",
      variants: [], cfg: { easeMinMm: 10, easeMaxMm: 25, maxSlots: 60, wristMinMm: 130, wristMaxMm: 210 },
    },
  ],
  parts: [
    ["cord", "彈力透明線", 0, 0, null, null], ["cord", "蠟繩（咖啡）", 0, 20, null, "#6b4f3a"],
    ["clasp", "龍蝦扣", 12, 30, null, "#c0c0c0"], ["clasp", "不用扣頭（彈力線）", 0, 0, null, null],
    ["bead", "白水晶 8mm", 8, 12, null, "#eef2f7"], ["bead", "粉晶 8mm", 8, 15, null, "#f9c6d0"], ["bead", "紫水晶 8mm", 8, 15, null, "#9b6dc6"],
    ["bead", "黑曜石 8mm", 8, 12, null, "#1f2937"], ["bead", "月光石 6mm", 6, 18, null, "#dbeafe"], ["spacer", "金色隔珠 4mm", 4, 5, null, "#d4a017"],
    ["charm", "方形照片吊牌 20mm", 20, 60, null, "#e5e7eb", true],
    ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((ch) => ["letter", `字母 ${ch}`, 7, 10, ch, "#f5f5f0"]),
  ].map(([kind, name, lengthMm, price, glyph, color, printable], i) => ({ id: `p${i}`, kind, name, lengthMm, price, glyph, color, printable: !!printable, stock: null, active: true })),
  stickers: STICKERS.map((x, i) => ({ id: `s${i}`, name: x.name, category: x.category, fileId: `stk-${i}`, width: x.w, height: x.h, active: true })),
  ship: { cvs_711: 60, cvs_family: 60, home: 120, freeOver: 0 },
  designs: new Map(),
  cart: [],
  orders: [],
};
const STATUS = { pending_payment: ["待付款", "warning"], paid: ["已付款", "primary"], in_production: ["製作中", "info"], shipped: ["已出貨", "info"], arrived: ["已到店", "success"], completed: ["完成", "success"], cancelled: ["已取消", "secondary"] };
const NEXT = { pending_payment: ["paid", "cancelled"], paid: ["in_production", "cancelled"], in_production: ["shipped"], shipped: ["arrived"], arrived: ["completed"], completed: [], cancelled: [] };
const SHIP = { cvs_711: "7-ELEVEN 取貨", cvs_family: "全家取貨", home: "宅配到府" };
const PAY = { credit: "信用卡", cvs_code: "超商代碼", atm: "ATM 轉帳" };
const badge = (st) => `<span class="badge text-bg-${STATUS[st][1]}">${STATUS[st][0]}</span>`;
const product = (id) => S.products.find((p) => p.id === id);
const part = (id) => S.parts.find((p) => p.id === id);

// 兩筆範例訂單，讓後台和廠商後台一開始就有東西看
S.orders.push(
  { id: "o1", no: "DS261220K7PQ2M", code: "8F3K2Q9A", status: "paid", name: "林小姐（範例）", phone: "0900000001", email: "demo1@example.com", ship: "cvs_711", store: "範例門市（000001）", address: "", pay: "credit", vendor: null, items: [{ pid: "tote", name: "客製帆布袋", variant: "米白", qty: 1, unit: 390, doc: null, thumb: files.get("blank-ivory") }], fee: 60, at: "12/20 14:02", tracking: "", events: [["12/20 14:02", "買家", "下單"], ["12/20 14:05", "綠界", "已付款"]] },
  { id: "o2", no: "DS261220M2XW8R", code: "Q4N7T2B6", status: "in_production", name: "陳先生（範例）", phone: "0900000002", email: "demo2@example.com", ship: "home", store: "", address: "範例市範例路 1 號", pay: "atm", vendor: "v2", items: [{ pid: "beads", name: "串珠手鍊", variant: "", qty: 2, unit: 372, doc: null, thumb: null }], fee: 120, at: "12/20 16:40", tracking: "", events: [["12/20 16:40", "買家", "下單"], ["12/20 18:10", "綠界", "已付款"], ["12/21 09:00", "廠商 小珠珠工坊", "開始製作"]] },
);
for (const o of S.orders) { o.subtotal = o.items.reduce((s, i) => s + i.unit * i.qty, 0); o.total = o.subtotal + o.fee; }

// ───────── 檢查與算價（跟正式系統同一套規則） ─────────
function corners(l) {
  const r = (l.rotationDeg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), hw = l.widthMm / 2, hh = l.heightMm / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => ({ x: l.cx + x * c - y * s, y: l.cy + x * s + y * c }));
}
function overlap(a, b) {
  for (const poly of [a, b]) for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i], p2 = poly[(i + 1) % poly.length], ax = { x: -(p2.y - p1.y), y: p2.x - p1.x };
    const pr = (ps) => ps.reduce((m, p) => { const d = p.x * ax.x + p.y * ax.y; return [Math.min(m[0], d), Math.max(m[1], d)]; }, [Infinity, -Infinity]);
    const A = pr(a), B = pr(b);
    if (A[1] <= B[0] + 1e-6 || B[1] <= A[0] + 1e-6) return false;
  }
  return true;
}
function checkLayers(a, layers, viewName) {
  const out = [], o = { x: -a.bleedMm, y: -a.bleedMm, w: a.widthMm + 2 * a.bleedMm, h: a.heightMm + 2 * a.bleedMm };
  const op = [{ x: o.x, y: o.y }, { x: o.x + o.w, y: o.y }, { x: o.x + o.w, y: o.y + o.h }, { x: o.x, y: o.y + o.h }];
  for (const l of layers) {
    const c = corners(l);
    if (!overlap(c, op)) { out.push({ level: "error", message: `${viewName}：這個圖層完全在可印刷範圍外面` }); continue; }
    if (!c.every((p) => p.x >= o.x - 1e-6 && p.y >= o.y - 1e-6 && p.x <= o.x + o.w + 1e-6 && p.y <= o.y + o.h + 1e-6)) out.push({ level: "warning", message: `${viewName}：有一部分超出可印刷範圍，超出的部分不會印` });
    for (const z of a.noPrintZones) if (overlap(c, [{ x: z.x, y: z.y }, { x: z.x + z.width, y: z.y }, { x: z.x + z.width, y: z.y + z.height }, { x: z.x, y: z.y + z.height }])) { out.push({ level: "error", message: `${viewName}：壓到不能印的地方，請移開` }); break; }
    if (l.type === "image") { const dpi = Math.min(l.pixelWidth / (l.widthMm / 25.4), l.pixelHeight / (l.heightMm / 25.4)); if (dpi < a.minDpi) out.push({ level: "warning", message: `${viewName}：圖片放太大，印出來可能模糊（約 ${Math.floor(dpi)} dpi）` }); }
  }
  return out;
}
function priceOf(p, doc, variantId) {
  const issues = [];
  let unit = p.price;
  if (p.variants.length) { const v = p.variants.find((x) => x.id === variantId); if (!v) issues.push({ level: "error", message: "請先選款式" }); else unit += v.delta; }
  if (p.mode === "print") {
    let n = 0;
    for (const vd of doc.views) { const pv = p.views.find((x) => x.id === vd.viewId); if (!pv) continue; n += vd.layers.length; issues.push(...checkLayers(pv.printArea, vd.layers, pv.name)); }
    if (!n) issues.push({ level: "error", code: "empty", message: "還沒放任何圖片或文字" });
    return { price: unit, issues, beads: null };
  }
  const c = p.cfg; let len = 0;
  const cord = part(doc.cordId), clasp = part(doc.claspId);
  if (cord) unit += cord.price; if (clasp) { unit += clasp.price; len += clasp.lengthMm; }
  for (const s of doc.slots) { const b = part(s.beadId); if (b) { len += b.lengthMm; unit += b.price; } }
  const min = doc.wristMm + c.easeMinMm, max = doc.wristMm + c.easeMaxMm;
  if (!doc.slots.length) issues.push({ level: "error", code: "empty", message: "還沒放任何珠子" });
  else if (len < min) issues.push({ level: "error", message: `還差約 ${Math.round((min - len) * 10) / 10} mm，請再加幾顆珠子` });
  else if (len > max) issues.push({ level: "error", message: `多了約 ${Math.round((len - max) * 10) / 10} mm，請拿掉幾顆珠子` });
  return { price: unit, issues, beads: { lengthMm: Math.round(len * 10) / 10, targetMinMm: min, targetMaxMm: max } };
}

// ───────── 假後端：設計器呼叫的 fetch 在這裡回答 ─────────
const realFetch = window.fetch.bind(window);
const reply = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
window.fetch = async (url, init = {}) => {
  const u = new URL(url, location.href);
  if (!u.pathname.startsWith("/api/")) return realFetch(url, init);
  const m = u.pathname.match(/^\/api\/designs\/([^/]+)(\/cart)?$/);
  if (u.pathname === "/api/uploads") {
    const fd = init.body, file = fd.get("file");
    const id = nid("f");
    files.set(id, URL.createObjectURL(file));
    const bmp = await createImageBitmap(file);
    return reply({ id, width: bmp.width, height: bmp.height, url: files.get(id) });
  }
  if (u.pathname === "/api/letters") {
    const text = (u.searchParams.get("text") || "").toUpperCase(), ids = [], missing = [];
    for (const ch of text) { if (ch === " ") continue; const b = S.parts.find((p) => p.kind === "letter" && p.glyph === ch); b ? ids.push(b.id) : missing.includes(ch) || missing.push(ch); }
    return reply({ beadIds: ids, missing });
  }
  if (m) {
    const d = S.designs.get(m[1]), p = product(d.pid), body = JSON.parse(init.body || "{}");
    d.doc = body.doc; if (body.variantId !== undefined) d.variantId = body.variantId;
    const r = priceOf(p, d.doc, d.variantId);
    if (!m[2]) return reply({ ok: true, ...r });
    const errs = r.issues.filter((i) => i.level === "error");
    if (errs.length) return reply({ ok: false, issues: errs }, 400);
    S.cart.push({ id: nid("c"), pid: p.id, doc: JSON.parse(JSON.stringify(d.doc)), variantId: d.variantId, qty: Math.max(1, Number(body.qty) || 1), unit: r.price, thumb: await thumbOf(p, d.doc, d.variantId) });
    return reply({ ok: true, next: "#cart" });
  }
  return reply({ error: "not_found" }, 404);
};

// 購物車縮圖：在瀏覽器把設計畫在白胚上（正式系統是伺服器畫）
async function thumbOf(p, doc, variantId) {
  const c = document.createElement("canvas");
  if (p.mode === "beads") {
    c.width = c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#f7f3ec"; g.fillRect(0, 0, 200, 200);
    const n = Math.max(1, doc.slots.length);
    doc.slots.forEach((s, i) => { const a = -Math.PI / 2 - (i / n) * Math.PI * 2; g.beginPath(); g.arc(100 + 75 * Math.cos(a), 100 + 75 * Math.sin(a), Math.min(11, Math.max(4, 235 / n)), 0, 7); g.fillStyle = part(s.beadId)?.color || "#ccc"; g.fill(); g.strokeStyle = "#6b5b45"; g.stroke(); });
    return c.toDataURL();
  }
  const v = p.views[0], k = 0.6; c.width = v.blankWidthMm * k; c.height = v.blankHeightMm * k;
  const g = c.getContext("2d");
  const load = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const blank = await load(files.get(variantId === "black" ? "blank-black" : "blank-ivory"));
  if (blank) g.drawImage(blank, 0, 0, c.width, c.height);
  const a = v.printArea;
  for (const l of doc.views.find((x) => x.viewId === v.id)?.layers || []) {
    const src = l.type === "image" ? files.get(l.assetId) : files.get(l.rasterAssetId);
    const img = src && (await load(src)); if (!img) continue;
    g.save(); g.translate((a.x + l.cx) * k, (a.y + l.cy) * k); g.rotate((l.rotationDeg * Math.PI) / 180); g.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1); g.globalAlpha = l.opacity;
    g.drawImage(img, (-l.widthMm / 2) * k, (-l.heightMm / 2) * k, l.widthMm * k, l.heightMm * k); g.restore();
  }
  return c.toDataURL();
}

// ───────── 畫面外框 ─────────
const SHOP_TABS = [["home", "🛍️", "商品"], ["cart", "🛒", "購物車"], ["lookup", "🔎", "查訂單"]];
const ADMIN_TABS = [["admin", "📊", "總覽"], ["admin-orders", "📦", "訂單"], ["admin-products", "👜", "產品"], ["admin-beads", "📿", "串珠零件"], ["admin-stickers", "🌟", "貼圖"], ["admin-vendors", "🏭", "廠商"], ["admin-settings", "⚙️", "設定"]];
function frame(area, active, crumbs, body) {
  const tabs = area === "admin" ? ADMIN_TABS : area === "vendor" ? [["vendor", "📦", "廠商後台"]] : SHOP_TABS;
  const cartN = S.cart.reduce((s, i) => s + i.qty, 0);
  return `<header class="pt-top"><div class="pt-wrap pt-top-in">
    <a class="pt-brand" href="#${area === "shop" ? "home" : area === "vendor" ? "vendor" : "admin"}"><span class="pt-logo">✂️</span><span><small>${area === "admin" ? "系統管理" : area === "vendor" ? "廠商後台" : "客製小物"}</small><b>DIY 工作室</b></span><span class="pt-chip">原型</span></a>
    <nav class="pt-tabs">${tabs.map(([h, i, t]) => `<a href="#${h}" class="${active === h ? "on" : ""}" ${active === h ? 'aria-current="page"' : ""}>${i} ${t}${h === "cart" && cartN ? ` <span class="badge text-bg-primary">${cartN}</span>` : ""}</a>`).join("")}</nav>
    <div class="pt-switch">${area === "shop" ? `<a class="btn btn-sm btn-outline-secondary" href="#admin">🔒 看後台</a>` : `<a class="btn btn-sm btn-outline-secondary" href="#home">🏠 購物頁面</a>${area === "admin" ? ` <a class="btn btn-sm btn-outline-secondary" href="#vendor">🏭 廠商後台</a>` : ` <a class="btn btn-sm btn-outline-secondary" href="#admin">🔒 系統管理</a>`}`}</div>
  </div></header>
  <main class="pt-wrap pt-main">${crumbs ? `<nav class="pt-crumbs">${crumbs}</nav>` : ""}${body}</main>
  <footer class="pt-wrap pt-foot small text-muted">原型：資料都是假的，重新整理就會回到一開始；沒有真的付款、寄信或存檔。</footer>`;
}
const view = $("#view");
function show(html) { view.innerHTML = html; window.scrollTo(0, 0); view.querySelector(".pt-tabs a.on")?.scrollIntoView({ block: "nearest", inline: "center" }); }
const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => (t.hidden = true), 2600); };

// ───────── 買家頁面 ─────────
const R = {};
R.home = () => show(frame("shop", "home", "", `<section class="pt-hero"><div><h1>上傳你的圖片，做一個只屬於你的東西</h1><p>選商品，在線上排好圖片和文字，下單後交給工廠做好寄給你。不用登入也能買。</p></div></section>
  <div class="pt-grid">${S.products.filter((p) => p.active).map((p) => `<a class="pt-card" href="#p-${p.id}"><div class="pt-card-img">${p.mode === "print" ? `<img src="${files.get("blank-ivory")}" alt="">` : beadsArt()}</div><div class="pt-card-body"><b>${esc(p.name)}</b><div class="text-muted small">${esc(p.summary)}</div><div class="pt-price">${money(p.price)} <small class="text-muted">起</small></div></div></a>`).join("")}</div>`));
function beadsArt() { const c = ["#f9c6d0", "#eef2f7", "#9b6dc6", "#eef2f7", "#d4a017"]; return `<svg viewBox="0 0 200 150" aria-hidden="true">${Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return `<circle cx="${100 + 55 * Math.cos(a)}" cy="${75 + 55 * Math.sin(a)}" r="9" fill="${c[i % 5]}" stroke="#6b5b45"/>`; }).join("")}</svg>`; }

function productPage(p) {
  return show(frame("shop", "home", `<a href="#home">商品</a> › ${esc(p.name)}`, `<div class="pt-two">
    <div class="pt-gallery">${p.mode === "print" ? `<img src="${files.get("blank-ivory")}" alt="">` : beadsArt()}</div>
    <div><h1 class="h4">${esc(p.name)}</h1><div class="pt-price fs-5 mb-2">${money(p.price)} <small class="text-muted">起</small></div>
      <p class="text-muted">${p.mode === "print" ? "上傳圖片或加文字，在袋子上拖曳、縮放、旋轉；正面、背面可以分開設計。" : "一顆一顆選珠子排順序，可以加字母珠、選手圍，也能放一張自己的照片做吊牌。"}</p>
      <p>${esc(p.desc)}</p>
      ${p.variants.length ? `<div class="form-label">選擇款式</div><div class="pt-chips mb-3">${p.variants.map((v, i) => `<label class="pt-chip-in"><input type="radio" name="variant" value="${v.id}" ${i === 0 ? "checked" : ""}><span>${esc(v.name)}${v.delta ? `（+${v.delta}）` : ""}</span></label>`).join("")}</div>` : ""}
      <button class="btn btn-primary btn-lg" id="start">開始設計</button>
      <p class="small text-muted mt-3">客製商品依你的設計製作，製作後不適用七天鑑賞期。</p></div></div>`));
}
document.addEventListener("click", (e) => {
  if (e.target.id === "start") {
    const p = product(location.hash.slice(3));
    const variantId = document.querySelector("input[name=variant]:checked")?.value || null;
    const id = nid("d");
    const doc = p.mode === "print" ? { mode: "print", views: p.views.map((v) => ({ viewId: v.id, printAreaId: v.printArea.id, layers: [] })), variantId } : { mode: "beads", cordId: "", claspId: "", wristMm: 160, slots: [] };
    S.designs.set(id, { pid: p.id, doc, variantId });
    S.currentDesign = id;
    location.hash = "design";
  }
});

R.design = () => {
  const d = S.designs.get(S.currentDesign);
  if (!d) return (location.hash = "home");
  const p = product(d.pid);
  show(frame("shop", "home", `<a href="#home">商品</a> › <a href="#p-${p.id}">${esc(p.name)}</a> › 設計`, `<div id="ds-editor" class="ds-editor"></div>`));
  // 黑色款換黑色白胚
  const views = p.mode === "print" ? p.views.map((v) => ({ ...v, blankFileId: d.variantId === "black" ? "blank-black" : "blank-ivory" })) : null;
  window.__boot = {
    designId: S.currentDesign,
    product: { id: p.id, name: p.name, slug: p.slug, mode: p.mode, basePrice: p.price },
    variants: p.variants.map((v) => ({ id: v.id, name: v.name, delta: v.delta, soldOut: v.stock === 0 })),
    doc: d.doc,
    config: p.mode === "print" ? { views, editor: { allowUpload: true, fonts: FONTS, filters: ["grayscale", "sepia", "brightness", "contrast", "saturation"], maxUploadMb: 4 } } : p.cfg,
    parts: S.parts.filter((x) => x.active).map((x) => ({ ...x, soldOut: x.stock === 0 })),
    stickers: S.stickers.filter((x) => x.active),
  };
  (p.mode === "print" ? window.__dsMountPrint : window.__dsMountBeads)();
};

R.cart = () => {
  const sub = S.cart.reduce((s, l) => s + l.unit * l.qty, 0);
  show(frame("shop", "cart", "購物車", S.cart.length ? `<div class="pt-two pt-two-side">
    <div class="vstack gap-2">${S.cart.map((l) => `<div class="pt-line"><img src="${l.thumb}" alt=""><div class="flex-grow-1"><b>${esc(product(l.pid).name)}</b><div class="small text-muted">${l.variantId ? esc(product(l.pid).variants.find((v) => v.id === l.variantId)?.name) + "・" : ""}${money(l.unit)} × ${l.qty}</div></div>
      <div class="d-flex gap-2"><button class="btn btn-outline-secondary btn-sm" data-qty="${l.id}" data-d="-1" aria-label="少一個">−</button><button class="btn btn-outline-secondary btn-sm" data-qty="${l.id}" data-d="1" aria-label="多一個">＋</button><button class="btn btn-outline-danger btn-sm" data-rm="${l.id}">移除</button></div></div>`).join("")}</div>
    <div class="pt-panel"><div class="d-flex justify-content-between"><span>商品小計</span><b class="pt-price">${money(sub)}</b></div><div class="small text-muted mb-3">運費下一步算</div><a class="btn btn-primary w-100" href="#checkout">結帳</a></div></div>`
    : `<div class="pt-empty">購物車是空的。<a href="#home">去挑商品</a></div>`));
};
document.addEventListener("click", (e) => {
  const q = e.target.closest("[data-qty]"), rm = e.target.closest("[data-rm]");
  if (q) { const l = S.cart.find((x) => x.id === q.dataset.qty); l.qty = Math.min(99, Math.max(1, l.qty + Number(q.dataset.d))); R.cart(); }
  if (rm) { S.cart = S.cart.filter((x) => x.id !== rm.dataset.rm); R.cart(); }
});

R.checkout = () => {
  if (!S.cart.length) return (location.hash = "cart");
  const sub = S.cart.reduce((s, l) => s + l.unit * l.qty, 0);
  show(frame("shop", "cart", `<a href="#cart">購物車</a> › 結帳`, `<form id="co" class="pt-two pt-two-side" novalidate>
    <div class="vstack gap-3">
      <div class="pt-panel"><h2 class="h6">收件人</h2><div class="row g-2"><div class="col-md-6"><label class="form-label" for="co-name">姓名</label><input class="form-control" id="co-name" required></div>
        <div class="col-md-6"><label class="form-label" for="co-phone">手機</label><input class="form-control" id="co-phone" inputmode="numeric" placeholder="0912345678"></div>
        <div class="col-12"><label class="form-label" for="co-email">Email</label><input class="form-control" id="co-email" type="email"></div></div></div>
      <div class="pt-panel"><h2 class="h6">寄送方式</h2><div class="pt-chips mb-2">${Object.entries(SHIP).map(([k, t], i) => `<label class="pt-chip-in"><input type="radio" name="ship" id="ship-${k}" value="${k}" ${i === 0 ? "checked" : ""}><span>${t}（${money(S.ship[k])}）</span></label>`).join("")}</div>
        <div id="co-cvs"><button type="button" class="btn btn-outline-primary btn-sm" id="pick-store">選擇門市</button> <span id="store-name" class="small">還沒選門市</span><div class="small text-muted mt-1">正式版會打開綠界的門市地圖；原型直接幫你選一家範例門市。</div></div>
        <div id="co-home" hidden><label class="form-label" for="co-addr">地址</label><input class="form-control" id="co-addr"></div></div>
      <div class="pt-panel"><h2 class="h6">付款方式</h2><div class="pt-chips">${Object.entries(PAY).map(([k, t], i) => `<label class="pt-chip-in"><input type="radio" name="pay" id="pay-${k}" value="${k}" ${i === 0 ? "checked" : ""}><span>${t}</span></label>`).join("")}</div><div class="small text-muted mt-2">正式版會轉到綠界付款頁。</div></div>
      <div class="pt-panel vstack gap-2">
        <label class="form-check"><input class="form-check-input" type="checkbox" id="agree1"> <span class="form-check-label">這是依你的設計客製製作的商品，製作後不適用七天鑑賞期。商品若有瑕疵或與設計不符，仍可聯絡客服處理。</span></label>
        <label class="form-check"><input class="form-check-input" type="checkbox" id="agree2"> <span class="form-check-label">我確認上傳的圖片與文字是我自己的作品或已取得授權，沒有侵害他人的權利，也不含違法內容。</span></label>
        <div class="small text-muted">這兩段是草稿，正式開賣前要請律師看。</div></div>
      <div id="co-err" class="alert alert-danger py-2" hidden></div>
    </div>
    <div class="pt-panel pt-sticky">${S.cart.map((l) => `<div class="d-flex justify-content-between small"><span>${esc(product(l.pid).name)} × ${l.qty}</span><span>${money(l.unit * l.qty)}</span></div>`).join("")}
      <hr><div class="d-flex justify-content-between"><span>商品</span><span>${money(sub)}</span></div><div class="d-flex justify-content-between"><span>運費</span><span id="co-fee"></span></div>
      <div class="d-flex justify-content-between fw-bold fs-5 mt-2"><span>合計</span><span id="co-total"></span></div>
      <button class="btn btn-primary w-100 mt-3" id="co-go">確認下單</button></div></form>`));
  const f = $("#co");
  const upd = () => { const m = f.querySelector("[name=ship]:checked").value; $("#co-cvs").hidden = m === "home"; $("#co-home").hidden = m !== "home"; $("#co-fee").textContent = money(S.ship[m]); $("#co-total").textContent = money(sub + S.ship[m]); };
  f.addEventListener("change", upd); upd();
  $("#pick-store").onclick = () => { S.pickedStore = "範例門市（店號 000123）"; $("#store-name").innerHTML = `已選：<b>${S.pickedStore}</b>`; };
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (id) => $(id).value.trim(), ship = f.querySelector("[name=ship]:checked").value, err = [];
    if (!v("#co-name")) err.push("請填姓名"); if (!/^09\d{8}$/.test(v("#co-phone"))) err.push("手機要是 09 開頭的 10 碼"); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("#co-email"))) err.push("Email 格式不對");
    if (ship === "home" && v("#co-addr").length < 6) err.push("請填完整地址"); if (ship !== "home" && !S.pickedStore) err.push("請選取貨門市");
    if (!$("#agree1").checked || !$("#agree2").checked) err.push("請勾選兩項同意");
    if (err.length) { $("#co-err").hidden = false; $("#co-err").textContent = err.join("；"); return; }
    const btn = $("#co-go"); btn.disabled = true; btn.textContent = "送出中…";
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", rnd = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    const o = { id: nid("o"), no: `DS261221${rnd(6)}`, code: rnd(8), status: "pending_payment", name: v("#co-name"), phone: v("#co-phone"), email: v("#co-email"), ship, store: ship === "home" ? "" : S.pickedStore, address: v("#co-addr"), pay: f.querySelector("[name=pay]:checked").value, vendor: null,
      items: S.cart.map((l) => ({ pid: l.pid, name: product(l.pid).name, variant: product(l.pid).variants.find((x) => x.id === l.variantId)?.name || "", qty: l.qty, unit: l.unit, doc: l.doc, thumb: l.thumb })), fee: S.ship[ship], at: now(), tracking: "", events: [[now(), "買家", "下單"]], fresh: true };
    o.subtotal = sub; o.total = sub + o.fee;
    // 每個商品都能做的廠商只有一家時自動指定
    const common = o.items.map((i) => product(i.pid).vendors).reduce((a, b) => a.filter((x) => b.includes(x)));
    if (common.length === 1) { o.vendor = common[0]; o.events.push([now(), "系統", `自動指定廠商「${S.vendors.find((x) => x.id === common[0]).name}」`]); }
    S.orders.unshift(o); S.cart = []; S.pickedStore = null; S.currentOrder = o.id;
    location.hash = "order";
  });
};

R.order = () => {
  const o = S.orders.find((x) => x.id === S.currentOrder);
  if (!o) return (location.hash = "lookup");
  const code = o.fresh ? o.code : null; o.fresh = false;
  show(frame("shop", "lookup", `<a href="#lookup">查訂單</a> › ${o.no}`, `${code ? `<div class="alert alert-success"><b>訂單已送出！</b> 訂單編號 <b>${o.no}</b>，查詢碼 <b class="pt-code">${code}</b><br><span class="small">查詢碼只顯示這一次。換手機時，用「訂單編號＋查詢碼＋手機末四碼」查。</span></div>` : ""}
  <div class="pt-two pt-two-side"><div class="pt-panel"><div class="d-flex justify-content-between align-items-center mb-2"><h1 class="h5 mb-0">訂單 ${o.no}</h1>${badge(o.status)}</div>
    ${o.status === "pending_payment" ? `<div class="pt-note mb-2">正式版這裡會有「去付款」，轉到綠界。原型可以按這顆假裝付款成功：<button class="btn btn-sm btn-primary" id="fake-pay">假裝付款成功</button></div>` : ""}
    ${o.tracking ? `<p>物流單號：<b>${esc(o.tracking)}</b></p>` : ""}
    ${o.items.map((i) => `<div class="pt-line">${i.thumb ? `<img src="${i.thumb}" alt="">` : ""}<div><b>${esc(i.name)}</b><div class="small text-muted">${i.variant ? esc(i.variant) + "・" : ""}${money(i.unit)} × ${i.qty}</div></div></div>`).join("")}
    <hr><div class="d-flex justify-content-between"><span>運費（${SHIP[o.ship]}）</span><span>${money(o.fee)}</span></div><div class="d-flex justify-content-between fw-bold"><span>合計</span><span>${money(o.total)}</span></div></div>
    <div class="pt-panel"><h2 class="h6">進度</h2>${timeline(o)}</div></div>`));
  const fp = $("#fake-pay"); if (fp) fp.onclick = () => { move(o, "paid", "綠界", "付款成功（原型）"); R.order(); toast("已付款，這筆訂單出現在後台「已付款待製作」"); };
};
const timeline = (o) => `<ol class="pt-tl">${o.events.map(([t, who, msg]) => `<li><span class="text-muted small">${t}</span> <span class="small">${esc(who)}</span> ${esc(msg)}</li>`).join("")}</ol>`;
function move(o, to, who, msg) { o.events.push([now(), who, `${STATUS[to][0]}${msg ? "：" + msg : ""}`]); o.status = to; }

R.lookup = () => show(frame("shop", "lookup", "查訂單", `<div class="pt-two"><div class="pt-panel"><h2 class="h6">用訂單編號查</h2><form id="lk" class="vstack gap-2">
  <input class="form-control" id="lk-no" placeholder="訂單編號（DS 開頭）" aria-label="訂單編號"><input class="form-control" id="lk-code" placeholder="查詢碼" aria-label="查詢碼"><input class="form-control" id="lk-p4" placeholder="手機末四碼" inputmode="numeric" aria-label="手機末四碼">
  <div class="small text-muted">試試看範例：DS261220K7PQ2M／8F3K2Q9A／0001</div><div id="lk-err" class="text-danger small" hidden>找不到這筆訂單，請確認三個欄位</div><button class="btn btn-primary">查詢</button></form></div>
  <div class="pt-panel"><h2 class="h6">這台裝置下過的訂單</h2>${S.orders.filter((o) => !o.name.includes("範例")).map((o) => `<a class="pt-line" href="#order" data-open="${o.id}"><div class="flex-grow-1">${o.no}<div class="small text-muted">${o.at}・${money(o.total)}</div></div>${badge(o.status)}</a>`).join("") || `<div class="text-muted">還沒有。</div>`}</div></div>`));
document.addEventListener("click", (e) => { const a = e.target.closest("[data-open]"); if (a) S.currentOrder = a.dataset.open; });
document.addEventListener("submit", (e) => {
  if (e.target.id !== "lk") return; e.preventDefault();
  const o = S.orders.find((x) => x.no === $("#lk-no").value.trim().toUpperCase() && x.code === $("#lk-code").value.trim().toUpperCase() && x.phone.slice(-4) === $("#lk-p4").value.trim());
  if (!o) { $("#lk-err").hidden = false; return; }
  S.currentOrder = o.id; location.hash = "order";
});

// ───────── 後台 ─────────
const split = (left, right) => `<div class="pt-split"><aside>${left}</aside><section>${right}</section></div>`;
R.admin = () => {
  const by = (s) => S.orders.filter((o) => o.status === s).length;
  const tile = (n, label, tone, f) => `<a class="pt-tile pt-tone-${tone}" href="#admin-orders" data-filter="${f}"><b>${n}</b><span>${label}</span></a>`;
  show(frame("admin", "admin", "", `<div class="pt-tiles">${tile(by("pending_payment"), "待付款", "warning", "pending_payment")}${tile(by("paid"), "已付款待製作", "primary", "paid")}${tile(by("in_production"), "製作中", "info", "in_production")}${tile(S.orders.filter((o) => !o.vendor && ["paid", "in_production"].includes(o.status)).length, "還沒指定廠商", "danger", "novendor")}${tile(by("shipped"), "已出貨", "success", "shipped")}</div>
  <div class="pt-panel mt-3"><h2 class="h6">這個原型可以試</h2><ol class="mb-0"><li>到「訂單」點一筆，改狀態、指定廠商、產生印刷檔（會用你的設計真的畫出 300 dpi 的圖）</li><li>到「產品」改帆布袋的印刷範圍，右邊預覽會跟著動；回到購物頁設計時，虛線框就是新的範圍</li><li>到「貼圖」上傳你自己畫的圖；回到購物頁設計帆布袋，按「貼圖」就選得到</li><li>到「廠商後台」看廠商只看得到自己的訂單，按「開始製作」「已出貨」</li></ol></div>`));
};
document.addEventListener("click", (e) => { const t = e.target.closest("[data-filter]"); if (t) S.orderFilter = t.dataset.filter; });

R["admin-orders"] = () => {
  const f = S.orderFilter || "";
  const list = S.orders.filter((o) => !f || (f === "novendor" ? !o.vendor && ["paid", "in_production"].includes(o.status) : o.status === f));
  const cur = S.orders.find((o) => o.id === S.adminOrder) || list[0];
  const chips = `<div class="pt-chips mb-2"><a class="pt-pill ${!f ? "on" : ""}" href="#admin-orders" data-filter="">全部</a>${Object.entries(STATUS).map(([k, [t]]) => `<a class="pt-pill ${f === k ? "on" : ""}" href="#admin-orders" data-filter="${k}">${t}</a>`).join("")}</div>`;
  const left = chips + `<div class="vstack gap-2">${list.map((o) => `<button class="pt-line text-start ${o === cur ? "on" : ""}" data-aord="${o.id}"><div class="flex-grow-1"><b>${o.no}</b><div class="small text-muted">${o.at}・${esc(o.name)}・${money(o.total)}</div></div>${badge(o.status)}</button>`).join("") || `<div class="text-muted p-2">沒有符合的訂單</div>`}</div>`;
  show(frame("admin", "admin-orders", "🔒 管理員 › 訂單", split(left, cur ? orderDetail(cur) : `<div class="pt-empty">從左邊選一筆訂單。</div>`)));
};
function allowedVendors(o) { return S.vendors.filter((v) => v.active && o.items.every((i) => product(i.pid).vendors.includes(v.id))); }
function orderDetail(o) {
  return `<div class="pt-panel"><div class="d-flex justify-content-between"><div><h2 class="h5 mb-0">${o.no}</h2><div class="small text-muted">${o.at} 下單</div></div>${badge(o.status)}</div>
    <div class="row g-3 small mt-1"><div class="col-md-6"><div class="text-muted">收件人</div>${esc(o.name)}・${esc(o.phone)}<br>${esc(o.email)}</div><div class="col-md-6"><div class="text-muted">寄送</div>${SHIP[o.ship]}<br>${esc(o.store || o.address)}</div>
    <div class="col-md-6"><div class="text-muted">付款</div>${PAY[o.pay]}・${money(o.total)}（運費 ${money(o.fee)}）</div></div></div>
  <div class="pt-panel mt-3"><h3 class="h6">商品與檔案</h3>${o.items.map((i, n) => `<div class="pt-line align-items-start">${i.thumb ? `<img src="${i.thumb}" alt="">` : ""}<div class="flex-grow-1"><b>${esc(i.name)} × ${i.qty}</b><div class="small text-muted">${i.variant ? esc(i.variant) + "・" : ""}${money(i.unit)}</div>
    <div class="d-flex flex-wrap gap-2 mt-2">${product(i.pid).mode === "print" ? `<button class="btn btn-sm btn-outline-primary" data-print="${o.id}:${n}">產生印刷檔</button>` : `<button class="btn btn-sm btn-outline-primary" data-asm="${o.id}:${n}">組裝單</button>`}</div><div class="pt-out" id="out-${o.id}-${n}"></div></div></div>`).join("")}</div>
  <div class="row g-3 mt-0"><div class="col-md-6"><div class="pt-panel h-100"><h3 class="h6">改狀態</h3>${NEXT[o.status].length ? `<div class="pt-chips mb-2">${NEXT[o.status].map((s, i) => `<label class="pt-chip-in"><input type="radio" name="to" value="${s}" ${i === 0 ? "checked" : ""}><span>${STATUS[s][0]}</span></label>`).join("")}</div>
    <input class="form-control mb-2" id="to-msg" placeholder="說明（取消一定要寫原因）"><button class="btn btn-primary" data-move="${o.id}">確定</button>` : `<div class="text-muted small">這個狀態已經結束。</div>`}</div></div>
    <div class="col-md-6"><div class="pt-panel h-100"><h3 class="h6">廠商與物流</h3><select class="form-select mb-2" id="ven" aria-label="指定廠商"><option value="">（還沒指定）</option>${allowedVendors(o).map((v) => `<option value="${v.id}" ${o.vendor === v.id ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select>
    <div class="small text-muted mb-2">只列出能做這筆訂單全部商品的廠商。</div><button class="btn btn-outline-primary" data-ven="${o.id}">儲存</button></div></div></div>
  <div class="pt-panel mt-3"><h3 class="h6">紀錄</h3>${timeline(o)}</div>`;
}
document.addEventListener("click", async (e) => {
  const t = e.target;
  if (t.closest("[data-aord]")) { S.adminOrder = t.closest("[data-aord]").dataset.aord; R["admin-orders"](); }
  if (t.dataset.move) {
    const o = S.orders.find((x) => x.id === t.dataset.move), to = document.querySelector("[name=to]:checked").value, msg = $("#to-msg").value.trim();
    if (to === "cancelled" && !msg) return toast("取消一定要寫原因");
    move(o, to, "管理員", msg); S.adminOrder = o.id; R["admin-orders"](); toast(`已改成「${STATUS[to][0]}」`);
  }
  if (t.dataset.ven) { const o = S.orders.find((x) => x.id === t.dataset.ven), v = $("#ven").value; o.vendor = v || null; o.events.push([now(), "管理員", v ? `指定廠商「${S.vendors.find((x) => x.id === v).name}」` : "取消指定廠商"]); S.adminOrder = o.id; R["admin-orders"](); toast("已儲存"); }
  if (t.dataset.print) await makePrint(t.dataset.print);
  if (t.dataset.asm) makeAssembly(t.dataset.asm);
});

// 印刷檔：照廠商設定的解析度，把設計畫成透明底的大圖（正式版在伺服器做，可輸出 PNG 或 PDF）
async function makePrint(key) {
  const [oid, n] = key.split(":"), o = S.orders.find((x) => x.id === oid), it = o.items[n], out = $(`#out-${oid}-${n}`);
  const v = S.vendors.find((x) => x.id === o.vendor), dpi = v?.dpi || 300;
  if (!it.doc) { out.innerHTML = `<div class="small text-muted mt-2">範例訂單沒有設計稿。自己下一張單再試這顆。</div>`; return; }
  out.innerHTML = `<div class="small mt-2">產生中…</div>`;
  const p = product(it.pid), parts = [];
  for (const vd of it.doc.views) {
    if (!vd.layers.length) continue;
    const pv = p.views.find((x) => x.id === vd.viewId), a = pv.printArea, k = dpi / 25.4;
    const c = document.createElement("canvas"); c.width = Math.round((a.widthMm + 2 * a.bleedMm) * k); c.height = Math.round((a.heightMm + 2 * a.bleedMm) * k);
    const g = c.getContext("2d");
    for (const l of vd.layers) {
      const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = files.get(l.type === "image" ? l.assetId : l.rasterAssetId); });
      if (!img) continue;
      g.save(); g.translate((l.cx + a.bleedMm) * k, (l.cy + a.bleedMm) * k); g.rotate((l.rotationDeg * Math.PI) / 180); g.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1); g.globalAlpha = l.opacity;
      if (l.type === "image" && l.filters?.length) g.filter = l.filters.map((f) => f.kind === "grayscale" ? "grayscale(1)" : f.kind === "sepia" ? "sepia(1)" : f.kind === "brightness" ? `brightness(${f.value})` : f.kind === "contrast" ? `contrast(${f.value})` : `saturate(${f.value})`).join(" ");
      g.drawImage(img, (-l.widthMm / 2) * k, (-l.heightMm / 2) * k, l.widthMm * k, l.heightMm * k); g.restore();
    }
    parts.push({ name: pv.name, url: c.toDataURL("image/png"), w: c.width, h: c.height });
  }
  o.events.push([now(), "管理員", "產生印刷檔"]);
  out.innerHTML = parts.map((x) => `<figure class="pt-print"><img src="${x.url}" alt="${x.name}印刷檔"><figcaption class="small">${x.name}：${x.w} × ${x.h} 像素、${dpi} dpi、含出血 3 mm、透明底${v ? `（照「${esc(v.name)}」的設定${v.format === "pdf" ? "；正式版會輸出 PDF" : ""}）` : "（還沒指定廠商，用預設 300 dpi）"}</figcaption></figure>`).join("") || `<div class="small text-muted mt-2">這個商品沒有要印刷的圖。</div>`;
}
function makeAssembly(key) {
  const [oid, n] = key.split(":"), o = S.orders.find((x) => x.id === oid), it = o.items[n], out = $(`#out-${oid}-${n}`);
  const slots = it.doc?.slots || ["p5", "p5", "p4", "p4", "p20", "p11", "p30", "p35", "p4", "p4", "p5", "p5"].map((beadId) => ({ beadId }));
  const v = S.vendors.find((x) => x.id === o.vendor), cols = v?.fields || ["position", "name", "color", "glyph", "charm"], head = { position: "順序", name: "珠子", color: "顏色", glyph: "字", charm: "吊牌印圖" };
  const cell = (s, i, k) => { const p = part(s.beadId); return k === "position" ? i + 1 : k === "name" ? esc(p?.name) : k === "color" ? `<span class="pt-dot" style="background:${p?.color || "#ccc"}"></span>` : k === "glyph" ? esc(p?.glyph || "") : s.charmLayers?.length ? "有" : ""; };
  const counts = {}; for (const s of slots) counts[part(s.beadId)?.name] = (counts[part(s.beadId)?.name] || 0) + 1;
  out.innerHTML = `<div class="mt-2"><div class="small mb-1">從扣頭一端開始依序穿，共 ${slots.length} 顆${it.doc ? `；手圍 ${it.doc.wristMm / 10} 公分` : "（範例訂單的示意）"}${v ? `；欄位照「${esc(v.name)}」的設定` : ""}</div>
    <div class="scroll"><table class="table table-sm table-bordered mb-2"><thead><tr>${cols.map((k) => `<th>${head[k]}</th>`).join("")}</tr></thead><tbody>${slots.map((s, i) => `<tr>${cols.map((k) => `<td>${cell(s, i, k)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="small">備料：${Object.entries(counts).map(([k, c]) => `${esc(k)} × ${c}`).join("、")}</div></div>`;
}

R["admin-products"] = () => {
  const cur = product(S.adminProduct) || S.products[0];
  const left = `<div class="vstack gap-2">${S.products.map((p) => `<button class="pt-line text-start ${p === cur ? "on" : ""}" data-aprod="${p.id}"><span>${p.mode === "beads" ? "📿" : "👜"}</span><div class="flex-grow-1"><b>${esc(p.name)}</b><div class="small text-muted">${money(p.price)}・${p.vendors.length} 家廠商</div></div><span class="badge text-bg-${p.active ? "success" : "secondary"}">${p.active ? "上架" : "下架"}</span></button>`).join("")}</div>`;
  const pa = cur.views?.[0]?.printArea;
  const right = `<div class="pt-panel"><h2 class="h6">基本資料</h2><div class="row g-2"><div class="col-md-8"><label class="form-label" for="pp-name">名稱</label><input class="form-control" id="pp-name" value="${esc(cur.name)}"></div>
    <div class="col-md-4"><label class="form-label" for="pp-price">底價（元）</label><input class="form-control" id="pp-price" type="number" value="${cur.price}"></div>
    <div class="col-12"><label class="form-check"><input type="checkbox" class="form-check-input" id="pp-active" ${cur.active ? "checked" : ""}> 上架</label></div></div></div>
  <div class="pt-panel mt-3"><h2 class="h6">可以做的廠商</h2><div class="small text-muted mb-2">可以選好幾家；只有一家時下單會自動指定。</div><div class="pt-chips">${S.vendors.map((v) => `<label class="pt-chip-in"><input type="checkbox" class="pp-ven" value="${v.id}" ${cur.vendors.includes(v.id) ? "checked" : ""}><span>${esc(v.name)}</span></label>`).join("")}</div></div>
  ${cur.mode === "print" ? `<div class="pt-panel mt-3"><h2 class="h6">印刷範圍（正面，單位 mm，從白胚左上角量）</h2><div class="pt-two"><div class="row g-2 align-content-start">
      ${[["x", "左"], ["y", "上"], ["widthMm", "寬"], ["heightMm", "高"]].map(([k, t]) => `<div class="col-6"><label class="form-label" for="pa-${k}">${t}</label><input class="form-control pa" id="pa-${k}" data-k="${k}" type="number" value="${pa[k]}"></div>`).join("")}
      <div class="col-6"><label class="form-label" for="pa-bleedMm">出血</label><input class="form-control pa" id="pa-bleedMm" data-k="bleedMm" type="number" value="${pa.bleedMm}"></div>
      <div class="col-6"><label class="form-label" for="pa-zone">禁印區（上方多少 mm 不能印）</label><input class="form-control" id="pa-zone" type="number" value="${pa.noPrintZones[0]?.height || 0}"></div>
      <div class="col-12 small text-muted">正面、背面在正式版各自設定，也可以上傳自己拍的白胚照片。</div></div>
    <div class="pt-pv" id="pa-pv"><img src="${files.get("blank-ivory")}" alt="白胚"><div class="pt-pa"></div><div class="pt-zone"></div></div></div></div>
    <div class="pt-panel mt-3"><h2 class="h6">款式</h2>${cur.variants.map((v) => `<div class="small">${esc(v.name)}：加價 ${v.delta} 元・${v.stock === null ? "不限量" : `庫存 ${v.stock}`}</div>`).join("")}</div>`
    : `<div class="pt-panel mt-3"><h2 class="h6">串珠設定</h2><div class="row g-2">${[["wristMinMm", "手圍最小（mm）"], ["wristMaxMm", "手圍最大（mm）"], ["easeMinMm", "比手圍多（最少）"], ["easeMaxMm", "比手圍多（最多）"]].map(([k, t]) => `<div class="col-md-3 col-6"><label class="form-label" for="bc-${k}">${t}</label><input class="form-control bc" id="bc-${k}" data-k="${k}" type="number" value="${cur.cfg[k]}"></div>`).join("")}</div><div class="small text-muted mt-2">珠子總長（含扣頭）要在「手圍＋最少」到「手圍＋最多」之間才能下單；寬鬆度請廠商確認。</div></div>`}
  <div class="pt-savebar"><button class="btn btn-primary" data-psave="${cur.id}">儲存</button> <a class="btn btn-outline-secondary" href="#p-${cur.id}">看商品頁</a></div>`;
  show(frame("admin", "admin-products", "🔒 管理員 › 產品", split(left, right)));
  if (cur.mode === "print") {
    const draw = () => { const g = (k) => Number($(`#pa-${k}`).value) || 0, box = $("#pa-pv"), pct = (v, t) => `${(v / t) * 100}%`;
      Object.assign(box.querySelector(".pt-pa").style, { left: pct(g("x"), 380), top: pct(g("y"), 420), width: pct(g("widthMm"), 380), height: pct(g("heightMm"), 420) });
      const z = Number($("#pa-zone").value) || 0; Object.assign(box.querySelector(".pt-zone").style, { left: pct(g("x"), 380), top: pct(g("y"), 420), width: pct(g("widthMm"), 380), height: pct(z, 420), display: z ? "block" : "none" }); };
    view.querySelectorAll(".pa, #pa-zone").forEach((i) => i.addEventListener("input", draw)); draw();
  }
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-aprod]"); if (a) { S.adminProduct = a.dataset.aprod; R["admin-products"](); }
  const s = e.target.dataset?.psave; if (!s) return;
  const p = product(s); p.name = $("#pp-name").value.trim() || p.name; p.price = Math.max(0, Number($("#pp-price").value) || 0); p.active = $("#pp-active").checked;
  p.vendors = [...view.querySelectorAll(".pp-ven:checked")].map((x) => x.value);
  if (p.mode === "print") for (const v of p.views) { for (const i of view.querySelectorAll(".pa")) v.printArea[i.dataset.k] = Number(i.value) || 0; const z = Number($("#pa-zone").value) || 0; v.printArea.noPrintZones = z ? [{ x: 0, y: 0, width: v.printArea.widthMm, height: z }] : []; }
  else for (const i of view.querySelectorAll(".bc")) p.cfg[i.dataset.k] = Number(i.value) || 0;
  S.adminProduct = p.id; R["admin-products"](); toast("已儲存；回購物頁設計時就會用新的設定");
});

R["admin-beads"] = () => {
  const KIND = { bead: "珠子", spacer: "隔珠", letter: "字母珠", charm: "吊牌", cord: "繩子", clasp: "扣頭" };
  const cur = part(S.adminPart);
  const left = `<button class="btn btn-sm btn-primary mb-2" data-pnew="1">＋ 新增零件</button>${Object.entries(KIND).map(([k, t]) => { const rows = S.parts.filter((p) => p.kind === k); return `<details ${k === (cur?.kind || "bead") ? "open" : ""}><summary class="fw-semibold py-1">${t}（${rows.length}）</summary><div class="vstack gap-1 mb-2">${rows.map((p) => `<button class="pt-line text-start ${p === cur ? "on" : ""}" data-apart="${p.id}"><span class="pt-dot" style="background:${p.color || "#ddd"}"></span><div class="flex-grow-1">${esc(p.name)}<div class="small text-muted">${p.lengthMm} mm・${money(p.price)}</div></div>${p.active ? "" : `<span class="badge text-bg-secondary">停用</span>`}</button>`).join("")}</div></details>`; }).join("")}`;
  const f = cur || (S.newPart ? { id: "", kind: "bead", name: "", lengthMm: 8, price: 10, color: "#c9b79c", active: true } : null);
  const right = f ? `<div class="pt-panel"><h2 class="h6">${f.id ? `修改：${esc(f.name)}` : "新增零件"}</h2><div class="row g-2">
    <div class="col-md-6"><label class="form-label" for="bp-kind">種類</label><select class="form-select" id="bp-kind">${Object.entries(KIND).map(([k, t]) => `<option value="${k}" ${f.kind === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <div class="col-md-6"><label class="form-label" for="bp-name">名稱</label><input class="form-control" id="bp-name" value="${esc(f.name)}"></div>
    <div class="col-4"><label class="form-label" for="bp-len">沿線長度（mm）</label><input class="form-control" id="bp-len" type="number" step="0.1" value="${f.lengthMm}"></div>
    <div class="col-4"><label class="form-label" for="bp-price">價格（元）</label><input class="form-control" id="bp-price" type="number" value="${f.price}"></div>
    <div class="col-4"><label class="form-label" for="bp-color">顏色</label><input class="form-control form-control-color w-100" id="bp-color" type="color" value="${f.color || "#c9b79c"}"></div>
    <div class="col-12"><label class="form-check"><input type="checkbox" class="form-check-input" id="bp-active" ${f.active ? "checked" : ""}> 可以選</label></div></div>
    <div class="pt-savebar"><button class="btn btn-primary" data-bsave="${f.id}">儲存</button></div></div>` : `<div class="pt-empty">從左邊選一個零件，或新增。改完回購物頁設計串珠就會看到。</div>`;
  show(frame("admin", "admin-beads", "🔒 管理員 › 串珠零件", split(left, right)));
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-apart]"); if (a) { S.adminPart = a.dataset.apart; S.newPart = false; R["admin-beads"](); }
  if (e.target.dataset?.pnew) { S.adminPart = null; S.newPart = true; R["admin-beads"](); }
  if (e.target.dataset?.bsave === undefined) return;
  const id = e.target.dataset.bsave, name = $("#bp-name").value.trim(); if (!name) return toast("請填名稱");
  const v = { kind: $("#bp-kind").value, name, lengthMm: Number($("#bp-len").value) || 0, price: Number($("#bp-price").value) || 0, color: $("#bp-color").value, active: $("#bp-active").checked };
  let p = part(id); if (p) Object.assign(p, v); else { p = { id: nid("p"), glyph: null, printable: false, stock: null, ...v }; S.parts.push(p); }
  S.adminPart = p.id; S.newPart = false; R["admin-beads"](); toast("已儲存");
});

R["admin-stickers"] = () => {
  const cur = S.stickers.find((x) => x.id === S.adminSticker);
  const groups = [...new Set(S.stickers.map((x) => x.category))];
  const left = `<button class="btn btn-sm btn-primary mb-2" data-snew="1">＋ 上傳貼圖</button>${groups.map((g) => { const rows = S.stickers.filter((x) => x.category === g); return `<details open><summary class="fw-semibold py-1">${esc(g || "沒分類")}（${rows.length}）</summary><div class="vstack gap-1 mb-2">${rows.map((x) => `<button class="pt-line text-start ${x === cur ? "on" : ""}" data-astk="${x.id}"><img class="ds-stk-thumb" src="${files.get(x.fileId)}" alt=""><div class="flex-grow-1">${esc(x.name)}</div>${x.active ? "" : `<span class="badge text-bg-secondary">下架</span>`}</button>`).join("")}</div></details>`; }).join("") || `<div class="text-muted p-2">還沒有貼圖</div>`}`;
  const cats = `<datalist id="stk-cats">${groups.filter(Boolean).map((g) => `<option value="${esc(g)}">`).join("")}</datalist>`;
  const right = cur ? `<div class="pt-panel"><h2 class="h6">修改：${esc(cur.name)}</h2><img class="ds-stk-thumb mb-2" style="width:160px;height:160px" src="${files.get(cur.fileId)}" alt="">
    <div class="row g-2"><div class="col-md-6"><label class="form-label" for="sk-name">名稱</label><input class="form-control" id="sk-name" value="${esc(cur.name)}"></div><div class="col-md-6"><label class="form-label" for="sk-cat">分類</label><input class="form-control" id="sk-cat" value="${esc(cur.category)}" list="stk-cats"></div>
    <div class="col-12"><label class="form-check"><input type="checkbox" class="form-check-input" id="sk-active" ${cur.active ? "checked" : ""}> 買家可以選</label></div></div>${cats}
    <div class="pt-savebar"><button class="btn btn-primary" data-ssave="${cur.id}">儲存</button> <button class="btn btn-outline-danger" data-sdel="${cur.id}">刪除</button></div></div>`
    : `<div class="pt-panel"><h2 class="h6">上傳貼圖</h2><p class="small text-muted">可以一次選好幾張。建議用透明底的 PNG（不用再去背）；名稱先用檔名，之後可以改。</p>
    <div class="row g-2"><div class="col-md-8"><label class="form-label" for="sk-files">圖片</label><input class="form-control" id="sk-files" type="file" accept="image/png,image/webp,image/jpeg" multiple></div><div class="col-md-4"><label class="form-label" for="sk-newcat">分類</label><input class="form-control" id="sk-newcat" list="stk-cats" placeholder="例如：動物"></div></div>${cats}
    <button class="btn btn-primary mt-3" id="sk-up">上傳</button><div class="small text-muted mt-2">原型裡上傳的圖只留在這個頁面，重新整理就不見；正式版會存起來。</div></div>`;
  show(frame("admin", "admin-stickers", "🔒 管理員 › 貼圖", split(left, right)));
};
document.addEventListener("click", async (e) => {
  const a = e.target.closest("[data-astk]"); if (a) { S.adminSticker = a.dataset.astk; R["admin-stickers"](); }
  if (e.target.dataset?.snew) { S.adminSticker = null; R["admin-stickers"](); }
  if (e.target.id === "sk-up") {
    const list = [...$("#sk-files").files]; if (!list.length) return toast("請選圖片");
    const category = $("#sk-newcat").value.trim(); let ok = 0;
    for (const f of list) {
      try { const bmp = await createImageBitmap(f); const fileId = nid("f"); files.set(fileId, URL.createObjectURL(f)); S.stickers.push({ id: nid("s"), name: f.name.replace(/\.[A-Za-z0-9]+$/, "").slice(0, 30) || "貼圖", category, fileId, width: bmp.width, height: bmp.height, active: true }); ok++; } catch { /* 不是圖片就跳過 */ }
    }
    R["admin-stickers"](); toast(ok === list.length ? `已上傳 ${ok} 張；回購物頁設計帆布袋就選得到` : `上傳了 ${ok} 張，有 ${list.length - ok} 個檔案不是圖片`);
  }
  const sv = e.target.dataset?.ssave;
  if (sv) { const x = S.stickers.find((k) => k.id === sv); Object.assign(x, { name: $("#sk-name").value.trim() || x.name, category: $("#sk-cat").value.trim(), active: $("#sk-active").checked }); R["admin-stickers"](); toast("已儲存"); }
  const sd = e.target.dataset?.sdel;
  if (sd) { S.stickers = S.stickers.filter((k) => k.id !== sd); S.adminSticker = null; R["admin-stickers"](); toast("已刪除；已經用到這張貼圖的設計不受影響"); }
});

R["admin-vendors"] = () => {
  const cur = S.vendors.find((v) => v.id === S.adminVendor) || S.vendors[0];
  const F = { position: "順序", name: "珠子名稱", color: "顏色", glyph: "字", charm: "吊牌印圖" };
  const left = `<div class="vstack gap-2">${S.vendors.map((v) => `<button class="pt-line text-start ${v === cur ? "on" : ""}" data-aven="${v.id}"><div class="flex-grow-1"><b>${esc(v.name)}</b><div class="small text-muted">待處理 ${S.orders.filter((o) => o.vendor === v.id && ["paid", "in_production"].includes(o.status)).length} 筆</div></div></button>`).join("")}</div>`;
  const right = `<div class="pt-panel"><h2 class="h6">${esc(cur.name)}</h2><div class="row g-2"><div class="col-md-6"><label class="form-label" for="vd-name">名稱</label><input class="form-control" id="vd-name" value="${esc(cur.name)}"></div><div class="col-md-6"><label class="form-label" for="vd-contact">聯絡方式</label><input class="form-control" id="vd-contact" value="${esc(cur.contact)}"></div></div>
    <h3 class="h6 mt-3">檔案格式（問過廠商再改）</h3><div class="row g-2"><div class="col-md-4"><label class="form-label" for="vd-format">格式</label><select class="form-select" id="vd-format"><option value="png">PNG（透明底）</option><option value="pdf" ${cur.format === "pdf" ? "selected" : ""}>PDF（實際尺寸）</option></select></div>
    <div class="col-md-4"><label class="form-label" for="vd-dpi">解析度</label><select class="form-select" id="vd-dpi">${[150, 200, 300, 600].map((d) => `<option ${cur.dpi === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
    <div class="col-12"><div class="small text-muted">串珠組裝單要哪些欄位</div><div class="pt-chips">${Object.entries(F).map(([k, t]) => `<label class="pt-chip-in"><input type="checkbox" class="vd-f" value="${k}" ${cur.fields.includes(k) ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></div></div>
    <div class="pt-savebar"><button class="btn btn-primary" data-vsave="${cur.id}">儲存</button> <a class="btn btn-outline-secondary" href="#vendor" data-asvendor="${cur.id}">看這家的廠商後台</a></div></div>`;
  show(frame("admin", "admin-vendors", "🔒 管理員 › 廠商", split(left, right)));
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-aven]"); if (a) { S.adminVendor = a.dataset.aven; R["admin-vendors"](); }
  const av = e.target.closest("[data-asvendor]"); if (av) S.vendorView = av.dataset.asvendor;
  const id = e.target.dataset?.vsave; if (!id) return;
  const v = S.vendors.find((x) => x.id === id); Object.assign(v, { name: $("#vd-name").value.trim() || v.name, contact: $("#vd-contact").value, format: $("#vd-format").value, dpi: Number($("#vd-dpi").value), fields: [...view.querySelectorAll(".vd-f:checked")].map((x) => x.value) });
  R["admin-vendors"](); toast("已儲存；之後產生的印刷檔、組裝單照新設定");
});

R["admin-settings"] = () => show(frame("admin", "admin-settings", "🔒 管理員 › 設定", `<div class="pt-two"><div class="pt-panel"><h2 class="h6">運費</h2>${Object.entries(SHIP).map(([k, t]) => `<div class="d-flex align-items-center gap-2 mb-2"><label class="flex-grow-1" for="sh-${k}">${t}</label><div class="input-group" style="max-width:12rem"><input class="form-control" id="sh-${k}" data-k="${k}" type="number" value="${S.ship[k]}"><span class="input-group-text">元</span></div></div>`).join("")}<button class="btn btn-primary" id="sh-save">儲存</button></div>
  <div class="pt-panel"><h2 class="h6">外部服務（正式版）</h2><ul class="small mb-0"><li>綠界金流與門市地圖：設好金鑰才會啟用；沒設時付款由後台確認</li><li>圖片儲存：Vercel Blob</li><li>電子發票：第一版只預留欄位，上線前問會計師</li><li>Email 通知：還沒接</li></ul></div></div>`));
document.addEventListener("click", (e) => { if (e.target.id !== "sh-save") return; for (const k of Object.keys(SHIP)) S.ship[k] = Math.max(0, Number($(`#sh-${k}`).value) || 0); toast("已儲存，結帳頁會用新運費"); });

// ───────── 廠商後台 ─────────
R.vendor = () => {
  const v = S.vendors.find((x) => x.id === S.vendorView) || S.vendors[0];
  const mine = S.orders.filter((o) => o.vendor === v.id && ["paid", "in_production", "shipped"].includes(o.status));
  const cur = mine.find((o) => o.id === S.vendorOrder) || mine[0];
  const left = `<label class="form-label small" for="vv">現在看的廠商（原型用；正式版廠商自己登入）</label><select class="form-select mb-2" id="vv">${S.vendors.map((x) => `<option value="${x.id}" ${x === v ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
    <div class="vstack gap-2">${mine.map((o) => `<button class="pt-line text-start ${o === cur ? "on" : ""}" data-vord="${o.id}"><div class="flex-grow-1"><b>${o.no}</b><div class="small text-muted">${o.at}</div></div>${badge(o.status)}</button>`).join("") || `<div class="text-muted p-2">目前沒有分給這家的訂單</div>`}</div>`;
  const step = cur && { paid: ["in_production", "開始製作"], in_production: ["shipped", "已出貨"] }[cur.status];
  const right = cur ? `<div class="pt-panel"><div class="d-flex justify-content-between"><h2 class="h5">${cur.no}</h2>${badge(cur.status)}</div><div class="small"><div class="text-muted">出貨資料（只顯示出貨需要的）</div>${esc(cur.name)}・${esc(cur.phone)}<br>${SHIP[cur.ship]}：${esc(cur.store || cur.address)}</div></div>
    <div class="pt-panel mt-3"><h3 class="h6">要做的東西</h3>${cur.items.map((i, n) => `<div class="pt-line align-items-start">${i.thumb ? `<img src="${i.thumb}" alt="">` : ""}<div class="flex-grow-1"><b>${esc(i.name)} × ${i.qty}</b><div class="small text-muted">${esc(i.variant)}</div><div class="mt-2">${product(i.pid).mode === "print" ? `<button class="btn btn-sm btn-outline-primary" data-print="${cur.id}:${n}">下載印刷檔</button>` : `<button class="btn btn-sm btn-outline-primary" data-asm="${cur.id}:${n}">組裝單</button>`}</div><div class="pt-out" id="out-${cur.id}-${n}"></div></div></div>`).join("")}</div>
    ${step ? `<div class="pt-panel mt-3"><h3 class="h6">回報進度</h3>${step[0] === "shipped" ? `<input class="form-control mb-2" id="trk" placeholder="物流單號（必填）" aria-label="物流單號">` : ""}<button class="btn btn-primary" data-vstep="${cur.id}" data-to="${step[0]}">${step[1]}</button></div>` : ""}` : `<div class="pt-empty">從左邊選一筆訂單。後台把訂單指定給這家廠商後，就會出現在這裡。</div>`;
  show(frame("vendor", "vendor", `廠商後台 › ${esc(v.name)}`, split(left, right)));
  $("#vv").onchange = (e) => { S.vendorView = e.target.value; S.vendorOrder = null; R.vendor(); };
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-vord]"); if (a) { S.vendorOrder = a.dataset.vord; R.vendor(); }
  const s = e.target.dataset?.vstep; if (!s) return;
  const o = S.orders.find((x) => x.id === s), to = e.target.dataset.to;
  if (to === "shipped") { const t = $("#trk").value.trim(); if (!t) return toast("請填物流單號"); o.tracking = t; }
  move(o, to, `廠商 ${S.vendors.find((x) => x.id === o.vendor).name}`, to === "shipped" ? `物流單號 ${o.tracking}` : ""); S.vendorOrder = o.id; R.vendor(); toast(`已回報「${STATUS[to][0]}」，買家的訂單頁也會看到`);
});

// ───────── 路由（只用 #名稱） ─────────
function route() {
  const h = location.hash.slice(1) || "home";
  if (h.startsWith("p-") && product(h.slice(2))) return productPage(product(h.slice(2)));
  (R[h] || R.home)();
}
addEventListener("hashchange", route);
route();
}
