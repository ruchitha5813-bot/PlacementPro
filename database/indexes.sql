-- Additive indexes for TiDB Cloud. CREATE INDEX IF NOT EXISTS is safe to rerun.

CREATE INDEX IF NOT EXISTS idx_users_active_role ON users (is_active, role);
CREATE INDEX IF NOT EXISTS idx_students_dept_grad ON students (department_id, graduation_year);
CREATE INDEX IF NOT EXISTS idx_students_verified ON students (is_verified);
CREATE INDEX IF NOT EXISTS idx_academic_cgpa ON academic_records (degree_cgpa);
CREATE INDEX IF NOT EXISTS idx_academic_backlogs ON academic_records (active_backlogs);
CREATE INDEX IF NOT EXISTS idx_companies_industry ON companies (industry);
CREATE INDEX IF NOT EXISTS idx_companies_active_status ON companies (is_active, status);
CREATE INDEX IF NOT EXISTS idx_jobs_company_status ON job_postings (company_id, status);
CREATE INDEX IF NOT EXISTS idx_jobs_ctc ON job_postings (ctc);
CREATE INDEX IF NOT EXISTS idx_jobs_deadline_status ON job_postings (application_deadline, status);
CREATE INDEX IF NOT EXISTS idx_apps_job_status ON applications (job_id, status);
CREATE INDEX IF NOT EXISTS idx_apps_student_status ON applications (student_id, status);
CREATE INDEX IF NOT EXISTS idx_apps_applied_date ON applications (applied_at);
CREATE INDEX IF NOT EXISTS idx_rounds_drive_num ON recruitment_rounds (drive_id, round_number);
CREATE INDEX IF NOT EXISTS idx_rounds_active ON recruitment_rounds (is_active);
CREATE INDEX IF NOT EXISTS idx_rc_round_status ON round_candidates (round_id, status);
CREATE INDEX IF NOT EXISTS idx_rc_app_id ON round_candidates (application_id);
CREATE INDEX IF NOT EXISTS idx_is_round_app ON interview_schedules (round_id, application_id);
CREATE INDEX IF NOT EXISTS idx_is_interviewer_date ON interview_schedules (interviewer_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_offers_company_status ON offers (company_id, status);
CREATE INDEX IF NOT EXISTS idx_offers_student_status ON offers (student_id, status);
CREATE INDEX IF NOT EXISTS idx_offers_deadline ON offers (acceptance_deadline);
CREATE INDEX IF NOT EXISTS idx_notif_created ON notifications (created_at);