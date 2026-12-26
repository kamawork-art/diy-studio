/** 資料表 SQL（表名前綴可設定；可以重複執行） */
export const tableNames = (prefix = '') => ({ templates: `${prefix}appearance_templates`, state: `${prefix}appearance` });

export function appearanceSchemaSql(o: { prefix?: string } = {}): string {
  const t = tableNames(o.prefix);
  return `
-- 自己另存的樣板（現成樣板寫在程式裡，不存資料表）
CREATE TABLE IF NOT EXISTS ${t.templates} (
  id text PRIMARY KEY CHECK (id ~ '^c-[a-z0-9]{4,40}$'),
  name text NOT NULL UNIQUE,
  tokens jsonb NOT NULL,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- 目前用的外觀：只有一列（id = 1）。tokens 是 null 表示「預設」
CREATE TABLE IF NOT EXISTS ${t.state} (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  template_id text NOT NULL DEFAULT 'default',
  name text NOT NULL DEFAULT '預設',
  tokens jsonb,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO ${t.state} (id) VALUES (1) ON CONFLICT DO NOTHING;
-- 第 3 層：進階自訂 CSS（套用中的、預覽中的草稿）
ALTER TABLE ${t.state} ADD COLUMN IF NOT EXISTS custom_css text NOT NULL DEFAULT '';
ALTER TABLE ${t.state} ADD COLUMN IF NOT EXISTS draft_css text NOT NULL DEFAULT '';
-- 1.2.0：結構設定（版式、內容寬度、間距、選中樣子、選單圖示），只影響前台；null 表示預設
ALTER TABLE ${t.state} ADD COLUMN IF NOT EXISTS look jsonb;
-- 1.4.7：隱藏起來不想看到的模板（樣板編號的陣列）；null 表示沒有
ALTER TABLE ${t.state} ADD COLUMN IF NOT EXISTS hidden_templates jsonb;
-- 1.4.8：刪掉的預設模板（樣板編號的陣列）；null 表示沒有。預設模板寫在程式裡，刪除只是記在這裡，可以整批還原
ALTER TABLE ${t.state} ADD COLUMN IF NOT EXISTS deleted_presets jsonb;
`;
}
