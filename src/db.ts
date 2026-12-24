import pg from "pg";
import { auditSchemaSql } from "./vendor/kama-audit/index.js";

export type Row = Record<string, any>;
export interface Db {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number | null }>;
  tx<T>(fn: (q: Db["query"]) => Promise<T>): Promise<T>;
  end(): Promise<void>;
}

export function createDb(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString, max: 5, ssl: /localhost|127\.0\.0\.1|\/tmp/.test(connectionString) ? undefined : { rejectUnauthorized: false } });
  const query: Db["query"] = async (sql, params) => {
    const r = await pool.query(sql, params as any[]);
    return { rows: r.rows, rowCount: r.rowCount };
  };
  return {
    query,
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const q: Db["query"] = async (sql, params) => {
          const r = await client.query(sql, params as any[]);
          return { rows: r.rows, rowCount: r.rowCount };
        };
        const out = await fn(q);
        await client.query("COMMIT");
        return out;
      } catch (e) {
        await client.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    end: () => pool.end(),
  };
}

export const SCHEMA_VERSION = 1;

/** 資料表（可重複執行）。金額一律新台幣整數元；長度一律 mm。 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS ds_meta (key text PRIMARY KEY, value jsonb NOT NULL);

CREATE TABLE IF NOT EXISTS ds_files (
  id text PRIMARY KEY,
  kind text NOT NULL,              -- upload／blank／text_raster／print／preview
  mime text NOT NULL,
  size_bytes integer NOT NULL,
  width integer, height integer,
  data bytea,                      -- 沒設 Vercel Blob 時存在這裡
  blob_url text,                   -- 有設 Vercel Blob 時存網址
  owner text,                      -- 訪客代號（只有本人能用自己的上傳）
  used boolean NOT NULL DEFAULT false, -- 被訂單或產品用到的不清除
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ds_files_cleanup ON ds_files (used, created_at);

CREATE TABLE IF NOT EXISTS ds_vendors (
  id text PRIMARY KEY,
  name text NOT NULL,
  contact text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  output jsonb NOT NULL,           -- 輸出設定：格式、dpi、出血、色彩、組裝單欄位
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ds_products (
  id text PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('print','beads')),
  summary text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  base_price integer NOT NULL CHECK (base_price >= 0),
  config jsonb NOT NULL,           -- print：視角、白胚、印刷區；beads：手圍範圍、寬鬆度、顆數上限
  cover_file text,
  active boolean NOT NULL DEFAULT false,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ds_product_vendors (
  product_id text NOT NULL REFERENCES ds_products(id) ON DELETE CASCADE,
  vendor_id text NOT NULL REFERENCES ds_vendors(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, vendor_id)
);

CREATE TABLE IF NOT EXISTS ds_variants (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES ds_products(id) ON DELETE CASCADE,
  name text NOT NULL,
  price_delta integer NOT NULL DEFAULT 0,
  stock integer,                   -- null＝不限量
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0
);

-- 串珠零件：珠子、字母珠、隔珠、吊牌、繩、扣頭
CREATE TABLE IF NOT EXISTS ds_bead_parts (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('bead','letter','spacer','charm','cord','clasp')),
  name text NOT NULL,
  length_mm numeric(6,2) NOT NULL DEFAULT 0,
  price integer NOT NULL DEFAULT 0,
  glyph text,
  color text,
  printable boolean NOT NULL DEFAULT false,
  stock integer,
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0
);

-- 貼圖：後台上傳，買家在疊圖設計器裡選用
CREATE TABLE IF NOT EXISTS ds_stickers (
  id text PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL DEFAULT '',
  file_id text NOT NULL REFERENCES ds_files(id),
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ds_designs (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES ds_products(id),
  owner text NOT NULL,
  doc jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ds_cart_items (
  id text PRIMARY KEY,
  owner text NOT NULL,
  design_id text NOT NULL REFERENCES ds_designs(id) ON DELETE CASCADE,
  variant_id text,
  qty integer NOT NULL CHECK (qty BETWEEN 1 AND 99),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ds_orders (
  id text PRIMARY KEY,
  order_no text UNIQUE NOT NULL,
  lookup_hash text NOT NULL,       -- 查詢碼雜湊（查詢碼本身不存）
  owner text NOT NULL,
  status text NOT NULL,
  buyer_name text NOT NULL,
  buyer_phone text NOT NULL,
  buyer_email text NOT NULL,
  ship_method text NOT NULL,
  ship_store jsonb,                -- 超商門市
  ship_address text,               -- 宅配地址
  pay_method text NOT NULL,
  subtotal integer NOT NULL,
  ship_fee integer NOT NULL,
  total integer NOT NULL,
  note text NOT NULL DEFAULT '',
  admin_note text NOT NULL DEFAULT '',
  vendor_id text REFERENCES ds_vendors(id),
  tracking_no text NOT NULL DEFAULT '',
  invoice jsonb,                   -- 電子發票：第一版預留
  consent jsonb NOT NULL,          -- 下單時同意的條款與時間
  pay_deadline timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ds_orders_status ON ds_orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS ds_orders_vendor ON ds_orders (vendor_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ds_order_items (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES ds_orders(id) ON DELETE CASCADE,
  product_snapshot jsonb NOT NULL, -- 下單當下的產品（之後改產品不影響）
  variant_name text,
  design_snapshot jsonb NOT NULL,  -- 下單當下的設計稿
  parts_snapshot jsonb,            -- 串珠：下單當下的零件
  unit_price integer NOT NULL,
  qty integer NOT NULL,
  print_file text,
  print_spec jsonb
);

-- 用查詢碼查過的裝置（原本下單的裝置在 ds_orders.owner）
CREATE TABLE IF NOT EXISTS ds_order_devices (
  order_id text NOT NULL REFERENCES ds_orders(id) ON DELETE CASCADE,
  device text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (order_id, device)
);

CREATE TABLE IF NOT EXISTS ds_order_events (
  id bigserial PRIMARY KEY,
  order_id text NOT NULL REFERENCES ds_orders(id) ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT now(),
  actor text NOT NULL,
  from_status text,
  to_status text,
  message text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS ds_payments (
  id bigserial PRIMARY KEY,
  order_id text NOT NULL REFERENCES ds_orders(id) ON DELETE CASCADE,
  provider text NOT NULL,
  trade_no text,
  merchant_trade_no text NOT NULL,
  amount integer NOT NULL,
  status text NOT NULL,
  raw jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, merchant_trade_no, status)
);

CREATE TABLE IF NOT EXISTS ds_settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());

-- AI 生圖：每次呼叫一筆（算次數與費用用；不存買家輸入的描述，IP 只存雜湊）
CREATE TABLE IF NOT EXISTS ds_ai_images (
  id text PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  owner text NOT NULL,
  ip_hash text NOT NULL,
  model text NOT NULL,
  size text NOT NULL,
  style text NOT NULL,
  status text NOT NULL,            -- pending／ok／failed（未計費）／blocked（內容被擋）／unknown（逾時，可能已計費）
  detail text NOT NULL DEFAULT '',
  usd numeric(8,4) NOT NULL DEFAULT 0,
  file_id text
);
CREATE INDEX IF NOT EXISTS ds_ai_images_at ON ds_ai_images (at DESC);

CREATE TABLE IF NOT EXISTS ds_login_attempts (
  ip text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  ok boolean NOT NULL
);
CREATE INDEX IF NOT EXISTS ds_login_attempts_ip ON ds_login_attempts (ip, at DESC);
`;

/** 遷移：整段包成一個交易、用交易鎖（規範第十節第 6 點），失敗整段回復 */
export async function migrate(db: Db): Promise<void> {
  await db.tx(async (q) => {
    await q("SET LOCAL lock_timeout = '30s'");
    await q("SELECT pg_advisory_xact_lock(hashtext('diy-studio-migrate'))");
    await q(SCHEMA_SQL);
    await q(auditSchemaSql({ prefix: "ds_" }));
    await q("INSERT INTO ds_meta (key, value) VALUES ('schema', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(SCHEMA_VERSION)]);
  });
}
