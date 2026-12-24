/**
 * 形狀（貼在設計上，或拿來當照片的外形）。路徑都畫在 100×100 的框裡，只用絕對座標的 M、L、C、Z，
 * 這樣可以直接把座標乘上寬高，外框線不會被拉歪。瀏覽器（public/draw.js）和伺服器印刷檔共用這一份資料。
 */
export interface ShapeDef {
  id: string;
  name: string;
  d: string;
  /** 可以當照片的外形 */
  mask?: boolean;
}

const f = (n: number) => String(Math.round(n * 100) / 100);
const poly = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L")} Z`;
const ngon = (n: number, r = 50, rot = -90) => poly(Array.from({ length: n }, (_, i) => [50 + r * Math.cos(((i * 360) / n + rot) * (Math.PI / 180)), 50 + r * Math.sin(((i * 360) / n + rot) * (Math.PI / 180))]));
const starPts = (n: number, inner: number) =>
  poly(
    Array.from({ length: n * 2 }, (_, i) => {
      const a = ((i * 180) / n - 90) * (Math.PI / 180);
      const r = i % 2 ? inner : 50;
      return [50 + r * Math.cos(a), 50 + r * Math.sin(a)] as [number, number];
    }),
  );
const flower = (n: number) => {
  const P = (deg: number, r: number) => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)].map(f).join(" ");
  const step = 360 / n;
  let d = `M${P(-90 - step / 2, 34)}`;
  for (let i = 0; i < n; i++) {
    const a = -90 + i * step;
    d += ` C${P(a - step / 2, 56)} ${P(a - step / 5, 51)} ${P(a, 50)} C${P(a + step / 5, 51)} ${P(a + step / 2, 56)} ${P(a + step / 2, 34)}`;
  }
  return `${d} Z`;
};
const K = 27.61;

export const SHAPES: ShapeDef[] = [
  { id: "rect", name: "方形", d: "M0 0 L100 0 L100 100 L0 100 Z" },
  { id: "rounded", name: "圓角", d: "", mask: true },
  { id: "circle", name: "圓形", d: `M50 0 C${50 + K} 0 100 ${50 - K} 100 50 C100 ${50 + K} ${50 + K} 100 50 100 C${50 - K} 100 0 ${50 + K} 0 50 C0 ${50 - K} ${50 - K} 0 50 0 Z`, mask: true },
  { id: "heart", name: "愛心", d: "M50 96 C18 72 0 52 0 29 C0 12 12 3 26 3 C37 3 46 9 50 19 C54 9 63 3 74 3 C88 3 100 12 100 29 C100 52 82 72 50 96 Z", mask: true },
  { id: "star", name: "星形", d: starPts(5, 21), mask: true },
  { id: "hexagon", name: "六角形", d: ngon(6), mask: true },
  { id: "flower", name: "花形", d: flower(6), mask: true },
  { id: "burst", name: "爆炸", d: starPts(14, 39), mask: true },
  { id: "diamond", name: "菱形", d: "M50 0 L100 50 L50 100 L0 50 Z", mask: true },
  { id: "arch", name: "拱門", d: `M0 100 L0 50 C0 ${50 - K} ${50 - K} 0 50 0 C${50 + K} 0 100 ${50 - K} 100 50 L100 100 Z`, mask: true },
  { id: "triangle", name: "三角形", d: "M50 0 L100 100 L0 100 Z" },
  { id: "bubble", name: "對話框", d: "M12 0 L88 0 C95 0 100 5 100 12 L100 64 C100 71 95 76 88 76 L46 76 L22 100 L24 76 L12 76 C5 76 0 71 0 64 L0 12 C0 5 5 0 12 0 Z" },
  { id: "ribbon", name: "緞帶", d: "M0 0 L100 0 L88 50 L100 100 L0 100 L12 50 Z" },
  { id: "arrow", name: "箭頭", d: "M0 32 L58 32 L58 0 L100 50 L58 100 L58 68 L0 68 Z" },
];
export const SHAPE_IDS = new Set(SHAPES.map((s) => s.id));
export const MASK_IDS = new Set(SHAPES.filter((s) => s.mask).map((s) => s.id));

/** 依實際寬高算出路徑（圓角的半徑固定比例，不會被拉歪） */
export function shapePath(id: string, w: number, h: number): string {
  if (id === "rounded") {
    const r = Math.min(w, h) * 0.14;
    const k = r * 0.4477;
    return `M${f(r)} 0 L${f(w - r)} 0 C${f(w - k)} 0 ${f(w)} ${f(k)} ${f(w)} ${f(r)} L${f(w)} ${f(h - r)} C${f(w)} ${f(h - k)} ${f(w - k)} ${f(h)} ${f(w - r)} ${f(h)} L${f(r)} ${f(h)} C${f(k)} ${f(h)} 0 ${f(h - k)} 0 ${f(h - r)} L0 ${f(r)} C0 ${f(k)} ${f(k)} 0 ${f(r)} 0 Z`;
  }
  const d = SHAPES.find((s) => s.id === id)?.d ?? SHAPES[0]!.d;
  let isX = true;
  return d.replace(/-?\d+(?:\.\d+)?/g, (n) => {
    const v = f((Number(n) * (isX ? w : h)) / 100);
    isX = !isX;
    return v;
  });
}
