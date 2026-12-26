/* 商品產生器：後台自己組出新商品（積木的畫法與規則在 blocks.js）。原型與正式後台共用；存檔、上傳由呼叫端提供。
   E＝{ S, files.get(id) 圖片網址, save(blob) 存圖回傳代號, draw() 重畫, isOpen() 目前是否在產生器, drawLib(), changed(p) 設定已改, libChanged(kind, item) 材料已改,
        uses(kind, id) 使用此材料的商品名稱, product(id), nid, toast, ask, tag, tryIt(p), fonts, libHref, server } */
window.DSBuilderInit = (E) => {
"use strict";
const { S, files, product, nid, toast, ask, tag, fonts: FONTS } = E;
const $ = (s, r = document) => r.querySelector(s), K = window.DSKinds, { esc } = K;
const loadImg = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const K_clone = (x) => JSON.parse(JSON.stringify(x));
const B = window.DSBlocks, U = window.DSUi;
/** cfg.lib 指向同一份材料庫；不列入複製與匯出 */
const attachLib = (p) => { Object.defineProperty(p.cfg, "lib", { value: S.lib, enumerable: false, configurable: true }); return p; };
const r1 = (n) => Math.round(n * 10) / 10;
const customOf = () => product(S.adminProduct);
/** 正在編輯的視角（正面、背面、配件……）。每個視角都有自己的 img、widthMm、heightMm、blocks，寫法和整個商品的 cfg 相同 */
const cv = () => { const l = B.viewsOf(customOf().cfg); return l.find((v) => v.vid && v.vid === S.bdView) || l[0]; };
const bdBlock = () => cv().blocks.find((b) => b.id === S.bdSel);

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
  if (!out) throw new Error("圖片處理失敗，請改用其他圖片。");
  return { id: await E.save(out), w: c.width, h: c.height, gain: Math.round((255 / hi) * 100) / 100 };
}

/** 底圖背景單純（例如白底商品照）時，自動找出商品本身：從四邊往內，把和背景相近且相連的部分去掉。
    背景不單純、已是透明底，或分不出來時回傳 null */
async function autoSubject(src) {
  const im = await loadImg(src);
  if (!im) return null;
  const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), W = Math.round(im.naturalWidth * k), H = Math.round(im.naturalHeight * k);
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(im, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H), d = px.data, at = (x, y) => (y * W + x) * 4;
  const spots = [[2, 2], [W - 3, 2], [2, H - 3], [W - 3, H - 3], [W >> 1, 2]].map(([x, y]) => at(x, y));
  if (spots.some((i) => d[i + 3] < 250)) return null;
  const bg = [0, 1, 2].map((q) => spots.map((i) => d[i + q]).sort((a, b) => a - b)[2]), near = (i, t) => Math.max(...[0, 1, 2].map((q) => Math.abs(d[i + q] - bg[q]))) <= t;
  if (spots.filter((i) => near(i, 16)).length < 4) return null;
  const out = new Uint8Array(W * H), todo = [];
  const visit = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const n = y * W + x; if (!out[n] && near(n * 4, 26)) { out[n] = 1; todo.push(n); } };
  for (let x = 0; x < W; x++) { visit(x, 0); visit(x, H - 1); }
  for (let y = 0; y < H; y++) { visit(0, y); visit(W - 1, y); }
  while (todo.length) { const n = todo.pop(), x = n % W, y = (n - x) / W; visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1); }
  const gone = out.reduce((a, b) => a + b, 0) / out.length;
  if (gone < 0.03 || gone > 0.9) return null;
  for (let n = 0; n < out.length; n++) if (out[n]) d[n * 4 + 3] = 0;
  g.putImageData(px, 0, 0);
  return new Promise((ok) => c.toBlob(ok, "image/webp", 0.92));
}
async function tintSubject(c, b) {
  const blob = c.img && (await autoSubject(files.get(c.img.id)));
  if (!blob) return false;
  b.img = await putImage(blob, 1400); b.fromBase = true; b.pts = null; b.box = { x: 0, y: 0, w: c.widthMm, h: c.heightMm };
  return true;
}

// ───────── 畫面 ─────────
const BD_TABS = [["blocks", "積木設定"], ["basic", "基本資料與上架"], ["share", "匯出"]];
const chk = (key, on, label, val = "1") => `<label class="pt-chip-in"><input type="checkbox" data-bk="${key}" value="${esc(val)}" ${on ? "checked" : ""}><span>${label}</span></label>`;
const num = (key, label, v, more = "") => `<div class="col-6 col-sm-3"><label class="form-label fs-6 fw-medium" for="bk-${key}">${label}</label><input class="form-control" type="number" id="bk-${key}" data-bk="${key}" value="${v}" ${more}></div>`;
const upl = (key, text, cls = "btn-outline-primary", multi = false) => `<label class="btn btn-sm ${cls}">${text}<input type="file" hidden accept="image/png,image/webp,image/jpeg${key === "base" ? ",image/svg+xml,.svg,.ai,.pdf" : ""}" data-bkfile="${key}" ${multi ? "multiple" : ""}></label>`;
/** 由 SVG 帶入的部位，位置必須和原稿一致，不能拖曳 */
const fixedPos = (b) => !!b.src && ["color", "layer"].includes(b.type);
/** 每一種積木一個顏色：清單標題的底色和圖上的框線相同。色碼取自共用類別色盤的「標籤字」與「標籤淡底」（配白字對比 5 以上） */
const TONES = { part: ["#3866aa", "#e8f1fe"], color: ["#3866aa", "#e8f1fe"], swap: ["#826103", "#f9efda"], art: ["#7955a0", "#f4ecff"], place: ["#1b7272", "#daf7f6"], engrave: ["#9a4873", "#ffe9f3"], option: ["#965521", "#ffece0"] };
/** 部位的顏色和視角標籤相同：視角藍、配件深灰 */
const viewTone = () => (cv().vkind === "part" ? ["#44403c", "#f1efec"] : TONES.part);
const toneOf = (b) => (inGroup(b) ? viewTone() : TONES[b.type]);
const bdOver = (c, solo) => {
  const pen = c.widthMm / 160, me = solo && bdBlock(), ref = me?.box && !fixedPos(me) ? refOf(me).ref.box : null;
  // 編輯視窗：標出對齊基準的範圍與中線
  const guide = ref ? `<g fill="none" stroke="#1c1917" stroke-width="${pen * 0.5}" pointer-events="none"><rect x="${ref.x}" y="${ref.y}" width="${ref.w}" height="${ref.h}"/><path d="M${ref.x + ref.w / 2} ${ref.y}v${ref.h}M${ref.x} ${ref.y + ref.h / 2}h${ref.w}" stroke-dasharray="${pen * 1.5} ${pen * 1.5}" stroke-opacity=".5"/></g>` : "";
  // 大的、固定的墊在底下，小的範圍才點得到
  const area = (b) => (b.type === "layer" ? 1e9 : 0) + b.box.w * b.box.h;
  return guide + c.blocks.filter((b) => b.box && !(b.type === "layer" && inGroup(b))).sort((a, b) => (solo ? (a.id === S.bdSel) - (b.id === S.bdSel) : 0) || area(b) - area(a)).map((b) => { const { x, y, w, h } = b.box, on = b.id === S.bdSel, tone = toneOf(b)[0]; return `<g data-bbox="${b.id}" style="${solo && !on ? "pointer-events:none;opacity:.35" : fixedPos(b) ? "" : "cursor:move"}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tone}" fill-opacity="${on ? 0.12 : 0}" stroke="${tone}" stroke-width="${pen * (on ? 1.6 : 0.7)}" ${on ? "" : `stroke-dasharray="${pen * 2} ${pen * 2}"`}/>${on && !fixedPos(b) ? `<circle data-bsize="1" cx="${x + w}" cy="${y + h}" r="${pen * 3.4}" fill="${tone}" stroke="#fff" stroke-width="${pen}" style="cursor:nwse-resize"/>` : ""}</g>${on && b.snap ? b.snap.map((s, i) => `<g data-bsnap="${i}" style="cursor:pointer"><circle cx="${s.x}" cy="${s.y}" r="${pen * 4}" fill="${tone}" stroke="#fff" stroke-width="${pen}"/><text x="${s.x}" y="${s.y}" fill="#fff" font-size="${pen * 5}" text-anchor="middle" dominant-baseline="central">${i + 1}</text></g>`).join("") : ""}`; }).join("");
};
/** 固定在上方的高度：電腦只有頁首；手機的預覽圖也固定，積木分類接在它下面 */
/** 手機上積木設定開在彈出視窗裡：捲動的是視窗，不是整頁 */
const sheet = () => { const el = $(".ds-split-open > .ds-split-main"); return el && getComputedStyle(el).position === "fixed" ? el : null; };
/** 積木清單在手機上是彈出視窗，自己捲動 */
const listBox = () => { const el = $("#bd-blocks"); return el && getComputedStyle(el).position === "fixed" ? el : null; };
const stick = () => {
  const box = $(".pt-bd"), left = $(".pt-bd-left"), pal = $(".pt-bd-new");
  if (!pal) return;
  const bar = sheet() ? sheet().querySelector(".ds-sheet-h").offsetHeight : [...document.querySelectorAll("header, .kama-topbar, .pt-top")].reduce((n, x) => { const c = getComputedStyle(x); return ["sticky", "fixed"].includes(c.position) && x.offsetHeight < 160 ? Math.max(n, x.offsetHeight) : n; }, 0);
  const one = left.offsetWidth > box.offsetWidth * 0.8, top = bar + (one ? left.offsetHeight : 0);
  box.style.setProperty("--bd-bar", `${bar}px`); box.style.setProperty("--bd-top", `${top}px`); box.style.setProperty("--bd-under", `${top + pal.offsetHeight + 8}px`);
};
addEventListener("resize", stick);
const stageSvg = (p, id, solo) => K.EXT.modes.custom.svg(cv(), p.sample || K.empty(p), { admin: true, tone: (b) => (solo && b.id !== S.bdSel ? "none" : toneOf(b)[0]), over: bdOver(cv(), solo), attrs: `class="ds-k-svg" ${id ? 'id="bd-svg"' : ""}` });
/** 圖上選取的框旁邊顯示「編輯」；點兩下只是快速鍵，不能是唯一的方法 */
function editTag(stage) {
  const b = bdBlock(), g = b?.box && !bdDrag?.moved && stage.querySelector(`[data-bbox="${CSS.escape(b.id)}"] rect`);
  if (!g) return;
  const t = Object.assign(document.createElement("button"), { type: "button", className: "pt-edit-tag", textContent: "編輯" });
  t.dataset.bdact = "editsel"; t.setAttribute("aria-label", `編輯「${b.name}」`); t.style.setProperty("--tone", toneOf(b)[0]);
  stage.append(t);
  const s = stage.getBoundingClientRect(), r = g.getBoundingClientRect(), up = r.top - s.top - t.offsetHeight - 6;
  t.style.left = `${Math.max(4, Math.min(s.width - t.offsetWidth - 4, r.left - s.left + r.width / 2 - t.offsetWidth / 2))}px`;
  t.style.top = `${up >= 0 ? up : r.top - s.top + 6}px`;
}
/** 編輯視窗開著時，操作的是視窗裡的圖；頁面上的圖同步更新 */
const bdPaint = () => { bindBlocks(); requestAnimationFrame(stick); const p = customOf(), el = $("#bd-stage"), up = dlgOpen() && $("#bd-dstage"); if (el) { el.innerHTML = stageSvg(p, !up); if (!up) editTag(el); } if (up) up.innerHTML = stageSvg(p, true, true); }; // 視窗裡只能動正在編輯的那一塊

// ───────── 編輯細項：彈出視窗 ─────────
let dlg = null;
const dlgOpen = () => !!dlg?.open;
const toastHome = document.getElementById("toast")?.parentElement;
function closeDlg() { S.bdEdit = false; if (dlg?.open) dlg.close(); }
/** 依目前選取的積木重畫視窗；沒有選取或不在積木設定就關閉。改動即時儲存，按「完成」只是關閉 */
function drawDlg() {
  const how = E.isOpen() && !S.svg ? S.bdEdit : false, b = how === true ? bdBlock() : null, p = customOf();
  if (!how || (how === true && !b) || !p.cfg.img) return closeDlg();
  const view = how === "view", add = how === "new", part = add ? S.newView.kind === "part" : cv().vkind === "part", key = b ? b.id : how;
  if (!dlg) {
    dlg = Object.assign(document.createElement("dialog"), { className: "pt-bd-dlg" });
    dlg.setAttribute("aria-labelledby", "bd-dlg-t");
    dlg.addEventListener("click", (e) => { if (e.target === dlg) closeDlg(); });
    dlg.addEventListener("close", () => {
      S.bdEdit = false;
      const t = document.getElementById("toast"); if (t && toastHome) toastHome.append(t);
      dlg.innerHTML = ""; // 清空，避免和頁面上的圖重複
      bdRefresh(() => $(`#bd-blocks [data-layer="${CSS.escape(S.bdSel || GROUP)}"] [data-ly="edit"]`)?.focus({ preventScroll: true }));
    });
    document.body.append(dlg);
  }
  const y = dlg.querySelector(".pt-bd-dform")?.scrollTop || 0, same = dlg.dataset.id === key, tone = b ? toneOf(b) : part ? ["#44403c"] : TONES.part, t = document.getElementById("toast");
  dlg.dataset.id = key; dlg.classList.toggle("pt-bd-small", add); dlg.style.setProperty("--tone", tone[0]);
  if (t) document.body.append(t); // 重畫前先移出，避免被清掉
  const icon = b ? BD_ICON[b.type] : U.vicon(add ? "add" : part ? "part" : "view"), title = b ? b.name : add ? "新增視角或配件" : groupName(p);
  const del = b ? ["ddel", "刪除積木"] : view && cv().vid ? ["dview", part ? "刪除配件" : "刪除視角"] : null;
  dlg.innerHTML = `<div class="pt-bd-dhead">${icon}<h2 id="bd-dlg-t" tabindex="-1">${esc(title)}</h2><button type="button" class="pt-bd-x" data-bdact="dclose">關閉</button></div>
    <div class="pt-bd-dbody">${add ? "" : `<div class="ds-k-stage pt-bd-dstage" id="bd-dstage"></div>`}<div class="pt-bd-dform" id="bd-form">${b ? blockForm(p, b) : add ? newViewForm() : viewForm(p)}</div></div>
    <div class="pt-bd-dfoot">${del ? `<button type="button" class="btn btn-outline-danger" data-bdact="${del[0]}">${del[1]}</button>` : ""}<span class="small text-muted">${add ? "上傳後即建立。" : "改動將自動儲存。"}</span><button type="button" class="btn ${add ? "btn-outline-secondary" : "btn-primary"}" data-bdact="dclose">${add ? "取消" : "完成"}</button></div>`;
  if (!dlg.open) { dlg.showModal(); $("#bd-dlg-t").focus(); }
  if (t) dlg.append(t);
  if (same) dlg.querySelector(".pt-bd-dform").scrollTop = y;
}

/** 欄位旁的 ?：滑過、點選或用鍵盤移到時顯示說明 */
const tip = (t) => `<button type="button" class="pt-tip" data-tip="${esc(t)}" aria-label="說明：${esc(t)}">?</button>`;
let tipEl = null;
const showTip = (e) => {
  const b = e.target.closest?.("[data-tip]");
  if (!b) { if (tipEl) tipEl.hidden = true; return; }
  tipEl ||= Object.assign(document.createElement("div"), { className: "pt-tipbox" });
  (b.closest("dialog") || document.body).append(tipEl); tipEl.textContent = b.dataset.tip; tipEl.hidden = false;
  const q = b.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, q.left + q.width / 2 - w / 2))}px`; tipEl.style.top = `${q.top - h - 8 > 8 ? q.top - h - 8 : q.bottom + 8}px`;
};
for (const k of ["mouseover", "focusin", "click"]) document.addEventListener(k, showTip);
/** 對齊的基準：店家指定的部位；沒有指定時，取積木中心所在的部位，都不在就用整件商品 */
function refOf(b) {
  const c = cv(), whole = { id: "", name: "整件商品", box: B.artBox(c) }, l = c.blocks.filter((x) => x.type === "color" && x.src && x.box && x !== b).map((x) => ({ id: x.id, name: x.name, box: x.box }));
  const list = [whole, ...l.map((x) => ({ ...x, name: l.filter((y) => y.name === x.name).length > 1 ? `${x.name}（${x.box.x + x.box.w / 2 < whole.box.x + whole.box.w / 2 ? "圖左" : "圖右"}）` : x.name }))], set = S.bdRef?.id === b.id && list.find((x) => x.id === S.bdRef.ref);
  const x = b.box.x + b.box.w / 2, y = b.box.y + b.box.h / 2, hit = list.slice(1).filter(({ box: q }) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h).sort((m, n) => m.box.w * m.box.h - n.box.w * n.box.h)[0];
  return { list, ref: set || hit || whole };
}
const gaps = (b, q) => [["左", b.box.x - q.x], ["右", q.x + q.w - b.box.x - b.box.w], ["上", b.box.y - q.y], ["下", q.y + q.h - b.box.y - b.box.h]].map(([t, v]) => (v < -0.5 ? `超出${t}緣 ${r1(-v)}` : `距${t} ${r1(Math.max(0, v))}`)).join("、");
const posLine = (b) => { const { ref } = refOf(b); return `在「${esc(ref.name)}」的範圍內：${gaps(b, ref.box)} mm`; };
function posForm(b) {
  const { list, ref } = refOf(b);
  return `<div class="row g-2 mb-2">${num("w", "寬（mm）", r1(b.box.w), 'step="any" min="2"')}${num("h", "高（mm）", r1(b.box.h), 'step="any" min="2"')}<div class="col-sm-6"><label class="form-label fs-6 fw-medium" for="bk-ref">對齊基準</label>${tip("以選取的部位為準來對齊與量距離。")}<select class="form-select" id="bk-ref" data-bk="ref">${list.map((x) => `<option value="${esc(x.id)}" ${x.id === ref.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div></div>
    <div class="pt-align">${[["l", "靠左"], ["cx", "水平置中"], ["r", "靠右"], ["t", "靠上"], ["cy", "垂直置中"], ["b", "靠下"]].map(([k, t]) => `<button type="button" class="btn btn-sm btn-outline-secondary" data-bdact="al:${k}">${ALIGN_IC[k]}${t}</button>`).join("")}</div>
    ${b.type === "swap" ? `<div class="pt-chips mt-2">${chk("ratio", !b.stretch, "鎖定圖片比例")}</div>` : ""}<p class="form-text mb-3" id="bd-gaps">${posLine(b)}</p>`;
}
const ALIGN_IC = Object.fromEntries(Object.entries({ l: "M4 3v18M8 7h12v4H8zM8 14h7v4H8z", cx: "M12 3v3M12 11v3M12 18v3M5 6h14v5H5zM8 14h8v4H8z", r: "M20 3v18M4 7h12v4H4zM9 14h7v4H9z", t: "M3 4h18M7 8h4v12H7zM14 8h4v7h-4z", cy: "M3 12h3M11 12h3M18 12h3M6 5h5v14H6zM14 8h4v8h-4z", b: "M3 20h18M7 4h4v12H7zM14 9h4v7h-4z" }).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`]));
/** 移動積木；不超出底圖，固定位置跟著移動 */
function moveTo(b, x, y) {
  const c = cv(), nx = r1(Math.min(c.widthMm - b.box.w, Math.max(0, x))), ny = r1(Math.min(c.heightMm - b.box.h, Math.max(0, y))), dx = nx - b.box.x, dy = ny - b.box.y;
  if (b.snap) b.snap = b.snap.map((s) => ({ x: r1(s.x + dx), y: r1(s.y + dy) }));
  b.box.x = nx; b.box.y = ny;
}
function blockForm(p, b) {
  const L = S.lib, cfg = cv(), onOff = (list, key, item) => `<div class="pt-chips">${list.map(item).join("")}</div>`;
  const colorPick = () => `<div class="form-label fs-6 fw-medium mt-3">可選顏色（已選 ${b.colors.length}）</div><div class="pt-chips">${L.colors.filter((c) => c.active || b.colors.includes(c.id)).map((c) => chk("colors", b.colors.includes(c.id), `<span class="pt-dot me-1" style="background:${c.hex}"></span>${esc(c.name)}${c.price ? `（+${c.price}）` : ""}`, c.id)).join("")}</div><div class="form-text">顏色的名稱與加價於<a href="${E.libHref}">材料庫</a>統一管理。</div>`;
  const pos = fixedPos(b) ? `<p class="form-text">位置與尺寸依原稿（${r1(b.box.w)} × ${r1(b.box.h)} mm）；如須調整，請修改原稿後重新上傳，設定會保留。</p>` : b.box ? posForm(b) : "";
  // 一起換色：兩隻袖子只讓買家選一次；隨時可改回單獨選色
  const mates = cfg.blocks.filter((x) => x.type === "color" && x !== b && !x.with);
  const auto = !b.with && !b.solo && B.leadOf(cfg, b), twin = B.leadOf(cfg, { ...b, with: undefined, solo: undefined }) || (b.solo && B.viewsOf(cfg).flatMap((v) => (v === cfg ? [] : v.blocks)).find((x) => x.type === "color" && x.name === b.name));
  const follow = () => mates.length || auto || twin ? `<label class="form-label fs-6 fw-medium" for="bk-with">換色方式</label>${tip("一起換色時，買家只選一次，加價也只計一次。")}<select class="form-select" id="bk-with" data-bk="with">${twin || auto ? `<option value="auto" ${b.with || b.solo ? "" : "selected"}>和其他視角的「${esc(b.name)}」一起換色</option>` : ""}<option value="" ${!b.with && (b.solo || !auto) ? "selected" : ""}>單獨選色</option>${mates.map((x) => `<option value="${esc(x.id)}" ${b.with === x.id ? "selected" : ""}>和「${esc(x.name)}」一起換色</option>`).join("")}</select>` : "";
  const rows = (img) => `<div class="vstack gap-2 mt-2">${b.opts.map((x, i) => `<div class="pt-bd-opt">${img ? `<div class="pt-bd-thumb">${x.img ? `<img src="${files.get(x.img.id)}" alt="">` : "無圖"}</div>` : ""}<input class="form-control" data-bk="opt:${i}:name" value="${esc(x.name)}" aria-label="選項名稱"><div class="input-group"><span class="input-group-text">加價</span><input class="form-control" type="number" min="0" data-bk="opt:${i}:price" value="${x.price}" aria-label="${esc(x.name)}加價"></div><div class="d-flex gap-1">${img ? upl(`optimg:${i}`, "換圖") : ""}<button class="btn btn-sm btn-outline-danger" data-bdact="optdel:${i}">刪除</button></div></div>`).join("") || `<div class="small text-muted">尚無選項。</div>`}</div>`;
  const parts = {
    layer: () => "",
    color: () => b.src ? follow() + (B.leadOf(cfg, b) ? "" : colorPick()) : `<div class="form-label fs-6 fw-medium">變色範圍</div><div class="pt-chips"><label class="pt-chip-in"><input type="radio" name="bd-where" data-bk="whole" value="1" ${b.img ? "" : "checked"}><span>整張底圖</span></label></div>
      <div class="d-flex flex-wrap gap-2 mt-2"><button class="btn btn-sm ${b.img ? "btn-outline-primary" : "btn-primary"}" data-bdact="auto">僅商品變色</button><button class="btn btn-sm btn-outline-primary" data-bdact="region">${b.pts ? "調整圈選範圍" : "圈選部位"}</button><button class="btn btn-sm btn-outline-primary" data-bdact="cut">手動去除背景</button>${upl("part", b.img ? "更換部位圖" : "上傳部位圖")}</div>
      <div class="form-text">${b.img ? "目前僅此部位變色。" : "目前整張底圖變色。"}「僅商品變色」：自動排除單純的背景；「圈選部位」：沿著邊緣點選，圈出要變色的範圍。淺色、灰階的部位效果最佳。</div>${colorPick()}`,
    swap: () => `<div class="form-label fs-6 fw-medium">選項與圖片</div>${rows(true)}<div class="mt-2">${upl("opts", "新增選項（可一次選擇多張圖片）", "btn-outline-primary", true)}</div><div class="form-text">建議使用背景透明、大小一致的圖片；選項名稱預設為檔名。</div>`,
    option: () => `<div class="form-label fs-6 fw-medium">選項</div>${rows(false)}<button class="btn btn-sm btn-outline-primary mt-2" data-bdact="optadd">新增選項</button>`,
    engrave: () => {
      const on = B.craftsOf(b), tint = !b.crafts || on.some((c) => c.color), row = ([id, c]) => { const x = on.find((q) => q.id === id); return `<div class="pt-craft">${chk("crafts", !!x, `<span>${c.name}<small>${c.desc}</small></span>`, id)}${x ? `<div class="input-group"><span class="input-group-text">加價</span><input class="form-control" type="number" min="0" data-bk="craftp:${id}" value="${x.price}" aria-label="${c.name}加價"><span class="input-group-text">元</span></div>` : ""}</div>`; }, all = Object.entries(B.CRAFTS);
      return [
        ["main", "基本", `<div class="row g-2">${num("max", "字數上限", b.max, 'min="1" max="40"')}${num("price", "基本加價（元）", b.price, 'min="0"')}<div class="col-sm-6"><label class="form-label fs-6 fw-medium" for="bk-ph">提示文字</label><input class="form-control" id="bk-ph" data-bk="ph" value="${esc(b.ph)}"></div></div><div class="pt-chips mt-3">${chk("required", b.required, "必填")}</div>`],
        ["craft", "加工方式", `<div class="form-label fs-6 fw-medium">有顏色${tip("買家可從「顏色」分頁開放的顏色中選擇。")}</div>${all.filter(([, c]) => c.color).map(row).join("")}
          <div class="form-label fs-6 fw-medium mt-3">沒有顏色${tip("雷射雕刻是在表面燒出刻痕，成品顏色由材質決定，所以不提供顏色選項。")}</div>${all.filter(([, c]) => !c.color).map(row).join("")}
          ${on.some((c) => !c.color) ? `<div class="form-label fs-6 fw-medium mt-3">刻痕顯示${tip("僅影響畫面預覽。淺色木頭、皮革選深色；深色金屬、杯瓶選淺色。")}</div><div class="pt-chips">${[["dark", "深色"], ["light", "淺色"]].map(([v, t]) => `<label class="pt-chip-in"><input type="radio" name="bd-mark" data-bk="mark" value="${v}" ${(b.mark || "dark") === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>` : ""}
          <div class="form-text">${on.length > 1 ? "勾選多種時，由買家選擇其中一種。" : on.length ? "僅勾選一種時，買家不需選擇。" : b.crafts ? "請至少勾選一種。" : "尚未設定，目前以一般文字呈現。"}</div>`],
        ["font", "字型", `<div class="pt-chips pt-chips-2">${FONTS.map((f) => chk("fonts", b.fonts.includes(f.id), `<span style='font-family:${f.css}'>${esc(f.name)}</span>`, f.id)).join("")}</div>`],
        ...(tint ? [["color", "顏色", colorPick()]] : []),
      ];
    },
    art: () => `<div class="form-label fs-6 fw-medium">買家可加入</div><div class="pt-chips">${chk("photo", b.photo, "照片")}${chk("stickers", b.stickers, "貼圖")}${b.words ? chk("words", true, "文字") : ""}</div>${b.words ? `<div class="form-text">文字已改為獨立的「文字」積木，可選刺繡、雷射雕刻等加工方式；取消勾選後，此區只放圖片。</div>` : ""}
      <div class="form-label fs-6 fw-medium mt-3">外形</div><div class="pt-chips">${[["rect", "方形"], ["rounded", "圓角"], ["circle", "圓形"]].map(([v, t]) => `<label class="pt-chip-in"><input type="radio" name="bd-shape" data-bk="shape" value="${v}" ${b.shape === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
      <div class="row g-2 mt-1">${num("price", "加價（元）", b.price, 'min="0"')}${num("max", "項目上限", b.max, 'min="1" max="30"')}</div><div class="pt-chips mt-3">${chk("required", b.required, "必填")}</div>`,
    place: () => { const cs = [...new Set(L.parts.map((x) => x.category))]; return [["main", "基本", `<div class="form-label fs-6 fw-medium">擺放方式</div><div class="pt-chips"><label class="pt-chip-in"><input type="radio" name="bd-snap" data-bk="snap" value="" ${b.snap ? "" : "checked"}><span>範圍內自由擺放</span></label><label class="pt-chip-in"><input type="radio" name="bd-snap" data-bk="snap" value="1" ${b.snap ? "checked" : ""}><span>固定位置</span></label></div>
      ${b.snap ? `<div class="form-text">點選圖上的範圍內即可新增位置，點選編號即可移除；目前 ${b.snap.length} 個。</div>` : ""}
      <div class="row g-2 mt-1">${num("max", "數量上限", b.max, 'min="1" max="60"')}</div><div class="pt-chips mt-2">${chk("required", b.required, "至少放 1 個")}${chk("photo", b.photo, "可上傳圖片製成配件")}</div>`], ["parts", `配件（${b.parts.length}）`, `<div class="form-label fs-6 fw-medium">可用配件（已選 ${b.parts.length}）</div>${cs.map((c) => { const l = L.parts.filter((x) => x.category === c && (x.active || b.parts.includes(x.id))), all = l.length && l.every((x) => b.parts.includes(x.id)); return `<details class="mb-2" ${S.bdCat === c ? "open" : ""} data-bdcat="${esc(c)}"><summary class="fw-semibold">${esc(c)}（${l.filter((x) => b.parts.includes(x.id)).length}／${l.length}）</summary><div class="my-2"><button class="btn btn-sm btn-outline-secondary" data-bdact="${all ? "partsoff" : "partson"}:${esc(c)}">${all ? "全部取消" : "全部選取"}</button></div><div class="pt-chips">${l.map((x) => chk("parts", b.parts.includes(x.id), `<span class="pt-bd-ic">${B.partIcon(x)}</span>${esc(x.name)}`, x.id)).join("")}</div></details>`; }).join("")}<div class="form-text">配件的圖片、尺寸與價格於<a href="#admin-lib">材料庫</a>統一管理。</div>`]]; },
  };
  // 設定較多的積木分頁顯示；名稱與位置放在第一頁
  const base = `<p class="ds-sub mb-2">${B.TYPES[b.type].desc}。</p><label class="form-label fs-6 fw-medium" for="bk-name">顯示名稱</label><input class="form-control mb-3" id="bk-name" data-bk="name" maxlength="12" value="${esc(b.name)}">${pos}`, body = parts[b.type]();
  if (!Array.isArray(body)) return base + body;
  const at = body.find(([k]) => k === S.bdTab) || body[0];
  return `<nav class="kama-subtabs pt-dtabs" aria-label="設定分頁">${body.map(([k, t]) => `<button type="button" class="kama-subtab ${k === at[0] ? "active" : ""}" data-bdact="dtab:${k}" ${k === at[0] ? 'aria-current="true"' : ""}>${t}</button>`).join("")}</nav>${at === body[0] ? base : ""}${at[2]}`;
}
const BD_ICON = Object.fromEntries(Object.entries({
  color: '<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11Z"/>', swap: '<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M8 4h11a2 2 0 0 1 2 2v10"/>',
  art: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="m4 18 5-5 4 4 3-3 5 4"/>', place: '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="9" r="3"/><circle cx="10" cy="17" r="3"/>',
  layer: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5"/>',
  engrave: '<path d="M5 19 12 4l7 15M8 13.500h8"/>', option: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
}).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`]));
/** 群組：由同一張原稿匯入的部位為一組，以產品名稱顯示（線條等固定圖層屬於群組本身，不另外列出）；
    其餘積木，相鄰的同一種為一組；只有一塊也成組，清單的操作才會一致。回傳外層由上而下的順序：[{ id, blocks }] */
const inGroup = (b) => !!b?.src, GROUP = "part-group";
function groupsOf(cfg) {
  const out = [], n = {};
  for (const b of cfg.blocks) {
    const last = out.at(-1);
    if (inGroup(b)) { const g = out.find((x) => x.id === GROUP); if (g) g.blocks.push(b); else out.push({ id: GROUP, blocks: [b] }); }
    else if (last && last.id !== GROUP && last.blocks[0].type === b.type) last.blocks.push(b);
    else out.push({ id: `group:${b.type}:${(n[b.type] = (n[b.type] || 0) + 1)}`, blocks: [b] });
  }
  // 底圖一定有一列，更換底圖與實際寬度都在這裡設定
  if (cfg.img && !out.some((g) => g.id === GROUP)) out.unshift({ id: GROUP, blocks: [] });
  return out;
}
const groupOf = (cfg, b) => (b && groupsOf(cfg).find((g) => g.id && g.blocks.includes(b))?.id) || "";
/** 展開中的群組：正在編輯的積木所在的那一組；都沒有編輯時依上次點選，預設展開部位群組 */
const groupOpen = () => (bdBlock() ? groupOf(cv(), bdBlock()) : S.bdGroup ?? GROUP);
/** 群組的名稱：只有一個視角時用產品名稱，多個視角加註是哪一面；配件用自己的名稱 */
const groupName = (p) => { const c = cv(); return c.vkind === "part" ? B.vname(c) : B.viewsOf(c).length > 1 ? `${p.name}・${B.vname(c)}` : p.name; };
/** 積木清單：和買家設計器的圖層同一套（點選就地展開設定、拖曳排序）；一次只展開一項 */
function blockList(p, cur, bad) {
  const c = cv(), at = B.viewsOf(c).length > 1 ? B.vname(c) : "", o = { pop: true, title: "積木", eye: false, edit: "編輯細項", note: "由上而下為買家的操作順序；排在下方的積木，畫面上疊在較上層。標題與圖上框線同色；選取後按 Delete 鍵可刪除。" };
  const row = (b, sub = false) => {
    const mark = `${at}「${b.name}」`, todo = bad.find((x) => x.startsWith(mark))?.slice(mark.length), t = B.TYPES[b.type].name, lead = B.leadOf(c, b), far = lead && !c.blocks.includes(lead);
    return { id: b.id, name: b.name, pic: BD_ICON[b.type], sub: [todo ? `待完成：${todo}` : lead ? `和${far ? B.vname(B.viewOf(c, lead)) : ""}「${lead.name}」一起換色` : b.name !== t && !sub && t, !inGroup(b) && b.box && `${r1(b.box.w)} × ${r1(b.box.h)} mm`].filter(Boolean).join("・"), edit: true };
  };
  const items = groupsOf(c).map((g) => {
    const list = g.blocks.filter((b) => b.type !== "layer"), own = g.id === GROUP, type = g.blocks[0]?.type, size = B.artBox(c);
    return { id: g.id, name: own ? groupName(p) : B.TYPES[type].name, pic: BD_ICON[own ? "layer" : type], sub: own ? (B.unsized(c) ? "待完成：商品寬度" : [list.length ? `${list.length} 個部位` : "底圖", `寬 ${r1(size.w)} mm`].join("・")) : `${list.length} 個${bad.some((x) => list.some((b) => x.startsWith(`${at}「${b.name}」`))) ? "・待完成" : ""}`, tone: own ? viewTone() : toneOf(g.blocks[0]), edit: own, fold: true, empty: !list.length, open: groupOpen() === g.id, del: own && !c.vid ? "移除底圖" : "", detail: !list.length ? "" : window.DSLayers.html([{ key: g.id, items: list.map((b) => row(b, !own)) }], cur?.id, "", { ...o, bare: true }) };
  });
  return items.length ? window.DSLayers.html([{ key: "blocks", items }], cur?.id, "", o) : `<p class="ds-sub mt-3 mb-0">尚無積木，請點選上方任一種加入。</p>`;
}
/** 刪除整個群組。部位群組：正面回到上傳底圖，自行加入的積木保留；其他視角則整個刪除 */
async function removeGroup(id) {
  const p = customOf(), c = cv(), l = groupsOf(c).find((g) => g.id === id)?.blocks, own = id === GROUP;
  if (!l) return;
  if (own && c.vid) return removeView();
  if (!own && l.length === 1) return removeBlock(l[0].id);
  const n = l.filter((b) => b.type !== "layer").length, name = own ? groupName(p) : B.TYPES[l[0].type].name;
  if (!(await ask(`確定要刪除群組「${name}」嗎？${own ? `底圖${n ? `與其中 ${n} 個部位` : ""}將一併刪除，須重新上傳；自行加入的積木會保留。` : `其中 ${n} 個積木將一併刪除。`}刪除後無法復原。`, "刪除群組", true))) return;
  c.blocks = c.blocks.filter((b) => !l.includes(b));
  for (const x of c.blocks) if (l.some((b) => b.id === x.with)) delete x.with;
  if (own) c.img = null;
  Object.assign(S, { bdSel: null, bdEdit: false, bdGroup: GROUP });
  settle(p, own); bdRefresh(seeStage);
}
/** 刪除視角或配件：連同裡面的積木一起刪除 */
async function removeView() {
  const p = customOf(), c = cv(), n = c.blocks.filter((b) => b.type !== "layer").length;
  if (!c.vid || !(await ask(`確定要刪除「${B.vname(c)}」嗎？其中 ${n} 個積木將一併刪除。刪除後無法復原。`, c.vkind === "part" ? "刪除配件" : "刪除視角", true))) return;
  dropView(c); settle(p, true); bdRefresh(seeStage);
}
function dropView(c) {
  const root = customOf().cfg;
  root.more = root.more.filter((v) => v !== c); if (!root.more.length) delete root.more;
  Object.assign(S, { bdView: null, bdSel: null, bdEdit: false, bdGroup: GROUP });
}

// ───────── 視角 ─────────
/** 視角標籤列：點選切換；最後一個用來新增 */
const viewTabs = (p, bad) => { const c = cv(), l = B.viewsOf(c), many = l.length > 1; return `<div class="ds-views pt-views" role="group" aria-label="切換視角">${l.map((v) => U.viewTag({ name: B.vname(v), part: v.vkind === "part", on: v === c, todo: many && (bad.some((t) => t.startsWith(B.vname(v))) || (v.auto && B.unsized(v))) }, `data-bdact="view:${esc(v.vid || "")}"`)).join("")}${l.length < 10 ? `<button type="button" class="ds-vtag ds-vtag-add" data-bdact="viewnew" aria-haspopup="dialog" aria-label="新增視角或配件" title="新增視角或配件">${U.vicon("add")}<span>新增</span></button>` : ""}</div>`; };
const FIRST_NAME = { view: "背面", part: "吊牌" };
/** 快速名稱：打過的自動記住（最多 20 個），可刪除；全站商品共用 */
let quick = E.names || { view: ["背面", "右側", "左側"], part: ["吊牌", "包裝", "提袋"] };
async function keepName(kind, name, remove = false) {
  if (!remove && quick[kind].includes(name)) return;
  try { quick = E.nameChanged ? await E.nameChanged(kind, name, remove) : { ...quick, [kind]: remove ? quick[kind].filter((x) => x !== name) : [...quick[kind], name].slice(-20) }; if (remove) toast(`已移除「${name}」；再次輸入即可加回。`); } catch (err) { toast(err.message); }
}
function newViewForm() {
  const n = S.newView, used = B.viewsOf(customOf().cfg).map(B.vname), names = quick[n.kind].filter((x) => !used.includes(x));
  const card = (k, t, d) => `<div class="col"><button type="button" class="pt-vkind ${n.kind === k ? "on" : ""} ${k === "part" ? "pt-vkind-part" : ""}" data-bdact="nkind:${k}" aria-pressed="${n.kind === k}">${U.vicon(k)}<b>${t}</b><small>${d}</small></button></div>`;
  return `<div class="form-label fs-6 fw-medium">類型</div><div class="row row-cols-2 g-2 mb-3">${card("view", "視角", "同一件商品的另一面。同名部位自動一起換色。")}${card("part", "配件", "另一個物件，例如吊牌、包裝。顏色單獨選擇。")}</div>
    <label class="form-label fs-6 fw-medium" for="nv-name">名稱</label><input class="form-control" id="nv-name" maxlength="10" value="${esc(n.name)}" placeholder="例如：${FIRST_NAME[n.kind]}">
    ${names.length ? `<div class="pt-names mt-2" role="group" aria-label="快速名稱">${names.map((x) => `<span class="pt-name ${n.name === x ? "on" : ""}"><button type="button" data-bdact="nname:${esc(x)}" aria-pressed="${n.name === x}">${esc(x)}</button><button type="button" class="pt-name-x" data-bdact="ndel:${esc(x)}" aria-label="移除快速名稱「${esc(x)}」" title="移除">×</button></span>`).join("")}</div><div class="form-text">輸入新名稱後會自動記住，下次可直接點選。</div>` : ""}
    ${n.kind === "part" ? `<div class="mt-3"></div>${saleForm(n)}` : ""}<div class="form-label fs-6 fw-medium mt-3">原稿</div>${upl("newview", "上傳原稿", "btn-primary btn-lg")}<div class="form-text">可使用 SVG、AI 或圖片。${n.kind === "view" ? "請用和正面相同的比例繪製，實際寬度即可自動換算。" : ""}圖層命名規則相同：名稱含「不動」為固定，其餘皆可變色。</div>`;
}
/** 配件的提供方式：買家自行加購，或每件商品都附。v 是現有的配件，或新增中的 S.newView */
const saleForm = (v) => `<div class="form-label fs-6 fw-medium">提供方式${tip("加購：買家勾選才製作、才加價。隨附：每件商品都有，費用請計入底價。")}</div><div class="pt-chips pt-chips-2 mb-3">${[["1", "買家自行加購"], ["0", "每件隨附"]].map(([k, t]) => `<label class="pt-chip-in"><input type="radio" name="bd-addon" data-bk="addon" value="${k}" ${(v.addon !== false) === (k === "1") ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
    ${v.addon === false ? "" : `<label class="form-label fs-6 fw-medium" for="bd-addprice">加購價</label><div class="input-group mb-3"><input class="form-control" type="number" id="bd-addprice" data-bk="addprice" min="0" step="1" value="${v.price || 0}"><span class="input-group-text">元</span></div>`}`;
/** 底圖那一列的「編輯細項」：名稱、實際寬度、更換底圖 */
function viewForm(p) {
  const c = cv(), a = B.artBox(c), src = c.blocks.some((b) => b.src), many = B.viewsOf(c).length > 1, main = B.viewsOf(c)[0], todo = B.unsized(c);
  return `${many ? `<label class="form-label fs-6 fw-medium" for="bd-vname">${c.vkind === "part" ? "配件名稱" : "視角名稱"}</label><input class="form-control mb-3" id="bd-vname" data-bk="vname" maxlength="10" value="${esc(B.vname(c))}">${c.vkind === "part" ? saleForm(c) : ""}` : ""}
    <label class="form-label fs-6 fw-medium" for="bd-w2">商品實際寬度</label>${tip(src ? "量商品最寬處，例如左袖口到右袖口；四周留白不計。" : "這張圖左右邊緣之間的實際尺寸。")}<div class="input-group"><input class="form-control" type="number" id="bd-w2" data-bk="width" min="5" max="3000" step="any" value="${todo ? "" : r1(a.w)}" placeholder="例如：850"><span class="input-group-text">mm</span></div>
    <div class="form-text">${src ? "請填寫商品最寬處的尺寸，例如左袖口到右袖口；四周留白不計。向量圖沒有固定大小，圖片區、文字與印刷檔皆依此換算。" : "請填寫這張圖左右邊緣之間的實際尺寸；圖片區、文字與印刷檔皆依此換算。"}${c.auto ? ` 目前依「${esc(B.vname(main))}」的比例自動換算；自行填寫後即改為獨立設定。` : ""}</div>
    ${todo ? "" : `<p class="mt-2 mb-0">高度 ${r1(a.h)} mm</p>`}
    <div class="form-label fs-6 fw-medium mt-3">原稿</div><div class="d-flex flex-wrap gap-2">${upl("base", "更換底圖")}${src ? "" : `<button type="button" class="btn btn-sm btn-outline-primary" data-bdact="parts">依線條分割部位</button>`}</div>
    <div class="form-text">更換後，同名圖層的設定與自行加入的積木皆會保留。${src ? "" : "「依線條分割部位」適用於線條封閉的線稿圖，將自動切出衣身、袖子等部位。"}</div>`;
}
/** 整個視角等比例放大或縮小 */
function scaleView(c, k) {
  c.widthMm = r1(c.widthMm * k); c.heightMm = r1(c.heightMm * k);
  for (const x of c.blocks) { if (x.box) for (const q in x.box) x.box[q] = r1(x.box[q] * k); if (x.snap) x.snap = x.snap.map((s) => ({ x: r1(s.x * k), y: r1(s.y * k) })); }
}
function setWidth(c, mm) {
  const k = Math.min(3000, Math.max(5, mm)) / B.artBox(c).w;
  scaleView(c, k); c.sized = true; delete c.auto;
  // 依正面比例換算的視角一起更新
  if (!c.vid) for (const v of c.more || []) if (v.auto) { scaleView(v, k); v.sized = true; }
}

/** 刪除一塊積木：一律先詢問 */
async function removeBlock(id) {
  const p = customOf(), l = cv().blocks, b = l.find((x) => x.id === id);
  if (!b || !(await ask(`確定要刪除積木「${b.name}」嗎？刪除後無法復原。`, "刪除積木", true))) return;
  const g = groupOf(cv(), b);
  l.splice(l.indexOf(b), 1);
  for (const x of l) if (x.with === id) delete x.with;
  if (S.bdSel === id) { S.bdSel = null; S.bdGroup = g; }
  settle(p); bdRefresh(seeStage);
}
/** 清單變短後，若圖被捲到畫面外，捲回看得到的位置 */
const seeStage = () => { const top = $("#bd-stage")?.getBoundingClientRect().top; if (top < 72) (sheet() || window).scrollBy(0, top - 96); };
// 快速鍵：選取積木後按 Delete（或 Backspace）刪除；正在輸入文字時不作用
document.addEventListener("keydown", (e) => {
  const el = document.activeElement;
  if (!["Delete", "Backspace"].includes(e.key) || e.repeat || e.isComposing || !E.isOpen() || !$("#bd-svg") || !bdBlock() || document.querySelector("dialog[open]")) return;
  if (el?.isContentEditable || (el?.matches?.("input, textarea, select") && !["checkbox", "radio"].includes(el.type))) return;
  e.preventDefault();
  removeBlock(bdBlock().id);
});
let bdBind = null;
const bindBlocks = () => {
  const el = $("#bd-blocks");
  if (!el || el._bound) return;
  el._bound = true; bdBind?.abort(); bdBind = new AbortController();
  const pick = (id) => { const at = () => el.querySelector(`[data-layer="${CSS.escape(id)}"]`)?.getBoundingClientRect().top, was = at(); const c = cv(), one = c.blocks.find((b) => b.id === id); if (!one) { S.bdGroup = groupOpen() === id ? "" : id; S.bdSel = null; } else { S.bdGroup = groupOf(c, one); S.bdSel = S.bdSel === id ? null : id; } bdRefresh(() => { const now = $("#bd-blocks")?.querySelector(`[data-layer="${CSS.escape(id)}"]`)?.getBoundingClientRect().top; if (now !== undefined && was !== undefined) (listBox() || sheet() || window).scrollBy(0, now - was); if (!S.bdSel) seeStage(); }); };
  window.DSLayers.bind(el, {
    select: pick, edit(id) { const g = id === GROUP; S.bdSel = g ? null : id; S.bdTab = ""; if (g) S.bdGroup = GROUP; S.bdEdit = g ? "view" : true; bdRefresh(); },
    remove: (id) => (cv().blocks.some((b) => b.id === id) ? removeBlock(id) : removeGroup(id)),
    order(k, ids) {
      const p = customOf(), c = cv(), l = c.blocks, of = (id) => l.find((b) => b.id === id);
      // 群組內：只交換先後，線條的上下位置不變；外層：整個群組一起移動
      if (k !== "blocks") { const next = ids.map(of); c.blocks = l.map((b) => (ids.includes(b.id) ? next.shift() : b)); }
      else { const gs = groupsOf(c); c.blocks = ids.flatMap((id) => gs.find((g) => g.id === id)?.blocks || [of(id)]); }
      settle(p); bdRefresh();
    },
  }, { signal: bdBind.signal });
};

// ───────── 分層 SVG：逐層選用途，匯入後自動成為積木 ─────────
const SVG_USE = [["color", "變色"], ["art", "圖片區"], ["engrave", "文字"], ["layer", "固定不動"]];
async function openSvg(p, file) {
  if (file.size > 30 * 1024 * 1024) throw new Error("檔案須為 30 MB 以內。");
  toast("讀取圖層中…");
  await listLayers(p, await window.DSSvg.open(file, E.pdfjs || "/vendor/pdfjs/4.10.38"));
}
async function listLayers(p, s) {
  const c = cv(), old = c.blocks.filter((b) => b.src), rows = [], ruled = !s.split && s.layers.length > 1 && s.layers.some((l) => window.DSSvg.FIXED.test(l.name));
  for (const l of s.layers) {
    const pic = await window.DSSvg.draw(s, [l.i]);
    if (!pic) continue;
    const was = old.find((b) => b.src.includes(l.key));
    rows.push({ ...l, name: (was && was.type !== "layer" ? was.name : /^\d+$/.test(l.name) ? `部位 ${l.name}` : l.name).slice(0, 12), use: was ? was.type : l.use || (old.length && !ruled ? "layer" : window.DSSvg.guess(l.name, pic, ruled)), pic: window.DSSvg.thumb(pic.canvas) });
  }
  if (!rows.length) throw new Error("此檔案沒有可用的內容。");
  S.svg = { pid: p.id, s, rows, ruled, again: old.length > 0, others: c.blocks.length - old.length, whole: window.DSSvg.thumb((await window.DSSvg.draw(s, s.layers.map((l) => l.i), false)).canvas, 900) };
  // 圖層已照命名規則分好：不必再逐項指定，直接完成
  if (ruled && rows.some((x) => x.use !== "layer")) await importSvg(p);
}
const svgBody = (v) => `<div class="pt-two pt-bd mt-3"><div class="pt-bd-left"><div class="pt-panel"><div class="pt-svg-stage"><div style="aspect-ratio:${v.s.w}/${v.s.h}"><img src="${v.whole}" alt="全圖">${v.rows.filter((x) => x.no).map((x) => `<span class="pt-svg-no" style="left:${x.at[0] * 100}%;top:${x.at[1] * 100}%">${x.no}</span>`).join("")}</div></div></div></div>
  <div class="pt-panel"><h2 class="fs-6 fw-bold mb-3">指定圖層用途（${v.rows.length}）</h2><p class="ds-sub">${v.s.split ? "此圖只有一個圖層，已沿著線條自動分成下列部位；編號對應左圖。" : "由上而下為最上層至最下層。"}${v.again ? "已沿用上次的設定；顏色與價格皆會保留。" : v.s.split ? "請為各部位命名，例如衣身、袖子、領子。" : "已依名稱與顏色預先選好，可自行更改。"}</p>${v.s.notes.map((n) => `<div class="kama-notice kama-notice-warn mb-2">${esc(n)}</div>`).join("")}
    <div class="vstack gap-2">${v.rows.map((x, i) => `<div class="pt-svg-row"><span class="pt-svg-pic">${x.no ? `<span class="pt-svg-no">${x.no}</span>` : `<img src="${x.pic}" alt="">`}</span><input class="form-control" data-svgn="${i}" maxlength="12" value="${esc(x.name)}" aria-label="「${esc(x.name)}」的名稱"><select class="form-select" data-svgu="${i}" aria-label="「${esc(x.name)}」的用途">${SVG_USE.map(([k, t]) => `<option value="${k}" ${x.use === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>`)[v.s.split ? "slice" : "reverse"]().join("")}</div>
    <p class="form-text">名稱相同的「變色」圖層會合併成一項，例如左袖與右袖都命名為「袖子」，買家只需選一次。「圖片區」與「文字」只取圖層的位置與大小，圖層內的圖案不會顯示。</p>
    ${v.others ? `<p class="form-text">自行加入的 ${v.others} 塊積木會保留。</p>` : ""}<div class="d-flex flex-wrap gap-2"><button class="btn btn-primary" data-bdact="svgok">匯入</button><button class="btn btn-outline-secondary" data-bdact="svgcancel">取消</button></div></div></div>`;
async function importSvg(p) {
  const v = S.svg, c = cv(), D = window.DSSvg, main = B.viewsOf(c)[0], vw = v.s.vw || 0;
  // 向量圖沒有固定大小：重傳時沿用原本的比例；新視角依正面的比例換算；其餘先用預設值，由店家填寫
  const like = c.img ? c : c.vid && c.vkind !== "part" ? main : null, fit = !!(like && like.vw && vw), auto = fit && like === main && c !== main;
  v.w = Math.min(3000, Math.max(5, fit ? r1((like.widthMm * vw) / like.vw) : c.widthMm));
  const H = r1((v.w * v.s.h) / v.s.w), first = v.rows.findIndex((x) => x.use !== "layer");
  if (first < 0) throw new Error("請至少將一個圖層設為「變色」、「圖片區」或「文字」。");
  // 最底下連續的固定圖層合成底圖；其餘依原本的上下順序成為積木
  // 以編號命名、彼此不重疊的部位，依編號由小到大排；有重疊就維持原稿的上下順序
  const no = (x) => (v.ruled && x.use === "color" && /^\d+$/.test(v.s.layers[x.i]?.name || "") ? Number(v.s.layers[x.i].name) : 0), at = v.rows.map((x, i) => (no(x) ? i : -1)).filter((i) => i >= 0);
  if (at.length > 1 && at.at(-1) - at[0] === at.length - 1) {
    const area = async (ids) => { const q = await D.draw(v.s, ids); return q ? q.fill * q.box.w * q.box.h : 0; }, l = at.map((i) => v.rows[i]);
    let sum = 0; for (const x of l) sum += await area([x.i]);
    if (await area(l.map((x) => x.i)) > sum * 0.985) l.sort((x, y) => no(x) - no(y)).forEach((x, k) => (v.rows[at[k]] = x));
  }
  const base = await D.draw(v.s, v.rows.slice(0, first).map((x) => x.i), false), img = await putImage(await D.blob(base.canvas), 1600);
  const next = { ...c, widthMm: v.w, heightMm: H }, groups = [];
  for (const x of v.rows.slice(first)) {
    const last = groups.at(-1), same = x.use === "color" ? groups.find((g) => g.use === "color" && g.name === x.name) : x.use === "layer" && last?.use === "layer" ? last : null;
    if (same) same.rows.push(x); else groups.push({ use: x.use, name: x.name, rows: [x] });
  }
  const old = c.blocks.filter((b) => b.src), blocks = [];
  for (const g of groups) {
    const pic = await D.draw(v.s, g.rows.map((x) => x.i), true, v.ruled && g.use === "color" ? 2 : 0), src = g.rows.map((x) => x.key), was = old.find((b) => b.type === g.use && b.src.some((k) => src.includes(k)) && !blocks.some((q) => q.id === b.id));
    const b = { ...B.newBlock(g.use, next, nid, S.lib), ...(was || (g.use === "art" ? { shape: g.rows[0].shape } : {})), name: (g.name.trim() || B.TYPES[g.use].name).slice(0, 12), src };
    b.box = { x: r1(pic.box.x * v.w), y: r1(pic.box.y * H), w: Math.max(1, r1(pic.box.w * v.w)), h: Math.max(1, r1(pic.box.h * H)) };
    if (g.use === "color" || g.use === "layer") { b.img = await putImage(await D.blob(g.use === "color" ? D.whiten(pic.canvas) : pic.canvas), 1600); b.fromBase = false; b.pts = null; }
    blocks.push(b);
  }
  const k = v.w / c.widthMm, mine = c.blocks.filter((b) => !b.src);
  if (c.img) for (const b of mine) { if (b.box) for (const q in b.box) b.box[q] = r1(b.box[q] * k); if (b.snap) b.snap = b.snap.map((s) => ({ x: r1(s.x * k), y: r1(s.y * k) })); }
  Object.assign(c, { img, widthMm: v.w, heightMm: H, blocks: [...blocks, ...mine], sized: fit ? !B.unsized(like) : c.img && c.sized !== undefined && !vw ? c.sized : false }, vw ? { vw } : {}, auto || c.auto ? { auto: true } : {});
  S.svg = null; S.bdSel = null; S.bdEdit = false; S.bdGroup = GROUP;
  settle(p, true);
  toast(`已匯入 ${blocks.filter((b) => b.type !== "layer").length} 塊積木。`);
}
document.addEventListener("input", (e) => {
  const d = e.target.dataset, v = S.svg;
  if (!v || !d) return;
  if (d.svgn) v.rows[d.svgn].name = e.target.value;
  else if (d.svgu) v.rows[d.svgu].use = e.target.value;
});

/** 待完成的事在哪裡：指到哪個視角、哪一塊積木；沒有積木的（例如商品寬度）就是該視角的底圖設定 */
function whereIs(cfg, t) {
  const vs = B.viewsOf(cfg), many = vs.length > 1;
  for (const v of vs) for (const b of v.blocks) if (t.startsWith(`${many ? B.vname(v) : ""}「${b.name}」`)) return { v, b };
  const v = /商品實際寬度/.test(t) && vs.find((x) => !many || t.startsWith(B.vname(x)));
  return v ? { v } : null;
}
function builderBody(p) {
  const c = p.cfg, seg = S.bdSeg || "blocks", bad = B.problems(c), hash = `#p-${p.id}`;
  const nav = `<nav class="kama-subtabs" aria-label="商品設定">${BD_TABS.map(([k, t]) => `<button type="button" class="kama-subtab ${seg === k ? "active" : ""}" data-bdseg="${k}" ${seg === k ? 'aria-current="page"' : ""}>${t}</button>`).join("")}</nav>`;
  const top = E.server ? "" : `<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><h2 class="fs-6 fw-bold mb-0">${esc(p.name)} ${tag(p.active ? "success" : "secondary", p.active ? "上架" : "下架")}</h2><button class="btn btn-primary" data-bdact="try">預覽買家畫面</button></div>${nav}`;
  const bar = `<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><span class="small text-muted" id="bd-status" role="status">${esc(S.bdStatus || "改動將自動儲存。")}</span><div class="d-flex flex-wrap gap-2"><button class="btn btn-sm btn-outline-secondary" data-bdact="export" ${c.img ? "" : "disabled"}>匯出商品檔</button><button class="btn btn-sm btn-primary" data-bdact="try">預覽買家畫面</button></div></div>`;
  const todo = bad.length ? `<div class="kama-notice kama-notice-warn pt-todo mt-2"><b>上架前尚須完成</b>${bad.map((t, i) => (whereIs(c, t) ? `<button type="button" data-bdact="fix:${i}">${esc(t)}<span aria-hidden="true">›</span></button>` : `<span>${esc(t)}</span>`)).join("")}</div>` : "";
  if (seg === "share") return `${top}<div class="pt-panel mt-3"><h2 class="fs-6 fw-bold mb-3">匯出商品檔</h2><p>商品檔包含底圖、積木設定與所用材料，可用於備份，或匯入其他網站。</p><button class="btn btn-primary" data-bdact="export" ${c.img ? "" : "disabled"}>匯出商品檔</button><p class="form-text mb-0">原型重新整理後，自行建立的商品即會消失；請先匯出，之後由「新增商品」匯入。</p></div>`;
  if (seg === "basic") return `${top}${todo}`;
  if (S.svg?.pid === p.id) return `${E.server ? "" : top}${svgBody(S.svg)}`;
  if (!c.img) return `${E.server ? bar : top}<div class="pt-panel mt-3"><h2 class="fs-6 fw-bold mb-3">第一步：上傳底圖</h2><p>可上傳商品照片；線稿、插畫類商品可直接上傳 AI 或 SVG 檔，並以圖層名稱決定用途：名稱含「不動」為固定，含「圖片」為圖片區，含「文字」為文字，其餘皆可變色；名稱相同的圖層會一起變色。只有一個圖層的線稿，會沿著線條自動分成各部位${E.server ? `（<a href="/sample-layers.svg" download>下載範例 SVG</a>）` : ""}。</p>${upl("base", "上傳底圖", "btn-primary btn-lg")}<p class="form-text mt-2 mb-0">上傳後，請填寫商品的實際寬度。照片邊緣請盡量貼齊商品。請使用自己拍攝或已取得授權的圖片。</p></div>`;
  const cur = bdBlock();
  return `${E.server ? bar : top}${todo}<div class="pt-two pt-bd mt-3 ${S.bdList ? "pt-bd-listed" : ""}"><div class="pt-bd-left"><div class="pt-panel">${viewTabs(p, bad)}<div class="ds-k-stage" id="bd-stage"></div>${cur || !c.blocks.length ? "" : `<p class="pt-bd-tip">點一下圖上的框，即可移動或編輯。</p>`}</div></div>
    <div class="pt-panel pt-bd-right"><div class="pt-bd-new" role="group" aria-label="加入積木"><div class="pt-bd-bar"><button type="button" class="btn btn-outline-primary" data-bdact="list" aria-expanded="${!!S.bdList}" aria-controls="bd-blocks">${S.bdList ? "收合清單" : `積木清單（${cv().blocks.filter((b) => b.type !== "layer").length}）`}</button>${cur ? `<button type="button" class="btn btn-primary" data-bdact="editsel">編輯「${esc(cur.name)}」</button>` : ""}</div>${Object.entries(B.TYPES).filter(([, t]) => !t.auto).map(([k, t]) => `<button class="pt-bd-add" data-bdact="add:${k}" title="${t.desc}">${BD_ICON[k]}<span>${t.name}</span></button>`).join("")}</div>
      <div id="bd-blocks">${blockList(p, cur, bad)}</div></div></div>`;
}
/** 重畫右側：捲動位置與輸入中的欄位不變；正在點按時等放開再畫，否則按鈕被換掉、第一下沒反應 */
let bdPress = false, bdWait = false, bdAfter = null;
document.addEventListener("mousedown", () => (bdPress = true), true);
addEventListener("mouseup", () => setTimeout(() => { bdPress = false; if (bdWait) bdDraw(); }), true);
const bdDraw = () => {
  bdWait = false;
  if (!E.isOpen()) return;
  const y = scrollY, el = document.activeElement, at = el?.id ? `#${CSS.escape(el.id)}` : el?.dataset?.bk ? `[data-bk="${el.dataset.bk}"]${["checkbox", "radio"].includes(el.type) ? `[value="${CSS.escape(el.value)}"]` : ""}` : "";
  const ly = $("#bd-blocks")?.scrollTop || 0;
  E.draw(); drawDlg(); bdPaint(); window.scrollTo(0, y); if (ly && $("#bd-blocks")) $("#bd-blocks").scrollTop = ly;
  if (at) $(at)?.focus({ preventScroll: true });
  bdAfter?.(); bdAfter = null;
};
const bdRefresh = (after) => { if (after) bdAfter = after; if (bdWait) return; bdWait = true; setTimeout(() => { if (bdWait && !bdPress) bdDraw(); }); };

// ───────── 操作 ─────────
const newBlock = (type, c) => B.newBlock(type, c, nid, S.lib);
const newCustom = (name) => attachLib({ id: nid("n"), name, mode: "custom", kind: "custom", cat: "custom", price: 300, summary: "可自行設計的客製商品", desc: "", active: false, vendors: S.vendors.map((v) => v.id), variants: [], cfg: { widthMm: 200, heightMm: 200, img: null, blocks: [] } });
/** 加入積木：同一種的排在一起，名稱加上編號，位置錯開，才不會和前一個完全重疊 */
function addBlock(c, n) {
  const same = c.blocks.filter((b) => b.type === n.type && !inGroup(b)), used = new Set(c.blocks.map((b) => b.name)), base = n.name;
  for (let k = same.length + 1; same.length && used.has(n.name); k++) n.name = `${base} ${k}`;
  if (n.box) for (let k = 0; k < 8 && same.some((b) => b.box && Math.abs(b.box.x - n.box.x) < 1 && Math.abs(b.box.y - n.box.y) < 1); k++) { n.box.x = r1(Math.min(c.widthMm - n.box.w, n.box.x + c.widthMm * 0.05)); n.box.y = r1(Math.min(c.heightMm - n.box.h, n.box.y + c.heightMm * 0.05)); }
  c.blocks.splice(same.length ? c.blocks.indexOf(same.at(-1)) + 1 : c.blocks.length, 0, n);
}
const openBuilder = (p) => { p.slug = p.id; S.products.push(p); Object.assign(S, { adminProduct: p.id, newProduct: false, bdSeg: "blocks", bdSel: null }); E.draw(); };
/** 每次改設定後檢查；底圖或尺寸改變時，原本的範例圖不再適用 */
const settle = (p, resized) => { if (p.active && B.problems(p.cfg).length) { p.active = false; toast("設定尚未完整，商品已改為下架。"); } if (resized) p.sample = null; E.changed?.(p); };

document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-bdact],[data-bdseg]");
  if (!t || t.disabled) return;
  const p = customOf(), c = cv();
  if (t.dataset.bdseg) { S.bdSeg = t.dataset.bdseg; return bdRefresh(); }
  const [a, v] = t.dataset.bdact.split(/:(.*)/s), b = bdBlock();
  if (a === "svgcancel") { S.svg = null; if (c.vid && !c.img) dropView(c); return bdRefresh(); }
  if (a === "svgok") { t.disabled = true; t.textContent = "匯入中…"; try { await importSvg(p); } catch (err) { toast(err.message); } return bdRefresh(); }
  if (a === "parts") {
    t.disabled = true; S.bdEdit = false;
    try { const s = window.DSSvg.fromImage(await loadImg(files.get(c.img.id))); if (!s) throw new Error("找不到可分割的部位。此功能適用於線條清楚且封閉的線稿圖。"); await listLayers(p, s); } catch (err) { toast(err.message); }
    return bdRefresh();
  }
  if (a === "dclose") return closeDlg();
  if (a === "al") {
    const q = refOf(b).ref, { x, y, w, h } = q.box, m = b.box;
    S.bdRef = { id: b.id, ref: q.id };
    moveTo(b, { l: x, cx: x + (w - m.w) / 2, r: x + w - m.w }[v] ?? m.x, { t: y, cy: y + (h - m.h) / 2, b: y + h - m.h }[v] ?? m.y);
  }
  if (a === "list") { S.bdList = !S.bdList; return bdRefresh(() => { const el = sheet(), st = $("#bd-stage"); if (S.bdList && el && st) el.scrollBy(0, st.getBoundingClientRect().top - el.getBoundingClientRect().top - el.querySelector(".ds-sheet-h").offsetHeight); }); }
  if (a === "editsel") { if (b) { S.bdTab = ""; S.bdEdit = true; } return bdRefresh(); }
  if (a === "fix") {
    const w = whereIs(p.cfg, B.problems(p.cfg)[v] || ""); if (!w) return bdRefresh();
    Object.assign(S, { bdView: w.v.vid || null, bdSel: w.b?.id || null, bdTab: "", bdEdit: w.b ? true : "view" });
    if (!w.b) S.bdGroup = GROUP;
    return bdRefresh();
  }
  if (a === "dtab") { S.bdTab = v; return bdRefresh(); }
  if (a === "ddel") return removeBlock(b.id);
  if (a === "dview") return removeView();
  if (a === "view") { Object.assign(S, { bdView: v, bdSel: null, bdGroup: GROUP }); return bdRefresh(); }
  if (a === "viewnew") { S.newView = { kind: "view", name: quick.view.find((x) => !B.viewsOf(c).some((q) => B.vname(q) === x)) || "" }; S.bdEdit = "new"; return bdRefresh(); }
  if (a === "nkind") { if (S.newView.kind !== v) S.newView = { kind: v, name: "" }; return bdRefresh(); }
  if (a === "nname") { S.newView.name = v; return bdRefresh(); }
  if (a === "ndel") { const { kind } = S.newView; return void keepName(kind, v, true).then(() => { if (S.newView?.kind === kind && S.newView.name === v) S.newView.name = ""; bdRefresh(); }); }
  if (a === "try") { if (!p.cfg.img) return toast("請先上傳底圖，才能預覽買家畫面。"); if (B.problems(p.cfg).length) toast("設定尚未完成，可預覽，但暫時無法上架與下單。"); return E.tryIt(p); }
  if (a === "export") return exportProduct(p);
  // 套用整張底圖的「變色」只能有一個：再按一次就打開原本那個，不重複加
  const whole = a === "add" && v === "color" && c.blocks.find((x) => x.type === "color" && !x.img);
  if (whole) { Object.assign(S, { bdSel: whole.id, bdEdit: true, bdTab: "" }); toast(`已有套用整張底圖的「${whole.name}」，為您開啟設定。`); return bdRefresh(); }
  if (a === "add") { const n = newBlock(v, c); if (v === "color" && !c.blocks.some((x) => x.type === "color")) try { await tintSubject(c, n); } catch { /* 找不出商品範圍時，維持整張底圖變色 */ } addBlock(c, n); S.bdSel = n.id; S.bdEdit = true; S.bdTab = ""; }
  if (a === "optadd") b.opts.push({ id: nid("o"), name: `選項${b.opts.length + 1}`, price: 0 });
  if (a === "optdel") b.opts.splice(Number(v), 1);
  if (a === "partson" || a === "partsoff") { S.bdCat = v; const ids = S.lib.parts.filter((x) => x.category === v && (x.active || a === "partsoff")).map((x) => x.id); b.parts = a === "partson" ? [...new Set([...b.parts, ...ids])] : b.parts.filter((x) => !ids.includes(x)); }
  if (a === "auto") { try { if (!(await tintSubject(c, b))) return toast("無法自動辨識商品範圍，請改用「圈選部位」或「手動去除背景」。"); } catch (err) { return toast(err.message); } }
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
    const list = [...el.files]; let key = el.dataset.bkfile; el.value = "";
    if (!list.length) return;
    let made = null; // 新增中的視角；失敗就移除
    try {
      if (key === "newview") {
        const n = S.newView, name = n.name.trim() || FIRST_NAME[n.kind], root = p.cfg;
        if (B.viewsOf(root).some((q) => B.vname(q) === name)) return toast(`已有「${name}」，請改用其他名稱。`);
        root.vname ||= "正面"; keepName(n.kind, name);
        made = { vid: nid("v"), vname: name, vkind: n.kind, ...(n.kind === "part" ? { addon: n.addon !== false, price: n.price || 0 } : {}), img: null, widthMm: 200, heightMm: 200, blocks: [] };
        (root.more ||= []).push(made); B.viewsOf(root);
        Object.assign(S, { bdView: made.vid, bdSel: null, bdEdit: false }); key = "base";
      }
      const c = cv(), b = bdBlock();
      if (key === "base" && (list[0].type === "image/svg+xml" || /\.(svg|ai|pdf)$/i.test(list[0].name))) { S.bdEdit = false; await openSvg(p, list[0]); return bdRefresh(); }
      if (key === "base") {
        const w = c.widthMm, first = !c.img, im = await putImage(list[0], 1400), old = { w: c.widthMm, h: c.heightMm };
        c.img = im; c.widthMm = w; c.heightMm = r1((w * im.h) / im.w);
        if (first) c.sized = false;
        for (const x of c.blocks) { const sx = c.widthMm / old.w, sy = c.heightMm / old.h; if (x.box) x.box = { x: x.box.x * sx, y: x.box.y * sy, w: x.box.w * sx, h: x.box.h * sy }; if (x.snap) x.snap = x.snap.map((s) => ({ x: r1(s.x * sx), y: r1(s.y * sy) })); }
        // 由舊底圖去背得到的變色範圍已不適用，依新底圖重新辨識；辨識不出來就整張變色
        for (const x of c.blocks) if (x.type === "color" && x.img && x.fromBase && !(await tintSubject(c, x).catch(() => false))) { x.img = null; x.pts = null; delete x.box; }
      } else if (key === "part") { const im = await putImage(list[0]); b.img = im; b.fromBase = false; b.pts = null; b.box = Math.abs(im.w / im.h - c.widthMm / c.heightMm) < 0.02 ? { x: 0, y: 0, w: c.widthMm, h: c.heightMm } : { x: r1(c.widthMm * 0.25), y: r1(c.heightMm * 0.25), w: r1(c.widthMm * 0.5), h: r1((c.widthMm * 0.5 * im.h) / im.w) }; }
      else if (key === "opts") { const first = !b.opts.length; for (const f of list) { const im = await putImage(f, 800); b.opts.push({ id: nid("o"), name: f.name.replace(/\.[A-Za-z0-9]+$/, "").slice(0, 16) || "選項", price: 0, img: im }); } if (first) { const im = b.opts[0].img, w = c.widthMm * 0.5; b.box = { x: r1(c.widthMm * 0.25), y: r1(Math.max(0, (c.heightMm - (w * im.h) / im.w) / 2)), w: r1(w), h: r1((w * im.h) / im.w) }; } }
      else if (key.startsWith("optimg:")) b.opts[key.slice(7)].img = await putImage(list[0], 800);
      settle(p, key === "base"); bdRefresh();
    } catch (err) { toast(err.message); if (made && !made.img && !S.svg) { dropView(made); bdRefresh(); } }
    return;
  }
  const key = el.dataset?.bk;
  if (!key) return;
  const c = cv(), b = bdBlock(), n = Math.max(0, Number(el.value) || 0);
  if (key === "addon" || key === "addprice") {
    const adding = S.bdEdit === "new", v = adding ? S.newView : c;
    if (key === "addon") v.addon = el.value === "1"; else v.price = Math.min(1e5, Math.round(n));
    if (adding) return bdRefresh();
  } else if (key === "width") { if (!n) return bdRefresh(); setWidth(c, n); }
  else if (key === "vname") { const name = el.value.trim(); if (name && B.viewsOf(c).some((q) => q !== c && B.vname(q) === name)) toast(`已有「${name}」，請改用其他名稱。`); else if (name) c.vname = name; }
  else if (["colors", "fonts", "parts"].includes(key)) b[key] = el.checked ? [...b[key], el.value] : b[key].filter((x) => x !== el.value);
  else if (["required", "photo", "words", "stickers"].includes(key)) b[key] = el.checked;
  else if (key === "crafts") { const l = b.crafts || []; b.crafts = el.checked ? [...l, { id: el.value, price: 0 }] : l.filter((x) => x.id !== el.value); }
  else if (key.startsWith("craftp:")) b.crafts.find((x) => x.id === key.slice(7)).price = Math.round(n);
  else if (key === "mark") b.mark = el.value;
  else if (key === "ref") { S.bdRef = { id: b.id, ref: el.value }; return bdRefresh(); }
  else if (key === "ratio") { b.stretch = !el.checked; const im = b.opts.find((x) => x.img)?.img; if (el.checked && im) b.box.h = r1((b.box.w * im.h) / im.w); }
  else if (key === "w" || key === "h") {
    // 以中心為準放大縮小，置中的積木改尺寸後仍然置中；不超出底圖
    const other = key === "w" ? "h" : "w", max = { w: c.widthMm, h: c.heightMm }, v = Math.min(max[key], Math.max(2, n)), was = { ...b.box };
    if (b.type === "swap" && !b.stretch) b.box[other] = Math.min(max[other], Math.max(2, r1((b.box[other] * v) / b.box[key])));
    b.box[key] = v;
    const at = { x: was.x + (was.w - b.box.w) / 2, y: was.y + (was.h - b.box.h) / 2 }, snap = b.snap; b.snap = null; moveTo(b, at.x, at.y); b.snap = snap;
  }
  else if (key === "with") { b.with = el.value && el.value !== "auto" ? el.value : undefined; b.solo = el.value === "" || undefined; if (b.with) for (const x of c.blocks) if (x.with === b.id) x.with = b.with; }
  else if (key === "whole") { b.img = null; b.pts = null; b.box = undefined; }
  else if (key === "snap") b.snap = el.value ? [] : null;
  else if (key === "shape") b.shape = el.value;
  else if (key === "max") b.max = Math.max(1, Math.round(n));
  else if (key === "price") b.price = Math.round(n);
  else if (key.startsWith("opt:")) { const [, i, k] = key.split(":"); b.opts[i][k] = k === "price" ? Math.round(n) : el.value.trim() || b.opts[i].name; }
  else b[key] = el.value.trim() || b[key];
  settle(p, key === "width"); bdRefresh();
});

document.addEventListener("input", (e) => { if (e.target.id === "nv-name") S.newView.name = e.target.value; });
// 在圖上點兩下：開啟該積木的編輯視窗
document.addEventListener("dblclick", (e) => { if (e.target.closest("#bd-stage") && bdBlock()) { S.bdEdit = true; bdRefresh(); } });
// 在圖上拖曳範圍、拉大小、加位置
let bdDrag = null;
const bdPoint = (e) => { const q = U.point($("#bd-svg"), e); return { x: q.x, y: q.y }; };
document.addEventListener("pointerdown", (e) => {
  if (e.target.closest?.(".pt-edit-tag")) return;
  if (!e.target.closest("#bd-svg")) return;
  document.activeElement?.closest?.("#bd-form") && document.activeElement.blur(); // 先收下輸入中的內容，才不會寫進接著選的那一塊
  const p = customOf(), g = e.target.closest("[data-bbox]"), sn = e.target.closest("[data-bsnap]"), b = bdBlock();
  if (sn) { b.snap.splice(Number(sn.dataset.bsnap), 1); settle(p); return bdRefresh(); }
  if (!g) return;
  const hit = cv().blocks.find((x) => x.id === g.dataset.bbox), q = bdPoint(e);
  if (fixedPos(hit)) { S.bdSel = hit.id; e.preventDefault(); return bdRefresh(); }
  bdDrag = { b: hit, size: !!e.target.closest("[data-bsize]"), q, box: { ...hit.box }, snap: hit.snap?.map((s) => ({ ...s })), moved: false, was: hit === b };
  S.bdSel = hit.id; e.preventDefault(); bdPaint();
});
document.addEventListener("pointermove", (e) => {
  const d = bdDrag; if (!d || !$("#bd-svg")) return;
  const q = bdPoint(e), c = cv(), dx = q.x - d.q.x, dy = q.y - d.q.y;
  if (!d.moved && Math.hypot(dx, dy) < c.widthMm / 120) return;
  d.moved = true;
  const lim = (v, a, z) => r1(Math.min(z, Math.max(a, v)));
  if (d.size) { d.b.box.w = lim(d.box.w + dx, 2, c.widthMm - d.box.x); d.b.box.h = d.b.img || (d.b.type === "swap" && !d.b.stretch) ? r1((d.b.box.w * d.box.h) / d.box.w) : lim(d.box.h + dy, 2, c.heightMm - d.box.y); }
  else {
    // 靠近基準的中線時自動對齊
    const { box: r } = refOf(d.b).ref, near = c.widthMm / 90, cx = r.x + (r.w - d.box.w) / 2, cy = r.y + (r.h - d.box.h) / 2;
    let x = d.box.x + dx, y = d.box.y + dy; if (Math.abs(x - cx) < near) x = cx; if (Math.abs(y - cy) < near) y = cy;
    d.b.box = { ...d.box }; if (d.snap) d.b.snap = d.snap; moveTo(d.b, x, y);
  }
  if ($("#bd-gaps")) $("#bd-gaps").innerHTML = posLine(d.b);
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
  const cfg = K_clone(p.cfg), used = (k) => S.lib[k].filter((x) => B.blocksOf(cfg).some((b) => (b[k] || []).includes(x.id))), lib = K_clone({ colors: used("colors"), parts: used("parts") }), sample = p.sample ? K_clone(p.sample) : null;
  const ids = new Set([...B.imgsOf(cfg), ...lib.parts.map((x) => x.img?.id), ...(sample?.items || []).map((i) => i.img)].filter(Boolean)), pics = {};
  for (const id of ids) pics[id] = await toData(id);
  const { name, price, summary, desc } = p;
  return { type: "diy-studio-product", v: 1, name, price, summary, desc, cfg, lib, sample, files: pics };
}
async function exportProduct(p) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(await packProduct(p))], { type: "application/json" }));
  a.download = `${p.name.replace(/[\\/:*?"<>|]/g, "")}.json`; a.click(); toast("已匯出商品檔。");
}
// ───────── 材料庫 ─────────
function libBody() {
  const kind = S.libKind || "colors", L = S.lib[kind], cur = L.find((x) => x.id === S.libCur), color = kind === "colors", f = cur || { name: "", hex: "#8fd6c1", category: S.libCat || "造型", mm: 20, price: 0, color: "#f5a3b7", shape: "round", active: true };
  const SHAPES_K = [["round", "圓珠"], ["heart", "愛心"], ["star", "星星"], ["flower", "花朵"], ["bow", "蝴蝶結"], ["paw", "腳印"], ["bear", "小熊"], ["cat", "貓咪"], ["bell", "鈴鐺"], ["tassel", "流蘇"], ["tag", "吊牌"], ["moon", "月亮"], ["leaf", "葉子"]];
  const line = (x) => `<button class="pt-line text-start ${x === cur ? "on" : ""}" data-lib="${x.id}">${color ? `<span class="pt-dot" style="background:${x.hex}"></span>` : `<span class="pt-bd-ic">${B.partIcon(x)}</span>`}<div class="flex-grow-1"><div class="ds-line-t">${esc(x.name)}</div><div class="small text-muted">${color ? "" : `${x.mm} mm・`}${x.price ? `+${x.price} 元` : "不加價"}</div></div>${x.active ? "" : tag("secondary", "停用")}</button>`;
  const left = `<div class="kama-chips mb-2">${[["colors", "顏色"], ["parts", "配件"]].map(([k, t]) => `<button class="ds-chip-link ${kind === k ? "on" : ""}" data-libkind="${k}" aria-pressed="${kind === k}">${t}（${S.lib[k].length}）</button>`).join("")}</div>${color ? `<div class="vstack gap-1">${L.map(line).join("")}</div>` : [...new Set(L.map((x) => x.category))].map((c) => { const l = L.filter((x) => x.category === c); return `<details ${(cur?.category || S.libCat || l[0].category) === c ? "open" : ""}><summary class="fw-semibold py-1">${esc(c)}（${l.length}）</summary><div class="vstack gap-1 mb-2">${l.map(line).join("")}</div></details>`; }).join("")}`;
  const use = cur ? E.uses(kind, cur.id) : [];
  const right = `<div class="vstack gap-3" data-dirty-box><div class="pt-panel"><h2 class="fs-6 fw-bold mb-3 d-none d-lg-block">${cur ? esc(cur.name) : color ? "新增顏色" : "新增配件"}</h2>${cur ? `<p class="ds-sub mb-3">${use.length ? `使用中的商品：${use.map(esc).join("、")}。修改後，以上商品將一併更新。` : "目前沒有商品使用。"}</p>` : ""}
    <div class="row g-3"><div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="lb-name">名稱</label><input class="form-control" id="lb-name" maxlength="16" value="${esc(f.name)}"></div>
    ${color ? `<div class="col-6 col-md-3"><label class="form-label fs-6 fw-medium" for="lb-hex">顏色</label><input type="color" class="form-control form-control-color w-100" id="lb-hex" value="${f.hex}"></div>` : `<div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="lb-cat">分類</label><input class="form-control" id="lb-cat" list="lb-cats" value="${esc(f.category)}"><datalist id="lb-cats">${[...new Set(S.lib.parts.map((x) => x.category))].map((c) => `<option value="${esc(c)}">`).join("")}</datalist></div><div class="col-6 col-md-3"><label class="form-label fs-6 fw-medium" for="lb-mm">實際大小</label><div class="input-group"><input class="form-control" type="number" min="2" max="500" id="lb-mm" value="${f.mm}"><span class="input-group-text">mm</span></div></div>`}
    <div class="col-6 col-md-3"><label class="form-label fs-6 fw-medium" for="lb-price">加價</label><div class="input-group"><input class="form-control" type="number" min="0" id="lb-price" value="${f.price}"><span class="input-group-text">元</span></div></div>
    ${color ? "" : `<div class="col-12"><div class="form-label fs-6 fw-medium">圖片</div>${f.img || S.libImg ? `<div class="pt-bd-thumb mb-2"><img src="${files.get((S.libImg || f.img).id)}" alt=""></div>` : ""}<label class="btn btn-outline-primary">上傳配件圖片<input type="file" hidden id="lb-img" accept="image/png,image/webp,image/jpeg"></label><div class="form-text">建議使用背景透明的圖片。未上傳時，使用下列內建圖形。</div></div>${f.img || S.libImg || f.glyph ? "" : `<div class="col-12"><div class="row g-3 ps-3 border-start border-2 ms-0"><div class="col-6"><label class="form-label fs-6 fw-medium" for="lb-shape">內建圖形</label><select class="form-select" id="lb-shape">${(SHAPES_K.some(([k]) => k === f.shape) ? SHAPES_K : [[f.shape, "原有圖形"], ...SHAPES_K]).map(([k, t]) => `<option value="${k}" ${k === f.shape ? "selected" : ""}>${t}</option>`).join("")}</select></div><div class="col-6 col-md-3"><label class="form-label fs-6 fw-medium" for="lb-color">顏色</label><input type="color" class="form-control form-control-color w-100" id="lb-color" value="${f.color || "#cccccc"}"></div></div></div>`}`}
    <div class="col-12"><label class="form-check mb-0"><input type="checkbox" class="form-check-input" id="lb-active" ${f.active ? "checked" : ""}> <span class="form-check-label">開放選擇</span></label></div></div></div>
    <div class="ds-savebar"><span class="ds-dirty form-text mt-0 me-auto" role="status" hidden>有尚未儲存的變更</span>${cur ? `<button type="button" class="btn btn-outline-secondary d-none d-lg-inline-block" data-libnew="1">${color ? "新增顏色" : "新增配件"}</button>` : ""}<button type="button" class="btn btn-outline-secondary d-lg-none" data-libclose="1">取消</button><button class="btn btn-primary" data-libsave="1">${cur ? `儲存${color ? "顏色" : "配件"}` : color ? "新增顏色" : "新增配件"}</button></div></div>`;
  return { left, right, title: cur ? cur.name : color ? "新增顏色" : "新增配件" };
}
document.addEventListener("click", async (e) => {
  const d = e.target.closest("[data-lib],[data-libkind],[data-libsave],[data-libnew],[data-libclose]")?.dataset;
  if (!d) return;
  if (d.libkind) Object.assign(S, { libKind: d.libkind, libCur: null, libImg: null, libOpen: false });
  if (d.libclose) S.libOpen = false;
  if (d.lib) Object.assign(S, { libCur: d.lib, libImg: null, libOpen: true });
  if (d.libnew) Object.assign(S, { libCur: null, libImg: null, libOpen: true });
  if (d.libsave) {
    const kind = S.libKind || "colors", name = $("#lb-name").value.trim(); if (!name) return toast("請填寫名稱。");
    const old = S.lib[kind].find((q) => q.id === S.libCur);
    let x = Object.assign({}, old || { id: nid(kind === "colors" ? "lc" : "lp"), ...(kind === "parts" ? { shape: "round", color: "#cccccc" } : {}) }, { name, price: Math.max(0, Math.round(Number($("#lb-price").value) || 0)), active: $("#lb-active").checked }, kind === "colors" ? { hex: $("#lb-hex").value } : { category: $("#lb-cat").value.trim() || "其他", mm: Math.min(500, Math.max(2, Number($("#lb-mm").value) || 10)), ...(S.libImg ? { img: S.libImg } : {}), ...($("#lb-shape") ? { shape: $("#lb-shape").value, color: $("#lb-color").value } : {}) });
    try { x = (await E.libChanged?.(kind, x, !old)) || x; } catch (err) { return toast(err.message); }
    if (old) Object.assign(old, x); else S.lib[kind].push(x);
    Object.assign(S, { libCur: x.id, libImg: null, libCat: x.category || S.libCat }); toast("已儲存；使用此材料的商品已同步更新。");
  }
  const y = scrollY; E.drawLib(); window.scrollTo(0, y);
});
document.addEventListener("change", async (e) => {
  if (e.target.id === "lb-img" && e.target.files[0]) { const keep = { n: $("#lb-name").value, c: $("#lb-cat").value, m: $("#lb-mm").value, p: $("#lb-price").value }; try { S.libImg = await putImage(e.target.files[0], 600); } catch (err) { return toast(err.message); } E.drawLib(); $("#lb-name").value = keep.n; $("#lb-cat").value = keep.c; $("#lb-mm").value = keep.m; $("#lb-price").value = keep.p; }
});
return { attachLib, builderBody, bdPaint, bdRefresh, newCustom, openBuilder, libBody, packProduct };
};
