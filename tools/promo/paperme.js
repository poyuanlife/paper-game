// 紙片人遊樂園宣傳影片劇本（給 tools/promo/record.js 用）
// 用法：W=540 H=960 node tools/promo/record.js "http://localhost:8090/?lang=zh" tools/promo/paperme.js out.mp4
//   語言：網址加 ?lang=zh|en|ms|vi（字幕和 App 介面一起換）；橫式用 W=960 H=540
// 素材：_test/promo/素材/（木頭人偶、狗，Pixabay）、_test/1410075_0.jpg（小朋友的畫）
// 真的走一遍 App 的做紙片人流程；去背結果在「準備」先算好（錄影時只等 0.6 秒，不然畫面會停很久）
(async () => { try {
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const lang = new URLSearchParams(location.search).get('lang') || 'zh';
  const T = {
    open: { zh: '拍張照片，變成紙片人！', en: 'Snap a photo, become a paper doll!', ms: 'Ambil gambar, jadi boneka kertas!', vi: 'Chụp một tấm ảnh, thành búp bê giấy!' },
    h1: { zh: '📷 拍一張全身照', en: '📷 Take a full-body photo', ms: '📷 Ambil gambar seluruh badan', vi: '📷 Chụp ảnh toàn thân' },
    h2: { zh: '自動變成會動的紙片人！', en: 'It becomes a moving paper doll!', ms: 'Terus jadi boneka kertas yang bergerak!', vi: 'Tự động thành búp bê giấy biết cử động!' },
    pet: { zh: '🐶 貓狗也可以！', en: '🐶 Cats and dogs too!', ms: '🐶 Kucing dan anjing pun boleh!', vi: '🐶 Chó mèo cũng được!' },
    draw: { zh: '🖍️ 小朋友的畫，圈起來就會動！', en: "🖍️ Circle a kid's drawing, it comes alive!", ms: '🖍️ Bulatkan lukisan anak, ia jadi hidup!', vi: '🖍️ Khoanh tranh của bé, tranh sẽ cử động!' },
    games: { zh: '215 款小遊戲！', en: '215 mini games!', ms: '215 permainan mini!', vi: '215 trò chơi nhỏ!' },
    star: { zh: '誰都可以當主角', en: 'Anyone can be the star', ms: 'Sesiapa pun boleh jadi bintang', vi: 'Ai cũng có thể làm nhân vật chính' },
    name: { zh: '紙片人遊樂園', en: 'PaperMe Party', ms: 'PaperMe Party', vi: 'PaperMe Party' },
    e1: { zh: '🔒 照片只存在手機裡', en: '🔒 Photos stay on your phone', ms: '🔒 Foto kekal dalam telefon', vi: '🔒 Ảnh chỉ lưu trên điện thoại' },
    e2: { zh: '🚫 沒有廣告', en: '🚫 No ads', ms: '🚫 Tiada iklan', vi: '🚫 Không quảng cáo' },
    e3: { zh: '🎮 免費玩 12 款', en: '🎮 12 games free to play', ms: '🎮 12 permainan percuma', vi: '🎮 Chơi miễn phí 12 trò' },
  };
  const t = k => T[k][lang] || T[k].zh;
  window.__w = w8; window.__t = t;

  // ---- 字幕、手指、照片卡片（疊在 App 上面的 DOM）----
  const css = document.createElement('style');
  css.textContent = `
    @font-face { font-family: PromoNoto; src: url(/tools/font-src/NotoSansTC.ttf); font-weight: 100 900; }
    #bInstall { display: none !important; }
    #pmLayer { position: fixed; inset: 0; z-index: 99999; pointer-events: none; font-family: PromoNoto, "Noto Sans TC", sans-serif; }
    .pmCap { position: absolute; left: 50%; bottom: 7%; transform: translate(-50%, 20px); opacity: 0; transition: opacity .35s, transform .35s;
      max-width: 90%; width: max-content; text-align: center; background: rgba(52, 33, 14, .86); color: #fff; font-weight: 900; font-size: 30px; line-height: 1.3;
      padding: 12px 26px; border-radius: 22px; box-shadow: 0 6px 18px rgba(0,0,0,.25); }
    .pmCap.on { opacity: 1; transform: translate(-50%, 0); }
    .pmTag { position: absolute; left: 50%; top: 9%; transform: translateX(-50%); opacity: 0; transition: opacity .3s; background: #fff8e8; color: #4a3520;
      font-weight: 900; font-size: 24px; padding: 6px 18px; border-radius: 16px; border: 3px solid #f0b429; white-space: nowrap; }
    .pmTag.on { opacity: 1; }
    .pmTap { position: absolute; width: 64px; height: 64px; margin: -32px 0 0 -32px; border-radius: 50%; background: rgba(255,255,255,.55); border: 4px solid rgba(255,138,61,.95);
      animation: pmTap .55s ease-out forwards; }
    @keyframes pmTap { from { transform: scale(.4); opacity: 1; } to { transform: scale(1.3); opacity: 0; } }
    .pmFinger { position: absolute; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; background: rgba(255,138,61,.55); border: 4px solid #fff; display: none; }
    .pmPhoto { position: absolute; left: 50%; top: 45%; max-width: 62%; max-height: 62%; border: 10px solid #fff; border-radius: 6px; box-shadow: 0 10px 30px rgba(0,0,0,.35);
      transform: translate(-50%, -50%) rotate(-4deg) scale(.6); opacity: 0; transition: transform .45s cubic-bezier(.3,1.4,.5,1), opacity .3s; }
    .pmPhoto.on { transform: translate(-50%, -50%) rotate(-3deg) scale(1); opacity: 1; }
    .pmEnd { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; background: rgba(255, 248, 232, .93);
      opacity: 0; transition: opacity .6s; color: #4a3520; }
    .pmEnd.on { opacity: 1; }
    .pmEnd h1 { margin: 0 0 10px; font-size: 54px; font-weight: 900; color: #e8573c; }
    .pmEnd p { margin: 0; font-size: 30px; font-weight: 900; background: #fff; padding: 8px 24px; border-radius: 18px; border: 3px solid #f0b429; }
    .pmEnd small { margin-top: 16px; font-size: 22px; font-weight: 700; color: #7a5a3a; }
  `;
  document.head.appendChild(css);
  const L = document.createElement('div'); L.id = 'pmLayer'; document.body.appendChild(L);
  const mk = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; L.appendChild(d); return d; };
  const capEl = mk('pmCap'), tagEl = mk('pmTag'), finger = mk('pmFinger');
  window.__cap = async s => {
    if (capEl.classList.contains('on')) { capEl.classList.remove('on'); await w8(300); }
    if (s) { capEl.textContent = s; capEl.classList.add('on'); }
  };
  window.__tag = s => { if (s) { tagEl.textContent = s; tagEl.classList.add('on'); } else tagEl.classList.remove('on'); };
  window.__ripple = (x, y) => { const d = mk('pmTap'); d.style.left = x + 'px'; d.style.top = y + 'px'; setTimeout(() => d.remove(), 700); };
  window.__tapEl = async el => {
    el = typeof el === 'string' ? document.querySelector(el) : el;
    const r = el.getBoundingClientRect(); __ripple(r.left + r.width / 2, r.top + r.height / 2); await w8(220); el.click();
  };
  window.__tapGame = (x, y) => { __ripple(x * V.k, y * V.k); App.tap(x, y); };
  window.__photo = async (src, ms) => {
    const im = document.createElement('img'); im.className = 'pmPhoto'; im.src = encodeURI(src); L.appendChild(im);
    await im.decode(); requestAnimationFrame(() => im.classList.add('on')); await w8(ms);
    im.classList.remove('on'); await w8(300); im.remove();
  };
  window.__finger = finger;
  window.__end = () => mk('pmEnd', `<h1>${t('name')}</h1><p>${t('e1')}</p><p>${t('e2')}</p><p>${t('e3')}</p><small>Google Play</small>`);
  await document.fonts.load('900 30px PromoNoto', '紙片人ABC');

  // ---- 先把角色做好 ----
  Store.set('sound', true); Maker.setMode('human'); App.useChar('default');
  const blob = async u => (await fetch(encodeURI(u))).blob(), str = +$('mkStr').value;
  // 狗和畫：用使用者在 App 裡拉好骨架的版本（_test/promo/export.html 匯出）；沒有就現場去背
  const mine = await fetch('/_test/promo/promo-chars.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
  const fromSaved = async o => { const im = new Image(); im.src = o.png; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); return { canvas: c, J: o.J, warn: [], strength: str }; };
  // 木頭人：用存好的去背結果（_test/promo/wood-cache.js 產生，已清掉淺藍色牆面）；沒有就現場去背
  const wood = mine.wood ? await fromSaved(mine.wood) : await Cutout.cut(await blob('/_test/promo/素材/mannequin3.jpg'), null, 65, 'human');
  const dog = mine.pet ? await fromSaved(mine.pet) : await Cutout.cut(await blob('/_test/promo/素材/dog.jpg'), null, str, 'pet');
  const kidMine = mine.me ? await fromSaved(mine.me) : null;
  const kidImg = await Cutout.loadImage(await blob('/_test/1410075_0.jpg'));
  window.__P = { wood, dog, kidImg, kidMine, cut: Cutout.cut, cutDrawing: Cutout.cutDrawing };
  Object.assign(CHAR_NAMES, { wood: '🪵', dog: '🐶', kid: '🖍️' });
  App.go('home'); await w8(800);
  return 'ok ' + lang;
} catch (e) { return '錯誤：' + e.stack; } })()
//===
(async () => { try {
  const w8 = __w, t = __t, P = __P;
  const fake = r => { Cutout.cut = async () => { await w8(600); return r; }; };

  // 1. 開場：預設紙片人
  await w8(300); __cap(t('open')); await w8(2600);

  // 2. 拍人（木頭人偶）
  await __cap(t('h1'));
  await __tapEl('#bMake'); await w8(500);
  await __tapEl('#mkMode button[data-m="human"]'); await w8(250);
  await __tapEl('#mkAlbum');
  await __photo('/_test/promo/素材/mannequin3.jpg', 1300);
  fake(P.wood); Maker.process(new Blob()); await w8(700);
  __cap(t('h2')); await w8(1900);
  await __tapEl('#mkUse'); await w8(1700);
  App.chars.wood = App.chars.me;

  // 3. 拍貓狗
  $('mkRetry').click();
  await __cap(t('pet'));
  await __tapEl('#bMake'); await w8(450);
  await __tapEl('#mkMode button[data-m="pet"]'); await w8(250);
  await __tapEl('#mkAlbum');
  await __photo('/_test/promo/素材/dog.jpg', 1100);
  fake(P.dog); Maker.process(new Blob()); await w8(700);
  await w8(1500);
  await __tapEl('#mkUse'); await w8(1500);
  App.chars.dog = App.chars.pet;

  // 4. 拍畫畫：用手指圈起來
  Cutout.cut = P.cut; $('mkRetry').click();
  await __cap(t('draw'));
  await __tapEl('#bMake'); await w8(450);
  await __tapEl('#mkMode button[data-m="draw"]'); await w8(250);
  await __tapEl('#mkAlbum');
  await __photo('/_test/1410075_0.jpg', 1000);
  await Maker.process(await (await fetch('/_test/1410075_0.jpg')).blob()); await w8(400);
  { // 照著圈選的點畫一圈（平滑曲線）
    const c = $('mkLas'), r = c.getBoundingClientRect(), im = P.kidImg, k = im.width / 960;
    const s = Math.min(c.clientWidth / im.width, c.clientHeight / im.height), ox = (c.clientWidth - im.width * s) / 2, oy = (c.clientHeight - im.height * s) / 2;
    const poly = [[380,400],[760,420],[680,780],[680,1000],[560,1020],[530,1300],[320,1340],[300,760]].map(([a, b]) => [r.left + ox + a * k * s, r.top + oy + b * k * s]);
    const pts = [], n = poly.length;
    for (let i = 0; i <= n; i++) {   // Catmull-Rom 曲線，最後回到起點
      const p0 = poly[(i - 1 + n) % n], p1 = poly[i % n], p2 = poly[(i + 1) % n], p3 = poly[(i + 2) % n];
      if (i === n) { pts.push(p1); break; }
      for (let j = 0; j < 8; j++) { const u = j / 8, u2 = u * u, u3 = u2 * u;
        pts.push([0, 1].map(d => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3))); }
    }
    const ev = (type, [x, y]) => c.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true }));
    const f = __finger; f.style.display = 'block';
    for (let i = 0; i < pts.length; i++) {
      f.style.left = pts[i][0] + 'px'; f.style.top = pts[i][1] + 'px';
      ev(i ? 'pointermove' : 'pointerdown', pts[i]); await w8(1500 / pts.length);
    }
    ev('pointerup', pts[pts.length - 1]); f.style.display = 'none';
  }
  await w8(500);
  if (P.kidMine) Cutout.cutDrawing = () => P.kidMine;
  await __tapEl('#mkLasOk'); await w8(2000);
  Cutout.cutDrawing = P.cutDrawing;
  await __tapEl('#mkUse'); await w8(1400);
  App.chars.kid = App.chars.me;

  // 5. 遊戲：每款幾秒，紙片人輪流換；自動玩（pilot 每一格呼叫一次）
  const useC = who => App.useChar(who);
  async function play(id, who, ms, pilot, setup) {
    useC(who);
    const g = GAMES.find(x => x.id === id); if (g.levels) Diff.set(g, 1);
    App.startGame(g); App.go('play'); App.cd = 0;
    if (setup) setup(g);
    __tag(g.icon + ' ' + tr(g.name));
    const ou = g.update; let gt = 0;
    g.update = function (dt) { gt += dt; try { pilot && pilot(this, dt, gt); } catch (e) { console.error(e); } return ou.call(this, dt); };
    await w8(ms);
    g.update = ou; __tag('');
  }
  let last = 0;
  const every = (gt, s) => { if (gt - last < s) return false; last = gt; return true; };

  await __cap(t('games'));
  // 飛飛紙人（木頭人偶）
  last = 0;
  await play('fly', 'wood', 3600, (g, dt, gt) => {
    if (g.wait) return __tapGame(V.W / 2, V.H / 2);
    const nx = g.pipes.find(p => p.x + p.w / 2 > g.px - 20), target = nx ? nx.gy + 30 : V.H * 0.45;
    if (g.y - g.PH * 0.5 > target && g.vy > -120 && every(gt, 0.2)) __tapGame(V.W * 0.55, V.H * 0.6);
  });
  // 紙片人跑酷（狗）
  let hold = 0;
  await play('runner', 'dog', 3600, (g, dt) => {
    if (hold > 0) { hold -= dt; Input.down = hold > 0; }
    const o = g.obs.find(o => o.k !== 'bird' && o.x + o.w / 2 > g.px - 26); if (!o || g.p.jumps) return;
    const tt = (o.x - o.w / 2 - (g.px + 26)) / (g.speed / g.z);
    if (tt < 0.17) { Input.down = true; hold = 0.3; __tapGame(V.W * 0.6, V.H * 0.6); }
  });
  Input.down = false;
  // 拳擊不倒翁（預設紙片人）
  last = 0; let hb = 0;
  await play('boxing', 'default', 3400, (g, dt, gt) => {
    if (g.st !== 'fight' || !every(gt, 0.33)) return;
    const z = g.zones(); hb++;
    if (g.guard > 0 || hb % 3) __tapGame(g.px + z.bx + (hb % 2 ? -12 : 12), z.by); else __tapGame(g.px + z.hx, z.hy);
  });
  await __cap(t('star'));
  // 紙片人跳舞（小朋友的畫）：跳過前奏
  await play('dance', 'kid', 4200, g => {
    if (g.mode !== 'play') return;
    const Ly = g.layout();
    for (const n of g.notes) if (!n.done && !n.auto && n.t <= g.cur + 0.01 && n.t > g.cur - 0.12) { n.auto = 1; __tapGame(g.laneX(Ly, n.lane), Ly.hit); }
  }, g => { g.sel = 0; g.diff = 1; g.choose(); g.t0 = g.clock() - (8 * g.song.B - 1.2); });
  // 吹泡泡（預設紙片人）
  last = 0;
  await play('bubble', 'default', 3200, (g, dt, gt) => {
    if (gt < 0.8 || !every(gt, 0.5)) return;
    const b = g.bubs.filter(b => !b.dead && b.y < V.H * 0.6 && b.y > V.H * 0.15).sort((a, c) => c.y - a.y)[0];
    if (b) __tapGame(b.x, b.y);
  });
  // 紙片人換裝秀（木頭人偶）
  const seq = [['tab', 0], ['item', 2], ['tab', 1], ['item', 1], ['tab', 2], ['item', 3], ['tab', 4]]; let si = 0;
  last = 0;
  await play('dressup', 'wood', 3600, (g, dt, gt) => {
    if (si >= seq.length || !every(gt, 0.45)) return;
    const [k, i] = seq[si++], b = k === 'tab' ? g.tabs(i) : g.item(i); __tapGame(b.x, b.y);
  });

  // 6. 結尾
  await __cap('');
  App.go('home'); useC('default'); await w8(500);
  const end = __end(); await w8(50); end.classList.add('on'); await w8(4200);
  return 'ok';
} catch (e) { return '錯誤：' + e.stack; } })()
