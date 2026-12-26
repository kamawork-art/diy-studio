import type { Hono } from "hono";
import type { App } from "./app.js";
import { listProducts } from "./shop.js";
import { cleanSets, DEFAULT_SET, listSets, SET_KINDS, setKindOf, type AssetSet, type SetKind } from "./sets.js";
import { passwordActor } from "./vendor/kama-audit/index.js";
import { newId } from "./vendor/kama-core/index.js";
import { dangerZone, esc, saveBar } from "./web.js";

const actor = passwordActor();
const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
type Item = { id: string; name: string; sets: string[] };

/** 頁面最上面的素材庫切換 */
export function setBar(kind: SetKind, sets: AssetSet[], cur: string, items: Item[]): string {
  const { path } = SET_KINDS[kind];
  return `<nav class="kama-chips mb-3" aria-label="素材庫">${sets
    .map((s) => `<a class="ds-chip-link ${s.id === cur ? "on" : ""}" href="${path}${s.id === DEFAULT_SET ? "" : `?lib=${esc(s.id)}`}"${s.id === cur ? ' aria-current="page"' : ""}>${esc(s.name)}<small>${items.filter((x) => x.sets.includes(s.id)).length}</small></a>`)
    .join("")}<a class="ds-chip-link ${cur === "new" ? "on" : ""}" href="${path}?lib=new"${cur === "new" ? ' aria-current="page"' : ""}>＋ 新增素材庫</a></nav>`;
}

export function newSetForm(kind: SetKind, items: Item[]): string {
  const k = SET_KINDS[kind], n = items.filter((x) => x.sets.includes(DEFAULT_SET)).length;
  const pick = (id: string, v: string, on: boolean, title: string, note: string) => `<div class="col"><input class="btn-check" type="radio" name="from" id="${id}" value="${v}" ${on ? "checked" : ""}><label class="kama-choice" for="${id}"><b>${title}</b><span class="form-text">${note}</span></label></div>`;
  return `<form method="post" action="/admin/sets/${kind}/new" class="vstack gap-3"><div class="ds-panel"><h2 class="fs-6 fw-bold mb-3">新增素材庫</h2><div class="row g-3">
    <div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="set-name">名稱</label><input class="form-control" id="set-name" name="name" required maxlength="20" placeholder="例如：貓咪系列"></div>
    <div class="col-12"><div class="form-label fs-6 fw-medium" id="set-from">起始內容</div><div class="row row-cols-1 row-cols-md-2 g-2" role="radiogroup" aria-labelledby="set-from">
      ${pick("from-0", "", true, "空白", `之後自行${kind === "sticker" ? "上傳" : "新增"}或挑選`)}${pick("from-1", DEFAULT_SET, false, "帶入預設素材庫", `全部${k.item}，共 ${n} ${k.unit}`)}</div></div></div></div>
    ${saveBar("建立素材庫")}</form>`;
}

/** 目前素材庫的設定：挑選現有素材、套用到商品、改名與刪除 */
export async function setPanels(app: App, kind: SetKind, cur: AssetSet, items: Item[], thumb: (x: any) => string): Promise<string> {
  const k = SET_KINDS[kind], own = cur.id !== DEFAULT_SET;
  const products = (await listProducts(app.db, false)).filter((p) => setKindOf(p.mode) === kind);
  const rest = items.filter((x) => !x.sets.includes(cur.id));
  const empty = rest.length === items.length;
  const act = `/admin/sets/${kind}/${esc(cur.id)}`;
  return `${
    rest.length
      ? `<details class="ds-panel" ${own && empty ? "open" : ""}><summary class="fw-semibold">由其他素材庫挑選（${rest.length}）</summary><form method="post" action="${act}/add" class="mt-3"><div class="row row-cols-2 row-cols-md-3 row-cols-xl-4 g-2 mb-3">${rest
          .map((x) => `<div class="col"><label class="ds-line ds-pick w-100 h-100"><input class="form-check-input m-0" type="checkbox" name="items" value="${esc(x.id)}">${thumb(x)}<span class="text-truncate">${esc(x.name)}</span></label></div>`)
          .join("")}</div><p class="form-text mt-0 mb-3">同一個${k.item}可放在多個素材庫；內容只有一份，修改時會一併更新。</p><button class="btn btn-outline-primary">加入「${esc(cur.name)}」</button></form></details>`
      : ""
  }
  <form method="post" action="${act}/products" class="ds-panel"><h2 class="fs-6 fw-bold mb-3">套用到商品</h2>${
    products.length
      ? `<div class="kama-chips" role="group">${products.map((p) => `<label class="kama-chip fs-6"><input type="checkbox" name="products" value="${esc(p.id)}" ${p.sets.includes(cur.id) ? "checked" : ""}> <span>${esc(p.name)}</span></label>`).join("")}</div><p class="form-text mt-2 mb-3">買家設計勾選的商品時，可使用此素材庫。新商品自動使用預設素材庫。</p><button class="btn btn-outline-primary">儲存套用商品</button>`
      : `<p class="ds-sub mb-0">尚無可套用的商品，請先至<a href="/admin/products">產品</a>新增。</p>`
  }</form>
  ${
    own
      ? `<form method="post" action="${act}" class="ds-panel"><h2 class="fs-6 fw-bold mb-3">素材庫名稱</h2><div class="row g-3"><div class="col-12 col-md-6"><label class="form-label fs-6 fw-medium" for="set-name">名稱</label><input class="form-control" id="set-name" name="name" value="${esc(cur.name)}" required maxlength="20"></div><div class="col-12"><button class="btn btn-outline-primary" name="op" value="save">儲存名稱</button></div></div></form>
        ${dangerZone({ action: act, title: "刪除素材庫", note: `只放在此素材庫的${k.item}將移至預設素材庫並停用；已使用的設計與訂單不受影響。`, button: "刪除素材庫", ask: `確定要刪除素材庫「${cur.name}」嗎？只放在此素材庫的${k.item}將移至預設素材庫並停用。` })}`
      : ""
  }`;
}

export function mountSets(web: Hono<any>, app: App) {
  web.post("/admin/sets/:kind/:id/:what?", async (c) => {
    const { kind: rawKind, id, what } = c.req.param() as { kind: string; id: string; what?: string };
    if (rawKind !== "sticker" && rawKind !== "bead") return c.notFound();
    const kind: SetKind = rawKind, k = SET_KINDS[kind];
    const form = await c.req.parseBody({ all: true });
    const go = (lib: string, key: "ok" | "e", m: string) => c.redirect(`${k.path}?${lib === DEFAULT_SET ? "" : `lib=${lib}&`}${key}=${encodeURIComponent(m)}`, 303);
    const sets = await listSets(app.db, kind);
    const many = (v: unknown) => ([] as unknown[]).concat(v ?? []).map(String);

    if (id === "new") {
      const name = str(form.name, 20);
      if (!name) return go("new", "e", "請填寫素材庫名稱。");
      if (sets.some((s) => s.name === name)) return go("new", "e", "已有同名的素材庫，請改用其他名稱。");
      const sid = newId(6);
      const n = await app.db.tx(async (q) => {
        await q("INSERT INTO ds_sets (id, kind, name) VALUES ($1,$2,$3)", [sid, kind, name]);
        return form.from === DEFAULT_SET ? (await q(`UPDATE ${k.table} SET sets = array_append(sets, $1) WHERE $2 = ANY(sets)`, [sid, DEFAULT_SET])).rowCount : 0;
      });
      await app.audit.record({ actor, action: "新增素材庫", entity: { type: "set", id: sid, label: name }, summary: `${k.item} ${n ?? 0} ${k.unit}` });
      return go(sid, "ok", `已建立素材庫「${name}」`);
    }

    const cur = sets.find((s) => s.id === id);
    if (!cur) return c.notFound();
    const log = (action: string, summary?: string) => app.audit.record({ actor, action, entity: { type: "set", id, label: cur.name }, summary });

    if (what === "add") {
      const ids = many(form.items);
      if (!ids.length) return go(id, "e", `請先勾選${k.item}。`);
      const n = (await app.db.query(`UPDATE ${k.table} SET sets = array_append(sets, $1) WHERE id = ANY($2) AND NOT ($1 = ANY(sets))`, [id, ids])).rowCount;
      await log("加入素材", `${n} ${k.unit}`);
      return go(id, "ok", `已加入 ${n} ${k.unit}${k.item}`);
    }

    if (what === "products") {
      const on = new Set(many(form.products)), kept: string[] = [];
      for (const p of (await listProducts(app.db, false)).filter((x) => setKindOf(x.mode) === kind)) {
        if (on.has(p.id) === p.sets.includes(id)) continue;
        let next = cleanSets(sets, on.has(p.id) ? [...p.sets, id] : p.sets.filter((s) => s !== id));
        // 串珠商品沒有零件就無法設計，至少留一個素材庫
        if (kind === "bead" && !next.length) {
          kept.push(p.name);
          next = [DEFAULT_SET];
        }
        await app.db.query("UPDATE ds_products SET sets = $2, updated_at = now() WHERE id = $1", [p.id, next]);
      }
      await log("套用素材庫到商品", `${on.size} 款`);
      return go(id, "ok", kept.length ? `已儲存。串珠商品至少須使用一個素材庫，下列商品使用預設素材庫：${kept.join("、")}` : "已儲存套用商品");
    }

    if (what || id === DEFAULT_SET) return c.notFound();
    if (form.op === "delete") {
      const moved = await app.db.tx(async (q) => {
        const m = (await q(`UPDATE ${k.table} SET sets = $2, active = false WHERE sets = $1`, [[id], [DEFAULT_SET]])).rowCount;
        await q(`UPDATE ${k.table} SET sets = array_remove(sets, $1) WHERE $1 = ANY(sets)`, [id]);
        await q("UPDATE ds_products SET sets = $2 WHERE sets = $1", [[id], [DEFAULT_SET]]);
        await q("UPDATE ds_products SET sets = array_remove(sets, $1) WHERE $1 = ANY(sets)", [id]);
        await q("DELETE FROM ds_sets WHERE id = $1", [id]);
        return m ?? 0;
      });
      await log("刪除素材庫", moved ? `${moved} ${k.unit}移至預設素材庫並停用` : undefined);
      return go(DEFAULT_SET, "ok", moved ? `已刪除素材庫「${cur.name}」，${moved} ${k.unit}${k.item}移至預設素材庫並停用` : `已刪除素材庫「${cur.name}」`);
    }
    const name = str(form.name, 20);
    if (!name || sets.some((s) => s.id !== id && s.name === name)) return go(id, "e", name ? "已有同名的素材庫，請改用其他名稱。" : "請填寫素材庫名稱。");
    await app.db.query("UPDATE ds_sets SET name = $2 WHERE id = $1", [id, name]);
    await log("修改素材庫名稱", `${cur.name} → ${name}`);
    return go(id, "ok", "已儲存");
  });
}
