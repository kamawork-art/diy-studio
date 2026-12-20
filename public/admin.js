/* 後台產品頁：依輸入的數字即時畫出白胚與印刷區 */
(() => {
  for (const fs of document.querySelectorAll(".ds-view")) {
    const i = fs.dataset.i;
    const box = fs.querySelector(".ds-view-preview");
    const val = (n) => Number(fs.querySelector(`[name=${n}_${i}]`)?.value) || 0;
    function draw() {
      const bw = val("view_bw") || 1;
      const bh = val("view_bh") || 1;
      box.style.aspectRatio = `${bw} / ${bh}`;
      if (box.dataset.img) box.style.backgroundImage = `url("${box.dataset.img}")`;
      const zones = (fs.querySelector(`[name=pa_zones_${i}]`)?.value || "")
        .split("\n")
        .map((l) => l.split(",").map(Number))
        .filter((a) => a.length === 4 && a.every(Number.isFinite));
      const x = val("pa_x"), y = val("pa_y"), w = val("pa_w"), h = val("pa_h");
      const pct = (v, t) => `${(v / t) * 100}%`;
      box.innerHTML = `<div class="ds-pa" style="left:${pct(x, bw)};top:${pct(y, bh)};width:${pct(w, bw)};height:${pct(h, bh)}"></div>` +
        zones.map(([zx, zy, zw, zh]) => `<div class="ds-zone" style="left:${pct(x + zx, bw)};top:${pct(y + zy, bh)};width:${pct(zw, bw)};height:${pct(zh, bh)}"></div>`).join("");
    }
    fs.addEventListener("input", draw);
    draw();
  }
})();
