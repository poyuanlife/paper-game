'use strict';
// =====================================================
//  鏡頭體感：前鏡頭看玩家的身體，紙片人跟著一起動
//  - 隱私：只有在鏡頭體感遊戲的「準備／遊玩／暫停」畫面才開相機，離開就馬上關掉；
//    畫面只在這台裝置上分析（MediaPipe 姿勢偵測，和拍人用的同一套），不錄影、不存檔、不上傳，
//    只找身體關節的位置，不辨識臉、也不認是誰。相機開著時，左下角一定看得到小畫面和「相機使用中」。
//  - 目前只在網頁版測試：網址加 ?motion=1 打開（記在 localStorage paper-motion），?motion=0 關掉。App 版不開。
//  - 自動測試：?motionfake=1 用假的身體動作（不開相機、不跑 AI），Motion.fakeArms = [左, 右] 可指定手臂角度
//  - 座標：Motion.lm 是 33 個點（MediaPipe 編號），已經左右翻成照鏡子的樣子，x 乘上畫面寬高比（和 y 同單位）
//  - 「左 L」＝畫面的左邊（照鏡子：你舉右手，畫面右邊的手舉起來）
// =====================================================
const Motion = (() => {
  const KEY = 'paper-motion', q = location.search;
  try { if (/[?&]motion=1\b/.test(q)) localStorage.setItem(KEY, '1'); if (/[?&]motion=0\b/.test(q)) localStorage.removeItem(KEY); } catch (e) {}
  const fake = /[?&]motionfake=1\b/.test(q) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const on = !NATIVE && (fake || (() => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } })());
  const LITE = new URL('vendor/models/pose_landmarker_lite.task', location.href).href;
  const FULL = new URL('vendor/models/pose_landmarker_full.task', location.href).href;
  const CAM_STATES = ['ready', 'play', 'pause'];
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });

  const M = { on, fake, active: false, ok: false, lm: null, aspect: 4 / 3, rate: 0, ms: 0, err: '', status: '', seenT: 0, fakeArms: null };
  let box = null, video = null, stream = null, landP = null, raf = 0, want = false, lastVT = -1, lastRun = 0, cnt = 0, cntT = 0, fakeT = 0;

  function ui() {
    if (box) return;
    box = document.createElement('div'); box.id = 'motionCam'; box.hidden = true;
    box.innerHTML = '<video playsinline muted autoplay></video><span class="mcLabel"></span>';
    box.querySelector('.mcLabel').textContent = tr('● 相機使用中');
    document.body.appendChild(box); video = box.querySelector('video');
  }

  function getLand() {
    if (landP) return landP;
    landP = (async () => {
      const { mp, files } = await Cutout.vision();
      let err = null;
      for (const model of [LITE, FULL]) for (const delegate of Cutout.delegates()) {
        try { return await mp.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', numPoses: 1 }); }
        catch (e) { err = e; }
      }
      throw err || new Error('pose');
    })();
    landP.catch(() => { landP = null; });
    return landP;
  }

  async function start() {
    if (!on || want) return;
    want = true; M.err = ''; M.ok = false; M.lm = null; M.seenT = 0;
    if (fake) { M.active = true; fakeT = 0; loop(); return; }
    ui();
    M.status = '開啟相機中…';
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('none'), { name: 'NotFoundError' });
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      if (!want) { s.getTracks().forEach(t => t.stop()); return; }   // 開到一半就離開了
      stream = s;
    } catch (e) {
      want = false; M.status = '';
      M.err = e && e.name === 'NotAllowedError' ? '相機沒有打開：請允許使用相機，再重新開始' : '找不到可以用的相機';
      return;
    }
    M.active = true; video.srcObject = stream; box.hidden = false;
    try { await video.play(); } catch (e) {}
    M.status = '準備體感工具中（第一次會比較久）…';
    try { await getLand(); } catch (e) { console.warn('motion pose', e); M.err = '體感工具啟動失敗'; M.status = ''; stop(); return; }
    if (!want) return;
    M.status = ''; loop();
  }

  function stop() {
    want = false; M.active = false; M.ok = false; cancelAnimationFrame(raf); raf = 0;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (video) video.srcObject = null;
    if (box) box.hidden = true;
  }

  function loop() {
    cancelAnimationFrame(raf);
    const tick = now => {
      if (!want) return;
      raf = requestAnimationFrame(tick);
      if (fake) { fakeT += 1 / 60; setLm(fakeLm(fakeT), 4 / 3); count(now); return; }
      if (now - lastRun < 30 || !video || video.readyState < 2 || video.currentTime === lastVT) return;   // 最多每秒約 30 次
      lastRun = now; lastVT = video.currentTime;
      landP.then(land => {
        if (!want) return;
        const t0 = performance.now(), r = land.detectForVideo(video, t0);
        M.ms += (performance.now() - t0 - M.ms) * 0.1;
        const lm = r && r.landmarks && r.landmarks[0];
        setLm(lm ? lm.map(p => ({ x: 1 - p.x, y: p.y, v: p.visibility == null ? 1 : p.visibility })) : null, (video.videoWidth || 4) / (video.videoHeight || 3));
        count(now);
      }).catch(e => { console.warn('motion detect', e); });
    };
    raf = requestAnimationFrame(tick);
  }
  function count(now) { cnt++; if (now - cntT > 1000) { M.rate = cntT ? cnt * 1000 / (now - cntT) : 0; cnt = 0; cntT = now; } }
  function setLm(lm, aspect) {
    M.aspect = aspect;
    if (!lm) { M.ok = false; return; }
    M.lm = lm.map(p => ({ x: p.x * aspect, y: p.y, v: p.v }));
    M.ok = M.lm[11].v > 0.5 && M.lm[12].v > 0.5;   // 至少要看得到兩邊肩膀
    if (M.ok) M.seenT = performance.now();
  }

  // ---- 假的身體（自動測試用，不開相機）：站著、手臂慢慢揮，或用 fakeArms 指定兩隻手往外幾度（0 = 垂下、π/2 = 平舉、π = 舉高）----
  function fakeLm(t) {
    const A = 4 / 3, cx = 0.5 + 0.08 * Math.sin(t * 0.7), L = [];
    for (let i = 0; i < 33; i++) L.push({ x: cx, y: 0.5, v: 0.99 });
    const P = (i, x, y) => { L[i] = { x: cx + x, y, v: 0.99 }; };
    const arms = M.fakeArms || [1.2 + 1.2 * Math.sin(t * 1.3), 1.2 + 1.2 * Math.sin(t * 1.1 + 1)];
    P(0, 0, 0.2); P(7, -0.04, 0.2); P(8, 0.04, 0.2);
    P(11, -0.08, 0.32); P(12, 0.08, 0.32); P(23, -0.05, 0.58); P(24, 0.05, 0.58);
    P(25, -0.055, 0.73); P(26, 0.055, 0.73); P(27, -0.06, 0.88); P(28, 0.06, 0.88);
    P(29, -0.065, 0.9); P(30, 0.065, 0.9); P(31, -0.07, 0.91); P(32, 0.07, 0.91);
    for (const [s, sh, el, wr, ix, u] of [[-1, 11, 13, 15, 19, arms[0]], [1, 12, 14, 16, 20, arms[1]]]) {
      const o = L[sh], dx = s * Math.sin(u) * 0.11 / A, dy = Math.cos(u) * 0.11;
      L[el] = { x: o.x + dx, y: o.y + dy, v: 0.99 }; L[wr] = { x: o.x + dx * 2, y: o.y + dy * 2, v: 0.99 }; L[ix] = { x: o.x + dx * 2.3, y: o.y + dy * 2.3, v: 0.99 };
    }
    return L;
  }

  // ---- 手臂往外幾度（0 = 垂下、π/2 = 平舉、π = 舉高）：肩膀 → 手腕，給「擺姿勢」比對用 ----
  M.armOut = side => {
    const L = M.lm; if (!L) return null;
    const [sh, wr, s] = side === 'L' ? [11, 15, -1] : [12, 16, 1];
    if (L[wr].v < 0.3) return null;
    return Math.atan2(s * (L[wr].x - L[sh].x), L[wr].y - L[sh].y);
  };
  // 兩隻手都舉過頭（準備畫面舉手開始用）
  M.handsUp = () => { const L = M.lm; return !!(M.ok && L[15].v > 0.4 && L[16].v > 0.4 && L[15].y < L[0].y && L[16].y < L[0].y); };
  // 身體在鏡頭裡左右的位置：0（畫面最左）～1（最右）
  M.bodyX = () => { const L = M.lm; return L ? (L[23].x + L[24].x + L[11].x + L[12].x) / 4 / M.aspect : 0.5; };

  // ---- 把鏡頭裡的姿勢換成紙偶的姿勢（puppet.js 的角度：0 = 照片原本的樣子）----
  // 每段骨頭：要轉的角度 = 鏡頭裡的方向 − 照片裡的方向，再扣掉上一層已經轉過的
  const sm = {}; let base = null;
  const keys = ['rot', 'aL', 'aLf', 'aR', 'aRf', 'lL', 'lLf', 'lR', 'lRf', 'head', 'dy'];
  M.reset = () => { for (const k of keys) delete sm[k]; base = null; };
  M.poseFrom = (pup, abs) => {   // abs：各段骨頭在畫面上的方向（弧度，atan2 的角度）；沒給的維持照片的樣子
    const J = pup.J, arm = pup.arm || {}, o = {};
    const d = (k, a, b) => abs[k] == null ? null : wrap(abs[k] - ang(J[a], J[b]));
    const rot = d('torso', 'pelvis', 'neck') ?? 0; o.rot = clamp(rot, -0.7, 0.7);
    const up = (k, a, b, fb) => d(k, a, b) ?? fb;
    const uL = up('upL', 'shL', 'elL', o.rot + (arm.aL || 0)), fL = up('foL', 'elL', 'wrL', uL + (arm.aLf || 0));
    const uR = up('upR', 'shR', 'elR', o.rot - (arm.aR || 0)), fR = up('foR', 'elR', 'wrR', uR - (arm.aRf || 0));
    o.aL = wrap(uL - o.rot) - (arm.aL || 0); o.aLf = wrap(fL - uL) - (arm.aLf || 0);
    o.aR = wrap(o.rot - uR) - (arm.aR || 0); o.aRf = wrap(uR - fR) - (arm.aRf || 0);
    const tL = up('thL', 'hipL', 'knL', o.rot), sL = up('shinL', 'knL', 'anL', tL);
    const tR = up('thR', 'hipR', 'knR', o.rot), sR = up('shinR', 'knR', 'anR', tR);
    o.lL = clamp(wrap(tL - o.rot), -1.2, 1.4); o.lLf = clamp(wrap(sL - tL), -2, 1);
    o.lR = clamp(wrap(o.rot - tR), -1.2, 1.4); o.lRf = clamp(wrap(tR - sR), -2, 1);
    o.head = abs.head == null ? 0 : clamp(wrap(abs.head - o.rot), -0.6, 0.6);
    return o;
  };
  // 鏡頭裡現在的姿勢 → 紙偶姿勢（平滑過，不會抖）
  M.pose = (pup, dt = 1 / 60) => {
    const L = M.lm;
    if (!pup || pup.kind === 'pet' || !L || !M.ok) return Object.assign({}, sm.rot == null ? {} : sm);
    const ok = (...ix) => ix.every(i => L[i].v > 0.5);
    const shM = mid(L[11], L[12]), hipM = mid(L[23], L[24]), abs = {};
    if (ok(23, 24)) abs.torso = ang(hipM, shM);
    if (ok(11, 13)) abs.upL = ang(L[11], L[13]); if (ok(13, 15)) abs.foL = ang(L[13], L[15]);
    if (ok(12, 14)) abs.upR = ang(L[12], L[14]); if (ok(14, 16)) abs.foR = ang(L[14], L[16]);
    if (ok(23, 25)) abs.thL = ang(L[23], L[25]); if (ok(25, 27)) abs.shinL = ang(L[25], L[27]);
    if (ok(24, 26)) abs.thR = ang(L[24], L[26]); if (ok(26, 28)) abs.shinR = ang(L[26], L[28]);
    if (ok(7, 8)) abs.head = ang(L[7], L[8]);
    const o = M.poseFrom(pup, abs);
    // 跳起來／蹲下：屁股的高度和平常比（用身體長度當尺）
    const torso = Math.hypot(shM.x - hipM.x, shM.y - hipM.y) || 0.2;
    if (ok(23, 24)) { if (base == null) base = hipM.y; base += (hipM.y - base) * Math.min(1, dt * (hipM.y > base ? 0.8 : 0.25)); o.dy = clamp((hipM.y - base) / torso * 0.3, -0.45, 0.2); }
    else o.dy = 0;
    const k = Math.min(1, dt * 16);
    for (const n of keys) sm[n] = sm[n] == null ? o[n] : sm[n] + wrap(o[n] - sm[n]) * k;
    return Object.assign({}, sm);
  };
  M.jumping = () => (sm.dy || 0) < -0.06;

  // ---- 紙偶畫在 (x, y)、高度 height、擺 pose 時，兩隻手在畫面上的位置（和 Puppet.draw 同一套轉法）----
  M.hands = (pup, x, y, height, pose) => {
    const J = pup.J, arm = pup.arm || {}, g = n => (pose[n] || 0) + (arm[n] || 0), k = height / pup.H;
    const sx = pose.sx == null ? 1 : pose.sx, sy = pose.sy == null ? 1 : pose.sy;
    const rotAt = (p, c, a) => { const dx = p.x - c.x, dy = p.y - c.y, C = Math.cos(a), S = Math.sin(a); return { x: c.x + dx * C - dy * S, y: c.y + dx * S + dy * C }; };
    const out = (hn, el, sh, fa, ua) => {
      let p = rotAt(J[hn] || J[el], J[el], fa); p = rotAt(p, J[sh], ua); p = rotAt(p, J.pelvis, g('lean')); p = rotAt(p, J.pelvis, g('rot'));
      return { x: x + (p.x - pup.foot.x) * k * sx, y: y + g('dy') * height + (p.y - pup.foot.y) * k * sy };
    };
    return { L: out('hnL', 'elL', 'shL', g('aLf'), g('aL')), R: out('hnR', 'elR', 'shR', -g('aRf'), -g('aR')) };
  };

  // 體感遊戲用的紙偶：拍的是貓狗時改用人（四腳動物不能跟著人的手腳動）
  M.puppet = () => (App.pup && App.pup.kind !== 'pet') ? App.pup : (M._def || (M._def = (() => { const s = Puppet.makeDefault(); return Puppet.build(s.canvas, s.J); })()));

  // 畫面中間的提示（相機沒開、看不到人）；回傳 true = 現在沒辦法玩
  M.drawHint = c => {
    let s = M.err || M.status;
    if (!s && M.active && !M.ok) s = '請站遠一點，讓鏡頭拍到你的上半身';
    if (!s) return false;
    Kid.text(c, s, V.W / 2, V.H * 0.3, Kid.portrait() ? 22 : 28, '#e0573c');
    return true;
  };
  M.drawRate = c => {   // 右下角小字：每秒分析幾次（測試用）
    if (!M.active) return;
    c.save(); c.font = '700 14px "Noto Sans TC", system-ui, sans-serif'; c.textAlign = 'right'; c.fillStyle = 'rgba(60,40,20,0.8)';
    c.fillText(`📷 ${M.rate.toFixed(0)}/s · ${M.ms.toFixed(0)}ms`, V.W - 10, V.H - 10); c.restore();
  };

  // 畫面切換時呼叫（main.js 的 App.go）：體感遊戲的準備／遊玩／暫停畫面才開相機
  M.sync = (state, g) => { if (on && g && g.motion && CAM_STATES.includes(state) && !document.hidden) start(); else stop(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else M.sync(App.state, App.game); });

  // 準備畫面：兩隻手舉過頭 0.6 秒 = 開始（玩家站在遠處點不到螢幕）
  let upT = 0;
  M.tick = dt => {
    if (!M.active || App.state !== 'ready' || !App.game || !App.game.motion) { upT = 0; return; }
    upT = M.handsUp() ? upT + dt : 0;
    if (upT > 0.6) { upT = 0; App.tap(V.W / 2, V.H / 2); }
  };
  M.start = start; M.stop = stop;
  return M;
})();

// 選遊戲畫面的「📷 鏡頭」分頁：只有打開鏡頭體感時才出現
{ const tb = document.querySelector('#gameTabs [data-t="cam"]'); if (tb) tb.style.display = Motion.on ? '' : 'none'; }
