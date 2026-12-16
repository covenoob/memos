-- folder
CREATE TABLE `folder` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `uid` VARCHAR(256) NOT NULL UNIQUE,
  `creator_id` INT NOT NULL,
  `name` VARCHAR(256) NOT NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `created_ts` BIGINT NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  `updated_ts` BIGINT NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  UNIQUE(`creator_id`, `name`)
);

CREATE INDEX `idx_folder_creator_id` ON `folder`(`creator_id`, `display_order`, `id`);

ALTER TABLE `memo` ADD COLUMN `folder_id` INT DEFAULT NULL;
ALTER TABLE `memo` ADD COLUMN `filename` VARCHAR(512) DEFAULT NULL;
CREATE INDEX `idx_memo_folder_id` ON `memo`(`folder_id`);
