import type { BeadProductConfig, PrintArea } from "../shared/diy-customizer/src/index.js";

/** 疊圖產品（帆布袋）的一個視角 */
export interface PrintView {
  id: string;
  name: string;
  /** 白胚圖檔案代號（沒有就畫灰色底） */
  blankFileId: string | null;
  /** 白胚圖代表的實際尺寸（mm） */
  blankWidthMm: number;
  blankHeightMm: number;
  printArea: PrintArea;
}

export interface EditorOptions {
  allowUpload: boolean;
  fonts: { id: string; name: string; css: string; latin?: boolean }[];
  filters: ("grayscale" | "sepia" | "brightness" | "contrast" | "saturation")[];
  maxUploadMb: number;
}

export interface PrintConfig {
  views: PrintView[];
  editor: EditorOptions;
}

export type BeadsConfig = BeadProductConfig;

/** 設計器字型：檔案在 public/fonts/（開放授權），每台裝置看到的都一樣 */
export const FONTS = [
  { id: "sans", name: "黑體", css: '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif' },
  { id: "serif", name: "明體", css: '"Noto Serif TC","PMingLiU","Songti TC",serif' },
  { id: "round", name: "圓體", css: '"Huninn","Yuanti TC","Noto Sans TC",sans-serif' },
  { id: "hand", name: "手寫楷體", css: '"LXGW WenKai TC","Kaiti TC","DFKai-SB",cursive' },
  { id: "pacifico", name: "Pacifico", css: '"Pacifico","LXGW WenKai TC",cursive', latin: true },
  { id: "lobster", name: "Lobster", css: '"Lobster","Huninn",cursive', latin: true },
  { id: "dancing", name: "Dancing Script", css: '"Dancing Script","LXGW WenKai TC",cursive', latin: true },
  { id: "bebas", name: "Bebas Neue", css: '"Bebas Neue","Noto Sans TC",sans-serif', latin: true },
  { id: "abril", name: "Abril Fatface", css: '"Abril Fatface","Noto Serif TC",serif', latin: true },
  { id: "marker", name: "Permanent Marker", css: '"Permanent Marker","Huninn",cursive', latin: true },
  { id: "pixel", name: "Press Start 2P", css: '"Press Start 2P","Noto Sans TC",monospace', latin: true },
];

export const DEFAULT_EDITOR: EditorOptions = {
  allowUpload: true,
  fonts: FONTS,
  filters: ["grayscale", "sepia", "brightness", "contrast", "saturation"],
  maxUploadMb: 4,
};

const n = (v: unknown, min: number, max: number, d: number) => {
  const x = Number(v);
  return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : d;
};
const sid = (v: unknown, d: string) => (typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : d);

export function cleanPrintConfig(v: any): PrintConfig {
  const views: PrintView[] = (Array.isArray(v?.views) ? v.views : []).slice(0, 6).map((w: any, i: number) => {
    const bw = n(w?.blankWidthMm, 10, 2000, 380);
    const bh = n(w?.blankHeightMm, 10, 2000, 420);
    const pa = w?.printArea ?? {};
    return {
      id: sid(w?.id, `v${i + 1}`),
      name: String(w?.name ?? `視角 ${i + 1}`).slice(0, 20),
      blankFileId: typeof w?.blankFileId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(w.blankFileId) ? w.blankFileId : null,
      blankWidthMm: bw,
      blankHeightMm: bh,
      printArea: {
        id: sid(pa.id, `a${i + 1}`),
        x: n(pa.x, 0, bw, 70),
        y: n(pa.y, 0, bh, 110),
        widthMm: n(pa.widthMm, 5, bw, 240),
        heightMm: n(pa.heightMm, 5, bh, 260),
        bleedMm: n(pa.bleedMm, 0, 20, 3),
        minDpi: n(pa.minDpi, 50, 600, 150),
        printDpi: n(pa.printDpi, 72, 600, 300),
        noPrintZones: (Array.isArray(pa.noPrintZones) ? pa.noPrintZones : []).slice(0, 10).map((z: any) => ({
          x: n(z?.x, -100, 2000, 0),
          y: n(z?.y, -100, 2000, 0),
          width: n(z?.width, 1, 2000, 10),
          height: n(z?.height, 1, 2000, 10),
        })),
      },
    };
  });
  const e = v?.editor ?? {};
  return {
    views,
    editor: {
      allowUpload: e.allowUpload !== false,
      fonts: FONTS,
      filters: DEFAULT_EDITOR.filters.filter((f) => !Array.isArray(e.filters) || e.filters.includes(f)),
      maxUploadMb: n(e.maxUploadMb, 1, 4, 4),
    },
  };
}

export function cleanBeadsConfig(v: any): BeadsConfig {
  const wristMin = n(v?.wristMinMm, 100, 300, 130);
  return {
    basePriceTwd: 0, // 底價放在產品 base_price
    easeMinMm: n(v?.easeMinMm, 0, 60, 10),
    easeMaxMm: n(v?.easeMaxMm, 0, 80, 25),
    maxSlots: Math.round(n(v?.maxSlots, 5, 120, 60)),
    wristMinMm: wristMin,
    wristMaxMm: Math.max(wristMin, n(v?.wristMaxMm, 100, 300, 210)),
  };
}

export const DEFAULT_TOTE_CONFIG: PrintConfig = cleanPrintConfig({
  views: [
    { id: "front", name: "正面", blankWidthMm: 380, blankHeightMm: 420, printArea: { id: "front", x: 70, y: 120, widthMm: 240, heightMm: 260, bleedMm: 3 } },
    { id: "back", name: "背面", blankWidthMm: 380, blankHeightMm: 420, printArea: { id: "back", x: 70, y: 120, widthMm: 240, heightMm: 260, bleedMm: 3 } },
  ],
});
export const DEFAULT_BEADS_CONFIG: BeadsConfig = cleanBeadsConfig({});
