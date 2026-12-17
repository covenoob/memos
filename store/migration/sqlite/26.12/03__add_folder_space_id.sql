-- Scope folders to Home (space_id = 0) or a Space (space_id = space.id).
CREATE TABLE folder_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL UNIQUE,
  creator_id INTEGER NOT NULL,
  space_id INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_ts BIGINT NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_ts BIGINT NOT NULL DEFAULT (strftime('%s', 'now')),
  UNIQUE(creator_id, space_id, name)
);

INSERT INTO folder_new (id, uid, creator_id, space_id, name, display_order, created_ts, updated_ts)
SELECT id, uid, creator_id, 0, name, display_order, created_ts, updated_ts FROM folder;

DROP TABLE folder;
ALTER TABLE folder_new RENAME TO folder;
CREATE INDEX idx_folder_creator_id ON folder(creator_id, space_id, display_order, id);
