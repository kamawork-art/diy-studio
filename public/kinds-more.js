/* DIY 工作室：第二批做法的畫法與算價（不碰畫面元件）。
   刻字印章 stamp、編織圖樣 weave 是新的做法；拼貼組字、立體組裝沿用配件擺放；角色換裝沿用材料組合。 */
(() => {
  "use strict";
  const K = window.DSKinds, { EXT, P, circle, petals, put, svgWrap, shade, esc, find, dark, f1 } = K;
  const R = (x, y, w, h, r, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
  const E = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
  const D = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
  const FONT = { sans: "'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif", serif: "'Noto Serif TC','PMingLiU','Songti TC',serif", round: "'Huninn','Yuanti TC','Noto Sans TC',sans-serif", hand: "'LXGW WenKai TC','Kaiti TC','DFKai-SB',serif", abril: "'Abril Fatface','Noto Serif TC',serif", pacifico: "'Pacifico','LXGW WenKai TC',cursive" };

  // ───────── 拼貼組字、立體組裝的小物（半徑 1） ─────────
  const W = "#a8764a";
  Object.assign(EXT.arts, {
    rosette: (c) => [0, 1, 2].map((i) => petals([10, 8, 5][i], [0.68, 0.42, 0.18][i], [0.32, 0.26, 0.2][i], shade(c, i * 0.16), `stroke="${shade(c, -0.25)}" stroke-width=".04"`)).join(""),
    glyph: (c, st, g) => `<text x=".09" y=".12" font-size="1.750" font-weight="900" text-anchor="middle" dominant-baseline="central" fill="${shade(c, -0.35)}" font-family="${FONT.round}">${esc(g)}</text><text x="0" y=".02" font-size="1.750" font-weight="900" text-anchor="middle" dominant-baseline="central" fill="${c}" stroke="${shade(c, -0.25)}" stroke-width=".03" font-family="${FONT.round}">${esc(g)}</text>`,
    house: (c, st) => R(-0.7, -0.1, 1.4, 1.05, 0.05, c, st) + D("M-.95 0 0-.9.95 0Z", shade(c, -0.35)) + R(-0.18, 0.4, 0.36, 0.55, 0.05, W) + R(0.3, 0.2, 0.26, 0.26, 0.03, "#dbeafe"),
    bed: (c, st) => R(-1, -0.5, 0.16, 1.2, 0.06, W) + R(0.86, 0, 0.14, 0.7, 0.05, W) + R(-0.9, 0.05, 1.8, 0.42, 0.1, "#fffdf7", 'stroke="#d6cdbd" stroke-width=".03"') + R(-0.35, -0.02, 1.27, 0.5, 0.1, c, st) + R(-0.8, -0.15, 0.4, 0.26, 0.1, "#fff", 'stroke="#d6cdbd" stroke-width=".03"') + R(-0.92, 0.45, 1.84, 0.14, 0.04, W),
    sofa: (c, st) => R(-0.85, -0.55, 1.7, 0.8, 0.2, shade(c, -0.08), st) + R(-0.75, 0.05, 1.5, 0.42, 0.12, c, st) + R(-1, -0.15, 0.32, 0.7, 0.14, c, st) + R(0.68, -0.15, 0.32, 0.7, 0.14, c, st) + `<path d="M0 .07V.45" stroke="${shade(c, -0.25)}" stroke-width=".04"/>` + R(-0.8, 0.55, 0.1, 0.18, 0.02, W) + R(0.7, 0.55, 0.1, 0.18, 0.02, W),
    table: (c) => E(0, -0.25, 0.95, 0.24, c, `stroke="${shade(c, -0.3)}" stroke-width=".05"`) + D("M-.1-.05H.1L.16.7H-.16Z", shade(c, -0.2)) + E(0, 0.72, 0.45, 0.12, shade(c, -0.25)) + R(-0.14, -0.62, 0.26, 0.3, 0.06, "#fff", 'stroke="#a8a29e" stroke-width=".04"'),
    chair: (c, st) => R(-0.5, -0.95, 1, 0.95, 0.14, c, st) + R(-0.58, 0, 1.16, 0.24, 0.08, shade(c, -0.1), st) + R(-0.5, 0.24, 0.1, 0.7, 0.02, W) + R(0.4, 0.24, 0.1, 0.7, 0.02, W),
    lamp: (c, st) => R(-0.04, -0.4, 0.08, 1.25, 0.02, "#57534e") + E(0, 0.88, 0.36, 0.1, "#57534e") + D("M-.3-.95H.3L.52-.3H-.52Z", c, st) + E(0, -0.28, 0.5, 0.06, "#fff7d6"),
    plant: (c, st) => [-50, -22, 8, 34, 60].map((a) => `<g transform="translate(0 .25) rotate(${a}) translate(0 -.6) scale(.24 .6)"><path d="${P.leaf}" fill="${c}" stroke="${shade(c, -0.3)}" stroke-width=".1"/></g>`).join("") + D("M-.38.25H.38L.28.95H-.28Z", "#c4774d", 'stroke="#8a4b2c" stroke-width=".05"'),
    shelf: (c, st) => R(-0.65, -1, 1.3, 1.95, 0.05, c, st) + [-0.88, -0.28, 0.32].map((y, r) => R(-0.55, y, 1.1, 0.5, 0.02, shade(c, -0.35)) + ["#e5484d", "#4a90d9", "#f7c948", "#59a96a", "#b79ced"].map((b, i) => (r === 1 && i > 2 ? "" : R(-0.5 + i * 0.2, y + 0.08 + ((i + r) % 2) * 0.06, 0.15, 0.42 - ((i + r) % 2) * 0.06, 0.01, b))).join("")).join(""),
    rug: (c) => E(0, 0, 1, 0.36, c, `stroke="${shade(c, -0.25)}" stroke-width=".05"`) + E(0, 0, 0.72, 0.24, "none", `stroke="#fff" stroke-width=".06" stroke-dasharray=".14 .1"`),
    window: (c) => R(-0.9, -0.9, 1.8, 1.6, 0.05, "#fff", 'stroke="#a8a29e" stroke-width=".06"') + R(-0.78, -0.78, 1.56, 1.36, 0.02, "#bfe0f5") + circle(0.4, -0.4, 0.17, "#fde68a") + `<path d="M0-.8V.6M-.8-.1H.8" stroke="#fff" stroke-width=".1"/>` + D("M-.95-.95H-.4Q-.5 0-.9.75H-.95ZM.95-.95H.4Q.5 0 .9.75H.95Z", c, `stroke="${shade(c, -0.25)}" stroke-width=".04"`),
    frame: (c) => R(-0.85, -0.65, 1.7, 1.3, 0.04, W) + R(-0.72, -0.52, 1.44, 1.04, 0.02, "#fdf6e3") + D("M-.72.52V.2L-.3-.15.05.2.35 0 .72.3V.52Z", c) + circle(0.35, -0.25, 0.13, "#f59e0b"),
    clock: (c, st) => circle(0, 0, 0.95, c, st) + circle(0, 0, 0.75, "#fffdf7") + `<path d="M0 .05V-.5M0 .05 .35.2" stroke="#292524" stroke-width=".1" stroke-linecap="round"/>`,
    catsit: (c, st) => `<path d="M.45.7Q1 .6.8.05" fill="none" stroke="${c}" stroke-width=".17" stroke-linecap="round"/>` + D("M-.5.9Q-.6 0 0-.1 .6 0 .5.9Z", c, st) + D("M-.5-.95-.2-.75H.2L.5-.95.52-.35Q.4 0 0 0T-.52-.35Z", c, st) + circle(-0.2, -0.42, 0.06, "#292524") + circle(0.2, -0.42, 0.06, "#292524") + D("M-.06-.28H.06L0-.2Z", "#e0457b"),
    dogsit: (c, st) => `<path d="M.45.6Q.85.45.8.15" fill="none" stroke="${c}" stroke-width=".17" stroke-linecap="round"/>` + D("M-.5.9Q-.6 0 0-.1 .6 0 .5.9Z", c, st) + E(0, -0.45, 0.5, 0.45, c, st) + E(-0.52, -0.42, 0.16, 0.36, shade(c, -0.25)) + E(0.52, -0.42, 0.16, 0.36, shade(c, -0.25)) + E(0, -0.28, 0.22, 0.16, "#fff") + circle(-0.18, -0.52, 0.06, "#292524") + circle(0.18, -0.52, 0.06, "#292524") + E(0, -0.33, 0.08, 0.06, "#292524"),
    desk: (c) => R(-1, -0.05, 2, 0.14, 0.03, c, `stroke="${shade(c, -0.3)}" stroke-width=".03"`) + R(-0.92, 0.09, 0.1, 0.8, 0.02, shade(c, -0.2)) + R(0.4, 0.09, 0.52, 0.8, 0.03, shade(c, -0.12)) + circle(0.66, 0.3, 0.05, "#fff") + circle(0.66, 0.65, 0.05, "#fff") + R(-0.45, -0.6, 0.75, 0.48, 0.04, "#3f3b39") + R(-0.4, -0.55, 0.65, 0.38, 0.02, "#bfe0f5") + R(-0.55, -0.12, 0.95, 0.07, 0.03, "#a8a29e"),
    moss: (c, st) => D("M-1 .5Q-.9-.2-.4-.15-.1-.7.35-.25.95-.3 1 .5Z", c, st) + [[-0.5, 0.15], [0, -0.1], [0.45, 0.1], [0.1, 0.3]].map(([x, y]) => circle(x, y, 0.07, shade(c, 0.35))).join(""),
    stone: (c, st) => D("M-.95.5Q-.9-.4-.2-.5.6-.6.95.5Z", c, st) + D("M-.5-.1Q-.2-.35.2-.3", "none", 'stroke="#fff" stroke-width=".08" opacity=".6" stroke-linecap="round"'),
    mushroom: (c, st) => D("M-.22 0H.22L.3.9H-.3Z", "#fdf6e3", 'stroke="#d6cdbd" stroke-width=".05"') + D("M-.9.1Q-.8-.85 0-.85T.9.1Q0 .3-.9.1Z", c, st) + circle(-0.4, -0.3, 0.13, "#fff") + circle(0.15, -0.5, 0.15, "#fff") + circle(0.5, -0.1, 0.1, "#fff"),
    deer: (c, st) => [-0.45, -0.25, 0.25, 0.42].map((x) => R(x, 0.3, 0.11, 0.65, 0.04, shade(c, -0.15))).join("") + E(0, 0.2, 0.62, 0.3, c, st) + D("M.35.1.45-.55H.75V.2Z", c, st) + E(0.68, -0.55, 0.28, 0.18, c, st) + `<path d="M.5-.7.4-1M.45-.85.28-.9M.68-.72.75-1M.72-.88.9-.92" stroke="#7c5a3a" stroke-width=".07" stroke-linecap="round"/>` + circle(0.72, -0.58, 0.04, "#292524") + circle(-0.2, 0.1, 0.05, "#fff") + circle(0.05, 0.2, 0.05, "#fff"),
    cactus: (c, st) => R(-0.24, -0.9, 0.48, 1.7, 0.24, c, st) + D("M-.24.2H-.5Q-.72.2-.72-.05V-.3", "none", `stroke="${c}" stroke-width=".28" stroke-linecap="round"`) + D("M.24-.05H.45Q.68-.05.68-.3V-.5", "none", `stroke="${c}" stroke-width=".26" stroke-linecap="round"`) + circle(0, -0.95, 0.14, "#f2708a"),
    pine: (c, st) => R(-0.1, 0.55, 0.2, 0.4, 0.02, W) + D("M0-1 .45-.35H-.45ZM0-.6.6.15H-.6ZM0-.15.75.65H-.75Z", c, st + ' stroke-linejoin="round"'),
    brick: (c, st) => [-0.55, 0.15].map((x) => R(x, -0.62, 0.42, 0.22, 0.05, shade(c, 0.12), st)).join("") + R(-0.85, -0.42, 1.7, 0.95, 0.08, c, st) + R(-0.75, -0.34, 1.5, 0.16, 0.05, "#fff", 'opacity=".35"'),
    bflower: (c, st) => R(-0.07, 0.1, 0.14, 0.85, 0.02, "#3f9a4f") + R(-0.5, 0.45, 0.42, 0.2, 0.08, "#59a96a") + [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.05], [0.38, 0.05], [0, -0.62]].map(([x, y]) => circle(x, y - 0.1, 0.29, c, st)).join("") + circle(0, -0.25, 0.26, "#facc15", 'stroke="#b45309" stroke-width=".05"'),
  });

  // ───────── 底圖 ─────────
  Object.assign(EXT.bases, {
    plank: (cfg, c) => { const w = cfg.w - 12, h = cfg.h - 34; return `<path d="M${cfg.w * 0.25} 28 ${cfg.w / 2} 5 ${cfg.w * 0.75} 28" fill="none" stroke="#b98654" stroke-width="2"/>${R(6, 26, w, h, 7, c, `stroke="${shade(c, -0.3)}" stroke-width="1.200"`)}${[0.22, 0.45, 0.68, 0.88].map((k, i) => `<path d="M10 ${f1(26 + h * k)}q${w * 0.25}-${3 + i} ${w * 0.5} 0t${w * 0.46} 0" fill="none" stroke="${shade(c, -0.14)}" stroke-width=".9"/>`).join("")}${circle(cfg.w * 0.25, 32, 2, shade(c, -0.5))}${circle(cfg.w * 0.75, 32, 2, shade(c, -0.5))}`; },
    tagboard: (cfg, c) => `${circle(cfg.w / 2, 10, 7, "none", 'stroke="#c0c0c0" stroke-width="3"')}${R(5, 16, cfg.w - 10, cfg.h - 21, 22, c, `stroke="${shade(c, -0.3)}" stroke-width="1.200"`)}${R(10, 21, cfg.w - 20, cfg.h - 31, 18, "none", `stroke="${shade(c, dark(c) ? 0.4 : -0.2)}" stroke-width=".9" stroke-dasharray="3 2.500"`)}`,
    photoboard: (cfg, c) => { const z = cfg.zones[0]; return R(4, 4, cfg.w - 8, cfg.h - 8, 5, c, `stroke="${shade(c, -0.3)}" stroke-width="1.200"`) + Array.from({ length: Math.floor((cfg.w - 14) / 10) }, (_, i) => Array.from({ length: Math.floor((cfg.h - 14) / 10) }, (_, j) => { const x = 12 + i * 10, y = 12 + j * 10; return x > z.x - 3 && x < z.x + z.w + 3 && y > z.y - 3 && y < z.y + z.h + 3 ? "" : circle(x, y, 3, shade(c, 0.12), `stroke="${shade(c, -0.12)}" stroke-width=".5"`); }).join("")).join("") + R(z.x, z.y, z.w, z.h, 2, "#eaf1f8", 'stroke="#94a3b8" stroke-width="1"') + D(`M${z.x + 4} ${z.y + z.h - 4}l${z.w * 0.3}-${z.h * 0.4} ${z.w * 0.2} ${z.h * 0.22} ${z.w * 0.15}-${z.h * 0.14} ${z.w * 0.26} ${z.h * 0.32}Z`, "#b7c7d9") + `<text x="${z.x + z.w / 2}" y="${z.y + 12}" font-size="7" text-anchor="middle" fill="#64748b" font-family="${FONT.sans}">放入您的照片</text>`; },
    room: (cfg, c, doc) => { const f = find(cfg.floors, doc.floor)?.hex || "#d9b98c", h = cfg.horizon; return R(2, 2, cfg.w - 4, cfg.h - 4, 5, f, `stroke="${shade(c, -0.35)}" stroke-width="1.600"`) + D(`M2 ${h}V7Q2 2 7 2H${cfg.w - 7}Q${cfg.w - 2} 2 ${cfg.w - 2} 7V${h}Z`, c) + Array.from({ length: 9 }, (_, i) => `<path d="M${f1(cfg.w / 2 + (i - 4) * 20)} ${h}L${f1(cfg.w / 2 + (i - 4) * 28)} ${cfg.h - 3}" stroke="${shade(f, -0.14)}" stroke-width=".7"/>`).join("") + R(2, h - 5, cfg.w - 4, 5, 0, "#fffdf7", 'stroke="#d6cdbd" stroke-width=".5"'); },
    jar: (cfg, c, doc) => { const w = cfg.w, h = cfg.h, f = find(cfg.floors, doc.floor)?.hex || "#d9c29a", y = cfg.horizon; return D(`M22 26Q8 46 8 74V${h - 24}Q8 ${h - 6} 28 ${h - 6}H${w - 28}Q${w - 8} ${h - 6} ${w - 8} ${h - 24}V74Q${w - 8} 46 ${w - 22} 26Z`, c, `stroke="#94a3b8" stroke-width="1.600"`) + D(`M9 ${y}Q${w * 0.3} ${y - 9} ${w * 0.55} ${y}T${w - 9} ${y - 2}V${h - 24}Q${w - 9} ${h - 7} ${w - 28} ${h - 7}H28Q9 ${h - 7} 9 ${h - 24}Z`, f) + D(`M9 ${h - 30}Q${w * 0.4} ${h - 40} ${w - 9} ${h - 28}V${h - 24}Q${w - 9} ${h - 7} ${w - 28} ${h - 7}H28Q9 ${h - 7} 9 ${h - 24}Z`, shade(f, -0.35)) + R(18, 10, w - 36, 18, 5, "#b98654", 'stroke="#7c5a3a" stroke-width="1"') + `<path d="M16 60V${h - 50}" stroke="#fff" stroke-width="4" opacity=".7" stroke-linecap="round"/>`; },
  });

  // ───────── 角色換裝 ─────────
  const eyesOf = (k, y, d, s) => { const L = (x) => ({ _dot: circle(x, y, s, "#292524") + circle(x - s * 0.3, y - s * 0.35, s * 0.32, "#fff"), _big: E(x, y, s * 1.15, s * 1.5, "#292524") + circle(x - s * 0.35, y - s * 0.6, s * 0.45, "#fff") + circle(x + s * 0.35, y + s * 0.6, s * 0.22, "#fff"), _smile: `<path d="M${x - s * 1.2} ${y + s * 0.3}q${s * 1.2}-${s * 1.7} ${s * 2.4} 0" fill="none" stroke="#292524" stroke-width="${s * 0.55}" stroke-linecap="round"/>`, _sleep: `<path d="M${x - s * 1.2} ${y}q${s * 1.2} ${s * 1.4} ${s * 2.4} 0" fill="none" stroke="#292524" stroke-width="${s * 0.5}" stroke-linecap="round"/>` })[k] || ""; return L(200 - d) + L(200 + d); };
  EXT.combos.pet = ({ one, doc, T }) => {
    const dog = one("kind")?.shape !== "_cat", c = one("fur")?.hex || "#e8c49a", c2 = one("mark")?.hex2 || "#fffaf0", d = shade(c, -0.28), st = `stroke="${d}" stroke-width="3" stroke-linejoin="round"`, mk = one("mark")?.shape, ear = one("ear")?.shape || "_up", cl = one("wear"), ac = one("acc");
    let b = E(200, 366, 118, 13, "#000", 'opacity=".08"');
    b += dog ? `<path d="M288 318Q344 300 330 244" fill="none" stroke="${d}" stroke-width="28" stroke-linecap="round"/><path d="M288 318Q344 300 330 244" fill="none" stroke="${c}" stroke-width="22" stroke-linecap="round"/>` : `<path d="M284 330Q356 326 334 250 326 222 346 214" fill="none" stroke="${d}" stroke-width="22" stroke-linecap="round"/><path d="M284 330Q356 326 334 250 326 222 346 214" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round"/>`;
    b += D("M122 360Q104 226 200 218 296 226 278 360Z", c, st) + E(200, 312, 44, 50, mk === "_belly" || mk === "_patch" ? c2 : shade(c, 0.3));
    if (cl && cl.shape !== "_none") { const w = cl.hex, ws = `stroke="${shade(w, -0.3)}" stroke-width="3" stroke-linejoin="round"`; b += cl.shape === "_scarf" ? D("M126 232Q200 276 274 232L268 262Q200 300 132 262Z", w, ws) + D("M232 262 262 256 270 322 240 326Z", w, ws) : D("M124 246Q200 214 276 246L284 330Q200 352 116 330Z", w, ws) + (cl.shape === "_stripe" ? `<path d="M120 270Q200 244 280 270M118 298Q200 274 282 298" fill="none" stroke="#fff" stroke-width="11"/>` : cl.shape === "_rain" ? [252, 284, 316].map((y) => circle(200, y, 5, "#fff")).join("") + R(136, 292, 34, 28, 4, shade(w, -0.12)) + R(230, 292, 34, 28, 4, shade(w, -0.12)) : `<g transform="translate(200 286) scale(18)"><path d="${P.heart}" fill="#fff"/></g>`); }
    b += E(160, 354, 28, 16, c, st) + E(240, 354, 28, 16, c, st);
    const es = ear === "_fold" ? D("M108 100Q60 96 66 176 72 204 100 190 118 156 128 126ZM292 100Q340 96 334 176 328 204 300 190 282 156 272 126Z", d, st) : ear === "_round" ? circle(118, 72, 32, c, st) + circle(282, 72, 32, c, st) + circle(118, 74, 16, "#f5b8b8") + circle(282, 74, 16, "#f5b8b8") : D("M96 126 98 34 168 78ZM304 126 302 34 232 78Z", c, st) + D("M110 104 112 58 148 82ZM290 104 288 58 252 82Z", "#f5b8b8");
    if (ear !== "_fold") b += es;
    b += E(200, 148, 116, 96, c, st);
    if (mk === "_patch") b += E(150, 128, 38, 44, c2) + D("M200 53Q222 56 226 92 200 116 174 92 178 56 200 53Z", c2);
    if (mk === "_mask") b += D("M200 56Q176 120 108 176 140 240 200 243 260 240 292 176 224 120 200 56Z", c2);
    if (mk === "_stripe") b += `<path d="M200 54V92M172 60 178 92M228 60 222 92M88 142 118 150M90 168 118 168M312 142 282 150M310 168 282 168" stroke="${d}" stroke-width="8" stroke-linecap="round"/>`;
    if (ear === "_fold") b += es;
    b += E(200, 188, dog ? 42 : 34, dog ? 32 : 24, shade(mk === "_mask" ? c2 : c, 0.5)) + eyesOf(one("eye")?.shape || "_dot", 146, 46, 11) + E(200, 176, dog ? 13 : 8, dog ? 9 : 6, dog ? "#292524" : "#e58a92") + `<path d="M184 196q8 10 16 0 8 10 16 0" fill="none" stroke="#292524" stroke-width="3.500" stroke-linecap="round"/>` + circle(130, 184, 13, "#f59ea2", 'opacity=".45"') + circle(270, 184, 13, "#f59ea2", 'opacity=".45"');
    if (!dog) b += `<path d="M88 184 132 186M92 204 134 198M312 184 268 186M308 204 266 198" stroke="#78716c" stroke-width="2.500" stroke-linecap="round"/>`;
    const col = one("collar"); if (col && col.shape !== "_none") b += `<path d="M132 226Q200 260 268 226" fill="none" stroke="${col.hex}" stroke-width="12" stroke-linecap="round"/>${put(K.art(dog ? "bone" : "bell", "#e8b931"), 200, 256, 15)}`;
    b += accOf(ac, 60);
    return stand(b) + label(doc, T);
  };
  /** 頭上的配件；y＝頭頂高度 */
  function accOf(a, y) {
    if (!a || a.shape === "_none") return "";
    const c = a.hex, s = `stroke="${shade(c, -0.3)}" stroke-width="3" stroke-linejoin="round"`;
    return { _party: D(`M200 ${y - 56} 236 ${y + 8}Q200 ${y + 22} 164 ${y + 8}Z`, c, s) + circle(200, y - 56, 10, "#fff") + circle(190, y - 10, 5, "#fff") + circle(212, y - 4, 5, "#fff"), _beret: E(204, y, 74, 24, c, s) + R(198, y - 34, 10, 16, 4, c), _straw: E(200, y + 8, 106, 20, c, s) + D(`M146 ${y + 4}Q150 ${y - 44} 200 ${y - 44}T254 ${y + 4}Q200 ${y + 18} 146 ${y + 4}Z`, c, s) + D(`M147 ${y - 6}Q200 ${y + 10} 253 ${y - 6}L254 ${y + 4}Q200 ${y + 18} 146 ${y + 4}Z`, "#c0413b"), _crown: D(`M154 ${y + 10} 146 ${y - 36} 176 ${y - 14} 200 ${y - 46} 224 ${y - 14} 254 ${y - 36} 246 ${y + 10}Z`, c, s), _bow: put(K.art("bow", c), 262, y + 22, 34), _flower: put(K.art("daisy", c), 262, y + 26, 26), _glass: circle(154, y + 88, 27, "#fff", `fill-opacity=".25" stroke="${c}" stroke-width="6"`) + circle(246, y + 88, 27, "#fff", `fill-opacity=".25" stroke="${c}" stroke-width="6"`) + `<path d="M181 ${y + 86}Q200 ${y + 78} 219 ${y + 86}" fill="none" stroke="${c}" stroke-width="6"/>` }[a.shape] || "";
  }
  const label = (doc, T) => (doc.text ? R(118, 352, 164, 36, 18, "#fffdf8", 'stroke="#d6cdbd" stroke-width="2"') + T(200, 377, doc.text.length > 7 ? 15 : 19, doc.text) : "");
  /** 整個人縮小一點，腳才不會被名牌遮住 */
  const stand = (b) => `<g transform="translate(20 8) scale(.9)">${b}</g>`;
  /** 頭髮分兩層：臉的後面與前面 */
  function hair(k, c) {
    const s = `stroke="${shade(c, -0.35)}" stroke-width="3" stroke-linejoin="round"`, cap = "M102 142Q92 50 200 46 308 50 298 142";
    const back = { _short: D("M100 150Q90 40 200 40 310 40 300 150L290 178H110Z", c, s), _bob: D("M92 150Q84 36 200 36 316 36 308 150L312 210Q292 232 264 222H136Q108 232 88 210Z", c, s), _long: D("M92 150Q84 36 200 36 316 36 308 150L322 296Q290 316 262 300H138Q110 316 78 296Z", c, s), _tail: D("M100 150Q90 40 200 40 310 40 300 150L290 178H110Z", c, s) + D("M292 88Q364 84 350 190 344 236 322 246 326 170 284 128Z", c, s), _bun: circle(122, 50, 34, c, s) + circle(278, 50, 34, c, s) + D("M100 150Q90 40 200 40 310 40 300 150L290 178H110Z", c, s), _curly: [[110, 82], [150, 50], [200, 38], [250, 50], [290, 82], [306, 128], [306, 172], [94, 128], [94, 172], [108, 208], [292, 208]].map(([x, y]) => circle(x, y, 32, c, s)).join(""), _spiky: D("M96 160 72 110 108 112 92 58 138 76 150 22 186 60 214 14 238 62 284 34 280 84 328 76 300 124 326 138 300 166Z", c, s), _bald: "" }[k] || "";
    const front = { _short: D(`${cap}Q280 104 236 98 170 96 146 112 116 124 102 142Z`, c, s), _bob: D(`${cap}L290 118Q200 104 110 118Z`, c, s), _long: D(`${cap}Q292 112 214 84 180 128 102 142Z`, c, s), _tail: D(`${cap}Q280 96 200 92 126 96 102 142Z`, c, s), _bun: D(`${cap}Q262 112 200 78 138 112 102 142Z`, c, s), _curly: [[128, 88], [164, 74], [204, 70], [244, 76], [276, 92]].map(([x, y]) => circle(x, y, 25, c, s)).join(""), _spiky: D("M102 140 110 86 146 118 160 76 196 116 218 74 246 116 276 84 298 140 292 104Q260 52 200 50 130 52 106 104Z", c, s), _bald: "" }[k] || "";
    return { back, front };
  }
  function face(one, skin) {
    const m = { _smile: `<path d="M182 196q18 20 36 0" fill="none" stroke="#7c2d12" stroke-width="5" stroke-linecap="round"/>`, _open: D("M178 192H222Q220 222 200 222T178 192Z", "#a63a3a") + D("M188 212Q200 204 212 212 206 221 200 221T188 212Z", "#f59ea2"), _cat: `<path d="M182 196q9 11 18 0 9 11 18 0" fill="none" stroke="#7c2d12" stroke-width="4.500" stroke-linecap="round"/>`, _calm: `<path d="M186 200H214" stroke="#7c2d12" stroke-width="5" stroke-linecap="round"/>` }[one("mouth")?.shape || "_smile"];
    return eyesOf(one("eye")?.shape || "_dot", 156, 44, 11) + m + circle(130, 186, 14, "#f28b82", 'opacity=".4"') + circle(270, 186, 14, "#f28b82", 'opacity=".4"');
  }
  EXT.combos.doll = ({ one, doc, T }) => {
    const sk = one("skin")?.hex || "#f6d3b5", s = `stroke="${shade(sk, -0.3)}" stroke-width="3" stroke-linejoin="round"`, h = hair(one("hair")?.shape || "_short", one("hcol")?.hex || "#4a3426"), w = one("wear"), c = w?.hex || "#4a90d9", cs = `stroke="${shade(c, -0.3)}" stroke-width="3" stroke-linejoin="round"`, sh = one("shoe")?.hex || "#57534e";
    let b = E(200, 368, 92, 11, "#000", 'opacity=".08"') + h.back + R(166, 306, 26, 52, 10, sk, s) + R(208, 306, 26, 52, 10, sk, s) + D("M158 366Q156 344 180 344 196 344 194 366ZM206 366Q204 344 220 344 244 344 242 366Z", sh, `stroke="${shade(sh, -0.3)}" stroke-width="2.500"`);
    b += D("M148 252 116 300Q110 316 124 316 134 316 160 280ZM252 252 284 300Q290 316 276 316 266 316 240 280Z", sk, s);
    b += { _dress: D("M156 236H244L282 334Q200 354 118 334Z", c, cs) + `<path d="M128 316Q200 334 272 316" fill="none" stroke="#fff" stroke-width="6"/>`, _over: D("M156 236H244L250 324H150Z", "#fdf6e3", 'stroke="#d6cdbd" stroke-width="3"') + D("M168 268H232L254 334H146Z", c, cs) + `<path d="M172 270 164 236M228 270 236 236" stroke="${c}" stroke-width="10"/>` + R(180, 282, 40, 24, 4, shade(c, -0.12)), _hood: D("M150 236H250L258 322H142Z", c, cs) + D("M150 236Q200 270 250 236 240 254 200 260 160 254 150 236Z", shade(c, -0.15)) + R(172, 286, 56, 26, 8, shade(c, -0.1)) + R(152, 320, 96, 16, 4, "#4b5563"), _kimono: D("M150 236H250L262 334H138Z", c, cs) + D("M176 236 200 276 224 236H236L200 296 164 236Z", "#fffdf7") + R(144, 282, 112, 24, 3, "#c0413b") }[w?.shape || "_hood"];
    b += E(200, 146, 102, 92, sk, s) + face(one, sk) + h.front + accOf(one("acc"), 62);
    return stand(b) + label(doc, T);
  };
  EXT.combos.face = ({ one, doc, T }) => {
    const sk = one("skin")?.hex || "#f6d3b5", hc = one("hcol")?.hex || "#4a3426", s = `stroke="${shade(sk, -0.3)}" stroke-width="3"`, h = hair(one("hair")?.shape || "_short", hc), bg = one("bg")?.hex || "#bfe0f5", c = one("wear")?.hex || "#4a90d9", be = one("beard")?.shape;
    const clip = `<defs><clipPath id="fc"><circle cx="200" cy="196" r="172"/></clipPath></defs>`;
    return clip + circle(200, 14, 11, "none", 'stroke="#a8a29e" stroke-width="5"') + circle(200, 196, 178, "#fffdf8", 'stroke="#d6cdbd" stroke-width="3"') + `<g clip-path="url(#fc)">${R(20, 16, 360, 360, 0, bg)}<g transform="translate(0 40)">${h.back}${D("M96 340Q100 244 200 240 300 244 304 340Z", c, `stroke="${shade(c, -0.3)}" stroke-width="3"`)}${R(180, 222, 40, 34, 10, sk)}${E(200, 146, 102, 92, sk, s)}${be === "_full" ? D("M102 160Q110 240 200 242 290 240 298 160 280 200 250 184 200 172 150 184 120 200 102 160Z", hc) : be === "_must" ? D("M200 184Q176 170 158 190 180 198 200 190 220 198 242 190 224 170 200 184Z", hc) : ""}${face(one, sk)}${h.front}${accOf(one("acc"), 62)}</g></g>${label(doc, T)}`;
  };

  // ───────── 刻字印章 ─────────
  const MONO = {
    none: "", heart: `<path d="${P.heart}"/>`, star: `<path d="${P.star}"/>`, bone: `<path d="${P.bone}"/>`, leaf: `<path d="${P.leaf}" transform="rotate(35)"/>`, moon: `<path d="${P.moon}"/>`, cloud: `<path d="${P.cloud}"/>`,
    paw: `<ellipse cy=".38" rx=".58" ry=".48"/><ellipse cx="-.7" cy="-.12" rx=".2" ry=".28"/><ellipse cx="-.27" cy="-.6" rx=".2" ry=".28"/><ellipse cx=".27" cy="-.6" rx=".2" ry=".28"/><ellipse cx=".7" cy="-.12" rx=".2" ry=".28"/>`,
    cat: `<path d="M-.8-.95-.25-.55H.25L.8-.95.88.1Q.7.85 0 .85T-.88.1Z"/>`, flower: petals(5, 0.55, 0.36, "currentColor", ""), book: `<path d="M-1-.6Q-.5-.85-.06-.6V.7Q-.5.45-1 .7ZM1-.6Q.5-.85.06-.6V.7Q.5.45 1 .7Z"/>`, mountain: `<path d="M-1 .7-.3-.6.05 0 .35-.35 1 .7Z"/>`,
  };
  K.MONO = MONO;
  const em = (s) => [...s].reduce((n, ch) => n + (/[\u2e80-\uffff]/.test(ch) ? 1 : 0.62), 0);
  const stampLines = (doc) => { const t = (doc.text || "").trim(); return (doc.seal && t && !/\n/.test(t) ? t + "印" : t).split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 3); };
  function stampLayout(cfg, doc) {
    const z = find(cfg.sizes, doc.size) || cfg.sizes[0], k = 250 / Math.max(z.w, z.h), w = z.w * k, h = z.h * k, round = cfg.shape === "round", lines = stampLines(doc);
    const pad = doc.frame === "none" ? 0.05 : doc.frame === "double" ? 0.14 : 0.1, m = Math.min(w, h) * (round ? 0.19 : pad);
    let box = { x: -w / 2 + m, y: -h / 2 + m, w: w - 2 * m, h: h - 2 * m }, icon = null, sub = null;
    if (doc.sub) { const s = Math.min(box.h * 0.16, box.w / em(doc.sub)); sub = { s, y: box.y + box.h - s / 2 }; box = { ...box, h: box.h - s * 1.35 }; }
    if (doc.icon && doc.icon !== "none") { if (!lines.length) icon = { x: 0, y: box.y + box.h / 2, r: Math.min(box.w, box.h) * 0.44 }; else if (box.w > box.h * 1.6) { const r = box.h * (doc.icon === "photo" ? 0.2 + 0.28 * (doc.photo?.size ?? 0.6) : 0.36); icon = { x: box.x + r, y: box.y + box.h / 2, r }; box = { ...box, x: box.x + r * 2.3, w: box.w - r * 2.3 }; } else { const r = box.h * (doc.icon === "photo" ? 0.16 + 0.22 * (doc.photo?.size ?? 0.6) : 0.22); icon = { x: 0, y: box.y + r, r }; box = { ...box, y: box.y + r * 2.25, h: box.h - r * 2.25 }; } }
    // 直排：由右到左、由上到下，字撐滿格子；四個字排成兩行兩列
    const glyphs = [];
    if (doc.dir === "v" && lines.length) {
      let cols = lines.map((l) => [...l]);
      if (cols.length === 1 && cols[0].length >= 4 && box.w > box.h * 0.6) { const a = cols[0], n = Math.ceil(a.length / 2); cols = [a.slice(0, n), a.slice(n)]; }
      const cw = box.w / cols.length;
      cols.forEach((c, i) => c.forEach((g, j) => { const ch = box.h / c.length, s = Math.min(cw, ch), ex = Math.min(cw / s, 1.5), ey = Math.min(ch / s, 1.5); glyphs.push({ g, x: box.x + box.w - cw * (i + 0.5), y: box.y + ch * (j + 0.5), s: s * 0.96, ex, ey }); }));
    } else if (lines.length) { const s = Math.min(box.w / Math.max(...lines.map(em)), (box.h / lines.length) * 0.92); lines.forEach((l, i) => glyphs.push({ g: l, x: box.x + box.w / 2, y: box.y + box.h / 2 + (i - (lines.length - 1) / 2) * s * 1.1, s, ex: 1, ey: 1 })); }
    return { z, k, w, h, round, glyphs, icon, sub, minMm: Math.min(...glyphs.map((g) => g.s / k), sub ? sub.s / k : Infinity) };
  }
  EXT.modes.stamp = {
    empty: (c) => ({ mode: "stamp", text: "", sub: "", font: c.fonts[0], frame: c.frames[0], icon: "none", dir: c.dir || "h", inv: false, seal: false, ink: c.inks[0].id, size: c.sizes[0].id, handle: c.handles[0].id }),
    svg(cfg, doc, o) {
      const L = stampLayout(cfg, doc), ink = find(cfg.inks, doc.ink)?.hex || "#c0322b", hd = find(cfg.handles, doc.handle)?.hex || "#b98654", fg = doc.inv ? "#fffdf8" : ink, sw = Math.min(L.w, L.h) * 0.032, f = doc.frame, ff = FONT[doc.font] || FONT.serif;
      const shape = (g, more) => (L.round ? `<circle r="${f1(L.w / 2 - g)}" ${more}/>` : `<rect x="${f1(-L.w / 2 + g)}" y="${f1(-L.h / 2 + g)}" width="${f1(L.w - 2 * g)}" height="${f1(L.h - 2 * g)}" rx="${f === "soft" ? Math.min(L.w, L.h) * 0.16 : 3}" ${more}/>`);
      const line = `fill="none" stroke="${fg}" stroke-width="${f1(sw)}"`;
      let b = doc.inv ? shape(0, `fill="${ink}"`) : "";
      if (f === "single" || f === "soft") b += shape(doc.inv ? sw * 1.6 : sw / 2, line);
      if (f === "double") b += shape(doc.inv ? sw * 1.6 : sw / 2, line) + shape((doc.inv ? sw * 1.6 : sw / 2) + sw * 1.8, `fill="none" stroke="${fg}" stroke-width="${f1(sw * 0.45)}"`);
      if (f === "dash") b += shape(doc.inv ? sw * 1.6 : sw / 2, `${line} stroke-dasharray="${f1(sw * 2.6)} ${f1(sw * 1.4)}"`);
      if (L.icon && doc.icon === "photo" && doc.photo) {
        // 上傳的圖已轉成單色透明圖，這裡用濾鏡換成墨色
        const q = doc.photo, k = (2 * L.icon.r) / Math.max(q.w, q.h), u = o.maskUrl || (window.__fileUrl ? window.__fileUrl(q.mask) : `/files/${q.mask}`), id = `ik${fg.slice(1)}`;
        b += `<defs><filter id="${id}" color-interpolation-filters="sRGB"><feFlood flood-color="${fg}"/><feComposite in2="SourceAlpha" operator="in"/></filter></defs><image href="${esc(u)}" x="${f1(L.icon.x - (q.w * k) / 2)}" y="${f1(L.icon.y - (q.h * k) / 2)}" width="${f1(q.w * k)}" height="${f1(q.h * k)}" filter="url(#${id})"/>`;
      } else if (L.icon) b += `<g transform="translate(${f1(L.icon.x)} ${f1(L.icon.y)}) scale(${f1(L.icon.r)})" fill="${fg}" color="${fg}">${MONO[doc.icon] || ""}</g>`;
      b += L.glyphs.map((g) => `<text transform="translate(${f1(g.x)} ${f1(g.y)}) scale(${f1(g.ex * 10) / 10} ${f1(g.ey * 10) / 10})" font-size="${f1(g.s)}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${fg}" font-family="${ff}">${esc(g.g)}</text>`).join("");
      if (L.sub) b += `<text x="0" y="${f1(L.sub.y)}" font-size="${f1(L.sub.s)}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${fg}" font-family="${ff}">${esc(doc.sub)}</text>`;
      const none = !L.glyphs.length && !L.icon && o.edit ? `<text x="200" y="165" text-anchor="middle" font-size="16" fill="#78716c" font-family="${FONT.sans}">輸入文字或選擇圖案</text>` : "";
      // 下方：印章本體（側面）
      const bw = 90, bh = 12;
      return svgWrap(400, 400, `${R(20, 12, 360, 300, 10, "#fffdf8", 'stroke="#e7dfd1" stroke-width="2"')}<g transform="translate(200 162)">${b}</g>${none}<g transform="translate(200 352)">${D("M-20-18C-34-44 34-44 20-18L26 12H-26Z", hd, `stroke="${shade(hd, -0.3)}" stroke-width="2"`)}${R(-bw / 2, 10, bw, bh, 3, shade(hd, -0.12), `stroke="${shade(hd, -0.35)}" stroke-width="2"`)}${R(-bw / 2 + 3, 22, bw - 6, 8, 1, ink)}</g><text x="262" y="372" font-size="14" fill="#78716c" font-family="${FONT.sans}">${L.z.w} × ${L.z.h} mm</text>`, o.attrs);
    },
    price(cfg, doc, base) {
      const issues = [], L = stampLayout(cfg, doc), n = [...(doc.text || "").replace(/\s/g, "")].length;
      if (!n && (!doc.icon || doc.icon === "none")) issues.push({ level: "error", code: "empty", message: "請輸入文字或選擇圖案。" });
      if (n > cfg.maxText) issues.push({ level: "error", message: `文字最多 ${cfg.maxText} 字。` });
      if (L.minMm < 1.8) issues.push({ level: "error", message: "文字過小，無法清楚刻印；請減少字數、縮小圖片或選擇較大的尺寸。" });
      else if (L.minMm < 2.6) issues.push({ level: "warning", message: "文字偏小，筆畫多的字可能不清楚，建議選擇較大的尺寸。" });
      return { price: base + (L.z.price || 0) + (find(cfg.handles, doc.handle)?.price || 0), issues };
    },
    sheet(cfg, doc) {
      const L = stampLayout(cfg, doc), F = { sans: "黑體", serif: "明體", round: "圓體", hand: "楷體", abril: "Abril Fatface", pacifico: "Pacifico" }, FR = { none: "無框", single: "單框", double: "雙框", soft: "圓角框", dash: "虛線框" };
      return { rows: [[`印面 ${L.z.w} × ${L.z.h} mm`, find(cfg.inks, doc.ink)?.hex, 1], [`握柄：${find(cfg.handles, doc.handle)?.name}`, find(cfg.handles, doc.handle)?.hex, 1]], notes: [`文字：${stampLines(doc).join("／") || "無"}${doc.sub ? `；小字：${doc.sub}` : ""}`, `字體 ${F[doc.font]}、${doc.dir === "v" ? "直排（由右至左）" : "橫排"}、${FR[doc.frame]}、${doc.inv ? "陰刻（字為白色）" : "陽刻（字為色）"}`, ...(doc.icon === "photo" ? ["圖案：買家上傳之圖片（已轉為單色）。"] : []), "雕刻時請左右反轉；示意圖為蓋印後的樣子。"] };
    },
  };

  // ───────── 編織圖樣 ─────────
  const PAT = {
    stripe: ["條紋", (x, y, s) => Math.floor(x / s)], diag: ["斜紋", (x, y, s) => Math.floor((x + y) / s)], chevron: ["人字紋", (x, y, s, h) => Math.floor((x + Math.abs(y - h)) / s)],
    diamond: ["菱形", (x, y, s, h) => { const p = Math.max(6, s * 4); return Math.floor((Math.abs(((x % p) + p) % p - p / 2) + Math.abs(y - h)) / s); }], wave: ["波浪", (x, y, s) => Math.floor((x + 1.8 * Math.sin(y * 0.9)) / s + 40)],
    check: ["棋盤格", (x, y, s) => Math.floor(x / s) + Math.floor(y / s)], plaid: ["格紋", (x, y, s) => Math.floor(((x + y) % 2 ? x : y) / s)], block: ["色塊", (x, y, s, h, n, C) => Math.floor((x / C) * n)],
  };
  K.PAT = PAT;
  const dims = (cfg, doc) => { const z = find(cfg.sizes, doc.size) || cfg.sizes[0]; return { z, C: cfg.cols, Rr: cfg.rows }; };
  const weaveIdx = (cfg, doc) => { const { C, Rr } = dims(cfg, doc), f = PAT[doc.pattern][1], n = doc.colors.length, out = []; for (let y = 0; y < Rr; y++) for (let x = 0; x < C; x++) out.push(((f(x, y, doc.scale, (Rr - 1) / 2, n, C) % n) + n) % n); return out; };
  function weaveSvg(cfg, doc, o) {
    const { C, Rr } = dims(cfg, doc), hex = (i) => cfg.palette[doc.colors[i]]?.hex || "#ccc", id = weaveIdx(cfg, doc);
    let b = "";
    if (cfg.art === "bracelet") {
      const s = 290 / C, X = 55, Y = 200 - (Rr * s * 1.15) / 2, H = Rr * s * 1.15;
      for (const [x0, dir] of [[X, -1], [X + 290, 1]]) b += doc.colors.map((_, i) => `<path d="M${x0} ${f1(Y + (H * (i + 0.5)) / doc.colors.length)}Q${x0 + dir * 22} 200 ${x0 + dir * 30} 200T${x0 + dir * 50} ${f1(200 + (i - (doc.colors.length - 1) / 2) * 9)}" fill="none" stroke="${hex(i)}" stroke-width="4" stroke-linecap="round"/>`).join("") + circle(x0 + dir * 28, 200, 7, hex(0), `stroke="${shade(hex(0), -0.3)}" stroke-width="1.500"`);
      b += id.map((v, k) => { const x = k % C, y = Math.floor(k / C); return `<ellipse cx="${f1(X + (x + 0.5) * s)}" cy="${f1(Y + (y + 0.5) * s * 1.15)}" rx="${f1(s * 0.62)}" ry="${f1(s * 0.44)}" fill="${hex(v)}" stroke="${shade(hex(v), -0.22)}" stroke-width=".8" transform="rotate(${y % 2 ? 32 : -32} ${f1(X + (x + 0.5) * s)} ${f1(Y + (y + 0.5) * s * 1.15)})"/>`; }).join("");
      return svgWrap(400, 400, b, o.attrs);
    }
    const scarf = cfg.art === "scarf", s = scarf ? 330 / C : 350 / C, w = C * s, h = Rr * s * (scarf ? 1 : 1), X = 200 - w / 2, Y = 200 - h / 2;
    for (let y = 0; y < Rr; y++) for (const [x0, dir, c] of [[X, -1, id[y * C]], [X + w, 1, id[y * C + C - 1]]]) if (y % 2 === 0) b += `<path d="M${f1(x0)} ${f1(Y + (y + 1) * s)}q${dir * 8} ${y % 4 ? 3 : -3} ${dir * 20} 1" fill="none" stroke="${hex(c)}" stroke-width="${f1(s * 0.7)}" stroke-linecap="round"/>`;
    b += R(f1(X), f1(Y), f1(w), f1(h), 2, shade(hex(0), -0.25));
    b += id.map((v, k) => { const x = X + (k % C) * s, y = Y + Math.floor(k / C) * s, c = hex(v); return scarf ? `<path d="M${f1(x + s * 0.08)} ${f1(y + s * 0.1)}L${f1(x + s * 0.92)} ${f1(y + s * 0.32)}M${f1(x + s * 0.08)} ${f1(y + s * 0.9)}L${f1(x + s * 0.92)} ${f1(y + s * 0.62)}" stroke="${c}" stroke-width="${f1(s * 0.46)}" stroke-linecap="round"/>` : `<rect x="${f1(x + 0.4)}" y="${f1(y + 0.4)}" width="${f1(s - 0.8)}" height="${f1(s - 0.8)}" rx="${f1(s * 0.28)}" fill="${(k + Math.floor(k / C)) % 2 ? c : shade(c, -0.1)}"/>`; }).join("");
    return svgWrap(400, 400, b, o.attrs);
  }
  EXT.modes.weave = {
    empty: (c) => ({ mode: "weave", pattern: c.patterns[0], colors: [...c.start], scale: c.scale || 2, size: c.sizes[0].id }),
    svg: weaveSvg,
    price(cfg, doc, base) { const { z } = dims(cfg, doc); return { price: base + (z.price || 0) + Math.max(0, doc.colors.length - cfg.free) * cfg.colorPrice, issues: new Set(doc.colors).size < 2 ? [{ level: "warning", message: "目前僅使用一種顏色，看不出織紋。" }] : [] }; },
    sheet(cfg, doc) {
      const { z } = dims(cfg, doc), id = weaveIdx(cfg, doc), n = new Map();
      id.forEach((v) => n.set(doc.colors[v], (n.get(doc.colors[v]) || 0) + 1));
      return { rows: [...n].sort((a, b) => b[1] - a[1]).map(([c, q]) => [`${cfg.palette[c].name}（約 ${Math.round((q / id.length) * 100)}%）`, cfg.palette[c].hex, `${Math.max(1, Math.ceil((q / id.length) * z.yarn * 1.1))} ${cfg.unit}`]), notes: [`尺寸：${z.name}；織法：${PAT[doc.pattern][0]}，圖樣大小 ${doc.scale}`, `排色順序：${doc.colors.map((c) => cfg.palette[c].name).join(" → ")}`, "用量已含一成耗損，實際請依廠商線材調整。"] };
    },
  };

  // ═════════ 第三批：現有做法的更多商品 ═════════
  const stroke = (c, w = 1.2) => `stroke="${shade(c, -0.3)}" stroke-width="${w}" stroke-linejoin="round"`;
  const mirrorZone = (z, r) => R(z.x, z.y, z.w, z.h, r, "#dcebf3", 'stroke="#94a3b8" stroke-width="1"') + `<path d="M${z.x + z.w * 0.15} ${z.y + z.h * 0.5}L${z.x + z.w * 0.5} ${z.y + z.h * 0.12}M${z.x + z.w * 0.2} ${z.y + z.h * 0.72}L${z.x + z.w * 0.7} ${z.y + z.h * 0.18}" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>`;
  Object.assign(EXT.bases, {
    hairclip: (cfg, c) => R(6, 12, cfg.w - 12, cfg.h - 24, (cfg.h - 24) / 2, c, stroke(c)) + R(11, 17, cfg.w - 22, 4, 2, "#fff", 'opacity=".45"') + R(cfg.w - 22, cfg.h / 2 - 3, 20, 6, 3, "#c0c0c0", 'stroke="#8a8f96" stroke-width=".6"'),
    woodframe: (cfg, c) => { const z = cfg.zones[0]; return R(4, 4, cfg.w - 8, cfg.h - 8, 5, c, stroke(c)) + `<path d="M4 4 ${z.x} ${z.y}M${cfg.w - 4} 4 ${z.x + z.w} ${z.y}M4 ${cfg.h - 4} ${z.x} ${z.y + z.h}M${cfg.w - 4} ${cfg.h - 4} ${z.x + z.w} ${z.y + z.h}" stroke="${shade(c, -0.2)}" stroke-width=".8"/>` + R(z.x, z.y, z.w, z.h, 1.5, "#eaf1f8", 'stroke="#94a3b8"') + D(`M${z.x + 4} ${z.y + z.h - 3}l${z.w * 0.3}-${z.h * 0.42} ${z.w * 0.2} ${z.h * 0.22} ${z.w * 0.15}-${z.h * 0.14} ${z.w * 0.26} ${z.h * 0.34}Z`, "#b7c7d9") + `<text x="${z.x + z.w / 2}" y="${z.y + 12}" font-size="7" text-anchor="middle" fill="#64748b" font-family="${FONT.sans}">放入您的照片</text>`; },
    mirror: (cfg, c) => D(`M${cfg.w * 0.32} ${cfg.h - 5}L${cfg.w * 0.42} ${cfg.h - 26}H${cfg.w * 0.58}L${cfg.w * 0.68} ${cfg.h - 5}Z`, shade(c, -0.15), stroke(c)) + R(5, 5, cfg.w - 10, cfg.h - 28, 34, c, stroke(c)) + mirrorZone(cfg.zones[0], 18),
    pencup: (cfg, c) => ["#f7c948", "#4a90d9", "#e5484d"].map((k, i) => `<g transform="translate(${cfg.w * (0.32 + i * 0.18)} 34) rotate(${(i - 1) * 9})">${R(-3.5, -24, 7, 40, 1, k)}${D("M-3.500-24 0-33 3.500-24Z", "#f3dfbf")}</g>`).join("") + D(`M8 34H${cfg.w - 8}L${cfg.w - 13} ${cfg.h - 8}Q${cfg.w / 2} ${cfg.h + 1} 13 ${cfg.h - 8}Z`, c, stroke(c)) + E(cfg.w / 2, 34, cfg.w / 2 - 8, 6, shade(c, -0.25)),
    magnetboard: (cfg, c) => R(4, 4, cfg.w - 8, cfg.h - 8, 8, c, stroke(c, 2)) + R(9, 9, cfg.w - 18, cfg.h - 18, 5, "none", `stroke="${shade(c, 0.4)}" stroke-width="1"`),
  });

  Object.assign(EXT.recolors, {
    petbed: ({ E: A, F: f }) => A("rim", "M200 86C316 86 372 134 372 214 372 300 300 330 200 330S28 300 28 214C28 134 84 86 200 86Z") + A("inner", "M200 128C284 128 322 160 322 206 322 246 278 262 200 262S78 246 78 206C78 160 116 128 200 128Z") + A("cushion", "M200 176C262 176 300 192 300 216 300 240 262 254 200 254S100 240 100 216C100 192 138 176 200 176Z") + A("front", "M112 262Q200 288 288 262 300 292 280 318 200 338 120 318 100 292 112 262Z") + `<g transform="translate(200 300) scale(15)" fill="${dark(f("front").hex) ? "#fff" : shade(f("front").hex, -0.45)}" pointer-events="none">${MONO.paw}</g>`,
    watch: ({ E: A, F: f, doc }) => { const s = f("stitch").hex; return A("top", "M158 20Q158 8 170 8H230Q242 8 242 20L250 128H150Z") + A("bottom", "M150 250H250L242 366Q240 376 228 376H172Q160 376 158 366Z") + `<path d="M168 22 160 122M232 22 240 122M160 256 168 362M240 256 232 362" stroke="${s}" stroke-width="2.200" stroke-dasharray="6 4" fill="none" pointer-events="none"/>` + [292, 312, 332].map((y) => circle(200, y, 4, shade(f("bottom").hex, -0.5))).join("") + A("buckle", "M160 4H240V30H228V16H172V30H160Z") + `<rect x="138" y="118" width="124" height="142" rx="34" fill="#292524"/><rect x="148" y="128" width="104" height="122" rx="26" fill="#1c2733"/><text x="200" y="200" text-anchor="middle" font-size="30" font-weight="700" fill="#fff" font-family="${FONT.sans}">10:09</text>` + (doc.text ? `<text x="200" y="74" text-anchor="middle" font-size="22" font-weight="700" letter-spacing="2" fill="${shade(f("top").hex, dark(f("top").hex) ? 0.55 : -0.5)}" font-family="Georgia,serif" pointer-events="none">${esc(doc.text)}</text>` : ""); },
    wallet: ({ E: A, F: f, doc }) => { const s = f("stitch").hex, h = f("front").hex; return A("back", "M52 76Q52 62 66 62H334Q348 62 348 76V120H52Z") + A("front", "M44 98H356V300Q356 316 340 316H60Q44 316 44 300Z") + A("pocket", "M44 206H214V316H60Q44 316 44 300Z") + `<path d="M54 108V298Q54 306 62 306H338Q346 306 346 298V108" fill="none" stroke="${s}" stroke-width="2.400" stroke-dasharray="7 5" pointer-events="none"/><path d="M54 214H206V306" fill="none" stroke="${s}" stroke-width="2.400" stroke-dasharray="7 5" pointer-events="none"/>` + A("clasp", "M296 176H356V222H296Q278 222 278 199T296 176Z") + circle(298, 199, 9, "#d4a52a", 'stroke="#8a6a1a" stroke-width="1.500" pointer-events="none"') + (doc.text ? `<text x="130" y="272" text-anchor="middle" font-size="32" font-weight="700" letter-spacing="4" fill="${shade(f("pocket").hex, dark(f("pocket").hex) ? 0.55 : -0.5)}" font-family="Georgia,serif" pointer-events="none">${esc(doc.text)}</text>` : ""); },
    cap: ({ E: A, F: f, doc }) => A("crown", "M76 222Q70 74 200 70 330 74 324 222 200 196 76 222Z") + A("panel", "M130 206Q132 82 200 72 268 82 270 206 200 194 130 206Z") + A("brim", "M76 222Q200 192 324 222 372 250 366 280 280 250 200 250T34 280Q28 250 76 222Z") + A("button", "M186 72Q186 60 200 60T214 72Q200 80 186 72Z") + `<path d="M78 214Q200 184 322 214" fill="none" stroke="${shade(f("crown").hex, -0.35)}" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"/><path d="M60 254Q200 214 340 254" fill="none" stroke="${shade(f("brim").hex, -0.3)}" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"/>` + (doc.text ? `<text x="200" y="164" text-anchor="middle" font-size="${doc.text.length > 3 ? 34 : 50}" font-weight="900" fill="${dark(f("panel").hex) ? "#fff" : "#292524"}" font-family="Georgia,serif" pointer-events="none">${esc(doc.text)}</text>` : ""),
  });

  Object.assign(EXT.combos, {
    soap({ one, many, doc, T }) {
      const c = one("base")?.hex || "#f7ecd6", c2 = one("swirl"), sh = one("shape")?.shape || "_rect", deco = many("deco"), wrap = one("wrap");
      const d = { _rect: "M80 130Q80 104 106 104H294Q320 104 320 130V262Q320 288 294 288H106Q80 288 80 262Z", _round: "M200 86A110 110 0 1 0 200 306 110 110 0 1 0 200 86Z", _heart: "M200 312C60 226 74 96 148 96 184 96 200 124 200 140 200 124 216 96 252 96 326 96 340 226 200 312Z", _paw: "M200 312C120 330 96 262 138 226 78 214 82 140 118 140 138 140 148 158 150 176 134 110 158 78 180 82 200 86 202 118 200 140 198 118 200 86 220 82 242 78 266 110 250 176 252 158 262 140 282 140 318 140 322 214 262 226 304 262 280 330 200 312Z" }[sh];
      let b = `<defs><clipPath id="sp"><path d="${d}"/></clipPath></defs>` + `<path d="${d}" transform="translate(0 14)" fill="${shade(c, -0.25)}"/>` + D(d, c, stroke(c, 2.5));
      if (c2 && c2.shape !== "_none") b += `<g clip-path="url(#sp)" fill="none" stroke="${c2.hex}" stroke-width="20" stroke-linecap="round" opacity=".8"><path d="M50 170Q120 110 200 170T360 160M50 240Q130 190 210 244T360 230"/></g>`;
      b += deco.map((x, i) => put(K.art(x.shape, x.hex), [140, 262, 200, 158, 244][i % 5], [150, 158, 128, 178, 132][i % 5], 15, i * 30)).join("");
      if (wrap && wrap.shape !== "_none") b += R(66, 190, 268, 74, 3, wrap.hex, stroke(wrap.hex, 2));
      const t = doc.text || "手工皂";
      return b + R(136, 200, 128, 54, 4, "#fffdf8", 'stroke="#d6cdbd"') + T(200, 226, t.length > 6 ? 14 : 19, t) + `<text x="200" y="244" text-anchor="middle" font-size="11" fill="#78716c" font-family="${FONT.sans}">${esc(many("scent").map((x) => x.name).join("＋"))}</text>`;
    },
    stone({ one, many, doc, T }) {
      const c = one("color")?.hex || "#f4f1ea", sh = one("shape")?.shape || "cloud", y = 306 - 104 * (sh === "cloud" ? 0.5 : 0.88), tray = one("tray"), bottle = many("scent")[0];
      return E(170, 334, 130, 18, tray?.hex || "#c99763", stroke(tray?.hex || "#c99763", 2)) + E(170, 328, 130, 16, shade(tray?.hex || "#c99763", 0.15)) + put(K.art(sh, shade(c, -0.2)), 170, y + 10, 104) + put(K.art(sh, c), 170, y, 104) + (doc.text ? T(170, sh === "cloud" ? y + 8 : y + 74, doc.text.length > 5 ? 18 : 26, doc.text, shade(c, -0.6)) : "") + many("deco").map((x, i) => put(K.art(x.shape, x.hex), 96 + i * 50, 324, 16, i * 40)).join("") + `<g transform="translate(330 270)">${R(-13, -62, 26, 24, 4, "#292524")}${R(-26, -38, 52, 82, 9, "#a8622d", 'stroke="#6b3d1a" stroke-width="2"')}${R(-22, -14, 44, 38, 2, "#fffdf8")}<text x="0" y="9" text-anchor="middle" font-size="12" font-weight="700" fill="#44403c" font-family="${FONT.sans}">${esc(bottle?.name || "精油")}</text></g>`;
    },
    succulent({ one, many, doc, T }) {
      const c = one("pot")?.hex || "#c4774d", sh = one("pot")?.shape, plants = many("plants"), n = plants.length;
      const top = one("top")?.hex || "#ead9b8", pos = { 1: [200], 2: [150, 250], 3: [122, 200, 278], 4: [104, 168, 232, 296], 5: [96, 148, 200, 252, 304] }[n] || [];
      const plant = (p, x) => (p.shape === "rosette" ? put(K.art("rosette", p.hex), x, 166, 40) : put(K.art(p.shape, p.hex), x, 144, 46));
      let b = E(200, 352, 130, 14, "#000", 'opacity=".08"') + E(200, 194, 142, 26, shade(c, -0.25)) + E(200, 192, 130, 20, top) + plants.map((p, i) => plant(p, pos[i])).join("") + many("deco").map((x, i) => put(K.art(x.shape, x.hex), [92, 306, 176, 236][i % 4], [190, 190, 206, 206][i % 4], 19)).join("");
      b += D(sh === "_box" ? "M58 196Q200 232 342 196V336Q342 350 328 350H72Q58 350 58 336Z" : "M58 196Q200 232 342 196L308 338Q200 362 92 338Z", c, stroke(c, 2.5));
      return b + (doc.text ? R(138, 262, 124, 42, 5, "#fffdf8", 'stroke="#d6cdbd"') + T(200, 290, doc.text.length > 6 ? 14 : 19, doc.text) : "");
    },
  });
})();
