/** SQL 資料層：只吃一個 `query(sql, params)`（`pg` 的 Pool.query、Neon、Supabase 的 PostgreSQL 都可以）。 */
import { type ActorKind, type AuditEntry, type AuditFacets, type AuditFilter, type AuditStore, type Change, clampLimit } from './core.js';
import { ANON_FLAG, PURGE_FLAG, auditTables } from './schema.js';

export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }>;

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

function row(r: Record<string, unknown>): AuditEntry {
  const ch = typeof r.changes === 'string' ? JSON.parse(r.changes) : r.changes;
  return {
    id: String(r.id),
    at: iso(r.at),
    actorKind: r.actor_kind as ActorKind,
    actorId: (r.actor_id as string | null) ?? null,
    actorName: String(r.actor_name),
    action: String(r.action),
    entityType: String(r.entity_type),
    entityId: (r.entity_id as string | null) ?? null,
    entityLabel: (r.entity_label as string | null) ?? null,
    summary: (r.summary as string | null) ?? null,
    changes: Array.isArray(ch) ? (ch as Change[]) : [],
  };
}

function where(f: AuditFilter) {
  const w: string[] = [];
  const p: unknown[] = [];
  const add = (sql: string, v: unknown) => (p.push(v), w.push(sql.replace('?', `$${p.length}`)));
  if (f.actorId) add('actor_id = ?', f.actorId);
  if (f.actorKind) add('actor_kind = ?', f.actorKind);
  if (f.actorName) add('actor_id IS NULL AND actor_name = ?', f.actorName);
  if (f.entityType) add('entity_type = ?', f.entityType);
  if (f.entityId) add('entity_id = ?', f.entityId);
  if (f.from) add('at >= ?', f.from);
  if (f.to) add('at < ?', f.to);
  if (f.beforeId && /^\d+$/.test(f.beforeId)) add('id < ?', f.beforeId);
  if (f.q) {
    p.push(`%${f.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
    const n = `$${p.length}`;
    w.push(`(action ILIKE ${n} OR entity_label ILIKE ${n} OR summary ILIKE ${n} OR actor_name ILIKE ${n})`);
  }
  return { w, p };
}

export function sqlAuditStore(o: { query: Query; prefix?: string }): AuditStore {
  const t = auditTables(o.prefix ?? '');
  const q = o.query;
  return {
    async insert(e) {
      const r = await q(
        `INSERT INTO ${t.entries} (at, actor_kind, actor_id, actor_name, action, entity_type, entity_id, entity_label, summary, changes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb) RETURNING id`,
        [e.at, e.actorKind, e.actorId, e.actorName, e.action, e.entityType, e.entityId, e.entityLabel, e.summary, JSON.stringify(e.changes)],
      );
      return String(r.rows[0].id);
    },
    async list(f: AuditFilter) {
      const { w, p } = where(f);
      p.push(clampLimit(f.limit));
      const r = await q(`SELECT * FROM ${t.entries}${w.length ? ` WHERE ${w.join(' AND ')}` : ''} ORDER BY id DESC LIMIT $${p.length}`, p);
      return r.rows.map(row);
    },
    async count(f: AuditFilter) {
      const { w, p } = where({ ...f, beforeId: undefined });
      const r = await q(`SELECT count(*)::int AS n FROM ${t.entries}${w.length ? ` WHERE ${w.join(' AND ')}` : ''}`, p);
      return Number(r.rows[0].n);
    },
    async get(id) {
      if (!/^\d+$/.test(id)) return null;
      const r = await q(`SELECT * FROM ${t.entries} WHERE id = $1`, [id]);
      return r.rows[0] ? row(r.rows[0]) : null;
    },
    async facets(): Promise<AuditFacets> {
      const a = await q(
        `SELECT actor_kind, actor_id, (array_agg(actor_name ORDER BY id DESC))[1] AS actor_name, count(*)::int AS n
         FROM ${t.entries} GROUP BY actor_kind, actor_id, CASE WHEN actor_id IS NULL THEN actor_name END ORDER BY n DESC LIMIT 200`,
      );
      const e = await q(`SELECT entity_type, count(*)::int AS n FROM ${t.entries} GROUP BY entity_type ORDER BY n DESC`);
      return {
        actors: a.rows.map((r) => ({ kind: r.actor_kind as ActorKind, id: (r.actor_id as string | null) ?? null, name: String(r.actor_name), count: Number(r.n) })),
        entityTypes: e.rows.map((r) => ({ type: String(r.entity_type), count: Number(r.n) })),
      };
    },
    async purge(before) {
      // set_config(…, true) 只在這一個指令（交易）裡有效，連線池不會帶到別的指令
      const r = await q(`WITH f AS (SELECT set_config('${PURGE_FLAG}', 'on', true) AS v) DELETE FROM ${t.entries} WHERE at < $1 AND (SELECT v FROM f) = 'on'`, [before]);
      return r.rowCount ?? 0;
    },
    async anonymizeActor(actorId, name) {
      const r = await q(
        `WITH f AS (SELECT set_config('${ANON_FLAG}', 'on', true) AS v) UPDATE ${t.entries} SET actor_name = $2 WHERE actor_id = $1 AND (SELECT v FROM f) = 'on'`,
        [actorId, name],
      );
      return r.rowCount ?? 0;
    },
  };
}
