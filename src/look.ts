/** 後台「外觀」頁（共用模組 appearance）：只影響前台；系統管理、廠商後台、管理密碼登入頁一律基準外觀（規範第十節第 49 點） */
import { randomBytes } from "node:crypto";
import type { Context, Hono } from "hono";
import type { Db } from "./db.js";
import { adminPage, pageHead, SETTINGS_TABS, VERSION } from "./web.js";
import { subTabsHtml } from "./vendor/kama-layout/index.js";
import { passwordActor, type Audit } from "./vendor/kama-audit/index.js";
import { appearancePage, createAppearanceStore, createAppearanceWeb, handleAppearanceForm, type AppearancePageOptions, type AppearanceStore } from "./vendor/kama-appearance/index.js";

const PATH = "/admin/look";
const isAdmin = (c: Context) => Boolean(c.get("admin" as never));

export const lookStore = (db: Db, audit: Audit): AppearanceStore =>
  createAppearanceStore({
    query: (sql, p) => db.query(sql, p) as never,
    prefix: "ds_",
    onChange: async (_who, action, target, before, after) => {
      await audit.record({ actor: passwordActor(), action, entity: { type: "appearance", id: "site", label: target }, before: before === null ? undefined : { 外觀: before }, after: after === null ? undefined : { 外觀: after } });
    },
  });

export const createLookWeb = (store: AppearanceStore) =>
  createAppearanceWeb({ store, canPreview: isAdmin, safePath: PATH, kitCss: ["/vendor/bootstrap/5.3.8/bootstrap.min.css", "/kama-theme.css", `/diy-studio.css?v=${VERSION}`] });
export type LookWeb = ReturnType<typeof createLookWeb>;

/** 掛在 mountAdmin 之後：/admin/* 沒登入時已由那裡擋下 */
export function mountLook(web: Hono<any>, store: AppearanceStore) {
  async function show(c: Context, o: Partial<AppearancePageOptions> = {}, status: 200 | 400 = 200) {
    if (!isAdmin(c)) return c.redirect("/admin/login", 303);
    const [current, templates, deletedPresets, hiddenTemplates] = await Promise.all([store.current(), store.templates(), store.deletedPresets(), store.hiddenTemplates()]);
    const from = templates.find((t) => t.id === c.req.query("edit"));
    const pv = c.req.query("pv") === "1";
    const html = appearancePage({
      current,
      templates,
      deletedPresets,
      hiddenTemplates,
      csrf: { field: "_csrf", value: "1" }, // 防偽由 app.ts 的同站檢查負責
      action: PATH,
      previewUrl: "/",
      previewUrls: [{ label: "商品", url: "/", icon: "grid" }, { label: "購物車", url: "/cart", icon: "list" }, { label: "訂單查詢", url: "/orders/lookup", icon: "page" }],
      canEdit: true,
      canCss: true,
      cssPreview: pv,
      cssText: pv ? await store.draftCss() : undefined,
      done: c.req.query("ok") ?? null,
      ...(from?.tokens ? { draft: from.tokens } : {}),
      ...(from && !from.builtin && c.req.query("same") === "1" ? { editing: { id: from.id, name: from.name } } : {}),
      ...o,
    });
    // 模組頁面自帶一段腳本：只讓這一段執行，不開放整頁行內腳本
    const nonce = randomBytes(16).toString("base64");
    c.header("Content-Security-Policy", (c.res.headers.get("Content-Security-Policy") ?? "default-src 'self'").replace("script-src 'self'", `script-src 'self' 'nonce-${nonce}'`));
    c.header("Cache-Control", "no-store");
    return adminPage(
      c,
      {
        title: "設定：外觀",
        path: "/admin/settings",
        crumbs: [{ label: "設定", href: "/admin/settings" }, { label: "外觀" }],
        body: `${pageHead("設定")}${subTabsHtml(SETTINGS_TABS, PATH, { label: "設定", active: PATH })}${html.replace(/<script>/g, `<script nonce="${nonce}">`)}`,
      },
      status,
    );
  }

  web.get(PATH, (c) => show(c));
  web.post(PATH, async (c) => {
    if (!isAdmin(c)) return c.redirect("/admin/login", 303);
    const form = await c.req.parseBody();
    const op = String(c.req.query("op") || form.op || "");
    const r = await handleAppearanceForm(store, form, { id: null, name: "管理員" }, op, { canCss: true });
    if (r.ok) return c.redirect(r.preview ? `${PATH}?pv=1#apr-css` : `${PATH}?ok=${encodeURIComponent(r.done)}${op.startsWith("css_") ? "#apr-css" : ""}`, 303);
    return op.startsWith("css_") ? show(c, { cssErrors: r.errors, cssText: r.css, tab: "css" }, 400) : show(c, { errors: r.errors, draft: r.draft, lookDraft: r.look }, 400);
  });
}
