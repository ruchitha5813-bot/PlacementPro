-- ============================================================
-- PlacementPro – Analytical Database Views
-- Target: placementpro_db (MySQL 8.0)
-- ============================================================
-- 1. Student Placement Summary View
CREATE OR REPLACE VIEW v_student_placement_summary AS
SELECT 
    s.id AS student_id,
    s.usn,
    s.full_name,
    u.email,
    s.phone,
    d.code AS department_code,
    d.name AS department_name,
    s.graduation_year,
    s.current_semester,
    s.is_verified,
    ar.degree_cgpa,
    ar.active_backlogs,
    ar.total_backlogs,
    ar.tenth_percentage,
    ar.twelfth_percentage,
    COUNT(DISTINCT a.id) AS total_applications,
    SUM(CASE WHEN a.status IN ('SHORTLISTED', 'IN_PROGRESS') THEN 1 ELSE 0 END) AS active_in_drives,
    SUM(CASE WHEN a.status = 'SELECTED' THEN 1 ELSE 0 END) AS selections_count,
    SUM(CASE WHEN a.status = 'OFFERED' THEN 1 ELSE 0 END) AS offers_received,
    SUM(CASE WHEN a.status = 'OFFER_ACCEPTED' THEN 1 ELSE 0 END) AS offers_accepted,
    MAX(o.ctc) AS highest_offered_ctc,
    CASE 
        WHEN SUM(CASE WHEN a.status = 'OFFER_ACCEPTED' THEN 1 ELSE 0 END) > 0 THEN 'PLACED_ACCEPTED'
        WHEN SUM(CASE WHEN a.status = 'OFFERED' THEN 1 ELSE 0 END) > 0 THEN 'OFFERED_PENDING'
        WHEN SUM(CASE WHEN a.status = 'SELECTED' THEN 1 ELSE 0 END) > 0 THEN 'SELECTED'
        WHEN COUNT(DISTINCT a.id) > 0 THEN 'APPLIED'
        ELSE 'UNPLACED'
    END AS placement_status
FROM students s
JOIN users u ON s.user_id = u.id
JOIN departments d ON s.department_id = d.id
LEFT JOIN academic_records ar ON s.id = ar.student_id
LEFT JOIN applications a ON s.id = a.student_id
LEFT JOIN offers o ON a.id = o.application_id
GROUP BY 
    s.id, s.usn, s.full_name, u.email, s.phone, 
    d.code, d.name, s.graduation_year, s.current_semester, 
    s.is_verified, ar.degree_cgpa, ar.active_backlogs, 
    ar.total_backlogs, ar.tenth_percentage, ar.twelfth_percentage;

-- 2. Company Recruitment Summary View
CREATE OR REPLACE VIEW v_company_recruitment_summary AS
SELECT 
    c.id AS company_id,
    c.name AS company_name,
    c.industry,
    c.location,
    c.status AS company_status,
    COUNT(DISTINCT jp.id) AS total_job_postings,
    SUM(CASE WHEN jp.status = 'PUBLISHED' THEN 1 ELSE 0 END) AS active_jobs,
    COUNT(DISTINCT a.id) AS total_applicants,
    SUM(CASE WHEN a.status = 'SHORTLISTED' THEN 1 ELSE 0 END) AS shortlisted_count,
    SUM(CASE WHEN a.status = 'SELECTED' THEN 1 ELSE 0 END) AS selected_count,
    SUM(CASE WHEN o.status = 'ISSUED' THEN 1 ELSE 0 END) AS offers_issued,
    SUM(CASE WHEN o.status = 'ACCEPTED' THEN 1 ELSE 0 END) AS offers_accepted,
    AVG(jp.ctc) AS average_offered_ctc,
    MAX(jp.ctc) AS highest_offered_ctc
FROM companies c
LEFT JOIN job_postings jp ON c.id = jp.company_id
LEFT JOIN applications a ON jp.id = a.job_id
LEFT JOIN offers o ON a.id = o.application_id
GROUP BY c.id, c.name, c.industry, c.location, c.status;

-- 3. Active Job Summary View
CREATE OR REPLACE VIEW v_active_job_summary AS
SELECT 
    jp.id AS job_id,
    jp.title AS job_title,
    c.id AS company_id,
    c.name AS company_name,
    c.logo AS company_logo,
    jp.location,
    jp.employment_type,
    jp.ctc,
    jp.vacancies,
    jp.application_deadline,
    jp.status AS job_status,
    ec.min_cgpa,
    ec.max_active_backlogs,
    ec.min_tenth_percentage,
    ec.min_twelfth_percentage,
    ec.graduation_year,
    COUNT(DISTINCT a.id) AS total_applications,
    SUM(CASE WHEN a.status = 'SELECTED' THEN 1 ELSE 0 END) AS selected_candidates,
    SUM(CASE WHEN a.status = 'OFFERED' THEN 1 ELSE 0 END) AS offered_candidates,
    pd.id AS drive_id,
    pd.drive_date,
    pd.venue AS drive_venue,
    pd.status AS drive_status
FROM job_postings jp
JOIN companies c ON jp.company_id = c.id
LEFT JOIN eligibility_criteria ec ON jp.id = ec.job_id
LEFT JOIN applications a ON jp.id = a.job_id
LEFT JOIN placement_drives pd ON jp.id = pd.job_id
GROUP BY 
    jp.id, jp.title, c.id, c.name, c.logo, jp.location, 
    jp.employment_type, jp.ctc, jp.vacancies, jp.application_deadline, 
    jp.status, ec.min_cgpa, ec.max_active_backlogs, 
    ec.min_tenth_percentage, ec.min_twelfth_percentage, 
    ec.graduation_year, pd.id, pd.drive_date, pd.venue, pd.status;

-- 4. Round Selection Summary View
CREATE OR REPLACE VIEW v_round_selection_summary AS
SELECT 
    rr.id AS round_id,
    rr.drive_id,
    pd.title AS drive_title,
    c.name AS company_name,
    rr.round_number,
    rr.name AS round_name,
    rr.round_type,
    rr.round_date,
    rr.max_marks,
    rr.qualifying_marks,
    rr.is_active,
    rr.is_completed,
    COUNT(DISTINCT rc.id) AS total_candidates,
    SUM(CASE WHEN rc.status = 'ATTENDED' THEN 1 ELSE 0 END) AS attended_count,
    SUM(CASE WHEN rc.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_count,
    SUM(CASE WHEN rc.status = 'SHORTLISTED' THEN 1 ELSE 0 END) AS qualified_count,
    SUM(CASE WHEN rc.status = 'REJECTED' THEN 1 ELSE 0 END) AS eliminated_count,
    AVG(rres.marks_obtained) AS average_score,
    MAX(rres.marks_obtained) AS highest_score
FROM recruitment_rounds rr
JOIN placement_drives pd ON rr.drive_id = pd.id
JOIN companies c ON pd.company_id = c.id
LEFT JOIN round_candidates rc ON rr.id = rc.round_id
LEFT JOIN round_results rres ON rc.id = rres.round_candidate_id
GROUP BY 
    rr.id, rr.drive_id, pd.title, c.name, rr.round_number, 
    rr.name, rr.round_type, rr.round_date, rr.max_marks, 
    rr.qualifying_marks, rr.is_active, rr.is_completed;

-- 5. Department-Wise Placement Summary View
CREATE OR REPLACE VIEW v_department_placement_summary AS
SELECT 
    d.id AS department_id,
    d.code AS department_code,
    d.name AS department_name,
    COUNT(DISTINCT s.id) AS total_students,
    SUM(CASE WHEN ar.degree_cgpa >= 6.0 AND ar.active_backlogs = 0 THEN 1 ELSE 0 END) AS eligible_students_count,
    COUNT(DISTINCT a.id) AS total_applications_submitted,
    COUNT(DISTINCT CASE WHEN a.status IN ('SELECTED', 'OFFERED', 'OFFER_ACCEPTED') THEN s.id END) AS placed_students_count,
    ROUND(
        (COUNT(DISTINCT CASE WHEN a.status IN ('SELECTED', 'OFFERED', 'OFFER_ACCEPTED') THEN s.id END) * 100.0) / 
        NULLIF(COUNT(DISTINCT s.id), 0), 2
    ) AS placement_percentage,
    AVG(o.ctc) AS average_department_ctc,
    MAX(o.ctc) AS highest_department_ctc
FROM departments d
LEFT JOIN students s ON d.id = s.department_id
LEFT JOIN academic_records ar ON s.id = ar.student_id
LEFT JOIN applications a ON s.id = a.student_id
LEFT JOIN offers o ON a.id = o.application_id AND o.status IN ('ISSUED', 'ACCEPTED')
GROUP BY d.id, d.code, d.name;
