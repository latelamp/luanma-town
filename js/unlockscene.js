// 新角色（2026-12-01）：店修好＝有資格（peek：店裡有個黑影探頭），花碎片解鎖（join：黑影跳出來、閃一下現出真面目、講四句加入）
// 介面跟 kingscene.js 一樣：tick、view、next、fade、phase
(function (root) {
  'use strict';
  const AT = { bao: { x: 11, y: 154, shot: { x: 24, y: 134, z: 1.75 }, spot: [[22, 138, 25, 29]] }, lei: { x: 10, y: 108, shot: { x: 24, y: 86, z: 1.75 }, spot: [[21, 84, 22, 32]] }, dun: { x: 59, y: 62, shot: { x: 70, y: 44, z: 1.75 }, spot: [[74, 42, 23, 30]] } };
  const cl = v => Math.max(0, Math.min(1, v));
  let cv = null;
  // 黑影：照角色的輪廓塗黑，兩顆亮眼睛
  function shade(g, id, x, y, t, eyes) {
    cv = cv || document.createElement('canvas'); cv.width = 20; cv.height = 28;
    const q = cv.getContext('2d'); root.HeroArt.draw(q, id, 4, 6, { calm: true, shadow: false });
    q.globalCompositeOperation = 'source-in'; q.fillStyle = '#0d0a1c'; q.fillRect(0, 0, 20, 28); q.globalCompositeOperation = 'source-over';
    g.drawImage(cv, Math.round(x) - 4, Math.round(y) - 26);
    if (eyes) { g.fillStyle = '#ffe9a0'; g.fillRect(Math.round(x) + 3, Math.round(y) - 12, 2, 2); g.fillRect(Math.round(x) + 7, Math.round(y) - 12, 2, 2); }
  }
  const q3 = (g, x, y) => { [[0, 0, 3], [2, 1, 1], [1, 2, 1], [1, 4, 1]].forEach(([a, b, w]) => { g.fillStyle = '#1c1418'; g.fillRect(x + a - 1, y + b - 1, w + 2, 3); }); [[0, 0, 3], [2, 1, 1], [1, 2, 1], [1, 4, 1]].forEach(([a, b, w]) => { g.fillStyle = '#ffd84d'; g.fillRect(x + a, y + b, w, 1); }); };
  function create(o) {
    const P = AT[o.id], cam = root.OpenScene.camera(), calm = () => !!o.calm(), FIRST = o.kind === 'join' ? 2.6 : 1.7;
    let ph = 'in', t = 0, pt = 0, i = 0, rung = false; const RING = o.kind === 'join' ? 1.75 : 0.7;
    return {
      get music() { return o.kind === 'join' ? (t < 1.75 ? 'peek' : 'join') : 'peek'; },   // 黑影躡手躡腳；現身那一刻換成歡迎
      tick(dt) { t += dt; pt += dt; if (!rung && t >= RING) { rung = true; if (o.onSound) o.onSound(o.kind === 'join' ? 'reveal' : 'pop'); } cam.to(ph === 'done' ? null : P.shot, dt, calm()); if (ph === 'in' && pt >= FIRST) { ph = 'talk'; o.onSay(0); } },
      next() { if (ph !== 'talk') return; if (i < o.lines - 1) o.onSay(++i); else { ph = 'done'; pt = 0; o.onHide(); o.onDone(); } },
      view: () => ({ shot: cam.get(), spot: ph === 'done' ? null : P.spot, shift: ph === 'done' ? 0 : 1, noDan: false,
        fx(g) {
          if (ph === 'done') return;
          const c = calm(), a = ph === 'in' ? pt : 99;
          if (o.kind === 'peek') {
            const up = c ? 1 : cl((a - 0.7) / 0.4), h = 15 * up + (c || up < 1 ? 0 : Math.round(Math.sin(t * 2.5)));
            g.save(); g.beginPath(); g.rect(P.x - 6, P.y - 40, 30, 40); g.clip(); shade(g, o.id, P.x, P.y + 20 - h, t, c || Math.floor(t * 1.4) % 5 > 0); g.restore();
            if (up >= 1) q3(g, P.x + 5, P.y - 27 - (c ? 0 : Math.floor(t * 3) % 2));
            return;
          }
          const u = c ? 1 : cl((a - 0.7) / 0.7), x = P.x, y = P.y - Math.sin(u * Math.PI) * 16 * (u < 1 ? 1 : 0), show = c || a > 1.75;
          if (!show) { if (u > 0) shade(g, o.id, x, y, t, true); if (a > 1.45) { g.fillStyle = `rgba(255,246,208,${cl((a - 1.45) / 0.3).toFixed(2)})`; g.beginPath(); g.arc(x + 6, P.y - 10, 4 + (a - 1.45) * 50, 0, 7); g.fill(); } return; }
          root.HeroArt.draw(g, o.id, x, P.y - 20, { t, calm: c });
          const f = cl((a - 1.75) / 0.7);
          if (f < 1) { g.fillStyle = `rgba(255,246,208,${(0.9 * (1 - f)).toFixed(2)})`; g.beginPath(); g.arc(x + 6, P.y - 10, 18 + f * 10, 0, 7); g.fill(); }
          if (!c) for (let k = 0; k < 10; k++) { const an = k * 0.63 + t, r = 13 + Math.sin(t * 5 + k) * 3; g.fillStyle = k % 2 ? '#ffd84d' : '#fff6c0'; g.fillRect(Math.round(x + 6 + Math.cos(an) * r), Math.round(P.y - 10 + Math.sin(an) * r), 1, 1); }
        } }),
      fade: () => 0, get phase() { return ph; }, get line() { return i; },
    };
  }
  root.UnlockScene = { create, AT };
})(typeof window !== 'undefined' ? window : globalThis);
