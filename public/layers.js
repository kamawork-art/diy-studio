/* DIY 工作室：圖層清單，所有設計器共用（window.DSLayers）。
   比照 Photoshop：上方的圖層疊在上層；眼睛開關顯示；拖曳調整順序。隱藏的圖層不製作、不計價。 */
window.DSLayers = (() => {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ic = (d, fill) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${d}</svg>`;
  const EYE = ic('<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12Z"/><circle cx="12" cy="12" r="2.800"/>'), OFF = ic('<path d="M4 4l16 16M9.500 5.800A10 10 0 0 1 12 5.500c6.400 0 10 6.500 10 6.500a17 17 0 0 1-3 3.700M6 7.600A16.500 16.500 0 0 0 2 12s3.600 6.500 10 6.500a10 10 0 0 0 4-.8"/>');
  const GRIP = ic([6, 12, 18].map((y) => `<circle cx="9" cy="${y}" r="1.700"/><circle cx="15" cy="${y}" r="1.700"/>`).join(""), true), DEL = ic('<path d="M6 6l12 12M18 6L6 18"/>');
  /** groups：[{ key, title, items: [{ id, name, pic, hidden }] }]，items 由上層排到下層；items 可加 sub（名稱下的小字）、edit（顯示「編輯」）；detail 是編輯中那一層的設定，在該列下方展開。
      o：後台的積木清單也用這一份，可改標題 title、說明 note，編輯鈕文字 edit，eye: false 表示沒有顯示開關 */
  function html(groups, sel, detail = "", o = {}) {
    const list = groups.filter((g) => g.items.length);
    const total = list.reduce((n, g) => n + g.items.length, 0), head = `<div class="ds-layer-h">${o.title || "圖層"}${total ? `（${total}）` : ""}</div>`;
    if (!total) return `${head}<p class="ds-sub mb-0">尚未加入內容。加入的圖片、文字與配件，將列於此處。</p>`;
    // 群組列：items 加 fold（收合鈕）、open、detail（展開的內容，可再放一層 html(…, { bare: true })）
    const row = (l, n) => { const on = l.fold ? l.open && !l.empty : l.id === sel, more = l.fold ? (l.open ? l.detail : "") : on ? detail : ""; return `<div class="ds-layer ${on ? "on" : ""} ${l.hidden ? "off" : ""} ${l.fold ? "ds-layer-g" : ""} ${l.tone ? "ds-tone" : ""}" ${l.tone ? `style="--tone:${l.tone[0]};--tone-bg:${l.tone[1]}"` : ""} data-layer="${esc(l.id)}">
      ${o.eye === false ? "" : `<button type="button" class="ds-layer-b" data-ly="eye" aria-pressed="${!l.hidden}" aria-label="${l.hidden ? "顯示" : "隱藏"}「${esc(l.name)}」" title="${l.hidden ? "顯示" : "隱藏"}">${l.hidden ? OFF : EYE}</button>`}
      <button type="button" class="ds-layer-t" data-ly="sel" ${l.fold ? `aria-expanded="${!!l.open}"` : `aria-pressed="${on}"`} title="${esc(l.name)}">${l.fold && !l.empty ? `<span class="ds-layer-f">${ic('<path d="m6 9 6 6 6-6"/>')}</span>` : ""}<span class="ds-layer-pic">${l.pic}</span><span class="ds-layer-n">${esc(l.name)}${l.sub ? `<small>${esc(l.sub)}</small>` : ""}</span></button>
      ${l.edit ? `<button type="button" class="ds-layer-e" data-ly="edit" ${o.pop ? 'aria-haspopup="dialog"' : `aria-expanded="${on && !!detail}"`} aria-label="${o.edit || "編輯"}「${esc(l.name)}」">${o.edit || "編輯"}</button>` : ""}
      <button type="button" class="ds-layer-b" data-ly="del" aria-label="${l.del || `刪除「${esc(l.name)}」`}" title="${l.del || "刪除"}">${DEL}</button>
      ${n > 1 ? `<button type="button" class="ds-layer-b ds-layer-grip" data-ly="grip" aria-label="調整「${esc(l.name)}」的順序；可拖曳，或按上下方向鍵" title="拖曳調整順序">${GRIP}</button>` : o.bare || list.some((g) => g.items.length > 1) ? '<span class="ds-layer-b" aria-hidden="true"></span>' : ""}${more ? `<div class="ds-layer-d">${more}</div>` : ""}</div>`; };
    if (o.bare) return list.map((g) => `<div class="ds-layers" data-lygroup="${esc(g.key)}">${g.items.map((l) => row(l, g.items.length)).join("")}</div>`).join("");
    return head + list.map((g) => `${g.title ? `<div class="form-label mt-2 mb-1">${esc(g.title)}</div>` : ""}<div class="ds-layers" data-lygroup="${esc(g.key)}">${g.items.map((l) => row(l, g.items.length)).join("")}</div>`).join("") + `<div class="form-text">${o.note || "拖曳可排序；關閉眼睛則不製作、不計價。"}</div>`;
  }
  /** on：{ select(id), edit(id), toggle(id), remove(id), order(key, ids 由上層到下層) } */
  function bind(root, on, sig) {
    let drag = null, skip = false;
    const refocus = (id, k) => setTimeout(() => root.querySelector(`[data-layer="${CSS.escape(id)}"] [data-ly="${k}"]`)?.focus({ preventScroll: true }));
    const ids = (box) => [...box.children].map((x) => x.dataset.layer);
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ly]");
      if (!b) return;
      if (skip) return void (skip = false);
      const id = b.closest("[data-layer]").dataset.layer, k = b.dataset.ly;
      if (k === "eye") on.toggle(id); else if (k === "del") return on.remove(id); else if (k === "edit") on.edit(id); else on.select(id);
      refocus(id, k);
    }, sig);
    root.addEventListener("keydown", (e) => {
      const b = e.target.closest('[data-ly="grip"]'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!b || !d) return;
      e.preventDefault(); e.stopPropagation();
      const row = b.closest("[data-layer]"), l = ids(row.parentElement), i = l.indexOf(row.dataset.layer);
      if (!l[i + d]) return;
      [l[i], l[i + d]] = [l[i + d], l[i]];
      on.order(row.parentElement.dataset.lygroup, l); refocus(row.dataset.layer, "grip");
    }, sig);
    // 手指按住右側把手拖曳（其餘位置仍可捲動頁面）；滑鼠可拖曳整列
    root.addEventListener("pointerdown", (e) => {
      skip = false;
      const row = e.target.closest("[data-layer]"), grip = e.target.closest('[data-ly="grip"]');
      if (!row || e.button || !row.querySelector('[data-ly="grip"]') || (!grip && (e.pointerType !== "mouse" || !e.target.closest('[data-ly="sel"]')))) return;
      drag = { row, box: row.parentElement, y: e.clientY, off: e.clientY - row.getBoundingClientRect().top, was: ids(row.parentElement).join(), id: e.pointerId, on: false };
    }, sig);
    window.addEventListener("pointermove", (e) => {
      const d = drag;
      if (!d || e.pointerId !== d.id) return;
      if (!d.on) { if (Math.abs(e.clientY - d.y) < 4) return; d.on = true; d.row.classList.add("drag"); }
      e.preventDefault();
      // 移動的是旁邊的列，被拖的那一列留在原處，手機才不會中斷
      const prev = d.row.previousElementSibling, next = d.row.nextElementSibling, mid = (x) => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; }, top = e.clientY - d.off, h = d.row.offsetHeight;
      if (prev && top < mid(prev)) d.row.after(prev); else if (next && top + h > mid(next)) d.row.before(next);
      d.row.style.transform = "";
      const at = d.row.getBoundingClientRect().top, lim = d.box.getBoundingClientRect();
      d.row.style.transform = `translateY(${Math.min(lim.bottom - h, Math.max(lim.top, top)) - at}px)`;
    }, { passive: false, ...sig });
    const end = (e) => {
      const d = drag;
      if (!d || e.pointerId !== d.id) return;
      drag = null;
      if (!d.on) return;
      d.row.classList.remove("drag"); d.row.style.transform = "";
      skip = true; setTimeout(() => (skip = false), 60);
      const now = ids(d.box);
      if (now.join() !== d.was) on.order(d.box.dataset.lygroup, now);
    };
    window.addEventListener("pointerup", end, sig);
    window.addEventListener("pointercancel", end, sig);
  }
  return { html, bind };
})();

/** 防呆：設計還不能下單時，「加入購物車」改成灰色並寫明原因；所有設計器共用。
    按鈕不用 disabled，按下去要能說明哪裡不對。回傳是否可下單 */
window.DSGate = (root, issues) => {
  const ed = document.getElementById("ds-editor"), cartText = () => ed?.dataset.cart || "加入購物車";
  const errs = (issues || []).filter((i) => i.level === "error"), why = errs.some((i) => i.code !== "empty") ? "須先修正" : errs.length ? "尚未完成" : "";
  for (const b of root.querySelectorAll(".ds-cart, .ds-cart2")) { b.classList.toggle("ds-blocked", !!why); b.setAttribute("aria-disabled", String(!!why)); b.textContent = why || cartText(); }
  const q = root.querySelector(".ds-qty");
  if (q && !q._ok) { q._ok = true; if (ed?.dataset.qty) q.value = ed.dataset.qty; q.addEventListener("change", () => (q.value = Math.min(99, Math.max(1, Math.round(Number(q.value)) || 1)))); }
  return !why;
};
