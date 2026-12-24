// 符文配技能（2026-12-23；字在語言檔 rune.*）。打倒菁英怪開寶箱拿，開關是下面的 RUNE_ON
// 一個技能裝一顆符文，不加傷害數字，改變技能的行為。共用兩種狀態：rime 結霜、ember 火種；不同符文碰在一起會連鎖。
(function (root) {
  'use strict';
  const RUNE_ON = true;   // 符文寶箱＋場上沒怪就提早出怪：12/24 煦恩同意正式上線；要整組收起來就改 false（試玩、錄影仍可用 ?debug&runechest）
  const on = () => RUNE_ON || !!(root.location && /[?&]debug\b/.test(root.location.search) && /[?&]runechest\b/.test(root.location.search));
  const CFG = {
    // 12/23 煦恩：符文改成機率發動。每格一次的光彈低、要填滿一列／一宮的高；連續沒出太多次就保證，剛裝上的第一次也保證
    // 12/24 煦恩：40%／70% 太高，照同類遊戲（每次命中 5～25%）調低；滿級光彈 35%、雷射爆炸 50%
    odds: { bolt: 0.2, laser: 0.35, blast: 0.35 }, sure: { bolt: 8, laser: 4, blast: 4 }, luckStep: 0.03,
    freeze: 1.6, bossFreeze: 0.6, rime: 12, shard: 0.6, shardR: 26,
    boom: 3, boomDmg: 1.5, boomR: 20,          // 火種滿 3 顆爆炸
    back: 0.4, turn: 26, backMax: 2,           // 迴力鏢：回程傷害、飛過頭多遠、回程最多打幾隻（穿透不限隻數時慢手能多撐 9 波，太強）
    wallX: 54, wallT: 5, fireT: 3.5, fireDmg: 0.16, gust: 26,
    reburst: 0.6, reburstR: 15, reburstMax: 4, suck: 0.4, suckR: 42,
    steam: 14, spreadR: 24, gap: 0.5,          // 連鎖：傷害、範圍、最短間隔
  };
  const COLOR = { ice: '#9fe0ff', fire: '#ff8a3d', wind: '#a8f0c0' };
  const T = root.T, RUNES = ['ice', 'fire', 'wind'], CHAINS = { steam: ['ice', 'fire'], blizzard: ['ice', 'wind'], swirl: ['fire', 'wind'] };
  const NAME = {}, FORM = {}, CHAIN = {};
  RUNES.forEach(r => { NAME[r] = T('rune.' + r); });
  ['bolt', 'laser', 'blast'].forEach(k => { FORM[k] = {}; RUNES.forEach(r => { FORM[k][r] = [T('rune.' + k + '.' + r + '.name'), T('rune.' + k + '.' + r + '.desc')]; }); });
  Object.keys(CHAINS).forEach(k => { CHAIN[k] = [T('rune.chain.' + k + '.name'), T('rune.chain.' + k + '.desc')]; });
  const chainOf = (p, q) => Object.keys(CHAINS).find(k => p !== q && CHAINS[k].includes(p) && CHAINS[k].includes(q)) || '';

  function create(set, a) {
    const S = a.S, R = {}, miss = {}; Object.keys(FORM).forEach(k => { if (FORM[k][set[k]]) R[k] = set[k]; });
    const st = S.rn = { set: R, walls: [], fires: [], booms: [], sucks: [], n: { steam: 0, blizzard: 0, swirl: 0 } }, last = {};
    const near = (m, r) => a.alive().filter(o => o !== m && Math.abs(o.x - m.x) <= r);
    const has = (id, r) => R[id] === r;
    const odds = id => Math.min(1, CFG.odds[id] + (a.luck || 0));
    // 這一招這次有沒有帶出符文（沒有就是原本的樣子）
    function roll(id) {
      if (!R[id]) return false;
      const hit = a.sure || !(id in miss) || miss[id] >= CFG.sure[id] || a.rng() < odds(id);
      miss[id] = hit ? 0 : miss[id] + 1; st.procs = (st.procs || 0) + (hit ? 1 : 0);
      if (hit) S.fx.push({ k: 'gem', t: 0, dur: 0.6, r: R[id] });
      return hit;
    }
    const say = (k, x, c) => { if (S.t - (last[k] === undefined ? -9 : last[k]) < CFG.gap) return false; last[k] = S.t; st.n[k]++; a.pop(CHAIN[k][0] + '！', x, 14, c); return true; };

    function chill(m, sec) { m.rime = CFG.rime; m.frostB = false; m.frozen = Math.max(m.frozen || 0, m.boss ? CFG.bossFreeze : sec); }
    function cold(m, sec) { if (m.ember) { steam(m); return; } if (m.hp <= 0) return; chill(m, sec); }
    function heat(m, dmg) { if (m.rime > 0) { steam(m); return; } if (m.hp <= 0) return; m.ember = (m.ember || 0) + 1; m.emberDmg = dmg; if (m.ember >= CFG.boom) burst(m); }
    function steam(m) {
      m.rime = 0; m.ember = 0; m.frozen = 0;
      if (!say('steam', m.x, '#ffffff')) return;
      a.snd('hitBomb'); S.fx.push({ k: 'steam', t: 0, dur: 0.7, x: m.x });
      a.alive().forEach(o => a.hit(o, CFG.steam, '#ffffff', 'steam'));
    }
    function burst(m) {
      const dmg = (m.emberDmg || 16) * CFG.boomDmg, x = m.x; m.ember = 0;
      a.snd('hitBomb'); S.shake = Math.max(S.shake, 0.25); S.fx.push({ k: 'blast', t: 0, dur: 0.4, x, r: CFG.boomR, c: COLOR.fire });
      a.alive().filter(o => Math.abs(o.x - x) <= CFG.boomR).forEach(o => { if (o !== m && o.rime > 0) steam(o); a.hit(o, dmg, COLOR.fire, 'bolt'); a.shove(o, 5); });
    }
    // 被風掃到：身上有霜或火種，就吹給旁邊的怪物
    function blow(m) {
      if (m.rime > 0) { const n = near(m, CFG.spreadR).filter(o => !(o.rime > 0)); if (n.length && say('blizzard', m.x, COLOR.ice)) { a.snd('freeze'); n.forEach(o => cold(o, 1)); } }
      else if (m.ember) { const n = near(m, CFG.spreadR); if (n.length && say('swirl', m.x, COLOR.fire)) { a.snd('whoosh'); n.forEach(o => heat(o, m.emberDmg)); } }
    }

    // 光彈打中之後（wasRimed：打中前身上有沒有霜；on：這一發符文有沒有發動）
    // 冰光彈自己結的霜（m.frostB），下一發沒發動也會打碎，跟卡片說的一樣；冰爆、冰牆的霜和火種不接手，不然定身會提早解除、爆炸也沒變少
    function bolt(m, dmg, wasRimed, on) {
      const r = R.bolt; if (!r || (!on && !(r === 'ice' && wasRimed && m.frostB))) return;
      const next = () => a.alive().filter(o => o !== m).sort((p, q) => Math.abs(p.x - m.x) - Math.abs(q.x - m.x))[0];
      if (r === 'ice') {
        if (wasRimed) {
          m.rime = 0; if (on) m.frozen = 0; a.snd('hitCrit'); S.fx.push({ k: 'shatter', t: 0, dur: 0.45, x: m.x, y: a.mY(m) });
          near(m, CFG.shardR).forEach(o => a.hit(o, dmg * CFG.shard, COLOR.ice, 'bolt'));
        }
        if (m.hp <= 0 && m.ember) steam(m);
        if (!on) return;   // 接手的那一發只打碎，不再結新的霜
        const t = m.hp > 0 && !wasRimed ? m : m.hp <= 0 ? next() : null;   // 打倒了就把霜傳給最近的一隻，不然小怪一發就倒、永遠看不到碎冰
        if (t) { cold(t, CFG.freeze); t.frostB = t.rime > 0; a.snd('freeze'); }
      } else if (r === 'fire') {
        if (m.hp > 0 || m.rime > 0) heat(m, dmg);
        else { const t = next(), n = (m.ember || 0) + 1; m.ember = 0; if (t) { S.fx.push({ k: 'hop', t: 0, dur: 0.25, x: m.x, x2: t.x, y: a.mY(m), y2: a.mY(t) }); for (let i = 0; i < n && t.hp > 0; i++) heat(t, dmg); } }
      } else { st.booms.push({ x: m.x, y: a.mY(m), dir: 1, to: Math.min(a.EDGE, m.x + CFG.turn), dmg: dmg * CFG.back, hit: new Set() }); blow(m); a.snd('whoosh'); }
    }
    // 寶箱：裝上（或換掉）一顆符文
    const put = (id, r) => { R[id] = r; delete miss[id]; };
    // 裝上去會跟身上哪些符文連鎖（卡片提示用）
    const chainsWith = (id, r) => [...new Set(Object.keys(R).filter(k => k !== id).map(k => chainOf(R[k], r)).filter(Boolean))];
    // 三選一：每張卡盡量是不同的技能，而且至少有兩種屬性；ok(技能)＝這個技能能不能裝
    function offer(rng, ok) {
      const any = arr => arr[Math.floor(rng() * arr.length)];
      const pool = []; Object.keys(FORM).filter(ok).forEach(k => RUNES.forEach(r => { if (R[k] !== r) pool.push({ id: k, r }); }));
      const out = [];
      while (out.length < 3 && pool.length) {
        let c = pool.filter(o => !out.some(x => x.id === o.id)); if (!c.length) c = pool.slice();
        if (out.length === 2 && out[0].r === out[1].r) { const d = c.filter(o => o.r !== out[0].r); if (d.length) c = d; }
        const o = any(c); pool.splice(pool.indexOf(o), 1); out.push(o);
      }
      const order = Object.keys(FORM);
      return out.sort((p, q) => order.indexOf(p.id) - order.indexOf(q.id)).map(o => Object.assign(o, { old: R[o.id] || '', chains: chainsWith(o.id, o.r) }));
    }
    function laser(dmg) {
      const r = R.laser; if (!r) return;
      if (r === 'ice') { st.walls = [{ x: CFG.wallX, t: 0, dur: CFG.wallT }]; a.snd('freeze'); a.alive().filter(m => m.x < CFG.wallX && !m.boss && m.x > CFG.wallX - 16).forEach(m => { m.x = CFG.wallX; }); }
      else if (r === 'fire') st.fires = [{ x1: 38, x2: 112, t: 0, dur: CFG.fireT, tick: 0, dmg: dmg * CFG.fireDmg, seed: dmg * 0.5, seen: new Set() }];
      else { a.snd('whoosh'); S.fx.push({ k: 'gale', t: 0, dur: 0.6 }); a.alive().forEach(m => { blow(m); a.shove(m, CFG.gust); }); }
    }
    function blast(got, dmg, chain) {
      const r = R.blast; if (!r) return;
      if (r === 'ice') got.forEach(m => cold(m, 2.6));
      else if (r === 'wind') got.forEach(blow);
      else {
        got.forEach(m => heat(m, dmg * 0.6));   // 被炸倒的如果身上有霜，一樣會變蒸氣
        const dead = got.filter(m => m.hp <= 0 && !m.reb), n = chain || 0;
        if (n < CFG.reburstMax) dead.slice(0, 3).forEach((m, i) => { m.reb = true; a.later(0.16 + i * 0.07, () => {
          a.snd('hitBomb'); S.fx.push({ k: 'blast', t: 0, dur: 0.35, x: m.x, r: CFG.reburstR, c: COLOR.fire });
          const g = a.alive().filter(o => Math.abs(o.x - m.x) <= CFG.reburstR); g.forEach(o => a.hit(o, dmg * CFG.reburst, COLOR.fire, 'blast')); blast(g, dmg, n + 1);
        }); });
      }
    }
    function suck(x, then) { st.sucks.push({ x, t: 0 }); a.snd('cast'); S.holes.push({ x, t: 0, dur: CFG.suck, lv: 1, tick: 9 }); a.later(CFG.suck, then); }

    function step(dt) {
      S.mons.forEach(m => { if (m.rime > 0) m.rime -= dt; });
      st.sucks.forEach(s => { s.t += dt; a.alive().forEach(m => { if (Math.abs(m.x - s.x) < CFG.suckR) m.x += (s.x - m.x) * Math.min(1, dt * (m.boss ? 2 : 8)); }); });
      st.sucks = st.sucks.filter(s => s.t < CFG.suck);
      st.walls.forEach(w => { w.t += dt; S.mons.forEach(m => {
        if (m.hp <= 0 || m.x >= w.x || m.x < w.x - 5) return;
        if (m.boss) { w.t = w.dur; S.fx.push({ k: 'shatter', t: 0, dur: 0.45, x: w.x, y: 34 }); a.snd('hitCrit'); return; }
        m.x = w.x; if (!(m.rime > 0)) { if (m.ember) steam(m); else { m.rime = CFG.rime; m.frostB = false; } }
      }); });
      st.walls = st.walls.filter(w => w.t < w.dur);
      st.fires.forEach(f => { f.t += dt; f.tick -= dt; if (f.tick > 0) return; f.tick = 0.5; a.alive().filter(m => !m.fly && m.x >= f.x1 && m.x <= f.x2).forEach(m => { if (m.rime > 0) steam(m); else if (!f.seen.has(m)) { f.seen.add(m); heat(m, f.seed); }   /* 踩到火線會沾一顆火種，風才吹得起來 */ a.hit(m, f.dmg, COLOR.fire, 'laser'); }); });
      st.fires = st.fires.filter(f => f.t < f.dur);
      st.booms.forEach(b => {
        const px = b.x; b.x += b.dir * 95 * dt;
        if (b.dir < 0) a.alive().forEach(m => { if (b.hit.size >= CFG.backMax || b.hit.has(m) || m.x < Math.min(px, b.x) - 3 || m.x > Math.max(px, b.x) + 3) return; b.hit.add(m); a.hit(m, b.dmg, COLOR.wind, 'bolt'); a.impact(m, COLOR.wind, 0.6); blow(m); });
        if (b.dir > 0 && b.x >= b.to) b.dir = -1;
      });
      st.booms = st.booms.filter(b => b.dir > 0 || b.x > 26);
    }
    return { has, put, roll, odds, offer, bolt, laser, blast, suck, step, color: id => COLOR[R[id]], name: id => R[id] && FORM[id][R[id]][0], desc: id => R[id] && FORM[id][R[id]][1] };
  }

  // 舞台上的符文效果（畫在怪物之後、技能特效之前）
  function paint(g, S, W, GROUND, calm) {
    const st = S.rn, t = calm ? 0 : S.t, px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    st.fires.forEach(f => { const k = Math.min(1, (f.dur - f.t) * 2); for (let x = f.x1; x < f.x2; x += 4) { const h = Math.round((2 + ((Math.sin(x * 1.7 + t * 11) + 1) * 2.5)) * k); px('#c83a1a', x, GROUND - h, 3, h); px('#ff8a3d', x, GROUND - h + 1, 2, h); if (h > 3) px('#ffe08a', x + 1, GROUND - 2, 1, 2); } });
    st.walls.forEach(w => { const k = Math.min(1, w.t * 6), low = w.dur - w.t < 1 && Math.floor(t * 8) % 2; for (let i = 0; i < 3; i++) { const h = Math.round((20 + (i === 1 ? 7 : 0)) * k), x = w.x - 8 + i * 4; px('#2a5a8a', x - 1, GROUND - h - 1, 6, h + 1); px(low ? '#e8f8ff' : '#8fd0f4', x, GROUND - h, 4, h); px('#e8f8ff', x, GROUND - h, 1, h); px('#ffffff', x + 1, GROUND - h, 2, 2); } });
    S.mons.forEach(m => {
      if (m.hp <= 0 || m.et > 0) return;
      const s = m.scale || 1, top = m.fly ? GROUND - 20 : GROUND - 10 * s - 1, hw = 5 * s;
      if (m.rime > 0) { px('#e8f8ff', m.x - hw, top, hw * 2, 2); px('#9fe0ff', m.x - hw, top + 2, 2, 3); px('#9fe0ff', m.x, top + 2, 1, 2); px('#9fe0ff', m.x + hw - 2, top + 2, 2, 4); }
      for (let i = 0; i < (m.ember || 0); i++) { const x = m.x - 4 + i * 5, y = top - 10 - (Math.floor(t * 6 + i) % 2); px('#000', x - 1, y - 1, 5, 5); px('#ff6a2a', x, y, 3, 3); px('#ffe08a', x + 1, y + 1, 1, 2); }
    });
    st.booms.forEach(b => { const r = Math.floor(t * 16) % 4, d = [[[0, 0, 7, 2], [0, 0, 2, 7]], [[0, 0, 7, 2], [5, 0, 2, 7]], [[0, 5, 7, 2], [5, 0, 2, 7]], [[0, 5, 7, 2], [0, 0, 2, 7]]][r]; d.forEach(q => { px('#123', b.x - 4 + q[0], b.y - 4 + q[1], q[2] + 1, q[3] + 1); }); d.forEach(q => px('#a8f0c0', b.x - 4 + q[0], b.y - 4 + q[1], q[2], q[3])); px('#e8fff0', b.x - b.dir * 8, b.y, 4, 1); });
    S.fx.forEach(f => {
      const p = f.t / f.dur;
      if (f.k === 'shatter') for (let i = 0; i < 10; i++) { const an = i * 0.63, d = 4 + p * 20; g.globalAlpha = 1 - p; px(i % 2 ? '#e8f8ff' : '#7fc8f0', f.x + Math.cos(an) * d, f.y + Math.sin(an) * d * 0.7, 3, 3 - i % 2); }
      else if (f.k === 'steam') for (let i = 0; i < 16; i++) { g.globalAlpha = 0.75 * (1 - p); const s = 4 + i % 4; px(i % 3 ? '#f4f8ff' : '#ffd8c0', f.x - 4 + (i - 8) * 7 * p, GROUND - 8 - p * 22 - (i * 5) % 14, s, s); }
      else if (f.k === 'gale') for (let i = 0; i < 12; i++) { g.globalAlpha = 0.9 * (1 - p); px(i % 3 ? '#a8f0c0' : '#ffffff', 28 + p * 110 - (i * 13) % 40, 8 + i * 3, 16, 1); }
      else if (f.k === 'gem') { g.globalAlpha = Math.min(1, (1 - p) * 2); drawIcon(g, f.r, 22, Math.round(17 - (calm ? 0 : p * 6)), 1); }
      else if (f.k === 'hop') { const x = f.x + (f.x2 - f.x) * p, y = f.y + (f.y2 - f.y) * p - Math.sin(p * 3.14) * 10; px('#ff6a2a', x - 1, y - 1, 4, 4); px('#ffe08a', x, y, 2, 2); }
      g.globalAlpha = 1;
    });
  }
  // 網址 runes=bolt:ice,laser:fire → 物件
  const parse = s => Object.fromEntries(String(s || '').split(',').map(x => x.split(':')).filter(x => x.length === 2));
  // 符文小圖（11×11 菱形寶石，中間刻屬性）：drawIcon 畫在舞台上，icon 給卡片當圖片
  const GEM = ['....KKK....', '...KLLCK...', '..KLCCCCK..', '.KLCCCCCCK.', 'KLCCCCCCCDK', 'KCCCCCCCCDK', 'KCCCCCCCDDK', '.KCCCCCDDK.', '..KCCCDDK..', '...KDDDK...', '....KKK....'];
  const MARK = { ice: [[5, 2], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7], [5, 8], [2, 5], [3, 5], [4, 5], [6, 5], [7, 5], [8, 5], [3, 3], [7, 3], [3, 7], [7, 7]], fire: [[5, 2], [5, 3], [4, 4], [5, 4], [6, 4], [3, 5], [4, 5], [6, 5], [7, 5], [3, 6], [4, 6], [6, 6], [7, 6], [4, 7], [5, 7], [6, 7]], wind: [[3, 3], [4, 3], [5, 3], [6, 3], [7, 4], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [4, 7], [5, 7], [6, 7], [7, 6]] };
  const SHADE = { ice: ['#e8faff', '#3f86b8'], fire: ['#ffd0a0', '#a83a18'], wind: ['#e8fff0', '#3f9a68'] };
  function drawIcon(g, r, x, y, s) {
    s = s || 1; const c = { K: '#000', L: SHADE[r][0], C: COLOR[r], D: SHADE[r][1] };
    GEM.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') { g.fillStyle = c[row[i]]; g.fillRect(x + i * s, y + j * s, s, s); } });
    g.fillStyle = '#1b1520'; MARK[r].forEach(q => g.fillRect(x + q[0] * s, y + q[1] * s, s, s));
  }
  const pics = {};
  function icon(r) { if (!pics[r]) { const c = root.document.createElement('canvas'); c.width = c.height = 11; drawIcon(c.getContext('2d'), r, 0, 0, 1); pics[r] = c.toDataURL(); } return pics[r]; }
  root.Rune = { on, create, paint, parse, drawIcon, icon, chainOf, CFG, COLOR, NAME, FORM, CHAIN, RUNES };
})(typeof window !== 'undefined' ? window : globalThis);
