# 外觀樣板模組 appearance 1.4.11

## 1.4.11：套用模板時開在「1. 使用模板」；自定義模板可「繼續編輯」（使用者 12-26 00:13～00:20；資料表不變）
- **一打開停在哪一頁**：套用的是模板（預設或自己另存的）→「1. 使用模板」；套用的是沒存成模板的「自訂」、或有草稿／送出失敗 →「2. 自己定義」；有 CSS 草稿 →「編寫 CSS」。原本自己另存的模板套用後會開在「2. 自己定義」。
- **「2. 自己定義」直接點進去是預設值**（`BASE_TOKENS`），不再帶著目前套用模板的設定；目前外觀是「自訂」時才帶。規格（版式、留白等）不屬於模板，照舊顯示目前的值。
- **自定義模板的卡片多「繼續編輯」**（在「刪除此模板」旁邊；預設模板沒有）：連到 `?edit=<模板編號>&same=1#apr-custom`。
  - **系統要做**：網址有 `same=1` 而且那一款是自己另存的（`builtin === false`），除了照舊給 `draft`（那一款的設定值），再給 `editing: { id, name }`。
  - 有 `editing` 時，「2. 自己定義」上面說明正在編輯哪一款，下面主按鈕是「更新模板」（`formaction="…?op=update&edit=<編號>&same=1"`、欄位 `tpl`＝編號），「套用」退成次要。
  - `handleAppearanceForm(..., 'update')`：把顏色與風格存回同一款（`store.updateTemplate(id, 設定值, actor)`，名稱不變）；那一款正在使用時，目前外觀同步換（回傳 `live: true`）；規格有改也一起套用。預設模板不能更新。操作紀錄動作「更新外觀樣板」。
  - 送出失敗時系統照舊把 `draft`、`look` 帶回頁面；網址上還有 `edit`、`same`，所以 `editing` 也還在。

在後台「外觀」頁換整個系統的樣子。分三層（規範第十節第 49 點）：
1. **第 1 層：使用模板**一鍵套用（預設＋12 款）。
2. **第 2 層：自己定義**：規格（版式、寬度、留白、選單；只列系統登記過的）＋風格（主色＋色調、線條與陰影、圓角、字型、細調）；旁邊即時預覽（頁面／元件總覽、電腦／手機），可以另存成新樣板（只存風格）、回復預設。
3. **第 3 層：編寫 CSS**（#A-23）：只能 CSS，要另外有 `appearance.css` 權限，**前台全站都套用；系統管理畫面與管理密碼登入頁一律基準外觀**（1.1.0 起，要搭 layout 1.7.0 以上：樣式檔放 `assets.appearanceCss`）。

- 規則正本：專案文件 `claude/共用介面模式.md` 第八節；規範第十節第 30 點；#A-22。
- 原型：拉屎狗（pet-health）的「外觀」頁。
- 相依：`hono.ts` 要 `hono`；其他沒有相依，也不用 Node 專用功能。

## 1.4.2：選中的色票色點縮小、外圈不貼邊（只改樣式）。

## 1.4.1：「顏色」那一步重做版面（#A-99；只改畫面）
- 主色色票有名字、選中的看得出來（外框＋✓＋「現在：名稱 色碼」）；背景跟主色改四張大卡片，每張是用目前主色畫的迷你頁面；頁面底色等收進「進階」。系統不用改接法，1.4.0 直接換。

## 1.4.0：四周留白、三欄式（要搭配 layout 1.10.0＋共用主題 1.12.1）
- 外觀頁：「外框與留白」下面「四周留白」滑桿（0～64px、每 4px）；「版式」下面「右欄（三欄式）」兩張卡。存在 `look.inset`、`look.aside`，跟其他規格一起「套用」。
- 系統要做的：layout 的 `lookSupport` 加 `inset: [...LOOK_OPTIONS.inset]`、`aside: ['on', 'off']`（只登記想開放的）。**三欄式要頁面自己給右欄**（`page(cfg, { aside, asideLabel })`）；沒有任何頁給右欄的系統，先不要登記 `aside`。
- 外層色：`toCss()` 照樣板算好寫進 `--kama-inset-outer`（`insetOuter(bg, tone)`）；預設外觀（不載外觀樣式）時由主題自己算（底色混 18% 灰），結果一樣。

## 1.3.2：外觀頁改緊湊（使用者 12-22 12:43；只改畫面）
- 分頁不寫副標、說明縮成一句、規格卡片兩欄、樣板卡片矮一半、底部按鈕一列（另存收進「另存…」）、手機預覽框 44%。同樣的內容大約只用一半高度。
- 可點的地方照舊 44px 上下；四種寬度沒有左右捲動。

## 1.3.1：修正「自己定義」改風格沒反應；樣板卡片改三顆按鈕（#A1-110，使用者 12-22 12:15～12:16；資料表、存檔方式、系統接法都不變）
- **修正**：1.3.0「自己定義」表單少了「陰影」欄位，改顏色、風格時預覽不會變、套用也存不進去。1.3.0 的系統請盡快換 1.3.1。
- 每張樣板卡片：**預覽**（只換預覽框、不存；再按一次取消）、**套用**（主按鈕；正在用的顯示「使用中」不能按）、**複製**（取代「自己改」：以這款為基礎帶到「自己定義」分頁，網址照舊 `?edit=<樣板編號>#apr-custom`）。自己另存的樣板多一個小字「刪除這個樣板」（照舊頁面內確認）。
- **滑過、點卡片不再換預覽**，要按「預覽」。預覽中的卡片：虛線框＋「預覽中」標記，按鈕變「預覽中」（`aria-pressed`）。預覽框上方照舊「預覽：○○（還沒套用）」，旁邊多「回到現在的樣子」；切分頁也會取消預覽。
- 「自己定義」的規格五題照網站風格調查工具（使用者 12-22 12:29）：版式、外框與留白（就是 `width`：滿版＝`full`、限寬置中＝`1200`／`1440`）、元件間距與頁面留白（`density`）、選單「選中」的樣子、選單項目要不要圖示；大卡片＋示意圖＋說明。工具有、共用版面還沒做的「三欄式」「四周留白（可調多少）」顯示「還不能選」。存的值和 `LOOK_FIELDS` 都不變，只換畫面上的字（`ui.ts` 的 `LOOK_UI`）。
- 卡片按鈕、主色色票點擊範圍 44px，有焦點框；只能看的角色也能按「預覽」。
- 提醒：「現在的樣子」預覽開的是 `previewUrls` 的網址本身（不帶 `?ap=`）。系統若擋框只開放帶參數的網址（例如工作臺 v1.52.1），要把那一頁的網址設成帶參數的（工作臺用 `/?apv=1`）。

## 1.3.0：外觀頁改版面（#A1-102，使用者 12-22；資料表與存檔方式不變）
- **這一頁內容區寬度 100%**：頁面裡的樣式 `body:has(.apr-app) .kama-content { --kama-content-max: 100% }`，只有外觀頁的內容區不吃 1200px（頁尾、其他頁照舊；1.4.3 起不再放寬頁尾）。不支援 `:has()` 的舊瀏覽器可以由系統給 `<body class="apr-wide">`。
- **左邊預覽、右邊控制面板**（電腦 ≥ 992px 兩欄，頂端對齊；平板、手機預覽在上、面板在下）。預覽框電腦照 1280 寬（不夠寬就縮小，夠寬就照實際寬）、手機 390 寬置中；可切頁面（`previewUrls`＋元件總覽）。
- **面板可收起、滑開**：「收起 ▸」把面板藏起來、預覽用滿整個寬度；右側（手機在右下）「設定 ◂」叫回來。記在這台瀏覽器（`localStorage`，失敗就不記）。
- **面板最上面三個分頁**：①使用模板（樣板卡片牆，卡片大小一致；按「預覽」先換預覽框（1.3.1 起；1.3.0 是滑過就換），按「套用」才套用）②自己定義（「規格」＋「風格」分步折疊，每一步標題右邊顯示目前選擇，一次只開一步）③編寫 CSS（原本的第 3 層）。網址 `#apr-template`／`#apr-custom`／`#apr-css` 直接開那一頁，送出後也回到同一頁。`appearancePage({ tab })` 可以指定一打開在哪一頁。
- **自己定義的步驟**：規格（只列系統登記過的）：1 版式、2 內容寬度、3 留白、4 選單（選中樣子＋圖示）；風格：5 顏色（含色票、色調、對比檢查）、6 風格（線條與陰影）、7 圓角、8 字型、9 細調。
- **新 op `apply_all`**：規格和風格一次送出。頁面腳本會送 `dirty_look`／`dirty_tokens`（0／1），**只存有改的那一半**（只改寬度不會把樣板變成「自己定義」）；兩個都沒改回錯誤「沒有改任何設定」；先全部檢查，有一個錯就都不存。沒有腳本（兩個旗標都空）時兩半都存。送出失敗會帶回 `look`，給 `appearancePage({ lookDraft })`。舊的 `custom`、`look_apply` 照舊可以用。
- 系統要做的：`LOOK_DONE`（或自己的訊息對照）加 `apply_all`；送出失敗時把 `res.look` 傳回頁面的 `lookDraft`。

## 1.2.0 新增：結構設定（只影響前台；#A-72 PR ③、規範第十節第 49 點）
後台「外觀」頁多一區「結構（只影響前台）」：版式、內容最大寬度、元件間距與頁面留白、選單「選中」的樣子、選單項目圖示。**只列系統登記過的**（layout 1.8.0 的 `lookSupport`，登記前自己頁面的 375／768／1280／1920 寬檢查要過）；沒登記就不顯示這一區，和 1.1.0 一樣。
- 要搭配 **layout 1.8.0＋共用主題 1.11.0**。`appearance` 只存設定值，畫面由 layout 寫成 `<body data-kama-*>`、主題畫；`appearance` 的 CSS 照舊只管顏色造型。
- 資料表：`appearance` 表自動加 `look jsonb` 欄（`appearanceSchemaSql()` 可重複執行；null＝預設）。
- 預覽：結構區右邊的框照電腦 1280 寬縮小顯示，帶 `?al=`（只給 `canPreview`）。

```ts
import { lookSupportOf } from './vendor/kama-layout/index.js';
const support = lookSupportOf(layoutCfg);                         // 白名單 ∩ 系統登記
// 前台每一頁（系統管理畫面不要給）
page(layoutCfg, { /* … */, look: await appearanceWeb.look(c, support) });
// 後台外觀頁
appearancePage({ /* …原本的… */, lookSupport: support });
await handleAppearanceForm(store, form, actor, c.req.query('op'), { canCss, lookSupport: support });   // op=look_apply
```
- 「回復預設」會一起把結構設定清掉；每次修改都寫操作紀錄（改前→改後）。
- 版式是側欄時，`arrange` 1.3.0 要給 `topLimit: navLimit(look)`、`frame: navFrame(look)`（見 layout 1.8.0 README「版式」）。

## 1.1.0 新增（只加不改；1.0.0 存的資料畫面完全不變）
- 新設定（都可省略）：`tone` 色調（off／soft／deep／pop，由主色自動算底色、卡片、文字、頂列）、`form` 造型（flat／thin／brut／soft／candy／jelly／stack／glow，對應線條、線色、陰影深度、光澤）、`line`、`lineColor`、`depth`、`gloss`、`double`、`btnFx`、`btnColor`、`btnSemantic`；圓角加 `none`（直角）。
- 只有用到新設定時才輸出新樣式（卡片框線與陰影、按鈕變數）；沒用到時輸出與 1.0.0 一致。陰影外溢由變數 `--kama-shadow-out` 處理，theme 1.10.0 之後會用。
- 後台頁：兩種模式（用現成樣板／自己定義）、12 個色票、造型樣品、元件總覽頁（`kitPath`，預設 `/appearance-kit`；要給 `kitCss`）、預覽可切頁面與電腦／手機、確認用頁內確認列（不用 `confirm()`）。
- `createAppearanceWeb` 新選項：`kitPath`、`kitCss`；`appearancePage` 新選項：`previewUrls`、`kitUrl`。
- 後台頁只有最高管理者看得到、改得動（`appearance.view`／`appearance.edit` 不放進預設角色）。
- 產生的樣式一樣不碰版面尺寸與位置（測試檢查禁字）。

## 第 1、2 層：只能改外觀，不能改結構
- 編輯只開放下面這組**固定設定值**。伺服器檢查格式和對比，**不接受使用者自己貼的 CSS**，所以不會把版面弄壞，也塞不進惡意內容。
- 產生的樣式檔只改兩類東西：
  - 共用主題的顏色、圓角、陰影、字型變數。
  - 頁面背景、頂列、手機底部分頁列、底部連結區的**顏色**。
- 不會改對齊、1200px 內容寬度、手機底部分頁列的位置和高度、登出的位置、44px 可點範圍（測試會檢查產生的樣式裡沒有 width、height、position、margin、padding、display、grid、flex）。

| 設定 | 值 |
|---|---|
| 主色 `primary` | `#rrggbb`：按鈕、連結、目前分頁 |
| 輔助色 `accent` | `#rrggbb`：頂列目前分頁、標誌、頭像。也輸出成 `--kama-accent`、`--kama-on-accent`、`--kama-accent-soft`，系統自己的樣式可以用（**記得寫預設值**，例如 `var(--kama-accent-soft, #fff4e5)`） |
| 頁面底色 `bg`、卡片底色 `surface`、文字 `ink`、頂列底色 `topbar` | `#rrggbb` |
| 圓角 `radius` | `sm` 小、`md` 中、`lg` 大、`xl` 很圓 |
| 字型 `font` | `system` 系統預設、`sans` 黑體、`rounded` 圓體、`serif` 明體（只用裝置上有的字型，不載外部字型） |
| 陰影 `shadow` | `none`、`soft`、`strong` |
| 背景花紋 `pattern` | `none`、`dots` 圓點、`paws` 腳印、`diagonal` 斜紋 |
| 插圖 `illustrations` | 開／關：頁面角落的柔和色塊 |

- 其他顏色自動算出來：按鈕上的字、次要文字、分隔線、連結。
- **對比**：文字對頁面、文字對卡片、次要文字、按鈕字、連結、頂列字、重點字，都要 4.5:1 以上，不到就不收，並說明是哪一組不夠。

## 第 3 層：進階自訂 CSS
- **權限**：`appearance.css`（建議只給最高管理者；admin 模組的最高管理者自動有）。
- **存檔時伺服器檢查**（`checkCustomCss`），不合格就不存，並說明原因：
  - 不能載入外部網址：`@import`、`http:`、`https:`、`//` 都不收；`url()` 只能是本站路徑（`/` 開頭）或 `data:image`。
  - 不能有 `<`（擋 `</style>` 和 HTML）、反斜線（擋 `u\72l(` 這類跳脫繞過）、`javascript:`、`expression()`、`behavior`、`-moz-binding`、`src()`、`image-set()`。
  - 大括號要成對、註解要結束、最多 20000 字。
  - 輸出樣式檔時再檢查一次，資料表裡的壞資料不會送出去。
- **第二道防線：內容安全政策（CSP）**。`appearanceCsp({ extraImg })` 產生建議值：圖片、字型只能從本站和 `data:`，連線只能回本站，只能被本站嵌入。系統要把它設成每個回應的 `Content-Security-Policy`。頭像等真的需要的外部圖片網域放 `extraImg`，拉屎狗放 `https://profile.line-scdn.net`、`https://*.googleusercontent.com`。這樣就算檢查漏掉，瀏覽器也不會把輸入框的內容送到外部網址。
- **先預覽再套用**：「預覽」把內容存成草稿，預覽框開 `previewUrl?apc=1`（只有 canPreview 的人看得到，別人不受影響）；「套用」才全站生效。
- **救回**：自訂 CSS 把畫面弄壞時，打開 `/admin/look?safe=1`（`safePath`），這一頁不套自訂 CSS，可以按「清除自訂 CSS」或「回復預設」。回復預設會連自訂 CSS 一起清掉。
- **紀錄**：修改、清除都經 `onChange` 記改前、改後全文。

## 現成樣板
| 編號 | 名稱 | 說明 |
|---|---|---|
| `default` | 預設 | 系統原本的樣子（不多載任何檔案） |
| `berry` | 莓果奶茶 | 深紫頂列、芥末黃重點、粉米色背景、大圓角 |
| `warm` | 溫暖可愛 | 奶油色底、橘色重點、很圓、圓體字、腳印花紋＋插圖（會員中心模擬圖方向 A） |

## 怎麼接（Hono 為例）

### 1. 資料表
```ts
import { appearanceSchemaSql } from './vendor/kama-appearance/index.js';
await query(appearanceSchemaSql({ prefix: 'ph_' }));   // ph_appearance（目前外觀，一列）、ph_appearance_templates（另存的樣板）
```

### 2. 資料層與樣式檔網址
```ts
const apStore = createAppearanceStore({
  query: (sql, params) => pool.query(sql, params),
  prefix: 'ph_',
  // 每次套用、修改、另存、刪除、回復預設都會呼叫：接 audit 模組，或先接 admin 模組的異動紀錄
  onChange: (actor, action, target, before, after) => adminStore.log(actor, action, target, before, after),
});
const apWeb = createAppearanceWeb({
  store: apStore,
  // 誰可以用 ?ap= 預覽（看得到外觀頁的管理員）
  canPreview: async (c) => !!(await kit.resolve(c))?.perms.has('appearance.view'),
});
apWeb.mount(app);                      // GET /appearance.css
```
- 每一頁：`const href = await apWeb.href(c)`。不是 null 就在共用主題和系統樣式檔**後面**加 `<link rel="stylesheet" href="${href}">`。
  - 用 layout 1.0.0 的系統：放進 `L.render` 那頁的 `assets.css` 最後一個。layout 的 `assets` 是建立時固定的，所以要在每頁的頭部另外加一行，或請 #A1 在 layout 下一版開放「每頁多加樣式檔」。
  - 預設外觀回傳 null，不多載檔案。
- 網址帶版本號 `?v=`（設定值的雜湊），瀏覽器可以長期快取，換外觀後網址就變了。目前外觀有 30 秒快取，換了以後最多 30 秒全站生效。
- 預覽框要開本站頁面，所以 `X-Frame-Options` 要是 `SAMEORIGIN`（不能是 `DENY`）。

### 3. 權限（admin 1.1.0）
```ts
perms: [ …, { id: 'appearance.view', label: '看外觀樣板' }, { id: 'appearance.edit', label: '改外觀樣板' }, { id: 'appearance.css', label: '改自訂 CSS（進階，前台全站）' } ]
rules: [ ['GET', /^\/admin\/look(\/|$)/, 'appearance.view'], ['POST', /^\/admin\/look(\/|$)/, 'appearance.view'] ]
// POST 在路由裡分：op 是 css_ 開頭要 appearance.css，其他要 appearance.edit
```
另外把 `appearanceCsp({ extraImg: [...] })` 設成每個回應的 `Content-Security-Policy`。

### 4. 後台「外觀」頁
```ts
app.get('/admin/look', async (c) => adminFrame(c, '外觀', appearancePage({
  current: await apStore.current(), templates: await apStore.templates(),
  csrf: { field: '_csrf', value: csrf }, action: '/admin/look', previewUrl: '/me',  // 預覽開哪一頁（系統自己的使用者頁）
  canEdit: perms.has('appearance.edit'), canCss: perms.has('appearance.css'),
  cssPreview: c.req.query('pv') === '1', cssText: pv ? await apStore.draftCss() : undefined,
  draft: /* ?edit=<樣板編號> 時帶那個樣板的設定值 */,
})));
app.post('/admin/look', async (c) => {           // 先檢查 appearance.edit 和防偽欄位
  const f = await c.req.parseBody();
  const r = await handleAppearanceForm(apStore, f, actor, c.req.query('op'), { canCss: perms.has('appearance.css') });
  // r.preview 是 true：導回 /admin/look?pv=1#apr-css 顯示草稿預覽
  return r.ok ? c.redirect('/admin/look?ok=…') : 重新顯示頁面（errors: r.errors, draft: r.draft，狀態 400）;
});
```
- 「另存」按鈕用 `formaction="…?op=save"`。因為表單送出防呆會把按鈕停用，被停用的按鈕的 name／value 不會送出，所以 op 另外放在網址上。
- 頁面上的樣式和小腳本都在 `appearancePage()` 裡，不用另外加檔案。預覽框開 `previewUrl?ap=<設定值>`；對比檢查打 `/appearance.css?p=…&check=1`（只給 canPreview 的人）。

## 驗收（PR 說明寫）
- 每個現成樣板：375／768／1024／1280／1920／2560 與 LINE 內建瀏覽器 390 沒有左右捲動、頂列和內容對齊、手機底部分頁列不擋內容。
- 每個現成樣板文字對比 4.5:1 以上（`test/appearance-module.test.ts`）。
- 「外觀」頁：套用、自己編輯（對比不夠不收）、另存、刪除、回復預設、只能看的角色不能改，每個動作都寫進異動紀錄。
- 1.3.0：外觀頁 375／768／1280／1920 沒有左右捲動、可點的地方 44px 上下；電腦寬度預覽和面板頂端對齊；收起後預覽用滿寬度；只改規格時樣板不變。
- 第 3 層：含外部網址、`@import`、`</style>`、跳脫寫法的 CSS 會被拒；預覽只有自己看得到；套用後前台（含會員登入頁）都有，系統管理與管理密碼頁沒有；`?safe=1` 救得回來；回復預設會清掉；回應有 CSP。

## 檔案
- `core.ts`：設定值、現成樣板、顏色與對比計算、檢查、產生樣式、版本號。
- `schema.ts`：資料表 SQL。
- `store.ts`：讀寫（只吃 `query(sql, params)`）。
- `ui.ts`：後台頁 HTML。
- `hono.ts`：樣式檔網址、預覽、表單處理。
- 測試：`test/appearance-module.test.ts`（純邏輯）；拉屎狗 `test/admin.test.ts` 的「外觀樣板」一項（接上資料庫的整套流程）。
