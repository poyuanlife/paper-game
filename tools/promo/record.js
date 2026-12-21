// 錄宣傳影片：用無頭 Edge 照「劇本」自動操作網頁，同時錄畫面和聲音，合成 mp4。
// 用法：node tools/promo/record.js <網址> <劇本.js> <輸出.mp4>
//   環境變數：W、H（畫面大小，CSS 像素）、SCALE（解析度倍數，預設 2）、FPS（預設 30）
//   劇本用 //=== 分成兩段：第一段「準備」（不錄，例如先做好紙片人），第二段「錄影」（照時間演出，結束時錄影也結束）
//   每段都是一個會回傳 Promise 的運算式；回傳字串開頭是「錯誤」就停止
// 需要：ffmpeg、本機伺服器（node tools/serve.js）
const { spawn, execFileSync } = require('child_process'); const fs = require('fs'); const path = require('path'); const os = require('os');
const [url, scriptFile, outFile] = process.argv.slice(2);
if (!outFile) { console.error('用法：node tools/promo/record.js <網址> <劇本.js> <輸出.mp4>'); process.exit(1); }
const W = +(process.env.W || 540), H = +(process.env.H || 960), SCALE = +(process.env.SCALE || 2), FPS = +(process.env.FPS || 30);
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-'));
const prof = path.join(tmp, 'prof'), frames = path.join(tmp, 'frames'); fs.mkdirSync(frames);
const port = 9400 + Math.floor(Math.random() * 400);
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, '--user-data-dir=' + prof, `--window-size=${W},${H}`, '--no-first-run',
  '--disable-component-update', '--disable-background-networking', '--autoplay-policy=no-user-gesture-required', 'about:blank']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function cleanup() {
  try { edge.kill(); } catch (e) {}
  await new Promise(r => { if (edge.exitCode !== null) return r(); edge.once('exit', r); setTimeout(r, 3000); });
  fs.rmSync(tmp, { recursive: true, force: true });
}

// 把所有接到喇叭的聲音也接一份到錄音節點（每個 AudioContext 一個）
const AUDIO_TAP = `(() => {
  const taps = new Map(); window.__taps = taps;
  const oc = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d, ...a) {
    const r = oc.call(this, d, ...a);
    try { if (d instanceof AudioDestinationNode) { const c = this.context; let t = taps.get(c); if (!t) { t = c.createMediaStreamDestination(); taps.set(c, t); } oc.call(this, t, ...a); } } catch (e) {}
    return r;
  };
})();`;
const REC_START = `(() => {
  const ts = [...window.__taps.values()]; if (!ts.length) return '沒有聲音';
  const ctx = new AudioContext(), mix = ctx.createMediaStreamDestination();
  window.__recCtx = ctx;   // 有好幾個 AudioContext 時混成一軌
  for (const t of ts) ctx.createMediaStreamSource(t.stream).connect(mix);
  const rec = new MediaRecorder(ts.length === 1 ? ts[0].stream : mix.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 });
  window.__chunks = []; rec.ondataavailable = e => e.data.size && window.__chunks.push(e.data); rec.start(250); window.__rec = rec; return 'ok ' + ts.length;
})()`;
const REC_STOP = `new Promise(done => { const rec = window.__rec; if (!rec) return done('');
  rec.onstop = () => { const fr = new FileReader(); fr.onload = () => done(String(fr.result).split(',')[1]); fr.readAsDataURL(new Blob(window.__chunks, { type: 'audio/webm' })); };
  rec.stop(); })`;

(async () => {
  let tabs; for (let i = 0; i < 50; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch (e) {} await sleep(200); }
  const tab = tabs.find(t => t.type === 'page'); const ws = new WebSocket(tab.webSocketDebuggerUrl); let id = 0; const pend = {};
  const shots = []; let recording = false;
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
    if (m.method === 'Page.screencastFrame') {
      const { data, metadata, sessionId } = m.params;
      ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId } }));
      if (recording) { const f = path.join(frames, String(shots.length).padStart(6, '0') + '.jpg'); fs.writeFileSync(f, Buffer.from(data, 'base64')); shots.push({ f, t: metadata.timestamp }); }
    }
    if (m.method === 'Runtime.exceptionThrown') console.log('[頁面錯誤]', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('[console.error]', m.params.args.map(a => a.value ?? a.description).join(' '));
  };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expr, label) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    const v = r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description;
    if (label) console.log(`[${label}]`, typeof v === 'string' ? v.slice(0, 300) : JSON.stringify(v));
    if (typeof v === 'string' && /^錯誤/.test(v)) throw new Error(v);
    return v;
  };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: AUDIO_TAP });
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Page.navigate', { url }); await sleep(3000);
  const [prep, show] = fs.readFileSync(scriptFile, 'utf8').split('//===');
  await run(prep, '準備');
  console.log('[錄音]', await run(REC_START));
  recording = true;
  await send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * SCALE, maxHeight: H * SCALE, everyNthFrame: 1 });
  const t0 = Date.now();
  await run(show, '錄影');
  await send('Page.stopScreencast'); recording = false;
  const audio = await run(REC_STOP);
  console.log(`畫面 ${shots.length} 張，${((Date.now() - t0) / 1000).toFixed(1)} 秒，平均 ${(shots.length / ((Date.now() - t0) / 1000)).toFixed(1)} 張／秒`);
  if (shots.length < 2) throw new Error('沒有錄到畫面');

  // 每張畫面依實際時間排，轉成固定 FPS
  const list = shots.map((s, i) => `file '${s.f.replace(/\\/g, '/')}'\nduration ${Math.max(0.001, ((shots[i + 1] || s).t - s.t) || 1 / FPS).toFixed(4)}`).join('\n') + `\nfile '${shots[shots.length - 1].f.replace(/\\/g, '/')}'\n`;
  fs.writeFileSync(path.join(tmp, 'list.txt'), list);
  const args = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt')];
  if (audio) { fs.writeFileSync(path.join(tmp, 'a.webm'), Buffer.from(audio, 'base64')); args.push('-i', path.join(tmp, 'a.webm')); }
  args.push('-vf', `fps=${FPS},scale=${W * SCALE}:${H * SCALE}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18');
  if (audio) args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  args.push('-movflags', '+faststart', outFile);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  console.log('完成：' + path.resolve(outFile));
  ws.close(); await cleanup(); process.exit(0);
})().catch(async e => { console.error('失敗：', e.message || e); await cleanup(); process.exit(1); });
