// 小精靈「彈彈」：開場、數獨小教室、介面導覽、招式解說卡、連錯提示、波次教學、主畫面戳一戳。
// 上半部不碰畫面（台詞、提示邏輯、存檔預設），方便測試；下半部是畫面（沒有 document 時不會執行）。
// 台詞全部放在 LINES、招式說明放在 MOVES，之後要改字只改這兩個物件。
(function (root) {
  'use strict';

  // ---------- 台詞（2026-11-15 煦恩核准，照抄） ----------
  const LINES = {
    // 開場 A3、A4-1（2026-12-01 步驟 3，照 劇本總稿-2026-12-01.md，測試會比對）：opening 在主畫面用對話框講（openscene.js）
    opening: [
      T('spirit.open.1'),
      T('spirit.open.2'),
      T('spirit.open.3'),
    ],
    openPre: T('spirit.openPre'),   // 12/4 煦恩：開場故事接到裂縫前，主角先講這句
    ask: T('spirit.ask'),
    askBtns: [T('spirit.askBtn.skip'), T('spirit.askBtn.learn')],
    skip: T('spirit.lesson.skip'),
    rule: T('spirit.lesson.rule'),
    challenge: T('spirit.lesson.challenge'),
    lessonWrong: (unit, v) => T('spirit.lesson.wrong', { unit: T('spirit.lesson.unit.' + unit), v }),
    lessonRight: T('spirit.lesson.right'),
    tour: {
      hp: '血條：這條是怪物的血！你每填對一格，它就掉一截，超划算！',
      timer: '倒數：右上角是怪物的攻擊倒數，歸零它就會打你！好消息是，填對一格，倒數會往回退。',
      hearts: '心：這是你的心，被打或填錯會少一顆，全沒了就要回小鎮重新出發。別怕，碎片會幫你帶回去！',
      ult: '大招：連續填對會充能！集滿就能放大招，限量供應，用完再集！',
    },
    cardTag: '遊戲暫停中',
    cardDid: '它做了什麼',
    cardFix: '怎麼破解',
    cardBtn: '收到，繼續打',
    cardNote: '這則警告只會出現一次！想再看，圖鑑裡都有。',
    cardTitle: (foe, move) => `警告！${foe}放出『${move}』！`,
    hintHelpIntro: '偵測到你好像需要幫忙！需要嗎？要嗎要嗎？……好啦我直接說。',
    hintHelp: (r, c) => `這一排${r.length ? '有 ' + r.join('、') : '還是空的'}，這一直排${c.length ? '有 ' + c.join('、') : '還是空的'}，把出現過的劃掉，剩下哪個？`,
    hintConflict: (unit, v) => `這一${UNIT_NAME[unit]}已經有 ${v} 囉！`,
    hintNone: v => T('spirit.lesson.none', { v }),
    hintDone: '恭喜！答案是你自己找到的，我只負責在旁邊吵。',
    mazeIntro: [
      '歡迎光臨亂碼迷宮！入場免費，出場看實力！',
      '每一關都要打喔！怕的話走普通，想快點變強就挑精英。打完第 4 關可以喘口氣（營火、商店或問號），然後就是幕王！',
      '路上撿到的外掛會讓你變強，只在這一趟有效。打倒幕王還能拿到「終極規則」，盾反、過載、偵察三選一，超帥的！',
      '就算輸了也沒關係，碎片會帶回小鎮修店！',
    ],
    // 2026-11-19 波次教學：彈彈帶你打第一波（hl 由 waveui.js 補上選取器）
    waveTut: {
      monster: T('spirit.tut.monster'),
      bite: T('spirit.tut.bite'),
      level: T('spirit.tut.level'),
      boss: T('spirit.tut.boss'),   // 12/2：頭目改叫菁英怪，教學那隻是巨大史萊姆（不叫幫手）
      chest: T('spirit.tut.chest'),
      ult: T('spirit.tut.ult'),
    },
    tutEnd: T('spirit.tut.end'),
    // 第 30 波亂碼之王劇情殺（12/2 煦恩核准；彈彈不說破牠怕安靜，留給 E1）
    kingCine: [
      { who: 'king', text: T('spirit.kingCine.1') },
      { who: 'dandan', text: T('spirit.kingCine.2') },
      { who: 'king', text: T('spirit.kingCine.3') },
      { who: 'dandan', text: T('spirit.kingCine.4') },
      { who: 'hero', text: '……' },
      { who: 'dandan', text: T('spirit.kingCine.6') },
    ],
    // 教學打完回小鎮（12/1 煦恩核准，劇本 A5，測試會比對）
    guide: [
      T('spirit.guide.1'),
      T('spirit.guide.2'),
      T('spirit.guide.3'),
      T('spirit.guide.4'),
      T('spirit.guide.5'),
      T('spirit.guide.6'),
      T('spirit.guide.7'),
    ],
    // 2026-11-25 劇情台詞（煦恩核准，照抄；來源 劇情台詞草稿-2026-11-25.md）。who：dandan 彈彈、bao 火花、lei 電電、dun 石頭、king 亂碼之王、sleepy 瞌睡王、narr 旁白（居民用怪物 id，例 m1）
    // 夥伴加入（key＝店號：0 麵包店火花、1 鐘錶店電電、2 工具店石頭）：照劇本 D2
    partnerJoin: {
      0: [
        { who: 'bao', text: T('spirit.join.bao.1') },
        { who: 'dandan', text: T('spirit.join.bao.2') },
        { who: 'bao', text: T('spirit.join.bao.3') },
        { who: 'dandan', text: T('spirit.join.bao.4') },
        { who: 'bao', text: T('echo.bao') },
        { who: 'xiu', text: T('echo.bao2') },
        { who: 'dandan', text: T('echo.bao3') },
      ],
      1: [
        { who: 'lei', text: T('spirit.join.lei.1') },
        { who: 'dandan', text: T('spirit.join.lei.2') },
        { who: 'lei', text: T('spirit.join.lei.3') },
        { who: 'dandan', text: T('spirit.join.lei.4') },
        { who: 'lei', text: T('echo.lei') },
        { who: 'xiu', text: T('echo.lei2') },
        { who: 'narr', text: T('echo.lei3') },
      ],
      2: [
        { who: 'dun', text: T('spirit.join.dun.1') },
        { who: 'dandan', text: T('spirit.join.dun.2') },
        { who: 'dun', text: T('spirit.join.dun.3') },
        { who: 'dun', text: T('spirit.join.dun.4') },
        { who: 'dandan', text: T('spirit.join.dun.5') },
        { who: 'dun', text: T('echo.dun') },
        { who: 'xiu', text: T('echo.dun2') },
        { who: 'narr', text: T('echo.old') },
      ],
    },
    // 店修好、有資格解鎖新角色（12/1 煦恩核准，劇本 D2）：第一次兩句，之後一句
    peek: { first: shop => [T('spirit.peek.first.1', { shop })], again: shop => [T('spirit.peek.again', { shop })] },
    // 12/21 煦恩選 A＋B：第一次探頭，菲克斯脫口叫出夥伴的名字（他是傳說中的修復師，自己不記得）
    peekName: name => [{ who: 'xiu', text: T('spirit.peekName.1', { name }) }, { who: 'dandan', text: T('spirit.peekName.2') }, { who: 'xiu', text: T('spirit.peekName.3') }],
    charLock: T('spirit.charLock'),
    partnerName: { 0: T('char.bao.name'), 1: T('char.lei.name'), 2: T('char.dun.name') },
    // 店還沒全修好時打倒亂碼之王（12/1 煦恩）：從裂縫跑出來、發現好暗、逃回去，只演一次
    kingDark: [
      { who: 'king', text: T('spirit.kingDark.1') },
      { who: 'dandan', text: T('spirit.kingDark.2') },
      { who: 'dandan', text: T('spirit.kingDark.3') },
    ],
    // E1 三間店修好後打倒亂碼之王（2026-12-01 照 劇本總稿-2026-12-01.md）：回主畫面演（kingscene.js），六句對應六段變化。E2 小鎮天亮在 e2
    e1: [
      { who: 'king', text: T('spirit.e1.1') },
      { who: 'dandan', text: T('spirit.e1.2') },
      { who: 'king', text: T('spirit.e1.3') },
      { who: 'dandan', text: T('spirit.e1.4') },
      { who: 'dandan', text: T('spirit.e1.5') },
      { who: 'sleepy', text: T('spirit.e1.6') },
    ],
    // E2 小鎮天亮（步驟 5）：E1 看過、三間店任務都完成，回主畫面演（dawnscene.js）
    e2: [
      { who: 'narr', text: T('spirit.e2.1') },
      { who: 'dandan', text: T('spirit.e2.2') },
      { who: 'dandan', text: T('spirit.e2.3') },
    ],
    // 人類的話（2026-12-01，照 劇本總稿-2026-12-01.md D4）：點了講一句，輪著講。worry 發愁／happy 高興／dawn 天亮後（Town.humanState）
    humans: {
      baker: { name: T('npc.baker.name'), worry: [T('npc.baker.worry.1')], happy: [T('npc.baker.happy.1'), T('npc.baker.happy.2')] },
      clock: { name: T('npc.clock.name'), worry: [T('npc.clock.worry.1')], happy: [T('npc.clock.happy.1')] },
      tool: { name: T('npc.tool.name'), worry: [T('npc.tool.worry.1')], happy: [T('npc.tool.happy.1')] },
      mayor: { name: T('npc.mayor.name'), worry: [T('npc.mayor.worry.1'), T('npc.mayor.worry.2')], happy: [T('npc.mayor.happy.1'), T('npc.mayor.happy.2')], dawn: [T('npc.mayor.dawn.1'), T('npc.mayor.dawn.2')] },
      kid: { name: T('npc.kid.name'), worry: [T('npc.kid.worry.1')], happy: [T('npc.kid.happy.1')] },
      passer: { name: T('npc.passer.name'), any: [T('npc.passer.any.1')], happy: [T('npc.passer.happy.1'), T('npc.passer.happy.2')] },
    },
    // D4：壞店的旁白（點店的紙卡上）、貓、跟班
    shopNarr: { 0: T('shop.narr.bakery'), 1: T('shop.narr.clock'), 2: T('shop.narr.tools') },
    cat: [{ who: 'cat', text: T('npc.cat.say') }, { who: 'narr', text: T('npc.cat.narr') }],
    follower: T('npc.follower.say'),
    pokes: [
      T('spirit.poke.1'),
      T('spirit.poke.2'),
      T('spirit.poke.3'),
      T('spirit.poke.4'),
    ],
    egg: T('spirit.egg'),
    bounce: T('spirit.bounce'),
  };
  const UNIT_NAME = { row: '橫排', col: '直排', box: '小方塊' };

  // 招式說明：鍵是招式名（monsters.js／maze.js 的 moveName）。直球沒有招式，不解說；找不到的名字不跳卡片
  const MOVES = {
    '黏液': { did: '吐黏液蓋住你的數字，害你看不到原本是幾，超沒禮貌！', fix: '填對任何一格，就會擦掉一塊黏液。' },
    '雜訊': { did: '偷偷在空格放假數字，看起來跟你填的很像，好壞！', fix: '選那一格重新填對，就能揭穿它。' },
    '急躁': { did: '動作特別快，攻擊倒數比較短！', fix: '先挑最有把握的格子填，倒數會往回退。' },
    '垃圾信': { did: '塞假數字到空格裡，跟雜訊一樣討厭！', fix: '選那一格重新填對，就能清掉它。' },
    '彈窗': { did: '一次蓋住兩格數字……先說清楚，那不是我親戚！', fix: '填對任何一格，就會擦掉一塊。' },
    '低電量': { did: '動作特別快，攻擊倒數比較短！', fix: '先挑最有把握的格子填，倒數會往回退。' },
    '硬殼': { did: '殼比較硬，要多打幾下才會倒！', fix: '用列招、行招一次打一整排，比較快。' },
    '召喚': { did: '一直叫小弟出來，場上越來越擠！', fix: '先清小弟再打他，或用雷射、爆炸一次打一群。' },
    '三段變身': { did: '血每少三分之一就換一招，很難纏！', fix: '每換一段我都會提醒你新招怎麼破。' },
  };
  // 沒有事件、開打時就要解說的招式（只是攻擊倒數比較短）
  const START_MOVES = ['急躁', '低電量'];

  // 數獨小教室：固定一題 4×4，黃框是第 1 排第 4 格（答案 4）
  const LESSON = {
    n: 4, br: 2, bc: 2,
    solution: [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1],
    puzzle: [1, 2, 3, 0, 3, 0, 1, 2, 0, 1, 4, 3, 4, 3, 0, 1],
    target: 3,
  };

  // ---------- 存檔 ----------
  // seenMoves 看過的招式；pokes 戳了幾次；mazeIntro 迷宮開場看過沒；sudokuLesson null／'skip'／'done'
  // 另外三個是這批加的：opened 開場四句看過沒、tourDone 介面導覽看過沒、ultTour 大招導覽看過沒、seenDay 最後一次戳彈彈的日期（紅點用）
  function defaults() {
    return { seenMoves: [], pokes: 0, mazeIntro: false, riftIntro: false, sudokuLesson: null, opened: false, tourDone: false, ultTour: false, seenDay: '' };
  }
  function normalize(game) {
    const d = defaults(), s = (game.spirit && typeof game.spirit === 'object') ? game.spirit : {};
    for (const k in d) if (!(k in s) || typeof s[k] !== typeof d[k] && !(k === 'sudokuLesson')) s[k] = d[k];
    if (!Array.isArray(s.seenMoves)) s.seenMoves = [];
    game.spirit = s;
    return s;
  }

  // 招式解說：同一招只解說一次；找不到說明就回 null（維持原本的跳字）
  function takeMove(sp, name) {
    if (!MOVES[name] || sp.seenMoves.includes(name)) return null;
    sp.seenMoves.push(name);
    return MOVES[name];
  }

  // ---------- 連錯提示（純函式，不碰畫面） ----------
  // 填的數字在同一橫排、直排、小方塊裡已經有了嗎？回傳第一個衝突 { type, cell }，沒有回 null（先看橫排，再直排、小方塊）
  function conflictOf(grid, n, br, bc, idx, v) {
    for (const u of root.Sudoku.unitsOf(idx, n, br, bc)) {
      for (const j of u.cells) if (j !== idx && grid[j] === v) return { type: u.type, cell: j };
    }
    return null;
  }

  // battle.hints 關著（迷宮、每日挑戰）一律回 null。streak＝同一場連續填錯的次數（battle.wrongStreak）
  // 第 1、2 次：指出衝突（kind 'conflict'，cell 是衝突那格）或「這格不是 N」（kind 'none'）；
  // 第 3 次起：kind 'help'，只給方向（那一橫排、直排已有哪些數字），cells 是橫排、直排、小方塊裡已有數字的格子（標藍）
  function hintFor(b, idx, v) {
    if (!b || !b.hints) return null;
    const streak = b.wrongStreak || 0;
    if (streak <= 0) return null;
    const units = root.Sudoku.unitsOf(idx, b.n, b.br, b.bc);
    if (streak >= 3) {
      const vals = u => Array.from(new Set(u.cells.filter(j => j !== idx && b.grid[j]).map(j => b.grid[j]))).sort((x, y) => x - y);
      const cells = Array.from(new Set(units.flatMap(u => u.cells.filter(j => j !== idx && b.grid[j]))));
      const row = vals(units[0]), col = vals(units[1]), box = vals(units[2]);
      return { kind: 'help', streak, row, col, box, cells, intro: LINES.hintHelpIntro, text: LINES.hintHelp(row, col) };
    }
    const c = conflictOf(b.grid, b.n, b.br, b.bc, idx, v);
    if (c) return { kind: 'conflict', streak, unit: c.type, cell: c.cell, text: LINES.hintConflict(c.type, v) };
    return { kind: 'none', streak, text: LINES.hintNone(v) };
  }

  const Spirit = { LINES, MOVES, START_MOVES, LESSON, UNIT_NAME, defaults, normalize, takeMove, conflictOf, hintFor, rng: Math.random };
  root.Spirit = Spirit;
  if (typeof document === 'undefined') return;

  // ===================== 畫面 =====================
  const $ = s => document.querySelector(s);
  const MAP = [
    'BBBBBBBBBB',
    'BRBYBGBBXB',
    'WWWWWWWWWW',
    'WWKWWWWKWW',
    'WWWWWWWWWW',
    'WWWKKKKWWW',
    'WWWWWWWWWW',
    'WWWWWWWWWW',
    '.P......P.',
    '.P......P.',
  ];
  const PAL = { B: '#5a8fb8', R: '#ff5a5a', Y: '#ffd84d', G: '#57e389', X: '#ffffff', W: '#f1f1f6', K: '#1b1d2a', P: '#5a8fb8' };
  function drawAva(cv, scale) {
    scale = scale || 4;
    cv.width = cv.height = 10 * scale;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    root.PixelKit.drawMap(ctx, MAP, PAL, 0, 0, { scale });
  }
  // 對話框斷行：只在標點後面換行，不會一個字掉到下一行
  // 12/4 煦恩：一句話講完（。！？）就換行，比較不擠
  const phraseEn = t => String(t).split(/(?<=[.!?]['")\]]?)(?<!\.\.\.['")\]]?)\s+(?=['"(]?[A-Z#])/).map(m => `<span>${esc(m)}</span>`).join('<br>');   // 英文：一句一行（刪節號後面不斷）
  const phrase = t => { if (I18N.lang === 'en') return phraseEn(t); const a = esc(t).match(/[^，。！？；：、…—]*[，。！？；：、…—]*[』」）]*/g).filter(Boolean); return a.map((m, k) => `<span>${m}</span>` + (k < a.length - 1 && /[。！？][』」）]*$/.test(m) ? '<br>' : '')).join(''); };
  Spirit.phrase = phrase;
  // 對話一個字一個字跑出來（12/4 煦恩：像在對話，但不要太慢；點一下全部顯示）。
  // 先把整句排好、還沒輪到的字藏起來（visibility），所以打字時字不會跳來跳去。
  let typing = null;
  function typeIn(el) {
    skipType();
    if (!el) return;
    const ch = [], walk = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); [...c.nodeValue].forEach(x => { const i = document.createElement('i'); i.className = 'ty'; i.textContent = x; f.appendChild(i); ch.push(i); }); c.replaceWith(f); } else walk(c); }); };
    walk(el);
    if (!ch.length) return;
    let k = 0;
    const step = () => {
      if (!typing) return;
      const c = ch[k++]; c.classList.remove('ty');
      if (k >= ch.length) { typing = null; return; }
      typing.t = setTimeout(step, /[，、；：,;:]/.test(c.textContent) ? 140 : /[。！？….!?]/.test(c.textContent) ? 220 : /[\x20-\x7e]/.test(c.textContent) ? 20 : 32);   // 英文字母比較多，跑快一點
    };
    typing = { ch, t: setTimeout(step, 30) };
  }
  // 還在打字就一次全部顯示，回傳 true（這次點擊只用來顯示全文，不跳下一句）
  function skipType() { if (!typing) return false; clearTimeout(typing.t); typing.ch.forEach(c => c.classList.remove('ty')); typing = null; return true; }
  Spirit.typeIn = typeIn; Spirit.skipType = skipType; Spirit.typing = () => !!typing;
  Spirit.drawAva = drawAva;
  Spirit.drawTiny = (g, x, y) => MAP.forEach((r, yy) => { for (let c = 0; c < r.length; c++) if (PAL[r[c]]) { g.fillStyle = PAL[r[c]]; g.fillRect(x + c, y + yy, 1, 1); } });   // 主畫面小鎮裡的彈彈（1 倍）
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));


  // ---------- 誰在講話（2026-11-25）：item.who 沒帶＝彈彈 ----------
  // 夥伴用 HeroArt（靜止）、人類（baker…）用主畫面同一個造型的上半身、亂碼之王用壞掉的原色、瞌睡王與居民用修好後的樣子；旁白沒有頭像和名字
  const WHO_NAME = { dandan: T('char.dandan.name'), bao: T('char.bao.name'), lei: T('char.lei.name'), dun: T('char.dun.name'), xiu: T('char.xiu.name'), king: T('monster.m4.name'), sleepy: T('monster.m4.resName'), cat: T('npc.cat.name') };
  let avaWho = 'dandan';
  function whoName(who) {
    if (WHO_NAME[who]) return WHO_NAME[who];
    if (LINES.humans[who]) return LINES.humans[who].name;
    const m = root.MONSTERS && root.MONSTERS.find(x => x.id === who);
    return m ? m.resName : '';
  }
  function drawWho(cv, who) {
    if (!who || who === 'dandan') { drawAva(cv, 4); return; }
    let k = 2; const ctx0 = cv.getContext('2d');
    let S = 24, ox = 0, oy = 0, fn = null;
    if (who === 'cat') { S = 18; k = 3; fn = g => root.HomeScene.drawCat(g, 2, 3, 0, true); }
    else if (LINES.humans[who]) { S = 16; k = 3; ox = 2; oy = 6; fn = g => root.HomeScene.drawHuman(g, who, ox, oy); }
    else if (WHO_NAME[who] && ['bao', 'lei', 'dun', 'xiu'].includes(who)) { S = 25; ox = 6; oy = 4; fn = g => root.HeroArt.draw(g, who, ox, oy, { calm: true, shadow: false }); }
    else if (who === 'king' || who === 'sleepy') { S = 20; ox = 1; oy = 4; fn = g => (who === 'king' ? root.ResArt.drawBad(g, 'm4', ox, oy) : root.ResArt.draw(g, 'm4', ox, oy, 0)); }
    else if (root.ResArt && root.ResArt.ids.includes(who)) { const z = root.ResArt.size(who); S = Math.max(z.w, z.h) + 5; k = 3; ox = Math.floor((S - z.w) / 2); oy = S - z.h - 1; fn = g => root.ResArt.draw(g, who, ox, oy, 0); }
    cv.width = cv.height = S * k;
    ctx0.clearRect(0, 0, cv.width, cv.height);
    ctx0.save(); ctx0.scale(k, k); ctx0.imageSmoothingEnabled = false;
    if (fn) fn(ctx0);
    ctx0.restore();
  }

  // ---------- 說話框（會擋住畫面、要點一下才繼續）----------
  // talk(items, done, { delay })：items 的每一項是字串，或 { text, hl（要框黃框的選取器）, card:{foe,move,did,fix} }。
  // 同時只會開一個，其他的排隊；busy() 為 true 時戰鬥會停住（倒數不走、不能填）。
  let lessonEl = null;   // 小教室開著
  let queue = [], cur = null, modal = null, delayT = 0;
  function build() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'spirit-modal'; modal.className = 'sp-modal hidden';
    modal.innerHTML = '<div class="sp-hl hidden"></div><div class="sp-box"><canvas class="sp-ava"></canvas><div class="sp-body"></div></div>';
    avaWho = 'dandan';
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target.closest('button')) return; advance(); });
    modal.addEventListener('click', e => { const b = e.target.closest('[data-card-ok]'); if (b) advance(); });
    drawAva(modal.querySelector('.sp-ava'), 4);
    return modal;
  }
  function busy() { return !!cur || queue.length > 0 || !!lessonEl; }
  function talk(items, done, opts) {
    queue.push({ items: [].concat(items), done: done || null, delay: (opts && opts.delay) || 0 });
    if (!cur) pump();
  }
  function pump() {
    if (cur || !queue.length) return;
    cur = { e: queue.shift(), i: 0 };
    clearTimeout(delayT);
    delayT = setTimeout(renderItem, cur.e.delay);
  }
  function renderItem() {
    if (!cur) return;
    const m = build(), it = cur.e.items[cur.i];
    const item = typeof it === 'string' ? { text: it } : it;
    const box = m.querySelector('.sp-box'), body = m.querySelector('.sp-body'), hl = m.querySelector('.sp-hl');
    m.classList.remove('hidden');
    const who = item.who || 'dandan';
    box.className = 'sp-box' + (item.card ? ' card' : '') + (who === 'narr' ? ' narr' : '');
    box.classList.remove('top');
    hl.classList.add('hidden');
    m.classList.remove('has-hl');
    if (item.card) {
      if (avaWho !== 'dandan') { drawAva(m.querySelector('.sp-ava'), 4); avaWho = 'dandan'; }
      const c = item.card;
      body.innerHTML = `<small class="sp-tag">${LINES.cardTag}</small><b class="sp-title">${esc(LINES.cardTitle(c.foe, c.move))}</b>
        <div class="sp-sec"><em>${LINES.cardDid}</em><p>${esc(c.did)}</p></div>
        <div class="sp-sec"><em>${LINES.cardFix}</em><p>${esc(c.fix)}</p></div>
        <button class="btn btn-main sp-ok" data-card-ok type="button">${LINES.cardBtn}</button>
        <small class="sp-foot">${LINES.cardNote}</small>`;
    } else {
      const last = cur.i === cur.e.items.length - 1;
      const nm = who === 'narr' ? '' : whoName(who);
      if (who !== 'narr' && avaWho !== who) { drawWho(m.querySelector('.sp-ava'), who); avaWho = who; }
      body.innerHTML = `${nm ? `<b class="sp-name">${esc(nm)}</b>` : ''}<p class="sp-text">${phrase(item.text)}</p><small class="sp-next" aria-label="${T('spirit.tapNext')}">▼</small>`;
      typeIn(body.querySelector('.sp-text'));
    }
    if (item.hl) {
      const el = document.querySelector(item.hl);
      if (el) {
        const r = el.getBoundingClientRect();
        hl.style.left = (r.left - 3) + 'px'; hl.style.top = (r.top - 3) + 'px';
        hl.style.width = (r.width + 6) + 'px'; hl.style.height = (r.height + 6) + 'px';
        hl.classList.remove('hidden');
        m.classList.add('has-hl'); // 框起來的地方要看得清楚：整片變暗交給黃框外圈，框內不蓋暗色
        if (r.top + r.height / 2 < window.innerHeight / 2) box.classList.remove('top'); else box.classList.add('top');
      }
    }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function advance() {
    if (!cur || modal.classList.contains('hidden')) return;
    if (skipType()) return;
    cur.i++;
    if (cur.i < cur.e.items.length) { renderItem(); return; }
    const done = cur.e.done;
    cur = null;
    modal.classList.add('hidden');
    modal.querySelector('.sp-hl').classList.add('hidden');
    if (done) done();
    pump();
  }
  document.addEventListener('keydown', e => {
    if (!cur || !modal || modal.classList.contains('hidden')) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); advance(); }
    else e.stopImmediatePropagation();
  }, true);

  // ---------- 戰鬥中的小提示（不擋畫面，放在怪物舞台上，幾秒後自己消失）----------
  let hintEl = null, hintT = 0;
  function hint(text, ms) {
    const host = document.querySelector('#screen-battle .stage-wrap');
    if (!host) return;
    clearHint();
    hintEl = document.createElement('div');
    hintEl.className = 'sp-hint';
    hintEl.innerHTML = '<canvas class="sp-ava sm"></canvas><span></span>';
    drawAva(hintEl.querySelector('canvas'), 3);
    hintEl.querySelector('span').textContent = text;
    host.appendChild(hintEl);
    hintT = setTimeout(clearHint, ms || 4000);
  }
  function clearHint() { clearTimeout(hintT); if (hintEl) { hintEl.remove(); hintEl = null; } }

  // ---------- 數獨小教室 ----------
  // opts.battle：疊在戰鬥畫面上（教學第一波前），看得到後面的戰鬥畫面
  // lesson(done)：先問會不會；不會就用固定一題 4×4 教。done('skip' | 'done')
  function lesson(done, opts) {
    const L = LESSON;
    const ov = document.createElement('div');
    ov.className = 'sp-lesson' + (opts && opts.battle ? ' battle' : ''); lessonEl = ov;
    ov.innerHTML = '<div class="sp-l-box"><div class="sp-l-say"><canvas class="sp-ava"></canvas><p class="sp-text"></p></div><div class="sp-l-board hidden"></div><div class="sp-l-pad hidden"></div><div class="sp-l-btns"></div></div>';
    document.body.appendChild(ov);
    const say = ov.querySelector('.sp-text'), btns = ov.querySelector('.sp-l-btns'), boardEl = ov.querySelector('.sp-l-board'), padEl = ov.querySelector('.sp-l-pad');
    const sayT = x => { say.innerHTML = phrase(x); typeIn(say); };
    ov.querySelector('.sp-l-say').addEventListener('click', skipType);
    drawAva(ov.querySelector('.sp-ava'), 4);
    const grid = L.puzzle.slice();
    let playing = false;
    const setBtns = list => {
      btns.innerHTML = '';
      list.forEach(([label, fn, cls]) => {
        const b = document.createElement('button');
        b.className = 'btn ' + (cls || 'btn-main'); b.type = 'button'; b.textContent = label;
        b.addEventListener('click', fn);
        btns.appendChild(b);
      });
    };
    const finish = r => { document.removeEventListener('keydown', onKey, true); ov.remove(); lessonEl = null; if (done) done(r); pump(); };
    const cellsEl = [];
    const buildBoard = () => {
      boardEl.innerHTML = '';
      for (let i = 0; i < 16; i++) {
        const r = Math.floor(i / 4), c = i % 4, el = document.createElement('div');
        el.className = 'sp-l-cell' + (c === 1 ? ' br' : '') + (r === 1 ? ' bb' : '') + (i === L.target ? ' yel' : '');
        boardEl.appendChild(el); cellsEl.push(el);
      }
      paint();
      padEl.innerHTML = '';
      for (let v = 1; v <= 4; v++) {
        const b = document.createElement('button');
        b.className = 'btn'; b.type = 'button'; b.textContent = v;
        b.addEventListener('click', () => pick(v));
        padEl.appendChild(b);
      }
    };
    const paint = (shown) => cellsEl.forEach((el, i) => {
      const v = i === L.target && shown ? shown : grid[i];
      el.textContent = v || '';
      el.classList.toggle('given', !!L.puzzle[i]);
    });
    const pick = v => {
      if (!playing) return;
      cellsEl.forEach(el => el.classList.remove('red'));
      const c = root.Sudoku.unitsOf(L.target, 4, L.br, L.bc);
      const bad = (() => { for (const u of c) for (const j of u.cells) if (j !== L.target && grid[j] === v) return { type: u.type, cell: j }; return null; })();
      if (v === L.solution[L.target]) {
        playing = false;
        grid[L.target] = v; paint();
        padEl.classList.add('hidden');
        sayT(LINES.lessonRight);
        setBtns([[T('common.continue'), () => finish('done')]]);
      } else {
        paint(v);
        if (bad) cellsEl[bad.cell].classList.add('red');
        cellsEl[L.target].classList.add('red');
        sayT(bad ? LINES.lessonWrong(bad.type, v) : LINES.hintNone(v));
        setTimeout(() => { if (playing) { paint(); cellsEl.forEach(el => el.classList.remove('red')); } }, 1500);
      }
    };
    const onKey = e => {
      if (/^[1-4]$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); pick(+e.key); }
    };
    document.addEventListener('keydown', onKey, true);
    const teach = () => {
      sayT(LINES.rule);
      setBtns([[T('common.continue'), () => {
        sayT(LINES.challenge);
        boardEl.classList.remove('hidden'); padEl.classList.remove('hidden');
        buildBoard(); playing = true; setBtns([]);
      }]]);
    };
    sayT(LINES.ask);
    setBtns([
      [LINES.askBtns[0], () => { sayT(LINES.skip); setBtns([[T('common.continue'), () => finish('skip')]]); }, 'btn-sub'],
      [LINES.askBtns[1], teach],
    ]);
  }

  // ---------- 主畫面：戳彈彈（畫在小鎮裡，main.js 判斷點到牠就呼叫 poke）----------
  let bounced = false;
  function poke(api, done) {
    const s = api.game().spirit;
    s.pokes++; s.seenDay = api.today(); api.save();
    const finish = () => {
      if (done) done();
      if (!bounced && Spirit.rng() < 0.2) { bounced = true; setTimeout(() => { if (!busy() && (!api.here || api.here())) talk(LINES.bounce); }, 1000); }
    };
    talk(s.pokes === 10 ? LINES.egg : LINES.pokes[(s.pokes - 1) % LINES.pokes.length], finish);
  }
  Spirit.poke = poke;

  Spirit.whoName = whoName; Spirit.drawWho = drawWho; Spirit.talk = talk; Spirit.busy = busy; Spirit.hint = hint; Spirit.clearHint = clearHint; Spirit.lesson = lesson;
  Spirit.resetBounce = () => { bounced = false; };
})(typeof window !== 'undefined' ? window : globalThis);
