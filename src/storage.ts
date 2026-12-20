import { put } from "@vercel/blob";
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
    async markUsed(ids) {
      if (ids.length) await db.query("UPDATE ds_files SET used = true WHERE id = ANY($1)", [ids]);
    },
  };
}
