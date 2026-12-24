/** 畫面 HTML（Bootstrap 5.3.8＋kama-theme 的 class）：左邊列表（依日期分組）、右邊內容。版面 class 與 admin 模組相同（bpane／btree）。 */
import { ACTOR_KIND_LABEL, type AuditEntry, type AuditFacets, type AuditFilter } from './core.js';
import { formatTime } from './csv.js';

const e = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 系統沒有 admin 模組 ADMIN_CSS 或 layout 模組時，加這一段 */
export const AUDIT_CSS = `
.bpane{display:grid;grid-template-columns:340px minmax(0,1fr);gap:16px;align-items:start}.bdetail>.card{margin:0 0 1rem}
.btree{padding:12px;position:sticky;top:calc(var(--kama-topbar-h,56px) + 12px)}.btree-scroll{max-height:calc(100vh - var(--kama-topbar-h,56px) - 190px);overflow-y:auto;margin:0 -4px;padding:0 4px}
.btree-group{border-top:1px solid var(--kama-line,#e5e7eb)}.btree-group:first-child{border-top:0}
.btree-group>summary{display:flex;align-items:center;gap:8px;padding:10px 6px;cursor:pointer;list-style:none;font-weight:700;border-radius:8px}.btree-group>summary::-webkit-details-marker{display:none}
.btree-group>summary::before{content:'▸';color:var(--kama-muted,#6b7280);font-size:.75rem;transition:transform .15s}.btree-group[open]>summary::before{transform:rotate(90deg)}
.btree-gname{flex:1}.btree-count{font-size:.75rem;font-weight:500;color:var(--kama-muted,#6b7280)}
.btree-list{padding:0 0 8px 14px}.btree-item{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:7px 10px;border-radius:8px;color:var(--kama-ink,#111827);text-decoration:none;font-size:.9375rem}.btree-item:hover{background:var(--kama-surface-2,#f3f4f6)}
.btree-item.on{background:var(--kama-primary-subtle,#e7f1f0);color:var(--kama-primary-text,#0b5852);font-weight:700}
.bback{display:none}
.au-item{display:block;min-height:44px}.au-item .au-l1{display:flex;gap:8px;align-items:baseline}.au-item .au-t{color:var(--kama-muted,#6b7280);font-size:.8125rem;flex:none;font-variant-numeric:tabular-nums}
.au-item .au-l2{display:block;color:var(--kama-muted,#6b7280);font-size:.8125rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.au-filter{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;align-items:flex-end}.au-filter>div{flex:1 1 150px;min-width:0}.au-filter>.au-btns{flex:0 0 auto;display:flex;gap:8px}
.au-filter .form-control,.au-filter .form-select,.au-filter .btn{min-height:44px}
.au-diff{width:100%;table-layout:fixed}.au-diff td,.au-diff th{vertical-align:top;word-break:break-word;padding:6px 8px;border-top:1px solid var(--kama-line,#e5e7eb)}
.au-diff th{width:24%;font-weight:600}.au-old{color:#8a3b3b}.au-new{color:#245c3c}.au-null{color:var(--kama-muted,#6b7280)}
.au-help{margin:.75rem 0;border:1px solid var(--kama-primary-border,#c3dddb);background:var(--kama-primary-subtle,#e7f1f0);border-radius:var(--kama-radius,10px);padding:.5rem .875rem;font-size:.875rem}.au-help>summary{cursor:pointer;font-weight:700;color:var(--kama-primary-text,#0b5852)}.au-help ol{margin:.5rem 0 .25rem;padding-left:1.25rem}
@media(max-width:991.98px){.bpane{grid-template-columns:minmax(0,1fr)}.btree{position:static}.btree-scroll{max-height:none}.bpane.sel .btree{display:none}.bback{display:inline-flex}.bpane:not(.sel) .bdetail{display:none}}
`;

/** 1.0.1（使用者 12-24「這一頁早就該優化了吧」，模擬圖 RgyFpuKUScKKJgJzNuSmqn）：頁面自己帶的樣式（只作用在 .au-page 裡），系統沒加 AUDIT_CSS 也排得對 */
export const AUDIT_PAGE_CSS = `
.au-page .au-hd{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin:0 0 .5rem}.au-page .au-hd h1{margin:0}.au-page .au-hd .au-act{margin-left:auto;display:flex;gap:.5rem;flex-wrap:wrap}
.au-page .au-filter{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.6fr) minmax(0,1.4fr) auto;gap:.5rem;align-items:end;padding:.75rem;margin:0 0 .5rem}
.au-page .au-filter .form-label{font-size:.75rem;color:var(--kama-muted,#6b7280);margin:0 0 .125rem}
.au-page .au-filter .form-control,.au-page .au-filter .form-select,.au-page .au-filter .btn{min-height:44px}
.au-page .au-dates{display:flex;flex-wrap:wrap;gap:.375rem;align-items:center}.au-page .au-dates>input{flex:1 1 8.5rem;min-width:0;width:auto}.au-page .au-dates>span{color:var(--kama-muted,#6b7280)}
.au-page .au-btns{display:flex;gap:.5rem}
.au-page .au-chips{display:flex;flex-wrap:wrap;gap:.375rem;margin:0 0 .75rem}
.au-page .au-chip{display:inline-flex;align-items:center;gap:.375rem;min-height:32px;padding:0 .625rem;border-radius:999px;background:var(--kama-primary-subtle,#e7f1f0);color:var(--kama-primary-text,#0b5852);font-size:.8125rem;text-decoration:none}
.au-page .au-chip:hover{text-decoration:underline}
.au-page .bpane{grid-template-columns:minmax(0,4fr) minmax(0,6fr);gap:.75rem}
.au-page .btree,body .au-page aside.btree.card{padding:0;margin:0;position:static;overflow:hidden}.au-page .btree-scroll{max-height:none;overflow:visible;margin:0;padding:0}
.au-page .au-day{display:flex;justify-content:space-between;padding:.5rem .875rem;font-size:.8125rem;font-weight:700;color:var(--kama-muted,#6b7280);background:var(--kama-surface-2,#f8fafc);border-bottom:1px solid var(--kama-line,#e5e7eb)}
.au-page .au-item{display:block;padding:.625rem .875rem;border-bottom:1px solid var(--kama-line,#e5e7eb);border-left:3px solid transparent;color:var(--kama-ink,#111827);text-decoration:none;min-height:44px}
.au-page .au-item:hover{background:var(--kama-surface-2,#f3f4f6)}
.au-page .au-item.on{background:var(--kama-primary-subtle,#e7f1f0);border-left-color:var(--kama-primary,#0f766e)}.au-page .au-item.on .au-l1{font-weight:700}
.au-page .au-l1{display:flex;gap:.625rem;align-items:baseline}.au-page .au-t{color:var(--kama-muted,#6b7280);font-variant-numeric:tabular-nums;flex:none}
.au-page .au-l2{display:block;padding-left:3.125rem;color:var(--kama-muted,#6b7280);font-size:.8125rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.au-page .au-more{display:block;padding:.625rem;text-align:center}
.au-page .bdetail{position:sticky;top:calc(var(--kama-topbar-h,56px) + 12px)}
@media(max-width:991.98px){.au-page .au-filter{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.au-page .au-filter>.au-wide{grid-column:1/-1}.au-page .bpane{grid-template-columns:minmax(0,1fr)}.au-page .bdetail{position:static}}
`;
const WD = ['日', '一', '二', '三', '四', '五', '六'];
/** 「2026-12-24」→「12 月 24 日（四）」 */
const dayLabel = (k: string) => { const [y, m, d] = k.split('-').map(Number); const w = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay(); return `${m} 月 ${d} 日（${WD[w]}）`; };

export interface AuditViewOptions {
  /** 頁面網址，例如 /admin/audit */
  path: string;
  typeLabel: (t: string) => string;
  timeZone?: string;
  /** 資料種類 → 打開那筆資料的網址（選填） */
  entityUrl?: (type: string, id: string) => string | null;
  retentionDays?: number | null;
  /** 📘 教學（不給就用預設） */
  help?: string | null;
}

/** 篩選條件 → 網址參數（日期用 YYYY-MM-DD，台灣時間） */
export interface FilterForm {
  who?: string; // kind:id 或 kind:name
  type?: string;
  from?: string;
  to?: string;
  q?: string;
}

export function qs(f: FilterForm, extra: Record<string, string | undefined> = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...extra })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

const day = (iso: string, tz?: string) => formatTime(iso, tz).slice(0, 10);
const hm = (iso: string, tz?: string) => formatTime(iso, tz).slice(11, 16);

export const auditActorKey = (a: { kind: string; id: string | null; name: string }) => (a.id ? `${a.kind}:${a.id}` : `${a.kind}~${a.name}`);

function filterForm(o: AuditViewOptions, facets: AuditFacets, f: FilterForm) {
  const who = facets.actors
    .map((a) => `<option value="${e(auditActorKey(a))}"${f.who === auditActorKey(a) ? ' selected' : ''}>${e(a.name)}${a.kind === 'user' || a.name === ACTOR_KIND_LABEL[a.kind] ? '' : `（${ACTOR_KIND_LABEL[a.kind]}）`}・${a.count}</option>`)
    .join('');
  const types = facets.entityTypes.map((t) => `<option value="${e(t.type)}"${f.type === t.type ? ' selected' : ''}>${e(o.typeLabel(t.type))}・${t.count}</option>`).join('');
  // 1.0.1：一排排完（誰、資料種類、日期從～到、關鍵字、按鈕）；手機兩兩一排；匯出 CSV 移到標題列右邊
  const form = `<form class="card au-filter" method="get" action="${e(o.path)}" role="search">
<div><label class="form-label" for="au-who">誰</label><select class="form-select" id="au-who" name="who"><option value="">全部</option>${who}</select></div>
<div><label class="form-label" for="au-type">資料種類</label><select class="form-select" id="au-type" name="type"><option value="">全部</option>${types}</select></div>
<div class="au-wide"><label class="form-label" for="au-from">日期</label><div class="au-dates"><input class="form-control" type="date" id="au-from" name="from" value="${e(f.from)}" aria-label="從"><span>～</span><input class="form-control" type="date" id="au-to" name="to" value="${e(f.to)}" aria-label="到"></div></div>
<div class="au-wide"><label class="form-label" for="au-q">關鍵字</label><input class="form-control" id="au-q" name="q" maxlength="50" value="${e(f.q)}" placeholder="動作、資料名稱"></div>
<div class="au-btns au-wide"><button class="btn btn-primary">篩選</button><a class="btn btn-outline-secondary" href="${e(o.path)}">清除</a></div>
</form>`;
  // 套用中的篩選：小標籤，點了拿掉那一個
  const whoName = facets.actors.find((a) => auditActorKey(a) === f.who)?.name ?? f.who;
  const chips = ([['who', `誰：${whoName}`], ['type', `資料種類：${f.type ? o.typeLabel(f.type) : ''}`], ['from', `從 ${f.from}`], ['to', `到 ${f.to}`], ['q', `關鍵字：${f.q}`]] as const)
    .filter(([k]) => f[k])
    .map(([k, label]) => `<a class="au-chip" href="${e(o.path)}${e(qs({ ...f, [k]: undefined }))}" aria-label="拿掉篩選「${e(label)}」">${e(label)} <span aria-hidden="true">✕</span></a>`)
    .join('');
  return form + (chips ? `<div class="au-chips">${chips}</div>` : '');
}

const DEFAULT_HELP = (days: number | null | undefined) => `<details class="au-help"><summary>📘 怎麼查操作紀錄</summary><ol>
<li>上面選「誰」「資料種類」或日期，按「篩選」。</li>
<li>左邊依日期列出，點一筆，右邊看改前 → 改後。</li>
<li>要給別人看或留底，按「匯出 CSV」（照目前的篩選條件，最多 10,000 筆）。</li>
</ol><p class="m-0">紀錄不能修改或刪除。用管理密碼做的記成「管理密碼」；密碼、金鑰不記，電話、Email 只留末幾碼。${days ? `超過 ${days} 天的紀錄會自動刪除。` : ''}</p></details>`;

export function auditPage(o: AuditViewOptions, d: { entries: AuditEntry[]; facets: AuditFacets; filter: FilterForm; selected: AuditEntry | null; nextBefore: string | null; total: number }) {
  // 1.0.1：沒點的時候右邊預設顯示最新一筆（手機照舊先看清單）
  const sel = d.selected ?? d.entries[0] ?? null;
  const groups = new Map<string, AuditEntry[]>();
  for (const x of d.entries) {
    const k = day(x.at, o.timeZone);
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  const tree = [...groups]
    .map(
      ([k, list]) => `<div class="au-day"><span>${e(dayLabel(k))}</span><span>${list.length} 筆</span></div>${list
        .map(
          (x) => `<a class="au-item${x.id === sel?.id ? ' on' : ''}" href="${e(o.path)}${e(qs(d.filter, { id: x.id }))}"${x.id === sel?.id ? ' aria-current="true"' : ''}><span class="au-l1"><span class="au-t">${hm(x.at, o.timeZone)}</span><span>${e(x.action)}</span></span><span class="au-l2">${e(x.entityLabel || o.typeLabel(x.entityType))}・${e(x.actorName)}</span></a>`,
        )
        .join('')}`,
    )
    .join('');
  const more = d.nextBefore ? `<a class="au-more" href="${e(o.path)}${e(qs(d.filter, { before: d.nextBefore }))}">更早的紀錄 ›</a>` : '';
  const left = `<aside class="btree card" aria-label="操作紀錄列表"><div class="btree-scroll">${tree || '<p class="muted m-0 p-2">沒有符合的紀錄。</p>'}${more}</div></aside>`;
  const right = sel
    ? `${d.selected ? `<a class="bback btn btn-outline-secondary btn-sm mb-2" href="${e(o.path)}${e(qs(d.filter))}">‹ 回列表</a>` : ''}${auditDetail(o, sel)}`
    : `<div class="card p-3"><p class="m-0">沒有符合的紀錄。可以放寬篩選條件，或按「清除」看全部。</p></div>`;
  return `<style>${AUDIT_PAGE_CSS}</style><div class="au-page">
<div class="au-hd"><h1>操作紀錄</h1><span class="btag okk">共 ${d.total} 筆</span><div class="au-act"><a class="btn btn-outline-secondary" href="${e(o.path)}/export.csv${qs(d.filter)}">匯出 CSV</a></div></div>
${o.help === null ? '' : (o.help ?? DEFAULT_HELP(o.retentionDays))}
${filterForm(o, d.facets, d.filter)}
<div class="bpane${d.selected ? ' sel' : ''}">${left}<section class="bdetail" aria-label="這一筆的詳細">${right}</section></div></div>`;
}

const val = (v: string | null, cls: string) => (v === null ? '<span class="au-null">（空白）</span>' : `<span class="${cls}">${e(v)}</span>`);

export function auditDetail(o: AuditViewOptions, x: AuditEntry) {
  const link = x.entityId && o.entityUrl ? o.entityUrl(x.entityType, x.entityId) : null;
  const target = x.entityLabel ?? x.entityId ?? '（不限一筆）';
  const rows = x.changes
    .map((c) => `<tr><th scope="row">${e(c.label || c.field || '內容')}</th><td>${val(c.before, 'au-old')}</td><td>${val(c.after, 'au-new')}</td></tr>`)
    .join('');
  return `<div class="card p-3">
<h2 class="h5 mb-2">${e(x.action)}</h2>
<dl class="row mb-2 small">
<dt class="col-4 col-md-3">時間</dt><dd class="col-8 col-md-9">${e(formatTime(x.at, o.timeZone))}</dd>
<dt class="col-4 col-md-3">誰</dt><dd class="col-8 col-md-9">${e(x.actorName)}${x.actorKind === 'user' || x.actorName === ACTOR_KIND_LABEL[x.actorKind] ? '' : `（${ACTOR_KIND_LABEL[x.actorKind]}）`}</dd>
<dt class="col-4 col-md-3">資料</dt><dd class="col-8 col-md-9">${e(o.typeLabel(x.entityType))}・${link ? `<a href="${e(link)}">${e(target)}</a>` : e(target)}</dd>
${x.summary ? `<dt class="col-4 col-md-3">說明</dt><dd class="col-8 col-md-9">${e(x.summary)}</dd>` : ''}
<dt class="col-4 col-md-3">紀錄編號</dt><dd class="col-8 col-md-9">#${e(x.id)}</dd>
</dl>
${rows ? `<table class="au-diff"><thead><tr><th scope="col">欄位</th><th scope="col">改前</th><th scope="col">改後</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted m-0">這筆沒有欄位變更的細節。</p>'}
</div>`;
}

/** 網址參數 → 資料層查詢條件。日期是台灣時間（utcOffset 預設 +08:00）的整天 */
export function toFilter(f: FilterForm, utcOffset = '+08:00'): AuditFilter {
  const out: AuditFilter = {};
  if (f.who) {
    const m = /^(user|password|system)([:~])(.+)$/.exec(f.who);
    if (m) {
      out.actorKind = m[1] as AuditFilter['actorKind'];
      if (m[2] === ':') out.actorId = m[3];
      else out.actorName = m[3];
    }
  }
  if (f.type) out.entityType = f.type;
  const d = (s: string | undefined) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00${utcOffset}`)) ? new Date(`${s}T00:00:00${utcOffset}`) : null);
  const from = d(f.from);
  const to = d(f.to);
  if (from) out.from = from.toISOString();
  if (to) out.to = new Date(to.getTime() + 86400000).toISOString();
  if (f.q) out.q = f.q.slice(0, 50);
  return out;
}
