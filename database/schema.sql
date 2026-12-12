-- ============================================================
-- PlacementPro – Campus Recruitment Management System
-- Database Schema: placementpro_db
-- Target: MySQL 8.0, InnoDB Storage Engine (3NF Normalized)
-- ============================================================


-- 1. USERS TABLE





























CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('STUDENT', 'RECRUITER', 'ADMIN') NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_email (email),
    INDEX idx_user_role (role)
) ENGINE=InnoDB;

-- 2. DEPARTMENTS TABLE
CREATE TABLE IF NOT EXISTS departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. STUDENTS TABLE
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    usn VARCHAR(30) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20),
    dob DATE,
    gender ENUM('MALE', 'FEMALE', 'OTHER'),
    address TEXT,
    profile_photo VARCHAR(255),
    department_id INT NOT NULL,
    graduation_year INT NOT NULL,
    current_semester INT NOT NULL DEFAULT 7,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_students_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
    INDEX idx_student_usn (usn),
    INDEX idx_student_grad_year (graduation_year)
) ENGINE=InnoDB;

-- 4. ACADEMIC RECORDS TABLE
CREATE TABLE IF NOT EXISTS academic_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    tenth_percentage DECIMAL(5,2) NOT NULL,
    twelfth_percentage DECIMAL(5,2),
    diploma_percentage DECIMAL(5,2),
    degree_cgpa DECIMAL(4,2) NOT NULL,
    active_backlogs INT NOT NULL DEFAULT 0,
    total_backlogs INT NOT NULL DEFAULT 0,
    verified_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_academic_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT chk_cgpa CHECK (degree_cgpa >= 0.0 AND degree_cgpa <= 10.0),
    CONSTRAINT chk_10th CHECK (tenth_percentage >= 0.0 AND tenth_percentage <= 100.0),
    CONSTRAINT chk_12th CHECK (twelfth_percentage IS NULL OR (twelfth_percentage >= 0.0 AND twelfth_percentage <= 100.0)),
    CONSTRAINT chk_diploma CHECK (diploma_percentage IS NULL OR (diploma_percentage >= 0.0 AND diploma_percentage <= 100.0)),
    CONSTRAINT chk_backlogs CHECK (active_backlogs >= 0 AND total_backlogs >= active_backlogs)
) ENGINE=InnoDB;

-- 5. SKILLS TABLE
CREATE TABLE IF NOT EXISTS skills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    category ENUM('TECHNICAL', 'SOFT_SKILL', 'TOOL', 'LANGUAGE') NOT NULL DEFAULT 'TECHNICAL',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 6. STUDENT SKILLS JUNCTION TABLE
CREATE TABLE IF NOT EXISTS student_skills (
    student_id INT NOT NULL,
    skill_id INT NOT NULL,
    proficiency_level ENUM('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT') NOT NULL DEFAULT 'INTERMEDIATE',
    PRIMARY KEY (student_id, skill_id),
    CONSTRAINT fk_ss_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_ss_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. CERTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS certifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    issuing_organization VARCHAR(150) NOT NULL,
    issue_date DATE,
    expiry_date DATE,
    credential_id VARCHAR(100),
    credential_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cert_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. RESUMES TABLE
CREATE TABLE IF NOT EXISTS resumes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    title VARCHAR(120) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    file_size INT NOT NULL,
    mime_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_resume_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. COMPANIES TABLE
CREATE TABLE IF NOT EXISTS companies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    logo VARCHAR(255),
    description TEXT,
    website VARCHAR(255),
    industry VARCHAR(100),
    location VARCHAR(120),
    official_email VARCHAR(150) NOT NULL,
    contact_phone VARCHAR(30),
    status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    rejection_reason TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_company_status (status)
) ENGINE=InnoDB;

-- 10. RECRUITERS TABLE
CREATE TABLE IF NOT EXISTS recruiters (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    company_id INT NOT NULL,
    designation VARCHAR(100) NOT NULL,
    official_phone VARCHAR(30),
    is_authorized BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_recruiter_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_recruiter_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 11. JOB POSTINGS TABLE
CREATE TABLE IF NOT EXISTS job_postings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    recruiter_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(120) NOT NULL,
    employment_type ENUM('FULL_TIME', 'INTERNSHIP', 'INTERN_TO_FTE', 'CONTRACT') NOT NULL DEFAULT 'FULL_TIME',
    min_salary DECIMAL(10,2),
    max_salary DECIMAL(10,2),
    ctc DECIMAL(10,2) NOT NULL,
    responsibilities TEXT,
    vacancies INT NOT NULL DEFAULT 1,
    application_deadline DATETIME NOT NULL,
    status ENUM('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PUBLISHED', 'PAUSED', 'CLOSED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_job_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT,
    CONSTRAINT fk_job_recruiter FOREIGN KEY (recruiter_id) REFERENCES recruiters(id) ON DELETE RESTRICT,
    INDEX idx_job_status (status),
    INDEX idx_job_deadline (application_deadline)
) ENGINE=InnoDB;

-- 12. ELIGIBILITY CRITERIA TABLE
CREATE TABLE IF NOT EXISTS eligibility_criteria (
    id INT AUTO_INCREMENT PRIMARY KEY,
    job_id INT NOT NULL UNIQUE,
    min_cgpa DECIMAL(4,2) NOT NULL DEFAULT 0.0,
    max_active_backlogs INT NOT NULL DEFAULT 0,
    max_history_backlogs INT NOT NULL DEFAULT 0,
    min_tenth_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.0,
    min_twelfth_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.0,
    graduation_year INT NOT NULL,
    other_requirements TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_elig_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. ELIGIBILITY DEPARTMENTS JUNCTION
CREATE TABLE IF NOT EXISTS eligibility_departments (
    eligibility_id INT NOT NULL,
    department_id INT NOT NULL,
    PRIMARY KEY (eligibility_id, department_id),
    CONSTRAINT fk_ed_elig FOREIGN KEY (eligibility_id) REFERENCES eligibility_criteria(id) ON DELETE CASCADE,
    CONSTRAINT fk_ed_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 14. ELIGIBILITY SKILLS JUNCTION
CREATE TABLE IF NOT EXISTS eligibility_skills (
    eligibility_id INT NOT NULL,
    skill_id INT NOT NULL,
    is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (eligibility_id, skill_id),
    CONSTRAINT fk_es_elig FOREIGN KEY (eligibility_id) REFERENCES eligibility_criteria(id) ON DELETE CASCADE,
    CONSTRAINT fk_es_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 15. PLACEMENT DRIVES TABLE
CREATE TABLE IF NOT EXISTS placement_drives (
    id INT AUTO_INCREMENT PRIMARY KEY,
    job_id INT NOT NULL UNIQUE,
    company_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    drive_date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    venue VARCHAR(255) NOT NULL,
    instructions TEXT,
    status ENUM('UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'UPCOMING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_drive_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE,
    CONSTRAINT fk_drive_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 16. APPLICATIONS TABLE
CREATE TABLE IF NOT EXISTS applications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    job_id INT NOT NULL,
    resume_id INT NOT NULL,
    status ENUM('APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'IN_PROGRESS', 'SELECTED', 'REJECTED', 'WITHDRAWN', 'OFFERED', 'OFFER_ACCEPTED', 'OFFER_DECLINED') NOT NULL DEFAULT 'APPLIED',
    rejection_reason TEXT,
    withdrawal_reason TEXT,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_job_application (student_id, job_id),
    CONSTRAINT fk_app_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
    CONSTRAINT fk_app_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE RESTRICT,
    CONSTRAINT fk_app_resume FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE RESTRICT,
    INDEX idx_app_status (status)
) ENGINE=InnoDB;

-- 17. RECRUITMENT ROUNDS TABLE
CREATE TABLE IF NOT EXISTS recruitment_rounds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    drive_id INT NOT NULL,
    round_number INT NOT NULL,
    name VARCHAR(120) NOT NULL,
    round_type ENUM('APTITUDE', 'CODING', 'TECHNICAL_ASSESSMENT', 'GROUP_DISCUSSION', 'TECHNICAL_INTERVIEW', 'MANAGERIAL_INTERVIEW', 'HR_INTERVIEW', 'FINAL_SELECTION', 'CUSTOM') NOT NULL,
    description TEXT,
    round_date DATE,
    start_time TIME,
    end_time TIME,
    venue_or_link VARCHAR(255),
    max_marks DECIMAL(5,2) DEFAULT 100.0,
    qualifying_marks DECIMAL(5,2) DEFAULT 40.0,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_drive_round_num (drive_id, round_number),
    CONSTRAINT fk_round_drive FOREIGN KEY (drive_id) REFERENCES placement_drives(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 18. ROUND CANDIDATES TABLE
CREATE TABLE IF NOT EXISTS round_candidates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    round_id INT NOT NULL,
    application_id INT NOT NULL,
    status ENUM('INVITED', 'ATTENDED', 'ABSENT', 'EVALUATED', 'SHORTLISTED', 'REJECTED') NOT NULL DEFAULT 'INVITED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_round_app (round_id, application_id),
    CONSTRAINT fk_rc_round FOREIGN KEY (round_id) REFERENCES recruitment_rounds(id) ON DELETE CASCADE,
    CONSTRAINT fk_rc_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 19. ROUND RESULTS TABLE
CREATE TABLE IF NOT EXISTS round_results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    round_candidate_id INT NOT NULL UNIQUE,
    round_id INT NOT NULL,
    application_id INT NOT NULL,
    marks_obtained DECIMAL(5,2),
    is_qualified BOOLEAN NOT NULL DEFAULT FALSE,
    feedback TEXT,
    technical_score DECIMAL(5,2),
    communication_score DECIMAL(5,2),
    decision_remarks TEXT,
    evaluated_by INT,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    evaluated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_rr_candidate FOREIGN KEY (round_candidate_id) REFERENCES round_candidates(id) ON DELETE CASCADE,
    CONSTRAINT fk_rr_round FOREIGN KEY (round_id) REFERENCES recruitment_rounds(id) ON DELETE CASCADE,
    CONSTRAINT fk_rr_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
    CONSTRAINT fk_rr_evaluator FOREIGN KEY (evaluated_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_result_published (is_published)
) ENGINE=InnoDB;

-- 20. INTERVIEWERS TABLE
CREATE TABLE IF NOT EXISTS interviewers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL,
    designation VARCHAR(100),
    phone VARCHAR(30),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_interviewer_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 21. INTERVIEW SCHEDULES TABLE
CREATE TABLE IF NOT EXISTS interview_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    round_id INT NOT NULL,
    application_id INT NOT NULL,
    interviewer_id INT,
    scheduled_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    mode ENUM('ONLINE', 'OFFLINE') NOT NULL DEFAULT 'ONLINE',
    meeting_link VARCHAR(255),
    venue VARCHAR(255),
    status ENUM('SCHEDULED', 'COMPLETED', 'RESCHEDULED', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
    attendance ENUM('PENDING', 'PRESENT', 'ABSENT') NOT NULL DEFAULT 'PENDING',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_is_round FOREIGN KEY (round_id) REFERENCES recruitment_rounds(id) ON DELETE CASCADE,
    CONSTRAINT fk_is_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
    CONSTRAINT fk_is_interviewer FOREIGN KEY (interviewer_id) REFERENCES interviewers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 22. OFFERS TABLE
CREATE TABLE IF NOT EXISTS offers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    application_id INT NOT NULL UNIQUE,
    student_id INT NOT NULL,
    job_id INT NOT NULL,
    company_id INT NOT NULL,
    designation VARCHAR(150) NOT NULL,
    ctc DECIMAL(10,2) NOT NULL,
    salary_breakdown JSON,
    offer_letter_path VARCHAR(255),
    issue_date DATE NOT NULL,
    acceptance_deadline DATE NOT NULL,
    status ENUM('DRAFT', 'ISSUED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'REVOKED') NOT NULL DEFAULT 'DRAFT',
    decision_timestamp DATETIME,
    decision_remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_offer_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE RESTRICT,
    CONSTRAINT fk_offer_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
    CONSTRAINT fk_offer_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE RESTRICT,
    CONSTRAINT fk_offer_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT,
    INDEX idx_offer_status (status)
) ENGINE=InnoDB;

-- 23. OFFER HISTORY AUDIT TABLE
CREATE TABLE IF NOT EXISTS offer_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    offer_id INT NOT NULL,
    previous_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    remarks TEXT,
    changed_by INT,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_oh_offer FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
    CONSTRAINT fk_oh_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 24. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('INFO', 'SUCCESS', 'WARNING', 'ALERT', 'APPLICATION', 'ROUND', 'INTERVIEW', 'OFFER') NOT NULL DEFAULT 'INFO',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    link VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notif_user_read (user_id, is_read)
) ENGINE=InnoDB;

-- 25. ANNOUNCEMENTS TABLE
CREATE TABLE IF NOT EXISTS announcements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    target_role ENUM('ALL', 'STUDENT', 'RECRUITER') NOT NULL DEFAULT 'ALL',
    author_id INT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ann_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 26. AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    user_role VARCHAR(30),
    action VARCHAR(100) NOT NULL,
    entity VARCHAR(80) NOT NULL,
    entity_id INT,
    details JSON,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_entity (entity, entity_id),
    INDEX idx_audit_action (action)
) ENGINE=InnoDB;

-- 27. PLACEMENT POLICIES TABLE
CREATE TABLE IF NOT EXISTS placement_policies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    policy_key VARCHAR(80) NOT NULL UNIQUE,
    policy_name VARCHAR(150) NOT NULL,
    policy_value VARCHAR(255) NOT NULL,
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 28. PASSWORD RESET TOKENS
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token VARCHAR(255) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 29. REFRESH TOKENS TABLE
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token VARCHAR(255) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
