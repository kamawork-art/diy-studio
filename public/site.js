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
        '<h2 class="fs-6 fw-bold mb-3" id="ds-ask-t">請確認</h2><p class="ds-ask-msg"></p><div class="ds-ask-btns"><button type="button" class="btn btn-outline-secondary" data-no>取消</button><button type="button" class="btn" data-yes></button></div>';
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
  const title = box.querySelector(".ds-sheet-t"), name = title.textContent.trim();
  title.focus({ preventScroll: true });
  for (const h of box.querySelectorAll("h1, h2")) if (h !== title && h.textContent.trim() === name) h.classList.add("d-none", "d-lg-block"); // 標題列已有同樣的名稱
});
/* 表單未儲存：動作列顯示提示；要離開（關閉、取消、點連結）先詢問。
   表單要有 .ds-savebar；不是 <form> 的用 data-dirty-box 標示範圍 */
(() => {
  let box = null, pass = false;
  const dirty = () => !!box?.isConnected;
  const mark = (e) => {
    const b = e.target.closest?.("form, [data-dirty-box]");
    if (!b?.querySelector(".ds-savebar .ds-dirty")) return;
    box = b;
    b.querySelector(".ds-dirty").hidden = false;
  };
  document.addEventListener("input", mark);
  document.addEventListener("change", mark);
  document.addEventListener("submit", (e) => { if (e.target === box && !e.defaultPrevented) box = null; });
  document.addEventListener("click", (e) => {
    if (pass || !dirty() || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest?.("a[href], [data-libclose], [data-libnew], [data-lib], [data-libkind]");
    if (!a || a.target === "_blank" || a.hasAttribute("download") || a.getAttribute("href")?.startsWith("#")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    window.dsAsk("有尚未儲存的變更，離開後將不會保留。", "不儲存並離開", true).then((ok) => {
      if (!ok) return;
      box = null; pass = true; a.click(); pass = false;
    });
  }, true);
})();

/* 關閉彈窗後回到原本那一筆：捲動位置、展開的分類不變 */
(() => {
  const KEY = "ds-back", read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
  const save = (v) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch {} };
  const page = () => location.pathname.split("/").slice(0, 3).join("/");
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.(".ds-split-list a.ds-line");
    if (a) save({ page: page(), href: a.getAttribute("href"), y: scrollY });
  });
  document.addEventListener("DOMContentLoaded", () => {
    const last = read();
    if (!last || document.querySelector(".ds-split-open")) return;
    save(null);
    if (last.page !== page()) return;
    const a = [...document.querySelectorAll(".ds-split-list a.ds-line")].find((x) => x.getAttribute("href") === last.href);
    if (!a) return;
    a.closest("details")?.setAttribute("open", "");
    scrollTo(0, last.y);
    const r = a.getBoundingClientRect();
    if (r.top < 80 || r.bottom > innerHeight - 80) a.scrollIntoView({ block: "center" });
    a.focus({ preventScroll: true });
    a.classList.add("ds-back");
  });
})();

/* 只在某個選項時才需要的欄位：data-when="欄位名=值" */
document.addEventListener("change", (e) => {
  for (const el of e.target.form?.querySelectorAll?.("[data-when]") ?? []) {
    const [n, v] = el.dataset.when.split("=");
    if (n === e.target.name) el.hidden = e.target.value !== v;
  }
});

/* 手機鍵盤打開時，彈窗縮到鍵盤上方，儲存鈕與欄位不被擋住 */
if (window.visualViewport) {
  const fit = () => {
    const v = window.visualViewport, k = v.scale > 1.05 ? 0 : Math.max(0, innerHeight - v.height - v.offsetTop);
    document.documentElement.style.setProperty("--ds-kb", `${Math.round(k)}px`);
  };
  visualViewport.addEventListener("resize", fit);
  visualViewport.addEventListener("scroll", fit);
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
  const x = document.querySelector(".ds-split-open .ds-sheet-x");
  if (!x?.offsetParent) return;
  e.preventDefault(); // 不擋的話，同一次 Esc 會把剛開的詢問視窗也關掉
  x.click();
});
