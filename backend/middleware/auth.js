const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { getJwtSecret } = require('../config/auth');

async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Authentication token missing.'
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret('JWT_SECRET'));
    
    // Check if user is still active in database
    const [users] = await pool.query(
      'SELECT id, email, role, is_active FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (users.length === 0 || !users[0].is_active) {
      return res.status(401).json({
        success: false,
        message: 'Account is inactive, suspended, or does not exist.'
      });
    }

    req.user = users[0];

    // If student, attach student_id
    if (req.user.role === 'STUDENT') {
      const [students] = await pool.query('SELECT id, usn, full_name, department_id FROM students WHERE user_id = ?', [req.user.id]);
      if (students.length > 0) {
        req.user.studentId = students[0].id;
        req.user.usn = students[0].usn;
        req.user.fullName = students[0].full_name;
        req.user.departmentId = students[0].department_id;
      }
    }

    // If recruiter, attach recruiter_id and company_id
    if (req.user.role === 'RECRUITER') {
      const [recruiters] = await pool.query(
        'SELECT r.id, r.company_id, r.is_authorized, c.status AS company_status, c.name AS company_name ' +
        'FROM recruiters r JOIN companies c ON r.company_id = c.id WHERE r.user_id = ?',
        [req.user.id]
      );
      if (recruiters.length === 0) {
        return res.status(403).json({ success: false, message: 'Recruiter profile is not available.' });
      }
      if (!recruiters[0].is_authorized) {
        return res.status(403).json({ success: false, message: 'Recruiter access has been disabled. Contact the placement administrator.' });
      }
      req.user.recruiterId = recruiters[0].id;
      req.user.companyId = recruiters[0].company_id;
      req.user.companyName = recruiters[0].company_name;
      req.user.companyStatus = recruiters[0].company_status;
      req.user.isAuthorized = recruiters[0].is_authorized;
    }

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Authentication session expired. Please log in again.'
      });
    }
    return res.status(403).json({
      success: false,
      message: 'Invalid or forged authentication token.'
    });
  }
}

function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. This operation requires one of the following roles: [${roles.join(', ')}].`
      });
    }

    next();
  };
}

module.exports = {
  authenticateToken,
  requireRole
};
