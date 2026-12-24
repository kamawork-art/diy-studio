/**
 * 第二批六種做法（12-24 使用者「做A」）：刻字印章、拼貼組字、角色換裝、手帳卡片、編織圖樣、立體組裝。
 * engine＝實際用的設計器；手帳卡片沿用圖片編輯器（多頁）。尺寸與價格都是示意值，上架前照廠商規格改。
 */
import type { SampleProduct } from "./sample-products.js";

export const KINDS_MORE = [
  { id: "stamp", engine: "stamp", name: "刻字印章", desc: "輸入文字，挑選字體、外框與圖案" },
  { id: "letters", engine: "place", name: "拼貼組字", desc: "排列立體字母與小物，做成門牌與名牌" },
  { id: "avatar", engine: "combo", name: "角色換裝", desc: "為寵物與人物挑選造型、衣服與配件" },
  { id: "cards", engine: "print", name: "手帳卡片", desc: "多頁編排照片與文字，每頁套用版型" },
  { id: "weave", engine: "weave", name: "編織圖樣", desc: "挑選線色與織法，圖樣自動重複" },
  { id: "room", engine: "place", name: "立體組裝", desc: "挑選家具與小物，佈置自己的小天地" },
];

const o = (id: string, name: string, price: number, hex: string, shape = "", more = {}) => ({ id, name, price, hex, active: true, ...(shape ? { shape } : {}), ...more });
const pt = (id: string, category: string, shape: string, name: string, mm: number, price: number, color: string, more = {}) => ({ id, category, shape, name, mm, price, color, active: true, ...more });
const at = (part: string, x: number, y: number, more = {}) => ({ id: `${part}-${x}-${y}`, part, x, y, rot: 0, ...more });

// ───────── 印章 ─────────
const INKS = [o("red", "硃紅", 0, "#c0322b"), o("black", "墨黑", 0, "#292524"), o("blue", "靛藍", 0, "#2f4f8f"), o("green", "墨綠", 0, "#2f6b4f"), o("brown", "咖啡", 0, "#7a4a2b"), o("purple", "紫藤", 0, "#7b4ba8")];
const HANDLES = [o("wood", "櫸木", 0, "#c99763"), o("walnut", "胡桃木", 60, "#6b432c"), o("white", "白瓷", 120, "#f4f1ea"), o("mint", "薄荷漆木", 40, "#9fd3c0"), o("pink", "粉色漆木", 40, "#f0b6c1")];
const size = (w: number, h: number, price: number) => ({ id: `${w}x${h}`, name: `${w} × ${h} mm`, w, h, price });
const stamp = (x: object) => ({ fonts: ["serif", "hand", "round", "sans"], frames: ["single", "double", "soft", "dash", "none"], icons: ["none", "paw", "cat", "bone", "heart", "star", "flower", "leaf", "book", "moon", "mountain", "cloud"], inks: INKS, handles: HANDLES, maxText: 12, ph: "例如：王小明", ...x });

// ───────── 立體字 ─────────
const TXT = [o("w", "白", 0, "#fffdf7"), o("n", "原木", 0, "#c99763"), o("k", "黑", 0, "#3f3b39"), o("r", "紅", 0, "#d6493f"), o("p", "粉", 0, "#f2a3b3"), o("y", "黃", 0, "#f2c53d"), o("g", "綠", 0, "#5b9a68"), o("b", "藍", 0, "#4a86c5")];
const DECO = [
  pt("dh", "小物", "heart", "愛心", 20, 15, "#e5484d"), pt("ds", "小物", "star", "星星", 20, 15, "#facc15"), pt("dp", "小物", "paw", "腳印", 22, 18, "#a16207"), pt("db", "小物", "bone", "骨頭", 26, 20, "#f4f1ea"), pt("dhs", "小物", "house", "小屋", 34, 40, "#f7d9a8"), pt("dc", "小物", "cat", "貓咪", 30, 35, "#f6c48a"), pt("dbr", "小物", "bear", "小熊", 30, 35, "#c98f5b"),
  pt("df", "植物", "flower", "花朵", 24, 20, "#f5a3c0"), pt("dd", "植物", "daisy", "雛菊", 24, 20, "#ffffff"), pt("dl", "植物", "leaf", "葉子", 24, 12, "#65a30d"), pt("dr", "植物", "rose", "玫瑰", 24, 25, "#d9667b"), pt("dcl", "其他", "cloud", "雲朵", 30, 20, "#dbeafe"), pt("drb", "其他", "rainbow", "彩虹", 36, 35, "#ffffff"), pt("dbw", "其他", "bow", "蝴蝶結", 32, 22, "#f38ba8"), pt("dbl", "其他", "bell", "鈴鐺", 20, 25, "#e8b931"),
];
const word = (s: string, c: string, cx: number, y: number, step: number) => Array.from(s).map((g, i, a) => ({ id: `t${i}${y}`, g, c, x: cx + (i - (a.length - 1) / 2) * step, y, rot: 0 }));

// ───────── 角色 ─────────
const NONE = (name = "不使用") => o("none", name, 0, "#e7e5e4", "_none");
const one = (id: string, name: string, options: unknown[]) => ({ id, name, type: "one", min: 1, options });
const EYES = one("eye", "眼睛", [o("e0", "圓眼", 0, "#292524", "_dot"), o("e1", "大眼", 0, "#292524", "_big"), o("e2", "瞇眼笑", 0, "#292524", "_smile"), o("e3", "睡眼", 0, "#292524", "_sleep")]);
const HATS = [NONE(), o("a1", "派對帽", 40, "#e0457b", "_party"), o("a2", "貝雷帽", 50, "#8f2f41", "_beret"), o("a3", "草帽", 50, "#e3c27a", "_straw"), o("a4", "皇冠", 60, "#e8b931", "_crown"), o("a5", "蝴蝶結", 30, "#f2708a", "_bow"), o("a6", "小花", 25, "#ffffff", "_flower"), o("a7", "眼鏡", 35, "#44403c", "_glass")];
const SKIN = one("skin", "膚色", [o("s0", "淺", 0, "#fbe3d0"), o("s1", "自然", 0, "#f6d3b5"), o("s2", "小麥", 0, "#dba878"), o("s3", "深", 0, "#9a6640")]);
const HAIR = one("hair", "髮型", [o("h0", "短髮", 0, "#78716c", "_short"), o("h1", "鮑伯頭", 0, "#78716c", "_bob"), o("h2", "長髮", 0, "#78716c", "_long"), o("h3", "側馬尾", 0, "#78716c", "_tail"), o("h4", "雙丸子", 0, "#78716c", "_bun"), o("h5", "捲髮", 0, "#78716c", "_curly"), o("h6", "刺蝟頭", 0, "#78716c", "_spiky"), o("h7", "光頭", 0, "#e7e5e4", "_bald")]);
const HCOL = one("hcol", "髮色", [o("c0", "黑", 0, "#2f2a28"), o("c1", "深棕", 0, "#4a3426"), o("c2", "栗色", 0, "#8a5a34"), o("c3", "金", 0, "#e0b35a"), o("c4", "灰白", 0, "#c9c6c1"), o("c5", "粉紅", 10, "#ee9ab0"), o("c6", "藍", 10, "#6b9bd1")]);
const MOUTH = one("mouth", "表情", [o("m0", "微笑", 0, "#7c2d12", "_smile"), o("m1", "開心", 0, "#a63a3a", "_open"), o("m2", "貓嘴", 0, "#7c2d12", "_cat"), o("m3", "淡定", 0, "#7c2d12", "_calm")]);

// ───────── 線色 ─────────
const YARN = [["米白", "#f7efe0"], ["淺灰", "#c9c9c6"], ["炭灰", "#57585a"], ["黑", "#2a2827"], ["酒紅", "#8f2f41"], ["紅", "#d0423b"], ["橘", "#ea8a3d"], ["芥末黃", "#d9a92f"], ["鵝黃", "#f6dc7a"], ["草綠", "#8fb85a"], ["墨綠", "#35594a"], ["湖水綠", "#6fbfb3"], ["天藍", "#8cc3e6"], ["藍", "#3f74b5"], ["深藍", "#2a3f6b"], ["淺紫", "#c2addf"], ["紫", "#7d55a5"], ["粉紅", "#f3b0bf"], ["桃紅", "#dd5a86"], ["駝色", "#c49a6c"], ["咖啡", "#7a4f33"]].map(([name, hex], i) => ({ id: `y${i}`, name, hex, active: true }));
const weave = (x: object) => ({ palette: YARN, patterns: ["chevron", "stripe", "diag", "diamond", "wave", "check", "plaid", "block"], maxColors: 8, free: 3, colorPrice: 15, ...x });
const ws = (id: string, short: string, name: string, price: number, yarn: number) => ({ id, short, name, price, yarn });

// ───────── 小屋 ─────────
const FURN = [
  pt("fb", "家具", "bed", "床", 78, 90, "#a9c8e8"), pt("fs", "家具", "sofa", "沙發", 66, 80, "#e59a86"), pt("ft", "家具", "table", "圓桌", 38, 45, "#d9b98c"), pt("fc", "家具", "chair", "單椅", 34, 40, "#8fb89a"), pt("fk", "家具", "desk", "書桌", 58, 75, "#c99763"), pt("fh", "家具", "shelf", "書櫃", 62, 70, "#b98654"),
  pt("fl", "擺飾", "lamp", "立燈", 58, 45, "#f7e3a1"), pt("fp", "擺飾", "plant", "盆栽", 38, 30, "#59a96a"), pt("fr", "擺飾", "rug", "地毯", 92, 40, "#f2b8c0", { flat: true }), pt("fcat", "夥伴", "catsit", "貓咪", 26, 45, "#f0b46a"), pt("fdog", "夥伴", "dogsit", "狗狗", 28, 45, "#d9b48a"), pt("fbr", "夥伴", "bear", "小熊玩偶", 20, 25, "#c98f5b"),
  pt("fw", "牆面", "window", "窗戶", 56, 50, "#f8efdf", { wall: true }), pt("ff", "牆面", "frame", "掛畫", 36, 25, "#8fb89a", { wall: true }), pt("fo", "牆面", "clock", "時鐘", 22, 25, "#e59a86", { wall: true }),
];
const MOSS = [
  pt("jm", "植物", "moss", "苔蘚", 34, 25, "#6ea24a"), pt("jm2", "植物", "moss", "深色苔蘚", 26, 25, "#3f7a45"), pt("jp", "植物", "pine", "小松樹", 40, 35, "#3f7a52"), pt("jc", "植物", "cactus", "仙人掌", 28, 35, "#6aa870"), pt("jf", "植物", "plant", "蕨類盆栽", 26, 30, "#7fb069"),
  pt("js", "造景", "stone", "石頭", 26, 15, "#a8a29e"), pt("jr", "造景", "mushroom", "蘑菇", 20, 20, "#d6493f"), pt("jh", "造景", "house", "小木屋", 34, 60, "#f0d3a0"), pt("jd", "動物", "deer", "小鹿", 28, 55, "#c98f5b"), pt("jcat", "動物", "catsit", "貓咪", 18, 45, "#57534e"), pt("jdog", "動物", "dogsit", "狗狗", 20, 45, "#e3c39a"),
];
const BRICK = ["#e5484d", "#f7c948", "#4a90d9", "#59a96a", "#f38ba8", "#fdfdfb"].map((c, i) => pt(`k${i}`, "積木", "brick", `${["紅", "黃", "藍", "綠", "粉", "白"][i]}色積木`, 20, 8, c));

export const MORE_PRODUCTS = [
  { id: "name-stamp", kind: "stamp", mode: "stamp", name: "姓名印章", price: 280, summary: "方形印面，可直排並加上「印」字", desc: "適合書畫落款、手作品牌與日常用印。以雷射雕刻製作，附印泥盒。如需作為銀行或法律用印鑑，請另洽專業刻印店。",
    cfg: stamp({ shape: "square", dir: "v", maxText: 6, subPh: "通常留空", sizes: [size(15, 15, 0), size(20, 20, 60), size(25, 25, 120)] }), sample: { mode: "stamp", text: "林小日", sub: "", font: "serif", frame: "single", icon: "none", dir: "v", inv: true, seal: true, ink: "red", size: "20x20", handle: "walnut" } },
  { id: "book-stamp", kind: "stamp", mode: "stamp", name: "藏書章", price: 360, summary: "長形印面，可加圖案與小字", desc: "蓋在書頁上標示藏書，可加入姓名、年份與小圖案。",
    cfg: stamp({ shape: "rect", ph: "例如：小日的書", subPh: "例如：EX LIBRIS", sizes: [size(30, 40, 0), size(40, 40, 60), size(50, 30, 60)] }), sample: { mode: "stamp", text: "小日藏書", sub: "EX LIBRIS", font: "hand", frame: "double", icon: "book", dir: "h", inv: false, seal: false, ink: "blue", size: "40x40", handle: "wood" } },
  { id: "paw-stamp", kind: "stamp", mode: "stamp", name: "寵物腳印章", price: 320, summary: "圓形印面，腳印配上寵物名字", desc: "蓋在卡片、信封或寵物手冊上，可放入寵物名字與生日。",
    cfg: stamp({ shape: "round", maxText: 8, ph: "例如：旺財", subPh: "例如：2024.05.20", frames: ["single", "double", "dash", "none"], sizes: [size(25, 25, 0), size(30, 30, 50), size(40, 40, 100)] }), sample: { mode: "stamp", text: "COCO", sub: "2024.5.20", font: "round", frame: "dash", icon: "paw", dir: "h", inv: false, seal: false, ink: "brown", size: "30x30", handle: "mint" } },

  { id: "door-sign", kind: "letters", mode: "place", name: "立體字門牌", price: 320, summary: "木板配上立體字與小物，掛在門口", desc: "木板約 24 × 12 公分，立體字高約 3.4 公分。輸入文字後自動排好，再加上小物裝飾。",
    cfg: { base: "plank", w: 252, h: 154, area: { x: 14, y: 36, w: 224, h: 98 }, max: 24, colorLabel: "木板", partLabel: "小物", text: { mm: 34, price: 25, colors: TXT }, parts: DECO, colors: [o("oak", "橡木", 0, "#dcb98a"), o("walnut", "胡桃木", 60, "#7a5136"), o("white", "刷白", 30, "#f2ece0"), o("green", "森林綠", 30, "#4f7560")] },
    sample: { mode: "place", color: "oak", items: [...word("林家小屋", "#fffdf7", 125, 78, 36), at("dhs", 33, 78), at("drb", 216, 74), at("dl", 70, 116, { rot: 60 }), at("dd", 100, 116), at("dr", 126, 116), at("dd", 152, 116), at("dl", 182, 116, { rot: -60 })] } },
  { id: "pet-sign", kind: "letters", mode: "place", name: "寵物床頭名牌", price: 220, summary: "掛在狗窩、貓籠上的名字牌", desc: "壓克力名牌約 15 × 11 公分，附掛環。請掛在寵物咬不到的位置，立體小物有吞食風險。",
    cfg: { base: "tagboard", w: 156, h: 122, area: { x: 13, y: 24, w: 130, h: 86 }, max: 14, partLabel: "小物", text: { mm: 32, price: 20, colors: TXT }, parts: DECO, colors: [o("cream", "奶油白", 0, "#fbf3e2"), o("sky", "天空藍", 0, "#b9dbf1"), o("rose", "玫瑰粉", 0, "#f6c9d0"), o("navy", "深藍", 0, "#2f4368")] },
    sample: { mode: "place", color: "sky", items: [...word("旺財", "#d6493f", 78, 60, 38), at("dp", 30, 94, { rot: -15 }), at("db", 78, 96), at("dp", 126, 94, { rot: 15 }), at("dh", 28, 46), at("ds", 128, 46)] } },

  { id: "pet-doll", kind: "avatar", mode: "combo", name: "寵物公仔", price: 680, summary: "照著自家毛孩挑品種、毛色與衣服", desc: "約 8 公分高的樹脂公仔。依您的選擇手工上色，成品可能與示意圖略有差異。",
    cfg: { art: "pet", preview: true, textMax: 8, textLabel: "底座名字", steps: [one("kind", "種類", [o("dog", "狗狗", 0, "#d9b48a", "_dog"), o("cat", "貓咪", 0, "#c9c6c1", "_cat")]), one("ear", "耳朵", [o("up", "立耳", 0, "#d9b48a", "_up"), o("fold", "垂耳", 0, "#a16207", "_fold"), o("round", "圓耳", 0, "#d9b48a", "_round")]),
      one("fur", "毛色", [o("f0", "奶油", 0, "#f3dfbf"), o("f1", "焦糖", 0, "#dca265"), o("f2", "咖啡", 0, "#8a5f42"), o("f3", "灰", 0, "#a9adb2"), o("f4", "黑", 0, "#4a4644"), o("f5", "白", 0, "#fbfaf6"), o("f6", "橘", 0, "#ef9f52")]), one("mark", "花紋", [NONE("素色"), o("k1", "白肚", 0, "#fffaf0", "_belly", { hex2: "#fffaf0" }), o("k2", "眼圈斑", 20, "#7a5136", "_patch", { hex2: "#7a5136" }), o("k3", "白臉", 20, "#fffaf0", "_mask", { hex2: "#fffaf0" }), o("k4", "虎斑", 20, "#8a6a4f", "_stripe")]), EYES,
      one("collar", "項圈", [NONE(), o("l1", "紅", 20, "#d6493f"), o("l2", "藍", 20, "#3f74b5"), o("l3", "綠", 20, "#4f8a63")]), one("wear", "衣服", [NONE(), o("w1", "條紋衫", 60, "#3f74b5", "_stripe"), o("w2", "雨衣", 80, "#f2c53d", "_rain"), o("w3", "愛心衫", 60, "#f2708a", "_heart"), o("w4", "圍巾", 50, "#c0413b", "_scarf")]), one("acc", "配件", HATS)] },
    sample: { mode: "combo", pick: { kind: ["dog"], ear: ["fold"], fur: ["f1"], mark: ["k3"], eye: ["e0"], collar: ["l1"], wear: ["w1"], acc: ["a3"] }, text: "Coco" } },
  { id: "mini-doll", kind: "avatar", mode: "combo", name: "Q 版娃娃", price: 780, summary: "髮型、表情、服裝到鞋子都能換", desc: "約 12 公分高的布偶娃娃，衣服可脫換。適合送禮或製作成家人的樣子。",
    cfg: { art: "doll", preview: true, textMax: 8, textLabel: "名牌文字", steps: [SKIN, HAIR, HCOL, EYES, MOUTH, one("wear", "服裝", [o("w0", "連帽上衣", 0, "#6b9bd1", "_hood"), o("w1", "洋裝", 40, "#ee9ab0", "_dress"), o("w2", "吊帶褲", 40, "#4a78a8", "_over"), o("w3", "和風浴衣", 90, "#3f4f80", "_kimono"), o("w4", "綠色連帽上衣", 0, "#5b9a68", "_hood"), o("w5", "黃色洋裝", 40, "#f2c53d", "_dress")]), one("shoe", "鞋子", [o("s0", "黑", 0, "#3f3b39"), o("s1", "紅", 0, "#c0413b"), o("s2", "白", 0, "#f4f1ea"), o("s3", "棕", 0, "#8a5a34")]), one("acc", "配件", HATS)] },
    sample: { mode: "combo", pick: { skin: ["s1"], hair: ["h1"], hcol: ["c2"], eye: ["e0"], mouth: ["m1"], wear: ["w1"], shoe: ["s1"], acc: ["a5"] }, text: "小日" } },
  { id: "face-charm", kind: "avatar", mode: "combo", name: "人像吊飾", price: 260, summary: "做成自己或家人的 Q 版頭像吊飾", desc: "直徑約 5 公分的壓克力吊飾，雙面印製，附鑰匙圈。",
    cfg: { art: "face", preview: true, textMax: 8, textLabel: "名字", steps: [SKIN, HAIR, HCOL, EYES, MOUTH, one("beard", "鬍子", [NONE("沒有"), o("b1", "八字鬍", 0, "#57534e", "_must"), o("b2", "落腮鬍", 0, "#57534e", "_full")]), one("wear", "衣服顏色", [o("w0", "藍", 0, "#4a78a8"), o("w1", "紅", 0, "#c0413b"), o("w2", "綠", 0, "#5b9a68"), o("w3", "黃", 0, "#f2c53d"), o("w4", "黑", 0, "#3f3b39")]), one("bg", "背景", [o("g0", "天藍", 0, "#bfe0f5"), o("g1", "粉紅", 0, "#f9d5dc"), o("g2", "鵝黃", 0, "#fbeab8"), o("g3", "薄荷", 0, "#cdeadd")]), one("acc", "配件", HATS)] },
    sample: { mode: "combo", pick: { skin: ["s1"], hair: ["h0"], hcol: ["c1"], eye: ["e2"], mouth: ["m1"], beard: ["none"], wear: ["w2"], bg: ["g2"], acc: ["a7"] }, text: "爸爸" } },

  { id: "friend-band", kind: "weave", mode: "weave", name: "幸運繩手環", price: 120, summary: "人字、菱形、斜紋，線色自由排列", desc: "以棉線手工編織，兩端綁繩可調整鬆緊。",
    cfg: weave({ art: "bracelet", cols: 36, rows: 9, unit: "公尺", patterns: ["chevron", "diag", "diamond", "stripe", "wave", "block"], start: [5, 0, 13], sizes: [ws("s", "細", "細版（約 1 公分）", 0, 6), ws("l", "寬", "寬版（約 1.8 公分）", 60, 10)] }), sample: { mode: "weave", pattern: "chevron", colors: [18, 17, 0, 11, 14], scale: 2, size: "s" } },
  { id: "scarf", kind: "weave", mode: "weave", name: "針織圍巾", price: 880, summary: "選線色與圖樣，織出專屬圍巾", desc: "羊毛混紡線，兩端附流蘇。示意圖為圍巾其中一段。",
    cfg: weave({ art: "scarf", cols: 34, rows: 20, unit: "公克", free: 3, colorPrice: 40, start: [0, 4, 10], sizes: [ws("s", "短", "短版 18 × 120 公分", 0, 150), ws("l", "長", "長版 22 × 180 公分", 250, 260)] }), sample: { mode: "weave", pattern: "diamond", colors: [10, 0, 7, 4], scale: 2, size: "l" } },
  { id: "rug", kind: "weave", mode: "weave", name: "編織地墊", price: 980, summary: "格紋、棋盤、色塊，也能當寵物睡墊", desc: "棉線編織，背面防滑處理，可機洗。",
    cfg: weave({ art: "mat", cols: 36, rows: 24, unit: "公克", free: 3, colorPrice: 40, start: [0, 19, 20], scale: 3, sizes: [ws("s", "小", "45 × 60 公分", 0, 700), ws("m", "中", "60 × 90 公分", 420, 1300), ws("l", "大", "90 × 135 公分", 1200, 2900)] }), sample: { mode: "weave", pattern: "plaid", colors: [0, 19, 10, 0, 4], scale: 3, size: "m" } },

  { id: "mini-room", kind: "room", mode: "place", name: "微縮小屋", price: 690, summary: "挑牆色、地板與家具，佈置迷你房間", desc: "約 24 × 18 公分的展示盒，家具固定後寄出，附透明防塵罩。",
    cfg: { base: "room", w: 240, h: 180, horizon: 100, area: { x: 8, y: 8, w: 224, h: 164 }, max: 16, colorLabel: "牆面", partLabel: "家具", parts: FURN, colors: [o("cream", "奶油", 0, "#f7ecd6"), o("sage", "鼠尾草綠", 0, "#c9d8c5"), o("sky", "霧藍", 0, "#c6d8e6"), o("rose", "乾燥玫瑰", 0, "#eccdc8")], floors: [o("oak", "橡木地板", 0, "#dcbb8c"), o("dark", "深色木地板", 30, "#8a6244"), o("grey", "灰磚", 30, "#c4c4c0")] },
    sample: { mode: "place", color: "sage", floor: "oak", items: [at("fw", 60, 42), at("ff", 126, 40), at("fo", 166, 32), at("fr", 120, 146), at("fh", 204, 84), at("fs", 62, 104), at("ft", 122, 134), at("fl", 20, 92), at("fc", 166, 118, { flip: true }), at("fcat", 86, 146), at("fdog", 186, 150), at("fp", 218, 140)] } },
  { id: "moss-jar", kind: "room", mode: "place", name: "微景觀玻璃瓶", price: 420, summary: "苔蘚、石頭、小動物，組一座小森林", desc: "密封玻璃瓶，約 12 × 17 公分，附照顧說明。植物為活體，寄送時會固定並加強包裝。",
    cfg: { base: "jar", w: 160, h: 186, horizon: 118, area: { x: 16, y: 34, w: 128, h: 138 }, max: 14, colorLabel: "瓶身", partLabel: "造景", parts: MOSS, colors: [o("clear", "透明", 0, "#eef6fa"), o("blue", "淡藍", 20, "#d5e8f3"), o("green", "淡綠", 20, "#dcebdd")], floors: [o("sand", "白砂", 0, "#ead9b8"), o("soil", "泥土", 0, "#8a6a4f"), o("grey", "灰石", 0, "#b8b5ae")] },
    sample: { mode: "place", color: "clear", floor: "sand", items: [at("jp", 42, 100), at("jh", 100, 104), at("jm", 38, 128), at("jm2", 124, 126), at("jd", 76, 132), at("jr", 104, 144), at("js", 54, 152), at("jr", 124, 148)] } },
  { id: "brick-frame", kind: "room", mode: "place", name: "積木相框", price: 450, summary: "在相框四周拼上積木與花朵", desc: "底板約 20 × 20 公分，中間可放 4 × 6 吋以下的照片。照片請收到後自行放入。",
    cfg: { base: "photoboard", w: 200, h: 200, area: { x: 6, y: 6, w: 188, h: 188 }, zones: [{ x: 50, y: 60, w: 100, h: 80, name: "照片" }], max: 30, colorLabel: "底板", parts: [...BRICK, pt("kf1", "花草", "bflower", "紅花", 34, 25, "#e5484d"), pt("kf2", "花草", "bflower", "粉花", 34, 25, "#f5a3c0"), pt("kf3", "花草", "bflower", "白花", 34, 25, "#fdfdfb"), pt("kp", "花草", "pine", "小樹", 34, 25, "#3f9a4f"), pt("kh", "造型", "heart", "愛心", 26, 20, "#e5484d"), pt("ks", "造型", "star", "星星", 26, 20, "#facc15"), pt("kc", "造型", "catsit", "貓咪", 32, 40, "#f0b46a"), pt("kd", "造型", "dogsit", "狗狗", 32, 40, "#c98f5b")], colors: [o("white", "白", 0, "#f4f4f1"), o("blue", "天藍", 0, "#a9d2ec"), o("pink", "粉紅", 0, "#f6c3cf"), o("green", "草綠", 0, "#a8cf8e")] },
    sample: { mode: "place", color: "blue", items: [at("kf1", 28, 40), at("kf2", 60, 34), at("kh", 100, 34), at("kf3", 140, 34), at("kf1", 172, 40), at("kd", 28, 164), at("kp", 62, 164), at("k1", 92, 170), at("k0", 112, 170), at("k2", 102, 154), at("kp", 140, 164), at("kc", 172, 164), at("ks", 26, 100), at("ks", 174, 100)] } },
];

// ───────── 手帳卡片：沿用圖片編輯器，一頁一個視角 ─────────
const F = "font-family=\"'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif\"";
const page = (w: number, h: number, body = "", bg = "#efe8dc") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${bg}"/><rect x="8" y="8" width="${w - 16}" height="${h - 16}" fill="#fff" stroke="#d6cdbd"/>${body}</svg>`;
const YEAR = 2027;
/** 桌曆月份頁：左半放照片，右半是日曆（印好的，不能蓋住） */
function month(m: number): string {
  const first = new Date(Date.UTC(YEAR, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(YEAR, m, 0)).getUTCDate(), x0 = 128, cw = 13.2;
  let b = `<text x="${x0 + cw * 3.5}" y="32" font-size="15" font-weight="700" text-anchor="middle" fill="#b45309" ${F}>${m} 月</text><text x="${x0 + cw * 6.7}" y="32" font-size="6" text-anchor="end" fill="#78716c" ${F}>${YEAR}</text>`;
  Array.from("日一二三四五六").forEach((d, i) => (b += `<text x="${x0 + cw * (i + 0.5)}" y="47" font-size="5.500" text-anchor="middle" fill="${i % 6 ? "#57534e" : "#c0322b"}" ${F}>${d}</text>`));
  for (let d = 1; d <= days; d++) { const k = first + d - 1; b += `<text x="${x0 + cw * ((k % 7) + 0.5)}" y="${62 + Math.floor(k / 7) * 15}" font-size="7.500" text-anchor="middle" fill="${k % 7 % 6 ? "#292524" : "#c0322b"}" ${F}>${d}</text>`; }
  return page(230, 160, b);
}
const full = (id: string, name: string, w: number, h: number) => ({ id, name, w, h, area: { x: 8, y: 8, w: w - 16, h: h - 16 }, svg: page(w, h) });
export const PAGE_PRODUCTS: (SampleProduct & { kind: string; cover: string })[] = [
  { slug: "greeting-card", kind: "cards", name: "對折卡片", summary: "封面、內頁、封底四面都能設計", description: "約 10 × 14 公分，300 磅美術紙，附信封。適合邀請卡、生日卡與感謝卡。", how: "以「上一頁、下一頁」切換頁面，每頁可放照片、文字、手繪或套用版型。", price: 80, variants: [{ name: "5 張一組", delta: 0 }, { name: "20 張一組", delta: 180 }],
    views: [full("cover", "封面", 116, 156), full("in1", "內頁左", 116, 156), full("in2", "內頁右", 116, 156), full("back", "封底", 116, 156)],
    cover: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 390" width="400" height="390"><rect width="400" height="390" fill="#f4efe6"/><path d="M196 60 330 84V340L196 330Z" fill="#fff" stroke="#d6cdbd" stroke-width="2"/><path d="M70 52 196 60V330L70 338Z" fill="#f9d5dc" stroke="#e3a9b4" stroke-width="2"/><g transform="translate(133 170) scale(34)"><path d="M0 .9C-1.300 .1-1-.9-.45-.9-.15-.9 0-.65 0-.5 0-.65 .15-.9 .45-.9 1-.9 1.300 .1 0 .9Z" fill="#d6493f"/></g><text x="133" y="262" font-size="24" font-weight="700" text-anchor="middle" fill="#7c2d3b" ${F}>謝謝您</text><path d="M222 130 304 142M222 160 304 170M222 190 304 198M222 220 280 226" stroke="#d6cdbd" stroke-width="5" stroke-linecap="round"/></svg>` },
  { slug: "desk-calendar", kind: "cards", name: `${YEAR} 桌曆`, summary: "封面加十二個月，每月放一張照片", description: `約 21 × 14 公分直立桌曆，封面加 ${YEAR} 年 1 至 12 月。日期已排好，左側放照片或插畫。國定假日未標示。`, how: "每個月一頁，於左側放入照片；日期區為固定印刷。", price: 390, variants: [], views: [full("cover", "封面", 230, 160), ...Array.from({ length: 12 }, (_, i) => ({ id: `m${i + 1}`, name: `${i + 1} 月`, w: 230, h: 160, area: { x: 14, y: 14, w: 106, h: 132 }, svg: month(i + 1) }))],
    cover: month(5).replace(/<\/svg>$/, `<rect x="14" y="14" width="106" height="132" fill="#bfe0f5"/><circle cx="94" cy="40" r="12" fill="#fbbf24"/><path d="M14 146V104L44 68 70 100 88 82 120 118V146Z" fill="#5b9a68"/><path d="M14 146V126Q60 108 120 132V146Z" fill="#8fb85a"/></svg>`) },
  { slug: "photo-book", kind: "cards", name: "相片書", summary: "封面加十頁，每頁套用照片版型", description: "約 15 × 15 公分軟精裝，封面、封底與十頁內頁。可套用單張、四格、拍立得等版型。", how: "每頁可套用不同版型並放入照片；至少完成封面與兩頁內頁。", price: 590, variants: [], views: [full("cover", "封面", 166, 166), ...Array.from({ length: 10 }, (_, i) => full(`p${i + 1}`, `第 ${i + 1} 頁`, 166, 166)), full("back", "封底", 166, 166)],
    cover: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 390" width="400" height="390"><rect width="400" height="390" fill="#f4efe6"/><path d="M200 96Q120 66 40 92V318Q120 292 200 322 280 292 360 318V92Q280 66 200 96Z" fill="#fff" stroke="#d6cdbd" stroke-width="3"/><path d="M200 96V322" stroke="#d6cdbd" stroke-width="3"/><rect x="62" y="116" width="116" height="78" fill="#bfe0f5"/><path d="M62 194 98 146 122 172 144 154 178 194Z" fill="#5b9a68"/><rect x="62" y="206" width="54" height="66" fill="#f9d5dc"/><rect x="124" y="206" width="54" height="66" fill="#fbeab8"/><rect x="224" y="118" width="112" height="112" fill="#f3dfbf"/><circle cx="280" cy="166" r="28" fill="#dca265"/><path d="M236 230Q280 178 324 230Z" fill="#c0413b"/><path d="M236 252H324M250 268H310" stroke="#d6cdbd" stroke-width="5" stroke-linecap="round"/></svg>` },
];
