import type { Hono, Context } from "hono";
import sharp from "sharp";
import type { App } from "./app.js";
import { adminConfigured, adminPage, badge, clientIp, endAdmin, esc, fmtTime, L, money, passwordOk, startAdmin } from "./web.js";
import { newId } from "./vendor/kama-core/index.js";
import { mountAudit, passwordActor } from "./vendor/kama-audit/index.js";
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
import { getProduct, listParts, listProducts, listStickers, setSetting, shippingRules, shopInfo, DEFAULT_SHOP, type ShopInfo } from "./shop.js";
import { SAMPLE_STICKERS } from "./sample-stickers.js";
import { cleanBeadsConfig, cleanPrintConfig, DEFAULT_BEADS_CONFIG, DEFAULT_TOTE_CONFIG, type PrintConfig, type BeadsConfig } from "./product.js";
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
  if (f.size > 4 * 1024 * 1024) throw new Error("圖片要在 4 MB 以內");
  const raw = Buffer.from(await f.arrayBuffer());
  if (!sniffImage(raw)) throw new Error("圖片要是 JPG、PNG 或 WebP");
  const side = kind === "sticker" ? 2000 : 3000;
  const img = sharp(raw).rotate().resize({ width: side, height: side, fit: "inside", withoutEnlargement: true });
  const meta = await sharp(raw).metadata();
  const out = meta.hasAlpha ? await img.png().toBuffer({ resolveWithObject: true }) : await img.jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
  const saved = await app.storage.save({ kind, mime: meta.hasAlpha ? "image/png" : "image/jpeg", data: out.data, width: out.info.width, height: out.info.height, used: true });
  return saved.id;
}

/** 左邊列表、右邊內容（使用者偏好：兩欄，不用回上一頁找選單） */
const split = (left: string, right: string) => `<div class="ds-split"><aside class="ds-split-list">${left}</aside><section class="ds-split-main">${right}</section></div>`;

export function mountAdmin(web: Hono<any>, app: App) {
  const isAdmin = (c: Context) => Boolean(c.get("admin" as never));

  // 登入
  web.get("/admin/login", (c) => {
    const configured = adminConfigured(app.env);
    return L.render(c, {
      title: "系統管理登入",
      area: "auth",
      error: c.req.query("e") === "locked" ? "錯太多次了，請 15 分鐘後再試" : c.req.query("e") ? "管理密碼不對" : null,
      body: configured
        ? `<h1 class="h5 mb-1">🔒 系統管理</h1><p class="text-muted small">測試期間還沒接會員登入，用管理密碼進後台和廠商後台。</p>
          <form method="post" action="/admin/login" class="vstack gap-2"><input type="password" class="form-control" name="password" autocomplete="current-password" required placeholder="管理密碼">
          <button class="btn btn-primary">進入</button></form>`
        : `<h1 class="h5">🔒 後台還沒開</h1><p class="small">請在 Vercel 專案 diy-studio 的環境變數設定：</p>
          <ul class="small"><li><code>ADMIN_PASSWORD</code>：管理密碼，至少 12 個字</li><li><code>SESSION_SECRET</code>：一串至少 32 個字的亂碼</li></ul>
          <p class="small text-muted mb-0">設好後重新部署一次，這頁就會出現密碼欄。</p>`,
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
    if (!ok) return c.redirect("/admin/login?e=1", 303);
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
    const unassigned = await app.db.query("SELECT count(*)::int AS n FROM ds_orders WHERE vendor_id IS NULL AND status IN ('paid','in_production')");
    const today = await app.db.query("SELECT count(*)::int AS n, coalesce(sum(total),0)::int AS s FROM ds_orders WHERE created_at > date_trunc('day', now() AT TIME ZONE 'Asia/Taipei') AT TIME ZONE 'Asia/Taipei' AND status NOT IN ('cancelled','payment_expired')");
    const products = await app.db.query("SELECT count(*) FILTER (WHERE active)::int AS on, count(*)::int AS all FROM ds_products");
    const tile = (label: string, n: number, href: string, tone = "primary") => `<a class="ds-tile ds-tone-${tone}" href="${href}"><div class="ds-tile-n">${n}</div><div>${esc(label)}</div></a>`;
    const setupTodo = [
      !products.rows[0]!.all ? `<li>還沒有產品：<a href="/admin/products">新增帆布袋或串珠產品</a>（可以按「建立範例」）</li>` : "",
      !(await app.db.query("SELECT 1 FROM ds_vendors LIMIT 1")).rows.length ? `<li>還沒有廠商：<a href="/admin/vendors">新增廠商</a></li>` : "",
      !app.ecpay ? `<li>綠界金流還沒設定（測試期間可以先用「後台確認付款」）</li>` : "",
      !app.env.BLOB_READ_WRITE_TOKEN ? `<li>圖片目前存在資料庫（測試用）；要改用 Vercel Blob 時在 Vercel 建 Blob 儲存並連到 diy-studio</li>` : "",
    ].join("");
    return adminPage(c, {
      title: "總覽",
      crumbs: [],
      body: `<div class="ds-tiles">
        ${tile("待付款", by.get("pending_payment") ?? 0, "/admin/orders?status=pending_payment", "warning")}
        ${tile("已付款待製作", by.get("paid") ?? 0, "/admin/orders?status=paid")}
        ${tile("製作中", by.get("in_production") ?? 0, "/admin/orders?status=in_production", "info")}
        ${tile("還沒指定廠商", unassigned.rows[0]!.n, "/admin/orders?vendor=none", "danger")}
        ${tile("物流異常", by.get("shipping_issue") ?? 0, "/admin/orders?status=shipping_issue", "danger")}
        ${tile(`今天 ${money(today.rows[0]!.s)}`, today.rows[0]!.n, "/admin/orders", "success")}
      </div>
      ${setupTodo ? `<div class="ds-panel mt-3"><h2 class="h6">還要設定</h2><ul class="mb-0">${setupTodo}</ul></div>` : ""}
      <p class="small text-muted mt-3">上架中產品 ${products.rows[0]!.on} 個（共 ${products.rows[0]!.all} 個）。</p>`,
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
    const chips = `<div class="kama-chips mb-2"><a class="ds-chip-link ${!status ? "on" : ""}" href="${qs({ status: undefined, id: undefined })}">全部</a>${ORDER_STATUSES.map(
      (s) => `<a class="ds-chip-link ${status === s ? "on" : ""}" href="${qs({ status: s, id: undefined })}">${STATUS_LABEL[s]}</a>`,
    ).join("")}</div>`;
    const left = `<form class="mb-2" method="get"><input class="form-control" name="q" value="${esc(q)}" placeholder="搜尋訂單編號或姓名">${status ? `<input type="hidden" name="status" value="${esc(status)}">` : ""}</form>
      ${chips}<div class="ds-list">${
        list.rows.length
          ? list.rows
              .map(
                (o) => `<a class="ds-line ${o.id === id ? "on" : ""}" href="${qs({ id: o.id })}"><div class="flex-grow-1"><div class="fw-semibold">${esc(o.order_no)}</div>
              <div class="small text-muted">${fmtTime(o.created_at)}・${esc(o.buyer_name)}・${money(o.total)}${o.vendor_id ? `・${esc(vname.get(o.vendor_id) ?? "")}` : ""}</div></div>${badge(STATUS_TONE[o.status as OrderStatus], STATUS_LABEL[o.status as OrderStatus])}</a>`,
              )
              .join("")
          : `<div class="text-muted p-2">沒有符合的訂單</div>`
      }</div>`;
    const right = id ? await orderDetail(c, id, vendors.rows) : `<div class="ds-empty">從左邊選一筆訂單。</div>`;
    return adminPage(c, { title: "訂單", crumbs: [{ label: "訂單" }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: split(left, right) });
  });

  async function orderDetail(c: Context, id: string, vendors: any[]) {
    const r = await app.db.query("SELECT * FROM ds_orders WHERE id = $1", [id]);
    const o = r.rows[0];
    if (!o) return `<div class="ds-empty">找不到這筆訂單</div>`;
    const items = await app.db.query("SELECT * FROM ds_order_items WHERE order_id = $1", [id]);
    const ev = await app.db.query("SELECT * FROM ds_order_events WHERE order_id = $1 ORDER BY at DESC", [id]);
    // 能指定的廠商：每個項目產品都能做的廠商
    const sets: string[][] = items.rows.map((i) => i.product_snapshot.vendors ?? []);
    const allowed = vendors.filter((v) => sets.every((s) => s.length === 0 || s.includes(v.id)));
    const st = o.status as OrderStatus;
    const next = nextStatuses(st);
    const store = o.ship_store;
    return `<div class="ds-panel">
      <div class="d-flex justify-content-between align-items-start gap-2 mb-2"><div><h2 class="h5 mb-0">${esc(o.order_no)}</h2><div class="small text-muted">${fmtTime(o.created_at)} 下單</div></div>${badge(STATUS_TONE[st], STATUS_LABEL[st])}</div>
      <div class="row g-3 small">
        <div class="col-md-6"><div class="text-muted">收件人</div>${esc(o.buyer_name)}・${esc(o.buyer_phone)}<br>${esc(o.buyer_email)}</div>
        <div class="col-md-6"><div class="text-muted">寄送</div>${SHIP_LABEL[o.ship_method as ShipMethod]}<br>${store ? `${esc(store.name)}（${esc(store.id)}）${store.via === "manual" ? " <span class='text-warning'>買家自己填的</span>" : ""}` : esc(o.ship_address ?? "")}</div>
        <div class="col-md-6"><div class="text-muted">付款</div>${PAY_LABEL[o.pay_method as keyof typeof PAY_LABEL]}・${money(o.total)}（運費 ${money(o.ship_fee)}）${o.paid_at ? `<br>付款時間 ${fmtTime(o.paid_at)}` : ""}</div>
        <div class="col-md-6"><div class="text-muted">買家備註</div>${esc(o.note) || "—"}</div>
      </div></div>

      <div class="ds-panel mt-3"><h3 class="h6">商品與檔案</h3>${items.rows
        .map((i) => {
          const spec = i.print_spec;
          const isBeads = i.product_snapshot.mode === "beads";
          const files = (spec?.files ?? []) as { label: string; id: string }[];
          return `<div class="ds-line align-items-start"><img class="ds-line-img" src="/admin/orders/${esc(o.id)}/items/${esc(i.id)}/preview.png" alt="" loading="lazy">
          <div class="flex-grow-1"><div class="fw-semibold">${esc(i.product_snapshot.name)} × ${i.qty}</div><div class="small text-muted">${i.variant_name ? esc(i.variant_name) + "・" : ""}${money(i.unit_price)}</div>
          <div class="d-flex flex-wrap gap-2 mt-2">
            ${files.map((f) => `<a class="btn btn-sm btn-outline-primary" href="/files/${esc(f.id)}?download=${esc(o.order_no)}">下載 ${esc(f.label)}</a>`).join("")}
            <form method="post" action="/admin/orders/${esc(o.id)}/items/${esc(i.id)}/print"><button class="btn btn-sm btn-outline-secondary" data-busy="產生中…">${files.length ? "重新產生印刷檔" : "產生印刷檔"}</button></form>
            ${isBeads ? `<a class="btn btn-sm btn-outline-secondary" href="/admin/orders/${esc(o.id)}/items/${esc(i.id)}/assembly" target="_blank" rel="noopener noreferrer">組裝單</a><a class="btn btn-sm btn-outline-secondary" href="/admin/orders/${esc(o.id)}/items/${esc(i.id)}/assembly?format=csv">組裝單 CSV</a>` : ""}
          </div>${spec?.at ? `<div class="small text-muted mt-1">印刷檔 ${fmtTime(spec.at)} 產生：${esc(spec.output.format.toUpperCase())}、${spec.output.dpi} dpi</div>` : ""}</div></div>`;
        })
        .join("")}</div>

      <div class="row g-3 mt-0">
        <div class="col-md-6"><div class="ds-panel h-100"><h3 class="h6">改狀態</h3>${
          next.length
            ? `<form method="post" action="/admin/orders/${esc(o.id)}/status" class="vstack gap-2">
              <div class="kama-chips">${next.map((s, i) => `<label class="ds-chip"><input type="radio" name="to" value="${s}" ${i === 0 ? "checked" : ""}><span>${STATUS_LABEL[s]}</span></label>`).join("")}</div>
              <input class="form-control" name="message" maxlength="200" placeholder="說明（取消、退款、異常一定要寫原因）">
              <button class="btn btn-primary" data-busy="送出中…">確定</button></form>`
            : `<div class="text-muted small">這個狀態已經結束，不能再改。</div>`
        }</div></div>
        <div class="col-md-6"><div class="ds-panel h-100"><h3 class="h6">廠商與物流</h3>
          <form method="post" action="/admin/orders/${esc(o.id)}/fulfil" class="vstack gap-2">
            <select class="form-select" name="vendor_id"><option value="">（還沒指定）</option>${allowed.map((v) => `<option value="${esc(v.id)}" ${o.vendor_id === v.id ? "selected" : ""}>${esc(v.name)}${v.active ? "" : "（停用）"}</option>`).join("")}</select>
            ${allowed.length ? "" : `<div class="small text-danger">沒有廠商能做這筆訂單的全部商品，請到產品設定可做的廠商。</div>`}
            <input class="form-control" name="tracking_no" value="${esc(o.tracking_no)}" maxlength="40" placeholder="物流單號">
            <textarea class="form-control" name="admin_note" rows="2" maxlength="500" placeholder="內部備註（買家看不到）">${esc(o.admin_note)}</textarea>
            <button class="btn btn-outline-primary">儲存</button></form></div></div>
      </div>

      <div class="ds-panel mt-3"><h3 class="h6">紀錄</h3><ol class="ds-timeline">${ev.rows
        .map((e) => `<li><span class="text-muted small">${fmtTime(e.at)}</span> <span class="small">${esc(e.actor)}</span> ${e.to_status ? esc(STATUS_LABEL[e.to_status as OrderStatus] ?? e.to_status) : ""} <span class="small">${esc(e.message)}</span></li>`)
        .join("")}</ol></div>`;
  }

  web.post("/admin/orders/:id/status", async (c) => {
    const id = c.req.param("id");
    const form = await c.req.parseBody();
    const to = String(form.to ?? "");
    const message = str(form.message, 200);
    const back = (k: "ok" | "e", m: string) => c.redirect(`/admin/orders?id=${encodeURIComponent(id)}&${k}=${encodeURIComponent(m)}`, 303);
    if (!isStatus(to)) return back("e", "狀態不對");
    if (["cancelled", "refunding", "shipping_issue"].includes(to) && !message) return back("e", "取消、退款、物流異常一定要寫原因");
    const r = await app.db.query("SELECT status FROM ds_orders WHERE id = $1", [id]);
    const from = r.rows[0]?.status as OrderStatus | undefined;
    if (!from || !canMove(from, to)) return back("e", "這個狀態不能直接改成那樣（可能別人剛改過，請重新整理）");
    const u = await app.db.query(`UPDATE ds_orders SET status = $3, updated_at = now() ${to === "paid" ? ", paid_at = now()" : ""} WHERE id = $1 AND status = $2`, [id, from, to]);
    if (!u.rowCount) return back("e", "別人剛改過這筆訂單，請重新整理");
    // 取消時把庫存加回去
    if (to === "cancelled" || to === "payment_expired") await restock(app, id);
    await app.db.query("INSERT INTO ds_order_events (order_id, actor, from_status, to_status, message) VALUES ($1,'管理員（管理密碼）',$2,$3,$4)", [id, from, to, message || (to === "paid" ? "後台確認付款" : "")]);
    await app.audit.record({ actor, action: "改訂單狀態", entity: { type: "order", id, label: id }, before: { status: STATUS_LABEL[from] }, after: { status: STATUS_LABEL[to] }, summary: message || null });
    return back("ok", `已改成「${STATUS_LABEL[to]}」`);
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
      if (!ok) return c.redirect(`/admin/orders?id=${id}&e=${encodeURIComponent("這家廠商不能做這筆訂單的全部商品")}`, 303);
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
    const msg = r.files.length ? `已產生 ${r.files.length} 個印刷檔${r.missing ? `（有 ${r.missing} 個圖層找不到檔案，請檢查）` : ""}` : "這個商品沒有要印刷的圖";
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
    const png = await app.preview({ ...p, config: p.mode === "print" ? cleanPrintConfig(p.config) : cleanBeadsConfig(p.config) }, it.design_snapshot);
    return c.body(new Uint8Array(png), 200, { "content-type": "image/png", "cache-control": "private, max-age=300" });
  });

  // ───────── 產品 ─────────
  web.get("/admin/products", async (c) => productsPage(c, null));
  web.get("/admin/products/:id", async (c) => productsPage(c, c.req.param("id")));

  async function productsPage(c: Context, id: string | null) {
    const products = await listProducts(app.db, false);
    const vendors = (await app.db.query("SELECT id, name, active FROM ds_vendors ORDER BY name")).rows;
    const left = `<div class="d-flex gap-2 mb-2 flex-wrap">
        <form method="post" action="/admin/products/new"><input type="hidden" name="mode" value="print"><button class="btn btn-sm btn-primary">＋ 疊圖商品</button></form>
        <form method="post" action="/admin/products/new"><input type="hidden" name="mode" value="beads"><button class="btn btn-sm btn-primary">＋ 串珠商品</button></form>
        ${products.length ? "" : `<form method="post" action="/admin/products/sample"><button class="btn btn-sm btn-outline-primary">建立範例（帆布袋＋串珠）</button></form>`}
      </div><div class="ds-list">${
        products
          .map(
            (p) => `<a class="ds-line ${p.id === id ? "on" : ""}" href="/admin/products/${esc(p.id)}"><span>${p.mode === "beads" ? "📿" : "👜"}</span><div class="flex-grow-1"><div class="fw-semibold">${esc(p.name)}</div>
            <div class="small text-muted">${money(p.base_price)}・${p.vendors.length} 家廠商</div></div>${p.active ? badge("success", "上架") : badge("secondary", "下架")}</a>`,
          )
          .join("") || `<div class="text-muted p-2">還沒有產品</div>`
      }</div>`;
    const p = id ? products.find((x) => x.id === id) : null;
    const right = p ? productForm(p, vendors) : `<div class="ds-empty">從左邊選一個產品，或新增一個。</div>`;
    return adminPage(c, { title: p ? `產品：${p.name}` : "產品", crumbs: p ? [{ label: "產品", href: "/admin/products" }, { label: p.name }] : [{ label: "產品" }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: split(left, right) });
  }

  function productForm(p: Awaited<ReturnType<typeof listProducts>>[number], vendors: any[]) {
    const base = `<form method="post" action="/admin/products/${esc(p.id)}" enctype="multipart/form-data" class="vstack gap-3">
      <div class="ds-panel"><h2 class="h6">基本資料</h2><div class="row g-2">
        <div class="col-md-8"><label class="form-label">名稱</label><input class="form-control" name="name" value="${esc(p.name)}" required maxlength="40"></div>
        <div class="col-md-4"><label class="form-label">底價（元）</label><input class="form-control" type="number" name="base_price" min="0" value="${p.base_price}" required></div>
        <div class="col-md-8"><label class="form-label">網址代號</label><div class="input-group"><span class="input-group-text">/p/</span><input class="form-control" name="slug" value="${esc(p.slug)}" pattern="[a-z0-9\-]+" required maxlength="40"></div></div>
        <div class="col-md-4"><label class="form-label">排序</label><input class="form-control" type="number" name="sort" value="${p.sort}"></div>
        <div class="col-12"><label class="form-label">一句話簡介</label><input class="form-control" name="summary" value="${esc(p.summary)}" maxlength="60"></div>
        <div class="col-12"><label class="form-label">說明</label><textarea class="form-control" name="description" rows="3" maxlength="2000">${esc(p.description)}</textarea></div>
        <div class="col-md-8"><label class="form-label">封面圖（選填）</label><input class="form-control" type="file" name="cover" accept="image/jpeg,image/png,image/webp"></div>
        <div class="col-md-4 d-flex align-items-end"><label class="form-check"><input class="form-check-input" type="checkbox" name="active" value="1" ${p.active ? "checked" : ""}> <span class="form-check-label">上架</span></label></div>
      </div></div>
      <div class="ds-panel"><h2 class="h6">可以做的廠商</h2><p class="small text-muted">可以選好幾家；下單後由你在訂單指定交給哪一家（只有一家時自動指定）。</p>
        <div class="kama-chips">${vendors.map((v) => `<label class="ds-chip"><input type="checkbox" name="vendors" value="${esc(v.id)}" ${p.vendors.includes(v.id) ? "checked" : ""}><span>${esc(v.name)}${v.active ? "" : "（停用）"}</span></label>`).join("") || `<span class="text-muted small">還沒有廠商，<a href="/admin/vendors">先新增</a>。</span>`}</div></div>
      ${p.mode === "print" ? printConfigForm(p.config as PrintConfig) : beadsConfigForm(p.config as BeadsConfig)}
      <div class="ds-savebar"><button class="btn btn-primary" data-busy="儲存中…">儲存</button> <a class="btn btn-outline-secondary" href="/p/${esc(p.slug)}" target="_blank" rel="noopener noreferrer">看商品頁</a></div>
    </form>`;
    const variants = `<div class="ds-panel mt-3"><h2 class="h6">款式（顏色、尺寸）</h2><p class="small text-muted">有款式時買家一定要選一個；庫存空白＝不限量。</p>
      <div class="vstack gap-2">${p.variants
        .map(
          (v) => `<form method="post" action="/admin/products/${esc(p.id)}/variants/${esc(v.id)}" class="ds-row-form">
          <input class="form-control" name="name" value="${esc(v.name)}" required maxlength="20" aria-label="款式名稱">
          <input class="form-control" type="number" name="price_delta" value="${v.price_delta}" aria-label="加價" title="加價（元）">
          <input class="form-control" type="number" name="stock" value="${v.stock ?? ""}" min="0" placeholder="不限量" aria-label="庫存">
          <label class="form-check m-0"><input class="form-check-input" type="checkbox" name="active" value="1" ${v.active ? "checked" : ""}> 可選</label>
          <button class="btn btn-outline-primary" name="op" value="save">存</button><button class="btn btn-outline-danger" name="op" value="delete">刪</button></form>`,
        )
        .join("")}
      <form method="post" action="/admin/products/${esc(p.id)}/variants/new" class="ds-row-form">
        <input class="form-control" name="name" required maxlength="20" placeholder="新款式，例如「米白」">
        <input class="form-control" type="number" name="price_delta" value="0" title="加價（元）">
        <input class="form-control" type="number" name="stock" min="0" placeholder="不限量">
        <span></span><button class="btn btn-primary">新增</button><span></span></form></div></div>
      <form method="post" action="/admin/products/${esc(p.id)}/delete" class="mt-3"><button class="btn btn-sm btn-outline-danger" data-confirm="確定刪除「${esc(p.name)}」？已下的訂單不受影響（訂單存的是快照）。">刪除這個產品</button></form>`;
    return base + variants;
  }

  function printConfigForm(cfg: PrintConfig) {
    return `<div class="ds-panel"><h2 class="h6">視角與印刷區</h2><p class="small text-muted">每個視角上傳一張白胚照片（正面拍、無透視），填照片代表的實際寬高，再畫出可印刷的範圍（從照片左上角量，單位 mm）。右邊預覽會即時畫出印刷區。</p>
      ${cfg.views
        .map(
          (v, i) => `<fieldset class="ds-view" data-i="${i}"><div class="row g-2">
          <div class="col-lg-7"><div class="row g-2">
            <input type="hidden" name="view_id_${i}" value="${esc(v.id)}"><input type="hidden" name="view_blank_${i}" value="${esc(v.blankFileId ?? "")}">
            <div class="col-6"><label class="form-label">名稱</label><input class="form-control" name="view_name_${i}" value="${esc(v.name)}" maxlength="20"></div>
            <div class="col-6"><label class="form-label">白胚照片</label><input class="form-control" type="file" name="view_file_${i}" accept="image/jpeg,image/png,image/webp"></div>
            <div class="col-6"><label class="form-label">照片寬（mm）</label><input class="form-control ds-num" type="number" step="0.1" name="view_bw_${i}" value="${v.blankWidthMm}"></div>
            <div class="col-6"><label class="form-label">照片高（mm）</label><input class="form-control ds-num" type="number" step="0.1" name="view_bh_${i}" value="${v.blankHeightMm}"></div>
            <div class="col-3"><label class="form-label">印刷區 左</label><input class="form-control ds-num" type="number" step="0.1" name="pa_x_${i}" value="${v.printArea.x}"></div>
            <div class="col-3"><label class="form-label">上</label><input class="form-control ds-num" type="number" step="0.1" name="pa_y_${i}" value="${v.printArea.y}"></div>
            <div class="col-3"><label class="form-label">寬</label><input class="form-control ds-num" type="number" step="0.1" name="pa_w_${i}" value="${v.printArea.widthMm}"></div>
            <div class="col-3"><label class="form-label">高</label><input class="form-control ds-num" type="number" step="0.1" name="pa_h_${i}" value="${v.printArea.heightMm}"></div>
            <div class="col-4"><label class="form-label">出血（mm）</label><input class="form-control" type="number" step="0.5" name="pa_bleed_${i}" value="${v.printArea.bleedMm}"></div>
            <div class="col-4"><label class="form-label">最低 dpi</label><input class="form-control" type="number" name="pa_min_${i}" value="${v.printArea.minDpi}"></div>
            <div class="col-4"><label class="form-label">印刷 dpi</label><input class="form-control" type="number" name="pa_dpi_${i}" value="${v.printArea.printDpi}"></div>
            <div class="col-12"><label class="form-label">禁印區（一行一個：左,上,寬,高，從印刷區左上角量）</label><textarea class="form-control ds-num" name="pa_zones_${i}" rows="2" placeholder="例如 0,0,240,15">${esc(v.printArea.noPrintZones.map((z) => `${z.x},${z.y},${z.width},${z.height}`).join("\n"))}</textarea></div>
            <div class="col-12"><label class="form-check"><input class="form-check-input" type="checkbox" name="view_del_${i}" value="1"> 刪除這個視角</label></div>
          </div></div>
          <div class="col-lg-5"><div class="ds-view-preview" ${v.blankFileId ? `data-img="/files/${esc(v.blankFileId)}"` : ""}></div></div>
        </div></fieldset>`,
        )
        .join("")}
      <label class="form-check"><input class="form-check-input" type="checkbox" name="view_add" value="1"> 儲存時多加一個視角</label>
      <hr><div class="row g-2"><div class="col-md-6"><label class="form-check"><input class="form-check-input" type="checkbox" name="ed_upload" value="1" ${cfg.editor.allowUpload ? "checked" : ""}> 買家可以上傳圖片</label></div>
      <div class="col-md-6"><div class="small text-muted">可用濾鏡</div><div class="kama-chips">${(["grayscale", "sepia", "brightness", "contrast", "saturation"] as const)
        .map((f) => `<label class="ds-chip"><input type="checkbox" name="ed_filters" value="${f}" ${cfg.editor.filters.includes(f) ? "checked" : ""}><span>${{ grayscale: "黑白", sepia: "復古", brightness: "亮度", contrast: "對比", saturation: "鮮豔度" }[f]}</span></label>`)
        .join("")}</div></div></div></div>
      <script src="/admin.js?v=1" defer></script>`;
  }

  function beadsConfigForm(cfg: BeadsConfig) {
    return `<div class="ds-panel"><h2 class="h6">串珠設定</h2><p class="small text-muted">珠子、繩子、扣頭在「<a href="/admin/beads">串珠零件</a>」管理，所有串珠商品共用。總價＝底價＋繩子＋扣頭＋每顆珠子。</p><div class="row g-2">
      <div class="col-md-3"><label class="form-label">手圍最小（mm）</label><input class="form-control" type="number" name="wrist_min" value="${cfg.wristMinMm}"></div>
      <div class="col-md-3"><label class="form-label">手圍最大（mm）</label><input class="form-control" type="number" name="wrist_max" value="${cfg.wristMaxMm}"></div>
      <div class="col-md-3"><label class="form-label">比手圍多（最少 mm）</label><input class="form-control" type="number" name="ease_min" value="${cfg.easeMinMm}"></div>
      <div class="col-md-3"><label class="form-label">比手圍多（最多 mm）</label><input class="form-control" type="number" name="ease_max" value="${cfg.easeMaxMm}"></div>
      <div class="col-md-3"><label class="form-label">最多幾顆</label><input class="form-control" type="number" name="max_slots" value="${cfg.maxSlots}"></div>
      <div class="col-12 small text-muted">寬鬆度要請廠商確認；買家的珠子總長（含扣頭）要落在「手圍＋最少」到「手圍＋最多」之間才能下單。</div></div></div>`;
  }

  web.post("/admin/products/new", async (c) => {
    const form = await c.req.parseBody();
    const mode = form.mode === "beads" ? "beads" : "print";
    const id = newId(8);
    const name = mode === "beads" ? "新串珠商品" : "新疊圖商品";
    await app.db.query("INSERT INTO ds_products (id, slug, name, mode, base_price, config) VALUES ($1,$2,$3,$4,$5,$6)", [
      id,
      `${mode}-${id.slice(0, 6)}`,
      name,
      mode,
      0,
      JSON.stringify(mode === "beads" ? DEFAULT_BEADS_CONFIG : DEFAULT_TOTE_CONFIG),
    ]);
    await app.audit.record({ actor, action: "新增產品", entity: { type: "product", id, label: name }, after: { name, mode } });
    return c.redirect(`/admin/products/${id}`, 303);
  });

  web.post("/admin/products/sample", async (c) => {
    await createSamples(app);
    return c.redirect(`/admin/products?ok=${encodeURIComponent("已建立範例：帆布袋、串珠手鍊和一批串珠零件（都先下架，看過再上架）")}`, 303);
  });

  web.post("/admin/products/:id", async (c) => {
    const p = await getProduct(app.db, { id: c.req.param("id") });
    if (!p) return c.notFound();
    const form = await c.req.parseBody({ all: true });
    const back = (k: "ok" | "e", m: string) => c.redirect(`/admin/products/${p.id}?${k}=${encodeURIComponent(m)}`, 303);
    const slug = slugify(str(form.slug, 40)) || p.slug;
    const dup = await app.db.query("SELECT 1 FROM ds_products WHERE slug = $1 AND id <> $2", [slug, p.id]);
    if (dup.rows.length) return back("e", "網址代號已經有別的產品用了");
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
        if (!views.length) return back("e", "至少要留一個視角");
        const filters = ([] as unknown[]).concat(form.ed_filters ?? []);
        config = cleanPrintConfig({ views, editor: { allowUpload: form.ed_upload === "1", filters } });
      } else {
        config = cleanBeadsConfig({ wristMinMm: form.wrist_min, wristMaxMm: form.wrist_max, easeMinMm: form.ease_min, easeMaxMm: form.ease_max, maxSlots: form.max_slots });
      }
    } catch (e: any) {
      return back("e", e?.message ?? "圖片處理失敗");
    }
    let cover = p.cover_file;
    try {
      cover = (await saveImage(app, form.cover, "cover")) ?? cover;
    } catch (e: any) {
      return back("e", e.message);
    }
    const next = { name: str(form.name, 40) || p.name, slug, summary: str(form.summary, 60), description: str(form.description, 2000), base_price: int(form.base_price, 0, 1_000_000), sort: int(form.sort, -1000, 1000), active: form.active === "1" };
    const vendorIds = ([] as unknown[]).concat(form.vendors ?? []).map(String);
    await app.db.tx(async (q) => {
      await q("UPDATE ds_products SET name=$2, slug=$3, summary=$4, description=$5, base_price=$6, sort=$7, active=$8, config=$9, cover_file=$10, updated_at=now() WHERE id=$1", [
        p.id,
        next.name,
        next.slug,
        next.summary,
        next.description,
        next.base_price,
        next.sort,
        next.active,
        JSON.stringify(config),
        cover,
      ]);
      await q("DELETE FROM ds_product_vendors WHERE product_id = $1", [p.id]);
      for (const v of vendorIds) await q("INSERT INTO ds_product_vendors (product_id, vendor_id) SELECT $1, id FROM ds_vendors WHERE id = $2", [p.id, v]);
    });
    await app.audit.record({ actor, action: "修改產品", entity: { type: "product", id: p.id, label: next.name }, before: { name: p.name, base_price: p.base_price, active: p.active, summary: p.summary }, after: next });
    return back("ok", "已儲存");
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
    return c.redirect(`/admin/products/${id}?ok=${encodeURIComponent("款式已更新")}`, 303);
  });

  // ───────── 串珠零件 ─────────
  web.get("/admin/beads", async (c) => {
    const parts = await listParts(app.db);
    const id = c.req.query("id");
    const cur = parts.find((p) => p.id === id) ?? null;
    const kind = cur?.kind ?? (c.req.query("kind") && PART_KINDS[c.req.query("kind")!] ? c.req.query("kind")! : "bead");
    const left = `<a class="btn btn-sm btn-primary mb-2" href="/admin/beads?new=1">＋ 新增零件</a>${Object.entries(PART_KINDS)
      .map(([k, label]) => {
        const rows = parts.filter((p) => p.kind === k);
        return `<details class="ds-group" ${rows.some((r) => r.id === id) || (!id && k === "bead") ? "open" : ""}><summary>${label}（${rows.length}）</summary><div class="ds-list">${rows
          .map(
            (p) => `<a class="ds-line ${p.id === id ? "on" : ""}" href="/admin/beads?id=${esc(p.id)}"><span class="ds-swatch" style="background:${esc(p.color ?? "#ddd")}"></span>
            <div class="flex-grow-1">${esc(p.name)}${p.glyph ? `「${esc(p.glyph)}」` : ""}<div class="small text-muted">${p.length_mm} mm・${money(p.price)}${p.stock !== null ? `・剩 ${p.stock}` : ""}</div></div>${p.active ? "" : badge("secondary", "停用")}</a>`,
          )
          .join("")}</div></details>`;
      })
      .join("")}`;
    const showForm = cur || c.req.query("new");
    const right = showForm
      ? `<form method="post" action="/admin/beads/${esc(cur?.id ?? "new")}" class="ds-panel vstack gap-2">
        <h2 class="h6">${cur ? `修改：${esc(cur.name)}` : "新增零件"}</h2>
        <div class="row g-2">
          <div class="col-md-6"><label class="form-label">種類</label><select class="form-select" name="kind">${Object.entries(PART_KINDS).map(([k, l]) => `<option value="${k}" ${kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <div class="col-md-6"><label class="form-label">名稱</label><input class="form-control" name="name" value="${esc(cur?.name ?? "")}" required maxlength="30"></div>
          <div class="col-md-4"><label class="form-label">沿線長度（mm）</label><input class="form-control" type="number" step="0.1" name="length_mm" value="${cur?.length_mm ?? 8}"><div class="form-text">圓珠＝直徑；繩子填 0</div></div>
          <div class="col-md-4"><label class="form-label">價格（元）</label><input class="form-control" type="number" name="price" value="${cur?.price ?? 0}" min="0"></div>
          <div class="col-md-4"><label class="form-label">庫存</label><input class="form-control" type="number" name="stock" value="${cur?.stock ?? ""}" min="0" placeholder="不限量"></div>
          <div class="col-md-4"><label class="form-label">顏色</label><input class="form-control form-control-color w-100" type="color" name="color" value="${esc(cur?.color ?? "#c9b79c")}"></div>
          <div class="col-md-4"><label class="form-label">字（字母珠才填）</label><input class="form-control" name="glyph" value="${esc(cur?.glyph ?? "")}" maxlength="2"></div>
          <div class="col-md-4"><label class="form-label">排序</label><input class="form-control" type="number" name="sort" value="${cur?.sort ?? 0}"></div>
          <div class="col-md-6"><label class="form-check"><input class="form-check-input" type="checkbox" name="printable" value="1" ${cur?.printable ? "checked" : ""}> 吊牌可以放買家的圖（要印刷）</label></div>
          <div class="col-md-6"><label class="form-check"><input class="form-check-input" type="checkbox" name="active" value="1" ${cur ? (cur.active ? "checked" : "") : "checked"}> 可以選</label></div>
        </div><div class="ds-savebar"><button class="btn btn-primary">儲存</button>${cur ? ` <button class="btn btn-outline-danger" name="op" value="off">停用</button>` : ""}</div></form>
        <form method="post" action="/admin/beads/letters" class="ds-panel mt-3 vstack gap-2"><h2 class="h6">一次建好字母珠</h2>
          <div class="row g-2"><div class="col-md-6"><input class="form-control" name="chars" value="ABCDEFGHIJKLMNOPQRSTUVWXYZ" maxlength="60"></div>
          <div class="col-md-3"><input class="form-control" type="number" step="0.1" name="length_mm" value="7" title="長度 mm"></div><div class="col-md-3"><input class="form-control" type="number" name="price" value="10" title="價格"></div></div>
          <button class="btn btn-outline-primary">建立（已經有的字會跳過）</button></form>`
      : `<div class="ds-empty">從左邊選一個零件，或新增。字母珠可以一次建一整套。</div>`;
    return adminPage(c, { title: "串珠零件", crumbs: [{ label: "串珠零件" }], flash: c.req.query("ok") ?? null, body: split(left, right) });
  });

  web.post("/admin/beads/letters", async (c) => {
    const form = await c.req.parseBody();
    const chars = Array.from(new Set(Array.from(str(form.chars, 60).toUpperCase()).filter((x) => x.trim())));
    const have = new Set((await app.db.query("SELECT upper(glyph) AS g FROM ds_bead_parts WHERE kind = 'letter'")).rows.map((r) => r.g));
    let n = 0;
    for (const ch of chars) {
      if (have.has(ch)) continue;
      await app.db.query("INSERT INTO ds_bead_parts (id, kind, name, length_mm, price, glyph, color, sort) VALUES ($1,'letter',$2,$3,$4,$5,'#f5f5f0',$6)", [newId(6), `字母 ${ch}`, Number(form.length_mm) || 7, int(form.price, 0, 100000), ch, n++]);
    }
    await app.audit.record({ actor, action: "建立字母珠", entity: { type: "part" }, summary: `新增 ${n} 顆` });
    return c.redirect(`/admin/beads?kind=letter&ok=${encodeURIComponent(`新增 ${n} 種字母珠`)}`, 303);
  });

  web.post("/admin/beads/:id", async (c) => {
    const id = c.req.param("id");
    const form = await c.req.parseBody();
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
    };
    const pid = id === "new" ? newId(6) : id;
    const before = id === "new" ? undefined : (await app.db.query("SELECT * FROM ds_bead_parts WHERE id = $1", [id])).rows[0];
    await app.db.query(
      `INSERT INTO ds_bead_parts (id, kind, name, length_mm, price, glyph, color, printable, stock, active, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id) DO UPDATE SET kind=EXCLUDED.kind, name=EXCLUDED.name, length_mm=EXCLUDED.length_mm, price=EXCLUDED.price, glyph=EXCLUDED.glyph, color=EXCLUDED.color, printable=EXCLUDED.printable, stock=EXCLUDED.stock, active=EXCLUDED.active, sort=EXCLUDED.sort`,
      [pid, v.kind, v.name, v.length_mm, v.price, v.glyph, v.color, v.printable, v.stock, v.active, v.sort],
    );
    await app.audit.record({ actor, action: id === "new" ? "新增串珠零件" : "修改串珠零件", entity: { type: "part", id: pid, label: v.name }, before, after: v });
    return c.redirect(`/admin/beads?id=${pid}&ok=${encodeURIComponent("已儲存")}`, 303);
  });

  // ───────── 貼圖 ─────────
  web.get("/admin/stickers", async (c) => {
    const all = await listStickers(app.db);
    const id = c.req.query("id");
    const cur = all.find((x) => x.id === id) ?? null;
    const cats = [...new Set(all.map((x) => x.category).filter(Boolean))];
    const groups = [...new Set(all.map((x) => x.category))];
    const left = `<a class="btn btn-sm btn-primary mb-2" href="/admin/stickers">＋ 上傳貼圖</a>${
      groups
        .map((g) => {
          const rows = all.filter((x) => x.category === g);
          return `<details class="ds-group" open><summary>${esc(g || "沒分類")}（${rows.length}）</summary><div class="ds-list">${rows
            .map((x) => `<a class="ds-line ${x.id === id ? "on" : ""}" href="/admin/stickers?id=${esc(x.id)}"><img class="ds-stk-thumb" src="/files/${esc(x.file_id)}" alt="" loading="lazy"><div class="flex-grow-1">${esc(x.name)}</div>${x.active ? "" : badge("secondary", "下架")}</a>`)
            .join("")}</div></details>`;
        })
        .join("") || `<div class="text-muted p-2">還沒有貼圖</div>`
    }`;
    const catList = `<datalist id="stk-cats">${cats.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`;
    const right = cur
      ? `<form method="post" action="/admin/stickers/${esc(cur.id)}" class="ds-panel vstack gap-2"><h2 class="h6">修改：${esc(cur.name)}</h2>
        <img class="ds-stk-thumb" style="width:160px;height:160px" src="/files/${esc(cur.file_id)}" alt="">
        <div class="row g-2"><div class="col-md-6"><label class="form-label">名稱</label><input class="form-control" name="name" value="${esc(cur.name)}" required maxlength="30"></div>
          <div class="col-md-4"><label class="form-label">分類</label><input class="form-control" name="category" value="${esc(cur.category)}" maxlength="20" list="stk-cats"></div>
          <div class="col-md-2"><label class="form-label">排序</label><input class="form-control" type="number" name="sort" value="${cur.sort}"></div>
          <div class="col-12"><label class="form-check"><input class="form-check-input" type="checkbox" name="active" value="1" ${cur.active ? "checked" : ""}> 買家可以選</label></div></div>${catList}
        <div class="ds-savebar"><button class="btn btn-primary" name="op" value="save">儲存</button> <button class="btn btn-outline-danger" name="op" value="delete" data-confirm="確定刪除「${esc(cur.name)}」？已經下單的設計不受影響。">刪除</button></div></form>`
      : `<form method="post" action="/admin/stickers/upload" enctype="multipart/form-data" class="ds-panel vstack gap-2"><h2 class="h6">上傳貼圖</h2>
        <p class="small text-muted mb-0">可以一次選好幾張。建議用透明底的 PNG（不用再去背）；名稱先用檔名，之後可以改。一次上傳合計約 4 MB 以內，檔案多就分幾次。</p>
        <div class="row g-2"><div class="col-md-8"><label class="form-label">圖片</label><input class="form-control" type="file" name="files" accept="image/png,image/webp,image/jpeg" multiple required></div>
          <div class="col-md-4"><label class="form-label">分類</label><input class="form-control" name="category" maxlength="20" list="stk-cats" placeholder="例如：動物"></div></div>${catList}
        <div><button class="btn btn-primary" data-busy="上傳中…">上傳</button></div></form>
        ${all.length ? "" : `<form method="post" action="/admin/stickers/sample" class="mt-3"><button class="btn btn-outline-primary">先放一批範例貼圖</button></form>`}`;
    return adminPage(c, { title: "貼圖", crumbs: [{ label: "貼圖" }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: split(left, right) });
  });

  web.post("/admin/stickers/sample", async (c) => {
    const n = await createSampleStickers(app);
    return c.redirect(`/admin/stickers?ok=${encodeURIComponent(n ? `已放入 ${n} 張範例貼圖` : "已經有貼圖了，沒有再放範例")}`, 303);
  });

  web.post("/admin/stickers/upload", async (c) => {
    const form = await c.req.parseBody({ all: true });
    const files = ([] as unknown[]).concat(form.files ?? []).filter((f) => f && typeof f !== "string" && (f as File).size);
    const category = str(form.category, 20);
    if (!files.length) return c.redirect(`/admin/stickers?e=${encodeURIComponent("請選圖片")}`, 303);
    let ok = 0;
    const failed: string[] = [];
    for (const f of files.slice(0, 30)) {
      const file = f as File;
      try {
        const fileId = await saveImage(app, file, "sticker");
        if (!fileId) continue;
        const name = str(String(file.name ?? "").replace(/\.[A-Za-z0-9]+$/, ""), 30) || "貼圖";
        const id = newId(6);
        await app.db.query("INSERT INTO ds_stickers (id, name, category, file_id) VALUES ($1,$2,$3,$4)", [id, name, category, fileId]);
        await app.audit.record({ actor, action: "上傳貼圖", entity: { type: "sticker", id, label: name }, after: { name, category } });
        ok++;
      } catch (e: any) {
        failed.push(`${file.name}：${e?.message ?? "處理失敗"}`);
      }
    }
    const q = failed.length ? `e=${encodeURIComponent(`上傳了 ${ok} 張；沒成功的：${failed.join("；")}`)}` : `ok=${encodeURIComponent(`已上傳 ${ok} 張貼圖`)}`;
    return c.redirect(`/admin/stickers?${q}`, 303);
  });

  web.post("/admin/stickers/:id", async (c) => {
    const id = c.req.param("id");
    const form = await c.req.parseBody();
    const before = (await app.db.query("SELECT name, category, active, sort FROM ds_stickers WHERE id = $1", [id])).rows[0];
    if (!before) return c.notFound();
    if (form.op === "delete") {
      // 只刪貼圖清單；圖檔留著，已經用到這張貼圖的設計和訂單照樣印得出來
      await app.db.query("DELETE FROM ds_stickers WHERE id = $1", [id]);
      await app.audit.record({ actor, action: "刪除貼圖", entity: { type: "sticker", id, label: before.name }, before });
      return c.redirect(`/admin/stickers?ok=${encodeURIComponent("已刪除")}`, 303);
    }
    const next = { name: str(form.name, 30) || before.name, category: str(form.category, 20), active: form.active === "1", sort: int(form.sort, -1000, 1000) };
    await app.db.query("UPDATE ds_stickers SET name=$2, category=$3, active=$4, sort=$5 WHERE id=$1", [id, next.name, next.category, next.active, next.sort]);
    await app.audit.record({ actor, action: "修改貼圖", entity: { type: "sticker", id, label: next.name }, before, after: next });
    return c.redirect(`/admin/stickers?id=${id}&ok=${encodeURIComponent("已儲存")}`, 303);
  });

  // ───────── 廠商 ─────────
  web.get("/admin/vendors", async (c) => {
    const vendors = (await app.db.query("SELECT v.*, (SELECT count(*)::int FROM ds_orders o WHERE o.vendor_id = v.id AND o.status IN ('paid','in_production')) AS open FROM ds_vendors v ORDER BY name")).rows;
    const id = c.req.query("id");
    const cur = vendors.find((v) => v.id === id) ?? null;
    const out = cur ? cleanOutput(cur.output) : DEFAULT_OUTPUT;
    const left = `<a class="btn btn-sm btn-primary mb-2" href="/admin/vendors?new=1">＋ 新增廠商</a><div class="ds-list">${
      vendors.map((v) => `<a class="ds-line ${v.id === id ? "on" : ""}" href="/admin/vendors?id=${esc(v.id)}"><div class="flex-grow-1">${esc(v.name)}<div class="small text-muted">待處理 ${v.open} 筆</div></div>${v.active ? "" : badge("secondary", "停用")}</a>`).join("") ||
      `<div class="text-muted p-2">還沒有廠商</div>`
    }</div>`;
    const fieldLabel = { position: "順序", name: "珠子名稱", color: "顏色", glyph: "字", charm: "吊牌印圖" } as const;
    const right =
      cur || c.req.query("new")
        ? `<form method="post" action="/admin/vendors/${esc(cur?.id ?? "new")}" class="ds-panel vstack gap-2"><h2 class="h6">${cur ? esc(cur.name) : "新增廠商"}</h2>
        <div class="row g-2">
          <div class="col-md-6"><label class="form-label">名稱</label><input class="form-control" name="name" value="${esc(cur?.name ?? "")}" required maxlength="40"></div>
          <div class="col-md-6"><label class="form-label">聯絡方式</label><input class="form-control" name="contact" value="${esc(cur?.contact ?? "")}" maxlength="100"></div>
          <div class="col-12"><label class="form-label">備註</label><textarea class="form-control" name="note" rows="2" maxlength="500">${esc(cur?.note ?? "")}</textarea></div>
        </div>
        <h3 class="h6 mt-2">檔案格式（問過廠商再改）</h3><div class="row g-2">
          <div class="col-md-3"><label class="form-label">格式</label><select class="form-select" name="format"><option value="png" ${out.format === "png" ? "selected" : ""}>PNG（透明底）</option><option value="pdf" ${out.format === "pdf" ? "selected" : ""}>PDF（實際尺寸）</option></select></div>
          <div class="col-md-3"><label class="form-label">解析度</label><select class="form-select" name="dpi">${[150, 200, 300, 600].map((d) => `<option ${out.dpi === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
          <div class="col-md-3"><label class="form-label">出血（mm）</label><input class="form-control" type="number" step="0.5" name="bleed" value="${out.bleedMm ?? ""}" placeholder="照產品"></div>
          <div class="col-md-3"><label class="form-label">色彩</label><select class="form-select" name="color"><option value="rgb">RGB</option><option value="cmyk_note" ${out.colorMode === "cmyk_note" ? "selected" : ""}>廠商自己轉 CMYK</option></select></div>
          <div class="col-12"><div class="small text-muted">串珠組裝單要哪些欄位</div><div class="kama-chips">${(Object.keys(fieldLabel) as (keyof typeof fieldLabel)[])
            .map((k) => `<label class="ds-chip"><input type="checkbox" name="fields" value="${k}" ${out.beadFields.includes(k) ? "checked" : ""}><span>${fieldLabel[k]}</span></label>`)
            .join("")}</div></div>
          <div class="col-12"><label class="form-check"><input class="form-check-input" type="checkbox" name="active" value="1" ${cur ? (cur.active ? "checked" : "") : "checked"}> 合作中</label></div>
        </div><div class="ds-savebar"><button class="btn btn-primary">儲存</button>${cur ? ` <a class="btn btn-outline-secondary" href="/vendor/${esc(cur.id)}">看這家的廠商後台</a>` : ""}</div></form>`
        : `<div class="ds-empty">從左邊選一家廠商，或新增。每家廠商可以設定自己要的檔案格式。</div>`;
    return adminPage(c, { title: "廠商", crumbs: [{ label: "廠商" }], flash: c.req.query("ok") ?? null, body: split(left, right) });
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

  // ───────── 設定 ─────────
  web.get("/admin/settings", async (c) => {
    const [rules, info] = await Promise.all([shippingRules(app.db), shopInfo(app.db)]);
    return adminPage(c, {
      title: "設定",
      crumbs: [{ label: "設定" }],
      flash: c.req.query("ok") ?? null,
      body: `<form method="post" action="/admin/settings" class="row g-3">
      <div class="col-lg-6"><div class="ds-panel h-100"><h2 class="h6">運費</h2>${SHIP_METHODS.map(
        (m) => `<div class="ds-row-form mb-2"><label class="form-check m-0"><input class="form-check-input" type="checkbox" name="en_${m}" value="1" ${rules.enabled[m] ? "checked" : ""}> ${SHIP_LABEL[m]}</label>
        <div class="input-group"><input class="form-control" type="number" min="0" name="fee_${m}" value="${rules.fees[m]}"><span class="input-group-text">元</span></div></div>`,
      ).join("")}
        <label class="form-label">滿多少免運（0＝不免運）</label><div class="input-group"><input class="form-control" type="number" min="0" name="free_over" value="${rules.freeOver}"><span class="input-group-text">元</span></div>
        <hr><h2 class="h6">付款期限</h2><div class="row g-2"><div class="col-6"><label class="form-label">超商代碼（小時）</label><input class="form-control" type="number" name="pay_cvs" value="${info.payHoursCvs}" min="1" max="168"></div>
        <div class="col-6"><label class="form-label">ATM（天）</label><input class="form-control" type="number" name="pay_atm" value="${info.payDaysAtm}" min="1" max="60"></div></div></div></div>
      <div class="col-lg-6"><div class="ds-panel h-100"><h2 class="h6">商店與條款</h2>
        <label class="form-label">客服 Email</label><input class="form-control mb-2" name="email" value="${esc(info.serviceEmail)}" maxlength="120">
        <label class="form-label">客服電話</label><input class="form-control mb-2" name="phone" value="${esc(info.servicePhone)}" maxlength="30">
        <label class="form-label">客製商品告知（下單前要勾）</label><textarea class="form-control mb-2" name="custom" rows="3" maxlength="600">${esc(info.customNotice)}</textarea>
        <label class="form-label">上傳內容聲明（下單前要勾）</label><textarea class="form-control" name="content" rows="3" maxlength="600">${esc(info.contentNotice)}</textarea>
        <div class="small text-muted mt-1">這兩段要請律師看過再正式開賣。</div></div></div>
      <div class="col-12"><div class="ds-panel"><h2 class="h6">外部服務狀態</h2><ul class="small mb-0">
        <li>綠界金流：${app.ecpay ? `已設定（${app.ecpay.stage ? "測試環境" : "正式環境"}）` : "還沒設定 → 付款改由後台確認。要接時在 Vercel 設 <code>ECPAY_MERCHANT_ID</code>、<code>ECPAY_HASH_KEY</code>、<code>ECPAY_HASH_IV</code>（<code>ECPAY_STAGE=false</code> 才是正式環境）"}</li>
        <li>綠界電子地圖（選門市）：${app.ecpay ? "已啟用" : "還沒啟用 → 買家自己填門市"}</li>
        <li>圖片儲存：${app.env.BLOB_READ_WRITE_TOKEN ? "Vercel Blob" : "資料庫（測試用）"}</li>
        <li>電子發票：第一版只預留欄位，上線前問會計師</li></ul></div></div>
      <div class="col-12"><button class="btn btn-primary">儲存設定</button></div></form>`,
    });
  });

  web.post("/admin/settings", async (c) => {
    const form = await c.req.parseBody();
    const before = { shipping: await shippingRules(app.db), shop: await shopInfo(app.db) };
    const rules: ShippingRules = {
      fees: Object.fromEntries(SHIP_METHODS.map((m) => [m, int(form[`fee_${m}`], 0, 10000, DEFAULT_SHIPPING.fees[m])])) as ShippingRules["fees"],
      enabled: Object.fromEntries(SHIP_METHODS.map((m) => [m, form[`en_${m}`] === "1"])) as ShippingRules["enabled"],
      freeOver: int(form.free_over, 0, 1_000_000),
    };
    if (!Object.values(rules.enabled).some(Boolean)) rules.enabled.cvs_711 = true;
    const info: ShopInfo = {
      ...DEFAULT_SHOP,
      serviceEmail: str(form.email, 120),
      servicePhone: str(form.phone, 30),
      customNotice: str(form.custom, 600) || DEFAULT_SHOP.customNotice,
      contentNotice: str(form.content, 600) || DEFAULT_SHOP.contentNotice,
      payHoursCvs: int(form.pay_cvs, 1, 168, 72),
      payDaysAtm: int(form.pay_atm, 1, 60, 3),
    };
    await setSetting(app.db, "shipping", rules);
    await setSetting(app.db, "shop", info);
    await app.audit.record({ actor, action: "修改設定", entity: { type: "setting", id: "shop", label: "運費與商店" }, before, after: { shipping: rules, shop: info } });
    return c.redirect(`/admin/settings?ok=${encodeURIComponent("已儲存")}`, 303);
  });

  mountAudit(web, { audit: app.audit, path: "/admin/audit", page: (c, title, body) => adminPage(c, { title, crumbs: [{ label: "操作紀錄" }], body }) });
}

/** 取消訂單時把扣掉的庫存加回去 */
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

/** 範例資料：帆布袋、串珠手鍊、一批零件（都先下架） */
export async function createSamples(app: App) {
  const tote = newId(8);
  const beads = newId(8);
  await app.db.query("INSERT INTO ds_products (id, slug, name, mode, summary, description, base_price, config, sort) VALUES ($1,'canvas-tote','客製帆布袋','print',$2,$3,390,$4,1)", [
    tote,
    "正背面都能印，放上你的照片或插畫",
    "厚磅棉質帆布袋，約 38 × 42 公分。可印範圍約 24 × 26 公分，正面、背面可以各自設計。",
    JSON.stringify(DEFAULT_TOTE_CONFIG),
  ]);
  for (const [i, n] of ["米白", "黑色"].entries()) await app.db.query("INSERT INTO ds_variants (id, product_id, name, price_delta, sort) VALUES ($1,$2,$3,$4,$5)", [newId(6), tote, n, i ? 30 : 0, i]);
  await app.db.query("INSERT INTO ds_products (id, slug, name, mode, summary, description, base_price, config, sort) VALUES ($1,'bead-bracelet','串珠手鍊','beads',$2,$3,150,$4,2)", [
    beads,
    "自己挑珠子、排順序，加上名字字母",
    "選手圍、一顆一顆排珠子，可以加字母珠拼名字，也能把照片印在吊牌上。",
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
  await app.audit.record({ actor, action: "建立範例資料", entity: { type: "product" }, summary: "帆布袋、串珠手鍊、零件、貼圖" });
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
