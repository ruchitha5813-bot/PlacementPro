const path = require('path');
const fs = require('fs');
const { pool } = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { updateApplicationStatus, recordOfferStatusChange } = require('../services/lifecycleService');

// 1. Get Student Full Profile
async function getProfile(req, res, next) {
  try {
    const studentId = req.user.studentId;

    const [students] = await pool.query(
      `SELECT s.*, u.email, d.code AS department_code, d.name AS department_name
       FROM students s
       JOIN users u ON s.user_id = u.id
       JOIN departments d ON s.department_id = d.id
       WHERE s.id = ?`,
      [studentId]
    );

    if (students.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const student = students[0];

    // Academic records
    const [academic] = await pool.query('SELECT * FROM academic_records WHERE student_id = ?', [studentId]);
    student.academicRecord = academic[0] || null;

    // Skills
    const [skills] = await pool.query(
      `SELECT sk.id, sk.name, sk.category, ss.proficiency_level
       FROM student_skills ss
       JOIN skills sk ON ss.skill_id = sk.id
       WHERE ss.student_id = ?`,
      [studentId]
    );
    student.skills = skills;

    // Certifications
    const [certifications] = await pool.query('SELECT * FROM certifications WHERE student_id = ?', [studentId]);
    student.certifications = certifications;

    // Resumes
    const [resumes] = await pool.query('SELECT id, title, file_size, mime_type, is_primary, created_at FROM resumes WHERE student_id = ?', [studentId]);
    student.resumes = resumes;

    // Calculate profile completion percentage
    let completionScore = 20; // Base registered
    if (student.phone && student.address) completionScore += 15;
    if (student.profile_photo) completionScore += 10;
    if (student.academicRecord && student.academicRecord.degree_cgpa > 0) completionScore += 25;
    if (student.skills.length > 0) completionScore += 15;
    if (student.resumes.length > 0) completionScore += 15;
    student.completionPercentage = Math.min(100, completionScore);

    res.json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
}

// 2. Update Personal Profile
async function updateProfile(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { fullName, phone, dob, gender, address } = req.body;

    await pool.query(
      `UPDATE students
       SET full_name = COALESCE(?, full_name),
           phone = COALESCE(?, phone),
           dob = COALESCE(?, dob),
           gender = COALESCE(?, gender),
           address = COALESCE(?, address)
       WHERE id = ?`,
      [fullName, phone, dob, gender, address, studentId]
    );

    await logAudit({
      userId: req.user.id,
      userRole: 'STUDENT',
      action: 'UPDATE_PROFILE',
      entity: 'students',
      entityId: studentId
    });

    res.json({ success: true, message: 'Profile details updated successfully.' });
  } catch (error) {
    next(error);
  }
}

// 3. Update Academic Records
async function updateAcademicRecord(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { degreeCgpa, activeBacklogs, totalBacklogs, tenthPercentage, twelfthPercentage, diplomaPercentage } = req.body;

    await pool.query(
      `INSERT INTO academic_records 
        (student_id, degree_cgpa, active_backlogs, total_backlogs, tenth_percentage, twelfth_percentage, diploma_percentage)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        degree_cgpa = VALUES(degree_cgpa),
        active_backlogs = VALUES(active_backlogs),
        total_backlogs = VALUES(total_backlogs),
        tenth_percentage = VALUES(tenth_percentage),
        twelfth_percentage = VALUES(twelfth_percentage),
        diploma_percentage = VALUES(diploma_percentage)`,
      [studentId, degreeCgpa, activeBacklogs, totalBacklogs, tenthPercentage, twelfthPercentage || null, diplomaPercentage || null]
    );

    res.json({ success: true, message: 'Academic records updated successfully.' });
  } catch (error) {
    next(error);
  }
}

// 4. Skills Management
async function addOrUpdateSkill(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { skillId, skillName, proficiencyLevel = 'INTERMEDIATE', category = 'TECHNICAL' } = req.body;

    let targetSkillId = skillId;

    if (!targetSkillId && skillName) {
      // Find or insert skill
      const [existing] = await pool.query('SELECT id FROM skills WHERE name = ?', [skillName]);
      if (existing.length > 0) {
        targetSkillId = existing[0].id;
      } else {
        const [inserted] = await pool.query('INSERT INTO skills (name, category) VALUES (?, ?)', [skillName, category]);
        targetSkillId = inserted.insertId;
      }
    }

    if (!targetSkillId) {
      return res.status(400).json({ success: false, message: 'Skill identification is required.' });
    }

    await pool.query(
      `INSERT INTO student_skills (student_id, skill_id, proficiency_level) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE proficiency_level = VALUES(proficiency_level)`,
      [studentId, targetSkillId, proficiencyLevel]
    );

    res.json({ success: true, message: 'Skill added to profile successfully.' });
  } catch (error) {
    next(error);
  }
}

async function removeSkill(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { skillId } = req.params;

    await pool.query('DELETE FROM student_skills WHERE student_id = ? AND skill_id = ?', [studentId, skillId]);
    res.json({ success: true, message: 'Skill removed from profile.' });
  } catch (error) {
    next(error);
  }
}

// 5. Certifications Management
async function addCertification(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { title, issuingOrganization, issueDate, expiryDate, credentialId, credentialUrl } = req.body;

    const [result] = await pool.query(
      `INSERT INTO certifications (student_id, title, issuing_organization, issue_date, expiry_date, credential_id, credential_url)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [studentId, title, issuingOrganization, issueDate || null, expiryDate || null, credentialId || null, credentialUrl || null]
    );

    res.status(201).json({ success: true, message: 'Certification recorded successfully.', data: { id: result.insertId } });
  } catch (error) {
    next(error);
  }
}

async function removeCertification(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { id } = req.params;

    await pool.query('DELETE FROM certifications WHERE id = ? AND student_id = ?', [id, studentId]);
    res.json({ success: true, message: 'Certification removed successfully.' });
  } catch (error) {
    next(error);
  }
}

// 6. Resume Management
async function uploadResume(req, res, next) {
  try {
    const studentId = req.user.studentId;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No resume document provided in request.' });
    }

    const { title = req.file.originalname, isPrimary = false } = req.body;
    const shouldBePrimary = isPrimary === 'true' || isPrimary === true;

    if (shouldBePrimary) {
      await pool.query('UPDATE resumes SET is_primary = 0 WHERE student_id = ?', [studentId]);
    } else {
      // If student has no resumes yet, make this one primary
      const [existing] = await pool.query('SELECT id FROM resumes WHERE student_id = ?', [studentId]);
      if (existing.length === 0) {
        // First resume
        req.body.isPrimary = true;
      }
    }

    const relativePath = path.join('uploads', 'resumes', req.file.filename).replace(/\\/g, '/');

    const [resResult] = await pool.query(
      `INSERT INTO resumes (student_id, title, file_path, file_size, mime_type, is_primary)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [studentId, title, relativePath, req.file.size, req.file.mimetype, shouldBePrimary ? 1 : 0]
    );

    await logAudit({
      userId: req.user.id,
      userRole: 'STUDENT',
      action: 'RESUME_UPLOAD',
      entity: 'resumes',
      entityId: resResult.insertId
    });

    res.status(201).json({
      success: true,
      message: 'Resume uploaded successfully.',
      data: { id: resResult.insertId, title, isPrimary: shouldBePrimary }
    });
  } catch (error) {
    next(error);
  }
}

async function setPrimaryResume(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { id } = req.params;

    await pool.query('UPDATE resumes SET is_primary = 0 WHERE student_id = ?', [studentId]);
    await pool.query('UPDATE resumes SET is_primary = 1 WHERE id = ? AND student_id = ?', [id, studentId]);

    res.json({ success: true, message: 'Primary resume selected.' });
  } catch (error) {
    next(error);
  }
}

async function deleteResume(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const { id } = req.params;

    const [resumes] = await pool.query('SELECT file_path FROM resumes WHERE id = ? AND student_id = ?', [id, studentId]);
    if (resumes.length === 0) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }

    // Attempt file unlink
    const fullPath = path.join(__dirname, '..', resumes[0].file_path);
    if (fs.existsSync(fullPath)) {
      try { fs.unlinkSync(fullPath); } catch (e) { /* ignore */ }
    }

    await pool.query('DELETE FROM resumes WHERE id = ? AND student_id = ?', [id, studentId]);
    res.json({ success: true, message: 'Resume removed successfully.' });
  } catch (error) {
    next(error);
  }
}

// 7. Secure Resume Download with Authentication & Authorization
async function downloadResume(req, res, next) {
  try {
    const { id } = req.params;
    const [resumes] = await pool.query('SELECT * FROM resumes WHERE id = ?', [id]);

    if (resumes.length === 0) {
      return res.status(404).json({ success: false, message: 'Requested document not found.' });
    }

    const resume = resumes[0];

    // Access control:
    // - The student who owns it
    // - Recruiter who has an application from this student
    // - Placement Admin
    let isAuthorized = false;

    if (req.user.role === 'ADMIN') {
      isAuthorized = true;
    } else if (req.user.role === 'STUDENT' && req.user.studentId === resume.student_id) {
      isAuthorized = true;
    } else if (req.user.role === 'RECRUITER') {
      const [apps] = await pool.query(
        `SELECT a.id FROM applications a
         JOIN job_postings jp ON a.job_id = jp.id
         WHERE jp.company_id = ? AND a.student_id = ?`,
        [req.user.companyId, resume.student_id]
      );
      if (apps.length > 0) isAuthorized = true;
    }

    if (!isAuthorized) {
      return res.status(403).json({ success: false, message: 'Unauthorized. You do not have permission to view this document.' });
    }

    const filePath = path.join(__dirname, '..', resume.file_path);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File is no longer present on the server storage.' });
    }

    res.setHeader('Content-Type', resume.mime_type || 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${resume.title || 'resume.pdf'}"`);
    return res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
}

// 8. Student Applications Tracker
async function getMyApplications(req, res, next) {
  try {
    const studentId = req.user.studentId;

    const [applications] = await pool.query(
      `SELECT a.id AS applicationId, a.status AS applicationStatus, a.applied_at, a.rejection_reason,
              jp.id AS jobId, jp.title AS jobTitle, jp.ctc, jp.location, jp.employment_type,
              c.id AS companyId, c.name AS companyName, c.logo AS companyLogo,
              pd.id AS driveId, pd.title AS driveTitle, pd.drive_date, pd.venue, pd.status AS driveStatus,
              o.id AS offerId, o.status AS offerStatus, o.ctc AS offeredCtc
       FROM applications a
       JOIN job_postings jp ON a.job_id = jp.id
       JOIN companies c ON jp.company_id = c.id
       LEFT JOIN placement_drives pd ON jp.id = pd.job_id
       LEFT JOIN offers o ON a.id = o.application_id
       WHERE a.student_id = ?
       ORDER BY a.applied_at DESC`,
      [studentId]
    );

    // Enrich with current round progression
    for (const app of applications) {
      if (app.driveId) {
        const [rounds] = await pool.query(
          `SELECT rr.id AS roundId, rr.round_number, rr.name AS roundName, rr.round_type,
                  rr.round_date, rr.max_marks, rr.qualifying_marks, rr.is_active, rr.is_completed,
                  rc.status AS candidateRoundStatus,
                  res.marks_obtained, res.is_qualified, res.feedback, res.is_published
           FROM recruitment_rounds rr
           LEFT JOIN round_candidates rc ON rr.id = rc.round_id AND rc.application_id = ?
           LEFT JOIN round_results res ON rc.id = res.round_candidate_id AND res.is_published = 1
           WHERE rr.drive_id = ?
           ORDER BY rr.round_number ASC`,
          [app.applicationId, app.driveId]
        );
        app.rounds = rounds;
      } else {
        app.rounds = [];
      }
    }

    res.json({ success: true, data: applications });
  } catch (error) {
    next(error);
  }
}

// 9. Student Scheduled Interviews
async function getMyInterviews(req, res, next) {
  try {
    const studentId = req.user.studentId;

    const [interviews] = await pool.query(
      `SELECT isched.*, rr.name AS roundName, rr.round_type, jp.title AS jobTitle, c.name AS companyName,
              itv.name AS interviewerName, itv.designation AS interviewerDesignation
       FROM interview_schedules isched
       JOIN applications a ON isched.application_id = a.id
       JOIN recruitment_rounds rr ON isched.round_id = rr.id
       JOIN placement_drives pd ON rr.drive_id = pd.id
       JOIN job_postings jp ON pd.job_id = jp.id
       JOIN companies c ON jp.company_id = c.id
       LEFT JOIN interviewers itv ON isched.interviewer_id = itv.id
       WHERE a.student_id = ?
       ORDER BY isched.scheduled_date DESC, isched.start_time ASC`,
      [studentId]
    );

    res.json({ success: true, data: interviews });
  } catch (error) {
    next(error);
  }
}

// 10. Student Offers & Acceptance Workflow
async function getMyOffers(req, res, next) {
  try {
    const studentId = req.user.studentId;

    const [offers] = await pool.query(
      `SELECT o.*, jp.title AS jobTitle, c.name AS companyName, c.logo AS companyLogo, c.location AS companyLocation
       FROM offers o
       JOIN job_postings jp ON o.job_id = jp.id
       JOIN companies c ON o.company_id = c.id
       WHERE o.student_id = ?
       ORDER BY o.issue_date DESC`,
      [studentId]
    );

    res.json({ success: true, data: offers });
  } catch (error) {
    next(error);
  }
}

async function respondToOffer(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const studentId = req.user.studentId;
    const { offerId } = req.params;
    const { decision, remarks } = req.body; // 'ACCEPTED' or 'DECLINED'

    if (!['ACCEPTED', 'DECLINED'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Decision must be either ACCEPTED or DECLINED.' });
    }

    await connection.beginTransaction();

    const [offers] = await connection.query(
      'SELECT o.*, c.name AS company_name FROM offers o JOIN companies c ON o.company_id = c.id WHERE o.id = ? AND o.student_id = ? FOR UPDATE',
      [offerId, studentId]
    );

    if (offers.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Placement offer not found.' });
    }

    const offer = offers[0];

    if (offer.status !== 'ISSUED') {
      await connection.rollback();
      return res.status(400).json({ success: false, message: `Offer cannot be changed from current status: ${offer.status}` });
    }

    // Check acceptance deadline
    if (new Date(offer.acceptance_deadline) < new Date()) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'The acceptance window deadline for this offer has expired.' });
    }

    // If accepting, check college placement policy for max active offers
    if (decision === 'ACCEPTED') {
      const [policies] = await connection.query(
        "SELECT policy_value FROM placement_policies WHERE policy_key = 'MAX_ACTIVE_OFFERS_ALLOWED'"
      );
      const maxAllowed = policies.length > 0 ? parseInt(policies[0].policy_value, 10) : 2;

      const [acceptedOffers] = await connection.query(
        "SELECT COUNT(*) AS count FROM offers WHERE student_id = ? AND status = 'ACCEPTED'",
        [studentId]
      );

      if (acceptedOffers[0].count >= maxAllowed) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `College policy restriction: You have already accepted ${acceptedOffers[0].count} offers, which meets the college limit (${maxAllowed}).`
        });
      }
    }

    // Update Offer Status
    await connection.query(
      `UPDATE offers
       SET status = ?, decision_timestamp = CURRENT_TIMESTAMP, decision_remarks = ?
       WHERE id = ?`,
      [decision, remarks || `Student ${decision.toLowerCase()} the offer via portal.`, offerId]
    );
    await recordOfferStatusChange(connection, {
      offerId, previousStatus: offer.status, nextStatus: decision,
      remarks: remarks || `Student ${decision.toLowerCase()} the offer via portal.`, changedBy: req.user.id
    });

    // Update Application Status accordingly
    const newAppStatus = decision === 'ACCEPTED' ? 'OFFER_ACCEPTED' : 'OFFER_DECLINED';
    await updateApplicationStatus(connection, {
      applicationId: offer.application_id, status: newAppStatus,
      userId: req.user.id, userRole: 'STUDENT'
    });

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: 'STUDENT',
      action: `OFFER_${decision}`,
      entity: 'offers',
      entityId: offerId,
      details: { decision, companyName: offer.company_name, ctc: offer.ctc }
    });

    res.json({
      success: true,
      message: `You have successfully ${decision.toLowerCase()} the campus placement offer from ${offer.company_name}.`
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  getProfile,
  updateProfile,
  updateAcademicRecord,
  addOrUpdateSkill,
  removeSkill,
  addCertification,
  removeCertification,
  uploadResume,
  setPrimaryResume,
  deleteResume,
  downloadResume,
  getMyApplications,
  getMyInterviews,
  getMyOffers,
  respondToOffer
};
