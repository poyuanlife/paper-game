'use strict';
// 意見回饋：結算畫面、暫停畫面問「好玩嗎？」「難度？」，點一下就送出；想多說的可以寫一段話（要先過家長關卡）
// - 點選只送「某款遊戲 + 選了哪個」的次數（跟遊玩統計一樣存成計數），同一款遊戲每台裝置每天只算一次
// - 留言最多 200 字，提醒不要寫個人資料；伺服器也會把電話、email、網址遮掉
// - 只有網頁版有；App 版不連外部網站，所以整個不顯示
const Feedback = (() => {
  const BASE = 'https://paper-stats.poyuanlife.workers.dev';
  const VOTE_KEY = 'paper-fb', MSG_KEY = 'paper-fb-msg', MAX = 200, GAP = 60e3;
  const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const forced = /[?&]stats=1\b/.test(location.search);   // 本機測試用（測試時會把 send 換掉，不會真的送）
  const on = !native && (location.hostname === 'poyuanlife.github.io' || forced);
  const $ = id => document.getElementById(id);
  const today = () => new Date().toISOString().slice(0, 10);
  const FUN = [['yes', '😍 好玩'], ['ok', '🙂 還好'], ['no', '😕 不好玩']];
  const DIFF = [['easy', '太簡單'], ['ok', '剛好'], ['hard', '太難']];
  const THANKS = '謝謝！', MORE = '✏️ 寫更多…';

  function load() {
    try { const d = JSON.parse(localStorage.getItem(VOTE_KEY) || '{}'); if (d.day === today() && d.v) return d; } catch (e) {}
    return { day: today(), v: {} };
  }
  function save(d) { try { localStorage.setItem(VOTE_KEY, JSON.stringify(d)); } catch (e) {} }

  const api = {
    get on() { return on; },
    // 真正送出（測試時可以換掉）；回傳是否成功
    async send(path, body) {
      const res = await fetch(BASE + path, { method: 'POST', body: JSON.stringify(body), keepalive: true, mode: 'cors' });
      return res.ok;
    },
    vote(g, kind, val) {
      const d = load(), mine = d.v[g] || (d.v[g] = {});
      if (mine[kind]) return false;   // 今天已經選過
      mine[kind] = val; save(d);
      api.send('/e', { v: 1, c: { [g + '|' + kind + ':' + val]: 1 } }).catch(() => {});
      return true;
    },
    // 把「好玩嗎／難度」畫進結算、暫停畫面裡的 [data-fb]
    refresh() {
      const g = typeof App !== 'undefined' && App.game;
      document.querySelectorAll('[data-fb]').forEach(box => {
        if (!on || !g) { box.innerHTML = ''; box.hidden = true; return; }
        box.hidden = false;
        const mine = load().v[App.sid] || {};   // 有難度的遊戲，每種難度分開投
        const row = (kind, q, opts) => `<div class="fbRow"><span class="fbQ">${q}</span><span class="fbOpts">` +
          opts.map(([v, t]) => `<button class="fbBtn${mine[kind] === v ? ' on' : ''}" data-kind="${kind}" data-v="${v}"${mine[kind] ? ' disabled' : ''}>${t}</button>`).join('') + '</span></div>';
        const done = mine.fun && (g.kid || mine.diff);
        box.innerHTML = row('fun', '這款好玩嗎？', FUN) + (g.kid ? '' : row('diff', '難度？', DIFF)) +
          `<div class="fbFoot"><span class="fbThanks"${done ? '' : ' hidden'}>${THANKS}</span><button class="link fbMore">${MORE}</button></div>`;
      });
    },
    async openText(g) {
      if (!on) return;
      if (!(await parentGate('留言之前，請大人回答：'))) return;
      const box = $('fbBox'), ta = $('fbText'), msg = $('fbMsg');
      $('fbAbout').textContent = g ? `關於：${g.name}` : '整體意見';
      ta.value = ''; msg.textContent = ''; msg.className = 'fbMsg'; $('fbCount').textContent = `0 / ${MAX}`;
      $('fbSend').disabled = false; box.classList.remove('hidden'); setTimeout(() => ta.focus(), 50);
      api._cur = g ? App.sid : '_app';
    },
    closeText() { $('fbBox').classList.add('hidden'); },
    async sendText() {
      const ta = $('fbText'), msg = $('fbMsg'), t = ta.value.trim().slice(0, MAX);
      const say = (s, ok) => { msg.textContent = s; msg.className = 'fbMsg ' + (ok ? 'ok' : 'err'); };
      if (!t) return say('請先寫一點內容', false);
      let last = 0; try { last = +localStorage.getItem(MSG_KEY) || 0; } catch (e) {}
      if (Date.now() - last < GAP) return say('剛剛送過了，請過一分鐘再送。', false);
      $('fbSend').disabled = true;
      let ok = false;
      try { ok = await api.send('/m', { v: 1, g: api._cur || '_app', lang: typeof I18N !== 'undefined' ? I18N.lang : 'zh', t }); } catch (e) {}
      if (!ok) { $('fbSend').disabled = false; return say('送不出去，請檢查網路後再試一次。', false); }
      try { localStorage.setItem(MSG_KEY, String(Date.now())); } catch (e) {}
      Sfx.play('win'); say('送出了，謝謝你的意見！', true);
      setTimeout(api.closeText, 1400);
    },
  };

  // 按鈕
  document.addEventListener('click', e => {
    const b = e.target.closest('.fbBtn');
    if (b && !b.disabled && typeof App !== 'undefined' && App.game) {
      Sfx.play('click');
      if (api.vote(App.sid, b.dataset.kind, b.dataset.v)) api.refresh();
      return;
    }
    if (e.target.closest('.fbMore')) { Sfx.play('click'); api.openText(typeof App !== 'undefined' && App.state !== 'home' ? App.game : null); }
  });
  if ($('bFeedback')) {
    $('bFeedback').hidden = !on;
    $('bFeedback').onclick = () => { Sfx.play('click'); api.openText(null); };
  }
  $('fbText').addEventListener('input', () => { $('fbCount').textContent = `${$('fbText').value.length} / ${MAX}`; });
  $('fbSend').onclick = () => api.sendText();
  $('fbCancel').onclick = () => { Sfx.play('click'); api.closeText(); };
  return api;
})();

// 封閉測試版限定：「給我們建議」→ 家長關卡 → 用手機瀏覽器打開 Google 表單（遊戲名稱自動帶入）
// - 只有用 `npm run app:beta` 打包的 App 才開（tools/build-app.js --beta 把下面的 BETA 改成 true）；正式版、網頁版都不顯示
// - App 本身不送任何資料，是測試者自己在瀏覽器填表單
// - 結算畫面每天出現一次；首頁一直有入口。本機測試加 ?beta=1
const Beta = (() => {
  const BETA = false;
  const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSePpyoQJFG_DX8UDhfj-DI8qYTm6YAn4QW7G4KmtBx7C7EfTQ/viewform?usp=pp_url&entry.475050928=';   // 遊戲建議表單的「預先填入」網址，結尾是 entry.數字=（後面接遊戲名稱）
  const KEY = 'paper-beta-day', $ = id => document.getElementById(id);
  const local = /[?&]beta=1\b/.test(location.search) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const on = BETA ? !!FORM : local;
  const form = FORM || 'about:blank#';   // 本機測試還沒填網址時用
  const today = () => new Date().toISOString().slice(0, 10);
  const shownToday = () => { try { return localStorage.getItem(KEY) === today(); } catch (e) { return false; } };
  const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  async function open(g) {
    Sfx.play('click');
    if (!(await parentGate('寫建議之前，請大人回答：'))) return;
    const label = g ? `${tr(g.name)} [${g.id}]` : '';
    const url = form + encodeURIComponent(label); api.last = url;
    if (native) location.href = url;   // Capacitor 會把外部網址交給手機瀏覽器開，App 不會跳走
    else window.open(url, '_blank', 'noopener');
  }
  const api = {
    get on() { return on; },
    open,
    // 結算畫面：今天第一次才出現
    refresh(state) {
      const b = $('rsBeta'); if (!b) return;
      if (!on || state !== 'result' || shownToday()) { b.hidden = true; return; }
      b.hidden = false; try { localStorage.setItem(KEY, today()); } catch (e) {}
    },
  };
  if ($('rsBeta')) $('rsBeta').onclick = () => open(typeof App !== 'undefined' ? App.game : null);
  if ($('bBeta')) { $('bBeta').hidden = !on; $('bBeta').onclick = () => open(null); }
  return api;
})();
