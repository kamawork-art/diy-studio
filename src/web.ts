import { createHmac } from "node:crypto";
import type { Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { createLayout, type NavLink, type PageOptions } from "./vendor/kama-layout/index.js";
import { escapeHtml, newId, sameOrigin, timingSafeEqual } from "./vendor/kama-core/index.js";

export const esc = escapeHtml;
export const VERSION = "0.2.0";

export const L = createLayout({
  name: "DIY 工作室",
  unit: "客製小物",
  logo: "✂️",
  home: "/",
  adminHome: "/admin",
  homeSection: "購物頁面",
  // 測試期間不串會員登入（使用者 12-20 決定）：頂列不放登入按鈕
  loginHref: "#no-login",
  assets: { bootstrap: "/vendor/bootstrap/5.3.8/bootstrap.min.css", theme: "/kama-theme.css", css: [`/diy-studio.css?v=${VERSION}`], js: ["/kama-layout.js?v=1.6.0", `/site.js?v=${VERSION}`] },
  footLinks: [{ href: "/terms", label: "購物須知" }, { href: "/privacy", label: "隱私權政策" }],
});

export const SHOP_TABS: NavLink[] = [
  { href: "/", label: "商品", icon: "🛍️" },
  { href: "/cart", label: "購物車", icon: "🛒" },
  { href: "/orders/lookup", label: "查訂單", icon: "🔎" },
];

export const ADMIN_TABS: NavLink[] = [
  { href: "/admin", label: "總覽", icon: "📊" },
  { href: "/admin/orders", label: "訂單", icon: "📦" },
  { href: "/admin/products", label: "產品", icon: "👜" },
  { href: "/admin/beads", label: "串珠零件", icon: "📿" },
  { href: "/admin/stickers", label: "貼圖", icon: "🌟" },
  { href: "/admin/vendors", label: "廠商", icon: "🏭" },
  { href: "/admin/settings", label: "設定", icon: "⚙️" },
];

const shopFooter = [
  { title: "購物", links: [{ href: "/", label: "全部商品" }, { href: "/cart", label: "購物車" }, { href: "/orders/lookup", label: "查訂單" }] },
  { title: "說明", links: [{ href: "/terms", label: "購物須知" }, { href: "/privacy", label: "隱私權政策" }] },
];

export function shopPage(c: Context, o: Omit<PageOptions, "area"> & { area?: PageOptions["area"] }, status: 200 | 400 | 403 | 404 = 200) {
  const isAdmin = Boolean(c.get("admin" as never));
  return L.render(
    c,
    {
      area: "public",
      path: c.req.path,
      tabs: SHOP_TABS,
      footer: shopFooter,
      badge: "測試中",
      user: isAdmin ? { name: "管理員", role: "管理密碼" } : null,
      switch: isAdmin ? { tab: null, menu: { title: "🔒 管理員", links: [{ href: "/admin", label: "系統管理" }] }, footer: null } : null,
      logout: isAdmin ? { action: "/admin/logout", field: "_csrf", value: "1" } : null,
      ...o,
    },
    status,
  );
}

export function adminPage(c: Context, o: Omit<PageOptions, "area" | "tabs">, status: 200 | 400 | 403 | 404 = 200) {
  return L.render(
    c,
    {
      area: "admin",
      path: c.req.path,
      tabs: ADMIN_TABS,
      user: { name: "管理員", role: "管理密碼" },
      switch: { tab: null, menu: { title: "🏠 購物頁面", links: [{ href: "/", label: "回購物頁面" }] }, footer: null },
      menu: [
        { href: "/admin/audit", label: "操作紀錄" },
        { href: "/vendor", label: "廠商後台（測試）" },
      ],
      logout: { action: "/admin/logout", field: "_csrf", value: "1" },
      footer: [
        { title: "🔒 管理員", links: ADMIN_TABS.map((t) => ({ href: t.href, label: t.label })) },
        { title: "其他", links: [{ href: "/admin/audit", label: "操作紀錄" }, { href: "/vendor", label: "廠商後台" }, { href: "/", label: "購物頁面" }] },
      ],
      ...o,
    },
    status,
  );
}

// ───────── 訪客代號（草稿、購物車、自己的上傳） ─────────
export const GUEST_COOKIE = "ds_guest";
export function guestId(c: Context): string {
  let g = getCookie(c, GUEST_COOKIE);
  if (!g || !/^[a-f0-9]{32}$/.test(g)) {
    g = newId(16);
    setCookie(c, GUEST_COOKIE, g, { httpOnly: true, sameSite: "Lax", secure: c.req.url.startsWith("https://"), path: "/", maxAge: 60 * 60 * 24 * 90 });
  }
  return g;
}

// ───────── 管理密碼（測試期間，後台與廠商後台用） ─────────
const ADMIN_COOKIE = "ds_admin";
const SESSION_HOURS = 12;

function sign(secret: string, payload: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function adminConfigured(env: Record<string, string | undefined>) {
  return Boolean(env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length >= 12 && env.SESSION_SECRET && env.SESSION_SECRET.length >= 32);
}

export function readAdmin(c: Context, env: Record<string, string | undefined>): boolean {
  if (!adminConfigured(env)) return false;
  const v = getCookie(c, ADMIN_COOKIE);
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return timingSafeEqual(sig, sign(env.SESSION_SECRET!, `admin:${exp}`));
}

export function startAdmin(c: Context, env: Record<string, string | undefined>) {
  const exp = String(Date.now() + SESSION_HOURS * 3600_000);
  setCookie(c, ADMIN_COOKIE, `${exp}.${sign(env.SESSION_SECRET!, `admin:${exp}`)}`, {
    httpOnly: true,
    sameSite: "Lax",
    secure: c.req.url.startsWith("https://"),
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}
export function endAdmin(c: Context) {
  deleteCookie(c, ADMIN_COOKIE, { path: "/" });
}
export function passwordOk(env: Record<string, string | undefined>, given: string): boolean {
  return adminConfigured(env) && timingSafeEqual(given, env.ADMIN_PASSWORD!);
}

/** 不是 GET／HEAD 的請求一律檢查同站（規範第十節第 15 點） */
export function sameSite(c: Context): boolean {
  return sameOrigin(c.req.raw.headers);
}

export function clientIp(c: Context): string {
  return (c.req.header("x-forwarded-for") ?? "").split(",")[0]!.trim() || c.req.header("x-real-ip") || "local";
}

// ───────── 小元件 ─────────
export const money = (n: number) => `NT$ ${Math.round(n).toLocaleString("zh-TW")}`;
export const fmtTime = (d: Date | string | null) => {
  if (!d) return "";
  const t = new Date(new Date(d).getTime() + 8 * 3600_000).toISOString();
  return `${t.slice(5, 10).replace("-", "/")} ${t.slice(11, 16)}`;
};
export const badge = (tone: string, text: string) => `<span class="badge text-bg-${esc(tone)}">${esc(text)}</span>`;
export const ext = (href: string, text: string) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
