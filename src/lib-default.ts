import type { Lib } from "./blocks.js";
import { KIND_PRODUCTS } from "./sample-kinds.js";

/** 材料庫的起始內容（原型與正式站共用）：18 色，配件取自奶油膠商品 */
const COLORS = [["原白", "#ffffff"], ["奶油", "#f7e8c8"], ["淺灰", "#c4c7ca"], ["深灰", "#6b7075"], ["黑", "#292524"], ["粉紅", "#f5a3b7"], ["紅", "#d5322d"], ["橘", "#ef8431"], ["黃", "#f7cf46"], ["綠", "#3f9a4f"], ["墨綠", "#1f5a41"], ["薄荷", "#8fd6c1"], ["天藍", "#8ecbf0"], ["藍", "#2f74c0"], ["深藍", "#233b75"], ["淺紫", "#c7aee6"], ["棕", "#8a5a34"], ["金", "#c9992b"]] as const;
const parts = (KIND_PRODUCTS as any[]).find((p) => p.id === "cream-case").cfg.parts as any[];
export const DEFAULT_LIB: Lib = {
  colors: COLORS.map(([name, hex], i) => ({ id: `lc${i}`, name, hex, price: 0, active: true })),
  parts: parts.map(({ stock: _s, ...x }) => ({ ...x, id: `lp-${x.id}`, active: x.active !== false })),
};
