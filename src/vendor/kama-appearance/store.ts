/** 資料層：只吃一個執行 SQL 的函式（pg、@neondatabase/serverless、postgres.js 都能接） */
import { PRESETS, checkCustomCss, currentVersion, validName, validateTokens, type Current, type Template, type Tokens, type Look, LOOK_DEFAULT, LOOK_FIELDS, lookFields, lookSummary, parseLook, type LookSupport, LOCKED_PRESET } from './core.js';
import { tableNames } from './schema.js';

export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }>;
export interface Actor { id: string | null; name: string }
/** 每次套用、修改都會呼叫（接 audit 模組或系統自己的異動紀錄）：動作、對象、改前、改後 */
export type OnChange = (actor: Actor, action: string, target: string, before: string | null, after: string | null) => Promise<void> | void;

export interface AppearanceStoreOptions {
  query: Query;
  prefix?: string;
  onChange?: OnChange;
  /** 讀目前外觀的快取秒數（預設 30；測試給 0） */
  cacheSeconds?: number;
  now?: () => number;
}

export type ApplyResult = { ok: true } | { ok: false; errors: string[] };

const summary = (t: Tokens | null) => (t ? `主色 ${t.primary}、底色 ${t.bg}、頂列 ${t.topbar}、圓角 ${t.radius}、字型 ${t.font}` : '預設');

export function createAppearanceStore(o: AppearanceStoreOptions) {
  const t = tableNames(o.prefix);
  const q = o.query;
  const now = o.now ?? (() => Date.now());
  const ttl = (o.cacheSeconds ?? 30) * 1000;
  let cache: { at: number; value: Current } | null = null;
  const log: OnChange = async (...a) => { await o.onChange?.(...a); };

  const store = {
    /** 現成樣板＋自己另存的樣板 */
    async templates(): Promise<Template[]> {
      const r = await q(`SELECT id, name, tokens FROM ${t.templates} ORDER BY created_at, name`);
      const own = r.rows.map((x) => ({ id: String(x.id), name: String(x.name), tokens: x.tokens as Tokens, builtin: false }));
      // 1.4.8：刪掉的預設模板不列出來（「預設」那一款刪不掉）
      const gone = new Set(await store.deletedPresets());
      return [...PRESETS.filter((x) => !gone.has(x.id)), ...own];
    },
    async template(id: string) {
      return (await store.templates()).find((x) => x.id === id) ?? null;
    },
    /** 目前用的外觀（有快取） */
    async current(): Promise<Current> {
      if (cache && now() - cache.at < ttl) return cache.value;
      const r = await q(`SELECT template_id, name, tokens, custom_css, look FROM ${t.state} WHERE id = 1`);
      const row = r.rows[0];
      let tokens = (row?.tokens as Tokens | null) ?? null;
      // 資料表裡的值也再檢查一次：不合格就當預設（不讓壞資料產生樣式）
      if (tokens && !validateTokens(tokens as unknown as Record<string, unknown>).ok) tokens = null;
      const name = tokens ? String(row?.name ?? '自訂') : '預設';
      const customCss = String(row?.custom_css ?? '');
      const value: Current = { templateId: tokens ? String(row?.template_id ?? 'custom') : 'default', name, tokens, customCss, version: currentVersion(tokens, name, customCss), look: parseLook(row?.look) };
      cache = { at: now(), value };
      return value;
    },
    clearCache() { cache = null; },
    async setState(templateId: string, name: string, tokens: Tokens | null, actor: Actor) {
      await q(
        `INSERT INTO ${t.state} (id, template_id, name, tokens, updated_by, updated_at) VALUES (1,$1,$2,$3,$4,now())
         ON CONFLICT (id) DO UPDATE SET template_id = EXCLUDED.template_id, name = EXCLUDED.name, tokens = EXCLUDED.tokens, updated_by = EXCLUDED.updated_by, updated_at = now()`,
        [templateId, name, tokens ? JSON.stringify(tokens) : null, actor.id],
      );
      cache = null;
    },
    /** 一鍵套用某個樣板 */
    async apply(templateId: string, actor: Actor): Promise<ApplyResult> {
      const tpl = await store.template(templateId);
      if (!tpl) return { ok: false, errors: ['找不到這個樣板'] };
      const before = await store.current();
      await store.setState(tpl.id, tpl.name, tpl.tokens, actor);
      await log(actor, '套用外觀樣板', '外觀', before.name, tpl.name);
      return { ok: true };
    },
    /** 自己編輯後套用（伺服器檢查格式與對比） */
    async applyCustom(input: Record<string, unknown>, actor: Actor): Promise<ApplyResult> {
      const v = validateTokens(input);
      if (!v.ok) return v;
      const before = await store.current();
      await store.setState('custom', '自訂', v.tokens, actor);
      await log(actor, '修改外觀', '外觀', `${before.name}（${summary(before.tokens)}）`, `自訂（${summary(v.tokens)}）`);
      return { ok: true };
    },
    /** 另存成新樣板（不會自動套用） */
    async saveTemplate(nameIn: unknown, input: Record<string, unknown>, actor: Actor): Promise<ApplyResult & { id?: string }> {
      const name = validName(nameIn);
      if (!name) return { ok: false, errors: ['樣板名稱要 1～20 個字，不能有 < > 引號'] };
      if ((await store.templates()).some((x) => x.name === name)) return { ok: false, errors: ['已經有同名的樣板'] };
      const v = validateTokens(input);
      if (!v.ok) return v;
      const id = 'c-' + Math.random().toString(36).slice(2, 10) + now().toString(36);
      await q(`INSERT INTO ${t.templates} (id, name, tokens, created_by) VALUES ($1,$2,$3,$4)`, [id, name, JSON.stringify(v.tokens), actor.id]);
      await log(actor, '新增外觀樣板', name, null, summary(v.tokens));
      return { ok: true, id };
    },
    /** 1.4.11：更新自己另存的模板（「繼續編輯」用）。名稱不變；這一款正在使用時，目前外觀一起換成新的設定 */
    async updateTemplate(id: string, input: Record<string, unknown>, actor: Actor): Promise<ApplyResult & { name?: string; live?: boolean }> {
      if (PRESETS.some((x) => x.id === id)) return { ok: false, errors: ['預設模板無法直接更新，請點選「複製」後另存'] };
      const v = validateTokens(input);
      if (!v.ok) return v;
      const old = await q(`SELECT name, tokens FROM ${t.templates} WHERE id = $1`, [id]);
      if (!old.rows.length) return { ok: false, errors: ['找不到此模板'] };
      const name = String(old.rows[0].name);
      await q(`UPDATE ${t.templates} SET tokens = $2 WHERE id = $1`, [id, JSON.stringify(v.tokens)]);
      await log(actor, '更新外觀樣板', name, summary(old.rows[0].tokens as Tokens), summary(v.tokens));
      const live = (await store.current()).templateId === id;
      if (live) await store.setState(id, name, v.tokens, actor);
      return { ok: true, name, live };
    },
    /** 刪掉模板。自己另存的：從資料表刪掉。1.4.8 預設模板也能刪（「預設」那一款除外）：記在 deleted_presets，可用 restorePresets 整批還原。
     *  正在用的也可以刪，畫面照舊，因為目前外觀另外存了一份 */
    async deleteTemplate(id: string, actor: Actor): Promise<ApplyResult> {
      const preset = PRESETS.find((x) => x.id === id);
      if (preset) {
        if (preset.id === LOCKED_PRESET) return { ok: false, errors: ['「預設」為全系統共用的標準外觀，無法刪除'] };
        const gone = await store.deletedPresets();
        if (gone.includes(id)) return { ok: false, errors: ['找不到此模板'] };
        await q(`UPDATE ${t.state} SET deleted_presets = $1 WHERE id = 1`, [JSON.stringify([...gone, id])]);
        await log(actor, '刪除外觀樣板', preset.name, preset.name, null);
        return { ok: true };
      }
      const r = await q(`DELETE FROM ${t.templates} WHERE id = $1 RETURNING name`, [id]);
      if (!r.rows.length) return { ok: false, errors: ['找不到此模板'] };
      await log(actor, '刪除外觀樣板', String(r.rows[0].name), String(r.rows[0].name), null);
      return { ok: true };
    },
    /** 1.4.8：刪掉的預設模板編號。資料表還沒加欄位時回空陣列 */
    async deletedPresets(): Promise<string[]> {
      try {
        const r = await q(`SELECT deleted_presets FROM ${t.state} WHERE id = 1`);
        const v = r.rows[0]?.deleted_presets;
        return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== 'default' && PRESETS.some((p) => p.id === x)) : [];
      } catch { return []; }
    },
    /** 1.4.8：把刪掉的預設模板全部還原 */
    async restorePresets(actor: Actor): Promise<ApplyResult & { count?: number }> {
      const gone = await store.deletedPresets();
      if (!gone.length) return { ok: false, errors: ['目前沒有已刪除的預設模板'] };
      await q(`UPDATE ${t.state} SET deleted_presets = NULL WHERE id = 1`);
      await log(actor, '還原預設外觀樣板', '外觀', null, gone.map((id) => PRESETS.find((p) => p.id === id)?.name ?? id).join('、'));
      return { ok: true, count: gone.length };
    },
    // ---------- 1.4.7 隱藏模板（清單裡不想看到的收起來；不影響正在用的外觀） ----------
    /** 隱藏中的模板編號。資料表還沒加 hidden_templates 欄（系統還沒重跑建表）時回空陣列，不讓外觀頁壞掉 */
    async hiddenTemplates(): Promise<string[]> {
      try {
        const r = await q(`SELECT hidden_templates FROM ${t.state} WHERE id = 1`);
        const v = r.rows[0]?.hidden_templates;
        // 1.4.12：舊資料裡若隱藏過「預設」，讀出來時就還原
        return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length <= 60 && x !== LOCKED_PRESET).slice(0, 200) : [];
      } catch { return []; }
    },
    /** 隱藏／取消隱藏一個模板。正在用的那個不能隱藏；不存在的編號不收 */
    async setTemplateHidden(id: string, on: boolean, actor: Actor): Promise<ApplyResult & { name?: string }> {
      const all = await store.templates();
      const tpl = all.find((x) => x.id === id);
      if (!tpl) return { ok: false, errors: ['找不到此模板'] };
      if (on && id === LOCKED_PRESET) return { ok: false, errors: ['「預設」為全系統共用的標準外觀，無法隱藏'] };
      if (on && (await store.current()).templateId === id) return { ok: false, errors: ['使用中的模板無法隱藏'] };
      const ids = new Set(all.map((x) => x.id));
      const cur = (await store.hiddenTemplates()).filter((x) => ids.has(x) && x !== id);
      if (on) cur.push(id);
      await q(`UPDATE ${t.state} SET hidden_templates = $1 WHERE id = 1`, [cur.length ? JSON.stringify(cur) : null]);
      await log(actor, on ? '隱藏外觀樣板' : '取消隱藏外觀樣板', tpl.name, null, null);
      return { ok: true, name: tpl.name };
    },
    /** 回復預設：樣板回到預設，自訂 CSS 也清掉 */
    async reset(actor: Actor): Promise<ApplyResult> {
      const before = await store.current();
      await store.setState('default', '預設', null, actor);
      if (before.customCss) await q(`UPDATE ${t.state} SET custom_css = '', draft_css = '' WHERE id = 1`);
      if (Object.keys(before.look ?? {}).length) { await q(`UPDATE ${t.state} SET look = NULL WHERE id = 1`); await log(actor, '結構設定回復預設', '外觀', lookSummary(before.look), '預設'); }
      cache = null;
      await log(actor, '外觀回復預設', '外觀', before.customCss ? `${before.name}＋自訂 CSS：\n${before.customCss}` : before.name, '預設');
      return { ok: true };
    },
    // ---------- 1.2.0 結構設定（只影響前台） ----------
    /** 前台頁交給 layout 的 look（只回傳這個系統登記過的）；系統管理畫面不要傳 */
    async look(support?: LookSupport | null): Promise<Look> {
      return parseLook((await store.current()).look, support);
    },
    /** 套用結構設定：只收清單裡、又是系統登記過的值；沒列到的照舊 */
    async applyLook(input: Record<string, unknown>, support: LookSupport | null | undefined, actor: Actor): Promise<ApplyResult> {
      if (!support || !lookFields(support).length) return { ok: false, errors: ['這個系統還沒登記可以調的結構設定'] };
      const before = await store.current();
      const next: Record<string, string> = { ...(before.look ?? {}) };
      const errors: string[] = [];
      for (const k of lookFields(support)) {
        if (input[k] === undefined) continue;
        const v = parseLook({ [k]: input[k] }, support)[k];
        if (!v) { errors.push(`${LOOK_FIELDS[k].label}的值不在可選清單裡`); continue; }
        if (v === LOOK_DEFAULT[k]) delete next[k]; else next[k] = v;
      }
      if (errors.length) return { ok: false, errors };
      const after = parseLook(next);
      if (lookSummary(after) === lookSummary(before.look)) return { ok: true };
      await q(`UPDATE ${t.state} SET look = $1, updated_by = $2, updated_at = now() WHERE id = 1`, [Object.keys(after).length ? JSON.stringify(after) : null, actor.id]);
      cache = null;
      await log(actor, '修改結構設定', '外觀', lookSummary(before.look), lookSummary(after));
      return { ok: true };
    },
    // ---------- 第 3 層：進階自訂 CSS ----------
    /** 預覽中的草稿（只給有權限的人看） */
    async draftCss(): Promise<string> {
      return String((await q(`SELECT draft_css FROM ${t.state} WHERE id = 1`)).rows[0]?.draft_css ?? '');
    },
    /** 存成草稿給預覽框用（不影響別人） */
    async previewCss(input: unknown): Promise<ApplyResult> {
      const v = checkCustomCss(input);
      if (!v.ok) return v;
      await q(`UPDATE ${t.state} SET draft_css = $1 WHERE id = 1`, [v.css]);
      return { ok: true };
    },
    /** 套用自訂 CSS（全站，含登入頁）；記改前、改後全文 */
    async applyCss(input: unknown, actor: Actor): Promise<ApplyResult> {
      const v = checkCustomCss(input);
      if (!v.ok) return v;
      const before = await store.current();
      if (before.customCss === v.css) return { ok: true };
      await q(`UPDATE ${t.state} SET custom_css = $1, draft_css = $1, updated_by = $2, updated_at = now() WHERE id = 1`, [v.css, actor.id]);
      cache = null;
      await log(actor, v.css ? '修改自訂 CSS' : '清除自訂 CSS', '外觀', before.customCss || null, v.css || null);
      return { ok: true };
    },
  };
  return store;
}
export type AppearanceStore = ReturnType<typeof createAppearanceStore>;
