-- 匿名遊玩統計：只存「每天、每款遊戲、每種事件」的次數，不存任何個人或裝置資料
CREATE TABLE IF NOT EXISTS c (
  day TEXT NOT NULL,      -- 日期（UTC），例如 2026-11-25
  g   TEXT NOT NULL,      -- 遊戲代號；_app 是整個 App 的統計
  k   TEXT NOT NULL,      -- 事件，例如 start、over、ot:<30、fps:<25、err:...
  n   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, g, k)
) WITHOUT ROWID;
