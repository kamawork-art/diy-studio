import type { Hono, Context } from "hono";
import type { App } from "./app.js";
import { badge, esc, fmtTime, L, pageHead, split } from "./web.js";
import { passwordActor } from "./vendor/kama-audit/index.js";
import { SHIP_LABEL, STATUS_LABEL, STATUS_TONE, VENDOR_MOVES, type OrderStatus, type ShipMethod } from "../shared/shop-core/src/index.js";
import { assemblyFor, generatePrintFiles } from "./fulfil.js";
import { addonLine } from "./blocks.js";
import { itemPic, itemFonts, restock, sheetName } from "./routes-admin.js";

/**
 * 廠商後台：廠商只看得到分給自己的訂單，收件資料只顯示出貨需要的（姓名、手機、門市或地址）。
 * 測試期間還沒接登入，用管理密碼進來再選廠商；之後換成廠商自己的 LINE／Google 登入。
 */
function vendorPage(c: Context, vendor: { id: string; name: string } | null, o: { title: string; body: string; flash?: string | null; error?: string | null; crumbs?: { label: string; href?: string }[] }) {
  return L.render(c, {
    area: "admin",
    path: vendor && c.req.query("done") === "1" ? `/vendor/${vendor.id}?done=1` : c.req.path,
    title: o.title,
    tabs: vendor ? [{ href: `/vendor/${vendor.id}`, label: "待處理訂單", icon: "i:file", match: "exact" }, { href: `/vendor/${vendor.id}?done=1`, label: "已出貨", icon: "i:box" }] : [],
    user: { name: vendor?.name ?? "廠商", role: "廠商（測試）" },
    switch: { tab: null, menu: { title: "🔒 管理員", links: [{ href: "/admin", label: "返回系統管理" }, { href: "/vendor", label: "切換廠商" }] }, footer: null },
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
      body: `${pageHead("廠商後台", { sub: "測試期間以管理密碼登入後選擇廠商；正式啟用後，各廠商以自己的帳號登入，僅能檢視自己的訂單。" })}
      <div class="ds-list">${vs.map((v) => `<a class="ds-line" href="/vendor/${esc(v.id)}"><div class="flex-grow-1 ds-line-t">${esc(v.name)}</div><span>待處理 ${v.open} 筆</span></a>`).join("") || `<div class="ds-empty">尚無合作中的廠商。<a href="/admin/vendors">新增廠商</a></div>`}</div>`,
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
          (o) => `<a class="ds-line ${o.id === id ? "on" : ""}" href="/vendor/${esc(v.id)}?${done ? "done=1&" : ""}id=${esc(o.id)}"${o.id === id ? ' aria-current="true"' : ""}><div class="flex-grow-1"><div class="ds-line-t">${esc(o.order_no)}</div><div class="small text-muted">付款時間 ${fmtTime(o.paid_at ?? o.created_at)}</div></div>${badge(STATUS_TONE[o.status as OrderStatus], STATUS_LABEL[o.status as OrderStatus])}</a>`,
        )
        .join("") || `<div class="ds-empty">${done ? "尚無已出貨的訂單。" : "目前沒有待處理的訂單。"}</div>`
    }</div>`;
    let right = `<div class="ds-empty">請由左側選擇訂單。</div>`;
    const o = id ? await vendorOrder(v.id, id) : null;
    if (o) {
      const items = (await app.db.query("SELECT * FROM ds_order_items WHERE order_id = $1", [o.id])).rows;
      const store = o.ship_store;
      const moves = VENDOR_MOVES.filter(([from]) => from === o.status);
      right = `<div class="ds-panel"><div class="ds-panel-head"><h2 class="fs-6 fw-bold mb-0">訂單 ${esc(o.order_no)}</h2>${badge(STATUS_TONE[o.status as OrderStatus], STATUS_LABEL[o.status as OrderStatus])}</div>
        <div><div class="small text-muted">出貨資料</div>${esc(o.buyer_name)}・${esc(o.buyer_phone)}<br>${SHIP_LABEL[o.ship_method as ShipMethod]}：${store ? `${esc(store.name)}（店號 ${esc(store.id)}）` : esc(o.ship_address ?? "")}</div></div>
        <div class="ds-panel mt-3"><h3 class="fs-6 fw-bold mb-3">製作項目</h3>${itemFonts(items)}${items
          .map((i) => {
            const files = (i.print_spec?.files ?? []) as { label: string; id: string }[];
            return `<div class="ds-line align-items-start">${itemPic(o.id, i)}<div class="flex-grow-1">
            <div class="ds-line-t">${esc(i.product_snapshot.name)} × ${i.qty}</div><div class="small text-muted">${esc(i.variant_name ?? "")}</div>${addonLine(i.product_snapshot.mode, i.product_snapshot.config, i.design_snapshot)}
            <div class="d-flex flex-wrap gap-2 mt-2">${files.map((f) => `<a class="btn btn-sm btn-outline-primary" href="/files/${esc(f.id)}?download=${esc(o.order_no)}">下載 ${esc(f.label)}</a>`).join("")}
            <form method="post" action="/vendor/${esc(v.id)}/orders/${esc(o.id)}/items/${esc(i.id)}/print"><button class="btn btn-sm btn-outline-secondary" data-busy="產生中…">${files.length ? "重新產生印刷檔" : "產生印刷檔"}</button></form>
            ${i.product_snapshot.mode !== "print" ? `<a class="btn btn-sm btn-outline-secondary" href="/vendor/${esc(v.id)}/orders/${esc(o.id)}/items/${esc(i.id)}/assembly" target="_blank" rel="noopener noreferrer">檢視${sheetName(i)}</a><a class="btn btn-sm btn-outline-secondary" href="/vendor/${esc(v.id)}/orders/${esc(o.id)}/items/${esc(i.id)}/assembly?format=csv">下載組裝單 CSV</a>` : ""}
            </div></div></div>`;
          })
          .join("")}</div>
        ${
          moves.length
            ? `<form method="post" action="/vendor/${esc(v.id)}/orders/${esc(o.id)}/status" class="ds-panel mt-3"><h3 class="fs-6 fw-bold mb-3">回報進度</h3>
          ${moves[0]![1] === "shipped" ? `<div class="row g-3 mb-3"><div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="vd-trk">物流單號</label><input class="form-control" id="vd-trk" name="tracking_no" required maxlength="40"></div></div>` : ""}
          <input type="hidden" name="to" value="${moves[0]![1]}">
          <div><button class="btn btn-primary" data-busy="送出中…" data-ask="${moves[0]![1] === "in_production" ? "確定要將此訂單回報為「製作中」嗎？買家將於訂單頁看到此狀態。" : "確定要將此訂單回報為「已出貨」嗎？買家將於訂單頁看到物流單號。"}" data-ask-ok="${moves[0]![1] === "in_production" ? "回報製作中" : "回報已出貨"}">${moves[0]![1] === "in_production" ? "回報開始製作" : "回報已出貨"}</button></div>
          <div class="form-text">回報後如需更正，請聯絡店家由後台調整。</div></form>`
            : ""
        }`;
    }
    return vendorPage(c, v, { title: `${v.name}｜廠商後台`, crumbs: [{ label: v.name }], flash: c.req.query("ok") ?? null, error: c.req.query("e") ?? null, body: `${pageHead(done ? "已出貨" : "待處理訂單", { sub: `${v.name}，共 ${list.rows.length} 筆。` })}${split(left, right, o ? { open: { title: o.order_no, close: `/vendor/${v.id}${done ? "?done=1" : ""}` } } : { idle: true })}` });
  });

  web.post("/vendor/:vid/orders/:oid/items/:item/print", async (c) => {
    const { vid, oid, item } = c.req.param();
    const o = await vendorOrder(vid, oid);
    const it = o ? (await app.db.query("SELECT * FROM ds_order_items WHERE id = $1 AND order_id = $2", [item, oid])).rows[0] : null;
    if (!o || !it) return c.notFound();
    const r = await generatePrintFiles(app, o, it);
    const v = await getVendor(vid);
    await app.audit.record({ actor: passwordActor(), action: `廠商後台產生印刷檔（${v?.name ?? ""}）`, entity: { type: "order", id: oid, label: o.order_no } });
    return c.redirect(`/vendor/${vid}?id=${oid}&ok=${encodeURIComponent(`已產生 ${r.files.length} 個印刷檔`)}`, 303);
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
    if (!move) return c.redirect(`/vendor/${vid}?id=${oid}&e=${encodeURIComponent("此訂單的狀態已變更，請重新整理。")}`, 303);
    const tracking = String(form.tracking_no ?? "").trim().slice(0, 40);
    if (to === "shipped" && !tracking) return c.redirect(`/vendor/${vid}?id=${oid}&e=${encodeURIComponent("請填寫物流單號。")}`, 303);
    const u = await app.db.query(`UPDATE ds_orders SET status = $3, ${to === "shipped" ? "tracking_no = $4," : ""} updated_at = now() WHERE id = $1 AND status = $2`, to === "shipped" ? [oid, o.status, to, tracking] : [oid, o.status, to]);
    if (!u.rowCount) return c.redirect(`/vendor/${vid}?id=${oid}&e=${encodeURIComponent("此訂單的狀態已變更，請重新整理。")}`, 303);
    const v = await getVendor(vid);
    await app.db.query("INSERT INTO ds_order_events (order_id, actor, from_status, to_status, message) VALUES ($1,$2,$3,$4,$5)", [oid, `廠商 ${v?.name ?? ""}`, o.status, to, tracking ? `物流單號 ${tracking}` : ""]);
    await app.audit.record({ actor: passwordActor(), action: `廠商回報進度（${v?.name ?? ""}）`, entity: { type: "order", id: oid, label: o.order_no }, before: { status: STATUS_LABEL[o.status as OrderStatus] }, after: { status: STATUS_LABEL[to] } });
    return c.redirect(`/vendor/${vid}?id=${oid}&ok=${encodeURIComponent(`已回報為「${STATUS_LABEL[to]}」`)}`, 303);
  });

  // 排程：付款期限過了自動取消並加回庫存（Vercel Cron 帶 CRON_SECRET）
  web.get("/cron/expire", async (c) => {
    const secret = app.env.CRON_SECRET;
    if (!secret || c.req.header("authorization") !== `Bearer ${secret}`) return c.text("forbidden", 403);
    const r = await app.db.query("UPDATE ds_orders SET status = 'payment_expired', updated_at = now() WHERE status = 'pending_payment' AND pay_deadline < now() RETURNING id");
    for (const row of r.rows) {
      await restock(app, row.id);
      await app.db.query("INSERT INTO ds_order_events (order_id, actor, from_status, to_status, message) VALUES ($1,'系統','pending_payment','payment_expired','付款期限已過，系統自動取消')", [row.id]);
    }
    // 清理一天一次（台灣凌晨 3 點那次）；失敗不影響訂單逾期處理
    if (new Date().getUTCHours() === 19) await app.storage.cleanup().then((x) => console.log(JSON.stringify({ msg: "清理草稿", ...x })), (e) => console.error(JSON.stringify({ level: "error", msg: "清理草稿失敗", err: String(e?.message ?? e).slice(0, 200) })));
    return c.json({ expired: r.rows.length });
  });
}
