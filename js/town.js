// 小鎮規則（不碰畫面，方便測試）：用亂碼碎片修店、店家任務、局外成長加成（波次用）、舊存檔轉換。
(function (root) {
  'use strict';

  // 2026-11-14 改成以迷宮為主：小鎮是局外成長。2026-11-19 主玩法改成波次：效果改成波次用（wave.js 讀 runBonus）。
  // 三間店花「亂碼碎片」（每局波次結算給的）修好，修好、完成任務後，每一局的開局會更強。順序不拘，任務要先修好那間才能做。
  // 數字都在這裡（常數），之後要調只改這裡。
  const SHOPS = [
    { id: 'bakery', name: T('shop.bakery.name'), monster: 0, repair: 15, quest: 40, qname: T('shop.bakery.qname'),
      fix: T('shop.bakery.fix'), qfix: T('shop.bakery.qfix') },
    { id: 'clock', name: T('shop.clock.name'), monster: 1, repair: 25, quest: 50, qname: T('shop.clock.qname'),
      fix: T('shop.clock.fix'), qfix: T('shop.clock.qfix') },
    { id: 'tools', name: T('shop.tools.name'), monster: 2, repair: 35, quest: 60, qname: T('shop.tools.qname'),
      fix: T('shop.tools.fix'), qfix: T('shop.tools.qfix') },
  ];
  const BOSS = 3;               // MONSTERS 裡魔王的編號（迷宮守門怪借用它的三段變身）
  const STARTER = { scan: 2, bomb: 0, freeze: 0, heal: 0 }; // 舊存檔的道具庫存，留著不用
  const BONUS = { hp: 20, qhp: 20, boardStop: 1, slowT: 5, battery: 10, clock: 0.03, net: 0.05, hunter: 0.08, rune: 0.03 };

  // ===== 居民（11/24 小鎮改版；11/25 改綁店）：打倒過的怪物、對應的店也好了，才住進小鎮，隻數直接從 game.dex 打倒次數算，不另存 =====
  const RES_STEP = 100, RES_MAX = 12;           // 店條件達成後：第 1 隻首殺就有，之後每多打倒 100 隻同種再多 1 隻，每種最多 12 隻
  const RES_ONE = ['m4', 'm6', 'm7'];           // 頭目和亂碼之王只有 1 隻
  const RES_IDS = ['m1', 'm2', 'm3', 'm5', 'm6', 'm7', 'm4'];
  // 11/25 改成綁店：除了打倒過，還要對應的店修好／任務完成，居民才回得了家（不改存檔格式，隻數照舊從 dex 算）
  // need：repair＝那間店修好、quest＝那間店任務完成、king＝E1 演完
  const RES_HOME = {
    m1: { shop: 0, need: 'repair' }, m2: { shop: 1, need: 'repair' }, m3: { shop: 2, need: 'repair' },
    m5: { shop: 0, need: 'quest' }, m6: { shop: 1, need: 'quest' }, m7: { shop: 2, need: 'quest' },
    m4: { shop: -1, need: 'king' },   // 12/1 煦恩：E1 演完就算回家（三間店修好後打倒牠才會演）
  };
  function resHomeOk(g, id) {
    const h = RES_HOME[id]; if (!h || !g) return false;
    const R = g.repaired || [], Q = g.quests || [];
    if (h.need === 'repair') return !!R[h.shop];
    if (h.need === 'quest') return !!Q[h.shop];
    return !!(g.story && g.story.ending);
  }
  // 打倒過、但店條件還沒達成（等著回家）
  const resWaiting = (g, id) => !!(g && g.dex && g.dex[id] > 0) && !resHomeOk(g, id);
  function residents(g, id) {
    const k = (g && g.dex && g.dex[id]) || 0;
    if (k <= 0 || !resHomeOk(g, id)) return 0;
    if (RES_ONE.indexOf(id) >= 0) return 1;
    return Math.min(RES_MAX, 1 + Math.floor((k - 1) / RES_STEP));
  }
  const residentTotal = g => RES_IDS.reduce((n, id) => n + residents(g, id), 0);
  // 跟 g.resSeen 比，回傳隻數增加的 [{ id, from, to }]
  function newResidents(g) {
    const seen = (g && g.resSeen) || {}, out = [];
    RES_IDS.forEach(id => { const to = residents(g, id), from = seen[id] || 0; if (to > from) out.push({ id, from, to }); });
    return out;
  }
  // 劇情看過沒（11/25）：舊存檔沒有 story 欄位時，已經修好的店記成「夥伴看過了」、瞌睡王已修好（dex.m4 有值）記成「結局看過了」，不補播
  // preDawn：還沒有 dawn 這個欄位的存檔（步驟 5 以前）。結局看過、三間店任務也都完成的，本來就已經天亮，記成看過，不補演也不會變回沒天亮
  function normalizeStory(g, fromOld, preDawn) {
    const s = (g.story && typeof g.story === 'object') ? g.story : (g.story = { partner: {}, ending: false, dawn: false, rift: false, guide: '', peek: {}, pal: false, kingDark: false, kingWait: '' });
    if (!s.partner || typeof s.partner !== 'object') s.partner = {};
    s.ending = !!s.ending;
    s.dawn = !!s.dawn;
    s.rift = !!s.rift || (g.tut || 0) >= 2;   // 裂縫打開那段（A2）看過沒；教學打完的舊存檔當成看過，不補播
    if (s.guide !== 'on') s.guide = '';   // 教學後的說明帶到一半
    s.kingDark = !!s.kingDark;   // 太暗逃跑那段看過沒
    if (s.kingWait !== 'dark' && s.kingWait !== 'e1') s.kingWait = '';   // 回主畫面等著演哪一段
    if (!s.peek || typeof s.peek !== 'object') s.peek = {};   // 哪幾間店的新角色探頭看過了
    s.pal = !!s.pal;   // 自動帶過第一隻跟班了
    delete s.intro;   // 舊欄位：第一次進小鎮的過場（12/1 拿掉）
    if (fromOld) { (g.repaired || []).forEach((r, i) => { if (r) s.partner[i] = true; }); if (g.dex && g.dex.m4) s.ending = true; }
    if (preDawn && dawnReady(g)) s.dawn = true;
    return s;
  }
  // 第一隻回到家的乖怪自動變成跟班（12/1 煦恩）：只做一次，之後換或休息都照玩家；已經有跟班的不動。回傳新跟班的 id 或 null
  function autoPal(g) {
    const s = normalizeStory(g);
    if (s.pal) return null;
    const id = g.follower ? '' : RES_IDS.find(x => residents(g, x) > 0 && (g.resSeen || {})[x]);
    if (!g.follower && !id) return null;
    s.pal = true;
    if (!id) return null;
    g.follower = id;
    return id;
  }
  function markResidentsSeen(g) { g.resSeen = {}; RES_IDS.forEach(id => { const n = residents(g, id); if (n > 0) g.resSeen[id] = n; }); return g.resSeen; }

  // 門檻調高後（11/29 每 20 隻 → 100 隻）居民變少的舊存檔：「看過」的隻數跟著降，之後多一隻才會照常跳進場
  function clampResSeen(g) { Object.keys(g.resSeen || {}).forEach(id => { g.resSeen[id] = Math.min(g.resSeen[id], residents(g, id)); }); return g; }

  function newGame() {
    return {
      gold: 0,                       // 金幣：只用在補給箱（舊迷宮帶回來的；裝備先收起來）
      inventory: Object.assign({}, STARTER),
      dex: {},                       // 怪物 id → 打倒次數
      story: { partner: {}, ending: false, dawn: false, rift: false, guide: '', peek: {}, pal: false, kingDark: false, kingWait: '' }, // 劇情看過沒（11/25）：partner＝夥伴加入的對話看過的店號、ending＝第一次打倒亂碼之王那段（E1）看過沒、dawn＝小鎮天亮（E2）看過沒、kingDark＝太暗逃跑看過沒、kingWait＝回主畫面等著演哪段、rift＝開場裂縫打開看過沒（12/1 步驟 3）、guide＝教學後說明帶到一半、peek＝哪幾間店的新角色探頭看過
      resSeen: {},                   // 居民名冊：上次看過每種怪物居民有幾隻（給「新居民跳進場」比對；Town.newResidents）
      repaired: SHOPS.map(() => false),
      quests: SHOPS.map(() => false),
      ended: false,                  // 舊存檔：打倒過魔王
      tut: 0,                        // 新手教學：0 還沒打、1 打完史萊姆、2 教學完成
      migratedMazeFirst: false,      // 舊存檔轉成「以迷宮為主」只做一次（Town.migrate）
      level: 1, xp: 0,               // 舊欄位（等級與經驗已拿掉，留著給舊存檔轉換用）
      skills: {},                    // 舊欄位：轉換時換成亂碼碎片
      picks: 0,
      name: '', gender: '',          // 修復師名字、男生 m／女生 f（開場時問）
      look: { hat: 'none', cloth: 'blue', weapon: 'term', shoe: 'basic', acc: 'none' },   // 目前穿的（avatar.js）
      owned: { hat: [], cloth: [], weapon: [], shoe: [], acc: [] },                       // 擁有的裝備（起始裝備不用記）
      gear: { lv: {}, shards: 0, sub: {} },   // 裝備等級（沒記錄＝Lv 1）、裝備碎片、稀有傳說裝備的副能力 { id: 種類 }（gear.js）
      gearSubRolled: false,          // 舊存檔已擁有的稀有／傳說裝備補抽副能力，只做一次（Gear.normalize）
      bench: {},                     // 修復工作台：{ 項目id: 等級 }（BENCH）
      cls: null,                     // 職業 knight／mage／rogue
      daily: { last: '', streak: 0, best: 0 },   // 每日挑戰：最後過關日、連續天數、最快秒數（daily.js）
      spirit: { seenMoves: [], pokes: 0, mazeIntro: false, riftIntro: false, sudokuLesson: null, opened: false, tourDone: false, ultTour: false, seenDay: '' }, // 小精靈彈彈（spirit.js）
      calm: false,                   // 減少畫面震動：開了就不震、不劃爪痕（光彈照常）
      follower: null,                // 帶著走的跟班（只是裝飾）
      wave: { best: { easy: null, normal: null, hard: null }, hardOk: false, live: null }, // 波次（wave.js）：最高紀錄每個難度一筆、進行中這局的快照；難度 diff 由 Wave.normalize 補（第一次沿用迷宮選過的）
      maze: { shards: 0, run: null, best: { floors: 0, clears: 0, clearsBy: { easy: 0, normal: 0, hard: 0 } }, unlocked: false, diff: 'normal' }, // 亂碼迷宮（maze.js）：亂碼碎片、進行中這局、最佳紀錄
    };
  }
  // 全新的存檔（不需要轉換舊資料）
  function freshGame() { const g = newGame(); g.migratedMazeFirst = true; g.gearSubRolled = true; g.wave.paidChars = true; return g; }

  const shards = g => (g.maze && g.maze.shards) || 0;

  // 店的狀態：broken 壞掉／open 營業中／done 任務完成
  function shopStatus(g, i) {
    if (g.quests[i]) return 'done';
    if (g.repaired[i]) return 'open';
    return 'broken';
  }
  // 下一步要花幾個碎片（任務完成＝0）
  function cost(g, i) {
    const st = shopStatus(g, i);
    return st === 'broken' ? SHOPS[i].repair : st === 'open' ? SHOPS[i].quest : 0;
  }
  const canPay = (g, i) => cost(g, i) > 0 && shards(g) >= cost(g, i);
  const anyAffordable = g => SHOPS.some((s, i) => canPay(g, i)) || BENCH.some(b => benchCanPay(g, b.id));
  const allRepaired = g => g.repaired.every(Boolean);

  function pay(g, n) {
    if (shards(g) < n) return { ok: false, reason: 'shards', short: n - shards(g) };
    g.maze.shards -= n;
    return { ok: true };
  }
  function repair(g, i) {
    const st = shopStatus(g, i);
    if (st !== 'broken') return { ok: false, reason: st };
    const r = pay(g, SHOPS[i].repair);
    if (!r.ok) return r;
    g.repaired[i] = true;
    return { ok: true };
  }
  function doQuest(g, i) {
    const st = shopStatus(g, i);
    if (st !== 'open') return { ok: false, reason: st };
    const r = pay(g, SHOPS[i].quest);
    if (!r.ok) return r;
    g.quests[i] = true;
    return { ok: true };
  }

  // 修復工作台（2026-11-14）：不用先修店，花亂碼碎片永久升級。每級價格依序列出，最高級數＝價格個數
  const BENCH = [
    { id: 'battery', name: T('bench.battery.name'), text: T('bench.battery.text'), costs: [40, 90] },
    { id: 'clock', name: T('bench.clock.name'), text: T('bench.clock.text'), costs: [10, 20, 35, 55, 80] },
    { id: 'net', name: T('bench.net.name'), text: T('bench.net.text'), costs: [10, 20, 35, 55, 80] },             // 12/2 第四批：取代零用錢
    { id: 'hunter', name: T('bench.hunter.name'), text: T('bench.hunter.text'), costs: [10, 20, 35, 55, 80] },   // 12/2 第四批：取代預熱大招
    { id: 'dice', name: T('bench.dice.name'), text: T('bench.dice.text'), costs: [20, 45, 80] },
  ];
  if (root.Rune && root.Rune.on()) BENCH.push({ id: 'rune', name: T('bench.rune.name'), text: T('bench.rune.text'), costs: [10, 20, 35, 55, 80] });   // 12/23 煦恩：符文機率發動，在工作台升級（符文沒開就不出現）
  const benchLv = (g, id) => Math.max(0, Math.floor((g.bench && g.bench[id]) || 0));
  const benchDef = id => BENCH.find(b => b.id === id);
  // 下一級價格（滿級＝0）
  const benchCost = (g, id) => { const d = benchDef(id); return d && benchLv(g, id) < d.costs.length ? d.costs[benchLv(g, id)] : 0; };
  const benchCanPay = (g, id) => benchCost(g, id) > 0 && shards(g) >= benchCost(g, id);
  function upgradeBench(g, id) {
    const d = benchDef(id);
    if (!d) return { ok: false, reason: 'unknown' };
    const cost = benchCost(g, id);
    if (!cost) return { ok: false, reason: 'max' };
    const r = pay(g, cost);
    if (!r.ok) return r;
    g.bench = Object.assign({}, g.bench, { [id]: benchLv(g, id) + 1 });
    return { ok: true, level: g.bench[id], cost };
  }

  // 每局波次的開局加成（Wave.create 的 bonus 讀這份；2026-11-19 從迷宮改成波次）
  function runBonus(g) {
    const R = g.repaired, Q = g.quests;
    return {
      hp: (R[0] ? BONUS.hp : 0) + (Q[0] ? BONUS.qhp : 0) + BONUS.battery * benchLv(g, 'battery'),   // 血量上限
      reroll: benchLv(g, 'dice'),                                                                    // 升級重抽次數（只剩工作台幸運骰）
      boardStop: R[1] ? BONUS.boardStop : 0,                                                         // 鐘錶店：整列修復少填幾格（12/13 煦恩：不要停住畫面）
      slowOnce: !!Q[1], slowT: Q[1] ? BONUS.slowT : 0,                                               // 鐘錶店任務：血 ≤30% 時間變慢（每局一次）
      rarePool: !!R[2],                 // 稀有被動混進一般升級
      startUnlock: !!Q[2],              // 開局先選一次解鎖列／行／宮
      speed: Math.max(0.5, 1 - BONUS.clock * benchLv(g, 'clock')),                                   // 怪物速度倍率
      shardMul: BONUS.net * benchLv(g, 'net'),                                                       // 碎片網：帶回的碎片多幾成
      eliteDmg: BONUS.hunter * benchLv(g, 'hunter'),                                                 // 菁英獵人：打菁英怪／亂碼之王的傷害多幾成
      runeLuck: BONUS.rune * benchLv(g, 'rune'),                                                    // 符文共鳴：符文發動機率多幾成
    };
  }

  // 舊存檔轉成「以迷宮為主」（只做一次）：解鎖、舊永久加成與技能退成亂碼碎片
  function migrate(g) {
    // 12/2 第四批：零用錢→碎片網、預熱大招→菁英獵人，等級原樣搬過去（不退碎片）
    if (g.bench && (g.bench.cash != null || g.bench.charge != null)) {
      const b = Object.assign({}, g.bench);
      if (b.cash != null) { b.net = Math.max(b.net || 0, b.cash); delete b.cash; }
      if (b.charge != null) { b.hunter = Math.max(b.hunter || 0, b.charge); delete b.charge; }
      g.bench = b;
    }
    if (g.migratedMazeFirst) return g;
    if (!g.maze || typeof g.maze !== 'object') g.maze = { shards: 0, run: null, best: { floors: 0, clears: 0, clearsBy: { easy: 0, normal: 0, hard: 0 } }, unlocked: false, diff: 'normal' };
    const m = g.maze;
    if ((g.dex && g.dex.m1) || g.level > 1) { g.tut = 2; m.unlocked = true; }
    const meta = m.meta || {};
    m.shards = (m.shards || 0) + 20 * (meta.heart || 0) + 8 * (meta.cash || 0) + 12 * (meta.reroll || 0);
    delete m.meta;
    let sk = 0;
    for (const id in (g.skills || {})) sk += Math.max(0, Math.floor(g.skills[id] || 0));
    m.shards += 5 * sk;
    g.skills = {}; g.picks = 0;
    g.migratedMazeFirst = true;
    return g;
  }

  // ===== 開場走到哪（2026-12-01 步驟 3，中途離開接得回來）=====
  // rift 裂縫打開（A2）→ dan 彈彈登場（A3）→ lesson 數獨小教室 → wave 教學第一波（A4）→ done
  function openStep(g) {
    const sp = g.spirit || {};
    if ((g.tut || 0) >= 2) return 'done';
    if (!sp.opened) return g.story && g.story.rift ? 'dan' : 'rift';
    return sp.sudokuLesson == null && !g.tut ? 'lesson' : 'wave';
  }
  // 主畫面上有沒有裂縫：A2 演完就一直開著
  const riftOpen = g => openStep(g) !== 'rift';

  // ===== 亂碼之王（2026-12-01 煦恩：E1 改到主畫面演）=====
  // 戰鬥裡打倒牠的那一刻叫這個，決定回主畫面演什麼：
  //   三間店都修好（不含任務）→ 'e1' 六句；還沒全修好 → 第一次演 'dark'（發現好暗、逃回裂縫），之後都不演；E1 看過了也不演
  function kingBeaten(g) {
    const s = normalizeStory(g);
    if (s.ending) return '';
    if (allRepaired(g)) s.kingWait = 'e1';
    else if (!s.kingDark) s.kingWait = 'dark';
    return s.kingWait;
  }
  const kingPending = g => (g.story && !g.story.ending && g.story.kingWait) || '';
  // 演完記下來（演到一半關掉不會記，下次從頭）
  function kingPlayed(g, kind) {
    const s = normalizeStory(g);
    s.kingWait = '';
    if (kind === 'e1') { s.ending = true; g.resSeen = Object.assign({}, g.resSeen, { m4: residents(g, 'm4') }); } else s.kingDark = true;
  }
  // E1 演完就睡在店前面（煦恩選甲）
  const kingAsleep = g => residents(g, 'm4') > 0;
  // 小鎮天亮（E2，步驟 5）：E1 看過、三間店任務都完成（先後不拘）就可以演；天色、鎮長的話都看演過沒
  const dawnReady = g => kingAsleep(g) && g.quests.every(Boolean);
  const dawn = g => !!(g.story && g.story.dawn);
  const dawnPending = g => !dawn(g) && dawnReady(g);
  function dawnPlayed(g) { normalizeStory(g).dawn = true; }

  // ===== 人類（2026-12-01 階梯小鎮）：三位老闆、鎮長、小朋友。worry 發愁／happy 高興／dawn 天亮後（只有鎮長有）=====
  // 老闆看自己的店修好沒；小朋友看方塊爺爺回家沒；鎮長看三間店修好沒，天亮後看 dawn
  const HUMAN_SHOP = { baker: 0, clock: 1, tool: 2 };
  function humanState(g, id) {
    if (id in HUMAN_SHOP) return g.repaired[HUMAN_SHOP[id]] ? 'happy' : 'worry';
    if (id === 'passer') return g.quests.some(Boolean) ? 'happy' : 'any';   // 路人：任一任務完成多一句
    if (id === 'kid') return residents(g, 'm7') > 0 ? 'happy' : 'worry';
    if (!allRepaired(g)) return 'worry';
    return dawn(g) ? 'dawn' : 'happy';
  }

  // 12/18 結算的「下一個目標」（試玩前檢視第 2 件）：修店、請夥伴（chars 由 Wave 傳進來）、店家任務裡挑最便宜的一項；
  // 都做完了：還沒打倒亂碼之王就指向挑戰門，否則指工作台最便宜的一格；全滿回 null
  function nextGoal(g, chars) {
    const have = shards(g), list = [];
    SHOPS.forEach((s, i) => { const st = shopStatus(g, i); if (st === 'broken') list.push({ kind: 'repair', name: s.name, cost: s.repair, at: i }); else if (st === 'open') list.push({ kind: 'quest', name: s.qname, cost: s.quest, at: 10 + i }); });
    (chars || []).forEach((c, k) => { if (c.open) list.push({ kind: 'char', name: c.name, cost: c.cost, at: 5 + k }); });
    const pick = a => a.sort((x, y) => x.cost - y.cost || x.at - y.at)[0];
    let g0 = pick(list.filter(x => x.kind === 'repair')) || pick(list);
    if (!g0 && allRepaired(g) && !(g.story && g.story.ending)) return { kind: 'king', name: '', cost: 0, have, short: 0 };
    if (!g0) g0 = pick(BENCH.map((b, k) => ({ kind: 'bench', name: b.name, cost: benchCost(g, b.id), at: k })).filter(x => x.cost > 0));
    if (!g0) return null;
    return { kind: g0.kind, name: g0.name, cost: g0.cost, have, short: Math.max(0, g0.cost - have) };
  }

  root.Town = { nextGoal, autoPal, openStep, riftOpen, kingBeaten, kingPlayed, kingPending, kingAsleep, dawn, dawnReady, dawnPending, dawnPlayed, humanState, BENCH, benchLv, benchCost, benchCanPay, upgradeBench, SHOPS, BOSS, BONUS, STARTER, newGame, freshGame, shopStatus, cost, canPay, anyAffordable, allRepaired, repair, doQuest, runBonus, migrate, shards, RES_STEP, RES_MAX, RES_ONE, RES_IDS, residents, residentTotal, newResidents, RES_HOME, resHomeOk, resWaiting, markResidentsSeen, clampResSeen, normalizeStory };
})(typeof window !== 'undefined' ? window : globalThis);
