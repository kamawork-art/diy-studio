/** 記錄器：遮蔽 → 比對 → 寫進資料層。不用 Node 專用功能。 */
import { type Actor, type AuditStore, type Change, type EntityTypeConfig, type RedactOptions, diff, redact, toText } from './core.js';

export interface AuditConfig {
  store: AuditStore;
  /** 資料種類代號 → 設定，例如 { place: { label: '地點', fields: { name: '名稱' } } } */
  entityTypes: Record<string, EntityTypeConfig>;
  redact?: RedactOptions;
  /** 保留幾天（不設＝一直保留） */
  retentionDays?: number | null;
  now?: () => Date;
}

export interface RecordInput {
  actor: Actor;
  /** 做了什麼，例如「修改基本資料」 */
  action: string;
  /** 對哪筆資料：種類代號、編號、名稱；整批或不針對一筆資料時 id 可以是 null */
  entity: { type: string; id?: string | null; label?: string | null };
  before?: unknown;
  after?: unknown;
  /** 一行說明，例如「12 個地點改為已確認」 */
  summary?: string | null;
}

export interface Audit {
  config: AuditConfig;
  store: AuditStore;
  /** 記一筆；回傳紀錄編號。改前改後完全一樣、也沒有說明時不記，回傳 null */
  record(i: RecordInput): Promise<string | null>;
  /** 照保留期限刪舊紀錄；沒設期限時什麼都不做 */
  purgeExpired(): Promise<number>;
  /** 資料種類中文名稱 */
  typeLabel(type: string): string;
}

export function createAudit(config: AuditConfig): Audit {
  const now = config.now ?? (() => new Date());
  const max = config.redact?.maxLength ?? 500;
  const typeLabel = (t: string) => config.entityTypes[t]?.label ?? t;
  return {
    config,
    store: config.store,
    typeLabel,
    async record(i) {
      const tc = config.entityTypes[i.entity.type] ?? { label: i.entity.type };
      const ro = { ...config.redact, hide: tc.hide, mask: tc.mask, keep: tc.keep };
      const hasDiff = i.before !== undefined || i.after !== undefined;
      // 先用原始值找出哪些欄位有變，再記遮蔽後的值：密碼改了會記「（不記錄）→（不記錄）」，知道有改但看不到內容
      let changes: Change[] = [];
      if (hasDiff) {
        const rb = redact(i.before ?? null, '', ro);
        const ra = redact(i.after ?? null, '', ro);
        const shown = new Map(diff(rb, ra, tc.fields ?? {}, max).map((x) => [x.field, x]));
        const pick = (v: unknown, f: string) => toText(f ? (v as Record<string, unknown> | null)?.[f] : v, max);
        changes = diff(i.before ?? null, i.after ?? null, tc.fields ?? {}, max).map(
          (x) => shown.get(x.field) ?? { ...x, before: pick(rb, x.field), after: pick(ra, x.field) },
        );
      }
      const summary = toText(i.summary ?? null, max);
      if (hasDiff && !changes.length && !summary) return null;
      return config.store.insert({
        at: now().toISOString(),
        actorKind: i.actor.kind,
        actorId: i.actor.kind === 'user' ? i.actor.id : null,
        actorName: (i.actor.name || (i.actor.kind === 'password' ? '管理密碼' : '系統')).slice(0, 100),
        action: i.action.slice(0, 100),
        entityType: i.entity.type,
        entityId: i.entity.id ?? null,
        entityLabel: toText(i.entity.label ?? null, 200),
        summary,
        changes,
      });
    },
    async purgeExpired() {
      if (!config.retentionDays) return 0;
      return config.store.purge(new Date(now().getTime() - config.retentionDays * 86400000).toISOString());
    },
  };
}
