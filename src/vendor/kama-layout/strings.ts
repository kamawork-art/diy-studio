// layout 1.6.0 內建的固定字（四種語言）。系統自己的字（系統名、分頁名、選單）由系統翻好再傳進來（i18n 模組）。
// 缺的字退回繁體中文。系統要改某幾個字：PageOptions.strings（或 LayoutConfig.strings）只給要改的那幾個。

export const LANGS = ['zh-TW', 'zh-CN', 'en', 'ja'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'zh-TW';
/** <html lang> 用的值（繁中沿用 1.5.0 的 zh-Hant） */
export const HTML_LANG: Record<Lang, string> = { 'zh-TW': 'zh-Hant', 'zh-CN': 'zh-Hans', en: 'en', ja: 'ja' };
export const isLang = (v: unknown): v is Lang => (LANGS as readonly unknown[]).includes(v);

export interface Strings {
  mainTabs: string; me: string; myPages: string; hereNow: string; switchTo: string; sysAdmin: string; admin: string; home: string;
  myFeatures: string; login: string; pending: (n: number) => string; noPending: string; logout: string; acctMenu: string; openMenu: string;
  closeMenu: string; privacy: string; allPages: string; whereAmI: string; menu: string; more: string; subTabs: string;
  rescue: string; rescueHint: string; adminPassword: string; rescueSubmit: string;
  lineAdd: string; lineQr: string; lineKeep: string; lineId: string;
  search: string; searchPh: string; clear: string; pendingN: (n: number) => string; backToList: string; list: string; noData: string;
  addAgain: string; add: string; saveNext: string; save: string; language: string; copied: string; sending: string;
}

const zhTW: Strings = {
  mainTabs: '主要分頁', me: '我', myPages: '我的頁面', hereNow: '目前在這裡', switchTo: '切換 ›', sysAdmin: '系統管理', admin: '管理員', home: '首頁',
  myFeatures: '我的功能', login: '登入', pending: (n) => `${n} 件待處理`, noPending: '沒有待處理的事', logout: '登出', acctMenu: '帳號選單', openMenu: '打開選單',
  closeMenu: '關閉選單', privacy: '隱私權政策', allPages: '所有頁面', whereAmI: '目前位置', menu: '選單', more: '更多', subTabs: '頁內分頁',
  rescue: '管理員救急登入', rescueHint: '只在 LINE／Google 登入出問題時使用。', adminPassword: '管理密碼', rescueSubmit: '用管理密碼登入',
  lineAdd: '加 LINE 好友', lineQr: '用手機掃 QR code 加好友', lineKeep: '另開視窗加好友，這一頁的資料會留著。', lineId: 'LINE ID：',
  search: '搜尋', searchPh: '搜尋…', clear: '清除', pendingN: (n) => `待處理 ${n}`, backToList: '‹ 回列表', list: '列表', noData: '沒有資料。',
  addAgain: '新增並再新增一筆', add: '新增', saveNext: '儲存並到下一筆', save: '儲存', language: '語言', copied: '已複製', sending: '送出中…',
};
const zhCN: Strings = {
  mainTabs: '主要分页', me: '我', myPages: '我的页面', hereNow: '当前在这里', switchTo: '切换 ›', sysAdmin: '系统管理', admin: '管理员', home: '首页',
  myFeatures: '我的功能', login: '登录', pending: (n) => `${n} 件待处理`, noPending: '没有待处理的事', logout: '退出登录', acctMenu: '账号菜单', openMenu: '打开菜单',
  closeMenu: '关闭菜单', privacy: '隐私政策', allPages: '所有页面', whereAmI: '当前位置', menu: '菜单', more: '更多', subTabs: '页内分页',
  rescue: '管理员紧急登录', rescueHint: '仅在 LINE／Google 登录出问题时使用。', adminPassword: '管理密码', rescueSubmit: '用管理密码登录',
  lineAdd: '加 LINE 好友', lineQr: '用手机扫描二维码加好友', lineKeep: '在新窗口加好友，这一页的资料会保留。', lineId: 'LINE ID：',
  search: '搜索', searchPh: '搜索…', clear: '清除', pendingN: (n) => `待处理 ${n}`, backToList: '‹ 返回列表', list: '列表', noData: '没有资料。',
  addAgain: '新增并继续新增一笔', add: '新增', saveNext: '保存并到下一笔', save: '保存', language: '语言', copied: '已复制', sending: '提交中…',
};
const en: Strings = {
  mainTabs: 'Main tabs', me: 'Me', myPages: 'My pages', hereNow: 'You are here', switchTo: 'Switch ›', sysAdmin: 'Administration', admin: 'Admin', home: 'Home',
  myFeatures: 'My shortcuts', login: 'Log in', pending: (n) => `${n} pending`, noPending: 'Nothing pending', logout: 'Log out', acctMenu: 'Account menu', openMenu: 'Open menu',
  closeMenu: 'Close menu', privacy: 'Privacy policy', allPages: 'All pages', whereAmI: 'You are here', menu: 'Menu', more: 'More', subTabs: 'Page tabs',
  rescue: 'Admin emergency sign-in', rescueHint: 'Use only when LINE or Google sign-in is not working.', adminPassword: 'Admin password', rescueSubmit: 'Sign in with admin password',
  lineAdd: 'Add LINE friend', lineQr: 'Scan the QR code with your phone to add as a friend', lineKeep: 'Opens in a new window; this page stays as it is.', lineId: 'LINE ID: ',
  search: 'Search', searchPh: 'Search…', clear: 'Clear', pendingN: (n) => `${n} pending`, backToList: '‹ Back to list', list: 'List', noData: 'No data.',
  addAgain: 'Add and add another', add: 'Add', saveNext: 'Save and go to next', save: 'Save', language: 'Language', copied: 'Copied', sending: 'Sending…',
};
const ja: Strings = {
  mainTabs: 'メインタブ', me: '私', myPages: 'マイページ', hereNow: '現在地', switchTo: '切り替え ›', sysAdmin: 'システム管理', admin: '管理者', home: 'ホーム',
  myFeatures: 'マイ機能', login: 'ログイン', pending: (n) => `未処理 ${n} 件`, noPending: '未処理はありません', logout: 'ログアウト', acctMenu: 'アカウントメニュー', openMenu: 'メニューを開く',
  closeMenu: 'メニューを閉じる', privacy: 'プライバシーポリシー', allPages: 'すべてのページ', whereAmI: '現在地', menu: 'メニュー', more: 'その他', subTabs: 'ページ内タブ',
  rescue: '管理者の緊急ログイン', rescueHint: 'LINE／Google ログインに問題があるときだけ使います。', adminPassword: '管理パスワード', rescueSubmit: '管理パスワードでログイン',
  lineAdd: 'LINE で友だち追加', lineQr: 'スマートフォンで QR コードを読み取って友だち追加', lineKeep: '新しいウィンドウで開きます。このページの内容はそのまま残ります。', lineId: 'LINE ID：',
  search: '検索', searchPh: '検索…', clear: 'クリア', pendingN: (n) => `未処理 ${n}`, backToList: '‹ 一覧に戻る', list: '一覧', noData: 'データがありません。',
  addAgain: '追加してもう 1 件追加', add: '追加', saveNext: '保存して次へ', save: '保存', language: '言語', copied: 'コピーしました', sending: '送信中…',
};
export const STRINGS: Record<Lang, Strings> = { 'zh-TW': zhTW, 'zh-CN': zhCN, en, ja };

/** 這個語言的固定字：未知語言當繁中；overrides 只蓋給了的字 */
export function stringsFor(lang?: string | null, overrides?: Partial<Strings> | null): Strings {
  const base = STRINGS[isLang(lang) ? lang : DEFAULT_LANG];
  return overrides ? { ...base, ...Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined && v !== null && v !== '')) } : base;
}

/** 語言切換的一項（PageOptions.languages）：code 是語言代碼、label 用那個語言自己的名字（例如「日本語」）、href 是同一頁該語言的網址 */
export interface LanguageLink { code: string; label: string; href: string }
/** 四種語言的自稱（給語言切換用；系統也可以自己給） */
export const LANG_NAMES: Record<Lang, string> = { 'zh-TW': '繁體中文', 'zh-CN': '简体中文', en: 'English', ja: '日本語' };
