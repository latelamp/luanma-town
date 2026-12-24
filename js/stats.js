// 匿名遊玩統計（2026-12-23）：看玩家走到哪一步離開、隔天有沒有回來。規劃與看法見 ../玩家統計計畫.md
// - 走「回報問題」同一張 Google 表單，類型固定寫「統計」；一次遊玩送一到數列，整理時每個 sid 只取 seq 最大那列。
// - 只記隨機代號、進度、時間、裝置種類；不記名字、email、位置、玩家打的字。設定可以關掉。
// - 只在公開網址送出；本機、除錯網址（?debug）、內嵌預覽都不送。
(function (root) {
  'use strict';
  const KEY = 'lmtown.stats.v1', GAP = 30 * 60e3, IDLE = 60e3, TICK = 5, MAX_SEND = 60;
  // 步驟（順序＝漏斗）：0 打開、1 按開始、2 看到第一張盤面、3 填對第一格、4 教學完成、5 修好第一間店、6 出發打第一局、7 打完第一局、8 開第二局
  const STEPS = ['open', 'start', 'board', 'cell', 'tut', 'shop', 'go1', 'run1', 'run2'];

  const sourceOf = host => host === 'latelamp.github.io' ? 'github' : /(^|\.)(itch\.io|itch\.zone|hwcdn\.net)$/.test(host) ? 'itch' : '';
  const dayStr = ms => { const d = new Date(ms); return '' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };   // 玩家當地的日期
  const dayNum = s => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) / 864e5;
  const rid = n => { let s = ''; while (s.length < n) s += Math.floor(Math.random() * 36).toString(36); return s; };

  // o：{ store, now(), source, device, lang, send(text, detail) → 真假, hadSave }；測試時全部換成假的
  function create(o) {
    let st = null;
    const read = () => { try { return JSON.parse(o.store.getItem(KEY) || 'null'); } catch (e) { return null; } };
    const write = () => { try { o.store.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } };
    st = read();
    const now = o.now();
    if (!st || !st.pid) st = { pid: 'p' + rid(11), first: dayStr(now), old: o.hadSave ? 1 : 0, visits: 0, runs: 0, goes: 0, steps: '000000000', off: o.optOut ? 1 : 0, s: null };
    // 30 分鐘內重新載入（例如切換語言）算同一次遊玩
    // 分頁留著、隔天切回來也要算新的一次，所以載入和每次動作都檢查
    const roll = now => { if (st.s && now - st.s.last <= GAP) return; st.visits++; st.s = { id: 's' + rid(8), seq: 0, day: dayNum(dayStr(now)) - dayNum(st.first), sec: 0, cell: '', runs: 0, best: 0, after: '', log: [], last: now }; };
    if (!st.off || !st.s) roll(now);
    if (!st.off) st.s.last = now;
    let dirty = true;
    const kept = write();   // 瀏覽器不給存就不送：每次都像新玩家，會弄髒回來率
    const wake = () => { if (st.off) return; roll(o.now()); touch(); };   // 切回遊戲時
    const touch = () => { st.s.last = o.now(); dirty = true; write(); };
    function mark(name) {
      const i = STEPS.indexOf(name);
      if (st.off || i < 0 || st.steps[i] === '1') return;
      roll(o.now());
      st.steps = st.steps.slice(0, i) + '1' + st.steps.slice(i + 1);
      if (name === 'cell') st.s.cell = st.s.sec;
      touch();
    }
    function runStart() { if (st.off) return; roll(o.now()); st.goes++; st.s.after = 'playing'; touch(); mark(st.goes > 1 ? 'run2' : 'go1'); }
    // r：{ diff, wave, t, wrong, quit, door }
    function runEnd(r) {
      if (st.off) return;
      roll(o.now()); st.runs++; st.s.runs++; st.s.best = Math.max(st.s.best, r.wave || 0); st.s.after = 'result';
      st.s.log.push(`${r.door ? '門' : r.diff}/${r.wave || 0}波/${Math.round(r.t || 0)}秒/錯${r.wrong || 0}${r.quit ? '/中途退出' : ''}`);
      if (st.s.log.length > 20) st.s.log.shift();
      touch(); mark('run1');
    }
    function after(what) { if (st.off) return; roll(o.now()); st.s.after = what; touch(); }   // 結算後做了什麼：again 再一局、town 回小鎮；停在 result＝看完結算就離開、停在 playing＝打到一半離開
    function tick(sec) { if (st.off) return; roll(o.now()); st.s.sec += sec; touch(); }
    // 欄位順序固定，試算表用 SPLIT 拆；要加欄位只能加在最後面
    const line = () => ['v1', st.pid, st.s.id, st.s.seq, st.first, st.s.day, st.visits, o.source, o.lang, o.device, st.s.sec, st.steps.replace(/^0/, '1'), st.s.cell === '' ? '-' : st.s.cell, st.s.runs, st.s.best, st.s.after || '-', st.runs, st.old].map(x => String(x).replace(/[|\n]/g, ' ')).join('|');
    function flush() {
      if (st.off || !kept || !o.source || !dirty || st.s.seq >= MAX_SEND) return false;
      st.s.seq++;
      if (!o.send(line(), st.s.log.join('\n') || '這次沒有打完一局')) { st.s.seq--; write(); return false; }
      dirty = false; write(); return true;
    }
    const isOn = () => !st.off;
    function setOn(on) { st.off = on ? 0 : 1; write(); }
    return { wake, mark, runStart, runEnd, after, tick, flush, line, isOn, setOn, get state() { return st; } };
  }

  const none = { wake() {}, mark() {}, runStart() {}, runEnd() {}, after() {}, tick() {}, flush() { return false; }, isOn: () => false, setOn() {}, off: true };
  let api = none;
  if (root.document && root.location && !/[?&]debug\b/.test(root.location.search)) {
    try {
      const C = root.Report.CONFIG;
      const send = (text, detail) => {
        const f = new FormData(), e = C.entries;
        f.append(e.kind, '統計'); f.append(e.text, text); f.append(e.info, detail); f.append(e.build, C.build);
        // keepalive：離開畫面時也會送完；omit：不帶玩家的 Google cookie（sendBeacon 會帶，所以不用）
        if (!('keepalive' in Request.prototype)) return false;
        fetch(C.form, { method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, body: f }).catch(() => {});
        return true;
      };
      const ua = navigator.userAgent || '';
      api = create({
        store: root.localStorage, now: () => Date.now(), source: sourceOf(root.location.hostname), send,
        hadSave: !!root.localStorage.getItem(C.saveKey), optOut: navigator.globalPrivacyControl === true,
        lang: document.documentElement.lang || '-',
        device: /iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'other',
      });
      let input = Date.now();
      ['pointerdown', 'keydown'].forEach(k => root.addEventListener(k, () => { input = Date.now(); }, { capture: true, passive: true }));
      setInterval(() => { if (!document.hidden && Date.now() - input < IDLE) api.tick(TICK); }, TICK * 1000);   // 放著不動超過一分鐘不算
      document.addEventListener('visibilitychange', () => { if (document.hidden) api.flush(); else api.wake(); });
      root.addEventListener('pagehide', () => api.flush());
    } catch (err) { api = none; }   // 統計壞掉不能影響遊戲
  }
  root.Stats = Object.assign(api, { create, sourceOf, STEPS });
})(typeof window !== 'undefined' ? window : globalThis);
