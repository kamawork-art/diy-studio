/* 全站小功能：送出防呆（規範第十節第 20 點）、動作前確認（頁面內視窗，不用瀏覽器內建的；介面UX規範第六節）
   用法：<button data-ask="確認的說明" data-ask-ok="按鈕上的動作名稱">。沒有這支腳本時表單照常送出。 */
(() => {
  let dlg = null;
  function ask(text, okLabel, danger) {
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.className = "ds-ask";
      dlg.setAttribute("aria-labelledby", "ds-ask-t");
      dlg.innerHTML =
        '<h2 class="ds-h2" id="ds-ask-t">請確認</h2><p class="ds-ask-msg"></p><div class="ds-ask-btns"><button type="button" class="btn btn-outline-secondary" data-no>取消</button><button type="button" class="btn" data-yes></button></div>';
      document.body.appendChild(dlg);
    }
    dlg.querySelector(".ds-ask-msg").textContent = text;
    const yes = dlg.querySelector("[data-yes]");
    const no = dlg.querySelector("[data-no]");
    yes.textContent = okLabel || "確定";
    yes.className = "btn " + (danger ? "btn-danger" : "btn-primary");
    return new Promise((res) => {
      const done = (v) => {
        yes.onclick = no.onclick = dlg.oncancel = dlg.onclick = null;
        if (dlg.open) dlg.close();
        res(v);
      };
      yes.onclick = () => done(true);
      no.onclick = () => done(false);
      dlg.oncancel = (e) => {
        e.preventDefault();
        done(false);
      };
      dlg.onclick = (e) => {
        if (e.target === dlg) done(false);
      };
      dlg.showModal();
      no.focus();
    });
  }
  window.dsAsk = ask;
  document.addEventListener(
    "submit",
    (e) => {
      const f = e.target;
      const btn = e.submitter;
      if (btn && btn.dataset.ask && f.dataset.asked !== "1") {
        e.preventDefault();
        e.stopImmediatePropagation();
        ask(btn.dataset.ask, btn.dataset.askOk, /danger/.test(btn.className)).then((ok) => {
          if (!ok) return;
          f.dataset.asked = "1";
          f.requestSubmit(btn);
        });
        return;
      }
      delete f.dataset.asked;
      if (f.dataset.sent === "1") {
        e.preventDefault();
        return;
      }
      if (btn && btn.dataset.busy) {
        f.dataset.sent = "1";
        setTimeout(() => {
          btn.disabled = true;
          btn.textContent = btn.dataset.busy;
        }, 0);
      }
    },
    true,
  );
})();

/* 密碼欄的「顯示／隱藏」 */
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-peek]");
  const i = b && document.getElementById(b.dataset.peek);
  if (!i) return;
  const show = i.type === "password";
  i.type = show ? "text" : "password";
  b.textContent = show ? "隱藏" : "顯示";
  b.setAttribute("aria-pressed", String(show));
  i.focus();
});

/* 開新分頁的表單：原頁面還在，按鈕要能再按（layout 會把送出的按鈕停用） */
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (f.target !== "_blank") return;
  setTimeout(() => {
    delete f.dataset.busy;
    delete f.dataset.sent;
    for (const b of f.querySelectorAll("button")) {
      b.disabled = false;
      if (b.dataset.label) b.textContent = b.dataset.label;
    }
  }, 800);
});

/* 手機的彈出視窗（.ds-split-open）：儲存後的提示移進視窗才看得到；Esc 關閉 */
document.addEventListener("DOMContentLoaded", () => {
  const box = document.querySelector(".ds-split-open > .ds-split-main");
  if (!box || getComputedStyle(box).position !== "fixed") return;
  for (const f of document.querySelectorAll(".kama-flash")) box.querySelector(".ds-sheet-h").after(f);
  const name = box.querySelector(".ds-sheet-t").textContent.trim();
  for (const h of box.querySelectorAll("h1, h2")) if (h.textContent.trim() === name) h.classList.add("d-none", "d-lg-block"); // 標題列已有同樣的名稱
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
  const x = document.querySelector(".ds-split-open .ds-sheet-x");
  if (x?.offsetParent) x.click();
});
