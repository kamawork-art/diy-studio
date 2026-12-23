import type { BeadDesign, BeadType, Issue } from "./types.js";

/** 串珠商品的後台設定 */
export interface BeadProductConfig {
  basePriceTwd: number;
  /** 戴起來要比手圍多出的寬鬆度範圍（mm），由後台設定，不在程式裡猜 */
  easeMinMm: number;
  easeMaxMm: number;
  /** 珠子顆數上限（防止惡意送出巨大設計稿） */
  maxSlots: number;
  /** 可選手圍範圍（mm） */
  wristMinMm: number;
  wristMaxMm: number;
}

export interface BeadCatalog {
  beads: Map<string, BeadType>;
  cords: Map<string, { id: string; name: string; priceTwd: number; active: boolean }>;
  clasps: Map<string, { id: string; name: string; lengthMm: number; priceTwd: number; active: boolean }>;
}

export interface BeadSummary {
  /** 珠子＋扣頭總長（mm） */
  lengthMm: number;
  targetMinMm: number;
  targetMaxMm: number;
  /** 還差多少（負數＝太長多少） */
  shortByMm: number;
  priceTwd: number;
  issues: Issue[];
}

/** 計算長度、價格並檢查；金額一律由伺服器用這個函式重算，不信前端 */
export function summarizeBeads(design: BeadDesign, catalog: BeadCatalog, config: BeadProductConfig): BeadSummary {
  const issues: Issue[] = [];
  let length = 0;
  let price = config.basePriceTwd;

  const cord = catalog.cords.get(design.cordId);
  if (!cord || !cord.active) issues.push({ level: "error", code: "cord_unavailable", message: "所選繩子目前無法選擇，請改選其他繩子。" });
  else price += cord.priceTwd;

  const clasp = catalog.clasps.get(design.claspId);
  if (!clasp || !clasp.active) issues.push({ level: "error", code: "clasp_unavailable", message: "所選扣頭目前無法選擇，請改選其他扣頭。" });
  else {
    price += clasp.priceTwd;
    length += clasp.lengthMm;
  }

  if (design.wristMm < config.wristMinMm || design.wristMm > config.wristMaxMm) {
    issues.push({
      level: "error",
      code: "wrist_out_of_range",
      message: `手圍須介於 ${config.wristMinMm / 10}～${config.wristMaxMm / 10} 公分。`,
    });
  }

  if (design.slots.length === 0) issues.push({ level: "error", code: "empty", message: "尚未加入任何珠子。" });
  if (design.slots.length > config.maxSlots) {
    issues.push({ level: "error", code: "too_many_slots", message: `珠子數量上限為 ${config.maxSlots} 顆。` });
  }

  // 同一種珠子用了幾顆（檢查庫存用）
  const used = new Map<string, number>();
  design.slots.slice(0, config.maxSlots).forEach((slot) => {
    const bead = catalog.beads.get(slot.beadId);
    if (!bead || !bead.active) {
      issues.push({ level: "error", code: "bead_unavailable", message: "其中一顆珠子目前無法選擇，請更換。" });
      return;
    }
    length += bead.lengthMm;
    price += bead.priceTwd;
    used.set(bead.id, (used.get(bead.id) ?? 0) + 1);
    if (slot.charmLayers && slot.charmLayers.length > 0 && !bead.printable) {
      issues.push({ level: "error", code: "charm_not_printable", message: `「${bead.name}」無法放置圖片。` });
    }
  });

  for (const [id, count] of used) {
    const bead = catalog.beads.get(id)!;
    if (bead.stock !== null && count > bead.stock) {
      issues.push({ level: "error", code: "out_of_stock", message: `「${bead.name}」庫存僅剩 ${bead.stock} 顆，目前使用 ${count} 顆。` });
    }
  }

  const targetMin = design.wristMm + config.easeMinMm;
  const targetMax = design.wristMm + config.easeMaxMm;
  const shortBy = targetMin - length;
  if (design.slots.length > 0) {
    if (length < targetMin) {
      issues.push({ level: "error", code: "too_short", message: `長度尚差約 ${round1(targetMin - length)} mm，請再加入珠子。` });
    } else if (length > targetMax) {
      issues.push({ level: "error", code: "too_long", message: `長度超出約 ${round1(length - targetMax)} mm，請移除部分珠子。` });
    }
  }

  return { lengthMm: round1(length), targetMinMm: targetMin, targetMaxMm: targetMax, shortByMm: round1(shortBy), priceTwd: price, issues };
}

/**
 * 把一串字轉成字母珠。找不到對應字母珠的字回報在 missing，不會偷偷跳過。
 * 比對時英文不分大小寫（後台只需要建一套大寫字母珠）。
 */
export function textToLetterBeads(text: string, beads: Iterable<BeadType>): { beadIds: string[]; missing: string[] } {
  const byGlyph = new Map<string, string>();
  for (const b of beads) {
    if (b.kind === "letter" && b.glyph && b.active) byGlyph.set(b.glyph.toUpperCase(), b.id);
  }
  const beadIds: string[] = [];
  const missing: string[] = [];
  for (const ch of Array.from(text.trim())) {
    if (ch === " ") continue;
    const id = byGlyph.get(ch.toUpperCase());
    if (id) beadIds.push(id);
    else if (!missing.includes(ch)) missing.push(ch);
  }
  return { beadIds, missing };
}

export interface AssemblyLine {
  position: number;
  beadId: string;
  name: string;
  color: string | null;
  glyph: string | null;
  hasPrintedCharm: boolean;
}

/** 給廠商的組裝單：從扣頭一端開始的順序清單 */
export function assemblySheet(design: BeadDesign, catalog: BeadCatalog): { lines: AssemblyLine[]; counts: { beadId: string; name: string; count: number }[] } {
  const lines: AssemblyLine[] = design.slots.map((slot, i) => {
    const bead = catalog.beads.get(slot.beadId);
    return {
      position: i + 1,
      beadId: slot.beadId,
      name: bead?.name ?? "（已下架的珠子）",
      color: bead?.color ?? null,
      glyph: bead?.glyph ?? null,
      hasPrintedCharm: Boolean(slot.charmLayers && slot.charmLayers.length > 0),
    };
  });
  const counts = new Map<string, { beadId: string; name: string; count: number }>();
  for (const l of lines) {
    const c = counts.get(l.beadId) ?? { beadId: l.beadId, name: l.name, count: 0 };
    c.count++;
    counts.set(l.beadId, c);
  }
  return { lines, counts: [...counts.values()] };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
