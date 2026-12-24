/* 新增產品頁：匯入商品檔（內容由伺服器檢查） */
(() => {
  "use strict";
  const box = document.getElementById("np-import");
  if (!box) return;
  const say = box.querySelector("[role=status]");
  box.querySelector("input").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return void (say.textContent = "檔案超過 4 MB，無法匯入。");
    say.textContent = "匯入中…";
    try {
      const r = await fetch("/admin/products/import", { method: "POST", headers: { "content-type": "application/json" }, body: await f.text() }), j = await r.json();
      if (!r.ok) throw new Error(j.error);
      location.href = j.next;
    } catch (err) { say.textContent = err.message || "匯入失敗，請稍後再試。"; }
  });
})();
