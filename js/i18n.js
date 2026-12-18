// 多語言：畫面上的字都用代號跟語言檔（lang/*.js）拿。要在其他遊戲程式之前載入。
// T(代號, 要代換的值)：目前語言沒有就退回繁中，繁中也沒有就回傳代號並在 console 警告。
// 多數字在程式載入時就取好了，所以切換語言後要重新整理頁面（I18N.set 會做）。
(function (root) {
  'use strict';
  const BASE = 'zh-Hant';
  // 12/4 第 3 步：玩家在設定選過就用那個；沒選過看手機語言，中文（含簡體，等簡中版做好再分）用繁中，其他用英文
  const LANGS = ['zh-Hant', 'en'];
  const pickLang = () => {
    try { const s = root.localStorage && root.localStorage.getItem('lmtown.lang'); if (LANGS.includes(s)) return s; } catch (e) { /* 沒關係 */ }
    const nav = root.navigator && (root.navigator.languages || [root.navigator.language]);
    if (!nav || !nav[0]) return BASE;
    return /^zh/i.test(nav[0]) ? 'zh-Hant' : 'en';
  };
  const I18N = { lang: pickLang(), LANGS };
  // 換語言：記下來後重新整理（多數字在載入時就取好了）
  I18N.set = function (lang) { try { root.localStorage.setItem('lmtown.lang', lang); } catch (e) { /* 沒關係 */ } root.location.reload(); };
  I18N.next = () => LANGS[(LANGS.indexOf(I18N.lang) + 1) % LANGS.length];
  if (root.document && root.document.documentElement) root.document.documentElement.lang = I18N.lang;

  function T(key, vars) {
    const all = root.LANG || {};
    let s = all[I18N.lang] && all[I18N.lang][key];
    if (s === undefined) s = all[BASE] && all[BASE][key];
    if (s === undefined) { console.warn('T() 找不到代號：' + key); return key; }
    if (Array.isArray(s)) return s.map(x => fill(x, vars));
    return fill(s, vars);
  }
  const fill = (s, vars) => vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;

  // HTML 裡的固定文字：data-i18n 換文字、data-i18n-html 換含標籤的內容、data-i18n-attr="屬性:代號" 換屬性
  I18N.apply = function (rootEl) {
    rootEl.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = T(el.getAttribute('data-i18n')); });
    rootEl.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = T(el.getAttribute('data-i18n-html')); });
    rootEl.querySelectorAll('[data-i18n-attr]').forEach(el => {
      el.getAttribute('data-i18n-attr').split(';').forEach(pair => { const [name, key] = pair.split(':'); el.setAttribute(name, T(key)); });
    });
  };

  // 主角名字：存檔裡的預設名字（菲克斯、更舊的小修）當成沒取名，顯示目前語言的名字（英文 Fixel）；自己取過的照舊
  I18N.heroName = n => (n && n !== '菲克斯' && n !== '小修' ? n : T('char.xiu.name'));
  root.I18N = I18N;
  root.T = T;
})(typeof window !== 'undefined' ? window : globalThis);
