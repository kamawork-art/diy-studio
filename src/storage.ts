import { del, put } from "@vercel/blob";
import type { Db } from "./db.js";
import { newId } from "./vendor/kama-core/index.js";

/**
 * 檔案儲存：有設 BLOB_READ_WRITE_TOKEN（Vercel Blob）就放 Blob，沒設就放資料庫（測試用）。
 * 檔案一律經過 /files/:id 送出，Blob 網址不直接給買家。
 */
export interface StoredFile {
  id: string;
  mime: string;
  width: number | null;
  height: number | null;
}

export interface Storage {
  save(o: { kind: string; mime: string; data: Buffer; width?: number | null; height?: number | null; owner?: string | null; used?: boolean }): Promise<StoredFile>;
  load(id: string): Promise<{ mime: string; data: Buffer; owner: string | null; kind: string; width: number | null; height: number | null } | null>;
  markUsed(ids: string[]): Promise<void>;
  /** 清掉沒下單的舊草稿與沒人用的圖片（隱私權政策寫明定期清除） */
  cleanup(): Promise<{ designs: number; files: number }>;
}

export function createStorage(db: Db, env: Record<string, string | undefined>): Storage {
  const blobToken = env.BLOB_READ_WRITE_TOKEN;
  return {
    async save(o) {
      const id = newId(12).replace(/[^A-Za-z0-9_-]/g, "");
      let blobUrl: string | null = null;
      let data: Buffer | null = o.data;
      if (blobToken) {
        const ext = o.mime === "image/png" ? "png" : o.mime === "application/pdf" ? "pdf" : "jpg";
        const r = await put(`diy-studio/${o.kind}/${id}.${ext}`, o.data, { access: "public", contentType: o.mime, token: blobToken, addRandomSuffix: true });
        blobUrl = r.url;
        data = null;
      }
      await db.query(
        "INSERT INTO ds_files (id, kind, mime, size_bytes, width, height, data, blob_url, owner, used) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
        [id, o.kind, o.mime, o.data.length, o.width ?? null, o.height ?? null, data, blobUrl, o.owner ?? null, o.used ?? false],
      );
      return { id, mime: o.mime, width: o.width ?? null, height: o.height ?? null };
    },
    async load(id) {
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
      const r = await db.query("SELECT kind, mime, data, blob_url, owner, width, height FROM ds_files WHERE id = $1", [id]);
      const f = r.rows[0];
      if (!f) return null;
      let data: Buffer = f.data;
      if (!data && f.blob_url) {
        const res = await fetch(f.blob_url);
        if (!res.ok) return null;
        data = Buffer.from(await res.arrayBuffer());
      }
      return { mime: f.mime, data, owner: f.owner, kind: f.kind, width: f.width, height: f.height };
    },
    async cleanup() {
      // 購物車放 90 天、沒進購物車的草稿放 30 天（與訪客代號的期限一致）
      await db.query("DELETE FROM ds_cart_items WHERE created_at < now() - interval '90 days'");
      const d = await db.query("DELETE FROM ds_designs d WHERE updated_at < now() - interval '30 days' AND NOT EXISTS (SELECT 1 FROM ds_cart_items c WHERE c.design_id = d.id)");
      const f = await db.query(
        `DELETE FROM ds_files WHERE id IN (
           SELECT f.id FROM ds_files f WHERE NOT f.used AND f.owner IS NOT NULL AND f.kind IN ('upload','text_raster') AND f.created_at < now() - interval '3 days'
             AND NOT EXISTS (SELECT 1 FROM ds_designs d WHERE position(f.id in d.doc::text) > 0)
             AND NOT EXISTS (SELECT 1 FROM ds_order_items i WHERE position(f.id in i.design_snapshot::text) > 0)
           ORDER BY f.created_at LIMIT 300)
         RETURNING blob_url`,
      );
      const urls = f.rows.map((x) => x.blob_url).filter(Boolean);
      if (urls.length && blobToken) await del(urls, { token: blobToken });
      return { designs: d.rowCount ?? 0, files: f.rowCount ?? 0 };
    },
    async markUsed(ids) {
      if (ids.length) await db.query("UPDATE ds_files SET used = true WHERE id = ANY($1)", [ids]);
    },
  };
}
