/**
 * 現成版型：座標畫在 100×100 的框裡，套用時等比放進可印範圍。照片位置（slot）由買家放入自己的照片。
 * 都是自己排的簡單版型；文字是範例，買家套用後可以全部修改。
 */
export type TemplateItem =
  | { t: "text"; text: string; font: string; color: string; cx: number; cy: number; w: number; h: number; bend?: number; rot?: number; strokeColor?: string; strokeEm?: number; letterSpacing?: number; lineHeight?: number; bold?: boolean }
  | { t: "shape"; shape: string; fill: string | null; cx: number; cy: number; w: number; h: number; rot?: number; strokeColor?: string; strokePct?: number }
  | { t: "slot"; shape: string; cx: number; cy: number; w: number; h: number; rot?: number };
export interface TemplateDef {
  id: string;
  name: string;
  category: string;
  items: TemplateItem[];
}

export const TEMPLATES: TemplateDef[] = [
  { id: "photo-caption", name: "照片加標題", category: "照片", items: [{ t: "slot", shape: "rounded", cx: 50, cy: 40, w: 84, h: 72 }, { t: "text", text: "我們的日常", font: "round", color: "#1f2937", cx: 50, cy: 88, w: 80, h: 15 }] },
  { id: "heart-photo", name: "愛心照片", category: "照片", items: [{ t: "slot", shape: "heart", cx: 50, cy: 42, w: 78, h: 78 }, { t: "text", text: "Love you", font: "pacifico", color: "#c2255c", cx: 50, cy: 91, w: 70, h: 18 }] },
  { id: "four-photos", name: "四格照片", category: "照片", items: [{ t: "slot", shape: "rect", cx: 26, cy: 26, w: 46, h: 46 }, { t: "slot", shape: "rect", cx: 74, cy: 26, w: 46, h: 46 }, { t: "slot", shape: "rect", cx: 26, cy: 74, w: 46, h: 46 }, { t: "slot", shape: "rect", cx: 74, cy: 74, w: 46, h: 46 }] },
  { id: "photo-strip", name: "三連拍", category: "照片", items: [{ t: "shape", shape: "rect", fill: "#1f2937", cx: 50, cy: 50, w: 40, h: 100 }, { t: "slot", shape: "rect", cx: 50, cy: 18, w: 34, h: 27 }, { t: "slot", shape: "rect", cx: 50, cy: 47, w: 34, h: 27 }, { t: "slot", shape: "rect", cx: 50, cy: 76, w: 34, h: 27 }, { t: "text", text: "2026.12.24", font: "bebas", color: "#ffffff", cx: 50, cy: 95, w: 32, h: 8 }] },
  { id: "pet-name", name: "寵物名牌", category: "寵物", items: [{ t: "slot", shape: "circle", cx: 50, cy: 38, w: 74, h: 74 }, { t: "shape", shape: "ribbon", fill: "#b45309", cx: 50, cy: 84, w: 92, h: 22 }, { t: "text", text: "小虎", font: "round", color: "#ffffff", cx: 50, cy: 84, w: 60, h: 19 }] },
  { id: "round-badge", name: "圓形徽章", category: "標誌", items: [{ t: "shape", shape: "circle", fill: "#fff7ed", strokeColor: "#7c2d12", strokePct: 2.5, cx: 50, cy: 50, w: 100, h: 100 }, { t: "text", text: "HANDMADE STUDIO", font: "bebas", color: "#7c2d12", cx: 50, cy: 28, w: 84, h: 40, bend: 0.5, letterSpacing: 0.08 }, { t: "shape", shape: "star", fill: "#ea580c", cx: 50, cy: 54, w: 24, h: 24 }, { t: "text", text: "手作工作室", font: "serif", color: "#7c2d12", cx: 50, cy: 78, w: 54, h: 13 }] },
  { id: "team-number", name: "隊名背號", category: "標誌", items: [{ t: "text", text: "TIGERS", font: "abril", color: "#1d4ed8", cx: 50, cy: 20, w: 92, h: 36, bend: 0.22, letterSpacing: 0.04 }, { t: "text", text: "24", font: "abril", color: "#1d4ed8", strokeColor: "#fbbf24", strokeEm: 0.05, cx: 50, cy: 66, w: 90, h: 68 }] },
  { id: "big-slogan", name: "大字標語", category: "文字", items: [{ t: "text", text: "慢慢來\n比較快", font: "sans", color: "#111827", bold: true, lineHeight: 1.15, cx: 50, cy: 44, w: 92, h: 76 }, { t: "shape", shape: "rect", fill: "#b45309", cx: 50, cy: 90, w: 60, h: 4 }] },
  { id: "bubble-talk", name: "對話框", category: "文字", items: [{ t: "shape", shape: "bubble", fill: "#fef08a", strokeColor: "#1f2937", strokePct: 2, cx: 50, cy: 50, w: 96, h: 80 }, { t: "text", text: "今天也要\n好好吃飯", font: "hand", color: "#1f2937", cx: 50, cy: 41, w: 74, h: 44 }] },
  { id: "birthday", name: "生日快樂", category: "節日", items: [{ t: "shape", shape: "burst", fill: "#fda4af", cx: 50, cy: 50, w: 100, h: 100 }, { t: "text", text: "Happy Birthday", font: "lobster", color: "#ffffff", strokeColor: "#9f1239", strokeEm: 0.06, cx: 50, cy: 41, w: 72, h: 24 }, { t: "text", text: "生日快樂", font: "round", color: "#9f1239", cx: 50, cy: 64, w: 50, h: 16 }] },
  { id: "anniversary", name: "紀念日", category: "節日", items: [{ t: "slot", shape: "arch", cx: 50, cy: 38, w: 60, h: 76 }, { t: "text", text: "Our Day", font: "dancing", color: "#7c2d12", cx: 50, cy: 85, w: 60, h: 17 }, { t: "text", text: "2026.12.24", font: "serif", color: "#7c2d12", cx: 50, cy: 97, w: 36, h: 8 }] },
  { id: "polaroid", name: "拍立得", category: "照片", items: [{ t: "shape", shape: "rect", fill: "#ffffff", strokeColor: "#d1d5db", strokePct: 0.8, cx: 50, cy: 50, w: 78, h: 96, rot: 356 }, { t: "slot", shape: "rect", cx: 49.3, cy: 41, w: 68, h: 68, rot: 356 }, { t: "text", text: "旅行的一天", font: "hand", color: "#374151", cx: 52.6, cy: 87, w: 56, h: 13, rot: 356 }] },
];
