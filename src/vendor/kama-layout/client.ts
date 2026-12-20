// 外框的小腳本（放在 /kama-layout.js）：帳號選單點外面或按 Esc 關起來、系統管理手機漢堡選單、
// 表單送出防呆（送出中停用、顯示「送出中…」，共用介面模式第四節）、data-confirm 確認一次、data-copy 複製；網址 #rescue 時展開管理員救急登入（1.1.0）。（1.2.0～1.4.0 腳本沒改）
// 1.5.0 工作區型：☰ 開關左側欄抽屜（點外面、點項目、按 Esc 收起）、側欄小標收合（記在這台瀏覽器）、頁內「更多 ▾」點外面或選了就收起。
// 1.6.0：腳本自己顯示的字（關閉選單、已複製、送出中…）跟著 <html lang> 換。
// 沒有這支腳本頁面也能用（只是少了防呆），所以伺服器一樣要擋重複送出。
export const LAYOUT_JS = `(function () {
  "use strict";
  var doc = document;
  var L = { "zh-Hant": ["關閉選單", "打開選單", "已複製", "送出中…"], "zh-Hans": ["关闭菜单", "打开菜单", "已复制", "提交中…"], "en": ["Close menu", "Open menu", "Copied", "Sending…"], "ja": ["メニューを閉じる", "メニューを開く", "コピーしました", "送信中…"] };
  var W = L[doc.documentElement.lang] || L["zh-Hant"];
  function closeMenus(except) {
    doc.querySelectorAll("details.kama-acct-dd[open], details.kama-more[open]").forEach(function (d) { if (d !== except) d.removeAttribute("open"); });
  }
  // 1.5.0 工作區型左側欄
  var SHUT_KEY = "kama-side-shut";
  function side() { return doc.getElementById("kama-side"); }
  function setSide(open) {
    var s = side();
    if (!s) return;
    s.classList.toggle("open", open);
    doc.querySelectorAll("[data-kama-side-toggle]").forEach(function (b) { b.setAttribute("aria-expanded", String(open)); b.setAttribute("aria-label", open ? W[0] : W[1]); });
  }
  function savedShut() { try { var v = JSON.parse(localStorage.getItem(SHUT_KEY) || "null"); return Array.isArray(v) ? v : null; } catch (e) { return null; } }
  function applyShut() {
    var v = savedShut();
    if (!v) return;
    doc.querySelectorAll(".kama-side-group[data-group]").forEach(function (g) {
      var shut = v.indexOf(g.getAttribute("data-group")) >= 0;
      g.classList.toggle("shut", shut);
      var h = g.querySelector("[data-kama-side-group]");
      if (h) h.setAttribute("aria-expanded", String(!shut));
    });
  }
  function toggleGroup(h) {
    var g = h.closest(".kama-side-group");
    if (!g) return;
    var shut = !g.classList.contains("shut");
    g.classList.toggle("shut", shut);
    h.setAttribute("aria-expanded", String(!shut));
    var list = [];
    doc.querySelectorAll(".kama-side-group.shut[data-group]").forEach(function (x) { list.push(x.getAttribute("data-group")); });
    try { localStorage.setItem(SHUT_KEY, JSON.stringify(list)); } catch (e) {}
  }
  doc.addEventListener("click", function (e) {
    var t = e.target;
    var dd = t.closest ? t.closest("details.kama-acct-dd, details.kama-more") : null;
    if (dd && t.closest(".kama-more-menu a, .kama-more-menu button")) dd = null;
    closeMenus(dd);
    var st = t.closest ? t.closest("[data-kama-side-toggle]") : null;
    if (st) { var s0 = side(); setSide(!(s0 && s0.classList.contains("open"))); return; }
    var sg = t.closest ? t.closest("[data-kama-side-group]") : null;
    if (sg) { toggleGroup(sg); return; }
    var s1 = side();
    if (s1 && s1.classList.contains("open") && (!s1.contains(t) || t.closest(".kama-side-item"))) setSide(false);
    var burger = t.closest ? t.closest("[data-kama-burger]") : null;
    if (burger) {
      var bar = burger.closest(".kama-topbar");
      var open = !bar.classList.contains("nav-open");
      bar.classList.toggle("nav-open", open);
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? W[0] : W[1]);
      return;
    }
    var bar2 = doc.querySelector(".kama-topbar.nav-open");
    if (bar2 && !(t.closest && t.closest(".kama-tabs-admin"))) { bar2.classList.remove("nav-open"); var b = bar2.querySelector("[data-kama-burger]"); if (b) b.setAttribute("aria-expanded", "false"); }
    var c = t.closest ? t.closest("[data-confirm]:not(form)") : null;
    if (c && !confirm(c.getAttribute("data-confirm"))) { e.preventDefault(); e.stopPropagation(); return; }
    var cp = t.closest ? t.closest("[data-copy]") : null;
    if (cp && navigator.clipboard) {
      e.preventDefault();
      navigator.clipboard.writeText(cp.getAttribute("data-copy")).then(function () { var old = cp.textContent; cp.textContent = W[2]; setTimeout(function () { cp.textContent = old; }, 1500); });
    }
  }, true);
  doc.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    closeMenus(null);
    setSide(false);
    var bar = doc.querySelector(".kama-topbar.nav-open");
    if (bar) bar.classList.remove("nav-open");
  });
  doc.addEventListener("submit", function (e) {
    var f = e.target;
    if (!(f instanceof HTMLFormElement) || f.method.toLowerCase() === "get") return;
    if (f.dataset.busy) { e.preventDefault(); return; }
    var msg = f.getAttribute("data-confirm");
    if (msg && !confirm(msg)) { e.preventDefault(); return; }
    f.dataset.busy = "1";
    var s = e.submitter;
    if (s && s.name) { var h = doc.createElement("input"); h.type = "hidden"; h.name = s.name; h.value = s.value; f.appendChild(h); }
    f.querySelectorAll("button:not([type=button]), input[type=submit]").forEach(function (b) {
      b.disabled = true;
      if (b === s || (!s && b.matches("button[type=submit], button:not([type])"))) { b.dataset.label = b.textContent; b.textContent = W[3]; }
    });
  });
  // 1.1.0：網址是 #rescue 時展開「管理員救急登入」並把游標放進密碼欄
  function openRescue() {
    if (location.hash !== "#rescue") return;
    var d = doc.getElementById("rescue");
    if (!d || d.tagName !== "DETAILS") return;
    d.setAttribute("open", "");
    var pw = d.querySelector("input[type=password]");
    if (pw) pw.focus();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", openRescue); else openRescue();
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", applyShut); else applyShut();
  window.addEventListener("hashchange", openRescue);
  // 從上一頁回來（瀏覽器快取）時把按鈕還原
  window.addEventListener("pageshow", function () {
    doc.querySelectorAll("form[data-busy]").forEach(function (f) {
      delete f.dataset.busy;
      f.querySelectorAll("button, input[type=submit]").forEach(function (b) { b.disabled = false; if (b.dataset.label) { b.textContent = b.dataset.label; delete b.dataset.label; } });
    });
  });
})();
`;
