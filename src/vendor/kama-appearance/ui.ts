/**
 * 後台「外觀」頁的 HTML（不綁框架；系統自己包進後台外框、自己檢查權限）。
 * 1.3.0（#A1-102，使用者 12-22）：整頁 100% 寬；左邊預覽用滿一欄、右邊控制面板（可收起、滑開）；
 * 面板最上面三個分頁：①使用模板 ②自己定義（規格＋風格分步折疊，每項顯示目前選擇） ③編寫 CSS。資料表與存檔方式不變。
 * 1.4.11（使用者 12-26 00:13～00:20）：套用的是模板時一律開在「1. 使用模板」（原本自己另存的模板套用後會開在「2. 自己定義」）；
 *        自定義模板的卡片多「繼續編輯」（帶到「自己定義」，按「更新模板」存回同一款）；直接點「2. 自己定義」時從預設值開始。
 * 1.4.2：選中的色票色點縮小、外圈畫在原本範圍內，格子內距加大（使用者 12-22 22:26）。
 * 1.4.3：樣板卡片的四個色點改回一排（1.4.1 主色色票也叫 .apr-sw，蓋掉了樣板卡片的樣式，色點變成直排又多一個框；使用者 12-23 16:51「可以改成橫式嗎」），樣板卡片的改名 .apr-tsw；
 *        這一頁只有內容區 100% 寬，頁尾照其他頁 1200px 置中，跟頂列對齊（使用者 12-23 16:51「這一頁沒置中」）。
 * 1.4.1（#A-99）：「顏色」那一步重做：主色色票看得出選了哪顆、背景跟主色改大卡片＋迷你頁面、頁面底色等收進「進階」。
 * 1.4.0（#A1-113、#A2-9）：「外框與留白」下面加「四周留白」滑桿（0～64px）、「版式」下面加「右欄（三欄式）」；外層色照樣板算（core.insetOuter）。
 * 1.3.2（使用者 12-22 12:43「編排版面都浪費很多空間」）：整頁改緊湊：分頁不寫副標、說明縮成一句、規格卡片兩欄、樣板卡片矮一半、底部按鈕一列（另存收進「另存…」）、手機預覽框 44%。
 * 1.3.1 另含（使用者 12-22 12:29「之前討論好的架構比較好」）：「規格」五題照網站風格調查工具：大卡片＋示意圖＋說明；工具有、共用版面沒做的選項列出來但不能選。
 * 1.3.1（#A1-110）：主色色票點擊範圍加大到 44px；樣板卡片三顆按鈕「預覽／套用／複製」；不再滑過就換預覽，預覽中的卡片有虛線框＋「預覽中」，預覽框上方有「回到現在的樣子」。
 */
import {
  AP_DEFAULT, BASE_TOKENS, BTN_COLORS, BTN_FX, CUSTOM_CSS_MAX, DEPTHS, FIELD_LABELS, FONTS, FONT_SIZES, FORMS, FORM_MAP, GLOSSES, LINES, LINE_COLORS, PATTERNS, RADIUS, SWATCHES, TONES,
  contrastChecks, resolve, sampleStyle, type Current, type Template, type Tokens,
  LOOK_DEFAULT, LOOK_FIELDS, lookFields, parseLook, type Look, type LookKey, type LookSupport, LOCKED_PRESET } from './core.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 預覽按鈕的線條圖示（內建 SVG，不用另外載圖示字型） */
export type PreviewIcon = 'house' | 'list' | 'page' | 'grid' | 'desktop' | 'mobile';
export interface PreviewPage { label: string; url: string; icon?: PreviewIcon }
const ICONS: Record<PreviewIcon, string> = {
  house: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  page: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>',
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  desktop: '<path d="M3 4h18v12H3z"/><path d="M8 20h8M12 16v4"/>',
  mobile: '<path d="M7 2h10v20H7z"/><path d="M11 18h2"/>',
};
/** 1.4.10 「已隱藏」分類的圖示：Font Awesome Free 6.7.2 實心 eye-slash（https://fontawesome.com，圖示授權 CC BY 4.0：https://fontawesome.com/license/free） */
/** Font Awesome Free 6.7.2 實心 lock（CC BY 4.0） */
const LOCK = '<svg class="apr-fa" viewBox="0 0 448 512" aria-hidden="true" focusable="false"><path fill="currentColor" d="M144 144l0 48 160 0 0-48c0-44.2-35.8-80-80-80s-80 35.8-80 80zM80 192l0-48C80 64.500 144.500 0 224 0s144 64.500 144 144l0 48 16 0c35.300 0 64 28.700 64 64l0 192c0 35.300-28.700 64-64 64L64 512c-35.300 0-64-28.700-64-64L0 256c0-35.300 28.700-64 64-64l16 0z"/></svg>';
const EYE_SLASH = '<svg class="apr-fa" viewBox="0 0 640 512" aria-hidden="true" focusable="false"><path fill="currentColor" d="M38.8 5.1C28.4-3.1 13.3-1.2 5.1 9.2S-1.2 34.7 9.2 42.9l592 464c10.4 8.2 25.5 6.3 33.7-4.1s6.3-25.5-4.1-33.7L525.6 386.7c39.6-40.6 66.4-86.1 79.9-118.4c3.3-7.9 3.3-16.7 0-24.6c-14.9-35.7-46.2-87.7-93-131.1C465.5 68.8 400.8 32 320 32c-68.2 0-125 26.3-169.3 60.8L38.8 5.1zM223.1 149.5C248.6 126.2 282.7 112 320 112c79.5 0 144 64.5 144 144c0 24.9-6.3 48.3-17.4 68.7L408 294.5c8.4-19.3 10.6-41.4 4.8-63.3c-11.1-41.5-47.8-69.4-88.6-71.1c-5.8-.2-9.2 6.1-7.4 11.7c2.1 6.4 3.3 13.2 3.3 20.3c0 10.2-2.4 19.8-6.6 28.3l-90.3-70.8zM373 389.9c-16.4 6.5-34.3 10.1-53 10.1c-79.5 0-144-64.5-144-144c0-6.9 .5-13.6 1.4-20.2L83.1 161.5C60.3 191.2 44 220.8 34.5 243.7c-3.3 7.9-3.3 16.7 0 24.6c14.9 35.7 46.2 87.7 93 131.1C174.5 443.2 239.2 480 320 480c47.8 0 89.9-12.9 126.2-32.5L373 389.9z"/></svg>';
const icon = (k: PreviewIcon | undefined) => `<svg class="apr-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[k ?? 'page'] ?? ICONS.page}</svg>`;

/** 1.3.1：「規格」照網站風格調查工具（使用者 12-20 確認的版本）的題目、名稱和說明。只換畫面上的字，存的值不變。
 *  soon＝工具裡有、共用版面還沒做的選項：照樣列出來，但不能選。 */
type LookCard = { n: string; d: string; box?: Box[] };
type Box = [x: number, y: number, w: number, h: number, label: string, kind?: 'c' | 's' | 'bg'];
const HEAD: Box = [25, 2, 100, 10, '頁首'], FOOT: Box = [25, 46, 100, 10, '頁尾'];
const LOOK_UI: Record<LookKey, { t: string; d: string; opts: Record<string, LookCard>; soon?: Record<string, LookCard> }> = {
  frame: {
    t: '版式', d: '整個畫面怎麼分區：頁首、頁尾、側欄放哪裡。手機一律單欄，這題只決定電腦版。',
    opts: {
      top: { n: '上下式', d: '頁首＋內容＋頁尾。最單純，適合資料少的系統', box: [HEAD, [25, 15, 100, 28, '內容', 'c'], FOOT] },
      left: { n: '左側欄式', d: '頁首＋左側欄＋內容。側欄放選單，適合功能多的後台', box: [HEAD, [25, 15, 24, 28, '側欄', 's'], [52, 15, 73, 28, '內容', 'c'], FOOT] },
      'left-full': { n: '側欄全高式', d: '左側欄從最上面一路到底，品牌放在側欄裡。像儀表板', box: [[25, 2, 24, 54, '側欄', 's'], [52, 2, 73, 54, '內容', 'c']] },
      'right-full': { n: '右側欄全高式', d: '側欄全高式左右相反：選單放在右邊，從最上面一路到底', box: [[25, 2, 73, 54, '內容', 'c'], [101, 2, 24, 54, '側欄', 's']] },
    },
  },
  width: {
    t: '外框與留白', d: '整個系統有沒有外框？四周（上下左右）要不要留空白？留白讓畫面透氣，但會縮小可用範圍。',
    opts: {
      full: { n: '滿版', d: '沒有外框，內容貼齊畫面邊緣，空間最大', box: [[2, 2, 146, 54, '內容', 'c']] },
      '1200': { n: '限寬置中 1200px（現況）', d: '內容最寬 1200px 置中，上下貼齊，只有左右露出淺灰底', box: [[2, 2, 146, 54, '', 'bg'], [35, 2, 80, 54, '內容', 'c']] },
      '1440': { n: '限寬置中 1440px', d: '一樣置中，但內容可以寬到 1440px，大螢幕放得比較多', box: [[2, 2, 146, 54, '', 'bg'], [22, 2, 106, 54, '內容', 'c']] },
    },
  },
  density: {
    t: '元件間距與頁面留白', d: '卡片和卡片之間、區塊和區塊之間、頁面四周留多少空間。',
    opts: { compact: { n: '緊湊', d: '區塊貼得近，一頁看很多' }, standard: { n: '標準', d: '一般' }, roomy: { n: '寬鬆', d: '區塊分得開，閱讀輕鬆' }, wide: { n: '很寬', d: '大量留白，安靜、高級' } },
  },
  nav: {
    t: '選單「選中」的樣子', d: '讓人一眼知道我現在在哪裡。選一種標示方式。',
    opts: { bg: { n: '底色不同', d: '選中的項目換成另一個底色' }, bar: { n: '前面多一個色塊', d: '選中的項目前面多一條色塊' }, join: { n: '和內容頁相連', d: '選中的那格和內容區連成一片' }, text: { n: '只改文字顏色', d: '沒有底色，選中的文字變色加粗' }, mark: { n: '多一個符號', d: '選中的項目前面多一個符號' }, line: { n: '加底線', d: '選中的文字下面有一條線' } },
  },
  // 1.4.0：這兩題不自己一步，接在「版式」「外框與留白」那一步下面（照調查工具的架構）
  inset: { t: '四周留白', d: '外層淡色底、內容收在圓角面板裡。0 是不留（現況）；手機最多 12px。', opts: {} },
  aside: {
    t: '右欄（三欄式）', d: '內容右邊多一欄放摘要、通知、快速動作；只有有右欄的頁才會顯示，內容區太窄時放到內容下面。',
    opts: {
      off: { n: '不要右欄', d: '內容一欄（現況）', box: [HEAD, [25, 15, 100, 28, '內容', 'c'], FOOT] },
      on: { n: '三欄式', d: '左邊選單、中間內容、右邊資訊', box: [HEAD, [25, 15, 20, 28, '側欄', 's'], [48, 15, 54, 28, '內容', 'c'], [105, 15, 20, 28, '右欄', 's'], FOOT] },
    },
  },
  navIcons: {
    t: '選單項目要不要圖示', d: '每個選單項目前面要不要放圖示。圖示一定會配文字。',
    opts: { off: { n: '只有文字', d: '最簡潔' }, on: { n: '圖示加文字', d: '好認，占一點寬度' } },
  },
};
const wire = (box: Box[]) => `<svg class="apr-wire" viewBox="0 0 150 58" aria-hidden="true">${box.map(([x, y, w, h, t, k]) =>
  `<rect class="${k ?? 'h'}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${k === 'c' && y > 5 && x > 10 ? 3 : 1.5}"/>${t ? `<text x="${x + w / 2}" y="${y + h / 2 + 3}">${esc(t)}</text>` : ''}`).join('')}</svg>`;
const lookName = (k: LookKey, v: string) => (k === 'inset' ? (v === '0' ? '不留白' : `四周 ${v}px`) : LOOK_UI[k].opts[v]?.n ?? (LOOK_FIELDS[k].opts as Record<string, string>)[v] ?? v);
/** 1.4.0 四周留白滑桿（0～64、每 4px；只出現系統登記過的範圍） */
function insetSlider(o: AppearancePageOptions, cur: string, dis: string) {
  const vals = lookOpts(o, 'inset').map(([v]) => Number(v)).sort((a, b) => a - b);
  if (vals.length < 2) return '';
  const step = vals.length > 1 ? vals[1]! - vals[0]! : 4, v = Number(cur);
  return `<div class="apr-sub"><b class="small">${esc(LOOK_UI.inset.t)}</b><p class="apr-note">${esc(LOOK_UI.inset.d)}</p>
<div class="apr-range">${wire([[2, 2, 146, 54, '', 'bg'], [14, 9, 122, 40, '內容', 'c']])}<input type="range" name="inset" min="${vals[0]}" max="${vals[vals.length - 1]}" step="${step}" value="${esc(String(v))}" aria-label="四周留白（px）" aria-valuetext="${v}px"${dis}><output class="apr-rv">${v}px</output></div></div>`;
}

export type AppearanceTab = 'template' | 'custom' | 'css';

export interface AppearancePageOptions {
  current: Current;
  templates: Template[];
  /** 表單防偽欄位 */
  csrf: { field: string; value: string };
  /** 送出網址（GET 也是這個網址；?edit=<樣板編號> 把樣板帶進編輯區） */
  action: string;
  /** 樣式檔網址（掛 appearanceCss 的那個，預設 /appearance.css；預覽和對比檢查用） */
  cssPath?: string;
  /** 預覽用的頁面（系統自己的使用者頁，例如 /groups）；會帶 ?ap=<設定值> 開在框裡 */
  previewUrl: string;
  /** 1.1.0：預覽可以選的頁面（1～3 個）；沒給就只用 previewUrl */
  previewUrls?: PreviewPage[];
  /** 1.1.0：模組內建的「元件總覽」網址（createAppearanceWeb 的 kitPath，預設 /appearance-kit） */
  kitUrl?: string;
  /** 沒有 appearance.edit 權限：只能看 */
  canEdit: boolean;
  /** 1.4.9：系統自己加的分頁（例如工作臺的「版面」），排在「自己定義」後面、「編寫 CSS」前面。
   *  id 只能小寫英數與連字號（不能是 template、custom、css）；html 由系統自己負責安全（模組原樣放進去，可以帶 <script>）。
   *  分頁內的腳本可用 window.aprPreview：{ frame（預覽框）, tab()（目前分頁）, go(url)（把預覽換到某一頁） }，
   *  並聽 document 的 apr:tab 事件（detail.tab）知道分頁換了 */
  extraTabs?: { id: string; label: string; title?: string; html: string }[];
  /** 1.4.8：已刪除的預設模板編號（store.deletedPresets()）。有給（空陣列也算）預設模板才出現「刪除此模板」；有刪過的會多一顆「還原預設模板」 */
  deletedPresets?: string[];
  /** 1.4.7：隱藏中的模板編號（store.hiddenTemplates()）。有給（空陣列也算）卡片才出現「隱藏」按鈕；沒給就沒有這個功能 */
  hiddenTemplates?: string[];
  /** 編輯區的起點（剛送出失敗時是送出的值） */
  draft?: Tokens;
  /** 1.4.11：正在「繼續編輯」的自定義模板（網址 ?edit=<編號>&same=1 時由系統給；draft 同時帶那一款的設定值）。
   *  有給時「2. 自己定義」上面會說明正在編輯哪一款，下面多一顆「更新模板」（送出 op=update、欄位 tpl＝編號） */
  editing?: { id: string; name: string };
  /** 1.3.0：結構設定的起點（剛送出失敗時是送出的值） */
  lookDraft?: Look;
  errors?: string[];
  /** 已完成的訊息（例如「已套用」） */
  done?: string | null;
  /** 第 3 層「編寫 CSS」：有 appearance.css 權限才給 true */
  canCss?: boolean;
  /** 輸入框裡要放的 CSS（剛預覽的草稿、送出失敗時送出的內容）；沒給就放目前套用中的 */
  cssText?: string;
  /** 剛按了「預覽」：預覽框顯示草稿 */
  cssPreview?: boolean;
  /** 第 3 層的錯誤（和上面的 errors 分開顯示在輸入框旁邊） */
  cssErrors?: string[];
  /** 1.2.0：系統登記的結構選項（layout 1.8.0 的 lookSupportOf(cfg)）。沒給或都沒登記：不顯示「規格」那幾步 */
  lookSupport?: LookSupport | null;
  /** 1.3.0：一打開在哪個分頁；沒給就自己判斷（剛預覽 CSS→編寫 CSS；有草稿或正在用自己定義的→自己定義；其他→使用模板）。網址 #apr-template／#apr-custom／#apr-css 優先 */
  tab?: AppearanceTab;
}

// 1.4.13：「預設」沒有自己的設定值，色點先放共用主題的預設色，頁面載入後由腳本換成這個系統主題檔實際的顏色
const THEME_DOTS = ['#ffffff', '#0f766e', '#ecf4f3', '#f5f6fa'];
const swatch = (t: Tokens | null) =>
  `<span class="apr-tsw"${t ? '' : ' data-theme-dots'} aria-hidden="true">${(t ? [t.topbar, t.primary, t.accent, t.bg] : THEME_DOTS).map((c) => `<i style="background:${esc(c)}"></i>`).join('')}</span>`;

const CSS = `<style>
/* 1.3.0：只有這一頁不吃 1200px 內容寬（其他頁照舊）。1.4.3：只放寬內容區，頁尾照舊 1200px 置中、跟頂列對齊 */
body:has(.apr-app) .kama-content, body.apr-wide .kama-content { --kama-content-max: 100%; }
.apr-app { --apr-ctl-w: clamp(360px, 28vw, 460px); --apr-top: calc(var(--kama-topbar-h, 64px) + .75rem); display: grid; gap: 1rem; grid-template-columns: minmax(0, 1fr) var(--apr-ctl-w); align-items: start; }
.apr-app.apr-hide { grid-template-columns: minmax(0, 1fr); }
.apr-app.apr-hide .apr-ctl { display: none; }
.apr-pv { position: sticky; top: var(--apr-top); height: calc(100vh - var(--apr-top) - .75rem); height: calc(100dvh - var(--apr-top) - .75rem); min-height: 420px; display: flex; flex-direction: column; gap: .5rem; min-width: 0; }
.apr-pvbar { display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: center; }
.apr-seg { display: inline-flex; border: 1px solid var(--kama-line); border-radius: var(--kama-radius); overflow: hidden; background: var(--kama-surface); }
.apr-seg button { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: .125rem; min-height: 48px; min-width: 4.25rem; padding: .25rem .625rem; font-size: .8125rem; font-weight: 600; color: var(--kama-ink); line-height: 1.15; }
.apr-seg button + button { border-left: 1px solid var(--kama-line); }
.apr-seg button[aria-pressed=true] { background: var(--kama-primary-subtle, #eeefff); color: var(--kama-primary-text, #3f42a8); box-shadow: inset 0 -3px 0 var(--kama-primary); }
.apr-seg button:disabled { opacity: .45; cursor: not-allowed; }
.apr-seg button:focus-visible { outline: 2px solid var(--kama-primary); outline-offset: -2px; }
.apr-ic { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.apr-pvnote { font-size: .8125rem; color: var(--kama-muted); flex: 1 1 12rem; min-width: 0; }
.apr-pvbox { position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden; border: 1px solid var(--kama-line); border-radius: var(--kama-radius-lg); background: repeating-linear-gradient(45deg, #eef0f5 0 8px, #f6f7fa 8px 16px); }
.apr-pvbox iframe { position: absolute; left: 0; top: 0; border: 0; background: #fff; transform-origin: 0 0; }
.apr-ctl { min-width: 0; display: flex; flex-direction: column; gap: .75rem; background: var(--kama-surface); border: 1px solid var(--kama-line); border-radius: var(--kama-radius-lg); padding: .875rem; }
.apr-ctlh { display: flex; align-items: center; gap: .5rem; }
/* 1.4.10（使用者 12-25 21:50 標註圖）：「現在用的是」搬到「1. 使用模板」分頁裡；這一列只剩預覽頁面與裝置按鈕 */
.apr-tplh .apr-now { margin: 0; font-size: .8125rem; color: var(--kama-muted); }
/* 1.4.5：預覽按鈕在右邊面板頂端（≥992px）；收起面板或手機寬度時改在預覽上方 */
.apr-ctlh { flex-wrap: wrap; }
.apr-ctlsegs { display: flex; gap: .375rem; flex-wrap: wrap; }
.apr-ctlsegs .apr-seg button { min-height: 40px; flex-direction: row; gap: .375rem; }
.apr-seg-ico button { min-width: 44px; }
.apr-pvst { display: flex; flex-wrap: wrap; gap: .375rem .75rem; align-items: center; }
.apr-pvst[hidden] { display: none; }
@media (min-width: 992px) { .apr-app:not(.apr-hide) .apr-pvbar { display: none; } }
@media (max-width: 991.98px) { .apr-ctlsegs { display: none; } }
.apr-tplh .apr-now b { color: var(--kama-ink); }
@media (max-width: 991.98px) { .apr-ctlh { display: none; } }
/* 1.4.6（使用者 12-25 13:18 圖）：「收起編輯工具」改成貼在面板左邊的直式標籤，往下捲也一直在；手機寬度時是面板最上面的一顆橫的按鈕 */
/* 1.4.9：預覽頁面下拉（超過 3 個頁面時） */
.apr-pgsel { display: flex; align-items: center; gap: .5rem; margin: 0; flex: 1 1 10rem; min-width: 0; font-size: .8125rem; color: var(--kama-muted); }
.apr-pgsel span { flex: none; }
.apr-pgsel select { min-height: 40px; min-width: 0; }
.apr-seg[hidden] { display: none; }
.apr-hidewrap { display: flex; justify-content: flex-end; }
.apr-hidebtn { flex: none; cursor: pointer; font: inherit; font-size: .875rem; font-weight: 700; min-height: 44px; padding: .375rem .875rem; background: var(--kama-surface); color: var(--kama-ink); border: 1px solid var(--kama-line); border-radius: var(--kama-radius); }
.apr-hidebtn:hover { color: var(--kama-primary); border-color: var(--kama-primary); }
.apr-hidebtn:focus-visible { outline: 3px solid var(--kama-primary); outline-offset: 2px; }
@media (min-width: 992px) {
  .apr-hidewrap { position: sticky; top: calc(var(--apr-top) + .75rem); height: 0; margin-bottom: -.75rem; z-index: 5; display: block; }
  .apr-app:not(.apr-hide) { column-gap: calc(44px + .5rem); }
  .apr-hidebtn { position: absolute; top: 0; right: calc(100% + .625rem + 1px); writing-mode: vertical-rl; white-space: nowrap; letter-spacing: .1em; min-height: 0; min-width: 44px; padding: .875rem .5rem; border-right: 0; border-radius: var(--kama-radius) 0 0 var(--kama-radius); box-shadow: -2px 2px 8px rgba(15, 23, 42, .08); }
}
.apr-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .25rem; padding: .25rem; background: var(--kama-surface-2, #f7f8fc); border: 1px solid var(--kama-line); border-radius: var(--kama-radius); }
.apr-tabs button { all: unset; box-sizing: border-box; cursor: pointer; min-height: 48px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .125rem; border-radius: calc(var(--kama-radius) - 2px); font-weight: 700; font-size: .9375rem; color: var(--kama-ink); text-align: center; padding: .25rem; }
.apr-tabs button small { font-weight: 500; font-size: .75rem; color: var(--kama-muted); }
.apr-tabs button[aria-selected=true] { background: var(--kama-primary); color: var(--kama-on-primary, #fff); }
.apr-tabs button[aria-selected=true] small { color: inherit; opacity: .9; }
.apr-tabs button:focus-visible { outline: 2px solid var(--kama-primary); outline-offset: 2px; }
.apr-tab { display: grid; gap: .75rem; min-width: 0; }
.apr-lead { font-size: .8125rem; color: var(--kama-muted); margin: 0; }
.apr-cards { display: grid; gap: .625rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
/* 1.4.7：模板分類（預設｜自定義）與隱藏。沒有腳本時兩類都列出來、隱藏的也看得到（才按得到「取消隱藏」） */
.apr-tplh { display: grid; gap: .5rem; }
.apr-kinds { display: none; }
.apr-js .apr-kinds { display: flex; }
.apr-kinds button { flex: 1 1 0; flex-direction: row; min-height: 44px; min-width: 0; padding: .25rem .5rem; white-space: nowrap; }
/* 1.4.10（使用者 12-25 21:52 標註圖「眼睛的 icon 圈 6 圈」）：「已隱藏（N）」改成眼睛圖示＋圈起來的數字 */
.apr-kinds button.apr-kind-hid { flex: 0 0 auto; gap: .375rem; padding: .25rem .75rem; }
.apr-fa { width: 1.125rem; height: 1.125rem; flex: none; }
.apr-hidn { display: inline-flex; align-items: center; justify-content: center; min-width: 1.375rem; height: 1.375rem; padding: 0 .25rem; border: 1px solid currentColor; border-radius: 999px; font-size: .75rem; font-weight: 700; line-height: 1; }
/* 1.4.8：隱藏中的模板收在第三個分類「已隱藏」（原本是清單最下面的按鈕，找不到） */
.apr-cards[data-show=builtin] .apr-card[data-kind=own], .apr-cards[data-show=own] .apr-card[data-kind=builtin] { display: none; }
.apr-cards[data-show=builtin] .apr-card.apr-hid, .apr-cards[data-show=own] .apr-card.apr-hid, .apr-cards[data-show=hid] .apr-card:not(.apr-hid) { display: none; }
.apr-card .apr-lockb { display: inline-flex; align-items: center; gap: .25rem; background: var(--kama-surface-2, #f7f8fc); color: var(--kama-ink); border: 1px solid var(--kama-line); }
.apr-card .apr-lockb .apr-fa { width: .75rem; height: .75rem; }
.apr-card.apr-lock .apr-cn { flex-wrap: wrap; }
.apr-card.apr-lock .apr-cn > span { flex: none; }
.apr-card.apr-lock .apr-cnote { display: block; overflow: visible; white-space: normal; }
.apr-card.apr-hid { background: var(--kama-surface-2, #f7f8fc); border-style: dashed; }
.apr-card.apr-hid .apr-tsw, .apr-card.apr-hid .apr-cnote { opacity: .55; }
.apr-tplempty[hidden] { display: none; }
.apr-restore { display: flex; flex-wrap: wrap; gap: .5rem .75rem; align-items: center; margin: 0; }
.apr-restore .btn { min-height: 44px; }
.apr-restore[hidden] { display: none; }
.apr-card { display: flex; flex-direction: column; gap: .375rem; padding: .625rem; min-width: 0; border: 1px solid var(--kama-line); border-radius: var(--kama-radius); background: var(--kama-surface); }
.apr-card.apr-peek { border: 2px dashed var(--kama-primary); padding: calc(.625rem - 1px); }
.apr-card .apr-pkb { display: none; background: var(--kama-surface-2, #f7f8fc); color: var(--kama-primary-text, var(--kama-primary)); border: 1px dashed currentColor; }
.apr-card.apr-peek .apr-pkb { display: inline-block; }
.apr-card [data-peek][aria-pressed=true] { background: var(--kama-primary); border-color: var(--kama-primary); color: var(--kama-on-primary, #fff); }
.apr-card .apr-del { all: unset; box-sizing: border-box; cursor: pointer; font-size: .75rem; color: var(--bs-danger, #b42318); text-decoration: underline; min-height: 2rem; position: relative; display: inline-flex; align-items: center; align-self: flex-start; }
.apr-card .apr-del:focus-visible, .apr-pvreset:focus-visible { outline: 2px solid var(--kama-primary); outline-offset: 2px; }
.apr-card.on { outline: 2px solid var(--kama-primary); outline-offset: -2px; }
.apr-card .apr-cn { display: flex; align-items: center; gap: .25rem; font-weight: 700; font-size: .9375rem; min-width: 0; }
.apr-card .apr-cn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.apr-card .apr-cnote { font-size: .75rem; color: var(--kama-muted); line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.apr-card .apr-acts { display: grid; grid-template-columns: repeat(auto-fit, minmax(3rem, 1fr)); gap: .25rem; margin-top: auto; }
/* 1.4.8（使用者 12-25 15:07「按鈕太大了」）：按鈕看起來 32px 高；上下各多 6px 仍可點，可點範圍維持 44px */
.apr-card .apr-acts { row-gap: .75rem; margin-block: .375rem; }
.apr-card .apr-acts .btn { position: relative; min-width: 0; min-height: 2rem; padding: .125rem .25rem; font-size: .8125rem; line-height: 1.2; white-space: nowrap; }
.apr-card .apr-acts .btn::after, .apr-card .apr-acts .apr-del::after { content: ""; position: absolute; inset: -.375rem 0; }
.apr-card .apr-acts .apr-del { grid-column: 1 / -1; }
/* 1.4.11：自定義模板「刪除此模板」旁邊多「繼續編輯」，兩個排同一列 */
.apr-card .apr-acts .apr-more { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0 1rem; }
.apr-card .apr-edit { box-sizing: border-box; font-size: .75rem; color: var(--kama-primary); text-decoration: underline; min-height: 2rem; position: relative; display: inline-flex; align-items: center; }
.apr-card .apr-acts .apr-edit::after { content: ""; position: absolute; inset: -.375rem 0; }
.apr-card .apr-edit:focus-visible { outline: 2px solid var(--kama-primary); outline-offset: 2px; }
.apr-editing { margin: 0; padding: .5rem .625rem; border: 1px solid var(--kama-line); border-left: 3px solid var(--kama-primary); border-radius: var(--kama-radius); background: var(--kama-surface-2, #f7f8fc); font-size: .8125rem; line-height: 1.6; }
.apr-editing a { margin-left: .5rem; white-space: nowrap; }
/* 四顆（有「隱藏」）：卡片夠寬排一列，每顆至少 44px；不夠寬排 2×2，不要 3＋1 */
.apr-card { container-type: inline-size; }
.apr-card .apr-acts4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@container (min-width: 11.75rem) { .apr-card .apr-acts4 { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
/* 隱藏中的卡片第一顆是四個字的「取消隱藏」，一列四顆放不下，固定排 2×2 */
.apr-card.apr-hid .apr-acts4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
/* 1.4.7 修正：卡片裡的表單都是 display: contents，把刪除確認的 display: none 蓋掉了（確認一直顯示、每張卡片被撐高） */
.apr-card form.apr-confirm { display: none; }
.apr-card form.apr-confirm.open { display: flex; }
.apr-card .apr-acts form { display: contents; }
.apr-pvreset[hidden] { display: none !important; }
.apr-card form { margin: 0; display: contents; }
.apr-tsw { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.apr-tsw i { width: 22px; height: 22px; border-radius: 999px; border: 1px solid rgba(0,0,0,.12); }
.apr-grp { font-size: .75rem; font-weight: 800; letter-spacing: .08em; color: var(--kama-primary-text, #3f42a8); margin: .5rem .125rem 0; }
.apr-step { border: 1px solid var(--kama-line); border-radius: var(--kama-radius); background: var(--kama-surface); }
.apr-step + .apr-step { margin-top: .375rem; }
.apr-step > summary { display: flex; align-items: center; gap: .5rem; min-height: 48px; padding: .375rem .75rem; cursor: pointer; font-weight: 700; list-style: none; }
.apr-step > summary::-webkit-details-marker { display: none; }
.apr-step > summary::after { content: "▾"; flex: none; color: var(--kama-muted); }
.apr-step[open] > summary { background: var(--kama-primary-subtle, #eeefff); border-radius: var(--kama-radius) var(--kama-radius) 0 0; }
.apr-step[open] > summary::after { content: "▴"; }
.apr-step > summary .apr-n { flex: none; width: 1.5rem; height: 1.5rem; border-radius: 999px; background: var(--kama-surface-2, #f1f2f7); display: inline-flex; align-items: center; justify-content: center; font-size: .75rem; }
.apr-step > summary .v { margin-left: auto; font-weight: 500; font-size: .8125rem; color: var(--kama-muted); max-width: 55%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.apr-step > .apr-body { display: grid; gap: .75rem; padding: .75rem; }
.apr-fields { display: grid; gap: .75rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.apr-fields label, .apr-body > label { display: grid; gap: .25rem; font-size: .875rem; font-weight: 600; min-width: 0; }
.apr-color { display: flex; gap: .375rem; align-items: center; }
.apr-color input[type=color] { width: 44px; height: 44px; padding: 2px; flex: none; border-radius: var(--kama-radius-sm); }
.apr-color input[type=text] { min-width: 0; font-family: var(--kama-font-mono, monospace); }
/* 1.4.1 顏色那一步：分組、色票、背景大卡片 */
.apr-cg { display: grid; gap: .5rem; }
.apr-cg + .apr-cg { margin-top: .75rem; padding-top: .75rem; border-top: 1px solid var(--kama-line); }
.apr-cgt { font-size: 1rem; font-weight: 700; margin: 0; }
.apr-sws { display: grid; grid-template-columns: repeat(auto-fill, minmax(68px, 1fr)); gap: .375rem; }
.apr-sw { display: grid; justify-items: center; align-content: center; gap: .375rem; min-height: 72px; padding: .5rem .375rem; border: 1px solid var(--kama-line); border-radius: var(--kama-radius); background: var(--kama-surface); cursor: pointer; color: inherit; font-size: .75rem; line-height: 1.2; }
.apr-sw .apr-dot { width: 28px; height: 28px; transition: transform .12s; }
.apr-dot { display: inline-block; width: 22px; height: 22px; border-radius: 999px; background: var(--c); box-shadow: inset 0 0 0 1px rgba(0,0,0,.18); flex: none; }
.apr-sw[aria-checked=true] { border: 2px solid var(--kama-ink, #1f2533); padding: calc(.5rem - 1px) calc(.375rem - 1px); font-weight: 700; }
/* 1.4.2（使用者 12-22 22:26「四邊太緊湊，為什麼不是選取之後圈圈變小」）：選中時色點縮小，外圈畫在原本色點的範圍內，總大小不變、不貼邊 */
.apr-sw[aria-checked=true] .apr-dot { transform: scale(.72); box-shadow: inset 0 0 0 1px rgba(0,0,0,.18), 0 0 0 3px var(--kama-surface), 0 0 0 5.5px var(--c); }
.apr-sw[aria-checked=true] .apr-swn::before { content: '✓ '; }
.apr-sw:focus-visible, .apr-tc:has(input:focus-visible) { outline: 2px solid var(--kama-primary); outline-offset: 2px; }
.apr-pcur { display: flex; align-items: center; gap: .5rem; font-size: .875rem; }
.apr-own > summary, .apr-adv > summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; font-size: .875rem; }
.apr-adv > summary { font-size: inherit; }
.apr-own > summary, .apr-adv > summary { list-style: none; }
.apr-own > summary::-webkit-details-marker, .apr-adv > summary::-webkit-details-marker { display: none; }
.apr-own > summary::before, .apr-adv > summary::before { content: '▸'; display: inline-block; width: 1em; color: var(--kama-muted); transition: transform .15s; }
.apr-own[open] > summary::before, .apr-adv[open] > summary::before { transform: rotate(90deg); }
.apr-own > summary { color: var(--kama-primary-text, var(--kama-primary)); text-decoration: underline; text-underline-offset: 3px; }
.apr-adv > summary .apr-note { margin: 0; }
.apr-tcs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.apr-tc { position: relative; display: grid; gap: .375rem; padding: .5rem; border: 1px solid var(--kama-line); border-radius: var(--kama-radius); background: var(--kama-surface); cursor: pointer; min-width: 0; }
.apr-tc:has(input:checked) { border: 2px solid var(--kama-primary); padding: calc(.5rem - 1px); }
.apr-tc input { position: absolute; top: .5rem; right: .5rem; width: 1.125rem; height: 1.125rem; margin: 0; accent-color: var(--kama-primary); z-index: 1; }
.apr-tct { display: grid; gap: .125rem; }
.apr-tct .n { font-weight: 700; font-size: .875rem; }
.apr-tcd { font-size: .75rem; color: var(--kama-muted); line-height: 1.35; }
/* 迷你頁面：頂列＋兩張卡片（一張有按鈕）；顏色用 --p 算，跟著主色即時變 */
.apr-mini { --bg: #f5f6fa; --sf: #fff; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 10px 1fr; gap: 5px; height: 72px; padding: 5px; border-radius: 6px; background: var(--bg); box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); }
.apr-mini .t { grid-column: 1 / -1; border-radius: 3px; background: var(--sf); box-shadow: inset 0 0 0 1px rgba(0,0,0,.06); }
.apr-mini .c { display: grid; align-content: space-between; padding: 5px; border-radius: 4px; background: var(--sf); box-shadow: inset 0 0 0 1px rgba(0,0,0,.06); }
.apr-mini .c b { display: block; height: 4px; width: 70%; border-radius: 2px; background: #1f2533; opacity: .55; }
.apr-mini .c em { display: block; height: 10px; width: 60%; border-radius: 3px; background: var(--p); }
.apr-mini[data-tone=soft] { --bg: color-mix(in srgb, var(--p) 18%, #fff); --sf: color-mix(in srgb, var(--p) 7%, #fff); }
.apr-mini[data-tone=deep] { --bg: color-mix(in srgb, var(--p) 75%, #fff); --sf: color-mix(in srgb, var(--p) 10%, #fff); }
.apr-mini[data-tone=pop] { --bg: var(--p); --sf: #fff; }
.apr-opts { display: grid; gap: .375rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.apr-opt { display: flex; gap: .5rem; align-items: center; min-height: 44px; padding: .375rem .5rem; border: 1px solid var(--kama-line); border-radius: var(--kama-radius-sm); font-weight: 600; font-size: .875rem; cursor: pointer; min-width: 0; }
.apr-opt:has(input:checked) { outline: 2px solid var(--kama-primary); outline-offset: -2px; background: var(--kama-primary-subtle, #eeefff); }
.apr-opt:has(input:disabled) { cursor: default; }
.apr-opt input { flex: none; }
.apr-opt i { flex: none; display: block; width: 28px; height: 20px; }
.apr-opt svg { flex: none; width: 40px; height: 28px; fill: #9aa3b8; }
.apr-opt svg .c { fill: #dfe3ec; }
.apr-opt:has(input:checked) svg { fill: var(--kama-primary); }
.apr-opt:has(input:checked) svg .c { fill: var(--kama-primary-border, #d8daff); }
.apr-lcs { display: grid; gap: .5rem; grid-template-columns: minmax(0, 1fr); }
.apr-lcs.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.apr-lc { position: relative; display: grid; gap: .25rem; padding: .625rem 2.75rem .625rem .75rem; min-height: 44px; border: 1px solid var(--kama-line); border-radius: var(--kama-radius); background: var(--kama-surface); cursor: pointer; min-width: 0; }
.apr-lc:has(input:checked) { border: 2px solid var(--kama-primary); padding: calc(.625rem - 1px) calc(2.75rem - 1px) calc(.625rem - 1px) calc(.75rem - 1px); background: var(--kama-primary-subtle, #eeefff); }
.apr-lc:has(input:focus-visible) { outline: 2px solid var(--kama-primary); outline-offset: 2px; }
.apr-lc input { position: absolute; top: .75rem; right: .75rem; width: 1.375rem; height: 1.375rem; margin: 0; accent-color: var(--kama-primary); }
.apr-lc .apr-lct { display: flex; align-items: center; gap: .375rem; flex-wrap: wrap; font-weight: 700; font-size: .9375rem; }
.apr-lc .apr-lcd { font-size: .8125rem; color: var(--kama-muted); line-height: 1.45; }
.apr-lc.apr-off { cursor: not-allowed; background: var(--kama-surface-2, #f7f8fc); }
.apr-lc.apr-off .apr-wire, .apr-lc.apr-off .apr-lct .n, .apr-lc.apr-off .apr-lcd { opacity: .55; }
.apr-soon { background: transparent; color: var(--kama-muted); border: 1px dashed currentColor; font-weight: 600; }
.apr-wire { width: 100%; max-width: 220px; height: auto; justify-self: center; display: block; }
.apr-wire rect { stroke: #b9a98a; stroke-width: .8; fill: #fff8ec; }
.apr-wire rect.c { fill: #f6e4c4; }
.apr-wire rect.s { fill: #fff3df; }
.apr-wire rect.bg { fill: #e5e8ef; stroke: none; }
.apr-wire text { font-size: 6.5px; font-weight: 700; text-anchor: middle; fill: #4a3f2c; }
.apr-check { display: flex; gap: .5rem; align-items: center; min-height: 44px; font-weight: 600; font-size: .875rem; }
.apr-check input { width: 1.25rem; height: 1.25rem; flex: none; }
.apr-note { font-size: .8125rem; color: var(--kama-muted); margin: 0; }
.apr-contrast { list-style: none; margin: 0; padding: 0; display: grid; gap: .25rem; font-size: .8125rem; }
.apr-contrast li { display: flex; justify-content: space-between; gap: .5rem; }
.apr-contrast .bad { color: #b42318; font-weight: 700; }
.apr-bar { position: sticky; bottom: 0; z-index: 5; display: grid; gap: .5rem; padding: .75rem; margin: 0 -.875rem -.875rem; background: var(--kama-surface); border-top: 1px solid var(--kama-line); border-radius: 0 0 var(--kama-radius-lg) var(--kama-radius-lg); }
.apr-bar .apr-row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: end; }
.apr-bar .apr-row > .btn-primary { flex: 1 1 8rem; }
.apr-bar .apr-name { flex: 1 1 8rem; display: grid; gap: .125rem; font-size: .8125rem; font-weight: 600; min-width: 0; }
.apr-confirm { display: none; gap: .5rem; align-items: center; flex-wrap: wrap; padding: .5rem .75rem; border-radius: var(--kama-radius-sm); background: #fef3f2; color: #7a271a; font-size: .875rem; }
.apr-confirm.open { display: flex; }
.apr-css-text { font-family: var(--kama-font-mono, monospace); font-size: .875rem; min-height: 16rem; }
.apr-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.apr-btns .btn { flex: 1 1 6rem; }
.apr-show { position: fixed; right: 0; top: 50%; transform: translateY(-50%); z-index: 40; writing-mode: vertical-rl; border: 0; cursor: pointer; background: var(--kama-primary); color: var(--kama-on-primary, #fff); font: inherit; font-weight: 700; font-size: .875rem; padding: .875rem .5rem; border-radius: var(--kama-radius) 0 0 var(--kama-radius); box-shadow: -2px 2px 10px rgba(0,0,0,.2); min-width: 44px; }
.apr-show:focus-visible { outline: 3px solid var(--kama-ink); outline-offset: 2px; }
[hidden] { display: none !important; }
/* 1.3.2 緊湊（使用者 12-22 12:43「編排版面都浪費很多空間」）：同樣的東西用一半的高度 */
.apr-ctl { gap: .5rem; padding: .625rem; }
.apr-tabs { padding: .1875rem; }
.apr-tabs button { min-height: 44px; flex-direction: row; font-size: .875rem; }
.apr-tab { gap: .5rem; }
.apr-seg button { flex-direction: row; gap: .3125rem; min-height: 44px; min-width: 0; padding: .25rem .625rem; }
.apr-ic { width: 18px; height: 18px; }
.apr-pv { gap: .375rem; }
.apr-grp { margin: .25rem .125rem 0; }
.apr-step + .apr-step { margin-top: .25rem; }
.apr-step > summary { min-height: 44px; padding: .25rem .625rem; }
.apr-step > .apr-body { gap: .5rem; padding: .5rem .625rem .625rem; }
.apr-cards { gap: .375rem; }
.apr-card { gap: .25rem; padding: .5rem; }
.apr-card.apr-peek { padding: calc(.5rem - 1px); }
.apr-card .apr-cnote { -webkit-line-clamp: 1; }
.apr-tsw i { width: 16px; height: 16px; }
.apr-lcs { gap: .375rem; }
.apr-lcs.wire { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.apr-lcs:not(.wire) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.apr-lc { gap: .125rem; padding: .4375rem 2rem .4375rem .5rem; }
.apr-lc:has(input:checked) { padding: calc(.4375rem - 1px) calc(2rem - 1px) calc(.4375rem - 1px) calc(.5rem - 1px); }
.apr-lc input { top: .5rem; right: .5rem; width: 1.125rem; height: 1.125rem; }
.apr-lc .apr-lct { font-size: .875rem; gap: .25rem; }
.apr-lc .apr-lcd { font-size: .75rem; line-height: 1.35; }
.apr-lcs.wire .apr-lc { padding-right: .5rem; }
.apr-lcs.wire .apr-lc:has(input:checked) { padding-right: calc(.5rem - 1px); }
.apr-lcs.wire .apr-lct { padding-right: 1.5rem; }
.apr-wire { max-width: 132px; justify-self: start; }
.apr-sub { display: grid; gap: .375rem; padding-top: .5rem; border-top: 1px dashed var(--kama-line); }
.apr-range { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; gap: .625rem; align-items: center; }
.apr-range .apr-wire { max-width: 96px; }
.apr-range input[type=range] { width: 100%; min-height: 44px; accent-color: var(--kama-primary); }
.apr-rv { min-width: 3.25rem; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
.apr-soon { font-size: .6875rem; padding: .125rem .3125rem; }
.apr-bar { gap: .375rem; padding: .5rem .625rem; margin: 0 -.625rem -.625rem; }
.apr-bar .apr-row > .btn { min-height: 44px; }
@media (max-width: 991.98px) {
  .apr-app { grid-template-columns: minmax(0, 1fr); }
  .apr-pv { position: static; height: auto; min-height: 0; }
  .apr-pvbox { flex: none; height: 44vh; height: 44dvh; min-height: 280px; }
  .apr-app.apr-hide .apr-pvbox { height: calc(100dvh - var(--apr-top) - 6rem); }
  .apr-show { top: auto; bottom: calc(1rem + env(safe-area-inset-bottom, 0px) + var(--kama-tabbar-h, 0px)); transform: none; writing-mode: horizontal-tb; padding: .625rem 1rem; }
}
@media (max-width: 575.98px) {
  .apr-cards { grid-template-columns: minmax(0, 1fr); }
  .apr-fields { grid-template-columns: minmax(0, 1fr); }
  .apr-seg button { min-width: 3.5rem; padding: .25rem .5rem; }
}
</style>`;

function contrastList(t: Tokens) {
  return contrastChecks(t).map((c) => `<li class="${c.ok ? '' : 'bad'}"><span>${esc(c.label)}</span><span>${c.value}:1 ${c.ok ? '✓' : '✗ 不夠'}</span></li>`).join('');
}

const colorField = (k: keyof Tokens, v: string, dis: string) =>
  `<label>${esc(FIELD_LABELS[k])}<span class="apr-color"><input type="color" value="${esc(v)}" data-for="${k}" aria-label="${esc(FIELD_LABELS[k])}（選色）"${dis}><input class="form-control" name="${k}" value="${esc(v)}" pattern="#[0-9a-fA-F]{6}" maxlength="7" required${dis}></span></label>`;
const selectField = (k: keyof Tokens, v: string, opts: Record<string, string>, dis: string, extra = '') =>
  `<label${extra}>${esc(FIELD_LABELS[k])}<select class="form-select" name="${k}"${dis}>${Object.entries(opts).map(([id, label]) => `<option value="${esc(id)}"${id === v ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label>`;
const checkField = (k: keyof Tokens, on: boolean, label: string, dis: string) =>
  `<label class="apr-check"><input type="checkbox" name="${k}"${on ? ' checked' : ''}${dis}> ${esc(label)}</label>`;
/** 1.4.1（#A-99，使用者 12-22 16:58「很擠，很醜」）：「顏色」那一步分三組——主色（色票看得出選了哪顆＋名稱色碼）、
 *  背景跟主色（大卡片，各放一個用目前主色畫的迷你頁面）、進階（頁面底色、卡片底色…預設收起） */
const swName = (hex: string) => { const s0 = SWATCHES.find((x) => x.hex.toLowerCase() === hex.toLowerCase()); return s0 ? `${s0.name} ${hex.toLowerCase()}` : hex.toLowerCase(); };
const TONE_NOTE: Record<string, string> = { off: '頁面淡灰、卡片白色，主色只在按鈕和重點', soft: '整頁帶一點主色，卡片很淡的主色', deep: '整頁濃的主色，卡片淡色', pop: '整頁就是主色，卡片白色' };
function colorStep(d: Tokens, r: { primary: string; tone: string; bg: string; surface: string; ink: string; topbar: string }, dis: string) {
  const cur = d.primary.toLowerCase();
  // 1.4.6：四種「背景跟主色」都能自己指定；沒指定時欄位顯示自動算出來的顏色
  const own = r.tone !== 'off' && d.ownColors === true;
  const shown = r.tone === 'off' || own ? d : r;
  const sw = SWATCHES.map((x) => { const on = x.hex.toLowerCase() === cur; return `<button type="button" class="apr-sw" role="radio" aria-checked="${on}" data-swatch="${esc(x.hex)}" style="--c:${esc(x.hex)}" aria-label="${esc(x.name)} ${esc(x.hex)}"${dis}><span class="apr-dot" aria-hidden="true"></span><span class="apr-swn">${esc(x.name)}</span></button>`; }).join('');
  const tones = Object.entries(TONES).map(([id, label]) => `<label class="apr-tc"><input type="radio" name="tone" value="${esc(id)}"${id === r.tone ? ' checked' : ''}${dis}><span class="apr-mini" data-tone="${esc(id)}" aria-hidden="true"><i class="t"></i><i class="c"><b></b><em></em></i><i class="c"><b></b></i></span><span class="apr-tct"><span class="n">${esc(label)}</span><span class="apr-tcd">${esc(TONE_NOTE[id] ?? '')}</span></span></label>`).join('');
  return `<section class="apr-cg"><h3 class="apr-cgt">主色</h3><p class="apr-note">按鈕、連結、選中的地方用這個顏色。</p>
<div class="apr-sws" role="radiogroup" aria-label="現成主色">${sw}</div>
<div class="apr-pcur"><span class="apr-dot" id="apr-pdot" style="--c:${esc(cur)}" aria-hidden="true"></span><span>現在：<b id="apr-pname">${esc(swName(cur))}</b></span></div>
<details class="apr-own"><summary>自己挑別的顏色</summary>${colorField('primary', d.primary, dis)}</details></section>
<section class="apr-cg"><h3 class="apr-cgt">背景跟主色</h3><p class="apr-note">整頁和卡片要不要帶主色。小圖是用現在的主色畫的。</p>
<div class="apr-tcs" role="radiogroup" aria-label="背景跟主色" id="apr-tcs" style="--p:${esc(cur)}">${tones}</div></section>
<details class="apr-cg apr-adv"${own ? ' open' : ''}><summary><span class="apr-cgt">進階</span><span class="apr-note">自訂頁面底色、卡片底色、文字與頂列顏色</span></summary>
<p class="apr-note" id="apr-tone-note"${r.tone === 'off' ? ' hidden' : ''}>此四個顏色預設依主色自動計算；修改任一項後，即採用指定的顏色。</p>
<input type="hidden" name="ownColors" value="${own ? '1' : ''}">
<div class="apr-fields" id="apr-tone-colors" data-base="${esc(JSON.stringify({ bg: BASE_TOKENS.bg, surface: BASE_TOKENS.surface, ink: BASE_TOKENS.ink, topbar: BASE_TOKENS.topbar }))}"${shown === d ? '' : ` data-off="${esc(JSON.stringify({ bg: d.bg, surface: d.surface, ink: d.ink, topbar: d.topbar }))}"`}>${colorField('bg', shown.bg, dis)}${colorField('surface', shown.surface, dis)}${colorField('ink', shown.ink, dis)}${colorField('topbar', shown.topbar, dis)}</div>
<div id="apr-own-reset"${own ? '' : ' hidden'}><button type="button" class="btn btn-outline-secondary btn-sm" data-own-reset${dis}>恢復依主色自動計算</button></div></details>
<section class="apr-cg"><h3 class="apr-cgt">文字看不看得清楚</h3><p class="apr-note">每一組要 4.5:1 以上才能套用。</p><ul class="apr-contrast" id="apr-contrast">${contrastList(d)}</ul></section>`;
}
/** 每個選項左邊有小樣品；樣品只反映顏色和造型 */
function radios(k: keyof Tokens, v: string, opts: Record<string, string>, base0: Tokens, dis: string) {
  // 「風格」的樣品要看這一款本身的樣子，不被細調裡填的值蓋掉
  const base: Tokens = k === 'form' ? { ...base0, line: undefined, lineColor: undefined, depth: undefined, gloss: undefined, double: undefined, btnFx: undefined } : base0;
  return `<div class="apr-opts" role="radiogroup" aria-label="${esc(FIELD_LABELS[k])}">${Object.entries(opts).map(([id, label]) =>
    `<label class="apr-opt"><input type="radio" name="${k}" value="${esc(id)}"${id === v ? ' checked' : ''}${dis}><i style="${esc(sampleStyle({ ...base, [k]: id } as Tokens))}"></i><span>${esc(label)}</span></label>`).join('')}</div>`;
}
const lookOpts = (o: AppearancePageOptions, k: LookKey) => Object.entries(LOOK_FIELDS[k].opts as Record<string, string>).filter(([v]) => o.lookSupport?.[k]?.includes(v));
function lookRadios(o: AppearancePageOptions, k: LookKey, cur: string, dis: string) {
  const u = LOOK_UI[k];
  const card = (v: string, c: LookCard, on: boolean, off: boolean) =>
    `<label class="apr-lc${off ? ' apr-off' : ''}">${c.box ? wire(c.box) : ''}<span class="apr-lct"><span class="n">${esc(c.n)}</span>${off ? '<span class="badge apr-soon" title="共用版面還沒做，做好就開放">還不能選</span>' : ''}</span><span class="apr-lcd">${esc(c.d)}</span>${off ? `<input type="radio" disabled aria-label="${esc(c.n)}（還不能選）">` : `<input type="radio" name="${k}" value="${esc(v)}"${on ? ' checked' : ''}${dis}>`}</label>`;
  const order = Object.keys(u.opts);
  const opts = lookOpts(o, k).sort(([a], [b]) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99).map(([v]) => card(v, u.opts[v] ?? { n: lookName(k, v), d: '' }, cur === v, false));
  const soon = Object.entries(u.soon ?? {}).map(([v, c]) => card(v, c, false, true));
  return `${k === 'aside' ? `<b class="small">${esc(u.t)}</b>` : ''}<p class="apr-note">${esc(u.d)}</p><div class="apr-lcs${u.opts[Object.keys(u.opts)[0]!]?.box ? ' wire' : ''}" role="radiogroup" aria-label="${esc(u.t)}">${opts.join('')}${soon.join('')}</div>`;
}

/** 一個分步：標題、編號、目前選擇（.v，畫面上會跟著改）、內容。data-sum＝摘要要讀的欄位 */
const step = (n: number, title: string, sum: string, names: string[], body: string, open = false) =>
  `<details class="apr-step" name="apr-step" data-sum="${esc(names.join(' '))}"${open ? ' open' : ''}><summary><span class="apr-n">${n}</span>${esc(title)}<span class="v">${esc(sum)}</span></summary><div class="apr-body">${body}</div></details>`;

/** 1.2.0：把結構設定編成網址參數 ?al=（base64url JSON） */
export function encodeLook(l: Record<string, unknown>) {
  const b = btoa(unescape(encodeURIComponent(JSON.stringify(l))));
  return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** 把設定值編成網址參數（base64url JSON） */
export function encodeTokens(t: Tokens) {
  const b = btoa(unescape(encodeURIComponent(JSON.stringify(t))));
  return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function templateTab(o: AppearancePageOptions, hidden: string) {
  // 1.4.7（使用者 12-25 13:58 圖）：分「預設模板｜自定義模板」兩類；每張卡片可以「隱藏」（要系統有給 hiddenTemplates）；
  // 修正：刪除確認原本一直顯示，把每張卡片都撐高出一大塊空白
  const canHide = o.canEdit && Array.isArray(o.hiddenTemplates);
  const hid = new Set(o.hiddenTemplates ?? []);
  // 1.4.12（使用者 12-26 14:56「後台有一個共用模板是預設不能改的要特別標出來」）：「預設」固定第一張，標「共用預設」，沒有隱藏、刪除
  const list = [...o.templates.filter((t) => t.id === LOCKED_PRESET), ...o.templates.filter((t) => t.id !== LOCKED_PRESET)];
  hid.delete(LOCKED_PRESET);
  const cards = list.map((t) => {
    const lock = t.builtin && t.id === LOCKED_PRESET;
    const on = t.id === o.current.templateId;
    const isHid = canHide && hid.has(t.id) && !on;
    const ask = `apr-ask-${esc(t.id)}`;
    // 1.4.8（使用者 12-25 15:08）：預設模板也能刪（系統有給 deletedPresets 才有；「預設」那一款不能刪）
    const canDel = o.canEdit && (!t.builtin || (Array.isArray(o.deletedPresets) && !lock));
    const peekBtn = `<button type="button" class="btn btn-sm btn-outline-secondary" data-peek aria-pressed="false" aria-label="預覽樣板「${esc(t.name)}」">預覽</button>`;
    const hideBtn = canHide && !on && !lock
      ? `<form method="post" action="${esc(o.action)}#apr-template">${hidden}<input type="hidden" name="op" value="${isHid ? 'unhide' : 'hide'}"><input type="hidden" name="id" value="${esc(t.id)}"><button class="btn btn-sm btn-light" aria-label="${isHid ? '取消隱藏' : '隱藏'}模板「${esc(t.name)}」">${isHid ? '取消隱藏' : '隱藏'}</button></form>`
      : '';
    // 1.4.11：自定義模板多「繼續編輯」（排在「刪除此模板」旁邊）：帶到「自己定義」，存回同一款
    const delBtn = `<button type="button" class="apr-del" data-ask="${ask}" aria-label="刪除模板「${esc(t.name)}」">刪除此模板</button>`;
    const acts = o.canEdit
      ? `${hideBtn}${peekBtn}<form method="post" action="${esc(o.action)}#apr-template">${hidden}<input type="hidden" name="op" value="apply"><input type="hidden" name="id" value="${esc(t.id)}"><button class="btn btn-sm ${on ? 'btn-outline-primary' : 'btn-primary'}"${on ? ' disabled' : ''} aria-label="${on ? '使用中' : `套用樣板「${esc(t.name)}」`}">${on ? '使用中' : '套用'}</button></form>
<a class="btn btn-sm btn-light" href="${esc(o.action)}?edit=${encodeURIComponent(t.id)}#apr-custom" title="以這款為基礎，帶到「自己定義」再改" aria-label="複製樣板「${esc(t.name)}」到自己定義">複製</a>
${canDel && !t.builtin ? `<span class="apr-more">${delBtn}<a class="apr-edit" href="${esc(o.action)}?edit=${encodeURIComponent(t.id)}&amp;same=1#apr-custom" aria-label="繼續編輯模板「${esc(t.name)}」">繼續編輯</a></span>` : canDel ? delBtn : ''}`
      : peekBtn;
    const confirm = canDel
      ? `<form method="post" action="${esc(o.action)}#apr-template" class="apr-confirm" id="${ask}">${hidden}<input type="hidden" name="op" value="delete"><input type="hidden" name="id" value="${esc(t.id)}"><span>確定要刪除模板「${esc(t.name)}」嗎？${t.builtin ? '刪除後可於「預設模板」下方點選「還原預設模板」復原。' : '刪除後無法復原。'}使用中的外觀不受影響。</span><button class="btn btn-sm btn-danger">刪除</button><button type="button" class="btn btn-sm btn-light" data-cancel="${ask}">取消</button></form>`
      : '';
    return `<div class="apr-card${on ? ' on' : ''}${isHid ? ' apr-hid' : ''}${lock ? ' apr-lock' : ''}" data-kind="${t.builtin ? 'builtin' : 'own'}" data-ap="${t.tokens ? esc(encodeTokens(t.tokens)) : AP_DEFAULT}" data-name="${esc(t.name)}" ><div class="apr-cn"><span>${esc(t.name)}</span>${lock ? `<span class="badge apr-lockb">${LOCK}共用預設</span>` : ''}${on ? '<span class="badge text-bg-primary">使用中</span>' : ''}${isHid ? '<span class="badge text-bg-secondary">已隱藏</span>' : ''}<span class="badge apr-pkb">預覽中</span></div>
${swatch(t.tokens)}${lock ? '<span class="apr-cnote">全系統共用的標準外觀，不能修改或刪除。</span>' : t.note ? `<span class="apr-cnote">${esc(t.note)}</span>` : '<span class="apr-cnote"></span>'}<div class="apr-acts${hideBtn ? ' apr-acts4' : ''}">${acts}</div>${confirm}</div>`;
  });
  // 剛另存完：直接開在「自定義模板」，馬上看得到新的那一張
  // 剛取消隱藏、而且還有隱藏中的：留在「已隱藏」，可以接著處理下一個
  const first = o.done && o.done.includes('另存') ? 'own' : o.done && o.done.includes('已取消隱藏') && [...hid].some((id) => id !== o.current.templateId && o.templates.some((t) => t.id === id)) ? 'hid' : '';
  return `<div class="apr-tab" role="tabpanel" id="apr-p-template" aria-labelledby="apr-tb-template">
<div class="apr-tplh"><p class="apr-now">現在用的是：<b>${esc(o.current.name)}</b>${o.current.templateId === 'custom' ? '（自己定義的）' : ''}</p><p class="apr-lead">預覽僅自己可見；模板僅變更顏色與風格，不變更規格。</p>
<div class="apr-seg apr-kinds" role="group" aria-label="模板分類"><button type="button" data-kind-tab="builtin" aria-pressed="false">預設模板</button><button type="button" data-kind-tab="own" aria-pressed="false">自定義模板</button>${canHide ? `<button type="button" class="apr-kind-hid" data-kind-tab="hid" aria-pressed="false" aria-label="已隱藏（${o.templates.filter((t) => hid.has(t.id) && t.id !== o.current.templateId).length}）" title="已隱藏">${EYE_SLASH}<span class="apr-hidn" data-hid-n aria-hidden="true">${o.templates.filter((t) => hid.has(t.id) && t.id !== o.current.templateId).length}</span></button>` : ''}</div></div>
<div class="apr-cards" id="apr-cards"${first ? ` data-first="${first}"` : ''}>${cards.join('')}</div>
<p class="apr-lead apr-tplempty" id="apr-tplempty" hidden></p>
${o.canEdit && o.deletedPresets?.length ? `<form method="post" action="${esc(o.action)}#apr-template" class="apr-restore" id="apr-restore">${hidden}<input type="hidden" name="op" value="restore_presets"><span class="apr-lead">已刪除 ${o.deletedPresets.length} 個預設模板。</span><button class="btn btn-sm btn-light">還原預設模板</button></form>` : ''}</div>`;
}

function customTab(o: AppearancePageOptions, hidden: string) {
  const dis = o.canEdit ? '' : ' disabled';
  // 1.4.11：直接點進「自己定義」時從預設值開始；只有目前外觀是沒存成模板的「自訂」才帶目前的設定
  const d: Tokens = o.draft ?? (o.current.templateId === 'custom' ? o.current.tokens : null) ?? BASE_TOKENS;
  const r = resolve(d);
  const keys = lookFields(o.lookSupport);
  const lk = { ...LOOK_DEFAULT, ...parseLook(o.current.look, o.lookSupport), ...parseLook(o.lookDraft, o.lookSupport) };
  const lab = (k: LookKey, v: string) => lookName(k, v);
  const withBase = (k: keyof Tokens, v: string, opts: Record<string, string>) => radios(k, v, opts, d, dis);
  let n = 0;
  const lookSteps: string[] = [];
  // 規格五題，順序照調查工具：版式、外框與留白、元件間距與頁面留白、選單「選中」的樣子、選單項目要不要圖示（系統沒登記的題目不出現）
  // 1.4.0：三欄式接在「版式」下面、四周留白接在「外框與留白」下面（照調查工具的架構；存的值是分開的）
  const extra: Partial<Record<LookKey, 'aside' | 'inset'>> = { frame: 'aside', width: 'inset' };
  for (const k of ['frame', 'width', 'density', 'nav', 'navIcons'] as const) {
    const x = extra[k], hasK = keys.includes(k), hasX = !!x && keys.includes(x);
    if (!hasK && !hasX) continue;
    const names = [...(hasK ? [k] : []), ...(hasX ? [x!] : [])];
    const body = (hasK ? lookRadios(o, k, lk[k], dis) : `<p class="apr-note">${esc(LOOK_UI[k].d)}</p>`) +
      (hasX ? `<div class="apr-sub">${x === 'inset' ? insetSlider(o, lk.inset, dis).replace(/^<div class="apr-sub">|<\/div>$/g, '') : lookRadios(o, 'aside', lk.aside, dis)}</div>` : '');
    lookSteps.push(step(++n, LOOK_UI[k].t, names.map((m) => lab(m, lk[m])).join('・'), names, body, !lookSteps.length));
  }
  const first = !lookSteps.length;
  const styleSteps = [
    step(++n, '顏色', `${swName(r.primary)}・${TONES[r.tone]}`, ['primary', 'tone'], colorStep(d, r, dis), first),
    step(++n, '風格', FORMS[r.form], ['form'], `${withBase('form', d.form ?? 'flat', FORMS)}<p class="apr-note">選了會一次帶出「細調」的線條、陰影、質感；想改再到細調改。</p>`),
    step(++n, '圓角', RADIUS[r.radius].label, ['radius'], withBase('radius', r.radius, Object.fromEntries(Object.entries(RADIUS).map(([k, v]) => [k, v.label])))),
    step(++n, '字型', FONTS[r.font].label, ['font'], selectField('font', d.font, Object.fromEntries(Object.entries(FONTS).map(([k, v]) => [k, v.label])), dis)),
    step(++n, '字級', FONT_SIZES[d.fontSize ?? 'standard'].label, ['fontSize'], `${selectField('fontSize', d.fontSize ?? 'standard', Object.fromEntries(Object.entries(FONT_SIZES).map(([k, v]) => [k, v.label])), dis)}<p class="apr-note">整個網站的字一起放大；模組不自己定字的大小。</p>`),
    step(++n, '細調', '想調再調', [], `<div class="apr-fields">
${selectField('line', r.line, LINES, dis)}
${selectField('lineColor', r.lineColor, LINE_COLORS, dis, r.line === 'none' ? ' id="apr-linecolor" hidden' : ' id="apr-linecolor"')}
${selectField('depth', r.depth, DEPTHS, dis)}
${selectField('gloss', r.gloss, GLOSSES, dis)}
${selectField('btnFx', r.btnFx, BTN_FX, dis)}
${selectField('btnColor', r.btnColor, BTN_COLORS, dis)}
${colorField('accent', d.accent, dis)}
${selectField('pattern', d.pattern, PATTERNS, dis)}
</div>
${checkField('double', r.double, '雙層外框', dis)}${checkField('btnSemantic', r.btnSemantic, '按鈕依意義上色（確認綠、刪除紅）', dis)}${checkField('illustrations', d.illustrations, '角落插圖（柔和色塊）', dis)}`),
  ];
  // 1.4.11：「繼續編輯」某一款自定義模板時，主按鈕是「更新模板」（存回同一款），「套用」退成次要
  const ed = o.canEdit && o.editing ? o.editing : null;
  const edLive = !!ed && o.current.templateId === ed.id;
  const edNote = ed ? `<p class="apr-editing" role="status">正在編輯「${esc(ed.name)}」${edLive ? '，更新後網站同步套用' : ''}。<a href="${esc(o.action)}#apr-template">取消編輯</a></p>` : '';
  const bar = o.canEdit
    ? `<div class="apr-bar"><div class="apr-row">${ed ? `<input type="hidden" name="tpl" value="${esc(ed.id)}"><button class="btn btn-primary" id="apr-update" formaction="${esc(o.action)}?op=update&amp;edit=${encodeURIComponent(ed.id)}&amp;same=1#apr-template" aria-label="更新模板「${esc(ed.name)}」">更新模板</button>` : ''}<button class="btn ${ed ? 'btn-outline-primary' : 'btn-primary'}" id="apr-apply">套用</button><button type="button" class="btn btn-outline-danger" data-ask="apr-ask-reset"${o.current.templateId === 'default' && !Object.keys(o.current.look ?? {}).length ? ' disabled' : ''}>回復預設</button><button type="button" class="btn btn-light" id="apr-saveopen" aria-controls="apr-saverow" aria-expanded="false">另存…</button></div>
<div class="apr-row" id="apr-saverow" hidden><label class="apr-name"><span class="visually-hidden">樣板名稱</span><input class="form-control" name="name" maxlength="20" placeholder="另存成樣板的名稱（只存顏色與風格）"></label><button class="btn btn-outline-primary" formaction="${esc(o.action)}?op=save#apr-template">存</button></div></div>`
    : '<p class="apr-note">你的角色只能看，不能改外觀。</p>';
  return `<div class="apr-tab" role="tabpanel" id="apr-p-custom" aria-labelledby="apr-tb-custom">
${edNote}
<form class="d-grid gap-0" method="post" action="${esc(o.action)}#apr-custom" id="apr-form">${hidden}<input type="hidden" name="op" value="apply_all"><input type="hidden" name="mode" value="custom"><input type="hidden" name="dirty_look" value=""><input type="hidden" name="dirty_tokens" value="">
${lookSteps.length ? `<div class="apr-grp">規格（只影響前台）</div><fieldset data-part="look">${lookSteps.join('')}</fieldset>` : ''}
<div class="apr-grp">風格</div><fieldset data-part="tokens"><input type="hidden" name="shadow" value="${esc(d.shadow ?? 'soft')}">${styleSteps.join('')}</fieldset>
${bar}
</form>
${o.canEdit ? `<form method="post" action="${esc(o.action)}#apr-custom" class="apr-confirm" id="apr-ask-reset">${hidden}<input type="hidden" name="op" value="reset"><span>回到系統原本的樣子？（顏色、風格、規格和自訂 CSS 都會清掉）</span><button class="btn btn-danger btn-sm">確定回復</button><button type="button" class="btn btn-light btn-sm" data-cancel="apr-ask-reset">取消</button></form>` : ''}
</div>`;
}

function cssTab(o: AppearancePageOptions, hidden: string) {
  const cur = o.current.customCss;
  if (!o.canCss) {
    return `<div class="apr-tab" role="tabpanel" id="apr-p-css" aria-labelledby="apr-tb-css"><p class="apr-lead">${cur ? '目前有套用自訂 CSS。' : '目前沒有自訂 CSS。'}只有能「編寫 CSS」的角色（預設只有最高管理者）可以改。</p></div>`;
  }
  const text = o.cssText ?? cur;
  const errs = o.cssErrors?.length ? `<div class="alert alert-warning mb-0" role="alert"><b>沒有存：</b><ul class="mb-0">${o.cssErrors.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  return `<div class="apr-tab" role="tabpanel" id="apr-p-css" aria-labelledby="apr-tb-css">
<p class="apr-lead">疊在樣板最後面，<b>前台全站都會套用</b>（系統管理畫面不變）。先「預覽」再「套用」。</p>
<details class="apr-step"><summary>可以寫什麼<span class="v">最多 ${CUSTOM_CSS_MAX} 字</span></summary><div class="apr-body"><ul class="small mb-0"><li>不能載入外部網址（<code>@import</code>、<code>http</code>、<code>//</code> 都不收）；<code>url()</code> 只能用本站路徑（<code>/</code> 開頭）或 <code>data:image</code>。</li><li>不能有 <code>&lt;</code>、反斜線、<code>javascript:</code>、<code>expression()</code>。</li></ul>
<p class="apr-note">把畫面弄壞了也沒關係：打開 <a href="${esc(o.action)}?safe=1#apr-css">${esc(o.action)}?safe=1</a>（這一頁不套自訂 CSS），再按「清除自訂 CSS」或「回復預設」。</p></div></details>
${errs}
<form method="post" action="${esc(o.action)}#apr-css" class="d-grid gap-2">${hidden}<input type="hidden" name="op" value="css_apply">
<label class="small fw-semibold" for="apr-css-text">自訂 CSS</label>
<textarea class="form-control apr-css-text" id="apr-css-text" name="css" rows="14" maxlength="${CUSTOM_CSS_MAX}" spellcheck="false" placeholder=".kama-content h1 { letter-spacing: .05em; }">${esc(text)}</textarea>
<div class="apr-btns"><button class="btn btn-outline-primary" formaction="${esc(o.action)}?op=css_preview#apr-css">預覽</button><button class="btn btn-primary">套用</button></div>
</form>
${o.cssPreview ? '<p class="apr-note">預覽框裡是草稿的樣子，只有你看得到。</p>' : ''}
${cur ? `<div><button type="button" class="btn btn-outline-danger btn-sm" data-ask="apr-ask-css">清除自訂 CSS</button>
<form method="post" action="${esc(o.action)}#apr-css" class="apr-confirm mt-2" id="apr-ask-css">${hidden}<input type="hidden" name="op" value="css_clear"><span>清除自訂 CSS？</span><button class="btn btn-danger btn-sm">確定清除</button><button type="button" class="btn btn-light btn-sm" data-cancel="apr-ask-css">取消</button></form></div>` : ''}
</div>`;
}

export function appearancePage(o: AppearancePageOptions): string {
  const cssPath = o.cssPath ?? '/appearance.css';
  const kitUrl = o.kitUrl ?? '/appearance-kit';
  const hidden = `<input type="hidden" name="${esc(o.csrf.field)}" value="${esc(o.csrf.value)}">`;
  const customOn = o.current.templateId === 'custom';
  const tab: AppearanceTab = o.tab ?? (o.cssPreview || o.cssErrors?.length ? 'css' : o.draft || o.errors?.length || o.lookDraft || o.editing || customOn ? 'custom' : 'template');
  const pages: PreviewPage[] = [...(o.previewUrls?.length ? o.previewUrls : [{ label: '使用者頁', url: o.previewUrl, icon: 'house' as PreviewIcon }]), { label: '元件總覽', url: kitUrl, icon: 'grid' }];
  // 1.4.11：直接點進「自己定義」時從預設值開始；只有目前外觀是沒存成模板的「自訂」才帶目前的設定
  const d: Tokens = o.draft ?? (o.current.templateId === 'custom' ? o.current.tokens : null) ?? BASE_TOKENS;
  const keys = lookFields(o.lookSupport);
  const lk = { ...parseLook(o.current.look, o.lookSupport), ...parseLook(o.lookDraft, o.lookSupport) };
  // 一打開的預覽：使用模板＝目前的樣子；自己定義＝編輯區的值；編寫 CSS＝剛預覽的草稿或目前的樣子
  const q = (u: string, p: string) => (p ? `${u}${u.includes('?') ? '&' : '?'}${p}` : u);
  const first = tab === 'custom' ? [`ap=${encodeTokens(d)}`, ...(keys.length ? [`al=${encodeLook(lk)}`] : [])].join('&') : tab === 'css' && o.cssPreview ? 'apc=1' : '';
  const msgs = `${o.done ? `<div class="alert alert-success mb-0" role="status">${esc(o.done)}</div>` : ''}${o.errors?.length ? `<div class="alert alert-warning mb-0" role="alert"><b>沒有存：</b><ul class="mb-0">${o.errors.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}`;
  // 1.4.9：系統自己加的分頁（id 不合規則的不放）
  const extra = (o.extraTabs ?? []).filter((x) => /^[a-z][a-z0-9-]{0,20}$/.test(x.id) && !['template', 'custom', 'css'].includes(x.id));
  const tabBtn = (id: AppearanceTab, n: number, label: string, sub: string) =>
    `<button type="button" role="tab" id="apr-tb-${id}" aria-controls="apr-p-${id}" aria-selected="${tab === id}" tabindex="${tab === id ? 0 : -1}" data-tab="${id}" title="${esc(sub)}">${n}. ${esc(label)}</button>`;
  const panels = { template: templateTab(o, hidden), custom: customTab(o, hidden), css: cssTab(o, hidden) };
  const withHidden = (id: AppearanceTab) => (tab === id ? panels[id] : panels[id].replace('<div class="apr-tab" role="tabpanel"', '<div class="apr-tab" role="tabpanel" hidden'));
  // 1.4.5（使用者 12-24 22:55 截圖標註、23:00「外觀的字要拿掉按鈕保持」）：預覽哪個畫面、電腦／手機兩組按鈕搬到右邊面板頂端「現在用的是」那一行；
  // 電腦／手機只留圖示（aria-label、title 照舊有字）。面板收起時、手機寬度時，按鈕照舊出現在預覽上方（兩份按鈕用同一組 data-*，按哪一份都同步）
  // 1.4.9：預覽頁面超過 3 個改成下拉選單（按鈕排不下）
  const pgPick = pages.length > 3
    ? `<label class="apr-pgsel"><span>預覽頁面</span><select class="form-select form-select-sm" data-page-select aria-label="預覽頁面">${pages.map((pg, i) => `<option value="${esc(pg.url)}"${pg.url === kitUrl ? ' data-kit="1"' : ''}${i === 0 ? ' selected' : ''}>${esc(pg.label)}</option>`).join('')}</select></label>`
    : '';
  const pvSegs = pgPick + `<div class="apr-seg" role="group" aria-label="預覽哪個畫面"${pgPick ? ' hidden' : ''}>${pages.map((pg, i) => `<button type="button" aria-pressed="${i === 0}" data-page="${esc(pg.url)}"${pg.url === kitUrl ? ' data-kit="1"' : ''}>${icon(pg.icon)}<span>${esc(pg.label)}</span></button>`).join('')}</div>
<div class="apr-seg apr-seg-ico" role="group" aria-label="用什麼裝置預覽"><button type="button" aria-pressed="true" data-dev="pc" aria-label="電腦" title="電腦">${icon('desktop')}</button><button type="button" aria-pressed="false" data-dev="phone" aria-label="手機" title="手機">${icon('mobile')}</button></div>`;
  return `${CSS}
<div class="apr-app" id="apr-app" data-tab="${tab}">
<section class="apr-pv" aria-label="預覽">
<div class="apr-pvbar">${pvSegs}</div>
<div class="apr-pvbox" id="apr-pvbox"><iframe id="apr-frame" title="外觀預覽" src="${esc(q(pages[0]!.url, first))}"></iframe></div>
</section>
<aside class="apr-ctl" id="apr-ctl" aria-label="外觀設定">
<div class="apr-hidewrap"><button type="button" class="apr-hidebtn" id="apr-hide" aria-controls="apr-ctl" aria-expanded="true">收起編輯工具</button></div>
<div class="apr-ctlh"><div class="apr-ctlsegs">${pvSegs}</div></div>
<div class="apr-pvst"><span class="apr-pvnote" id="apr-pvnote" role="status">預覽只給你看，按「套用」才會換給大家</span><button type="button" class="btn btn-sm btn-light apr-pvreset" id="apr-pvreset" hidden>回到現在的樣子</button></div>
${msgs}
<div class="apr-tabs" role="tablist" aria-label="外觀怎麼改"${extra.length ? ` style="grid-template-columns: repeat(${3 + extra.length}, minmax(0, 1fr))"` : ''}>${tabBtn('template', 1, '使用模板', '一鍵換')}${tabBtn('custom', 2, '自己定義', '規格＋風格')}${extra.map((x, i) => tabBtn(x.id as AppearanceTab, 3 + i, x.label, x.title ?? x.label)).join('')}${tabBtn('css', 3 + extra.length, '編寫 CSS', '進階')}</div>
${withHidden('template')}
${withHidden('custom')}
${extra.map((x) => `<div class="apr-tab" role="tabpanel" id="apr-p-${x.id}" aria-labelledby="apr-tb-${x.id}" hidden>${x.html}</div>`).join('\n')}
${withHidden('css')}
</aside>
<button type="button" class="apr-show" id="apr-show" aria-controls="apr-ctl" hidden>開啟編輯工具</button>
</div>
<script>(function(){
var app=document.getElementById('apr-app'),fr=document.getElementById('apr-frame'),box=document.getElementById('apr-pvbox'),note=document.getElementById('apr-pvnote');
var f=document.getElementById('apr-form'),cl=document.getElementById('apr-contrast');
var css=${JSON.stringify(cssPath)},FM=${JSON.stringify(FORM_MAP)},LK=${JSON.stringify(keys)},CSSPV=${o.cssPreview ? 'true' : 'false'};
var page=${JSON.stringify(pages[0]!.url)},kit=false,dev=innerWidth<768?'phone':'pc',tab=app.dataset.tab,peek=null,tm,last='';
function $(i){return document.getElementById(i);}
function enc(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');}
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}}
// ---- 預覽框：電腦照 1280 寬（不夠寬就縮小），手機 390 寬置中 ----
function fit(){var w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;var W=dev==='phone'&&!kit?390:Math.max(1280,w),k=Math.min(1,w/W);
 fr.style.width=W+'px';fr.style.height=Math.ceil(h/k)+'px';fr.style.transform=k<1?'scale('+k+')':'none';fr.style.left=Math.max(0,(w-W*k)/2)+'px';}
function data(){var o={mode:'custom'};if(!f)return o;var fd=new FormData(f);fd.forEach(function(v,k){if(/^(op|name|mode|dirty_look|dirty_tokens)$/.test(k)||/csrf|^_/.test(k)||LK.indexOf(k)>=0)return;o[k]=String(v).toLowerCase();});['illustrations','double','btnSemantic'].forEach(function(k){o[k]=!!(f.elements[k]&&f.elements[k].checked);});return o;}
function look(){var o={};if(!f)return o;LK.forEach(function(k){var e=f.querySelector('input[type=range][name="'+k+'"]')||f.querySelector('input[name="'+k+'"]:checked');if(e)o[k]=e.value;});return o;}
function params(){if(peek)return 'ap='+peek.ap;if(tab==='custom'&&f){var t=data();if(!/^#[0-9a-f]{6}$/.test(t.primary+''))return null;return 'ap='+enc(t)+(LK.length?'&al='+enc(look()):'');}if(tab==='css'&&CSSPV)return 'apc=1';return '';}
function show(){var p=params();if(p===null)return;var hi=page.indexOf('#'),pb=hi<0?page:page.slice(0,hi),ph=hi<0?'':page.slice(hi);var u=p?pb+(pb.indexOf('?')<0?'?':'&')+p+ph:page;if(u!==last){last=u;fr.src=u;}
 var rb=$('apr-pvreset');if(rb)rb.hidden=!peek;
 note.textContent=peek?'預覽：'+peek.name+'（還沒套用）':tab==='custom'?'預覽：你正在調的樣子（還沒套用）':tab==='css'&&CSSPV?'預覽：CSS 草稿（還沒套用）':'';note.parentNode.hidden=!note.textContent&&$('apr-pvreset').hidden;}
function later(ms){clearTimeout(tm);tm=setTimeout(show,ms);}
// ---- 分頁 ----
var tbs=[].slice.call(document.querySelectorAll('.apr-tabs [role=tab]'));
function setTab(t,focus){if(!$('apr-p-'+t))return;tab=t;app.dataset.tab=t;if(peek&&typeof pk==='function'){peek=null;cs.forEach(function(x){x.classList.remove('apr-peek');var b=x.querySelector('[data-peek]');if(b){b.setAttribute('aria-pressed','false');b.textContent='預覽';}});}peek=null;tbs.forEach(function(b){var on=b.dataset.tab===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;if(on&&focus)b.focus();$('apr-p-'+b.dataset.tab).hidden=!on;});show();try{document.dispatchEvent(new CustomEvent('apr:tab',{detail:{tab:t}}));}catch(e){}}
tbs.forEach(function(b,i){b.addEventListener('click',function(){setTab(b.dataset.tab);if(history.replaceState)history.replaceState(null,'','#apr-'+b.dataset.tab);});
 b.addEventListener('keydown',function(e){var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();setTab(tbs[(i+d+tbs.length)%tbs.length].dataset.tab,true);});});
function fromHash(){var h=(location.hash||'').replace('#apr-','');if(/^[a-z][a-z0-9-]*$/.test(h)&&$('apr-p-'+h)&&h!==tab)setTab(h);}fromHash();addEventListener('hashchange',fromHash);
// ---- 收起／滑開 ----
function hide(on){app.classList.toggle('apr-hide',on);$('apr-show').hidden=!on;$('apr-hide').setAttribute('aria-expanded',!on);ls('apr-hide',on?'1':'0');fit();(on?$('apr-show'):$('apr-hide')).focus({preventScroll:true});}
$('apr-hide').addEventListener('click',function(){hide(true);});$('apr-show').addEventListener('click',function(){hide(false);});
if(ls('apr-hide')==='1'){app.classList.add('apr-hide');$('apr-show').hidden=false;$('apr-hide').setAttribute('aria-expanded','false');}
// ---- 預覽頁面、裝置 ----
// 1.4.9：預覽頁面下拉；給系統自己加的分頁用的 window.aprPreview
function goPage(u,isKit){page=u;kit=!!isKit;document.querySelectorAll('[data-page-select]').forEach(function(x){x.value=u;});document.querySelectorAll('[data-page]').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.page===u);});document.querySelectorAll('[data-dev]').forEach(function(x){x.disabled=kit;});fit();show();}
document.querySelectorAll('[data-page-select]').forEach(function(s){s.addEventListener('change',function(){var o=s.options[s.selectedIndex];goPage(s.value,o&&o.dataset.kit);});});
window.aprPreview={frame:fr,tab:function(){return tab;},go:function(u){goPage(u,false);}};
document.querySelectorAll('[data-page]').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('[data-page]').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.page===b.dataset.page);});page=b.dataset.page;kit=!!b.dataset.kit;document.querySelectorAll('[data-dev]').forEach(function(x){x.disabled=kit;});fit();show();});});
document.querySelectorAll('[data-dev]').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.dev===dev);});
document.querySelectorAll('[data-dev]').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('[data-dev]').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.dev===b.dataset.dev);});dev=b.dataset.dev;fit();});});
addEventListener('resize',fit);if(window.ResizeObserver)new ResizeObserver(fit).observe(box);fit();
// ---- 另存成樣板：按「另存…」才展開名稱欄 ----
if($('apr-saveopen'))$('apr-saveopen').addEventListener('click',function(){var r=$('apr-saverow'),op=r.hidden;r.hidden=!op;this.setAttribute('aria-expanded',op);if(op){var i=r.querySelector('input');if(i)i.focus();}});
// ---- 頁面內確認列（不用瀏覽器內建視窗） ----
document.querySelectorAll('[data-ask]').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();var x=$(b.dataset.ask);if(x)x.classList.add('open');});});
document.querySelectorAll('[data-cancel]').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();var x=$(b.dataset.cancel);if(x)x.classList.remove('open');});});
// ---- 使用模板：按「預覽」才換預覽框，按「套用」才套用；「回到現在的樣子」取消預覽 ----
// ---- 1.4.13：「預設」的色點讀這一頁的樣式檔（外觀樣板的樣式檔除外），顯示這個系統真正的預設色 ----
(function(){var d=document.querySelector('[data-theme-dots]');if(!d)return;var v={};[].forEach.call(document.styleSheets,function(s){if(s.href&&s.href.indexOf(css+'?')>0)return;try{[].forEach.call(s.cssRules,function(r){if(r.selectorText!==':root')return;['--kama-surface','--kama-primary','--kama-primary-subtle','--kama-bg'].forEach(function(k){var x=r.style.getPropertyValue(k).trim();if(/^#[0-9a-f]{3,8}$/i.test(x))v[k]=x;});});}catch(e){}});
 ['--kama-surface','--kama-primary','--kama-primary-subtle','--kama-bg'].forEach(function(k,i){if(v[k]&&d.children[i])d.children[i].style.background=v[k];});})();
var cards=$('apr-cards'),cs=cards?[].slice.call(cards.querySelectorAll('.apr-card')):[];
function pk(c){cs.forEach(function(x){var on=x===c;x.classList.toggle('apr-peek',on);var b=x.querySelector('[data-peek]');if(b){b.setAttribute('aria-pressed',on);b.textContent=on?'預覽中':'預覽';}});peek=c?{ap:c.dataset.ap,name:c.dataset.name}:null;show();if(c&&innerWidth<992&&box.getBoundingClientRect().bottom<80)box.scrollIntoView({behavior:'smooth',block:'start'});}
cs.forEach(function(c){var b=c.querySelector('[data-peek]');if(b)b.addEventListener('click',function(){pk(peek&&c.classList.contains('apr-peek')?null:c);});});
if($('apr-pvreset'))$('apr-pvreset').addEventListener('click',function(){pk(null);});
// ---- 1.4.7 模板分類（預設｜自定義，記在這台瀏覽器）；1.4.8 隱藏中的收在第三類「已隱藏」 ----
(function(){if(!cards)return;app.classList.add('apr-js');var kb=[].slice.call(document.querySelectorAll('[data-kind-tab]')),em=$('apr-tplempty'),hasHid=!!document.querySelector('[data-kind-tab=hid]');
 var kind=cards.dataset.first||ls('apr-tplkind')||'';if(kind!=='own'&&kind!=='builtin'&&!(kind==='hid'&&hasHid)){var onc=cards.querySelector('.apr-card.on');kind=onc&&onc.dataset.kind==='own'?'own':'builtin';}
 var rs=$('apr-restore');
 function draw(){cards.dataset.show=kind;if(rs)rs.hidden=kind!=='builtin';kb.forEach(function(b){b.setAttribute('aria-pressed',b.dataset.kindTab===kind);});
  var mine=cs.filter(function(c){var h=c.classList.contains('apr-hid');return kind==='hid'?h:(c.dataset.kind===kind&&!h);});
  if(em){em.hidden=mine.length>0;em.textContent=kind==='hid'?'目前沒有隱藏的模板。':kind==='own'?(cs.some(function(c){return c.dataset.kind==='own';})?'自訂模板皆已隱藏，請至「已隱藏」分類（眼睛圖示）取消隱藏。':'目前沒有自訂模板。於「2. 自己定義」完成設定後點選「另存…」，即會顯示於此。'):(cs.some(function(c){return c.dataset.kind==='builtin';})?'預設模板皆已隱藏，請至「已隱藏」取消隱藏。':'預設模板皆已刪除。');}
  if(peek){var pc=cards.querySelector('.apr-card.apr-peek');if(pc&&mine.indexOf(pc)<0)pk(null);}}
 kb.forEach(function(b){b.addEventListener('click',function(){kind=b.dataset.kindTab;if(kind!=='hid')ls('apr-tplkind',kind);draw();});});
 draw();})();
// ---- 自己定義：每一步顯示目前選擇；改了就預覽；有改才能套用 ----
if(f){var dl=f.elements.dirty_look,dt=f.elements.dirty_tokens,ap=$('apr-apply');dl.value='0';dt.value='0';if(ap)ap.disabled=!(${o.draft || o.lookDraft ? 'true' : 'false'});if(ap&&ap.disabled)ap.title='還沒改任何設定';
 function txt(n){if(n==='primary'){var pn=$('apr-pname');if(pn)return pn.textContent;}var rg=f.querySelector('input[type=range][name="'+n+'"]');if(rg)return rg.value==='0'?'不留白':'四周 '+rg.value+'px';var e=f.querySelector('input[name="'+n+'"]:checked');if(e){var s=e.closest('label'),nm=s&&s.querySelector('.n');return nm?nm.textContent.trim():s?s.textContent.trim():e.value;}var s2=f.elements[n];if(s2&&s2.tagName==='SELECT')return s2.options[s2.selectedIndex].text;if(s2&&s2.value!==undefined)return s2.value;return '';}
 function sums(){f.querySelectorAll('.apr-step[data-sum]').forEach(function(s){var ns=s.dataset.sum.split(' ').filter(Boolean);if(!ns.length)return;s.querySelector('summary .v').textContent=ns.map(txt).filter(Boolean).join('・');});}
 function setSel(n,v){var e=f.elements[n];if(e)e.value=v;}
 function swSync(){var p=(f.elements.primary&&f.elements.primary.value||'').toLowerCase(),nm='';f.querySelectorAll('[data-swatch]').forEach(function(b){var on=b.dataset.swatch.toLowerCase()===p;b.setAttribute('aria-checked',on);if(on)nm=b.querySelector('.apr-swn').textContent+' ';});if(/^#[0-9a-f]{6}$/.test(p)){var tc=$('apr-tcs');if(tc)tc.style.setProperty('--p',p);var pd=$('apr-pdot');if(pd)pd.style.setProperty('--c',p);var pn=$('apr-pname');if(pn)pn.textContent=nm+p;}}
 var OWN=['bg','surface','ink','topbar'],offKeep=null,BASE0=null;
 function tone(){return (f.querySelector('input[name=tone]:checked')||{}).value||'off';}
 function setColor(k,v){var x=f.elements[k];if(x)x.value=v;var c=f.querySelector('[data-for="'+k+'"]');if(c)c.value=v;}
 function ownOn(y){var o=f.elements.ownColors;if(o)o.value=y?'1':'';var rb=$('apr-own-reset');if(rb)rb.hidden=!y;}
 function isOwn(){var o=f.elements.ownColors;return !!o&&o.value==='1';}
 function sync(){var t=tone();var tn=$('apr-tone-note');if(tn)tn.hidden=t==='off';if(t==='off')ownOn(false);swSync();var l=f.elements.line;$('apr-linecolor').hidden=!!l&&l.value==='none';}
 function mark(t){var part=t.closest('[data-part]');if(!part)return;(part.dataset.part==='look'?dl:dt).value='1';if(ap){ap.disabled=false;ap.title='';}}
 function check(){var t=data();if(!/^#[0-9a-f]{6}$/.test(t.primary+'')||!cl)return;fetch(css+'?p='+enc(t)+'&check=1',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j||!j.checks)return;if(j.auto&&tone()!=='off'&&!isOwn())OWN.forEach(function(k){if(j.auto[k])setColor(k,j.auto[k]);});cl.innerHTML='';j.checks.forEach(function(c){var li=document.createElement('li');if(!c.ok)li.className='bad';var a=document.createElement('span');a.textContent=c.label;var b=document.createElement('span');b.textContent=c.value+':1 '+(c.ok?'✓':'✗ 不夠');li.appendChild(a);li.appendChild(b);cl.appendChild(li);});}).catch(function(){});}
 f.addEventListener('input',function(e){var t=e.target;if(t.type==='range'){var ov=t.parentNode.querySelector('.apr-rv');if(ov)ov.textContent=t.value+'px';t.setAttribute('aria-valuetext',t.value+'px');}if(t.type==='color'){var x=f.elements[t.dataset.for];if(x)x.value=t.value;}
  else if(t.type==='text'&&f.querySelector('[data-for="'+t.name+'"]')&&/^#[0-9a-fA-F]{6}$/.test(t.value)){f.querySelector('[data-for="'+t.name+'"]').value=t.value.toLowerCase();}
  if(t.name==='primary'||(t.dataset&&t.dataset.for==='primary'))swSync();
  var ck=t.name||(t.dataset&&t.dataset.for)||'';if(OWN.indexOf(ck)>=0&&tone()!=='off')ownOn(true);
  if(t.name!=='name'){mark(t);sums();later(350);clearTimeout(f._c);f._c=setTimeout(check,400);}});
 f.addEventListener('change',function(e){var t=e.target;if(t.name==='name')return;if(t.name==='tone'){ownOn(false);if(t.value==='off'){var k0=offKeep||BASE0;if(k0)OWN.forEach(function(k){if(k0[k])setColor(k,k0[k]);});offKeep=null;}}if(t.name==='form'&&FM[t.value]){var m=FM[t.value];setSel('line',m.line);setSel('lineColor',m.lineColor);setSel('depth',m.depth);setSel('gloss',m.gloss);}
  mark(t);sync();sums();later(150);check();});
 f.querySelectorAll('[data-swatch]').forEach(function(b){b.addEventListener('click',function(){var hx=b.dataset.swatch;setSel('primary',hx);swSync();var c=f.querySelector('[data-for=primary]');if(c)c.value=hx;mark(b);sums();later(100);check();});});
 var tcs=$('apr-tcs');if(tcs)tcs.addEventListener('pointerdown',function(){if(tone()==='off'&&!offKeep){offKeep={};OWN.forEach(function(k){offKeep[k]=f.elements[k].value;});}},true);
 if(tcs)tcs.addEventListener('keydown',function(){if(tone()==='off'&&!offKeep){offKeep={};OWN.forEach(function(k){offKeep[k]=f.elements[k].value;});}},true);
 var tc0=$('apr-tone-colors');if(tc0&&tc0.dataset.off){try{offKeep=JSON.parse(tc0.dataset.off);}catch(e){}}
 if(tc0&&tc0.dataset.base){try{BASE0=JSON.parse(tc0.dataset.base);}catch(e){}}
 // 跟著主色自動算時，存檔仍保留「白底深灰字」原本指定的四個顏色（之後切回去還在）
 f.addEventListener('submit',function(){if(tone()!=='off'&&!isOwn()&&offKeep)OWN.forEach(function(k){if(offKeep[k])setColor(k,offKeep[k]);});});
 var orb=f.querySelector('[data-own-reset]');if(orb)orb.addEventListener('click',function(){ownOn(false);if(!offKeep)offKeep=BASE0;mark(orb);later(100);check();});
 sync();}
show();})();</script>`;
}
