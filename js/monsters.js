// 怪物資料。name＝戰鬥裡、壞掉時的名字；resName／job＝回家後的名字與在做什麼（quote＝名冊短句，story＝名冊故事，12/1 照劇本 C2、C5～C8、D3）（11/24 煦恩選定，見名稱對照表.md）。
// moves：cover＝黏液蓋住數字（every 秒一次、count 格、最多 max 格）；
//        fake＝偷放假數字（every 秒一次、最多 max 個）。
// attackTime：攻擊倒數秒數（沒寫就是 40）。
// phases：魔王分段，血條每少三分之一換下一段。
(function (root) {
  'use strict';
  const MONSTERS = [
    {
      id: 'm1', name: T('monster.m1.name'), resName: T('monster.m1.resName'), job: T('monster.m1.job'), size: 4, map: 'blob', scale: 1,
      pal: { M: '#8fd14f', D: '#5a9a2c', W: '#ffffff', K: '#1d2b14', T: '#f4f4d0' },
      moves: { cover: { every: 12, count: 1, max: 2 } },
      moveName: '黏液',
      moveText: '每隔一陣子吐黏液蓋住盤面上的數字。填對一格就擦掉一塊。',
      story: T('monster.m1.story'),
      quote: T('monster.m1.quote'),
    },
    {
      id: 'm2', name: T('monster.m2.name'), resName: T('monster.m2.resName'), job: T('monster.m2.job'), size: 6, map: 'bat', scale: 1, fly: true,
      pal: { M: '#b07ad9', D: '#7a4aa8', W: '#ffffff', K: '#25143a', T: '#f4e8ff' },
      moves: { fake: { every: 15, max: 2 } },
      moveName: '雜訊',
      moveText: '偷偷在空格放假數字，看起來跟你填的很像。選那一格重新填對，就能揭穿它。',
      story: T('monster.m2.story'),
      quote: T('monster.m2.quote'),
    },
    {
      id: 'm3', name: T('monster.m3.name'), resName: T('monster.m3.resName'), job: T('monster.m3.job'), size: 6, map: 'cube', scale: 1, glitchy: true,
      pal: { M: '#e0874f', D: '#a85a2a', W: '#ffffff', K: '#3a1e0c', T: '#fff0e0' },
      attackTime: 28,
      moveName: '急躁',
      moveText: '動作特別快，攻擊倒數只有 28 秒。',
      story: T('monster.m3.story'),
      quote: T('monster.m3.quote'),
    },
    {
      id: 'm4', name: T('monster.m4.name'), resName: T('monster.m4.resName'), job: T('monster.m4.job'), size: 9, map: 'boss', scale: 2, boss: true,
      pal: { M: '#d94f6a', D: '#9a2a42', W: '#ffffff', K: '#2a0c14', T: '#ffe0e8', C: '#ffd84d', Y: '#57e3d4' },
      phases: [
        { moves: { cover: { every: 18, count: 2, max: 3 } }, name: '黏液' },
        { moves: { fake: { every: 20, max: 2 } }, name: '雜訊' },
        { moves: {}, attackTime: 45, name: '急躁' },
      ],
      moveName: '三段變身',
      moveText: '血條分三段，每打掉一段就換一招：黏液 → 雜訊 → 急躁。',
      story: T('monster.m4.story'),
      quote: T('monster.m4.quote'),
    },
    // 2026-11-19 波次模式新增：罐頭與兩隻頭目（亂碼之王記在 m4）。size 6＝出現在 6×6 波次
    {
      id: 'm5', name: T('monster.m5.name'), resName: T('monster.m5.resName'), job: T('monster.m5.job'), size: 6, map: 'can', scale: 1,
      pal: { M: '#e8d04a', D: '#a8902a', W: '#ffffff', K: '#3a3010', T: '#fff6c0', R: '#e0474f' },
      moveName: '硬殼',
      moveText: '殼比較硬，血比史萊姆多，走得也不慢。第 3 波起出現。',
      story: T('monster.m5.story'),
      quote: T('monster.m5.quote'),
    },
    {
      id: 'm6', name: T('monster.m6.name'), resName: T('monster.m6.resName'), job: T('monster.m6.job'), size: 6, map: 'can', scale: 1, boss: true,
      pal: { M: '#a8782a', D: '#5a3a10', W: '#ffffff', K: '#2a1a08', T: '#d8a850', R: '#ff5a3a' },
      moveName: '召喚',
      moveText: '每 6 秒叫出 2 隻史萊姆。被擊退只退一半、冰凍時間減半。第 5 波尾出現。',
      story: T('monster.m6.story'),
      quote: T('monster.m6.quote'),
    },
    {
      id: 'm7', name: T('monster.m7.name'), resName: T('monster.m7.resName'), job: T('monster.m7.job'), size: 6, map: 'cube', scale: 1, boss: true,
      pal: { M: '#a83a2a', D: '#5a1a12', W: '#ffffff', K: '#2a0c08', T: '#d86a50' },
      moveName: '召喚',
      moveText: '每 6 秒叫出 2 隻史萊姆。很硬、走得慢。第 10 波尾出現。',
      story: T('monster.m7.story'),
      quote: T('monster.m7.quote'),
    },
  ];
  root.MONSTERS = MONSTERS;
})(typeof window !== 'undefined' ? window : globalThis);
