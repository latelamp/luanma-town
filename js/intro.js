// 開場故事（A1；2026-12-01 換成劇本總稿的五頁，沒有取名）：5 格，用現有街景與角色組合，程式畫的像素動畫。
// 第一次打開遊戲自動播放，可以跳過；設定的「重看開場」可以重看。
(function (root) {
  'use strict';
  const W = 128, H = 50, GROUND = 42;
  const { drawMap, MAPS, HERO_MAP, HERO_PAL } = root.PixelKit;

  // A1 五頁（2026-12-01 步驟 3，照 劇本總稿-2026-12-01.md，測試會比對）
  const PAGES = [
    T('intro.p1'),
    T('intro.p2'),
    T('intro.p3'),
  ];
  // 12/18 開場縮短（試玩前檢視：60 秒內要能填第一格）：5 頁 → 3 頁。每頁用哪段舊畫面（0 數路燈、4 對峙暫時不用）
  const SCENE = [1, 2, 3];

  const MAYOR = [
    '.KKKKK.',
    '.KKKKK.',
    'KKKKKKK',
    '.SSSSS.',
    '.SESES.',
    '.SWWWS.',
    'RRRRRRR',
    'RRRYRRR',
    '.RRRRR.',
    '.P...P.',
  ];
  const MAYOR_PAL = { K: '#2a2a3a', S: '#f2c9a0', E: '#222222', W: '#eeeeee', R: '#b03a52', Y: '#ffd84d', P: '#3a3a4a' };
  const SNEEZER = [
    '.HHH.',
    'HHHHH',
    '.SSS.',
    '.SES.',
    'BBBBB',
    '.BBB.',
    '.P.P.',
  ];

  // 小小的像素數字（3×5），給鎮長的對話泡泡用；最後一個是注音「ㄅ」
  const DIGITS = {
    1: ['.X.', 'XX.', '.X.', '.X.', 'XXX'], 2: ['XX.', '..X', '.X.', 'X..', 'XXX'], 3: ['XX.', '..X', 'XX.', '..X', 'XX.'],
    4: ['X.X', 'X.X', 'XXX', '..X', '..X'], 5: ['XXX', 'X..', 'XX.', '..X', 'XX.'], 6: ['.XX', 'X..', 'XXX', 'X.X', 'XXX'],
    7: ['XXX', '..X', '.X.', '.X.', '.X.'], B: ['..X..', '.X...', 'XXXXX', '....X', '....X', '..XX.'],
  };

  const LAMPS = [35, 63, 97];

  // 街景底圖：用小鎮的畫法，配不同的進度
  let bgCache = null;
  function backgrounds() {
    if (bgCache) return bgCache;
    const T = root.Town;
    const happy = T.newGame();
    happy.repaired = [true, true, true]; happy.quests = [true, true, true]; happy.ended = true;
    const mk = g => { const c = document.createElement('canvas'); root.drawIntroStreet(c, g); return c; };
    bgCache = { happy: mk(happy) };   // 店到 A2 乖碼怪被吸走才停擺，五頁都是好好的小鎮
    return bgCache;
  }

  function bubble(ctx, x, y, glyph) {
    const m = DIGITS[glyph], w = m[0].length + 4, h = m.length + 2, y0 = y + 7 - h;   // ㄅ 比較大，泡泡往上長
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y0, w, h); ctx.fillRect(x + 1, y + 7, 2, 1);
    drawMap(ctx, m, { X: '#2a2a3a' }, x + 2, y0 + 1);
  }

  function lamps(ctx, lit) {
    for (const x of LAMPS) {
      ctx.fillStyle = '#3a3a4a'; ctx.fillRect(x, GROUND - 14, 1, 14);
      ctx.fillStyle = lit ? '#ffe08a' : '#666677'; ctx.fillRect(x - 1, GROUND - 16, 3, 2);
    }
  }

  // 一起開店的乖碼怪：站在店門口輕輕跳（1 倍像素，跟街景同大小）
  const PALS = [['m1', 2], ['m3', 50], ['m5', 66], ['m7', 80]];
  function pals(ctx, t) {
    PALS.forEach(([id, x], i) => root.ResArt.draw(ctx, id, x, GROUND - root.ResArt.size(id).h - Math.floor(t * 2 + i * 0.7) % 2, t));
    root.ResArt.draw(ctx, 'm2', 45 + Math.round(Math.sin(t) * 3), 1 + Math.round(Math.sin(t * 3)), t);
  }

  function glitch(ctx, n, x0, y0, w, h, rnd) {
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(87,227,137,0.85)' : 'rgba(255,59,212,0.7)';
      ctx.fillRect(x0 + Math.floor(rnd() * w), y0 + Math.floor(rnd() * h), 1 + Math.floor(rnd() * 2), 1);
    }
  }

  // 修復師：跟主畫面、戰鬥同一個三頭身造型（腳底在 feet）
  const hero = (ctx, x, feet, t) => root.HeroArt.draw(ctx, 'xiu', x, feet - 20, { t });

  function draw(ctx, page, t) {
    const bg = backgrounds();
    const rnd = Math.random;
    ctx.setTransform(2, 0, 0, 2, 0, 0); // 畫布是兩倍大，修復師的重畫版才畫得細
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    if (page === 0) {
      ctx.drawImage(bg.happy, 0, 0);
      lamps(ctx, true);
      pals(ctx, t);
      // 鎮長走到哪盞燈就數到幾，數完從頭再來
      const k = Math.floor(t / 1.2) % 3;
      const mx = LAMPS[k] + 3;
      drawMap(ctx, MAYOR, MAYOR_PAL, mx, GROUND - 10 + (Math.floor(t * 4) % 2));
      bubble(ctx, mx + 6, GROUND - 22, k + 1);
    } else if (page === 1) {
      ctx.drawImage(bg.happy, 0, 0);
      lamps(ctx, true);
      pals(ctx, t);
      // 廣場上的人：吸氣 → 哈啾！→ 亂碼噴滿天
      const cyc = t % 3;
      const sx = 110, sy = GROUND - 7;
      const lean = cyc < 1.2 ? -Math.floor(cyc * 2) % 2 : cyc < 1.4 ? 2 : 0;
      drawMap(ctx, SNEEZER, { H: '#6b3a1e', S: '#f2c9a0', E: '#222222', B: '#e8a23d', P: '#3a3a4a' }, sx + lean, sy);
      if (cyc >= 1.2) {
        const p = Math.min(1, (cyc - 1.2) / 1.2);
        const r = 6 + p * 70;
        for (let k = 0; k < 90; k++) {
          const a = Math.PI * (0.55 + rnd() * 0.9), d = rnd() * r;
          ctx.fillStyle = rnd() < 0.5 ? '#57e389' : '#ff3bd4';
          ctx.fillRect(Math.round(sx + Math.cos(a) * d), Math.round(sy - 2 - Math.abs(Math.sin(a)) * d * 0.5), 1 + (rnd() < 0.3), 1);
        }
      }
    } else if (page === 2) {
      ctx.drawImage(bg.happy, 0, 0);
      lamps(ctx, Math.floor(t * 5) % 3 !== 0);   // 路燈一閃一閃
      pals(ctx, t);
      // 亂碼一串一串飄過天空
      for (let k = 0; k < 26; k++) { ctx.fillStyle = k % 2 ? 'rgba(87,227,137,0.9)' : 'rgba(255,59,212,0.8)'; ctx.fillRect(Math.round((k * 23 + t * (6 + k % 5 * 2)) % (W + 8)) - 4, 2 + (k * 7) % 20 + Math.round(Math.sin(t * 2 + k)), 1 + k % 3, 1); }
      // 鎮長：五、六、七……ㄅ？
      const n = Math.floor(t / 0.7) % 6;
      const glyph = n < 3 ? n + 5 : 'B';
      const shake = n >= 3 ? Math.round(rnd() * 2 - 1) : 0;
      drawMap(ctx, MAYOR, MAYOR_PAL, 100 + shake, GROUND - 10);
      bubble(ctx, 106, GROUND - 22, glyph);
    } else if (page === 3) {
      ctx.drawImage(bg.happy, 0, 0);
      ctx.fillStyle = 'rgba(15,16,26,0.55)'; ctx.fillRect(0, 0, W, H);
      // 舊電腦
      const cx = 52, cy = GROUND - 18;
      ctx.fillStyle = '#c9c1a8'; ctx.fillRect(cx, cy, 24, 16);
      ctx.fillStyle = '#a89f86'; ctx.fillRect(cx + 4, cy + 16, 16, 2);
      ctx.fillStyle = '#0d1f17'; ctx.fillRect(cx + 3, cy + 2, 18, 11);
      const on = t > 0.4;
      if (on) {
        ctx.fillStyle = '#57e389';
        for (let r = 0; r < 4; r++) if (rnd() < 0.8) ctx.fillRect(cx + 5, cy + 4 + r * 2, 3 + Math.floor(rnd() * 11), 1);
      }
      // 修復師從螢幕跳出來（跳一次之後在旁邊站好、輕輕晃）
      const p = Math.min(1, Math.max(0, (t - 0.9) / 0.8));
      if (t > 0.9) {
        const hx = Math.round(cx + 6 + p * 28), hy = Math.round(cy - 2 - Math.sin(Math.PI * p) * 18 + p * 4);
        hero(ctx, hx, p >= 1 ? GROUND : hy + 16, t);
        if (p < 1) glitch(ctx, 12, hx - 2, hy, 16, 16, rnd);
      }
    } else {
      ctx.drawImage(bg.happy, 0, 0);
      glitch(ctx, 15, 0, 0, W, GROUND, rnd);
      hero(ctx, 22, GROUND, t);
      root.ResArt.drawBad(ctx, 'm1', 92, GROUND - root.ResArt.size('m1').h - (Math.sin(t * 2.4 + 1) > 0.5 ? 1 : 0));
      // 中間的 VS 會閃
      if (Math.floor(t * 2) % 2 === 0) {
        const V = ['X...X', 'X...X', '.X.X.', '.X.X.', '..X..'], S = ['.XXX', 'X...', '.XX.', '...X', 'XXX.'];
        drawMap(ctx, V, { X: '#ffd84d' }, 56, 18); drawMap(ctx, S, { X: '#ffd84d' }, 63, 18);
      }
    }
  }

  // ---------- 播放 ----------
  let page = 0, t0 = 0, raf = 0, onDone = null;
  const $ = s => document.querySelector(s);

  function render() {
    $('#intro-text').textContent = PAGES[page];
    $('#intro-dots').innerHTML = PAGES.map((_, k) => `<i class="${k === page ? 'on' : ''}"></i>`).join('');
    $('#intro-next').textContent = page === PAGES.length - 1 ? T('intro.start') : T('intro.next');
    t0 = performance.now();
    if (root.Sound && SCENE[page] === 1) root.Sound.play('sneeze');
    if (root.Sound && page > 0 && MUSIC[page] !== MUSIC[page - 1]) root.Sound.play('chime');   // 怪怪的 → 修復師登場：鈴聲當斷點（12/2）
  }

  // 每一頁的音樂：平凡的小鎮 → 噴嚏和亂碼 → 修復師登場
  const MUSIC = ['weird', 'weird', 'quest'];
  function loop(now) {
    if (root.Sound) root.Sound.music(MUSIC[page]);
    const cv = $('#intro-canvas');
    draw(cv.getContext('2d'), SCENE[page], Math.max(0, now - t0) / 1000); // 第一格的時間戳可能比 t0 早，負數會畫錯停住
    raf = requestAnimationFrame(loop);
  }

  function close() {
    cancelAnimationFrame(raf);
    $('#intro').classList.add('hidden');
    try { localStorage.setItem('lmtown.introSeen', '1'); } catch (e) { /* 瀏覽器不給存就算了 */ }
    if (onDone) onDone();
  }

  function next() {
    if (page < PAGES.length - 1) { page++; render(); } else close();
  }

  function play(done) {
    onDone = done || null;
    page = 0;
    const cv = $('#intro-canvas');
    cv.width = W * 2; cv.height = H * 2;
    $('#intro').classList.remove('hidden');
    render();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function seen() { try { return localStorage.getItem('lmtown.introSeen') === '1'; } catch (e) { return false; } }
  function isOpen() { return !$('#intro').classList.contains('hidden'); }

  function init() {
    $('#intro-next').addEventListener('click', next);
    $('#intro-canvas').addEventListener('click', next);
    $('#intro-skip').addEventListener('click', close);
  }

  root.Intro = { PAGES, MUSIC, play, seen, isOpen, next, close, init, draw };
})(typeof window !== 'undefined' ? window : globalThis);
