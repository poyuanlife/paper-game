'use strict';
// 音樂遊戲（四）：紙片人樂隊遊行（小號）、街頭手風琴、大提琴二重奏（共用 Music.rhythmGame，見 js/music.js）

const MUSIC_DO = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'];
const MUSIC_RAINBOW = ['#e8453c', '#ff8a1f', '#ffcc1f', '#45ad4a', '#2fa5c9', '#3f6fe0', '#9b5bd6', '#ff7eb6'];
// 音高 → Do Re Mi 第幾個鍵（8 個鍵：Do 到高音 Do）
function musicKeyOf(m, hiDo) { if (m >= hiDo) return 7; const pc = ((m % 12) + 12) % 12, k = [0, 2, 4, 5, 7, 9, 11].indexOf(pc); return k >= 0 ? k : [0, 2, 4, 5, 7, 9, 11].findIndex(v => v > pc); }
// 自由演奏的 8 個圓鍵（兩排交錯）；x0~x1 是範圍，y 是中線
function musicEightKeys(x0, x1, y, rowGap, base, rk = 10) {
  const w = x1 - x0, r = Math.min(40, w / rk);
  return MUSIC_DO.map((label, i) => ({ x: x0 + w * (i + 0.5) / 8, y: y + (i % 2 ? rowGap / 2 : -rowGap / 2), r, c: MUSIC_RAINBOW[i], m: base + [0, 2, 4, 5, 7, 9, 11, 12][i], label, hitK: 1.25 }));
}

// ---- 🎺 紙片人樂隊遊行 ----
registerGame(Music.rhythmGame({
  id: 'trumpet', music: true, name: '紙片人樂隊遊行', icon: '🎺', color: '#e0a21c',
  desc: '吹響小號，帶著動物樂隊一路遊行！',
  howto: '先選一首歌，或選「自由演奏」。音符掉到下面的圓圈時按那一條（或用 A S D F 鍵）；拖著長尾巴的音符要一直按著。自由演奏：按住圓鍵吹，手指滑到別的鍵就換音。',
  inst: 'trumpet', kind: 'lane', hold: true, style: 'band', slide: true, pal: ['#1d1638', '#4a1f4f'],
  freeTag: '按住圓鍵吹，滑過去就換音',
  LANE_C: ['#e8453c', '#ffb020', '#45ad4a', '#3f8fe0'], LANE_M: [60, 64, 67, 72], LANE_L: ['', '', '', ''],
  FRIENDS: ['🐶', '🐱', '🐰', '🐻', '🐷'],
  layout() {
    if (this.mode !== 'free') return musicLanes(this);
    const wide = V.W > V.H * 1.15;
    if (wide) return { wide, T: musicEightKeys(V.W * 0.42, V.W - 30, V.H * 0.66, 90, 60), px: V.W * 0.2, py: V.H * 0.93, ph: Math.min(V.H * 0.6, 420) };
    return { wide, T: musicEightKeys(18, V.W - 18, V.H * 0.8, 92, 60), px: V.W / 2, py: V.H * 0.6, ph: Math.min(V.H * 0.3, 320) };
  },
  laneAt(x, y) { return musicLaneAt(this.layout(), x, y); },
  targetOf: musicLaneOf,
  drawPlayer(c, x, y, h) {
    const t = this.t, step = Math.sin(t * 6), blowing = (this.ch && this.ch.holds.length) || this.held || this.hitT > 0;
    const pose = { aL: 1.55, aLf: 2.1, aR: 1.4, aRf: 2.3, lL: 0.25 * Math.max(0, step), lLf: -0.4 * Math.max(0, step), lR: 0.25 * Math.max(0, -step), lRf: -0.4 * Math.max(0, -step), dy: -Math.abs(step) * 0.02, head: -0.08, sy: blowing ? 1.015 : 1 };
    Puppet.draw(c, App.pup, x, y, h, pose);
    const hd = musicHeadAt(x, y, h);
    Kid.emoji(c, '🎺', hd.x + h * 0.2, hd.y + h * 0.07, h * 0.26, 0);
    if (blowing) for (let i = 0; i < 3; i++) { const p = (t * 1.3 + i / 3) % 1; c.globalAlpha = 1 - p; Kid.text(c, '♪', hd.x + h * 0.35 + p * h * 0.3, hd.y - p * h * 0.3, h * 0.1, '#ffcc1f', 4); c.globalAlpha = 1; }
  },
  scene(c, L, fl) {
    const marching = this.mode === 'play' || this.held || this.hitT > 0;
    this.walk = (this.walk || 0) + (marching ? 1 : 0.2) / 60;
    Paper.bg(c, 'meadow', this.walk * 90, this.t);
    // 彩旗
    const fy = L.wide ? 30 : 128, sp = 70, off = (this.walk * 90 * 0.6) % sp;
    c.strokeStyle = '#8a5a32'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, fy); for (let x = 0; x <= V.W; x += 20) c.lineTo(x, fy + Math.sin(x / 60) * 8); c.stroke();
    for (let x = -off, i = Math.floor(this.walk * 90 * 0.6 / sp); x < V.W + sp; x += sp, i++) { c.fillStyle = MUSIC_RAINBOW[((i % 8) + 8) % 8]; const yy = fy + Math.sin(x / 60) * 8; c.beginPath(); c.moveTo(x - 14, yy); c.lineTo(x + 14, yy); c.lineTo(x, yy + 26); c.closePath(); c.fill(); }
    // 動物樂隊跟在後面
    const n = L.wide ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const fx = L.px - L.ph * (0.42 + i * 0.32), b = Math.abs(Math.sin(this.t * 6 + i * 1.3)) * L.ph * 0.04;
      if (fx < 10) continue;
      Kid.emoji(c, this.FRIENDS[i], fx, L.py - L.ph * 0.18 - b, L.ph * 0.26);
      Kid.emoji(c, ['🥁', '🔔', '🎶'][i % 3], fx + L.ph * 0.08, L.py - L.ph * 0.05 - b, L.ph * 0.14);
    }
    this.drawPlayer(c, L.px, L.py, L.ph);
    if (this.mode === 'play') musicDrawLanes(c, L, this.press);
  },
}));

// ---- 🤹 街頭手風琴 ----
registerGame(Music.rhythmGame({
  id: 'accordion', music: true, name: '街頭手風琴', icon: '🤹', color: '#c93a5a',
  desc: '在街頭拉手風琴，表演得好帽子裡就有好多金幣！',
  howto: '先選一首歌，或選「自由演奏」。圈圈縮小到琴鍵上的時候按那個鍵（或用 A～K 鍵）；外面有虛線的是長音，要一直按著直到圈圈轉完。自由演奏：按住琴鍵就會響，滑到別的鍵就換音。',
  inst: 'accordion', kind: 'ring', hold: true, style: 'band', slide: true, pal: ['#2b1f52', '#5b2f7a'],
  freeTag: '按住琴鍵拉出聲音，滑過去就換音',
  layout() {
    const wide = V.W > V.H * 1.15;
    // 手風琴：左邊風箱、右邊鍵盤（8 個圓鍵兩排交錯）
    const aw = wide ? Math.min(V.W * 0.55, 600) : Math.min(V.W - 24, 560), ah = wide ? Math.min(V.H * 0.42, 260) : Math.min(V.H * 0.26, 250);
    const ax = wide ? V.W * 0.63 : V.W / 2, ay = wide ? V.H * 0.66 : V.H * 0.76;
    const kx0 = ax - aw * 0.13, kx1 = ax + aw / 2 - 10;
    const T = musicEightKeys(kx0, kx1, ay, ah * 0.42, 60, 8.3);
    return wide ? { wide, T, ax, ay, aw, ah, px: V.W * 0.17, py: V.H * 0.94, ph: Math.min(V.H * 0.58, 400), jx: ax, jy: ay - ah * 0.85 }
      : { wide, T, ax, ay, aw, ah, px: V.W * 0.36, py: V.H * 0.56, ph: Math.min(V.H * 0.28, 300), jx: ax, jy: ay - ah * 0.85 };
  },
  targetOf(n) { return musicKeyOf(n.m, 72); },
  drawPlayer(c, x, y, h) {
    const t = this.t, sway = Math.sin(t * 3);
    const pose = { aL: 1.25 + this.squeeze() * 0.25, aLf: 1.6, aR: 1.25, aRf: 1.6, head: 0.12 * sway, rot: 0.05 * sway, dy: -Math.abs(Math.sin(t * 3)) * 0.015, lL: 0.12, lR: 0.12 };
    Puppet.draw(c, App.pup, x, y, h, pose);
  },
  // 風箱開合的程度（彈的時候一直拉）
  squeeze() { return 0.5 + 0.5 * Math.sin((this.bel || 0) * 2.2); },
  scene(c, L, fl) {
    const playing = (this.ch && this.ch.holds.length) || this.held || this.hitT > 0;
    this.bel = (this.bel || 0) + (playing ? 2.2 : 0.3) / 60;
    // 夜晚的街道
    const g = c.createLinearGradient(0, 0, 0, V.H); g.addColorStop(0, '#24305e'); g.addColorStop(1, '#5a4a7a'); c.fillStyle = g; c.fillRect(-20, -20, V.W + 40, V.H + 40);
    for (let i = 0; i < 6; i++) { const bx = i * V.W / 5 - 20, bh = V.H * (0.3 + (i * 37 % 5) * 0.05); Paper.rect(c, bx, V.H * 0.62 - bh, V.W / 5 - 10, bh + 40, ['#3d4a7d', '#4a3d6b', '#35507a'][i % 3], 6, { border: 0, blur: 0 }); for (let k = 0; k < 6; k++) { c.fillStyle = (i + k) % 3 ? 'rgba(255,220,120,0.75)' : 'rgba(255,255,255,0.12)'; c.fillRect(bx + 14 + (k % 2) * 34, V.H * 0.62 - bh + 18 + Math.floor(k / 2) * 40, 20, 24); } }
    c.fillStyle = '#7a6a5a'; c.fillRect(0, V.H * 0.62, V.W, V.H * 0.4);
    c.fillStyle = '#6a5a4a'; for (let x = 0; x < V.W; x += 60) c.fillRect(x, V.H * 0.62, 2, V.H);
    // 路燈
    const lx = L.wide ? V.W * 0.33 : V.W * 0.86; c.fillStyle = '#2a2333'; c.fillRect(lx - 4, V.H * 0.2, 8, V.H * 0.45);
    c.fillStyle = 'rgba(255,230,150,0.25)'; c.beginPath(); c.moveTo(lx, V.H * 0.2); c.lineTo(lx - 90, V.H * 0.65); c.lineTo(lx + 90, V.H * 0.65); c.closePath(); c.fill();
    Paper.circle(c, lx, V.H * 0.2, 16, '#ffe9a0', { border: 3, blur: 10 });
    // 帽子裡的金幣（分數越高越多）
    const hx = L.wide ? L.px + L.ph * 0.42 : V.W * 0.14, hy = L.wide ? L.py - 10 : L.py - 6, coins = Math.min(24, Math.floor((this.mode === 'free' ? this.played * 20 : this.score) / 250));
    Paper.shape(c, cc => { cc.ellipse(hx, hy, 46, 14, 0, 0, Math.PI * 2); }, '#3a2a20', { border: 3, blur: 3 });
    for (let i = 0; i < coins; i++) { c.fillStyle = i % 2 ? '#ffcc1f' : '#f5b400'; c.beginPath(); c.ellipse(hx - 30 + (i * 13) % 60, hy - 4 - Math.floor(i / 5) * 5, 8, 4, 0, 0, Math.PI * 2); c.fill(); }
    this.drawPlayer(c, L.px, L.py, L.ph);
    // 手風琴本體：風箱（左）＋ 鍵盤（右）
    const { ax, ay, aw, ah } = L, sq = this.squeeze(), bw = aw * (0.17 + sq * 0.06), bx0 = ax - aw / 2;
    Paper.rect(c, bx0, ay - ah / 2, aw * 0.1, ah, '#c93a5a', 12, { border: 5, blur: 6 });
    const px0 = bx0 + aw * 0.1, n = 7;
    for (let i = 0; i < n; i++) { const x = px0 + bw * i / n; c.fillStyle = i % 2 ? '#2a2333' : '#3f3550'; c.beginPath(); c.moveTo(x, ay - ah / 2 + 6); c.lineTo(x + bw / n, ay - ah / 2 + 14); c.lineTo(x + bw / n, ay + ah / 2 - 14); c.lineTo(x, ay + ah / 2 - 6); c.closePath(); c.fill(); }
    c.strokeStyle = '#fffdf5'; c.lineWidth = 4; c.strokeRect(px0, ay - ah / 2 + 6, bw, ah - 12);
    const kx = px0 + bw; Paper.rect(c, kx, ay - ah / 2, ax + aw / 2 - kx, ah, '#e8453c', 14, { border: 5, blur: 6 });
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(kx + 10, ay - ah / 2 + 10, ax + aw / 2 - kx - 20, 10);
  },
  drawTargets(c, L) {
    L.T.forEach((g, i) => {
      const p = this.press[i] || 0, s = 1 + p * 0.12;
      c.save(); c.translate(g.x, g.y + p * 3); c.scale(s, s);
      Paper.circle(c, 0, 0, g.r, p > 0.2 ? '#fff6a8' : '#fffdf5', { border: 5, blur: 3 });
      c.fillStyle = g.c; c.beginPath(); c.arc(0, 0, g.r * 0.62, 0, Math.PI * 2); c.fill();
      Kid.text(c, g.label, 0, 1, Math.min(18, g.r * 0.5), '#fff', 0);
      c.restore();
    });
  },
}));

// ---- 🐻 大提琴二重奏 ----
// 小提琴（電腦）拉旋律，你用大提琴拉低音：每一小節的和弦根音
registerGame(Music.rhythmGame({
  id: 'cello', music: true, name: '大提琴二重奏', icon: '🐻', color: '#8a4a26',
  desc: '小提琴拉旋律，你用大提琴拉低低的聲音，一起合奏！',
  howto: '先選一首歌，或選「自由演奏」。小提琴會拉旋律，你負責大提琴的低音：音符掉到圓圈時按下去，長尾巴的音符要一直按著。簡單是一小節拉一個長音，越難拉得越多。自由演奏：手指在琴弦上左右滑，拉出低低的聲音。',
  inst: 'cello', kind: 'lane', hold: true, style: 'soft', withMel: true, melInst: 'violin', pal: ['#2b1d14', '#5a3a26'],
  freeTag: '手指在琴弦上滑，拉出低低的聲音',
  LANE_C: ['#e8453c', '#45ad4a', '#3f8fe0', '#9b5bd6'], LANE_M: [48, 53, 55, 57], LANE_L: ['Do', 'Fa', 'Sol', 'La'],
  ROOT_LANE: { 0: 0, 5: 1, 7: 2, 9: 3 },
  init() { this.bow = 0; this.fing = null; Music.load('violin'); },
  layout() {
    if (this.mode !== 'free') { const L = musicLanes(this); L.T.forEach(g => { g.label = this.LANE_L[this.LANE_M.indexOf(g.m)]; }); return L; }
    const wide = V.W > V.H * 1.15;
    if (wide) return { wide, T: [], px: V.W * 0.2, py: V.H * 0.95, ph: Math.min(V.H * 0.62, 430), bx0: V.W * 0.42, bx1: V.W - 30, by: V.H * 0.6, bh: Math.min(V.H * 0.4, 210) };
    return { wide, T: [], px: V.W * 0.4, py: V.H * 0.56, ph: Math.min(V.H * 0.3, 320), bx0: 24, bx1: V.W - 24, by: V.H * 0.78, bh: 180 };
  },
  laneAt(x, y) { return musicLaneAt(this.layout(), x, y); },
  // 低音譜：簡單一小節一個長音、普通兩拍一個、困難一拍一個
  notesFrom(S, B, diff) {
    const out = [], step = [4, 2, 1][diff];
    S.chords.forEach(([root], bar) => {
      for (let k = 0; k < 4; k += step) { const beat = bar * 4 + k; if (beat >= S.beats) break; out.push({ m: 48 + root, t: beat * B, len: Math.min(step, S.beats - beat) * B, play: true }); }
    });
    return out;
  },
  targetOf(n) { return this.ROOT_LANE[n.m % 12] || 0; },
  drawPlayer(c, x, y, h) {
    const playing = (this.ch && this.ch.holds.length) || (this.fing && Input.down) || this.hitT > 0;
    if (playing) this.bow += 1 / 60 * 2.4;
    const bw = Math.sin(this.bow * 2);
    // 大提琴立在身體前面
    const pose = { aL: 0.9, aLf: 1.2, aR: 0.6 + bw * 0.3, aRf: 1.3 + bw * 0.4, lL: 0.35, lR: 0.35, lLf: -0.3, lRf: -0.3, head: 0.2 + 0.05 * Math.sin(this.t * 1.6), dy: 0.02 };
    Puppet.draw(c, App.pup, x, y, h, pose);
    const b = Music.bodyAt(x, y, h); Kid.emoji(c, '🎻', b.x + h * 0.02, b.y + h * 0.12, h * 0.62, -0.08);
    // 搭檔：拉小提琴（小一點，站在旁邊）
    const sx = x + h * 0.62, sh = h * 0.72, partner = this.mode === 'play' && this.ch && this.ch.cur > this.ch.lead;
    const pb = partner ? Math.sin(this.t * 5) : 0;
    Puppet.draw(c, App.pup, sx, y, sh, { aL: 1.5, aLf: 1.4, aR: 0.9 + pb * 0.35, aRf: 1.2 + pb * 0.5, head: 0.25, rot: 0.04 * Math.sin(this.t * 1.5) });
    const sb = Music.bodyAt(sx, y, sh); Kid.emoji(c, '🎻', sb.x - sh * 0.06, sb.y - sh * 0.12, sh * 0.36, -0.9);
  },
  scene(c, L, fl) {
    Music.stage(c, this.t, fl * 0.5, this.pal);
    this.drawPlayer(c, L.px, L.py, L.ph);
    if (this.mode === 'play') musicDrawLanes(c, L, this.press);
  },
  // 自由演奏：琴弦從左（低）到右（高），低音 Do 到 Sol
  free: {
    LO: 48, HI: 67,
    pitchAt(L, x) { return this.free.LO + clamp((x - L.bx0) / (L.bx1 - L.bx0), 0, 1) * (this.free.HI - this.free.LO); },
    down(x, y) {
      const L = this.layout(); if (Math.abs(y - L.by) > L.bh / 2 + 20) return;
      const m = Math.round(this.free.pitchAt.call(this, L, x));
      const h = Music.note('cello', m); this.fing = { h, m, t: Music.clock(), ev: { m, d: 0.4 } }; this.R.add(this.fing.ev); this.played++;
    },
    update() {
      const f = this.fing; if (!f) return;
      if (!Input.down) { f.h.stop(); f.ev.d = Math.max(0.15, Music.clock() - f.t); this.fing = null; return; }
      const L = this.layout(), m = Math.round(this.free.pitchAt.call(this, L, Input.x));
      if (m !== f.m) { f.h.bend(m); f.ev.d = Math.max(0.12, Music.clock() - f.t); f.m = m; f.t = Music.clock(); f.ev = { m, d: 0.4 }; this.R.add(f.ev); }
    },
    draw(c, L) {
      const { bx0, bx1, by, bh } = L, F = this.free, n = F.HI - F.LO;
      Paper.rect(c, bx0 - 14, by - bh / 2, bx1 - bx0 + 28, bh, '#3a2418', 16, { border: 5 });
      for (let m = F.LO; m <= F.HI; m++) {
        const k = [0, 2, 4, 5, 7, 9, 11].indexOf(m % 12); if (k < 0) continue;
        const x = bx0 + (m - F.LO) / n * (bx1 - bx0);
        c.fillStyle = 'rgba(255,253,245,0.25)'; c.fillRect(x - 1, by - bh / 2 + 8, 2, bh - 16);
        Kid.text(c, MUSIC_DO[k], x, by + bh / 2 - 16, 18, '#fff6a8', 0);
      }
      for (let i = 0; i < 4; i++) { const y = by - bh / 2 + 22 + i * (bh - 60) / 3; c.strokeStyle = '#e9dcc2'; c.lineWidth = 2.5 + i * 0.8; c.beginPath(); c.moveTo(bx0, y); c.lineTo(bx1, y); c.stroke(); }
      if (this.fing) { const x = bx0 + (this.fing.m - F.LO) / n * (bx1 - bx0); Paper.circle(c, x, by - 10, 22, '#ff9fd0', { border: 4, blur: 0 }); }
      Kid.text(c, '↔ 手指按著左右滑', (bx0 + bx1) / 2, by - bh / 2 - 22, 24, '#e0573c', 6);
    },
  },
}));
