/* 正式後台的商品產生器與材料庫：把 builder.js 接到伺服器（圖片上傳、設定自動儲存、材料儲存） */
(() => {
  "use strict";
  const root = document.getElementById("ds-builder"), src = document.getElementById("ds-builder-boot");
  if (!root || !src) return;
  const boot = JSON.parse(src.textContent), p = boot.product || null;
  const S = { lib: boot.lib, products: p ? [p] : [], vendors: [], adminProduct: p?.id, bdSeg: "blocks", bdSel: p?.cfg.blocks.some((b) => b.src) ? null : p?.cfg.blocks[0]?.id || null, bdStatus: "改動將自動儲存。" };
  const TONE = { success: "✓", warning: "!", danger: "×", secondary: "–" };
  const tag = (tone, t) => `<span class="ds-badge ds-badge-${tone}"><span class="ds-badge-ic" aria-hidden="true">${TONE[tone] || "•"}</span>${t}</span>`;
  const toastEl = document.getElementById("toast");
  const toast = (t) => { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toastEl._t); toastEl._t = setTimeout(() => (toastEl.hidden = true), 3200); };
  let n = 0;
  const nid = (pre) => `${pre}${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  window.DSDraw.init({ shapes: [], fonts: boot.fonts });
  async function send(url, method, body) {
    const r = await fetch(url, { method, headers: body instanceof FormData ? {} : { "content-type": "application/json" }, body: body instanceof FormData ? body : JSON.stringify(body) });
    if (r.redirected) throw new Error("登入已逾時，請重新登入後再繼續。");
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "儲存失敗，請稍後再試。");
    return j;
  }
  // 自動儲存：停手 0.6 秒後送出；同時間只送一筆，送出期間又有改動就再送一次
  let timer = null, busy = false, dirty = false;
  const status = (t) => { S.bdStatus = t; const el = document.getElementById("bd-status"); if (el) el.textContent = t; };
  async function flush() {
    if (busy || !dirty) return;
    busy = true; dirty = false; status("儲存中…");
    try {
      const r = await send(`/admin/products/${p.id}/config`, "PUT", { cfg: { ...p.cfg, sample: p.sample || null } });
      p.active = r.active;
      status("已儲存。");
    } catch (e) { dirty = true; status(`尚未儲存：${e.message}`); toast(e.message); clearTimeout(timer); timer = setTimeout(flush, 8000); }
    busy = false;
    if (dirty && !S.bdStatus.startsWith("尚未")) flush();
  }
  window.addEventListener("beforeunload", (e) => { if (dirty || busy) e.preventDefault(); });
  if (p) p.sample = p.cfg.sample || null, delete p.cfg.sample;

  const E = {
    S, nid, toast, tag, fonts: boot.fonts, server: true, libHref: "/admin/lib",
    files: { get: (id) => `/files/${id}` }, names: boot.names,
    async nameChanged(kind, name, remove) { return (await send("/admin/view-names", "POST", { kind, name, remove })).names; },
    product: (id) => S.products.find((x) => x.id === id),
    ask: (...a) => window.dsAsk(...a),
    async save(blob) { const fd = new FormData(); fd.append("file", blob, "image"); return (await send("/admin/images", "POST", fd)).id; },
    isOpen: () => !!p,
    draw: () => { root.innerHTML = api.builderBody(p); api.bdPaint(); },
    drawLib: () => { const { left, right, title } = api.libBody(); root.innerHTML = `<div class="ds-split ${S.libOpen ? "ds-split-open" : "ds-split-idle"}"><aside class="ds-split-list"><button type="button" class="btn btn-primary w-100 mb-2 d-lg-none" data-libnew="1">新增${S.libKind === "parts" ? "配件" : "顏色"}</button>${left}</aside><section class="ds-split-main"><div class="ds-sheet-h"><h2 class="ds-sheet-t fs-5 fw-bold mb-0" tabindex="-1">${title.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}</h2><button type="button" class="btn btn-outline-secondary ds-sheet-x" data-libclose="1" aria-label="關閉，回到清單">關閉</button></div>${right}</section></div>`; },
    changed() { dirty = true; status("儲存中…"); clearTimeout(timer); timer = setTimeout(flush, 600); },
    async libChanged(kind, item, isNew) { return (await send("/admin/lib", "POST", { kind, item: isNew ? { ...item, id: undefined } : item })).item; },
    uses: (kind, id) => (boot.customs || []).filter((x) => x.blocks.some((b) => (b[kind] || []).includes(id))).map((x) => x.name),
    async tryIt() {
      clearTimeout(timer); await flush();
      const f = Object.assign(document.createElement("form"), { method: "post", action: `/p/${p.slug}/design`, target: "_blank" });
      f.append(Object.assign(document.createElement("input"), { type: "hidden", name: "resume", value: "1" }));
      document.body.append(f); f.submit(); f.remove();
    },
  };
  const api = window.DSBuilderInit(E);
  if (p) { api.attachLib(p); E.draw(); } else E.drawLib();
})();
