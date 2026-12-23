/* DIY 工作室：疊圖設計器（帆布袋等平面印刷）。不用外部套件；單位一律 mm，畫面上換算成像素。 */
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
  const MM_PER_IN = 25.4;
  const FONTS = Object.fromEntries(cfg.editor.fonts.map((f) => [f.id, f]));
  const FILTER_LABEL = { grayscale: "黑白", sepia: "復古", brightness: "亮度", contrast: "對比", saturation: "鮮豔度" };

  // ───────── 狀態 ─────────
  const doc = boot.doc && boot.doc.mode === "print" ? boot.doc : { mode: "print", views: [] };
  for (const v of views) if (!doc.views.find((x) => x.viewId === v.id)) doc.views.push({ viewId: v.id, printAreaId: v.printArea.id, layers: [] });
  let viewIdx = 0;
  let selected = null; // 圖層 id
  let variantId = doc.variantId || (boot.variants.find((v) => !v.soldOut) || {}).id || null;
  const undo = [];
  const redo = [];
  const images = new Map(); // assetId → HTMLImageElement

  const curView = () => views[viewIdx];
  const curDoc = () => doc.views.find((x) => x.viewId === curView().id);
  const curLayers = () => curDoc().layers;
  const findLayer = (id) => curLayers().find((l) => l.id === id) || null;
  const uid = () => "L" + Math.random().toString(36).slice(2, 10);

  // ───────── 畫面 ─────────
  root.innerHTML = `
  <div class="ds-ed">
    <div class="ds-ed-stage ds-ed-pin">
      <div class="ds-ed-views kama-chips" role="tablist"></div>
      <div class="ds-ed-canvas-wrap"><canvas class="ds-ed-canvas" aria-label="設計畫面"></canvas></div>
      <div class="ds-ed-hint small text-muted">拖曳可移動，拖曳四角可縮放，拖曳上方圓點可旋轉；觸控裝置可用兩指縮放與旋轉。</div>
    </div>
    <div class="ds-ed-side">
      <div class="ds-panel">
        <div class="d-flex gap-2 flex-wrap">
          ${cfg.editor.allowUpload ? `<label class="btn btn-outline-primary mb-0">上傳圖片<input type="file" accept="image/jpeg,image/png,image/webp" hidden class="ds-up"></label>` : ""}
          ${stickers.length ? `<button class="btn btn-outline-primary ds-add-sticker" type="button">加入貼圖</button>` : ""}
          <button class="btn btn-outline-primary ds-add-text" type="button">加入文字</button>
          <button class="btn btn-outline-secondary ds-undo" type="button">復原</button>
          <button class="btn btn-outline-secondary ds-redo" type="button">重做</button>
        </div>
        <div class="ds-up-status small text-muted mt-2" aria-live="polite"></div>
      </div>
      <div class="ds-panel ds-props"></div>
      <div class="ds-panel"><h2 class="ds-h3">圖層</h2><div class="ds-layers"></div></div>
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
  if (boot.variants.length && variantId) $(".ds-variant").value = variantId;

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  // ───────── 視角分頁 ─────────
  function renderViewTabs() {
    $(".ds-ed-views").innerHTML = views
      .map((v, i) => {
        const n = doc.views.find((x) => x.viewId === v.id).layers.length;
        return `<button type="button" class="ds-chip-link ${i === viewIdx ? "on" : ""}" data-i="${i}" role="tab" aria-selected="${i === viewIdx}">${esc(v.name)}${n ? `（${n}）` : ""}</button>`;
      })
      .join("");
  }
  $(".ds-ed-views").addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (!b) return;
    viewIdx = Number(b.dataset.i);
    selected = null;
    loadBlank();
    refresh();
  });

  // ───────── 畫布大小與換算 ─────────
  let scale = 1; // 畫面像素 / mm
  let blankImg = null;
  function fit() {
    const wrap = $(".ds-ed-canvas-wrap");
    const v = curView();
    const w = Math.max(240, wrap.clientWidth);
    // 手機：畫面固定在上方（調整時一直看得到），所以高度只用螢幕的三分之一多一點
    const narrow = window.innerWidth < 992;
    const maxH = narrow ? Math.max(200, window.innerHeight * 0.36) : Math.max(320, window.innerHeight * 0.72);
    scale = Math.min(w / v.blankWidthMm, maxH / v.blankHeightMm);
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = `${v.blankWidthMm * scale}px`;
    canvas.style.height = `${v.blankHeightMm * scale}px`;
    canvas.width = Math.round(v.blankWidthMm * scale * dpr);
    canvas.height = Math.round(v.blankHeightMm * scale * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function loadBlank() {
    const v = curView();
    blankImg = null;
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
  const area = () => curView().printArea;
  const toPx = (xMm, yMm) => [(area().x + xMm) * scale, (area().y + yMm) * scale];

  // ───────── 文字 ─────────
  const fontCss = (l, px) => `${px}px ${(FONTS[l.fontId] || FONTS.sans).css}`;
  /** 量文字在 100px 字級下的寬高比，用來決定文字框比例 */
  function textAspect(l) {
    const m = document.createElement("canvas").getContext("2d");
    m.font = fontCss(l, 100);
    const chars = Array.from(l.text);
    if (l.arrange === "vertical") return 100 / (chars.length * 110);
    const w = Math.max(...l.text.split("\n").map((line) => m.measureText(line).width), 10);
    if (l.arrange === "arc") {
      const a = arcMetrics(l);
      return a.w / a.h;
    }
    return w / 120;
  }
  /** 弧形文字在 100px 字級下的外框（寬、高） */
  function arcMetrics(l) {
    const m = document.createElement("canvas").getContext("2d");
    m.font = fontCss(l, 100);
    const T = Math.max(10, m.measureText(l.text.replace(/\n/g, "")).width);
    const A = Math.max(0.05, Math.abs(l.arcBend) * Math.PI * 0.9);
    const r = T / A;
    return { w: 2 * r * Math.sin(Math.min(A, Math.PI) / 2) + 110, h: r * (1 - Math.cos(Math.min(A, Math.PI) / 2)) + 130 };
  }
  /** 在 (0,0)～(w,h) 的框裡畫文字；畫面和印刷檔用同一個函式 */
  function drawText(c, l, w, h) {
    const chars = Array.from(l.text);
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.lineJoin = "round";
    const stroke = l.strokeColor && l.strokeWidthMm > 0;
    const paint = (s, x, y) => {
      if (stroke) {
        c.strokeStyle = l.strokeColor;
        c.lineWidth = (l.strokeWidthMm / l.heightMm) * h * 2;
        c.strokeText(s, x, y);
      }
      c.fillStyle = l.color;
      c.fillText(s, x, y);
    };
    if (l.arrange === "vertical") {
      const size = Math.min(w, h / chars.length / 1.1);
      c.font = fontCss(l, size);
      chars.forEach((ch, i) => paint(ch, w / 2, (i + 0.5) * (h / chars.length)));
      return;
    }
    if (l.arrange === "arc" && Math.abs(l.arcBend) > 0.02) {
      const m = arcMetrics(l);
      const size = 100 * Math.min(w / m.w, h / m.h);
      c.font = fontCss(l, size);
      const widths = chars.map((ch) => c.measureText(ch).width);
      const total = widths.reduce((a, b) => a + b, 0) || 1;
      const A = Math.abs(l.arcBend) * Math.PI * 0.9;
      const r = total / A;
      const up = l.arcBend > 0;
      const cx = w / 2;
      const cy = up ? size * 0.6 + r : h - size * 0.6 - r;
      let acc = 0;
      chars.forEach((ch, i) => {
        const th = -A / 2 + ((acc + widths[i] / 2) / total) * A;
        acc += widths[i];
        c.save();
        c.translate(cx + r * Math.sin(th), up ? cy - r * Math.cos(th) : cy + r * Math.cos(th));
        c.rotate(up ? th : -th);
        paint(ch, 0, 0);
        c.restore();
      });
      return;
    }
    const lines = l.text.split("\n");
    const size = h / lines.length / 1.2;
    c.font = fontCss(l, size);
    const maxW = Math.max(...lines.map((s) => c.measureText(s).width), 1);
    c.save();
    c.translate(w / 2, 0);
    c.scale(Math.min(1, w / maxW), 1);
    lines.forEach((s, i) => paint(s, 0, (i + 0.5) * (h / lines.length)));
    c.restore();
  }

  // ───────── 畫 ─────────
  function filterCss(l) {
    if (l.type !== "image" || !l.filters.length) return "none";
    return l.filters
      .map((f) => (f.kind === "grayscale" ? "grayscale(1)" : f.kind === "sepia" ? "sepia(1)" : f.kind === "brightness" ? `brightness(${f.value})` : f.kind === "contrast" ? `contrast(${f.value})` : `saturate(${f.value})`))
      .join(" ");
  }
  function drawLayer(c, l, s) {
    c.save();
    c.translate(l.cx * s, l.cy * s);
    c.rotate((l.rotationDeg * Math.PI) / 180);
    c.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1);
    c.globalAlpha = l.opacity;
    const w = l.widthMm * s;
    const h = l.heightMm * s;
    if (l.type === "image") {
      const img = images.get(l.assetId);
      if (img && img.complete) {
        c.filter = filterCss(l);
        c.drawImage(img, -w / 2, -h / 2, w, h);
        c.filter = "none";
      } else {
        c.fillStyle = "rgba(0,0,0,.08)";
        c.fillRect(-w / 2, -h / 2, w, h);
      }
    } else {
      c.translate(-w / 2, -h / 2);
      drawText(c, l, w, h);
    }
    c.restore();
  }
  const HANDLE = 10;
  function draw() {
    const v = curView();
    const W = v.blankWidthMm * scale;
    const H = v.blankHeightMm * scale;
    ctx.clearRect(0, 0, W, H);
    if (blankImg) ctx.drawImage(blankImg, 0, 0, W, H);
    else {
      ctx.fillStyle = "#efe8dc";
      ctx.fillRect(0, 0, W, H);
    }
    const a = area();
    // 圖層（裁在印刷區＋出血範圍內，跟成品一樣）
    ctx.save();
    ctx.beginPath();
    ctx.rect((a.x - a.bleedMm) * scale, (a.y - a.bleedMm) * scale, (a.widthMm + 2 * a.bleedMm) * scale, (a.heightMm + 2 * a.bleedMm) * scale);
    ctx.clip();
    ctx.translate(a.x * scale, a.y * scale);
    for (const l of curLayers()) drawLayer(ctx, l, scale);
    ctx.restore();
    // 印刷區框、禁印區
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "rgba(180,83,9,.85)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(a.x * scale, a.y * scale, a.widthMm * scale, a.heightMm * scale);
    ctx.setLineDash([]);
    for (const z of a.noPrintZones) {
      const [x, y] = toPx(z.x, z.y);
      ctx.fillStyle = "rgba(220,38,38,.18)";
      ctx.fillRect(x, y, z.width * scale, z.height * scale);
      ctx.strokeStyle = "rgba(220,38,38,.7)";
      ctx.strokeRect(x, y, z.width * scale, z.height * scale);
    }
    ctx.restore();
    // 選取框
    const l = selected && findLayer(selected);
    if (l) {
      const corners = cornersPx(l);
      ctx.save();
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      for (const [x, y] of corners) {
        ctx.beginPath();
        ctx.rect(x - HANDLE / 2, y - HANDLE / 2, HANDLE, HANDLE);
        ctx.fill();
        ctx.stroke();
      }
      const [rx, ry] = rotHandlePx(l);
      const [tx, ty] = [(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2];
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ry, HANDLE / 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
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
  function rotHandlePx(l) {
    const rad = (l.rotationDeg * Math.PI) / 180;
    const d = l.heightMm / 2 + 24 / scale;
    return toPx(l.cx + d * Math.sin(rad), l.cy - d * Math.cos(rad));
  }

  // ───────── 滑鼠與觸控 ─────────
  const pointers = new Map();
  let drag = null;
  function eventMm(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / scale - area().x, (e.clientY - r.top) / scale - area().y];
  }
  function hit(l, xMm, yMm) {
    const rad = (-l.rotationDeg * Math.PI) / 180;
    const dx = xMm - l.cx;
    const dy = yMm - l.cy;
    const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    return Math.abs(lx) <= l.widthMm / 2 && Math.abs(ly) <= l.heightMm / 2;
  }
  const near = (a, b, tol) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    const r = canvas.getBoundingClientRect();
    const px = [e.clientX - r.left, e.clientY - r.top];
    const tol = e.pointerType === "touch" ? 22 : 10;
    const l = selected && findLayer(selected);
    if (pointers.size === 2 && l) {
      const [a, b] = [...pointers.values()];
      drag = { mode: "pinch", start: snapshot(), dist: Math.hypot(a[0] - b[0], a[1] - b[1]), ang: Math.atan2(b[1] - a[1], b[0] - a[0]), w: l.widthMm, h: l.heightMm, rot: l.rotationDeg };
      return;
    }
    if (l) {
      if (near(px, rotHandlePx(l), tol)) {
        drag = { mode: "rotate", start: snapshot(), id: l.id };
        return;
      }
      const ci = cornersPx(l).findIndex((c) => near(px, c, tol));
      if (ci >= 0) {
        const [mx, my] = eventMm(e);
        drag = { mode: "scale", start: snapshot(), id: l.id, d0: Math.hypot(mx - l.cx, my - l.cy), w: l.widthMm, h: l.heightMm };
        return;
      }
    }
    const [xm, ym] = eventMm(e);
    const top = [...curLayers()].reverse().find((x) => hit(x, xm, ym));
    selected = top ? top.id : null;
    if (top) drag = { mode: "move", start: snapshot(), id: top.id, ox: xm - top.cx, oy: ym - top.cy };
    refresh(false);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (!drag) return;
    const l = findLayer(selected);
    if (!l) return;
    if (drag.mode === "pinch" && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const k = Math.hypot(a[0] - b[0], a[1] - b[1]) / drag.dist;
      l.widthMm = Math.max(3, drag.w * k);
      l.heightMm = Math.max(3, drag.h * k);
      l.rotationDeg = norm(drag.rot + ((Math.atan2(b[1] - a[1], b[0] - a[0]) - drag.ang) * 180) / Math.PI);
    } else {
      const [xm, ym] = eventMm(e);
      if (drag.mode === "move") {
        l.cx = xm - drag.ox;
        l.cy = ym - drag.oy;
        snapCenter(l);
      } else if (drag.mode === "scale") {
        const k = Math.max(0.05, Math.hypot(xm - l.cx, ym - l.cy) / Math.max(1, drag.d0));
        l.widthMm = Math.max(3, drag.w * k);
        l.heightMm = Math.max(3, drag.h * k);
      } else if (drag.mode === "rotate") {
        let deg = (Math.atan2(xm - l.cx, -(ym - l.cy)) * 180) / Math.PI;
        for (const snap of [0, 90, 180, 270, 360]) if (Math.abs(norm(deg) - snap) < 3) deg = snap;
        l.rotationDeg = norm(deg);
      }
    }
    if (l.type === "text") delete l.rasterAssetId;
    draw();
    renderProps();
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (drag && pointers.size === 0) {
      if (JSON.stringify(drag.start) !== JSON.stringify(doc.views)) commit(drag.start);
      drag = null;
    }
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  const norm = (d) => ((Math.round(d * 10) / 10) % 360 + 360) % 360;
  function snapCenter(l) {
    const a = area();
    if (Math.abs(l.cx - a.widthMm / 2) < 3 / scale * 3) l.cx = a.widthMm / 2;
    if (Math.abs(l.cy - a.heightMm / 2) < 3 / scale * 3) l.cy = a.heightMm / 2;
  }

  // 鍵盤：方向鍵微調、Delete 刪除
  onWin("keydown", (e) => {
    if (!root.isConnected || document.querySelector("dialog[open]")) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
    const l = selected && findLayer(selected);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      e.shiftKey ? doRedo() : doUndo();
      return;
    }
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
    }
  });

  // ───────── 復原、儲存 ─────────
  const snapshot = () => JSON.parse(JSON.stringify(doc.views));
  function commit(before) {
    undo.push(before);
    if (undo.length > 60) undo.shift();
    redo.length = 0;
    refresh();
  }
  function doUndo() {
    if (!undo.length) return;
    redo.push(snapshot());
    doc.views = undo.pop();
    if (selected && !findLayer(selected)) selected = null;
    refresh();
  }
  function doRedo() {
    if (!redo.length) return;
    undo.push(snapshot());
    doc.views = redo.pop();
    refresh();
  }
  $(".ds-undo").addEventListener("click", doUndo);
  $(".ds-redo").addEventListener("click", doRedo);

  let saveTimer = null;
  let lastIssues = [];
  function scheduleSave() {
    clearTimeout(saveTimer);
    $(".ds-saved").textContent = "儲存中…";
    saveTimer = setTimeout(save, 700);
  }
  async function save() {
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
    $(".ds-issues").innerHTML = lastIssues
      .filter((i) => i.code !== "empty" || curLayers().length === 0)
      .map((i) => (i.code === "empty" ? `<div class="text-muted">${esc(i.message)}</div>` : `<div class="${i.level === "error" ? "text-danger" : "text-warning-emphasis"}"><b>${i.level === "error" ? "須修正：" : "提醒："}</b>${esc(i.message)}</div>`))
      .join("");
  }

  // ───────── 圖層 ─────────
  function addLayer(l) {
    const s = snapshot();
    curLayers().push(l);
    selected = l.id;
    commit(s);
  }
  function removeLayer(id) {
    const s = snapshot();
    curDoc().layers = curLayers().filter((x) => x.id !== id);
    if (selected === id) selected = null;
    commit(s);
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

  // 上傳：先在瀏覽器縮小（長邊最多 4000px、檔案 3.5 MB 內），再送伺服器
  $(".ds-up")?.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const status = $(".ds-up-status");
    status.textContent = "圖片處理中…";
    try {
      const img = await loadFileImage(file);
      const keepPng = file.type === "image/png" || file.type === "image/webp";
      const blob = await shrink(img, 4000, keepPng, 3.5 * 1024 * 1024);
      status.textContent = "上傳中…";
      const fd = new FormData();
      fd.append("file", blob, keepPng ? "image.png" : "image.jpg");
      fd.append("kind", "upload");
      const r = await fetch("/api/uploads", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "上傳失敗，請稍後再試。");
      await cacheImage(j.id);
      addLayer({ id: uid(), type: "image", assetId: j.id, pixelWidth: j.width, pixelHeight: j.height, filters: [], rotationDeg: 0, flipX: false, flipY: false, opacity: 1, ...fitBox(j.width / j.height) });
      status.textContent = `已加入（${j.width} × ${j.height} 像素）`;
    } catch (err) {
      status.textContent = err.message || "上傳失敗，請稍後再試。";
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

  // ───────── 貼圖 ─────────
  $(".ds-add-sticker")?.addEventListener("click", () => {
    const cats = [...new Set(stickers.map((x) => x.category).filter(Boolean))];
    const dlg = document.createElement("dialog");
    dlg.className = "ds-stk";
    dlg.setAttribute("aria-label", "貼圖");
    let cat = "";
    let pg = 0;
    const per = window.innerWidth < 576 ? 9 : 14;
    const render = () => {
      const list = stickers.filter((x) => !cat || x.category === cat);
      const pages = Math.max(1, Math.ceil(list.length / per));
      pg = Math.min(pg, pages - 1);
      dlg.innerHTML = `<div class="ds-stk-head"><h2 class="ds-h2 mb-0">加入貼圖</h2><button type="button" class="btn btn-sm btn-outline-secondary" data-close>關閉</button></div>
        <div class="ds-stk-body">${cats.length > 1 ? `<div class="kama-chips mb-2"><button type="button" class="ds-chip-link ${cat ? "" : "on"}" data-cat="">全部</button>${cats.map((c) => `<button type="button" class="ds-chip-link ${cat === c ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
        <div class="ds-stk-grid">${list
          .slice(pg * per, pg * per + per)
          .map((x) => `<button type="button" class="ds-stk-item" data-stk="${esc(x.id)}"><img src="${esc(fileUrl(x.fileId))}" alt="" loading="lazy"><span class="small">${esc(x.name)}</span></button>`)
          .join("")}</div>${pages > 1 ? `<div class="ds-stk-pager"><button type="button" class="btn btn-sm btn-outline-secondary" data-pg="-1" ${pg ? "" : "disabled"}>上一頁</button><span class="small">第 ${pg + 1}／${pages} 頁</span><button type="button" class="btn btn-sm btn-outline-secondary" data-pg="1" ${pg < pages - 1 ? "" : "disabled"}>下一頁</button></div>` : ""}<div class="small text-muted mt-2">點選貼圖即可加入，之後可拖曳、縮放與旋轉。</div></div>`;
    };
    dlg.addEventListener("click", async (e) => {
      if (e.target === dlg || e.target.closest("[data-close]")) return dlg.close();
      const c = e.target.closest("[data-cat]");
      if (c) {
        cat = c.dataset.cat;
        pg = 0;
        return render();
      }
      const p = e.target.closest("[data-pg]");
      if (p) {
        pg += Number(p.dataset.pg);
        return render();
      }
      const b = e.target.closest("[data-stk]");
      if (!b) return;
      const x = stickers.find((k) => k.id === b.dataset.stk);
      dlg.close();
      await cacheImage(x.fileId);
      addLayer({ id: uid(), type: "image", assetId: x.fileId, pixelWidth: x.width, pixelHeight: x.height, filters: [], rotationDeg: 0, flipX: false, flipY: false, opacity: 1, ...fitBox(x.width / x.height, 0.35) });
      canvas.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    dlg.addEventListener("close", () => dlg.remove());
    render();
    document.body.appendChild(dlg);
    dlg.showModal();
  });

  // ───────── 去背 ─────────
  async function startCutout(l) {
    const status = $(".ds-up-status");
    if (!window.DSCutout) return (status.textContent = "去背工具尚未載入，請重新整理頁面。");
    status.textContent = "正在準備去背…";
    const cur = await cacheImage(l.assetId);
    const orig = l.origAssetId ? await cacheImage(l.origAssetId) : cur;
    status.textContent = "";
    if (!cur) return (status.textContent = "無法開啟此圖片，請重新上傳。");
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
          status.textContent = "已完成去背。";
          commit(s);
        },
      });
    } catch (err) {
      status.textContent = "此圖片無法去背，請改用其他圖片。";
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

  $(".ds-add-text").addEventListener("click", () => {
    const l = { id: uid(), type: "text", text: "輸入文字", fontId: "sans", color: "#1f2937", strokeColor: null, strokeWidthMm: 0, arrange: "horizontal", arcBend: 0, rotationDeg: 0, flipX: false, flipY: false, opacity: 1 };
    Object.assign(l, fitBox(textAspect(l), 0.5));
    addLayer(l);
  });

  // ───────── 屬性面板 ─────────
  function renderProps() {
    const l = selected && findLayer(selected);
    const el = $(".ds-props");
    if (!l) {
      el.innerHTML = `<div class="text-muted small">請點選畫面上的圖片或文字以進行調整。</div>`;
      return;
    }
    if (el.dataset.for === l.id && el.contains(document.activeElement)) {
      // 正在輸入時只更新數字
      el.querySelectorAll("[data-live]").forEach((x) => (x.textContent = live(l, x.dataset.live)));
      return;
    }
    el.dataset.for = l.id;
    const filters = cfg.editor.filters;
    const has = (k) => l.filters?.find((f) => f.kind === k);
    el.innerHTML = `<h2 class="ds-h3">${l.type === "image" ? "圖片" : "文字"}</h2>
      ${
        l.type === "text"
          ? `<textarea class="form-control mb-2" data-k="text" rows="2" maxlength="60">${esc(l.text)}</textarea>
        <div class="row g-2 mb-2"><div class="col-6"><select class="form-select" data-k="fontId">${cfg.editor.fonts.map((f) => `<option value="${f.id}" ${l.fontId === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></div>
        <div class="col-6"><select class="form-select" data-k="arrange"><option value="horizontal">橫排</option><option value="vertical" ${l.arrange === "vertical" ? "selected" : ""}>直排</option><option value="arc" ${l.arrange === "arc" ? "selected" : ""}>弧形</option></select></div>
        <div class="col-4"><label class="small">顏色</label><input type="color" class="form-control form-control-color w-100" data-k="color" value="${l.color}"></div>
        <div class="col-4"><label class="small">描邊</label><input type="color" class="form-control form-control-color w-100" data-k="strokeColor" value="${l.strokeColor || "#ffffff"}"></div>
        <div class="col-4"><label class="small">描邊粗細</label><input type="range" class="form-range" min="0" max="3" step="0.1" data-k="strokeWidthMm" value="${l.strokeWidthMm}"></div>
        ${l.arrange === "arc" ? `<div class="col-12"><label class="small">彎曲</label><input type="range" class="form-range" min="-1" max="1" step="0.05" data-k="arcBend" value="${l.arcBend}"></div>` : ""}</div>`
          : `<div class="d-flex flex-wrap gap-2 mb-2"><button type="button" class="btn btn-sm btn-outline-primary" data-act="cutout">去背</button>${l.origAssetId ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-act="uncut">還原為原圖</button>` : ""}</div>
        <div class="small text-muted mb-2">解析度約 <span data-live="dpi">${live(l, "dpi")}</span> dpi（建議 ${area().minDpi} 以上）</div>
        ${filters.length ? `<div class="kama-chips mb-2">${filters.filter((f) => f === "grayscale" || f === "sepia").map((f) => `<label class="ds-chip"><input type="checkbox" data-filter="${f}" ${has(f) ? "checked" : ""}><span>${FILTER_LABEL[f]}</span></label>`).join("")}</div>` : ""}
        ${filters.filter((f) => ["brightness", "contrast", "saturation"].includes(f)).map((f) => `<label class="small">${FILTER_LABEL[f]}</label><input type="range" class="form-range" min="0.3" max="1.7" step="0.05" data-filter="${f}" value="${has(f)?.value ?? 1}">`).join("")}`
      }
      <label class="small">透明度</label><input type="range" class="form-range" min="0.1" max="1" step="0.05" data-k="opacity" value="${l.opacity}">
      <div class="small text-muted mb-2">大小 <span data-live="size">${live(l, "size")}</span>・角度 <span data-live="rot">${live(l, "rot")}</span></div>
      <div class="d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-sm btn-outline-secondary" data-act="center">置中</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-act="fit">填滿印刷區</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-act="rot0">角度歸零</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-act="flipX">左右翻轉</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-act="flipY">上下翻轉</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-act="up">上移一層</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-act="down">下移一層</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-act="dup">複製</button>
        <button type="button" class="btn btn-sm btn-outline-danger" data-act="del">刪除</button>
      </div>`;
  }
  function live(l, k) {
    if (k === "size") return `${(l.widthMm / 10).toFixed(1)} × ${(l.heightMm / 10).toFixed(1)} 公分`;
    if (k === "rot") return `${Math.round(l.rotationDeg)}°`;
    if (k === "dpi") return Math.floor(Math.min(l.pixelWidth / (l.widthMm / MM_PER_IN), l.pixelHeight / (l.heightMm / MM_PER_IN)));
    return "";
  }
  let propStart = null;
  $(".ds-props").addEventListener("focusin", () => (propStart = snapshot()));
  $(".ds-props").addEventListener("input", (e) => {
    const l = findLayer(selected);
    if (!l) return;
    const t = e.target;
    if (!propStart) propStart = snapshot();
    if (t.dataset.k) {
      const k = t.dataset.k;
      const v = t.type === "range" ? Number(t.value) : t.value;
      if (k === "strokeColor") l.strokeColor = v;
      else l[k] = v;
      if (k === "strokeWidthMm" && v > 0 && !l.strokeColor) l.strokeColor = "#ffffff";
      if (l.type === "text" && ["text", "fontId", "arrange", "arcBend"].includes(k)) {
        if (!l.text.trim()) return;
        const h = l.arrange === "vertical" ? l.heightMm : l.heightMm;
        const asp = textAspect(l);
        if (l.arrange === "vertical") l.heightMm = Math.min(l.widthMm / asp, area().heightMm * 1.2);
        l.widthMm = l.heightMm * asp;
        void h;
      }
    } else if (t.dataset.filter) {
      const k = t.dataset.filter;
      l.filters = (l.filters || []).filter((f) => f.kind !== k);
      if (t.type === "checkbox" ? t.checked : Number(t.value) !== 1) l.filters.push(t.type === "checkbox" ? { kind: k } : { kind: k, value: Number(t.value) });
    }
    if (l.type === "text") delete l.rasterAssetId;
    draw();
    if (t.dataset.k === "arrange") {
      $(".ds-props").dataset.for = "";
      renderProps();
    }
    scheduleSave();
  });
  $(".ds-props").addEventListener("change", () => {
    if (propStart) commit(propStart);
    propStart = null;
  });
  $(".ds-props").addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    const l = findLayer(selected);
    if (!act || !l) return;
    if (act === "cutout") return void startCutout(l);
    if (act === "uncut") return void undoCutout(l);
    const s = snapshot();
    const a = area();
    const arr = curLayers();
    const i = arr.indexOf(l);
    if (act === "center") Object.assign(l, { cx: a.widthMm / 2, cy: a.heightMm / 2 });
    else if (act === "fit") Object.assign(l, fitBox(l.widthMm / l.heightMm, 1), { rotationDeg: 0 });
    else if (act === "rot0") l.rotationDeg = 0;
    else if (act === "flipX") l.flipX = !l.flipX;
    else if (act === "flipY") l.flipY = !l.flipY;
    else if (act === "up" && i < arr.length - 1) [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
    else if (act === "down" && i > 0) [arr[i], arr[i - 1]] = [arr[i - 1], arr[i]];
    else if (act === "dup") {
      const c = { ...JSON.parse(JSON.stringify(l)), id: uid(), cx: l.cx + 8, cy: l.cy + 8 };
      arr.push(c);
      selected = c.id;
    } else if (act === "del") {
      removeLayer(l.id);
      return;
    }
    if (l.type === "text") delete l.rasterAssetId;
    $(".ds-props").dataset.for = "";
    commit(s);
  });

  function renderLayers() {
    const arr = curLayers();
    $(".ds-layers").innerHTML = arr.length
      ? [...arr]
          .reverse()
          .map((l) => `<button type="button" class="ds-line w-100 text-start ${l.id === selected ? "on" : ""}" data-id="${l.id}">${l.type === "image" ? "圖片" : `文字：${esc(l.text.slice(0, 12))}`}</button>`)
          .join("")
      : `<div class="text-muted small">此面尚未加入任何內容。</div>`;
  }
  $(".ds-layers").addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]");
    if (!b) return;
    selected = b.dataset.id;
    refresh(false);
  });

  $(".ds-variant")?.addEventListener("change", (e) => {
    variantId = e.target.value;
    scheduleSave();
  });

  function refresh(save = true) {
    renderViewTabs();
    renderLayers();
    $(".ds-props").dataset.for = "";
    renderProps();
    draw();
    renderIssues();
    if (save) scheduleSave();
  }

  // ───────── 加入購物車：先把文字依印刷解析度畫成透明 PNG 上傳 ─────────
  $(".ds-cart").addEventListener("click", async () => {
    const btn = $(".ds-cart");
    if (btn.disabled) return;
    btn.disabled = true;
    const old = btn.textContent;
    btn.textContent = "處理中…";
    try {
      for (const vd of doc.views) {
        const pv = views.find((v) => v.id === vd.viewId);
        for (const l of vd.layers) {
          if (l.type !== "text" || l.rasterAssetId) continue;
          const dpi = pv.printArea.printDpi;
          let w = Math.round((l.widthMm / MM_PER_IN) * dpi);
          let h = Math.round((l.heightMm / MM_PER_IN) * dpi);
          const k = Math.min(1, 6000 / Math.max(w, h));
          w = Math.max(1, Math.round(w * k));
          h = Math.max(1, Math.round(h * k));
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          drawText(c.getContext("2d"), l, w, h);
          const blob = await new Promise((r) => c.toBlob(r, "image/png"));
          const fd = new FormData();
          fd.append("file", blob, "text.png");
          fd.append("kind", "text_raster");
          const r = await fetch("/api/uploads", { method: "POST", body: fd });
          const j = await r.json();
          if (!r.ok) throw new Error(j.error || "文字處理失敗，請稍後再試。");
          l.rasterAssetId = j.id;
        }
      }
      const r = await fetch(`/api/designs/${boot.designId}/cart`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc, variantId, qty: Number($(".ds-qty").value) || 1 }) });
      const j = await r.json();
      if (!r.ok) {
        lastIssues = j.issues || [{ level: "error", message: j.error || "無法加入購物車" }];
        renderIssues();
        throw new Error("請先修正上方標示「須修正」的項目。");
      }
      location.href = j.next;
    } catch (e) {
      $(".ds-saved").textContent = e.message;
      btn.disabled = false;
      btn.textContent = old;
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
