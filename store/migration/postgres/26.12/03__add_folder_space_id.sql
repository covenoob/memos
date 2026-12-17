-- Scope folders to Home (space_id = 0) or a Space (space_id = space.id).
ALTER TABLE folder ADD COLUMN space_id INTEGER NOT NULL DEFAULT 0;
ALTER TABLE folder DROP CONSTRAINT IF EXISTS folder_creator_id_name_key;
ALTER TABLE folder ADD CONSTRAINT folder_creator_id_space_id_name_key UNIQUE (creator_id, space_id, name);
DROP INDEX IF EXISTS idx_folder_creator_id;
CREATE INDEX idx_folder_creator_id ON folder(creator_id, space_id, display_order, id);
