const { pool } = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');

// 1. Schedule Interview with Conflict Detection
async function scheduleInterview(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const {
      roundId,
      applicationId,
      interviewerId,
      scheduledDate,
      startTime,
      endTime,
      mode = 'ONLINE',
      meetingLink,
      venue,
      notes
    } = req.body;

    await connection.beginTransaction();

    // 1. Check if candidate belongs to this round
    const [candidateCheck] = await connection.query(
      'SELECT id, status FROM round_candidates WHERE round_id = ? AND application_id = ?',
      [roundId, applicationId]
    );

    if (candidateCheck.length === 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Candidate is not enrolled in the specified recruitment round.'
      });
    }

    // 2. Prevent overlapping schedules for the interviewer
    if (interviewerId) {
      const [conflicts] = await connection.query(
        `SELECT id FROM interview_schedules
         WHERE interviewer_id = ? AND scheduled_date = ? AND status = 'SCHEDULED'
           AND ((start_time < ? AND end_time > ?) OR (start_time >= ? AND start_time < ?))`,
        [interviewerId, scheduledDate, endTime, startTime, startTime, endTime]
      );

      if (conflicts.length > 0) {
        await connection.rollback();
        return res.status(409).json({
          success: false,
          message: 'Schedule conflict: The selected interviewer already has an interview scheduled in this time slot.'
        });
      }
    }

    // 3. Insert Interview Schedule
    const [result] = await connection.query(
      `INSERT INTO interview_schedules 
        (round_id, application_id, interviewer_id, scheduled_date, start_time, end_time, mode, meeting_link, venue, notes, status, attendance)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED', 'PENDING')`,
      [roundId, applicationId, interviewerId || null, scheduledDate, startTime, endTime, mode, meetingLink || null, venue || null, notes || null]
    );
    const scheduleId = result.insertId;

    // Get candidate user details for notification
    const [candUser] = await connection.query(
      `SELECT s.user_id, s.full_name, rr.name AS round_name, c.name AS company_name
       FROM applications a
       JOIN students s ON a.student_id = s.id
       JOIN recruitment_rounds rr ON rr.id = ?
       JOIN placement_drives pd ON rr.drive_id = pd.id
       JOIN companies c ON pd.company_id = c.id
       WHERE a.id = ?`,
      [roundId, applicationId]
    );

    await connection.commit();

    if (candUser.length > 0) {
      await createNotification({
        userId: candUser[0].user_id,
        title: `Interview Scheduled: ${candUser[0].round_name}`,
        message: `Your interview for ${candUser[0].company_name} is scheduled on ${scheduledDate} from ${startTime} to ${endTime} (${mode}).`,
        type: 'INTERVIEW',
        link: '/student/interviews'
      });
    }

    await logAudit({
      userId: req.user.id,
      userRole: req.user.role,
      action: 'SCHEDULE_INTERVIEW',
      entity: 'interview_schedules',
      entityId: scheduleId,
      details: { scheduledDate, startTime, endTime, mode }
    });

    res.status(201).json({
      success: true,
      message: 'Interview scheduled successfully.',
      data: { scheduleId }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 2. Update Interview Schedule / Attendance
async function updateInterview(req, res, next) {
  try {
    const { id } = req.params;
    const { status, attendance, notes, meetingLink, venue, scheduledDate, startTime, endTime } = req.body;

    await pool.query(
      `UPDATE interview_schedules
       SET status = COALESCE(?, status),
           attendance = COALESCE(?, attendance),
           notes = COALESCE(?, notes),
           meeting_link = COALESCE(?, meeting_link),
           venue = COALESCE(?, venue),
           scheduled_date = COALESCE(?, scheduled_date),
           start_time = COALESCE(?, start_time),
           end_time = COALESCE(?, end_time)
       WHERE id = ?`,
      [status, attendance, notes, meetingLink, venue, scheduledDate, startTime, endTime, id]
    );

    res.json({ success: true, message: 'Interview schedule updated successfully.' });
  } catch (error) {
    next(error);
  }
}

// 3. Get Round Interviews
async function getRoundInterviews(req, res, next) {
  try {
    const { roundId } = req.params;

    const [interviews] = await pool.query(
      `SELECT isched.*, s.full_name AS student_name, s.usn, s.phone AS student_phone,
              itv.name AS interviewer_name, itv.designation AS interviewer_designation
       FROM interview_schedules isched
       JOIN applications a ON isched.application_id = a.id
       JOIN students s ON a.student_id = s.id
       LEFT JOIN interviewers itv ON isched.interviewer_id = itv.id
       WHERE isched.round_id = ?
       ORDER BY isched.scheduled_date ASC, isched.start_time ASC`,
      [roundId]
    );

    res.json({ success: true, data: interviews });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  scheduleInterview,
  updateInterview,
  getRoundInterviews
};
