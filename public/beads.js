/* DIY 工作室：串珠設計器。珠子沿一條線排，畫面上捲成圓圈；長度與價格由伺服器重算。 */
window.__dsMountBeads = () => {
  "use strict";
  const boot = window.__boot || JSON.parse(document.getElementById("ds-boot").textContent);
  const root = document.getElementById("ds-editor");
  const cfg = boot.config;
  const parts = boot.parts;
  const byId = new Map(parts.map((p) => [p.id, p]));
  const KIND = { bead: "珠子", spacer: "隔珠", letter: "字母珠", charm: "吊牌" };
  const doc = boot.doc && boot.doc.mode === "beads" ? boot.doc : { mode: "beads", slots: [] };
  const cords = parts.filter((p) => p.kind === "cord");
  const clasps = parts.filter((p) => p.kind === "clasp");
  if (!byId.has(doc.cordId)) doc.cordId = cords[0]?.id || "";
  if (!byId.has(doc.claspId)) doc.claspId = clasps[0]?.id || "";
  doc.wristMm = Math.min(cfg.wristMaxMm, Math.max(cfg.wristMinMm, doc.wristMm || 160));
  let sel = doc.slots.length ? doc.slots.length - 1 : -1;
  let tab = "bead";
  const undo = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = (n) => `NT$ ${Math.round(n).toLocaleString("zh-TW")}`;

  root.innerHTML = `<div class="ds-ed">
    <div class="ds-ed-stage">
      <div class="ds-panel"><svg class="ds-bead-svg" viewBox="0 0 400 400" role="img" aria-label="手鍊預覽"></svg>
        <div class="d-flex flex-wrap gap-2 justify-content-center mt-2">
          <button type="button" class="btn btn-outline-secondary" data-act="left">往前移</button>
          <button type="button" class="btn btn-outline-secondary" data-act="right">往後移</button>
          <button type="button" class="btn btn-outline-danger" data-act="del">刪除此顆</button>
          <button type="button" class="btn btn-outline-secondary" data-act="undo">復原</button>
          <button type="button" class="btn btn-outline-secondary" data-act="clear">全部清空</button>
        </div>
        <div class="ds-charm small mt-2"></div>
      </div>
      <div class="ds-panel"><h2 class="ds-h3">長度</h2><div class="ds-meter"><div class="ds-meter-ok"></div><div class="ds-meter-now"></div></div><div class="ds-len small mt-1"></div></div>
    </div>
    <div class="ds-ed-side">
      <div class="ds-panel"><div class="row g-2">
        <div class="col-6"><label class="form-label">手圍（公分）</label><input class="form-control ds-wrist" type="number" step="0.5" min="${cfg.wristMinMm / 10}" max="${cfg.wristMaxMm / 10}" value="${doc.wristMm / 10}"></div>
        <div class="col-6 small text-muted d-flex align-items-end">請以軟尺貼合手腕測量一圈。</div>
        <div class="col-6"><label class="form-label">繩子</label><select class="form-select ds-cord">${cords.map((p) => `<option value="${p.id}" ${p.id === doc.cordId ? "selected" : ""}>${esc(p.name)}${p.price ? `（+${p.price}）` : ""}</option>`).join("")}</select></div>
        <div class="col-6"><label class="form-label">扣頭</label><select class="form-select ds-clasp">${clasps.map((p) => `<option value="${p.id}" ${p.id === doc.claspId ? "selected" : ""}>${esc(p.name)}${p.price ? `（+${p.price}）` : ""}</option>`).join("")}</select></div>
      </div></div>
      <div class="ds-panel"><div class="kama-chips ds-tabs mb-2"></div><div class="ds-palette"></div>
        <form class="ds-letters gap-2 mt-2"><input class="form-control" maxlength="20" placeholder="例如：LOVE" aria-label="輸入英文字母"><button class="btn btn-outline-primary">加入字母</button></form>
        <div class="ds-letter-msg small text-muted mt-1"></div></div>
      <div class="ds-panel"><div class="d-flex justify-content-between"><span>單價</span><span class="ds-price ds-unit">—</span></div>
        <div class="ds-issues small mt-2" aria-live="polite"></div>
        <label class="form-label mt-2" for="ds-qty">數量</label><div class="d-flex gap-2"><input class="form-control ds-qty" id="ds-qty" type="number" min="1" max="99" value="1"><button class="btn btn-primary flex-grow-1 ds-cart ds-buy-inline" type="button">加入購物車</button></div>
        <div class="small text-muted mt-2 ds-saved" aria-live="polite">設計將自動儲存為草稿。</div></div>
    </div></div>
    <div class="ds-buybar"><div><div class="small text-muted">單價</div><div class="ds-price ds-unit2">—</div></div><button class="btn btn-primary ds-cart2" type="button">加入購物車</button></div>`;
  root.classList.add("ds-has-buybar");
  const $ = (s) => root.querySelector(s);

  // ───────── 圓圈預覽 ─────────
  function drawStrand() {
    const n = doc.slots.length;
    const svg = $(".ds-bead-svg");
    const totalLen = doc.slots.reduce((s, x) => s + (byId.get(x.beadId)?.lengthMm || 6), 0) || 1;
    const R = 150;
    let acc = 0;
    const scale = Math.min((2 * Math.PI * R) / totalLen, 6);
    const items = doc.slots.map((s, i) => {
      const p = byId.get(s.beadId);
      const len = p?.lengthMm || 6;
      const mid = acc + len / 2;
      acc += len;
      // 從扣頭（上方）開始逆時針排，下半圈的字母才會從左讀到右
      const a = -Math.PI / 2 - (mid / totalLen) * Math.PI * 2;
      const x = 200 + R * Math.cos(a);
      const y = 200 + R * Math.sin(a);
      const r = Math.max(5, (len * scale) / 2);
      const fill = p?.color || "#c9b79c";
      const glyph = p?.kind === "letter" ? `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${r * 1.1}" font-weight="700" fill="#1f2937">${esc(p.glyph || "")}</text>` : "";
      const charm = p?.kind === "charm" ? `<rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" rx="3" fill="${fill}" stroke="${i === sel ? "#2563eb" : "#6b5b45"}" stroke-width="${i === sel ? 3 : 1}"/>${s.charmLayers?.length ? `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${r}">🖼</text>` : ""}` : `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${i === sel ? "#2563eb" : "#6b5b45"}" stroke-width="${i === sel ? 3 : 1}"/>`;
      return `<g data-i="${i}" class="ds-bead" tabindex="0" role="button" aria-label="第 ${i + 1} 顆 ${esc(p?.name || "")}">${charm}${glyph}</g>`;
    });
    svg.innerHTML = `<circle cx="200" cy="200" r="${R}" fill="none" stroke="#b9ab95" stroke-width="2" stroke-dasharray="${n ? "0" : "6 6"}"/>
      ${n ? "" : `<text x="200" y="200" text-anchor="middle" fill="#8a7d69" font-size="16">請點選珠子以加入手鍊</text>`}
      <rect x="190" y="38" width="20" height="10" rx="3" fill="#a8a29e"/>${items.join("")}`;
    const s = sel >= 0 ? doc.slots[sel] : null;
    const p = s && byId.get(s.beadId);
    $(".ds-charm").innerHTML = p?.kind === "charm" && p.printable
      ? `<div class="d-flex align-items-center gap-2 justify-content-center"><span>此吊牌可放置照片：</span><label class="btn btn-sm btn-outline-primary mb-0">${s.charmLayers?.length ? "更換照片" : "上傳照片"}<input type="file" accept="image/jpeg,image/png,image/webp" hidden class="ds-charm-up"></label>${s.charmLayers?.length ? `<button type="button" class="btn btn-sm btn-outline-danger" data-act="nocharm">移除照片</button>` : ""}</div>`
      : p ? `<div class="text-center text-muted">已選第 ${sel + 1} 顆：${esc(p.name)}（新加入的珠子將排在其後）</div>` : "";
  }
  $(".ds-bead-svg").addEventListener("click", (e) => {
    const g = e.target.closest("[data-i]");
    sel = g ? Number(g.dataset.i) : -1;
    drawStrand();
  });

  // ───────── 珠子盤 ─────────
  function renderPalette() {
    const kinds = Object.keys(KIND).filter((k) => parts.some((p) => p.kind === k));
    if (!kinds.includes(tab)) tab = kinds[0] || "bead";
    $(".ds-tabs").innerHTML = kinds.map((k) => `<button type="button" class="ds-chip-link ${k === tab ? "on" : ""}" data-tab="${k}">${KIND[k]}</button>`).join("");
    const list = parts.filter((p) => p.kind === tab);
    $(".ds-palette").innerHTML = list.length
      ? `<div class="ds-palette-grid">${list
          .map((p) => `<button type="button" class="ds-pal" data-id="${p.id}" ${p.soldOut ? "disabled" : ""} title="${esc(p.name)}"><span class="ds-swatch ${p.kind === "charm" ? "sq" : ""}" style="background:${esc(p.color || "#ccc")}">${p.kind === "letter" ? esc(p.glyph || "") : ""}</span><span class="small">${esc(p.name)}</span><span class="small text-muted">${p.soldOut ? "售完" : `+${p.price}`}</span></button>`)
          .join("")}</div>`
      : `<div class="text-muted small">此類零件尚未提供。</div>`;
    // 英文字輸入只在「字母珠」分頁出現
    $(".ds-letters").style.display = tab === "letter" ? "flex" : "none";
    $(".ds-letter-msg").style.display = tab === "letter" ? "" : "none";
  }
  $(".ds-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    tab = b.dataset.tab;
    renderPalette();
  });
  $(".ds-palette").addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]");
    if (!b) return;
    insert([b.dataset.id]);
  });
  $(".ds-letters").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $(".ds-letters input");
    const r = await fetch(`/api/letters?text=${encodeURIComponent(input.value)}`);
    const j = await r.json();
    if (j.beadIds.length) insert(j.beadIds);
    $(".ds-letter-msg").textContent = j.missing.length ? `下列字母尚無對應的珠子：${j.missing.join("、")}` : "";
    input.value = "";
  });

  function push() {
    undo.push(JSON.stringify(doc.slots));
    if (undo.length > 60) undo.shift();
  }
  function insert(ids) {
    push();
    const at = sel >= 0 ? sel + 1 : doc.slots.length;
    doc.slots.splice(at, 0, ...ids.map((beadId) => ({ beadId })));
    sel = at + ids.length - 1;
    changed();
  }
  root.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    if (act === "undo") {
      if (undo.length) doc.slots = JSON.parse(undo.pop());
      sel = Math.min(sel, doc.slots.length - 1);
      return changed();
    }
    if (act === "clear") {
      if (!doc.slots.length) return;
      // 按兩次才清空（不用瀏覽器的確認視窗，有些環境不能用）
      const b = e.target.closest("[data-act]");
      if (b.dataset.armed !== "1") {
        b.dataset.armed = "1";
        b.textContent = "再點選一次以清空";
        setTimeout(() => {
          b.dataset.armed = "";
          b.textContent = "全部清空";
        }, 3000);
        return;
      }
      b.dataset.armed = "";
      b.textContent = "全部清空";
      push();
      doc.slots = [];
      sel = -1;
      return changed();
    }
    if (sel < 0) return;
    push();
    if (act === "del") {
      doc.slots.splice(sel, 1);
      sel = Math.min(sel, doc.slots.length - 1);
    } else if (act === "left" && sel > 0) {
      [doc.slots[sel - 1], doc.slots[sel]] = [doc.slots[sel], doc.slots[sel - 1]];
      sel--;
    } else if (act === "right" && sel < doc.slots.length - 1) {
      [doc.slots[sel + 1], doc.slots[sel]] = [doc.slots[sel], doc.slots[sel + 1]];
      sel++;
    } else if (act === "nocharm") delete doc.slots[sel].charmLayers;
    changed();
  });

  // 吊牌照片：吊牌是正方形，邊長＝零件長度（mm），照片撐滿
  root.addEventListener("change", async (e) => {
    if (!e.target.classList.contains("ds-charm-up")) return;
    const file = e.target.files[0];
    if (!file || sel < 0) return;
    const p = byId.get(doc.slots[sel].beadId);
    $(".ds-saved").textContent = "上傳中…";
    try {
      const img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error("無法開啟此圖片。"));
        i.src = URL.createObjectURL(file);
      });
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const k = Math.min(1, 2000 / side);
      const c = document.createElement("canvas");
      c.width = c.height = Math.round(side * k);
      c.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92));
      const fd = new FormData();
      fd.append("file", blob, "charm.jpg");
      fd.append("kind", "upload");
      const r = await fetch("/api/uploads", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      const L = p.lengthMm || 20;
      push();
      doc.slots[sel].charmLayers = [{ id: "C" + Math.random().toString(36).slice(2, 9), type: "image", assetId: j.id, pixelWidth: j.width, pixelHeight: j.height, filters: [], cx: L / 2, cy: L / 2, widthMm: L, heightMm: L, rotationDeg: 0, flipX: false, flipY: false, opacity: 1 }];
      changed();
    } catch (err) {
      $(".ds-saved").textContent = err.message || "上傳失敗，請稍後再試。";
    }
  });

  $(".ds-wrist").addEventListener("change", (e) => {
    doc.wristMm = Math.round(Number(e.target.value) * 10) || doc.wristMm;
    changed();
  });
  $(".ds-cord").addEventListener("change", (e) => ((doc.cordId = e.target.value), changed()));
  $(".ds-clasp").addEventListener("change", (e) => ((doc.claspId = e.target.value), changed()));

  // ───────── 存草稿、算價 ─────────
  let t = null;
  function changed() {
    drawStrand();
    clearTimeout(t);
    $(".ds-saved").textContent = "儲存中…";
    t = setTimeout(save, 500);
  }
  async function save() {
    try {
      const r = await fetch(`/api/designs/${boot.designId}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc }) });
      const j = await r.json();
      if (!r.ok) throw new Error();
      $(".ds-unit").textContent = $(".ds-unit2").textContent = money(j.price);
      showIssues(j.issues);
      const b = j.beads;
      if (b) {
        const max = Math.max(b.targetMaxMm + 20, b.lengthMm + 10);
        $(".ds-meter-ok").style.left = `${(b.targetMinMm / max) * 100}%`;
        $(".ds-meter-ok").style.width = `${((b.targetMaxMm - b.targetMinMm) / max) * 100}%`;
        $(".ds-meter-now").style.width = `${Math.min(100, (b.lengthMm / max) * 100)}%`;
        const ok = b.lengthMm >= b.targetMinMm && b.lengthMm <= b.targetMaxMm;
        $(".ds-meter").classList.toggle("ok", ok);
        $(".ds-len").textContent = `目前 ${(b.lengthMm / 10).toFixed(1)} 公分（含扣頭），合適長度為 ${(b.targetMinMm / 10).toFixed(1)}～${(b.targetMaxMm / 10).toFixed(1)} 公分${ok ? "　✓ 長度合適" : ""}`;
      }
      $(".ds-saved").textContent = "草稿已儲存於此裝置。";
    } catch {
      $(".ds-saved").textContent = "草稿儲存失敗，請確認網路連線。";
    }
  }
  function showIssues(list) {
    $(".ds-issues").innerHTML = (list || []).filter((i) => i.code !== "empty").map((i) => `<div class="${i.level === "error" ? "text-danger" : "text-warning-emphasis"}"><b>${i.level === "error" ? "須修正：" : "提醒："}</b>${esc(i.message)}</div>`).join("");
  }

  $(".ds-cart").addEventListener("click", async () => {
    const btn = $(".ds-cart");
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      const r = await fetch(`/api/designs/${boot.designId}/cart`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc, qty: Number($(".ds-qty").value) || 1 }) });
      const j = await r.json();
      if (!r.ok) {
        showIssues(j.issues || [{ level: "error", message: "無法加入購物車" }]);
        throw new Error("請先修正上方標示「須修正」的項目。");
      }
      location.href = j.next;
    } catch (e) {
      $(".ds-saved").textContent = e.message;
      btn.disabled = false;
      if ($(".ds-cart2").offsetParent) $(".ds-issues").scrollIntoView({ block: "center", behavior: "smooth" });
    }
  });
  $(".ds-cart2").addEventListener("click", () => $(".ds-cart").click());

  renderPalette();
  drawStrand();
  save();
};
if (document.getElementById("ds-boot")) window.__dsMountBeads();
