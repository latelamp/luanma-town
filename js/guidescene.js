// 教學打完回小鎮的說明（2026-12-01；12/13 縮成一句）：只帶一次——「點麵包店修好吧」→ 等麵團回家，其他的（工作台、出發）讓玩家自己摸索。
// 介面跟 kingscene.js 一樣；want 是現在等玩家點什麼（shop／bench），main.js 判斷點到了就呼叫 did()
(function (root) {
  'use strict';
  const BAKERY = { x: 24, y: 134, z: 1.75, spot: [[22, 138, 25, 29]] }, BENCH = { x: 72, y: 138, z: 1.9, spot: [[81, 144, 13, 15]] };
  // show：這句講的時候畫面看哪裡；want：等玩家點
  const STEPS = [Object.assign({ want: 'shop', res: true }, BAKERY), { pause: true }];   // 12/13 煦恩：太長，縮成一句；工作台改成碎片夠時亮驚嘆號
  function create(o) {
    let i = o.from || 0, t = 0, up = 0, ph = 'say', say = 0;
    const cam = root.OpenScene.camera();
    const lineOf = n => STEPS.slice(0, n).filter(s => !s.pause).length;
    const show = () => { const s = STEPS[i]; if (s.pause) { ph = 'wait'; o.onHide(); } else { ph = 'say'; o.onSay(lineOf(i), s); } };
    const adv = () => { i++; if (i >= STEPS.length) { ph = 'done'; o.onHide(); o.onDone(); } else show(); };
    return {
      guide: true,
      start: show,
      tick(dt) { t += dt; up += ((ph === 'say' ? 1 : 0) - up) * (o.calm() ? 1 : 1 - Math.pow(0.9, dt * 60)); const s = STEPS[Math.min(i, STEPS.length - 1)]; cam.to(s.z ? s : null, dt, o.calm()); if (ph === 'wait' && o.ready()) adv(); },
      next() { if (ph === 'say' && !STEPS[i].want) adv(); },
      get want() { return ph === 'say' ? STEPS[i].want || '' : ''; },
      did(k) { if (this.want === k) adv(); },
      view: () => ({ shift: up, shot: cam.get(), spot: ph === 'say' && STEPS[i].spot ? STEPS[i].spot : null }),
      music: 'dan', fade: () => 0, get phase() { return ph; }, get line() { return i; },
    };
  }
  root.GuideScene = { create, STEPS };
})(typeof window !== 'undefined' ? window : globalThis);
