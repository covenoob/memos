-- Scope folders to Home (space_id = 0) or a Space (space_id = space.id).
ALTER TABLE `folder` ADD COLUMN `space_id` INT NOT NULL DEFAULT 0 AFTER `creator_id`;
ALTER TABLE `folder` DROP INDEX `creator_id`;
ALTER TABLE `folder` ADD UNIQUE KEY `uq_folder_creator_space_name` (`creator_id`, `space_id`, `name`);
DROP INDEX `idx_folder_creator_id` ON `folder`;
CREATE INDEX `idx_folder_creator_id` ON `folder`(`creator_id`, `space_id`, `display_order`, `id`);
