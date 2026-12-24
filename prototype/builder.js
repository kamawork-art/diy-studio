// ───────── 商品產生器：後台自己組出新商品（積木的畫法與規則在 public/blocks.js） ─────────
const B = window.DSBlocks, U = window.DSUi;
const HEX = /^#[0-9a-f]{6}$/i;
// 共用材料庫：顏色與配件只建一次，各商品勾選使用
S.lib = {
  colors: [["原白", "#ffffff"], ["奶油", "#f7e8c8"], ["淺灰", "#c4c7ca"], ["深灰", "#6b7075"], ["黑", "#292524"], ["粉紅", "#f5a3b7"], ["紅", "#d5322d"], ["橘", "#ef8431"], ["黃", "#f7cf46"], ["綠", "#3f9a4f"], ["墨綠", "#1f5a41"], ["薄荷", "#8fd6c1"], ["天藍", "#8ecbf0"], ["藍", "#2f74c0"], ["深藍", "#233b75"], ["淺紫", "#c7aee6"], ["棕", "#8a5a34"], ["金", "#c9992b"]].map(([name, hex], i) => ({ id: `lc${i}`, name, hex, price: 0, active: true })),
  parts: KD.products.find((p) => p.id === "cream-case").cfg.parts.map((x) => ({ ...x, id: `lp-${x.id}` })),
};
/** cfg.lib 指向同一份材料庫；不列入複製與匯出 */
const attachLib = (p) => { Object.defineProperty(p.cfg, "lib", { value: S.lib, enumerable: false, configurable: true }); return p; };
const libUse = (kind, id) => S.products.filter((p) => p.mode === "custom" && p.cfg.blocks.some((b) => (b[kind] || []).includes(id)));
const r1 = (n) => Math.round(n * 10) / 10;
const customOf = () => product(S.adminProduct);
const bdBlock = () => customOf().cfg.blocks.find((b) => b.id === S.bdSel);

async function putImage(blob, max = 1200) {
  const url = URL.createObjectURL(blob), im = await loadImg(url);
  if (!im) throw new Error("無法開啟此圖片；iPhone 的 HEIC 檔請先轉存為 JPG。");
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
  c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
  // 亮部的平均值：套色前先把它拉到白色
  const d = g.getImageData(0, 0, c.width, c.height).data, H = new Array(256).fill(0); let n = 0;
  for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 128) { H[Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114)]++; n++; }
  let acc = 0, hi = 255; while (hi > 60 && (acc += H[hi]) < n * 0.15) hi--;
  const out = await new Promise((r) => c.toBlob(r, blob.type === "image/jpeg" ? "image/jpeg" : "image/webp", 0.9));
  URL.revokeObjectURL(url);
  const id = nid("f"); files.set(id, URL.createObjectURL(out));
  return { id, w: c.width, h: c.height, gain: Math.round((255 / hi) * 100) / 100 };
}

// ───────── 畫面 ─────────
const BD_TABS = [["blocks", "積木設定"], ["basic", "基本資料與上架"], ["share", "匯出"]];
const chk = (key, on, label, val = "1") => `<label class="pt-chip-in"><input type="checkbox" data-bk="${key}" value="${esc(val)}" ${on ? "checked" : ""}><span>${label}</span></label>`;
const num = (key, label, v, more = "") => `<div class="col-6 col-sm-3"><label class="form-label" for="bk-${key}">${label}</label><input class="form-control" type="number" id="bk-${key}" data-bk="${key}" value="${v}" ${more}></div>`;
const upl = (key, text, cls = "btn-outline-primary", multi = false) => `<label class="btn btn-sm ${cls}">${text}<input type="file" hidden accept="image/png,image/webp,image/jpeg" data-bkfile="${key}" ${multi ? "multiple" : ""}></label>`;
const bdOver = (p) => {
  const pen = p.cfg.widthMm / 160;
  return p.cfg.blocks.filter((b) => b.box).map((b) => { const { x, y, w, h } = b.box, on = b.id === S.bdSel; return `<g data-bbox="${b.id}" style="cursor:move"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${on ? "#2563eb" : "#000"}" fill-opacity="${on && b.type !== "color" ? 0.08 : 0}" stroke="${on ? "#2563eb" : "#78716c"}" stroke-width="${pen * (on ? 1.2 : 0.5)}" ${on ? "" : `stroke-dasharray="${pen * 2} ${pen * 2}"`}/>${on ? `<circle data-bsize="1" cx="${x + w}" cy="${y + h}" r="${pen * 3.4}" fill="#2563eb" stroke="#fff" stroke-width="${pen}" style="cursor:nwse-resize"/>` : ""}</g>${on && b.snap ? b.snap.map((s, i) => `<g data-bsnap="${i}" style="cursor:pointer"><circle cx="${s.x}" cy="${s.y}" r="${pen * 4}" fill="#2563eb" stroke="#fff" stroke-width="${pen}"/><text x="${s.x}" y="${s.y}" fill="#fff" font-size="${pen * 5}" text-anchor="middle" dominant-baseline="central">${i + 1}</text></g>`).join("") : ""}`; }).join("");
};
const bdPaint = () => { const p = customOf(), el = $("#bd-stage"); if (el) el.innerHTML = K.EXT.modes.custom.svg(p.cfg, p.sample || K.empty(p), { admin: true, over: bdOver(p), attrs: 'class="ds-k-svg" id="bd-svg"' }); };

function blockForm(p, b) {
  const L = S.lib, cfg = p.cfg, onOff = (list, key, item) => `<div class="pt-chips">${list.map(item).join("")}</div>`;
  const colorPick = () => `<div class="form-label mt-3">可選顏色（已選 ${b.colors.length}）</div><div class="pt-chips">${L.colors.filter((c) => c.active || b.colors.includes(c.id)).map((c) => chk("colors", b.colors.includes(c.id), `<span class="pt-dot me-1" style="background:${c.hex}"></span>${esc(c.name)}${c.price ? `（+${c.price}）` : ""}`, c.id)).join("")}</div><div class="form-text">顏色的名稱與加價於<a href="#admin-lib">材料庫</a>統一管理。</div>`;
  const pos = b.box ? `<details class="mt-3" ${S.bdPos ? "open" : ""}><summary class="fw-semibold">位置與尺寸（mm）</summary><div class="row g-2 mt-1">${num("x", "距左", r1(b.box.x), 'step="0.5"')}${num("y", "距上", r1(b.box.y), 'step="0.5"')}${num("w", "寬", r1(b.box.w), 'step="0.5" min="2"')}${num("h", "高", r1(b.box.h), 'step="0.5" min="2"')}</div><div class="form-text">亦可直接於左側圖上拖曳；右下角圓點可調整大小。</div></details>` : "";
  const rows = (img) => `<div class="vstack gap-2 mt-2">${b.opts.map((x, i) => `<div class="pt-bd-opt">${img ? `<div class="pt-bd-thumb">${x.img ? `<img src="${files.get(x.img.id)}" alt="">` : "無圖"}</div>` : ""}<input class="form-control" data-bk="opt:${i}:name" value="${esc(x.name)}" aria-label="選項名稱"><div class="input-group"><span class="input-group-text">加價</span><input class="form-control" type="number" min="0" data-bk="opt:${i}:price" value="${x.price}" aria-label="${esc(x.name)}加價"></div><div class="d-flex gap-1">${img ? upl(`optimg:${i}`, "換圖") : ""}<button class="btn btn-sm btn-outline-danger" data-bdact="optdel:${i}">刪除</button></div></div>`).join("") || `<div class="small text-muted">尚無選項。</div>`}</div>`;
  const parts = {
    color: () => `<div class="form-label">變色範圍</div><div class="pt-chips"><label class="pt-chip-in"><input type="radio" name="bd-where" data-bk="whole" value="1" ${b.img ? "" : "checked"}><span>整張底圖</span></label></div>
      <div class="d-flex flex-wrap gap-2 mt-2"><button class="btn btn-sm ${b.img ? "btn-outline-primary" : "btn-primary"}" data-bdact="region">${b.pts ? "調整圈選範圍" : "圈選部位"}</button><button class="btn btn-sm btn-outline-primary" data-bdact="cut">去除背景</button>${upl("part", b.img ? "更換部位圖" : "上傳部位圖")}</div>
      <div class="form-text">${b.img ? "目前僅此部位變色。" : "目前整張底圖變色。"}「圈選部位」：沿著邊緣點選，圈出要變色的範圍；「去除背景」：背景單純時，將其餘部分去除。淺色、灰階的部位效果最佳。</div>${colorPick()}`,
    swap: () => `<div class="form-label">選項與圖片</div>${rows(true)}<div class="mt-2">${upl("opts", "新增選項（可一次選擇多張圖片）", "btn-outline-primary", true)}</div><div class="form-text">建議使用背景透明、大小一致的圖片；選項名稱預設為檔名。</div>`,
    option: () => `<div class="form-label">選項</div>${rows(false)}<button class="btn btn-sm btn-outline-primary mt-2" data-bdact="optadd">新增選項</button>`,
    engrave: () => `<div class="row g-2">${num("max", "字數上限", b.max, 'min="1" max="40"')}${num("price", "加價（元）", b.price, 'min="0"')}<div class="col-sm-6"><label class="form-label" for="bk-ph">提示文字</label><input class="form-control" id="bk-ph" data-bk="ph" value="${esc(b.ph)}"></div></div>
      <div class="form-label mt-3">可選字型</div><div class="pt-chips">${FONTS.map((f) => chk("fonts", b.fonts.includes(f.id), `<span style='font-family:${f.css}'>${esc(f.name)}</span>`, f.id)).join("")}</div>${colorPick()}<div class="pt-chips mt-3">${chk("required", b.required, "必填")}</div>`,
    art: () => `<div class="form-label">買家可加入</div><div class="pt-chips">${chk("photo", b.photo, "照片")}${chk("words", b.words, "文字")}${chk("stickers", b.stickers, "貼圖")}</div>
      <div class="form-label mt-3">外形</div><div class="pt-chips">${[["rect", "方形"], ["rounded", "圓角"], ["circle", "圓形"]].map(([v, t]) => `<label class="pt-chip-in"><input type="radio" name="bd-shape" data-bk="shape" value="${v}" ${b.shape === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
      <div class="row g-2 mt-1">${num("price", "加價（元）", b.price, 'min="0"')}${num("max", "項目上限", b.max, 'min="1" max="30"')}</div><div class="pt-chips mt-3">${chk("required", b.required, "必填")}</div>`,
    place: () => { const cs = [...new Set(L.parts.map((x) => x.category))]; return `<div class="form-label">擺放方式</div><div class="pt-chips"><label class="pt-chip-in"><input type="radio" name="bd-snap" data-bk="snap" value="" ${b.snap ? "" : "checked"}><span>範圍內自由擺放</span></label><label class="pt-chip-in"><input type="radio" name="bd-snap" data-bk="snap" value="1" ${b.snap ? "checked" : ""}><span>固定位置</span></label></div>
      ${b.snap ? `<div class="form-text">點選左側圖上的範圍內即可新增位置，點選編號即可移除；目前 ${b.snap.length} 個。</div>` : ""}
      <div class="row g-2 mt-1">${num("max", "數量上限", b.max, 'min="1" max="60"')}</div><div class="pt-chips mt-2">${chk("required", b.required, "至少放 1 個")}${chk("photo", b.photo, "可上傳圖片製成配件")}</div>
      <div class="form-label mt-3">可用配件（已選 ${b.parts.length}）</div>${cs.map((c) => { const l = L.parts.filter((x) => x.category === c && (x.active || b.parts.includes(x.id))), all = l.length && l.every((x) => b.parts.includes(x.id)); return `<details class="mb-2" ${S.bdCat === c ? "open" : ""} data-bdcat="${esc(c)}"><summary class="fw-semibold">${esc(c)}（${l.filter((x) => b.parts.includes(x.id)).length}／${l.length}）</summary><div class="my-2"><button class="btn btn-sm btn-outline-secondary" data-bdact="${all ? "partsoff" : "partson"}:${esc(c)}">${all ? "全部取消" : "全部選取"}</button></div><div class="pt-chips">${l.map((x) => chk("parts", b.parts.includes(x.id), `<span class="pt-bd-ic">${B.partIcon(x)}</span>${esc(x.name)}`, x.id)).join("")}</div></details>`; }).join("")}<div class="form-text">配件的圖片、尺寸與價格於<a href="#admin-lib">材料庫</a>統一管理。</div>`; },
  };
  return `<div class="pt-panel"><h2 class="ds-h2">${B.TYPES[b.type].name}</h2><label class="form-label" for="bk-name">顯示名稱</label><input class="form-control mb-3" id="bk-name" data-bk="name" maxlength="12" value="${esc(b.name)}">${parts[b.type]()}${pos}</div>`;
}

function builderBody(p) {
  const c = p.cfg, seg = S.bdSeg || "blocks", bad = B.problems(c), hash = `#p-${p.id}`;
  const nav = `<nav class="kama-subtabs" aria-label="商品設定">${BD_TABS.map(([k, t]) => `<button type="button" class="kama-subtab ${seg === k ? "active" : ""}" data-bdseg="${k}" ${seg === k ? 'aria-current="page"' : ""}>${t}</button>`).join("")}</nav>`;
  const top = `<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><h2 class="ds-h2 mb-0">${esc(p.name)} ${tag(p.active ? "success" : "secondary", p.active ? "上架" : "下架")}</h2><button class="btn btn-primary" data-bdact="try" ${bad.length ? "disabled" : ""}>試用設計</button></div>${nav}`;
  const todo = bad.length ? `<div class="kama-notice kama-notice-warn mt-2"><b>上架前尚須完成：</b>${bad.map(esc).join(" ")}</div>` : "";
  if (seg === "share") return `${top}<div class="pt-panel mt-3"><h2 class="ds-h2">匯出商品檔</h2><p>商品檔包含底圖、積木設定與所用材料，可用於備份，或匯入其他網站。</p><button class="btn btn-primary" data-bdact="export" ${c.img ? "" : "disabled"}>匯出商品檔</button><p class="form-text mb-0">原型重新整理後，自行建立的商品即會消失；請先匯出，之後由「新增商品」匯入。</p></div>`;
  if (seg === "basic") return `${top}${todo}`;
  if (!c.img) return `${top}<div class="pt-panel mt-3"><h2 class="ds-h2">第一步：上傳底圖</h2><p>請上傳商品照片，並填寫實際寬度；之後的位置與印製尺寸皆依此換算。</p><div class="row g-2 align-items-end"><div class="col-sm-5"><label class="form-label" for="bd-width">照片中商品的實際寬度（mm）</label><input class="form-control" type="number" id="bd-width" min="10" max="3000" value="${c.widthMm}"></div><div class="col-sm-7">${upl("base", "上傳底圖", "btn-primary btn-lg")}</div></div><p class="form-text mb-0">照片邊緣請盡量貼齊商品。請使用自己拍攝或已取得授權的圖片。</p></div>`;
  const cur = bdBlock();
  return `${top}${todo}<div class="pt-two pt-bd mt-3"><div class="pt-bd-left"><div class="pt-panel"><div class="ds-k-stage" id="bd-stage"></div><div class="d-flex flex-wrap gap-2 align-items-center mt-2">${upl("base", "更換底圖")}<label class="small" for="bd-w2">實際寬度</label><input class="form-control form-control-sm" style="width:6.5rem" type="number" id="bd-w2" data-bk="width" min="10" max="3000" value="${r1(c.widthMm)}"><span class="small">mm</span></div></div></div>
    <div class="vstack gap-3"><div class="pt-panel"><h2 class="ds-h2">積木（${c.blocks.length}）</h2><div class="vstack gap-2">${c.blocks.map((b, i) => `<div class="pt-line pt-bd-line ${b === cur ? "on" : ""}"><button class="pt-bd-pick" data-bdpick="${b.id}" ${b === cur ? 'aria-current="true"' : ""}><b>${esc(b.name)}</b><span class="small text-muted">${B.TYPES[b.type].name}</span></button><button class="btn btn-sm btn-outline-secondary" data-bdact="up:${b.id}" ${i ? "" : "disabled"}>上移</button><button class="btn btn-sm btn-outline-secondary" data-bdact="down:${b.id}" ${i < c.blocks.length - 1 ? "" : "disabled"}>下移</button><button class="btn btn-sm btn-outline-danger" data-bdact="del:${b.id}">刪除</button></div>`).join("") || `<div class="small text-muted">請由下方加入第一塊積木。</div>`}</div>${c.blocks.length > 1 ? `<div class="form-text">排在下方的積木，畫面上疊在較上層。</div>` : ""}
      <div class="form-label mt-3">新增積木</div><div class="row row-cols-2 g-2">${Object.entries(B.TYPES).map(([k, t]) => `<div class="col"><button class="pt-bd-add w-100 h-100" data-bdact="add:${k}"><b>${t.name}</b><span class="small text-muted">${t.desc}</span></button></div>`).join("")}</div></div>${cur ? blockForm(p, cur) : ""}</div></div>`;
}
/** 重畫右側：捲動位置與輸入中的欄位不變；正在點按時等放開再畫，否則按鈕被換掉、第一下沒反應 */
let bdPress = false, bdWait = false;
document.addEventListener("mousedown", () => (bdPress = true), true);
addEventListener("mouseup", () => setTimeout(() => { bdPress = false; if (bdWait) bdDraw(); }), true);
const bdDraw = () => {
  bdWait = false;
  if (location.hash !== "#admin-products" || S.newProduct) return;
  const y = scrollY, el = document.activeElement, at = el?.id ? `#${CSS.escape(el.id)}` : el?.dataset?.bk ? `[data-bk="${el.dataset.bk}"]${["checkbox", "radio"].includes(el.type) ? `[value="${CSS.escape(el.value)}"]` : ""}` : "";
  R["admin-products"](); window.scrollTo(0, y);
  if (at) $(at)?.focus({ preventScroll: true });
};
const bdRefresh = () => { if (bdWait) return; bdWait = true; setTimeout(() => { if (bdWait && !bdPress) bdDraw(); }); };

// ───────── 操作 ─────────
const newBlock = (type, c) => {
  const W = c.widthMm, H = c.heightMm, base = { id: nid("b"), type, name: B.TYPES[type].name }, mid = (w, h) => ({ x: r1(W * (1 - w) / 2), y: r1(H * (1 - h) / 2), w: r1(W * w), h: r1(H * h) });
  return { ...base, ...{ color: { colors: ["lc0", "lc4", "lc5", "lc13"], img: null }, swap: { opts: [], box: mid(0.5, 0.5) }, option: { opts: [{ id: nid("o"), name: "選項一", price: 0 }] }, art: { box: mid(0.6, 0.5), shape: "rect", photo: true, words: true, stickers: true, price: 0, max: 12, required: false }, place: { box: mid(0.7, 0.6), snap: null, parts: S.lib.parts.filter((x) => x.category !== "字母" && x.active).map((x) => x.id), max: 10, photo: false, required: true }, engrave: { box: mid(0.5, 0.12), max: 10, ph: "例如：Coco", fonts: ["sans", "round", "hand"], colors: ["lc4"], price: 0, required: false } }[type] };
};
const newCustom = (name) => attachLib({ id: nid("n"), name, mode: "custom", kind: "custom", cat: "custom", price: 300, summary: "可自行設計的客製商品", desc: "", active: false, vendors: S.vendors.map((v) => v.id), variants: [], cfg: { widthMm: 200, heightMm: 200, img: null, blocks: [] } });
const openBuilder = (p) => { p.slug = p.id; S.products.push(p); Object.assign(S, { adminProduct: p.id, newProduct: false, bdSeg: "blocks", bdSel: null }); R["admin-products"](); };
/** 每次改設定後檢查；底圖或尺寸改變時，原本的範例圖不再適用 */
const settle = (p, resized) => { if (p.active && B.problems(p.cfg).length) { p.active = false; toast("設定尚未完整，商品已改為下架。"); } if (resized) p.sample = null; };

document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-bdact],[data-bdseg],[data-bdpick]");
  if (!t || t.disabled) return;
  const p = customOf(), c = p.cfg;
  if (t.dataset.bdseg) { S.bdSeg = t.dataset.bdseg; return bdRefresh(); }
  if (t.dataset.bdpick) { S.bdSel = t.dataset.bdpick; return bdRefresh(); }
  const [a, v] = t.dataset.bdact.split(/:(.*)/s), b = bdBlock(), i = c.blocks.findIndex((x) => x.id === v);
  if (a === "try") { location.hash = `p-${p.id}`; return setTimeout(() => $("#start")?.click(), 60); }
  if (a === "export") return exportProduct(p);
  if (a === "add") { const n = newBlock(v, c); c.blocks.push(n); S.bdSel = n.id; }
  if (a === "up" || a === "down") { const j = a === "up" ? i - 1 : i + 1; [c.blocks[i], c.blocks[j]] = [c.blocks[j], c.blocks[i]]; }
  if (a === "del") { if (!(await ask(`確定要刪除積木「${c.blocks[i].name}」嗎？刪除後無法復原。`, "刪除積木", true))) return; c.blocks.splice(i, 1); if (S.bdSel === v) S.bdSel = null; }
  if (a === "optadd") b.opts.push({ id: nid("o"), name: `選項${b.opts.length + 1}`, price: 0 });
  if (a === "optdel") b.opts.splice(Number(v), 1);
  if (a === "partson" || a === "partsoff") { S.bdCat = v; const ids = S.lib.parts.filter((x) => x.category === v && (x.active || a === "partsoff")).map((x) => x.id); b.parts = a === "partson" ? [...new Set([...b.parts, ...ids])] : b.parts.filter((x) => !ids.includes(x)); }
  if (a === "region") return B.pickRegion({ src: await loadImg(files.get(c.img.id)), pts: b.pts, onDone: async (blob, pts) => { b.img = await putImage(blob, 1400); b.fromBase = false; b.pts = pts; b.box = { x: 0, y: 0, w: c.widthMm, h: c.heightMm }; settle(p); bdRefresh(); } });
  if (a === "cut") {
    const im = await loadImg(files.get(b.img?.id && b.fromBase ? b.img.id : c.img.id)), org = await loadImg(files.get(c.img.id));
    return window.DSCutout.open({ current: im, original: org, onDone: async (blob) => { b.img = await putImage(blob); b.fromBase = true; b.pts = null; b.box = { x: 0, y: 0, w: c.widthMm, h: c.heightMm }; settle(p); bdRefresh(); } });
  }
  settle(p); bdRefresh();
});
document.addEventListener("toggle", (e) => { const c = e.target.dataset?.bdcat; if (c && e.target.open) S.bdCat = c; }, true);

document.addEventListener("change", async (e) => {
  const el = e.target, p = customOf();
  if (el.dataset?.bkfile) {
    const list = [...el.files], key = el.dataset.bkfile; el.value = "";
    if (!list.length) return;
    try {
      const c = p.cfg, b = bdBlock();
      if (key === "base") {
        const w = Number($("#bd-width")?.value) || c.widthMm, im = await putImage(list[0], 1400), old = { w: c.widthMm, h: c.heightMm };
        c.img = im; c.widthMm = w; c.heightMm = r1((w * im.h) / im.w);
        for (const x of c.blocks) { const sx = c.widthMm / old.w, sy = c.heightMm / old.h; if (x.box) x.box = { x: x.box.x * sx, y: x.box.y * sy, w: x.box.w * sx, h: x.box.h * sy }; if (x.snap) x.snap = x.snap.map((s) => ({ x: r1(s.x * sx), y: r1(s.y * sy) })); }
      } else if (key === "part") { const im = await putImage(list[0]); b.img = im; b.fromBase = false; b.pts = null; b.box = Math.abs(im.w / im.h - c.widthMm / c.heightMm) < 0.02 ? { x: 0, y: 0, w: c.widthMm, h: c.heightMm } : { x: r1(c.widthMm * 0.25), y: r1(c.heightMm * 0.25), w: r1(c.widthMm * 0.5), h: r1((c.widthMm * 0.5 * im.h) / im.w) }; }
      else if (key === "opts") { const first = !b.opts.length; for (const f of list) { const im = await putImage(f, 800); b.opts.push({ id: nid("o"), name: f.name.replace(/\.[A-Za-z0-9]+$/, "").slice(0, 16) || "選項", price: 0, img: im }); } if (first) { const im = b.opts[0].img, w = c.widthMm * 0.5; b.box = { x: r1(c.widthMm * 0.25), y: r1(Math.max(0, (c.heightMm - (w * im.h) / im.w) / 2)), w: r1(w), h: r1((w * im.h) / im.w) }; } }
      else if (key.startsWith("optimg:")) b.opts[key.slice(7)].img = await putImage(list[0], 800);
      settle(p, key === "base"); bdRefresh();
    } catch (err) { toast(err.message); }
    return;
  }
  const key = el.dataset?.bk;
  if (!key) return;
  const c = p.cfg, b = bdBlock(), n = Math.max(0, Number(el.value) || 0);
  if (key === "width") { const k = Math.min(3000, Math.max(10, n)) / c.widthMm; c.widthMm = r1(c.widthMm * k); c.heightMm = r1(c.heightMm * k); for (const x of c.blocks) { if (x.box) for (const q in x.box) x.box[q] = r1(x.box[q] * k); if (x.snap) x.snap = x.snap.map((s) => ({ x: r1(s.x * k), y: r1(s.y * k) })); } }
  else if (["colors", "fonts", "parts"].includes(key)) b[key] = el.checked ? [...b[key], el.value] : b[key].filter((x) => x !== el.value);
  else if (["required", "photo", "words", "stickers"].includes(key)) b[key] = el.checked;
  else if (["x", "y", "w", "h"].includes(key)) { b.box[key] = key === "x" || key === "y" ? n : Math.max(2, n); S.bdPos = true; }
  else if (key === "whole") { b.img = null; b.pts = null; b.box = undefined; }
  else if (key === "snap") b.snap = el.value ? [] : null;
  else if (key === "shape") b.shape = el.value;
  else if (key === "max") b.max = Math.max(1, Math.round(n));
  else if (key === "price") b.price = Math.round(n);
  else if (key.startsWith("opt:")) { const [, i, k] = key.split(":"); b.opts[i][k] = k === "price" ? Math.round(n) : el.value.trim() || b.opts[i].name; }
  else b[key] = el.value.trim() || b[key];
  settle(p, key === "width"); bdRefresh();
});

// 在圖上拖曳範圍、拉大小、加位置
let bdDrag = null;
const bdPoint = (e) => { const q = U.point($("#bd-svg"), e); return { x: q.x, y: q.y }; };
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#bd-svg")) return;
  const p = customOf(), g = e.target.closest("[data-bbox]"), sn = e.target.closest("[data-bsnap]"), b = bdBlock();
  if (sn) { b.snap.splice(Number(sn.dataset.bsnap), 1); settle(p); return bdRefresh(); }
  if (!g) return;
  const hit = p.cfg.blocks.find((x) => x.id === g.dataset.bbox), q = bdPoint(e);
  bdDrag = { b: hit, size: !!e.target.closest("[data-bsize]"), q, box: { ...hit.box }, snap: hit.snap?.map((s) => ({ ...s })), moved: false, was: hit === b };
  S.bdSel = hit.id; e.preventDefault(); bdPaint();
});
document.addEventListener("pointermove", (e) => {
  const d = bdDrag; if (!d || !$("#bd-svg")) return;
  const q = bdPoint(e), c = customOf().cfg, dx = q.x - d.q.x, dy = q.y - d.q.y;
  if (!d.moved && Math.hypot(dx, dy) < c.widthMm / 120) return;
  d.moved = true;
  const lim = (v, a, z) => r1(Math.min(z, Math.max(a, v)));
  if (d.size) { d.b.box.w = lim(d.box.w + dx, 2, c.widthMm - d.box.x); d.b.box.h = d.b.img || d.b.type === "swap" ? r1((d.b.box.w * d.box.h) / d.box.w) : lim(d.box.h + dy, 2, c.heightMm - d.box.y); }
  else { d.b.box.x = lim(d.box.x + dx, 0, c.widthMm - d.box.w); d.b.box.y = lim(d.box.y + dy, 0, c.heightMm - d.box.h); if (d.snap) d.b.snap = d.snap.map((s) => ({ x: r1(s.x + d.b.box.x - d.box.x), y: r1(s.y + d.b.box.y - d.box.y) })); }
  bdPaint();
});
document.addEventListener("pointerup", (e) => {
  const d = bdDrag; if (!d) return; bdDrag = null;
  const p = customOf();
  if (!d.moved && d.was && d.b.snap && !d.size) d.b.snap.push({ x: r1(d.q.x), y: r1(d.q.y) });
  settle(p); bdRefresh();
});

// ───────── 匯出、匯入 ─────────
const toData = async (id) => { const u = files.get(id), im = await loadImg(u); const c = document.createElement("canvas"); c.width = im.naturalWidth || 400; c.height = im.naturalHeight || 400; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); const px = g.getImageData(0, 0, c.width, c.height).data; let clear = false; for (let i = 3; i < px.length; i += 40) if (px[i] < 250) { clear = true; break; } return c.toDataURL(clear ? "image/webp" : "image/jpeg", 0.86); };
async function packProduct(p) {
  const cfg = K_clone(p.cfg), used = (k) => S.lib[k].filter((x) => cfg.blocks.some((b) => (b[k] || []).includes(x.id))), lib = K_clone({ colors: used("colors"), parts: used("parts") }), sample = p.sample ? K_clone(p.sample) : null;
  const ids = new Set([cfg.img.id, ...cfg.blocks.flatMap((b) => [b.img?.id, ...(b.opts || []).map((x) => x.img?.id)]), ...lib.parts.map((x) => x.img?.id), ...(sample?.items || []).map((i) => i.img)].filter(Boolean)), pics = {};
  for (const id of ids) pics[id] = await toData(id);
  const { name, price, summary, desc } = p;
  return { type: "diy-studio-product", v: 1, name, price, summary, desc, cfg, lib, sample, files: pics };
}
async function exportProduct(p) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(await packProduct(p))], { type: "application/json" }));
  a.download = `${p.name.replace(/[\\/:*?"<>|]/g, "")}.json`; a.click(); toast("已匯出商品檔。");
}
/** 匯入的檔案不可信任：只取認得的欄位，並限制型別與範圍 */
function unpackProduct(j) {
  if (j?.type !== "diy-studio-product" || !Array.isArray(j.cfg?.blocks)) throw new Error("此檔案並非商品檔。");
  const str = (v, n = 40) => String(v ?? "").slice(0, n), nn = (v, max = 1e5) => Math.min(max, Math.max(0, Number(v) || 0)), hex = (v) => (HEX.test(v) ? v : "#cccccc"), map = new Map();
  const pic1 = (im) => { const d = j.files?.[im?.id]; if (!im || typeof d !== "string" || !/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d)) return null; if (!map.has(im.id)) { const id = nid("f"); files.set(id, d); map.set(im.id, id); } return { id: map.get(im.id), w: nn(im.w) || 1, h: nn(im.h) || 1, gain: Math.min(4.5, Math.max(1, Number(im.gain) || 1)) }; };
  // 材料：代號與名稱都相同就沿用現有的，否則新增
  const join = (k, make) => new Map((j.lib?.[k] || []).slice(0, 200).map((x) => { let y = S.lib[k].find((q) => q.id === x.id && q.name === x.name); if (!y) { y = make(x); S.lib[k].push(y); } return [x.id, y.id]; }));
  const cs = join("colors", (x) => ({ id: nid("lc"), name: str(x.name, 12), hex: hex(x.hex), price: nn(x.price), active: true }));
  const ps = join("parts", (x) => ({ id: nid("lp"), name: str(x.name, 16), category: str(x.category, 12) || "其他", mm: nn(x.mm, 500) || 10, price: nn(x.price), color: hex(x.color), shape: str(x.shape, 12) || "round", glyph: str(x.glyph, 1), img: pic1(x.img), active: true }));
  const W = nn(j.cfg.widthMm, 3000) || 200, H = nn(j.cfg.heightMm, 6000) || 200, blocks = [], bid = new Map(), oid = new Map();
  for (const b of j.cfg.blocks.slice(0, 30)) {
    if (!Object.hasOwn(B.TYPES, b.type)) continue;
    const n = { ...newBlock(b.type, { widthMm: W, heightMm: H }), name: str(b.name, 12) || B.TYPES[b.type].name };
    bid.set(b.id, n.id);
    if (b.box) n.box = { x: nn(b.box.x), y: nn(b.box.y), w: nn(b.box.w) || 10, h: nn(b.box.h) || 10 };
    if (n.colors) n.colors = (b.colors || []).map((x) => cs.get(x)).filter(Boolean);
    if (n.parts) n.parts = (b.parts || []).map((x) => ps.get(x)).filter(Boolean);
    if (n.fonts) n.fonts = (b.fonts || []).filter((x) => FONTS.some((f) => f.id === x));
    if (n.opts) n.opts = (b.opts || []).slice(0, 40).map((x) => { const id = nid("o"); oid.set(x.id, id); return { id, name: str(x.name, 16), price: nn(x.price), ...(b.type === "swap" ? { img: pic1(x.img) } : {}) }; });
    if (b.type === "color") { n.img = pic1(b.img); n.fromBase = !!b.fromBase; n.pts = n.img && Array.isArray(b.pts) ? b.pts.slice(0, 300).map((q) => [0, 1].map((i) => Math.min(1, Math.max(0, Number(q?.[i]) || 0)))) : null; if (!n.img) delete n.box; }
    for (const k of ["photo", "words", "stickers", "required"]) if (k in n) n[k] = !!b[k];
    if ("price" in n) n.price = nn(b.price); if ("max" in n) n.max = nn(b.max, 60) || 1; if ("ph" in n) n.ph = str(b.ph, 20);
    if ("shape" in n) n.shape = ["rect", "rounded", "circle"].includes(b.shape) ? b.shape : "rect";
    if ("snap" in n) n.snap = Array.isArray(b.snap) ? b.snap.slice(0, 60).map((s) => ({ x: nn(s.x), y: nn(s.y) })) : null;
    blocks.push(n);
  }
  const p = newCustom(str(j.name, 40) || "匯入的商品"); Object.assign(p, { price: nn(j.price), summary: str(j.summary, 60), desc: str(j.desc, 400), cfg: { widthMm: W, heightMm: H, img: pic1(j.cfg.img), blocks } }); attachLib(p);
  const s = j.sample;
  if (s) p.sample = { mode: "custom", pick: Object.fromEntries(Object.entries(s.pick || {}).filter(([k]) => bid.has(k)).map(([k, v]) => [bid.get(k), cs.get(v) || oid.get(v) || ""])), text: Object.fromEntries(Object.entries(s.text || {}).filter(([k]) => bid.has(k)).map(([k, v]) => [bid.get(k), { t: str(v.t), ...(FONTS.some((f) => f.id === v.font) ? { font: v.font } : {}), ...(cs.has(v.c) ? { c: cs.get(v.c) } : {}) }])),
    items: (s.items || []).slice(0, 60).filter((i) => bid.has(i.b) && (ps.has(i.part) || i.t !== undefined || j.files?.[i.img])).map((i) => ({ id: nid("i"), ...(i.hide ? { hide: true } : {}), b: bid.get(i.b), x: nn(i.x), y: nn(i.y), rot: Number(i.rot) || 0, ...(i.t !== undefined ? { t: str(i.t, 30), font: FONTS.some((f) => f.id === i.font) ? i.font : "sans", c: hex(i.c), mm: nn(i.mm, 3000) || 5 } : ps.has(i.part) ? { part: ps.get(i.part) } : { img: pic1({ id: i.img, w: i.w, h: i.h }).id, w: nn(i.w) || 1, h: nn(i.h) || 1, mm: nn(i.mm, 3000) || 10, ...(i.stk ? { stk: str(i.stk, 20) } : {}) }) })) };
  return p;
}

// ───────── 材料庫 ─────────
R["admin-lib"] = () => {
  const kind = S.libKind || "colors", L = S.lib[kind], cur = L.find((x) => x.id === S.libCur), color = kind === "colors", f = cur || { name: "", hex: "#8fd6c1", category: S.libCat || "造型", mm: 20, price: 0, color: "#f5a3b7", shape: "round", active: true };
  const SHAPES_K = [["round", "圓珠"], ["heart", "愛心"], ["star", "星星"], ["flower", "花朵"], ["bow", "蝴蝶結"], ["paw", "腳印"], ["bear", "小熊"], ["cat", "貓咪"], ["bell", "鈴鐺"], ["tassel", "流蘇"], ["tag", "吊牌"], ["moon", "月亮"], ["leaf", "葉子"]];
  const line = (x) => `<button class="pt-line text-start ${x === cur ? "on" : ""}" data-lib="${x.id}">${color ? `<span class="pt-dot" style="background:${x.hex}"></span>` : `<span class="pt-bd-ic">${B.partIcon(x)}</span>`}<div class="flex-grow-1"><div class="ds-line-t">${esc(x.name)}</div><div class="small text-muted">${color ? "" : `${x.mm} mm・`}${x.price ? `+${x.price} 元` : "不加價"}</div></div>${x.active ? "" : tag("secondary", "停用")}</button>`;
  const left = `<div class="kama-chips mb-2">${[["colors", "顏色"], ["parts", "配件"]].map(([k, t]) => `<button class="ds-chip-link ${kind === k ? "on" : ""}" data-libkind="${k}" aria-pressed="${kind === k}">${t}（${S.lib[k].length}）</button>`).join("")}</div>${color ? `<div class="vstack gap-1">${L.map(line).join("")}</div>` : [...new Set(L.map((x) => x.category))].map((c) => { const l = L.filter((x) => x.category === c); return `<details ${(cur?.category || S.libCat || l[0].category) === c ? "open" : ""}><summary class="fw-semibold py-1">${esc(c)}（${l.length}）</summary><div class="vstack gap-1 mb-2">${l.map(line).join("")}</div></details>`; }).join("")}`;
  const use = cur ? libUse(kind, cur.id) : [];
  const right = `<div class="pt-panel"><h2 class="ds-h2">${cur ? esc(cur.name) : color ? "新增顏色" : "新增配件"}</h2>${cur ? `<p class="ds-sub mb-3">${use.length ? `使用中的商品：${use.map((p) => esc(p.name)).join("、")}。修改後，以上商品將一併更新。` : "目前沒有商品使用。"}</p>` : ""}
    <div class="row g-2"><div class="col-md-6"><label class="form-label" for="lb-name">名稱</label><input class="form-control" id="lb-name" maxlength="16" value="${esc(f.name)}"></div>
    ${color ? `<div class="col-6 col-md-3"><label class="form-label" for="lb-hex">顏色</label><input type="color" class="form-control form-control-color w-100" id="lb-hex" value="${f.hex}"></div>` : `<div class="col-md-6"><label class="form-label" for="lb-cat">分類</label><input class="form-control" id="lb-cat" list="lb-cats" value="${esc(f.category)}"><datalist id="lb-cats">${[...new Set(S.lib.parts.map((x) => x.category))].map((c) => `<option value="${esc(c)}">`).join("")}</datalist></div><div class="col-6 col-md-3"><label class="form-label" for="lb-mm">實際大小（mm）</label><input class="form-control" type="number" min="2" max="500" id="lb-mm" value="${f.mm}"></div>`}
    <div class="col-6 col-md-3"><label class="form-label" for="lb-price">加價（元）</label><input class="form-control" type="number" min="0" id="lb-price" value="${f.price}"></div></div>
    ${color ? "" : `<div class="form-label mt-3">圖片</div>${f.img || S.libImg ? `<div class="pt-bd-thumb mb-2"><img src="${files.get((S.libImg || f.img).id)}" alt=""></div>` : ""}<label class="btn btn-outline-primary">上傳配件圖片<input type="file" hidden id="lb-img" accept="image/png,image/webp,image/jpeg"></label><div class="form-text">建議使用背景透明的圖片。未上傳時，使用下列內建圖形。</div>${f.img || S.libImg || f.glyph ? "" : `<div class="row g-2 mt-1"><div class="col-6"><label class="form-label" for="lb-shape">內建圖形</label><select class="form-select" id="lb-shape">${(SHAPES_K.some(([k]) => k === f.shape) ? SHAPES_K : [[f.shape, "原有圖形"], ...SHAPES_K]).map(([k, t]) => `<option value="${k}" ${k === f.shape ? "selected" : ""}>${t}</option>`).join("")}</select></div><div class="col-6 col-md-3"><label class="form-label" for="lb-color">顏色</label><input type="color" class="form-control form-control-color w-100" id="lb-color" value="${f.color || "#cccccc"}"></div></div>`}`}
    <label class="form-check mt-3"><input type="checkbox" class="form-check-input" id="lb-active" ${f.active ? "checked" : ""}> 開放選擇</label>
    <div class="ds-savebar mt-3"><button class="btn btn-primary" data-libsave="1">${cur ? "儲存" : color ? "新增顏色" : "新增配件"}</button>${cur ? ` <button class="btn btn-outline-primary" data-libnew="1">${color ? "新增顏色" : "新增配件"}</button>` : ""}</div></div>`;
  show(frame("admin", "admin-products", "🔒 管理員 › 產品 › 材料庫", head("產品", "顏色與配件建立一次，所有以積木組成的商品皆可選用。") + prodTabs("admin-lib") + split(left, right)));
};
document.addEventListener("click", (e) => {
  const d = e.target.closest("[data-lib],[data-libkind],[data-libsave],[data-libnew]")?.dataset;
  if (!d) return;
  if (d.libkind) Object.assign(S, { libKind: d.libkind, libCur: null, libImg: null });
  if (d.lib) Object.assign(S, { libCur: d.lib, libImg: null });
  if (d.libnew) Object.assign(S, { libCur: null, libImg: null });
  if (d.libsave) {
    const kind = S.libKind || "colors", name = $("#lb-name").value.trim(); if (!name) return toast("請填寫名稱。");
    let x = S.lib[kind].find((q) => q.id === S.libCur);
    if (!x) { x = { id: nid(kind === "colors" ? "lc" : "lp"), shape: "round", color: "#cccccc" }; S.lib[kind].push(x); }
    Object.assign(x, { name, price: Math.max(0, Math.round(Number($("#lb-price").value) || 0)), active: $("#lb-active").checked }, kind === "colors" ? { hex: $("#lb-hex").value } : { category: $("#lb-cat").value.trim() || "其他", mm: Math.min(500, Math.max(2, Number($("#lb-mm").value) || 10)), ...(S.libImg ? { img: S.libImg } : {}), ...($("#lb-shape") ? { shape: $("#lb-shape").value, color: $("#lb-color").value } : {}) });
    Object.assign(S, { libCur: x.id, libImg: null, libCat: x.category || S.libCat }); toast("已儲存；使用此材料的商品已同步更新。");
  }
  const y = scrollY; R["admin-lib"](); window.scrollTo(0, y);
});
document.addEventListener("change", async (e) => {
  if (e.target.id === "lb-img" && e.target.files[0]) { const keep = { n: $("#lb-name").value, c: $("#lb-cat").value, m: $("#lb-mm").value, p: $("#lb-price").value }; try { S.libImg = await putImage(e.target.files[0], 600); } catch (err) { return toast(err.message); } R["admin-lib"](); $("#lb-name").value = keep.n; $("#lb-cat").value = keep.c; $("#lb-mm").value = keep.m; $("#lb-price").value = keep.p; }
  if (e.target.id === "np-file" && e.target.files[0]) { try { openBuilder(unpackProduct(JSON.parse(await e.target.files[0].text()))); toast("已匯入商品（下架中）。"); } catch (err) { toast(err instanceof SyntaxError ? "此檔案並非商品檔。" : err.message); } }
});
// 只用這個產生器做出來的示範商品（prototype/samples/*.json，由匯出功能產生）
for (const j of /*__CUSTOM__*/ []) { const p = unpackProduct(j); p.slug = p.id; p.active = !B.problems(p.cfg).length; S.products.push(p); }
