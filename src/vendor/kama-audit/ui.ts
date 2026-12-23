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
  return `<form class="card p-3 mb-3 au-filter" method="get" action="${e(o.path)}" role="search">
<div><label class="form-label" for="au-who">誰</label><select class="form-select" id="au-who" name="who"><option value="">全部</option>${who}</select></div>
<div><label class="form-label" for="au-type">資料種類</label><select class="form-select" id="au-type" name="type"><option value="">全部</option>${types}</select></div>
<div><label class="form-label" for="au-from">從</label><input class="form-control" type="date" id="au-from" name="from" value="${e(f.from)}"></div>
<div><label class="form-label" for="au-to">到</label><input class="form-control" type="date" id="au-to" name="to" value="${e(f.to)}"></div>
<div><label class="form-label" for="au-q">關鍵字</label><input class="form-control" id="au-q" name="q" maxlength="50" value="${e(f.q)}" placeholder="動作、資料名稱"></div>
<div class="au-btns"><button class="btn btn-primary">篩選</button><a class="btn btn-outline-secondary" href="${e(o.path)}">清除</a><a class="btn btn-outline-secondary" href="${e(o.path)}/export.csv${qs(f)}">匯出 CSV</a></div>
</form>`;
}

const DEFAULT_HELP = (days: number | null | undefined) => `<details class="au-help"><summary>📘 怎麼查操作紀錄</summary><ol>
<li>上面選「誰」「資料種類」或日期，按「篩選」。</li>
<li>左邊依日期列出，點一筆，右邊看改前 → 改後。</li>
<li>要給別人看或留底，按「匯出 CSV」（照目前的篩選條件，最多 10,000 筆）。</li>
</ol><p class="m-0">紀錄不能修改或刪除。用管理密碼做的記成「管理密碼」；密碼、金鑰不記，電話、Email 只留末幾碼。${days ? `超過 ${days} 天的紀錄會自動刪除。` : ''}</p></details>`;

export function auditPage(o: AuditViewOptions, d: { entries: AuditEntry[]; facets: AuditFacets; filter: FilterForm; selected: AuditEntry | null; nextBefore: string | null; total: number }) {
  const groups = new Map<string, AuditEntry[]>();
  for (const x of d.entries) {
    const k = day(x.at, o.timeZone);
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  const tree = [...groups]
    .map(
      ([k, list]) => `<details class="btree-group" open><summary><span class="btree-gname">${e(k)}</span><span class="btree-count">${list.length} 筆</span></summary><div class="btree-list">${list
        .map(
          (x) => `<a class="btree-item au-item${x.id === d.selected?.id ? ' on' : ''}" href="${e(o.path)}${e(qs(d.filter, { id: x.id }))}"><span class="au-l1"><span class="au-t">${hm(x.at, o.timeZone)}</span><span>${e(x.action)}</span></span><span class="au-l2">${e(x.actorName)}${x.entityLabel ? `・${e(x.entityLabel)}` : ''}</span></a>`,
        )
        .join('')}</div></details>`,
    )
    .join('');
  const more = d.nextBefore ? `<a class="btn btn-outline-secondary btn-sm w-100 mt-2" href="${e(o.path)}${e(qs(d.filter, { before: d.nextBefore }))}">更早的紀錄 ›</a>` : '';
  const left = `<aside class="btree card" aria-label="操作紀錄列表"><div class="btree-scroll">${tree || '<p class="muted m-0 p-2">沒有符合的紀錄。</p>'}${more}</div></aside>`;
  const right = d.selected
    ? `<a class="bback btn btn-outline-secondary btn-sm mb-2" href="${e(o.path)}${e(qs(d.filter))}">‹ 回列表</a>${auditDetail(o, d.selected)}`
    : `<div class="card p-3"><p class="m-0">點左邊一筆，看誰在什麼時候改了什麼。</p></div>`;
  return `<div class="d-flex flex-wrap align-items-center gap-2 mb-2"><h1 class="m-0">操作紀錄</h1><span class="btag okk">${d.total} 筆</span></div>
${o.help === null ? '' : (o.help ?? DEFAULT_HELP(o.retentionDays))}
${filterForm(o, d.facets, d.filter)}
<div class="bpane${d.selected ? ' sel' : ''}">${left}<section class="bdetail">${right}</section></div>`;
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
