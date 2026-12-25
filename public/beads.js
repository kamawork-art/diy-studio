/* DIY 工作室：串珠設計器（手鍊、狗狗項圈、項鍊、吊繩、耳環）。珠子可直接拖曳換位置。
   外殼在 kinds-ui.js，畫法與長度、算價在 kinds.js；正式系統的價格由伺服器重算。 */
window.__dsMountBeads = () => {
  "use strict";
  const K = window.DSKinds, U = window.DSUi, esc = K.esc;
  const boot = U.bootOf(), cfg = boot.config, lay = K.layoutOf(cfg), ear = lay === "earrings";
  const doc = boot.doc && boot.doc.mode === "beads" ? boot.doc : K.empty({ mode: "beads", cfg });
  const fits = (p) => !p.for || p.for.includes(lay);
  const parts = boot.parts.filter(fits), all = boot.parts, byId = new Map(all.map((p) => [p.id, p]));
  const kindOf = (k) => parts.filter((p) => p.kind === k);
  // 有專用配件（例如耳鉤、項圈插扣）就只列專用的
  const special = (k) => { const l = kindOf(k), s = l.filter((p) => p.for); return s.length && k === "clasp" ? s : l; };
  const cords = special("cord"), clasps = special("clasp");
  if (!cords.some((p) => p.id === doc.cordId)) doc.cordId = cords[0]?.id || "";
  if (!clasps.some((p) => p.id === doc.claspId)) doc.claspId = clasps[0]?.id || "";
  doc.wristMm = Math.min(cfg.wristMaxMm, Math.max(cfg.wristMinMm, doc.wristMm || cfg.defaultMm || 160));
  const p = { mode: "beads", cfg };
  const KIND = { bead: "珠子", spacer: "隔珠", letter: "字母", charm: "吊飾" };
  let sel = null; // [第幾條, 第幾顆]
  let last = null, msg = "";
  const arr = (s) => (ear && s === 1 && doc.same === false ? (doc.slotsR ||= []) : doc.slots);
  const side = () => (ear && doc.same === false && sel ? sel[0] : ear && doc.same === false ? cur : 0);
  let cur = 0; // 耳環不同款時，目前編輯哪一耳
  const name = (id) => byId.get(id)?.name || "";

  // ───────── 防呆：放不下的珠子不讓加，並說明原因 ─────────
  let note = ""; // 顯示在預覽下方，下一次改動後清掉
  const warn = (t) => { note = t; sh.stage(); };
  const cm = (mm) => (mm / 10).toFixed(1), lenOf = (id) => byId.get(id)?.lengthMm || 0;
  const total = (list) => list.reduce((n, x) => n + lenOf(x.beadId), lenOf(doc.claspId));
  const roomOf = (list) => K.beadRange(cfg, doc)[1] - total(list);
  /** 庫存還夠不夠再用 n 顆（左右相同的耳環，一次用兩顆） */
  const stockOk = (id, n = 1) => { const q = byId.get(id)?.stock; return q == null || K.strandsOf(cfg, doc).flat().filter((x) => x.beadId === id).length + n * (ear && doc.same !== false ? 2 : 1) <= q; };
  const canAdd = (id, list) => list.length < cfg.maxSlots && lenOf(id) <= roomOf(list) + 0.01 && stockOk(id);
  const picked = () => (sel && sel[0] === side() ? arr(sel[0])[sel[1]] : null);
  const canSwap = (id, list) => { const s = picked(); return !!s && s.beadId !== id && lenOf(id) - lenOf(s.beadId) <= roomOf(list) + 0.01 && stockOk(id); };
  /** 太長時由尾端移除珠子（吊飾保留），直到長度合適 */
  function trim() { let n = 0; for (const list of new Set(K.strandsOf(cfg, doc))) while (list.length && (roomOf(list) < -0.01 || list.length > cfg.maxSlots)) { let i = list.length - 1; while (i > 0 && byId.get(list[i].beadId)?.hang) i--; list.splice(i, 1); n++; } sel = null; return n; }

  const sh = DSShell({
    boot, doc,
    hint: "拖曳珠子可調整順序；新的珠子會加在選取的珠子後方。",
    keep: (d) => ({ cordId: d.cordId, claspId: d.claspId, wristMm: d.wristMm, ...(d.loops ? { loops: d.loops } : {}) }),
    onReplace: () => (sel = null),
    acts: () => U.mini("dup", "重複此顆", !picked() || !canAdd(picked().beadId, arr(side()))) + U.mini("del", "刪除此顆", !sel, true),
    stage(el) { el.innerHTML = K.svg(p, doc, all, { edit: true, sel: sel && [doc.same !== false && ear ? 0 : sel[0], sel[1]], attrs: 'class="ds-k-svg" role="group" aria-label="串珠預覽"' }); },
    under() {
      const b = last, over = K.strandsOf(cfg, doc).some((l) => roomOf(l) < -0.01), some = arr(side()).length, c = sel && byId.get(arr(sel[0])[sel[1]]?.beadId);
      let m = "";
      if (b) {
        const max = Math.max(b.targetMaxMm * 1.15, b.lengthMm + 5), ok = b.lengthMm >= b.targetMinMm && b.lengthMm <= b.targetMaxMm;
        const diff = b.lengthMm < b.targetMinMm ? `，尚差約 ${((b.targetMinMm - b.lengthMm) / 10).toFixed(1)} 公分` : b.lengthMm > b.targetMaxMm ? `，超出約 ${((b.lengthMm - b.targetMaxMm) / 10).toFixed(1)} 公分` : "，✓ 長度合適";
        m = `<div class="ds-meter ${ok ? "ok" : ""}"><div class="ds-meter-ok" style="left:${(b.targetMinMm / max) * 100}%;width:${((b.targetMaxMm - b.targetMinMm) / max) * 100}%"></div><div class="ds-meter-now" style="width:${Math.min(100, (b.lengthMm / max) * 100)}%"></div></div><div class="small mt-1">目前 ${(b.lengthMm / 10).toFixed(1)} 公分${diff}${c ? `｜已選：${esc(c.name)}` : ""}</div>`;
      }
      const fix = over ? U.act("trim", "移除多餘的珠子", "btn-outline-danger") : some && total(arr(side())) < K.beadRange(cfg, doc)[0] ? U.act("fill", "重複鋪滿", "btn-outline-primary") : "";
      return `${m}${note ? `<div class="small mt-1 ds-bead-note" role="status">${esc(note)}</div>` : ""}${fix ? `<div class="mt-2">${fix}</div>` : ""}`;
    },
    tabs: () => [...Object.keys(KIND).filter((k) => kindOf(k).length).map((k) => [k, KIND[k]]), ["quick", "快速排列"], ["size", "尺寸與配件"]],
    panel(t) {
      const which = ear && doc.same === false ? `<div class="kama-chips mb-2">${["左耳", "右耳"].map((n, i) => `<button type="button" class="ds-chip-link ${cur === i ? "on" : ""}" data-act="ear:${i}" aria-pressed="${cur === i}">編輯${n}</button>`).join("")}</div>` : "";
      if (t === "size") {
        const opt = (list, v) => list.map((x) => `<option value="${x.id}" ${x.id === v ? "selected" : ""}>${esc(x.name)}${x.price ? `（+${x.price} 元）` : ""}</option>`).join("");
        return `<div class="row g-3"><div class="col-6"><label class="form-label" for="b-size">${esc(cfg.measure || "手圍")}（公分）</label><input class="form-control" id="b-size" type="number" step="0.5" min="${cfg.wristMinMm / 10}" max="${cfg.wristMaxMm / 10}" value="${doc.wristMm / 10}"></div><div class="col-6 small text-muted d-flex align-items-end">${esc(cfg.tip || "以軟尺貼合手腕測量一圈。")}</div>
          ${cfg.maxLoops > 1 ? `<div class="col-12"><div class="form-label">圈數</div><div class="kama-chips">${Array.from({ length: cfg.maxLoops }, (_, i) => `<button type="button" class="ds-chip-link ${(doc.loops || 1) === i + 1 ? "on" : ""}" data-act="loops:${i + 1}" aria-pressed="${(doc.loops || 1) === i + 1}">${["單圈", "雙圈", "三圈"][i]}</button>`).join("")}</div></div>` : ""}
          ${ear ? `<div class="col-12"><div class="form-label">左右樣式</div><div class="kama-chips"><button type="button" class="ds-chip-link ${doc.same !== false ? "on" : ""}" data-act="same:1" aria-pressed="${doc.same !== false}">左右相同</button><button type="button" class="ds-chip-link ${doc.same === false ? "on" : ""}" data-act="same:" aria-pressed="${doc.same === false}">左右不同</button></div></div>` : ""}
          <div class="col-6"><label class="form-label" for="b-cord">線材</label><select class="form-select" id="b-cord">${opt(cords, doc.cordId)}</select></div><div class="col-6"><label class="form-label" for="b-clasp">${ear ? "耳鉤" : "扣頭"}</label><select class="form-select" id="b-clasp">${opt(clasps, doc.claspId)}</select></div></div>`;
      }
      if (t === "quick") return `${which}<p class="ds-sub mb-2">先排好一小段，再重複鋪滿整條。</p><div class="ds-btns">${U.act("fill", "重複鋪滿", "btn-outline-primary")}${U.act("sym", "左右對稱")}${U.act("rev", "反轉順序")}${boot.sample ? U.act("sample", "套用範例") : ""}${U.act("rand", "隨機排列")}</div>`;
      const list = kindOf(t), line = arr(side()), full = line.length && list.some((x) => !x.soldOut) && !list.some((x) => !x.soldOut && canAdd(x.id, line));
      const state = (x) => (x.soldOut ? ["售完", true] : canAdd(x.id, line) ? [U.plus(x.price), false] : canSwap(x.id, line) ? ["更換此顆", false] : [stockOk(x.id) ? (picked()?.beadId === x.id ? "使用中" : "放不下") : "庫存不足", true]);
      return `${which}${full ? `<div class="small mb-2 ds-bead-note">${picked() ? "長度已足夠。點選珠子可更換目前選取的那一顆。" : "長度已足夠。如需調整，請先點選預覽中的珠子，再更換或刪除。"}</div>` : ""}${U.grid(list.map((x) => U.cell(x.id, x.hang ? K.icon(x.shape, x.color) : x.kind === "spacer" ? `<span class="ds-k-spacer" style="background:${esc(x.color)}"></span>` : x.kind === "letter" ? `<span class="ds-k-letter">${esc(x.glyph)}</span>` : K.icon(K.beadShape(x), x.color || "#cccccc"), x.name, state(x)[0], false, state(x)[1])).join(""))}
        ${t === "letter" ? `<form class="ds-letters d-flex gap-2 mt-2"><input class="form-control" maxlength="20" placeholder="例如：LOVE" aria-label="輸入英文字母"><button class="btn btn-outline-primary">加入字母</button></form><div class="small text-muted mt-1">${esc(msg)}</div>` : ""}
        ${t === "charm" ? photoRow() : ""}`;
    },
    onPick(id) {
      const list = arr(side());
      if (canAdd(id, list)) return insert([id]);
      if (!canSwap(id, list)) return warn("長度已滿，放不下這顆珠子；請先刪除一顆。");
      list[sel[1]] = { beadId: id };
      sh.commit();
    },
    onAct(a) {
      const [k, v] = a.split(":");
      if (k !== "ear") note = "";
      if (k === "ear") { cur = Number(v); sel = null; sh.stage(); return sh.side(); }
      if (k === "loops") doc.loops = Number(v);
      if (k === "same") { doc.same = v === "1"; if (!doc.same && !doc.slotsR?.length) doc.slotsR = U.clone(doc.slots); if (doc.same) cur = 0; sel = null; }
      const list = arr(side());
      if (k === "del" && sel) { arr(sel[0]).splice(sel[1], 1); const n = arr(sel[0]).length; sel = n ? [sel[0], Math.min(sel[1], n - 1)] : null; }
      if (k === "dup" && sel) insert([arr(sel[0])[sel[1]].beadId], true);
      if (k === "nophoto" && sel) delete arr(sel[0])[sel[1]].charmLayers;
      if (k === "sample") { sh.replace({ ...boot.sample, wristMm: doc.wristMm }); if (trim()) note = "範例已依目前尺寸縮短。"; }
      if (k === "trim") note = `已移除 ${trim()} 顆珠子。`;
      if (k === "rev") list.reverse();
      if (k === "sym" && list.length) { const half = list.slice(0, -1); if (total(list) + total(half) - lenOf(doc.claspId) > K.beadRange(cfg, doc)[1] || list.length + half.length > cfg.maxSlots) return warn("對稱後會超出長度；請先刪除到約一半的珠子，再套用左右對稱。"); }
      if (k === "sym" && list.length) list.push(...U.clone(list.slice(0, -1)).reverse());
      if (k === "rand") { const pool = parts.filter((x) => ["bead", "spacer"].includes(x.kind) && !x.soldOut).sort(() => Math.random() - 0.5).slice(0, 4); list.splice(0, list.length, ...pool.map((x) => ({ beadId: x.id }))); fill(list); }
      if (k === "fill") { if (!list.length) return sh.status("請先加入幾顆珠子，再重複鋪滿。"); fill(list); }
      if (["sym", "rev", "fill", "rand"].includes(k)) sel = null;
      sh.commit();
    },
    onPrice(j) { last = j.beads; sh.stage(); },
  });
  function photoRow() {
    const s = sel && arr(sel[0])[sel[1]], c = s && byId.get(s.beadId);
    if (!c?.printable) return `<div class="small text-muted mt-2">「照片吊牌」加入後，可放上照片。</div>`;
    return `<div class="d-flex align-items-center gap-2 mt-2"><label class="btn btn-sm btn-outline-primary mb-0">${s.charmLayers?.length ? "更換吊牌照片" : "上傳吊牌照片"}<input type="file" accept="image/jpeg,image/png,image/webp" hidden class="ds-charm-up"></label>${s.charmLayers?.length ? U.act("nophoto", "移除照片") : ""}</div>`;
  }
  /** 照目前的排列一直重複，到長度合適為止 */
  function fill(list) {
    const clasp = byId.get(doc.claspId)?.lengthMm || 0, target = doc.wristMm * (cfg.maxLoops > 1 ? doc.loops || 1 : 1), min = target + cfg.easeMinMm, max = target + cfg.easeMaxMm;
    const len = () => list.reduce((n, x) => n + (byId.get(x.beadId)?.lengthMm || 0), clasp);
    // 吊飾只留一個，不跟著重複
    const unit = U.clone(list.filter((x) => !byId.get(x.beadId)?.hang));
    if (!unit.length) return;
    for (let i = 0; len() < min && list.length < cfg.maxSlots; i++) { const x = unit[i % unit.length]; if (!stockOk(x.beadId)) { note = `「${name(x.beadId)}」庫存不足，無法鋪滿；請加入其他珠子。`; break; } if (len() + (byId.get(x.beadId)?.lengthMm || 0) > max) break; list.push(U.clone(x)); }
    // 吊飾移到正中間（吊繩、耳環移到最下面）
    const hang = list.filter((x) => byId.get(x.beadId)?.hang), rest = list.filter((x) => !byId.get(x.beadId)?.hang);
    if (hang.length) { const at = lay === "drop" || ear ? rest.length : Math.ceil(rest.length / 2); rest.splice(at, 0, ...hang); list.splice(0, list.length, ...rest); }
  }
  function insert(ids, quiet) {
    const s = side(), list = arr(s);
    const need = ids.reduce((n, id) => n + lenOf(id), 0), room = Math.max(0, roomOf(list));
    if (list.length + ids.length > cfg.maxSlots) return warn(`最多 ${cfg.maxSlots} 顆珠子。`);
    if (need > room + 0.01) return warn(`放不下：需要 ${cm(need)} 公分，剩餘 ${cm(room)} 公分。請先刪除部分珠子。`);
    const lack = ids.find((id) => !stockOk(id, ids.filter((x) => x === id).length));
    if (lack) return warn(`「${name(lack)}」庫存不足。`);
    note = "";
    const at = sel && sel[0] === s ? sel[1] + 1 : list.length;
    list.splice(at, 0, ...ids.map((beadId) => ({ beadId })));
    sel = [s, at + ids.length - 1];
    if (!quiet) sh.commit();
  }

  // 拖曳換位置：移到哪一顆附近就插到那裡
  const st = sh.$(".ds-k-stage");
  let drag = null;
  st.addEventListener("pointerdown", (e) => {
    const g = e.target.closest("[data-i]");
    if (g) {
      const s = ear && doc.same !== false ? 0 : Number(g.dataset.s);
      sel = [s, Number(g.dataset.i)];
      if (ear && doc.same === false) cur = s;
      drag = { show: Number(g.dataset.s) };
      st.setPointerCapture(e.pointerId);
    } else sel = null;
    sh.stage();
    sh.side();
  }, sh.sig);
  st.addEventListener("pointermove", (e) => {
    if (!drag || !sel) return;
    const q = U.point(st.querySelector("svg"), e), pl = K.beadPlaces(cfg, doc, all)[drag.show].items;
    let to = sel[1], bd = Math.hypot(pl[to].x - q.x, pl[to].y - q.y) - 3;
    pl.forEach((b, i) => { const d = Math.hypot(b.x - q.x, b.y - q.y); if (d < bd) { bd = d; to = i; } });
    if (to === sel[1]) return;
    const list = arr(sel[0]);
    list.splice(to, 0, list.splice(sel[1], 1)[0]);
    sel = [sel[0], to];
    sh.stage();
  }, sh.sig);
  const end = () => { if (drag) { drag = null; sh.commit(); } };
  st.addEventListener("pointerup", end, sh.sig);
  st.addEventListener("pointercancel", end, sh.sig);
  // 鍵盤：左右鍵移動、Delete 刪除
  st.addEventListener("keydown", (e) => {
    const g = e.target.closest("[data-i]");
    if (!g) return;
    const s = ear && doc.same !== false ? 0 : Number(g.dataset.s), i = Number(g.dataset.i), list = arr(s), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === "Enter" || e.key === " ") sel = [s, i];
    else if (e.key === "Delete" || e.key === "Backspace") { list.splice(i, 1); sel = null; note = ""; }
    else if (d && list[i + d]) { [list[i], list[i + d]] = [list[i + d], list[i]]; sel = [s, i + d]; }
    else return;
    e.preventDefault();
    sh.commit();
    if (sel) st.querySelector(`[data-s="${sel[0]}"][data-i="${sel[1]}"]`)?.focus();
  }, sh.sig);

  sh.root.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = e.target.querySelector("input").value.trim();
    if (!v) return;
    const j = await (await fetch(`/api/letters?text=${encodeURIComponent(v)}&design=${encodeURIComponent(boot.designId || "")}`)).json();
    msg = j.missing.length ? `下列字母尚無對應的珠子：${j.missing.join("、")}` : "";
    if (j.beadIds.length) insert(j.beadIds);
    else sh.side();
  }, sh.sig);
  sh.root.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.id === "b-size") {
      const want = Math.round(Number(t.value) * 10), mm = Math.min(cfg.wristMaxMm, Math.max(cfg.wristMinMm, want || doc.wristMm));
      note = want === mm ? "" : `${cfg.measure || "手圍"}須介於 ${cfg.wristMinMm / 10}～${cfg.wristMaxMm / 10} 公分，已調整為 ${mm / 10} 公分。`;
      doc.wristMm = mm;
      return sh.commit();
    }
    if (t.id === "b-clasp") note = "";
    if (t.id === "b-cord") { doc.cordId = t.value; return sh.commit(); }
    if (t.id === "b-clasp") { doc.claspId = t.value; return sh.commit(); }
    if (!t.classList.contains("ds-charm-up") || !t.files[0] || !sel) return;
    const at = sel, L = byId.get(arr(at[0])[at[1]].beadId).lengthMm || 20;
    sh.status("上傳中…");
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("無法開啟此圖片。")); i.src = URL.createObjectURL(t.files[0]); });
      const s = Math.min(img.naturalWidth, img.naturalHeight), k = Math.min(1, 2000 / s), c = document.createElement("canvas");
      c.width = c.height = Math.round(s * k);
      c.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, c.width, c.height);
      const fd = new FormData();
      fd.append("file", await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92)), "charm.jpg");
      fd.append("kind", "upload");
      const r = await fetch("/api/uploads", { method: "POST", body: fd }), j = await r.json();
      if (!r.ok) throw new Error(j.error);
      arr(at[0])[at[1]].charmLayers = [{ id: "C" + Math.random().toString(36).slice(2, 9), type: "image", assetId: j.id, pixelWidth: j.width, pixelHeight: j.height, filters: [], cx: L / 2, cy: L / 2, widthMm: L, heightMm: L, rotationDeg: 0, flipX: false, flipY: false, opacity: 1 }];
      sh.commit();
    } catch (err) { sh.status(err.message || "上傳失敗，請稍後再試。"); }
  }, sh.sig);
  sh.start();
};
if (document.getElementById("ds-boot") && document.getElementById("ds-editor")?.dataset.mode === "beads") window.__dsMountBeads();
