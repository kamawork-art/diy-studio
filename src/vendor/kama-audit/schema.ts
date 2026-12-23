/** 建表 SQL：表名前綴可設定、可重複執行。紀錄只能新增；資料庫層擋修改與刪除（保留期限刪舊、刪帳號換名字除外）。 */

export interface AuditSchemaOptions {
  /** 表名前綴，例如 'pt_' → pt_audit_entries */
  prefix?: string;
}

const PREFIX = /^[a-z][a-z0-9_]{0,20}$|^$/;

export function auditTables(prefix = '') {
  if (!PREFIX.test(prefix)) throw new Error(`audit 模組：表名前綴只能用小寫英文、數字、底線：${prefix}`);
  return { entries: `${prefix}audit_entries`, guard: `${prefix}audit_guard` };
}

/** 刪舊紀錄、換名字時要先在同一個指令裡設這兩個值（store.ts 會處理） */
export const PURGE_FLAG = 'kama_audit.purge';
export const ANON_FLAG = 'kama_audit.anonymize';

export function auditSchemaSql(o: AuditSchemaOptions = {}): string {
  const t = auditTables(o.prefix ?? '');
  return `
CREATE TABLE IF NOT EXISTS ${t.entries} (
  id           bigserial PRIMARY KEY,
  at           timestamptz NOT NULL DEFAULT now(),
  actor_kind   text NOT NULL CHECK (actor_kind IN ('user','password','system')),
  actor_id     text,
  actor_name   text NOT NULL,
  action       text NOT NULL,
  entity_type  text NOT NULL,
  entity_id    text,
  entity_label text,
  summary      text,
  changes      jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE INDEX IF NOT EXISTS ${t.entries}_at_idx ON ${t.entries} (at);
CREATE INDEX IF NOT EXISTS ${t.entries}_entity_idx ON ${t.entries} (entity_type, entity_id, id DESC);
CREATE INDEX IF NOT EXISTS ${t.entries}_actor_idx ON ${t.entries} (actor_id, id DESC);

-- 只新增：修改只允許「刪帳號換名字」（只能改 actor_name），刪除只允許「保留期限刪舊」
CREATE OR REPLACE FUNCTION ${t.guard}() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN RAISE EXCEPTION '操作紀錄不能清空'; END IF;
  IF TG_OP = 'DELETE' THEN
    IF coalesce(current_setting('${PURGE_FLAG}', true), '') = 'on' THEN RETURN OLD; END IF;
    RAISE EXCEPTION '操作紀錄不能刪除';
  END IF;
  IF coalesce(current_setting('${ANON_FLAG}', true), '') = 'on'
     AND (to_jsonb(NEW) - 'actor_name') = (to_jsonb(OLD) - 'actor_name') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION '操作紀錄不能修改';
END $$;
DROP TRIGGER IF EXISTS ${t.guard}_trg ON ${t.entries};
CREATE TRIGGER ${t.guard}_trg BEFORE UPDATE OR DELETE ON ${t.entries}
  FOR EACH ROW EXECUTE FUNCTION ${t.guard}();
DROP TRIGGER IF EXISTS ${t.guard}_trunc ON ${t.entries};
CREATE TRIGGER ${t.guard}_trunc BEFORE TRUNCATE ON ${t.entries}
  FOR EACH STATEMENT EXECUTE FUNCTION ${t.guard}();
`;
}
