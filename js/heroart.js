// 四個角色的像素圖（12×20）。戰鬥畫面（waveui.js）、主畫面與選角、小鎮頁頭（main.js）共用。
// 菲克斯＝三頭身圍巾主角（走路）；火花＝飄著的小火焰、電電＝底下一顆輪子的電池、石頭＝沒有腳用跳的（2026-11-24 煦恩選「甲二 各自的移動方式」，規格＝樣本/夥伴與居民造型.html 的 A2）。
// HeroArt.draw(ctx, id, x, y, { t, calm, tint, shadow, shadowY })：
//   x、y 是 12×20 方框左上角（菲克斯的圍巾尾巴畫在 x-3）。方框上面要留 4 格空間給飄、跳（呼叫處畫布要夠高）。
//   shadow（預設 true）：在 y+20（或 shadowY）畫地上影子。calm 為真：全部不動（火花停在飄起 2 格、輪子不轉、石頭不跳）。
//   tint＝'hurt' 等閃色（戰鬥受傷閃紅）。HeroArt.MOVE 給之後主畫面用。
(function (root) {
  'use strict';
  const INK = '#1c1418';
  const MAP = ['....OOOO....', '..OOHHHHOO..', '.OHHHHHHHHO.', '.OHHHHHHHhO.', '.OHhSSSSHhO.', '.OHSESSESHO.', '..OSSSSSSO..', '..OsSSSSsO..', '.OFFFFFFFFO.', '.OFfFFFFfFO.', '.OCCCCCCCcO.', 'OCOCCCCCCOcO', 'OCOCCCCCCOcO', 'OSOCCCCCcOSO', '..OCCCCCcO..', '..OPPPPPPO..', '..OPPOOPPO..', '..OPPOOPPO..', '..OBBOOBBO..', '..OOOOOOOO..'];
  const CH = { xiu: ['#4a8a94', '#c8884a'], lei: ['#c8aa48', '#6a5a9a'], dun: ['#6a4e3a', '#6a8a5a'], bao: ['#c06a3a', '#a84a3e'] };
  const MOVE = { xiu: 'walk', bao: 'float', lei: 'wheel', dun: 'hop' };
  // 火花（飄）：上半身 15 列＋火焰尾巴
  const FIRE_TOP = ['.....KK.....', '....KYYK....', '...KYRRYK.K.', '..KYRRRRYKYK', '..KYRDDRRYRK', '.KYRDLLDRRYK', '.KYRLLLLLRYK', 'KYRLLLLLLLRK', 'KYRLELLLELRK', 'KYRLELLLELRK', 'KYRLPLLLPLRK', 'KYRLLLKLLLRK', '.KYRLLLLLRYK', '.KDRRLLLRRDK', '..KDRRRRRDK.'];
  const FIRE_FLOAT = [...FIRE_TOP, '...KDRRRDK..', '....KDRDK...', '.....KDK....', '......K.....', '............'];
  // 電電（輪子）：上半身 17 列＋一顆輪子，輪子兩格交替轉
  const ZAP_TOP = ['.....K......', '....KZK.....', '.....K......', '...KKKKKK...', '..KMMMMMMK..', '..KMKKKKMK..', '.KYYYYYYYYK.', '.KYYYYYYYYK.', '.KYEYYYYEYK.', '.KYEYYYYEYK.', '.KYPYKKYPYK.', '..KKKKKKKK..', '.KVVVZVVVVK.', 'KVKVZZVVVKVK', 'KVKVVZZVVKVK', '..KVVVZVVK..', '..KVVVVVVK..'];
  const ZAP_WHEEL = [...ZAP_TOP, '...KKKKKK...', '..KMKMMKMK..', '...KKKKKK...'];
  const ZAP_WHEEL2 = [...ZAP_WHEEL.slice(0, 18), '..KKMKKMKK..', ZAP_WHEEL[19]];
  // 石頭（跳）：沒有腳
  const ROCK_SIT = ['............', '............', '............', '............', '............', '...KKKKKK...', '..KGGGGGLK..', '.KGmmGGGGLK.', '.KGmGGGGGGK.', 'KGGGGGGGGGGK', 'KGGEGGGGEGGK', 'KGGEGGGGEGGK', 'KGgPGGGGPgGK', 'KGGGGKKGGGGK', 'KGGGGGGGGGGK', 'LKGGGGgGGGKL', 'KGGGGGGGGGGK', 'KGgGGGGGGgGK', '.KGGGGGGGGK.', '..KKKKKKKK..'];
  const PART = {
    bao: { map: FIRE_FLOAT, p: { K: INK, Y: '#ffd84d', R: '#f08a2a', D: '#c8402a', L: '#fff0a0', E: INK, P: '#ff9a7a' } },
    lei: { map: ZAP_WHEEL, map2: ZAP_WHEEL2, p: { K: INK, Z: '#ffe066', M: '#a8b0bc', Y: '#f2d13a', E: INK, P: '#ff9aa8', V: '#8a4fd0' } },
    dun: { map: ROCK_SIT, p: { K: INK, G: '#8a9099', L: '#c0c8d0', m: '#5aa04a', g: '#6a7078', E: INK, P: '#e89aa0' } },
  };
  const TINTS = { flash: ['#ffffff', 0.8], ice: ['#9fd8ff', 0.55], psn: ['#9be15d', 0.4], hurt: ['#ff3b3b', 0.7] };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function tinted(hex, tn) {
    if (!tn || !TINTS[tn]) return hex;
    const [tc, a] = TINTS[tn], c = rgb(hex), t = rgb(tc);
    return 'rgb(' + c.map((v, i) => Math.round(v + (t[i] - v) * a)).join(',') + ')';
  }
  const ch = id => CH[id] || CH.xiu;
  function pal(id) {
    if (PART[id]) return PART[id].p;
    const [h, f] = ch(id);
    return { O: INK, H: h, h: mix(h, INK, 0.35), S: '#e6c2a0', s: '#c49a7e', E: INK, F: f, f: mix(f, INK, 0.3), C: '#4e5a6e', c: '#363f50', P: '#33303c', B: '#5a4232' };
  }
  const cache = {};
  // variant：'' 普通；'b' 火花閃亮（黃色變淡）；'w' 電電輪子另一格
  function sprite(id, tn, vr) {
    const key = id + '|' + (tn || '') + '|' + (vr || '');
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 12; c.height = 20; const g = c.getContext('2d');
    let map = PART[id] ? PART[id].map : MAP, p = Object.assign({}, pal(id));
    if (vr === 'w' && PART[id].map2) map = PART[id].map2;
    if (vr === 'b') p.Y = '#fff0a0';
    map.forEach((row, r) => { for (let x = 0; x < 12; x++) { const k = row[x]; if (k === '.' || !p[k]) continue; g.fillStyle = tinted(p[k], tn); g.fillRect(x, r, 1, 1); } });
    return (cache[key] = c);
  }
  // ===== 12/3 煦恩選 A＋B（樣本/角色外型三選一.html）=====
  // A 光影加料：身上自己顏色的光、眨眼、平常小動態；B 表情（mad 瞪眼、hurt ＞＜、happy ^^）和各自的出招動作
  const LOOK = {
    xiu: { glow: '#3fb8c8', base: '#e6c2a0', eyes: [[4, 5], [7, 5]], h: 1 },
    bao: { glow: '#ff9a4d', base: '#fff0a0', eyes: [[4, 8], [8, 8]], h: 2 },
    lei: { glow: '#ffe066', base: '#f2d13a', eyes: [[3, 8], [8, 8]], h: 2 },
    dun: { glow: '#8ac07a', base: '#8a9099', eyes: [[3, 10], [8, 10]], h: 2 },
  };
  const R = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function glow(ctx, id, x, y, t) {
    const L = LOOK[id] || LOOK.xiu, fl = 0.12 + 0.05 * Math.sin(t * 6), cx = x + 6, cy = y + 10, a0 = ctx.globalAlpha;
    [[11, 13, 0.6], [7, 9, 1]].forEach(([rx, ry, k]) => { for (let d = -ry; d <= ry; d++) { const w = Math.round(rx * Math.sqrt(1 - (d / ry) * (d / ry))); ctx.globalAlpha = a0 * fl * k * (1 - Math.abs(d) / ry * 0.6); R(ctx, L.glow, cx - w, cy + d, w * 2, 1); } });
    ctx.globalAlpha = a0;
  }
  function face(ctx, id, x, y, kind, tn) {
    const L = LOOK[id] || LOOK.xiu, ink = tinted(INK, tn), base = tinted(L.base, tn);
    L.eyes.forEach(([ex, ey], i) => {
      const px = x + ex, py = y + ey, left = i === 0;
      R(ctx, base, px - 1, py - 1, 3, 3);
      if (kind === 'closed') R(ctx, ink, left ? px : px - 1, py + L.h - 1, 2, 1);
      if (kind === 'mad') { R(ctx, ink, px, py, 1, L.h); R(ctx, ink, left ? px + 1 : px - 1, py - 1, 1, 1); }
      if (kind === 'hurt') { const s = left ? -1 : 1; R(ctx, ink, px + s, py - 1, 1, 1); R(ctx, ink, px, py, 1, 1); R(ctx, ink, px + s, py + 1, 1, 1); }
      if (kind === 'happy') { R(ctx, ink, px - 1, py, 1, 1); R(ctx, ink, px, py - 1, 1, 1); R(ctx, ink, px + 1, py, 1, 1); }
    });
  }
  // 平常的小動態（沒有狀態，靠時間算）：火花冒火星、電電天線電花、石頭頭上小草＋落地灰塵、菲克斯平板照亮臉
  function idleFx(ctx, id, x, y, t, landing) {
    if (id === 'bao') for (let i = 0; i < 3; i++) { const ph = (t * 1.3 + i / 3) % 1; if (ph > 0.85 && Math.floor(t * 20) % 2) continue; R(ctx, i % 2 ? '#ffd84d' : '#ff9a4d', x + 3 + (i * 3) % 7 + Math.round(Math.sin(t * 5 + i) * 1), y + 2 - ph * 10, 1, 1); }
    if (id === 'lei' && Math.floor(t * 5) % 3 === 0) { R(ctx, '#fff6a0', x + 4, y - 1, 1, 1); R(ctx, '#ffe066', x + 6, y, 1, 1); if (Math.floor(t * 13) % 2) R(ctx, '#ffffff', x + 3 + Math.floor(t * 31) % 5, y - 2, 1, 1); }
    if (id === 'dun') { const sw = Math.round(Math.sin(t * 4)); R(ctx, '#5aa04a', x + 4 + sw, y + 4, 1, 1); R(ctx, '#7ac060', x + 5 + sw, y + 3, 1, 1); if (landing >= 0) { const k = Math.round(landing * 4); R(ctx, '#8a7a6a', x + 2 - k, y + 19 - (k > 1 ? 1 : 0), 1, 1); R(ctx, '#8a7a6a', x + 9 + k, y + 19 - (k > 1 ? 1 : 0), 1, 1); } }
    if (id === 'xiu') { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * 0.3; R(ctx, '#9fffe0', x + 8, y + 5, 3, 3); ctx.globalAlpha = a0; }
  }

  // o.lively：打開 A＋B（戰鬥畫面用）；o.mood：'mad'｜'hurt'｜'happy'｜''；o.act：出招動作進度 0～1（沒有出招給 -1）
  // 回傳出招動作造成的額外上下位移（平板跟著動）
  function draw(ctx, id, x, y, o) {
    o = o || {}; const tn = o.tint || '', t = o.t || 0, calm = !!o.calm, xx = Math.round(x), yy0 = Math.round(y), mv = MOVE[id] || 'walk';
    const lively = !!o.lively && !calm, act = lively && o.act != null && o.act >= 0 && o.act <= 1 ? o.act : -1;
    let extra = 0, scale = 1;
    if (act >= 0 && id === 'dun') extra = act < 0.45 ? -Math.round(Math.sin(act / 0.45 * Math.PI / 2) * 6) : act < 0.6 ? -6 + Math.round((act - 0.45) / 0.15 * 6) : 0;   // 石頭：跳高砸地
    if (act >= 0 && id === 'bao' && act < 0.5) scale = 1 + Math.sin(act / 0.5 * Math.PI) * 0.22;   // 火花：膨脹一下
    if (lively && o.mood === 'happy') extra -= 2;
    const yy = yy0 + extra;
    let dy = 0, vr = '', sx = 1, sw = 10; // 影子：左邊縮 sx 格、寬 sw 格
    if (mv === 'float') { dy = calm ? -2 : -2 - Math.round(Math.sin(t * 3 + x) * 1.5); sx = 3; sw = 6; if (!calm && Math.floor(t * 6) % 2) vr = 'b'; }
    else if (mv === 'hop') { sx = 2; sw = 8; if (!calm) { const ph = (t * 1.6 + x * 0.1) % 1; dy = ph < 0.35 ? -Math.round(Math.sin(ph / 0.35 * Math.PI) * 4) : 0; } }
    else if (mv === 'wheel') { sx = 2; sw = 8; if (!calm && Math.floor(t * 8) % 2) vr = 'w'; }
    if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(xx + sx, o.shadowY != null ? Math.round(o.shadowY) : yy + 20, sw, 1); }
    let landing = -1;
    if (mv === 'hop' && !calm) { const ph = (t * 1.6 + x * 0.1) % 1; if (ph >= 0.35 && ph < 0.5) landing = (ph - 0.35) / 0.15; }
    if (lively) glow(ctx, id, xx, yy + dy, t);
    const prevS = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    if (scale !== 1) { const w = Math.round(12 * scale), h = Math.round(20 * scale); ctx.drawImage(sprite(id, tn, vr), xx + 6 - w / 2, yy + dy + 10 - h / 2, w, h); }
    else ctx.drawImage(sprite(id, tn, vr), xx, yy + dy);
    ctx.imageSmoothingEnabled = prevS;
    if (lively && scale === 1) {
      const blink = (t % 2.7) < 0.14, kind = o.mood || (blink ? 'closed' : '');
      if (kind) face(ctx, id, xx, yy + dy, kind, tn);
      idleFx(ctx, id, xx, yy + dy, t, act >= 0 ? -1 : landing);
      if (o.mood === 'hurt') { R(ctx, '#9fd8ff', xx + 11, yy + dy + 2 + Math.round((t * 8) % 4), 1, 2); if (id === 'lei' && Math.floor(t * 10) % 2) R(ctx, '#6a6a72', xx + 6, yy + dy - 2 - Math.floor(t * 20) % 3, 2, 2); }   // 冒汗；電電冒煙
      if (o.mood === 'happy' && Math.floor(t * 8) % 2) { R(ctx, '#ffd84d', xx - 1, yy + dy + 1, 1, 1); R(ctx, '#ffd84d', xx + 12, yy + dy + 3, 1, 1); }
      if (act >= 0 && id === 'lei' && act < 0.4) { let px = xx + 5, py = yy + dy - 1; for (let k = 1; k <= 4; k++) { const qx = xx + 5 + k * 2 + (k % 2), qy = yy + dy - 1 - k * 2; R(ctx, k % 2 ? '#ffe066' : '#ffffff', qx, qy, 1, 2); px = qx; py = qy; } }   // 電電：天線放電
      if (act >= 0.55 && act < 0.8 && id === 'dun') { const k = Math.round((act - 0.55) * 24); R(ctx, '#c0b0a0', xx - k, yy0 + 19, 2, 1); R(ctx, '#c0b0a0', xx + 10 + k, yy0 + 19, 2, 1); }   // 石頭：落地揚灰
    }
    if (mv === 'walk') { // 圍巾尾巴隨風飄（只有菲克斯）
      const wv = calm ? 0 : Math.round(Math.sin(t * 5 + x));
      ctx.fillStyle = tinted(INK, tn); ctx.fillRect(xx - 3, yy + 8 + wv, 4, 3);
      ctx.fillStyle = tinted(ch(id)[1], tn); ctx.fillRect(xx - 2, yy + 9 + wv, 3, 1); ctx.fillRect(xx - 3, yy + 9 + wv * 2, 1, 1);
    }
    return extra;
  }
  root.HeroArt = { MAP, CH, MOVE, LOOK, pal, draw };
})(typeof window !== 'undefined' ? window : globalThis);
