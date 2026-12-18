// 小鎮天亮（E2，2026-12-01 步驟 5，劇本 E2）：打倒過亂碼之王（E1 看過）而且三間店任務都完成，回主畫面演一次。
// 黑一下變成深夜 → 鎮長數路燈 → 太陽升起、麵包出爐、鐘樓報時、零件碰響 → 三句 → 大家跳一下，回到自由遊玩。
// 上半部是時間表（純函式，測試會看）；DawnScene.create(opts) 跟 kingscene.js 同一種介面：
//   opts.calm()、from 開演時的天色、G 重看時用的小鎮、onSay(i)、onHide()、onSound(名字)、onEnd()（三句講完，記成看過）、onDone()
(function (root) {
  'use strict';
  const cl = v => Math.max(0, Math.min(1, v)), ez = u => u * u * (3 - 2 * u);
  const DARK = 0.7, LIGHT = 1.6, COUNT = [2.1, 3.0, 3.9], RISE = 4.9, RISEN = 8.4, TALK = 9.4, END = 2.4, TWO = 2.6, LINES_N = 3;
  const LAMPS = [[36, 108], [57, 154], [55, 62]];             // 三盞路燈（homescene.js 同一組位置）
  const SHOW = [{ at: 5.6, s: 'oven' }, { at: 6.5, s: 'bell' }, { at: 7.5, s: 'clink' }];   // 麵包店、鐘錶店、工具店
  // 天色：DARK 以前還是原本的樣子（from），黑一下之後是深夜，再慢慢亮到完整的早晨
  const skyAt = (t, from) => (t < DARK ? from : ez(cl((t - RISE) / (RISEN - RISE))));
  const sunAt = t => (t < RISE ? 0 : ez(cl((t - RISE) / (RISEN + 0.6 - RISE))));
  const fadeAt = t => (t < DARK ? cl(t / (DARK - 0.1)) : 1 - cl((t - DARK) / (LIGHT - DARK)));

  // 每句鏡頭看哪裡（w 沒給＝整個小鎮）；第 1 句先看鎮長，TWO 秒後換瞌睡王
  const MAYOR = { x: 78, y: 48, z: 1.7 }, KING = { x: 24, y: 141, z: 2 };
  const SHOT = [MAYOR, null, { x: 58, y: 131, z: 1.8 }], DAN = [[50, 128], [52, 122], [50, 130]];

  const INK = '#1c1418', R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const DIGIT = { 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'] };
  function balloon(g, x, y, n) {
    R(g, INK, x - 5, y - 1, 10, 15); R(g, INK, x - 6, y, 12, 13); R(g, '#fff6e0', x - 5, y, 10, 13); R(g, INK, x - 1, y + 13, 2, 2);
    DIGIT[n].forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '1') R(g, '#b03a52', x - 3 + c * 2, y + 2 + r * 2, 2, 2); }));
  }
  const ring = (g, x, y, r, c) => { for (let k = 0; k < 20; k++) R(g, c, x + Math.cos(k * 0.314) * r, y + Math.sin(k * 0.314) * r, 1, 1); };
  const note = (g, x, y, c) => { R(g, INK, x - 1, y - 1, 6, 8); R(g, c, x + 2, y, 1, 5); R(g, c, x + 3, y, 1, 2); R(g, c, x, y + 4, 3, 2); };
  // 三間店的聲音：t＝那間店開始多久（秒）
  function shopFx(g, i, t, calm) {
    if (t < 0) return;
    const p = calm ? 0.35 : (t % 2.6) / 2.6;
    if (i === 0) {   // 麵包出爐：熱呼呼的麵包從門口上方冒出來
      const u = calm ? 1 : cl(t / 0.5), y = 116 - u * 6;
      for (let k = 0; k < 3; k++) { const q = calm ? 0.4 : (t * 0.7 + k / 3) % 1; R(g, `rgba(255,250,235,${(0.8 * (1 - q)).toFixed(2)})`, 17 + k * 4 + Math.round(Math.sin(q * 6 + k) * 1.2), y - 3 - q * 9, 2, 2); }
      R(g, INK, 15, y, 13, 6); R(g, INK, 16, y - 1, 11, 8); R(g, '#e8a050', 16, y, 11, 5); R(g, '#f8d090', 17, y, 9, 1); R(g, '#b8702a', 16, y + 5, 11, 1);
      [18, 21, 24].forEach(x => R(g, '#8a4a1a', x, y + 1, 1, 2));
    } else if (i === 1) {   // 鐘樓報時：一圈一圈的聲波、音符
      [0, 0.5].forEach(d => { const q = calm ? 0.5 + d * 0.4 : (p * 2 + d) % 1; ring(g, 21, 80, 7 + q * 13, `rgba(255,216,77,${(0.9 * (1 - q)).toFixed(2)})`); });
      const b = calm ? 0 : Math.round(Math.sin(t * 5) * 1.5); note(g, 33, 70 + b, '#ffd84d'); note(g, 5, 66 - b, '#57e3d4');
    } else {   // 零件碰響：齒輪轉、火花
      const x = 68, y = 70, a = calm ? 0 : t * 1.6;
      for (let k = 0; k < 8; k++) { const v = a + k * Math.PI / 4; R(g, INK, x + Math.cos(v) * 6 - 1.5, y + Math.sin(v) * 6 - 1.5, 4, 4); }
      for (let k = 0; k < 8; k++) { const v = a + k * Math.PI / 4; R(g, '#c8c8d4', x + Math.cos(v) * 6 - 0.5, y + Math.sin(v) * 6 - 0.5, 2, 2); }
      for (let dy = -5; dy <= 5; dy++) { const w = Math.round(Math.sqrt(25 - dy * dy)); R(g, dy < -2 ? '#e4e4ec' : '#a8a8b6', x - w, y + dy, w * 2 + 1, 1); }
      R(g, INK, x - 1, y - 1, 3, 3);
      if (calm || p < 0.35) for (let k = 0; k < 5; k++) { const d = 8 + (calm ? 3 : p * 20), v = -0.2 - k * 0.6; R(g, k % 2 ? '#ffd84d' : '#fff6c0', x + Math.cos(v) * d, y + Math.sin(v) * d * 0.8, 2, 1); }
    }
  }

  function create(o) {
    const calm = () => !!(o.calm && o.calm()), cam = root.OpenScene.camera();
    let ph = 'in', t = 0, pt = 0, i = 0, lt = 0, up = 0, snd = 0, dan = DAN[0].slice();
    const to = n => { ph = n; pt = 0; };
    const sound = n => { if (o.onSound) o.onSound(n); };
    const CUE = COUNT.map(at => ({ at, s: 'tap' })).concat(SHOW);
    const shot = () => (ph !== 'talk' ? null : i === 0 && lt > TWO ? KING : SHOT[i]);
    function tick(dt) {
      t += dt; pt += dt; lt += dt;
      while (snd < CUE.length && t >= CUE[snd].at) sound(CUE[snd++].s);
      if (ph === 'in' && t >= TALK) { to('talk'); lt = 0; o.onSay(0); }
      else if (ph === 'end' && pt >= END) { to('done'); o.onDone(); return; }
      const e = (n, k) => (calm() ? 1 : 1 - Math.pow(1 - k, dt * 60));
      up += ((ph === 'talk' ? 1 : 0) - up) * e(0, 0.09);
      cam.to(shot(), dt, calm());
      const T = ph === 'talk' ? DAN[i] : DAN[0]; dan = dan.map((v, n) => v + (T[n] - v) * e(0, 0.08));
    }
    function over(g) {
      const c = calm();
      root.ResArt.draw(g, 'm4', 17, 144, c ? 0 : t);   // 瞌睡王再畫一次在最前面，不被老闆擋住
      if (t >= DARK && t < RISE) COUNT.forEach((at, n) => { if (t >= at) { const u = c ? 1 : cl((t - at) / 0.18), [x, y] = LAMPS[n]; balloon(g, Math.min(83, x), y - 46 + Math.round((1 - u) * 4), 7 + n); } });
      if (ph !== 'talk' || i !== 2) SHOW.forEach((s, n) => shopFx(g, n, t - s.at, c));
      if (ph === 'end' && !c) for (let k = 0; k < 26; k++) { const q = (pt * 0.5 + k / 26) % 1; R(g, ['#ff9aa8', '#ffd84d', '#fff6e0', '#8fd0a0'][k % 4], (k * 37) % 90 + Math.sin(q * 8 + k) * 3, 8 + q * 150, 2, 2); }   // 花瓣
    }
    const hop = id => (calm() ? 0 : ph === 'end' ? Math.round(Math.abs(Math.sin(pt * 6 + id.length)) * 6)
      : id === 'mayor' && COUNT.some(at => t >= at && t < at + 0.4) ? 4 : id === 'mayor' && ph === 'talk' && i === 0 && lt < TWO ? Math.round(Math.abs(Math.sin(lt * 7)) * 4) : 0);
    return {
      tick, over,
      next() { if (ph !== 'talk' || (i === 0 && lt < 0.4)) return; if (i < LINES_N - 1) { i++; lt = 0; o.onSay(i); } else { to('end'); o.onHide(); o.onEnd(); } },
      view: () => Object.assign({ k: skyAt(t, o.from === undefined ? 0.75 : o.from), sun: sunAt(t), over, hop, noWalk: true, shot: cam.get(), shift: up, danAt: dan.map(Math.round), fixAt: null }, o.G ? { G: o.G } : null),
      get music() { return t < RISE ? 'lull' : 'dawn'; },   // 深夜（瞌睡王的搖籃曲）→ 天亮
      fade: () => fadeAt(t),
      get phase() { return ph; }, get line() { return i; },
    };
  }
  root.DawnScene = { create, skyAt, sunAt, fadeAt, DARK, RISE, RISEN, TALK, LAMPS, SHOW };
})(typeof window !== 'undefined' ? window : globalThis);
