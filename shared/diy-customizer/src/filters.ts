import type { ImageFilter } from "./types.js";

/**
 * 濾鏡：直接改像素（RGBA）。不用瀏覽器的 ctx.filter，因為 iPhone 的 Safari 不支援，調了也沒反應。
 * public/draw.js 有同一份算法，畫面和印刷檔才會一樣，要一起改。
 */
export function applyFilters(d: Uint8Array | Uint8ClampedArray, filters: ImageFilter[]): void {
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (const f of filters) {
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i]!, g = d[i + 1]!, b = d[i + 2]!;
      let R = r, G = g, B = b;
      if (f.kind === "brightness") (R = r * f.value), (G = g * f.value), (B = b * f.value);
      else if (f.kind === "contrast") (R = (r - 128) * f.value + 128), (G = (g - 128) * f.value + 128), (B = (b - 128) * f.value + 128);
      else if (f.kind === "sepia") (R = 0.393 * r + 0.769 * g + 0.189 * b), (G = 0.349 * r + 0.686 * g + 0.168 * b), (B = 0.272 * r + 0.534 * g + 0.131 * b);
      else {
        const s = f.kind === "grayscale" ? 0 : f.value;
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        (R = y + (r - y) * s), (G = y + (g - y) * s), (B = y + (b - y) * s);
      }
      d[i] = clamp(R);
      d[i + 1] = clamp(G);
      d[i + 2] = clamp(B);
    }
  }
}
