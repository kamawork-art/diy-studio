# 頁面外框模組 layout 1.10.0

## 1.10.0：四周留白、三欄式（使用者 12-22 13:06「我同意」用滑桿、「改」做三欄式；要搭配共用主題 1.12.0）
- `look.inset`：`'0'`～`'64'`（每 4px 一格，後台用滑桿）。前台頁 `<body data-kama-inset="24" style="--kama-inset:24px">`，主題第 19 節把內容區畫成圓角白面板、四周淺灰；手機最多 12px。系統要在 `lookSupport.inset` 登記（可以直接給 `LOOK_OPTIONS.inset`）。
- `look.aside`：`'on'`／`'off'`。**頁面要自己給右欄**：`page(cfg, { …, aside: '<div class="card">…</div>', asideLabel: '今天' })`；選了 on 又有給才畫成「內容＋右欄」（主題第 20 節：內容區 ≥900px 並排 300px、以下放到內容下面），沒給的頁跟以前一樣。右欄放今天摘要、通知、快速動作這類輔助內容，不放主要內容。
- 系統管理畫面、`base: true` 的頁一律基準（不吃這兩個）。其他和 1.9.0 一樣，直接換檔；`assets.theme` 預設改成 `/kama-theme.css?v=1.12.0`、小腳本 `/kama-layout.js?v=1.10.0`（腳本內容沒變）。


各系統的**版面結構**（頂列、帳號選單、底部連結區、手機底部分頁列、管理清單、📘 教學、LINE 加好友）由這個模組產生，大家一樣；**外觀**各系統在共用主題後面載入自己的樣式檔來改（共用介面模式第八節）。

- 規則正本：專案文件 `claude/共用介面模式.md` 第一、二、三（第 7、10、11 點）、八、九節；規範第十節第 13、16、28 點。
- 樣式：共用主題 **1.9.0**（第 9～12、15、16 節）。用這個模組一定要同時換主題 1.9.0。
- 兩種版型（共用介面模式第十二節）：**頂列分頁型**（預設，所有系統）、**工作區型**（`shell: 'workspace'`，左側欄；只給多空間系統，見最後一節）。
- 相依：`hono.ts` 要 `hono`；其他沒有相依。切換入口用共用管理員模組 admin 1.1.0 的 `switchEntries()`（可以不用）。

## 怎麼接（Hono 為例）

### 1. 複製
```
node tools/kama-shared.mjs copy theme 1.9.0 <系統資料夾>          # 保留自己的第 1 節主色
node tools/kama-shared.mjs copy layout 1.6.0 <系統資料夾>         # 預設放 src/vendor/kama-layout
```

### 2. 系統設定（每頁一樣）
```ts
import { createLayout } from './vendor/kama-layout/index.js';
export const L = createLayout({
  name: '拉屎狗', unit: '寵物服務', logo: '💩', home: '/me', adminHome: '/admin',
  assets: { css: ['/pet-health.css?v=0.9.0'] },        // 系統自己的樣式檔（外觀），放在共用主題後面
  footLinks: [{ href: '/privacy', label: '隱私權政策' }],
});
L.mount(app);                                           // 掛上 /kama-layout.js
```

### 3. 每一頁
```ts
return L.render(c, {
  title: '我的群組', area: 'user', path: c.req.path,
  user: { name: me.name, role: '會員', image: me.picture },
  tabs: [{ href: '/me', label: '我的群組', icon: '🏠' }, { href: '/me/line', label: '綁定 LINE', icon: '💬' }],
  crumbs: [{ label: '我的群組', href: '/me' }, { label: '寵物' }],   // 1.2.0 路徑列：自動在最左邊加「🏠 首頁」
  menu: [{ href: '/me/settings', label: '我的設定' }, { href: '/me/delete', label: '刪除資料' }],   // 帳號選單的個人頁（不加小標）
  switch: switchEntries('user', { isAdmin }, SWITCH),   // admin 1.1.0；不是管理員就不會出現「系統管理」
  bell: { href: '/me/invites', count: pending },        // 系統沒有「待處理」就不要給
  logout: { action: '/logout', field: '_csrf', value: csrf },
  footer: [{ title: '我的帳號', links: [...] }, ...],    // 依身分給，最多 4 欄
  body: html,
});
```
- `area`：`user` 使用者畫面（手機分頁變底部分頁列）、`admin` 系統管理（手機用漢堡）、`public` 沒登入也能看、`auth` 登入頁（置中卡片）、`full` 全螢幕頁（看板、遊戲，不放頂列和底部連結區）。
- 登出只會在帳號選單最下面、紅字；頂列不會有單獨的登出按鈕。
- **切換在帳號選單（1.4.0，#A-39）**：頂列不放切換分頁。能進系統管理的人，帳號選單分「🏠 ○○頁面」「🔒 管理員」兩區，所在那區寫「目前在這裡」、另一區小標是「切換 ›」連結。區名用 `createLayout({ …, homeSection: '工讀生頁面' })`（預設「我的頁面」）。`switch` 照樣傳 admin 的 `switchEntries()`。系統管理的「設定 ▾」只放業務功能，帳號類（操作紀錄、帳號密碼、管理員與角色）放 `menu`（會出現在「🔒 管理員」區）。
- **我的功能（1.3.0）**：`features: [{ href, label, icon }]` 放在帳號選單個人頁上面（小標「我的功能」，可用 `featuresTitle` 改）。配合可自訂排版 arrange 1.0.0：`const n = nav(await arrange.view(user, 'nav'))` 後給 `tabs: n.tabs, features: n.features`。
- **手機底部分頁列最多 5 格（1.3.0；1.4.0 起沒有切換分頁，一律 5 格）**：超過的手機上不顯示、改放進帳號選單「我的功能」區；電腦照舊。
- **身分標記（1.2.0，共用介面模式第九節；只標 🔒 管理員）**：一般畫面不寫身分（不要「會員」「使用者」這類字）；管理員一律 🔒（`ADMIN_MARK`、`ADMIN_LABEL`）。
  - **路徑列**：給 `crumbs` 就在頂列下面放一排。第一段自動放：一般畫面「🏠 首頁」（連 `home`），系統管理「🔒 管理員」（連 `adminHome`，粗體主色字）；後面接你給的各段，最後一段是目前這頁（不連結）。手機只顯示頭尾兩段。給 `[]` 只放第一段（首頁用）；不給就不放（舊頁面不變）。要強制第一段用 `crumbRoot: 'admin'` 或 `'home'`。
  - **帳號選單**：先個人頁（不加小標）→「🔒 管理員」區（粗體、主色字、整行淡主色底色）→ 紅字登出。使用者畫面：個人頁＝`menu`、管理員區＝`switch.menu`（admin 模組給，一般使用者沒有）。系統管理：個人頁＝`switch.menu`（回自己的帳號；管理密碼救急沒有就不放）、管理員區＝`menu`（沒給就放「系統管理」首頁）。
  - **圖示**：使用者畫面切到系統管理的分頁一律 🔒、底部那欄標題「🔒 管理員」；各系統設定裡還寫著 🔑 的分頁或連結，會自動顯示成 🔒（設定之後有空再改）。系統管理切回自己帳號的分頁照各系統設定（例如 🏠）。
- 所有文字都會跳脫；`body`、`howTo` 的步驟、`notice` 是已處理好的 HTML，裡面用到資料要自己先 `esc()`。

### 4. 頁面裡的元件
- `howTo('怎麼加管理員', [步驟 HTML…], 剛做完就傳 true)`：📘 可展開的步驟；外部連結用 `ext(網址, 文字)`（另開視窗）、變數名稱用 `code('WORKHUB_TOKEN')`。不要放金鑰。
- `notice('🔒 1 月的班還沒開放', 'warn')`：頁首一行淡色提醒。
- `lineAddFriend({ url, oneTime: true, qrSvg, lineId })`：一般不另開（交給 LINE App）；頁面上有一次性資料（綁定驗證碼）時 `oneTime: true` 另開視窗並放 QR code。
- **登入畫面的「管理員救急登入」（1.1.0，規範第十節第 34 點）**：登入頁 `L.render(c, { area: 'auth', …, rescue: { action: '/admin/rescue', field: '_csrf', value: csrf, error } })`，卡片最下面就會有一行小字，點了才展開管理密碼欄（不是大按鈕）。密碼打錯回到登入頁時把訊息放進 `error`（自動展開）。不想在登入頁直接打密碼的系統用 `rescue: { href: '/admin/login#rescue' }` 帶到系統管理登入頁；那頁自己用 `rescueLogin({ action, … })` 放密碼欄，網址帶 `#rescue` 會自動展開。自己組登入卡片（不用 `page()`）的系統直接把 `rescueLogin(…)` 放在卡片最下面。救急登入只給管理功能（規範第十節第 10 點），伺服器照舊要做錯誤鎖定（auth 模組的 lockout）。
- `splitList({ groups, detail, selected, search })`＋`saveButtons({ next: true })`：管理清單左邊兩層列表、右邊編輯。正在編輯的那筆給 `on: true`（所在分類自動展開）；手機先看列表、點了才進編輯、上面「‹ 回列表」。主要按鈕「儲存並到下一筆」（表單送出 `then=next`，系統自己跳到同分類下一筆待處理）。

## 不能改的（共用介面模式第八節）
頂列與內容左右對齊、內容寬 1200px、手機底部分頁列的位置和高度、帳號選單裡登出的位置、可點範圍至少 44px。要改請找 #A1 出新版。

## 驗收（PR 說明寫）
375／768／1024／1280／1920／2560 與 LINE 內建瀏覽器 390 沒有左右捲動、頂列和內容對齊、**路徑列和內容對齊**、手機底部分頁列不擋內容；登入／沒登入、一般使用者、管理員、管理密碼救急各看一次帳號選單（個人頁、管理員區）、路徑列和底部連結區。

## 1.5.0 工作區型（左側欄；共用介面模式第十二節）
只給「有多個工作空間、功能超過頂列上限（電腦 6 個）」的系統用，目前只有工作臺。其他系統要用先問使用者。
```ts
return L.render(c, {
  shell: 'workspace', title: '讀書會', area: 'user', path: c.req.path,
  side: [
    { id: 'work', title: '工作中心', links: [{ href: '/', label: '工作總覽', icon: 'i:layout', match: 'exact' }, { href: '/notifications', label: '通知中心', icon: 'i:bell', dot: 3 }] },
    { id: 'set', title: '連接與設定', shut: true, links: [{ href: '/cloud', label: '雲端同步', icon: 'i:cloud' }] },
    { id: 'spaces', title: '我的工作空間', tools: '<button type="button" aria-label="新增工作空間">…</button>', links: [{ href: '/space/a', label: '讀書會', color: '#6366d9' }] },
  ],
  actions: '<button class="btn btn-light">搜尋</button><button class="btn btn-primary">快速記錄</button>',   // 頂列右邊、帳號左邊
  crumbs: [{ label: '讀書會' }],          // 頂列路徑「系統名 / 讀書會」（不另外一排）
  user: { name: me.name, role: '擁有者' },  // 身分只出現在帳號選單裡
  menu, switch, bell, logout, footer, body,
});
```
- 頁內分頁超過 6 個：`subTabsHtml(tabs, path, { extra: 編輯按鈕 })` → 前 5 個＋「更多 ▾」。分頁只差在 `?`、`#` 後面時給 `active: 目前分頁的 href`。
- 圖示一律 `i:名稱`（見 `ICON_NAMES`）；使用者自己設定的空間標記用 `color` 或照原樣。
- 用前端單頁畫側欄的系統（例如工作臺）：照 `sideHtml()` 產生的同樣 class 寫（`kama-side-group`、`kama-side-head`、`kama-side-item`…），樣式就一樣。

## 多國語言（1.6.0）
沒給語言就是繁中，跟 1.5.0 一樣，**不用多語的系統什麼都不用改**。要多語的系統（例如塔羅牌）：
```ts
const L = createLayout({ ..., lang: 'zh-TW' });                 // 全系統預設語言
return L.render(c, { ...,
  lang: 'ja',                                                     // 這一頁的語言（zh-TW、zh-CN、en、ja）
  strings: { myPages: t('nav.mine') },                            // 選填：改掉內建的某幾個字
  languages: LANGS.map((code) => ({ code, label: LANG_NAMES[code], href: `/${code}${rest}` })),  // 兩種以上才顯示切換
});
```
- layout 自己的固定字（登出、帳號選單、目前位置、更多、隱私權政策、救急登入…）自動換；**系統名、分頁、選單、底部欄的字由系統用 i18n 翻好再傳**。
- 語言切換出現在帳號選單最下面（登出上面）和底部最下一行；`<head>` 會放 `hreflang` 連結，`<html lang>` 跟著換。
- 頁面元件也可以帶 `lang`：`subTabsHtml(tabs, path, { lang })`、`rescueLogin({ ..., lang })`、`lineAddFriend({ ..., lang })`、`splitList({ ..., lang })`、`saveButtons({ ..., lang })`。
- 四種語言的字在 `strings.ts`（`STRINGS`）；想看哪幾個字、或要補別的語言，改那個檔案出新版。


## 結構外觀（1.7.0；規範第十節第 49 點）

最高管理者在後台「外觀」頁選的結構設定（內容寬度、間距密度、選單選中的樣子、選單圖示），由外觀模組存、layout 檢查後寫成 `<body data-kama-*>`，樣式在共用主題 1.10.0 第 17 節。**只影響前台**。

```ts
const cfg: LayoutConfig = {
  /* …原本的… */
  assets: { css: ['/system.css'], appearanceCss: ['/appearance.css?v=' + version] },   // 外觀樣式搬到這裡，後台才不會載到
  lookSupport: { width: ['1200', '1440', 'full'], density: ['compact', 'standard', 'roomy', 'wide'], nav: ['bg', 'line'], navIcons: ['on', 'off'] }, // 登記：自己頁面在這些選項下的寬度檢查都過了才寫
};
page(cfg, { /* …原本的… */, look: await appearance.look() });          // 前台頁：look 是外觀模組存的設定值
page(cfg, { area: 'auth', base: true, /* … */ });                          // 管理密碼救急登入頁：一律基準
```
- 沒給 `look`、或系統沒登記：和 1.6.0 完全一樣。`area: 'admin'` 的頁不吃 `look`、不載 `appearanceCss`。
- 後台「外觀」頁要列哪些選項：`lookSupportOf(cfg)`（白名單 ∩ 登記）。
- 每個選項上線前，系統要在那個選項下跑過自己主要頁面的 375、768、1280、1920 寬檢查：沒有左右捲動、頂列和內容切齊、選中那項看得出來。共用範例頁只測得到外框，測不到各系統自己的頁面。
- 陰影外露 `--kama-shadow-out` 只加在共用主題自己的容器間距；系統自己用的 Bootstrap `gap-2`、`mb-3` 不會自動加（外觀模組選了會往右下露出陰影的造型時，系統這類地方要自己留位置）。
- 手機（≤575px）底部分頁列不跟著變；右側欄、左右都有等版式在之後的版本。

## 版式（1.8.0；規範第十節第 49 點）

`look.frame`：`top`（選單在上，預設）、`left`（頂列在上、選單在左一欄）、`left-full`、`right-full`（選單一整欄到底）。**只在電腦寬度（≥992px）**，手機、平板照現況。

```ts
const look = await appearance.look();                                     // 例：{ frame: 'left-full', nav: 'bar' }
const v = await arrange.view(user, 'nav', { scope, topLimit: navLimit(look) });          // 側欄 10 個、選單在上 6 個
const n = nav(v, { frame: navFrame(look), topLimit: navLimit(look) });                 // 排版模式的欄名跟著換
page(cfg, { /* … */, tabs: n.tabs, features: n.features, look });         // 側欄時 features 畫在側欄「更多」
```
- 要先登記：`lookSupport.frame: ['top', 'left', 'left-full', 'right-full']`（只登記自己頁面量過的）。
- 側欄版式時，系統自己 `position: sticky; top: var(--kama-topbar-h)` 的東西在整欄版式會黏在最上面（主題把 `--kama-topbar-h` 設成 0）；`position: fixed` 貼左右邊的東西要自己讓開 `--kama-frame-w`（248px）。
- 量測（共用範例頁 `frames.html`）：7 種寬度（375～1920）× 3 種側欄版式 × 6 種選中 × 3 種內容寬度 × 2 種密度：沒有左右捲動、側欄位置與寬度、內容不被蓋、9 個分頁都在、帳號選單在畫面內、選中看得出來（對比 ≥4.5）、卡片牆欄數、平板與手機照舊。

## 每頁的 head（1.9.0；搭配 seo 1.0.0）

開放系統的標題、說明、canonical、og、結構化資料由 seo 模組產生，交給 `head`：
```ts
import { defineSite, seoHead, jsonLd, ld } from './vendor/kama-seo/index.js';
const site = defineSite({ name: '人寵舒途', origin: 'https://pet-travel-tau.vercel.app', ogImage: '/og/default.png', logo: '/logo-512.png' });
return L.render(c, {
  title: '協仁公園寵物專區', area: 'public', path: c.req.path,
  head: seoHead(site, { title: '協仁公園寵物專區', description, path: c.req.path }) + jsonLd(site, [ld.breadcrumb(…), ld.localBusiness('Park', …)]),
  body,
});
```
- `head` 原樣插在 `<head>` 裡、樣式檔前面；**裡面有 `<title>` 時 layout 不再輸出自己的 `<title>`**，有 hreflang 時不重複輸出 `languages` 的 hreflang。
- `title` 照舊要給（路徑列、沒給 head 的頁用得到）。
- `head` 是已處理好的 HTML，不會跳脫；裡面用到資料要先跳脫（seo 模組已經做了）。
