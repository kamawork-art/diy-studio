/* DIY 工作室：各種「做法」共用的畫法、算價、檢查與製作單（不碰畫面元件，伺服器之後也能用同一份）。
   做法：beads 串珠｜place 配件擺放｜recolor 選色選材質｜grid 格子圖案｜combo 材料組合。長度單位 mm、金額新台幣整數。 */
(() => {
  "use strict";
  /** 其他檔案（kinds-more.js）登記的圖形、底圖、組合圖與做法 */
  const EXT = { arts: {}, bases: {}, combos: {}, recolors: {}, modes: {} };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const f1 = (n) => Math.round(n * 10) / 10;
  const find = (list, id) => (list || []).find((x) => x.id === id);
  const FONT = "system-ui,'Noto Sans TC',sans-serif";
  /** 顏色調亮（正）調暗（負） */
  function shade(hex, k) {
    const n = parseInt((/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#cccccc").slice(1), 16);
    const t = k > 0 ? 255 : 0;
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (t - v) * Math.abs(k)));
    return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  }
  const dark = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 130; };
  const svgWrap = (w, h, body, attrs = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ${attrs}>${body}</svg>`;

  // ───────── 小圖形（中心在 0,0、半徑約 1，畫的時候再放大） ─────────
  const P = {
    heart: "M0 .9C-1.300 .1-1-.9-.45-.9-.15-.9 0-.65 0-.5 0-.65 .15-.9 .45-.9 1-.9 1.300 .1 0 .9Z",
    star: "M0-1 .29-.36 .98-.31 .45.14.62.81 0 .44-.62.81-.45.14-.98-.31-.29-.36Z",
    bone: "M-.6-.28C-.75-.75-1.200-.5-1-.12-1.250.2-.85.6-.6.28L.6.28C.85.6 1.250.2 1-.12 1.200-.5.75-.75.6-.28Z",
    drop: "M0-1C.5-.3.75 0 .75.35A.75.65 0 0 1-.75.35C-.75 0-.5-.3 0-1Z",
    leaf: "M0-1C.8-.5.8.5 0 1-.8.5-.8-.5 0-1Z",
    cloud: "M-.6.5A.4.4 0 0 1-.65-.28 .48.48 0 0 1 .2-.5 .42.42 0 0 1 .72.02 .28.28 0 0 1 .62.5Z",
    moon: "M.35-.95A1 1 0 1 0 .35.95 .8.8 0 0 1 .35-.95Z",
  };
  const circle = (x, y, r, fill, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
  const petals = (n, d, r, fill, st) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return circle(f1(d * Math.cos(a) * 10) / 10, f1(d * Math.sin(a) * 10) / 10, r, fill, st); }).join("");
  /** 立體感的配件；k＝形狀、c＝顏色。回傳以半徑 1 為準的圖 */
  function art(k, c, glyph) {
    const st = `stroke="${shade(c, -0.3)}" stroke-width=".06"`;
    const hi = `<ellipse cx="-.32" cy="-.42" rx=".26" ry=".15" fill="#fff" opacity=".6" transform="rotate(-30 -.32 -.42)"/>`;
    const eyes = (y = 0) => circle(-0.3, y, 0.09, "#292524") + circle(0.3, y, 0.09, "#292524");
    const nose = (y) => `<path d="M-.14 ${y}q.14.16.28 0" fill="none" stroke="#292524" stroke-width=".07" stroke-linecap="round"/>`;
    if (EXT.arts[k]) return EXT.arts[k](c, st, glyph);
    switch (k) {
      case "cube": return `<rect x="-.92" y="-.92" width="1.840" height="1.840" rx=".32" fill="${c}" ${st}/><rect x="-.7" y="-.76" width="1.400" height=".34" rx=".17" fill="#fff" opacity=".45"/>`;
      case "facet": return `<path d="M-.5-.95.5-.95.95-.35.95.35.5.95-.5.95-.95.35-.95-.35Z" fill="${c}" ${st}/><path d="M-.5-.95.5-.95.45-.35-.45-.35Z" fill="#fff" opacity=".5"/><path d="M-.45-.35.45-.35.45.4-.45.4Z" fill="#fff" opacity=".2"/><path d="M-.45.4.45.4.5.95-.5.95Z" fill="#000" opacity=".12"/>`;
      case "tile": return `<rect x="-1" y="-1" width="2" height="2" rx=".15" fill="${c}" ${st}/>`;
      case "heart": case "star": case "drop": case "leaf": case "cloud": case "moon": case "bone": return `<path d="${P[k]}" fill="${c}" ${st} stroke-linejoin="round"/>${k === "leaf" ? `<path d="M0-.8V.8" stroke="${shade(c, -0.3)}" stroke-width=".07"/>` : hi}`;
      case "flower": return petals(5, 0.56, 0.42, c, st) + circle(0, 0, 0.32, "#fbbf24", `stroke="#b45309" stroke-width=".05"`);
      case "daisy": return petals(9, 0.62, 0.27, c, st) + circle(0, 0, 0.36, "#fbbf24", `stroke="#b45309" stroke-width=".05"`);
      case "rose": return circle(0, 0, 0.95, c, st) + `<path d="M-.7.1C-.6-.7.6-.8.65 0 .6.6-.3.65-.4.1-.35-.35.3-.35.3.05.25.3-.1.25-.1.08" fill="none" stroke="${shade(c, -0.35)}" stroke-width=".1" stroke-linecap="round"/>`;
      case "tulip": return `<path d="M-.7-.6-.35-.25 0-.85.35-.25.7-.6C.95.4.5.85 0 .85S-.95.4-.7-.6Z" fill="${c}" ${st} stroke-linejoin="round"/>`;
      case "paw": return `<ellipse cx="0" cy=".38" rx=".58" ry=".48" fill="${c}" ${st}/>` + [[-0.7, -0.12], [-0.27, -0.55], [0.27, -0.55], [0.7, -0.12]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx=".22" ry=".29" fill="${c}" ${st}/>`).join("");
      case "bell": return `<path d="M-.8.5C-.65.2-.7-.75 0-.75S.65.2.8.5Z" fill="${c}" ${st}/><rect x="-.9" y=".45" width="1.800" height=".2" rx=".1" fill="${shade(c, -0.12)}"/>${circle(0, 0.78, 0.17, shade(c, -0.35))}${hi}`;
      case "tassel": return `<rect x="-.22" y="-1" width=".44" height=".4" rx=".12" fill="${shade(c, -0.25)}"/><path d="M-.3-.6H.3L.48 1H-.48Z" fill="${c}" ${st}/><path d="M-.15-.55-.24.95M0-.55V.95M.15-.55.24.95" stroke="${shade(c, -0.25)}" stroke-width=".05"/>`;
      case "tag": return `<path d="M-.7-.5Q-.7-.9 0-.9T.7-.5V.5Q.7.95 0 .95T-.7.5Z" fill="${c}" ${st}/>${hi}`;
      case "bear": return circle(-0.62, -0.62, 0.32, c, st) + circle(0.62, -0.62, 0.32, c, st) + `<ellipse cx="0" cy=".05" rx=".92" ry=".82" fill="${c}" ${st}/><ellipse cx="0" cy=".34" rx=".38" ry=".28" fill="#fff" opacity=".75"/>${eyes(-0.05)}${circle(0, 0.24, 0.1, "#292524")}${nose(0.38)}`;
      case "cat": return `<path d="M-.85-.95-.2-.6H.2L.85-.95.9.2Z" fill="${c}" ${st} stroke-linejoin="round"/><ellipse cx="0" cy=".12" rx=".92" ry=".74" fill="${c}" ${st}/>${eyes(0.02)}${nose(0.28)}<path d="M-.9.2-.55.22M-.9.4-.55.35M.9.2.55.22M.9.4.55.35" stroke="#292524" stroke-width=".04"/>`;
      case "bow": return `<path d="M0 0C-.4-.7-1.050-.65-1-.1-1.050.6-.4.65 0 0 .4.65 1.050.6 1-.1 1.050-.65.4-.7 0 0Z" fill="${c}" ${st}/><rect x="-.2" y="-.24" width=".4" height=".48" rx=".12" fill="${shade(c, -0.18)}"/>`;
      case "berry": return `<path d="M-.8-.35C-.8.35-.3.95 0 .95S.8.35.8-.35C.6-.75-.6-.75-.8-.35Z" fill="${c}" ${st}/><path d="M0-.6-.5-.85-.35-.5-.65-.35 0-.35.65-.35.35-.5.5-.85Z" fill="#4d7c0f"/>${[[-0.35, 0], [0.35, 0], [0, 0.2], [-0.2, 0.5], [0.22, 0.5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx=".05" ry=".08" fill="#fde68a"/>`).join("")}`;
      case "cherry": return `<path d="M-.4.3Q-.2-.6.35-.95.35-.2.45.35" fill="none" stroke="#4d7c0f" stroke-width=".09"/>${circle(-0.42, 0.45, 0.42, c, st)}${circle(0.45, 0.5, 0.42, c, st)}${circle(-0.55, 0.32, 0.1, "#fff", 'opacity=".7"')}${circle(0.32, 0.36, 0.1, "#fff", 'opacity=".7"')}`;
      case "donut": return circle(0, 0, 0.95, "#d6a15c", `stroke="#8a5a22" stroke-width=".06"`) + circle(0, 0, 0.8, c) + circle(0, 0, 0.3, "#f4efe6", `stroke="#8a5a22" stroke-width=".06"`) + [[-0.5, -0.2, 20], [0.1, -0.55, 70], [0.5, 0.05, 130], [0.2, 0.52, 10], [-0.4, 0.4, 100]].map(([x, y, r], i) => `<rect x="-.1" y="-.03" width=".2" height=".07" rx=".03" fill="${["#fff", "#facc15", "#38bdf8", "#fff", "#4ade80"][i]}" transform="translate(${x} ${y}) rotate(${r})"/>`).join("");
      case "rainbow": return ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6"].map((x, i) => `<path d="M${-0.9 + i * 0.17} .45A${0.9 - i * 0.17} ${0.9 - i * 0.17} 0 0 1 ${0.9 - i * 0.17} .45" fill="none" stroke="${x}" stroke-width=".18"/>`).join("") + `<g transform="translate(-.68 .5) scale(.4)"><path d="${P.cloud}" fill="#fff" stroke="#cbd5e1" stroke-width=".1"/></g><g transform="translate(.68 .5) scale(.4)"><path d="${P.cloud}" fill="#fff" stroke="#cbd5e1" stroke-width=".1"/></g>`;
      case "smile": return circle(0, 0, 0.95, c, st) + eyes(-0.18) + `<path d="M-.42.2Q0 .72.42.2" fill="none" stroke="#292524" stroke-width=".1" stroke-linecap="round"/>`;
      case "letter": return circle(0, 0, 0.95, c, st) + `<text x="0" y=".08" font-size="1.200" font-weight="800" text-anchor="middle" dominant-baseline="central" fill="${dark(c) ? "#fff" : "#292524"}" font-family="${FONT}">${esc(glyph)}</text>`;
      default: return circle(0, 0, 0.96, c, st) + hi + `<path d="M.75.35A.85.85 0 0 1-.35.77" fill="none" stroke="#fff" stroke-width=".07" opacity=".5" stroke-linecap="round"/>`;
    }
  }
  const put = (inner, x, y, r, rot = 0, more = "") => `<g ${more} transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) scale(${Math.round(r * 1000) / 1000})">${inner}</g>`;
  const icon = (shape, color, glyph) => `<svg viewBox="-1.150 -1.150 2.300 2.300" aria-hidden="true">${art(shape, color, glyph)}</svg>`;

  // ───────── 串珠 ─────────
  const LAYOUT = { ring: "手鍊", collar: "項圈", necklace: "項鍊", drop: "吊繩", earrings: "耳環", leash: "牽繩", glasses: "眼鏡鍊", handle: "提把" };
  const layoutOf = (cfg) => cfg.layout || "ring";
  const loopsOf = (cfg, doc) => Math.min(cfg.maxLoops || 1, Math.max(1, doc.loops || 1));
  const beadShape = (p) => p.shape || { letter: "cube", spacer: "cube", charm: "tile" }[p.kind] || "round";
  const strandsOf = (cfg, doc) => (layoutOf(cfg) === "earrings" ? [doc.slots, doc.same === false ? doc.slotsR || [] : doc.slots] : [doc.slots]);
  function beadLen(cfg, doc, slots, by) {
    const clasp = by(doc.claspId);
    return slots.reduce((s, x) => s + (by(x.beadId)?.lengthMm || 0), clasp ? clasp.lengthMm : 0);
  }
  const range = (cfg, doc) => { const m = (doc.wristMm || 0) * loopsOf(cfg, doc); return [Math.max(0, m + cfg.easeMinMm), m + cfg.easeMaxMm]; };
  /** 線的形狀：取樣成很多點，之後照距離找位置 */
  function curves(layout, loops) {
    const N = 240;
    const sample = (fn) => { const pts = []; let d = 0; for (let i = 0; i <= N; i++) { const [x, y] = fn(i / N); if (i) d += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y); pts.push({ x, y, d }); } return pts; };
    const bez = (a, b, c, d) => (t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]);
    if (layout === "necklace") return [sample(bez([112, 34], [40, 380], [360, 380], [288, 34]))];
    if (layout === "glasses") return [sample(bez([70, 92], [40, 400], [360, 400], [330, 92]))];
    if (layout === "handle") return [sample(bez([72, 316], [40, 10], [360, 10], [328, 316]))];
    if (layout === "leash") return [sample(bez([104, 116], [60, 420], [330, 20], [300, 292]))];
    if (layout === "drop") return [sample((t) => [200, 78 + t * 262])];
    if (layout === "earrings") return [sample((t) => [125, 92 + t * 240]), sample((t) => [275, 92 + t * 240])];
    const rx = layout === "collar" ? 172 : 146, ry = layout === "collar" ? 128 : 146, cy = layout === "collar" ? 178 : 172;
    // 從上方扣頭往左下繞，下半圈字母才會由左讀到右；多圈就往內繞
    return [sample((t) => { const a = -Math.PI / 2 - t * loops * Math.PI * 2, k = 1 - (loops > 1 ? t * loops * 0.17 : 0); return [200 + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)]; })];
  }
  function at(pts, d) {
    let i = 1;
    while (i < pts.length - 1 && pts[i].d < d) i++;
    const a = pts[i - 1], b = pts[i], t = b.d > a.d ? (d - a.d) / (b.d - a.d) : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
  }
  /** 每顆的位置（設計器拖曳也用這個） */
  function beadPlaces(cfg, doc, by) {
    const lay = layoutOf(cfg), loops = loopsOf(cfg, doc), [min, max] = range(cfg, doc);
    return curves(lay, loops).map((pts, s) => {
      const slots = strandsOf(cfg, doc)[s], used = slots.reduce((n, x) => n + (by(x.beadId)?.lengthMm || 6), 0);
      const L = pts[pts.length - 1].d, k = Math.min(L / Math.max(used, (min + max) / 2, 1), lay === "ring" || lay === "collar" ? 7 : 4.2);
      // 吊繩、耳環由上往下排；手鍊、項鍊由正下方往兩側排，吊飾才會在正中間
      let d = lay === "drop" || lay === "earrings" ? 6 : (L - used * k) / 2;
      return { pts, k, items: slots.map((x) => { const p = by(x.beadId), w = (p?.lengthMm || 6) * k, q = at(pts, d + w / 2); d += w; return { ...q, p, w }; }) };
    });
  }
  function beadsSvg(cfg, doc, by, o = {}) {
    const lay = layoutOf(cfg), cord = by(doc.cordId), clasp = by(doc.claspId), cc = cord?.color || "#b9ab95";
    const places = beadPlaces(cfg, doc, by);
    let back = "", front = "";
    places.forEach((s, si) => {
      // 吊繩、耳環的線只畫到最後一顆
      const last = lay === "drop" || lay === "earrings" ? s.items.at(-1) : null;
      const line = s.pts.filter((q, i) => i % 6 === 0 && (!last || q.y <= last.y)).map((p, i) => `${i ? "L" : "M"}${f1(p.x)} ${f1(p.y)}`).join("");
      back += `<path d="${line}" fill="none" stroke="${cc}" stroke-width="${lay === "collar" ? 5 : 2.5}" stroke-linejoin="round"/>`;
      s.items.forEach((b, i) => {
        const p = b.p, c = p?.color || "#c9b79c", on = o.sel && o.sel[0] === si && o.sel[1] === i;
        const side = lay === "drop" || lay === "earrings";
        const attr = `data-s="${si}" data-i="${i}" class="ds-bead" ${o.edit ? `tabindex="0" role="button" aria-label="第 ${i + 1} 顆 ${esc(p?.name || "")}"` : ""}`;
        let g;
        if (p?.hang) {
          const r = Math.min(34, Math.max(11, (p.hang * s.k) / 2));
          g = `<path d="M${f1(b.x)} ${f1(b.y)}v${f1(r * 0.35)}" stroke="#a8a29e" stroke-width="2.500"/>${circle(f1(b.x), f1(b.y), Math.max(2.5, b.w / 2), "none", 'stroke="#a8a29e" stroke-width="2"')}${put(art(p.shape, c), b.x, b.y + r * 1.25, r)}`;
          if (on) g += circle(f1(b.x), f1(b.y + r * 1.25), r + 5, "none", 'stroke="#2563eb" stroke-width="3" stroke-dasharray="5 4"');
        } else {
          const r = Math.max(3.5, b.w / 2), flat = p?.kind === "spacer";
          const inner = flat ? `<rect x="-1" y="${-f1(6.4 / (p.lengthMm || 4))}" width="2" height="${f1(12.8 / (p.lengthMm || 4))}" rx=".5" fill="${c}" stroke="${shade(c, -0.35)}" stroke-width=".12"/>` : art(beadShape(p || {}), c);
          g = put(inner, b.x, b.y, r, flat ? b.a : ["round", "tile", "cube"].includes(beadShape(p || {})) && p?.kind !== "letter" ? b.a : 0);
          if (p?.kind === "letter") g += `<text x="${f1(b.x)}" y="${f1(b.y)}" text-anchor="middle" dominant-baseline="central" font-size="${f1(r * 1.25)}" font-weight="800" fill="#1f2937" font-family="${FONT}">${esc(p.glyph || "")}</text>`;
          if (b.p?.kind === "charm" && doc.slots[i]?.charmLayers?.length) { const u = window.__fileUrl ? window.__fileUrl(doc.slots[i].charmLayers[0].assetId) : `/files/${doc.slots[i].charmLayers[0].assetId}`; g += `<image href="${esc(u)}" x="${f1(b.x - r)}" y="${f1(b.y - r)}" width="${f1(r * 2)}" height="${f1(r * 2)}"/>`; }
          if (on) g += circle(f1(b.x), f1(b.y), r + 4, "none", 'stroke="#2563eb" stroke-width="3"');
        }
        front += `<g ${attr}>${o.edit ? circle(f1(b.x), f1(b.y), Math.max(14, b.w / 2), "transparent") : ""}${g}</g>`;
      });
      // 扣頭
      const m = clasp?.color || "#c0c0c0", top = s.pts[0], st = `fill="none" stroke="${shade(m, -0.15)}" stroke-width="4"`;
      if (lay === "earrings") front += `<path d="M${top.x} ${top.y}V${top.y - 14}C${top.x} ${top.y - 52} ${top.x + 26} ${top.y - 52} ${top.x + 24} ${top.y - 14}" ${st} stroke-linecap="round"/>`;
      else if (lay === "drop") front += `<path d="M200 78V58" ${st}/><circle cx="200" cy="38" r="21" ${st}/>`;
      else if (["glasses", "handle", "leash"].includes(lay)) {
        const end = s.pts[s.pts.length - 1], hook = (x, y) => `<path d="M${x} ${y}v10" ${st}/><path d="M${x - 9} ${y + 12}q0-6 9-6t9 6v18q0 11-10 11-8 0-8-8" ${st} stroke-linecap="round"/>`;
        if (lay === "glasses") front += [top, end].map((q) => `<path d="M${q.x} ${q.y}V${q.y - 12}" stroke="${m}" stroke-width="5"/><ellipse cx="${q.x}" cy="${q.y - 28}" rx="9" ry="17" fill="none" stroke="${m}" stroke-width="5"/>`).join("") + `<g fill="none" stroke="#a8a29e" stroke-width="5"><rect x="112" y="24" width="76" height="52" rx="22"/><rect x="212" y="24" width="76" height="52" rx="22"/><path d="M188 44Q200 36 212 44M112 46 78 62M288 46 322 62"/></g>`;
        if (lay === "handle") front += hook(top.x, top.y) + hook(end.x, end.y);
        if (lay === "leash") front += `<path d="M${top.x} ${top.y}C40 60 60 16 104 16S168 60 ${top.x} ${top.y}Z" fill="none" stroke="${shade(cc, -0.1)}" stroke-width="12" stroke-linejoin="round"/>` + hook(end.x, end.y);
      }
      else if (lay === "necklace") front += `<path d="M112 34C150 8 250 8 288 34" fill="none" stroke="${cc}" stroke-width="2.500"/><rect x="188" y="8" width="24" height="12" rx="4" fill="${m}" stroke="${shade(m, -0.3)}"/>`;
      else if (clasp?.lengthMm) front += `<rect x="${top.x - 16}" y="${top.y - 9}" width="32" height="18" rx="5" fill="${m}" stroke="${shade(m, -0.3)}" stroke-width="1.500"/><path d="M${top.x} ${top.y - 9}v18" stroke="${shade(m, -0.3)}"/>`;
      if (lay === "earrings") back += `<text x="${top.x}" y="386" text-anchor="middle" font-size="15" fill="#78716c" font-family="${FONT}">${si ? "右耳" : "左耳"}</text>`;
    });
    const empty = o.edit && !doc.slots.length ? `<text x="200" y="${lay === "drop" || lay === "earrings" ? 372 : 205}" text-anchor="middle" fill="#78716c" font-size="16" font-family="${FONT}">${lay === "earrings" ? "" : "點選珠子即可加入"}</text>` : "";
    return svgWrap(400, 400, back + front + empty, o.attrs);
  }

  // ───────── 配件擺放 ─────────
  /** 擺上去的東西：一般配件，或買家自己打的字（i.g） */
  const imgPrice = (mm) => Math.round((40 + mm) / 10) * 10; // 自訂圖片：依大小計價（示意）
  const urlOf = (id) => (window.__fileUrl ? window.__fileUrl(id) : `/files/${id}`);
  const CUTS = { none: "原圖外形", circle: "圓形", rounded: "圓角方形", heart: "愛心" };
  /** 自訂圖片的畫法（半徑 1）：依外形裁切並加白邊 */
  function imgArt(i) {
    const a = i.w / i.h, cut = i.cut || "none", id = `cp-${i.id}`;
    if (cut === "none") { const w = a >= 1 ? 2 : 2 * a, h = a >= 1 ? 2 / a : 2; return `<image href="${esc(urlOf(i.img))}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"/>`; }
    const s = { circle: `<circle r=".93"/>`, rounded: `<rect x="-.93" y="-.93" width="1.860" height="1.860" rx=".25"/>`, heart: `<path d="${P.heart}" transform="translate(0 .02) scale(.92)"/>` }[cut];
    return `<defs><clipPath id="${id}">${s}</clipPath></defs><g fill="#fff" stroke="#fff" stroke-width=".14" stroke-linejoin="round">${s}</g><image href="${esc(urlOf(i.img))}" x="-1" y="-1" width="2" height="2" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`;
  }
  const itemPart = (cfg, i) => (i.img ? { name: `自訂圖片（${CUTS[i.cut || "none"]}，${i.mm} mm）`, mm: i.mm, price: imgPrice(i.mm), shape: "_img", color: "#ffffff", wall: !!cfg.horizon } : i.g ? { name: `字母「${i.g}」`, mm: cfg.text.mm, price: cfg.text.price, shape: "glyph", glyph: i.g, color: i.c || "#ffffff" } : find(cfg.parts, i.part));
  function baseArt(cfg, c, doc) {
    if (EXT.bases[cfg.base]) return EXT.bases[cfg.base](cfg, c, doc);
    const d = shade(c, -0.18), l = shade(c, 0.35);
    if (cfg.base === "phone") return `<rect x="6" y="4" width="76" height="156" rx="13" fill="${c}" stroke="${d}" stroke-width="1.200"/><path d="M12 22Q44 14 76 22M12 50Q44 40 76 52M12 80Q44 92 76 78M12 112Q44 102 76 114M12 140Q44 150 76 138" stroke="${l}" stroke-width="3.500" fill="none" stroke-linecap="round" opacity=".8"/><rect x="11" y="9" width="33" height="35" rx="8" fill="#292524"/>${circle(20, 18, 5.5, "#57534e") + circle(34, 27, 5.5, "#57534e") + circle(20, 35, 5.5, "#57534e")}`;
    if (cfg.base === "clog") return `<path d="M60 8C94 8 108 40 106 78 105 110 98 128 96 150 94 172 78 180 60 180S26 172 24 150C22 128 15 110 14 78 12 40 26 8 60 8Z" fill="${c}" stroke="${d}" stroke-width="1.500"/><path d="M26 118Q60 104 94 118L92 152Q60 168 28 152Z" fill="${shade(c, -0.3)}" opacity=".55"/><path d="M20 108Q60 92 100 108" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/>${cfg.snap.map((s) => circle(s.x, s.y, 4.2, shade(c, -0.42))).join("")}`;
    return `<path d="M62 34C62 4 118 4 118 34" fill="none" stroke="${d}" stroke-width="7"/><path d="M18 34H162L170 176Q170 184 162 184H18Q10 184 10 176Z" fill="${c}" stroke="${d}" stroke-width="1.500"/><path d="M20 42H160" stroke="${d}" stroke-dasharray="4 3"/>`;
  }
  /** 相框類：中間放買家的照片 */
  const photoZone = (cfg) => (cfg.zones || []).find((z) => z.name === "照片");
  const framePhoto = (cfg, doc) => { const z = photoZone(cfg); return z && doc.photo ? `<image href="${esc(urlOf(doc.photo.id))}" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" preserveAspectRatio="xMidYMid slice"/>` : ""; };
  const PHOTO_PRICE = 30;
  /** 疊放順序（由下到上）：有地面的場景預設「越靠下越前面、地毯墊底」；自己排過圖層（doc.manual）就照排的 */
  const drawOrder = (cfg, doc) => (cfg.horizon && !doc.manual ? [...doc.items].sort((a, b) => { const k = (i) => { const p = itemPart(cfg, i); return p?.flat ? -1 : p?.wall ? 0 : i.y + (p?.mm || 0) / 2; }; return k(a) - k(b); }) : doc.items);
  function placeSvg(cfg, doc, o = {}) {
    const c = find(cfg.colors, doc.color) || cfg.colors[0];
    const free = o.edit && cfg.snap ? cfg.snap.filter((s) => !doc.items.some((i) => i.x === s.x && i.y === s.y)).map((s) => circle(s.x, s.y, 5.5, "none", 'stroke="#2563eb" stroke-width=".8" stroke-dasharray="2 1.500"')).join("") : "";
    // 配件是立體的，加一點陰影；上傳的圖片是平的，不加
    const order = drawOrder(cfg, doc);
    const items = order.map((i) => {
      const p = itemPart(cfg, i);
      if (!p) return "";
      const r = p.mm / 2;
      if (i.img) return `<g data-id="${i.id}" class="ds-bead"><g><g transform="translate(${f1(i.x)} ${f1(i.y)}) rotate(${f1(i.rot || 0)}) scale(${i.flip ? -r : r} ${r})">${imgArt(i)}</g></g>${o.sel === i.id ? circle(i.x, i.y, r + 2, "none", 'stroke="#2563eb" stroke-width="1.200" stroke-dasharray="3 2"') : ""}</g>`;
      return `<g data-id="${i.id}" class="ds-bead"><g filter="url(#ds-sh)">${put(i.flip ? `<g transform="scale(-1 1)">${art(p.shape, i.c || p.color, p.glyph)}</g>` : art(p.shape, i.c || p.color, p.glyph), i.x, i.y, r, i.rot || 0)}</g>${o.sel === i.id ? circle(i.x, i.y, r + 2, "none", 'stroke="#2563eb" stroke-width="1.200" stroke-dasharray="3 2"') : ""}</g>`;
    }).join("");
    return svgWrap(cfg.w, cfg.h, `<defs><filter id="ds-sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx=".7" dy="1.100" stdDeviation=".7" flood-opacity=".35"/></filter></defs>` + baseArt(cfg, c.hex, doc) + framePhoto(cfg, doc) + free + items, o.attrs);
  }

  // ───────── 選色選材質 ─────────
  function matDefs(list) {
    return `<defs>${list.map((m) => {
      const a = m.hex, b = m.hex2 || shade(a, 0.5);
      const body = { check: `<rect width="16" height="16" fill="${a}"/><path d="M0 0H8V16H0Z" fill="${b}" opacity=".5"/><path d="M0 0H16V8H0Z" fill="${b}" opacity=".5"/>`, stripe: `<rect width="16" height="16" fill="${a}"/><rect width="8" height="16" fill="${b}"/>`, dot: `<rect width="16" height="16" fill="${a}"/>${circle(4, 4, 2.6, b)}${circle(12, 12, 2.6, b)}`, floral: `<rect width="24" height="24" fill="${a}"/><g transform="translate(7 7) scale(5)">${petals(5, 0.6, 0.42, b, "")}${circle(0, 0, 0.35, "#fbbf24")}</g><g transform="translate(18 18) scale(3.500)">${petals(5, 0.6, 0.42, b, "")}${circle(0, 0, 0.35, "#fbbf24")}</g>`, leather: `<rect width="16" height="16" fill="${a}"/>${circle(3, 4, 0.9, shade(a, -0.12))}${circle(11, 2, 0.7, shade(a, 0.12))}${circle(8, 9, 0.9, shade(a, -0.12))}${circle(14, 12, 0.8, shade(a, 0.1))}${circle(3, 13, 0.7, shade(a, 0.1))}`, canvas: `<rect width="8" height="8" fill="${a}"/><path d="M0 2H8M0 6H8" stroke="${shade(a, -0.1)}" stroke-width=".8"/><path d="M2 0V8M6 0V8" stroke="${shade(a, 0.15)}" stroke-width=".8"/>` }[m.tex] || `<rect width="16" height="16" fill="${a}"/>`;
      const n = m.tex === "floral" ? 24 : m.tex === "canvas" ? 8 : 16;
      return `<pattern id="mt-${m.id}" width="${n}" height="${n}" patternUnits="userSpaceOnUse">${body}</pattern>`;
    }).join("")}</defs>`;
  }
  function recolorSvg(cfg, doc, o = {}) {
    const used = new Map();
    const F = (id) => { const part = find(cfg.areas, id), m = find(cfg.materials, doc.parts[id]) || find(cfg.materials, part?.def) || cfg.materials[0]; used.set(m.id, m); return m; };
    const E = (id, d, more = "") => { const m = F(id), on = o.sel === id; return `<path data-area="${id}" class="${o.edit ? "ds-bead" : ""}" d="${d}" fill="url(#mt-${m.id})" stroke="${on ? "#2563eb" : shade(m.hex, -0.35)}" stroke-width="${on ? 4 : 1.6}" stroke-linejoin="round" ${more}/>`; };
    const L = (id, d, w) => { const m = F(id), on = o.sel === id; return `${on ? `<path d="${d}" fill="none" stroke="#2563eb" stroke-width="${w + 6}" stroke-linecap="round"/>` : ""}<path data-area="${id}" class="${o.edit ? "ds-bead" : ""}" d="${d}" fill="none" stroke="${shade(m.hex, -0.3)}" stroke-width="${w + 2}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${m.hex}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`; };
    let b = "";
    if (EXT.recolors[cfg.art]) b = EXT.recolors[cfg.art]({ F, E, L, doc, sel: o.sel, edit: o.edit });
    else if (cfg.art === "bag") {
      const st = F("stitch").hex;
      b = L("strap", "M92 150C60-20 340-20 308 150", 13) + E("body", "M70 145H330L344 330Q345 350 325 350H75Q55 350 56 330Z") + E("flap", "M64 138Q64 126 76 126H324Q336 126 336 138L328 226Q200 282 72 226Z") + `<path d="M74 146 82 219Q200 268 318 219L326 146" fill="none" stroke="${st}" stroke-width="2.500" stroke-dasharray="7 5" pointer-events="none"/><path d="M70 330Q70 340 80 340H320Q330 340 330 330" fill="none" stroke="${st}" stroke-width="2.500" stroke-dasharray="7 5" pointer-events="none"/>` + E("buckle", "M182 236H218V272Q200 284 182 272Z") + (doc.text ? `<text x="200" y="196" text-anchor="middle" font-size="34" font-weight="700" letter-spacing="4" font-family="Georgia,serif" fill="${shade(F("flap").hex, dark(F("flap").hex) ? 0.55 : -0.5)}" pointer-events="none">${esc(doc.text)}</text>` : "");
    } else if (cfg.art === "shoe") {
      b = E("body", "M60 120Q92 140 128 118L186 176Q240 214 300 224 344 232 350 268H54Q46 190 60 120Z") + E("toe", "M282 222Q346 226 350 268H262Q258 240 282 222Z") + E("tongue", "M122 110 158 92 206 172 186 178Z") + E("side", "M66 196Q120 236 214 216L222 244Q120 266 58 234Z") + E("sole", "M44 262H356Q362 296 340 300H64Q40 298 44 262Z") + `<path d="M52 282H350" stroke="${shade(F("sole").hex, -0.25)}" stroke-width="2" pointer-events="none"/>` + L("lace", "M146 132 176 116M160 148 190 134M174 164 204 152M190 180 218 170", 7);
    } else {
      b = E("sleeve", "M122 84 60 128 32 262 84 274 122 176ZM278 84 340 128 368 262 316 274 278 176Z") + E("body", "M122 84Q200 116 278 84L284 322H116Z") + E("rib", "M30 262 86 274 82 300 26 288ZM370 262 314 274 318 300 374 288ZM116 318H284V346H116ZM122 84Q200 118 278 84L262 60Q200 90 138 60Z") + E("pocket", "M136 236H180V286H136ZM220 236H264V286H220Z") + `<path d="M200 104V320" stroke="${shade(F("body").hex, -0.4)}" stroke-width="2" pointer-events="none"/>` + [130, 172, 214, 256, 298].map((y) => { const m = F("button"); return `<circle data-area="button" class="ds-bead" cx="200" cy="${y}" r="8" fill="${m.hex}" stroke="${o.sel === "button" ? "#2563eb" : shade(m.hex, -0.35)}" stroke-width="${o.sel === "button" ? 4 : 1.6}"/>`; }).join("") + (doc.text ? `<text x="158" y="160" text-anchor="middle" font-size="26" font-weight="800" fill="${dark(F("body").hex) ? "#fff" : "#292524"}" font-family="Georgia,serif" pointer-events="none">${esc(doc.text)}</text>` : "");
    }
    return svgWrap(400, 380, matDefs([...used.values()]) + b, o.attrs);
  }

  // ───────── 格子圖案 ─────────
  const gridNew = (n) => Array(n * n).fill(-1);
  function gridCell(style, x, y, s, c) {
    if (style === "bead") return `<circle cx="${f1(x + s / 2)}" cy="${f1(y + s / 2)}" r="${f1(s * 0.34)}" fill="none" stroke="${c}" stroke-width="${f1(s * 0.28)}"/>`;
    if (style === "stitch") return `<path d="M${f1(x + s * 0.18)} ${f1(y + s * 0.18)}l${f1(s * 0.64)} ${f1(s * 0.64)}m0-${f1(s * 0.64)}l-${f1(s * 0.64)} ${f1(s * 0.64)}" stroke="${c}" stroke-width="${f1(s * 0.3)}" stroke-linecap="round"/>`;
    return `<path d="M${f1(x)} ${f1(y)}h${f1(s)}v${f1(s)}h-${f1(s)}Z" fill="${c}"/><path d="M${f1(x)} ${f1(y)}h${f1(s)}l-${f1(s * 0.28)} ${f1(s * 0.28)}h-${f1(s * 0.44)}Z" fill="#fff" opacity=".45"/><path d="M${f1(x)} ${f1(y + s)}h${f1(s)}l-${f1(s * 0.28)}-${f1(s * 0.28)}h-${f1(s * 0.44)}Z" fill="#000" opacity=".22"/>`;
  }
  function gridSvg(cfg, doc, o = {}) {
    const n = doc.size, s = 384 / n;
    let lines = "";
    for (let i = 0; i <= n; i++) lines += `M${f1(8 + i * s)} 8V392M8 ${f1(8 + i * s)}H392`;
    return svgWrap(400, 400, `<rect x="3" y="3" width="394" height="394" rx="8" fill="${cfg.style === "stitch" ? "#fbf7ef" : "#ffffff"}" stroke="#d6cdbd" stroke-width="2"/><path d="${lines}" stroke="#e7dfd1" stroke-width=".8"/>${doc.cells.map((v, i) => (v < 0 || !cfg.palette[v] ? "" : gridCell(cfg.style, 8 + (i % n) * s, 8 + Math.floor(i / n) * s, s, cfg.palette[v].hex))).join("")}`, o.attrs);
  }
  /** 照片轉格子圖：縮到格子大小，再挑最接近的顏色（人眼感受加權） */
  function quantize(data, palette, used = palette.map((_, i) => i)) {
    const pal = used.map((i) => [i, ...[1, 3, 5].map((k) => parseInt(palette[i].hex.slice(k, k + 2), 16))]);
    const out = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 100) { out.push(-1); continue; }
      let best = 0, bd = Infinity;
      for (const [id, r, g, b] of pal) { const m = (data[i] + r) / 2, dr = data[i] - r, dg = data[i + 1] - g, db = data[i + 2] - b, d = (2 + m / 256) * dr * dr + 4 * dg * dg + (2 + (255 - m) / 256) * db * db; if (d < bd) { bd = d; best = id; } }
      out.push(best);
    }
    return out;
  }

  // ───────── 材料組合 ─────────
  const picks = (cfg, doc, id) => { const st = find(cfg.steps, id); return (doc.pick[id] || []).map((x) => find(st.options, x)).filter(Boolean); };
  function comboSvg(cfg, doc, o = {}) {
    const one = (id) => picks(cfg, doc, id)[0], many = (id) => picks(cfg, doc, id);
    const T = (x, y, s, t, c = "#44403c") => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${s}" font-weight="700" fill="${c}" font-family="${FONT}">${esc(t)}</text>`;
    let b = "";
    if (EXT.combos[cfg.art]) b = EXT.combos[cfg.art]({ one, many, doc, T });
    else if (cfg.art === "candle") {
      const v = one("cup"), wax = one("wax")?.hex || "#fdf6e3", vc = v?.hex || "#dbeafe", glass = !v || v.shape === "glass";
      const deco = many("deco"), spots = [[150, 150], [250, 152], [200, 164], [176, 138], [226, 138]];
      b = `<ellipse cx="200" cy="348" rx="120" ry="14" fill="#000" opacity=".08"/>`;
      b += v?.shape === "tin" ? `<path d="M92 150V318Q92 340 200 340T308 318V150Z" fill="${vc}" stroke="${shade(vc, -0.3)}" stroke-width="2"/>` : v?.shape === "pot" ? `<path d="M92 150C70 220 96 340 130 342H270C304 340 330 220 308 150Z" fill="${vc}" stroke="${shade(vc, -0.3)}" stroke-width="2"/>` : `<path d="M100 170 108 326Q110 340 200 340T292 326L300 170Z" fill="${wax}"/><path d="M92 110 106 328Q108 344 200 344T294 328L308 110Z" fill="${vc}" opacity=".28" stroke="${shade(vc, -0.35)}" stroke-width="2.500"/><path d="M112 130 122 312" stroke="#fff" stroke-width="7" opacity=".6" stroke-linecap="round"/>`;
      b += `<ellipse cx="200" cy="150" rx="${glass ? 102 : 104}" ry="26" fill="${wax}" stroke="${shade(wax, -0.18)}" stroke-width="2"/><path d="M200 150V112" stroke="${one("wick")?.hex || "#44403c"}" stroke-width="${one("wick")?.shape === "wood" ? 13 : 4}" stroke-linecap="round"/><g transform="translate(200 90) scale(20 26)"><path d="${P.drop}" fill="#fbbf24"/><path d="${P.drop}" fill="#fff7ed" transform="translate(0 .2) scale(.5)"/></g>`;
      deco.forEach((x, i) => { const [px, py] = spots[i % spots.length]; b += put(art(x.shape, x.hex), px, py, 17, i * 24 - 20); });
      const sc = many("scent").map((x) => x.name).join("＋");
      b += `<rect x="134" y="216" width="132" height="84" rx="6" fill="#fffdf8" stroke="#d6cdbd"/>${T(200, doc.text ? 250 : 264, doc.text && doc.text.length > 6 ? 15 : 20, doc.text || "香氛蠟燭")}${sc ? `<text x="200" y="280" text-anchor="middle" font-size="12" fill="#78716c" font-family="${FONT}">${esc(sc)}</text>` : ""}`;
    } else if (cfg.art === "bouquet") {
      const paper = one("paper")?.hex || "#f5e9d6", rib = one("ribbon")?.hex || "#b45309";
      const main = many("main"), fill = many("filler");
      b = `<path d="M70 150 200 372 330 150Q270 108 200 116 130 108 70 150Z" fill="${shade(paper, -0.14)}"/>`;
      fill.forEach((x, i) => { const n = 5; for (let j = 0; j < n; j++) { const a = Math.PI * (1.08 + (0.84 * (j + (i + 0.5) / fill.length)) / n), r = 128 + (i % 2) * 14, px = 200 + r * Math.cos(a), py = 196 + r * Math.sin(a) * 0.98; b += `<path d="M200 250L${f1(px)} ${f1(py)}" stroke="#65a30d" stroke-width="2"/>${put(art(x.shape, x.hex), px, py, x.shape === "leaf" ? 24 : 12, (a * 180) / Math.PI + 90)}`; } });
      const pos = [[200, 128], [146, 146], [254, 146], [172, 96], [228, 96], [112, 118], [288, 118], [200, 176], [150, 190], [250, 190], [200, 66], [140, 74]];
      main.map((x, i) => [x, pos[i % pos.length]]).sort((p, q) => p[1][1] - q[1][1]).forEach(([x, [px, py]]) => (b += put(art(x.shape, x.hex), px, py, 29)));
      b += `<path d="M58 162Q130 206 200 214 270 206 342 162L212 376H188Z" fill="${paper}" stroke="${shade(paper, -0.25)}" stroke-width="2" stroke-linejoin="round"/><path d="M200 214 188 376M130 196 192 376M270 196 208 376" stroke="${shade(paper, -0.18)}" stroke-width="1.500"/>${put(art("bow", rib), 200, 300, 36)}`;
      if (doc.text) b += `<g transform="rotate(-7 292 292)"><rect x="236" y="262" width="118" height="60" rx="5" fill="#fffdf8" stroke="#d6cdbd"/>${T(295, 298, doc.text.length > 7 ? 11 : 15, doc.text)}</g>`;
    } else {
      const box = one("box")?.hex || "#b45309", pad = one("pad")?.hex || "#f5e9d6", rib = one("ribbon")?.hex;
      b = `<rect x="44" y="92" width="312" height="252" rx="12" fill="${box}" stroke="${shade(box, -0.3)}" stroke-width="2.500"/><rect x="60" y="108" width="280" height="220" rx="6" fill="${pad}"/>${Array.from({ length: 26 }, (_, i) => `<path d="M${70 + ((i * 53) % 250)} ${118 + ((i * 37) % 196)}q12-10 22 2" fill="none" stroke="${shade(pad, i % 2 ? -0.16 : 0.5)}" stroke-width="3"/>`).join("")}`;
      const items = many("items"), pos = [[130, 168], [270, 168], [130, 270], [270, 270], [200, 218], [200, 150]];
      items.forEach((x, i) => { const [px, py] = pos[i % pos.length]; const c = x.hex; b += { jar: `<g transform="translate(${px} ${py})"><rect x="-30" y="-30" width="60" height="66" rx="8" fill="${c}" stroke="${shade(c, -0.3)}" stroke-width="2"/><rect x="-32" y="-42" width="64" height="15" rx="4" fill="#a8896a"/><rect x="-22" y="-10" width="44" height="26" rx="3" fill="#fffdf8"/></g>`, bar: `<g transform="translate(${px} ${py}) rotate(-8)"><rect x="-44" y="-24" width="88" height="48" rx="9" fill="${c}" stroke="${shade(c, -0.3)}" stroke-width="2"/><rect x="-16" y="-24" width="32" height="48" fill="#fffdf8" opacity=".85"/></g>`, bag: `<g transform="translate(${px} ${py})"><path d="M-30-30H30L36 40H-36Z" fill="${c}" stroke="${shade(c, -0.3)}" stroke-width="2"/><path d="M-30-30-26-42H26L30-30Z" fill="${shade(c, -0.15)}"/>${circle(0, 6, 15, "#fffdf8")}</g>`, card: `<g transform="translate(${px} ${py}) rotate(6)"><rect x="-42" y="-28" width="84" height="56" rx="4" fill="${c}" stroke="${shade(c, -0.3)}" stroke-width="2"/><path d="M-42-28 0 6 42-28" fill="none" stroke="${shade(c, -0.3)}" stroke-width="2"/></g>` }[x.shape] || put(art(x.shape, c), px, py, 36); });
      if (rib) b += put(art("bow", rib), 200, 92, 46);
      if (doc.text) b += `<rect x="110" y="318" width="180" height="44" rx="6" fill="#fffdf8" stroke="#d6cdbd"/>${T(200, 346, doc.text.length > 9 ? 13 : 17, doc.text)}`;
    }
    return svgWrap(400, 390, b, o.attrs);
  }

  // ───────── 對外：畫圖、算價、製作單 ─────────
  const byOf = (parts) => { const m = new Map((parts || []).map((p) => [p.id, p])); return (id) => m.get(id); };
  /** 隱藏的圖層不畫、不計價、不製作 */
  const shown = (doc) => (doc?.items?.some((i) => i.hide) ? { ...doc, items: doc.items.filter((i) => !i.hide) } : doc);
  function svg(p, doc, parts, o) {
    doc = shown(doc);
    if (EXT.modes[p.mode]) return EXT.modes[p.mode].svg(p.cfg, doc, o || {});
    if (p.mode === "beads") return beadsSvg(p.cfg, doc, byOf(parts), o);
    return { place: placeSvg, recolor: recolorSvg, grid: gridSvg, combo: comboSvg }[p.mode](p.cfg, doc, o);
  }
  function empty(p) {
    const c = p.cfg;
    if (EXT.modes[p.mode]) return EXT.modes[p.mode].empty(c);
    if (p.mode === "beads") return { mode: "beads", cordId: "", claspId: "", wristMm: c.defaultMm || 160, slots: [], ...(layoutOf(c) === "earrings" ? { same: true, slotsR: [] } : {}), ...(c.maxLoops > 1 ? { loops: 1 } : {}) };
    if (p.mode === "place") return { mode: "place", color: c.colors[0].id, ...(c.floors ? { floor: c.floors[0].id } : {}), items: [] };
    if (p.mode === "recolor") return { mode: "recolor", parts: Object.fromEntries(c.areas.map((a) => [a.id, a.def])), text: "" };
    if (p.mode === "grid") return { mode: "grid", size: c.sizes[0].n, cells: gridNew(c.sizes[0].n) };
    return { mode: "combo", pick: Object.fromEntries(c.steps.map((s) => [s.id, []])), text: "" };
  }
  function price(p, doc, parts) {
    doc = shown(doc);
    if (EXT.modes[p.mode]) return { beads: null, ...EXT.modes[p.mode].price(p.cfg, doc, p.price) };
    const c = p.cfg, issues = [], err = (message, code) => issues.push({ level: "error", message, code });
    let unit = p.price, beads = null;
    const cm = (n) => `${(n / 10).toFixed(1)} 公分`;
    if (p.mode === "beads") {
      const by = byOf(parts), ear = layoutOf(c) === "earrings";
      const cord = by(doc.cordId), clasp = by(doc.claspId);
      unit += (cord?.price || 0) + (clasp?.price || 0);
      const [min, max] = range(c, doc);
      const names = ear ? ["左耳", "右耳"] : [""];
      strandsOf(c, doc).forEach((slots, i) => {
        slots.forEach((s) => (unit += by(s.beadId)?.price || 0));
        const len = beadLen(c, doc, slots, by), who = names[i] ? `${names[i]}：` : "";
        if (!i) beads = { lengthMm: f1(len), targetMinMm: min, targetMaxMm: max };
        if (ear && i && doc.same !== false) return;
        if (!slots.length) err(`${who}尚未加入任何珠子。`, "empty");
        else if (len < min) err(`${who}長度尚差約 ${cm(min - len)}，請再加入珠子。`);
        else if (len > max) err(`${who}長度超出約 ${cm(len - max)}，請移除部分珠子。`);
        if (slots.length > c.maxSlots) err(`${who}最多 ${c.maxSlots} 顆珠子。`);
      });
    } else if (p.mode === "place") {
      unit += find(c.colors, doc.color)?.price || 0;
      unit += (find(c.floors, doc.floor)?.price || 0) + (doc.photo ? PHOTO_PRICE : 0);
      for (const i of doc.items) unit += itemPart(c, i)?.price || 0;
      if (!doc.items.length) err("尚未放上任何配件。", "empty");
      if (doc.items.length > c.max) err(`最多放置 ${c.max} 個配件。`);
      const a = c.area;
      if (!c.snap) for (const i of doc.items) {
        const q = itemPart(c, i), r = (q?.mm || 0) / 2;
        // 有牆面與地板的場景，位置由設計器限制在合理範圍
        if (!c.horizon && (i.x - r < a.x - 2 || i.y - r < a.y - 2 || i.x + r > a.x + a.w + 2 || i.y + r > a.y + a.h + 2)) err(`「${q?.name}」超出可放置範圍，請往內移。`);
        for (const z of c.zones || []) if (i.x + r > z.x + 1 && i.x - r < z.x + z.w - 1 && i.y + r > z.y + 1 && i.y - r < z.y + z.h - 1) err(`「${q?.name}」遮住${z.name}，請移開。`);
      }
    } else if (p.mode === "recolor") {
      for (const a of c.areas) unit += find(c.materials, doc.parts[a.id])?.price || 0;
      if (doc.text) unit += c.textPrice || 0;
    } else if (p.mode === "grid") {
      unit += find(c.sizes.map((s) => ({ ...s, id: s.n })), doc.size)?.price || 0;
      const n = doc.cells.filter((v) => v >= 0).length;
      if (!n) err("尚未畫上任何圖案。", "empty");
      else if (n < 12) err("圖案過小，請至少填滿 12 格。");
    } else {
      for (const s of c.steps) {
        const got = picks(c, doc, s.id);
        got.forEach((x) => (unit += x.price || 0));
        if (got.length < (s.min || 0)) err(`「${s.name}」${s.min > 1 ? `請至少選擇 ${s.min} 項` : "尚未選擇"}。`, got.length ? "" : "empty");
      }
    }
    return { price: unit, issues, beads };
  }
  /** 給廠商的製作單：備料清單＋說明 */
  function sheet(p, doc, parts) {
    doc = shown(doc);
    if (EXT.modes[p.mode]) return EXT.modes[p.mode].sheet(p.cfg, doc);
    const c = p.cfg, rows = [], notes = [];
    const count = (list) => { const m = new Map(); list.filter(Boolean).forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return m; };
    if (p.mode === "beads") {
      const by = byOf(parts), ear = layoutOf(c) === "earrings";
      strandsOf(c, doc).forEach((s, i) => notes.push(`${ear ? (i ? "右耳" : "左耳") : "順序"}：${s.map((x) => by(x.beadId)?.name).join(" → ")}`));
      notes.unshift(`${c.measure || "手圍"} ${doc.wristMm / 10} 公分${loopsOf(c, doc) > 1 ? `，${loopsOf(c, doc)} 圈` : ""}；線材 ${by(doc.cordId)?.name || "—"}；扣頭 ${by(doc.claspId)?.name || "—"}`);
      count(strandsOf(c, doc).flat().map((x) => by(x.beadId))).forEach((n, x) => rows.push([x.name, x.color, n]));
    } else if (p.mode === "place") {
      notes.push(`${c.colorLabel || "底色"}：${find(c.colors, doc.color)?.name}${c.floors ? `；地板：${find(c.floors, doc.floor)?.name}` : ""}`);
      doc.items.forEach((i, n) => notes.push(`${n + 1}. ${itemPart(c, i)?.name}：距左 ${f1(i.x)} mm、距上 ${f1(i.y)} mm、旋轉 ${Math.round(i.rot || 0)}°`));
      count(doc.items.filter((i) => !i.g && !i.img).map((i) => find(c.parts, i.part))).forEach((n, x) => rows.push([x.name, x.color, n]));
      doc.items.filter((i) => i.img).forEach((i) => rows.push([itemPart(c, i).name, "#ffffff", 1]));
      if (doc.photo) rows.push(["代印相框照片", "#ffffff", 1]);
      const gl = new Map(); doc.items.filter((i) => i.g).forEach((i) => gl.set(`${i.g}|${i.c}`, (gl.get(`${i.g}|${i.c}`) || 0) + 1)); gl.forEach((n, k) => rows.push([`字母「${k.split("|")[0]}」`, k.split("|")[1], n]));
    } else if (p.mode === "recolor") {
      c.areas.forEach((a) => { const m = find(c.materials, doc.parts[a.id]); rows.push([`${a.name}：${m?.name}`, m?.hex, 1]); });
      if (doc.text) notes.push(`${c.textLabel || "刻字"}：${doc.text}`);
    } else if (p.mode === "grid") {
      notes.push(`${doc.size} × ${doc.size} 格，圖樣如左。`);
      count(doc.cells.filter((v) => v >= 0).map((v) => c.palette[v])).forEach((n, x) => rows.push([`${x.name}`, x.hex, n]));
      rows.sort((a, b) => b[2] - a[2]);
    } else {
      c.steps.forEach((s) => count(picks(c, doc, s.id)).forEach((n, x) => rows.push([`${s.name}：${x.name}`, x.hex, n])));
      if (doc.text) notes.push(`${c.textLabel || "文字"}：${doc.text}`);
    }
    return { rows, notes };
  }
  window.DSKinds = { EXT, drawOrder, shown, imgArt, urlOf, P, circle, petals, put, svgWrap, itemPart, imgPrice, CUTS, photoZone, PHOTO_PRICE, dark, f1, esc, shade, icon, art, svg, empty, price, sheet, beadPlaces: (cfg, doc, parts) => beadPlaces(cfg, doc, byOf(parts)), strandsOf, beadRange: range, beadShape, layoutOf, quantize, gridNew, find, LAYOUT, dataUrl: (s) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}` };
})();
