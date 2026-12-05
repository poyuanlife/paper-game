'use strict';
// =====================================================
//  音樂遊戲共用工具
//  - 樂器聲音：sounds/ 裡的真實錄音（每種樂器 2 個音，其他音高用播放速度升降調）；
//    還沒載入好或離線抓不到時，自動用合成音代替，所以一定有聲音
//  - 合成的鼓組（Music.drum）、合唱的人聲（Music.sing）
//  - 兒歌（傳統旋律，沒有版權，只用旋律不用歌詞）
//  - 節奏遊戲引擎 Music.chart：音符掉下來 / 縮小的圈圈、判定、長按音符、自動伴奏
//  - 選歌畫面 Music.menu、錄音重播 Music.rec、舞台背景 Music.stage
// =====================================================
const Music = (() => {
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  // 樂器：file = sounds/<file>_<音高>.mp3；sus = 持續音（按住才一直響）
  const INST = {
    piano: { file: 'piano', bases: [60, 72] },
    xylo: { file: 'xylo', bases: [84, 91] },
    guitar: { file: 'guitar', bases: [60, 72] },
    violin: { file: 'violin', bases: [60, 72], sus: true },
    ocarina: { file: 'ocarina', bases: [72, 84], sus: true },
    glock: { file: 'glock', bases: [91, 96] },
    trumpet: { file: 'trumpet', bases: [60, 72], sus: true },
    bottle: { file: 'bottle', bases: [72, 84], sus: true },
    accordion: { file: 'accordion', bases: [60, 72], sus: true },
    harp: { file: 'harp', bases: [60, 72, 84] },
    musicbox: { file: 'musicbox', bases: [72, 84] },
    cello: { file: 'cello', bases: [48, 60], sus: true },
    choir: { file: 'choir', bases: [60, 72], sus: true },
  };
  const SAW = { violin: 1, cello: 1, trumpet: 1, accordion: 1 };   // 合成代替音用鋸齒波的樂器
  const buf = {}, loading = {};
  let out = null, outCtx = null, noiseB = null;
  const NOOP = { stop() {}, bend() {} };

  function ac() { return Sfx.on ? Sfx.unlock() : null; }
  function dest(a) {
    if (outCtx !== a || !out) {
      const g = a.createGain(), comp = a.createDynamicsCompressor(); g.gain.value = 0.9; g.connect(comp); comp.connect(a.destination);
      out = g; outCtx = a;
    }
    return out;
  }
  function noise(a) {
    if (!noiseB || noiseB.sampleRate !== a.sampleRate) { noiseB = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return noiseB;
  }
  // 載入樂器的錄音（失敗也沒關係，會用合成音）
  function load(name) {
    const I = INST[name]; if (!I) return Promise.resolve();
    if (loading[name]) return loading[name];
    const a = Sfx.unlock(); if (!a) return Promise.resolve();
    return (loading[name] = Promise.all(I.bases.map(async b => {
      if (buf[name + b]) return;
      const r = await fetch(`sounds/${I.file}_${b}.mp3`); if (!r.ok) throw new Error('HTTP ' + r.status);
      buf[name + b] = await a.decodeAudioData(await r.arrayBuffer());
    })).catch(e => { console.warn('sound load failed', name, e && e.message); loading[name] = null; }));
  }
  const ready = name => INST[name] && INST[name].bases.every(b => buf[name + b]);

  // ---- 合成音（錄音還沒好時用） ----
  function env(g, t, a, peak, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); if (hold > 0) g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + Math.max(0, hold) + rel); return t + a + Math.max(0, hold) + rel; }
  function osc(a, type, f, t, end, to, gain = 1) { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.value = gain; o.connect(g); g.connect(to); o.start(t); o.stop(end + 0.05); return o; }
  function synthHit(a, to, name, m, t) {
    const f = mtof(m), parts = name === 'xylo' ? [[1, 0.6, 0.5], [3.93, 0.18, 0.12]] : name === 'glock' ? [[1, 0.4, 1.8], [2.76, 0.15, 1], [5.4, 0.07, 0.5]]
      : name === 'guitar' ? [[1, 0.45, 1.1], [2, 0.2, 0.6], [3, 0.1, 0.3]] : [[1, 0.5, 1.4], [2, 0.2, 0.9], [3, 0.1, 0.5], [4, 0.05, 0.3]];
    for (const [h, v, r] of parts) { const g = a.createGain(); g.connect(to); osc(a, 'sine', f * h, t, env(g, t, 0.004, v, 0, r), g); }
  }
  function synthHold(a, to, name, m, t) {
    const f = mtof(m), g = a.createGain(); g.connect(to);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(SAW[name] ? 0.22 : 0.4, t + (SAW[name] ? 0.08 : 0.04));
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(g);
    const o = a.createOscillator(); o.type = SAW[name] ? 'sawtooth' : 'sine'; o.frequency.value = f; o.connect(lp); o.start(t);
    const vib = a.createOscillator(), vg = a.createGain(); vib.frequency.value = 5.5; vg.gain.value = f * 0.005; vib.connect(vg); vg.connect(o.frequency); vib.start(t);
    return { o, vib, g };
  }

  // ---- 彈一個音：回傳 { stop(時間), bend(新音高) } ----
  function note(name, m, o = {}) {
    const a = ac(); if (!a) return NOOP;
    const to = dest(a), at = Math.max(a.currentTime, o.at || 0), vol = o.vol == null ? 1 : o.vol, I = INST[name] || INST.piano, sus = I.sus;
    const g = a.createGain(); g.gain.value = vol; g.connect(to);
    let stopFn, bendFn = () => {};
    if (ready(name)) {
      const b = I.bases.reduce((p, v) => Math.abs(v - m) < Math.abs(p - m) ? v : p);
      const s = a.createBufferSource(); s.buffer = buf[name + b]; s.playbackRate.value = Math.pow(2, (m - b) / 12);
      if (sus) { s.loop = true; s.loopStart = 0.7; s.loopEnd = 1.8; }
      s.connect(g); s.start(at); if (!sus) s.stop(at + 2.2);
      stopFn = t => { try { s.stop(t + 0.4); } catch (e) {} };
      bendFn = (nm, t) => s.playbackRate.setTargetAtTime(Math.pow(2, (nm - b) / 12), t, 0.04);
    } else if (sus) {
      const v = synthHold(a, g, name, m, at);
      stopFn = t => { try { v.o.stop(t + 0.4); v.vib.stop(t + 0.4); } catch (e) {} };
      bendFn = (nm, t) => v.o.frequency.setTargetAtTime(mtof(nm), t, 0.04);
    } else { synthHit(a, g, name, m, at); stopFn = () => {}; }
    if (INST[name]) load(name);   // 順便開始載入（下一次就是錄音）
    let stopped = false;
    const h = {
      stop(t) { if (stopped) return; stopped = true; const tt = Math.max(a.currentTime, t || 0); g.gain.cancelScheduledValues(tt); g.gain.setValueAtTime(g.gain.value || vol, tt); g.gain.setTargetAtTime(0.0001, tt, sus ? 0.06 : 0.12); stopFn(tt); },
      bend(nm) { bendFn(nm, a.currentTime); },
    };
    if (sus && o.dur) h.stop(at + o.dur);
    return h;
  }

  // ---- 鼓組（合成） ----
  function drum(kind, o = {}) {
    const a = ac(); if (!a) return;
    const to = dest(a), at = Math.max(a.currentTime, o.at || 0), v = o.vol == null ? 1 : o.vol;
    const nz = (type, f, vol, d, q = 0.7) => {
      const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = noise(a); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      s.connect(fl); fl.connect(g); g.connect(to); env(g, at, 0.001, vol * v, 0, d); s.start(at, Math.random() * 0.5); s.stop(at + d + 0.05);
    };
    const tone = (type, f0, f1, vol, d) => { const g = a.createGain(); g.connect(to); env(g, at, 0.002, vol * v, 0, d); const o2 = osc(a, type, f0, at, at + d, g); o2.frequency.setValueAtTime(f0, at); o2.frequency.exponentialRampToValueAtTime(f1, at + d * 0.6); };
    switch (kind) {
      case 'kick': tone('sine', 150, 42, 1, 0.32); break;
      case 'snare': nz('highpass', 1300, 0.4, 0.18); tone('triangle', 200, 160, 0.25, 0.1); break;
      case 'hat': nz('highpass', 7500, 0.12, 0.05); break;
      case 'ohat': nz('highpass', 7000, 0.12, 0.35); break;
      case 'crash': nz('highpass', 4200, 0.22, 1.4); break;
      case 'ride': nz('bandpass', 6000, 0.12, 0.6, 2); tone('sine', 3200, 3100, 0.03, 0.5); break;
      case 'clap': for (let i = 0; i < 3; i++) { const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), t = at + i * 0.012; s.buffer = noise(a); fl.type = 'bandpass'; fl.frequency.value = 1500; s.connect(fl); fl.connect(g); g.connect(to); env(g, t, 0.001, 0.5 * v, 0, i === 2 ? 0.16 : 0.02); s.start(t, Math.random()); s.stop(t + 0.2); } break;
      case 'tom1': tone('sine', 300, 200, 0.7, 0.3); break;
      case 'tom2': tone('sine', 200, 130, 0.75, 0.35); break;
      case 'tom3': tone('sine', 130, 85, 0.8, 0.4); break;
      case 'cow': tone('square', 560, 540, 0.12, 0.25); tone('square', 845, 830, 0.1, 0.25); break;
      case 'bass': { const g = a.createGain(), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 5; g.connect(to); lp.connect(g); env(g, at, 0.005, 0.3 * v, 0, o.dur || 0.4); osc(a, 'sawtooth', mtof(o.m || 36), at, at + (o.dur || 0.4) + 0.05, lp); break; }
      case 'pad': { const g = a.createGain(); g.connect(to); env(g, at, 0.06, 0.05 * v, (o.dur || 1) - 0.2, 0.3); osc(a, 'triangle', mtof(o.m || 60), at, at + (o.dur || 1) + 0.4, g); break; }
    }
  }

  // ---- 合唱的聲音「啊～」：有錄音就用錄音（FluidR3 choir aahs），還沒載入好時用合成的「嗚～」 ----
  function sing(m, o = {}) {
    const a = ac(); if (!a) return NOOP;
    if (ready('choir')) return note('choir', m, o);
    load('choir');
    const to = dest(a), at = Math.max(a.currentTime, o.at || 0), f = mtof(m), g = a.createGain(), mix = a.createGain(); mix.gain.value = 1; g.connect(to);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5 * (o.vol || 1), at + 0.09);
    for (const [ff, q, gv] of [[350, 6, 1], [800, 8, 0.45], [2500, 10, 0.12]]) { const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; const bg = a.createGain(); bg.gain.value = gv * 3; mix.connect(bp); bp.connect(bg); bg.connect(g); }
    const os = [-6, 6].map(d => { const x = a.createOscillator(); x.type = 'sawtooth'; x.frequency.value = f; x.detune.value = d; x.connect(mix); x.start(at); return x; });
    const vib = a.createOscillator(), vg = a.createGain(); vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, at); vg.gain.linearRampToValueAtTime(f * 0.012, at + 0.35); vib.connect(vg); os.forEach(x => vg.connect(x.frequency)); vib.start(at);
    let stopped = false;
    const h = { stop(t) { if (stopped) return; stopped = true; const tt = Math.max(a.currentTime, t || 0); g.gain.cancelScheduledValues(tt); g.gain.setValueAtTime(g.gain.value || 0.3, tt); g.gain.setTargetAtTime(0.0001, tt, 0.08); os.forEach(x => x.stop(tt + 0.5)); vib.stop(tt + 0.5); }, bend() {} };
    if (o.dur) h.stop(at + o.dur);
    return h;
  }

  // ---- 兒歌：傳統旋律（沒有版權），只用旋律不用歌詞 ----
  // 寫法：音名（C D E F G A B）+ ' 高八度 / , 低八度 + :拍數（沒寫 = 1 拍），從中央 C（C4）算
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function parse(s) {
    return s.trim().split(/\s+/).map(tok => {
      const mm = tok.match(/^([A-G])([',]*)(?::([\d.]+))?$/); if (!mm) throw new Error('bad note ' + tok);
      let m = 60 + SEMI[mm[1]]; for (const ch of mm[2]) m += ch === "'" ? 12 : -12;
      return { m, b: mm[3] ? parseFloat(mm[3]) : 1 };
    });
  }
  const SONGS = [
    { id: 'twinkle', name: '小星星', icon: '⭐', bpm: 96, mel: 'C C G G A A G:2 F F E E D D C:2 G G F F E E D:2 G G F F E E D:2 C C G G A A G:2 F F E E D D C:2' },
    { id: 'lamb', name: '瑪莉有隻小綿羊', icon: '🐑', bpm: 108, mel: 'E D C D E E E:2 D D D:2 E G G:2 E D C D E E E E D D E D C:4' },
    { id: 'tigers', name: '兩隻老虎', icon: '🐯', bpm: 108, mel: 'C D E C C D E C E F G:2 E F G:2 G:.5 A:.5 G:.5 F:.5 E C G:.5 A:.5 G:.5 F:.5 E C C G, C:2 C G, C:2' },
    { id: 'bee', name: '小蜜蜂', icon: '🐝', bpm: 112, mel: 'G E E:2 F D D:2 C D E F G G G:2 G E E:2 F D D:2 C E G G E:4 D D D D D E F:2 E E E E E F G:2 G E E:2 F D D:2 C E G G C:4' },
    { id: 'bridge', name: '倫敦鐵橋', icon: '🌉', bpm: 104, mel: 'G:1.5 A:.5 G F E F G:2 D E F:2 E F G:2 G:1.5 A:.5 G F E F G:2 D:2 G:2 E C:3' },
    { id: 'joy', name: '歡樂頌', icon: '🎶', bpm: 100, mel: 'E E F G G F E D C C D E E:1.5 D:.5 D:2 E E F G G F E D C C D E D:1.5 C:.5 C:2' },
  ];
  const CHORDS = [[0, [0, 4, 7]], [5, [5, 9, 0]], [7, [7, 11, 2]], [9, [9, 0, 4]]];   // C F G Am
  // 把旋律排成時間表，並幫每一小節配和弦
  function song(id) {
    const S = SONGS.find(s => s.id === id) || SONGS[0];
    if (S.notes) return S;
    let b = 0; S.notes = parse(S.mel).map(n => { const r = { m: n.m, beat: b, len: n.b }; b += n.b; return r; });
    S.beats = b; S.bars = Math.ceil(b / 4);
    S.chords = [];
    for (let i = 0; i < S.bars; i++) {
      const score = CHORDS.map(([root, pcs]) => S.notes.reduce((s, n) => { const o = Math.min(n.beat + n.len, (i + 1) * 4) - Math.max(n.beat, i * 4); return s + (o > 0 && pcs.includes(n.m % 12) ? o * (n.beat === i * 4 ? 1.5 : 1) : 0); }, 0));
      if (i === 0 || i === S.bars - 1) score[0] += 0.6;
      S.chords.push(CHORDS[score.indexOf(Math.max(...score))]);
    }
    return S;
  }

  // ---- 伴奏：每一小節的鼓、貝斯、和弦（style：band 樂團 / soft 輕柔 / kit 沒有鼓、加鋼琴旋律） ----
  function backing(S, B, style, withMel) {
    const ev = [];
    for (let i = 0; i < S.bars; i++) {
      const t0 = i * 4 * B, [root, pcs] = S.chords[i];
      if (style === 'band') {
        for (let k = 0; k < 8; k++) ev.push({ t: t0 + k * B / 2, k: 'hat', v: k % 2 ? 0.7 : 1 });
        ev.push({ t: t0, k: 'kick' }, { t: t0 + 2 * B, k: 'kick' }, { t: t0 + B, k: 'snare', v: 0.8 }, { t: t0 + 3 * B, k: 'snare', v: 0.8 });
        for (let k = 0; k < 4; k++) ev.push({ t: t0 + k * B, k: 'bass', m: 36 + root, d: B * 0.9 });
      } else if (style === 'soft') {
        ev.push({ t: t0, k: 'bass', m: 36 + root, d: B * 3.6, v: 0.7 });
        pcs.forEach(pc => ev.push({ t: t0, k: 'pad', m: 60 + pc, d: B * 4 }));
        for (let k = 0; k < 4; k++) ev.push({ t: t0 + k * B, k: 'hat', v: 0.35 });
      } else {
        for (let k = 0; k < 4; k += 2) ev.push({ t: t0 + k * B, k: 'bass', m: 36 + root, d: B * 1.8 });
        pcs.forEach(pc => ev.push({ t: t0, k: 'pad', m: 60 + pc, d: B * 4, v: 0.8 }));
      }
    }
    if (withMel) S.notes.forEach(n => ev.push({ t: n.beat * B, k: 'mel', m: n.m, d: n.len * B }));
    return ev;
  }

  // ---- 節奏遊戲引擎 ----
  // o: { song, inst, diff(0-2), targetOf(note) → 目標編號, hold: 長音要按住, style: 'band'|'soft'|'kit', notesFrom(S, B, diff) 自訂譜面,
  //      play(note, at) 自訂聲音（回傳 {stop}）, melInst: 伴奏旋律的樂器 }
  const GRADES = [{ w: 0.06, s: 'PERFECT', c: '#ff4fa3', pts: 100, acc: 1 }, { w: 0.11, s: 'GREAT', c: '#ff9f1c', pts: 70, acc: 0.75 }, { w: 0.18, s: 'GOOD', c: '#2fa7e0', pts: 40, acc: 0.45 }];
  function chart(o) {
    const S = song(o.song), diff = o.diff == null ? 1 : o.diff;
    const B = 60 / (S.bpm * [0.85, 1, 1.15][diff]), win = [1.3, 1, 0.85][diff];
    const travel = [2, 1.6, 1.25][diff];
    // 玩家要按的音：簡單只按落在拍子上的音，其他音自動播放
    let notes = o.notesFrom ? o.notesFrom(S, B, diff) : S.notes.map(n => ({ m: n.m, t: n.beat * B, len: n.len * B, play: diff > 0 || n.beat % 1 === 0 }));
    notes = notes.map(n => Object.assign(n, { tg: o.targetOf(n), done: 0, hold: o.hold && n.len >= B * 0.95 && n.play }));
    const lead = 4 * B;   // 先數一小節
    const ev = backing(S, B, o.style || 'band', o.withMel || o.style === 'kit').map(e => Object.assign(e, { t: e.t + lead }));
    for (let k = 0; k < 4; k++) ev.push({ t: k * B, k: 'hat', v: k === 0 ? 1.4 : 1 });
    notes.forEach(n => { n.t += lead; if (!n.play) ev.push({ t: n.t, k: 'auto', n }); });
    ev.sort((a, b) => a.t - b.t);
    const end = lead + S.beats * B;
    const ch = {
      S, B, win, travel, notes, end, lead, score: 0, combo: 0, maxCombo: 0, acc: 0, judged: 0, done: false, holds: [], flash: 0, beat: -1,
      counts: { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 }, playN: notes.filter(n => n.play).length,
      t0: 0, evI: 0, nI: 0, cur: -9, pausedAt: null, lat: 0, last: null,
      begin() { const a = ac(); this.lat = a ? Math.min(0.25, (a.outputLatency || 0) + (a.baseLatency || 0)) : 0; this.t0 = clock() + 0.5; this.evI = 0; },
      pause() { if (this.pausedAt == null) this.pausedAt = clock() - this.t0; this.holds.forEach(h => h.snd.stop()); this.holds = []; },
      resume() { if (this.pausedAt == null) return this.begin(); const at = this.pausedAt; this.t0 = clock() - at + 0.9; this.evI = ev.findIndex(e => e.t >= at); if (this.evI < 0) this.evI = ev.length; this.pausedAt = null; },
      sound(n, at) { return o.play ? o.play(n, at) : note(o.inst, n.m, { at }); },
      update(dt) {
        if (this.pausedAt != null || this.done) return;
        const st = clock() - this.t0; this.cur = st - this.lat; this.flash = Math.max(0, this.flash - dt * 4);
        while (this.evI < ev.length && ev[this.evI].t < st + 0.25) {
          const e = ev[this.evI++], at = this.t0 + e.t; if (e.t < st - 0.05) continue;
          if (e.k === 'auto') { const h = this.sound(e.n, at); if (h && h.stop) h.stop(at + e.n.len * 0.95); }
          else if (e.k === 'mel') { const h = note(o.melInst || 'piano', e.m, { at, vol: 0.55 }); if (INST[o.melInst || 'piano'].sus) h.stop(at + e.d * 0.92); }
          else drum(e.k, { at, vol: e.v, m: e.m, dur: e.d });
        }
        const bt = Math.floor((this.cur - lead) / B); if (bt !== this.beat && this.cur >= lead) { this.beat = bt; this.flash = 1; }
        // 長音：放開就停
        for (const h of this.holds) {
          const n = h.n, endT = n.t + n.len * 0.9, held = h.isDown();
          if (!held || this.cur >= endT) {
            const frac = clamp((this.cur - n.t) / (endT - n.t), 0, 1);
            h.snd.stop(); h.dead = true; n.holdFrac = frac;
            if (frac >= 0.8) { this.score += 60; o.onHoldDone && o.onHoldDone(n, true); } else { o.onHoldDone && o.onHoldDone(n, false); }
          } else { this.score += Math.round(dt * 40); n.holding = true; }
        }
        this.holds = this.holds.filter(h => !h.dead);
        // 太晚沒按 = MISS
        while (this.nI < notes.length && (notes[this.nI].done || !notes[this.nI].play)) this.nI++;
        for (let i = this.nI; i < notes.length; i++) { const n = notes[i]; if (n.t > this.cur - 0.18 * win) break; if (n.play && !n.done) this.miss(n); }
        if (this.cur > end + 1.2 && !this.holds.length) this.finish();
      },
      // 按下第 tg 個目標；isDown() 回傳現在是不是還按著（長音用）。回傳 { n, G } 或 null
      press(tg, isDown) {
        if (this.pausedAt != null || this.done) return null;
        let best = null, bd = 9;
        for (let i = this.nI; i < notes.length; i++) { const n = notes[i]; if (n.t - this.cur > 0.3) break; if (n.done || !n.play || n.tg !== tg) continue; const d = Math.abs(this.cur - n.t); if (d < bd) { bd = d; best = n; } }
        const G = GRADES.find(g => bd <= g.w * win);
        if (!best || !G) return null;
        best.done = 1; this.judged++; this.counts[G.s]++; this.acc += G.acc; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.score += Math.round(G.pts * (1 + Math.min(this.combo, 100) / 100));
        const snd = this.sound(best, 0);
        if (best.hold && isDown) this.holds.push({ n: best, snd, isDown }); else if (snd && snd.stop && INST[o.inst] && INST[o.inst].sus) snd.stop(clock() + Math.min(best.len, 0.5));
        this.last = { G, t: 0 };
        return { n: best, G };
      },
      miss(n) { n.done = 2; this.judged++; this.counts.MISS++; if (this.combo >= 10) Sfx.play('whiff'); this.combo = 0; this.last = { G: { s: 'MISS', c: '#9a8f86' }, t: 0 }; o.onMiss && o.onMiss(n); },
      finish() {
        this.done = true; const a = this.playN ? this.acc / this.playN : 0;
        this.rank = a >= 0.95 ? 'S' : a >= 0.85 ? 'A' : a >= 0.7 ? 'B' : a >= 0.5 ? 'C' : 'D';
      },
      progress() { return clamp((this.cur - lead) / (end - lead), 0, 1); },
      // 畫音符：lane = 從上面掉到目標（targets[i].x, y），ring = 圈圈縮小到目標
      drawNotes(c, T, kind, topY) {
        for (let i = this.nI; i < notes.length; i++) {
          const n = notes[i], dtn = n.t - this.cur; if (dtn > travel + 0.1) break;
          if (!n.play || (n.done && !n.holding) || n.done === 2) continue;
          const tg = T[n.tg]; if (!tg) continue;
          const col = tg.c || '#ff8a3d';
          if (kind === 'lane') {
            const span = tg.y - topY, y = tg.y - dtn / travel * span, a = clamp((y - topY + 30) / 60, 0, 1);
            if (a <= 0) continue;
            c.save(); c.globalAlpha = a;
            if (n.hold) { const y2 = tg.y - (dtn + n.len * 0.9) / travel * span; Paper.rect(c, tg.x - tg.r * 0.32, Math.max(topY, y2), tg.r * 0.64, Math.max(4, (n.holding ? tg.y : y) - Math.max(topY, y2)), col, tg.r * 0.3, { border: 3, blur: 0 }); }
            if (!n.holding) Paper.circle(c, tg.x, y, tg.r * 0.8, col, { border: 4, blur: 4 });
            c.restore();
          } else {
            if (n.holding) { const fr = clamp((this.cur - n.t) / (n.len * 0.9), 0, 1); c.lineWidth = 8; c.strokeStyle = '#fff6a8'; c.beginPath(); c.arc(tg.x, tg.y, tg.r + 12, -Math.PI / 2, -Math.PI / 2 + fr * Math.PI * 2); c.stroke(); continue; }
            const k = dtn / travel, r = tg.r * (1 + k * 2.4), a = clamp(1.2 - k, 0, 1);
            c.save(); c.globalAlpha = a; c.lineWidth = 6; c.strokeStyle = col; c.beginPath(); c.arc(tg.x, tg.y, r, 0, Math.PI * 2); c.stroke();
            if (n.hold) { c.setLineDash([6, 8]); c.lineWidth = 3; c.beginPath(); c.arc(tg.x, tg.y, r + 9, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
            c.restore();
          }
        }
      },
    };
    return ch;
  }
  function clock() { const a = Sfx.unlock(); return a ? a.currentTime : performance.now() / 1000; }

  // ---- 選歌畫面：歌單 + 自由模式。回傳 { draw, tap, key }；選好時呼叫 onPick('free' 或歌的 id) ----
  function menu(o) {
    const bestKey = id => o.gameId + '-' + id + '-' + App.diff;
    const M = {
      sel: clamp(Store.get(o.gameId + 'Song', 0), 0, SONGS.length),
      layout() {
        const wide = V.W > V.H * 1.15, w = Math.min(V.W - 32, 460), x = wide ? V.W * 0.64 : V.W / 2, n = SONGS.length + 1;
        const top = wide ? 70 : 104, rowH = Math.min(wide ? 62 : 68, (V.H - top - (wide ? 150 : 330)) / n);
        const rows = Array.from({ length: n }, (_, i) => ({ x, y: top + 50 + i * rowH + rowH / 2, w, h: rowH - 8 }));
        const go = { x, y: top + 50 + n * rowH + 50, w: Math.min(w, 300), h: 66 };
        return { wide, x, w, top, rows, go };
      },
      pick() { Store.set(o.gameId + 'Song', this.sel); o.onPick(this.sel === SONGS.length ? 'free' : SONGS[this.sel].id); },
      tap(x, y) {
        const L = this.layout();
        L.rows.forEach((r, i) => { if (Kid.hit(r, x, y, 2)) { if (this.sel === i) return this.pick(); this.sel = i; this.preview(); } });
        if (Kid.hit(L.go, x, y, 4)) this.pick();
      },
      key(k) {
        const n = SONGS.length + 1;
        if (k === 'arrowup' || k === 'w') { this.sel = (this.sel + n - 1) % n; this.preview(); }
        else if (k === 'arrowdown' || k === 's') { this.sel = (this.sel + 1) % n; this.preview(); }
        else if (k === 'enter' || k === 'space') this.pick();
      },
      preview() {
        Sfx.play('click'); if (this.sel >= SONGS.length) return;
        const S = song(SONGS[this.sel].id), B = 60 / S.bpm; let t = clock() + 0.05;
        for (const n of S.notes.slice(0, 6)) { const h = note(o.inst || 'piano', n.m + (o.oct || 0), { at: t, vol: 0.7 }); h.stop(t + n.len * B * 0.9); t += n.len * B; }
      },
      draw(c, t) {
        const L = this.layout(), bests = Store.get('musicBest', {});
        Kid.text(c, '🎵 選一首歌', L.x, L.top + 14, 32, '#ff4fa3', 8);
        L.rows.forEach((r, i) => {
          const on = i === this.sel, free = i === SONGS.length, sg = SONGS[i], b = !free && bests[bestKey(sg.id)];
          c.save(); c.translate(r.x, r.y); if (on) c.scale(1.03, 1.03);
          Paper.rect(c, -r.w / 2, -r.h / 2, r.w, r.h, on ? '#fff1b8' : free ? 'rgba(220,245,225,0.95)' : 'rgba(255,253,245,0.92)', 14, { border: on ? 5 : 3, edge: on ? '#ff4fa3' : undefined });
          Kid.emoji(c, free ? o.freeIcon || '🎨' : sg.icon, -r.w / 2 + 30, 2, r.h * 0.5);
          c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#4a3520'; c.font = `900 ${Math.round(Math.min(22, r.h * 0.38))}px "Noto Sans TC", system-ui, sans-serif`;
          c.fillText(free ? '自由演奏' : sg.name, -r.w / 2 + 60, free ? -8 : 0);
          if (free) { c.font = '700 14px "Noto Sans TC", system-ui, sans-serif'; c.fillStyle = '#5b8a5f'; c.fillText(o.freeTag || '想彈什麼就彈什麼，還可以錄起來', -r.w / 2 + 60, 13); }
          c.textAlign = 'right'; c.font = '900 15px "Noto Sans TC", system-ui, sans-serif'; c.fillStyle = b ? '#e0573c' : '#b8a890';
          if (!free) c.fillText(b ? `${b.r}・${b.s}` : '還沒玩過', r.w / 2 - 12, 0);
          c.restore();
        });
        Kid.button(c, L.go, '▶ 開始！', '#ff4fa3', { size: 30, pop: Math.abs(Math.sin(t * 3)) * 0.12 });
      },
      saveBest(id, score, rank) { const bests = Store.get('musicBest', {}), k = bestKey(id), old = bests[k]; if (!old || score > old.s) { bests[k] = { s: score, r: rank }; Store.set('musicBest', bests); } },
    };
    return M;
  }

  // ---- 錄音重播（只記錄按了哪些音，不用麥克風） ----
  function rec() {
    return {
      evs: [], on: false, t0: 0, playing: false, pi: 0, pt0: 0,
      toggle() { if (this.playing) this.stopPlay(); this.on = !this.on; if (this.on) { this.evs = []; this.t0 = clock(); } Sfx.play('click'); },
      add(e) { if (this.on) this.evs.push(Object.assign({ t: clock() - this.t0 }, e)); },
      play() { if (!this.evs.length) return; this.on = false; this.playing = true; this.pi = 0; this.pt0 = clock() + 0.2; },
      stopPlay() { this.playing = false; },
      // 每一幀呼叫：時間到的事件交給 fn 播放
      step(fn) { if (!this.playing) return; const t = clock() - this.pt0; while (this.pi < this.evs.length && this.evs[this.pi].t <= t) fn(this.evs[this.pi++]); if (this.pi >= this.evs.length && t > (this.evs[this.evs.length - 1].t + 1)) this.playing = false; },
    };
  }
  // 自由模式下方的按鈕列：錄音、播放、完成
  function freeBar() {
    const wide = V.W > V.H * 1.15, w = Math.min(130, (V.W - 40) / 3), y = wide ? 40 : 104;
    const xs = [V.W / 2 - w - 8, V.W / 2, V.W / 2 + w + 8];
    return { rec: { x: xs[0], y, w, h: 50 }, play: { x: xs[1], y, w, h: 50 }, done: { x: xs[2], y, w, h: 50 } };
  }
  function drawFreeBar(c, R, t) {
    const F = freeBar();
    Kid.button(c, F.rec, R.on ? '⏹ 停止' : '⏺ 錄音', R.on ? '#e8453c' : '#8a6fc9', { size: 22, pop: R.on ? Math.abs(Math.sin(t * 5)) : 0 });
    Kid.button(c, F.play, R.playing ? '⏹ 停止' : '▶ 播放', R.evs.length ? '#2fa5c9' : 'rgba(140,140,140,0.6)', { size: 22 });
    Kid.button(c, F.done, '✔ 完成', '#45ad4a', { size: 22 });
  }
  // 自由模式按鈕：回傳 'rec' | 'play' | 'done' | null
  function freeBarTap(R, x, y) {
    const F = freeBar();
    if (Kid.hit(F.rec, x, y, 2)) { R.toggle(); return 'rec'; }
    if (Kid.hit(F.play, x, y, 2)) { if (R.playing) R.stopPlay(); else R.play(); return 'play'; }
    if (Kid.hit(F.done, x, y, 2)) return 'done';
    return null;
  }

  // ---- 舞台背景 ----
  function stage(c, t, flash = 0, pal = ['#2b1f52', '#5b2f7a']) {
    const W = V.W, H = V.H, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
    c.fillStyle = g; c.fillRect(-20, -20, W + 40, H + 40);
    c.save(); c.globalCompositeOperation = 'lighter';
    const cols = ['255,107,107', '255,210,63', '77,150,255', '199,125,255'];
    for (let i = 0; i < 4; i++) {
      const x0 = W * (0.1 + i * 0.27), a = Math.sin(t * 0.8 + i * 1.7) * 0.45, len = H * 1.1;
      c.fillStyle = `rgba(${cols[i]},${0.06 + 0.08 * flash})`;
      c.beginPath(); c.moveTo(x0, -10); c.lineTo(x0 + Math.sin(a - 0.12) * len, Math.cos(a - 0.12) * len); c.lineTo(x0 + Math.sin(a + 0.12) * len, Math.cos(a + 0.12) * len); c.closePath(); c.fill();
    }
    c.restore();
    // 布幕
    for (const s of [-1, 1]) { const x = s < 0 ? 0 : W; c.fillStyle = '#b8323a'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x - s * W * 0.09, 0); c.quadraticCurveTo(x - s * W * 0.03, H * 0.4, x - s * W * 0.06, H); c.lineTo(x, H); c.closePath(); c.fill(); }
    c.fillStyle = '#8e2129'; c.fillRect(0, 0, W, 16);
  }
  // 判定字
  function drawJudge(c, ch, x, y, dt) {
    if (!ch.last) return; ch.last.t += dt; const L = ch.last; if (L.t > 0.6) return;
    c.save(); c.globalAlpha = 1 - L.t / 0.6; const s = 1 + Math.max(0, 0.15 - L.t) * 2; c.translate(x, y - L.t * 30); c.scale(s, s);
    c.font = '900 34px "Noto Sans TC", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = '#fffdf5'; c.strokeText(L.G.s, 0, 0); c.fillStyle = L.G.c; c.fillText(L.G.s, 0, 0); c.restore();
  }
  function drawProgress(c, ch) {
    const pw = Math.min(320, V.W * 0.46), px = (V.W - pw) / 2, py = V.W > V.H * 1.15 ? 74 : 66;
    Paper.rect(c, px, py, pw, 12, '#3a2a5a', 6, { border: 3, blur: 0 });
    c.fillStyle = '#ff9fd0'; c.beginPath(); Paper.rrect(c, px + 2, py + 2, Math.max(0.01, (pw - 4) * ch.progress()), 8, 4); c.fill();
  }

  // 紙片人身體中心在畫面上的位置（把樂器畫在身上用）
  function bodyAt(x, y, h) {
    const P = App.pup; if (!P) return { x, y: y - h * 0.5 };
    const A = Puppet.anchors(P), b = Puppet.toScreen(P, h, A.body); return { x: x + b.x, y: y + b.y };
  }
  // ---- 樂器節奏遊戲的骨架（吉他、小提琴、陶笛、爵士鼓共用） ----
  // d 要提供：id name icon color desc howto inst kind('lane'|'ring') hold style
  //   layout() → { T: 目標[{x,y,r,c,label,m}], topY(lane 用), px, py, ph(紙片人), wide }
  //   targetOf(note, S) → 目標編號；scene(c, L) 畫背景和紙片人；可選 notesFrom、playNote、free{down,move,up,draw}
  const KEYS = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];
  function rhythmGame(d) {
    const sus = () => INST[d.inst] && INST[d.inst].sus;
    return Object.assign({
      levels: 3, noBgm: true, noCountdown: true,
      start() {
        this.t = 0; this.mode = 'menu'; this.ch = null; this.score = 0; this.over = false; this.overText = ''; this.press = new Array(8).fill(0);
        this.R = rec(); this.held = null; this.played = 0; this.hitT = 0;
        this.M = menu({ gameId: this.id, inst: d.inst === 'drums' ? 'piano' : d.inst, oct: d.oct || 0, freeIcon: this.icon, freeTag: d.freeTag, onPick: id => this.pick(id) });
        if (INST[d.inst]) load(d.inst); if (d.style === 'kit') load('piano');
        if (this.init) this.init();
      },
      pick(id) {
        Sfx.unlock();
        if (id === 'free') { this.mode = 'free'; return; }
        this.mode = 'play'; this.songId = id;
        this.ch = chart({ song: id, inst: d.inst, diff: App.diff, hold: d.hold, style: d.style, withMel: d.withMel, melInst: d.melInst, targetOf: n => this.targetOf(n, song(id)),
          notesFrom: this.notesFrom ? (S, B, df) => this.notesFrom(S, B, df) : null, play: this.playNote ? (n, at) => this.playNote(n, at) : null,
          onMiss: () => { this.missT = 0.4; } });
        this.ch.begin();
      },
      onEnter() { if (this.mode === 'play' && this.ch) this.ch.resume(); },
      onLeave() { if (this.ch) this.ch.pause(); this.release(); },
      targetAt(x, y) { const T = this.layout().T; let bi = -1, bd = 1e9; T.forEach((g, i) => { const dd = Math.hypot(x - g.x, y - g.y); if (dd < g.r * (g.hitK || 1.5) && dd < bd) { bd = dd; bi = i; } }); return bi; },
      tap(x, y) {
        if (this.mode === 'menu') return this.M.tap(x, y);
        if (this.mode === 'free') {
          const b = freeBarTap(this.R, x, y);
          if (b === 'done') return this.endFree();
          if (b) return;
          if (this.free && this.free.down) return this.free.down.call(this, x, y);
          const i = this.targetAt(x, y); if (i >= 0) this.freeDown(i, () => Input.down);
          return;
        }
        const i = this.laneAt ? this.laneAt(x, y) : this.targetAt(x, y); if (i >= 0) this.hit(i, () => Input.down);
      },
      key(k) {
        if (this.mode === 'menu') return this.M.key(k);
        const T = this.layout().T, i = KEYS.indexOf(k); if (i < 0 || i >= T.length) return;
        if (this.mode === 'free') this.freeDown(i, () => Input.keys[k]); else this.hit(i, () => Input.keys[k]);
      },
      hit(i, isDown) {
        this.press[i] = 1; this.hitT = 0.3;
        const r = this.ch.press(i, isDown);
        if (!r && this.missSound !== false) { const T = this.layout().T; if (T[i] && T[i].m != null) this.sound(T[i].m, 0.35, 0.35); }   // 沒有音符也有聲音（小聲）
      },
      sound(m, vol = 1, dur) { if (d.inst === 'drums') { drum(m, { vol }); return NOOP; } const h = note(d.inst, m, { vol }); if (dur && sus()) h.stop(clock() + dur); return h; },
      freeDown(i, isDown) {
        const T = this.layout().T, m = T[i].m; this.press[i] = 1; this.hitT = 0.3; this.played++;
        this.release();
        const h = this.sound(m);
        if (sus()) { this.held = { i, m, h, isDown, t: clock(), ev: { m, d: 0.4 } }; this.R.add(this.held.ev); } else this.R.add({ m });
      },
      release() { if (this.held) { this.held.h.stop(); this.held.ev.d = Math.max(0.15, clock() - this.held.t); this.held = null; } },
      endFree() { this.release(); this.R.stopPlay(); this.score = Math.min(999, this.played); this.overText = `自由演奏，彈了 ${this.played} 個音！`; this.over = true; },
      update(dt) {
        this.t += dt; this.hitT = Math.max(0, this.hitT - dt); this.missT = Math.max(0, (this.missT || 0) - dt);
        for (let i = 0; i < this.press.length; i++) this.press[i] = Math.max(0, this.press[i] - dt * 5);
        if (this.mode === 'free') {
          if (this.free && this.free.update) this.free.update.call(this, dt);
          else if (this.held) {
            if (!this.held.isDown()) this.release();
            else if (d.slide && Input.down) { const j = this.targetAt(Input.x, Input.y); if (j >= 0 && j !== this.held.i) { const T = this.layout().T; this.held.h.bend(T[j].m); this.press[j] = 1; this.held.ev.d = Math.max(0.15, clock() - this.held.t); this.held.i = j; this.held.t = clock(); this.held.ev = { m: T[j].m, d: 0.4 }; this.R.add(this.held.ev); } }
            if (this.held) this.press[this.held.i] = 1;
          }
          this.R.step(e => { if (d.inst === 'drums') drum(e.m); else { const h = note(d.inst, e.m); if (sus()) h.stop(clock() + (e.d || 0.4)); } const T = this.layout().T, j = T.findIndex(g => g.m === e.m); if (j >= 0) this.press[j] = 1; this.hitT = 0.3; });
          return;
        }
        if (this.mode !== 'play') return;
        const ch = this.ch; ch.update(dt); this.score = ch.score;
        for (const h of ch.holds) this.press[h.n.tg] = 1;
        if (ch.done) {
          const S = song(this.songId);
          this.overText = `${S.icon} ${S.name} 評價 ${ch.rank}！最多連擊 ${ch.maxCombo}`;
          this.M.saveBest(this.songId, ch.score, ch.rank); this.over = true;
        }
      },
      draw(c) {
        const L = this.layout(), fl = this.ch ? this.ch.flash : 0;
        if (this.mode === 'menu') {
          stage(c, this.t, 0.4 + 0.3 * Math.abs(Math.sin(this.t * 2)), d.pal);
          const ML = this.M.layout(), ph = ML.wide ? Math.min(V.H * 0.6, 420) : Math.max(0, Math.min(260, V.H - (ML.go.y + ML.go.h / 2) - 50));
          if (ph > 80) this.drawPlayer(c, ML.wide ? V.W * 0.2 : V.W / 2, ML.wide ? V.H * 0.9 : V.H - 20, ph);
          return this.M.draw(c, this.t);
        }
        this.scene(c, L, fl);
        if (!(this.mode === 'free' && this.free && this.free.draw)) this.drawTargets(c, L);
        if (this.mode === 'play') {
          const ch = this.ch;
          ch.drawNotes(c, L.T, d.kind, L.topY);
          drawJudge(c, ch, L.jx || L.T[0].x + (L.T[L.T.length - 1].x - L.T[0].x) / 2, L.jy || (L.topY + L.T[0].y) / 2, 1 / 60);
          drawProgress(c, ch);
          if (ch.combo >= 5) Kid.text(c, `${ch.combo} 連擊`, L.jx || V.W / 2, (L.jy || V.H / 2) - 50, 26, '#ff4fa3', 6);
          const left = ch.lead - ch.cur; if (left > 0) { const k = Math.ceil(left / ch.B); Kid.text(c, k <= 4 ? String(k) : '準備…', L.jx || V.W / 2, L.jy || V.H / 2, k <= 4 ? 80 : 30, '#ff4fa3', 12); }
        } else {
          drawFreeBar(c, this.R, this.t);
          if (this.free && this.free.draw) this.free.draw.call(this, c, L);
          if (this.R.on) Kid.text(c, '● 錄音中', V.W / 2, freeBar().rec.y + 44, 20, '#e8453c', 5);
        }
      },
      // 預設的目標：圓形按鈕
      drawTargets(c, L) {
        L.T.forEach((g, i) => {
          const p = this.press[i] || 0, s = 1 + p * 0.15;
          c.save(); c.translate(g.x, g.y); c.scale(s, s);
          Paper.circle(c, 0, 0, g.r, p > 0.2 ? '#fff6a8' : g.c, { border: 5, blur: 3 });
          if (g.label) Kid.text(c, g.label, 0, 1, Math.min(26, g.r * 0.6), p > 0.2 ? g.c : '#fff', 0);
          c.restore();
        });
      },
      hud() {
        if (this.mode === 'menu') return { L: '🎵 選歌', R: '' };
        if (this.mode === 'free') return { L: `🎨 彈了 <b>${this.played}</b> 個音`, R: this.R.on ? '● 錄音中' : '' };
        return { L: `<b>${this.score}</b> 分`, R: this.ch && this.ch.combo >= 2 ? `<span class="combo">${this.ch.combo} 連擊</span>` : '' };
      },
    }, d);
  }

  // ---- 音效錄音（sounds/fx_<名稱>.mp3）：聲音猜猜看用 ----
  const fxBuf = {}, fxLoading = {};
  function fxLoad(name) {
    if (fxBuf[name] || fxLoading[name]) return fxLoading[name] || Promise.resolve();
    const a = Sfx.unlock(); if (!a) return Promise.resolve();
    return (fxLoading[name] = fetch(`sounds/fx_${name}.mp3`).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(b => a.decodeAudioData(b)).then(d => { fxBuf[name] = d; }).catch(e => { console.warn('fx load failed', name, e && e.message); fxLoading[name] = null; }));
  }
  function fx(name, o = {}) {
    const a = ac(); if (!a || !fxBuf[name]) { fxLoad(name); return false; }
    const s = a.createBufferSource(), g = a.createGain(); s.buffer = fxBuf[name]; g.gain.value = o.vol == null ? 1 : o.vol; s.connect(g); g.connect(dest(a)); s.start(); return true;
  }

  return { INST, SONGS, fx, fxLoad, mtof, load, ready, note, drum, sing, song, chart, clock, menu, rec, freeBar, drawFreeBar, freeBarTap, stage, drawJudge, drawProgress, GRADES, rhythmGame, KEYS, bodyAt };
})();

// 兒歌（彈鋼琴、木琴、手搖鈴、吹瓶子、音樂盒共用，放這裡才會比各遊戲先載入） → 第幾個鍵（依音名，Do = 0；低音 Sol 也算 Sol）
function musicDegree(m, n) { const pc = ((m % 12) + 12) % 12, k = [0, 2, 4, 5, 7, 9, 11].indexOf(pc); if (m >= 72 && pc === 0 && n > 7) return 7; return Math.min(k < 0 ? 0 : k, n - 1); }
