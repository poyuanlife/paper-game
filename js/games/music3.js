'use strict';
// 音樂遊戲（三）：木琴叮叮咚、手搖鈴合奏、紙片人合唱團、紙片人 DJ 編曲台

// 兒歌 → 第幾個鍵（依音名，Do = 0；低音 Sol 也算 Sol）
function musicDegree(m, n) { const pc = ((m % 12) + 12) % 12, k = [0, 2, 4, 5, 7, 9, 11].indexOf(pc); if (m >= 72 && pc === 0 && n > 7) return 7; return Math.min(k < 0 ? 0 : k, n - 1); }
// 寶寶的兩個大按鈕：跟著彈 / 自由彈
function musicModeBtns(n = 2) {
  const w = Math.min(320, V.W - 60), wide = V.W > V.H * 1.15, gap = n > 2 ? (wide ? 88 : 100) : 104, h = n > 2 && wide ? 74 : 84;
  const y0 = V.H * (wide ? (n > 2 ? 0.36 : 0.42) : (n > 2 ? 0.34 : 0.4));
  return Array.from({ length: n }, (_, i) => ({ x: V.W / 2, y: y0 + i * gap, w, h }));
}
function musicDrawModeMenu(c, t, labels) {
  const B = musicModeBtns(labels.length), cols = labels.length > 2 ? ['#ff8a3d', '#e05a9a', '#45ad4a'] : ['#ff8a3d', '#45ad4a'];
  Kid.text(c, '要怎麼玩？', V.W / 2, B[0].y - (labels.length > 2 ? 76 : 90), 36, '#e0573c');
  B.forEach((r, i) => Kid.button(c, r, labels[i], cols[i], { size: 30, pop: i === 0 ? Math.abs(Math.sin(t * 3)) * 0.1 : 0 }));
}

// ---- 🎵 木琴叮叮咚 ----
registerGame({
  id: 'xylo', music: true, name: '木琴叮叮咚', icon: '🎵', color: '#ff8a1f', kid: true, noBgm: true,
  desc: '敲彩色的木琴，跟著發亮的琴鍵敲出兒歌！',
  howto: '選「跟著敲」：哪一根琴鍵發亮就敲哪一根，就會敲出一首兒歌，敲完兩首就完成。選「自由敲」：想敲什麼就敲什麼，還可以按「錄音」錄起來再播放。',
  BARS: [['Do', '#e8453c'], ['Re', '#ff8a1f'], ['Mi', '#ffcc1f'], ['Fa', '#45ad4a'], ['Sol', '#2fa5c9'], ['La', '#3f6fe0'], ['Si', '#9b5bd6'], ['Do', '#ff7eb6']],
  PITCH: [84, 86, 88, 89, 91, 93, 95, 96],
  KEYMAP: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'],
  start() {
    this.t = 0; this.score = 0; this.over = false; this.overText = '小小木琴家！'; this.mode = 'menu';
    this.press = new Array(8).fill(0); this.notes = []; this.R = Music.rec(); this.played = 0; this.hitT = 0;
    this.list = Kid.shuffle(Music.SONGS.map(s => s.id)).slice(0, 2); this.si = 0; this.pos = 0; this.doneT = 0;
    Music.load('xylo');
  },
  seq() { return Music.song(this.list[this.si]).notes.map(n => musicDegree(n.m, 8)); },
  barRect(i) {
    const wide = V.W > V.H * 1.15, top = wide ? V.H * 0.5 : V.H * 0.6, bot = V.H * 0.95, w = Math.min(100, (V.W - 30) / 8), x0 = V.W / 2 - w * 4;
    const h = (bot - top) * (1 - i * 0.055);
    return { x: x0 + w * (i + 0.5), y: top + (bot - top) / 2, w: w - 8, h };
  },
  tap(x, y) {
    if (this.mode === 'menu') { const B = musicModeBtns(); if (Kid.hit(B[0], x, y, 4)) { this.mode = 'follow'; Kid.say(`我們來敲${Music.song(this.list[0]).name}`); } else if (Kid.hit(B[1], x, y, 4)) this.mode = 'free'; return; }
    if (this.mode === 'free') { const b = Music.freeBarTap(this.R, x, y); if (b === 'done') { this.score = Math.min(999, this.played); this.over = true; return; } if (b) return; }
    for (let i = 0; i < 8; i++) if (Kid.hit(this.barRect(i), x, y, 3)) return this.play(i);
  },
  key(k) {
    if (this.mode === 'menu') { if (k === 'enter' || k === 'space') this.tap(musicModeBtns()[0].x, musicModeBtns()[0].y); return; }
    const i = this.KEYMAP.indexOf(k); if (i >= 0) this.play(i); else if (this.mode === 'follow' && (k === 'space' || k === 'enter')) this.play(this.seq()[this.pos] || 0);
  },
  play(i, fromRec) {
    Music.note('xylo', this.PITCH[i]); this.press[i] = 1; this.hitT = 0.25;
    const r = this.barRect(i); this.notes.push({ x: r.x, y: r.y - r.h / 2, c: this.BARS[i][1], t: 0, s: pick(['♪', '♫', '♩']) });
    if (fromRec) return;
    this.played++; this.R.add({ m: i });
    if (this.mode !== 'follow' || this.doneT) return;
    const S = this.seq();
    if (i === S[this.pos]) {
      this.pos++; this.score += 5;
      if (this.pos >= S.length) { this.score += 50; this.doneT = 2.2; Sfx.play('win'); FX.burst(V.W / 2, V.H * 0.3, 40, undefined, 1.2); FX.text(V.W / 2, V.H * 0.3, `${Music.song(this.list[this.si]).name} 敲完了！`, '#e0573c', 40); }
    }
  },
  update(dt) {
    this.t += dt; this.hitT = Math.max(0, this.hitT - dt);
    for (let i = 0; i < 8; i++) this.press[i] = Math.max(0, this.press[i] - dt * 5);
    for (const n of this.notes) n.t += dt; this.notes = this.notes.filter(n => n.t < 1.4);
    if (this.mode === 'free') this.R.step(e => this.play(e.m, true));
    if (this.doneT) {
      this.doneT -= dt;
      if (this.doneT <= 0) { this.doneT = 0; this.si++; this.pos = 0; if (this.si >= this.list.length) { this.over = true; return; } Kid.say(`下一首，${Music.song(this.list[this.si]).name}`); }
    }
  },
  draw(c) {
    Kid.ground(c, 'orchard', this.t, 0.97);
    if (this.mode === 'menu') { Puppet.draw(c, App.pup, V.W / 2, V.H * 0.95, Math.min(V.H * 0.3, 260), Puppet.Poses.idle(this.t)); return musicDrawModeMenu(c, this.t, ['🎵 跟著敲', '🎨 自由敲']); }
    const wide = V.W > V.H * 1.15, follow = this.mode === 'follow', S = follow ? this.seq() : null, next = follow && !this.doneT ? S[this.pos] : -1;
    const top = this.barRect(7).y - this.barRect(0).h / 2, ph = Math.min(top - (wide ? 90 : 170), 280);
    const sw = this.hitT / 0.25, pose = this.doneT ? Puppet.Poses.cheer(this.t) : { aR: 0.8 + sw * 0.6, aRf: 1.4 - sw * 0.8, aL: 0.8, aLf: 1.4, dy: -Math.abs(Math.sin(this.t * 3)) * 0.01 };
    const px = V.W / 2, py = top - 10;
    if (ph > 60) { Puppet.draw(c, App.pup, px, py, ph, pose); const b = Music.bodyAt(px, py, ph); Kid.emoji(c, '🥢', b.x + ph * 0.18, b.y - ph * 0.05 + sw * ph * 0.06, ph * 0.22, 0.6 + sw * 0.5); }
    if (follow) {
      const nm = Music.song(this.list[Math.min(this.si, this.list.length - 1)]).name, by = wide ? 30 : 118;
      Kid.text(c, `🎵 ${nm}`, V.W / 2, by, 28, '#e0573c');
      const n = S.length, w = Math.min(V.W - 60, n * 12), dx = w / Math.max(1, n - 1);
      for (let i = 0; i < n; i++) { c.fillStyle = i < this.pos ? this.BARS[S[i]][1] : 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(V.W / 2 - w / 2 + i * dx, by + 30, i === this.pos ? 6 : 4, 0, Math.PI * 2); c.fill(); }
    } else Music.drawFreeBar(c, this.R, this.t);
    // 木琴架子
    const r0 = this.barRect(0), r7 = this.barRect(7);
    c.fillStyle = '#8a5a32'; c.fillRect(r0.x - r0.w / 2 - 10, r0.y - r0.h * 0.28, r7.x - r0.x + r0.w + 20, 10); c.fillRect(r0.x - r0.w / 2 - 10, r0.y + r0.h * 0.28, r7.x - r0.x + r0.w + 20, 10);
    for (let i = 0; i < 8; i++) {
      const r = this.barRect(i), [nm, col] = this.BARS[i], glow = i === next, d = this.press[i] * 6;
      Paper.rect(c, r.x - r.w / 2, r.y - r.h / 2 + d, r.w, r.h - d, col, 10, { border: 4, edge: glow ? '#fff6a8' : undefined, blur: 4 });
      c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(r.x - r.w * 0.3, r.y - r.h / 2 + 10 + d, r.w * 0.15, r.h - 20 - d);
      for (const yy of [-0.28, 0.28]) { c.fillStyle = '#d8c8a0'; c.beginPath(); c.arc(r.x, r.y + r.h * yy + 5, 4, 0, Math.PI * 2); c.fill(); }
      Kid.text(c, nm, r.x, r.y + 2, Math.min(22, r.w * 0.34), '#fff', 0);
      if (glow) Kid.emoji(c, '👇', r.x, r.y - r.h / 2 - 28 - Math.abs(Math.sin(this.t * 6)) * 12, 38);
    }
    for (const nt of this.notes) { c.globalAlpha = 1 - nt.t / 1.4; Kid.text(c, nt.s, nt.x + Math.sin(nt.t * 6) * 14, nt.y - nt.t * 150, 38, nt.c, 6); c.globalAlpha = 1; }
  },
  hud() { return this.mode === 'free' ? { L: `🎨 <b>${this.played}</b>`, R: this.R.on ? '● 錄音中' : '' } : { L: `<b>${this.score}</b> 分`, R: this.mode === 'follow' ? `第 ${Math.min(this.si + 1, this.list.length)} / ${this.list.length} 首` : '' }; },
});

// ---- 🔔 手搖鈴合奏 ----
registerGame({
  id: 'handbell', music: true, name: '手搖鈴合奏', icon: '🔔', color: '#ffb020', kid: true, noBgm: true,
  desc: '哪個鈴鐺發亮就搖哪個，大家一起合奏兒歌！',
  howto: '選「一起合奏」：哪個鈴鐺發亮、跳起來，就點那個鈴鐺，每點對一個音就會有伴奏跟著響，合奏完兩首歌就完成。選「自由搖」：六個鈴鐺隨便搖，還可以錄起來再播放。',
  BELLS: [['Do', '#e8453c'], ['Re', '#ff8a1f'], ['Mi', '#ffcc1f'], ['Fa', '#45ad4a'], ['Sol', '#2fa5c9'], ['La', '#9b5bd6']],
  PITCH: [84, 86, 88, 89, 91, 93],
  start() {
    this.t = 0; this.score = 0; this.over = false; this.overText = '合奏成功！'; this.mode = 'menu';
    this.sw = new Array(6).fill(0); this.R = Music.rec(); this.played = 0;
    this.list = Kid.shuffle(['twinkle', 'lamb', 'tigers', 'bee', 'bridge', 'joy']).slice(0, 2); this.si = 0; this.pos = 0; this.doneT = 0; this.cheer = 0;
    Music.load('glock');
  },
  seqNotes() { return Music.song(this.list[this.si]).notes; },
  bellPos(i) {
    const wide = V.W > V.H * 1.15, cols = wide ? 6 : 3, row = Math.floor(i / cols), col = i % cols;
    const cw = Math.min(170, (V.W - 30) / cols), y0 = wide ? V.H * 0.72 : V.H * 0.62, rh = Math.min(170, V.H * 0.17);
    return { x: V.W / 2 + (col - (cols - 1) / 2) * cw, y: y0 + row * rh, r: Math.min(64, cw * 0.38) };
  },
  tap(x, y) {
    if (this.mode === 'menu') { const B = musicModeBtns(); if (Kid.hit(B[0], x, y, 4)) { this.mode = 'follow'; Kid.say(`我們來合奏${Music.song(this.list[0]).name}`); } else if (Kid.hit(B[1], x, y, 4)) this.mode = 'free'; return; }
    if (this.mode === 'free') { const b = Music.freeBarTap(this.R, x, y); if (b === 'done') { this.score = Math.min(999, this.played); this.over = true; return; } if (b) return; }
    for (let i = 0; i < 6; i++) { const p = this.bellPos(i); if (Math.hypot(x - p.x, y - p.y) < p.r * 1.3) return this.ring(i); }
  },
  key(k) {
    if (this.mode === 'menu') return;
    const i = ['a', 's', 'd', 'f', 'g', 'h'].indexOf(k); if (i >= 0) this.ring(i);
    else if (this.mode === 'follow' && (k === 'space' || k === 'enter')) this.ring(musicDegree(this.seqNotes()[this.pos].m, 6));
  },
  ring(i, fromRec) {
    Music.note('glock', this.PITCH[i]); this.sw[i] = 1;
    if (fromRec) return;
    this.played++; this.R.add({ m: i });
    if (this.mode !== 'follow' || this.doneT) return;
    const N = this.seqNotes(), n = N[this.pos];
    if (i === musicDegree(n.m, 6)) {
      // 伴奏：這一小節的和弦（輕輕的）
      const S = Music.song(this.list[this.si]), [root, pcs] = S.chords[Math.floor(n.beat / 4)];
      if (n.beat % 2 === 0) { Music.drum('bass', { m: 48 + root, dur: 0.5, vol: 0.6 }); pcs.forEach(pc => Music.note('piano', 60 + pc, { vol: 0.25 })); }
      this.pos++; this.score += 5; this.cheer = 0.4;
      if (this.pos >= N.length) { this.score += 50; this.doneT = 2.2; Sfx.play('win'); FX.burst(V.W / 2, V.H * 0.3, 40, undefined, 1.2); FX.text(V.W / 2, V.H * 0.3, `${S.name} 合奏完成！`, '#e0573c', 40); }
    }
  },
  update(dt) {
    this.t += dt; this.cheer = Math.max(0, this.cheer - dt);
    for (let i = 0; i < 6; i++) this.sw[i] = Math.max(0, this.sw[i] - dt * 1.6);
    if (this.mode === 'free') this.R.step(e => this.ring(e.m, true));
    if (this.doneT) {
      this.doneT -= dt;
      if (this.doneT <= 0) { this.doneT = 0; this.si++; this.pos = 0; if (this.si >= this.list.length) { this.over = true; return; } Kid.say(`下一首，${Music.song(this.list[this.si]).name}`); }
    }
  },
  drawBell(c, i, glow) {
    const p = this.bellPos(i), [nm, col] = this.BELLS[i], a = Math.sin(this.t * 22) * this.sw[i] * 0.45, bob = glow ? -Math.abs(Math.sin(this.t * 6)) * 14 : 0;
    c.save(); c.translate(p.x, p.y + bob); c.rotate(a);
    const r = p.r;
    Paper.rect(c, -r * 0.14, -r * 1.45, r * 0.28, r * 0.6, '#8a5a32', 6, { border: 3, blur: 3 });   // 握把
    Paper.shape(c, cc => { cc.moveTo(-r * 0.45, -r * 0.85); cc.quadraticCurveTo(-r * 0.55, r * 0.2, -r, r * 0.6); cc.lineTo(r, r * 0.6); cc.quadraticCurveTo(r * 0.55, r * 0.2, r * 0.45, -r * 0.85); cc.closePath(); }, glow ? '#fff6a8' : col, { border: 5, blur: 6 });
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.2, r * 0.1, r * 0.4, 0.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5a4a3a'; c.beginPath(); c.arc(Math.sin(this.t * 22) * this.sw[i] * r * 0.3, r * 0.72, r * 0.16, 0, Math.PI * 2); c.fill();
    Kid.text(c, nm, 0, r * 0.15, Math.min(24, r * 0.4), glow ? col : '#fff', 0);
    c.restore();
    if (glow) Kid.emoji(c, '✨', p.x + p.r * 0.9, p.y - p.r * 0.9 + bob, p.r * 0.5);
  },
  draw(c) {
    Kid.ground(c, 'meadow', this.t, 0.97);
    if (this.mode === 'menu') { Puppet.draw(c, App.pup, V.W / 2, V.H * 0.95, Math.min(V.H * 0.3, 260), Puppet.Poses.idle(this.t)); return musicDrawModeMenu(c, this.t, ['🔔 一起合奏', '🎨 自由搖']); }
    const wide = V.W > V.H * 1.15, follow = this.mode === 'follow', next = follow && !this.doneT ? musicDegree(this.seqNotes()[this.pos].m, 6) : -1;
    // 指揮：紙片人拿著發亮的顏色卡
    const top = this.bellPos(0).y - this.bellPos(0).r * 1.6, ph = Math.min(top - (wide ? 80 : 160), 270), px = wide ? V.W * 0.16 : V.W / 2;
    if (ph > 60) {
      const pose = this.doneT ? Puppet.Poses.cheer(this.t) : this.cheer ? Puppet.Poses.dance(this.t) : { aR: 2.4, aRf: 0.4, aL: 0.3, aLf: 0.6 };
      Puppet.draw(c, App.pup, px, top, ph, pose);
      if (next >= 0) { const b = Music.bodyAt(px, top, ph); Paper.rect(c, b.x + ph * 0.18, b.y - ph * 0.62, ph * 0.3, ph * 0.3, this.BELLS[next][1], 10, { border: 5 }); Kid.text(c, this.BELLS[next][0], b.x + ph * 0.33, b.y - ph * 0.47, ph * 0.1, '#fff', 0); }
    }
    if (follow) {
      const nm = Music.song(this.list[Math.min(this.si, this.list.length - 1)]).name, N = this.seqNotes(), by = wide ? 30 : 118;
      Kid.text(c, `🎶 ${nm}`, V.W / 2, by, 28, '#e0573c');
      const n = N.length, w = Math.min(V.W - 60, n * 12), dx = w / Math.max(1, n - 1);
      for (let i = 0; i < n; i++) { c.fillStyle = i < this.pos ? this.BELLS[musicDegree(N[i].m, 6)][1] : 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(V.W / 2 - w / 2 + i * dx, by + 30, i === this.pos ? 6 : 4, 0, Math.PI * 2); c.fill(); }
    } else Music.drawFreeBar(c, this.R, this.t);
    for (let i = 0; i < 6; i++) this.drawBell(c, i, i === next);
  },
  hud() { return this.mode === 'free' ? { L: `🎨 <b>${this.played}</b>`, R: this.R.on ? '● 錄音中' : '' } : { L: `<b>${this.score}</b> 分`, R: this.mode === 'follow' ? `第 ${Math.min(this.si + 1, this.list.length)} / ${this.list.length} 首` : '' }; },
});

// ---- 🎤 紙片人合唱團 ----
// 三種玩法：跟著唱（記憶遊戲，第 3 回起有兩個人一起唱的合音題）、一起唱歌（每一小節按住發亮的人唱出和弦）、自由唱（好幾根手指一起按就是合音）
const CHOIR_NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
registerGame({
  id: 'choir', music: true, name: '紙片人合唱團', icon: '🎤', color: '#ff7eb6', kid: true, noBgm: true,
  desc: '四個紙片人一起唱出好聽的合音！記順序、唱和弦、自由唱都可以',
  howto: '選「跟著唱」：紙片人會一個一個唱，記住順序再點他們；有時候是兩個人一起唱，就要兩個一起按。錯三次就結束。選「一起唱歌」：鋼琴彈兒歌，哪幾個人發亮就用好幾根手指一起按住他們，唱出合音。選「自由唱」：好幾根手指一起按，就是合唱。',
  SINGERS: [['Do', '#e8453c', 60], ['Mi', '#ffb020', 64], ['Sol', '#45ad4a', 67], ['Do', '#3f8fe0', 72]],
  start() {
    this.t = 0; this.score = 0; this.over = false; this.overText = ''; this.mode = 'menu';
    this.sing = [0, 0, 0, 0]; this.R = Music.rec(); this.played = 0; this.lives = 3; this.helds = [];
    this.seq = []; this.inp = 0; this.got = []; this.phase = 'idle'; this.showT = 0; this.showI = 0; this.waitT = 0; this.round = 0;
    this.pitch = this.SINGERS.map(s => s[2]); this.S = null;
    Music.load('choir'); Music.load('piano');
  },
  pos(i) {
    const wide = V.W > V.H * 1.15, gap = Math.min(wide ? 220 : 128, (V.W - 20) / 4), h = Math.min(wide ? V.H * 0.48 : V.H * 0.3, gap * 2.1, 300);
    return { x: V.W / 2 + (i - 1.5) * gap, y: wide ? V.H * 0.88 : V.H * 0.8, h, w: gap };
  },
  at(x, y) { for (let i = 0; i < 4; i++) { const p = this.pos(i); if (Math.abs(x - p.x) < p.w / 2 && y > p.y - p.h * 1.05 && y < p.y + 30) return i; } return -1; },
  label(i) { const m = this.pitch[i], k = [0, 2, 4, 5, 7, 9, 11].indexOf(((m % 12) + 12) % 12); return k >= 0 ? CHOIR_NAMES[k] : this.SINGERS[i][0]; },
  voice(i, dur) { const h = Music.sing(this.pitch[i], { dur }); this.sing[i] = Math.max(this.sing[i], dur || 0.4); return h; },
  tap(x, y) {
    if (this.mode === 'menu') {
      const B = musicModeBtns(3);
      if (Kid.hit(B[0], x, y, 4)) { this.mode = 'game'; Kid.say('仔細聽，誰在唱？'); this.waitT = 1.6; }
      else if (Kid.hit(B[1], x, y, 4)) this.startSong();
      else if (Kid.hit(B[2], x, y, 4)) this.mode = 'free';
      return;
    }
    if (this.mode === 'free') {
      const b = Music.freeBarTap(this.R, x, y); if (b === 'done') { this.stopAll(); this.score = Math.min(999, this.played); this.overText = `唱了 ${this.played} 個音！`; this.over = true; return; } if (b) return;
    }
    const i = this.at(x, y); if (i < 0) return;
    if (this.mode === 'game') this.answer(i); else this.hold(i, { id: Input.id });
  },
  key(k) {
    const i = ['a', 's', 'd', 'f'].indexOf(k); if (i < 0) return;
    if (this.mode === 'game') this.answer(i); else if (this.mode === 'free' || this.mode === 'song') this.hold(i, { key: k });
  },
  // 按住唱：每個人各自唱，誰的手指（或按鍵）放開誰才停 → 好幾根手指一起按就是合音
  hold(i, by) {
    if (this.helds.some(h => h.i === i)) return;
    const H = Object.assign({ i, h: Music.sing(this.pitch[i]), m: this.pitch[i], t: Music.clock(), ev: { m: i, d: 0.4 } }, by);
    this.helds.push(H); this.played++; if (this.mode === 'free') this.R.add(H.ev);
  },
  stopAll() { for (const H of this.helds) H.h.stop(); this.helds = []; },
  onLeave() { this.stopAll(); },
  // ---- 跟著唱：記憶遊戲；第 3 回起新加的音有時是兩個人一起唱（合音題） ----
  newRound() {
    this.round++;
    const a = Math.floor(Math.random() * 4);
    if (this.round >= 3 && Math.random() < 0.45) { let b = Math.floor(Math.random() * 3); if (b >= a) b++; this.seq.push([a, b].sort()); } else this.seq.push([a]);
    this.inp = 0; this.got = []; this.phase = 'show'; this.showI = 0; this.showT = -0.6;
  },
  answer(i) {
    if (this.phase !== 'input') return;
    this.voice(i, 0.45);
    const need = this.seq[this.inp];
    if (need.includes(i)) {
      if (!this.got.includes(i)) this.got.push(i);
      if (this.got.length < need.length) return;   // 合音題：要兩個都按到
      if (need.length > 1) { need.forEach(j => this.voice(j, 0.6)); FX.text(V.W / 2, V.H * 0.38, '好聽的合音！', '#ff7eb6', 32); }
      this.inp++; this.got = [];
      if (this.inp >= this.seq.length) { this.score += this.seq.reduce((s, st) => s + st.length * 10, 0); this.phase = 'ok'; this.waitT = 1.3; Sfx.play('ding'); FX.text(V.W / 2, V.H * 0.3, '答對了！', '#45ad4a', 40); }
    } else {
      this.lives--; Sfx.play('nope'); FX.text(V.W / 2, V.H * 0.3, '再聽一次', '#e8453c', 36);
      if (this.lives <= 0) { this.overText = `最長記住 ${this.seq.length - 1} 個音！`; this.phase = 'end'; this.waitT = 1.2; return; }
      this.phase = 'show'; this.showI = 0; this.showT = -0.8; this.inp = 0; this.got = [];
    }
  },
  // ---- 一起唱歌：鋼琴彈旋律，每一小節有幾個人發亮，按住他們唱出和弦 ----
  startSong() {
    this.mode = 'song'; Sfx.unlock();
    const S = Music.song(pick(['twinkle', 'lamb', 'bee', 'joy', 'bridge'])); this.S = S;
    this.B = 60 / (S.bpm * 0.8); this.bar = -1; this.good = 0; this.barHeld = [0, 0, 0, 0];
    // 每一小節要唱的人：大多兩個，偶爾三個、四個（最後一小節大家一起唱）
    this.lit = S.chords.map((_, k) => { if (k === S.bars - 1) return [0, 1, 2, 3]; const r = Math.random(); return r < 0.55 ? Kid.shuffle([0, 1, 2, 3]).slice(0, 2).sort() : r < 0.85 ? Kid.shuffle([0, 1, 2, 3]).slice(0, 3).sort() : [0, 2]; });
    this.ev = []; S.notes.forEach(n => this.ev.push({ t: n.beat * this.B, m: n.m + 12, d: n.len * this.B }));
    this.lead = 4 * this.B; this.t0 = Music.clock() + 0.4; this.evI = 0; this.ticks = 0;
    this.setChord(0);
    Kid.say(`一起來唱${S.name}`);
  },
  chordPitch(k) {
    const [root, pcs] = this.S.chords[Math.min(k, this.S.bars - 1)], third = (pcs[1] - pcs[0] + 12) % 12;
    let base = 60 + root; if (base > 64) base -= 12;
    return [base, base + third, base + 7, base + 12];
  },
  setChord(k) { this.pitch = this.chordPitch(k); for (const H of this.helds) { if (H.m !== this.pitch[H.i]) { H.h.bend(this.pitch[H.i]); H.m = this.pitch[H.i]; } } },
  songUpdate(dt) {
    const now = Music.clock(), cur = now - this.t0;
    // 先數一小節
    while (this.ticks < 4 && this.t0 + this.ticks * this.B < now + 0.15) { Music.drum('hat', { at: this.t0 + this.ticks * this.B, vol: this.ticks ? 0.8 : 1.2 }); this.ticks++; }
    while (this.evI < this.ev.length && this.ev[this.evI].t + this.lead < cur + 0.2) { const e = this.ev[this.evI++], at = this.t0 + this.lead + e.t; if (at < now - 0.05) continue; Music.note('piano', e.m, { at, vol: 0.6 }); }
    const songT = cur - this.lead, bar = Math.floor(songT / (4 * this.B));
    if (songT < 0) return;
    if (bar !== this.bar) {
      if (this.bar >= 0) this.judgeBar(this.bar);
      this.bar = bar; this.barHeld = [0, 0, 0, 0];
      if (bar >= this.S.bars) { this.stopAll(); this.score += this.good * 5; this.overText = `合音成功 ${this.good} / ${this.S.bars} 小節！`; this.over = true; return; }
      this.setChord(bar);
      const [root] = this.S.chords[bar]; Music.drum('bass', { m: 36 + root, dur: this.B * 3.6, vol: 0.6 });
    }
    const L = this.lit[bar];
    for (const H of this.helds) if (L.includes(H.i)) { this.barHeld[H.i] += dt; this.score += Math.round(dt * 30); }
  },
  judgeBar(k) {
    const L = this.lit[k], need = 4 * this.B * 0.6;
    if (L.every(i => this.barHeld[i] >= need)) { this.good++; this.score += 20 * L.length; FX.text(V.W / 2, V.H * 0.36, L.length >= 3 ? '好棒的和弦！' : '好聽的合音！', '#ff7eb6', 32); }
  },
  update(dt) {
    this.t += dt;
    for (let i = 0; i < 4; i++) this.sing[i] = Math.max(0, this.sing[i] - dt);
    if (this.mode === 'free' || this.mode === 'song') {
      for (const H of this.helds) {
        this.sing[H.i] = 0.1;
        if (H.key ? !Input.keys[H.key] : !Input.ptrs.has(H.id)) { H.h.stop(); H.ev.d = Math.max(0.15, Music.clock() - H.t); H.dead = true; }
      }
      this.helds = this.helds.filter(H => !H.dead);
      if (this.mode === 'free') this.R.step(e => this.voice(e.m, e.d || 0.4)); else this.songUpdate(dt);
      return;
    }
    if (this.mode !== 'game') return;
    if (this.waitT > 0) { this.waitT -= dt; if (this.waitT <= 0) { if (this.phase === 'end') { this.over = true; return; } this.newRound(); } return; }
    if (this.phase === 'show') {
      const gap = Math.max(0.5, 0.8 - this.seq.length * 0.03);
      this.showT += dt;
      if (this.showT >= 0) { if (this.showI < this.seq.length) { this.seq[this.showI].forEach(i => this.voice(i, gap * 0.85)); this.showI++; this.showT -= gap; } else if (this.showT > 0.2) this.phase = 'input'; }
    }
  },
  draw(c) {
    Music.stage(c, this.t, 0.3, ['#3b1f4a', '#7a3466']);
    // 合唱台
    const wide = V.W > V.H * 1.15, p0 = this.pos(0);
    Paper.rect(c, 10, p0.y - 4, V.W - 20, 40, '#8a5a32', 10, { border: 4 });
    if (this.mode === 'menu') { for (let i = 0; i < 4; i++) this.drawSinger(c, i); return musicDrawModeMenu(c, this.t, ['🎤 跟著唱', '🎶 一起唱歌', '🎨 自由唱']); }
    let lit = null, nextLit = null;
    if (this.mode === 'song' && this.bar >= 0 && this.bar < this.S.bars) {
      lit = this.lit[this.bar];
      const beatIn = ((Music.clock() - this.t0 - this.lead) / this.B) % 4;
      if (beatIn > 3 && this.bar + 1 < this.S.bars) nextLit = this.lit[this.bar + 1];   // 最後一拍先預告下一小節
    } else if (this.mode === 'song' && this.bar < 0) nextLit = this.lit[0];
    for (let i = 0; i < 4; i++) this.drawSinger(c, i, lit && lit.includes(i), nextLit && nextLit.includes(i));
    if (this.mode === 'free') { Music.drawFreeBar(c, this.R, this.t); Kid.text(c, '好幾根手指一起按，就是合唱！', V.W / 2, wide ? 100 : 170, 22, '#e0573c', 6); return; }
    if (this.mode === 'song') {
      Kid.text(c, `🎶 ${this.S.name}`, V.W / 2, wide ? 40 : 118, 28, '#e0573c');
      const msg = this.bar < 0 ? '準備…按住發亮的人' : lit ? (lit.length >= 3 ? `${lit.length} 個人一起唱！` : '按住發亮的人一起唱！') : '';
      if (msg) Kid.text(c, msg, V.W / 2, wide ? 84 : 166, 24, '#e0573c', 6);
      // 小節進度
      const n = this.S.bars, w = Math.min(V.W - 60, n * 22), y = wide ? 118 : 204;
      for (let k = 0; k < n; k++) { c.fillStyle = k < this.bar ? '#ff7eb6' : k === this.bar ? '#fff6a8' : 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(V.W / 2 - w / 2 + (k + 0.5) * w / n, y, 6, 0, Math.PI * 2); c.fill(); }
      return;
    }
    const step = this.seq[this.inp], pair = this.phase === 'input' && step && step.length > 1;
    const msg = this.phase === 'show' ? '👂 仔細聽…' : this.phase === 'input' ? `輪到你了！（${this.inp} / ${this.seq.length}）` : '';
    if (msg) Kid.text(c, msg, V.W / 2, wide ? 60 : 130, 30, '#e0573c', 8);
    if (this.phase === 'show' && this.seq.some(st => st.length > 1)) Kid.text(c, '👥 有兩個人一起唱的地方喔', V.W / 2, wide ? 140 : 214, 20, '#e0573c', 6);
    if (pair && this.got.length) Kid.text(c, '還有一個人！', V.W / 2, wide ? 140 : 214, 22, '#ff7eb6', 6);
    for (let i = 0; i < 3; i++) Kid.emoji(c, i < this.lives ? '❤️' : '🤍', V.W / 2 + (i - 1) * 40, wide ? 105 : 178, 30);
  },
  drawSinger(c, i, lit, next) {
    const p = this.pos(i), col = this.SINGERS[i][1], s = this.sing[i] > 0, t = this.t + i * 0.7;
    if (lit || next) { const g = c.createRadialGradient(p.x, p.y - p.h * 0.45, 10, p.x, p.y - p.h * 0.45, p.h * 0.6); g.addColorStop(0, lit ? 'rgba(255,246,168,0.75)' : 'rgba(255,246,168,0.35)'); g.addColorStop(1, 'rgba(255,246,168,0)'); c.fillStyle = g; c.fillRect(p.x - p.w / 2, p.y - p.h * 1.1, p.w, p.h * 1.2); }
    const pose = s ? { aL: 1.2, aLf: 1.3, aR: 1.2, aRf: 1.3, head: -0.15, sy: 1.04, dy: -0.02 } : { aL: 0.25 + 0.05 * Math.sin(t * 2), aR: 0.25, head: 0.05 * Math.sin(t * 1.5) };
    Puppet.draw(c, App.pup, p.x, p.y, p.h * 0.82, pose);
    const hd = musicHeadAt(p.x, p.y, p.h * 0.82);
    // 帽子（分辨是誰）
    Paper.shape(c, cc => { cc.moveTo(hd.x - p.h * 0.07, hd.y - p.h * 0.08); cc.lineTo(hd.x + p.h * 0.07, hd.y - p.h * 0.08); cc.lineTo(hd.x, hd.y - p.h * 0.24); cc.closePath(); }, col, { border: 3, blur: 3 });
    Paper.circle(c, p.x, p.y + 18, Math.min(26, p.w * 0.22), s ? '#fff6a8' : col, { border: 3, blur: 3 });
    Kid.text(c, this.label(i), p.x, p.y + 19, Math.min(18, p.w * 0.15), s ? col : '#fff', 0);
    if (lit && !s) Kid.emoji(c, '👇', hd.x, hd.y - p.h * 0.32 - Math.abs(Math.sin(this.t * 6)) * 10, Math.min(36, p.w * 0.3));
    if (s) for (let k = 0; k < 2; k++) { const q = (this.t * 1.5 + k / 2) % 1; c.globalAlpha = 1 - q; Kid.text(c, '♪', hd.x + (k ? 1 : -1) * p.h * 0.12 * (1 + q), hd.y - p.h * 0.2 - q * p.h * 0.25, p.h * 0.1, col, 4); c.globalAlpha = 1; }
  },
  hud() {
    if (this.mode === 'free') return { L: `🎨 <b>${this.played}</b>`, R: this.R.on ? '● 錄音中' : '' };
    if (this.mode === 'song') return { L: `<b>${this.score}</b> 分`, R: this.S ? `第 ${clamp(this.bar + 1, 1, this.S.bars)} / ${this.S.bars} 小節` : '' };
    return { L: `<b>${this.score}</b> 分`, R: this.mode === 'game' ? `第 ${Math.max(1, this.round)} 回` : '' };
  },
});

// ---- 🎧 紙片人 DJ 編曲台 ----
registerGame({
  id: 'djpad', music: true, name: '紙片人 DJ 編曲台', icon: '🎧', color: '#7a62b8', levels: 3, noBgm: true, noCountdown: true,
  desc: '在格子上排出節奏，讓紙片人跟著跳舞！',
  howto: '選「聽了排一樣」：先聽一段節奏，再在格子上點出一樣的節奏，按「對答案」看看排對幾格，一共五題。選「自由編曲」：隨便點格子，節奏會一直重複播放，紙片人會跟著跳。',
  ROWS: [['大鼓', 'kick', '#3f6fe0'], ['小鼓', 'snare', '#e8453c'], ['拍手', 'clap', '#ffb020'], ['鈸', 'hat', '#45ad4a']],
  BPM: 112,
  start() {
    this.t = 0; this.score = 0; this.over = false; this.overText = ''; this.mode = 'menu';
    this.grid = this.ROWS.map(() => new Array(8).fill(0)); this.target = null; this.round = 0; this.listen = 0; this.checked = null; this.checkT = 0;
    this.step = -1; this.nextT = 0; this.playing = false; this.flash = new Array(4).fill(0); this.beatK = 0;
  },
  rows() { return byDiff(2, 3, 4); },
  layout() {
    const wide = V.W > V.H * 1.15, gw = wide ? Math.min(V.W * 0.56, 640) : Math.min(V.W - 24, 560), x0 = wide ? V.W * 0.4 : (V.W - gw) / 2;
    const lab = 70, cw = (gw - lab) / 8, ch = Math.min(cw * 1.05, 70), y0 = wide ? V.H * 0.2 : V.H * 0.46;
    const by = y0 + 4 * ch + 50;
    return { wide, x0, y0, lab, cw, ch, gw, px: wide ? V.W * 0.18 : V.W / 2, py: wide ? V.H * 0.92 : y0 - 30, ph: wide ? Math.min(V.H * 0.55, 380) : Math.min(y0 - 160, 240),
      b1: { x: x0 + gw * 0.27, y: by, w: gw * 0.46, h: 56 }, b2: { x: x0 + gw * 0.75, y: by, w: gw * 0.46, h: 56 } };
  },
  cell(L, r, k) { return { x: L.x0 + L.lab + L.cw * (k + 0.5), y: L.y0 + L.ch * (r + 0.5), w: L.cw - 6, h: L.ch - 6 }; },
  // 題目：每一列在固定的拍子上，越難越多變化
  makeTarget() {
    const n = this.rows(), T = this.ROWS.map(() => new Array(8).fill(0)), R = Math.random;
    T[0][0] = 1; if (R() < 0.7) T[0][4] = 1; if (R() < 0.35) T[0][R() < 0.5 ? 3 : 6] = 1;
    T[1][2] = T[1][6] = 1; if (n === 2 && R() < 0.4) T[1][7] = 1;
    if (n >= 3) { for (let k = 0; k < 8; k++) if (R() < 0.3 && !T[1][k]) T[2][k] = 1; if (!T[2].some(v => v)) T[2][5] = 1; }
    if (n >= 4) for (let k = 0; k < 8; k++) T[3][k] = k % 2 === 0 || R() < 0.3 ? 1 : 0;
    for (let r = n; r < 4; r++) T[r].fill(0);
    return T;
  },
  startRound() { this.round++; this.target = this.makeTarget(); this.grid = this.ROWS.map(() => new Array(8).fill(0)); this.listen = 2; this.checked = null; this.startLoop(); },
  startLoop() { const a = Sfx.unlock(); this.playing = true; this.step = -1; this.nextT = (a ? a.currentTime : 0) + 0.15; },
  tap(x, y) {
    if (this.mode === 'menu') { const B = musicModeBtns(); if (Kid.hit(B[0], x, y, 4)) { this.mode = 'game'; this.startRound(); } else if (Kid.hit(B[1], x, y, 4)) { this.mode = 'free'; this.grid[0][0] = this.grid[0][4] = this.grid[1][2] = this.grid[1][6] = 1; this.startLoop(); } return; }
    const L = this.layout(), n = this.mode === 'free' ? 4 : this.rows();
    if (this.mode === 'game' && this.checkT > 0) return;
    for (let r = 0; r < n; r++) for (let k = 0; k < 8; k++) if (Kid.hit(this.cell(L, r, k), x, y, 2)) {
      if (this.listen > 0) return;
      this.grid[r][k] ^= 1; if (this.grid[r][k]) Music.drum(this.ROWS[r][1], { vol: 0.6 }); this.flash[r] = 0.5; return;
    }
    if (Kid.hit(L.b1, x, y, 3)) { if (this.mode === 'free') { this.grid = this.ROWS.map(() => new Array(8).fill(0)); Sfx.play('click'); } else { this.listen = 2; this.startLoop(); } }
    if (Kid.hit(L.b2, x, y, 3)) { if (this.mode === 'free') { this.score = this.grid.flat().filter(v => v).length * 5; this.overText = '好酷的節奏！'; this.over = true; } else if (!this.listen) this.check(); }
  },
  check() {
    const n = this.rows(); let ok = 0, all = 0; this.checked = this.grid.map((row, r) => row.map((v, k) => { if (r >= n) return 0; const t = this.target[r][k]; if (v || t) all++; if (v && t) ok++; return v && t ? 1 : v ? 2 : t ? 3 : 0; }));
    const perfect = ok === all; this.score += ok * 10 + (perfect ? 50 : 0);
    FX.text(V.W / 2, V.H * 0.25, perfect ? '全部答對！' : `對了 ${ok} / ${all} 格`, perfect ? '#45ad4a' : '#ff8a1f', 38); Sfx.play(perfect ? 'win' : 'ding');
    this.checkT = 2.4; this.playing = false;
  },
  update(dt) {
    this.t += dt; for (let r = 0; r < 4; r++) this.flash[r] = Math.max(0, this.flash[r] - dt * 3); this.beatK = Math.max(0, this.beatK - dt * 3);
    if (this.checkT > 0) { this.checkT -= dt; if (this.checkT <= 0) { if (this.round >= 5) { this.overText = `五題完成！得到 ${this.score} 分`; this.over = true; return; } this.startRound(); } return; }
    const a = Sfx.unlock(); if (!this.playing || !a) return;
    const E = 60 / this.BPM / 2;
    while (this.nextT < a.currentTime + 0.12) {
      this.step = (this.step + 1) % 8;
      const G = this.listen > 0 ? this.target : this.grid, at = this.nextT, k = this.step;
      G.forEach((row, r) => { if (row[k]) { Music.drum(this.ROWS[r][1], { at, vol: r === 3 ? 0.6 : 1 }); setTimeout(() => { this.flash[r] = 1; if (r < 2) this.beatK = 1; }, Math.max(0, (at - a.currentTime) * 1000)); } });
      if (k === 7 && this.listen > 0) { this.listen--; }
      this.nextT += E;
    }
  },
  draw(c) {
    Music.stage(c, this.t, this.beatK * 0.6, ['#141a33', '#3b2a66']);
    const L = this.layout();
    if (this.mode === 'menu') { Puppet.draw(c, App.pup, V.W / 2, V.H * 0.95, Math.min(V.H * 0.3, 260), Puppet.Poses.dance(this.t * 0.8)); return musicDrawModeMenu(c, this.t, ['🎯 聽了排一樣', '🎧 自由編曲']); }
    if (L.ph > 70) { Puppet.draw(c, App.pup, L.px, L.py, L.ph, this.beatK > 0.2 ? Puppet.Poses.dance(this.t * 1.2) : Puppet.Poses.idle(this.t)); const hd = musicHeadAt(L.px, L.py, L.ph); Kid.emoji(c, '🎧', hd.x, hd.y - L.ph * 0.02, L.ph * 0.2); }
    // 混音台
    Paper.rect(c, L.x0 - 12, L.y0 - 14, L.gw + 24, L.ch * 4 + 28, '#25203a', 16, { border: 5 });
    const n = this.mode === 'free' ? 4 : this.rows(), listening = this.listen > 0;
    for (let r = 0; r < 4; r++) {
      const [nm, , col] = this.ROWS[r], on = r < n;
      c.globalAlpha = on ? 1 : 0.25;
      Kid.text(c, nm, L.x0 + L.lab / 2, L.y0 + L.ch * (r + 0.5), Math.min(20, L.lab * 0.3), col, 0);
      for (let k = 0; k < 8; k++) {
        const b = this.cell(L, r, k), v = listening ? 0 : this.grid[r][k], cur = this.playing && k === this.step, chk = this.checked && this.checked[r][k];
        let fill = v ? col : k % 2 ? '#3a3355' : '#443d63'; if (cur) fill = v ? '#fff6a8' : '#5a5285';
        Paper.rect(c, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, fill, 8, { border: 0, blur: 0, shadow: false });
        if (chk === 1) Kid.text(c, '✓', b.x, b.y + 1, b.h * 0.6, '#fff', 0);
        else if (chk === 2) Kid.text(c, '✗', b.x, b.y + 1, b.h * 0.6, '#ff6b6b', 0);
        else if (chk === 3) { c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.strokeRect(b.x - b.w / 2 + 3, b.y - b.h / 2 + 3, b.w - 6, b.h - 6); }
      }
      c.globalAlpha = 1;
    }
    if (listening) Kid.text(c, '👂 仔細聽題目…', L.x0 + L.gw / 2, L.y0 + L.ch * 2, 30, '#e0573c', 8);
    if (this.mode === 'free') { Kid.button(c, L.b1, '🗑 清除', '#8a7a9a', { size: 24 }); Kid.button(c, L.b2, '✔ 完成', '#45ad4a', { size: 24 }); }
    else { Kid.button(c, L.b1, '🔊 再聽一次', '#2fa5c9', { size: 24 }); Kid.button(c, L.b2, '✔ 對答案', listening || this.checkT > 0 ? 'rgba(140,140,140,0.6)' : '#45ad4a', { size: 24 }); }
  },
  hud() { return this.mode === 'game' ? { L: `<b>${this.score}</b> 分`, R: `第 ${this.round} / 5 題` } : { L: this.mode === 'free' ? '🎧 自由編曲' : '🎧', R: '' }; },
});
