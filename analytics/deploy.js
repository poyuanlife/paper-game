// 更新統計小程式：node analytics/deploy.js
// 1. 從 js/games/*.js 整理遊戲清單（代號、名稱、圖示、寶寶、體感）給統計頁用
// 2. 建資料表（已經有就跳過）  3. 上傳到 Cloudflare
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), DIR = __dirname;

const games = {};
for (const f of fs.readdirSync(path.join(ROOT, 'js/games')).filter(f => f.endsWith('.js'))) {
  const src = fs.readFileSync(path.join(ROOT, 'js/games', f), 'utf8');
  // 每款遊戲都從一行「  id: '…'」開始；前一行是 registerGame({ 或寶寶遊戲的 KidQuiz({ 之類
  const parts = src.split(/^(?=  id: ')/m);
  for (let i = 1; i < parts.length; i++) {
    const head = parts[i].slice(0, 1500), m = s => (head.match(new RegExp(`\\b${s}:\\s*'([^']*)'`)) || [])[1];
    const wrapper = (parts[i - 1].match(/(\w+)\(\{\s*$/) || [])[1] || '';
    const id = m('id'); if (!id) continue;
    const def = { KidQuiz: { kid: true }, TiltRoam: { tilt: true }, TiltRun: { tilt: true }, ShakeGame: { tilt: true } }[wrapper] || {};   // 包裝函式預設的旗標
    games[id] = { name: m('name') || id, icon: m('icon') || '', kid: def.kid || /\bkid:\s*true/.test(head), tilt: def.tilt || /\btilt:\s*true/.test(head) };
    // 有難度按鈕的遊戲：簡單（_e）、困難（_h）在統計頁分開成另一列
    const levels = +((head.match(/\blevels:\s*(\d)/) || [])[1] || 0);
    if (levels >= 2) games[id + '_e'] = { ...games[id], name: games[id].name + '（簡單）' };
    if (levels >= 3) games[id + '_h'] = { ...games[id], name: games[id].name + '（困難）' };
  }
}
fs.writeFileSync(path.join(DIR, 'src/games.json'), JSON.stringify(games));
console.log(`遊戲清單：${Object.keys(games).length} 款`);

const run = cmd => execSync(cmd, { cwd: DIR, stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
run('npx --yes wrangler@4 d1 execute paper-stats --remote --file schema.sql');
run('npx --yes wrangler@4 deploy');
