// 亂碼迷宮（肉鴿模式）規則：不碰畫面，方便測試。
// 一局＝3 幕 × 5 關（每幕第 5 關是幕王）；每關從 1～3 條路選 1 條（戰鬥、精英、休息、商店、事件）；
// 打贏掉外掛（15 種、最多 Lv3），同流派湊 2、3 個有套裝效果；心用完＝這局結束，結算亂碼碎片買永久加成。
// 以迷宮為主（2026-11-14）：職業與裝備在迷宮生效（裝備的百分比類打對折）；小鎮修店讓每局開局更強（town.js）。
// 沒有技能、道具、跟班效果。戰鬥選項全部由這裡產生。
(function (root) {
  'use strict';

  const MAXLV = 3;
  const PARRY_COMBO = 5; // 盾反包：連擊到這麼高，怪物攻擊倒數歸零時被擋下（2026-11-16）
  const FLOWS = {
    combo: { name: '連擊', color: '#e0a63d' },
    crit: { name: '爆擊', color: '#e0455f' },
    prime: { name: '質數', color: '#8a6bd9' },
    coin: { name: '金幣', color: '#d4b020' },
    any: { name: '通用', color: '#5a8fb8' },
  };

  // id 命名：c_連擊、k_爆擊、p_質數、g_金幣、x_通用（debug 網址 mzpl=c_speed:2 會用到）
  const PLUGINS = [
    { id: 'c_speed', flow: 'combo', name: '連擊加速', text: l => `連擊每格加成變 +${(0.25 + 0.15 * l).toFixed(2).replace(/0$/, '')}` },
    { id: 'c_cap', flow: 'combo', name: '連擊無上限', text: l => `連擊加成上限變 +${100 + 50 * l}%` },
    { id: 'c_guard', flow: 'combo', name: '連擊保險', text: l => (l >= 2 ? '填錯連擊只扣 3' : '填錯連擊只減半') + '（法師「過載」無效）' },
    { id: 'k_power', flow: 'crit', name: '超頻爆擊', text: l => `爆擊傷害 +${40 * l}%` },
    { id: 'k_chain', flow: 'crit', name: '連鎖修復', text: l => `爆擊時順便揭開 ${l} 格` },
    { id: 'k_heal', flow: 'crit', name: '自動修復', rare: true, text: l => `每場前 ${l} 次爆擊各回 1 心` },
    { id: 'p_fist', flow: 'prime', name: '質數拳', text: l => `填質數（2、3、5）傷害 ×${1.5 + 0.5 * l}` },
    { id: 'p_eye', flow: 'prime', name: '質數之眼', text: l => `開場揭開 ${l} 個答案是質數的格` },
    { id: 'p_storm', flow: 'prime', name: '質數雷暴', rare: true, text: l => `填質數有 ${20 * l}% 機率落雷 +40 傷害` },
    { id: 'g_magnet', flow: 'coin', name: '金幣磁鐵', text: l => `打贏金幣 +${30 * l}%` },
    { id: 'g_gamble', flow: 'coin', name: '賭徒晶片', text: l => `填錯扣 ${13 - 3 * l} 金幣代替扣心` },
    { id: 'g_smash', flow: 'coin', name: '錢砸人', rare: true, text: l => `身上每 10 金幣，傷害 +${l}%（最多 +60%）` },
    { id: 'x_wall', flow: 'any', name: '防火牆', rare: true, text: l => `每場擋下 ${l} 次扣心` },
    { id: 'x_quick', flow: 'any', name: '快充', text: l => `大招只需 ${8 - l} 格充能` },
    { id: 'x_peek', flow: 'any', name: '作弊碼', text: l => `開場多揭開 ${l} 格` },
  ];
  const byId = Object.fromEntries(PLUGINS.map(p => [p.id, p]));

  const SETS = {
    combo: [null, null, '每連擊 5 次多一記 25 傷害「小爆擊」', '小爆擊再充能 +2'],
    crit: [null, null, '每次爆擊多充能 1', '爆擊傷害再 ×1.5'],
    prime: [null, null, '填質數倒數多退 10%', '填質數連擊 +2'],
    coin: [null, null, '每場多 1 個寶箱格、寶箱金幣 ×2', '商店 7 折'],
  };
  const SET_FLOWS = ['combo', 'crit', 'prime', 'coin'];

  // 2026-11-17 漸進流派：起始包只剩 4 個流派，每個給種子＋同流派第二件各 Lv1（小鎮任務「起始包」再把種子升到 Lv2）
  const PACKS = {
    combo: { name: '連擊流', text: '起手式：連擊加速＋連擊保險 各 Lv1，之後越湊越強', plugins: { c_speed: 1 }, second: 'c_guard', gold: 0 },
    crit: { name: '爆擊流', text: '起手式：超頻爆擊＋連鎖修復 各 Lv1，之後越湊越強', plugins: { k_power: 1 }, second: 'k_chain', gold: 0 },
    prime: { name: '質數流', text: '起手式：質數拳＋質數之眼 各 Lv1，之後越湊越強', plugins: { p_fist: 1 }, second: 'p_eye', gold: 0 },
    coin: { name: '金幣流', text: '起手式：金幣磁鐵＋賭徒晶片 各 Lv1＋30 金幣，之後越湊越強', plugins: { g_magnet: 1 }, second: 'g_gamble', gold: 30 },
  };
  // 終極規則（甲）：打倒第 1 幕或第 2 幕幕王後三選一，一局最多 1 條；規則存在 run.rules，整局有效（效果寫在 battle.js）
  const RULES = {
    parry: { name: '盾反', text: `連擊 ${PARRY_COMBO} 以上時攻擊會被擋下（連擊歸零）`, rule: 'parry', color: '#5a8fb8', icon: 'shield' },
    overload: { name: '過載', text: '連擊加成不封頂，但填錯連擊全歸零', rule: 'overload', color: '#e0455f', icon: 'bomb' },
    scout: { name: '偵察', text: '怪物放的假數字會發光', rule: 'scout', color: '#d4b020', icon: 'star' },
  };
  const RULE_IDS = Object.keys(RULES);
  const SAME_FLOW_CHANCE = 0.7; // 掉落時「從已有流派抽」的機率

  const ROOMS = {
    normal: { name: '普通怪', text: '兩隻亂碼怪，打贏拿金幣' },
    elite: { name: '精英怪', text: '更硬，打贏經驗 ×3' },
    rest: { name: '存檔營火', text: '補 1 顆心，或鍛造一個外掛' },
    shop: { name: '商店', text: '用金幣買外掛、小補丁' },
    event: { name: '？事件', text: '不知道會遇到什麼' },
    boss: { name: '幕王', text: '這一幕的最終關卡' },
  };

  // 2026-11-14 收緊：打贏金幣、事件撿金幣、一局結算的亂碼碎片（數字放這裡方便調）
  const REWARD = { normal: 10, elite: 20, boss: 30 };
  const EVENT_GOLD = 25;
  // 2026-11-16 第三批：局內經驗與升級（數字放這裡方便調）。打贏拿經驗，每滿 XP_PER_LV 升一級：三選一外掛＋補 LEVEL_HEAL 顆心
  const XP = { normal: 1, elite: 3, boss: 5 };
  const XP_PER_LV = 4;
  const LEVEL_HEAL = 1;
  const ACT_MULT = [1, 1.35, 1.7];
  const ATTACK_BASE = [30, 25, 21]; // 普通怪攻擊倒數（秒），逐幕縮短（11/13 煦恩覺得每場太快太輕鬆，從 36／30／26 調緊）
  const GIVENS6 = [12, 11, 10];      // 迷宮 6×6 開場給的數字（主線是 15）：要填的格子多、怪物血量也跟著多
  const hpFor = (act, type) => 14 * ACT_MULT[act - 1] * (type === 'elite' ? 1.3 : 1) * (type === 'boss' ? 1.5 : 1);
  const attackFor = (act, type, n) => n === 9 ? 50 : ATTACK_BASE[act - 1] - (type === 'normal' ? 0 : 4); // 9×9 守門怪格子多，倒數放寬
  const fastFor = act => Math.max(18, ATTACK_BASE[act - 1] - 8); // 急躁／低電量
  const rngOf = r => r || Math.random;
  const pick = (arr, rng) => arr[Math.floor(rngOf(rng)() * arr.length)];
  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rngOf(rng)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- 難度（2026-11-16 煦恩定）：數字都放這裡 ----------
  // heart：這局基本心 ±；attack：怪物攻擊倒數倍率；hints：連錯提示；moves：怪物放招頻率倍率（every 除以、max 乘以）；shards：結算碎片倍率
  const DIFF = {
    easy: { name: '容易', heart: 1, attack: 1.5, hints: true, moves: 1, shards: 1, text: '心 +1、倒數慢一半、連錯有提示' },
    normal: { name: '普通', heart: 0, attack: 1, hints: false, moves: 1, shards: 1, text: '' },
    hard: { name: '超難', heart: -1, attack: 1, hints: false, moves: 2, shards: 1.5, text: '怪物放招加倍、心 −1、碎片 ×1.5' },
  };
  const DIFF_IDS = ['easy', 'normal', 'hard'];
  const diffOf = run => DIFF[run && run.diff] || DIFF.normal; // 舊的進行中存檔沒有 run.diff：當普通

  // ---------- 存檔欄位 ----------
  function newMazeSave() {
    return { shards: 0, run: null, best: { floors: 0, clears: 0, clearsBy: { easy: 0, normal: 0, hard: 0 } }, unlocked: false, diff: 'normal' };
  }
  // 舊存檔（沒有 maze 欄位，或欄位不齊）合併回預設值
  function normalize(g) {
    const d = newMazeSave(), m = g.maze && typeof g.maze === 'object' ? g.maze : {};
    g.maze = Object.assign(d, m); // 舊存檔的 meta 留到 Town.migrate 退成碎片
    const hadBy = !!(m.best && m.best.clearsBy);
    g.maze.best = Object.assign(newMazeSave().best, m.best || {});
    g.maze.best.clearsBy = Object.assign({ easy: 0, normal: 0, hard: 0 }, (m.best && m.best.clearsBy) || {});
    // 難度上線前就通關過的舊存檔：當成普通通關
    if (!hadBy && g.maze.best.clears > 0) g.maze.best.clearsBy.normal = g.maze.best.clears;
    if (!DIFF[g.maze.diff]) g.maze.diff = 'normal';
    return g.maze;
  }
  // 超難：用普通通關一次後解鎖（舊存檔 best.clears > 0 也算）
  function hardUnlocked(g) {
    const b = g && g.maze && g.maze.best;
    if (!b) return false;
    return b.clearsBy ? b.clearsBy.normal > 0 : b.clears > 0; // 沒有 clearsBy＝難度上線前的舊資料，通關過就當普通通關
  }
  const unlocked = g => !!(root.TRIAL_OPEN || (g.maze && g.maze.unlocked) || g.tut >= 2); // 試玩期間（TRIAL_OPEN）裂縫直接開；平常教學完成（tut 2）才開

  // ---------- 外掛 ----------
  const lv = (run, id) => (run.plugins && run.plugins[id]) || 0;
  const owned = run => PLUGINS.filter(p => lv(run, p.id) > 0);
  function flowCount(run, flow) { return PLUGINS.filter(p => p.flow === flow && lv(run, p.id) > 0).length; }
  // 目前湊到幾個流派套裝：[{flow, count, active:[說明…]}]
  function setStatus(run) {
    return SET_FLOWS.map(flow => {
      const count = flowCount(run, flow), active = [];
      for (let k = 2; k <= count && k <= 3; k++) active.push(SETS[flow][k]);
      return { flow, count, active };
    });
  }
  function addPlugin(run, id) {
    if (!byId[id] || lv(run, id) >= MAXLV) return false;
    run.plugins[id] = lv(run, id) + 1;
    return true;
  }

  // 戰鬥用的外掛參數（交給 Battle 的 mz）
  function mods(run) {
    const L = id => lv(run, id);
    const fc = f => flowCount(run, f);
    return {
      comboStep: 0.25 + 0.15 * L('c_speed'),
      comboCap: L('c_cap') ? (100 + 50 * L('c_cap')) / 100 : 1,
      comboKeep: L('c_guard') >= 2 ? 2 : L('c_guard') >= 1 ? 1 : 0,
      critBonus: 0.4 * L('k_power'),
      chain: L('k_chain'),
      critHeal: L('k_heal'),
      primeMult: L('p_fist') ? 1.5 + 0.5 * L('p_fist') : 1,
      primeReveal: L('p_eye'),
      storm: 0.2 * L('p_storm'),
      chestGold: fc('coin') >= 2 ? 20 : 10,
      chestExtra: fc('coin') >= 2 ? 1 : 0,
      wagerCost: L('g_gamble') ? 13 - 3 * L('g_gamble') : 0,
      smash: L('g_smash') * 0.01,
      ultNeed: Math.max(3, 8 - L('x_quick')),
      smallCrit: fc('combo') >= 2,
      smallCharge: fc('combo') >= 3 ? 2 : 0,
      critCharge: fc('crit') >= 2 ? 1 : 0,
      critMult: fc('crit') >= 3 ? 1.5 : 1,
      rollbackPrime: fc('prime') >= 2 ? 0.1 : 0,
      primeCombo: fc('prime') >= 3 ? 2 : 0,
      gold: run.gold, charge: run.charge || 0,
    };
  }
  const shopDiscount = run => (flowCount(run, 'coin') >= 3 ? 0.7 : 1);

  // ---------- 關卡與怪物 ----------
  const LOOKS = {
    slime: { map: 'blob', pal: { M: '#8fd14f', D: '#5a9a2c', W: '#ffffff', K: '#1d2b14', T: '#f4f4d0' } },
    bat: { map: 'bat', fly: true, pal: { M: '#b07ad9', D: '#7a4aa8', W: '#ffffff', K: '#25143a', T: '#f4e8ff' } },
    cube: { map: 'cube', glitchy: true, pal: { M: '#e0874f', D: '#a85a2a', W: '#ffffff', K: '#3a1e0c', T: '#fff0e0' } },
    knight: { map: 'cube', glitchy: true, pal: { M: '#6f86c4', D: '#44588f', W: '#ffffff', K: '#10162e', T: '#e3eaff' } },
    ghost: { map: 'bat', fly: true, pal: { M: '#d8e4ee', D: '#9bb0c4', W: '#ffffff', K: '#2a3442', T: '#ffffff' } },
    slime404: { map: 'blob', pal: { M: '#4fd1c5', D: '#2a8a82', W: '#ffffff', K: '#0c2a28', T: '#e0fffb' } },
    can: { map: 'can', pal: { M: '#e8d04a', D: '#a8902a', W: '#ffffff', K: '#3a3010', T: '#fff6c0', R: '#e0474f' } },
    popup: { map: 'popup', pal: { M: '#ffb3d0', D: '#c2557f', W: '#ffffff', K: '#4a1630', T: '#7fb7ff', R: '#e0474f' } },
    bear: { map: 'bear', pal: { M: '#b98b66', D: '#8a5f38', W: '#ffffff', K: '#2e1a0c', T: '#f3dcc0', B: '#33383f', R: '#e0474f' } },
  };
  // 每一幕的怪物種類：move 是這種怪的招式（cover 黏液／fake 雜訊／rush 急躁）
  const FOES = [
    [{ name: '亂碼史萊姆', look: 'slime', move: 'cover' }, { name: '小方塊', look: 'cube', move: 'rush' }, { name: '罐頭郵件', look: 'can', move: 'junk' }],
    [{ name: '亂碼史萊姆', look: 'slime', move: 'cover' }, { name: '雜訊蝙蝠', look: 'bat', move: 'fake' }, { name: '錯位方塊', look: 'cube', move: 'rush' }, { name: '彈窗小精靈', look: 'popup', move: 'popup' }],
    [{ name: '404 史萊姆', look: 'slime404', move: 'cover' }, { name: '錯位幽靈', look: 'ghost', move: 'fake' }, { name: '亂碼騎士', look: 'knight', move: 'rush' }, { name: '沒電熊', look: 'bear', move: 'lowbat' }],
  ];
  const MOVES = {
    cover: { moves: { cover: { every: 10, count: 1, max: 3 } }, moveName: '黏液' }, // 招式間隔 11/13 縮短約 1/5
    fake: { moves: { fake: { every: 12, max: 2 } }, moveName: '雜訊' },
    rush: { moves: {}, fast: true, moveName: '急躁' },
    junk: { moves: { fake: { every: 12, max: 2 } }, moveName: '垃圾信' },
    popup: { moves: { cover: { every: 10, count: 2, max: 3 } }, moveName: '彈窗' },
    lowbat: { moves: {}, fast: true, moveName: '低電量' },
  };
  const BOSSES = [
    { name: '黏黏幕王', look: 'slime', scale: 2, move: { moves: { cover: { every: 10, count: 2, max: 4 } }, moveName: '黏液' } },
    { name: '雜訊幕王', look: 'bat', scale: 2, move: { moves: { fake: { every: 13, max: 3 } }, moveName: '雜訊' } }, // 假數字 11→13 秒（11/16：模擬裡失敗局 43% 卡在這隻）
    { name: '迷宮守門怪', look: 'boss', scale: 2, phases: true },
  ];

  const idxOf = run => (run.act - 1) * 5 + (run.floor - 1);
  const actOf = i => Math.floor(i / 5) + 1;

  function makeNode(run, type, rng) {
    rng = rngOf(rng);
    const act = run.act, boss = type === 'boss', elite = type === 'elite';
    const n = boss ? (act === 3 ? 9 : 6) : (act === 1 && run.floor < 3 ? 4 : 6); // 第 1 幕只有前 2 關是 4×4
    const hpPerHole = hpFor(act, type);
    const attackTime = attackFor(act, type, n);
    let foes, monster;
    if (boss) {
      const b = BOSSES[act - 1];
      const look = b.look === 'boss'
        ? { map: 'boss', pal: { M: '#7a5ad9', D: '#4a2a9a', W: '#ffffff', K: '#140c2a', T: '#e8e0ff', C: '#ffd84d', Y: '#57e3d4' } }
        : LOOKS[b.look];
      const def = Object.assign({ name: b.name, size: n, scale: b.scale, boss: true }, look);
      foes = [{ name: b.name, frac: 1, look: def }];
      if (b.phases) {
        const main = root.MONSTERS ? root.MONSTERS[3] : null;
        monster = Object.assign({}, def, {
          phases: (main ? main.phases : [{ moves: {}, name: '亂碼' }]).map(p => Object.assign({}, p)),
          moveName: '三段變身',
        });
      } else monster = Object.assign({}, def, b.move);
    } else {
      const kind = pick(FOES[act - 1], rng);
      // 第 1 幕第 1、2 關讓新手熟悉：史萊姆、小方塊先不放招（罐頭郵件照舊）
      const calm = act === 1 && run.floor < 3 && kind.look !== 'can';
      const mv = kind.move && !calm ? MOVES[kind.move] : { moves: {}, moveName: '直球' };
      const look = Object.assign({ name: kind.name, size: n, scale: 1 }, LOOKS[kind.look]);
      const fr = elite ? [0.4, 0.6] : [0.45, 0.55];
      foes = [
        { name: kind.name, frac: fr[0], look: Object.assign({}, look) },
        { name: (elite ? '精英・' : '') + kind.name + (elite ? '' : ' Ⅱ'), frac: fr[1], look: Object.assign({}, look, { name: (elite ? '精英・' : '') + kind.name }) },
      ];
      monster = Object.assign({}, look, { moves: mv.moves, moveName: mv.moveName });
      // 急躁（方塊）、低電量：攻擊倒數更短（該幕基準 −8 秒，最低 18）
      if (mv.fast) monster.attackTime = Math.min(attackTime, fastFor(act));
    }
    // 特殊格：寶箱、炸彈、黃金格（9×9 各 2 個）
    const per = n === 9 ? 2 : 1;
    const givens = n === 6 ? GIVENS6[act - 1] : undefined;
    return { type, n, givens, hpPerHole, attackTime, foes, monster, specials: { chest: per, bomb: per, gold: per },
      reward: REWARD[type] || REWARD.normal, act, floor: run.floor };
  }

  // 11/11 試過的快打版存下的關卡（有 boards、沒有 hpPerHole）：轉回經典格式
  function fixNode(node) {
    if (node.hpPerHole) return node;
    const act = node.act || 1, boss = node.type === 'boss', elite = node.type === 'elite';
    node.hpPerHole = hpFor(act, node.type);
    if (boss && act === 3) node.n = 9;
    node.attackTime = attackFor(act, node.type, node.n);
    const fr = boss ? [1] : elite ? [0.4, 0.6] : [0.45, 0.55];
    (node.foes || []).forEach((f, i) => { f.frac = fr[i] || fr[fr.length - 1]; delete f.boards; });
    if (node.monster && node.monster.attackTime === 9) node.monster.attackTime = 28;
    delete node.boards; delete node.hpScale;
    return node;
  }

  // 裝備在迷宮的加成（2026-11-16 起沒有職業）。百分比類（爆擊、連擊、金幣）裝備只算一半；秒數、格數、心照原值。
  const HALF = 0.5;
  function loadout(g) {
    const G = g && root.Gear ? root.Gear.total(g) : {};
    return {
      heart: G.heart || 0,
      shield: 0,
      reveal: G.peek || 0,
      dur: G.dur || 0,
      crit: (G.crit || 0) * HALF / 100,   // 比例（0.3＝+30%）
      combo: (G.combo || 0) * HALF / 100, // 每格連擊加成
      gold: (G.gold || 0) * HALF / 100,   // 比例
    };
  }

  // 難度套在怪物上：只改複本，不動 BOSSES、MOVES、MONSTERS 等共用表
  function scaleMoves(moves, D) {
    const out = {};
    for (const k in moves || {}) {
      const c = Object.assign({}, moves[k]);
      if (D.moves !== 1) {
        c.every = Math.max(3, Math.round(c.every / D.moves));
        if (c.max != null) c.max = Math.round(c.max * D.moves);
      }
      out[k] = c;
    }
    return out;
  }
  function scaleMonster(mon, D) {
    if (!mon || (D.moves === 1 && D.attack === 1)) return mon;
    const m = Object.assign({}, mon);
    m.moves = scaleMoves(mon.moves, D);
    if (mon.attackTime) m.attackTime = mon.attackTime * D.attack;
    if (mon.phases) m.phases = mon.phases.map(p => {
      const q = Object.assign({}, p);
      q.moves = scaleMoves(p.moves, D);
      if (p.attackTime) q.attackTime = p.attackTime * D.attack;
      return q;
    });
    return m;
  }

  // 一場戰鬥要交給 Battle 的完整選項（不含題目）。game 是玩家存檔（沒給就不帶裝備與職業）
  function battleOpts(run, node, g) {
    fixNode(node);
    const m = mods(run), L = loadout(g);
    run.heartBonus = L.heart; // 裝備、職業的心：不存進 run.hearts，endBattle 再扣掉
    m.specials = node.specials;
    const R = run.rules || {}; // 規則包的專屬規則
    m.parry = R.parry ? PARRY_COMBO : 0; m.overload = !!R.overload; m.seeFakes = !!R.scout;
    m.comboStep += L.combo;
    run.goldBonus = L.gold; // 打贏拿到的金幣加成，endBattle 用
    const D = diffOf(run);
    return {
      monster: scaleMonster(node.monster, D),
      hints: D.hints,
      foes: node.foes,
      hpPerHole: node.hpPerHole,
      maxHearts: run.maxHearts + L.heart,
      hearts: Math.max(1, Math.min(run.maxHearts + L.heart, run.hearts + L.heart)), // 受的傷帶到下一場（至少 1 顆，換裝備也不會一開打就死）
      shield: lv(run, 'x_wall') + L.shield,
      reveal: lv(run, 'x_peek') + L.reveal,
      inventory: { scan: 0, bomb: 0, freeze: 0, heal: 0 },
      rules: { attackTime: node.attackTime * D.attack, attackBonus: (run.dur || 0) + L.dur, critBonus: L.crit },
      mz: m,
    };
  }

  // ---------- 一局的流程 ----------
  // b：小鎮修店的開局加成（Town.runBonus）：heart 心、gold 開局金幣、dur 倒數秒數、reroll 免費重抽、rare 稀有外掛、starterAll 起始包全開
  function newRun(b, rng, diff) {
    b = b || {};
    diff = DIFF[diff] ? diff : 'normal';
    const hp = Math.max(1, 3 + (b.heart || 0) + DIFF[diff].heart); // 難度的心加在基本心上；超難至少 1 顆
    return {
      diff, rules: {},
      act: 1, floor: 1,
      hearts: hp, maxHearts: hp,
      gold: b.gold || 0, plugins: {}, charge: Math.max(0, Math.ceil(8 * (b.charge || 0) - 1e-9)),
      rerolls: b.reroll || 0, dur: b.dur || 0, rare: !!b.rare, goldBonus: 0,
      xp: 0, lv: 1, levelUps: 0, heartBonus: 0,
      stats: { floors: 0, elites: 0, bosses: 0, levels: 0 },
      phase: 'start',                       // start 選起始包／rule 選終極規則／path 選路／battle 戰鬥中／reward 掉落／rest／shop／event／over 結束
      starters: Object.keys(PACKS), starterAll: !!b.starterAll, // 開局固定 4 選 1；starterAll（小鎮任務）＝多給同流派第二個外掛
      choices: null, node: null, drops: null, shop: null, event: null, seen: {}, won: false,
    };
  }
  function applyStarter(run, id) {
    const p = PACKS[id];
    if (!p || run.phase !== 'start') return false;
    for (const k in p.plugins) run.plugins[k] = p.plugins[k];
    if (p.second) run.plugins[p.second] = 1; // 2026-11-17 補強：種子＋同流派第二件，開局共 2 個外掛（只給 1 個時模擬高手通關率掉 16 點）
    if (run.starterAll) for (const k in p.plugins) run.plugins[k] = p.plugins[k] + 1; // 小鎮任務：種子外掛直接 Lv2
    run.rules = run.rules || {};
    run.gold += p.gold;
    run.starters = null;
    toPath(run);
    return true;
  }

  // 2026-11-17 路線改版：每關都是戰鬥。第 1 關、第 1 幕第 2 關只有普通怪；其他關「普通／精英」二選一；
  // 第 4 關打贏後進休息點（營火／商店／事件，不算一關），再打第 5 關幕王。
  const STOPS = ['rest', 'shop', 'event'];
  function makeChoices(run, rng) {
    rng = rngOf(rng);
    const i = idxOf(run);
    if (run.floor === 5) return [{ type: 'boss' }];
    if (run.floor === 1 || i === 1) return [{ type: 'normal' }];
    return shuffle([{ type: 'normal' }, { type: 'elite' }], rng);
  }
  // 休息點：隨機一種，盡量不連續重複同一種
  function pickStop(run, rng) {
    rng = rngOf(rng);
    const pool = STOPS.filter(t => t !== run.lastStop);
    return pick(pool.length ? pool : STOPS, rng);
  }

  function toPath(run, rng) {
    run.phase = 'path';
    run.choices = makeChoices(run, rng);
    run.node = null; run.drops = null; run.shop = null; run.event = null;
  }

  // 走進某條路
  function enter(run, i, rng) {
    if (run.phase !== 'path' || !run.choices || !run.choices[i]) return null;
    rng = rngOf(rng);
    const type = run.choices[i].type;
    if (type === 'normal' || type === 'elite' || type === 'boss') {
      run.node = makeNode(run, type, rng);
      run.phase = 'battle';
    } else if (type === 'rest') run.phase = 'rest';
    else if (type === 'shop') { run.shop = makeShop(run, rng); run.phase = 'shop'; }
    else { run.event = makeEvent(rng); run.phase = 'event'; }
    return type;
  }

  // 過了一關：往下一關（幕王打完心補滿、換下一幕）
  function advance(run, rng) {
    if (run.stop) { run.stop = false; toPath(run, rng); return 'next'; } // 離開休息點：不算一關，接著打第 5 關幕王
    run.stats.floors++;
    const wasBoss = run.floor === 5;
    if (wasBoss) {
      run.hearts = run.maxHearts;
      if (run.act >= 3) { run.won = true; run.phase = 'over'; run.node = null; run.choices = null; return 'won'; }
      run.act++; run.floor = 1;
      if (!hasRule(run)) { run.phase = 'rule'; run.choices = null; run.node = null; run.drops = null; return 'rule'; } // 第 1、2 幕幕王後：選終極規則
    } else if (run.floor === 4) { // 第 4 關打贏：自動進休息點
      run.floor = 5; run.stop = true;
      const t = pickStop(run, rng); run.lastStop = t;
      run.phase = 'path'; run.choices = [{ type: t }]; run.node = null; run.drops = null;
      enter(run, 0, rng);
      return 'next';
    } else run.floor++;
    toPath(run, rng);
    return 'next';
  }

  const hasRule = run => RULE_IDS.some(id => run.rules && run.rules[id]);
  // 選終極規則（id 傳 null／不認得＝這次都不要，留到下一個幕王再問；第 2 幕幕王後再不選就沒有）
  function chooseRule(run, id, rng) {
    if (run.phase !== 'rule') return false;
    if (RULES[id]) { run.rules = run.rules || {}; run.rules[RULES[id].rule] = true; }
    toPath(run, rng);
    return true;
  }

  // 舊的進行中存檔沒有經驗欄位：當 0／1
  function ensureXp(run) {
    if (run.xp == null) run.xp = 0;
    if (run.lv == null) run.lv = 1;
    if (run.levelUps == null) run.levelUps = 0;
    if (!run.stats.levels) run.stats.levels = 0;
  }
  const levelOf = xp => 1 + Math.floor(xp / XP_PER_LV);

  // 戰鬥結束：贏了 → 發金幣、加經驗；升級就 3 選 1 外掛＋補心，沒升級直接進下一關；輸了 → 這局結束
  function endBattle(run, won, battle, rng) {
    const node = run.node;
    ensureXp(run);
    run.hearts = Math.max(0, battle.hearts - (run.heartBonus || 0)); run.gold = battle.gold; run.charge = battle.charge;
    if (!won || battle.hearts <= 0) { run.phase = 'over'; run.won = false; return { lost: true }; }
    const reward = Math.round(node.reward * (1 + 0.3 * lv(run, 'g_magnet') + (run.goldBonus || 0)));
    run.gold += reward;
    if (node.type === 'elite') run.stats.elites++;
    if (node.type === 'boss') run.stats.bosses++;
    const xp = XP[node.type] || XP.normal;
    // 第 3 幕守門怪是最後一戰：直接通關，不跳升級（2026-11-13 煦恩要求）
    if (node.type === 'boss' && run.act >= 3) { advance(run, rng); return { lost: false, reward, xp: 0, levels: 0, kind: 'boss', drops: false, won: true }; }
    run.xp += xp;
    const levels = levelOf(run.xp) - run.lv;
    let healed = 0;
    for (let k = 0; k < levels; k++) {
      run.lv++; run.levelUps++; run.stats.levels++;
      if (run.hearts < run.maxHearts) { run.hearts = Math.min(run.maxHearts, run.hearts + LEVEL_HEAL); healed++; }
    }
    if (levels > 0) {
      // 精英、幕王打出來的升級保證有稀有選項；普通怪不保證
      run.drops = { kind: 'level', src: node.type, lv: run.lv - levels + 1, healed, options: rollDrops(run, node.type, rng) };
      run.phase = 'reward';
      return { lost: false, reward, xp, levels, healed, kind: node.type, drops: true };
    }
    advance(run, rng);
    return { lost: false, reward, xp, levels: 0, kind: node.type, drops: false };
  }

  // ---------- 掉落、商店、事件 ----------
  const upgradeable = run => PLUGINS.filter(p => lv(run, p.id) > 0 && lv(run, p.id) < MAXLV);
  // 稀有外掛要工具店修好才進得了獎勵池（run.rare；舊的進行中存檔沒這欄位，照舊放行）
const candidates = (run, exclude) => PLUGINS.filter(p => lv(run, p.id) < MAXLV && !(exclude || []).includes(p.id) && (!p.rare || run.rare !== false));

  function rollOne(run, rng, exclude) {
    rng = rngOf(rng);
    const cands = candidates(run, exclude);
    if (!cands.length) return null;
    const flows = new Set(owned(run).filter(p => p.flow !== 'any').map(p => p.flow));
    let pool = cands;
    if (flows.size && rng() < SAME_FLOW_CHANCE) { const f = cands.filter(p => flows.has(p.flow)); if (f.length) pool = f; } // 70% 機率從已有的流派抽
    let p = pick(pool, rng);
    if (p.rare && rng() < 0.6) p = pick(pool, rng); // 稀有的：60% 重抽一次
    return p;
  }

  function rollDrops(run, kind, rng) {
    rng = rngOf(rng);
    const out = [];
    for (let k = 0; k < 3; k++) { const p = rollOne(run, rng, out.map(x => x.id)); if (p) out.push({ id: p.id }); }
    if ((kind === 'elite' || kind === 'boss') && out.length && !out.some(o => byId[o.id].rare)) {
      const rares = candidates(run, out.map(x => x.id)).filter(p => p.rare);
      if (rares.length) out[Math.floor(rng() * out.length)] = { id: pick(rares, rng).id };
    }
    return out.map(o => ({ id: o.id, from: lv(run, o.id), to: lv(run, o.id) + 1 }));
  }

  function takeDrop(run, i) {
    if (run.phase !== 'reward' || !run.drops) return false;
    const d = run.drops.options[i];
    if (!d || !addPlugin(run, d.id)) return false;
    return true;
  }
  // 選完（或「都不要」）之後：升級還有沒用掉的就再開一次三選一（回 'more'），否則進下一關
  function finishDrop(run, rng) {
    if (run.phase === 'reward' && run.drops && run.drops.kind === 'level' && run.levelUps > 0) {
      run.levelUps--;
      if (run.levelUps > 0) {
        run.drops = { kind: 'level', src: run.drops.src, lv: run.lv - run.levelUps + 1, healed: 0, options: rollDrops(run, run.drops.src, rng) };
        return 'more';
      }
    }
    return advance(run, rng);
  }
  // 重抽：先用免費重抽券，沒有就花 10 金幣
  function rerollDrops(run, rng) {
    if (run.phase !== 'reward' || !run.drops) return { ok: false };
    if (run.rerolls > 0) run.rerolls--;
    else if (run.gold >= 10) run.gold -= 10;
    else return { ok: false, reason: 'gold' };
    run.drops.options = rollDrops(run, run.drops.src || run.drops.kind, rng);
    return { ok: true };
  }

  const price = (run, p) => Math.round((p.rare ? 70 : 40) * shopDiscount(run));
  const HEAL_PRICE = 30;
  function makeShop(run, rng) {
    rng = rngOf(rng);
    const items = [];
    for (let k = 0; k < 3; k++) { const p = rollOne(run, rng, items.map(x => x.id)); if (p) items.push({ id: p.id, sold: false }); }
    if (items.length && rng() < 0.5 && !items.some(x => byId[x.id].rare)) { // 一半機率含稀有
      const rares = candidates(run, items.map(x => x.id)).filter(p => p.rare);
      if (rares.length) items[Math.floor(rng() * items.length)] = { id: pick(rares, rng).id, sold: false };
    }
    return { items, healSold: false };
  }
  function shopPrice(run, i) { return price(run, byId[run.shop.items[i].id]); }
  function shopHealPrice(run) { return Math.round(HEAL_PRICE * shopDiscount(run)); }
  function buyItem(run, i) {
    const it = run.shop && run.shop.items[i];
    if (!it || it.sold) return { ok: false, reason: 'sold' };
    if (lv(run, it.id) >= MAXLV) return { ok: false, reason: 'max' };
    const c = shopPrice(run, i);
    if (run.gold < c) return { ok: false, reason: 'gold', short: c - run.gold };
    run.gold -= c; it.sold = true; addPlugin(run, it.id);
    return { ok: true };
  }
  function buyHeal(run) {
    if (!run.shop || run.shop.healSold) return { ok: false, reason: 'sold' };
    if (run.hearts >= run.maxHearts) return { ok: false, reason: 'full' };
    const c = shopHealPrice(run);
    if (run.gold < c) return { ok: false, reason: 'gold', short: c - run.gold };
    run.gold -= c; run.shop.healSold = true; run.hearts++;
    return { ok: true };
  }

  function restHeal(run) {
    if (run.phase !== 'rest') return { ok: false };
    if (run.hearts >= run.maxHearts) return { ok: false, reason: 'full' };
    run.hearts++;
    return { ok: true };
  }
  function forge(run, id) {
    if (run.phase !== 'rest' || lv(run, id) < 1 || lv(run, id) >= MAXLV) return { ok: false };
    addPlugin(run, id);
    return { ok: true };
  }

  const EVENTS = ['merchant', 'spring', 'lost', 'gamble'];
  function makeEvent(rng) { return { id: pick(EVENTS, rng), done: false, msg: '' }; }
  // choice：merchant trade／spring drink／lost gold|box／gamble bet；'leave' 都是離開
  function eventAct(run, choice, rng, bonus) {
    rng = rngOf(rng); bonus = bonus || 0; // bonus：裝備、職業的心（總心數 = run.hearts + bonus）
    const ev = run.event;
    if (run.phase !== 'event' || !ev || ev.done) return { ok: false };
    let msg = '';
    if (choice === 'leave') msg = '你決定不管它，繼續往前走。';
    else if (ev.id === 'merchant' && choice === 'trade') {
      if (run.hearts + bonus < 2) return { ok: false, reason: 'hearts' }; // 以含裝備、職業的總心數判斷
      const rares = candidates(run).filter(p => p.rare), pool = rares.length ? rares : candidates(run);
      if (!pool.length) return { ok: false, reason: 'none' };
      const p = pick(pool, rng);
      run.hearts = Math.max(0, run.hearts - 1); addPlugin(run, p.id);
      msg = `商人收走 1 顆心，遞給你「${p.name}」。「不用找了。」`;
      ev.gotId = p.id;
    } else if (ev.id === 'spring' && choice === 'drink') {
      if (rng() < 0.5) { run.maxHearts++; run.hearts = Math.min(run.maxHearts, run.hearts + 1); msg = '咕嘟咕嘟……心的上限 +1，還補了 1 顆心！'; ev.good = true; }
      else { run.hearts = Math.max(Math.max(0, 1 - bonus), run.hearts - 1); msg = '噗！水是酸的，扣了 1 顆心（但你撐住了）。'; ev.good = false; }
    } else if (ev.id === 'lost' && choice === 'gold') {
      run.gold += EVENT_GOLD; msg = `你收下 ${EVENT_GOLD} 金幣。失主可能永遠不會來領。`;
    } else if (ev.id === 'lost' && choice === 'box') {
      const up = upgradeable(run);
      const p = up.length ? pick(up, rng) : rollOne(run, rng, []);
      if (p) { addPlugin(run, p.id); msg = `箱子裡是「${p.name}」！${lv(run, p.id) > 1 ? '已有的外掛升到 Lv ' + lv(run, p.id) + '。' : ''}`; ev.gotId = p.id; }
      else msg = '箱子是空的，只有一張紙條：「謝謝惠顧」。';
    } else if (ev.id === 'gamble' && choice === 'bet') {
      if (run.gold < 20) return { ok: false, reason: 'gold' };
      run.gold -= 20;
      if (rng() < 0.5) { run.gold += 60; msg = '史萊姆荷官推來 60 金幣。墨鏡下的表情看不出來。'; ev.good = true; }
      else { msg = '荷官收走你的 20 金幣，推了推墨鏡。'; ev.good = false; }
    } else return { ok: false };
    ev.done = true; ev.msg = msg;
    return { ok: true, msg };
  }
  function eventFinish(run, rng) { return advance(run, rng); }

  // ---------- 結算與永久加成 ----------
  function shardsOf(run) { return Math.floor(run.stats.floors / 2) + run.stats.elites * 2 + run.stats.bosses * 4 + (run.won ? 6 : 0); } // 一局打通約 31
  // 一局結束：結算亂碼碎片，身上剩的金幣全部帶回（存進 game.gold，補給箱用）
  function settle(g) {
    const m = g.maze, run = m.run;
    if (!run || run.phase !== 'over') return null;
    const D = diffOf(run), diff = DIFF[run.diff] ? run.diff : 'normal';
    const hadHard = hardUnlocked(g);
    const shards = Math.floor(shardsOf(run) * D.shards), gold = Math.max(0, Math.floor(run.gold || 0));
    m.shards += shards;
    g.gold = (g.gold || 0) + gold;
    m.best.floors = Math.max(m.best.floors, run.stats.floors);
    if (!m.best.clearsBy) m.best.clearsBy = { easy: 0, normal: m.best.clears > 0 ? m.best.clears : 0, hard: 0 }; // 舊存檔：難度上線前的通關算普通
    if (run.won) { m.best.clears++; m.best.clearsBy[diff] = (m.best.clearsBy[diff] || 0) + 1; }
    const summary = { diff, newHard: !!run.won && !hadHard && hardUnlocked(g), shards, gold, won: run.won, floors: run.stats.floors, elites: run.stats.elites, bosses: run.stats.bosses, plugins: Object.assign({}, run.plugins) };
    m.run = null;
    return summary;
  }
  function startRun(g, rng) {
    if (!unlocked(g)) return null;
    g.maze.run = newRun(root.Town ? root.Town.runBonus(g) : {}, rng, g.maze.diff);
    return g.maze.run;
  }
  // 戰鬥中途關掉：回到選路畫面，重打同一關（不重新選路）
  const resumePhase = run => run.phase;

  root.Maze = {
    PARRY_COMBO, REWARD, EVENT_GOLD, MAXLV, FLOWS, PLUGINS, byId, SETS, SET_FLOWS, PACKS, RULES, RULE_IDS, SAME_FLOW_CHANCE, hasRule, chooseRule, ROOMS, loadout, LOOKS, BOSSES, HEAL_PRICE,
    DIFF, DIFF_IDS, diffOf, hardUnlocked, newMazeSave, normalize, unlocked, lv, owned, flowCount, setStatus, addPlugin, mods, shopDiscount,
    makeNode, fixNode, battleOpts, newRun, applyStarter, makeChoices, toPath, enter, advance, endBattle,
    upgradeable, rollDrops, rollOne, takeDrop, finishDrop, XP, XP_PER_LV, LEVEL_HEAL, ensureXp, rerollDrops, makeShop, shopPrice, shopHealPrice, buyItem, buyHeal,
    restHeal, forge, makeEvent, eventAct, eventFinish, shardsOf, settle, startRun, resumePhase, idxOf, actOf,
  };
})(typeof window !== 'undefined' ? window : globalThis);
