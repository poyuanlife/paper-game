'use strict';
// =====================================================
//  四腳的紙片寵物（貓、狗）：照片切成 頭、身體、尾巴、四隻腳。
//  關節（J，kind = 'pet'，12 個點，2026-12-19 起）：head 頭的中心、neck 脖子、tailB 尾巴根、tailT 尾巴尖、
//    chL / chR 胸前支點（左、右前腳的轉軸）、fFL / fFR 前腳掌、pvL / pvR 骨盆支點（左、右後腳的轉軸）、fBL / fBR 後腳掌
//    「左」= 畫面的左邊；側面照時左＝靠鏡頭那一側（畫在另一側的腳前面）
//  拍不到另一隻腳（兩隻腳重疊）時，兩隻腳的點疊在一起 → 同一隻腳的圖複製給兩隻，走路時像剪刀一樣分開
//  舊的存檔（6 個點：footF 前腳、footB 後腳）會自動轉成 12 個點（upgrade）
//  建好的紙片寵物一律「頭朝右」（照片頭朝左會自動左右翻）。
//  遊戲傳進來的是人的姿勢（舉手、跑步…），在 draw() 裡翻譯成四腳的動作，所以每個遊戲都能直接用。
// =====================================================
const PetPuppet = (() => {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NAMES = ['head', 'neck', 'tailB', 'tailT', 'chL', 'chR', 'fFL', 'fFR', 'pvL', 'pvR', 'fBL', 'fBR'];
  const LEGS = [['legFL', 'chL', 'fFL'], ['legFR', 'chR', 'fFR'], ['legBL', 'pvL', 'fBL'], ['legBR', 'pvR', 'fBR']];   // [部位, 轉軸, 腳掌]
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  // 身體中線（脖子→尾巴根）和厚度；腳掌往上對到中線、再往下移到身體中間，就是那隻腳的轉軸（轉軸太高的話，腿一擺就把一大塊身體甩出去）
  function frame(J, W, H, d) {
    const L = Math.max(1, dist(J.neck, J.tailB)), u = { x: (J.neck.x - J.tailB.x) / L, y: (J.neck.y - J.tailB.y) / L };
    let v = { x: -u.y, y: u.x }; if (v.y < 0) v = { x: -v.x, y: -v.y };   // v 一律朝肚子（往下）；頭朝左的照片沒翻過來時方向會相反
    const along = (p, o) => (p.x - o.x) * u.x + (p.y - o.y) * u.y, across = (p, o) => (p.x - o.x) * v.x + (p.y - o.y) * v.y;
    const onAxis = f => ({ x: J.tailB.x + u.x * L * f, y: J.tailB.y + u.y * L * f });
    const A = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] >= 128; };
    const belly = f => { const o = onAxis(f); let t = 0; while (t < H && A(o.x + v.x * t, o.y + v.y * t)) t++; return t; };
    const bt = clamp((belly(0.35) + belly(0.5) + belly(0.65)) / 3, L * 0.15, L * 0.7);
    const down = (p, k) => ({ x: p.x + v.x * bt * k, y: p.y + v.y * bt * k });
    const root = (foot, front) => front ? down(onAxis(clamp(along(foot, J.tailB) / L, 0.5, 0.95)), 0.55) : down(onAxis(clamp(along(foot, J.tailB) / L, 0.05, 0.5)), 0.5);
    return { L, u, v, along, across, bt, root };
  }
  // 舊的 6 個點 → 12 個點（左右兩隻腳先疊在一起）；src 是去背圖（canvas 或 ImageData）
  function upgrade(J, src) {
    if (!J || J.fFL || !J.footF) return J;
    const img = src.data ? src : src.getContext('2d').getImageData(0, 0, src.width, src.height);
    const f = frame(J, img.width, img.height, img.data), sh = f.root(J.footF, true), hip = f.root(J.footB, false);
    const c = p => ({ x: p.x, y: p.y });
    const out = { kind: 'pet', head: c(J.head), neck: c(J.neck), tailB: c(J.tailB), tailT: c(J.tailT),
      chL: c(sh), chR: c(sh), fFL: c(J.footF), fFR: c(J.footF), pvL: c(hip), pvR: c(hip), fBL: c(J.footB), fBR: c(J.footB) };
    return out;
  }

  // ---- 從輪廓猜關節（側面照）----
  function guessJoints(img) {
    const { width: W, height: H } = img, box = Cutout.bbox(img, 128);
    if (!box) throw new Error('找不到寵物');
    let d = img.data;
    const A = (x, y) => d[(y * W + x) * 4 + 3] >= 128;
    const x0 = box.x, x1 = box.x + box.w - 1, y0 = box.y, y1 = box.y + box.h - 1, w = box.w, h = box.h;
    // 每一欄：最上面的點、從上面數下來第一段的長度
    const top = [], run = [];
    const scan = () => { for (let x = x0; x <= x1; x++) { let t = -1, r = 0; for (let y = y0; y <= y1; y++) if (A(x, y)) { if (t < 0) t = y; r++; } else if (t >= 0) break; top[x] = t; run[x] = r; } };
    scan();
    // 頭在哪一邊：頭通常比背高；尾巴就算翹起來也很細。比較兩邊「高過背部」的面積
    const tops = []; for (let x = x0 + Math.round(w * 0.35); x <= x1 - Math.round(w * 0.35); x++) if (top[x] >= 0) tops.push(top[x]);
    const back = tops.length ? tops.sort((p, q) => p - q)[tops.length >> 1] : y0 + h * 0.3;
    const above = (a, b) => { let s = 0; for (let x = a; x <= b; x++) if (top[x] >= 0) for (let y = top[x]; y < back - h * 0.02; y++) if (A(x, y)) s++; return s; };
    const headLeft = above(x0, x0 + Math.round(w * 0.4)) > above(x1 - Math.round(w * 0.4), x1);
    if (headLeft) {   // 先左右翻，用「頭朝右」來找，最後再翻回去
      const f = new Uint8ClampedArray(d.length);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * W + x) * 4, b = (y * W + (W - 1 - x)) * 4; f[a + 3] = d[b + 3]; }
      d = f;
      const nx0 = W - 1 - x1; box.x = nx0;
    }
    const X0 = box.x, X1 = box.x + w - 1;
    for (let x = X0; x <= X1; x++) { let t = -1, r = 0; for (let y = y0; y <= y1; y++) if (A(x, y)) { if (t < 0) t = y; r++; } else if (t >= 0) break; top[x] = t; run[x] = r; }
    const botOf = x => { for (let y = y1; y >= y0; y--) if (A(x, y)) return y; return y1; };
    // 腳：靠近地面的一排，找出一段一段的腳
    let legs = null;
    for (const f of [0.06, 0.1, 0.14, 0.03]) {
      const y = Math.round(y1 - h * f), rs = []; let s = -1;
      for (let x = X0; x <= X1 + 1; x++) { const a = x <= X1 && A(x, y); if (a && s < 0) s = x; if (!a && s >= 0) { if (x - s >= w * 0.012) rs.push([s, x - 1]); s = -1; } }
      if (rs.length >= 2) { legs = [(rs[0][0] + rs[0][1]) / 2, (rs[rs.length - 1][0] + rs[rs.length - 1][1]) / 2]; break; }
      if (rs.length === 1 && !legs) { const [a, b] = rs[0]; legs = b - a > w * 0.3 ? [a + (b - a) * 0.15, b - (b - a) * 0.15] : [(a + b) / 2 - w * 0.2, (a + b) / 2 + w * 0.2]; }
    }
    if (!legs) legs = [X0 + w * 0.25, X0 + w * 0.7];
    const footB = { x: legs[0], y: botOf(Math.round(legs[0])) }, footF = { x: legs[1], y: botOf(Math.round(legs[1])) };
    // 身體：兩隻腳中間那幾欄的第一段 → 中心高度、厚度
    const mids = [], ths = [];
    for (let x = Math.round(footB.x + (footF.x - footB.x) * 0.2); x <= footF.x - (footF.x - footB.x) * 0.2; x++) if (top[x] >= 0) { mids.push(top[x] + run[x] / 2); ths.push(run[x]); }
    const med = a => a.length ? a.slice().sort((p, q) => p - q)[a.length >> 1] : 0;
    const by = mids.length ? med(mids) : y0 + h * 0.4, bt = Math.max(h * 0.12, Math.min(h * 0.6, ths.length ? med(ths) : h * 0.35));
    // 頭：最前面那一塊（寬度大約全身的 16%）
    const hw = clamp(w * 0.16, bt * 0.4, bt * 1.2), hx = Math.round(X1 - hw * 0.5), ht = top[hx] >= 0 ? top[hx] : y0;
    const head = { x: hx, y: ht + Math.min(run[hx] || hw, hw * 1.1) / 2 };
    const neck = { x: head.x - hw * 0.85, y: head.y + (by - head.y) * 0.6 };
    // 尾巴根：屁股的最上面（從後面往前，身體開始變厚、或背部那一排第一個點）
    let rear = X0; for (let x = X0; x <= X1; x++) if (run[x] >= bt * 0.6) { rear = x; break; }
    const backY = Math.round(by - bt * 0.3); let rowRear = X0; for (let x = X0; x <= X1; x++) if (A(x, backY)) { rowRear = x; break; }
    const tailB = { x: Math.min(footB.x, Math.max(rear, rowRear) + bt * 0.12), y: backY };
    let tailT = { x: X0, y: by }, best = -1;
    for (let y = y0; y <= y1; y += 2) for (let x = X0; x < tailB.x; x += 2) {
      if (!A(x, y) || (Math.abs(x - footB.x) < bt * 0.45 && y > by)) continue;
      const dd = Math.hypot(x - tailB.x, y - tailB.y); if (dd > best) { best = dd; tailT = { x, y }; }
    }
    if (best < bt * 0.25) tailT = { x: tailB.x - bt * 0.3, y: tailB.y };
    const J = { kind: 'pet', head, neck, tailB, tailT, footF, footB };
    if (headLeft) for (const n of ['head', 'neck', 'tailB', 'tailT', 'footF', 'footB']) J[n] = { x: W - 1 - J[n].x, y: J[n].y };
    return upgrade(J, img);
  }

  // ---- 切成部位 ----
  function build(src, J0, cutParts) {
    J0 = upgrade(J0, src);
    // 頭朝左 → 左右翻（紙片寵物一律頭朝右，遊戲裡都往右跑）
    let c = src, J1 = J0;
    if (J0.head.x < J0.tailB.x) {
      c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const x = c.getContext('2d'); x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
      J1 = { kind: 'pet' }; for (const n of NAMES) J1[n] = { x: src.width - J0[n].x, y: J0[n].y };
    }
    let twin = {};
    const spec = (J, W, H, d) => {
      const { L, along, across, bt } = frame(J, W, H, d);
      J.sh = mid(J.chL, J.chR); J.hip = mid(J.pvL, J.pvR);   // 抬起上半身、全身旋轉用
      J.bt = { x: bt, y: 0 };
      const sw = Math.max(L * 0.45, H * 0.12);
      // 兩隻腳的點疊在一起（照片裡只看得到一隻）→ 只切一隻，切好再複製給另一隻
      const same = (a, b) => dist(J[a], J[b]) < sw * 0.12;
      twin = { legFR: same('chL', 'chR') && same('fFL', 'fFR') ? 'legFL' : null, legBR: same('pvL', 'pvR') && same('fBL', 'fBR') ? 'legBL' : null };
      const hd = { x: J.head.x + (J.head.x - J.neck.x) * 0.6, y: J.head.y + (J.head.y - J.neck.y) * 0.6 };
      // 頭：脖子→頭這條骨頭周圍、脖子以上的像素一定算頭（2026-12-19）
      // 原本只用「身體方向」切（脖子往尾巴那邊的都不算頭），正面拍的狗頭會從臉中間被切成兩半，一轉頭就裂開
      const D = Math.max(1, dist(J.neck, J.head)), hu = { x: (J.head.x - J.neck.x) / D, y: (J.head.y - J.neck.y) / D };
      const headAlong = (px, py) => (px - J.neck.x) * hu.x + (py - J.neck.y) * hu.y;
      // 頭的寬度：從頭的上半段往左右量到沒有像素為止（大耳朵的狗頭很寬），範圍在 0.65～0.95 倍頭長之間
      const A = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] >= 128; };
      let ext = 0;
      for (const t of [0.6, 0.8, 1]) for (const sgn of [-1, 1]) {
        const ox = J.neck.x + hu.x * D * t, oy = J.neck.y + hu.y * D * t; let e = 0, miss = 0;
        for (let k = 0; k < D * 1.2 && miss < 6; k++) { if (A(ox - hu.y * k * sgn, oy + hu.x * k * sgn)) { e = k; miss = 0; } else miss++; }
        ext = Math.max(ext, e);
      }
      const HR = clamp(ext * 1.05, D * 0.65, D * 0.95);
      const nearHead = (px, py) => { const t = clamp(headAlong(px, py) / D, 0, 1); return Math.hypot(px - J.neck.x - hu.x * D * t, py - J.neck.y - hu.y * D * t) < HR; };
      // 頭很寬時，轉頭會讓下緣兩側翹起來：沿著頭和身體的接縫（照頭的寬度擺），身體多墊幾塊頭的底，才不會露出白縫
      const seam = [-0.9, -0.6, -0.3, 0.3, 0.6, 0.9].map(s => ['body', 'head', { x: J.neck.x - hu.y * HR * s, y: J.neck.y + hu.x * HR * s }, D * 0.24 / sw]);

      const bones = {
        tail: { segs: [[J.tailB, J.tailT]] },
        body: { segs: [[J.neck, J.tailB]], bias: sw * 0.35 },
        head: { segs: [[J.neck, J.head], [J.head, hd]], bias: sw * 0.2 },
      };
      // 腳的接縫：身體只多留肚子以內的部分（肚子以下也留的話，腳一擺開，原本腳的位置會留下一段淡淡的殘影）
      const inBody = (px, py) => across({ x: px, y: py }, J.neck) < bt * 0.95;
      const caps = [['body', 'head', J.neck, 0.35], ...seam, ['body', 'tail', J.tailB, 0.22]];
      for (const [n, r, f] of LEGS) if (!twin[n]) { bones[n] = { segs: [[J[r], J[f]]] }; caps.unshift(['body', n, J[r], bt * 0.72 / sw, inBody]); }
      return {
        sw, bones, caps,
        force: (px, py) => headAlong(px, py) > -sw * 0.05 && nearHead(px, py) ? 'head' : null,
        allow: (n, px, py) => {
          const p = { x: px, y: py };
          if (n === 'head') return along(p, J.neck) > -sw * 0.12;
          if (n === 'tail') return along(p, J.tailB) < sw * 0.12;
          if (n.startsWith('leg')) return across(p, J.neck) > bt * 0.4;
          if (n === 'body') return along(p, J.neck) < sw * 0.3;
          return true;
        },
      };
    };
    const r = cutParts(c, J1, spec, 700);
    const J = r.J;
    for (const n in twin) if (twin[n]) r.parts[n] = r.parts[twin[n]];   // 疊在一起的腳：同一張圖畫兩次
    let top = r.H; for (const n in r.parts) { const q = r.parts[n]; if (q) top = Math.min(top, q.y + r.bw); }
    // 正面拍的（頭在脖子正上方）：腳往旁邊甩、尾巴搖起來都不自然，擺動減半
    const front = Math.abs(J.head.x - J.neck.x) < (J.neck.y - J.head.y) * 0.35;
    const feet = [J.fFL, J.fFR, J.fBL, J.fBR];
    return Object.assign(r, { kind: 'pet', front, twin, foot: { x: feet.reduce((s, p) => s + p.x, 0) / 4, y: Math.min(r.H, Math.max(...feet.map(p => p.y)) + r.bw) }, top });
  }

  // 寵物在遊戲裡的大小：比人矮、寬一點（高度約人的 72%，寬度最多 1.25 倍）
  const scaleOf = (pup, height) => Math.min(height * 0.72 / (pup.foot.y - pup.top), height * 1.25 / pup.W);
  function size(pup, height) { const k = scaleOf(pup, height); return { w: pup.W * k, h: (pup.foot.y - pup.top) * k, k }; }

  // ---- 畫：把人的姿勢翻譯成四腳的動作 ----
  // angles：人的姿勢 → 四腳的角度（弧度）。走路是對角線一起動：左前腳和右後腳一起往前，再換右前腳和左後腳
  function angles(pup, pose = {}, t = performance.now() / 1000) {
    const g = n => pose[n] || 0;
    const arms = (g('aL') + g('aR')) / 2, up = clamp((arms - 1.2) / 1.6, 0, 1);  // 雙手舉高 → 興奮，前腳抬起來
    const swing = g('lL') - g('lR');                                             // 跑步時左右腳交替
    const bend = (g('lLf') + g('lRf')) / 2;                                      // 跳起來時膝蓋彎 → 腳收起來
    const paw = clamp(g('aL') - g('aR'), -2, 2);                                 // 只舉一隻手 → 抬左前腳 / 大力搖尾巴
    const fk = pup.front ? 0.5 : 1;                                              // 正面拍的：腳、尾巴擺動減半
    const legF = s => clamp(-s * 1.3 - up * 0.45 + bend * 0.3, -0.75, 0.6) * fk;    // 負的 = 往前（頭的方向）
    const legB = s => clamp(s * 1.3 + up * 0.2 - bend * 0.3, -0.6, 0.75) * fk;
    return {
      legFL: clamp(legF(swing) - Math.max(0, paw - 1) * 0.35 * fk, -0.75, 0.6), legBR: legB(-swing),
      legFR: legF(-swing), legBL: legB(swing),
      rear: up * 0.3 + g('lean') * 0.6,                                            // 抬起上半身（繞著髖部）
      wag: Math.sin(t * (7 + up * 10 + Math.max(0, -paw) * 6)) * (0.22 + up * 0.3 + Math.max(0, -paw) * 0.2) * fk,
      head: g('head') * 0.8 - up * 0.2, rot: g('rot'),
    };
  }
  function draw(ctx, pup, x, y, height, pose = {}, opt = {}) { render(ctx, pup, x, y, height, angles(pup, pose), pose, opt); }
  // render：照角度畫（骨架範例頁 _test/rig/rig.html 直接用這個測極限值）
  function render(ctx, pup, x, y, height, A, pose = {}, opt = {}) {
    const P = pup.parts, J = pup.J, k = scaleOf(pup, height), g = n => pose[n] || 0;
    const sx = pose.sx == null ? 1 : pose.sx, sy = pose.sy == null ? 1 : pose.sy;
    const pivot = (p, a, fn) => { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); ctx.translate(-p.x, -p.y); fn(); ctx.restore(); };
    const center = { x: (J.sh.x + J.hip.x) / 2, y: (J.sh.y + J.hip.y) / 2 };
    const scene = layer => {
      const put = n => { const q = P[n]; if (!q) return; if (layer === 0 && sh) Puppet.putShadow(ctx, q, sh); ctx.drawImage(layer === 0 ? q.border : q.img, q.x, q.y); if (layer === 1 && opt.decor) opt.decor(n === 'body' ? 'torso' : n, ctx, pup); };
      ctx.save();
      ctx.translate(x, y + g('dy') * height);
      ctx.scale(k * sx, k * sy);
      ctx.translate(-pup.foot.x, -pup.foot.y);
      pivot(center, A.rot || 0, () => {
        pivot(J.hip, -A.rear, () => pivot(J.tailB, -A.wag, () => put('tail')));
        // 右邊（側面照的另一側）的腳先畫，左邊的腳蓋在上面；腳都在身體後面
        for (const s of ['R', 'L']) {
          pivot(J['pv' + s], A['legB' + s], () => put('legB' + s));
          pivot(J.hip, -A.rear, () => pivot(J['ch' + s], A['legF' + s] + A.rear * 0.6, () => put('legF' + s)));
        }
        pivot(J.hip, -A.rear, () => {
          put('body');
          pivot(J.neck, A.head, () => {
            const hx = pose.hsx == null ? 1 : pose.hsx, hy = pose.hsy == null ? 1 : pose.hsy;
            ctx.save(); ctx.translate(J.neck.x, J.neck.y); ctx.scale(hx, hy); ctx.translate(-J.neck.x, -J.neck.y); put('head'); ctx.restore();
          });
        });
      });
      ctx.restore();
    };
    const sh = Puppet.shadowOpt(ctx, height, opt);   // 影子事先畫好（見 puppet.js）
    ctx.save();
    if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
    scene(0);
    ctx.restore();
    ctx.save(); if (opt.alpha != null) ctx.globalAlpha = opt.alpha; scene(1); ctx.restore();
  }

  // 頭、身體的位置（部位圖片座標），（原本給揍揍紙片人用，2026-12-16 起拳擊遊戲改打卡通對手，不再用到）
  function anchors(pup) {
    const J = pup.J, L = dist(J.neck, J.tailB);
    return { head: J.head, headR: Math.max(dist(J.neck, J.head) * 1.1, L * 0.22), body: { x: (J.sh.x + J.hip.x) / 2, y: (J.sh.y + J.hip.y) / 2 }, bodyRx: L * 0.45, bodyRy: L * 0.2 };
  }

  return { guessJoints, upgrade, build, draw, angles, render, size, anchors, scaleOf, NAMES, LEGS };
})();
