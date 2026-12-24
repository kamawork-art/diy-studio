import { MASK_IDS, SHAPE_IDS } from "./shapes.js";
import { DESIGN_SCHEMA_VERSION, type BeadDesign, type ImageFilter, type Layer, type PrintDesign, type Rect, type Tile } from "./types.js";

/**
 * 把前端送來的設計稿整理成安全的格式（不信任前端）：
 * 數字夾在合理範圍、字串截斷、未知欄位丟掉、圖層與珠子數量有上限。
 * 格式不對回傳 null。
 */
export interface Limits {
  maxLayers: number;
  maxTextLength: number;
  maxSlots: number;
}
export const DEFAULT_LIMITS: Limits = { maxLayers: 30, maxTextLength: 120, maxSlots: 120 };

const num = (v: unknown, min: number, max: number, dflt: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(max, Math.max(min, n));
};
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
const id = (v: unknown): string => (typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : "");
const color = (v: unknown, dflt: string): string => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : dflt);

function filter(v: unknown): ImageFilter | null {
  if (!v || typeof v !== "object") return null;
  const f = v as Record<string, unknown>;
  switch (f.kind) {
    case "grayscale":
    case "sepia":
      return { kind: f.kind };
    case "brightness":
    case "contrast":
    case "saturation":
      return { kind: f.kind, value: num(f.value, 0, 2, 1) };
    default:
      return null;
  }
}

function crop(v: any): Rect | null {
  if (!v || typeof v !== "object") return null;
  const width = num(v.width, 0.02, 1, 1);
  const height = num(v.height, 0.02, 1, 1);
  if (width > 0.999 && height > 0.999) return null;
  return { x: num(v.x, 0, 1 - width, 0), y: num(v.y, 0, 1 - height, 0), width, height };
}
function tile(v: any): { tile: Tile } | {} {
  if (!v || typeof v !== "object" || !["grid", "brick", "half", "mirror"].includes(v.style)) return {};
  return { tile: { style: v.style, gapMm: num(v.gapMm, 0, 200, 0) } };
}
function border(l: Record<string, unknown>): { borderColor: string; borderMm: number } | {} {
  const mm = num(l.borderMm, 0, 50, 0);
  return mm > 0 ? { borderColor: color(l.borderColor, "#ffffff"), borderMm: mm } : {};
}

export function cleanLayer(v: unknown, lim: Limits = DEFAULT_LIMITS): Layer | null {
  if (!v || typeof v !== "object") return null;
  const l = v as Record<string, unknown>;
  const lid = id(l.id);
  if (!lid) return null;
  const base = {
    id: lid,
    cx: num(l.cx, -2000, 2000, 0),
    cy: num(l.cy, -2000, 2000, 0),
    widthMm: num(l.widthMm, 0.5, 2000, 10),
    heightMm: num(l.heightMm, 0.5, 2000, 10),
    rotationDeg: ((num(l.rotationDeg, -36000, 36000, 0) % 360) + 360) % 360,
    flipX: l.flipX === true,
    flipY: l.flipY === true,
    opacity: num(l.opacity, 0, 1, 1),
    ...(l.hidden === true ? { hidden: true } : {}),
  };
  if (l.type === "image") {
    const assetId = id(l.assetId);
    if (!assetId) return null;
    const filters = Array.isArray(l.filters) ? (l.filters.slice(0, 6).map(filter).filter(Boolean) as ImageFilter[]) : [];
    const orig = id(l.origAssetId);
    return { ...base, type: "image", assetId, pixelWidth: Math.round(num(l.pixelWidth, 1, 20000, 1)), pixelHeight: Math.round(num(l.pixelHeight, 1, 20000, 1)), filters, ...(orig && orig !== assetId ? { origAssetId: orig } : {}), ...(crop(l.crop) ? { crop: crop(l.crop)! } : {}), ...(MASK_IDS.has(l.mask as string) ? { mask: l.mask as string } : {}), ...border(l), ...tile(l.tile) };
  }
  if (l.type === "shape") {
    const shape = SHAPE_IDS.has(l.shape as string) ? (l.shape as string) : "rect";
    return { ...base, type: "shape", shape, fill: l.fill == null ? null : color(l.fill, "#b45309"), ...border(l), ...tile(l.tile), ...(l.slot === true ? { slot: true } : {}) };
  }
  if (l.type === "qr") {
    const text = str(l.text, 200).trim();
    if (!text) return null;
    const raster = id(l.rasterAssetId);
    return { ...base, type: "qr", text, color: color(l.color, "#111111"), bg: l.bg == null ? null : color(l.bg, "#ffffff"), ...(raster ? { rasterAssetId: raster } : {}) };
  }
  if (l.type === "text") {
    const text = str(l.text, lim.maxTextLength).replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]/g, "");
    if (!text.trim()) return null;
    const arrange = l.arrange === "vertical" || l.arrange === "arc" ? l.arrange : "horizontal";
    const raster = id((l as any).rasterAssetId);
    return {
      ...base,
      type: "text",
      text,
      fontId: id(l.fontId) || "sans",
      color: color(l.color, "#111111"),
      strokeColor: l.strokeColor == null ? null : color(l.strokeColor, "#ffffff"),
      strokeEm: num(l.strokeEm, 0, 0.3, 0),
      ...(num(l.shadowEm, 0, 0.3, 0) > 0 ? { shadowEm: num(l.shadowEm, 0, 0.3, 0), shadowColor: color(l.shadowColor, "#9ca3af") } : {}),
      letterSpacing: num(l.letterSpacing, -0.1, 1, 0),
      lineHeight: num(l.lineHeight, 0.8, 2.5, 1.2),
      bold: l.bold === true,
      align: l.align === "left" || l.align === "right" ? l.align : "center",
      arrange,
      arcBend: num(l.arcBend, -1, 1, 0),
      ...(raster ? { rasterAssetId: raster } : {}),
    } as Layer;
  }
  return null;
}

export function cleanPrintDesign(v: unknown, productId: string, lim: Limits = DEFAULT_LIMITS): PrintDesign | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  if (d.mode !== "print" || !Array.isArray(d.views)) return null;
  let budget = lim.maxLayers;
  const views = d.views.slice(0, 8).flatMap((vw) => {
    if (!vw || typeof vw !== "object") return [];
    const w = vw as Record<string, unknown>;
    const viewId = id(w.viewId);
    const printAreaId = id(w.printAreaId);
    if (!viewId || !printAreaId) return [];
    const layers = (Array.isArray(w.layers) ? w.layers : []).slice(0, Math.max(0, budget)).map((x) => cleanLayer(x, lim)).filter(Boolean) as Layer[];
    budget -= layers.length;
    return [{ viewId, printAreaId, layers, ...(typeof w.background === "string" && /^#[0-9a-fA-F]{6}$/.test(w.background) ? { background: w.background.toLowerCase() } : {}) }];
  });
  return { schemaVersion: DESIGN_SCHEMA_VERSION, mode: "print", productId, views };
}

export function cleanBeadDesign(v: unknown, productId: string, lim: Limits = DEFAULT_LIMITS): BeadDesign | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  if (d.mode !== "beads") return null;
  const slots = (Array.isArray(d.slots) ? d.slots : []).slice(0, lim.maxSlots).flatMap((s) => {
    if (!s || typeof s !== "object") return [];
    const o = s as Record<string, unknown>;
    const beadId = id(o.beadId);
    if (!beadId) return [];
    const charmLayers = Array.isArray(o.charmLayers) ? (o.charmLayers.slice(0, 3).map((x) => cleanLayer(x, lim)).filter(Boolean) as Layer[]) : [];
    return [charmLayers.length ? { beadId, charmLayers } : { beadId }];
  });
  return {
    schemaVersion: DESIGN_SCHEMA_VERSION,
    mode: "beads",
    productId,
    cordId: id(d.cordId),
    claspId: id(d.claspId),
    wristMm: Math.round(num(d.wristMm, 50, 400, 160)),
    slots,
  };
}
