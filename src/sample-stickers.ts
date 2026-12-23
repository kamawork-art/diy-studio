/**
 * 範例貼圖（自己畫的簡單圖形，先讓設計器有東西可以試；之後由使用者在後台上傳自己畫的）。
 * 都是 200×200 的 SVG，建立範例時轉成透明底 PNG。
 */
const O = `stroke="#3b2f2f" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">${body}</svg>`;
const star = (cx: number, cy: number, R: number, r: number, n = 5) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI / n) * i - Math.PI / 2;
    const k = i % 2 ? r : R;
    return `${(cx + k * Math.cos(a)).toFixed(1)},${(cy + k * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
const ring = (n: number, R: number, f: (x: number, y: number, a: number) => string) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((Math.PI * 2) / n) * i - Math.PI / 2;
    return f(100 + R * Math.cos(a), 100 + R * Math.sin(a), a);
  }).join("");

export interface SampleSticker {
  name: string;
  category: string;
  svg: string;
}

export const SAMPLE_STICKERS: SampleSticker[] = [
  { name: "星星", category: "形狀", svg: svg(`<polygon points="${star(100, 104, 84, 36)}" fill="#ffd43b" ${O}/>`) },
  { name: "愛心", category: "形狀", svg: svg(`<path d="M100 174 C22 118 22 40 68 40 C88 40 100 56 100 68 C100 56 112 40 132 40 C178 40 178 118 100 174Z" fill="#ff6b81" ${O}/>`) },
  { name: "閃電", category: "形狀", svg: svg(`<polygon points="116,16 44,112 92,112 76,184 156,82 106,82" fill="#ffd43b" ${O}/>`) },
  { name: "皇冠", category: "形狀", svg: svg(`<polygon points="28,150 28,62 68,100 100,44 132,100 172,62 172,150" fill="#fcc419" ${O}/><circle cx="28" cy="58" r="9" fill="#ff6b81" ${O}/><circle cx="100" cy="40" r="9" fill="#4dabf7" ${O}/><circle cx="172" cy="58" r="9" fill="#ff6b81" ${O}/>`) },
  { name: "對話框", category: "形狀", svg: svg(`<path d="M30 36 H170 a16 16 0 0 1 16 16 V116 a16 16 0 0 1 -16 16 H96 L60 172 V132 H30 a16 16 0 0 1 -16 -16 V52 a16 16 0 0 1 16 -16Z" fill="#ffffff" ${O}/>`) },
  { name: "太陽", category: "自然", svg: svg(`${ring(8, 76, (x, y, a) => `<line x1="${(100 + 56 * Math.cos(a)).toFixed(1)}" y1="${(100 + 56 * Math.sin(a)).toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#f59f00" stroke-width="10" stroke-linecap="round"/>`)}<circle cx="100" cy="100" r="42" fill="#ffd43b" ${O}/>`) },
  { name: "月亮", category: "自然", svg: svg(`<path d="M128 22 A82 82 0 1 0 178 132 A64 64 0 1 1 128 22Z" fill="#ffe066" ${O}/>`) },
  { name: "雲", category: "自然", svg: svg(`<path d="M54 150 a34 34 0 0 1 4 -68 a46 46 0 0 1 88 -8 a38 38 0 0 1 6 76Z" fill="#e7f5ff" ${O}/>`) },
  { name: "彩虹", category: "自然", svg: svg(["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7"].map((c, i) => `<path d="M${24 + i * 14} 150 A${76 - i * 14} ${76 - i * 14} 0 0 1 ${176 - i * 14} 150" fill="none" stroke="${c}" stroke-width="14" stroke-linecap="butt"/>`).join("")) },
  { name: "小花", category: "自然", svg: svg(`${ring(6, 46, (x, y) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="30" fill="#ffa8c5" ${O}/>`)}<circle cx="100" cy="100" r="24" fill="#ffd43b" ${O}/>`) },
  { name: "葉子", category: "自然", svg: svg(`<path d="M34 166 C30 70 96 26 170 30 C174 104 130 170 34 166Z" fill="#69db7c" ${O}/><path d="M34 166 C74 126 110 90 150 50" fill="none" ${O}/>`) },
  { name: "腳印", category: "動物", svg: svg(`<ellipse cx="100" cy="132" rx="44" ry="36" fill="#b08968" ${O}/><ellipse cx="42" cy="88" rx="17" ry="22" fill="#b08968" ${O}/><ellipse cx="80" cy="52" rx="17" ry="23" fill="#b08968" ${O}/><ellipse cx="120" cy="52" rx="17" ry="23" fill="#b08968" ${O}/><ellipse cx="158" cy="88" rx="17" ry="22" fill="#b08968" ${O}/>`) },
];
