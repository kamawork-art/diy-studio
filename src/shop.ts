import type { Db } from "./db.js";
import { checkLayers, summarizeBeads, type BeadCatalog, type BeadDesign, type BeadType, type Design, type Issue, type PrintDesign } from "../shared/diy-customizer/src/index.js";
import { DEFAULT_SHIPPING, type ShippingRules } from "../shared/shop-core/src/index.js";
import { cleanCustomConfig, customAssetIds, loadLib, priceCustom, type CustomConfig, type CustomDoc, type Lib } from "./blocks.js";
import { pickParts } from "./sets.js";
import { cleanBeadsConfig, cleanPrintConfig, type BeadsConfig, type PrintConfig } from "./product.js";

export type AnyDesign = Design | CustomDoc;

export interface Product {
  id: string;
  slug: string;
  name: string;
  mode: "print" | "beads" | "custom";
  summary: string;
  description: string;
  base_price: number;
  config: PrintConfig | BeadsConfig | CustomConfig;
  cover_file: string | null;
  active: boolean;
  sort: number;
  vendors: string[];
  /** 使用哪些素材庫（貼圖或串珠零件） */
  sets: string[];
  variants: Variant[];
}
export interface Variant {
  id: string;
  name: string;
  price_delta: number;
  stock: number | null;
  active: boolean;
}

/** 設定逐欄清理；積木商品另需材料庫（訂單快照則帶著自己的材料） */
export const cleanConfig = (mode: string, raw: any, lib?: Lib) => (mode === "print" ? cleanPrintConfig(raw) : mode === "custom" ? cleanCustomConfig(raw, lib ?? raw?.lib ?? { colors: [], parts: [] }) : cleanBeadsConfig(raw));

function toProduct(r: any, variants: Variant[], vendors: string[], lib?: Lib): Product {
  return {
    ...r,
    config: cleanConfig(r.mode, r.config, lib),
    variants,
    vendors,
  };
}

export async function getProduct(db: Db, key: { id?: string; slug?: string }, onlyActive = false): Promise<Product | null> {
  const r = await db.query(`SELECT * FROM ds_products WHERE ${key.id ? "id = $1" : "slug = $1"} ${onlyActive ? "AND active" : ""}`, [key.id ?? key.slug]);
  const p = r.rows[0];
  if (!p) return null;
  const [v, vd, lib] = await Promise.all([
    db.query("SELECT id, name, price_delta, stock, active FROM ds_variants WHERE product_id = $1 ORDER BY sort, name", [p.id]),
    db.query("SELECT vendor_id FROM ds_product_vendors WHERE product_id = $1", [p.id]),
    p.mode === "custom" ? loadLib(db) : undefined,
  ]);
  return toProduct(p, v.rows as Variant[], vd.rows.map((x) => x.vendor_id), lib);
}

export async function listProducts(db: Db, onlyActive: boolean): Promise<Product[]> {
  const r = await db.query(`SELECT * FROM ds_products ${onlyActive ? "WHERE active" : ""} ORDER BY sort, created_at`);
  const lib = r.rows.some((p) => p.mode === "custom") ? await loadLib(db) : undefined;
  const out: Product[] = [];
  for (const p of r.rows) {
    const v = await db.query("SELECT id, name, price_delta, stock, active FROM ds_variants WHERE product_id = $1 ORDER BY sort, name", [p.id]);
    const vd = await db.query("SELECT vendor_id FROM ds_product_vendors WHERE product_id = $1", [p.id]);
    out.push(toProduct(p, v.rows as Variant[], vd.rows.map((x) => x.vendor_id), lib));
  }
  return out;
}

export interface PartsRow {
  id: string;
  kind: string;
  name: string;
  length_mm: number;
  price: number;
  glyph: string | null;
  color: string | null;
  printable: boolean;
  stock: number | null;
  active: boolean;
  sort: number;
  sets: string[];
}

export async function listParts(db: Db, onlyActive = false): Promise<PartsRow[]> {
  const r = await db.query(`SELECT * FROM ds_bead_parts ${onlyActive ? "WHERE active" : ""} ORDER BY kind, sort, name`);
  return r.rows.map((x) => ({ ...x, length_mm: Number(x.length_mm) })) as PartsRow[];
}

export function catalogFrom(parts: PartsRow[]): BeadCatalog {
  const beads = new Map<string, BeadType>();
  const cords: BeadCatalog["cords"] = new Map();
  const clasps: BeadCatalog["clasps"] = new Map();
  for (const p of parts) {
    if (p.kind === "cord") cords.set(p.id, { id: p.id, name: p.name, priceTwd: p.price, active: p.active });
    else if (p.kind === "clasp") clasps.set(p.id, { id: p.id, name: p.name, lengthMm: p.length_mm, priceTwd: p.price, active: p.active });
    else
      beads.set(p.id, {
        id: p.id,
        name: p.name,
        lengthMm: p.length_mm,
        priceTwd: p.price,
        kind: p.kind as BeadType["kind"],
        glyph: p.glyph ?? undefined,
        color: p.color ?? undefined,
        printable: p.printable,
        stock: p.stock,
        active: p.active,
      });
  }
  return { beads, cords, clasps };
}

export interface Priced {
  unitPrice: number;
  issues: Issue[];
  beadSummary?: ReturnType<typeof summarizeBeads>;
}

/** 單價與檢查：金額一律在伺服器算 */
export async function priceDesign(db: Db, product: Product, design: AnyDesign, variantId: string | null): Promise<Priced> {
  const issues: Issue[] = [];
  let unit = product.base_price;
  if (product.variants.some((v) => v.active)) {
    const v = product.variants.find((x) => x.id === variantId && x.active);
    if (!v) issues.push({ level: "error", code: "variant_required", message: "請先選擇款式。" });
    else {
      unit += v.price_delta;
      if (v.stock !== null && v.stock <= 0) issues.push({ level: "error", code: "variant_out", message: `「${v.name}」已售完。` });
    }
  }
  if (design.mode === "custom" && product.mode === "custom") {
    const r = priceCustom(product.config as CustomConfig, design, unit);
    return { unitPrice: r.price, issues: [...issues, ...r.issues.map((i) => ({ level: i.level, code: i.code ?? "custom", message: i.message }))] };
  }
  if (design.mode === "print" && product.mode === "print") {
    const cfg = product.config as PrintConfig;
    let total = 0;
    for (const view of design.views) {
      const pv = cfg.views.find((x) => x.id === view.viewId);
      if (!pv) continue;
      total += view.layers.filter((l) => !l.hidden).length + (view.background ? 1 : 0);
      issues.push(...checkLayers(pv.printArea, view.layers).map((i) => ({ ...i, message: `${pv.name}：${i.message}` })));
    }
    if (total === 0) issues.push({ level: "error", code: "empty", message: "尚未加入任何圖片或文字。" });
    return { unitPrice: unit, issues };
  }
  if (design.mode === "beads" && product.mode === "beads") {
    const parts = pickParts(await listParts(db), product.sets);
    const s = summarizeBeads(design as BeadDesign, catalogFrom(parts), { ...(product.config as BeadsConfig), basePriceTwd: 0 });
    return { unitPrice: unit + s.priceTwd, issues: [...issues, ...s.issues], beadSummary: s };
  }
  return { unitPrice: unit, issues: [{ level: "error", code: "mode_mismatch", message: "設計稿與產品不相符。" }] };
}

export async function getSetting<T>(db: Db, key: string, dflt: T): Promise<T> {
  const r = await db.query("SELECT value FROM ds_settings WHERE key = $1", [key]);
  return r.rows[0] ? ({ ...dflt, ...r.rows[0].value } as T) : dflt;
}
/** 新增視角或配件時的快速名稱：打過的會記住，店家可刪除 */
export type ViewNames = { view: string[]; part: string[] };
export const viewNames = (db: Db) => getSetting<ViewNames>(db, "view_names", { view: ["背面", "右側", "左側"], part: ["吊牌", "包裝", "提袋"] });
export async function setSetting(db: Db, key: string, value: unknown) {
  await db.query("INSERT INTO ds_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [key, JSON.stringify(value)]);
}

export interface ShopInfo {
  name: string;
  serviceEmail: string;
  servicePhone: string;
  payHoursCvs: number;
  payDaysAtm: number;
  customNotice: string;
  contentNotice: string;
}
export const DEFAULT_SHOP: ShopInfo = {
  name: "DIY 工作室",
  serviceEmail: "",
  servicePhone: "",
  payHoursCvs: 72,
  payDaysAtm: 3,
  customNotice: "本商品依您的設計客製製作，製作後不適用七天鑑賞期（解除契約）。商品如有瑕疵或與設計不符，仍可聯絡客服處理。",
  contentNotice: "本人確認上傳之圖片與文字為本人創作或已取得授權，未侵害他人之著作權、商標或肖像，且不含違法內容；店家得拒絕製作違規之設計。",
};

export const shippingRules = (db: Db) => getSetting<ShippingRules>(db, "shipping", DEFAULT_SHIPPING);
export const shopInfo = (db: Db) => getSetting<ShopInfo>(db, "shop", DEFAULT_SHOP);

/** 所有出現在設計稿裡的檔案代號（下單時標成「用到」，不會被清除） */
export function designAssetIds(d: AnyDesign): string[] {
  if (d.mode === "custom") return customAssetIds(d);
  const ids: string[] = [];
  const layers = d.mode === "print" ? d.views.flatMap((v) => v.layers) : d.slots.flatMap((s) => s.charmLayers ?? []);
  for (const l of layers) {
    if (l.type === "image") ids.push(l.assetId, l.origAssetId ?? "");
    else if (l.type !== "shape") ids.push(l.rasterAssetId ?? "");
  }
  return [...new Set(ids.filter(Boolean))];
}

export interface StickerRow {
  id: string;
  name: string;
  category: string;
  file_id: string;
  active: boolean;
  sort: number;
  sets: string[];
  width: number | null;
  height: number | null;
}
export async function listStickers(db: Db, onlyActive = false): Promise<StickerRow[]> {
  const r = await db.query(`SELECT s.id, s.name, s.category, s.file_id, s.active, s.sort, s.sets, f.width, f.height FROM ds_stickers s JOIN ds_files f ON f.id = s.file_id ${onlyActive ? "WHERE s.active" : ""} ORDER BY s.category, s.sort, s.created_at`);
  return r.rows as StickerRow[];
}

export type { PrintDesign };
