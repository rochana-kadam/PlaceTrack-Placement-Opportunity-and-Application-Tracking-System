-- PlaceTrack Baseline Shared Schema (MySQL 8+ / InnoDB).
-- Run this FIRST on a brand-new empty `placetrack` database before applying:
--   1. backend/migrations/001_student_module.sql
--   2. backend/migrations/002_coordinator_module.sql
-- Uses CREATE TABLE IF NOT EXISTS with signed INT primary keys to match all
-- SQLAlchemy models and additive migrations safely without dropping data.

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'student',
  contact_number VARCHAR(40) NOT NULL DEFAULT '',
  institution VARCHAR(180) NOT NULL DEFAULT 'PlaceTrack College',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  deletion_requested TINYINT(1) NOT NULL DEFAULT 0,
  notification_preferences JSON NOT NULL,
  admin_preferences JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_users_email UNIQUE (email),
  INDEX ix_users_id (id),
  INDEX ix_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_profiles (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  student_code VARCHAR(30) NOT NULL,
  course VARCHAR(50) NOT NULL,
  academic_year VARCHAR(30) NOT NULL DEFAULT '2026–2027',
  current_semester VARCHAR(40) NOT NULL DEFAULT 'Semester 1',
  tenth_school VARCHAR(150) NOT NULL DEFAULT '',
  tenth_pct DOUBLE NOT NULL DEFAULT 0.0,
  twelfth_college VARCHAR(150) NOT NULL DEFAULT '',
  twelfth_pct DOUBLE NOT NULL DEFAULT 0.0,
  grad_college VARCHAR(150) NOT NULL DEFAULT '',
  grad_pct DOUBLE NOT NULL DEFAULT 0.0,
  backlogs INT NOT NULL DEFAULT 0,
  skills JSON NOT NULL,
  resume_filename VARCHAR(200) NOT NULL DEFAULT '',
  is_eligible TINYINT(1) NOT NULL DEFAULT 1,
  placement_status VARCHAR(30) NOT NULL DEFAULT 'Not Placed',
  placed_company VARCHAR(150) NULL,
  placed_month VARCHAR(20) NULL,
  gender VARCHAR(30) NOT NULL DEFAULT '',
  city VARCHAR(120) NOT NULL DEFAULT '',
  linkedin_url VARCHAR(300) NOT NULL DEFAULT '',
  github_url VARCHAR(300) NOT NULL DEFAULT '',
  portfolio_url VARCHAR(300) NOT NULL DEFAULT '',
  profile_photo_storage VARCHAR(255) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_student_profiles_user UNIQUE (user_id),
  CONSTRAINT uq_student_profiles_code UNIQUE (student_code),
  CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX ix_student_profiles_id (id),
  INDEX ix_student_profiles_student_code (student_code),
  INDEX ix_student_profiles_course (course)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS companies (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  industry VARCHAR(120) NOT NULL DEFAULT 'Technology',
  website VARCHAR(255) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_companies_name UNIQUE (name),
  INDEX ix_companies_id (id),
  INDEX ix_companies_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_opportunities (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  company_id INT NOT NULL,
  company_name VARCHAR(160) NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  job_type VARCHAR(40) NOT NULL DEFAULT 'Full-time',
  work_mode VARCHAR(20) NOT NULL DEFAULT 'On-site',
  location VARCHAR(140) NOT NULL DEFAULT '',
  salary_package VARCHAR(100) NOT NULL DEFAULT '',
  deadline DATE NOT NULL,
  external_link VARCHAR(500) NULL,
  instructions TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Draft',
  min_10th_pct DOUBLE NULL,
  min_12th_pct DOUBLE NULL,
  min_grad_pct DOUBLE NULL,
  eligible_courses JSON NOT NULL,
  required_skills JSON NOT NULL,
  additional_requirements TEXT NOT NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_job_opp_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_job_opp_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX ix_job_opportunities_id (id),
  INDEX ix_job_opportunities_company_name (company_name),
  INDEX ix_job_opportunities_title (title),
  INDEX ix_job_opportunities_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campus_drives (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  company_id INT NULL,
  title VARCHAR(200) NOT NULL,
  drive_date DATE NOT NULL,
  time_label VARCHAR(40) NOT NULL DEFAULT '10:00 AM',
  location VARCHAR(160) NOT NULL DEFAULT 'Placement cell',
  activity_type VARCHAR(60) NOT NULL DEFAULT 'Drive',
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_company_drive_date UNIQUE (company_id, title, drive_date),
  CONSTRAINT fk_campus_drives_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
  CONSTRAINT fk_campus_drives_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX ix_campus_drives_id (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS applications (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  application_code VARCHAR(30) NOT NULL,
  student_id INT NOT NULL,
  job_id INT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Applied',
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_student_job_application UNIQUE (student_id, job_id),
  CONSTRAINT uq_applications_code UNIQUE (application_code),
  CONSTRAINT fk_applications_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_applications_job FOREIGN KEY (job_id) REFERENCES job_opportunities(id) ON DELETE RESTRICT,
  INDEX ix_applications_id (id),
  INDEX ix_applications_application_code (application_code),
  INDEX ix_applications_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_status_history (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  status VARCHAR(30) NOT NULL,
  remarks TEXT NOT NULL,
  changed_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_app_hist_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_app_hist_changed_by FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX ix_application_status_history_id (id),
  INDEX ix_application_status_history_app_id (application_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  category VARCHAR(60) NOT NULL,
  action_label VARCHAR(60) NULL,
  action_target VARCHAR(200) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX ix_notifications_id (id),
  INDEX ix_notifications_user_id (user_id),
  INDEX ix_notifications_category (category),
  INDEX ix_notifications_is_read (is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_id INT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id INT NULL,
  details TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX ix_audit_logs_id (id),
  INDEX ix_audit_logs_action (action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
