import type { Db } from "./db.js";
import { esc } from "./web.js";

/**
 * 素材庫：貼圖與串珠零件各自分庫。
 * 「預設素材庫」一定存在、不能刪；另外可以獨立建立自己的素材庫。
 * 一個素材可以同時放在多個素材庫（資料只有一份，價格與庫存不會各算各的），商品再選要開放哪些素材庫。
 */
export type SetKind = "sticker" | "bead";
export const DEFAULT_SET = "default";
export const SET_KINDS: Record<SetKind, { table: string; path: string; item: string; unit: string }> = {
  sticker: { table: "ds_stickers", path: "/admin/stickers", item: "貼圖", unit: "張" },
  bead: { table: "ds_bead_parts", path: "/admin/beads", item: "零件", unit: "項" },
};
export interface AssetSet { id: string; name: string }

/** 疊圖與積木商品用貼圖，串珠商品用零件 */
export const setKindOf = (mode: string): SetKind => (mode === "beads" ? "bead" : "sticker");

export async function listSets(db: Pick<Db, "query">, kind: SetKind): Promise<AssetSet[]> {
  const r = await db.query("SELECT id, name FROM ds_sets WHERE kind = $1 ORDER BY created_at, id", [kind]);
  return [{ id: DEFAULT_SET, name: "預設素材庫" }, ...(r.rows as AssetSet[])];
}

/** 只留真的存在的素材庫 */
export const cleanSets = (sets: AssetSet[], raw: unknown): string[] => {
  const want = new Set(([] as unknown[]).concat(raw ?? []).map(String));
  return sets.filter((s) => want.has(s.id)).map((s) => s.id);
};

const inSets = (x: { sets: string[] }, sets: string[]) => x.sets.some((s) => sets.includes(s));
export const pickStickers = <T extends { sets: string[] }>(all: T[], sets: string[]): T[] => all.filter((x) => inSets(x, sets));
/** 繩子與扣頭是必選的：選用的素材庫裡沒有時，沿用預設素材庫的 */
export function pickParts<T extends { sets: string[]; kind: string; active: boolean }>(all: T[], sets: string[]): T[] {
  const out = pickStickers(all, sets);
  for (const k of ["cord", "clasp"]) if (!out.some((x) => x.kind === k && x.active)) out.push(...all.filter((x) => x.kind === k && x.sets.includes(DEFAULT_SET) && !out.includes(x)));
  return out;
}

/** 可複選的素材庫（素材屬於哪些、商品使用哪些，同一種控制項） */
export const setChips = (sets: AssetSet[], on: string[], name = "sets") =>
  `<div class="kama-chips" role="group">${sets.map((s) => `<label class="kama-chip fs-6"><input type="checkbox" name="${name}" value="${esc(s.id)}" ${on.includes(s.id) ? "checked" : ""}> <span>${esc(s.name)}</span></label>`).join("")}</div>`;
