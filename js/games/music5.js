'use strict';
// 音樂遊戲（五）：吹瓶子、天使豎琴、旋轉木馬音樂盒、聲音猜猜看（幼兒）

// 寶寶遊戲共用：「跟著」模式上方的歌名和進度點
function musicSongDots(c, name, total, pos, colorOf, wide) {
  const by = wide ? 30 : 118;
  Kid.text(c, `🎵 ${name}`, V.W / 2, by, 28, '#e0573c');
  const w = Math.min(V.W - 60, total * 12), dx = w / Math.max(1, total - 1);
  for (let i = 0; i < total; i++) { c.fillStyle = i < pos ? colorOf(i) : 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(V.W / 2 - w / 2 + i * dx, by + 30, i === pos ? 6 : 4, 0, Math.PI * 2); c.fill(); }
}
const musicIsWide = () => V.W > V.H * 1.15;

// ---- 🌬️ 吹瓶子 ----
registerGame({
  id: 'bottles', music: true, name: '吹瓶子', icon: '🌬️', color: '#2fa5c9', kid: true, noBgm: true,
  desc: '對著瓶口吹，水越多聲音越高！',
  howto: '選「跟著吹」：哪個瓶子發亮就點哪個，吹出一首兒歌，吹完兩首就完成。選「自由吹」：點瓶子吹出聲音，按住可以吹長長的；手指按著瓶子上下拖，可以加水或倒水，水越多聲音越高。',
  PITCH: [72, 74, 76, 77, 79, 81, 83, 84],
  pitchOf(lv) { return 72 + lv * 14; },
  start() {
    this.t = 0; this.score = 0; this.over = false; this.overText = '吹瓶子高手！'; this.mode = 'menu';
    this.level = this.PITCH.map(m => (m - 72) / 14); this.blow = new Array(8).fill(0); this.R = Music.rec(); this.played = 0; this.held = null;
    this.list = Kid.shuffle(Music.SONGS.map(s => s.id)).slice(0, 2); this.si = 0; this.pos = 0; this.doneT = 0;
    Music.load('bottle');
  },
  seq() { return Music.song(this.list[this.si]).notes.map(n => musicDegree(n.m, 8)); },
  rect(i) {
    const wide = musicIsWide(), top = wide ? V.H * 0.38 : V.H * 0.5, bot = V.H * 0.95, w = Math.min(96, (V.W - 24) / 8);
    return { x: V.W / 2 + (i - 3.5) * w, y: (top + bot) / 2, w: w - 10, h: bot - top, top, bot };
  },
  at(x, y) { for (let i = 0; i < 8; i++) { const r = this.rect(i); if (Math.abs(x - r.x) < (r.w + 10) / 2 && y > r.top - 20 && y < r.bot + 10) return i; } return -1; },
  tap(x, y) {
    if (this.mode === 'menu') { const B = musicModeBtns(); if (Kid.hit(B[0], x, y, 4)) { this.mode = 'follow'; this.level = this.PITCH.map(m => (m - 72) / 14); Kid.say(`我們來吹${Music.song(this.list[0]).name}`); } else if (Kid.hit(B[1], x, y, 4)) this.mode = 'free'; return; }
    if (this.mode === 'free') { const b = Music.freeBarTap(this.R, x, y); if (b === 'done') { this.release(); this.score = Math.min(999, this.played); this.over = true; return; } if (b) return; }
    const i = this.at(x, y); if (i >= 0) this.play(i, y);
  },
  key(k) {
    if (this.mode === 'menu') return;
    const i = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'].indexOf(k); if (i >= 0) this.play(i, null);
    else if (this.mode === 'follow' && (k === 'space' || k === 'enter')) this.play(this.seq()[this.pos] || 0, null);
  },
  play(i, y) {
    this.release();
    const m = this.pitchOf(this.level[i]), h = Music.note('bottle', m, { vol: 0.9 });
    this.blow[i] = 1; this.played++;
    this.held = { i, h, m, t: Music.clock(), y0: y, lv0: this.level[i], drag: false, ev: { m: i, p: m, d: 0.5 } };
    if (this.mode === 'free') this.R.add(this.held.ev);
    if (this.mode !== 'follow' || this.doneT) return;
    const S = this.seq();
    if (i === S[this.pos]) {
      this.pos++; this.score += 5;
      if (this.pos >= S.length) { this.score += 50; this.doneT = 2.2; Sfx.play('win'); FX.burst(V.W / 2, V.H * 0.3, 40, undefined, 1.2); FX.text(V.W / 2, V.H * 0.3, `${Music.song(this.list[this.si]).name} 吹完了！`, '#e0573c', 40); }
    }
  },
  release() { const H = this.held; if (!H) return; const d = Math.max(0.25, Music.clock() - H.t); H.h.stop(H.t + Math.max(0.3, d)); H.ev.d = d; H.ev.p = H.m; this.held = null; },
  update(dt) {
    this.t += dt;
    for (let i = 0; i < 8; i++) this.blow[i] = Math.max(0, this.blow[i] - dt * 2);
    const H = this.held;
    if (H) {
      this.blow[H.i] = 1;
      if (!Input.down && !Input.keys.a && !Input.keys.s && !Input.keys.d && !Input.keys.f && !Input.keys.g && !Input.keys.h && !Input.keys.j && !Input.keys.k && !Input.keys.space) this.release();
      else if (this.mode === 'free' && H.y0 != null && Input.down) {
        // 上下拖：加水（往上）或倒水（往下），音高跟著變
        const r = this.rect(H.i), dy = Input.y - H.y0;
        if (Math.abs(dy) > 10) H.drag = true;
        if (H.drag) { const lv = clamp(H.lv0 - dy / (r.h * 0.8), 0, 1); if (Math.abs(lv - this.level[H.i]) > 0.002) { this.level[H.i] = lv; H.m = this.pitchOf(lv); H.h.bend(H.m); } }
      }
    }
    if (this.mode === 'free') this.R.step(e => { const h = Music.note('bottle', e.p || this.PITCH[e.m]); h.stop(Music.clock() + (e.d || 0.5)); this.blow[e.m] = 1; });
    if (this.doneT) {
      this.doneT -= dt;
      if (this.doneT <= 0) { this.doneT = 0; this.si++; this.pos = 0; if (this.si >= this.list.length) { this.over = true; return; } Kid.say(`下一首，${Music.song(this.list[this.si]).name}`); }
    }
  },
  draw(c) {
    Kid.ground(c, 'sky', this.t, 0.97);
    if (this.mode === 'menu') { Puppet.draw(c, App.pup, V.W / 2, V.H * 0.95, Math.min(V.H * 0.3, 260), Puppet.Poses.idle(this.t)); return musicDrawModeMenu(c, this.t, ['🎵 跟著吹', '🎨 自由吹']); }
    const wide = musicIsWide(), follow = this.mode === 'follow', S = follow ? this.seq() : null, next = follow && !this.doneT ? S[this.pos] : -1;
    // 桌子
    const r0 = this.rect(0), r7 = this.rect(7);
    Paper.rect(c, r0.x - r0.w / 2 - 20, r0.bot - 6, r7.x - r0.x + r0.w + 40, 26, '#a87545', 8, { border: 4 });
    // 紙片人在旁邊吹
    const ph = Math.min(r0.top - (wide ? 70 : 170), 260), px = wide ? V.W * 0.12 : V.W / 2, py = wide ? V.H * 0.95 : r0.top - 30;
    if (ph > 60 && (!wide || px + ph * 0.3 < r0.x - r0.w)) {
      const blowing = this.held || this.blow.some(v => v > 0.5);
      Puppet.draw(c, App.pup, px, py, ph, this.doneT ? Puppet.Poses.cheer(this.t) : { aL: 0.4, aR: 0.4, head: 0.1, sy: blowing ? 1.02 : 1, sx: blowing ? 0.99 : 1 });
      if (blowing) { const hd = musicHeadAt(px, py, ph); for (let k = 0; k < 3; k++) { const p = (this.t * 2 + k / 3) % 1; c.globalAlpha = 0.7 * (1 - p); c.fillStyle = '#fff'; c.beginPath(); c.arc(hd.x + ph * (0.12 + p * 0.25), hd.y + ph * 0.05, 5 + p * 8, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; } }
    }
    if (follow) musicSongDots(c, Music.song(this.list[Math.min(this.si, this.list.length - 1)]).name, S.length, this.pos, i => MUSIC_RAINBOW[S[i]], wide);
    else { Music.drawFreeBar(c, this.R, this.t); Kid.text(c, '↕ 按著瓶子上下拖，可以加水、倒水', V.W / 2, wide ? 90 : 162, 20, '#e0573c', 6); }
    for (let i = 0; i < 8; i++) this.drawBottle(c, i, i === next);
  },
  drawBottle(c, i, glow) {
    const r = this.rect(i), b = this.blow[i], bodyTop = r.top + r.h * 0.32, nw = r.w * 0.38, col = MUSIC_RAINBOW[i];
    const wob = Math.sin(this.t * 30) * b * 1.5;
    c.save(); c.translate(wob, 0);
    // 水
    const lv = this.level[i], wy = r.bot - 4 - (r.bot - 4 - bodyTop) * lv;
    c.fillStyle = col; c.globalAlpha = 0.75; c.beginPath(); Paper.rrect(c, r.x - r.w / 2 + 4, wy, r.w - 8, r.bot - 4 - wy, 8); c.fill(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(r.x - r.w / 2 + 6, wy, r.w - 12, 3);
    // 玻璃瓶
    c.lineWidth = 4; c.strokeStyle = glow ? '#ff8a1f' : 'rgba(80,110,140,0.85)'; c.fillStyle = glow ? 'rgba(255,246,168,0.35)' : 'rgba(220,240,255,0.25)';
    c.beginPath(); c.moveTo(r.x - nw / 2, r.top); c.lineTo(r.x - nw / 2, bodyTop - r.h * 0.08); c.quadraticCurveTo(r.x - r.w / 2, bodyTop - r.h * 0.04, r.x - r.w / 2, bodyTop + 10);
    c.lineTo(r.x - r.w / 2, r.bot - 8); c.quadraticCurveTo(r.x - r.w / 2, r.bot, r.x - r.w / 2 + 8, r.bot); c.lineTo(r.x + r.w / 2 - 8, r.bot); c.quadraticCurveTo(r.x + r.w / 2, r.bot, r.x + r.w / 2, r.bot - 8);
    c.lineTo(r.x + r.w / 2, bodyTop + 10); c.quadraticCurveTo(r.x + r.w / 2, bodyTop - r.h * 0.04, r.x + nw / 2, bodyTop - r.h * 0.08); c.lineTo(r.x + nw / 2, r.top); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(r.x - r.w * 0.3, bodyTop + 8, r.w * 0.1, r.h * 0.35);
    c.restore();
    Kid.text(c, MUSIC_DO[musicDegree(Math.round(this.pitchOf(lv)), 8)], r.x, r.bot - 22, Math.min(20, r.w * 0.34), '#fff', 5);
    // 吹氣
    if (b > 0) for (let k = 0; k < 2; k++) { const p = (this.t * 2.5 + k / 2) % 1; c.globalAlpha = b * (1 - p); Kid.text(c, '♪', r.x + (k ? 12 : -12), r.top - 12 - p * 40, 26, col, 4); c.globalAlpha = 1; }
    if (glow) Kid.emoji(c, '👇', r.x, r.top - 30 - Math.abs(Math.sin(this.t * 6)) * 12, 36);
  },
  hud() { return this.mode === 'free' ? { L: `🎨 <b>${this.played}</b>`, R: this.R.on ? '● 錄音中' : '' } : { L: `<b>${this.score}</b> 分`, R: this.mode === 'follow' ? `第 ${Math.min(this.si + 1, this.list.length)} / ${this.list.length} 首` : '' }; },
});

// ---- 👼 天使豎琴 ----
registerGame({
  id: 'harp', music: true, name: '天使豎琴', icon: '👼', color: '#f5b400', kid: true, noBgm: true,
  desc: '手指刷過琴弦，彈出像天使一樣的聲音！',
  howto: '選「跟著彈」：哪一條弦發亮就點它（也可以用手指刷過去），彈出一首兒歌，彈完兩首就完成。選「自由彈」：手指從琴弦上刷過去，就會叮叮咚咚響，還可以錄起來再播放。紅色的弦是 Do，藍色的弦是 Fa。',
  N: 15,
  pitch(i) { return 60 + [0, 2, 4, 5, 7, 9, 11][i % 7] + Math.floor(i / 7) * 12; },
  start() {
    this.t = 0; this.score = 0; this.over = false; this.overText = '天使豎琴家！'; this.mode = 'menu';
    this.vib = new Array(this.N).fill(0); this.R = Music.rec(); this.played = 0; this.strum = null; this.notes = [];
    this.list = Kid.shuffle(Music.SONGS.map(s => s.id)).slice(0, 2); this.si = 0; this.pos = 0; this.doneT = 0;
    Music.load('harp');
  },
  // 兒歌的音 → 第幾條弦（高八度彈，比較像豎琴）
  stringOf(m) { const t = m + 12, k = [0, 2, 4, 5, 7, 9, 11].indexOf(((t % 12) + 12) % 12); const i = (Math.floor(t / 12) - 5) * 7 + (k < 0 ? 0 : k); return clamp(i, 0, this.N - 1); },
  seq() { return Music.song(this.list[this.si]).notes.map(n => this.stringOf(n.m)); },
  frame() {
    const wide = musicIsWide(), x0 = wide ? V.W * 0.3 : 26, x1 = wide ? V.W - 40 : V.W - 26, top = wide ? V.H * 0.22 : V.H * 0.38, bot = V.H * 0.94;
    return { x0, x1, top, bot, gap: (x1 - x0) / this.N };
  },
  strX(F, i) { return F.x0 + F.gap * (i + 0.5); },
  strTop(F, i) { return F.top + (F.bot - F.top) * (0.04 + i / this.N * 0.4); },
  at(x, y) { const F = this.frame(); if (y < F.top - 20 || y > F.bot + 10) return -1; const i = Math.floor((x - F.x0) / F.gap); return i >= 0 && i < this.N && y > this.strTop(F, i) - 30 ? i : -1; },
  tap(x, y) {
    if (this.mode === 'menu') { const B = musicModeBtns(); if (Kid.hit(B[0], x, y, 4)) { this.mode = 'follow'; Kid.say(`我們來彈${Music.song(this.list[0]).name}`); } else if (Kid.hit(B[1], x, y, 4)) this.mode = 'free'; return; }
    if (this.mode === 'free') { const b = Music.freeBarTap(this.R, x, y); if (b === 'done') { this.score = Math.min(999, this.played); this.over = true; return; } if (b) return; }
    const i = this.at(x, y); if (i >= 0) { this.pluck(i); this.strum = { last: i }; }
  },
  key(k) {
    if (this.mode === 'menu') return;
    const i = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'].indexOf(k); if (i >= 0) this.pluck(i + 7);
    else if (this.mode === 'follow' && (k === 'space' || k === 'enter')) this.pluck(this.seq()[this.pos] || 7);
  },
  pluck(i, fromRec) {
    Music.note('harp', this.pitch(i), { vol: 0.8 }); this.vib[i] = 1;
    const F = this.frame(); this.notes.push({ x: this.strX(F, i), y: this.strTop(F, i), t: 0, c: i % 7 === 0 ? '#e8453c' : i % 7 === 3 ? '#3f6fe0' : '#f5b400' });
    if (fromRec) return;
    this.played++; this.R.add({ m: i });
    if (this.mode !== 'follow' || this.doneT) return;
    const S = this.seq();
    if (i === S[this.pos]) {
      this.pos++; this.score += 5;
      if (this.pos >= S.length) { this.score += 50; this.doneT = 2.2; Sfx.play('win'); FX.burst(V.W / 2, V.H * 0.3, 40, undefined, 1.2); FX.text(V.W / 2, V.H * 0.3, `${Music.song(this.list[this.si]).name} 彈完了！`, '#e0573c', 40); }
    }
  },
  update(dt) {
    this.t += dt;
    for (let i = 0; i < this.N; i++) this.vib[i] = Math.max(0, this.vib[i] - dt * 1.2);
    for (const n of this.notes) n.t += dt; this.notes = this.notes.filter(n => n.t < 1.2);
    // 刷弦：手指滑過的每一條弦都會響
    if (this.strum) {
      if (!Input.down) this.strum = null;
      else { const F = this.frame(), j = clamp(Math.floor((Input.x - F.x0) / F.gap), 0, this.N - 1); if (j !== this.strum.last && Input.y > F.top - 20) { const d = j > this.strum.last ? 1 : -1; for (let i = this.strum.last + d; i !== j + d; i += d) this.pluck(i); this.strum.last = j; } }
    }
    if (this.mode === 'free') this.R.step(e => this.pluck(e.m, true));
    if (this.doneT) {
      this.doneT -= dt;
      if (this.doneT <= 0) { this.doneT = 0; this.si++; this.pos = 0; if (this.si >= this.list.length) { this.over = true; return; } Kid.say(`下一首，${Music.song(this.list[this.si]).name}`); }
    }
  },
  draw(c) {
    // 雲上的天空
    const g = c.createLinearGradient(0, 0, 0, V.H); g.addColorStop(0, '#b9d9ff'); g.addColorStop(1, '#ffe9f4'); c.fillStyle = g; c.fillRect(-20, -20, V.W + 40, V.H + 40);
    for (let i = 0; i < 7; i++) { const cx = ((i * 173 + this.t * 12) % (V.W + 200)) - 100, cy = V.H * (0.15 + (i * 0.13) % 0.7); c.fillStyle = 'rgba(255,255,255,0.8)'; for (const [dx, r] of [[-30, 26], [0, 36], [32, 24]]) { c.beginPath(); c.arc(cx + dx, cy, r, 0, Math.PI * 2); c.fill(); } }
    const wide = musicIsWide();
    if (this.mode === 'menu') { this.drawAngel(c, V.W / 2, V.H * 0.95, Math.min(V.H * 0.3, 260)); return musicDrawModeMenu(c, this.t, ['🎵 跟著彈', '🎨 自由彈']); }
    const F = this.frame(), follow = this.mode === 'follow', S = follow ? this.seq() : null, next = follow && !this.doneT ? S[this.pos] : -1;
    const ph = wide ? Math.min(V.H * 0.55, 380) : Math.min(F.top - 175, 220);
    if (ph > 60) this.drawAngel(c, wide ? V.W * 0.14 : V.W * 0.78, wide ? V.H * 0.9 : F.top - 10, ph);
    if (follow) musicSongDots(c, Music.song(this.list[Math.min(this.si, this.list.length - 1)]).name, S.length, this.pos, () => '#f5b400', wide);
    else Music.drawFreeBar(c, this.R, this.t);
    // 豎琴框：上面彎彎的琴頸、下面的共鳴箱
    c.strokeStyle = '#c99a2e'; c.lineWidth = 12; c.lineCap = 'round';
    c.beginPath(); c.moveTo(F.x0 - 6, F.bot); c.lineTo(F.x0 - 6, F.top); c.quadraticCurveTo((F.x0 + F.x1) / 2, F.top - 40, F.x1 + 6, this.strTop(F, this.N - 1)); c.stroke();
    Paper.rect(c, F.x0 - 16, F.bot - 6, F.x1 - F.x0 + 32, 26, '#d9a93a', 10, { border: 4 });
    for (let i = 0; i < this.N; i++) {
      const x = this.strX(F, i), t0 = this.strTop(F, i), v = this.vib[i], glow = i === next;
      const col = i % 7 === 0 ? '#e8453c' : i % 7 === 3 ? '#3f6fe0' : '#fffdf5';
      if (glow) { c.fillStyle = 'rgba(255,240,140,0.6)'; c.fillRect(x - F.gap * 0.45, t0, F.gap * 0.9, F.bot - t0); }
      c.strokeStyle = col; c.lineWidth = 2.5 + (this.N - i) * 0.12; c.beginPath();
      for (let y = t0; y <= F.bot; y += 10) { const xx = x + Math.sin((y - t0) / (F.bot - t0) * Math.PI) * Math.sin(this.t * 50 + i) * v * 5; y === t0 ? c.moveTo(xx, y) : c.lineTo(xx, y); }
      c.stroke();
      c.fillStyle = '#8a5a20'; c.beginPath(); c.arc(x, t0, 3.5, 0, Math.PI * 2); c.fill();
      if (glow) Kid.emoji(c, '👇', x, t0 - 26 - Math.abs(Math.sin(this.t * 6)) * 10, 32);
    }
    for (const nt of this.notes) { c.globalAlpha = 1 - nt.t / 1.2; Kid.text(c, '♪', nt.x, nt.y - 20 - nt.t * 90, 26, nt.c, 5); c.globalAlpha = 1; }
  },
  // 有翅膀和光環的紙片人
  drawAngel(c, x, y, h) {
    const f = Math.sin(this.t * 3) * 0.15, hd = musicHeadAt(x, y - h * 0.04, h), b = Music.bodyAt(x, y - h * 0.04, h);
    for (const s of [-1, 1]) { c.save(); c.translate(b.x + s * h * 0.08, b.y - h * 0.08); c.rotate(s * (0.5 + f)); Paper.shape(c, cc => cc.ellipse(s * h * 0.14, 0, h * 0.17, h * 0.09, 0, 0, Math.PI * 2), '#fffdf5', { border: 3, blur: 4 }); c.restore(); }
    Puppet.draw(c, App.pup, x, y - h * 0.04 - Math.abs(Math.sin(this.t * 2)) * h * 0.02, h, this.doneT ? Puppet.Poses.cheer(this.t) : { aL: 0.9, aLf: 1.2, aR: 0.9 + Math.sin(this.t * 4) * 0.2, aRf: 1.2, head: 0.1 * Math.sin(this.t * 1.5) });
    c.strokeStyle = '#ffd23f'; c.lineWidth = 5; c.beginPath(); c.ellipse(hd.x, hd.y - h * 0.15, h * 0.08, h * 0.025, 0, 0, Math.PI * 2); c.stroke();
  },
  hud() { return this.mode === 'free' ? { L: `🎨 <b>${this.played}</b>`, R: this.R.on ? '● 錄音中' : '' } : { L: `<b>${this.score}</b> 分`, R: this.mode === 'follow' ? `第 ${Math.min(this.si + 1, this.list.length)} / ${this.list.length} 首` : '' }; },
});

// ---- 🎠 旋轉木馬音樂盒 ----
registerGame({
  id: 'musicbox', music: true, name: '旋轉木馬音樂盒', icon: '🎠', color: '#ff7eb6', kid: true, noBgm: true,
  desc: '在滾筒上放小釘子，轉動音樂盒，旋轉木馬就會唱歌！',
  howto: '選「跟著放」：滾筒上有淡淡的圓點，點那一直排就會放上釘子，全部放好音樂盒就會轉動唱出兒歌，做完兩首就完成。選「自由編曲」：點格子放釘子（再點一次拿掉），按「轉動」聽聽看自己編的歌。',
  ROWS: 8, COLS: 16,
  PITCH: [72, 74, 76, 77, 79, 81, 83, 84],
  start() {
    this.t = 0; this.score = 0; this.over = false; this.overText = '音樂盒做好了！'; this.mode = 'menu';
    this.grid = Array.from({ length: this.COLS }, () => new Array(this.ROWS).fill(0)); this.ghost = null; this.spin = false; this.col = -1; this.nextT = 0; this.rot = 0; this.pop = new Array(this.ROWS).fill(0);
    this.list = Kid.shuffle(['twinkle', 'lamb', 'bee', 'joy', 'bridge']).slice(0, 2); this.si = 0; this.doneT = 0; this.played = 0;
    Music.load('musicbox');
  },
  // 歌的前 16 拍（只取在拍子上的音）→ 每一直排一個釘子
  loadSong() {
    const S = Music.song(this.list[this.si]); this.ghost = new Array(this.COLS).fill(-1);
    S.notes.forEach(n => { if (n.beat < this.COLS && n.beat % 1 === 0) this.ghost[n.beat] = musicDegree(n.m, 8); });
    this.grid = Array.from({ length: this.COLS }, () => new Array(this.ROWS).fill(0)); this.spin = false; this.col = -1;
  },
  layout() {
    const wide = musicIsWide(), x0 = wide ? V.W * 0.36 : 16, x1 = V.W - 16, y0 = wide ? V.H * 0.3 : V.H * 0.53, y1 = V.H * (wide ? 0.82 : 0.86);
    const cw = (x1 - x0 - 40) / this.COLS, ch = (y1 - y0) / this.ROWS;
    const bw = Math.min(150, (V.W - 60) / 3), by = V.H * (wide ? 0.91 : 0.935);
    return { wide, x0: x0 + 40, y0, cw, ch, b1: { x: V.W / 2 - bw - 10, y: by, w: bw, h: 50 }, b2: { x: V.W / 2, y: by, w: bw, h: 50 }, b3: { x: V.W / 2 + bw + 10, y: by, w: bw, h: 50 } };
  },
  cell(L, k, r) { return { x: L.x0 + L.cw * (k + 0.5), y: L.y0 + L.ch * (this.ROWS - 1 - r + 0.5) }; },
  tap(x, y) {
    if (this.mode === 'menu') { const B = musicModeBtns(); if (Kid.hit(B[0], x, y, 4)) { this.mode = 'follow'; this.loadSong(); Kid.say(`我們來做${Music.song(this.list[0]).name}`); } else if (Kid.hit(B[1], x, y, 4)) { this.mode = 'free'; } return; }
    const L = this.layout();
    if (this.mode === 'free') {
      if (Kid.hit(L.b1, x, y, 3)) { this.grid.forEach(cl => cl.fill(0)); Sfx.play('click'); return; }
      if (Kid.hit(L.b2, x, y, 3)) { this.toggleSpin(); return; }
      if (Kid.hit(L.b3, x, y, 3)) { this.spin = false; this.score = Math.min(999, this.grid.flat().filter(v => v).length * 5); this.over = true; return; }
    }
    const k = Math.floor((x - L.x0) / L.cw), r = this.ROWS - 1 - Math.floor((y - L.y0) / L.ch);
    if (k < 0 || k >= this.COLS || y < L.y0 - 10 || y > L.y0 + L.ch * this.ROWS + 10) return;
    if (this.mode === 'follow') {
      if (this.doneT || this.spin) return;
      // 點那一直排就放對的釘子（小朋友不用對準格子）
      const g = this.ghost[k]; if (g < 0 || this.grid[k][g]) return;
      this.grid[k][g] = 1; this.score += 10; this.ping(g); this.played++;
      if (this.ghost.every((v, i) => v < 0 || this.grid[i][v])) { Kid.say('轉轉看！'); this.spinOnce = true; this.startSpin(0.8); }
      return;
    }
    const rr = clamp(r, 0, this.ROWS - 1); this.grid[k][rr] ^= 1; if (this.grid[k][rr]) { this.ping(rr); this.played++; }
  },
  key(k) { if (this.mode === 'free' && (k === 'space' || k === 'enter')) this.toggleSpin(); },
  ping(r, at) { Music.note('musicbox', this.PITCH[r], { at, vol: 0.85 }); if (!at) this.pop[r] = 1; },
  toggleSpin() { if (this.spin) { this.spin = false; Sfx.play('click'); } else this.startSpin(0.15); },
  startSpin(delay) { const a = Sfx.unlock(); this.spin = true; this.col = -1; this.nextT = (a ? a.currentTime : 0) + delay; },
  update(dt) {
    this.t += dt; for (let r = 0; r < this.ROWS; r++) this.pop[r] = Math.max(0, this.pop[r] - dt * 3);
    if (this.spin) {
      this.rot += dt * 1.2;
      const a = Sfx.unlock();
      if (a) while (this.nextT < a.currentTime + 0.1) {
        this.col++;
        if (this.col >= this.COLS) { if (this.spinOnce) { this.spinOnce = false; this.spin = false; this.finishSong(); break; } this.col = 0; }
        const k = this.col, at = this.nextT;
        this.grid[k].forEach((v, r) => { if (v) { this.ping(r, at); setTimeout(() => { this.pop[r] = 1; }, Math.max(0, (at - a.currentTime) * 1000)); } });
        this.nextT += 60 / (this.mode === 'follow' ? Music.song(this.list[this.si]).bpm : 120);
      }
    }
    if (this.doneT) { this.doneT -= dt; if (this.doneT <= 0) { this.doneT = 0; this.si++; if (this.si >= this.list.length) { this.over = true; return; } this.loadSong(); Kid.say(`下一首，${Music.song(this.list[this.si]).name}`); } }
  },
  finishSong() { this.score += 50; this.doneT = 1.6; Sfx.play('win'); FX.burst(V.W / 2, V.H * 0.3, 40, undefined, 1.2); FX.text(V.W / 2, V.H * 0.3, `${Music.song(this.list[this.si]).name} 完成！`, '#e0573c', 40); },
  drawCarousel(c, x, y, s) {
    // 屋頂
    Paper.shape(c, cc => { cc.moveTo(x - s, y - s * 0.55); cc.lineTo(x, y - s * 1.05); cc.lineTo(x + s, y - s * 0.55); cc.closePath(); }, '#ff7eb6', { border: 4, blur: 6 });
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff6a8' : '#ff9fd0'; c.beginPath(); c.arc(x - s + (i + 0.5) * s / 3, y - s * 0.55, s / 6, 0, Math.PI); c.fill(); }
    Paper.circle(c, x, y - s * 1.1, s * 0.08, '#ffd23f', { border: 3, blur: 2 });
    // 底座
    Paper.rect(c, x - s * 1.05, y + s * 0.3, s * 2.1, s * 0.18, '#c93a5a', 8, { border: 4 });
    // 柱子和木馬（轉的時候上下跑）
    const items = [];
    for (let i = 0; i < 4; i++) { const a = this.rot + i * Math.PI / 2, z = Math.cos(a); items.push({ a, z, i }); }
    items.sort((p, q) => p.z - q.z).forEach(({ a, z, i }) => {
      const px = x + Math.sin(a) * s * 0.75, sc = 0.75 + (z + 1) * 0.15, bob = Math.sin(this.rot * 3 + i) * s * 0.08;
      c.strokeStyle = '#d9a93a'; c.lineWidth = 4; c.beginPath(); c.moveTo(px, y - s * 0.5); c.lineTo(px, y + s * 0.3); c.stroke();
      c.globalAlpha = 0.65 + (z + 1) * 0.175; Kid.emoji(c, i % 2 ? '🦄' : '🐴', px, y - s * 0.05 + bob, s * 0.42 * sc); c.globalAlpha = 1;
    });
  },
  draw(c) {
    const g = c.createLinearGradient(0, 0, 0, V.H); g.addColorStop(0, '#ffe3f1'); g.addColorStop(1, '#fff6dc'); c.fillStyle = g; c.fillRect(-20, -20, V.W + 40, V.H + 40);
    const wide = musicIsWide();
    if (this.mode === 'menu') { this.drawCarousel(c, V.W / 2, V.H * 0.82, Math.min(120, V.W * 0.25)); return musicDrawModeMenu(c, this.t, ['🎵 跟著放', '🎨 自由編曲']); }
    const L = this.layout(), follow = this.mode === 'follow';
    const cs = wide ? Math.min(V.W * 0.13, V.H * 0.28) : Math.min(90, (L.y0 - 200) * 0.6);
    if (cs > 30) this.drawCarousel(c, wide ? V.W * 0.17 : V.W * 0.3, wide ? V.H * 0.55 : L.y0 - cs * 0.6 - 12, cs);
    const ph = wide ? Math.min(V.H * 0.32, 220) : Math.min(L.y0 - 190, 200);
    if (ph > 60) { const crank = this.spin ? this.rot * 4 : 0; Puppet.draw(c, App.pup, wide ? V.W * 0.17 : V.W * 0.74, wide ? V.H * 0.97 : L.y0 - 8, ph, this.doneT ? Puppet.Poses.cheer(this.t) : { aR: 1.2 + Math.sin(crank) * 0.5, aRf: 1 + Math.cos(crank) * 0.4, aL: 0.3, head: 0.08 * Math.sin(this.t * 2) }); }
    if (follow) { const n = this.ghost.filter(v => v >= 0).length, k = this.ghost.filter((v, i) => v >= 0 && this.grid[i][v]).length; Kid.text(c, `🎵 ${Music.song(this.list[this.si]).name}（${k} / ${n}）`, V.W / 2, wide ? 34 : 118, 26, '#e0573c'); }
    // 滾筒
    const W = L.cw * this.COLS, H = L.ch * this.ROWS;
    Paper.rect(c, L.x0 - 44, L.y0 - 12, W + 56, H + 24, '#d9a93a', 14, { border: 5 });
    for (let r = 0; r < this.ROWS; r++) {
      const y = L.y0 + L.ch * (this.ROWS - 1 - r + 0.5);
      Paper.circle(c, L.x0 - 22, y, Math.min(14, L.ch * 0.4) * (1 + this.pop[r] * 0.3), MUSIC_RAINBOW[r], { border: 2, blur: 0 });
      Kid.text(c, MUSIC_DO[r].slice(0, 2), L.x0 - 22, y + 1, Math.min(11, L.ch * 0.32), '#fff', 0);
      c.fillStyle = r % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)'; c.fillRect(L.x0, y - L.ch / 2, W, L.ch);
    }
    for (let k = 0; k <= this.COLS; k++) { c.fillStyle = k % 4 ? 'rgba(120,80,20,0.25)' : 'rgba(120,80,20,0.6)'; c.fillRect(L.x0 + k * L.cw - 1, L.y0, 2, H); }
    if (this.spin && this.col >= 0) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(L.x0 + this.col * L.cw, L.y0, L.cw, H); }
    const pr = Math.min(L.cw, L.ch) * 0.36;
    for (let k = 0; k < this.COLS; k++) {
      if (follow && this.ghost[k] >= 0 && !this.grid[k][this.ghost[k]]) { const p = this.cell(L, k, this.ghost[k]); c.strokeStyle = MUSIC_RAINBOW[this.ghost[k]]; c.lineWidth = 3; c.setLineDash([4, 4]); c.beginPath(); c.arc(p.x, p.y, pr * (1 + 0.15 * Math.sin(this.t * 5 + k)), 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
      for (let r = 0; r < this.ROWS; r++) if (this.grid[k][r]) { const p = this.cell(L, k, r); Paper.circle(c, p.x, p.y, pr, MUSIC_RAINBOW[r], { border: 2, blur: 2 }); }
    }
    if (!follow) {
      Kid.button(c, L.b1, '🗑 清除', '#8a6fc9', { size: 22 });
      Kid.button(c, L.b2, this.spin ? '⏹ 停止' : '▶ 轉動', this.spin ? '#e8453c' : '#2fa5c9', { size: 22, pop: this.spin ? 0 : Math.abs(Math.sin(this.t * 3)) * 0.1 });
      Kid.button(c, L.b3, '✔ 完成', '#45ad4a', { size: 22 });
    }
  },
  hud() { return this.mode === 'free' ? { L: `🎨 <b>${this.grid.flat().filter(v => v).length}</b>`, R: '' } : { L: `<b>${this.score}</b> 分`, R: this.mode === 'follow' ? `第 ${Math.min(this.si + 1, this.list.length)} / ${this.list.length} 首` : '' }; },
});

// ---- 👂 聲音猜猜看 ----
registerGame({
  id: 'soundquiz', music: true, name: '聲音猜猜看', icon: '👂', color: '#45ad4a', kid: true, noBgm: true, levels: 2,
  desc: '仔細聽，這是什麼聲音？是樂器還是小鳥？',
  howto: '每一題會播一個聲音，聽完點對的圖片。想再聽一次就按「🔊 再聽一次」。簡單有 3 個選項，普通有 4 個，一共 10 題。',
  POOL: [
    { id: 'piano', e: '🎹', n: '鋼琴', inst: 'piano' }, { id: 'guitar', e: '🎸', n: '吉他', inst: 'guitar' }, { id: 'violin', e: '🎻', n: '小提琴', inst: 'violin' },
    { id: 'trumpet', e: '🎺', n: '小號', inst: 'trumpet' }, { id: 'drum', e: '🥁', n: '鼓', inst: 'drums' }, { id: 'bell', e: '🔔', n: '鈴鐺', inst: 'glock' },
    { id: 'ocarina', e: '🏺', n: '陶笛', inst: 'ocarina' }, { id: 'bird', e: '🐦', n: '小鳥', fx: 'bird' }, { id: 'sea', e: '🌊', n: '海浪', fx: 'sea' },
    { id: 'phone', e: '☎️', n: '電話', fx: 'phone' }, { id: 'heli', e: '🚁', n: '直升機', fx: 'heli' }, { id: 'clap', e: '👏', n: '拍手', fx: 'clap' },
  ],
  start() {
    this.t = 0; this.score = 0; this.over = false; this.overText = ''; this.q = 0; this.ok = 0; this.firstTry = true;
    this.order = Kid.shuffle(this.POOL.slice()).slice(0, 10); this.choices = []; this.wait = 0.8; this.shake = {}; this.doneT = 0; this.listen = 0;
    for (const p of this.POOL) { if (p.inst && p.inst !== 'drums') Music.load(p.inst); if (p.fx) Music.fxLoad(p.fx); }
    this.setup();
  },
  setup() {
    const ans = this.order[this.q], n = byDiff(3, 4, 4);
    this.choices = Kid.shuffle([ans, ...Kid.shuffle(this.POOL.filter(p => p !== ans)).slice(0, n - 1)]);
    this.firstTry = true; this.shake = {}; this.pending = true; this.pendT = 0;
  },
  // 播放：樂器彈一小段 Do Mi Sol Do，音效直接播錄音
  playSound() {
    const p = this.order[this.q]; this.listen = 2;
    if (p.fx) return Music.fx(p.fx);
    const a = Sfx.unlock(); if (!a) return true;
    if (p.inst !== 'drums' && !Music.ready(p.inst)) return false;
    const t0 = a.currentTime + 0.05;
    if (p.inst === 'drums') { ['kick', 'hat', 'snare', 'hat', 'kick', 'kick', 'snare', 'crash'].forEach((k, i) => Music.drum(k, { at: t0 + i * 0.22 })); return true; }
    if (p.inst === 'guitar') { [[52, 55, 60, 64, 67, 72], [53, 57, 60, 65, 69, 72], [55, 59, 62, 67, 71, 74], [52, 55, 60, 64, 67, 72]].forEach((ch, k) => ch.forEach((m, i) => Music.note('guitar', m, { at: t0 + k * 0.55 + i * 0.025, vol: 0.6 }))); return true; }
    const base = p.inst === 'glock' ? 84 : p.inst === 'ocarina' ? 72 : 60;
    [0, 4, 7, 12].forEach((d, i) => { const h = Music.note(p.inst, base + d, { at: t0 + i * 0.38, vol: 0.9 }); h.stop(t0 + i * 0.38 + 0.35); });
    return true;
  },
  layout() {
    const wide = musicIsWide(), n = this.choices.length, cols = wide ? n : n === 4 ? 2 : 3, rows = Math.ceil(n / cols);
    const cw = Math.min(wide ? 190 : 170, (V.W - 30) / cols - 12), chh = Math.min(cw * 1.05, wide ? V.H * 0.42 : 200);
    const y0 = wide ? V.H * 0.66 : V.H * (rows > 1 ? 0.6 : 0.68);
    const C = this.choices.map((p, i) => ({ x: V.W / 2 + ((i % cols) - (cols - 1) / 2) * (cw + 12), y: y0 + (Math.floor(i / cols) - (rows - 1) / 2) * (chh + 14), w: cw, h: chh, p }));
    const rep = { x: V.W / 2, y: wide ? V.H * 0.3 : V.H * (rows > 1 ? 0.33 : 0.42), w: Math.min(260, V.W - 60), h: 60 };
    return { wide, C, rep };
  },
  tap(x, y) {
    if (this.doneT || this.pending) return;
    const L = this.layout();
    if (Kid.hit(L.rep, x, y, 4)) { this.playSound(); return; }
    for (const b of L.C) if (Kid.hit(b, x, y, 4)) return this.answer(b.p);
  },
  key(k) { const i = ['1', '2', '3', '4'].indexOf(k); if (i >= 0 && this.choices[i]) this.answer(this.choices[i]); else if (k === 'space' || k === 'enter') this.playSound(); },
  answer(p) {
    if (this.doneT || this.pending) return;
    const ans = this.order[this.q];
    if (p === ans) {
      this.score += this.firstTry ? 10 : 5; if (this.firstTry) this.ok++;
      Sfx.play('ding'); Kid.say(ans.n); FX.text(V.W / 2, V.H * 0.2, `${ans.e} ${ans.n}！`, '#45ad4a', 40); this.doneT = 1.6; this.right = p;
    } else { this.firstTry = false; this.shake[p.id] = 0.5; Sfx.play('nope'); }
  },
  update(dt) {
    this.t += dt; this.listen = Math.max(0, this.listen - dt);
    for (const k in this.shake) this.shake[k] = Math.max(0, this.shake[k] - dt);
    if (this.pending) {
      this.pendT += dt; this.wait -= dt;
      if (this.wait <= 0) { const okk = this.playSound(); if (okk || this.pendT > 4) { this.pending = false; this.wait = 0; } else this.wait = 0.25; }
    }
    if (this.doneT) {
      this.doneT -= dt;
      if (this.doneT <= 0) { this.doneT = 0; this.right = null; this.q++; if (this.q >= this.order.length) { this.overText = `10 題答對 ${this.ok} 題！`; this.over = true; return; } this.wait = 0.6; this.setup(); }
    }
  },
  draw(c) {
    Kid.ground(c, 'meadow', this.t, 0.97);
    const L = this.layout(), wide = L.wide, lis = this.listen > 0;
    // 紙片人把手放在耳朵旁邊聽
    const ph = wide ? Math.min(V.H * 0.5, 330) : Math.min(L.rep.y - 40 - 140, 190), px = wide ? V.W * 0.13 : V.W / 2, py = wide ? V.H * 0.95 : L.rep.y - 40;
    if (ph > 60) {
      Puppet.draw(c, App.pup, px, py, ph, this.doneT ? Puppet.Poses.cheer(this.t) : { aR: 2.3, aRf: 1.6, aL: 0.3, head: lis ? 0.15 * Math.sin(this.t * 3) : 0.1 });
      if (lis) for (let k = 0; k < 3; k++) { const q = (this.t * 1.2 + k / 3) % 1, hd = musicHeadAt(px, py, ph); c.globalAlpha = 1 - q; c.strokeStyle = '#3f6fe0'; c.lineWidth = 3; c.beginPath(); c.arc(hd.x + ph * 0.1, hd.y, ph * (0.1 + q * 0.2), -0.6, 0.6); c.stroke(); c.globalAlpha = 1; }
    }
    Kid.text(c, `第 ${Math.min(this.q + 1, 10)} / 10 題：這是什麼聲音？`, V.W / 2, wide ? 34 : 112, 24, '#4a3520');
    Kid.button(c, L.rep, '🔊 再聽一次', '#3f8fe0', { size: 26, pop: lis ? Math.abs(Math.sin(this.t * 8)) * 0.08 : 0 });
    for (const b of L.C) {
      const sh = (this.shake[b.p.id] || 0) * Math.sin(this.t * 60) * 10, right = this.right === b.p;
      c.save(); c.translate(b.x + sh, b.y); if (right) c.scale(1.08, 1.08);
      Paper.rect(c, -b.w / 2, -b.h / 2, b.w, b.h, right ? '#d8f5c8' : '#fffdf5', 18, { border: 5, edge: right ? '#45ad4a' : undefined, blur: 6 });
      Kid.emoji(c, b.p.e, 0, -b.h * 0.1, b.h * 0.5);
      Kid.text(c, b.p.n, 0, b.h * 0.34, Math.min(24, b.w * 0.2), '#4a3520', 0);
      c.restore();
    }
  },
  hud() { return { L: `<b>${this.score}</b> 分`, R: `第 ${Math.min(this.q + 1, 10)} / 10 題` }; },
});
