const { pool } = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');

// 1. Admin System Overview
async function getAdminOverview(req, res, next) {
  try {
    const [counts] = await pool.query(`
      SELECT 
        (SELECT COUNT(*) FROM students) AS totalStudents,
        (SELECT COUNT(*) FROM students WHERE is_verified = 1) AS verifiedStudents,
        (SELECT COUNT(*) FROM recruiters) AS totalRecruiters,
        (SELECT COUNT(*) FROM recruiters r JOIN users u ON u.id = r.user_id WHERE u.is_active = 1 AND r.is_authorized = 1) AS activeRecruiters,
        (SELECT COUNT(*) FROM companies) AS totalCompanies,
        (SELECT COUNT(*) FROM companies WHERE status = 'APPROVED') AS approvedCompanies,
        (SELECT COUNT(*) FROM companies WHERE status = 'PENDING') AS pendingCompanies,
        (SELECT COUNT(*) FROM job_postings) AS totalJobs,
        (SELECT COUNT(*) FROM job_postings WHERE status = 'PENDING_APPROVAL') AS pendingJobApprovals,
        (SELECT COUNT(*) FROM job_postings WHERE status IN ('APPROVED', 'PUBLISHED')) AS approvedJobs,
        (SELECT COUNT(*) FROM job_postings WHERE status = 'PUBLISHED') AS activeJobs,
        (SELECT COUNT(*) FROM placement_drives WHERE status IN ('UPCOMING', 'ONGOING')) AS activeDrives,
        (SELECT COUNT(*) FROM placement_drives) AS totalDrives,
        (SELECT COUNT(*) FROM applications) AS totalApplications,
        (SELECT COUNT(DISTINCT student_id) FROM applications WHERE status IN ('SELECTED', 'OFFERED', 'OFFER_ACCEPTED')) AS totalSelected,
        (SELECT COUNT(*) FROM applications WHERE status = 'SHORTLISTED') AS totalShortlisted,
        (SELECT COUNT(*) FROM offers WHERE status = 'ACCEPTED') AS acceptedOffers,
        (SELECT COUNT(*) FROM offers WHERE status = 'ISSUED') AS pendingOffers,
        (SELECT AVG(ctc) FROM offers WHERE status IN ('ACCEPTED', 'ISSUED')) AS avgOfferedPackage,
        (SELECT MAX(ctc) FROM offers WHERE status IN ('ACCEPTED', 'ISSUED')) AS highestPackage
    `);

    // Recent activities from audit logs
    const [recentActivities] = await pool.query(
      `SELECT al.*, u.email AS user_email
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       ORDER BY al.created_at DESC LIMIT 10`
    );

    // Pending companies for approval
    const [pendingComps] = await pool.query(
      "SELECT * FROM companies WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT 5"
    );

    res.json({
      success: true,
      data: {
        summary: counts[0] || {},
        recentActivities,
        pendingCompanies: pendingComps
      }
    });
  } catch (error) {
    next(error);
  }
}

// 2. Student Management
async function getStudents(req, res, next) {
  try {
    const { departmentId, graduationYear, isVerified, search } = req.query;

    let query = `
      SELECT s.*, u.email, u.is_active AS user_active,
             d.code AS department_code, d.name AS department_name,
             ar.degree_cgpa, ar.active_backlogs, ar.tenth_percentage, ar.twelfth_percentage,
             (SELECT COUNT(*) FROM applications WHERE student_id = s.id) AS applications_count,
             (SELECT COUNT(*) FROM offers WHERE student_id = s.id AND status = 'ACCEPTED') AS offers_accepted_count
      FROM students s
      JOIN users u ON s.user_id = u.id
      JOIN departments d ON s.department_id = d.id
      LEFT JOIN academic_records ar ON s.id = ar.student_id
      WHERE 1=1
    `;
    const params = [];

    if (departmentId) {
      query += ' AND s.department_id = ?';
      params.push(departmentId);
    }
    if (graduationYear) {
      query += ' AND s.graduation_year = ?';
      params.push(graduationYear);
    }
    if (isVerified !== undefined) {
      query += ' AND s.is_verified = ?';
      params.push(isVerified === 'true' || isVerified === '1' ? 1 : 0);
    }
    if (search) {
      query += ' AND (s.full_name LIKE ? OR s.usn LIKE ? OR u.email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY s.id DESC';

    const [students] = await pool.query(query, params);
    res.json({ success: true, count: students.length, data: students });
  } catch (error) {
    next(error);
  }
}

async function verifyStudent(req, res, next) {
  try {
    const { id } = req.params;
    const { isVerified = true } = req.body;

    await pool.query('UPDATE students SET is_verified = ? WHERE id = ?', [isVerified ? 1 : 0, id]);
    await pool.query('UPDATE academic_records SET verified_by_admin = ? WHERE student_id = ?', [isVerified ? 1 : 0, id]);

    const [student] = await pool.query('SELECT user_id, full_name FROM students WHERE id = ?', [id]);
    if (student.length > 0) {
      await createNotification({
        userId: student[0].user_id,
        title: 'Academic Profile Verified',
        message: 'Your academic records and student credentials have been officially verified by the Placement Department.',
        type: 'SUCCESS',
        link: '/student/profile'
      });
    }

    res.json({ success: true, message: `Student status set to ${isVerified ? 'Verified' : 'Unverified'}.` });
  } catch (error) {
    next(error);
  }
}

async function toggleUserStatus(req, res, next) {
  try {
    const { userId } = req.params;
    const { isActive } = req.body;

    await pool.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, userId]);

    await logAudit({
      userId: req.user.id,
      userRole: 'ADMIN',
      action: isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      entity: 'users',
      entityId: userId
    });

    res.json({ success: true, message: `User account has been ${isActive ? 'activated' : 'deactivated'}.` });
  } catch (error) {
    next(error);
  }
}

// 3. Company Management & Approvals
async function getCompanies(req, res, next) {
  try {
    const { status, search } = req.query;

    let query = `
      SELECT c.*,
             (SELECT COUNT(*) FROM job_postings WHERE company_id = c.id) AS total_jobs,
             (SELECT COUNT(*) FROM recruiters WHERE company_id = c.id) AS recruiter_count
      FROM companies c
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'ALL') {
      query += ' AND c.status = ?';
      params.push(status);
    }
    if (search) {
      query += ' AND (c.name LIKE ? OR c.industry LIKE ? OR c.location LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY c.created_at DESC';

    const [companies] = await pool.query(query, params);
    res.json({ success: true, count: companies.length, data: companies });
  } catch (error) {
    next(error);
  }
}

async function reviewCompany(req, res, next) {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body; // 'APPROVED' or 'REJECTED'

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be APPROVED or REJECTED.' });
    }

    await pool.query(
      `UPDATE companies SET status = ?, rejection_reason = ? WHERE id = ?`,
      [status, status === 'REJECTED' ? remarks : null, id]
    );

    // Notify company recruiters
    const [recruiters] = await pool.query('SELECT user_id FROM recruiters WHERE company_id = ?', [id]);
    for (const r of recruiters) {
      await createNotification({
        userId: r.user_id,
        title: `Company Registration ${status === 'APPROVED' ? 'Approved' : 'Rejected'}`,
        message: status === 'APPROVED'
          ? 'Your company registration has been officially approved. You can now post jobs and coordinate campus recruitment drives.'
          : `Your company registration was not approved. Remarks: ${remarks || 'None'}`,
        type: status === 'APPROVED' ? 'SUCCESS' : 'ALERT',
        link: '/recruiter/dashboard'
      });
    }

    await logAudit({
      userId: req.user.id,
      userRole: 'ADMIN',
      action: `COMPANY_${status}`,
      entity: 'companies',
      entityId: id,
      details: { remarks }
    });

    res.json({ success: true, message: `Company has been ${status.toLowerCase()} successfully.` });
  } catch (error) {
    next(error);
  }
}

async function getJobApprovals(req, res, next) {
  try {
    const { status = 'PENDING_APPROVAL' } = req.query;
    const allowedStatuses = ['PENDING_APPROVAL', 'APPROVED', 'PUBLISHED', 'REJECTED', 'DRAFT', 'CLOSED', 'ALL'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid job status filter.' });
    }
    const [jobs] = await pool.query(
      `SELECT jp.*, c.name AS company_name, c.status AS company_status,
              u.email AS recruiter_email, r.designation AS recruiter_designation,
              ec.min_cgpa, ec.max_active_backlogs, ec.max_history_backlogs, ec.min_tenth_percentage,
              ec.min_twelfth_percentage, ec.graduation_year, review.action AS last_review_action,
              pd.id AS drive_id,
              CASE WHEN review.action = 'JOB_REJECT' AND jp.status = 'DRAFT' THEN 'REJECTED'
                   WHEN jp.status IN ('APPROVED', 'PUBLISHED') THEN 'APPROVED' ELSE jp.status END AS review_status
       FROM job_postings jp
       JOIN companies c ON c.id = jp.company_id
       JOIN recruiters r ON r.id = jp.recruiter_id
       JOIN users u ON u.id = r.user_id
       LEFT JOIN eligibility_criteria ec ON ec.job_id = jp.id
       LEFT JOIN placement_drives pd ON pd.job_id = jp.id
       LEFT JOIN (
         SELECT current.entity_id, current.action
         FROM audit_logs current
         JOIN (SELECT entity_id, MAX(id) AS latest_id FROM audit_logs
               WHERE entity = 'job_postings' AND action IN ('JOB_APPROVE', 'JOB_REJECT') GROUP BY entity_id) latest
           ON latest.latest_id = current.id
       ) review ON review.entity_id = jp.id
       WHERE (? = 'ALL' OR (? = 'REJECTED' AND review.action = 'JOB_REJECT' AND jp.status = 'DRAFT')
          OR (? = 'APPROVED' AND jp.status IN ('APPROVED', 'PUBLISHED')) OR jp.status = ?)
       ORDER BY jp.created_at DESC`,
      [status, status, status, status]
    );
    return res.json({ success: true, count: jobs.length, data: jobs });
  } catch (error) {
    return next(error);
  }
}

async function getRecruiterDetail(req, res, next) {
  try {
    const [recruiters] = await pool.query(
      `SELECT r.id AS recruiter_id, r.user_id, r.designation, r.official_phone, r.is_authorized,
              u.email, u.is_active, c.id AS company_id, c.name AS company_name, c.status AS company_status
       FROM recruiters r JOIN users u ON u.id = r.user_id
       JOIN companies c ON c.id = r.company_id WHERE r.id = ?`,
      [req.params.id]
    );
    if (!recruiters.length) return res.status(404).json({ success: false, message: 'Recruiter not found.' });
    const [jobs] = await pool.query(
      `SELECT id, title, status, ctc, application_deadline, created_at
       FROM job_postings WHERE recruiter_id = ? ORDER BY created_at DESC`,
      [req.params.id]
    );
    const [activity] = await pool.query(
      `SELECT action, entity, entity_id, created_at FROM audit_logs
       WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
      [recruiters[0].user_id]
    );
    return res.json({ success: true, data: { ...recruiters[0], jobs, activity } });
  } catch (error) { return next(error); }
}

async function getCompanyDetail(req, res, next) {
  try {
    const [companies] = await pool.query('SELECT * FROM companies WHERE id = ?', [req.params.id]);
    if (!companies.length) return res.status(404).json({ success: false, message: 'Company not found.' });
    const [recruiters] = await pool.query(
      `SELECT r.id, r.designation, r.is_authorized, u.id AS user_id, u.email, u.is_active
       FROM recruiters r JOIN users u ON u.id = r.user_id WHERE r.company_id = ? ORDER BY u.email`,
      [req.params.id]
    );
    const [jobs] = await pool.query(
      'SELECT id, title, status, ctc, vacancies, application_deadline FROM job_postings WHERE company_id = ? ORDER BY created_at DESC',
      [req.params.id]
    );
    return res.json({ success: true, data: { ...companies[0], recruiters, jobs } });
  } catch (error) { return next(error); }
}

async function getStudentDetail(req, res, next) {
  try {
    const [students] = await pool.query(
      `SELECT s.*, u.email, u.is_active AS user_active, d.code AS department_code, d.name AS department_name,
              ar.tenth_percentage, ar.twelfth_percentage, ar.degree_cgpa, ar.active_backlogs,
              ar.total_backlogs, ar.verified_by_admin
       FROM students s JOIN users u ON u.id = s.user_id JOIN departments d ON d.id = s.department_id
       LEFT JOIN academic_records ar ON ar.student_id = s.id WHERE s.id = ?`,
      [req.params.id]
    );
    if (!students.length) return res.status(404).json({ success: false, message: 'Student not found.' });
    const [resumes] = await pool.query(
      'SELECT id, title, file_size, mime_type, is_primary, created_at FROM resumes WHERE student_id = ? ORDER BY created_at DESC',
      [req.params.id]
    );
    const [applications] = await pool.query(
      `SELECT a.id, a.status, a.applied_at, jp.title AS job_title, c.name AS company_name,
              o.id AS offer_id, o.status AS offer_status
       FROM applications a JOIN job_postings jp ON jp.id = a.job_id
       JOIN companies c ON c.id = jp.company_id LEFT JOIN offers o ON o.application_id = a.id
       WHERE a.student_id = ? ORDER BY a.applied_at DESC`,
      [req.params.id]
    );
    return res.json({ success: true, data: { ...students[0], resumes, applications } });
  } catch (error) { return next(error); }
}

async function getApplications(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
    const offset = (page - 1) * limit;
    const { status, jobId, companyId, search } = req.query;
    const filters = [];
    const values = [];
    if (status && status !== 'ALL') { filters.push('a.status = ?'); values.push(status); }
    if (jobId) { filters.push('a.job_id = ?'); values.push(jobId); }
    if (companyId) { filters.push('jp.company_id = ?'); values.push(companyId); }
    if (search?.trim()) {
      filters.push('(s.full_name LIKE ? OR s.usn LIKE ? OR u.email LIKE ? OR jp.title LIKE ? OR c.name LIKE ?)');
      const term = `%${search.trim()}%`;
      values.push(term, term, term, term, term);
    }
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const [counts] = await pool.query(
      `SELECT COUNT(*) AS total FROM applications a JOIN students s ON s.id = a.student_id
       JOIN users u ON u.id = s.user_id JOIN job_postings jp ON jp.id = a.job_id
       JOIN companies c ON c.id = jp.company_id ${where}`,
      values
    );
    const [applications] = await pool.query(
      `SELECT a.id AS application_id, a.status, a.applied_at, a.updated_at,
              s.id AS student_id, s.full_name AS student_name, s.usn, u.email AS student_email,
              jp.id AS job_id, jp.title AS job_title, c.id AS company_id, c.name AS company_name,
              current_round.round_number, current_round.round_name
       FROM applications a JOIN students s ON s.id = a.student_id
       JOIN users u ON u.id = s.user_id JOIN job_postings jp ON jp.id = a.job_id
       JOIN companies c ON c.id = jp.company_id
       LEFT JOIN (
         SELECT rc.application_id, rr.round_number, rr.name AS round_name
         FROM round_candidates rc JOIN recruitment_rounds rr ON rr.id = rc.round_id
         JOIN (SELECT rc2.application_id, MAX(rr2.round_number) AS max_round
               FROM round_candidates rc2 JOIN recruitment_rounds rr2 ON rr2.id = rc2.round_id
               GROUP BY rc2.application_id) latest
           ON latest.application_id = rc.application_id AND latest.max_round = rr.round_number
       ) current_round ON current_round.application_id = a.id
       ${where} ORDER BY a.applied_at DESC LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );
    return res.json({ success: true, data: applications, pagination: { page, limit, total: Number(counts[0].total), pages: Math.ceil(Number(counts[0].total) / limit) } });
  } catch (error) { return next(error); }
}

async function getApplicationDetail(req, res, next) {
  try {
    const [applications] = await pool.query(
      `SELECT a.*, s.full_name AS student_name, s.usn, u.email AS student_email,
              jp.title AS job_title, jp.company_id, c.name AS company_name
       FROM applications a JOIN students s ON s.id = a.student_id
       JOIN users u ON u.id = s.user_id JOIN job_postings jp ON jp.id = a.job_id
       JOIN companies c ON c.id = jp.company_id WHERE a.id = ?`,
      [req.params.id]
    );
    if (!applications.length) return res.status(404).json({ success: false, message: 'Application not found.' });
    const [rounds] = await pool.query(
      `SELECT rr.id, rr.round_number, rr.name, rr.round_type, rr.is_completed,
              rc.status AS candidate_status, rres.marks_obtained, rres.is_qualified,
              rres.feedback, rres.is_published
       FROM recruitment_rounds rr JOIN placement_drives pd ON pd.id = rr.drive_id
       LEFT JOIN round_candidates rc ON rc.round_id = rr.id AND rc.application_id = ?
       LEFT JOIN round_results rres ON rres.round_candidate_id = rc.id
       WHERE pd.job_id = ? ORDER BY rr.round_number`,
      [req.params.id, applications[0].job_id]
    );
    const [interviews] = await pool.query(
      `SELECT i.*, rr.name AS round_name FROM interview_schedules i
       JOIN recruitment_rounds rr ON rr.id = i.round_id WHERE i.application_id = ? ORDER BY i.scheduled_date`,
      [req.params.id]
    );
    const [offers] = await pool.query('SELECT id, designation, ctc, issue_date, acceptance_deadline, status FROM offers WHERE application_id = ?', [req.params.id]);
    return res.json({ success: true, data: { ...applications[0], rounds, interviews, offers } });
  } catch (error) { return next(error); }
}

async function createPlacementDrive(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const { jobId, title, driveDate, startTime, endTime, venue, instructions } = req.body;
    if (!jobId || !title?.trim() || !driveDate || !venue?.trim()) {
      return res.status(400).json({ success: false, message: 'A job, title, date, and venue are required.' });
    }
    const parsedDate = new Date(`${driveDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(driveDate) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== driveDate) {
      return res.status(400).json({ success: false, message: 'Drive date must be a valid YYYY-MM-DD date.' });
    }
    if (startTime && endTime && startTime >= endTime) {
      return res.status(400).json({ success: false, message: 'Drive end time must be after start time.' });
    }
    if ([startTime, endTime].some(time => time && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time))) {
      return res.status(400).json({ success: false, message: 'Drive times must use a valid 24-hour time.' });
    }
    await connection.beginTransaction();
    const [jobs] = await connection.query('SELECT id, company_id, status FROM job_postings WHERE id = ? FOR UPDATE', [jobId]);
    if (!jobs.length) { await connection.rollback(); return res.status(404).json({ success: false, message: 'Job posting not found.' }); }
    if (!['PUBLISHED', 'APPROVED'].includes(jobs[0].status)) { await connection.rollback(); return res.status(409).json({ success: false, message: 'Only an approved and published job can have a placement drive.' }); }
    const [existing] = await connection.query('SELECT id FROM placement_drives WHERE job_id = ?', [jobId]);
    if (existing.length) { await connection.rollback(); return res.status(409).json({ success: false, message: 'This job already has a placement drive.' }); }
    const [result] = await connection.query(
      `INSERT INTO placement_drives (job_id, company_id, title, drive_date, start_time, end_time, venue, instructions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [jobId, jobs[0].company_id, title.trim(), driveDate, startTime || null, endTime || null, venue.trim(), instructions || null]
    );
    await connection.commit();
    await logAudit({ userId: req.user.id, userRole: 'ADMIN', action: 'CREATE_PLACEMENT_DRIVE', entity: 'placement_drives', entityId: result.insertId });
    return res.status(201).json({ success: true, message: 'Placement drive created.', data: { id: result.insertId } });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally { connection.release(); }
}

async function reviewJob(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const { id } = req.params;
    const { decision, remarks = '' } = req.body;
    if (!['APPROVE', 'REJECT'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Decision must be APPROVE or REJECT.' });
    }
    if (decision === 'REJECT' && !String(remarks).trim()) {
      return res.status(400).json({ success: false, message: 'A reason is required when rejecting a job.' });
    }
    await connection.beginTransaction();
    const [jobs] = await connection.query(
      `SELECT jp.id, jp.title, jp.status, jp.company_id, c.status AS company_status, r.user_id
       FROM job_postings jp JOIN recruiters r ON r.id = jp.recruiter_id
       JOIN companies c ON c.id = jp.company_id
       WHERE jp.id = ? FOR UPDATE`,
      [id]
    );
    if (!jobs.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Job posting not found.' });
    }
    if (jobs[0].status !== 'PENDING_APPROVAL') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'Only jobs awaiting review can be approved or rejected.' });
    }
    if (decision === 'APPROVE' && jobs[0].company_status !== 'APPROVED') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'The company must be approved before its job postings can be published.' });
    }
    const nextStatus = decision === 'APPROVE' ? 'PUBLISHED' : 'DRAFT';
    await connection.query('UPDATE job_postings SET status = ? WHERE id = ?', [nextStatus, id]);
    await connection.commit();
    await logAudit({
      userId: req.user.id,
      userRole: 'ADMIN',
      action: `JOB_${decision}`,
      entity: 'job_postings',
      entityId: id,
      details: { remarks }
    });
    await createNotification({
      userId: jobs[0].user_id,
      title: decision === 'APPROVE' ? 'Job posting approved' : 'Job posting needs changes',
      message: decision === 'APPROVE'
        ? `Your job posting “${jobs[0].title}” is now published.`
        : `Your job posting “${jobs[0].title}” was returned to drafts. ${remarks ? `Admin note: ${remarks}` : 'Please review it and submit again.'}`,
      type: decision === 'APPROVE' ? 'SUCCESS' : 'WARNING',
      link: '/recruiter/jobs'
    });
    return res.json({ success: true, message: `Job ${decision.toLowerCase()}d.`, data: { id: Number(id), status: nextStatus } });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
}

async function getRecruiters(req, res, next) {
  try {
    const { search = '', status = 'ALL' } = req.query;
    const params = [];
    let where = 'WHERE u.role = \'RECRUITER\'';
    if (status === 'ACTIVE') where += ' AND u.is_active = 1 AND r.is_authorized = 1';
    else if (status === 'SUSPENDED') where += ' AND u.is_active = 0';
    else if (status === 'UNAUTHORIZED') where += ' AND r.is_authorized = 0';
    else if (status !== 'ALL') return res.status(400).json({ success: false, message: 'Invalid recruiter status filter.' });
    if (search.trim()) {
      where += ' AND (u.email LIKE ? OR c.name LIKE ? OR r.designation LIKE ?)';
      params.push(`%${search.trim()}%`, `%${search.trim()}%`, `%${search.trim()}%`);
    }
    const [recruiters] = await pool.query(
      `SELECT r.id, r.user_id, r.designation, r.official_phone, r.is_authorized,
              u.email, u.is_active, c.id AS company_id, c.name AS company_name, c.status AS company_status
       FROM recruiters r JOIN users u ON u.id = r.user_id
       JOIN companies c ON c.id = r.company_id ${where}
       ORDER BY c.name, u.email`,
      params
    );
    return res.json({ success: true, count: recruiters.length, data: recruiters });
  } catch (error) {
    return next(error);
  }
}

async function updateRecruiterAccess(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const { id } = req.params;
    const { isActive, isAuthorized } = req.body;
    if (typeof isActive !== 'boolean' && typeof isAuthorized !== 'boolean') {
      return res.status(400).json({ success: false, message: 'Provide isActive and/or isAuthorized as a boolean.' });
    }
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT r.user_id, r.is_authorized, u.is_active FROM recruiters r
       JOIN users u ON u.id = r.user_id WHERE r.id = ? FOR UPDATE`,
      [id]
    );
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Recruiter not found.' });
    }
    const active = typeof isActive === 'boolean' ? isActive : Boolean(rows[0].is_active);
    const authorized = typeof isAuthorized === 'boolean' ? isAuthorized : Boolean(rows[0].is_authorized);
    await connection.query('UPDATE users SET is_active = ? WHERE id = ?', [active ? 1 : 0, rows[0].user_id]);
    await connection.query('UPDATE recruiters SET is_authorized = ? WHERE id = ?', [authorized ? 1 : 0, id]);
    await connection.commit();
    await logAudit({
      userId: req.user.id,
      userRole: 'ADMIN',
      action: 'UPDATE_RECRUITER_ACCESS',
      entity: 'recruiters',
      entityId: id,
      details: { isActive: active, isAuthorized: authorized }
    });
    return res.json({ success: true, message: 'Recruiter access updated.', data: { isActive: active, isAuthorized: authorized } });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
}

async function getPlacementDrives(req, res, next) {
  try {
    const [drives] = await pool.query(
      `SELECT pd.*, jp.title AS job_title, c.name AS company_name
       FROM placement_drives pd JOIN job_postings jp ON jp.id = pd.job_id
       JOIN companies c ON c.id = pd.company_id
       ORDER BY pd.drive_date DESC, pd.id DESC`
    );
    return res.json({ success: true, count: drives.length, data: drives });
  } catch (error) {
    return next(error);
  }
}

async function updatePlacementDrive(req, res, next) {
  const { id } = req.params;
  const { title, driveDate, startTime, endTime, venue, instructions, status } = req.body;
  const statuses = ['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED'];
  if (status !== undefined && !statuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid placement drive status.' });
  }
  if (startTime && endTime && startTime >= endTime) {
    return res.status(400).json({ success: false, message: 'Drive end time must be after start time.' });
  }
  try {
    const [result] = await pool.query(
      `UPDATE placement_drives SET title = COALESCE(?, title), drive_date = COALESCE(?, drive_date),
       start_time = COALESCE(?, start_time), end_time = COALESCE(?, end_time),
       venue = COALESCE(?, venue), instructions = COALESCE(?, instructions), status = COALESCE(?, status)
       WHERE id = ?`,
      [title ?? null, driveDate ?? null, startTime ?? null, endTime ?? null,
        venue ?? null, instructions ?? null, status ?? null, id]
    );
    if (!result.affectedRows) {
      const [existing] = await pool.query('SELECT id FROM placement_drives WHERE id = ?', [id]);
      if (!existing.length) return res.status(404).json({ success: false, message: 'Placement drive not found.' });
    }
    await logAudit({ userId: req.user.id, userRole: 'ADMIN', action: 'UPDATE_PLACEMENT_DRIVE', entity: 'placement_drives', entityId: id });
    return res.json({ success: true, message: 'Placement drive updated.' });
  } catch (error) {
    return next(error);
  }
}

// 4. Department Management
async function getDepartments(req, res, next) {
  try {
    const [departments] = await pool.query(
      `SELECT d.*, COUNT(s.id) AS total_students
       FROM departments d
       LEFT JOIN students s ON d.id = s.department_id
       GROUP BY d.id
       ORDER BY d.code ASC`
    );
    res.json({ success: true, data: departments });
  } catch (error) {
    next(error);
  }
}

async function createDepartment(req, res, next) {
  try {
    const { code, name, description } = req.body;
    const [result] = await pool.query(
      'INSERT INTO departments (code, name, description) VALUES (?, ?, ?)',
      [code.toUpperCase(), name, description || null]
    );
    res.status(201).json({ success: true, message: 'Department created successfully.', data: { id: result.insertId } });
  } catch (error) {
    next(error);
  }
}

// 5. Placement Policies
async function getPolicies(req, res, next) {
  try {
    const [policies] = await pool.query('SELECT * FROM placement_policies ORDER BY id ASC');
    res.json({ success: true, data: policies });
  } catch (error) {
    next(error);
  }
}

async function updatePolicy(req, res, next) {
  try {
    const { id } = req.params;
    const { policyValue, description } = req.body;

    await pool.query(
      `UPDATE placement_policies
       SET policy_value = COALESCE(?, policy_value),
           description = COALESCE(?, description)
       WHERE id = ?`,
      [policyValue, description, id]
    );

    res.json({ success: true, message: 'Placement policy updated successfully.' });
  } catch (error) {
    next(error);
  }
}

// 6. Audit Logs
async function getAuditLogs(req, res, next) {
  try {
    const { action, entity, search, limit = 50 } = req.query;

    let query = `
      SELECT al.*, u.email AS user_email
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (action) {
      query += ' AND al.action = ?';
      params.push(action);
    }
    if (entity) {
      query += ' AND al.entity = ?';
      params.push(entity);
    }
    if (search) {
      query += ' AND (al.action LIKE ? OR al.entity LIKE ? OR u.email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY al.created_at DESC LIMIT ?';
    params.push(parseInt(limit, 10));

    const [logs] = await pool.query(query, params);
    res.json({ success: true, data: logs });
  } catch (error) {
    next(error);
  }
}

// 7. Announcements Management
async function getAnnouncements(req, res, next) {
  try {
    const { targetRole } = req.query;
    let query = `SELECT a.*, u.email AS author_email FROM announcements a LEFT JOIN users u ON a.author_id = u.id WHERE a.is_active = 1`;
    const params = [];

    if (targetRole && targetRole !== 'ALL') {
      query += ' AND (a.target_role = ? OR a.target_role = "ALL")';
      params.push(targetRole);
    }

    query += ' ORDER BY a.created_at DESC';

    const [announcements] = await pool.query(query, params);
    res.json({ success: true, data: announcements });
  } catch (error) {
    next(error);
  }
}

async function createAnnouncement(req, res, next) {
  try {
    const { title, content, targetRole = 'ALL' } = req.body;

    const [result] = await pool.query(
      `INSERT INTO announcements (title, content, target_role, author_id) VALUES (?, ?, ?, ?)`,
      [title, content, targetRole, req.user.id]
    );

    res.status(201).json({ success: true, message: 'Announcement published successfully.', data: { id: result.insertId } });
  } catch (error) {
    next(error);
  }
}

async function deleteAnnouncement(req, res, next) {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM announcements WHERE id = ?', [id]);
    res.json({ success: true, message: 'Announcement deleted.' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAdminOverview,
  getStudents,
  verifyStudent,
  toggleUserStatus,
  getCompanies,
  reviewCompany,
  getJobApprovals,
  reviewJob,
  getRecruiterDetail,
  getRecruiters,
  updateRecruiterAccess,
  getCompanyDetail,
  getStudentDetail,
  getApplications,
  getApplicationDetail,
  createPlacementDrive,
  getPlacementDrives,
  updatePlacementDrive,
  getDepartments,
  createDepartment,
  getPolicies,
  updatePolicy,
  getAuditLogs,
  getAnnouncements,
  createAnnouncement,
  deleteAnnouncement
};
