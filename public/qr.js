/* QR code 產生（自己寫的精簡版：位元組模式、容錯 M、版本 1～10，最多 213 個位元組）。 */
window.DSQr = (() => {
  "use strict";
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]; // 每塊的更正碼長度
  const BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5]; // 塊數
  const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const raw = (v) => {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) {
      const n = Math.floor(v / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (v >= 7) r -= 36;
    }
    return Math.floor(r / 8);
  };
  const mul = (x, y) => {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  };
  function divisor(n) {
    const r = Array(n).fill(0);
    r[n - 1] = 1;
    let root = 1;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        r[j] = mul(r[j], root);
        if (j + 1 < n) r[j] ^= r[j + 1];
      }
      root = mul(root, 2);
    }
    return r;
  }
  function remainder(data, div) {
    const r = div.map(() => 0);
    for (const b of data) {
      const f = b ^ r.shift();
      r.push(0);
      div.forEach((c, i) => (r[i] ^= mul(c, f)));
    }
    return r;
  }
  /** 回傳二維布林陣列（true＝深色）；太長回傳 null */
  function matrix(text) {
    const bytes = [...new TextEncoder().encode(text)];
    let ver = 1;
    for (; ver <= 10; ver++) if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= (raw(ver) - ECC[ver] * BLK[ver]) * 8) break;
    if (ver > 10) return null;
    const cap = (raw(ver) - ECC[ver] * BLK[ver]) * 8;
    const bits = [];
    const put = (v, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1);
    };
    put(4, 4);
    put(bytes.length, ver < 10 ? 8 : 16);
    bytes.forEach((b) => put(b, 8));
    put(0, Math.min(4, cap - bits.length));
    put(0, (8 - (bits.length % 8)) % 8);
    for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    // 分塊、加更正碼、交錯
    const nb = BLK[ver];
    const total = raw(ver);
    const short = nb - (total % nb);
    const sl = Math.floor(total / nb);
    const div = divisor(ECC[ver]);
    const blocks = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const d = data.slice(k, k + sl - ECC[ver] + (i < short ? 0 : 1));
      k += d.length;
      const e = remainder(d, div);
      if (i < short) d.push(0);
      blocks.push(d.concat(e));
    }
    const out = [];
    for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => (i !== sl - ECC[ver] || j >= short) && out.push(b[i]));
    // 畫格子
    const n = ver * 4 + 17;
    const m = Array.from({ length: n }, () => Array(n).fill(false));
    const fn = Array.from({ length: n }, () => Array(n).fill(false));
    const set = (x, y, v) => {
      if (x < 0 || y < 0 || x >= n || y >= n) return;
      m[y][x] = v;
      fn[y][x] = true;
    };
    for (let i = 0; i < n; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -4; dx <= 4; dx++) {
          const d = Math.max(Math.abs(dx), Math.abs(dy));
          set(cx + dx, cy + dy, d !== 2 && d !== 4);
        }
    const al = ALIGN[ver];
    al.forEach((x, i) =>
      al.forEach((y, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }),
    );
    const format = (mask) => {
      const d = (0 << 3) | mask; // 容錯 M 的代碼是 0
      let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412;
      const bit = (i) => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6));
      set(8, 8, bit(7));
      set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
      set(8, n - 8, true);
    };
    format(0);
    if (ver >= 7) {
      let r = ver;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const b = (ver << 12) | r;
      for (let i = 0; i < 18; i++) {
        const a = n - 11 + (i % 3);
        const c = Math.floor(i / 3);
        set(a, c, ((b >>> i) & 1) === 1);
        set(c, a, ((b >>> i) & 1) === 1);
      }
    }
    let k = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < n; v++)
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const y = ((right + 1) & 2) === 0 ? n - 1 - v : v;
          if (!fn[y][x] && k < out.length * 8) {
            m[y][x] = ((out[k >>> 3] >>> (7 - (k & 7))) & 1) === 1;
            k++;
          }
        }
    }
    // 固定用遮罩 0（掃描器都能讀），不逐一評分
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && (x + y) % 2 === 0) m[y][x] = !m[y][x];
    return m;
  }
  function draw(c, l, w, h) {
    const m = matrix(l.text);
    if (l.bg) {
      c.fillStyle = l.bg;
      c.fillRect(0, 0, w, h);
    }
    if (!m) return;
    const n = m.length + 8; // 四邊各留 4 格空白
    c.fillStyle = l.color;
    c.beginPath();
    m.forEach((row, y) =>
      row.forEach((v, x) => {
        if (!v) return;
        const x0 = Math.floor(((x + 4) * w) / n), y0 = Math.floor(((y + 4) * h) / n);
        c.rect(x0, y0, Math.floor(((x + 5) * w) / n) - x0, Math.floor(((y + 5) * h) / n) - y0);
      }),
    );
    c.fill();
  }
  return { matrix, draw };
})();
