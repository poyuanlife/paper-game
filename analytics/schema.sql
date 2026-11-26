-- 匿名遊玩統計：只存「每天、每款遊戲、每種事件」的次數，不存任何個人或裝置資料
CREATE TABLE IF NOT EXISTS c (
  day TEXT NOT NULL,      -- 日期（UTC），例如 2026-11-25
  g   TEXT NOT NULL,      -- 遊戲代號；_app 是整個 App 的統計
  k   TEXT NOT NULL,      -- 事件，例如 start、over、ot:<30、fps:<25、err:...
  n   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, g, k)
) WITHOUT ROWID;

-- 玩家留言（意見回饋）：只存日期、遊戲代號、語言、留言內容；不存 IP、裝置或任何使用者編號
CREATE TABLE IF NOT EXISTS m (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  day  TEXT NOT NULL,     -- 日期（UTC）
  g    TEXT NOT NULL,     -- 遊戲代號；_app 是首頁的整體意見
  lang TEXT NOT NULL,
  t    TEXT NOT NULL      -- 留言（最多 200 字；長串數字、email 會先遮掉）
);
CREATE INDEX IF NOT EXISTS m_day ON m (day);
