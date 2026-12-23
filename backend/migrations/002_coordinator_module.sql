-- PlaceTrack Coordinator Module additive migration.
-- Validates parent tables (users, student_profiles, job_opportunities, applications)
-- are InnoDB with signed INT PKs before adding Coordinator-owned tables.

DELIMITER $$
DROP PROCEDURE IF EXISTS placetrack_coordinator_migration_002$$
CREATE PROCEDURE placetrack_coordinator_migration_002()
BEGIN
  DECLARE missing_parent INT DEFAULT 0;
  DECLARE non_innodb_parent INT DEFAULT 0;

  SELECT COUNT(*) INTO missing_parent
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME IN ('users', 'student_profiles', 'job_opportunities', 'applications')
    AND TABLE_TYPE = 'BASE TABLE';
  IF missing_parent <> 4 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Migration 002 requires users, student_profiles, job_opportunities, and applications base tables.';
  END IF;

  SELECT COUNT(*) INTO non_innodb_parent
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME IN ('users', 'student_profiles', 'job_opportunities', 'applications')
    AND ENGINE <> 'InnoDB';
  IF non_innodb_parent <> 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Migration 002 requires InnoDB parent tables for foreign keys.';
  END IF;

  CREATE TABLE IF NOT EXISTS coordinator_opportunity_assignments (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    coordinator_id INT NOT NULL,
    opportunity_id INT NOT NULL,
    assigned_by INT NULL,
    assigned_at DATETIME NOT NULL,
    CONSTRAINT fk_coord_assign_user FOREIGN KEY (coordinator_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_coord_assign_job FOREIGN KEY (opportunity_id) REFERENCES job_opportunities(id) ON DELETE CASCADE,
    CONSTRAINT fk_coord_assign_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT uq_coordinator_opportunity UNIQUE (coordinator_id, opportunity_id),
    INDEX ix_coord_assign_coord (coordinator_id),
    INDEX ix_coord_assign_opp (opportunity_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS coordinator_interviews (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    interview_code VARCHAR(40) NOT NULL,
    application_id INT NOT NULL,
    coordinator_id INT NOT NULL,
    interview_round VARCHAR(60) NOT NULL,
    interview_date DATE NOT NULL,
    interview_time VARCHAR(16) NOT NULL,
    interview_mode VARCHAR(20) NOT NULL,
    meeting_link VARCHAR(500) NOT NULL DEFAULT '',
    venue VARCHAR(200) NOT NULL DEFAULT '',
    additional_instructions TEXT NOT NULL,
    interview_status VARCHAR(30) NOT NULL DEFAULT 'Scheduled',
    attendance VARCHAR(30) NOT NULL DEFAULT 'Pending',
    interview_result VARCHAR(60) NOT NULL DEFAULT 'Pending',
    remarks TEXT NOT NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    CONSTRAINT uq_coord_interview_code UNIQUE (interview_code),
    CONSTRAINT fk_coord_int_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
    CONSTRAINT fk_coord_int_user FOREIGN KEY (coordinator_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX ix_coord_int_app (application_id),
    INDEX ix_coord_int_coord (coordinator_id),
    INDEX ix_coord_int_status (interview_status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS coordinator_interview_history (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    interview_id INT NOT NULL,
    event VARCHAR(60) NOT NULL,
    details TEXT NOT NULL,
    updated_by VARCHAR(120) NOT NULL DEFAULT 'Placement Coordinator',
    snapshot JSON NOT NULL,
    updated_at DATETIME NOT NULL,
    CONSTRAINT fk_coord_int_hist_parent FOREIGN KEY (interview_id) REFERENCES coordinator_interviews(id) ON DELETE CASCADE,
    INDEX ix_coord_int_hist_id (interview_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS support_tickets (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ticket_code VARCHAR(30) NOT NULL,
    student_id INT NOT NULL,
    assigned_coordinator_id INT NULL,
    related_application_id INT NULL,
    related_opportunity_id INT NULL,
    subject VARCHAR(200) NOT NULL,
    category VARCHAR(60) NOT NULL DEFAULT 'General Queries',
    priority VARCHAR(20) NOT NULL DEFAULT 'Medium',
    description TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Open',
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    resolved_at DATETIME NULL,
    CONSTRAINT uq_support_ticket_code UNIQUE (ticket_code),
    CONSTRAINT fk_support_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_support_coord FOREIGN KEY (assigned_coordinator_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_support_app FOREIGN KEY (related_application_id) REFERENCES applications(id) ON DELETE SET NULL,
    CONSTRAINT fk_support_opp FOREIGN KEY (related_opportunity_id) REFERENCES job_opportunities(id) ON DELETE SET NULL,
    INDEX ix_support_student (student_id),
    INDEX ix_support_coord (assigned_coordinator_id),
    INDEX ix_support_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS support_ticket_messages (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    sender_user_id INT NULL,
    sender_role VARCHAR(30) NOT NULL,
    sender_name VARCHAR(120) NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME NOT NULL,
    CONSTRAINT fk_support_msg_ticket FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE,
    CONSTRAINT fk_support_msg_user FOREIGN KEY (sender_user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX ix_support_msg_ticket (ticket_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS support_ticket_history (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    action_type VARCHAR(40) NOT NULL,
    previous_status VARCHAR(30) NULL,
    new_status VARCHAR(30) NULL,
    description TEXT NOT NULL,
    performed_by_name VARCHAR(120) NOT NULL DEFAULT 'Placement Coordinator',
    performed_by_role VARCHAR(40) NOT NULL DEFAULT 'Placement Coordinator',
    created_at DATETIME NOT NULL,
    CONSTRAINT fk_support_hist_ticket FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE,
    INDEX ix_support_hist_ticket (ticket_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
END$$

CALL placetrack_coordinator_migration_002()$$
DROP PROCEDURE placetrack_coordinator_migration_002$$
DELIMITER ;
