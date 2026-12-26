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

// 其他範例商品（組頁面時由 src/sample-products.ts 放進來；白胚是 SVG 示意圖）
const CATALOG = /*__CATALOG__*/ [];
CATALOG.forEach((c) => files.set(`cover-${c.slug}`, c.cover));
CATALOG.forEach((c) => c.views.forEach((v) => files.set(`blank-${c.slug}-${v.id}`, v.url)));
const coverOf = (p) => (p.mode === "print" ? files.get(`cover-${p.baseId || p.id}`) || blankOf(p) : K.svg(p, p.sample || K.empty(p), S.parts));
/** 圖：網址用 img；SVG 直接放進頁面（字型才會正確） */
const pic = (src, alt = "") => (String(src).startsWith("<svg") ? `<span class="pt-svg" role="img" aria-label="${esc(alt)}">${src}</span>` : `<img src="${src}" alt="${esc(alt)}">`);
const blankOf = (p, variantId, i = 0) => files.get((p.baseId || p.id) === "tote" ? (variantId === "black" ? "blank-black" : "blank-ivory") : p.views[i].blankFileId);

// 六種做法與各做法的範例商品（組頁面時由 src/sample-kinds.ts 放進來）
const KD = /*__KIND_DATA__*/ {};
const K = window.DSKinds;
const area = (id) => ({ id, x: 70, y: 120, widthMm: 240, heightMm: 260, bleedMm: 3, minDpi: 150, printDpi: 300, noPrintZones: [] });
const FONTS = /*__FONTS__*/ [];
const SHAPES = /*__SHAPES__*/ [];
const TEMPLATES = /*__TEMPLATES__*/ [];
DSDraw.init({ shapes: SHAPES, fonts: FONTS });
const S = {
  vendors: [
    { id: "v1", name: "大印刷廠", contact: "02-0000-0000（範例）", format: "png", dpi: 300, bleed: "", fields: ["position", "name", "color", "glyph", "charm"], active: true },
    { id: "v2", name: "小珠珠工坊", contact: "line：beads-demo（範例）", format: "pdf", dpi: 300, bleed: "", fields: ["position", "name", "glyph", "charm"], active: true },
  ],
  products: [
    {
      id: "tote", slug: "tote", name: "客製帆布袋", mode: "print", price: 390, summary: "正面與背面皆可印製，可放上照片或插畫", active: true, vendors: ["v1", "v2"],
      desc: "厚磅棉質帆布袋，約 38 × 42 公分。可印範圍約 24 × 26 公分，正面與背面可分別設計。",
      variants: [{ id: "ivory", name: "米白", delta: 0, stock: null }, { id: "black", name: "黑色", delta: 30, stock: 5 }],
      views: [
        { id: "front", name: "正面", blankFileId: "blank-ivory", blankWidthMm: 380, blankHeightMm: 420, printArea: area("front") },
        { id: "back", name: "背面", blankFileId: "blank-ivory", blankWidthMm: 380, blankHeightMm: 420, printArea: area("back") },
      ],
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
S.parts.push(...KD.parts);
S.products.push(...CATALOG.map((c) => ({
  id: c.slug, slug: c.slug, name: c.name, mode: "print", price: c.price, summary: c.summary, desc: c.description, how: c.how, kind: c.kind, active: c.kind !== "print" || ["tshirt", "hoodie", "pillow", "puzzle", "socks", "blanket", "pet-shirt", "stickers", "luggage-tag"].includes(c.slug), vendors: ["v1"],
  variants: c.variants.map((v, k) => ({ id: `${c.slug}-v${k}`, name: v.name, delta: v.delta, stock: null })),
  views: c.views.map((v) => ({ id: v.id, name: v.name, blankFileId: `blank-${c.slug}-${v.id}`, blankWidthMm: v.w, blankHeightMm: v.h, printArea: { id: v.id, x: v.area.x, y: v.area.y, widthMm: v.area.w, heightMm: v.area.h, bleedMm: 3, minDpi: 150, printDpi: 300, noPrintZones: v.zones || [], ...(v.minDpi ? { minDpi: v.minDpi, printDpi: v.printDpi } : {}) } })),
})));
S.products.find((p) => p.id === "tote").active = false;
S.products.push(...KD.products.map((p) => ({ ...p, slug: p.id, active: true, variants: [], vendors: p.mode === "beads" ? ["v2"] : ["v1", "v2"] })));
// 商品分類：後台可改名稱、排序、隱藏與新增；每一類對應一種做法
S.cats = KD.kinds.map((k) => ({ id: k.id, name: k.name, kind: k.id, mode: k.engine, desc: k.desc, active: true }));
for (const p of S.products) p.cat = p.kind ||= p.mode;
const catOf = (id) => S.cats.find((c) => c.id === id);
const kindName = (id) => KD.kinds.find((k) => k.id === id).name;
const STATUS = { pending_payment: ["待付款", "warning"], paid: ["已付款", "primary"], in_production: ["製作中", "info"], shipped: ["已出貨", "info"], arrived: ["已到店", "success"], completed: ["完成", "success"], cancelled: ["已取消", "secondary"] };
const NEXT = { pending_payment: ["paid", "cancelled"], paid: ["in_production", "cancelled"], in_production: ["shipped"], shipped: ["arrived"], arrived: ["completed"], completed: [], cancelled: [] };
const SHIP = { cvs_711: "7-ELEVEN 取貨", cvs_family: "全家取貨", home: "宅配到府" };
const PAY = { credit: "信用卡", cvs_code: "超商代碼", atm: "ATM 轉帳" };
const TONE_IC = { success: "✓", warning: "!", danger: "×", info: "i", primary: "•", secondary: "–" };
const tag = (tone, text) => `<span class="ds-badge ds-badge-${tone}"><span class="ds-badge-ic" aria-hidden="true">${TONE_IC[tone] || "•"}</span>${text}</span>`;
const badge = (st) => tag(STATUS[st][1], STATUS[st][0]);
const ic = (n) => `<span class="kama-i kama-i-${n}" aria-hidden="true"></span>`;
const head = (title, sub, actions) => `<div class="ds-head"><div class="ds-head-main"><h1 class="fs-5 fw-bold mb-0">${title}</h1>${sub ? `<p class="ds-sub">${sub}</p>` : ""}</div>${actions ? `<div class="ds-head-actions">${actions}</div>` : ""}</div>`;
const SET_TABS = [["admin-settings", "運費與付款"], ["admin-vendors", "廠商"], ["admin-ai", "AI 生圖"], ["admin-services", "外部服務"]];
const setTabs = (on) => `<nav class="kama-subtabs" aria-label="設定">${SET_TABS.map(([h, t]) => `<a class="kama-subtab ${on === h ? "active" : ""}" href="#${h}" ${on === h ? 'aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;
const ask = (text, ok, danger) => window.dsAsk(text, ok, danger);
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
    if (l.hidden) continue;
    if (l.slot) { out.push({ level: "error", message: `${viewName}：版型的照片位置尚未放入照片；請放入照片，或刪除該位置。` }); continue; }
    const c = corners(l);
    if (l.tile) continue;
    if (!overlap(c, op)) { out.push({ level: "error", message: `${viewName}：此圖層完全位於可印刷範圍之外。` }); continue; }
    if (!c.every((p) => p.x >= o.x - 1e-6 && p.y >= o.y - 1e-6 && p.x <= o.x + o.w + 1e-6 && p.y <= o.y + o.h + 1e-6)) out.push({ level: "warning", message: `${viewName}：部分內容超出可印刷範圍，超出部分不會印製。` });
    for (const z of a.noPrintZones) if (overlap(c, [{ x: z.x, y: z.y }, { x: z.x + z.width, y: z.y }, { x: z.x + z.width, y: z.y + z.height }, { x: z.x, y: z.y + z.height }])) { out.push({ level: "error", message: `${viewName}：內容與禁印區重疊，請移開。` }); break; }
    if (l.type === "image") { const dpi = Math.min((l.pixelWidth * (l.crop?.width ?? 1)) / (l.widthMm / 25.4), (l.pixelHeight * (l.crop?.height ?? 1)) / (l.heightMm / 25.4)); if (dpi < a.minDpi) out.push({ level: "warning", message: `${viewName}：圖片放大後解析度不足，印製後可能模糊（約 ${Math.floor(dpi)} dpi）。` }); }
  }
  return out;
}
function priceOf(p, doc, variantId) {
  const issues = [];
  let unit = p.price;
  if (p.variants.length) { const v = p.variants.find((x) => x.id === variantId); if (!v) issues.push({ level: "error", message: "請先選擇款式。" }); else unit += v.delta; }
  if (p.mode === "print") {
    let n = 0;
    for (const vd of doc.views) { const pv = p.views.find((x) => x.id === vd.viewId); if (!pv) continue; n += vd.layers.filter((l) => !l.hidden).length + (vd.background ? 1 : 0); issues.push(...checkLayers(pv.printArea, vd.layers, pv.name)); }
    if (!n) issues.push({ level: "error", code: "empty", message: "尚未加入任何圖片或文字。" });
    else if (p.kind === "cards") { const none = p.views.filter((v) => { const d = doc.views.find((x) => x.viewId === v.id); return !d || (!d.layers.some((l) => !l.hidden) && !d.background); }); if (none.length) issues.push({ level: "warning", message: `尚有 ${none.length} 頁空白：${none.slice(0, 4).map((v) => v.name).join("、")}${none.length > 4 ? "等" : ""}。` }); }
    return { price: unit, issues, beads: null };
  }
  const r = K.price(p, doc, S.parts);
  return { ...r, issues: [...issues, ...r.issues] };
}

const AI_STYLES = /*__AI_STYLES__*/ [];
let aiLeft = 5;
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
  // AI 生圖：原型不呼叫 AI，等 1.5 秒後給一張範例貼圖
  if (u.pathname === "/api/ai-image") {
    await new Promise((r) => setTimeout(r, 1500));
    if (aiLeft <= 0) return reply({ error: "您今日的 AI 生圖次數已用完，請於明日再試。", left: 0 }, 429);
    const i = aiLeft-- % STICKERS.length, x = STICKERS[i];
    return reply({ id: `stk-${i}`, width: x.w, height: x.h, left: aiLeft });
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

const loadImg = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
async function loadAll(vd) {
  await Promise.all(vd.layers.filter((l) => l.type === "text").map((l) => DSDraw.loadFont(l)));
  return new Map(await Promise.all(vd.layers.filter((l) => l.type === "image").map(async (l) => [l.assetId, await loadImg(files.get(l.assetId))])));
}
// 購物車縮圖：在瀏覽器把設計畫在白胚上（正式系統是伺服器畫）
async function thumbOf(p, doc, variantId) {
  const c = document.createElement("canvas");
  if (p.mode !== "print") return K.svg(p, doc, S.parts);
  const used = (v) => doc.views.find((x) => x.viewId === v.id && (x.layers.some((l) => !l.hidden) || x.background));
  const v = p.views.find(used) || p.views[0], k = 228 / v.blankWidthMm; c.width = v.blankWidthMm * k; c.height = v.blankHeightMm * k;
  const g = c.getContext("2d"), a = v.printArea, vd = used(v);
  const blank = await loadImg(blankOf(p, variantId, p.views.indexOf(v)));
  if (blank) g.drawImage(blank, 0, 0, c.width, c.height);
  if (vd) { const imgs = await loadAll(vd); g.save(); g.translate(a.x * k, a.y * k); g.beginPath(); g.rect(0, 0, a.widthMm * k, a.heightMm * k); g.clip(); DSDraw.view(g, vd, k, a, (id) => imgs.get(id), { print: true }); g.restore(); }
  return c.toDataURL();
}

// ───────── 畫面外框 ─────────
const SHOP_TABS = [["home", "grid", "商品"], ["cart", "box", "購物車"], ["lookup", "search", "訂單查詢"]];
const ADMIN_TABS = [["admin", "layout", "總覽"], ["admin-orders", "file", "訂單"], ["admin-products", "box", "產品"], ["admin-beads", "grid", "串珠零件"], ["admin-stickers", "star", "貼圖"], ["admin-settings", "settings", "設定"]];
function frame(area, active, crumbs, body) {
  const tabs = area === "admin" ? ADMIN_TABS : area === "vendor" ? [["vendor", "file", "訂單"]] : SHOP_TABS;
  const cartN = S.cart.reduce((s, i) => s + i.qty, 0);
  return `<header class="pt-top"><div class="pt-wrap pt-top-in">
    <a class="pt-brand" href="#${area === "shop" ? "home" : area === "vendor" ? "vendor" : "admin"}"><span class="pt-logo">DIY</span><span><small>${area === "admin" ? "系統管理" : area === "vendor" ? "廠商後台" : "客製小物"}</small><b>DIY 工作室</b></span><span class="pt-chip">原型</span></a>
    <nav class="pt-tabs">${tabs.map(([h, i, t]) => `<a href="#${h}" class="${active === h ? "on" : ""}" ${active === h ? 'aria-current="page"' : ""}>${ic(i)} ${t}${h === "cart" && cartN ? ` <span class="badge text-bg-primary">${cartN}</span>` : ""}</a>`).join("")}</nav>
    <div class="pt-switch">${area === "shop" ? `<a class="btn btn-sm btn-outline-secondary" href="#admin">🔒 系統管理</a>` : `<a class="btn btn-sm btn-outline-secondary" href="#home">購物頁面</a>${area === "admin" ? ` <a class="btn btn-sm btn-outline-secondary" href="#vendor">廠商後台</a>` : ` <a class="btn btn-sm btn-outline-secondary" href="#admin">🔒 系統管理</a>`}`}</div>
  </div></header>
  <main class="pt-wrap pt-main">${crumbs ? `<nav class="pt-crumbs">${crumbs}</nav>` : ""}${body}</main>
  <footer class="pt-wrap pt-foot small text-muted">本頁為原型：資料皆為範例，重新整理後將恢復初始狀態；不會實際付款、寄信或儲存。</footer>`;
}
const view = $("#view");
function show(html) { view.innerHTML = html; window.scrollTo(0, 0); }
const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => (t.hidden = true), 2600); };

// ───────── 買家頁面 ─────────
const R = {};
/** 一組卡片在電腦上一排放幾個（風格規範一之二之二）：5 個以內一排放完；更多就挑最後一排空格最少的欄數 */
const rowCols = (n) => { const blank = (c) => (c - (n % c)) % c, lg = n <= 5 ? Math.max(2, n) : [4, 5, 3].reduce((b, c) => (blank(c) < blank(b) ? c : b)); return `row row-cols-2 row-cols-md-${Math.min(3, Math.max(2, n))} row-cols-lg-${lg} g-3`; };
const card = (p) => `<div class="col"><a class="pt-card w-100 h-100" href="#p-${p.id}"><div class="pt-card-img">${pic(coverOf(p))}</div><div class="pt-card-body"><b>${esc(p.name)}</b><div class="text-muted small">${esc(p.summary)}</div><div class="pt-price">${money(p.price)} <small class="text-muted">起</small></div></div></a></div>`;
function home(catId) {
  const cats = S.cats.filter((c) => c.active && S.products.some((p) => p.active && p.cat === c.id)), cur = cats.find((c) => c.id === catId);
  const list = (c) => S.products.filter((p) => p.active && p.cat === c.id);
  // 首頁：先選做法（圖卡）；進到某一類才列商品，上方可直接換類
  if (!cur) return show(frame("shop", "home", "", `<section class="pt-hero"><h1>選一種做法，動手設計專屬於您的商品</h1><p>共 ${cats.length} 種做法、${cats.reduce((n, c) => n + list(c).length, 0)} 款商品。於線上完成設計後下單，即由合作工坊製作並寄送。</p></section>
    <div class="pt-kindgrid ${rowCols(cats.length)}">${cats.map((c) => `<div class="col"><a class="pt-card w-100 h-100" href="#c-${c.id}"><div class="pt-card-img">${pic(coverOf(list(c)[0]))}</div><div class="pt-card-body"><b>${esc(c.name)}</b><div class="text-muted small">${esc(c.desc)}</div><div class="small pt-price">${list(c).length} 款商品</div></div></a></div>`).join("")}</div>`));
  show(frame("shop", "home", `<a href="#home">商品</a> › ${esc(cur.name)}`, `<nav class="kama-chips" aria-label="切換做法">${cats.map((c) => `<a href="#c-${c.id}" class="ds-chip-link ${c === cur ? "on" : ""}" ${c === cur ? 'aria-current="page"' : ""}>${esc(c.name)}</a>`).join("")}</nav>
    <section>${head(esc(cur.name), esc(cur.desc))}<div class="${rowCols(list(cur).length)}">${list(cur).map(card).join("")}</div></section>`));
}
R.home = () => home();

function productPage(p) {
  return show(frame("shop", "home", `<a href="#home">商品</a> › <a href="#c-${p.cat}">${esc(catOf(p.cat)?.name)}</a> › ${esc(p.name)}`, `<div class="pt-two">
    <div class="pt-gallery">${pic(coverOf(p), `${p.name}範例`)}</div>
    <div><h1 class="fs-5 fw-bold mb-0">${esc(p.name)}</h1><div class="pt-price fs-5 mb-2">${money(p.price)} <small class="text-muted">起</small></div>
      <p class="text-muted">${esc(p.mode === "print" ? p.how || "可上傳圖片或加入文字，拖曳、縮放、旋轉後印製。" : p.summary)}</p>
      <p>${esc(p.desc)}</p>
      ${p.variants.length ? `<div class="form-label fw-medium">選擇款式</div><div class="pt-chips mb-3">${p.variants.map((v, i) => `<label class="pt-chip-in"><input type="radio" name="variant" value="${v.id}" ${i === 0 ? "checked" : ""}><span>${esc(v.name)}${v.delta ? `（+${v.delta}）` : ""}</span></label>`).join("")}</div>` : ""}
      <div class="ds-buy-inline"><button class="btn btn-primary btn-lg" id="start">開始設計</button></div>
      <div class="ds-buybar"><div><div class="small text-muted">${esc(p.name)}</div><div class="ds-price">${money(p.price)} 起</div></div><button class="btn btn-primary" data-start="1">開始設計</button></div>
      <p class="small text-muted mt-3">客製商品依您的設計製作，製作後不適用七天鑑賞期。</p></div></div>`));
}
document.addEventListener("click", (e) => {
  if (e.target.id === "start" || e.target.dataset?.start) {
    const p = product(location.hash.slice(3));
    const variantId = document.querySelector("input[name=variant]:checked")?.value || null;
    const id = nid("d");
    const doc = p.mode === "print" ? { mode: "print", views: p.views.map((v) => ({ viewId: v.id, printAreaId: v.printArea.id, layers: [] })), variantId } : K.empty(p);
    S.designs.set(id, { pid: p.id, doc, variantId });
    S.currentDesign = id;
    location.hash = "design";
  }
});

R.design = () => {
  const d = S.designs.get(S.currentDesign);
  if (!d) return (location.hash = "home");
  const p = product(d.pid);
  show(frame("shop", "home", `<a href="#home">商品</a> › <a href="#c-${p.cat}">${esc(catOf(p.cat)?.name)}</a> › <a href="#p-${p.id}">${esc(p.name)}</a> › 設計`, `${head(`設計：${esc(p.name)}`)}<div id="ds-editor" class="ds-editor" data-mode="${p.mode}"></div>`));
  // 黑色款換黑色白胚
  const views = p.mode === "print" ? p.views.map((v) => ((p.baseId || p.id) === "tote" ? { ...v, blankFileId: d.variantId === "black" ? "blank-black" : "blank-ivory" } : v)) : null;
  window.__boot = {
    designId: S.currentDesign,
    product: { id: p.id, name: p.name, slug: p.slug, mode: p.mode, basePrice: p.price },
    variants: p.variants.map((v) => ({ id: v.id, name: v.name, delta: v.delta, soldOut: v.stock === 0 })),
    doc: d.doc,
    sample: p.sample,
    config: p.mode === "print" ? { views, editor: { allowUpload: true, fonts: FONTS, filters: ["grayscale", "sepia", "brightness", "contrast", "saturation"], maxUploadMb: 4 } } : p.cfg,
    parts: S.parts.filter((x) => x.active).map((x) => ({ ...x, soldOut: x.stock === 0 })),
    fonts: FONTS, stickers: S.stickers.filter((x) => x.active), shapes: SHAPES, templates: TEMPLATES, ai: { styles: AI_STYLES, left: aiLeft, demo: true },
  };
  (p.mode === "print" ? window.__dsMountPrint : p.mode === "beads" ? window.__dsMountBeads : window.__dsMountKind[p.mode])();
};

R.cart = () => {
  const sub = S.cart.reduce((s, l) => s + l.unit * l.qty, 0);
  show(frame("shop", "cart", "購物車", head("購物車", S.cart.length ? `共 ${S.cart.reduce((s, i) => s + i.qty, 0)} 件商品。` : "") + (S.cart.length ? `<div class="pt-two pt-two-side">
    <div class="vstack gap-2">${S.cart.map((l) => `<div class="pt-line">${pic(l.thumb)}<div class="flex-grow-1"><b>${esc(product(l.pid).name)}</b><div class="small text-muted">${l.variantId ? esc(product(l.pid).variants.find((v) => v.id === l.variantId)?.name) + "・" : ""}${money(l.unit)} × ${l.qty}</div></div>
      <div class="d-flex gap-2"><button class="btn btn-outline-secondary btn-sm" data-qty="${l.id}" data-d="-1" >減少</button><button class="btn btn-outline-secondary btn-sm" data-qty="${l.id}" data-d="1" >增加</button><button class="btn btn-outline-danger btn-sm" data-rm="${l.id}">移除</button></div></div>`).join("")}</div>
    <div class="pt-panel"><div class="d-flex justify-content-between"><span>商品小計</span><b class="pt-price">${money(sub)}</b></div><div class="small text-muted mb-3">運費將於結帳時計算。</div><a class="btn btn-primary w-100" href="#checkout">前往結帳</a></div></div>`
    : `<div class="pt-empty">購物車內尚無商品。<a href="#home">前往選購</a></div>`)));
};
document.addEventListener("click", (e) => {
  const q = e.target.closest("[data-qty]"), rm = e.target.closest("[data-rm]");
  if (q) { const l = S.cart.find((x) => x.id === q.dataset.qty); l.qty = Math.min(99, Math.max(1, l.qty + Number(q.dataset.d))); R.cart(); }
  if (rm) { S.cart = S.cart.filter((x) => x.id !== rm.dataset.rm); R.cart(); }
});

R.checkout = () => {
  if (!S.cart.length) return (location.hash = "cart");
  const sub = S.cart.reduce((s, l) => s + l.unit * l.qty, 0);
  show(frame("shop", "cart", `<a href="#cart">購物車</a> › 結帳`, `${head("結帳")}<form id="co" class="pt-two pt-two-side" novalidate>
    <div class="vstack gap-3">
      <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">收件人</h2><div class="row g-2"><div class="col-md-6"><label class="form-label fw-medium" for="co-name">姓名</label><input class="form-control" id="co-name" required></div>
        <div class="col-md-6"><label class="form-label fw-medium" for="co-phone">手機號碼</label><input class="form-control" id="co-phone" inputmode="numeric" placeholder="例如：0912345678"></div>
        <div class="col-12"><label class="form-label fw-medium" for="co-email">Email</label><input class="form-control" id="co-email" type="email"></div></div></div>
      <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">寄送方式</h2><div class="pt-chips mb-2">${Object.entries(SHIP).map(([k, t], i) => `<label class="pt-chip-in"><input type="radio" name="ship" id="ship-${k}" value="${k}" ${i === 0 ? "checked" : ""}><span>${t}（${money(S.ship[k])}）</span></label>`).join("")}</div>
        <div id="co-cvs"><button type="button" class="btn btn-outline-primary btn-sm" id="pick-store">選擇門市</button> <span id="store-name" class="small">尚未選擇門市</span><div class="small text-muted mt-1">正式版將開啟綠界門市地圖；原型將直接帶入一家範例門市。</div></div>
        <div id="co-home" hidden><label class="form-label fw-medium" for="co-addr">地址</label><input class="form-control" id="co-addr"></div></div>
      <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">付款方式</h2><div class="pt-chips">${Object.entries(PAY).map(([k, t], i) => `<label class="pt-chip-in"><input type="radio" name="pay" id="pay-${k}" value="${k}" ${i === 0 ? "checked" : ""}><span>${t}</span></label>`).join("")}</div><div class="small text-muted mt-2">正式版將前往綠界付款頁面。</div></div>
      <div class="pt-panel vstack gap-2">
        <label class="form-check"><input class="form-check-input" type="checkbox" id="agree1"> <span class="form-check-label">本商品依您的設計客製製作，製作後不適用七天鑑賞期。商品如有瑕疵或與設計不符，仍可聯絡客服處理。</span></label>
        <label class="form-check"><input class="form-check-input" type="checkbox" id="agree2"> <span class="form-check-label">本人確認上傳的圖片與文字為本人作品或已取得授權，未侵害他人權利，亦不含違法內容。</span></label>
        <div class="small text-muted">上述兩項為草稿，正式販售前須經律師確認。</div></div>
      <div id="co-err" class="alert alert-danger py-2" hidden></div>
    </div>
    <div class="pt-panel pt-sticky">${S.cart.map((l) => `<div class="d-flex justify-content-between small"><span>${esc(product(l.pid).name)} × ${l.qty}</span><span>${money(l.unit * l.qty)}</span></div>`).join("")}
      <hr><div class="d-flex justify-content-between"><span>商品</span><span>${money(sub)}</span></div><div class="d-flex justify-content-between"><span>運費</span><span id="co-fee"></span></div>
      <div class="d-flex justify-content-between fw-bold fs-5 mt-2"><span>合計</span><span id="co-total"></span></div>
      <button class="btn btn-primary w-100 mt-3" id="co-go">送出訂單</button></div></form>`));
  const f = $("#co");
  const upd = () => { const m = f.querySelector("[name=ship]:checked").value; $("#co-cvs").hidden = m === "home"; $("#co-home").hidden = m !== "home"; $("#co-fee").textContent = money(S.ship[m]); $("#co-total").textContent = money(sub + S.ship[m]); };
  f.addEventListener("change", upd); upd();
  $("#pick-store").onclick = () => { S.pickedStore = "範例門市（店號 000123）"; $("#store-name").innerHTML = `已選擇：<b>${S.pickedStore}</b>`; };
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (id) => $(id).value.trim(), ship = f.querySelector("[name=ship]:checked").value, err = [];
    if (!v("#co-name")) err.push("請填寫姓名"); if (!/^09\d{8}$/.test(v("#co-phone"))) err.push("手機號碼須為 09 開頭的 10 碼數字"); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("#co-email"))) err.push("Email 格式不正確");
    if (ship === "home" && v("#co-addr").length < 6) err.push("請填寫完整地址"); if (ship !== "home" && !S.pickedStore) err.push("請選擇取貨門市");
    if (!$("#agree1").checked || !$("#agree2").checked) err.push("請勾選兩項同意事項");
    if (err.length) { $("#co-err").hidden = false; $("#co-err").textContent = err.join("；"); return; }
    const btn = $("#co-go"); btn.disabled = true; btn.textContent = "送出中…";
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", rnd = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    const o = { id: nid("o"), no: `DS261221${rnd(6)}`, code: rnd(8), status: "pending_payment", name: v("#co-name"), phone: v("#co-phone"), email: v("#co-email"), ship, store: ship === "home" ? "" : S.pickedStore, address: v("#co-addr"), pay: f.querySelector("[name=pay]:checked").value, vendor: null,
      items: S.cart.map((l) => ({ pid: l.pid, name: product(l.pid).name, variant: product(l.pid).variants.find((x) => x.id === l.variantId)?.name || "", qty: l.qty, unit: l.unit, doc: l.doc, thumb: l.thumb })), fee: S.ship[ship], at: now(), tracking: "", events: [[now(), "買家", "成立訂單"]], fresh: true };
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
  show(frame("shop", "lookup", `<a href="#lookup">訂單查詢</a> › ${o.no}`, `${code ? `<div class="alert alert-success"><b>訂單已成立。</b>訂單編號 <b>${o.no}</b>，查詢碼 <b class="pt-code">${code}</b><br><span class="small">查詢碼僅顯示一次，請妥善保存。於其他裝置查詢時，須輸入訂單編號、查詢碼與手機末四碼。</span></div>` : ""}
  <div class="pt-two pt-two-side"><div class="pt-panel"><div class="d-flex justify-content-between align-items-center mb-2"><h1 class="fs-5 fw-bold mb-0">訂單 ${o.no}</h1>${badge(o.status)}</div>
    ${o.status === "pending_payment" ? `<div class="pt-note mb-2">正式版將於此處提供「前往付款」並轉至綠界；原型可點選下方按鈕模擬付款成功。<div class="mt-2"><button class="btn btn-primary" id="fake-pay">模擬付款成功</button></div></div>` : ""}
    ${o.tracking ? `<p>物流單號：<b>${esc(o.tracking)}</b></p>` : ""}
    ${o.items.map((i) => `<div class="pt-line">${i.thumb ? pic(i.thumb) : ""}<div><b>${esc(i.name)}</b><div class="small text-muted">${i.variant ? esc(i.variant) + "・" : ""}${money(i.unit)} × ${i.qty}</div></div></div>`).join("")}
    <hr><div class="d-flex justify-content-between"><span>運費（${SHIP[o.ship]}）</span><span>${money(o.fee)}</span></div><div class="d-flex justify-content-between fw-bold"><span>合計</span><span>${money(o.total)}</span></div></div>
    <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">處理進度</h2>${timeline(o)}</div></div>`));
  const fp = $("#fake-pay"); if (fp) fp.onclick = () => { move(o, "paid", "綠界", "付款成功（原型）"); R.order(); toast("已付款；此訂單已列入系統管理的「已付款待製作」。"); };
};
const timeline = (o) => `<ol class="pt-tl">${o.events.map(([t, who, msg]) => `<li><span class="text-muted small">${t}</span> <span class="small">${esc(who)}</span> ${esc(msg)}</li>`).join("")}</ol>`;
function move(o, to, who, msg) { o.events.push([now(), who, `${STATUS[to][0]}${msg ? "：" + msg : ""}`]); o.status = to; }

R.lookup = () => show(frame("shop", "lookup", "訂單查詢", `${head("訂單查詢")}<div class="pt-two"><div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">以訂單編號查詢</h2><form id="lk" class="vstack gap-2">
  <label class="form-label fw-medium mb-0" for="lk-no">訂單編號</label><input class="form-control" id="lk-no" placeholder="例如：DS261220K7PQ2M"><label class="form-label fw-medium mb-0" for="lk-code">查詢碼</label><input class="form-control" id="lk-code" placeholder="例如：8F3K2Q9A"><label class="form-label fw-medium mb-0" for="lk-p4">手機末四碼</label><input class="form-control" id="lk-p4" placeholder="例如：0001" inputmode="numeric">
  <div class="small text-muted">原型可使用上方範例值查詢。</div><div id="lk-err" class="text-danger small" hidden>查無此訂單，請確認三個欄位是否正確。</div><div><button class="btn btn-primary">查詢訂單</button></div></form></div>
  <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">此裝置的訂單</h2>${S.orders.filter((o) => !o.name.includes("範例")).map((o) => `<a class="pt-line" href="#order" data-open="${o.id}"><div class="flex-grow-1"><div class="ds-line-t">${o.no}</div><div class="small text-muted">${o.at}・${money(o.total)}</div></div>${badge(o.status)}</a>`).join("") || `<div class="text-muted">尚無訂單。</div>`}</div></div>`));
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
  const tile = (n, label, tone, f) => `<div class="col"><a class="ds-tile w-100 h-100${n > 0 && tone ? ` ds-tile-${tone}` : ""}" href="#admin-orders" data-filter="${f}"><div class="ds-tile-n">${n}</div><div class="ds-tile-l">${label}</div></a></div>`;
  show(frame("admin", "admin", "", `${head("總覽", `訂單共 ${S.orders.length} 筆；上架中產品 ${S.products.filter((p) => p.active).length}／${S.products.length} 個。`, `<a class="btn btn-primary" href="#admin-orders" data-filter="paid">處理待製作訂單</a>`)}<div class="row row-cols-2 row-cols-md-3 row-cols-xl-5 g-3">${tile(by("paid"), "已付款待製作", "todo", "paid")}${tile(S.orders.filter((o) => !o.vendor && ["paid", "in_production"].includes(o.status)).length, "尚未指定廠商", "alert", "novendor")}${tile(by("pending_payment"), "待付款", "", "pending_payment")}${tile(by("in_production"), "製作中", "", "in_production")}${tile(by("shipped"), "已出貨", "", "shipped")}</div>
  <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">原型可試用的項目</h2><ol class="mb-0"><li>於「訂單」點選一筆，可變更狀態、指定廠商、產生印刷檔（依設計實際繪製 300 dpi 圖檔）。</li><li>於「產品」調整帆布袋的印刷範圍，右側預覽將即時更新；回到購物頁面設計時，虛線框即為新的範圍。</li><li>於「貼圖」上傳自行繪製的圖案；回到購物頁面設計帆布袋時，可由「加入貼圖」選用。</li><li>於「廠商後台」可確認廠商僅能檢視自己的訂單，並回報「開始製作」「已出貨」。</li></ol></div>`));
};
document.addEventListener("click", (e) => { const t = e.target.closest("[data-filter]"); if (t) S.orderFilter = t.dataset.filter; });

R["admin-orders"] = () => {
  const f = S.orderFilter || "";
  const list = S.orders.filter((o) => !f || (f === "novendor" ? !o.vendor && ["paid", "in_production"].includes(o.status) : o.status === f));
  const cur = S.orders.find((o) => o.id === S.adminOrder) || list[0];
  const chips = `<nav class="kama-subtabs" aria-label="訂單狀態"><a class="kama-subtab ${!f ? "active" : ""}" href="#admin-orders" data-filter="">全部</a>${Object.entries(STATUS).map(([k, [t]]) => `<a class="kama-subtab ${f === k ? "active" : ""}" href="#admin-orders" data-filter="${k}">${t}</a>`).join("")}</nav>`;
  const left = `<div class="vstack gap-2">${list.map((o) => `<button class="pt-line text-start ${o === cur ? "on" : ""}" data-aord="${o.id}"><div class="flex-grow-1"><div class="ds-line-t">${o.no}</div><div class="small text-muted">${o.at}・${esc(o.name)}・${money(o.total)}</div></div>${badge(o.status)}</button>`).join("") || `<div class="pt-empty">沒有符合條件的訂單。</div>`}</div>`;
  show(frame("admin", "admin-orders", "🔒 管理員 › 訂單", head("訂單", `${f === "novendor" ? "尚未指定廠商" : f ? `「${STATUS[f][0]}」` : "全部"}，共 ${list.length} 筆。`) + chips + split(left, cur ? orderDetail(cur) : `<div class="pt-empty">請由左側選擇訂單。</div>`)));
};
function allowedVendors(o) { return S.vendors.filter((v) => v.active && o.items.every((i) => product(i.pid).vendors.includes(v.id))); }
function orderDetail(o) {
  return `<div class="pt-panel"><div class="d-flex justify-content-between"><div><h2 class="fs-6 fw-bold mb-0">訂單 ${o.no}</h2><div class="small text-muted">${o.at} 成立</div></div>${badge(o.status)}</div>
    <div class="row g-3 small mt-1"><div class="col-md-6"><div class="text-muted">收件人</div>${esc(o.name)}・${esc(o.phone)}<br>${esc(o.email)}</div><div class="col-md-6"><div class="text-muted">寄送</div>${SHIP[o.ship]}<br>${esc(o.store || o.address)}</div>
    <div class="col-md-6"><div class="text-muted">付款</div>${PAY[o.pay]}・${money(o.total)}（運費 ${money(o.fee)}）</div></div></div>
  <div class="pt-panel mt-3"><h3 class="fs-6 fw-bold mb-3">商品與檔案</h3>${o.items.map((i, n) => `<div class="pt-line align-items-start">${i.thumb ? pic(i.thumb) : ""}<div class="flex-grow-1"><b>${esc(i.name)} × ${i.qty}</b><div class="small text-muted">${i.variant ? esc(i.variant) + "・" : ""}${money(i.unit)}</div>
    <div class="d-flex flex-wrap gap-2 mt-2">${product(i.pid).mode === "print" ? `<button class="btn btn-sm btn-outline-primary" data-print="${o.id}:${n}">產生印刷檔</button>` : `<button class="btn btn-sm btn-outline-primary" data-asm="${o.id}:${n}">檢視製作單</button>${hasArt(i) ? `<button class="btn btn-sm btn-outline-primary" data-art="${o.id}:${n}">產生印刷檔</button>` : ""}`}</div><div class="pt-out" id="out-${o.id}-${n}"></div></div></div>`).join("")}</div>
  <div class="row g-3 mt-0"><div class="col-md-6"><div class="pt-panel h-100"><h3 class="fs-6 fw-bold mb-3">變更狀態</h3>${NEXT[o.status].length ? `<div class="pt-chips mb-2">${NEXT[o.status].map((s, i) => `<label class="pt-chip-in"><input type="radio" name="to" value="${s}" ${i === 0 ? "checked" : ""}><span>${STATUS[s][0]}</span></label>`).join("")}</div>
    <label class="form-label fw-medium" for="to-msg">說明</label><input class="form-control" id="to-msg"><div class="form-text mb-2">取消訂單須填寫原因；買家可於訂單頁看到此說明。</div><button class="btn btn-primary" data-move="${o.id}">變更狀態</button>` : `<div class="text-muted small">此訂單已結束，無法再變更狀態。</div>`}</div></div>
    <div class="col-md-6"><div class="pt-panel h-100"><h3 class="fs-6 fw-bold mb-3">廠商與物流</h3><label class="form-label fw-medium" for="ven">製作廠商</label><select class="form-select mb-2" id="ven"><option value="">尚未指定</option>${allowedVendors(o).map((v) => `<option value="${v.id}" ${o.vendor === v.id ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select>
    <div class="small text-muted mb-2">僅列出可製作此訂單全部商品的廠商。</div><button class="btn btn-outline-primary" data-ven="${o.id}">儲存廠商</button></div></div></div>
  <div class="pt-panel mt-3"><h3 class="fs-6 fw-bold mb-3">處理紀錄</h3>${timeline(o)}</div>`;
}
document.addEventListener("click", async (e) => {
  const t = e.target;
  if (t.closest("[data-aord]")) { S.adminOrder = t.closest("[data-aord]").dataset.aord; R["admin-orders"](); }
  if (t.dataset.move) {
    const o = S.orders.find((x) => x.id === t.dataset.move), to = document.querySelector("[name=to]:checked").value, msg = $("#to-msg").value.trim();
    if (to === "cancelled" && !msg) return toast("取消訂單須填寫原因。");
    if (!(await ask(`確定要將訂單 ${o.no} 變更為「${STATUS[to][0]}」嗎？買家將於訂單頁看到新的狀態。`, "變更狀態", to === "cancelled"))) return;
    move(o, to, "管理員", msg); S.adminOrder = o.id; S.orderFilter = ""; R["admin-orders"](); toast(`已變更為「${STATUS[to][0]}」`);
  }
  if (t.dataset.ven) { const o = S.orders.find((x) => x.id === t.dataset.ven), v = $("#ven").value; o.vendor = v || null; o.events.push([now(), "管理員", v ? `指定廠商「${S.vendors.find((x) => x.id === v).name}」` : "取消指定廠商"]); S.adminOrder = o.id; R["admin-orders"](); toast("已儲存"); }
  if (t.dataset.print) await makePrint(t.dataset.print);
  if (t.dataset.asm) makeAssembly(t.dataset.asm);
});

// 印刷檔：照廠商設定的解析度，把設計畫成透明底的大圖（正式版在伺服器做，可輸出 PNG 或 PDF）
async function makePrint(key) {
  const [oid, n] = key.split(":"), o = S.orders.find((x) => x.id === oid), it = o.items[n], out = $(`#out-${oid}-${n}`);
  const v = S.vendors.find((x) => x.id === o.vendor), dpi = v?.dpi || 300;
  if (!it.doc) { out.innerHTML = `<div class="small text-muted mt-2">範例訂單不含設計稿；請自行成立一筆訂單後再試。</div>`; return; }
  out.innerHTML = `<div class="small mt-2">產生中…</div>`;
  const p = product(it.pid), parts = [];
  for (const vd of it.doc.views) {
    if (!vd.layers.some((l) => !l.hidden) && !vd.background) continue;
    const pv = p.views.find((x) => x.id === vd.viewId), a = pv.printArea, d = Math.min(dpi, a.printDpi || dpi), k = d / 25.4;
    const c = document.createElement("canvas"); c.width = Math.round((a.widthMm + 2 * a.bleedMm) * k); c.height = Math.round((a.heightMm + 2 * a.bleedMm) * k);
    const g = c.getContext("2d");
    const imgs = await loadAll(vd); g.translate(a.bleedMm * k, a.bleedMm * k);
    DSDraw.view(g, vd, k, a, (id) => imgs.get(id), { print: true, max: 4000 });
    parts.push({ name: pv.name, url: c.toDataURL("image/png"), w: c.width, h: c.height, d });
  }
  o.events.push([now(), "管理員", "產生印刷檔"]);
  out.innerHTML = parts.map((x) => `<figure class="pt-print"><img src="${x.url}" alt="${x.name}印刷檔"><figcaption class="small">${x.name}：${x.w} × ${x.h} 像素、${x.d} dpi、含出血 3 mm、透明背景${v ? `（依「${esc(v.name)}」的設定${v.format === "pdf" ? "；正式版將輸出 PDF" : ""}）` : "（尚未指定廠商，採預設 300 dpi）"}</figcaption></figure>`).join("") || `<div class="small text-muted mt-2">此商品沒有需要印刷的圖案。</div>`;
}
/** 積木商品的圖文區：每區一個印刷檔 */
const hasArt = (i) => { const p = product(i.pid); return p.mode === "custom" && i.doc && B.blocksOf(p.cfg).some((b) => b.type === "art" && B.itemsIn(K.shown(i.doc), b).length); };
document.addEventListener("click", async (e) => {
  const key = e.target.dataset?.art; if (!key) return;
  const [oid, n] = key.split(":"), o = S.orders.find((x) => x.id === oid), it = o.items[n], p = product(it.pid), v = S.vendors.find((x) => x.id === o.vendor), out = $(`#out-${oid}-${n}`);
  out.innerHTML = `<div class="small mt-2">產生中…</div>`;
  const list = []; for (const b of B.blocksOf(p.cfg)) if (b.type === "art" && B.itemsIn(K.shown(it.doc), b).length) list.push(await B.printArt(p.cfg, it.doc, b, v?.dpi || 300));
  out.innerHTML = list.map((x) => `<figure class="pt-print"><img src="${x.url}" alt="${esc(x.name)}印刷檔"><figcaption class="small">${esc(x.name)}：${x.w} × ${x.h} 像素、${x.d} dpi、透明背景</figcaption></figure>`).join("");
});
function makeAssembly(key) {
  const [oid, n] = key.split(":"), o = S.orders.find((x) => x.id === oid), it = o.items[n], out = $(`#out-${oid}-${n}`), p = product(it.pid), doc = it.doc || p.sample;
  const { rows, notes } = K.sheet(p, doc, S.parts);
  out.innerHTML = `<div class="pt-sheet mt-2">${pic(K.svg(p, doc, S.parts), "完成示意圖")}<div>${it.doc ? "" : `<div class="small text-muted">範例訂單以商品範例示意。</div>`}<b>備料（每件）</b><div class="ds-k-count mt-1">${rows.map(([t, hex, q]) => `<div><span class="ds-k-dot" style="background:${hex || "#ddd"}"></span>${esc(t)}<b>${typeof q === "number" ? `× ${q}` : esc(q)}</b></div>`).join("")}</div></div></div><div class="small mt-2">${notes.map((x) => `<div>${esc(x)}</div>`).join("")}</div>`;
}

const PROD_TABS = [["admin-products", "商品"], ["admin-cats", "商品分類"], ["admin-lib", "材料庫"]];
const prodTabs = (on) => `<nav class="kama-subtabs" aria-label="產品">${PROD_TABS.map(([h, t]) => `<a class="kama-subtab ${on === h ? "active" : ""}" href="#${h}" ${on === h ? 'aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;
/** 各做法可調整的選項：[標題, 陣列, 有沒有顏色欄] */
const optionGroups = (p) => ({ stamp: () => [["尺寸", p.cfg.sizes, ""], ["握柄", p.cfg.handles, "hex"]], weave: () => [["尺寸", p.cfg.sizes, ""], ["線色", p.cfg.palette, "hex"]], place: () => [[p.cfg.colorLabel || "底色", p.cfg.colors, "hex"], ...(p.cfg.floors ? [["地板", p.cfg.floors, "hex"]] : []), [p.cfg.partLabel || "立體配件", p.cfg.parts, "color"]], recolor: () => [["顏色與材質", p.cfg.materials, "hex"]], grid: () => [["尺寸", p.cfg.sizes, ""], ["顏色", p.cfg.palette, "hex"]], combo: () => p.cfg.steps.map((x) => [`步驟：${x.name}`, x.options, "hex"]) })[p.mode]?.() || [];
const optRow = (g, i, x, col) => `<div class="pt-opt">${col ? `<input type="color" class="form-control form-control-color" data-ox="${g}:${i}:${col}" value="${x[col]}" aria-label="${esc(x.name)}顏色">` : ""}<input class="form-control" data-ox="${g}:${i}:name" value="${esc(x.name)}" aria-label="名稱"><div class="input-group"><span class="input-group-text">加價</span><input class="form-control" type="number" min="0" data-ox="${g}:${i}:price" value="${x.price || 0}" aria-label="${esc(x.name)}加價"></div><label class="form-check m-0"><input type="checkbox" class="form-check-input" data-ox="${g}:${i}:active" ${x.active !== false ? "checked" : ""}> 開放</label></div>`;
const optionsPanel = (p) => optionGroups(p).map(([t, list, col], g) => `<details class="pt-panel mt-3" ${g === 0 ? "open" : ""}><summary class="fs-6 fw-bold mb-0">${esc(t)}（${list.length}）</summary><div class="vstack gap-2 mt-2">${list.map((x, i) => optRow(g, i, x, col)).join("")}</div>${col === "hex" && !["grid", "weave"].includes(p.mode) ? `<button class="btn btn-sm btn-outline-primary mt-2" data-oadd="${g}">新增選項</button>` : ""}</details>`).join("");

R["admin-cats"] = () => {
  const rows = S.cats.map((c, i) => `<div class="pt-opt pt-cat"><div><input class="form-control" data-cx="${i}:name" value="${esc(c.name)}" aria-label="分類名稱"><div class="small text-muted mt-1">做法：${kindName(c.kind)}・${S.products.filter((p) => p.cat === c.id).length} 款商品</div></div><input class="form-control" data-cx="${i}:desc" value="${esc(c.desc)}" aria-label="${esc(c.name)}說明"><label class="form-check m-0"><input type="checkbox" class="form-check-input" data-cx="${i}:active" ${c.active ? "checked" : ""}> 顯示</label><div class="d-flex gap-1"><button class="btn btn-sm btn-outline-secondary" data-cup="${i}" ${i ? "" : "disabled"}>上移</button><button class="btn btn-sm btn-outline-secondary" data-cdn="${i}" ${i < S.cats.length - 1 ? "" : "disabled"}>下移</button></div></div>`).join("");
  show(frame("admin", "admin-products", "🔒 管理員 › 產品 › 商品分類", `${head("產品")}${prodTabs("admin-cats")}<div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">商品分類</h2><p class="ds-sub mb-3">分類的名稱、說明與順序，將同步顯示於購物頁面。</p><div class="vstack gap-2">${rows}</div><div class="ds-savebar mt-3"><button class="btn btn-primary" data-csave="1">儲存分類</button></div></div>
    <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">新增分類</h2><div class="row g-2"><div class="col-md-5"><label class="form-label fw-medium" for="nc-name">名稱</label><input class="form-control" id="nc-name" placeholder="例如：寵物用品"></div><div class="col-md-4"><label class="form-label fw-medium" for="nc-mode">做法</label><select class="form-select" id="nc-mode">${KD.kinds.map((k) => `<option value="${k.id}">${k.name}</option>`).join("")}</select></div><div class="col-md-3 d-flex align-items-end"><button class="btn btn-outline-primary w-100" data-cnew="1">新增分類</button></div></div></div>`));
};
const readCats = () => view.querySelectorAll("[data-cx]").forEach((el) => { const [i, k] = el.dataset.cx.split(":"); S.cats[i][k] = k === "active" ? el.checked : el.value.trim() || S.cats[i][k]; });
document.addEventListener("click", (e) => {
  const d = e.target.dataset || {};
  if (d.csave) { readCats(); R["admin-cats"](); toast("已儲存；購物頁面已同步更新。"); }
  if (d.cup || d.cdn) { readCats(); const i = Number(d.cup || d.cdn), k = d.cup ? i - 1 : i + 1; [S.cats[i], S.cats[k]] = [S.cats[k], S.cats[i]]; R["admin-cats"](); }
  if (d.cnew) { const name = $("#nc-name").value.trim(), kind = $("#nc-mode").value; if (!name) return toast("請填寫分類名稱。"); readCats(); S.cats.push({ id: nid("cat"), name, kind, mode: KD.kinds.find((k) => k.id === kind).engine, desc: KD.kinds.find((k) => k.id === kind).desc, active: true }); R["admin-cats"](); toast("已新增分類；加入商品並上架後，將顯示於購物頁面。"); }
  if (d.oadd) { const p = product(S.adminProduct); readOptions(p); const [, list, col] = optionGroups(p)[d.oadd]; list.push({ ...K_clone(list.at(-1)), id: nid("o"), name: "新選項", price: 0, [col]: "#cccccc", active: true }); R["admin-products"](); view.querySelectorAll("details.pt-panel")[d.oadd].open = true; }
  if (d.newprod) { S.newProduct = true; R["admin-products"](); }
  if (d.nbcreate) { const name = $("#nb-name").value.trim(); if (!name) return toast("請填寫商品名稱。"); openBuilder(newCustom(name)); }
  if (d.ncancel) { S.newProduct = false; R["admin-products"](); }
  if (d.ncreate) {
    const base = product($("#np-base").value), name = $("#np-name").value.trim();
    if (!name) return toast("請填寫商品名稱。");
    const p = { ...K_clone(base), id: nid("n"), baseId: base.baseId || base.id, name, active: false };
    if (p.mode === "custom") { attachLib(p); Object.assign(S, { bdSel: null, bdSeg: "blocks" }); }
    p.slug = p.id; S.products.push(p); S.adminProduct = p.id; S.newProduct = false; R["admin-products"](); toast("已新增商品（下架中）；確認內容後即可上架。");
  }
});
const K_clone = (x) => JSON.parse(JSON.stringify(x));
/** 商品封面：採用最近一次預覽的設計 */
const customExtra = (p) => { const d = [...S.designs.values()].filter((x) => x.pid === p.id).at(-1); return `<div class="pt-panel mt-3"><h2 class="fs-6 fw-bold mb-3">商品範例圖</h2><div class="d-flex gap-3 align-items-center"><div class="pt-bd-cover">${pic(coverOf(p))}</div><div>${d ? `<button class="btn btn-outline-primary" data-cover="${p.id}">以最近一次預覽的設計作為範例圖</button>` : `<span class="small text-muted">點選「預覽買家畫面」完成一款設計後，即可設為範例圖。</span>`}</div></div></div>`; };
document.addEventListener("click", (e) => { const id = e.target.dataset?.cover; if (!id) return; const p = product(id); p.sample = K_clone([...S.designs.values()].filter((x) => x.pid === id).at(-1).doc); R["admin-products"](); toast("已更新範例圖。"); });
const readOptions = (p) => { const gs = optionGroups(p); view.querySelectorAll("[data-ox]").forEach((el) => { const [g, i, k] = el.dataset.ox.split(":"), x = gs[g][1][i]; x[k] = k === "active" ? el.checked : k === "price" ? Math.max(0, Number(el.value) || 0) : el.value.trim() || x[k]; }); };

R["admin-products"] = () => {
  const cur = product(S.adminProduct) || S.products.find((p) => p.active);
  S.adminProduct = cur.id;
  const left = `<div class="vstack gap-2">${S.cats.map((c) => { const l = S.products.filter((p) => p.cat === c.id); return `<details ${c.id === cur.cat ? "open" : ""}><summary class="fw-semibold py-1">${esc(c.name)}（${l.filter((p) => p.active).length} 上架／共 ${l.length}）</summary><div class="vstack gap-2 mt-1">${l.map((p) => `<button class="pt-line text-start ${p === cur && !S.newProduct ? "on" : ""}" data-aprod="${p.id}"><div class="flex-grow-1"><div class="ds-line-t">${esc(p.name)}</div><div class="small text-muted">${money(p.price)}・${p.vendors.length} 家廠商</div></div>${tag(p.active ? "success" : "secondary", p.active ? "上架" : "下架")}</button>`).join("") || `<div class="small text-muted">此分類尚無商品。</div>`}</div></details>`; }).join("")}</div>`;
  if (S.newProduct) return show(frame("admin", "admin-products", "🔒 管理員 › 產品 › 新增商品", head("產品", "") + prodTabs("admin-products") + split(left, `<div class="vstack gap-3"><div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">以積木組成新商品</h2><p class="ds-sub mb-3">上傳商品照片，加入變色、刻字、圖文、配件等積木；買家的設計畫面、價格與製作單將自動產生。</p><label class="form-label fw-medium" for="nb-name">商品名稱</label><div class="d-flex flex-wrap gap-2"><input class="form-control" style="flex:1 1 14rem;width:auto" id="nb-name" placeholder="例如：刻字保溫瓶"><button class="btn btn-primary" data-nbcreate="1">開始建立</button></div></div>
    <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">複製既有商品</h2><p class="ds-sub mb-3">複製其做法、選項與價格後再修改。</p><div class="row g-2"><div class="col-md-6"><label class="form-label fw-medium" for="np-base">範本</label><select class="form-select" id="np-base">${KD.kinds.map((k) => { const l = S.products.filter((p) => p.kind === k.id); return l.length ? `<optgroup label="${k.name}">${l.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</optgroup>` : ""; }).join("")}</select></div><div class="col-md-6"><label class="form-label fw-medium" for="np-name">商品名稱</label><input class="form-control" id="np-name" placeholder="例如：貓咪項圈"></div></div><button class="btn btn-outline-primary mt-3" data-ncreate="1">複製商品</button></div>
    <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">匯入商品檔</h2><p class="ds-sub mb-3">匯入先前匯出的商品檔（.json）。</p><label class="btn btn-outline-primary">選擇商品檔<input type="file" hidden id="np-file" accept=".json,application/json"></label></div><div><button class="btn btn-outline-secondary" data-ncancel="1">取消</button></div></div>`)));
  const pa = cur.views?.[0]?.printArea;
  const right = `<div class="pt-panel">${cur.mode === "custom" ? "" : `<h2 class="fs-6 fw-bold mb-3">基本資料</h2>`}<div class="row g-2"><div class="col-md-8"><label class="form-label fw-medium" for="pp-name">名稱</label><input class="form-control" id="pp-name" value="${esc(cur.name)}"></div>
    <div class="col-md-4"><label class="form-label fw-medium" for="pp-price">底價（元）</label><input class="form-control" id="pp-price" type="number" value="${cur.price}"></div>
    ${cur.mode === "custom" ? `<div class="col-12"><label class="form-label fw-medium" for="pp-sum">一句話說明</label><input class="form-control" id="pp-sum" maxlength="60" value="${esc(cur.summary)}"></div><div class="col-12"><label class="form-label fw-medium" for="pp-desc">詳細說明</label><textarea class="form-control" id="pp-desc" rows="3" maxlength="400">${esc(cur.desc)}</textarea></div>` : ""}<div class="col-12"><label class="form-label fw-medium" for="pp-cat">商品分類</label><select class="form-select mb-2" id="pp-cat">${S.cats.filter((c) => cur.mode === "custom" || c.kind === cur.kind).map((c) => `<option value="${c.id}" ${c.id === cur.cat ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select><label class="form-check"><input type="checkbox" class="form-check-input" id="pp-active" ${cur.active ? "checked" : ""}> 上架</label></div></div></div>
  <div class="pt-panel mt-3"><h2 class="fs-6 fw-bold mb-3">可製作的廠商</h2><div class="small text-muted mb-2">可複選；僅選一家時，訂單將自動指定該廠商。</div><div class="pt-chips">${S.vendors.map((v) => `<label class="pt-chip-in"><input type="checkbox" class="pp-ven" value="${v.id}" ${cur.vendors.includes(v.id) ? "checked" : ""}><span>${esc(v.name)}</span></label>`).join("")}</div></div>
  ${cur.mode === "print" ? `<div class="pt-panel mt-3"><h2 class="fs-6 fw-bold mb-3">印刷範圍</h2><p class="ds-sub">${esc(cur.views[0].name)}；單位 mm，由白胚左上角起算。</p><div class="pt-two"><div class="row g-2 align-content-start">
      ${[["x", "印刷區左"], ["y", "印刷區上"], ["widthMm", "印刷區寬"], ["heightMm", "印刷區高"]].map(([k, t]) => `<div class="col-6"><label class="form-label fw-medium" for="pa-${k}">${t}</label><input class="form-control pa" id="pa-${k}" data-k="${k}" type="number" value="${pa[k]}"></div>`).join("")}
      <div class="col-6"><label class="form-label fw-medium" for="pa-bleedMm">出血</label><input class="form-control pa" id="pa-bleedMm" data-k="bleedMm" type="number" value="${pa.bleedMm}"></div>
      <div class="col-6"><label class="form-label fw-medium" for="pa-zone">上方禁印高度</label><input class="form-control" id="pa-zone" type="number" value="${pa.noPrintZones[0]?.height || 0}"></div>
      <div class="col-12 small text-muted">正式版可分別設定正面與背面，並可上傳自行拍攝的白胚照片。</div></div>
    <div class="pt-pv" id="pa-pv" style="aspect-ratio:${cur.views[0].blankWidthMm}/${cur.views[0].blankHeightMm}"><img src="${blankOf(cur)}" alt="白胚"><div class="pt-pa"></div><div class="pt-zone"></div></div></div></div>
    <div class="pt-panel mt-3"><h2 class="fs-6 fw-bold mb-3">款式</h2>${cur.variants.map((v) => `<div class="small">${esc(v.name)}：加價 ${v.delta} 元・${v.stock === null ? "不限量" : `庫存 ${v.stock}`}</div>`).join("")}</div>`
    : cur.mode === "beads" ? `<div class="pt-panel mt-3"><h2 class="fs-6 fw-bold mb-3">串珠設定</h2><div class="row g-2">${[["wristMinMm", `${cur.cfg.measure}最小（mm）`], ["wristMaxMm", `${cur.cfg.measure}最大（mm）`], ["easeMinMm", "長度容許下限（mm）"], ["easeMaxMm", "長度容許上限（mm）"]].map(([k, t]) => `<div class="col-md-3 col-6"><label class="form-label fw-medium" for="bc-${k}">${t}</label><input class="form-control bc" id="bc-${k}" data-k="${k}" type="number" value="${cur.cfg[k]}"></div>`).join("")}</div><div class="small text-muted mt-2">串法：${K.LAYOUT[cur.cfg.layout]}。珠子總長須介於「${cur.cfg.measure}＋下限」與「${cur.cfg.measure}＋上限」之間方可下單。珠子、吊飾與扣頭於「串珠零件」管理。</div></div>` : cur.mode === "custom" ? customExtra(cur) : optionsPanel(cur)}
  <div class="ds-savebar mt-3"><button class="btn btn-primary" data-psave="${cur.id}">儲存產品</button> <a class="btn btn-outline-secondary" href="#p-${cur.id}">檢視商品頁</a></div>`;
  show(frame("admin", "admin-products", `🔒 管理員 › 產品 › ${esc(cur.name)}`, head("產品", `共 ${S.products.length} 款，上架中 ${S.products.filter((p) => p.active).length} 款。`, `<button class="btn btn-outline-primary" data-newprod="1">新增商品</button>`) + prodTabs("admin-products") + split(left, cur.mode === "custom" ? builderBody(cur) + ((S.bdSeg || "blocks") === "basic" ? `<div class="mt-3">${right}</div>` : "") : right)));
  if (cur.mode === "custom") bdPaint();
  if (cur.mode === "print") {
    const BW = cur.views[0].blankWidthMm, BH = cur.views[0].blankHeightMm;
    const draw = () => { const g = (k) => Number($(`#pa-${k}`).value) || 0, box = $("#pa-pv"), pct = (v, t) => `${(v / t) * 100}%`;
      Object.assign(box.querySelector(".pt-pa").style, { left: pct(g("x"), BW), top: pct(g("y"), BH), width: pct(g("widthMm"), BW), height: pct(g("heightMm"), BH) });
      const z = Number($("#pa-zone").value) || 0; Object.assign(box.querySelector(".pt-zone").style, { left: pct(g("x"), BW), top: pct(g("y"), BH), width: pct(g("widthMm"), BW), height: pct(z, BH), display: z ? "block" : "none" }); };
    view.querySelectorAll(".pa, #pa-zone").forEach((i) => i.addEventListener("input", draw)); draw();
  }
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-aprod]"); if (a) { S.newProduct = false; S.bdSel = null; S.adminProduct = a.dataset.aprod; R["admin-products"](); }
  const s = e.target.dataset?.psave; if (!s) return;
  const p = product(s); p.name = $("#pp-name").value.trim() || p.name; p.price = Math.max(0, Number($("#pp-price").value) || 0); p.active = $("#pp-active").checked; p.cat = $("#pp-cat").value;
  p.vendors = [...view.querySelectorAll(".pp-ven:checked")].map((x) => x.value);
  if (p.mode === "custom") {
    p.summary = $("#pp-sum").value.trim(); p.desc = $("#pp-desc").value.trim();
    if (p.active && B.problems(p.cfg).length) { p.active = false; R["admin-products"](); return toast("尚有未完成的設定，無法上架；其餘內容已儲存。"); }
  }
  if (p.mode === "print") for (const v of (p.baseId || p.id) === "tote" ? p.views : p.views.slice(0, 1)) { for (const i of view.querySelectorAll(".pa")) v.printArea[i.dataset.k] = Number(i.value) || 0; const z = Number($("#pa-zone").value) || 0; if (z || p.id === "tote") v.printArea.noPrintZones = z ? [{ x: 0, y: 0, width: v.printArea.widthMm, height: z }] : []; }
  else if (p.mode === "custom") { /* 積木設定即時儲存 */ }
  else if (p.mode !== "beads") readOptions(p);
  else for (const i of view.querySelectorAll(".bc")) p.cfg[i.dataset.k] = Number(i.value) || 0;
  S.adminProduct = p.id; R["admin-products"](); toast("已儲存；購物頁面的設計器將套用新的設定。");
});

R["admin-beads"] = () => {
  const KIND = { bead: "珠子", spacer: "隔珠", letter: "字母珠", charm: "吊牌", cord: "繩子", clasp: "扣頭" };
  const cur = part(S.adminPart);
  const left = `${Object.entries(KIND).map(([k, t]) => { const rows = S.parts.filter((p) => p.kind === k); return `<details ${k === (cur?.kind || "bead") ? "open" : ""}><summary class="fw-semibold py-1">${t}（${rows.length}）</summary><div class="vstack gap-1 mb-2">${rows.map((p) => `<button class="pt-line text-start ${p === cur ? "on" : ""}" data-apart="${p.id}"><span class="pt-dot" style="background:${p.color || "#ddd"}"></span><div class="flex-grow-1"><div class="ds-line-t">${esc(p.name)}</div><div class="small text-muted">${p.lengthMm} mm・${money(p.price)}</div></div>${p.active ? "" : tag("secondary", "停用")}</button>`).join("")}</div></details>`; }).join("")}`;
  const f = cur || (S.newPart ? { id: "", kind: "bead", name: "", lengthMm: 8, price: 10, color: "#c9b79c", active: true } : null);
  const right = f ? `<div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">${f.id ? esc(f.name) : "新增零件"}</h2><div class="row g-2">
    <div class="col-md-6"><label class="form-label fw-medium" for="bp-kind">種類</label><select class="form-select" id="bp-kind">${Object.entries(KIND).map(([k, t]) => `<option value="${k}" ${f.kind === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <div class="col-md-6"><label class="form-label fw-medium" for="bp-name">名稱</label><input class="form-control" id="bp-name" value="${esc(f.name)}"></div>
    <div class="col-4"><label class="form-label fw-medium" for="bp-len">沿線長度（mm）</label><input class="form-control" id="bp-len" type="number" step="0.1" value="${f.lengthMm}"></div>
    <div class="col-4"><label class="form-label fw-medium" for="bp-price">價格（元）</label><input class="form-control" id="bp-price" type="number" value="${f.price}"></div>
    <div class="col-4"><label class="form-label fw-medium" for="bp-color">顏色</label><input class="form-control form-control-color w-100" id="bp-color" type="color" value="${f.color || "#c9b79c"}"></div>
    <div class="col-12"><label class="form-check"><input type="checkbox" class="form-check-input" id="bp-active" ${f.active ? "checked" : ""}> 開放選擇</label></div></div>
    <div class="ds-savebar mt-3"><button class="btn btn-primary" data-bsave="${f.id}">${f.id ? "儲存零件" : "新增零件"}</button></div></div>` : `<div class="pt-empty">請由左側選擇零件，或由右上方新增。儲存後，購物頁面的串珠設計器將同步更新。</div>`;
  show(frame("admin", "admin-beads", "🔒 管理員 › 串珠零件", head("串珠零件", `共 ${S.parts.length} 項，所有串珠商品共用。`, `<button class="btn ${f ? "btn-outline-primary" : "btn-primary"}" data-pnew="1">新增零件</button>`) + split(left, right)));
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-apart]"); if (a) { S.adminPart = a.dataset.apart; S.newPart = false; R["admin-beads"](); }
  if (e.target.dataset?.pnew) { S.adminPart = null; S.newPart = true; R["admin-beads"](); }
  if (e.target.dataset?.bsave === undefined) return;
  const id = e.target.dataset.bsave, name = $("#bp-name").value.trim(); if (!name) return toast("請填寫名稱。");
  const v = { kind: $("#bp-kind").value, name, lengthMm: Number($("#bp-len").value) || 0, price: Number($("#bp-price").value) || 0, color: $("#bp-color").value, active: $("#bp-active").checked };
  let p = part(id); if (p) Object.assign(p, v); else { p = { id: nid("p"), glyph: null, printable: false, stock: null, ...v }; S.parts.push(p); }
  S.adminPart = p.id; S.newPart = false; R["admin-beads"](); toast("已儲存");
});

R["admin-stickers"] = () => {
  const cur = S.stickers.find((x) => x.id === S.adminSticker);
  const groups = [...new Set(S.stickers.map((x) => x.category))];
  const left = `${groups.map((g) => { const rows = S.stickers.filter((x) => x.category === g); return `<details open><summary class="fw-semibold py-1">${esc(g || "未分類")}（${rows.length}）</summary><div class="vstack gap-1 mb-2">${rows.map((x) => `<button class="pt-line text-start ${x === cur ? "on" : ""}" data-astk="${x.id}"><img class="ds-stk-thumb" src="${files.get(x.fileId)}" alt=""><div class="flex-grow-1 ds-line-t">${esc(x.name)}</div>${x.active ? "" : tag("secondary", "下架")}</button>`).join("")}</div></details>`; }).join("") || `<div class="pt-empty">尚無貼圖。</div>`}`;
  const cats = `<datalist id="stk-cats">${groups.filter(Boolean).map((g) => `<option value="${esc(g)}">`).join("")}</datalist>`;
  const right = cur ? `<div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">${esc(cur.name)}</h2><img class="ds-stk-thumb mb-2" style="width:160px;height:160px" src="${files.get(cur.fileId)}" alt="">
    <div class="row g-2"><div class="col-md-6"><label class="form-label fw-medium" for="sk-name">名稱</label><input class="form-control" id="sk-name" value="${esc(cur.name)}"></div><div class="col-md-6"><label class="form-label fw-medium" for="sk-cat">分類</label><input class="form-control" id="sk-cat" value="${esc(cur.category)}" list="stk-cats"></div>
    <div class="col-12"><label class="form-check"><input type="checkbox" class="form-check-input" id="sk-active" ${cur.active ? "checked" : ""}> 開放買家選擇</label></div></div>${cats}
    <div class="ds-savebar mt-3"><button class="btn btn-primary" data-ssave="${cur.id}">儲存貼圖</button> <button class="btn btn-outline-danger" data-sdel="${cur.id}">刪除貼圖</button></div></div>`
    : `<div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">上傳貼圖</h2><p class="ds-sub mb-3">可一次選擇多張；建議使用透明背景的 PNG。名稱預設為檔名，上傳後可修改。</p>
    <div class="row g-2"><div class="col-md-8"><label class="form-label fw-medium" for="sk-files">圖片</label><input class="form-control" id="sk-files" type="file" accept="image/png,image/webp,image/jpeg" multiple></div><div class="col-md-4"><label class="form-label fw-medium" for="sk-newcat">分類</label><input class="form-control" id="sk-newcat" list="stk-cats" placeholder="例如：動物"></div></div>${cats}
    <button class="btn btn-primary mt-3" id="sk-up">上傳貼圖</button><div class="small text-muted mt-2">原型上傳的圖片僅保留於本頁，重新整理後即消失；正式版將予以儲存。</div></div>`;
  show(frame("admin", "admin-stickers", "🔒 管理員 › 貼圖", head("貼圖", `共 ${S.stickers.length} 張，買家可於設計帆布袋時選用。`, cur ? `<button class="btn btn-outline-primary" data-snew="1">上傳貼圖</button>` : "") + split(left, right)));
};
document.addEventListener("click", async (e) => {
  const a = e.target.closest("[data-astk]"); if (a) { S.adminSticker = a.dataset.astk; R["admin-stickers"](); }
  if (e.target.dataset?.snew) { S.adminSticker = null; R["admin-stickers"](); }
  if (e.target.id === "sk-up") {
    const list = [...$("#sk-files").files]; if (!list.length) return toast("請選擇圖片。");
    const category = $("#sk-newcat").value.trim(); let ok = 0;
    for (const f of list) {
      try { const bmp = await createImageBitmap(f); const fileId = nid("f"); files.set(fileId, URL.createObjectURL(f)); S.stickers.push({ id: nid("s"), name: f.name.replace(/\.[A-Za-z0-9]+$/, "").slice(0, 30) || "貼圖", category, fileId, width: bmp.width, height: bmp.height, active: true }); ok++; } catch { /* 不是圖片就跳過 */ }
    }
    R["admin-stickers"](); toast(ok === list.length ? `已上傳 ${ok} 張；可於購物頁面設計帆布袋時選用。` : `已上傳 ${ok} 張；另有 ${list.length - ok} 個檔案並非圖片。`);
  }
  const sv = e.target.dataset?.ssave;
  if (sv) { const x = S.stickers.find((k) => k.id === sv); Object.assign(x, { name: $("#sk-name").value.trim() || x.name, category: $("#sk-cat").value.trim(), active: $("#sk-active").checked }); R["admin-stickers"](); toast("已儲存"); }
  const sd = e.target.dataset?.sdel;
  if (sd) { if (!(await ask("確定要刪除此貼圖嗎？已使用此貼圖的設計與訂單不受影響。", "刪除貼圖", true))) return; S.stickers = S.stickers.filter((k) => k.id !== sd); S.adminSticker = null; R["admin-stickers"](); toast("已刪除貼圖。"); }
});

R["admin-vendors"] = () => {
  const cur = S.vendors.find((v) => v.id === S.adminVendor) || S.vendors[0];
  const F = { position: "順序", name: "珠子名稱", color: "顏色", glyph: "字", charm: "吊牌印圖" };
  const left = `<div class="vstack gap-2">${S.vendors.map((v) => `<button class="pt-line text-start ${v === cur ? "on" : ""}" data-aven="${v.id}"><div class="flex-grow-1"><div class="ds-line-t">${esc(v.name)}</div><div class="small text-muted">待處理 ${S.orders.filter((o) => o.vendor === v.id && ["paid", "in_production"].includes(o.status)).length} 筆</div></div></button>`).join("")}</div>`;
  const right = `<div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">${esc(cur.name)}</h2><div class="row g-2"><div class="col-md-6"><label class="form-label fw-medium" for="vd-name">名稱</label><input class="form-control" id="vd-name" value="${esc(cur.name)}"></div><div class="col-md-6"><label class="form-label fw-medium" for="vd-contact">聯絡方式</label><input class="form-control" id="vd-contact" value="${esc(cur.contact)}"></div></div>
    <h3 class="fs-6 fw-bold mb-3 mt-3">檔案格式</h3><p class="ds-sub mb-2">請依廠商提供的規格設定。</p><div class="row g-2"><div class="col-md-4"><label class="form-label fw-medium" for="vd-format">格式</label><select class="form-select" id="vd-format"><option value="png">PNG（透明背景）</option><option value="pdf" ${cur.format === "pdf" ? "selected" : ""}>PDF（實際尺寸）</option></select></div>
    <div class="col-md-4"><label class="form-label fw-medium" for="vd-dpi">解析度</label><select class="form-select" id="vd-dpi">${[150, 200, 300, 600].map((d) => `<option ${cur.dpi === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
    <div class="col-12"><div class="form-label fw-medium">串珠組裝單欄位</div><div class="pt-chips">${Object.entries(F).map(([k, t]) => `<label class="pt-chip-in"><input type="checkbox" class="vd-f" value="${k}" ${cur.fields.includes(k) ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></div></div>
    <div class="ds-savebar mt-3"><button class="btn btn-primary" data-vsave="${cur.id}">儲存廠商</button> <a class="btn btn-outline-secondary" href="#vendor" data-asvendor="${cur.id}">檢視此廠商的後台</a></div></div>`;
  show(frame("admin", "admin-settings", "🔒 管理員 › 設定 › 廠商", head("設定") + setTabs("admin-vendors") + split(left, right)));
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-aven]"); if (a) { S.adminVendor = a.dataset.aven; R["admin-vendors"](); }
  const av = e.target.closest("[data-asvendor]"); if (av) S.vendorView = av.dataset.asvendor;
  const id = e.target.dataset?.vsave; if (!id) return;
  const v = S.vendors.find((x) => x.id === id); Object.assign(v, { name: $("#vd-name").value.trim() || v.name, contact: $("#vd-contact").value, format: $("#vd-format").value, dpi: Number($("#vd-dpi").value), fields: [...view.querySelectorAll(".vd-f:checked")].map((x) => x.value) });
  R["admin-vendors"](); toast("已儲存；之後產生的印刷檔與組裝單將依新設定。");
});

R["admin-settings"] = () => show(frame("admin", "admin-settings", "🔒 管理員 › 設定 › 運費與付款", `${head("設定")}${setTabs("admin-settings")}<div class="ds-form-narrow"><div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">運費</h2>${Object.entries(SHIP).map(([k, t]) => `<div class="d-flex align-items-center gap-2 mb-2"><label class="flex-grow-1" for="sh-${k}">${t}</label><div class="input-group" style="max-width:12rem"><input class="form-control" id="sh-${k}" data-k="${k}" type="number" value="${S.ship[k]}"><span class="input-group-text">元</span></div></div>`).join("")}<button class="btn btn-primary mt-2" id="sh-save">儲存運費</button></div></div>`));
R["admin-ai"] = () => show(frame("admin", "admin-settings", "🔒 管理員 › 設定 › AI 生圖", `${head("設定")}${setTabs("admin-ai")}<div class="ds-form-narrow vstack gap-2"><p class="ds-sub">以下為正式版的設定項目；原型不會實際連線，亦不會計費。</p>${[["開放買家使用", "預設關閉"], ["每張費用（2048 像素）", "約 NT$ 1.6"], ["每位訪客每日", "5 張"], ["全站每日", "50 張"], ["全站每月", "300 張，最多約 NT$ 484"]].map(([a, b]) => `<div class="pt-line"><span class="flex-grow-1">${a}</span><b>${b}</b></div>`).join("")}<div class="form-text">使用 Google Gemini API，金鑰由管理員於 Vercel 設定。</div></div>`));
R["admin-services"] = () => { const row = (n, st, how) => `<div class="pt-line align-items-start"><div class="flex-grow-1"><div class="ds-line-t">${n}</div><div class="small text-muted">${how}</div></div>${tag("secondary", st)}</div>`; show(frame("admin", "admin-settings", "🔒 管理員 › 設定 › 外部服務", `${head("設定")}${setTabs("admin-services")}<div class="ds-form-narrow vstack gap-2"><p class="ds-sub">以下為正式版的外部服務；原型不會實際連線。</p>${row("綠界金流與門市地圖", "尚未設定", "設定金鑰後啟用；未設定時，付款由後台確認。")}${row("圖片儲存", "尚未設定", "正式版使用 Vercel Blob。")}${row("電子發票", "尚未提供", "第一版僅預留欄位，上線前須與會計師確認。")}${row("Email 通知", "尚未提供", "尚未串接。")}</div>`)); };
document.addEventListener("click", (e) => { if (e.target.id !== "sh-save") return; for (const k of Object.keys(SHIP)) S.ship[k] = Math.max(0, Number($(`#sh-${k}`).value) || 0); toast("已儲存；結帳頁將套用新的運費。"); });

// ───────── 廠商後台 ─────────
R.vendor = () => {
  const v = S.vendors.find((x) => x.id === S.vendorView) || S.vendors[0];
  const mine = S.orders.filter((o) => o.vendor === v.id && ["paid", "in_production", "shipped"].includes(o.status));
  const cur = mine.find((o) => o.id === S.vendorOrder) || mine[0];
  const left = `<label class="form-label fw-medium" for="vv">目前檢視的廠商</label><select class="form-select mb-2" id="vv">${S.vendors.map((x) => `<option value="${x.id}" ${x === v ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
    <div class="vstack gap-2">${mine.map((o) => `<button class="pt-line text-start ${o === cur ? "on" : ""}" data-vord="${o.id}"><div class="flex-grow-1"><div class="ds-line-t">${o.no}</div><div class="small text-muted">${o.at}</div></div>${badge(o.status)}</button>`).join("") || `<div class="pt-empty">目前沒有指定給此廠商的訂單。</div>`}</div>`;
  const step = cur && { paid: ["in_production", "回報開始製作"], in_production: ["shipped", "回報已出貨"] }[cur.status];
  const right = cur ? `<div class="pt-panel"><div class="d-flex justify-content-between"><h2 class="fs-6 fw-bold mb-3">訂單 ${cur.no}</h2>${badge(cur.status)}</div><div><div class="small text-muted">出貨資料（僅顯示出貨所需項目）</div>${esc(cur.name)}・${esc(cur.phone)}<br>${SHIP[cur.ship]}：${esc(cur.store || cur.address)}</div></div>
    <div class="pt-panel mt-3"><h3 class="fs-6 fw-bold mb-3">製作項目</h3>${cur.items.map((i, n) => `<div class="pt-line align-items-start">${i.thumb ? pic(i.thumb) : ""}<div class="flex-grow-1"><b>${esc(i.name)} × ${i.qty}</b><div class="small text-muted">${esc(i.variant)}</div><div class="mt-2">${product(i.pid).mode === "print" ? `<button class="btn btn-sm btn-outline-primary" data-print="${cur.id}:${n}">下載印刷檔</button>` : `<button class="btn btn-sm btn-outline-primary" data-asm="${cur.id}:${n}">檢視製作單</button>${hasArt(i) ? ` <button class="btn btn-sm btn-outline-primary" data-art="${cur.id}:${n}">下載印刷檔</button>` : ""}`}</div><div class="pt-out" id="out-${cur.id}-${n}"></div></div></div>`).join("")}</div>
    ${step ? `<div class="pt-panel mt-3"><h3 class="fs-6 fw-bold mb-3">回報進度</h3>${step[0] === "shipped" ? `<label class="form-label fw-medium" for="trk">物流單號</label><input class="form-control mb-2" id="trk">` : ""}<button class="btn btn-primary" data-vstep="${cur.id}" data-to="${step[0]}">${step[1]}</button></div>` : ""}` : `<div class="pt-empty">請由左側選擇訂單。訂單於系統管理指定給此廠商後，將顯示於此。</div>`;
  show(frame("vendor", "vendor", `廠商後台 › ${esc(v.name)}`, head("待處理訂單", `${esc(v.name)}，共 ${mine.length} 筆。原型可切換廠商；正式版由各廠商以自己的帳號登入。`) + split(left, right)));
  $("#vv").onchange = (e) => { S.vendorView = e.target.value; S.vendorOrder = null; R.vendor(); };
};
document.addEventListener("click", async (e) => {
  const a = e.target.closest("[data-vord]"); if (a) { S.vendorOrder = a.dataset.vord; R.vendor(); }
  const s = e.target.dataset?.vstep; if (!s) return;
  const o = S.orders.find((x) => x.id === s), to = e.target.dataset.to;
  if (to === "shipped") { const t = $("#trk").value.trim(); if (!t) return toast("請填寫物流單號。"); if (!(await ask(`確定要將訂單 ${o.no} 回報為「已出貨」嗎？買家將於訂單頁看到物流單號。`, "回報已出貨"))) return; o.tracking = t; }
  move(o, to, `廠商 ${S.vendors.find((x) => x.id === o.vendor).name}`, to === "shipped" ? `物流單號 ${o.tracking}` : ""); S.vendorOrder = o.id; R.vendor(); toast(`已回報為「${STATUS[to][0]}」；買家的訂單頁將同步顯示。`);
});

// ───────── 商品產生器（public/builder.js，正式後台用同一份） ─────────
S.lib = /*__LIB__*/ {}; // 共用材料庫：顏色與配件只建一次，各商品勾選使用
const B = window.DSBlocks, U = window.DSUi;
K.fontName = (id) => FONTS.find((f) => f.id === id)?.name;
const { attachLib, builderBody, bdPaint, newCustom, openBuilder, libBody } = window.DSBuilderInit({
  S, files, product, nid, toast, ask, tag, fonts: FONTS, libHref: "#admin-lib", pdfjs: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build",
  save: (blob) => { const id = nid("f"); files.set(id, URL.createObjectURL(blob)); return id; },
  draw: () => R["admin-products"](), drawLib: () => R["admin-lib"](), isOpen: () => location.hash === "#admin-products" && !S.newProduct,
  uses: (kind, id) => S.products.filter((p) => p.mode === "custom" && B.blocksOf(p.cfg).some((b) => (b[kind] || []).includes(id))).map((p) => p.name),
  tryIt: (p) => { location.hash = `p-${p.id}`; setTimeout(() => $("#start")?.click(), 60); },
});
/** 匯入商品檔：檢查規則在 blocks.js，這裡只負責存圖與加入材料 */
function unpackProduct(j) {
  const pics = new Map(B.picIds(j).map((old) => { const id = nid("f"); files.set(id, j.files[old]); return [old, id]; }));
  const u = B.unpack(j, { lib: S.lib, id: nid, fonts: FONTS.map((f) => f.id), pics });
  S.lib.colors.push(...u.added.colors); S.lib.parts.push(...u.added.parts);
  return attachLib(Object.assign(newCustom(u.name), { price: u.price, summary: u.summary, desc: u.desc, cfg: u.cfg, sample: u.sample }));
}
R["admin-lib"] = () => { const { left, right } = libBody(); show(frame("admin", "admin-products", "🔒 管理員 › 產品 › 材料庫", head("產品", "顏色與配件建立一次，所有以積木組成的商品皆可選用。") + prodTabs("admin-lib") + split(left, right))); };
document.addEventListener("change", async (e) => {
  if (e.target.id === "np-file" && e.target.files[0]) { try { openBuilder(unpackProduct(JSON.parse(await e.target.files[0].text()))); toast("已匯入商品（下架中）。"); } catch (err) { toast(err instanceof SyntaxError ? "此檔案並非商品檔。" : err.message); } }
});
// 只用這個產生器做出來的示範商品（prototype/samples/*.json，由匯出功能產生）
for (const j of /*__CUSTOM__*/ []) { const p = unpackProduct(j); p.slug = p.id; p.active = !B.problems(p.cfg).length; S.products.push(p); }

// ───────── 路由（只用 #名稱） ─────────
function route() {
  const h = location.hash.slice(1) || "home";
  if (h.startsWith("p-") && product(h.slice(2))) return productPage(product(h.slice(2)));
  if (h.startsWith("c-") && catOf(h.slice(2))) return home(h.slice(2));
  (R[h] || R.home)();
}
addEventListener("hashchange", route);
route();
}
