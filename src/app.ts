import { Hono, type Context } from "hono";
import { createDb, migrate, type Db } from "./db.js";
import { createStorage, type Storage } from "./storage.js";
import { L, readAdmin, sameSite, shopPage, esc } from "./web.js";
import { ecpayConfigFromEnv, type EcpayConfig } from "../shared/shop-core/src/index.js";
import { mountShop } from "./routes-shop.js";
import { mountAdmin } from "./routes-admin.js";
import { mountVendor } from "./routes-vendor.js";
import { renderPreview } from "./render.js";
import { cleanBeadDesign, cleanPrintDesign } from "../shared/diy-customizer/src/index.js";
import type { Product } from "./shop.js";
import { createAiImage, type AiImage } from "./ai-image.js";
import type { PrintConfig } from "./product.js";
import { createLookWeb, lookStore, mountLook, type LookWeb } from "./look.js";
import { createAudit, sqlAuditStore, type Audit } from "./vendor/kama-audit/index.js";

export interface App {
  db: Db;
  storage: Storage;
  env: Record<string, string | undefined>;
  ecpay: EcpayConfig | null;
  audit: Audit;
  ai: AiImage;
  baseUrl(c: Context): string;
  preview(p: Product, doc: unknown): Promise<Buffer>;
}

export function createApp(env: Record<string, string | undefined>, dbArg?: Db, fetcher?: typeof fetch) {
  const db: Db = dbArg ?? createDb(env.DATABASE_URL ?? env.POSTGRES_URL ?? "");
  const storage = createStorage(db, env);
  const audit = createAudit({
    store: sqlAuditStore({ query: (sql, p) => db.query(sql, p), prefix: "ds_" }),
    entityTypes: {
      product: { label: "產品", fields: { name: "名稱", base_price: "價格", active: "上架", summary: "簡介" } },
      variant: { label: "款式" },
      part: { label: "串珠零件" },
      lib: { label: "材料" },
      vendor: { label: "廠商" },
      sticker: { label: "貼圖" },
      order: { label: "訂單", mask: ["buyer_phone", "buyer_email"], keep: [] },
      setting: { label: "設定" },
      appearance: { label: "外觀" },
    },
    retentionDays: 1095,
  });
  const looks = lookStore(db, audit);
  const app: App = {
    db,
    storage,
    env,
    ecpay: ecpayConfigFromEnv(env),
    audit,
    ai: createAiImage(db, storage, env, fetcher),
    baseUrl: (c) => (env.PUBLIC_BASE_URL ?? new URL(c.req.url).origin).replace(/\/$/, ""),
    async preview(p, doc) {
      const load = async (id: string) => (await storage.load(id))?.data ?? null;
      if (p.mode === "print") {
        const d = cleanPrintDesign(doc, p.id);
        const cfg = p.config as PrintConfig;
        // 第一面沒有內容時，改顯示有內容的那一面
        const used = (id: string) => d?.views.find((v) => v.viewId === id && (v.layers.some((l) => !l.hidden) || v.background));
        const view = cfg.views.find((v) => used(v.id)) ?? cfg.views[0];
        if (!d || !view) return emptyPng();
        const layers = used(view.id)?.layers ?? [];
        const blank = view.blankFileId ? await load(view.blankFileId) : null;
        return renderPreview(blank, view, view.printArea, layers, load, used(view.id)?.background);
      }
      if (p.mode === "custom") return emptyPng(); // 積木商品的示意圖直接畫在頁面上（SVG），不走這裡
      const d = cleanBeadDesign(doc, p.id);
      return beadsPreviewPng(db, d?.slots.map((s) => s.beadId) ?? []);
    },
  };

  const lookWeb: LookWeb = createLookWeb(looks);
  let migrated: Promise<void> | null = null;
  const web = new Hono();

  const hasDb = Boolean(dbArg ?? env.DATABASE_URL ?? env.POSTGRES_URL);
  web.use("*", async (c, next) => {
    // 尚未接資料庫時，不要整站出錯：顯示準備中，並帶到原型
    if (!hasDb)
      return c.html(
        `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>DIY 工作室｜準備中</title><link rel="stylesheet" href="/kama-theme.css"><body style="display:grid;place-items:center;min-height:100vh;margin:0;padding:1rem;font-family:system-ui,'Noto Sans TC',sans-serif;line-height:1.7"><main style="max-width:28rem;text-align:center"><h1 style="font-size:1.5rem">DIY 工作室準備中</h1><p>正式系統尚未開放。您可先試用原型，體驗完整的設計與下單流程（資料皆為範例）。</p><p><a href="/prototype/" style="display:inline-block;padding:.75rem 1.5rem;border-radius:10px;background:#b45309;color:#fff;font-weight:700;text-decoration:none">開啟原型</a></p></main></body></html>`,
        503,
      );
    migrated ??= migrate(db).catch((e) => {
      migrated = null;
      throw e;
    });
    await migrated;
    c.set("admin" as never, readAdmin(c, env) as never);
    // 安全標頭；只載入自己網站的檔案（綠界付款與電子地圖用表單送出，不受影響）
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "same-origin");
    c.header("X-Frame-Options", "SAMEORIGIN");
    c.header(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self' https://payment-stage.ecpay.com.tw https://payment.ecpay.com.tw https://logistics-stage.ecpay.com.tw https://logistics.ecpay.com.tw; frame-ancestors 'self'",
    );
    const m = c.req.method;
    if (m !== "GET" && m !== "HEAD" && !c.req.path.startsWith("/ecpay/") && !sameSite(c)) {
      return shopPage(c, { title: "請重新操作", body: `<div class="ds-empty">這個動作要從本網站的頁面送出，請回上一頁重新操作。</div>` }, 403);
    }
    // 前台頁面才套外觀；系統管理一律基準外觀
    if (m === "GET" && !/^\/(admin|vendor|files|api|cron|fonts)(\/|$)/.test(c.req.path)) c.set("look" as never, (await lookWeb.href(c)) as never);
    await next();
  });

  L.mount(web);
  lookWeb.mount(web);
  mountShop(web, app);
  mountAdmin(web, app);
  mountVendor(web, app);
  mountLook(web, looks);

  web.notFound((c) => shopPage(c, { title: "找不到頁面", body: `<div class="ds-empty">找不到這個頁面。<a href="/">回首頁</a></div>` }, 404));
  web.onError((err, c) => {
    console.error(JSON.stringify({ level: "error", msg: "未處理的錯誤", path: c.req.path, err: String(err?.message ?? err).slice(0, 300) }));
    return c.html(`<!doctype html><meta charset="utf-8"><title>出了點問題</title><body style="font-family:system-ui;padding:2rem"><h1>出了點問題</h1><p>請稍後再試一次。${esc("")}</p><p><a href="/">回首頁</a></p>`, 500);
  });
  return { web, app };
}

async function emptyPng(): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  return sharp({ create: { width: 200, height: 200, channels: 4, background: { r: 240, g: 236, b: 228, alpha: 1 } } }).png().toBuffer();
}

/** 串珠預覽：沿圓圈畫珠子顏色（SVG 轉 PNG，不用字型） */
async function beadsPreviewPng(db: Db, beadIds: string[]): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const r = await db.query("SELECT id, color, kind FROM ds_bead_parts WHERE id = ANY($1)", [beadIds]);
  const color = new Map(r.rows.map((x) => [x.id, /^#[0-9a-fA-F]{6}$/.test(x.color ?? "") ? x.color : x.kind === "letter" ? "#f5f5f0" : "#c9b79c"]));
  const n = Math.max(1, beadIds.length);
  const R = 80;
  const dots = beadIds
    .map((id, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return `<circle cx="${100 + R * Math.cos(a)}" cy="${100 + R * Math.sin(a)}" r="${Math.min(12, Math.max(4, (Math.PI * R) / n))}" fill="${color.get(id) ?? "#c9b79c"}" stroke="#6b5b45" stroke-width="1"/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#f7f3ec"/><circle cx="100" cy="100" r="${R}" fill="none" stroke="#b9ab95" stroke-width="2"/>${dots}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
