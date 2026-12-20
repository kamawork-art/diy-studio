/** 匯出 CSV：一個欄位變更一列；開頭加 BOM 讓 Excel 認得中文；擋公式注入。 */
import { ACTOR_KIND_LABEL, type AuditEntry } from './core.js';

/** 台灣時間 2026-12-14 20:05:09 */
export function formatTime(iso: string, timeZone = 'Asia/Taipei'): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

export function csvCell(v: string | null | undefined): string {
  let s = v ?? '';
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CSV_HEADER = ['紀錄編號', '時間', '誰', '身分', '動作', '資料種類', '資料編號', '資料名稱', '說明', '欄位', '改前', '改後'];

export function toCsv(entries: AuditEntry[], o: { typeLabel?: (t: string) => string; timeZone?: string } = {}): string {
  const tl = o.typeLabel ?? ((t: string) => t);
  const lines = [CSV_HEADER.join(',')];
  for (const e of entries) {
    const head = [e.id, formatTime(e.at, o.timeZone), e.actorName, ACTOR_KIND_LABEL[e.actorKind], e.action, tl(e.entityType), e.entityId, e.entityLabel, e.summary];
    const changes = e.changes.length ? e.changes : [null];
    for (const c of changes) lines.push([...head, c ? c.label || c.field : '', c?.before ?? '', c?.after ?? ''].map((x) => csvCell(x)).join(','));
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}
