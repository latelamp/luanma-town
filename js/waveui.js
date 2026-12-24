// 波次模式畫面（2026-11-19 從 樣本/波次模式樣本三.html 搬來）：舞台（甲・夕陽地城的像素背景、主角、怪物、關主血條）、
// 棋盤、特效、技能列、升級／寶箱／暫停／結算畫面、波次專用曲 wave。規則全在 wave.js（Wave.create），這裡只負責畫和接輸入。
// 主畫面、小鎮、開場、圖鑑維持原本的樣子（美術統一是之後的階段）。
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;
  const Wave = root.Wave;
  const { W, H, GROUND, HERO_X, CONTACT_X, SKILLS, PASSIVES, EVO, RARE, TRIG, UNLOCK_TXT } = Wave;
  const SCALE = 4;
  const SPARK_RES = 1;   // 打擊火花的解析度倍率：1＝跟遊戲同樣的像素（A 做法）；想要更細的火花改 2（B 做法）
  const DMG_T = 0.5;     // 傷害數字停留秒數（11/24 煦恩選丙：遊戲像素字、紅字、出現時放大一倍再縮回；樣本 樣本/傷害數字像素字比較.html）
  const DMG_COLOR = '#ff4a3a';
  const DMG_MAX = 6;     // 同時最多幾個傷害數字，超過丟掉最舊的
  // 12/2 三個特效（上架前收尾第 4 項）：暴擊爆光＋金色大數字、升級光柱、開寶箱。減少動態時都不演
  const CRIT_T = 0.7, CRIT_COLOR = '#ffd84d', FLASH_T = 0.2, FLASH_MAX = 4;
  const PILLAR_T = 0.65, CHEST_T = 0.85;
  // 變回原樣（11/29）：打倒後亂碼剝落 → 變回居民 → 跳一下 → 走向小鎮（左邊）淡出。只是畫面，不影響規則；時間跟 S.t 走（暫停、選升級時停住）
  const BACK = { peel: 0.22, hop: 0.4, end: 0.65, max: 8, walk: 14 };
  const SPARK_MAX = 4;   // 同時最多幾個火花，超過丟掉最舊的
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ===== 波次專用曲（12/2 煦恩從三選一挑 B、C：平常放 B「專心解題」、頭目在場時換 C「熱血但不刺耳」；樣本/第二批美術手感三選一.html） =====
  // 寫法跟 sound.js 的 makeTrack 一樣：每小節 8 個音階級數（0 根音、2 三度、4 五度、7 高八度），'-' 休止
  if (root.Sound && root.Sound.TRACKS) {
    const L = s => s.trim().split(/\s+/);
    const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
    const SC = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10] };
    const lead = (tonic, chords, bars) => {
      const out = [];
      bars.forEach((bar, i) => {
        const m = /^([A-G]#?)(m?)$/.exec(chords[i]), pc = NOTE[m[1]], sc = SC[m[2] ? 'min' : 'maj'];
        let off = (pc - tonic % 12 + 12) % 12; if (off > 6) off -= 12;
        L(bar).forEach(t => { if (t === '-') { out.push('-'); return; } const k = +t; let n = tonic + off + sc[k % 7] + 12 * Math.floor(k / 7); while (n > 88) n -= 12; while (n < 52) n += 12; out.push(NAMES[n % 12] + (Math.floor(n / 12) - 1)); });
      });
      return out;
    };
    const track = o => { const ch = L(o.chords); return Object.assign({ loop: true }, o, { chords: ch, lead: lead(o.tonic, ch, o.bars) }); };
    root.Sound.TRACKS.wave = track({ bpm: 132, wave: 'triangle', drums: 'beat', bass: 'run', arp: true, pad: true, vol: 0.34, len: 0.85, tonic: 69,
      chords: 'Am Am F G Am Am Dm E F G Am Am Dm Dm E E',
      bars: ['0 - - 2 4 - 2 0', '4 - 2 - 0 - - -', '0 - - 2 4 - 5 4', '2 - - - 4 - - -', '7 - 4 - 7 - 9 7', '4 - - 2 0 - - -', '0 2 4 5 4 2 0 -', '4 - - - 2 - - -',
        '2 - 4 - 7 - 4 2', '4 - 2 - 0 - 2 4', '7 - 9 7 4 - 2 4', '0 - - - - - - -', '0 - 2 4 5 4 2 0', '2 - 4 - 7 - - -', '4 2 0 2 4 - 7 -', '4 - - - - - - -'] });
    root.Sound.TRACKS.waveBoss = track({ bpm: 148, wave: 'square', drums: 'heavy', bass: 'run', arp: false, vol: 0.13, len: 0.6, tonic: 64,
      chords: 'Em Em C D Em Em C B Am C Em D C D B B',
      bars: ['0 0 - 0 2 - 4 -', '0 0 - 0 4 - 2 -', '0 - 2 - 4 - 7 -', '4 - 2 - 0 - - -', '7 - 7 - 9 - 7 4', '7 - 4 - 2 - 0 -', '0 2 4 7 9 7 4 2', '4 - - - 2 - 4 -',
        '7 - 4 - 7 9 7 4', '2 - 4 - 7 - 9 -', '7 - 9 - 11 - 9 7', '4 - 2 - 4 - 7 -', '0 - 4 - 7 - 9 -', '2 - 4 - 7 - 9 -', '4 2 4 7 9 7 4 2', '4 - - - 7 - - -'] });
    // 第 30 波亂碼之王劇情殺（12/2）：牠登場的主題（低沉、一頓一頓、有點走音）、跑走後的音樂盒（小小聲、有點寂寞）
    root.Sound.TRACKS.waveKing = track({ bpm: 96, wave: 'square', drums: 'heavy', bass: 'drone', wobble: 30, vol: 0.12, len: 0.5, tonic: 52,
      chords: 'Em Em F Em Em Em A# F',
      bars: ['0 - - 0 - - 2 -', '0 - - 0 4 - 2 -', '0 - - - 2 - 0 -', '0 - 0 - - - - -', '4 - - 4 - - 2 -', '7 - - 4 - - 2 0', '0 - 2 - 4 - 2 -', '0 - - - - - - -'] });
    root.Sound.TRACKS.waveKingBox = track({ bpm: 60, wave: 'sine', drums: 'none', bass: 'long', bell: true, len: 1.8, vol: 0.3, tonic: 76,
      chords: 'Em C G B Em C Am B',
      bars: ['4 - 2 - 0 - 1 -', '2 - - - - - - -', '4 - 5 - 4 - 2 -', '1 - - - - - - -', '0 - 2 - 4 - 7 -', '4 - - - 2 - - -', '0 - 2 - 1 - 0 -', '- - - - - - - -'] });
  }

  // ===== 像素圖（甲・夕陽地城；搬自 美術風格A融合C.html）=====
  // 字母：K 黑邊、M 主色、L 亮、D 暗、W／R 眼睛（會發光）、Y 點綴色
  const MAPS = {
    hero: ['....KKKKK....', '...KHHHHHK...', '..KHHHHHHHK..', '..KHHSSSHHK..', '..KSKSSSKSK..', '..KSSSSSSSK..', '...KKSSSKK...', '..KCCCKCCCK..', '.KCCYCCCYCCK.', '.KSKCCCCCKSK.', '..KKCCCCCKK..', '...KPPPPPK...', '...KPPKPPK...', '...KBBKBBK...', '..KKBBKBBKK..'],
    slime: ['..KKKKKKKK..', '.KDDDDDDDDK.', 'KDLLMMMMMLDK', 'KDLMMMFMMMDK', '.KDMWKWKMDK.', '.KDMWKWKMDK.', '.KDPMKKMPDK.', '.KDMMMMMMDK.', '.KDDDDDDDDK.', '.KKKKKKKKKK.'],   // 12/2 煦恩選 B 吐司片（舊的尖頂像霜淇淋）
    bat: ['K.........K', 'KK..K.K..KK', 'KMK.KMK.KMK', 'KMMKMMMKMMK', 'KMMMWMWMMMK', '.KMMMMMMMK.', '..KMKKKMK..', '...K...K...'],
    cube: ['K..K..K..K', 'KKKKKKKKKK', 'KMMMMMMMLK', 'KMWWMMWWMK', 'KMWKMMKWMK', 'KMMMMMMMMK', 'KMKKKKKKMK', 'KMMMMMMMDK', 'KDDDDDDDDK', 'KKKKKKKKKK'],
    can: ['...KKKKK...', '..KLLLLLK..', '.KLLKKKLLK.', '.KLKYYYKLK.', 'KKLLKKKLLKK', 'KMMMMMMMMMK', 'KMWWMMMWWMK', 'KMWKMMMWKMK', 'KMMMMMMMMMK', 'KDMMMMMMMDK', 'KDDDDDDDDDK', '.KKKKKKKKK.'],
    boss: ['.K.....K.....K.', '.KK...KYK...KK.', '.KYK.KYYYK.KYK.', '.KYYKYYYYYKYYK.', 'KKKKKKKKKKKKKKK', 'KMMMMMMMMMMMMLK', 'KMMWWWMMMWWWMMK', 'KMMWRKMMMKRWMMK', 'KMMWWWMMMWWWMMK', 'KMMMMMMMMMMMMMK', 'KMKWKWKWKWKWKMK', 'KMKKKKKKKKKKKMK', 'KMMMMMMMMMMMMDK', 'KDDDDDDDDDDDDDK', 'KKKKKKKKKKKKKKK'],
    chest: ['.KKKKKKKK.', 'KLLLLLLLLK', 'KMMMMMMMMK', 'KKKKYYKKKK', 'KMMMYKMMMK', 'KMMMMMMMMK', 'KDDDDDDDDK', '.KKKKKKKK.'],
  };
  const PAL = {
    hero: { K: '#000', H: '#3fd0c9', S: '#f0c8a0', C: '#3a4a8a', Y: '#e0a040', P: '#2a2a3a', B: '#5a3a20', R: '#c02a2a' },
    slime: { K: '#000', M: '#7ac040', L: '#c0f080', D: '#3a6a20', W: '#fff', P: '#9ad85a', F: '#c0f080' },
    slimeDark: { K: '#000', M: '#5a9a30', L: '#a0d860', D: '#2a5018', W: '#fff', P: '#ff7a7a', F: '#a0d860' },   // 菁英怪・巨大史萊姆（12/2）
    bat: { K: '#000', M: '#8a4fd0', L: '#b080ff', D: '#5a2a90', W: '#ffd84d' },
    cube: { K: '#000', M: '#d06a3a', L: '#ffa070', D: '#7a3a1a', W: '#fff' },
    can: { K: '#000', M: '#e0b838', L: '#f8e070', D: '#8a6a18', W: '#fff', Y: '#d8d8d8' },
    canDark: { K: '#000', M: '#a8782a', L: '#d8a850', D: '#5a3a10', W: '#fff', Y: '#b8b8b8' },
    cubeDark: { K: '#000', M: '#a83a2a', L: '#d86a50', D: '#5a1a12', W: '#fff' },
    boss: { K: '#000', M: '#9b3a9a', L: '#d070d0', D: '#4a1a54', W: '#fff', R: '#ff3030', Y: '#e0a040' },
    chest: { K: '#000', L: '#ffe080', M: '#e0a040', D: '#8a5a18', Y: '#fff0b0' },
  };
  // 每個角色一組主角配色（頭髮 H、衣服 C；像素圖共用）
  // 每種怪的配色與發光眼睛（規則在 wave.js 的 KINDS）
  const LOOK = {
    frost: { pal: { K: '#000', M: '#6fb8e8', L: '#e0f6ff', D: '#2a5a8a', W: '#fff', P: '#a8dcff', F: '#ffffff' }, eye: '#e0f6ff' },
    slime: { pal: PAL.slime, eye: '#b8ff4a' }, bat: { pal: PAL.bat, eye: '#ff4ad8' }, cube: { pal: PAL.cube, eye: '#ff8a2a' }, can: { pal: PAL.can, eye: '#ffe84a' },
    elite1: { pal: PAL.slimeDark, eye: '#ff4a3a' }, boss1: { pal: PAL.canDark, eye: '#ff5a3a' }, boss2: { pal: PAL.cubeDark, eye: '#ff3a3a' }, big: { pal: PAL.boss, eye: '#ff2a2a' },
  };

  // ===== 版面（第一次用到才建） =====
  function buildDom() {
    if ($('wv-board')) return;
    $('screen-wave').innerHTML = `
      <div class="wv-top">
        <span class="wv-hearts" id="wv-hearts"></span>
        <span class="wv-timer" id="wv-timer">${T('wave.hud.timer0')}</span>
        <span class="wv-kills" id="wv-kills">${T('wave.hud.kills0')}</span>
        <button class="wv-btn wv-sub" id="wv-pause" style="padding:6px 10px;font-size:14px">${T('wave.hud.pause')}</button>
      </div>
      <div class="wv-bars"><span class="wv-lv" id="wv-lv">Lv 1</span><span class="wv-xpbar"><i id="wv-xpbar"></i></span></div>
      <div class="wv-stage-box">
        <canvas id="wv-stage"></canvas>
        <div class="wv-banner" id="wv-banner"></div>
        <div class="wv-bossbar" id="wv-bossbar"><b id="wv-bossname"></b><span><i id="wv-bossfill"></i></span></div>
        <div class="wv-wavetip" id="wv-wavetip">${T('wave.hud.wave1')}</div>
        <div class="wv-twist hidden" id="wv-twist"></div>
      </div>
      <div class="wv-skills-wrap"><div class="wv-skills" id="wv-skills"></div><span class="wv-skills-more" id="wv-skills-more" aria-hidden="true"></span></div>
      <div class="wv-board-wrap" id="wv-board-wrap"><div class="wv-board" id="wv-board"></div></div>
      <button class="wv-btn wv-ult" id="wv-ult"><span class="ult-fill"></span><span class="ult-label"></span></button>
      <div class="wv-pad" id="wv-pad"></div>`;
    const layers = document.createElement('div');
    layers.innerHTML = `
      <div id="wv-fx"></div>
      <div class="wv-toast" id="wv-toast"></div>
      <div class="wv-layer" id="wv-levelup"><div class="wv-card"><h1 id="wv-lvup-title">${T('wave.lvup.title')}</h1><p style="text-align:center">${T('wave.lvup.pickOne')}</p><div class="wv-choices" id="wv-choices"></div><button class="wv-btn wv-sub wv-reroll" id="wv-reroll"></button></div></div>
      <div class="wv-layer" id="wv-chest"><div class="wv-card chestcard"><h1>${T('wave.chest.title')}</h1><p style="text-align:center">${T('wave.chest.pick')}</p><div class="wv-choices" id="wv-chest-choices"></div></div></div>
      <div class="wv-layer" id="wv-rune"><div class="wv-card chestcard runecard"><h1>${T('rune.pick.title')}</h1><div class="wv-choices" id="wv-rune-choices"></div><div class="runetip" id="wv-rune-tip" aria-live="polite"></div></div></div>
      <div class="wv-layer" id="wv-paused"><div class="wv-card"><h1>${T('wave.pause.title')}</h1>
        <div id="wv-pause-skills" class="wv-skills" style="justify-content:center"></div>
        <div class="wv-row-btns" style="margin-top:12px"><button class="wv-btn wv-sub" id="wv-sfx">${T('wave.pause.sfx0')}</button><button class="wv-btn wv-sub" id="wv-bgm">${T('wave.pause.bgm0')}</button></div>
        <div class="wv-row-btns" style="margin-top:10px"><button class="wv-btn wv-main" id="wv-resume">${T('common.continue')}</button><button class="wv-btn wv-sub" id="wv-quit">${T('wave.pause.quit')}</button></div>
        <p id="wv-quit-note" style="text-align:center;font-size:12px">${T('wave.pause.quitNote')}</p>
      </div></div>
      <div class="wv-layer" id="wv-result"><div class="wv-card">
        <h1 id="wv-res-title"></h1>
        <p id="wv-res-note" class="wv-note hidden"></p>
        <div id="wv-res-goal" class="wv-goal hidden"></div>
        <div class="wv-stats" id="wv-res-stats"></div>
        <div class="wv-row-btns"><button class="wv-btn wv-sub" id="wv-res-town">${T('wave.result.town')}</button><button class="wv-btn wv-main" id="wv-res-again">${T('wave.result.again')}</button></div>
      </div></div>`;
    while (layers.firstElementChild) document.body.appendChild(layers.firstElementChild);
  }

  // ===== 畫面控制器 =====
  // ctx：game()、save()、show(id)、spiritOn()、onExit(where)：'home'｜'town'｜'tutDone'
  function create(ctx) {
    buildDom();
    const overlay=document.createElement('canvas');
    overlay.id='sigils';
    overlay.width=0;
    overlay.setAttribute('aria-hidden','true');
    document.body.appendChild(overlay);
    let E = null, S = null, ended = false, runOpts = null;
    const Spirit = root.Spirit, Sound = root.Sound;
    const calm = () => !!(ctx.game() && ctx.game().calm);
    const busy = () => !!(Spirit && Spirit.busy && Spirit.busy());
    const active = () => $('screen-wave').classList.contains('active');
    const snd = n => { if (Sound) Sound.play(n); };
    const bgm = n => { if (Sound) Sound.music(n); };
    let fightTrack = 'wave';   // 頭目在場時換成 waveBoss（12/2）
    const hype = v => {
      if (Sound && Sound.setIntensity) Sound.setIntensity(!!v);
      const want = v ? 'waveBoss' : 'wave';
      if (want !== fightTrack) { fightTrack = want; if (S && !S.paused && !ended) bgm(fightTrack); }
    };

    // ===== 舞台 =====
    const cv = $('wv-stage'); cv.width = W * SCALE; cv.height = H * SCALE;
    // 12/24 電腦卡頓：小畫布改由處理器直接畫。交給顯示卡時，每種新畫法第一次出現都要準備，玩到一半就頓一下
    const CPU2D = { willReadFrequently: true };
    const g2 = cv.getContext('2d', CPU2D);
    // 打擊火花（pixelfx）：離屏畫布，沒載到 pixelfx.js 就整個跳過
    const PFX = root.PixelFX;
    const sparks = [];
    let sparkCv = null, sparkFrame = null, sparkImg = null, sparkG = null;
    if (PFX) {
      try {
        sparkCv = document.createElement('canvas'); sparkCv.width = W * SPARK_RES; sparkCv.height = H * SPARK_RES;
        sparkG = sparkCv.getContext('2d'); sparkFrame = PFX.createFrame(W * SPARK_RES, H * SPARK_RES); sparkImg = new ImageData(W * SPARK_RES, H * SPARK_RES);
      } catch (e) { console.error(e); sparkCv = null; }
    }
    // 傷害數字：遊戲本身的 3×5 像素字（不用 pixelfx），紅字、剛出現時放大一倍再縮回，0.5 秒淡掉
    const DMG_FONT = { '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'], '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'], '-': ['000', '000', '111', '000', '000'], '!': ['010', '010', '010', '000', '010'], L: ['100', '100', '100', '100', '111'], V: ['101', '101', '101', '101', '010'], U: ['101', '101', '101', '101', '111'], P: ['111', '101', '111', '100', '100'] };
    const dmgs = [];
    function pxText(txt, cx, y, col, sc) {
      const w = txt.length * 4 - 1, x0 = Math.round(cx - w * sc / 2);
      [INK, col].forEach((c, pass) => { g2.fillStyle = c; [...txt].forEach((ch, k) => { const f = DMG_FONT[ch]; if (!f) return; f.forEach((row, r) => { for (let cc = 0; cc < 3; cc++) { if (row[cc] !== '1') continue; const px = x0 + (k * 4 + cc) * sc, py = Math.round(y + r * sc); if (pass === 0) g2.fillRect(px - 1, py - 1, sc + 2, sc + 2); else g2.fillRect(px, py, sc, sc); } }); }); });
    }
    // ===== 碎屑風（12/2 煦恩選：主角拿修復平板、打中噴像素碎屑；樣本/技能特效碎屑風模擬.html） =====
    // shots：從平板飛到目標的小光點（只是畫面，打中與傷害照 wave.js 的 hitDelay）；chips：打中噴出的小方塊碎屑；hitFl：打中那一下的白閃
    const shots = [], chips = [], hitFl = [], CHIP_MAX = 260;
    // 技能特效用：pulls 黑洞吸進去的碎屑、lines 狙擊細線、flashFx 畫面白閃；fxSeen 等記錄哪些特效已經噴過碎屑（不改 wave.js 的資料）
    const pulls = [], lines = []; let flashFx = 0, evoC = null, happyT = 0, happyAt = -9;   // happyT：打倒怪物後角色開心的時間（12/3 角色 A＋B）
    const fxSeen = new WeakSet(), shotHit = new WeakSet(), holeDone = new WeakSet();
    function PX(c, x, y, w, h) { g2.fillStyle = c; g2.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
    let tabPt = { x: HERO_X + 6, y: GROUND - 10 };
    let folId = null;
    // 跟班：站在主角左後方地上，平常一跳一跳；填對跳高一下、主角受傷嚇一跳；頭上小愛心（跟主畫面一樣，不會跟怪物搞混）
    function drawFollower() {
      if (!folId) return;
      const R = root.ResArt, z = R.size(folId), still = calm();
      let hop = still ? 0 : Math.floor(S.t * 2.5) % 2;
      if (!still && S.heroAtk > 0) hop = Math.round(S.heroAtk / 0.25 * 3);
      if (!still && S.heroRaise > 0) hop = Math.round(Math.abs(Math.sin(S.heroRaise * 14)) * 4);
      if (!still && S.hurtT > 0) hop = Math.floor(S.t * 20) % 2 ? 2 : 0;
      const x = Math.max(0, HERO_X - 15 - Math.round(z.w / 2)), y = GROUND - z.h - hop;
      PX('rgba(0,0,0,.28)', x + 1, GROUND, z.w - 2, 1);
      R.draw(g2, folId, x, y, still ? 0 : S.t, true);
      const hx0 = x + Math.round(z.w / 2) - 3, hy = y - 7 - (still ? 0 : Math.floor(S.t * 2) % 2);
      [[1, 0, 2], [4, 0, 2], [0, 1, 7], [1, 2, 5], [2, 3, 3], [3, 4, 1]].forEach(([a, b, w]) => PX('#ff6a8a', hx0 + a, hy + b, w, 1));
    }
    function shotFx(x1, y1, x2, y2, c, size, delay) {
      if (calm()) return;
      shots.push({ x1, y1, x2, y2, c, s: size >= 20 ? 3 : 2, t: -(delay || 0), dur: Math.max(0.12, Wave.CFG.hitDelay - (delay || 0)) });
    }
    function chipBurst(x, y, c, n, v) {
      hitFl.push({ x, y, r: n >= 14 ? 2 : 1, t: 0 });
      if (calm()) return;
      for (let i = 0; i < n; i++) {
        const an = -Math.random() * Math.PI - (Math.random() < 0.3 ? Math.random() * 0.6 : 0), sp = v * (0.5 + Math.random() * 0.8);
        chips.push({ x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: 0.4 + Math.random() * 0.3, t: 0, s: Math.random() < 0.3 ? 2 : 1, c: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? c : '#ffd84d' });
      }
      if (chips.length > CHIP_MAX) chips.splice(0, chips.length - CHIP_MAX);
    }
    function drawChips(dt) {
      for (let i = shots.length - 1; i >= 0; i--) {
        const b = shots[i]; b.t += dt; if (b.t < 0) continue;
        const p = Math.min(1, b.t / b.dur), x = b.x1 + (b.x2 - b.x1) * p, y = b.y1 + (b.y2 - b.y1) * p - 3 * Math.sin(p * Math.PI);
        g2.fillStyle = b.c; g2.fillRect(Math.round(x) - 1, Math.round(y) - 1, b.s + 2, b.s + 2); g2.fillRect(Math.round(x) - 4, Math.round(y), 2, 2); g2.fillRect(Math.round(x) - 7, Math.round(y) + 1, 1, 1);
        g2.fillStyle = '#ffffff'; g2.fillRect(Math.round(x), Math.round(y), b.s, b.s); g2.fillRect(Math.round(x) - 9, Math.round(y) + 1, 1, 1);
        if (Math.random() < 0.5 && chips.length < CHIP_MAX) chips.push({ x: x - 2, y, vx: -6, vy: 4, life: 0.2, t: 0, s: 1, c: b.c });
        if (p >= 1) shots.splice(i, 1);
      }
      for (let i = chips.length - 1; i >= 0; i--) {
        const q = chips[i]; q.t += dt; if (q.t >= q.life) { chips.splice(i, 1); continue; }
        q.vy += 60 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.y > GROUND - 1) { q.y = GROUND - 1; q.vy *= -0.3; q.vx *= 0.6; }
        if (q.t > q.life * 0.75 && Math.floor(q.t * 30) % 2) continue;
        g2.fillStyle = q.c; g2.fillRect(Math.round(q.x), Math.round(q.y), q.s, q.s);
      }
      for (let i = hitFl.length - 1; i >= 0; i--) {
        const f = hitFl[i]; f.t += dt; if (f.t >= 0.08) { hitFl.splice(i, 1); continue; }
        g2.fillStyle = '#ffffff'; g2.fillRect(Math.round(f.x - f.r), Math.round(f.y - f.r), f.r * 2 + 1, f.r * 2 + 1);
      }
    }
    // 修復平板：平常在胸前上下飄，填對一格點一下（螢幕亮、跳出 0 和 1），放技能時舉過頭
    function drawTablet(hx, hy) {
      const raise = S.heroRaise > 0, tap = S.heroAtk > 0 && !raise, still = calm();
      let tx = hx + 11, ty = hy + 9 + (still ? 0 : Math.round(Math.sin(S.t * 3)));
      if (raise) { tx = hx + 3; ty = hy - 6; }
      const lit = tap ? S.heroAtk > 0.12 : raise && Math.floor(S.t * 12) % 2;
      g2.fillStyle = '#1c1418'; g2.fillRect(tx, ty, 7, 5);
      g2.fillStyle = lit ? '#c8ffe0' : '#2a8a5a'; g2.fillRect(tx + 1, ty + 1, 5, 3);
      g2.fillStyle = '#57e389'; g2.fillRect(tx + 2, ty + 2, 1, 1); g2.fillRect(tx + 4, ty + 2, 1, 1);
      if (tap && !still) { const p = 1 - S.heroAtk / 0.25; [0, 1, 2].forEach(i => { g2.fillStyle = i % 2 ? '#57e389' : '#c8ffe0'; g2.fillRect(Math.round(tx + 7 + p * (5 + i * 3)), Math.round(ty - 1 - i * 2 - p * 3), 1, 2); }); }
      // 12/4 煦恩選 A：拿掉往下的虛線，平板亮一下＋冒 0／1，同一瞬間被填的格子閃框（pingCells）
      tabPt = raise ? { x: tx + 3, y: ty + 2 } : { x: tx + 7, y: ty + 2 };
    }
    function drawDmgs(dt) {
      if (!dmgs.length) return;
      const still = calm();
      for (let i = dmgs.length - 1; i >= 0; i--) {
        const q = dmgs[i]; q.t += dt; const p = q.t / (q.crit ? CRIT_T : DMG_T);
        if (p >= 1) { dmgs.splice(i, 1); continue; }
        const rise = still ? 0 : Math.round(Math.min(1, p / 0.3) * (q.crit ? 8 : 5)), big = !still && p < 0.12;
        g2.globalAlpha = p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1;
        if (q.crit) pxText(q.text, q.x, q.y - rise - (big ? 6 : 3), !still && p < 0.08 ? '#ffffff' : CRIT_COLOR, big ? 3 : 2);   // 暴擊：金色、大一倍、停久一點
        else pxText(q.text, q.x, q.y - rise - (big ? 3 : 0), !still && p < 0.06 ? '#ffffff' : DMG_COLOR, big ? 2 : 1);
        g2.globalAlpha = 1;
      }
    }
    // 暴擊爆光：打中的位置閃一顆十字星（白芯、金邊），0.2 秒縮掉
    const flashes = [];
    function drawFlashes(dt) {
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]; f.t += dt; const p = f.t / FLASH_T;
        if (p >= 1) { flashes.splice(i, 1); continue; }
        const L = Math.round(3 + 9 * Math.sin(Math.PI * Math.min(1, p * 1.6))), D = Math.round(L * 0.55), x = Math.round(f.x), y = Math.round(f.y);
        g2.globalAlpha = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
        [[CRIT_COLOR, 1], ['#ffffff', 0]].forEach(([c, o]) => { g2.fillStyle = c;
          g2.fillRect(x - L - o, y - o, L * 2 + 1 + o * 2, 1 + o * 2); g2.fillRect(x - o, y - L - o, 1 + o * 2, L * 2 + 1 + o * 2);
          for (let k = 1; k <= D; k++) [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => g2.fillRect(x + a * k - o, y + b * k - o, 1 + o * 2, 1 + o * 2)); });
        g2.fillStyle = '#ffffff'; g2.fillRect(x - 2, y - 2, 5, 5);
        g2.globalAlpha = 1;
      }
    }
    // 升級光柱、開寶箱：先演完一小段，再跳出三選一（時間跟真實時間走；選卡時遊戲本來就停住）
    let cine = null, lastPick = -9;
    const nowS = () => performance.now() / 1000;
    function playCine(k, show) {
      if (calm() || (k === 'lv' && nowS() - lastPick < 1.2)) { cine = null; show(); return; }   // 寶箱連開的升級不再每次冒光柱
      cine = { k, t: 0, dur: k === 'lv' ? PILLAR_T : k === 'rune' ? RUNE_T : CHEST_T, show, pts: [], popped: false };
    }
    // 進化後第一次出招：畫面暗一下、跳出招式名字（12/2 煦恩選 B＋C）
    function drawEvoC(dt) {
      if (!evoC) return;
      const c = evoC; c.t += dt; if (c.t >= 0.75) { evoC = null; return; }
      const cw = W * SCALE, slide = Math.max(0, 1 - c.t / 0.12), fade = c.t > 0.6 ? 1 - (c.t - 0.6) / 0.15 : 1;
      g2.save(); g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.globalAlpha = 0.3 * fade; g2.fillStyle = '#000'; g2.fillRect(0, 0, cw, H * SCALE);
      const by = Math.round(H * SCALE * 0.2), bh = Math.round(H * SCALE * 0.28);   // 關主血條下面、怪物頭上，不擋血條和招式
      g2.globalAlpha = fade; g2.fillStyle = '#000'; g2.fillRect(0, by, cw, bh); g2.fillStyle = '#ffd84d'; g2.fillRect(0, by, cw, 4); g2.fillRect(0, by + bh - 4, cw, 4);
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.font = `900 ${Math.round(bh * 0.2)}px -apple-system, "PingFang TC", sans-serif`; g2.fillStyle = '#a69cc0'; g2.fillText(T('wave.evoSkill'), cw / 2 + slide * cw * 0.6, by + bh * 0.3);
      g2.font = `900 ${Math.round(bh * 0.36)}px -apple-system, "PingFang TC", sans-serif`; g2.fillStyle = '#ffd84d'; g2.fillText(c.name + '！', cw / 2 + slide * cw * 0.75, by + bh * 0.64);
      g2.restore();
    }
    function drawCine(dt) {
      if (!cine) return;
      const c = cine; c.t += dt; const p = Math.min(1, c.t / c.dur);
      if (c.k === 'lv') drawPillar(c, p, dt); else if (c.k === 'rune') drawRuneGet(c, p); else drawChestOpen(c, p, dt);
      if (c.t >= c.dur) { cine = null; c.show(); }
    }
    function drawPillar(c, p, dt) {
      const x = HERO_X + 4, grow = Math.min(1, p / 0.25), shrink = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1, w = Math.max(1, Math.round(10 * shrink)), top = Math.round(GROUND - GROUND * grow) - 2;
      g2.globalAlpha = 0.45 * shrink; g2.fillStyle = '#ffd84d'; g2.fillRect(x - w, top, w * 2, GROUND - top);
      g2.globalAlpha = 0.9 * shrink; g2.fillStyle = '#fff8c8'; const cw = Math.max(1, Math.round(w / 2.5)); g2.fillRect(x - cw, top, cw * 2, GROUND - top);
      g2.globalAlpha = 1;
      const rp = Math.min(1, p / 0.5), rw = Math.round(6 + 16 * rp); g2.globalAlpha = 1 - rp; g2.fillStyle = '#ffd84d'; g2.fillRect(x - rw, GROUND, rw * 2, 1); g2.fillRect(x - rw + 3, GROUND + 1, rw * 2 - 6, 1); g2.globalAlpha = 1;   // 腳下的光圈
      if (p < 0.8 && Math.random() < 0.7) c.pts.push({ x: x + (Math.random() - 0.5) * 14, y: GROUND - Math.random() * 6, v: 25 + Math.random() * 30, t: 0 });
      c.pts.forEach(q => { q.t += dt; q.y -= q.v * dt; g2.fillStyle = q.t * 4 % 1 < 0.5 ? '#ffffff' : '#ffd84d'; g2.fillRect(Math.round(q.x), Math.round(q.y), 1, 1); });
      if (p > 0.2) { const u = Math.min(1, (p - 0.2) / 0.15); g2.globalAlpha = p > 0.85 ? 1 - (p - 0.85) / 0.15 : 1; pxText('LV UP', x, Math.max(4, cropTop + 2) + Math.round((1 - u) * 6), '#ffd84d', 1); g2.globalAlpha = 1; }
    }
    // 拿到符文：寶石飛進主角的平板，跳出新招的名字
    const RUNE_T = 1.15;
    function drawRuneGet(c, p) {
      const o = c.o, col = root.Rune.COLOR[o.r], q = Math.min(1, p / 0.35), e = q * q, cw = W * SCALE, x = (W / 2 - 11) + (HERO_X + 2 - W / 2) * e, y = 10 + 18 * e - Math.sin(q * Math.PI) * 6;
      g2.globalAlpha = 0.45; g2.fillStyle = '#000'; g2.fillRect(-4, -4, W + 8, H + 8); g2.globalAlpha = 1;
      if (q < 1) { root.Rune.drawIcon(g2, o.r, Math.round(x), Math.round(y), q < 0.6 ? 2 : 1); return; }
      if (!c.popped) { c.popped = true; snd({ ice: 'freeze', fire: 'hitBomb', wind: 'whoosh' }[o.r]); }
      const u = (p - 0.35) / 0.65, ring = Math.round(8 + u * 60); g2.globalAlpha = Math.max(0, 0.8 - u); g2.fillStyle = col;
      for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; g2.fillRect(Math.round(HERO_X + 4 + Math.cos(a) * ring), Math.round(34 + Math.sin(a) * ring * 0.6), 3, 3); }
      g2.globalAlpha = 1; g2.save(); g2.setTransform(1, 0, 0, 1, 0, 0);
      const slide = Math.max(0, 1 - u / 0.2), by = Math.round(H * SCALE * 0.2), bh = Math.round(H * SCALE * 0.36);
      g2.fillStyle = '#000'; g2.fillRect(0, by, cw, bh); g2.fillStyle = col; g2.fillRect(0, by, cw, 4); g2.fillRect(0, by + bh - 4, cw, 4);
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.font = `900 ${Math.round(bh * 0.18)}px -apple-system, "PingFang TC", sans-serif`; g2.fillStyle = '#e8e0f0'; g2.fillText(SKILLS[o.id].name + ' ＋ ' + root.Rune.NAME[o.r], cw / 2 + slide * cw * 0.6, by + bh * 0.28);
      g2.font = `900 ${Math.round(bh * 0.36)}px -apple-system, "PingFang TC", sans-serif`; g2.fillStyle = col; g2.fillText(root.Rune.FORM[o.id][o.r][0], cw / 2 + slide * cw * 0.75, by + bh * 0.64);
      g2.restore();
    }
    function drawChestOpen(c, p, dt) {
      const M = MAPS.chest, Pl = PAL.chest, x0 = Math.round(W / 2 - 5), y0 = GROUND - 8, POP = 0.35;
      const shake = p < POP ? Math.round(Math.sin(c.t * 60) * (p / POP) * 1.5) : 0;
      const part = (r0, r1, dx, dy) => { for (let r = r0; r < r1; r++) for (let k = 0; k < M[r].length; k++) { const ch = M[r][k]; if (ch === '.') continue; g2.fillStyle = p < POP && Math.floor(c.t * 14) % 2 && ch !== 'K' ? '#ffffff' : Pl[ch]; g2.fillRect(x0 + k + dx, y0 + r + dy, 1, 1); } };
      if (p >= POP) {
        const q = (p - POP) / (1 - POP), cx = W / 2, cy = y0 + 3;
        if (!c.popped) { c.popped = true; snd('clink'); for (let k = 0; k < 16; k++) { const a = -Math.PI * (0.1 + 0.8 * Math.random()); c.pts.push({ x: cx, y: cy, vx: Math.cos(a) * (20 + Math.random() * 30), vy: Math.sin(a) * (40 + Math.random() * 30), t: 0 }); } }
        g2.save(); g2.translate(cx, cy); g2.rotate(c.t * 1.2); g2.globalAlpha = 0.5 * (1 - q * 0.7); g2.fillStyle = '#ffe9a0';   // 從箱口轉出來的金光
        for (let k = 0; k < 8; k++) { g2.rotate(Math.PI / 4); g2.beginPath(); g2.moveTo(0, 0); g2.lineTo(-2.5, -40); g2.lineTo(2.5, -40); g2.fill(); }
        g2.restore(); g2.globalAlpha = 1;
        part(3, M.length, 0, 0);
        const ly = -Math.round(18 * Math.sin(Math.min(1, q * 1.4) * Math.PI / 2)), lx = Math.round(q * 6); g2.globalAlpha = Math.max(0, 1 - q * 1.2); part(0, 3, lx, ly); g2.globalAlpha = 1;   // 蓋子彈飛
        c.pts.forEach(o => { o.t += dt; o.x += o.vx * dt; o.y += o.vy * dt; o.vy += 90 * dt; g2.fillStyle = (o.t * 6 | 0) % 2 ? '#ffd84d' : '#ffffff'; g2.fillRect(Math.round(o.x), Math.round(o.y), 2, 2); });
        if (q > 0.75) { g2.globalAlpha = (q - 0.75) / 0.25 * 0.6; g2.fillStyle = '#fff8c8'; g2.fillRect(-4, -4, W + 8, H + 8); g2.globalAlpha = 1; }
      } else part(0, M.length, shake, 0);
    }
    function drawSparks(dt) {
      if (!sparkCv || !sparks.length) return;
      PFX.clearFrame(sparkFrame);
      sparks.forEach(f => { f.update(dt); f.draw(sparkFrame, 'back'); f.draw(sparkFrame, 'front'); });
      PFX.composite(sparkFrame, sparkImg.data, null);
      sparkG.putImageData(sparkImg, 0, 0);
      g2.imageSmoothingEnabled = false; g2.drawImage(sparkCv, 0, 0, W, H);
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t >= PFX.fx.hitSpark.meta.duration) sparks.splice(i, 1);
    }
    const TINTS = { flash: ['#ffffff', 0.8], ice: ['#9fd8ff', 0.55], psn: ['#a77bff', 0.5], hurt: ['#ff3b3b', 0.7] };
    const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
    function tinted(hex, tn) {
      if (!tn) return hex;
      const [tc, a] = TINTS[tn], c = rgb(hex), t = rgb(tc);
      return 'rgb(' + c.map((v, i) => Math.round(v + (t[i] - v) * a)).join(',') + ')';
    }
    const bodyCache = {};
    const isEye = ch => ch === 'W' || ch === 'R';
    function body(id, map, pal, tn, flip, skipEyes) {
      const key = id + '|' + (tn || '') + '|' + (flip ? 1 : 0);
      if (bodyCache[key]) return bodyCache[key];
      const h = map.length, w = map[0].length, c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) {
        const ch = map[r][flip ? w - 1 - x : x];
        if (ch === '.' || (skipEyes && isEye(ch)) || !pal[ch]) continue;
        g.fillStyle = tinted(pal[ch], tn); g.fillRect(x, r, 1, 1);
      }
      return (bodyCache[key] = c);
    }
    const eyeCache = {};
    function eyesOf(art) {
      if (eyeCache[art]) return eyeCache[art];
      const map = MAPS[art], out = [], h = map.length, w = map[0].length;
      for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) { const ch = map[r][w - 1 - x]; if (isEye(ch)) out.push([x, r, ch]); }
      return (eyeCache[art] = out);
    }
    // 眼睛的光暈預先畫成小圖（亮度分 6 級），不必每格重算模糊
    const eyeGlow = new Map(), EYE_PAD = 14;
    function drawEyes(art, glow, x0, y0, sc, pulse) {
      const lv = Math.round(Math.min(1, Math.max(0, (pulse - 0.5) * 2)) * 5), key = art + '|' + glow + '|' + sc + '|' + lv;
      let im = eyeGlow.get(key);
      if (!im) {
        const map = MAPS[art], u = sc * SCALE; im = document.createElement('canvas');
        im.width = Math.ceil(map[0].length * u) + EYE_PAD * 2; im.height = Math.ceil(map.length * u) + EYE_PAD * 2;
        const g = im.getContext('2d', CPU2D); g.shadowColor = glow; g.shadowBlur = 10 * (0.5 + lv / 10);
        eyesOf(art).forEach(([cx, cy, ch]) => { g.fillStyle = ch === 'R' || art === 'bat' ? glow : '#fffbe0'; g.fillRect(EYE_PAD + cx * u, EYE_PAD + cy * u, u, u); });
        if (eyeGlow.size > 240) eyeGlow.clear();
        eyeGlow.set(key, im);
      }
      const a = g2.globalAlpha; g2.globalAlpha = 0.85 + 0.15 * pulse;
      g2.drawImage(im, x0 - EYE_PAD / SCALE, y0 - EYE_PAD / SCALE, im.width / SCALE, im.height / SCALE);
      g2.globalAlpha = a;
    }
    function bands(cols, y0, y1) { const h = (y1 - y0) / cols.length; cols.forEach((c, i) => { g2.fillStyle = c; g2.fillRect(-4, Math.round(y0 + i * h), W + 8, Math.ceil(h) + 1); }); }
    function pixCircleTop(cx, cy, r, col) { g2.fillStyle = col; for (let y = -r; y <= 0; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g2.fillRect(cx - w, cy + y, w * 2, 1); } }
    // ===== 調亮的石磚地城（11/22，照 樣本/美術乙版原怪物.html） =====
    const INK = '#1c1418';
    const rect = (col, x, y, w, h) => { g2.fillStyle = col; g2.fillRect(x, y, w, h); };
    function torch(x, y, t) {
      rect(INK, x, y, 2, 5); const f = calm() ? 0 : Math.round(Math.sin(t * 14 + x));
      rect('#f08a3a', x, y - 3, 2, 3); rect('#ffd27a', x, y - 2, 1, 1 + (f > 0 ? 1 : 0)); rect('rgba(240,138,58,.14)', x - 8, y - 9, 18, 18);
    }
    // 變回原樣：t 0～peel 亂碼由上往下剝落（上半已是居民，下半還是壞掉的樣子在抖）→ ～hop 跳一下 → ～end 往左走、淡出
    const backs = [];
    let resBefore = 0;   // 開局時小鎮有幾隻居民（結算比對用）
    function drawBacks() {
      for (let i = backs.length - 1; i >= 0; i--) if (S.t - backs[i].t0 >= BACK.end) backs.splice(i, 1);
      backs.forEach(b => {
        const m = b.m, id = m.k.dex, sc = m.scale || 1, map = MAPS[m.k.art], sz = root.ResArt.size(id);
        const t = S.t - b.t0, bw = map[0].length * sc, bh = map.length * sc, rw = sz.w * sc, rh = sz.h * sc, lift = m.fly ? 9 : 0, still = calm();
        const good = (x, y) => { g2.save(); g2.translate(Math.round(x - rw / 2), Math.round(y - rh)); g2.scale(sc, sc); root.ResArt.draw(g2, id, 0, 0, S.t); g2.restore(); };
        const base = GROUND - lift;
        if (t < BACK.peel) {
          const p = t / BACK.peel, cut = Math.round(base - bh - 4 * sc + (bh + 4 * sc) * p), x0 = Math.round(b.x - bw / 2);
          g2.save(); g2.beginPath(); g2.rect(b.x - bw, 0, bw * 2, cut); g2.clip(); good(b.x, base); g2.restore();
          const img = body(m.kind, map, LOOK[m.kind].pal, Math.floor(t * 20) % 3 === 0 ? 'flash' : '', true, true);
          for (let y = Math.max(cut, base - bh); y < base; y += 2) {   // 每兩格一條，左右錯位
            const dx = still ? 0 : Math.round(Math.sin(y * 7.3 + Math.floor(t * 24) * 2.1) * 2);
            g2.save(); g2.beginPath(); g2.rect(x0 - 4, y, bw + 8, Math.min(2, base - y)); g2.clip(); g2.drawImage(img, x0 + dx, base - bh, bw, bh); g2.restore();
          }
          g2.fillStyle = '#fff6d0'; g2.fillRect(x0 - 2, cut, bw + 4, 1);
          if (!still) for (let j = 0; j < 5; j++) {   // 剝下來的亂碼碎塊往上飄
            g2.fillStyle = j % 2 ? '#57e3d4' : '#ff4ad8';
            g2.fillRect(Math.round(b.x + Math.sin(j * 2.4 + 1) * bw * 0.6), Math.round(cut - 2 - ((t * 40 + j * 3) % 9)), j % 3 ? 1 : 2, 1);
          }
          return;
        }
        const hopP = Math.min(1, (t - BACK.peel) / (BACK.hop - BACK.peel)), q = Math.max(0, (t - BACK.hop) / (BACK.end - BACK.hop));
        const up = still ? 0 : Math.round(Math.sin(Math.PI * hopP) * 5) + (q > 0 ? Math.floor(q * 6) % 2 : 0);
        g2.save(); g2.globalAlpha = q > 0.55 ? Math.max(0, (1 - q) / 0.45) : 1;
        good(b.x - BACK.walk * q, base - up);
        g2.restore();
      });
    }
    // 亂碼之王逃走：抖一下 → 邊縮邊往右上飛走
    const flees = [], FLEE = 1.1;
    function drawFlees() {
      for (let i = flees.length - 1; i >= 0; i--) if (S.t - flees[i].t0 >= FLEE) flees.splice(i, 1);
      flees.forEach(f => {
        const m = f.m, map = MAPS[m.k.art], t = S.t - f.t0, q = Math.max(0, (t - 0.35) / (FLEE - 0.35)), sc = (m.scale || 1) * (1 - 0.75 * q), bw = map[0].length * sc, bh = map.length * sc, still = calm();
        const x = f.x + (W + 6 - f.x) * q * q, y = GROUND - q * 24 - (still ? 0 : Math.sin(Math.PI * q) * 8), img = body(m.kind, map, LOOK[m.kind].pal, Math.floor(t * 14) % 4 === 0 ? 'flash' : '', true, false);
        g2.save(); g2.globalAlpha = q > 0.8 ? Math.max(0, (1 - q) / 0.2) : 1;
        for (let yy = 0; yy < bh; yy += 2) { const dx = still ? 0 : Math.round(Math.sin(yy * 7.3 + Math.floor(t * 22) * 2.1) * 2); g2.save(); g2.beginPath(); g2.rect(x - bw, y - bh + yy, bw * 2, 2); g2.clip(); g2.drawImage(img, Math.round(x - bw / 2) + dx, Math.round(y - bh), bw, bh); g2.restore(); }
        if (!still) for (let j = 0; j < 6; j++) { g2.fillStyle = j % 2 ? '#57e3d4' : '#ff4ad8'; g2.fillRect(Math.round(x - 4 - j * 3 - t * 6), Math.round(y - bh / 2 + Math.sin(j * 2.4 + t * 9) * bh * 0.4), 2, 1); }
        g2.restore();
      });
    }
function warmStage(){
 g2.save();
 rect('rgba(24,12,41,.3)',0,0,W,H);
 g2.globalCompositeOperation='lighter';
 for(const x of [25,65,105]){
  const glow=g2.createRadialGradient(x,15,0,x,15,17);
  glow.addColorStop(0,'#ff9d3888');glow.addColorStop(1,'#ff8c2000');
  rect(glow,x-17,0,34,33);rect('#ffe190',x-1,14,2,2);
  if(!calm())for(let i=0;i<3;i++)rect('#ffd26c',x+Math.round(2*Math.sin(i+S.t)),13-Math.floor((S.t*7+i*4)%12),1,1);
 }
 for(const f of S.fx){
  const p=f.t/f.dur;
  g2.globalAlpha=Math.max(0,1-p)*.4;
  if(f.k==='laser')rect(f.c,26,f.y-5,102,10);
  if(f.k==='thunder')rect('#ffe692',f.x-5,0,10,44);
  if(f.k==='meteor')for(let j=0;j<7;j++)rect('#ff8038',f.x-2-j,Math.round(38*p)-j*2,3,2);
  if(f.k==='blast'||f.k==='flame')rect('#f86732',f.x-17,40,34,5);
  if(f.k==='ice')for(let i=0;i<16;i++)rect('#9feaff',35+i*6,42-(i%4)*2,2,4+i%4*2);
  if(f.k==='chain')for(const [x,y] of f.pts)rect('#a979ff',x-3,y-3,7,7);
  if(f.k==='shot')rect('#ffd554',f.x1-1,f.y-1,4,3);
 }
 for(const m of S.mons){
  if(m.flash<=0)continue;
  g2.globalAlpha=.35;
  const y=m.fly?22:34;
  const glow=g2.createRadialGradient(m.x,y,0,m.x,y,14);
  glow.addColorStop(0,tone||'#fff1b1');glow.addColorStop(1,'transparent');
  rect(glow,m.x-14,y-14,28,28);
 }
 if(lastHit>=0&&S.t-lastHit<.26){
  g2.globalAlpha=.2*(1-(S.t-lastHit)/.26);
  rect(tone,0,42,W,2);
 }
 g2.restore();
}
function flash(list,color){
 const t=performance.now();
 list.forEach((i,k)=>tints.push({i,c:color,t:t+k*24}));
}
const board=$('wv-board'),cells=board.children;
let lastHit=-1,tone='#ffca73';
// 12/24 電腦卡頓：特效畫布以前每次放招都重開一張「整個視窗 × 2 倍」的大圖，視窗越大越卡。
// 現在只蓋住舞台到棋盤，開局配好就一直用；光彈、碎屑、格子閃框也畫在這裡，不再每個都開一個動畫圖層
const layer=$('sigils'),brush=layer.getContext('2d',CPU2D);
let spells=[];
const bolts=[],pops=[],tints=[];
let fxShown=false;
const geo={x:0,y:0,w:0,h:0,k:1,cells:[],old:true,at:0};
function measure(){
 const st=cv.parentElement.getBoundingClientRect(),wr=$('wv-board-wrap').getBoundingClientRect();
 const bx=wr.left+board.offsetLeft+board.clientLeft,by=wr.top+board.offsetTop+board.clientTop;   // 用版面位置算，翻面動畫中也不會歪
 const x=Math.max(0,Math.floor(Math.min(st.left,wr.left)-24)),y=Math.max(0,Math.floor(Math.min(st.top,wr.top)-16));
 const right=Math.min(root.innerWidth,Math.ceil(Math.max(st.right,wr.right)+24)),bottom=Math.min(root.innerHeight,Math.ceil(wr.top+board.offsetTop+board.offsetHeight+28));
 const k=Math.min(2,Math.max(1,root.devicePixelRatio||1)),w=Math.max(1,right-x),h=Math.max(1,bottom-y);
 if(w!==geo.w||h!==geo.h||k!==geo.k){layer.width=Math.round(w*k);layer.height=Math.round(h*k);layer.style.width=w+'px';layer.style.height=h+'px'}
 if(x!==geo.x||y!==geo.y||!geo.w)layer.style.transform=`translate(${x}px,${y}px)`;
 geo.x=x;geo.y=y;geo.w=w;geo.h=h;geo.k=k;geo.old=false;geo.at=performance.now();
 geo.cells=[...cells].map(c=>({x:bx+c.offsetLeft-x,y:by+c.offsetTop-y,w:c.offsetWidth,h:c.offsetHeight}));
}
const stale=()=>{geo.old=true};
const fresh=()=>{if(geo.old||geo.cells.length!==cells.length||(!fxShown&&performance.now()-geo.at>100))measure()};   // 一輪特效的第一下重新量一次位置，之後沿用
root.addEventListener('resize',stale);root.addEventListener('scroll',stale,{passive:true,capture:true});
function hideFx(){if(!fxShown)return;fxShown=false;brush.setTransform(1,0,0,1,0,0);brush.clearRect(0,0,layer.width,layer.height);layer.style.visibility='hidden'}
layer.style.visibility='hidden';
// 光暈：同一個顏色只算一次
const halos=new Map();
function halo(c){
 let im=halos.get(c);if(im)return im;
 im=document.createElement('canvas');im.width=im.height=48;const g=im.getContext('2d',CPU2D);
 const r=g.createRadialGradient(24,24,4,24,24,24);r.addColorStop(0,c+'cc');r.addColorStop(.45,c+'55');r.addColorStop(1,c+'00');
 g.fillStyle=r;g.fillRect(0,0,48,48);halos.set(c,im);return im;
}
// 光彈的快慢曲線 cubic-bezier(.25,.1,.6,1)，先算好 65 個點
const BEZ=(()=>{const f=(a,b,t)=>3*a*t*(1-t)*(1-t)+3*b*t*t*(1-t)+t*t*t,out=[];for(let i=0,t=0;i<=64;i++){while(t<1&&f(.25,.6,t)<i/64)t+=.001;out.push(f(.1,1,Math.min(1,t)))}return out})();
const bez=p=>{const q=Math.min(1,Math.max(0,p))*64,i=Math.min(63,Math.floor(q));return BEZ[i]+(BEZ[i+1]-BEZ[i])*(q-i)};
function drawBolt(b,now){
 const p=bez((now-b.t)/b.ms),z=p<.3?.7+.4*p/.3:1.1-.2*(p-.3)/.7,s=b.s,h=s*.6,w=s*2.2;
 brush.save();brush.translate(b.x+b.dx*p-geo.x,b.y+b.dy*p-geo.y);brush.rotate(b.a);brush.scale(z,z);
 const g=halo(b.c);
 brush.globalAlpha=.5;brush.drawImage(g,-w-6,-8,w+12,16);
 brush.globalAlpha=.9;brush.fillStyle=b.c;for(let x=0;x<w;x+=11){const d=Math.min(6,w-x),e=(x+d/2)/w*2-1,t=4*Math.sqrt(Math.max(0,1-e*e));brush.fillRect(x-w,-t/2,d,t)}
 brush.globalAlpha=1;brush.drawImage(g,-h/2-9,-h/2-9,h+18,h+18);
 brush.fillStyle=b.c;brush.beginPath();brush.arc(0,0,h/2+1.8,0,7);brush.fill();brush.fillStyle='#fff';brush.beginPath();brush.arc(0,0,h/2,0,7);brush.fill();
 brush.restore();
}
function drawPop(o,now){
 const p=Math.floor(Math.min(1,(now-o.t)/420)*6)/6,x=o.x+o.dx*p-o.s/2-geo.x,y=o.y+o.dy*p-o.s/2-geo.y;
 brush.globalAlpha=1-p;brush.fillStyle='#000';brush.fillRect(x+2,y+2,o.s,o.s);brush.fillStyle=o.c;brush.fillRect(x,y,o.s,o.s);brush.globalAlpha=1;
}
function drawTint(o,now){
 const r=geo.cells[o.i];if(!r)return;const p=(now-o.t)/360,w=3-2*p;
 brush.fillStyle=o.c;brush.globalAlpha=.27*(1-p);brush.fillRect(r.x,r.y,r.w,r.h);
 brush.globalAlpha=1-.67*p;brush.strokeStyle=o.c;brush.lineWidth=w;brush.strokeRect(r.x+w/2,r.y+w/2,r.w-w,r.h-w);brush.globalAlpha=1;
}
const purge=(a,keep)=>{let n=0;for(const o of a)if(keep(o))a[n++]=o;a.length=n};
function segment(points,c,width=2){
 brush.beginPath();
 points.forEach(([x,y],i)=>i?brush.lineTo(x,y):brush.moveTo(x,y));
 brush.strokeStyle=c;edge(width);
}
// 外圈淡淡的光：同一條線先用半透明描粗一點（以前用模糊陰影，很吃效能）
let aura='#fff';
function edge(width){
 const a=brush.globalAlpha,c=brush.strokeStyle;
 brush.globalAlpha=a*.28;brush.strokeStyle=aura;brush.lineWidth=width+3;brush.stroke();
 brush.globalAlpha=a;brush.strokeStyle=c;brush.lineWidth=width;brush.stroke();
}
function dot(x,y,c,r=2){
 brush.fillStyle=c;
 brush.fillRect(Math.round(x-r),Math.round(y-r),r*2,r*2);
}
function circle(x,y,r,c,width=2){
 brush.strokeStyle=c;brush.beginPath();
 brush.arc(x,y,r,0,Math.PI*2);edge(width);
}
function addSpell(key,list,c){
 fresh();
 const points=list.map(i=>{const r=geo.cells[i];return [r.x+r.w/2,r.y+r.h/2]});
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
 const currentSpell={key,points,x,y,c,t:S.t,evo:S.evo[key],targets:[]};
 spells.push(currentSpell);return currentSpell;
}
function sigil(f,age){
 const {key,points,x,y,c,evo}=f;
 const p=Math.min(1,age/.19),q=Math.min(1,Math.max(0,(age-.15)/.15));
 const size=geo.cells[0].w,half=size*.39;
 const rainbow=['#fda6bd','#ffca64','#fff799','#86ffbe','#6adcff','#ceb4ff'];
 const left=points[0][0]-half,right=points.at(-1)[0]+half;
 brush.save();
 brush.globalAlpha=Math.min(1,(.77-age)*4);
 aura=c;
 if(key==='laser'){
  for(const edge of [-1,1]){
   const yy=y+edge*half;
   segment([[left,yy],[left+(right-left)*p,yy]],c,3);
   dot(left+(right-left)*p,yy,'#fffbea',3);
  }
  points.forEach(([px,py],i)=>{
   if(i>p*6)return;
   const col=evo?rainbow[i%6]:c;
   segment([[px-half,py+half],[px-half,py-half],[px+half,py-half]],col);
   if(q>0)segment([[px,y-half],[px,y-half-q*size*.65]],col,3);
  });
 }else if(key==='chain'||key==='thunder'){
  const chain=key==='chain';
  const line=[];
  for(let i=0;i<=Math.floor(points.length*6*p);i++){
   const j=(i*13+Math.floor(age*24)*7)%11-5;
   line.push(chain?[left+(right-left)*i/(points.length*6),y+half*.78+j]:[x+half*.75+j,points.at(-1)[1]+half-(size*(points.length-1)+2*half)*i/(points.length*6)]);
  }
  segment(line,c,evo?6:4);segment(line,'#ffffec',1.5);
  if(line.length)dot(...line.at(-1),'#fffde5',3);
 }else if(key==='ice'){
  points.forEach(([px,py],i)=>{
   if(p*7<i)return;
   for(let k=0;k<4;k++){
    const x0=px-half+half*.5*k,h=half*(k%2?.55:.92);
    const base=py+half-q*size*.5;
    segment([[x0,base],[x0+half*.25,base-h],[x0+half*.5,base]],k%2?'#62cfff':'#e7fbff',3);
   }
   if(evo)circle(px,py,half,c,2);
  });
 }else if(key==='blast'||key==='hole'||key==='poison'){
  for(let i=0;i<24;i++){
   const angle=i*2.4+(key==='hole'?age*9:0);
   const distance=(1-p)*(size*.9+i%4*5)+5+q*(key==='blast'?size:0);
   const px=x+Math.cos(angle)*distance*1.4,py=y+Math.sin(angle)*distance;
   if(key==='poison')circle(px,py-age*(i%5)*16,2+i%4,i%2?c:'#d2ff99');
   else dot(px,py,i%3?c:'#fff8d7',i%3+1);
  }
  if(key==='hole'){circle(x,y,7+p*9,c,4);circle(x,y,5+p*6,'#201631',6)}
  if(key==='blast'&&q>0)circle(x,y,5+q*size*(evo?1.5:1),c,3);
 }else if(key==='meteor'||key==='snipe'){
  const py=points.at(-1)[1]-(points.at(-1)[1]-points[0][1])*p;
  if(key==='meteor'){
   for(let i=0;i<8;i++)dot(x+half*.75+Math.sin(i)*3,py+i*5,i<3?'#ffe494':c,5-i*.45);
  }else{
   circle(x,py,half,c);segment([[x-half-5,py],[x+half+5,py]],c,1);
   segment([[x,py-half-5],[x,py+half+5]],c,1);
  }
 }else{
  circle(x,y,half*(.58+p*.6),c,2);
  if(key==='turret')for(const n of [-1,1])dot(x+n*half,y-half,c,4);
 }
 for(const [tx,ty] of f.targets){
  if(age<.15)continue;
  const starts=key==='laser'||key==='ice'?points:[[x,y]];
  starts.forEach(([sx,sy],i)=>{
   const dx=tx+(i-(starts.length-1)/2)*5-sx;
   const dy=ty-sy;
   const tail=Math.max(0,q-.18);
   const col=evo&&key==='laser'?rainbow[i%6]:c;
   const point=u=>[sx+dx*u,sy+dy*u];
   if(q<1){
    segment([point(tail),point(q)],col,3);dot(...point(q),'#fff9e6',2);
   }
  });
 }
 brush.restore();
}
let nearOn=false;
function setNear(v){if(v!==nearOn){nearOn=v;$('wv-board-wrap').classList.toggle('danger',v)}}
function drawSpells(){
 if(S.over){spells.length=bolts.length=pops.length=tints.length=0;hideFx();setNear(false);return}
 const near=E.front(),now=performance.now();
 setNear(!!(near&&near.x<49&&!S.paused&&!S.choosing&&!calm()));
 purge(spells,f=>S.t-f.t<.77&&!calm());purge(bolts,b=>now-b.t<b.ms);purge(pops,o=>now-o.t<420);purge(tints,o=>now-o.t<360);
 if(!spells.length&&!bolts.length&&!pops.length&&!tints.length){hideFx();return}
 if(geo.old||geo.cells.length!==cells.length)measure();
 if(!fxShown){fxShown=true;layer.style.visibility=''}
 brush.setTransform(geo.k,0,0,geo.k,0,0);brush.clearRect(0,0,geo.w,geo.h);
 if(spells.length){
  spells.forEach(f=>sigil(f,S.t-f.t));
  for(const b of geo.cells)brush.clearRect(b.x+b.w*.29,b.y+b.h*.23,b.w*.42,b.h*.54);   // 數字的位置留空，不擋字
 }
 for(const o of tints)if(now>=o.t)drawTint(o,now);
 for(const b of bolts)if(now>=b.t)drawBolt(b,now);
 for(const o of pops)if(now>=o.t)drawPop(o,now);
}

    let wallCv = null;   // 磚牆和窗洞不會動，畫一次存起來
    function drawBg(t) {
      const b = GROUND;
      if (!wallCv) {
        wallCv = document.createElement('canvas'); wallCv.width = W; wallCv.height = b;
        const g = wallCv.getContext('2d', CPU2D), box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
        box('#5a5262', 0, 0, W, b); g.fillStyle = '#433c4a';
        for (let r = 0; r * 4 < b; r++) { g.fillRect(0, r * 4, W, 1); for (let c = (r % 2) * 4; c < W; c += 8) g.fillRect(c, r * 4, 1, 4); }
        for (let x = 0; x < W; x += 40) { box(INK, x + 17, 9, 14, 20); box('#2e2836', x + 18, 10, 12, 19); box('#3a3344', x + 18, 10, 12, 3); }
      }
      g2.drawImage(wallCv, 0, 0);
      const sh = calm() ? 0.5 : 0.5 + Math.sin(t * 1.5) * 0.15;
      g2.fillStyle = `rgba(108,232,188,${(0.10 * sh * 2).toFixed(3)})`; for (let y = 0; y < b; y++) g2.fillRect(52 + y * 0.35, y, 16 + y * 0.2, 1);
      rect(INK, 54, 0, 14, 2); rect('#6ce8bc', 56, 0, 10, 1);
      [24, 64, 104].forEach(x => { g2.fillStyle = 'rgba(255,190,110,.07)'; for (let r = 26; r > 6; r -= 5) { g2.beginPath(); g2.arc(x + 1, 16, r, 0, 6.3); g2.fill(); } torch(x, 16, t); });
      rect('#6a6070', 0, b - 3, W, 3);
      rect(INK, 0, b, W, 1); rect('#4e4656', 0, b + 1, W, H - b + 4); g2.fillStyle = '#5e5466';
      for (let r = 0; b + 3 + r * 5 < H; r++) for (let i = 0; i < 24; i++) g2.fillRect(i * 6 + 1 + (r % 2) * 3, b + 3 + r * 5, 4, 2);
      rect('#6e6476', 0, b + 1, W, 1);
    }
    const HEART_SMALL = ['.x.x.', 'xwxxx', 'xxxxx', '.xxx.', '..x..'];
    const HEART_BIG = ['.xx..xx.', 'xwwxxxxx', 'xwxxxxxx', 'xxxxxxxx', '.xxxxxx.', '..xxxx..', '...xx...'];
    function draw(dt) {
      const sh = S && S.shake > 0 && !calm() ? S.shake * 5 : 0;
      g2.setTransform(SCALE, 0, 0, SCALE, Math.round((Math.random() - 0.5) * sh) * SCALE, Math.round((Math.random() - 0.5) * sh) * SCALE); g2.imageSmoothingEnabled = false;
      drawBg(S ? S.t : 0); if(S)warmStage();
      if (!S) return;
      // 毒霧：綠色方塊泡泡一顆顆冒上來（12/2 碎屑風）
      S.clouds.forEach(cl => {
        const fade = Math.min(1, (cl.dur - cl.t) / 0.6);
        g2.globalAlpha = fade;
        for (let j = 0; j < 12; j++) { const bx = Math.round(cl.x - 18 + (j * 7) % 36), by = Math.round(GROUND - 2 - ((S.t * 8 + j * 3) % 12)), sz = 2 + (j % 2); PX(j % 3 ? '#9be15d' : '#d8ff9a', bx, by, sz, sz); PX('#3a6a20', bx + sz, by + 1, 1, sz - 1); }
        g2.globalAlpha = 1;
      });
      // 黑洞：深紫色的洞＋外圈轉的像素點＋周圍碎屑被吸進去；畫在怪物後面（被吸進去的怪物還看得到）
      S.holes.forEach(h => {
        const r = Math.min(8, h.t * 30), pul = Math.floor(S.t * 8) % 2, hy = 30;
        PX('#000000', h.x - r, hy - r * 0.8, r * 2 + 1, r * 1.6); PX('#1a0e2a', h.x - r + 2, hy - r * 0.8 + 1, r * 2 - 3, r * 1.6 - 2); PX('#000000', h.x - r / 2, hy - r * 0.4, r, r * 0.8);
        for (let i = 0; i < 14; i++) { const an = i / 14 * 6.283 + S.t * 5, rr = r + 3 + pul; PX(i % 3 ? '#a77bff' : '#ffffff', h.x + Math.cos(an) * rr, hy + Math.sin(an) * rr * 0.75, i % 2 ? 2 : 1, i % 2 ? 2 : 1); }
        if (dt && !calm() && Math.random() < 0.6) { const an = Math.random() * 6.28, d = 16 + Math.random() * 8; pulls.push({ x: h.x + Math.cos(an) * d, y: hy + Math.sin(an) * d * 0.6, tx: h.x, ty: hy, t: 0, c: Math.random() < 0.5 ? '#a77bff' : '#ffffff' }); }
        if (h.dur - h.t < 0.06 && !holeDone.has(h)) { holeDone.add(h); chipBurst(h.x, hy, '#a77bff', 24, 30); }
      });
      for (let i = pulls.length - 1; i >= 0; i--) { const q = pulls[i]; q.t += dt || 0; if (q.t >= 0.5) { pulls.splice(i, 1); continue; } const k = q.t / 0.5; PX(q.c, q.x + (q.tx - q.x) * k, q.y + (q.ty - q.y) * k, 1, 1); }
      drawFlees();
      drawBacks();   // 變回原樣的居民畫在主角和活著的怪物後面，不擋視線
      drawFollower();
      // 主角
      const hx = HERO_X - 6 + (S.heroAtk > 0 ? 2 : 0), hb = root.HeroArt.MOVE[S.char] === 'walk' ? (Math.floor(S.t * 3) % 2) * 0.5 : 0, hy0 = GROUND - 20 - hb, htn = S.hurtT > 0 ? 'hurt' : '';
      if (kc && kc.down) {   // 劇情殺：被撞倒、躺在地上，頭上轉小星星
        g2.save(); g2.translate(HERO_X - 4, GROUND - 6); g2.rotate(-Math.PI / 2); root.HeroArt.draw(g2, S.char, -10, -12, { t: S.t, calm: true, shadow: false }); g2.restore();
        if (!calm()) { const k = Math.floor(S.t * 3) % 3; ['#fff', '#ffd84d', '#fff'].forEach((c, j) => PX(c, HERO_X - 12 + ((j * 5 + k * 2) % 14), GROUND - 14 + (j % 2) * 2, 1, 1)); }
      } else {
        happyT = Math.max(0, happyT - (dt || 0));
        const mood = S.hurtT > 0 ? 'hurt' : (S.heroAtk > 0 || S.heroRaise > 0) ? 'mad' : happyT > 0 ? 'happy' : '';
        const act = S.heroRaise > 0 ? Math.max(0, 1 - S.heroRaise / 0.6) : -1;   // 放技能：各自的出招動作（火花膨脹、電電放電、石頭砸地）
        const lift = root.HeroArt.draw(g2, S.char, hx, hy0, { t: S.t, calm: calm(), tint: htn, shadowY: GROUND, lively: true, mood, act }) || 0;
        if (act >= 0.55 && act < 0.62 && S.char === 'dun' && !calm()) S.shake = Math.max(S.shake, 0.12);
        drawTablet(hx, hy0 + lift);
      }
      // 砲台
      S.turrets.forEach(tu => {
        g2.fillStyle = '#000'; g2.fillRect(tu.x - 4, GROUND - 5, 9, 5); g2.fillRect(tu.x - 3, GROUND - 9, 7, 5);
        g2.fillStyle = '#7a6420'; g2.fillRect(tu.x - 3, GROUND - 4, 7, 4);
        g2.fillStyle = '#ffd84d'; g2.fillRect(tu.x - 2, GROUND - 8, 5, 4); g2.fillRect(tu.x + 2, GROUND - 7, 4, 2);
        g2.fillStyle = '#000'; g2.fillRect(tu.x - 4, GROUND - 11, 9, 2);
        g2.fillStyle = '#ffd84d'; g2.fillRect(tu.x - 3, GROUND - 11, Math.round(7 * (1 - tu.t / tu.dur)), 1);
        PX('#000', tu.x - 4, GROUND - 13, 9, 7); PX('#ffd84d', tu.x - 3, GROUND - 12, 7, 5); PX('#fff3b0', tu.x - 2, GROUND - 12, 2, 2); PX('#000', tu.x + 4, GROUND - 10, 3, 2); PX('#ffd84d', tu.x + 4, GROUND - 10, 2, 1);   // 12/2 像素砲頭
      });
      // 怪物
      S.mons.slice().sort((a, b) => b.x - a.x).forEach(m => {
        const k = m.k, lk = LOOK[m.kind], map = MAPS[k.art], sc = m.scale || 1;
        const tn = m.flash > 0 ? 'flash' : m.frozen > 0 ? 'ice' : m.plague > 0 ? 'psn' : '';
        const bw = map[0].length * sc, bh = map.length * sc;
        const hop = m.fly ? 0 : m.frozen > 0 || m.boss ? 0 : Math.floor(m.phase * 3) % 2;
        const lift = m.fly ? 9 + (m.frozen > 0 ? 0 : Math.round(Math.sin(m.phase * 5) * 1.5)) : 0;
        let x0 = Math.round(m.x - bw / 2 + (m.rush > 0 ? -1 : 0)), y0 = Math.round(GROUND - bh - lift - hop);
        const entering = m.et > 0 && m.hp > 0;
        if (entering && m.enter === 'drop') {   // 從天上掉：地上影子越來越大，身體從畫面上方落下
          const p = 1 - m.et / m.etMax, sw = Math.max(2, Math.round(bw * p));
          g2.fillStyle = 'rgba(0,0,0,.55)'; g2.fillRect(Math.round(m.x - sw / 2), GROUND - 1, sw, 2);
          y0 = Math.round(y0 - (y0 + bh + 2) * (1 - p) * (1 - p));
        }
        if (entering && m.enter === 'rise') {   // 從地面冒：先閃紅色裂縫，再從地底爬出來
          const climb = 0.4;
          if (m.et > climb) {
            g2.fillStyle = Math.floor(S.t * 8) % 2 ? '#ff5a5a' : '#a32f2f';
            g2.fillRect(Math.round(m.x - 5), GROUND, 10, 2); g2.fillRect(Math.round(m.x - 2), GROUND - 1, 4, 1);
            return;
          }
          g2.fillStyle = '#2b1a1a'; g2.fillRect(Math.round(m.x - 5), GROUND, 10, 2);
          y0 = Math.round(y0 + bh * (m.et / climb));
        }
        g2.save();
        if (entering && m.enter === 'rise') { g2.beginPath(); g2.rect(0, 0, W, GROUND); g2.clip(); }
        if (m.hp <= 0 && m.goHome) { g2.restore(); return; }   // 打倒的改由 drawBacks 畫「變回原樣」
        if (m.hp <= 0) { const a = Math.max(0, m.dieT / 0.35); g2.globalAlpha = a; g2.translate(0, GROUND); g2.scale(1, a); g2.translate(0, -GROUND); }
        g2.drawImage(body(m.kind, map, lk.pal, tn, true, true), x0, y0, bw, bh);
        if (m.hp > 0) drawEyes(k.art, lk.eye, x0, y0, sc, 0.75 + Math.sin(S.t * 5 + m.x) * 0.25);
        if (m.frozen > 0 && m.hp > 0) {
          if (S.evo.ice) {   // 冰庫（進化 B）：整塊冰包起來，冰面有光一閃
            const bx = x0 - 2, by = y0 - 2, w = bw + 4, h = bh + 3, gx = Math.round((S.t * 24 + m.x) % (w + 8)) - 4;
            g2.globalAlpha = 0.35; PX('#bfe3ff', bx, by, w, h); g2.globalAlpha = 1;
            PX('#e0f4ff', bx, by, w, 1); PX('#e0f4ff', bx, by, 1, h); PX('#5a8ac0', bx + w - 1, by, 1, h); PX('#5a8ac0', bx, by + h - 1, w, 1);
            if (gx > 0 && gx < w - 2) { PX('#ffffff', bx + gx, by + 2, 1, 3); PX('#ffffff', bx + gx + 1, by + 5, 1, 2); }
            m.iced = true;
          } else { g2.strokeStyle = '#dff3ff'; g2.lineWidth = 1; g2.strokeRect(x0 - 0.5, y0 - 0.5, bw + 1, bh + 1); }
        }
        if (m.iced && !(m.frozen > 0)) { m.iced = false; if (m.hp > 0) chipBurst(m.x, y0 + bh / 2, '#9fd8ff', 14, 26); }   // 冰塊碎掉
        if (m.plague > 0 && m.hp > 0 && dt && !calm() && Math.random() < 0.12) chips.push({ x: x0 + Math.random() * bw, y: y0 + 2, vx: 0, vy: -8, life: 0.4, t: 0, s: 1, c: Math.random() < 0.5 ? '#c49bff' : '#9be15d' });
        g2.restore();
        if (m.k.elite && m.hp > 0 && !entering) {   // 菁英怪：頭上小皇冠、身邊冒紅色碎屑（12/2）
          const cx = Math.round(m.x);
          PX('#000', cx - 4, y0 - 6, 9, 5); PX('#ffd84d', cx - 3, y0 - 4, 7, 2); PX('#ffd84d', cx - 3, y0 - 5, 1, 1); PX('#ffd84d', cx, y0 - 5, 1, 1); PX('#ffd84d', cx + 3, y0 - 5, 1, 1); PX('#ff3a3a', cx, y0 - 4, 1, 1);
          if (dt && !calm() && Math.random() < 0.15 && chips.length < CHIP_MAX) chips.push({ x: m.x + (Math.random() - 0.5) * bw, y: y0 + 3 + Math.random() * bh * 0.4, vx: 0, vy: -16, life: 0.5, t: 0, s: 1, c: Math.random() < 0.5 ? '#ff3a3a' : '#ff8a5a' });
        }
        if (m.hp > 0 && !m.boss && !entering) {
          const bx = Math.round(m.x - 7), by = y0 - 4;
          g2.fillStyle = '#000'; g2.fillRect(bx, by, 14, 3);
          g2.fillStyle = '#4a0e0e'; g2.fillRect(bx + 1, by + 1, 12, 1);
          g2.fillStyle = m.hp / m.maxHp > 0.4 ? '#e8433c' : '#ff8a2a'; g2.fillRect(bx + 1, by + 1, Math.max(1, Math.round(12 * m.hp / m.maxHp)), 1);
        }
      });
      // 寶箱（關主倒下後跳到舞台中央）
      S.chests.forEach(c => {
        const p = c.t / c.dur, x = Math.round(c.x0 + (W / 2 - c.x0) * p - 5), y = Math.round(GROUND - 8 - 18 * Math.sin(Math.PI * p));
        g2.drawImage(body('chest', MAPS.chest, PAL.chest, Math.floor(c.t * 14) % 2 ? 'flash' : '', false, false), x, y);
      });
      // 愛心（11/20）：從怪物倒下的位置跳一下，再飛向主角；小的 5×5、大的 8×8
      S.hearts.forEach(h => {
        const p = h.t / Wave.CFG.heartFly, hx = HERO_X + 4, hy = GROUND - 17, hop = 0.35;
        let x = h.x, y = h.y;
        if (p < hop) y = h.y - 9 * Math.sin(Math.PI * p / hop);
        else { const q = (p - hop) / (1 - hop), e = q * q; x = h.x + (hx - h.x) * e; y = h.y + (hy - h.y) * e; }
        const map = h.big ? HEART_BIG : HEART_SMALL, w = map[0].length, x0 = Math.round(x - w / 2), y0 = Math.round(y - map.length / 2);
        g2.globalAlpha = p > 0.9 ? Math.max(0, (1 - p) * 10) : 1;
        g2.fillStyle = '#000';
        map.forEach((row, r) => { for (let c = 0; c < w; c++) if (row[c] !== '.') [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(o => g2.fillRect(x0 + c + o[0], y0 + r + o[1], 1, 1)); });
        map.forEach((row, r) => { for (let c = 0; c < w; c++) if (row[c] !== '.') { g2.fillStyle = row[c] === 'w' ? '#ffd6df' : '#ff5f7e'; g2.fillRect(x0 + c, y0 + r, 1, 1); } });
        g2.globalAlpha = 1;
      });
      if (S.rn) root.Rune.paint(g2, S, W, GROUND, calm());
      if (S.tw) root.Twist.paint(g2, S, W, GROUND, calm());
      // 時間變慢（鐘錶店任務）：舞台蓋一層淡藍、主角頭上一個小時鐘
      if (S.slowLeft > 0) {
        g2.globalAlpha = 0.14 + 0.06 * Math.sin(S.t * 6); g2.fillStyle = '#7fe9ff'; g2.fillRect(-4, -4, W + 8, H + 8); g2.globalAlpha = 1;
        const cx = HERO_X + 1, cy = GROUND - 27, a = S.t * -2;
        g2.fillStyle = '#000'; g2.beginPath(); g2.arc(cx, cy, 4.2, 0, 6.3); g2.fill();
        g2.fillStyle = '#e8fbff'; g2.beginPath(); g2.arc(cx, cy, 3.3, 0, 6.3); g2.fill();
        g2.strokeStyle = '#2a6fa8'; g2.lineWidth = 0.9; g2.beginPath(); g2.moveTo(cx, cy); g2.lineTo(cx, cy - 2.4); g2.moveTo(cx, cy); g2.lineTo(cx + Math.cos(a) * 2.2, cy + Math.sin(a) * 2.2); g2.stroke();
      }
      // 特效
      // 技能特效：全部改成像素碎屑風（12/2 煦恩核准樣本/技能特效碎屑風模擬.html）
      S.fx.forEach(f => {
        const p = f.t / f.dur, fl = Math.floor(S.t * 30) % 2, first = !fxSeen.has(f);
        if (first) fxSeen.add(f);
        if (f.k === 'laser' && f.prism) {
          // 稜鏡雷射（進化 B）：從稜鏡斜斜射出的彩虹光
          const px = Math.round(tabPt.x) + 7, py = 32, hh = p < 0.7 ? 1 + fl : 0;
          for (let x = px + 3; x < W; x++) { const y = Math.round(py + (f.y - py) * (x - px) / (W - px)); PX(f.c, x, y - hh, 1, hh * 2 + 1); if (p < 0.7) PX('#ffffff', x, y, 1, 1); }
          if (dt && !calm() && Math.random() < 0.6) { const x = px + Math.random() * (W - px); chips.push({ x, y: py + (f.y - py) * (x - px) / (W - px), vx: (Math.random() - 0.5) * 8, vy: 6, life: 0.35, t: 0, s: 1, c: f.c }); }
        } else if (f.k === 'prism') {
          const px = Math.round(tabPt.x) + 7, py = 32, x0 = Math.round(tabPt.x);
          if (p < 0.8) { PX('#ffffff', x0, py, px - x0 - 2, 1); PX(INK, px - 3, py - 4, 7, 9); [[0, -3, 1], [-1, -2, 3], [-2, -1, 5], [-2, 0, 5], [-2, 1, 5], [-1, 2, 3], [0, 3, 1]].forEach(([dx, dy, w], k) => PX(k < 3 ? '#e8fdff' : fl ? '#c49bff' : '#7fe9ff', px + dx, py + dy, w, 1)); }
          if (first) chipBurst(px, py, '#7fe9ff', 10, 20);
        } else if (f.k === 'rain') {
          // 光雨（進化 B）：光點從天上一道道落下
          for (let j = 0; j < 3; j++) { const q = Math.min(1, Math.max(0, (p - j * 0.15) / 0.55)); if (q <= 0 || q >= 1) continue; const x = f.x - 3 + j * 3 + 6 * (1 - q), y = -4 + (f.y + 4) * q; PX(j % 2 ? f.c : '#ffffff', x, y - 4, 1, 4); PX(f.c, x - 1, y - 1, 3, 3); PX('#ffffff', x, y, 1, 1); }
          if (p > 0.6 && !shotHit.has(f)) { shotHit.add(f); chipBurst(f.x, f.y, f.c, 10, 22); }
        } else if (f.k === 'storm') {
          // 雷神（進化 B）：天色先變暗，烏雲飄過
          const k = p < 0.15 ? p / 0.15 : p > 0.7 ? (1 - p) / 0.3 : 1;
          g2.globalAlpha = 0.5 * k; PX('#0a081e', 0, 0, W, GROUND); g2.globalAlpha = k; for (let i = 0; i < 6; i++) PX('#3c385a', (i * 23 + S.t * 8) % (W + 14) - 14, 1 + (i % 2) * 3, 16, 3); g2.globalAlpha = 1;
        } else if (f.k === 'crack') {
          // 雷神：主雷劈下的地面裂開
          if (p < 0.85 || fl) [1, -1].forEach(d => { let cx = f.x, cy = GROUND; for (let k = 0; k < 7; k++) { PX('#0e0a12', cx, cy, 2, 1); cx += d * 3; cy += k % 2; } });
          if (p < 0.4) PX('#ffe66b', f.x - 1, GROUND, 3, 1);
        } else if (f.k === 'flame') {
          // 連環爆（進化 B）：每炸一下噴一根火柱
          const h = Math.round(Math.min(1, p / 0.2) * 20 * (1 - Math.max(0, p - 0.55) / 0.45));
          for (let y = 0; y < h; y++) PX(y > h - 4 ? '#ffffff' : y % 3 ? '#ff9a4d' : '#ff5a3a', f.x - 2 + Math.round(Math.sin(y + S.t * 30)), GROUND - y, y > h * 0.7 ? 2 : 4, 1);
        } else if (f.k === 'pzap') {
          // 瘟疫（進化 B）：綠紫色毒絲一隻傳一隻
          const q = Math.min(1, p / 0.5), ex = f.x1 + (f.x2 - f.x1) * q, n = Math.max(1, Math.abs(f.x2 - f.x1));
          for (let s = 0; s <= Math.abs(ex - f.x1); s++) { const x = f.x1 + Math.sign(f.x2 - f.x1) * s, y = 34 - Math.sin(s / n * Math.PI) * 6 + Math.sin(x * 1.3 + S.t * 30) * 0.8; PX(s % 3 ? '#9be15d' : '#c49bff', x, y, 1, 1); }
          if (p > 0.5 && !shotHit.has(f)) { shotHit.add(f); chipBurst(f.x2, 34, '#c49bff', 8, 14); }
        } else if (f.k === 'laser') {
          // 一閃一閃的像素光束，沿路掉碎屑
          const ly = Math.round(f.y || 32), x0 = Math.round(tabPt.x), hh = p < 0.7 ? 3 + fl * 2 : 1;
          PX(f.c, x0, ly - Math.floor(hh / 2), W - x0, hh); PX('#ffffff', x0, ly, W - x0, 1); PX('#ffffff', x0 - 1, ly - 2, 3, 5);
          if (dt && !calm() && Math.random() < 0.8) chips.push({ x: x0 + Math.random() * (W - x0), y: ly, vx: (Math.random() - 0.5) * 8, vy: 6, life: 0.35, t: 0, s: 1, c: f.c });
        } else if (f.k === 'thunder') {
          // 粗閃電（白芯＋黃邊）有分岔、畫面閃一下、地上一條亮光、碎屑往上噴
          const gw = f.god === 2 ? 5 : 2;   // 雷神主雷超粗、藍邊
          if (first) { flashFx = Math.max(flashFx, f.god === 2 ? 0.2 : 0.12); chipBurst(f.x, GROUND - 1, '#ffe66b', f.god === 2 ? 28 : 16, f.god === 2 ? 40 : 30); }
          if (p < 0.7) { let x = f.x; for (let y = 0; y < GROUND; y += 3) { const nx = f.x + (Math.random() - 0.5) * 5; if (f.god) PX('#7fc8ff', x - gw - 1, y, gw * 2 + 3, 3); PX('#ffe66b', x - gw, y, gw * 2 + 1, 3); PX('#ffffff', x - (gw >> 1) - 1, y, (gw >> 1) * 2 + 3, 3); if (y > 6 && y % 9 === 0) { PX('#ffe66b', x + 3, y + 1, 3, 1); PX('#ffe66b', x + 5, y + 2, 2, 1); } x = nx; } }
          PX(p < 0.5 ? '#fff6c4' : '#ffe66b', f.x - 5, GROUND - 2, 11, 2);
        } else if (f.k === 'blast') {
          // 方方的像素爆炸圈往外擴
          const k = Math.round(3 + (f.r || 20) * p), c = f.c || '#ff9a4d';
          if (p < 0.2) PX('#fff3c0', f.x - 3, 31, 7, 7);
          if (p < 0.75) { PX('#ffffff', f.x - k, 34 - k, k * 2 + 1, 1); PX('#ffffff', f.x - k, 34 + k, k * 2 + 1, 1); PX(c, f.x - k, 34 - k, 1, k * 2 + 1); PX(c, f.x + k, 34 - k, 1, k * 2 + 1); }
        } else if (f.k === 'meteor') {
          // 9×9 的石頭拖著長長的火尾巴，從右上斜斜砸下
          const y = -10 + (36 + 10) * p * p, x = f.x + 30 * (1 - p);
          for (let i = 1; i < 9; i++) { const tx = x + i * 2.2, ty = y - i * 2.4 * (0.4 + p); PX(i < 3 ? '#fff6c4' : i % 2 ? '#ff7a3d' : '#ffd84d', tx, ty, i < 4 ? 3 : 2, i < 4 ? 3 : 2); }
          PX(INK, x - 4, y - 4, 9, 9); PX('#8a6a5a', x - 3, y - 3, 7, 7); PX('#c0a090', x - 3, y - 3, 3, 2); PX('#5a4038', x + 1, y + 1, 2, 2); PX('#ff7a3d', x - 4, y - 4, 9, 1);
          PX('rgba(0,0,0,.35)', f.x - 2 - 8 * p, GROUND - 1, 4 + 16 * p, 1);
          if (dt && !calm() && Math.random() < 0.9) chips.push({ x: x + 3, y: y - 3, vx: 10, vy: -8, life: 0.3, t: 0, s: 2, c: Math.random() < 0.5 ? '#ff7a3d' : '#ffd84d' });
        } else if (f.k === 'ice') {
          // 地上冒出一排冰晶、白色雪花碎屑
          if (p < 0.3) { g2.globalAlpha = (0.3 - p) * 1.2; PX('#bfe3ff', 0, 0, W, H); g2.globalAlpha = 1; }
          const n = Math.min(12, Math.floor(f.t * 60));
          for (let i = 0; i < n; i++) { const x = 32 + i * 8, h = 4 + (i % 2) * 2; PX('#e0f4ff', x, GROUND - h, 2, h); PX('#9fd8ff', x + 2, GROUND - h + 2, 1, h - 2); PX('#ffffff', x, GROUND - h, 1, 1); }
          if (dt && !calm() && Math.random() < 0.7) chips.push({ x: 32 + Math.random() * 90, y: 6 + Math.random() * 20, vx: (Math.random() - 0.5) * 6, vy: 8, life: 0.6, t: 0, s: 1, c: '#ffffff' });
        } else if (f.k === 'chain') {
          // 鋸齒狀的像素閃電（白＋紫）一隻跳一隻
          const pts = [[Math.round(tabPt.x), Math.round(tabPt.y)]].concat(f.pts);
          if (p < 0.8) for (let i = 0; i < pts.length - 1; i++) {
            const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = 6; let px = ax, py = ay;
            for (let k = 1; k <= n; k++) { const qx = ax + (bx - ax) * k / n, qy = ay + (by - ay) * k / n + (k < n ? (Math.random() - 0.5) * 6 : 0), st = Math.max(1, Math.ceil(Math.max(Math.abs(qx - px), Math.abs(qy - py)))); for (let s = 0; s <= st; s++) PX(s % 3 ? f.c : '#ffffff', px + (qx - px) * s / st, py + (qy - py) * s / st, 1, 1); px = qx; py = qy; }
          }
        } else if (f.k === 'shot') {
          // 小砲台射出的小光點
          const x = f.x1 + (f.x2 - f.x1) * p, y = GROUND - 6 + (f.y - (GROUND - 6)) * p;
          PX('#ffd84d', x - 1, y - 1, 3, 3); PX('#ffffff', x, y, 1, 1); PX('#ffd84d', x - 4, y, 2, 1); PX('#ffffff', x - 6, y, 1, 1);
          if (p > 0.9 && !shotHit.has(f)) { shotHit.add(f); chipBurst(f.x2, f.y, '#ffd84d', 6, 16); }
        } else if (f.k === 'ult') {
          // 整列修復：金光掃過整個舞台，滿地金色碎屑
          if (first) flashFx = Math.max(flashFx, 0.1);
          if (p < 0.75) { const by = GROUND - 6; g2.globalAlpha = 1 - p; PX('#ffd84d', 0, 2, W, GROUND - 2); g2.globalAlpha = 1; PX('#fff6c4', 0, by - 3 + fl, W, 4); PX('#ffffff', 0, by - 2 + fl, W, 2); }
          if (dt && !calm() && p < 0.75) for (let j = 0; j < 3; j++) chips.push({ x: Math.random() * W, y: GROUND - 6, vx: (Math.random() - 0.5) * 10, vy: -10 - Math.random() * 12, life: 0.5, t: 0, s: Math.random() < 0.3 ? 2 : 1, c: j ? '#ffd84d' : '#ffffff' });
        }
      });
      if (flashFx > 0) { flashFx -= dt || 0; if (!calm()) { g2.fillStyle = 'rgba(255,255,255,.5)'; g2.fillRect(-4, -4, W + 8, H + 8); } }
      lines.forEach(l => { l.t += dt || 0; if (l.t < l.dur) { PX('#ffffff', Math.min(l.x1, l.x2), l.y2, Math.abs(l.x2 - l.x1), 1); if (Math.floor(l.t * 20) % 2) { PX(l.c, l.x2 - 6, l.y2, 4, 1); PX(l.c, l.x2 + 3, l.y2, 4, 1); PX(l.c, l.x2, l.y2 - 6, 1, 4); PX(l.c, l.x2, l.y2 + 3, 1, 4); } } });
      for (let i = lines.length - 1; i >= 0; i--) if (lines[i].t >= lines[i].dur) lines.splice(i, 1);
      if (kc) drawKing(dt || 0);
      const fr = E.front();
      if (fr && fr.x < CONTACT_X + 26) { const a = (1 - (fr.x - CONTACT_X) / 26) * (0.35 + 0.25 * Math.sin(S.t * 14)); for (let j = 0; j < 4; j++) { g2.fillStyle = 'rgba(232,67,60,' + Math.max(0, a * (1 - j * 0.28)).toFixed(2) + ')'; g2.fillRect(-4 + j * 3, -4, 3, H + 8); } }
      drawSparks(dt || 0);
      drawChips(dt || 0);
      drawFlashes(dt || 0);
      drawCine(dt || 0);
      drawEvoC(dt || 0);
      drawDmgs(dt || 0);
      g2.textAlign = 'center'; g2.font = 'bold 7px Consolas, "SF Mono", Menlo, monospace';
      S.pops.forEach(q => {
        g2.globalAlpha = 1 - q.t / 0.8; const qy = Math.max(cropTop ? cropTop + 7 : -99, Math.round(q.y - q.t * 10)); g2.fillStyle = '#000';
        [[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6], [0.6, 0.6]].forEach(o => g2.fillText(q.text, q.x + o[0], qy + o[1]));
        g2.fillStyle = q.color; g2.fillText(q.text, q.x, qy); g2.globalAlpha = 1;
      });
    }
    // 把上一局還沒演完的特效清乾淨（12/1 煦恩：下一局開始會看到上一局最後的招式）：
    // 大字橫幅、盤面翻面這類 CSS 動畫的 class 會留著，畫面重新打開時又播一次；傷害數字、火花停在上一局沒畫完的地方
    function clearFx() {
      spells.length=bolts.length=pops.length=tints.length=0;hideFx();stale();lastHit=-1;setNear(false);
      sparks.length = 0; pulls.length = 0; lines.length = 0; flashFx = 0; evoC = null; happyT = 0; happyAt = -9; shots.length = 0; chips.length = 0; hitFl.length = 0; dmgs.length = 0; backs.length = 0; flees.length = 0; flashes.length = 0; cine = null; kc = null;
      const b = $('wv-banner'); b.classList.remove('show'); b.textContent = '';
      clearTimeout(toastT); $('wv-toast').classList.remove('show');
      $('wv-board').classList.remove('flip-in', 'flip-out'); $('wv-board').innerHTML = '';   // 格子重建，發光、踩下去、填錯的 class 一起清掉
      $('wv-board-wrap').classList.remove('hit');
    }
    function banner(text, color) { const b = $('wv-banner'); b.textContent = text; b.style.color = color; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

    // ===== 光彈與碎屑（畫在特效畫布上） =====
    function stagePt(x, y) { const r = cv.getBoundingClientRect(); return { x: r.left + x / W * r.width, y: r.top + y / H * r.height }; }
    function cellPt(i) { fresh(); const r = geo.cells[i]; return { x: geo.x + r.x + r.w / 2, y: geo.y + r.y + r.h / 2 }; }
    function boltFx(from, to, col, size, delay) {
      const dx = to.x - from.x, dy = to.y - from.y;
      pixPop(from.x, from.y, col, delay || 0);
      bolts.push({ x: from.x, y: from.y, dx, dy, a: Math.atan2(dy, dx), c: col, s: size, ms: Wave.CFG.hitDelay * 1000, t: performance.now() + (delay || 0) * 1000 });
    }
    // 格子噴出的小方塊碎屑（跟舞台上的碎屑同一風格）
    function pixPop(x, y, col, delay) {
      for (let i = 0; i < 7; i++) {
        const an = -Math.PI * (0.1 + 0.8 * Math.random()), r = 14 + Math.random() * 16;
        pops.push({ x, y, dx: Math.cos(an) * r, dy: Math.sin(an) * r + 10, s: i % 3 ? 4 : 6, c: i % 3 === 0 ? '#fff' : col, t: performance.now() + delay * 1000 });
      }
    }
    function pingCells(cells, col) {   // 12/4：平板點一下時，被填的格子閃兩下框（綠＝填對，金＝放技能）
      const el = $('wv-board');
      cells.forEach(i => { const c = el.children[i]; if (!c) return; c.style.setProperty('--pc', col); c.classList.remove('ping'); void c.offsetWidth; c.classList.add('ping'); setTimeout(() => c.classList.remove('ping'), 400); });
    }
    function glowCells(cells, col) {
      const el = $('wv-board');
      cells.forEach(i => { const c = el.children[i]; if (!c) return; c.style.setProperty('--gc', col); c.classList.remove('glow'); void c.offsetWidth; c.classList.add('glow'); setTimeout(() => c.classList.remove('glow'), 600); });
    }
    function chipFire(id) {
      const c = document.querySelector(`#wv-skills .wv-chip[data-id="${id}"]`);
      if (c) { c.classList.remove('fire'); void c.offsetWidth; c.classList.add('fire'); }
    }
    let toastT = 0;
    function toast(msg) { const t = $('wv-toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

    // ===== 畫面 =====
    function renderBoard() {
      const el = $('wv-board'), n = S.n;
      if (el.children.length !== n * n) {
        el.innerHTML = ''; el.classList.toggle('n9', n === 9); el.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
        if ($('wv-pad').children.length !== n + 1) renderPad();
        for (let i = 0; i < n * n; i++) { const c = document.createElement('button'); c.className = 'wv-cell'; c.addEventListener('click', () => tapCell(i)); el.appendChild(c); }
      }
      renderTwist();
      const sel = S.sel, sr = Math.floor(sel / n), sc = sel % n;
      const sv = sel >= 0 && S.val[sel] === S.sol[sel] ? S.val[sel] : S.pick;
      [...el.children].forEach((c, i) => {
        if (c.classList.contains('wrong')) return;
        const r = Math.floor(i / n), col = i % n, cls = ['wv-cell'];
        if ((col + 1) % S.bc === 0 && col < n - 1) cls.push('br');
        if ((r + 1) % S.br === 0 && r < n - 1) cls.push('bb');
        if (col === n - 1) cls.push('last-c'); if (r === n - 1) cls.push('last-r');
        if (S.given[i]) cls.push('given');
        if(i===S.loaf) cls.push('loaf');
        const tw = S.tw, fog = !!tw && tw.fog.has(i);
        if (tw) { if (i in tw.ice) cls.push('tw-ice'); if (fog) cls.push('tw-fog'); if (tw.star && tw.star.i === i) cls.push('tw-star'); const lost = !!tw.lost && tw.lost.i === i; if (lost) cls.push('tw-lost'); c.style.setProperty('--tw', lost ? root.Twist.pic(tw.lost.who) : 'none'); }
        if (S.sp && S.sp[i]) cls.push('sp-' + S.sp[i]);   // 9×9 特殊格（12/2）
        const ok = S.val[i] === S.sol[i];
        if (sel >= 0 && i !== sel && (r === sr || col === sc || (Math.floor(r / S.br) === Math.floor(sr / S.br) && Math.floor(col / S.bc) === Math.floor(sc / S.bc)))) cls.push('peer');
        if (sv && ok && !fog && S.val[i] === sv) cls.push('same');
        if (i === sel) cls.push('selected');
        if (c.classList.contains('glow')) cls.push('glow');
        if (c.classList.contains('ping')) cls.push('ping');
        if (c.classList.contains('stomp')) cls.push('stomp');
        const cn = cls.join(' '), put = v => { if (c.textContent !== v || c.firstElementChild) c.textContent = v; };   // 沒變的格子不動，瀏覽器就不用重畫
        if (c.className !== cn) c.className = cn;
        if (fog) put('');
        else if (ok) put(String(S.val[i]));
        else if (S.notes[i].size) { const h = '<div class="wv-notes">' + Array.from({ length: S.n }, (_, j) => j + 1).map(k => '<i>' + (S.notes[i].has(k) ? k : '') + '</i>').join('') + '</div>'; if (c.innerHTML !== h) c.innerHTML = h; }
        else put('');
      });
    }
    const TWQ = /[?&]debug\b/.test(root.location.search) ? new URLSearchParams(root.location.search) : null;   // 模擬用：&twist=ice|weather|lost&weather=fog|star|wind
    function renderTwist() { const el = $('wv-twist'); el.classList.toggle('hidden', !S || !S.tw); if (!S || !S.tw) return; const L = root.Twist.label(S.tw), h = `<b style="color:${L.color}">${L.name}</b><span>${L.rule}</span>`; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
    const canInput = () => E && !(cine && cine.k === 'rune') && !ended && !S.over && !S.paused && !S.choosing && !busy();
    function tapCell(i) {
      if (!canInput()) return;
      S.keySel = false;
      if (S.pick && !S.given[i] && S.val[i] !== S.sol[i]) { S.sel = i; E.fill(i, S.pick); renderBoard(); return; }
      S.sel = i; renderBoard();
    }
    function tapNum(v) {
      if (!canInput()) return;
      const i = S.sel;
      if (i >= 0 && !S.given[i] && S.val[i] !== S.sol[i] && !S.pick) { E.fill(i, v); return; }
      S.pick = S.pick === v ? 0 : v; renderPad(); renderBoard();
    }
    function renderPad() {
      const el = $('wv-pad'), n = S ? S.n : 6; el.innerHTML = ''; el.classList.toggle('n9', n === 9);
      for (let v = 1; v <= n; v++) { const b = document.createElement('button'); b.className = 'wv-btn' + (S && S.pick === v ? ' picked' : ''); b.textContent = v; b.addEventListener('click', () => tapNum(v)); el.appendChild(b); }
      const nb = document.createElement('button'); nb.className = 'wv-btn note' + (S && S.noteMode ? ' on' : ''); nb.textContent = T('wave.pad.note');
      nb.addEventListener('click', () => { if (!S) return; S.noteMode = !S.noteMode; renderPad(); }); el.appendChild(nb);
    }
    function renderTop() {
      $('wv-hearts').innerHTML = '♥ <span class="wv-hpbar"><i style="width:' + Math.max(0, S.hp / S.maxHp * 100) + '%"></i></span> <small>' + Math.max(0, Math.ceil(S.hp)) + '</small>';
      $('wv-kills').textContent = T('wave.hud.kills', { n: S.kills });
      $('wv-lv').textContent = 'Lv ' + S.lv;
      $('wv-xpbar').style.width = Math.min(100, S.xp / E.xpNeed(S.lv) * 100) + '%';
    }
    let timeKey = '', bossKey = '';   // 每格都會叫到，內容沒變就不碰畫面
    function renderTime(force) {
      const t = kc ? Math.max(0,kc.show) : S.t;   // 劇情殺演出中計時停在第 30 波
      const key = Math.floor(t) + '|' + S.boards + '|' + Wave.waveOf(t) + '|' + !!S.tut + '|' + !!runOpts.door; if (!force && key === timeKey) return; timeKey = key;
      $('wv-timer').innerHTML = T('wave.hud.timer', { time: Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') }) + '<small>' + T('wave.hud.board', { n: S.boards + 1 }) + '</small>';
      $('wv-wavetip').textContent = runOpts.door ? T('echo.gate') : S.tut ? T('wave.hud.tutWave', { n: Wave.waveOf(t) }) : T('wave.hud.wave', { n: Wave.waveOf(t) });
    }
    function renderBoss(force) {
      const b = S && S.mons.find(m => m.boss && m.hp > 0), king = !!(kc && kc.t >= KC.land && kc.t < KC.run);
      const key = king ? 'king' : b ? b.name + '|' + b.hp + '|' + b.maxHp : ''; if (!force && key === bossKey) return; bossKey = key;
      const el = $('wv-bossbar');
      if (king) { el.classList.add('show'); $('wv-bossname').textContent = T('wave.boss.unknown'); $('wv-bossfill').style.width = '100%'; return; }
      if (!b) { el.classList.remove('show'); return; }
      el.classList.add('show'); $('wv-bossname').textContent = b.name; $('wv-bossfill').style.width = (Math.max(0, b.hp) / b.maxHp * 100) + '%';
    }
    function chipsHtml() {
      return Object.keys(S.skills).map(k => `<span class="wv-chip${S.evo[k] ? ' evo' : ''}" data-id="${k}" style="--c:${S.rn && S.rn.set[k] ? root.Rune.COLOR[S.rn.set[k]] : SKILLS[k].color}"><i></i>${E.sname(k)}<em>${S.evo[k] ? T('wave.chip.evo') : Wave.TRIG_SHORT[SKILLS[k].trig] + ' ' + S.skills[k]}</em></span>`).join('') +   // 12/4 煦恩：小牌子只寫宮／列／行
        Object.keys(S.passives).map(k => `<span class="wv-chip passive" data-pid="${k}" style="--c:${PASSIVES[k].color}"><i></i>${PASSIVES[k].name}<em>${S.passives[k]}</em></span>`).join('') +
        Object.keys(S.rare).map(k => `<span class="wv-chip passive evo${k === 'revive' && S.reviveUsed ? ' used' : ''}" data-rid="${k}" style="--c:${RARE[k].color}"><i></i>${RARE[k].name}<em>${T('wave.chip.rare')}</em></span>`).join('');
    }
    function renderSkills() {
      ['wv-skills', 'wv-pause-skills'].forEach(id => {
        const box = $(id); box.innerHTML = chipsHtml(); stale();
        box.querySelectorAll('.wv-chip').forEach(c => c.addEventListener('click', () => {
          const sid = c.dataset.id, pid = c.dataset.pid, rid = c.dataset.rid;
          toast(sid ? T('wave.info.skill', { name: E.sname(sid), trig: TRIG[SKILLS[sid].trig], lv: S.evo[sid] ? T('wave.chip.evo') : 'Lv' + S.skills[sid], desc: E.sdesc(sid, S.skills[sid]) + (S.rn && S.rn.set[sid] ? T('rune.odds.short', { p: Math.round(E.runeOdds(sid) * 100) }) : '') }) : rid ? T('wave.info.rare', { name: RARE[rid].name, desc: RARE[rid].desc }) : T('wave.info.passive', { name: PASSIVES[pid].name, lv: S.passives[pid], desc: PASSIVES[pid].desc(S.passives[pid]) }));
        }));
      });
      skillsMore();
    }
    // 技能小牌子放不下時，右邊出現「＋N ▶」提示可以往右滑，滑到底就消失（12/3 煦恩）
    function skillsMore() {
      const box = $('wv-skills'), more = $('wv-skills-more'); if (!box || !more) return;
      const right = box.scrollLeft + box.clientWidth, hidden = [...box.children].filter(c => c.offsetLeft + c.offsetWidth / 2 > right).length;
      more.textContent = hidden ? '＋' + hidden + ' ▶' : '';
      more.classList.toggle('show', hidden > 0);
    }
    function renderUlt() {
      const b = $('wv-ult'), need = E.ultNeed(), c = Math.min(S.charge, need);
      b.classList.toggle('ready', c >= need);
      b.querySelector('.ult-fill').style.width = (c / need * 100) + '%';
      b.querySelector('.ult-label').textContent = c >= need ? T('wave.ult.ready') : T('wave.ult.charging', { c, need });
    }
    const RENDER = { board: renderBoard, top: renderTop, skills: renderSkills, ult: renderUlt };

    let cropTop = 0;   // 舞台上緣被裁掉幾格（邏輯座標），浮字和 LV UP 不能畫進去
    // 盤面依剩下的高度縮放（手機 375×667 也要整個畫面放得下）
    function fitBoard() {
      if (!active()) return;
      const wrap = $('wv-board-wrap'), scr = $('screen-wave');
      wrap.style.width = '100%'; cv.style.marginTop = '';
      const full = wrap.offsetWidth, others = scr.offsetHeight - wrap.offsetHeight;
      const pad = parseFloat(getComputedStyle(scr.parentElement).paddingTop || 0) + parseFloat(getComputedStyle(scr.parentElement).paddingBottom || 0);
      let avail = window.innerHeight - others - pad - 4;
      // 12/23 煦恩：盤面被壓太小。高度不夠時先把舞台上緣的磚牆裁掉一點，讓給盤面
      const crop = Math.max(0, Math.min(Math.round(cv.offsetHeight * 0.15), full - avail)); if (crop) { cv.style.marginTop = -crop + 'px'; avail += crop; }
      cropTop = cv.offsetHeight ? Math.ceil(crop / cv.offsetHeight * H) : 0;
      wrap.style.width = Math.max(200, Math.min(full, avail)) + 'px';
      stale();
    }
    window.addEventListener('resize', fitBoard);

    // ===== 升級／寶箱 =====
    function showLevelUp(offer, title) {
      $('wv-lvup-title').textContent = title;
      const box = $('wv-choices'); box.innerHTML = '';
      offer.forEach(o => {
        const b = document.createElement('button'); b.className = 'wv-choice';
        if (o.kind === 'heal') { b.style.setProperty('--c', '#ff8fa0'); b.innerHTML = `<span class="nm">${T('wave.card.heal')}</span><div class="ds">${T('wave.card.healDesc')}</div>`; }
        else if (o.kind === 'rare') { const d = RARE[o.id]; b.style.setProperty('--c', d.color); b.innerHTML = `<span class="tag">${T('wave.card.rareTag')}</span><span class="nm">${d.name}</span><span class="new">${T('wave.card.rareNew')}</span><div class="ds">${d.desc}</div>`; }
        else {
          const def = o.kind === 'skill' ? SKILLS[o.id] : PASSIVES[o.id], nl = o.lv + 1;
          b.style.setProperty('--c', def.color);
          const tag = o.kind === 'skill' ? (o.unlock ? T('wave.card.unlockTag', { trig: TRIG[def.trig] }) : TRIG[def.trig]) : T('trig.passive');
          // 12/18 試玩前檢視：第一行先寫「怎麼發動」，代價另起一行標紅
          const how = o.kind === 'skill' ? T('card.how.' + def.trig) : T(o.id === 'combo' || o.id === 'prime' ? 'card.how.' + o.id : 'card.how.always');
          const warn = o.id === 'combo' ? T('card.warn.combo') : '';
          let ds = def.desc(o.unlock ? 1 : nl);
          if (warn) ds = ds.replace(T('card.warn.comboTail'), '');
          b.innerHTML = `<span class="tag">${tag}</span><span class="nm">${def.name}${o.kind === 'skill' && S.rn && S.rn.set[o.id] ? ' ' + T('rune.card.now', { name: E.sname(o.id) }) : ''}</span>` +
            (o.lv ? `<span class="lvt">Lv ${o.lv} → ${nl}</span>` : `<span class="new">${T('wave.card.new')}</span>`) +
            `<div class="how">${how}</div><div class="ds">${ds}</div>` + (warn ? `<div class="warn">${warn}</div>` : '');
        }
        b.addEventListener('click', () => { if (busy()) return; E.take(o); });
        box.appendChild(b);
      });
      const rr = $('wv-reroll');
      rr.classList.toggle('hidden', !(S.rerollMax > 0) || S.lvCount === 0 || S.offerFree);
      rr.textContent = T('wave.reroll', { n: S.rerolls });
      rr.disabled = !E.canReroll();
      $('wv-levelup').classList.add('show');
      if (S.tut && S.lvCount === 0 && !S.tutSeen.level && ctx.spiritOn()) { S.tutSeen.level = true; Spirit.talk([{ text: Spirit.LINES.waveTut.level, hl: '#wv-choices' }], null, { delay: 450 }); }
    }
    function showChest(offer) {
      const box = $('wv-chest-choices'); box.innerHTML = '';
      const card = (tag, nm, ds, o) => { const b = document.createElement('button'); b.className = 'wv-choice'; b.style.setProperty('--c', '#ffd84d'); b.innerHTML = `<span class="tag">${tag}</span><span class="nm">${nm}</span><div class="ds">${ds}</div>`; b.addEventListener('click', () => { if (busy() || nowS() - lastPick < 0.35) return; E.chestTake(o); }); box.appendChild(b); };
      const [two, evo, rare] = offer;
      card(T('wave.chest.up'), T('wave.chest.up3'), T('wave.chest.up3Desc'), two);
      if (evo.k) card(T('wave.chip.evo'), `${SKILLS[evo.k].name} → ${EVO[evo.k].name}`, EVO[evo.k].desc, evo); else card(T('wave.chest.up'), T('wave.chest.up1'), T('wave.chest.up1Desc'), evo);
      if (rare.k) card(T('wave.card.rareTag'), T('wave.chest.rare', { name: RARE[rare.k].name }), T('wave.chest.rareDesc', { name: RARE[rare.k].name, desc: RARE[rare.k].desc }), rare); else card(T('wave.card.heal'), T('wave.chest.full'), T('wave.chest.fullDesc'), rare);
      $('wv-chest').classList.add('show');
      if (S.tut && !S.tutSeen.chest && ctx.spiritOn()) { S.tutSeen.chest = true; Spirit.talk([{ text: Spirit.LINES.waveTut.chest, hl: '#wv-chest-choices' }], null, { delay: 450 }); }
    }
    // 符文三選一：卡片只留招名、連鎖、換掉哪一招；說明按住才出現在下面那一格（12/23 煦恩：小字太雜）
    function showRune(offer) {
      const box = $('wv-rune-choices'), tip = $('wv-rune-tip'), R = root.Rune; box.innerHTML = '';
      const tells = [], hint = () => { tip.className = 'runetip'; tip.textContent = T('rune.pick.sub'); }; hint();
      offer.forEach(o => {
        const f = R.FORM[o.id][o.r], b = document.createElement('button'); b.className = 'wv-choice'; b.style.setProperty('--c', R.COLOR[o.r]);
        const extra = o.chains.map(k => `<span class="chain">${T('rune.card.chain', { name: R.CHAIN[k][0] })}</span>`).join('') +
          (o.old ? `<span class="warn">${T('rune.card.swap', { name: R.FORM[o.id][o.old][0] })}</span>` : !S.skills[o.id] ? `<span class="how">${T('rune.card.learn', { name: SKILLS[o.id].name })}</span>` : '');
        b.innerHTML = `<img class="runeic" src="${R.icon(o.r)}" alt="" draggable="false"><span class="tag">${SKILLS[o.id].name} ＋ ${R.NAME[o.r]}</span><div class="nm">${f[0]}</div>` + (extra ? `<div class="ex">${extra}</div>` : '');
        const tell = quiet => {
          tip.className = 'runetip on'; tip.style.setProperty('--c', R.COLOR[o.r]);
          tip.innerHTML = `<b>${f[0]}</b><span>${f[1]}</span>` + o.chains.map(k => `<span>${T('rune.card.chainInfo', { name: R.CHAIN[k][0], desc: R.CHAIN[k][1] })}</span>`).join('') + `<small>${T('rune.card.odds', { how: TRIG[SKILLS[o.id].trig], p: Math.round(E.runeOdds(o.id) * 100) })}</small>`;
          if (quiet) return;
          box.querySelectorAll('.held').forEach(x => x.classList.remove('held')); b.classList.add('held');
        };
        let tm = 0, held = false, x0 = 0, y0 = 0; const stop = () => { clearTimeout(tm); tm = 0; };
        b.addEventListener('pointerdown', e => { held = false; x0 = e.clientX; y0 = e.clientY; stop(); tm = setTimeout(() => { held = true; tell(); }, 350); });
        b.addEventListener('pointermove', e => { if (tm && Math.hypot(e.clientX - x0, e.clientY - y0) > 12) stop(); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => b.addEventListener(k, stop));
        tells.push(() => tell(true));
        b.addEventListener('contextmenu', e => e.preventDefault());
        b.addEventListener('mouseenter', () => { if (root.matchMedia('(hover:hover)').matches) tell(); });
        b.addEventListener('focus', () => { if (b.matches(':focus-visible')) tell(); });
        b.addEventListener('click', e => { const h = held; held = false; if (h && e.detail) return; if (busy()) return; E.runeTake(o); });   // 按住看說明，放開不算選
        box.appendChild(b);
      });
      $('wv-rune').classList.add('show');
      // 說明格先量好最長的那一則，按住不同卡片時整張才不會跳動
      tip.style.minHeight = ''; const mh = Math.max(...tells.map(f => { f(); return tip.offsetHeight; })); tip.style.minHeight = mh + 1 + 'px'; hint();
    }
    function hideLayers() { ['wv-levelup', 'wv-chest', 'wv-rune', 'wv-paused', 'wv-result'].forEach(id => $(id).classList.remove('show')); }

    const charName = id => id === 'xiu' ? I18N.heroName(ctx.game() && ctx.game().name) : Wave.CHARS[id].name;

    // ===== 暫停、結算 =====
    function setPaused(p) {
      if (!E || ended || S.over || (p && S.choosing)) return;
      S.paused = p;
      $('wv-quit').style.display = $('wv-quit-note').style.display = S.tut ? 'none' : '';   // 教學中不能退出（12/2 煦恩）
      if (p) { bgm(null); syncSoundBtns(); renderSkills(); $('wv-paused').classList.add('show'); }
      else { bgm(fightTrack); $('wv-paused').classList.remove('show'); }
    }
    function syncSoundBtns() { if (!Sound) return; $('wv-sfx').textContent = T('settings.sound', { state: Sound.isOn() ? T('common.on') : T('common.off') }); $('wv-bgm').textContent = T('settings.music', { state: Sound.isMusicOn() ? T('common.on') : T('common.off') }); }
    const fmtT = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    function onEnd(res) {
      if (ended) return; ended = true;
      bgm(null);
      const g = ctx.game();
      if (S.tut) return;
      if (runOpts && runOpts.kingDemo) { setTimeout(() => exit('home'), 1200); return; }   // 重看劇情殺：不結算、不改存檔
      if (res.kingCine) g.wave.kingCine = true;   // 劇情殺看過了：之後到第 30 波就能跟亂碼之王打
      const door=!!runOpts.door, win=door && !!res.bigKills;
      root.Stats.runEnd({ diff: res.diff, wave: res.wave, t: res.t, wrong: res.count.wrong, quit: !!res.quit, door });   // 匿名統計（js/stats.js）
      let diary=false;
      if(folId && S.written){
        const notes=g.wave.notes||(g.wave.notes={}), before=notes[folId]||0;
        notes[folId]=Math.min(6,before+S.written);
        diary=before<6 && notes[folId]===6;
      }
      if(door && !res.kingCine && !win && !res.quit) g.wave.knocks=Math.min(4,(g.wave.knocks||0)+1);
      const sum = door ? {diff:res.diff,isNew:false,shards:res.kingCine?0:Wave.shardsOf(res,res.diff)+(win?50:0),best:{wave:0,t:0}} : Wave.settle(g,res);
      if(door){g.maze.shards+=sum.shards;g.wave.live=null;}
      const again=$('wv-res-again');
      if(!again.dataset.normal) again.dataset.normal=again.textContent;
      again.textContent=door?T('echo.again'):again.dataset.normal;
      again.style.display=win || g.story.kingWait?'none':'';
      ctx.save();
      const c = res.count;
      const top = Object.entries(res.dmg).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, d]) => (SKILLS[k] ? E.sname(k) : k === 'steam' ? T('rune.chain.steam.name') : T('wave.result.ultSrc')) + ' ' + d).join(T('common.sep'));
      $('wv-res-title').textContent = res.kingCine ? T('wave.result.kingHit') : sum.isNew ? T('wave.result.newBest') : res.quit ? T('wave.result.quit') : T('wave.result.rest');
      const note = [res.kingCine && sum.isNew ? T('wave.result.noteBest') : '', sum.newHard ? T('wave.result.noteHard') : '', root.Town && root.Town.residentTotal(g) > resBefore ? T('wave.result.noteHome') : ''].filter(Boolean).join('　');
      if(door && !res.quit) $('wv-res-title').textContent=T(win?'echo.won':'echo.miss');
      const msg=[door ? (win?T('echo.bonus'):res.kingCine?T('echo.noise'):res.quit?'':T('echo.p'+g.wave.knocks)+' '+T('echo.left',{n:100-20*g.wave.knocks})):note,diary?T('echo.new'):''].filter(Boolean).join('　');
      $('wv-res-note').textContent=msg; $('wv-res-note').classList.toggle('hidden', !msg);
      paintGoal(g, res.kingCine);
      $('wv-res-stats').style.display=res.kingCine?'none':'';
      $('wv-res-stats').innerHTML = [
        [T('wave.stat.char'), charName(res.char || 'xiu')], [T('wave.stat.shards'), '+' + sum.shards, 'shard'], [T('wave.stat.time'), fmtT(res.t)], [T('wave.stat.wave'), T('wave.hud.wave', { n: res.wave })], [T('wave.stat.kills'), res.kills], [T('wave.stat.bosses'), res.bossKills + T('common.slash') + res.bigKills], [T('wave.stat.level'), 'Lv ' + res.lv],
        [T('wave.stat.boards'), T('wave.stat.boardsN', { n: res.boards })], [T('wave.stat.lines'), c.row + T('common.slash') + c.col + T('common.slash') + c.box], [T('wave.stat.ult'), T('wave.stat.ultN', { n: c.ult })], [T('wave.stat.wrong'), c.wrong], [T('wave.stat.top'), top || '—'],
        [T('wave.stat.best', { diff: Wave.DIFF[sum.diff].name }), T('wave.stat.bestV', { time: fmtT(sum.best.t), wave: sum.best.wave })],
      ].filter((_,i)=>!door || ![3,12].includes(i)).map(([a, b, cls]) => `<span>${a}</span><span${cls ? ` class="${cls}"` : ''}>${esc(b)}</span>`).join('');
      setTimeout(() => { if (ended && E && E.S === S) { $('wv-result').classList.add('show'); } }, res.quit ? 100 : 700);
    }
    // 12/18 下一個目標：結算時只秀一件「差一點」的事，進度條＋還差幾個碎片
    function paintGoal(g, hide) {
      const el = $('wv-res-goal'), goal = !hide && root.Town && root.Town.nextGoal ? root.Town.nextGoal(g, Wave.CHAR_IDS.map(id => ({ open: Wave.charOpen(g, id), name: Wave.CHARS[id].name, cost: Wave.CHARS[id].cost || 0 }))) : null;
      el.classList.toggle('hidden', !goal);
      if (!goal) { el.innerHTML = ''; return; }
      const what = T('goal.' + goal.kind, { name: goal.name });
      if (goal.kind === 'king') { el.innerHTML = `<b>${esc(T('goal.title'))}</b><span class="g-what">${esc(what)}</span><span class="g-left">${esc(T('goal.kingHint'))}</span>`; return; }
      const pct = Math.min(100, Math.round(goal.have / goal.cost * 100));
      el.innerHTML = `<b>${esc(T('goal.title'))}</b><span class="g-what">${esc(what)}</span>`
        + `<span class="g-bar${goal.short ? '' : ' full'}"><i style="width:${pct}%"></i><em>${Math.min(goal.have, goal.cost)}${T('common.slash')}${goal.cost}</em></span>`
        + `<span class="g-left">${esc(goal.short ? T('goal.short', { n: goal.short }) : T('goal.ready'))}</span>`;
    }
    function onTutDone() {
      ended = true;
      const g = ctx.game();
      g.tut = 2; g.maze.unlocked = true; ctx.save();
      root.Stats.mark('tut');
      banner(Spirit.LINES.tutEnd, '#ffd84d');
      bgm(null);
      setTimeout(() => exit(runOpts && runOpts.replay ? 'home' : 'tutDone'), 1400);
    }
    function exit(where) {
      hideLayers();
      document.body.classList.remove('wv-on');
      clearFx();
      E = null; S = null; ended = true;
      ctx.onExit(where);
    }

    // ===== 開一局 =====
    let lastSnapWave = 0, hooksNow = null;
    function snap() { if (!S || S.tut || S.over || runOpts.door) return; const g = ctx.game(); g.wave.live = Wave.snapshot(S); ctx.save(); }
    // ===== 第 30 波：亂碼之王劇情殺（12/2 煦恩核准；樣本/第三批菁英怪與劇情殺模擬.html） =====
    // 規則那邊已清場、停住；這裡用自己的時鐘 kc.t 演：對話框開著時停住，S.t 跟著走（動畫用），演完還原再結束這局
    const KC = { quiet: 1.0, drop: 1.5, land: 2.05, talk1: 2.7, fight: 2.8, stomp1: 4.6, stomp2: 5.5, jump: 6.2, slam: 6.8, talk2: 7.9, turn: 8.0, run: 8.3, talk3: 9.6, end: 10.4 };
    let kc = null;
    function kingCineStart(fleeing) {
      kc = { t: 0, t0: S.t, show: Math.min(S.t, Wave.CFG.bossEvery * S.bossN) - 0.01, ev: {}, down: false, flip: false, waves: [], fleeing: fleeing.map(m => ({ kind: m.kind, x: m.x, fly: m.fly, sc: m.scale || 1 })) };
      fightTrack = null; bgm(null); snd('glitch'); setTimeout(() => snd('glitch'), 160); setTimeout(() => snd('glitch'), 360);
      $('wv-pause').style.visibility = 'hidden';
      renderSkills(); renderBoss();
    }
    function kingTalk(ids) { if (!kc.silent) Spirit.talk(ids.map(i => Spirit.LINES.kingCine[i]).map(x => x.who === 'hero' ? Object.assign({}, x, { who: S.char }) : x), null, { delay: 150 }); }
    function kingStep(dt) {
      const c = kc; c.t += dt; S.t += dt; const t = c.t;
      const at = (k, f, off) => { const key = k + (off || ''); if (t >= KC[k] + (off || 0) && !c.ev[key]) { c.ev[key] = 1; f(); } };
      S.heroAtk = Math.max(0, S.heroAtk - dt); S.heroRaise = Math.max(0, (S.heroRaise || 0) - dt); S.hurtT = Math.max(0, S.hurtT - dt); S.shake = Math.max(0, S.shake - dt);
      at('land', () => { S.shake = 0.45; chipBurst(96, GROUND - 1, '#d070d0', 30, 40); chipBurst(96, GROUND - 1, '#8a7a6a', 12, 26); snd('hitBomb'); banner(T('wave.banner.kingAppear'), '#ff5a5a'); fightTrack = 'waveKing'; bgm('waveKing'); });
      at('talk1', () => kingTalk([0, 1]));
      for (let k = 0; k < 6; k++) {   // 光彈打上去都彈開，只跳灰色的 0
        const ty = GROUND - 14 - (k % 3) * 5;
        at('fight', () => { S.heroAtk = 0.25; if (k % 3 === 2) S.heroRaise = 0.4; shotFx(tabPt.x, tabPt.y, 92, ty, '#57e389', 12, 0); snd('whoosh'); }, 0.1 + k * 0.28);
        at('fight', () => { chipBurst(92, ty, '#9a9a9a', 6, 22); dmgs.push({ text: '0', x: 86 + (k % 2) * 8, y: ty - 4, t: 0 }); snd('hitLight'); }, 0.1 + k * 0.28 + Wave.CFG.hitDelay);
      }
      ['stomp1', 'stomp2'].forEach(k => {   // 跺兩下：震波打到主角
        at(k, () => { S.shake = 0.25; c.waves.push({ x: 82, t: 0 }); chipBurst(90, GROUND - 1, '#8a7a6a', 10, 22); snd('hitBomb'); });
        at(k, () => { S.hp = Math.max(1, S.hp - S.maxHp * 0.3); S.hurtT = 0.25; snd('attack'); chipBurst(HERO_X, GROUND - 10, '#ff5a5a', 8, 20); renderTop(); }, 0.3);
      });
      at('slam', () => { S.hp = 0; renderTop(); S.shake = 0.6; flashFx = 0.1; c.down = true; c.waves.push({ x: 60, t: 0, big: true }); chipBurst(60, GROUND - 1, '#d070d0', 40, 46); chipBurst(HERO_X, GROUND - 10, '#ffffff', 16, 30); snd('hitBomb'); snd('attack'); });
      at('talk2', () => kingTalk([2]));
      at('turn', () => { c.flip = true; fightTrack = 'waveKingBox'; bgm('waveKingBox'); snd('flee'); });
      at('talk3', () => kingTalk([3, 4, 5]));
      at('end', () => { c.ended = true; S.t = c.t0; E.kingCineEnd(); });
      c.waves.forEach(w => { w.t += dt; });
    }
    function drawKing(dt) {
      const c = kc, t = c.t, still = calm();
      // 小怪全部往右逃（頭上冒驚嘆號）
      c.fleeing.forEach((f, i) => {
        const x = f.x + Math.max(0, t - 0.25) * 70; if (x > W + 16) return;
        const art = Wave.KINDS[f.kind].art, map = MAPS[art], lk = LOOK[f.kind] || LOOK.slime, bw = map[0].length * f.sc, bh = map.length * f.sc;
        const y = (f.fly ? GROUND - 9 : GROUND) - (Math.floor(t * 8 + i) % 2);
        g2.drawImage(body(f.kind, map, lk.pal, '', false, false), Math.round(x - bw / 2), Math.round(y - bh), bw, bh);
        if (t > 0.25 && t < 0.7) { PX('#fff', x - 1, y - bh - 7, 2, 4); PX('#fff', x - 1, y - bh - 2, 2, 1); }
      });
      // 亂碼之王
      if (t >= KC.drop) {
        let x = 96, y = GROUND;
        if (t < KC.land) { const p = (t - KC.drop) / (KC.land - KC.drop); x = 112 - 16 * p; y = -10 + (GROUND + 10) * p * p; }
        else if (t >= KC.jump && t < KC.slam) { const p = (t - KC.jump) / (KC.slam - KC.jump); x = 96 - 36 * p; y = GROUND - Math.sin(p * Math.PI) * 18; }
        else if (t >= KC.slam) x = 60;
        if ((t > KC.stomp1 - 0.2 && t < KC.stomp1) || (t > KC.stomp2 - 0.2 && t < KC.stomp2)) y = GROUND - 4;
        if (t >= KC.run) x = 60 + (t - KC.run) * 55;
        if (x < W + 20) {
          if (t >= KC.land) { g2.fillStyle = 'rgba(0,0,0,.45)'; g2.fillRect(Math.round(x - 14), GROUND - 1, 28, 2); }
          g2.drawImage(body('big', MAPS.boss, LOOK.big.pal, '', !c.flip, false), Math.round(x - 15), Math.round(y - 30), 30, 30);
          if (t > KC.fight && t < KC.jump && !still && Math.floor(t * 12) % 2) { g2.fillStyle = 'rgba(208,112,208,.35)'; g2.fillRect(Math.round(x - 17), Math.round(y - 32), 34, 32); }   // 亂碼護盾一閃一閃
          if (t >= KC.land && dt && !still && Math.random() < (t >= KC.run ? 0.8 : 0.2) && chips.length < CHIP_MAX) chips.push({ x: x + (Math.random() - 0.5) * 26, y: y - 6 - Math.random() * 20, vx: c.flip ? -18 : 0, vy: -10, life: 0.5, t: 0, s: Math.random() < 0.3 ? 2 : 1, c: Math.random() < 0.5 ? '#d070d0' : '#ff3030' });
        }
      }
      // 震波
      c.waves.forEach(w => { if (w.t > 0.5) return; [w.x - w.t * 130, w.big ? w.x + w.t * 120 : -99].forEach(xx => { PX('#d070d0', xx - 3, GROUND - 3, 6, 2); PX('#fff', xx - 2, GROUND - 4, 4, 1); }); });
      // 跳針：畫面錯位＋亂碼雜點；之後安靜一下（變暗）
      if (t < KC.quiet && !still) {
        g2.save(); g2.setTransform(1, 0, 0, 1, 0, 0);
        for (let k = 0; k < 5; k++) { const y = Math.floor(Math.random() * cv.height), h = 6 + Math.floor(Math.random() * cv.height / 10), off = Math.round((Math.random() - 0.5) * cv.width / 10); g2.drawImage(cv, 0, y, cv.width, h, off, y, cv.width, h); }
        g2.restore();
        for (let k = 0; k < 10; k++) PX(['#ff3030', '#d070d0', '#57e389'][k % 3], Math.random() * W, Math.random() * GROUND, 1 + (k % 2), 1 + (k % 3 === 0));
      }
      if (t >= KC.quiet && t < KC.land) { g2.fillStyle = 'rgba(0,0,0,.35)'; g2.fillRect(-4, -4, W + 8, H + 8); }
    }
    function hooks() {
      return {
        snd, hype, banner, toast, kingCine: kingCineStart,
        changed: part => { if (S && RENDER[part]) RENDER[part](); },   // 開局建盤面時 S 還沒接上，start() 最後會整個畫一次
        evoCine: (id, name) => { evoC = { t: 0, name }; $('wv-banner').classList.remove('show');   /* 名字特寫代替這次的小橫幅 */ if (root.Sound) root.Sound.play('levelup'); },
        spark: () => {},   // 12/2：打中改用 impact 的碎屑，不再疊 pixelfx 的打擊火花
        dmg: (d, x, y, crit) => { lastHit=S.t;
          dmgs.push(crit ? { text: '-' + d + '!', x, y: y + 6, t: 0, crit: true } : { text: '-' + d, x, y: y + 11, t: 0 });
          if (crit && !calm()) { flashes.push({ x, y: y + 6, t: 0 }); while (flashes.length > FLASH_MAX) flashes.shift(); }
          while (dmgs.length > DMG_MAX) dmgs.shift();
        },
        launch: (list,x,y,c,size, src) => {
          tone=c;
          if(calm()){pingCells(list,c);return}
          if(list.length===1){
            if(c===SKILLS.turret.color||S.evo.bolt)addSpell(c===SKILLS.turret.color?'turret':'bolt',list,c);
            glowCells(list,c);
            boltFx(cellPt(list[0]),stagePt(x,y),c,size,0);
            return;
          }
          const key=Object.keys(SKILLS).find(id=>SKILLS[id].color===c)||(SKILLS[src]?src:'');
          if(!key)return;
          flash(list,c);
          const spell=addSpell(key,list,c);
          const dest=stagePt(x,y);
          spell.targets.push([dest.x-geo.x,dest.y-geo.y]);
        },
        boltStage: (x1, y1, x2, y2, color, size, delay) => shotFx(x1, y1, x2, y2, color, size, delay),
        burst: (x, y, c, ring, n, reach) => chipBurst(x, y, c, Math.round(n * 0.4) + 10, Math.min(44, reach * 0.45)),   // 12/2 碎屑風
        beam: (x1, y1, x2, y2, c, w) => { if (w <= 6) lines.push({ x1, x2, y2: Math.round(y2), c, t: 0, dur: 0.14 }); },   // 雷射的光束已畫在舞台上；細的（狙擊）畫一條白線＋準星
        impact: (x, y, col, k) => chipBurst(x, y, col, Math.round(14 * k), 26 * Math.min(1.4, Math.max(0.7, k))),   // 12/2 碎屑風
        glow: glowCells, ping: pingCells, chip: chipFire,
        wrong: (i, v, clash) => { const el = $('wv-board').children[i]; el.textContent = v; el.classList.add('wrong'); setTimeout(() => { el.classList.remove('wrong'); if (S) renderBoard(); }, 450);
          if (clash) { const ce = $('wv-board').children[clash.cell]; if (ce) { ce.classList.add('clash'); setTimeout(() => ce.classList.remove('clash'), 1400); } toast(Spirit.LINES.lessonWrong(clash.type, v)); }   // 12/18 簡單難度：指出撞到哪一格
        },
        hurt: () => { if (calm()) return; const bw = $('wv-board-wrap'); bw.classList.remove('hit'); void bw.offsetWidth; bw.classList.add('hit'); try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) { /* 不支援就略過 */ } },
        stomp: i => { const c = $('wv-board').children[i]; c.classList.add('stomp'); setTimeout(() => c.classList.remove('stomp'), 750); },
        flipOut: () => { const b = $('wv-board'); b.classList.remove('flip-in'); b.classList.add('flip-out'); },
        flipIn: () => { const b = $('wv-board'); b.classList.remove('flip-out'); void b.offsetWidth; b.classList.add('flip-in'); },
        levelUp: (offer, title) => playCine('lv', () => { if (S && S.choosing === 'lv') showLevelUp(offer, title); }),
        rune: offer => playCine('chest', () => { if (S && S.choosing === 'rune') showRune(offer); }),
        runeGot: o => { playCine('rune', () => { }); if (cine) cine.o = o; },   // 小寶箱：演完就繼續打
        chest: (offer, rune) => { playCine(rune ? 'rune' : 'chest', () => { if (S && S.choosing === 'chest') showChest(offer); }); if (cine) cine.o = rune; },
        picked: () => { lastPick = nowS(); $('wv-levelup').classList.remove('show'); $('wv-chest').classList.remove('show'); $('wv-rune').classList.remove('show'); },
        kill: m => {
          if (S && S.t - happyAt > 2.5) { happyAt = S.t; happyT = 0.45; }   // 打倒怪物開心一下（最多 2.5 秒一次）
          if (m.k.big && ctx.kingFirst && ctx.kingFirst()) { m.goHome = true; flees.push({ m, t0: S.t, x: m.x }); }   // 亂碼之王第一次被打倒：還是壞掉的樣子逃走，變回原樣留到主畫面演
          else if (m.k.dex && root.ResArt) { m.goHome = true; backs.push({ m, t0: S.t, x: m.x }); while (backs.length > BACK.max) backs.shift(); }
          const g = ctx.game(); if (m.k.dex && !(S && S.tut && g.tut >= 2)) g.dex[m.k.dex] = (g.dex[m.k.dex] || 0) + 1;
          if (m.k.big && root.Town.kingBeaten) { root.Town.kingBeaten(g); g.wave.kingCine=true; }   // 回主畫面要演哪一段
        },
        bossDown: () => snap(),
        wave: w => { if (w !== lastSnapWave) { lastSnapWave = w; snap(); } },
        end: onEnd, tutDone: onTutDone,
        tut: k => {
          if (!ctx.spiritOn()) return;
          const L = Spirit.LINES.waveTut;
          if (k === 'monster') Spirit.talk([{ text: L.monster, hl: '#wv-board' }], null, { delay: 200 });
          else if (k === 'bite') Spirit.talk([{ text: L.bite, hl: '#wv-hearts' }], null, { delay: 150 });
          else if (k === 'boss') Spirit.talk([L.boss], null, { delay: 300 });
          else if (k === 'ult') Spirit.talk([{ text: L.ult, hl: '#wv-ult' }], null, { delay: 300 });
        },
      };
    }
    // 暖身（12/24）：格子的發光、陰影樣式第一次出現時顯示卡要準備，開局先用幾乎看不見的透明度畫一遍；整個網頁只做一次。
    // 光彈和施法圖案已改由處理器畫，不用暖。
    let warmed = false;
    function warmFx() {
      if (warmed) return; warmed = true;
      const faint = 'position:absolute;opacity:.02;pointer-events:none;--gc:#ffd84d;--pc:#ffd84d;--c:#ffd84d;--s:14px;--w:10px;';
      const put = (host, css, html) => { const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = faint + css; d.innerHTML = html; host.appendChild(d); setTimeout(() => d.remove(), 700); };
      // 棋盤自己是一個圖層：格子的樣子要放在棋盤裡面畫才算暖到（塞在第一格裡，玩家一動棋盤重畫就會自己清掉）
      const cell = c => `<div class="wv-cell ${c}" style="width:40px">5</div>`;
      put($('wv-board').children[0], 'left:4px;top:4px;width:160px;display:flex;flex-wrap:wrap;z-index:1', ['selected', 'peer', 'same given', 'glow', 'ping', 'glow ping', 'stomp', 'clash', 'loaf', 'sp-gold', 'selected glow'].map(cell).join(''));
      put($('wv-fx'), 'left:50%;top:40%;width:160px;margin-left:-80px', '<span class="wv-chip fire">5</span><span class="wv-chip passive evo fire">5</span><div class="wv-hearts"><span class="wv-hpbar"><i style="width:60%"></i></span></div>' +
        '<div class="wv-board flip-in">' + cell('wrong') + cell('given') + '</div><div class="wv-board flip-out">' + cell('') + cell('given') + '</div><div class="wv-board-wrap hit danger" style="height:40px"></div>');
      // 升級／寶箱／符文卡片：第一次跳出來要載入中文粗體字和符文小圖，會停約 0.4 秒，也先畫一遍（用真的字和圖才算數）
      const R = root.Rune, D = SKILLS.bolt, ic = Object.keys(R.COLOR).map(r => `<img class="runeic" src="${R.icon(r)}" alt="">`).join('');
      const ch = (tag, pic) => `<button class="wv-choice" tabindex="-1" style="--c:#ffd84d">${pic}<span class="tag">${tag}</span><span class="nm">${D.name}</span><span class="new">${tag}</span><span class="lvt">${tag}</span><div class="ds">${T('wave.card.healDesc')}</div></button>`;
      const lay = document.createElement('div'); lay.className = 'wv-layer show'; lay.setAttribute('aria-hidden', 'true'); lay.style.cssText = 'opacity:.02;pointer-events:none';
      lay.innerHTML = [['', 'wave.lvup.title', ''], ['chestcard', 'wave.chest.title', ''], ['chestcard runecard', 'rune.pick.title', ic]].map(([k, h, pic]) => `<div class="wv-card ${k}"><h1>${T(h)}</h1><p>${T('wave.lvup.pickOne')}</p><div class="wv-choices">${ch(T('wave.card.rareTag'), pic)}</div><button class="wv-btn wv-sub" tabindex="-1">${T('common.continue')}</button></div>`).join('');
      document.body.appendChild(lay); setTimeout(() => lay.remove(), 700);
    }
    function start(o) {
      o = o || {};
      const g = ctx.game();
      Wave.normalize(g);
      runOpts = o;
      folId = g.follower && root.ResArt && root.ResArt.ids.includes(g.follower) ? g.follower : null;   // 12/4 煦恩選 A：跟班跟在主角後面
      hideLayers(); clearFx(); pace = 16; lite = false; stageDt = 0;
      ended = false; lastSnapWave = 1; fightTrack = 'wave'; $('wv-pause').style.visibility = '';
      resBefore = root.Town ? root.Town.residentTotal(g) : 0;
      const bonus = o.tut ? {} : Wave.bonusOf(root.Town ? root.Town.runBonus(g) : {});
      const char = o.tut ? 'xiu' : (Wave.charOwned(g, o.char) ? o.char : g.wave.char);
      runOpts = Object.assign({}, o, { char });
      const runeOn = root.Rune.on();
      E = Wave.create({ diff: o.tut ? 'normal' : (o.diff || g.wave.diff), bonus, char, tut: !!o.tut, freeUlt: !!(ctx.freeUlt && ctx.freeUlt()), door: !!o.door, visit:o.tut||o.door||o.kingDemo?'':Wave.visit(g), runes: TWQ && TWQ.get('runes') ? root.Rune.parse(TWQ.get('runes')) : runeOn ? {} : null, runeChest: runeOn, rush: runeOn, runeSure: !!(TWQ && TWQ.has('runesure')), twist: TWQ && TWQ.get('twist'), weather: TWQ && TWQ.get('weather'), kingCine: false,   /* 12/2 晚煦恩回報：測試存檔早就打倒過亂碼之王，第 30 波沒播劇情殺；正式玩家第 30 波前遇不到牠，所以只看「播過沒」 */ hooks: (hooksNow = hooks()) });
      S = E.S;
      if (!o.tut && !o.kingDemo && ctx.testEvo && ctx.testEvo()) Object.keys(Wave.EVO).forEach(k => E.evolve(k));   // （測試）開局就有六個進化技能
      if (o.kingDemo) { E.setTime(Wave.CFG.bossEvery * 6 - 0.3); E.opts.kingCine = true; S.queue = []; S.freePick = 0; }   // （測試）重看第 30 波劇情殺：直接跳到第 30 波尾，不存進度
      if (!o.tut && !o.kingDemo && !o.door && E.opts.visit) g.wave.visits=(g.wave.visits||0)+1;
      if (!o.tut && !o.kingDemo && !o.door) { g.wave.live = Wave.snapshot(S); ctx.save(); }
      $('wv-pause').style.display = S.tut ? 'none' : '';   // 教學中沒有暫停鈕（12/2 煦恩）
      document.body.classList.add('wv-on');
      root.Stats.mark('board'); if (!o.tut && !o.kingDemo) root.Stats.runStart();
      ctx.show('screen-wave');
      renderPad(); renderTop(); renderSkills(); renderUlt(); renderBoss(true); renderBoard(); renderTime(true);
      fitBoard(); setTimeout(fitBoard, 50);
      warmFx();
      hype(false);
      if(o.door){
        if(!g.wave.kingCine) E.startKingCine();
        else S.gateScale=Math.pow(1+Wave.CFG.hpGrow,19)*Math.max(.2,1-.2*(g.wave.knocks||0));
      }
      return E;
    }

    // ===== 每一格 =====
    let last = 0;
    // （測試）&debug&spd=3：遊戲 3 倍速（每格畫面多走幾步），邊看邊測用；正式網址沒有 debug 不會生效（12/3）
    const SPD = (() => { const s = location.search, v = Math.round(+new URLSearchParams(s).get('spd')); return /[?&]debug/.test(s) && v > 1 ? Math.min(v, 8) : 1; })();
    // 省力模式：最近平均每格超過 24 毫秒（電腦跑不動）時，舞台改成最多每秒約 30 格；規則、操作、光彈照原速。每局重新判斷，順的電腦不會觸發
    let pace = 16, lite = false, stageAt = 0, stageDt = 0;
    function loop(now) {
      const gap = now - last, dt = Math.min(0.05, Math.max(0, gap / 1000) || 0); last = now;
      if (gap > 0 && gap < 1000 && !document.hidden) { pace += (Math.min(gap, 100) - pace) * 0.03; if (pace > 24) lite = true; }
      try {
        if (E && active()) {
          if (S.count.cell) root.Stats.mark('cell');   // 填對第一格（記過就直接返回）
          if (kc && !kc.ended) { if (!S.paused && !busy()) kingStep(dt); }
          else if (!ended && !S.over && !S.paused && !S.choosing && !busy() && !(cine && cine.k === 'rune')) for (let k = 0; k < SPD && E && !S.over && !S.choosing && !ended; k++) E.step(dt);
          stageDt += S.paused ? 0 : dt * SPD;
          if (E && (!lite || now - stageAt > 28)) { draw(stageDt); stageDt = 0; stageAt = now; }
          if (E) { drawSpells(); renderTime(); renderBoss(); }   // 暫停時碎屑也停住
        }
      } catch (err) { console.error(err); }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    // ===== 按鈕與鍵盤 =====
    $('wv-ult').addEventListener('click', () => { if (canInput()) E.useUlt(); });
    $('wv-pause').addEventListener('click', () => { if (!S.tut) setPaused(true); });
    $('wv-skills').addEventListener('scroll', skillsMore, { passive: true }); $('wv-skills-more').addEventListener('click', () => { const b = $('wv-skills'); b.scrollBy({ left: b.clientWidth * 0.7, behavior: 'smooth' }); });
    $('wv-resume').addEventListener('click', () => setPaused(false));
    $('wv-sfx').addEventListener('click', () => { Sound.setOn(!Sound.isOn()); syncSoundBtns(); });
    $('wv-bgm').addEventListener('click', () => { Sound.setMusic(!Sound.isMusicOn()); syncSoundBtns(); });
    $('wv-quit').addEventListener('click', () => { if (!E || ended) return; $('wv-paused').classList.remove('show'); S.paused = false; if (S.tut) { exit('home'); return; } E.end(true); });
    $('wv-reroll').addEventListener('click', () => { if (E && !busy()) E.reroll(); });
    $('wv-res-town').addEventListener('click', () => { snd('tap'); root.Stats.after('town'); exit('town'); });
    $('wv-res-again').addEventListener('click', () => { snd('tap'); root.Stats.after('again'); const o = runOpts; hideLayers(); start({ door:!!(o&&o.door), diff: o && o.diff, char: o && o.char }); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && E && !ended && !S.over && !S.paused && !S.choosing) setPaused(true); });
    document.addEventListener('keydown', e => {
      if (!E || ended || !active() || busy() || cine || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (S.choosing) {
        if (k >= '1' && k <= '3') { const bx = document.querySelector('.wv-layer.show .wv-choices'), b = bx && bx.children[+k - 1]; if (b) b.click(); }
        else if ((k === 'r' || k === 'R') && S.choosing === 'lv') E.reroll();
        return;
      }
      if (S.paused) { if (k === 'p' || k === 'P' || k === 'Escape') setPaused(false); return; }
      if (k >= '1' && k <= String(S.n)) {
        e.preventDefault();
        // 用方向鍵移到空格再按數字：直接填。先放掉之前選著的數字，不然會卡在「先選數字」模式填不進去（12/22）；滑鼠點格子的手感不變
        const i = S.sel;
        if (canInput() && S.pick && S.keySel && i >= 0 && !S.given[i] && S.val[i] !== S.sol[i]) { S.pick = 0; renderPad(); }
        tapNum(+k);
      }
      else if (k === ' ') { e.preventDefault(); if (canInput()) E.useUlt(); }
      else if (k === 'n' || k === 'N') { S.noteMode = !S.noteMode; renderPad(); }
      else if ((k === 'p' || k === 'P' || k === 'Escape') && !S.tut) setPaused(true);
      else if (k.startsWith('Arrow') || 'wasdWASD'.includes(k)) {
        const m = { ArrowUp: [-1, 0], w: [-1, 0], W: [-1, 0], ArrowDown: [1, 0], s: [1, 0], S: [1, 0], ArrowLeft: [0, -1], a: [0, -1], A: [0, -1], ArrowRight: [0, 1], d: [0, 1], D: [0, 1] }[k];
        if (!m) return; e.preventDefault();
        const n = S.n, i = S.sel < 0 ? 0 : S.sel, r = Math.floor(i / n), c = i % n;
        S.sel = Math.min(n - 1, Math.max(0, r + m[0])) * n + Math.min(n - 1, Math.max(0, c + m[1])); S.keySel = true; renderBoard();
      }
    });

    // ===== 除錯網址（?debug 才會呼叫）：開局後直接跳到某個狀態，給截圖用 =====
    function debugAfterStart(q) {
      if (!E) return;
      if (q.get('give')) q.get('give').split(',').forEach(x => { const [k, l] = x.split(':'); E.give(k, l === undefined ? 1 : +l); });
      if (q.get('runes') || (q.has('runechest') && q.get('give'))) S.lvCount = 1;   // 符文模擬：開局就有三招，跳過「第一次解鎖」三選一
      if (q.get('evo')) q.get('evo').split(',').forEach(k => E.evolve(k));
      if (q.get('wave')) { E.setTime((Math.max(1, +q.get('wave')) - 1) * Wave.CFG.waveLen); if (S.want9) E.newBoard(); }   // 剛好是 9×9 波（第 15、20、25…）就直接給 9×9
      if (q.get('t')) E.setTime(+q.get('t'));
      if (q.get('bossn')) S.bossN = +q.get('bossn');
      if (q.get('adv')) for (let k = 0; k < +q.get('adv') * 60 && !S.over; k++) { if (!S.choosing) E.step(1 / 60); }
      if (q.has('lvup')) { S.charge = 5; S.pendingLv = 1; S.lv = Math.max(2, S.lv); if (!S.lvCount) S.lvCount = 1; E.openLevelUp(); }
      if (q.has('chest')) { S.pendingChest = 1; E.openChest(); }
      if (q.has('boss')) E.spawnBoss();
      if (q.get('tapfill')) {   // tapfill=秒：每隔幾秒自動填對一格、技能充滿就放（看平板動作與碎屑特效，截圖用）
        setInterval(() => { if (!E || ended || S.over || S.paused || S.choosing) return; const i = S.val.findIndex((v, k) => v !== S.sol[k]); if (i >= 0) E.fill(i, S.sol[i]); }, +q.get('tapfill') * 1000);
      }
      if (q.get('fillset')) {   // fillset=row|col|box&castt=秒：把第一列／行／宮填滿觸發技能，停在放招後幾秒（技能特效截圖用）
        const n = S.n, bw = n === 9 ? 3 : 3, bh = n === 9 ? 3 : 2, kind = q.get('fillset');
        const cells = []; for (let k = 0; k < n; k++) cells.push(kind === 'row' ? k : kind === 'col' ? k * n : Math.floor(k / bw) * n + k % bw);
        cells.forEach(i => { if (S.val[i] !== S.sol[i]) E.fill(i, S.sol[i]); });
        const dt = 1 / 60; for (let t = 0; t < +(q.get('castt') || 0.5); t += dt) E.step(dt); S.paused = true;
        if (evoC) evoC.t = Math.max(0, +(q.get('castt') || 0.5) - 0.2);   // 暫停時名字特寫不會走，照放招後的時間擺好
      }
      if (q.has('kingcine')) {   // kingcine：直接到第 30 波尾看亂碼之王劇情殺；&kct=秒 停在那一刻、不跳對話框（截圖用）
        E.setTime(Wave.CFG.bossEvery * 6 - 0.2); E.opts.kingCine = true; for (let k = 0; k < 30 && !kc; k++) E.step(1 / 60);
        if (kc && q.get('kct')) { kc.silent = true; const dt = 1 / 60; for (let t = 0; t < +q.get('kct'); t += dt) kingStep(dt); S.paused = true; }
      }
      if (q.has('back')) {   // back=slime,bat：在舞台上排好、馬上打倒；backt=秒 停在「變回原樣」的那一刻（截圖用）
        const ks = (q.get('back') || 'slime,bat,can,cube').split(',');
        ks.forEach((kind, i) => { const m = E.spawn(kind, 0, 46 + i * Math.min(24, 72 / ks.length)); m.et = 0; m.hp = 0; m.dieT = 0.35; hooksNow.kill(m); });
        if (q.get('backt')) { const dt = 1 / 60; for (let t = 0; t < +q.get('backt'); t += dt) E.step(dt); S.paused = true; }
      }
      renderSkills(); renderTop(); renderUlt(); renderBoard();
    }
    return { start, active, hideLayers, debugAfterStart, get engine() { return E; }, setPaused, fitBoard };
  }

  // ===== 快轉（?debug&sim=秒數&auto=每幾秒填一格）：沒有畫面，升級自動選第一張、寶箱照 cp（預設第一張）、大招充滿就放 =====
  function sim(secs, every, o) {
    o = o || {};
    const E = Wave.create({ diff: o.diff || 'normal', bonus: o.bonus, char: o.char, quiet: true, auto: { lv: 0, chest: (o.cp || 1) - 1 }, rng: o.rng, runes: o.runeChest ? {} : null, runeChest: !!o.runeChest, rush: !!o.runeChest });
    const S = E.S;
    for (let k = 1; k <= secs * 60; k++) {
      if (!S.choosing) E.step(1 / 60);
      if (every && k % Math.round(every * 60) === 0 && !S.over && !S.lock && !S.ulting) {
        const empty = S.val.map((v, i) => i).filter(i => S.val[i] !== S.sol[i]);
        if (empty.length) { const i = empty[Math.floor(Math.random() * empty.length)]; S.sel = -1; E.fill(i, S.sol[i]); }
      }
      if (S.charge >= E.ultNeed() && !S.lock && !S.ulting) E.useUlt();
      if (S.over) break;
    }
    const dmg = Object.entries(S.dmgDone).sort((a, b) => b[1] - a[1]).map(([k, d]) => k + ':' + d).join(',');
    const res = { over: S.over, t: +S.t.toFixed(1), wave: Wave.waveOf(S.t), hp: Math.round(S.hp), kills: S.kills, bossKills: S.bossKills, bigKills: S.bigKills, lv: S.lv, boards: S.boards, ult: S.count.ult, skills: S.skills, evo: S.evo, passives: S.passives, rare: S.rare, dmg };
    res.char = E.S.char; res.shards = Wave.shardsOf({ t: S.t, bossKills: S.bossKills, bigKills: S.bigKills, cellShards: S.cellShards, shardMul: E.result().shardMul }, o.diff || 'normal');
    return res;
  }

  root.WaveUI = { create, sim, MAPS, PAL, LOOK };
})(typeof window !== 'undefined' ? window : globalThis);
