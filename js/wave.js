// 波次模式規則（2026-11-19 從 樣本/波次模式樣本三.html 搬來，數字和手感照樣本三，不重新調）。
// 不碰畫面：畫面（舞台、棋盤、特效、聲音）都透過 hooks 交給 waveui.js；沒有 hooks 也能在 node 裡跑（測試、快轉）。
// 局外：難度 DIFF、亂碼碎片公式 shardsOf、結算 settle、舊存檔轉換 convertOld、小鎮加成 bonusOf。
(function (root) {
  'use strict';

  // ===== 可調數值（樣本三最後一版） =====
  const CFG = {
    hp: 100, atkEvery: 2.3, baseSpeed: 4.5,
    waveLen: 30, hpGrow: 0.07, spdGrow: 0.035, spdCap: 2.6,
    spawnStart: 6, spawnDecay: 0.95, spawnMin: 1.0, crowdHi: 26, crowdLo: 20, groupGrow: 0.12,
    bossEvery: 150, bossHpMul: 5, bigHpMul: 10, bossAtk: 6, bigAtk: 9, bossSpeed: 0.45, bigSpeed: 0.35,
    summonEvery: 6, stompEvery: 8, stompCells: 2,
    elite1Hp: 0.6, elite1Atk: 4, elite1Speed: 0.8,   // 12/2 煦恩：菁英怪一・巨大史萊姆＝簡單的那隻（血量是原本頭目的六成、慢一點、不叫幫手）
    knock: 10, wrongRush: 14, ultHeal: 35, allDmg: 60,
    firstRune: 60,          // 第 3 波開始後，下一隻倒下的怪物掉一個小寶箱：只給符文。菁英怪要到 2 分半才出現，慢慢填的人本來拿不到符文
    rushIn: 0.8,            // 12/23 煦恩同意：場上沒怪時，下一批最多再等幾秒（填得快的人才不會一直打空氣）
    ultNeed: 8, maxActive: 7, hitDelay: 0.3,
    xpBase: 5, xpStep: 5, scholar: 1.4,
    speedMul: 1.8,          // 樣本三的「快」速度（煦恩試玩用的）
    givens: 15,             // 6×6 普通題
    big9Wave: 15, big9Every: 5,   // 11/20 煦恩定：第 15、20、25… 波到的時候，下一張新題目出一張 9×9（解完回 6×6）
    sp9: { shard: 2, bomb: 2, gold: 2 },   // 12/2 煦恩：9×9 才有的特殊格（碎片格、炸彈格、黃金格），每張各幾個
    big9Breath: 3,          // 換成 9×9 那一刻怪物停住幾秒（11/19 煦恩：一換盤就手忙腳亂）
    heartChance: 0.05, heartSmall: 5, heartBig: 25, heartFly: 0.6,   // 11/20：普通怪約 5% 掉小愛心（回 5 血），關主／大 BOSS 必掉大愛心（回 25 血），0.6 秒飛到角色身上
    slowMul: 0.5,           // 11/20 鐘錶店任務：時間變慢時，怪物移動、攻擊冷卻、出怪倒數的速度倍率
    rarePoolW: 0.3,         // 工具店修好：稀有被動混進一般升級的權重（新技能約 1.4、被動 0.8）
    tutSlimeUntil: 60, tutSpawn: 5, tutBossKills: 3, tutBossHp: 0.8, tutEndIn: 1.8,   // 教學那隻改成巨大史萊姆（本來就只有六成血）；教學：選完寶箱後幾秒結束（12/2 煦恩：打完一隻頭目就結束，拿掉第二隻）
  };
  // 舞台座標（邏輯格，畫面放大 4 倍）
  const W = 128, H = 54, GROUND = 44, HERO_X = 22, CONTACT_X = 31;
  // 怪物進場（11/19 煦恩選混合版）：蝙蝠從天上掉、史萊姆從地面冒、其他和關主從右邊走進來。
  // 掉／冒的位置在離角色 1/2～2/3 遠；進場中、還沒走進畫面（x > EDGE）的怪打不到；擊退最多退到 EDGE。
  const EDGE = W - 6, NEAR = HERO_X + (W - HERO_X) / 2, FAR = HERO_X + (W - HERO_X) * 2 / 3, ENTER = { drop: 0.7, rise: 1.4 };

  // 難度（11/19 交辦單）：容易＝怪物速度 ×0.75；普通＝樣本三預設；超難＝難題（12 個提示數）、碎片 ×1.5
  const DIFF = {
    // 12/18 簡單給新手（試玩前檢視第 3 件）：題目多給 2 個數字、前 4 波怪物再慢兩成、填錯指出跟哪一格撞到
    easy: { name: T('diff.easy.name'), speed: 0.75, givens: 17, givens9: 49, early: 4, earlyMul: 0.8, hints: true, shards: 1, text: T('diff.easy.text') },
    normal: { name: T('diff.normal.name'), speed: 1, givens: 15, givens9: 45, shards: 1, text: '' },
    hard: { name: T('diff.hard.name'), speed: 1, givens: 12, givens9: 40, shards: 1.5, text: T('diff.hard.text') },
  };
  const DIFF_IDS = ['easy', 'normal', 'hard'];
  const HARD_NEED = 10;     // 普通撐過第 10 波一次才打開超難

  // 怪物：dex 是圖鑑（monsters.js 的 id）
  const KINDS = {
    slime: { art: 'slime', dex: 'm1', hp: 12, atk: 2, xp: 1, speed: 1 },
    bat: { art: 'bat', dex: 'm2', hp: 8, atk: 2, xp: 1, speed: 1.45, fly: true },
    cube: { art: 'cube', dex: 'm3', hp: 34, atk: 5, xp: 3, speed: 0.65 },
    can: { art: 'can', dex: 'm5', hp: 20, atk: 3, xp: 2, speed: 0.9 },
    elite1: { art: 'slime', dex: 'm1', boss: true, elite: true, noSummon: true, scale: 3, name: T('monster.elite1.battleName'), hpMul: CFG.bossHpMul * CFG.elite1Hp, atk: CFG.elite1Atk, xp: 12, speed: CFG.bossSpeed * CFG.elite1Speed },
    boss1: { art: 'can', dex: 'm6', boss: true, elite: true, scale: 2, name: T('monster.boss1.battleName'), hpMul: CFG.bossHpMul, atk: CFG.bossAtk, xp: 15, speed: CFG.bossSpeed },
    boss2: { art: 'cube', dex: 'm7', boss: true, elite: true, scale: 2, name: T('monster.boss2.battleName'), hpMul: CFG.bossHpMul, atk: CFG.bossAtk, xp: 15, speed: CFG.bossSpeed },
    big: { art: 'boss', dex: 'm4', boss: true, big: true, stomp: true, scale: 2, name: T('monster.m4.name'), hpMul: CFG.bigHpMul, atk: CFG.bigAtk, xp: 30, speed: CFG.bigSpeed },
  };
  const xpNeed = lv => CFG.xpBase + CFG.xpStep * (lv - 1);
  // 每 5 波一次（12/2 煦恩）：第 5 波巨大史萊姆、10 暴走罐頭、15 巨大史萊姆（9×9）、20 方方大塊頭、25 罐頭＋史萊姆、30 亂碼之王；
  // 之後單數次菁英怪（大塊頭、罐頭輪流）、雙數次亂碼之王
  const BOSS_PLAN = [null, ['elite1'], ['boss1'], ['elite1'], ['boss2'], ['boss1', 'elite1'], ['big']];
  const bossPlan = n => n < BOSS_PLAN.length ? BOSS_PLAN[n] : n % 2 ? [Math.floor(n / 2) % 2 ? 'boss2' : 'boss1'] : ['big'];
  const waveOf = t => 1 + Math.floor(t / CFG.waveLen);
  const is9Wave = w => w >= CFG.big9Wave && (w - CFG.big9Wave) % CFG.big9Every === 0;   // 這一波到的時候，下一張題目是 9×9

  // ===== 技能表 =====
  // trig：cell 每填對一格｜row 完成一列｜col 完成一行｜box 完成一宮｜five 每填對 5 格
  const TRIG_SHORT = { cell: T('trig.cell'), row: T('trig.short.row'), col: T('trig.short.col'), box: T('trig.short.box'), five: T('trig.five') };   // 畫面上方小牌子只寫列／行／宮
  const TRIG = { cell: T('trig.cell'), row: T('trig.row'), col: T('trig.col'), box: T('trig.box'), five: T('trig.five'), passive: T('trig.passive') };
  const pick = (lv, arr) => arr[Math.min(lv, arr.length) - 1];
  const SKILLS = {
    bolt:   { name: T('skill.bolt.name'), trig: 'cell', color: '#57e389', start: true, desc: lv => T('skill.bolt.desc', { n: pick(lv, [16, 20, 25, 30, 36]) }) },
    split:  { name: T('skill.split.name'), trig: 'cell', color: '#7dffb5', desc: lv => T('skill.split.desc', { lv, n: pick(lv, [8, 10, 12, 14, 16]) }) },
    laser:  { name: T('skill.laser.name'), trig: 'row', color: '#7fe9ff', unlock: true, desc: lv => T('skill.laser.desc', { n: pick(lv, [22, 30, 40, 50, 62]) }) },
    ice:    { name: T('skill.ice.name'), trig: 'row', color: '#bfe3ff', desc: lv => T('skill.ice.desc', { sec: pick(lv, [1.5, 2, 2.5, 3, 3.5]), n: pick(lv, [8, 12, 16, 20, 24]) }) },
    chain:  { name: T('skill.chain.name'), trig: 'row', color: '#c49bff', desc: lv => T('skill.chain.desc', { times: pick(lv, [3, 4, 6, 7, 8]), n: pick(lv, [20, 24, 28, 32, 36]) }) },
    thunder:{ name: T('skill.thunder.name'), trig: 'col', color: '#ffe66b', unlock: true, desc: lv => T('skill.thunder.desc', { n: pick(lv, [45, 60, 80, 100, 125]) }) },
    meteor: { name: T('skill.meteor.name'), trig: 'col', color: '#ff7a3d', desc: lv => T('skill.meteor.desc', { n: pick(lv, [40, 55, 75, 95, 120]) }) },
    snipe:  { name: T('skill.snipe.name'), trig: 'col', color: '#ff5f8f', desc: lv => T('skill.snipe.desc', { lv, n: pick(lv, [60, 70, 80, 90, 100]) }) },
    blast:  { name: T('skill.blast.name'), trig: 'box', color: '#ff9a4d', unlock: true, desc: lv => T('skill.blast.desc', { n: pick(lv, [24, 32, 42, 52, 64]) }) },
    hole:   { name: T('skill.hole.name'), trig: 'box', color: '#a77bff', desc: lv => T('skill.hole.desc', { n: pick(lv, [6, 9, 12, 15, 18]) }) },
    poison: { name: T('skill.poison.name'), trig: 'box', color: '#9be15d', desc: lv => T('skill.poison.desc', { n: pick(lv, [6, 9, 12, 15, 18]) }) },
    turret: { name: T('skill.turret.name'), trig: 'five', color: '#ffd84d', desc: lv => T('skill.turret.desc', { sec: pick(lv, [8, 10, 12, 14, 16]), n: pick(lv, [8, 10, 12, 14, 16]) }) },
  };
  const PASSIVES = {
    combo: { name: T('passive.combo.name'), color: '#e0a63d', desc: lv => T('passive.combo.desc', { n: pick(lv, [6, 8, 10]), max: pick(lv, [60, 80, 100]) }) },
    crit:  { name: T('passive.crit.name'), color: '#ff5a7a', desc: lv => T('passive.crit.desc', { n: pick(lv, [12, 20, 30]) }) },
    prime: { name: T('passive.prime.name'), color: '#8a6bd9', desc: lv => T('passive.prime.desc', { n: pick(lv, [1.5, 1.75, 2]) }) },
    charge:{ name: T('passive.charge.name'), color: '#7a5ad9', desc: lv => T('passive.charge.desc', { lv }) },
    tough: { name: T('passive.tough.name'), color: '#ff8fa0', desc: () => T('passive.tough.desc') },
  };
  const MAXLV = 3;          // 被動最高等級
  const SKILL_MAX = 5;      // 技能最高等級（12/3 煦恩：3 → 5）
  // 進化（寶箱「進化」選項）：原技能 → 新名稱，等級視為滿級（Lv5）
  const EVO = {
    bolt:    { name: T('evo.bolt.name'), desc: T('evo.bolt.desc') },
    laser:   { name: T('evo.laser.name'), desc: T('evo.laser.desc') },
    thunder: { name: T('evo.thunder.name'), desc: T('evo.thunder.desc') },
    blast:   { name: T('evo.blast.name'), desc: T('evo.blast.desc') },
    ice:     { name: T('evo.ice.name'), desc: T('evo.ice.desc') },
    poison:  { name: T('evo.poison.name'), desc: T('evo.poison.desc') },
  };
  // 稀有被動（寶箱拿；工具店修好後也會小機率出現在一般升級）
  const RARE = {
    leech:   { name: T('rare.leech.name'), color: '#ff6b8a', desc: T('rare.leech.desc') },
    revive:  { name: T('rare.revive.name'), color: '#ffd84d', desc: T('rare.revive.desc') },
    scholar: { name: T('rare.scholar.name'), color: '#7fd8ff', desc: T('rare.scholar.desc') },
  };
  // ===== 角色（11/19 煦恩決定：開局招式＋一個小特色；數字都放這裡） =====
  // shop：修好第幾間店（Town.SHOPS 的編號）才有資格解鎖，cost：解鎖要幾個碎片（12/1 煦恩：修店就送太快）；start：開局技能；hpAdd 血量上限；knockMul 光彈擊退；xpMul 升級要的經驗；blastRMul 爆炸範圍；wrongHurt 填錯多扣的血
  const CHARS = {
    xiu: { name: T('char.xiu.name'), start: { bolt: 1 }, hpAdd: 0, knockMul: 1, xpMul: 1, blastRMul: 1, wrongHurt: 0,
      good: T('char.xiu.good'), bad: '', hair: '#3fb8c8', cloth: '#3a6fd8' },
    lei: { name: T('char.lei.name'), shop: 1, cost: 40, start: { bolt: 1, laser: 1 }, hpAdd: -20, knockMul: 1, xpMul: 1, blastRMul: 1, wrongHurt: 0,
      good: T('char.lei.good'), bad: T('char.lei.bad'), hair: '#f2d13a', cloth: '#8a4fd0' },
    dun: { name: T('char.dun.name'), shop: 2, cost: 50, start: { bolt: 1 }, hpAdd: 30, knockMul: 1.5, xpMul: 1.2, blastRMul: 1, wrongHurt: 0,
      good: T('char.dun.good'), bad: T('char.dun.bad'), hair: '#8a5a32', cloth: '#8a9099' },
    bao: { name: T('char.bao.name'), shop: 0, cost: 30, start: { bolt: 1, blast: 1 }, hpAdd: 0, knockMul: 1, xpMul: 1, blastRMul: 1.3, wrongHurt: 3,
      good: T('char.bao.good'), bad: T('char.bao.bad'), hair: '#f08a2a', cloth: '#d8402e' },
  };
  const CHAR_IDS = ['xiu', 'lei', 'dun', 'bao'];
  const UNLOCK_TXT = { row: T('unlock.row'), col: T('unlock.col'), box: T('unlock.box') };
  const UNLOCKS = ['laser', 'thunder', 'blast'];

  // ===== 一局 =====
  // opts：diff、bonus（bonusOf 的結果）、tut（新手教學）、rng、quiet（快轉：不產生跳字等畫面資料）、
  //       auto（快轉自動選：{ lv: 第幾張, chest: 第幾張 }）；hooks：畫面要做的事（都可以不給）
  function create(opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const hooks = opts.hooks || {};
    const freeUlt = !!opts.freeUlt && !opts.tut;   // 測試用：整列修復不用充能（main.js 的測試開關，正式版關掉）
    const fx = (name, a, b, c, d, e, f, g) => { const h = hooks[name]; if (h) h(a, b, c, d, e, f, g); };
    const quiet = !!opts.quiet;
    const diffId = DIFF[opts.diff] ? opts.diff : 'normal', D = DIFF[diffId];
    const charId = !opts.tut && CHARS[opts.char] ? opts.char : 'xiu', CH = CHARS[charId];   // 教學一律菲克斯
    const B = Object.assign({ hp: 0, reroll: 0, rarePool: false, startUnlock: false, speed: 1, xp: 0, charge: 0, boardStop: 0, slowOnce: false, slowT: 5, runeLuck: 0 }, opts.bonus || {});
    const tut = !!opts.tut;
    const speedMul = CFG.speedMul * D.speed * B.speed;
    const givens = D.givens;

    const S = {
      t: 0, hp: CFG.hp + B.hp + CH.hpAdd, maxHp: CFG.hp + B.hp + CH.hpAdd, char: charId, kills: 0, boards: 0, mons: [], fx: [], pops: [], clouds: [], turrets: [], holes: [],
      queue: [], spawnIn: 1.5, hold: false, bossN: 0, bossKills: 0, bigKills: 0, chests: [], pendingChest: 0, lvCount: 0, evo: {}, evoShown: {}, rare: {}, reviveUsed: false,
      over: false, paused: false, choosing: null, offer: null, hurtT: 0, heroAtk: 0, heroRaise: 0, shake: 0, killSnd: 0, hurtSnd: 0,
      count: { cell: 0, row: 0, col: 0, box: 0, all: 0, wrong: 0, ult: 0 },
      sel: -1, pick: 0, noteMode: false, lock: false, ulting: false,
      lv: 1, xp: 0, pendingLv: 0, freePick: B.startUnlock ? 1 : 0, rerolls: B.reroll, rerollMax: B.reroll,
      skills: Object.assign({}, CH.start), passives: {}, combo: 0, fills: 0, charge: 0, dmgDone: {},
      sp: {}, cellShards: 0, hearts: [], heartN: 0, heartHeal: 0, hitSnd: -1, want9: false, slowLeft: 0, slowUsed: false,
      diff: diffId, tut, tutStage: 0, tutKills: 0, tutBoss: false, tutSeen: {}, res: null,
    };
    const ev = id => S.evo[id];
    let RN = null;   // 符文配技能（js/rune.js）；沒開就是 null
    const base = k => S.evo[k] ? EVO[k].name : SKILLS[k].name;
    const sname = k => (RN && RN.name(k)) || base(k);
    const sdesc = (k, lv) => RN && RN.desc(k) ? RN.desc(k) + (S.evo[k] ? '／' + EVO[k].name : '') : S.evo[k] ? EVO[k].desc : SKILLS[k].desc(lv);
    const snd = n => fx('snd', n);
    const later = (sec, fn) => S.queue.push({ at: S.t + sec, fn });
    const hitSnd = name => { if (S.t - S.hitSnd >= 0.06) { S.hitSnd = S.t; snd(name); } };   // 每發光彈命中都響，但同一瞬間最多一聲
    const pop = (text, x, y, color) => { if (!quiet) S.pops.push({ text, x, y, color, t: 0 }); };
    const banner = (text, color) => fx('banner', text, color);
    const changed = part => fx('changed', part);
    let TW = null;   // 盤面變化（js/twist.js）；沒開就是 null
    const tutOnce = k => { if (tut && !S.tutSeen[k]) { S.tutSeen[k] = true; fx('tut', k); } };

    // ===== 數獨 =====
    function newBoard() {
      const n = !tut && S.want9 ? 9 : 6;
      if (n === 9) S.want9 = false;
      const p = root.Sudoku.generate(n, { givens: n === 9 ? D.givens9 : givens });
      if (S.n) {   // 開局第一張不算；換成 9×9 停 3 秒（12/13 煦恩：鐘錶店不再換題停怪）
        const stop = n === 9 && S.n === 6 ? CFG.big9Breath : 0;
        if (n === 9 && S.n === 6) { banner(T('wave.banner.to9', { stop }), '#7fe9ff'); snd('phase'); }
        else if (stop > 0) pop(T('wave.pop.timeStop', { stop }), W / 2, 12, '#7fe9ff');
        S.breath = Math.max(S.breath || 0, stop);
      }
      S.n = n; S.br = p.br; S.bc = p.bc; S.sol = p.solution; S.given = p.puzzle.map(v => v > 0);
      S.val = p.puzzle.slice(); S.notes = S.val.map(() => new Set()); S.done = new Set(); S.sel = -1;
      S.sp = n === 9 ? placeSpecials() : {};
      S.loaf = n===6 && opts.visit==='bread' ? S.given.findIndex((v,i)=>!v && i>=n) : -1;
      if (TW) TW.board();
      changed('board');
    }
    // 9×9 特殊格（12/2 煦恩）：碎片格＝填對 +1 亂碼碎片；炸彈格＝填對順便補好上下左右的空格；黃金格＝這格攻擊 ×3
    function placeSpecials() {
      const empty = S.val.map((v, i) => v ? -1 : i).filter(i => i >= 0);
      for (let k = empty.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [empty[k], empty[j]] = [empty[j], empty[k]]; }
      const sp = {}; let k = 0;
      Object.keys(CFG.sp9).forEach(t => { for (let c = 0; c < CFG.sp9[t] && k < empty.length; c++) sp[empty[k++]] = t; });
      return sp;
    }
    function special(i) {
      const t = S.sp[i]; if (!t) return;
      delete S.sp[i];
      const N = S.n, r = Math.floor(i / N), c = i % N;
      if (t === 'shard') { S.cellShards++; pop(T('wave.pop.shard'), HERO_X + 6, 8, '#57e3d4'); snd('coin'); }
      else if (t === 'bomb') {
        const near = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && a < N && b >= 0 && b < N).map(([a, b]) => a * N + b);
        snd('hitBomb'); S.shake = Math.max(S.shake, 0.25); fx('glow', [i].concat(near), '#ff9a4d');
        near.filter(j => S.val[j] !== S.sol[j]).forEach((j, k) => later(0.1 + 0.1 * k, () => { if (S.val[j] !== S.sol[j]) fill(j, S.sol[j], true); }));
      } else if (t === 'gold') {
        const tg = front(); if (!tg) return;
        const dmg = 2 * pick(S.skills.bolt || 1, [16, 20, 25, 30, 36]);   // 原本那一發光彈加上這兩倍＝×3
        launch([i], tg.x, 6, '#ffd84d', 18, () => { if (tg.hp > 0) { impact(tg, '#ffd84d', 0.8); hit(tg, dmg, '#ffd84d', 'gold', { crit: true }); } });
      }
      changed('board');
    }
    const unitKey = u => u.type + ':' + u.cells[0];
    const isFull = cells => cells.every(i => S.val[i] === S.sol[i]);
    const blocked = () => S.over || S.paused || !!S.choosing;
    const units = i => root.Sudoku.unitsOf(i, S.n, S.br, S.bc);

    function fill(i, v, auto) {
      if (blocked() || (S.lock && !auto) || (S.ulting && !auto) || S.given[i] || S.val[i] === S.sol[i]) return false;
      if (S.noteMode && !auto) { const ns = S.notes[i]; ns.has(v) ? ns.delete(v) : ns.add(v); changed('board'); return false; }
      if (TW && TW.block(i, auto)) return false;
      if (v !== S.sol[i]) { wrong(i, v); return false; }
      S.val[i] = v; S.notes[i].clear();
      units(i).forEach(u => u.cells.forEach(j => S.notes[j].delete(v)));
      S.combo++; S.fills++;
      if(!auto){
        S.written=(S.written||0)+1;
        if(S.loaf>=0 && Math.abs(i%S.n-S.loaf%S.n)+Math.abs(Math.floor(i/S.n)-Math.floor(S.loaf/S.n))<=1){
          S.loaf=-1; S.hp=Math.min(S.maxHp,S.hp+5); changed('top'); snd('coin'); pop(T('echo.heal'),W/2,18,'#ffd274');
        }
        if(opts.visit==='time' && S.written%6===0){
          alive().forEach(m=>shove(m,CFG.knock*1.5)); snd('phase'); pop(T('echo.stop'),W/2,18,'#83ebff');   // 12/13 煦恩：鐘響擊退，不停畫面
        }
      }
      // 12/18 Codex 審查：麵包格和旁邊的空格都被整列修復自動填掉時，角標要一起收掉，不然留著永遠吃不到
      if (S.loaf >= 0) {
        const lx = S.loaf % S.n, ly = Math.floor(S.loaf / S.n);
        const open = S.val.some((x, j) => !S.given[j] && x !== S.sol[j] && Math.abs(j % S.n - lx) + Math.abs(Math.floor(j / S.n) - ly) <= 1);
        if (!open) S.loaf = -1;
      }
      if (!auto) S.charge = Math.min(ultNeed(), S.charge + 1);
      if (S.charge >= ultNeed()) tutOnce('ult');   // 教學（12/2 煦恩）：第一次充滿，彈彈教整列修復
      if (TW) TW.filled(i, auto);
      changed('board'); changed('ult');
      fire('cell', [i], v);
      special(i);
      if (S.evo.thunder && [2, 3, 5].includes(v)) miniThunder([i]);
      if (S.skills.turret && S.fills % 5 === 0) fire('five', [i]);
      let delay = 0.2;
      units(i).forEach(u => {
        const k = unitKey(u);
        if (!S.done.has(k) && isFull(u.cells)) { S.done.add(k); later(delay, () => fire(u.type, u.cells)); delay += 0.3; }
      });
      if (S.val.every((x, j) => x === S.sol[j])) {
        S.lock = true;
        later(delay + 0.1, () => fullClear());
        later(delay + 0.75, () => { fx('flipOut'); snd('whoosh'); });
        later(delay + 1.03, () => { S.boards++; S.lock = false; S.ulting = false; newBoard(); fx('flipIn'); });
      }
      return true;
    }
    function wrong(i, v) {
      S.count.wrong++; S.combo = 0; snd('wrong');
      let clash = null;   // 簡單難度：找出跟哪一格撞到（同一橫排、直排或宮已經有這個數字）
      if (D.hints) for (const u of units(i)) { const j = u.cells.find(j => j !== i && S.val[j] === v); if (j !== undefined) { clash = { cell: j, type: u.type }; break; } }
      fx('wrong', i, v, clash);
      if (CH.wrongHurt) {
        S.hp -= CH.wrongHurt; S.hurtT = 0.25; pop('-' + CH.wrongHurt, HERO_X + 2, 12, '#ff5a5a'); changed('top');
        if (S.hp <= 0) {
          if (tut) S.hp = 1;
          else if (S.rare.revive && !S.reviveUsed) { S.reviveUsed = true; S.hp = Math.min(S.maxHp, 50); banner(T('wave.revive'), '#ffd84d'); snd('heal'); changed('skills'); }
          else { S.hp = 0; end(); return; }
        }
        checkSlow();
      }
      const f = front();
      if (f) { f.x = Math.max(CONTACT_X + 1, f.x - CFG.wrongRush); f.rush = 0.35; pop(T('wave.pop.rush'), f.x, 14, '#ff8a8a'); }
    }

    // ===== 大招：整列修復（選著那列；沒選或已滿，挑空格最多的列） =====
    const ultNeed = () => Math.max(3, CFG.ultNeed - (S.passives.charge || 0) - (tut ? 0 : B.boardStop || 0));   // boardStop：鐘錶店少填 1 格
    function useUlt() {
      if (blocked() || S.lock || S.ulting) return false;
      if (!freeUlt && S.charge < ultNeed()) { fx('toast', T('wave.toast.ultNotReady', { have: S.charge, need: ultNeed() })); return false; }
      const N = S.n, rowCells = r => Array.from({ length: N }, (_, k) => r * N + k);
      const empties = r => rowCells(r).filter(i => S.val[i] !== S.sol[i]);
      let row = S.sel >= 0 ? Math.floor(S.sel / N) : -1;
      if (row < 0 || !empties(row).length) { let best = -1, bc = 0; for (let r = 0; r < N; r++) { const c = empties(r).length; if (c > bc) { best = r; bc = c; } } row = best; }
      if (row < 0) return false;
      const cells = empties(row);
      S.charge = freeUlt ? ultNeed() : 0; S.ulting = true; S.count.ult++; changed('ult');
      snd('ult'); banner(T('wave.banner.ult'), '#ffd84d'); S.heroRaise = 0.7;
      fx('glow', rowCells(row), '#ffd84d');
      cells.forEach((i, k) => later(0.12 * k + 0.05, () => { if (S.val[i] !== S.sol[i]) fill(i, S.sol[i], true); }));
      later(0.12 * cells.length + 0.1, () => { if (!S.lock) S.ulting = false; });
      return true;
    }

    // ===== 傷害 =====
    function dmgMult() { const c = S.passives.combo; return c ? 1 + Math.min(pick(c, [0.6, 0.8, 1]), S.combo * pick(c, [0.06, 0.08, 0.1])) : 1; }
    function hit(m, base, color, src, o) {
      if (!m || m.hp <= 0) return;
      let d = base * dmgMult();
      if (S.evo.ice && m.frozen > 0) d *= 2;
      if (m.boss && B.eliteDmg) d *= 1 + B.eliteDmg;   // 工作台菁英獵人
      const cr = S.passives.crit ? pick(S.passives.crit, [0.12, 0.2, 0.3]) : 0;
      const isCrit = (o && o.crit) || rng() < cr;
      if (isCrit) d *= 2;
      d = Math.round(d);
      m.hp -= d; m.flash = 0.15;
      S.dmgDone[src] = (S.dmgDone[src] || 0) + d;
      if (hooks.dmg) fx('dmg', d, m.x, m.fly ? 8 : 16, isCrit);   // 有像素傷害數字就交給畫面；沒有（node 測試、沒載 pixelfx）照舊飄字
      else pop((isCrit ? T('wave.pop.crit') : '') + '-' + d, m.x, m.fly ? 8 : 16, isCrit ? '#ffd84d' : color);
      if (m.hp <= 0) {
        m.dieT = 0.35; S.kills++; if (S.rare.leech) S.hp = Math.min(S.maxHp, S.hp + 1);
        fx('kill', m);
        if (m.boss || rng() < CFG.heartChance) S.hearts.push({ x: m.x, y: mY(m), big: !!m.boss, t: 0 });   // 關主、大 BOSS 必掉大愛心
        if (m.boss) onBossDown(m);
        else if (RN && opts.runeChest && !S.runeGift && S.t >= CFG.firstRune) { S.runeGift = true; if (!Object.keys(S.rn.set).length) S.chests.push({ x0: m.x, t: 0, dur: 0.6, gift: true }); }
        if(opts.door && m.k.big){ end(false); return; }
        if (tut && S.tutStage === 1 && !m.boss) { S.tutKills++; if (S.tutKills >= CFG.tutBossKills && !S.tutBoss) spawnTutBoss(); }
        changed('top'); gainXp(m.k.xp);
        if (S.t - S.killSnd > 0.09) { S.killSnd = S.t; later(0.05, () => snd('hitSmall')); }
      }
    }
    function shove(m, d) { m.x = Math.max(m.x, Math.min(EDGE, m.x + d * (m.boss ? 0.5 : 1))); }
    const ready = m => m.hp > 0 && !(m.et > 0) && m.x <= EDGE;   // 進場完、走進畫面了才打得到
    const alive = () => S.mons.filter(ready);
    function front() { let f = null; S.mons.forEach(m => { if (ready(m) && (!f || m.x < f.x)) f = m; }); return f; }
    const mY = m => m.fly ? 24 : 34;
    const impact = (m, col, k) => { if (m) fx('impact', m.x, mY(m), col, k || 1); };

    // ===== 放技能 =====
    function fire(trig, cells, v) {
      if (S.over) return;
      if (trig === 'row' || trig === 'col' || trig === 'box') S.count[trig]++;
      if (trig === 'cell') S.count.cell++;
      if (TW && (trig === 'row' || trig === 'col' || trig === 'box')) TW.line();
      const list = Object.keys(S.skills).filter(k => S.skills[k] > 0 && SKILLS[k].trig === trig);
      if (!list.length) return;
      const pr = {}; if (RN) { const any = alive().length > 0; list.forEach(k => { pr[k] = (any || k === 'laser') && RN.roll(k); }); }   // 符文這次有沒有發動；沒怪可打時光彈、爆炸不擲，才不會白白用掉
      S.heroAtk = 0.25;
      if (trig !== 'cell' && trig !== 'five') S.heroRaise = 0.6;   // 12/2 平板：放技能時把平板舉高
      if (cells && cells.length) fx('ping', trig === 'cell' ? cells.slice(-1) : cells, trig === 'cell' ? '#57e389' : '#ffd84d');
      if (trig !== 'cell' && trig !== 'five') banner(TRIG[trig] + '・' + list.map(k => pr[k] ? sname(k) : base(k)).join('＋') + '！', pr[list[0]] ? RN.color(list[0]) : SKILLS[list[0]].color);
      list.forEach((k, n) => later(n * 0.12, () => cast(k, S.skills[k], cells, v, pr[k])));
    }
    // 從格子射出光彈飛到舞台上的目標點（邏輯座標），到了才生效
    function launch(cells, tx, ty, color, size, onHit) {
      fx('launch', cells, tx, ty, color, size, castId);
      later(CFG.hitDelay, onHit);
    }
    function doBlast(cx, r, lv, c, on) {
      snd('hitBomb'); S.shake = Math.max(S.shake, 0.35); S.fx.push({ k: 'blast', t: 0, dur: 0.5, x: cx, r, c });
      fx('burst', cx, 34, c, 60, 12, 70, 420);
      const got = alive().filter(m => Math.abs(m.x - cx) <= r * CH.blastRMul);
      got.forEach(m => { hit(m, pick(lv, [24, 32, 42, 52, 64]), c, 'blast'); shove(m, 6); });
      if (on) RN.blast(got, pick(lv, [24, 32, 42, 52, 64]));
    }
    function miniThunder(cells) {
      const tgt = alive().sort((a, b) => b.hp - a.hp)[0]; if (!tgt) return;
      const c = SKILLS.thunder.color, lv = S.skills.thunder || 1;
      launch(cells, tgt.x, 6, c, 14, () => {
        snd('hitStorm'); S.fx.push({ k: 'thunder', t: 0, dur: 0.35, x: tgt.x });
        if (tgt.hp > 0) { impact(tgt, c, 0.8); hit(tgt, pick(lv, [45, 60, 80, 100, 125]) * 0.4, c, 'thunder'); }
      });
    }
    let castId = '';   // 正在放的是哪一招：裝了符文顏色會變，畫面不能只靠顏色認
    function cast(id, lv, cells, v, on) {   // on＝符文有發動
      castId = id;
      const sk = SKILLS[id], c = on ? RN.color(id) : sk.color; fx('chip', id);
      if (S.evo[id] && !S.evoShown[id]) { S.evoShown[id] = true; fx('evoCine', id, EVO[id].name); }   // 12/2 煦恩選 B＋C：進化後第一次出招跳名字特寫
      const F = front(), A = alive();
      if (id === 'bolt') {
        const evo = ev('bolt');
        const tgts = evo ? A.slice().sort((a, b) => a.x - b.x).slice(0, 3) : [F];
        if (!tgts.length) tgts.push(null);
        const pm = S.passives.prime && [2, 3, 5].includes(v) ? pick(S.passives.prime, [1.5, 1.75, 2]) : 1;
        snd(pm > 1 ? 'hitPrime' : 'correct');
        tgts.forEach((tgt, n) => {
          const tx = tgt ? tgt.x : W - 10;
          const ty = tgt && tgt.fly ? 22 : 34;
          // 光雨（進化 B）：光點先飛上天，再像下雨一樣落在怪物身上
          const rain = f => () => { S.fx.push({ k: 'rain', t: 0, dur: 0.32, x: tgt ? tgt.x : tx, y: ty, c }); later(0.2, f); };
          const onHit = () => {
            if (!tgt || tgt.hp <= 0) return;
            hitSnd('hit');
            const rimed = tgt.rime > 0;
            impact(tgt, c); fx('spark', tgt.x, mY(tgt)); hit(tgt, pick(lv, [16, 20, 25, 30, 36]) * pm * (evo ? 0.8 : 1), c, id); shove(tgt, CFG.knock * CH.knockMul);
            if (RN) RN.bolt(tgt, pick(lv, [16, 20, 25, 30, 36]), rimed, on);
            if (n === 0 && S.skills.split) {
              const sl = S.skills.split;
              alive().filter(m => m !== tgt).sort(() => rng() - 0.5).slice(0, sl).forEach((m, k) => {
                fx('boltStage', tgt.x, 30, m.x, mY(m), SKILLS.split.color, 12, k * 0.05);
                later(0.2 + k * 0.05, () => { hitSnd('hitLight'); impact(m, SKILLS.split.color, 0.6); hit(m, pick(sl, [8, 10, 12, 14, 16]), SKILLS.split.color, 'split'); });
              });
            }
          };
          launch(cells, evo ? tx + 6 : tx, evo ? -4 : ty, pm > 1 ? '#b48cff' : c, (20 + Math.min(16, S.combo * 2)) * (evo ? 0.8 : 1), evo ? rain(onHit) : onHit);
        });
      } else if (id === 'laser') {
        const evo = ev('laser'), ys = evo ? [24, 32, 40] : [32];
        launch(cells, HERO_X + 10, 32, c, 22, () => {
          snd('hitScan'); S.shake = Math.max(S.shake, 0.2);
          if (evo) S.fx.push({ k: 'prism', t: 0, dur: 0.6 });   // 稜鏡雷射（進化 B）：光打進稜鏡，分成彩虹三道斜斜掃過去
          ys.forEach((y, i) => { S.fx.push({ k: 'laser', t: 0, dur: 0.5, c: evo ? ['#ff5f8f', '#ffd84d', '#7fe9ff'][i] : c, y, prism: evo }); fx('beam', HERO_X + 6, y, W + 4, y, c, evo ? 12 : 18, 420); });
          alive().forEach(m => { hit(m, pick(lv, [22, 30, 40, 50, 62]) * (evo ? 1.5 : 1), c, id); impact(m, c, 0.5); });
          if (on) RN.laser(pick(lv, [22, 30, 40, 50, 62]));
        });
      } else if (id === 'ice') {
        launch(cells, 80, 30, c, 20, () => {
          snd('freeze'); S.fx.push({ k: 'ice', t: 0, dur: 0.6 });
          alive().forEach(m => { m.frozen = Math.max(m.frozen || 0, (pick(lv, [1.5, 2, 2.5, 3, 3.5]) + (ev('ice') ? 1 : 0)) * (m.boss ? 0.5 : 1)); hit(m, pick(lv, [8, 12, 16, 20, 24]), c, id); });
        });
      } else if (id === 'chain') {
        const t0 = F; if (!t0) { launch(cells, W - 10, 30, c, 18, () => {}); return; }
        launch(cells, t0.x, mY(t0), c, 18, () => {
          snd('hitChain');
          let cur = t0; const done = new Set(); const pts = [];
          for (let j = 0; j <= pick(lv, [3, 4, 6, 7, 8]) && cur; j++) {
            done.add(cur); pts.push([cur.x, mY(cur)]); hit(cur, pick(lv, [20, 24, 28, 32, 36]), c, id);
            const from = cur;
            cur = alive().filter(m => !done.has(m)).sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x))[0];
          }
          S.fx.push({ k: 'chain', t: 0, dur: 0.4, pts, c });
        });
      } else if (id === 'thunder') {
        const tg = A.slice().sort((a, b) => b.hp - a.hp).slice(0, ev('thunder') ? 3 : 1);
        launch(cells, tg[0] ? tg[0].x : 90, 6, c, 22, () => {
          const god = ev('thunder');
          snd('hitStorm'); S.shake = Math.max(S.shake, god ? 0.55 : 0.3);
          if (god) { S.fx.push({ k: 'storm', t: 0, dur: 1 }); if (tg[0]) S.fx.push({ k: 'crack', t: 0, dur: 1.6, x: tg[0].x }); }   // 雷神（進化 B）：天色變暗、主雷超粗、地面裂開
          tg.forEach((t, n) => { S.fx.push({ k: 'thunder', t: 0, dur: 0.45, x: t.x, god: god ? (n === 0 ? 2 : 1) : 0 }); if (t.hp > 0) { impact(t, c, 1.4); hit(t, pick(lv, [45, 60, 80, 100, 125]), c, id); } });
        });
      } else if (id === 'meteor') {
        let bx = 70, best = -1; A.forEach(m => { const n = A.filter(o => Math.abs(o.x - m.x) < 20).length; if (n > best) { best = n; bx = m.x; } });
        launch(cells, bx, 4, c, 22, () => {
          S.fx.push({ k: 'meteor', t: 0, dur: 0.7, x: bx });
          later(0.7, () => {
            snd('hitBomb'); S.shake = 0.45; S.fx.push({ k: 'blast', t: 0, dur: 0.55, x: bx, r: 26, c });
            fx('burst', bx, 38, c, 70, 14, 90, 450);
            alive().filter(m => Math.abs(m.x - bx) <= 26).forEach(m => { hit(m, pick(lv, [40, 55, 75, 95, 120]), c, id); shove(m, 8); });
          });
        });
      } else if (id === 'snipe') {
        const tg = A.slice().sort((a, b) => b.x - a.x).slice(0, lv);
        launch(cells, tg[0] ? tg[0].x : W - 6, 30, c, 16, () => {
          snd('hitCrit');
          tg.forEach((m, k) => later(k * 0.1, () => { fx('beam', HERO_X + 6, 30, m.x, mY(m), c, 5, 220); impact(m, c, 1.2); hit(m, pick(lv, [60, 70, 80, 90, 100]) / 2, c, id, { crit: true }); }));
        });
      } else if (id === 'blast') {
        const evo = ev('blast'), cx = F ? F.x : 60, r = pick(lv, [20, 24, 28, 32, 36]) * (evo ? 1.3 : 1);
        const go = on && RN.has('blast', 'wind') ? (q, x, y, k, z, fn) => launch(q, x, y, k, z, () => RN.suck(cx, fn)) : launch;   // 吸爆：先吸再炸
        go(cells, cx, 34, c, 24, () => {
          doBlast(cx, r, lv, c, on);
          if (evo) { S.fx.push({ k: 'flame', t: 0, dur: 0.45, x: cx }); [1, 2].forEach(n => later(0.2 * n, () => { const x = Math.min(W - 6, cx + r * 0.9 * n); doBlast(x, r, lv, n % 2 ? '#ff5a3a' : c, on); S.fx.push({ k: 'flame', t: 0, dur: 0.45, x }); })); }   // 連環爆（進化 B）：像骨牌一樣往後一路炸
        });
      } else if (id === 'hole') {
        const cx = (F ? F.x : 50) + 16;
        launch(cells, cx, 30, c, 20, () => { snd('cast'); S.holes.push({ x: cx, t: 0, dur: 2, lv, tick: 0 }); });
      } else if (id === 'poison') {
        const cx = CONTACT_X + 16;
        launch(cells, cx, 36, c, 18, () => { snd('cast'); S.clouds.push({ x: cx, t: 0, dur: ev('poison') ? 8 : 5, lv, tick: 0 }); });
      } else if (id === 'turret') {
        launch(cells, HERO_X + 6, 40, c, 16, () => { snd('shield'); S.turrets.push({ x: HERO_X + 3 + S.turrets.length * 4, t: 0, dur: pick(lv, [8, 10, 12, 14, 16]), lv, cd: 0.3 }); });
      }
    }
    function fullClear() {
      S.count.all++;
      snd('ult'); later(0.12, () => snd('hitUlt')); S.shake = 0.5; S.fx.push({ k: 'ult', t: 0, dur: 0.8 });
      fx('glow', S.val.map((_, j) => j), '#ffffff'); banner(T('wave.banner.fullClear'), '#ffffff');
      alive().forEach(m => { hit(m, CFG.allDmg, '#ffffff', 'all'); shove(m, 18); });
      S.hp = Math.min(S.maxHp, S.hp + CFG.ultHeal); changed('top'); later(0.4, () => snd('heal')); pop('+' + CFG.ultHeal, HERO_X, 10, '#ff8fa0');
    }

    // ===== 經驗與升級 =====
    const need = lv => Math.max(1, Math.round(xpNeed(lv) * CH.xpMul));
    function gainXp(n) {
      S.xp += n * (S.rare.scholar ? CFG.scholar : 1);
      while (S.xp >= need(S.lv)) { S.xp -= need(S.lv); S.lv++; S.pendingLv++; }
      changed('top');
      if ((S.pendingLv || S.freePick) && !S.choosing) later(0.35, openLevelUp);
    }
    const hasTrig = t => Object.keys(S.skills).some(k => SKILLS[k].trig === t);
    const unlockOffer = () => UNLOCKS.filter(id => !hasTrig(SKILLS[id].trig)).map(id => ({ kind: 'skill', id, lv: 0, w: 1, unlock: true }));
    // 升級三選一。第一次升級（或工具店任務的開局解鎖）固定：解鎖列招、行招、宮招
    function options() {
      if (S.lvCount === 0) { const u = unlockOffer(); if (u.length) return u; }   // 三種都已經有了（例：測試開局給進化技能）就照一般升級出，不然卡在空白的三選一（12/3 煦恩回報）
      const opts = [];
      const activeN = Object.keys(S.skills).length;
      Object.keys(SKILLS).forEach(k => {
        const lv = S.skills[k] || 0, t = SKILLS[k].trig;
        if (lv >= SKILL_MAX) return;
        if (!lv && activeN >= CFG.maxActive) return;
        const gated = (t === 'row' || t === 'col' || t === 'box') && !hasTrig(t);
        if (!lv && gated && !SKILLS[k].unlock) return;   // 還沒解鎖這個觸發方式：只出「解鎖」卡
        opts.push({ kind: 'skill', id: k, lv, w: lv ? 1 : gated ? 1.6 : 1.4, unlock: !lv && gated });
      });
      Object.keys(PASSIVES).forEach(k => { const lv = S.passives[k] || 0; if (lv < MAXLV) opts.push({ kind: 'passive', id: k, lv, w: 0.8 }); });
      if (B.rarePool) Object.keys(RARE).forEach(k => { if (!S.rare[k]) opts.push({ kind: 'rare', id: k, lv: 0, w: CFG.rarePoolW }); });
      const out = [];
      while (out.length < 3 && opts.length) {
        const tot = opts.reduce((a, o) => a + o.w, 0); let r = rng() * tot, j = 0;
        while (j < opts.length - 1 && r > opts[j].w) { r -= opts[j].w; j++; }
        out.push(opts.splice(j, 1)[0]);
      }
      if (!out.some(o => o.kind === 'skill' && !o.lv)) { const nw = opts.find(o => o.kind === 'skill' && !o.lv); if (nw) out[out.length - 1] = nw; }
      if (!out.length) out.push({ kind: 'heal' });
      return out;
    }
    function openLevelUp() {
      if (S.over || S.choosing || !(S.pendingLv || S.freePick)) return;
      S.choosing = 'lv'; snd('levelup');
      const free = S.freePick > 0;   // 工具店任務：開局先選一次解鎖（不算升級，先選）
      S.offerFree = free;
      S.offer = free && unlockOffer().length ? unlockOffer() : options();
      S.offerTitle = free ? T('wave.offer.free') : T('wave.offer.level', { lv: S.lv - S.pendingLv + 1 });
      if (opts.auto) { take(S.offer[opts.auto.lv || 0] || S.offer[0]); return; }
      fx('levelUp', S.offer, S.offerTitle);
    }
    // 重抽（鐘錶店、幸運骰）：固定的解鎖三選一不能重抽
    const canReroll = () => S.choosing === 'lv' && S.rerolls > 0 && S.lvCount > 0 && !S.offerFree;
    function reroll() {
      if (!canReroll()) return false;
      S.rerolls--; S.offer = options(); snd('tap');
      fx('levelUp', S.offer, S.offerTitle);
      return true;
    }
    function afterPick() {
      changed('skills'); changed('top'); changed('ult'); snd('plugin');
      if (S.pendingChest) later(0.25, openChest); else if (S.pendingLv || S.freePick) later(0.25, openLevelUp);
    }
    function take(o) {
      if (S.choosing !== 'lv') return;
      if (o.kind === 'skill') S.skills[o.id] = o.lv + 1;
      else if (o.kind === 'passive') {
        S.passives[o.id] = o.lv + 1;
        if (o.id === 'tough') { S.maxHp += 20; S.hp = Math.min(S.maxHp, S.hp + 20); }
        if (o.id === 'charge') S.charge = Math.min(ultNeed(), S.charge);
      } else if (o.kind === 'rare') S.rare[o.id] = true;
      else S.hp = Math.min(S.maxHp, S.hp + 30);
      const first = S.lvCount === 0;
      S.lvCount++;
      if (S.offerFree) S.freePick = 0; else S.pendingLv--;
      S.choosing = null; S.offer = null;
      fx('picked', o);
      if (tut && first) S.tutStage = 1;   // 教學：第一次升級選完，再打倒 3 隻出小關主
      afterPick();
    }

    // ===== 寶箱 =====
    const pickOne = arr => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
    function chestOptions() {
      const evoK = pickOne(Object.keys(S.skills).filter(k => EVO[k] && !S.evo[k]));
      const rareK = pickOne(Object.keys(RARE).filter(k => !S.rare[k]));
      return [{ id: 'two' }, { id: 'evo', k: evoK }, { id: 'rare', k: rareK }];
    }
    // 符文（12/23）：寶箱先選一顆符文裝到技能上，再選原本的加成。還沒有的技能會順便學會（主動技能滿了就不出）
    const runeOptions = () => RN.offer(rng, k => S.skills[k] > 0 || Object.keys(S.skills).length < CFG.maxActive);
    function openChest() {
      if (S.over || S.choosing || !S.pendingChest) return;
      snd('levelup');
      if (RN && opts.runeChest) {
        S.offer = runeOptions();
        if (S.offer.length) {
          S.choosing = 'rune';
          if (opts.auto) { runeTake(S.offer[Math.floor(rng() * S.offer.length)]); return; }
          fx('rune', S.offer); return;
        }
      }
      openBonus(false);
    }
    function openBonus(after) {
      S.choosing = 'chest'; S.offer = chestOptions();
      if (opts.auto) { chestTake(S.offer[Math.min(2, opts.auto.chest || 0)]); return; }
      fx('chest', S.offer, after);
    }
    function runeTake(o) {
      if (S.choosing !== 'rune') return;
      if (!S.skills[o.id]) S.skills[o.id] = 1;
      RN.put(o.id, o.r); S.runeN = (S.runeN || 0) + 1;
      fx('picked', o); changed('skills'); snd('plugin');
      if (S.giftChest) { S.giftChest = false; S.pendingChest--; S.choosing = null; S.offer = null; fx('runeGot', o); afterPick(); }   // 小寶箱：只有符文
      else openBonus(o);
    }
    function chestTake(o) {
      if (S.choosing !== 'chest') return;
      if (o.id === 'two') { S.lv += 3; S.pendingLv += 3; }
      else if (o.id === 'evo') {
        if (o.k) { S.evo[o.k] = true; S.skills[o.k] = SKILL_MAX; banner(T('wave.banner.evolve', { from: SKILLS[o.k].name, to: EVO[o.k].name }), '#ffd84d'); }
        else { S.lv += 1; S.pendingLv += 1; S.hp = Math.min(S.maxHp, S.hp + 30); }
      } else { S.hp = S.maxHp; if (o.k) S.rare[o.k] = true; }
      S.pendingChest--; S.choosing = null; S.offer = null;
      fx('picked', o);
      if (tut && S.tutStage === 2) { S.tutStage = 4; later(CFG.tutEndIn, () => { S.over = true; fx('tutDone'); }); }   // 教學（12/2 煦恩）：打完一隻頭目、選完寶箱就結束
      afterPick();
    }
    function onBossDown(m) {
      S.chests.push({ x0: m.x, t: 0, dur: 0.6 });
      if (m.k.big) S.bigKills++; else if (!m.tutBoss) S.bossKills++;
      if (m.tutBoss) S.tutStage = 2;
      if (!S.mons.some(o => o.boss && o.hp > 0 && o !== m)) fx('hype', false);
      banner(m.k.stomp ? T('wave.banner.kingDown') : T('wave.banner.eliteDown'), '#ffd84d');
      fx('bossDown', m);
    }

    // ===== 怪物 =====
    function spawn(kind, off, x, hpScale) {
      const k = KINDS[kind], w = waveOf(S.t), grow = Math.pow(1 + CFG.hpGrow, w - 1), sp = Math.min(CFG.spdCap, 1 + CFG.spdGrow * (w - 1));
      const boss = !!k.boss, sc = k.scale || 1;
      const hp = Math.max(1, Math.round((boss ? KINDS.cube.hp * k.hpMul : k.hp) * grow * (hpScale || 1)));
      const m = { kind, k, boss, scale: sc, name: k.name, skillCd: CFG.summonEvery, hp, maxHp: hp, slot: boss ? 4 * sc : rng() * 10, atkCd: 0.3, x: x !== undefined ? x : W + 10 + (off || 0),
        speed: boss ? CFG.baseSpeed * k.speed : CFG.baseSpeed * k.speed * sp * (0.9 + rng() * 0.2), fly: !!k.fly, phase: rng() * 6, flash: 0, rush: 0, dieT: 0, frozen: 0, plague: 0, pt: 0 };
      if (x === undefined && !boss && (kind === 'bat' || kind === 'slime')) {
        m.enter = kind === 'bat' ? 'drop' : 'rise'; m.et = m.etMax = ENTER[m.enter]; m.x = NEAR + rng() * (FAR - NEAR);
      }
      S.mons.push(m);
      return m;
    }
    function pickKind() {
      const w = waveOf(S.t), r = rng();
      if (tut && S.t < CFG.tutSlimeUntil) return 'slime';
      if (w <= 2) return r < 0.7 ? 'slime' : 'bat';
      if (w <= 4) return r < 0.45 ? 'slime' : r < 0.75 ? 'bat' : 'can';
      return r < 0.35 ? 'slime' : r < 0.6 ? 'bat' : r < 0.82 ? 'can' : 'cube';
    }
    function spawnBoss() {
      S.bossN++;
      const kinds = bossPlan(S.bossN);
      if (kinds[0] === 'big' && opts.kingCine && !S.kingCineDone) { startKingCine(); return; }
      kinds.forEach((k, i) => spawn(k, i * 16));
      banner(kinds[0] === 'big' ? T('wave.banner.kingAppear') : T('wave.banner.eliteAppear'), '#ff5a5a'); snd('phase'); fx('hype', true);
    }
    // 第 30 波：亂碼之王第一次出現＝劇情殺（12/2 煦恩）。規則這邊只負責清場、停住；動畫、台詞、音樂在 waveui.js，演完呼叫 kingCineEnd 結束這局
    function startKingCine() {
      S.kingCineDone = true; S.cine = 'king';
      const fleeing = alive().slice();
      S.mons = []; S.queue = []; S.clouds = []; S.holes = []; S.turrets = []; S.fx = []; S.chests = []; S.hearts = [];
      if (S.rn) { S.rn.walls = []; S.rn.fires = []; S.rn.booms = []; S.rn.sucks = []; }
      fx('hype', false); fx('kingCine', fleeing);
    }
    function kingCineEnd() {
      if (S.over && S.res) return S.res;
      S.over = true; S.cine = null;
      S.res = result(); S.res.kingCine = true; S.res.wave = waveOf(Math.max(0, S.res.t - 0.01));   // 牠在第 30 波尾出現：結算寫「到第 30 波」，第 30 波算撐過
      fx('end', S.res);
      return S.res;
    }
    function spawnTutBoss() {   // 教學的菁英怪：巨大史萊姆（12/2）
      S.tutBoss = true;
      const m = spawn('elite1', 0, undefined, CFG.tutBossHp); m.tutBoss = true;
      banner(T('wave.banner.eliteAppear'), '#ff5a5a'); snd('phase'); fx('hype', true);
      fx('tut', 'boss');
    }
    function stomp() {
      if (S.lock) return;
      const idx = S.val.map((v, i) => i).filter(i => !S.given[i] && S.val[i] === S.sol[i]);
      if (!idx.length) return;
      banner(T('wave.banner.stomp'), '#ff5a5a'); snd('hitBomb'); S.shake = Math.max(S.shake, 0.5);
      for (let n = 0; n < CFG.stompCells && idx.length; n++) {
        const i = idx.splice(Math.floor(rng() * idx.length), 1)[0];
        S.val[i] = 0; S.notes[i].clear();
        units(i).forEach(u => S.done.delete(unitKey(u)));
        fx('stomp', i);
      }
      changed('board');
    }

    // ===== 每一格時間 =====
    let lastWave = 1;
    // 鐘錶店任務：血掉到 30% 以下，時間變慢（每局一次）
    function checkSlow() {
      if (!B.slowOnce || S.slowUsed || S.over || S.hp <= 0 || S.hp > S.maxHp * 0.3) return;
      S.slowUsed = true; S.slowLeft = B.slowT || 5;
      banner(T('wave.banner.slow'), '#7fe9ff'); snd('freeze');
    }
    function step(dt) {
      if (S.cine) return;   // 劇情殺演出中：規則全部停住
      if (S.over || S.paused || S.choosing) return;
      S.t += dt;
      const due = S.queue.filter(q => q.at <= S.t); S.queue = S.queue.filter(q => q.at > S.t);
      due.forEach(q => { if (!S.over) q.fn(); });
      if (S.over) return;
      S.breath = Math.max(0, (S.breath || 0) - dt);
      if (TW) TW.step(dt);
      if (RN) RN.step(dt);
      const sm = S.slowLeft > 0 ? CFG.slowMul : 1;   // 時間變慢中：怪物移動、攻擊冷卻、出怪倒數都乘 slowMul
      S.slowLeft = Math.max(0, S.slowLeft - dt);
      if (!S.breath) S.spawnIn -= dt * sm;
      const w = waveOf(S.t), nAlive = S.mons.reduce((a, m) => a + (m.hp > 0 ? 1 : 0), 0);
      if (w !== lastWave) { lastWave = w; if (!tut && is9Wave(w)) S.want9 = true; fx('wave', w); }
      if (S.hold && nAlive < CFG.crowdLo) S.hold = false; else if (!S.hold && nAlive > CFG.crowdHi) S.hold = true;
      if (opts.rush && !tut && !opts.door && !S.breath && !nAlive) S.spawnIn = Math.min(S.spawnIn, CFG.rushIn);
      if (S.spawnIn <= 0 && !S.hold) {
        if (tut && S.t < CFG.tutSlimeUntil) { spawn('slime', 0); S.spawnIn = CFG.tutSpawn; }
        else {
          const q = rng;
          const g = w <= 2 ? 1 : w <= 4 ? 1 + (q() < 0.5) : w <= 7 ? 1 + (q() < 0.6) + (q() < 0.35) : 1 + (q() < 0.6) + (q() < 0.45) + (q() < 0.3);
          const extra = Math.floor(Math.max(0, w - 8) * CFG.groupGrow + q());   // 第 8 波後每批慢慢變多
          for (let i = 0; i < g + extra; i++) spawn(pickKind(), i * 9);
          S.spawnIn = Math.max(CFG.spawnMin, CFG.spawnStart * Math.pow(CFG.spawnDecay, w - 1));
        }
      }
      if(S.gateScale && S.t>=3){
        spawn('big',0,undefined,S.gateScale / Math.pow(1+CFG.hpGrow,waveOf(S.t)-1));
        S.gateScale=0; snd('phase'); fx('hype',true); banner(T('wave.banner.kingAppear'),'#ff7676');
      }
      if (!tut && !opts.door && S.t >= CFG.bossEvery * (S.bossN + 1)) spawnBoss();
      if (tut && !S.tutSeen.monster && S.mons.some(m => m.hp > 0 && m.x < W - 6)) tutOnce('monster');
      S.chests.forEach(c => { c.t += dt; });
      if (S.chests.some(c => c.t >= c.dur)) { const gift = S.chests.some(c => c.t >= c.dur && c.gift); S.pendingChest += S.chests.filter(c => c.t >= c.dur).length; S.chests = S.chests.filter(c => c.t < c.dur); if (gift) S.giftChest = true; openChest(); }
      S.hurtT = Math.max(0, S.hurtT - dt); S.heroAtk = Math.max(0, S.heroAtk - dt); S.heroRaise = Math.max(0, (S.heroRaise || 0) - dt); S.shake = Math.max(0, S.shake - dt);
      // 愛心：從怪物倒下的位置飛到角色身上，到了才回血（快轉也照時間算）
      S.hearts.forEach(h => { h.t += dt; });
      if (S.hearts.some(h => h.t >= CFG.heartFly)) {
        const got = S.hearts.filter(h => h.t >= CFG.heartFly); S.hearts = S.hearts.filter(h => h.t < CFG.heartFly);
        got.forEach(h => {
          const add = h.big ? CFG.heartBig : CFG.heartSmall, before = S.hp;
          S.hp = Math.min(S.maxHp, S.hp + add); S.heartN++; S.heartHeal += S.hp - before;
          pop('+' + add, HERO_X, 10, '#ff8fa0'); snd('heal'); changed('top');
        });
      }
      // 黑洞：把附近的怪吸過去並持續扣血
      S.holes.forEach(h => {
        h.t += dt; h.tick -= dt;
        alive().forEach(m => { if (!m.boss && Math.abs(m.x - h.x) < 40) m.x += (h.x - m.x) * Math.min(1, dt * 4); });
        if (h.tick <= 0) { h.tick = 0.5; alive().filter(m => Math.abs(m.x - h.x) < 12).forEach(m => hit(m, pick(h.lv, [6, 9, 12, 15, 18]), SKILLS.hole.color, 'hole')); }
      });
      S.holes = S.holes.filter(h => h.t < h.dur);
      S.clouds.forEach(cl => {
        cl.t += dt; cl.tick -= dt;
        if (cl.tick <= 0) { cl.tick = 0.5; alive().filter(m => Math.abs(m.x - cl.x) < 22).forEach(m => { if (S.evo.poison) m.plague = 3; else hit(m, pick(cl.lv, [6, 9, 12, 15, 18]), SKILLS.poison.color, 'poison'); }); }
      });
      S.clouds = S.clouds.filter(cl => cl.t < cl.dur);
      S.turrets.forEach(tu => {
        tu.t += dt; tu.cd -= dt;
        const f = front();
        if (tu.cd <= 0 && f) { tu.cd = 0.7; S.fx.push({ k: 'shot', t: 0, dur: 0.15, x1: tu.x + 3, x2: f.x, y: mY(f) }); later(0.12, () => hit(f, pick(tu.lv, [8, 10, 12, 14, 16]), SKILLS.turret.color, 'turret')); }
      });
      S.turrets = S.turrets.filter(tu => tu.t < tu.dur);
      S.mons.forEach(m => {
        if (S.over) return;
        m.phase += dt; m.flash = Math.max(0, m.flash - dt); m.rush = Math.max(0, m.rush - dt);
        if (m.hp <= 0) { m.dieT -= dt; return; }
        if (m.plague > 0) {
          m.plague -= dt; m.pt -= dt;
          if (m.pt <= 0) { m.pt = 0.5; hit(m, pick(S.skills.poison || 1, [6, 9, 12, 15, 18]), SKILLS.poison.color, 'poison'); alive().forEach(o => { if (o !== m && Math.abs(o.x - m.x) < 9 && !(o.plague > 0)) { o.plague = 3; S.fx.push({ k: 'pzap', t: 0, dur: 0.35, x1: m.x, x2: o.x }); } }); }
          if (m.hp <= 0) return;
        }
        if (S.breath > 0) return;   // 剛換成 9×9：全部停住
        if (m.et > 0) { m.et -= dt; return; }   // 掉下來／爬出來中
        if (m.frozen > 0) { m.frozen -= dt; return; }
        if (m.boss && m.x < W && !m.k.noSummon) {
          m.skillCd -= dt;
          if (m.skillCd <= 0) {
            if (m.k.stomp) { m.skillCd = CFG.stompEvery; stomp(); }
            else { m.skillCd = CFG.summonEvery; spawn('slime', 0, m.x + 3); spawn('slime', 0, m.x + 11); pop(T('wave.pop.summon'), m.x, 8, '#ff8a8a'); snd('cast'); }
          }
        }
        m.x -= m.speed * speedMul * dt * sm * (D.early && waveOf(S.t) <= D.early ? D.earlyMul : 1);
        const line = CONTACT_X + 4 + m.slot;
        if (m.x <= line) {
          m.x = line; m.atkCd -= dt * sm;
          if (m.atkCd <= 0) {
            m.atkCd = CFG.atkEvery; m.rush = 0.2;
            S.hp -= m.k.atk; S.hurtT = 0.25; S.shake = Math.max(S.shake, 0.15);
            if (S.t - S.hurtSnd > 0.25) { S.hurtSnd = S.t; snd('attack'); fx('hurt'); }
            pop('-' + m.k.atk, HERO_X + 2, 12, '#ff5a5a');
            tutOnce('bite');
            if (S.hp <= 0) {
              if (tut) S.hp = 1;   // 教學打不輸
              else if (S.rare.revive && !S.reviveUsed) { S.reviveUsed = true; S.hp = Math.min(S.maxHp, 50); banner(T('wave.revive'), '#ffd84d'); snd('heal'); changed('skills'); }
              else { S.hp = 0; end(); }
            }
            checkSlow();
            changed('top');
          }
        }
      });
      S.mons = S.mons.filter(m => m.hp > 0 || m.dieT > 0);
      S.fx.forEach(f => { f.t += dt; }); S.fx = S.fx.filter(f => f.t < f.dur);
      S.pops.forEach(p => { p.t += dt; }); S.pops = S.pops.filter(p => p.t < 0.8);
    }

    // 一局結束：血歸零，或中途結束（quit）
    function result() {
      const t = +S.t.toFixed(1);   // 秒數、波數、撐過的波數都用同一個（四捨五入到 0.1 秒）的時間
      return { t, wave: waveOf(t), survived: survivedOf(t), kills: S.kills, bossKills: S.bossKills, bigKills: S.bigKills, cellShards: S.cellShards, shardMul: B.shardMul || 0, lv: S.lv, boards: S.boards,
        count: Object.assign({}, S.count), dmg: Object.assign({}, S.dmgDone), diff: diffId, char: charId };
    }
    function end(quit) {
      if (S.over && S.res) return S.res;
      S.over = true;
      fx('hype', false); snd(opts.door && S.bigKills ? 'coin':'lose');
      S.res = result(); S.res.quit = !!quit;
      fx('end', S.res);
      return S.res;
    }

    // 開局：工具店任務的解鎖、開局經驗、充能（12/2 起工作台不再給 xp／charge，留著給測試與除錯）
    if (opts.twist && root.Twist && !tut && !opts.door) TW = root.Twist.create(opts.twist, opts, { S, rng, hit, shove, alive, ready, front, later, snd, pop, fx, changed, banner, spawn, ultNeed, waveOf });
    if (opts.runes && root.Rune && !tut && !opts.door) RN = root.Rune.create(opts.runes, { S, hit, shove, alive, later, snd, pop, impact, mY, EDGE, rng, luck: B.runeLuck, sure: !!opts.runeSure });
    newBoard();
    S.charge = freeUlt ? ultNeed() : Math.min(ultNeed(), Math.max(0, Math.round(B.charge)));
    if (B.xp) gainXp(B.xp);
    else if (S.freePick) later(0.35, openLevelUp);

    return {
      S, CFG, D, speedMul, givens, opts,
      fill, wrong, useUlt, step, take, reroll, canReroll, chestTake, runeTake, runeOptions, runeOdds: k => RN ? RN.odds(k) : 0, openLevelUp, openChest, options, chestOptions,
      front, alive, ultNeed, xpNeed: need, waveOf, sname, sdesc, end, result, spawn, spawnBoss, startKingCine, kingCineEnd, gainXp, newBoard, hit,
      // 測試、除錯網址用
      give(id, lv) { const n = lv === undefined ? 1 : lv; const o = SKILLS[id] ? S.skills : PASSIVES[id] ? S.passives : RARE[id] ? S.rare : null; if (o) { if (n) o[id] = RARE[id] ? true : n; else delete o[id]; } },
      evolve(id) { if (EVO[id]) { S.evo[id] = true; S.skills[id] = SKILL_MAX; } },
      setTime(t) { S.t = t; lastWave = waveOf(t); S.bossN = tut ? 0 : Math.floor(t / CFG.bossEvery); if (!tut && is9Wave(lastWave)) S.want9 = true; },
    };
  }

  // ===== 局外 =====
  const survivedOf = t => Math.floor(t / CFG.waveLen);
  // 亂碼碎片（11/19 煦恩定）：撐過的波數 ×1 ＋ 打倒關主 ×3 ＋ 大 BOSS ×5，再乘難度倍率、碎片網（無條件捨去）
  const SHARD = { wave: 1, boss: 3, big: 5 };
  function shardsOf(res, diff) {
    const d = DIFF[diff || (res && res.diff)] || DIFF.normal;
    const base = (res.survived != null ? res.survived : survivedOf(res.t || 0)) * SHARD.wave + (res.bossKills || 0) * SHARD.boss + (res.bigKills || 0) * SHARD.big;
    return Math.floor(base * d.shards * (1 + (res.shardMul || 0))) + (res.cellShards || 0);   // shardMul：工作台碎片網   // 9×9 碎片格撿到的直接加，不乘難度
  }
  function newWaveSave() { return { best: { easy: null, normal: null, hard: null }, diff: 'normal', hardOk: false, live: null, char: 'xiu', chars: { xiu: true } }; }   // paidChars：角色要花碎片解鎖之後的存檔（normalize 補）
  function normalize(g) {
    const d = newWaveSave(), w = g.wave && typeof g.wave === 'object' ? g.wave : {};
    g.wave = Object.assign(d, w);
    g.wave.best = Object.assign(newWaveSave().best, w.best || {});
    if (!w.diff && g.maze && DIFF[g.maze.diff]) g.wave.diff = g.maze.diff;   // 第一次：沿用迷宮選過的難度
    if (!DIFF[g.wave.diff]) g.wave.diff = 'normal';
    g.wave.chars = Object.assign({}, w.chars || {}, { xiu: true });
    if (!w.paidChars) CHAR_IDS.forEach(id => { const c = CHARS[id]; if (c.shop != null && g.repaired && g.repaired[c.shop]) g.wave.chars[id] = true; });   // 舊存檔：修店就加入的夥伴照樣留著，只補一次
    g.wave.paidChars = true;
    if (!CHARS[g.wave.char] || !g.wave.chars[g.wave.char]) g.wave.char = 'xiu';
    return g.wave;
  }
  const hardUnlocked = g => !!(g && g.wave && (g.wave.hardOk || (g.wave.best.normal && g.wave.best.normal.survived >= HARD_NEED)));
  // 角色（12/1 改）：店修好＝有資格（charOpen），花碎片解鎖（unlockChar）才算有（charOwned）
  function charOwned(g, id) {
    const c = CHARS[id];
    if (!c) return false;
    if (id === 'xiu') return true;
    return !!(g.wave && g.wave.chars && g.wave.chars[id]);
  }
  const charOpen = (g, id) => { const c = CHARS[id]; return !!c && c.shop != null && !charOwned(g, id) && !!(g.repaired && g.repaired[c.shop]); };
  const charCanPay = (g, id) => charOpen(g, id) && ((g.maze && g.maze.shards) || 0) >= CHARS[id].cost;
  function unlockChar(g, id) {
    if (!charOpen(g, id)) return { ok: false, reason: 'closed' };
    if (!charCanPay(g, id)) return { ok: false, reason: 'shards', short: CHARS[id].cost - ((g.maze && g.maze.shards) || 0) };
    g.maze.shards -= CHARS[id].cost; g.wave.chars[id] = true;
    return { ok: true };
  }
  // 一局結算：碎片存進 game.maze.shards（小鎮花費沿用同一個欄位），最高紀錄每個難度一筆
  function settle(g, res) {
    normalize(g);
    const diff = DIFF[res.diff] ? res.diff : 'normal';
    const hadHard = hardUnlocked(g);
    const shards = shardsOf(res, diff);
    if (!g.maze) g.maze = { shards: 0 };
    g.maze.shards = (g.maze.shards || 0) + shards;
    const prev = g.wave.best[diff];
    const isNew = !prev || res.t > prev.t;
    if (isNew) g.wave.best[diff] = { t: res.t, wave: res.wave, survived: res.survived != null ? res.survived : survivedOf(res.t) };
    if (diff === 'normal' && (res.survived != null ? res.survived : survivedOf(res.t)) >= HARD_NEED) g.wave.hardOk = true;
    g.wave.live = null;
    return { shards, isNew, best: g.wave.best[diff], newHard: !hadHard && hardUnlocked(g), diff };
  }
  // 進行中這局的快照（每波、打倒關主時寫進存檔）：中途關掉 App，下次打開照快照結算碎片（不續玩）
  function snapshot(S) { const t = +S.t.toFixed(1); return { t, wave: waveOf(t), survived: survivedOf(t), bossKills: S.bossKills, bigKills: S.bigKills, cellShards: S.cellShards, kills: S.kills, lv: S.lv, diff: S.diff }; }
  // 舊存檔：進行中的迷宮局直接結束、照迷宮舊公式發碎片；上一局波次沒打完（關掉 App）照快照結算
  function convertOld(g) {
    normalize(g);
    const out = { mazeShards: 0, liveShards: 0, maze: false };
    if (g.maze && g.maze.run && root.Maze) {
      out.maze = true;
      const run = g.maze.run;
      run.phase = 'over'; run.won = false;
      if (!run.stats) run.stats = { floors: 0, elites: 0, bosses: 0 };
      const sum = root.Maze.settle(g);
      out.mazeShards = sum ? sum.shards : 0;
      g.maze.run = null;
    } else if (g.maze && g.maze.run) g.maze.run = null;
    if (g.wave.live) {
      const r = settle(g, Object.assign({ quit: true }, g.wave.live));
      out.liveShards = r.shards;
    }
    return out;
  }
  // 小鎮修店、工作台給每一局的加成（Town.runBonus 算好交過來）
  function bonusOf(b) {
    b = b || {};
    return { hp: b.hp || 0, reroll: b.reroll || 0, rarePool: !!b.rarePool, startUnlock: !!b.startUnlock, speed: b.speed || 1, xp: b.xp || 0, charge: b.charge || 0, shardMul: b.shardMul || 0, eliteDmg: b.eliteDmg || 0, boardStop: b.boardStop || 0, slowOnce: !!b.slowOnce, slowT: b.slowT || 5, runeLuck: b.runeLuck || 0 };
  }

  root.Wave = {
    CFG, W, H, GROUND, HERO_X, CONTACT_X, DIFF, DIFF_IDS, HARD_NEED, KINDS, TRIG, TRIG_SHORT, SKILLS, PASSIVES, EVO, RARE, MAXLV, SKILL_MAX, UNLOCK_TXT, UNLOCKS, SHARD,
    visit(g){return g.repaired[1] && (!g.repaired[0] || (g.wave.visits||0)%2) ? 'time': g.repaired[0]?'bread':'';},
    pick, xpNeed, waveOf, is9Wave, survivedOf, create, shardsOf, newWaveSave, normalize, hardUnlocked, settle, snapshot, convertOld, bonusOf, CHARS, CHAR_IDS, charOwned, charOpen, charCanPay, unlockChar,
  };
})(typeof window !== 'undefined' ? window : globalThis);
