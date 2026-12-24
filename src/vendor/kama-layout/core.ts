// 頁面外框共用模組 layout 1.9.0（規範第十節第 28、41、42 點；正本規則在專案文件「共用介面模式」第一～三、八、九、十二節）。
// 純函式產生 HTML 字串：不用 Node 專用功能、不綁框架。各系統傳自己的設定（名稱、分頁、選單、底部連結），版面結構大家一樣。
// 樣式在共用主題 kama-theme.css 1.11.0（第 8～12、15～18 節）；外觀各系統在共用主題後面再載入自己的樣式檔（第八節）。

import { DEFAULT_LANG, HTML_LANG, STRINGS, isLang, stringsFor, type Lang, type LanguageLink, type Strings } from './strings.js';
export * from './strings.js';

export const LAYOUT_VERSION = '1.10.1';
/** 頁內分頁（1.5.0，第十二節）：超過 SUBTAB_LIMIT＋1 個時，前 SUBTAB_LIMIT 個直接顯示，其餘收進「更多 ▾」 */
export const SUBTAB_LIMIT = 5;
/** 一套線條圖示的名稱（1.5.0；樣式在共用主題 1.9.0 第 16 節）。NavLink 的 icon 寫 'i:名稱' 就會用這套。 */
export const ICON_NAMES = ['home', 'layout', 'grid', 'bell', 'check', 'star', 'note', 'card', 'calc', 'db', 'learn', 'link', 'terminal', 'cloud', 'key', 'lock', 'search', 'plus', 'settings', 'menu', 'users', 'user', 'upload', 'download', 'file', 'box', 'edit', 'logout', 'chevron-down', 'more', 'external'] as const;
export type IconName = (typeof ICON_NAMES)[number];
/** 手機底部分頁列最多幾格（1.3.0）：超過的收進帳號選單「我的功能」區（只在手機） */
export const PHONE_TAB_LIMIT = 5;

/** 身分標記（1.2.0，共用介面模式第九節；使用者 12-15 19:09 #A-34）：只標管理員，一律 🔒；一般畫面不寫身分 */
export const ADMIN_MARK = { icon: '🔒', label: '管理員' } as const;
/** 一般畫面路徑列的第一段 */
export const HOME_MARK = { icon: '🏠', label: '首頁' } as const;
/** 「🔒 管理員」 */
export const ADMIN_LABEL = `${ADMIN_MARK.icon} ${ADMIN_MARK.label}`;
/** 「🏠 首頁」 */
export const HOME_LABEL = `${HOME_MARK.icon} ${HOME_MARK.label}`;

/** 文字跳脫（所有使用者或資料來的文字都要先過這裡） */
export const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface NavLink {
  href: string;
  label: string;
  /** 小圖示：'i:名稱' 用共用線條圖示（1.5.0，名稱見 ICON_NAMES）；或表情符號；或已處理好的 SVG／圖示 HTML（iconHtml 為 true 時不跳脫） */
  icon?: string;
  iconHtml?: boolean;
  /** 紅點數字（0 不顯示） */
  dot?: number;
  /** 'exact'：網址完全一樣才算目前分頁；預設 'prefix'（底下的頁也算） */
  match?: 'exact' | 'prefix';
  /** 連到別的網站：另開視窗（規範第十節第 13 點） */
  external?: boolean;
}
/** 工作區型左側欄的一項（1.5.0）：color 給了就畫成顏色方塊（使用者自己設定的空間標記），不畫圖示 */
export interface SideLink extends NavLink {
  color?: string;
}
/** 工作區型左側欄的一組（1.5.0）：可收合；收起時只留目前所在那一項 */
export interface SideGroup {
  id: string;
  title: string;
  links: SideLink[];
  /** 一開始收起（使用者在瀏覽器收合過，以瀏覽器記的為準） */
  shut?: boolean;
  /** 小標右邊的小按鈕（已處理好的 HTML，例如管理、新增） */
  tools?: string;
}
export interface LinkGroup {
  title: string;
  links: NavLink[];
}
/** 路徑列的一段（1.2.0）：最後一段是目前這頁（不連結）；前面的段有 href 就連結 */
export interface Crumb {
  label: string;
  href?: string;
}
/** 和共用管理員模組 admin 1.1.0 的 switchEntries() 回傳同樣的形狀（直接傳進來） */
export interface SwitchEntries {
  tab: NavLink | null;
  menu: LinkGroup | null;
  footer: LinkGroup | null;
}

/**
 * 1.7.0 結構外觀（規範第十節第 49 點）：最高管理者在後台「外觀」頁選的結構設定，只給固定選項、只影響前台。
 * 做法：外觀模組存設定值，每頁交給 `PageOptions.look`；layout 檢查過（白名單＋系統登記）才寫成 `<body data-kama-*>`，樣式在共用主題 1.10.0 第 17 節。
 * 系統管理畫面（area: 'admin'）和 `base: true` 的頁一律基準外觀，不吃 look、不載外觀樣式。
 */
export const LOOK_OPTIONS = {
  /** 內容最大寬度：1200px、1440px、貼滿 */
  width: ['1200', '1440', 'full'],
  /** 間距密度：緊湊、標準、寬鬆、很寬 */
  density: ['compact', 'standard', 'roomy', 'wide'],
  /** 選單「選中」的樣子：顏色變、前面加色塊、和內容頁相連、只變文字顏色、加符號、加底線 */
  nav: ['bg', 'bar', 'join', 'text', 'mark', 'line'],
  /** 選單項目圖示：on＝照連結有沒有給 icon、off＝不顯示 */
  navIcons: ['on', 'off'],
  /** 1.8.0 版式（只在電腦寬度 ≥992px）：選單在上、在左（接在頂列下面）、左整欄、右整欄。不做「左右都有」 */
  frame: ['top', 'left', 'left-full', 'right-full'],
  /** 1.10.0 四周留白（使用者 12-22：外層淺灰底、內容收在圓角面板、留多少可調；同意用滑桿）：0～64px，每 4px 一格 */
  inset: ['0', '4', '8', '12', '16', '20', '24', '28', '32', '36', '40', '44', '48', '52', '56', '60', '64'],
  /** 1.10.0 三欄式：on＝頁面有給右欄（PageOptions.aside）時，畫成「內容＋右欄」（≥1280px 並排，以下放到內容下面） */
  aside: ['on', 'off'],
} as const;

/** 1.8.0：主要位置上限（給 arrange 1.3.0 的 view(…, { topLimit })）：選單在上 6 個、側欄 10 個（暫定，#A-72） */
export const NAV_LIMIT = { top: 6, side: 10 } as const;
/** 1.8.0：這個 look 的選單是在上（'top'）還是側欄（'side'）。給 arrange 1.3.0 的 frame */
export const navFrame = (look?: Look | null): 'top' | 'side' => (look?.frame && look.frame !== 'top' ? 'side' : 'top');
export const navLimit = (look?: Look | null) => NAV_LIMIT[navFrame(look)];
export type LookKey = keyof typeof LOOK_OPTIONS;
export type Look = { [K in LookKey]?: (typeof LOOK_OPTIONS)[K][number] };
/** 系統登記自己支援哪些結構選項（沒登記的選項、沒登記的系統，一律不套用） */
export type LookSupport = { [K in LookKey]?: readonly (typeof LOOK_OPTIONS)[K][number][] };

/** 檢查結構設定：只收白名單裡的值、又有被系統登記的；其他一律丟掉（不丟錯） */
export function parseLook(input: unknown, support?: LookSupport | null): Look {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object' || !support) return {};
  for (const k of Object.keys(LOOK_OPTIONS) as LookKey[]) {
    const v = (input as Record<string, unknown>)[k];
    const ok = (LOOK_OPTIONS[k] as readonly string[]).includes(String(v)) && (support[k] as readonly string[] | undefined)?.includes(String(v));
    if (typeof v === 'string' && ok) out[k] = v;
  }
  return out as Look;
}

/** 這個系統登記過、後台「外觀」頁可以顯示的結構選項（白名單 ∩ 登記） */
export function lookSupportOf(cfg: Pick<LayoutConfig, 'lookSupport'>): Required<{ [K in LookKey]: string[] }> {
  const r: Record<string, string[]> = {};
  for (const k of Object.keys(LOOK_OPTIONS) as LookKey[]) r[k] = (LOOK_OPTIONS[k] as readonly string[]).filter((v) => (cfg.lookSupport?.[k] as readonly string[] | undefined)?.includes(v));
  return r as Required<{ [K in LookKey]: string[] }>;
}

/** 1.8.0：這頁會不會畫版式（頂列分頁型、登入了、有分頁、不是後台） */
const hasFrame = (o: PageOptions) => !isBase(o) && o.shell !== 'workspace' && (o.area === 'user' || o.area === 'public') && !!o.user && (o.tabs ?? []).length > 0;
/** 1.8.0：這頁實際畫出來是不是側欄版式 */
const sideFrame = (cfg: LayoutConfig, o: PageOptions) => hasFrame(o) && navFrame(parseLook(o.look, cfg.lookSupport)) === 'side';

/** 前台頁才套結構設定：系統管理畫面與 base 頁一律基準 */
const isBase = (o: Pick<PageOptions, 'area' | 'base'>) => o.area === 'admin' || !!o.base;
const lookAttrs = (cfg: LayoutConfig, o: PageOptions) => {
  if (isBase(o)) return '';
  const l: Record<string, string> = { ...parseLook(o.look, cfg.lookSupport) };
  // 版式只給頂列分頁型、有分頁的前台頁（工作區型、登入頁、全螢幕頁、沒登入的公開頁不吃）
  if (l.frame && !hasFrame(o)) delete l.frame;
  // 1.10.0：右欄只在頁面真的有給、又選了三欄式時才寫（沒給右欄的頁跟以前一樣）
  if (l.aside && !(l.aside === 'on' && o.aside)) delete l.aside;
  const style = l.inset !== undefined ? ` style="--kama-inset:${l.inset}px"` : '';
  return Object.entries(l).map(([k, v]) => ` data-kama-${k === 'navIcons' ? 'navicons' : k}="${v}"`).join('') + style;
};
/** 1.10.0：三欄式的右欄（選了 aside: on、頁面有給 aside 才畫）；不然照舊只有內容 */
const withAside = (cfg: LayoutConfig, o: PageOptions, inner: string) =>
  !isBase(o) && o.aside && parseLook(o.look, cfg.lookSupport).aside === 'on'
    ? `<div class="kama-cols"><div class="kama-col-main">${inner}</div><aside class="kama-aside" aria-label="${esc(o.asideLabel ?? '輔助資訊')}">${o.aside}</aside></div>`
    : inner;

/** 整個系統固定的設定（每頁一樣） */
export interface LayoutConfig {
  /** 系統名（頂列大字、網頁標題後綴、底部最下一行） */
  name: string;
  /** 單位或品牌名（頂列小字、底部最下一行） */
  unit: string;
  /** 標誌：表情符號或一兩個字 */
  logo: string;
  /** 使用者畫面首頁、系統管理首頁（點標誌回這裡） */
  home: string;
  adminHome?: string;
  /**
   * 帳號選單「🏠 ○○頁面」那一區的名字（1.4.0，#A-39），用各系統自己的叫法，例如「工讀生頁面」「我的寵物」。
   * 預設「我的頁面」。只有同時能進系統管理的人才會看到兩區的小標。
   */
  homeSection?: string;
  /** 載入的樣式（順序：Bootstrap → 共用主題 → 系統自己的樣式檔）與小腳本 */
  assets?: {
    bootstrap?: string; theme?: string; css?: string[]; js?: string[];
    /** 1.7.0：外觀模組的樣式檔（網址或多個）。放在 css 後面；系統管理畫面與 base 頁不載。舊的做法（把外觀樣式放進 css）照舊能用，但系統管理畫面也會載到 */
    appearanceCss?: string | string[];
  };
  /** 1.7.0：這個系統支援哪些結構選項（登記）；沒登記的選項、沒登記的系統，PageOptions.look 一律不套用。例：{ width: ['1200', '1440', 'full'], nav: ['bg', 'line'] } */
  lookSupport?: LookSupport;
  /** 底部最下一行右邊的小連結（預設隱私權政策 /privacy） */
  footLinks?: NavLink[];
  /** 登入頁網址（沒登入時頂列放「登入」） */
  loginHref?: string;
  /** 額外放進 <head> 的 HTML（例如 meta） */
  head?: string;
  /** 1.6.0：預設語言（zh-TW、zh-CN、en、ja；沒給＝繁中）。每頁可用 PageOptions.lang 換 */
  lang?: Lang | string;
  /** 1.6.0：改掉 layout 內建的某幾個字（全系統） */
  strings?: Partial<Strings>;
}

export interface LayoutUser {
  name: string;
  /** 身分小字，例如「會員」「管理者」「工讀生」 */
  role: string;
  /** 大頭貼網址（沒有就用名字第一個字＋顏色） */
  image?: string | null;
  /** 頭像底色與字色（個人顏色），例如 { bg: '#e8effd', fg: '#1d4ed8' } */
  color?: { bg: string; fg: string } | null;
}

export type Area = 'user' | 'admin' | 'public' | 'auth' | 'full';

export interface PageOptions {
  title: string;
  /** user＝使用者畫面；admin＝系統管理；public＝沒登入也能看（隱私權等）；auth＝登入頁（置中卡片）；full＝全螢幕頁（看板、遊戲，不放底部連結區） */
  area: Area;
  /** 目前網址路徑，用來標出所在分頁 */
  path?: string;
  /**
   * 版型（1.5.0，共用介面模式第十二節）：'tabs'＝頂列分頁型（預設，所有系統）；'workspace'＝工作區型（左側欄，只給工作臺這類多空間系統，先問使用者）。
   * 工作區型：不畫頂列分頁（改畫 side），路徑放在頂列左邊「系統名 / …」（crumbs），帳號旁不寫身分（身分在選單裡）。
   */
  shell?: 'tabs' | 'workspace';
  /** 工作區型左側欄的分組（1.5.0） */
  side?: SideGroup[];
  /** 工作區型頂列右邊、帳號區左邊的動作，例如搜尋、快速記錄（1.5.0；已處理好的 HTML） */
  actions?: string;
  /** 頂列主要分頁（使用者畫面手機會變成底部分頁列；系統管理手機用漢堡） */
  tabs?: NavLink[];
  /** 登入的人；沒有就是沒登入 */
  user?: LayoutUser | null;
  /** 帳號選單裡的個人頁（我的設定、刪除資料…），放在名字下面 */
  menu?: NavLink[];
  /**
   * 帳號選單的「我的功能」區（1.3.0，可自訂排版 arrange 用）：使用者「收進選單」的功能，放在個人頁上面。
   * 沒給就不放。手機底部分頁列超過 5 格的分頁也會自動出現在這區（只在手機）。
   */
  features?: NavLink[];
  /** 「我的功能」區的小標，預設「我的功能」 */
  featuresTitle?: string;
  /** 一個帳號兩種身分的切換入口（admin 1.1.0 的 switchEntries） */
  switch?: SwitchEntries | null;
  /** 通知鈴鐺：系統有「待處理」才給；count 0 也顯示鈴鐺但沒有紅點 */
  bell?: { href: string; count: number; label?: string } | null;
  /** 登出表單（放帳號選單最下面、紅字）；csrf 是各系統的防偽欄位 */
  logout?: { action: string; field?: string; value?: string } | null;
  /** 底部連結區的欄（依身分給；4 欄、手機 2 欄） */
  footer?: LinkGroup[];
  /** 頁面上方的訊息 */
  flash?: string | null;
  error?: string | null;
  /** 頂列名稱旁的小標（例如「示範模式」） */
  badge?: string | null;
  /** body 上額外的 class */
  bodyClass?: string;
  /** 已處理好的頁面內容 HTML */
  body: string;
  /**
   * 頂列下面的路徑列（1.2.0，共用介面模式第九節）：第一段自動放好，後面接這裡給的各段。
   * 一般畫面第一段是「🏠 首頁」（連 home，不寫身分）；系統管理第一段是「🔒 管理員」（連 adminHome）。手機只顯示頭尾兩段。
   * 例：crumbs: [{ label: '我的班表' }] →「🏠 首頁 › 我的班表」；系統管理 crumbs: [{ label: '系統管理', href: '/admin' }, { label: '管理員與角色' }] →「🔒 管理員 › 系統管理 › 管理員與角色」。
   * 不給（undefined／null）就不放路徑列；給空陣列只放第一段。
   */
  crumbs?: Crumb[] | null;
  /** 路徑列第一段；預設 area 'admin' 是「🔒 管理員」、其他是「🏠 首頁」 */
  crumbRoot?: 'home' | 'admin';
  /** 登入頁（area: 'auth'）最下面的「管理員救急登入」一行小字（1.1.0，規範第十節第 34 點）；不給就不放 */
  rescue?: RescueOptions | null;
  /** 1.6.0：這一頁的語言（layout 自己的字跟著換、<html lang> 跟著換）；沒給用 LayoutConfig.lang */
  lang?: Lang | string;
  /** 1.6.0：這一頁要改掉的內建字（例如 i18n 模組翻好的「我的頁面」myPages） */
  strings?: Partial<Strings>;
  /**
   * 1.6.0：語言切換（有給才顯示）：帳號選單最下面（登出上面）一區、底部最下一行；沒登入的人從底部切換。
   * 每一項是同一頁在那個語言的網址；也會在 <head> 放 hreflang 連結。
   */
  languages?: LanguageLink[] | null;
  /** 1.10.0：三欄式的右欄 HTML（已處理好的；放今天摘要、通知、快速動作這類輔助內容，不放主要內容）。外觀選了三欄式才會畫 */
  aside?: string;
  /** 1.10.0：右欄的名稱（給報讀軟體），預設「輔助資訊」 */
  asideLabel?: string;
  /** 1.7.0：結構外觀（外觀模組存的設定值）。只有前台頁、而且系統在 LayoutConfig.lookSupport 登記過的選項才會套用 */
  look?: Look | null;
  /** 1.7.0：基準頁，一律基準外觀（不載外觀樣式、不吃 look）。管理密碼救急登入頁（`/admin/login`）要給，前台被調壞時才進得去後台 */
  base?: boolean;
  /**
   * 1.9.0：這一頁額外放進 `<head>` 的 HTML（已處理好、原樣插入），例如 seo 1.0.0 的 `seoHead(site, …) + jsonLd(site, …)`。
   * 位置：`<meta charset>`／`viewport` 後面、樣式檔前面。裡面有 `<title>` 時 layout 不再輸出自己的 `<title>`；
   * 裡面有 `hreflang` 連結時 layout 不再依 `languages` 輸出 hreflang（避免重複）。`LayoutConfig.head`（全系統）照舊放在最後。
   */
  head?: string;
}

/** 1.6.0：這一頁用的固定字（語言＋系統改的字） */
export const stringsOf = (cfg: LayoutConfig, o: { lang?: string; strings?: Partial<Strings> } = {}): Strings => stringsFor(o.lang ?? cfg.lang, { ...cfg.strings, ...o.strings });
const langOf = (cfg: LayoutConfig, o: { lang?: string }): Lang => { const l = o.lang ?? cfg.lang; return isLang(l) ? l : DEFAULT_LANG; };
const ZH = STRINGS['zh-TW'];
/** 「🔒 管理員」（跟著語言） */
export const adminLabel = (s: Strings = ZH) => `${ADMIN_MARK.icon} ${s.admin}`;
/** 「🏠 首頁」（跟著語言） */
export const homeLabel = (s: Strings = ZH) => `${HOME_MARK.icon} ${s.home}`;

/** 「管理員救急登入」的設定（1.1.0）。給 action：點了在原地展開管理密碼欄；給 href：帶到系統管理登入頁（網址加 #rescue 會自動展開）。 */
export interface RescueOptions {
  /** 送出管理密碼的網址（POST） */
  action?: string;
  /** 不在這頁展開，改帶到這個網址（例如 '/admin/login#rescue'） */
  href?: string;
  /** 密碼欄的名稱，預設 password */
  passwordName?: string;
  /** 防偽欄位（各系統自己的 csrf） */
  field?: string;
  value?: string;
  /** 一開始就展開（例如密碼打錯回來、網址帶 ?rescue=1） */
  open?: boolean;
  /** 打錯時的訊息（有就自動展開） */
  error?: string | null;
  /** 展開後的說明；預設「只在 LINE／Google 登入出問題時使用。」 */
  hint?: string;
  /** 文字，預設「管理員救急登入」 */
  label?: string;
  /** 1.6.0：語言（內建字跟著換） */
  lang?: Lang | string;
  strings?: Partial<Strings>;
}

const linkAttrs = (l: NavLink) => (l.external ? ' target="_blank" rel="noopener noreferrer"' : '');
/** 1.2.0 圖示統一：舊的「🔑 系統管理」一律顯示成 🔒（各系統設定不用馬上改） */
const KEY = '🔑';
const unify = (t: string) => (t.startsWith(KEY) ? ADMIN_MARK.icon + t.slice(KEY.length) : t);
/** 共用線條圖示（1.5.0）：<span class="kama-i kama-i-名稱">，跟著文字顏色；名稱不在 ICON_NAMES 就不畫 */
export const kamaIcon = (name: string) => ((ICON_NAMES as readonly string[]).includes(name) ? `<span class="kama-i kama-i-${name}" aria-hidden="true"></span>` : '');
const icon = (l: NavLink) => (l.icon ? (l.icon.startsWith('i:') ? kamaIcon(l.icon.slice(2)) : l.iconHtml ? l.icon : esc(unify(l.icon))) : '');
const label = (l: NavLink) => esc(unify(l.label));

/** 這個分頁是不是目前所在的頁：完全一樣，或（prefix）是它底下的頁；多個符合時取最長的那個 */
export function activeHref(tabs: NavLink[], path: string): string | null {
  const p = (path || '').split(/[?#]/)[0];
  let best: string | null = null;
  for (const t of tabs) {
    const h = t.href.split(/[?#]/)[0];
    const hit = p === h || ((t.match ?? 'prefix') === 'prefix' && h !== '/' && p.startsWith(h.endsWith('/') ? h : h + '/'));
    if (hit && (!best || h.length > best.length)) best = h;
  }
  return best;
}

/** 頂列分頁。phoneMore(第幾個)：回 true 的手機不顯示（加 kama-tab-more，改放進帳號選單；1.3.0） */
export function tabsHtml(tabs: NavLink[], path: string, cls = 'kama-tabs', phoneMore: (i: number) => boolean = () => false, s: Strings = ZH, side?: { features: NavLink[] } | null): string {
  if (!tabs.length) return '';
  // 1.8.0 側欄版式：選中那項在分頁和「更多」裡一起找；平板寬度第 7 個起收進帳號選單（kama-tab-mid）
  const more = side ? side.features.filter((f) => !tabs.some((t) => t.href === f.href)) : [];
  const on = activeHref([...tabs, ...more], path);
  const moreHtml = more.length
    ? `<details class="kama-tabs-more"${more.some((f) => f.href.split(/[?#]/)[0] === on) ? ' open' : ''}><summary class="kama-tab">${esc(s.more)}</summary><div class="kama-tabs-more-list">${more
        .map((t) => {
          const act = on !== null && t.href.split(/[?#]/)[0] === on;
          return `<a class="kama-tab${act ? ' active' : ''}" href="${esc(t.href)}"${act ? ' aria-current="page"' : ''}${linkAttrs(t)}>${t.icon ? `<span class="kama-tab-icon" aria-hidden="true">${icon(t)}</span>` : ''}<span>${label(t)}</span></a>`;
        })
        .join('')}</div></details>`
    : '';
  return `<nav class="${cls}" aria-label="${esc(s.mainTabs)}">${tabs
    .map((t, i) => {
      const act = on !== null && t.href.split(/[?#]/)[0] === on;
      return `<a class="kama-tab${act ? ' active' : ''}${phoneMore(i) ? ' kama-tab-more' : ''}${side && i >= NAV_LIMIT.top ? ' kama-tab-mid' : ''}" href="${esc(t.href)}"${act ? ' aria-current="page"' : ''}${linkAttrs(t)}>${t.icon ? `<span class="kama-tab-icon" aria-hidden="true">${icon(t)}</span>` : ''}<span>${label(t)}</span>${t.dot ? `<span class="kama-tab-dot">${t.dot > 99 ? '99+' : t.dot}</span>` : ''}</a>`;
    })
    .join('')}${moreHtml}</nav>`;
}

export function avatarHtml(u: LayoutUser, s: Strings = ZH): string {
  const style = u.color ? ` style="background:${esc(u.color.bg)};color:${esc(u.color.fg)}"` : '';
  return `<span class="kama-acct-av"${style} aria-hidden="true">${u.image ? `<img src="${esc(u.image)}" alt="" referrerpolicy="no-referrer">` : esc([...u.name.trim()][0] ?? s.me)}</span>`;
}

/** 1.4.0：「🏠 ○○頁面」小標 */
export const homeSectionLabel = (cfg: LayoutConfig, s: Strings = ZH, explicit?: string) => `${HOME_MARK.icon} ${explicit ?? cfg.homeSection ?? s.myPages}`;

const menuLinks = (links: NavLink[]) => links.map((l) => `<a href="${esc(l.href)}" role="menuitem"${linkAttrs(l)}>${icon(l) ? icon(l) + ' ' : ''}${label(l)}</a>`).join('');
/** 帳號選單的「🔒 管理員」區（1.2.0）：粗體、主色字、整行淡主色底色的小標＋連結；沒有連結就不放 */
const adminSectionHtml = (links: NavLink[], s: Strings = ZH) =>
  links.length ? `<div class="kama-acct-sub kama-acct-admin" role="presentation">${esc(adminLabel(s))}</div>${menuLinks(links)}` : '';

/**
 * 1.4.0（#A-39、#C1-33）：切換改放帳號選單，頂列不放。
 * 同時能用兩種身分的人，選單分兩區：「🏠 ○○頁面」、「🔒 管理員」（順序固定）。
 * 所在那區的小標右邊寫「目前在這裡」；另一區的小標整行是連結、右邊寫「切換 ›」，點了切過去。兩區底下都列出各自的連結。
 * 只有一區的人（一般使用者、管理密碼救急）照 1.2.0：一般使用者不加小標；救急只有「🔒 管理員」區。
 */
function switchSectionsHtml(cfg: LayoutConfig, o: PageOptions, sec: { personal: NavLink[]; admin: NavLink[] }): string {
  const admin = o.area === 'admin';
  const s = stringsOf(cfg, o);
  const two = !!o.switch?.menu && (admin ? sec.personal.length > 0 : sec.admin.length > 0);
  if (!two) return menuLinks(sec.personal) + adminSectionHtml(sec.admin, s);
  const target = o.switch?.tab?.href ?? (admin ? cfg.home : cfg.adminHome ?? cfg.home);
  const head = (here: boolean, cls: string, text: string) =>
    here
      ? `<div class="kama-acct-sub ${cls} kama-acct-here" role="presentation">${esc(text)}<small>${esc(s.hereNow)}</small></div>`
      : `<a class="kama-acct-sub ${cls} kama-acct-switch" href="${esc(target)}" role="menuitem">${esc(text)}<small>${esc(s.switchTo)}</small></a>`;
  // 1.10.1（使用者 12-24 22:50「為什麼下拉這麼奇怪」）：另一區的小標本身就是「切換 ›」連結，底下不再重複列同一個網址
  const notTarget = (l: NavLink[]) => l.filter((x) => x.href !== target);
  const personal = admin ? notTarget(sec.personal) : sec.personal, adminLinks = admin ? sec.admin : notTarget(sec.admin);
  return head(!admin, 'kama-acct-home', homeSectionLabel(cfg, s, o.strings?.myPages)) + menuLinks(personal) + head(admin, 'kama-acct-admin', adminLabel(s)) + menuLinks(adminLinks);
}

/**
 * 帳號選單的兩區（1.2.0，共用介面模式第九節）：先個人頁（不加小標），再「🔒 管理員」區，最後紅字登出。
 * 使用者畫面：個人頁＝menu，管理員區＝switch.menu（admin 模組給的系統管理入口，一般使用者沒有）。
 * 系統管理：個人頁＝switch.menu（回到自己的帳號；管理密碼救急沒有自己的帳號，就沒有），管理員區＝menu（沒給就放「系統管理」首頁）。
 */
export function menuSections(cfg: LayoutConfig, o: PageOptions): { personal: NavLink[]; admin: NavLink[] } {
  const sw = o.switch?.menu?.links ?? [];
  if (o.area === 'admin') return { personal: sw, admin: o.menu?.length ? o.menu : [{ href: cfg.adminHome ?? cfg.home, label: stringsOf(cfg, o).sysAdmin }] };
  return { personal: o.menu ?? [], admin: sw };
}

/** 手機底部分頁列放不下的分頁（1.3.0）：使用者畫面才有。1.4.0 起頂列不放切換分頁，一律 5 格 */
export function phoneOverflow(o: PageOptions): { limit: number; more: NavLink[] } {
  const tabs = o.user && o.area !== 'admin' ? o.tabs ?? [] : [];
  const limit = PHONE_TAB_LIMIT;
  return { limit, more: tabs.slice(limit) };
}
/** 使用者畫面：自己的分頁超過手機上限的那幾個 */
const moreAt = (o: PageOptions, admin: boolean) => {
  if (admin) return () => false;
  const n = o.user ? (o.tabs ?? []).length : 0, lim = phoneOverflow(o).limit;
  return (i: number) => i >= lim && i < n;
};
/** 帳號選單的「我的功能」區（1.3.0）：features ＋ 手機放不下的分頁（只在手機顯示，kama-acct-phone） */
function featuresHtml(o: PageOptions, s: Strings = ZH, side = false): string {
  const f = o.features ?? [];
  const more = phoneOverflow(o).more.filter((t) => !f.some((x) => x.href === t.href));
  // 1.8.0 側欄版式：平板寬度頂列放不下的分頁（第 7 個起）只在平板出現；我的功能在電腦寬度改放側欄「更多」，這裡不重複
  const mid = side ? (o.tabs ?? []).slice(NAV_LIMIT.top).filter((t) => !f.some((x) => x.href === t.href)) : [];
  if (!f.length && !more.length) return '';
  const title = esc(o.featuresTitle ?? s.myFeatures);
  const head = !f.length && !mid.length ? ' kama-acct-phone' : side ? ' kama-acct-f' : '';
  const one = (l: NavLink, cls: string) => `<a class="${cls}" href="${esc(l.href)}" role="menuitem"${linkAttrs(l)}>${icon(l) ? icon(l) + ' ' : ''}${label(l)}</a>`;
  const phoneLinks = more.map((l) => one(l, 'kama-acct-phone')).join('');
  const midLinks = mid.map((l) => one(l, 'kama-acct-mid')).join('');
  const feats = side ? f.map((l) => one(l, 'kama-acct-f')).join('') : menuLinks(f);
  return `<div class="kama-acct-sub kama-acct-feat${head}" role="presentation">${title}</div>${feats}${phoneLinks}${midLinks}`;
}

/** 頂列右邊帳號區：鈴鐺（有才放）＋頭像名字身分＋下拉選單；選單最上面名字身分、個人頁、「🔒 管理員」區、最下面紅字登出。沒登入放「登入」。 */
/** 1.6.0：帳號選單裡的語言區（有 languages 才放）：目前的語言標「目前在這裡」不連結 */
function languagesMenuHtml(cfg: LayoutConfig, o: PageOptions, s: Strings): string {
  const ls = o.languages ?? [];
  if (ls.length < 2) return '';
  const cur = langOf(cfg, o);
  return `<div class="kama-acct-sub kama-acct-lang" role="presentation">🌐 ${esc(s.language)}</div>${ls.map((l) => `<a href="${esc(l.href)}" role="menuitem" lang="${esc(l.code)}" hreflang="${esc(l.code)}"${l.code === cur ? ' aria-current="true"' : ''}>${l.code === cur ? '✓ ' : ''}${esc(l.label)}</a>`).join('')}`;
}
/** 1.6.0：底部最下一行的語言切換 */
function languagesFootHtml(cfg: LayoutConfig, o: PageOptions, s: Strings): string {
  const ls = o.languages ?? [];
  if (ls.length < 2) return '';
  const cur = langOf(cfg, o);
  return `<span class="kama-foot-links kama-foot-lang" role="navigation" aria-label="${esc(s.language)}"><span aria-hidden="true">🌐</span>${ls.map((l) => `<a href="${esc(l.href)}" lang="${esc(l.code)}" hreflang="${esc(l.code)}"${l.code === cur ? ' aria-current="true"' : ''}>${l.code === cur ? `<b>${esc(l.label)}</b>` : esc(l.label)}</a>`).join('')}</span>`;
}

export function accountHtml(cfg: LayoutConfig, o: PageOptions): string {
  const u = o.user;
  const s = stringsOf(cfg, o);
  if (!u) return `<div class="kama-acct"><a class="btn btn-primary" href="${esc(cfg.loginHref ?? '/login')}">${esc(s.login)}</a></div>`;
  const b = o.bell;
  const bellLabel = b ? b.label ?? (b.count ? s.pending(b.count) : s.noPending) : '';
  const bell = b ? `<a class="kama-acct-bell${b.count ? ' on' : ''}" href="${esc(b.href)}" title="${esc(bellLabel)}" aria-label="${esc(bellLabel)}">${o.shell === 'workspace' ? kamaIcon('bell') : '🔔'}${b.count ? `<span class="kama-acct-dot">${b.count > 99 ? '99+' : b.count}</span>` : ''}</a>` : '';
  const sec = menuSections(cfg, o);
  const items = featuresHtml(o, s, sideFrame(cfg, o)) + switchSectionsHtml(cfg, o, sec) + languagesMenuHtml(cfg, o, s);
  const out = o.logout
    ? `<form method="post" action="${esc(o.logout.action)}">${o.logout.field ? `<input type="hidden" name="${esc(o.logout.field)}" value="${esc(o.logout.value ?? '')}">` : ''}<button class="kama-acct-out" role="menuitem">${esc(s.logout)}</button></form>`
    : '';
  // 1.5.0 工作區型：帳號旁不寫身分（第十二節），身分只在選單最上面
  const who = o.shell === 'workspace' ? `<b>${esc(u.name)}</b>` : `<b>${esc(u.name)}</b><small>${esc(u.role)}</small>`;
  return `<div class="kama-acct">${bell}<details class="kama-acct-dd"><summary aria-label="${esc(s.acctMenu)}">${avatarHtml(u, s)}<span class="kama-acct-who">${who}</span><span class="kama-acct-chev" aria-hidden="true">▾</span></summary>
<div class="kama-acct-menu" role="menu"><div class="kama-acct-head"><b>${esc(u.name)}</b>${u.role ? `<small>${esc(u.role)}</small>` : ''}</div>${items}${out}</div></details></div>`;
}

/** 頂列：標誌＋兩行名稱、分頁、帳號區。系統管理在手機用漢堡（分頁收進抽屜）。1.4.0 起不放切換分頁（改在帳號選單）。 */
export function topbarHtml(cfg: LayoutConfig, o: PageOptions): string {
  const admin = o.area === 'admin';
  const tabs = o.user ? o.tabs ?? [] : [];
  const home = admin ? cfg.adminHome ?? cfg.home : cfg.home;
  const s = stringsOf(cfg, o);
  const burger = admin && tabs.length ? `<button class="kama-burger" type="button" aria-label="${esc(s.openMenu)}" aria-expanded="false" data-kama-burger>☰</button>` : '';
  return `<header class="kama-topbar${admin ? ' kama-topbar-admin' : ''}">${burger}<a class="kama-brand" href="${esc(home)}"><span class="kama-brand-logo" aria-hidden="true">${esc(cfg.logo)}</span><span class="kama-brand-name"><small>${esc(admin ? s.sysAdmin : cfg.unit)}</small>${esc(cfg.name)}</span></a>${o.badge ? `<span class="badge kama-badge">${esc(o.badge)}</span>` : ''}${tabsHtml(tabs, o.path ?? '', admin ? 'kama-tabs kama-tabs-admin' : 'kama-tabs', moreAt(o, admin), s, sideFrame(cfg, o) ? { features: o.features ?? [] } : null)}${accountHtml(cfg, o)}</header>`;
}

/** 底部連結區：依身分給的欄＋切換欄；最下一行單位＋系統名、隱私權等小連結。全螢幕頁、登入頁不放。 */
export function footerHtml(cfg: LayoutConfig, o: PageOptions): string {
  const s = stringsOf(cfg, o);
  // 使用者畫面的切換那一欄標題統一成「🔒 管理員」（1.2.0）；系統管理切回自己帳號那欄照各系統設定
  const swFoot = o.user && o.switch?.footer ? [o.area === 'admin' ? o.switch.footer : { ...o.switch.footer, title: adminLabel(s) }] : [];
  const cols = [...(o.footer ?? []), ...swFoot].filter((g) => g.links.length);
  const links = cfg.footLinks ?? [{ href: '/privacy', label: s.privacy }];
  return `<footer class="kama-foot"><div class="kama-foot-in"><nav class="kama-foot-cols" aria-label="${esc(s.allPages)}">${cols
    .map((g) => `<div><b>${esc(g.title)}</b><ul>${g.links.map((l) => `<li><a href="${esc(l.href)}"${linkAttrs(l)}>${label(l)}</a></li>`).join('')}</ul></div>`)
    .join('')}</nav><div class="kama-foot-bar"><span>${esc(cfg.unit)}｜${esc(cfg.name)}</span><span class="kama-foot-links">${links.map((l) => `<a href="${esc(l.href)}"${linkAttrs(l)}>${esc(l.label)}</a>`).join('')}</span>${languagesFootHtml(cfg, o, s)}</div></div></footer>`;
}

const alertsHtml = (o: PageOptions) =>
  (o.flash ? `<div class="alert alert-success kama-flash" role="status">${esc(o.flash)}</div>` : '') +
  (o.error ? `<div class="alert alert-danger kama-flash" role="alert">${esc(o.error)}</div>` : '');

function headHtml(cfg: LayoutConfig, title: string, o: PageOptions = { title, area: 'user', body: '' }): string {
  const a = cfg.assets ?? {};
  const extra = o.head ?? '';
  // 1.9.0：head 自己給了 <title>、hreflang（seo 模組）時，layout 不重複輸出
  const ownTitle = /<title[\s>]/i.test(extra);
  const ownAlt = /<link\b[^>]*\bhreflang\s*=/i.test(extra);
  const alt = !ownAlt && (o.languages ?? []).length > 1 ? (o.languages ?? []).map((l) => `<link rel="alternate" hreflang="${esc(l.code)}" href="${esc(l.href)}">`).join('') : '';
  // 全系統的 cfg.head 裡若也寫了 description、robots，這頁 head 有給就以這頁為準（不重複）
  const metaRe = (n: string) => new RegExp(`<meta\\b[^>]*\\bname\\s*=\\s*["']?${n}(?=["'\\s>])[^>]*>`, 'gi');
  let sysHead = cfg.head ?? '';
  for (const n of ['description', 'robots']) if (metaRe(n).test(extra)) sysHead = sysHead.replace(metaRe(n), '');
  const css = [a.bootstrap ?? '/vendor/bootstrap/5.3.8/bootstrap.min.css', a.theme ?? '/kama-theme.css?v=1.12.0', ...(a.css ?? []), ...(isBase(o) ? [] : [a.appearanceCss ?? []].flat())];
  return `<!doctype html><html lang="${HTML_LANG[langOf(cfg, o)]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer">${ownTitle ? '' : `<title>${esc(title)}｜${esc(cfg.name)}</title>`}${extra}${css.map((h) => `<link rel="stylesheet" href="${esc(h)}">`).join('')}${alt}${sysHead}</head>`;
}
const scripts = (cfg: LayoutConfig) => (cfg.assets?.js ?? ['/kama-layout.js?v=1.10.1']).map((s) => `<script src="${esc(s)}" defer></script>`).join('');

/**
 * 頂列下面的路徑列（1.2.0）：第一段一般畫面是「🏠 首頁」、系統管理是「🔒 管理員」（連到各自的首頁），接著各段，最後一段是目前這頁。
 * 中間的段有 kama-crumb-mid，手機只顯示頭尾兩段（共用主題 1.3.0 第 10 節）。
 */
export function crumbsHtml(cfg: LayoutConfig, o: PageOptions): string {
  if (!o.crumbs) return '';
  const who = o.crumbRoot ?? (o.area === 'admin' ? 'admin' : 'home');
  const home = who === 'admin' ? cfg.adminHome ?? cfg.home : cfg.home;
  const s = stringsOf(cfg, o);
  const rootLabel = who === 'admin' ? adminLabel(s) : homeLabel(s);
  const segs = o.crumbs;
  const whoLi = segs.length
    ? `<li class="kama-crumb-who"><a href="${esc(home)}">${esc(rootLabel)}</a></li>`
    : `<li class="kama-crumb-who" aria-current="page"><span>${esc(rootLabel)}</span></li>`;
  const rest = segs
    .map((c, i) => {
      const last = i === segs.length - 1;
      if (last) return `<li aria-current="page">${esc(c.label)}</li>`;
      return `<li class="kama-crumb-mid">${c.href ? `<a href="${esc(c.href)}">${esc(c.label)}</a>` : esc(c.label)}</li>`;
    })
    .join('');
  return `<nav class="kama-crumbs${who === 'admin' ? ' kama-crumbs-admin' : ''}" aria-label="${esc(s.whereAmI)}"><ol>${whoLi}${rest}</ol></nav>`;
}

// ---------- 1.5.0 工作區型版面（共用介面模式第十二節） ----------

/** 只收 #色碼 或顏色名，其他不畫（使用者自己設定的空間顏色） */
const safeColor = (c?: string) => (c && /^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i.test(c) ? c : '');

/** 工作區型左側欄：標誌＋各組（小標可收合，收起時只留目前所在那一項）；手機（≤991px）是抽屜，☰ 打開 */
export function sideHtml(cfg: LayoutConfig, o: PageOptions): string {
  const groups = o.side ?? [];
  const on = activeHref(groups.flatMap((g) => g.links), o.path ?? '');
  const admin = o.area === 'admin';
  const home = admin ? cfg.adminHome ?? cfg.home : cfg.home;
  const s = stringsOf(cfg, o);
  const item = (l: SideLink) => {
    const act = on !== null && l.href.split(/[?#]/)[0] === on;
    const col = safeColor(l.color);
    const mark = col ? `<span class="kama-side-dot" style="background:${col}" aria-hidden="true"></span>` : l.icon ? `<span class="kama-side-icon">${icon(l)}</span>` : '';
    return `<a class="kama-side-item${act ? ' active' : ''}" href="${esc(l.href)}"${act ? ' aria-current="page"' : ''}${linkAttrs(l)}>${mark}<span class="kama-side-label">${label(l)}</span>${l.dot ? `<span class="kama-side-count">${l.dot > 99 ? '99+' : l.dot}</span>` : ''}</a>`;
  };
  const group = (g: SideGroup) =>
    `<div class="kama-side-group${g.shut ? ' shut' : ''}" data-group="${esc(g.id)}"><div class="kama-side-headrow"><button class="kama-side-head" type="button" aria-expanded="${g.shut ? 'false' : 'true'}" data-kama-side-group="${esc(g.id)}"><span>${esc(g.title)}</span>${kamaIcon('chevron-down')}</button>${g.tools ? `<span class="kama-side-tools">${g.tools}</span>` : ''}</div><nav class="kama-side-items" aria-label="${esc(g.title)}">${g.links.map(item).join('')}</nav></div>`;
  return `<aside class="kama-sidebar kama-side" id="kama-side" aria-label="${esc(s.menu)}"><a class="kama-side-brand" href="${esc(home)}"><span class="kama-brand-logo" aria-hidden="true">${esc(cfg.logo)}</span><span class="kama-brand-name"><small>${esc(admin ? s.sysAdmin : cfg.unit)}</small>${esc(cfg.name)}</span></a>${groups.map(group).join('')}</aside>`;
}

/**
 * 工作區型頂列左邊的路徑「系統名 / 目前空間 / …」（第十二節）：第一段是系統名（連 home）；系統管理第一段是「🔒 管理員」（連 adminHome，第九節）。
 * 最後一段是目前這頁。手機只顯示最後一段。crumbs 沒給就只有第一段。
 */
export function wsPathHtml(cfg: LayoutConfig, o: PageOptions): string {
  const admin = (o.crumbRoot ?? (o.area === 'admin' ? 'admin' : 'home')) === 'admin';
  const s = stringsOf(cfg, o);
  const root = admin ? { label: adminLabel(s), href: cfg.adminHome ?? cfg.home } : { label: cfg.name, href: cfg.home };
  const segs = o.crumbs ?? [];
  const li = (c: Crumb, last: boolean) => (last ? `<li aria-current="page">${esc(c.label)}</li>` : `<li>${c.href ? `<a href="${esc(c.href)}">${esc(c.label)}</a>` : esc(c.label)}</li>`);
  const all = [root, ...segs];
  return `<nav class="kama-wspath${admin ? ' kama-wspath-admin' : ''}" aria-label="${esc(s.whereAmI)}"><ol>${all.map((c, i) => li(c, i === all.length - 1)).join('')}</ol></nav>`;
}

/** 工作區型頂列：☰（手機才出現）＋路徑＋動作（搜尋、快速記錄）＋帳號區（鈴鐺、頭像名字、選單） */
export function wsTopbarHtml(cfg: LayoutConfig, o: PageOptions): string {
  const burger = `<button class="btn btn-light kama-sidebar-toggle" type="button" aria-label="${esc(stringsOf(cfg, o).openMenu)}" aria-controls="kama-side" aria-expanded="false" data-kama-side-toggle>${kamaIcon('menu')}</button>`;
  return `<header class="kama-topbar kama-ws-top">${burger}${wsPathHtml(cfg, o)}${o.actions ? `<div class="kama-ws-actions">${o.actions}</div>` : ''}${accountHtml(cfg, o)}</header>`;
}

/**
 * 頁內分頁（1.5.0，第十二節）：6 個以內全部顯示；超過時前 5 個直接顯示，其餘收進「更多 ▾」（目前所在的分頁在「更多」裡時，「更多」也標成目前）。
 * 目前分頁：照 path 比對（只看 ? 前面）；分頁只差在 ?、# 後面時（例如 #/space/a/notes），給 active＝那個分頁的完整 href。
 * extra：分頁右邊的動作（已處理好的 HTML，例如「編輯空間」），靠右放。
 */
export function subTabsHtml(tabs: NavLink[], path: string, opt: { limit?: number; label?: string; extra?: string; active?: string; lang?: string; strings?: Partial<Strings> } = {}): string {
  if (!tabs.length) return '';
  const s = stringsFor(opt.lang, opt.strings);
  const lim = opt.limit ?? SUBTAB_LIMIT;
  const on = opt.active === undefined ? activeHref(tabs, path) : null;
  const isOn = (t: NavLink) => (opt.active !== undefined ? t.href === opt.active : on !== null && t.href.split(/[?#]/)[0] === on);
  const show = tabs.length > lim + 1 ? tabs.slice(0, lim) : tabs;
  const rest = tabs.slice(show.length);
  const a = (t: NavLink, cls: string) => `<a class="${[cls, isOn(t) ? 'active' : ''].filter(Boolean).join(' ')}" href="${esc(t.href)}"${isOn(t) ? ' aria-current="page"' : ''}${linkAttrs(t)}>${icon(t)}<span>${label(t)}</span></a>`;
  const more = rest.length
    ? `<details class="kama-more${rest.some(isOn) ? ' active' : ''}"><summary>${esc(s.more)} ${kamaIcon('chevron-down')}</summary><div class="kama-more-menu">${rest.map((t) => a(t, '')).join('')}</div></details>`
    : '';
  return `<nav class="kama-subtabs" aria-label="${esc(opt.label ?? s.subTabs)}">${show.map((t) => a(t, 'kama-subtab')).join('')}${more}${opt.extra ? `<span class="kama-subtab-end">${opt.extra}</span>` : ''}</nav>`;
}

/** 整頁。登入頁是置中卡片；全螢幕頁只有內容；其他是頂列＋內容（1200px 寬、跟頂列切齊）＋底部連結區。 */
export function page(cfg: LayoutConfig, o: PageOptions): string {
  const cls = o.bodyClass ? ' ' + esc(o.bodyClass) : '';
  const s = stringsOf(cfg, o);
  if (o.area === 'auth') {
    const links = cfg.footLinks ?? [{ href: '/privacy', label: s.privacy }];
    return `${headHtml(cfg, o.title, o)}<body class="kama-auth${cls}"${lookAttrs(cfg, o)}><main class="card kama-auth-card"><div class="kama-logo" aria-hidden="true">${esc(cfg.logo)}</div>${alertsHtml(o)}${o.body}${o.rescue ? rescueLogin({ lang: o.lang ?? cfg.lang, strings: { ...cfg.strings, ...o.strings }, ...o.rescue }) : ''}<p class="kama-auth-foot"><span>${esc(cfg.name)}</span>${links.map((l) => `<a href="${esc(l.href)}"${linkAttrs(l)}>${esc(l.label)}</a>`).join('')}</p>${languagesFootHtml(cfg, o, s)}</main>${scripts(cfg)}</body></html>`;
  }
  if (o.area === 'full') return `${headHtml(cfg, o.title, o)}<body class="kama-app kama-full${cls}"${lookAttrs(cfg, o)}>${alertsHtml(o)}${o.body}${scripts(cfg)}</body></html>`;
  // 1.5.0 工作區型：左側欄＋（頂列路徑、內容、底部連結區）；登入了才有側欄
  if (o.shell === 'workspace' && o.user && o.area !== 'public')
    return `${headHtml(cfg, o.title, o)}<body class="kama-app kama-ws${o.area === 'admin' ? ' kama-admin' : ''}${cls}"${lookAttrs(cfg, o)}><div class="kama-shell">${sideHtml(cfg, o)}<div class="kama-main">${wsTopbarHtml(cfg, o)}<main class="kama-content">${withAside(cfg, o, alertsHtml(o) + o.body)}</main>${footerHtml(cfg, o)}</div></div>${scripts(cfg)}</body></html>`;
  return `${headHtml(cfg, o.title, o)}<body class="kama-app${o.area === 'admin' ? ' kama-admin' : ''}${cls}"${lookAttrs(cfg, o)}>${topbarHtml(cfg, o)}${o.area === 'public' ? '' : crumbsHtml(cfg, o)}<main class="kama-content">${withAside(cfg, o, alertsHtml(o) + o.body)}</main>${footerHtml(cfg, o)}${scripts(cfg)}</body></html>`;
}

// ---------- 頁面內容的共用元件 ----------

/**
 * 登入畫面最下面的「管理員救急登入」一行小字（1.1.0，規範第十節第 34 點、共用介面模式第九節）。
 * 一般使用者不會被誤導：不是大按鈕；點了才展開管理密碼欄（不用腳本，<details> 本身就會開關）。
 * page() 的登入頁給 rescue 就會自動放；自己組登入卡片的系統也可以直接呼叫。
 */
export function rescueLogin(o: RescueOptions): string {
  const s = stringsFor(o.lang, o.strings);
  const label = esc(o.label ?? s.rescue);
  if (o.href && !o.action) return `<p class="kama-rescue small mt-4 mb-0"><a class="text-body-secondary d-inline-block py-2" href="${esc(o.href)}">${label}</a></p>`;
  const open = o.open || o.error ? ' open' : '';
  const csrf = o.field ? `<input type="hidden" name="${esc(o.field)}" value="${esc(o.value ?? '')}">` : '';
  const err = o.error ? `<div class="alert alert-danger py-2 small" role="alert">${esc(o.error)}</div>` : '';
  return `<details class="kama-rescue small mt-4 text-start" id="rescue"${open}><summary class="text-body-secondary text-center py-2">${label}</summary>`
    + `<form method="post" action="${esc(o.action ?? '')}" class="mt-2"><p class="text-body-secondary mb-2">${esc(o.hint ?? s.rescueHint)}</p>${err}`
    + `<label class="form-label" for="kama-rescue-pw">${esc(s.adminPassword)}</label><input class="form-control" id="kama-rescue-pw" name="${esc(o.passwordName ?? 'password')}" type="password" autocomplete="current-password" required maxlength="512">${csrf}`
    + `<button class="btn btn-outline-secondary mt-3" type="submit">${esc(s.rescueSubmit)}</button></form></details>`;
}

/** 📘 操作教學（共用介面模式第三節第 11 點）：可展開的步驟；steps 是已處理好的 HTML（用 ext()、code 等組）。剛做完會用到的動作時傳 open。 */
export const howTo = (title: string, steps: string[], open = false) =>
  `<details class="kama-howto"${open ? ' open' : ''}><summary>📘 ${esc(title)}</summary><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol></details>`;

/** 連到別的網站：另開視窗＋↗（規範第十節第 13 點） */
export const ext = (href: string, text: string) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`;

/** 程式字型的變數名稱 */
export const code = (s: string) => `<code>${esc(s)}</code>`;

/**
 * LINE 加好友按鈕（規範第十節第 13 點）：平常不另開（交給 LINE App）；
 * 頁面上有一次性資料（例如綁定驗證碼）時傳 oneTime: true → 另開視窗，並在旁邊放 QR code（qrSvg 由各系統產生、已是安全的 SVG）。
 */
export function lineAddFriend(o: { url: string; label?: string; oneTime?: boolean; qrSvg?: string; lineId?: string; lang?: string; strings?: Partial<Strings> }): string {
  const s = stringsFor(o.lang, o.strings);
  if (!/^https:\/\/(line\.me|lin\.ee)\//.test(o.url)) throw Error('LINE 加好友網址要是 https://line.me/… 或 https://lin.ee/…');
  const a = `<a class="btn btn-line kama-line-add" href="${esc(o.url)}"${o.oneTime ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(o.label ?? s.lineAdd)}${o.oneTime ? ' ↗' : ''}</a>`;
  if (!o.oneTime) return a;
  return `<div class="kama-line-box">${a}${o.qrSvg ? `<div class="kama-line-qr" aria-label="${esc(s.lineQr)}">${o.qrSvg}</div>` : ''}${o.lineId ? `<small>${esc(s.lineId)}${esc(o.lineId)}</small>` : ''}<small>${esc(s.lineKeep)}</small></div>`;
}

/** 頁首一行淡色提醒（第三節第 7 點）：tone info（淡藍）或 warn（淡橘）；html 已處理好 */
export const notice = (html: string, tone: 'info' | 'warn' = 'info') => `<p class="kama-notice kama-notice-${tone}">${html}</p>`;

// ---------- 管理清單：左邊兩層列表、右邊編輯（第三節第 10 點） ----------

export interface ListItem {
  href: string;
  label: string;
  /** 小標籤（狀態），例如「待審」 */
  tag?: string;
  /** 正在編輯的那筆 */
  on?: boolean;
  /** 停用或已刪的（淡色、刪除線） */
  off?: boolean;
}
export interface ListGroup {
  id: string;
  title: string;
  items: ListItem[];
  /** 待處理數（旁邊顯示） */
  pending?: number;
  /** 「＋ 新增○○」 */
  add?: { href: string; label: string };
  /** 強制展開（沒給就：有正在編輯的那筆就展開） */
  open?: boolean;
}
export interface SplitOptions {
  groups: ListGroup[];
  /** 右邊內容（已處理好的 HTML） */
  detail: string;
  /** 有選項目（手機上只顯示右邊、上面有「‹ 回列表」） */
  selected: boolean;
  /** 列表上方搜尋（GET 表單）；q 是目前的字 */
  search?: { action: string; name?: string; q?: string; placeholder?: string };
  /** 手機「‹ 回列表」連到哪（預設 search.action 或 #） */
  backHref?: string;
  /** 列表最下面的額外 HTML（例如新增分類） */
  listFoot?: string;
  /** 列表標題 */
  title?: string;
  /** 1.6.0：語言 */
  lang?: string;
  strings?: Partial<Strings>;
}

export function splitList(o: SplitOptions): string {
  const T = stringsFor(o.lang, o.strings);
  const s = o.search;
  const q = s?.q?.trim() ?? '';
  const search = s
    ? `<form class="kama-tree-search" method="get" action="${esc(s.action)}" role="search"><input class="form-control" type="search" name="${esc(s.name ?? 'q')}" value="${esc(q)}" placeholder="${esc(s.placeholder ?? T.searchPh)}" aria-label="${esc(T.search)}">${q ? `<a class="btn btn-light" href="${esc(s.action)}">${esc(T.clear)}</a>` : ''}<button class="btn btn-light">${esc(T.search)}</button></form>`
    : '';
  const groups = o.groups
    .map((g) => {
      const open = g.open ?? (g.items.some((i) => i.on) || !!q);
      return `<details class="kama-tree-group"${open ? ' open' : ''} data-group="${esc(g.id)}"><summary><span class="kama-tree-gname">${esc(g.title)}</span><span class="kama-tree-count">${g.items.length}${g.pending ? `<span class="kama-tree-pending">${esc(T.pendingN(g.pending))}</span>` : ''}</span></summary><div class="kama-tree-list">${g.items
        .map((i) => `<a class="kama-tree-item${i.on ? ' on' : ''}${i.off ? ' off' : ''}" href="${esc(i.href)}"${i.on ? ' aria-current="page"' : ''}><span>${esc(i.label)}</span>${i.tag ? `<span class="badge kama-tree-tag">${esc(i.tag)}</span>` : ''}</a>`)
        .join('')}${g.add ? `<a class="kama-tree-add" href="${esc(g.add.href)}">＋ ${esc(g.add.label)}</a>` : ''}</div></details>`;
    })
    .join('');
  const back = `<a class="btn btn-light kama-split-back" href="${esc(o.backHref ?? s?.action ?? '#')}">${esc(T.backToList)}</a>`;
  return `<div class="kama-split${o.selected ? ' sel' : ''}"><aside class="card kama-tree" aria-label="${esc(o.title ?? T.list)}">${o.title ? `<h2 class="kama-tree-title">${esc(o.title)}</h2>` : ''}${search}<div class="kama-tree-scroll">${groups || `<p class="text-secondary small m-2">${esc(T.noData)}</p>`}</div>${o.listFoot ?? ''}</aside><section class="kama-split-detail">${o.selected ? back : ''}${o.detail}</section></div>`;
}

/** 管理清單右邊表單底下的按鈕列：「儲存並到下一筆」（主要）、「儲存」；新增頁「新增並再新增一筆」 */
export function saveButtons(o: { next?: boolean; isNew?: boolean; extra?: string; lang?: string; strings?: Partial<Strings> }): string {
  const s = stringsFor(o.lang, o.strings);
  return `<div class="kama-save-row">${o.isNew ? `<button class="btn btn-primary" name="then" value="again">${esc(s.addAgain)}</button><button class="btn btn-light" name="then" value="stay">${esc(s.add)}</button>` : `${o.next !== false ? `<button class="btn btn-primary" name="then" value="next">${esc(s.saveNext)}</button>` : ''}<button class="btn ${o.next !== false ? 'btn-light' : 'btn-primary'}" name="then" value="stay">${esc(s.save)}</button>`}${o.extra ?? ''}</div>`;
}
