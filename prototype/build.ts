/**
 * 組出可點擊原型（單一 HTML）：npx tsx prototype/build.ts → prototype/dist/index.html
 * 設計器直接用 public/ 的正式程式；樣式用共用主題＋本站樣式；範例貼圖從 src/sample-stickers.ts 轉成 PNG。
 * 加 --local 會改用本機的 Bootstrap 檔（給無頭瀏覽器測試用，不用連外）。
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { SAMPLE_STICKERS } from "../src/sample-stickers.js";
import { SAMPLE_PRODUCTS } from "../src/sample-products.js";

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

const catalog = SAMPLE_PRODUCTS.map((p) => ({ ...p, views: p.views.map(({ svg, ...v }) => ({ ...v, url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` })) }));

const parts: Record<string, string> = {
  "/*__THEME__*/": read("public/kama-theme.css"),
  "/*__SHOP__*/": read("public/diy-studio.css"),
  "/*__SITE__*/": read("public/site.js"),
  "/*__CUTOUT__*/": read("public/cutout.js"),
  "/*__DESIGNER__*/": read("public/designer.js"),
  "/*__BEADS__*/": read("public/beads.js"),
  "/*__APP__*/": read("prototype/app.js").replace("/*__STICKERS__*/ []", () => JSON.stringify(stickers)).replace("/*__CATALOG__*/ []", () => JSON.stringify(catalog)),
};
let html = read("prototype/shell.html");
for (const [mark, body] of Object.entries(parts)) {
  if (!html.includes(mark)) throw new Error(`shell.html 找不到 ${mark}`);
  if (/<\/script/i.test(body) && mark !== "/*__THEME__*/" && mark !== "/*__SHOP__*/") throw new Error(`${mark} 的內容有 </script，不能直接放進頁面`);
  html = html.replace(mark, () => body);
}
if (local) html = html.replace("https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css", "bootstrap.min.css");
mkdirSync(new URL("prototype/dist/", root), { recursive: true });
writeFileSync(new URL(`prototype/dist/${local ? "local" : "index"}.html`, root), html);
if (local) writeFileSync(new URL("prototype/dist/bootstrap.min.css", root), read("public/vendor/bootstrap/5.3.8/bootstrap.min.css"));
console.log(`${local ? "local" : "index"}.html ${(html.length / 1024).toFixed(0)} KB，貼圖 ${stickers.length} 張，範例商品 ${catalog.length} 款`);
