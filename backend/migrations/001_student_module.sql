-- PlaceTrack Student Module additive migration.
-- Run with the MySQL command-line client on a verified clone first.
-- This file intentionally does NOT create or alter shared TPO tables other than
-- adding absent student-owned profile columns. It validates shared parent IDs
-- before using INT children, matching this repository's SQLAlchemy Integer FKs.
-- MySQL DDL implicitly commits; this is rerunnable after successful completion,
-- but a failed partial run must be inspected before rerunning.

DELIMITER $$
DROP PROCEDURE IF EXISTS placetrack_student_migration_001$$
CREATE PROCEDURE placetrack_student_migration_001()
BEGIN
  DECLARE profile_id_type VARCHAR(64) DEFAULT NULL;
  DECLARE opportunity_id_type VARCHAR(64) DEFAULT NULL;
  DECLARE missing_parent INT DEFAULT 0;
  DECLARE non_innodb_parent INT DEFAULT 0;

  SELECT COUNT(*) INTO missing_parent
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME IN ('student_profiles', 'job_opportunities')
    AND TABLE_TYPE = 'BASE TABLE';
  IF missing_parent <> 2 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Migration 001 requires existing student_profiles and job_opportunities base tables; no shared tables were created.';
  END IF;

  SELECT COUNT(*) INTO non_innodb_parent
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME IN ('student_profiles', 'job_opportunities')
    AND ENGINE <> 'InnoDB';
  IF non_innodb_parent <> 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Migration 001 requires InnoDB parent tables so student foreign keys are enforced.';
  END IF;

  SELECT COLUMN_TYPE INTO profile_id_type
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'student_profiles' AND COLUMN_NAME = 'id';
  SELECT COLUMN_TYPE INTO opportunity_id_type
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'job_opportunities' AND COLUMN_NAME = 'id';

  IF profile_id_type IS NULL OR LOWER(profile_id_type) <> 'int' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'student_profiles.id must be signed INT to match the checked-in SQLAlchemy Integer FK models; inspect actual TPO schema and coordinate a model/migration change.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='student_profiles' AND COLUMN_NAME='id' AND COLUMN_KEY='PRI') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'student_profiles.id is not a primary key; inspect and coordinate with the TPO schema owner.';
  END IF;
  IF opportunity_id_type IS NULL OR LOWER(opportunity_id_type) <> 'int' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'job_opportunities.id must be signed INT to match the checked-in SQLAlchemy Integer FK models; inspect actual TPO schema and coordinate a model/migration change.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='job_opportunities' AND COLUMN_NAME='id' AND COLUMN_KEY='PRI') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'job_opportunities.id is not a primary key; inspect and coordinate with the TPO schema owner.';
  END IF;

  -- Conditional column adds make a completed migration safe to rerun.
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='student_profiles' AND COLUMN_NAME='gender') THEN
    ALTER TABLE student_profiles ADD COLUMN gender VARCHAR(30) NOT NULL DEFAULT '';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='student_profiles' AND COLUMN_NAME='city') THEN
    ALTER TABLE student_profiles ADD COLUMN city VARCHAR(120) NOT NULL DEFAULT '';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='student_profiles' AND COLUMN_NAME='linkedin_url') THEN
    ALTER TABLE student_profiles ADD COLUMN linkedin_url VARCHAR(300) NOT NULL DEFAULT '';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='student_profiles' AND COLUMN_NAME='github_url') THEN
    ALTER TABLE student_profiles ADD COLUMN github_url VARCHAR(300) NOT NULL DEFAULT '';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='student_profiles' AND COLUMN_NAME='portfolio_url') THEN
    ALTER TABLE student_profiles ADD COLUMN portfolio_url VARCHAR(300) NOT NULL DEFAULT '';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='student_profiles' AND COLUMN_NAME='profile_photo_storage') THEN
    ALTER TABLE student_profiles ADD COLUMN profile_photo_storage VARCHAR(255) NOT NULL DEFAULT '';
  END IF;

  CREATE TABLE IF NOT EXISTS student_skills (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    skill_name VARCHAR(100) NOT NULL,
    category VARCHAR(40) NOT NULL DEFAULT 'Other',
    CONSTRAINT fk_student_skills_profile FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT uq_student_skill UNIQUE (student_id, category, skill_name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS student_academic_details (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    details JSON NOT NULL,
    CONSTRAINT fk_student_academic_details_profile FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT uq_student_academic_owner UNIQUE (student_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS student_certifications (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    name VARCHAR(180) NOT NULL,
    issuer VARCHAR(180) NOT NULL DEFAULT '',
    issue_date DATE NULL,
    expiry_date DATE NULL,
    credential_url VARCHAR(500) NOT NULL DEFAULT '',
    CONSTRAINT fk_student_certifications_profile FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX ix_student_certifications_student_id (student_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS student_projects (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    name VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    technologies VARCHAR(500) NOT NULL DEFAULT '',
    project_url VARCHAR(500) NOT NULL DEFAULT '',
    CONSTRAINT fk_student_projects_profile FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX ix_student_projects_student_id (student_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS student_saved_opportunities (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    opportunity_id INT NOT NULL,
    CONSTRAINT fk_student_saved_profile FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_saved_opportunity FOREIGN KEY (opportunity_id) REFERENCES job_opportunities(id) ON DELETE CASCADE,
    CONSTRAINT uq_student_saved_opportunity UNIQUE (student_id, opportunity_id),
    INDEX ix_student_saved_opportunities_opportunity_id (opportunity_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS student_resumes (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    file_name VARCHAR(200) NOT NULL,
    storage_name VARCHAR(255) NOT NULL,
    uploaded_at DATETIME NOT NULL,
    CONSTRAINT fk_student_resumes_profile FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT uq_student_resume_owner UNIQUE (student_id),
    CONSTRAINT uq_student_resume_storage UNIQUE (storage_name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
END$$

CALL placetrack_student_migration_001()$$
DROP PROCEDURE placetrack_student_migration_001$$
DELIMITER ;
