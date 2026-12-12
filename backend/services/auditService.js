const { pool } = require('../config/db');

async function logAudit({ userId = null, userRole = null, action, entity, entityId = null, details = null, ipAddress = null }) {
  try {
    const detailsJson = details ? JSON.stringify(details) : null;
    await pool.query(
      `INSERT INTO audit_logs (user_id, user_role, action, entity, entity_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, userRole, action, entity, entityId, detailsJson, ipAddress]
    );
  } catch (error) {
    console.error('[AuditService] Failed to record audit log:', error.message);
  }
}

module.exports = {
  logAudit
};
