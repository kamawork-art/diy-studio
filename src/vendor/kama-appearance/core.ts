/**
 * 外觀樣板模組 appearance 1.1.0：純邏輯（不用 Node 專用功能）。
 * 一個樣板＝一組固定的設定值（顏色、圓角、字型…），由伺服器產生一支樣式檔，疊在共用主題後面。
 * 規則：共用介面模式第八節——只改外觀，不改對齊、1200px、手機底部分頁列、登出位置、44px 可點範圍；不接受自訂 CSS（#A-22 第 3 點）。
 */

export const APPEARANCE_VERSION = '1.4.14';

// ---------- 1.2.0 結構設定（#A-72 PR ③、規範第十節第 49 點；只影響前台，由 layout 1.8.0 畫） ----------
// 選項清單和 layout 1.8.0 的 LOOK_OPTIONS 一樣（這裡不 import layout，各系統的 layout 放的位置不同）。
export const LOOK_FIELDS = {
  frame: { label: '版式', note: '只影響電腦寬度；手機、平板照原本的樣子', opts: { top: '選單在上', left: '選單在左', 'left-full': '左側整欄', 'right-full': '右側整欄' } },
  width: { label: '內容最大寬度', note: '', opts: { '1200': '1200px', '1440': '1440px', full: '貼滿' } },
  density: { label: '元件間距與頁面留白', note: '只改間距，不改欄數', opts: { compact: '緊湊', standard: '標準', roomy: '寬鬆', wide: '很寬' } },
  nav: { label: '選單「選中」的樣子', note: '每一種都有不靠顏色的線索', opts: { bg: '顏色變', bar: '前面加色塊', join: '和內容頁相連', text: '只變文字顏色', mark: '加符號', line: '加底線' } },
  navIcons: { label: '選單項目圖示', note: '「要」只會顯示本來就有圖示的選單項目', opts: { off: '不要', on: '要' } },
  // 1.4.0（layout 1.10.0＋主題 1.12.1；使用者 12-22 13:06 同意四周留白用滑桿、做三欄式）
  inset: { label: '四周留白', note: '外層淡色底、內容收在圓角面板；手機最多 12px', opts: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [String(i * 4), `${i * 4}px`])) as Record<'0' | '4' | '8' | '12' | '16' | '20' | '24' | '28' | '32' | '36' | '40' | '44' | '48' | '52' | '56' | '60' | '64', string> },
  aside: { label: '三欄式', note: '有右欄的頁才會顯示', opts: { off: '不要', on: '要' } },
} as const;
export type LookKey = keyof typeof LOOK_FIELDS;
export type Look = { [K in LookKey]?: keyof (typeof LOOK_FIELDS)[K]['opts'] & string };
/** 系統登記支援的選項（layout 1.8.0 的 lookSupportOf(cfg) 直接傳進來） */
export type LookSupport = { [K in LookKey]?: readonly string[] };
/** 沒設時的樣子（等於 layout 沒給 look） */
export const LOOK_DEFAULT: Required<Look> = { frame: 'top', width: '1200', density: 'standard', nav: 'bg', navIcons: 'off', inset: '0', aside: 'off' };

/** 只收清單裡的值；有給 support 時再只收登記過的。不認得的丟掉，不丟錯 */
export function parseLook(input: unknown, support?: LookSupport | null): Look {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object') return {};
  for (const k of Object.keys(LOOK_FIELDS) as LookKey[]) {
    const v = (input as Record<string, unknown>)[k];
    if (typeof v !== 'string' || !Object.prototype.hasOwnProperty.call(LOOK_FIELDS[k].opts, v)) continue;
    if (support && !support[k]?.includes(v)) continue;
    out[k] = v;
  }
  return out as Look;
}
/** 這個系統可以調的結構設定（登記了兩個以上選項的才算可以調） */
export const lookFields = (support?: LookSupport | null) => (Object.keys(LOOK_FIELDS) as LookKey[]).filter((k) => (support?.[k] ?? []).filter((v) => Object.prototype.hasOwnProperty.call(LOOK_FIELDS[k].opts, v)).length >= 2);
export const lookSummary = (l: Look | null | undefined) => {
  const x = parseLook(l);
  const parts = (Object.keys(x) as LookKey[]).map((k) => `${LOOK_FIELDS[k].label}：${(LOOK_FIELDS[k].opts as Record<string, string>)[x[k] as string]}`);
  return parts.length ? parts.join('、') : '預設';
};

// ---------- 設定值 ----------
export type Radius = 'none' | 'sm' | 'md' | 'lg' | 'xl';
// 1.1.0 新增（全部選填；沒填＝跟 1.0.0 一樣）
export type Mode = 'template' | 'custom';
export type Tone = 'off' | 'soft' | 'deep' | 'pop';
export type Form = 'flat' | 'thin' | 'brut' | 'soft' | 'candy' | 'jelly' | 'stack' | 'glow';
export type Line = 'none' | 'thin' | 'mid' | 'bold';
export type LineColor = 'soft' | 'ink' | 'primary' | 'tone';
export type Depth = 'none' | 'soft' | 'hard' | 'lip' | 'glow' | 'tint' | 'stack';
export type Gloss = 'flat' | 'grad' | 'gloss' | 'jelly';
export type BtnFx = 'auto' | 'block';
export type BtnColor = 'primary' | 'accent';
export type Shadow = 'none' | 'soft' | 'strong';
export type Pattern = 'none' | 'dots' | 'paws' | 'diagonal';
export type FontId = 'system' | 'sans' | 'rounded' | 'serif';
/** 1.4.4 字級（#A2-27，風格規範一之二之三）：模組只讀主題的 `--kama-fs-*`，大小由樣板決定 */
export type FontSize = 'standard' | 'large' | 'senior';

export interface Tokens {
  /** 主色：按鈕、連結、目前分頁 */
  primary: string;
  /** 輔助色：頂列目前分頁、標誌、系統自己的重點（`--kama-accent`） */
  accent: string;
  /** 頁面底色 */
  bg: string;
  /** 卡片底色 */
  surface: string;
  /** 文字顏色 */
  ink: string;
  /** 頂列底色（手機底部分頁列也用這個） */
  topbar: string;
  radius: Radius;
  font: FontId;
  /** 1.4.4 字級：標準（預設）／大字（×1.125）／長輩（內文 20px，×1.25） */
  fontSize?: FontSize;
  shadow: Shadow;
  /** 背景花紋 */
  pattern: Pattern;
  /** 插圖：頁面角落的柔和色塊 */
  illustrations: boolean;
  /** 後台頁顯示哪一邊（只影響後台頁） */
  mode?: Mode;
  /** 背景跟主色：不是 off 時，bg、surface、ink、topbar 由主色自動算 */
  tone?: Tone;
  /** 1.4.6（使用者 12-25 13:16「不要限制」）：true＝背景跟主色不是 off 也照自己指定的 bg、surface、ink、topbar（不跟著主色算） */
  ownColors?: boolean;
  /** 線條與陰影整組；選了帶出 line、lineColor、depth、gloss */
  form?: Form;
  line?: Line;
  lineColor?: LineColor;
  depth?: Depth;
  gloss?: Gloss;
  /** 雙層外框 */
  double?: boolean;
  btnFx?: BtnFx;
  btnColor?: BtnColor;
  /** 按鈕依意義上色（確認綠、刪除紅） */
  btnSemantic?: boolean;
}

export const RADIUS: Record<Radius, { label: string; sm: string; md: string; lg: string }> = {
  none: { label: '直角', sm: '0', md: '0', lg: '0' },
  sm: { label: '小', sm: '.25rem', md: '.375rem', lg: '.5rem' },
  md: { label: '中（預設）', sm: '.5rem', md: '.625rem', lg: '.875rem' },
  lg: { label: '大', sm: '.75rem', md: '1rem', lg: '1.375rem' },
  xl: { label: '很圓', sm: '1rem', md: '1.375rem', lg: '1.75rem' },
};
export const SHADOWS: Record<Shadow, { label: string; css: string }> = {
  none: { label: '沒有陰影', css: 'none' },
  soft: { label: '柔和', css: '0 1px 2px rgba(20, 24, 40, .04), 0 4px 16px rgba(20, 24, 40, .05)' },
  strong: { label: '明顯', css: '0 2px 6px rgba(20, 24, 40, .08), 0 12px 32px rgba(20, 24, 40, .12)' },
};
/** 字型只能從這張清單選；只用裝置上已有的字型，不載外部字型 */
export const FONTS: Record<FontId, { label: string; stack: string }> = {
  system: { label: '系統預設', stack: `system-ui, -apple-system, "Segoe UI", "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif` },
  sans: { label: '黑體', stack: `"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", "Heiti TC", sans-serif` },
  rounded: { label: '圓體', stack: `"jf-openhuninn-2.0", "jf-openhuninn", "Zen Maru Gothic", "Kosugi Maru", "Hiragino Maru Gothic ProN", "PingFang TC", "Microsoft JhengHei", sans-serif` },
  serif: { label: '明體', stack: `"Noto Serif TC", "Songti TC", "PMingLiU", "MingLiU", serif` },
};
/** 1.4.4：主題 theme 1.12.4 的字級變數，標準值（px）；樣板換檔時整組照倍數放大 */
export const FS_BASE: Record<string, number> = { xs: 12, sm: 14, nav: 15, base: 16, md: 18, lg: 20, xl: 25, '2xl': 31 };
export const FONT_SIZES: Record<FontSize, { label: string; scale: number }> = {
  standard: { label: '標準', scale: 1 },
  large: { label: '大字', scale: 1.125 },
  senior: { label: '長輩（內文 20px）', scale: 1.25 },
};
export function fontSizeCss(z: FontSize | undefined): string {
  const k = FONT_SIZES[z ?? 'standard']?.scale ?? 1;
  if (k === 1) return '';
  const v = Object.entries(FS_BASE).map(([n, px]) => `--kama-fs-${n}: ${Math.round(px * k)}px;`).join(' ');
  return `\n  ${v} --kama-fs-3xl: clamp(${Math.round(34 * k)}px, ${+(5 * k).toFixed(2)}cqi, ${Math.round(56 * k)}px);`;
}
export const PATTERNS: Record<Pattern, string> = { none: '沒有', dots: '圓點', paws: '腳印', diagonal: '斜紋' };

export const FIELD_LABELS: Record<keyof Tokens, string> = {
  primary: '主色', accent: '輔助色', bg: '頁面底色', surface: '卡片底色', ink: '文字顏色', topbar: '頂列底色',
  radius: '圓角', font: '字型', fontSize: '字級', shadow: '陰影', pattern: '背景花紋', illustrations: '插圖',
  mode: '用哪一邊', tone: '背景跟主色', ownColors: '自訂底色', form: '線條與陰影', line: '線條粗細', lineColor: '線條顏色', depth: '陰影與立體感',
  gloss: '表面質感', double: '雙層外框', btnFx: '按鈕立體做法', btnColor: '主按鈕顏色', btnSemantic: '按鈕依意義上色',
};

// ---------- 1.1.0：顏色造型層 ----------
export const MODES: Record<Mode, string> = { template: '用現成樣板', custom: '自己定義' };
export const TONES: Record<Tone, string> = { off: '白底深灰字', soft: '淡色調', deep: '濃色調', pop: '鮮豔底加白面板' };
export const FORMS: Record<Form, string> = { flat: '平面無框', thin: '細線框', brut: '粗黑框加硬陰影', soft: '柔光浮起', candy: '糖果立體', jelly: '果凍', stack: '疊紙線框', glow: '彩光漸層' };
export const LINES: Record<Line, string> = { none: '沒有線', thin: '細（1px）', mid: '中（2px）', bold: '粗（3px）' };
export const LINE_PX: Record<Line, number> = { none: 0, thin: 1, mid: 2, bold: 3 };
export const LINE_COLORS: Record<LineColor, string> = { soft: '淡灰藍', ink: '深墨色', primary: '主色的深色', tone: '同色系深一階' };
export const DEPTHS: Record<Depth, string> = { none: '沒有', soft: '柔和浮起', hard: '硬偏移陰影', lip: '凸起底邊', glow: '同色光暈', tint: '同色柔影', stack: '疊紙線框' };
export const GLOSSES: Record<Gloss, string> = { flat: '平面', grad: '淡漸層', gloss: '糖果光澤', jelly: '果凍' };
export const BTN_FX: Record<BtnFx, string> = { auto: '跟著陰影設定', block: '積木' };
export const BTN_COLORS: Record<BtnColor, string> = { primary: '主色', accent: '輔助色' };
/** 「線條與陰影」選了之後帶出的四項 */
export const FORM_MAP: Record<Form, { line: Line; lineColor: LineColor; depth: Depth; gloss: Gloss }> = {
  flat: { line: 'none', lineColor: 'soft', depth: 'none', gloss: 'flat' },
  thin: { line: 'thin', lineColor: 'ink', depth: 'none', gloss: 'flat' },
  brut: { line: 'mid', lineColor: 'ink', depth: 'hard', gloss: 'flat' },
  soft: { line: 'none', lineColor: 'soft', depth: 'soft', gloss: 'flat' },
  candy: { line: 'none', lineColor: 'soft', depth: 'lip', gloss: 'gloss' },
  jelly: { line: 'none', lineColor: 'soft', depth: 'tint', gloss: 'jelly' },
  stack: { line: 'mid', lineColor: 'ink', depth: 'stack', gloss: 'flat' },
  glow: { line: 'none', lineColor: 'soft', depth: 'glow', gloss: 'grad' },
};
/** 主色色票（調查工具的 12 個；天空藍、藕紫等 #A2 給色碼後補） */
export const SWATCHES: { name: string; hex: string }[] = [
  { name: '紫藍', hex: '#5559d6' }, { name: '沉穩藍', hex: '#1d4ed8' }, { name: '青綠', hex: '#0f766e' }, { name: '深綠', hex: '#166534' },
  { name: '珊瑚橘', hex: '#c2410c' }, { name: '莓紅', hex: '#be185d' }, { name: '紫', hex: '#6d28d9' }, { name: '墨黑灰', hex: '#1f2937' },
  { name: '深海軍藍', hex: '#1e3a8a' }, { name: '酒紅', hex: '#9f1239' }, { name: '橄欖綠', hex: '#4d7c0f' }, { name: '咖啡', hex: '#92400e' },
];

// ---------- 現成樣板 ----------
export interface Template {
  id: string;
  name: string;
  /** null＝預設：不改任何東西，用系統原本的樣子 */
  tokens: Tokens | null;
  builtin: boolean;
  note?: string;
}

/** 「預設」以外的現成樣板；預設是 tokens=null */
/** 1.4.12：鎖住的共用預設模板（固定第一張，不能修改、隱藏、刪除） */
export const LOCKED_PRESET = 'default';
/** 1.4.13：預覽網址 `?ap=default`＝看共用預設（不載入外觀樣式檔） */
export const AP_DEFAULT = 'default';
export const PRESETS: Template[] = [
  { id: 'default', name: '預設', tokens: null, builtin: true, note: '全系統共用的標準外觀' },
  // ---- 12 款（#A2 調查工具確認版；數值正本 claude/外觀自訂-樣板設定值與顏色函式.md 第二節）。只有顏色與造型，沒有版式 ----
  { id: 'peach', name: '暖桃資料板', builtin: true, note: '暖桃色底、奶油色面板、沒有線和陰影',
    tokens: { primary: '#b4532a', accent: '#6d5bd0', bg: '#f2e0d9', surface: '#faf3f0', ink: '#512513', topbar: '#faf3f0', radius: 'md', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'soft', line: 'none', lineColor: 'soft', depth: 'none', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'glass', name: '玻璃卡片', builtin: true, note: '灰藍配金棕、小圓角、沒有線和陰影（沒有背景照片和半透明）',
    tokens: { primary: '#3f6c8f', accent: '#c98a1b', bg: '#f5f6fa', surface: '#ffffff', ink: '#1f2533', topbar: '#ffffff', radius: 'sm', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'off', line: 'none', lineColor: 'soft', depth: 'none', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'gradient', name: '漸層視窗', builtin: true, note: '暖黃配粉紅、柔和陰影、大圓角（沒有外層漸層）',
    tokens: { primary: '#e9a920', accent: '#f27ba5', bg: '#f5f6fa', surface: '#ffffff', ink: '#1f2533', topbar: '#ffffff', radius: 'lg', font: 'system', shadow: 'soft', pattern: 'none', illustrations: false, tone: 'off', form: 'soft', line: 'none', lineColor: 'soft', depth: 'soft', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'indigo-admin', name: '清爽靛紫後台', builtin: true, note: '靛紫配橘、淡灰藍底、白卡片加淡細線',
    tokens: { primary: '#4f46e5', accent: '#d97706', bg: '#edeef9', surface: '#ffffff', ink: '#1f2533', topbar: '#ffffff', radius: 'lg', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'off', line: 'thin', lineColor: 'soft', depth: 'none', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'warm-grey', name: '平面暖灰', builtin: true, note: '暖灰色調、沒有線和陰影、很圓',
    tokens: { primary: '#3a342f', accent: '#f28c38', bg: '#dcdada', surface: '#f1f1f0', ink: '#1a1715', topbar: '#f1f1f0', radius: 'xl', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'soft', line: 'none', lineColor: 'soft', depth: 'none', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'stack', name: '疊紙線框', builtin: true, note: '黃配藍、深色細框、右下露出第二層',
    tokens: { primary: '#f5c83b', accent: '#3ba7d9', bg: '#f4f3f2', surface: '#ffffff', ink: '#1f2533', topbar: '#ffffff', radius: 'md', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'off', form: 'stack', line: 'mid', lineColor: 'ink', depth: 'stack', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'jelly', name: '果凍鮮黃', builtin: true, note: '鮮黃底加白面板、果凍質感、很圓',
    tokens: { primary: '#ffd21f', accent: '#12b5ee', bg: '#ffd21f', surface: '#ffffff', ink: '#3c3c38', topbar: '#ffffff', radius: 'xl', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'pop', form: 'jelly', line: 'none', lineColor: 'soft', depth: 'tint', gloss: 'jelly', double: false, btnFx: 'auto', btnColor: 'accent' } },
  { id: 'toybox', name: '橘黃玩具盒', builtin: true, note: '橘黃濃色調、雙層外框、積木按鈕',
    tokens: { primary: '#f2b632', accent: '#2fb5ac', bg: '#f5c865', surface: '#fef8eb', ink: '#624a14', topbar: '#fef8eb', radius: 'lg', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'deep', form: 'candy', line: 'none', lineColor: 'tone', depth: 'lip', gloss: 'gloss', double: true, btnFx: 'block', btnColor: 'accent' } },
  { id: 'cream', name: '暖奶油儀表板', builtin: true, note: '珊瑚橘配青綠、奶油色底、同色光暈',
    tokens: { primary: '#e8715a', accent: '#3fa9a3', bg: '#fbf7f2', surface: '#ffffff', ink: '#1f2533', topbar: '#fbf7f2', radius: 'lg', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'off', line: 'none', lineColor: 'soft', depth: 'glow', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'natural', name: '日系自然', builtin: true, note: '鼠尾草綠配棕、淡點紋、沒有線和陰影（主色比原稿深 7%，按鈕字才過 4.5:1）',
    tokens: { primary: '#58805b', accent: '#8c6a50', bg: '#f5f6fa', surface: '#ffffff', ink: '#1f2533', topbar: '#ffffff', radius: 'md', font: 'system', shadow: 'none', pattern: 'dots', illustrations: false, tone: 'off', form: 'flat', line: 'none', lineColor: 'soft', depth: 'none', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'minimal', name: '極簡細線', builtin: true, note: '石板灰配橘、深色細線、直角',
    tokens: { primary: '#4a5568', accent: '#e08a3c', bg: '#f5f6fa', surface: '#ffffff', ink: '#1f2533', topbar: '#ffffff', radius: 'none', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'off', form: 'thin', line: 'thin', lineColor: 'ink', depth: 'none', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
  { id: 'dark-top', name: '深色頂列', builtin: true, note: '深藍頂列配橘、淡細線、小圓角（橘色比原稿深 5%，橘字才過 4.5:1）',
    tokens: { primary: '#24365f', accent: '#ba5b1d', bg: '#ecedf4', surface: '#ffffff', ink: '#1f2533', topbar: '#24365f', radius: 'sm', font: 'system', shadow: 'none', pattern: 'none', illustrations: false, tone: 'off', line: 'thin', lineColor: 'soft', depth: 'none', gloss: 'flat', double: false, btnFx: 'auto', btnColor: 'primary' } },
];

/** 編輯器的起點：沒有樣板時用這組（接近共用主題） */
export const BASE_TOKENS: Tokens = { primary: '#0f766e', accent: '#ecf4f3', bg: '#f5f6fa', surface: '#ffffff', ink: '#1f2533', topbar: '#ffffff', radius: 'md', font: 'system', shadow: 'soft', pattern: 'none', illustrations: false };

// ---------- 顏色計算 ----------
const HEX = /^#[0-9a-f]{6}$/;
export const isHex = (s: unknown): s is string => typeof s === 'string' && HEX.test(s);
type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (c: Rgb) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** 兩色混合：t=0 是 a、t=1 是 b */
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as Rgb); };
const lin = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export const luminance = (hex: string) => { const [r, g, b] = rgb(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG 對比值（1～21） */
export const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const DARK = '#1b1620';
const WHITE = '#ffffff';
/** 放在這個底色上的字：白或深，挑對比高的 */
export const onColor = (bg: string) => (contrast(bg, WHITE) >= contrast(bg, DARK) ? WHITE : DARK);
/** 把顏色往深（或淺）推，直到在底色上對比夠 */
export function readableOn(color: string, bg: string, min = 4.5) {
  const toward = luminance(bg) > 0.4 ? '#000000' : '#ffffff';
  for (let t = 0; t <= 1.0001; t += 0.05) { const c = mix(color, toward, t); if (contrast(c, bg) >= min) return c; }
  return toward;
}

/** 色相（0～360）；黃、橘加深時往橘紅偏，不直接加黑（風格規範一之二第 4 點） */
function hueOf(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
/** 加深：一般往黑，黃橘往深橘紅 */
export function deepen(c: string, t = 0.25) {
  const h = hueOf(c);
  return h >= 20 && h <= 70 ? mix(c, '#7a2e00', t + 0.15) : mix(c, '#000000', t);
}
/** 同色系加深（#A2 shade）：dl 是亮度百分點；黃、橘（色相 30～75）往橘紅偏 9 度、彩度加 4，才不會變髒芥末色 */
export function shade(hex: string, dl: number) {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as Rgb;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
  const sa = dd ? dd / (1 - Math.abs(2 * l - 1)) : 0;
  let h = hueOf(hex);
  if (h >= 30 && h <= 75) h -= 9;
  const sat = Math.min(100, sa * 100 + 4) / 100, ll = Math.max(0.08, l - dl / 100);
  const a = sat * Math.min(ll, 1 - ll);
  const f = (n: number) => { const k = (n + h / 30) % 12; return ll - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}
/** 色調自動算的顏色（#A2 toneColors，原樣照搬） */
export function toneColors(P: string, tone: Tone) {
  const pop = tone === 'pop', deep = tone === 'deep' || pop;
  const bg = pop ? P : mix(P, WHITE, deep ? 0.25 : 0.82);
  const surface = pop ? WHITE : mix(P, WHITE, deep ? 0.9 : 0.93);
  let ink = pop ? mix('#2b2f3a', P, 0.08) : mix(P, '#000000', 0.55);
  for (let k = 0; k < 20 && (contrast(ink, bg) < 4.6 || contrast(ink, surface) < 7); k++) ink = mix(ink, '#000000', 0.1);
  let muted = mix(ink, surface, 0.3);
  for (let k = 0; k < 20 && contrast(muted, surface) < 4.6; k++) muted = mix(muted, ink, 0.25);
  return { bg, surface, topbar: surface, ink, muted, line: pop ? '#e3e6ee' : deep ? shade(P, 7) : mix(P, WHITE, 0.8), lip: shade(P, 11) };
}
/** 1.4.0 四周留白的外層色（#A2 樣板表第八節）：面板＝頁面底色；外層 tone 是 off 時底色混 #808080 從 14% 起每次 +2%、
 *  其他 tone 用 shade(底色, n) 從 6 起每次 +1，直到外層對面板 ≥ 1.2:1。外層不放字，所以 1.2 只是「看得出邊界」 */
export function insetOuter(bg: string, tone: Tone | undefined) {
  // 對比照 #A2 工具的 cr()：先四捨五入到小數兩位再比
  const ok = (c: string) => Math.round(contrast(c, bg) * 100) / 100 >= 1.2;
  if (!tone || tone === 'off') {
    for (let p = 14; p <= 60; p += 2) { const c = mix(bg, '#808080', p / 100); if (ok(c)) return c; }
    return mix(bg, '#808080', 0.6);
  }
  for (let n = 6; n <= 40; n++) { const c = shade(bg, n); if (ok(c)) return c; }
  return shade(bg, 40);
}
/** 輔色按鈕（#A2 accentButton） */
export function accentButton(A: string) {
  let face = A, on = '#1f2533';
  if (contrast(A, WHITE) >= contrast(A, '#1f2533') || luminance(A) < 0.45) { on = WHITE; for (let k = 0; k < 30 && contrast(face, WHITE) < 4.5; k++) face = mix(face, '#000000', 0.05); }
  return { face, on, edge: mix(face, '#000000', 0.3) };
}
/** 這個底色上放白字或深字，至少有一個對比 4.5:1；沒有就往深推到有為止 */
function ensureTextable(bg: string) {
  let c = bg;
  for (let i = 0; i < 20 && Math.max(contrast(c, WHITE), contrast(c, DARK)) < 4.5; i++) c = deepen(c, 0.08);
  return c;
}

/** 1.1.0：補齊所有欄位。「背景跟主色」不是 off 時 bg、surface、ink、topbar 由主色算；「線條與陰影」帶出四項（欄位自己有填就用自己的） */
export type Resolved = Required<Tokens>;
export function resolve(t: Tokens): Resolved {
  const f = t.form ? FORM_MAP[t.form] : null;
  const tone = t.tone ?? 'off';
  let { bg, surface, ink, topbar } = t;
  if (tone !== 'off' && !t.ownColors) {
    const c = toneColors(t.primary, tone);
    bg = c.bg; surface = c.surface; ink = c.ink; topbar = c.topbar;
    // 主色很深時，「鮮豔底」的深字讀不清楚（#A2 算法的盲點）：把頁面底色往白推到文字夠清楚為止
    for (let w = 0.05; contrast(ink, bg) < 4.5 && w <= 1; w += 0.05) bg = mix(c.bg, WHITE, w);
  }
  return {
    ...t, bg, surface, ink, topbar, ownColors: t.ownColors === true, fontSize: t.fontSize ?? 'standard',
    mode: t.mode ?? 'custom', tone,
    form: t.form ?? 'flat',
    line: t.line ?? f?.line ?? 'thin', lineColor: t.lineColor ?? f?.lineColor ?? 'soft',
    depth: t.depth ?? f?.depth ?? (t.shadow === 'none' ? 'none' : 'soft'), gloss: t.gloss ?? f?.gloss ?? 'flat',
    double: t.double ?? false, btnFx: t.btnFx ?? 'auto', btnColor: t.btnColor ?? 'primary', btnSemantic: t.btnSemantic ?? false,
  };
}
/** 有沒有用到 1.1.0 的任何新設定（沒有的話，產生的樣式和 1.0.0 完全一樣） */
export const usesV11 = (t: Tokens) => t.tone !== undefined && t.tone !== 'off' || t.form !== undefined || t.line !== undefined || t.lineColor !== undefined || t.depth !== undefined || t.gloss !== undefined || t.double === true || t.btnFx === 'block' || t.btnColor === 'accent' || t.btnSemantic === true;

/** 同時放在好幾個底色上都看得清楚：往黑或往白推，挑推得比較少的那邊 */
export function readableOnAll(color: string, bgs: string[], min = 4.5) {
  let best: string | null = null;
  for (const toward of ['#000000', '#ffffff']) {
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const c = mix(color, toward, t);
      if (bgs.every((b) => contrast(c, b) >= min)) { if (!best || rgbDist(color, c) < rgbDist(color, best)) best = c; break; }
    }
  }
  return best ?? readableOn(color, bgs[0]!, min);
}
const rgbDist = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / 441; };

/** 連結顏色：1.0.0 的算法照舊；它在頁面底色或卡片底色上不夠清楚時，才改用兩邊都顧到的算法 */
function linkColor(t: Tokens) {
  const old = readableOn(readableOn(t.primary, t.surface), t.bg);
  return contrast(old, t.surface) >= 4.5 && contrast(old, t.bg) >= 4.5 ? old : readableOnAll(t.primary, [t.surface, t.bg]);
}

/** 由設定值算出所有要用的顏色 */
export function derive(t: Tokens) {
  const onPrimary = onColor(t.primary);
  const onTopbar = onColor(t.topbar);
  const topbarDark = onTopbar === WHITE;
  const muted = readableOn(mix(t.ink, t.surface, 0.4), t.surface);
  return {
    primary: t.primary,
    primaryRgb: rgb(t.primary).join(', '),
    primaryHover: mix(t.primary, '#000000', 0.15),
    primarySubtle: mix(t.primary, t.surface, 0.9),
    primaryBorder: mix(t.primary, t.surface, 0.7),
    primaryText: readableOn(mix(t.primary, '#000000', 0.2), mix(t.primary, t.surface, 0.9)),
    onPrimary,
    /** 連結：在卡片和頁面底色上都要看得清楚 */
    link: linkColor(t),
    accent: t.accent,
    onAccent: onColor(t.accent),
    accentSoft: mix(t.accent, t.surface, 0.6),
    bg: t.bg,
    surface: t.surface,
    surface2: mix(t.surface, t.ink, 0.04),
    ink: t.ink,
    muted,
    line: mix(t.surface, t.ink, 0.12),
    topbar: t.topbar,
    onTopbar,
    topbarDark,
    topbarMuted: readableOn(mix(onTopbar, t.topbar, 0.25), t.topbar),
    topbarHover: mix(t.topbar, onTopbar, 0.1),
  };
}

// ---------- 檢查 ----------
export interface ContrastCheck { label: string; value: number; ok: boolean }
/** 每組要看得清楚的顏色（文字 4.5:1） */
export function contrastChecks(input: Tokens): ContrastCheck[] {
  const t = resolve(input);
  const d = derive(t);
  const pairs: [string, string, string][] = [
    ['文字／頁面底色', t.ink, t.bg],
    ['文字／卡片底色', t.ink, t.surface],
    ['次要文字／卡片底色', d.muted, t.surface],
    ['按鈕文字／主色', d.onPrimary, t.primary],
    ['連結／卡片底色', d.link, t.surface],
    ['連結／頁面底色', d.link, t.bg],
    ['頂列文字／頂列底色', d.onTopbar, t.topbar],
    ['重點文字／輔助色', d.onAccent, t.accent],
    ...(t.btnColor === 'accent' ? [['按鈕文字／輔助色（主按鈕用輔助色）', d.onAccent, t.accent] as [string, string, string]] : []),
  ];
  return pairs.map(([label, a, b]) => { const value = Math.round(contrast(a, b) * 100) / 100; return { label, value, ok: value >= 4.5 }; });
}

export type ValidateResult = { ok: true; tokens: Tokens } | { ok: false; errors: string[] };

/** 伺服器端檢查：只收清單裡的值和 #rrggbb；對比不夠就不收 */
export function validateTokens(input: Record<string, unknown>): ValidateResult {
  const f = parseTokens(input);
  if (!f.ok) return f;
  const errors = contrastChecks(f.tokens).filter((c) => !c.ok).map((c) => `${c.label}對比只有 ${c.value}:1，要 4.5:1 以上`);
  return errors.length ? { ok: false, errors } : f;
}

/** 只檢查格式（不檢查對比）：預覽時顯示對比結果用 */
export function parseTokens(input: Record<string, unknown>): ValidateResult {
  if (!input || typeof input !== 'object') return { ok: false, errors: ['格式不對'] };
  const errors: string[] = [];
  const color = (k: 'primary' | 'accent' | 'bg' | 'surface' | 'ink' | 'topbar') => {
    const v = typeof input[k] === 'string' ? (input[k] as string).trim().toLowerCase() : '';
    if (!isHex(v)) { errors.push(`${FIELD_LABELS[k]}要是 #rrggbb 格式的顏色`); return '#000000'; }
    return v;
  };
  const pick = <K extends string>(k: keyof Tokens, allowed: Record<K, unknown>, fallback: K): K => {
    const v = input[k];
    if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(allowed, v)) return v as K;
    errors.push(`${FIELD_LABELS[k]}只能從清單選`);
    return fallback;
  };
  const ill = input.illustrations;
  const opt = <K extends string>(k: keyof Tokens, allowed: Record<K, unknown>): K | undefined => {
    const v = input[k];
    if (v === undefined || v === null || v === '') return undefined;
    if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(allowed, v)) return v as K;
    errors.push(`${FIELD_LABELS[k]}只能從清單選`);
    return undefined;
  };
  const flag = (k: keyof Tokens) => (k in input && input[k] !== undefined ? input[k] === true || input[k] === 'on' || input[k] === '1' || input[k] === 'true' : undefined);
  const tokens: Tokens = {
    primary: color('primary'), accent: color('accent'), bg: color('bg'), surface: color('surface'), ink: color('ink'), topbar: color('topbar'),
    radius: pick('radius', RADIUS, 'md'), font: pick('font', FONTS, 'system'), shadow: pick('shadow', SHADOWS, 'soft'), pattern: pick('pattern', PATTERNS, 'none'),
    illustrations: ill === true || ill === 'on' || ill === '1' || ill === 'true',
  };
  // 1.1.0（選填，沒給就不放進去，舊資料照舊）
  const extra: Partial<Tokens> = {
    mode: opt('mode', MODES), tone: opt('tone', TONES), form: opt('form', FORMS), line: opt('line', LINES), lineColor: opt('lineColor', LINE_COLORS),
    depth: opt('depth', DEPTHS), gloss: opt('gloss', GLOSSES), double: flag('double'), ownColors: flag('ownColors') || undefined, btnFx: opt('btnFx', BTN_FX), btnColor: opt('btnColor', BTN_COLORS), btnSemantic: flag('btnSemantic'), fontSize: opt('fontSize', FONT_SIZES),
  };
  for (const [k, v] of Object.entries(extra)) if (v !== undefined) (tokens as unknown as Record<string, unknown>)[k] = v;
  return errors.length ? { ok: false, errors } : { ok: true, tokens };
}

/** 樣板名稱：1～20 字，不能有角括號或引號 */
export function validName(s: unknown): string | null {
  const v = typeof s === 'string' ? s.trim().replace(/\s+/g, ' ') : '';
  return v.length >= 1 && [...v].length <= 20 && !/[<>"'`\\]/.test(v) ? v : null;
}

/** 表單（application/x-www-form-urlencoded 解析後）→ 設定值物件 */
export function tokensFromForm(f: Record<string, unknown>): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const k of Object.keys(FIELD_LABELS)) o[k] = f[k];
  for (const k of ['illustrations', 'double', 'btnSemantic']) o[k] = f[k] === 'on' || f[k] === '1' || f[k] === true;
  return o;
}

// ---------- 產生樣式 ----------
const SVG = (body: string, w = 48, h = 48) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
function patternCss(p: Pattern, color: string) {
  if (p === 'dots') return `${SVG(`<circle cx='4' cy='4' r='2' fill='${color}'/>`, 22, 22)}`;
  if (p === 'paws') return `${SVG(`<g fill='${color}' transform='rotate(-14 32 32)'><ellipse cx='32' cy='38' rx='8' ry='6.5'/><circle cx='22.5' cy='27' r='3.4'/><circle cx='29' cy='22' r='3.4'/><circle cx='36' cy='22' r='3.4'/><circle cx='42' cy='27.5' r='3.4'/></g>`, 64, 64)}`;
  if (p === 'diagonal') return `repeating-linear-gradient(135deg, ${color} 0 2px, transparent 2px 14px)`;
  return '';
}

/** 版本號：設定值的雜湊（純 JS，FNV-1a），網址帶著它就不會吃到舊的快取 */
export function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}


/** 線條顏色（#A2 第三節第 3 點） */
function lineColorOf(t: Resolved) {
  return t.lineColor === 'soft' ? '#aab2c5' : t.lineColor === 'ink' ? '#1f2533' : t.lineColor === 'primary' ? mix(t.primary, '#000000', 0.35) : shade(t.primary, 11);
}
/** 1.1.0：線條、陰影、質感、按鈕（數值照 #A2 文件第四節）。全部用縮寫或 background-image、box-shadow、outline、border，不寫 width、height、position、margin、padding、display、grid、flex */
function effects(t: Resolved, d: ReturnType<typeof derive>) {
  const px = LINE_PX[t.line];
  const lc = lineColorOf(t);
  const lip = t.tone === 'off' ? '#cdd3e1' : shade(t.primary, 11);
  const acc = t.btnColor === 'accent' ? accentButton(t.accent) : null;
  const btnBg = acc ? acc.face : t.primary;
  const onBtn = acc ? acc.on : onColor(btnBg);
  const edge = mix(btnBg, '#000000', 0.3);
  const rgbOf = (hex: string) => rgb(hex).join(', ');
  const N = px * 1.5 + 2;
  const L = Math.max(px, 1.5);
  const cardDepth: Record<Depth, string> = {
    none: 'none',
    soft: '0 6px 16px rgba(31, 37, 51, .14)',
    hard: `${N}px ${N}px 0 #1f2533`,
    lip: `0 4px 0 ${lip}, 0 10px 16px ${lip}4d`,
    glow: `0 8px 22px rgba(${rgbOf(t.primary)}, .35)`,
    tint: '0 2px 0 rgba(31, 37, 51, .07), 0 6px 12px rgba(31, 37, 51, .08)',
    stack: `4px 4px 0 -${L}px ${t.surface}, 4px 4px 0 0 ${lc}`,
  };
  let card = cardDepth[t.depth];
  if (t.double && t.depth === 'lip') card = `0 8px 0 ${lip}, 0 16px 18px ${lip}47`;
  const out = t.depth === 'hard' ? N : t.depth === 'lip' ? (t.double ? 8 : 4) : t.depth === 'stack' ? 4 : t.double ? 4 : 0;
  // 按鈕的陰影和底邊：按鈕面混 30% 黑，不用卡片外框的顏色（風格規範一之二第 1 點）
  const btnShadows: Record<Depth, string> = {
    none: 'none', soft: 'none', hard: `${N}px ${N}px 0 ${edge}`, lip: `0 4px 0 ${edge}`,
    glow: `0 4px 14px rgba(${rgbOf(btnBg)}, .4)`, tint: `0 4px 12px rgba(${rgbOf(btnBg)}, .35)`,
    stack: `3px 3px 0 ${t.accent}`,
  };
  let btnShadow = btnShadows[t.depth];
  let btnBorder = '';
  if (t.btnFx === 'block') {
    const e42 = mix(btnBg, '#000000', 0.42);
    btnBorder = `border: 3px solid ${e42};`;
    btnShadow = `inset 0 3px 0 rgba(255, 255, 255, .38), inset 0 -6px 0 rgba(0, 0, 0, .17), 0 4px 0 ${e42}`;
  }
  // 質感：只用 background-image 疊圖（底色留給 background-color，不被蓋掉）
  let btnImg = '', cardImg = '';
  if (t.gloss === 'grad') { btnImg = 'linear-gradient(180deg, rgba(255, 255, 255, .18), rgba(0, 0, 0, .06))'; cardImg = 'linear-gradient(180deg, rgba(255, 255, 255, .6), rgba(31, 37, 51, .025))'; }
  else if (t.gloss === 'gloss') {
    btnImg = 'linear-gradient(180deg, rgba(255, 255, 255, .42) 0, rgba(255, 255, 255, .1) 42%, rgba(0, 0, 0, .1) 100%)';
    cardImg = 'linear-gradient(180deg, #fff 0, #fff 40%, rgba(31, 37, 51, .05) 100%)';
    btnShadow = `${btnShadow === 'none' ? '' : btnShadow + ', '}inset 0 2px 0 rgba(255, 255, 255, .55)`;
  } else if (t.gloss === 'jelly') {
    btnImg = 'radial-gradient(ellipse 6px 4px at 17px 10px, rgba(255, 255, 255, .5) 0 55%, transparent 100%), linear-gradient(180deg, rgba(255, 255, 255, .3) 0, rgba(255, 255, 255, 0) 50%, rgba(0, 0, 0, .08) 100%)';
    cardImg = 'linear-gradient(180deg, rgba(255, 255, 255, .9) 0, rgba(255, 255, 255, 0) 55%, rgba(31, 37, 51, .04) 100%)';
    btnShadow = `${btnShadow === 'none' ? '' : btnShadow + ', '}inset 0 -4px 0 rgba(0, 0, 0, .13), inset 0 2px 0 rgba(255, 255, 255, .4)`;
  }
  const cardBorder = t.double ? 'border: 3px solid rgba(255, 255, 255, .9);' : px ? `border: ${px}px solid ${lc};` : 'border: 1px solid transparent;';
  const ring = t.double ? ` outline: 4px solid ${t.tone === 'off' ? lc : lip};` : '';
  const btnRule = t.gloss === 'flat' && btnShadow === 'none' && t.btnColor === 'primary' && !btnBorder ? '' : `
.btn-primary { --bs-btn-bg: ${btnBg}; --bs-btn-border-color: ${btnBg}; --bs-btn-color: ${onBtn}; --bs-btn-hover-bg: ${mix(btnBg, '#000000', 0.12)}; --bs-btn-hover-border-color: ${mix(btnBg, '#000000', 0.12)}; --bs-btn-hover-color: ${onBtn}; --bs-btn-active-bg: ${mix(btnBg, '#000000', 0.18)}; --bs-btn-active-border-color: ${mix(btnBg, '#000000', 0.18)}; --bs-btn-active-color: ${onBtn}; --bs-btn-disabled-bg: ${btnBg}; --bs-btn-disabled-border-color: ${btnBg}; --bs-btn-disabled-color: ${onBtn};${btnBorder ? ` ${btnBorder}` : ''}${btnImg ? ` background-image: ${btnImg};` : ''}${btnShadow !== 'none' ? ` box-shadow: ${btnShadow};` : ''} }`;
  const semantic = t.btnSemantic
    ? `
.btn-success { --bs-btn-bg: #15803d; --bs-btn-border-color: #15803d; --bs-btn-color: #ffffff; --bs-btn-hover-bg: #166534; --bs-btn-hover-border-color: #166534; --bs-btn-hover-color: #ffffff; }
.btn-danger { --bs-btn-bg: #b42318; --bs-btn-border-color: #b42318; --bs-btn-color: #ffffff; --bs-btn-hover-bg: #912018; --bs-btn-hover-border-color: #912018; --bs-btn-hover-color: #ffffff; }`
    : '';
  const rules = `
/* 1.1.0：線條、立體感、質感、按鈕 */
.card { ${cardBorder}${ring}${cardImg ? ` background-image: ${cardImg};` : ''} }${btnRule}${semantic}`;
  return { cardShadow: card, out, rules };
}

/** 後台頁選項左邊的小樣品：一張小卡的行內樣式（只反映顏色和造型） */
export function sampleStyle(input: Tokens): string {
  const t = resolve(input);
  const d = derive(t);
  const fx = effects(t, d);
  const px = LINE_PX[t.line];
  const lc = lineColorOf(t);
  return `background:${t.surface};border:${px || 1}px solid ${px ? lc : 'transparent'};box-shadow:${fx.cardShadow};border-radius:${RADIUS[t.radius].md}`;
}

/**
 * 設定值 → 樣式檔。只改共用主題的變數、底色花紋、頂列與手機底部分頁列的顏色。
 * 不碰任何尺寸、位置、對齊（共用介面模式第八節）。tokens=null（預設）回傳只有註解的空樣式。
 */
export function toCss(input: Tokens | null, name = '', customCss = ''): string {
  const t: Resolved | null = input ? resolve(input) : null;
  const head = `/* 外觀樣板 ${name.replace(/[^\p{L}\p{N} ]/gu, '')}｜appearance ${APPEARANCE_VERSION}｜由伺服器產生，不要手改 */\n`;
  // 第 3 層：自訂 CSS 放最後面（輸出前再檢查一次，資料表裡的壞資料不會送出去）
  const extra = customCss && checkCustomCss(customCss).ok ? `\n/* ===== 進階：自訂 CSS ===== */\n${customCss}\n` : '';
  if (!t) return head + extra;
  const d = derive(t);
  const r = RADIUS[t.radius];
  const pat = patternCss(t.pattern, mix(t.bg, t.ink, 0.07));
  const blob = t.illustrations
    ? `radial-gradient(circle at 100% 0, ${mix(t.accent, t.bg, 0.35)} 0 180px, transparent 181px), radial-gradient(circle at 0 100%, ${mix(t.primary, t.bg, 0.86)} 0 220px, transparent 221px)`
    : '';
  const layers = [blob, pat].filter(Boolean).join(', ');
  const v11 = usesV11(input!);
  const fx = v11 ? effects(t, d) : null;
  return `${head}:root, [data-bs-theme=light] {
  --kama-primary: ${d.primary}; --kama-primary-rgb: ${d.primaryRgb}; --kama-primary-hover: ${d.primaryHover};
  --kama-primary-subtle: ${d.primarySubtle}; --kama-primary-border: ${d.primaryBorder}; --kama-primary-text: ${d.primaryText}; --kama-on-primary: ${d.onPrimary};
  --kama-accent: ${d.accent}; --kama-on-accent: ${d.onAccent}; --kama-accent-soft: ${d.accentSoft};
  --kama-bg: ${d.bg}; --kama-inset-outer: ${insetOuter(d.bg, t.tone)}; --kama-surface: ${d.surface}; --kama-surface-2: ${d.surface2}; --kama-ink: ${d.ink}; --kama-muted: ${d.muted}; --kama-line: ${d.line};
  --kama-radius-sm: ${r.sm}; --kama-radius: ${r.md}; --kama-radius-lg: ${r.lg};
  --kama-shadow: ${v11 ? fx!.cardShadow : SHADOWS[t.shadow].css};${v11 ? ` --kama-shadow-out: ${fx!.out}px;` : ''}
  --kama-font: ${FONTS[t.font].stack};${fontSizeCss(t.fontSize)}
  --bs-body-bg: ${d.bg}; --bs-body-color: ${d.ink}; --bs-border-color: ${d.line}; --bs-secondary-color: ${d.muted};
  --bs-link-color: ${d.link}; --bs-link-hover-color: ${mix(d.link, '#000000', 0.15)};
  --bs-border-radius: ${r.md}; --bs-border-radius-sm: ${r.sm}; --bs-border-radius-lg: ${r.lg};
}
body { background-color: ${d.bg}; color: ${d.ink}; font-family: var(--kama-font);${layers ? ` background-image: ${layers}; background-attachment: fixed;` : ''} }
.card, .kama-acct-menu, .form-control, .form-select { background-color: ${d.surface}; color: ${d.ink}; }
.card { box-shadow: var(--kama-shadow); }${v11 ? fx!.rules : ''}
.text-muted, .text-body-secondary { color: ${d.muted} !important; }
/* 頂列 */
.kama-topbar { background: ${d.topbar}; border-bottom-color: ${mix(d.topbar, d.onTopbar, 0.12)}; }
.kama-brand, .kama-brand:hover, .kama-acct-who b { color: ${d.onTopbar}; }
.kama-brand-name small, .kama-acct-who small, .kama-acct-chev { color: ${d.topbarMuted}; }
.kama-brand-logo { background: ${d.accent}; color: ${d.onAccent}; }
.kama-tab { color: ${d.onTopbar}; }
.kama-tab:hover, .kama-acct-dd > summary:hover, .kama-acct-dd[open] > summary { background: ${d.topbarHover}; color: ${d.onTopbar}; }
.kama-tab.active, .kama-tab.active:hover { background: ${d.accent}; color: ${d.onAccent}; }
.kama-acct-av { background: ${d.accent}; color: ${d.onAccent}; }
.kama-acct-menu a, .kama-acct-menu button { color: ${d.ink}; }
.kama-acct-menu .kama-acct-out, .kama-acct-menu .kama-acct-out:hover { color: #b42318; }
@media (max-width: 575.98px) {
  .kama-tabs { background: ${d.topbar}; border-top-color: ${mix(d.topbar, d.onTopbar, 0.12)}; }
}
/* 底部連結區 */
.kama-foot { background: ${d.surface}; border-top-color: ${d.line}; color: ${d.muted}; }
.kama-foot-cols a, .kama-foot-bar a { color: ${d.muted}; }
.kama-foot-cols b { color: ${d.link}; }
${extra}`;
}

// ---------- 第 3 層：進階自訂 CSS（#A-23） ----------
export const CUSTOM_CSS_MAX = 20000;
const IMG_DATA = /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i;
/**
 * 檢查自訂 CSS：只能是 CSS，不能載入外部網址（防止從輸入框把資料送出去，登入頁、管理密碼頁也會套用）。
 * - 不收：<（HTML、</style>）、反斜線跳脫、@import、外部網址（http:、https:、//）、
 *   url() 只能是本站路徑（/ 開頭）或 data:image、javascript:、expression()、behavior、-moz-binding、src()、image-set()。
 * 第二道防線是網站的內容安全政策（appearanceCsp）。
 */
export function checkCustomCss(input: unknown): { ok: true; css: string } | { ok: false; errors: string[] } {
  const css = typeof input === 'string' ? input.replace(/\r\n?/g, '\n').trim() : '';
  const errors: string[] = [];
  if (css.length > CUSTOM_CSS_MAX) errors.push(`太長了：最多 ${CUSTOM_CSS_MAX} 個字`);
  if (/</.test(css)) errors.push('不能有 <（不能放 HTML，也不能寫 </style>）');
  if (/\\/.test(css)) errors.push('不能用反斜線 \\（跳脫寫法可能被拿來繞過檢查）');
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, ' ');
  if (/\/\*/.test(bare)) errors.push('註解 /* 沒有結束');
  if (/@import/i.test(bare)) errors.push('不能用 @import（不能載入其他樣式檔）');
  if (/(https?:|\/\/|ftp:)/i.test(bare.replace(/url\(\s*(['"]?)data:image\/[^)]*\)/gi, 'url()'))) errors.push('不能載入外部網址（http、https、//）；圖片只能用本站的檔案');
  if (/javascript:|vbscript:|expression\s*\(|behavior\s*:|-moz-binding|\bsrc\s*\(|image-set\s*\(|-webkit-image-set\s*\(/i.test(bare)) errors.push('不能用 javascript:、expression()、behavior、-moz-binding、src()、image-set()');
  for (const m of bare.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi)) {
    const u = m[2].trim();
    if (!(IMG_DATA.test(u) || (/^\/(?!\/)/.test(u) && !/[\s'"()]/.test(u)))) { errors.push(`url(${u.slice(0, 40)}) 不行：只能用本站路徑（/ 開頭）或 data:image`); break; }
  }
  const open = (bare.match(/\{/g) ?? []).length, close = (bare.match(/\}/g) ?? []).length;
  if (open !== close) errors.push('大括號 { } 數量對不起來');
  return errors.length ? { ok: false, errors } : { ok: true, css };
}

/**
 * 建議的內容安全政策（CSP）：圖片、字型只能從本站（和 data:）載入，連線只能回本站。
 * extraImg 給頭像等真的需要的外部圖片網域（例如 LINE、Google 頭像）。系統把它設成每個回應的 Content-Security-Policy。
 */
export function appearanceCsp(o: { extraImg?: string[] } = {}) {
  return [
    "default-src 'self'",
    `img-src 'self' data: ${(o.extraImg ?? []).join(' ')}`.trim(),
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');
}

/** 目前用的外觀 */
export interface Current { templateId: string; name: string; tokens: Tokens | null; customCss: string; version: string; /** 1.2.0：結構設定（沒設是 {}） */ look?: Look }
export const currentVersion = (tokens: Tokens | null, name: string, customCss = '') => hash(toCss(tokens, name, customCss));
