import type { Hono, Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import sharp from "sharp";
import type { App } from "./app.js";
import { clientIp, rowCols, esc, guestId, money, shopPage, badge, fmtTime, pageHead } from "./web.js";
import { sniffImage } from "./vendor/kama-photo/index.js";
import { newId, sha256, timingSafeEqual } from "./vendor/kama-core/index.js";
import { cleanBeadDesign, cleanPrintDesign, SHAPES, TEMPLATES, textToLetterBeads, type Design } from "../shared/diy-customizer/src/index.js";
import {
  PAY_LABEL,
  PAY_METHODS,
  SHIP_LABEL,
  SHIP_METHODS,
  STATUS_LABEL,
  STATUS_TONE,
  buildCheckoutParams,
  buildMapParams,
  ecpayCheckoutUrl,
  ecpayMapUrl,
  newOrderNo,
  shippingFee,
  taipeiTime,
  verifyCheckMac,
  type OrderStatus,
  type PayMethod,
  type ShipMethod,
} from "../shared/shop-core/src/index.js";
import { catalogFrom, designAssetIds, getProduct, listParts, listProducts, listStickers, priceDesign, shippingRules, shopInfo, type AnyDesign, type Product } from "./shop.js";
import { addonLine, blocksOf, checkCustomAssets, cleanCustomDoc, customSvg, emptyCustomDoc, missingRaster, snapshotConfig, type CustomConfig, type CustomDoc } from "./blocks.js";
import { cleanPrintConfig, FONTS, type PrintConfig, type BeadsConfig } from "./product.js";
import { DEFAULT_SET, pickParts, pickStickers } from "./sets.js";
import { VERSION } from "./web.js";

const MAX_UPLOAD = 4 * 1024 * 1024;

function cleanDesign(p: Product, doc: unknown): AnyDesign | null {
  if (p.mode === "custom") return cleanCustomDoc(p.config as CustomConfig, doc);
  return p.mode === "print" ? cleanPrintDesign(doc, p.id) : cleanBeadDesign(doc, p.id, { maxLayers: 3, maxTextLength: 40, maxSlots: (p.config as BeadsConfig).maxSlots });
}

function emptyDesign(p: Product): AnyDesign {
  if (p.mode === "custom") return emptyCustomDoc(p.config as CustomConfig);
  if (p.mode === "print") {
    const cfg = p.config as PrintConfig;
    return { schemaVersion: 1, mode: "print", productId: p.id, views: cfg.views.map((v) => ({ viewId: v.id, printAreaId: v.printArea.id, layers: [] })) };
  }
  const cfg = p.config as BeadsConfig;
  return { schemaVersion: 1, mode: "beads", productId: p.id, cordId: "", claspId: "", wristMm: Math.round((cfg.wristMinMm + cfg.wristMaxMm) / 2 / 5) * 5, slots: [] };
}

/** 款式在商品頁就選好了；設計器沒帶款式時沿用原本的選擇 */
const variantOf = (body: any, doc: any): string | null => (typeof body?.variantId === "string" ? body.variantId : typeof doc?.variantId === "string" ? doc.variantId : null);

async function loadDesign(app: App, c: Context, id: string) {
  const r = await app.db.query("SELECT * FROM ds_designs WHERE id = $1", [id]);
  const d = r.rows[0];
  if (!d || d.owner !== guestId(c)) return null;
  const p = await getProduct(app.db, { id: d.product_id });
  if (!p) return null;
  return { row: d, product: p };
}

/** 這份設計是不是真的動過（剛打開的空白稿不算） */
function hasContent(p: Product, doc: AnyDesign): boolean {
  if (doc.mode === "print") return doc.views.some((v) => v.layers.length > 0 || Boolean(v.background));
  if (doc.mode === "beads") return doc.slots.length > 0;
  const { variantId: _v, ...d } = doc as CustomDoc & { variantId?: unknown };
  return JSON.stringify(cleanDesign(p, d)) !== JSON.stringify(cleanDesign(p, emptyDesign(p)));
}
/** 本裝置上次做到一半的設計（購物車裡的複本不算） */
export async function lastDraft(app: App, owner: string, p: Product): Promise<string | null> {
  const r = await app.db.query("SELECT id, doc FROM ds_designs d WHERE product_id = $1 AND owner = $2 AND NOT EXISTS (SELECT 1 FROM ds_cart_items c WHERE c.design_id = d.id) ORDER BY updated_at DESC LIMIT 10", [p.id, owner]);
  for (const x of r.rows) {
    const doc = cleanDesign(p, x.doc);
    if (doc && hasContent(p, doc)) return x.id;
  }
  return null;
}

/** 積木商品的示意圖要用到設計器的字型 */
const fontLink = (ps: { mode: string }[]) => (ps.some((p) => p.mode === "custom") ? `<link rel="stylesheet" href="/fonts/fonts.css?v=${VERSION}">` : "");
/** 商品圖：有封面用封面；積木商品直接畫出範例設計 */
const productPic = (p: Product) => (p.cover_file ? `<img src="/files/${esc(p.cover_file)}" alt="" loading="lazy">` : p.mode === "custom" ? customSvg(p.config as CustomConfig, (p.config as CustomConfig).sample, p.name) : `<span class="ds-card-emoji">${p.mode === "beads" ? "📿" : "👜"}</span>`);

const json = (c: Context, body: unknown, status = 200) => c.json(body as any, status as any);

export function mountShop(web: Hono<any>, app: App) {
  // ───────── 首頁（訪客版，規範第十節第 37 點） ─────────
  web.get("/", async (c) => {
    const products = await listProducts(app.db, true);
    const cards = products.length
      ? products
          .map(
            (p) => `<div class="col"><a class="ds-card w-100 h-100" href="/p/${esc(p.slug)}">
          <div class="ds-card-img">${productPic(p)}</div>
          <div class="ds-card-body"><div class="fw-semibold">${esc(p.name)}</div><div class="text-muted small">${esc(p.summary)}</div>
          <div class="mt-1"><span class="ds-price">${money(p.base_price)}</span> <span class="text-muted small">起</span></div></div></a></div>`,
          )
          .join("")
      : `<div class="col-12"><div class="ds-empty">目前沒有上架的商品。${c.get("admin" as never) ? `請至<a href="/admin/products">產品</a>新增並上架。` : `可先<a href="/prototype/">試用原型</a>。`}</div></div>`;
    return shopPage(c, {
      title: "商品",
      body: `${fontLink(products)}<div class="ds-hero"><h1 class="fs-5 fw-bold mb-0">上傳圖片，製作專屬於您的客製商品</h1><p class="ds-sub">選擇商品，於線上編排圖片與文字後下單，即由合作工廠製作並寄送。無須登入即可購買。</p></div>
      <ol class="ds-steps"><li><b>選擇商品</b><span>挑選款式與尺寸</span></li><li><b>線上設計</b><span>照片、文字、版型自由編排</span></li><li><b>下單製作</b><span>工廠製作後寄送到府或門市</span></li></ol>
      <div class="${products.length ? rowCols(products.length) : "row"}">${cards}</div>`,
    });
  });

  // ───────── 商品頁 ─────────
  web.get("/p/:slug", async (c) => {
    const p = await getProduct(app.db, { slug: c.req.param("slug") }, !c.get("admin" as never));
    if (!p) return shopPage(c, { title: "找不到商品", body: `<div class="ds-empty">此商品不存在或已下架。<a href="/">返回商品列表</a></div>` }, 404);
    const variants = p.variants.filter((v) => v.active);
    const views = p.mode === "print" ? (p.config as PrintConfig).views : [];
    const howTo =
      p.mode === "custom"
        ? `可自行設計：${[...new Set(blocksOf(p.config as CustomConfig).filter((b) => b.type !== "layer").map((b) => b.name))].join("、")}。`
        : p.mode === "print"
        ? "可上傳圖片或加入文字，於袋面拖曳、縮放、旋轉；正面與背面可分別設計。"
        : "可逐顆選擇珠子並排列順序，加入字母珠、選擇手圍，亦可放上照片製作吊牌。";
    const draft = await lastDraft(app, guestId(c), p);
    return shopPage(c, {
      path: "/",
      title: p.name,
      crumbs: [{ label: "商品", href: "/" }, { label: p.name }],
      body: `${fontLink([p])}<div class="row g-4 ds-has-buybar">
        <div class="col-lg-6"><div class="ds-gallery">${
          p.cover_file
            ? `<img src="/files/${esc(p.cover_file)}" alt="">`
            : views[0]?.blankFileId
              ? `<img src="/files/${esc(views[0].blankFileId)}" alt="">`
              : productPic(p)
        }</div></div>
        <div class="col-lg-6">
          <h1 class="fs-5 fw-bold mb-0">${esc(p.name)}${p.active ? "" : ` ${badge("secondary", "未上架（僅管理員可見）")}`}</h1>
          <div class="ds-price fs-5 mb-2">${money(p.base_price)} <span class="text-muted small">起</span></div>
          <p class="text-muted">${esc(howTo)}</p>
          ${p.description ? `<div class="ds-desc mb-3">${esc(p.description).replace(/\n/g, "<br>")}</div>` : ""}
          <form method="post" action="/p/${esc(p.slug)}/design" class="vstack gap-3">
            ${
              variants.length
                ? `<div><div class="form-label fs-6 fw-medium">選擇款式</div><div class="kama-chips" role="radiogroup" aria-label="款式">${variants
                    .map(
                      (v, i) => `<label class="kama-chip fs-6"><input type="radio" name="variant" value="${esc(v.id)}" ${i === 0 ? "checked" : ""} ${v.stock !== null && v.stock <= 0 ? "disabled" : ""}> <span>${esc(v.name)}${v.price_delta ? `（${v.price_delta > 0 ? "+" : ""}${v.price_delta}）` : ""}${v.stock !== null && v.stock <= 0 ? "（售完）" : ""}</span></label>`,
                    )
                    .join("")}</div></div>`
                : ""
            }
            <div class="ds-buy-inline"><button class="btn btn-primary btn-lg">開始設計</button></div>
            <div class="ds-buybar"><div><div class="small text-muted">${esc(p.name)}</div><div class="ds-price">${money(p.base_price)} 起</div></div><button class="btn btn-primary">開始設計</button></div>
          </form>
          ${draft ? `<form method="post" action="/p/${esc(p.slug)}/design" class="mt-3"><button class="btn btn-outline-primary" name="resume" value="1">繼續上次的設計</button></form>` : ""}
          <p class="small text-muted mt-3 mb-0">客製商品依您的設計製作，製作後不適用七天鑑賞期。<a href="/terms">購物須知</a></p>
        </div></div>`,
    });
  });

  web.post("/p/:slug/design", async (c) => {
    const p = await getProduct(app.db, { slug: c.req.param("slug") }, !c.get("admin" as never));
    if (!p) return c.notFound();
    const form = await c.req.parseBody();
    const variant = typeof form.variant === "string" ? form.variant : "";
    // 接著改：先找上次做到一半的；後台試用時沒有草稿就從範例圖開始
    const resume = form.resume === "1";
    const last = resume ? await lastDraft(app, guestId(c), p) : null;
    if (last) return c.redirect(`/design/${last}`, 303);
    const sample = resume && c.get("admin" as never) && p.mode === "custom" ? (p.config as CustomConfig).sample : null;
    const id = newId(10);
    const doc = { ...(sample ?? emptyDesign(p)), variantId: variant || null };
    await app.db.query("INSERT INTO ds_designs (id, product_id, owner, doc) VALUES ($1,$2,$3,$4)", [id, p.id, guestId(c), JSON.stringify(doc)]);
    return c.redirect(`/design/${id}`, 303);
  });

  // ───────── 設計器 ─────────
  web.get("/design/:id", async (c) => {
    const found = await loadDesign(app, c, c.req.param("id"));
    if (!found) return shopPage(c, { title: "找不到設計", body: `<div class="ds-empty">找不到此設計，或此設計並非於本裝置建立。<a href="/">返回商品列表</a></div>` }, 404);
    const { row, product: p } = found;
    // 按上一頁回來時一定要拿最新的草稿，不然舊畫面會把新內容蓋掉
    c.header("Cache-Control", "no-store");
    const variants = p.variants.filter((v) => v.active);
    const boot: Record<string, unknown> = {
      designId: row.id,
      product: { id: p.id, name: p.name, slug: p.slug, mode: p.mode, basePrice: p.base_price },
      variants: variants.map((v) => ({ id: v.id, name: v.name, delta: v.price_delta, soldOut: v.stock !== null && v.stock <= 0 })),
      // 積木商品的設定可能改過，先照現在的設定整理草稿
      doc: p.mode === "custom" ? { ...cleanDesign(p, row.doc), variantId: row.doc.variantId ?? null } : row.doc,
    };
    // 從購物車來修改：完成後取代原本那一項
    const item = c.req.query("cart") ? (await app.db.query("SELECT id, qty FROM ds_cart_items WHERE id = $1 AND owner = $2", [c.req.query("cart"), guestId(c)])).rows[0] : null;
    if (item) boot.cartItem = item.id;
    const trial = Boolean(c.get("admin" as never)) && p.mode === "custom" && !item;
    if (p.mode === "print") {
      boot.config = cleanPrintConfig(p.config);
      boot.shapes = SHAPES;
      boot.templates = TEMPLATES;
      boot.ai = cleanPrintConfig(p.config).editor.allowUpload ? await app.ai.forGuest(guestId(c), clientIp(c)) : null;
      boot.stickers = pickStickers(await listStickers(app.db, true), p.sets).map((x) => ({ id: x.id, name: x.name, category: x.category, fileId: x.file_id, width: x.width ?? 600, height: x.height ?? 600 }));
    }
    else if (p.mode === "custom") {
      boot.config = p.config;
      boot.fonts = FONTS;
      boot.stickers = pickStickers(await listStickers(app.db, true), p.sets).map((x) => ({ id: x.id, name: x.name, category: x.category, fileId: x.file_id, width: x.width ?? 600, height: x.height ?? 600 }));
    }
    else {
      const parts = pickParts(await listParts(app.db, true), p.sets);
      boot.config = p.config;
      boot.parts = parts.map((x) => ({ id: x.id, kind: x.kind, name: x.name, lengthMm: x.length_mm, price: x.price, glyph: x.glyph, color: x.color, printable: x.printable, stock: x.stock, soldOut: x.stock !== null && x.stock <= 0 }));
    }
    const script = p.mode === "custom" ? "/custom.js" : p.mode === "print" ? "/designer.js" : "/beads.js";
    return shopPage(c, {
      title: `設計：${p.name}`,
      path: "/",
      crumbs: [{ label: p.name, href: `/p/${p.slug}` }, { label: "設計" }],
      body: `${pageHead(`設計：${p.name}`, { sub: item ? "修改完成後，請按「更新購物車」取代原本的設計。" : trial ? "這是買家看到的畫面，僅供預覽；商品內容請至積木設定修改。" : undefined, actions: trial ? `<a class="btn btn-outline-secondary" href="/admin/products/${esc(p.id)}?tab=design">返回積木設定</a> <form method="post" class="d-inline-block" action="/admin/products/${esc(p.id)}/sample" data-flush="1"><input type="hidden" name="design" value="${esc(row.id)}"><button class="btn btn-outline-primary">採用為範例圖</button></form>` : undefined })}<div id="ds-editor" class="ds-editor" data-mode="${p.mode}"${item ? ` data-cart="更新購物車" data-qty="${item.qty}"` : ""}><noscript>設計器須啟用 JavaScript。</noscript></div>
        <script type="application/json" id="ds-boot">${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>
        ${p.mode === "custom" ? `${fontLink([p])}${["cutout", "draw", "layers", "kinds", "kinds-ui", "blocks"].map((f) => `<script src="/${f}.js?v=${VERSION}" defer></script>`).join("")}` : p.mode === "print" ? `<link rel="stylesheet" href="/fonts/fonts.css?v=${VERSION}">${["cutout", "qr", "draw", "layers"].map((f) => `<script src="/${f}.js?v=${VERSION}" defer></script>`).join("")}` : ["cutout", "layers", "kinds", "kinds-more", "kinds-ui"].map((f) => `<script src="/${f}.js?v=${VERSION}" defer></script>`).join("")}
        <script src="${script}?v=${VERSION}" defer></script>`,
    });
  });

  web.put("/api/designs/:id", async (c) => {
    const found = await loadDesign(app, c, c.req.param("id"));
    if (!found) return json(c, { error: "not_found" }, 404);
    const body = await c.req.json().catch(() => null);
    const doc = cleanDesign(found.product, body?.doc);
    if (!doc) return json(c, { error: "bad_design" }, 400);
    if (doc.mode === "custom") await checkCustomAssets(app.db, guestId(c), doc);
    const variantId = variantOf(body, found.row.doc);
    await app.db.query("UPDATE ds_designs SET doc = $2, updated_at = now() WHERE id = $1", [found.row.id, JSON.stringify({ ...doc, variantId })]);
    const priced = await priceDesign(app.db, found.product, doc, variantId);
    return json(c, { ok: true, price: priced.unitPrice, issues: priced.issues, beads: priced.beadSummary ?? null });
  });

  // 字母轉字母珠（後台有建的字才會出現）
  web.get("/api/letters", async (c) => {
    const design = await loadDesign(app, c, String(c.req.query("design") ?? ""));
    const parts = pickParts(await listParts(app.db, true), design?.product.sets ?? [DEFAULT_SET]);
    const beads = [...catalogFrom(parts).beads.values()];
    return json(c, textToLetterBeads(String(c.req.query("text") ?? "").slice(0, 30), beads));
  });

  // ───────── 上傳 ─────────
  web.post("/api/uploads", async (c) => {
    const form = await c.req.parseBody().catch(() => null);
    const file = form?.file;
    const kind = form?.kind === "text_raster" ? "text_raster" : "upload";
    if (!file || typeof file === "string") return json(c, { error: "請選擇一張圖片。" }, 400);
    if (file.size > MAX_UPLOAD) return json(c, { error: "圖片檔案過大，須為 4 MB 以內。" }, 400);
    const raw = Buffer.from(await file.arrayBuffer());
    const type = sniffImage(raw);
    if (!type || (kind === "text_raster" && type !== "image/png")) return json(c, { error: "圖片格式須為 JPG、PNG 或 WebP。" }, 400);
    try {
      const img = sharp(raw, { limitInputPixels: 60_000_000 }).rotate();
      const meta = await img.metadata();
      const resized = img.resize({ width: 6000, height: 6000, fit: "inside", withoutEnlargement: true });
      const keepAlpha = Boolean(meta.hasAlpha) || kind === "text_raster";
      // 重新編碼：去掉拍攝資訊（含位置），也順便擋掉藏在圖片裡的奇怪內容
      const out = keepAlpha ? await resized.png().toBuffer({ resolveWithObject: true }) : await resized.jpeg({ quality: 92, mozjpeg: true }).toBuffer({ resolveWithObject: true });
      const saved = await app.storage.save({
        kind,
        mime: keepAlpha ? "image/png" : "image/jpeg",
        data: out.data,
        width: out.info.width,
        height: out.info.height,
        owner: guestId(c),
      });
      return json(c, { id: saved.id, width: out.info.width, height: out.info.height, url: `/files/${saved.id}` });
    } catch {
      return json(c, { error: "無法讀取此圖片，請改用其他圖片。" }, 400);
    }
  });

  // ───────── AI 生圖 ─────────
  web.post("/api/ai-image", async (c) => {
    const body = await c.req.json().catch(() => null);
    const owner = guestId(c);
    const ip = clientIp(c);
    const r = await app.ai.generate({ owner, ip, text: String(body?.text ?? ""), style: String(body?.style ?? ""), transparent: body?.transparent !== false });
    const left = (await app.ai.forGuest(owner, ip))?.left ?? 0;
    if (!r.ok) return json(c, { error: r.message, reason: r.reason, left }, r.reason.startsWith("quota") || r.reason === "busy" ? 429 : r.reason === "provider" ? 502 : r.reason === "off" ? 503 : 400);
    return json(c, { id: r.id, width: r.width, height: r.height, url: `/files/${r.id}`, left });
  });

  // ───────── 檔案 ─────────
  web.get("/files/:id", async (c) => {
    const f = await app.storage.load(c.req.param("id"));
    if (!f) return c.notFound();
    const isAdmin = Boolean(c.get("admin" as never));
    const publicKinds = ["blank", "cover", "part", "sticker"];
    if (!publicKinds.includes(f.kind) && !isAdmin) {
      // 上傳的圖只有本人看得到；印刷檔只有管理員與廠商（測試期用管理密碼）
      if (!f.owner || f.owner !== getCookie(c, "ds_guest") || f.kind === "print") return c.notFound();
    }
    const dl = c.req.query("download");
    const ext = f.mime === "application/pdf" ? "pdf" : f.mime === "image/png" ? "png" : "jpg";
    return c.body(new Uint8Array(f.data), 200, {
      "content-type": f.mime,
      "x-content-type-options": "nosniff",
      "cache-control": publicKinds.includes(f.kind) ? "public, max-age=86400" : "private, max-age=3600",
      ...(dl ? { "content-disposition": `attachment; filename="${String(dl).replace(/[^A-Za-z0-9_-]/g, "") || "file"}.${ext}"` } : {}),
    });
  });

  // ───────── 加入購物車 ─────────
  web.post("/api/designs/:id/cart", async (c) => {
    const found = await loadDesign(app, c, c.req.param("id"));
    if (!found) return json(c, { error: "not_found" }, 404);
    const body = await c.req.json().catch(() => null);
    const doc = cleanDesign(found.product, body?.doc ?? found.row.doc);
    if (!doc) return json(c, { error: "bad_design" }, 400);
    const variantId = variantOf(body, found.row.doc);
    const assetsOk = doc.mode !== "custom" || (await checkCustomAssets(app.db, guestId(c), doc));
    const qty = Math.min(99, Math.max(1, Math.round(Number(body?.qty) || 1)));
    const priced = await priceDesign(app.db, found.product, doc, variantId);
    const errors = priced.issues.filter((i) => i.level === "error");
    // 文字圖層一定要有瀏覽器畫好的圖（印刷檔用）
    const layers = doc.mode === "custom" ? [] : doc.mode === "print" ? doc.views.flatMap((v) => v.layers) : doc.slots.flatMap((s) => s.charmLayers ?? []);
    if ((doc.mode === "custom" && missingRaster(found.product.config as CustomConfig, doc)) || layers.some((l) => (l.type === "text" || l.type === "qr") && !l.rasterAssetId)) errors.push({ level: "error", code: "text_raster", message: "文字仍在處理中，請再點選一次。" });
    // 用到的圖都要是自己上傳的
    const ids = designAssetIds(doc);
    if (ids.length) {
      // 自己上傳的圖，或店家的貼圖
      const r = await app.db.query("SELECT id, owner, kind FROM ds_files WHERE id = ANY($1)", [ids]);
      const mine = new Set(r.rows.filter((x) => x.owner === guestId(c) || x.kind === "sticker").map((x) => x.id));
      if (!assetsOk || ids.some((x) => !mine.has(x))) errors.push({ level: "error", code: "asset", message: "找不到其中一張圖片，請重新上傳。" });
    }
    if (errors.length) return json(c, { ok: false, issues: errors }, 400);
    // 購物車放的是設計稿的「複本」，之後再改原本的設計不會影響購物車
    const copyId = newId(10);
    await app.db.query("INSERT INTO ds_designs (id, product_id, owner, doc) VALUES ($1,$2,$3,$4)", [copyId, found.product.id, guestId(c), JSON.stringify({ ...doc, variantId })]);
    // 由購物車修改而來的，取代原本那一項；那一項已被移除時照常新增
    const swapped = typeof body?.cart === "string" ? (await app.db.query("UPDATE ds_cart_items SET design_id = $3, variant_id = $4, qty = $5 WHERE id = $1 AND owner = $2", [body.cart, guestId(c), copyId, variantId, qty])).rowCount : 0;
    if (!swapped) await app.db.query("INSERT INTO ds_cart_items (id, owner, design_id, variant_id, qty) VALUES ($1,$2,$3,$4,$5)", [newId(10), guestId(c), copyId, variantId, qty]);
    return json(c, { ok: true, next: "/cart" });
  });

  async function cartLines(c: Context) {
    const r = await app.db.query(
      "SELECT i.id, i.qty, i.variant_id, d.id AS design_id, d.doc, d.product_id FROM ds_cart_items i JOIN ds_designs d ON d.id = i.design_id WHERE i.owner = $1 ORDER BY i.created_at",
      [guestId(c)],
    );
    const lines = [];
    for (const row of r.rows) {
      const p = await getProduct(app.db, { id: row.product_id });
      if (!p) continue;
      const doc = cleanDesign(p, row.doc);
      if (!doc) continue;
      const priced = await priceDesign(app.db, p, doc, row.variant_id);
      lines.push({ id: row.id, qty: row.qty, product: p, doc, variant: p.variants.find((v) => v.id === row.variant_id) ?? null, priced, designId: row.design_id });
    }
    return lines;
  }

  web.get("/cart", async (c) => {
    c.header("Cache-Control", "no-store");
    const lines = await cartLines(c);
    if (!lines.length) return shopPage(c, { title: "購物車", crumbs: [{ label: "購物車" }], body: pageHead("購物車") + `<div class="ds-empty">購物車目前沒有商品。<a href="/">前往選購</a></div>` });
    const subtotal = lines.reduce((s, l) => s + l.priced.unitPrice * l.qty, 0);
    const blocked = lines.some((l) => l.priced.issues.some((i) => i.level === "error" && !["partly_outside", "low_resolution"].includes(i.code)));
    return shopPage(c, {
      title: "購物車",
      crumbs: [{ label: "購物車" }],
      body: `${fontLink(lines.map((l) => l.product))}${pageHead("購物車", { sub: `共 ${lines.reduce((n, l) => n + l.qty, 0)} 件商品` })}<div class="row g-4"><div class="col-lg-8"><div class="ds-list">${lines
        .map(
          (l) => `<div class="ds-line ds-line-cart">
          ${l.doc.mode === "custom" ? `<span class="ds-line-img">${customSvg(l.product.config as CustomConfig, l.doc)}</span>` : `<img class="ds-line-img" src="/api/designs/${esc(l.designId)}/preview.png" alt="" loading="lazy">`}
          <div class="flex-grow-1"><div class="fw-semibold">${esc(l.product.name)}</div>
            <div class="small text-muted">${l.variant ? esc(l.variant.name) + "・" : ""}${money(l.priced.unitPrice)} × ${l.qty}</div>${addonLine(l.product.mode, l.product.config, l.doc)}
            ${l.priced.issues.filter((i) => i.level === "error").map((i) => `<div class="small text-danger">${esc(i.message)}</div>`).join("")}
          </div>
          <form method="post" action="/cart/${esc(l.id)}" class="d-flex gap-2 align-items-center">
            <input type="number" class="form-control ds-qty" name="qty" min="1" max="99" value="${l.qty}" aria-label="數量">
            <button class="btn btn-outline-primary" name="op" value="edit">修改設計</button>
            <button class="btn btn-outline-secondary" name="op" value="qty">更新數量</button>
            <button class="btn btn-outline-danger" name="op" value="remove">移除</button>
          </form></div>`,
        )
        .join("")}</div></div>
        <div class="col-lg-4"><div class="ds-panel"><div class="d-flex justify-content-between"><span>商品小計</span><span class="ds-price">${money(subtotal)}</span></div>
        <div class="small text-muted mb-3">運費將於下一步選擇寄送方式後計算。</div>
        ${blocked ? `<div class="alert alert-warning py-2 small">購物車內有商品尚待修正（紅字標示），修正後方可結帳。</div>` : `<a class="btn btn-primary w-100" href="/checkout">前往結帳</a>`}
        </div></div></div>`,
    });
  });

  web.post("/cart/:id", async (c) => {
    const form = await c.req.parseBody();
    if (form.op === "edit") {
      // 另開一份來改，購物車裡的在按「更新購物車」之前不變
      const r = await app.db.query("SELECT d.product_id, d.doc FROM ds_cart_items i JOIN ds_designs d ON d.id = i.design_id WHERE i.id = $1 AND i.owner = $2", [c.req.param("id"), guestId(c)]);
      if (!r.rows[0]) return c.redirect("/cart", 303);
      const id = newId(10);
      await app.db.query("INSERT INTO ds_designs (id, product_id, owner, doc) VALUES ($1,$2,$3,$4)", [id, r.rows[0].product_id, guestId(c), JSON.stringify(r.rows[0].doc)]);
      return c.redirect(`/design/${id}?cart=${encodeURIComponent(c.req.param("id"))}`, 303);
    }
    if (form.op === "remove") await app.db.query("DELETE FROM ds_cart_items WHERE id = $1 AND owner = $2", [c.req.param("id"), guestId(c)]);
    else {
      const qty = Math.min(99, Math.max(1, Math.round(Number(form.qty) || 1)));
      await app.db.query("UPDATE ds_cart_items SET qty = $3 WHERE id = $1 AND owner = $2", [c.req.param("id"), guestId(c), qty]);
    }
    return c.redirect("/cart", 303);
  });

  // 設計預覽圖（購物車、訂單用；伺服器依設計稿畫，不信前端）
  web.get("/api/designs/:id/preview.png", async (c) => {
    const isAdmin = Boolean(c.get("admin" as never));
    const r = await app.db.query("SELECT * FROM ds_designs WHERE id = $1", [c.req.param("id")]);
    const d = r.rows[0];
    if (!d || (!isAdmin && d.owner !== getCookie(c, "ds_guest"))) return c.notFound();
    const p = await getProduct(app.db, { id: d.product_id });
    if (!p) return c.notFound();
    const png = await app.preview(p, d.doc);
    return c.body(new Uint8Array(png), 200, { "content-type": "image/png", "cache-control": "private, max-age=60" });
  });

  // ───────── 結帳 ─────────
  const STORE_COOKIE = "ds_store";
  web.get("/checkout", async (c) => {
    const lines = await cartLines(c);
    if (!lines.length) return c.redirect("/cart", 303);
    const [rules, info] = await Promise.all([shippingRules(app.db), shopInfo(app.db)]);
    const subtotal = lines.reduce((s, l) => s + l.priced.unitPrice * l.qty, 0);
    const picked = (() => {
      try {
        return JSON.parse(getCookie(c, STORE_COOKIE) ?? "null");
      } catch {
        return null;
      }
    })();
    const ecpay = Boolean(app.ecpay);
    const methods = SHIP_METHODS.filter((m) => rules.enabled[m]);
    const fee = (m: ShipMethod) => shippingFee(rules, m, subtotal);
    const err = c.req.query("e");
    return shopPage(c, {
      title: "結帳",
      crumbs: [{ label: "購物車", href: "/cart" }, { label: "結帳" }],
      error: err ? decodeURIComponent(err) : null,
      body: `${pageHead("結帳", { sub: "請填寫收件資料並選擇寄送與付款方式。" })}<form method="post" action="/checkout" class="row g-4" id="checkout">
        <div class="col-lg-8 vstack gap-3">
          <div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">收件人</h2><div class="row g-3">
            <div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-name">姓名</label><input class="form-control" id="fd-name" name="name" required maxlength="30" autocomplete="name"></div>
            <div class="col-md-6"><label class="form-label fs-6 fw-medium" for="fd-phone">手機號碼</label><input class="form-control" id="fd-phone" name="phone" required pattern="09[0-9]{8}" placeholder="例如：0912345678" inputmode="numeric" autocomplete="tel"></div>
            <div class="col-12"><label class="form-label fs-6 fw-medium" for="fd-email">Email</label><input class="form-control" id="fd-email" type="email" name="email" required maxlength="120" autocomplete="email"><div class="form-text">訂單通知將寄至此信箱。</div></div>
          </div></div>
          <div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">寄送方式</h2>
            <div class="row row-cols-1 row-cols-md-3 g-2 mb-3" role="radiogroup" aria-label="寄送方式">${methods
              .map((m, i) => `<div class="col"><input class="btn-check" type="radio" name="ship" id="ship-${m}" value="${m}" ${(picked?.method ?? methods[0]) === m || (!picked && i === 0) ? "checked" : ""}><label class="kama-choice" for="ship-${m}"><b>${SHIP_LABEL[m]}</b><span class="form-text">${fee(m) ? `運費 ${money(fee(m))}` : "免運"}</span></label></div>`)
              .join("")}</div>
            <div class="ds-ship ds-ship-cvs ps-3 border-start border-2">
              ${
                ecpay
                  ? `<div class="d-flex gap-2 align-items-center flex-wrap"><button class="btn btn-outline-primary" formaction="/checkout/map" formnovalidate>選擇門市</button>
                    <span>${picked?.storeName ? `已選擇：<strong>${esc(picked.storeName)}</strong>（${esc(picked.storeId)}）` : "尚未選擇門市"}</span></div>`
                  : `<div class="row g-3"><div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-store_name">門市名稱</label><input class="form-control" id="fd-store_name" name="store_name" maxlength="40" placeholder="例如：台北車站門市"></div>
                    <div class="col-md-6"><label class="form-label fs-6 fw-medium" for="fd-store_id">門市店號</label><input class="form-control" id="fd-store_id" name="store_id" maxlength="10" inputmode="numeric"></div>
                    <div class="col-12 form-text">測試期間尚未串接綠界電子地圖，請自行填寫門市。</div></div>`
              }
            </div>
            <div class="ds-ship ds-ship-home ps-3 border-start border-2"><label class="form-label fs-6 fw-medium" for="fd-address">地址</label><input class="form-control" id="fd-address" name="address" maxlength="120" autocomplete="street-address"></div>
          </div>
          <div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">付款方式</h2>
            <div class="vstack gap-2" role="radiogroup" aria-label="付款方式">${PAY_METHODS.map((m, i) => `<div class="form-check"><input class="form-check-input" type="radio" name="pay" id="pay-${m}" value="${m}" ${i === 0 ? "checked" : ""}><label class="form-check-label" for="pay-${m}">${PAY_LABEL[m]}</label></div>`).join("")}</div>
            <div class="form-text">${ecpay ? "下單後將前往綠界付款頁面。" : "測試期間尚未串接綠界，下單後由店家確認付款。"}</div>
          </div>
          <div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">備註（選填）</h2><textarea class="form-control" name="note" rows="2" maxlength="300" aria-label="備註"></textarea></div>
          <div class="ds-panel vstack gap-2">
            <label class="form-check"><input class="form-check-input" type="checkbox" name="agree_custom" value="1" required> <span class="form-check-label">${esc(info.customNotice)}</span></label>
            <label class="form-check"><input class="form-check-input" type="checkbox" name="agree_content" value="1" required> <span class="form-check-label">${esc(info.contentNotice)}</span></label>
            <div class="small text-muted"><a href="/terms" target="_blank" rel="noopener noreferrer">購物須知</a>・<a href="/privacy" target="_blank" rel="noopener noreferrer">隱私權政策</a></div>
          </div>
        </div>
        <div class="col-lg-4"><div class="ds-panel ds-sticky">
          ${lines.map((l) => `<div class="d-flex justify-content-between small"><span>${esc(l.product.name)} × ${l.qty}</span><span>${money(l.priced.unitPrice * l.qty)}</span></div>`).join("")}
          <hr><div class="d-flex justify-content-between"><span>商品小計</span><span>${money(subtotal)}</span></div>
          <div class="d-flex justify-content-between"><span>運費</span><span id="fee">依寄送方式</span></div>
          <div class="d-flex justify-content-between fw-semibold fs-5 mt-2"><span>合計</span><span id="total">—</span></div>
          <button class="btn btn-primary w-100 mt-3" data-busy="送出中…">送出訂單</button>
        </div></div>
        <script type="application/json" id="ds-fees">${JSON.stringify({ subtotal, fees: Object.fromEntries(methods.map((m) => [m, fee(m)])) })}</script>
      </form><script src="/checkout.js?v=${VERSION}" defer></script>`,
    });
  });

  // 綠界電子地圖：先記住表單選的寄送方式，再轉到綠界
  web.post("/checkout/map", async (c) => {
    if (!app.ecpay) return c.redirect("/checkout", 303);
    const form = await c.req.parseBody();
    const method = form.ship === "cvs_family" ? "cvs_family" : "cvs_711";
    const params = buildMapParams(app.ecpay, { subType: method === "cvs_family" ? "FAMIC2C" : "UNIMARTC2C", tradeNo: `M${Date.now()}`, replyUrl: `${app.baseUrl(c)}/ecpay/map-reply` });
    setCookie(c, STORE_COOKIE, JSON.stringify({ method }), { path: "/", sameSite: "Lax", httpOnly: true, maxAge: 3600 });
    return c.html(autoPost(ecpayMapUrl(app.ecpay), params, "正在開啟綠界門市地圖…"));
  });

  web.post("/ecpay/map-reply", async (c) => {
    const form = (await c.req.parseBody()) as Record<string, string>;
    let prev: any = null;
    try {
      prev = JSON.parse(getCookie(c, STORE_COOKIE) ?? "null");
    } catch {}
    const storeId = String(form.CVSStoreID ?? "").replace(/[^0-9A-Za-z]/g, "").slice(0, 10);
    const storeName = String(form.CVSStoreName ?? "").slice(0, 40);
    const storeAddress = String(form.CVSAddress ?? "").slice(0, 120);
    setCookie(c, STORE_COOKIE, JSON.stringify({ method: prev?.method ?? "cvs_711", storeId, storeName, storeAddress }), { path: "/", sameSite: "Lax", httpOnly: true, maxAge: 3600 });
    return c.redirect("/checkout", 303);
  });

  web.post("/checkout", async (c) => {
    const back = (msg: string) => c.redirect(`/checkout?e=${encodeURIComponent(msg)}`, 303);
    const form = (await c.req.parseBody()) as Record<string, string>;
    const name = String(form.name ?? "").trim().slice(0, 30);
    const phone = String(form.phone ?? "").trim();
    const email = String(form.email ?? "").trim().slice(0, 120);
    const ship = form.ship as ShipMethod;
    const pay = form.pay as PayMethod;
    if (!name) return back("請填寫收件人姓名。");
    if (!/^09\d{8}$/.test(phone)) return back("手機號碼須為 09 開頭的 10 碼數字，請重新輸入。");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return back("Email 格式不正確，請重新輸入。");
    if (!SHIP_METHODS.includes(ship)) return back("請選擇寄送方式。");
    if (!PAY_METHODS.includes(pay)) return back("請選擇付款方式。");
    if (form.agree_custom !== "1" || form.agree_content !== "1") return back("請勾選兩項同意事項。");
    let store: any = null;
    let address: string | null = null;
    if (ship === "home") {
      address = String(form.address ?? "").trim().slice(0, 120);
      if (address.length < 6) return back("請填寫完整地址。");
    } else {
      let picked: any = null;
      try {
        picked = JSON.parse(getCookie(c, STORE_COOKIE) ?? "null");
      } catch {}
      store = app.ecpay
        ? picked?.storeId
          ? { id: picked.storeId, name: picked.storeName, address: picked.storeAddress, via: "ecpay_map" }
          : null
        : { id: String(form.store_id ?? "").replace(/\D/g, "").slice(0, 10), name: String(form.store_name ?? "").trim().slice(0, 40), via: "manual" };
      if (!store?.id || !store?.name) return back("請選擇取貨門市。");
    }

    const lines = await cartLines(c);
    if (!lines.length) return c.redirect("/cart", 303);
    for (const l of lines) {
      const err = l.priced.issues.find((i) => i.level === "error");
      if (err) return back(`${l.product.name}：${err.message}`);
    }
    const rules = await shippingRules(app.db);
    const subtotal = lines.reduce((s, l) => s + l.priced.unitPrice * l.qty, 0);
    let fee: number;
    try {
      fee = shippingFee(rules, ship, subtotal);
    } catch {
      return back("此寄送方式目前無法選擇。");
    }
    const info = await shopInfo(app.db);
    const lookupCode = newId(4).toUpperCase().slice(0, 8);
    const orderId = newId(12);
    const orderNo = newOrderNo();
    const deadline = new Date(Date.now() + (pay === "atm" ? info.payDaysAtm * 24 : pay === "cvs_code" ? info.payHoursCvs : 24) * 3600_000);
    const parts = lines.some((l) => l.product.mode === "beads") ? await listParts(app.db) : [];

    try {
      await app.db.tx(async (q) => {
        // 扣庫存（鎖住要用的列，避免超賣）
        for (const l of lines) {
          if (l.variant && l.variant.stock !== null) {
            const r = await q("UPDATE ds_variants SET stock = stock - $2 WHERE id = $1 AND stock >= $2", [l.variant.id, l.qty]);
            if (!r.rowCount) throw new Error(`stock:${l.product.name}（${l.variant.name}）`);
          }
          if (l.doc.mode === "beads") {
            const counts = new Map<string, number>();
            for (const s of l.doc.slots) counts.set(s.beadId, (counts.get(s.beadId) ?? 0) + l.qty);
            for (const [pid, n] of counts) {
              const r = await q("UPDATE ds_bead_parts SET stock = CASE WHEN stock IS NULL THEN NULL ELSE stock - $2 END WHERE id = $1 AND (stock IS NULL OR stock >= $2)", [pid, n]);
              if (!r.rowCount) throw new Error(`stock:${parts.find((x) => x.id === pid)?.name ?? "珠子"}`);
            }
          }
        }
        await q(
          `INSERT INTO ds_orders (id, order_no, lookup_hash, owner, status, buyer_name, buyer_phone, buyer_email, ship_method, ship_store, ship_address, pay_method,
            subtotal, ship_fee, total, note, consent, pay_deadline) VALUES ($1,$2,$3,$4,'pending_payment',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
          [
            orderId,
            orderNo,
            await sha256(`${orderNo}:${lookupCode}`),
            guestId(c),
            name,
            phone,
            email,
            ship,
            store ? JSON.stringify(store) : null,
            address,
            pay,
            subtotal,
            fee,
            subtotal + fee,
            String(form.note ?? "").slice(0, 300),
            JSON.stringify({ at: new Date().toISOString(), custom: info.customNotice, content: info.contentNotice }),
            deadline,
          ],
        );
        for (const l of lines) {
          const usedParts = l.doc.mode === "beads" ? parts.filter((x) => l.doc.mode === "beads" && (l.doc.slots.some((s) => s.beadId === x.id) || x.id === l.doc.cordId || x.id === l.doc.claspId)) : null;
          await q(
            "INSERT INTO ds_order_items (id, order_id, product_snapshot, variant_name, design_snapshot, parts_snapshot, unit_price, qty) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
            [
              newId(10),
              orderId,
              JSON.stringify({ id: l.product.id, name: l.product.name, slug: l.product.slug, mode: l.product.mode, config: l.product.mode === "custom" ? snapshotConfig(l.product.config as CustomConfig) : l.product.config, vendors: l.product.vendors }),
              l.variant?.name ?? null,
              JSON.stringify(l.doc),
              usedParts ? JSON.stringify(usedParts) : null,
              l.priced.unitPrice,
              l.qty,
            ],
          );
        }
        // 只有一家可做的廠商時直接指定；多家時由後台指定
        const vendorSets = lines.map((l) => l.product.vendors);
        const common = vendorSets.reduce<string[]>((acc, v, i) => (i === 0 ? v : acc.filter((x) => v.includes(x))), []);
        if (common.length === 1) await q("UPDATE ds_orders SET vendor_id = $2 WHERE id = $1", [orderId, common[0]]);
        await q("INSERT INTO ds_order_events (order_id, actor, to_status, message) VALUES ($1, '買家', 'pending_payment', '下單')", [orderId]);
        await q("DELETE FROM ds_cart_items WHERE owner = $1", [guestId(c)]);
      });
    } catch (e: any) {
      if (String(e?.message).startsWith("stock:")) return back(`${String(e.message).slice(6)} 庫存不足，請調整數量後再送出。`);
      throw e;
    }
    await app.storage.markUsed(lines.flatMap((l) => designAssetIds(l.doc)));
    deleteCookie(c, STORE_COOKIE, { path: "/" });
    // 查詢碼只在這一刻給買家看（不存明碼）
    setCookie(c, "ds_code", `${orderNo}:${lookupCode}`, { path: "/", httpOnly: true, sameSite: "Lax", maxAge: 600 });
    return c.redirect(app.ecpay ? `/pay/${orderNo}` : `/orders/${orderNo}`, 303);
  });

  // ───────── 付款（綠界） ─────────
  web.get("/pay/:no", async (c) => {
    const r = await app.db.query("SELECT * FROM ds_orders WHERE order_no = $1 AND owner = $2", [c.req.param("no"), guestId(c)]);
    const o = r.rows[0];
    if (!o) return c.notFound();
    if (o.status !== "pending_payment" || !app.ecpay) return c.redirect(`/orders/${o.order_no}`, 303);
    const items = await app.db.query("SELECT product_snapshot, qty FROM ds_order_items WHERE order_id = $1", [o.id]);
    const params = buildCheckoutParams(app.ecpay, {
      merchantTradeNo: `${o.order_no}${String(Date.now() % 100).padStart(2, "0")}`.slice(0, 20),
      tradeDate: taipeiTime(),
      amount: o.total,
      itemName: items.rows.map((i) => `${i.product_snapshot.name} x${i.qty}`).join("#"),
      description: "DIY 客製商品",
      returnUrl: `${app.baseUrl(c)}/ecpay/return`,
      clientBackUrl: `${app.baseUrl(c)}/orders/${o.order_no}`,
      payMethod: o.pay_method,
      paymentInfoUrl: `${app.baseUrl(c)}/ecpay/info`,
    });
    return c.html(autoPost(ecpayCheckoutUrl(app.ecpay), params, "正在前往綠界付款頁面…"));
  });

  // 綠界伺服器通知：驗簽、同一筆只處理一次、金額要對
  async function ecpayNotify(c: Context, kind: "return" | "info") {
    if (!app.ecpay) return c.text("0|NoConfig", 400);
    const form = (await c.req.parseBody()) as Record<string, string>;
    if (!verifyCheckMac(form, app.ecpay)) return c.text("0|CheckMacValueError", 400);
    const mtn = String(form.MerchantTradeNo ?? "");
    const orderNo = mtn.slice(0, 14);
    const r = await app.db.query("SELECT * FROM ds_orders WHERE order_no = $1", [orderNo]);
    const o = r.rows[0];
    if (!o) return c.text("0|OrderNotFound", 400);
    const ok = kind === "return" && form.RtnCode === "1";
    const status = kind === "info" ? "info" : ok ? "paid" : `fail_${String(form.RtnCode ?? "").slice(0, 6)}`;
    const ins = await app.db.query(
      "INSERT INTO ds_payments (order_id, provider, trade_no, merchant_trade_no, amount, status, raw) VALUES ($1,'ecpay',$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
      [o.id, form.TradeNo ?? null, mtn, Number(form.TradeAmt ?? 0), status, JSON.stringify({ ...form, CheckMacValue: undefined })],
    );
    if (ins.rowCount && ok) {
      if (Number(form.TradeAmt) !== o.total) {
        await app.db.query("INSERT INTO ds_order_events (order_id, actor, message) VALUES ($1,'綠界',$2)", [o.id, `付款金額 ${form.TradeAmt} 與訂單金額 ${o.total} 不符，未更新為已付款，請人工確認`]);
      } else {
        const u = await app.db.query("UPDATE ds_orders SET status = 'paid', paid_at = now(), updated_at = now() WHERE id = $1 AND status = 'pending_payment'", [o.id]);
        if (u.rowCount) await app.db.query("INSERT INTO ds_order_events (order_id, actor, from_status, to_status, message) VALUES ($1,'綠界','pending_payment','paid',$2)", [o.id, `綠界交易 ${String(form.TradeNo ?? "")}`]);
      }
    } else if (ins.rowCount && kind === "info") {
      await app.db.query("INSERT INTO ds_order_events (order_id, actor, message) VALUES ($1,'綠界',$2)", [o.id, form.PaymentNo ? `超商繳費代碼已產生，期限 ${form.ExpireDate ?? ""}` : `ATM 虛擬帳號已產生，期限 ${form.ExpireDate ?? ""}`]);
    }
    return c.text("1|OK");
  }
  web.post("/ecpay/return", (c) => ecpayNotify(c, "return"));
  web.post("/ecpay/info", (c) => ecpayNotify(c, "info"));

  // ───────── 訂單（買家） ─────────
  async function orderPage(c: Context, o: any, code: string | null) {
    const items = await app.db.query("SELECT * FROM ds_order_items WHERE order_id = $1", [o.id]);
    const ev = await app.db.query("SELECT * FROM ds_order_events WHERE order_id = $1 ORDER BY at", [o.id]);
    const pays = await app.db.query("SELECT raw FROM ds_payments WHERE order_id = $1 AND status = 'info' ORDER BY received_at DESC LIMIT 1", [o.id]);
    const payInfo = pays.rows[0]?.raw;
    const st = o.status as OrderStatus;
    return shopPage(c, {
      title: `訂單 ${o.order_no}`,
      crumbs: [{ label: "訂單查詢", href: "/orders/lookup" }, { label: o.order_no }],
      body: `${
        code
          ? `<div class="alert alert-success"><div class="fw-semibold">訂單已送出，謝謝您。</div>訂單編號 <strong>${esc(o.order_no)}</strong>，查詢碼 <strong class="ds-code">${esc(code)}</strong>。<br>
          <span class="small">查詢碼僅顯示這一次，請截圖或抄錄。更換裝置或清除瀏覽紀錄後，須以「訂單編號、查詢碼、手機末四碼」查詢訂單。</span></div>`
          : ""
      }
      <div class="row g-4"><div class="col-lg-8"><div class="ds-panel">
        <div class="d-flex justify-content-between align-items-center mb-2"><h1 class="fs-5 fw-bold mb-0">訂單 ${esc(o.order_no)}</h1>${badge(STATUS_TONE[st], STATUS_LABEL[st])}</div>
        ${
          st === "pending_payment"
            ? app.ecpay
              ? `<p>尚未付款，付款期限 ${fmtTime(o.pay_deadline)}。<a class="btn btn-primary btn-sm ms-2" href="/pay/${esc(o.order_no)}">前往付款</a></p>`
              : `<p class="text-muted">測試期間尚未串接綠界，將由店家確認付款。</p>`
            : ""
        }
        ${payInfo?.PaymentNo ? `<p>超商繳費代碼：<strong>${esc(payInfo.PaymentNo)}</strong>（期限 ${esc(payInfo.ExpireDate ?? "")}）</p>` : ""}
        ${payInfo?.vAccount ? `<p>ATM 轉帳：銀行代碼 <strong>${esc(payInfo.BankCode ?? "")}</strong>、帳號 <strong>${esc(payInfo.vAccount)}</strong>（期限 ${esc(payInfo.ExpireDate ?? "")}）</p>` : ""}
        ${o.tracking_no ? `<p>物流單號：<strong>${esc(o.tracking_no)}</strong></p>` : ""}
        <div class="ds-list">${items.rows
          .map(
            (i) => `<div class="ds-line"><div class="flex-grow-1"><div class="fw-semibold">${esc(i.product_snapshot.name)}</div>
            <div class="small text-muted">${i.variant_name ? esc(i.variant_name) + "・" : ""}${money(i.unit_price)} × ${i.qty}</div>${addonLine(i.product_snapshot.mode, i.product_snapshot.config, i.design_snapshot)}</div></div>`,
          )
          .join("")}</div>
        <hr><div class="d-flex justify-content-between"><span>商品</span><span>${money(o.subtotal)}</span></div>
        <div class="d-flex justify-content-between"><span>運費（${SHIP_LABEL[o.ship_method as ShipMethod]}）</span><span>${money(o.ship_fee)}</span></div>
        <div class="d-flex justify-content-between fw-semibold"><span>合計</span><span>${money(o.total)}</span></div>
      </div></div>
      <div class="col-lg-4"><div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">訂單進度</h2><ol class="ds-timeline">${ev.rows
        .map((e) => `<li><span class="text-muted small">${fmtTime(e.at)}</span> ${e.to_status ? esc(STATUS_LABEL[e.to_status as OrderStatus] ?? e.to_status) : ""} <span class="small">${esc(e.message)}</span></li>`)
        .join("")}</ol></div></div></div>`,
    });
  }

  web.get("/orders/:no", async (c, next) => {
    if (c.req.param("no") === "lookup") return next(); // 「訂單查詢」頁在下面，別被當成訂單編號
    const r = await app.db.query("SELECT * FROM ds_orders o WHERE order_no = $1 AND (owner = $2 OR EXISTS (SELECT 1 FROM ds_order_devices d WHERE d.order_id = o.id AND d.device = $2))", [c.req.param("no"), guestId(c)]);
    const o = r.rows[0];
    if (!o) return c.redirect("/orders/lookup", 303);
    const flash = getCookie(c, "ds_code");
    let code: string | null = null;
    if (flash?.startsWith(`${o.order_no}:`)) {
      code = flash.slice(o.order_no.length + 1);
      deleteCookie(c, "ds_code", { path: "/" });
    }
    return orderPage(c, o, code);
  });

  web.get("/orders/lookup", async (c) => {
    const mine = await app.db.query("SELECT order_no, status, total, created_at FROM ds_orders o WHERE owner = $1 OR EXISTS (SELECT 1 FROM ds_order_devices d WHERE d.order_id = o.id AND d.device = $1) ORDER BY created_at DESC LIMIT 20", [guestId(c)]);
    return shopPage(c, {
      title: "訂單查詢",
      crumbs: [{ label: "訂單查詢" }],
      error: c.req.query("e") ? "查無此訂單，請確認訂單編號、查詢碼與手機末四碼。" : null,
      body: `${pageHead("訂單查詢")}<div class="row g-4"><div class="col-lg-5"><div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">以訂單編號查詢</h2>
        <form method="post" action="/orders/lookup" class="vstack gap-3">
          <div><label class="form-label fs-6 fw-medium" for="lk-no">訂單編號</label><input class="form-control" id="lk-no" name="no" placeholder="例如：DS261221ABCDEF" required maxlength="20"></div>
          <div><label class="form-label fs-6 fw-medium" for="lk-code">查詢碼</label><input class="form-control" id="lk-code" name="code" required maxlength="12"></div>
          <div><label class="form-label fs-6 fw-medium" for="lk-p4">手機末四碼</label><input class="form-control" id="lk-p4" name="phone4" required pattern="[0-9]{4}" inputmode="numeric"></div>
          <button class="btn btn-primary">查詢</button></form></div></div>
        <div class="col-lg-7"><div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">本裝置的訂單</h2>${
          mine.rows.length
            ? `<div class="ds-list">${mine.rows
                .map((o) => `<a class="ds-line" href="/orders/${esc(o.order_no)}"><div class="flex-grow-1">${esc(o.order_no)}<div class="small text-muted">${fmtTime(o.created_at)}・${money(o.total)}</div></div>${badge(STATUS_TONE[o.status as OrderStatus], STATUS_LABEL[o.status as OrderStatus])}</a>`)
                .join("")}</div>`
            : `<div class="text-muted">目前沒有訂單。</div>`
        }</div></div></div>`,
    });
  });

  web.post("/orders/lookup", async (c) => {
    const form = (await c.req.parseBody()) as Record<string, string>;
    const no = String(form.no ?? "").trim().toUpperCase();
    const code = String(form.code ?? "").trim().toUpperCase();
    const r = await app.db.query("SELECT * FROM ds_orders WHERE order_no = $1", [no]);
    const o = r.rows[0];
    const ok = o && timingSafeEqual(o.lookup_hash, await sha256(`${no}:${code}`)) && String(o.buyer_phone).slice(-4) === String(form.phone4 ?? "");
    if (!ok) return c.redirect("/orders/lookup?e=1", 303);
    // 查到後這台裝置也可以看（原本下單的裝置照樣看得到），之後不用再輸入
    await app.db.query("INSERT INTO ds_order_devices (order_id, device) VALUES ($1, $2) ON CONFLICT DO NOTHING", [o.id, guestId(c)]);
    return c.redirect(`/orders/${o.order_no}`, 303);
  });

  // ───────── 說明頁 ─────────
  web.get("/terms", async (c) => {
    const info = await shopInfo(app.db);
    return shopPage(c, {
      title: "購物須知",
      crumbs: [{ label: "購物須知" }],
      body: `<div class="ds-panel ds-prose"><h1 class="fs-5 fw-bold mb-0">購物須知</h1>
      <div class="alert alert-warning small">本頁為測試版草稿，正式販售前須經律師確認（客製商品鑑賞期、退換貨、上傳內容之責任）。</div>
      <h2 class="fs-6 fw-bold mb-3">客製商品與鑑賞期</h2><p>${esc(info.customNotice)}</p>
      <h2 class="fs-6 fw-bold mb-3">上傳的圖片與文字</h2><p>${esc(info.contentNotice)}</p>
      <h2 class="fs-6 fw-bold mb-3">付款與出貨</h2><p>付款完成後開始製作，由合作工廠製作並寄出；訂單進度可於「訂單查詢」檢視。超商代碼與 ATM 轉帳須於期限內完成付款，逾期訂單將自動取消。</p>
      <h2 class="fs-6 fw-bold mb-3">聯絡客服</h2><p>${info.serviceEmail ? `Email：${esc(info.serviceEmail)}` : "（客服資訊尚未設定）"}${info.servicePhone ? `　電話：${esc(info.servicePhone)}` : ""}</p></div>`,
    });
  });
  web.get("/privacy", (c) =>
    shopPage(c, {
      title: "隱私權政策",
      crumbs: [{ label: "隱私權政策" }],
      body: `<div class="ds-panel ds-prose"><h1 class="fs-5 fw-bold mb-0">隱私權政策</h1>
      <div class="alert alert-warning small">本頁為測試版草稿，正式販售前須經律師確認。</div>
      <p>本站僅蒐集寄送與聯絡所需之資料：收件人姓名、手機號碼、Email、取貨門市或地址。無須註冊帳號，亦不儲存密碼。</p>
      <p>您上傳的圖片僅用於製作您的訂單；收件資料僅提供出貨所需之部分予負責製作與出貨的工廠。付款由綠界處理，本站不會取得您的信用卡號。</p>
      <p>使用 AI 生圖時，您輸入的描述將傳送至 Google（Gemini API）產生圖片；本站不保存描述內容，僅記錄使用次數。請勿於描述中填寫個人資料。</p>
      <p>本裝置將儲存一組隨機代號（cookie），用於保存您的設計、購物車與訂單。未下單的草稿與上傳圖片將定期清除。</p>
      <p>如需查詢、更正或刪除您的資料，請聯絡客服。</p></div>`,
    }),
  );
}

export function autoPost(action: string, params: Record<string, string>, text: string): string {
  return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>${esc(text)}</title><body style="font-family:system-ui;padding:2rem">
  <p>${esc(text)}</p><form id="f" method="post" action="${esc(action)}">${Object.entries(params)
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
    .join("")}<button>若未自動前往，請點選此處</button></form><script src="/autopost.js"></script></body></html>`;
}
