import sharp, { type OverlayOptions } from "sharp";
import { PDFDocument } from "pdf-lib";
import { printPixelSize, type Layer, type PrintArea } from "../shared/diy-customizer/src/index.js";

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

/**
 * 依設計稿產生印刷檔（伺服器端，不信任前端傳來的預覽圖）。
 * 文字圖層用瀏覽器加入購物車時畫好的 rasterAssetId（伺服器沒有中文字型）。
 * 回傳 PNG（透明底）或 PDF（頁面就是實際尺寸 mm）。
 */
export async function renderPrintFile(area: PrintArea, layers: Layer[], load: Loader, out: VendorOutput): Promise<{ mime: string; data: Buffer; width: number; height: number; missing: string[] }> {
  const effArea: PrintArea = { ...area, bleedMm: out.bleedMm ?? area.bleedMm };
  const size = printPixelSize(effArea, out.dpi);
  const pxPerMm = out.dpi / MM_PER_INCH;
  const bleedPx = effArea.bleedMm * pxPerMm;
  const overlays: OverlayOptions[] = [];
  const missing: string[] = [];

  for (const layer of layers) {
    const src = layer.type === "image" ? layer.assetId : layer.rasterAssetId;
    if (!src) {
      missing.push(layer.id);
      continue;
    }
    const buf = await load(src);
    if (!buf) {
      missing.push(layer.id);
      continue;
    }
    const w = Math.max(1, Math.round(layer.widthMm * pxPerMm));
    const h = Math.max(1, Math.round(layer.heightMm * pxPerMm));
    let img = sharp(buf, { limitInputPixels: 80_000_000 }).rotate().resize(w, h, { fit: "fill" }).ensureAlpha();
    if (layer.flipY) img = img.flip();
    if (layer.flipX) img = img.flop();
    if (layer.type === "image") {
      for (const f of layer.filters) {
        if (f.kind === "grayscale") img = img.grayscale();
        else if (f.kind === "sepia") img = img.grayscale().tint({ r: 112, g: 66, b: 20 });
        else if (f.kind === "brightness") img = img.modulate({ brightness: f.value });
        else if (f.kind === "saturation") img = img.modulate({ saturation: f.value });
        else if (f.kind === "contrast") img = img.linear(f.value, 128 * (1 - f.value));
      }
    }
    // 先轉成 PNG 再旋轉，避免濾鏡和旋轉的順序問題
    let piece = await sharp(await img.png().toBuffer())
      .rotate(layer.rotationDeg, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .raw()
      .toBuffer({ resolveWithObject: true });
    let { data, info } = piece;
    if (layer.opacity < 1) {
      for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i]! * layer.opacity);
    }
    // 圖層左上角在印刷檔上的位置
    let left = Math.round(layer.cx * pxPerMm + bleedPx - info.width / 2);
    let top = Math.round(layer.cy * pxPerMm + bleedPx - info.height / 2);
    // 裁到畫布範圍內（sharp 不接受超出畫布的疊圖）
    const x0 = Math.max(0, -left);
    const y0 = Math.max(0, -top);
    const x1 = Math.min(info.width, size.width - left);
    const y1 = Math.min(info.height, size.height - top);
    if (x1 <= x0 || y1 <= y0) continue;
    const cropped = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
      .extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 })
      .png()
      .toBuffer();
    overlays.push({ input: cropped, left: left + x0, top: top + y0 });
  }

  const png = await sharp({ create: { width: size.width, height: size.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(overlays)
    .withMetadata({ density: out.dpi })
    .png()
    .toBuffer();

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
): Promise<Buffer> {
  const pxPerMm = 2; // 預覽約 50 dpi
  const W = Math.round(view.blankWidthMm * pxPerMm);
  const H = Math.round(view.blankHeightMm * pxPerMm);
  const base = blank
    ? sharp(blank).resize(W, H, { fit: "fill" })
    : sharp({ create: { width: W, height: H, channels: 4, background: { r: 245, g: 240, b: 230, alpha: 1 } } });
  const art = await renderPrintFile({ ...area, bleedMm: 0 }, layers, load, { ...DEFAULT_OUTPUT, dpi: pxPerMm * MM_PER_INCH, bleedMm: 0 });
  return base
    .composite([{ input: art.data, left: Math.round(area.x * pxPerMm), top: Math.round(area.y * pxPerMm) }])
    .png()
    .toBuffer();
}
