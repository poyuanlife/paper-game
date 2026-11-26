// 紙片人遊樂園：匿名遊玩統計（Cloudflare Worker + D1）
// POST /e      收一批計數 {v:1, c:{"遊戲|事件": 次數}}，加到當天的計數器上
// POST /m      收一則留言 {v:1, g:"遊戲代號", lang:"zh", t:"留言"}
// GET  /api    彙總＋留言（?days=7、30、0=全部）
// GET  /       統計頁
// 不存 IP、不存裝置資料、沒有使用者編號；只有「某天某款遊戲某件事發生幾次」。
import DASH from './dashboard.html';
import GAMES from './games.json';

const ORIGINS = ['https://poyuanlife.github.io', 'http://localhost:8090'];
const G_RE = /^(_app|[a-z0-9_]{1,24})$/;
const K_RE = /^[a-z]{1,8}(:[\x20-\x7e]{1,72})?$/;
const MAX_KEYS = 120, MAX_N = 36000;
const MSG_LEN = 200, MSG_PER_DAY = 300;   // 一則最多 200 字；一天最多收 300 則（防止被大量亂送）
const LANG_RE = /^(zh|en|ja|vi|id|ms)$/;

// 留言可能是小朋友寫的：把看起來像電話、身分證、email、網址的部分遮掉再存
function scrub(t) {
  return String(t).replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/https?:\/\/\S+|www\.\S+/gi, '[網址]')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/[A-Za-z]?[\d０-９][\d０-９\s\-()（）.]{4,}[\d０-９]/g, m => (m.replace(/[^\d０-９]/g, '').length >= 6 ? '[數字]' : m))
    .replace(/\s+/g, ' ').trim().slice(0, MSG_LEN);
}

const cors = origin => ({
  'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  Vary: 'Origin',
});

async function collect(req, env) {
  const origin = req.headers.get('Origin') || '';
  if (!ORIGINS.includes(origin)) return new Response(null, { status: 403 });
  const text = await req.text();
  if (text.length > 16000) return new Response(null, { status: 413, headers: cors(origin) });
  let body; try { body = JSON.parse(text); } catch (e) { return new Response(null, { status: 400, headers: cors(origin) }); }
  if (!body || body.v !== 1 || typeof body.c !== 'object') return new Response(null, { status: 400, headers: cors(origin) });
  const day = new Date().toISOString().slice(0, 10);
  const stmt = env.DB.prepare('INSERT INTO c (day, g, k, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (day, g, k) DO UPDATE SET n = n + excluded.n');
  const rows = [];
  for (const [key, n] of Object.entries(body.c).slice(0, MAX_KEYS)) {
    const i = key.indexOf('|'), g = key.slice(0, i), k = key.slice(i + 1);
    if (i < 0 || !G_RE.test(g) || !K_RE.test(k) || !Number.isInteger(n) || n < 1) continue;
    rows.push(stmt.bind(day, g, k, Math.min(n, MAX_N)));
  }
  if (rows.length) await env.DB.batch(rows);
  return new Response(null, { status: 204, headers: cors(origin) });
}

async function message(req, env) {
  const origin = req.headers.get('Origin') || '';
  if (!ORIGINS.includes(origin)) return new Response(null, { status: 403 });
  const text = await req.text();
  if (text.length > 4000) return new Response(null, { status: 413, headers: cors(origin) });
  let b; try { b = JSON.parse(text); } catch (e) { return new Response(null, { status: 400, headers: cors(origin) }); }
  if (!b || b.v !== 1 || typeof b.g !== 'string' || !G_RE.test(b.g) || typeof b.t !== 'string') return new Response(null, { status: 400, headers: cors(origin) });
  const t = scrub(b.t), lang = LANG_RE.test(b.lang) ? b.lang : 'zh', day = new Date().toISOString().slice(0, 10);
  if (!t) return new Response(null, { status: 400, headers: cors(origin) });
  const cnt = await env.DB.prepare('SELECT COUNT(*) AS n FROM m WHERE day = ?1').bind(day).first('n');
  if (cnt >= MSG_PER_DAY) return new Response(null, { status: 429, headers: cors(origin) });
  await env.DB.prepare('INSERT INTO m (day, g, lang, t) VALUES (?1, ?2, ?3, ?4)').bind(day, b.g, lang, t).run();
  return new Response(null, { status: 204, headers: cors(origin) });
}

async function summary(url, env) {
  const days = Math.max(0, Math.min(3650, parseInt(url.searchParams.get('days') || '30', 10) || 0));
  const since = days ? new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10) : '0000';
  const [agg, daily, msgs] = await env.DB.batch([
    env.DB.prepare('SELECT g, k, SUM(n) AS n FROM c WHERE day >= ?1 GROUP BY g, k').bind(since),
    env.DB.prepare("SELECT day, SUM(n) AS n FROM c WHERE day >= ?1 AND k = 'start' GROUP BY day ORDER BY day").bind(since),
    env.DB.prepare('SELECT id, day, g, lang, t FROM m WHERE day >= ?1 ORDER BY id DESC LIMIT 500').bind(since),
  ]);
  return Response.json({ days, since, games: GAMES, rows: agg.results, daily: daily.results, msgs: msgs.results }, { headers: { 'Cache-Control': 'no-store' } });
}

// 比對密碼：先各自雜湊再比，避免從回應時間猜出密碼
async function same(a, b) {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req.headers.get('Origin') || '') });
    if (url.pathname === '/e' && req.method === 'POST') return collect(req, env);
    if (url.pathname === '/m' && req.method === 'POST') return message(req, env);
    if (url.pathname === '/api') {
      // 統計數字要密碼才能看（密碼存在 Cloudflare 的 secret READ_KEY，不在程式碼裡）
      if (!env.READ_KEY) return new Response('READ_KEY not set', { status: 503 });
      if (!(await same(req.headers.get('X-Key') || '', env.READ_KEY))) { await new Promise(r => setTimeout(r, 800)); return new Response('Unauthorized', { status: 401 }); }
      return summary(url, env);
    }
    if (url.pathname === '/') return new Response(DASH, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    return new Response('Not found', { status: 404 });
  },
};
