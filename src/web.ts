import { createHmac } from "node:crypto";
import type { Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { createLayout, type LayoutConfig, type NavLink, type PageOptions } from "./vendor/kama-layout/index.js";
import { escapeHtml, newId, sameOrigin, timingSafeEqual } from "./vendor/kama-core/index.js";

export const esc = escapeHtml;
export const VERSION = "0.21.0";

const LAYOUT: LayoutConfig = {
  name: "DIY 工作室",
  unit: "客製小物",
  logo: "DIY",
  home: "/",
  adminHome: "/admin",
  homeSection: "購物頁面",
  // 測試期間不串會員登入（使用者 12-20 決定）：登入頁先只有說明與「管理員救急登入」（規範第十節第 34 點），之後接 auth 模組的 LINE、Google
  loginHref: "/login",
  assets: { bootstrap: "/vendor/bootstrap/5.3.8/bootstrap.min.css", theme: "/kama-theme.css", css: [`/diy-studio.css?v=${VERSION}`], js: ["/kama-layout.js?v=1.10.1", `/site.js?v=${VERSION}`] },
  footLinks: [{ href: "/terms", label: "購物須知" }, { href: "/privacy", label: "隱私權政策" }],
};
export const L = createLayout(LAYOUT);
/** 前台頁面（購物、登入）：套用後台「外觀」選的模板；沒有套用時和 L 一樣。系統管理、管理密碼登入一律用 L（規範第十節第 49 點） */
export const front = (c: Context): typeof L => {
  const href = c.get("look" as never) as string | null | undefined;
  return href ? createLayout({ ...LAYOUT, assets: { ...LAYOUT.assets, appearanceCss: href }, head: `${LAYOUT.head ?? ""}<style>:root{--ds-warm:var(--kama-bg)}</style>` }) : L;
};

// 圖示用共用圖示（i:名稱），不用彩色表情符號（風格規範第 7 節；🔒 管理員例外）
export const SHOP_TABS: NavLink[] = [
  { href: "/", label: "商品", icon: "i:grid", match: "exact" },
  { href: "/cart", label: "購物車", icon: "i:box" },
  { href: "/orders/lookup", label: "訂單查詢", icon: "i:search" },
];

// 後台主要分頁最多 6 個：設定好就很少動的（廠商、運費、條款、操作紀錄）收進「設定」（介面UX規範第八節第 9 點）
export const ADMIN_TABS: NavLink[] = [
  { href: "/admin", label: "總覽", icon: "i:layout", match: "exact" },
  { href: "/admin/orders", label: "訂單", icon: "i:file" },
  { href: "/admin/products", label: "產品", icon: "i:box" },
  { href: "/admin/beads", label: "串珠零件", icon: "i:grid" },
  { href: "/admin/stickers", label: "貼圖", icon: "i:star" },
  { href: "/admin/settings", label: "設定", icon: "i:settings" },
];
/** 「設定」底下的頁內分頁 */
export const SETTINGS_TABS: NavLink[] = [
  { href: "/admin/settings", label: "運費與付款" },
  { href: "/admin/settings/shop", label: "商店與條款" },
  { href: "/admin/look", label: "外觀" },
  { href: "/admin/vendors", label: "廠商" },
  { href: "/admin/settings/ai", label: "AI 生圖" },
  { href: "/admin/settings/services", label: "外部服務" },
  { href: "/admin/audit", label: "操作紀錄" },
];

const shopFooter = [
  { title: "購物", links: [{ href: "/", label: "全部商品" }, { href: "/cart", label: "購物車" }, { href: "/orders/lookup", label: "訂單查詢" }] },
  { title: "說明", links: [{ href: "/terms", label: "購物須知" }, { href: "/privacy", label: "隱私權政策" }] },
];

export function shopPage(c: Context, o: Omit<PageOptions, "area"> & { area?: PageOptions["area"] }, status: 200 | 400 | 403 | 404 = 200) {
  const isAdmin = Boolean(c.get("admin" as never));
  return front(c).render(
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
      menu: [{ href: "/vendor", label: "廠商後台（測試）" }],
      logout: { action: "/admin/logout", field: "_csrf", value: "1" },
      footer: [
        { title: "🔒 管理員", links: ADMIN_TABS.map((t) => ({ href: t.href, label: t.label })) },
        { title: "設定", links: SETTINGS_TABS.map((t) => ({ href: t.href, label: t.label })) },
        { title: "其他", links: [{ href: "/vendor", label: "廠商後台" }, { href: "/", label: "購物頁面" }] },
      ],
      ...o,
    },
    status,
  );
}

/** 左清單、右內容。手機沒有左右之分：有選取或新增時（open），右側改成彈出視窗；沒有時（idle）只顯示清單。
    新增與編輯一律走這裡，不要讓內容排在長長的清單下面 */
export function split(left: string, right: string, o: { open?: { title: string; close: string }; idle?: boolean } = {}): string {
  const head = o.open ? `<div class="ds-sheet-h"><h2 class="ds-sheet-t fs-5 fw-bold mb-0" tabindex="-1">${esc(o.open.title)}</h2><a class="btn btn-outline-secondary ds-sheet-x" href="${esc(o.open.close)}" aria-label="關閉，回到清單">關閉</a></div>` : "";
  return `<div class="ds-split ${o.open ? "ds-split-open" : o.idle ? "ds-split-idle" : ""}"><aside class="ds-split-list">${left}</aside><section class="ds-split-main">${head}${right}</section></div>`;
}

/** 表單的動作列：固定在下緣，左邊提示未儲存，右邊取消（手機彈窗才有）與主要動作（介面UX規範第十一節 4） */
export const saveBar = (label: string, o: { busy?: string; close?: string; name?: string; value?: string } = {}) =>
  `<div class="ds-savebar"><span class="ds-dirty form-text mt-0 me-auto" role="status" hidden>有尚未儲存的變更</span>${o.close ? `<a class="btn btn-outline-secondary d-lg-none" href="${esc(o.close)}">取消</a>` : ""}<button class="btn btn-primary"${o.name ? ` name="${esc(o.name)}" value="${esc(o.value ?? "")}"` : ""}${o.busy ? ` data-busy="${esc(o.busy)}"` : ""}>${esc(label)}</button></div>`;
/** 表單分區：標題＋欄位（.row.g-3）；區與區由外層 .vstack.gap-4 分開 */
export const section = (title: string, body: string, note = "") => `<section><h3 class="fs-6 fw-bold mb-3">${esc(title)}</h3>${note ? `<p class="form-text mt-0 mb-3">${note}</p>` : ""}<div class="row g-3">${body}</div></section>`;
/** 刪除等危險動作：自成一區、放在最後，不和儲存放在一起；按下後先詢問（data-ask） */
export const dangerZone = (o: { action: string; title: string; note: string; button: string; ask: string; hidden?: Record<string, string> }) =>
  `<form method="post" action="${o.action}" class="ds-panel">${Object.entries({ op: "delete", ...o.hidden }).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("")}<h3 class="fs-6 fw-bold mb-2">${esc(o.title)}</h3><p class="form-text mt-0 mb-3">${esc(o.note)}</p><button class="btn btn-outline-danger" data-ask="${esc(o.ask)}" data-ask-ok="${esc(o.button)}">${esc(o.button)}</button></form>`;

/** 一組卡片在電腦上一排放幾個（風格規範一之二之二）：5 個以內一排放完；更多就挑最後一排空格最少的欄數 */
export function rowCols(n: number): string {
  const blank = (c: number) => (c - (n % c)) % c;
  const lg = n <= 5 ? Math.max(2, n) : [4, 5, 3].reduce((b, c) => (blank(c) < blank(b) ? c : b));
  return `row row-cols-2 row-cols-md-${Math.min(3, Math.max(2, n))} row-cols-lg-${lg} g-3`;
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

/** 比對前先整理：前後空白與換行去掉、全形英數轉半形（貼上時最常多出來的東西；中間的內容不動） */
export const tidyPassword = (v: string | undefined) => (v ?? "").normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
/** 哪些設定還不合格（只說名稱與原因，不透露內容；都合格才會開放登入） */
export const adminMissing = (env: NodeJS.ProcessEnv | Record<string, string | undefined>): string[] =>
  ([["ADMIN_PASSWORD", 12, tidyPassword(env.ADMIN_PASSWORD)], ["SESSION_SECRET", 32, env.SESSION_SECRET ?? ""]] as const).flatMap(([k, n, v]) => (!v ? [`${k}：尚未設定`] : v.length < n ? [`${k}：長度不足，須至少 ${n} 個字元`] : []));
export const adminConfigured = (env: Record<string, string | undefined>) => adminMissing(env).length === 0;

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
  return adminConfigured(env) && timingSafeEqual(tidyPassword(given), tidyPassword(env.ADMIN_PASSWORD));
}

/** 密碼不符時給伺服器紀錄用的線索：只有是與否，不含密碼內容與長度 */
export function passwordHints(env: Record<string, string | undefined>, given: string) {
  const a = tidyPassword(env.ADMIN_PASSWORD), b = tidyPassword(given);
  return { sameLength: a.length === b.length, caseOnly: a.toLowerCase() === b.toLowerCase(), storedQuoted: /^(["'`]).*\1$/.test(a), storedHasName: /^ADMIN_PASSWORD\s*[=:]/i.test(a), storedInnerSpace: /\s/.test(a), givenInnerSpace: /\s/.test(b) };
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
export const badge = (tone: string, text: string) => statusBadge(tone, text);
export const ext = (href: string, text: string) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;

/** 頁面標題列：左邊標題（可加一行說明），右邊放這一頁的動作（介面UX規範：頁面動作固定在標題列右邊） */
export const pageHead = (title: string, o: { sub?: string; actions?: string; badge?: string } = {}) =>
  `<div class="ds-head"><div class="ds-head-main"><h1 class="fs-5 fw-bold mb-0">${esc(title)}${o.badge ? ` ${o.badge}` : ""}</h1>${o.sub ? `<p class="ds-sub">${esc(o.sub)}</p>` : ""}</div>${o.actions ? `<div class="ds-head-actions">${o.actions}</div>` : ""}</div>`;

/** 狀態標籤：圖示＋文字，不只靠顏色（風格規範 5-1） */
const TONE_ICON: Record<string, string> = { success: "✓", warning: "!", danger: "×", info: "i", primary: "•", secondary: "–" };
export const statusBadge = (tone: string, text: string) => `<span class="ds-badge ds-badge-${esc(tone)}"><span class="ds-badge-ic" aria-hidden="true">${TONE_ICON[tone] ?? "•"}</span>${esc(text)}</span>`;
