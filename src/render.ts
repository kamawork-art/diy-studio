import sharp, { type OverlayOptions } from "sharp";
import { PDFDocument } from "pdf-lib";
import { applyFilters, printPixelSize, shapePath, tileOffsets, type Layer, type PrintArea } from "../shared/diy-customizer/src/index.js";

export interface VendorOutput {
  format: "png" | "pdf";
  dpi: number;
  /** null＝照產品設定 */
  bleedMm: number | null;
  colorMode: "rgb" | "cmyk_note";
  /** 串珠組裝單要哪些欄位 */
  beadFields: ("position" | "name" | "color" | "glyph" | "charm")[];
}
export const DEFAULT_OUTPUT: VendorOutput = { format: "png", dpi: 300, bleedMm: null, colorMode: "rgb", beadFields: ["position", "name", "color", "glyph", "charm"] };

export function cleanOutput(v: any): VendorOutput {
  const fields = ["position", "name", "color", "glyph", "charm"] as const;
  return {
    format: v?.format === "pdf" ? "pdf" : "png",
    dpi: [150, 200, 300, 600].includes(Number(v?.dpi)) ? Number(v.dpi) : 300,
    bleedMm: v?.bleedMm === null || v?.bleedMm === "" || v?.bleedMm === undefined ? null : Math.min(20, Math.max(0, Number(v.bleedMm) || 0)),
    colorMode: v?.colorMode === "cmyk_note" ? "cmyk_note" : "rgb",
    beadFields: Array.isArray(v?.beadFields) ? fields.filter((f) => v.beadFields.includes(f)) : [...fields],
  };
}

type Loader = (assetId: string) => Promise<Buffer | null>;

const MM_PER_INCH = 25.4;
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const svgBuf = (w: number, h: number, body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
/** 框線畫在外形內側（粗細兩倍、裁在外形裡） */
const innerBorder = (d: string, color: string, px: number) => `<clipPath id="c"><path d="${d}"/></clipPath><path d="${d}" fill="none" stroke="${color}" stroke-width="${px * 2}" stroke-linejoin="round" clip-path="url(#c)"/>`;

interface Raw {
  data: Buffer;
  width: number;
  height: number;
}

/** 把一個圖層畫成「還沒旋轉、沒翻轉」的小圖；找不到檔案回傳 null */
async function layerPiece(layer: Layer, w: number, h: number, pxPerMm: number, load: Loader): Promise<Raw | null> {
  if (layer.type === "shape") {
    const d = shapePath(layer.shape, w, h);
    const body = `<path d="${d}" fill="${layer.fill ?? "none"}"/>${layer.borderMm ? innerBorder(d, layer.borderColor!, layer.borderMm * pxPerMm) : ""}`;
    const r = await sharp(svgBuf(w, h, body)).resize(w, h, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data: r.data, width: r.info.width, height: r.info.height };
  }
  const src = layer.type === "image" ? layer.assetId : layer.rasterAssetId;
  const buf = src ? await load(src) : null;
  if (!buf) return null;
  let img = sharp(buf, { limitInputPixels: 80_000_000 }).rotate();
  if (layer.type === "image" && layer.crop) {
    const up = await img.png({ compressionLevel: 1 }).toBuffer({ resolveWithObject: true });
    const { width: W, height: H } = up.info;
    const left = Math.min(W - 1, Math.round(layer.crop.x * W));
    const top = Math.min(H - 1, Math.round(layer.crop.y * H));
    img = sharp(up.data).extract({ left, top, width: Math.max(1, Math.min(W - left, Math.round(layer.crop.width * W))), height: Math.max(1, Math.min(H - top, Math.round(layer.crop.height * H))) });
  }
  let r = await img.resize(w, h, { fit: "fill" }).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (layer.type === "image") {
    if (layer.filters.length) applyFilters(r.data, layer.filters);
    if (layer.mask || layer.borderMm) {
      const d = shapePath(layer.mask ?? "rect", w, h);
      const over: OverlayOptions[] = [];
      if (layer.mask) over.push({ input: await sharp(svgBuf(w, h, `<path d="${d}" fill="#000"/>`)).png().toBuffer(), blend: "dest-in" });
      if (layer.borderMm) over.push({ input: await sharp(svgBuf(w, h, innerBorder(d, layer.borderColor!, layer.borderMm * pxPerMm))).png().toBuffer() });
      r = await sharp(r.data, { raw: { width: r.info.width, height: r.info.height, channels: 4 } }).composite(over).raw().toBuffer({ resolveWithObject: true });
    }
  }
  return { data: r.data, width: r.info.width, height: r.info.height };
}

/** 翻轉、旋轉、透明度 */
async function placePiece(p: Raw, layer: Layer, fx: boolean, fy: boolean): Promise<Raw> {
  let img = sharp(p.data, { raw: { width: p.width, height: p.height, channels: 4 } });
  if (layer.flipY !== fy) img = img.flip();
  if (layer.flipX !== fx) img = img.flop();
  const r = await sharp(await img.png({ compressionLevel: 1 }).toBuffer())
    .rotate(layer.rotationDeg, { background: CLEAR })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (layer.opacity < 1) for (let i = 3; i < r.data.length; i += 4) r.data[i] = Math.round(r.data[i]! * layer.opacity);
  return { data: r.data, width: r.info.width, height: r.info.height };
}

/** 裁到畫布範圍內（sharp 不接受超出畫布的疊圖）；完全在外面回傳 null */
async function clipTo(p: Raw, cx: number, cy: number, size: { width: number; height: number }): Promise<OverlayOptions | null> {
  const left = Math.round(cx - p.width / 2);
  const top = Math.round(cy - p.height / 2);
  const x0 = Math.max(0, -left);
  const y0 = Math.max(0, -top);
  const x1 = Math.min(p.width, size.width - left);
  const y1 = Math.min(p.height, size.height - top);
  if (x1 <= x0 || y1 <= y0) return null;
  if (x0 === 0 && y0 === 0 && x1 === p.width && y1 === p.height) return { input: p.data, raw: { width: p.width, height: p.height, channels: 4 }, left, top };
  const cut = await sharp(p.data, { raw: { width: p.width, height: p.height, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { input: cut.data, raw: { width: cut.info.width, height: cut.info.height, channels: 4 }, left: left + x0, top: top + y0 };
}

/**
 * 依設計稿產生印刷檔（伺服器端，不信任前端傳來的預覽圖）。
 * 文字、QR code 用瀏覽器加入購物車時畫好的 rasterAssetId（伺服器沒有中文字型）；圖片、形狀、底色、重複鋪滿都在這裡重畫。
 * 回傳 PNG（透明底）或 PDF（頁面就是實際尺寸 mm）。
 */
export async function renderPrintFile(area: PrintArea, layers: Layer[], load: Loader, out: VendorOutput, background?: string): Promise<{ mime: string; data: Buffer; width: number; height: number; missing: string[] }> {
  const effArea: PrintArea = { ...area, bleedMm: out.bleedMm ?? area.bleedMm };
  const size = printPixelSize(effArea, out.dpi);
  const pxPerMm = out.dpi / MM_PER_INCH;
  const bleedPx = effArea.bleedMm * pxPerMm;
  const overlays: OverlayOptions[] = [];
  const missing: string[] = [];
  // 底色與重複鋪滿的圖會蓋滿整面，禁印區要留白
  const holes = area.noPrintZones.map((z) => `<rect x="${z.x * pxPerMm + bleedPx}" y="${z.y * pxPerMm + bleedPx}" width="${z.width * pxPerMm}" height="${z.height * pxPerMm}" fill="#000"/>`).join("");
  const punch = holes ? await sharp(svgBuf(size.width, size.height, holes)).png().toBuffer() : null;
  const canvas = (bg: { r: number; g: number; b: number; alpha: number }) => sharp({ create: { width: size.width, height: size.height, channels: 4, background: bg } });

  if (background) {
    const n = parseInt(background.slice(1), 16);
    const bg = canvas({ r: n >> 16, g: (n >> 8) & 255, b: n & 255, alpha: 1 });
    overlays.push({ input: await (punch ? bg.composite([{ input: punch, blend: "dest-out" }]) : bg).png({ compressionLevel: 1 }).toBuffer(), left: 0, top: 0 });
  }

  for (const layer of layers) {
    if (layer.hidden || (layer.type === "shape" && layer.slot)) continue;
    const w = Math.max(1, Math.round(layer.widthMm * pxPerMm));
    const h = Math.max(1, Math.round(layer.heightMm * pxPerMm));
    const piece = await layerPiece(layer, w, h, pxPerMm, load);
    if (!piece) {
      missing.push(layer.id);
      continue;
    }
    const cx = layer.cx * pxPerMm + bleedPx;
    const cy = layer.cy * pxPerMm + bleedPx;
    const tile = layer.type === "image" || layer.type === "shape" ? layer.tile : undefined;
    if (!tile) {
      const o = await clipTo(await placePiece(piece, layer, false, false), cx, cy, size);
      if (o) overlays.push(o);
      continue;
    }
    const rad = (layer.rotationDeg * Math.PI) / 180;
    const cache = new Map<string, Raw>();
    const tiles: OverlayOptions[] = [];
    for (const t of tileOffsets(layer, tile, effArea)) {
      const key = `${t.fx}${t.fy}`;
      if (!cache.has(key)) cache.set(key, await placePiece(piece, layer, t.fx, t.fy));
      const o = await clipTo(cache.get(key)!, cx + (t.x * Math.cos(rad) - t.y * Math.sin(rad)) * pxPerMm, cy + (t.x * Math.sin(rad) + t.y * Math.cos(rad)) * pxPerMm, size);
      if (o) tiles.push(o);
    }
    if (punch) tiles.push({ input: punch, blend: "dest-out", left: 0, top: 0 });
    overlays.push({ input: await canvas(CLEAR).composite(tiles).png({ compressionLevel: 1 }).toBuffer(), left: 0, top: 0 });
  }

  const png = await canvas(CLEAR).composite(overlays).withMetadata({ density: out.dpi }).png().toBuffer();

  if (out.format === "png") return { mime: "image/png", data: png, width: size.width, height: size.height, missing };

  const pdf = await PDFDocument.create();
  const ptPerMm = 72 / MM_PER_INCH;
  const pageW = (effArea.widthMm + effArea.bleedMm * 2) * ptPerMm;
  const pageH = (effArea.heightMm + effArea.bleedMm * 2) * ptPerMm;
  const page = pdf.addPage([pageW, pageH]);
  const embedded = await pdf.embedPng(png);
  page.drawImage(embedded, { x: 0, y: 0, width: pageW, height: pageH });
  pdf.setTitle("DIY Studio print file");
  return { mime: "application/pdf", data: Buffer.from(await pdf.save()), width: size.width, height: size.height, missing };
}

/** 給買家、後台看的預覽：白胚圖＋印刷區上的圖層（解析度低，PNG） */
export async function renderPreview(
  blank: Buffer | null,
  view: { blankWidthMm: number; blankHeightMm: number },
  area: PrintArea,
  layers: Layer[],
  load: Loader,
  background?: string,
): Promise<Buffer> {
  const pxPerMm = 2; // 預覽約 50 dpi
  const W = Math.round(view.blankWidthMm * pxPerMm);
  const H = Math.round(view.blankHeightMm * pxPerMm);
  const base = blank
    ? sharp(blank).resize(W, H, { fit: "fill" })
    : sharp({ create: { width: W, height: H, channels: 4, background: { r: 245, g: 240, b: 230, alpha: 1 } } });
  const art = await renderPrintFile({ ...area, bleedMm: 0 }, layers, load, { ...DEFAULT_OUTPUT, dpi: pxPerMm * MM_PER_INCH, bleedMm: 0 }, background);
  return base
    .composite([{ input: art.data, left: Math.round(area.x * pxPerMm), top: Math.round(area.y * pxPerMm) }])
    .png()
    .toBuffer();
}
