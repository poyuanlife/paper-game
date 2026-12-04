'use strict';
// 音樂遊戲（一）：紙片人搖滾吉他、拉拉小提琴（共用 Music.rhythmGame，見 js/music.js）

// 四條軌道的版面（吉他、小提琴共用）：直式 = 紙片人在上、軌道在下；橫式 = 紙片人在左、軌道在右
function musicLanes(g) {
  const wide = V.W > V.H * 1.15;
  const lw = wide ? Math.min(440, V.W * 0.42) : Math.min(V.W - 28, 480), cx = wide ? V.W * 0.64 : V.W / 2, hy = wide ? V.H - 80 : V.H * 0.88;
  const T = [0, 1, 2, 3].map(i => ({ x: cx + (i - 1.5) * lw / 4, y: hy, r: Math.min(34, lw / 4 * 0.36), c: g.LANE_C[i], m: g.LANE_M[i], label: g.LANE_L[i] }));
  return wide ? { wide, T, lw, cx, topY: 104, px: V.W * 0.24, py: V.H * 0.93, ph: Math.min(V.H * 0.62, 440), jx: cx, jy: V.H * 0.45 }
    : { wide, T, lw, cx, topY: V.H * 0.5, px: V.W / 2, py: V.H * 0.46, ph: Math.min(V.H * 0.3, 330), jx: cx, jy: V.H * 0.66 };
}
// 按到軌道的哪一條（整條都可以按）
function musicLaneAt(L, x, y) {
  if (y < L.topY - 40) return -1;
  return clamp(Math.floor((x - (L.cx - L.lw / 2)) / (L.lw / 4)), 0, 3);
}
// 依照音高把旋律分到四條軌道（低的在左、高的在右）
function musicLaneOf(n, S) {
  if (!S._l4) { const u = [...new Set(S.notes.map(x => x.m))].sort((a, b) => a - b); S._l4 = {}; u.forEach((m, i) => { S._l4[m] = Math.min(3, Math.floor(i * 4 / u.length)); }); }
  return S._l4[n.m] != null ? S._l4[n.m] : 0;
}
function musicDrawLanes(c, L, press) {
  const x0 = L.cx - L.lw / 2, top = L.topY - 24;
  c.save(); c.globalAlpha = 0.9; Paper.rect(c, x0, top, L.lw, V.H - top + 30, 'rgba(25,15,50,0.72)', 18, { border: 4, edge: 'rgba(255,253,245,0.85)' }); c.restore();
  for (let i = 1; i < 4; i++) { c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x0 + L.lw / 4 * i - 1, top + 10, 2, V.H - top); }
  for (let i = 0; i < 4; i++) if (press[i] > 0) {
    const g = c.createLinearGradient(0, L.T[i].y, 0, top); g.addColorStop(0, `rgba(255,255,255,${0.25 * press[i]})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(x0 + L.lw / 4 * i + 4, top, L.lw / 4 - 8, L.T[i].y - top);
  }
}

// ---- 🎸 紙片人搖滾吉他 ----
registerGame(Music.rhythmGame({
  id: 'guitar', music: true, name: '紙片人搖滾吉他', icon: '🎸', color: '#e8453c',
  desc: '音符掉下來時彈對的弦，當個搖滾吉他手！',
  howto: '先選一首歌，或選「自由演奏」。音符掉到下面的圓圈時，點那一條（或用 A S D F 鍵）。自由演奏：先選和弦，再在六條弦上滑一下就能刷弦，點一條弦只彈一個音。記得開聲音！',
  inst: 'guitar', kind: 'lane', hold: false, style: 'band', pal: ['#1d1638', '#4a1f4f'],
  freeTag: '選和弦、在弦上滑一下就能刷弦',
  LANE_C: ['#e8453c', '#ffb020', '#45ad4a', '#3f8fe0'], LANE_M: [60, 64, 67, 72], LANE_L: ['', '', '', ''],
  // 和弦（六條弦，低到高）
  CHORDS: [['C', [52, 55, 60, 64, 67, 72], '#e8453c'], ['G', [55, 59, 62, 67, 71, 74], '#ffb020'], ['Am', [52, 57, 60, 64, 69, 72], '#45ad4a'], ['F', [53, 57, 60, 65, 69, 72], '#3f8fe0']],
  init() { this.chord = 0; this.vib = new Array(6).fill(0); this.strum = null; },
  layout() {
    if (this.mode !== 'free') return musicLanes(this);
    const wide = V.W > V.H * 1.15, F = Music.freeBar();
    if (wide) { const x0 = V.W * 0.42, x1 = V.W - 30; return { wide, T: [], px: V.W * 0.2, py: V.H * 0.95, ph: Math.min(V.H * 0.6, 420), chordY: F.rec.y + 76, sx0: x0, sx1: x1, sy0: F.rec.y + 140, sy1: V.H - 40 }; }
    return { wide, T: [], px: V.W / 2, py: V.H * 0.52, ph: Math.min(V.H * 0.24, 260), chordY: F.rec.y + 74, sx0: 24, sx1: V.W - 24, sy0: V.H * 0.57, sy1: V.H * 0.95 };
  },
  laneAt(x, y) { return musicLaneAt(this.layout(), x, y); },
  targetOf: musicLaneOf,
  drawPlayer(c, x, y, h) {
    const t = this.t, strum = this.hitT / 0.3, beat = Math.abs(Math.sin(t * 4));
    const pose = { aL: 0.9, aLf: 1.7, aR: 0.55 + strum * 0.5, aRf: 1.9 - strum * 0.6, dy: -beat * 0.015, head: (this.mode === 'play' ? 0.12 : 0.05) * Math.sin(t * 8), lL: 0.18, lR: 0.18 };
    Puppet.draw(c, App.pup, x, y, h, pose);
    const b = Music.bodyAt(x, y, h); Kid.emoji(c, '🎸', b.x + h * 0.02, b.y + h * 0.05, h * 0.42, -0.6);
  },
  scene(c, L, fl) {
    Music.stage(c, this.t, fl, this.pal);
    // 音箱
    for (const s of [-1, 1]) { const ax = L.px + s * L.ph * 0.5, ay = L.py - L.ph * 0.16; Paper.rect(c, ax - L.ph * 0.13, ay - L.ph * 0.14, L.ph * 0.26, L.ph * 0.28, '#2a2333', 8, { border: 4 }); c.fillStyle = '#4a4058'; c.beginPath(); c.arc(ax, ay, L.ph * 0.09 * (1 + fl * 0.08), 0, Math.PI * 2); c.fill(); }
    this.drawPlayer(c, L.px, L.py, L.ph);
    if (this.mode === 'play') musicDrawLanes(c, L, this.press);
  },
  free: {
    stringY(L, i) { return L.sy0 + (L.sy1 - L.sy0) * (i + 0.5) / 6; },
    stringAt(L, y) { if (y < L.sy0 - 20 || y > L.sy1 + 20) return -1; return clamp(Math.floor((y - L.sy0) / ((L.sy1 - L.sy0) / 6)), 0, 5); },
    chordBtn(L, i) { const w = Math.min(110, ((L.wide ? L.sx1 - L.sx0 : V.W - 40) - 30) / 4), x0 = L.wide ? (L.sx0 + L.sx1) / 2 : V.W / 2; return { x: x0 + (i - 1.5) * (w + 10), y: L.chordY, w, h: 54 }; },
    pluck(i) { const m = this.CHORDS[this.chord][1][i]; Music.note('guitar', m, { vol: 0.75 }); this.vib[i] = 1; this.R.add({ m }); this.played++; this.hitT = 0.3; },
    down(x, y) {
      const L = this.layout();
      for (let i = 0; i < 4; i++) if (Kid.hit(this.free.chordBtn(L, i), x, y, 4)) { this.chord = i; Sfx.play('click'); return; }
      const s = this.free.stringAt(L, y); if (s < 0 || x < L.sx0 - 20 || x > L.sx1 + 20) return;
      this.free.pluck.call(this, s); this.strum = { last: s };
    },
    update(dt) {
      for (let i = 0; i < 6; i++) this.vib[i] = Math.max(0, this.vib[i] - dt * 1.8);
      if (!this.strum) return;
      if (!Input.down) { this.strum = null; return; }
      const L = this.layout(), s = this.free.stringAt(L, Input.y);
      if (s < 0 || s === this.strum.last) return;
      const d = s > this.strum.last ? 1 : -1;   // 滑過去經過的弦都要響（刷弦）
      for (let i = this.strum.last + d; i !== s + d; i += d) this.free.pluck.call(this, i);
      this.strum.last = s;
    },
    draw(c, L) {
      for (let i = 0; i < 4; i++) { const b = this.free.chordBtn(L, i), on = i === this.chord; Kid.button(c, b, this.CHORDS[i][0], on ? this.CHORDS[i][2] : 'rgba(110,95,140,0.75)', { size: 26, pop: on ? 0.2 : 0 }); }
      Paper.rect(c, L.sx0 - 16, L.sy0 - 14, L.sx1 - L.sx0 + 32, L.sy1 - L.sy0 + 28, '#8a5a32', 18, { border: 5 });
      c.fillStyle = '#6e4626'; c.beginPath(); c.arc((L.sx0 + L.sx1) / 2, (L.sy0 + L.sy1) / 2, Math.min(L.sy1 - L.sy0, L.sx1 - L.sx0) * 0.3, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 6; i++) {
        const y = this.free.stringY(L, i), v = this.vib[i], amp = v * 6;
        c.strokeStyle = v > 0.05 ? '#fff6a8' : '#e9dcc2'; c.lineWidth = 2 + (5 - i) * 0.6; c.beginPath();
        for (let x = L.sx0; x <= L.sx1; x += 12) { const yy = y + Math.sin((x - L.sx0) / (L.sx1 - L.sx0) * Math.PI) * Math.sin(this.t * 60 + i) * amp; x === L.sx0 ? c.moveTo(x, yy) : c.lineTo(x, yy); }
        c.stroke();
      }
      Kid.text(c, '↕ 在弦上滑一下', (L.sx0 + L.sx1) / 2, L.sy0 - 26, 18, '#4a3520', 6);
    },
  },
}));

// ---- 🎻 拉拉小提琴 ----
registerGame(Music.rhythmGame({
  id: 'violin', music: true, name: '拉拉小提琴', icon: '🎻', color: '#9b5bd6',
  desc: '長長的音符要一直按著，拉出好聽的小提琴聲！',
  howto: '先選一首歌，或選「自由演奏」。音符掉到圓圈時按下去；後面拖著長尾巴的音符要一直按著，等尾巴結束再放開。自由演奏：手指放在琴弦上左右滑，就能拉出高高低低的聲音。',
  inst: 'violin', kind: 'lane', hold: true, style: 'soft', pal: ['#1c2b4a', '#3a2f5f'],
  freeTag: '手指在琴弦上滑，拉出高高低低的聲音',
  LANE_C: ['#9b5bd6', '#3f8fe0', '#45ad4a', '#ffb020'], LANE_M: [60, 64, 67, 72], LANE_L: ['', '', '', ''],
  NAMES: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'],
  init() { this.bow = 0; this.fing = null; },
  layout() {
    if (this.mode !== 'free') return musicLanes(this);
    const wide = V.W > V.H * 1.15;
    if (wide) return { wide, T: [], px: V.W * 0.22, py: V.H * 0.95, ph: Math.min(V.H * 0.62, 430), bx0: V.W * 0.42, bx1: V.W - 30, by: V.H * 0.6, bh: Math.min(V.H * 0.4, 210) };
    return { wide, T: [], px: V.W / 2, py: V.H * 0.56, ph: Math.min(V.H * 0.3, 320), bx0: 24, bx1: V.W - 24, by: V.H * 0.78, bh: 180 };
  },
  laneAt(x, y) { return musicLaneAt(this.layout(), x, y); },
  targetOf: musicLaneOf,
  drawPlayer(c, x, y, h) {
    const t = this.t, playing = (this.ch && this.ch.holds.length) || (this.fing && Input.down) || this.hitT > 0;
    if (playing) this.bow += 1 / 60 * 3;
    const bw = Math.sin(this.bow * 2.4);
    const pose = { aL: 1.5, aLf: 1.4, aR: 0.9 + bw * 0.35, aRf: 1.2 + bw * 0.5, head: 0.25 + 0.05 * Math.sin(t * 2), dy: -Math.abs(Math.sin(t * 2)) * 0.01, rot: 0.04 * Math.sin(t * 1.5) };
    Puppet.draw(c, App.pup, x, y, h, pose);
    const b = Music.bodyAt(x, y, h); Kid.emoji(c, '🎻', b.x - h * 0.06, b.y - h * 0.12, h * 0.36, -0.9);
  },
  scene(c, L, fl) {
    Music.stage(c, this.t, fl * 0.6, this.pal);
    // 譜架
    c.strokeStyle = '#e9dcc2'; c.lineWidth = 4; c.beginPath(); c.moveTo(L.px + L.ph * 0.42, L.py); c.lineTo(L.px + L.ph * 0.42, L.py - L.ph * 0.55); c.stroke();
    Paper.rect(c, L.px + L.ph * 0.28, L.py - L.ph * 0.72, L.ph * 0.28, L.ph * 0.2, '#fffdf5', 4, { border: 3, blur: 4 });
    for (let i = 0; i < 4; i++) { c.fillStyle = '#b8a890'; c.fillRect(L.px + L.ph * 0.31, L.py - L.ph * 0.68 + i * L.ph * 0.035, L.ph * 0.22, 2); }
    this.drawPlayer(c, L.px, L.py, L.ph);
    if (this.mode === 'play') musicDrawLanes(c, L, this.press);
  },
  // 自由演奏：琴弦從左（低）到右（高），Do 到高音 Sol
  free: {
    LO: 60, HI: 79,
    pitchAt(L, x) { return this.free.LO + clamp((x - L.bx0) / (L.bx1 - L.bx0), 0, 1) * (this.free.HI - this.free.LO); },
    down(x, y) {
      const L = this.layout(); if (Math.abs(y - L.by) > L.bh / 2 + 20) return;
      const m = Math.round(this.free.pitchAt.call(this, L, x));
      const h = Music.note('violin', m); this.fing = { h, m, t: Music.clock(), ev: { m, d: 0.4 } }; this.R.add(this.fing.ev); this.played++;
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
      // 音名記號（只標 Do Re Mi…）
      for (let m = F.LO; m <= F.HI; m++) {
        const k = [0, 2, 4, 5, 7, 9, 11].indexOf(m % 12); if (k < 0) continue;
        const x = bx0 + (m - F.LO) / n * (bx1 - bx0);
        c.fillStyle = 'rgba(255,253,245,0.25)'; c.fillRect(x - 1, by - bh / 2 + 8, 2, bh - 16);
        Kid.text(c, this.NAMES[k], x, by + bh / 2 - 16, 18, '#fff6a8', 0);
      }
      for (let i = 0; i < 4; i++) { const y = by - bh / 2 + 22 + i * (bh - 60) / 3; c.strokeStyle = '#e9dcc2'; c.lineWidth = 1.5 + i * 0.5; c.beginPath(); c.moveTo(bx0, y); c.lineTo(bx1, y); c.stroke(); }
      if (this.fing) { const x = bx0 + (this.fing.m - F.LO) / n * (bx1 - bx0); Paper.circle(c, x, by - 10, 22, '#ff9fd0', { border: 4, blur: 0 }); }
      Kid.text(c, '↔ 手指按著左右滑', (bx0 + bx1) / 2, by - bh / 2 - 22, 24, '#e0573c', 6);
    },
  },
}));
