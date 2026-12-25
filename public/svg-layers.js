/* 分層 SVG：讀出圖層，並把指定的圖層畫成透明圖片（window.DSSvg）。
   只在店家的瀏覽器裡處理；SVG 原檔不上傳、不放進頁面，存的是轉好的圖片，所以檔案裡的程式碼不會被執行。
   支援 Illustrator、Inkscape、Figma、Affinity 等軟體的圖層命名方式。 */
window.DSSvg = (() => {
  "use strict";
  const BOX = new Set(["g", "svg", "switch", "a"]), SHAPE = new Set(["path", "rect", "circle", "ellipse", "polygon", "polyline", "line", "text", "image", "use"]);
  const MAX = 40, SIDE = 1600;
  const tag = (e) => e.localName;
  const hidden = (e) => e.getAttribute("display") === "none" || /(^|;)\s*display\s*:\s*none/i.test(e.getAttribute("style") || "");
  const has = (e) => SHAPE.has(tag(e)) || (BOX.has(tag(e)) && [...e.children].some(has));
  const kids = (e) => [...e.children].filter(has);
  const attr = (e, ns, name) => e.getAttributeNS(ns, name) || e.getAttribute(name.includes(":") ? name : "") || "";
  /** Illustrator 會把特殊字元寫成 _x5F_，同名時在後面加 _1_ */
  const decode = (id) => id.replace(/_x([0-9A-F]{2,5})_/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/_\d+_$/, "").replace(/[_\s]+/g, " ").trim();
  function nameOf(e, i) {
    const title = [...e.children].find((x) => tag(x) === "title")?.textContent;
    const s = attr(e, "http://www.inkscape.org/namespaces/inkscape", "label") || e.getAttribute("inkscape:label") || e.getAttribute("data-name") || attr(e, "http://www.serif.com/", "id") || e.getAttribute("serif:id") || title || decode(e.id || "");
    return !s.trim() || /^(path|g|group|rect|rectangle|layer|svg|polygon|circle|ellipse|use|text|vector|圖層|图层)[-_ ]?\d*$/i.test(s.trim()) ? `圖層 ${i + 1}` : s.trim().slice(0, 40);
  }
  /** 長度換成 mm；沒有實體單位就回傳 null */
  function mm(v) { const m = /^\s*([\d.]+)\s*(mm|cm|in|pt|pc)\s*$/i.exec(v || ""); return m ? Number(m[1]) * { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6 }[m[2].toLowerCase()] : null; }

  function parse(text) {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml"), root = doc.documentElement;
    if (doc.querySelector("parsererror") || tag(root) !== "svg") throw new Error("無法讀取此 SVG 檔，請由繪圖軟體重新匯出。");
    const notes = [];
    for (const e of root.querySelectorAll("script, foreignObject, iframe, audio, video")) e.remove();
    let outside = 0;
    for (const e of [root, ...root.querySelectorAll("*")]) for (const a of [...e.attributes]) {
      if (/^on/i.test(a.localName)) e.removeAttributeNode(a);
      else if (a.localName === "href" && !/^\s*(#|data:image\/(png|jpe?g|webp|gif);)/i.test(a.value)) { e.removeAttributeNode(a); if (tag(e) === "image") outside++; }
    }
    if (outside) notes.push(`有 ${outside} 張連結的圖片無法讀取，請於繪圖軟體改為「嵌入」後重新匯出。`);
    if (root.querySelector("text")) notes.push("檔案內有未轉外框的文字，字型可能與原稿不同；建議轉為外框後重新匯出。");
    const vb = (root.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number), px = (n) => parseFloat(root.getAttribute(n)) || 0;
    const box = vb.length === 4 && vb[2] > 0 && vb[3] > 0 ? vb : [0, 0, px("width"), px("height")];
    if (!(box[2] > 0 && box[3] > 0)) throw new Error("此 SVG 沒有畫布尺寸，請由繪圖軟體重新匯出。");
    root.setAttribute("viewBox", box.join(" "));
    // 只包了一層群組時往內找，直到看到並列的圖層
    let at = root, list = kids(root);
    while (list.length === 1 && BOX.has(tag(list[0])) && kids(list[0]).length) { at = list[0]; list = kids(at); }
    const off = list.filter(hidden).length;
    if (off) notes.push(`已略過 ${off} 個隱藏的圖層。`);
    list = list.filter((e) => !hidden(e));
    if (!list.length) throw new Error("此 SVG 沒有可用的內容。");
    if (list.length > MAX) throw new Error(`此檔案有 ${list.length} 個圖層，最多 ${MAX} 個。請於繪圖軟體將不需分開控制的部分群組後再匯出。`);
    const seen = new Map();
    const layers = list.map((e, i) => {
      e.setAttribute("data-dsl", i);
      const name = nameOf(e, i), n = (seen.get(name) || 0) + 1; seen.set(name, n);
      // 單獨一個圓或圓角矩形時，圖文區可沿用外形
      let one = e; while (BOX.has(tag(one)) && kids(one).length === 1) one = kids(one)[0];
      const shape = ["circle", "ellipse"].includes(tag(one)) ? "circle" : tag(one) === "rect" && (parseFloat(one.getAttribute("rx")) || parseFloat(one.getAttribute("ry"))) ? "rounded" : "rect";
      return { i, name, key: n > 1 ? `${name}#${n}` : name, shape };
    });
    const k = SIDE / Math.max(box[2], box[3]);
    return { root, layers, notes, w: Math.max(1, Math.round(box[2] * k)), h: Math.max(1, Math.round(box[3] * k)), widthMm: mm(root.getAttribute("width")) };
  }

  /** 把指定的圖層畫成透明圖片。crop：裁到有內容的範圍；回傳的 box 是佔整張的比例。沒有內容回傳 null */
  async function draw(s, ids, crop = true) {
    const root = s.root.cloneNode(true), want = new Set(ids);
    for (const e of root.querySelectorAll("[data-dsl]")) if (!want.has(Number(e.getAttribute("data-dsl")))) { e.setAttribute("display", "none"); e.style.setProperty("display", "none", "important"); }
    root.setAttribute("width", s.w); root.setAttribute("height", s.h); root.removeAttribute("style");
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
    try {
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("圖層轉換失敗，請由繪圖軟體重新匯出。")); i.src = url; });
      const c = Object.assign(document.createElement("canvas"), { width: s.w, height: s.h }), g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(im, 0, 0, s.w, s.h);
      const d = g.getImageData(0, 0, s.w, s.h).data;
      let x0 = s.w, y0 = s.h, x1 = -1, y1 = -1, lum = 0, sat = 0, n = 0;
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const p = (y * s.w + x) * 4;
        if (d[p + 3] < 10) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        lum += d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114; sat += Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]); n++;
      }
      if (!n && crop) return null;
      const r = crop ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : [0, 0, s.w, s.h];
      const o = Object.assign(document.createElement("canvas"), { width: r[2], height: r[3] });
      o.getContext("2d").drawImage(c, ...r, 0, 0, r[2], r[3]);
      return { canvas: o, box: { x: r[0] / s.w, y: r[1] / s.h, w: r[2] / s.w, h: r[3] / s.h }, lum: n ? lum / n : 255, sat: n ? sat / n : 0, fill: n / (r[2] * r[3]) };
    } finally { URL.revokeObjectURL(url); }
  }
  const blob = (c) => new Promise((ok) => c.toBlob(ok, "image/webp", 0.95));
  const thumb = (c, m = 112) => { const k = Math.min(1, m / Math.max(c.width, c.height)), o = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(c.width * k)), height: Math.max(1, Math.round(c.height * k)) }); o.getContext("2d").drawImage(c, 0, 0, o.width, o.height); return o.toDataURL("image/png"); };

  /** 依名稱與顏色猜用途；店家可以改 */
  function guess(name, pic) {
    if (/刻字|姓名|engrav/i.test(name)) return "engrave";
    if (/圖文|印刷|印製|照片|print|artwork|photo/i.test(name)) return "art";
    if (/線|描邊|陰影|反光|高光|車縫|背景|line|stroke|outline|shadow|highlight|background|^bg$/i.test(name)) return "layer";
    if (/變色|colou?r/i.test(name)) return "color";
    return pic.lum > 185 && pic.sat < 40 && pic.fill > 0.25 ? "color" : "layer";
  }
  return { parse, draw, blob, thumb, guess };
})();
