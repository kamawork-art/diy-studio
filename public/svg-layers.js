/* 分層圖檔：讀出 SVG、AI（Illustrator）、PDF 的圖層，並把指定的圖層畫成透明圖片（window.DSSvg）。
   只有一層的線稿，沿著線條自動切出每個封閉的部位（split）。
   只在店家的瀏覽器裡處理；原檔不上傳、不放進頁面，存的是轉好的圖片，所以檔案裡的程式碼不會被執行。
   來源物件 s＝{ layers: [{ i, name, key, shape, no?, at? }], notes, w, h, widthMm, render(代號清單) → canvas（w×h，透明底） } */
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
    return !s.trim() || PLAIN.test(s.trim()) ? `圖層 ${i + 1}` : s.trim().slice(0, 40);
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
    const s = { layers, notes, widthMm: mm(root.getAttribute("width")) };
    const size = (r) => { const k = SIDE / Math.max(r[2], r[3]); s.w = Math.max(1, Math.round(r[2] * k)); s.h = Math.max(1, Math.round(r[3] * k)); s.box = r; };
    size(box);
    s.zoom = (r) => { const [x, y, w, h] = s.box; if (s.widthMm) s.widthMm *= r.w; size([x + r.x * w, y + r.y * h, w * r.w, h * r.h]); };
    s.render = async (ids) => {
      const copy = root.cloneNode(true), want = new Set(ids);
      for (const e of copy.querySelectorAll("[data-dsl]")) if (!want.has(Number(e.getAttribute("data-dsl")))) { e.setAttribute("display", "none"); e.style.setProperty("display", "none", "important"); }
      copy.setAttribute("viewBox", s.box.join(" ")); copy.setAttribute("width", s.w); copy.setAttribute("height", s.h); copy.removeAttribute("style");
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
      try {
        const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("圖層轉換失敗，請由繪圖軟體重新匯出。")); i.src = url; });
        const c = canvas(s.w, s.h); c.getContext("2d").drawImage(im, 0, 0, s.w, s.h);
        return c;
      } finally { URL.revokeObjectURL(url); }
    };
    return s;
  }

  /** AI（存檔時有勾「建立 PDF 相容檔案」）與 PDF 的第一頁。pdf.js 只在用到時才載入 */
  async function parsePdf(file, base) {
    const data = new Uint8Array(await file.arrayBuffer());
    const lost = "此 AI 檔沒有可讀取的內容。請於 Illustrator 另存時勾選「建立 PDF 相容檔案」，或改存為 SVG。";
    if (!String.fromCharCode(...data.subarray(0, 1024)).includes("%PDF-")) throw new Error(lost);
    let lib;
    try { lib = await import(`${base}/pdf.min.mjs`); } catch { throw new Error("讀取工具載入失敗，請確認網路連線後再試一次。"); }
    // 由別的網域載入時，瀏覽器不允許直接開 Worker，改成先抓下來
    lib.GlobalWorkerOptions.workerSrc = base.startsWith("http") ? URL.createObjectURL(new Blob([await (await fetch(`${base}/pdf.worker.min.mjs`)).text()], { type: "text/javascript" })) : `${base}/pdf.worker.min.mjs`;
    let pdf;
    try { pdf = await lib.getDocument({ data, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise; } catch (e) { throw new Error(e?.name === "PasswordException" ? "此檔案設有密碼，請解除後再上傳。" : "無法讀取此檔案，請由繪圖軟體重新存檔。"); }
    const page = await pdf.getPage(1), text = (await page.getTextContent()).items.map((x) => x.str).join(" ");
    if (/saved without PDF Content/i.test(text)) throw new Error(lost);
    const conf = await pdf.getOptionalContentConfig(), groups = [], walk = (l) => { for (const x of l || []) typeof x === "string" ? groups.push(x) : walk(x.order); };
    walk(conf.getOrder());
    // 清單由上而下，這裡改成由下而上；隱藏的略過
    const ids = groups.filter((id) => conf.getGroup(id)?.visible !== false).reverse(), notes = [], off = groups.length - ids.length;
    if (off) notes.push(`已略過 ${off} 個隱藏的圖層。`);
    if (pdf.numPages > 1) notes.push(`此檔案有 ${pdf.numPages} 個工作區域，僅讀取第一個。`);
    if (text.trim()) notes.push("檔案內有未轉外框的文字，字型可能與原稿不同；建議轉為外框後重新存檔。");
    if (ids.length > MAX) throw new Error(`此檔案有 ${ids.length} 個圖層，最多 ${MAX} 個，請先合併不需分開控制的圖層。`);
    const v1 = page.getViewport({ scale: 1 }), seen = new Map();
    const layers = (ids.length ? ids : [null]).map((id, i) => { const raw = (id && conf.getGroup(id).name) || "", name = !raw.trim() || PLAIN.test(raw.trim()) ? `圖層 ${i + 1}` : raw.trim().slice(0, 40), n = (seen.get(name) || 0) + 1; seen.set(name, n); return { i, name, key: n > 1 ? `${name}#${n}` : name, shape: "rect" }; });
    const s = { layers, notes, widthMm: (v1.width * 25.4) / 72 }, size = (r) => { const k = SIDE / Math.max(r[2], r[3]); s.w = Math.max(1, Math.round(r[2] * k)); s.h = Math.max(1, Math.round(r[3] * k)); s.box = r; };
    size([0, 0, v1.width, v1.height]);
    s.zoom = (r) => { const [x, y, w, h] = s.box; s.widthMm *= r.w; size([x + r.x * w, y + r.y * h, w * r.w, h * r.h]); };
    s.render = async (want) => {
      const c = canvas(s.w, s.h), k = s.w / s.box[2];
      if (!want.length) return c;
      const oc = await pdf.getOptionalContentConfig();
      ids.forEach((id, i) => oc.setVisibility(id, want.includes(i)));
      await page.render({ canvasContext: c.getContext("2d"), viewport: page.getViewport({ scale: k, offsetX: -s.box[0] * k, offsetY: -s.box[1] * k }), background: "rgba(0,0,0,0)", optionalContentConfigPromise: Promise.resolve(oc) }).promise;
      return c;
    };
    return s;
  }

  const PLAIN = /^(path|g|group|rect|rectangle|layer|svg|polygon|circle|ellipse|use|text|vector|圖層|图层)[-_ ]?\d*$/i;
  const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
  const pixels = (c) => c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;

  /** 畫布留白很多時（例如工作區域比圖大），裁到內容並四周留一點空 */
  async function trim(s) {
    const pic = await draw(s, s.layers.map((l) => l.i));
    if (!pic) throw new Error("此檔案沒有可用的內容。");
    const { x, y, w, h } = pic.box, m = 0.04 * Math.max(w * s.w, h * s.h), mx = m / s.w, my = m / s.h;
    if (Math.max(x, y, 1 - x - w, 1 - y - h) < 0.1) return s;
    s.zoom({ x: x - mx, y: y - my, w: w + 2 * mx, h: h + 2 * my });
    return s;
  }

  /** 線稿：沿著線條切出每個封閉的部位，線條本身留在最上層。切不出兩塊以上時回傳 null */
  function split(src) {
    const W = src.width, H = src.height, d = pixels(src), N = W * H, open = new Uint8Array(N), lab = new Int32Array(N), opaque = d[3] > 250 && d[(N - 1) * 4 + 3] > 250;
    for (let n = 0; n < N; n++) { const p = n * 4, a = d[p + 3]; open[n] = a < 110 || (Math.min(d[p], d[p + 1], d[p + 2]) > 200 && Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]) < 24) ? 1 : 0; }
    const q = new Int32Array(N), near = (n, f) => { const x = n % W; if (x) f(n - 1); if (x < W - 1) f(n + 1); if (n >= W) f(n - W); if (n < N - W) f(n + W); };
    let count = 0; const info = [];
    for (let at = 0; at < N; at++) {
      if (!open[at] || lab[at]) continue;
      const id = ++count; let head = 0, tail = 0, edge = false, sx = 0, sy = 0, dark = 0;
      q[tail++] = at; lab[at] = id;
      while (head < tail) { const n = q[head++], x = n % W, y = (n - x) / W; sx += x; sy += y; if (!x || !y || x === W - 1 || y === H - 1) edge = true; near(n, (m) => { if (open[m] && !lab[m]) { lab[m] = id; q[tail++] = m; } else if (!open[m]) dark++; }); }
      info[id] = { id, area: tail, edge, cx: sx / tail, cy: sy / tail };
    }
    // 碰到邊緣的是外面；太小的是縫線之間的空隙，不算部位
    const keep = info.filter((r) => r && !r.edge && r.area > N * 0.0015).sort((a, b) => b.area - a.area).slice(0, 24);
    if (keep.length < 2) return null;
    const no = new Map(keep.map((r, i) => [r.id, i + 1])), out = new Int32Array(N).fill(0), OUT = 99;
    let tail = 0;
    for (let n = 0; n < N; n++) { const id = lab[n]; if (!id) continue; const v = no.get(id) || (info[id].edge ? OUT : 0); if (v) { out[n] = v; q[tail++] = n; } }
    // 各部位往線條底下長，在線的中間會合，變色後邊緣才不會露白；外面也一起長，所以不會超出外框
    const dist = new Uint8Array(N);
    for (let head = 0; head < tail; head++) { const n = q[head]; if (dist[n] < 40) near(n, (m) => { if (!out[m]) { out[m] = out[n]; dist[m] = dist[n] + 1; q[tail++] = m; } }); }
    // 每個部位最裡面的一點，用來標編號
    const deep = new Map(), seen = new Uint8Array(N); tail = 0;
    for (let n = 0; n < N; n++) { const v = out[n]; if (!v || v === OUT) continue; let rim = false; near(n, (m) => { if (out[m] !== v) rim = true; }); if (rim) { seen[n] = 1; q[tail++] = n; } }
    for (let head = 0; head < tail; head++) { const n = q[head]; deep.set(out[n], n); near(n, (m) => { if (!seen[m] && out[m] === out[n]) { seen[m] = 1; q[tail++] = m; } }); }
    // 左右對稱的兩塊（例如袖子）先取同一個名稱，匯入時會合併成一項
    const names = []; let k = 0;
    keep.forEach((r, i) => { const twin = keep.findIndex((t, j) => j < i && !t.pair && Math.abs(t.area - r.area) < r.area * 0.04 && Math.abs(t.cy - r.cy) < H * 0.01 && Math.abs(t.cx - r.cx) > W * 0.05); if (twin >= 0) { names[i] = names[twin]; r.pair = keep[twin].pair = true; } else names[i] = `部位 ${++k}`; });
    const line = canvas(W, H), g = line.getContext("2d"), px = g.createImageData(W, H);
    for (let n = 0; n < N; n++) {
      const p = n * 4;
      if (!opaque) { if (!(open[n] && d[p + 3] > 200)) for (let j = 0; j < 4; j++) px.data[p + j] = d[p + j]; continue; }
      const a = 255 - Math.min(d[p], d[p + 1], d[p + 2]); // 白底圖片：白色變透明，留下線條
      if (a > 12) { for (let j = 0; j < 3; j++) px.data[p + j] = Math.max(0, 255 - ((255 - d[p + j]) * 255) / a); px.data[p + 3] = a; }
    }
    g.putImageData(px, 0, 0);
    const L = keep.length;
    const layers = [...keep.map((r, i) => { const n = deep.get(i + 1); return { i, name: names[i], key: `部位#${i + 1}`, shape: "rect", no: i + 1, at: [(n % W) / W, Math.floor(n / W) / H], use: "color" }; }), { i: L, name: "線條", key: "線條", shape: "rect", use: "layer" }];
    return {
      layers, notes: [], w: W, h: H, split: true,
      async render(ids) {
        const c = canvas(W, H), t = c.getContext("2d"), want = new Set(ids.filter((i) => i < L).map((i) => i + 1)), im = t.createImageData(W, H);
        for (let n = 0; n < N; n++) if (want.has(out[n])) { im.data[n * 4] = im.data[n * 4 + 1] = im.data[n * 4 + 2] = im.data[n * 4 + 3] = 255; }
        t.putImageData(im, 0, 0);
        if (ids.includes(L)) t.drawImage(line, 0, 0);
        return c;
      },
    };
  }

  /** 把指定的圖層畫成透明圖片。crop：裁到有內容的範圍；回傳的 box 是佔整張的比例。沒有內容回傳 null */
  async function draw(s, ids, crop = true, grow = 0) {
    let c = await s.render(ids);
    if (grow) { // 往外多畫一點，墊在線條底下，變色後邊緣才不會露白
      const o = canvas(s.w, s.h), g = o.getContext("2d");
      for (let k = 0; k < 8; k++) g.drawImage(c, Math.round(grow * Math.cos((k * Math.PI) / 4)), Math.round(grow * Math.sin((k * Math.PI) / 4)));
      g.drawImage(c, 0, 0); c = o;
    }
    const d = pixels(c);
    let x0 = s.w, y0 = s.h, x1 = -1, y1 = -1, lum = 0, sat = 0, n = 0;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const p = (y * s.w + x) * 4;
      if (d[p + 3] < 10) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      lum += d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114; sat += Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]); n++;
    }
    if (!n && crop) return null;
    const r = crop ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : [0, 0, s.w, s.h], o = canvas(r[2], r[3]);
    o.getContext("2d").drawImage(c, ...r, 0, 0, r[2], r[3]);
    return { canvas: o, box: { x: r[0] / s.w, y: r[1] / s.h, w: r[2] / s.w, h: r[3] / s.h }, lum: n ? lum / n : 255, sat: n ? sat / n : 0, fill: n / (r[2] * r[3]) };
  }
  /** 讀檔：SVG、AI、PDF。只有一層時，試著沿線條切出部位 */
  async function open(file, pdfBase) {
    const s = await trim(/\.svg$/i.test(file.name) || file.type === "image/svg+xml" ? parse(await file.text()) : await parsePdf(file, pdfBase));
    s.vw = s.box[2]; // 原稿的寬度（單位依檔案）；同一比例繪製的各視角，用它換算大小
    if (s.layers.length > 1) return s;
    const part = split(await s.render([s.layers[0].i]));
    return part ? Object.assign(part, { vw: s.vw, notes: s.notes }) : s;
  }
  /** 已上傳的底圖（線稿圖片）：同樣沿線條切 */
  function fromImage(im) {
    const k = Math.min(1, SIDE / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k));
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    return split(c);
  }
  const blob = (c) => new Promise((ok) => c.toBlob(ok, "image/webp", 0.95));
  const thumb = (c, m = 112) => { const k = Math.min(1, m / Math.max(c.width, c.height)), o = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(c.width * k)), height: Math.max(1, Math.round(c.height * k)) }); o.getContext("2d").drawImage(c, 0, 0, o.width, o.height); return o.toDataURL("image/png"); };

  /** 依名稱與顏色猜用途；店家可以改 */
  /** 圖層名稱含「不動」或「固定」＝店家已照命名規則分好圖層：沒有標明的一律是變色 */
  const FIXED = /不動|不动|固定|fixed|lock/i;
  function guess(name, pic, ruled) {
    if (FIXED.test(name)) return "layer";
    if (/刻字|文字|姓名|刺繡|雷射|雷雕|engrav|text/i.test(name)) return "engrave";
    if (/圖文|圖片|印刷|印製|照片|print|artwork|photo/i.test(name)) return "art";
    if (/線|描邊|陰影|反光|高光|車縫|背景|line|stroke|outline|shadow|highlight|background|^bg$/i.test(name)) return "layer";
    if (/變色|colou?r/i.test(name)) return "color";
    if (ruled) return "color";
    return pic.lum > 185 && pic.sat < 40 && pic.fill > 0.25 ? "color" : "layer";
  }
  /** 變色的圖層：原稿塗什麼顏色都可以。先轉成灰階並把最亮的地方提到白色，陰影深淺保留，之後才染得出正確的顏色 */
  function whiten(c) {
    const g = c.getContext("2d"), im = g.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Uint32Array(256), L = (p) => Math.round(d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114);
    let n = 0;
    for (let p = 0; p < d.length; p += 4) if (d[p + 3] > 200) { hist[L(p)]++; n++; }
    let top = 255; for (let left = n * 0.05; top > 1; top--) { left -= hist[top]; if (left < 0) break; }
    if (!n || top > 240) return c;
    for (let p = 0; p < d.length; p += 4) if (d[p + 3]) d[p] = d[p + 1] = d[p + 2] = Math.min(255, (L(p) * 255) / top);
    g.putImageData(im, 0, 0);
    return c;
  }
  return { open, fromImage, draw, blob, thumb, guess, whiten, FIXED };
})();
