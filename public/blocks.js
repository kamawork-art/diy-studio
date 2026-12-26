/* DIY 工作室：積木組成的商品（mode "custom"）。商品＝一張底圖＋幾塊積木，全部是資料，不必為新商品寫程式。
   這裡有：畫圖、算價、製作單、設定檢查（登記在 DSKinds.EXT.modes.custom），以及買家的設計畫面（__dsMountKind.custom）。
   長度單位 mm：底圖寬 cfg.widthMm、高 cfg.heightMm，積木位置 box 從底圖左上角起算。
   共用材料庫 cfg.lib＝{ colors, parts }，商品只存材料代號，改價時所有商品一起變。 */
(() => {
  "use strict";
  const K = window.DSKinds, { esc, f1, find } = K;
  const TYPES = {
    color: { name: "變色", desc: "買家替某個部位選顏色" },
    swap: { name: "換圖", desc: "您準備多張圖，買家選其中一張" },
    art: { name: "圖片區", desc: "買家自行放入照片與貼圖，可移動與縮放" },
    place: { name: "擺放配件", desc: "買家把配件擺到商品上" },
    engrave: { name: "文字", desc: "買家輸入一行文字，位置固定；可選印刷、刺繡、卡典西德、雷射雕刻" },
    option: { name: "選項", desc: "尺寸、香味等，不影響畫面" },
    layer: { name: "固定圖層", desc: "線條、陰影等，買家不能更改", auto: true }, // 只由分層 SVG 匯入產生
  };
  /** 文字的加工方式。color：是否有顏色可選；look：畫面上的呈現 */
  const CRAFTS = {
    print: { name: "印刷", color: true, desc: "顏色平整，適合各種字型" },
    embroidery: { name: "刺繡", color: true, desc: "以繡線縫製，有立體感" },
    vinyl: { name: "卡典西德", color: true, desc: "單色貼膜切割後貼上或燙上" },
    laser: { name: "雷射雕刻", color: false, desc: "於表面燒刻，沒有顏色" },
  };
  /** 這塊文字開放的加工方式：[{ id, price, name, color }]；舊商品沒有設定時為空，照一般文字處理 */
  const craftsOf = (b) => (b.crafts || []).filter((c) => CRAFTS[c.id]).map((c) => ({ ...c, ...CRAFTS[c.id] }));
  const craftOf = (b, v) => craftsOf(b).find((c) => c.id === v?.m) || craftsOf(b)[0];
  /** 文字的顏色：雷射雕刻沒有顏色，只分深色或淺色的刻痕（看材質） */
  const inkOf = (cfg, b, v) => { const c = craftOf(b, v); if (c && !c.color) return { hex: b.mark === "light" ? "#ffffff" : "#1c1917", alpha: b.mark === "light" ? 0.8 : 0.6 }; return { hex: find(cfg.lib.colors, v?.c)?.hex || colorsOf(cfg, b)[0]?.hex || "#292524", alpha: 1 }; };
  const isPick = (b) => ["color", "swap", "option"].includes(b.type);
  const live = (l) => (l || []).filter((x) => x.active !== false);
  const colorsOf = (cfg, b) => b.colors.map((id) => find(cfg.lib.colors, id)).filter(Boolean);
  const partsOf = (cfg, b) => b.parts.map((id) => find(cfg.lib.parts, id)).filter(Boolean);
  /** 這塊積木目前能選的選項（停用的不列） */
  const optsOf = (cfg, b) => live(b.type === "color" ? colorsOf(cfg, b) : b.opts);
  // ───────── 視角 ─────────
  // 商品可以有好幾個視角（正面、背面……）與配件。第一個就是 cfg 本身，其餘在 cfg.more；每一個都有自己的
  // img、widthMm、heightMm、blocks，畫圖時各畫各的，算價、檢查、製作單則全部一起看。
  // vid 代號、vname 名稱、vkind "view" 視角｜"part" 配件；root、lib 是連回整個商品的參照，不會存檔
  function viewsOf(cfg) {
    const root = cfg.root || cfg, link = (v, k, value) => { if (v[k] !== value) Object.defineProperty(v, k, { value, enumerable: false, configurable: true, writable: true }); };
    for (const v of root.more || []) { link(v, "root", root); link(v, "lib", root.lib); }
    return [root, ...(root.more || [])];
  }
  const blocksOf = (cfg) => viewsOf(cfg).flatMap((v) => v.blocks);
  /** 可加購的配件：買家勾選（doc.add 存配件代號）才製作、才計價。chosen 是這份設計實際要製作的視角與配件 */
  const isAdd = (v) => v.vkind === "part" && v.addon !== false;
  const has = (doc, v) => !isAdd(v) || !!doc?.add?.includes(v.vid);
  const chosen = (cfg, doc) => viewsOf(cfg).filter((v) => has(doc, v));
  const viewOf = (cfg, b) => viewsOf(cfg).find((v) => v.blocks.includes(b)) || cfg;
  const vname = (v) => v.vname || "正面";
  /** 訊息裡的積木名稱；有好幾個視角時註明是哪一面 */
  const label = (cfg, b) => `${viewsOf(cfg).length > 1 ? vname(viewOf(cfg, b)) : ""}「${b.name}」`;
  /** 商品本身在圖上的範圍（扣掉四周留白）；不是由原稿匯入的圖，整張都算 */
  function artBox(v) {
    const l = v.blocks.filter((b) => b.src && b.box).map((b) => b.box);
    if (!l.length) return { x: 0, y: 0, w: v.widthMm, h: v.heightMm };
    const x = Math.min(...l.map((q) => q.x)), y = Math.min(...l.map((q) => q.y));
    return { x, y, w: Math.max(...l.map((q) => q.x + q.w)) - x, h: Math.max(...l.map((q) => q.y + q.h)) - y };
  }
  /** 一起換色。跟隨的部位不另外列給買家，也不另外計價。回傳最終被跟隨的那一塊；沒有跟隨就是 undefined
      1. 同一個視角內：店家指定（b.with）  2. 不同視角：名稱相同就自動跟隨前面的視角；b.solo 表示不要。配件不自動跟隨 */
  function leadOf(cfg, b) {
    if (b.type !== "color") return undefined;
    const vs = viewsOf(cfg), next = (x) => {
      const n = vs.findIndex((v) => v.blocks.includes(x)), v = vs[n];
      if (!v) return undefined;
      if (x.with) return v.blocks.find((q) => q.id === x.with && q !== x && q.type === "color" && !q.with);
      if (!n || x.solo || v.vkind === "part") return undefined;
      return vs.slice(0, n).filter((q) => q.vkind !== "part").flatMap((q) => q.blocks).find((q) => q.type === "color" && q.name === x.name);
    };
    let at = b;
    for (let k = 0; k < 20; k++) { const to = next(at); if (!to) break; at = to; }
    return at === b ? undefined : at;
  }
  const pickOf = (cfg, b, doc) => leadOf(cfg, b) ? pickOf(cfg, leadOf(cfg, b), doc) : (b.type === "color" ? colorsOf(cfg, b) : b.opts).find((x) => x.id === doc.pick[b.id]) || optsOf(cfg, b)[0];
  const wide = (ch) => (/[^\x00-\xff]/.test(ch) ? 1 : /[MW@]/.test(ch) ? 0.95 : /[A-Z]/.test(ch) ? 0.74 : /[ijl.,'! ]/.test(ch) ? 0.34 : 0.62);
  const textW = (t) => Math.max(0.6, [...t].reduce((n, c) => n + wide(c), 0)); // 以字高為 1 的概略寬度
  const fontOf = (id) => (window.DSDraw ? window.DSDraw.fontCss(id) : "sans-serif");
  const itemsIn = (doc, b) => doc.items.filter((i) => i.b === b.id);
  /** 圖片縮小顯示時的長寬（mm） */
  const dim = (i) => (i.t !== undefined ? { w: i.mm * textW(i.t), h: i.mm * 1.15 } : i.img ? { w: i.w >= i.h ? i.mm : (i.mm * i.w) / i.h, h: i.w >= i.h ? (i.mm * i.h) / i.w : i.mm } : { w: i.mm, h: i.mm });
  const itemInfo = (cfg, i) => {
    if (i.t !== undefined) return { name: `文字「${i.t}」`, mm: i.mm, price: 0 };
    if (i.stk) return { name: `貼圖「${i.stk}」`, mm: i.mm, price: 0 };
    if (i.img) return { name: `自訂圖片（${f1(i.mm)} mm）`, mm: i.mm, price: K.imgPrice(i.mm) };
    const q = find(cfg.lib.parts, i.part);
    return q && { ...q };
  };
  const shapeOf = (b) => { const { x, y, w, h } = b.box; return b.shape === "circle" ? `<ellipse cx="${f1(x + w / 2)}" cy="${f1(y + h / 2)}" rx="${f1(w / 2)}" ry="${f1(h / 2)}"/>` : `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${b.shape === "rounded" ? f1(Math.min(w, h) * 0.12) : 0}"/>`; };
  /** 套色：圖片的明暗乘上色碼，透明的地方不變；gain 把灰底拉回白色，淺色才不會變髒 */
  const tint = (id, hex, gain) => { const n = parseInt(hex.slice(1), 16), row = (v) => [0.299, 0.587, 0.114].map((k) => Math.round((v / 255) * k * gain * 1e4) / 1e4).join(" "); return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${row(n >> 16)} 0 0 ${row((n >> 8) & 255)} 0 0 ${row(n & 255)} 0 0 0 0 0 1 0"/></filter>`; };
  const image = (im, b, more = "") => `<image href="${esc(K.urlOf(im.id))}" x="${f1(b.x)}" y="${f1(b.y)}" width="${f1(b.w)}" height="${f1(b.h)}" ${more}/>`;
  const partArt = (q) => (q.img ? K.imgArt({ id: q.id, img: q.img.id, w: q.img.w, h: q.img.h }) : K.art(q.shape, q.color, q.glyph));
  const partIcon = (q) => `<svg viewBox="-1.150 -1.150 2.300 2.300" aria-hidden="true">${partArt(q)}</svg>`;
  function itemArt(cfg, i) {
    if (i.t !== undefined) return `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-size="${f1(i.mm)}" fill="${esc(i.c)}" font-family="${esc(fontOf(i.font))}">${esc(i.t)}</text>`;
    if (i.img) { const { w, h } = dim(i); return `<image href="${esc(K.urlOf(i.img))}" x="${f1(-w / 2)}" y="${f1(-h / 2)}" width="${f1(w)}" height="${f1(h)}"/>`; }
    const q = find(cfg.lib.parts, i.part);
    return q ? `<g transform="scale(${Math.round((q.mm / 2) * 1000) / 1000})">${partArt(q)}</g>` : "";
  }
  const dimOf = (cfg, i) => dim(i.part ? { mm: find(cfg.lib.parts, i.part)?.mm || 10 } : i);

  let serial = 0;
  function svg(cfg, doc, o = {}) {
    doc = K.shown(doc);
    const W = cfg.widthMm, H = cfg.heightMm, u = `bk${++serial}`, pen = W / 160;
    if (!cfg.img) return K.svgWrap(400, 300, `<rect width="400" height="300" fill="#f4efe6"/><text x="200" y="156" text-anchor="middle" font-size="18" fill="#78716c">尚未上傳底圖</text>`, o.attrs);
    let defs = `<filter id="${u}sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="${f1(pen * 0.6)}" dy="${f1(pen)}" stdDeviation="${f1(pen * 0.6)}" flood-opacity=".3"/></filter>`;
    const whole = { x: 0, y: 0, w: W, h: H };
    const base = cfg.blocks.find((b) => b.type === "color" && !b.img && pickOf(cfg, b, doc));
    if (base) defs += tint(`${u}base`, pickOf(cfg, base, doc).hex, cfg.img.gain || 1);
    let body = image(cfg.img, whole, base ? `filter="url(#${u}base)"` : "");
    // 後台（o.tone）：方形範圍的框線由產生器畫，顏色和清單標題相同；這裡只寫名稱
    const guide = (b, t) => `<g fill="none" stroke="${o.tone ? (["rounded", "circle"].includes(b.shape) ? o.tone(b) : "none") : "#b45309"}" stroke-width="${f1(pen * 0.8)}" stroke-dasharray="${f1(pen * 3)} ${f1(pen * 2)}">${shapeOf(b)}</g>${t ? `<text x="${f1(b.box.x + b.box.w / 2)}" y="${f1(b.box.y + b.box.h / 2)}" text-anchor="middle" dominant-baseline="central" font-size="${f1(Math.min(b.box.h * 0.3, b.box.w / (textW(t) + 1), W / 18))}" fill="${o.tone ? o.tone(b) : "#92400e"}">${esc(t)}</text>` : ""}`;
    cfg.blocks.forEach((b, n) => {
      const id = `${u}b${n}`;
      if (b.type === "color" && b.img) { const c = pickOf(cfg, b, doc); if (c) defs += tint(id, c.hex, b.img.gain || 1); body += image(b.img, b.box, `preserveAspectRatio="none" ${c ? `filter="url(#${id})"` : ""}`); }
      if (b.type === "layer" && b.img) body += image(b.img, b.box, `preserveAspectRatio="none"`);
      if (b.type === "swap") { const x = pickOf(cfg, b, doc); if (x?.img) body += image(x.img, b.box, b.stretch ? `preserveAspectRatio="none"` : ""); }
      if (b.type === "engrave") {
        const v = doc.text[b.id], t = v?.t || "";
        if (t) {
          const size = Math.min(b.box.h * 0.82, b.box.w / textW(t)), k = inkOf(cfg, b, v), sewn = craftOf(b, v)?.id === "embroidery", q = f1(Math.max(size / 14, 0.4));
          // 刺繡：同色系的細斜紋，看得出是繡線
          if (sewn) defs += `<pattern id="${id}" width="${q}" height="${q}" patternUnits="userSpaceOnUse" patternTransform="rotate(60)"><rect width="${q}" height="${q}" fill="${esc(k.hex)}"/><rect width="${q}" height="${f1(q * 0.3)}" fill="#000" fill-opacity=".28"/><rect y="${f1(q * 0.5)}" width="${q}" height="${f1(q * 0.25)}" fill="#fff" fill-opacity=".3"/></pattern>`;
          const ink = `fill="${sewn ? `url(#${id})` : esc(k.hex)}"${k.alpha < 1 ? ` fill-opacity="${k.alpha}"` : ""}`;
          body += `<text x="${f1(b.box.x + b.box.w / 2)}" y="${f1(b.box.y + b.box.h / 2)}" text-anchor="middle" dominant-baseline="central" font-size="${f1(size)}" ${ink} font-family="${esc(fontOf(v.font || b.fonts[0]))}">${esc(t)}</text>`; }
        else if (o.edit || o.admin) body += guide(b, o.admin ? b.name : b.ph || b.name);
      }
      if (b.type === "art" || b.type === "place") {
        const list = itemsIn(doc, b);
        if (b.type === "art") defs += `<clipPath id="${id}">${shapeOf(b)}</clipPath>`;
        const inner = list.map((i) => `<g data-id="${esc(i.id)}" class="ds-bead" ${b.type === "place" && i.part ? `filter="url(#${u}sh)"` : ""}><g transform="translate(${f1(i.x)} ${f1(i.y)}) rotate(${f1(i.rot || 0)})">${itemArt(cfg, i)}</g></g>`).join("");
        body += b.type === "art" ? `<g clip-path="url(#${id})">${inner}</g>` : inner;
        if (o.edit || o.admin) {
          if (b.snap?.length) body += b.snap.filter((s) => !list.some((i) => i.x === s.x && i.y === s.y)).map((s) => K.circle(f1(s.x), f1(s.y), f1(pen * 3), "#fff", `fill-opacity=".6" stroke="#b45309" stroke-width="${f1(pen * 0.8)}" stroke-dasharray="${f1(pen * 1.6)} ${f1(pen)}"`)).join("");
          else if (!list.length) body += guide(b, b.name);
          else if (o.edit) body += guide(b, "");
        }
      }
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(W)} ${f1(H)}" width="${f1(W)}" height="${f1(H)}" ${o.attrs || ""}><defs>${defs}</defs>${body}${o.over || ""}</svg>`;
  }

  const empty = (cfg) => ({ mode: "custom", pick: Object.fromEntries(blocksOf(cfg).filter(isPick).map((b) => [b.id, optsOf(cfg, b)[0]?.id || ""])), text: {}, items: [] });

  function price(cfg, doc, unit) {
    doc = K.shown(doc);
    const issues = [], err = (message, code) => issues.push({ level: "error", message, code }), vs = chosen(cfg, doc);
    for (const v of vs) if (isAdd(v)) unit += v.price || 0;
    for (const b of vs.flatMap((v) => v.blocks)) {
      if (b.type === "layer" || leadOf(cfg, b)) continue;
      if (isPick(b)) { const x = pickOf(cfg, b, doc); if (x) unit += x.price || 0; continue; }
      if (b.type === "engrave") { const t = doc.text[b.id]?.t || ""; if (t) unit += (b.price || 0) + (craftOf(b, doc.text[b.id])?.price || 0); else if (b.required) err(`${label(cfg, b)}尚未輸入文字。`, "empty"); if ([...t].length > b.max) err(`${label(cfg, b)}最多 ${b.max} 個字。`); continue; }
      const list = itemsIn(doc, b);
      if (b.type === "art") {
        if (list.length) unit += b.price || 0;
        for (const i of list) if (i.img && !i.stk && Math.max(i.w, i.h) / (i.mm / 25.4) < 150) { issues.push({ level: "warning", message: `${label(cfg, b)}的圖片放大後解析度不足，印製後可能模糊。` }); break; }
      } else for (const i of list) unit += itemInfo(cfg, i)?.price || 0;
      if (b.required && !list.length) err(`${label(cfg, b)}尚未放上任何內容。`, "empty");
      if (b.max && list.length > b.max) err(`${label(cfg, b)}最多 ${b.max} 個。`);
    }
    return { price: unit, issues };
  }

  function sheet(cfg, doc) {
    doc = K.shown(doc);
    const rows = [], notes = [], n = new Map(), all = viewsOf(cfg), vs = chosen(cfg, doc);
    for (const v of all) if (isAdd(v)) { if (vs.includes(v)) rows.push([`加購配件：${vname(v)}`, "#ffffff", 1]); else notes.push(`未加購：${vname(v)}（不需製作）`); }
    for (const v of vs) {
    const o = artBox(v);
    notes.push(`${all.length > 1 ? `【${vname(v)}】` : ""}商品實際尺寸 ${f1(o.w)} × ${f1(o.h)} mm；以下位置由該區左上角起算。`);
    for (const b of v.blocks) {
      if (b.type === "layer" || leadOf(cfg, b)) continue;
      if (isPick(b)) { const x = pickOf(cfg, b, doc), names = [...new Set([b.name, ...blocksOf(cfg).filter((q) => leadOf(cfg, q) === b).map((q) => q.name)])]; if (x) rows.push([`${v.vkind === "part" ? `${vname(v)}・` : ""}${names.join("、")}：${x.name}`, x.hex || "#ffffff", 1]); continue; }
      const at = `區域 ${f1(b.box.w)} × ${f1(b.box.h)} mm，距商品左 ${f1(b.box.x - o.x)}、上 ${f1(b.box.y - o.y)} mm`;
      if (b.type === "engrave") { const t = doc.text[b.id]; notes.push(t?.t ? `${b.name}：${t.t}（字型 ${K.fontName?.(t.font || b.fonts[0]) || t.font || b.fonts[0]}${craftOf(b, t) ? `、${craftOf(b, t).name}` : ""}、${craftOf(b, t)?.color === false ? "無顏色" : find(cfg.lib.colors, t.c)?.name || colorsOf(cfg, b)[0]?.name || "原色"}；${at}）` : `${b.name}：未輸入`); continue; }
      const list = itemsIn(doc, b);
      notes.push(`${b.name}：${list.length ? at : "未使用"}`);
      list.forEach((i, k) => { const q = itemInfo(cfg, i); if (!q) return; notes.push(`　${k + 1}. ${q.name}：中心距左 ${f1(i.x - b.box.x)}、上 ${f1(i.y - b.box.y)} mm，旋轉 ${Math.round(i.rot || 0)}°`); if (b.type === "place") { const key = i.part || i.id; n.set(key, { q, c: (n.get(key)?.c || 0) + 1 }); } });
    }
    }
    n.forEach(({ q, c }) => rows.push([q.name, q.color || "#ffffff", c]));
    return { rows, notes };
  }

  /** 上架前的檢查：回傳要補的事 */
  function problems(root) {
    const out = [], vs = viewsOf(root), many = vs.length > 1;
    if (!vs.some((v) => v.blocks.some((b) => b.type !== "layer")) && root.img) out.push("尚未加入任何積木。");
    for (const cfg of vs) {
      const at = many ? vname(cfg) : "";
      if (!cfg.img) out.push(`${at}尚未上傳底圖。`);
      else if (unsized(cfg) && !cfg.auto) out.push(`${at}尚未填寫商品實際寬度。`);
      const whole = cfg.blocks.filter((b) => b.type === "color" && !b.img);
      for (const b of whole.slice(1)) out.push(`${at}「${b.name}」和「${whole[0].name}」都套用於整張底圖，請刪除其中一個。`);
      for (const b of cfg.blocks) {
        const t = `${at}「${b.name}」`;
        if (isPick(b) && !leadOf(cfg, b) && !optsOf(cfg, b).length) out.push(`${t}尚未設定可選的項目。`);
        if (b.type === "swap" && live(b.opts).some((x) => !x.img)) out.push(`${t}有選項尚未上傳圖片。`);
        if (b.type === "engrave" && !b.fonts.length) out.push(`${t}尚未選擇字型。`);
        if (b.type === "engrave" && b.crafts && !craftsOf(b).length) out.push(`${t}尚未選擇加工方式。`);
        if (b.type === "engrave" && craftsOf(b).some((c) => c.color) && !live(colorsOf(cfg, b)).length) out.push(`${t}尚未選擇顏色。`);
        if (b.type === "art" && !b.photo && !b.words && !b.stickers) out.push(`${t}照片、貼圖至少須開放一項。`);
        if (b.type === "place" && !live(partsOf(cfg, b)).length && !b.photo) out.push(`${t}尚未選擇可用的配件。`);
        if (b.box && (b.box.x < -1 || b.box.y < -1 || b.box.x + b.box.w > cfg.widthMm + 1 || b.box.y + b.box.h > cfg.heightMm + 1)) out.push(`${t}超出底圖範圍。`);
      }
    }
    return out;
  }
  /** 向量圖沒有固定大小，要由店家填寫商品實際寬度；舊商品（沒有這個欄位）只有由原稿匯入的才需要補 */
  const unsized = (v) => v.sized === false || (v.sized === undefined && v.blocks.some((b) => b.src));

  /** 印刷檔：把圖文區依實際尺寸畫成透明底的大圖 */
  async function printArt(cfg, doc, b, dpi) {
    const { x, y, w, h } = b.box, k = Math.min(dpi / 25.4, 6000 / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext("2d");
    g.scale(k, k); g.translate(-x, -y);
    g.beginPath();
    if (b.shape === "circle") g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); else g.roundRect(x, y, w, h, b.shape === "rounded" ? Math.min(w, h) * 0.12 : 0);
    g.clip();
    for (const i of itemsIn(K.shown(doc), b)) {
      g.save(); g.translate(i.x, i.y); g.rotate(((i.rot || 0) * Math.PI) / 180);
      if (i.t !== undefined) { const f = fontOf(i.font); await document.fonts.load(`20px ${f}`, i.t).catch(() => {}); g.scale(i.mm / 100, i.mm / 100); g.font = `100px ${f}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = i.c; g.fillText(i.t, 0, 0); }
      else { const im = await window.DSUi.loadImg(K.urlOf(i.img)), d = dim(i); g.drawImage(im, -d.w / 2, -d.h / 2, d.w, d.h); }
      g.restore();
    }
    return { name: b.name, url: c.toDataURL("image/png"), w: c.width, h: c.height, d: Math.round(k * 25.4) };
  }

  /** 圈選部位：沿著邊緣點選，圈出要變色的範圍。src 圖、pts 0～1 的點、onDone(blob, pts) */
  function pickRegion({ src, pts, onDone }) {
    const list = (pts || []).map((p) => [...p]), dlg = document.createElement("dialog"), W = src.naturalWidth, H = src.naturalHeight;
    let soft = true, drag = -1;
    dlg.className = "ds-cut"; dlg.setAttribute("aria-label", "圈選部位");
    dlg.innerHTML = `<div class="ds-cut-head"><b class="fs-6 fw-bold mb-0">圈選部位</b><span class="ds-cut-hint small" aria-live="polite"></span><button type="button" class="btn btn-outline-secondary" data-r="cancel">取消</button><button type="button" class="btn btn-primary" data-r="done">完成圈選</button></div>
      <div class="ds-cut-stage"><svg class="ds-region" role="img" aria-label="圈選畫面"></svg></div>
      <div class="ds-cut-tools"><div class="kama-chips"><button type="button" class="ds-chip-link on" data-r="soft">平滑邊緣</button><button type="button" class="ds-chip-link" data-r="hard">直線邊緣</button></div><div class="d-flex gap-2 flex-wrap"><button type="button" class="btn btn-sm btn-outline-secondary" data-r="undo">移除上一點</button><button type="button" class="btn btn-sm btn-outline-secondary" data-r="clear">重新圈選</button></div></div>`;
    document.body.append(dlg);
    const box = dlg.querySelector("svg"), q = (s) => dlg.querySelector(s);
    box.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const P = (i) => { const p = list[(i + list.length) % list.length]; return [p[0] * W, p[1] * H]; };
    /** 平滑時：轉角夠大的點保持尖角，其餘以曲線相連 */
    const path = () => {
      if (list.length < 3) return list.map((_, i) => `${i ? "L" : "M"}${P(i).map(f1).join(" ")}`).join("");
      const sharp = list.map((_, i) => { const [a, b, c] = [P(i - 1), P(i), P(i + 1)], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; return (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1) < 0.35; });
      const tan = (i) => { const n = (i + list.length) % list.length; if (!soft || sharp[n]) return [0, 0]; const a = P(i - 1), b = P(i), c = P(i + 1), L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, r = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])) / 3; return [((c[0] - a[0]) / L) * r, ((c[1] - a[1]) / L) * r]; };
      return `M${P(0).map(f1).join(" ")}` + list.map((_, i) => { const a = P(i), b = P(i + 1), t = tan(i), s = tan(i + 1); return `C${f1(a[0] + t[0])} ${f1(a[1] + t[1])} ${f1(b[0] - s[0])} ${f1(b[1] - s[1])} ${b.map(f1).join(" ")}`; }).join("") + "Z";
    };
    const paint = () => {
      const r = box.getBoundingClientRect(), k = Math.max(W / (r.width || W), H / (r.height || H)), d = path();
      box.innerHTML = `<image href="${esc(src.src)}" width="${W}" height="${H}"/>${list.length > 2 ? `<path d="M0 0H${W}V${H}H0Z${d}" fill="#000" fill-opacity=".45" fill-rule="evenodd"/>` : ""}<path d="${d}" fill="none" stroke="#fff" stroke-width="${4 * k}"/><path d="${d}" fill="none" stroke="#2563eb" stroke-width="${2 * k}"/>${list.map((_, i) => `<circle data-pt="${i}" cx="${P(i)[0]}" cy="${P(i)[1]}" r="${8 * k}" fill="${i ? "#2563eb" : "#b45309"}" stroke="#fff" stroke-width="${2 * k}"/>`).join("")}`;
      q(".ds-cut-hint").textContent = list.length < 3 ? "請沿著部位的邊緣逐點點選，至少 3 點。" : `已圈選 ${list.length} 點；拖曳圓點可調整位置。`;
      q('[data-r="done"]').disabled = list.length < 3; q('[data-r="undo"]').disabled = q('[data-r="clear"]').disabled = !list.length;
      q('[data-r="soft"]').classList.toggle("on", soft); q('[data-r="hard"]').classList.toggle("on", !soft);
    };
    const at = (e) => { const m = box.getScreenCTM().inverse(), c = (v) => Math.min(1, Math.max(0, v)); return [c((e.clientX * m.a + m.e) / W), c((e.clientY * m.d + m.f) / H)]; };
    box.addEventListener("pointerdown", (e) => { const g = e.target.closest("[data-pt]"); if (g) drag = Number(g.dataset.pt); else { list.push(at(e)); drag = list.length - 1; } box.setPointerCapture(e.pointerId); paint(); });
    box.addEventListener("pointermove", (e) => { if (drag < 0) return; list[drag] = at(e); paint(); });
    for (const n of ["pointerup", "pointercancel"]) box.addEventListener(n, () => (drag = -1));
    const resize = () => paint(); window.addEventListener("resize", resize);
    dlg.addEventListener("close", () => { window.removeEventListener("resize", resize); dlg.remove(); });
    dlg.addEventListener("click", async (e) => {
      const a = e.target.dataset?.r;
      if (a === "cancel") dlg.close();
      if (a === "undo") list.pop();
      if (a === "clear") list.length = 0;
      if (a === "soft" || a === "hard") soft = a === "soft";
      if (a && !["cancel", "done"].includes(a)) paint();
      if (a !== "done") return;
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d");
      g.fill(new Path2D(path())); g.globalCompositeOperation = "source-in"; g.drawImage(src, 0, 0);
      await onDone(await new Promise((r) => c.toBlob(r, "image/png")), list);
      dlg.close();
    });
    dlg.showModal(); paint();
  }

  // ───────── 規則：新積木、設定與設計稿的逐欄檢查（買家畫面、後台與伺服器共用同一份） ─────────
  const HEX = /^#[0-9a-f]{6}$/i, FID = /^[A-Za-z0-9_-]{1,64}$/;
  const lim = (v, a, b, d = a) => { const x = Number(v); return Number.isFinite(x) && v !== null && v !== "" ? Math.min(b, Math.max(a, x)) : d; };
  const words = (v, n) => [...String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ")].slice(0, n).join("");
  const r1 = (n) => Math.round(n * 10) / 10;
  const maxMm = (b) => Math.max(b.box.w, b.box.h) * (b.type === "art" ? 1.6 : 0.8);
  const minMm = (b) => Math.max(2, Math.round(maxMm(b) * 0.05));
  /** 大小上限：照片至少要能鋪滿範圍 */
  const topMm = (b, i) => Math.max(maxMm(b), b.type === "art" && i.img ? Math.max(b.box.w * Math.max(1, i.h / i.w), b.box.h * Math.max(1, i.w / i.h)) * 1.5 : 0);
  const between = (v, a, b) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
  /** 圖文區：中心不離開範圍；配件：整個留在範圍內 */
  function fitIn(cfg, b, i) { const { x, y, w, h } = b.box, d = dimOf(cfg, i), r = b.type === "art" ? 0 : Math.max(d.w, d.h) / 2; i.x = f1(between(i.x, x + r, x + w - r)); i.y = f1(between(i.y, y + r, y + h - r)); }

  function newBlock(type, c, id, lib) {
    const W = c.widthMm, H = c.heightMm, mid = (w, h) => ({ x: r1((W * (1 - w)) / 2), y: r1((H * (1 - h)) / 2), w: r1(W * w), h: r1(H * h) }), has = (l) => l.filter((x) => find(lib.colors, x));
    return { id: id("b"), type, name: TYPES[type].name, ...{
      color: { colors: has(["lc0", "lc4", "lc5", "lc13"]), img: null }, swap: { opts: [], box: mid(0.5, 0.5), stretch: false }, option: { opts: [{ id: id("o"), name: "選項一", price: 0 }] },
      art: { box: mid(0.6, 0.5), shape: "rect", photo: true, words: false, stickers: true, price: 0, max: 12, required: false },
      place: { box: mid(0.7, 0.6), snap: null, parts: lib.parts.filter((x) => x.category !== "字母" && x.active).map((x) => x.id), max: 10, photo: false, required: true },
      layer: { box: { x: 0, y: 0, w: W, h: H }, img: null },
      engrave: { box: mid(0.5, 0.12), max: 10, ph: "例如：Coco", fonts: ["sans", "round", "hand"], colors: has(["lc4"]), price: 0, required: false, crafts: [{ id: "print", price: 0 }], mark: "dark" },
    }[type] };
  }
  /** 材料一筆：只取認得的欄位 */
  const cleanLib = (kind, x, img) => ({ name: words(x?.name, 16).trim(), price: Math.round(lim(x?.price, 0, 1e5)), active: x?.active !== false, ...(kind === "colors" ? { hex: HEX.test(x?.hex) ? x.hex : "#cccccc" } : { category: words(x?.category, 12).trim() || "其他", mm: lim(x?.mm, 2, 500, 10), color: HEX.test(x?.color) ? x.color : "#cccccc", shape: /^[a-z0-9-]{1,16}$/i.test(x?.shape) ? x.shape : "round", ...(x?.glyph ? { glyph: words(x.glyph, 1) } : {}), ...(img ? { img } : {}) }) });
  const sameImg = (im) => (im && FID.test(im.id) ? { id: im.id, w: Math.round(lim(im.w, 1, 1e4)), h: Math.round(lim(im.h, 1, 1e4)), gain: lim(im.gain, 1, 4.5, 1) } : null);
  /** 商品設定不可信任：只取認得的欄位，並限制型別與範圍。x 用來換代號（匯入時）；不給就沿用原代號 */
  function cleanCfg(raw, x) {
    const seen = new Set(), root = cleanView(raw, x, seen), more = (Array.isArray(raw?.more) ? raw.more : []).slice(0, 9).filter((v) => v && typeof v === "object").map((v, i) => { const n = cleanView(v, x, seen); n.vid = FID.test(v.vid) ? v.vid : x.id("v"); n.vname ||= `視角 ${i + 2}`; n.vkind = v.vkind === "part" ? "part" : "view"; if (v.auto && n.vkind === "view") n.auto = true; if (n.vkind === "part") { n.addon = v.addon !== false; n.price = n.addon ? Math.round(lim(v.price, 0, 1e5)) : 0; } return n; }).filter((v) => v.img);
    if (more.length) root.more = more;
    return root;
  }
  function cleanView(raw, x, seen) {
    const W = lim(raw?.widthMm, 5, 3000, 200), H = lim(raw?.heightMm, 5, 6000, 200), lib = x.lib;
    const keep = (id) => { const n = FID.test(id) && !seen.has(id) ? id : x.id("b"); seen.add(n); return n; }, idOf = x.newId || keep, img = x.img || sameImg;
    const color = x.color || ((id) => (find(lib.colors, id) ? id : null)), part = x.part || ((id) => (find(lib.parts, id) ? id : null));
    const uniq = (l, f, n = 200) => [...new Set((Array.isArray(l) ? l : []).slice(0, n).map(f).filter(Boolean))];
    const blocks = [], made = new Map(), withs = [];
    for (const b of (Array.isArray(raw?.blocks) ? raw.blocks : []).slice(0, 60)) {
      if (!b || !Object.hasOwn(TYPES, b.type)) continue;
      const n = { ...newBlock(b.type, { widthMm: W, heightMm: H }, x.id, lib), id: idOf(b.id), name: words(b.name, 12).trim() || TYPES[b.type].name };
      if (b.box) n.box = { x: lim(b.box.x, 0, 6000), y: lim(b.box.y, 0, 6000), w: lim(b.box.w, 1, 6000, 10), h: lim(b.box.h, 1, 6000, 10) };
      if (n.colors) n.colors = uniq(b.colors, color);
      if (n.parts) n.parts = uniq(b.parts, part, 500);
      if (n.fonts) n.fonts = uniq(b.fonts, (f) => (x.fonts.includes(f) ? f : null));
      if (n.opts) n.opts = (Array.isArray(b.opts) ? b.opts : []).slice(0, 40).map((o) => ({ id: idOf(o?.id), name: words(o?.name, 16).trim() || "選項", price: Math.round(lim(o?.price, 0, 1e5)), ...(o?.active === false ? { active: false } : {}), ...(b.type === "swap" ? { img: img(o?.img) } : {}) }));
      if (b.type === "color") { n.img = img(b.img); n.fromBase = !!b.fromBase; n.pts = n.img && Array.isArray(b.pts) ? b.pts.slice(0, 300).map((q) => [0, 1].map((i) => lim(q?.[i], 0, 1))) : null; if (!n.img) delete n.box; else n.box ||= { x: 0, y: 0, w: W, h: H }; }
      if (b.type === "layer") { n.img = img(b.img); if (!n.img) continue; }
      // 由分層 SVG 匯入：記住來自哪些圖層，重新匯入時才能沿用設定
      if (Array.isArray(b.src) && b.src.length) n.src = b.src.slice(0, 40).map((x) => words(x, 48));
      for (const k of ["photo", "words", "stickers", "required", "stretch"]) if (k in n) n[k] = !!b[k];
      if ("price" in n) n.price = Math.round(lim(b.price, 0, 1e5));
      if ("max" in n) n.max = Math.round(lim(b.max, 1, b.type === "engrave" ? 40 : 60, 1));
      if (n.type === "engrave") {
        n.mark = b.mark === "light" ? "light" : "dark";
        if (Array.isArray(b.crafts)) n.crafts = Object.keys(CRAFTS).flatMap((id) => { const c = b.crafts.find((q) => q?.id === id); return c ? [{ id, price: Math.round(lim(c.price, 0, 1e5)) }] : []; }); else delete n.crafts;
      }
      if ("ph" in n) n.ph = words(b.ph, 20);
      if ("shape" in n) n.shape = ["rect", "rounded", "circle"].includes(b.shape) ? b.shape : "rect";
      if ("snap" in n) n.snap = Array.isArray(b.snap) ? b.snap.slice(0, 60).map((s) => ({ x: lim(s?.x, 0, 6000), y: lim(s?.y, 0, 6000) })) : null;
      made.set(b.id, n);
      if (n.type === "color" && b.with) withs.push([n, b.with]);
      if (n.type === "color" && b.solo) n.solo = true;
      blocks.push(n);
    }
    // 一起換色：只能跟隨另一塊「沒有跟隨別人」的變色
    const following = new Set(withs.map(([n]) => n));
    for (const [n, id] of withs) { const to = made.get(id); if (to?.type === "color" && to !== n && !following.has(to)) n.with = to.id; }
    const name = words(raw?.vname, 10).trim(), vw = lim(raw?.vw, 0, 1e6, 0);
    return { widthMm: W, heightMm: H, img: img(raw?.img), ...(name ? { vname: name } : {}), ...(typeof raw?.sized === "boolean" ? { sized: raw.sized } : {}), ...(vw ? { vw } : {}), blocks };
  }
  /** 設計稿不可信任：依商品設定逐項檢查；不屬於這個商品的內容一律略過。算價與必填仍由 price() 處理 */
  function cleanDoc(cfg, raw, fontIds) {
    const all = blocksOf(cfg);
    const out = { mode: "custom", pick: {}, text: {}, items: [] }, seen = new Set(), own = (o, k) => (o && typeof o === "object" && Object.hasOwn(o, k) ? o[k] : undefined);
    const ras = (r) => (r && FID.test(r.id) ? { ras: { id: r.id, f: Math.round(lim(r.f, 20, 2000, 100)) } } : {});
    for (const b of all) {
      if (isPick(b)) { const id = own(raw?.pick, b.id); out.pick[b.id] = (b.type === "color" ? colorsOf(cfg, b) : b.opts).some((o) => o.id === id) ? id : optsOf(cfg, b)[0]?.id || ""; }
      if (b.type === "engrave") { const v = own(raw?.text, b.id), t = words(v?.t, b.max); if (t.trim()) out.text[b.id] = { t, font: b.fonts.includes(v.font) ? v.font : b.fonts[0], ...(b.colors.includes(v.c) ? { c: v.c } : {}), ...(craftOf(b, v) ? { m: craftOf(b, v).id } : {}), ...ras(v.ras) }; }
    }
    for (const i of (Array.isArray(raw?.items) ? raw.items : []).slice(0, 200)) {
      const b = i && all.find((q) => q.id === i.b && (q.type === "art" || q.type === "place"));
      if (!b) continue;
      const n = { id: FID.test(i.id) && !seen.has(i.id) ? i.id : `i${out.items.length}x${seen.size}`, ...(i.hide ? { hide: true } : {}), b: b.id, x: lim(i.x, 0, 6000), y: lim(i.y, 0, 6000), rot: Math.round(lim(i.rot, -3600, 3600, 0) * 10) / 10 };
      if (i.t !== undefined) { const t = words(i.t, 30); if (b.type !== "art" || !b.words || !t.trim()) continue; Object.assign(n, { t, font: fontIds.includes(i.font) ? i.font : "sans", c: HEX.test(i.c) ? i.c : "#292524", ...ras(i.ras) }); }
      else if (i.part) { if (b.type !== "place" || !b.parts.includes(i.part) || !find(cfg.lib.parts, i.part)) continue; n.part = i.part; }
      else { const art = b.type === "art", stk = art && i.stk; if (!FID.test(i.img) || !(stk ? b.stickers : b.photo)) continue; Object.assign(n, { img: i.img, w: Math.round(lim(i.w, 1, 1e4)), h: Math.round(lim(i.h, 1, 1e4)), ...(stk ? { stk: words(i.stk, 20) } : {}) }); }
      if (!n.part) n.mm = f1(between(lim(i.mm, 0.5, 6000, 10), minMm(b), topMm(b, n)));
      if (b.snap?.length) { if (!b.snap.some((s) => s.x === n.x && s.y === n.y) || out.items.some((q) => q.b === b.id && q.x === n.x && q.y === n.y)) continue; }
      else fitIn(cfg, b, n);
      seen.add(n.id); out.items.push(n);
    }
    const add = viewsOf(cfg).filter((v) => isAdd(v) && Array.isArray(raw?.add) && raw.add.includes(v.vid)).map((v) => v.vid);
    if (add.length) out.add = add;
    return out;
  }
  /** 選到的項目後來被停用：不能下單，要重新選 */
  function retired(cfg, doc) {
    const out = [], all = chosen(cfg, doc).flatMap((v) => v.blocks);
    for (const b of all) { if (isPick(b) && !leadOf(cfg, b) && pickOf(cfg, b, doc)?.active === false) out.push(b.name); if (b.type === "place" && itemsIn(K.shown(doc), b).some((i) => i.part && find(cfg.lib.parts, i.part)?.active === false)) out.push(b.name); }
    return out;
  }
  /** 商品設定用到的圖：代號清單 */
  const imgsOf = (cfg) => [...new Set(viewsOf(cfg).flatMap((v) => [v.img, ...v.blocks.flatMap((b) => [b.img, ...(b.opts || []).map((o) => o.img)])]).flatMap((x) => (x ? [x.id] : [])))];
  /** 商品檔（匯出的 JSON）用到的圖：代號清單 */
  const picIds = (j) => { const vs = [j?.cfg, ...(Array.isArray(j?.cfg?.more) ? j.cfg.more : [])], l = [...vs.map((v) => v?.img), ...vs.flatMap((v) => (Array.isArray(v?.blocks) ? v.blocks : [])).flatMap((b) => [b?.img, ...(Array.isArray(b?.opts) ? b.opts.map((o) => o?.img) : [])]), ...(j?.lib?.parts || []).map((x) => x?.img)].map((x) => x?.id); return [...new Set([...l, ...(j?.sample?.items || []).map((i) => i?.img)])].filter((id) => typeof id === "string" && /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test((j.files && Object.hasOwn(j.files, id) && j.files[id]) || "")); };
  /** 匯入商品檔。pics：原圖代號 → 已存好的新代號。回傳商品內容，以及要新增的材料 */
  function unpack(j, { lib, id, fonts, pics }) {
    if (j?.type !== "diy-studio-product" || !Array.isArray(j.cfg?.blocks)) throw new Error("此檔案並非商品檔。");
    const img = (im) => { const s = im && pics.has(im.id) ? sameImg({ ...im, id: pics.get(im.id) }) : null; return s; }, added = { colors: [], parts: [] }, all = { colors: [...lib.colors], parts: [...lib.parts] };
    // 材料：代號與名稱都相同就沿用現有的，否則新增
    const join = (k, pre) => new Map((Array.isArray(j.lib?.[k]) ? j.lib[k] : []).slice(0, 200).map((x) => { let y = all[k].find((q) => q.id === x?.id && q.name === x.name); if (!y) { y = { id: id(pre), ...cleanLib(k, { ...x, active: true }, k === "parts" ? img(x?.img) : null) }; y.name ||= "未命名"; all[k].push(y); added[k].push(y); } return [x?.id, y.id]; }));
    const cs = join("colors", "lc"), ps = join("parts", "lp"), ids = new Map(), newId = (old) => { const n = id("b"); ids.set(old, n); return n; };
    const cfg = cleanCfg(j.cfg, { lib: all, id, newId, fonts, img, color: (c) => cs.get(c), part: (p) => ps.get(p) });
    Object.defineProperty(cfg, "lib", { value: all, enumerable: false, configurable: true });
    const s = j.sample, move = (o, f) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ids.has(k)).map(([k, v]) => [ids.get(k), f(v)]));
    const sample = s ? cleanDoc(cfg, { add: s.add, pick: move(s.pick, (v) => cs.get(v) || ids.get(v)), text: move(s.text, (v) => ({ t: v?.t, font: v?.font, c: cs.get(v?.c) })), items: (Array.isArray(s.items) ? s.items : []).map((i) => ({ ...i, ras: undefined, b: ids.get(i?.b), part: i?.part && ps.get(i.part), img: i?.img && pics.get(i.img) })) }, fonts) : null;
    return { name: words(j.name, 40).trim() || "匯入的商品", price: Math.round(lim(j.price, 0, 1e6)), summary: words(j.summary, 60), desc: words(j.desc, 400), cfg, sample, added };
  }
  /** 文字畫成圖（伺服器沒有中文字型，印刷檔用這張）：字高 f 像素，圖的中心就是文字中心 */
  async function raster(t, font, hex, mm) {
    const css = fontOf(font), c = document.createElement("canvas"), g = c.getContext("2d");
    await document.fonts.load(`20px ${css}`, t).catch(() => {});
    g.font = `100px ${css}`;
    const wide1 = g.measureText(t).width / 100, f = Math.round(Math.max(20, Math.min((mm * 300) / 25.4, 1200, 5600 / Math.max(1, wide1))));
    c.width = Math.ceil(wide1 * f + f * 0.6); c.height = Math.ceil(f * 1.8);
    Object.assign(g, { font: `${f}px ${css}`, textAlign: "center", textBaseline: "middle", fillStyle: hex }); g.fillText(t, c.width / 2, c.height / 2);
    return { blob: await new Promise((r) => c.toBlob(r, "image/png")), f };
  }
  /** 刻字的實際字高（mm）與顏色 */
  const engraveOf = (cfg, b, v) => ({ mm: Math.min(b.box.h * 0.82, b.box.w / textW(v.t)), hex: craftOf(b, v)?.color === false ? "#000000" : inkOf(cfg, b, v).hex }); // 雷射雕刻的檔案一律用黑色

  K.EXT.modes.custom = { svg, empty, price, sheet };
  window.DSBlocks = { TYPES, CRAFTS, craftsOf, craftOf, isPick, live, colorsOf, partsOf, optsOf, pickOf, itemsIn, problems, printArt, pickRegion, partIcon, textW, image, newBlock, cleanCfg, cleanLib, cleanDoc, retired, leadOf, viewsOf, viewOf, blocksOf, isAdd, has, chosen, vname, artBox, unsized, imgsOf, picIds, unpack, raster, engraveOf, dim };

  // ───────── 買家的設計畫面：分頁由積木自動產生 ─────────
  if (!window.__dsMountKind) return;
  window.__dsMountKind.custom = () => {
    const U = window.DSUi, boot = U.bootOf(), cfg = boot.config, doc = U.docOf(boot, "custom"), p = { mode: "custom", cfg };
    let view = 0; // 目前看的視角
    const views = viewsOf(cfg), all = blocksOf(cfg), block = (id) => find(all, id), cur = () => doc.items.find((i) => i.id === sel), plus = U.plus;
    const FN = boot.fonts || [], fontName = (id) => find(FN, id)?.name || id;
    let sel = null, cat = "", busy = false, draft = "", adding = null, editing = null; // editing：展開設定的圖層；adding：展開中的挑選區；null＝依有沒有內容決定
    const uid = () => "i" + Math.random().toString(36).slice(2, 9);
    const clamp = between, inside = (i) => fitIn(cfg, block(i.b), i);
    const freeSnap = (b) => b.snap.filter((s) => !itemsIn(doc, b).some((i) => i.x === s.x && i.y === s.y));
    function spot(b, d) {
      const { x, y, w, h } = b.box, r = Math.max(d.w, d.h) / 2, step = Math.max(w, h) / 40;
      let best = { x: x + w / 2, y: y + h / 2 }, bd = -Infinity;
      if (b.type === "art") return best;
      for (let yy = y + r; yy <= y + h - r + 0.01; yy += step) for (let xx = x + r; xx <= x + w - r + 0.01; xx += step) {
        const near = Math.min(...itemsIn(doc, b).map((i) => { const q = dimOf(cfg, i); return Math.hypot(i.x - xx, i.y - yy) - Math.max(q.w, q.h) / 2 - r; }), 2) - Math.hypot(xx - x - w / 2, yy - y - h / 2) / Math.max(w, h);
        if (near > bd) { bd = near; best = { x: xx, y: yy }; }
      }
      return best;
    }
    function add(b, data) {
      const list = itemsIn(doc, b), snap = b.snap?.length;
      if (b.max && list.length >= b.max) return sh.status(`「${b.name}」最多 ${b.max} 個，請先刪除一個。`);
      if (snap && !freeSnap(b).length) return sh.status("所有位置皆已放滿，請先刪除一個。");
      const n = { id: uid(), b: b.id, rot: 0, ...data };
      Object.assign(n, snap ? freeSnap(b)[0] : spot(b, dimOf(cfg, n)));
      if (!snap) inside(n);
      doc.items.push(n); sel = n.id;
      sh.commit();
    }
    const chips = (list, on, key) => `<div class="kama-chips">${list.map(([id, t]) => `<button type="button" class="ds-chip-link ${id === on ? "on" : ""}" data-act="${key}:${esc(id)}" aria-pressed="${id === on}">${t}</button>`).join("")}</div>`;
    const sws = (list, on, key) => `<div class="ds-sws">${list.map((c) => `<button type="button" class="ds-sw ${on === c.id || on === c.hex ? "on" : ""}" style="background:${c.hex}" data-act="${key}:${esc(c.id)}" aria-label="${esc(c.name)}" title="${esc(c.name)}"></button>`).join("")}</div>`;
    const fonts = (list, on, key, sample) => `<div class="row row-cols-2 row-cols-md-4 row-cols-lg-2 g-2">${list.map((f) => `<div class="col"><button type="button" class="ds-font w-100 h-100 ${on === f ? "on" : ""}" data-act="${key}:${f}" aria-pressed="${on === f}"><span style="font-family:${esc(fontOf(f))}">${esc((sample || "文字 Abc").slice(0, 8))}</span><small>${esc(fontName(f))}</small></button></div>`).join("")}</div>`;
    function tune(b) {
      const s = cur();
      if (!s || s.b !== b.id || s.part || editing !== s.id) return "";
      const text = s.t !== undefined;
      return `<div>${text ? `<label class="form-label" for="k-it">文字內容</label><input class="form-control mb-2" id="k-it" maxlength="30" value="${esc(s.t)}">` : ""}
        ${text ? `<div class="form-label mt-2">顏色</div>${sws(U.open(cfg.lib.colors).slice(0, 24), s.c, "icol")}<div class="form-label mt-2">字型</div>${fonts(FN.map((f) => f.id), s.font, "ifont", s.t)}` : !s.stk ? `<div class="mt-2 d-flex flex-wrap gap-2">${b.type === "art" ? U.act("fill", "填滿範圍") + U.act("fit", "完整顯示") : ""}${window.DSCutout ? U.act("icut", "去背") : ""}</div>` : ""}</div>`;
    }
    const fixed = (i) => !!block(i.b).snap?.length;
    const hand = U.direct({
      cur: () => (cur()?.hide ? null : cur()),
      select(id) { const s = doc.items.find((i) => i.id === id), was = sel; sel = s ? id : null; if (s && !s.part) adding = ""; if (s && sh.tab !== s.b && !(sh.tab === "" && matchMedia("(max-width: 991.98px)").matches)) sh.setTab(s.b); else if (was !== sel && ["art", "place"].includes(block(sh.tab)?.type)) sh.side(); },
      size: (i) => dimOf(cfg, i),
      can: (i) => ({ scale: !i.part, rotate: true, dup: !fixed(i) }),
      scale: (i, mm) => (i.mm = f1(clamp(mm, minMm(block(i.b)), topMm(block(i.b), i)))),
      inside, locked: fixed,
      lines: (i) => { const b = block(i.b), { x, y, w, h } = b.box, l = itemsIn(doc, b).filter((q) => q !== i), e = b.type === "art"; return { x: [x + w / 2, ...(e ? [x, x + w] : []), ...l.map((q) => q.x)], y: [y + h / 2, ...(e ? [y, y + h] : []), ...l.map((q) => q.y)] }; },
      act: (a) => onAct(a),
      drop(s, from) {
        if (!fixed(s)) return;
        // 靠到最近的位置；那裡已有配件就互換
        const b = block(s.b), to = b.snap.reduce((m, q) => (!m || Math.hypot(q.x - s.x, q.y - s.y) < Math.hypot(m.x - s.x, m.y - s.y) ? q : m), null), other = itemsIn(doc, b).find((i) => i !== s && i.x === to.x && i.y === to.y);
        if (other) { other.x = from.x; other.y = from.y; }
        s.x = to.x; s.y = to.y;
      },
    });
    const made = new Map(); // 已上傳過的文字圖，內容沒變就不重傳
    async function rasterAll() {
      const jobs = [];
      for (const b of all) {
        if (b.type === "engrave" && doc.text[b.id]?.t?.trim()) { const v = doc.text[b.id], e = engraveOf(cfg, b, v); jobs.push([v, v.t, v.font || b.fonts[0], e.hex, e.mm]); }
        if (b.type === "art") for (const i of itemsIn(doc, b)) if (i.t !== undefined && !i.hide) jobs.push([i, i.t, i.font, i.c, i.mm]);
      }
      for (const [at, ...a] of jobs) { const key = JSON.stringify(a); if (!made.has(key)) { const { blob, f } = await raster(...a); made.set(key, { id: (await U.upload(blob, "text.png", "text_raster")).id, f }); } at.ras = made.get(key); }
    }
    const extras = views.filter(isAdd);
    const addPanel = () => `<p class="ds-sub mb-2">可複選；未勾選者不製作、不計價。</p><div class="vstack gap-2">${extras.map((v) => { const on = has(doc, v); return `<button type="button" class="ds-bk-opt ds-bk-multi ${on ? "on" : ""}" role="checkbox" aria-checked="${on}" data-act="addon:${esc(v.vid)}"><span>${esc(vname(v))}</span><span class="small">${plus(v.price)}</span></button>`; }).join("")}</div>`;
    const blockTabs = () => [...new Set([...(has(doc, views[view]) ? views[view].blocks : []).filter((b) => b.type !== "layer").map((b) => leadOf(cfg, b) || b), ...chosen(cfg, doc).flatMap((v) => v.blocks).filter((b) => b.type === "option")])].map((b) => {
        const x = isPick(b) && pickOf(cfg, b, doc), n = isPick(b) ? 0 : itemsIn(doc, b).length;
        return [b.id, b.name, x ? `${b.type === "color" ? `<span class="ds-acc-dot" style="background:${esc(x.hex)}"></span>` : ""}${esc(x.name)}` : b.type === "engrave" ? esc([doc.text[b.id]?.t, doc.text[b.id]?.t && craftOf(b, doc.text[b.id])?.name].filter(Boolean).join("・")) : n ? `已放 ${n} 項` : ""];
      });
    function panel(t) {
        const b = block(t);
        if (b.type === "color") return `<div class="row row-cols-2 g-2">${optsOf(cfg, b).map((c) => `<div class="col"><button type="button" class="ds-bk-opt ${doc.pick[b.id] === c.id ? "on" : ""}" data-pick="${esc(c.id)}" aria-pressed="${doc.pick[b.id] === c.id}"><span class="ds-acc-c"><span class="ds-acc-dot" style="background:${esc(c.hex)}"></span>${esc(c.name)}</span>${c.price ? `<span class="small">${plus(c.price)}</span>` : ""}</button></div>`).join("")}</div>`;
        if (b.type === "swap") return U.grid(optsOf(cfg, b).map((c) => U.cell(c.id, c.img ? `<img src="${esc(K.urlOf(c.img.id))}" alt="" style="max-width:100%;max-height:100%">` : "—", c.name, plus(c.price), doc.pick[b.id] === c.id)).join(""));
        if (b.type === "option") return `<div class="vstack gap-2">${optsOf(cfg, b).map((c) => `<button type="button" class="ds-bk-opt ${doc.pick[b.id] === c.id ? "on" : ""}" data-pick="${esc(c.id)}" aria-pressed="${doc.pick[b.id] === c.id}"><span>${esc(c.name)}</span><span class="small">${plus(c.price)}</span></button>`).join("")}</div>`;
        if (b.type === "engrave") {
          const v = doc.text[b.id] || {}, ways = craftsOf(b), way = craftOf(b, v), cs = way?.color === false ? [] : U.open(colorsOf(cfg, b));
          return `<label class="form-label" for="k-eng">${esc(b.name)}（最多 ${b.max} 字，${b.price ? `加 ${b.price} 元，` : ways.some((c) => c.price) ? "" : "不加價，"}${b.required ? "必填" : "可留空"}）</label><input class="form-control" id="k-eng" maxlength="${b.max}" value="${esc(v.t)}" placeholder="${esc(b.ph)}">
            ${ways.length > 1 ? `<div class="form-label mt-3">加工方式</div><div class="vstack gap-2">${ways.map((c) => `<button type="button" class="ds-bk-opt ${c.id === way.id ? "on" : ""}" data-act="ecraft:${c.id}" aria-pressed="${c.id === way.id}"><span>${c.name}<small class="d-block text-muted fw-normal">${c.desc}</small></span>${c.price ? `<span class="small">${plus(c.price)}</span>` : ""}</button>`).join("")}</div>` : way ? `<p class="form-text mb-0">加工方式：${way.name}${way.price ? `（${plus(way.price)}）` : ""}。${way.color ? "" : "此加工方式沒有顏色可選。"}</p>` : ""}
            ${b.fonts.length > 1 ? `<div class="form-label mt-3">字型</div>${fonts(b.fonts, v.font || b.fonts[0], "efont", v.t)}` : ""}${cs.length > 1 ? `<div class="form-label mt-3">顏色</div>${sws(cs, v.c || cs[0].id, "ecol")}` : ""}`;
        }
        // 圖文區、擺放配件：同一個面板裡加入內容、排圖層、調整選取的那一層
        const art = b.type === "art", items = itemsIn(doc, b), list = art ? [] : U.open(partsOf(cfg, b)), cs = [...new Set(list.map((x) => x.category))];
        if (!cs.includes(cat)) cat = cs[0];
        const ways = art ? [...(b.words ? [["text", "文字"]] : []), ...(b.stickers && boot.stickers?.length ? [["stk", "貼圖"]] : [])] : list.length ? [["parts", "配件"]] : [];
        const on = ways.some(([k]) => k === adding) ? adding : adding === null && !items.length && !(art && b.photo) ? ways[0]?.[0] : "";
        const box = on === "text" ? `<form class="k-word"><label class="form-label" for="k-word">輸入文字</label><div class="d-flex gap-2"><input class="form-control" id="k-word" maxlength="30" value="${esc(draft)}" placeholder="例如：生日快樂"><button class="btn btn-primary flex-shrink-0">加入文字</button></div></form>`
          : on === "stk" ? U.grid(boot.stickers.slice(0, 12).map((x) => U.cell(`stk:${x.id}`, `<img src="${esc(K.urlOf(x.fileId))}" alt="" style="max-width:100%;max-height:100%">`, x.name, "不加價", false)).join(""))
            : on === "parts" ? `${cs.length > 1 ? U.cats(cs, cat, "cat") : ""}${U.grid(list.filter((x) => x.category === cat).map((x) => U.cell(x.id, partIcon(x), x.name, plus(x.price), false)).join(""))}` : "";
        const note = art ? (b.price ? `使用此區加 ${b.price} 元。` : "") : `已放 ${items.length}／${b.snap?.length ? Math.min(b.max, b.snap.length) : b.max} 個${b.required ? "，至少須放 1 個" : ""}。`;
        const rows = items.reverse().map((i) => ({ id: i.id, hidden: i.hide, name: i.img && !i.stk ? "圖片" : itemInfo(cfg, i)?.name || "配件", edit: i.t !== undefined || (!!i.img && !i.stk), sub: [i.img && !i.stk ? `${Math.round(i.mm)} mm` : "", i.part || (i.img && !art) ? plus(itemInfo(cfg, i)?.price) : ""].filter(Boolean).join("・"), pic: i.img ? `<img src="${esc(K.urlOf(i.img))}" alt="">` : i.t !== undefined ? "字" : partIcon(find(cfg.lib.parts, i.part)) }));
        return `${note ? `<p class="ds-sub mb-2">${note}</p>` : ""}${U.addBar(ways, on, b.photo ? "k-bk-up" : "", busy)}${box ? `<div class="ds-add-box">${box}</div>` : ""}${window.DSLayers.html([{ key: b.id, items: rows }], sel, tune(b))}`;
      }
    const sh = window.DSShell({
      boot, doc, beforeCart: rasterAll,
      hint: all.some((b) => b.type === "art" || b.type === "place") ? "虛線為可設計的範圍。拖曳可移動；點選後，可由四角的按鈕調整大小、旋轉、複製與刪除，手機亦可用雙指縮放。" : "依序選擇各項，畫面將同步更新。",
      onReplace: () => (sel = null),
      acts: () => { const s = cur(), fix = block(s?.b)?.snap?.length; return has(doc, views[view]) && views[view].blocks.some((b) => b.type === "art" || b.type === "place") ? U.mini("rotL", "左轉", !s) + U.mini("rotR", "右轉", !s) + (fix ? "" : U.mini("dup", "複製", !s) + U.mini("front", "移到最上", !s)) + U.mini("del", "刪除", !s, true) : ""; },
      stage(el) { const on = has(doc, views[view]); hand.draw(el, svg(views[view], doc, { edit: on, attrs: `class="ds-k-svg" role="img" aria-label="設計畫面"${on ? "" : ' style="opacity:.45;pointer-events:none"'}` })); },
      under: () => { const s = cur(); if (!has(doc, views[view])) return `<div class="small text-muted text-center">尚未加購「${esc(vname(views[view]))}」。加購後即可設計。</div>`; return s ? `<div class="small text-muted text-center">已選取：${esc(itemInfo(cfg, s)?.name)}</div>` : ""; },
      acc: true,
      views: () => (views.length > 1 ? views.map((v, i) => ({ id: String(i), name: has(doc, v) ? vname(v) : `加購${vname(v)}`, part: v.vkind === "part", on: i === view })) : []),
      onView(i) { view = Number(i); sel = null; adding = null; if (!has(doc, views[view])) sh.setTab("@add"); sh.paint(); },
      // 只列這個視角用得到的；顏色跟著別的視角走的，列出被跟隨的那一塊。「選項」不屬於哪一面，每一面都列
      //「加購配件」每一面都列：看著配件時排第一，其他視角排最後
      tabs: () => { const l = blockTabs(), got = extras.filter((v) => has(doc, v)); if (extras.length) l[views[view].vkind === "part" ? "unshift" : "push"](["@add", "加購配件", got.length ? esc(got.map(vname).join("、")) : "未加購"]); return l; },
      panel: (t) => (t === "@add" ? addPanel() : panel(t)),
      onPick(id) {
        const b = block(sh.tab);
        if (isPick(b)) { doc.pick[b.id] = id; return sh.commit(); }
        adding = id.startsWith("stk:") ? "stk" : "parts"; // 連續加入時，挑選區保持展開
        if (id.startsWith("stk:")) { const x = find(boot.stickers, id.slice(4)); return add(b, { img: x.fileId, stk: x.name, w: x.width, h: x.height, mm: f1(Math.min(b.box.w, b.box.h) * 0.4) }); }
        add(b, { part: id });
      },
      onAct: (a) => onAct(a),
    });
    function onAct(a) {
      const s = cur(), b = block(sh.tab), v = a.slice(a.indexOf(":") + 1);
      if (a.startsWith("addon:")) {
        const x = extras.find((q) => q.vid === v), on = has(doc, x), rest = (doc.add || []).filter((q) => q !== v);
        doc.add = on ? rest : [...rest, v]; if (!doc.add.length) delete doc.add;
        sel = null; sh.commit(); sh.root.querySelector(`[data-act="${CSS.escape(a)}"]`)?.focus({ preventScroll: true });
        if (!on && views[view] !== x && x.blocks.some((q) => q.type !== "layer")) sh.status(`已加購「${vname(x)}」；切換至「${vname(x)}」即可設計。`);
        return;
      }
      if (a.startsWith("cat:")) { cat = v; return sh.side(); }
      if (a.startsWith("add:")) { adding = b && sh.root.querySelector(`[data-act="${a}"]`)?.getAttribute("aria-expanded") === "true" ? "" : v; return sh.side(); }
      if (a.startsWith("ecraft:")) { doc.text[b.id] = { ...(doc.text[b.id] || { t: "" }), m: v }; return sh.commit(); }
      if (a.startsWith("efont:") || a.startsWith("ecol:")) { doc.text[b.id] = { ...(doc.text[b.id] || { t: "" }), [a[1] === "f" ? "font" : "c"]: v }; return sh.commit(); }
      if (!s) return;
      if (a.startsWith("icol:")) s.c = find(cfg.lib.colors, v).hex;
      if (a.startsWith("ifont:")) s.font = v;
      if (a === "icut") return void U.openCut(s.img, (blob) => addImage(block(s.b), blob, s.id), sh.status);
      if (a === "fill" || a === "fit") {
        const { x, y, w, h } = block(s.b).box, r = s.w / s.h, big = Math.max(w / r, h) * Math.max(1, r), small = Math.min(w / r, h) * Math.max(1, r);
        Object.assign(s, { rot: 0, x: f1(x + w / 2), y: f1(y + h / 2), mm: f1(a === "fill" ? big : small) });
      }
      if (a === "rotL" || a === "rotR") { const r = (s.rot || 0) + (a === "rotL" ? -15 : 15); s.rot = r > 180 ? r - 360 : r < -180 ? r + 360 : r; }
      if (a === "del") { doc.items = doc.items.filter((i) => i !== s); sel = null; }
      if (a === "front") doc.items = [...doc.items.filter((i) => i !== s), s];
      if (a === "dup") { const { id, b: bid, x, y, ...rest } = s; add(block(bid), rest); const n = cur(); if (n !== s && block(bid).type === "art") { n.x = x + block(bid).box.w * 0.08; n.y = y + block(bid).box.h * 0.08; inside(n); } }
      sh.commit();
    }
    async function addImage(b, blob, id) {
      busy = true; sh.side();
      try {
        const j = await U.uploadImage(blob), old = doc.items.find((i) => i.id === id);
        await U.loadImg(U.fileUrl(j.id));
        busy = false; adding = "";
        if (old) { Object.assign(old, { img: j.id, w: j.width, h: j.height }); return sh.commit(); }
        // 圖文區的第一張照片先鋪滿範圍；配件則取中等大小
        const r = j.width / j.height, { w, h } = b.box, fill = r >= 1 ? Math.max(w, h * r) : Math.max(h, w / r);
        add(b, { img: j.id, w: j.width, h: j.height, mm: f1(b.type === "art" ? (itemsIn(doc, b).length ? fill * 0.5 : fill) : Math.min(w, h) * 0.45) });
        sh.side();
      } catch (e) { busy = false; sh.side(); sh.status(e.message || "上傳失敗，請稍後再試。"); }
    }
    sh.root.addEventListener("input", (e) => {
      const s = cur(), b = block(sh.tab), v = e.target.value;
      if (e.target.id === "k-word") draft = v;
      if (e.target.id === "k-eng") { doc.text[b.id] = { ...(doc.text[b.id] || {}), t: v }; return sh.stage(); }
      if (!s || e.target.id !== "k-it") return;
      s.t = v;
      inside(s); sh.stage();
    }, sh.sig);
    sh.root.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (e.target.id === "k-it" && !e.target.value.trim()) { doc.items = doc.items.filter((i) => i.id !== sel); sel = null; }
      if (["k-it", "k-eng"].includes(e.target.id)) return sh.commit();
      if (f && e.target.matches(".k-bk-up")) { e.target.value = ""; addImage(block(sh.tab), f); }
    }, sh.sig);
    sh.root.addEventListener("submit", (e) => {
      if (!e.target.matches(".k-word")) return;
      e.preventDefault();
      const t = draft.trim(), b = block(sh.tab);
      if (!t) return sh.status("請先輸入文字。");
      draft = ""; adding = "";
      add(b, { t, font: FN[0]?.id || "sans", c: "#292524", mm: f1(Math.min(b.box.h * 0.3, (b.box.w * 0.8) / textW(t))) });
    }, sh.sig);
    hand.bind(sh);
    U.bindLayers(sh, doc, (i) => i.b, (id) => { sel = id; if (id) adding = ""; }, (id) => (editing = editing === id ? null : id));
    sh.start();
  };
})();
