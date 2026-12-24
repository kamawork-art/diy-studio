/** AI 生圖：用假的 Google 回應測，不會真的呼叫、不會計費 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { AI_SIZES, blockedPrompt, buildAiPrompt, buildAiRequest, createAiImage, DEFAULT_AI } from "../src/ai-image.js";
import { createDb, migrate } from "../src/db.js";
import { createStorage } from "../src/storage.js";
import { setSetting } from "../src/shop.js";

test("請求格式：金鑰只在標頭、透明背景與尺寸", () => {
  const r = buildAiRequest("KEY-1", buildAiPrompt("柴犬", "cute", true), "2K", true);
  assert.ok(!r.url.includes("KEY-1") && !String(r.init.body).includes("KEY-1"));
  const b = JSON.parse(String(r.init.body));
  assert.deepEqual(b.generationConfig, { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1", imageSize: "2K", background: "TRANSPARENT" } });
  assert.match(b.contents[0].parts[0].text, /柴犬/);
  assert.equal(JSON.parse(String(buildAiRequest("k", "x", "1K", false).init.body)).generationConfig.imageConfig.background, undefined);
});
test("擋明顯不能做的描述，一般描述不誤擋", () => {
  for (const t of ["皮 卡丘", "Mickey mouse", "哆啦a夢", "nude woman"]) assert.ok(blockedPrompt(t), t);
  for (const t of ["戴草帽的柴犬", "裸粉色的玫瑰", "supermarket 的貓", "minimal 線條"]) assert.ok(!blockedPrompt(t), t);
});

const url = process.env.TEST_DATABASE_URL?.replace("/ds_test", "/ds_test_ai");
const skip = !url;
let db: ReturnType<typeof createDb>;
before(async () => {
  if (skip) return;
  const root = createDb(process.env.TEST_DATABASE_URL!);
  if (!(await root.query("SELECT 1 FROM pg_database WHERE datname = 'ds_test_ai'")).rows.length) await root.query("CREATE DATABASE ds_test_ai");
  await root.end();
  db = createDb(url!);
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await migrate(db);
});
after(async () => {
  if (!skip) await db.end();
});

test("次數、失敗退回、內容被擋、同時搶", { skip }, async () => {
  const img = await sharp(Buffer.from('<svg width="256" height="256"><circle cx="128" cy="128" r="90" fill="red"/></svg>')).png().toBuffer();
  const good = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ thought: true, inlineData: { data: "AAAA" } }, { inlineData: { mimeType: "image/png", data: img.toString("base64") } }] } }] }));
  let mode: () => Response | Promise<Response> = good;
  let calls = 0;
  const storage = createStorage(db, {});
  const ai = createAiImage(db, storage, { GEMINI_API_KEY: "k", SESSION_SECRET: "s" }, (async () => (calls++, mode())) as unknown as typeof fetch);
  const go = (owner: string, ip = owner, x = {}) => ai.generate({ owner, ip, text: "戴草帽的柴犬", style: "cute", transparent: true, ...x });

  assert.equal((await go("a")).ok, false, "預設關閉");
  assert.equal(await ai.forGuest("a", "a"), null);
  assert.equal((await go("adm", "adm", { admin: true })).ok, true, "關閉時管理員仍可試產");
  await setSetting(db, "ai_image", { ...DEFAULT_AI, enabled: true, guestDaily: 2, ipDaily: 3, siteDaily: 8 });

  const r = await go("a");
  assert.ok(r.ok);
  const f = await storage.load(r.id);
  assert.equal(f!.owner, "a");
  assert.equal(f!.mime, "image/png");
  assert.equal((await sharp(f!.data).metadata()).hasAlpha, true, "保留透明背景");
  assert.equal((await ai.forGuest("a", "a"))!.left, 1);

  mode = () => new Response(JSON.stringify({ error: { status: "RESOURCE_EXHAUSTED", message: "x" } }), { status: 429 });
  assert.equal(((await go("a")) as any).reason, "provider");
  assert.equal((await ai.forGuest("a", "a"))!.left, 1, "失敗不扣次數");
  mode = () => new Response(JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } }));
  assert.equal(((await go("a")) as any).reason, "blocked");
  assert.equal((await ai.forGuest("a", "a"))!.left, 1);
  mode = () => Promise.reject(new Error("timeout"));
  await go("a");
  assert.equal((await ai.forGuest("a", "a"))!.left, 0, "逾時可能已計費，要算一次");

  mode = good;
  assert.equal(((await go("a")) as any).reason, "quota_guest");
  assert.equal((await go("b", "a")).ok, true);
  assert.equal(((await go("c", "a")) as any).reason, "quota_guest", "清除 cookie 換身分，同一網路仍有上限");

  // 目前總量：管理員 1、a 成功 1、被擋 1、逾時 1、b 1 ＝ 5；上限 8，十人同時搶只會成功 3 個
  const n0 = calls;
  const all = await Promise.all(Array.from({ length: 10 }, (_, i) => go(`p${i}`)));
  assert.equal(all.filter((x) => x.ok).length, 3);
  assert.equal(calls - n0, 3, "超過上限的不會呼叫 Google");
  assert.equal(all.filter((x) => !x.ok && x.reason === "quota_site").length, 7);

  const u = await ai.usage();
  assert.equal(u.month, 8);
  assert.equal(u.failed, 1);
  assert.ok(Math.abs(u.usd - 8 * AI_SIZES["2K"].usd) < 1e-6);
  assert.ok(!JSON.stringify((await db.query("SELECT * FROM ds_ai_images")).rows).includes("柴犬"), "不保存描述");
});
test("大張透明圖會壓到 4 MB 內", { skip }, async () => {
  const noise = await sharp({ create: { width: 2048, height: 2048, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.5 }, noise: { type: "gaussian", mean: 128, sigma: 40 } } as any }).png().toBuffer();
  const storage = createStorage(db, {});
  await setSetting(db, "ai_image", { ...DEFAULT_AI, enabled: true });
  const ai = createAiImage(db, storage, { GEMINI_API_KEY: "k" }, (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { data: noise.toString("base64") } }] } }] }))) as unknown as typeof fetch);
  const r = await ai.generate({ owner: "z", ip: "z", text: "測試圖", style: "cute", transparent: true });
  assert.ok(r.ok);
  const f = await storage.load(r.id);
  assert.ok(f!.data.length <= 4_000_000, `${noise.length} → ${f!.data.length}`);
});
