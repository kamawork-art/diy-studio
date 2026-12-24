import type { App } from "./app.js";
import { cleanOutput, DEFAULT_OUTPUT, renderPrintFile, type VendorOutput } from "./render.js";
import { assemblySheet, cleanBeadDesign, cleanPrintDesign, type BeadCatalog, type Layer } from "../shared/diy-customizer/src/index.js";
import { cleanPrintConfig } from "./product.js";
import { catalogFrom, type PartsRow } from "./shop.js";
import { esc } from "./web.js";

export async function vendorOutput(app: App, vendorId: string | null): Promise<{ out: VendorOutput; name: string | null }> {
  if (!vendorId) return { out: DEFAULT_OUTPUT, name: null };
  const r = await app.db.query("SELECT name, output FROM ds_vendors WHERE id = $1", [vendorId]);
  return r.rows[0] ? { out: cleanOutput(r.rows[0].output), name: r.rows[0].name } : { out: DEFAULT_OUTPUT, name: null };
}

/**
 * 產生一個訂單項目的印刷檔（照下單當下的快照與廠商的輸出設定）。
 * 疊圖商品：每個有圖層的視角一個檔；串珠：有放圖片的吊牌各一個檔。回傳檔案清單。
 */
export async function generatePrintFiles(app: App, order: any, item: any): Promise<{ files: { label: string; id: string }[]; missing: number }> {
  const { out } = await vendorOutput(app, order.vendor_id);
  const load = async (id: string) => (await app.storage.load(id))?.data ?? null;
  const files: { label: string; id: string }[] = [];
  let missing = 0;
  const product = item.product_snapshot;
  if (product.mode === "print") {
    const cfg = cleanPrintConfig(product.config);
    const d = cleanPrintDesign(item.design_snapshot, product.id);
    for (const v of d?.views ?? []) {
      if (!v.layers.some((l) => !l.hidden) && !v.background) continue;
      const pv = cfg.views.find((x) => x.id === v.viewId);
      if (!pv) continue;
      const r = await renderPrintFile(pv.printArea, v.layers, load, out, v.background);
      missing += r.missing.length;
      const f = await app.storage.save({ kind: "print", mime: r.mime, data: r.data, width: r.width, height: r.height, used: true });
      files.push({ label: pv.name, id: f.id });
    }
  } else {
    const d = cleanBeadDesign(item.design_snapshot, product.id);
    const parts: PartsRow[] = item.parts_snapshot ?? [];
    let n = 0;
    for (const [i, s] of (d?.slots ?? []).entries()) {
      if (!s.charmLayers?.length) continue;
      n++;
      const part = parts.find((p) => p.id === s.beadId);
      // 吊牌印刷區：用零件長度當正方形邊長（mm）
      const side = Math.max(10, Number(part?.length_mm ?? 20));
      const area = { id: "charm", x: 0, y: 0, widthMm: side, heightMm: side, bleedMm: 1, minDpi: 150, printDpi: out.dpi, noPrintZones: [] };
      const r = await renderPrintFile(area, s.charmLayers as Layer[], load, out);
      missing += r.missing.length;
      const f = await app.storage.save({ kind: "print", mime: r.mime, data: r.data, width: r.width, height: r.height, used: true });
      files.push({ label: `第 ${i + 1} 顆吊牌`, id: f.id });
    }
    if (!n) return { files, missing };
  }
  await app.db.query("UPDATE ds_order_items SET print_file = $2, print_spec = $3 WHERE id = $1", [item.id, files[0]?.id ?? null, JSON.stringify({ files, output: out, at: new Date().toISOString() })]);
  return { files, missing };
}

function snapshotCatalog(parts: PartsRow[]): BeadCatalog {
  return catalogFrom(parts.map((p) => ({ ...p, length_mm: Number(p.length_mm), active: true })));
}

/** 串珠組裝單（HTML，可直接列印）或 CSV */
export async function assemblyFor(app: App, order: any, item: any, format: "html" | "csv"): Promise<{ type: string; body: string }> {
  const { out } = await vendorOutput(app, order.vendor_id);
  const d = cleanBeadDesign(item.design_snapshot, item.product_snapshot.id);
  if (!d) return { type: "text/plain; charset=utf-8", body: "此項目並非串珠商品。" };
  const parts: PartsRow[] = item.parts_snapshot ?? [];
  const cat = snapshotCatalog(parts);
  const sheet = assemblySheet(d, cat);
  const cord = parts.find((p) => p.id === d.cordId)?.name ?? "（未選擇）";
  const clasp = parts.find((p) => p.id === d.claspId)?.name ?? "（未選擇）";
  const cols = out.beadFields;
  const head: Record<string, string> = { position: "順序", name: "珠子", color: "顏色", glyph: "字", charm: "吊牌印圖" };
  const cell = (l: (typeof sheet.lines)[number], k: string) =>
    k === "position" ? String(l.position) : k === "name" ? l.name : k === "color" ? (l.color ?? "") : k === "glyph" ? (l.glyph ?? "") : l.hasPrintedCharm ? "有（印刷檔另附）" : "";
  if (format === "csv") {
    const safe = (v: string) => `"${(/^[=+\-@]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
    const rows = [cols.map((k) => head[k]!), ...sheet.lines.map((l) => cols.map((k) => cell(l, k)))];
    return { type: "text/csv; charset=utf-8", body: "\ufeff" + rows.map((r) => r.map(safe).join(",")).join("\r\n") };
  }
  return {
    type: "text/html; charset=utf-8",
    body: `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>組裝單 ${esc(order.order_no)}</title>
<link rel="stylesheet" href="/vendor/bootstrap/5.3.8/bootstrap.min.css"><body class="p-4">
<h1 class="h4">串珠組裝單｜訂單 ${esc(order.order_no)}</h1>
<p>商品：${esc(item.product_snapshot.name)}　數量：${item.qty}　手圍：${d.wristMm / 10} 公分　繩子：${esc(cord)}　扣頭：${esc(clasp)}</p>
<p class="small text-muted">請由扣頭一端起依序穿入，共 ${sheet.lines.length} 顆。</p>
<table class="table table-sm table-bordered"><thead><tr>${cols.map((k) => `<th>${head[k]}</th>`).join("")}</tr></thead><tbody>
${sheet.lines.map((l) => `<tr>${cols.map((k) => `<td>${esc(cell(l, k))}</td>`).join("")}</tr>`).join("")}</tbody></table>
<h2 class="h6 mt-4">備料（每件）</h2><ul>${sheet.counts.map((x) => `<li>${esc(x.name)} × ${x.count}</li>`).join("")}</ul>
<p class="small text-muted">列印請按 Ctrl＋P。</p></body></html>`,
  };
}
