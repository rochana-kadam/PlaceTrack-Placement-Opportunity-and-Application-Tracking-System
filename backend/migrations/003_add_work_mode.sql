-- PlaceTrack additive migration 003: add work_mode to job_opportunities.
-- Idempotent and safe to run on existing MySQL 8+ databases.

DELIMITER $$
DROP PROCEDURE IF EXISTS placetrack_migration_003$$
CREATE PROCEDURE placetrack_migration_003()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'job_opportunities'
      AND COLUMN_NAME = 'work_mode'
  ) THEN
    ALTER TABLE job_opportunities
      ADD COLUMN work_mode VARCHAR(20) NOT NULL DEFAULT 'On-site' AFTER job_type;
  END IF;
END$$

CALL placetrack_migration_003()$$
DROP PROCEDURE placetrack_migration_003$$
DELIMITER ;
