/* DIY 工作室：去背工具。點背景去掉（顏色相近的區域）、橡皮擦、還原筆刷。
   全部在買家的瀏覽器裡做，圖片不會送到別的地方。
   用法：DSCutout.open({ current, original, onDone })
     current／original：已經載入的 <img>（original 是去背前的原圖，還原筆刷從它補回來）
     onDone(blob)：按「完成」且有改動時呼叫，可回傳 Promise（期間按鈕顯示處理中）。 */
(() => {
  "use strict";
  const MAX_SIDE = 3000; // 工作解析度上限（240 mm 印 300 dpi 約 2835 像素，夠用）
  const UNDO_MAX = 8;
  const MAX_BYTES = 3.5 * 1024 * 1024;
  const HINT = {
    wand: "請點選要去除的背景；範圍不合適時可拖曳滑桿調整。",
    erase: "請塗抹要擦除的部分。",
    restore: "請塗抹要恢復的部分。",
    pan: "拖曳可移動畫面；觸控裝置可用兩指縮放與移動。",
  };

  function open({ current, original, onDone }) {
    const src = original || current;
    const k = Math.min(1, MAX_SIDE / Math.max(src.naturalWidth, src.naturalHeight));
    const W = Math.max(1, Math.round(src.naturalWidth * k));
    const H = Math.max(1, Math.round(src.naturalHeight * k));
    const n = W * H;

    // work：目前的結果（原圖顏色＋目前的透明度）；img 是它的像素；A0 是原圖的透明度
    const work = document.createElement("canvas");
    work.width = W;
    work.height = H;
    const wctx = work.getContext("2d", { willReadFrequently: true });
    wctx.drawImage(src, 0, 0, W, H);
    const img = wctx.getImageData(0, 0, W, H);
    const d = img.data;
    const A0 = new Uint8Array(n);
    for (let i = 0; i < n; i++) A0[i] = d[i * 4 + 3];
    if (current && current !== src) {
      wctx.clearRect(0, 0, W, H);
      wctx.drawImage(current, 0, 0, W, H);
      const cur = wctx.getImageData(0, 0, W, H).data;
      for (let i = 0; i < n; i++) d[i * 4 + 3] = Math.min(A0[i], cur[i * 4 + 3]);
      wctx.putImageData(img, 0, 0);
    }

    const snap = () => {
      const a = new Uint8Array(n);
      for (let i = 0; i < n; i++) a[i] = d[i * 4 + 3];
      return a;
    };
    const load = (a) => {
      for (let i = 0; i < n; i++) d[i * 4 + 3] = a[i];
      wctx.putImageData(img, 0, 0);
    };
    const init = snap();
    const undo = [];
    const redo = [];
    const pushUndo = (a) => {
      undo.push(a);
      if (undo.length > UNDO_MAX) undo.shift();
      redo.length = 0;
    };

    // ───────── 畫面 ─────────
    const dlg = document.createElement("dialog");
    dlg.className = "ds-cut";
    dlg.setAttribute("aria-label", "去背");
    dlg.innerHTML = `
      <div class="ds-cut-head">
        <b class="fs-6 fw-bold mb-0">去背</b>
        <span class="ds-cut-hint small" aria-live="polite"></span>
        <button type="button" class="btn btn-outline-secondary" data-c="cancel">取消</button>
        <button type="button" class="btn btn-primary" data-c="done">完成去背</button>
      </div>
      <div class="ds-cut-stage"><canvas aria-label="去背畫面"></canvas></div>
      <div class="ds-cut-tools">
        <div class="kama-chips" role="group" aria-label="工具">
          <button type="button" class="ds-chip-link" data-tool="wand">點選去除背景</button>
          <button type="button" class="ds-chip-link" data-tool="erase">橡皮擦</button>
          <button type="button" class="ds-chip-link" data-tool="restore">還原筆刷</button>
          <button type="button" class="ds-chip-link" data-tool="pan">移動畫面</button>
        </div>
        <div class="ds-cut-opts">
          <label class="ds-cut-slider"><span class="ds-cut-slabel"></span><input type="range" class="form-range"></label>
          <label class="form-check ds-cut-contig mb-0"><input type="checkbox" class="form-check-input" checked> <span class="form-check-label">僅去除相連的區域</span></label>
        </div>
        <div class="d-flex gap-2 flex-wrap">
          <button type="button" class="btn btn-sm btn-outline-secondary" data-c="undo">復原</button>
          <button type="button" class="btn btn-sm btn-outline-secondary" data-c="redo">重做</button>
          <button type="button" class="btn btn-sm btn-outline-secondary" data-c="reset">全部還原</button>
          <button type="button" class="btn btn-sm btn-outline-secondary" data-c="zout">縮小</button>
          <button type="button" class="btn btn-sm btn-outline-secondary" data-c="zin">放大</button>
          <button type="button" class="btn btn-sm btn-outline-secondary" data-c="zfit">顯示全圖</button>
        </div>
      </div>`;
    document.body.appendChild(dlg);
    const q = (s) => dlg.querySelector(s);
    const stage = q(".ds-cut-stage");
    const cv = q("canvas");
    const ctx = cv.getContext("2d");
    const slider = q(".ds-cut-slider input");

    let tool = "wand";
    let tol = 40; // 點背景去掉：顏色差多少以內算背景
    let brush = 40; // 筆刷直徑（畫面上的像素）
    let contiguous = true;
    let view = { s: 1, x: 0, y: 0, fit: 1, ready: false };
    let lastWand = null; // { x, y, before }：剛做完的「點背景」，拉滑桿時重算
    let hover = null;

    const checker = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 16;
      const g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = "#d9d9d9";
      g.fillRect(0, 0, 8, 8);
      g.fillRect(8, 8, 8, 8);
      return ctx.createPattern(c, "repeat");
    })();

    const hint = (t) => (q(".ds-cut-hint").textContent = t);
    function setTool(t) {
      tool = t;
      lastWand = t === "wand" ? lastWand : null;
      dlg.querySelectorAll("[data-tool]").forEach((b) => {
        b.classList.toggle("on", b.dataset.tool === t);
        b.setAttribute("aria-pressed", String(b.dataset.tool === t));
      });
      const isWand = t === "wand";
      q(".ds-cut-slider").style.display = t === "pan" ? "none" : "";
      q(".ds-cut-contig").style.display = isWand ? "" : "none";
      q(".ds-cut-slabel").textContent = isWand ? "範圍" : "筆刷大小";
      Object.assign(slider, isWand ? { min: 5, max: 150, step: 1, value: tol } : { min: 8, max: 140, step: 1, value: brush });
      slider.setAttribute("aria-label", isWand ? "範圍" : "筆刷大小");
      cv.style.cursor = t === "pan" ? "grab" : "crosshair";
      hint(HINT[t]);
      paint();
    }

    // ───────── 顯示 ─────────
    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const r = stage.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      cv.width = Math.round(r.width * dpr);
      cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!view.ready) fit();
      else paint();
    }
    function fit() {
      const r = stage.getBoundingClientRect();
      const s = Math.min(r.width / W, r.height / H) * 0.94;
      view = { s, x: (r.width - W * s) / 2, y: (r.height - H * s) / 2, fit: s, ready: true };
      paint();
    }
    function zoomAt(cx, cy, factor) {
      const r = cv.getBoundingClientRect();
      const s = Math.min(Math.max(view.fit * 8, 8), Math.max(view.fit * 0.5, view.s * factor));
      const ix = (cx - r.left - view.x) / view.s;
      const iy = (cy - r.top - view.y) / view.s;
      view.x = cx - r.left - ix * s;
      view.y = cy - r.top - iy * s;
      view.s = s;
      paint();
    }
    let raf = 0;
    function paint() {
      if (raf || !view.ready) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = stage.getBoundingClientRect();
        ctx.clearRect(0, 0, r.width, r.height);
        ctx.fillStyle = checker;
        ctx.fillRect(view.x, view.y, W * view.s, H * view.s);
        ctx.imageSmoothingEnabled = view.s < 3;
        ctx.drawImage(work, view.x, view.y, W * view.s, H * view.s);
        if (hover && (tool === "erase" || tool === "restore")) {
          ctx.beginPath();
          ctx.arc(hover.sx, hover.sy, brush / 2, 0, Math.PI * 2);
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.strokeStyle = "#2563eb";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      });
    }

    // ───────── 點背景去掉 ─────────
    function wand(px, py, tolerance, contig) {
      const si = (py * W + px) * 4;
      const sr = d[si];
      const sg = d[si + 1];
      const sb = d[si + 2];
      const t2 = tolerance * tolerance;
      const mask = new Uint8Array(n);
      // 原圖本來就透明的地方當成邊界（不然會穿過透明區，把別處同色的線條也去掉）
      const ok = (i) => {
        if (A0[i] < 8) return false;
        const j = i * 4;
        const dr = d[j] - sr;
        const dg = d[j + 1] - sg;
        const db = d[j + 2] - sb;
        return dr * dr + dg * dg + db * db <= t2;
      };
      if (!contig) {
        for (let i = 0; i < n; i++) if (ok(i)) mask[i] = 1;
      } else {
        const stack = [py * W + px];
        while (stack.length) {
          const i = stack.pop();
          if (mask[i] || !ok(i)) continue;
          const y = (i / W) | 0;
          const row = y * W;
          let x0 = i - row;
          let x1 = x0;
          while (x0 > 0 && !mask[row + x0 - 1] && ok(row + x0 - 1)) x0--;
          while (x1 < W - 1 && !mask[row + x1 + 1] && ok(row + x1 + 1)) x1++;
          for (let x = x0; x <= x1; x++) mask[row + x] = 1;
          for (let s = -1; s <= 1; s += 2) {
            const ny = y + s;
            if (ny < 0 || ny >= H) continue;
            const nrow = ny * W;
            let inSpan = false;
            for (let x = x0; x <= x1; x++) {
              const j = nrow + x;
              if (!mask[j] && ok(j)) {
                if (!inSpan) {
                  stack.push(j);
                  inSpan = true;
                }
              } else inSpan = false;
            }
          }
        }
      }
      let removed = 0;
      for (let i = 0; i < n; i++) {
        if (!mask[i]) continue;
        const a = i * 4 + 3;
        if (d[a]) {
          removed++;
          d[a] = 0;
        }
      }
      // 邊緣處理：緊鄰去掉區域的那一圈像素，通常是背景和主體混在一起的顏色。
      // 用再往內一格的像素當「主體的顏色」，估出這一格有多少比例是主體，照比例變半透明，
      // 邊緣就不會留一圈底色。原本就是硬邊（沒有混色）的圖不受影響。
      const ring = [];
      for (let y = 0; y < H; y++) {
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const i = row + x;
          if (mask[i] || !d[i * 4 + 3]) continue;
          if ((x > 0 && mask[i - 1] === 1) || (x < W - 1 && mask[i + 1] === 1) || (y > 0 && mask[i - W] === 1) || (y < H - 1 && mask[i + W] === 1)) {
            mask[i] = 2;
            ring.push(i);
          }
        }
      }
      const distTo = (i) => {
        const j = i * 4;
        return Math.sqrt((d[j] - sr) ** 2 + (d[j + 1] - sg) ** 2 + (d[j + 2] - sb) ** 2);
      };
      const base = tolerance * 0.5;
      for (const i of ring) {
        const x = i % W;
        const y = (i / W) | 0;
        let inner = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (!mask[j] && A0[j] >= 8) inner = Math.max(inner, distTo(j));
          }
        }
        const here = distTo(i);
        const f = inner > tolerance ? (here - base) / (inner - base) : (here - tolerance) / (tolerance * 0.9 + 12);
        if (f < 1) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * Math.max(0, f));
      }
      return removed;
    }
    function doWand(x, y) {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      if (d[(y * W + x) * 4 + 3] < 8) return hint("此處已是透明，請點選尚未去除的背景。");
      const before = snap();
      const removed = wand(x, y, tol, contiguous);
      if (!removed) return hint("此處沒有可去除的範圍；請調大範圍後再點選。");
      pushUndo(before);
      lastWand = { x, y, before };
      wctx.putImageData(img, 0, 0);
      hint("已去除。範圍不合適時可拖曳滑桿調整，或點選「復原」。");
      paint();
    }
    let rerun = 0;
    function rerunWand() {
      // 剛點完背景、還沒做別的事：拉滑桿就用新的範圍重算同一下
      if (!lastWand || undo[undo.length - 1] !== lastWand.before) return;
      clearTimeout(rerun);
      rerun = setTimeout(() => {
        for (let i = 0; i < n; i++) d[i * 4 + 3] = lastWand.before[i];
        wand(lastWand.x, lastWand.y, tol, contiguous);
        wctx.putImageData(img, 0, 0);
        paint();
      }, 60);
    }

    // ───────── 筆刷 ─────────
    let dirty = null;
    function stampAt(cx, cy, mode) {
      const r = Math.max(1, brush / 2 / view.s);
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(W - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(H - 1, Math.ceil(cy + r));
      if (x1 < x0 || y1 < y0) return;
      const hard = r * (mode === "erase" ? 0.75 : 0.92);
      const soft = Math.max(1, r - hard);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dist = Math.hypot(x - cx, y - cy);
          if (dist > r) continue;
          const c = dist <= hard ? 1 : 1 - (dist - hard) / soft;
          const i = y * W + x;
          const a = i * 4 + 3;
          if (mode === "erase") d[a] = Math.round(d[a] * (1 - c));
          else if (A0[i] > d[a]) d[a] = Math.round(d[a] + (A0[i] - d[a]) * c);
        }
      }
      dirty = dirty ? { x0: Math.min(dirty.x0, x0), y0: Math.min(dirty.y0, y0), x1: Math.max(dirty.x1, x1), y1: Math.max(dirty.y1, y1) } : { x0, y0, x1, y1 };
    }
    function flush() {
      if (!dirty) return;
      wctx.putImageData(img, 0, 0, dirty.x0, dirty.y0, dirty.x1 - dirty.x0 + 1, dirty.y1 - dirty.y0 + 1);
      dirty = null;
      paint();
    }

    // ───────── 滑鼠與觸控 ─────────
    const pts = new Map();
    let multi = false;
    let stroke = null; // { before, last }
    let tap = null;
    let pinch = null;
    let panFrom = null;
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      return { sx, sy, x: (sx - view.x) / view.s, y: (sy - view.y) / view.s };
    };
    cv.addEventListener("pointerdown", (e) => {
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2) {
        // 兩指：縮放與移動；剛開始的那一筆不算
        if (stroke) {
          load(stroke.before);
          stroke = null;
          dirty = null;
        }
        multi = true;
        tap = panFrom = null;
        const [a, b] = [...pts.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, view: { ...view } };
        paint();
        return;
      }
      const p = at(e);
      if (tool === "wand") tap = { x: p.x, y: p.y, cx: e.clientX, cy: e.clientY };
      else if (tool === "pan") panFrom = { cx: e.clientX, cy: e.clientY, x: view.x, y: view.y };
      else {
        stroke = { before: snap(), last: p };
        stampAt(p.x, p.y, tool);
        flush();
      }
    });
    cv.addEventListener("pointermove", (e) => {
      const pt = pts.get(e.pointerId);
      if (pt) {
        pt.x = e.clientX;
        pt.y = e.clientY;
      }
      hover = e.pointerType === "mouse" || pt ? at(e) : null;
      if (pinch && pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const r = cv.getBoundingClientRect();
        const s = Math.min(Math.max(view.fit * 8, 8), Math.max(view.fit * 0.5, (pinch.view.s * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.dist));
        const ix = (pinch.mx - r.left - pinch.view.x) / pinch.view.s;
        const iy = (pinch.my - r.top - pinch.view.y) / pinch.view.s;
        view.s = s;
        view.x = (a.x + b.x) / 2 - r.left - ix * s;
        view.y = (a.y + b.y) / 2 - r.top - iy * s;
        return paint();
      }
      if (multi) return;
      if (stroke) {
        const p = at(e);
        const step = Math.max(1, (brush / 2 / view.s) * 0.3);
        const len = Math.hypot(p.x - stroke.last.x, p.y - stroke.last.y);
        const count = Math.max(1, Math.ceil(len / step));
        for (let i = 1; i <= count; i++) stampAt(stroke.last.x + ((p.x - stroke.last.x) * i) / count, stroke.last.y + ((p.y - stroke.last.y) * i) / count, tool);
        stroke.last = p;
        flush();
      } else if (panFrom) {
        view.x = panFrom.x + e.clientX - panFrom.cx;
        view.y = panFrom.y + e.clientY - panFrom.cy;
      } else if (tap && Math.hypot(e.clientX - tap.cx, e.clientY - tap.cy) > 8) tap = null;
      paint();
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (multi) {
        if (pts.size === 0) multi = false;
        return;
      }
      if (stroke) {
        pushUndo(stroke.before);
        lastWand = null;
        stroke = null;
      }
      if (tap && e.type === "pointerup") doWand(Math.floor(tap.x), Math.floor(tap.y));
      tap = panFrom = null;
      if (e.pointerType !== "mouse") hover = null;
      paint();
    };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", () => {
      hover = null;
      paint();
    });
    cv.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15);
      },
      { passive: false },
    );

    // ───────── 按鈕 ─────────
    slider.addEventListener("input", () => {
      if (tool === "wand") {
        tol = Number(slider.value);
        rerunWand();
      } else brush = Number(slider.value);
    });
    q(".ds-cut-contig input").addEventListener("change", (e) => {
      contiguous = e.target.checked;
      rerunWand();
    });
    const differs = () => {
      for (let i = 0; i < n; i++) if (d[i * 4 + 3] !== init[i]) return true;
      return false;
    };
    function close() {
      ro.disconnect();
      clearTimeout(rerun);
      dlg.close();
      dlg.remove();
    }
    let cancelArmed = 0;
    function cancel() {
      // 有改動時要按兩次才放棄（不用瀏覽器的確認視窗，有些環境不能用）
      if (differs() && Date.now() - cancelArmed > 4000) {
        cancelArmed = Date.now();
        q("[data-c=cancel]").textContent = "再點選一次以放棄";
        setTimeout(() => dlg.isConnected && (q("[data-c=cancel]").textContent = "取消"), 4000);
        return;
      }
      close();
    }
    async function exportBlob() {
      wctx.putImageData(img, 0, 0);
      const toBlob = (c, type, qv) => new Promise((r) => c.toBlob(r, type, qv));
      // 先試 WebP（有透明度、檔案小）；瀏覽器不支援就改用 PNG，太大再縮小
      for (const qv of [0.95, 0.85]) {
        const b = await toBlob(work, "image/webp", qv);
        if (b && b.type === "image/webp" && b.size <= MAX_BYTES) return b;
        if (!b || b.type !== "image/webp") break;
      }
      let c = work;
      let side = Math.max(W, H);
      for (let i = 0; i < 8; i++) {
        const b = await toBlob(c, "image/png");
        if (b && b.size <= MAX_BYTES) return b;
        side = Math.round(side * 0.82);
        const kk = side / Math.max(W, H);
        c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(W * kk));
        c.height = Math.max(1, Math.round(H * kk));
        c.getContext("2d").drawImage(work, 0, 0, c.width, c.height);
      }
      throw new Error("圖片檔案過大，無法儲存；請改用較小的圖片後再去背。");
    }
    async function done() {
      const btn = q("[data-c=done]");
      if (btn.disabled) return;
      if (!differs()) return close();
      let any = false;
      for (let i = 0; i < n && !any; i++) any = d[i * 4 + 3] > 8;
      if (!any) return hint("整張圖片皆已去除；請點選「復原」或使用「還原筆刷」恢復。");
      btn.disabled = true;
      btn.textContent = "處理中…";
      try {
        await onDone(await exportBlob());
        close();
      } catch (err) {
        hint(err?.message || "儲存失敗，請再試一次。");
        btn.disabled = false;
        btn.textContent = "完成去背";
      }
    }
    dlg.addEventListener("click", (e) => {
      const t = e.target.closest("[data-tool]");
      if (t) return setTool(t.dataset.tool);
      const c = e.target.closest("[data-c]")?.dataset.c;
      if (!c) return;
      if (c === "cancel") cancel();
      else if (c === "done") done();
      else if (c === "undo" && undo.length) {
        redo.push(snap());
        load(undo.pop());
        lastWand = null;
        paint();
      } else if (c === "redo" && redo.length) {
        undo.push(snap());
        load(redo.pop());
        lastWand = null;
        paint();
      } else if (c === "reset") {
        pushUndo(snap());
        load(A0);
        lastWand = null;
        hint("已還原為原圖。");
        paint();
      } else if (c === "zin" || c === "zout") {
        const r = cv.getBoundingClientRect();
        zoomAt(r.left + r.width / 2, r.top + r.height / 2, c === "zin" ? 1.4 : 1 / 1.4);
      } else if (c === "zfit") fit();
    });
    dlg.addEventListener("cancel", (e) => {
      e.preventDefault();
      cancel();
    });

    const ro = new ResizeObserver(resize);
    dlg.showModal();
    ro.observe(stage);
    setTool("wand");
    return dlg;
  }

  window.DSCutout = { open };
})();
