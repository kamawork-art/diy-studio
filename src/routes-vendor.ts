import type { Hono, Context } from "hono";
import type { App } from "./app.js";
import { badge, esc, fmtTime, L } from "./web.js";
import { passwordActor } from "./vendor/kama-audit/index.js";
import { SHIP_LABEL, STATUS_LABEL, STATUS_TONE, VENDOR_MOVES, type OrderStatus, type ShipMethod } from "../shared/shop-core/src/index.js";
import { assemblyFor, generatePrintFiles } from "./fulfil.js";
import { restock } from "./routes-admin.js";

/**
 * 廠商後台：廠商只看得到分給自己的訂單，收件資料只顯示出貨需要的（姓名、手機、門市或地址）。
 * 測試期間還沒接登入，用管理密碼進來再選廠商；之後換成廠商自己的 LINE／Google 登入。
 */
function vendorPage(c: Context, vendor: { id: string; name: string } | null, o: { title: string; body: string; flash?: string | null; error?: string | null; crumbs?: { label: string; href?: string }[] }) {
  return L.render(c, {
    area: "admin",
    path: c.req.path,
    title: o.title,
    tabs: vendor ? [{ href: `/vendor/${vendor.id}`, label: "待處理訂單", icon: "📦", match: "exact" }, { href: `/vendor/${vendor.id}?done=1`, label: "已出貨", icon: "🚚" }] : [],
    user: { name: vendor?.name ?? "廠商", role: "廠商（測試）" },
    switch: { tab: null, menu: { title: "🔒 管理員", links: [{ href: "/admin", label: "回系統管理" }, { href: "/vendor", label: "換一家廠商" }] }, footer: null },
    logout: { action: "/admin/logout", field: "_csrf", value: "1" },
    crumbs: [{ label: "廠商後台", href: "/vendor" }, ...(o.crumbs ?? [])],
    crumbRoot: "home",
    flash: o.flash ?? null,
    error: o.error ?? null,
    body: o.body,
  });
}

export function mountVendor(web: Hono<any>, app: App) {
  web.use("/vendor/*", async (c, next) => {
    if (!c.get("admin" as never)) return c.redirect("/admin/login", 303);
    await next();
  });
  web.get("/vendor", async (c) => {
    if (!c.get("admin" as never)) return c.redirect("/admin/login", 303);
    const vs = (await app.db.query("SELECT v.id, v.name, (SELECT count(*)::int FROM ds_orders o WHERE o.vendor_id = v.id AND o.status IN ('paid','in_production')) AS open FROM ds_vendors v WHERE v.active ORDER BY name")).rows;
    return vendorPage(c, null, {
      title: "廠商後台",
      body: `<div class="alert alert-info small">測試期間：用管理密碼進來，選一家廠商看它的畫面。之後接登入後，每家廠商用自己的帳號登入，只看得到自己的訂單。</div>
      <div class="ds-list">${vs.map((v) => `<a class="ds-line" href="/vendor/${esc(v.id)}"><div class="flex-grow-1">${esc(v.name)}</div><span>待處理 ${v.open} 筆</span></a>`).join("") || `<div class="ds-empty">還沒有合作中的廠商。<a href="/admin/vendors">新增廠商</a></div>`}</div>`,
    });
  });

  async function getVendor(id: string) {
    return ((await app.db.query("SELECT id, name, active FROM ds_vendors WHERE id = $1", [id])).rows[0] ?? null) as { id: string; name: string; active: boolean } | null;
  }
  async function vendorOrder(vid: string, oid: string) {
    return (await app.db.query("SELECT * FROM ds_orders WHERE id = $1 AND vendor_id = $2 AND status IN ('paid','in_production','shipped','arrived','completed','shipping_issue')", [oid, vid])).rows[0] ?? null;
  }

  web.get("/vendor/:vid", async (c) => {
    const v = await getVendor(c.req.param("vid"));
    if (!v) return c.notFound();
    const done = c.req.query("done") === "1";
    const id = c.req.query("id");
    const list = await app.db.query(
      `SELECT id, order_no, status, created_at, paid_at FROM ds_orders WHERE vendor_id = $1 AND status = ANY($2) ORDER BY ${done ? "updated_at DESC" : "paid_at NULLS LAST, created_at"} LIMIT 200`,
      [v.id, done ? ["shipped", "arrived", "completed", "shipping_issue"] : ["paid", "in_production"]],
    );
    const left = `<div class="ds-list">${
      list.rows
        .map(
          (o) => `<a class="ds-line ${o.id === id ? "on" : ""}" href="/vendor/${esc(v.id)}?${done ? "done=1&" : ""}id=${esc(o.id)}"><div class="flex-grow-1"><div class="fw-semibold">${esc(o.order_no)}</div><div class="small text-muted">付款 ${fmtTime(o.paid_at ?? o.created_at)}</div></div>${badge(STATUS_TONE[o.status as OrderStatus], STATUS_LABEL[o.status as OrderStatus])}</a>`,
        )
        .join("") || `<div class="text-muted p-2">${done ? "還沒有出貨的訂單" : "目前沒有待處理的訂單"}</div>`
    }</div>`;
    let right = `<div class="ds-empty">從左邊選一筆訂單。</div>`;
    const o = id ? await vendorOrder(v.id, id) : null;
    if (o) {
      const items = (await app.db.query("SELECT * FROM ds_order_items WHERE order_id = $1", [o.id])).rows;
      const store = o.ship_store;
      const moves = VENDOR_MOVES.filter(([from]) => from === o.status);
      right = `<div class="ds-panel"><div class="d-flex justify-content-between"><h2 class="h5">${esc(o.order_no)}</h2>${badge(STATUS_TONE[o.status as OrderStatus], STATUS_LABEL[o.status as OrderStatus])}</div>
        <div class="small"><div class="text-muted">出貨資料</div>${esc(o.buyer_name)}・${esc(o.buyer_phone)}<br>${SHIP_LABEL[o.ship_method as ShipMethod]}：${store ? `${esc(store.name)}（店號 ${esc(store.id)}）` : esc(o.ship_address ?? "")}</div></div>
        <div class="ds-panel mt-3"><h3 class="h6">要做的東西</h3>${items
          .map((i) => {
            const files = (i.print_spec?.files ?? []) as { label: string; id: string }[];
            return `<div class="ds-line align-items-start"><img class="ds-line-img" src="/admin/orders/${esc(o.id)}/items/${esc(i.id)}/preview.png" alt=""><div class="flex-grow-1">
            <div class="fw-semibold">${esc(i.product_snapshot.name)} × ${i.qty}</div><div class="small text-muted">${esc(i.variant_name ?? "")}</div>
            <div class="d-flex flex-wrap gap-2 mt-2">${files.map((f) => `<a class="btn btn-sm btn-outline-primary" href="/files/${esc(f.id)}?download=${esc(o.order_no)}">下載 ${esc(f.label)}</a>`).join("")}
            <form method="post" action="/vendor/${esc(v.id)}/orders/${esc(o.id)}/items/${esc(i.id)}/print"><button class="btn btn-sm btn-outline-secondary" data-busy="產生中…">${files.length ? "重新產生印刷檔" : "產生印刷檔"}</button></form>
            ${i.product_snapshot.mode === "beads" ? `<a class="btn btn-sm btn-outline-secondary" href="/vendor/${esc(v.id)}/orders/${esc(o.id)}/items/${esc(i.id)}/assembly" target="_blank" rel="noopener noreferrer">組裝單</a><a class="btn btn-sm btn-outline-secondary" href="/vendor/${esc(v.id)}/orders/${esc(o.id)}/items/${esc(i.id)}/assembly?format=csv">CSV</a>` : ""}
            </div></div></div>`;
          })
          .join("")}</div>
        ${
          moves.length
            ? `<form method="post" action="/vendor/${esc(v.id)}/orders/${esc(o.id)}/status" class="ds-panel mt-3 vstack gap-2"><h3 class="h6">回報進度</h3>
          ${moves[0]![1] === "shipped" ? `<input class="form-control" name="tracking_no" required maxlength="40" placeholder="物流單號（必填）">` : ""}
          <input type="hidden" name="to" value="${moves[0]![1]}">
          <button class="btn btn-primary" data-busy="送出中…">${moves[0]![1] === "in_production" ? "開始製作" : "已出貨"}</button>
          <div class="small text-muted">做錯或有問題請聯絡店家，店家可以在後台調整。</div></form>`
            : ""
        }`;
    }
    return vendorPage(c, v, { title: `${v.name}｜廠商後台`, crumbs: [{ label: v.name }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: `<div class="ds-split"><aside class="ds-split-list">${left}</aside><section class="ds-split-main">${right}</section></div>` });
  });

  web.post("/vendor/:vid/orders/:oid/items/:item/print", async (c) => {
    const { vid, oid, item } = c.req.param();
    const o = await vendorOrder(vid, oid);
    const it = o ? (await app.db.query("SELECT * FROM ds_order_items WHERE id = $1 AND order_id = $2", [item, oid])).rows[0] : null;
    if (!o || !it) return c.notFound();
    const r = await generatePrintFiles(app, o, it);
    const v = await getVendor(vid);
    await app.audit.record({ actor: passwordActor(), action: `廠商後台產生印刷檔（${v?.name ?? ""}）`, entity: { type: "order", id: oid, label: o.order_no } });
    return c.redirect(`/vendor/${vid}?id=${oid}&ok=${encodeURIComponent(`已產生 ${r.files.length} 個檔`)}`, 303);
  });

  web.get("/vendor/:vid/orders/:oid/items/:item/assembly", async (c) => {
    const { vid, oid, item } = c.req.param();
    const o = await vendorOrder(vid, oid);
    const it = o ? (await app.db.query("SELECT * FROM ds_order_items WHERE id = $1 AND order_id = $2", [item, oid])).rows[0] : null;
    if (!o || !it) return c.notFound();
    const fmt = c.req.query("format") === "csv" ? "csv" : "html";
    const out = await assemblyFor(app, o, it, fmt);
    const v = await getVendor(vid);
    await app.audit.record({ actor: passwordActor(), action: `廠商後台下載組裝單（${v?.name ?? ""}）`, entity: { type: "order", id: oid, label: o.order_no } });
    return c.body(out.body, 200, { "content-type": out.type, ...(fmt === "csv" ? { "content-disposition": `attachment; filename="assembly-${o.order_no}.csv"` } : {}) });
  });

  web.post("/vendor/:vid/orders/:oid/status", async (c) => {
    const { vid, oid } = c.req.param();
    const o = await vendorOrder(vid, oid);
    if (!o) return c.notFound();
    const form = await c.req.parseBody();
    const to = String(form.to) as OrderStatus;
    const move = VENDOR_MOVES.find(([f, t]) => f === o.status && t === to);
    if (!move) return c.redirect(`/vendor/${vid}?id=${oid}&e=${encodeURIComponent("這筆訂單的狀態剛變了，請重新整理")}`, 303);
    const tracking = String(form.tracking_no ?? "").trim().slice(0, 40);
    if (to === "shipped" && !tracking) return c.redirect(`/vendor/${vid}?id=${oid}&e=${encodeURIComponent("請填物流單號")}`, 303);
    const u = await app.db.query(`UPDATE ds_orders SET status = $3, ${to === "shipped" ? "tracking_no = $4," : ""} updated_at = now() WHERE id = $1 AND status = $2`, to === "shipped" ? [oid, o.status, to, tracking] : [oid, o.status, to]);
    if (!u.rowCount) return c.redirect(`/vendor/${vid}?id=${oid}&e=${encodeURIComponent("這筆訂單的狀態剛變了，請重新整理")}`, 303);
    const v = await getVendor(vid);
    await app.db.query("INSERT INTO ds_order_events (order_id, actor, from_status, to_status, message) VALUES ($1,$2,$3,$4,$5)", [oid, `廠商 ${v?.name ?? ""}`, o.status, to, tracking ? `物流單號 ${tracking}` : ""]);
    await app.audit.record({ actor: passwordActor(), action: `廠商回報進度（${v?.name ?? ""}）`, entity: { type: "order", id: oid, label: o.order_no }, before: { status: STATUS_LABEL[o.status as OrderStatus] }, after: { status: STATUS_LABEL[to] } });
    return c.redirect(`/vendor/${vid}?id=${oid}&ok=${encodeURIComponent(`已改成「${STATUS_LABEL[to]}」`)}`, 303);
  });

  // 排程：付款期限過了自動取消並加回庫存（Vercel Cron 帶 CRON_SECRET）
  web.get("/cron/expire", async (c) => {
    const secret = app.env.CRON_SECRET;
    if (!secret || c.req.header("authorization") !== `Bearer ${secret}`) return c.text("forbidden", 403);
    const r = await app.db.query("UPDATE ds_orders SET status = 'payment_expired', updated_at = now() WHERE status = 'pending_payment' AND pay_deadline < now() RETURNING id");
    for (const row of r.rows) {
      await restock(app, row.id);
      await app.db.query("INSERT INTO ds_order_events (order_id, actor, from_status, to_status, message) VALUES ($1,'系統','pending_payment','payment_expired','付款期限已過，自動取消')", [row.id]);
    }
    return c.json({ expired: r.rows.length });
  });
}
