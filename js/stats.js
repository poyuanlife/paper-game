'use strict';
// 匿名遊玩統計：只記「哪款遊戲、發生什麼事、幾次」，玩完一段時間才一起送出。
// 不送：任何個人資料、裝置編號、照片、分數以外的遊玩內容。分數、時間都先分段（例如「30 秒內」）再送。
// 只有網頁版（poyuanlife.github.io）會送；App 版、本機測試、瀏覽器設定「不要追蹤」、在隱私權政策頁關掉時都不送。
const Stats = (() => {
  const URL_ = 'https://paper-stats.poyuanlife.workers.dev/e';
  const OFF_KEY = 'paper-stats-off', PLAYED_KEY = 'paper-played';
  const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const forced = /[?&]stats=1\b/.test(location.search);   // 本機測試用
  const optedOut = () => { try { return localStorage.getItem(OFF_KEY) === '1'; } catch (e) { return false; } };
  const privacySignal = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  const on = !native && !privacySignal && !optedOut() && (location.hostname === 'poyuanlife.github.io' || forced);

  let buf = {}, nKeys = 0, cur = null;
  const seenErr = new Set();
  function add(g, k, n = 1) {
    if (!on || !n) return;
    const key = g + '|' + k;
    if (!(key in buf)) { buf[key] = 0; nKeys++; }
    buf[key] += Math.round(n);
    if (nKeys >= 80) flush();
  }
  function flush() {
    if (!on || !nKeys) return;
    const body = JSON.stringify({ v: 1, c: buf }); buf = {}; nKeys = 0;
    try { if (navigator.sendBeacon && navigator.sendBeacon(URL_, body)) return; } catch (e) {}
    try { fetch(URL_, { method: 'POST', body, keepalive: true, mode: 'cors' }).catch(() => {}); } catch (e) {}
  }

  // 分段：數字落在哪一段，例如 secBucket(17) → "<20"
  const bucket = (v, edges) => { for (const e of edges) if (v < e) return '<' + e; return edges[edges.length - 1] + '+'; };
  const secB = t => bucket(t, [5, 10, 20, 30, 60, 120, 300, 600]);
  const scoreB = s => s <= 0 ? '0' : bucket(s, [10, 30, 100, 300, 1000, 3000, 10000, 30000]);
  const fpsB = f => bucket(f, [15, 25, 40, 55]);

  // 一局：從倒數結束、開始玩，到輸了／時間到（over）或中途離開（quit）
  function begin(id) {   // id：遊戲代號；有難度的遊戲，簡單／困難會加 _e／_h
    if (cur) end('quit');
    cur = { g: id, t: 0, frames: 0, real: 0 };
    add(id, 'start');
    try {
      const played = JSON.parse(localStorage.getItem(PLAYED_KEY) || '[]');
      if (!played.includes(id)) { played.push(id); localStorage.setItem(PLAYED_KEY, JSON.stringify(played)); add(id, 'first'); }
    } catch (e) {}
  }
  function tick(dt, realDt, playing) {   // 每一格畫面呼叫；playing：真的在玩（不是暫停、不是倒數）
    if (!cur || !playing) return;
    cur.t += dt;
    if (realDt > 0 && realDt < 0.25) { cur.frames++; cur.real += realDt; }   // 切到背景回來那一下不算
  }
  function end(kind, score, isBest) {
    if (!cur) return;
    const { g, t, frames, real } = cur; cur = null;
    add(g, kind); add(g, 'sec', Math.round(t));
    if (kind === 'over') { add(g, 'ot:' + secB(t)); add(g, 'sc:' + scoreB(score || 0)); if (isBest) add(g, 'best'); }
    else add(g, 'qt:' + secB(t));
    if (real > 3) add(g, 'fps:' + fpsB(frames / real));
  }
  function err(e) {
    const msg = String(e && (e.message || e.reason && e.reason.message || e.reason) || e || '?')
      .replace(/https?:\/\/\S+/g, '').replace(/\d+/g, '#').replace(/[^\x20-\x7e]/g, '?').trim().slice(0, 70) || '?';
    const g = cur ? cur.g : (typeof App !== 'undefined' && App.game ? App.game.id : '_app'), key = g + msg;
    if (seenErr.has(key) || seenErr.size > 20) return;   // 同一個錯誤這次開啟只記一次
    seenErr.add(key); add(g, 'err:' + msg);
  }

  if (on) {
    const lang = typeof I18N !== 'undefined' ? I18N.lang : 'zh', w = Math.min(screen.width, screen.height);
    add('_app', 'open'); add('_app', 'lang:' + lang);
    add('_app', 'dev:' + (matchMedia('(pointer: coarse)').matches ? (w >= 600 ? 'tablet' : 'phone') : 'desktop'));
    if (matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone) add('_app', 'dev:pwa');
    addEventListener('error', e => err(e.error || e));
    addEventListener('unhandledrejection', e => err(e.reason || e));
    // 關掉、切到別的 App 時送出；正在玩的那局當作中途離開
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    addEventListener('pagehide', () => { end('quit'); flush(); });
    setInterval(flush, 120000);
  }
  return {
    get on() { return on; }, add, begin, tick, end, err, flush,
    get active() { return !!cur; },
    setOptOut(v) { try { localStorage.setItem(OFF_KEY, v ? '1' : '0'); } catch (e) {} },
    optedOut,
  };
})();
