-- PlaceTrack additive migration 004: Admin role invitations & staff profiles.
-- Non-destructive and idempotent. Does NOT alter or drop any existing table.
-- Do NOT execute automatically against a shared database without review/backup.

DELIMITER $$
DROP PROCEDURE IF EXISTS placetrack_migration_004$$
CREATE PROCEDURE placetrack_migration_004()
BEGIN
  DECLARE missing_parent INT DEFAULT 0;
  DECLARE non_innodb_parent INT DEFAULT 0;

  SELECT COUNT(*) INTO missing_parent
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND TABLE_TYPE = 'BASE TABLE';
  IF missing_parent <> 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Migration 004 requires existing users base table.';
  END IF;

  SELECT COUNT(*) INTO non_innodb_parent
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND ENGINE <> 'InnoDB';
  IF non_innodb_parent <> 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Migration 004 requires InnoDB users table for foreign keys.';
  END IF;

  CREATE TABLE IF NOT EXISTS role_invites (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(180) NOT NULL,
    target_role VARCHAR(30) NOT NULL,
    department VARCHAR(160) NOT NULL DEFAULT '',
    token_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    revoked_at DATETIME NULL,
    created_by INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_role_invites_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_role_invites_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX ix_role_invites_id (id),
    INDEX ix_role_invites_email (email),
    INDEX ix_role_invites_target_role (target_role),
    INDEX ix_role_invites_expires_at (expires_at),
    INDEX ix_role_invites_created_by (created_by)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

  CREATE TABLE IF NOT EXISTS staff_profiles (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    staff_code VARCHAR(30) NOT NULL,
    department VARCHAR(160) NOT NULL DEFAULT '',
    invited_by INT NULL,
    approved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_staff_profiles_user UNIQUE (user_id),
    CONSTRAINT uq_staff_profiles_code UNIQUE (staff_code),
    CONSTRAINT fk_staff_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_staff_profiles_invited_by FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX ix_staff_profiles_id (id),
    INDEX ix_staff_profiles_staff_code (staff_code),
    INDEX ix_staff_profiles_invited_by (invited_by)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
END$$

CALL placetrack_migration_004()$$
DROP PROCEDURE placetrack_migration_004$$
DELIMITER ;
