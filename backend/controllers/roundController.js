const { pool } = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { updateApplicationStatus, syncRoundCandidateResult } = require('../services/lifecycleService');

// 1. Get Rounds for a Placement Drive
async function getDriveRounds(req, res, next) {
  try {
    const { driveId } = req.params;

    const [rounds] = await pool.query(
      `SELECT rr.*,
              COUNT(DISTINCT rc.id) AS total_candidates,
              SUM(CASE WHEN rc.status = 'SHORTLISTED' THEN 1 ELSE 0 END) AS shortlisted_count,
              SUM(CASE WHEN rc.status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected_count,
              SUM(CASE WHEN rc.status = 'ATTENDED' THEN 1 ELSE 0 END) AS attended_count,
              AVG(rres.marks_obtained) AS avg_marks
       FROM recruitment_rounds rr
       LEFT JOIN round_candidates rc ON rr.id = rc.round_id
       LEFT JOIN round_results rres ON rc.id = rres.round_candidate_id
       WHERE rr.drive_id = ?
       GROUP BY rr.id
       ORDER BY rr.round_number ASC`,
      [driveId]
    );

    res.json({ success: true, data: rounds });
  } catch (error) {
    next(error);
  }
}

// 2. Add a Dynamic Round to Drive
async function addRound(req, res, next) {
  try {
    const { driveId } = req.params;
    const {
      roundNumber,
      name,
      roundType,
      description,
      roundDate,
      startTime,
      endTime,
      venueOrLink,
      maxMarks = 100,
      qualifyingMarks = 40
    } = req.body;

    const [result] = await pool.query(
      `INSERT INTO recruitment_rounds
        (drive_id, round_number, name, round_type, description, round_date, start_time, end_time, venue_or_link, max_marks, qualifying_marks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [driveId, roundNumber, name, roundType, description || null, roundDate || null, startTime || null, endTime || null, venueOrLink || null, maxMarks, qualifyingMarks]
    );

    res.status(201).json({
      success: true,
      message: 'Recruitment round configured successfully.',
      data: { roundId: result.insertId }
    });
  } catch (error) {
    next(error);
  }
}

// 3. Update Round Configuration
async function updateRound(req, res, next) {
  try {
    const { roundId } = req.params;
    const {
      name,
      roundType,
      description,
      roundDate,
      startTime,
      endTime,
      venueOrLink,
      maxMarks,
      qualifyingMarks,
      isActive,
      isCompleted
    } = req.body;

    await pool.query(
      `UPDATE recruitment_rounds
       SET name = COALESCE(?, name),
           round_type = COALESCE(?, round_type),
           description = COALESCE(?, description),
           round_date = COALESCE(?, round_date),
           start_time = COALESCE(?, start_time),
           end_time = COALESCE(?, end_time),
           venue_or_link = COALESCE(?, venue_or_link),
           max_marks = COALESCE(?, max_marks),
           qualifying_marks = COALESCE(?, qualifying_marks),
           is_active = COALESCE(?, is_active),
           is_completed = COALESCE(?, is_completed)
       WHERE id = ?`,
      [name, roundType, description, roundDate, startTime, endTime, venueOrLink, maxMarks, qualifyingMarks, isActive, isCompleted, roundId]
    );

    res.json({ success: true, message: 'Round details updated successfully.' });
  } catch (error) {
    next(error);
  }
}

// 4. Get Candidates in a Specific Round
async function getRoundCandidates(req, res, next) {
  try {
    const { roundId } = req.params;

    const [candidates] = await pool.query(
      `SELECT rc.id AS roundCandidateId, rc.status AS roundCandidateStatus, rc.created_at AS invitedAt,
              a.id AS applicationId, a.status AS applicationStatus,
              s.id AS studentId, s.usn, s.full_name, s.phone, s.graduation_year,
              d.code AS department_code, d.name AS department_name,
              ar.degree_cgpa, ar.active_backlogs,
              r.id AS resumeId, r.title AS resumeTitle,
              rres.id AS resultId, rres.marks_obtained, rres.is_qualified, rres.feedback,
              rres.technical_score, rres.communication_score, rres.decision_remarks, rres.is_published
       FROM round_candidates rc
       JOIN applications a ON rc.application_id = a.id
       JOIN students s ON a.student_id = s.id
       JOIN departments d ON s.department_id = d.id
       LEFT JOIN academic_records ar ON s.id = ar.student_id
       LEFT JOIN resumes r ON a.resume_id = r.id
       LEFT JOIN round_results rres ON rc.id = rres.round_candidate_id
       WHERE rc.round_id = ?
       ORDER BY rc.created_at ASC`,
      [roundId]
    );

    res.json({ success: true, data: candidates });
  } catch (error) {
    next(error);
  }
}

// 5. Evaluate Candidate Marks & Feedback (Enforces 0 <= marks <= maxMarks)
async function evaluateCandidate(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const { roundId } = req.params;
    const {
      roundCandidateId,
      applicationId,
      marksObtained,
      isQualified,
      feedback,
      technicalScore,
      communicationScore,
      decisionRemarks
    } = req.body;

    await connection.beginTransaction();

    // Check round limits
    const [rounds] = await connection.query(
      'SELECT id, max_marks, qualifying_marks, name FROM recruitment_rounds WHERE id = ?',
      [roundId]
    );

    if (rounds.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Recruitment round not found.' });
    }

    const round = rounds[0];

    // Validate marks
    if (marksObtained !== undefined && marksObtained !== null) {
      const numMarks = parseFloat(marksObtained);
      if (isNaN(numMarks) || numMarks < 0 || numMarks > round.max_marks) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `Marks obtained must be between 0 and maximum round marks (${round.max_marks}).`
        });
      }
    }

    // Auto-compute qualification if not explicitly provided
    let qualifiedFlag = isQualified;
    if (qualifiedFlag === undefined || qualifiedFlag === null) {
      qualifiedFlag = parseFloat(marksObtained) >= parseFloat(round.qualifying_marks);
    }

    // Insert or update round result
    await connection.query(
      `INSERT INTO round_results 
        (round_candidate_id, round_id, application_id, marks_obtained, is_qualified, feedback, technical_score, communication_score, decision_remarks, evaluated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        marks_obtained = VALUES(marks_obtained),
        is_qualified = VALUES(is_qualified),
        feedback = VALUES(feedback),
        technical_score = VALUES(technical_score),
        communication_score = VALUES(communication_score),
        decision_remarks = VALUES(decision_remarks),
        evaluated_by = VALUES(evaluated_by)`,
      [
        roundCandidateId,
        roundId,
        applicationId,
        marksObtained,
        qualifiedFlag ? 1 : 0,
        feedback || null,
        technicalScore || null,
        communicationScore || null,
        decisionRemarks || null,
        req.user.id
      ]
    );

    // Update round_candidates status
    await syncRoundCandidateResult(connection, roundCandidateId, Boolean(qualifiedFlag));

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: 'RECRUITER',
      action: 'EVALUATE_CANDIDATE',
      entity: 'round_results',
      entityId: roundCandidateId,
      details: { roundId, marksObtained, qualified: qualifiedFlag }
    });

    res.json({
      success: true,
      message: 'Candidate evaluation recorded successfully.',
      data: { isQualified: qualifiedFlag, marksObtained }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 6. Publish Results & Automatically Progress Qualified Candidates to Next Round
async function publishRoundResults(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const { roundId } = req.params;

    await connection.beginTransaction();

    // Fetch current round and drive details
    const [rounds] = await connection.query(
      `SELECT rr.*, pd.id AS drive_id, pd.job_id, jp.title AS job_title, c.name AS company_name
       FROM recruitment_rounds rr
       JOIN placement_drives pd ON rr.drive_id = pd.id
       JOIN job_postings jp ON pd.job_id = jp.id
       JOIN companies c ON jp.company_id = c.id
       WHERE rr.id = ? FOR UPDATE`,
      [roundId]
    );

    if (rounds.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Recruitment round not found.' });
    }

    const currentRound = rounds[0];

    // Mark all evaluated results as published
    await connection.query(
      `UPDATE round_results SET is_published = 1 WHERE round_id = ?`,
      [roundId]
    );

    // Mark current round as completed
    await connection.query(
      `UPDATE recruitment_rounds SET is_completed = 1, is_active = 0 WHERE id = ?`,
      [roundId]
    );

    // Find the next round in sequence
    const [nextRounds] = await connection.query(
      `SELECT * FROM recruitment_rounds 
       WHERE drive_id = ? AND round_number > ? 
       ORDER BY round_number ASC LIMIT 1`,
      [currentRound.drive_id, currentRound.round_number]
    );

    const hasNextRound = nextRounds.length > 0;
    const nextRound = hasNextRound ? nextRounds[0] : null;

    if (nextRound) {
      // Activate next round
      await connection.query('UPDATE recruitment_rounds SET is_active = 1 WHERE id = ?', [nextRound.id]);
    }

    // Get all qualified candidates from this round
    const [qualifiedCandidates] = await connection.query(
      `SELECT rc.application_id, a.student_id, s.user_id, rres.marks_obtained
       FROM round_candidates rc
       JOIN round_results rres ON rc.id = rres.round_candidate_id
       JOIN applications a ON rc.application_id = a.id
       JOIN students s ON a.student_id = s.id
       WHERE rc.round_id = ? AND rres.is_qualified = 1`,
      [roundId]
    );

    // Get all non-qualified (rejected) candidates to update application status
    const [rejectedCandidates] = await connection.query(
      `SELECT rc.application_id, a.student_id, s.user_id
       FROM round_candidates rc
       JOIN round_results rres ON rc.id = rres.round_candidate_id
       JOIN applications a ON rc.application_id = a.id
       JOIN students s ON a.student_id = s.id
       WHERE rc.round_id = ? AND rres.is_qualified = 0`,
      [roundId]
    );

    for (const cand of rejectedCandidates) {
      await updateApplicationStatus(connection, {
        applicationId: cand.application_id,
        status: 'REJECTED',
        userId: req.user.id,
        userRole: 'RECRUITER',
        fields: { rejection_reason: `Did not qualify ${currentRound.name}` }
      });
      await createNotification({
        userId: cand.user_id,
        title: `${currentRound.name} Results Published`,
        message: `Evaluation for ${currentRound.name} (${currentRound.company_name}) has been published. Status: Not Qualified.`,
        type: 'ROUND',
        link: '/student/applications'
      });
    }

    let progressedCount = 0;
    for (const cand of qualifiedCandidates) {
      if (hasNextRound) {
        // Enroll into next round
        await connection.query(
          `INSERT INTO round_candidates (round_id, application_id, status)
           VALUES (?, ?, 'INVITED')
           ON DUPLICATE KEY UPDATE status = 'INVITED'`,
          [nextRound.id, cand.application_id]
        );

        await updateApplicationStatus(connection, {
          applicationId: cand.application_id,
          status: 'IN_PROGRESS',
          userId: req.user.id,
          userRole: 'RECRUITER'
        });

        await createNotification({
          userId: cand.user_id,
          title: `Progressed to ${nextRound.name}!`,
          message: `Congratulations! You qualified ${currentRound.name} and have advanced to ${nextRound.name} for ${currentRound.company_name}.`,
          type: 'SUCCESS',
          link: '/student/applications'
        });
      } else {
        // Final Round: Mark application as SELECTED!
        await updateApplicationStatus(connection, {
          applicationId: cand.application_id,
          status: 'SELECTED',
          userId: req.user.id,
          userRole: 'RECRUITER'
        });

        await createNotification({
          userId: cand.user_id,
          title: `Selected by ${currentRound.company_name}!`,
          message: `Congratulations! You have successfully completed all recruitment rounds and have been SELECTED for ${currentRound.job_title}.`,
          type: 'SUCCESS',
          link: '/student/applications'
        });
      }
      progressedCount++;
    }

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: 'RECRUITER',
      action: 'PUBLISH_ROUND_RESULTS',
      entity: 'recruitment_rounds',
      entityId: roundId,
      details: {
        roundName: currentRound.name,
        qualifiedCount: qualifiedCandidates.length,
        rejectedCount: rejectedCandidates.length,
        nextRound: nextRound ? nextRound.name : 'FINAL_SELECTION'
      }
    });

    res.json({
      success: true,
      message: `Results published successfully. ${progressedCount} qualified candidate(s) ${hasNextRound ? `progressed to ${nextRound.name}` : 'marked as Finally Selected'}.`,
      data: {
        roundCompleted: currentRound.name,
        nextRound: nextRound ? nextRound.name : null,
        progressedCount
      }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  getDriveRounds,
  addRound,
  updateRound,
  getRoundCandidates,
  evaluateCandidate,
  publishRoundResults
};
