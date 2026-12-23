'use strict';
// =====================================================
//  鏡頭體感遊戲（用 js/motion.js）：站在前鏡頭前面，紙片人跟著你動
//  只有打開鏡頭體感（網頁版網址加 ?motion=1）才會出現；App 版看不到
//  內容分級：沒有打人、打角色的動作；不會輸
// =====================================================
if (Motion.on) {
  // 每一幀的時間（準備畫面 draw 拿到的 dt 是 0，紙片人還是要跟著動，讓玩家先確定鏡頭看得到自己）
  const camDt = g => { const now = performance.now(), dt = g._lt ? Math.min(0.1, (now - g._lt) / 1000) : 1 / 60; g._lt = now; return dt; };
  const camPH = () => Math.min(V.H * 0.62, V.W * 1.05);

  // ---- 照鏡子擺姿勢：照著後面的影子擺出一樣的手勢 ----
  registerGame({
    id: 'mirror', name: '照鏡子擺姿勢', icon: '🕺', color: '#8a6fd1', motion: true, cdTime: 5, levels: 2,
    desc: '站在鏡頭前，紙片人跟著你動！照著影子擺出一樣的姿勢。',
    howto: '📷 站在鏡頭前面（離手機大約 2 步），讓鏡頭拍到上半身，紙片人就會跟著你動。照著後面的影子擺出一樣的手勢，擺對了就得分！不會輸，限時 60 秒。準備好就舉起雙手開始。',
    TIME: 60,
    // [畫面左邊的手, 右邊的手] 往外的角度：0 = 垂下、1.57 = 平舉、3 = 舉高
    POSES: [[2.9, 2.9], [1.57, 1.57], [2.9, 0.2], [0.2, 2.9], [2.3, 2.3], [1.57, 2.9], [2.9, 1.57], [0.8, 0.8], [2.3, 0.8], [0.8, 2.3]],
    start() {
      this.t = 0; this.left = this.TIME; this.score = 0; this.n = 0; this.over = false; this.overText = '擺了好多姿勢！';
      this.hold = 0; this.cheer = 0; this.wait = 0; this.ti = -1; this.next(); Motion.reset();
    },
    next() { let i; do i = Math.floor(Math.random() * this.POSES.length); while (i === this.ti); this.ti = i; this.wait = 0; },
    tap() {},
    update(dt) {
      this.t += dt; this.cheer = Math.max(0, this.cheer - dt);
      if (!Motion.ok) return;   // 鏡頭看不到人（或相機沒開）：時間先停著
      this.left -= dt; this.wait += dt;
      if (this.left <= 0) { this.left = 0; this.over = true; return; }
      const T = this.POSES[this.ti], uL = Motion.armOut('L'), uR = Motion.armOut('R'), tol = byDiff(0.6, 0.42);
      const ok = uL != null && uR != null && Math.abs(uL - T[0]) < tol && Math.abs(uR - T[1]) < tol;
      this.hold = ok ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      if (this.hold > 0.35) {
        this.hold = 0; this.n++; const pts = this.wait < 2.5 ? 15 : 10; this.score += pts; this.cheer = 0.7;
        Sfx.play('star'); FX.burst(V.W / 2, V.H * 0.4, 26, undefined, 0.9); FX.text(V.W / 2, V.H * 0.22, `+${pts}`, '#ff7a00', 40);
        if (this.n % 5 === 0) Kid.say(pick(['好棒！', '好厲害！', '擺得好！']));
        this.next();
      }
    },
    draw(c) {
      const dt = camDt(this), gy = Kid.ground(c, 'orchard', this.t, 0.93), pup = Motion.puppet(), PH = camPH(), x = V.W / 2;
      const T = this.POSES[this.ti], arm = u => [Math.PI / 2 + u, Math.PI / 2 - u];
      // 影子：要擺的姿勢（手臂伸直）
      const [aL] = arm(T[0]), [, aR] = arm(T[1]);
      Puppet.draw(c, pup, x, gy, PH * 1.04, Motion.poseFrom(pup, { upL: aL, foL: aL, upR: aR, foR: aR }), { alpha: 0.4 });
      c.fillStyle = 'rgba(60,40,10,0.22)'; c.beginPath(); c.ellipse(x, gy + 2, 60, 12, 0, 0, Math.PI * 2); c.fill();
      // 自己：跟著鏡頭動
      Puppet.draw(c, pup, x, gy, PH, this.cheer ? Puppet.mix(Motion.pose(pup, dt), Puppet.Poses.cheer(this.t), 0.4) : Motion.pose(pup, dt));
      // 目標手勢的提示線：從肩膀往要擺的方向畫半透明的紫色手臂（影子被身體擋住時也看得清楚）
      const J = pup.J, k = PH / pup.H, len = PH * 0.34;
      c.save(); c.lineCap = 'round'; c.strokeStyle = this.hold > 0 ? 'rgba(95,191,74,0.6)' : 'rgba(138,111,209,0.55)'; c.fillStyle = c.strokeStyle; c.lineWidth = PH * 0.05;
      for (const [sh, a] of [[J.shL, aL], [J.shR, aR]]) {
        const sx = x + (sh.x - pup.foot.x) * k, sy = gy + (sh.y - pup.foot.y) * k, ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke(); c.beginPath(); c.arc(ex, ey, PH * 0.045, 0, Math.PI * 2); c.fill();
      }
      c.restore();
      // 擺對了一點點：上面的圈圈慢慢填滿
      if (this.hold > 0) {
        c.save(); c.lineWidth = 10; c.strokeStyle = '#5fbf4a'; c.lineCap = 'round';
        c.beginPath(); c.arc(x, V.H * 0.12, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.hold / 0.35)); c.stroke(); c.restore();
      }
      if (!Motion.drawHint(c)) {
        if (this.t < 6 || this.wait > 8) Kid.text(c, '照著影子擺出一樣的姿勢！', V.W / 2, V.H * 0.2, Kid.portrait() ? 24 : 30, '#7a4fc9');
      }
      Motion.drawRate(c);
    },
    hud() { return { L: `<b>${this.score}</b> 分　🕺 ${this.n}`, R: `⏱ ${Math.ceil(this.left)}` }; },
  });

  // ---- 伸手摘星星：左右走、伸手碰星星；跳起來摘高高的星星 ----
  registerGame({
    id: 'reachstar', name: '伸手摘星星', icon: '🙌', color: '#3d8fd6', motion: true, cdTime: 5, levels: 2,
    desc: '站在鏡頭前伸手摘星星，紙片人跟著你動！',
    howto: '📷 站在鏡頭前面（離手機大約 2 步），左右走動、伸手去碰星星就摘到了！彩虹星星分數最多，跳起來可以摘到高高的星星。不會輸，限時 60 秒。準備好就舉起雙手開始。',
    TIME: 60,
    start() {
      this.t = 0; this.left = this.TIME; this.score = 0; this.n = 0; this.over = false; this.overText = '摘到好多星星！';
      this.x = V.W / 2; this.items = []; this.spawnT = 0.6; this.cheer = 0; this.hands = null; Motion.reset();
    },
    get floor() { return V.H * 0.93; },
    // 沒有相機（沒允許、找不到）時：用手指點星星也可以摘
    tap(x, y) { if (Motion.active) return; for (const it of this.items) if (!it.done && Math.hypot(it.x - x, it.y - y) < 60) this.grab(it); },
    grab(it) {
      it.done = 1; this.n++; this.score += it.pts; this.cheer = 0.5; Sfx.play(it.pts > 10 ? 'star' : 'catch');
      FX.burst(it.x, it.y, it.pts > 10 ? 26 : 12, undefined, 0.7); FX.text(it.x, it.y - 40, `+${it.pts}`, '#ff7a00', 32);
      if (this.n % 10 === 0) Kid.say(pick(['好棒！', '好厲害！', '摘得好！']));
    },
    spawn() {
      const PH = camPH(), armLen = PH * 0.36, high = Math.random() < 0.12, rainbow = Math.random() < 0.12;
      let cx = this.x, cy = this.floor - PH * 0.72;
      if (Math.random() < 0.35) cx = rand(V.W * 0.15, V.W * 0.85);   // 有些在別的地方：要走過去
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), r = armLen * (high ? 1.35 : rand(0.75, 1.0));
      const x = clamp(cx + Math.cos(a) * r, 40, V.W - 40), y = clamp(cy + Math.sin(a) * r - (high ? armLen * 0.3 : 0), V.H * 0.12, this.floor - 60);
      this.items.push({ x, y, e: rainbow ? '🌈' : high ? '🌟' : '⭐', pts: rainbow ? 30 : high ? 20 : 10, life: byDiff(9, 7), age: 0, rot: rand(0, 6) });
    },
    update(dt) {
      this.t += dt; this.cheer = Math.max(0, this.cheer - dt);
      if (!Motion.ok && !Motion.err) return;   // 鏡頭看不到人：時間先停著（相機沒開時改用手指點）
      this.left -= dt;
      if (this.left <= 0) { this.left = 0; this.over = true; return; }
      this.spawnT -= dt;
      if (this.spawnT <= 0 && this.items.length < byDiff(3, 3)) { this.spawn(); this.spawnT = rand(0.7, 1.3); }
      const R = camPH() * byDiff(0.15, 0.12);
      for (const it of this.items) {
        it.age += dt; it.rot += dt * 2;
        if (it.age > it.life) it.done = 1;
        else if (this.hands && [this.hands.L, this.hands.R].some(h => Math.hypot(h.x - it.x, h.y - it.y) < R)) this.grab(it);
      }
      this.items = this.items.filter(it => !it.done);
    },
    draw(c) {
      const dt = camDt(this), gy = Kid.ground(c, 'sky', this.t, 0.93), pup = Motion.puppet(), PH = camPH();
      // 身體在鏡頭裡的左右位置 → 紙片人走到那裡（動作放大一點，不用走太遠）
      if (Motion.ok) this.x += (clamp(V.W * (0.5 + (Motion.bodyX() - 0.5) * 1.8), 60, V.W - 60) - this.x) * Math.min(1, dt * 8);
      for (const it of this.items) {
        const fade = Math.min(1, (it.life - it.age) / 1), pop = Math.min(1, it.age * 4);
        c.save(); c.globalAlpha = Math.max(0, fade); Kid.emoji(c, it.e, it.x, it.y, (it.pts > 10 ? 64 : 54) * pop, Math.sin(it.rot) * 0.25); c.restore();
      }
      const pose = Motion.pose(pup, dt);
      c.fillStyle = 'rgba(60,40,10,0.22)'; c.beginPath(); c.ellipse(this.x, gy + 2, 55, 11, 0, 0, Math.PI * 2); c.fill();
      Puppet.draw(c, pup, this.x, gy, PH, pose);
      this.hands = Motion.ok ? Motion.hands(pup, this.x, gy, PH, pose) : null;
      if (!Motion.drawHint(c)) {
        if (this.t < 6) Kid.text(c, '伸手去碰星星！', V.W / 2, V.H * 0.2, Kid.portrait() ? 26 : 32, '#2f74c0');
      } else if (Motion.err) Kid.text(c, '也可以用手指點星星', V.W / 2, V.H * 0.38, 22, '#4a3520');
      Motion.drawRate(c);
    },
    hud() { return { L: `<b>${this.score}</b> 分　⭐ ${this.n}`, R: `⏱ ${Math.ceil(this.left)}` }; },
  });
}
