// 裝備規則（不碰畫面，方便測試）：能力表、等級、碎片、掉落、補給箱。
// 外觀與名字在 avatar.js 的 ITEMS；這裡只管「穿著的三件加多少能力」。
// 存檔欄位：game.gear = { lv: { 裝備id: 等級 }, shards }；擁有／穿著照舊記在 game.owned／game.look。
(function (root) {
  'use strict';

  // 能力種類：dur 攻擊倒數秒數／peek 開場多填格數／crit 爆擊傷害％／combo 連擊加成％／gold 金幣％／heart 愛心上限
  const STATS = ['dur', 'peek', 'crit', 'combo', 'gold', 'heart'];
  const INT_STATS = ['heart', 'peek']; // 整數能力：不隨等級成長
  const STAT_TEXT = {
    dur: n => `攻擊倒數 +${n} 秒`, peek: n => `開場多填 ${n} 格`, crit: n => `爆擊傷害 +${n}%`,
    combo: n => `連擊加成 +${n}%`, gold: n => `金幣 +${n}%`, heart: n => `愛心上限 +${n}`,
  };
  const RARITY = { 1: { name: '普通', color: '#9aa0b5' }, 2: { name: '稀有', color: '#5a9bff' }, 3: { name: '傳說', color: '#ffc83d' } };
  const MAX_LV = 3;
  const UPGRADE_COST = { 1: 3, 2: 6 };         // 目前等級 → 升級要幾個碎片
  const SHARDS_FOR = { 1: 2, 2: 4, 3: 6 };      // 重複掉落轉成碎片
  const CRATE_PRICE = 100;

  // 2026-11-14 第一批：每個部位一種主能力（帽子 dur、衣服 combo、武器 crit、鞋子 gold、飾品 peek）；
  // 稀有、傳說另有 1 條「副能力」，拿到時隨機抽（dur／combo／crit／gold，不抽自己的主能力），記在 game.gear.sub。
  const SLOTS = ['hat', 'cloth', 'weapon', 'shoe', 'acc'];
  const MAIN = {
    hat: ['dur', [1, 2, 3]], cloth: ['combo', [5, 8, 12]], weapon: ['crit', [10, 16, 24]],
    shoe: ['gold', [10, 16, 24]], acc: ['peek', [1, 1, 2]],
  };
  const SUB_STATS = ['dur', 'combo', 'crit', 'gold'];
  const SUB = { 2: { dur: 1, combo: 3, crit: 5, gold: 5 }, 3: { dur: 1, combo: 5, crit: 10, gold: 10 } }; // 品質 → 副能力 Lv1 數值
  const mainOf = (slot, rarity) => ({ [MAIN[slot][0]]: MAIN[slot][1][rarity - 1] });
  const mk = (slot, rarity) => ({ slot, rarity, stats: mainOf(slot, rarity) });

  // id → 部位、品質、主能力（stats 只寫主能力）；職業裝（cls：進化自動送、不掉落）改成主能力＋固定副能力
  const GEAR = {
    cap: mk('hat', 1), beanie: mk('hat', 1), headset: mk('hat', 1), flower: mk('hat', 2), goggles: mk('hat', 2), crown: mk('hat', 3),
    red: mk('cloth', 1), green: mk('cloth', 1), pink: mk('cloth', 1), yellow: mk('cloth', 1), vest: mk('cloth', 1),
    white: mk('cloth', 2), coder: mk('cloth', 2), starry: mk('cloth', 3),
    lolly: mk('weapon', 1), mouse: mk('weapon', 1), bread: mk('weapon', 2), wrench: mk('weapon', 2), keyboard: mk('weapon', 3), usb: mk('weapon', 3),
    canvas: mk('shoe', 1), slipper: mk('shoe', 1), air: mk('shoe', 2), rocket: mk('shoe', 3),
    clip: mk('acc', 1), usbkey: mk('acc', 1), dice: mk('acc', 2), watch: mk('acc', 3),
    // 職業裝（品質算傳說、不掉落）
    helmet: { slot: 'hat',    rarity: 3, cls: 'knight', stats: { dur: 3, combo: 5 } },
    armor:  { slot: 'cloth',  rarity: 3, cls: 'knight', stats: { combo: 12, heart: 1 } },
    shield: { slot: 'weapon', rarity: 3, cls: 'knight', stats: { crit: 24, dur: 1 } },
    wizard: { slot: 'hat',    rarity: 3, cls: 'mage',   stats: { dur: 3, crit: 10 } },
    robe:   { slot: 'cloth',  rarity: 3, cls: 'mage',   stats: { combo: 12, crit: 10 } },
    staff:  { slot: 'weapon', rarity: 3, cls: 'mage',   stats: { crit: 24, combo: 5 } },
    hood:   { slot: 'hat',    rarity: 3, cls: 'rogue',  stats: { dur: 3, gold: 10 } },
    cloak:  { slot: 'cloth',  rarity: 3, cls: 'rogue',  stats: { combo: 12, gold: 10 } },
    dagger: { slot: 'weapon', rarity: 3, cls: 'rogue',  stats: { crit: 24, gold: 10 } },
  };

  const state = g => (g.gear = Object.assign({ lv: {}, shards: 0, sub: {} }, g.gear, { lv: Object.assign({}, g.gear && g.gear.lv), sub: Object.assign({}, g.gear && g.gear.sub) }));
  // 讀取（不修改存檔）：沒記錄的等級視為 1
  const lv = (g, id) => Math.min(MAX_LV, Math.max(1, Math.floor((g.gear && g.gear.lv && g.gear.lv[id]) || 1)));
  const shards = g => (g.gear && g.gear.shards) || 0;
  const hasSub = id => !!GEAR[id] && !GEAR[id].cls && GEAR[id].rarity >= 2;
  const subOf = (g, id) => (hasSub(id) && g.gear && g.gear.sub && g.gear.sub[id]) || null;

  // 沒算副能力的主能力在某等級的數值（整數能力不成長）
  function statAt(id, stat, level) {
    const base = (GEAR[id] && GEAR[id].stats[stat]) || 0;
    if (!base || INT_STATS.includes(stat)) return base;
    return base * (1 + 0.5 * (level - 1));
  }
  // 某件裝備（含副能力）在某等級的所有能力
  function statsAtLevel(g, id, level) {
    const out = {};
    if (!GEAR[id]) return out;
    for (const s of Object.keys(GEAR[id].stats)) out[s] = statAt(id, s, level);
    const sub = subOf(g, id);
    if (sub) out[sub] = (out[sub] || 0) + SUB[GEAR[id].rarity][sub] * (1 + 0.5 * (level - 1));
    return out;
  }
  const statsOf = (g, id) => statsAtLevel(g, id, lv(g, id));
  // 目前穿著的件數加總
  function total(g) {
    const out = {};
    for (const s of STATS) out[s] = 0;
    for (const slot of SLOTS) {
      const id = g.look && g.look[slot];
      if (!id) continue;
      const st = statsOf(g, id);
      for (const s in st) out[s] += st[s];
    }
    return out;
  }

  const fmt = n => String(Math.round(n * 10) / 10);
  const statText = (stat, n) => STAT_TEXT[stat](fmt(n));
  // 在迷宮的數值：百分比類（爆擊、連擊、金幣）只算一半，秒數、格數、心照原值
  const MAZE_HALF = ['crit', 'combo', 'gold'];
  const mazeVal = (stat, n) => (MAZE_HALF.includes(stat) ? n * 0.5 : n);
  const mazeText = (stat, n) => statText(stat, mazeVal(stat, n));
  // 一件裝備的能力文字清單（目前等級）；maze 版是迷宮裡的數值（畫面顯示用這個）
  const textOf = (g, id) => Object.entries(statsOf(g, id)).map(([s, n]) => statText(s, n));
  const totalText = g => Object.entries(total(g)).filter(([, n]) => n).map(([s, n]) => statText(s, n));
  const mazeTextOf = (g, id) => Object.entries(statsOf(g, id)).map(([s, n]) => mazeText(s, n));
  const mazeTotalText = g => Object.entries(total(g)).filter(([, n]) => n).map(([s, n]) => mazeText(s, n));

  // 升級：花碎片。回傳 { ok, reason: 'max'|'owned'|'shards', need, level }
  function upgrade(g, id) {
    if (!GEAR[id] || !root.Avatar.owns(g, GEAR[id].slot, id)) return { ok: false, reason: 'owned' };
    const cur = lv(g, id);
    if (cur >= MAX_LV) return { ok: false, reason: 'max' };
    const need = UPGRADE_COST[cur];
    if (shards(g) < need) return { ok: false, reason: 'shards', need, short: need - shards(g) };
    const st = state(g);
    st.shards -= need;
    st.lv[id] = cur + 1;
    return { ok: true, level: cur + 1, need };
  }

  // 依品質機率表抽一個品質（table：[普通, 稀有, 傳說] 的累積門檻）
  const ROLL = { normal: [0.70, 0.97], elite: [0, 0.75], crate: [0.60, 0.95] };
  function rollRarity(kind, rng) {
    const t = ROLL[kind], r = rng();
    return r < t[0] ? 1 : r < t[1] ? 2 : 3;
  }
  // 該品質、非職業裝、非起始的裝備
  const pool = rarity => Object.keys(GEAR).filter(id => GEAR[id].rarity === rarity && !GEAR[id].cls);

  // 隨機抽副能力（不抽自己的主能力）
  function rollSub(id, rng) {
    rng = rng || Math.random;
    const main = Object.keys(GEAR[id].stats)[0];
    const c = SUB_STATS.filter(x => x !== main);
    return c[Math.floor(rng() * c.length)];
  }

  // 發一件：沒有就加進擁有（稀有、傳說同時抽副能力）；已經有：
  //   普通、或副能力相同 → 直接換碎片；稀有、傳說副能力不同 → 回傳 choice:true，交給玩家選
  //   「換成新副能力」或「拿碎片」（resolveDupe），這時還沒動存檔
  function give(g, id, rng) {
    const slot = GEAR[id].slot, rar = GEAR[id].rarity, n = SHARDS_FOR[rar];
    if (root.Avatar.owns(g, slot, id)) {
      if (hasSub(id)) {
        const ns = rollSub(id, rng), old = subOf(g, id);
        if (ns !== old) return { id, rarity: rar, dupe: true, choice: true, newSub: ns, oldSub: old, shards: n };
      }
      state(g).shards += n;
      return { id, rarity: rar, dupe: true, shards: n };
    }
    g.owned[slot] = (g.owned[slot] || []).concat(id);
    let sub = null;
    if (hasSub(id)) { sub = rollSub(id, rng); state(g).sub[id] = sub; }
    return { id, rarity: rar, dupe: false, shards: 0, sub };
  }
  // 重複撿到、副能力不同時玩家的選擇：'swap' 換成新副能力（不拿碎片）／'shards' 拿碎片（副能力不變）
  function resolveDupe(g, res, how) {
    if (!res || !res.choice || res.resolved) return { ok: false };
    res.resolved = true;
    if (how === 'swap') { state(g).sub[res.id] = res.newSub; res.sub = res.newSub; return { ok: true, how }; }
    state(g).shards += res.shards;
    return { ok: true, how: 'shards' };
  }
  // 穿上某件後，目前穿著的總能力怎麼變（迷宮數值）：[{ stat, from, to }]，只列有變的。subOverride：假設副能力換成這個
  function compare(g, slot, id, subOverride) {
    const copy = Object.assign({}, g, { look: Object.assign({}, g.look, { [slot]: id }), gear: Object.assign({}, g.gear, { sub: Object.assign({}, g.gear && g.gear.sub) }) });
    if (subOverride) copy.gear.sub[id] = subOverride;
    const a = total(g), b = total(copy), out = [];
    for (const s of STATS) {
      const from = mazeVal(s, a[s]), to = mazeVal(s, b[s]);
      if (Math.abs(to - from) > 1e-9) out.push({ stat: s, from, to });
    }
    return out;
  }

  // 打贏後掉落（11/13 煦恩覺得太好拿、太常重複，調低）。
  // kind：'normal' 一般怪 10%；'elite' 精英、幕王 40%；'boss' 主線魔王與迷宮最後的守門怪 100%。沒掉就回傳 null
  const DROP_CHANCE = { normal: 0.10, elite: 0.40, boss: 1 };
  function drop(g, kind, rng) {
    rng = rng || Math.random;
    if (rng() >= (DROP_CHANCE[kind] == null ? DROP_CHANCE.normal : DROP_CHANCE[kind])) return null;
    const rar = rollRarity(kind === 'normal' ? 'normal' : 'elite', rng);
    return give(g, pickNew(g, pool(rar), rng), rng);
  }
  // 優先給還沒有的；同品質全部收齊了才會抽到重複的（變碎片）
  function pickNew(g, list, rng) {
    const fresh = list.filter(id => !root.Avatar.owns(g, GEAR[id].slot, id));
    const from = fresh.length ? fresh : list;
    return from[Math.floor(rng() * from.length)];
  }

  // 補給箱：花金幣開一個
  function crate(g, rng) {
    rng = rng || Math.random;
    if (g.gold < CRATE_PRICE) return { ok: false, reason: 'gold', short: CRATE_PRICE - g.gold };
    g.gold -= CRATE_PRICE;
    return Object.assign({ ok: true }, give(g, pickNew(g, pool(rollRarity('crate', rng)), rng), rng));
  }

  // 補齊舊存檔欄位：新部位預設（鞋子 basic、飾品 none）；已擁有的稀有／傳說裝備第一次讀檔各抽一次副能力（旗標 gearSubRolled）
  function normalize(g, rng) {
    state(g);
    g.look = Object.assign({ shoe: 'basic', acc: 'none' }, g.look);
    g.owned = Object.assign({ hat: [], cloth: [], weapon: [], shoe: [], acc: [] }, g.owned);
    if (!g.gearSubRolled) {
      for (const slot of SLOTS) for (const id of g.owned[slot] || []) if (hasSub(id) && !g.gear.sub[id]) g.gear.sub[id] = rollSub(id, rng);
      g.gearSubRolled = true;
    }
  }

  root.Gear = { MAZE_HALF, SUB, SUB_STATS, MAIN, mazeVal, mazeText, GEAR, STATS, SLOTS, RARITY, MAX_LV, UPGRADE_COST, SHARDS_FOR, CRATE_PRICE, DROP_CHANCE, lv, shards, subOf, hasSub, statAt, statsAtLevel, statsOf, total, statText, textOf, totalText, mazeTextOf, mazeTotalText, upgrade, drop, crate, give, resolveDupe, compare, rollSub, pool, normalize };
})(typeof window !== 'undefined' ? window : globalThis);
