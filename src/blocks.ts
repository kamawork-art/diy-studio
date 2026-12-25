import { readFileSync } from "node:fs";
import type { Db } from "./db.js";
import { FONTS } from "./product.js";
import { esc } from "./web.js";

/**
 * 積木組成的商品（mode "custom"）的伺服器端。
 * 畫圖、算價、製作單與欄位檢查直接用買家畫面的同一份程式（public/kinds.js、blocks.js），規則只有一套，前後台不會算出不同結果。
 * 那兩支是一般的瀏覽器腳本，這裡給它一個空的 window 來載入；vercel.json 的 includeFiles 會把檔案一起帶上正式站。
 */
export interface Pic { id: string; w: number; h: number; gain: number }
export interface LibItem { id: string; name: string; price: number; active: boolean; hex?: string; category?: string; mm?: number; color?: string; shape?: string; glyph?: string; img?: Pic }
export interface Lib { colors: LibItem[]; parts: LibItem[] }
export interface Box { x: number; y: number; w: number; h: number }
export interface Block { id: string; type: "layer" | "color" | "swap" | "option" | "art" | "place" | "engrave"; name: string; box?: Box; img?: Pic | null; opts?: { id: string; name: string; price: number; active?: boolean; img?: Pic | null }[]; colors?: string[]; parts?: string[]; shape?: string; [k: string]: unknown }
/** 一個視角或配件：自己的圖、尺寸與積木 */
export interface CustomView { widthMm: number; heightMm: number; img: Pic | null; blocks: Block[]; vid?: string; vname?: string; vkind?: "view" | "part"; sized?: boolean; auto?: boolean; vw?: number; addon?: boolean; price?: number }
/** 商品設定本身就是第一個視角；其餘視角在 more */
export interface CustomConfig extends CustomView { more?: CustomView[]; lib: Lib; sample: CustomDoc | null }
export interface Ras { id: string; f: number }
export interface CustomItem { id: string; b: string; x: number; y: number; rot: number; hide?: boolean; part?: string; t?: string; font?: string; c?: string; mm?: number; ras?: Ras; img?: string; w?: number; h?: number; stk?: string }
export interface CustomDoc { mode: "custom"; pick: Record<string, string>; text: Record<string, { t: string; font: string; c?: string; ras?: Ras }>; items: CustomItem[]; add?: string[] }
export interface CustomIssue { level: "error" | "warning"; message: string; code?: string }

const read = (f: string) => {
  try {
    return readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8");
  } catch {
    return readFileSync(`${process.cwd()}/public/${f}`, "utf8");
  }
};
const win: any = {};
for (const f of ["kinds.js", "blocks.js"]) new Function("window", "document", read(f))(win, {});
const K = win.DSKinds;
K.fontName = (id: string) => FONTS.find((f) => f.id === id)?.name;
export const B = win.DSBlocks;
const mode = K.EXT.modes.custom;
export const viewsOf = (cfg: CustomConfig): CustomView[] => B.viewsOf(cfg);
/** 實際要製作的視角與配件：買家沒加購的配件不算 */
export const chosenViews = (cfg: CustomConfig, d: CustomDoc | null): CustomView[] => B.chosen(cfg, d);
/** 已加購的配件名稱，顯示在購物車與訂單 */
export const addonNames = (cfg: CustomConfig, d: CustomDoc | null): string[] => chosenViews(cfg, d).filter((v) => B.isAdd(v)).map((v) => B.vname(v));
export const blocksOf = (cfg: CustomConfig): Block[] => B.blocksOf(cfg);
export const FONT_IDS = FONTS.map((f) => f.id);

// ───────── 材料庫 ─────────
const KIND = { colors: "color", parts: "part" } as const;
export type LibKind = keyof typeof KIND;
const toItem = (r: any): LibItem => ({ id: r.id, name: r.name, price: r.price, active: r.active, ...r.data });
export async function loadLib(db: Pick<Db, "query">): Promise<Lib> {
  const r = await db.query("SELECT id, kind, name, price, active, data FROM ds_lib ORDER BY sort, created_at, id");
  return { colors: r.rows.filter((x) => x.kind === "color").map(toItem), parts: r.rows.filter((x) => x.kind === "part").map(toItem) };
}
export async function saveLibItem(q: Db["query"], kind: LibKind, item: LibItem): Promise<void> {
  const { id, name, price, active, ...data } = item;
  await q(
    `INSERT INTO ds_lib (id, kind, name, price, active, data, sort) VALUES ($1,$2,$3,$4,$5,$6,(SELECT coalesce(max(sort),0)+1 FROM ds_lib))
     ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, price=EXCLUDED.price, active=EXCLUDED.active, data=EXCLUDED.data`,
    [id, KIND[kind], name, price, active, JSON.stringify(data)],
  );
}

// ───────── 設定與設計稿 ─────────
let n = 0;
const makeId = (p: string) => `${p}${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export function cleanCustomConfig(raw: any, lib: Lib): CustomConfig {
  const cfg = { ...B.cleanCfg(raw, { lib, id: makeId, fonts: FONT_IDS }), lib } as CustomConfig;
  cfg.sample = raw?.sample ? cleanCustomDoc(cfg, raw.sample) : null;
  return cfg;
}
/** 存進資料庫的樣子：材料只存代號，改價時所有商品一起變 */
export const storedConfig = ({ lib: _lib, ...rest }: CustomConfig) => rest;
/** 訂單快照：連同當下用到的材料一起存，之後改材料不影響舊訂單 */
export function snapshotConfig(cfg: CustomConfig): CustomConfig {
  const used = (k: LibKind) => cfg.lib[k].filter((x) => blocksOf(cfg).some((b) => (b[k] ?? []).includes(x.id)));
  return { ...cfg, sample: null, lib: { colors: used("colors"), parts: used("parts") } };
}
export const cleanCustomDoc = (cfg: CustomConfig, raw: unknown): CustomDoc => B.cleanDoc(cfg, raw, FONT_IDS);
export const emptyCustomDoc = (cfg: CustomConfig): CustomDoc => mode.empty(cfg);
export const customProblems = (cfg: CustomConfig): string[] => B.problems(cfg);
export function priceCustom(cfg: CustomConfig, doc: CustomDoc, base: number): { price: number; issues: CustomIssue[] } {
  const r = mode.price(cfg, doc, base) as { price: number; issues: CustomIssue[] };
  for (const name of B.retired(cfg, doc)) r.issues.push({ level: "error", code: "retired", message: `「${name}」所選的項目已停止提供，請重新選擇。` });
  const bad = customProblems(cfg);
  if (bad.length) r.issues.push({ level: "error", code: "not_ready", message: "此商品的設定尚未完成，暫時無法下單。" });
  return r;
}
export const customSheet = (cfg: CustomConfig, doc: CustomDoc): { rows: [string, string, number][]; notes: string[] } => mode.sheet(cfg, doc);
/** 完成示意圖：直接放進頁面的 SVG（字型由頁面載入，才會和買家看到的一樣） */
export const customSvg = (cfg: CustomConfig, doc: CustomDoc | null, label = "設計示意圖"): string => mode.svg(cfg, doc ?? emptyCustomDoc(cfg), { attrs: `role="img" aria-label="${esc(label)}"` });
/** 每個視角各一張，附名稱；只有一個視角時不加名稱 */
export const customSvgs = (cfg: CustomConfig, doc: CustomDoc | null, label = "完成示意圖"): string => {
  const vs = chosenViews(cfg, doc);
  if (viewsOf(cfg).length < 2) return customSvg(cfg, doc, label);
  return vs.map((v) => `<figure style="margin:0 0 1rem"><figcaption style="font-weight:700">${esc(B.vname(v))}</figcaption>${mode.svg(v, doc ?? emptyCustomDoc(cfg), { attrs: `role="img" aria-label="${esc(`${label}：${B.vname(v)}`)}"` })}</figure>`).join("");
};

/** 已加購的配件：購物車、訂單共用 */
export const addonLine = (mode: string, cfg: unknown, doc: unknown) => { const l = mode === "custom" ? addonNames(cfg as CustomConfig, doc as CustomDoc) : []; return l.length ? `<div class="small text-muted">加購：${esc(l.join("、"))}</div>` : ""; };
const visible = (cfg: CustomConfig, d: CustomDoc) => d.items.filter((i) => !i.hide && blocksOf(cfg).some((b) => b.id === i.b));
/** 還沒畫成圖的文字（印刷檔與刻字檔要用） */
export const missingRaster = (cfg: CustomConfig, d: CustomDoc) => visible(cfg, d).some((i) => i.t !== undefined && !i.ras) || Object.values(d.text).some((v) => !v.ras);
export const customAssetIds = (d: CustomDoc): string[] => [...new Set([...d.items.flatMap((i) => [i.img, i.ras?.id]), ...Object.values(d.text).map((v) => v.ras?.id)].filter((x): x is string => Boolean(x)))];

/** 圖的長寬以伺服器存的為準；並檢查每張圖都是本人上傳的（貼圖則須為店家的貼圖） */
export async function checkCustomAssets(db: Db, owner: string, d: CustomDoc): Promise<boolean> {
  const ids = customAssetIds(d);
  if (!ids.length) return true;
  const r = await db.query("SELECT id, owner, kind, width, height FROM ds_files WHERE id = ANY($1)", [ids]);
  const f = new Map(r.rows.map((x) => [x.id, x]));
  let ok = true;
  for (const i of d.items) {
    if (!i.img) continue;
    const x = f.get(i.img);
    if (!x || (i.stk ? x.kind !== "sticker" : x.owner !== owner || x.kind === "text_raster" || x.kind === "print")) ok = false;
    else if (x.width && x.height) Object.assign(i, { w: x.width, h: x.height });
  }
  for (const s of [...d.items.map((i) => i.ras), ...Object.values(d.text).map((v) => v.ras)]) if (s && (f.get(s.id)?.owner !== owner || f.get(s.id)?.kind !== "text_raster")) ok = false;
  return ok;
}

// ───────── 印刷檔：每個圖文區一張、每段刻字一張、每個自訂圖片配件一張 ─────────
export interface PrintPiece { label: string; widthMm: number; heightMm: number; layers: { assetId: string; cx: number; cy: number; w: number; h: number; rot: number }[] }
export async function printPieces(cfg: CustomConfig, d: CustomDoc, sizeOf: (id: string) => Promise<{ width: number; height: number } | null>): Promise<PrintPiece[]> {
  const out: PrintPiece[] = [];
  const text = async (r: Ras | undefined, mm: number) => {
    const s = r ? await sizeOf(r.id) : null;
    return r && s ? { assetId: r.id, w: (s.width / r.f) * mm, h: (s.height / r.f) * mm } : { assetId: r?.id ?? "", w: mm, h: mm };
  };
  const many = viewsOf(cfg).length > 1;
  for (const v of chosenViews(cfg, d)) for (const b of v.blocks) {
    if (!b.box) continue;
    const at = many ? `${B.vname(v)}・` : "";
    const { x, y, w, h } = b.box;
    const list = visible(cfg, d).filter((i) => i.b === b.id);
    if (b.type === "art" && list.length) {
      const layers = [];
      for (const i of list) layers.push({ ...(i.t !== undefined ? await text(i.ras, i.mm!) : { assetId: i.img!, ...B.dim(i) }), cx: i.x - x, cy: i.y - y, rot: i.rot });
      out.push({ label: `${at}${b.name}`, widthMm: w, heightMm: h, layers });
    }
    if (b.type === "engrave" && d.text[b.id]) {
      const t = d.text[b.id]!;
      out.push({ label: `${at}${b.name}（${B.craftOf(b, t)?.name ?? "文字"}）`, widthMm: w, heightMm: h, layers: [{ ...(await text(t.ras, B.engraveOf(cfg, b, t).mm)), cx: w / 2, cy: h / 2, rot: 0 }] });
    }
    if (b.type === "place") {
      let k = 0;
      for (const i of list) if (i.img) { const s = B.dim(i); out.push({ label: `${at}${b.name}圖片 ${++k}`, widthMm: s.w, heightMm: s.h, layers: [{ assetId: i.img, w: s.w, h: s.h, cx: s.w / 2, cy: s.h / 2, rot: 0 }] }); }
    }
  }
  return out;
}
