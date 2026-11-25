// 紙片人遊樂園：匿名遊玩統計（Cloudflare Worker + D1）
// POST /e      收一批計數 {v:1, c:{"遊戲|事件": 次數}}，加到當天的計數器上
// GET  /api    彙總（?days=7、30、0=全部）
// GET  /       統計頁
// 不存 IP、不存裝置資料、沒有使用者編號；只有「某天某款遊戲某件事發生幾次」。
import DASH from './dashboard.html';
import GAMES from './games.json';

const ORIGINS = ['https://poyuanlife.github.io', 'http://localhost:8090'];
const G_RE = /^(_app|[a-z0-9_]{1,24})$/;
const K_RE = /^[a-z]{1,8}(:[\x20-\x7e]{1,72})?$/;
const MAX_KEYS = 120, MAX_N = 36000;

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

async function summary(url, env) {
  const days = Math.max(0, Math.min(3650, parseInt(url.searchParams.get('days') || '30', 10) || 0));
  const since = days ? new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10) : '0000';
  const [agg, daily] = await env.DB.batch([
    env.DB.prepare('SELECT g, k, SUM(n) AS n FROM c WHERE day >= ?1 GROUP BY g, k').bind(since),
    env.DB.prepare("SELECT day, SUM(n) AS n FROM c WHERE day >= ?1 AND k = 'start' GROUP BY day ORDER BY day").bind(since),
  ]);
  return Response.json({ days, since, games: GAMES, rows: agg.results, daily: daily.results }, { headers: { 'Cache-Control': 'no-store' } });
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
