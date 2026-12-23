/* 結帳頁：依寄送方式切換欄位、算合計 */
(() => {
  const form = document.getElementById("checkout");
  if (!form) return;
  const data = JSON.parse(document.getElementById("ds-fees").textContent);
  const money = (n) => `NT$ ${Math.round(n).toLocaleString("zh-TW")}`;
  function update() {
    const m = form.querySelector("input[name=ship]:checked")?.value;
    const home = m === "home";
    form.querySelector(".ds-ship-home").hidden = !home;
    form.querySelector(".ds-ship-cvs").hidden = home;
    const addr = form.querySelector("input[name=address]");
    if (addr) addr.required = home;
    form.querySelectorAll(".ds-ship-cvs input").forEach((i) => (i.required = !home));
    const fee = data.fees[m] ?? 0;
    document.getElementById("fee").textContent = fee ? money(fee) : "免運";
    document.getElementById("total").textContent = money(data.subtotal + fee);
  }
  form.addEventListener("change", update);
  update();
})();
