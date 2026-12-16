'use strict';
// 拳擊不倒翁（id 仍是 boxing，在免費區）：點哪裡就打哪裡（頭或肚子）。對手會被打扁、晃來晃去、貼星星貼紙，元氣用完就 K.O. 飛出場外。
// 2026-12-16 為了內容分級拿到普遍級：被打的不再是紙片人或照片，改成卡通對手，每回合換一種造型（STYLES）。
// 台詞不哭、不求饒、不喊痛，也沒有血條（兒童 App 規定）。
const BOX_STYLES = [
  { name: '不倒翁', body: { cy: -0.25, rx: 0.27, ry: 0.26 }, head: { cy: -0.6, r: 0.17 }, hand: '#e5484d',
    drawBody(c, U) {
      Paper.shape(c, cc => cc.ellipse(0, -0.25 * U, 0.27 * U, 0.26 * U, 0, 0, Math.PI * 2), '#e5484d', { border: 5, blur: 6 });
      c.strokeStyle = '#ffd23f'; c.lineWidth = 0.014 * U; c.lineCap = 'round';
      for (const k of [-1, 1]) { c.beginPath(); c.arc(k * 0.1 * U, -0.16 * U, 0.07 * U, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      Paper.circle(c, 0, -0.22 * U, 0.075 * U, '#ffd23f', { border: 3, shadow: false });
    },
    drawHead(c, R) { Paper.circle(c, 0, 0, R * 1.15, '#e5484d', { border: 4, shadow: false }); Paper.circle(c, 0, R * 0.08, R * 0.86, '#ffe6cc', { border: 0, shadow: false }); },
    face: 0.86 },
  { name: '沙包', body: { cy: -0.28, rx: 0.19, ry: 0.28 }, head: { cy: -0.62, r: 0.16 }, hand: '#e0573c',
    drawBody(c, U) {
      Paper.rect(c, -0.19 * U, -0.56 * U, 0.38 * U, 0.56 * U, '#c48f5c', 0.12 * U, { border: 5, blur: 6 });
      c.fillStyle = '#e0573c'; c.fillRect(-0.19 * U, -0.33 * U, 0.38 * U, 0.05 * U);
      c.strokeStyle = 'rgba(90,55,25,0.55)'; c.lineWidth = 0.008 * U; c.setLineDash([0.025 * U, 0.02 * U]);
      for (const x of [-0.13, 0.13]) { c.beginPath(); c.moveTo(x * U, -0.5 * U); c.lineTo(x * U, -0.06 * U); c.stroke(); }
      c.setLineDash([]);
    },
    drawHead(c, R) {
      c.strokeStyle = '#8a8a8a'; c.lineWidth = R * 0.1; c.beginPath(); c.arc(0, -R * 1.18, R * 0.22, 0, Math.PI * 2); c.stroke();
      Paper.circle(c, 0, 0, R, '#d09a66', { border: 4, shadow: false });
    },
    face: 0.95 },
  { name: '雪人', body: { cy: -0.25, rx: 0.25, ry: 0.25 }, head: { cy: -0.62, r: 0.16 }, hand: '#e0573c', nose: 'carrot',
    drawBody(c, U) {
      Paper.circle(c, 0, -0.25 * U, 0.25 * U, '#ffffff', { border: 5, blur: 6, edge: '#cfe0ee' });
      c.fillStyle = '#3a3f55'; for (const y of [-0.34, -0.24, -0.14]) { c.beginPath(); c.arc(0, y * U, 0.022 * U, 0, Math.PI * 2); c.fill(); }
      Paper.rect(c, -0.17 * U, -0.5 * U, 0.34 * U, 0.06 * U, '#e0573c', 0.03 * U, { border: 3, shadow: false });
      Paper.rect(c, 0.06 * U, -0.47 * U, 0.06 * U, 0.15 * U, '#e0573c', 0.02 * U, { border: 3, shadow: false });
    },
    drawHead(c, R) {
      Paper.circle(c, 0, 0, R, '#ffffff', { border: 4, shadow: false, edge: '#cfe0ee' });
      Paper.rect(c, -R * 0.62, -R * 1.65, R * 1.24, R * 0.9, '#333a4a', R * 0.1, { border: 3, shadow: false });
      Paper.rect(c, -R * 0.95, -R * 0.85, R * 1.9, R * 0.2, '#333a4a', R * 0.1, { border: 3, shadow: false });
    },
    face: 1 },
  { name: '南瓜', body: { cy: -0.24, rx: 0.23, ry: 0.24 }, head: { cy: -0.6, r: 0.18 }, hand: '#2f7d47',
    drawBody(c, U) {
      Paper.shape(c, cc => cc.ellipse(0, -0.24 * U, 0.23 * U, 0.24 * U, 0, 0, Math.PI * 2), '#4f9e5a', { border: 5, blur: 6 });
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 0.02 * U; for (const y of [-0.3, -0.2]) { c.beginPath(); c.moveTo(-0.2 * U, y * U); c.lineTo(0.2 * U, y * U); c.stroke(); }
    },
    drawHead(c, R) {
      Paper.rect(c, -R * 0.1, -R * 1.25, R * 0.2, R * 0.4, '#4f7a2a', R * 0.08, { border: 3, shadow: false });
      Paper.shape(c, cc => { cc.ellipse(-R * 0.45, 0, R * 0.65, R * 0.95, 0, 0, Math.PI * 2); cc.moveTo(R * 1.1, 0); cc.ellipse(R * 0.45, 0, R * 0.65, R * 0.95, 0, 0, Math.PI * 2); }, '#f08a24', { border: 4, shadow: false });
      Paper.shape(c, cc => cc.ellipse(0, 0, R * 0.6, R * 1.02, 0, 0, Math.PI * 2), '#f7a03c', { border: 0, shadow: false });
    },
    face: 0.9 },
  { name: '機器人', body: { cy: -0.27, rx: 0.22, ry: 0.25 }, head: { cy: -0.64, r: 0.16 }, hand: '#6f8fb3',
    drawBody(c, U) {
      for (const x of [-0.13, 0.05]) Paper.rect(c, x * U, -0.06 * U, 0.08 * U, 0.06 * U, '#6f8fb3', 0.015 * U, { border: 3, shadow: false });
      Paper.rect(c, -0.22 * U, -0.52 * U, 0.44 * U, 0.47 * U, '#8fb3d9', 0.06 * U, { border: 5, blur: 6 });
      Paper.rect(c, -0.13 * U, -0.42 * U, 0.26 * U, 0.2 * U, '#e9f2fb', 0.03 * U, { border: 0, shadow: false });
      [['#ff6b6b', -0.07], ['#ffd23f', 0], ['#5fc96b', 0.07]].forEach(([col, x]) => { c.fillStyle = col; c.beginPath(); c.arc(x * U, -0.32 * U, 0.025 * U, 0, Math.PI * 2); c.fill(); });
    },
    drawHead(c, R) {
      c.strokeStyle = '#6f8fb3'; c.lineWidth = R * 0.1; c.beginPath(); c.moveTo(0, -R * 0.9); c.lineTo(0, -R * 1.35); c.stroke();
      Paper.circle(c, 0, -R * 1.4, R * 0.16, '#ff6b6b', { border: 3, shadow: false });
      for (const k of [-1, 1]) Paper.rect(c, k > 0 ? R * 0.95 : -R * 1.2, -R * 0.3, R * 0.25, R * 0.6, '#6f8fb3', R * 0.08, { border: 3, shadow: false });
      Paper.rect(c, -R, -R * 0.9, R * 2, R * 1.8, '#a9c4e0', R * 0.35, { border: 4, shadow: false });
    },
    face: 0.95 },
];
registerGame({
  id: 'boxing', name: '拳擊不倒翁', icon: '🥊', color: '#d94b4b',
  desc: '戴上拳擊手套，把各種不倒翁打飛出場外！',
  howto: '點對手的頭或肚子出拳（鍵盤：空白鍵打頭、↓ 打肚子）。它舉手擋臉時就打肚子！每一回合會換一個新造型的對手，連打有加成，K.O. 一次多 100 分，限時 45 秒。',
  TIME: 45,
  LINES: {
    hit: ['哎喲！', '手套好軟喔～', '嘿！偷襲！', '哇～', '晃～晃～', '你來真的？', '好快的拳！', '眼冒金星了～', '不算不算！', '嚇我一跳！', '我不會倒的！', '有話好說！'],
    body: ['噗！', '肚子好癢～', '哈哈好癢！', '咕嚕～'],
    dodge: ['打不到～', '嘿嘿！', '太慢了！', '閃！'],
    guard: ['擋住了！', '沒用的～', '鐵壁防禦！'],
    enter: ['我不服！再來！', '剛剛是意外！', '這次不會輸！', '我還沒認真！'],
    taunt: ['來啊～', '就這樣？', '打我啊～', '你是不是在發呆？'],
    ko: ['我會回來的～～', '飛～～～', '下次再比～'],
  },

  start() {
    this.t = 0; this.left = this.TIME; this.score = 0; this.round = 1; this.kos = 0; this.over = false; this.overText = '時間到！';
    this.sty0 = Math.floor(Math.random() * BOX_STYLES.length);
    this.newRound(true);
    this.punches = []; this.nextHand = 'L'; this.combo = 0; this.lastDodge = -9; this.lastHit = -9; this.lastAct = 0; this.bubble = null; this.hintGuard = false;
    this.crowd = Array.from({ length: 40 }, (_, i) => ({ x: Math.random(), row: i % 3, c: pick(['#6a5a8c', '#7a6aa0', '#5a4a7a', '#8a7ab0', '#4f6a9a']), j: 0, ph: rand(0, 6) }));
  },
  newRound(first) {
    this.maxHp = 100 + (this.round - 1) * 35; this.hp = this.maxHp;
    this.sty = BOX_STYLES[(this.sty0 + this.round - 1) % BOX_STYLES.length];
    this.st = first ? 'fight' : 'enter'; this.stT = 0;
    this.sp = { rot: 0, rotV: 0, head: 0, headV: 0, hsx: 1, hsxV: 0, sq: 1, sqV: 0, dodge: 0, dodgeV: 0 };
    this.flip = 0; this.flail = 0; this.guard = 0; this.nextGuard = rand(3, 5); this.ko = null; this.stickers = [];
    this.swaySp = 1.2 + this.round * 0.25; this.swayR = Math.min(V.W * 0.18, 40 + this.round * 25);
  },

  get floor() { return V.H * 0.9; },
  get PH() { return Math.min(V.H * 0.6, V.W * 0.95); },
  get px() { return V.W / 2 + Math.sin(this.t * this.swaySp) * this.swayR + this.sp.dodge; },
  say(kind, force) { if (!force && this.bubble && this.bubble.t < 0.9) return; this.bubble = { s: pick(this.LINES[kind]), t: 0 }; },

  get U() { return this.PH * 1.15; },   // 對手造型的單位長度（造型座標以腳底為原點、往上是負的）
  // 頭、身體在畫面上的位置（hx、bx 相對對手中心；不管旋轉）
  zones() {
    const S = this.sty, U = this.U, fy = this.floor, headR = S.head.r * U, hy = fy + S.head.cy * U;
    return { hx: 0, hy, headR, top: hy - headR, bx: 0, by: fy + S.body.cy * U, bodyRx: S.body.rx * U, bodyRy: S.body.ry * U };
  },

  tap(x, y) {
    if (this.st !== 'fight' && this.st !== 'enter') return;
    const z = this.zones(), px = this.px;
    let part = null;
    if (Math.hypot(x - px - z.hx, y - z.hy) < z.headR * 1.3) part = 'head';
    else if (Math.pow((x - px - z.bx) / z.bodyRx, 2) + Math.pow((y - z.by) / z.bodyRy, 2) < 1.25) part = 'body';
    this.punch(x, y, part);
  },
  key(k) {
    if (this.st !== 'fight') return;
    const z = this.zones();
    if (k === 'space' || k === 'arrowup' || k === 'w' || k === 'z' || k === 'x') this.punch(this.px + z.hx + rand(-10, 10), z.hy, 'head');
    if (k === 'arrowdown' || k === 's' || k === 'c') this.punch(this.px + z.bx + rand(-10, 10), z.by, 'body');
  },

  punch(x, y, part) {
    const hand = this.nextHand; this.nextHand = hand === 'L' ? 'R' : 'L';
    // 閃躲：回合越後面越常閃
    let dodged = false;
    if (part && this.st === 'fight' && Math.random() < Math.min(0.3, 0.05 + this.round * 0.04) && this.t - this.lastDodge > 1.2) {
      dodged = true; this.lastDodge = this.t; this.sp.dodgeV += (hand === 'L' ? 1 : -1) * 1400;
    }
    this.punches.push({ hand, x, y, t: 0, part: dodged ? null : part, dodged, done: false });
    this.lastAct = this.t;
  },

  impact(p) {
    const dir = p.hand === 'L' ? 1 : -1, sp = this.sp;
    if (p.dodged) { Sfx.play('whiff'); FX.text(p.x, p.y - 40, 'MISS', '#888', 34); this.say('dodge', true); this.combo = 0; return; }
    if (!p.part) { Sfx.play('whiff'); this.combo = 0; return; }
    if (p.part === 'head' && this.guard > 0) {
      Sfx.play('block'); sp.rotV += dir * 1.5; FX.text(p.x, p.y - 40, '擋住！', '#4d6bd9', 34); this.say('guard');
      if (!this.hintGuard) { this.hintGuard = true; const z = this.zones(); FX.text(this.px + z.bx, z.by + z.bodyRy, '打肚子！', '#e0573c', 40); }
      this.combo = 0; return;
    }
    this.combo = this.t - this.lastHit < 0.8 ? this.combo + 1 : 1; this.lastHit = this.t;
    const crit = Math.random() < 0.12, head = p.part === 'head';
    let dmg = (head ? rand(8, 11) : rand(5, 7)) * (1 + Math.min(10, this.combo - 1) * 0.06) * (crit ? 2.2 : 1);
    dmg = Math.round(dmg);
    this.hp -= dmg; this.score += dmg;
    // 反應：頭被打扁、整個人甩、手亂揮；會心一擊會被打到紙片翻面
    if (head) { sp.headV += dir * 16; sp.hsx = 0.62; sp.rotV += dir * 3.5; }
    else { sp.sq = 0.8; sp.rotV += dir * 2.2; sp.headV -= dir * 6; }
    if (crit) { sp.rotV += dir * 7; this.flip = 1; }
    this.flail = 0.45;
    Sfx.play(crit ? 'crit' : 'punch'); V.shake = crit ? 16 : 7;
    this.pow(p.x, p.y, crit ? '會心一擊！' : pick(head ? ['砰！', '啪！', 'POW!', '咚！'] : ['噗！', '碰！', 'BAM!']), crit);
    if (this.combo >= 3) FX.text(p.x, p.y + 50, `${this.combo} 連打！`, '#ff8a00', 26);
    FX.burst(p.x, p.y, crit ? 16 : 7, ['#ffd23f', '#fff6c8', '#ff6b6b'], crit ? 1 : 0.6);
    // 星星貼紙
    // 位置用頭半徑／身體半徑的比例記
    if (this.stickers.length < 10 && Math.random() < 0.75) {
      if (head) this.stickers.push({ part: 'head', x: rand(-0.6, 0.6), y: rand(-0.65, -0.35), r: rand(-0.8, 0.8) });
      else this.stickers.push({ part: 'body', x: rand(-0.6, 0.6), y: rand(-0.3, 0.6), r: rand(-0.8, 0.8) });
    }
    for (const c of this.crowd) c.j = 0.4;
    if (this.hp <= 0) this.knockout(dir); else this.say(head ? 'hit' : 'body');
  },
  pow(x, y, s, big) { this.pows = this.pows || []; this.pows.push({ x, y, s, t: 0, big, r: rand(-0.3, 0.3) }); },

  knockout(dir) {
    this.hp = 0; this.kos++; this.score += 100; this.st = 'ko'; this.stT = 0;
    this.ko = { x: 0, y: 0, vx: dir * rand(350, 550), vy: -1500, spin: dir * 14 };
    Sfx.play('bell'); FX.burst(V.W / 2, V.H * 0.4, 40, undefined, 1.3); this.say('ko', true);
    this.punches = [];
  },

  spring(dt) {
    const s = this.sp, k = 160, c = 9;
    const step = (x, v, rest = 0, kk = k, cc = c) => { const a = -kk * (s[x] - rest) - cc * s[v]; s[v] += a * dt; s[x] += s[v] * dt; };
    step('rot', 'rotV'); step('head', 'headV', 0, 200, 8); step('hsx', 'hsxV', 1, 260, 10); step('sq', 'sqV', 1, 300, 12); step('dodge', 'dodgeV', 0, 30, 8);
    s.rot = clamp(s.rot, -1.1, 1.1); s.head = clamp(s.head, -0.9, 0.9);
  },

  update(dt) {
    this.t += dt; this.stT += dt; this.left -= dt;
    if (this.left <= 0) { this.left = 0; this.over = true; this.overText = this.kos ? `時間到！K.O. ${this.kos} 次` : '時間到！'; return; }
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t > 1.6) this.bubble = null; }
    for (const c of this.crowd) c.j = Math.max(0, c.j - dt);
    if (this.pows) { for (const p of this.pows) p.t += dt; this.pows = this.pows.filter(p => p.t < 0.45); }
    // 拳頭：出拳 0.07 秒打到，再收回
    for (const p of this.punches) { p.t += dt; if (!p.done && p.t >= 0.07) { p.done = true; this.impact(p); } }
    this.punches = this.punches.filter(p => p.t < 0.3);
    this.flail = Math.max(0, this.flail - dt);
    this.flip = Math.max(0, this.flip - dt * 1.8);
    this.spring(dt);

    if (this.st === 'fight') {
      // 擋臉：每隔幾秒舉手擋一下
      this.guard = Math.max(0, this.guard - dt); this.nextGuard -= dt;
      if (this.nextGuard <= 0 && this.round >= 1) { this.guard = rand(1.0, 1.6); this.nextGuard = rand(3.5, 6) / Math.min(2, 0.8 + this.round * 0.2) + this.guard; }
      if (this.t - this.lastAct > 4.5 && !this.bubble) { this.say('taunt'); this.lastAct = this.t; }
    } else if (this.st === 'ko') {
      const k = this.ko; k.vy += 1500 * dt; k.x += k.vx * dt; k.y += k.vy * dt;
      if (this.stT > 1.7) { this.round++; this.newRound(false); }
    } else if (this.st === 'enter') {
      if (this.stT > 0.9 && !this.landed) { this.landed = true; this.sp.sq = 0.7; Sfx.play('boing'); this.say('enter', true); FX.burst(this.px, this.floor, 10, ['#e9d9b6'], 0.5); FX.text(V.W / 2, V.H * 0.3, `第 ${this.round} 回合`, '#e0573c', 50); }
      if (this.stT > 1.3) { this.st = 'fight'; this.landed = false; }
    }
  },

  // ---- 畫面 ----
  drawRing(c) {
    const W = V.W, H = V.H, fy = this.floor;
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2140'); g.addColorStop(1, '#4b3a6b');
    c.fillStyle = g; c.fillRect(-20, -20, W + 40, H + 40);
    // 聚光燈
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [x0, sw] of [[W * 0.2, 0.25], [W * 0.8, -0.25]]) {
      const lg = c.createLinearGradient(0, 0, 0, fy); lg.addColorStop(0, 'rgba(255,240,190,0.28)'); lg.addColorStop(1, 'rgba(255,240,190,0.02)');
      c.fillStyle = lg; c.beginPath(); c.moveTo(x0 - 20, -10); c.lineTo(x0 + 20, -10); c.lineTo(W / 2 + W * sw * 0.2 + 200, fy); c.lineTo(W / 2 + W * sw * 0.2 - 200, fy); c.closePath(); c.fill();
    }
    c.restore();
    // 觀眾（紙剪的人頭）
    const cy0 = fy - this.PH * 0.75;
    for (const p of this.crowd) {
      const y = cy0 + p.row * 34 - (p.j > 0 ? Math.abs(Math.sin(p.j * 20)) * 16 : Math.abs(Math.sin(this.t * 2 + p.ph)) * 3), x = p.x * (W + 60) - 30;
      Paper.circle(c, x, y, 22, p.c, { border: 2, blur: 0, shadow: false, edge: '#8a7ab0' });
      Paper.rect(c, x - 26, y + 18, 52, 60, p.c, 14, { border: 2, shadow: false, edge: '#8a7ab0' });
    }
    // 擂台地板
    Paper.shape(c, cc => { cc.moveTo(-40, fy - 30); cc.lineTo(W + 40, fy - 30); cc.lineTo(W + 40, H + 30); cc.lineTo(-40, H + 30); cc.closePath(); }, '#3b6fd1', { border: 6 });
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-40, fy + 20, W + 80, 8);
    // 後面的繩子和柱子
    const postX = [W * 0.04, W * 0.96];
    for (const [i, col] of ['#e94b4b', '#fffdf5', '#3b6fd1'].entries()) {
      const y = fy - this.PH * (0.28 + i * 0.17);
      Paper.shape(c, cc => { cc.rect(postX[0], y - 5, postX[1] - postX[0], 10); }, col, { border: 3, blur: 4 });
    }
    for (const x of postX) Paper.rect(c, x - 12, fy - this.PH * 0.8, 24, this.PH * 0.8, '#c9c2b0', 6, { border: 4 });
  },

  drawGlove(c, x, y, s, ang) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
    Paper.rect(c, -34, 30, 68, 50, '#fffdf5', 12, { border: 4 });                        // 袖口
    Paper.shape(c, cc => { cc.ellipse(0, -10, 58, 62, 0, 0, Math.PI * 2); }, '#e23b3b', { border: 6 });
    Paper.shape(c, cc => { cc.ellipse(-48, 10, 20, 30, -0.5, 0, Math.PI * 2); }, '#d13030', { border: 4, blur: 3 });  // 大拇指
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-18, -38, 18, 10, -0.5, 0, Math.PI * 2); c.fill();
    c.restore();
  },

  drawBubble(c, x, y) {
    const b = this.bubble; if (!b) return;
    const pop = Math.min(1, b.t * 8), a = Math.min(1, (1.6 - b.t) * 4);
    c.save(); c.globalAlpha = a; c.font = '900 28px "Noto Sans TC", system-ui, sans-serif';
    const w = c.measureText(b.s).width + 34, h = 54, bx = clamp(x, 10, V.W - w - 10), by = y - h;
    c.translate(bx + w / 2, by + h / 2); c.scale(pop, pop); c.translate(-(bx + w / 2), -(by + h / 2));
    Paper.shape(c, cc => { Paper.rrect(cc, bx, by, w, h, 18); cc.moveTo(bx + 24, by + h - 2); cc.lineTo(bx + 4, by + h + 24); cc.lineTo(bx + 48, by + h - 2); }, '#fffdf5', { border: 0 });
    c.strokeStyle = '#4a3520'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); Paper.rrect(c, bx, by, w, h, 18); c.stroke();
    c.fillStyle = '#4a3520'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.s, bx + w / 2, by + h / 2 + 1);
    c.restore();
  },

  // 卡通對手（造型座標：腳底為原點，往上是負的，單位 U）
  drawFoe(c, x, y, rot, sx, sy, pivot, mood, bob) {
    const S = this.sty, U = this.U, sp = this.sp, t = this.t, R = S.head.r * U, B = S.body;
    c.save(); c.translate(x, y + pivot * U); c.rotate(rot); c.scale(sx, sy); c.translate(0, -pivot * U);
    S.drawBody(c, U);
    this.drawStickers(c, 'body', 0, B.cy * U, B.rx * U, B.ry * U, U);
    // 頭：繞脖子歪、被打扁
    c.save(); c.translate(0, S.head.cy * U + R); c.rotate(sp.head * 0.5); c.translate(0, -R); c.scale(sp.hsx, 2 - sp.hsx);
    S.drawHead(c, R);
    this.drawFace(c, R * S.face, mood, S.nose);
    this.drawStickers(c, 'head', 0, 0, R, R, U);
    c.restore();
    // 兩隻小拳頭
    const sh = B.cy - B.ry * 0.35, fl = this.flail * 4;
    for (const k of [-1, 1]) {
      let hx = k * (B.rx + 0.05), hy = B.cy - 0.02 - bob * 0.02;
      if (mood === 'guard') { hx = k * 0.08; hy = S.head.cy + 0.04; }
      else if (mood === 'hit' || mood === 'ko') { const a = -Math.PI / 2 + k * (1.2 + Math.sin(t * (k > 0 ? 37 : 40)) * 0.6 * Math.max(fl, mood === 'ko' ? 1 : 0)); hx = k * B.rx * 0.85 + Math.cos(a) * 0.16; hy = sh + Math.sin(a) * 0.16; }
      c.strokeStyle = S.hand; c.lineWidth = 0.035 * U; c.lineCap = 'round';
      c.beginPath(); c.moveTo(k * B.rx * 0.85 * U, sh * U); c.lineTo(hx * U, hy * U); c.stroke();
      Paper.circle(c, hx * U, hy * U, 0.055 * U, S.hand, { border: 3, shadow: false });
    }
    c.restore();
  },
  drawStickers(c, part, cx, cy, rx, ry, U) {
    const sz = 0.035 * U;
    for (const s of this.stickers) if (s.part === part) {
      c.save(); c.translate(cx + s.x * rx, cy + s.y * ry); c.rotate(s.r);
      Paper.star(c, 0, 0, sz, '#ffd23f', 0, { border: sz * 0.14, shadow: false });
      c.restore();
    }
  },
  // 表情：normal 笑咪咪、guard 閉眼笑、hit 眼睛 > <、ko 轉圈圈
  drawFace(c, R, mood, nose) {
    const ink = '#3a2a20', ex = R * 0.38, ey = -R * 0.05, e = R * 0.13;
    c.save(); c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = R * 0.08; c.lineCap = 'round'; c.lineJoin = 'round';
    c.fillStyle = 'rgba(255,120,140,0.45)'; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * R * 0.6, R * 0.22, R * 0.14, R * 0.09, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = ink;
    for (const k of [-1, 1]) {
      const cx = k * ex;
      c.beginPath();
      if (mood === 'normal') { c.arc(cx, ey, e, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(cx - e * 0.3, ey - e * 0.35, e * 0.35, 0, Math.PI * 2); c.fill(); c.fillStyle = ink; continue; }
      if (mood === 'guard') c.arc(cx, ey + e * 0.4, e, Math.PI * 1.15, Math.PI * 1.85);
      else if (mood === 'hit') { c.moveTo(cx - k * e, ey - e); c.lineTo(cx + k * e, ey); c.lineTo(cx - k * e, ey + e); }
      else for (let a = 0; a < Math.PI * 4; a += 0.3) { const r = e * 1.2 * a / (Math.PI * 4); c.lineTo(cx + Math.cos(a + this.t * 8) * r, ey + Math.sin(a + this.t * 8) * r); }
      c.stroke();
    }
    c.beginPath();
    if (mood === 'hit') { c.arc(0, R * 0.38, R * 0.11, 0, Math.PI * 2); c.stroke(); }
    else if (mood === 'ko') { for (let i = 0; i <= 8; i++) c.lineTo(-R * 0.25 + i * R * 0.0625, R * 0.4 + (i % 2 ? R * 0.05 : -R * 0.05)); c.stroke(); }
    else { c.arc(0, R * 0.2, R * 0.25, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); }
    if (nose === 'carrot') { c.fillStyle = '#f08a24'; c.beginPath(); c.moveTo(0, R * 0.02); c.lineTo(R * 0.45, R * 0.12); c.lineTo(0, R * 0.2); c.closePath(); c.fill(); }
    c.restore();
  },

  draw(c) {
    this.drawRing(c);
    const fy = this.floor, sp = this.sp, t = this.t;
    let x = this.px, y = fy;
    // 姿勢：不倒翁以腳底為支點左右晃；頭被打會歪、被打扁；擋臉時兩隻小拳頭舉到臉前；被打時手亂揮
    const bob = Math.abs(Math.sin(t * 5));
    let rot = sp.rot, sx = 2 - sp.sq, sy = sp.sq * (1 - bob * 0.02), pivot = 0, mood = 'normal';
    if (this.guard > 0 && this.st === 'fight') mood = 'guard';
    if (this.flail > 0) mood = 'hit';
    if (this.flip > 0) sx *= Math.cos((1 - this.flip) * Math.PI * 2);   // 被打到紙片翻一圈
    if (this.st === 'ko') {
      const k = this.ko; x += k.x; y += k.y; rot = k.spin * this.stT; pivot = -0.4; mood = 'ko';
      const s = Math.max(0.15, 1 - this.stT * 0.45); sx = Math.cos(this.stT * 9) * s; sy = s;
    } else if (this.st === 'enter') {
      const d = Math.min(1, this.stT / 0.9); y = fy - (1 - d * d) * V.H; rot = Math.sin(this.stT * 9) * 0.3 * (1 - d);
    }
    if (this.st !== 'ko') { c.fillStyle = 'rgba(10,10,40,0.35)'; c.beginPath(); c.ellipse(this.px, fy + 4, this.PH * 0.2, this.PH * 0.035, 0, 0, Math.PI * 2); c.fill(); }
    this.drawFoe(c, x, y, rot, sx, sy, pivot, mood, bob);
    // 對話框
    if (this.st !== 'ko' || this.stT < 0.8) { const z = this.zones(); this.drawBubble(c, (this.st === 'ko' ? x : this.px) + z.hx + z.headR * 0.9, (this.st === 'ko' ? y - this.PH : z.top) + 10); }
    // 打擊字
    for (const p of this.pows || []) {
      const s = (p.big ? 1.5 : 1) * (0.6 + Math.min(1, p.t * 12) * 0.6);
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(s, s); c.globalAlpha = Math.min(1, (0.45 - p.t) * 6);
      Paper.star(c, 0, 0, 62, p.big ? '#ff4d4d' : '#ffd23f', 0, { border: 5 });
      c.font = '900 30px "Noto Sans TC", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 6; c.strokeStyle = '#fffdf5'; c.strokeText(p.s, 0, 2); c.fillStyle = p.big ? '#fff' : '#d9452b'; if (p.big) { c.strokeStyle = '#a01818'; c.strokeText(p.s, 0, 2); } c.fillText(p.s, 0, 2);
      c.restore();
    }
    // K.O. 大字
    if (this.st === 'ko') {
      const s = Math.min(1, this.stT * 5) * (1 + Math.sin(this.stT * 10) * 0.04);
      c.save(); c.translate(V.W / 2, V.H * 0.38); c.rotate(-0.12); c.scale(s, s);
      c.font = '900 120px "Noto Sans TC", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.lineWidth = 22; c.strokeStyle = '#fffdf5'; c.strokeText('K.O.!', 0, 0); c.fillStyle = '#e23b3b'; c.fillText('K.O.!', 0, 0);
      c.restore();
    }
    // 拳擊手套：沒出拳時在下面兩邊待命；出拳時飛向點的位置、越遠越小
    const base = { L: { x: V.W * 0.18, y: V.H * 1.02 }, R: { x: V.W * 0.82, y: V.H * 1.02 } };
    for (const h of ['L', 'R']) {
      const p = this.punches.filter(q => q.hand === h).pop();
      let gx = base[h].x + Math.sin(t * 4 + (h === 'L' ? 0 : 2)) * 6, gy = base[h].y + Math.cos(t * 4) * 6, gs = 1, ga = h === 'L' ? 0.5 : -0.5;
      if (p) {
        const k = p.t < 0.07 ? p.t / 0.07 : p.t < 0.11 ? 1 : Math.max(0, 1 - (p.t - 0.11) / 0.19);
        const e = 1 - (1 - k) * (1 - k);
        gx += (p.x - gx) * e; gy += (p.y + 40 - gy) * e; gs = 1 - 0.4 * e; ga = Math.atan2(p.x - base[h].x, -(p.y - base[h].y)) * e + ga * (1 - e);
      }
      const sc = Math.min(1, V.W / 700) * 1.05;
      this.drawGlove(c, gx, gy, gs * sc, ga);
    }
    // 元氣條（不用紅綠的血條顏色）
    const bw = Math.min(440, V.W * 0.62), bx = (V.W - bw) / 2, by = 76;
    Paper.rect(c, bx, by, bw, 26, '#4a3a6a', 13, { border: 4 });
    const f = clamp(this.hp / this.maxHp, 0, 1);
    if (f > 0) { c.fillStyle = '#ffc23d'; c.beginPath(); Paper.rrect(c, bx + 3, by + 3, (bw - 6) * f, 20, 10); c.fill(); }
    c.font = '900 18px "Noto Sans TC", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 5; c.strokeStyle = '#4a3a6a'; const lab = `第 ${this.round} 回合：${this.sty.name}`; c.strokeText(lab, V.W / 2, by + 13); c.fillStyle = '#fff'; c.fillText(lab, V.W / 2, by + 13);
  },
  hud() { return { L: `<b>${this.score}</b> 分${this.combo >= 3 ? `　<span class="combo">${this.combo} 連打</span>` : ''}`, R: `K.O. ${this.kos}　⏱ ${Math.ceil(this.left)}` }; },
});
