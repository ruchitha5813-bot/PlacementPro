const { pool } = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { updateApplicationStatus, recordOfferStatusChange } = require('../services/lifecycleService');

// 1. Generate Placement Offer for Candidate
async function createOffer(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const {
      applicationId,
      designation,
      ctc,
      salaryBreakdown,
      acceptanceDeadline
    } = req.body;
    const status = 'ISSUED';

    await connection.beginTransaction();

    // Verify application existence and company ownership
    const [apps] = await connection.query(
      `SELECT a.id, a.student_id, a.job_id, a.status, jp.company_id, c.name AS company_name, s.user_id, s.full_name
       FROM applications a
       JOIN job_postings jp ON a.job_id = jp.id
       JOIN companies c ON jp.company_id = c.id
       JOIN students s ON a.student_id = s.id
       WHERE a.id = ? FOR UPDATE`,
      [applicationId]
    );

    if (apps.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Application record not found.' });
    }

    const app = apps[0];

    if (!['SELECTED', 'OFFERED'].includes(app.status)) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'An offer can only be issued to a selected candidate.' });
    }

    const [priorOffers] = await connection.query('SELECT id, status FROM offers WHERE application_id = ? FOR UPDATE', [applicationId]);
    const previousOffer = priorOffers[0] || null;

    // Check recruiter authorization
    if (req.user.role === 'RECRUITER' && req.user.companyId !== app.company_id) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'Unauthorized. Candidate does not belong to your company drive.' });
    }

    const offerLetterPath = req.file ? `uploads/offers/${req.file.filename}` : null;
    const issueDate = new Date().toISOString().split('T')[0];
    const deadline = acceptanceDeadline || new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];

    // Insert or update offer
    const [offerRes] = await connection.query(
      `INSERT INTO offers 
        (application_id, student_id, job_id, company_id, designation, ctc, salary_breakdown, offer_letter_path, issue_date, acceptance_deadline, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        designation = VALUES(designation),
        ctc = VALUES(ctc),
        salary_breakdown = VALUES(salary_breakdown),
        offer_letter_path = COALESCE(VALUES(offer_letter_path), offer_letter_path),
        acceptance_deadline = VALUES(acceptance_deadline),
        status = VALUES(status),
        decision_timestamp = NULL,
        decision_remarks = NULL`,
      [
        applicationId,
        app.student_id,
        app.job_id,
        app.company_id,
        designation,
        ctc,
        salaryBreakdown ? JSON.stringify(salaryBreakdown) : null,
        offerLetterPath,
        issueDate,
        deadline,
        status
      ]
    );

    const offerId = offerRes.insertId || previousOffer?.id;
    if (previousOffer && previousOffer.status !== status) {
      await recordOfferStatusChange(connection, {
        offerId, previousStatus: previousOffer.status, nextStatus: status,
        remarks: 'Offer updated by recruiter.', changedBy: req.user.id
      });
    }

    // Update application status to OFFERED
    if (status === 'ISSUED') {
      await updateApplicationStatus(connection, {
        applicationId, status: 'OFFERED', userId: req.user.id, userRole: req.user.role
      });

      await createNotification({
        userId: app.user_id,
        title: `Offer Received: ${app.company_name}!`,
        message: `Congratulations! ${app.company_name} has extended an offer for ${designation} (CTC: ₹${ctc} LPA). Review and accept before ${deadline}.`,
        type: 'OFFER',
        link: '/student/offers'
      });
    }

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      userRole: req.user.role,
      action: 'GENERATE_OFFER',
      entity: 'offers',
      entityId: offerId || applicationId,
      details: { companyName: app.company_name, ctc, designation }
    });

    res.status(201).json({
      success: true,
      message: 'Placement offer generated and released to candidate.',
      data: { offerId: offerId || applicationId, designation, ctc, status }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 2. Get Offers for Recruiter Company
async function getCompanyOffers(req, res, next) {
  try {
    const companyId = req.user.companyId;

    const [offers] = await pool.query(
      `SELECT o.*, s.full_name AS student_name, s.usn, s.phone AS student_phone,
              d.code AS department_code, jp.title AS job_title
       FROM offers o
       JOIN students s ON o.student_id = s.id
       JOIN departments d ON s.department_id = d.id
       JOIN job_postings jp ON o.job_id = jp.id
       WHERE o.company_id = ?
       ORDER BY o.created_at DESC`,
      [companyId]
    );

    res.json({ success: true, count: offers.length, data: offers });
  } catch (error) {
    next(error);
  }
}

// 3. Revoke Offer
async function revokeOffer(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const { id } = req.params;
    const { reason = 'Revoked by employer' } = req.body;

    await connection.beginTransaction();
    const [offers] = await connection.query(
      'SELECT o.*, s.user_id FROM offers o JOIN students s ON o.student_id = s.id WHERE o.id = ? FOR UPDATE', [id]
    );
    if (offers.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Offer record not found.' });
    }
    const offer = offers[0];
    if (req.user.role === 'RECRUITER' && req.user.companyId !== offer.company_id) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'You cannot revoke an offer from another company.' });
    }

    await connection.query('UPDATE offers SET status = ?, decision_remarks = ? WHERE id = ?', ['REVOKED', reason, id]);
    await recordOfferStatusChange(connection, {
      offerId: id, previousStatus: offer.status, nextStatus: 'REVOKED', remarks: reason, changedBy: req.user.id
    });
    await updateApplicationStatus(connection, {
      applicationId: offer.application_id, status: 'REJECTED', userId: req.user.id, userRole: req.user.role
    });
    await connection.commit();

    await createNotification({
      userId: offer.user_id,
      title: 'Offer Revoked Notice',
      message: `Your placement offer for ${offers[0].designation} has been revoked. Reason: ${reason}`,
      type: 'ALERT',
      link: '/student/offers'
    });

    res.json({ success: true, message: 'Offer successfully revoked.' });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  createOffer,
  getCompanyOffers,
  revokeOffer
};
