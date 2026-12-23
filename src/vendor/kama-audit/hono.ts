/** Hono 轉接：後台「操作紀錄」頁與 CSV 匯出。只有 GET，沒有修改或刪除的路由。權限由系統自己的中介層擋。 */
import type { Context, Hono } from 'hono';
import type { Audit } from './audit.js';
import { toCsv } from './csv.js';
import { type AuditViewOptions, type FilterForm, auditPage, toFilter } from './ui.js';

export interface AuditRoutesOptions {
  audit: Audit;
  /** 預設 /admin/audit */
  path?: string;
  /** 系統自己的後台外框（頂列、底部連結區） */
  page: (c: Context<any>, title: string, body: string) => Response | Promise<Response>;
  entityUrl?: AuditViewOptions['entityUrl'];
  help?: AuditViewOptions['help'];
  timeZone?: string;
  /** 日期篩選用的時區差，預設 +08:00 */
  utcOffset?: string;
  /** 一頁幾筆（預設 100） */
  pageSize?: number;
  /** CSV 最多幾筆（預設 10,000） */
  exportLimit?: number;
}

const formOf = (c: Context<any>): FilterForm => {
  const g = (k: string) => (c.req.query(k) ?? '').trim().slice(0, 200) || undefined;
  return { who: g('who'), type: g('type'), from: g('from'), to: g('to'), q: g('q') };
};

export function mountAudit(app: Hono<any>, o: AuditRoutesOptions) {
  const path = o.path ?? '/admin/audit';
  const size = o.pageSize ?? 100;
  const view: AuditViewOptions = {
    path,
    typeLabel: o.audit.typeLabel,
    timeZone: o.timeZone,
    entityUrl: o.entityUrl,
    retentionDays: o.audit.config.retentionDays ?? null,
    help: o.help,
  };

  app.get(`${path}/export.csv`, async (c) => {
    const form = formOf(c);
    const list = await o.audit.store.list({ ...toFilter(form, o.utcOffset), limit: o.exportLimit ?? 10000 });
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const name = `操作紀錄-${stamp}.csv`;
    return new Response(toCsv(list, { typeLabel: o.audit.typeLabel, timeZone: o.timeZone }), {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="audit-${stamp}.csv"; filename*=UTF-8''${encodeURIComponent(name)}`,
        'cache-control': 'no-store',
      },
    });
  });

  app.get(path, async (c) => {
    const form = formOf(c);
    const f = toFilter(form, o.utcOffset);
    const before = c.req.query('before');
    const id = c.req.query('id');
    const [rows, total, facets, selected] = await Promise.all([
      o.audit.store.list({ ...f, beforeId: before && /^\d+$/.test(before) ? before : undefined, limit: size + 1 }),
      o.audit.store.count(f),
      o.audit.store.facets(),
      id ? o.audit.store.get(id) : Promise.resolve(null),
    ]);
    const entries = rows.slice(0, size);
    const nextBefore = rows.length > size ? entries[entries.length - 1].id : null;
    return o.page(c, '操作紀錄', auditPage(view, { entries, facets, filter: form, selected, nextBefore, total }));
  });
}
