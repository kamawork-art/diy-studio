/* DIY 工作室：各種做法的設計器畫面。外殼（復原、分頁、算價、存草稿、加入購物車）共用；
   串珠在 beads.js，這裡是配件擺放、選色選材質、格子圖案、材料組合。畫法與算價在 kinds.js。 */
(() => {
  "use strict";
  const K = window.DSKinds, esc = K.esc;
  const money = (n) => `NT$ ${Math.round(n).toLocaleString("zh-TW")}`;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const bootOf = () => window.__boot || JSON.parse(document.getElementById("ds-boot").textContent);

  /** 外殼。o：{ boot, doc, tabs(), panel(tab), stage(el), acts, hint, onAct, onPick, afterPanel } */
  window.DSShell = (o) => {
    const { boot, doc } = o;
    const root = document.getElementById("ds-editor"), small = () => matchMedia("(max-width: 991.98px)").matches;
    window.__dsAbort?.abort();
    const ac = (window.__dsAbort = new AbortController());
    const sig = { signal: ac.signal };
    root.innerHTML = `<div class="ds-ed">
      <div class="ds-ed-stage ds-ed-pin">
        <div class="ds-ed-bar"><div class="ds-k-acts"></div><div class="ds-ed-acts"><button class="ds-mini" data-sh="undo" type="button">復原</button><button class="ds-mini" data-sh="redo" type="button">重做</button><button class="ds-mini" data-sh="clear" type="button">清空</button></div></div>
        <div class="ds-views" role="group" aria-label="切換視角" hidden></div>
        <div class="ds-ed-canvas-wrap ds-k-stage"></div>
        <div class="ds-k-under"></div>
        <div class="ds-ed-hint small text-muted">${o.hint || ""}</div>
      </div>
      <div class="ds-ed-side">
        <div class="ds-panel ds-toolbox${o.acc ? " ds-acc" : ""}"><div class="kama-chips ds-k-tabs" role="tablist"></div><div class="ds-k-body"></div></div>
        <div class="ds-panel ds-buy"><div class="d-flex justify-content-between align-items-center"><span>單價</span><span class="ds-price ds-unit">—</span></div>
          <div class="ds-issues small mt-2" aria-live="polite"></div>
          <label class="form-label mt-2" for="ds-qty">數量</label><div class="d-flex gap-2"><input class="form-control ds-qty" id="ds-qty" type="number" min="1" max="99" value="1"><button class="btn btn-primary flex-grow-1 ds-cart ds-buy-inline" type="button">加入購物車</button></div>
          <div class="small text-muted mt-2 ds-saved" aria-live="polite">設計將自動儲存為草稿。</div></div>
      </div></div>
      <div class="ds-buybar"><div><div class="small text-muted">單價</div><div class="ds-price ds-unit2">—</div></div><button class="btn btn-primary ds-cart2" type="button">加入購物車</button></div>`;
    root.classList.add("ds-has-buybar");
    const $ = (s) => root.querySelector(s);
    let last = JSON.stringify(doc), undo = [], redo = [], timer = null, tab = null, press = false, wait = false;
    // 打完字直接點按鈕時，輸入框會先送出變更；等這次點擊結束再重畫選項，否則按鈕被換掉、第一下沒反應
    root.addEventListener("mousedown", () => (press = true), { capture: true, ...sig });
    root.addEventListener("click", () => (press = false), { capture: true, ...sig });
    window.addEventListener("mouseup", () => setTimeout(() => { press = false; if (wait) { wait = false; api.side(); } }), { capture: true, ...sig });
    const api = {
      root, $, sig,
      get tab() { return tab; },
      setTab(t) { tab = t; api.side(); },
      status: (t) => ($(".ds-saved").textContent = t),
      stage() {
        const vs = o.views?.() || [], box = $(".ds-views"), at = document.activeElement?.closest?.("[data-view]")?.dataset.view; box.hidden = !vs.length;
        box.innerHTML = vs.map((v) => window.DSUi.viewTag(v, `data-view="${esc(v.id)}"`)).join("");
        if (at) box.querySelector(`[data-view="${CSS.escape(at)}"]`)?.focus({ preventScroll: true });
        o.stage($(".ds-k-stage")); $(".ds-k-acts").innerHTML = o.acts ? o.acts() : ""; $(".ds-k-under").innerHTML = o.under ? o.under() : ""; },
      side() {
        if (press) return void (wait = true);
        wait = false;
        const ts = o.tabs();
        if (!ts.length) { $(".ds-toolbox").innerHTML = `<p class="ds-sub m-3">此處沒有可自訂的項目。</p>`; return; }
        if (o.acc ? tab !== "" && !ts.some((t) => t[0] === tab) : !ts.some((t) => t[0] === tab)) tab = o.acc && small() ? "" : ts[0][0];
        if (o.acc) return accordion(ts);
        $(".ds-k-tabs").innerHTML = ts.map(([id, name, done]) => `<button type="button" role="tab" class="ds-chip-link ${id === tab ? "on" : ""}" aria-selected="${id === tab}" data-tab="${esc(id)}">${esc(name)}${done ? ` <small>${esc(done)}</small>` : ""}</button>`).join("");
        $(".ds-k-body").innerHTML = o.panel(tab);
        o.afterPanel?.($(".ds-k-body"), tab);
      },
      paint() { api.stage(); api.side(); buttons(); },
      /** 改完呼叫：記一步、重畫、存草稿 */
      commit() {
        const cur = JSON.stringify(doc);
        if (cur !== last) { undo.push(last); if (undo.length > 80) undo.shift(); redo = []; last = cur; later(); }
        api.paint();
      },
      replace(next) { for (const k of Object.keys(doc)) delete doc[k]; Object.assign(doc, clone(next)); o.onReplace?.(); },
    };
    /** 摺疊選單（o.acc）：點開一項，其他自動收合；標題右側顯示目前的選擇。tabs() 第三格是該選擇的 HTML */
    function accordion(ts) {
      const old = $(".ds-k-body"), keep = old?.dataset.of === tab ? old.scrollTop : 0, left = $(".ds-toolbox").scrollLeft;
      const focus = document.activeElement?.closest?.(".ds-acc-h")?.dataset.tab;
      $(".ds-toolbox").innerHTML = ts.map(([id, name, now], i) => `<div class="ds-acc-i ${id === tab ? "on" : ""}"><button type="button" class="ds-acc-h" data-tab="${esc(id)}" aria-expanded="${id === tab}" ${id === tab ? `aria-controls="ds-acc-${i}"` : ""}><span class="ds-acc-n">${esc(name)}</span><span class="ds-acc-v">${now || ""}</span><svg class="ds-acc-a" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>${id === tab ? `<div class="ds-k-body" id="ds-acc-${i}" data-of="${esc(id)}"><div class="ds-acc-sh"><b>${esc(name)}</b><button type="button" class="ds-sheet-x" data-tab="${esc(id)}" aria-label="關閉「${esc(name)}」">關閉</button></div>${o.panel(tab)}</div>` : ""}</div>`).join("");
      $(".ds-toolbox").scrollLeft = left; if (tab && small() && old?.dataset.of !== tab) { const on = $(".ds-acc-i.on"), bar = $(".ds-toolbox"); bar.scrollLeft = on.offsetLeft - bar.offsetLeft - 12; }
      if (keep) $(".ds-k-body").scrollTop = keep;
      if (focus) $(`.ds-acc-h[data-tab="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
      if (tab) o.afterPanel?.($(".ds-k-body"), tab);
    }
    /** 上方的項目收合後，點到的標題留在原來的位置，不會跳走 */
    function toggle(id) {
      const at = () => $(`.ds-acc-h[data-tab="${CSS.escape(id)}"]`)?.getBoundingClientRect().top || 0, was = at();
      api.setTab(tab === id ? "" : id);
      if (!small()) return window.scrollBy(0, at() - was);
      // 手機：設定從底部彈出，圖移到上方才看得到變化
      if (tab) window.scrollBy(0, $(".ds-ed-stage").getBoundingClientRect().top - (document.querySelector(".kama-topbar")?.offsetHeight || 0));
    }
    function buttons() {
      $("[data-sh=undo]").disabled = !undo.length;
      $("[data-sh=redo]").disabled = !redo.length;
    }
    function step(from, to) {
      if (!from.length) return;
      to.push(last);
      last = from.pop();
      api.replace(JSON.parse(last));
      api.paint();
      later();
    }
    root.addEventListener("click", async (e) => {
      const sh = e.target.closest("[data-sh]")?.dataset.sh, t = e.target.closest("[data-tab]"), a = e.target.closest("[data-act]"), p = e.target.closest("[data-pick]"), vw = e.target.closest("[data-view]");
      if (vw) return o.onView?.(vw.dataset.view);

      if (sh === "undo") return step(undo, redo);
      if (sh === "redo") return step(redo, undo);
      if (sh === "clear") {
        if (!(await window.dsAsk("確定要清空目前的設計嗎？清空後仍可點選「復原」。", "清空設計", true))) return;
        api.replace({ ...K.empty({ mode: doc.mode, cfg: boot.config }), ...(o.keep ? o.keep(doc) : {}) });
        return api.commit();
      }
      if (t) return o.acc ? toggle(t.dataset.tab) : api.setTab(t.dataset.tab);
      if (p && !p.disabled) return o.onPick?.(p.dataset.pick, p);
      if (a && !a.disabled) return o.onAct?.(a.dataset.act, a);
    }, sig);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && o.acc && small() && tab && !document.querySelector("dialog[open]")) api.setTab(""); }, sig);
    let ready = true;
    function issues(list) {
      ready = window.DSGate(root, list);
      $(".ds-issues").innerHTML = (list || []).map((i) => i.code === "empty" ? `<div class="text-muted">${esc(i.message)}</div>` : `<div class="${i.level === "error" ? "text-danger" : "text-warning-emphasis"}"><b>${i.level === "error" ? "須修正：" : "提醒："}</b>${esc(i.message)}</div>`).join("");
    }
    function later() { api.status("儲存中…"); clearTimeout(timer); timer = setTimeout(save, 450); }
    /** 不能下單時，說明原因並捲到說明處 */
    function explain() { api.status("設計尚未完成，請先依上方說明調整。"); if ($(".ds-cart2").offsetParent) $(".ds-issues").scrollIntoView({ block: "center", behavior: "smooth" }); }
    // 離開頁面前（例如後台「採用為範例圖」）先把還沒送出的改動存好
    let saving = Promise.resolve();
    window.DSFlush = async () => { if (timer) { clearTimeout(timer); save(); } await saving; };
    const save = () => (saving = put());
    async function put() {
      timer = null;
      try {
        const r = await fetch(`/api/designs/${boot.designId}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc }) });
        const j = await r.json();
        if (!r.ok) throw new Error();
        if (timer) return; // 等待期間又改了，以下一次的結果為準
        $(".ds-unit").textContent = $(".ds-unit2").textContent = money(j.price);
        issues(j.issues);
        o.onPrice?.(j);
        api.status("草稿已儲存於此裝置。");
      } catch { api.status("草稿儲存失敗，請確認網路連線。"); }
    }
    $(".ds-cart").addEventListener("click", async () => {
      const b = $(".ds-cart");
      if (b.disabled) return;
      if (!ready && !timer) return explain();
      b.disabled = true;
      try {
        if (o.beforeCart) { api.status("處理文字中…"); await o.beforeCart(); }
        const r = await fetch(`/api/designs/${boot.designId}/cart`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc, cart: boot.cartItem, qty: Number($(".ds-qty").value) || 1 }) });
        const j = await r.json();
        if (!r.ok) {
          const list = (j.issues || [{ level: "error", message: "無法加入購物車，請稍後再試。" }]);
          issues(list);
          throw new Error("設計尚未完成，請先依上方說明調整。");
        }
        location.href = j.next;
      } catch (e) {
        api.status(e.message);
        b.disabled = false;
        if ($(".ds-cart2").offsetParent) $(".ds-issues").scrollIntoView({ block: "center", behavior: "smooth" });
      }
    });
    $(".ds-cart2").addEventListener("click", () => $(".ds-cart").click());
    api.start = () => { api.paint(); save(); };
    return api;
  };

  // ───────── 共用小零件 ─────────
  /** 視角標籤：衣服圖示＝視角，拼圖圖示＝配件；後台與買家畫面共用。v：{ name, part, on, todo } */
  const VICON = { view: '<path d="M8 4 3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3a4 4 0 0 1-8 0Z"/>', part: '<path d="M10 4a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v6H6V6h4Z"/>', add: '<path d="M12 5v14M5 12h14"/>' };
  const vicon = (k) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${VICON[k]}</svg>`;
  const viewTag = (v, attr) => `<button type="button" class="ds-vtag ${v.part ? "ds-vtag-part" : ""} ${v.on ? "on" : ""}" aria-pressed="${!!v.on}" ${attr}>${vicon(v.part ? "part" : "view")}<span>${esc(v.name)}</span>${v.todo ? '<i class="ds-vtag-todo" title="尚有待完成的設定"></i>' : ""}</button>`;
  const mini = (act, t, dis, danger) => `<button type="button" class="ds-mini ${danger ? "ds-mini-danger" : ""}" data-act="${act}" ${dis ? "disabled" : ""}>${t}</button>`;
  const cellBtn = (id, pic, name, sub, on, dis) => `<button type="button" class="ds-pal w-100 h-100 ${on ? "on" : ""}" data-pick="${esc(id)}" ${dis ? "disabled" : ""} ${on ? 'aria-pressed="true"' : ""}><span class="ds-k-pic">${pic}</span><span class="ds-k-n">${esc(name)}</span><span class="small text-muted">${sub}</span></button>`;
  const cell = (...a) => `<div class="col">${cellBtn(...a)}</div>`;
  /** 選項格：每排撐滿（row-cols）。側欄與手機一排最多 3 個、平板較寬可放 6 個；項目少時照數量，4 個排成 2×2 */
  const grid = (html) => { const n = Math.max(1, (html.match(/<div class="col[ "]/g) || []).length), side = n === 4 ? 2 : Math.min(3, n); return `<div class="row row-cols-${side} row-cols-sm-${Math.min(4, n)} row-cols-md-${Math.min(6, n)} row-cols-lg-${side} g-2">${html}</div>`; };
  const plus = (n) => (n ? `+${n} 元` : "不加價");
  const dot = (hex) => `<span class="ds-swatch" style="background:${hex}"></span>`;
  const act = (id, t, cls = "btn-outline-secondary") => `<button type="button" class="btn btn-sm ${cls}" data-act="${id}">${t}</button>`;
  const cats = (list, cur, key) => `<div class="kama-chips mb-2">${list.map((c) => `<button type="button" class="ds-chip-link ${c === cur ? "on" : ""}" data-act="${key}:${esc(c)}" aria-pressed="${c === cur}">${esc(c)}</button>`).join("")}</div>`;
  /** 後台關掉的選項不顯示，但設計稿已經用到的仍畫得出來 */
  const open = (list) => list.filter((x) => x.active !== false);
  const docOf = (boot, mode) => (boot.doc?.mode === mode ? boot.doc : K.empty({ mode, cfg: boot.config }));
  const point = (svg, e) => { const m = svg.getScreenCTM().inverse(); return { x: e.clientX * m.a + e.clientY * m.c + m.e, y: e.clientX * m.b + e.clientY * m.d + m.f }; };
  window.DSUi = { mini, cell, grid, plus, dot, act, cats, open, docOf, point, money, clone, bootOf };
  // 上傳圖片：共用
  const fileUrl = (id) => (window.__fileUrl ? window.__fileUrl(id) : `/files/${id}`);
  const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("無法開啟此圖片；iPhone 的 HEIC 檔請先轉存為 JPG。")); i.src = src; });
  const upload = async (blob, name, kind = "upload") => {
    const fd = new FormData();
    fd.append("file", blob, name);
    fd.append("kind", kind);
    const r = await fetch("/api/uploads", { method: "POST", body: fd }), j = await r.json();
    if (!r.ok) throw new Error(j.error || "上傳失敗，請稍後再試。");
    return j;
  };
  /** 讀進來、縮到 1600 像素內再上傳；PNG、WebP 與去背後的圖保留透明 */
  async function uploadImage(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadImg(url), k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const png = blob.type !== "image/jpeg";
      return await upload(await new Promise((r) => c.toBlob(r, png ? "image/png" : "image/jpeg", 0.92)), png ? "image.png" : "image.jpg");
    } finally { URL.revokeObjectURL(url); }
  }
  const upBtn = (cls, t, busy, look = "btn-primary") => `<label class="btn ${look} w-100 ${busy ? "disabled" : ""}">${busy ? "圖片處理中…" : t}<input type="file" accept="image/jpeg,image/png,image/webp" hidden class="${cls}"></label>`;
  const openCut = (id, done, fail) => loadImg(fileUrl(id)).then((img) => window.DSCutout.open({ current: img, original: img, onDone: done })).catch((e) => fail(e.message));
  // ───────── 直接在圖上操作（配件擺放、積木商品共用；四角按鈕與圖片編輯器相同） ─────────
  /** 只更新有變的部分：手指按住的元素不會被換掉，手機拖曳才不會中斷 */
  function patch(a, b) {
    if (a.nodeName !== b.nodeName || a.childNodes.length !== b.childNodes.length) return a.replaceWith(b);
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    const kids = [...b.childNodes];
    [...a.childNodes].forEach((x, i) => patch(x, kids[i]));
  }
  /** o：{ cur, select(id), size(i)→{w,h}, can(i)→{scale,rotate,dup}, scale(i,mm), inside(i), lines(i)→{x,y}, act(name), drop(i,from), locked(i) } */
  function direct(o) {
    const R = 13, ICON = { del: "M5 5l14 14M19 5L5 19", rotate: "M20 11a8 8 0 1 0-2.500 6.500M20 4v7h-7", scale: "M5 5l14 14M5 11V5h6M19 13v6h-6", dup: "M8 8h12v12H8zM4 16V4h12" };
    const NAME = { del: "刪除", rotate: "拖曳旋轉", scale: "拖曳調整大小", dup: "複製" };
    let sh = null, st = null, drag = null, guides = [];
    const ptr = new Map(), unit = (svg) => 1 / (svg.getScreenCTM()?.a || 1);
    /** 四角按鈕的位置：左上刪除、右上旋轉、右下縮放、左下複製；太靠邊就往內收 */
    function corners(svg, s) {
      const k = unit(svg), v = svg.viewBox.baseVal, { w, h } = o.size(s), a = ((s.rot || 0) * Math.PI) / 180, can = o.can(s), m = (R + 1) * k;
      return [["del", -1, -1, true], ["rotate", 1, -1, can.rotate], ["scale", 1, 1, can.scale], ["dup", -1, 1, can.dup]].filter((c) => c[3]).map(([id, sx, sy]) => {
        const x = (sx * w) / 2, y = (sy * h) / 2, d = Math.hypot(x, y) || 1, f = Math.max(d + 6 * k, 30 * k) / d, dx = (x * Math.cos(a) - y * Math.sin(a)) * f, dy = (x * Math.sin(a) + y * Math.cos(a)) * f;
        return { id, x: Math.min(v.x + v.width - m, Math.max(v.x + m, s.x + dx)), y: Math.min(v.y + v.height - m, Math.max(v.y + m, s.y + dy)) };
      });
    }
    function overlay(svg) {
      const s = o.cur(), k = unit(svg), v = svg.viewBox.baseVal, n = (x) => Math.round(x * 100) / 100;
      const lines = guides.map((g) => `<path d="${g.x !== undefined ? `M${n(g.x)} ${v.y}V${v.y + v.height}` : `M${v.x} ${n(g.y)}H${v.x + v.width}`}" stroke="#db2777" stroke-width="${n(k)}"/>`).join("");
      if (!s) return `<g class="ds-hand">${lines}</g>`;
      const { w, h } = o.size(s);
      return `<g class="ds-hand">${lines}<rect x="${n(-w / 2)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" transform="translate(${n(s.x)} ${n(s.y)}) rotate(${n(s.rot || 0)})" fill="none" stroke="#2563eb" stroke-width="${n(1.5 * k)}" pointer-events="none"/>${drag?.mode === "move" && drag.moved ? "" : corners(svg, s).map((c) => `<g data-hand="${c.id}" style="cursor:${c.id === "scale" ? "nwse-resize" : c.id === "rotate" ? "grab" : "pointer"}"><title>${NAME[c.id]}</title><circle cx="${n(c.x)}" cy="${n(c.y)}" r="${n(R * k)}" fill="#fff" stroke="#000" stroke-opacity=".3" stroke-width="${n(k)}"/><path d="${ICON[c.id]}" transform="translate(${n(c.x - 8 * k)} ${n(c.y - 8 * k)}) scale(${n(k * 100 * 16 / 24) / 100})" fill="none" stroke="${c.id === "del" ? "#dc2626" : "#111827"}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`).join("")}</g>`;
    }
    /** 靠近中線、邊緣或其他項目的中線時自動對齊 */
    function align(s, k) {
      guides = [];
      const t = o.lines?.(s);
      if (!t) return;
      const { w, h } = o.size(s), a = ((s.rot || 0) * Math.PI) / 180, half = { x: (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2, y: (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2 };
      for (const q of ["x", "y"]) {
        let best = null;
        for (const l of t[q]) for (const off of [0, -half[q], half[q]]) { const d = l - s[q] - off; if (Math.abs(d) < 6 * k && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, l }; }
        if (best) { s[q] += best.d; guides.push({ [q]: best.l }); }
      }
    }
    return {
      draw(el, html) {
        const old = el.querySelector("svg");
        if (!old) { el.innerHTML = html; const svg = el.querySelector("svg"); svg.insertAdjacentHTML("beforeend", overlay(svg)); return; }
        const t = document.createElement("div");
        t.innerHTML = html;
        t.firstElementChild.insertAdjacentHTML("beforeend", overlay(old));
        patch(old, t.firstElementChild);
      },
      bind(shell) {
        sh = shell; st = sh.$(".ds-k-stage");
        const svg = () => st.querySelector("svg"), norm = (d) => { d = ((d % 360) + 540) % 360 - 180; for (const q of [-180, -135, -90, -45, 0, 45, 90, 135, 180]) if (Math.abs(d - q) < 3) d = q; return Math.round(d); };
        const two = () => { const [a, b] = [...ptr.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
        st.addEventListener("pointerdown", (e) => {
          if (!svg() || (e.pointerType === "mouse" && e.button)) return;
          try { st.setPointerCapture(e.pointerId); } catch {}
          ptr.set(e.pointerId, [e.clientX, e.clientY]);
          const s = o.cur(), q = point(svg(), e), k = unit(svg());
          if (ptr.size === 2 && s) { const t = two(); drag = { mode: "pinch", d: t.d, a: t.a, mm: s.mm, rot: s.rot || 0, moved: true, from: drag?.from || { x: s.x, y: s.y } }; guides = []; return; }
          if (ptr.size > 2) return;
          if (s) {
            const near = corners(svg(), s).map((c) => ({ ...c, d: Math.hypot(c.x - q.x, c.y - q.y) / k })).sort((a, b) => a.d - b.d)[0];
            if (near && near.d <= (e.pointerType === "touch" ? 22 : 15)) {
              if (near.id === "del" || near.id === "dup") { ptr.clear(); drag = null; return void o.act(near.id); }
              drag = near.id === "rotate" ? { mode: "rotate", a0: Math.atan2(q.y - s.y, q.x - s.x), rot: s.rot || 0 } : { mode: "scale", d0: Math.hypot(q.x - s.x, q.y - s.y) || 1, mm: s.mm };
              return;
            }
          }
          o.select(e.target.closest("[data-id]")?.dataset.id || null);
          const c = o.cur();
          if (c) drag = { mode: "move", dx: c.x - q.x, dy: c.y - q.y, from: { x: c.x, y: c.y }, at: q };
          sh.stage();
        }, sh.sig);
        st.addEventListener("pointermove", (e) => {
          if (!ptr.has(e.pointerId)) return;
          ptr.set(e.pointerId, [e.clientX, e.clientY]);
          const s = o.cur();
          if (!drag || !s) return;
          const q = point(svg(), e), k = unit(svg()), can = o.can(s);
          if (drag.mode === "pinch") {
            if (ptr.size < 2) return;
            const t = two();
            if (can.scale) o.scale(s, (drag.mm * t.d) / drag.d);
            if (can.rotate) s.rot = norm(drag.rot + ((t.a - drag.a) * 180) / Math.PI);
          } else if (drag.mode === "move") {
            if (!drag.moved && Math.hypot(q.x - drag.at.x, q.y - drag.at.y) < 3 * k) return; // 只是點一下，不算移動
            drag.moved = true; s.x = q.x + drag.dx; s.y = q.y + drag.dy;
            if (!o.locked?.(s)) align(s, k);
          } else if (drag.mode === "scale") o.scale(s, (drag.mm * Math.hypot(q.x - s.x, q.y - s.y)) / drag.d0);
          else s.rot = norm(drag.rot + ((Math.atan2(q.y - s.y, q.x - s.x) - drag.a0) * 180) / Math.PI);
          o.inside(s);
          sh.stage();
        }, sh.sig);
        const end = (e) => {
          if (!ptr.delete(e.pointerId) || ptr.size || !drag) return;
          const d = drag, s = o.cur();
          drag = null; guides = [];
          if (s && d.from && d.moved) o.drop?.(s, d.from);
          sh.commit();
        };
        st.addEventListener("pointerup", end, sh.sig);
        st.addEventListener("pointercancel", end, sh.sig);
        window.addEventListener("resize", () => st.isConnected && sh.stage(), sh.sig);
        document.addEventListener("keydown", (e) => {
          const s = o.cur(), step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (!s || !st.isConnected || document.querySelector("dialog[open]") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
          if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); return void o.act("del"); }
          if (["+", "=", "-"].includes(e.key) && o.can(s).scale) { e.preventDefault(); o.scale(s, s.mm * (e.key === "-" ? 0.95 : 1.05)); o.inside(s); return void sh.commit(); }
          if (!step || o.locked?.(s)) return;
          e.preventDefault(); s.x += step[0] * (e.shiftKey ? 5 : 1); s.y += step[1] * (e.shiftKey ? 5 : 1); o.inside(s); sh.commit();
        }, sh.sig);
      },
    };
  }
  Object.assign(window.DSUi, { viewTag, vicon, direct, fileUrl, loadImg, upload, uploadImage, upBtn, openCut });
  /** 圖層清單：操作 doc.items（後面的疊在上層）；groupOf(i) 相同的才能互換順序 */
  const bindLayers = (sh, doc, groupOf, setSel, setEdit) => window.DSLayers.bind(sh.root, {
    select(id) { setSel(id); sh.paint(); },
    edit(id) { setSel(id); setEdit(id); sh.paint(); },
    toggle(id) { const i = doc.items.find((x) => x.id === id); if (i.hide) delete i.hide; else i.hide = true; sh.commit(); },
    remove(id) { doc.items = doc.items.filter((x) => x.id !== id); setSel(null); sh.commit(); },
    order(key, ids) { const put = [...ids].reverse().map((id) => doc.items.find((x) => x.id === id)); doc.items = doc.items.map((x) => (groupOf(x) === key ? put.shift() : x)); if (doc.mode === "place") doc.manual = true; sh.commit(); },
  }, sh.sig);
  /** 「加入」列：一排按鈕，點選後在下方展開可挑選的內容。list：[[key, 名稱]]；upload 是上傳按鈕的 class */
  const addBar = (list, on, upload, busy) => `<div class="ds-add">${upload ? upBtn(upload, "上傳圖片", busy, "btn-outline-primary") : ""}${list.map(([k, t]) => `<button type="button" class="btn ${on === k ? "btn-primary" : "btn-outline-primary"}" data-act="add:${k}" aria-expanded="${on === k}">${t}</button>`).join("")}</div>${upload ? `<div class="form-text mb-0">上傳請使用自己拍攝或已取得授權的圖片。</div>` : ""}`;
  Object.assign(window.DSUi, { bindLayers, addBar });
  const mount = (window.__dsMountKind = {});

  // ───────── 配件擺放 ─────────
  mount.place = () => {
    const boot = bootOf(), cfg = boot.config, doc = docOf(boot, "place"), p = { mode: "place", cfg };
    let sel = null, cat = "", busy = false;
    const zone = K.photoZone(cfg), maxImg = Math.floor(Math.min(cfg.area.w, cfg.area.h, cfg.snap ? 24 : 999, cfg.horizon ? cfg.horizon * 0.7 : 999, ...(cfg.zones || []).map((z) => { const a = cfg.area; return Math.max(z.x - a.x, a.x + a.w - z.x - z.w, z.y - a.y, a.y + a.h - z.y - z.h); })));
    const cur = () => doc.items.find((i) => i.id === sel);
    const part = (i) => (typeof i === "string" ? K.find(cfg.parts, i) : K.itemPart(cfg, i));
    let glyph = "", gColor = cfg.text?.colors[0].hex, adding = doc.items.length ? "" : cfg.text ? "text" : "parts", editing = null; // editing：展開設定的圖層
    const uid = () => "i" + Math.random().toString(36).slice(2, 9);
    const freeSnap = (from) => cfg.snap.filter((s) => !doc.items.some((i) => i !== from && i.x === s.x && i.y === s.y));
    const near = (list, x, y) => list.reduce((b, s) => (!b || Math.hypot(s.x - x, s.y - y) < Math.hypot(b.x - x, b.y - y) ? s : b), null);
    const band = (q) => { const r = q.mm / 2, a = cfg.area; return !cfg.horizon ? [a.y + r, a.y + a.h - r] : q.wall ? [a.y + r, cfg.horizon - r * 0.7] : [Math.max(a.y + r, cfg.horizon + 6 - r), a.y + a.h - r * (q.flat ? 0.5 : 1)]; };
    const inside = (i) => { const q = part(i), r = q.mm / 2, a = cfg.area, [y0, y1] = band(q); const m = cfg.horizon ? r * 0.6 : r; i.x = Math.min(a.x + a.w - m, Math.max(a.x + m, i.x)); i.y = Math.min(y1, Math.max(y0, i.y)); };
    const hitZone = (x, y, r) => (cfg.zones || []).some((z) => x + r > z.x && x - r < z.x + z.w && y + r > z.y && y - r < z.y + z.h);
    /** 新配件放在最空的地方，不會疊在一起 */
    function spot(q) {
      const a = cfg.area, r = q.mm / 2, [y0, y1] = band(q);
      let best = { x: a.x + a.w / 2, y: (y0 + y1) / 2 }, bd = -Infinity;
      for (let y = y0; y <= y1; y += 4) for (let x = a.x + r; x <= a.x + a.w - r; x += 4) {
        if (hitZone(x, y, r)) continue;
        const d = Math.min(...doc.items.map((i) => Math.hypot(i.x - x, i.y - y) - part(i).mm / 2 - r), 6) - Math.hypot(x - a.x - a.w / 2, y - a.y - a.h / 2) / 60;
        if (d > bd) { bd = d; best = { x, y }; }
      }
      return best;
    }
    const hand = direct({
      cur: () => (cur()?.hide ? null : cur()),
      select(id) {
        const was = sel, s = doc.items.find((i) => i.id === id);
        sel = s ? id : null;
        if (s && !s.part) adding = ""; // 收起挑選區，讓這一層的設定看得到
        if (s && sh.tab !== "parts") sh.setTab("parts"); else if (was !== sel && sh.tab === "parts") sh.side();
      },
      size: (i) => { const m = part(i).mm; return i.img && (i.cut || "none") === "none" ? { w: i.w >= i.h ? m : (m * i.w) / i.h, h: i.w >= i.h ? (m * i.h) / i.w : m } : { w: m, h: m }; },
      can: (i) => ({ scale: !!i.img && !cfg.snap, rotate: !cfg.horizon, dup: !cfg.snap }),
      scale: (i, mm) => (i.mm = Math.round(Math.min(maxImg, Math.max(Math.min(12, maxImg), mm)))),
      inside,
      locked: () => !!cfg.snap,
      lines: (i) => { const a = cfg.area, l = doc.items.filter((x) => x !== i); return cfg.horizon ? null : { x: [a.x + a.w / 2, ...l.map((x) => x.x)], y: [a.y + a.h / 2, ...l.map((x) => x.y)] }; },
      act: (a) => onAct(a),
      drop(s, from) {
        if (!cfg.snap) { s.x = Math.round(s.x * 10) / 10; s.y = Math.round(s.y * 10) / 10; return; }
        // 扣到最近的洞；那個洞有別的鞋扣就互換
        const to = near(cfg.snap, s.x, s.y), other = doc.items.find((i) => i !== s && i.x === to.x && i.y === to.y);
        if (other) { other.x = from.x; other.y = from.y; }
        s.x = to.x; s.y = to.y;
      },
    });
    const sh = DSShell({
      boot, doc,
      hint: cfg.snap ? "拖曳鞋扣可換到其他洞；點選後可旋轉或刪除。" : "拖曳可移動配件；點選後，可由四角的按鈕旋轉、複製、刪除，圖片亦可調整大小。",
      keep: (d) => ({ color: d.color, ...(d.floor ? { floor: d.floor } : {}) }),
      onReplace: () => (sel = null),
      acts: () => { const s = cur(); return (cfg.horizon ? mini("flip", "左右翻轉", !s) : mini("rotL", "左轉", !s) + mini("rotR", "右轉", !s)) + (cfg.snap ? "" : mini("dup", "複製", !s) + mini("front", "移到最上", !s)) + mini("del", "刪除", !s, true); },
      stage(el) { hand.draw(el, K.svg(p, doc, null, { edit: true, attrs: 'class="ds-k-svg" role="img" aria-label="設計畫面"' })); },
      under: () => { const s = cur(); return `<div class="small text-muted text-center">${s ? `已選取：${esc(part(s).name)}` : `已放 ${doc.items.length}／${cfg.max} 個配件`}</div>`; },
      tabs: () => [["parts", "設計"], ...(zone ? [["photo", "相框照片", doc.photo ? "✓" : ""]] : []), ["color", cfg.colorLabel || "底色"], ...(cfg.floors ? [["floor", "地板"]] : []), ["idea", "範例"]],
      panel(t) {
        if (t === "color") return grid(cfg.colors.map((c) => cell(c.id, dot(c.hex), c.name, plus(c.price), doc.color === c.id)).join(""));

        if (t === "photo") return `${upBtn("k-frame-up", doc.photo ? "更換相框照片" : "上傳相框照片", busy, doc.photo ? "btn-outline-primary" : "btn-primary")}<div class="form-text">照片置於相框中央，由店家代印並裝入，加 ${K.PHOTO_PRICE} 元；亦可留空，收到後自行放入。</div>${doc.photo ? `<div class="mt-2">${act("nophoto", "移除照片")}</div>` : ""}`;
        if (t === "floor") return grid(cfg.floors.map((c) => cell(c.id, dot(c.hex), c.name, plus(c.price), doc.floor === c.id)).join(""));

        if (t === "idea") return `<p class="ds-sub mb-2">套用範例後，可再增減與移動配件。</p>${act("sample", "套用範例", "btn-outline-primary")} ${act("random", "隨機擺放")}`;
        const list = open(cfg.parts), cs = [...new Set(list.map((x) => x.category))], s = cur();
        if (!cs.includes(cat)) cat = cs[0];
        const gSws = (on) => `<div class="ds-sws">${cfg.text.colors.map((c) => `<button type="button" class="ds-sw ${c.hex === on ? "on" : ""}" style="background:${c.hex}" data-act="gcol:${c.hex}" aria-label="${esc(c.name)}" title="${esc(c.name)}"></button>`).join("")}</div>`;
        const pick = adding === "parts" ? `<div class="ds-add-box">${cs.length > 1 ? cats(cs, cat, "cat") : ""}${grid(list.filter((x) => x.category === cat).map((x) => cell(x.id, K.icon(x.shape, x.color, x.glyph), x.name, `${plus(x.price)}`, false)).join(""))}</div>`
          : adding === "text" ? `<div class="ds-add-box"><form class="k-glyph"><label class="form-label" for="k-text">輸入文字（每字 ${cfg.text.price} 元）</label><div class="d-flex gap-2"><input class="form-control" id="k-text" maxlength="12" value="${esc(glyph)}" placeholder="例如：旺財"><button class="btn btn-primary flex-shrink-0">排入文字</button></div></form><div class="mt-2">${gSws(gColor)}</div><div class="form-text">自動排成一列；每個字皆可單獨移動與換色。</div></div>` : "";
        // 大小與角度直接在圖上調整；其餘設定按「編輯」展開
        const detail = editing !== sel || !s ? "" : s.img ? `<div class="kama-chips">${Object.entries(K.CUTS).map(([k, n]) => `<button type="button" class="ds-chip-link ${(s.cut || "none") === k ? "on" : ""}" data-act="cut:${k}" aria-pressed="${(s.cut || "none") === k}">${n}</button>`).join("")}${window.DSCutout ? act("icut", "去背") : ""}</div>` : s.g ? gSws(s.c) : "";
        const rows = K.drawOrder(cfg, doc).slice().reverse().map((i) => { const q = part(i); return { id: i.id, hidden: i.hide, name: i.img ? "圖片" : q.name, sub: `${i.img ? `${q.mm} mm・` : ""}${plus(q.price)}`, edit: !!(i.img || i.g), pic: i.img ? `<img src="${esc(fileUrl(i.img))}" alt="">` : K.icon(q.shape, i.c || q.color, q.glyph) }; });
        return addBar([["parts", cfg.partLabel || "配件"], ...(cfg.text ? [["text", "文字"]] : [])], adding, "k-item-up", busy) + pick + window.DSLayers.html([{ key: "", items: rows }], sel, detail);
      },
      onPick(id) {
        if (sh.tab === "color") { doc.color = id; return sh.commit(); }
        if (sh.tab === "floor") { doc.floor = id; return sh.commit(); }
        add(id);
        sh.commit();
      },
      onAct: (a) => onAct(a),
    });
    function onAct(a) {
      if (a.startsWith("cat:")) { cat = a.slice(4); return sh.side(); }
      if (a.startsWith("add:")) { adding = adding === a.slice(4) ? "" : a.slice(4); return sh.side(); }
      if (a === "sample") { sh.replace(boot.sample); return sh.commit(); }
      if (a === "random") { delete doc.manual;
        const list = open(cfg.parts).filter((x) => x.shape !== "letter");
        doc.items = [];
        for (let i = 0; i < Math.min(cfg.max, cfg.snap ? cfg.snap.length : 12); i++) add(list[Math.floor(Math.random() * list.length)].id);
        sel = null;
        return sh.commit();
      }
      const s = cur();
      if (a.startsWith("gcol:")) { gColor = a.slice(5); if (s?.g) { s.c = gColor; return sh.commit(); } return sh.side(); }
      if (a === "nophoto") { delete doc.photo; return sh.commit(); }
      if (!s) return;
      if (a.startsWith("cut:")) s.cut = a.slice(4);
      if (a === "icut") return void openCut(s.img, (b) => addImage(b, s.id), sh.status);
      if (a === "flip") s.flip = !s.flip;
      if (a === "rotL") s.rot = ((s.rot || 0) - 15) % 360;
      if (a === "rotR") s.rot = ((s.rot || 0) + 15) % 360;
      if (a === "del") { doc.items = doc.items.filter((i) => i !== s); sel = null; }
      if (a === "front") { doc.items = [...K.drawOrder(cfg, doc).filter((i) => i !== s), s]; if (cfg.horizon) doc.manual = true; }
      if (a === "dup" && doc.items.length < cfg.max) { const n = { ...s, id: uid(), ...spot(part(s)) }; doc.items.push(n); sel = n.id; }
      sh.commit();
    }
    function add(id) {
      if (doc.items.length >= cfg.max || (cfg.snap && !freeSnap().length)) return sh.status(cfg.snap ? "所有的洞都已扣上鞋扣，請先刪除一個。" : `最多放置 ${cfg.max} 個配件。`);
      const at = cfg.snap ? freeSnap()[0] : spot(part(id));
      const n = { id: uid(), part: id, x: at.x, y: at.y, rot: 0 };
      doc.items.push(n);
      sel = n.id;
    }
    /** 上傳圖片當配件；給 id 就是換掉那一張（去背後） */
    async function addImage(blob, id) {
      if (!id && (doc.items.length >= cfg.max || (cfg.snap && !freeSnap().length))) return sh.status("已達可放置的數量上限，請先刪除一個。");
      busy = true; sh.side();
      try {
        const j = await uploadImage(blob), old = doc.items.find((i) => i.id === id);
        await loadImg(fileUrl(j.id));
        if (old) Object.assign(old, { img: j.id, w: j.width, h: j.height });
        else { const n = { id: uid(), img: j.id, w: j.width, h: j.height, mm: Math.min(maxImg, cfg.snap ? 22 : Math.max(20, Math.round(maxImg * 0.45))), cut: cfg.snap ? "circle" : "none", rot: 0 }; Object.assign(n, cfg.snap ? { x: freeSnap()[0].x, y: freeSnap()[0].y } : spot(part(n))); doc.items.push(n); sel = n.id; adding = ""; }
        busy = false; sh.commit();
      } catch (e) { busy = false; sh.side(); sh.status(e.message || "上傳失敗，請稍後再試。"); }
    }
    sh.root.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (e.target.matches(".k-item-up")) { e.target.value = ""; return addImage(f); }
      if (!e.target.matches(".k-frame-up")) return;
      e.target.value = "";
      busy = true; sh.side();
      try { const j = await uploadImage(f); doc.photo = { id: j.id, w: j.width, h: j.height }; } catch (err) { sh.status(err.message); }
      busy = false; sh.commit();
    }, sh.sig);
    // 文字排成一列置中；放不下就換行
    sh.root.addEventListener("submit", (e) => {
      if (!e.target.matches(".k-glyph")) return;
      e.preventDefault();
      glyph = e.target.querySelector("input").value.trim();
      const chars = [...glyph.replace(/\s+/g, "")];
      if (!chars.length) return sh.status("請先輸入文字。");
      doc.items = doc.items.filter((i) => !i.g);
      if (doc.items.length + chars.length > cfg.max) { sh.status(`最多放置 ${cfg.max} 個，請減少字數。`); return sh.commit(); }
      const a = cfg.area, m = cfg.text.mm, fitN = Math.max(1, Math.floor(a.w / (m * 0.96))), rows = Math.ceil(chars.length / fitN), per = Math.ceil(chars.length / rows); // 每列字數平均
      chars.forEach((g, i) => { const r = Math.floor(i / per), n = Math.min(per, chars.length - r * per), step = Math.min(m * 1.05, a.w / n); doc.items.push({ id: uid(), g, c: gColor, x: a.x + a.w / 2 + ((i % per) - (n - 1) / 2) * step, y: a.y + a.h / 2 + (r - (rows - 1) / 2) * m * 1.1, rot: 0 }); });
      doc.items.filter((i) => i.g).forEach(inside);
      // 被文字蓋到的小物與圖片，移到空的地方
      const gs = doc.items.filter((i) => i.g), hit = (i) => gs.some((t) => Math.hypot(t.x - i.x, t.y - i.y) < (part(i).mm + m) / 2 - 2);
      for (const i of doc.items.filter((x) => !x.g && hit(x))) { const all = doc.items; doc.items = all.filter((x) => x !== i); if (i.img) i.mm = Math.min(i.mm, Math.max(20, Math.round((a.h - rows * m) / (rows > 1 ? 1 : 1.2)))); const s = spot(part(i)); doc.items = all; i.x = s.x; i.y = s.y; }
      sel = null; adding = "";
      sh.commit();
    }, sh.sig);
    hand.bind(sh);
    bindLayers(sh, doc, () => "", (id) => { sel = id; if (id) adding = ""; }, (id) => (editing = editing === id ? null : id));
    sh.start();
  };

  // ───────── 選色選材質 ─────────
  mount.recolor = () => {
    const boot = bootOf(), cfg = boot.config, doc = docOf(boot, "recolor"), p = { mode: "recolor", cfg };
    let sel = cfg.areas[0].id, group = "";
    const mat = (id) => K.find(cfg.materials, id);
    const matPic = (m) => `<span class="ds-swatch sq" style="background:${m.tex && m.hex2 ? `linear-gradient(135deg,${m.hex} 50%,${m.hex2} 50%)` : m.hex}"></span>`;
    const sh = DSShell({
      boot, doc,
      hint: "點選圖上的部位，再挑選顏色與材質。",
      onReplace: () => {},
      acts: () => mini("random", "隨機配色") + mini("sample", "套用範例"),
      stage(el) { el.innerHTML = K.svg(p, doc, null, { edit: true, sel, attrs: 'class="ds-k-svg" role="img" aria-label="設計畫面"' }); },
      under: () => `<div class="kama-chips justify-content-center">${cfg.areas.map((a) => `<button type="button" class="ds-chip-link ${a.id === sel ? "on" : ""}" data-act="area:${a.id}" aria-pressed="${a.id === sel}">${esc(a.name)}</button>`).join("")}</div>`,
      tabs: () => [["mat", "顏色與材質"], ...(cfg.textMax ? [["text", cfg.textLabel]] : [])],
      panel(t) {
        if (t === "text") return `<label class="form-label" for="k-text">${esc(cfg.textLabel)}（最多 ${cfg.textMax} 字，${plus(cfg.textPrice)}）</label><input class="form-control" id="k-text" maxlength="${cfg.textMax}" value="${esc(doc.text)}" placeholder="例如：DIY" autocapitalize="characters"><div class="form-text">僅限英文字母${/0-9/.test(cfg.textPattern) ? "與數字" : ""}；不需要請留空。</div>`;
        const a = K.find(cfg.areas, sel), list = open(cfg.materials).filter((m) => a.groups.includes(m.group)), gs = [...new Set(list.map((m) => m.group))];
        if (!gs.includes(group)) group = mat(doc.parts[sel])?.group || gs[0];
        if (!gs.includes(group)) group = gs[0];
        return `<div class="mb-2"><b>${esc(a.name)}</b>：${esc(mat(doc.parts[sel])?.name || "")}</div>${gs.length > 1 ? cats(gs, group, "group") : ""}${grid(list.filter((m) => m.group === group).map((m) => cell(m.id, matPic(m), m.name, plus(m.price), doc.parts[sel] === m.id)).join(""))}<div class="mt-2">${act("all", "其他部位也使用此材質")}</div>`;
      },
      onPick(id) { doc.parts[sel] = id; sh.commit(); },
      onAct(a) {
        if (a.startsWith("area:")) return choose(a.slice(5));
        if (a.startsWith("group:")) { group = a.slice(6); return sh.side(); }
        if (a === "sample") sh.replace(boot.sample);
        const fits = (x, m) => x.groups.includes(m.group);
        if (a === "all") { const m = mat(doc.parts[sel]); for (const x of cfg.areas) if (fits(x, m)) doc.parts[x.id] = m.id; }
        if (a === "random") for (const x of cfg.areas) { const l = open(cfg.materials).filter((m) => fits(x, m)); doc.parts[x.id] = l[Math.floor(Math.random() * l.length)].id; }
        sh.commit();
      },
    });
    function choose(id) { sel = id; group = mat(doc.parts[id])?.group || ""; if (sh.tab !== "mat") sh.setTab("mat"); sh.stage(); sh.side(); }
    sh.$(".ds-k-stage").addEventListener("click", (e) => { const g = e.target.closest("[data-area]"); if (g) choose(g.dataset.area); }, sh.sig);
    sh.root.addEventListener("input", (e) => {
      if (e.target.id !== "k-text") return;
      doc.text = [...e.target.value].filter((ch) => new RegExp(cfg.textPattern).test(ch)).join("").toUpperCase().slice(0, cfg.textMax);
      sh.stage();
    }, sh.sig);
    sh.root.addEventListener("change", (e) => e.target.id === "k-text" && sh.commit(), sh.sig);
    sh.start();
  };

  // ───────── 格子圖案 ─────────
  mount.grid = () => {
    const boot = bootOf(), cfg = boot.config, doc = docOf(boot, "grid");
    let tool = "pen", color = 8, mirror = false, zoom = 1, ox = 0, oy = 0, photo = null, maxColors = 12;
    const TOOLS = [["pen", "畫筆"], ["fill", "填滿"], ["erase", "橡皮擦"], ["pick", "吸色"], ["move", "移動"]];
    let cv = null;
    const sh = DSShell({
      boot, doc,
      hint: "於格子上點選或拖曳即可上色；放大後以「移動」調整位置。",
      keep: (d) => ({ size: d.size, cells: K.gridNew(d.size) }),
      onReplace: () => ((zoom = 1), (ox = oy = 0)),
      acts: () => mini("zoom", zoom > 1 ? `放大 ${zoom} 倍` : "放大") + mini("mirror", mirror ? "✓ 左右對稱" : "左右對稱"),
      stage(el) {
        if (!cv || !el.contains(cv)) { el.innerHTML = `<canvas class="ds-k-grid" width="960" height="960" aria-label="格子畫布"></canvas>`; cv = el.firstChild; }
        draw();
      },
      under: () => `<div class="ds-k-toolrow" role="group" aria-label="繪圖工具">${TOOLS.map(([id, n]) => `<button type="button" class="ds-chip-link ${tool === id ? "on" : ""}" data-act="tool:${id}" aria-pressed="${tool === id}">${n}</button>`).join("")}</div>`,
      tabs: () => [["color", "顏色"], ["photo", "照片轉圖"], ["size", "尺寸"], ["idea", "範例"], ["count", "用量"]],
      panel(t) {
        if (t === "color") return `<div class="mb-2">目前顏色：<b>${esc(cfg.palette[color]?.name || "")}</b></div><div class="ds-sws">${cfg.palette.map((c, i) => (c.active === false ? "" : `<button type="button" class="ds-sw ${i === color ? "on" : ""}" style="background:${c.hex}" data-pick="${i}" aria-label="${esc(c.name)}" title="${esc(c.name)}" ${i === color ? 'aria-pressed="true"' : ""}></button>`)).join("")}</div>`;
        if (t === "photo") return `<p class="ds-sub mb-2">主體明確、背景單純的照片，轉換效果較佳。</p><label class="btn btn-outline-primary">${photo ? "更換照片" : "選擇照片"}<input type="file" accept="image/jpeg,image/png,image/webp" hidden class="k-photo"></label>${photo ? `<div class="ds-range"><label for="k-max">使用顏色數</label><output>${maxColors} 色</output><input type="range" class="form-range" id="k-max" min="3" max="24" value="${maxColors}"></div><div class="small text-muted">顏色越少，圖案越簡潔，製作也越快。</div>` : ""}<div class="small text-muted mt-2">轉換將取代目前的圖案，仍可點選「復原」。</div>`;
        if (t === "size") return grid(cfg.sizes.map((s) => cell(s.n, `<b>${s.n}</b>`, s.name, plus(s.price), doc.size === s.n)).join("")) + `<div class="small text-muted mt-2">變更尺寸時，目前的圖案會保留並置中。</div>`;
        if (t === "idea") return grid(cfg.patterns.map((x, i) => cell(i, K.svg({ mode: "grid", cfg }, x), x.name, "點選套用", false)).join(""));
        const r = K.sheet({ mode: "grid", cfg }, doc).rows;
        return r.length ? `<div class="mb-2">共 ${r.reduce((n, x) => n + x[2], 0)} ${esc(cfg.unit)}、${r.length} 色</div><div class="ds-k-count">${r.map(([n, hex, q]) => `<div><span class="ds-k-dot" style="background:${hex}"></span>${esc(n)}<b>${q}</b></div>`).join("")}</div>` : `<div class="text-muted">尚未畫上圖案。</div>`;
      },
      onPick(v) {
        if (sh.tab === "color") { color = Number(v); if (tool === "erase" || tool === "pick" || tool === "move") tool = "pen"; sh.stage(); return sh.side(); }
        if (sh.tab === "size") resize(Number(v));
        if (sh.tab === "idea") { const x = cfg.patterns[Number(v)], n = doc.size; sh.replace({ mode: "grid", size: x.size, cells: x.cells }); resize(Math.max(n, x.size)); }
        sh.commit();
      },
      onAct(a) {
        if (a.startsWith("tool:")) { tool = a.slice(5); return sh.stage(); }
        if (a === "mirror") { mirror = !mirror; return sh.stage(); }
        if (a === "zoom") { zoom = zoom >= 3 ? 1 : zoom + 1; ox = oy = (1 - zoom) * 480; if (zoom === 1) { ox = oy = 0; if (tool === "move") tool = "pen"; } return sh.stage(); }
      },
    });
    function resize(n) {
      if (n === doc.size) return;
      const o = Math.floor((n - doc.size) / 2), out = K.gridNew(n);
      doc.cells.forEach((v, i) => { const x = (i % doc.size) + o, y = Math.floor(i / doc.size) + o; if (x >= 0 && y >= 0 && x < n && y < n) out[y * n + x] = v; });
      doc.size = n;
      doc.cells = out;
    }
    function draw() {
      const g = cv.getContext("2d"), n = doc.size, s = (960 / n) * zoom;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = cfg.style === "stitch" ? "#fbf7ef" : "#fff";
      g.fillRect(0, 0, 960, 960);
      g.setTransform(1, 0, 0, 1, ox, oy);
      g.lineCap = "round";
      doc.cells.forEach((v, i) => {
        if (v < 0 || !cfg.palette[v]) return;
        const x = (i % n) * s, y = Math.floor(i / n) * s, c = cfg.palette[v].hex;
        if (cfg.style === "bead") { g.strokeStyle = c; g.lineWidth = s * 0.28; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.34, 0, 7); g.stroke(); if (c === "#ffffff") { g.strokeStyle = "#cbd5e1"; g.lineWidth = 1.5; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.48, 0, 7); g.stroke(); } }
        else if (cfg.style === "stitch") { g.strokeStyle = c; g.lineWidth = s * 0.3; g.beginPath(); g.moveTo(x + s * 0.2, y + s * 0.2); g.lineTo(x + s * 0.8, y + s * 0.8); g.moveTo(x + s * 0.8, y + s * 0.2); g.lineTo(x + s * 0.2, y + s * 0.8); g.stroke(); }
        else { const k = s * 0.28; g.fillStyle = c; g.fillRect(x, y, s, s); g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x + s - k, y + k); g.lineTo(x + k, y + k); g.fill(); g.fillStyle = "rgba(0,0,0,.22)"; g.beginPath(); g.moveTo(x, y + s); g.lineTo(x + s, y + s); g.lineTo(x + s - k, y + s - k); g.lineTo(x + k, y + s - k); g.fill(); }
      });
      g.lineCap = "butt";
      for (let i = 0; i <= n; i++) { g.strokeStyle = i % 8 ? "rgba(120,100,70,.18)" : "rgba(120,100,70,.5)"; g.lineWidth = i % 8 ? 1 : 1.6; g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, n * s); g.moveTo(0, i * s); g.lineTo(n * s, i * s); g.stroke(); }
      if (mirror) { g.strokeStyle = "#2563eb"; g.lineWidth = 3; g.setLineDash([14, 10]); g.beginPath(); g.moveTo((n * s) / 2, 0); g.lineTo((n * s) / 2, n * s); g.stroke(); g.setLineDash([]); }
    }
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 960, ((e.clientY - r.top) / r.height) * 960]; };
    const cellAt = ([px, py]) => { const n = doc.size, s = (960 / n) * zoom, x = Math.floor((px - ox) / s), y = Math.floor((py - oy) / s); return x < 0 || y < 0 || x >= n || y >= n ? null : [x, y]; };
    const setCell = (x, y, v) => { const n = doc.size; doc.cells[y * n + x] = v; if (mirror) doc.cells[y * n + (n - 1 - x)] = v; };
    function flood(x, y, v) {
      const n = doc.size, from = doc.cells[y * n + x];
      if (from === v) return;
      const q = [[x, y]];
      while (q.length) { const [a, b] = q.pop(); if (a < 0 || b < 0 || a >= n || b >= n || doc.cells[b * n + a] !== from) continue; doc.cells[b * n + a] = v; q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
    }
    let prev = null;
    const st = sh.$(".ds-k-stage");
    st.addEventListener("pointerdown", (e) => {
      if (e.target !== cv) return;
      cv.setPointerCapture(e.pointerId);
      const q = pos(e), c = cellAt(q);
      if (tool === "move") return void (prev = { q });
      if (!c) return;
      if (tool === "pick") { const v = doc.cells[c[1] * doc.size + c[0]]; if (v >= 0) { color = v; tool = "pen"; sh.stage(); sh.side(); } return; }
      if (tool === "fill") { flood(c[0], c[1], color); if (mirror) flood(doc.size - 1 - c[0], c[1], color); return sh.commit(); }
      setCell(c[0], c[1], tool === "erase" ? -1 : color);
      prev = { c };
      draw();
    }, sh.sig);
    st.addEventListener("pointermove", (e) => {
      if (!prev) return;
      const q = pos(e);
      if (prev.q) { const lim = (1 - zoom) * 960; ox = Math.min(0, Math.max(lim, ox + q[0] - prev.q[0])); oy = Math.min(0, Math.max(lim, oy + q[1] - prev.q[1])); prev.q = q; return draw(); }
      const c = cellAt(q);
      if (!c) return;
      // 拖得快也不會斷：把中間的格子補滿
      const [a, b] = prev.c, k = Math.max(Math.abs(c[0] - a), Math.abs(c[1] - b), 1);
      for (let i = 1; i <= k; i++) setCell(Math.round(a + ((c[0] - a) * i) / k), Math.round(b + ((c[1] - b) * i) / k), tool === "erase" ? -1 : color);
      prev.c = c;
      draw();
    }, sh.sig);
    const end = () => { if (prev?.c) sh.commit(); prev = null; };
    st.addEventListener("pointerup", end, sh.sig);
    st.addEventListener("pointercancel", end, sh.sig);

    function convert() {
      const n = doc.size, c = document.createElement("canvas");
      // 先縮到 4 倍再縮到格子大小，顏色比較平均
      const w = photo.naturalWidth, h = photo.naturalHeight, side = Math.min(w, h);
      c.width = c.height = n * 4;
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(photo, (w - side) / 2, (h - side) / 2, side, side, 0, 0, n * 4, n * 4);
      const src = g.getImageData(0, 0, n * 4, n * 4).data, small = new Uint8ClampedArray(n * n * 4);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let ch = 0; ch < 4; ch++) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += src[((y * 4 + j) * n * 4 + x * 4 + i) * 4 + ch]; small[(y * n + x) * 4 + ch] = s / 16; }
      const on = cfg.palette.map((_, i) => i).filter((i) => cfg.palette[i].active !== false);
      let cells = K.quantize(small, cfg.palette, on);
      const m = new Map();
      cells.forEach((v) => v >= 0 && m.set(v, (m.get(v) || 0) + 1));
      if (m.size > maxColors) cells = K.quantize(small, cfg.palette, [...m].sort((a, b) => b[1] - a[1]).slice(0, maxColors).map((x) => x[0]));
      doc.cells = cells;
      sh.commit();
    }
    sh.root.addEventListener("change", (e) => {
      if (e.target.id === "k-max") { maxColors = Number(e.target.value); return convert(); }
      if (!e.target.matches(".k-photo")) return;
      const f = e.target.files[0];
      if (!f) return;
      const img = new Image();
      img.onload = () => { photo = img; convert(); };
      img.onerror = () => sh.status("無法開啟此圖片；iPhone 的 HEIC 檔請先轉存為 JPG。");
      img.src = URL.createObjectURL(f);
    }, sh.sig);
    sh.root.addEventListener("input", (e) => { if (e.target.id === "k-max") e.target.previousElementSibling.textContent = `${e.target.value} 色`; }, sh.sig);
    sh.start();
  };

  // ───────── 材料組合 ─────────
  mount.combo = () => {
    const boot = bootOf(), cfg = boot.config, doc = docOf(boot, "combo"), p = { mode: "combo", cfg };
    const steps = cfg.steps, got = (id) => (doc.pick[id] ||= []);
    const order = () => [...steps.map((s) => s.id), ...(cfg.textMax ? ["_text"] : [])];
    const sh = DSShell({
      boot, doc,
      hint: "依序完成各步驟，畫面會同步顯示成品。",
      acts: () => mini("sample", "套用範例") + mini("random", "隨機搭配"),
      stage(el) { el.innerHTML = K.svg(p, doc, null, { edit: true, attrs: 'class="ds-k-svg" role="img" aria-label="成品預覽"' }); },
      tabs: () => [...steps.map((s, i) => [s.id, `${i + 1} ${s.name}`, got(s.id).length ? (s.type === "one" ? "✓" : String(got(s.id).length)) : ""]), ...(cfg.textMax ? [["_text", `${steps.length + 1} ${cfg.textLabel}`, doc.text ? "✓" : ""]] : [])],
      panel(t) {
        const i = order().indexOf(t), nav = `<div class="d-flex justify-content-between mt-3">${i ? act("prev", "上一步") : "<span></span>"}${i < order().length - 1 ? act("next", "下一步", "btn-outline-primary") : ""}</div>`;
        if (t === "_text") return `<label class="form-label" for="k-text">${esc(cfg.textLabel)}（最多 ${cfg.textMax} 字）</label><input class="form-control" id="k-text" maxlength="${cfg.textMax}" value="${esc(doc.text)}" placeholder="例如：生日快樂"><div class="form-text">不需要請留空。</div>${nav}`;
        const s = steps[i], g = got(s.id);
        const rule = s.type === "one" ? "選擇一項。" : s.type === "many" ? `可複選${s.min ? `，至少 ${s.min} 項` : ""}，最多 ${s.max} 項。` : `可重複選擇${s.min ? `，至少 ${s.min} 個` : ""}，最多 ${s.max} 個；已選 ${g.length} 個。`;
        return `<p class="ds-sub mb-2">${rule}</p>${(cfg.preview ? (h) => `<div class="ds-k-big">${grid(h)}</div>` : grid)(open(s.options).map((o) => { const n = g.filter((x) => x === o.id).length; const c = cellBtn(o.id, cfg.preview ? K.svg(p, { ...doc, text: "", pick: { ...Object.fromEntries(steps.map((x) => [x.id, [x.options[0].id]])), ...Object.fromEntries(Object.entries(doc.pick).filter(([, v]) => v.length)), [s.id]: [o.id] } }) : o.shape && K.icon && !["glass", "tin", "pot", "wood", "jar", "bar", "bag", "card"].includes(o.shape) && !o.shape.startsWith("_") ? K.icon(o.shape, o.hex) : dot(o.hex), o.name, plus(o.price), n > 0); return s.type === "count" ? `<div class="col ds-k-qty">${c}${n ? `<div><button type="button" class="ds-mini" data-act="less:${o.id}" aria-label="減少${esc(o.name)}">減少</button><b>${n}</b></div>` : ""}</div>` : `<div class="col">${c}</div>`; }).join(""))}${nav}`;
      },
      onPick(id) {
        const s = steps.find((x) => x.id === sh.tab), g = got(s.id);
        if (s.type === "one") doc.pick[s.id] = [id];
        else if (s.type === "many" && g.includes(id)) doc.pick[s.id] = g.filter((x) => x !== id);
        else if (g.length >= s.max) return sh.status(`「${s.name}」最多 ${s.max} 項，請先減少其他項目。`);
        else g.push(id);
        sh.commit();
      },
      onAct(a) {
        const o = order(), i = o.indexOf(sh.tab);
        if (a === "next") return sh.setTab(o[i + 1]);
        if (a === "prev") return sh.setTab(o[i - 1]);
        if (a.startsWith("less:")) { const g = got(sh.tab); g.splice(g.lastIndexOf(a.slice(5)), 1); }
        if (a === "sample") sh.replace(boot.sample);
        if (a === "random") for (const s of steps) { const l = open(s.options), n = s.type === "one" ? 1 : Math.max(s.min, Math.ceil(s.max * 0.6)); const pool = [...l].sort(() => Math.random() - 0.5); doc.pick[s.id] = s.type === "count" ? Array.from({ length: n }, () => pool[Math.floor(Math.random() * Math.min(3, pool.length))].id) : pool.slice(0, n).map((x) => x.id); }
        sh.commit();
      },
    });
    sh.root.addEventListener("input", (e) => { if (e.target.id === "k-text") { doc.text = e.target.value.slice(0, cfg.textMax); sh.stage(); } }, sh.sig);
    sh.root.addEventListener("change", (e) => e.target.id === "k-text" && sh.commit(), sh.sig);
    sh.start();
  };

  // ───────── 刻字印章 ─────────
  mount.stamp = () => {
    const boot = bootOf(), cfg = boot.config, doc = docOf(boot, "stamp"), p = { mode: "stamp", cfg };
    const FN = { sans: "黑體", serif: "明體", round: "圓體", hand: "楷體", abril: "Abril", pacifico: "Pacifico" }, FR = { none: "無框", single: "單框", double: "雙框", soft: "圓角框", dash: "虛線框" };
    const IC = { none: "不使用", paw: "腳印", cat: "貓咪", bone: "骨頭", heart: "愛心", star: "星星", flower: "花朵", leaf: "葉子", book: "書本", moon: "月亮", mountain: "山", cloud: "雲朵" };
    const chip = (key, v, on, t) => `<button type="button" class="ds-chip-link ${on ? "on" : ""}" data-act="${key}:${v}" aria-pressed="${on}">${t}</button>`;
    let raw = null, live = "", busy = false;
    /** 照片 → 單色透明圖。mono：依深淺分成有墨與無墨；line：只留輪廓線。回傳裁掉空白後的畫布 */
    function toMask(img, q) {
      const k = Math.min(1, 700 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(8, Math.round(img.naturalWidth * k)), h = Math.max(8, Math.round(img.naturalHeight * k));
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h), px = d.data, n = w * h, a = new Float32Array(n);
      for (let i = 0; i < n; i++) { const al = px[i * 4 + 3] / 255; a[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) * al + 255 * (1 - al); }
      const blur = (src, r) => { const t = new Float32Array(n), o = new Float32Array(n), W = 2 * r + 1; for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += src[y * w + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { t[y * w + x] = s / W; s += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / W; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } } return o; };
      const s1 = blur(a, 1), v = q.level ?? 0.5, soft = (x) => Math.max(0, Math.min(1, x));
      let on;
      if (q.style === "line") { const s2 = blur(blur(a, 5), 5), t = 22 - v * 20; on = (i) => soft((s2[i] - s1[i] - t) / 3 + 0.5); }
      else {
        // 自動找深淺的分界（大津法），再依滑桿微調
        const H = new Array(256).fill(0); let N = 0, sum = 0;
        for (let i = 0; i < n; i++) if (px[i * 4 + 3] > 60) { const b = Math.round(Math.min(255, s1[i])); H[b]++; N++; sum += b; }
        let wB = 0, sB = 0, best = -1, lo = 127, hi = 127;
        for (let i = 0; i < 256; i++) { wB += H[i]; if (!wB || wB === N) continue; sB += i * H[i]; const m = sB / wB - (sum - sB) / (N - wB), z = wB * (N - wB) * m * m; if (z > best * 1.0001) { best = z; lo = hi = i; } else if (z >= best * 0.9999) hi = i; }
        const t = (lo + hi) / 2 + 0.5 + (v - 0.5) * 220; on = (i) => soft((t - s1[i]) / 8 + 0.5);
      }
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let i = 0; i < n; i++) { const al = px[i * 4 + 3]; let m = on(i); if (q.neg) m = 1 - m; m = Math.round(m * al); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 0; px[i * 4 + 3] = m; if (m > 100) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (x1 < 0) return null;
      g.putImageData(d, 0, 0);
      const o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext("2d").drawImage(c, -x0, -y0);
      return o;
    }
    async function remake(save) {
      const q = doc.photo;
      if (!q) return;
      try {
        raw ||= { id: q.raw, img: await loadImg(fileUrl(q.raw)) };
        if (raw.id !== q.raw) raw = { id: q.raw, img: await loadImg(fileUrl(q.raw)) };
        const c = toMask(raw.img, q);
        if (!c) return sh.status("目前的設定下圖案是空白的，請調整深淺。");
        Object.assign(q, { w: c.width, h: c.height });
        live = c.toDataURL();
        sh.stage();
        if (!save) return;
        const j = await upload(await new Promise((r) => c.toBlob(r, "image/png")), "stamp.png");
        q.mask = j.id;
        const im = new Image(); im.src = fileUrl(j.id); await im.decode().catch(() => {});
        live = "";
        sh.commit();
      } catch (e) { sh.status(e.message || "圖片處理失敗，請稍後再試。"); }
    }
    /** 換一張原圖：縮到 1600 像素內，去背過的保留透明 */
    async function setRaw(blob) {
      busy = true; sh.side();
      try {
        const j = await uploadImage(blob);
        doc.photo = { style: "mono", level: 0.5, neg: false, size: 0.6, ...(doc.photo || {}), raw: j.id };
        doc.icon = "photo";
        await remake(true);
      } catch (e) { sh.status(e.message || "上傳失敗，請稍後再試。"); }
      busy = false; sh.side();
    }
    const photoPanel = () => {
      const q = doc.photo, on = doc.icon === "photo" && q;
      const slide = (id, name, v) => `<div class="ds-range"><label for="${id}">${name}</label><output></output><input type="range" class="form-range" id="${id}" min="0" max="1" step="0.02" value="${v}"></div>`;
      return `<div class="ds-k-up">${upBtn("k-stamp-up", on ? "更換圖片" : "上傳自己的圖片", busy, on ? "btn-outline-primary" : "btn-primary")}
        ${on ? `<div class="kama-chips mt-2">${chip("pstyle", "mono", q.style !== "line", "黑白塊面")}${chip("pstyle", "line", q.style === "line", "線條")}${chip("pneg", q.neg ? "" : "1", !!q.neg, "深淺反轉")}</div>${slide("k-level", "深淺（往右墨色較多）", q.level)}${slide("k-psize", "圖片大小（有文字時）", q.size)}<div class="ds-btns mt-1">${window.DSCutout ? act("pcut", "去背") : ""}${act("premove", "移除圖片")}</div>` : ""}
        <div class="small text-muted mt-1">${on ? "背景雜亂時，先「去背」效果較佳。" : "照片、手繪或標誌皆可，將自動轉為單色。請使用自己拍攝或已取得授權的圖片。"}</div></div><div class="form-label mt-3">或選擇內建圖案</div>`;
    };
    const sh = DSShell({
      boot, doc,
      hint: "上方為蓋印後的樣子，下方為印章本體。",
      acts: () => mini("sample", "套用範例"),
      stage(el) { el.innerHTML = K.svg(p, doc, null, { edit: true, maskUrl: live, attrs: 'class="ds-k-svg" role="img" aria-label="印章預覽"' }); },
      tabs: () => [["text", "文字"], ["style", "字體與外框"], ["icon", "圖案"], ["size", "尺寸"], ["body", "墨色與握柄"]],
      panel(t) {
        if (t === "text") return `<label class="form-label" for="k-text">文字（最多 ${cfg.maxText} 字，可換行）</label><textarea class="form-control" id="k-text" rows="2" maxlength="${cfg.maxText + 2}" placeholder="${esc(cfg.ph)}">${esc(doc.text)}</textarea>
          <label class="form-label mt-2" for="k-sub">下方小字（選填）</label><input class="form-control" id="k-sub" maxlength="16" value="${esc(doc.sub)}" placeholder="${esc(cfg.subPh || "例如：2027")}">
          <div class="form-label mt-2">排列</div><div class="kama-chips">${chip("dir", "h", doc.dir !== "v", "橫排")}${chip("dir", "v", doc.dir === "v", "直排（由右至左）")}</div>
          ${cfg.shape === "square" ? `<div class="form-label mt-2">結尾</div><div class="kama-chips">${chip("seal", "", !doc.seal, "不加字")}${chip("seal", "1", !!doc.seal, "加上「印」字")}</div>` : ""}`;
        if (t === "style") return `<div class="form-label">字體</div><div class="row row-cols-2 row-cols-md-4 row-cols-lg-2 g-2">${cfg.fonts.map((f) => `<div class="col"><button type="button" class="ds-font w-100 h-100 ${doc.font === f ? "on" : ""}" data-act="font:${f}" aria-pressed="${doc.font === f}"><span style="font-family:${window.DSDraw ? esc(DSDraw.fontCss(f)) : "inherit"}">${esc((doc.text || "").replace(/\n/g, "").slice(0, 5) || "藏書章")}</span><small>${FN[f]}</small></button></div>`).join("")}</div><div class="form-label mt-3">外框</div><div class="kama-chips">${cfg.frames.map((f) => chip("frame", f, doc.frame === f, FR[f])).join("")}</div><div class="form-label mt-3">刻法</div><div class="kama-chips">${chip("inv", "", !doc.inv, "陽刻（字有顏色）")}${chip("inv", "1", !!doc.inv, "陰刻（底有顏色）")}</div>`;
        if (t === "icon") return photoPanel() + grid(cfg.icons.map((k) => cell(k, k === "none" ? "—" : `<svg viewBox="-1.200 -1.200 2.400 2.400" fill="#44403c" color="#44403c" aria-hidden="true">${K.MONO[k]}</svg>`, IC[k], "不加價", doc.icon === k)).join(""));
        if (t === "size") return grid(cfg.sizes.map((z) => cell(z.id, `<b>${z.w}</b>`, `${z.w} × ${z.h} mm`, plus(z.price), doc.size === z.id)).join("")) + `<div class="small text-muted mt-2">字數較多時，請選擇較大的尺寸。</div>`;
        return `<div class="form-label">墨色</div><div class="kama-chips">${cfg.inks.map((i) => chip("ink", i.id, doc.ink === i.id, `<span class="ds-k-dot" style="background:${i.hex}"></span> ${esc(i.name)}`)).join("")}</div><div class="form-label mt-3">握柄</div>${grid(open(cfg.handles).map((h) => cell(h.id, dot(h.hex), h.name, plus(h.price), doc.handle === h.id)).join(""))}`;
      },
      onPick(id) { doc[{ icon: "icon", size: "size", body: "handle" }[sh.tab]] = id; sh.commit(); },
      onAct(a) {
        const [k, v] = a.split(":");
        if (k === "pstyle") { doc.photo.style = v; doc.photo.level = 0.5; return remake(true); }
        if (k === "pneg") { doc.photo.neg = v === "1"; return remake(true); }
        if (k === "pcut") return void openCut(doc.photo.raw, setRaw, sh.status);
        if (k === "premove") { delete doc.photo; doc.icon = "none"; }
        else if (k === "sample") sh.replace(boot.sample);
        else doc[k] = k === "inv" || k === "seal" ? v === "1" : v;
        sh.commit();
      },
    });
    sh.root.addEventListener("input", (e) => { const k = { "k-text": "text", "k-sub": "sub" }[e.target.id]; if (k) { doc[k] = e.target.value; sh.stage(); } }, sh.sig);
    sh.root.addEventListener("input", (e) => { if (e.target.id === "k-level") { doc.photo.level = Number(e.target.value); remake(false); } if (e.target.id === "k-psize") { doc.photo.size = Number(e.target.value); sh.stage(); } }, sh.sig);
    sh.root.addEventListener("change", (e) => {
      if (["k-text", "k-sub", "k-psize"].includes(e.target.id)) sh.commit();
      if (e.target.id === "k-level") remake(true);
      if (e.target.matches(".k-stamp-up")) { const f = e.target.files[0]; e.target.value = ""; if (f) setRaw(f); }
    }, sh.sig);
    sh.start();
  };

  // ───────── 編織圖樣 ─────────
  mount.weave = () => {
    const boot = bootOf(), cfg = boot.config, doc = docOf(boot, "weave"), p = { mode: "weave", cfg };
    let at = 0;
    const on = () => cfg.palette.map((_, i) => i).filter((i) => cfg.palette[i].active !== false);
    const sh = DSShell({
      boot, doc,
      hint: "先點選一個線色，再從色盤挑選要換成的顏色。",
      onReplace: () => (at = 0),
      acts: () => mini("random", "隨機配色") + mini("sample", "套用範例"),
      stage(el) { el.innerHTML = K.svg(p, doc, null, { edit: true, attrs: 'class="ds-k-svg" role="img" aria-label="編織預覽"' }); },
      under: () => `<div class="ds-k-yarn" role="group" aria-label="線色順序">${doc.colors.map((c, i) => `<button type="button" class="ds-sw ${i === at ? "on" : ""}" style="background:${cfg.palette[c].hex}" data-act="at:${i}" aria-label="第 ${i + 1} 色 ${esc(cfg.palette[c].name)}" aria-pressed="${i === at}"></button>`).join("")}${mini("add", "加一色", doc.colors.length >= cfg.maxColors)}${mini("less", "減一色", doc.colors.length <= 2)}</div>`,
      tabs: () => [["color", "線色"], ["pattern", "織法"], ["size", "尺寸"]],
      panel(t) {
        if (t === "color") return `<div class="mb-2">第 ${at + 1} 色：<b>${esc(cfg.palette[doc.colors[at]].name)}</b></div><div class="ds-sws">${on().map((i) => `<button type="button" class="ds-sw ${i === doc.colors[at] ? "on" : ""}" style="background:${cfg.palette[i].hex}" data-pick="${i}" aria-label="${esc(cfg.palette[i].name)}" title="${esc(cfg.palette[i].name)}"></button>`).join("")}</div><div class="ds-btns mt-3">${act("left", "此色往前移")}${act("right", "此色往後移")}</div><div class="small text-muted mt-2">含 ${cfg.free} 色，每多一色加 ${cfg.colorPrice} 元。</div>`;
        if (t === "pattern") return grid(cfg.patterns.map((k) => cell(k, K.svg({ mode: "weave", cfg: { ...cfg, cols: Math.min(cfg.cols, 20), rows: 9, art: "mat" } }, { ...doc, pattern: k }), K.PAT[k][0], "", doc.pattern === k)).join("")) + `<div class="ds-range"><label for="k-scale">圖樣大小</label><output>${doc.scale}</output><input type="range" class="form-range" id="k-scale" min="1" max="5" value="${doc.scale}"></div>`;
        return grid(cfg.sizes.map((z) => cell(z.id, `<b>${esc(z.short)}</b>`, z.name, plus(z.price), doc.size === z.id)).join(""));
      },
      onPick(v) { if (sh.tab === "color") doc.colors[at] = Number(v); else doc[sh.tab] = v; sh.commit(); },
      onAct(a) {
        const c = doc.colors;
        if (a.startsWith("at:")) { at = Number(a.slice(3)); if (sh.tab !== "color") sh.setTab("color"); sh.stage(); return sh.side(); }
        if (a === "add") { c.splice(at + 1, 0, on().find((i) => !c.includes(i)) ?? 0); at++; }
        if (a === "less") { c.splice(at, 1); at = Math.min(at, c.length - 1); }
        const d = { left: -1, right: 1 }[a];
        if (d && c[at + d] !== undefined) { [c[at], c[at + d]] = [c[at + d], c[at]]; at += d; }
        if (a === "random") { const q = on().sort(() => Math.random() - 0.5); doc.colors = c.map((_, i) => q[i % q.length]); }
        if (a === "sample") sh.replace(boot.sample);
        sh.commit();
      },
    });
    sh.root.addEventListener("input", (e) => { if (e.target.id === "k-scale") { doc.scale = Number(e.target.value); e.target.previousElementSibling.textContent = doc.scale; sh.stage(); } }, sh.sig);
    sh.root.addEventListener("change", (e) => e.target.id === "k-scale" && sh.commit(), sh.sig);
    sh.start();
  };
})();
