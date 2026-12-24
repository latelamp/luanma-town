// 音效：用 Web Audio 即時合成復古電子音，不用音檔、沒有版權問題（2026-11-10 煦恩決定先做）。
// 手機瀏覽器規定要玩家先點過畫面才能出聲，所以第一次點擊時才建立聲音。
// iPhone 側邊的靜音開關打開時，網頁音效會被一起靜音。
(function (root) {
  'use strict';
  const KEY = 'lmtown.sound';
  let ctx = null, master = null, musicGain = null;
  let on = true;
  try { on = root.localStorage.getItem(KEY) !== 'off'; } catch (e) { /* 不能存就預設開 */ }

  function ensure() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.11; // 背景音樂比音效小聲
      musicGain.connect(ctx.destination);
      // 2026-11-15 煦恩手機回報：開場一直沒音樂，要手動關開音樂鈕才有。
      // 聲音真正開始跑（running）的那一刻，把目前的曲子從頭排一次，等於自動幫她按那兩下。
      ctx.onstatechange = () => { if (ctx.state === 'running') track = null; };
    }
    // iPhone 有時是 interrupted（被別的聲音打斷），不只 suspended，兩種都要叫醒
    if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume();
    return ctx;
  }

  // 一個音：type 波形、f 起始頻率、f2 結束頻率（滑音）、dur 秒、vol 音量、at 延遲幾秒
  function tone(type, f, f2, dur, vol, at) {
    if (!on || !ensure()) return;
    const t = ctx.currentTime + (at || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2 && f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // 雜訊音源：同一個長度只算一次、重複用（12/24：以前每一下鼓聲和爆炸都重算幾千個亂數，會累積垃圾）
  const noiseBufs = {};
  function noiseBuf(dur) {
    const len = Math.floor(ctx.sampleRate * dur);
    if (noiseBufs[len]) return noiseBufs[len];
    const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    return (noiseBufs[len] = b);
  }

  // 一段雜訊（被打、爆炸）
  function noise(dur, vol, at, lowpass) {
    if (!on || !ensure()) return;
    const t = ctx.currentTime + (at || 0);
    const buf = noiseBuf(dur);
    const src = ctx.createBufferSource(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    src.buffer = buf;
    fl.type = 'lowpass'; fl.frequency.value = lowpass || 1200;
    g.gain.setValueAtTime(vol || 0.3, t);
    src.connect(fl); fl.connect(g); g.connect(master);
    src.start(t);
  }

  const notes = (list, type, step, vol) => list.forEach((f, i) => tone(type || 'square', f, f, step * 1.1, vol || 0.18, i * step));

  const SFX = {
    // 填對：連擊越高音越高
    correct(combo) { const f = 520 * Math.pow(1.06, Math.min(combo || 1, 12)); tone('square', f, f * 1.5, 0.08, 0.16); },
    wrong() { tone('sawtooth', 160, 90, 0.22, 0.2); },
    crit() { notes([660, 880, 1320], 'square', 0.05, 0.16); noise(0.15, 0.12, 0.02, 3000); },
    attack() { noise(0.25, 0.35, 0, 700); tone('triangle', 120, 50, 0.25, 0.3); },
    shield() { tone('triangle', 900, 1400, 0.15, 0.2); },
    cast() { tone('sine', 300, 700, 0.18, 0.12); },
    phase() { notes([220, 185, 147], 'sawtooth', 0.09, 0.18); },
    scan() { tone('sine', 1200, 1800, 0.12, 0.15); },
    bomb() { noise(0.4, 0.4, 0, 500); tone('square', 200, 60, 0.35, 0.2); },
    freeze() { notes([1500, 1800, 2100, 2400], 'triangle', 0.04, 0.12); },
    heal() { notes([523, 659, 784], 'triangle', 0.07, 0.18); },
    win() { notes([523, 659, 784, 1047, 784, 1047], 'square', 0.09, 0.16); },
    lose() { notes([392, 330, 262, 196], 'triangle', 0.16, 0.2); },
    coin() { tone('square', 988, 988, 0.06, 0.14); tone('square', 1319, 1319, 0.14, 0.14, 0.06); },
    levelup() { notes([523, 659, 784, 1047, 1319], 'square', 0.07, 0.15); },
    evolve() { notes([392, 523, 659, 784, 1047, 1319, 1568], 'square', 0.08, 0.15); },
    oven() { noise(0.35, 0.14, 0, 2400); tone('triangle', 523, 784, 0.2, 0.12, 0.1); },   // 小鎮天亮：麵包出爐、鐘樓報時、零件碰響
    bell() { [0, 0.75].forEach(d => { tone('triangle', 784, 784, 0.9, 0.2, d); tone('sine', 1568, 1568, 0.6, 0.1, d); tone('sine', 2349, 2349, 0.3, 0.05, d); }); },
    clink() { [0, 0.12, 0.2].forEach((d, i) => tone('triangle', 2100 + i * 400, 1900 + i * 400, 0.08, 0.14, d)); },
    // 過場的重點音效（2026-12-01）
    sneeze() { noise(0.25, 0.1, 0, 900); tone('triangle', 300, 520, 0.25, 0.12); noise(0.3, 0.5, 0.3, 5000); tone('square', 700, 120, 0.22, 0.2, 0.3); },
    riftOpen() { tone('sawtooth', 45, 160, 1.6, 0.16); noise(1.6, 0.16, 0, 500); tone('sine', 900, 200, 1.2, 0.07, 0.2); },
    glitch() { [0, 0.06, 0.1, 0.19].forEach((d, i) => tone('square', [1200, 300, 1700, 220][i], [300, 900, 400, 110][i], 0.05, 0.1, d)); },
    suck() { tone('sine', 900, 120, 0.5, 0.16); noise(0.45, 0.12, 0, 1800); },
    pop() { tone('square', 420, 980, 0.1, 0.12); tone('square', 980, 1300, 0.08, 0.1, 0.1); },
    flee() { tone('square', 900, 200, 0.45, 0.12); noise(0.4, 0.14, 0, 2600); },
    homecome() { notes([523, 659, 784, 1047], 'triangle', 0.1, 0.2); tone('sine', 1568, 1568, 0.5, 0.1, 0.4); },
    reveal() { notes([392, 523, 659, 784, 1047], 'square', 0.06, 0.13); tone('triangle', 1319, 1319, 0.5, 0.16, 0.32); },
    soothe() { notes([880, 784, 659, 523], 'sine', 0.16, 0.14); },
    tap() { tone('square', 700, 700, 0.03, 0.06); },
    // 換段的斷點：一聲亮亮的鈴，餘音拖長，蓋住換曲的空檔（12/2）
    chime() { tone('sine', 1047, 1047, 1.4, 0.14); tone('sine', 1568, 1568, 1.0, 0.07, 0.02); tone('triangle', 2093, 2093, 0.5, 0.04, 0.04); },
    // 亂碼迷宮
    ult() { notes([330, 440, 587, 880, 1175], 'sawtooth', 0.05, 0.16); noise(0.2, 0.15, 0.1, 2500); },
    foe() { notes([784, 988, 1175], 'square', 0.06, 0.14); },
    plugin() { notes([659, 880, 1175], 'triangle', 0.07, 0.18); },
    // 命中怪物的撞擊聲（每種攻擊、技能各有自己的聲音，在打中的瞬間響）
    whoosh() { tone('sine', 260, 1100, 0.3, 0.1); noise(0.3, 0.1, 0, 2600); }, // 光彈出手：往上掃的咻聲
    hit() { noise(0.09, 0.42, 0, 6500); tone('triangle', 1700, 700, 0.08, 0.3); tone('sine', 190, 50, 0.2, 0.45); tone('sine', 95, 38, 0.22, 0.34); tone('square', 2600, 1500, 0.04, 0.12, 0.01); }, // 11/20 加厚：清脆「啪」＋有重量的低頻「咚」，比填對的嗶聲明顯大聲
    hitLight() { noise(0.05, 0.24, 0, 6000); tone('triangle', 1500, 800, 0.06, 0.2); tone('sine', 200, 70, 0.1, 0.26); }, // 分裂彈命中：小一點的版本
    hitCrit() { noise(0.2, 0.5, 0, 7000); tone('sine', 150, 40, 0.22, 0.32); tone('triangle', 2000, 800, 0.1, 0.22, 0.01); tone('sawtooth', 900, 200, 0.18, 0.25); tone('square', 1500, 700, 0.1, 0.14, 0.03); },
    hitPrime() { tone('triangle', 1320, 1320, 0.14, 0.22); tone('sine', 1980, 1980, 0.2, 0.16, 0.04); noise(0.06, 0.15, 0, 4000); },
    hitSmall() { tone('square', 1100, 1500, 0.07, 0.16); tone('square', 1500, 1900, 0.09, 0.14, 0.06); },
    hitStorm() { noise(0.35, 0.45, 0, 2500); tone('sawtooth', 1800, 80, 0.3, 0.28); },
    hitChain() { [0, 0.07, 0.14].forEach(d => { noise(0.05, 0.22, d, 2000); tone('square', 600 - d * 800, 300, 0.06, 0.18, d); }); },
    hitScan() { tone('sawtooth', 2200, 400, 0.18, 0.2); noise(0.08, 0.15, 0.02, 5000); },
    hitBomb() { noise(0.5, 0.5, 0, 450); tone('sine', 110, 35, 0.45, 0.4); tone('square', 180, 50, 0.25, 0.18); },
    hitUlt() { [0, 0.06, 0.12, 0.18].forEach((d, i) => { noise(0.1, 0.28, d, 1800 + i * 600); tone('square', 300 + i * 150, 120, 0.1, 0.18, d); }); },
    hitReflect() { tone('triangle', 1600, 1000, 0.2, 0.22); tone('square', 2400, 1800, 0.1, 0.1, 0.03); },
    // 垃圾信：丟出一堆信件的唰唰聲
    spam() { [0, 0.05, 0.1, 0.15].forEach((d, i) => { noise(0.07, 0.2, d, 4500); tone('square', 1200 - i * 150, 800 - i * 100, 0.05, 0.1, d); }); },
    setbonus() { notes([523, 659, 784, 1047, 1319, 1568], 'square', 0.06, 0.15); },
  };

  function play(name, arg) { if (SFX[name]) { try { SFX[name](arg); } catch (e) { /* 聲音出錯不影響遊戲 */ } } }

  function setOn(v) {
    on = !!v;
    try { root.localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* 沒關係 */ }
    if (on) play('tap');
  }

  // ---------- 背景音樂（原創曲，程式即時合成） ----------
  // 每首 16 小節（128 格八分音符，一小節 8 格）：A 段 1–8 小節、B 段 9–16 小節。
  // 格式：{ bpm, wave, drums, chords: [16 個和弦名], lead: [128 格，'-' 是休止], arp, loop }
  // 低音和琶音由 chords 自動推；drums：beat（戰鬥）、heavy（精英）、soft（小鎮、休息）。
  const MKEY = 'lmtown.music';
  let musicOn = true;
  try { musicOn = root.localStorage.getItem(MKEY) !== 'off'; } catch (e) { /* 預設開 */ }

  const sp = s => s.trim().split(/\s+/);
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const SCALE = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10] }; // 每個和弦自己的音階（大和弦用大調、小和弦用自然小調）
  const midiName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
  const parseChord = c => { const m = /^([A-G]#?)(m?)$/.exec(c); return m ? { pc: NOTE[m[1]], minor: !!m[2] } : null; };

  // 用「音階級數」寫旋律：每小節 8 個數字，0 是這個和弦的根音、2 是三度、4 是五度、7 是高八度根音，
  // 其餘是經過音（音階跟著每小節的和弦走，所以不會撞音）；'-' 休止。
  function buildLead(tonic, chords, bars) {
    const out = [];
    bars.forEach((bar, i) => {
      const c = parseChord(chords[i]), sc = SCALE[c.minor ? 'min' : 'maj'];
      let off = (c.pc - tonic % 12 + 12) % 12;
      if (off > 6) off -= 12; // 根音落在主音附近，音域才不會亂跳
      sp(bar).forEach(t => {
        if (t === '-') { out.push('-'); return; }
        const k = +t;
        let m = tonic + off + sc[k % 7] + 12 * Math.floor(k / 7);
        while (m > 88) m -= 12;
        while (m < 52) m += 12;
        out.push(midiName(m));
      });
    });
    return out;
  }
  function makeTrack(o) {
    const ch = sp(o.chords);
    const lead = o.lead || buildLead(o.tonic, ch, o.bars);
    return { bpm: o.bpm, wave: o.wave, drums: o.drums, chords: ch, lead, arp: !!o.arp, loop: o.loop !== false, vol: o.vol, bass: o.bass, len: o.len, bell: !!o.bell, pad: !!o.pad, wobble: o.wobble || 0, gain: o.gain || 1 };
  }

  const TRACKS = {
    // 小鎮、開場、衣櫥、圖鑑：C 大調 104 BPM，輕鬆
    town: makeTrack({ bpm: 90, wave: 'triangle', drums: 'soft', arp: true,
      chords: 'C Am F G C Am Dm G F G Em Am F G C C',
      lead: sp(`E5 G5 E5 C5 D5 E5 G5 -  A5 G5 E5 C5 E5 D5 C5 -
                A5 C6 A5 F5 G5 A5 C6 -  B5 A5 G5 D5 G5 F5 D5 -
                E5 G5 C6 G5 E5 G5 E5 D5  C5 E5 A5 E5 C5 E5 D5 C5
                D5 F5 A5 F5 D5 F5 A5 G5  F5 D5 B4 D5 G5 - - -
                C6 - A5 C6 F6 - C6 A5  B5 - G5 B5 D6 - B5 G5
                G5 B5 E6 B5 G5 B5 A5 G5  A5 C6 E6 C6 A5 C6 B5 A5
                A5 C6 A5 F5 A5 C6 F6 -  G5 B5 D6 B5 G5 B5 D6 -
                E6 D6 C6 G5 E5 G5 C6 -  C6 - G5 - E5 - C5 -`) }),
    // 主線一般戰鬥：A 小調 144 BPM，輕快
    battle: makeTrack({ bpm: 124, wave: 'square', drums: 'beat', arp: true,
      chords: 'Am F G Am Am F G E Dm Am F E Dm G Am Am',
      lead: sp(`A4 C5 E5 A5 G5 E5 C5 E5  F5 A5 C6 A5 F5 E5 C5 A4
                G4 B4 D5 G5 F5 D5 B4 D5  E5 - C5 - A4 - - -
                A4 E5 A5 E5 C6 A5 E5 C5  A5 F5 C6 A5 F5 C5 A4 C5
                B4 D5 G5 B5 D6 B5 G5 D5  E5 G#5 B5 G#5 E5 D5 B4 G#4
                D5 F5 A5 F5 D5 F5 A5 D6  C6 A5 E5 A5 C6 B5 A5 E5
                F5 A5 C6 F6 C6 A5 F5 C5  E5 G#5 B5 E6 D6 B5 G#5 E5
                F5 A5 D6 A5 F5 A5 D6 F6  G5 B5 D6 G6 F6 D6 B5 G5
                A5 C6 E6 C6 A5 E5 C5 E5  A4 - E5 - A5 - - -`) }),
    // 主線魔王戰：D 小調 152 BPM，緊張；A 段壓著打、B 段往上衝
    boss: makeTrack({ bpm: 132, wave: 'square', drums: 'beat', arp: false, minor: true, tonic: 62,
      chords: 'Dm Dm A# A Dm Gm A# A A# A Dm Dm Gm A# A A',
      bars: ['0 - 0 1 0 - 2 1', '0 - 0 1 0 - 2 1', '2 - 2 3 2 - 4 3', '2 - 2 3 2 - 4 3',
        '0 - 0 1 0 - 2 1', '0 - 2 - 4 - 7 -', '7 - 5 4 5 - 4 2', '4 - 2 - 0 - - -',
        '7 - 7 9 7 - 5 4', '7 - 5 7 9 - 7 5', '9 7 5 4 2 4 5 7', '7 - 4 - 2 - 0 -',
        '7 - 7 9 7 - 5 4', '9 - 7 - 5 - 4 -', '7 9 7 5 7 9 7 5', '9 - - - 7 - - -'] }),
    // 迷宮第 1 幕：E 小調 132 BPM
    maze1: makeTrack({ bpm: 114, wave: 'square', drums: 'beat', arp: true, minor: true, tonic: 64,
      chords: 'Em Em C D Em Bm C D C D Em Bm Am C D B',
      bars: ['4 - 2 3 4 - 2 0', '2 - 0 1 2 - 4 -', '4 - 2 3 4 - 2 0', '7 - 5 4 2 - 4 -',
        '4 - 2 3 4 5 7 -', '2 - 0 1 2 - 4 -', '7 - 9 7 5 - 4 2', '2 1 0 - 0 - - -',
        '7 - 5 7 9 - 7 5', '4 - 5 4 2 - 4 -', '7 - 5 7 9 - 7 5', '7 9 7 5 4 5 7 -',
        '9 7 5 7 9 - 7 -', '9 - 7 - 4 - 2 -', '7 5 4 5 7 9 7 5', '4 - 2 - 0 - - -'] }),
    // 迷宮第 2 幕：F# 小調 140 BPM
    maze2: makeTrack({ bpm: 120, wave: 'square', drums: 'beat', arp: true, minor: true, tonic: 66,
      chords: 'F#m F#m D E F#m C#m D E D E F#m C#m Bm D E C#',
      bars: ['0 - 2 - 4 3 2 -', '4 - 5 4 2 - 0 -', '0 - 2 - 4 3 2 -', '2 - 4 - 2 1 0 -',
        '0 2 4 - 7 - 4 2', '4 - 5 4 2 - 0 -', '4 - 7 - 9 7 5 -', '4 2 1 0 - - - -',
        '7 - 7 5 4 - 5 7', '9 - 7 - 5 4 5 -', '7 - 7 5 4 - 5 7', '9 7 9 7 5 - 4 -',
        '5 7 9 7 5 4 2 4', '9 - - 7 - 5 - 4', '7 5 7 9 7 5 4 5', '7 - - - 4 - - -'] }),
    // 迷宮第 3 幕：B 小調 148 BPM
    maze3: makeTrack({ bpm: 128, wave: 'square', drums: 'beat', arp: true, minor: true, tonic: 59,
      chords: 'Bm Bm G A Bm F#m G A G A Bm F#m Em G A F#',
      bars: ['0 0 2 0 4 - 2 -', '4 4 5 4 2 - 0 -', '0 0 2 0 4 - 2 -', '4 5 4 2 4 5 7 -',
        '7 7 5 7 9 - 7 -', '4 4 5 4 2 - 0 -', '9 7 5 7 4 2 0 2', '0 - - 2 0 - - -',
        '9 - 9 7 5 - 7 -', '7 - 5 4 2 - 4 -', '9 - 9 7 5 - 7 -', '7 5 4 2 4 5 7 9',
        '9 9 7 9 7 5 4 2', '9 - 7 - 5 - 4 -', '7 7 5 7 9 9 7 5', '4 - - 2 - - 0 -'] }),
    // 迷宮精英怪、幕王：G 小調 138 BPM，鼓更多、音色更厚
    elite: makeTrack({ bpm: 118, wave: 'sawtooth', drums: 'heavy', arp: false, minor: true, tonic: 55, vol: 0.14,
      chords: 'Gm Gm D# D Gm Cm D# D D# D# Cm Cm Gm D# D D',
      bars: ['0 - 0 - 2 - 4 -', '4 - 2 - 0 - 2 -', '0 - 0 - 2 - 4 -', '4 - 5 - 7 - 5 4',
        '0 0 - 0 2 - 4 2', '4 - 2 - 0 - 2 -', '7 - 5 - 4 - 2 -', '2 1 0 - - - - -',
        '7 - - 7 9 - 7 5', '9 - 7 - 5 - 7 -', '7 - - 7 9 - 7 5', '7 5 4 2 0 2 4 5',
        '9 - 9 7 5 - 7 -', '9 - 7 - 5 - 7 -', '7 9 7 5 4 5 7 9', '7 - - - 4 - - -'] }),
    // 迷宮選路、商店、休息站、事件：G 大調 90 BPM，輕鬆
    rest: makeTrack({ bpm: 78, wave: 'triangle', drums: 'soft', arp: true, minor: false, tonic: 67,
      chords: 'G Em C D G Em Am D C D Bm Em C D G G',
      bars: ['4 - 2 - 4 5 4 2', '2 - 0 - 2 - - -', '4 - 2 - 4 5 4 2', '5 - 4 - 2 - 0 -',
        '4 - 7 - 5 4 2 -', '2 - 0 - 2 - - -', '7 - 5 4 5 - 4 2', '2 - 0 - - - - -',
        '7 - 7 - 7 5 4 -', '5 - 4 - 2 - 4 -', '7 - 7 - 7 5 4 -', '7 - 5 - 4 - 2 -',
        '7 - 5 - 7 - 7 5', '7 - 5 4 5 - 7 -', '7 5 4 2 4 5 7 -', '4 - 2 - 0 - - -'] }),
    // 魔王結局、通關結算：D 大調 120 BPM，明亮，播一遍就停
    ending: makeTrack({ bpm: 104, wave: 'square', drums: 'beat', arp: true, minor: false, tonic: 62, loop: false,
      chords: 'D A Bm G D G A A D A Bm F#m G D A D',
      bars: ['4 - 2 - 4 5 7 -', '9 - 7 - 5 - 4 -', '4 - 2 - 4 5 7 -', '5 - 4 2 0 - 2 -',
        '7 - 5 - 7 - 9 -', '9 - 7 - 5 - 4 -', '9 7 5 7 9 - 7 -', '9 - - - 7 - - -',
        '7 - 9 7 5 - 7 -', '9 - 7 - 5 - 4 -', '7 - 9 7 5 - 7 -', '9 7 5 4 2 4 5 7',
        '9 - 9 7 9 - 7 -', '7 - 5 - 4 - 2 -', '9 7 9 7 5 7 9 -', '7 - - - - - - -'] }),
    // ===== 過場專用（2026-12-01 煦恩：一首背景音樂用到底沒感覺，每段過場要有自己的音樂）=====
    // 每段過場現在該放哪首：各場景檔的 music、intro.js 的 MUSIC；main.js 的 homeFrame 每一格跟著換
    // 開場故事：平凡的小鎮，像繪本一樣一蹦一蹦
    story: makeTrack({ gain: 1.4, bpm: 108, wave: 'triangle', drums: 'none', bass: 'oompah', len: 0.55, bell: true, tonic: 72,
      chords: 'C C F C G G C G F F C Am Dm G C C',
      bars: ['0 - 2 - 4 - 2 -', '7 - 4 - 2 - - -', '0 - 2 - 4 - 5 -', '4 - 2 - 0 - - -', '0 - 2 - 4 2 0 -', '4 - 6 - 4 - - -', '4 2 0 2 4 - 7 -', '4 - 2 - 0 - - -',
        '2 - 4 - 2 - 0 -', '5 4 2 4 5 - - -', '7 - 4 - 2 - 4 -', '4 - 2 - 0 - - -', '0 2 4 2 5 4 2 0', '4 - 2 - 1 - 0 -', '4 - 7 - 4 - 2 -', '0 - 0 - 0 - - -'] }),
    // 噴嚏、亂碼飄滿天：半音滑來滑去，怪怪的、好笑
    weird: makeTrack({ gain: 1.4, bpm: 100, wave: 'square', drums: 'tick', bass: 'oompah', len: 0.4, wobble: 25, vol: 0.16, tonic: 69,
      chords: 'Am G#m Am G#m Dm C#m E E Am G#m F E Dm C#m E E',
      bars: ['0 - 2 - 0 - - 2', '0 - 2 - 0 - - -', '4 - 2 - 0 2 4 -', '4 - 2 - 0 - - -', '0 - 0 2 4 - 2 -', '0 - 0 2 4 - 2 -', '4 3 2 1 0 - - -', '0 - - 0 - - 0 -',
        '7 - 4 - 7 - 4 -', '7 - 4 - 7 - - -', '4 - 2 - 0 - 2 -', '4 - 2 - 0 - - -', '0 2 4 2 0 2 4 2', '0 2 4 2 0 - - -', '7 6 5 4 3 2 1 0', '0 - 0 - - - - -'] }),
    // 裂縫打開、好暗逃跑：低音拖長、心跳，不安
    rift: makeTrack({ bpm: 92, wave: 'sawtooth', drums: 'heart', bass: 'drone', len: 1.6, pad: true, vol: 0.1, tonic: 50,
      chords: 'Dm Dm C#m C#m Dm Dm A# A Dm Dm C#m C#m Gm G#m A A',
      bars: ['0 - - - 1 - 0 -', '2 - - - 1 - 0 -', '0 - - - 1 - 0 -', '2 - - - 4 - - -', '4 - - 3 2 - 1 -', '0 - 1 - 2 - 4 -', '4 - - - 2 - 4 -', '7 - - - 5 - 4 -',
        '7 - - 5 7 - 5 -', '4 - 5 - 7 - - -', '7 - - 5 7 - 5 -', '4 - 2 - 4 - - -', '0 - 2 - 4 - 5 -', '0 - 2 - 4 - 5 -', '0 2 4 5 7 5 4 2', '7 - - - 7 - - -'] }),
    // 彈彈：跳來跳去的電子小精靈
    dan: makeTrack({ gain: 1.5, bpm: 126, wave: 'square', drums: 'tick', bass: 'oompah', len: 0.45, vol: 0.15, tonic: 77,
      chords: 'F F A# C F Dm Gm C A# C Am Dm Gm C F F',
      bars: ['0 - 4 - 2 - 4 -', '7 - - 4 - - - -', '0 - 4 - 2 - 4 -', '5 - - 4 - - - -', '0 2 4 - 4 2 0 -', '4 - 2 - 0 - - -', '0 - 2 - 4 - 5 -', '4 - - 2 0 - - -',
        '4 - 4 2 4 - 7 -', '4 - 4 2 4 - - -', '2 - 4 - 2 - 0 -', '4 2 0 - 0 2 4 -', '0 0 2 2 4 4 5 -', '7 - 5 - 4 - 2 -', '0 - 4 - 7 - 4 -', '0 - - 0 - - - -'] }),
    // 修復師登場、出發：小小的英雄進行曲
    quest: makeTrack({ bpm: 120, wave: 'square', drums: 'march', bass: 'run', vol: 0.17, pad: true, tonic: 67,
      chords: 'G G C D Em C Am D G D Em Bm C G D D',
      bars: ['0 - - 0 4 - - -', '7 - - 5 4 - 2 -', '0 - 2 - 4 - 7 -', '4 - - 2 4 - - -', '0 - - 0 4 - - -', '7 - 5 - 4 - 2 -', '4 - 5 - 7 - 5 -', '4 - - - - - - -',
        '7 - - 7 9 - 7 -', '4 - 5 - 7 - - -', '7 - - 7 5 - 4 -', '2 - 4 - 2 - - -', '4 - 5 - 7 - 9 -', '7 - 5 - 4 - 2 -', '0 - 2 - 4 - 5 -', '7 - - - - - - -'] }),
    // 新角色探頭：躡手躡腳
    peek: makeTrack({ gain: 1.7, bpm: 88, wave: 'triangle', drums: 'tick', bass: 'pluck', len: 0.4, vol: 0.34, tonic: 64,
      chords: 'Em Em Am Em Em Em C B Am Am Em C Am B Em Em',
      bars: ['0 - 2 - 4 - 2 -', '0 - - - - - 0 2', '0 - 2 - 4 - 2 -', '0 - - - - - - -', '4 - 5 - 4 - 2 -', '0 - - 2 - - 4 -', '4 - 2 - 0 - - -', '4 - - 5 - - 4 -',
        '7 - 4 - 2 - 4 -', '0 - - - 0 2 4 -', '7 - 4 - 2 - 4 -', '0 - - - - - - -', '0 - 1 - 2 - 4 -', '5 - 4 - 2 - 0 -', '4 - - 2 - - 0 -', '0 - - - 0 - - -'] }),
    // 新角色加入：熱鬧的歡迎
    join: makeTrack({ bpm: 132, wave: 'square', drums: 'beat', bass: 'run', arp: true, vol: 0.17, tonic: 69,
      chords: 'A E F#m D A E D E D A Bm F#m D E A A',
      bars: ['0 2 4 - 7 - 4 -', '4 - 5 4 2 - 0 -', '2 - 4 - 7 - - -', '4 - 2 - 0 - 2 -', '0 2 4 - 7 - 9 -', '7 - 5 - 4 - - -', '4 4 5 5 7 - 5 -', '4 - - 4 - - - -',
        '7 - 9 7 5 - 4 -', '7 - 4 - 2 - 4 -', '5 - 7 5 4 - 2 -', '4 - 2 - 0 - - -', '4 - 5 - 7 - 9 -', '7 - 9 - 7 - 5 -', '7 4 7 4 9 - 7 -', '7 - - 7 - - - -'] }),
    // 亂碼之王發狂：沉重、走音
    king: makeTrack({ bpm: 104, wave: 'sawtooth', drums: 'heavy', bass: 'drone', wobble: 35, vol: 0.11, tonic: 59,
      chords: 'Bm Bm C C Bm Bm F#m F# Bm Bm C C Gm G#m F# F#',
      bars: ['0 - 0 - 0 - 1 0', '- - 2 - 1 - 0 -', '0 - 0 - 0 - 1 0', '- - 4 - 2 - 0 -', '0 0 - 0 2 - 1 -', '0 0 - 0 4 - 2 -', '7 - - 5 4 - - 2', '4 - 2 - 4 - - -',
        '7 - 7 - 5 - 7 -', '4 - 2 - 4 - - -', '7 - 7 - 5 - 7 -', '9 - 7 - 5 - - -', '0 2 4 2 0 2 4 2', '0 2 4 2 0 2 4 2', '7 5 4 2 7 5 4 2', '4 - - - - - - -'] }),
    // 亂碼之王講出害怕安靜：音樂盒，慢、留白
    lonely: makeTrack({ bpm: 58, wave: 'sine', drums: 'none', bass: 'long', bell: true, len: 2.2, vol: 0.34, tonic: 69,
      chords: 'Am Am F F C C Em Em Dm Am F E Am F E Am',
      bars: ['4 - - 2 0 - - -', '2 - 4 - 2 - - -', '4 - - 2 0 - - -', '2 - 4 - 5 - - -', '4 - - 2 4 - - -', '7 - 4 - 2 - - -', '4 - - 2 0 - - -', '2 - 0 - 0 - - -',
        '2 - 4 - 7 - - -', '4 - - 2 0 - - -', '4 - 5 - 4 - 2 -', '4 - - 2 4 - - -', '7 - - 4 2 - - -', '5 - 4 - 2 - - -', '4 - 2 - 0 - - -', '0 - - - 0 - - -'] }),
    // 有人陪、瞌睡王睡著：搖籃曲（E1 最後和 E2 深夜同一首，讓人記得是牠）
    lull: makeTrack({ bpm: 72, wave: 'triangle', drums: 'none', bass: 'long', bell: true, pad: true, arp: true, len: 1.6, vol: 0.28, tonic: 65,
      chords: 'F F A# F Dm Am Gm C F F A# F Gm C F F',
      bars: ['2 - 2 4 - - 2 -', '2 - 4 - 7 - 5 -', '4 - 2 - 4 - - -', '2 - - 0 0 - - -', '2 - 2 4 - - 2 -', '4 - 2 - 0 - - -', '2 - 4 - 5 - 4 -', '2 - - 1 0 - - -',
        '7 - - 7 5 - 4 -', '7 - - 4 2 - - -', '4 - 5 - 7 - 5 -', '4 - - 2 4 - - -', '4 - 2 - 4 - 5 -', '4 - 2 - 1 - - -', '2 - 4 - 2 - 0 -', '0 - - - 0 - - -'] }),
    // 小鎮天亮：越來越亮、整個鎮都醒了
    dawn: makeTrack({ bpm: 96, wave: 'triangle', drums: 'march', bass: 'run', bell: true, pad: true, arp: true, len: 1.2, vol: 0.36, tonic: 74,
      chords: 'D A Bm F#m G D Em A D A Bm G Em A D D',
      bars: ['0 - 2 - 4 - 7 -', '4 - - 5 4 - 2 -', '2 - 4 - 7 - 4 -', '2 - - 4 2 - - -', '4 - 5 - 7 - 9 -', '7 - - 5 4 - - -', '2 - 4 - 5 - 4 -', '4 - - 5 7 - - -',
        '7 - 7 - 9 - 7 -', '7 - 5 - 4 - 5 -', '7 - 7 - 9 - 7 -', '9 - 7 - 4 - - -', '4 - 5 - 7 - 5 -', '4 - 5 - 6 - 7 -', '7 - 4 - 7 - 9 -', '7 - - - 7 - - -'] }),
  };

  function freq(n) {
    const m = /^([A-G]#?)(\d)$/.exec(n);
    if (!m) return 0;
    const midi = (+m[2] + 1) * 12 + NOTE[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  const mfreq = m => 440 * Math.pow(2, (m - 69) / 12);

  function voice(type, f, t, dur, vol, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || bus || musicGain);
    o.start(t); o.stop(t + dur + 0.02);
    return o;
  }
  // 長音墊底：慢慢進來、慢慢出去
  function padv(f, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || musicGain); o.start(t); o.stop(t + dur + 0.02);
  }

  let hatBuf = null;
  function hat(t, vol, dest) {
    if (!hatBuf) {
      const len = Math.floor(ctx.sampleRate * 0.04);
      hatBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = hatBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const s = ctx.createBufferSource(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    s.buffer = hatBuf; fl.type = 'highpass'; fl.frequency.value = 6000;
    g.gain.setValueAtTime(vol, t);
    s.connect(fl); fl.connect(g); g.connect(dest || bus || musicGain); s.start(t);
  }
  function kick(t, vol, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol || 0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g); g.connect(dest || bus || musicGain); o.start(t); o.stop(t + 0.17);
  }
  function snare(t, vol) {
    const b = noiseBuf(0.12);
    const s = ctx.createBufferSource(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = 1800;
    g.gain.setValueAtTime(vol, t);
    s.connect(fl); fl.connect(g); g.connect(bus || musicGain); s.start(t);
    voice('triangle', 190, t, 0.08, vol * 0.5);
  }

  // 緊張層：高八度旋律疊音、加密的 hat、多一個底鼓。放在獨立的音量節點上，開關都用漸變（約 0.5 秒）。
  let want = null, track = null, step = 0, nextT = 0, timer = null, ended = false;
  let bus = null;   // 現在這首的音量節點；換曲時舊的慢慢淡出、新的另開一個
  // 12/2 煦恩：換曲太突然。舊曲約 1.2 秒漸弱，新曲在 1 秒後才進、再用 0.6 秒漸強，中間有一口氣的空檔
  const FADE = 1.2, GAP = 1.0, FADEIN = 0.6;
  let gapNow = 0;
  function newBus() {
    const t = ctx.currentTime;
    if (bus) { const b = bus; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.setTargetAtTime(0, t, FADE / 4); setTimeout(() => { try { b.disconnect(); } catch (e) { /* 沒關係 */ } }, 4000); }
    const g = (TRACKS[track] && TRACKS[track].gain) || 1, at = t + gapNow;
    bus = ctx.createGain(); bus.gain.setValueAtTime(0.0001, t); bus.gain.setValueAtTime(0.0001, at); bus.gain.linearRampToValueAtTime(g, at + FADEIN); bus.connect(musicGain);
  }
  let intense = false, ig = null, layerUntil = 0;
  function setIntensity(v) {
    v = !!v;
    if (v === intense) return;
    intense = v;
    if (!ctx || !ig) return;
    ig.gain.cancelScheduledValues(ctx.currentTime);
    ig.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, v ? 0.08 : 0.17);
    layerUntil = ctx.currentTime + 0.6;
  }

  function schedule() {
    if (!musicOn || !ctx || ctx.state !== 'running') return;
    if (!ig) { ig = ctx.createGain(); ig.gain.value = intense ? 1 : 0; ig.connect(musicGain); }
    if (track !== want) { gapNow = track && want ? GAP : 0.08; track = want; step = 0; ended = false; newBus(); nextT = ctx.currentTime + gapNow; }
    if (!track || ended) return;
    const T = TRACKS[track], len = T.lead.length, dur = 60 / T.bpm / 2;
    const fight = T.drums === 'beat' || T.drums === 'heavy', bass = T.bass || (fight ? 'run' : 'long'), len8 = T.len || 0.9, lv = T.vol || (T.wave === 'square' ? 0.22 : 0.4);
    while (nextT < ctx.currentTime + 0.15) {
      const bar = Math.floor(step / 8), pos = step % 8;
      const c = parseChord(T.chords[bar]), l = T.lead[step];
      const layer = intense || nextT < layerUntil;
      if (l !== '-') {
        const f = freq(l);
        const o = voice(T.wave, f, nextT, dur * len8, lv);
        if (T.wobble) { o.detune.setValueAtTime(step % 2 ? T.wobble : -T.wobble, nextT); o.detune.linearRampToValueAtTime(step % 2 ? -T.wobble : T.wobble, nextT + dur * len8); }   // 走音
        if (T.bell) voice('sine', f * 2, nextT, dur * Math.max(1.5, len8 * 1.4), lv * 0.3);   // 音樂盒的餘音
        if (layer) voice(T.wave, f * 2, nextT, dur * 0.9, 0.08, ig);
      }
      // 低音：戰鬥類跑動（低八度、高八度交替），小鎮類每小節一個長音
      const root = 36 + c.pc;
      if (bass === 'run') voice('triangle', mfreq(root + (pos % 2 ? 12 : 0)), nextT, dur * 0.95, 0.55);
      else if (bass === 'long') { if (pos === 0) voice('triangle', mfreq(root), nextT, dur * 6.5, 0.5); }
      else if (bass === 'pluck') { if (pos === 0 || pos === 6) voice('triangle', mfreq(root + 12), nextT, dur * 0.8, 0.5); }
      else if (bass === 'drone') { if (pos === 0) { voice('sawtooth', mfreq(root), nextT, dur * 8, 0.24); voice('triangle', mfreq(root + 12), nextT, dur * 8, 0.3); } }
      else if (bass === 'oompah' && pos % 2 === 0) {   // 一拍低音、一拍和弦
        if (pos % 4 === 0) voice('triangle', mfreq(root + (pos ? 19 : 12)), nextT, dur * 1.1, 0.5);
        else [c.minor ? 3 : 4, 7].forEach(k => voice('triangle', mfreq(root + 24 + k), nextT, dur * 0.6, 0.2));
      }
      if (T.pad && pos === 0) [0, c.minor ? 3 : 4, 7].forEach(k => padv(mfreq(root + 12 + (c.pc >= 7 ? 0 : 12) + k), nextT, dur * 8.4, 0.11));
      // 琶音層：和弦音 [0,1,2,1] 順序，sine 八分音符
      if (T.arp) {
        const ar = 60 + (c.pc >= 7 ? c.pc - 12 : c.pc), tri = [0, c.minor ? 3 : 4, 7];
        voice('sine', mfreq(ar + tri[[0, 1, 2, 1][step % 4]]), nextT, dur * 0.9, 0.18);
      }
      // 鼓：每小節不完全一樣（每 4 小節最後一小節後半有過門，每 8 小節開頭有重音）
      if (fight) {
        const fill = bar % 4 === 3 && pos >= 6;
        if (pos % 2 === 0) kick(nextT);
        if (pos === 2 || pos === 6 || fill) snare(nextT, 0.3);
        if (T.drums === 'heavy') {
          if (pos === 7 || pos === 3 && bar % 2) kick(nextT, 0.6);
          if (pos === 5 && bar % 2) snare(nextT, 0.16);
        }
        hat(nextT, pos === 0 && bar % 8 === 0 ? 0.3 : pos % 2 ? 0.12 : 0.2);
        if (layer) {
          hat(nextT + dur / 2, 0.1, ig);
          if (pos % 4 === 2) kick(nextT, 0.55, ig);
        }
      } else if (T.drums === 'heart') {   // 心跳：咚咚——
        if (pos === 0 || pos === 1) kick(nextT, pos ? 0.45 : 0.75);
      } else if (T.drums === 'march') {   // 進行曲：輕輕的小鼓
        if (pos % 4 === 0) kick(nextT, 0.5);
        if (pos === 2 || pos === 6 || (pos === 7 && bar % 2)) snare(nextT, 0.13);
        if (pos % 2) hat(nextT, 0.06);
      } else if (T.drums === 'tick') {
        if (pos % 4 === 2) hat(nextT, 0.12);
        if (pos === 7 && bar % 2) hat(nextT, 0.07);
      } else if (T.drums === 'soft') {
        if (pos === 2 || pos === 6) hat(nextT, 0.08);
        if (layer && pos % 4 === 0) kick(nextT, 0.5, ig);
        if (layer) hat(nextT + dur / 2, 0.06, ig);
      }
      step++;
      if (step >= len) { if (T.loop) step = 0; else { ended = true; break; } }
      nextT += dur;
    }
  }

  // 換曲：TRACKS 裡的曲名；null 停止（例如結果畫面讓勝利音效被聽清楚）。同一首重複叫不會從頭重播。
  function music(name) {
    want = name || null;
    if (!timer && typeof setInterval !== 'undefined') timer = setInterval(schedule, 25);
  }

  function setMusic(v) {
    musicOn = !!v;
    try { root.localStorage.setItem(MKEY, musicOn ? 'on' : 'off'); } catch (e) { /* 沒關係 */ }
    if (musicOn) { ensure(); track = null; } // 重新從頭播
  }

  // 第一次點畫面就把聲音叫醒（iPhone 需要）；切到別的 App 時把聲音暫停
  if (typeof document !== 'undefined') {
    // iPhone 靜音開關：把網頁音訊改成「播放」類別，側邊開關打開時也能出聲（iOS 16.4 以上）
    let silent = null;
    const unmute = () => {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 沒有就算了 */ }
      if (silent) return;
      try { // 舊版 iOS：放一段無聲的 <audio>，同樣會切到播放類別
        silent = document.createElement('audio');
        silent.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
        silent.loop = true; silent.setAttribute('playsinline', ''); silent.volume = 0.01;
        silent.play().catch(() => { silent = null; });
      } catch (e) { silent = null; }
    };
    // 前兩次「放開手指」：切到播放類別之後，再把曲子從頭排一次（跟手動關開音樂鈕同一招）
    let kicks = 0;
    const wake = e => {
      if (!(on || musicOn)) return;
      ensure(); unmute();
      if (musicOn && kicks < 2 && (e.type === 'touchend' || e.type === 'click' || e.type === 'keydown')) { kicks++; track = null; }
    };
    // iPhone 只認「放開手指」那一刻（touchend／click）才算使用者操作，pointerdown 不夠，所以全部都掛
    ['pointerdown', 'pointerup', 'touchend', 'click'].forEach(t => document.addEventListener(t, wake, { passive: true }));
    document.addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else if (on || musicOn) { ctx.resume(); track = null; }
    });
  }

  root.Sound = { play, setOn, isOn: () => on, music, setMusic, isMusicOn: () => musicOn, setIntensity, intensity: () => intense, current: () => want, freq, TRACKS };
})(typeof window !== 'undefined' ? window : globalThis);
