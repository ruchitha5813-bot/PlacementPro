const applicationAuditFields = new Set(['rejection_reason', 'withdrawal_reason']);

async function updateApplicationStatus(connection, { applicationId, status, userId, userRole, fields = {} }) {
  const [applications] = await connection.query(
    'SELECT id, student_id, job_id, status FROM applications WHERE id = ? FOR UPDATE',
    [applicationId]
  );
  if (!applications.length) return null;

  const application = applications[0];
  const entries = Object.entries(fields).filter(([column]) => applicationAuditFields.has(column));
  const assignments = ['status = ?'];
  const values = [status];
  for (const [column, value] of entries) {
    assignments.push(`${column} = ?`);
    values.push(value);
  }
  values.push(applicationId);
  await connection.query(`UPDATE applications SET ${assignments.join(', ')} WHERE id = ?`, values);

  if (application.status !== status) {
    const details = JSON.stringify({
      student_id: application.student_id,
      job_id: application.job_id,
      previous_status: application.status,
      new_status: status
    });
    await connection.query(
      `INSERT INTO audit_logs (user_id, user_role, action, entity, entity_id, details)
       VALUES (?, ?, 'APPLICATION_STATUS_CHANGE', 'applications', ?, ?)`,
      [userId || null, userRole || 'SYSTEM', application.id, details]
    );
  }
  return { ...application, nextStatus: status };
}

async function recordOfferStatusChange(connection, { offerId, previousStatus, nextStatus, remarks, changedBy = null }) {
  if (previousStatus === nextStatus) return;
  await connection.query(
    `INSERT INTO offer_history (offer_id, previous_status, new_status, remarks, changed_by, changed_at)
     VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    [offerId, previousStatus, nextStatus, remarks || 'Status transitioned', changedBy]
  );
}

async function syncRoundCandidateResult(connection, roundCandidateId, isQualified) {
  const status = isQualified ? 'SHORTLISTED' : 'REJECTED';
  await connection.query('UPDATE round_candidates SET status = ? WHERE id = ?', [status, roundCandidateId]);
}

module.exports = { updateApplicationStatus, recordOfferStatusChange, syncRoundCandidateResult };
