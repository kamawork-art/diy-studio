/* 積木商品的買家設計頁：載入字型設定後，交給 blocks.js 的設計畫面 */
(() => {
  "use strict";
  const el = document.getElementById("ds-boot");
  if (!el || document.getElementById("ds-editor")?.dataset.mode !== "custom") return;
  window.DSDraw.init({ shapes: [], fonts: JSON.parse(el.textContent).fonts });
  window.__dsMountKind.custom();
})();
