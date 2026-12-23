/**
 * core 1.0.0：各模組共用的小函式（只用 Web 標準 API，Node、Vercel、Cloudflare 都能跑）。
 * 目的：escapeHtml、sha256、比對、同站檢查、表名前綴檢查原本分別寫在 3～10 個模組裡，改一處漏兩處。
 * 新模組直接用這裡的；舊模組下次出新版時順手改引用，不為了這個重發版（#A-67）。
 */

export const CORE_VERSION = '1.0.0';

const HTML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** 放進 HTML 前跳脫（文字與屬性都適用）；null、undefined 變空字串 */
export const escapeHtml = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => HTML[c]!);

const utf8 = (s: string) => new TextEncoder().encode(s);
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
/** SHA-256，回小寫十六進位字串 */
export async function sha256(s: string | Uint8Array): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', typeof s === 'string' ? utf8(s) : s));
}

/** 固定時間比對（長度不同直接 false；相同長度不會因為提早不同而變快） */
export function timingSafeEqual(a: string | Uint8Array, b: string | Uint8Array): boolean {
  const x = typeof a === 'string' ? utf8(a) : a;
  const y = typeof b === 'string' ? utf8(b) : b;
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i]! ^ y[i]!;
  return d === 0;
}

/**
 * 同站檢查（規範第十節第 15 點）：瀏覽器送的 `Sec-Fetch-Site: same-origin` 就放行；
 * 沒有這個標頭時，Origin 的主機要和 Host 一樣；兩個都沒有（例如命令列工具）不放行。
 * 與 auth 1.0.1 的 `isSameOrigin` 行為相同。
 */
export function sameOrigin(headers: Headers): boolean {
  const site = headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = headers.get('origin'), host = headers.get('host');
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

const PREFIX = /^[a-z_][a-z0-9_]*$/;
/** 資料表前綴只能是小寫英文、數字、底線且不以數字開頭（空字串放行＝不加前綴）；建表前呼叫，擋 SQL 拼接 */
export function assertPrefix(prefix: string | null | undefined, who = ''): string {
  const p = prefix ?? '';
  if (p !== '' && !PREFIX.test(p)) throw new Error(`${who ? who + '：' : ''}資料表前綴只能用小寫英文、數字、底線，且不能以數字開頭`);
  return p;
}

/** 隨機編號（預設 16 位元組＝32 個十六進位字） */
export function newId(bytes = 16): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
