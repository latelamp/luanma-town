// 修復師職業與跟班（不碰畫面，方便測試）。等級、技能已拿掉（2026-11-14）。
(function (root) {
  'use strict';

  // 2026-11-14 改成以迷宮為主：等級、經驗、技能、主線道具都拿掉，只留職業與裝備。
  // 職業在迷宮的加成在 maze.js 的 loadout；這裡的 battleOpts 只給每日挑戰用（裝備＋職業，沒有技能）。
  const SKILLS = []; // 舊技能資料已移除（存檔轉換時每級換 5 個亂碼碎片）

  // 2026-11-16 拿掉職業：專屬規則改成迷宮開局的「起始包」（maze.js 的 PACKS）。
  // CLASSES 只留名字：舊存檔穿著的職業裝（裝備畫面的「職業裝」標籤）還要顯示。
  const CLASSES = {
    knight: { name: '除錯騎士' },
    mage:   { name: '演算法師' },
    rogue:  { name: '亂碼盜賊' },
  };
  const canEvolve = () => false; // 不再選職業

  // 每日挑戰、教學戰鬥用的參數（裝備＋職業；數值沿用舊算法）
  function battleOpts(g) {
    const G = root.Gear ? root.Gear.total(g) : {}; // 穿著的裝備能力（gear.js）
    return {
      maxHearts: 3 + (G.heart || 0),
      reveal: G.peek || 0,
      shield: 0,
      rules: {
        comboStep: 0.25 + (G.combo || 0) * 0.005,
        critBonus: (G.crit || 0) / 100,
        attackBonus: G.dur || 0,
      },
    };
  }

  // 每日挑戰的金幣加成（裝備＋盜賊，沿用舊算法）
  const goldBonus = (g, reward) => Math.round(reward * (1 + (root.Gear ? root.Gear.total(g).gold : 0) / 100));

  // 跟班：打倒過的怪可以帶一隻，只是裝飾（沒有任何效果）
  const FOLLOWERS = {
    m1: { name: T('follower.m1.name') },
    m2: { name: T('follower.m2.name') },
    m3: { name: T('follower.m3.name') },
    m4: { name: T('follower.m4.name') },
    m5: { name: T('follower.m5.name') },
    m6: { name: T('follower.m6.name') },
    m7: { name: T('follower.m7.name') },
  };
  function setFollower(g, id) {
    if (id && (!FOLLOWERS[id] || !g.dex[id])) return { ok: false };
    g.follower = id || null;
    return { ok: true };
  }

  root.Hero = { SKILLS, CLASSES, FOLLOWERS, setFollower, battleOpts, canEvolve, goldBonus };
})(typeof window !== 'undefined' ? window : globalThis);
