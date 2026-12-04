'use strict';
// 音樂遊戲（二）：陶笛吹吹、爵士鼓手（共用 Music.rhythmGame，見 js/music.js）

// 紙片人的頭在畫面上的位置
function musicHeadAt(x, y, h) {
  const P = App.pup; if (!P) return { x, y: y - h * 0.85 };
  const A = Puppet.anchors(P), p = Puppet.toScreen(P, h, A.head); return { x: x + p.x, y: y + p.y };
}

// ---- 🏺 陶笛吹吹 ----
registerGame(Music.rhythmGame({
  id: 'ocarina', music: true, name: '陶笛吹吹', icon: '🏺', color: '#c9772f',
  desc: '圈圈縮到孔上時按下去，吹出好聽的陶笛聲！',
  howto: '先選一首歌，或選「自由演奏」。圈圈縮小到孔上的時候按那個孔（或用 A～K 鍵）；外面有虛線的是長音，要一直按著直到圈圈轉完。自由演奏：按住孔就有聲音，手指滑到別的孔就會換音。',
  inst: 'ocarina', kind: 'ring', hold: true, style: 'soft', slide: true, oct: 12, pal: ['#2a3b2e', '#4f5a3a'],
  freeTag: '按住孔吹，滑到別的孔就換音',
  HOLE_C: ['#e8453c', '#ff8a1f', '#ffcc1f', '#45ad4a', '#2fa5c9', '#3f6fe0', '#9b5bd6', '#ff7eb6'],
  NAMES: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'],
  layout() {
    const wide = V.W > V.H * 1.15, free = this.mode === 'free';
    // 陶笛本體（橢圓）＋ 8 個孔，左邊低音、右邊高音
    const ow = wide ? Math.min(V.W * 0.56, 640) : Math.min(V.W - 70, 540), oh = wide ? Math.min(V.H * 0.5, 330) : Math.min(V.H * 0.34, 330);
    const ox = wide ? V.W * 0.64 : V.W / 2 - 14, oy = wide ? V.H * (free ? 0.6 : 0.58) : V.H * 0.73;
    const r = Math.min(40, ow / 17);
    const T = [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
      // 兩排交錯，比較好按
      return { x: ox + (i - 3.5) * ow * 0.105, y: oy - oh * 0.08 + (i % 2 ? oh * 0.18 : -oh * 0.04), r, c: this.HOLE_C[i], m: [72, 74, 76, 77, 79, 81, 83, 84][i], label: this.NAMES[i], hitK: 1.25 };
    });
    return wide ? { wide, T, ox, oy, ow, oh, px: V.W * 0.17, py: V.H * 0.94, ph: Math.min(V.H * 0.6, 420), jx: ox, jy: oy - oh * 0.62 }
      : { wide, T, ox, oy, ow, oh, px: V.W / 2, py: V.H * 0.5, ph: Math.min(V.H * 0.28, 300), jx: ox, jy: oy - oh * 0.66 };
  },
  // 旋律高八度吹（陶笛的音域）；音符依音名放到對應的孔
  notesFrom(S, B, diff) { return S.notes.map(n => ({ m: n.m + 12, t: n.beat * B, len: n.len * B, play: diff > 0 || n.beat % 1 === 0 })); },
  targetOf(n) {
    if (n.m >= 84) return 7;
    const k = [0, 2, 4, 5, 7, 9, 11].indexOf(n.m % 12); return k >= 0 ? k : [0, 2, 4, 5, 7, 9, 11].findIndex(v => v > n.m % 12);
  },
  drawPlayer(c, x, y, h) {
    const t = this.t, blowing = (this.ch && this.ch.holds.length) || this.held || this.hitT > 0;
    const pose = { aL: 1.75, aLf: 2.35, aR: 1.75, aRf: 2.35, head: 0.05 * Math.sin(t * 2), dy: -Math.abs(Math.sin(t * 2.2)) * 0.012, sy: blowing ? 1.01 : 1, rot: 0.03 * Math.sin(t * 1.3) };
    Puppet.draw(c, App.pup, x, y, h, pose);
    const hd = musicHeadAt(x, y, h); Kid.emoji(c, '🏺', hd.x, hd.y + h * 0.1, h * 0.17, -1.4);
    if (blowing) for (let i = 0; i < 3; i++) { const p = (t * 1.2 + i / 3) % 1; c.globalAlpha = 1 - p; Kid.text(c, '♪', hd.x + h * 0.15 + p * h * 0.3, hd.y + h * 0.05 - p * h * 0.3, h * 0.1, '#fff6a8', 0); c.globalAlpha = 1; }
  },
  scene(c, L, fl) {
    Paper.bg(c, 'meadow', 0, this.t);
    c.fillStyle = 'rgba(60,90,40,0.25)'; c.fillRect(0, 0, V.W, V.H);
    this.drawPlayer(c, L.px, L.py, L.ph);
    // 陶笛本體
    c.save(); c.translate(L.ox, L.oy);
    Paper.shape(c, cc => { cc.ellipse(0, 0, L.ow / 2, L.oh / 2, 0, 0, Math.PI * 2); }, '#c9772f', { border: 6, blur: 8, oy: 5 });
    c.fillStyle = 'rgba(255,220,170,0.35)'; c.beginPath(); c.ellipse(-L.ow * 0.08, -L.oh * 0.18, L.ow * 0.33, L.oh * 0.16, 0, 0, Math.PI * 2); c.fill();
    // 吹嘴
    Paper.shape(c, cc => { cc.moveTo(L.ow * 0.42, -L.oh * 0.12); cc.lineTo(L.ow * 0.58, -L.oh * 0.2); cc.lineTo(L.ow * 0.58, L.oh * 0.02); cc.lineTo(L.ow * 0.44, L.oh * 0.1); cc.closePath(); }, '#b0652a', { border: 5, blur: 4 });
    c.restore();
  },
  drawTargets(c, L) {
    L.T.forEach((g, i) => {
      const p = this.press[i] || 0;
      c.save(); c.translate(g.x, g.y);
      Paper.circle(c, 0, 0, g.r * 1.12, g.c, { border: 0, blur: 0, shadow: false });
      c.fillStyle = p > 0.2 ? '#fff6a8' : '#3a2012'; c.beginPath(); c.arc(0, 0, g.r * 0.78, 0, Math.PI * 2); c.fill();
      Kid.text(c, g.label, 0, 1, Math.min(20, g.r * 0.55), p > 0.2 ? '#7a3a10' : '#fffdf5', 0);   // 音名寫在孔裡
      c.restore();
    });
  },
}));

// ---- 🎷 爵士鼓手 ----
registerGame(Music.rhythmGame({
  id: 'drummer', music: true, name: '爵士鼓手', icon: '🎷', color: '#3f6fe0',
  desc: '跟著歌曲打出節奏，當個帥氣的鼓手！',
  howto: '先選一首歌，或選「自由演奏」。圈圈縮小到鼓上的時候打那個鼓（或用 A～H 鍵）。簡單只打大鼓和小鼓，越難鼓越多、越快。自由演奏：一整套鼓隨便打，還可以錄起來。',
  inst: 'drums', kind: 'ring', hold: false, style: 'kit', pal: ['#14213d', '#2f3f73'],
  freeTag: '一整套鼓隨便打',
  // 鼓組：名字、聲音、顏色、位置（0～1，在鼓組範圍裡）、大小
  KIT: [['腳踏鈸', 'hat', '#d9c26a', 0.12, 0.2, 0.8], ['銅鈸', 'crash', '#e8c84a', 0.88, 0.16, 0.9], ['小鼓', 'snare', '#e9e4dc', 0.28, 0.55, 0.95], ['中鼓', 'tom1', '#e8453c', 0.5, 0.36, 0.85], ['落地鼓', 'tom2', '#c9363a', 0.74, 0.58, 1], ['大鼓', 'kick', '#3f6fe0', 0.5, 0.82, 1.15]],
  layout() {
    const wide = V.W > V.H * 1.15;
    const kw = wide ? Math.min(V.W * 0.55, 620) : Math.min(V.W - 20, 560), kh = wide ? V.H * 0.66 : Math.min(V.H * 0.5, 520);
    const kx = wide ? V.W * 0.64 : V.W / 2, ky = wide ? V.H * 0.56 : V.H * 0.7;
    const r0 = Math.min(56, kw / 9);
    const T = this.KIT.map(([label, m, c, fx, fy, s]) => ({ x: kx + (fx - 0.5) * kw, y: ky + (fy - 0.5) * kh, r: r0 * s, c, m, label, hitK: 1.3 }));
    return wide ? { wide, T, kx, ky, kw, kh, px: V.W * 0.17, py: V.H * 0.94, ph: Math.min(V.H * 0.6, 420), jx: kx, jy: ky - kh * 0.52 }
      : { wide, T, kx, ky, kw, kh, px: V.W / 2, py: ky - kh * 0.32, ph: Math.min(V.H * 0.26, 280), jx: kx, jy: ky - kh * 0.62 };
  },
  // 鼓譜：一小節 8 格（八分音符）；h 腳踏鈸 c 銅鈸 s 小鼓 1 中鼓 2 落地鼓 k 大鼓
  PATS: [
    ['k.s.k.s.'],
    ['k.h.s.h.', 'k.hks.h.', 'k.h.s.hs'],
    ['khshkhsh', 'khskkhsh', 'khshkhs1'],
  ],
  FILL: ['k.s.k.s.', 'k.s.ss12', 'ss1122kk'],
  notesFrom(S, B, diff) {
    const map = { h: 0, c: 1, s: 2, 1: 3, 2: 4, k: 5 }, out = [], P = this.PATS[diff];
    for (let b = 0; b < S.bars; b++) {
      let pat = b === S.bars - 1 ? 'c.......' : (b % 4 === 3 && diff > 0) ? this.FILL[diff] : P[b % P.length];
      if (b % 4 === 0 && b > 0 && diff > 0) pat = 'c' + pat.slice(1);
      [...pat].forEach((ch, k) => { if (ch === '.') return; const tg = map[ch]; out.push({ m: this.KIT[tg][1], tg, t: (b * 8 + k) * B / 2, len: B / 2, play: true }); });
    }
    return out;
  },
  targetOf(n) { return n.tg; },
  playNote(n, at) { Music.drum(n.m, { at }); return { stop() {} }; },
  drawPlayer(c, x, y, h) {
    const t = this.t, hit = this.hitT / 0.3, alt = Math.floor(this.t * 6) % 2;
    const pose = { aL: 0.7 + (alt ? hit * 0.8 : 0), aLf: 1.6 - (alt ? hit : 0), aR: 0.7 + (!alt ? hit * 0.8 : 0), aRf: 1.6 - (!alt ? hit : 0), head: 0.1 * Math.sin(t * 7), dy: -Math.abs(Math.sin(t * 3.5)) * 0.015, lL: 0.4, lR: 0.4, lLf: -0.6, lRf: -0.6 };
    Puppet.draw(c, App.pup, x, y, h, pose);
  },
  scene(c, L, fl) {
    Music.stage(c, this.t, fl, this.pal);
    this.drawPlayer(c, L.px, L.py, L.ph);
    // 鼓架
    c.strokeStyle = 'rgba(220,220,230,0.7)'; c.lineWidth = 4;
    L.T.forEach(g => { if (g.m === 'kick') return; c.beginPath(); c.moveTo(g.x, g.y + g.r * 0.3); c.lineTo(g.x, Math.min(V.H, L.ky + L.kh * 0.5)); c.stroke(); });
  },
  drawTargets(c, L) {
    L.T.forEach((g, i) => {
      const p = this.press[i] || 0, s = 1 + p * 0.1, cym = g.m === 'hat' || g.m === 'crash';
      c.save(); c.translate(g.x, g.y + p * 4); c.scale(s, s);
      if (cym) { c.rotate(Math.sin(this.t * 20) * p * 0.15); Paper.shape(c, cc => cc.ellipse(0, 0, g.r, g.r * 0.32, 0, 0, Math.PI * 2), p > 0.2 ? '#fff6a8' : g.c, { border: 4, blur: 4 }); }
      else if (g.m === 'kick') { Paper.circle(c, 0, 0, g.r, '#fffdf5', { border: 5, blur: 6 }); Paper.circle(c, 0, 0, g.r * 0.82, p > 0.2 ? '#fff6a8' : g.c, { border: 0, blur: 0, shadow: false }); Kid.emoji(c, '⭐', 0, 0, g.r * 0.6); }
      else { Paper.shape(c, cc => cc.ellipse(0, 0, g.r, g.r * 0.6, 0, 0, Math.PI * 2), g.c, { border: 4, blur: 4 }); c.fillStyle = p > 0.2 ? '#fff6a8' : '#fffdf5'; c.beginPath(); c.ellipse(0, -g.r * 0.08, g.r * 0.86, g.r * 0.46, 0, 0, Math.PI * 2); c.fill(); }
      Kid.text(c, g.label, 0, (cym ? g.r * 0.32 : g.m === 'kick' ? g.r : g.r * 0.6) + 16, 16, '#2a2333', 5);
      c.restore();
    });
  },
}));
