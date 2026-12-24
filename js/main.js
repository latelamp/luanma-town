// 畫面與操作：盤面、數字鍵、道具、鍵盤、動畫串接。
(function () {
  'use strict';
  I18N.apply(document);   // index.html 的固定文字換成語言檔的字
  const $ = s => document.querySelector(s);

  // 玩家資料（金幣、圖鑑、修店進度、亂碼碎片、職業…）；存在瀏覽器裡。
  // 測試模式（?debug）預設不讀也不寫存檔，免得弄亂真的進度；要測存檔就加 &save。
  const DEBUG = /[?&]debug\b/.test(location.search);
  const USE_SAVE = !DEBUG || /[?&]save\b/.test(location.search);
  const GUIDE_SHARDS = 15;   // 教學打完送的碎片，剛好修一間麵包店
  let game = (USE_SAVE && Save.load()) || Town.freshGame();
  function save() { if (USE_SAVE) Save.write(game); }

  let battle = null, monsterIdx = 0, sel = 0, paused = false, ending = false, noteMode = false;
  // 快打：selNum＝選著的數字（點數字一直選著，再點空格就填）；cellArmed＝沒選數字時先點了空格，下一個數字直接填進去
  let selNum = 0, cellArmed = false;
  const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 不支援就略過 */ } };
  let tutIdx = 0;     // 教學戰鬥：0 史萊姆 4×4、1 雜訊蝙蝠 6×6
  let mazeCtx = null; // 正在打亂碼迷宮的一場戰鬥：{ run }；主線戰鬥是 null
  Maze.normalize(game);
  Gear.normalize(game);
  Spirit.normalize(game);
  // 2026-11-19 主玩法改成波次：舊存檔的進行中迷宮局直接結束（照舊公式發碎片）；上一局波次沒打完（關掉 App）照快照發碎片
  const oldRun = Wave.convertOld(game);
  if (oldRun.mazeShards || oldRun.liveShards || oldRun.maze) {
    save();
    const msg = oldRun.maze ? `迷宮改成波次了，這局的碎片幫你帶回來（+${oldRun.mazeShards}）` : `上一局沒打完，照撐過的波數帶回 ${oldRun.liveShards} 個碎片`;
    setTimeout(() => { toast(msg); clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').classList.add('hidden'), 4000); }, 900);
  }
  // 2026-12-01 拿掉取名畫面；12/2 主角改名菲克斯（音同 fix）：沒有名字或還是舊預設的小修就叫菲克斯（舊存檔自己取過的名字照舊）
  function ensureName() { if (!game.name || game.name === '小修') game.name = '菲克斯'; if (!game.gender) game.gender = 'm'; }
  ensureName();
  // 【測試階段暫時開關，2026-11-17 煦恩要求】跳過開場、取名字、新手教學，直接進主畫面。正式版要改回 false。
  const SKIP_ONBOARD = false;
  // 【測試工具，2026-12-02 煦恩要求】設定裡先打開「無限整列修復」和各段過場的重看鈕（開場、教學照正常走）。正式上架前改成 false
  const TEST_TOOLS = false;   // 12/4 煦恩：其他測試工具都關掉、從頭測一遍（只留下面的 KEEP_ULT）。12/2 上架準備：關掉（開場、教學照走，不送碎片、不顯示測試按鈕）。要回到測試模式改成 true
  // 按過「從頭開始」的例外（lmtown.testOpen）：要真的從開場玩一遍，中途關掉重開也照走到哪接回；設定有「跳過開場與教學」。
  const testOpen = on => { try { if (on === undefined) return localStorage.getItem('lmtown.testOpen') === '1'; if (on) localStorage.setItem('lmtown.testOpen', '1'); else localStorage.removeItem('lmtown.testOpen'); } catch (err) { /* 沒關係 */ } return false; };
  function skipOnboard() {
    if (game.tut < 2) game.tut = 2;
    if (!game.maze.unlocked) game.maze.unlocked = true;
    try { localStorage.setItem('lmtown.introSeen', '1'); } catch (err) { /* 沒關係 */ }
    Object.assign(game.spirit, { opened: true, tourDone: true, ultTour: true, mazeIntro: true, riftIntro: true });
    Town.normalizeStory(game);
    testOpen(false);
  }
  if (SKIP_ONBOARD) {
    if (DEBUG || !testOpen() || game.tut >= 2) skipOnboard();
    testGift();
    save();
  }
  // 【測試階段，2026-12-01 煦恩要求】戰鬥中整列修復不用充能、一直能按（教學不算），方便快速打完一局；設定裡可以關。正式版跟 SKIP_ONBOARD 一起關掉。除錯網址預設關，加 &freeult 才開。
  // 測試：開局就有六個進化技能（12/2 進化特效 B＋C 試玩用；預設關、正式版跟 TEST_TOOLS 一起關）
  // 測試：跳過開場動畫（12/3 煦恩要求；預設開，教學照走；正式版跟 TEST_TOOLS 一起關）
  function testNoIntro() {
    if (!SKIP_ONBOARD && !TEST_TOOLS) return false;
    try { return localStorage.getItem('lmtown.testNoIntro') !== '0'; } catch (err) { return true; }
  }
  // 12/4 煦恩：測試期間打開遊戲（或從頭開始）就直接跳過開場動畫和教學，進小鎮就能玩；設定裡同一顆測試鈕關掉就照常播
  function testSkipAll() {
    if (!testNoIntro() || (game.tut >= 2 && game.spirit.opened)) return false;
    skipOnboard(); save(); renderTown(); show('screen-start');
    return true;
  }
  function testEvoOn() {
    if (!SKIP_ONBOARD && !TEST_TOOLS) return false;
    try { return localStorage.getItem('lmtown.testEvo') === '1'; } catch (err) { return false; }
  }
  const KEEP_ULT = false;   // 12/18 併版、要給真人試玩：關掉無限整列修復（12/4 煦恩測試時開過）。自己測要用改回 true
  function testUltOn() {
    if (DEBUG) return /[?&]freeult\b/.test(location.search);
    if (!SKIP_ONBOARD && !TEST_TOOLS && !KEEP_ULT) return false;
    try { return localStorage.getItem('lmtown.testUlt') !== '0'; } catch (err) { return true; }
  }
  // 【測試階段，2026-11-25 煦恩要求】每次打開遊戲（和從頭開始）亂碼碎片補滿到 100，方便測修店。正式版跟 SKIP_ONBOARD 一起關掉。
  function testGift() {
    if (!SKIP_ONBOARD) return;
    game.maze.shards = Math.max(game.maze.shards || 0, 100);
  }
  // 彈彈的自動說話（開場、導覽、招式卡、提示、迷宮開場）：測試網址（?debug）預設關掉，免得打斷截圖；加 &spirit 才開，&spirit=reset 同時清空 game.spirit
  const SPIRIT_ON = !DEBUG || /[?&]spirit\b/.test(location.search);
  let helpGiven = false, hintBlue = new Set(), hintRed = new Set();

  // 筆記模式切換
  function renderNoteMode() {
    const nb = document.getElementById('btn-note');
    if (nb) nb.classList.toggle('on', noteMode);
    padBtns.forEach(b => b.classList.toggle('noting', noteMode));
  }
  function toggleNoteMode() { noteMode = !noteMode; renderNoteMode(); }
  let cells = [], padBtns = [];
  const stage = new Stage($('#stage'));
  window.TRIAL_OPEN = false; // 12/2 上架準備關掉（試玩版時是 true：魔王關與亂碼裂縫一開始就開放）

  // 玩家輸入的名字放進畫面前先轉義
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function musicFor(id) {
    if (id === 'screen-result') return null;
    if (id === 'screen-battle') {
      if (mazeCtx) { // 迷宮：一幕一首，精英怪與幕王用比較重的那首
        const r = mazeCtx.run, t = r.node && r.node.type;
        return t === 'elite' || t === 'boss' ? 'elite' : 'maze' + Math.min(3, Math.max(1, r.act || 1));
      }
      return battle && battle.monster.boss ? 'boss' : 'battle';
    }
    if (id === 'screen-wave') return 'wave';
    if (id === 'screen-maze') return 'rest';
    return 'town';
  }

  // 緊張層：連擊 ≥ 8 或只剩 1 顆心；只在狀態改變時才通知聲音
  function updateIntensity() {
    const on = !!(battle && battle.state === 'fighting' && (battle.combo >= 8 || battle.hearts === 1));
    if (on !== Sound.intensity()) Sound.setIntensity(on);
  }

  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    // 背景音樂跟著畫面換：主線戰鬥（魔王另一首）、迷宮戰鬥（依幕、精英／幕王）、迷宮其他畫面、結果畫面先停、其他是小鎮
    Sound.music(musicFor(id));
    if (id !== 'screen-battle') Sound.setIntensity(false); // 緊張層只在戰鬥中
    if (id === 'screen-start') homeEnter(); // 主畫面＝小鎮：開始畫、播新居民
    if (id === 'screen-maze' && SPIRIT_ON && !game.spirit.mazeIntro) { // 第一次走進迷宮：彈彈講四句（舊存檔第一次進也會講）
      game.spirit.mazeIntro = true; save();
      Spirit.talk(Spirit.LINES.mazeIntro, null, { delay: 300 });
    }
    window.scrollTo(0, 0);
  }

  // 12/4 煦恩選 A：提示改成木頭小牌子，左邊照句子放一個 8×8 小圖示（碎片、店、愛心、音符）
  const TOAST_ICON = {
    shard: ['...cc...', '..cCCc..', '.cCwCCc.', 'cCwCCCCc', 'cCCCCCCc', '.cCCCCc.', '..cCCc..', '...cc...'],
    shop: ['...rr...', '..rRRr..', '.rRRRRr.', 'rrrrrrrr', '.wwwwww.', '.wddwww.', '.wddwww.', '.wwwwww.'],
    heart: ['........', '.pp..pp.', 'pPPppPPp', 'pPPPPPPp', '.pPPPPp.', '..pPPp..', '...pp...', '........'],
    note: ['....YYY.', '....Y.Y.', '....Y.Y.', '....Y...', '.YYYY...', 'YYYYY...', 'YYYY....', '.YY.....'],
  };
  const TOAST_COL = { c: '#1c1418', C: '#4ee8d0', w: '#ffffff', r: '#1c1418', R: '#d8402e', d: '#7a4a2e', p: '#1c1418', P: '#ff6a8a', Y: '#ffd84d' };
  const toastImg = {};
  function toastIcon(msg) {
    const k = ['shard', 'shop', 'heart', 'note'].find(x => new RegExp(T('toast.match.' + x)).test(msg)) || '';
    if (!k) return '';
    if (!toastImg[k]) { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); TOAST_ICON[k].forEach((r, y) => { for (let x = 0; x < 8; x++) if (TOAST_COL[r[x]]) { g.fillStyle = TOAST_COL[r[x]]; g.fillRect(x, y, 1, 1); } }); toastImg[k] = c.toDataURL(); }
    return toastImg[k];
  }
  // hold：重要的提示（修好店、任務完成，12/3 煦恩試玩回報被「跟上來了」蓋掉），播完前別的提示排在後面，不蓋掉它
  function toast(msg, ms, hold) {
    const el = $('#toast'), now = Date.now();
    if (!hold && toast.until > now) { toast.q = (toast.q || []).concat([[msg, ms]]); return; }
    el.innerHTML = (toastIcon(msg) ? `<img src="${toastIcon(msg)}" alt="">` : '') + `<span>${esc(msg)}</span>`; el.classList.remove('hidden');
    clearTimeout(toast.t);
    const dur = ms || 1400;
    toast.until = hold ? now + dur : 0;
    toast.t = setTimeout(() => {
      el.classList.add('hidden'); toast.until = 0;
      const next = (toast.q || []).shift(); if (next) setTimeout(() => toast(next[0], next[1]), 200);
    }, dur);
  }

  // 提示都播完（含排隊的）才做下一件事，例如黑影探頭，免得演出把提示蓋掉
  const toastBusy = () => toast.until > Date.now() || (toast.q && toast.q.length) || !$('#toast').classList.contains('hidden');
  function afterToasts(fn) { (function wait() { if (toastBusy()) setTimeout(wait, 250); else fn(); })(); }

  function popup(text, cls, who) {
    const el = document.createElement('div');
    el.className = 'pop ' + cls;
    el.innerHTML = text;
    const base = who === 'hero' ? STAGE_POS.heroPct : STAGE_POS.monPct;
    el.style.left = (base + (Math.random() * 10 - 5)) + '%';
    el.style.top = (cls === 'crit' ? 30 : 45) + '%';
    el.addEventListener('animationend', () => el.remove());
    $('#pops').appendChild(el);
  }

  // 盤面上的跳字：從第 i 格冒出來（沒給格子就在盤面中間），眼睛盯著數字也看得到戰況
  function boardPop(text, cls, i) {
    const wrap = $('#board-wrap'), c = cells[i];
    const el = document.createElement('div');
    el.className = 'pop ' + cls;
    el.innerHTML = text;
    el.style.top = (c ? c.offsetTop - 4 : wrap.offsetHeight / 2 - 12) + 'px';
    el.addEventListener('animationend', () => el.remove());
    $('#board-pops').appendChild(el);
    // 靠邊的格子：字不要超出盤面
    const x = c ? c.offsetLeft + c.offsetWidth / 2 : wrap.offsetWidth / 2, half = el.offsetWidth / 2 + 2;
    el.style.left = Math.min(Math.max(x, half), wrap.offsetWidth - half) + 'px';
  }

  // ---------- 畫面感特效（2026-11-17）：光彈從格子飛到怪物、爆擊／被咬震整個戰鬥畫面、紅爪痕 ----------
  const HIT_MS = 420;        // 光彈飛到怪物的時間（和 sprites.js 的 HIT_SEC 一致）
  const LUNGE_HIT_MS = 260;  // 怪物衝過來撞到角色的時間（和 sprites.js 的 LUNGE_HIT_SEC 一致）
  const calm = () => !!(game && game.calm);
  const fxOk = () => battle && !paused && !ending && !Spirit.busy();

  // 舞台（畫布邏輯座標）換成畫面座標
  function stagePt(lx, ly) {
    const r = $('#stage').getBoundingClientRect(), L = window.STAGE_LOGICAL;
    return { x: r.left + lx / L.W * r.width, y: r.top + ly / L.H * r.height };
  }

  // 填對：最多 3 顆光彈，從格子中心飛到怪物；大小跟連擊、顏色分一般／質數／爆擊
  function fireBolts(idxs, combo, kind) {
    if (!fxOk()) return;
    const mb = stage.monsterBox(), to = stagePt(mb.x + mb.w / 2, mb.y + mb.h / 2);
    const size = Math.min(44, 20 + 3 * Math.max(0, (combo || 1) - 1));
    const col = kind === 'crit' ? '#ffd84d' : kind === 'prime' ? '#b48cff' : '#57e389';
    const layer = $('#fx-layer');
    idxs.slice(0, 3).forEach((idx, k) => {
      const c = cells[idx];
      if (!c) return;
      const r = c.getBoundingClientRect();
      const sx = r.left + r.width / 2, sy = r.top + r.height / 2;
      const dx = to.x - sx, dy = to.y - sy, ang = Math.atan2(dy, dx) * 180 / Math.PI;
      ringFx(sx, sy, size, col, 300); // 出手：格子上炸開一圈
      const el = document.createElement('div');
      el.className = 'bolt';
      el.style.cssText = `left:${sx}px;top:${sy}px;--s:${size}px;--c:${col}`;
      el.innerHTML = '<i class="tail"></i><i class="head"></i>'; // 彗星：亮頭＋長尾巴
      layer.appendChild(el);
      setTimeout(() => impactFx(to.x, to.y, size, col, kind === 'crit'), HIT_MS + k * 70); // 打中：衝擊圈＋火花
      const a = el.animate([
        { transform: `translate(0,0) rotate(${ang}deg) scale(0.7)`, opacity: 1 },
        { transform: `translate(${dx * 0.3}px,${dy * 0.3}px) rotate(${ang}deg) scale(1.1)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${dx}px,${dy}px) rotate(${ang}deg) scale(0.9)`, opacity: 1 },
      ], { duration: HIT_MS, delay: k * 70, easing: 'cubic-bezier(.25,.1,.6,1)', fill: 'both' });
      a.onfinish = () => el.remove();
      setTimeout(() => el.remove(), HIT_MS + k * 70 + 200);
    });
  }

  // 擴散的一圈光（出手、命中共用）
  function ringFx(x, y, size, col, ms) {
    const el = document.createElement('div');
    el.className = 'ring';
    el.style.cssText = `left:${x}px;top:${y}px;width:${size * 1.4}px;height:${size * 1.4}px;border-color:${col};box-shadow:0 0 ${size / 2}px ${col}`;
    $('#fx-layer').appendChild(el);
    const a = el.animate([{ transform: 'translate(-50%,-50%) scale(0.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(2.2)', opacity: 0 }], { duration: ms, easing: 'ease-out' });
    a.onfinish = () => el.remove();
    setTimeout(() => el.remove(), ms + 150);
  }

  // 命中怪物：衝擊圈＋四散的火花（爆擊更多更大）
  function impactFx(x, y, size, col, big) {
    if (!battle) return;
    ringFx(x, y, size * (big ? 2.4 : 1.8), col, 380);
    const n = big ? 12 : 8, reach = size * (big ? 3.2 : 2.4);
    for (let i = 0; i < n; i++) {
      const ang = i * 360 / n + (Math.random() * 14 - 7), el = document.createElement('i');
      el.className = 'spark';
      el.style.cssText = `left:${x}px;top:${y}px;width:${size * 0.9}px;background:linear-gradient(90deg,transparent,${i % 2 ? col : '#fff'})`;
      $('#fx-layer').appendChild(el);
      const a = el.animate([
        { transform: `rotate(${ang}deg) translateX(${size * 0.3}px) scaleX(0.4)`, opacity: 1 },
        { transform: `rotate(${ang}deg) translateX(${reach}px) scaleX(1)`, opacity: 0 },
      ], { duration: 420, easing: 'ease-out' });
      a.onfinish = () => el.remove();
      setTimeout(() => el.remove(), 600);
    }
  }

  // 整個戰鬥畫面（舞台＋盤面）震一下；「減少畫面震動」開了就不震
  function shakeAll() {
    if (calm()) return;
    for (const el of [document.querySelector('.stage-wrap'), $('#board')]) {
      el.classList.remove('fx-shake'); void el.offsetWidth; el.classList.add('fx-shake');
      setTimeout(() => el.classList.remove('fx-shake'), 340);
    }
  }

  // 盤面上劃過一道紅色爪痕（約 0.3 秒消失）
  function clawFx() {
    if (calm()) return;
    const r = $('#board-wrap').getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'claw';
    el.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    el.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path pathLength="1" d="M18 4 L48 96"/><path pathLength="1" d="M42 0 L74 92"/><path pathLength="1" d="M66 6 L96 98"/></svg>';
    $('#fx-layer').appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  // 被打：整個盤面晃一下、閃紅
  function boardHit() {
    if (calm()) return;
    const wrap = $('#board-wrap');
    wrap.classList.remove('hit'); void wrap.offsetWidth; wrap.classList.add('hit');
    clearTimeout(boardHit.t);
    boardHit.t = setTimeout(() => wrap.classList.remove('hit'), 500);
  }

  // 出錯時在畫面上方顯示一行紅字（手機上看不到 console，截圖給我就能知道是哪裡出錯）；點一下消失
  function showErr(err) {
    try {
      let el = document.getElementById('err-bar');
      if (!el) {
        el = document.createElement('div'); el.id = 'err-bar';
        el.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#b00020;color:#fff;font:11px/1.3 monospace;padding:4px 6px;word-break:break-all;max-height:30vh;overflow:auto';
        el.addEventListener('click', () => { el.textContent = ''; el.style.display = 'none'; });
        document.body.appendChild(el);
      }
      const m = (err && (err.message || (err.reason && err.reason.message))) || String(err);
      const at = err && err.stack ? String(err.stack).split('\n').slice(0, 3).join(' | ').replace(/https?:\/\/[^ ]*\//g, '') : '';
      el.style.display = 'block';
      el.textContent = (el.textContent + ' ## ' + m + ' ' + at).slice(-600);
    } catch (e) { /* 略過 */ }
  }
  window.addEventListener('error', e => showErr(e.error || e.message));
  window.addEventListener('unhandledrejection', e => showErr(e.reason));

  // ---------- 開戰 ----------
  function startBattle(idx) {
    if (idx === 'daily') { startDaily(); return; }
    if (idx === 'tut') { startTutorial(); return; }
    const monster = MONSTERS[idx]; // 只有測試網址（?debug&start=）會走到這裡
    monsterIdx = idx;
    beginBattle(monster, Sudoku.generate(monster.size));
  }

  // 新手教學：第 1 場史萊姆 4×4、第 2 場雜訊蝙蝠 6×6。打輸重打同一場，不扣東西、不掉裝備
  // 教學（A4）：先進戰鬥畫面 → 數獨小教室（怪物還沒出現，可跳過；教過就不再問）→ 教學第一波。replay＝重看開場，小教室再問一次
  function startTutorial(replay) {
    waveUI.start({ tut: true, replay: !!replay });   // 2026-11-19：彈彈帶你打第一波，規則在 wave.js 的 tut
    if (SPIRIT_ON && (replay || Town.openStep(game) === 'lesson')) Spirit.lesson(r => { game.spirit.sudokuLesson = r; save(); }, { battle: true });
  }

  // 每日挑戰：今天（台北時間）大家同一題
  let dailyDate = '';
  function startDaily() {
    if (!Daily.unlocked(game)) return;
    dailyDate = Daily.today();
    monsterIdx = 'daily';
    beginBattle(Daily.monster(dailyDate), Daily.puzzle(dailyDate));
  }

  // 亂碼迷宮的一場戰鬥：外掛、職業與裝備（規則在 maze.js）
  function startMazeBattle(run) {
    const node = run.node;
    monsterIdx = 'maze';
    beginBattle(node.foes[0].look, Sudoku.generate(node.n, node.givens ? { givens: node.givens } : undefined), run);
  }

  function beginBattle(monster, puzzle, mazeRun) {
    dropMs = 0;
    battle = new Battle(mazeRun
      ? Object.assign({ puzzle }, Maze.battleOpts(mazeRun, mazeRun.node, game))
      : Object.assign({ puzzle, monster, hints: monsterIdx === 'tut' }, Hero.battleOpts(game), monsterIdx === 'tut' ? { maxHearts: Hero.battleOpts(game).maxHearts + 1 } : {})); // 連錯提示只在教學戰鬥開；教學多 1 顆心，不然連錯 3 次提示一出來就輸了
    mazeCtx = mazeRun ? { run: mazeRun } : null;
    sel = battle.grid.indexOf(0);
    selNum = 0; cellArmed = false;
    paused = false; pausedTrack = null; ending = false;
    $('#pause-layer').classList.add('hidden');
    $('#pops').innerHTML = '';
    battle.avoid = sel;
    helpGiven = false; hintBlue = new Set(); hintRed = new Set(); Spirit.clearHint();
    stage.setMonster(monster);
    stage.look = heroLook();
    stage.follower = !mazeCtx && game.follower ? MONSTERS.find(x => x.id === game.follower) : null;
    $('#ult-wrap').classList.toggle('hidden', !mazeCtx);
    $('#mz-chips').classList.toggle('hidden', !mazeCtx);
    $('#btn-quit').textContent = mazeCtx ? '撤退（回裂縫，這一關要重打）' : '撤退（回主畫面）';
    buildBoard(); buildPad(); buildHpSegments();
    if (mazeCtx) { buildUlt(); renderChips(); }
    show('screen-battle');
    fitBoard();
    render();
    setTimeout(() => popup(`招式：${battle ? battle.monster.moveName : monster.moveName}`, 'info', 'monster'), 400);
    if (SPIRIT_ON) spiritStart();
  }

  // ---------- 彈彈：導覽、招式解說卡 ----------
  // 戰鬥開打時：第一場教學先導覽介面（血條、倒數、心），迷宮第一場講大招；急躁類沒有事件的招式在這裡解說。
  // 說話框開著時 Spirit.busy() 為 true，倒數不走、不能填。
  function spiritStart() {
    const sp = game.spirit, L = Spirit.LINES;
    if (monsterIdx === 'tut' && tutIdx === 0 && !sp.tourDone) {
      sp.tourDone = true; save();
      Spirit.talk([{ text: L.tour.hp, hl: '.hp-bar' }, { text: L.tour.timer, hl: '.timer-bar' }, { text: L.tour.hearts, hl: '#hearts' }], null, { delay: 350 });
    }
    if (mazeCtx && !sp.ultTour) { // 教學戰鬥沒有大招按鈕，所以大招這句放在第一次進迷宮戰鬥
      sp.ultTour = true; save();
      Spirit.talk([{ text: L.tour.ult, hl: '#btn-ult' }], null, { delay: 350 });
    }
    const m = battle.monster;
    if (m.phases) moveCard('三段變身', 350);
    else if (!Object.keys(battle.moves).length && Spirit.START_MOVES.includes(m.moveName)) moveCard(m.moveName, 350);
  }
  // 某一招第一次真的發動：跳卡片（同一招只一次；沒有說明的招式不跳，維持原本的「招式：xxx」跳字）
  function moveCard(name, delay) {
    const info = Spirit.takeMove(game.spirit, name);
    if (!info) return;
    save();
    const foe = battle.mz ? battle.foeInfo().name : battle.monster.name;
    Spirit.talk([{ card: { foe, move: name, did: info.did, fix: info.fix } }], null, { delay: delay == null ? 450 : delay });
  }
  const curMoveName = () => battle.monster.phases ? battle.phaseDef().name : battle.monster.moveName;

  // ---------- 亂碼迷宮：大招按鈕、外掛列、特殊格 ----------
  function buildUlt() {
    const box = $('#ult-wrap');
    box.innerHTML = `<button id="btn-ult" class="btn ult"><span class="ult-fill"></span><span class="ult-label"></span></button>`;
    $('#btn-ult').addEventListener('click', useUlt);
  }
  // 外掛與套裝：平常收成一顆「外掛 ×N」按鈕（不擠在舞台上），點了才展開清單
  function renderChips() {
    const r = mazeCtx.run, own = Maze.owned(r);
    const sets = Maze.setStatus(r).filter(s => s.count > 0).map(s =>
      `<span class="mzs${s.count >= 2 ? ' on' : ''}" style="--fc:${Maze.FLOWS[s.flow].color}">${Maze.FLOWS[s.flow].name} ${s.count}/3${s.active.length ? ' ★'.repeat(s.active.length) : ''}</span>`).join('');
    const box = $('#mz-chips');
    box.classList.remove('open');
    box.innerHTML = `<button class="mz-toggle" type="button">外掛 ×${own.length}</button><div class="mz-list">${sets}${own.map(p => `<span class="mzp" data-info="${p.id}:${Maze.lv(r, p.id)}" style="--fc:${Maze.FLOWS[p.flow].color}"><b>${p.name}</b><em>${Maze.lv(r, p.id)}</em></span>`).join('') || '<span class="mzp">還沒有外掛</span>'}</div>`;
    box.title = '';
    box.querySelector('.mz-toggle').addEventListener('click', () => box.classList.toggle('open'));
  }
  function renderUlt() {
    const b = $('#btn-ult');
    if (!b || !battle || !battle.mz) return;
    const need = battle.mz.ultNeed, c = Math.min(battle.charge, need);
    b.classList.toggle('ready', c >= need);
    b.querySelector('.ult-fill').style.width = (c / need * 100) + '%';
    b.querySelector('.ult-label').innerHTML = c >= need ? `${Icons.img('bolt')} 整列修復！` : `${Icons.img('bolt')} 整列修復 ${c}/${need}`;
  }
  // 特殊格的小圖示（用 CSS 變數帶進格子角落）
  for (const t of ['chest', 'nugget', 'shard']) document.documentElement.style.setProperty('--ic-' + t, `url(${Icons.url(t)})`);
  document.documentElement.style.setProperty('--ic-bomb', `url(${Icons.url('bomb')})`);

  function useUlt() {
    if (!canAct() || !mazeCtx) return;
    const r = battle.ult(sel);
    if (!r.ok) {
      toast(r.reason === 'charge' ? `大招還沒充滿（${battle.charge}/${battle.mz.ultNeed}）` : r.reason === 'full' ? '盤面已經滿了' : '現在不能用');
      return;
    }
    Sound.play('ult');
    hitSound('hitUlt');
    flashCells(r.cells, 'flash-item');
    stage.heroAttack(true);
    fireBolts(r.cells, battle.combo, 'crit');
    popup('整列修復！', 'crit', 'monster');
    r.results.forEach((x, k) => setTimeout(() => {
      if (!x.ok) return;
      boardPop('-' + (x.damage + (x.critDamage || 0)), 'dmg', x.idx);
      showCrits(x.crits, x.critDamage);
      showExtras(x);
    }, 60 * k));
    handleEvents(battle.drainEvents());
    render();
    afterAction({ won: r.won, lost: battle.state === 'lost' });
  }

  // 迷宮才有的額外效果：小爆擊、落雷、寶箱、炸彈格、黃金格、回血晶片
  function showExtras(r) {
    const x = r.extras;
    if (!x) return;
    if (x.small) { hitSound('hitSmall', HIT_MS); popup(`小爆擊 +${x.small}`, 'crit', 'monster'); boardPop(`小爆擊 +${x.small}`, 'crit', r.idx); }
    if (x.storm) { popup(`落雷 +${x.storm}！`, 'crit', 'monster'); hitSound('hitStorm', HIT_MS + 60); }
    if (x.goldCell) boardPop('黃金格 ×3', 'crit', r.idx);
    if (x.chest) { boardPop(`${Icons.img('coin')} +${x.chest}`, 'coin', r.idx); Sound.play('coin'); }
    if (x.bomb) {
      Sound.play('bomb');
      hitSound('hitBomb', HIT_MS);
      boardPop(`炸彈 +${x.bomb.damage}`, 'crit', r.idx);
      if (x.bomb.cells) { flashCells(x.bomb.cells, 'flash-item'); if (x.bomb.crits) showCrits(x.bomb.crits, x.bomb.critDamage); }
    }
    if (x.loot) boardPop(`${Icons.img('coin')} +${x.loot}`, 'coin', r.idx);
    if (x.healed) popup(`+${x.healed} ${Icons.img('heart')}`, 'heal', 'hero');
  }

  // 魔王血條畫出分段線
  function buildHpSegments() {
    const bar = $('.hp-bar');
    bar.querySelectorAll('.seg').forEach(x => x.remove());
    const ph = battle.monster.phases;
    if (!ph) return;
    for (let k = 1; k < ph.length; k++) {
      const seg = document.createElement('i');
      seg.className = 'seg';
      seg.style.left = ((1 - k / ph.length) * 100) + '%';
      bar.appendChild(seg);
    }
  }

  function select(i) { sel = i; if (battle) battle.avoid = i; renderBoard(); }

  // 兩種輸入（2026-11-11 煦恩：留著兩種都能用）：
  // 點格子：選著數字＝直接填；沒選數字＝選取那格（下一個數字填進去，選取框不自動跳格）
  function tapCell(i) {
    if (!battle) return;
    if (selNum && !noteMode && canAct()) {
      select(i);
      cellArmed = false;
      if (!battle.grid[i]) enter(selNum);
      return;
    }
    select(i);
    cellArmed = !battle.grid[i];
  }

  // 點數字鍵：剛點了空格＝填進去；不然＝選這個數字（一直選著，再點一次取消）。筆記模式＝記在選取格
  function tapNum(v) {
    if (!battle) return;
    if (noteMode) { enter(v); return; }
    if (cellArmed && !battle.grid[sel]) {
      enter(v);
      if (!battle || battle.grid[sel]) cellArmed = false;
      return;
    }
    cellArmed = false;
    selNum = selNum === v ? 0 : v;
    renderBoard();
  }

  // 盤面依剩餘空間撐滿：取盤面容器寬高的較小值（視窗改變時重算）
  function fitBoard() {
    if (!battle) return;
    const wrap = $('#board-wrap'), board = $('#board');
    const z = Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight));
    if (z <= 0) return;
    board.style.width = board.style.height = z + 'px';
    board.style.setProperty('--cell', (z / battle.n) + 'px');
  }
  window.addEventListener('resize', () => { if (battle) fitBoard(); });

  function buildBoard() {
    const { n, br, bc } = battle;
    const board = $('#board');
    board.innerHTML = '';
    board.dataset.n = n;
    board.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    cells = [];
    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n), c = i % n;
      const b = document.createElement('button');
      b.className = 'cell';
      if ((c + 1) % bc === 0 && c < n - 1) b.classList.add('br');
      if ((r + 1) % br === 0 && r < n - 1) b.classList.add('bb');
      if (c === n - 1) b.classList.add('last-c');
      if (r === n - 1) b.classList.add('last-r');
      b.addEventListener('pointerdown', e => { e.preventDefault(); tapCell(i); });
      board.appendChild(b);
      cells.push(b);
    }
  }

  function buildPad() {
    const pad = $('#pad');
    pad.innerHTML = '';
    pad.classList.remove('rows2');
    pad.dataset.n = battle.n;
    pad.style.gridTemplateColumns = `repeat(${battle.n}, 1fr) 1.2fr`;
    padBtns = [];
    for (let v = 1; v <= battle.n; v++) {
      const b = document.createElement('button');
      b.className = 'btn';
      b.textContent = v;
      b.addEventListener('pointerdown', e => { e.preventDefault(); tapNum(v); });
      pad.appendChild(b);
      padBtns.push(b);
    }
    // 最後一顆：筆記模式切換（放在數字鍵同一列，小螢幕不會多佔高度）
    const nb = document.createElement('button');
    nb.id = 'btn-note'; nb.className = 'btn note-toggle';
    nb.innerHTML = `${Icons.img('pencil')}<small>筆記</small>`;
    nb.setAttribute('aria-label', '筆記模式');
    nb.addEventListener('click', toggleNoteMode);
    pad.appendChild(nb);
    renderNoteMode();
  }

  // ---------- 畫面更新 ----------
  function renderBoard() {
    if (!battle) return;
    const { n, grid, given } = battle;
    const peers = new Set(battle.units(sel).flatMap(u => u.cells));
    const selVal = battle.shown(sel);
    for (let i = 0; i < n * n; i++) {
      const el = cells[i];
      const v = battle.shown(i);
      if (!el.classList.contains('wrong')) {
        const ns = !v && battle.notes.get(i);
        if (ns && ns.size) el.innerHTML = `<span class="notes n${n}">${Array.from({ length: n }, (_, k) => `<i>${ns.has(k + 1) ? k + 1 : ''}</i>`).join('')}</span>`;
        else el.textContent = v || '';
      }
      el.classList.toggle('given', given[i]);
      el.classList.toggle('covered', battle.covers.includes(i));
      el.classList.toggle('fake', battle.fakes.has(i));
      el.classList.toggle('fake-seen', !!(battle.mz && battle.mz.seeFakes) && battle.fakes.has(i)); // 盜賊「偵察」：假數字會發光
      el.classList.toggle('selected', i === sel);
      el.classList.toggle('hint-blue', hintBlue.has(i));
      el.classList.toggle('hint-red', hintRed.has(i));
      el.classList.toggle('peer', i !== sel && peers.has(i));
      el.classList.toggle('same', selNum ? v === selNum : i !== sel && !!selVal && v === selVal);
      const sp = battle.special ? battle.special.get(i) : null;
      el.classList.toggle('sp-chest', sp === 'chest');
      el.classList.toggle('sp-bomb', sp === 'bomb');
      el.classList.toggle('sp-gold', sp === 'gold');
    }
    const counts = new Array(n + 1).fill(0);
    grid.forEach(v => counts[v]++);
    padBtns.forEach((b, k) => { b.classList.toggle('done', counts[k + 1] >= n); b.classList.toggle('on', selNum === k + 1); });
  }

  function renderHud() {
    const hearts = [];
    for (let i = 0; i < battle.maxHearts; i++)
      hearts.push(Icons.img(i < battle.hearts ? 'heart' : 'heartEmpty'));
    if (battle.shield > 0) hearts.push(Icons.img('shield'));
    $('#hearts').innerHTML = hearts.join('');
    $('#combo').textContent = battle.combo >= 2 ? `${battle.combo} 連擊 ×${battle.multiplier().toFixed(2).replace(/\.?0+$/, '')}` : '';
    if (mazeCtx) {
      const f = battle.foeInfo();
      $('#gold').innerHTML = `${Icons.img('coin')} ${battle.gold}`;
      $('#mon-name').textContent = f.count > 1 ? `${f.name}（${f.index + 1}/${f.count}）` : f.name;
      $('#hp-fill').style.width = (f.hp / f.max * 100) + '%';
      $('#hp-text').textContent = `${f.count > 1 ? f.index + 1 + '/' + f.count + ' ' : ''}${f.hp}/${f.max}`;
    } else {
      $('#gold').innerHTML = `${Icons.img('coin')} ${game.gold}`;
      $('#mon-name').textContent = battle.monster.name;
      $('#hp-fill').style.width = (battle.hp / battle.maxHp * 100) + '%';
      $('#hp-text').textContent = `${battle.hp} / ${battle.maxHp}`;
    }
    const mv = battle.monster.phases ? `第 ${battle.phase + 1} 段：${battle.phaseDef().name}` : battle.monster.moveName;
    $('#mon-move').textContent = mv;
    if (mazeCtx) renderUlt();
  }

  function renderTimer() {
    const bar = $('.timer-bar');
    const frozen = battle.freezeLeft > 0;
    $('#timer-fill').style.width = Math.min(100, battle.timer / battle.attackTime * 100) + '%';
    bar.classList.toggle('frozen', frozen);
    bar.classList.toggle('danger', !frozen && battle.timer < battle.attackTime * 0.25);
    $('#board').classList.toggle('danger', !frozen && battle.timer < battle.attackTime * 0.25);
    $('#timer-text').innerHTML = frozen
      ? `${Icons.img('freeze')} ${Math.ceil(battle.freezeLeft)} 秒`
      : `${Math.ceil(battle.timer)} 秒`;
    stage.frozen = frozen;
  }

  function render() { renderBoard(); renderHud(); renderTimer(); updateIntensity(); }

  // 盤面邊框閃色：眼睛盯著數字時，用餘光就知道戰況（綠＝填對、金＝爆擊、紅＝被打）
  function boardFx(color, ms) {
    const b = $('#board');
    b.style.setProperty('--fx', color);
    b.classList.add('fx');
    clearTimeout(boardFx.t);
    boardFx.t = setTimeout(() => b.classList.remove('fx'), ms || 450);
  }

  // 怪物倒下時剩下的空格：一格一格長出金幣掉下來（盤面數字先藏起來，輪到才出現）
  let dropMs = 0;
  function coinRain(list, each) {
    const step = Math.min(90, 1100 / list.length);
    dropMs = Math.round(step * list.length) + 400;
    const b = battle;
    toast(`怪物倒下了！剩下 ${list.length} 格變成金幣`);
    list.forEach((i, k) => {
      cells[i].classList.add('dropping');
      setTimeout(() => {
        cells[i].classList.remove('dropping');
        if (battle !== b) return;
        flashCells([i], 'flash-item');
        const wrap = $('#board-wrap'), c = cells[i];
        const el = document.createElement('div');
        el.className = 'coin-drop';
        el.innerHTML = Icons.img('coin');
        el.style.left = (c.offsetLeft + c.offsetWidth / 2) + 'px';
        el.style.top = (c.offsetTop + c.offsetHeight / 2) + 'px';
        el.addEventListener('animationend', () => el.remove());
        $('#board-pops').appendChild(el);
        boardPop(`+${each || 3}`, 'coin', i);
        if (k % 2 === 0) Sound.play('coin');
      }, 120 + step * k);
    });
  }

  // 命中怪物的聲音：跟動畫的「打中」同一刻（約 0.22 秒後）
  function hitSound(name, delay) { setTimeout(() => Sound.play(name), delay == null ? HIT_MS : delay); }

  function flashCells(list, cls) {
    for (const i of list) {
      const el = cells[i];
      el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 650);
    }
  }

  function showCrits(crits, critDamage) {
    if (!crits.length) return;
    flashCells(crits.flatMap(u => u.cells), 'flash-crit');
    stage.crit();
    setTimeout(shakeAll, HIT_MS);
    boardFx('#ffd24a', 650);
    const label = crits.length > 1 ? `爆擊 ×${crits.length}！` : '爆擊！';
    setTimeout(() => { popup(label, 'crit', 'monster'); popup('-' + critDamage, 'crit', 'monster'); }, HIT_MS);
    // 盤面上：在爆擊那一排的中間跳「爆擊 -傷害」
    const mid = crits[0].cells[Math.floor(crits[0].cells.length / 2)];
    setTimeout(() => boardPop(`${label} -${critDamage}`, 'crit', mid), 120);
  }

  function canAct() { return battle && battle.state === 'fighting' && !paused && !ending && !Spirit.busy(); }


  // ---------- 操作 ----------
  // 動畫或特效出錯時：顯示錯誤、盤面照樣更新、輸贏照樣判斷（不讓一個小錯誤把整場戰鬥卡住）
  function enter(v) {
    try { enterInner(v); } catch (err) {
      showErr(err);
      try { render(); if (battle && !ending && battle.state !== 'fighting') finish(battle.state === 'won'); } catch (e2) { /* 略過 */ }
    }
  }
  function enterInner(v) {
    if (!canAct()) return;
    if (noteMode) { // 筆記模式：只記候選數字
      const nr = battle.toggleNote(sel, v);
      if (!nr.ignored) { Sound.play('tap'); renderBoard(); }
      return;
    }
    const r = battle.input(sel, v);
    if (r.ignored) return;
    if (!r.ok) {
      // 填錯：數字紅色閃一下就消失，被反擊扣 1 顆心
      const el = cells[sel];
      el.textContent = v; el.classList.add('wrong');
      setTimeout(() => { el.classList.remove('wrong'); renderBoard(); }, 450);
      Sound.play(r.shielded ? 'shield' : 'wrong');
      boardFx(r.shielded ? '#6ab0ff' : '#ff3b3b', 450);
      if (!r.shielded && !r.wagered && !r.down) buzz(80);
      if (r.down) { /* 怪物已倒下：填錯不會被打 */ } else if (r.wagered) { // 賭徒晶片：扣金幣代替扣心
        boardPop(`${Icons.img('coin')} -${r.wagered}`, 'hurt', sel);
        popup(`-${r.wagered} ${Icons.img('coin')}`, 'hurt', 'hero');
      } else {
        stage.monsterAttack(r.shielded);
        setTimeout(() => hurtPopup(r), LUNGE_HIT_MS);
        boardHurt(r, sel);
      }
      if (SPIRIT_ON && !r.down) spiritHint(v);
      if (r.reflected) hitSound('hitReflect', HIT_MS + 40);
      if (r.reflected) setTimeout(() => popup(`${Icons.img('shield')} 反彈 -${r.reflected}`, 'dmg', 'monster'), 260);
    } else {
      // 填對：選取框留在原格，不自動跳下一格（煦恩指定）
      Sound.play(r.crits.length ? 'crit' : 'correct', r.combo);
      hitSound(r.crits.length ? 'hitCrit' : r.prime ? 'hitPrime' : 'hit');
      buzz(10);
      stage.heroAttack(r.crits.length > 0);
      Sound.play('whoosh');
      { const xs = r.extras || {}, seen = new Set([sel]), more = [...((xs.bomb && xs.bomb.cells) || []), ...((r.chain && r.chain.cells) || [])];
        more.forEach(i => seen.add(i));
        fireBolts([...seen], r.combo, r.crits.length ? 'crit' : r.prime ? 'prime' : 'normal'); }
      if (!r.crits.length) boardFx('#46d28a', 350);
      if (r.unmasked) popup('揭穿假數字！', 'info', 'monster');
      if (hintBlue.size) { hintBlue = new Set(); }
      if (helpGiven && SPIRIT_ON) { helpGiven = false; Spirit.hint(Spirit.LINES.hintDone, 4500); }
      setTimeout(() => popup('-' + r.damage, 'dmg', 'monster'), HIT_MS);
      boardPop('-' + r.damage, 'dmg', sel);
      showCrits(r.crits, r.critDamage);
      showExtras(r);
      if (r.chain) { // 法師「連鎖爆擊」
        setTimeout(() => {
          Sound.play('hitChain');
          flashCells(r.chain.cells, 'flash-item');
          popup(`連鎖 -${r.chain.damage + r.chain.critDamage}`, 'crit', 'monster');
          if (r.chain.crits.length) flashCells(r.chain.crits.flatMap(u => u.cells), 'flash-crit');
        }, 450);
      }
    }
    handleEvents(battle.drainEvents());
    render();
    afterAction(r);
  }

  // 連錯提示（只有教學戰鬥有 battle.hints）：第 1、2 次指出衝突，第 3 次起標藍、只給方向
  function spiritHint(v) {
    const h = Spirit.hintFor(battle, sel, v);
    if (!h) return;
    if (h.kind === 'conflict') { hintRed = new Set([h.cell]); setTimeout(() => { hintRed = new Set(); if (battle) renderBoard(); }, 1500); }
    if (h.kind === 'help') {
      helpGiven = true; hintBlue = new Set(h.cells);
      Spirit.hint(h.intro, 2200);
      setTimeout(() => { if (battle) Spirit.hint(h.text, 9000); }, 2300);
    } else Spirit.hint(h.text, 4000);
    renderBoard();
  }

  // 被打：有防火牆就擋下，沒有就扣 1 顆心
  function hurtPopup(r) {
    if (r.parried) popup(`${Icons.img('shield')} 盾反！`, 'heal', 'hero');
    else if (r.shielded) popup(`${Icons.img('shield')} 防火牆擋下！`, 'heal', 'hero');
    else popup(`-1 ${Icons.img('heart')}`, 'hurt', 'hero');
  }

  // 盤面上的被打回饋：有防火牆只跳字，沒有就晃一下閃紅
  // 怪物衝過來咬到的那一刻（LUNGE_HIT_MS）才出現：沒擋下＝震整個畫面＋紅爪痕；擋下＝只有藍色跳字
  function boardHurt(r, i) {
    const b = battle;
    setTimeout(() => {
      if (battle !== b) return;
      if (r.shielded) { boardPop(`${Icons.img('shield')} ${r.parried ? '盾反！' : '擋下！'}`, 'heal', i); return; }
      boardHit(); shakeAll(); clawFx();
      boardPop(`-1 ${Icons.img('heart')}`, 'hurt', i);
    }, LUNGE_HIT_MS);
  }

  // 怪物招式、魔王換段等事件
  function handleEvents(events) {
    for (const ev of events) {
      const color = battle.monster.pal.M;
      if (ev.type === 'attack') {
        Sound.play(ev.shielded ? 'shield' : 'attack');
        if (!ev.shielded) buzz(80);
        stage.monsterAttack(ev.shielded);
        boardFx(ev.shielded ? '#6ab0ff' : '#ff3b3b', 500);
        setTimeout(() => hurtPopup(ev), LUNGE_HIT_MS);
        boardHurt(ev);
        afterAction(ev);
      } else if (ev.type === 'cover') {
        Sound.play('cast');
        stage.cast(color);
        flashCells(ev.cells, 'flash-cover');
        popup(`黏住 ${ev.cells.length} 格！`, 'info', 'monster');
        if (SPIRIT_ON) moveCard(curMoveName());
      } else if (ev.type === 'foe') { // 迷宮：打倒一隻，下一隻出場
        Sound.play('foe');
        const b = battle;
        stage.die();
        popup('打倒了！下一隻出場', 'crit', 'monster');
        setTimeout(() => { if (battle === b && b.foes[ev.index]) { stage.setMonster(b.foes[ev.index].look); } }, 550);
      } else if (ev.type === 'down') { // 迷宮：最後一隻倒下了，剩下的格子填完撿金幣
        Sound.play('foe');
        stage.die();
        popup('打倒了！', 'crit', 'monster');
        if (ev.cells && ev.cells.length) coinRain(ev.cells, ev.each);
      } else if (ev.type === 'uncover') {
        flashCells(ev.cells, 'flash-item');
      } else if (ev.type === 'fake') {
        Sound.play(battle.monster.map === 'can' ? 'spam' : 'cast');
        stage.cast(color);
        if (battle.monster.map === 'can') stage.mail();
        popup('嘻嘻…', 'info', 'monster');
        if (SPIRIT_ON) moveCard(curMoveName());
      } else if (ev.type === 'phase') {
        Sound.play('phase');
        stage.phase();
        const name = battle.phaseDef().name;
        setTimeout(() => popup(`第 ${ev.phase + 1} 段：${name}！`, 'crit', 'monster'), 100);
        if (battle.phaseDef().attackTime) toast(`魔王變急躁了，攻擊倒數只剩 ${battle.attackTime} 秒`);
        if (SPIRIT_ON) moveCard(name);
      }
    }
  }

  function afterAction(r) {
    if (r.won) finish(true);
    else if (r.lost) finish(false);
  }

  // 怪物倒下停 1.3 秒再進結果畫面（或迷宮的下一步），不會一填完就跳走
  function finish(won) {
    ending = true;
    if (won) setTimeout(() => stage.die(), 250);
    // 主線：先在戰鬥畫面上蓋一張「修復成功」過場，再淡入結果頁，不要突然切換
    if (!mazeCtx) {
      const isBoss = battle.monster.boss;
      const el = document.createElement('div');
      el.className = 'finish-banner ' + (won ? 'win' : 'lose');
      el.innerHTML = won
        ? `<b>${isBoss ? '亂碼散去了……' : '修復成功！'}</b><small>${esc(battle.monster.name)}被打回原形了</small>`
        : `<b>被亂碼打倒了…</b><small>先喘口氣，再試一次</small>`;
      setTimeout(() => $('#screen-battle').appendChild(el), won ? 700 : 300);
    }
    setTimeout(() => showResult(won), mazeCtx ? (won ? 1300 + dropMs : 900) : (won ? 2400 : 1500));
  }

  function showResult(won) {
    Spirit.clearHint(); hintBlue = new Set(); hintRed = new Set();
    if (mazeCtx) { // 亂碼迷宮：交給迷宮畫面處理（發金幣、掉外掛、結算）
      const b = battle, nodeType = mazeCtx.run.node && mazeCtx.run.node.type, act = mazeCtx.run.act;
      mazeCtx = null; battle = null;
      mazeUI.onBattleEnd(won, b);
      if (won) { // 迷宮裡的戰鬥也掉裝備：普通怪 10%、精英與幕王 40%、最後的守門怪一定掉
        const d = Gear.drop(game, nodeType === 'boss' && act >= 3 ? 'boss' : nodeType === 'elite' || nodeType === 'boss' ? 'elite' : 'normal');
        if (d) { save(); setTimeout(() => showDrop(d), 500); }
      }
      return;
    }
    const m = battle.monster, tut = monsterIdx === 'tut';
    const sec = Math.round(battle.elapsed);
    const time = `${Math.floor(sec / 60)} 分 ${sec % 60} 秒`;
    let reward = 0, firstTime = false, dailyRes = null, next = '', finalTut = false;
    if (won) {
      firstTime = !game.dex[m.id] && !m.daily;
      if (tut) { // 教學：不給金幣、經驗，不掉裝備；打完第 2 場教學就完成、裂縫打開
        game.dex[m.id] = (game.dex[m.id] || 0) + 1;
        game.tut = Math.max(game.tut, tutIdx + 1);
        if (game.tut >= 2) { game.maze.unlocked = true; finalTut = true; }
        next = finalTut ? '教學完成了！裂縫打開了。' : '再打一場練習，就能走進裂縫了。';
      } else if (monsterIdx === 'daily') { // 每日挑戰規則照舊
        reward = Hero.goldBonus(game, battle.holes * 2 + battle.maxCombo * 2);
        game.gold += reward;
        dailyRes = Daily.recordWin(game, dailyDate, sec);
      } else game.dex[m.id] = (game.dex[m.id] || 0) + 1; // 測試網址的單場戰鬥
    }
    save();
    $('#result-title').textContent = won ? '修復成功！' : '被亂碼打倒了…';
    $('#result-sub').textContent = won ? `${m.name}被打回原形了` : `${m.name}還在搗亂，再試一次吧`;
    $('#result-ending').textContent = next;
    $('#result-ending').classList.toggle('hidden', !next);
    $('#btn-result-dex').classList.toggle('hidden', !firstTime);
    $('#btn-result-town').classList.add('hidden');
    const rows = [['用時', time], ['最高連擊', battle.maxCombo], ['填錯', battle.mistakes + ' 次']];
    if (won && !tut) rows.push(['金幣', '+' + reward]);
    if (dailyRes) rows.push(['每日挑戰', dailyRes.again ? '今天已經領過獎勵了' : `+${dailyRes.gold} 金幣（連續 ${dailyRes.streak} 天）`]);
    $('#result-stats').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    $('#btn-again').textContent = !won ? '重試' : tut ? '下一場' : '再打一場';
    $('#btn-again').classList.toggle('hidden', finalTut);
    $('#btn-home').classList.toggle('hidden', finalTut);
    battle = null;
    document.querySelectorAll('.finish-banner').forEach(e => e.remove());
    Sound.play(won ? 'win' : 'lose');
    show('screen-result');
    if (finalTut) setTimeout(() => { renderTown(); show('screen-start'); }, 1500); // 教學完成：回主畫面（不再選職業）
  }

  let choices = [], pausedTrack = null;
  
  function setPaused(p) {
    if (!battle || battle.state !== 'fighting' || ending) return;
    if (p === paused) return;
    paused = p;
    $('#pause-layer').classList.toggle('hidden', !p);
    // 暫停時配樂也停，繼續時接回原本那首（2026-11-14 煦恩試玩回饋）
    if (p) { pausedTrack = Sound.current(); Sound.music(null); }
    else if (pausedTrack) { Sound.music(pausedTrack); pausedTrack = null; }
  }

  function goHome() {
    if (mazeCtx) { // 迷宮撤退：回裂縫入口，這一關要重打
      mazeCtx = null; battle = null; paused = false; pausedTrack = null;
      mazeUI.open(false);
      return;
    }
    battle = null; paused = false; pausedTrack = null; renderTown(); show('screen-start');
  }

  // 亂碼迷宮的畫面（mazeui.js）2026-11-19 收起來（不再載入，tag sudoku-before-wave 找得回來）；留空殼讓舊程式呼叫到也不會壞
  const mazeUI = { open() { goHome(); }, ending: () => false, onBattleEnd() {} };

  // 波次模式（2026-11-19 主玩法）：規則 wave.js、畫面 waveui.js
  const waveUI = WaveUI.create({
    game: () => game, save, show, spiritOn: () => SPIRIT_ON, freeUlt: testUltOn, testEvo: testEvoOn,
    kingFirst: () => !Town.normalizeStory(game).ending,
    onExit: where => { if (where === 'tutDone') { testOpen(false); Town.normalizeStory(game).guide = 'on'; game.maze.shards += GUIDE_SHARDS; } renderTown(); show('screen-start'); },
  });

  function moveSel(dr, dc) {
    const n = battle.n;
    const r = Math.min(n - 1, Math.max(0, Math.floor(sel / n) + dr));
    const c = Math.min(n - 1, Math.max(0, (sel % n) + dc));
    select(r * n + c);
  }

  // ---------- 主畫面＝階梯小鎮（2026-12-01）：點店、工作台、人類、乖碼怪、彈彈、主角、裂縫都在這一張，不用換頁 ----------
  // 圖在 homescene.js；這裡管大小、動畫、點擊和下方彈出的紙卡（#home-sheet）
  const shardImg = () => Icons.img('shard');
  const streetT0 = performance.now();
  const nowT = () => (performance.now() - streetT0) / 1000;
  const sfx = { fixAt: [], questAt: [], appearAt: {}, arriveAt: {}, hide: {} };   // 修好／任務完成／同種又多幾隻／全新一種走回家的時間；hide＝還沒輪到走回家的居民先不畫
  const hm = { lay: null, running: false, last: 0, zoomAt: 0, talk: 0 };
  const homeOn = () => $('#screen-start').classList.contains('active');
  const sheetOpen = () => !$('#home-sheet').classList.contains('hidden');
  const charId = () => (game.wave && Wave.CHARS[game.wave.char] ? game.wave.char : 'xiu');
  // 12/4 英文版：存檔裡的預設名字（菲克斯、更舊的小修）當成沒取名，顯示目前語言的名字（英文 Fixel）
  const charName = id => (id === 'xiu' ? I18N.heroName(game.name) : Wave.CHARS[id].name);
  const riftOn = () => Town.riftOpen(game);

  function renderTown() { save(); renderHome(); }   // 花碎片、換角色之後都叫這個（順便存檔）
  function renderHome() {
    $('#home-name').textContent = charName(charId());
    $('#home-shards').textContent = Town.shards(game);
    $('#btn-go').classList.toggle('dot', SHOP_CHAR.some(id => Wave.charCanPay(game, id)));   // 有角色可以解鎖：出發鈕紅點
    $('#home-res').textContent = Town.residentTotal(game);
    const f = $('#home-face'); f.width = f.height = 18;
    HeroArt.draw(f.getContext('2d'), charId(), 3, 3, { calm: true, shadow: false });
    paintHome();
  }
  // 畫面大小：世界固定 90×180，寬高照手機比例補天空和磚牆；按鈕列不蓋到主角（homescene.js 的 layout）
  // 按鈕列藏起來的時候（開場、演戲）量不到位置，用上次量到的，畫面才不會忽大忽小；還沒量過就先打開來量
  function rowTop() {
    const s = $('#screen-start'), off = s.classList.contains('hud-off');
    if (off) s.classList.remove('hud-off');
    const y = $('#home-row').offsetTop - 6;
    if (off) s.classList.add('hud-off');
    return y;
  }
  function layoutHome() {
    const box = $('#screen-start'), cw = box.clientWidth, ch = box.clientHeight;
    if (!cw || !ch) return false;
    const L = hm.lay = HomeScene.layout(cw, ch, rowTop());
    const cv = $('#home-bg'); cv.style.width = L.lw * L.s + 'px'; cv.style.height = L.lh * L.s + 'px';
    return true;
  }
  function paintHome() {
    if (!homeOn() || (!hm.lay && !layoutHome())) return;
    // 還沒演出現的全新居民先藏著（修好店到出現的那幾秒），免得先站在那裡才跳出來
    Town.newResidents(game).forEach(r => { if (r.from === 0 && r.id !== 'm4' && !(r.id in sfx.arriveAt)) sfx.hide[r.id] = true; });
    const z = hm.zoomAt ? Math.min(1, (nowT() - hm.zoomAt) / 0.8) : 0;
    const sc = hm.king ? hm.king.view() : null;
    HomeScene.draw($('#home-bg'), hm.lay, (sc && sc.G) || game, nowT(), { char: charId(), calm: calm(), rift: riftOn(), zoom: z, danDot: game.spirit.seenDay !== Daily.today(), follower: game.follower, folAt: sfx.folAt,
      fixAt: sfx.fixAt, questAt: sfx.questAt, appearAt: sfx.appearAt, arriveAt: calm() ? null : sfx.arriveAt, hide: sfx.hide, ...(sc ? Object.assign(sc, { lift: sc.op || sc.shot ? openLift() : kingLift(), boxH: 150 / hm.lay.s }, sc.G ? { fixAt: null, questAt: null, appearAt: null, arriveAt: null, hide: null } : null) : null) });
  }
  // 演 E1 時整個畫面往上讓多少（世界格）：對話框最高約 130px，牠的腳要在對話框上面
  function kingLift() { const L = hm.lay, z = (1 + HomeScene.ZOOM) * L.s; return Math.max(0, Math.ceil((160 - (L.lh - KingScene.KY - L.oy) * z) / z)); }
  // 開場講話時往上讓多少：對話框約 150px，主角的腳（158）要在上面
  function openLift() { const L = hm.lay; return Math.max(0, Math.ceil(160 + L.oy - (L.lh - 150 / L.s))); }
  // 主畫面開著才畫，每秒約 30 格（開了減少動態 8 格）；離開、分頁在背景、開場故事開著就不畫
  function homeFrame(now) {
    if (!homeOn()) { hm.running = false; return; }
    requestAnimationFrame(homeFrame);
    if (document.hidden || Intro.isOpen() || now - hm.last < (calm() && !hm.zoomAt && !hm.king ? 120 : 30)) return;
    const dt = Math.min(0.1, Math.max(0, now - hm.last) / 1000); hm.last = now;
    if (!hm.zoomAt) Sound.music(hm.king ? hm.king.music : musicFor('screen-start'));   // 演過場時換成那一段的音樂（null＝那段先安靜），演完回到小鎮
    try { if (hm.king) { hm.king.tick(dt); if (hm.king) $('#king-fade').style.opacity = hm.king.fade(); } paintHome(); } catch (err) { if (!homeFrame.bad) { homeFrame.bad = true; console.error(err); showErr(err); } }
  }
  function homeEnter() {
    hm.zoomAt = 0; stopKing(); $('#screen-start').classList.remove('hud-off');
    closeSheet(); layoutHome(); paintHome();
    if (!hm.running) { hm.running = true; requestAnimationFrame(homeFrame); }
    maybeOpening(); maybeGuide(); playNewResidents(); maybeKing(); maybePeek(); maybeDawn();
  }
  $('#king-say').addEventListener('click', () => { if (Spirit.skipType()) return; if (hm.king) { Sound.play('tap'); hm.king.next(); } });
  window.addEventListener('resize', () => { if (homeOn() && layoutHome()) paintHome(); });

  // 新居民：店修好（或打完一局回來），從裂縫走回自己的家，一次一種；出發了才記成看過。開了減少動態、或同種又多幾隻：直接在家跳一下＋閃光
  // 第一隻回到家的乖怪自動當跟班；教學說明、演戲中不跳提示字（頭上的愛心看得到）
  function bringPal() {
    const id = Town.autoPal(game);
    if (!id) return;
    save(); paintHome();
    if (homeOn() && !hm.king && !Spirit.busy()) toast(T('follower.joined', { name: Hero.FOLLOWERS[id].name }));
  }
  let resPlaying = false;
  function playNewResidents() {
    const list = Town.newResidents(game);
    if (!list.length && !resPlaying) bringPal();   // 舊存檔：早就有乖怪回家、還沒帶過跟班
    if (!list.length || resPlaying) return;
    resPlaying = true;
    const step = () => {
      const r = Town.newResidents(game)[0];
      if (!r || !homeOn()) { resPlaying = false; return; }   // 中途離開：沒演完的下次再演
      if (Spirit.busy() || sheetOpen() || Intro.isOpen() || (hm.king && !hm.king.guide) || kingWait()) { setTimeout(step, 400); return; }   // 亂碼之王在演、夥伴在講話、紙卡開著：等一下
      const m = MONSTERS.find(x => x.id === r.id);
      const walk = r.from === 0 && r.id !== 'm4' && !calm();
      if (walk) sfx.arriveAt[r.id] = nowT(); else { sfx.appearAt[r.id] = nowT(); if (r.from === 0) sfx.arriveAt[r.id] = -99; }
      delete sfx.hide[r.id];
      if (r.from > 0) toast(T('home.resMore', { name: m.resName, n: r.to - r.from }));
      game.resSeen = Object.assign({}, game.resSeen, { [r.id]: r.to }); save();
      setTimeout(() => { if (homeOn()) Sound.play('homecome'); }, walk ? (HomeScene.arriveTime(r.id) - 0.45) * 1000 : 100);   // 到家那一下
      setTimeout(bringPal, walk ? HomeScene.arriveTime(r.id) * 1000 : 800);
      setTimeout(step, walk ? HomeScene.arriveTime(r.id) * 1000 + 500 : 1400);
    };
    setTimeout(step, 700);
  }
  // 新角色（12/1 煦恩）：店修好只是有資格，第一次有資格時黑影在店裡探頭（story.peek 記看過沒）；花碎片解鎖才跳出來加入
  const SHOP_CHAR = ['bao', 'lei', 'dun'];
  const nextPeek = () => SHOP_CHAR.find((id, i) => Wave.charOpen(game, id) && !(game.story.peek || {})[i]);
  function maybePeek() {
    if (!SPIRIT_ON || !homeOn() || !riftOn() || !nextPeek()) return;
    clearTimeout(maybePeek.t);
    if (hm.king || Spirit.busy() || sheetOpen() || Intro.isOpen() || hm.zoomAt || resPlaying || Town.newResidents(game).length || kingWait() || toastBusy()) { maybePeek.t = setTimeout(maybePeek, 400); return; }
    const id = nextPeek(), i = SHOP_CHAR.indexOf(id), seen = game.story.peek || {}, P = Spirit.LINES.peek, shop = Town.SHOPS[i].name;
    const lines = [{who:'narr',text:T('echo.hint'+i)+T('echo.echo'+i)}];   // 12/13 煦恩：縮短，旁白併成一句
    const last=Town.allRepaired(game) && !game.story.echoLast && !game.story.ending;
    lines.push(...(Object.keys(seen).length ? P.again(shop) : P.first(shop)).map(text => ({who:'dandan',text})));
    if (!Object.keys(seen).length) lines.push(...Spirit.LINES.peekName(Spirit.LINES.partnerName[i]));   // 12/21 謎團提早：第一次探頭就叫出名字
    if(last){
      lines.push({who:'narr',text:T('echo.last')},{who:'dandan',text:T('echo.invite')});   // 先講店裡動靜，再提示挑戰門
    }
    startUnlock('peek', id, lines, () => { if(last) game.story.echoLast=true; game.story.peek = Object.assign({}, seen, { [i]: true }); save(); goGlow(); maybePeek(); });
  }
  function startUnlock(kind, id, lines, done) {
    closeSheet(); $('#toast').classList.add('hidden'); $('#screen-start').classList.add('hud-off');
    hm.king = UnlockScene.create({ onSound: n => Sound.play(n), kind, id, calm, lines: lines.length, onSay: n => kingSay(lines, n), onHide: () => $('#king-say').classList.add('hidden'),
      onDone: () => { hm.king = null; $('#screen-start').classList.remove('hud-off'); done(); paintHome(); playNewResidents(); } });
    if (kind === 'join') Sound.play('coin');
    paintHome();
  }
  function goGlow() { $('#screen-start').classList.add('guide-go'); }
  function joinChar(id) {
    const r = Wave.unlockChar(game, id);
    if (!r.ok) { toast(r.reason === 'shards' ? POOR : T('common.notNow')); return; }
    const i = SHOP_CHAR.indexOf(id); Town.normalizeStory(game); game.story.partner[i] = true; game.wave.char = id;
    renderTown();
    const end = () => { toast(T('home.charJoined', { name: Spirit.LINES.partnerName[i] })); setTimeout(() => { if (homeOn() && !hm.king) sheetGo(); }, 1400); };
    if (SPIRIT_ON) startUnlock('join', id, Spirit.LINES.partnerJoin[i], end); else end();
  }
  // 打倒亂碼之王，回主畫面才演（12/1 煦恩）：店還沒全修好＝第一次演「好暗、逃跑」；三間店都修好後再打倒＝E1 六句（Town.kingBeaten 決定）。不管按回小鎮還是再一局，下次進主畫面就演；演到全黑才記成看過，中途關掉下次從頭
  const kingWait = () => SPIRIT_ON && Town.kingPending(game);
  function maybeKing() {
    if (!kingWait() || hm.king || !homeOn() || !riftOn()) return;
    if (Spirit.busy() || sheetOpen() || Intro.isOpen() || hm.zoomAt) { clearTimeout(maybeKing.t); maybeKing.t = setTimeout(maybeKing, 400); return; }
    startKing(Town.kingPending(game), false);
  }
  // 主畫面演戲用的對話框（不蓋暗，看得到畫面）
  function kingSay(lines, i) {
    const box = $('#king-say'), L = lines[i];
    Spirit.drawWho(box.querySelector('canvas'), L.who);
    box.querySelector('b').textContent = Spirit.whoName(L.who); box.querySelector('.tx').innerHTML = Spirit.phrase(L.text);
    box.classList.toggle('narr', L.who === 'narr');   // 旁白沒有頭像和名字
    box.querySelector('small').textContent = L.want ? '' : '▼';
    box.classList.remove('hidden');
    Spirit.typeIn(box.querySelector('.tx'));
  }
  function startKing(kind, replay) {
    closeSheet(); $('#toast').classList.add('hidden'); $('#screen-start').classList.add('hud-off');
    const lines = kind === 'dark' ? Spirit.LINES.kingDark : Spirit.LINES.e1;
    hm.king = (kind === 'dark' ? KingScene.createDark : KingScene.create)({
      calm, onSound: n => Sound.play(n),
      onSay: i => { kingSay(lines, i); if (i === 0) Sound.play('hitBomb'); },
      onHide: () => $('#king-say').classList.add('hidden'),
      onEnd: () => { if (!replay) { Town.kingPlayed(game, 'e1'); save(); } renderHome(); },
      onDone: () => { if (kind === 'dark' && !replay) { Town.kingPlayed(game, 'dark'); save(); } hm.king = null; $('#king-fade').style.opacity = 0; $('#screen-start').classList.remove('hud-off'); playNewResidents(); if (!replay) maybeDawn(); },
    });
  }
  // 小鎮天亮（E2，步驟 5）：E1 看過、三間店任務都完成就演一次；三句講完才記成看過，中途關掉下次從頭。等乖怪走到家、新角色探頭完才演
  function maybeDawn() {
    if (!SPIRIT_ON || !homeOn() || !riftOn() || !Town.dawnPending(game)) return;
    clearTimeout(maybeDawn.t);
    if (hm.king || Spirit.busy() || sheetOpen() || Intro.isOpen() || hm.zoomAt || resPlaying || Town.newResidents(game).length || kingWait() || nextPeek()) { maybeDawn.t = setTimeout(maybeDawn, 400); return; }
    startDawn(false);
  }
  // replay＝測試按鈕：不動記號；進度還沒到也看得到全部修好的樣子
  function startDawn(replay) {
    closeSheet(); $('#toast').classList.add('hidden'); $('#screen-start').classList.add('hud-off');
    const L = Spirit.LINES.e2, all = [true, true, true], dex = {};
    Town.RES_IDS.forEach(id => { dex[id] = Math.max(1, game.dex[id] || 0); });
    hm.king = DawnScene.create({
      calm, from: Town.dawn(game) ? 1 : HomeScene.skyK(game.repaired.filter(Boolean).length),
      G: replay ? Object.assign({}, game, { repaired: all, quests: all, dex, story: Object.assign({}, game.story, { ending: true, dawn: true }) }) : null,
      onSay: i => kingSay(L, i), onSound: n => Sound.play(n),
      onHide: () => { $('#king-say').classList.add('hidden'); Sound.play('levelup'); },
      onEnd: () => { if (!replay) { Town.dawnPlayed(game); save(); } },
      onDone: () => { hm.king = null; $('#king-fade').style.opacity = 0; $('#screen-start').classList.remove('hud-off'); renderHome(); playNewResidents(); },
    });
  }
  function stopKing() { hm.king = null; $('#screen-start').classList.remove('guide-res', 'guide-go'); $('#king-say').classList.add('hidden'); $('#king-fade').style.opacity = 0; }

  // ---------- 開場 A2、A3（12/1 步驟 3）：裂縫打開 → 彈彈登場 → 衝進裂縫 → 小教室、教學第一波。走到哪看 Town.openStep，中途離開從那一段接回來 ----------
  function maybeOpening() {
    const st = Town.openStep(game);
    if (!SPIRIT_ON || (st !== 'rift' && st !== 'dan') || !homeOn() || hm.king || Intro.isOpen() || (!DEBUG && !Intro.seen())) return;
    startOpening(st, false);
  }
  // 教學打完回小鎮的說明（只帶一次）：碎片 → 修麵包店 → 工作台
  function maybeGuide() {
    if (!SPIRIT_ON || Town.openStep(game) !== 'done' || !game.story || game.story.guide !== 'on' || hm.king || !homeOn()) return;
    const L = Spirit.LINES.guide;
    $('#screen-start').classList.add('hud-off');
    hm.king = GuideScene.create({
      calm: () => calm(), from: game.repaired[0] ? 1 : 0,
      onSay: (n, s) => { kingSay(L.map((text, k) => ({ who: 'dandan', text, want: s.want })), n); $('#screen-start').classList.toggle('guide-res', !!s.res); $('#screen-start').classList.toggle('guide-go', !!s.go); },
      onHide: () => { $('#king-say').classList.add('hidden'); $('#screen-start').classList.remove('guide-res'); },
      ready: () => game.repaired[0] && !Spirit.busy() && !resPlaying && nowT() - (sfx.fixAt[0] || 0) > 2.2,
      onDone: () => { game.story.guide = ''; save(); hm.king = null; $('#screen-start').classList.remove('hud-off'); paintHome(); maybePeek(); },
    });
    hm.king.start(); paintHome();
  }
  function guideClick(h) {
    const w = hm.king.want;
    if (w === 'shop' && h && (h.k === 'shop' && h.i === 0 || h.id === 'baker')) { Sound.play('tap'); $('#king-say').classList.add('hidden'); sheetShop(0); }
    else if (w === 'bench' && h && h.k === 'bench') { Sound.play('tap'); $('#king-say').classList.add('hidden'); sheetBench(); }
    else if (!w) { if (!Spirit.skipType()) hm.king.next(); }
  }
  // replay＝設定的「重看開場」：照樣整段走完，但不動「看過了」的記號
  function startOpening(from, replay) {
    closeSheet(); $('#screen-start').classList.add('hud-off'); $('#king-fade').style.opacity = 0;
    const lines = Spirit.LINES.opening.map(text => ({ who: 'dandan', text }));
    hm.king = OpenScene.create({
      calm, from, onSound: n => Sound.play(n),
      onPre: () => kingSay([{ who: 'xiu', text: Spirit.LINES.openPre }], 0),
      onSay: i => kingSay(lines, i),
      onHide: () => $('#king-say').classList.add('hidden'),
      onRift: () => { if (!replay) { Town.normalizeStory(game).rift = true; save(); } },
      onDone: () => { if (!replay) { game.spirit.opened = true; save(); } enterRift(() => startTutorial(replay)); },
    });
    paintHome();
  }

  // ----- 紙卡 -----
  function openSheet(html, fn) {
    const el = $('#home-sheet');
    el.innerHTML = `<button class="x" type="button" data-x aria-label="${T('common.close')}">✕</button>${html}`;
    el.onclick = e => { const b = e.target.closest('button'); if (!b) return; Sound.play('tap'); if ('x' in b.dataset) closeSheet(); else fn(b); };
    el.classList.remove('hidden'); $('#screen-start').classList.add('sheet-on');
  }
  function closeSheet() {
    const was = sheetOpen();
    $('#home-sheet').classList.add('hidden'); $('#screen-start').classList.remove('sheet-on');
    if (was && hm.king && hm.king.guide && hm.king.want) {   // 說明中：工作台看過就往下；麵包店修好才往下，沒修就再請他點一次
      const w = hm.king.want;
      setTimeout(() => { if (!hm.king || !hm.king.guide) return; if (w === 'bench' || game.repaired[0]) hm.king.did(w); else $('#king-say').classList.remove('hidden'); }, 60);
    }
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && homeOn() && sheetOpen() && !Spirit.busy()) closeSheet(); });
  const POOR = T('shop.poor');

  // 點店：直接修、直接做任務
  function sheetShop(i) {
    const st = Town.shopStatus(game, i), sh = Town.SHOPS[i], c = Town.cost(game, i);
    openSheet(`<h3>${sh.name}${st === 'broken' ? T('shop.closed') : ''}</h3>` +
      (st==='broken'?'':`<p class="narr">${T('echo.hint'+i)}${T('echo.echo'+i)}</p>`)+
      (st === 'broken' ? `${Spirit.LINES.shopNarr[i] ? `<p class="narr">${Spirit.LINES.shopNarr[i]}</p>` : ''}<p>${T('shop.afterRepair', { fix: sh.fix })}</p>` : st === 'open' ? `<p>${T('shop.active', { fix: sh.fix })}</p><p>${T('shop.questReward', { fix: sh.qfix })}</p>` : `<p>${T('shop.restored')}</p><p>${T('shop.activeBoth', { fix: sh.fix, qfix: sh.qfix })}</p>`) +
      (c ? `<button class="px main" type="button" data-buy>${st === 'broken' ? T('shop.repairBtn') : sh.qname} ${shardImg()}${c}</button>${Town.canPay(game, i) ? '' : `<p class="short">${T('common.short', { n: c - Town.shards(game) })}</p>`}` : ''), () => {
      const r = st === 'broken' ? Town.repair(game, i) : Town.doQuest(game, i);
      if (!r.ok) { toast(r.reason === 'shards' ? POOR : T('common.notNow')); return; }
      Sound.play('coin'); closeSheet();
      if (st === 'broken') { Stats.mark('shop'); sfx.fixAt[i] = nowT(); toast(T('shop.repaired', { name: sh.name, fix: sh.fix }), 2400, true); afterToasts(maybePeek); }
      else { sfx.questAt[i] = nowT(); toast(T('shop.questDone', { name: sh.name, fix: sh.qfix }), 2400, true); }
      renderTown();
      setTimeout(playNewResidents, 1200);   // 店好了，等著回家的居民出現
      setTimeout(maybeDawn, 2600);   // 任務全完成：等乖怪走到家，接小鎮天亮
    });
  }
  // 點頭像或主角：每一局的加成
  function sheetWho() {
    const st = mazeStats().map(r => `<div class="${r.on ? 'up' : ''}"><span>${r.name}</span><span>${r.plus}${r.val}${r.unit}</span></div>`).join('');
    openSheet(`<h3>${T('who.title', { name: esc(charName(charId())) })}</h3><div class="st">${st}</div>` +
      (game.follower ? `<p>${T('who.follower', { name: Hero.FOLLOWERS[game.follower].name })}</p>` : '') + `<button class="px" type="button" data-more>${T('who.more')}</button>`, b => { if ('more' in b.dataset) openStatsPop(); });
  }
  // 出發：先選誰、選難度，再走進裂縫
  function doorOpen() { return Town.allRepaired(game) && !game.story.ending && !game.story.kingWait; }
  function sheetGo(ask) {
    $('#screen-start').classList.remove('guide-go');
    Wave.normalize(game);
    const hardOk = Wave.hardUnlocked(game), diff = game.wave.diff === 'hard' && !hardOk ? 'normal' : game.wave.diff, cur = charId(), c = Wave.CHARS[cur], best = game.wave.best[diff];
    const CB = id => { const open = Wave.charOpen(game, id); return open ? `<button class="px unk ${Wave.charCanPay(game, id) ? 'can' : ''} ${ask === id ? 'on' : ''}" type="button" data-c="${id}">${Spirit.LINES.charLock} ${shardImg()}${Wave.CHARS[id].cost}</button>` : `<button class="px unk" type="button" data-c="${id}">${Icons.img('lock')}${Spirit.LINES.charLock}</button>`; };
    openSheet(`<h3>${T('go.title')}</h3><p>${T('go.who')}</p><div class="opts">${['xiu', 'bao', 'lei', 'dun'].map(id => { if (!Wave.charOwned(game, id)) return CB(id);
        return `<button class="px ${id === cur ? 'on' : ''}" type="button" aria-pressed="${id === cur}" data-c="${id}">${esc(charName(id))}</button>`; }).join('')}</div>
      ${ask ? `<p class="note">${T('go.mystery', { shop: Town.SHOPS[Wave.CHARS[ask].shop].name })}</p><button class="px main" type="button" data-u="${ask}">${T('go.unlock')} ${shardImg()}${Wave.CHARS[ask].cost}</button>${Wave.charCanPay(game, ask) ? '' : `<p class="short">${T('common.short', { n: Wave.CHARS[ask].cost - Town.shards(game) })}</p>`}` : `<p class="note">${c.good}${c.bad ? `；${c.bad}` : ''}</p>`}
      <p>${T('go.diff')}</p><div class="opts t">${Wave.DIFF_IDS.map(id => `<button class="px ${id === diff ? 'on' : ''}" type="button" aria-pressed="${id === diff}" data-d="${id}">${id === 'hard' && !hardOk ? Icons.img('lock') : ''}${Wave.DIFF[id].name}</button>`).join('')}</div>
      <p class="note">${Wave.DIFF[diff].text || T('go.diffDefault')}${best ? T('go.best', { wave: best.wave }) : ''}</p>
      <div class="echo-paths">
      ${doorOpen()?'<button class="px echo-gate" type="button" data-gate><i></i>'+T('echo.gate')+'</button>':''}
      <button class="px main wide" type="button" data-s>${T('go.start')}</button></div>
      ${game.repaired[0]||game.repaired[1]?'<p class="note">'+T('echo.'+Wave.visit(game))+'</p>':''}`, b => {
      const d = b.dataset;
      if (d.c) {
        if (Wave.charOpen(game, d.c)) { sheetGo(d.c); return; }
        if (!Wave.charOwned(game, d.c)) { toast(T('go.lockedHint', { shop: Town.SHOPS[Wave.CHARS[d.c].shop].name })); return; }
        game.wave.char = d.c; renderTown(); sheetGo();
      } else if (d.d) {
        if (d.d === 'hard' && !hardOk) { toast(T('go.hardLocked', { n: Wave.HARD_NEED }), 2400); return; }
        game.wave.diff = d.d; save(); sheetGo();
      } else if (d.u) joinChar(d.u);
      else if ('gate' in d && doorOpen()) {
        const met=game.wave.kingCine, stage=Math.min(4,game.wave.knocks||0);
        openSheet(`<h3>${T('echo.gate')}</h3><div class="echo-door"><i></i></div>
          <p>${T(met?'echo.p'+stage:'echo.first')}</p>
          <p class="note">${met?T('echo.left',{n:100-20*stage}):T('echo.last')}</p>
          <button class="px main wide" data-knock>${T(met?'echo.fight':'echo.enter')}</button>`,
          b=>{if ('knock' in b.dataset && doorOpen()) enterRift(()=>waveUI.start({door:true,diff,char:charId()}));});
      }
      else if ('s' in d) enterRift(() => waveUI.start({ diff, char: charId() }));
    });
  }
  // 衝進裂縫，再開打
  function enterRift(fn) {
    closeSheet(); $('#screen-start').classList.add('hud-off'); hm.zoomAt = nowT();
    setTimeout(() => { hm.zoomAt = 0; $('#screen-start').classList.remove('hud-off'); if (homeOn()) fn(); }, calm() ? 100 : 800);
  }
  // 出發鈕、點裂縫：教學沒打完＝彈彈帶你打第一波；其他＝選角、選難度
  function go() { if (game.tut < 2) enterRift(() => startTutorial()); else sheetGo(); }
  // 工作台：永久升級
  function sheetBench() {
    openSheet(`<h3>${T('bench.title')}</h3><p class="narr">${T('spirit.guide.6')}</p>${Town.BENCH.map(b => { const lv = Town.benchLv(game, b.id), c = Town.benchCost(game, b.id), pay = Town.benchCanPay(game, b.id);
      return `<div class="bn"><span><b>${b.name}</b> Lv ${lv}/${b.costs.length}<br>${b.text}${c && !pay ? `<br><small class="short">${T('common.short', { n: c - Town.shards(game) })}</small>` : ''}</span>${c ? `<button class="px main${pay ? '' : ' poor'}" type="button" data-b="${b.id}" aria-label="${T('bench.upgradeLabel', { name: b.name, cost: c })}">${shardImg()}${c}</button>` : `<b>${T('bench.max')}</b>`}</div>`; }).join('')}`, b => {
      const r = Town.upgradeBench(game, b.dataset.b);
      if (!r.ok) { toast(r.reason === 'shards' ? POOR : T('common.notNow'), 1800, true); return; }
      Sound.play('coin');
      const d = Town.BENCH.find(x => x.id === b.dataset.b);
      renderTown(); sheetBench(); toast(T('bench.upgraded', { name: d.name, lv: r.level, text: d.text }), 2000);
    });
  }
  function humanSay(id) {
    const h = Spirit.LINES.humans[id], L = h[Town.humanState(game, id)] || h.happy;
    homeTalk({ who: id, text: L[hm.talk++ % L.length] });
  }
  // 居民講話：跟彈彈一樣跳對話框（12/1 煦恩）
  function homeTalk(item) {
    $('#toast').classList.add('hidden'); $('#screen-start').classList.add('hud-off');
    Spirit.talk([].concat(item), () => { $('#screen-start').classList.remove('hud-off'); });
  }
  function pokeDan() {
    $('#screen-start').classList.add('hud-off');
    Spirit.poke({ game: () => game, save, today: () => Daily.today(), here: () => homeOn() && !sheetOpen() && !hm.zoomAt }, () => { $('#screen-start').classList.remove('hud-off'); });
  }
  $('#home-bg').addEventListener('click', e => {
    if (hm.king && hm.king.guide && !sheetOpen()) { const r0 = e.currentTarget.getBoundingClientRect(), t = HomeScene.shotHit(e.clientX - r0.left, e.clientY - r0.top); guideClick(t); return; }
    if (hm.king && hm.king.guide && sheetOpen()) return;
    if (hm.zoomAt || hm.king || Spirit.busy() || !hm.lay) return;
    if (sheetOpen()) { closeSheet(); return; }
    const r = e.currentTarget.getBoundingClientRect(), L = hm.lay;
    const h = HomeScene.hit((e.clientX - r.left) / L.s - L.ox, (e.clientY - r.top) / L.s - L.oy);
    if (!h) return;
    Sound.play('tap');
    if (h.k === 'shop') sheetShop(h.i);
    else if (h.k === 'bench') sheetBench();
    else if (h.k === 'rift') go();
    else if (h.k === 'hero') sheetWho();
    else if (h.k === 'dan') pokeDan();
    else if (h.k === 'hum') humanSay(h.id);
    else if (h.k === 'cat') homeTalk(Spirit.LINES.cat);
    else if (h.k === 'fol') { sfx.folAt = nowT(); clearTimeout(hm.folT); hm.folT = setTimeout(() => { if (homeOn() && !hm.king && !Spirit.busy() && !sheetOpen()) homeTalk({ who: 'narr', text: `${Hero.FOLLOWERS[game.follower].name}${Spirit.LINES.follower}` }); }, calm() ? 0 : 1300); }
    else if (h.k === 'res') { const m = MONSTERS.find(x => x.id === h.id); homeTalk({ who: h.id, text: m.job }); }
  });
  $('#btn-who').addEventListener('click', () => { Sound.play('tap'); if (sheetOpen()) closeSheet(); else sheetWho(); });
  $('#btn-go').addEventListener('click', () => { Sound.play('tap'); go(); });
  $('#btn-dex').innerHTML = `${Icons.img('book')}${T('home.dexBtn')}`;
  $('#btn-set').innerHTML = `${Icons.img('cog')}${T('home.setBtn')}`;
  $('#btn-dex').addEventListener('click', () => { Sound.play('tap'); showDex(); });
  $('#btn-set').addEventListener('click', () => { Sound.play('tap'); show('screen-settings'); });
  $('#home-ic-shard').innerHTML = shardImg(); $('#home-ic-res').innerHTML = Icons.img('house');

  // 每一局的能力值總覽（小鎮修店＋修復工作台；波次用，2026-11-19）：沒有加成的列 on=false
  function mazeStats() {
    const B = Town.runBonus(game);
    return [
      ['hp', Wave.CFG.hp + B.hp, '', Wave.CFG.hp], ['reroll', B.reroll, T('unit.times'), 0], ['boardStop', B.boardStop, T('unit.cells'), 0], ['slow', B.slowOnce ? B.slowT : 0, T('unit.seconds'), 0], ['speed', Math.round((1 - B.speed) * 100), '%', 0],
      ['shard', Math.round(B.shardMul * 100), '%', 0], ['elite', Math.round(B.eliteDmg * 100), '%', 0], ['rare', B.rarePool ? 1 : 0, '', 0],
    ].map(([id, v, unit, base]) => ({ name: T('who.stat.' + id), unit: id === 'rare' ? '' : unit, on: v > base,
      val: id === 'rare' ? (v ? T('who.rare.yes') : T('who.rare.no')) : id === 'speed' ? (v ? '−' + v : '0') : String(v),
      plus: ['reroll', 'shard', 'elite'].includes(id) && v > 0 ? '+' : '' }));
  }

  // 能力值明細：每一項列出基本值、職業、技能、裝備各加多少（數字和 Hero.battleOpts／goldBonus 同一份規則）
  function statSources() {
    const row = (name, v, tag) => v ? [name, v, tag] : null;
    const R = game.repaired, Q = game.quests, TB = Town.BONUS, lv = id => Town.benchLv(game, id);
    return [
      { name: T('who.stat.hp'), unit: '', rows: [[T('stats.base'), Wave.CFG.hp, ''], row(Town.SHOPS[0].name, R[0] ? TB.hp : 0, T('stats.tag.town')), row(T('stats.shopQuest', { shop: Town.SHOPS[0].name }), Q[0] ? TB.qhp : 0, T('stats.tag.town')), row(T('bench.battery.name'), TB.battery * lv('battery'), T('stats.tag.bench'))] },
      { name: T('who.stat.reroll'), unit: T('unit.times'), rows: [row(T('bench.dice.name'), lv('dice'), T('stats.tag.bench'))] },
      { name: T('who.stat.boardStop'), unit: T('unit.cells'), rows: [row(Town.SHOPS[1].name, R[1] ? TB.boardStop : 0, T('stats.tag.town'))] },
      { name: T('who.stat.slow'), unit: T('unit.seconds'), note: T('stats.slow.note'), rows: [row(T('stats.shopQuest', { shop: Town.SHOPS[1].name }), Q[1] ? TB.slowT : 0, T('stats.tag.town'))] },
      { name: T('stats.speed'), unit: '%', rows: [row(T('bench.clock.name'), Math.round(TB.clock * 100 * lv('clock')), T('stats.tag.bench'))] },
      { name: T('stats.shard'), unit: '%', rows: [row(T('bench.net.name'), Math.round(TB.net * 100 * lv('net')), T('stats.tag.bench'))] },
      { name: T('stats.elite'), unit: '%', rows: [row(T('bench.hunter.name'), Math.round(TB.hunter * 100 * lv('hunter')), T('stats.tag.bench'))] },
      ...(Rune.on() ? [{ name: T('stats.rune'), unit: '%', rows: [row(T('bench.rune.name'), Math.round(TB.rune * 100 * lv('rune')), T('stats.tag.bench'))] }] : []),
      { name: T('stats.rare'), unit: '', note: T('stats.rare.note'), rows: [row(Town.SHOPS[2].name, R[2] ? 1 : 0, T('stats.tag.town'))] },
      { name: T('stats.unlock'), unit: '', note: T('stats.unlock.note'), rows: [row(T('stats.shopQuest', { shop: Town.SHOPS[2].name }), Q[2] ? 1 : 0, T('stats.tag.town'))] },
    ].map(s => { s.rows = s.rows.filter(Boolean); return s; });
  }
  function openStatsPop() {
    const fmt = n => String(Math.round(n * 10) / 10);
    $('#stats-body').innerHTML = statSources().map(s => {
      const sum = s.rows.reduce((a, r) => a + r[1], 0), plus = sum > 0 ? '+' : '';
      return `<div class="stats-sec"><h4>${s.name}<span>${plus}${fmt(sum)}${s.unit}</span></h4>` +
        (s.rows.length ? s.rows.map(r => `<div class="row"><span>${esc(r[0])}<i>${r[2]}</i></span><span>${r[2] === '' ? '' : '+'}${fmt(r[1])}${s.unit}</span></div>`).join('') : T('stats.none')) +
        (s.note && s.rows.length ? `<div class="none">${s.note}</div>` : '') + '</div>';
    }).join('');
    $('#stats-gear').classList.add('hidden'); // 裝備先收起來
    $('#stats-pop').classList.remove('hidden');
  }
  $('#stats-close').addEventListener('click', () => $('#stats-pop').classList.add('hidden'));
  $('#stats-pop').addEventListener('click', e => { if (e.target.id === 'stats-pop') $('#stats-pop').classList.add('hidden'); });
  $('#stats-gear').addEventListener('click', () => { $('#stats-pop').classList.add('hidden'); showGear(); });

  // ---------- 裝備 ----------
  let gearSel = null, gearTab = 'all'; // 選到的裝備 { slot, id }；格子篩選 all／hat／cloth／weapon
  const gearIcon = (slot, id) => `<img class="gear-ico" src="${Avatar.iconUrl(slot, id)}" alt="">`;
  const rarOf = id => (Gear.GEAR[id] ? Gear.GEAR[id].rarity : 0);

  const STAT_LABEL = { dur: ['攻擊倒數', ' 秒'], peek: ['開場多填', ' 格'], crit: ['爆擊傷害', '%'], combo: ['連擊加成', '%'], gold: ['金幣加成', '%'], heart: ['愛心上限', ''] };
  const fmtN = n => String(Math.round(n * 10) / 10);
  // 一件裝備的主能力、副能力（迷宮數值）；級數用目前等級。subOverride：假設副能力換成這個
  function statLines(id, subOverride) {
    const g = subOverride ? Object.assign({}, game, { gear: Object.assign({}, game.gear, { sub: Object.assign({}, game.gear.sub, { [id]: subOverride }) }) }) : game;
    const st = Gear.statsOf(g, id), sub = Gear.subOf(g, id), mainKeys = Object.keys(Gear.GEAR[id].stats);
    return Object.keys(st).map(k => ({ k, v: Gear.mazeVal(k, st[k]), tag: Gear.GEAR[id].cls ? '' : (k === sub && !mainKeys.includes(k) ? '副' : k === sub ? '主＋副' : '主') }));
  }
  const statLinesHtml = (id, subOverride) => statLines(id, subOverride).map(x => `<li>${x.tag ? `<i class="st-tag ${x.tag === '副' ? 'sub' : 'main'}">${x.tag}</i>` : ''}${STAT_LABEL[x.k][0]} +${fmtN(x.v)}${STAT_LABEL[x.k][1]}</li>`).join('');
  // 穿上後的能力比較：每種有變的一行 目前 → 穿上後（變多綠色 ↑、變少紅色 ↓）
  function compareHtml(slot, id, subOverride) {
    const rows = Gear.compare(game, slot, id, subOverride);
    if (!rows.length) return '<p class="cmp-none">能力沒有變化</p>';
    return '<ul class="cmp">' + rows.map(r => {
      const [name, unit] = STAT_LABEL[r.stat], up = r.to > r.from;
      return `<li><span>${name}</span><span>${fmtN(r.from)}${unit} → <b class="${up ? 'up' : 'down'}">${fmtN(r.to)}${unit} ${up ? '↑' : '↓'}</b></span></li>`;
    }).join('') + '</ul>';
  }

  // 掉落／補給箱結果的一行（圖示＋名字＋品質＋新裝備或碎片）
  function dropLine(res) {
    const slot = Gear.GEAR[res.id].slot, it = Avatar.find(slot, res.id);
    return `${gearIcon(slot, res.id)}<b class="r${res.rarity}">${it.name}</b><i class="rar r${res.rarity}">${Gear.RARITY[res.rarity].name}</i>` +
      (res.choice ? '<small>已經有了，但副能力不同</small>' : res.dupe ? `<small>已經有了 → 碎片 +${res.shards}</small>` : '<small>新裝備！</small>');
  }
  let dropCur = null; // 提示框現在顯示的那一件
  function closeDrop() {
    $('#drop-pop').classList.add('hidden');
    if (dropCur && dropCur.choice && !dropCur.resolved) { Gear.resolveDupe(game, dropCur, 'shards'); save(); } // 沒選就當作拿碎片
    dropCur = null;
  }
  function showDrop(res, title) {
    const el = $('#drop-pop');
    if (dropCur && dropCur !== res) closeDrop();
    dropCur = res;
    const slot = Gear.GEAR[res.id].slot, worn = game.look[slot] === res.id;
    const cur = Avatar.find(slot, game.look[slot]);
    let body = '', btns = '', sticky = false;
    if (res.choice) { // 重複撿到、副能力不同：換新副能力或拿碎片
      const o = STAT_LABEL[res.oldSub], n = STAT_LABEL[res.newSub];
      body = `<p class="dp-sub">目前副能力：${o[0]}　→　新的：<b>${n[0]}</b></p>${worn ? compareHtml(slot, res.id, res.newSub) : ''}`;
      btns = `<button class="btn btn-small dp-swap">換成新副能力</button><button class="btn btn-small dp-shards">拿 ${res.shards} 個裝備碎片</button>`;
      sticky = true;
    } else if (!res.dupe) {
      body = `<ul class="gi-stats dp-stats">${statLinesHtml(res.id)}</ul>` + (worn ? '' : `<p class="cmp-title">穿上後（目前：${esc(cur ? cur.name : '無')}）</p>${compareHtml(slot, res.id)}`);
      btns = worn ? '' : `<button class="btn btn-small dp-wear" data-slot="${slot}" data-id="${res.id}">穿上</button><button class="btn btn-small dp-keep">先收著</button>`;
      sticky = !worn;
    }
    el.innerHTML = `<span class="dp-title">${title || '掉到裝備了！'}</span><span class="dp-line">${dropLine(res)}</span>${body}${btns ? `<div class="dp-btns">${btns}</div>` : ''}`;
    el.classList.remove('hidden');
    el.classList.toggle('sticky', sticky);
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    Sound.play(res.rarity === 3 ? 'levelup' : 'coin');
    clearTimeout(showDrop.t);
    if (!sticky) showDrop.t = setTimeout(() => { if (dropCur === res) closeDrop(); }, 3200); // 有比較或要選擇的，停到玩家按為止
  }
  $('#drop-pop').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('dp-keep')) { Sound.play('tap'); closeDrop(); return; }
    if (b.classList.contains('dp-swap') || b.classList.contains('dp-shards')) {
      const how = b.classList.contains('dp-swap') ? 'swap' : 'shards', r = dropCur;
      if (!r || !Gear.resolveDupe(game, r, how).ok) return;
      Sound.play(how === 'swap' ? 'levelup' : 'coin'); save(); toast(how === 'swap' ? '副能力換成新的了' : `拿到 ${r.shards} 個裝備碎片`);
      dropCur = null; $('#drop-pop').classList.add('hidden');
      if ($('#screen-gear').classList.contains('active')) renderGear();
      return;
    }
    if (!b.classList.contains('dp-wear')) return;
    const slot = b.dataset.slot, id = b.dataset.id;
    if (!Avatar.equip(game, slot, id).ok) return;
    save(); Sound.play('tap');
    dropCur = null;
    $('#drop-pop').classList.remove('sticky');
    $('#drop-pop').innerHTML = `<span class="dp-title">已經穿上了！</span>`;
    clearTimeout(showDrop.t);
    showDrop.t = setTimeout(() => $('#drop-pop').classList.add('hidden'), 1200);
    if ($('#screen-gear').classList.contains('active')) { gearSel = { slot, id }; renderGear(); }
  });

  function ensureGearSel() {
    if (gearSel && Avatar.find(gearSel.slot, gearSel.id) && Avatar.owns(game, gearSel.slot, gearSel.id)) return;
    gearSel = { slot: 'hat', id: game.look.hat };
  }

  function renderGear() {
    ensureGearSel();
    $('#gear-top').innerHTML = `<span class="gold">${Icons.img('coin')} ${game.gold}</span><span class="tb-shard">${Icons.img('scrap')} ${Gear.shards(game)}</span>`;
    Avatar.preview($('#gear-pic'), heroLook(), 0);
    document.querySelectorAll('.gslot').forEach(b => {
      const slot = b.dataset.slot, id = game.look[slot];
      b.className = 'gslot r' + rarOf(id) + (gearSel.slot === slot && gearSel.id === id ? ' sel' : '');
      b.innerHTML = gearIcon(slot, id);
    });
    // 5 個部位列表：部位・主能力種類，右邊是目前穿的；點一列就列出那個部位擁有的裝備
    $('#gear-tabs').innerHTML = `<button class="gtab all${gearTab === 'all' ? ' on' : ''}" data-tab="all">全部</button>` +
      Gear.SLOTS.map(sl => {
        const cid = game.look[sl], c = Avatar.find(sl, cid), main = STAT_LABEL[Gear.MAIN[sl][0]][0];
        return `<button class="gtab row${gearTab === sl ? ' on' : ''}" data-tab="${sl}">${gearIcon(sl, cid)}<span class="gt-name">${Avatar.SLOT_NAME[sl]}<small>主能力：${main}</small></span><span class="gt-cur">${esc(c ? c.name : '')}</span></button>`;
      }).join('');
    // 擁有的裝備：4 欄方格，品質用邊框色
    const slots = gearTab === 'all' ? Gear.SLOTS : [gearTab];
    const cells = [];
    for (const slot of slots) {
      const list = Avatar.ITEMS[slot].filter(x => Avatar.owns(game, slot, x.id))
        .sort((a, b) => rarOf(b.id) - rarOf(a.id) || Avatar.ITEMS[slot].indexOf(a) - Avatar.ITEMS[slot].indexOf(b));
      for (const x of list) {
        const sel = gearSel.slot === slot && gearSel.id === x.id, worn = game.look[slot] === x.id;
        cells.push(`<button class="gcell r${rarOf(x.id)}${sel ? ' sel' : ''}${worn ? ' worn' : ''}" data-slot="${slot}" data-id="${x.id}" aria-label="${x.name}">${gearIcon(slot, x.id)}` +
          (Gear.GEAR[x.id] ? `<span class="gc-lv">Lv${Gear.lv(game, x.id)}</span>` : '') +
          (x.cls ? `<span class="gc-cls">${Icons.img('star')}</span>` : '') + (worn ? '<span class="gc-worn"></span>' : '') + '</button>');
      }
    }
    $('#gear-grid').innerHTML = cells.join('');
    // 選到的那件：名字、品質、Lv、能力
    const { slot, id } = gearSel, it = Avatar.find(slot, id), def = Gear.GEAR[id];
    let info;
    if (!def) info = `<div class="gi-head"><b>${it.name}</b></div><p class="gi-none">起始裝備，沒有額外能力</p>`;
    else {
      const lvNow = Gear.lv(game, id), R = Gear.RARITY[def.rarity];
      const next = lvNow < Gear.MAX_LV ? Object.entries(Gear.statsAtLevel(game, id, lvNow + 1)).map(([s, n]) => Gear.mazeText(s, n)).join('、') : '';
      info = `<div class="gi-head"><b>${it.name}</b><i class="rar r${def.rarity}">${R.name}</i>${def.cls ? `<i class="rar cls">${Hero.CLASSES[def.cls].name}專屬</i>` : ''}<span class="gi-lv">Lv ${lvNow}/${Gear.MAX_LV}</span></div>` +
        `<ul class="gi-stats">${statLinesHtml(id)}</ul>` +
        (next ? `<p class="gi-next">升到 Lv ${lvNow + 1}：${next}</p>` : '<p class="gi-next">已經滿級了</p>');
    }
    const worn = game.look[slot] === id;
    if (!worn && def) { const c = Avatar.find(slot, game.look[slot]); info += `<p class="cmp-title">換上後（目前：${esc(c ? c.name : '')}）</p>${compareHtml(slot, id)}`; }
    else if (!worn) { const c = Avatar.find(slot, game.look[slot]); info += `<p class="cmp-title">換上後（目前：${esc(c ? c.name : '')}）</p>${compareHtml(slot, id)}`; }
    $('#gear-info').innerHTML = info;
    $('#gear-equip').textContent = worn ? '穿著中' : '換上';
    $('#gear-equip').classList.toggle('on', worn);
    const nxt = def && Gear.lv(game, id) < Gear.MAX_LV ? Gear.UPGRADE_COST[Gear.lv(game, id)] : 0;
    $('#gear-up').innerHTML = `${Icons.img('scrap')} ${def ? (nxt ? `升級（碎片 ${nxt}）` : '滿級') : '升級'}`;
    $('#gear-crate').innerHTML = `補給箱（${Icons.img('coin')}${Gear.CRATE_PRICE}）`;
    const tot = Gear.mazeTotalText(game);
    $('#gear-total').innerHTML = tot.length ? tot.map(t => `<span class="chip">${t}</span>`).join('') : '<span class="hero-none">穿上有能力的裝備，這裡就會有加成</span>';
    $('#gear-total').insertAdjacentHTML('afterbegin', '<span class="chip gear-tag">迷宮中</span>');
  }

  // from：'maze' 時，返回鍵回到迷宮（迷宮中也能換裝備）
  let gearFrom = 'home';
  function showGear(from) { gearFrom = from === 'maze' ? 'maze' : 'home'; gearSel = null; gearTab = 'all'; renderGear(); show('screen-gear'); }

  $('#gear-grid').addEventListener('click', e => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    Sound.play('tap');
    gearSel = { slot: b.dataset.slot, id: b.dataset.id };
    renderGear();
  });
  document.querySelectorAll('.gslot').forEach(b => b.addEventListener('click', () => {
    Sound.play('tap');
    gearTab = b.dataset.slot;
    gearSel = { slot: b.dataset.slot, id: game.look[b.dataset.slot] };
    renderGear();
  }));
  $('#gear-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    Sound.play('tap');
    gearTab = b.dataset.tab;
    renderGear();
  });
  $('#gear-equip').addEventListener('click', () => {
    ensureGearSel();
    const { slot, id } = gearSel;
    if (game.look[slot] === id) { toast('已經穿著了'); return; }
    if (!Avatar.equip(game, slot, id).ok) { toast('還沒有這件裝備'); return; }
    Sound.play('tap');
    save(); renderGear();
  });
  $('#gear-up').addEventListener('click', () => {
    ensureGearSel();
    const { id } = gearSel, r = Gear.upgrade(game, id);
    if (!r.ok) {
      toast(r.reason === 'shards' ? `碎片不夠，還差 ${r.short} 個` : r.reason === 'max' ? '已經是滿級了' : '起始裝備沒有能力，不能升級');
      return;
    }
    Sound.play('levelup');
    toast(`${Avatar.find(gearSel.slot, id).name}升到 Lv ${r.level} 了！`);
    save(); renderGear();
  });
  $('#gear-crate').addEventListener('click', () => {
    const r = Gear.crate(game);
    if (!r.ok) { toast(`金幣不夠，還差 ${r.short}`); return; }
    save();
    gearTab = 'all';
    gearSel = { slot: Gear.GEAR[r.id].slot, id: r.id };
    renderGear();
    showDrop(r, '補給箱開出：');
  });
  $('#btn-gear-back').addEventListener('click', () => { if (gearFrom === 'maze') { gearFrom = 'home'; mazeUI.open(false); } else goHome(); });
  $('#btn-settings-back').addEventListener('click', goHome);

  // ---------- 居民名冊（11/24 小鎮改版：原本的怪物圖鑑）----------
  function drawResPic(cv, id, known, wait) {
    cv.width = 28; cv.height = 24;
    const g = cv.getContext('2d'), sz = ResArt.size(id), ox = id === 'm4' ? 2 : Math.floor((28 - sz.w) / 2), oy = 24 - sz.h - 2;
    g.clearRect(0, 0, 28, 24);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(ox + 1, oy + sz.h, sz.w - 2, 1);
    if (known) ResArt.draw(g, id, ox, oy, 1.4); else ResArt.drawBad(g, id, ox, oy, wait ? 'gray' : true);
  }
  function showDex() {
    const list = $('#dex-list');
    list.innerHTML = '';
    // 11/25 綁店：known＝打倒過而且店條件達成（回家了）；wait＝打倒過但店還壞著（灰色剪影＋？？？，11/29 不解釋）
    const got = MONSTERS.filter(m => Town.residents(game, m.id) > 0).length, waitN = MONSTERS.filter(m => Town.resWaiting(game, m.id)).length;
    const pages=game.wave.notes||{};
    $('#dex-count').textContent = T('echo.diary',{n:MONSTERS.filter(m=>pages[m.id]>=6).length})+'　'+T('dex.count', { total: Town.residentTotal(game), got, all: MONSTERS.length }) + (waitN ? T('dex.waiting', { n: waitN }) : '');
    MONSTERS.forEach(m => {
      const known = Town.residents(game, m.id) > 0, wait = Town.resWaiting(game, m.id), n = Town.residents(game, m.id), k = game.dex[m.id] || 0;
      const card = document.createElement('div');
      card.className = 'dex-card' + (known ? '' : ' locked') + (wait ? ' waiting' : '');
      const cv = document.createElement('canvas');
      cv.className = 'dex-pic';
      drawResPic(cv, m.id, known, wait);
      const info = document.createElement('div');
      info.className = 'dex-info';
      const more = known && n < Town.RES_MAX && Town.RES_ONE.indexOf(m.id) < 0 ? `<p class="dex-times">${T('dex.more', { n: 1 + Town.RES_STEP * n - k })}</p>` : '';
      info.innerHTML = known
        ? `<p class="dex-name">${m.resName}</p>
           <p class="dex-move">${m.job}</p>
           <p class="dex-times">${T('dex.times', { n, k })}</p>${more}
           <p class="dex-from">${T('dex.from', { name: m.name })}</p>
           <p class="dex-quote">${m.quote}</p>
           <p class="dex-story">${m.story}</p>
           <p class="echo-note">${pages[m.id]>=6?T('echo.'+m.id):T('echo.progress',{n:6-(pages[m.id]||0)})}</p>
           <p class="dex-pal">${T('dex.pal', { name: Hero.FOLLOWERS[m.id].name })}</p>
           <button class="btn sbtn pal-btn${game.follower === m.id ? ' on' : ''}" data-follow="${m.id}">${game.follower === m.id ? T('dex.rest') : T('dex.take')}</button>`
        : wait
        ? `<p class="dex-name">${T('spirit.charLock')}</p>`
        : `<p class="dex-name">${T('spirit.charLock')}</p><p class="dex-story">${T('dex.unknown')}</p>`;
      card.append(cv, info);
      list.appendChild(card);
    });
    show('screen-dex');
  }

  // 圖鑑裡選跟班（一次一隻）
  $('#dex-list').addEventListener('click', e => {
    const b = e.target.closest('[data-follow]');
    if (!b) return;
    const id = b.dataset.follow;
    Hero.setFollower(game, game.follower === id ? null : id);
    save();
    toast(game.follower ? T('follower.joined', { name: Hero.FOLLOWERS[id].name }) : T('follower.rest'));
    showDex();
  });

  // ---------- 事件 ----------
  // 音效、音樂開關（主畫面、設定、戰鬥畫面各一組，狀態共用；設定頁的按鈕多一行字）
  function renderSoundBtns() {
    document.querySelectorAll('.btn-sound').forEach(b => {
      b.innerHTML = Icons.img(Sound.isOn() ? 'soundOn' : 'soundOff') + (b.classList.contains('set-toggle') ? ' ' + T('settings.sound', { state: Sound.isOn() ? T('common.on') : T('common.off') }) : '');
      b.setAttribute('aria-label', Sound.isOn() ? T('settings.sound.turnOff') : T('settings.sound.turnOn'));
    });
    document.querySelectorAll('.btn-music').forEach(b => {
      b.innerHTML = Icons.img(Sound.isMusicOn() ? 'note' : 'noteOff') + (b.classList.contains('set-toggle') ? ' ' + T('settings.music', { state: Sound.isMusicOn() ? T('common.on') : T('common.off') }) : '');
      b.setAttribute('aria-label', Sound.isMusicOn() ? T('settings.music.turnOff') : T('settings.music.turnOn'));
    });
  }
  document.querySelectorAll('.btn-music').forEach(b => b.addEventListener('click', () => {
    Sound.setMusic(!Sound.isMusicOn());
    renderSoundBtns();
    toast(Sound.isMusicOn() ? T('settings.toast.musicOn') : T('settings.toast.musicOff'));
  }));
  Sound.music('town');
  document.querySelectorAll('.btn-sound').forEach(b => b.addEventListener('click', () => {
    Sound.setOn(!Sound.isOn());
    renderSoundBtns();
    toast(Sound.isOn() ? T('settings.toast.soundOn') : T('settings.toast.soundOff'));
  }));
  renderSoundBtns();
  // 設定：減少畫面震動（開了就不震、不劃爪痕，光彈照常）
  function renderCalm() {
    stage.calm = calm();
    $('#btn-calm').textContent = T('settings.calm', { state: calm() ? T('common.on') : T('common.off') });
  }
  $('#btn-calm').addEventListener('click', () => { game.calm = !game.calm; save(); renderCalm(); toast(game.calm ? T('settings.toast.calmOn') : T('settings.toast.calmOff')); });
  renderCalm();
  // 匿名遊玩統計的開關（12/23，js/stats.js）；除錯網址、不能存檔時沒有統計，就不顯示
  function renderStats() { $('#row-stats').classList.toggle('hidden', !!Stats.off); $('#btn-stats').textContent = T('settings.stats', { state: Stats.isOn() ? T('common.on') : T('common.off') }); }
  $('#btn-stats').addEventListener('click', () => { Sound.play('tap'); Stats.setOn(!Stats.isOn()); renderStats(); toast(T(Stats.isOn() ? 'settings.toast.statsOn' : 'settings.toast.statsOff')); });
  renderStats();
  $('#btn-lang').addEventListener('click', () => { Sound.play('tap'); I18N.set(I18N.next()); });
  $('#btn-report').addEventListener('click', () => { Sound.play('tap'); Report.open(); });
  $('#btn-lesson').addEventListener('click', () => { Sound.play('tap'); Spirit.lesson(r => { game.spirit.sudokuLesson = r; save(); }); });
  $('#btn-result-dex').innerHTML = `${Icons.img('book')} ${T('result.dexNew')}`;
  $('#btn-pause').innerHTML = Icons.img('pause');
  renderTown(); layoutHome(); paintHome();   // 開始畫面後面先畫好小鎮；按「開始遊戲」才 homeEnter（演過場、放音樂）
  $('#btn-dex-back').addEventListener('click', goHome);
  $('#btn-result-dex').addEventListener('click', showDex);
  $('#btn-pause').addEventListener('click', () => setPaused(true));
  $('#btn-resume').addEventListener('click', () => setPaused(false));
  $('#btn-quit').addEventListener('click', goHome);
  $('#btn-again').addEventListener('click', () => startBattle(monsterIdx)); // 教學：monsterIdx 是 'tut'，依 game.tut 決定重打還是下一場
  $('#btn-home').addEventListener('click', goHome);

  function heroLook() { return Object.assign({ gender: game.gender || 'm' }, game.look); }

  // 開場故事：第一次打開自動播（測試模式要加 &intro 才播），設定的「重看開場」可以重看。
  Intro.init();
  // 開場故事播完：回主畫面接著演裂縫打開（教學打完的存檔不會演）
  const afterIntro = () => { renderHome(); maybeOpening(); };
  function renderTestUlt() { $('#btn-testult').classList.toggle('hidden', !SKIP_ONBOARD && !TEST_TOOLS && !KEEP_ULT); $('#btn-testult').textContent = `（測試）無限整列修復：${testUltOn() ? '開' : '關'}`; }
  $('#btn-testult').addEventListener('click', () => {
    Sound.play('tap');
    try { localStorage.setItem('lmtown.testUlt', testUltOn() ? '0' : '1'); } catch (err) { /* 沒關係 */ }
    renderTestUlt(); toast('下一局開始生效');
  });
  renderTestUlt();
  function renderTestEvo() { $('#btn-testevo').classList.toggle('hidden', !SKIP_ONBOARD && !TEST_TOOLS); $('#btn-testevo').textContent = `（測試）開局就有六個進化技能：${testEvoOn() ? '開' : '關'}`; }
  $('#btn-testevo').addEventListener('click', () => {
    Sound.play('tap');
    try { localStorage.setItem('lmtown.testEvo', testEvoOn() ? '0' : '1'); } catch (err) { /* 沒關係 */ }
    renderTestEvo(); toast('下一局開始生效');
  });
  renderTestEvo();
  function renderTestIntro() { $('#btn-testintro').classList.toggle('hidden', !SKIP_ONBOARD && !TEST_TOOLS); $('#btn-testintro').textContent = `（測試）跳過開場動畫與教學：${testNoIntro() ? '開' : '關'}`; }
  $('#btn-testintro').addEventListener('click', () => {
    Sound.play('tap');
    try { localStorage.setItem('lmtown.testNoIntro', testNoIntro() ? '0' : '1'); } catch (err) { /* 沒關係 */ }
    renderTestIntro(); toast(testNoIntro() ? '之後打開、從頭開始都直接進小鎮' : '開場動畫和教學照常播');
  });
  renderTestIntro();
  // 【測試階段】重看亂碼之王那段（不改「看過了」的記號），正式版跟 SKIP_ONBOARD 一起關掉
  [['#btn-testking', 'e1'], ['#btn-testdark', 'dark'], ['#btn-testdawn', 'e2']].forEach(([id, kind]) => {
    $(id).classList.toggle('hidden', !SKIP_ONBOARD && !TEST_TOOLS);
    $(id).addEventListener('click', () => { Sound.play('tap'); if (hm.king) return; show('screen-start'); if (hm.king) return; if (kind === 'e2') startDawn(true); else startKing(kind, true); });
  });
  // （測試）試聽過場音樂：按一次換下一首，離開設定就停
  const CUTS = [['story', '開場故事：平凡的小鎮'], ['weird', '開場故事：噴嚏和亂碼'], ['quest', '修復師登場、出發'], ['rift', '裂縫打開／好暗'], ['dan', '彈彈講話、教學後說明'], ['peek', '新角色探頭'], ['join', '新角色加入'], ['king', '亂碼之王發狂、逃跑'], ['lonely', '亂碼之王害怕安靜'], ['lull', '有人陪／深夜（搖籃曲）'], ['dawn', '小鎮天亮'], ['waveKing', '第 30 波：亂碼之王登場'], ['waveKingBox', '第 30 波：亂碼之王跑走（音樂盒）']];
  let cutN = -1;
  $('#btn-testmusic').classList.toggle('hidden', !SKIP_ONBOARD && !TEST_TOOLS);
  // （測試）重看第 30 波亂碼之王劇情殺：直接開一局跳到那裡，演完回主畫面，不結算、不改「看過了」
  $('#btn-testcine').classList.toggle('hidden', !SKIP_ONBOARD && !TEST_TOOLS);
  $('#btn-testcine').addEventListener('click', () => { Sound.play('tap'); if (hm.king) return; waveUI.start({ diff: game.wave.diff, char: charId(), kingDemo: true }); });
  $('#btn-testmusic').addEventListener('click', e => { cutN = (cutN + 1) % CUTS.length; Sound.music(CUTS[cutN][0]); e.currentTarget.textContent = `（測試）過場音樂 ${cutN + 1}／${CUTS.length}：${CUTS[cutN][1]} ▶`; });
  // 重看開場：整段走完（五頁 → 裂縫 → 彈彈 → 小教室 → 教學第一波），進度不會變；還沒走完開場的存檔就從頭接著走
  $('#btn-intro').addEventListener('click', () => Intro.play(() => {
    show('screen-start');
    if (hm.king) return;   // 開場本來就還沒演完，homeEnter 已經接著演了
    if (SPIRIT_ON) startOpening('rift', true);
  }));
  // 【測試階段】從頭開始之後不想看：跳過開場與教學（正式版跟 SKIP_ONBOARD 一起關掉）
  $('#btn-testskip').classList.toggle('hidden', !SKIP_ONBOARD && !TEST_TOOLS);   // 12/3：測試工具開著也顯示
  $('#btn-testskip').addEventListener('click', () => { Sound.play('tap'); skipOnboard(); save(); renderTown(); show('screen-start'); toast('開場與教學跳過了'); });
  // 從頭開始：按兩次才算數（網頁內嵌時跳不出確認視窗，所以自己做）
  $('#btn-reset').addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.classList.contains('armed')) {
      b.classList.add('armed'); b.textContent = T('settings.reset.confirm');
      clearTimeout(b.t); b.t = setTimeout(() => { b.classList.remove('armed'); b.textContent = T('settings.reset'); }, 3000);
      return;
    }
    clearTimeout(b.t); b.classList.remove('armed'); b.textContent = T('settings.reset');
    if (USE_SAVE) Save.clear();
    try { localStorage.removeItem('lmtown.introSeen'); } catch (err) { /* 沒關係 */ }
    game = Town.freshGame();
    ensureName(); sfx.fixAt = []; sfx.questAt = []; sfx.appearAt = {}; sfx.arriveAt = {}; sfx.hide = {};
    if (SKIP_ONBOARD) testOpen(true);
    testGift(); save();
    renderCalm();
    renderTown();
    show('screen-start');
    toast(T('settings.reset.done'));
    if (testSkipAll()) return;
    if (testNoIntro()) { try { localStorage.setItem('lmtown.introSeen', '1'); } catch (err) { /* 沒關係 */ } afterIntro(); } else Intro.play(afterIntro);
  });
  const isDebug = DEBUG;
  if (isDebug) {
    const q = new URLSearchParams(location.search);
    if (q.get('name')) game.name = q.get('name');   // name=、g=：指定名字、性別
    if (q.get('g')) game.gender = q.get('g');
  }
  // 開始畫面（12/2 煦恩）：每次打開都先停在這裡，點「開始遊戲」才進小鎮。這一下點擊同時叫醒聲音（網頁規定一定要使用者先點一次才能出聲）
  // 除錯網址預設跳過（加 &title 才出現），自動測試、截圖照舊
  const enterGame = () => {
    $('#title-screen').classList.add('hidden');
    if (!isDebug) testSkipAll();
    homeEnter();
    if (!isDebug && !Intro.seen() && testNoIntro()) { try { localStorage.setItem('lmtown.introSeen', '1'); } catch (err) { /* 沒關係 */ } afterIntro(); }
    else if (isDebug ? /[?&]intro\b/.test(location.search) : !Intro.seen()) Intro.play(afterIntro);
  };
  if (isDebug && !/[?&]title\b/.test(location.search)) enterGame();
  else {
    $('#title-screen').classList.remove('hidden');
    $('#btn-title-go').addEventListener('click', () => { Sound.play('tap'); Stats.mark('start'); enterGame(); });
    document.querySelectorAll('.title-lang-btn').forEach(b => {   // 12/21 開始畫面選語言
      const on = b.dataset.lang === I18N.lang;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.addEventListener('click', () => { if (!on) I18N.set(b.dataset.lang); });
    });
  }

  document.addEventListener('keydown', e => {
    if (Intro.isOpen()) {
      if (e.key === 'Escape') { e.preventDefault(); Intro.close(); }
      else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); Intro.next(); }
      return;
    }
    if (!battle || e.metaKey || e.ctrlKey || e.altKey || Spirit.busy()) return;
    const k = e.key.toLowerCase();
    if (k === 'p' || k === 'escape') { e.preventDefault(); setPaused(!paused); return; }
    if (paused || ending) return;
    const moves = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1], w: [-1, 0], s: [1, 0], a: [0, -1], d: [0, 1] };
    if (moves[k]) { e.preventDefault(); moveSel(...moves[k]); return; }
    if (k === 'n') { e.preventDefault(); toggleNoteMode(); return; }
    if (/^[1-9]$/.test(k) && +k <= battle.n) { e.preventDefault(); enter(+k); return; }
    if (k === ' ' && mazeCtx) { e.preventDefault(); useUlt(); return; }
  });

  // 切到別的分頁或 App 時自動暫停，避免被偷打
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

  // 開發測試用：網址加 ?debug 才看得到
  if (/[?&]debug\b/.test(location.search)) {
    window.__debug = { get battle() { return battle; }, get mazeUI() { return mazeUI; }, startMazeBattle, useUlt, get sel() { return sel; }, enter, startBattle, showDex, select,
      get game() { return game; }, set game(v) { game = v; renderTown(); }, renderTown,
      fastForward(sec) { for (let k = 0; k < sec * 10 && battle; k++) { const ev = battle.tick(0.1); if (ev.length) handleEvents(ev); } render(); } };
    // 截圖用：?debug&start=怪物編號&fill=先填幾格&ff=快轉秒數&dex=打倒過的怪物編號（逗號分隔）
    const q = new URLSearchParams(location.search);
    if (q.get('dex')) q.get('dex').split(',').forEach(i => { game.dex[MONSTERS[+i].id] = 1; });
    // tut=0|1|2：教學進度（沒給就當教學已完成，才能直接測迷宮與小鎮；tut=0／1 才會走新手教學）
    game.tut = q.has('tut') ? +q.get('tut') : Math.max(game.tut, 2);
    if (game.tut >= 2) game.maze.unlocked = true;
    // gold=金幣&mzshards=亂碼碎片&town=1,1,0（三間修好與否）&quest=1,0,0（任務完成與否）
    if (q.get('gold')) game.gold = +q.get('gold');
    if (q.get('mzshards')) game.maze.shards = +q.get('mzshards');
    const flags = v => String(v).split(',').map(x => x === '1' || x === 'true');
    if (q.get('fol')) { game.follower = q.get('fol'); game.dex[game.follower] = game.dex[game.follower] || 1; }   // fol=m1：直接帶上跟班（12/4 戰鬥跟班截圖用）
    if (q.get('town')) flags(q.get('town')).forEach((f, i) => { if (i < 3) game.repaired[i] = f; });
    if (q.get('quest')) flags(q.get('quest')).forEach((f, i) => { if (i < 3) game.quests[i] = f; });
    if (q.get('ended')) { game.ended = true; game.dex[MONSTERS[3].id] = 1; }
    // 小鎮改版（11/24）：dexn=m1:45,m2:2 直接設定打倒次數（居民隻數由此算）；newres 保留「新居民跳進場」（預設先記成看過）；
    // fixat=店編號:毫秒、questat=店編號:毫秒、appear=怪物id:毫秒＝過了那麼久觸發修好刷色／任務閃光／新居民跳進場（截圖用）
    if (q.get('dexn')) q.get('dexn').split(',').forEach(x => { const [id, n] = x.split(':'); game.dex[id] = +n; });
    if (!q.has('newres')) Town.markResidentsSeen(game);
    Town.normalizeStory(game);
    if (!q.has('king')) game.story.ending = game.dex.m4 > 0;   // king：保留「打倒過、還沒演」，有打倒過就照現在的店況排好要演哪一段
    else if (game.dex.m4) Town.kingBeaten(game);
    if (!q.has('king') && !q.has('dawnwait')) game.story.dawn = Town.dawnReady(game);   // dawnwait：條件到了、E2 還沒演（加 &spirit 會自動演）
    [['fixat', 'fixAt'], ['questat', 'questAt']].forEach(([key, arr]) => { if (q.get(key)) { const [i, ms] = q.get(key).split(':'); setTimeout(() => { sfx[arr][+i] = nowT(); }, +(ms || 0)); } });
    if (q.get('appear')) { const [id, ms] = q.get('appear').split(':'); setTimeout(() => { sfx.appearAt[id] = nowT(); delete sfx.hide[id]; }, +(ms || 0)); }
    if (q.get('arrive')) q.get('arrive').split(',').forEach(x => { const [id, sec] = x.split(':'); sfx.arriveAt[id] = nowT() - (+sec || 0); });   // arrive=m1:2.5：走回家已經走了 2.5 秒
    // maze：解鎖亂碼迷宮
    if (q.has('maze')) game.maze.unlocked = true;
    // diff=easy|normal|hard：直接設定難度（超難當作已解鎖）
    // old：模擬舊存檔（等級 lv=5、技能 skills=combo:2,heart:1、舊永久加成 meta=heart:1,cash:2），載入後照規則轉換
    if (q.has('old')) { game.migratedMazeFirst = false; game.dex.m1 = game.dex.m1 || 1; }
    if (q.get('lv')) game.level = +q.get('lv');
    if (q.get('skills')) q.get('skills').split(',').forEach(s => { const [id, n] = s.split(':'); game.skills[id] = +(n || 1); });
    if (q.get('meta')) { game.maze.meta = {}; q.get('meta').split(',').forEach(s => { const [id, n] = s.split(':'); game.maze.meta[id] = +(n || 1); }); }
    // hat=&cloth=&weapon=（直接穿上）
    for (const slot of Gear.SLOTS) if (q.get(slot)) game.look[slot] = q.get(slot);
    Town.migrate(game);
    // spirit=reset：清空 game.spirit（彈彈的開場、導覽、招式卡、迷宮開場都重來）；lesson：直接開數獨小教室
    if (q.get('spirit') === 'reset') { game.spirit = Spirit.defaults(); game.story.rift = false; }
    if (q.has('lesson')) Spirit.lesson(r => { game.spirit.sudokuLesson = r; });
    Object.assign(window.__debug, { showGear, show, showDrop, renderHome });
    // own=cap,starry 直接擁有那些裝備；shards=碎片；screen=town／gear／settings／dex 直接跳到那個畫面
    if (q.get('own')) q.get('own').split(',').forEach(id => { if (Gear.GEAR[id]) Gear.give(game, id); });
    // bench=clock:3,battery:1 直接設定工作台等級；sub=flower:crit 指定稀有／傳說裝備的副能力
    if (q.get('bench')) q.get('bench').split(',').forEach(x => { const [id, n] = x.split(':'); game.bench[id] = +(n || 1); });
    if (q.get('sub')) q.get('sub').split(',').forEach(x => { const [id, st] = x.split(':'); if (Gear.hasSub(id)) game.gear.sub[id] = st; });
    if (q.get('shards')) game.gear.shards = +q.get('shards');
    if (q.get('glv')) q.get('glv').split(',').forEach(s => { const [id, n] = s.split(':'); game.gear.lv[id] = +(n || 1); });
    renderTown();
    if (q.get('dex') && !q.has('start')) showDex();
    // 波次（2026-11-19）：diff=easy|normal|hard（超難當作已解鎖）；play 直接按出發（tut<2 走教學）；
    // wave=12 從第 12 波開始；give=、evo=、chest、lvup、boss、adv=秒；sim=秒&auto=每幾秒填一格（快轉，結果寫進 #wv-simout）
    if (Wave.DIFF[q.get('diff')]) { game.wave.diff = q.get('diff'); if (q.get('diff') === 'hard') game.wave.hardOk = true; }
    if (Wave.CHARS[q.get('char')]) { Wave.normalize(game); game.wave.chars[q.get('char')] = true; game.wave.char = q.get('char'); }   // char=lei：當作已擁有並用他出發
    if (q.has('testcine')) setTimeout(() => $('#btn-testcine').click(), 200);   // 12/2：模擬按設定裡的「重看第 30 波劇情殺」
    q.forEach((v, k) => { if (k.startsWith('c_') && k.slice(2) in Wave.CFG && v !== '') Wave.CFG[k.slice(2)] = +v; });
    if (q.has('sim')) {
      const out = document.createElement('pre'); out.id = 'wv-simout'; document.body.appendChild(out);
      const runs = +(q.get('runs') || 1), lines = [];
      try {
        for (let k = 0; k < runs; k++) lines.push('SIM ' + JSON.stringify(WaveUI.sim(+q.get('sim'), +q.get('auto') || 0, { diff: game.wave.diff, char: game.wave.char, cp: +(q.get('cp') || 1), bonus: q.has('townbonus') ? Wave.bonusOf(Town.runBonus(game)) : undefined })));
      } catch (err) { lines.push('SIMERR ' + err.stack); }
      out.textContent = lines.join('\n'); console.log(out.textContent);
    } else if (q.has('play') || q.has('wave') || q.has('chest') || q.has('lvup') || q.has('give') || q.has('evo')) {
      if (game.tut < 2) startTutorial(); else waveUI.start({ diff: game.wave.diff, char: game.wave.char });
      waveUI.debugAfterStart(q);
    }
    if (q.has('pick') && game.tut >= 2) sheetGo();   // pick：直接開出發前的選角、選難度
    window.__debug.waveUI = waveUI;
    Object.defineProperty(window.__debug, 'wave', { get: () => waveUI.engine }); // 進行中這局（Wave.create 的結果）
    if (q.has('start')) {
      startBattle(+q.get('start'));
      if (battle) for (const i of battle.empties().slice(0, +(q.get('fill') || 0))) { select(i); enter(battle.solution[i]); }
      if (q.get('ff')) window.__debug.fastForward(+q.get('ff'));
    }
    const scr = q.get('screen');
    renderTown();
    if (scr === 'gear') showGear();
    else if (scr === 'settings') show('screen-settings');
    // sheet=who|go|bench|shop0～2：直接開主畫面的紙卡；say=baker|clock|tool|mayor|kid：直接聽人類講一句
    const sh = q.get('sheet');
    if (sh) ({ who: sheetWho, go: sheetGo, bench: sheetBench }[sh] || (() => sheetShop(+sh.slice(4))))();
    // kingat=in:1.6（掉出來第幾秒）、kingat=0～5（E1 第幾句，0 起算）、kingat=d0～d2（太暗逃跑第幾句）
    if (q.get('kingat')) {
      let [a, b] = q.get('kingat').split(':'); const dark = a[0] === 'd'; if (dark) a = a.slice(1);
      hm.king = null; startKing(dark ? 'dark' : 'e1', true); const K = hm.king, run = sec => { for (let k = 0; k < sec * 30; k++) { K.tick(1 / 30); if (k % 30 === 0) paintHome(); } };
      run(a === 'in' ? +b : 3.5); if (a !== 'in') for (let i = 0; i < +a; i++) { K.next(); run(1.9); }
    }
    // dawnat=3.5（E2 演到第幾秒，停住）、dawnat=l0～l2（第幾句；l0b 第一句後半看瞌睡王）、dawnat=end
    if (q.get('dawnat')) {
      const v = q.get('dawnat'); hm.king = null; startDawn(true); const K = hm.king, run = sec => { for (let k = 0; k < sec * 30; k++) K.tick(1 / 30); };
      if (v[0] === 'l') { run(9.5); run(2); for (let i = 0; i < +v[1]; i++) { K.next(); run(2); } if (v[2] === 'b') run(2); } else if (v === 'end') { run(10.5); K.next(); K.next(); K.next(); run(1.2); } else run(+v);
      K.tick = () => {}; paintHome();
    }
    // dawnplay=秒：E2 小鎮天亮從第幾秒開始「照常播放」（宣傳片錄影用，12/21）
    if (q.get('dawnplay')) { hm.king = null; startDawn(true); for (let k = 0; k < +q.get('dawnplay') * 30; k++) hm.king.tick(1 / 30); }
    // unlock=peek:bao｜join:lei：新角色探頭、解鎖（不動存檔）
    if (q.get('unlock')) { const [k, id] = q.get('unlock').split(':'), n = SHOP_CHAR.indexOf(id); startUnlock(k, id, k === 'join' ? Spirit.LINES.partnerJoin[n] : Spirit.LINES.peek.first(Town.SHOPS[n].name).map(text => ({ who: 'dandan', text })).concat(Spirit.LINES.peekName(Spirit.LINES.partnerName[n])), () => {}); }
    // openat=秒（A2 演到第幾秒，停住）、openat=d0～d2（A3 第幾句，12/18 縮成三句）；opening：整段播（不動記號）
    if (q.has('opening')) startOpening('rift', true);
    if (q.get('openat')) {
      const v = q.get('openat'), d = v[0] === 'd'; hm.king = null; startOpening(d ? 'dan' : 'rift', true); const K = hm.king;
      for (let k = 0; k < (d ? 1.5 : +v) * 30; k++) K.tick(1 / 30);
      if (d) for (let i = 0; i < +v.slice(1); i++) K.next(); else K.tick = () => {};
      paintHome();
    }
    if (q.get('say')) humanSay(q.get('say'));
    // story=partner0|partner1|partner2|res-m1（可加 :起始句）：直接播劇情對話看畫面（不讀也不寫「看過了」記號）
    if (q.get('story')) {
      const [kind, from] = q.get('story').split(':'), L = Spirit.LINES;
      let items = [];
      if (/^partner\d$/.test(kind)) items = L.partnerJoin[+kind.slice(7)];
      else if (kind === 'opening') items = L.opening; // 開場七句（字串台詞，沒帶 who）
      if (items.length) { show('screen-start'); Spirit.talk(items.slice(+from || 0), null, { delay: 300 }); }
    }
  }

  // ---------- 主迴圈 ----------
  let last = performance.now(), frameErrors = 0;
  function frame(now) {
    // 瀏覽器第一格的時間戳可能比 last 早，算出負數會讓動畫抓到第 -1 張圖（11/13 修）
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    try { // 任何一格動畫出錯都不能讓主迴圈停掉（停掉＝倒數與畫面全卡住）
    if (battle && !paused && !ending && !Spirit.busy()) {
      const events = battle.tick(dt);
      if (events.length) { handleEvents(events); renderBoard(); renderHud(); }
      renderTimer();
    }
    if (document.getElementById('screen-battle').classList.contains('active')) stage.draw(paused || Spirit.busy() ? 0 : dt);
    } catch (err) { frameErrors++; if (frameErrors < 5) { console.error(err); showErr(err); } try { stage.reset(); } catch (e2) { /* 略過 */ } }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
