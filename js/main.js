'use strict';
// =====================================================
//  主程式：畫面大小、輸入、紙片風格的繪圖工具、畫面切換、遊戲迴圈
// =====================================================
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];

// 畫面：邏輯高度固定 720，寬度跟著螢幕比例（直向手機約 405，電腦約 1280）
const V = { W: 1280, H: 720, // 會在 resize() 重新計算
  k: 1, dpr: 1, shake: 0 };
// alpha: false：畫面每次都畫滿背景，不需要透明；有些手機顯示卡在透明畫布上混合半透明像素會出現彩色雜點
const cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
function resize() {
  V.dpr = Math.min(2, devicePixelRatio || 1);
  const w = innerWidth, h = innerHeight;
  // 直向手機：寬度至少 540，畫面變高（障礙物不會太晚才出現）
  V.k = Math.min(h / 720, w / 540); V.H = Math.round(h / V.k); V.W = Math.round(w / V.k);
  cv.width = Math.round(w * V.dpr); cv.height = Math.round(h * V.dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  Paper.clearCache();
}

// ---- 輸入 ----
// 多指觸控：ptrs 記住每一根還按著的手指（id → 位置）；id = 最後按下的那根手指（App.tap 時可以記下來，之後用 Input.ptrs.has(id) 判斷放開了沒）
const Input = { down: false, x: 0, y: 0, keys: {}, ptrs: new Map(), id: null };
const toView = e => ({ x: e.clientX / V.k, y: e.clientY / V.k });
cv.addEventListener('pointerdown', e => { e.preventDefault(); Sfx.unlock(); const p = toView(e); Input.ptrs.set(e.pointerId, p); Input.id = e.pointerId; Object.assign(Input, p, { down: true }); App.tap(p.x, p.y); });
addEventListener('pointermove', e => { const p = toView(e); if (Input.ptrs.has(e.pointerId)) Input.ptrs.set(e.pointerId, p); Input.x = p.x; Input.y = p.y; });
const ptrUp = e => { Input.ptrs.delete(e.pointerId); Input.down = Input.ptrs.size > 0; };
addEventListener('pointerup', ptrUp);
addEventListener('pointercancel', ptrUp);
addEventListener('blur', () => { Input.ptrs.clear(); Input.down = false; });
addEventListener('keydown', e => {
  const k = e.key === ' ' ? 'space' : e.key.toLowerCase();
  if (['space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;   // 在輸入框打字時不要觸發遊戲按鍵（例如結算畫面按 Enter 會重玩）
  if (e.repeat) { Input.keys[k] = true; return; }
  Input.keys[k] = true; Sfx.unlock(); App.key(k);
});
addEventListener('keyup', e => { Input.keys[e.key === ' ' ? 'space' : e.key.toLowerCase()] = false; });
// 視窗失去焦點：電腦上自動暫停；手機上不暫停（有些 App 內建瀏覽器連點時會誤判失去焦點），切到別的 App 時由 visibilitychange 處理
const touchDev = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
addEventListener('blur', () => { Input.keys = {}; Input.down = false; if (App.state === 'play' && !touchDev) App.pause(); });
let lastCanvasTap = 0;
cv.addEventListener('pointerdown', () => { lastCanvasTap = performance.now(); }, true);
cv.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && App.state === 'play') App.pause(); });
const keyDir = () => (Input.keys.arrowright || Input.keys.d ? 1 : 0) - (Input.keys.arrowleft || Input.keys.a ? 1 : 0);

// ---- 紙片風格繪圖：每個形狀都有白色紙邊和影子 ----
const Paper = (() => {
  const PAPER = '#fffdf5';
  let cache = {};
  function shape(c, path, color, opt = {}) {
    const bw = opt.border == null ? 5 : opt.border;
    c.save();
    if (opt.shadow !== false) { c.shadowColor = opt.shadowColor || 'rgba(60,40,10,0.28)'; c.shadowBlur = opt.blur == null ? 8 : opt.blur; c.shadowOffsetY = opt.oy == null ? 4 : opt.oy; c.shadowOffsetX = 1; }
    c.beginPath(); path(c);
    if (bw > 0) { c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = bw * 2; c.strokeStyle = opt.edge || PAPER; c.stroke(); }
    c.fillStyle = bw > 0 ? (opt.edge || PAPER) : color; c.fill();
    c.restore();
    if (bw > 0) { c.beginPath(); path(c); c.fillStyle = color; c.fill(); }
  }
  const circle = (c, x, y, r, color, opt) => shape(c, c => c.arc(x, y, r, 0, Math.PI * 2), color, opt);
  const rrect = (c, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const rect = (c, x, y, w, h, color, r = 6, opt) => shape(c, c => rrect(c, x, y, w, h, r), color, opt);
  const star = (c, x, y, r, color, rot = 0, opt) => shape(c, c => { for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }, color, opt);

  // 離屏畫布（解析度最多 1.5 倍，省記憶體）
  function offscreen(w, h) { const q = Math.min(1.5, V.k * V.dpr), c = document.createElement('canvas'); c.width = Math.ceil(w * q); c.height = Math.ceil(h * q); const x = c.getContext('2d'); x.scale(q, q); return { c, x, w, h }; }

  // 可以左右無限接起來的山丘
  const TW = 1200;
  function hills(L0) {
    const layer = Object.assign({}, L0, { base: L0.base + (V.H - 720) * 0.85 });
    const top = layer.base - layer.amp * 1.6 - (layer.decoKind === 'tree' ? 90 : 10), h = V.H - top + 10, o = offscreen(TW, h);
    const y = x => layer.base - top + Math.sin(x / TW * Math.PI * 2 * layer.n + layer.ph) * layer.amp * 0.6 + Math.sin(x / TW * Math.PI * 2 * (layer.n * 2 + 1) + layer.ph * 2) * layer.amp * 0.4;
    shape(o.x, c => { c.moveTo(-20, h + 20); for (let x = -20; x <= TW + 20; x += 8) c.lineTo(x, y(x)); c.lineTo(TW + 20, h + 20); c.closePath(); }, layer.color, { border: 4, blur: 6, oy: -2 });
    // 山上的樹、花
    if (layer.deco) for (let i = 0; i < layer.deco; i++) {
      const x = (i + 0.5) / layer.deco * TW, yy = y(x);
      if (layer.decoKind === 'tree') { o.x.save(); shape(o.x, c => { c.rect(x - 5, yy - 30, 10, 34); }, '#8a5a34', { border: 3, blur: 3 }); circle(o.x, x, yy - 46, 26, layer.decoColor, { border: 4, blur: 5 }); o.x.restore(); }
      else { circle(o.x, x, yy + 6, 7, layer.decoColor, { border: 2, blur: 2, oy: 1 }); }
    }
    return { img: o.c, top, h };
  }
  function cloud() {
    const o = offscreen(200, 110);
    shape(o.x, c => { c.arc(60, 70, 34, Math.PI * 0.5, Math.PI * 1.5); c.arc(95, 45, 38, Math.PI, Math.PI * 1.9); c.arc(145, 65, 30, Math.PI * 1.3, Math.PI * 0.5); c.closePath(); }, '#ffffff', { border: 4, blur: 7, oy: 3, shadowColor: 'rgba(40,70,120,0.18)' });
    return o.c;
  }
  const THEMES = {
    meadow: { sky: ['#9fd8ef', '#e8f6e9'], layers: [
      { base: 430, amp: 60, n: 2, ph: 0.4, color: '#9fcf7e', sp: 0.15, deco: 5, decoKind: 'tree', decoColor: '#5f9e4a' },
      { base: 520, amp: 45, n: 3, ph: 1.7, color: '#7dbb5c', sp: 0.35, deco: 9, decoColor: '#f6d65b' },
    ], ground: '#c99b62', grass: '#5fa344' },
    orchard: { sky: ['#ffd3a6', '#fff2d9'], layers: [
      { base: 420, amp: 50, n: 2, ph: 2.1, color: '#e7c27a', sp: 0, deco: 4, decoKind: 'tree', decoColor: '#77a94e' },
      { base: 520, amp: 30, n: 3, ph: 0.6, color: '#b9d77a', sp: 0, deco: 8, decoColor: '#e9654b' },
    ], ground: '#9fc36a', grass: '#7aae4f' },
    sky: { sky: ['#6ec3f0', '#d5f0ff'], layers: [
      { base: 560, amp: 50, n: 2, ph: 0.9, color: '#b6dfa5', sp: 0.12, deco: 6, decoKind: 'tree', decoColor: '#78b85d' },
      { base: 640, amp: 30, n: 3, ph: 2.5, color: '#8ac46e', sp: 0.3 },
    ], ground: null },
  };
  function bg(c, theme, scroll = 0, t = 0) {
    const T = THEMES[theme] || THEMES.meadow, key = theme + V.W + 'x' + V.H + '@' + V.k;
    if (!cache[key]) cache[key] = { layers: T.layers.map(hills), cloud: cache.cloud || (cache.cloud = cloud()) };
    const C = cache[key];
    const g = c.createLinearGradient(0, 0, 0, V.H); g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]);
    c.fillStyle = g; c.fillRect(-20, -20, V.W + 40, V.H + 40);
    // 太陽
    circle(c, V.W - (V.W < 700 ? 90 : 120), V.W < 700 ? 190 : 110, V.W < 700 ? 40 : 46, '#ffe07a', { border: 5, blur: 10, shadowColor: 'rgba(255,170,40,0.4)' });
    // 雲
    for (let i = 0; i < 5; i++) {
      const sp = 0.05 + i * 0.02, span = V.W + 260, x = ((i * 397 - scroll * sp - t * 12) % span + span) % span - 220, y = 50 + (i * 71) % 170, s = 0.6 + (i % 3) * 0.25;
      c.drawImage(C.cloud, x, y, 200 * s, 110 * s);
    }
    T.layers.forEach((L, i) => {
      const im = C.layers[i], off = ((scroll * L.sp) % TW + TW) % TW;
      for (let x = -off; x < V.W; x += TW) c.drawImage(im.img, x - 0.5, im.top, TW + 1, im.h);
    });
    return T;
  }
  // 紙的質感：細小雜點，最後蓋在整個畫面上
  let grain = null;
  function texture(c) {
    // 省電畫質不畫：有些手機（例如 Redmi 平板）的顯示卡放久了會把這張很淡的雜點貼圖弄壞，變成滿畫面的彩色顆粒；改用 CPU 畫又太慢
    if (LowGfx.on) return;
    if (!grain) {
      const g = document.createElement('canvas'); g.width = g.height = 160; const x = g.getContext('2d'), d = x.createImageData(160, 160);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 14; }
      x.putImageData(d, 0, 0); grain = c.createPattern(g, 'repeat');
    }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = grain; c.fillRect(0, 0, cv.width, cv.height); c.restore();
  }
  return { shape, circle, rect, rrect, star, bg, texture, offscreen, clearCache: () => { cache = {}; }, PAPER };
})();

// ---- 特效：紙花、跳出來的字 ----
const FX = (() => {
  let list = [];
  const COLORS = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#c77dff', '#ff9f43'];
  return {
    burst(x, y, n = 14, colors = COLORS, power = 1) {
      for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), s = rand(150, 420) * power; list.push({ k: 'bit', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 200 * power, r: rand(0, 6), vr: rand(-12, 12), w: rand(8, 15), h: rand(5, 9), c: pick(colors), t: 0, life: rand(0.7, 1.3) }); }
    },
    text(x, y, s, color = '#ff8a00', size = 34) { list.push({ k: 'txt', x, y, s, c: color, size, t: 0, life: 0.9 }); },
    clear() { list = []; },
    update(dt) {
      for (const p of list) { p.t += dt; if (p.k === 'bit') { p.vy += 900 * dt; p.vx *= 0.98; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; } else p.y -= 60 * dt; }
      list = list.filter(p => p.t < p.life);
    },
    draw(c) {
      for (const p of list) {
        const a = Math.min(1, (p.life - p.t) / 0.3);
        c.save(); c.globalAlpha = a; c.translate(p.x, p.y);
        if (p.k === 'bit') { c.rotate(p.r); c.scale(1, Math.cos(p.t * 9 + p.r)); c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        else {
          const s = 1 + Math.max(0, 0.3 - p.t) * 1.5; c.scale(s, s);
          c.font = `900 ${p.size}px "Noto Sans TC", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = Paper.PAPER; c.strokeText(p.s, 0, 0); c.fillStyle = p.c; c.fillText(p.s, 0, 0);
        }
        c.restore();
      }
    },
  };
})();

// ---- 遊戲清單（每個遊戲檔案用 registerGame 加進來） ----
const GAMES = [];
function registerGame(g) { GAMES.push(g); }
// 難度：遊戲設 levels: 2（簡單／普通）或 3（簡單／普通／困難），開始前的畫面就會出現難度按鈕。
// 遊戲在 start() 和 update() 裡用 byDiff(簡單的值, 普通的值, 困難的值) 取值；沒給困難就用普通的值。
function byDiff(e, n, h) { const d = App.diff; return d === 0 ? e : d === 2 && h !== undefined ? h : n; }
const Diff = {
  KEY: 'paper-diff',
  load() { try { return JSON.parse(localStorage.getItem(this.KEY) || '{}'); } catch (e) { return {}; } },
  get(g) { if (!g.levels) return 1; const d = this.load()[g.id]; return d >= 0 && d < g.levels ? d : 1; },   // 預設普通
  set(g, d) { const o = this.load(); o[g.id] = d; try { localStorage.setItem(this.KEY, JSON.stringify(o)); } catch (e) {} },
};

// ---- 畫面切換、遊戲狀態 ----
const App = {
  state: 'home', game: null, pup: null, t: 0, stateT: 0, resultNew: false, cd: 0, diff: 1,   // cd：開始前倒數剩幾秒（倒數時遊戲不動）
  screens: ['scrHome', 'scrSelect', 'scrMaker', 'scrCam', 'scrReady', 'scrPause', 'scrResult'],
  // 統計、投票、最高分用的代號：普通難度就是遊戲代號，簡單加 _e、困難加 _h（分開記）
  get sid() { const g = this.game; return !g ? '_app' : g.id + (g.levels ? ['_e', '', '_h'][this.diff] : ''); },
  show(id) {
    for (const s of this.screens) $(s).classList.toggle('hidden', s !== id);
    $('hud').classList.toggle('hidden', !(this.state === 'play' || this.state === 'pause'));
  },
  go(state) {
    const prev = this.state, g = this.game;
    if (Stats.active && (state === 'select' || state === 'home')) Stats.end('quit');   // 統計：中途離開
    this.state = state; this.stateT = 0;
    setTimeout(() => typeof Bgm !== 'undefined' && Bgm.update(), 0);   // 背景音樂跟著畫面切換
    // 讓遊戲知道開始 / 離開遊玩（例如節奏遊戲要停音樂）
    if (g && prev === 'play' && state !== 'play' && g.onLeave) g.onLeave(state);
    if (g && state === 'play' && prev !== 'play' && g.tilt) Tilt.reset();   // 重新校正：以現在拿手機的角度當作平的
    if (g && state === 'play' && prev !== 'play' && g.onEnter) g.onEnter(prev);
    const map = { home: 'scrHome', select: 'scrSelect', maker: 'scrMaker', cam: 'scrCam', ready: 'scrReady', pause: 'scrPause', result: 'scrResult', play: null };
    this.show(map[state]);
    if (state === 'select') renderGameList();
    if (state === 'home') FX.clear();
    if ((state === 'result' || state === 'pause') && typeof Feedback !== 'undefined') Feedback.refresh();   // 好玩嗎？難度？
    if (typeof Beta !== 'undefined') Beta.refresh(state);   // 封測版：給我們建議
    if (typeof Motion !== 'undefined') Motion.sync(state, g);   // 鏡頭體感：只在這款的準備／遊玩／暫停畫面開相機
  },
  startGame(g) {
    if (typeof Unlock !== 'undefined' && Unlock.locked(g)) { Unlock.open(); return; }   // App 版：還沒解鎖的遊戲
    if (this.game && this.game.onLeave && this.state === 'play') this.game.onLeave('restart');
    Stats.end('quit');   // 重新開始：上一局算中途離開（已經結束的不會重複算）
    if (g.tilt) Tilt.request();   // iPhone 要在點擊時問陀螺儀權限
    this.game = g; this.diff = Diff.get(g); this.cd = 0; FX.clear(); g.start();
    $('rdName').textContent = g.name; $('rdHow').textContent = g.howto; $('rdIcon').textContent = g.icon;
    this.showDiff();
    this.go('ready'); this.updateHud();
  },
  showDiff() {
    const g = this.game, box = $('rdDiff');
    box.classList.toggle('hidden', !g.levels);
    box.querySelectorAll('button').forEach(b => { const d = +b.dataset.d; b.hidden = d >= (g.levels || 0); b.classList.toggle('on', d === this.diff); });
    const b = Store.best(this.sid); $('rdBest').textContent = b ? `最高分：${b}` : '';
  },
  setDiff(d) {
    const g = this.game; if (!g || !g.levels || this.state !== 'ready') return;
    this.diff = d; Diff.set(g, d); FX.clear(); g.start(); this.showDiff(); this.updateHud();
  },
  tap(x, y) {
    if (this.state === 'ready') {
      // 寶寶遊戲直接開始；其他遊戲先倒數 3 秒，讓玩家看清楚畫面、準備好手指
      const g = this.game; this.go('play'); Stats.begin(this.sid);
      if (!g.kid && !g.noCountdown) { this.cd = g.cdTime || 3; Sfx.play('tick'); } else if (g.tapOnStart) g.tap(x, y);
      return;
    }
    if (this.state === 'play' && this.cd > 0) return;
    if (this.state === 'play' && this.game.tap) this.game.tap(x, y);
  },
  key(k) {
    if (k === 'escape' || k === 'p') { if (this.state === 'play') this.pause(); else if (this.state === 'pause') this.resume(); return; }
    if (this.state === 'ready' && (k === 'space' || k === 'enter' || k === 'arrowup' || k === 'w')) { this.tap(V.W / 2, V.H / 2); return; }
    if (this.state === 'result' && (k === 'enter' || k === 'space') && this.stateT > 0.8) { Stats.add(this.sid, 'again'); this.startGame(this.game); return; }
    if (this.state === 'play' && this.cd <= 0 && this.game.key) this.game.key(k);
  },
  pause() { if (this.state !== 'play') return; this.go('pause'); },
  resume() { if (this.state === 'pause') this.go('play'); },
  finish() {
    const g = this.game, s = Math.floor(g.score || 0);
    this.resultNew = Store.setBest(this.sid, s);
    Stats.end('over', s, this.resultNew);
    $('rsScore').textContent = s; $('rsBest').textContent = Store.best(this.sid);
    $('rsNew').classList.toggle('hidden', !this.resultNew); $('rsTitle').textContent = g.overText || '結束！';
    Sfx.play(this.resultNew ? 'win' : 'over');
    if (this.resultNew) FX.burst(V.W / 2, V.H * 0.35, 40, undefined, 1.4);
    this.go('result');
  },
  updateHud() {
    const g = this.game; if (!g || !g.hud) return;
    const h = g.hud(); $('hudL').innerHTML = tr(h.L || ''); $('hudR').innerHTML = tr(h.R || '');
  },
  async setPuppet(src) { this.pup = Puppet.build(src.canvas, src.J); },
  // 角色：'me' 人、'pet' 寵物、'default' 預設紙娃娃
  chars: { me: null, pet: null }, charSlot: 'default',
  useChar(slot, pup) {
    if (slot !== 'default' && !this.chars[slot]) slot = 'default';
    this.charSlot = slot; Store.set('active', slot);
    if (pup) this.pup = pup;
    else { const src = slot === 'default' ? Puppet.makeDefault() : this.chars[slot]; this.pup = Puppet.build(src.canvas, src.J); }
    syncCharBtn();
  },
};

function renderGameList() {
  const box = $('gameList'); box.innerHTML = '';
  const tab = Store.get('gameTab', 'all');
  document.querySelectorAll('#gameTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  // App 版還沒解鎖：最上面一條「解鎖全部」，免費的遊戲排前面，其他的上鎖
  const lockOn = typeof Unlock !== 'undefined' && Unlock.active && !Unlock.owned;
  if (lockOn) {
    const u = document.createElement('button'); u.className = 'unlockBar';
    u.innerHTML = `<span>🎁 免費可以玩 ${Unlock.FREE.size} 款</span><b>🔓 解鎖全部 ${GAMES.length} 款</b>`;
    u.onclick = () => { Sfx.play('click'); Unlock.open(); };
    box.appendChild(u);
  }
  let list = GAMES.filter(g => tab === 'all' || (tab === 'tilt' ? g.tilt : tab === 'music' ? g.music : tab === 'cam' ? g.motion : (tab === 'kid') === !!g.kid));
  if (lockOn) list = list.filter(g => !Unlock.locked(g)).concat(list.filter(g => Unlock.locked(g)));
  list.forEach((g, i) => {
    const locked = lockOn && Unlock.locked(g);
    const b = document.createElement('button'); b.className = 'gcard' + (locked ? ' locked' : ''); b.style.setProperty('--c', g.color); b.style.setProperty('--r', (i % 2 ? 1.2 : -1.2) + 'deg');
    const best = Store.best(g.id);
    b.innerHTML = (g.motion ? `<span class="gKid gTilt">📷 鏡頭體感</span>` : g.tilt ? `<span class="gKid gTilt">📱 手機體感</span>` : g.kid ? `<span class="gKid">寶寶也會玩</span>` : "") + `<span class="gIcon">${g.icon}</span><span class="gName">${g.name}</span><span class="gDesc">${g.desc}</span><span class="gBest">${locked ? '🔒 解鎖後可以玩' : best ? '最高分 ' + best : '還沒玩過'}</span>`;
    b.onclick = () => { Sfx.play('click'); App.startGame(g); };
    box.appendChild(b);
  });
}

document.querySelectorAll('#gameTabs button').forEach(b => b.onclick = () => { Sfx.play('click'); Store.set('gameTab', b.dataset.t); renderGameList(); });

// ---- 主迴圈 ----
let lastT = performance.now();
// 省電畫質：模糊陰影在效能較弱的手機（Android WebView）上非常耗顯示卡，畫面會掉到 10 FPS 以下。
// 遊戲中自動量 FPS，太低就讓主畫布的陰影改成硬邊（還是有紙片陰影，只是不模糊），並記住這台裝置。
// 背景、雲這些只畫一次的快取圖不受影響，仍是柔和陰影。
const LowGfx = (() => {
  const KEY = 'paper-lowgfx', SB = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowBlur');
  let on = false, n = 0, t0 = 0;
  const set = v => {
    on = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {}
    if (v) Object.defineProperty(ctx, 'shadowBlur', { set(x) { SB.set.call(this, 0); }, get() { return 0; }, configurable: true });
    else delete ctx.shadowBlur;
  };
  try { if (localStorage.getItem(KEY) === '1') set(true); } catch (e) {}
  return {
    get on() { return on; }, set,
    sample(now, ok) {   // ok：現在的畫面適合量（遊戲中、不是剛切換）
      if (on || !ok) { n = 0; return; }
      if (!n) t0 = now;
      if (++n >= 90) { const fps = (n - 1) * 1000 / (now - t0); n = 0; if (fps < 40) { console.warn(`Only ${fps.toFixed(0)} FPS, switching to low-graphics mode`); set(true); Stats.add('_app', 'lowgfx'); } }
    },
  };
})();
function frame(now) {
  requestAnimationFrame(frame);
  if (now - lastT > 250) LowGfx.sample(now, false);   // 切到背景回來、或卡住很久的那一下不算
  else LowGfx.sample(now, (App.state === 'play' || App.state === 'home') && App.stateT > 1 && !document.hidden);
  const realDt = (now - lastT) / 1000, dt = Math.min(1 / 30, realDt); lastT = now;
  App.t += dt; App.stateT += dt;
  try { step(dt); } catch (e) { console.error(e); Stats.err(e); }
  Stats.tick(dt, realDt, App.state === 'play' && App.cd <= 0 && !document.hidden);
}
function step(dt) {
  const st = App.state, g = App.game;
  if (typeof Motion !== 'undefined') Motion.tick(dt);   // 鏡頭體感：準備畫面舉起雙手就開始
  const counting = st === 'play' && App.cd > 0;
  if (counting) {
    const before = Math.ceil(App.cd); App.cd -= dt;
    if (App.cd <= 0) { App.cd = 0; Sfx.play('ding'); FX.text(V.W / 2, V.H * 0.42, '開始！', '#ff7a00', 64); }
    else if (Math.ceil(App.cd) < before) Sfx.play('tick');
    if (g.tilt) Tilt.reset();   // 倒數時一直用現在的角度當作平的
  } else if (st === 'play' && g) { if (g.tilt) Tilt.update(dt); g.update(dt); App.updateHud(); if (g.over) App.finish(); }
  if (st === 'play' || st === 'result' || st === 'home' || st === 'select' || st === 'maker') FX.update(dt);
  V.shake = Math.max(0, V.shake - dt * 30);

  ctx.setTransform(V.k * V.dpr, 0, 0, V.k * V.dpr, 0, 0);
  if (V.shake > 0) ctx.translate(rand(-V.shake, V.shake), rand(-V.shake, V.shake));
  if ((st === 'play' || st === 'ready' || st === 'pause' || st === 'result') && g) {
    g.draw(ctx, st === 'play' && !counting ? dt : 0);
    if (st === 'result') {
      ctx.fillStyle = 'rgba(255,250,235,0.55)'; ctx.fillRect(-20, -20, V.W + 40, V.H + 40);
      const wide = V.W > 900, h = wide ? Math.min(380, V.H * 0.55) : Math.min(300, V.H * 0.4);
      Puppet.draw(ctx, App.pup, wide ? V.W * 0.17 : V.W / 2, V.H * 0.97, h, App.resultNew ? Puppet.Poses.cheer(App.t) : Puppet.Poses.dance(App.t * 0.8));
    }
  } else {
    // 首頁、選遊戲、做角色：背景 + 紙片人跳舞
    Paper.bg(ctx, 'meadow', App.t * 40, App.t);
    ctx.fillStyle = '#c99b62'; ctx.fillRect(-20, V.H * 0.9, V.W + 40, V.H);
    ctx.fillStyle = '#5fa344'; ctx.fillRect(-20, V.H * 0.9 - 8, V.W + 40, 14);
    if (st === 'home') {
      const portrait = V.W < 700, h = portrait ? 300 : 360;
      Puppet.draw(ctx, App.pup, portrait ? V.W / 2 : V.W * 0.72, V.H * 0.91, h, Puppet.Poses.dance(App.t * 0.9));
    }
  }
  FX.draw(ctx);
  if (counting) drawCountdown(ctx, g);
  Paper.texture(ctx);
  if (st === 'maker') Maker.drawPreview(App.t);
}

// 開始前倒數：大大的 3、2、1，下面一張紙條寫操作提示（說明的第一句）
function drawCountdown(c, g) {
  const n = Math.ceil(App.cd), f = App.cd - Math.floor(App.cd), s = 1 + Math.max(0, f - 0.7) * 1.6;
  c.fillStyle = 'rgba(255,250,235,0.35)'; c.fillRect(-20, -20, V.W + 40, V.H + 40);
  c.save(); c.translate(V.W / 2, V.H * 0.4); c.scale(s, s);
  c.font = '900 120px "Noto Sans TC", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = Paper.PAPER; c.strokeText(String(n), 0, 0); c.fillStyle = '#ff7a00'; c.fillText(String(n), 0, 0);
  c.restore();
  const how = tr(g.howto || ''), first = (how.match(/^.*?(?:[。！？!?]|\.(?=\s)|$)/) || [''])[0].replace(/[。.]$/, '').trim();   // 第一句
  if (!first) return;
  c.font = '800 20px "Noto Sans TC", system-ui, sans-serif';
  const maxW = Math.min(V.W - 60, 520), lines = wrapText(c, first, maxW), lh = 28, h = lines.length * lh + 28, w = Math.min(maxW, Math.max(...lines.map(l => c.measureText(l).width))) + 40;
  const y = Math.max(V.H * 0.4 + 100, V.H * 0.6);
  Paper.rect(c, V.W / 2 - w / 2, y, w, h, '#fffaf0', 14, { border: 4 });
  c.fillStyle = '#5a4630'; c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach((l, i) => c.fillText(l, V.W / 2, y + 14 + lh * (i + 0.5)));
}
// 換行：有空白的語言照單字切，中文、日文一個字一個字切
function wrapText(c, s, maxW) {
  const parts = /\s/.test(s) ? s.split(/(\s+)/) : [...s], lines = []; let cur = '';
  for (const p of parts) { const t = cur + p; if (cur && c.measureText(t).width > maxW) { lines.push(cur.trim()); cur = p.trimStart(); } else cur = t; }
  if (cur.trim()) lines.push(cur.trim());
  return lines.slice(0, 4);
}

// ---- 按鈕 ----
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { Sfx.play('click'); App.go(b.dataset.go); }));
$('bPlay').onclick = () => { Sfx.play('click'); App.go('select'); };
$('bMake').onclick = () => { Sfx.play('click'); Maker.open(); };
$('bPause').onclick = () => { if (performance.now() - lastCanvasTap < 350) return; Sfx.play('click'); App.pause(); };   // 連點遊戲畫面時不小心點到暫停鈕就不算
$('psResume').onclick = () => { Sfx.play('click'); App.resume(); };
$('psRestart').onclick = () => { Sfx.play('click'); App.startGame(App.game); };
$('psQuit').onclick = () => { Sfx.play('click'); App.go('select'); };
$('rsAgain').onclick = () => { Sfx.play('click'); Stats.add(App.sid, 'again'); App.startGame(App.game); };
$('rdDiff').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Sfx.play('click'); App.setDiff(+b.dataset.d); });
$('rsBack').onclick = () => { Sfx.play('click'); App.go('select'); };
$('scrReady').addEventListener('pointerdown', e => { if (e.target.closest('button')) return; e.preventDefault(); Sfx.unlock(); App.tap(e.clientX / V.k, e.clientY / V.k); });
const syncSound = () => { $('bSound').textContent = Sfx.on ? '🔊' : '🔈'; $('bMusic').classList.toggle('off', !(Bgm.on && Sfx.on)); };
$('bSound').onclick = () => { Sfx.toggle(); syncSound(); Sfx.play('click'); Bgm.update(); };
$('bMusic').onclick = () => { Sfx.play('click'); Bgm.menu(syncSound); };   // 選歌 / 輪播 / 關掉

// ---- 分享：把紙片人 + 分數做成一張圖 ----
async function shareResult() {
  const g = App.game; if (!g) return;
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#9fd8ef'); bg.addColorStop(1, '#e8f6e9'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  Paper.circle(x, W - 140, 600, 70, '#ffe07a', { border: 8, blur: 14 });
  Paper.shape(x, cc => { cc.moveTo(-20, H + 20); cc.lineTo(-20, H - 260); cc.quadraticCurveTo(W * 0.3, H - 340, W * 0.55, H - 270); cc.quadraticCurveTo(W * 0.8, H - 210, W + 20, H - 280); cc.lineTo(W + 20, H + 20); cc.closePath(); }, '#7dbb5c', { border: 8 });
  const font = (s, w = 900) => `${w} ${s}px "Noto Sans TC", system-ui, sans-serif`;
  const txt = (s, X, Y, size, col, edge = 14) => { x.font = font(size); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = edge; x.strokeStyle = Paper.PAPER; x.strokeText(s, X, Y); x.fillStyle = col; x.fillText(s, X, Y); };
  Paper.rect(x, 90, 70, W - 180, 150, g.color, 30, { border: 10 });
  txt(`${g.icon} ${g.name}`, W / 2, 145, 72, '#fff', 0);
  txt(`${Math.floor(g.score || 0)}`, W / 2, 330, 170, '#e0573c', 22);
  txt(g.overText || '', W / 2, 455, 48, '#4a3520', 12);
  Puppet.draw(x, App.pup, W / 2, H - 120, 700, App.resultNew ? Puppet.Poses.cheer(0.13) : Puppet.Poses.dance(0.3));
  txt('紙片人遊樂園', W / 2, H - 70, 46, '#e0573c', 12);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), name = `紙片人-${g.id}-${Math.floor(g.score || 0)}.png`;
  if (NATIVE) {
    // Android App：WebView 不能用 navigator.share 和下載，先存到暫存資料夾再叫出系統分享
    try {
      const P = Capacitor.Plugins, data = await new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
      const w = await P.Filesystem.writeFile({ path: `share-${Date.now()}.png`, data, directory: 'CACHE' });
      await P.Share.share({ title: '紙片人遊樂園', text: `我在「${g.name}」拿到 ${Math.floor(g.score || 0)} 分！`, files: [w.uri] });
    } catch (e) { if (!/cancel/i.test(String(e && e.message))) console.warn('share failed', e); }
    return;
  }
  try {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: '紙片人遊樂園', text: `我在「${g.name}」拿到 ${Math.floor(g.score || 0)} 分！` }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// 家長關卡：分享（圖裡有紙片人照片）前請大人回答一題乘法（兒童 App 規定）
function parentGate(why = '分享之前，請大人回答：', share = why === '分享之前，請大人回答：') {
  return new Promise(done => {
    const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4), box = $('gate'), inp = $('gateIn');
    $('gateWhy').textContent = why; $('gateNote').hidden = !share; $('gateQ').textContent = `${a} × ${b} = ?`; $('gateErr').textContent = ''; inp.value = '';
    box.classList.remove('hidden'); setTimeout(() => inp.focus(), 50);
    const close = ok => { box.classList.add('hidden'); $('gateOk').onclick = $('gateNo').onclick = inp.onkeydown = null; done(ok); };
    const check = () => { if (+inp.value.trim() === a * b && inp.value.trim() !== '') { Sfx.play('click'); close(true); } else { Sfx.play('nope'); close(false); } };
    $('gateOk').onclick = check; inp.onkeydown = e => { if (e.key === 'Enter') check(); };
    $('gateNo').onclick = () => { Sfx.play('click'); close(false); };
  });
}
$('rsShare').onclick = async () => { Sfx.play('click'); if (await parentGate()) shareResult(); };

// ---- PWA：離線也能玩、可以加到主畫面 ----
// Android App（Capacitor）裡檔案本來就在手機上，不用 service worker，也不用「加到主畫面」
const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
if (NATIVE) document.documentElement.classList.add('native');
// Android 返回鍵：回上一個畫面；只有在首頁按才離開 App
function backButton() {
  const vis = id => $(id) && !$(id).classList.contains('hidden'), st = App.state;
  if (vis('gate')) return $('gateNo').click(), true;
  if (vis('buyBox')) return $('buyNo').click(), true;
  if (vis('fbBox')) return $('fbCancel').click(), true;
  if (vis('installTip')) return $('installTip').classList.add('hidden'), true;
  if (st === 'play') return App.pause(), true;
  if (st === 'cam') return $('camCancel').click(), true;
  if (st === 'pause') return $('psQuit').click(), true;
  if (st === 'result') return $('rsBack').click(), true;
  if (st === 'ready') return Sfx.play('click'), App.go('select'), true;
  if (st === 'select' || st === 'maker') return Sfx.play('click'), App.go('home'), true;
  return false;   // 首頁
}
if (NATIVE && Capacitor.Plugins.App) Capacitor.Plugins.App.addListener('backButton', () => { if (!backButton()) Capacitor.Plugins.App.exitApp(); });
if (!NATIVE && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
let installEvt = null;
const standalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('bInstall').classList.remove('hidden'); });
addEventListener('appinstalled', () => { installEvt = null; $('bInstall').classList.add('hidden'); $('installTip').classList.add('hidden'); });
if (isIOS && !standalone() && !NATIVE) $('bInstall').classList.remove('hidden');
$('bInstall').onclick = async () => {
  Sfx.play('click');
  if (installEvt) { try { installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('bInstall').classList.add('hidden'); return; } catch (e) {} }
  $('installTip').innerHTML = !isIOS ? '請用瀏覽器選單裡的「安裝應用程式」或「加到主畫面」。' : 'iPhone / iPad：用 <b>Safari</b> 開這個網頁 → 點下面的 <b>分享</b> 按鈕（方塊加箭頭）→ 選 <b>加入主畫面</b>。';
  $('installTip').classList.toggle('hidden');
};

// ---- 換角色（人 / 寵物 / 預設）----
const CHAR_NAMES = { me: '🙋 我', pet: '🐶 寵物', default: '🧒 預設' };
function charCycle() { return ['me', 'pet', 'default'].filter(s => s === 'default' || App.chars[s]); }
function syncCharBtn() {
  const list = charCycle(), b = $('bChar');
  b.classList.toggle('hidden', list.length < 2);
  b.textContent = `🔄 換角色（現在：${CHAR_NAMES[App.charSlot].slice(2).trim()}）`;
  $('bMake').textContent = App.chars.me || App.chars.pet ? '📷 換 / 做紙片人' : '📷 做我的紙片人';
  $('mkDelete').classList.toggle('hidden', !(App.chars.me || App.chars.pet));
}
// 刪除拍過的紙片人（照片只存在這台裝置，玩家要能自己刪掉）
$('mkDelete').onclick = async () => {
  Sfx.play('click');
  if (!confirm(tr('要刪除拍過的紙片人嗎？刪除後不能復原。'))) return;
  await Promise.all([Store.clearChar('me'), Store.clearChar('pet')]);
  App.chars = { me: null, pet: null }; App.useChar('default');
  alert(tr('已經刪除了。'));
};
$('bChar').onclick = () => {
  Sfx.play('click'); const list = charCycle(), i = list.indexOf(App.charSlot);
  App.useChar(list[(i + 1) % list.length]); FX.burst(V.W / 2, V.H * 0.6, 16, undefined, 0.7);
};

// ---- 開始 ----
addEventListener('resize', resize);
resize(); syncSound();
(async () => {
  const [me, pet] = await Promise.all([Store.loadChar('me'), Store.loadChar('pet')]);
  App.chars = { me, pet };
  try { App.useChar(Store.get('active', me ? 'me' : pet ? 'pet' : 'default')); } catch (e) { console.error(e); App.useChar('default'); }
  App.go('home');
  requestAnimationFrame(frame);
  if (/#play-(\w+)/.test(location.hash)) { const g = GAMES.find(g => g.id === RegExp.$1); if (g) App.startGame(g); }
})();
