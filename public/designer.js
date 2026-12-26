/* DIY 工作室：疊圖設計器（帆布袋、馬克杯等平面印刷）。不用外部套件；單位一律 mm，畫面上換算成像素。
   畫法在 draw.js、QR code 在 qr.js、去背在 cutout.js。工具一次只開一組（上方按鈕、下方內容），手機不用一直往下捲。 */
window.__dsMountPrint = () => {
  "use strict";
  const boot = window.__boot || JSON.parse(document.getElementById("ds-boot").textContent);
  window.__dsAbort?.abort();
  const ac = (window.__dsAbort = new AbortController());
  const onWin = (type, fn) => window.addEventListener(type, fn, { signal: ac.signal });
  const fileUrl = (id) => (window.__fileUrl ? window.__fileUrl(id) : `/files/${id}`);
  const stickers = boot.stickers || [];
  const root = document.getElementById("ds-editor");
  const cfg = boot.config;
  const views = cfg.views;
  const D = window.DSDraw;
  D.init({ shapes: boot.shapes, fonts: cfg.editor.fonts });
  const MM_PER_IN = 25.4;
  const FILTER_LABEL = { grayscale: "黑白", sepia: "復古", brightness: "亮度", contrast: "對比", saturation: "鮮豔度" };
  const COLORS = ["#111827", "#ffffff", "#6b7280", "#dc2626", "#ea580c", "#f59e0b", "#16a34a", "#0891b2", "#2563eb", "#7c3aed", "#db2777", "#7c2d12"];

  // ───────── 狀態 ─────────
  const doc = boot.doc && boot.doc.mode === "print" ? boot.doc : { mode: "print", views: [] };
  for (const v of views) if (!doc.views.find((x) => x.viewId === v.id)) doc.views.push({ viewId: v.id, printAreaId: v.printArea.id, layers: [] });
  let viewIdx = 0;
  let selected = null; // 圖層 id
  let tab = ""; // 目前打開的工具
  let variantId = doc.variantId || (boot.variants.find((v) => !v.soldOut) || {}).id || null;
  const undo = [];
  const redo = [];
  const images = new Map(); // assetId → HTMLImageElement

  const curView = () => views[viewIdx];
  const curDoc = () => doc.views.find((x) => x.viewId === curView().id);
  const curLayers = () => curDoc().layers;
  const findLayer = (id) => curLayers().find((l) => l.id === id) || null;
  const sel = () => (selected ? findLayer(selected) : null);
  const uid = () => "L" + Math.random().toString(36).slice(2, 10);
  const area = () => curView().printArea;
  const base = () => ({ id: uid(), rotationDeg: 0, flipX: false, flipY: false, opacity: 1 });
  const getImg = (id) => {
    const i = images.get(id);
    return i && i.complete && i.naturalWidth ? i : null;
  };
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
  const ic = (n) => `<span class="kama-i kama-i-${n}" aria-hidden="true"></span>`;
  /** 線條圖示（共用圖示沒有的，自己畫） */
  const SVG = {
    text: "M5 6V4h14v2M12 4v16M9 20h6",
    shape: "M4 14h7v7H4zM17 21a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 3l4 7H8z",
    fill: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z",
    qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2h4z",
    layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
    crop: "M6 2v16h16M2 6h16v16",
    cut: "M20 4L8.500 15.500M8.500 8.500L20 20M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
    adjust: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
    border: "M4 4h16v16H4zM8 8h8v8H8z",
    tile: "M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z",
    pos: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3",
    arrange: "M3 16C6 8 18 8 21 16M7 20h10",
    font: "M3 19L9 5l6 14M5.500 14h7M17 12.500a3 3 0 1 1 0 6 3 3 0 0 1 0-6M20.500 12v7",
    fx: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17v4M17 19h4",
    dup: "M9 9h11v11H9zM5 15H4V4h11v1",
    undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
    ai: "M4 20l10-10M12.500 8.500l3 3M17 3l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1zM6 4l.7 1.800L8.500 6.500l-1.800.7L6 9l-.7-1.800L3.500 6.500l1.800-.7z",
    redo: "M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
    zoom: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4M11 8v6M8 11h6",
  };
  const sv = (n) => `<svg class="ds-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${SVG[n]}"/></svg>`;

  // ───────── 畫面 ─────────
  root.innerHTML = `
  <div class="ds-ed">
    <div class="ds-ed-stage ds-ed-pin">
      <div class="ds-ed-bar"><div class="ds-ed-views kama-chips" role="tablist"></div>
        <div class="ds-ed-acts"><button class="ds-mini ds-undo" type="button">${sv("undo")}<span>復原</span></button><button class="ds-mini ds-redo" type="button">${sv("redo")}<span>重做</span></button><button class="ds-mini ds-zoom" type="button">${sv("zoom")}<span>放大</span></button></div></div>
      <div class="ds-ed-canvas-wrap"><canvas class="ds-ed-canvas" aria-label="設計畫面"></canvas>
        <div class="ds-start" hidden>${cfg.editor.allowUpload ? `<label class="btn btn-dark">上傳照片<input type="file" accept="image/jpeg,image/png,image/webp" hidden class="ds-up"></label>` : ""}<button type="button" class="btn btn-light" data-tool="templates">選擇版型</button><button type="button" class="btn btn-light" data-tool="addtext">加入文字</button></div></div>
      <div class="ds-ed-hint small text-muted">拖曳可移動；四個角分別為刪除、旋轉、複製、縮放。觸控裝置可用兩指縮放與旋轉。</div>
    </div>
    <div class="ds-ed-side">
      <div class="ds-panel ds-toolbox"><div class="ds-tools-head"></div><div class="ds-tools row row-cols-4 g-2"></div><div class="ds-props"></div><div class="ds-lybox"></div><div class="ds-up-status small text-muted" aria-live="polite"></div></div>
      <div class="ds-panel ds-buy">
        ${boot.variants.length ? `<label class="form-label" for="ds-variant">款式</label><select class="form-select ds-variant mb-2" id="ds-variant">${boot.variants.map((v) => `<option value="${v.id}" ${v.soldOut ? "disabled" : ""}>${esc(v.name)}${v.delta ? `（${v.delta > 0 ? "+" : ""}${v.delta}）` : ""}${v.soldOut ? "（售完）" : ""}</option>`).join("")}</select>` : ""}
        <div class="d-flex justify-content-between align-items-center"><span>單價</span><span class="ds-price ds-unit">—</span></div>
        <div class="ds-issues small mt-2" aria-live="polite"></div>
        <label class="form-label mt-2" for="ds-qty">數量</label><div class="d-flex gap-2"><input class="form-control ds-qty" id="ds-qty" type="number" min="1" max="99" value="1"><button class="btn btn-primary flex-grow-1 ds-cart ds-buy-inline" type="button">加入購物車</button></div>
        <div class="small text-muted mt-2 ds-saved" aria-live="polite">設計將自動儲存為草稿。</div>
      </div>
    </div>
  </div>
  <div class="ds-buybar"><div><div class="small text-muted">單價</div><div class="ds-price ds-unit2">—</div></div><button class="btn btn-primary ds-cart2" type="button">加入購物車</button></div>`;
  root.classList.add("ds-has-buybar");
  const $ = (s) => root.querySelector(s);
  const canvas = $(".ds-ed-canvas");
  const ctx = canvas.getContext("2d");
  const status = (t) => ($(".ds-up-status").textContent = t);
  if (boot.variants.length && variantId) $(".ds-variant").value = variantId;

  // ───────── 視角分頁 ─────────
  function renderViewTabs() {
    if (views.length > 4) {
      const n = (v) => doc.views.find((x) => x.viewId === v.id).layers.length;
      $(".ds-ed-views").innerHTML = `<button type="button" class="ds-mini" data-i="${viewIdx - 1}" ${viewIdx ? "" : "disabled"}>上一頁</button><select class="form-select form-select-sm" aria-label="選擇頁面">${views.map((v, i) => `<option value="${i}" ${i === viewIdx ? "selected" : ""}>${esc(v.name)}${n(v) ? " ✓" : ""}</option>`).join("")}</select><button type="button" class="ds-mini" data-i="${viewIdx + 1}" ${viewIdx < views.length - 1 ? "" : "disabled"}>下一頁</button>`;
      return;
    }
    $(".ds-ed-views").innerHTML = views
      .map((v, i) => {
        const n = doc.views.find((x) => x.viewId === v.id).layers.length;
        return `<button type="button" class="ds-chip-link ${i === viewIdx ? "on" : ""}" data-i="${i}" role="tab" aria-selected="${i === viewIdx}">${esc(v.name)}${n ? ` <small>${n}</small>` : ""}</button>`;
      })
      .join("");
  }
  $(".ds-ed-views").addEventListener("change", (e) => goView(Number(e.target.value)));
  $(".ds-ed-views").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]");
    if (!b || b.disabled) return;
    goView(Number(b.dataset.i));
  });
  function goView(i) {
    viewIdx = i;
    selected = null;
    zoom = 1;
    loadBlank();
    refresh(false);
  }

  // ───────── 畫布大小、放大、換算 ─────────
  let scale = 1; // 畫面像素 / mm（含放大倍率）
  let zoom = 1;
  let ox = 0; // 放大後左上角的位移（像素）
  let oy = 0;
  let CW = 1;
  let CH = 1;
  let blankImg = null;
  function fit() {
    const wrap = $(".ds-ed-canvas-wrap");
    const v = curView();
    const w = Math.max(240, wrap.clientWidth - 2);
    // 手機：畫面固定在上方（調整時一直看得到），所以高度只用螢幕的三分之一多一點
    const narrow = window.innerWidth < 992;
    const maxH = narrow ? Math.max(200, window.innerHeight * 0.36) : Math.max(320, window.innerHeight * 0.72);
    const k = Math.min(w / v.blankWidthMm, maxH / v.blankHeightMm);
    CW = v.blankWidthMm * k;
    CH = v.blankHeightMm * k;
    scale = k * zoom;
    clampPan();
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = `${CW}px`;
    canvas.style.height = `${CH}px`;
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function clampPan() {
    ox = Math.min(Math.max(0, ox), CW * (zoom - 1));
    oy = Math.min(Math.max(0, oy), CH * (zoom - 1));
  }
  $(".ds-zoom").addEventListener("click", () => {
    const l = sel();
    const a = area();
    const cx = a.x + (l ? l.cx : a.widthMm / 2);
    const cy = a.y + (l ? l.cy : a.heightMm / 2);
    zoom = zoom >= 3 ? 1 : zoom + 1;
    const k = CW / curView().blankWidthMm;
    ox = cx * k * zoom - CW / 2;
    oy = cy * k * zoom - CH / 2;
    $(".ds-zoom span").textContent = zoom > 1 ? `${zoom} 倍` : "放大";
    fit();
  });
  function loadBlank() {
    const v = curView();
    blankImg = null;
    $(".ds-zoom span").textContent = "放大";
    if (v.blankFileId) {
      const img = new Image();
      img.onload = () => {
        blankImg = img;
        draw();
      };
      img.src = fileUrl(v.blankFileId);
    }
    fit();
  }
  onWin("resize", fit);

  // 印刷區座標（mm）→ 畫面像素
  const toPx = (xMm, yMm) => [(area().x + xMm) * scale - ox, (area().y + yMm) * scale - oy];

  // ───────── 文字框：字級不變，框跟著內容變 ─────────
  const textAspect = (l) => {
    const t = D.textLayout(l);
    return t.w / t.h;
  };
  const fontMm = (l) => l.heightMm / D.textLayout(l).h;
  function changeText(l, fn) {
    const k = fontMm(l);
    fn();
    const t = D.textLayout(l);
    // 太寬就縮小字級，不讓字跑出可印範圍
    const m = Math.min(k, (area().widthMm * 1.02) / t.w, (area().heightMm * 1.02) / t.h);
    l.widthMm = t.w * m;
    l.heightMm = t.h * m;
    delete l.rasterAssetId;
  }
  const fontReady = new Set();
  function ensureFont(l, save) {
    const key = `${l.fontId}|${l.bold}|${l.text}`;
    if (l.type !== "text" || fontReady.has(key)) return;
    fontReady.add(key);
    D.loadFont(l).then(() => {
      // 字型下載完，寬度會變；高度不變，重算寬度
      if (!root.isConnected) return;
      const w = l.heightMm * textAspect(l);
      if (Math.abs(w - l.widthMm) > 0.05) {
        l.widthMm = w;
        delete l.rasterAssetId;
        if (save) scheduleSave();
      }
      draw();
    });
  }

  // ───────── 畫 ─────────
  let guides = [];
  const BTN = 13; // 角落按鈕半徑
  function draw() {
    ctx.clearRect(0, 0, CW, CH);
    ctx.save();
    ctx.translate(-ox, -oy);
    const v = curView();
    const a = area();
    if (blankImg) ctx.drawImage(blankImg, 0, 0, v.blankWidthMm * scale, v.blankHeightMm * scale);
    else {
      ctx.fillStyle = "#efe8dc";
      ctx.fillRect(0, 0, CW * zoom, CH * zoom);
    }
    // 圖層（裁在印刷區＋出血範圍內，跟成品一樣）
    ctx.save();
    ctx.translate(a.x * scale, a.y * scale);
    ctx.beginPath();
    ctx.rect(-a.bleedMm * scale, -a.bleedMm * scale, (a.widthMm + 2 * a.bleedMm) * scale, (a.heightMm + 2 * a.bleedMm) * scale);
    ctx.clip();
    D.view(ctx, curDoc(), scale, a, getImg);
    ctx.restore();
    // 印刷區框、禁印區
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "rgba(180,83,9,.85)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(a.x * scale, a.y * scale, a.widthMm * scale, a.heightMm * scale);
    ctx.setLineDash([]);
    for (const z of a.noPrintZones) {
      ctx.fillStyle = "rgba(220,38,38,.18)";
      ctx.strokeStyle = "rgba(220,38,38,.7)";
      const r = [(a.x + z.x) * scale, (a.y + z.y) * scale, z.width * scale, z.height * scale];
      ctx.fillRect(...r);
      ctx.strokeRect(...r);
    }
    ctx.restore();
    // 對齊輔助線
    ctx.strokeStyle = "#db2777";
    ctx.lineWidth = 1;
    for (const g of guides) {
      ctx.beginPath();
      if (g.x !== undefined) {
        const [x] = toPx(g.x, 0);
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CH);
      } else {
        const [, y] = toPx(0, g.y);
        ctx.moveTo(0, y);
        ctx.lineTo(CW, y);
      }
      ctx.stroke();
    }
    // 選取框與四角按鈕（左上刪除、右上旋轉、右下縮放、左下複製）
    const l = sel();
    if (!l || l.hidden) return;
    const cs = cornersPx(l);
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    cs.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    if (drag && drag.mode === "move" && drag.moved) return;
    handles(l).forEach(([x, y], i) => {
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "rgba(0,0,0,.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, BTN, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.translate(x - 8, y - 8);
      ctx.scale(16 / 24, 16 / 24);
      ctx.strokeStyle = i === 0 ? "#dc2626" : "#111827";
      ctx.lineWidth = 2.4;
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.stroke(new Path2D(["M5 5l14 14M19 5L5 19", "M20 11a8 8 0 1 0-2.500 6.500M20 4v7h-7", "M5 5l14 14M5 11V5h6M19 13v6h-6", SVG.dup][i]));
      ctx.restore();
    });
  }
  function cornersPx(l) {
    const rad = (l.rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hw = l.widthMm / 2;
    const hh = l.heightMm / 2;
    return [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ].map(([x, y]) => toPx(l.cx + x * cos - y * sin, l.cy + x * sin + y * cos));
  }
  /** 四個按鈕的位置：角落往外推一點，太靠近畫布邊緣就往內收，東西很小時也不會疊在一起 */
  function handles(l) {
    const cs = cornersPx(l);
    const [mx, my] = toPx(l.cx, l.cy);
    return cs.map(([x, y]) => {
      const d = Math.hypot(x - mx, y - my) || 1;
      const k = Math.max(d + 6, 30) / d;
      return [Math.min(CW - BTN - 1, Math.max(BTN + 1, mx + (x - mx) * k)), Math.min(CH - BTN - 1, Math.max(BTN + 1, my + (y - my) * k))];
    });
  }

  // ───────── 滑鼠與觸控 ─────────
  const pointers = new Map();
  let drag = null;
  const norm = (d) => ((Math.round(d * 10) / 10) % 360 + 360) % 360;
  function eventMm(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left + ox) / scale - area().x, (e.clientY - r.top + oy) / scale - area().y];
  }
  function hit(l, xMm, yMm) {
    const rad = (-l.rotationDeg * Math.PI) / 180;
    const dx = xMm - l.cx;
    const dy = yMm - l.cy;
    const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    return Math.abs(lx) <= l.widthMm / 2 && Math.abs(ly) <= l.heightMm / 2;
  }
  canvas.addEventListener("pointerdown", (e) => {
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    const r = canvas.getBoundingClientRect();
    const px = [e.clientX - r.left, e.clientY - r.top];
    const tol = e.pointerType === "touch" ? 22 : 15;
    const l = sel()?.hidden ? null : sel();
    if (pointers.size === 2 && l) {
      const [a, b] = [...pointers.values()];
      drag = { mode: "pinch", start: drag?.start || snapshot(), dist: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), l0: JSON.parse(JSON.stringify(l)) };
      return;
    }
    if (l) {
      const hs = handles(l).map((p) => Math.hypot(p[0] - px[0], p[1] - px[1]));
      const i = hs.indexOf(Math.min(...hs));
      if (hs[i] <= tol) {
        if (i === 0) return void (pointers.clear(), removeLayer(l.id));
        if (i === 3) return void (pointers.clear(), duplicate(l));
        const [mx, my] = eventMm(e);
        drag = i === 1 ? { mode: "rotate", start: snapshot(), a0: Math.atan2(my - l.cy, mx - l.cx), rot: l.rotationDeg } : { mode: "scale", start: snapshot(), d0: Math.hypot(mx - l.cx, my - l.cy) || 1, l0: JSON.parse(JSON.stringify(l)) };
        return;
      }
    }
    const [xm, ym] = eventMm(e);
    const top = [...curLayers()].reverse().find((x) => !x.hidden && hit(x, xm, ym)) || [...curLayers()].reverse().find((x) => !x.hidden && x.tile);
    if (top) drag = { mode: "move", start: snapshot(), id: top.id, ox: xm - top.cx, oy: ym - top.cy };
    else if (zoom > 1) drag = { mode: "pan", x: e.clientX, y: e.clientY, ox, oy };
    if ((top ? top.id : null) !== selected) select(top ? top.id : null);
  });
  function resize(l, l0, k) {
    k = Math.max(k, 3 / Math.min(l0.widthMm, l0.heightMm));
    l.widthMm = l0.widthMm * k;
    l.heightMm = l0.heightMm * k;
    if (l0.borderMm) l.borderMm = l0.borderMm * k;
  }
  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (!drag) return;
    if (drag.mode === "pan") {
      ox = drag.ox - (e.clientX - drag.x);
      oy = drag.oy - (e.clientY - drag.y);
      clampPan();
      return draw();
    }
    const l = sel();
    if (!l) return;
    if (drag.mode === "pinch") {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      resize(l, drag.l0, Math.hypot(a[0] - b[0], a[1] - b[1]) / drag.dist);
      l.rotationDeg = norm(drag.l0.rotationDeg + ((Math.atan2(b[1] - a[1], b[0] - a[0]) - drag.ang) * 180) / Math.PI);
    } else {
      const [xm, ym] = eventMm(e);
      if (drag.mode === "move") {
        drag.moved = true;
        l.cx = xm - drag.ox;
        l.cy = ym - drag.oy;
        snap(l);
      } else if (drag.mode === "scale") resize(l, drag.l0, Math.hypot(xm - l.cx, ym - l.cy) / drag.d0);
      else {
        let deg = norm(drag.rot + ((Math.atan2(ym - l.cy, xm - l.cx) - drag.a0) * 180) / Math.PI);
        for (const s of [0, 45, 90, 135, 180, 225, 270, 315, 360]) if (Math.abs(deg - s) < 3) deg = s;
        l.rotationDeg = norm(deg);
      }
    }
    delete l.rasterAssetId;
    draw();
    renderLive();
  });
  const end = (e) => {
    if (!pointers.delete(e.pointerId) || pointers.size || !drag) return;
    const d = drag;
    drag = null;
    guides = [];
    if (d.start && JSON.stringify(d.start) !== JSON.stringify(doc.views.map(plain))) commit(d.start);
    else draw();
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  /** 靠近可印範圍的中線、邊緣，或其他圖層的中線、邊緣時吸附，並畫出輔助線 */
  function snap(l) {
    guides = [];
    const a = area();
    const tol = 6 / scale;
    const box = (x) => {
      const rad = (x.rotationDeg * Math.PI) / 180;
      const hw = (Math.abs(x.widthMm * Math.cos(rad)) + Math.abs(x.heightMm * Math.sin(rad))) / 2;
      const hh = (Math.abs(x.widthMm * Math.sin(rad)) + Math.abs(x.heightMm * Math.cos(rad))) / 2;
      return { hw, hh };
    };
    const others = curLayers().filter((x) => x !== l && !x.tile && !x.hidden);
    const me = box(l);
    const run = (key, half, size) => {
      const targets = [a[size] / 2, 0, a[size], ...others.flatMap((x) => [x[key], x[key] - box(x)[half], x[key] + box(x)[half]])];
      let best = null;
      for (const t of targets) for (const off of [0, -me[half], me[half]]) {
        const d = t - (l[key] + off);
        if (Math.abs(d) < tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t };
      }
      if (!best) return;
      l[key] += best.d;
      guides.push(key === "cx" ? { x: best.t } : { y: best.t });
    };
    run("cx", "hw", "widthMm");
    run("cy", "hh", "heightMm");
  }

  // 鍵盤：方向鍵微調、Delete 刪除
  onWin("keydown", (e) => {
    if (!root.isConnected || document.querySelector("dialog[open]")) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      e.shiftKey ? doRedo() : doUndo();
      return;
    }
    const l = sel();
    if (!l) return;
    const step = e.shiftKey ? 5 : 1;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      const s = snapshot();
      l.cx += moves[e.key][0];
      l.cy += moves[e.key][1];
      commit(s);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      removeLayer(l.id);
    } else if (e.key === "Escape") select(null);
  });

  // ───────── 復原、儲存 ─────────
  const plain = (x) => JSON.parse(JSON.stringify(x));
  const snapshot = () => plain(doc.views);
  function commit(before) {
    undo.push(before);
    if (undo.length > 60) undo.shift();
    redo.length = 0;
    refresh();
  }
  function travel(from, to) {
    if (!from.length) return;
    to.push(snapshot());
    doc.views = from.pop();
    if (selected && !findLayer(selected)) selected = null;
    refresh();
  }
  const doUndo = () => travel(undo, redo);
  const doRedo = () => travel(redo, undo);
  $(".ds-undo").addEventListener("click", doUndo);
  $(".ds-redo").addEventListener("click", doRedo);

  let saveTimer = null;
  let lastIssues = [], ready = true;
  function scheduleSave() {
    clearTimeout(saveTimer);
    $(".ds-saved").textContent = "儲存中…";
    saveTimer = setTimeout(save, 700);
  }
  async function save() {
    saveTimer = null;
    try {
      const r = await fetch(`/api/designs/${boot.designId}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc, variantId }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "儲存失敗，請稍後再試。");
      $(".ds-unit").textContent = $(".ds-unit2").textContent = `NT$ ${j.price.toLocaleString("zh-TW")}`;
      lastIssues = j.issues;
      renderIssues();
      $(".ds-saved").textContent = "草稿已儲存於此裝置。";
    } catch (e) {
      $(".ds-saved").textContent = "草稿儲存失敗，請確認網路連線。";
    }
  }
  function renderIssues() {
    const list = lastIssues.filter((i) => i.code !== "empty" || !doc.views.some((v) => v.layers.length || v.background));
    ready = window.DSGate(root, list);
    $(".ds-issues").innerHTML = list
      .map((i) => (i.code === "empty" ? `<div class="text-muted">${esc(i.message)}</div>` : `<div class="${i.level === "error" ? "text-danger" : "text-warning-emphasis"}"><b>${i.level === "error" ? "須修正：" : "提醒："}</b>${esc(i.message)}</div>`))
      .join("");
  }

  // ───────── 圖層 ─────────
  function select(id) {
    selected = id;
    tab = "";
    refresh(false);
  }
  function addLayer(l) {
    const s = snapshot();
    curLayers().push(l);
    selected = l.id;
    tab = "";
    commit(s);
  }
  function removeLayer(id) {
    const s = snapshot();
    curDoc().layers = curLayers().filter((x) => x.id !== id);
    if (selected === id) selected = null;
    tab = "";
    drag = null;
    commit(s);
  }
  function duplicate(l) {
    const d = Math.min(8, area().widthMm * 0.06);
    addLayer({ ...plain(l), id: uid(), cx: l.cx + d, cy: l.cy + d });
  }
  function fitBox(aspect, frac = 0.6) {
    const a = area();
    let w = a.widthMm * frac;
    let h = w / aspect;
    if (h > a.heightMm * frac) {
      h = a.heightMm * frac;
      w = h * aspect;
    }
    return { cx: a.widthMm / 2, cy: a.heightMm / 2, widthMm: w, heightMm: h };
  }
  /** 從圖的中央裁出指定比例 */
  function centerCrop(pw, ph, aspect) {
    const k = Math.min(1, (aspect * ph) / pw);
    const height = Math.min(1, pw / aspect / ph);
    return k > 0.999 && height > 0.999 ? undefined : { x: (1 - k) / 2, y: (1 - height) / 2, width: k, height };
  }

  // 上傳：先在瀏覽器縮小（長邊最多 4000px、檔案 3.5 MB 內），再送伺服器。選到版型的照片位置時，直接放進去。
  root.addEventListener("change", async (e) => {
    if (!e.target.matches(".ds-up")) return;
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    toWork();
    const slotId = sel()?.slot ? selected : null;
    status("圖片處理中…");
    try {
      const img = await loadFileImage(file);
      const keepPng = file.type === "image/png" || file.type === "image/webp";
      const blob = await shrink(img, 4000, keepPng, 3.5 * 1024 * 1024);
      status("上傳中…");
      const j = await uploadBlob(blob, keepPng ? "image.png" : "image.jpg");
      await cacheImage(j.id);
      const pic = { type: "image", assetId: j.id, pixelWidth: j.width, pixelHeight: j.height, filters: [] };
      const slot = slotId && findLayer(slotId);
      if (slot) {
        const s = snapshot();
        const arr = curLayers();
        const crop = centerCrop(j.width, j.height, slot.widthMm / slot.heightMm);
        const l = { ...slot, ...pic, ...(crop ? { crop } : {}), ...(slot.shape !== "rect" ? { mask: slot.shape } : {}) };
        delete l.slot;
        delete l.shape;
        delete l.fill;
        arr[arr.indexOf(slot)] = l;
        selected = l.id;
        // 還有空的照片位置就直接選下一個，連續放比較快
        const next = arr.find((x) => x.slot);
        if (next) selected = next.id;
        tab = "";
        commit(s);
        status(next ? "已放入照片，請繼續放入下一張。" : "已放入照片。");
      } else {
        addLayer({ ...base(), ...pic, ...fitBox(j.width / j.height) });
        status(`已加入（${j.width} × ${j.height} 像素）`);
      }
    } catch (err) {
      status(err.message || "上傳失敗，請稍後再試。");
    }
  });
  function loadFileImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("無法開啟此圖片；iPhone 的 HEIC 檔請先於相簿轉存為 JPG 後再上傳。"));
      img.src = url;
    });
  }
  async function shrink(img, maxSide, png, maxBytes) {
    let side = Math.min(maxSide, Math.max(img.naturalWidth, img.naturalHeight));
    for (let tries = 0; tries < 6; tries++) {
      const k = side / Math.max(img.naturalWidth, img.naturalHeight);
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, png ? "image/png" : "image/jpeg", 0.92));
      if (blob.size <= maxBytes) return blob;
      side = Math.round(side * 0.8);
    }
    throw new Error("圖片檔案過大，請改用較小的圖片。");
  }
  const pending = new Map();
  function cacheImage(id) {
    if (pending.has(id)) return pending.get(id);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        draw();
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = fileUrl(id);
      images.set(id, img);
    });
    pending.set(id, p);
    return p;
  }
  async function uploadBlob(blob, name) {
    const fd = new FormData();
    fd.append("file", blob, name);
    fd.append("kind", "upload");
    const r = await fetch("/api/uploads", { method: "POST", body: fd });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "上傳失敗，請稍後再試。");
    return j;
  }

  // ───────── 去背 ─────────
  async function startCutout(l) {
    if (!window.DSCutout) return status("去背工具尚未載入，請重新整理頁面。");
    status("正在準備去背…");
    const cur = await cacheImage(l.assetId);
    const orig = l.origAssetId ? await cacheImage(l.origAssetId) : cur;
    status("");
    if (!cur) return status("無法開啟此圖片，請重新上傳。");
    const layerId = l.id;
    try {
      window.DSCutout.open({
        current: cur,
        original: orig || cur,
        onDone: async (blob) => {
          const j = await uploadBlob(blob, blob.type === "image/webp" ? "cutout.webp" : "cutout.png");
          await cacheImage(j.id);
          const t = findLayer(layerId);
          if (!t) return;
          const s = snapshot();
          if (!t.origAssetId) t.origAssetId = t.assetId;
          t.assetId = j.id;
          t.pixelWidth = j.width;
          t.pixelHeight = j.height;
          selected = t.id;
          status("已完成去背。");
          commit(s);
        },
      });
    } catch (err) {
      status("此圖片無法去背，請改用其他圖片。");
    }
  }
  async function undoCutout(l) {
    const img = await cacheImage(l.origAssetId);
    if (!img) return;
    const s = snapshot();
    l.assetId = l.origAssetId;
    delete l.origAssetId;
    l.pixelWidth = img.naturalWidth;
    l.pixelHeight = img.naturalHeight;
    commit(s);
  }

  // ───────── 視窗（貼圖、形狀、版型、QR code） ─────────
  function openDialog(title, render, onClick) {
    const dlg = document.createElement("dialog");
    dlg.className = "ds-stk";
    dlg.setAttribute("aria-label", title);
    const paint = () => {
      dlg.innerHTML = `<div class="ds-stk-head"><h2 class="fs-6 fw-bold mb-0">${title}</h2><button type="button" class="btn btn-sm btn-outline-secondary" data-close>關閉</button></div><div class="ds-stk-body">${render()}</div>`;
      dlg.dispatchEvent(new Event("painted"));
    };
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest("[data-close]")) return dlg.close();
      onClick(e, dlg, paint);
    });
    dlg.repaint = paint;
    dlg.addEventListener("close", () => dlg.remove());
    document.body.appendChild(dlg);
    paint();
    dlg.showModal();
    return dlg;
  }
  /** 分類＋分頁的選單；items 要有 category */
  function picker(title, items, cell, onPick, { per, hint, after }) {
    const cats = [...new Set(items.map((x) => x.category).filter(Boolean))];
    let cat = "";
    let pg = 0;
    let shown = [];
    const dlg = openDialog(
      title,
      () => {
        const list = items.filter((x) => !cat || x.category === cat);
        const pages = Math.max(1, Math.ceil(list.length / per));
        pg = Math.min(pg, pages - 1);
        shown = list.slice(pg * per, pg * per + per);
        return `${cats.length > 1 ? `<div class="kama-chips mb-2">${["", ...cats].map((c) => `<button type="button" class="ds-chip-link ${cat === c ? "on" : ""}" data-cat="${esc(c)}">${esc(c || "全部")}</button>`).join("")}</div>` : ""}
          <div class="row row-cols-3 row-cols-sm-${Math.min(7, Math.max(3, shown.length))} g-2">${shown.map((x, i) => `<div class="col"><button type="button" class="ds-stk-item w-100 h-100" data-pick="${i}">${cell(x, i)}<span>${esc(x.name)}</span></button></div>`).join("")}</div>
          ${pages > 1 ? `<div class="ds-stk-pager"><button type="button" class="btn btn-sm btn-outline-secondary" data-pg="-1" ${pg ? "" : "disabled"}>上一頁</button><span class="small">第 ${pg + 1}／${pages} 頁</span><button type="button" class="btn btn-sm btn-outline-secondary" data-pg="1" ${pg < pages - 1 ? "" : "disabled"}>下一頁</button></div>` : ""}<div class="small text-muted mt-2">${hint}</div>`;
      },
      (e, d, paint) => {
        const c = e.target.closest("[data-cat]");
        const p = e.target.closest("[data-pg]");
        const b = e.target.closest("[data-pick]");
        if (c) {
          cat = c.dataset.cat;
          pg = 0;
          paint();
        } else if (p) {
          pg += Number(p.dataset.pg);
          paint();
        } else if (b) {
          d.close();
          onPick(shown[Number(b.dataset.pick)]);
        }
      },
    );
    if (after) {
      const run = () => dlg.querySelectorAll("canvas[data-c]").forEach((c) => after(c, shown[Number(c.dataset.c)]));
      dlg.addEventListener("painted", run);
      run();
    }
    return dlg;
  }
  const small = () => window.innerWidth < 576;
  const openStickers = () =>
    picker("加入貼圖", stickers, (x) => `<img src="${esc(fileUrl(x.fileId))}" alt="" loading="lazy">`, async (x) => {
      await cacheImage(x.fileId);
      addLayer({ ...base(), type: "image", assetId: x.fileId, pixelWidth: x.width, pixelHeight: x.height, filters: [], ...fitBox(x.width / x.height, 0.35) });
    }, { per: small() ? 9 : 14, hint: "點選貼圖即可加入，之後可拖曳、縮放與旋轉。" });
  const shapeSvg = (id) => `<svg class="ds-shape-ic" viewBox="-4 -4 108 108" aria-hidden="true"><path d="${D.shapePath(id, 100, 100)}"/></svg>`;
  const openShapes = (replace) =>
    picker(replace ? "更換形狀" : "加入形狀", boot.shapes, (x) => shapeSvg(x.id), (x) => {
      const l = sel();
      if (replace && l) {
        const s = snapshot();
        l.shape = x.id;
        return commit(s);
      }
      addLayer({ ...base(), type: "shape", shape: x.id, fill: "#b45309", ...fitBox(x.id === "ribbon" ? 3 : x.id === "arrow" ? 1.5 : 1, 0.4) });
    }, { per: small() ? 15 : 14, hint: "加入後可更換顏色、加外框、重複鋪滿。" });

  // ───────── 版型 ─────────
  /** 把版型排進可印範圍（等比置中，留 4% 邊） */
  function buildTemplate(t, a) {
    const k = (Math.min(a.widthMm, a.heightMm) / 100) * 0.92;
    const X = (v) => a.widthMm / 2 + (v - 50) * k;
    const Y = (v) => a.heightMm / 2 + (v - 50) * k;
    return t.items.map((it) => {
      const b = { ...base(), cx: X(it.cx), cy: Y(it.cy), widthMm: it.w * k, heightMm: it.h * k, rotationDeg: it.rot || 0 };
      if (it.t === "slot") return { ...b, type: "shape", shape: it.shape, fill: "#e7e5e4", slot: true };
      if (it.t === "shape") return { ...b, type: "shape", shape: it.shape, fill: it.fill, ...(it.strokePct ? { borderColor: it.strokeColor, borderMm: it.strokePct * k } : {}) };
      const l = { ...b, type: "text", text: it.text, fontId: it.font, color: it.color, strokeColor: it.strokeColor || null, strokeEm: it.strokeEm || 0, arrange: it.bend ? "arc" : "horizontal", arcBend: it.bend || 0, letterSpacing: it.letterSpacing || 0, lineHeight: it.lineHeight || 1.2, bold: !!it.bold, align: "center" };
      const L = D.textLayout(l);
      const m = Math.min(b.widthMm / L.w, b.heightMm / L.h);
      return { ...l, widthMm: L.w * m, heightMm: L.h * m };
    });
  }
  const fonts4 = (layers) => Promise.all(layers.filter((l) => l.type === "text").map((l) => D.loadFont(l)));
  function paintThumb(c, t) {
    const a = { x: 0, y: 0, widthMm: 100, heightMm: 100, bleedMm: 0, noPrintZones: [] };
    const go = () => {
      const g = c.getContext("2d");
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      D.view(g, { layers: buildTemplate(t, a) }, c.width / 100, a, () => null);
    };
    go();
    fonts4(buildTemplate(t, a)).then(go);
  }
  const openTemplates = () =>
    picker("選擇版型", boot.templates, (x, i) => `<canvas data-c="${i}" width="220" height="220"></canvas>`, async (t) => {
      if ((curLayers().length || curDoc().background) && !(await window.dsAsk("套用版型將取代此面目前的內容；套用後仍可點選「復原」。", "套用版型"))) return;
      await fonts4(buildTemplate(t, area()));
      const s = snapshot();
      curDoc().layers = buildTemplate(t, area());
      delete curDoc().background;
      const slot = curLayers().find((l) => l.slot);
      selected = slot ? slot.id : null;
      tab = "";
      commit(s);
      status(slot ? "已套用版型，請放入照片。" : "已套用版型，點選文字即可修改。");
    }, { per: small() ? 6 : 14, hint: "套用後，文字、顏色與位置皆可修改；灰色區塊為照片位置。", after: paintThumb });

  // ───────── AI 生圖 ─────────
  // 產生中關掉視窗也不會白費：結果留在 made，重新開啟就看得到
  const ai = { text: "", style: boot.ai?.styles[0]?.id, clear: true, busy: false, err: "", made: [], dlg: null, paint: null };
  function openAi() {
    const keep = () => {
      const t = ai.dlg?.querySelector("textarea");
      if (t) ai.text = t.value;
    };
    const chip = (k, v, on, t) => `<button type="button" class="ds-chip-link ${on ? "on" : ""}" data-ai-${k}="${v}" aria-pressed="${on}">${t}</button>`;
    ai.dlg = openDialog(
      "AI 生圖",
      () => {
        const left = boot.ai.left;
        return `<form class="ds-ai"><label class="form-label" for="ds-ai-t">想要什麼圖案？</label>
          <textarea class="form-control" id="ds-ai-t" rows="2" maxlength="200" placeholder="例如：戴草帽的柴犬在吃西瓜">${esc(ai.text)}</textarea>
          <div class="ds-ai-l">風格</div><div class="kama-chips">${boot.ai.styles.map((s) => chip("style", s.id, s.id === ai.style, esc(s.name))).join("")}</div>
          <div class="ds-ai-l">背景</div><div class="kama-chips">${chip("bg", "1", ai.clear, "透明背景")}${chip("bg", "", !ai.clear, "完整畫面")}</div>
          <button class="btn btn-primary w-100 mt-3" ${ai.busy || left <= 0 ? "disabled" : ""}>${ai.busy ? `<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> 產生中，約需 10 至 60 秒…` : `產生圖片（今日尚餘 ${left} 次）`}</button>
          <div class="small text-danger mt-2" role="alert">${esc(ai.err)}</div>
          ${ai.made.length ? `<div class="ds-ai-l">產生的圖片，點選即可加入設計</div><div class="row row-cols-2 row-cols-sm-3 g-2 ds-ai-made">${ai.made.map((m, i) => `<div class="col"><button type="button" class="ds-stk-item w-100 h-100" data-ai-add="${i}"><img src="${esc(fileUrl(m.id))}" alt="第 ${ai.made.length - i} 張"><span>加入設計</span></button></div>`).join("")}</div>` : ""}
          <div class="small text-muted mt-2">${boot.ai.demo ? "原型以範例圖片示意，不會實際產生圖片。" : "描述將傳送至 Google 產生圖片，請勿填寫個人資料。"}請勿要求知名角色、品牌或真實人物。</div></form>`;
      },
      (e, d, paint) => {
        const s = e.target.closest("[data-ai-style]");
        const b = e.target.closest("[data-ai-bg]");
        const a = e.target.closest("[data-ai-add]");
        if (a) {
          const m = ai.made[Number(a.dataset.aiAdd)];
          keep();
          d.close();
          return void cacheImage(m.id).then(() => addLayer({ ...base(), type: "image", assetId: m.id, pixelWidth: m.width, pixelHeight: m.height, filters: [], ...fitBox(m.width / m.height) }));
        }
        if (!s && !b) return;
        keep();
        if (s) ai.style = s.dataset.aiStyle;
        else ai.clear = b.dataset.aiBg === "1";
        const sel = s ? `[data-ai-style="${ai.style}"]` : `[data-ai-bg="${ai.clear ? "1" : ""}"]`;
        paint();
        d.querySelector(sel).focus({ preventScroll: true });
      },
    );
    const dlg = ai.dlg;
    // 重畫整個視窗：借用 openDialog 的內容函式
    ai.paint = () => {
      if (!dlg.isConnected) return false;
      keep();
      dlg.repaint();
      return true;
    };
    dlg.addEventListener("close", keep);
    dlg.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (ai.busy) return;
      keep();
      ai.err = ai.text.trim().length < 2 ? "請先輸入圖案的描述。" : "";
      if (ai.err) return ai.paint();
      ai.busy = true;
      ai.paint();
      try {
        const r = await fetch("/api/ai-image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: ai.text, style: ai.style, transparent: ai.clear }) });
        const j = await r.json();
        if (typeof j.left === "number") boot.ai.left = j.left;
        if (!r.ok) throw new Error(j.error);
        ai.made.unshift({ id: j.id, width: j.width, height: j.height });
      } catch (err) {
        ai.err = err instanceof SyntaxError || err instanceof TypeError ? "連線中斷，請稍後再試。" : err.message;
      }
      ai.busy = false;
      if (ai.dlg.isConnected) {
        ai.paint();
        ai.dlg.querySelector(ai.err ? "[role=alert]" : ".ds-ai-made")?.scrollIntoView({ block: "nearest" });
      } else status(ai.err || "圖片已產生，請點選「AI 生圖」查看。");
    });
  }

  // ───────── 手繪：畫完存成透明圖片加入，可再縮放、旋轉 ─────────
  function openDraw() {
    let color = "#111827", width = 14, erase = false;
    const strokes = [];
    const dlg = openDialog(
      "手繪",
      () => `<canvas class="ds-draw" width="1200" height="1200" aria-label="手繪畫布"></canvas><div class="ds-sws">${COLORS.map((c) => `<button type="button" class="ds-sw ${c === color ? "on" : ""}" style="background:${c}" data-dc="${c}" aria-label="顏色 ${c}"></button>`).join("")}<label class="ds-sw-custom">自訂<input type="color" data-dcc value="${color}" aria-label="自訂顏色"></label></div>
        <div class="ds-range"><label for="ds-dw">筆刷粗細</label><output></output><input type="range" class="form-range" id="ds-dw" min="4" max="80" value="${width}"></div><div class="ds-btns mt-2"><button type="button" class="btn btn-outline-secondary" data-de aria-pressed="false">橡皮擦</button><button type="button" class="btn btn-outline-secondary" data-du>復原一筆</button><button type="button" class="btn btn-primary" data-dok>加入設計</button></div><div class="small text-danger mt-1" role="alert"></div>`,
      async (e, d) => {
        const c = e.target.closest("[data-dc]");
        const eb = d.querySelector("[data-de]");
        const mode = (v) => { erase = v; eb.setAttribute("aria-pressed", v); eb.classList.toggle("active", v); };
        if (c) { color = c.dataset.dc; mode(false); d.querySelectorAll("[data-dc]").forEach((x) => x.classList.toggle("on", x === c)); }
        else if (e.target.closest("[data-de]")) mode(!erase);
        else if (e.target.closest("[data-du]")) { strokes.pop(); paint(); }
        else if (e.target.closest("[data-dok]")) {
          const box = bounds();
          if (!box) return (d.querySelector("[role=alert]").textContent = "尚未畫上任何內容。");
          e.target.disabled = true;
          try {
            const o = document.createElement("canvas");
            o.width = box.w;
            o.height = box.h;
            o.getContext("2d").drawImage(cv, -box.x, -box.y);
            const j = await uploadBlob(await new Promise((r) => o.toBlob(r, "image/png")), "draw.png");
            await cacheImage(j.id);
            d.close();
            addLayer({ ...base(), type: "image", assetId: j.id, pixelWidth: j.width, pixelHeight: j.height, filters: [], ...fitBox(j.width / j.height) });
          } catch (err) {
            d.querySelector("[role=alert]").textContent = err.message || "加入失敗，請稍後再試。";
            e.target.disabled = false;
          }
        }
      },
    );
    const cv = dlg.querySelector(".ds-draw");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const paint = () => {
      g.clearRect(0, 0, 1200, 1200);
      g.lineCap = g.lineJoin = "round";
      for (const s of strokes) {
        g.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
        g.strokeStyle = s.color;
        g.lineWidth = s.width;
        g.beginPath();
        s.pts.forEach(([x, y], i) => { const n = s.pts[i + 1]; if (!i) { g.moveTo(x, y); g.lineTo(x + 0.1, y); } else if (n) g.quadraticCurveTo(x, y, (x + n[0]) / 2, (y + n[1]) / 2); else g.lineTo(x, y); });
        g.stroke();
      }
      g.globalCompositeOperation = "source-over";
    };
    /** 畫到的範圍（去掉四周空白） */
    function bounds() {
      const d = g.getImageData(0, 0, 1200, 1200).data;
      let x0 = 1200, y0 = 1200, x1 = -1, y1 = -1;
      for (let y = 0; y < 1200; y++) for (let x = 0; x < 1200; x++) if (d[(y * 1200 + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    }
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 1200, ((e.clientY - r.top) / r.height) * 1200]; };
    let cur = null;
    cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); cur = { color, width, erase, pts: [pt(e)] }; strokes.push(cur); paint(); });
    cv.addEventListener("pointermove", (e) => { if (!cur) return; cur.pts.push(pt(e)); paint(); });
    for (const t of ["pointerup", "pointercancel"]) cv.addEventListener(t, () => (cur = null));
    dlg.addEventListener("input", (e) => { if (e.target.id === "ds-dw") width = Number(e.target.value); if ("dcc" in e.target.dataset) color = e.target.value; });
  }

  // ───────── QR code ─────────
  function openQr() {
    const dlg = openDialog(
      "加入 QR code",
      () => `<form><label class="form-label" for="ds-qr-t">網址或文字</label><input class="form-control" id="ds-qr-t" maxlength="200" placeholder="例如：https://example.com" required><div class="small text-danger mt-1" role="alert"></div><div class="small text-muted mt-1 mb-3">印製後無法更改內容，請先確認網址正確；建議印製寬度至少 2 公分。</div><button class="btn btn-primary">加入 QR code</button></form>`,
      () => {},
    );
    dlg.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const text = dlg.querySelector("#ds-qr-t").value.trim();
      if (!text || !window.DSQr.matrix(text)) return (dlg.querySelector("[role=alert]").textContent = "內容過長，請縮短後再試。");
      dlg.close();
      addLayer({ ...base(), type: "qr", text, color: "#111111", bg: "#ffffff", ...fitBox(1, 0.35) });
    });
  }

  // ───────── 裁切 ─────────
  async function openCrop(l) {
    const img = await cacheImage(l.assetId);
    if (!img) return status("無法開啟此圖片，請重新上傳。");
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    const lock = l.mask && l.mask !== "rounded" ? l.widthMm / l.heightMm : 0;
    let ratio = lock;
    let c = { ...(l.crop || { x: 0, y: 0, width: 1, height: 1 }) };
    const k0 = l.widthMm / (c.width * W); // 每個原圖像素幾 mm，裁切後維持不變
    const presets = [["自由", 0], ["1:1", 1], ["4:3", 4 / 3], ["3:4", 3 / 4], ["16:9", 16 / 9]];
    const dlg = openDialog(
      "裁切圖片",
      () => `${lock ? `<div class="small text-muted mb-2">已設定照片外形，裁切比例維持不變。</div>` : `<div class="kama-chips mb-2">${presets.map(([t, r]) => `<button type="button" class="ds-chip-link ${r === ratio ? "on" : ""}" data-r="${r}">${t}</button>`).join("")}</div>`}
        <div class="ds-crop"><img src="${esc(img.src)}" alt="" draggable="false"><div class="ds-crop-box"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div>
        <div class="d-flex gap-2 mt-3 flex-wrap"><button type="button" class="btn btn-primary" data-ok>套用裁切</button><button type="button" class="btn btn-outline-secondary" data-full>使用整張圖片</button></div>`,
      (e, d, paint) => {
        const r = e.target.closest("[data-r]");
        if (r) {
          ratio = Number(r.dataset.r);
          if (ratio) c = centerCrop(W, H, ratio) || { x: 0, y: 0, width: 1, height: 1 };
          paint();
          place();
        } else if (e.target.closest("[data-full]")) {
          c = (lock && centerCrop(W, H, lock)) || { x: 0, y: 0, width: 1, height: 1 };
          place();
        } else if (e.target.closest("[data-ok]")) {
          const s = snapshot();
          l.widthMm = c.width * W * k0;
          l.heightMm = c.height * H * k0;
          if (c.width > 0.999 && c.height > 0.999) delete l.crop;
          else l.crop = { ...c };
          d.close();
          commit(s);
        }
      },
    );
    const place = () => {
      const b = dlg.querySelector(".ds-crop-box").style;
      b.left = `${c.x * 100}%`;
      b.top = `${c.y * 100}%`;
      b.width = `${c.width * 100}%`;
      b.height = `${c.height * 100}%`;
    };
    place();
    let g = null;
    dlg.addEventListener("pointerdown", (e) => {
      const box = e.target.closest(".ds-crop-box");
      if (!box) return;
      e.preventDefault();
      g = { h: e.target.dataset.h || "", x: e.clientX, y: e.clientY, c: { ...c }, r: dlg.querySelector(".ds-crop").getBoundingClientRect(), id: e.pointerId };
      box.setPointerCapture(e.pointerId);
    });
    dlg.addEventListener("pointermove", (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = (e.clientX - g.x) / g.r.width;
      const dy = (e.clientY - g.y) / g.r.height;
      const o = g.c;
      if (!g.h) {
        c.x = Math.min(1 - o.width, Math.max(0, o.x + dx));
        c.y = Math.min(1 - o.height, Math.max(0, o.y + dy));
        return place();
      }
      const west = g.h[1] === "w";
      const north = g.h[0] === "n";
      const maxW = west ? o.x + o.width : 1 - o.x;
      const maxH = north ? o.y + o.height : 1 - o.y;
      let w = Math.min(maxW, Math.max(0.08, o.width + (west ? -dx : dx)));
      let h = Math.min(maxH, Math.max(0.08, o.height + (north ? -dy : dy)));
      if (ratio) {
        h = (w * W) / ratio / H;
        if (h > maxH) {
          h = maxH;
          w = (h * H * ratio) / W;
        }
      }
      c = { x: west ? o.x + o.width - w : o.x, y: north ? o.y + o.height - h : o.y, width: w, height: h };
      place();
    });
    const up = () => (g = null);
    dlg.addEventListener("pointerup", up);
    dlg.addEventListener("pointercancel", up);
  }
  function setMask(l, id) {
    if (!id || id === "rounded") {
      if (id) l.mask = id;
      else delete l.mask;
      return;
    }
    l.mask = id;
    // 外形是正方形的框：從目前範圍中央裁成正方形，圖不會變形
    const c = l.crop || { x: 0, y: 0, width: 1, height: 1 };
    const pw = c.width * l.pixelWidth;
    const ph = c.height * l.pixelHeight;
    const side = Math.min(pw, ph);
    const width = side / l.pixelWidth;
    const height = side / l.pixelHeight;
    l.crop = { x: c.x + (c.width - width) / 2, y: c.y + (c.height - height) / 2, width, height };
    l.widthMm = l.heightMm = Math.min(l.widthMm, l.heightMm);
  }

  // ───────── 工具列 ─────────
  const NAME = { image: "圖片", text: "文字", shape: "形狀", qr: "QR code" };
  const nameOf = (l) => (l.slot ? "照片位置" : l.type === "text" ? `文字：${l.text.replace(/\n/g, " ").slice(0, 10)}` : l.type === "shape" ? `形狀：${boot.shapes.find((x) => x.id === l.shape)?.name || ""}` : NAME[l.type]);
  function toolsFor(l) {
    if (!l)
      return [
        cfg.editor.allowUpload && ["upload", ic("upload"), "上傳照片"],
        boot.ai && ["ai", sv("ai"), "AI 生圖"],
        ["addtext", sv("text"), "文字"],
        stickers.length && ["stickers", ic("star"), "貼圖"],
        ["shapes", sv("shape"), "形狀"],
        cfg.editor.allowUpload && ["draw", ic("edit"), "手繪"],
        ["templates", ic("layout"), "版型"],
        ["bg", sv("fill"), "底色"],
        ["qr", sv("qr"), "QR code"],
      ].filter(Boolean);
    if (l.slot) return [["slot", ic("upload"), "放入照片"], ["mask", sv("shape"), "外形"], ["pos", sv("pos"), "位置"]];
    if (l.type === "text") return [["content", ic("edit"), "內容"], ["font", sv("font"), "字型"], ["color", sv("fill"), "顏色"], ["arrange", sv("arrange"), "排列"], ["fx", sv("fx"), "效果"], ["pos", sv("pos"), "位置"]];
    if (l.type === "image") return [["crop", sv("crop"), "裁切"], ["cutout", sv("cut"), "去背"], ["mask", sv("shape"), "外形"], ["adjust", sv("adjust"), "調色"], ["border", sv("border"), "外框"], ["tile", sv("tile"), "重複"], ["pos", sv("pos"), "位置"]];
    if (l.type === "shape") return [["swap", sv("shape"), "換形狀"], ["color", sv("fill"), "顏色"], ["border", sv("border"), "外框"], ["tile", sv("tile"), "重複"], ["pos", sv("pos"), "位置"]];
    return [["content", ic("edit"), "內容"], ["color", sv("fill"), "顏色"], ["pos", sv("pos"), "位置"]];
  }
  // 一鍵濾鏡：都由既有的調色項目組成，印刷檔也畫得出來
  const LOOKS = [["原圖", []], ["明亮", [["brightness", 1.12], ["saturation", 1.1]]], ["鮮豔", [["contrast", 1.1], ["saturation", 1.45]]], ["柔和", [["brightness", 1.1], ["contrast", 0.82], ["saturation", 0.85]]], ["日系", [["brightness", 1.18], ["contrast", 0.88], ["saturation", 0.75]]], ["底片", [["contrast", 1.16], ["saturation", 0.78], ["brightness", 0.96]]], ["濃郁", [["contrast", 1.28], ["saturation", 1.2], ["brightness", 0.94]]], ["復古", [["sepia", 1], ["contrast", 0.95]]], ["黑白", [["grayscale", 1]]], ["高反差", [["grayscale", 1], ["contrast", 1.5]]]];
  const DEFAULT_TAB = { text: "content", image: "adjust", shape: "color", qr: "content" };
  const curTab = () => {
    const l = sel();
    return tab || (l ? (l.slot ? "slot" : DEFAULT_TAB[l.type]) : "");
  };
  function renderTools() {
    const l = sel();
    const on = curTab();
    $(".ds-tools-head").innerHTML = l ? `<b>${esc(nameOf(l))}</b><button type="button" class="btn btn-sm btn-outline-secondary" data-tool="done">完成，返回工具</button>` : `<b>設計工具</b>`;
    $(".ds-tools").innerHTML = toolsFor(l)
      .map(([id, icon, name]) =>
        id === "upload"
          ? `<div class="col"><label class="ds-tool w-100 h-100" tabindex="0">${icon}<span>${name}</span><input type="file" accept="image/jpeg,image/png,image/webp" hidden class="ds-up"></label></div>`
          : `<div class="col"><button type="button" class="ds-tool w-100 h-100 ${id === on ? "on" : ""}" data-tool="${id}" ${id === on ? 'aria-pressed="true"' : ""}>${icon}<span>${name}</span></button></div>`,
      )
      .join("");
  }
  const addText = () => {
    const l = { ...base(), type: "text", text: "輸入文字", fontId: "sans", color: "#111827", strokeColor: null, strokeEm: 0, arrange: "horizontal", arcBend: 0, letterSpacing: 0, lineHeight: 1.2, bold: false, align: "center" };
    Object.assign(l, fitBox(textAspect(l), 0.6));
    addLayer(l);
    const t = $(".ds-props textarea");
    // 電腦直接進入輸入；手機不自動彈鍵盤，免得畫面被推走
    if (window.matchMedia("(pointer: fine)").matches && t) {
      t.focus({ preventScroll: true });
      t.select();
    }
  };
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tool]");
    if (!b) return;
    const id = b.dataset.tool;
    const l = sel();
    status("");
    toWork();
    const act = { done: () => select(null), addtext: addText, stickers: openStickers, shapes: () => openShapes(false), swap: () => openShapes(true), templates: openTemplates, qr: openQr, ai: openAi, draw: openDraw, crop: () => openCrop(l), cutout: () => startCutout(l) }[id];
    if (act) return void act();
    tab = tab === id && !l ? "" : id;
    renderTools();
    renderProps(true);
    renderLayers();
  });

  /** 手機：開始用工具時，把設計畫面捲到最上面固定住，工具剛好在下面 */
  function toWork() {
    if (window.innerWidth >= 992) return;
    const top = parseFloat(getComputedStyle($(".ds-ed-pin")).top) || 0;
    const y = root.getBoundingClientRect().top + window.scrollY - top;
    if (Math.abs(window.scrollY - y) > 4) window.scrollTo({ top: y, behavior: "smooth" });
  }

  // ───────── 工具內容 ─────────
  const range = (k, label, min, max, step, v, fmt) => `<div class="ds-range"><label for="p-${k}">${label}</label><output data-out="${k}">${fmt ? fmt(v) : ""}</output><input type="range" class="form-range" id="p-${k}" min="${min}" max="${max}" step="${step}" data-k="${k}" value="${v}"></div>`;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const swatches = (k, v, none) =>
    `<div class="ds-sws" role="group">${none ? `<button type="button" class="ds-sw ds-sw-none ${v == null ? "on" : ""}" data-sw="" data-swk="${k}" aria-label="${none}">${none}</button>` : ""}${COLORS.map((c) => `<button type="button" class="ds-sw ${c === v ? "on" : ""}" style="background:${c}" data-sw="${c}" data-swk="${k}" aria-label="顏色 ${c}"></button>`).join("")}<label class="ds-sw-custom">自訂<input type="color" data-k="${k}" value="${v || "#b45309"}" aria-label="自訂顏色"></label></div>`;
  const chips = (k, v, opts) => `<div class="kama-chips">${opts.map(([id, t]) => `<button type="button" class="ds-chip-link ${id === v ? "on" : ""}" data-set="${k}" data-v="${id}" aria-pressed="${id === v}">${t}</button>`).join("")}</div>`;
  const btn = (act, t, cls = "btn-outline-secondary", dis) => `<button type="button" class="btn btn-sm ${cls}" data-act="${act}" ${dis ? "disabled" : ""}>${t}</button>`;
  const maxBorder = (l) => Math.min(l.widthMm, l.heightMm) * 0.2;

  const PANEL = {
    slot: () => `<label class="btn btn-primary w-100">從相簿選擇照片<input type="file" accept="image/jpeg,image/png,image/webp" hidden class="ds-up"></label><div class="small text-muted mt-2">照片將自動裁切為此位置的形狀，放入後可再調整。</div>`,
    content: (l) =>
      l.type === "qr"
        ? `<label class="form-label" for="p-qr">網址或文字</label><input class="form-control" id="p-qr" data-k="text" maxlength="200" value="${esc(l.text)}"><div class="small text-muted mt-1">印製後無法更改，請先確認內容正確；目前寬度 ${(l.widthMm / 10).toFixed(1)} 公分，建議至少 2 公分。</div>`
        : `<label class="form-label" for="p-text">文字內容</label><textarea class="form-control" id="p-text" data-k="text" rows="2" maxlength="120">${esc(l.text)}</textarea><div class="small text-muted mt-1">按 Enter 可換行；弧形文字會合併為一行。</div>`,
    font: (l) => `<div class="row row-cols-2 row-cols-md-4 row-cols-lg-2 g-2">${cfg.editor.fonts.map((f) => `<div class="col"><button type="button" class="ds-font w-100 h-100 ${f.id === l.fontId ? "on" : ""}" data-set="fontId" data-v="${f.id}" aria-pressed="${f.id === l.fontId}"><span style='font-family:${f.css}'>${f.latin ? "Hello 12" : "文字 Abc"}</span><small>${esc(f.name)}${f.latin ? "（英數）" : ""}</small></button></div>`).join("")}</div>`,
    color: (l) =>
      l.type === "qr"
        ? `<div class="form-label">圖樣顏色</div>${swatches("color", l.color)}<div class="form-label mt-3">背景</div>${swatches("bg", l.bg, "透明")}<div class="small text-muted mt-2">圖樣須比背景深，手機才能掃描。</div>`
        : swatches(l.type === "text" ? "color" : "fill", l.type === "text" ? l.color : l.fill, l.type === "shape" ? "無" : ""),
    arrange: (l) => `${chips("arrange", l.arrange, [["horizontal", "橫排"], ["vertical", "直排"], ["arc", "弧形"]])}
      ${l.arrange === "arc" ? range("arcBend", "彎曲", -1, 1, 0.02, l.arcBend, pct) : l.arrange === "horizontal" ? `<div class="mt-2">${chips("align", l.align || "center", [["left", "靠左"], ["center", "置中"], ["right", "靠右"]])}</div>` : ""}
      ${range("letterSpacing", "字距", -0.05, 0.6, 0.01, l.letterSpacing || 0, pct)}${l.arrange === "arc" ? "" : range("lineHeight", "行距", 0.9, 2, 0.05, l.lineHeight || 1.2, (v) => Number(v).toFixed(2))}`,
    fx: (l) => `<label class="ds-chip mb-2"><input type="checkbox" data-k="bold" ${l.bold ? "checked" : ""}><span>粗體</span></label>
      ${range("strokeEm", "外框粗細", 0, 0.2, 0.01, l.strokeEm || 0, pct)}${l.strokeEm ? swatches("strokeColor", l.strokeColor || "#ffffff") : ""}
      ${range("shadowEm", "陰影距離", 0, 0.2, 0.01, l.shadowEm || 0, pct)}${l.shadowEm ? swatches("shadowColor", l.shadowColor || "#6b7280") : ""}`,
    mask: (l) => {
      const cur = l.slot ? l.shape : l.mask || "";
      const list = [{ id: l.slot ? "rect" : "", name: "原形", d: 1 }, ...boot.shapes.filter((x) => x.mask)];
      return `<div class="row row-cols-5 g-2">${list.map((x) => `<div class="col"><button type="button" class="ds-stk-item w-100 h-100 ${x.id === cur ? "on" : ""}" data-set="${l.slot ? "shape" : "mask"}" data-v="${x.id}" aria-pressed="${x.id === cur}">${shapeSvg(x.id || "rect")}<span>${x.name}</span></button></div>`).join("")}</div>`;
    },
    adjust: (l) => {
      const fs = cfg.editor.filters;
      const val = (k) => l.filters.find((f) => f.kind === k)?.value ?? 1;
      const has = (k) => l.filters.some((f) => f.kind === k);
      const same = (x) => JSON.stringify(x) === JSON.stringify(l.filters.map((f) => [f.kind, f.value ?? 1]));
      return `<div class="row row-cols-5 g-2 mb-3">${LOOKS.map(([n, x], i) => `<div class="col"><button type="button" class="ds-look w-100 h-100 ${same(x) ? "on" : ""}" data-act="look${i}" aria-pressed="${same(x)}"><canvas width="96" height="96" data-look="${i}"></canvas><span>${n}</span></button></div>`).join("")}</div>${l.origAssetId ? `<div class="mb-2">${btn("uncut", "還原去背前的圖片")}</div>` : ""}<div class="d-flex flex-wrap gap-2 align-items-center mb-1">${fs.filter((f) => f === "grayscale" || f === "sepia").map((f) => `<label class="ds-chip"><input type="checkbox" data-filter="${f}" ${has(f) ? "checked" : ""}><span>${FILTER_LABEL[f]}</span></label>`).join("")}${btn("nofilter", "還原原色", "btn-outline-secondary", !l.filters.length)}</div>
        ${fs.filter((f) => ["brightness", "contrast", "saturation"].includes(f)).map((f) => `<div class="ds-range"><label for="p-${f}">${FILTER_LABEL[f]}</label><output data-out="${f}">${pct(val(f))}</output><input type="range" class="form-range" id="p-${f}" min="0.3" max="1.7" step="0.02" data-filter="${f}" value="${val(f)}"></div>`).join("")}
        <div class="small text-muted">解析度約 <span data-live="dpi">${live(l, "dpi")}</span> dpi（建議 ${area().minDpi} 以上）</div>`;
    },
    border: (l) => `${range("borderPct", "外框粗細", 0, 1, 0.02, (l.borderMm || 0) / maxBorder(l), pct)}${swatches("borderColor", l.borderColor || "#ffffff")}`,
    tile: (l) => `${chips("tile", l.tile?.style || "", [["", "不重複"], ["grid", "整齊"], ["brick", "左右交錯"], ["half", "上下交錯"], ["mirror", "鏡射"]])}
      ${l.tile ? `${range("tileGap", "間距", 0, 1, 0.02, Math.min(1, l.tile.gapMm / l.widthMm), pct)}${range("tileSize", "大小", 0.05, 0.6, 0.01, Math.min(0.6, l.widthMm / area().widthMm), pct)}` : `<div class="small text-muted mt-2">選擇排法後，此圖案將重複鋪滿整個可印範圍。</div>`}`,
    pos: (l) => {
      const arr = curLayers();
      const i = arr.indexOf(l);
      return `<div class="ds-btns">${btn("cx", "左右置中")}${btn("cy", "上下置中")}${btn("fit", "放到最大")}${btn("flipX", "左右翻轉")}${btn("flipY", "上下翻轉")}${btn("up", "上移一層", undefined, i === arr.length - 1)}${btn("down", "下移一層", undefined, i === 0)}${views.length > 1 ? btn("copyview", `複製到${esc(views[(viewIdx + 1) % views.length].name)}`) : ""}</div>
        <div class="row g-2 mt-1"><div class="col-6"><label class="form-label" for="p-w">寬度（公分）</label><input class="form-control" id="p-w" type="number" inputmode="decimal" step="0.1" min="0.3" data-num="w" value="${(l.widthMm / 10).toFixed(1)}"></div><div class="col-6"><label class="form-label" for="p-r">角度（度）</label><input class="form-control" id="p-r" type="number" inputmode="decimal" step="1" data-num="r" value="${Math.round(l.rotationDeg)}"></div></div>
        ${range("opacity", "不透明度", 0.1, 1, 0.05, l.opacity, pct)}<div class="small text-muted">大小 <span data-live="size">${live(l, "size")}</span></div>`;
    },
    bg: () => `<div class="form-label">可印範圍底色</div>${swatches("background", curDoc().background ?? null, "無")}<div class="small text-muted mt-2">底色將印滿整個可印範圍；選「無」則保留商品原本的顏色。</div>`,
  };
  let propsKey = "";
  /** 圖層清單固定顯示；選取後，工具列換成該圖層的工具 */
  function renderLayers() {
    const pic = (l) => (l.type === "image" ? `<img src="${esc(fileUrl(l.assetId))}" alt="">` : l.type === "shape" ? shapeSvg(l.shape) : l.type === "qr" ? "QR" : "字");
    const arr = curLayers();
    $(".ds-lybox").innerHTML = window.DSLayers.html([{ key: "", items: [...arr].reverse().map((l) => ({ id: l.id, hidden: l.hidden, name: nameOf(l), edit: true, pic: pic(l) })) }], selected) + (arr.length && views.length > 1 ? `<div class="mt-2">${btn("copyall", `整面複製到${esc(views[(viewIdx + 1) % views.length].name)}`)}</div>` : "");
  }
  function renderProps(force) {
    const l = sel();
    const t = curTab();
    const el = $(".ds-props");
    const key = `${selected}|${t}`;
    if (!force && key === propsKey && el.contains(document.activeElement) && document.activeElement.matches("input,textarea")) return renderLive();
    propsKey = key;
    el.innerHTML = t && PANEL[t] ? PANEL[t](l) : `<div class="text-muted small">請選擇工具加入內容；點選畫面上的圖片或文字即可調整。</div>`;
    // 一鍵濾鏡的小預覽
    const img = l && images.get(l.assetId);
    if (img?.naturalWidth) for (const c of el.querySelectorAll("[data-look]")) {
      const g = c.getContext("2d", { willReadFrequently: true });
      const m = Math.min(img.naturalWidth, img.naturalHeight);
      g.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, 96, 96);
      const d = g.getImageData(0, 0, 96, 96);
      D.applyFilters(d.data, LOOKS[Number(c.dataset.look)][1].map(([kind, value]) => ({ kind, value })));
      g.putImageData(d, 0, 0);
    }
  }
  function live(l, k) {
    if (k === "size") return `${(l.widthMm / 10).toFixed(1)} × ${(l.heightMm / 10).toFixed(1)} 公分`;
    if (k === "dpi") return Math.floor(Math.min((l.pixelWidth * (l.crop?.width ?? 1)) / (l.widthMm / MM_PER_IN), (l.pixelHeight * (l.crop?.height ?? 1)) / (l.heightMm / MM_PER_IN)));
    return "";
  }
  function renderLive() {
    const l = sel();
    if (!l) return;
    root.querySelectorAll("[data-live]").forEach((x) => (x.textContent = live(l, x.dataset.live)));
    const set = (n, v) => {
      const x = root.querySelector(`[data-num=${n}]`);
      if (x && x !== document.activeElement) x.value = v;
    };
    set("w", (l.widthMm / 10).toFixed(1));
    set("r", Math.round(l.rotationDeg));
  }

  /** 改一個屬性；文字會影響外框大小的屬性，字級維持不變 */
  function setProp(l, k, v) {
    if (k === "background") {
      if (v) curDoc().background = v;
      else delete curDoc().background;
      return;
    }
    if (!l) return;
    if (l.type === "text" && ["text", "fontId", "arrange", "arcBend", "letterSpacing", "lineHeight", "bold", "align", "strokeEm", "shadowEm"].includes(k)) {
      if (k === "text" && !v.trim()) return;
      changeText(l, () => {
        l[k] = v;
        if (k === "arrange" && v === "arc" && !l.arcBend) l.arcBend = 0.3;
        if (k === "strokeEm" && v > 0 && !l.strokeColor) l.strokeColor = "#ffffff";
        if (k === "shadowEm" && v > 0 && !l.shadowColor) l.shadowColor = "#6b7280";
      });
      ensureFont(l, true);
    } else if (k === "mask") setMask(l, v);
    else if (k === "borderPct") {
      if (v > 0) Object.assign(l, { borderMm: v * maxBorder(l), borderColor: l.borderColor || "#ffffff" });
      else delete l.borderMm;
    } else if (k === "borderColor") Object.assign(l, { borderColor: v, borderMm: l.borderMm || maxBorder(l) * 0.2 });
    else if (k === "tile") {
      if (!v) delete l.tile;
      else {
        if (!l.tile) resize(l, plain(l), Math.min(1, (area().widthMm * 0.22) / l.widthMm));
        l.tile = { style: v, gapMm: l.tile ? l.tile.gapMm : l.widthMm * 0.2 };
      }
    } else if (k === "tileGap") l.tile.gapMm = v * l.widthMm;
    else if (k === "tileSize") {
      const g = l.tile.gapMm / l.widthMm;
      resize(l, plain(l), (v * area().widthMm) / l.widthMm);
      l.tile.gapMm = g * l.widthMm;
    } else if (k === "text" && !(v.trim() && window.DSQr.matrix(v.trim()))) return;
    else l[k] = v;
    delete l.rasterAssetId;
  }
  let propStart = null;
  const props = $(".ds-props");
  props.addEventListener("input", (e) => {
    const t = e.target;
    const l = sel();
    if (!t.dataset.k && !t.dataset.filter && !t.dataset.num) return;
    if (!propStart) propStart = snapshot();
    if (t.dataset.num) {
      const v = Number(t.value);
      if (!l || !Number.isFinite(v) || t.value === "") return;
      if (t.dataset.num === "w" && v >= 0.3) resize(l, plain(l), (v * 10) / l.widthMm);
      if (t.dataset.num === "r") l.rotationDeg = norm(v);
      delete l.rasterAssetId;
      renderLive();
    } else if (t.dataset.k) {
      const v = t.type === "range" ? Number(t.value) : t.type === "checkbox" ? t.checked : t.value;
      setProp(l, t.dataset.k, v);
    } else {
      const k = t.dataset.filter;
      l.filters = l.filters.filter((f) => f.kind !== k);
      if (t.type === "checkbox" ? t.checked : Number(t.value) !== 1) l.filters.push(t.type === "checkbox" ? { kind: k } : { kind: k, value: Number(t.value) });
    }
    const out = t.type === "range" && props.querySelector(`[data-out="${t.dataset.k || t.dataset.filter}"]`);
    if (out) out.textContent = t.dataset.k === "lineHeight" ? Number(t.value).toFixed(2) : pct(Number(t.value));
    draw();
    scheduleSave();
  });
  props.addEventListener("change", (e) => {
    if (e.target.matches(".ds-up") || !propStart) return;
    const s = propStart;
    propStart = null;
    // 外框、陰影從 0 拉開後要多出顏色選項；文字輸入中則不重畫，免得游標跳掉
    if (!e.target.matches("textarea")) document.activeElement?.blur?.();
    commit(s);
  });
  $(".ds-lybox").addEventListener("click", (e) => { if (!e.target.closest('[data-act="copyall"]')) return; const s = snapshot(); doAct("copyall", sel()); commit(s); });
  window.DSLayers.bind($(".ds-lybox"), {
    // 工具列就是該圖層的設定；手機捲到工具列
    edit(id) { selected = id; tab = ""; refresh(false); toWork(); },
    select(id) { selected = id; refresh(false); },
    toggle(id) { const s = snapshot(), l = findLayer(id); if (l.hidden) delete l.hidden; else l.hidden = true; commit(s); },
    remove(id) { const s = snapshot(); curDoc().layers = curLayers().filter((x) => x.id !== id); if (selected === id) selected = null; commit(s); },
    order(_, ids) { const s = snapshot(); curDoc().layers = [...ids].reverse().map(findLayer); commit(s); },
  });
  props.addEventListener("click", (e) => {
    const l = sel();
    const set = e.target.closest("[data-set]");
    const sw = e.target.closest("[data-swk]");
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!set && !sw && !act) return;
    if (act === "uncut") return void undoCutout(l);
    const s = snapshot();
    if (set) setProp(l, set.dataset.set, set.dataset.v);
    else if (sw) setProp(l, sw.dataset.swk, sw.dataset.sw || null);
    else doAct(act, l);
    commit(s);
  });
  function swapLayer(l, d) {
    const arr = curLayers();
    const i = arr.indexOf(l);
    if (arr[i + d]) [arr[i], arr[i + d]] = [arr[i + d], arr[i]];
  }
  /** 換到另一面：位置依可印範圍的比例換算 */
  function toOther(l) {
    const a = area();
    const b = views[(viewIdx + 1) % views.length].printArea;
    const k = Math.min(b.widthMm / a.widthMm, b.heightMm / a.heightMm);
    const c = { ...plain(l), id: uid(), cx: b.widthMm / 2 + (l.cx - a.widthMm / 2) * k, cy: b.heightMm / 2 + (l.cy - a.heightMm / 2) * k };
    resize(c, plain(c), k);
    if (c.tile) c.tile.gapMm *= k;
    if (k !== 1) delete c.rasterAssetId;
    return c;
  }
  function doAct(act, l) {
    const a = area();
    const other = views.length > 1 && doc.views.find((v) => v.viewId === views[(viewIdx + 1) % views.length].id);
    if (act === "cx") l.cx = a.widthMm / 2;
    else if (act === "cy") l.cy = a.heightMm / 2;
    else if (act === "fit") {
      const f = fitBox(l.widthMm / l.heightMm, 1);
      resize(l, plain(l), f.widthMm / l.widthMm);
      Object.assign(l, { cx: f.cx, cy: f.cy, rotationDeg: 0 });
    } else if (act === "flipX") l.flipX = !l.flipX;
    else if (act === "flipY") l.flipY = !l.flipY;
    else if (act === "up") swapLayer(l, 1);
    else if (act === "down") swapLayer(l, -1);
    else if (act === "nofilter") l.filters = [];
    else if (/^look\d+$/.test(act)) l.filters = LOOKS[Number(act.slice(4))][1].map(([kind, value]) => ({ kind, value }));
    else if (act === "copyview") {
      other.layers.push(toOther(l));
      status(`已複製到${views[(viewIdx + 1) % views.length].name}。`);
    } else if (act === "copyall") {
      other.layers.push(...curLayers().map(toOther));
      if (curDoc().background) other.background = curDoc().background;
      status(`已複製到${views[(viewIdx + 1) % views.length].name}。`);
    }
    if (l) delete l.rasterAssetId;
  }

  $(".ds-variant")?.addEventListener("change", (e) => {
    variantId = e.target.value;
    scheduleSave();
  });

  function refresh(save = true) {
    renderViewTabs();
    renderTools();
    renderProps(true);
    renderLayers();
    $(".ds-start").hidden = curLayers().length > 0 || !!curDoc().background;
    $(".ds-undo").disabled = !undo.length;
    $(".ds-redo").disabled = !redo.length;
    for (const l of curLayers()) ensureFont(l, false);
    draw();
    renderIssues();
    if (save) scheduleSave();
  }

  // ───────── 加入購物車：先把文字、QR code 依印刷解析度畫成透明 PNG 上傳 ─────────
  async function rasterize(l, dpi) {
    if (l.type === "text") {
      await D.loadFont(l);
      l.widthMm = l.heightMm * textAspect(l);
    }
    const k = Math.min(1, 5000 / Math.max((l.widthMm / MM_PER_IN) * dpi, (l.heightMm / MM_PER_IN) * dpi));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round((l.widthMm / MM_PER_IN) * dpi * k));
    c.height = Math.max(1, Math.round((l.heightMm / MM_PER_IN) * dpi * k));
    const g = c.getContext("2d");
    if (l.type === "text") D.drawText(g, l, c.width, c.height);
    else window.DSQr.draw(g, l, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/png"));
    const fd = new FormData();
    fd.append("file", blob, "text.png");
    fd.append("kind", "text_raster");
    const r = await fetch("/api/uploads", { method: "POST", body: fd });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "文字處理失敗，請稍後再試。");
    l.rasterAssetId = j.id;
  }
  $(".ds-cart").addEventListener("click", async () => {
    const b = $(".ds-cart");
    if (b.disabled) return;
    if (!ready && !saveTimer) { $(".ds-saved").textContent = "設計尚未完成，請先依上方說明調整。"; if ($(".ds-cart2").offsetParent) $(".ds-issues").scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    b.disabled = $(".ds-cart2").disabled = true;
    b.textContent = $(".ds-cart2").textContent = "處理中…";
    clearTimeout(saveTimer);
    try {
      for (const vd of doc.views) {
        const pv = views.find((v) => v.id === vd.viewId);
        for (const l of vd.layers) if ((l.type === "text" || l.type === "qr") && !l.rasterAssetId) await rasterize(l, pv.printArea.printDpi);
      }
      const r = await fetch(`/api/designs/${boot.designId}/cart`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc, variantId, cart: boot.cartItem, qty: Number($(".ds-qty").value) || 1 }) });
      const j = await r.json();
      if (!r.ok) {
        lastIssues = j.issues || [{ level: "error", message: j.error || "無法加入購物車" }];
        renderIssues();
        throw new Error("請先修正上方標示「須修正」的項目。");
      }
      location.href = j.next;
    } catch (e) {
      $(".ds-saved").textContent = e.message;
      b.disabled = $(".ds-cart2").disabled = false;
      b.textContent = $(".ds-cart2").textContent = document.getElementById("ds-editor")?.dataset.cart || "加入購物車";
      renderIssues();
      if ($(".ds-cart2").offsetParent) $(".ds-issues").scrollIntoView({ block: "center", behavior: "smooth" });
    }
  });
  $(".ds-cart2").addEventListener("click", () => $(".ds-cart").click());

  // ───────── 開始 ─────────
  for (const vd of doc.views) for (const l of vd.layers) if (l.type === "image") cacheImage(l.assetId);
  loadBlank();
  refresh(false);
  save();
};
if (document.getElementById("ds-boot")) window.__dsMountPrint();
