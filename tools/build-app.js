// 把網頁檔案複製到 www/（Capacitor 要包進 Android App 的資料夾），需要時再建置 APK／AAB。
// 用法：node tools/build-app.js          只複製到 www/
//       node tools/build-app.js --apk    複製＋cap sync＋建置除錯版 APK
//       node tools/build-app.js --aab    複製＋cap sync＋建置上架用 AAB（需要簽章設定，見 android/keystore.properties）
//       加 --beta：封閉測試版（全部遊戲開放、沒有購買、有「給我們建議」按鈕；開關是 unlock.js 的 BETA_BUILD）。正式上架的 AAB 一定不要加
// 環境變數 JAVA_HOME、ANDROID_HOME 沒設時，預設用 D:\Android\jdk21、D:\Android\sdk
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'www');
// 要放進 App 的檔案（其他像 _test、tools、node_modules 都不放）
const INCLUDE = ['index.html', 'privacy.html', 'licenses.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'fonts', 'icons', 'vendor', 'sounds'];
// pose_landmarker_lite.task：鏡頭體感用（目前只在網頁版測試，App 版不開，不放進去省 5.8 MB）
const SKIP = /(^|[\\/])(README\.md|\.DS_Store|Thumbs\.db|pose_landmarker_lite\.task)$/i;

function copy(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); for (const f of fs.readdirSync(src)) copy(path.join(src, f), path.join(dst, f)); }
  else if (!SKIP.test(src)) { fs.copyFileSync(src, dst); count++; bytes += st.size; }
}
let count = 0, bytes = 0;
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
for (const f of INCLUDE) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) { console.error('找不到要放進 App 的檔案：' + f); process.exit(1); }
  copy(p, path.join(OUT, f));
}
// App 版完全不連外部網站（兒童 App 規定）：把網頁版的統計網址從安全設定拿掉（stats.js 在 App 裡本來就不送）
{
  const f = path.join(OUT, 'index.html'), s = fs.readFileSync(f, 'utf8'), t = s.replace(/ https:\/\/paper-stats\.[\w.-]+/g, '');
  if (/https?:\/\/(?!www\.w3\.org)/.test(t.match(/Content-Security-Policy[^>]*/)[0])) { console.error('App 的安全設定裡還有外部網址'); process.exit(1); }
  fs.writeFileSync(f, t);
}
// 封閉測試版：全部遊戲開放＋「給我們建議」按鈕（只改 www/ 裡的複本，原始檔永遠是關的）
{
  const f = path.join(OUT, 'js', 'unlock.js'), s = fs.readFileSync(f, 'utf8');
  if (!s.includes('const BETA_BUILD = false;')) { console.error('unlock.js 裡找不到 const BETA_BUILD = false;'); process.exit(1); }
  if (process.argv.includes('--beta')) {
    if (/const FORM = '';/.test(fs.readFileSync(path.join(OUT, 'js', 'feedback.js'), 'utf8'))) { console.error('封測版需要先在 feedback.js 填好遊戲建議表單網址（FORM）'); process.exit(1); }
    fs.writeFileSync(f, s.replace('const BETA_BUILD = false;', 'const BETA_BUILD = true;'));
    console.log('★ 封閉測試版：全部遊戲開放、有「給我們建議」按鈕（正式上架前要用不加 --beta 的版本）');
  }
}
console.log(`www/：${count} 個檔案，${(bytes / 1048576).toFixed(1)} MB`);

const mode = process.argv.includes('--aab') ? 'aab' : process.argv.includes('--apk') ? 'apk' : '';
if (!mode) process.exit(0);
const env = { ...process.env };
env.JAVA_HOME = env.JAVA_HOME_21 || (fs.existsSync('D:\\Android\\jdk21') ? 'D:\\Android\\jdk21' : env.JAVA_HOME);
env.ANDROID_HOME = env.ANDROID_HOME || 'D:\\Android\\sdk'; env.ANDROID_SDK_ROOT = env.ANDROID_HOME;
const PK = Object.keys(env).find(k => k.toUpperCase() === 'PATH') || 'PATH'; // Windows 是 Path
env[PK] = path.join(env.JAVA_HOME, 'bin') + path.delimiter + env[PK];
const run = (cmd, cwd = ROOT) => { console.log('> ' + cmd); execSync(cmd, { cwd, env, stdio: 'inherit' }); };
run('npx cap sync android');
const gw = '"' + path.join(ROOT, 'android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew') + '"';
run(`${gw} ${mode === 'apk' ? 'assembleDebug' : 'bundleRelease'} --console=plain`, path.join(ROOT, 'android'));
const out = mode === 'apk' ? 'android/app/build/outputs/apk/debug/app-debug.apk' : 'android/app/build/outputs/bundle/release/app-release.aab';
console.log('完成：' + path.join(ROOT, out));
