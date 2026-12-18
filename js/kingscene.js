// 三間店修好後打倒亂碼之王（E1）；店還沒全修好時是 createDark：跑出來、發現好暗、逃回裂縫。（2026-12-01 煦恩：改到主畫面演，看得到牠說話、慢慢變回原樣）。照 樣本/亂碼之王回到主畫面模擬.html。
// 裂縫裡掉出來 → 沿階梯跳下來 → 六句話（講著講著亂碼剝落、縮小）→ 主角走到旁邊、停一下 → 淡出。
// KingScene.create(opts)：opts.calm()、opts.onSay(i)、opts.onHide()（話講完）、opts.onEnd()（全黑的那一刻）、opts.onDone()（淡入完）。
//   tick(dt) 前進；view() 交給 HomeScene.draw 的參數（over、cam、heroX、danAt、scared、hide）；fade() 黑幕透明度；next() 下一句。
(function (root) {
  'use strict';
  // 每一句：p＝亂碼剝落多少、s＝身體大小（台詞在 Spirit.LINES.e1，同樣順序）
  const STEP = [{ p: 0, s: 2.2 }, { p: 0, s: 2.2 }, { p: 0.25, s: 1.9 }, { p: 0.5, s: 1.6 }, { p: 0.75, s: 1.3 }, { p: 1, s: 1 }];
  const KX = 25, KY = 159, PATH = [[45, 42], [45, 78], [46, 106], [46, 130], [KX, KY]];   // 演完的位置＝牠之後睡覺的位置（homescene.js 的 RES.m4）
  const T = { fall: 0.9, walk: 2.2, talk: 3.3, turn: 1.5, hold: 2.6, fade: 0.6, black: 0.15 };
  const cl = v => Math.max(0, Math.min(1, v)), ez = u => u * u * (3 - 2 * u), mix = (a, b, u) => a + (b - a) * u;

  let oc = null;
  // 先畫在小畫布再放大，像素之間才不會有縫。x＝中心、feet＝腳底、p＝剝落比例（1＝瞌睡王）、shake＝亂碼抖幾格
  function king(g0, x, feet, s, p, t, shake, calm) {
    if (!oc) { oc = document.createElement('canvas'); oc.width = oc.height = 48; }
    const g = oc.getContext('2d'), R = root.ResArt, w = 15, h = 15, X = 16, Y = 23, rect = (c, a, b, ww, hh) => { g.fillStyle = c; g.fillRect(Math.round(a), Math.round(b), ww, hh); };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 48, 48);
    if (p >= 1) R.draw(g, 'm4', X, Y, calm ? 0 : t);
    else {
      const c = p <= 0 ? -3 : Math.round(h * p);
      if (c > 0) { g.save(); g.beginPath(); g.rect(0, 0, 48, Y + c); g.clip(); R.draw(g, 'm4', X, Y, 0); g.restore(); }
      for (let y = Math.max(0, c); y < h; y++) { const dx = shake && !calm ? Math.round(Math.sin(y * 7.3 + Math.floor(t * 18) * 2.1) * shake) : 0; g.save(); g.beginPath(); g.rect(0, Y + y, 48, 1); g.clip(); R.drawBad(g, 'm4', X + dx, Y); g.restore(); }
      if (c > 0) { rect('#fff6d0', X - 2, Y + c, w + 4, 1); if (!calm) for (let j = 0; j < 9; j++) rect(j % 2 ? '#57e3d4' : '#ff4ad8', X + w / 2 + Math.sin(j * 2.4 + 1) * w * 0.65, Y + c - 1 - ((t * 9 + j * 2.3) % 12), j % 3 ? 1 : 2, 1); }
      else if (!calm) for (let j = 0; j < 8; j++) rect(j % 2 ? '#57e389' : '#ff4ad8', X + w / 2 + Math.sin(j * 5 + Math.floor(t * 6)) * w * 0.7, Y + h / 2 + Math.cos(j * 3 + Math.floor(t * 6)) * h * 0.6, 1, 1);
    }
    g0.imageSmoothingEnabled = false; g0.drawImage(oc, x - 24 * s, feet - 38 * s, 48 * s, 48 * s);
  }

  function create(o) {
    const calm = () => !!(o.calm && o.calm());
    let ph = 'in', t = 0, pt = 0, i = 0, from = STEP[0], now = STEP[0], cam = 0, hero = 62, dan = [50, 128], ended = false;
    const to = n => { ph = n; pt = 0; };
    const toward = (v, target, k, dt) => v + (target - v) * (calm() ? 1 : 1 - Math.pow(1 - k, dt * 60));
    function tick(dt) {
      t += dt; pt += dt;
      if (ph === 'in' && pt >= T.talk) { to('talk'); o.onSay(0); }
      else if (ph === 'hold' && pt >= T.hold) to('out');
      else if (ph === 'out' && pt >= T.fade + T.black) { to('back'); ended = true; cam = 0; hero = 62; dan = [50, 128]; o.onEnd(); }
      else if (ph === 'back' && pt >= T.fade) { to('done'); o.onDone(); return; }
      if (ended) return;
      const talk = ph !== 'in';
      cam = toward(cam, talk ? 1 : pt > T.walk ? cl((pt - T.walk) / 1.1) : 0, 0.06, dt);
      const th = talk && i >= 4 ? 43 : 62, td = !talk ? [50, 128] : ph === 'talk' ? [42, 124] : [44, 127];
      hero = calm() ? th : hero + Math.sign(th - hero) * Math.min(Math.abs(th - hero), dt * 24);
      dan = dan.map((v, k) => toward(v, td[k], 0.05, dt));
    }
    function over(g) {
      const c = calm(), sh = (x, y, w) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w), 1); };
      if (ended) return;
      if (ph === 'in') {
        if (pt < T.fall) { const q = cl((pt - 0.3) / 0.6); if (q > 0) { g.save(); g.globalAlpha = q; king(g, 45, 36 + 10 * q, 0.3 + 0.4 * q, 0, t, 1.6, c); g.restore(); } return; }
        const u = cl((pt - T.fall) / 2.2) * 4, k = Math.min(3, Math.floor(u)), f = u - k, x = mix(PATH[k][0], PATH[k + 1][0], f), y = mix(PATH[k][1], PATH[k + 1][1], f), s = mix(0.7, 2.2, u / 4);
        sh(x, y, 15 * s); king(g, x, y - (c ? 0 : Math.sin(f * Math.PI) * 8), s, 0, t, 1.6, c);
        return;
      }
      const L = STEP[i], u = ph === 'talk' ? ez(cl(pt / T.turn)) : 1, p = mix(from.p, L.p, u), s = mix(from.s, L.s, u);
      now = { p, s };
      const hop = !c && ph === 'talk' && (i === 0 || i === 2) ? Math.abs(Math.sin(t * 7)) * 1.2 : 0;
      sh(KX, KY, 15 * s); king(g, KX, KY - hop, s, p, t, p >= 1 ? 0 : (1 - p) * 1.6 + 0.3, c);
    }
    return {
      tick, over,
      next() { if (ph !== 'talk') return; if (i < STEP.length - 1) { from = now; i++; pt = 0; o.onSay(i); if (i === 5 && o.onSound) o.onSound('soothe'); } else { to('hold'); o.onHide(); } },
      // 演的時候：黏黏麵團站的位置讓給牠；瞌睡王由這裡畫
      view: () => (ended ? {} : { over, cam: ez(cl(cam)), heroX: Math.round(hero), danAt: dan.map(Math.round), scared: ph === 'in' || (ph === 'talk' && i < 2), pcHot: ph === 'talk' && (i === 2 || i === 3), hideM1: ph !== 'in' || pt > 2.9, hideM4: true }),
      // 發狂 → 說出害怕安靜 → 有人陪的搖籃曲
      get music() { return ph === 'in' || (ph === 'talk' && i < 2) ? 'king' : ph === 'talk' && i < 4 ? 'lonely' : 'lull'; },
      fade: () => (ph === 'out' ? cl(pt / T.fade) : ph === 'back' ? 1 - cl(pt / T.fade) : 0),
      get phase() { return ph; }, get line() { return i; },
    };
  }

  // 太暗逃跑：opts.onSay(i)、onHide()、onDone()。只有三句（Spirit.LINES.kingDark）：牠一句、逃走之後彈彈兩句
  const DARK = [[45, 42], [45, 72], [46, 104]];
  function createDark(o) {
    const calm = () => !!(o.calm && o.calm());
    let ph = 'in', t = 0, pt = 0, i = 0, dan = [50, 128];
    const to = n => { ph = n; pt = 0; };
    function tick(dt) {
      t += dt; pt += dt;
      if (ph === 'in' && pt >= 3.4) { to('talk'); o.onSay(0); }
      else if (ph === 'run' && pt >= 1.7) { to('dan'); i = 1; o.onSay(1); }
      const td = ph === 'dan' ? [52, 96] : [50, 128];
      dan = dan.map((v, k) => v + (td[k] - v) * (calm() ? 1 : 1 - Math.pow(0.95, dt * 60)));
    }
    function over(g) {
      const c = calm(), q = ph === 'in' ? cl((pt - 2.4) / 0.8) : ph === 'talk' ? 1 : ph === 'run' ? 1 - cl(pt / 1.4) : 0;
      if (q) { g.fillStyle = `rgba(8,6,26,${(0.55 * q).toFixed(3)})`; g.fillRect(-120, -240, 400, 700); }
      if (ph === 'dan') return;
      let u, sc;
      if (ph === 'in') {
        if (pt < T.fall) { const a = cl((pt - 0.3) / 0.6); if (a > 0) { g.save(); g.globalAlpha = a; king(g, 45, 36 + 10 * a, 0.3 + 0.4 * a, 0, t, 1.6, c); g.restore(); } return; }
        u = cl((pt - T.fall) / 1.5) * 2;
      } else u = ph === 'talk' ? 2 : 2 * (1 - cl(pt / 1.1));
      const k = Math.min(1, Math.floor(u)), f = u - k, x = mix(DARK[k][0], DARK[k + 1][0], f), y = mix(DARK[k][1], DARK[k + 1][1], f), still = u >= 2;
      sc = mix(0.7, 1.8, u / 2);
      const look = still && !c ? Math.round(Math.sin(pt * (ph === 'talk' ? 5 : 2.2)) * 2) : 0, out = ph === 'run' ? cl((pt - 1.1) / 0.4) : 0;
      if (ph === 'talk' && !c) for (let j = 0; j < 5; j++) {   // 發狂：身邊一條一條的雜訊
        const n = Math.floor(t * 7) + j * 13, yy = y - 34 + (n * 17) % 40;
        g.fillStyle = j % 2 ? 'rgba(255,74,216,.55)' : 'rgba(87,227,212,.5)'; g.fillRect(Math.round(x - 26 + (n * 7) % 20), Math.round(yy), 8 + (n * 5) % 22, 1);
      }
      g.save(); g.globalAlpha = 1 - out;
      king(g, x + look, y - (u > 0 && u < 2 && !c ? Math.sin(f * Math.PI) * 8 : 0) - out * 8, sc * (1 - 0.5 * out), 0, t, ph === 'talk' ? 3 : 1.6, c);
      g.restore();
    }
    return {
      tick, over,
      next() { if (ph === 'talk') { o.onHide(); if (o.onSound) o.onSound('flee'); to('run'); } else if (ph === 'dan') { if (i === 1) { i = 2; o.onSay(2); } else { o.onHide(); to('done'); o.onDone(); } } },
      view: () => ({ over, danAt: dan.map(Math.round), scared: ph === 'in' || ph === 'talk', pcHot: ph === 'talk' }),
      get music() { return ph === 'in' || ph === 'talk' ? 'rift' : ph === 'run' ? 'king' : 'dan'; },   // 好暗 → 逃跑 → 彈彈
      fade: () => 0,
      get phase() { return ph; }, get line() { return i; },
    };
  }

  root.KingScene = { createDark, create, STEP, T, KX, KY };
})(typeof window !== 'undefined' ? window : globalThis);
