/** Hono 轉接：掛上樣式檔網址、處理「外觀」頁送出（權限與防偽由系統自己的後台檢查） */
import type { Context, Hono } from 'hono';
import { LOOK_FIELDS, contrastChecks, lookFields, resolve, parseLook, parseTokens, toCss, validateTokens, type Look, type LookSupport, type Tokens, AP_DEFAULT } from './core.js';
import type { Actor, AppearanceStore } from './store.js';

export interface AppearanceCssOptions {
  store: AppearanceStore;
  /** 樣式檔網址，預設 /appearance.css */
  path?: string;
  /** 誰可以用 ?ap= 預覽（通常是有 appearance.view 的管理員）。預設沒有人可以 */
  canPreview?: (c: Context) => boolean | Promise<boolean>;
  /** 1.1.0：「元件總覽」頁網址，預設 /appearance-kit（後台預覽框裡看按鈕、卡片、輸入框、標籤、提醒框、表格各一組，沒有真實資料也看得到造型） */
  kitPath?: string;
  /** 元件總覽要載入的樣式檔（共用主題等，照系統自己頁面的順序）；沒給就不掛這一頁 */
  kitCss?: string[];
  /** 安全模式網址：這一頁加 ?safe=1 時不套自訂 CSS（自訂 CSS 把畫面弄壞時用來救回）。預設 /admin/look */
  safePath?: string;
}

function decodeRaw(s: string | undefined | null): Record<string, unknown> | null {
  if (!s || s.length > 2000 || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
  try {
    const v = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}
/** 1.2.0：解開網址上的結構設定（?al=，base64url JSON）；只留清單裡的值 */
export function decodeLook(s: string | undefined | null, support?: LookSupport | null): Look | null {
  const raw = decodeRaw(s);
  return raw ? parseLook(raw, support) : null;
}
/** 解開網址上的設定值（base64url JSON）；格式或對比不合格回傳 null */
export function decodeTokens(s: string | undefined | null): Tokens | null {
  const raw = decodeRaw(s);
  const v = raw && validateTokens(raw);
  return v && v.ok ? v.tokens : null;
}

export function createAppearanceWeb(o: AppearanceCssOptions) {
  const path = o.path ?? '/appearance.css';
  const canPreview = async (c: Context) => (o.canPreview ? await o.canPreview(c) : false);
  const kitPath = o.kitPath ?? '/appearance-kit';
  return {
    path,
    kitPath,
    /** 掛上 GET 樣式檔：?v=版本（長快取）、?p=預覽設定值（不快取，只給 canPreview）、?p=…&check=1 回傳對比檢查 JSON */
    mount(app: Hono<any>) {
      if (o.kitCss?.length) {
        app.get(kitPath, async (c) => {
          if (!(await canPreview(c))) return c.text('沒有權限', 403);
          const href = await this.href(c);
          c.header('Cache-Control', 'no-store');
          c.header('X-Content-Type-Options', 'nosniff');
          return c.html(kitHtml([...o.kitCss!, ...(href ? [href] : [])]));
        });
      }
      app.get(path, async (c) => {
        const p = c.req.query('p');
        if (p !== undefined) {
          if (!(await canPreview(c))) return c.text('沒有權限預覽外觀', 403);
          const t = decodeTokens(p);
          if (c.req.query('check')) {
            // 對比不合格也要回傳結果給編輯區看，所以這裡只檢查格式
            const raw = decodeRaw(p);
            const fmt = raw ? parseTokens(raw) : null;
            c.header('Cache-Control', 'no-store');
            if (fmt && fmt.ok) { const a = resolve({ ...fmt.tokens, ownColors: false }); return c.json({ checks: contrastChecks(fmt.tokens), auto: { bg: a.bg, surface: a.surface, ink: a.ink, topbar: a.topbar } }); }
            return c.json({ error: '格式不對' }, 400);
          }
          c.header('Cache-Control', 'no-store');
          c.header('Content-Type', 'text/css; charset=utf-8');
          return c.body(t ? toCss(t, '預覽') : toCss(null, '預覽（格式或對比不合格，顯示預設）'));
        }
        const cur = await o.store.current();
        c.header('Content-Type', 'text/css; charset=utf-8');
        c.header('X-Content-Type-Options', 'nosniff');
        if (c.req.query('draft')) {
          // 第 3 層預覽：目前的樣板＋草稿 CSS（只給 canPreview）
          if (!(await canPreview(c))) return c.text('沒有權限預覽外觀', 403);
          c.header('Cache-Control', 'no-store');
          return c.body(toCss(cur.tokens, `${cur.name} 預覽`, await o.store.draftCss()));
        }
        if (c.req.query('safe')) {
          c.header('Cache-Control', 'no-store');
          return c.body(toCss(cur.tokens, `${cur.name} 安全模式`));
        }
        c.header('Cache-Control', c.req.query('v') === cur.version ? 'public, max-age=31536000, immutable' : 'public, max-age=60');
        return c.body(toCss(cur.tokens, cur.name, cur.customCss));
      });
    },
    /**
     * 1.2.0：前台頁交給 layout 1.8.0 的 look（page(cfg, { look })）。只回傳系統登記過的選項；
     * 管理員在外觀頁預覽（?al=）時回傳預覽的值。系統管理畫面不要呼叫（layout 也會忽略）。
     */
    async look(c: Context, support?: LookSupport | null): Promise<Look> {
      const al = c.req.query('al');
      if (al) { const v = decodeLook(al, support); if (v && (await canPreview(c))) return v; }
      return o.store.look(support);
    },
    /**
     * 這一頁要載入的樣式檔網址（放在共用主題和系統樣式檔後面）。
     * 預設外觀回傳 null＝不多載檔案；管理員預覽（?ap=）回傳預覽網址。
     */
    async href(c: Context): Promise<string | null> {
      const ap = c.req.query('ap');
      if (ap === AP_DEFAULT && (await canPreview(c))) return null; // 1.4.13：預覽「預設」＝不載入外觀樣式檔
      if (ap && decodeTokens(ap) && (await canPreview(c))) return `${path}?p=${ap}`;
      if (c.req.query('apc') && (await canPreview(c))) return `${path}?draft=1&t=${Date.now().toString(36)}`;
      const cur = await o.store.current();
      if (c.req.query('safe') && c.req.path.startsWith(o.safePath ?? '/admin/look')) return cur.tokens ? `${path}?safe=1` : null;
      return cur.tokens || cur.customCss ? `${path}?v=${cur.version}` : null;
    },
  };
}

const kitEsc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
/** 元件總覽：用共用主題的 class 排出每種元件各一組 */
export function kitHtml(css: string[]): string {
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>元件總覽</title>${css.map((h) => `<link rel="stylesheet" href="${kitEsc(h)}">`).join('')}</head>
<body><main class="container py-3 d-grid gap-3">
<section class="card card-body gap-2"><h1 class="h5 mb-0">按鈕</h1><div class="d-flex flex-wrap gap-2"><button class="btn btn-primary">主要按鈕</button><button class="btn btn-outline-primary">次要按鈕</button><button class="btn btn-light">一般按鈕</button><button class="btn btn-success">確認</button><button class="btn btn-danger">刪除</button><button class="btn btn-primary" disabled>不能按</button></div></section>
<section class="card card-body gap-2"><h2 class="h5 mb-0">卡片與文字</h2><p class="mb-0">這是一般文字，<a href="#" onclick="return false">這是連結</a>。</p><p class="text-muted small mb-0">這是次要說明文字。</p></section>
<section class="card card-body gap-2"><h2 class="h5 mb-0">輸入框</h2><label class="form-label mb-0" for="k1">名稱</label><input class="form-control" id="k1" value="範例文字"><select class="form-select" aria-label="選單"><option>選項一</option><option>選項二</option></select><label class="form-check mb-0"><input class="form-check-input" type="checkbox" checked> <span class="form-check-label">勾選項目</span></label></section>
<section class="card card-body gap-2"><h2 class="h5 mb-0">標籤與提醒</h2><div class="d-flex flex-wrap gap-2"><span class="badge text-bg-primary">主色</span><span class="badge text-bg-success">完成</span><span class="badge text-bg-warning">注意</span><span class="badge text-bg-danger">錯誤</span><span class="badge text-bg-light">一般</span></div>
<div class="alert alert-success mb-0" role="status">成功：已儲存。</div><div class="alert alert-warning mb-0" role="alert">注意：這件事要留意。</div><div class="alert alert-danger mb-0" role="alert">錯誤：沒有存成功。</div></section>
<section class="card card-body gap-2"><h2 class="h5 mb-0">表格</h2><div class="table-responsive"><table class="table mb-0"><thead><tr><th>名稱</th><th>狀態</th><th class="text-end">數量</th></tr></thead><tbody><tr><td>範例一</td><td><span class="badge text-bg-success">完成</span></td><td class="text-end">12</td></tr><tr><td>範例二</td><td><span class="badge text-bg-warning">等待</span></td><td class="text-end">3</td></tr></tbody></table></div></section>
</main></body></html>`;
}

export type AppearanceDone = { ok: true; done: string; preview?: boolean; /** 1.4.11：op=update 更新的是使用中的模板（網站已同步套用） */ live?: boolean } | { ok: false; errors: string[]; draft?: Tokens; css?: string; /** 1.3.0：送出失敗時送出的結構設定（給 appearancePage 的 lookDraft） */ look?: Look };

/**
 * 處理「外觀」頁的送出。form＝已解析的表單；op 也可以在網址 ?op=（「另存」按鈕用 formaction）。
 * 系統要先檢查 appearance.edit 權限和防偽欄位。
 */
export async function handleAppearanceForm(store: AppearanceStore, f: Record<string, unknown>, actor: Actor, queryOp?: string | null, o: { canCss?: boolean; /** 1.2.0：系統登記的結構選項（layout 1.8.0 的 lookSupportOf(cfg)） */ lookSupport?: LookSupport | null } = {}): Promise<AppearanceDone> {
  const op = String(queryOp || f.op || '');
  if (op === 'look_apply') {
    const r = await store.applyLook(f, o.lookSupport, actor);
    return r.ok ? { ok: true, done: '已套用結構設定（只影響前台，系統管理畫面不變）。' } : r;
  }
  if (op.startsWith('css_')) {
    // 第 3 層：要另外有 appearance.css 權限（系統傳 canCss）
    if (!o.canCss) return { ok: false, errors: ['沒有權限：只有能改「進階：自訂 CSS」的角色可以用'] };
    if (op === 'css_preview') {
      const r = await store.previewCss(f.css);
      return r.ok ? { ok: true, done: '下面的預覽框是草稿的樣子，只有你看得到；按「套用」才會換給大家。', preview: true } : { ...r, css: String(f.css ?? '') };
    }
    if (op === 'css_apply') {
      const r = await store.applyCss(f.css, actor);
      return r.ok ? { ok: true, done: '已套用自訂 CSS，全站（含登入頁）一起換了。' } : { ...r, css: String(f.css ?? '') };
    }
    if (op === 'css_clear') {
      await store.applyCss('', actor);
      return { ok: true, done: '已清除自訂 CSS。' };
    }
  }
  const tokensIn = () => {
    const o: Record<string, unknown> = {};
    for (const k of ['primary', 'accent', 'bg', 'surface', 'ink', 'topbar', 'radius', 'font', 'fontSize', 'shadow', 'pattern', 'tone', 'form', 'line', 'lineColor', 'depth', 'gloss', 'btnFx', 'btnColor']) o[k] = typeof f[k] === 'string' ? (f[k] as string).trim().toLowerCase() : f[k];
    o.mode = 'custom';
    for (const k of ['illustrations', 'double', 'btnSemantic', 'ownColors']) o[k] = f[k] === 'on' || f[k] === '1' || f[k] === true;
    return o;
  };
  const draftOf = (o: Record<string, unknown>): Tokens | undefined => {
    const hex = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v) ? v : d);
    const sel = <T extends string>(v: unknown, d: T) => (typeof v === 'string' && /^[a-z]{2,10}$/.test(v) ? (v as T) : d);
    const opt = <T extends string>(v: unknown) => (typeof v === 'string' && /^[a-z]{2,10}$/.test(v) ? (v as T) : undefined);
    return { tone: opt(o.tone), form: opt(o.form), line: opt(o.line), lineColor: opt(o.lineColor), depth: opt(o.depth), gloss: opt(o.gloss), btnFx: opt(o.btnFx), btnColor: opt(o.btnColor), double: o.double === true, btnSemantic: o.btnSemantic === true, ...(o.ownColors === true ? { ownColors: true } : {}), mode: 'custom', primary: hex(o.primary, '#0f766e'), accent: hex(o.accent, '#ecf4f3'), bg: hex(o.bg, '#f5f6fa'), surface: hex(o.surface, '#ffffff'), ink: hex(o.ink, '#1f2533'), topbar: hex(o.topbar, '#ffffff'), radius: sel(o.radius, 'md'), font: sel(o.font, 'system'), shadow: sel(o.shadow, 'soft'), pattern: sel(o.pattern, 'none'), illustrations: o.illustrations === true };
  };
  if (op === 'apply_all') {
    // 1.3.0「自己定義」一次送出規格＋風格。有 dirty_look／dirty_tokens（頁面腳本給的 0／1）就只存有改的那一半；
    // 沒有腳本（兩個都空）時兩半都存。先全部檢查，有錯一個都不存
    const tracked = f.dirty_look === '0' || f.dirty_look === '1' || f.dirty_tokens === '0' || f.dirty_tokens === '1';
    const keys = lookFields(o.lookSupport);
    const doLook = keys.length > 0 && (!tracked || f.dirty_look === '1');
    const doTok = !tracked || f.dirty_tokens === '1';
    const t = tokensIn();
    const lookIn = parseLook(f, o.lookSupport);
    if (!doLook && !doTok) return { ok: false, errors: ['沒有改任何設定，所以沒有存。'], draft: draftOf(t), look: lookIn };
    const errors: string[] = [];
    if (doLook) for (const k of keys) if (f[k] !== undefined && !parseLook({ [k]: f[k] }, o.lookSupport)[k]) errors.push(`${LOOK_FIELDS[k].label}的值不在可選清單裡`);
    if (doTok) { const v = validateTokens(t); if (!v.ok) errors.push(...v.errors); }
    if (errors.length) return { ok: false, errors, draft: draftOf(t), look: lookIn };
    if (doLook) { const r = await store.applyLook(f, o.lookSupport, actor); if (!r.ok) return { ...r, draft: draftOf(t), look: lookIn }; }
    if (doTok) { const r = await store.applyCustom(t, actor); if (!r.ok) return { ...r, draft: draftOf(t), look: lookIn }; }
    return { ok: true, done: doLook && doTok ? '已套用規格和風格（只影響前台，系統管理畫面不變）。' : doLook ? '已套用規格（只影響前台，系統管理畫面不變）。' : '已套用你調的風格。' };
  }
  if (op === 'apply') {
    const r = await store.apply(String(f.id ?? ''), actor);
    return r.ok ? { ok: true, done: '已套用樣板。' } : r;
  }
  if (op === 'custom') {
    const t = tokensIn();
    const r = await store.applyCustom(t, actor);
    return r.ok ? { ok: true, done: '已套用你編輯的外觀。' } : { ...r, draft: draftOf(t) };
  }
  if (op === 'save') {
    const t = tokensIn();
    const r = await store.saveTemplate(f.name, t, actor);
    return r.ok ? { ok: true, done: `已另存成樣板「${String(f.name).trim()}」（還沒套用）。` } : { ...r, draft: draftOf(t) };
  }
  if (op === 'update') {
    // 1.4.11「繼續編輯」：把編輯區的顏色與風格存回同一款自定義模板（欄位 tpl＝模板編號）；規格有改也一起套用。先全部檢查，有錯一個都不存
    const t = tokensIn();
    const keys = lookFields(o.lookSupport);
    const lookIn = parseLook(f, o.lookSupport);
    const doLook = keys.length > 0 && f.dirty_look === '1';
    const errors: string[] = [];
    if (doLook) for (const k of keys) if (f[k] !== undefined && !parseLook({ [k]: f[k] }, o.lookSupport)[k]) errors.push(`${LOOK_FIELDS[k].label}的值不在可選清單裡`);
    const v = validateTokens(t);
    if (!v.ok) errors.push(...v.errors);
    if (errors.length) return { ok: false, errors, draft: draftOf(t), look: lookIn };
    const r = await store.updateTemplate(String(f.tpl ?? ''), t, actor);
    if (!r.ok) return { ...r, draft: draftOf(t), look: lookIn };
    if (doLook) { const r2 = await store.applyLook(f, o.lookSupport, actor); if (!r2.ok) return { ...r2, draft: draftOf(t), look: lookIn }; }
    return { ok: true, done: `已更新模板「${r.name}」${r.live ? '，網站已同步套用' : ''}。`, live: r.live };
  }
  if (op === 'delete') {
    const r = await store.deleteTemplate(String(f.id ?? ''), actor);
    return r.ok ? { ok: true, done: '已刪除模板。' } : r;
  }
  if (op === 'restore_presets') {
    const r = await store.restorePresets(actor);
    return r.ok ? { ok: true, done: `已還原 ${r.count} 個預設模板。` } : r;
  }
  if (op === 'hide' || op === 'unhide') {
    const r = await store.setTemplateHidden(String(f.id ?? ''), op === 'hide', actor);
    if (!r.ok) return r;
    return { ok: true, done: op === 'hide' ? `已隱藏模板「${r.name}」。如需再次顯示，請至「已隱藏」分類（眼睛圖示）取消隱藏。` : `模板「${r.name}」已取消隱藏。` };
  }
  if (op === 'reset') {
    await store.reset(actor);
    return { ok: true, done: '已回復預設。' };
  }
  return { ok: false, errors: ['看不懂要做什麼'] };
}
