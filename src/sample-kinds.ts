/**
 * 六種做法、商品分類、各做法的範例商品與材料（12-24 使用者定：圖片編輯、串珠、配件擺放、選色選材質、格子圖案、材料組合）。
 * 尺寸與價格都是示意值，上架前照廠商規格改。畫法與算價在 public/kinds.js。
 */
export const KINDS = [
  { id: "print", name: "圖片編輯", icon: "image", desc: "放上照片、文字與貼圖，印製於商品" },
  { id: "beads", name: "串珠", icon: "beads", desc: "逐顆挑選珠子，排出自己的順序" },
  { id: "place", name: "配件擺放", icon: "place", desc: "挑選立體配件，自由擺在商品上" },
  { id: "recolor", name: "選色選材質", icon: "recolor", desc: "每個部位分別挑選顏色與材質" },
  { id: "grid", name: "格子圖案", icon: "grid", desc: "一格一格上色，或將照片轉成圖案" },
  { id: "combo", name: "材料組合", icon: "combo", desc: "依步驟挑選容器、香味與材料" },
];

/** 原有零件（p0～p36）補上形狀；新增零件帶自己的代號。for＝只給哪些串法用；hang＝吊飾垂下的大小 */
export const EXTRA_PARTS = [
  ["b-pearl6", "bead", "珍珠 6mm", 6, 14, "#f8f1e7"], ["b-pearl8", "bead", "珍珠 8mm", 8, 18, "#f8f1e7"],
  ["b-jade", "bead", "青玉 8mm", 8, 20, "#8fbf9f"], ["b-amber", "bead", "琥珀色 8mm", 8, 16, "#d98a2b"],
  ["b-wood", "bead", "木珠 10mm", 10, 8, "#b98654"], ["b-sky", "bead", "切面藍 6mm", 6, 12, "#7cc4ea", "facet"],
  ["b-mint", "bead", "切面薄荷 6mm", 6, 12, "#a7e3cf", "facet"], ["b-red12", "bead", "壓克力紅 12mm", 12, 10, "#e5484d"],
  ["b-yel12", "bead", "壓克力黃 12mm", 12, 10, "#f7c948"], ["b-blu12", "bead", "壓克力藍 12mm", 12, 10, "#4a90d9"],
  ["b-whi12", "bead", "壓克力白 12mm", 12, 10, "#fafaf9"], ["b-heart", "bead", "愛心珠 10mm", 10, 15, "#f2708a", "heart"],
  ["b-star", "bead", "星星珠 10mm", 10, 15, "#facc15", "star"], ["b-flower", "bead", "花朵珠 10mm", 10, 15, "#f5a3c0", "flower"],
  ["b-daisy", "bead", "雛菊珠 10mm", 10, 15, "#fffdf7", "daisy"], ["b-paw", "bead", "腳印珠 12mm", 12, 16, "#c08457", "paw"],
  ["s-silver", "spacer", "銀色隔珠 3mm", 3, 4, "#c7ccd1"], ["s-rose", "spacer", "玫瑰金隔珠 3mm", 3, 5, "#d9a08b"],
  ["h-bone", "charm", "骨頭名牌", 4, 45, "#d9dde2", "bone", 28], ["h-heart", "charm", "愛心吊飾", 4, 35, "#e5484d", "heart", 20],
  ["h-bell", "charm", "鈴鐺", 4, 25, "#e8b931", "bell", 18], ["h-star", "charm", "星星吊飾", 4, 35, "#e8b931", "star", 20],
  ["h-moon", "charm", "月亮吊飾", 4, 35, "#d9dde2", "moon", 20], ["h-cat", "charm", "貓咪吊飾", 4, 40, "#f6c48a", "cat", 22],
  ["h-tassel", "charm", "流蘇", 4, 30, "#b45309", "tassel", 30], ["h-drop", "charm", "水滴吊飾", 4, 38, "#7cc4ea", "drop", 18],
].map(([id, kind, name, lengthMm, price, color, shape, hang]) => ({ id, kind, name, lengthMm, price, color, glyph: null, printable: false, stock: null, active: true, ...(shape ? { shape } : {}), ...(hang ? { hang } : {}) }));
export const FITTINGS = [
  ["c-steel", "cord", "包膠鋼絲線（耐拉）", 0, 30, "#94a3b8", ["collar", "drop"]], ["c-wax2", "cord", "編織棉繩", 0, 25, "#8b5e3c", ["collar", "necklace", "drop"]],
  ["k-plug", "clasp", "安全插扣", 30, 40, "#292524", ["collar"]], ["k-dring", "clasp", "金屬針扣", 25, 60, "#c0c0c0", ["collar"]],
  ["k-phone", "clasp", "手機掛片", 0, 30, "#c0c0c0", ["drop"]], ["k-key", "clasp", "鑰匙圈", 0, 25, "#d4a017", ["drop"]],
  ["k-hook", "clasp", "耳鉤", 0, 30, "#d4a017", ["earrings"]], ["k-clip", "clasp", "耳夾（免耳洞）", 0, 45, "#c0c0c0", ["earrings"]],
].map(([id, kind, name, lengthMm, price, color, f]) => ({ id, kind, name, lengthMm, price, color, for: f, glyph: null, printable: false, stock: null, active: true }));

export const rep = (pattern: string[], n: number) => Array.from({ length: n }, (_, i) => ({ beadId: pattern[i % pattern.length]! }));
export const mid = (side: string[], center: string[]) => [...side, ...center, ...[...side].reverse()].map((beadId) => ({ beadId }));
export const bead = (o: Record<string, unknown>) => ({ easeMinMm: 5, easeMaxMm: 25, maxSlots: 60, ...o });

const CHARMS = [
  ["bear", "小熊", 22, 25, "#c98f5b"], ["cat", "貓咪", 22, 25, "#f6c48a"], ["bow", "蝴蝶結", 24, 22, "#f38ba8"], ["berry", "草莓", 18, 18, "#e5484d"], ["cherry", "櫻桃", 18, 18, "#d6293e"], ["donut", "甜甜圈", 20, 22, "#f5a3c0"],
  ["heart", "愛心", 16, 12, "#f2708a"], ["star", "星星", 16, 12, "#facc15"], ["flower", "花朵", 16, 14, "#b79ced"], ["daisy", "雛菊", 16, 14, "#ffffff"], ["cloud", "雲朵", 20, 15, "#dbeafe"], ["rainbow", "彩虹", 24, 25, "#ffffff"],
  ["moon", "月亮", 16, 14, "#fde68a"], ["paw", "腳印", 16, 14, "#a16207"], ["smile", "笑臉", 16, 14, "#facc15"], ["round", "珍珠", 8, 5, "#f8f1e7"], ["facet", "寶石", 12, 10, "#7cc4ea"], ["leaf", "葉子", 16, 10, "#65a30d"],
].map(([shape, name, mm, price, color], i) => ({ id: `ch${i}`, category: i < 6 ? "造型" : i < 15 ? "圖案" : "點綴", shape, name, mm, price, color, active: true }));
const LETTERS = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ").map((g, i) => ({ id: `lt${i}`, category: "字母", shape: "letter", glyph: g, name: `字母 ${g}`, mm: 14, price: 10, color: ["#f2708a", "#4a90d9", "#f7c948", "#59a96a"][i % 4], active: true }));
export const parts = [...CHARMS, ...LETTERS];
export const it = (part: string, x: number, y: number, rot = 0) => ({ id: `${part}-${x}-${y}`, part, x, y, rot });

export const MATS = [
  ["cream", "米白帆布", "#efe6d5", "canvas", 0], ["black", "黑色帆布", "#33302e", "canvas", 0], ["navy", "深藍帆布", "#2f4368", "canvas", 0], ["olive", "橄欖帆布", "#7d8155", "canvas", 0], ["pink", "粉紅素布", "#f3b6c0", "", 0], ["sky", "天藍素布", "#a9d2ec", "", 0], ["yellow", "鵝黃素布", "#f5d76e", "", 0], ["white", "白色", "#fbfaf7", "", 0],
  ["brown", "棕色皮革", "#8a5a36", "leather", 40], ["tan", "焦糖皮革", "#c4874e", "leather", 40], ["wine", "酒紅皮革", "#7c2f3b", "leather", 40], ["green", "墨綠皮革", "#35594a", "leather", 40],
  ["check", "紅格紋", "#c0413b", "check", 20, "#f8e9dc"], ["bcheck", "藍格紋", "#3f6ea5", "check", 20, "#eaf1f8"], ["stripe", "藍白條紋", "#f8fafc", "stripe", 20, "#5b8db8"], ["dot", "黑白圓點", "#33302e", "dot", 20, "#faf7f0"], ["floral", "粉底碎花", "#fae3e3", "floral", 30, "#dd6b7f"], ["gfloral", "綠底碎花", "#d5e5d0", "floral", 30, "#f4a261"],
  ["gold", "金色五金", "#d4a52a", "", 20], ["silver", "銀色五金", "#c7ccd1", "", 0],
].map(([id, name, hex, tex, price, hex2]) => ({ id, name, hex, tex, price, active: true, group: /五金/.test(String(name)) ? "五金" : /皮革/.test(String(name)) ? "皮革" : ["check", "stripe", "dot", "floral"].includes(String(tex)) ? "花布" : "素色", ...(hex2 ? { hex2 } : {}) }));
export const area = (id: string, name: string, def: string, groups = ["素色", "皮革", "花布"]) => ({ id, name, def, groups });

export const PALETTE = [
  ["白", "#ffffff"], ["奶油", "#f7e8c8"], ["淺灰", "#c4c7ca"], ["深灰", "#6b7075"], ["黑", "#23211f"], ["膚色", "#f3c9a5"], ["粉紅", "#f5a3b7"], ["桃紅", "#e0457b"], ["紅", "#d5322d"], ["橘", "#ef8431"], ["黃", "#f7cf46"], ["淺綠", "#a5cf6a"],
  ["綠", "#3f9a4f"], ["墨綠", "#1f5a41"], ["薄荷", "#8fd6c1"], ["天藍", "#8ecbf0"], ["藍", "#2f74c0"], ["深藍", "#233b75"], ["淺紫", "#c7aee6"], ["紫", "#7b4ba8"], ["淺棕", "#c99763"], ["棕", "#8a5a34"], ["深棕", "#523420"], ["酒紅", "#7e2536"],
].map(([name, hex], i) => ({ id: `g${i}`, name, hex, active: true }));
/** 用字元畫的小圖：. 空白，其他對到色號 */
export const pix = (n: number, rows: string[], key: Record<string, number>) => {
  const w = rows[0]!.length, ox = Math.floor((n - w) / 2), oy = Math.floor((n - rows.length) / 2), cells = Array<number>(n * n).fill(-1);
  rows.forEach((r, y) => Array.from(r).forEach((ch, x) => { if (ch !== ".") cells[(y + oy) * n + x + ox] = key[ch]!; }));
  return { mode: "grid", size: n, cells };
};
const HEART = ["..aa...aa..", ".abba.abba.", "abwbbabbbba", "abwbbbbbbba", "abbbbbbbbba", ".abbbbbbba.", "..abbbbba..", "...abbba...", "....aba....", ".....a....."];
const CAT = ["a.........a", "aba.....aba", "abpa...apba", "abbbaaabbba", "abbbbbbbbba", "abkbbbbbkba", "abkbbkbbkba", "abpbkbkbpba", ".abbbbbbba.", "..aaaaaaa.."];
const FLOWER = ["....pp....", "...pppp...", ".ppppppp..", "pppyyppppp", "ppyyyyppp.", ".ppyypppp.", "..pppppp..", "....gg....", ".gg.gg.gg.", "..gggggg..", "....gg...."];
export const PATTERNS = [
  { name: "愛心", ...pix(16, HEART, { a: 23, b: 8, w: 0 }) }, { name: "貓咪", ...pix(16, CAT, { a: 22, b: 9, k: 4, p: 6 }) }, { name: "花朵", ...pix(16, FLOWER, { p: 6, y: 10, g: 12 }) },
];
export const sizes = (cell: number, prices: number[]) => [16, 24, 32].map((n, i) => ({ n, name: `${n} × ${n} 格（約 ${Math.round((n * cell) / 10)} 公分）`, price: prices[i]! }));

export const opt = (id: string, name: string, price: number, hex: string, shape = "") => ({ id, name, price, hex, active: true, ...(shape ? { shape } : {}) });

export const KIND_PRODUCTS = [
  // 串珠
  { id: "dog-collar", mode: "beads", name: "狗狗串珠項圈", price: 220, summary: "依頸圍排列珠子，可加上名牌與鈴鐺", desc: "以耐拉的包膠鋼絲線串製，附安全插扣。請以軟尺量測狗狗頸圍，並保留可放入兩指的空間。珠子為小零件，請於有人看顧時配戴，避免啃咬吞食。",
    cfg: bead({ layout: "collar", measure: "頸圍", tip: "量測頸部一圈，並保留可放入兩指的空間。", wristMinMm: 200, wristMaxMm: 500, defaultMm: 300, easeMinMm: 10, easeMaxMm: 35, maxSlots: 90 }),
    sample: { mode: "beads", cordId: "c-steel", claspId: "k-plug", wristMm: 300, slots: mid(["b-red12", "b-whi12", "b-red12", "b-whi12", "b-red12", "b-whi12", "b-red12", "b-whi12", "b-red12", "b-paw", "b-yel12"], ["p13", "p25", "h-bone", "p13", "p25"]) } },
  { id: "beads", mode: "beads", name: "串珠手鍊", price: 150, summary: "自選珠子與順序，可拼出姓名，最多繞三圈", desc: "選擇手圍後逐顆排列珠子，可加入字母珠拼出姓名，亦可將照片印製於吊牌。可製作單圈至三圈。",
    cfg: bead({ layout: "ring", measure: "手圍", tip: "以軟尺貼合手腕測量一圈。", wristMinMm: 130, wristMaxMm: 210, defaultMm: 160, easeMinMm: 10, easeMaxMm: 25, maxSlots: 120, maxLoops: 3 }),
    sample: { mode: "beads", cordId: "p0", claspId: "p2", wristMm: 160, loops: 1, slots: mid(["p5", "p4", "p9", "p5", "p4", "p5", "p9", "b-pearl8", "p9", "p6", "p5"], ["b-heart"]) } },
  { id: "necklace", mode: "beads", name: "串珠項鍊", price: 260, summary: "鎖骨鍊至長鍊，中央可垂掛吊飾", desc: "選擇鍊長後排列珠子，可使用「重複鋪滿」快速完成整條，並於中央加上吊飾。",
    cfg: bead({ layout: "necklace", measure: "鍊長", tip: "鎖骨鍊約 40 公分，一般長度約 45 公分。", wristMinMm: 350, wristMaxMm: 600, defaultMm: 400, easeMinMm: -5, easeMaxMm: 15, maxSlots: 160 }),
    sample: { mode: "beads", cordId: "p0", claspId: "p2", wristMm: 400, slots: mid(rep(["b-pearl6", "b-pearl6", "b-pearl6", "b-sky"], 32).map((s) => s.beadId), ["s-silver", "h-moon", "s-silver"]) } },
  { id: "strap", mode: "beads", name: "手機吊繩・鑰匙圈", price: 120, summary: "由上往下排列，末端可掛吊飾", desc: "可選擇手機掛片或鑰匙圈。由上往下排列珠子，末端加上流蘇或吊飾。",
    cfg: bead({ layout: "drop", measure: "長度", tip: "手機吊繩約 12 公分，鑰匙圈約 8 公分。", wristMinMm: 60, wristMaxMm: 180, defaultMm: 100, easeMinMm: -12, easeMaxMm: 8, maxSlots: 40 }),
    sample: { mode: "beads", cordId: "c-wax2", claspId: "k-key", wristMm: 100, slots: ["b-mint", "b-daisy", "p22", "p25", "p32", "p15", "b-daisy", "b-mint", "b-star", "b-pearl8", "b-mint", "h-cat"].map((beadId) => ({ beadId })) } },
  { id: "earrings", mode: "beads", name: "串珠耳環", price: 160, summary: "左右一對，可相同亦可不同", desc: "可選擇耳鉤或免耳洞的耳夾。左右耳可設計成相同或不同樣式。",
    cfg: bead({ layout: "earrings", measure: "垂墜長度", tip: "建議 3 至 5 公分，過長較重。", wristMinMm: 20, wristMaxMm: 70, defaultMm: 40, easeMinMm: -10, easeMaxMm: 6, maxSlots: 14 }),
    sample: { mode: "beads", cordId: "p0", claspId: "k-hook", wristMm: 40, same: true, slotsR: [], slots: ["b-pearl6", "s-rose", "b-flower", "s-rose", "b-pearl8", "h-drop"].map((beadId) => ({ beadId })) } },
  // 配件擺放
  { id: "cream-case", mode: "place", name: "奶油膠手機殼", price: 390, summary: "挑選奶油顏色與立體配件，自由擺放", desc: "以手工擠出奶油膠後，依您擺放的位置黏上配件。鏡頭位置不可放置配件。",
    cfg: { base: "phone", w: 88, h: 164, area: { x: 6, y: 4, w: 76, h: 156 }, zones: [{ x: 11, y: 9, w: 33, h: 35, name: "鏡頭" }], max: 20, parts, colors: [{ id: "milk", name: "牛奶白", hex: "#fbf4e6", price: 0 }, { id: "berry", name: "草莓粉", hex: "#f8c8d2", price: 0 }, { id: "mint", name: "薄荷綠", hex: "#c5e8da", price: 0 }, { id: "sky", name: "天空藍", hex: "#c6def3", price: 0 }, { id: "taro", name: "芋頭紫", hex: "#d9cbee", price: 0 }, { id: "choco", name: "巧克力", hex: "#8a5f45", price: 20 }] },
    sample: { mode: "place", color: "berry", items: [it("ch0", 28, 66), it("ch3", 60, 58, 12), it("ch2", 58, 84, -10), it("ch5", 27, 97), it("ch6", 62, 108, 15), it("ch9", 45, 120), it("ch7", 22, 126, -12), it("ch15", 45, 78), it("ch15", 70, 72), it("ch4", 64, 137), it("ch8", 33, 146), it("ch8", 64, 26)] } },
  { id: "clog", mode: "place", name: "洞洞鞋扣組", price: 290, summary: "將鞋扣扣在洞洞上，拼出專屬組合", desc: "含一雙洞洞鞋與您挑選的鞋扣，左右腳採相同配置。點選鞋扣後會自動扣入空的洞。",
    cfg: { base: "clog", w: 120, h: 186, area: { x: 14, y: 8, w: 92, h: 100 }, max: 10, snap: [[44, 26], [76, 26], [32, 46], [60, 44], [88, 46], [28, 68], [60, 66], [92, 68], [44, 87], [76, 87]].map(([x, y]) => ({ x, y })), parts, colors: [{ id: "white", name: "白", hex: "#f7f5f0", price: 0 }, { id: "pink", name: "粉紅", hex: "#f7b8c6", price: 0 }, { id: "blue", name: "水藍", hex: "#a8d4ee", price: 0 }, { id: "green", name: "草綠", hex: "#a8cf8e", price: 0 }, { id: "black", name: "黑", hex: "#3f3b39", price: 0 }] },
    sample: { mode: "place", color: "blue", items: [it("ch0", 60, 44), it("ch14", 32, 46), it("ch11", 60, 66), it("ch3", 88, 46), it("ch9", 44, 26), it("ch7", 76, 26), it("ch13", 44, 87), it("ch6", 76, 87)] } },
  { id: "badge-bag", mode: "place", name: "徽章帆布包", price: 350, summary: "挑選徽章與布章，別在帆布包上", desc: "帆布包附您挑選的徽章，由工作人員依位置別上，收到後亦可自行調整。",
    cfg: { base: "tote", w: 180, h: 190, area: { x: 18, y: 46, w: 144, h: 132 }, max: 16, parts: parts.map((p) => ({ ...p, mm: Math.round(Number(p.mm) * 1.5) })), colors: [{ id: "ivory", name: "米白", hex: "#f3ead8", price: 0 }, { id: "black", name: "黑", hex: "#37343a", price: 20 }, { id: "blue", name: "牛仔藍", hex: "#5d7fa8", price: 20 }] },
    sample: { mode: "place", color: "ivory", items: [it("lt3", 48, 78), it("lt8", 74, 78), it("lt24", 100, 78), it("ch11", 132, 80), it("ch0", 60, 120, -8), it("ch14", 98, 116, 8), it("ch4", 134, 122), it("ch8", 46, 156), it("ch10", 84, 154), it("ch6", 120, 156)] } },
  // 選色選材質
  { id: "leather-bag", mode: "recolor", name: "配色側背包", price: 980, summary: "包身、翻蓋、背帶、五金分別選色，可壓字", desc: "約 22 × 18 公分。各部位可分別選擇帆布、皮革或花布，翻蓋可壓印姓名縮寫。",
    cfg: { art: "bag", materials: MATS, textMax: 3, textPrice: 60, textLabel: "壓印縮寫", textPattern: "[A-Za-z]", areas: [area("flap", "翻蓋", "tan"), area("body", "包身", "cream"), area("strap", "背帶", "brown", ["素色", "皮革"]), area("buckle", "扣環", "gold", ["五金"]), area("stitch", "縫線", "white", ["素色"])] },
    sample: { mode: "recolor", parts: { flap: "tan", body: "check", strap: "brown", buckle: "gold", stitch: "cream" }, text: "DIY" } },
  { id: "sneaker", mode: "recolor", name: "配色帆布鞋", price: 890, summary: "鞋面、鞋頭、鞋帶、鞋底各自挑色", desc: "可分別選擇六個部位的顏色與布料，左右腳相同。尺碼於下單後確認。",
    cfg: { art: "shoe", materials: MATS, textMax: 0, areas: [area("body", "鞋面", "navy"), area("side", "側片", "white"), area("toe", "鞋頭", "white", ["素色"]), area("tongue", "鞋舌", "navy"), area("lace", "鞋帶", "white", ["素色"]), area("sole", "鞋底", "white", ["素色"])] },
    sample: { mode: "recolor", parts: { body: "gfloral", side: "olive", toe: "cream", tongue: "olive", lace: "yellow", sole: "white" }, text: "" } },
  { id: "jacket", mode: "recolor", name: "配色棒球外套", price: 1280, summary: "身片、袖子、羅紋、口袋自由配色", desc: "可分別選擇身片、袖子、羅紋、口袋與鈕扣，胸前可繡上最多三個字母。",
    cfg: { art: "jacket", materials: MATS, textMax: 3, textPrice: 80, textLabel: "胸前繡字", textPattern: "[A-Za-z0-9]", areas: [area("body", "身片", "navy"), area("sleeve", "袖子", "cream"), area("rib", "羅紋", "yellow", ["素色"]), area("pocket", "口袋", "cream"), area("button", "鈕扣", "silver", ["五金", "素色"])] },
    sample: { mode: "recolor", parts: { body: "green", sleeve: "cream", rib: "yellow", pocket: "tan", button: "gold" }, text: "K" } },
  // 格子圖案
  { id: "perler", mode: "grid", name: "拼豆吊飾", price: 120, summary: "一格一顆拼豆，畫出喜歡的圖案", desc: "可自行上色，或將照片轉成拼豆圖。可選購代工完成品，豆子以熨斗熨燙定型。",
    cfg: { style: "bead", unit: "顆", palette: PALETTE, sizes: sizes(5, [0, 80, 180]), patterns: PATTERNS }, sample: PATTERNS[1] },
  { id: "stitch", mode: "grid", name: "十字繡材料包", price: 280, summary: "將照片或圖案轉成十字繡圖", desc: "附繡布、繡線、針與您設計的圖紙；繡線依圖案用量配色。",
    cfg: { style: "stitch", unit: "針", palette: PALETTE, sizes: sizes(3, [0, 60, 140]), patterns: PATTERNS }, sample: PATTERNS[2] },
  { id: "diamond", mode: "grid", name: "鑽石畫材料包", price: 320, summary: "將照片轉成鑽石貼畫", desc: "附背膠畫布、貼鑽與工具；依編號貼上即可完成。",
    cfg: { style: "gem", unit: "顆", palette: PALETTE, sizes: sizes(5, [0, 90, 200]), patterns: PATTERNS }, sample: PATTERNS[0] },
  // 材料組合
  { id: "candle", mode: "combo", name: "香氛蠟燭", price: 180, summary: "容器、蠟色、香味與裝飾一次選好", desc: "以大豆蠟製作，約 200 公克。可混合最多兩種香味，並於標籤印上文字。",
    cfg: { art: "candle", textMax: 10, textLabel: "標籤文字", steps: [
      { id: "cup", name: "容器", type: "one", min: 1, options: [opt("glass", "透明玻璃杯", 0, "#dbeafe", "glass"), opt("amber", "琥珀玻璃杯", 30, "#c77f35", "glass"), opt("tin", "霧金鐵罐", 20, "#cfae6e", "tin"), opt("pot", "手作陶罐", 90, "#d7cbbb", "pot")] },
      { id: "wax", name: "蠟色", type: "one", min: 1, options: [opt("w0", "原色", 0, "#fdf6e3"), opt("w1", "玫瑰粉", 10, "#f4c3cc"), opt("w2", "薰衣草紫", 10, "#d3c3ea"), opt("w3", "海洋藍", 10, "#b4d7ea"), opt("w4", "抹茶綠", 10, "#c7d9a5")] },
      { id: "scent", name: "香味", type: "many", min: 1, max: 2, options: [opt("s0", "薰衣草", 40, "#b79ced"), opt("s1", "玫瑰", 50, "#f2708a"), opt("s2", "柑橘", 40, "#f59e0b"), opt("s3", "雪松", 50, "#8a5a34"), opt("s4", "海鹽", 40, "#7cc4ea"), opt("s5", "香草", 40, "#f7e8c8")] },
      { id: "wick", name: "燭芯", type: "one", min: 1, options: [opt("k0", "棉芯", 0, "#57534e"), opt("k1", "木芯（劈啪聲）", 30, "#a8764a", "wood")] },
      { id: "deco", name: "裝飾", type: "count", min: 0, max: 5, options: [opt("d0", "乾燥玫瑰", 15, "#d9667b", "rose"), opt("d1", "雛菊", 12, "#fffdf7", "daisy"), opt("d2", "尤加利葉", 10, "#7fa08a", "leaf"), opt("d3", "小愛心蠟片", 8, "#e5484d", "heart"), opt("d4", "星星蠟片", 8, "#facc15", "star")] },
    ] },
    sample: { mode: "combo", pick: { cup: ["glass"], wax: ["w1"], scent: ["s1", "s5"], wick: ["k0"], deco: ["d0", "d1", "d2", "d0"] }, text: "生日快樂" } },
  { id: "bouquet", mode: "combo", name: "乾燥花束", price: 260, summary: "主花、配花、包裝紙與緞帶自由搭配", desc: "以乾燥花與永生花製作，可長期擺放。主花可選三至十二朵，並附小卡。",
    cfg: { art: "bouquet", textMax: 10, textLabel: "小卡文字", steps: [
      { id: "main", name: "主花", type: "count", min: 3, max: 12, options: [opt("m0", "紅玫瑰", 45, "#c92f45", "rose"), opt("m1", "粉玫瑰", 45, "#f2a3b3", "rose"), opt("m2", "白玫瑰", 45, "#faf3ea", "rose"), opt("m3", "鬱金香", 40, "#f59e4b", "tulip"), opt("m4", "紫鬱金香", 40, "#9b6dc6", "tulip"), opt("m5", "大雛菊", 30, "#fffdf7", "daisy"), opt("m6", "粉色小花", 25, "#f5a3c0", "flower")] },
      { id: "filler", name: "配花葉材", type: "many", min: 1, max: 3, options: [opt("f0", "滿天星", 30, "#ffffff", "round"), opt("f1", "尤加利葉", 35, "#7fa08a", "leaf"), opt("f2", "小麥", 25, "#d9b26a", "leaf"), opt("f3", "紫色星辰", 30, "#a78bda", "flower")] },
      { id: "paper", name: "包裝紙", type: "one", min: 1, options: [opt("p0", "牛皮紙", 0, "#d2ae7f"), opt("p1", "奶油白", 0, "#f8efdf"), opt("p2", "霧粉", 10, "#f0c9cd"), opt("p3", "霧黑", 20, "#44403c"), opt("p4", "灰藍", 10, "#a9bccd")] },
      { id: "ribbon", name: "緞帶", type: "one", min: 1, options: [opt("r0", "酒紅", 0, "#8f2f41"), opt("r1", "香檳金", 0, "#d4b06a"), opt("r2", "墨綠", 0, "#35594a"), opt("r3", "粉紅", 0, "#f2a3b3")] },
    ] },
    sample: { mode: "combo", pick: { main: ["m1", "m1", "m2", "m1", "m2", "m5", "m1"], filler: ["f1", "f0"], paper: ["p1"], ribbon: ["r1"] }, text: "謝謝您" } },
  { id: "gift-box", mode: "combo", name: "自選禮盒", price: 150, summary: "選盒子、放入四樣小物，附上祝福卡", desc: "可自選二至四樣內容物，並於封套印上祝福文字。",
    cfg: { art: "box", textMax: 12, textLabel: "封套文字", steps: [
      { id: "box", name: "盒子", type: "one", min: 1, options: [opt("b0", "森林綠", 0, "#3f6b54"), opt("b1", "酒紅", 0, "#8f2f41"), opt("b2", "奶茶", 0, "#c4a282"), opt("b3", "霧黑", 0, "#3f3b39")] },
      { id: "pad", name: "襯紙", type: "one", min: 1, options: [opt("l0", "米色紙絲", 0, "#f0e2c6"), opt("l1", "粉色紙絲", 0, "#f4cdd3"), opt("l2", "白色紙絲", 0, "#f6f4ef")] },
      { id: "items", name: "內容物", type: "count", min: 2, max: 4, options: [opt("i0", "手工果醬", 120, "#b9323f", "jar"), opt("i1", "蜂蜜", 150, "#e3a32b", "jar"), opt("i2", "手工皂", 90, "#b7d3c0", "bar"), opt("i3", "巧克力", 110, "#6b432c", "bar"), opt("i4", "咖啡豆", 130, "#8a6a4f", "bag"), opt("i5", "茶包", 80, "#8fae78", "bag"), opt("i6", "手寫卡片", 30, "#f7efe0", "card"), opt("i7", "小熊吊飾", 120, "#c98f5b", "bear")] },
      { id: "ribbon", name: "緞帶", type: "one", min: 1, options: [opt("r0", "金色", 0, "#d9b04c"), opt("r1", "白色", 0, "#f8f5ee"), opt("r2", "紅色", 0, "#c0392b")] },
    ] },
    sample: { mode: "combo", pick: { box: ["b0"], pad: ["l0"], items: ["i0", "i2", "i4", "i7"], ribbon: ["r0"] }, text: "佳節愉快" } },
];
