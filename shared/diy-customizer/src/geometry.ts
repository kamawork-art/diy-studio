import type { Issue, Layer, PrintArea, Rect } from "./types.js";

export interface Point {
  x: number;
  y: number;
}

const MM_PER_INCH = 25.4;
/** 允許的誤差（mm），避免浮點數把剛好貼邊的圖判成超出 */
const EPS = 1e-6;

/** 圖層旋轉後的四個角（相對印刷區左上角，mm），順時針排列 */
export function layerCorners(layer: Pick<Layer, "cx" | "cy" | "widthMm" | "heightMm" | "rotationDeg">): Point[] {
  const hw = layer.widthMm / 2;
  const hh = layer.heightMm / 2;
  const rad = (layer.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ].map((p) => ({
    x: layer.cx + p.x * cos - p.y * sin,
    y: layer.cy + p.x * sin + p.y * cos,
  }));
}

export function rectCorners(r: Rect): Point[] {
  return [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height },
    { x: r.x, y: r.y + r.height },
  ];
}

/** 旋轉後外框（軸對齊） */
export function boundingBox(points: Point[]): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { x: minX, y: minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
}

/** 兩個凸多邊形是否重疊（分離軸定理）；只碰到邊不算重疊 */
export function convexOverlap(a: Point[], b: Point[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i]!;
      const p2 = poly[(i + 1) % poly.length]!;
      const axis = { x: -(p2.y - p1.y), y: p2.x - p1.x };
      const project = (pts: Point[]) => {
        let min = Infinity;
        let max = -Infinity;
        for (const p of pts) {
          const d = p.x * axis.x + p.y * axis.y;
          if (d < min) min = d;
          if (d > max) max = d;
        }
        return { min, max };
      };
      const pa = project(a);
      const pb = project(b);
      if (pa.max <= pb.min + EPS || pb.max <= pa.min + EPS) return false;
    }
  }
  return true;
}

/** 圖層實際印出來的解析度（取寬、高兩方向較低的那個）；文字圖層回傳 null（向量，不受限） */
export function effectiveDpi(layer: Layer): number | null {
  if (layer.type !== "image") return null;
  if (layer.widthMm <= 0 || layer.heightMm <= 0) return 0;
  const dpiX = layer.pixelWidth / (layer.widthMm / MM_PER_INCH);
  const dpiY = layer.pixelHeight / (layer.heightMm / MM_PER_INCH);
  return Math.min(dpiX, dpiY);
}

/**
 * 檢查一個視角的圖層：
 * - 超出印刷區（含出血可放的範圍）→ 警告（超出部分印不出來）
 * - 完全在印刷區外 → 錯誤
 * - 壓到禁印區 → 錯誤
 * - 解析度低於 minDpi → 警告
 */
export function checkLayers(area: PrintArea, layers: Layer[]): Issue[] {
  const issues: Issue[] = [];
  const outer: Rect = {
    x: -area.bleedMm,
    y: -area.bleedMm,
    width: area.widthMm + area.bleedMm * 2,
    height: area.heightMm + area.bleedMm * 2,
  };
  const outerPoly = rectCorners(outer);
  for (const layer of layers) {
    const corners = layerCorners(layer);
    if (!convexOverlap(corners, outerPoly)) {
      issues.push({ level: "error", code: "outside_area", message: "此圖層完全位於可印刷範圍之外，無法印製。", layerId: layer.id });
      continue;
    }
    const inside = corners.every(
      (p) => p.x >= outer.x - EPS && p.y >= outer.y - EPS && p.x <= outer.x + outer.width + EPS && p.y <= outer.y + outer.height + EPS,
    );
    if (!inside) {
      issues.push({ level: "warning", code: "partly_outside", message: "此圖層部分超出可印刷範圍，超出部分將不會印製。", layerId: layer.id });
    }
    for (const zone of area.noPrintZones) {
      if (convexOverlap(corners, rectCorners(zone))) {
        issues.push({ level: "error", code: "no_print_zone", message: "此圖層覆蓋到無法印製的區域（例如縫線），請移開。", layerId: layer.id });
        break;
      }
    }
    const dpi = effectiveDpi(layer);
    if (dpi !== null && dpi < area.minDpi) {
      issues.push({
        level: "warning",
        code: "low_resolution",
        message: `圖片放大過多，印製後可能模糊（目前約 ${Math.floor(dpi)} dpi，建議至少 ${area.minDpi} dpi）。`,
        layerId: layer.id,
      });
    }
  }
  return issues;
}

/** 印刷檔的像素尺寸（含出血） */
export function printPixelSize(area: PrintArea, dpi = area.printDpi): { width: number; height: number } {
  const toPx = (mm: number) => Math.round(((mm + area.bleedMm * 2) / MM_PER_INCH) * dpi);
  return { width: toPx(area.widthMm), height: toPx(area.heightMm) };
}
