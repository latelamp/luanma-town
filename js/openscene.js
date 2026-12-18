// 開場（2026-12-01 步驟 3，劇本 A2、A3，照 樣本/階梯小鎮定稿模擬.html 的「播放開場」）：
// 店正常營業 → 裂縫打開、天色變暗 → 乖碼怪一隻隻變亂碼怪被吸走、牠的店跟著熄燈 → 剩修復師和人類 → 彈彈從舊電腦跳出來講七句。
// 上半部是時間表（純函式，測試會看）；OpenScene.create(opts) 跟 kingscene.js 同一種介面：
//   opts.calm()、onPre()（有給才演：裂縫前主角先講一句，點一下 next() 才開始裂縫）、onSay(i)、onHide()、onRift()（A2 演完、裂縫不會再關）、onDone()（七句講完）、from：'dan' 直接從彈彈那段開始（中途離開接回來）
//   tick(dt) 前進；view() 交給 HomeScene.draw：G 全新小鎮、op 畫面參數；next() 下一句
(function (root) {
  'use strict';
  const IDS = ['m1', 'm2', 'm3', 'm5', 'm6', 'm7'];
  const POS = { m1: [40, 146], m2: [10, 50], m3: [40, 100], m5: [24, 52], m6: [28, 50], m7: [3, 147] };   // 還沒出事前站的位置
  const OWN = { baker: 0, clock: 1, tool: 2 };
  const SUCK = 0.8, TURN = 0.4, BANG = 2.2, END = 10.2, OUT = 0.9, TALK = 1.2;
  // 12/18 彈彈 7 句縮成 3 句：第幾句用哪段舊畫面（1 吸進裂縫→三間店、4 叉叉被震飛、6 指向裂縫的路）
  const ORDER = [1, 4, 6], LINES_N = ORDER.length;
  const cl = v => Math.max(0, Math.min(1, v));

  // ---------- 時間表（t＝演了幾秒）----------
  const skyAt = t => 0.9 * (1 - cl((t - 2) / 3));              // 天色：0.9 早上 → 0 全暗
  const riftAt = t => cl((t - 1) / 2.6);                       // 裂縫：0 沒有 → 1 全開
  const badAt = i => 3.4 + i * 0.35;                           // 第 i 隻開始被亂碼蓋住
  const suckAt = i => 6 + i * 0.6;                             // 第 i 隻開始被吸走
  const shopLit = (i, t) => t < 6.5 + i * 0.6;                 // 店還亮著嗎（三間店的乖碼怪是前三隻，被吸走時跟著熄）
  function humanAt(id, t) {
    const gone = 6.4 + (id in OWN ? OWN[id] * 0.6 : id === 'kid' ? 3 : 2.4);   // 自己的夥伴被吸走的那一刻
    return { hop: t < 1, shake: t > 1.4 && t < gone, bang: t >= gone && t < gone + BANG, sad: t >= gone + BANG };
  }
  // 第 i 隻：還好好的 ok、抖 shake、被亂碼由下往上蓋住 p（0～1）、被吸走 q（0～1，1＝不見了）
  function monAt(i, t) { return { hop: t <= 1, shake: t > 1.2, p: cl((t - badAt(i)) / TURN), q: cl((t - suckAt(i)) / SUCK) }; }

  function bad(g, id, x, y, t, calm) {
    const R = root.ResArt, s = R.size(id);
    if (calm) { R.drawBad(g, id, x, y); return; }
    for (let k = 0; k < s.h; k += 2) { const dx = Math.round(Math.sin(k * 7.3 + Math.floor(t * 22) * 2.1) * 1.6); g.save(); g.beginPath(); g.rect(x - 4, y + k, s.w + 8, 2); g.clip(); R.drawBad(g, id, x + dx, y); g.restore(); }
  }
  function mons(g, t, calm, rift) {
    const R = root.ResArt;
    IDS.forEach((id, i) => {
      const [x, y] = POS[id], s = R.size(id), m = monAt(i, t), Y = y - s.h + 12;
      if (m.q >= 1) return;
      if (m.q > 0) {   // 轉著圈被吸進裂縫
        const e = m.q * m.q, cx = x + s.w / 2, cy = Y + s.h / 2, z = 1 - 0.85 * e;
        g.save(); g.translate(cx + (rift.x - cx) * e, cy + (rift.y - cy) * e - Math.sin(m.q * Math.PI) * 8);
        if (!calm) g.rotate(m.q * 3 * (i % 2 ? 1 : -1));
        g.scale(z, z); bad(g, id, -Math.round(s.w / 2), -Math.round(s.h / 2), t, calm); g.restore();
        return;
      }
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 1, y + 12, s.w - 2, 1);
      if (m.p <= 0) { R.draw(g, id, x + (m.shake && !calm ? Math.round(Math.sin(t * 18 + i) * 0.6) : 0), Y - (m.hop && !calm ? Math.floor(t * 3 + i) % 2 : 0), calm ? 0 : t); return; }
      const c = Math.round(s.h * (1 - m.p));
      g.save(); g.beginPath(); g.rect(x - 8, Y - 12, s.w + 24, c + 12); g.clip(); R.draw(g, id, x, Y, 0); g.restore();
      g.save(); g.beginPath(); g.rect(x - 6, Y + c, s.w + 12, s.h); g.clip(); bad(g, id, x, Y, t, calm); g.restore();
    });
  }

  // ---------- 彈彈七句：每句鏡頭看哪裡（x、y 中心，z 放大）、哪裡打亮（橢圓）、彈彈在哪 ----------
  const RIFT_SPOT = [45, 36, 17, 25];
  const SHOPS = [[21, 138, 22, 28], [21, 84, 20, 32], [74, 42, 21, 28]];   // 12/4 工具店搬到最上層
  const SHOT = [
    { x: 46, y: 44, z: 1.6, spot: [RIFT_SPOT], dan: [60, 48] },
    { x: 46, y: 44, z: 1.6, spot: [RIFT_SPOT], dan: [60, 48] },   // 後半換到三間店（TWO 秒後）
    { x: 68, y: 140, z: 2.1, spot: [[68, 145, 13, 16]], dan: [48, 130] },
    { x: 72, y: 134, z: 2, spot: [[77, 133, 19, 23]], dan: [76, 137] },
    { x: 60, y: 130, z: 2.2, spot: [[56, 126, 16, 15]], dan: [51, 121] },
    { x: 60, y: 140, z: 2.1, spot: [[61, 144, 21, 17]], dan: [47, 138] },
    { dan: [50, 128] },
  ];
  const TWO = 2, SHOPVIEW = { x: 45, y: 100, z: 1.01 };
  // 鏡頭：慢慢移過去（減少動態＝直接切）。回傳 { x, y, z }；z 1 且沒有目標＝整個小鎮
  function camera() {
    let c = { x: 45, y: 90, z: 1, w: 0 };
    return {
      to(s, dt, calm) { const k = calm ? 1 : 1 - Math.pow(0.92, dt * 60), T = s ? { x: s.x, y: s.y, z: s.z, w: 1 } : { x: c.x, y: c.y, z: 1, w: 0 }; for (const n in T) c[n] += (T[n] - c[n]) * k; },
      get: () => ({ x: c.x, y: c.y, z: c.z, w: c.w }),
    };
  }
  const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  // 亂碼怪在裂縫裡轉
  function inRift(g, t, calm) { IDS.forEach((id, i) => { const s = root.ResArt.size(id), a = i * 1.05 + (calm ? 0 : t * 0.9); g.save(); g.globalAlpha = 0.95; g.translate(45 + Math.cos(a) * 4.5, 36 + Math.sin(a) * 12); g.scale(0.42, 0.42); bad(g, id, -s.w / 2, -s.h / 2, t, calm); g.restore(); }); }
  // 彈出視窗：外框＋右上角紅叉叉
  function win(g, x, y, w, h, cross) { R(g, '#1c1418', x - 1, y - 1, w + 2, h + 2); R(g, '#dfe6f2', x, y, w, h); R(g, '#5a8fb8', x, y, w, 4); if (cross) R(g, '#ff5a5a', x + w - 4, y + 1, 3, 2); }
  function heart(g, x, y) { [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]].forEach(([a, b]) => R(g, '#ff6a8a', x + a, y + b, 1, 1)); }

  function create(o) {
    const calm = () => !!(o.calm && o.calm()), G = root.Town.freshGame(), cam = camera();
    const CUE = [[1, 'riftOpen']].concat(IDS.map((_, n) => [badAt(n), 'glitch']), IDS.map((_, n) => [suckAt(n), 'suck'])).sort((a, b) => a[0] - b[0]); let cue = 0;
    const sound = n => { if (o.onSound) o.onSound(n); };
    let ph = o.from === 'dan' ? 'out' : o.onPre ? 'pre' : 'rift', t = ph === 'out' ? END : 0, pt = 0, i = 0, lt = 0, dan = [50, 128];
    const to = n => { ph = n; pt = 0; }, PRE = 0.8; let preSaid = false;
    const shot = () => { if (ph !== 'talk') return null; if (ORDER[i] === 1 && lt > TWO) return SHOPVIEW; return SHOT[ORDER[i]].z ? SHOT[ORDER[i]] : null; };
    function tick(dt) {
      if (ph === 'pre') { pt += dt; if (pt >= PRE && !preSaid) { preSaid = true; o.onPre(); } cam.to(null, dt, calm()); return; }   // 12/4 煦恩：裂縫打開前，主角先問一句「這裡是哪？」
      t += dt; pt += dt; lt += dt;
      while (ph === 'rift' && cue < CUE.length && t >= CUE[cue][0]) sound(CUE[cue++][1]);
      if (ph === 'rift' && t >= END) { to('out'); sound('pop'); o.onRift(); }
      else if (ph === 'out' && pt >= TALK) { to('talk'); lt = 0; o.onSay(0); }
      cam.to(shot(), dt, calm());
      if (ph === 'out') dan = hopOut();
      else if (ph === 'talk' || ph === 'done') { const T = SHOT[ORDER[i]].dan, k = calm() ? 1 : 1 - Math.pow(0.91, dt * 60); dan = dan.map((v, n) => v + (T[n] - v) * k); }
    }
    // 彈彈從工作台上的舊電腦跳到主角旁邊
    function hopOut() { const u = calm() ? 1 : cl(pt / OUT), e = u * u * (3 - 2 * u); return [76 - 26 * e, 137 - 9 * e - Math.sin(u * Math.PI) * 16]; }
    // 第 4 句：按關閉（不見）→ 又打開，來兩次
    const closed = () => ph === 'talk' && ORDER[i] === 3 && !calm() && ((lt > 0.9 && lt < 1.5) || (lt > 2.2 && lt < 2.8));
    function spots() {
      if (ph !== 'talk') return null;
      if (ORDER[i] === 1 && lt > TWO) return SHOPS.filter((s, n) => calm() || lt > TWO + 0.3 + n * 0.5);
      return SHOT[ORDER[i]].spot || null;
    }
    // 畫在最上面的小演出
    function fx(g) {
      if (ph !== 'talk') return;
      const c = calm(), q = c ? 9 : lt;
      if (ORDER[i] === 1 && lt <= TWO) inRift(g, t, c);
      if (ORDER[i] === 1 && lt > TWO) SHOPS.forEach((s, n) => { const u = q - TWO - 0.3 - n * 0.5; if (u > 0) { const by = c ? 0 : Math.floor(t * 3) % 2; R(g, '#1c1418', s[0] - 5, s[1] - 24 + by, 11, 11); for (let k = -3; k <= 3; k++) { R(g, '#ff5a5a', s[0] + k, s[1] - 19 + k + by, 2, 1); R(g, '#ff5a5a', s[0] + k, s[1] - 19 - k + by, 2, 1); } } });
      if (ORDER[i] === 2) { const e = Math.max(0, 1 - q * 1.6) * 14, x0 = 57 - e, x1 = 79 + e, y0 = 132 - e, y1 = 158 + e, bl = c || q < 0.6 || Math.floor(t * 4) % 2 ? '#57e389' : '#ffd84d';   // 掃描框鎖定修復師
        [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([x, y, a, b]) => { R(g, bl, a > 0 ? x : x - 5, y, 6, 1); R(g, bl, x, b > 0 ? y : y - 5, 1, 6); }); }
      if (ORDER[i] === 3) { const op = !closed(); if (op) { win(g, 66, 115, 20, 18, true); root.Spirit.drawTiny(g, 71, 121); } else { R(g, '#1c1418', 65, 123, 22, 3); R(g, '#8fe9ff', 66, 124, 20, 1); }
        if (!c && q < 3) { const d = Math.max(0, 0.9 - q) * 9, x = 84 + d, y = 117 + d; [[0, 0, 1], [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 3], [1, 5, 1]].forEach(([a, b, w]) => { R(g, '#1c1418', x + a - 1, y + b, w + 2, 1); R(g, '#fff', x + a, y + b, w, 1); }); } }   // 游標按叉叉
      if (ORDER[i] === 4) { const u = c ? 1 : cl((q - 0.7) / 0.9);   // 視窗被噴嚏震碎，叉叉飛走
        if (u <= 0) { const s = q > 0.25 && !c ? Math.round(Math.sin(t * 40)) : 0; win(g, 46 + s, 116, 20, 18, true); root.Spirit.drawTiny(g, 51 + s, 122); }
        else { for (let k = 0; k < 14; k++) { const a = k * 0.45, d = u * (14 + k % 4 * 5); if (u < 1) R(g, k % 3 ? '#dfe6f2' : '#5a8fb8', 56 + Math.cos(a) * d, 125 + Math.sin(a) * d * 0.8, 3, 2); } if (u < 1) for (let k = -2; k <= 2; k++) { R(g, '#ff5a5a', 66 + u * 18 + k, 118 - u * 26 + k, 2, 1); R(g, '#ff5a5a', 66 + u * 18 + k, 118 - u * 26 - k, 2, 1); } } }
      if (ORDER[i] === 5 && q > 0.7) heart(g, 57, 130 - (c ? 0 : Math.round(Math.sin(t * 4) * 1.5)));
      if (ORDER[i] === 6) { const P = [[47, 154], [47, 140], [47, 126], [47, 112], [45, 98], [45, 84], [45, 70], [45, 58]]; P.forEach(([x, y], n) => { const on = c || Math.floor(t * 8) % (P.length + 3) >= n; if (on) { R(g, '#ffd84d', x - 2, y, 5, 1); R(g, '#ffd84d', x - 1, y - 1, 3, 1); R(g, '#ffd84d', x, y - 2, 1, 1); } }); }
    }
    return {
      tick,
      next() { if (ph === 'pre') { if (preSaid) { o.onHide(); to('rift'); } return; } if (ph !== 'talk') return; if (i < LINES_N - 1) { i++; lt = 0; o.onSay(i); } else { to('done'); o.onHide(); o.onDone(); } },
      view: () => ({ G, char: 'xiu', fx, shot: cam.get(), spot: spots(), noDan: ph === 'rift' || ph === 'pre' || (ph === 'talk' && (ORDER[i] === 3 || (ORDER[i] === 4 && !calm() && lt < 0.7))), danAt: dan.map(Math.round), pcHot: ph === 'out' || (ph === 'talk' && ORDER[i] === 3),
        shift: ph === 'rift' ? 0 : ph === 'out' ? (u => u * u * (3 - 2 * u))(cl(pt / OUT)) : 1,
        op: { k: skyAt(t), rift: riftAt(t), lit: n => shopLit(n, t), human: id => humanAt(id, t), mons: (g, r) => mons(g, t, calm(), r), flash: !calm() && riftAt(t) > 0 && riftAt(t) < 1 && Math.floor(t * 12) % 5 === 0 } }),
      fade: () => 0,
      get music() { return ph === 'pre' || (ph === 'rift' && t < 1) ? null : 'rift'; },   // 12/2 煦恩：前一秒安靜（上一首漸弱），裂縫打開起一路懸疑到彈彈講完，不再換曲
      get phase() { return ph; }, get line() { return i; },
    };
  }

  root.OpenScene = { create, camera, SHOT, ORDER, IDS, END, skyAt, riftAt, badAt, suckAt, shopLit, humanAt, monAt };
})(typeof window !== 'undefined' ? window : globalThis);
