'use strict';
// 解鎖：
// 1. App 版：免費 12 款，其他遊戲一次買斷解鎖（Google Play 付款；購買前要過家長關卡）
// 2. 網頁版：可以設定整個網站要輸入密碼才能進（目前關閉，見 WebGate）（網頁版不公開，給自己和親友測試用；本機 localhost 不用密碼）
// 測試：本機網址加 ?iap=test 會像 App 一樣上鎖，付款用假的（不會真的扣款）

// ---- 網頁版密碼 ----
// 只存密碼算出來的雜湊值（PBKDF2-SHA256），程式碼裡沒有明碼。換密碼：
//   node -e "const c=require('crypto');console.log(c.pbkdf2Sync('新密碼','paperme-web-gate',150000,32,'sha256').toString('hex'))"
// 把結果貼到 HASH（換了之後，大家都要重新輸入）。HASH 空白＝網頁版不用密碼（2026-12-05：App 封閉測試開始前先不開）
async function pbkdf2Hex(pw, salt, iter = 150000) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: iter }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const WebGate = (() => {
  const HASH = '', SALT = 'paperme-web-gate', ITER = 150000, KEY = 'paper-webkey';
  const need = () => !!HASH && !NATIVE && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && localStorage.getItem(KEY) !== HASH;
  const hash = pw => pbkdf2Hex(pw, SALT, ITER);
  function show() {
    const box = document.createElement('div'); box.id = 'webGate'; box.className = 'gate webGate';
    box.innerHTML = `<div class="panel small"><h1 class="wgTitle"></h1><p class="wgWhy"></p>
      <input id="wgIn" type="password" autocomplete="current-password"><p id="wgErr" class="err"></p>
      <div class="btnRow"><button id="wgOk" class="big"></button></div><a class="link" href="privacy.html"></a></div>`;
    const set = (q, t) => { box.querySelector(q).textContent = t; };
    set('.wgTitle', '紙片人遊樂園'); set('.wgWhy', '這是測試用的網頁版，請輸入密碼：'); set('#wgOk', '進入'); set('a', '🔒 隱私權政策');
    box.querySelector('#wgIn').setAttribute('aria-label', '密碼');
    document.body.appendChild(box);
    const inp = $('wgIn'), go = async () => {
      const pw = inp.value.trim(); if (!pw) return;
      $('wgOk').disabled = true;
      const ok = (await hash(pw)) === HASH; $('wgOk').disabled = false;
      if (ok) { try { localStorage.setItem(KEY, HASH); } catch (e) {} box.remove(); }
      else { $('wgErr').textContent = '密碼不對，請再試一次'; inp.select(); }
    };
    $('wgOk').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); e.stopPropagation(); };
    setTimeout(() => inp.focus(), 100);
  }
  if (need()) show();
  return { hash, show };
})();

// ---- App 版：免費區＋一次買斷 ----
const Unlock = (() => {
  // 免費 12 款（2026-12-05 依網頁統計決定）。之後只往這裡加，不要把已經免費的拿掉
  const FREE = new Set(['fly', 'runner', 'cloudjump', 'dance', 'tiltcar', 'launch', 'pourjuice', 'maze', 'choir', 'dressup', 'bubble', 'boxing']);
  const KEY = 'paper-owned';
  const test = !NATIVE && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && (/[?&]iap=test\b/.test(location.search) || sessionStorage.getItem('paper-iap') === 'test');
  if (test) sessionStorage.setItem('paper-iap', 'test');
  const active = NATIVE || test;
  // 測試用的假付款：buy() 等 0.3 秒就成功
  const fake = {
    product: async () => ({ price: 'NT$170' }),
    owned: async () => ({ owned: localStorage.getItem(KEY) === '1' }),
    buy: async () => { await new Promise(r => setTimeout(r, 300)); return { result: window.__iapResult || 'owned' }; },
    addListener() {},
  };
  const plugin = () => NATIVE ? (Capacitor.Plugins && Capacitor.Plugins.Billing) : fake;
  let owned = (() => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } })();
  // 兌換碼：給 Google 審查人員、封閉測試者、親友免費解鎖全部遊戲（不經過 Google Play，所以 sync() 不會把它鎖回去）
  // 只存雜湊。碼只用英文字母和數字，不分大小寫（輸入時會轉大寫、去掉空格和 -）。新增一組碼：
  //   node -e "const c=require('crypto');console.log(c.pbkdf2Sync('新的碼（大寫）','paperme-code',150000,32,'sha256').toString('hex'))"
  // 把結果加進 CODES。碼外流了就把那一行刪掉、出新版，用那組碼解鎖的人會重新上鎖
  const CODES = [
    'a04f167a1e5bb47207941714e199d15dde2929fcc357211855e3656da7b48e5c',   // Google 審查用（2026-12-16）
    'cb4dc323200f49c3376601f93f66186ac4a3c855f0bce7bec1c38f4b6534973c',   // 測試者、親友用（2026-12-16）
  ], CODE_KEY = 'paper-code';
  let coded = (() => { try { return CODES.includes(localStorage.getItem(CODE_KEY)); } catch (e) { return false; } })();
  let price = '';

  function setOwned(v) {
    owned = !!v; try { localStorage.setItem(KEY, owned ? '1' : '0'); } catch (e) {}
    if (App.state === 'select') renderGameList();
  }
  // 開 App 時跟 Google Play 確認一次（換手機、重裝也找得回來；退款了就重新上鎖）。沒網路就照上次記的
  async function sync() {
    const P = plugin(); if (!active || !P) return;
    try { const r = await P.owned(); setOwned(r.owned); } catch (e) { console.warn('billing owned', e); }
  }
  if (active) {
    const P = plugin();
    if (P) P.addListener('purchase', r => { if (r && r.result === 'owned') { setOwned(true); msg('謝謝！全部遊戲都解鎖了 🎉', 'ok'); } });
    setTimeout(sync, 1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  }

  const msg = (t, cls = '') => { const m = $('buyMsg'); if (m) { m.textContent = t; m.className = 'buyMsg ' + cls; } };
  const busy = on => { $('buyGo').disabled = on; $('buyRestore').disabled = on; $('buyCode').disabled = on; $('codeOk').disabled = on; };
  function open() {
    if (!active) return;
    $('buyCount').textContent = `免費可以玩 ${FREE.size} 款。解鎖之後，全部 ${GAMES.length} 款遊戲都能玩！`;
    $('buyPrice').textContent = price ? `價格：${price}` : '價格讀取中…';
    msg(''); busy(false); $('codeRow').classList.add('hidden');
    $('buyBox').classList.remove('hidden');
    const P = plugin();
    if (P && !price) P.product().then(r => { price = r.price || ''; $('buyPrice').textContent = price ? `價格：${price}` : ''; })
      .catch(() => { $('buyPrice').textContent = ''; msg('現在連不上 Google Play，請連上網路再試一次。', 'err'); });
  }
  const close = () => $('buyBox').classList.add('hidden');
  async function buy() {
    Sfx.play('click');
    if (!(await parentGate('購買之前，請大人回答：'))) return;
    const P = plugin(); if (!P) { msg('這台裝置不能購買。', 'err'); return; }
    busy(true); msg('正在開啟 Google Play…');
    try {
      const r = await P.buy();
      if (r.result === 'owned') { setOwned(true); msg('謝謝！全部遊戲都解鎖了 🎉', 'ok'); Sfx.play('win'); FX.burst(V.W / 2, V.H * 0.4, 40, undefined, 1.4); setTimeout(close, 1800); }
      else if (r.result === 'pending') msg('付款處理中。完成之後會自動解鎖。');
      else if (r.result === 'cancel') msg('');
      else msg('購買沒有完成，請稍後再試。', 'err');
    } catch (e) { console.warn('billing buy', e); msg('現在連不上 Google Play，請連上網路再試一次。', 'err'); }
    busy(false);
  }
  async function restore() {
    Sfx.play('click');
    const P = plugin(); if (!P) return;
    busy(true); msg('正在確認…');
    try { const r = await P.owned(); setOwned(r.owned); msg(r.owned ? '找到了！全部遊戲都解鎖了 🎉' : r.pending ? '付款處理中。完成之後會自動解鎖。' : '這個 Google 帳號還沒有買過。', r.owned ? 'ok' : ''); if (r.owned) setTimeout(close, 1800); }
    catch (e) { msg('現在連不上 Google Play，請連上網路再試一次。', 'err'); }
    busy(false);
  }
  async function codeOpen() {
    Sfx.play('click');
    if (!(await parentGate('輸入兌換碼之前，請大人回答：'))) return;
    msg(''); $('codeIn').value = ''; $('codeRow').classList.remove('hidden'); setTimeout(() => $('codeIn').focus(), 100);
  }
  async function redeem() {
    const c = $('codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!c) return;
    Sfx.play('click'); busy(true); msg('正在確認…');
    const h = await pbkdf2Hex(c, 'paperme-code');
    if (CODES.includes(h)) {
      coded = true; try { localStorage.setItem(CODE_KEY, h); } catch (e) {}
      if (App.state === 'select') renderGameList();
      msg('兌換成功！全部遊戲都解鎖了 🎉', 'ok'); Sfx.play('win'); $('codeRow').classList.add('hidden'); setTimeout(close, 1800);
    } else {
      await new Promise(r => setTimeout(r, 1500));   // 猜錯要等一下，不能一直試
      msg('兌換碼不對，請再檢查一次。', 'err'); $('codeIn').select();
    }
    busy(false);
  }
  addEventListener('DOMContentLoaded', () => {
    $('buyGo').onclick = buy; $('buyRestore').onclick = restore;
    $('buyCode').onclick = codeOpen; $('codeOk').onclick = redeem;
    $('codeIn').onkeydown = e => { if (e.key === 'Enter') redeem(); e.stopPropagation(); };
    $('buyNo').onclick = () => { Sfx.play('click'); close(); };
  });

  return {
    FREE, get active() { return active; }, get owned() { return owned || coded; },
    locked: g => active && !owned && !coded && !FREE.has(g.id),
    open, close, sync,
  };
})();
