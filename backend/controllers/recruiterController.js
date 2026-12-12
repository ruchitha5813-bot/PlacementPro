const { pool } = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { updateApplicationStatus } = require('../services/lifecycleService');

// 1. Recruiter Dashboard Overview
async function getDashboard(req, res, next) {
  try {
    const companyId = req.user.companyId;

    // Company summary
    const [company] = await pool.query('SELECT * FROM companies WHERE id = ?', [companyId]);

    // Active Jobs
    const [jobs] = await pool.query(
      `SELECT jp.*, COUNT(DISTINCT a.id) AS total_applicants,
              SUM(CASE WHEN a.status = 'SHORTLISTED' THEN 1 ELSE 0 END) AS shortlisted_count,
              SUM(CASE WHEN a.status = 'SELECTED' THEN 1 ELSE 0 END) AS selected_count
       FROM job_postings jp
       LEFT JOIN applications a ON jp.id = a.job_id
       WHERE jp.company_id = ?
       GROUP BY jp.id
       ORDER BY jp.created_at DESC`,
      [companyId]
    );

    // Drives
    const [drives] = await pool.query(
      `SELECT pd.*, jp.title AS job_title
       FROM placement_drives pd
       JOIN job_postings jp ON pd.job_id = jp.id
       WHERE pd.company_id = ?
       ORDER BY pd.drive_date ASC`,
      [companyId]
    );

    // Total counts
    const [stats] = await pool.query(
      `SELECT 
         COUNT(DISTINCT jp.id) AS total_jobs,
         COUNT(DISTINCT a.id) AS total_applications,
         SUM(CASE WHEN a.status = 'SELECTED' THEN 1 ELSE 0 END) AS total_selected,
         SUM(CASE WHEN a.status = 'OFFERED' THEN 1 ELSE 0 END) AS total_offers_issued,
         SUM(CASE WHEN a.status = 'OFFER_ACCEPTED' THEN 1 ELSE 0 END) AS total_offers_accepted
       FROM job_postings jp
       LEFT JOIN applications a ON jp.id = a.job_id
       WHERE jp.company_id = ?`,
      [companyId]
    );

    res.json({
      success: true,
      data: {
        company: company[0] || null,
        stats: stats[0] || {},
        jobs,
        drives
      }
    });
  } catch (error) {
    next(error);
  }
}

// 2. Manage Authorized Company Profile
async function getCompanyProfile(req, res, next) {
  try {
    const companyId = req.user.companyId;
    const [companies] = await pool.query('SELECT * FROM companies WHERE id = ?', [companyId]);

    if (companies.length === 0) {
      return res.status(404).json({ success: false, message: 'Company record not found.' });
    }

    res.json({ success: true, data: companies[0] });
  } catch (error) {
    next(error);
  }
}

async function updateCompanyProfile(req, res, next) {
  try {
    const companyId = req.user.companyId;
    const { logo, description, website, industry, location, contactPhone } = req.body;

    await pool.query(
      `UPDATE companies
       SET logo = COALESCE(?, logo),
           description = COALESCE(?, description),
           website = COALESCE(?, website),
           industry = COALESCE(?, industry),
           location = COALESCE(?, location),
           contact_phone = COALESCE(?, contact_phone)
       WHERE id = ?`,
      [logo, description, website, industry, location, contactPhone, companyId]
    );

    await logAudit({
      userId: req.user.id,
      userRole: 'RECRUITER',
      action: 'UPDATE_COMPANY_PROFILE',
      entity: 'companies',
      entityId: companyId
    });

    res.json({ success: true, message: 'Company profile updated successfully.' });
  } catch (error) {
    next(error);
  }
}

// 3. Create Job Posting with Eligibility Criteria & Placement Drive
async function createJob(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const companyId = req.user.companyId;
    const recruiterId = req.user.recruiterId;

    // Check company approval status
    const [company] = await connection.query('SELECT status FROM companies WHERE id = ?', [companyId]);
    if (company.length === 0 || company[0].status !== 'APPROVED') {
      return res.status(403).json({
        success: false,
        message: 'Your company registration is pending approval from the placement administrator. Job postings can be published once approved.'
      });
    }

    const {
      title,
      description,
      location,
      employmentType = 'FULL_TIME',
      minSalary,
      maxSalary,
      ctc,
      responsibilities,
      vacancies = 1,
      applicationDeadline,
      eligibility = {},
      drive = {}
    } = req.body;

    await connection.beginTransaction();

    // 1. Insert Job
    const [jobRes] = await connection.query(
      `INSERT INTO job_postings 
        (company_id, recruiter_id, title, description, location, employment_type, min_salary, max_salary, ctc, responsibilities, vacancies, application_deadline, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_APPROVAL')`,
      [
        companyId,
        recruiterId,
        title,
        description,
        location,
        employmentType,
        minSalary || null,
        maxSalary || null,
        ctc,
        responsibilities || null,
        vacancies,
        applicationDeadline
      ]
    );
    const jobId = jobRes.insertId;

    // 2. Insert Eligibility Criteria
    const [eligRes] = await connection.query(
      `INSERT INTO eligibility_criteria 
        (job_id, min_cgpa, max_active_backlogs, max_history_backlogs, min_tenth_percentage, min_twelfth_percentage, graduation_year, other_requirements)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        jobId,
        eligibility.minCgpa || 0.0,
        eligibility.maxActiveBacklogs ?? 0,
        eligibility.maxHistoryBacklogs ?? 0,
        eligibility.minTenthPercentage || 0.0,
        eligibility.minTwelfthPercentage || 0.0,
        eligibility.graduationYear || new Date().getFullYear(),
        eligibility.otherRequirements || null
      ]
    );
    const eligibilityId = eligRes.insertId;

    // Insert eligible departments
    if (eligibility.departmentIds && Array.isArray(eligibility.departmentIds)) {
      for (const deptId of eligibility.departmentIds) {
        await connection.query(
          `INSERT INTO eligibility_departments (eligibility_id, department_id) VALUES (?, ?)`,
          [eligibilityId, deptId]
        );
      }
    }

    // 3. Insert Placement Drive
    const driveDate = drive.driveDate || new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
    const [driveRes] = await connection.query(
      `INSERT INTO placement_drives (job_id, company_id, title, drive_date, start_time, end_time, venue, instructions, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'UPCOMING')`,
      [
        jobId,
        companyId,
        drive.title || `${title} Campus Hiring Drive`,
        driveDate,
        drive.startTime || '09:00:00',
        drive.endTime || '18:00:00',
        drive.venue || 'College Placement Center & Virtual Portal',
        drive.instructions || 'Formal dress code. Carry 2 copies of resume.'
      ]
    );
    const driveId = driveRes.insertId;

    // 4. Create Default Dynamic Rounds if provided or standard template
    const defaultRounds = drive.rounds || [
      { roundNumber: 1, name: 'Online Assessment / Aptitude', roundType: 'APTITUDE', maxMarks: 100, qualifyingMarks: 60 },
      { roundNumber: 2, name: 'Technical Interview', roundType: 'TECHNICAL_INTERVIEW', maxMarks: 100, qualifyingMarks: 70 },
      { roundNumber: 3, name: 'HR & Final Selection', roundType: 'HR_INTERVIEW', maxMarks: 50, qualifyingMarks: 30 }
    ];

    for (const r of defaultRounds) {
      await connection.query(
        `INSERT INTO recruitment_rounds 
          (drive_id, round_number, name, round_type, description, round_date, max_marks, qualifying_marks, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          driveId,
          r.roundNumber,
          r.name,
          r.roundType,
          r.description || null,
          r.roundDate || driveDate,
          r.maxMarks || 100,
          r.qualifyingMarks || 40,
          r.roundNumber === 1 ? 1 : 0
        ]
      );
    }

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: 'RECRUITER',
      action: 'CREATE_JOB_POSTING',
      entity: 'job_postings',
      entityId: jobId,
      details: { title, ctc, vacancies }
    });

    res.status(201).json({
      success: true,
      message: 'Job posting, eligibility rules, and placement drive submitted for administrator approval.',
      data: { jobId, driveId }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 4. Get Applicants for a Job / Drive
async function getJobApplicants(req, res, next) {
  try {
    const companyId = req.user.companyId;
    const { jobId } = req.params;
    const { status, departmentId, search } = req.query;

    // Resource ownership verification
    const [jobs] = await pool.query('SELECT id, title FROM job_postings WHERE id = ? AND company_id = ?', [jobId, companyId]);
    if (jobs.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized. Job does not belong to your company.' });
    }

    let query = `
      SELECT a.id AS applicationId, a.status AS applicationStatus, a.applied_at, a.rejection_reason,
             s.id AS studentId, s.usn, s.full_name, s.phone, s.graduation_year,
             u.email, d.code AS department_code, d.name AS department_name,
             ar.degree_cgpa, ar.active_backlogs, ar.total_backlogs, ar.tenth_percentage, ar.twelfth_percentage,
             r.id AS resumeId, r.title AS resumeTitle, r.file_path AS resumeFilePath
      FROM applications a
      JOIN students s ON a.student_id = s.id
      JOIN users u ON s.user_id = u.id
      JOIN departments d ON s.department_id = d.id
      LEFT JOIN academic_records ar ON s.id = ar.student_id
      LEFT JOIN resumes r ON a.resume_id = r.id
      WHERE a.job_id = ?
    `;
    const params = [jobId];

    if (status && status !== 'ALL') {
      query += ' AND a.status = ?';
      params.push(status);
    }

    if (departmentId) {
      query += ' AND s.department_id = ?';
      params.push(departmentId);
    }

    if (search) {
      query += ' AND (s.full_name LIKE ? OR s.usn LIKE ? OR u.email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY a.applied_at DESC';

    const [applicants] = await pool.query(query, params);

    res.json({ success: true, count: applicants.length, data: applicants });
  } catch (error) {
    next(error);
  }
}

// Update a job and its existing eligibility / drive configuration atomically.
async function updateJob(req, res, next) {
  const connection = await pool.getConnection();
  let transactionStarted = false;
  try {
    const { jobId } = req.params;
    const { companyId } = req.user;
    if (!companyId) {
      return res.status(403).json({ success: false, message: 'A recruiter company account is required.' });
    }

    await connection.beginTransaction();
    transactionStarted = true;

    const [jobs] = await connection.query(
      'SELECT id FROM job_postings WHERE id = ? AND company_id = ? FOR UPDATE',
      [jobId, companyId]
    );
    if (jobs.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({ success: false, message: 'Job posting not found for this company.' });
    }

    const {
      title, description, location, employmentType, ctc, minSalary, maxSalary,
      responsibilities, vacancies, applicationDeadline, eligibility, drive
    } = req.body;

    await connection.query(
      `UPDATE job_postings SET
        title = COALESCE(?, title), description = COALESCE(?, description),
        location = COALESCE(?, location), employment_type = COALESCE(?, employment_type),
        ctc = COALESCE(?, ctc), min_salary = COALESCE(?, min_salary), max_salary = COALESCE(?, max_salary),
        responsibilities = COALESCE(?, responsibilities), vacancies = COALESCE(?, vacancies),
        application_deadline = COALESCE(?, application_deadline),
        status = 'PENDING_APPROVAL'
       WHERE id = ? AND company_id = ?`,
      [title, description, location, employmentType, ctc, minSalary, maxSalary,
        responsibilities, vacancies, applicationDeadline, jobId, companyId]
    );

    if (eligibility && typeof eligibility === 'object') {
      const [criteria] = await connection.query('SELECT id FROM eligibility_criteria WHERE job_id = ? FOR UPDATE', [jobId]);
      const criteriaValues = [eligibility.minCgpa ?? null, eligibility.maxActiveBacklogs ?? null,
        eligibility.maxHistoryBacklogs ?? null, eligibility.minTenthPercentage ?? null,
        eligibility.minTwelfthPercentage ?? null, eligibility.graduationYear ?? null,
        eligibility.otherRequirements ?? null];
      if (criteria.length > 0) {
        await connection.query(
          `UPDATE eligibility_criteria SET min_cgpa = COALESCE(?, min_cgpa),
            max_active_backlogs = COALESCE(?, max_active_backlogs),
            max_history_backlogs = COALESCE(?, max_history_backlogs),
            min_tenth_percentage = COALESCE(?, min_tenth_percentage),
            min_twelfth_percentage = COALESCE(?, min_twelfth_percentage),
            graduation_year = COALESCE(?, graduation_year), other_requirements = COALESCE(?, other_requirements)
           WHERE job_id = ?`,
          [...criteriaValues, jobId]
        );
        if (Array.isArray(eligibility.departmentIds)) {
          await connection.query('DELETE FROM eligibility_departments WHERE eligibility_id = ?', [criteria[0].id]);
          for (const departmentId of eligibility.departmentIds) {
            await connection.query('INSERT INTO eligibility_departments (eligibility_id, department_id) VALUES (?, ?)', [criteria[0].id, departmentId]);
          }
        }
      }
    }

    if (drive && typeof drive === 'object') {
      const [drives] = await connection.query('SELECT id FROM placement_drives WHERE job_id = ? AND company_id = ? FOR UPDATE', [jobId, companyId]);
      if (drives.length > 0) {
        await connection.query(
          `UPDATE placement_drives SET title = COALESCE(?, title), drive_date = COALESCE(?, drive_date),
            venue = COALESCE(?, venue), instructions = COALESCE(?, instructions)
           WHERE id = ? AND company_id = ?`,
          [drive.title ?? null, drive.driveDate ?? null, drive.venue ?? null,
            drive.instructions ?? null, drives[0].id, companyId]
        );
      }
    }

    await connection.commit();
    transactionStarted = false;
    await logAudit({
      userId: req.user.id,
      userRole: 'RECRUITER',
      action: 'UPDATE_JOB_POSTING',
      entity: 'job_postings',
      entityId: jobId,
      details: { title: title || undefined }
    });
    return res.json({ success: true, message: 'Job posting updated successfully.' });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
}

// 5. Shortlist Candidate & Move into First Recruitment Round
async function shortlistCandidate(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const companyId = req.user.companyId;
    const { applicationId } = req.params;

    await connection.beginTransaction();

    // Verify ownership and application state
    const [apps] = await connection.query(
      `SELECT a.id, a.status, a.job_id, a.student_id, s.user_id, jp.title AS job_title, c.name AS company_name, pd.id AS drive_id
       FROM applications a
       JOIN job_postings jp ON a.job_id = jp.id
       JOIN companies c ON jp.company_id = c.id
       JOIN students s ON a.student_id = s.id
       LEFT JOIN placement_drives pd ON jp.id = pd.job_id
       WHERE a.id = ? AND jp.company_id = ? FOR UPDATE`,
      [applicationId, companyId]
    );

    if (apps.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Application not found or unauthorized.' });
    }

    const app = apps[0];

    if (!app.drive_id) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'No placement drive configured for this job posting.' });
    }

    // Fetch the first recruitment round (Round 1)
    const [rounds] = await connection.query(
      'SELECT id, name, round_number FROM recruitment_rounds WHERE drive_id = ? ORDER BY round_number ASC LIMIT 1',
      [app.drive_id]
    );

    if (rounds.length === 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'No recruitment rounds configured for this drive.' });
    }

    const firstRound = rounds[0];

    // Update application status to SHORTLISTED / IN_PROGRESS
    await updateApplicationStatus(connection, {
      applicationId,
      status: 'SHORTLISTED',
      userId: req.user.id,
      userRole: 'RECRUITER'
    });

    // Enroll candidate into Round 1 (round_candidates)
    await connection.query(
      `INSERT INTO round_candidates (round_id, application_id, status)
       VALUES (?, ?, 'INVITED')
       ON DUPLICATE KEY UPDATE status = 'INVITED'`,
      [firstRound.id, applicationId]
    );

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: 'RECRUITER',
      action: 'CANDIDATE_SHORTLIST',
      entity: 'applications',
      entityId: applicationId,
      details: { roundId: firstRound.id, roundName: firstRound.name }
    });

    await createNotification({
      userId: app.user_id,
      title: 'Congratulations! You are Shortlisted',
      message: `You have been shortlisted for ${app.job_title} at ${app.company_name} and entered ${firstRound.name}.`,
      type: 'ROUND',
      link: '/student/applications'
    });

    res.json({
      success: true,
      message: `Candidate shortlisted and enrolled into ${firstRound.name}.`
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 6. Reject Candidate
async function rejectCandidate(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const companyId = req.user.companyId;
    const { applicationId } = req.params;
    const { reason = 'Application does not align with current requirements' } = req.body;

    await connection.beginTransaction();

    const [apps] = await connection.query(
      `SELECT a.id, a.job_id, a.student_id, s.user_id, jp.title AS job_title, c.name AS company_name
       FROM applications a
       JOIN job_postings jp ON a.job_id = jp.id
       JOIN companies c ON jp.company_id = c.id
       JOIN students s ON a.student_id = s.id
       WHERE a.id = ? AND jp.company_id = ? FOR UPDATE`,
      [applicationId, companyId]
    );

    if (apps.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Application not found or unauthorized.' });
    }

    const app = apps[0];

    await updateApplicationStatus(connection, {
      applicationId,
      status: 'REJECTED',
      userId: req.user.id,
      userRole: 'RECRUITER',
      fields: { rejection_reason: reason }
    });

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: 'RECRUITER',
      action: 'CANDIDATE_REJECT',
      entity: 'applications',
      entityId: applicationId,
      details: { reason }
    });

    await createNotification({
      userId: app.user_id,
      title: 'Application Status Update',
      message: `Your application status for ${app.job_title} at ${app.company_name} has been updated to Not Selected.`,
      type: 'ALERT',
      link: '/student/applications'
    });

    res.json({ success: true, message: 'Candidate status updated to Rejected.' });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 7. Company Interviewers Management
async function getInterviewers(req, res, next) {
  try {
    const companyId = req.user.companyId;
    const [interviewers] = await pool.query('SELECT * FROM interviewers WHERE company_id = ? ORDER BY name ASC', [companyId]);
    res.json({ success: true, data: interviewers });
  } catch (error) {
    next(error);
  }
}

async function addInterviewer(req, res, next) {
  try {
    const companyId = req.user.companyId;
    const { name, email, designation, phone } = req.body;

    const [result] = await pool.query(
      `INSERT INTO interviewers (company_id, name, email, designation, phone) VALUES (?, ?, ?, ?, ?)`,
      [companyId, name, email, designation || null, phone || null]
    );

    res.status(201).json({ success: true, message: 'Interviewer registered successfully.', data: { id: result.insertId } });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDashboard,
  getCompanyProfile,
  updateCompanyProfile,
  createJob,
  updateJob,
  getJobApplicants,
  shortlistCandidate,
  rejectCandidate,
  getInterviewers,
  addInterviewer
};
