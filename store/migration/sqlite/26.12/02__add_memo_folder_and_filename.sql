-- folder
CREATE TABLE folder (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL UNIQUE,
  creator_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_ts BIGINT NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_ts BIGINT NOT NULL DEFAULT (strftime('%s', 'now')),
  UNIQUE(creator_id, name)
);

CREATE INDEX idx_folder_creator_id ON folder(creator_id, display_order, id);

ALTER TABLE memo ADD COLUMN folder_id INTEGER DEFAULT NULL;
ALTER TABLE memo ADD COLUMN filename TEXT DEFAULT NULL;
CREATE INDEX idx_memo_folder_id ON memo(folder_id);
