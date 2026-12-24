/**
 * 範例商品（疊圖模式）：白胚圖是自己畫的簡單示意圖（SVG，單位 mm），不是任何品牌的商品照。
 * 尺寸、可印範圍、售價都是先放的預設值，正式販售前要照廠商規格在後台改。
 * 正式系統（後台「加入範例商品」）和原型（prototype/build.ts）共用這一份。
 */
import { SAMPLE_STICKERS } from "./sample-stickers.js";

export interface SampleView {
  id: string;
  name: string;
  /** 白胚圖代表的實際寬高（mm） */
  w: number;
  h: number;
  /** 可印範圍（mm，從白胚左上角量） */
  area: { x: number; y: number; w: number; h: number };
  /** 禁印區（mm，從可印範圍左上角量） */
  zones?: { x: number; y: number; width: number; height: number }[];
  svg: string;
  /** 大尺寸商品（毛毯）不需要 300 dpi */
  minDpi?: number;
  printDpi?: number;
}
export interface SampleProduct {
  slug: string;
  name: string;
  summary: string;
  description: string;
  price: number;
  /** 商品頁說明設計方式的一句話 */
  how: string;
  variants: { name: string; delta: number }[];
  views: SampleView[];
}

const BG = "#f4efe6";
const LINE = "rgba(0,0,0,.14)";
const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${BG}"/>${body}</svg>`;

// ── 各商品的白胚示意圖 ──
const mug = (handleRight: boolean) =>
  wrap(
    140,
    120,
    `<g${handleRight ? "" : ' transform="translate(140 0) scale(-1 1)"'}><path d="M98 38 C134 38 134 92 98 92" fill="none" stroke="#e3e3e3" stroke-width="10" stroke-linecap="round"/><path d="M98 38 C134 38 134 92 98 92" fill="none" stroke="${LINE}" stroke-width="1"/><rect x="20" y="18" width="80" height="92" rx="8" fill="#fff" stroke="${LINE}" stroke-width="1.2"/><rect x="20" y="18" width="80" height="6" rx="3" fill="rgba(0,0,0,.05)"/></g>`,
  );
const tee = (back: boolean) =>
  wrap(
    560,
    640,
    `<path d="M190 40 C${back ? "230 62 330 62" : "230 92 330 92"} 370 40 L470 80 L540 205 L462 245 L440 205 L440 600 L120 600 L120 205 L98 245 L20 205 L90 80 Z" fill="#fff" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/><path d="M190 40 C${back ? "230 62 330 62" : "230 92 330 92"} 370 40" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="8" stroke-linecap="round"/>`,
  );
const hoodie = wrap(
  600,
  680,
  `<path d="M210 70 C230 10 370 10 390 70 C380 120 220 120 210 70 Z" fill="#e9e9ee" stroke="${LINE}" stroke-width="3"/><path d="M205 75 C250 125 350 125 395 75 L500 115 L575 330 L500 360 L460 250 L460 630 L140 630 L140 250 L100 360 L25 330 L100 115 Z" fill="#f3f3f6" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/><path d="M200 470 L400 470 L425 590 L175 590 Z" fill="rgba(0,0,0,.05)" stroke="${LINE}" stroke-width="2"/><path d="M270 118 L262 200 M330 118 L338 200" stroke="rgba(0,0,0,.3)" stroke-width="5" stroke-linecap="round"/><rect x="140" y="605" width="320" height="25" fill="rgba(0,0,0,.06)"/>`,
);
const phone = wrap(
  90,
  170,
  `<rect x="8" y="8" width="74" height="154" rx="12" fill="#fafafa" stroke="${LINE}" stroke-width="1"/><rect x="14" y="14" width="30" height="30" rx="8" fill="#dcdfe4" stroke="${LINE}" stroke-width=".8"/><circle cx="23" cy="23" r="5" fill="#9aa1ab"/><circle cx="35" cy="35" r="5" fill="#9aa1ab"/>`,
);
const pillow = wrap(480, 480, `<path d="M40 60 C140 30 340 30 440 60 C460 150 460 330 440 420 C340 450 140 450 40 420 C20 330 20 150 40 60 Z" fill="#fff" stroke="${LINE}" stroke-width="3"/>`);
const keychain = wrap(
  70,
  90,
  `<circle cx="35" cy="11" r="8" fill="none" stroke="#b9bcc2" stroke-width="2.5"/><rect x="32" y="17" width="6" height="9" rx="2" fill="#b9bcc2"/><rect x="8" y="25" width="54" height="58" rx="10" fill="#fff" stroke="#c9d3da" stroke-width="1.5"/><circle cx="35" cy="30" r="2" fill="${BG}" stroke="#c9d3da" stroke-width=".8"/>`,
);
const mousepad = wrap(280, 230, `<rect x="10" y="19" width="260" height="200" rx="14" fill="#2f2f33"/><rect x="10" y="15" width="260" height="200" rx="14" fill="#fff" stroke="${LINE}" stroke-width="1.5"/>`);
const coaster = wrap(120, 120, `<circle cx="60" cy="62" r="52" fill="#d9c7a3"/><circle cx="60" cy="60" r="52" fill="#fff" stroke="${LINE}" stroke-width="1"/>`);
const puzzle = wrap(
  310,
  220,
  `<rect x="10" y="10" width="290" height="200" rx="3" fill="#fff" stroke="${LINE}" stroke-width="1.5"/><g fill="none" stroke="rgba(0,0,0,.1)" stroke-width="1">${[82.5, 155, 227.5].map((x) => `<path d="M${x} 10 V70 q10 7 0 14 V136 q-10 7 0 14 V210"/>`).join("")}${[76.7, 143.3].map((y) => `<path d="M10 ${y} H70 q7 -10 14 0 H220 q7 10 14 0 H300"/>`).join("")}</g>`,
);
const pouch = wrap(
  240,
  130,
  `<rect x="10" y="24" width="220" height="96" rx="9" fill="#f3ead8" stroke="${LINE}" stroke-width="1.5"/><path d="M14 36 H226" stroke="#8a8f98" stroke-width="3" stroke-dasharray="3 2"/><rect x="200" y="30" width="20" height="12" rx="3" fill="#b9bcc2" stroke="${LINE}" stroke-width=".8"/>`,
);
const drawstring = wrap(
  320,
  420,
  `<path d="M70 60 C40 20 110 40 100 62 M250 60 C280 20 210 40 220 62" fill="none" stroke="#8a6f4d" stroke-width="5" stroke-linecap="round"/><path d="M70 55 C110 75 210 75 250 55 L262 85 C290 180 292 330 280 395 L40 395 C28 330 30 180 58 85 Z" fill="#f3ead8" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/><path d="M60 88 C110 104 210 104 260 88" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2" stroke-dasharray="6 5"/>`,
);
const apron = wrap(
  620,
  820,
  `<path d="M245 110 C250 20 370 20 375 110" fill="none" stroke="#c9b48f" stroke-width="12" stroke-linecap="round"/><path d="M130 330 L30 370 M490 330 L590 370" stroke="#c9b48f" stroke-width="12" stroke-linecap="round"/><path d="M230 100 L390 100 C400 230 440 300 500 330 L500 780 L120 780 L120 330 C180 300 220 230 230 100 Z" fill="#f3ead8" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/><rect x="210" y="520" width="200" height="150" rx="6" fill="rgba(0,0,0,.04)" stroke="${LINE}" stroke-width="2"/>`,
);

/** 商品封面：白胚上放一張範例貼圖，看得出成品的樣子（白胚本身仍保持空白） */
export function coverSvg(p: SampleProduct, index: number): string {
  const v = p.views[0]!;
  const side = Math.min(v.area.w, v.area.h) * 0.72;
  const art = SAMPLE_STICKERS[(index * 5 + 1) % SAMPLE_STICKERS.length]!.svg.replace("<svg ", `<svg x="${v.area.x + (v.area.w - side) / 2}" y="${v.area.y + (v.area.h - side) / 2}" `).replace('width="200" height="200"', `width="${side}" height="${side}"`);
  return v.svg.replace(/<\/svg>$/, `${art}</svg>`);
}

export const SAMPLE_PRODUCTS: SampleProduct[] = [
  {
    slug: "mug",
    name: "客製馬克杯",
    summary: "杯身兩面皆可印製，適合照片與短句",
    description: "陶瓷馬克杯，容量約 330 毫升。每面可印範圍約 6.4 × 7 公分，正面與背面可分別設計。",
    how: "可上傳圖片、加入貼圖或文字，於杯面拖曳、縮放、旋轉；正面與背面可分別設計。",
    price: 320,
    variants: [],
    views: [
      { id: "front", name: "正面", w: 140, h: 120, area: { x: 28, y: 30, w: 64, h: 70 }, svg: mug(true) },
      { id: "back", name: "背面", w: 140, h: 120, area: { x: 48, y: 30, w: 64, h: 70 }, svg: mug(false) },
    ],
  },
  {
    slug: "tshirt",
    name: "客製短袖 T 恤",
    summary: "胸前與背後皆可印製，提供四種尺寸",
    description: "純棉短袖 T 恤。可印範圍約 23 × 30 公分，正面與背面可分別設計。",
    how: "可上傳圖片、加入貼圖或文字，於衣面拖曳、縮放、旋轉；正面與背面可分別設計。",
    price: 490,
    variants: ["S", "M", "L", "XL"].map((name) => ({ name, delta: 0 })),
    views: [
      { id: "front", name: "正面", w: 560, h: 640, area: { x: 165, y: 150, w: 230, h: 300 }, svg: tee(false) },
      { id: "back", name: "背面", w: 560, h: 640, area: { x: 165, y: 120, w: 230, h: 300 }, svg: tee(true) },
    ],
  },
  {
    slug: "hoodie",
    name: "客製連帽上衣",
    summary: "胸前印製，口袋上方的位置最清楚",
    description: "刷毛連帽上衣。胸前可印範圍約 22 × 20 公分。",
    how: "可上傳圖片、加入貼圖或文字，於胸前拖曳、縮放、旋轉。",
    price: 890,
    variants: ["M", "L", "XL"].map((name) => ({ name, delta: 0 })),
    views: [{ id: "front", name: "正面", w: 600, h: 680, area: { x: 190, y: 230, w: 220, h: 200 }, svg: hoodie }],
  },
  {
    slug: "phone-case",
    name: "客製手機殼",
    summary: "整面印製，鏡頭位置自動避開",
    description: "防摔手機殼，整面可印。左上角鏡頭開孔處無法印製，設計時請避開。",
    how: "可上傳圖片、加入貼圖或文字，於殼面拖曳、縮放、旋轉；鏡頭位置無法印製。",
    price: 450,
    variants: [
      { name: "6.1 吋", delta: 0 },
      { name: "6.7 吋", delta: 30 },
    ],
    views: [{ id: "back", name: "背面", w: 90, h: 170, area: { x: 8, y: 8, w: 74, h: 154 }, zones: [{ x: 4, y: 4, width: 34, height: 34 }], svg: phone }],
  },
  {
    slug: "pillow",
    name: "客製抱枕",
    summary: "整面印製，適合大張照片",
    description: "方形抱枕，約 45 × 45 公分，含枕心。可印範圍約 38 × 38 公分。",
    how: "可上傳圖片、加入貼圖或文字，於枕面拖曳、縮放、旋轉。",
    price: 520,
    variants: [],
    views: [{ id: "front", name: "正面", w: 480, h: 480, area: { x: 50, y: 50, w: 380, h: 380 }, svg: pillow }],
  },
  {
    slug: "keychain",
    name: "客製壓克力鑰匙圈",
    summary: "小巧好攜帶，適合頭像與寵物照",
    description: "透明壓克力鑰匙圈，約 5.4 × 5.8 公分。可印範圍約 4.6 × 4.6 公分。",
    how: "可上傳圖片、加入貼圖或文字，於吊牌拖曳、縮放、旋轉。",
    price: 180,
    variants: [],
    views: [{ id: "front", name: "正面", w: 70, h: 90, area: { x: 12, y: 34, w: 46, h: 46 }, svg: keychain }],
  },
  {
    slug: "mousepad",
    name: "客製滑鼠墊",
    summary: "整面印製，桌面上的專屬風景",
    description: "橡膠底布面滑鼠墊，約 26 × 20 公分。可印範圍約 25 × 19 公分。",
    how: "可上傳圖片、加入貼圖或文字，於墊面拖曳、縮放、旋轉。",
    price: 280,
    variants: [],
    views: [{ id: "front", name: "正面", w: 280, h: 230, area: { x: 15, y: 20, w: 250, h: 190 }, svg: mousepad }],
  },
  {
    slug: "coaster",
    name: "客製杯墊",
    summary: "圓形吸水杯墊，可單片訂製",
    description: "圓形陶瓷吸水杯墊，直徑約 10 公分。可印範圍為中央約 7 × 7 公分。",
    how: "可上傳圖片、加入貼圖或文字，於杯墊中央拖曳、縮放、旋轉。",
    price: 150,
    variants: [],
    views: [{ id: "front", name: "正面", w: 120, h: 120, area: { x: 25, y: 25, w: 70, h: 70 }, svg: coaster }],
  },
  {
    slug: "puzzle",
    name: "客製拼圖",
    summary: "將照片製成拼圖，適合送禮",
    description: "紙質拼圖，約 29 × 20 公分，附收納盒。整面可印。",
    how: "可上傳圖片、加入貼圖或文字，於拼圖面拖曳、縮放、旋轉；建議使用橫式照片。",
    price: 420,
    variants: [
      { name: "40 片", delta: 0 },
      { name: "120 片", delta: 60 },
    ],
    views: [{ id: "front", name: "正面", w: 310, h: 220, area: { x: 10, y: 10, w: 290, h: 200 }, svg: puzzle }],
  },
  {
    slug: "pencil-case",
    name: "客製帆布筆袋",
    summary: "拉鍊筆袋，可印姓名與小圖案",
    description: "帆布拉鍊筆袋，約 22 × 9.5 公分。可印範圍約 18 × 6.5 公分。",
    how: "可上傳圖片、加入貼圖或文字，於袋面拖曳、縮放、旋轉。",
    price: 260,
    variants: [],
    views: [{ id: "front", name: "正面", w: 240, h: 130, area: { x: 30, y: 46, w: 180, h: 65 }, svg: pouch }],
  },
  {
    slug: "drawstring-bag",
    name: "客製束口袋",
    summary: "輕便收納袋，可印於袋身中央",
    description: "棉質束口袋，約 24 × 31 公分。可印範圍約 16 × 20 公分。",
    how: "可上傳圖片、加入貼圖或文字，於袋身拖曳、縮放、旋轉。",
    price: 290,
    variants: [],
    views: [{ id: "front", name: "正面", w: 320, h: 420, area: { x: 80, y: 140, w: 160, h: 200 }, svg: drawstring }],
  },
  {
    slug: "apron",
    name: "客製圍裙",
    summary: "胸前印製，適合店名與手繪圖案",
    description: "帆布工作圍裙，附口袋與可調頸帶。胸前可印範圍約 20 × 20 公分。",
    how: "可上傳圖片、加入貼圖或文字，於胸前拖曳、縮放、旋轉。",
    price: 480,
    variants: [],
    views: [{ id: "front", name: "正面", w: 620, h: 820, area: { x: 210, y: 240, w: 200, h: 200 }, svg: apron }],
  },
];
