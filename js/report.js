// 遊戲內「回報問題」（2026-12-14，參考臉書社團分享：遊戲內建回報＋AI 整理）
// - 設定頁多一個按鈕：玩家選類型、寫一句話，遊戲自動附上版本、進度、裝置、最近的錯誤。
// - 送到 Google 表單（煦恩的帳號，回應進試算表；AI 每週讀一次整理成重點）。
// - 表單還沒設好、或送不出去時：改成「複製回報內容」，讓玩家貼到 LINE。
// - 只收遊戲資料，不收名字、email、位置（iOS 隱私標示用：只有「診斷」類資料）。
// - 不依賴其他程式：試玩單檔可以整段貼進去用，只要改 CONFIG 的 saveKey、build。
(function (root) {
  const CONFIG = {
    build: '1224c',            // 版本代號：跟 index.html 的 ?v= 一起改
    saveKey: 'lmtown.save.v1',      // 回聲試玩單檔是 lmtown.echoTrial.save.v1
    // Google 表單：formResponse 網址＋各欄位的 entry 代號（建立表單後填入；空白就只能複製）
    // 表單「亂碼小鎮 試玩回報」（煦恩的 Google 帳號，12/14 建立）：編輯頁 https://docs.google.com/forms/d/1gq5wujvAsCPbCEZSMCMKGWnGZpJT5mnJcBdUf1BmNBs/edit
    form: 'https://docs.google.com/forms/d/e/1FAIpQLScphmRbG5e5EkmmjI2aP18F0jVBwTGPQYr4HV3v4ze2H4I4YQ/formResponse',
    entries: { kind: 'entry.612018317', text: 'entry.279284091', info: 'entry.1778495091', build: 'entry.185902369' },
  };

  // 最近 5 個程式錯誤（玩家回報卡住時最有用）
  const errors = [];
  const pushErr = s => { errors.push(String(s).slice(0, 200)); if (errors.length > 5) errors.shift(); };
  root.addEventListener && root.addEventListener('error', e => pushErr(`${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}`));
  root.addEventListener && root.addEventListener('unhandledrejection', e => pushErr('promise: ' + (e.reason && e.reason.message || e.reason)));

  function readSave() {
    try { return JSON.parse(localStorage.getItem(CONFIG.saveKey) || 'null'); } catch (err) { return null; }
  }
  function taipeiNow() {
    const d = new Date(Date.now() + 8 * 3600e3);
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
  function device() {
    const ua = navigator.userAgent || '';
    const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : '其他';
    const br = /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : /Firefox/.test(ua) ? 'Firefox' : '其他';
    return `${os}／${br}／${innerWidth}×${innerHeight}`;
  }
  // 回報都從設定打開，所以記「進設定之前」最後在哪個畫面（遊戲切畫面是加 active，main.js show）
  let lastScreen = '?';
  function watchScreens() {
    const mark = () => { const s = document.querySelector('.screen.active'); if (s && s.id !== 'screen-settings') lastScreen = s.id.replace('screen-', ''); };
    mark();
    if (root.MutationObserver) { const mo = new MutationObserver(mark); document.querySelectorAll('.screen').forEach(s => mo.observe(s, { attributes: true, attributeFilter: ['class'] })); }   // 只看各畫面本身，不看戰鬥裡的小動畫
  }
  if (root.document) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchScreens); else watchScreens(); }
  const screenNow = () => lastScreen;
  // 自動附上的資訊（一行一項，AI 整理時好分組）
  // 最高紀錄存的是 { t 秒數, wave 波數, survived }（wave.js）
  const bestOf = b => b && typeof b === 'object' ? `第 ${b.wave || 0} 波（${Math.round(b.t || 0)} 秒）` : (b || 0);
  function info() {
    const g = readSave() || {};
    const w = g.wave || {}, best = w.best || {};
    const lines = [
      `時間：${taipeiNow()}（台北）`,
      `版本：${CONFIG.build}`,
      `裝置：${device()}`,
      `進設定前的畫面：${screenNow()}`,
      `教學進度：${g.tut === undefined ? '?' : g.tut}`,
      `角色：${w.char || '?'}　難度：${w.diff || '?'}`,
      `最高紀錄：簡單 ${bestOf(best.easy)}／普通 ${bestOf(best.normal)}／困難 ${bestOf(best.hard)}`,
      `碎片：${(g.maze && g.maze.shards) || 0}　店：${(g.repaired || []).map(x => x ? '修' : '壞').join('') || '?'}`,
    ];
    if (errors.length) lines.push('最近錯誤：' + errors.join(' ｜ '));
    return lines.join('\n');
  }

  // 玩家看得到的字：語言檔有就用語言檔（report.*），沒有（試玩單檔）用這裡的繁中
  const tx = (k, d) => { const L = root.LANG || {}, lang = root.I18N && root.I18N.lang; return (L[lang] && L[lang]['report.' + k]) || (L['zh-Hant'] && L['zh-Hant']['report.' + k]) || d; };
  // 類型：送出的值固定用繁中（AI 整理好分組），畫面顯示照語言
  const KINDS = [['bug', '卡住、壞掉'], ['hard', '太難或太簡單'], ['confuse', '看不懂'], ['idea', '建議']];
  let box = null;
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  function open() {
    if (box) return;
    box = el('div', 'rp-mask');
    const card = el('div', 'rp-card');
    card.appendChild(el('h3', 'rp-title', tx('title', '回報問題')));
    card.appendChild(el('p', 'rp-hint', tx('hint', '哪裡卡住、哪裡不好玩，跟我們說一聲。')));
    const chips = el('div', 'rp-chips');
    let kind = KINDS[0][1];
    KINDS.forEach(([id, k], i) => {
      const c = el('button', 'rp-chip' + (i === 0 ? ' on' : ''), tx('kind.' + id, k));
      c.type = 'button';
      c.addEventListener('click', () => { kind = k; chips.querySelectorAll('.rp-chip').forEach(x => x.classList.toggle('on', x === c)); });
      chips.appendChild(c);
    });
    card.appendChild(chips);
    const ta = el('textarea', 'rp-text');
    ta.placeholder = tx('placeholder', '例如：第 12 波血掉好快、看不懂鐘錶店在做什麼');
    ta.maxLength = 500;
    card.appendChild(ta);
    const det = el('details', 'rp-info');
    det.appendChild(el('summary', '', tx('infoLabel', '會一起送出的遊戲資料')));
    const pre = el('pre', '', info());
    det.appendChild(pre);
    card.appendChild(det);
    const row = el('div', 'rp-row');
    const cancel = el('button', 'btn btn-sub', tx('cancel', '取消')); cancel.type = 'button';
    const send = el('button', 'btn rp-send', CONFIG.form ? tx('send', '送出') : tx('copy', '複製回報內容')); send.type = 'button';
    row.appendChild(cancel); row.appendChild(send);
    card.appendChild(row);
    const msg = el('p', 'rp-msg', '');
    card.appendChild(msg);
    box.appendChild(card);
    document.body.appendChild(box);
    setTimeout(() => ta.focus(), 50);
    cancel.addEventListener('click', close);
    // 不做「點外面就關」：手機點空白收鍵盤時會把寫好的字一起關掉（12/14 交叉檢查）
    send.addEventListener('click', async () => {
      const text = ta.value.trim();
      if (!text) { msg.textContent = tx('empty', '寫一句話再送出喔'); ta.focus(); return; }
      send.disabled = true;
      const ok = CONFIG.form ? await post(kind, text) : false;
      if (ok) { msg.textContent = tx('thanks', '收到了，謝謝你！'); setTimeout(close, 1200); return; }
      const all = `【亂碼小鎮回報】${kind}\n${text}\n——\n${info()}`;
      const copied = await copy(all);
      msg.textContent = copied ? tx('copied', '已複製，貼到 LINE 傳給我們就好，謝謝！') : tx('copyFail', '複製不了，請截圖這個畫面傳給我們');
      if (!copied) pre.parentNode.open = true;
      send.disabled = false;
    });
  }
  function close() { if (box) { box.remove(); box = null; } }

  async function post(kind, text) {
    try {
      const f = new FormData(), e = CONFIG.entries;
      f.append(e.kind, kind); f.append(e.text, text); f.append(e.info, info()); f.append(e.build, CONFIG.build);
      // Google 表單不給讀回應（no-cors）：沒丟錯誤就當成功
      await fetch(CONFIG.form, { method: 'POST', mode: 'no-cors', body: f });
      return true;
    } catch (err) { return false; }
  }
  async function copy(s) {
    try { await navigator.clipboard.writeText(s); return true; } catch (err) { /* 換舊方法 */ }
    try {
      const t = el('textarea'); t.value = s; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
    } catch (err) { return false; }
  }

  root.Report = { CONFIG, open, close, info, tx };
  // 除錯：?debug&report 打開就跳出回報視窗（截圖檢查用）
  if (root.location && /[?&]debug\b/.test(root.location.search) && /[?&]report\b/.test(root.location.search)) root.addEventListener('load', () => setTimeout(open, 300));
})(typeof window !== 'undefined' ? window : globalThis);
