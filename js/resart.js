// 居民圖（2026-11-24 小鎮改版第 2 段）：怪物修好後住進小鎮的樣子。小鎮街景、居民名冊共用。
// 圖與配色照 樣本/夥伴與居民造型.html 的 RES／MAP：修好後換暖色＋一個代表工作的小配件。
// ResArt.draw(ctx, id, x, y, t, flip)：畫修好後的樣子（x、y 是圖的左上角；配件會畫在圖的外面一點；瞌睡王的 Zzz 會動）。
// ResArt.drawBad(ctx, id, x, y, sil)：壞掉時的原色；sil 為 true 畫成深色剪影（名冊裡還沒打倒過的）、'gray' 畫成灰色剪影（打倒過但店還壞著）。
// ResArt.size(id)：{ w, h } 圖本身的寬高（不含配件）。
(function (root) {
  'use strict';
  const INK = '#1c1418';
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  function spr(g, map, p, x, y, flip) {
    map.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const k = row[flip ? row.length - 1 - c : c];
        if (k !== '.' && p[k]) rect(g, p[k], x + c, y + r, 1, 1);
      }
    });
  }

  const MAP = {
    slime: ['..KKKKKKKK..', '.KDDDDDDDDK.', 'KDLLMMMMMLDK', 'KDLMMMFMMMDK', '.KDMWKWKMDK.', '.KDMWKWKMDK.', '.KDPMKKMPDK.', '.KDMMMMMMDK.', '.KDDDDDDDDK.', '.KKKKKKKKKK.'],   // 12/2 吐司片
    bat: ['K.........K', 'KK..K.K..KK', 'KMK.KMK.KMK', 'KMMKMMMKMMK', 'KMMMWMWMMMK', '.KMMMMMMMK.', '..KMKKKMK..', '...K...K...'],
    cube: ['K..K..K..K', 'KKKKKKKKKK', 'KMMMMMMMLK', 'KMWWMMWWMK', 'KMWKMMKWMK', 'KMMMMMMMMK', 'KMKKKKKKMK', 'KMMMMMMMDK', 'KDDDDDDDDK', 'KKKKKKKKKK'],
    can: ['...KKKKK...', '..KLLLLLK..', '.KLLKKKLLK.', '.KLKYYYKLK.', 'KKLLKKKLLKK', 'KMMMMMMMMMK', 'KMWWMMMWWMK', 'KMWKMMMWKMK', 'KMMMMMMMMMK', 'KDMMMMMMMDK', 'KDDDDDDDDDK', '.KKKKKKKKK.'],
    big: ['.K.....K.....K.', '.KK...KYK...KK.', '.KYK.KYYYK.KYK.', '.KYYKYYYYYKYYK.', 'KKKKKKKKKKKKKKK', 'KMMMMMMMMMMMMLK', 'KMMWWWMMMWWWMMK', 'KMMWRKMMMKRWMMK', 'KMMWWWMMMWWWMMK', 'KMMMMMMMMMMMMMK', 'KMKWKWKWKWKWKMK', 'KMKKKKKKKKKKKMK', 'KMMMMMMMMMMMMDK', 'KDDDDDDDDDDDDDK', 'KKKKKKKKKKKKKKK'],
  };

  // 每種居民：圖、壞掉的原色 pb、修好後的顏色 pg、配件 ex（畫在修好後的圖上面）
  const RES = {
    m1: { m: 'slime', pb: { K: '#000', M: '#7ac040', L: '#c0f080', D: '#3a6a20', W: '#fff', P: '#9ad85a', F: '#c0f080' }, pg: { K: INK, M: '#fff3de', L: '#ffffff', D: '#e0a860', W: '#fff', P: '#ff9aa8', F: '#ffffff' },
      ex() { /* 12/2 吐司片：腮紅、嘴巴、麵粉點都畫在圖裡了 */ } },
    m2: { m: 'bat', pb: { K: '#000', M: '#8a4fd0', W: '#ffd84d' }, pg: { K: INK, M: '#b896e8', W: '#ffe9a0' },
      ex(g, x, y) { rect(g, INK, x + 5, y + 8, 1, 1); rect(g, INK, x + 3, y + 9, 5, 3); rect(g, '#f0c040', x + 4, y + 9, 3, 2); rect(g, '#fff0a0', x + 4, y + 9, 1, 1); rect(g, '#ff9aa8', x + 2, y + 5, 1, 1); rect(g, '#ff9aa8', x + 8, y + 5, 1, 1); } },
    m3: { m: 'cube', pb: { K: '#000', M: '#d06a3a', L: '#ffa070', D: '#7a3a1a', W: '#fff' }, pg: { K: INK, M: '#e8a060', L: '#ffd0a0', D: '#a86a3a', W: '#fff' },
      ex(g, x, y) { rect(g, INK, x - 1, y - 3, 12, 3); rect(g, '#f2d13a', x, y - 3, 10, 2); rect(g, '#fff0a0', x + 2, y - 3, 3, 1); rect(g, '#ff9aa8', x + 1, y + 5, 1, 1); rect(g, '#ff9aa8', x + 8, y + 5, 1, 1); } },
    m5: { m: 'can', pb: { K: '#000', M: '#e0b838', L: '#f8e070', D: '#8a6a18', W: '#fff', Y: '#d8d8d8' }, pg: { K: INK, M: '#f0d060', L: '#fff0a0', D: '#b08a30', W: '#fff', Y: '#e8e8e8' },
      ex(g, x, y) { rect(g, INK, x + 2, y + 8, 7, 1); rect(g, '#ffffff', x + 3, y + 9, 5, 2); rect(g, '#e87ab0', x + 5, y + 9, 1, 1); rect(g, '#ff9aa8', x + 1, y + 8, 1, 1); rect(g, '#ff9aa8', x + 9, y + 8, 1, 1); } },
    m6: { m: 'can', pb: { K: '#000', M: '#a8782a', L: '#d8a850', D: '#5a3a10', W: '#fff', Y: '#b8b8b8' }, pg: { K: INK, M: '#c8a050', L: '#f0d090', D: '#7a5a20', W: '#fff', Y: '#d8d8d8' },
      ex(g, x, y) { rect(g, INK, x + 1, y - 2, 9, 3); rect(g, '#3a6fd8', x + 2, y - 2, 7, 2); rect(g, INK, x + 8, y, 3, 1); rect(g, '#ffd84d', x + 5, y - 2, 1, 1); rect(g, '#ffd84d', x + 2, y + 6, 1, 1); } },
    m7: { m: 'cube', pb: { K: '#000', M: '#a83a2a', L: '#d86a50', D: '#5a1a12', W: '#fff' }, pg: { K: INK, M: '#5aa8a0', L: '#9ad8d0', D: '#2a6a64', W: '#fff' },
      ex(g, x, y) { rect(g, '#f4f4f4', x + 1, y + 2, 3, 1); rect(g, '#f4f4f4', x + 6, y + 2, 3, 1); rect(g, '#f4f4f4', x + 2, y + 6, 6, 1); rect(g, '#f4f4f4', x + 1, y + 7, 2, 1); rect(g, '#f4f4f4', x + 7, y + 7, 2, 1); rect(g, INK, x + 4, y + 7, 2, 1); } },
    m4: { m: 'big', pb: { K: '#000', M: '#9b3a9a', L: '#d070d0', D: '#4a1a54', W: '#fff', R: '#ff3030', Y: '#e0a040' }, pg: { K: INK, M: '#c8a0e0', L: '#ecd8f8', D: '#8a64a8', W: '#c8a0e0', R: '#c8a0e0', Y: '#f0c860' },
      ex(g, x, y, t) {
        rect(g, INK, x + 3, y + 7, 3, 1); rect(g, INK, x + 9, y + 7, 3, 1); rect(g, '#ff9aa8', x + 3, y + 9, 1, 1); rect(g, '#ff9aa8', x + 11, y + 9, 1, 1);
        const z = Math.floor((t || 0) * 1.5) % 3;
        for (let i = 0; i <= z; i++) { const zx = x + 15 + i * 3, zy = y + 1 - i * 3; rect(g, '#e8dcf8', zx, zy, 3, 1); rect(g, '#e8dcf8', zx + 1, zy + 1, 1, 1); rect(g, '#e8dcf8', zx, zy + 2, 3, 1); }
      } },
  };

  const mapOf = id => MAP[RES[id].m];
  function size(id) { const m = RES[id] && mapOf(id); return m ? { w: m[0].length, h: m.length } : { w: 0, h: 0 }; }
  function draw(g, id, x, y, t, flip) {
    const r = RES[id]; if (!r) return;
    spr(g, mapOf(id), r.pg, x, y, flip);
    r.ex(g, x, y, t);
  }
  const SIL = { K: '#16141c', M: '#262433', L: '#2c2a3a', D: '#1e1c28', W: '#262433', Y: '#2c2a3a', R: '#262433', P: '#262433', F: '#2c2a3a' };
  // 灰色剪影（11/25）：打倒過、但店還壞著，等著回家的居民
  const GRAY = { K: '#4a4858', M: '#8a8898', L: '#9a98a8', D: '#6a6878', W: '#a8a6b6', Y: '#9a98a8', R: '#8a8898', P: '#8a8898', F: '#9a98a8' };
  function drawBad(g, id, x, y, sil) {
    const r = RES[id]; if (!r) return;
    spr(g, mapOf(id), sil === 'gray' ? GRAY : sil ? SIL : r.pb, x, y);
  }

  root.ResArt = { draw, drawBad, size, ids: Object.keys(RES) };
})(typeof window !== 'undefined' ? window : globalThis);
