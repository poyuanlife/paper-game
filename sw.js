// 離線快取（PWA）
//  - 遊戲本身的檔案：先拿網路上最新的，沒網路才用存起來的（更新後馬上看得到）
//  - 去背工具（vendor/）：用到時才下載，存起來就一直用（檔案很大、不會變）
//  - App 不連任何外部網站（兒童 App 規定）
// 新增檔案時記得加進 SHELL，並把 VERSION 加一。
'use strict';
const VERSION = 'paper-v41';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/store.js', 'js/stats.js', 'js/bgm.js', 'js/cutout.js', 'js/puppet.js', 'js/pet.js', 'js/main.js', 'js/unlock.js', 'js/feedback.js', 'js/kidkit.js', 'js/music.js', 'js/tilt.js', 'js/maker.js',
  'js/games/runner.js', 'js/games/catch.js', 'js/games/fly.js', 'js/games/boxing.js',
  'js/games/stack.js', 'js/games/launch.js', 'js/games/dance.js', 'js/games/bubble.js', 'js/games/peek.js', 'js/games/memory.js',
  'js/games/balloon.js', 'js/games/count.js', 'js/games/piano.js', 'js/games/fishing.js', 'js/games/garden.js', 'js/games/dots.js', 'js/games/coloring.js', 'js/games/puzzle.js', 'js/games/feed.js', 'js/games/shapes.js',
  'js/games/drum.js', 'js/games/eggs.js', 'js/games/bath.js', 'js/games/crossing.js', 'js/games/size.js', 'js/games/animals.js', 'js/games/sort.js', 'js/games/paint.js', 'js/games/flashlight.js', 'js/games/inflate.js', 'js/games/basket.js', 'js/games/keepup.js', 'js/games/darts.js', 'js/games/bricks.js', 'js/games/snake.js', 'js/games/space.js', 'js/games/bowling.js', 'js/games/ski.js', 'js/games/baseball.js', 'js/games/mathrush.js',
  'js/games/marble.js', 'js/games/maze.js', 'js/games/tightrope.js', 'js/games/tiltcar.js', 'js/games/tiltcatch.js',
  'js/games/tiltrun.js', 'js/games/tiltroam.js', 'js/games/tiltball.js', 'js/games/tiltmisc.js', 'js/games/shake.js', 'js/games/board.js', 'js/games/puzzles.js', 'js/games/kidquiz.js', 'js/games/nightmarket.js', 'js/games/timing.js', 'js/games/create.js', 'js/games/tiltpack2.js', 'js/games/tiltphys.js', 'js/games/shake2.js', 'js/games/kidquiz2.js', 'js/games/kidplay.js', 'js/games/brain.js', 'js/games/skill.js', 'js/i18n.js', 'js/games/tilt3.js', 'js/games/motion3.js', 'js/games/kid3.js', 'js/games/puzzle3.js', 'js/games/board3.js', 'js/games/motion4.js', 'js/games/kid4.js', 'js/games/brain4.js', 'js/games/music1.js', 'js/games/music2.js', 'js/games/music3.js', 'js/games/music4.js', 'js/games/music5.js', 'js/motion.js', 'js/games/camgames.js',
  // 樂器錄音（約 200 KB，離線也要有）
  'sounds/piano_60.mp3', 'sounds/piano_72.mp3', 'sounds/xylo_84.mp3', 'sounds/xylo_91.mp3', 'sounds/guitar_60.mp3', 'sounds/guitar_72.mp3',
  'sounds/violin_60.mp3', 'sounds/violin_72.mp3', 'sounds/ocarina_72.mp3', 'sounds/ocarina_84.mp3', 'sounds/glock_91.mp3', 'sounds/glock_96.mp3',
  'sounds/trumpet_60.mp3', 'sounds/trumpet_72.mp3', 'sounds/bottle_72.mp3', 'sounds/bottle_84.mp3', 'sounds/accordion_60.mp3', 'sounds/accordion_72.mp3', 'sounds/harp_60.mp3', 'sounds/harp_72.mp3', 'sounds/harp_84.mp3', 'sounds/musicbox_72.mp3', 'sounds/musicbox_84.mp3', 'sounds/cello_48.mp3', 'sounds/cello_60.mp3', 'sounds/choir_60.mp3', 'sounds/choir_72.mp3', 'sounds/fx_bird.mp3', 'sounds/fx_sea.mp3', 'sounds/fx_phone.mp3', 'sounds/fx_heli.mp3', 'sounds/fx_clap.mp3',
  'fonts/NotoSansTC.woff2', 'fonts/NotoSansJP.woff2', 'privacy.html', 'licenses.html',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'paper-vendor').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.includes('/_test/')) return;
  if (url.pathname.includes('/vendor/')) {
    e.respondWith(caches.open('paper-vendor').then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone()).catch(() => {});
      return res;
    }));
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) c.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' && await c.match('index.html')) || Response.error();
    }
  })());
});
