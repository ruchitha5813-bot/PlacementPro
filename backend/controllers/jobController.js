const { pool } = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { evaluateStudentEligibility } = require('../services/eligibilityService');
const { updateApplicationStatus } = require('../services/lifecycleService');

// 1. List / Browse Jobs with Filter and Search
async function getJobs(req, res, next) {
  try {
    const {
      search,
      departmentId,
      minCtc,
      location,
      employmentType,
      status = 'PUBLISHED'
    } = req.query;

    let query = `
      SELECT jp.*, c.name AS company_name, c.logo AS company_logo, c.industry,
             ec.min_cgpa, ec.max_active_backlogs, ec.min_tenth_percentage, ec.min_twelfth_percentage, ec.graduation_year,
             COUNT(DISTINCT a.id) AS applicant_count
      FROM job_postings jp
      JOIN companies c ON jp.company_id = c.id
      LEFT JOIN eligibility_criteria ec ON jp.id = ec.job_id
      LEFT JOIN applications a ON jp.id = a.job_id
      WHERE 1=1
    `;
    const params = [];

    // Admin can see all statuses; students/recruiters typically see PUBLISHED or own
    if (req.user && req.user.role === 'ADMIN') {
      if (status && status !== 'ALL') {
        query += ' AND jp.status = ?';
        params.push(status);
      }
    } else {
      query += " AND jp.status = 'PUBLISHED'";
    }

    if (search) {
      query += ' AND (jp.title LIKE ? OR c.name LIKE ? OR jp.location LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (minCtc) {
      query += ' AND jp.ctc >= ?';
      params.push(parseFloat(minCtc));
    }

    if (location) {
      query += ' AND jp.location LIKE ?';
      params.push(`%${location}%`);
    }

    if (employmentType) {
      query += ' AND jp.employment_type = ?';
      params.push(employmentType);
    }

    query += ' GROUP BY jp.id, c.name, c.logo, c.industry, ec.min_cgpa, ec.max_active_backlogs, ec.min_tenth_percentage, ec.min_twelfth_percentage, ec.graduation_year';
    query += ' ORDER BY jp.created_at DESC';

    const [jobs] = await pool.query(query, params);

    // If student is logged in, attach application status & eligibility badge
    if (req.user && req.user.role === 'STUDENT' && req.user.studentId) {
      const studentId = req.user.studentId;
      const [appliedRows] = await pool.query('SELECT job_id, status FROM applications WHERE student_id = ?', [studentId]);
      const appliedMap = Object.fromEntries(appliedRows.map(r => [r.job_id, r.status]));

      for (const job of jobs) {
        job.hasApplied = !!appliedMap[job.id];
        job.applicationStatus = appliedMap[job.id] || null;

        const eligibility = await evaluateStudentEligibility(pool, studentId, job.id);
        if (eligibility.error) return res.status(404).json({ success: false, message: 'Student profile not found.' });
        job.isEligible = eligibility.isEligible;
        job.eligibilityReasons = eligibility.reasons;
      }
    }

    res.json({ success: true, count: jobs.length, data: jobs });
  } catch (error) {
    next(error);
  }
}

// 2. Get Single Job Details
async function getJobById(req, res, next) {
  try {
    const { id } = req.params;

    const [jobs] = await pool.query(
      `SELECT jp.*, c.name AS company_name, c.logo AS company_logo, c.description AS company_description,
              c.website AS company_website, c.industry, c.location AS company_headquarters
       FROM job_postings jp
       JOIN companies c ON jp.company_id = c.id
       WHERE jp.id = ?`,
      [id]
    );

    if (jobs.length === 0) {
      return res.status(404).json({ success: false, message: 'Job posting not found.' });
    }

    const job = jobs[0];

    // Draft and unpublished postings are visible only to their owning recruiter or admin.
    if (job.status !== 'PUBLISHED' && !(req.user?.role === 'ADMIN' ||
        (req.user?.role === 'RECRUITER' && req.user.companyId === job.company_id))) {
      return res.status(404).json({ success: false, message: 'Job posting not found.' });
    }

    // Eligibility criteria
    const [elig] = await pool.query('SELECT * FROM eligibility_criteria WHERE job_id = ?', [id]);
    if (elig.length > 0) {
      job.eligibility = elig[0];
      const [eligibleDepts] = await pool.query(
        `SELECT d.id, d.code, d.name
         FROM eligibility_departments ed
         JOIN departments d ON ed.department_id = d.id
         WHERE ed.eligibility_id = ?`,
        [elig[0].id]
      );
      job.eligibility.departments = eligibleDepts;
    } else {
      job.eligibility = null;
    }

    // Drive & Rounds info
    const [drives] = await pool.query('SELECT * FROM placement_drives WHERE job_id = ?', [id]);
    if (drives.length > 0) {
      job.drive = drives[0];
      const [rounds] = await pool.query(
        'SELECT id, round_number, name, round_type, description, round_date, max_marks, qualifying_marks, is_active FROM recruitment_rounds WHERE drive_id = ? ORDER BY round_number ASC',
        [drives[0].id]
      );
      job.drive.rounds = rounds;
    } else {
      job.drive = null;
    }

    // Check student status if student logged in
    if (req.user && req.user.role === 'STUDENT' && req.user.studentId) {
      const studentId = req.user.studentId;
      const [apps] = await pool.query('SELECT * FROM applications WHERE student_id = ? AND job_id = ?', [studentId, id]);
      job.studentApplication = apps[0] || null;

      const eligibility = await evaluateStudentEligibility(pool, studentId, id);
      if (eligibility.error) return res.status(404).json({ success: false, message: 'Student profile not found.' });
      job.eligibilityStatus = { isEligible: eligibility.isEligible, reasons: eligibility.reasons };
    }

    res.json({ success: true, data: job });
  } catch (error) {
    next(error);
  }
}

// 3. Check Eligibility Endpoint
async function checkEligibility(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { id: jobId } = req.params;
    const result = await evaluateStudentEligibility(pool, studentId, jobId);
    if (result.error === 'STUDENT_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Student academic records missing.' });
    }
    if (result.error === 'JOB_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Job not found.' });
    }
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
}

// 4. Apply for Job (with Backend Revalidation & Transaction)
async function applyForJob(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const studentId = req.user.studentId;
    const { id: jobId } = req.params;
    const { resumeId } = req.body;

    await connection.beginTransaction();

    // 1. Verify Job Status & Deadline
    const [jobs] = await connection.query(
      `SELECT jp.*, c.name AS company_name FROM job_postings jp JOIN companies c ON jp.company_id = c.id WHERE jp.id = ? FOR UPDATE`,
      [jobId]
    );

    if (jobs.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Job posting not found.' });
    }

    const job = jobs[0];

    if (job.status !== 'PUBLISHED') {
      await connection.rollback();
      return res.status(400).json({ success: false, message: `Cannot apply: Job is currently ${job.status.toLowerCase()}.` });
    }

    if (new Date(job.application_deadline) < new Date()) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Application deadline for this job opportunity has passed.' });
    }

    // 2. Check for Duplicate Application
    const [existingApps] = await connection.query(
      'SELECT id, status FROM applications WHERE student_id = ? AND job_id = ?',
      [studentId, jobId]
    );

    if (existingApps.length > 0) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: `You have already applied for this job (Status: ${existingApps[0].status}).` });
    }

    // 3. Strict Backend Eligibility Revalidation
    const eligibility = await evaluateStudentEligibility(connection, studentId, jobId);
    if (eligibility.error) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: eligibility.error === 'JOB_NOT_FOUND' ? 'Job posting not found.' : 'Student profile not found.' });
    }
    if (!eligibility.isEligible) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Application rejected: You do not satisfy the mandatory eligibility criteria for this job.',
        reasons: eligibility.reasons
      });
    }

    // 4. Verify Resume
    let targetResumeId = resumeId;
    if (!targetResumeId) {
      const [resumes] = await connection.query(
        'SELECT id FROM resumes WHERE student_id = ? ORDER BY is_primary DESC LIMIT 1',
        [studentId]
      );
      if (resumes.length === 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'You must upload at least one resume before submitting an application.' });
      }
      targetResumeId = resumes[0].id;
    } else {
      const [validResume] = await connection.query('SELECT id FROM resumes WHERE id = ? AND student_id = ?', [targetResumeId, studentId]);
      if (validResume.length === 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Selected resume is invalid or does not belong to you.' });
      }
    }

    // 5. Insert Application
    const [appRes] = await connection.query(
      `INSERT INTO applications (student_id, job_id, resume_id, status) VALUES (?, ?, ?, 'APPLIED')`,
      [studentId, jobId, targetResumeId]
    );
    const applicationId = appRes.insertId;

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: 'STUDENT',
      action: 'JOB_APPLICATION',
      entity: 'applications',
      entityId: applicationId,
      details: { jobId, jobTitle: job.title, companyName: job.company_name }
    });

    await createNotification({
      userId: req.user.id,
      title: 'Application Submitted Successfully',
      message: `Your application for ${job.title} at ${job.company_name} has been received.`,
      type: 'APPLICATION',
      link: '/student/applications'
    });

    res.status(201).json({
      success: true,
      message: `Successfully applied for ${job.title} at ${job.company_name}.`,
      data: { applicationId, status: 'APPLIED' }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 5. Withdraw Application
async function withdrawApplication(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const studentId = req.user.studentId;
    const { id: jobId } = req.params;
    const { reason = 'Voluntary withdrawal by candidate' } = req.body;

    await connection.beginTransaction();

    // Check college placement policy
    const [policies] = await connection.query(
      "SELECT policy_value FROM placement_policies WHERE policy_key = 'APPLICATION_WITHDRAWAL_ALLOWED'"
    );
    const isAllowed = policies.length > 0 && policies[0].policy_value.toLowerCase() === 'true';

    if (!isAllowed) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'College placement policy does not permit application withdrawals.' });
    }

    const [apps] = await connection.query(
      'SELECT id, status FROM applications WHERE student_id = ? AND job_id = ? FOR UPDATE',
      [studentId, jobId]
    );

    if (apps.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Application record not found.' });
    }

    const app = apps[0];

    // Only allow withdrawal if not yet selected or offered
    if (['SELECTED', 'OFFERED', 'OFFER_ACCEPTED'].includes(app.status)) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: `Cannot withdraw application once ${app.status.toLowerCase()}.` });
    }

    await updateApplicationStatus(connection, {
      applicationId: app.id,
      status: 'WITHDRAWN',
      userId: req.user.id,
      userRole: 'STUDENT',
      fields: { withdrawal_reason: reason }
    });

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: 'STUDENT',
      action: 'APPLICATION_WITHDRAWN',
      entity: 'applications',
      entityId: app.id,
      details: { jobId, reason }
    });

    res.json({ success: true, message: 'Application withdrawn successfully.' });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  getJobs,
  getJobById,
  checkEligibility,
  applyForJob,
  withdrawApplication
};
