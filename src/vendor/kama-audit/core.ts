/** 純邏輯：型別、誰做的、遮蔽金鑰與個資、改前 → 改後比對。不用 Node 專用功能。 */

export const AUDIT_VERSION = '1.0.1';

/** 誰做的：用自己帳號（user）、管理密碼救急（password）、系統自動（system） */
export type ActorKind = 'user' | 'password' | 'system';
export interface Actor {
  kind: ActorKind;
  id: string | null;
  name: string;
}
export const PASSWORD_NAME = '管理密碼';
export const userActor = (id: string, name: string): Actor => ({ kind: 'user', id, name: name.trim() || id });
export const passwordActor = (): Actor => ({ kind: 'password', id: null, name: PASSWORD_NAME });
export const systemActor = (name = '系統'): Actor => ({ kind: 'system', id: null, name });
export const ACTOR_KIND_LABEL: Record<ActorKind, string> = { user: '帳號', password: '管理密碼', system: '系統' };

/** 一個欄位的改前 → 改後（值已遮蔽、已轉成文字） */
export interface Change {
  field: string;
  label: string;
  before: string | null;
  after: string | null;
}

/** 資料表裡的一筆紀錄 */
export interface AuditEntry {
  id: string;
  at: string; // ISO 時間
  actorKind: ActorKind;
  actorId: string | null;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string | null;
  summary: string | null;
  changes: Change[];
}
export type NewAuditEntry = Omit<AuditEntry, 'id'>;

/** 資料種類設定：中文名稱、欄位中文名稱、這種資料額外要遮蔽的欄位 */
export interface EntityTypeConfig {
  label: string;
  fields?: Record<string, string>;
  /** 整個值都不記（例如備註全文） */
  hide?: string[];
  /** 只記末幾碼（例如電話） */
  mask?: string[];
  /** 名稱像個資但其實是公開資訊、要照實記的欄位（例如店家地址、店家電話） */
  keep?: string[];
}

export interface RedactOptions {
  /** 名稱符合就整個不記（預設：密碼、金鑰、權杖、cookie、憑證…） */
  secretKey?: RegExp;
  /** 名稱符合就只留末幾碼（預設：電話、Email、地址、身分證、LINE 使用者編號…） */
  piiKey?: RegExp;
  /** 個資留末幾碼（預設 4） */
  keepLast?: number;
  /** 一個值最多記幾個字（預設 500） */
  maxLength?: number;
}

export const HIDDEN = '（不記錄）';
const DEFAULT_SECRET = /password|passwd|^pass$|secret|token|api[_-]?key|^auth$|authorization|cookie|credential|private[_-]?key|session|^otp$|_otp$|^pin$|pin_?code|hash/i;
const DEFAULT_PII = /phone|mobile|^tel$|telephone|e-?mail|address|^addr|id_?number|national_?id|identity|passport|line_?user|birthday|birth_?date|bank|account_?no/i;
/** 值本身看起來就是權杖：JWT、Bearer、很長的十六進位或 base64 */
const SECRET_VALUE = /^(Bearer\s+\S+|eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]+|[A-Fa-f0-9]{32,}|[A-Za-z0-9+/_-]{40,}={0,2})$/;

/** 只留末幾碼：0912345678 → •••5678；Email 只留網域前一碼 */
export function maskTail(value: string, keepLast = 4): string {
  const s = value.trim();
  if (!s) return s;
  const at = s.indexOf('@');
  if (at > 0) return `${s[0]}•••@${s.slice(at + 1)}`;
  if (s.length <= keepLast) return '•'.repeat(s.length);
  return `•••${s.slice(-keepLast)}`;
}

/** 轉成要記的文字（物件、陣列轉 JSON；過長截斷） */
export function toText(v: unknown, maxLength = 500): string | null {
  if (v === null || v === undefined || v === '') return null;
  let s: string;
  if (typeof v === 'string') s = v;
  else if (typeof v === 'number' || typeof v === 'bigint') s = String(v);
  else if (typeof v === 'boolean') s = v ? '是' : '否';
  else if (v instanceof Date) s = v.toISOString();
  else s = JSON.stringify(v);
  return s.length > maxLength ? `${s.slice(0, maxLength)}…（共 ${s.length} 字）` : s;
}

/** 依欄位名稱與值遮蔽；物件和陣列會往下找 */
export function redact(value: unknown, key = '', o: RedactOptions & { hide?: string[]; mask?: string[]; keep?: string[] } = {}): unknown {
  const secret = o.secretKey ?? DEFAULT_SECRET;
  const pii = o.piiKey ?? DEFAULT_PII;
  if (key && (o.hide?.includes(key) || secret.test(key))) return value === null || value === undefined || value === '' ? value : HIDDEN;
  if (Array.isArray(value)) return value.map((x) => redact(x, '', { ...o, hide: undefined, mask: undefined, keep: undefined }));
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    // 資料種類指定的 hide／mask 只看最上層欄位
    const child = key ? { ...o, hide: undefined, mask: undefined, keep: undefined } : o;
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = redact(v, k, child);
    return out;
  }
  if (typeof value === 'string') {
    if (SECRET_VALUE.test(value.trim())) return HIDDEN;
    if (key && (o.mask?.includes(key) || (pii.test(key) && !o.keep?.includes(key)))) return maskTail(value, o.keepLast ?? 4);
  }
  return value;
}

const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * 比對改前 → 改後，只留有變的欄位。
 * - 兩邊都是物件：逐欄比（新增時改前是 null、刪除時改後是 null）。
 * - 其他：整個值當成一個欄位（欄位名稱空白）。
 * 傳進來前先 `redact`。
 */
export function diff(before: unknown, after: unknown, fields: Record<string, string> = {}, maxLength = 500): Change[] {
  const label = (f: string) => fields[f] ?? f;
  if ((isPlain(before) || before == null) && (isPlain(after) || after == null) && (before != null || after != null)) {
    const b = (before ?? {}) as Record<string, unknown>;
    const a = (after ?? {}) as Record<string, unknown>;
    const keys = [...new Set([...Object.keys(fields).filter((k) => k in b || k in a), ...Object.keys(b), ...Object.keys(a)])];
    return keys
      .filter((k) => !same(b[k], a[k]))
      .map((k) => ({ field: k, label: label(k), before: toText(b[k], maxLength), after: toText(a[k], maxLength) }));
  }
  if (same(before, after)) return [];
  return [{ field: '', label: '', before: toText(before, maxLength), after: toText(after, maxLength) }];
}

/** 查詢條件 */
export interface AuditFilter {
  actorId?: string;
  actorKind?: ActorKind;
  /** 沒有帳號編號的（管理密碼、系統）用名字找 */
  actorName?: string;
  entityType?: string;
  entityId?: string;
  /** 含 */
  from?: string;
  /** 不含 */
  to?: string;
  /** 找動作、資料名稱、說明 */
  q?: string;
  /** 分頁：只要編號比這個小的 */
  beforeId?: string;
  limit?: number;
}

export interface AuditFacets {
  actors: { kind: ActorKind; id: string | null; name: string; count: number }[];
  entityTypes: { type: string; count: number }[];
}

/** 資料層介面：SQL 版見 store.ts，測試或示範可用 memoryAuditStore */
export interface AuditStore {
  insert(e: NewAuditEntry): Promise<string>;
  list(f: AuditFilter): Promise<AuditEntry[]>;
  /** 符合條件的筆數（不看 beforeId、limit） */
  count(f: AuditFilter): Promise<number>;
  get(id: string): Promise<AuditEntry | null>;
  facets(): Promise<AuditFacets>;
  /** 刪掉這個時間以前的（保留期限用）；回傳刪了幾筆 */
  purge(before: string): Promise<number>;
  /** 刪帳號時把名字換掉（紀錄保留）；回傳改了幾筆 */
  anonymizeActor(actorId: string, name: string): Promise<number>;
}

const like = (s: string | null, q: string) => !!s && s.toLowerCase().includes(q.toLowerCase());
export const matches = (e: AuditEntry, f: AuditFilter) =>
  (!f.actorId || e.actorId === f.actorId) &&
  (!f.actorKind || e.actorKind === f.actorKind) &&
  (!f.actorName || (e.actorId === null && e.actorName === f.actorName)) &&
  (!f.entityType || e.entityType === f.entityType) &&
  (!f.entityId || e.entityId === f.entityId) &&
  (!f.from || e.at >= f.from) &&
  (!f.to || e.at < f.to) &&
  (!f.q || like(e.action, f.q) || like(e.entityLabel, f.q) || like(e.summary, f.q) || like(e.actorName, f.q)) &&
  (!f.beforeId || BigInt(e.id) < BigInt(f.beforeId));

/** 記憶體版資料層（測試、示範模式） */
export function memoryAuditStore(): AuditStore & { rows: AuditEntry[] } {
  const rows: AuditEntry[] = [];
  let seq = 0;
  return {
    rows,
    async insert(e) {
      const id = String(++seq);
      rows.push({ ...e, id, changes: e.changes.map((c) => ({ ...c })) });
      return id;
    },
    async list(f) {
      return rows.filter((e) => matches(e, f)).sort((a, b) => Number(b.id) - Number(a.id)).slice(0, clampLimit(f.limit));
    },
    async count(f) {
      return rows.filter((e) => matches(e, { ...f, beforeId: undefined })).length;
    },
    async get(id) {
      return rows.find((e) => e.id === id) ?? null;
    },
    async facets() {
      const actors = new Map<string, AuditFacets['actors'][number]>();
      const types = new Map<string, number>();
      for (const e of rows) {
        const k = `${e.actorKind}:${e.actorId ?? e.actorName}`;
        const a = actors.get(k) ?? { kind: e.actorKind, id: e.actorId, name: e.actorName, count: 0 };
        a.count++;
        a.name = e.actorName;
        actors.set(k, a);
        types.set(e.entityType, (types.get(e.entityType) ?? 0) + 1);
      }
      return {
        actors: [...actors.values()].sort((a, b) => b.count - a.count),
        entityTypes: [...types].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
      };
    },
    async purge(before) {
      let n = 0;
      for (let i = rows.length - 1; i >= 0; i--) if (rows[i].at < before) (rows.splice(i, 1), n++);
      return n;
    },
    async anonymizeActor(actorId, name) {
      let n = 0;
      for (const e of rows) if (e.actorId === actorId) (e.actorName = name, n++);
      return n;
    },
  };
}

export const clampLimit = (n: number | undefined) => Math.min(Math.max(Math.trunc(n ?? 50), 1), 10000);
