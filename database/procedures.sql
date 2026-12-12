-- ============================================================
-- REFERENCE ONLY: TiDB Cloud does not support stored procedures; backend replacements are in backend/services.
-- PlacementPro – Stored Procedures
-- Target: placementpro_db (MySQL 8.0)
-- ============================================================

-- REFERENCE ONLY: TiDB Cloud does not support stored procedures; backend replacements are in backend/services.
USE placementpro_db;

DELIMITER $$

-- 1. Procedure: Evaluate Student Eligibility for a Job
DROP PROCEDURE IF EXISTS sp_evaluate_student_eligibility$$
CREATE PROCEDURE sp_evaluate_student_eligibility(
    IN p_student_id INT,
    IN p_job_id INT,
    OUT p_is_eligible BOOLEAN,
    OUT p_failure_reasons TEXT
)
BEGIN
    DECLARE v_student_cgpa DECIMAL(4,2);
    DECLARE v_active_backlogs INT;
    DECLARE v_total_backlogs INT;
    DECLARE v_tenth_pct DECIMAL(5,2);
    DECLARE v_twelfth_pct DECIMAL(5,2);
    DECLARE v_student_dept_id INT;
    DECLARE v_student_grad_year INT;
    DECLARE v_is_verified BOOLEAN;

    DECLARE v_min_cgpa DECIMAL(4,2);
    DECLARE v_max_active_backlogs INT;
    DECLARE v_max_history_backlogs INT;
    DECLARE v_min_tenth DECIMAL(5,2);
    DECLARE v_min_twelfth DECIMAL(5,2);
    DECLARE v_req_grad_year INT;
    DECLARE v_dept_eligible_count INT;
    DECLARE v_allowed_depts_count INT;

    SET p_is_eligible = TRUE;
    SET p_failure_reasons = '';

    -- Fetch Student Details
    SELECT 
        s.department_id, s.graduation_year, s.is_verified,
        COALESCE(ar.degree_cgpa, 0.0), COALESCE(ar.active_backlogs, 0),
        COALESCE(ar.total_backlogs, 0), COALESCE(ar.tenth_percentage, 0.0),
        COALESCE(ar.twelfth_percentage, 0.0)
    INTO 
        v_student_dept_id, v_student_grad_year, v_is_verified,
        v_student_cgpa, v_active_backlogs,
        v_total_backlogs, v_tenth_pct,
        v_twelfth_pct
    FROM students s
    LEFT JOIN academic_records ar ON s.id = ar.student_id
    WHERE s.id = p_student_id;

    -- Fetch Job Eligibility Criteria
    SELECT 
        ec.min_cgpa, ec.max_active_backlogs, ec.max_history_backlogs,
        ec.min_tenth_percentage, ec.min_twelfth_percentage, ec.graduation_year
    INTO 
        v_min_cgpa, v_max_active_backlogs, v_max_history_backlogs,
        v_min_tenth, v_min_twelfth, v_req_grad_year
    FROM eligibility_criteria ec
    WHERE ec.job_id = p_job_id;

    -- Evaluate CGPA
    IF v_min_cgpa IS NOT NULL AND v_student_cgpa < v_min_cgpa THEN
        SET p_is_eligible = FALSE;
        SET p_failure_reasons = CONCAT(p_failure_reasons, 'CGPA below requirement (Required: ', v_min_cgpa, ', Student: ', v_student_cgpa, '); ');
    END IF;

    -- Evaluate Active Backlogs
    IF v_max_active_backlogs IS NOT NULL AND v_active_backlogs > v_max_active_backlogs THEN
        SET p_is_eligible = FALSE;
        SET p_failure_reasons = CONCAT(p_failure_reasons, 'Active backlogs exceed limit (Allowed: ', v_max_active_backlogs, ', Student: ', v_active_backlogs, '); ');
    END IF;

    -- Evaluate History Backlogs
    IF v_max_history_backlogs IS NOT NULL AND v_total_backlogs > v_max_history_backlogs THEN
        SET p_is_eligible = FALSE;
        SET p_failure_reasons = CONCAT(p_failure_reasons, 'Total history backlogs exceed limit (Allowed: ', v_max_history_backlogs, ', Student: ', v_total_backlogs, '); ');
    END IF;

    -- Evaluate 10th Percentage
    IF v_min_tenth IS NOT NULL AND v_tenth_pct < v_min_tenth THEN
        SET p_is_eligible = FALSE;
        SET p_failure_reasons = CONCAT(p_failure_reasons, '10th percentage below requirement (Required: ', v_min_tenth, '%, Student: ', v_tenth_pct, '%); ');
    END IF;

    -- Evaluate 12th Percentage
    IF v_min_twelfth IS NOT NULL AND v_twelfth_pct < v_min_twelfth THEN
        SET p_is_eligible = FALSE;
        SET p_failure_reasons = CONCAT(p_failure_reasons, '12th percentage below requirement (Required: ', v_min_twelfth, '%, Student: ', v_twelfth_pct, '%); ');
    END IF;

    -- Evaluate Graduation Year
    IF v_req_grad_year IS NOT NULL AND v_student_grad_year != v_req_grad_year THEN
        SET p_is_eligible = FALSE;
        SET p_failure_reasons = CONCAT(p_failure_reasons, 'Graduation year mismatch (Eligible: ', v_req_grad_year, ', Student: ', v_student_grad_year, '); ');
    END IF;

    -- Check Department Eligibility
    SELECT COUNT(*) INTO v_allowed_depts_count
    FROM eligibility_departments ed
    JOIN eligibility_criteria ec ON ed.eligibility_id = ec.id
    WHERE ec.job_id = p_job_id;

    IF v_allowed_depts_count > 0 THEN
        SELECT COUNT(*) INTO v_dept_eligible_count
        FROM eligibility_departments ed
        JOIN eligibility_criteria ec ON ed.eligibility_id = ec.id
        WHERE ec.job_id = p_job_id AND ed.department_id = v_student_dept_id;

        IF v_dept_eligible_count = 0 THEN
            SET p_is_eligible = FALSE;
            SET p_failure_reasons = CONCAT(p_failure_reasons, 'Department is not eligible for this job opportunity; ');
        END IF;
    END IF;

END$$

-- 2. Procedure: Department-Wise Placement Statistics
DROP PROCEDURE IF EXISTS sp_get_department_placement_stats$$
CREATE PROCEDURE sp_get_department_placement_stats(IN p_graduation_year INT)
BEGIN
    SELECT 
        d.id AS department_id,
        d.code AS department_code,
        d.name AS department_name,
        COUNT(DISTINCT s.id) AS total_students,
        COUNT(DISTINCT CASE WHEN a.status IN ('SELECTED', 'OFFERED', 'OFFER_ACCEPTED') THEN s.id END) AS placed_students,
        ROUND(
            (COUNT(DISTINCT CASE WHEN a.status IN ('SELECTED', 'OFFERED', 'OFFER_ACCEPTED') THEN s.id END) * 100.0) / 
            NULLIF(COUNT(DISTINCT s.id), 0), 2
        ) AS placement_rate,
        ROUND(AVG(o.ctc), 2) AS avg_ctc,
        MAX(o.ctc) AS max_ctc
    FROM departments d
    LEFT JOIN students s ON d.id = s.department_id AND (p_graduation_year IS NULL OR s.graduation_year = p_graduation_year)
    LEFT JOIN applications a ON s.id = a.student_id
    LEFT JOIN offers o ON a.id = o.application_id AND o.status IN ('ISSUED', 'ACCEPTED')
    WHERE d.is_active = TRUE
    GROUP BY d.id, d.code, d.name
    ORDER BY placed_students DESC;
END$$

-- 3. Procedure: Company-Wise Recruitment Statistics
DROP PROCEDURE IF EXISTS sp_get_company_recruitment_stats$$
CREATE PROCEDURE sp_get_company_recruitment_stats(IN p_company_id INT)
BEGIN
    SELECT 
        c.id AS company_id,
        c.name AS company_name,
        c.industry,
        COUNT(DISTINCT jp.id) AS total_jobs,
        COUNT(DISTINCT a.id) AS total_applicants,
        SUM(CASE WHEN a.status = 'SHORTLISTED' THEN 1 ELSE 0 END) AS shortlisted_count,
        SUM(CASE WHEN a.status = 'SELECTED' THEN 1 ELSE 0 END) AS selected_count,
        SUM(CASE WHEN o.status = 'ACCEPTED' THEN 1 ELSE 0 END) AS offers_accepted_count,
        ROUND(AVG(jp.ctc), 2) AS average_ctc_offered,
        MAX(jp.ctc) AS max_ctc_offered
    FROM companies c
    LEFT JOIN job_postings jp ON c.id = jp.company_id
    LEFT JOIN applications a ON jp.id = a.job_id
    LEFT JOIN offers o ON a.id = o.application_id
    WHERE (p_company_id IS NULL OR c.id = p_company_id)
    GROUP BY c.id, c.name, c.industry
    ORDER BY total_applicants DESC;
END$$

-- 4. Procedure: Round-Wise Candidate Summary
DROP PROCEDURE IF EXISTS sp_get_round_candidate_summary$$
CREATE PROCEDURE sp_get_round_candidate_summary(IN p_round_id INT)
BEGIN
    SELECT 
        rr.id AS round_id,
        rr.name AS round_name,
        rr.round_number,
        rr.round_type,
        rr.max_marks,
        rr.qualifying_marks,
        COUNT(rc.id) AS total_candidates,
        SUM(CASE WHEN rc.status = 'ATTENDED' THEN 1 ELSE 0 END) AS attended,
        SUM(CASE WHEN rc.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent,
        SUM(CASE WHEN rc.status = 'SHORTLISTED' THEN 1 ELSE 0 END) AS shortlisted,
        SUM(CASE WHEN rc.status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected,
        ROUND(AVG(rres.marks_obtained), 2) AS average_score,
        MAX(rres.marks_obtained) AS highest_score
    FROM recruitment_rounds rr
    LEFT JOIN round_candidates rc ON rr.id = rc.round_id
    LEFT JOIN round_results rres ON rc.id = rres.round_candidate_id
    WHERE rr.id = p_round_id
    GROUP BY rr.id, rr.name, rr.round_number, rr.round_type, rr.max_marks, rr.qualifying_marks;
END$$

DELIMITER ;
