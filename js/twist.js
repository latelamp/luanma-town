// 每局不一樣：盤面變化（2026-12-23 三選一模擬，預設關；選定後只留一種，字搬到語言檔）
// ice＝冰霜怪、weather＝裂縫天氣（fog 霧／star 流星／wind 大風）、lost＝迷路的居民。規則在這裡，wave.js 只在固定位置呼叫。
(function (root) {
  'use strict';
  const CFG = {
    iceFirst: 12, iceEvery: 16, iceHp: 1.6, iceLate: 6,           // 第 6 波起可以同時凍兩格
    fogCells: 3, fogLast: 16,                                    // 霧最多 16 秒自己散，不會卡住
    starFirst: 6, starEvery: 12, starLast: 8, starDmg: 30,
    windPush: 9,
    heal: 12, slow: 4, charge: 3, push: 22,
  };
  const WEATHER = {
    fog: { name: '起霧', rule: '填旁邊就吹散，還會充能', color: '#c9d6e8' },
    star: { name: '流星夜', rule: '填中有星星的格子，流星砸怪', color: '#ffd84d' },
    wind: { name: '大風', rule: '完成一排或一宮，把怪物吹退', color: '#9fe8c8' },
  };
  const LOST = {
    m1: { name: '黏黏麵團', does: '補血 ' + CFG.heal, color: '#ffd9a0' },
    m2: { name: '鐘樓小蝠', does: '怪物變慢 ' + CFG.slow + ' 秒', color: '#c9a8ff' },
    m3: { name: '方方', does: '整列修復充能 ' + CFG.charge, color: '#ffb070' },
    m5: { name: '小罐罐', does: '把怪物全部推開', color: '#ffe070' },
  };

  function create(kind, o, a) {
    if (kind === 'ice') root.Wave.KINDS.frost = { art: 'slime', dex: 'm1', hp: 14, atk: 2, xp: 2, speed: 0.75 };   // 冰霜怪：只有這個模式才加進怪物表
    const S = a.S, rng = a.rng, any = arr => arr[Math.floor(rng() * arr.length)];
    const W = kind === 'weather' ? (WEATHER[o.weather] ? o.weather : any(Object.keys(WEATHER))) : '';
    const tw = S.tw = { kind, weather: W, ice: {}, fog: new Set(), fogT: 0, star: null, starIn: CFG.starFirst, lost: null, show: null, saved: 0, iceIn: CFG.iceFirst, lastWho: '' };
    const empties = () => S.val.map((v, i) => i).filter(i => S.val[i] !== S.sol[i]);
    const near = (i, diag) => { const n = S.n, r = Math.floor(i / n), c = i % n, out = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { if ((!x && !y) || (!diag && x && y)) continue; const R = r + y, C = c + x; if (R >= 0 && C >= 0 && R < n && C < n) out.push(R * n + C); } return out; };
    const shuffled = arr => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

    function board() {
      tw.ice = {}; tw.star = null; tw.fog = new Set(); tw.lost = null;
      if (W === 'fog') {
        // 只蓋「蓋掉以後還是只有一個答案」的提示：玩家永遠不用猜
        const p = S.val.map((v, i) => S.given[i] ? v : 0);
        for (const i of shuffled(p.map((v, i) => v ? i : -1).filter(i => i >= 0 && near(i, true).some(j => !S.given[j])))) {
          if (tw.fog.size >= CFG.fogCells) break;
          const keep = p[i]; p[i] = 0;
          if (root.Sudoku.countSolutions(p.slice(), S.n, S.br, S.bc, 2) === 1) tw.fog.add(i); else p[i] = keep;
        }
        tw.fogT = CFG.fogLast;
      }
      if (kind === 'lost') { const who = any(Object.keys(LOST).filter(k => k !== tw.lastWho)); tw.lastWho = who; tw.lost = { i: any(empties().filter(i => !S.sp[i])), who }; }
    }
    // 冰住的格子：手填不進去；自動填（整列修復、炸彈格）直接敲開
    function block(i, auto) {
      if (!(i in tw.ice)) return false;
      if (auto) { delete tw.ice[i]; return false; }
      a.pop('凍住了！填旁邊敲開', 64, 12, '#bfe3ff'); a.snd('freeze'); return true;
    }
    const thaw = (i, why) => { delete tw.ice[i]; a.fx('ping', [i], '#bfe3ff'); a.snd('hitSmall'); if (why) a.pop('解凍', 64, 12, '#e0f4ff'); a.changed('board'); };
    function filled(i, auto) {
      near(i).forEach(j => { if (j in tw.ice) { const m = tw.ice[j]; thaw(j, true); if (m.hp > 0) { m.iceDone = true; a.later(0.2, () => a.hit(m, 10, '#bfe3ff', 'bolt')); } } });
      const off = near(i, true).filter(j => tw.fog.has(j));
      if (off.length) { off.forEach(j => tw.fog.delete(j)); if (!auto) S.charge = Math.min(a.ultNeed(), S.charge + off.length); a.fx('ping', [off[0]], '#e8f0ff'); a.snd('whoosh'); a.changed('ult'); }
      if (tw.star && tw.star.i === i) {
        tw.star = null; const f = a.front(), x = f ? f.x : 80;
        a.pop('流星！', x, 10, '#ffd84d'); S.fx.push({ k: 'meteor', t: 0, dur: 0.7, x });
        a.later(0.7, () => { a.snd('hitBomb'); S.shake = 0.35; S.fx.push({ k: 'blast', t: 0, dur: 0.5, x, r: 24, c: '#ffd84d' }); a.alive().filter(m => Math.abs(m.x - x) <= 26).forEach(m => { a.hit(m, CFG.starDmg, '#ffd84d', 'meteor'); a.shove(m, 6); }); });
      }
      if (tw.lost && tw.lost.i === i) {
        const who = tw.lost.who, L = LOST[who]; tw.lost = null; tw.saved++; tw.show = { who, t: 0 };
        a.banner(L.name + '：' + L.does + '！', L.color); a.snd('coin');
        if (who === 'm1') { S.hp = Math.min(S.maxHp, S.hp + CFG.heal); a.pop('+' + CFG.heal, 22, 10, '#ff8fa0'); }
        else if (who === 'm2') { S.slowLeft = Math.max(S.slowLeft, CFG.slow); a.snd('phase'); }
        else if (who === 'm3') S.charge = Math.min(a.ultNeed(), S.charge + CFG.charge);
        else a.alive().forEach(m => a.shove(m, CFG.push));
        a.changed('top'); a.changed('ult');
      }
    }
    function line() { if (W === 'wind') { tw.gust = 0.8; a.alive().forEach(m => a.shove(m, CFG.windPush)); a.snd('whoosh'); } }
    function step(dt) {
      if (tw.show && (tw.show.t += dt) > 2.2) tw.show = null;
      tw.gust = Math.max(0, (tw.gust || 0) - dt);
      if (S.lock) return;
      if (kind === 'ice') {
        for (const k of Object.keys(tw.ice)) if (tw.ice[k].hp <= 0 || empties().length <= 3) thaw(+k);   // 打倒就解凍；剩三格以內不凍，不會卡關
        tw.iceIn -= dt;
        if (tw.iceIn <= 0) { tw.iceIn = CFG.iceEvery; a.spawn('frost', 0, undefined, CFG.iceHp); }
        const max = a.waveOf(S.t) >= CFG.iceLate ? 2 : 1;
        S.mons.forEach(m => {
          if (m.kind !== 'frost' || m.iceDone || !a.ready(m) || m.x > 112 || Object.keys(tw.ice).length >= max || Object.values(tw.ice).includes(m)) return;
          const e = empties().filter(i => !(i in tw.ice) && near(i).some(j => S.val[j] !== S.sol[j])); if (e.length <= 4) return;
          tw.ice[any(e)] = m; a.snd('freeze'); a.pop('冰凍一格', m.x, 10, '#bfe3ff'); a.changed('board');
        });
      }
      if (tw.fog.size && (tw.fogT -= dt) <= 0) { tw.fog.clear(); a.snd('whoosh'); a.changed('board'); }
      if (W === 'star') {
        if (tw.star) { if ((tw.star.left -= dt) <= 0 || S.val[tw.star.i] === S.sol[tw.star.i]) { tw.star = null; a.changed('board'); } }
        else if ((tw.starIn -= dt) <= 0) { tw.starIn = CFG.starEvery; const e = empties(); if (e.length) { tw.star = { i: any(e), left: CFG.starLast }; a.snd('shield'); a.changed('board'); } }
      }
    }
    return { board, block, filled, line, step };
  }

  // 牌子上的字：這一局是什麼、怎麼玩
  function label(tw) {
    if (tw.kind === 'ice') return { name: '冰霜怪', rule: '打倒牠或填旁邊，就會解凍', color: '#bfe3ff' };
    if (tw.kind === 'lost') { const L = tw.lost && LOST[tw.lost.who]; return L ? { name: L.name + '迷路了', rule: '填對牠那格：' + L.does, color: L.color } : { name: '找到了', rule: '已經帶回 ' + tw.saved + ' 隻', color: '#9fe8c8' }; }
    return WEATHER[tw.weather];
  }
  // 居民小圖（盤面格子裡用），只畫一次
  const pics = {};
  function pic(id) {
    if (pics[id]) return pics[id];
    const z = root.ResArt.size(id), c = root.document.createElement('canvas'); c.width = 16; c.height = 17;
    root.ResArt.draw(c.getContext('2d'), id, Math.floor((16 - z.w) / 2), 17 - z.h - (id === 'm2' || id === 'm5' ? 4 : 1), 0);
    return (pics[id] = 'url(' + c.toDataURL() + ')');
  }
  // 舞台上的天氣和跳出來幫忙的居民
  function paint(g, S, W, GROUND, calm) {
    const tw = S.tw, t = calm ? 0 : S.t, px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    if (tw.weather === 'fog') { for (let i = 0; i < 9; i++) { g.globalAlpha = 0.13 + 0.03 * (i % 3); const y = 16 + (i * 7) % 28, w = 34 + (i * 13) % 30, x = ((i * 29 + t * (3 + i % 3)) % (W + 70)) - 66; px('#dfe8f4', x, y, w, 3); px('#dfe8f4', x + 5, y - 2, w - 12, 2); px('#dfe8f4', x + 8, y + 3, w - 14, 2); } g.globalAlpha = 1; }
    if (tw.weather === 'star') for (let i = 0; i < 5; i++) { const p = ((t * 0.35 + i * 0.21) % 1), x = W - p * 90 + i * 14, y = p * 26 - 4; g.globalAlpha = 0.9 * (1 - p); px('#fff6c4', x, y, 2, 2); px('#ffd84d', x + 2, y - 1, 2, 1); px('#ffb040', x + 4, y - 2, 3, 1); } 
    if (tw.weather === 'wind') { const k = tw.gust > 0 ? 3 : 1; for (let i = 0; i < 6 * k; i++) { const x = ((t * (46 + (i % 4) * 14) * (k > 1 ? 2 : 1) + i * 37) % (W + 30)) - 24, y = 6 + (i * 11) % 36; g.globalAlpha = k > 1 ? 0.75 : 0.35; px('#d8fff0', x, y, 12 + (i % 3) * 5, 1); if (i % 3 === 0) px('#8fd06a', x + 16, y - 2, 2, 2); } }
    g.globalAlpha = 1;
    if (tw.show && root.ResArt) { const z = root.ResArt.size(tw.show.who), q = tw.show.t, hop = calm ? 0 : Math.abs(Math.sin(q * 7)) * 6; root.ResArt.draw(g, tw.show.who, 38, Math.round(GROUND - z.h - hop - (tw.show.who === 'm2' ? 8 : tw.show.who === 'm5' ? 3 : 0)), q); }
  }
  root.Twist = { create, label, pic, paint, CFG, WEATHER, LOST };
})(typeof window !== 'undefined' ? window : globalThis);
