import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { Hono, Context } from "hono";
import { addonLine, B, blocksOf, cleanCustomConfig, cleanCustomDoc, customProblems, customSvg, FONT_IDS, loadLib, saveLibItem, storedConfig, type CustomConfig, type Lib, type LibItem } from "./blocks.js";
import sharp from "sharp";
import type { App } from "./app.js";
import { adminConfigured, adminMissing, adminPage, badge, clientIp, dangerZone, endAdmin, esc, fmtTime, front, L, money, pageHead, passwordHints, passwordOk, guestId, saveBar, section, SETTINGS_TABS, split, startAdmin, VERSION } from "./web.js";
import { coverSvg, SAMPLE_PRODUCTS } from "./sample-products.js";
import { kamaIcon, subTabsHtml } from "./vendor/kama-layout/index.js";
import { newId } from "./vendor/kama-core/index.js";
import { AUDIT_CSS, mountAudit, passwordActor } from "./vendor/kama-audit/index.js";
import { sniffImage } from "./vendor/kama-photo/index.js";
import {
  ORDER_STATUSES,
  PAY_LABEL,
  SHIP_LABEL,
  SHIP_METHODS,
  STATUS_LABEL,
  STATUS_TONE,
  canMove,
  isStatus,
  nextStatuses,
  DEFAULT_SHIPPING,
  type OrderStatus,
  type ShipMethod,
  type ShippingRules,
} from "../shared/shop-core/src/index.js";
import { cleanConfig, getProduct, listParts, listProducts, listStickers, setSetting, shippingRules, shopInfo, viewNames, DEFAULT_SHOP, type ShopInfo } from "./shop.js";
import { mountSets, newSetForm, setBar, setPanels } from "./routes-sets.js";
import { cleanSets, DEFAULT_SET, listSets, setChips, setKindOf, SET_KINDS, type AssetSet } from "./sets.js";
import { SAMPLE_STICKERS } from "./sample-stickers.js";
import { cleanBeadsConfig, cleanPrintConfig, DEFAULT_BEADS_CONFIG, DEFAULT_TOTE_CONFIG, FONTS, type PrintConfig, type BeadsConfig } from "./product.js";
import { AI_MODEL, AI_SIZES, AI_STYLES, aiSettings, TWD_PER_USD, type AiSettings, type AiSize } from "./ai-image.js";
import { assemblyFor, generatePrintFiles } from "./fulfil.js";
import { cleanOutput, DEFAULT_OUTPUT } from "./render.js";

const actor = passwordActor();
const PART_KINDS: Record<string, string> = { bead: "珠子", letter: "字母珠", spacer: "隔珠", charm: "吊牌", cord: "繩子", clasp: "扣頭" };

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const int = (v: unknown, min: number, max: number, d = 0) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};
const optInt = (v: unknown) => (v === "" || v === undefined || v === null ? null : int(v, 0, 1_000_000));
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

async function saveImage(app: App, file: unknown, kind: "blank" | "cover" | "part" | "sticker") {
  if (!file || typeof file === "string" || !(file as File).size) return null;
  const f = file as File;
  if (f.size > 4 * 1024 * 1024) throw new Error("圖片檔案須為 4 MB 以內");
  const raw = Buffer.from(await f.arrayBuffer());
  if (!sniffImage(raw)) throw new Error("圖片格式須為 JPG、PNG 或 WebP");
  const side = kind === "sticker" ? 2000 : 3000;
  const img = sharp(raw).rotate().resize({ width: side, height: side, fit: "inside", withoutEnlargement: true });
  const meta = await sharp(raw).metadata();
  const out = meta.hasAlpha ? await img.png().toBuffer({ resolveWithObject: true }) : await img.jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
  const saved = await app.storage.save({ kind, mime: meta.hasAlpha ? "image/png" : "image/jpeg", data: out.data, width: out.info.width, height: out.info.height, used: true });
  return saved.id;
}

/** 左邊列表、右邊內容（使用者偏好：兩欄，不用回上一頁找選單） */

/** 目前在哪個素材庫：網址沒寫就看選中的素材，再不然是預設素材庫 */
const libOf = (sets: { id: string }[], q: string | undefined, cur: { sets: string[] } | null) => (q === "new" ? "new" : sets.some((x) => x.id === q) ? q! : cur ? (cur.sets.includes(DEFAULT_SET) ? DEFAULT_SET : (cur.sets[0] ?? DEFAULT_SET)) : DEFAULT_SET);
const libQ = (lib: string) => (lib === DEFAULT_SET ? "" : `&lib=${encodeURIComponent(lib)}`);

export function mountAdmin(web: Hono<any>, app: App) {
  const isAdmin = (c: Context) => Boolean(c.get("admin" as never));

  // 登入
  web.get("/login", (c) =>
    isAdmin(c)
      ? c.redirect("/admin", 303)
      : front(c).render(c, {
          title: "登入",
          area: "auth",
          body: `<h1 class="fs-5 fw-bold mb-0">登入</h1><p class="ds-sub">會員登入尚未開放。購物無須登入，訂單可用查詢碼查看。</p><div class="d-grid gap-2 mt-3"><a class="btn btn-primary" href="/">瀏覽商品</a><a class="btn btn-outline-secondary" href="/orders/lookup">訂單查詢</a></div>`,
          rescue: { href: "/admin/login" },
        }),
  );

  web.get("/admin/login", (c) => {
    const configured = adminConfigured(app.env);
    return L.render(c, {
      title: "系統管理登入",
      area: "auth",
      error: c.req.query("e") === "locked" ? "密碼錯誤次數過多，請於 15 分鐘後再試。" : c.req.query("e") ? "管理密碼不正確。請按「顯示」確認輸入內容，並留意大小寫。" : null,
      body: configured
        ? `<h1 class="fs-5 fw-bold mb-0">🔒 系統管理</h1><p class="ds-sub">測試期間尚未串接會員登入，請以管理密碼登入系統管理與廠商後台。</p>
          <form method="post" action="/admin/login" class="mt-3"><label class="form-label fs-6 fw-medium" for="adm-pw">管理密碼</label><div class="input-group mb-3"><input type="password" class="form-control" id="adm-pw" name="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" required><button type="button" class="btn btn-outline-secondary" data-peek="adm-pw" aria-pressed="false" style="flex:none;width:auto;min-width:4rem">顯示</button></div>
          <button class="btn btn-primary w-100">登入</button></form>`
        : `<h1 class="fs-5 fw-bold mb-0">🔒 系統管理尚未啟用</h1><p class="small">下列設定須於 Vercel 專案 diy-studio 的環境變數修正：</p>
          <ul class="small">${adminMissing(app.env).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <p class="small text-muted mb-0">設定完成並重新部署後，本頁將顯示密碼欄位。</p>`,
    });
  });

  web.post("/admin/login", async (c) => {
    const ip = clientIp(c);
    const fails = await app.db.query("SELECT count(*)::int AS n FROM ds_login_attempts WHERE ip = $1 AND NOT ok AND at > now() - interval '15 minutes'", [ip]);
    if (fails.rows[0]!.n >= 5) return c.redirect("/admin/login?e=locked", 303);
    const form = await c.req.parseBody();
    const ok = passwordOk(app.env, String(form.password ?? ""));
    await app.db.query("INSERT INTO ds_login_attempts (ip, ok) VALUES ($1, $2)", [ip, ok]);
    await app.db.query("DELETE FROM ds_login_attempts WHERE at < now() - interval '1 day'");
    if (!ok) {
      console.warn(JSON.stringify({ level: "warn", msg: "管理密碼不符", ...passwordHints(app.env, String(form.password ?? "")) }));
      return c.redirect("/admin/login?e=1", 303);
    }
    startAdmin(c, app.env);
    return c.redirect("/admin", 303);
  });

  web.post("/admin/logout", (c) => {
    endAdmin(c);
    return c.redirect("/?out=1", 303);
  });

  web.use("/admin/*", async (c, next) => {
    if (c.req.path === "/admin/login") return next();
    if (!isAdmin(c)) return c.redirect("/admin/login", 303);
    await next();
  });
  web.get("/admin", async (c) => {
    if (!isAdmin(c)) return c.redirect("/admin/login", 303);
    const counts = await app.db.query("SELECT status, count(*)::int AS n FROM ds_orders GROUP BY status");
    const by = new Map(counts.rows.map((r) => [r.status, r.n]));
    const unassigned = (await app.db.query("SELECT count(*)::int AS n FROM ds_orders WHERE vendor_id IS NULL AND status IN ('paid','in_production')")).rows[0]!.n;
    const today = (await app.db.query("SELECT count(*)::int AS n, coalesce(sum(total),0)::int AS s FROM ds_orders WHERE created_at > date_trunc('day', now() AT TIME ZONE 'Asia/Taipei') AT TIME ZONE 'Asia/Taipei' AND status NOT IN ('cancelled','payment_expired')")).rows[0]!;
    const products = (await app.db.query("SELECT count(*) FILTER (WHERE active)::int AS on, count(*)::int AS all FROM ds_products")).rows[0]!;
    // 平常安靜，有待處理或有問題才上色（介面UX規範第四節第 16 點）
    const tile = (label: string, n: number, href: string, tone: "" | "todo" | "alert" = "") =>
      `<div class="col"><a class="ds-tile w-100 h-100${n > 0 && tone ? ` ds-tile-${tone}` : ""}" href="${href}"><div class="ds-tile-n">${n}</div><div class="ds-tile-l">${esc(label)}</div></a></div>`;
    const setupTodo = [
      !products.all ? `<li>尚未建立產品：請至<a href="/admin/products">產品</a>新增，或建立範例資料。</li>` : "",
      !(await app.db.query("SELECT 1 FROM ds_vendors LIMIT 1")).rows.length ? `<li>尚未建立廠商：請至<a href="/admin/vendors">廠商</a>新增。</li>` : "",
      !app.ecpay ? `<li>尚未設定綠界金流：測試期間可由後台確認付款。詳見<a href="/admin/settings/services">外部服務</a>。</li>` : "",
      !app.env.BLOB_READ_WRITE_TOKEN ? `<li>圖片目前儲存於資料庫（測試用）。詳見<a href="/admin/settings/services">外部服務</a>。</li>` : "",
    ].join("");
    return adminPage(c, {
      title: "總覽",
      crumbs: [],
      body: `${pageHead("總覽", { sub: `今日訂單 ${today.n} 筆，金額 ${money(today.s)}；上架中產品 ${products.on}／${products.all} 個。`, actions: `<a class="btn btn-primary" href="/admin/orders?status=paid">處理待製作訂單</a>` })}
      <div class="row row-cols-2 row-cols-md-3 row-cols-xl-6 g-3 mb-3">
        ${tile("已付款待製作", by.get("paid") ?? 0, "/admin/orders?status=paid", "todo")}
        ${tile("尚未指定廠商", unassigned, "/admin/orders?vendor=none", "alert")}
        ${tile("物流異常", by.get("shipping_issue") ?? 0, "/admin/orders?status=shipping_issue", "alert")}
        ${tile("待付款", by.get("pending_payment") ?? 0, "/admin/orders?status=pending_payment")}
        ${tile("製作中", by.get("in_production") ?? 0, "/admin/orders?status=in_production")}
        ${tile("已出貨", by.get("shipped") ?? 0, "/admin/orders?status=shipped")}
      </div>
      ${setupTodo ? `<div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">待完成的設定</h2><ul class="mb-0">${setupTodo}</ul></div>` : ""}`,
    });
  });

  // ───────── 訂單 ─────────
  web.get("/admin/orders", async (c) => {
    const status = c.req.query("status");
    const vendor = c.req.query("vendor");
    const q = str(c.req.query("q"), 40);
    const id = c.req.query("id");
    const where: string[] = [];
    const params: unknown[] = [];
    if (status && isStatus(status)) where.push(`status = $${params.push(status)}`);
    if (vendor === "none") where.push("vendor_id IS NULL AND status IN ('paid','in_production')");
    else if (vendor) where.push(`vendor_id = $${params.push(vendor)}`);
    if (q) where.push(`(order_no ILIKE $${params.push(`%${q}%`)} OR buyer_name ILIKE $${params.length})`);
    const list = await app.db.query(`SELECT id, order_no, status, buyer_name, total, created_at, vendor_id FROM ds_orders ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY created_at DESC LIMIT 200`, params);
    const vendors = await app.db.query("SELECT id, name, active FROM ds_vendors ORDER BY name");
    const vname = new Map(vendors.rows.map((v) => [v.id, v.name]));
    const qs = (o: Record<string, string | undefined>) => {
      const u = new URLSearchParams();
      for (const [k, v] of Object.entries({ status, vendor, q, ...o })) if (v) u.set(k, v);
      return `/admin/orders?${u}`;
    };
    // 常用狀態直接列出，其餘收進「其他狀態」，避免一排十幾個選項擠成好幾行
    const COMMON: OrderStatus[] = ["pending_payment", "paid", "in_production", "shipped", "shipping_issue"];
    const rest = ORDER_STATUSES.filter((s) => !COMMON.includes(s));
    const chipA = (s: OrderStatus, cls: string) => `<a class="${cls} ${status === s ? "active" : ""}" href="${qs({ status: s, id: undefined })}"${status === s ? ' aria-current="true"' : ""}>${STATUS_LABEL[s]}</a>`;
    const restOn = rest.find((s) => s === status);
    const chips = `<nav class="kama-subtabs ds-filter" aria-label="訂單狀態"><a class="kama-subtab ${!status ? "active" : ""}" href="${qs({ status: undefined, id: undefined })}"${!status ? ' aria-current="true"' : ""}>全部</a>${COMMON.map((s) => chipA(s, "kama-subtab")).join("")}
      <details class="kama-more${restOn ? " active" : ""}"><summary>${restOn ? STATUS_LABEL[restOn] : "其他狀態"} ${kamaIcon("chevron-down")}</summary><div class="kama-more-menu">${rest.map((s) => chipA(s, "")).join("")}</div></details></nav>`;
    const left = `<form class="mb-2" method="get"><input class="form-control" name="q" value="${esc(q)}" placeholder="例如：DS261221 或姓名" aria-label="搜尋訂單編號或姓名">${status ? `<input type="hidden" name="status" value="${esc(status)}">` : ""}</form>
      <div class="ds-list">${
        list.rows.length
          ? list.rows
              .map(
                (o) => `<a class="ds-line ${o.id === id ? "on" : ""}" href="${qs({ id: o.id })}"${o.id === id ? ' aria-current="true"' : ""}><div class="flex-grow-1"><div class="ds-line-t">${esc(o.order_no)}</div>
              <div class="small text-muted">${fmtTime(o.created_at)}・${esc(o.buyer_name)}・${money(o.total)}${o.vendor_id ? `・${esc(vname.get(o.vendor_id) ?? "")}` : ""}</div></div>${badge(STATUS_TONE[o.status as OrderStatus], STATUS_LABEL[o.status as OrderStatus])}</a>`,
              )
              .join("")
          : `<div class="ds-empty">沒有符合條件的訂單。${status || q || vendor ? `<a href="/admin/orders">清除篩選</a>` : ""}</div>`
      }</div>`;
    const right = id ? await orderDetail(c, id, vendors.rows) : `<div class="ds-empty">請由左側選擇訂單。</div>`;
    return adminPage(c, { title: "訂單", crumbs: [{ label: "訂單" }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: pageHead("訂單", { sub: `${status && isStatus(status) ? `「${STATUS_LABEL[status]}」` : vendor === "none" ? "尚未指定廠商" : "全部"}，共 ${list.rows.length} 筆。` }) + chips + split(left, right, id ? { open: { title: "訂單內容", close: qs({ id: undefined }) } } : { idle: true }) });
  });

  async function orderDetail(c: Context, id: string, vendors: any[]) {
    const r = await app.db.query("SELECT * FROM ds_orders WHERE id = $1", [id]);
    const o = r.rows[0];
    if (!o) return `<div class="ds-empty">查無此訂單。</div>`;
    const items = await app.db.query("SELECT * FROM ds_order_items WHERE order_id = $1", [id]);
    const ev = await app.db.query("SELECT * FROM ds_order_events WHERE order_id = $1 ORDER BY at DESC", [id]);
    // 能指定的廠商：每個項目產品都能做的廠商
    const sets: string[][] = items.rows.map((i) => i.product_snapshot.vendors ?? []);
    const allowed = vendors.filter((v) => sets.every((s) => s.length === 0 || s.includes(v.id)));
    const st = o.status as OrderStatus;
    const next = nextStatuses(st);
    const store = o.ship_store;
    return `<div class="ds-panel">
      <div class="d-flex justify-content-between align-items-start gap-2 mb-2"><div><h2 class="fs-6 fw-bold mb-0">訂單 ${esc(o.order_no)}</h2><div class="small text-muted">${fmtTime(o.created_at)} 成立</div></div>${badge(STATUS_TONE[st], STATUS_LABEL[st])}</div>
      <div class="row g-3 small">
        <div class="col-md-6"><div class="text-muted">收件人</div>${esc(o.buyer_name)}・${esc(o.buyer_phone)}<br>${esc(o.buyer_email)}</div>
        <div class="col-md-6"><div class="text-muted">寄送</div>${SHIP_LABEL[o.ship_method as ShipMethod]}<br>${store ? `${esc(store.name)}（${esc(store.id)}）${store.via === "manual" ? " <span class='ds-note'>買家自行填寫</span>" : ""}` : esc(o.ship_address ?? "")}</div>
        <div class="col-md-6"><div class="text-muted">付款</div>${PAY_LABEL[o.pay_method as keyof typeof PAY_LABEL]}・${money(o.total)}（運費 ${money(o.ship_fee)}）${o.paid_at ? `<br>付款時間 ${fmtTime(o.paid_at)}` : ""}</div>
        <div class="col-md-6"><div class="text-muted">買家備註</div>${esc(o.note) || "—"}</div>
      </div></div>

      <div class="ds-panel mt-3"><h3 class="fs-6 fw-bold mb-3">商品與檔案</h3>${itemFonts(items.rows)}${items.rows
        .map((i) => {
          const spec = i.print_spec;
          const hasSheet = i.product_snapshot.mode !== "print";
          const files = (spec?.files ?? []) as { label: string; id: string }[];
          return `<div class="ds-line align-items-start">${itemPic(o.id, i)}
          <div class="flex-grow-1"><div class="fw-semibold">${esc(i.product_snapshot.name)} × ${i.qty}</div><div class="small text-muted">${i.variant_name ? esc(i.variant_name) + "・" : ""}${money(i.unit_price)}</div>${addonLine(i.product_snapshot.mode, i.product_snapshot.config, i.design_snapshot)}
          <div class="d-flex flex-wrap gap-2 mt-2">
            ${files.map((f) => `<a class="btn btn-sm btn-outline-primary" href="/files/${esc(f.id)}?download=${esc(o.order_no)}">下載 ${esc(f.label)}</a>`).join("")}
            <form method="post" action="/admin/orders/${esc(o.id)}/items/${esc(i.id)}/print"><button class="btn btn-sm btn-outline-secondary" data-busy="產生中…">${files.length ? "重新產生印刷檔" : "產生印刷檔"}</button></form>
            ${hasSheet ? `<a class="btn btn-sm btn-outline-secondary" href="/admin/orders/${esc(o.id)}/items/${esc(i.id)}/assembly" target="_blank" rel="noopener noreferrer">${sheetName(i)}</a><a class="btn btn-sm btn-outline-secondary" href="/admin/orders/${esc(o.id)}/items/${esc(i.id)}/assembly?format=csv">${sheetName(i)} CSV</a>` : ""}
          </div>${spec?.at ? `<div class="small text-muted mt-1">印刷檔於 ${fmtTime(spec.at)} 產生：${esc(spec.output.format.toUpperCase())}、${spec.output.dpi} dpi</div>` : ""}</div></div>`;
        })
        .join("")}</div>

      <div class="row g-3 mt-0">
        <div class="col-md-6"><div class="ds-panel h-100"><h3 class="fs-6 fw-bold mb-3">變更狀態</h3>${
          next.length
            ? `<form method="post" action="/admin/orders/${esc(o.id)}/status" class="vstack gap-3">
              <div class="kama-chips" role="radiogroup" aria-label="新的狀態">${next.map((s, i) => `<label class="kama-chip fs-6"><input type="radio" name="to" value="${s}" ${i === 0 ? "checked" : ""}> <span>${STATUS_LABEL[s]}</span></label>`).join("")}</div>
              <div><label class="form-label fs-6 fw-medium" for="st-msg">說明</label><input class="form-control" id="st-msg" name="message" maxlength="200"><div class="form-text">取消、退款、物流異常須填寫原因；買家可於訂單頁看到此說明。</div></div>
              <div><button class="btn btn-primary" data-busy="送出中…" data-ask="確定要變更此訂單的狀態嗎？買家將於訂單頁看到新的狀態。" data-ask-ok="變更狀態">變更狀態</button></div></form>`
            : `<div class="text-muted small">此訂單已結束，無法再變更狀態。</div>`
        }</div></div>
        <div class="col-md-6"><div class="ds-panel h-100"><h3 class="fs-6 fw-bold mb-3">廠商與物流</h3>
          <form method="post" action="/admin/orders/${esc(o.id)}/fulfil" class="vstack gap-3">
            <div><label class="form-label fs-6 fw-medium" for="ff-ven">製作廠商</label><select class="form-select" id="ff-ven" name="vendor_id"><option value="">尚未指定</option>${allowed.map((v) => `<option value="${esc(v.id)}" ${o.vendor_id === v.id ? "selected" : ""}>${esc(v.name)}${v.active ? "" : "（停用）"}</option>`).join("")}</select>
            ${allowed.length ? "" : `<div class="small text-danger">沒有廠商可製作此訂單的全部商品，請至產品設定可製作的廠商。</div>`}</div>
            <div><label class="form-label fs-6 fw-medium" for="ff-trk">物流單號</label><input class="form-control" id="ff-trk" name="tracking_no" value="${esc(o.tracking_no)}" maxlength="40"></div>
            <div><label class="form-label fs-6 fw-medium" for="ff-note">內部備註（買家不可見）</label><textarea class="form-control" id="ff-note" name="admin_note" rows="2" maxlength="500">${esc(o.admin_note)}</textarea></div>
            <div><button class="btn btn-outline-primary">儲存廠商與物流</button></div></form></div></div>
      </div>

      <div class="ds-panel mt-3"><h3 class="fs-6 fw-bold mb-3">處理紀錄</h3><ol class="ds-timeline">${ev.rows
        .map((e) => `<li><span class="text-muted small">${fmtTime(e.at)}</span> <span class="small">${esc(e.actor)}</span> ${e.to_status ? esc(STATUS_LABEL[e.to_status as OrderStatus] ?? e.to_status) : ""} <span class="small">${esc(e.message)}</span></li>`)
        .join("")}</ol></div>`;
  }

  web.post("/admin/orders/:id/status", async (c) => {
    const id = c.req.param("id");
    const form = await c.req.parseBody();
    const to = String(form.to ?? "");
    const message = str(form.message, 200);
    const back = (k: "ok" | "e", m: string) => c.redirect(`/admin/orders?id=${encodeURIComponent(id)}&${k}=${encodeURIComponent(m)}`, 303);
    if (!isStatus(to)) return back("e", "狀態不正確。");
    if (["cancelled", "refunding", "shipping_issue"].includes(to) && !message) return back("e", "取消、退款、物流異常須填寫原因。");
    const r = await app.db.query("SELECT status FROM ds_orders WHERE id = $1", [id]);
    const from = r.rows[0]?.status as OrderStatus | undefined;
    if (!from || !canMove(from, to)) return back("e", "無法由目前狀態直接變更為所選狀態；資料可能已由他人更新，請重新整理。");
    const u = await app.db.query(`UPDATE ds_orders SET status = $3, updated_at = now() ${to === "paid" ? ", paid_at = now()" : ""} WHERE id = $1 AND status = $2`, [id, from, to]);
    if (!u.rowCount) return back("e", "此訂單已由他人更新，請重新整理。");
    // 取消時把庫存加回去
    if (to === "cancelled" || to === "payment_expired") await restock(app, id);
    await app.db.query("INSERT INTO ds_order_events (order_id, actor, from_status, to_status, message) VALUES ($1,'管理員（管理密碼）',$2,$3,$4)", [id, from, to, message || (to === "paid" ? "後台確認付款" : "")]);
    await app.audit.record({ actor, action: "變更訂單狀態", entity: { type: "order", id, label: id }, before: { status: STATUS_LABEL[from] }, after: { status: STATUS_LABEL[to] }, summary: message || null });
    return back("ok", `已變更為「${STATUS_LABEL[to]}」`);
  });

  web.post("/admin/orders/:id/fulfil", async (c) => {
    const id = c.req.param("id");
    const form = await c.req.parseBody();
    const r = await app.db.query("SELECT vendor_id, tracking_no, admin_note FROM ds_orders WHERE id = $1", [id]);
    if (!r.rows[0]) return c.notFound();
    const vendorId = str(form.vendor_id, 40) || null;
    if (vendorId) {
      const items = await app.db.query("SELECT product_snapshot FROM ds_order_items WHERE order_id = $1", [id]);
      const ok = items.rows.every((i) => !(i.product_snapshot.vendors ?? []).length || i.product_snapshot.vendors.includes(vendorId));
      if (!ok) return c.redirect(`/admin/orders?id=${id}&e=${encodeURIComponent("此廠商無法製作此訂單的全部商品。")}`, 303);
    }
    const next = { vendor_id: vendorId, tracking_no: str(form.tracking_no, 40), admin_note: str(form.admin_note, 500) };
    await app.db.query("UPDATE ds_orders SET vendor_id = $2, tracking_no = $3, admin_note = $4, updated_at = now() WHERE id = $1", [id, next.vendor_id, next.tracking_no, next.admin_note]);
    if (r.rows[0].vendor_id !== vendorId) await app.db.query("INSERT INTO ds_order_events (order_id, actor, message) VALUES ($1,'管理員（管理密碼）',$2)", [id, vendorId ? "指定廠商" : "取消指定廠商"]);
    await app.audit.record({ actor, action: "修改訂單出貨資料", entity: { type: "order", id }, before: r.rows[0], after: next });
    return c.redirect(`/admin/orders?id=${id}&ok=${encodeURIComponent("已儲存")}`, 303);
  });

  web.post("/admin/orders/:id/items/:item/print", async (c) => {
    const { id, item } = c.req.param();
    const o = (await app.db.query("SELECT * FROM ds_orders WHERE id = $1", [id])).rows[0];
    const it = (await app.db.query("SELECT * FROM ds_order_items WHERE id = $1 AND order_id = $2", [item, id])).rows[0];
    if (!o || !it) return c.notFound();
    const r = await generatePrintFiles(app, o, it);
    await app.audit.record({ actor, action: "產生印刷檔", entity: { type: "order", id, label: o.order_no }, summary: `${r.files.length} 個檔` });
    const msg = r.files.length ? `已產生 ${r.files.length} 個印刷檔${r.missing ? `（其中 ${r.missing} 個圖層找不到檔案，請檢查）` : ""}` : "此商品沒有需要印刷的圖案。";
    return c.redirect(`/admin/orders?id=${id}&${r.missing ? "e" : "ok"}=${encodeURIComponent(msg)}`, 303);
  });

  web.get("/admin/orders/:id/items/:item/assembly", async (c) => {
    const { id, item } = c.req.param();
    const o = (await app.db.query("SELECT * FROM ds_orders WHERE id = $1", [id])).rows[0];
    const it = (await app.db.query("SELECT * FROM ds_order_items WHERE id = $1 AND order_id = $2", [item, id])).rows[0];
    if (!o || !it) return c.notFound();
    const fmt = c.req.query("format") === "csv" ? "csv" : "html";
    const out = await assemblyFor(app, o, it, fmt);
    return c.body(out.body, 200, { "content-type": out.type, ...(fmt === "csv" ? { "content-disposition": `attachment; filename="assembly-${o.order_no}.csv"` } : {}) });
  });

  web.get("/admin/orders/:id/items/:item/preview.png", async (c) => {
    const { id, item } = c.req.param();
    const it = (await app.db.query("SELECT * FROM ds_order_items WHERE id = $1 AND order_id = $2", [item, id])).rows[0];
    if (!it) return c.notFound();
    const p = it.product_snapshot;
    const png = await app.preview({ ...p, config: cleanConfig(p.mode, p.config) }, it.design_snapshot);
    return c.body(new Uint8Array(png), 200, { "content-type": "image/png", "cache-control": "private, max-age=300" });
  });

  // ───────── 產品 ─────────
  web.get("/admin/products", async (c) => productsPage(c, null));
  web.get("/admin/products/:id", async (c) => productsPage(c, c.req.param("id")));

  /** 積木商品最常做的是改積木，所以排第一、點進商品就直接打開 */
  const PRODUCT_TABS = (p: { id: string; mode: string }) => {
    const design = { key: "design", href: `/admin/products/${p.id}?tab=design`, label: p.mode === "custom" ? "積木設定" : p.mode === "print" ? "印刷範圍" : "串珠設定" };
    const basic = { key: "basic", href: `/admin/products/${p.id}?tab=basic`, label: "基本資料" };
    return [...(p.mode === "custom" ? [design, basic] : [basic, design]), { key: "variants", href: `/admin/products/${p.id}?tab=variants`, label: "款式" }];
  };
  async function productsPage(c: Context, id: string | null) {
    const products = await listProducts(app.db, false);
    const vendors = (await app.db.query("SELECT id, name, active FROM ds_vendors ORDER BY name")).rows;
    const tabQ = c.req.query("tab");
    const left = `${sectionTabs("/admin/products")}<div class="ds-list">${
      products
        .map(
          (p) => `<a class="ds-line ${p.id === id ? "on" : ""}" href="/admin/products/${esc(p.id)}"${p.id === id ? ' aria-current="true"' : ""}><div class="flex-grow-1"><div class="ds-line-t">${esc(p.name)}</div>
            <div class="small text-muted">${{ beads: "串珠", print: "疊圖", custom: "積木" }[p.mode]}・${money(p.base_price)}・${p.vendors.length} 家廠商</div></div>${p.active ? badge("success", "上架") : badge("secondary", "下架")}</a>`,
        )
        .join("") || `<div class="ds-empty">尚無產品。請由「新增產品」建立，或建立範例資料。</div>`
    }</div>`;
    const p = id ? products.find((x) => x.id === id) : null;
    const tab = tabQ === "design" || tabQ === "variants" || tabQ === "basic" ? tabQ : p?.mode === "custom" ? "design" : "basic";
    const creating = id === "new" || (!p && !products.length);
    const actions = creating && id === "new" ? "" : `<a class="btn ${creating ? "btn-outline-primary" : "btn-primary"}" href="/admin/products/new">新增產品</a>`;
    const right = p
      ? `<div class="ds-panel-head"><h2 class="fs-6 fw-bold mb-0">${esc(p.name)}</h2><div class="d-flex flex-wrap gap-2"><a class="btn btn-sm btn-outline-secondary" href="/p/${esc(p.slug)}" target="_blank" rel="noopener noreferrer">檢視商品頁</a><form method="post" action="/admin/products/${esc(p.id)}/delete"><button class="btn btn-sm btn-outline-danger" data-ask="確定要刪除商品「${esc(p.name)}」嗎？${p.active ? "此商品目前上架中，刪除後買家將無法購買。" : ""}刪除後無法復原；已成立的訂單不受影響。" data-ask-ok="刪除商品">刪除商品</button></form></div></div>
        ${subTabsHtml(PRODUCT_TABS(p), c.req.path, { active: PRODUCT_TABS(p).find((x) => x.key === tab)!.href, label: "產品設定" })}
        ${await productForm(p, vendors, tab, await listSets(app.db, setKindOf(p.mode)))}`
      : creating
        ? newProductForms(products)
        : `<div class="ds-empty">請由左側選擇產品，或由右上方新增。</div>`;
    return adminPage(c, { title: p ? `產品：${p.name}` : "產品", crumbs: p ? [{ label: "產品", href: "/admin/products" }, { label: p.name }] : [{ label: "產品" }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: pageHead("產品", { sub: `共 ${products.length} 個，上架中 ${products.filter((x) => x.active).length} 個。`, actions }) + split(left, right, p || (creating && products.length) ? { open: { title: p ? p.name : "新增產品", close: "/admin/products" } } : { idle: !creating }) });
  }

  /** 產品頁左欄上方：商品與材料庫切換 */
  const sectionTabs = (on: string) => `<div class="mb-2">${subTabsHtml([{ href: "/admin/products", label: "商品" }, { href: "/admin/lib", label: "材料庫" }], on, { active: on, label: "產品" })}</div>`;

  function newProductForms(products: { slug: string }[]) {
    const more = SAMPLE_PRODUCTS.some((sp) => !products.some((x) => x.slug === sp.slug)) || customSamples().some((x) => !products.some((q) => q.slug === x.slug));
    return `<div class="vstack gap-3">
      ${products.length ? "" : `<form method="post" action="/admin/products/sample" class="ds-panel"><h2 class="fs-6 fw-bold mb-3">先放入範例商品</h2><p class="ds-sub mb-3">建立印圖、串珠與積木三種做法的範例並直接上架，可立即試用整個流程；之後可修改、下架或刪除。</p><input type="hidden" name="publish" value="1"><button class="btn btn-primary" data-busy="建立中…">建立並上架範例商品</button></form>`}
      <form method="post" action="/admin/products/new" class="ds-panel"><h2 class="fs-6 fw-bold mb-3">以積木組成新商品</h2><p class="ds-sub mb-3">上傳商品照片，加入變色、圖片區、文字、配件等積木；買家的設計畫面、價格與製作單將自動產生。</p>
        <input type="hidden" name="mode" value="custom"><label class="form-label fs-6 fw-medium" for="np-name">商品名稱</label><div class="row g-3"><div class="col-12 col-md-8"><input class="form-control" id="np-name" name="name" required maxlength="40" placeholder="例如：刻字保溫瓶"></div><div class="col-12 col-md-4"><button class="btn btn-primary w-100">開始建立</button></div></div></form>
      <div class="ds-panel" id="np-import"><h2 class="fs-6 fw-bold mb-3">匯入商品檔</h2><p class="ds-sub mb-3">匯入先前匯出的商品檔（.json），約 4 MB 以內。</p><label class="btn btn-outline-primary">選擇商品檔<input type="file" hidden accept=".json,application/json"></label><div class="small mt-2" role="status"></div></div>
      <div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">其他做法</h2><div class="d-flex flex-wrap gap-2"><form method="post" action="/admin/products/new"><input type="hidden" name="mode" value="print"><button class="btn btn-outline-primary">新增疊圖商品</button></form>
        <form method="post" action="/admin/products/new"><input type="hidden" name="mode" value="beads"><button class="btn btn-outline-primary">新增串珠商品</button></form>
        ${products.length ? (more ? `<form method="post" action="/admin/products/sample-more"><button class="btn btn-outline-primary" data-busy="建立中…">加入範例商品</button></form>` : "") : `<form method="post" action="/admin/products/sample"><button class="btn btn-outline-primary" data-busy="建立中…">建立範例資料</button></form>`}</div></div>
    </div><script src="/admin-import.js?v=${VERSION}" defer></script>`;
  }

  /** 積木設定：畫面由 public/builder.js 產生（原型用同一份），改動即時儲存 */
  async function builderPage(p: Awaited<ReturnType<typeof listProducts>>[number]) {
    const { lib, ...cfg } = p.config as CustomConfig;
    const boot = { product: { id: p.id, slug: p.slug, name: p.name, price: p.base_price, summary: p.summary, desc: p.description, active: p.active, mode: "custom", cfg }, lib, fonts: FONTS, names: await viewNames(app.db) };
    return `${builderAssets(["cutout", "draw", "layers", "kinds", "kinds-ui", "blocks", "svg-layers", "builder", "admin-builder"], boot)}`;
  }
  const builderAssets = (js: string[], boot: unknown) => `<div id="ds-builder"><div class="ds-empty">載入中…</div></div><div class="ds-toast" id="toast" role="status" hidden></div>
    <link rel="stylesheet" href="/fonts/fonts.css?v=${VERSION}"><link rel="stylesheet" href="/builder.css?v=${VERSION}">
    <script type="application/json" id="ds-builder-boot">${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>${js.map((f) => `<script src="/${f}.js?v=${VERSION}" defer></script>`).join("")}`;

  web.get("/admin/lib", async (c) => {
    const lib = await loadLib(app.db);
    const customs = (await listProducts(app.db, false)).filter((p) => p.mode === "custom").map((p) => ({ name: p.name, blocks: blocksOf(p.config as CustomConfig).map((b) => ({ colors: b.colors, parts: b.parts })) }));
    return adminPage(c, { title: "材料庫", path: "/admin/products", crumbs: [{ label: "產品", href: "/admin/products" }, { label: "材料庫" }], body: `${pageHead("產品", { sub: "顏色與配件建立一次，所有以積木組成的商品皆可選用。" })}${sectionTabs("/admin/lib")}${builderAssets(["draw", "kinds", "kinds-ui", "blocks", "builder", "admin-builder"], { lib, fonts: FONTS, customs })}` });
  });

  web.post("/admin/lib", async (c) => {
    const body = await c.req.json().catch(() => null);
    const kind = body?.kind === "parts" ? "parts" : "colors";
    const lib = await loadLib(app.db);
    const old = lib[kind].find((x) => x.id === body?.item?.id);
    if (!old && lib[kind].length >= 500) return c.json({ error: "材料數量已達上限（500 項）。" }, 400);
    const img = body?.item?.img && (await isPublicPic(app, body.item.img.id)) ? body.item.img : null;
    const item = { id: old?.id ?? newId(8), ...B.cleanLib(kind, body?.item, B.cleanCfg({ img }, { lib, id: () => "x", fonts: [] }).img) } as LibItem;
    if (!item.name) return c.json({ error: "請填寫名稱。" }, 400);
    await saveLibItem(app.db.query, kind, item);
    await app.audit.record({ actor, action: old ? "修改材料" : "新增材料", entity: { type: "lib", id: item.id, label: item.name }, before: old && { name: old.name, price: old.price, active: old.active }, after: { name: item.name, price: item.price, active: item.active } });
    return c.json({ item });
  });

  /** 視角與配件的快速名稱：新增一個或刪除一個 */
  web.post("/admin/view-names", async (c) => {
    const body = await c.req.json().catch(() => null);
    const kind = body?.kind === "part" ? "part" : "view", name = str(body?.name, 10);
    if (!name) return c.json({ error: "請填寫名稱。" }, 400);
    const names = await viewNames(app.db), rest = names[kind].filter((x) => x !== name);
    names[kind] = body?.remove ? rest : names[kind].includes(name) ? names[kind] : [...rest, name].slice(-20);
    await setSetting(app.db, "view_names", names);
    return c.json({ names });
  });

  /** 產生器上傳的圖（底圖、部位圖、選項圖、配件圖） */
  web.post("/admin/images", async (c) => {
    const form = await c.req.parseBody().catch(() => null);
    try {
      const id = await saveImage(app, form?.file, "blank");
      if (!id) return c.json({ error: "請選擇一張圖片。" }, 400);
      return c.json({ id });
    } catch (e: any) {
      return c.json({ error: `${e?.message ?? "圖片處理失敗"}。` }, 400);
    }
  });

  const lastAudit = new Map<string, number>();
  web.put("/admin/products/:id/config", async (c) => {
    const p = await getProduct(app.db, { id: c.req.param("id") });
    if (!p || p.mode !== "custom") return c.json({ error: "找不到此產品。" }, 404);
    const body = await c.req.json().catch(() => null);
    if (!body?.cfg) return c.json({ error: "資料不完整。" }, 400);
    const cfg = cleanCustomConfig(body.cfg, (p.config as CustomConfig).lib);
    for (const id of B.imgsOf(cfg) as string[]) if (!(await isPublicPic(app, id))) return c.json({ error: "找不到其中一張圖片，請重新上傳。" }, 400);
    const problems = customProblems(cfg);
    const active = p.active && !problems.length;
    await app.db.query("UPDATE ds_products SET config=$2, active=$3, updated_at=now() WHERE id=$1", [p.id, JSON.stringify(storedConfig(cfg)), active]);
    // 改動是即時儲存的，紀錄每 10 分鐘最多一筆，避免洗版；下架一定記
    if (p.active !== active || Date.now() - (lastAudit.get(p.id) ?? 0) > 600_000) {
      lastAudit.set(p.id, Date.now());
      await app.audit.record({ actor, action: "修改積木設定", entity: { type: "product", id: p.id, label: p.name }, before: { active: p.active }, after: { active }, summary: `${blocksOf(cfg).length} 塊積木` });
    }
    return c.json({ ok: true, active, problems });
  });

  web.post("/admin/products/import", async (c) => {
    try {
      const p = await importProduct(app, await c.req.json());
      await app.audit.record({ actor, action: "匯入商品檔", entity: { type: "product", id: p.id, label: p.name } });
      return c.json({ next: `/admin/products/${p.id}?tab=design` });
    } catch (e: any) {
      return c.json({ error: e instanceof SyntaxError ? "此檔案並非商品檔。" : (e?.message ?? "匯入失敗，請稍後再試。") }, 400);
    }
  });

  // 範例圖：採用本裝置最近一次試用的設計（圖片另存一份公開的，買家才看得到）
  web.post("/admin/products/:id/sample", async (c) => {
    const p = await getProduct(app.db, { id: c.req.param("id") });
    if (!p || p.mode !== "custom") return c.notFound();
    const back = (k: "ok" | "e", m: string) => c.redirect(`/admin/products/${p.id}?tab=basic&${k}=${encodeURIComponent(m)}`, 303);
    const form = await c.req.parseBody();
    const did = str(form.design, 40);
    const d = (await app.db.query(`SELECT doc FROM ds_designs WHERE product_id = $1 AND owner = $2 ${did ? "AND id = $3" : ""} ORDER BY updated_at DESC LIMIT 1`, did ? [p.id, guestId(c), did] : [p.id, guestId(c)])).rows[0];
    if (!d) return back("e", "尚無試用的設計，請先點選「預覽買家畫面」完成一款設計。");
    const cfg = p.config as CustomConfig;
    const doc = cleanCustomDoc(cfg, d.doc);
    for (const i of doc.items) {
      delete i.ras;
      if (!i.img || i.stk) continue;
      const f = await app.storage.load(i.img);
      if (f) i.img = (await app.storage.save({ kind: "blank", mime: f.mime, data: f.data, width: f.width, height: f.height, used: true })).id;
    }
    for (const v of Object.values(doc.text)) delete v.ras;
    await app.db.query("UPDATE ds_products SET config=$2, updated_at=now() WHERE id=$1", [p.id, JSON.stringify(storedConfig({ ...cfg, sample: doc }))]);
    await app.audit.record({ actor, action: "更新商品範例圖", entity: { type: "product", id: p.id, label: p.name } });
    return back("ok", "已更新範例圖");
  });

  async function productForm(p: Awaited<ReturnType<typeof listProducts>>[number], vendors: any[], tab: "basic" | "design" | "variants", sets: AssetSet[]) {
    if (tab === "basic")
      return `<form method="post" action="/admin/products/${esc(p.id)}" enctype="multipart/form-data" class="vstack gap-3"><input type="hidden" name="section" value="basic">
      <div class="row g-3"><div class="col-12 col-xl-8"><div class="ds-panel vstack gap-4 h-100">
        ${section("商品內容", `<div class="col-12 col-md-8"><label class="form-label fs-6 fw-medium" for="pf-name">名稱</label><input class="form-control" id="pf-name" name="name" value="${esc(p.name)}" required maxlength="40"></div>
        <div class="col-12 col-md-4"><label class="form-label fs-6 fw-medium" for="pf-price">底價</label><div class="input-group"><input class="form-control" id="pf-price" type="number" name="base_price" value="${p.base_price}" min="0" required><span class="input-group-text">元</span></div></div>
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="pf-sum">簡介（選填）</label><input class="form-control" id="pf-sum" name="summary" value="${esc(p.summary)}" maxlength="60"></div>
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="pf-desc">說明（選填）</label><textarea class="form-control" id="pf-desc" name="description" rows="3" maxlength="2000">${esc(p.description)}</textarea></div>
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="pf-cover">封面圖（選填）</label><input class="form-control" id="pf-cover" type="file" name="cover" accept="image/jpeg,image/png,image/webp"></div>`)}
        ${section("製作", `<div class="col-12"><div class="form-label fs-6 fw-medium">可製作的廠商</div>
          <div class="kama-chips" role="group" aria-label="可製作的廠商">${vendors.map((v) => `<label class="kama-chip fs-6"><input type="checkbox" name="vendors" value="${esc(v.id)}" ${p.vendors.includes(v.id) ? "checked" : ""}> <span>${esc(v.name)}${v.active ? "" : "（停用）"}</span></label>`).join("") || `<span class="text-muted small">尚無廠商，請先至<a href="/admin/vendors">廠商</a>新增。</span>`}</div>
          <div class="form-text">可複選；僅選一家時，訂單將自動指定該廠商。</div></div>
        <div class="col-12"><div class="form-label fs-6 fw-medium">使用的素材庫（${SET_KINDS[setKindOf(p.mode)].item}）</div><input type="hidden" name="has_sets" value="1">${setChips(sets, p.sets)}
          <div class="form-text">可複選；素材庫於<a href="${SET_KINDS[setKindOf(p.mode)].path}">${p.mode === "beads" ? "串珠零件" : "貼圖"}</a>頁建立。${p.mode === "beads" ? "至少須選一個；素材庫未含繩子或扣頭時，沿用預設素材庫。" : "皆未勾選時，此商品不提供貼圖。"}</div></div>`)}
      </div></div><div class="col-12 col-xl-4"><div class="ds-panel vstack gap-4 h-100">
        ${section("上架", `<div class="col-12"><div class="form-check"><input class="form-check-input" type="checkbox" name="active" id="pf-active" value="1" ${p.active ? "checked" : ""}><label class="form-check-label" for="pf-active">開放購買</label></div></div>
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="pf-sort">排序</label><input class="form-control" id="pf-sort" type="number" name="sort" value="${p.sort}"><div class="form-text">數字較小者排在前面。</div></div>`)}
        ${section("網址", `<div class="col-12"><label class="form-label fs-6 fw-medium" for="pf-slug">網址代號</label><div class="input-group"><span class="input-group-text">/p/</span><input class="form-control" id="pf-slug" name="slug" value="${esc(p.slug)}" pattern="[a-z0-9\\-]+" required maxlength="40"></div><div class="form-text">僅限小寫英文字母、數字與連字號。</div></div>`)}
      </div></div></div>
      ${saveBar("儲存基本資料", { busy: "儲存中…", close: "/admin/products" })}</form>
      ${p.mode === "custom" ? `<div class="ds-panel"><h3 class="fs-6 fw-bold mb-3">範例圖</h3><link rel="stylesheet" href="/fonts/fonts.css?v=${VERSION}"><div class="d-flex flex-wrap gap-3 align-items-center"><span class="ds-line-img" style="width:140px;height:140px">${customSvg(p.config as CustomConfig, (p.config as CustomConfig).sample)}</span><div style="flex:1 1 14rem"><p class="small text-muted">未上傳封面圖時，購物頁面將顯示此圖。</p><div class="d-flex flex-wrap gap-2"><a class="btn btn-primary" href="/admin/products/${esc(p.id)}?tab=design">編輯積木</a><form method="post" action="/p/${esc(p.slug)}/design" target="_blank"><input type="hidden" name="resume" value="1"><button class="btn btn-outline-secondary">預覽買家畫面</button></form></div><p class="form-text mb-0">更換範例圖：於「預覽買家畫面」完成一款設計，再按右上方的「採用為範例圖」。</p></div></div></div>` : ""}`;
    if (tab === "design" && p.mode === "custom") return builderPage(p);
    if (tab === "design")
      return `<form method="post" action="/admin/products/${esc(p.id)}" enctype="multipart/form-data" class="vstack gap-3"><input type="hidden" name="section" value="design">
      ${p.mode === "print" ? printConfigForm(p.config as PrintConfig) : beadsConfigForm(p.config as BeadsConfig)}
      ${saveBar(p.mode === "print" ? "儲存印刷範圍" : "儲存串珠設定", { busy: "儲存中…", close: "/admin/products" })}</form>`;
    const cell = (col: string, label: string, control: string) => `<div class="${col}"><div class="form-label fs-6 fw-medium d-md-none" aria-hidden="true">${label}</div>${control}</div>`;
    const unit = (name: string, value: number | string, label: string, suffix: string, more = "") => `<div class="input-group"><input class="form-control" type="number" name="${name}" value="${value}" aria-label="${label}" ${more}><span class="input-group-text">${suffix}</span></div>`;
    const head = `<div class="row g-3 d-none d-md-flex fw-medium" aria-hidden="true"><div class="col-md-3">款式名稱</div><div class="col-md-2">加價</div><div class="col-md-2">庫存</div><div class="col-md-2">狀態</div></div>`;
    return `<div class="ds-panel"><p class="form-text mt-0 mb-3">設有款式時，買家須選擇其中一項；庫存留空表示不限量。</p>
      <div class="vstack gap-3">${p.variants.length ? head : ""}${p.variants
        .map(
          (v) => `<form method="post" action="/admin/products/${esc(p.id)}/variants/${esc(v.id)}" class="row g-3 align-items-end">
          ${cell("col-12 col-md-3", "款式名稱", `<input class="form-control" name="name" value="${esc(v.name)}" required maxlength="20" aria-label="款式名稱">`)}
          ${cell("col-6 col-md-2", "加價", unit("price_delta", v.price_delta, "加價（元）", "元"))}
          ${cell("col-6 col-md-2", "庫存", unit("stock", v.stock ?? "", "庫存", "件", 'min="0" placeholder="不限"'))}
          <div class="col-4 col-md-2 align-self-center"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="active" value="1" ${v.active ? "checked" : ""}> <span class="form-check-label">可選擇</span></label></div>
          <div class="col-8 col-md-3 d-flex gap-2 justify-content-end"><button class="btn btn-outline-primary" name="op" value="save">儲存</button><button class="btn btn-outline-danger" name="op" value="delete" data-ask="確定要刪除款式「${esc(v.name)}」嗎？" data-ask-ok="刪除款式">刪除</button></div></form>`,
        )
        .join("") || `<div class="text-muted">尚無款式。</div>`}</div></div>
      <form method="post" action="/admin/products/${esc(p.id)}/variants/new" class="ds-panel"><h3 class="fs-6 fw-bold mb-3">新增款式</h3><div class="row g-3">
        <div class="col-12 col-md-4"><label class="form-label fs-6 fw-medium" for="nv-n">款式名稱</label><input class="form-control" id="nv-n" name="name" required maxlength="20" placeholder="例如：米白"></div>
        <div class="col-6 col-md-3"><label class="form-label fs-6 fw-medium" for="nv-p">加價</label><div class="input-group"><input class="form-control" id="nv-p" type="number" name="price_delta" value="0"><span class="input-group-text">元</span></div></div>
        <div class="col-6 col-md-3"><label class="form-label fs-6 fw-medium" for="nv-s">庫存</label><div class="input-group"><input class="form-control" id="nv-s" type="number" name="stock" min="0" placeholder="不限"><span class="input-group-text">件</span></div></div>
        <div class="col-12 col-md-2 d-flex align-items-end"><button class="btn btn-primary w-100">新增</button></div></div></form>`;
  }

  function printConfigForm(cfg: PrintConfig) {
    return `${cfg.views
      .map(
        (v, i) => `<fieldset class="ds-panel ds-view" data-i="${i}" aria-label="視角 ${i + 1}"><div class="row g-4">
          <div class="col-12 col-xl-7 vstack gap-4"><input type="hidden" name="view_id_${i}" value="${esc(v.id)}"><input type="hidden" name="view_blank_${i}" value="${esc(v.blankFileId ?? "")}">
            ${section(cfg.views.length > 1 ? `視角 ${i + 1}：照片` : "商品照片", `
            <div class="col-12 col-md-5"><label class="form-label fs-6 fw-medium" for="fd-view_name-${i}">視角名稱</label><input class="form-control" id="fd-view_name-${i}" name="view_name_${i}" value="${esc(v.name)}" maxlength="20"></div>
            <div class="col-12 col-md-7"><label class="form-label fs-6 fw-medium" for="fd-view_file-${i}">白胚照片</label><input class="form-control" id="fd-view_file-${i}" type="file" name="view_file_${i}" accept="image/jpeg,image/png,image/webp"></div>
            <div class="col-6"><label class="form-label fs-6 fw-medium" for="fd-view_bw-${i}">照片寬</label><div class="input-group"><input class="form-control ds-num" id="fd-view_bw-${i}" type="number" step="0.1" name="view_bw_${i}" value="${v.blankWidthMm}"><span class="input-group-text">mm</span></div></div>
            <div class="col-6"><label class="form-label fs-6 fw-medium" for="fd-view_bh-${i}">照片高</label><div class="input-group"><input class="form-control ds-num" id="fd-view_bh-${i}" type="number" step="0.1" name="view_bh_${i}" value="${v.blankHeightMm}"><span class="input-group-text">mm</span></div></div>`, "正面拍攝、無透視；寬高為照片代表的實際尺寸。")}
            ${section("印刷區", `
            <div class="col-6"><label class="form-label fs-6 fw-medium" for="fd-pa_x-${i}">左</label><div class="input-group"><input class="form-control ds-num" id="fd-pa_x-${i}" type="number" step="0.1" name="pa_x_${i}" value="${v.printArea.x}"><span class="input-group-text">mm</span></div></div>
            <div class="col-6"><label class="form-label fs-6 fw-medium" for="fd-pa_y-${i}">上</label><div class="input-group"><input class="form-control ds-num" id="fd-pa_y-${i}" type="number" step="0.1" name="pa_y_${i}" value="${v.printArea.y}"><span class="input-group-text">mm</span></div></div>
            <div class="col-6"><label class="form-label fs-6 fw-medium" for="fd-pa_w-${i}">寬</label><div class="input-group"><input class="form-control ds-num" id="fd-pa_w-${i}" type="number" step="0.1" name="pa_w_${i}" value="${v.printArea.widthMm}"><span class="input-group-text">mm</span></div></div>
            <div class="col-6"><label class="form-label fs-6 fw-medium" for="fd-pa_h-${i}">高</label><div class="input-group"><input class="form-control ds-num" id="fd-pa_h-${i}" type="number" step="0.1" name="pa_h_${i}" value="${v.printArea.heightMm}"><span class="input-group-text">mm</span></div></div>
            <div class="col-12"><label class="form-label fs-6 fw-medium" for="fd-pa_zones-${i}">禁印區（選填）</label><textarea class="form-control ds-num" id="fd-pa_zones-${i}" name="pa_zones_${i}" rows="2" placeholder="例如：0,0,240,15">${esc(v.printArea.noPrintZones.map((z) => `${z.x},${z.y},${z.width},${z.height}`).join("\n"))}</textarea><div class="form-text">每行一區，格式為「左,上,寬,高」，由印刷區左上角起算。</div></div>`, "左、上由照片左上角起算。")}
            ${section("印刷品質", `
            <div class="col-12 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-pa_bleed-${i}">出血</label><div class="input-group"><input class="form-control ds-num" id="fd-pa_bleed-${i}" type="number" step="0.5" name="pa_bleed_${i}" value="${v.printArea.bleedMm}"><span class="input-group-text">mm</span></div></div>
            <div class="col-6 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-pa_min-${i}">最低</label><div class="input-group"><input class="form-control ds-num" id="fd-pa_min-${i}" type="number" step="1" name="pa_min_${i}" value="${v.printArea.minDpi}"><span class="input-group-text">dpi</span></div></div>
            <div class="col-6 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-pa_dpi-${i}">印刷</label><div class="input-group"><input class="form-control ds-num" id="fd-pa_dpi-${i}" type="number" step="1" name="pa_dpi_${i}" value="${v.printArea.printDpi}"><span class="input-group-text">dpi</span></div></div>`)}
            <label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="view_del_${i}" value="1"> <span class="form-check-label">儲存時刪除此視角</span></label></div>
          <div class="col-12 col-xl-5"><h3 class="fs-6 fw-bold mb-3">預覽</h3><div class="ds-view-preview" ${v.blankFileId ? `data-img="/files/${esc(v.blankFileId)}"` : ""}></div></div>
        </div></fieldset>`,
      )
      .join("")}
      <div class="ds-panel vstack gap-4">
      ${section("視角", `<div class="col-12"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="view_add" value="1"> <span class="form-check-label">儲存時新增一個視角</span></label></div>`)}
      ${section("買家可使用的功能", `<div class="col-12"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="ed_upload" value="1" ${cfg.editor.allowUpload ? "checked" : ""}> <span class="form-check-label">允許買家上傳圖片</span></label></div>
      <div class="col-12"><div class="form-label fs-6 fw-medium">可使用的濾鏡</div><div class="kama-chips" role="group" aria-label="可使用的濾鏡">${(["grayscale", "sepia", "brightness", "contrast", "saturation"] as const)
        .map((f) => `<label class="kama-chip fs-6"><input type="checkbox" name="ed_filters" value="${f}" ${cfg.editor.filters.includes(f) ? "checked" : ""}> <span>${{ grayscale: "黑白", sepia: "復古", brightness: "亮度", contrast: "對比", saturation: "鮮豔度" }[f]}</span></label>`)
        .join("")}</div></div>`)}</div>
      <script src="/admin.js?v=${VERSION}" defer></script>`;
  }

  function beadsConfigForm(cfg: BeadsConfig) {
    const n = (name: string, label: string, v: number, unit = "mm") => `<div class="col-6"><label class="form-label fs-6 fw-medium" for="fd-${name}">${label}</label><div class="input-group"><input class="form-control" id="fd-${name}" type="number" name="${name}" value="${v}"><span class="input-group-text">${unit}</span></div></div>`;
    return `<div class="ds-panel vstack gap-4"><p class="form-text m-0">珠子、繩子、扣頭於<a href="/admin/beads">串珠零件</a>管理。售價為底價加上繩子、扣頭與各顆珠子的價格。</p>
      <div class="row g-4"><div class="col-12 col-xl-6">${section("手圍", n("wrist_min", "最小", cfg.wristMinMm) + n("wrist_max", "最大", cfg.wristMaxMm))}</div>
      <div class="col-12 col-xl-6">${section("寬鬆度", n("ease_min", "下限", cfg.easeMinMm) + n("ease_max", "上限", cfg.easeMaxMm) + `<div class="col-12 form-text">珠子總長（含扣頭）介於「手圍＋下限」與「手圍＋上限」之間才能下單；請與廠商確認。</div>`)}</div>
      <div class="col-12 col-xl-6">${section("數量", n("max_slots", "珠子上限", cfg.maxSlots, "顆"))}</div></div></div>`;
  }

  web.post("/admin/products/new", async (c) => {
    const form = await c.req.parseBody();
    const mode = form.mode === "beads" || form.mode === "custom" ? form.mode : "print";
    const id = newId(8);
    const name = mode === "custom" ? str(form.name, 40) || "新商品" : mode === "beads" ? "新串珠商品" : "新疊圖商品";
    await app.db.query("INSERT INTO ds_products (id, slug, name, mode, base_price, config) VALUES ($1,$2,$3,$4,$5,$6)", [
      id,
      `${mode}-${id.slice(0, 6)}`,
      name,
      mode,
      0,
      JSON.stringify(mode === "custom" ? { widthMm: 200, heightMm: 200, img: null, blocks: [], sample: null } : mode === "beads" ? DEFAULT_BEADS_CONFIG : DEFAULT_TOTE_CONFIG),
    ]);
    await app.audit.record({ actor, action: "新增產品", entity: { type: "product", id, label: name }, after: { name, mode } });
    return c.redirect(`/admin/products/${id}${mode === "custom" ? "?tab=design" : ""}`, 303);
  });

  web.post("/admin/products/sample-more", async (c) => {
    const n = await createSampleProducts(app);
    return c.redirect(`/admin/products?ok=${encodeURIComponent(n ? `已加入 ${n} 款範例商品（預設為下架）。尺寸、可印範圍與售價為預設值，請依廠商規格調整後再上架。` : "範例商品皆已存在。")}`, 303);
  });

  web.post("/admin/products/sample", async (c) => {
    const form = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
    await createSamples(app);
    if (form.publish === "1") {
      // 只上架剛建立的範例；設定沒完成的積木商品照樣擋下
      let n = 0;
      for (const p of await listProducts(app.db, false)) {
        if (p.mode === "custom" && customProblems(p.config as CustomConfig).length) continue;
        n += (await app.db.query("UPDATE ds_products SET active = true, updated_at = now() WHERE id = $1 AND NOT active", [p.id])).rowCount ?? 0;
      }
      await app.audit.record({ actor, action: "上架範例商品", entity: { type: "product" }, summary: `${n} 款` });
      return c.redirect(`/admin/products?ok=${encodeURIComponent(`已建立並上架 ${n} 款範例商品。尺寸與售價為示範值，正式販售前請依廠商規格調整。`)}`, 303);
    }
    return c.redirect(`/admin/products?ok=${encodeURIComponent("已建立範例資料：帆布袋、串珠手鍊、另外 12 款商品、串珠零件與貼圖。產品預設為下架，確認後再上架。")}`, 303);
  });

  web.post("/admin/products/:id", async (c) => {
    const p = await getProduct(app.db, { id: c.req.param("id") });
    if (!p) return c.notFound();
    const form = await c.req.parseBody({ all: true });
    const section = form.section === "design" ? "design" : "basic";
    const back = (k: "ok" | "e", m: string) => c.redirect(`/admin/products/${p.id}?tab=${section === "design" ? "design" : "basic"}&${k}=${encodeURIComponent(m)}`, 303);
    if (section === "design") {
      let config: unknown;
      try {
        if (p.mode === "print") {
          const old = p.config as PrintConfig;
          const views = [];
          for (let i = 0; i < old.views.length; i++) {
            if (form[`view_del_${i}`] === "1") continue;
            const blank = (await saveImage(app, form[`view_file_${i}`], "blank")) ?? (str(form[`view_blank_${i}`], 64) || null);
            const zones = str(form[`pa_zones_${i}`], 2000)
              .split(/\n/)
              .map((l) => l.split(",").map((x) => Number(x.trim())))
              .filter((a) => a.length === 4 && a.every(Number.isFinite))
              .map(([x, y, width, height]) => ({ x, y, width, height }));
            views.push({
              id: str(form[`view_id_${i}`], 40),
              name: str(form[`view_name_${i}`], 20),
              blankFileId: blank,
              blankWidthMm: form[`view_bw_${i}`],
              blankHeightMm: form[`view_bh_${i}`],
              printArea: { id: str(form[`view_id_${i}`], 40), x: form[`pa_x_${i}`], y: form[`pa_y_${i}`], widthMm: form[`pa_w_${i}`], heightMm: form[`pa_h_${i}`], bleedMm: form[`pa_bleed_${i}`], minDpi: form[`pa_min_${i}`], printDpi: form[`pa_dpi_${i}`], noPrintZones: zones },
            });
          }
          if (form.view_add === "1") views.push({ id: `v${newId(3)}`, name: "新視角", blankWidthMm: 380, blankHeightMm: 420, printArea: { id: `a${newId(3)}` } });
          if (!views.length) return back("e", "至少須保留一個視角。");
          const filters = ([] as unknown[]).concat(form.ed_filters ?? []);
          config = cleanPrintConfig({ views, editor: { allowUpload: form.ed_upload === "1", filters } });
        } else {
          config = cleanBeadsConfig({ wristMinMm: form.wrist_min, wristMaxMm: form.wrist_max, easeMinMm: form.ease_min, easeMaxMm: form.ease_max, maxSlots: form.max_slots });
        }
      } catch (e: any) {
        return back("e", e?.message ?? "圖片處理失敗，請重新上傳。");
      }
      await app.db.query("UPDATE ds_products SET config=$2, updated_at=now() WHERE id=$1", [p.id, JSON.stringify(config)]);
      await app.audit.record({ actor, action: p.mode === "print" ? "修改產品印刷範圍" : "修改產品串珠設定", entity: { type: "product", id: p.id, label: p.name } });
      return back("ok", "已儲存");
    }
    const slug = slugify(str(form.slug, 40)) || p.slug;
    const dup = await app.db.query("SELECT 1 FROM ds_products WHERE slug = $1 AND id <> $2", [slug, p.id]);
    if (dup.rows.length) return back("e", "此網址代號已由其他產品使用，請改用其他代號。");
    let cover = p.cover_file;
    try {
      cover = (await saveImage(app, form.cover, "cover")) ?? cover;
    } catch (e: any) {
      return back("e", e.message);
    }
    // 積木商品：設定沒完成不能上架，其餘內容照存
    const todo = p.mode === "custom" && form.active === "1" ? customProblems(p.config as CustomConfig) : [];
    const next = { name: str(form.name, 40) || p.name, slug, summary: str(form.summary, 60), description: str(form.description, 2000), base_price: int(form.base_price, 0, 1_000_000), sort: int(form.sort, -1000, 1000), active: form.active === "1" && !todo.length };
    const vendorIds = ([] as unknown[]).concat(form.vendors ?? []).map(String);
    // 舊頁面沒有這個欄位時維持原設定，不當成「全部取消」
    const picked = form.has_sets ? cleanSets(await listSets(app.db, setKindOf(p.mode)), form.sets) : p.sets;
    const sets = picked.length || p.mode !== "beads" ? picked : [DEFAULT_SET];
    await app.db.tx(async (q) => {
      await q("UPDATE ds_products SET name=$2, slug=$3, summary=$4, description=$5, base_price=$6, sort=$7, active=$8, cover_file=$9, sets=$10, updated_at=now() WHERE id=$1", [p.id, next.name, next.slug, next.summary, next.description, next.base_price, next.sort, next.active, cover, sets]);
      await q("DELETE FROM ds_product_vendors WHERE product_id = $1", [p.id]);
      for (const v of vendorIds) await q("INSERT INTO ds_product_vendors (product_id, vendor_id) SELECT $1, id FROM ds_vendors WHERE id = $2", [p.id, v]);
    });
    await app.audit.record({ actor, action: "修改產品", entity: { type: "product", id: p.id, label: next.name }, before: { name: p.name, base_price: p.base_price, active: p.active, summary: p.summary }, after: next });
    return todo.length ? back("e", `其餘內容已儲存，但尚無法上架：${todo.join("")}`) : back("ok", "已儲存");
  });

  web.post("/admin/products/:id/delete", async (c) => {
    const id = c.req.param("id");
    const p = await getProduct(app.db, { id });
    if (!p) return c.notFound();
    await app.db.query("DELETE FROM ds_cart_items WHERE design_id IN (SELECT id FROM ds_designs WHERE product_id = $1)", [id]);
    await app.db.query("DELETE FROM ds_designs WHERE product_id = $1", [id]);
    await app.db.query("DELETE FROM ds_products WHERE id = $1", [id]);
    await app.audit.record({ actor, action: "刪除產品", entity: { type: "product", id, label: p.name }, before: { name: p.name } });
    return c.redirect(`/admin/products?ok=${encodeURIComponent("已刪除")}`, 303);
  });

  web.post("/admin/products/:id/variants/:vid", async (c) => {
    const { id, vid } = c.req.param();
    const form = await c.req.parseBody();
    const name = str(form.name, 20);
    if (vid === "new") {
      if (name) await app.db.query("INSERT INTO ds_variants (id, product_id, name, price_delta, stock) VALUES ($1,$2,$3,$4,$5)", [newId(6), id, name, int(form.price_delta, -100000, 100000), optInt(form.stock)]);
      await app.audit.record({ actor, action: "新增款式", entity: { type: "variant", id, label: name } });
    } else if (form.op === "delete") {
      await app.db.query("DELETE FROM ds_variants WHERE id = $1 AND product_id = $2", [vid, id]);
      await app.audit.record({ actor, action: "刪除款式", entity: { type: "variant", id: vid, label: name } });
    } else {
      await app.db.query("UPDATE ds_variants SET name=$3, price_delta=$4, stock=$5, active=$6 WHERE id=$1 AND product_id=$2", [vid, id, name, int(form.price_delta, -100000, 100000), optInt(form.stock), form.active === "1"]);
      await app.audit.record({ actor, action: "修改款式", entity: { type: "variant", id: vid, label: name }, after: { name, price_delta: form.price_delta, stock: form.stock } });
    }
    return c.redirect(`/admin/products/${id}?tab=variants&ok=${encodeURIComponent("已更新款式")}`, 303);
  });

  mountSets(web, app);

  // ───────── 串珠零件 ─────────
  web.get("/admin/beads", async (c) => {
    const every = await listParts(app.db);
    const sets = await listSets(app.db, "bead");
    const id = c.req.query("id");
    const cur = every.find((p) => p.id === id) ?? null;
    const lib = libOf(sets, c.req.query("lib"), cur);
    const set = sets.find((x) => x.id === lib);
    const parts = every.filter((p) => p.sets.includes(lib));
    const swatch = (p: { color: string | null }) => `<span class="ds-swatch" style="background:${esc(p.color ?? "#ddd")}"></span>`;
    const kind = cur?.kind ?? (c.req.query("kind") && PART_KINDS[c.req.query("kind")!] ? c.req.query("kind")! : "bead");
    const left = `${Object.entries(PART_KINDS)
      .map(([k, label]) => {
        const rows = parts.filter((p) => p.kind === k);
        return `<details class="ds-group" ${rows.some((r) => r.id === id) || (!id && k === "bead") ? "open" : ""}><summary>${label}（${rows.length}）</summary><div class="ds-list">${rows
          .map(
            (p) => `<a class="ds-line ${p.id === id ? "on" : ""}" href="/admin/beads?id=${esc(p.id)}${libQ(lib)}"${p.id === id ? ' aria-current="true"' : ""}>${swatch(p)}
            <div class="flex-grow-1">${esc(p.name)}${p.glyph ? `「${esc(p.glyph)}」` : ""}<div class="small text-muted">${p.length_mm} mm・${money(p.price)}${p.stock !== null ? `・剩 ${p.stock}` : ""}</div></div>${p.active ? "" : badge("secondary", "停用")}</a>`,
          )
          .join("")}</div></details>`;
      })
      .join("")}`;
    const showForm = cur || c.req.query("new");
    const closeHref = `/admin/beads${lib === DEFAULT_SET ? "" : `?lib=${encodeURIComponent(lib)}`}`;
    const right = !set
      ? newSetForm("bead", every)
      : showForm
      ? `<form method="post" action="/admin/beads/${esc(cur?.id ?? "new")}" class="vstack gap-3"><input type="hidden" name="lib" value="${esc(lib)}">
        <div class="ds-panel vstack gap-4"><h2 class="fs-6 fw-bold mb-0 d-none d-lg-block">${cur ? esc(cur.name) : "新增零件"}</h2>
        ${section("零件", `<div class="col-12 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-kind">種類</label><select class="form-select" id="fd-kind" name="kind">${Object.entries(PART_KINDS).map(([k, l]) => `<option value="${k}" ${kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <div class="col-12 col-md-5"><label class="form-label fs-6 fw-medium" for="fd-name">名稱</label><input class="form-control" id="fd-name" name="name" value="${esc(cur?.name ?? "")}" required maxlength="30"></div>
          <div class="col-12 col-md-3"><label class="form-label fs-6 fw-medium" for="fd-color">顏色</label><input class="form-control form-control-color w-100" id="fd-color" type="color" name="color" value="${esc(cur?.color ?? "#c9b79c")}"></div>
          <div class="col-12" data-when="kind=letter" ${kind === "letter" ? "" : "hidden"}><div class="ps-3 border-start border-2"><label class="form-label fs-6 fw-medium" for="fd-glyph">字母</label><input class="form-control" id="fd-glyph" name="glyph" value="${esc(cur?.glyph ?? "")}" maxlength="2"></div></div>
          <div class="col-12" data-when="kind=charm" ${kind === "charm" ? "" : "hidden"}><div class="ps-3 border-start border-2"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="printable" value="1" ${cur?.printable ? "checked" : ""}> <span class="form-check-label">可放置買家圖片（須印刷）</span></label></div></div>`)}
        ${section("尺寸與價格", `<div class="col-12 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-length_mm">沿線長度</label><div class="input-group"><input class="form-control" id="fd-length_mm" type="number" name="length_mm" value="${cur?.length_mm ?? 8}" step="0.1"><span class="input-group-text">mm</span></div><div class="form-text">圓珠填直徑；繩子填 0。</div></div>
          <div class="col-6 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-price">價格</label><div class="input-group"><input class="form-control" id="fd-price" type="number" name="price" value="${cur?.price ?? 0}" min="0"><span class="input-group-text">元</span></div></div>
          <div class="col-6 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-stock">庫存</label><div class="input-group"><input class="form-control" id="fd-stock" type="number" name="stock" value="${cur?.stock ?? ""}" min="0" placeholder="不限"><span class="input-group-text">個</span></div></div>`)}
        ${section("提供給買家", `<div class="col-12"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="active" value="1" ${cur ? (cur.active ? "checked" : "") : "checked"}> <span class="form-check-label">開放選擇</span></label></div>
          <div class="col-12"><div class="form-label fs-6 fw-medium">所屬素材庫</div>${setChips(sets, cur?.sets ?? [lib])}<div class="form-text">可複選；未勾選時歸入預設素材庫。</div></div>
          <div class="col-6 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-sort">排序</label><input class="form-control" id="fd-sort" type="number" name="sort" value="${cur?.sort ?? 0}"><div class="form-text">數字較小者排在前面。</div></div>`)}</div>
        ${saveBar(cur ? "儲存零件" : "新增零件", { close: closeHref })}</form>
        ${cur ? "" : `<form method="post" action="/admin/beads/letters" class="ds-panel"><input type="hidden" name="lib" value="${esc(lib)}"><h2 class="fs-6 fw-bold mb-3">批次建立字母珠</h2>
          <div class="row g-3"><div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="lt-chars">字母</label><input class="form-control" id="lt-chars" name="chars" value="ABCDEFGHIJKLMNOPQRSTUVWXYZ" maxlength="60"><div class="form-text">已存在的字母將略過。</div></div>
          <div class="col-6 col-md-3"><label class="form-label fs-6 fw-medium" for="lt-len">長度</label><div class="input-group"><input class="form-control" id="lt-len" type="number" name="length_mm" value="7" step="0.1"><span class="input-group-text">mm</span></div></div>
          <div class="col-6 col-md-3"><label class="form-label fs-6 fw-medium" for="lt-price">價格</label><div class="input-group"><input class="form-control" id="lt-price" type="number" name="price" value="10"><span class="input-group-text">元</span></div></div>
          <div class="col-12"><button class="btn btn-outline-primary">批次建立</button></div></div></form>`}`
      : `${await setPanels(app, "bead", set, every, swatch)}`;
    return adminPage(c, { title: "串珠零件", crumbs: [{ label: "串珠零件" }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: pageHead("串珠零件", { sub: `串珠商品的珠子、繩子與扣頭；共 ${every.length} 項。`, actions: `<a class="btn ${showForm ? "btn-outline-primary" : "btn-primary"}" href="/admin/beads?new=1${libQ(set ? lib : DEFAULT_SET)}">新增零件</a>${set ? ` <a class="btn btn-outline-secondary d-lg-none" href="/admin/beads?manage=1${libQ(lib)}">管理素材庫</a>` : ""}` }) + setBar("bead", sets, lib, every) + (set ? split(left, right, showForm || c.req.query("manage") ? { open: { title: cur ? cur.name : showForm ? "新增零件" : `管理「${set.name}」`, close: closeHref } } : { idle: true }) : right) });
  });

  web.post("/admin/beads/letters", async (c) => {
    const form = await c.req.parseBody();
    const chars = Array.from(new Set(Array.from(str(form.chars, 60).toUpperCase()).filter((x) => x.trim())));
    const lib = cleanSets(await listSets(app.db, "bead"), form.lib)[0] ?? DEFAULT_SET;
    const have = new Set((await app.db.query("SELECT upper(glyph) AS g FROM ds_bead_parts WHERE kind = 'letter' AND $1 = ANY(sets)", [lib])).rows.map((r) => r.g));
    let n = 0;
    for (const ch of chars) {
      if (have.has(ch)) continue;
      await app.db.query("INSERT INTO ds_bead_parts (id, kind, name, length_mm, price, glyph, color, sort, sets) VALUES ($1,'letter',$2,$3,$4,$5,'#f5f5f0',$6,$7)", [newId(6), `字母 ${ch}`, Number(form.length_mm) || 7, int(form.price, 0, 100000), ch, n++, [lib]]);
    }
    await app.audit.record({ actor, action: "建立字母珠", entity: { type: "part" }, summary: `新增 ${n} 顆` });
    return c.redirect(`/admin/beads?kind=letter${libQ(lib)}&ok=${encodeURIComponent(`已新增 ${n} 種字母珠`)}`, 303);
  });

  web.post("/admin/beads/:id", async (c) => {
    const id = c.req.param("id");
    const form = await c.req.parseBody({ all: true });
    const sets = await listSets(app.db, "bead");
    const lib = cleanSets(sets, form.lib)[0] ?? DEFAULT_SET;
    const mine = cleanSets(sets, form.sets);
    if (form.op === "off") {
      await app.db.query("UPDATE ds_bead_parts SET active = false WHERE id = $1", [id]);
      await app.audit.record({ actor, action: "停用串珠零件", entity: { type: "part", id } });
      return c.redirect(`/admin/beads?id=${id}&ok=${encodeURIComponent("已停用")}`, 303);
    }
    const kind = PART_KINDS[String(form.kind)] ? String(form.kind) : "bead";
    const v = {
      kind,
      name: str(form.name, 30),
      length_mm: Math.min(200, Math.max(0, Number(form.length_mm) || 0)),
      price: int(form.price, 0, 100000),
      glyph: kind === "letter" ? str(form.glyph, 2) || null : null,
      color: /^#[0-9a-f]{6}$/i.test(String(form.color)) ? String(form.color) : null,
      printable: form.printable === "1" && kind === "charm",
      stock: optInt(form.stock),
      active: form.active === "1",
      sort: int(form.sort, -1000, 1000),
      sets: mine.length ? mine : [DEFAULT_SET],
    };
    const pid = id === "new" ? newId(6) : id;
    const before = id === "new" ? undefined : (await app.db.query("SELECT * FROM ds_bead_parts WHERE id = $1", [id])).rows[0];
    await app.db.query(
      `INSERT INTO ds_bead_parts (id, kind, name, length_mm, price, glyph, color, printable, stock, active, sort, sets) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (id) DO UPDATE SET kind=EXCLUDED.kind, name=EXCLUDED.name, length_mm=EXCLUDED.length_mm, price=EXCLUDED.price, glyph=EXCLUDED.glyph, color=EXCLUDED.color, printable=EXCLUDED.printable, stock=EXCLUDED.stock, active=EXCLUDED.active, sort=EXCLUDED.sort, sets=EXCLUDED.sets`,
      [pid, v.kind, v.name, v.length_mm, v.price, v.glyph, v.color, v.printable, v.stock, v.active, v.sort, v.sets],
    );
    await app.audit.record({ actor, action: id === "new" ? "新增串珠零件" : "修改串珠零件", entity: { type: "part", id: pid, label: v.name }, before, after: v });
    return c.redirect(`/admin/beads?id=${pid}${v.sets.includes(lib) ? libQ(lib) : ""}&ok=${encodeURIComponent("已儲存")}`, 303);
  });

  // ───────── 貼圖 ─────────
  web.get("/admin/stickers", async (c) => {
    const every = await listStickers(app.db);
    const sets = await listSets(app.db, "sticker");
    const id = c.req.query("id");
    const cur = every.find((x) => x.id === id) ?? null;
    const lib = libOf(sets, c.req.query("lib"), cur);
    const set = sets.find((x) => x.id === lib);
    const all = every.filter((x) => x.sets.includes(lib));
    const thumb = (x: { file_id: string }) => `<img class="ds-stk-thumb" src="/files/${esc(x.file_id)}" alt="" loading="lazy">`;
    const cats = [...new Set(every.map((x) => x.category).filter(Boolean))];
    const groups = [...new Set(all.map((x) => x.category))];
    const left = `${
      groups
        .map((g) => {
          const rows = all.filter((x) => x.category === g);
          return `<details class="ds-group" open><summary>${esc(g || "未分類")}（${rows.length}）</summary><div class="ds-list">${rows
            .map((x) => `<a class="ds-line ${x.id === id ? "on" : ""}" href="/admin/stickers?id=${esc(x.id)}${libQ(lib)}"${x.id === id ? ' aria-current="true"' : ""}>${thumb(x)}<div class="flex-grow-1">${esc(x.name)}</div>${x.active ? "" : badge("secondary", "下架")}</a>`)
            .join("")}</div></details>`;
        })
        .join("") || `<div class="ds-empty">此素材庫尚無貼圖。</div>`
    }`;
    const closeHref = `/admin/stickers${lib === DEFAULT_SET ? "" : `?lib=${encodeURIComponent(lib)}`}`;
    const catList = `<datalist id="stk-cats">${cats.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`;
    const right = !set
      ? newSetForm("sticker", every)
      : cur
      ? `<form method="post" action="/admin/stickers/${esc(cur.id)}" class="vstack gap-3"><input type="hidden" name="lib" value="${esc(lib)}">
        <div class="ds-panel vstack gap-4"><h2 class="fs-6 fw-bold mb-0 d-none d-lg-block">${esc(cur.name)}</h2>
        <div class="row g-4"><div class="col-12 col-md-4"><img class="ds-stk-thumb ds-stk-big" src="/files/${esc(cur.file_id)}" alt="${esc(cur.name)}"></div>
        <div class="col-12 col-md-8">${section("貼圖", `<div class="col-12"><label class="form-label fs-6 fw-medium" for="fd-name">名稱</label><input class="form-control" id="fd-name" name="name" value="${esc(cur.name)}" required maxlength="30"></div>
          <div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-category">分類</label><input class="form-control" id="fd-category" name="category" value="${esc(cur.category)}" maxlength="20" list="stk-cats"></div>
          <div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-sort">排序</label><input class="form-control" id="fd-sort" type="number" name="sort" value="${cur.sort}"><div class="form-text">數字較小者排在前面。</div></div>`)}</div></div>
        ${section("提供給買家", `<div class="col-12"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="active" value="1" ${cur.active ? "checked" : ""}> <span class="form-check-label">開放買家選擇</span></label></div>
          <div class="col-12"><div class="form-label fs-6 fw-medium">所屬素材庫</div>${setChips(sets, cur.sets)}<div class="form-text">可複選；未勾選時歸入預設素材庫。</div></div>`)}</div>${catList}
        ${saveBar("儲存貼圖", { name: "op", value: "save", close: closeHref })}</form>
        ${dangerZone({ action: `/admin/stickers/${esc(cur.id)}`, hidden: { lib }, title: "刪除貼圖", note: "刪除後無法復原；已使用此貼圖的設計與訂單不受影響。", button: "刪除貼圖", ask: `確定要刪除貼圖「${cur.name}」嗎？已使用此貼圖的設計與訂單不受影響。` })}`
      : `<form method="post" action="/admin/stickers/upload" enctype="multipart/form-data" class="ds-panel"><input type="hidden" name="lib" value="${esc(lib)}"><h2 class="fs-6 fw-bold mb-3">上傳貼圖至「${esc(set.name)}」</h2>
        <div class="row g-3"><div class="col-12 col-md-8"><label class="form-label fs-6 fw-medium" for="fd-files">圖片</label><input class="form-control" id="fd-files" type="file" name="files" accept="image/png,image/webp,image/jpeg" multiple required><div class="form-text">可一次選擇多張，合計約 4 MB 以內；建議使用透明背景的 PNG。</div></div><div class="col-12 col-md-4"><label class="form-label fs-6 fw-medium" for="fd-category">分類</label><input class="form-control" id="fd-category" name="category" maxlength="20" list="stk-cats" placeholder="例如：動物"></div>
          <div class="col-12"><button class="btn btn-primary" data-busy="上傳中…">上傳貼圖</button></div></div>${catList}</form>
        ${every.length ? "" : `<form method="post" action="/admin/stickers/sample" class="mt-3"><button class="btn btn-outline-primary">建立範例貼圖</button></form>`}
        ${await setPanels(app, "sticker", set, every, thumb)}`;
    return adminPage(c, { title: "貼圖", crumbs: [{ label: "貼圖" }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: pageHead("貼圖", { sub: `買家設計圖片類商品時可選用；共 ${every.length} 張。`, actions: set ? `<a class="btn btn-primary ${cur ? "" : "d-lg-none"}" href="/admin/stickers?new=1${libQ(lib)}">上傳貼圖</a>` : "" }) + setBar("sticker", sets, lib, every) + (set ? split(left, right, cur || c.req.query("new") ? { open: { title: cur ? cur.name : "上傳貼圖", close: closeHref } } : { idle: true }) : right) });
  });

  web.post("/admin/stickers/sample", async (c) => {
    const n = await createSampleStickers(app);
    return c.redirect(`/admin/stickers?ok=${encodeURIComponent(n ? `已建立 ${n} 張範例貼圖` : "已有貼圖，未建立範例。")}`, 303);
  });

  web.post("/admin/stickers/upload", async (c) => {
    const form = await c.req.parseBody({ all: true });
    const files = ([] as unknown[]).concat(form.files ?? []).filter((f) => f && typeof f !== "string" && (f as File).size);
    const category = str(form.category, 20);
    const lib = cleanSets(await listSets(app.db, "sticker"), form.lib)[0] ?? DEFAULT_SET;
    if (!files.length) return c.redirect(`/admin/stickers?${libQ(lib).slice(1)}&e=${encodeURIComponent("請選擇圖片。")}`, 303);
    let ok = 0;
    const failed: string[] = [];
    for (const f of files.slice(0, 30)) {
      const file = f as File;
      try {
        const fileId = await saveImage(app, file, "sticker");
        if (!fileId) continue;
        const name = str(String(file.name ?? "").replace(/\.[A-Za-z0-9]+$/, ""), 30) || "貼圖";
        const id = newId(6);
        await app.db.query("INSERT INTO ds_stickers (id, name, category, file_id, sets) VALUES ($1,$2,$3,$4,$5)", [id, name, category, fileId, [lib]]);
        await app.audit.record({ actor, action: "上傳貼圖", entity: { type: "sticker", id, label: name }, after: { name, category } });
        ok++;
      } catch (e: any) {
        failed.push(`${file.name}：${e?.message ?? "處理失敗"}`);
      }
    }
    const q = failed.length ? `e=${encodeURIComponent(`已上傳 ${ok} 張；下列檔案未成功：${failed.join("；")}`)}` : `ok=${encodeURIComponent(`已上傳 ${ok} 張貼圖`)}`;
    return c.redirect(`/admin/stickers?${q}${libQ(lib)}`, 303);
  });

  web.post("/admin/stickers/:id", async (c) => {
    const id = c.req.param("id");
    const form = await c.req.parseBody({ all: true });
    const sets = await listSets(app.db, "sticker");
    const lib = cleanSets(sets, form.lib)[0] ?? DEFAULT_SET;
    const mine = cleanSets(sets, form.sets);
    const before = (await app.db.query("SELECT name, category, active, sort, sets FROM ds_stickers WHERE id = $1", [id])).rows[0];
    if (!before) return c.notFound();
    if (form.op === "delete") {
      // 只刪貼圖清單；圖檔留著，已經用到這張貼圖的設計和訂單照樣印得出來
      await app.db.query("DELETE FROM ds_stickers WHERE id = $1", [id]);
      await app.audit.record({ actor, action: "刪除貼圖", entity: { type: "sticker", id, label: before.name }, before });
      return c.redirect(`/admin/stickers?ok=${encodeURIComponent("已刪除")}${libQ(lib)}`, 303);
    }
    const next = { name: str(form.name, 30) || before.name, category: str(form.category, 20), active: form.active === "1", sort: int(form.sort, -1000, 1000), sets: mine.length ? mine : [DEFAULT_SET] };
    await app.db.query("UPDATE ds_stickers SET name=$2, category=$3, active=$4, sort=$5, sets=$6 WHERE id=$1", [id, next.name, next.category, next.active, next.sort, next.sets]);
    await app.audit.record({ actor, action: "修改貼圖", entity: { type: "sticker", id, label: next.name }, before, after: next });
    return c.redirect(`/admin/stickers?id=${id}${next.sets.includes(lib) ? libQ(lib) : ""}&ok=${encodeURIComponent("已儲存")}`, 303);
  });

  // ───────── 廠商 ─────────
  web.get("/admin/vendors", async (c) => {
    const vendors = (await app.db.query("SELECT v.*, (SELECT count(*)::int FROM ds_orders o WHERE o.vendor_id = v.id AND o.status IN ('paid','in_production')) AS open FROM ds_vendors v ORDER BY name")).rows;
    const id = c.req.query("id");
    const cur = vendors.find((v) => v.id === id) ?? null;
    const out = cur ? cleanOutput(cur.output) : DEFAULT_OUTPUT;
    const left = `<div class="ds-list">${
      vendors.map((v) => `<a class="ds-line ${v.id === id ? "on" : ""}" href="/admin/vendors?id=${esc(v.id)}"${v.id === id ? ' aria-current="true"' : ""}><div class="flex-grow-1"><div class="ds-line-t">${esc(v.name)}</div><div class="small text-muted">待處理 ${v.open} 筆</div></div>${v.active ? "" : badge("secondary", "停用")}</a>`).join("") ||
      `<div class="ds-empty">尚無廠商。</div>`
    }</div>`;
    const fieldLabel = { position: "順序", name: "珠子名稱", color: "顏色", glyph: "字", charm: "吊牌印圖" } as const;
    const right =
      cur || c.req.query("new")
        ? `<form method="post" action="/admin/vendors/${esc(cur?.id ?? "new")}" class="vstack gap-3">
        <div class="ds-panel vstack gap-4"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 ${cur ? "" : "d-none d-lg-flex"}"><h2 class="fs-6 fw-bold mb-0">${cur ? esc(cur.name) : "新增廠商"}</h2>${cur ? `<a class="btn btn-sm btn-outline-secondary" href="/vendor/${esc(cur.id)}">檢視此廠商的後台</a>` : ""}</div>
        ${section("廠商資料", `<div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-name">名稱</label><input class="form-control" id="fd-name" name="name" value="${esc(cur?.name ?? "")}" required maxlength="40"></div>
          <div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-contact">聯絡方式（選填）</label><input class="form-control" id="fd-contact" name="contact" value="${esc(cur?.contact ?? "")}" maxlength="100"></div>
          <div class="col-12"><label class="form-label fs-6 fw-medium" for="fd-note">備註（選填）</label><textarea class="form-control" id="fd-note" name="note" rows="2" maxlength="500">${esc(cur?.note ?? "")}</textarea></div>
          <div class="col-12"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="active" value="1" ${cur ? (cur.active ? "checked" : "") : "checked"}> <span class="form-check-label">合作中</span></label></div>`)}
        ${section("印刷檔格式", `<div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-format">格式</label><select class="form-select" id="fd-format" name="format"><option value="png" ${out.format === "png" ? "selected" : ""}>PNG（透明底）</option><option value="pdf" ${out.format === "pdf" ? "selected" : ""}>PDF（實際尺寸）</option></select></div>
          <div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-dpi">解析度</label><div class="input-group"><select class="form-select" id="fd-dpi" name="dpi">${[150, 200, 300, 600].map((d) => `<option ${out.dpi === d ? "selected" : ""}>${d}</option>`).join("")}</select><span class="input-group-text">dpi</span></div></div>
          <div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-bleed">出血</label><div class="input-group"><input class="form-control" id="fd-bleed" type="number" name="bleed" value="${out.bleedMm ?? ""}" step="0.5" placeholder="依產品"><span class="input-group-text">mm</span></div></div>
          <div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="fd-color">色彩</label><select class="form-select" id="fd-color" name="color"><option value="rgb">RGB</option><option value="cmyk_note" ${out.colorMode === "cmyk_note" ? "selected" : ""}>由廠商轉為 CMYK</option></select></div>`, "請依廠商提供的規格設定；出血留空時依產品設定。")}
        ${section("串珠組裝單", `<div class="col-12"><div class="form-label fs-6 fw-medium">顯示的欄位</div><div class="kama-chips" role="group" aria-label="顯示的欄位">${(Object.keys(fieldLabel) as (keyof typeof fieldLabel)[])
            .map((k) => `<label class="kama-chip fs-6"><input type="checkbox" name="fields" value="${k}" ${out.beadFields.includes(k) ? "checked" : ""}> <span>${fieldLabel[k]}</span></label>`)
            .join("")}</div></div>`)}</div>
        ${saveBar(cur ? "儲存廠商" : "新增廠商", { close: "/admin/vendors" })}</form>`
        : `<div class="ds-empty">請由左側選擇廠商，或由右上方新增。各廠商可設定各自的檔案格式。</div>`;
    return adminPage(c, { title: "廠商", path: "/admin/settings", crumbs: [{ label: "設定", href: "/admin/settings" }, { label: "廠商" }], flash: c.req.query("ok") ?? null, body: pageHead("設定") + subTabsHtml(SETTINGS_TABS, "/admin/vendors", { label: "設定", active: "/admin/vendors" }) + `<div class="ds-panel-head"><p class="ds-sub mb-0">共 ${vendors.length} 家；上架產品時可指定可製作的廠商。</p><a class="btn ${cur || c.req.query("new") ? "btn-outline-primary" : "btn-primary"}" href="/admin/vendors?new=1">新增廠商</a></div>` + split(left, right, cur || c.req.query("new") ? { open: { title: cur ? cur.name : "新增廠商", close: "/admin/vendors" } } : { idle: true }) });
  });

  web.post("/admin/vendors/:id", async (c) => {
    const id = c.req.param("id");
    const form = await c.req.parseBody({ all: true });
    const output = cleanOutput({ format: form.format, dpi: form.dpi, bleedMm: form.bleed === "" ? null : form.bleed, colorMode: form.color, beadFields: ([] as unknown[]).concat(form.fields ?? []) });
    const v = { name: str(form.name, 40), contact: str(form.contact, 100), note: str(form.note, 500), active: form.active === "1" };
    const vid = id === "new" ? newId(6) : id;
    const before = id === "new" ? undefined : (await app.db.query("SELECT name, contact, note, active, output FROM ds_vendors WHERE id = $1", [id])).rows[0];
    await app.db.query(
      "INSERT INTO ds_vendors (id, name, contact, note, output, active) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, contact=EXCLUDED.contact, note=EXCLUDED.note, output=EXCLUDED.output, active=EXCLUDED.active",
      [vid, v.name, v.contact, v.note, JSON.stringify(output), v.active],
    );
    await app.audit.record({ actor, action: id === "new" ? "新增廠商" : "修改廠商", entity: { type: "vendor", id: vid, label: v.name }, before, after: { ...v, output } });
    return c.redirect(`/admin/vendors?id=${vid}&ok=${encodeURIComponent("已儲存")}`, 303);
  });

  // ───────── 設定（頁內分頁：運費與付款｜商店與條款｜廠商｜AI 生圖｜外部服務｜操作紀錄） ─────────
  const settingsPage = (c: Context, path: string, crumb: string, body: string) =>
    adminPage(c, {
      title: `設定：${crumb}`,
      path: "/admin/settings",
      crumbs: [{ label: "設定", href: "/admin/settings" }, { label: crumb }],
      flash: c.req.query("ok") ?? null,
      body: pageHead("設定") + subTabsHtml(SETTINGS_TABS, path, { label: "設定", active: path }) + body,
    });

  web.get("/admin/settings", async (c) => {
    const [rules, info] = await Promise.all([shippingRules(app.db), shopInfo(app.db)]);
    return settingsPage(
      c,
      "/admin/settings",
      "運費與付款",
      `<form method="post" action="/admin/settings" class="vstack gap-3"><input type="hidden" name="section" value="shipping">
      <div class="row g-3"><div class="col-12 col-lg-8"><div class="ds-panel h-100">${section("運費", SHIP_METHODS.map(
        (m) => `<div class="col-7 col-md-8 d-flex align-items-center"><div class="form-check mb-0"><input class="form-check-input" type="checkbox" name="en_${m}" id="en-${m}" value="1" ${rules.enabled[m] ? "checked" : ""}><label class="form-check-label" for="en-${m}">${SHIP_LABEL[m]}</label></div></div>
        <div class="col-5 col-md-4"><div class="input-group"><input class="form-control" type="number" min="0" name="fee_${m}" value="${rules.fees[m]}" aria-label="${SHIP_LABEL[m]}運費"><span class="input-group-text">元</span></div></div>`,
      ).join("") + `<div class="col-7 col-md-8"><label class="form-label fs-6 fw-medium mb-0" for="st-free">免運門檻</label><div class="form-text mt-0">填 0 表示不提供免運。</div></div><div class="col-5 col-md-4"><div class="input-group"><input class="form-control" id="st-free" type="number" min="0" name="free_over" value="${rules.freeOver}"><span class="input-group-text">元</span></div></div>`)}</div></div>
      <div class="col-12 col-lg-4"><div class="ds-panel h-100">${section("付款期限", `<div class="col-6 col-lg-12"><label class="form-label fs-6 fw-medium" for="st-cvs">超商代碼</label><div class="input-group"><input class="form-control" id="st-cvs" type="number" name="pay_cvs" value="${info.payHoursCvs}" min="1" max="168"><span class="input-group-text">小時</span></div></div>
        <div class="col-6 col-lg-12"><label class="form-label fs-6 fw-medium" for="st-atm">ATM 轉帳</label><div class="input-group"><input class="form-control" id="st-atm" type="number" name="pay_atm" value="${info.payDaysAtm}" min="1" max="60"><span class="input-group-text">天</span></div></div><div class="col-12 form-text">逾期未付款的訂單將自動取消，並回補庫存。</div>`)}</div></div></div>
      ${saveBar("儲存運費與付款", { busy: "儲存中…" })}</form>`,
    );
  });

  web.get("/admin/settings/shop", async (c) => {
    const info = await shopInfo(app.db);
    return settingsPage(
      c,
      "/admin/settings/shop",
      "商店與條款",
      `<form method="post" action="/admin/settings" class="vstack gap-3"><input type="hidden" name="section" value="shop">
      <div class="row g-3"><div class="col-12 col-lg-8"><div class="ds-panel h-100">${section("下單前的同意事項", `
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="st-custom">客製商品告知</label><textarea class="form-control" id="st-custom" name="custom" rows="3" maxlength="600">${esc(info.customNotice)}</textarea></div>
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="st-content">上傳內容聲明</label><textarea class="form-control" id="st-content" name="content" rows="3" maxlength="600">${esc(info.contentNotice)}</textarea></div>`, "買家須勾選下列兩項方可下單。正式販售前，文字須經律師確認。")}</div></div>
      <div class="col-12 col-lg-4"><div class="ds-panel h-100">${section("客服資訊", `
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="st-mail">客服 Email</label><input class="form-control" id="st-mail" name="email" value="${esc(info.serviceEmail)}" maxlength="120" placeholder="例如：service@example.com"></div>
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="st-tel">客服電話</label><input class="form-control" id="st-tel" name="phone" value="${esc(info.servicePhone)}" maxlength="30" placeholder="例如：02-1234-5678"></div>`)}</div></div></div>
      ${saveBar("儲存商店與條款", { busy: "儲存中…" })}</form>`,
    );
  });

  web.get("/admin/settings/services", (c) => {
    const row = (name: string, ok: boolean, state: string, how: string) =>
      `<div class="col"><div class="ds-line align-items-start h-100"><div class="flex-grow-1"><div class="ds-line-t">${esc(name)}</div><div class="small text-muted">${how}</div></div>${badge(ok ? "success" : "secondary", state)}</div></div>`;
    return settingsPage(
      c,
      "/admin/settings/services",
      "外部服務",
      `<div><p class="ds-sub mb-3">外部服務的金鑰須於 Vercel 專案 diy-studio 的環境變數設定，設定後重新部署即生效。</p><div class="row row-cols-1 row-cols-lg-2 g-3">
        ${row("綠界金流", Boolean(app.ecpay), app.ecpay ? (app.ecpay.stage ? "測試環境" : "正式環境") : "尚未設定", app.ecpay ? "付款將前往綠界付款頁面。" : "未設定時，付款由後台確認。須設定 <code>ECPAY_MERCHANT_ID</code>、<code>ECPAY_HASH_KEY</code>、<code>ECPAY_HASH_IV</code>；<code>ECPAY_STAGE=false</code> 時為正式環境。")}
        ${row("綠界電子地圖（選擇門市）", Boolean(app.ecpay), app.ecpay ? "已啟用" : "尚未啟用", app.ecpay ? "買家可於地圖選擇取貨門市。" : "與綠界金流一併啟用；未啟用時由買家自行填寫門市。")}
        ${row("AI 生圖（Google Gemini）", app.ai.configured, app.ai.configured ? "金鑰已設定" : "尚未設定", app.ai.configured ? `開關與每日上限請至<a href="/admin/settings/ai">AI 生圖</a>調整。` : "須設定 <code>GEMINI_API_KEY</code>，且該 Google 專案須已啟用付費。")}
        ${row("圖片儲存", Boolean(app.env.BLOB_READ_WRITE_TOKEN), app.env.BLOB_READ_WRITE_TOKEN ? "Vercel Blob" : "資料庫（測試用）", app.env.BLOB_READ_WRITE_TOKEN ? "圖片儲存於 Vercel Blob。" : "正式使用前，請於 Vercel 建立 Blob 儲存並連結至本專案。")}
        ${row("付款逾期自動取消", Boolean(app.env.CRON_SECRET), app.env.CRON_SECRET ? "已啟用" : "尚未啟用", "須設定 <code>CRON_SECRET</code>，每小時檢查一次。")}
        ${row("電子發票", false, "尚未提供", "第一版僅預留欄位，上線前須與會計師確認。")}
      </div></div>`,
    );
  });

  // AI 生圖：開關、尺寸、上限、本月用量、試產
  web.get("/admin/settings/ai", async (c) => {
    const [s, u] = await Promise.all([aiSettings(app.db), app.ai.usage()]);
    const twd = (usd: number) => `約 ${money(Math.ceil(usd * TWD_PER_USD))}`;
    const num = (name: string, label: string, v: number, max: number, hint: string) =>
      `<div class="col-6"><label class="form-label fs-6 fw-medium" for="ai-${name}">${label}</label><div class="input-group"><input class="form-control" id="ai-${name}" type="number" name="${name}" value="${v}" min="0" max="${max}"><span class="input-group-text">張</span></div><div class="form-text">${hint}</div></div>`;
    const test = c.req.query("test");
    return settingsPage(
      c,
      "/admin/settings/ai",
      "AI 生圖",
      `<div class="vstack gap-3">
      ${c.req.query("err") ? `<div class="alert alert-danger mb-0" role="alert">${esc(c.req.query("err")!)}</div>` : ""}
      ${app.ai.configured ? "" : `<div class="alert alert-warning mb-0">尚未設定金鑰。請於 Vercel 專案 diy-studio 新增環境變數 <code>GEMINI_API_KEY</code> 並重新部署；該 Google 專案須已啟用付費，此型號沒有免費額度。</div>`}
      <div class="row g-3"><div class="col-12 col-lg-8"><form method="post" action="/admin/settings/ai" class="vstack gap-3">
        <div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">開放狀態</h2><div class="row g-3"><div class="col-12"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="enabled" value="1" ${s.enabled ? "checked" : ""}> <span class="form-check-label">開放買家使用 AI 生圖</span></label><div class="form-text">每產生一張圖片，Google 即向您收費。型號：${AI_MODEL}。</div></div>
          <div class="col-12"><label class="form-label fs-6 fw-medium" for="ai-size">圖片尺寸</label><select class="form-select" id="ai-size" name="size">${(Object.keys(AI_SIZES) as AiSize[]).map((k) => `<option value="${k}" ${k === s.size ? "selected" : ""}>${AI_SIZES[k].label}，約 NT$ ${(AI_SIZES[k].usd * TWD_PER_USD).toFixed(1)}</option>`).join("")}</select><div class="form-text">印製寬度超過 15 公分的商品，建議使用 2048 像素。</div></div></div></div>
        <div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">使用上限</h2><div class="row g-3">
          ${num("guestDaily", "每位訪客每日", s.guestDaily, 100, "以瀏覽器識別")}${num("ipDaily", "同一網路每日", s.ipDaily, 1000, "防止清除紀錄後重複使用")}
          ${num("siteDaily", "全站每日", s.siteDaily, 10000, "達上限後當日停止")}${num("siteMonthly", "全站每月", s.siteMonthly, 100000, `最多花費${twd(s.siteMonthly * AI_SIZES[s.size].usd)}`)}
        </div></div>
        ${saveBar("儲存 AI 生圖設定", { busy: "儲存中…" })}</form></div>
      <div class="col-12 col-lg-4 vstack gap-3"><div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">本月用量</h2><div class="ds-list">
        <div class="ds-line"><span class="flex-grow-1">本日／本月張數</span><b>${u.today}／${u.month}</b></div>
        <div class="ds-line"><span class="flex-grow-1">本月估計費用</span><b>${twd(u.usd)}</b></div>
        <div class="ds-line"><span class="flex-grow-1">內容遭拒／產生失敗</span><b>${u.blocked}／${u.failed}</b></div></div>
        <div class="form-text">以官方單價與 1 美元約 ${TWD_PER_USD} 元估算，實際金額以 Google 帳單為準。</div></div>
      <form method="post" action="/admin/settings/ai/test" class="ds-panel"><h2 class="fs-6 fw-bold mb-3">試產一張</h2><div class="row g-3"><div class="col-12"><div class="form-text mt-0">未開放時亦可試產，會實際計費。</div></div>
        ${test && /^[A-Za-z0-9_-]{1,64}$/.test(test) ? `<img src="/files/${test}" alt="試產結果" class="col-12 ds-ai-test">` : ""}
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="ai-text">描述</label><input class="form-control" id="ai-text" name="text" maxlength="200" required placeholder="例如：戴草帽的柴犬在吃西瓜"></div>
        <div class="col-12"><label class="form-label fs-6 fw-medium" for="ai-style">風格</label><select class="form-select" id="ai-style" name="style">${AI_STYLES.map((x) => `<option value="${x.id}">${x.name}</option>`).join("")}</select></div>
        <div class="col-12"><button class="btn btn-outline-primary w-100" data-busy="產生中，約需 10 至 60 秒…" ${app.ai.configured ? "" : "disabled"}>試產一張（約 NT$ ${(AI_SIZES[s.size].usd * TWD_PER_USD).toFixed(1)}）</button></div></div></form></div></div></div>`,
    );
  });

  web.post("/admin/settings/ai", async (c) => {
    const f = await c.req.parseBody();
    const before = await aiSettings(app.db);
    const s: AiSettings = {
      enabled: f.enabled === "1",
      size: f.size === "1K" ? "1K" : "2K",
      guestDaily: int(f.guestDaily, 0, 100, before.guestDaily),
      ipDaily: int(f.ipDaily, 0, 1000, before.ipDaily),
      siteDaily: int(f.siteDaily, 0, 10000, before.siteDaily),
      siteMonthly: int(f.siteMonthly, 0, 100000, before.siteMonthly),
    };
    await setSetting(app.db, "ai_image", s);
    await app.audit.record({ actor, action: "修改設定", entity: { type: "setting", id: "ai_image", label: "AI 生圖" }, before, after: s });
    return c.redirect(`/admin/settings/ai?ok=${encodeURIComponent("已儲存")}`, 303);
  });

  web.post("/admin/settings/ai/test", async (c) => {
    const f = await c.req.parseBody();
    const r = await app.ai.generate({ owner: guestId(c), ip: clientIp(c), text: str(f.text, 200), style: str(f.style, 20), transparent: true, admin: true });
    return c.redirect(r.ok ? `/admin/settings/ai?test=${r.id}&ok=${encodeURIComponent("已產生試產圖片")}` : `/admin/settings/ai?err=${encodeURIComponent(r.message)}`, 303);
  });

  web.post("/admin/settings", async (c) => {
    const form = await c.req.parseBody();
    const info0 = await shopInfo(app.db);
    if (form.section === "shop") {
      const info: ShopInfo = {
        ...info0,
        serviceEmail: str(form.email, 120),
        servicePhone: str(form.phone, 30),
        customNotice: str(form.custom, 600) || DEFAULT_SHOP.customNotice,
        contentNotice: str(form.content, 600) || DEFAULT_SHOP.contentNotice,
      };
      await setSetting(app.db, "shop", info);
      await app.audit.record({ actor, action: "修改設定", entity: { type: "setting", id: "shop", label: "商店與條款" }, before: info0, after: info });
      return c.redirect(`/admin/settings/shop?ok=${encodeURIComponent("已儲存")}`, 303);
    }
    const before = { shipping: await shippingRules(app.db), payHoursCvs: info0.payHoursCvs, payDaysAtm: info0.payDaysAtm };
    const rules: ShippingRules = {
      fees: Object.fromEntries(SHIP_METHODS.map((m) => [m, int(form[`fee_${m}`], 0, 10000, DEFAULT_SHIPPING.fees[m])])) as ShippingRules["fees"],
      enabled: Object.fromEntries(SHIP_METHODS.map((m) => [m, form[`en_${m}`] === "1"])) as ShippingRules["enabled"],
      freeOver: int(form.free_over, 0, 1_000_000),
    };
    if (!Object.values(rules.enabled).some(Boolean)) rules.enabled.cvs_711 = true;
    const info: ShopInfo = { ...info0, payHoursCvs: int(form.pay_cvs, 1, 168, 72), payDaysAtm: int(form.pay_atm, 1, 60, 3) };
    await setSetting(app.db, "shipping", rules);
    await setSetting(app.db, "shop", info);
    await app.audit.record({ actor, action: "修改設定", entity: { type: "setting", id: "shipping", label: "運費與付款" }, before, after: { shipping: rules, payHoursCvs: info.payHoursCvs, payDaysAtm: info.payDaysAtm } });
    return c.redirect(`/admin/settings?ok=${encodeURIComponent("已儲存")}`, 303);
  });

  mountAudit(web, { audit: app.audit, path: "/admin/audit", page: (c, title, body) => adminPage(c, { title, path: "/admin/settings", crumbs: [{ label: "設定", href: "/admin/settings" }, { label: "操作紀錄" }], body: pageHead("設定") + subTabsHtml(SETTINGS_TABS, "/admin/audit", { label: "設定", active: "/admin/audit" }) + `<style>${AUDIT_CSS}</style>` + body.replace(/<h1[^>]*>[\s\S]*?<\/h1>/, "") }) });
}

/** 取消訂單時把扣掉的庫存加回去 */
/** 訂單項目的示意圖：積木商品直接畫 SVG，其他用預覽圖 */
export function itemPic(orderId: string, i: any): string {
  if (i.product_snapshot.mode !== "custom") return `<img class="ds-line-img" src="/admin/orders/${esc(orderId)}/items/${esc(i.id)}/preview.png" alt="" loading="lazy">`;
  const cfg = cleanConfig("custom", i.product_snapshot.config) as CustomConfig;
  return `<span class="ds-line-img">${customSvg(cfg, cleanCustomDoc(cfg, i.design_snapshot))}</span>`;
}
export const itemFonts = (items: any[]) => (items.some((i) => i.product_snapshot.mode === "custom") ? `<link rel="stylesheet" href="/fonts/fonts.css?v=${VERSION}">` : "");
export const sheetName = (i: any) => (i.product_snapshot.mode === "custom" ? "製作單" : "組裝單");

export async function restock(app: App, orderId: string) {
  const items = await app.db.query("SELECT * FROM ds_order_items WHERE order_id = $1", [orderId]);
  for (const it of items.rows) {
    if (it.variant_name) await app.db.query("UPDATE ds_variants SET stock = stock + $3 WHERE product_id = $1 AND name = $2 AND stock IS NOT NULL", [it.product_snapshot.id, it.variant_name, it.qty]);
    if (it.product_snapshot.mode === "beads") {
      const counts = new Map<string, number>();
      for (const s of it.design_snapshot.slots ?? []) counts.set(s.beadId, (counts.get(s.beadId) ?? 0) + it.qty);
      for (const [pid, n] of counts) await app.db.query("UPDATE ds_bead_parts SET stock = stock + $2 WHERE id = $1 AND stock IS NOT NULL", [pid, n]);
    }
  }
}

async function isPublicPic(app: App, id: unknown): Promise<boolean> {
  if (typeof id !== "string") return false;
  return ["blank", "cover", "part", "sticker"].includes((await app.db.query("SELECT kind FROM ds_files WHERE id = $1", [id])).rows[0]?.kind);
}

/** 匯入商品檔：檔案內容不可信任，圖片重新編碼、設定逐欄清理（規則在 public/blocks.js） */
export async function importProduct(app: App, j: any, slug?: string): Promise<{ id: string; name: string }> {
  if (j?.type !== "diy-studio-product" || !Array.isArray(j.cfg?.blocks)) throw new Error("此檔案並非商品檔。");
  const ids: string[] = B.picIds(j);
  if (ids.length > 200) throw new Error("商品檔的圖片過多（上限 200 張）。");
  const pics = new Map<string, string>();
  for (const old of ids) {
    const raw = Buffer.from(String(j.files[old]).split(",")[1]!, "base64");
    if (!sniffImage(raw)) continue;
    const meta = await sharp(raw).metadata();
    const img = sharp(raw, { limitInputPixels: 60_000_000 }).rotate().resize({ width: 3000, height: 3000, fit: "inside", withoutEnlargement: true });
    const out = await (meta.hasAlpha ? img.png() : img.jpeg({ quality: 88 })).toBuffer({ resolveWithObject: true });
    pics.set(old, (await app.storage.save({ kind: "blank", mime: meta.hasAlpha ? "image/png" : "image/jpeg", data: out.data, width: out.info.width, height: out.info.height, used: true })).id);
  }
  const lib = await loadLib(app.db);
  const p = B.unpack(j, { lib, id: (pre: string) => `${pre}${newId(5)}`, fonts: FONT_IDS, pics }) as { name: string; price: number; summary: string; desc: string; cfg: CustomConfig; sample: CustomConfig["sample"]; added: Lib };
  const id = newId(8);
  await app.db.tx(async (q) => {
    for (const k of ["colors", "parts"] as const) for (const x of p.added[k]) await saveLibItem(q, k, x);
    await q("INSERT INTO ds_products (id, slug, name, mode, summary, description, base_price, config) VALUES ($1,$2,$3,'custom',$4,$5,$6,$7)", [id, slug ?? `custom-${id.slice(0, 6)}`, p.name, p.summary, p.desc, p.price, JSON.stringify({ ...p.cfg, sample: p.sample })]);
  });
  return { id, name: p.name };
}

/** 用產生器做出來的示範商品（和原型同一批檔案） */
const customSamples = (() => {
  let cache: { slug: string; file: string }[] | null = null;
  const dirs = [new URL("../prototype/samples/", import.meta.url).pathname, `${process.cwd()}/prototype/samples/`];
  return () => {
    if (cache) return cache;
    const dir = dirs.map((d) => decodeURIComponent(d)).find((d) => existsSync(d));
    return (cache = dir ? readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => ({ slug: `sample-block-${f.split("-")[0]}`, file: dir + f })) : []);
  };
})();

/** 範例資料：帆布袋、串珠手鍊、一批零件（都先下架） */
export async function createSamples(app: App) {
  const tote = newId(8);
  const beads = newId(8);
  await app.db.query("INSERT INTO ds_products (id, slug, name, mode, summary, description, base_price, config, sort) VALUES ($1,'canvas-tote','客製帆布袋','print',$2,$3,390,$4,1)", [
    tote,
    "正面與背面皆可印製，可放上照片或插畫",
    "厚磅棉質帆布袋，約 38 × 42 公分。可印範圍約 24 × 26 公分，正面與背面可分別設計。",
    JSON.stringify(DEFAULT_TOTE_CONFIG),
  ]);
  for (const [i, n] of ["米白", "黑色"].entries()) await app.db.query("INSERT INTO ds_variants (id, product_id, name, price_delta, sort) VALUES ($1,$2,$3,$4,$5)", [newId(6), tote, n, i ? 30 : 0, i]);
  await app.db.query("INSERT INTO ds_products (id, slug, name, mode, summary, description, base_price, config, sort) VALUES ($1,'bead-bracelet','串珠手鍊','beads',$2,$3,150,$4,2)", [
    beads,
    "自選珠子與排列順序，可加入姓名字母",
    "選擇手圍後逐顆排列珠子，可加入字母珠拼出姓名，亦可將照片印製於吊牌。",
    JSON.stringify(DEFAULT_BEADS_CONFIG),
  ]);
  const parts: [string, string, number, number, string | null, string | null, boolean][] = [
    ["cord", "彈力透明線", 0, 0, null, null, false],
    ["cord", "蠟繩（咖啡）", 0, 20, null, "#6b4f3a", false],
    ["clasp", "龍蝦扣", 12, 30, null, "#c0c0c0", false],
    ["clasp", "不用扣頭（彈力線）", 0, 0, null, null, false],
    ["bead", "白水晶 8mm", 8, 12, null, "#f1f5f9", false],
    ["bead", "粉晶 8mm", 8, 15, null, "#f9c6d0", false],
    ["bead", "紫水晶 8mm", 8, 15, null, "#9b6dc6", false],
    ["bead", "黑曜石 8mm", 8, 12, null, "#1f2937", false],
    ["bead", "月光石 6mm", 6, 18, null, "#dbeafe", false],
    ["spacer", "金色隔珠 4mm", 4, 5, null, "#d4a017", false],
    ["charm", "方形照片吊牌 20mm", 20, 60, null, "#e5e7eb", true],
  ];
  for (const [i, p] of parts.entries()) await app.db.query("INSERT INTO ds_bead_parts (id, kind, name, length_mm, price, glyph, color, printable, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [newId(6), p[0], p[1], p[2], p[3], p[4], p[5], p[6], i]);
  for (const [i, ch] of Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ").entries()) await app.db.query("INSERT INTO ds_bead_parts (id, kind, name, length_mm, price, glyph, color, sort) VALUES ($1,'letter',$2,7,10,$3,'#f5f5f0',$4)", [newId(6), `字母 ${ch}`, ch, i]);
  await createSampleStickers(app);
  await createSampleProducts(app);
  await app.audit.record({ actor, action: "建立範例資料", entity: { type: "product" }, summary: "帆布袋、串珠手鍊、零件、貼圖" });
}

/** 範例商品（12 款疊圖商品）：白胚示意圖轉成 PNG 存起來；同一個網址代號已存在就跳過。預設下架。 */
export async function createSampleProducts(app: App): Promise<number> {
  const have = new Set((await app.db.query("SELECT slug FROM ds_products")).rows.map((r) => r.slug));
  let n = 0;
  for (const [i, sp] of SAMPLE_PRODUCTS.entries()) {
    if (have.has(sp.slug)) continue;
    const views = [];
    for (const v of sp.views) {
      const width = Math.round(Math.min(1400, Math.max(900, v.w * 3)));
      const out = await sharp(Buffer.from(v.svg), { density: Math.ceil((72 * width) / v.w) }).resize({ width }).png().toBuffer({ resolveWithObject: true });
      const f = await app.storage.save({ kind: "blank", mime: "image/png", data: out.data, width: out.info.width, height: out.info.height, used: true });
      views.push({ id: v.id, name: v.name, blankFileId: f.id, blankWidthMm: v.w, blankHeightMm: v.h, printArea: { id: v.id, x: v.area.x, y: v.area.y, widthMm: v.area.w, heightMm: v.area.h, bleedMm: 3, noPrintZones: v.zones ?? [] } });
    }
    const v0 = sp.views[0]!;
    const cov = await sharp(Buffer.from(coverSvg(sp, i)), { density: Math.ceil((72 * 900) / v0.w) }).resize({ width: 900 }).png().toBuffer({ resolveWithObject: true });
    const cover = (await app.storage.save({ kind: "cover", mime: "image/png", data: cov.data, width: cov.info.width, height: cov.info.height, used: true })).id;
    const id = newId(8);
    await app.db.query("INSERT INTO ds_products (id, slug, name, mode, summary, description, base_price, config, sort, cover_file) VALUES ($1,$2,$3,'print',$4,$5,$6,$7,$8,$9)", [id, sp.slug, sp.name, sp.summary, sp.description, sp.price, JSON.stringify(cleanPrintConfig({ views })), 10 + i, cover]);
    for (const [k, v] of sp.variants.entries()) await app.db.query("INSERT INTO ds_variants (id, product_id, name, price_delta, sort) VALUES ($1,$2,$3,$4,$5)", [newId(6), id, v.name, v.delta, k]);
    n++;
  }
  for (const x of customSamples()) {
    if (have.has(x.slug)) continue;
    await importProduct(app, JSON.parse(readFileSync(x.file, "utf8")), x.slug);
    n++;
  }
  if (n) await app.audit.record({ actor, action: "建立範例商品", entity: { type: "product" }, summary: `${n} 款` });
  return n;
}

/** 範例貼圖：把 SVG 轉成透明底 PNG 存起來；已經有貼圖就不放 */
export async function createSampleStickers(app: App): Promise<number> {
  if ((await app.db.query("SELECT 1 FROM ds_stickers LIMIT 1")).rows.length) return 0;
  let n = 0;
  for (const [i, s] of SAMPLE_STICKERS.entries()) {
    const out = await sharp(Buffer.from(s.svg), { density: 216 }).resize(600, 600, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
    const f = await app.storage.save({ kind: "sticker", mime: "image/png", data: out.data, width: out.info.width, height: out.info.height, used: true });
    await app.db.query("INSERT INTO ds_stickers (id, name, category, file_id, sort) VALUES ($1,$2,$3,$4,$5)", [newId(6), s.name, s.category, f.id, i]);
    n++;
  }
  return n;
}
