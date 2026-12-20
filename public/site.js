/* 全站小功能：送出防呆（規範第十節第 20 點）、刪除前確認 */
(() => {
  document.addEventListener("submit", (e) => {
    const f = e.target;
    const btn = e.submitter;
    if (btn && btn.dataset.confirm && !confirm(btn.dataset.confirm)) {
      e.preventDefault();
      return;
    }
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
  });
})();
