/* 積木商品的買家設計頁：載入字型設定後，交給 blocks.js 的設計畫面 */
(() => {
  "use strict";
  const el = document.getElementById("ds-boot");
  if (!el || document.getElementById("ds-editor")?.dataset.mode !== "custom") return;
  window.DSDraw.init({ shapes: [], fonts: JSON.parse(el.textContent).fonts });
  window.__dsMountKind.custom();
})();

/* 後台試用：採用為範例圖前，先存好最後的改動 */
document.querySelector("form[data-flush]")?.addEventListener("submit", async (e) => {
  const f = e.currentTarget;
  if (f._ready || !window.DSFlush) return;
  e.preventDefault(); e.stopPropagation();
  await window.DSFlush();
  f._ready = true;
  f.requestSubmit();
});
