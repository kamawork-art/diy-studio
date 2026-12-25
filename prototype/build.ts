/**
 * 組出可點擊原型（單一 HTML）：npx tsx prototype/build.ts → prototype/dist/index.html
 * 設計器直接用 public/ 的正式程式；樣式用共用主題＋本站樣式；範例貼圖從 src/sample-stickers.ts 轉成 PNG。
 * 加 --local 會改用本機的 Bootstrap 檔（給無頭瀏覽器測試用，不用連外）。
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { SAMPLE_STICKERS } from "../src/sample-stickers.js";
import { FONTS } from "../src/product.js";
import { SHAPES, TEMPLATES } from "../shared/diy-customizer/src/index.js";
import { AI_STYLES } from "../src/ai-image.js";
import { EXTRA_PARTS, FITTINGS, KIND_PRODUCTS, KINDS } from "../src/sample-kinds.js";
import { KINDS_MORE, MORE_PRODUCTS, PAGE_PRODUCTS } from "../src/sample-more.js";
import { B_PRINT, B_PRODUCTS, FITTINGS_B } from "../src/sample-b.js";
import { DEFAULT_LIB } from "../src/lib-default.js";
import { coverSvg, SAMPLE_PRODUCTS } from "../src/sample-products.js";

const root = new URL("../", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), "utf8");
const local = process.argv.includes("--local");

const stickers = await Promise.all(
  SAMPLE_STICKERS.map(async (s) => {
    const png = await sharp(Buffer.from(s.svg), { density: 144 })
      .resize(300, 300, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9, palette: true })
      .toBuffer();
    return { name: s.name, category: s.category, w: 300, h: 300, url: `data:image/png;base64,${png.toString("base64")}` };
  }),
);

const catalog = [...SAMPLE_PRODUCTS.map((p, i) => ({ ...p, kind: "print", cover: coverSvg(p, i) })), ...B_PRINT.map((p, i) => ({ ...p, cover: coverSvg(p, i + 2) })), ...PAGE_PRODUCTS].map((p) => ({ ...p, cover: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.cover)}`, views: p.views.map(({ svg, ...v }) => ({ ...v, url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` })) }));

// 用後台「商品產生器」做出來再匯出的商品（--no-samples 不載入）
const dir = new URL("prototype/samples/", root);
const samples = (process.argv.includes("--no-samples") ? [] : readdirSync(dir)).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));

const parts: Record<string, string> = {
  "/*__THEME__*/": read("public/kama-theme.css"),
  "/*__SHOP__*/": `${read("public/diy-studio.css")}\n${read("public/builder.css")}`,
  "/*__SITE__*/": read("public/site.js"),
  "/*__CUTOUT__*/": read("public/cutout.js"),
  "/*__QR__*/": read("public/qr.js"),
  "/*__LAYERS__*/": read("public/layers.js"),
  "/*__DRAW__*/": read("public/draw.js"),
  "/*__DESIGNER__*/": read("public/designer.js"),
  "/*__KINDS__*/": read("public/kinds.js"),
  "/*__KINDSMORE__*/": read("public/kinds-more.js"),
  "/*__KINDSUI__*/": read("public/kinds-ui.js"),
  "/*__BLOCKS__*/": read("public/blocks.js"),
  "/*__BUILDER__*/": `${read("public/svg-layers.js")}\n${read("public/builder.js")}`,
  "/*__BEADS__*/": read("public/beads.js"),
  "/*__APP__*/": read("prototype/app.js").replace("/*__LIB__*/ {}", () => JSON.stringify(DEFAULT_LIB)).replace("/*__CUSTOM__*/ []", () => JSON.stringify(samples)).replace("/*__STICKERS__*/ []", () => JSON.stringify(stickers)).replace("/*__CATALOG__*/ []", () => JSON.stringify(catalog)).replace("/*__FONTS__*/ []", () => JSON.stringify(FONTS)).replace("/*__SHAPES__*/ []", () => JSON.stringify(SHAPES)).replace("/*__TEMPLATES__*/ []", () => JSON.stringify(TEMPLATES)).replace("/*__KIND_DATA__*/ {}", () => JSON.stringify({ kinds: [...KINDS.map((k) => ({ ...k, engine: k.id })), ...KINDS_MORE, { id: "custom", engine: "custom", name: "複合設計", desc: "同時變色、刻字、放照片與配件" }], products: [...KIND_PRODUCTS.map((p) => ({ ...p, kind: p.mode })), ...MORE_PRODUCTS, ...B_PRODUCTS], parts: [...EXTRA_PARTS, ...FITTINGS, ...FITTINGS_B] })).replace("/*__AI_STYLES__*/ []", () => JSON.stringify(AI_STYLES.map(({ id, name }) => ({ id, name })))),
};
let html = read("prototype/shell.html");
for (const [mark, body] of Object.entries(parts)) {
  if (!html.includes(mark)) throw new Error(`shell.html 找不到 ${mark}`);
  if (/<\/script/i.test(body) && mark !== "/*__THEME__*/" && mark !== "/*__SHOP__*/") throw new Error(`${mark} 的內容有 </script，不能直接放進頁面`);
  html = html.replace(mark, () => body);
}
// 字型從 jsdelivr 載入（和 public/fonts 是同一組開放授權字型）
const FONT_PKGS = ["noto-sans-tc", "noto-serif-tc", "huninn", "lxgw-wenkai-tc", "pacifico", "lobster", "dancing-script", "bebas-neue", "abril-fatface", "permanent-marker", "press-start-2p"];
html = html.replace("<!--FONTS-->", local ? `<link rel="stylesheet" href="../../public/fonts/fonts.css">` : FONT_PKGS.map((f) => `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/${f}@5/400.css">`).join("\n"));
if (local) html = html.replace("https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css", "bootstrap.min.css");
mkdirSync(new URL("prototype/dist/", root), { recursive: true });
writeFileSync(new URL(`prototype/dist/${local ? "local" : "index"}.html`, root), html);
if (local) writeFileSync(new URL("prototype/dist/bootstrap.min.css", root), read("public/vendor/bootstrap/5.3.8/bootstrap.min.css"));
console.log(`${local ? "local" : "index"}.html ${(html.length / 1024).toFixed(0)} KB，貼圖 ${stickers.length} 張，範例商品 ${catalog.length} 款`);
