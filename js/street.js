// 小鎮的店、路燈、攤位、噴水池怎麼畫（精緻像素版）。2026-12-01 主畫面改成階梯小鎮（homescene.js），這裡只留畫東西的函式；
// 舊的橫向街景（drawStreet）和小鎮頁一起拿掉了，要找回看 tag sudoku-before-stairs-town。
// 每樣東西都畫在「地面 y＝PG」上：先 TownArt.begin(calm) 清光源，再 TownArt.at(g, x, y, fn) 把原點移到要放的地方（地面落在 y）。
(function (root) {
  'use strict';
  const PG = 52, INK = '#1c1418';
  const NIGHT = ['#2e2c44', '#3e3854', '#4e4260', '#6a5468', '#94686a', '#b8806a'];
  const MORN = ['#5a90c0', '#6a9cc8', '#86b0d0', '#a8c4d0', '#d8d0b8', '#f0c890'];
  const ICON = { bread: ['.OOO.', 'OYYYO', 'OYLYO', '.OOO.'], clock: ['.OOO.', 'OWOWO', 'OWOOO', '.OOO.'], tool: ['OO...', 'OWO..', '.OWO.', '..OO.'] };
  const PL = [
    { x: 6, w: 32, h: 25, wall: '#d4a478', wall2: '#b0845a', roof: '#c4503e', roofD: '#8e3226', awn: '#e8604c', chim: true, goods: 'bread', sign: 'bread' },
    { x: 46, w: 26, h: 35, wall: '#b4b0a0', wall2: '#8e8a7a', roof: '#4a6c90', roofD: '#2e4462', awn: '#3c92d0', clock: true, goods: 'clock', sign: 'clock' },
    { x: 80, w: 32, h: 27, wall: '#c4ac84', wall2: '#a08a62', roof: '#62984a', roofD: '#3e6a2c', awn: '#62bc52', chim: true, goods: 'tool', sign: 'tool' },
  ];

  let reduce = false;            // 減少動態
  let lights = [], lx = 0, ly = 0; // 光源（畫面座標），最後由 homescene.js 一起疊上去
  const light = (x, y, r, a) => lights.push([x + lx, y + ly, r, a]);
  function begin(calm) { reduce = !!calm; lights = []; lx = ly = 0; }
  // 把 (0, PG) 移到 (x, y) 再畫
  function at(g, x, y, fn) { g.save(); g.translate(x, y - PG); lx = x; ly = y - PG; fn(); lx = ly = 0; g.restore(); }

  const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const grey = (c, f) => f ? c : mix(c, '#8a8898', 0.68);
  function sparkle(g, x, y, t) { const a = t * 8; for (let i = 0; i < 4; i++) { const ang = a + i * Math.PI / 2, r = 6 + Math.sin(t * 10) * 1.5; rect(g, '#ffd84d', x + Math.cos(ang) * r, y + Math.sin(ang) * r, 1, 1); rect(g, '#fff6c0', x + Math.cos(ang + 0.4) * (r - 2), y + Math.sin(ang + 0.4) * (r - 2), 1, 1); } }

  // ---------- 店 ----------
  function pRoof(g, L, f, top) {
    const { x, w } = L;
    for (let r = 0; r < 8; r++) {
      const rw = w + 6 - r * 4; if (rw < 6) break;
      const rx = x - 3 + r * 2, ry = top - 2 - r * 2;
      rect(g, INK, rx - 1, ry - 1, rw + 2, 3);
      rect(g, grey(r % 2 ? L.roof : L.roofD, f), rx, ry, rw, 2);
      rect(g, grey(mix(L.roof, '#fff', 0.25), f), rx, ry, rw, 1);
      for (let k = rx + (r % 2) * 2; k < rx + rw; k += 4) rect(g, grey(L.roofD, f), k, ry + 1, 1, 1);
    }
  }
  function pClock(g, L, f, top, t) {
    const cx = L.x + L.w / 2, cy = top + 7, R = 5;
    for (let dy = -R - 1; dy <= R + 1; dy++) for (let dx = -R - 1; dx <= R + 1; dx++) { const d = dx * dx + dy * dy; if (d <= (R + 1) * (R + 1) + 1) rect(g, d <= R * R ? grey('#f8f0dc', f) : INK, cx + dx, cy + dy, 1, 1); }
    const a1 = (f ? t * 0.5 : -t * 4) - Math.PI / 2, a2 = (f ? t * 0.04 : -t * 0.6) - Math.PI / 2;
    for (let i = 1; i <= 4; i++) rect(g, INK, cx + Math.round(Math.cos(a1) * i), cy + Math.round(Math.sin(a1) * i), 1, 1);
    for (let i = 1; i <= 2; i++) rect(g, '#c43a2a', cx + Math.round(Math.cos(a2) * i), cy + Math.round(Math.sin(a2) * i), 1, 1);
    if (f) light(cx, cy, 9, 0.5);
  }
  function pGoods(g, kind, x, y, f) {
    const c = v => grey(v, f);
    if (kind === 'bread') { [[1, 4], [4, 3], [7, 4]].forEach(([dx, dy]) => { rect(g, c('#8a4a1a'), x + dx, y + dy, 3, 2); rect(g, c('#e8a050'), x + dx, y + dy, 3, 1); }); rect(g, c('#d88a40'), x + 2, y + 1, 6, 2); }
    if (kind === 'clock') { [[1, 1], [6, 2]].forEach(([dx, dy]) => { rect(g, c('#f4ecdc'), x + dx, y + dy, 3, 3); rect(g, INK, x + dx + 1, y + dy + 1, 1, 1); }); rect(g, c('#c8a040'), x + 3, y + 5, 3, 1); }
    if (kind === 'tool') { rect(g, c('#8a8a96'), x + 1, y + 2, 4, 1); rect(g, c('#9a6a40'), x + 3, y + 3, 1, 3); rect(g, c('#c43a2a'), x + 6, y + 1, 2, 2); rect(g, c('#8a8a96'), x + 7, y + 3, 1, 3); }
  }
  // f：修好了、q：店家任務完成（窗台花）
  function pBuilding(g, L, f, q, t, i) {
    const { x, w, h } = L, top = PG - h, c = v => grey(v, f);
    rect(g, 'rgba(0,0,0,.22)', x + 1, PG, w + 2, 2);
    pRoof(g, L, f, top);
    if (L.chim) {
      const cx = x + w - 9; rect(g, INK, cx - 1, top - 14, 6, 12); rect(g, c('#9a5a4a'), cx, top - 13, 4, 11); rect(g, c('#b87060'), cx, top - 13, 4, 1);
      if (f) for (let k = 0; k < 6; k++) { const p = ((reduce ? 0.3 : t * 0.35) + k / 6) % 1, sz = 1 + Math.round(p * 3); rect(g, `rgba(235,232,228,${(0.65 * (1 - p)).toFixed(2)})`, cx + 1 + Math.round(Math.sin(p * 5 + k) * 1.5 + p * 7), top - 15 - Math.round(p * 18), sz, sz); }
    }
    rect(g, INK, x - 1, top - 1, w + 2, h + 1); rect(g, c(L.wall), x, top, w, h);
    g.fillStyle = c(L.wall2); for (let r = 0; r * 4 < h; r++) { g.fillRect(x, top + r * 4 + 3, w, 1); for (let k = (r % 2) * 4; k < w; k += 8) g.fillRect(x + k, top + r * 4, 1, 3); }
    for (let k = 0; k < 7; k++) rect(g, c(mix(L.wall, '#fff', 0.18)), x + (k * 11 + i * 5) % (w - 2) + 1, top + (k * 7) % (h - 4) + 1, 2, 1);
    rect(g, 'rgba(0,0,0,.18)', x, PG - 3, w, 3);
    if (L.clock) pClock(g, L, f, top, t);
    else [x + 4, x + w - 10].forEach(wx => {
      const wy = top + 4; rect(g, INK, wx - 1, wy - 1, 8, 8); rect(g, f ? '#ffd890' : '#363444', wx, wy, 6, 6);
      if (f) { rect(g, '#fff0c0', wx + 1, wy + 1, 2, 2); light(wx + 3, wy + 3, 8, 0.55); } else { rect(g, '#5a5868', wx + 1, wy + 2, 3, 1); rect(g, '#5a5868', wx + 3, wy + 3, 2, 1); }
      rect(g, INK, wx + 3, wy, 1, 6); rect(g, INK, wx, wy + 3, 6, 1);
      if (q) { rect(g, INK, wx - 1, wy + 7, 8, 2); rect(g, '#7a4a2a', wx, wy + 7, 6, 1); ['#e8583a', '#ffd84d', '#e87ab0'].forEach((col, k) => rect(g, col, wx + k * 2, wy + 6, 1, 1)); }
    });
    // 招牌
    const sw = Math.round(Math.sin(t * 2.2 + i * 1.7) * 0.7), sx = x + w / 2 - 4 + sw, sy = PG - 25;
    rect(g, INK, x + w / 2, sy - 2, 1, 2); rect(g, INK, sx - 1, sy - 1, 10, 7); rect(g, f ? '#e0b860' : '#6a6a72', sx, sy, 8, 5); rect(g, f ? '#f4d890' : '#7a7a80', sx, sy, 8, 1);
    ICON[L.sign].forEach((row, r) => [...row].forEach((ch, cc) => { if (ch !== '.') rect(g, ch === 'O' ? INK : f ? { Y: '#c86a20', L: '#ffe0a0', W: '#f4ecdc' }[ch] : '#9a9aa0', sx + 2 + cc, sy + r, 1, 1); }));
    // 遮陽棚（波浪邊）
    const ay = PG - 18;
    for (let k = 0; k < w + 2; k++) { const col = Math.floor(k / 3) % 2 ? '#f4ecdc' : L.awn; rect(g, c(col), x - 1 + k, ay, 1, 3); if (k % 3 !== 2) rect(g, c(col), x - 1 + k, ay + 3, 1, 1); }
    rect(g, INK, x - 1, ay - 1, w + 2, 1); rect(g, 'rgba(0,0,0,.25)', x, ay + 4, w, 2);
    // 櫥窗
    const gx = x + 3, gy = PG - 12; rect(g, INK, gx - 1, gy - 1, 12, 10); rect(g, f ? '#ffe6b0' : '#3a3848', gx, gy, 10, 8); pGoods(g, L.goods, gx, gy, f);
    if (f) { rect(g, 'rgba(255,255,255,.35)', gx + 1, gy, 1, 8); light(gx + 5, gy + 4, 11, 0.5); }
    // 門
    const dx = x + w - 11; rect(g, INK, dx - 1, PG - 12, 8, 12); rect(g, c('#6a3e2a'), dx, PG - 11, 6, 11); rect(g, c('#7e4c34'), dx + 1, PG - 10, 4, 4); rect(g, c('#7e4c34'), dx + 1, PG - 5, 4, 4); rect(g, '#ffd84d', dx + 4, PG - 6, 1, 1);
    if (f) { rect(g, INK, dx + 7, PG - 12, 2, 3); rect(g, '#ffd27a', dx + 7, PG - 11, 2, 1); light(dx + 8, PG - 11, 7, 0.6); }
    else {
      rect(g, '#9a7a5a', dx - 1, PG - 9, 8, 2); rect(g, '#9a7a5a', dx - 1, PG - 4, 8, 2); rect(g, INK, dx - 1, PG - 7, 8, 1);
      for (let k = 0; k < 10; k++) { if ((k * 5 + Math.floor(t * 3) + i) % 3) continue; rect(g, k % 2 ? 'rgba(108,232,188,.9)' : 'rgba(232,122,200,.8)', x + (k * 7 + i * 3) % w, top + (k * 5) % h, 1, 1); }
      rect(g, INK, x + 6, top + 12, 1, 3); rect(g, INK, x + 7, top + 15, 1, 2); rect(g, INK, x + w - 5, top + 14, 1, 3);
    }
    // 鐘錶店沒有窗：任務完成的花放在牆邊
    if (q && L.clock) [x + 1, x + w - 6].forEach(px => { rect(g, INK, px - 1, PG - 5, 7, 5); rect(g, '#7a4a2a', px, PG - 4, 5, 4); ['#e8583a', '#ffd84d', '#e87ab0'].forEach((col, k) => rect(g, col, px + k * 2, PG - 6, 1, 2)); });
  }
  function pLamp(g, x, lit, t) {
    rect(g, INK, x - 1, PG - 24, 3, 24); rect(g, '#4a4656', x, PG - 24, 1, 24); rect(g, INK, x - 3, PG - 27, 7, 4); rect(g, INK, x - 2, PG - 28, 5, 1);
    rect(g, lit ? (Math.floor(t * 4) % 11 ? '#ffd27a' : '#fff0b0') : '#5a5a62', x - 2, PG - 26, 5, 2);
    rect(g, 'rgba(0,0,0,.25)', x - 2, PG, 5, 1);
    if (lit) { light(x, PG - 25, 13, 0.75); light(x, PG + 2, 14, 0.35, true); }
  }
  function pStall(g, x) {
    rect(g, INK, x, PG - 18, 1, 18); rect(g, INK, x + 18, PG - 18, 1, 18);
    for (let k = 0; k < 20; k++) { const col = Math.floor(k / 3) % 2 ? '#f4ecdc' : '#e05048'; rect(g, col, x - 1 + k, PG - 21, 1, 3); if (k % 3 !== 2) rect(g, col, x - 1 + k, PG - 18, 1, 1); }
    rect(g, INK, x - 1, PG - 22, 21, 1); rect(g, INK, x, PG - 8, 19, 8); rect(g, '#a8744a', x + 1, PG - 7, 17, 7); rect(g, '#c08a5a', x + 1, PG - 7, 17, 1);
    ['#e8583a', '#f0c040', '#7ac040', '#e8583a', '#f0a030', '#7ac040', '#e87ab0', '#f0c040'].forEach((col, i) => { rect(g, col, x + 2 + i * 2, PG - 10, 2, 2); rect(g, mix(col, '#fff', 0.5), x + 2 + i * 2, PG - 10, 1, 1); });
  }
  function pFountain(g, px, t) {
    rect(g, INK, px - 1, PG - 6, 24, 6); rect(g, '#9aa6b0', px, PG - 5, 22, 5); rect(g, '#b8c4cc', px, PG - 5, 22, 1); rect(g, '#5fb5e8', px + 2, PG - 4, 18, 2);
    rect(g, INK, px + 9, PG - 15, 4, 10); rect(g, '#9aa6b0', px + 10, PG - 14, 2, 9); rect(g, INK, px + 6, PG - 16, 10, 2); rect(g, '#b8c4cc', px + 7, PG - 16, 8, 1);
    for (let k = 0; k < 6; k++) { const p = (t * 1.2 + k / 6) % 1, side = k % 2 ? 1 : -1; rect(g, '#bfe6fa', px + 11 + side * Math.round(2 + p * 6), PG - 18 + Math.round(p * p * 14 - p * 4), 1, 1); }
  }

  root.TownArt = { PL, PG, INK, NIGHT, MORN, mix, rect, sparkle, begin, at, lights: () => lights, building: pBuilding, lamp: pLamp, stall: pStall, fountain: pFountain };
})(typeof window !== 'undefined' ? window : globalThis);
