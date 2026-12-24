/* 設計稿的畫法：設計器、購物車縮圖、文字轉圖、原型的印刷檔都用這一份。
   形狀路徑、濾鏡、重複鋪滿的算法和 shared/diy-customizer/src（shapes、filters、geometry）相同，要一起改。 */
window.DSDraw = (() => {
  "use strict";
  let SHAPES = {};
  let FONTS = {};
  const mctx = document.createElement("canvas").getContext("2d");
  const f2 = (n) => Math.round(n * 100) / 100;

  function init({ shapes, fonts }) {
    SHAPES = Object.fromEntries(shapes.map((s) => [s.id, s]));
    FONTS = Object.fromEntries(fonts.map((f) => [f.id, f]));
  }

  // ───────── 形狀 ─────────
  function shapePath(id, w, h) {
    if (id === "rounded") {
      const r = Math.min(w, h) * 0.14;
      const k = r * 0.4477;
      return `M${r} 0 L${w - r} 0 C${w - k} 0 ${w} ${k} ${w} ${r} L${w} ${h - r} C${w} ${h - k} ${w - k} ${h} ${w - r} ${h} L${r} ${h} C${k} ${h} 0 ${h - k} 0 ${h - r} L0 ${r} C0 ${k} ${k} 0 ${r} 0 Z`;
    }
    let isX = true;
    return (SHAPES[id] || SHAPES.rect).d.replace(/-?\d+(?:\.\d+)?/g, (n) => {
      const v = f2((Number(n) * (isX ? w : h)) / 100);
      isX = !isX;
      return v;
    });
  }

  // ───────── 文字 ─────────
  const fontCss = (l) => `${l.bold ? "700 " : ""}100px ${(FONTS[l.fontId] || FONTS.sans).css}`;
  /** 下載這段文字用到的字型小檔；失敗就用裝置內建字型 */
  async function loadFont(l) {
    if (!document.fonts?.load) return;
    const first = (FONTS[l.fontId] || FONTS.sans).css.split(",");
    await Promise.race([
      Promise.all(first.filter((x) => x.includes('"')).map((x) => document.fonts.load(`${l.bold ? "700 " : ""}40px ${x}`, l.text).catch(() => null))),
      new Promise((r) => setTimeout(r, 6000)),
    ]);
  }
  /** 以 100px 字級排好每段字的位置；w、h 是外框（含外框線與陰影需要的空間） */
  function textLayout(l) {
    mctx.font = fontCss(l);
    const ls = (l.letterSpacing || 0) * 100;
    const lh = (l.lineHeight || 1.2) * 100;
    const pad = 6 + ((l.strokeEm || 0) + (l.shadowEm || 0)) * 100;
    const lines = l.text.split("\n");
    const width = (s) => mctx.measureText(s).width;
    const items = [];
    if (l.arrange === "vertical") {
      const step = 104 + ls;
      const n = Math.max(1, ...lines.map((s) => Array.from(s).length));
      const w = (lines.length - 1) * lh + 110 + 2 * pad;
      const h = n * step + 2 * pad;
      lines.forEach((s, c) => Array.from(s).forEach((ch, i) => items.push({ s: ch, x: w - pad - 55 - c * lh, y: pad + (i + 0.5) * step, r: 0 })));
      return { w, h, items };
    }
    if (l.arrange === "arc" && Math.abs(l.arcBend) > 0.02) {
      const chars = Array.from(lines.join(" "));
      const ws = chars.map((ch) => Math.max(4, width(ch) + ls));
      const T = ws.reduce((a, b) => a + b, 0) || 100;
      const A = Math.abs(l.arcBend) * Math.PI * 1.9;
      const r = T / A;
      const up = l.arcBend > 0;
      const w = 2 * r * Math.sin(Math.min(A, Math.PI) / 2) + 110 + 2 * pad;
      const h = r * (1 - Math.cos(A / 2)) + 120 + 2 * pad;
      const cy = up ? pad + 60 + r : h - pad - 60 - r;
      let acc = 0;
      chars.forEach((ch, i) => {
        const th = -A / 2 + ((acc + ws[i] / 2) / T) * A;
        acc += ws[i];
        items.push({ s: ch, x: w / 2 + r * Math.sin(th), y: up ? cy - r * Math.cos(th) : cy + r * Math.cos(th), r: up ? th : -th });
      });
      return { w, h, items };
    }
    const lw = lines.map((s) => (ls ? Array.from(s).reduce((a, ch) => a + width(ch) + ls, 0) - ls : width(s)));
    const W = Math.max(20, ...lw);
    const w = W + 2 * pad;
    const h = (lines.length - 1) * lh + 124 + 2 * pad;
    lines.forEach((s, i) => {
      const y = pad + 62 + i * lh;
      const x0 = pad + (l.align === "left" ? 0 : l.align === "right" ? W - lw[i] : (W - lw[i]) / 2);
      if (!ls) items.push({ s, x: x0 + lw[i] / 2, y, r: 0 });
      else {
        let x = x0;
        for (const ch of Array.from(s)) {
          const cw = width(ch);
          items.push({ s: ch, x: x + cw / 2, y, r: 0 });
          x += cw + ls;
        }
      }
    });
    return { w, h, items };
  }
  function drawText(c, l, w, h) {
    const L = textLayout(l);
    c.save();
    c.scale(w / L.w, h / L.h);
    c.font = fontCss(l);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const each = (dx, dy, fn) => {
      for (const it of L.items) {
        c.save();
        c.translate(it.x + dx, it.y + dy);
        if (it.r) c.rotate(it.r);
        fn(it.s);
        c.restore();
      }
    };
    const stroke = (l.strokeEm || 0) * 200;
    if (l.shadowEm) {
      const d = l.shadowEm * 100;
      c.fillStyle = c.strokeStyle = l.shadowColor;
      c.lineWidth = stroke;
      each(d, d, (s) => {
        if (stroke) c.strokeText(s, 0, 0);
        c.fillText(s, 0, 0);
      });
    }
    if (stroke) {
      c.strokeStyle = l.strokeColor || "#ffffff";
      c.lineWidth = stroke;
      each(0, 0, (s) => c.strokeText(s, 0, 0));
    }
    c.fillStyle = l.color;
    each(0, 0, (s) => c.fillText(s, 0, 0));
    c.restore();
  }

  // ───────── 濾鏡（直接改像素；iPhone Safari 不支援 ctx.filter） ─────────
  function applyFilters(d, filters) {
    for (const f of filters) {
      const v = f.value;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (f.kind === "brightness") (d[i] = r * v), (d[i + 1] = g * v), (d[i + 2] = b * v);
        else if (f.kind === "contrast") (d[i] = (r - 128) * v + 128), (d[i + 1] = (g - 128) * v + 128), (d[i + 2] = (b - 128) * v + 128);
        else if (f.kind === "sepia") (d[i] = 0.393 * r + 0.769 * g + 0.189 * b), (d[i + 1] = 0.349 * r + 0.686 * g + 0.168 * b), (d[i + 2] = 0.272 * r + 0.534 * g + 0.131 * b);
        else {
          const s = f.kind === "grayscale" ? 0 : v;
          const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          (d[i] = y + (r - y) * s), (d[i + 1] = y + (g - y) * s), (d[i + 2] = y + (b - y) * s);
        }
      }
    }
  }
  const cache = new Map(); // 圖層 id → { key, canvas }
  function filtered(l, img, max) {
    if (!l.filters?.length) return img;
    const key = `${l.assetId}|${max}|${JSON.stringify(l.filters)}`;
    const hit = cache.get(l.id);
    if (hit?.key === key) return hit.canvas;
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height);
    applyFilters(d.data, l.filters);
    g.putImageData(d, 0, 0);
    cache.set(l.id, { key, canvas: c });
    return c;
  }

  // ───────── 重複鋪滿 ─────────
  function tileOffsets(l, tile, area) {
    const D = Math.hypot(area.widthMm + 2 * area.bleedMm, area.heightMm + 2 * area.bleedMm);
    const R = D / 2 + Math.hypot(l.cx - area.widthMm / 2, l.cy - area.heightMm / 2);
    const sx = Math.max(l.widthMm + tile.gapMm, D / 24);
    const sy = Math.max(l.heightMm + tile.gapMm, D / 24);
    const nx = Math.min(40, Math.ceil(R / sx) + 1);
    const ny = Math.min(40, Math.ceil(R / sy) + 1);
    const out = [];
    for (let j = -ny; j <= ny; j++)
      for (let i = -nx; i <= nx; i++)
        out.push({ x: i * sx + (tile.style === "brick" && j % 2 ? sx / 2 : 0), y: j * sy + (tile.style === "half" && i % 2 ? sy / 2 : 0), fx: tile.style === "mirror" && i % 2 !== 0, fy: tile.style === "mirror" && j % 2 !== 0 });
    return out;
  }
  /** 底色與鋪滿的圖避開禁印區 */
  function clipZones(c, area, s) {
    if (!area.noPrintZones.length) return;
    c.beginPath();
    c.rect(-area.bleedMm * s - 1, -area.bleedMm * s - 1, (area.widthMm + 2 * area.bleedMm) * s + 2, (area.heightMm + 2 * area.bleedMm) * s + 2);
    for (const z of area.noPrintZones) c.rect(z.x * s, z.y * s, z.width * s, z.height * s);
    c.clip("evenodd");
  }

  // ───────── 圖層 ─────────
  function body(c, l, w, h, s, img, o) {
    if (l.type === "text") return drawText(c, l, w, h);
    if (l.type === "qr") return window.DSQr.draw(c, l, w, h);
    const p = new Path2D(shapePath(l.type === "shape" ? l.shape : l.mask || "rect", w, h));
    if (l.type === "shape") {
      if (l.slot) {
        c.fillStyle = "#e7e5e4";
        c.fill(p);
        c.strokeStyle = "#78716c";
        c.setLineDash([5, 4]);
        c.lineWidth = 1.5;
        c.stroke(p);
        c.setLineDash([]);
        c.fillStyle = "#44403c";
        c.textAlign = "center";
        c.textBaseline = "middle";
        const t = Math.min(16, w / 4.6);
        c.font = `600 ${t}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
        if (t > 5) c.fillText("放入照片", w / 2, h / 2);
        return;
      }
      if (l.fill) {
        c.fillStyle = l.fill;
        c.fill(p);
      }
    } else if (img) {
      const src = filtered(l, img, o.max || 1100);
      const W = src.naturalWidth || src.width;
      const H = src.naturalHeight || src.height;
      const k = l.crop || { x: 0, y: 0, width: 1, height: 1 };
      c.save();
      if (l.mask) c.clip(p);
      c.drawImage(src, k.x * W, k.y * H, k.width * W, k.height * H, 0, 0, w, h);
      c.restore();
    } else {
      c.fillStyle = "rgba(0,0,0,.08)";
      c.fill(p);
    }
    if (l.borderMm) {
      c.save();
      c.clip(p);
      c.strokeStyle = l.borderColor;
      c.lineJoin = "round";
      c.lineWidth = l.borderMm * s * 2;
      c.stroke(p);
      c.restore();
    }
  }
  /** 原點在可印範圍左上角；s＝每 mm 幾個像素 */
  function layer(c, l, s, area, img, o = {}) {
    const w = l.widthMm * s;
    const h = l.heightMm * s;
    c.save();
    if (l.tile) clipZones(c, area, s);
    c.translate(l.cx * s, l.cy * s);
    c.rotate((l.rotationDeg * Math.PI) / 180);
    c.globalAlpha = l.opacity;
    const reach = Math.hypot(area.widthMm / 2 + area.bleedMm, area.heightMm / 2 + area.bleedMm) + Math.hypot(l.widthMm, l.heightMm) / 2;
    const rad = (l.rotationDeg * Math.PI) / 180;
    for (const t of l.tile ? tileOffsets(l, l.tile, area) : [{ x: 0, y: 0, fx: false, fy: false }]) {
      if (l.tile) {
        const X = l.cx + t.x * Math.cos(rad) - t.y * Math.sin(rad) - area.widthMm / 2;
        const Y = l.cy + t.x * Math.sin(rad) + t.y * Math.cos(rad) - area.heightMm / 2;
        if (Math.hypot(X, Y) > reach) continue;
      }
      c.save();
      c.translate(t.x * s, t.y * s);
      c.scale(l.flipX !== t.fx ? -1 : 1, l.flipY !== t.fy ? -1 : 1);
      c.translate(-w / 2, -h / 2);
      body(c, l, w, h, s, img, o);
      c.restore();
    }
    c.restore();
  }
  /** 一整面（底色＋圖層） */
  function view(c, vd, s, area, getImg, o = {}) {
    if (vd.background) {
      c.save();
      clipZones(c, area, s);
      c.fillStyle = vd.background;
      c.fillRect(-area.bleedMm * s, -area.bleedMm * s, (area.widthMm + 2 * area.bleedMm) * s, (area.heightMm + 2 * area.bleedMm) * s);
      c.restore();
    }
    for (const l of vd.layers) if (!l.hidden && !(o.print && l.slot)) layer(c, l, s, area, l.type === "image" ? getImg(l.assetId) : null, o);
  }
  return { applyFilters, init, shapePath, textLayout, drawText, loadFont, layer, view, fontCss: (id) => (FONTS[id] || FONTS.sans).css };
})();
