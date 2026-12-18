// 主畫面「階梯小鎮」（2026-12-01，照 樣本/階梯小鎮定稿模擬.html）：三間店、五位人類、乖碼怪、主角、彈彈、工作台、裂縫都在同一張圖。
// 世界寬 90、高 180（邏輯像素）；手機比例不同時左右、上面多出來的地方用天空和磚牆補滿（layout 算）。
// 只畫畫面、記點擊範圍，不改存檔；店的畫法在 street.js（TownArt），人類的話和高興／發愁在 town.js（Town.humanState）。
// 對外：HomeScene.layout(cw, ch, rowTop)、draw(canvas, lay, game, t, opts)、hit(x, y)、RIFT、WORLD。
//   opts：char 角色、calm 減少動態、rift 裂縫開了沒、zoom 0～1 衝進裂縫、danDot 彈彈的紅點、
//         fixAt[i]／questAt[i] 修好／任務完成的時間（刷色、閃光）、appearAt{id} 同種又多幾隻（跳一下＋閃光）的時間、arriveAt{id} 全新一種從裂縫走回家的時間、hide{id} 還沒輪到先不畫、op 開場那段的畫面參數（openscene.js）、noDan 彈彈還沒登場、shift 0～1 整個畫面往上讓 lift 格（開場講話時對話框不蓋到主角）
(function (root) {
  'use strict';
  const W = 90, H = 180, SC = 4, INK = '#1c1418';
  const FEET = 158;   // 畫面下方按鈕不能蓋到這條線以上（主角、麵包店的地面）
  const ZOOM = 0.12;   // 演 E1 時鏡頭拉近多少（再大就看不到工作台上的舊電腦）
  const RIFT = { x: 45, y: 36, h: 38, w: 8 };
  const HERO = { x: 62, y: 135 }, DAN = { x: 50, y: 128 }, BENCH = { x: 75, y: 145 };
  const SHOP = [[5, 154], [8, 108], [58, 62]];                 // 三間店：左邊 x、地面 y（12/4 煦恩選「一層一間店」：工具店搬到最上層右邊）
  const RES = { m1: [40, 146], m2: [16, 57], m3: [40, 100], m5: [7, 38], m6: [28, 50], m7: [3, 147], m4: [17, 147] };
  // 多出來的居民：[id, 第幾隻, 走動範圍左, 右, 地面 y, 速度]
  const WALK = [['m1', 2, 4, 80, 158, 5], ['m1', 3, 10, 84, 117, 4], ['m3', 2, 44, 86, 117, 5], ['m3', 3, 2, 60, 158, 4], ['m5', 2, 4, 70, 117, 4], ['m5', 3, 30, 86, 158, 3]];

  // 大小：寬塞得下 90、高塞得下 180、而且 FEET 那條線在按鈕列上面；多的高度給天空、多的寬度左右平分
  function layout(cw, ch, rowTop) {
    const top = rowTop > 0 ? rowTop : ch;
    const s = Math.max(1, Math.min(cw / W, ch / H, top / FEET));
    const lw = Math.ceil(cw / s), lh = Math.ceil(ch / s);
    return { s, lw, lh, ox: Math.max(0, Math.floor((lw - W) / 2)), oy: Math.max(0, Math.floor(top / s) - FEET) };
  }

  let spotCv = null, bangs = [];
  let hits = [], bgCache = null, bgKey = '';
  const A = () => root.TownArt;
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const bang = (g, x, y, col) => { rect(g, INK, x - 2, y - 2, 7, 10); rect(g, col, x, y, 3, 4); rect(g, col, x, y + 5, 3, 2); };

  // 12/4 煦恩：磚塊花紋太顯眼、看起來雜亂 → 底色一片，只留很淡的磚縫
  function bricks(g, x0, w, y0, y1, C) {
    rect(g, INK, x0, y0, w, 1); rect(g, C[0], x0, y0 + 1, w, y1 - y0 - 1);
    g.save(); g.beginPath(); g.rect(x0, y0 + 1, w, y1 - y0 - 1); g.clip();
    for (let r = 0; y0 + 6 + r * 6 < y1; r++) {
      rect(g, C[1], x0, y0 + 6 + r * 6, w, 1);
      for (let k = -1; k < w / 14 + 1; k++) rect(g, C[1], x0 + k * 14 + (r % 2) * 7, y0 + 1 + r * 6, 1, 5);
    }
    g.restore(); rect(g, C[2], x0, y0 + 1, w, 1);
  }
  const C_TOP = ['#7a8a6a', '#717f62', '#94a282'], C_WALL = ['#5a4c50', '#53464a', '#6a5c60'], C_ROAD = ['#8a7462', '#7f6a59', '#a08a74'];   // [底色, 磚縫, 上緣亮線]
  // 太陽（E2 之後才有）：p 0 在山後面、1 升到天上。長在裂縫左邊
  function drawSun(g, p, t, calm) {
    if (p <= 0) return;
    const x = 17, y = 72 - 50 * p, a = calm ? 0 : t * 0.25;
    g.fillStyle = 'rgba(255,232,160,.16)'; [17, 13].forEach(r => { g.beginPath(); g.arc(x + 0.5, y + 0.5, r, 0, 7); g.fill(); });
    for (let i = 0; i < 8; i++) { const v = a + i * Math.PI / 4; [10.5, 12, 13.5].forEach(d => rect(g, '#ffe9a0', x + Math.cos(v) * d, y + Math.sin(v) * d, 1, 1)); }
    for (let d = -7; d <= 7; d++) { const w = Math.round(Math.sqrt(52 - d * d)); rect(g, '#f8c850', x - w, y + d, w * 2 + 1, 1); if (w > 1) rect(g, '#ffe48a', x - w + 1, y + d, w * 2 - 2, 1); }
    rect(g, '#fff8d8', x - 4, y - 4, 3, 2); rect(g, '#fff8d8', x - 5, y - 2, 2, 2);
  }
  const HomeK = nf => nf / 3 * 0.75;   // 還沒天亮時，店修好幾間天色就亮多少
  function sky(g, L, k, t, calm, sun) {
    const { NIGHT, MORN, mix } = A(), x0 = -L.ox, y0 = -L.oy, hh = 70 - y0, b = hh / NIGHT.length;
    NIGHT.forEach((c, i) => rect(g, mix(c, MORN[i], k), x0, y0 + Math.floor(i * b), L.lw, Math.ceil(b) + 1));
    if (k < 0.6) for (let i = 0; i < L.lw / 4; i++) { if ((i * 3 + Math.floor((calm ? 0 : t) * 2)) % 9 === 0) continue; rect(g, `rgba(255,248,220,${(0.8 - k).toFixed(2)})`, x0 + (i * 41) % L.lw, y0 + 2 + (i * 17) % Math.floor(hh * 0.55), 1, 1); }
    drawSun(g, sun || 0, t, calm);
    [[10, 18, 18], [70, 9, 22], [128, 24, 16], [190, 14, 20]].forEach(([cx, cy, cw], i) => {
      const x = x0 + ((cx + (calm ? 0 : t * 1.4) * (0.6 + i * 0.2)) % (L.lw + 30)) - 24, c = mix('#5a5476', '#ffffff', k * 0.9);
      rect(g, c, x, cy, cw, 3); rect(g, c, x + 3, cy - 2, cw - 8, 2);
    });
  }
  function hills(g, L, y, k) { for (let x = -L.ox; x < L.lw - L.ox; x++) { const a = Math.round(9 + 6 * Math.sin(x * 0.06 + 1) + 3 * Math.sin(x * 0.17)); rect(g, A().mix('#4a3e58', '#8ab090', k), x, y - a, 1, a); } }
  function steps(g, x, y0, y1) { for (let y = y0, i = 0; y < y1; y += 3, i++) { rect(g, INK, x, y, 14, 3); rect(g, i % 2 ? '#b09a80' : '#bea88c', x + 1, y, 12, 2); } }
  function tree(g, x, y, k) {
    const { mix } = A(), P = [[0, -14, 10, 7], [1, -18, 8, 5], [3, -20, 4, 3]];
    rect(g, INK, x + 3, y - 8, 4, 8); rect(g, '#7a4a2a', x + 4, y - 8, 2, 8);
    P.forEach(([a, b, w, h]) => rect(g, INK, x + a - 1, y + b - 1, w + 2, h + 2));
    P.forEach(([a, b, w, h]) => { rect(g, mix('#5a6a5a', '#62a04a', k), x + a, y + b, w, h); rect(g, mix('#6a7a68', '#86c060', k), x + a + 1, y + b, w - 4, 1); });
  }
  // 不會動的底圖（遠山、磚牆、階梯、樹）先畫好一張，免得手機每一格都重畫幾百塊磚
  function ground(L, k, stall, fountain) {
    const key = [L.lw, L.lh, L.ox, L.oy, k.toFixed(3), stall, fountain].join();
    if (key === bgKey && bgCache) return bgCache;
    const c = bgCache || document.createElement('canvas');
    c.width = L.lw * SC; c.height = L.lh * SC;
    const g = c.getContext('2d'), x = -L.ox, w = L.lw;
    g.setTransform(SC, 0, 0, SC, L.ox * SC, L.oy * SC);
    hills(g, L, 64, k);
    bricks(g, x, w, 56, 70, C_TOP); bricks(g, x, w, 70, 108, C_WALL); bricks(g, x, w, 108, 118, C_ROAD); bricks(g, x, w, 118, 154, C_WALL); bricks(g, x, w, 154, Math.max(H, L.lh - L.oy), C_ROAD);
    steps(g, 38, 57, 108); steps(g, 40, 109, 154);
    if (!stall) tree(g, 0, 57, k);
    { // 12/4 煦恩：中間層右邊太空 → 牆上開一扇窗、窗下一排花盆，再擺兩盆小樹
      const { mix } = A();
      rect(g, INK, 63, 78, 16, 14); rect(g, mix('#3a3a5a', '#a8d0e8', k), 64, 79, 14, 12); rect(g, INK, 70, 79, 1, 12); rect(g, INK, 64, 84, 14, 1); rect(g, mix('#5a5a7a', '#e8f4ff', k), 65, 80, 2, 2);
      rect(g, INK, 61, 92, 20, 5); rect(g, '#8a5a3a', 62, 93, 18, 3);
      [63, 67, 71, 75].forEach((x, n) => { rect(g, '#3e6a2c', x + 1, 89, 1, 3); rect(g, ['#ff6a8a', '#ffd84d', '#ffffff', '#ff8a4a'][n], x, 87, 3, 2); });
      [[84, 108], [56, 108]].forEach(([x, y]) => { rect(g, INK, x - 1, y - 5, 7, 6); rect(g, '#b0603a', x, y - 4, 5, 4); rect(g, INK, x - 1, y - 12, 7, 7); rect(g, mix('#4a6a4a', '#5aa04a', k), x, y - 11, 5, 5); rect(g, mix('#5a7a5a', '#86c060', k), x + 1, y - 11, 2, 1); });
    }
    bgKey = key; bgCache = c;
    return c;
  }
  // o：打開多少（0 沒有、1 全開）
  function rift(g, r, o, t, calm) {
    const w = r.w * o, h = r.h * Math.min(1, o * 1.6);
    if (h < 2) return;
    g.fillStyle = `rgba(150,90,230,${(0.16 * o).toFixed(3)})`;
    [1.9, 1.4].forEach(m => { g.beginPath(); g.ellipse(r.x, r.y, w * m + 2, h / 2 * m * 0.85, 0, 0, 7); g.fill(); });
    for (let y = -Math.floor(h / 2); y < h / 2; y++) {
      const q = 1 - Math.pow(Math.abs(y) / (h / 2), 1.7), j = Math.round(Math.sin(y * 1.3 + Math.floor(calm ? 0 : t * 5)) * 0.8), ww = Math.max(0.5, Math.round(w * q));
      rect(g, '#57e389', r.x - ww - 1 + j, r.y + y, 1, 1); rect(g, '#ff4ad8', r.x + ww + j, r.y + y, 1, 1); rect(g, '#12091f', r.x - ww + j, r.y + y, ww * 2, 1);
      if (ww > 3 && !calm && (y + Math.floor(t * 9)) % 7 === 0) rect(g, y % 2 ? '#57e3d4' : '#8a6bd9', r.x - ww + 2 + ((y * y + Math.floor(t * 6)) % Math.max(1, ww * 2 - 3)), r.y + y, 2, 1);
    }
    if (!calm) for (let i = 0; i < 12; i++) { const p = (t * 0.35 + i / 12) % 1, a = i * 2.4; rect(g, i % 2 ? '#57e389' : '#ff4ad8', r.x + Math.cos(a) * (w + 9) * (1 - p), r.y + Math.sin(a) * (h / 2 + 6) * (1 - p), 1, 1); }
  }

  // ---------- 人類：跟主角同一個三頭身輪廓，換顏色、換帽子 ----------
  const HP = {
    baker: { H: '#6b3a1e', h: '#4a2814', F: '#f4ecdc', f: '#d8ccb4', C: '#f4ecdc', c: '#d0c0a4', P: '#6a4a3a', x: 26, y: 154, hat(g, x, y) { rect(g, INK, x + 2, y - 4, 8, 5); rect(g, '#ffffff', x + 3, y - 3, 6, 4); rect(g, INK, x + 1, y - 3, 1, 3); rect(g, INK, x + 10, y - 3, 1, 3); rect(g, '#fff', x + 2, y - 3, 8, 2); rect(g, '#d8d0c4', x + 3, y, 6, 1); } },
    clock: { H: '#b8b8c0', h: '#8a8a94', F: '#c8a040', f: '#9a7a2a', C: '#4a6c90', c: '#2e4462', P: '#3a3a4a', x: 24, y: 108, hat(g, x, y) { rect(g, INK, x + 3, y + 5, 3, 1); rect(g, INK, x + 6, y + 5, 3, 1); rect(g, '#bfe6fa', x + 4, y + 5, 1, 1); rect(g, '#bfe6fa', x + 7, y + 5, 1, 1); rect(g, '#e8e8ee', x + 4, y + 7, 4, 1); } },
    tool: { H: '#8a5a2a', h: '#6a4220', F: '#62984a', f: '#3e6a2c', C: '#b87838', c: '#8a5626', P: '#4a5a7a', x: 46, y: 66, hat(g, x, y) { rect(g, INK, x + 2, y - 1, 8, 1); rect(g, INK, x + 1, y, 10, 4); rect(g, '#ffd84d', x + 2, y, 8, 3); rect(g, '#fff0a0', x + 3, y, 3, 1); rect(g, '#c8a020', x, y + 3, 12, 1); } },
    mayor: { H: '#5a5a66', h: '#44444e', F: '#ffd84d', f: '#c8a020', C: '#b03a52', c: '#7e2638', P: '#3a3a4a', x: 78, y: 110, hat(g, x, y) { rect(g, INK, x + 2, y - 6, 8, 7); rect(g, '#3a3a4a', x + 3, y - 5, 6, 6); rect(g, '#b03a52', x + 3, y - 1, 6, 1); rect(g, INK, x, y + 1, 12, 1); } },
    kid: { H: '#ffd84d', h: '#c8a020', F: '#e87ab0', f: '#b84e86', C: '#e87ab0', c: '#b84e86', P: '#5a7ac0', x: 70, y: 120, kid: true, hat(g, x, y) { rect(g, '#e8583a', x + 8, y, 3, 2); } },
    passer: { H: '#3a2a22', h: '#241812', F: '#4a9a8a', f: '#2f6a5e', C: '#8a6ab0', c: '#5e4680', P: '#4a4038', x: 22, y: 118, roam: 16, hat(g, x, y) { rect(g, '#f4ecdc', x - 2, y + 11, 3, 5); rect(g, INK, x - 2, y + 10, 3, 1); rect(g, '#e8a050', x - 1, y + 9, 1, 2); } },
  };
  const HUMANS = Object.keys(HP), KID_CUT = [10, 11, 12, 15, 16];
  const humanCache = {};
  function humanSprite(id) {
    if (humanCache[id]) return humanCache[id];
    const p = HP[id], M = root.HeroArt.MAP.filter((r, i) => !p.kid || KID_CUT.indexOf(i) < 0), pal = Object.assign({ O: INK, S: '#e6c2a0', s: '#c49a7e', E: INK, B: '#5a4232' }, p);
    const c = document.createElement('canvas'); c.width = 12; c.height = M.length; const g = c.getContext('2d');
    M.forEach((r, i) => { for (let x = 0; x < 12; x++) if (typeof pal[r[x]] === 'string') rect(g, pal[r[x]], x, i, 1, 1); });
    return (humanCache[id] = c);
  }
  // 貓（12/1 煦恩：原本在屋頂只有一小粒）：坐在一張數獨上，尾巴會搖、會眨眼
  const CAT = ['..O....O......', '.OWO..OWO.....', '.OWWOOWAO.....', '.OWWWWAAO.....', '.OWEWWEWO..OO.', '.OWWPPWWO.OAAO', '..OWWWWO..OAO.', '.OWWWWWWO.OAO.', '.OWWAAWWWOWO..', '.OWWAAWWWWO...', '.OWWOWWOWWO...', '..OOOOOOOO....'];
  const CATP = { O: INK, W: '#fff4e0', A: '#e89a3a', E: INK, P: '#ff8a9a' };
  function drawCat(g, x, y, t, calm) {
    rect(g, INK, x - 1, y + 10, 15, 4); rect(g, '#f4ecdc', x, y + 11, 13, 2); for (let k = 2; k < 13; k += 3) rect(g, '#8a7a5a', x + k, y + 11, 1, 2); rect(g, '#3a6fd8', x + 1, y + 12, 1, 1); rect(g, '#c43a2a', x + 9, y + 11, 1, 1);
    const blink = !calm && t % 4 < 0.2, wag = !calm && Math.floor(t * 1.6) % 2;
    CAT.forEach((r, j) => { for (let c = 0; c < r.length; c++) { let k = r[c]; if (k === '.') continue; if (k === 'E' && blink) k = 'W'; rect(g, CATP[k], x + c + (wag && c > 9 && j < 8 ? 1 : 0), y + j, 1, 1); } });
  }
  // 跟班：站在主角旁邊；點了繞主角跳一圈
  function drawFollower(g, o, t, calm, hx) {
    const R = root.ResArt, id = o.follower; if (!id || !R || !R.size(id).w) return;
    // 站在主角右邊、工作台前面，原尺寸，頭上一顆愛心，才不會跟路上的乖怪搞混
    const s = R.size(id), a = o.folAt === undefined ? 99 : t - o.folAt, run = !calm && a >= 0 && a < 1.3, u = a / 1.3 * Math.PI * 2;
    const x = Math.round(run ? hx + 6 + Math.cos(u) * 14 : hx + 20), y = Math.round(run ? 157 + Math.sin(u) * 4 : 158), hop = Math.round(run ? Math.abs(Math.sin(a * 12)) * 4 : calm ? 0 : Math.floor(t * 2.5) % 2), l = x - Math.round(s.w / 2), lift = id === 'm2' ? 5 : 0;
    rect(g, 'rgba(0,0,0,.28)', l + 1, y, s.w - 2, 1);
    R.draw(g, id, l, y - s.h - hop - lift, calm ? 0 : t, run && Math.sin(u) > 0);
    { const hx0 = x - 3, hy = y - s.h - 10 - lift - (calm ? 0 : Math.floor(t * 2) % 2); rect(g, INK, hx0, hy, 7, 4); rect(g, INK, hx0 + 1, hy + 4, 5, 1); rect(g, INK, hx0 + 2, hy + 5, 3, 1); rect(g, '#ff6a8a', hx0 + 1, hy + 1, 2, 2); rect(g, '#ff6a8a', hx0 + 4, hy + 1, 2, 2); rect(g, '#ff6a8a', hx0 + 1, hy + 2, 5, 1); rect(g, '#ff6a8a', hx0 + 2, hy + 3, 3, 1); rect(g, '#ff6a8a', hx0 + 3, hy + 4, 1, 1); }   // 頭上一顆愛心＝跟班
    hits.push({ k: 'fol', x: l - 1, y: y - s.h - 1, w: s.w + 4, h: s.h + 2 });
  }
  // 對話框的頭像用：靜止站著，x、y＝左上角
  function drawHuman(g, id, x, y) { g.drawImage(humanSprite(id), x, y); HP[id].hat(g, x, y); }
  // ok：高興（小跳）；不 ok：發愁（輪流冒「……」）；shake：發抖（開場）
  // 路人：在中間那條路慢慢走來走去（走一段、停一下）
  function roamX(p, t, calm) { if (!p.roam || calm) return p.x; const c = t % 20, u = c < 7 ? c / 7 : c < 10 ? 1 : c < 17 ? 1 - (c - 10) / 7 : 0; return Math.round(p.x - p.roam + u * p.roam * 2); }
  function human(g, id, t, ok, sad, calm, jump, shake, still) {
    const p1 = HP[id], p0 = p1.roam ? Object.assign({}, p1, { x: roamX(p1, t, calm || still) }) : p1, p = shake && !calm ? Object.assign({}, p0, { x: p0.x + Math.round(Math.sin(t * 20 + p0.x) * 0.7) }) : p0, sp = humanSprite(id), hop = ok && !calm ? Math.floor(t * 2.2 + p.x * 0.3) % 2 : 0, y = -(jump || 0) + p.y - sp.height - hop;
    rect(g, 'rgba(0,0,0,.3)', p.x + 1, p.y, 10, 1);
    g.drawImage(sp, p.x, y); p.hat(g, p.x, y);
    if (sad) { const ty = y - (p.kid ? 4 : 11); rect(g, INK, p.x, ty, 12, 5); rect(g, '#f1f1f6', p.x + 1, ty + 1, 10, 3); for (let k = 0; k < 3; k++) if (calm || Math.floor(t * 2) % 4 > k) rect(g, '#5a5a66', p.x + 2 + k * 3, ty + 2, 2, 1); }
    hits.push({ k: 'hum', id, x: p.x - 1, y: p.y - sp.height - 6, w: 14, h: sp.height + 8 });
  }

  // ---------- 店 ----------
  function shop(g, G, i, t, o) {
    const S = A(), L = S.PL[i], [x, b] = SHOP[i], f = !!G.repaired[i], q = !!G.quests[i];
    const fa = o.fixAt && o.fixAt[i] !== undefined ? o.fixAt[i] : -9, qa = o.questAt && o.questAt[i] !== undefined ? o.questAt[i] : -9, p = t - fa;
    S.at(g, x - L.x, b, () => {
      S.building(g, L, o.op ? o.op.lit(i) : f, q, t, i);
      if (f && p >= 0 && p < 1 && !o.calm) { // 剛修好：顏色由下往上刷回來
        const top = S.PG - L.h - 20, hh = S.PG - top, cut = top + Math.round(hh * (1 - p));
        g.save(); g.beginPath(); g.rect(L.x - 6, top, L.w + 12, cut - top); g.clip(); S.building(g, L, false, false, t, i); g.restore();
        rect(g, '#fff6c0', L.x - 3, cut, L.w + 6, 1);
      }
    });
    hits.push({ k: 'shop', i, x: x - 2, y: b - L.h - 20, w: L.w + 4, h: L.h + 20 });
    const c = root.Town.cost(G, i), ok = c > 0 && root.Town.canPay(G, i);
    if (c && !o.op && (ok || !f)) bangs.push([x + Math.floor(L.w / 2) - 1, b - L.h - 20 + (o.calm ? 0 : Math.floor(t * 3) % 2), ok ? '#ffd84d' : '#ff5a6a']);   // 紅＝碎片還不夠、黃＝可以修了
    const pp = Math.min(p < 0 ? 9 : p, t - qa < 0 ? 9 : t - qa);
    if (pp < 1.6) for (let j = 0; j < 14; j++) rect(g, j % 2 ? '#ffd84d' : '#fff6c0', x + (j * 13) % L.w, b - 4 - ((j * 9 + (o.calm ? 0 : pp * 26)) % (L.h + 8)), 2, 2);
  }

  // 舊電腦（12/1 煦恩：主角、彈彈、亂碼之王都從這裡出來，主畫面要看得到）：放在工作台上，平常跑綠字；hot＝講到它，閃紫紅雜訊
  function oldPc(g, x, y, t, hot, calm) {
    rect(g, INK, x, y, 12, 9); rect(g, '#c9c1a8', x + 1, y + 1, 10, 7); rect(g, '#e0d8c0', x + 1, y + 1, 10, 1); rect(g, INK, x + 2, y + 2, 7, 5);
    rect(g, hot && !calm && Math.floor(t * 8) % 3 === 0 ? '#3a1450' : '#0d2a1c', x + 2, y + 2, 7, 5);
    for (let r = 0; r < 4; r += 2) rect(g, hot && r ? '#ff4ad8' : '#57e389', x + 2, y + 2 + r, 1 + ((r * 7 + Math.floor((calm ? 0 : t) * (hot ? 9 : 2))) % 6), 1);
    rect(g, '#57e389', x + 10, y + 6, 1, 1); rect(g, '#a89f86', x + 3, y + 8, 6, 1);
    rect(g, hot ? 'rgba(255,74,216,.22)' : 'rgba(87,227,137,.13)', x - 1, y - 1, 14, 11);
  }

  // ---------- 居民（乖碼怪） ----------
  function shadow(g, x, y, w) { rect(g, 'rgba(0,0,0,.28)', x + 1, y, w - 2, 1); }
  // 回家（12/1 步驟 2，劇本 D3）：以變好的樣子從裂縫走出來 → 沿階梯走回自己的家 → 跳一下，那間店的老闆也跟著跳。不演壞掉的樣子
  const OUT = 0.5, SPEED = 34, HOP = 0.45;   // 走出裂縫、每秒走幾格、到家跳一下
  // 路線（腳底中心）：住上面的直接過去（小蝠用飛的），住下面的走階梯
  function pathOf(id) {
    const s = root.ResArt.size(id), [x, y] = RES[id], end = [x + s.w / 2, y + 12], P = [[RIFT.x, RIFT.y + RIFT.h / 2 - 1]];
    if (id !== 'm2' && end[1] > 70) { P.push([45, 60], [45, 108]); if (end[1] > 130) P.push([47, 118], [47, 156]); }
    P.push(end);
    return P;
  }
  const lenOf = P => P.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0);
  // 從走出裂縫到跳完一共幾秒
  const arriveTime = id => OUT + lenOf(pathOf(id)) / SPEED + HOP;
  // 走到哪：回傳 { x, y, k 大小, hop, left 往左走, home 到家了 }
  function walkAt(id, a) {
    const P = pathOf(id), total = lenOf(P);
    let d = Math.max(0, Math.min(total, (a - OUT) * SPEED)), i = 0;
    const done = a >= OUT + total / SPEED;
    while (i < P.length - 2 && d > Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])) { d -= Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); i++; }
    const A0 = P[i], B = P[i + 1], l = Math.hypot(B[0] - A0[0], B[1] - A0[1]) || 1, u = Math.min(1, d / l), j = Math.min(1, (a - OUT - total / SPEED) / HOP);
    return { x: A0[0] + (B[0] - A0[0]) * u, y: A0[1] + (B[1] - A0[1]) * u, k: Math.min(1, 0.35 + 0.65 * Math.max(0, a) / OUT), left: B[0] < A0[0] - 1, home: done,
      hop: done ? Math.sin(j * Math.PI) * 7 : a > OUT ? Math.abs(Math.sin(a * 9)) * 3 : 0 };
  }
  // 這隻還在路上嗎
  const walking = (o, id, t) => !!(o.arriveAt && o.arriveAt[id] !== undefined && t < o.arriveAt[id] + arriveTime(id)) && t >= o.arriveAt[id];
  // 剛到家的那一下：老闆跟著跳
  function ownerHop(o, hid, t) {
    if (!o.arriveAt) return 0;
    for (const id in o.arriveAt) { const h = root.Town.RES_HOME[id], a = t - o.arriveAt[id] - arriveTime(id) + HOP; if (h && h.shop >= 0 && ['baker', 'clock', 'tool'][h.shop] === hid && a >= 0 && a < HOP * 2) return Math.round(Math.abs(Math.sin(a / HOP * Math.PI)) * 6); }
    return 0;
  }
  function drawWalkers(g, G, t, o) {
    root.Town.RES_IDS.forEach(id => {
      if (!walking(o, id, t)) return;
      const R = root.ResArt, s = R.size(id), a = t - o.arriveAt[id], w = walkAt(id, a), gx = Math.round(w.x), gy = Math.round(w.y);
      if (id !== 'm2') shadow(g, gx - s.w / 2, gy, s.w);
      g.save(); g.globalAlpha = Math.min(1, a / OUT * 1.5); g.translate(gx, gy - Math.round(w.hop)); g.scale(w.k, w.k); R.draw(g, id, -Math.round(s.w / 2), -s.h, t, w.left); g.restore();
      if (w.home) A().sparkle(g, gx, gy - s.h / 2, t);
      hits.push({ k: 'res', id, x: gx - s.w / 2 - 2, y: gy - s.h - 4, w: s.w + 4, h: s.h + 6 });
    });
  }
  function residents(g, G, t, o) {
    const R = root.ResArt, n = id => root.Town.residents(G, id), calm = o.calm;
    root.Town.RES_IDS.forEach((id, i) => {
      if (id === 'm4' ? o.hideM4 || !root.Town.kingAsleep(G) : !n(id) || (o.hide && o.hide[id]) || walking(o, id, t) || (id === 'm1' && o.hideM1)) return;
      const [x, y] = RES[id], s = R.size(id), a = o.appearAt && o.appearAt[id] !== undefined ? t - o.appearAt[id] : 99;
      const jump = !calm && a >= 0 && a < 0.6 ? Math.round(Math.sin(a / 0.6 * Math.PI) * 10) : 0;
      const Y = y - s.h + 12 - jump - (calm || id === 'm4' || jump ? 0 : Math.floor(t * 2 + i * 0.7) % 2);
      shadow(g, x, y + 12, s.w);
      R.draw(g, id, x, Y, calm ? 0 : t);
      if (a >= 0 && a < 1.4) A().sparkle(g, x + s.w / 2, Y + s.h / 2, calm ? 0 : t);
      hits.push({ k: 'res', id, x: x - 2, y: y - s.h + 9, w: s.w + 4, h: s.h + 6 });
    });
    WALK.forEach(([id, need, a, b, f, sp], i) => {
      if (o.noWalk || n(id) < need) return;   // noWalk：天亮那段，走來走去的先不畫，免得擋住瞌睡王
      const s = R.size(id), p = ((calm ? 0 : t * sp / (b - a)) + i * 0.37) % 2, u = p < 1 ? p : 2 - p, x = Math.round(a + u * (b - a - s.w)), Y = f - s.h - (calm ? 0 : Math.floor(t * 4 + i) % 2);
      shadow(g, x, f, s.w); R.draw(g, id, x, Y, t, p >= 1);
      hits.push({ k: 'res', id, x: x - 2, y: Y - 3, w: s.w + 4, h: s.h + 6 });
    });
    if (n('m2') >= 2) R.draw(g, 'm2', 20 + Math.round(Math.sin(calm ? 0 : t * 0.6) * 14), 24 + Math.round(Math.sin(calm ? 0 : t * 3) * 2), t);
  }

function lighting(g,game,k){
 const strength=1-.5*k;
 function glow(x,y,w,h,opacity){
  g.save();
  g.translate(x,y);
  g.scale(w,h);
  const grad=g.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,'rgba(255,151,46,'+opacity*strength+')');
  grad.addColorStop(.48,'rgba(255,126,30,'+opacity*strength*.36+')');
  grad.addColorStop(1,'rgba(237,111,32,0)');
  g.fillStyle=grad;
  g.fillRect(-1,-1,2,2);
  g.restore();
 }
 g.save();
 g.globalCompositeOperation='lighter';
 [[5,154,57],[8,108,36],[58,62,55]].forEach(([x,y,lamp],i)=>{
  if(!game.repaired[i])return;
  glow(x+8,y-8,15,14,.32);
  glow(x+8,y+1,14,4,.38);
  glow(lamp,y-25,11,12,.33);
  glow(lamp,y+1,10,3,.24);
  for(let row=0;row<3;row++){
   g.fillStyle='rgba(255,174,71,'+(.19-row*.05)*strength+')';
   g.fillRect(x+3-row,y+row,10+row*2,1);
  }
 });
 g.restore();
}

  function draw(canvas, L, G, t, o) {
    o = o || {};
    const S = A(), T = root.Town, calm = !!o.calm, cw = L.lw * SC, ch = L.lh * SC;
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const g = canvas.getContext('2d'), nf = G.repaired.filter(Boolean).length, nq = G.quests.filter(Boolean).length;
    const op = o.op || null, k = op ? op.k : o.k !== undefined ? o.k : T.dawn(G) ? 1 : HomeK(nf), sun = op ? 0 : o.sun !== undefined ? o.sun : T.dawn(G) ? 1 : 0;   // 天色：修店慢慢變亮，完整的早晨（和太陽）留到 E2 演完（Town.dawn）
    const away = id => !!(o.hide && o.hide[id]) || walking(o, id, t);   // 還沒到家：攤位、小朋友的高興先等等
    const stall = T.residents(G, 'm5') > 0 && !away('m5'), fountain = nq === 3;
    hits = []; bangs = []; S.begin(calm);
    const bg = ground(L, op || o.k !== undefined ? Math.round(k * 24) / 24 : k, stall, fountain);   // 開場天色一直在變：分 24 格，不要每一格都重畫磚牆
    g.setTransform(SC, 0, 0, SC, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, L.lw, L.lh);
    g.save();
    if (o.shot && o.shot.w > 0.005 && !(o.zoom > 0)) {   // 鏡頭靠近正在講的東西；(x, y) 放到對話框以上那塊的中間
      const c = o.shot, z = c.z, vh = L.lh - (o.boxH || 0), vw = L.lw / z, cx = Math.max(vw / 2, Math.min(L.lw - vw / 2, c.x + L.ox)), cy = Math.max(vh / 2 / z, c.y + L.oy), base = (o.lift || 0) * (o.shift || 0);
      const tx = L.lw / 2 - cx * z, ty = vh / 2 - cy * z;
      g.translate(Math.round(tx * c.w * SC) / SC, Math.round((ty * c.w - base * (1 - c.w)) * SC) / SC); g.scale(z, z);
    } else if (o.shift > 0) g.translate(0, -Math.round((o.lift || 0) * o.shift));
    if (o.zoom > 0) { const z = 1 + o.zoom * o.zoom * 6, rx = RIFT.x + L.ox, ry = RIFT.y + L.oy; g.translate(rx, ry); g.scale(z, z); g.translate(-rx, -ry); }
    if (o.cam > 0) { // 演 E1：鏡頭靠近店前面，往上讓出對話框
      const z = 1 + o.cam * ZOOM, vw = L.lw / z, cx = L.lw / 2 + (46 + L.ox - L.lw / 2) * o.cam, x0 = Math.max(0, Math.min(L.lw - vw, cx - vw / 2));
      g.translate(0, L.lh); g.scale(z, z); g.translate(-Math.round(x0), -L.lh - Math.round((o.lift || 0) * o.cam));
    }
    g.translate(L.ox, L.oy);
    lastM = g.getTransform(); lastL = L;
    sky(g, L, k, t, calm, sun);
    g.drawImage(bg, -L.ox, -L.oy, L.lw, L.lh);
    if (o.cam > 0 || o.shift > 0 || o.shot) bricks(g, -L.ox, L.lw, L.lh - L.oy - 1, L.lh - L.oy + 60, C_ROAD);
    if (stall) S.at(g, 2, 56, () => S.stall(g, 0));
    if (fountain) S.at(g, 62, 114, () => S.fountain(g, 0, calm ? 0 : t));
    [[36, 108, 1], [57, 154, 0], [55, 62, 2]].forEach(([x, y, i]) => S.at(g, x, y, () => S.lamp(g, 0, !!G.repaired[i], calm ? 0 : t)));
    if (op) rift(g, RIFT, op.rift, t, calm); else if (o.rift) rift(g, RIFT, 1, t, calm);
    SHOP.forEach((_, i) => shop(g, G, i, t, o));
    if (nf === 3) for (let z = Math.floor(-L.ox / 4); z * 4 < 56; z++) { const y = 58 + Math.round(Math.sin(z * 0.5 + (calm ? 0 : t) * 1.5) * 1.5); rect(g, INK, z * 4, y, 2, 1); rect(g, ['#e8583a', '#f0c040', '#3a8ad8', '#5ab060'][((z % 4) + 4) % 4], z * 4, y + 1, 2, 2); }
    { // 工作台
      const X = BENCH.x, Y = BENCH.y;
      rect(g, INK, X - 1, Y - 1, 14, 4); rect(g, '#c08a5a', X, Y, 12, 2); rect(g, INK, X, Y + 3, 3, 6); rect(g, INK, X + 9, Y + 3, 3, 6); rect(g, '#8a5a3a', X + 1, Y + 3, 1, 5); rect(g, '#8a5a3a', X + 10, Y + 3, 1, 5);
      oldPc(g, X, Y - 9, t, o.pcHot, calm);
      hits.push({ k: 'bench', x: X - 3, y: Y - 12, w: 18, h: 24 });
      if (T.BENCH.some(b => T.benchCanPay(G, b.id))) { const b = calm ? 0 : Math.floor(t * 3) % 2; rect(g, INK, X + 4, Y - 24 + b, 5, 9); rect(g, '#ffd84d', X + 5, Y - 23 + b, 3, 4); rect(g, '#ffd84d', X + 5, Y - 18 + b, 3, 2); }
    }
    if (o.rift) hits.push({ k: 'rift', x: RIFT.x - RIFT.w - 4, y: RIFT.y - RIFT.h / 2, w: RIFT.w * 2 + 8, h: RIFT.h });
    residents(g, G, t, o);
    if (op) op.mons(g, RIFT);
    HUMANS.forEach((id, i) => {
      if (op) { const h = op.human(id); human(g, id, t, h.hop, h.sad, calm, 0, h.shake, true); if (h.bang) bang(g, HP[id].x + 5, HP[id].y - humanSprite(id).height - 12, '#ff5a5a'); return; }
       const ok = T.humanState(G, id) !== 'worry' && !(id === 'kid' && away('m7')); human(g, id, t, ok && !o.scared, !o.scared && !ok && Math.floor(t / 2) % 5 === i, calm, calm ? 0 : ownerHop(o, id, t) + (o.hop ? o.hop(id) : 0), false, !!o.scared); if (o.scared) bang(g, HP[id].x + 5, HP[id].y - humanSprite(id).height - 12, '#ff5a5a'); });
    if (!op) { drawCat(g, 54, 106, t, calm); hits.push({ k: 'cat', x: 53, y: 105, w: 16, h: 15 }); }   // 貓：隨時都在（劇本 D4；12/1 煦恩：沒看到貓）
    drawWalkers(g, G, t, o);
    bangs.forEach(b => bang(g, ...b));   // 店的驚嘆號最後畫，路人走過不會蓋到
    if (!op) lighting(g,G,k);
    if (o.over) o.over(g);
    root.HeroArt.draw(g, o.char || 'xiu', o.heroX === undefined ? HERO.x : o.heroX, HERO.y, { t, calm });
    if (!op && !(o.cam > 0)) drawFollower(g, o, t, calm, o.heroX === undefined ? HERO.x : o.heroX);
    hits.push({ k: 'hero', x: HERO.x - 2, y: HERO.y - 2, w: 15, h: 24 });
    { // 彈彈
      const dy = calm ? 0 : Math.round(Math.sin(t * 2.4) * 1.5), [dx0, dy0] = o.danAt || [DAN.x, DAN.y];
      if (!o.noDan && root.Spirit && root.Spirit.drawTiny) root.Spirit.drawTiny(g, dx0, dy0 + dy);
      if (o.danDot && !o.danAt) { rect(g, INK, DAN.x + 7, DAN.y - 2, 5, 5); rect(g, '#ff5a5a', DAN.x + 8, DAN.y - 1, 3, 3); }
      hits.push({ k: 'dan', x: DAN.x - 3, y: DAN.y - 4, w: 15, h: 17 });
    }
    const night = 1 - k;
    if (night > 0.05) { g.fillStyle = `rgba(22,18,58,${(0.2 * night).toFixed(3)})`; g.fillRect(-L.ox, -L.oy, L.lw, L.lh); }
    g.globalCompositeOperation = 'lighter';
    S.lights().forEach(([x, y, r, a]) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,190,100,${(0.5 * (0.25 + 0.75 * night) * a).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,190,100,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); });
    g.globalCompositeOperation = 'source-over';
    if (o.spot && o.spot.length) {   // 打亮正在講的：其他地方變暗，外圈一圈光
      const c = spotCv || (spotCv = document.createElement('canvas')), ox = 130, oy = 200; c.width = 360; c.height = 520;
      const q = c.getContext('2d'), row = (x, y, r1, r2, fn) => { for (let d = -r2; d < r2; d++) { const w = Math.round(r1 * Math.sqrt(Math.max(0, 1 - Math.pow((d + 0.5) / r2, 2)))); if (w > 0) fn(Math.round(x) - w + ox, Math.round(y) + d + oy, w * 2); } };
      q.fillStyle = 'rgba(8,6,26,.55)'; q.fillRect(0, 0, 360, 520);
      q.fillStyle = `rgba(255,216,77,${calm ? 0.8 : (0.65 + 0.35 * Math.sin(t * 5)).toFixed(2)})`;
      o.spot.forEach(([x, y, r1, r2]) => row(x, y, r1 + 1, r2 + 1, (X, Y, w) => { q.clearRect(X, Y, w, 1); q.fillRect(X, Y, w, 1); }));
      o.spot.forEach(([x, y, r1, r2]) => row(x, y, r1, r2, (X, Y, w) => q.clearRect(X, Y, w, 1)));
      g.drawImage(c, -ox, -oy);
    }
    if (o.fx) { o.fx(g); if (!o.noDan && o.danAt) root.Spirit.drawTiny(g, o.danAt[0], o.danAt[1]); }
    g.restore();
    if (op && op.flash) { g.fillStyle = 'rgba(138,107,217,.1)'; g.fillRect(0, 0, L.lw, L.lh); }
  }

  // 點擊判斷（世界座標）：後畫的在前面，先算
  function hit(x, y) { for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h; } return null; }

  // 鏡頭靠近的時候，點到哪裡（螢幕像素 → 世界座標）
  let lastM = null, lastL = null;
  function shotHit(px, py) { if (!lastM) return null; const p = new DOMPoint(px / lastL.s * SC, py / lastL.s * SC).matrixTransform(lastM.inverse()); return hit(p.x, p.y); }
  root.HomeScene = { skyK: HomeK, shotHit, drawCat, drawHuman, ZOOM, pathOf, walkAt, arriveTime, layout, draw, hit, RIFT, HUMANS, WORLD: { W, H, FEET } };
})(typeof window !== 'undefined' ? window : globalThis);
