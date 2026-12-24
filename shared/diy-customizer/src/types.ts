/**
 * diy-customizer 設計稿格式（正本）。
 * 設計稿是唯一正本：預覽圖、印刷檔、串珠組裝單都由它重新產生。
 * 長度單位一律 mm，角度單位一律「度」，金額一律新台幣整數元。
 */

export const DESIGN_SCHEMA_VERSION = 1;

/** 一個產品視角上的可印刷區域（後台設定）。座標原點是白胚圖左上角，單位 mm。 */
export interface PrintArea {
  id: string;
  /** 可印刷區在白胚上的位置與大小（mm） */
  x: number;
  y: number;
  widthMm: number;
  heightMm: number;
  /** 出血（mm），印刷檔四邊各多出這麼多 */
  bleedMm: number;
  /** 建議最低解析度，低於會警告（預設 150） */
  minDpi: number;
  /** 印刷用解析度（預設 300） */
  printDpi: number;
  /** 禁印區（相對於印刷區左上角，mm） */
  noPrintZones: Rect[];
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayerBase {
  id: string;
  /** 圖層中心點，相對於印刷區左上角（mm） */
  cx: number;
  cy: number;
  /** 圖層在印刷區上的實際寬高（mm，已含縮放） */
  widthMm: number;
  heightMm: number;
  /** 順時針旋轉角度 */
  rotationDeg: number;
  flipX: boolean;
  flipY: boolean;
  /** 0～1 */
  opacity: number;
  /** 買家暫時關閉的圖層：保留在設計稿，但不顯示、不檢查、不印製 */
  hidden?: boolean;
}

export interface ImageLayer extends LayerBase {
  type: "image";
  /** 上傳或素材庫的檔案代號（不是網址） */
  assetId: string;
  /** 原圖像素尺寸，用來算有效解析度 */
  pixelWidth: number;
  pixelHeight: number;
  filters: ImageFilter[];
  /** 裁切範圍（相對原圖的比例 0～1）；沒有就是整張 */
  crop?: Rect;
  /** 照片外形（shapes.ts 的代號） */
  mask?: string;
  /** 照片外框（畫在外形內側） */
  borderColor?: string;
  borderMm?: number;
  tile?: Tile;
  /** 去背過的圖：這裡記去背前的原圖（還原筆刷、還原成沒去背用）；印刷檔只用 assetId */
  origAssetId?: string;
}

export type ImageFilter =
  | { kind: "grayscale" }
  | { kind: "sepia" }
  | { kind: "brightness"; value: number }
  | { kind: "contrast"; value: number }
  | { kind: "saturation"; value: number };

/** 重複鋪滿整個可印範圍 */
export interface Tile {
  style: "grid" | "brick" | "half" | "mirror";
  gapMm: number;
}

export interface ShapeLayer extends LayerBase {
  type: "shape";
  shape: string;
  fill: string | null;
  borderColor?: string;
  borderMm?: number;
  tile?: Tile;
  /** 版型裡等買家放照片的位置；沒放就不能下單 */
  slot?: boolean;
}

/** QR code：瀏覽器依印刷解析度畫好再上傳（rasterAssetId） */
export interface QrLayer extends LayerBase {
  type: "qr";
  text: string;
  color: string;
  bg: string | null;
  rasterAssetId?: string;
}

export interface TextLayer extends LayerBase {
  type: "text";
  text: string;
  fontId: string;
  color: string;
  strokeColor: string | null;
  /** 以下單位都是「字級的倍數」，縮放時效果跟著等比 */
  strokeEm: number;
  shadowColor?: string;
  shadowEm?: number;
  letterSpacing?: number;
  lineHeight?: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
  /** 直排或沿弧排列 */
  arrange: "horizontal" | "vertical" | "arc";
  /** 弧形時的彎曲程度（-1～1，0 是直線） */
  arcBend: number;
  /** 加入購物車時，瀏覽器依印刷解析度把文字畫成透明 PNG 上傳（伺服器沒有中文字型，印刷檔用這張） */
  rasterAssetId?: string;
}

export type Layer = ImageLayer | TextLayer | ShapeLayer | QrLayer;

/** 疊圖模式（帆布袋等平面印刷）：每個視角一組圖層 */
export interface PrintDesign {
  schemaVersion: number;
  mode: "print";
  productId: string;
  views: { viewId: string; printAreaId: string; layers: Layer[]; /** 整個可印範圍的底色 */ background?: string }[];
}

/** 串珠模式 */
export interface BeadType {
  id: string;
  name: string;
  /** 珠子沿著線方向的長度（mm），圓珠就是直徑 */
  lengthMm: number;
  priceTwd: number;
  kind: "bead" | "letter" | "spacer" | "charm";
  /** 字母珠代表的字（kind=letter 時必填） */
  glyph?: string;
  color?: string;
  /** 吊牌是否可以上傳圖片（要印刷） */
  printable?: boolean;
  /** null 表示不限量 */
  stock: number | null;
  active: boolean;
}

export interface BeadSlot {
  beadId: string;
  /** 可印刷吊牌上的圖片設計（走疊圖模式的圖層） */
  charmLayers?: Layer[];
}

export interface BeadDesign {
  schemaVersion: number;
  mode: "beads";
  productId: string;
  cordId: string;
  claspId: string;
  /** 買家的手圍（mm） */
  wristMm: number;
  /** 依序從扣頭一端開始 */
  slots: BeadSlot[];
}

export type Design = PrintDesign | BeadDesign;

/** 給買家看的警告（不擋送出）與錯誤（擋送出） */
export interface Issue {
  level: "warning" | "error";
  code: string;
  message: string;
  layerId?: string;
}
