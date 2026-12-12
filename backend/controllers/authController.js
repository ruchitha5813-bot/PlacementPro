const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { z } = require('zod');
const { pool } = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { getJwtSecret } = require('../config/auth');

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function storeRefreshToken(userId, token) {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await pool.query(
    'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
    [userId, hashRefreshToken(token), expiresAt]
  );
}

const studentRegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  fullName: z.string().min(2),
  usn: z.string().min(4),
  departmentId: z.number().int().positive(),
  graduationYear: z.number().int().min(2020).max(2035),
  currentSemester: z.number().int().min(1).max(8).default(7),
  phone: z.string().optional(),
  degreeCgpa: z.number().min(0).max(10),
  activeBacklogs: z.number().int().min(0).default(0),
  totalBacklogs: z.number().int().min(0).default(0),
  tenthPercentage: z.number().min(0).max(100),
  twelfthPercentage: z.number().min(0).max(100).optional()
});

const recruiterRegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  companyName: z.string().min(2),
  designation: z.string().min(2),
  officialPhone: z.string().optional(),
  // The registration form submits empty optional inputs as "". Normalize
  // those values before URL validation so an omitted website stays optional.
  website: z.preprocess(
    value => typeof value === 'string' && value.trim() === '' ? undefined : value?.trim?.() ?? value,
    z.string().url().optional()
  ),
  industry: z.string().min(2),
  location: z.string().min(2),
  description: z.string().optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

function generateTokens(user) {
  const tokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role
  };

  const accessToken = jwt.sign(
    tokenPayload,
    getJwtSecret('JWT_SECRET'),
    { expiresIn: '8h' }
  );

  const refreshToken = jwt.sign(
    tokenPayload,
    getJwtSecret('JWT_REFRESH_SECRET'),
    { expiresIn: '7d' }
  );

  return { accessToken, refreshToken };
}

// 1. Student Registration
async function registerStudent(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const data = studentRegisterSchema.parse(req.body);

    await connection.beginTransaction();

    // Check existing email
    const [existingUsers] = await connection.query('SELECT id FROM users WHERE email = ?', [data.email]);
    if (existingUsers.length > 0) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
    }

    // Check existing USN
    const [existingStudents] = await connection.query('SELECT id FROM students WHERE usn = ?', [data.usn]);
    if (existingStudents.length > 0) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'A student with this USN is already registered.' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    // Insert user
    const [userRes] = await connection.query(
      `INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, 'STUDENT', 1)`,
      [data.email, passwordHash]
    );
    const userId = userRes.insertId;

    // Insert student
    const [studentRes] = await connection.query(
      `INSERT INTO students (user_id, usn, full_name, phone, department_id, graduation_year, current_semester, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [userId, data.usn, data.fullName, data.phone || null, data.departmentId, data.graduationYear, data.currentSemester]
    );
    const studentId = studentRes.insertId;

    // Insert academic record
    await connection.query(
      `INSERT INTO academic_records (student_id, tenth_percentage, twelfth_percentage, degree_cgpa, active_backlogs, total_backlogs)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [studentId, data.tenthPercentage, data.twelfthPercentage || null, data.degreeCgpa, data.activeBacklogs, data.totalBacklogs]
    );

    await connection.commit();

    await logAudit({
      userId,
      userRole: 'STUDENT',
      action: 'STUDENT_REGISTER',
      entity: 'students',
      entityId: studentId,
      details: { email: data.email, usn: data.usn }
    });

    await createNotification({
      userId,
      title: 'Welcome to PlacementPro!',
      message: 'Your student account has been registered successfully. Complete your profile and upload your resume to start applying.',
      type: 'SUCCESS',
      link: '/student/profile'
    });

    const userObj = { id: userId, email: data.email, role: 'STUDENT' };
    const tokens = generateTokens(userObj);
    await storeRefreshToken(userId, tokens.refreshToken);

    res.status(201).json({
      success: true,
      message: 'Student account registered successfully.',
      data: {
        user: { id: userId, email: data.email, role: 'STUDENT', studentId, fullName: data.fullName, usn: data.usn },
        ...tokens
      }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 2. Recruiter Registration
async function registerRecruiter(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const data = recruiterRegisterSchema.parse(req.body);

    await connection.beginTransaction();

    const [existingUsers] = await connection.query('SELECT id FROM users WHERE email = ?', [data.email]);
    if (existingUsers.length > 0) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    // Insert user
    const [userRes] = await connection.query(
      `INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, 'RECRUITER', 1)`,
      [data.email, passwordHash]
    );
    const userId = userRes.insertId;

    // Check or insert company
    let companyId;
    const [existingCompany] = await connection.query('SELECT id, status FROM companies WHERE name = ?', [data.companyName]);
    let recruiterAuthorized = false;
    let companyStatus = 'PENDING';
    if (existingCompany.length > 0) {
      companyId = existingCompany[0].id;
      companyStatus = existingCompany[0].status;
    } else {
      const [compRes] = await connection.query(
        `INSERT INTO companies (name, website, industry, location, official_email, contact_phone, description, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [data.companyName, data.website || null, data.industry, data.location, data.email, data.officialPhone || null, data.description || null]
      );
      companyId = compRes.insertId;
      recruiterAuthorized = true;
    }

    // Insert recruiter
    const [recruiterRes] = await connection.query(
      `INSERT INTO recruiters (user_id, company_id, designation, official_phone, is_authorized)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, companyId, data.designation, data.officialPhone || null, recruiterAuthorized ? 1 : 0]
    );

    await connection.commit();

    await logAudit({
      userId,
      userRole: 'RECRUITER',
      action: 'RECRUITER_REGISTER',
      entity: 'recruiters',
      entityId: recruiterRes.insertId,
      details: { email: data.email, companyName: data.companyName }
    });

    const userObj = { id: userId, email: data.email, role: 'RECRUITER' };
    const tokens = generateTokens(userObj);
    await storeRefreshToken(userId, tokens.refreshToken);

    res.status(201).json({
      success: true,
      message: recruiterAuthorized
        ? 'Recruiter account registered. The company must be verified before posting jobs.'
        : 'Recruiter account registered. An administrator must authorize this recruiter profile before company access is enabled.',
      data: {
        user: { id: userId, email: data.email, role: 'RECRUITER', companyId, companyName: data.companyName, companyStatus, isAuthorized: recruiterAuthorized },
        ...tokens
      }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

// 3. Login
async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body);

    const [users] = await pool.query(
      'SELECT id, email, password_hash, role, is_active FROM users WHERE email = ?',
      [data.email]
    );

    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Please verify your email and password.' });
    }

    const user = users[0];

    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact the administrator.' });
    }

    const isMatch = await bcrypt.compare(data.password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Please verify your email and password.' });
    }

    let roleData = {};

    if (user.role === 'STUDENT') {
      const [students] = await pool.query(
        `SELECT s.id AS studentId, s.usn, s.full_name, s.department_id, s.graduation_year, d.code AS department_code
         FROM students s JOIN departments d ON s.department_id = d.id WHERE s.user_id = ?`,
        [user.id]
      );
      if (students.length > 0) {
        roleData = {
          studentId: students[0].studentId,
          usn: students[0].usn,
          fullName: students[0].full_name,
          departmentId: students[0].department_id,
          departmentCode: students[0].department_code
        };
      }
    } else if (user.role === 'RECRUITER') {
      const [recruiters] = await pool.query(
        `SELECT r.id AS recruiterId, r.company_id, r.designation, r.is_authorized, c.name AS company_name, c.status AS company_status
         FROM recruiters r JOIN companies c ON r.company_id = c.id WHERE r.user_id = ?`,
        [user.id]
      );
      if (recruiters.length > 0) {
        roleData = {
          recruiterId: recruiters[0].recruiterId,
          companyId: recruiters[0].company_id,
          companyName: recruiters[0].company_name,
          companyStatus: recruiters[0].company_status,
          designation: recruiters[0].designation,
          isAuthorized: Boolean(recruiters[0].is_authorized)
        };
        if (!recruiters[0].is_authorized) {
          return res.status(403).json({ success: false, message: 'Recruiter access is awaiting placement administrator authorization.' });
        }
      } else {
        return res.status(403).json({ success: false, message: 'Recruiter profile is not available.' });
      }
    }

    const tokens = generateTokens(user);
    await storeRefreshToken(user.id, tokens.refreshToken);

    await logAudit({
      userId: user.id,
      userRole: user.role,
      action: 'USER_LOGIN',
      entity: 'users',
      entityId: user.id,
      details: { email: user.email }
    });

    res.json({
      success: true,
      message: 'Login successful.',
      data: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          ...roleData
        },
        ...tokens
      }
    });
  } catch (error) {
    next(error);
  }
}

// 4. Get Current User Profile (Me)
async function getCurrentUser(req, res, next) {
  try {
    const user = req.user;
    let details = {};

    if (user.role === 'STUDENT') {
      const [students] = await pool.query(
        `SELECT s.*, d.code AS department_code, d.name AS department_name,
                ar.tenth_percentage, ar.twelfth_percentage, ar.degree_cgpa, ar.active_backlogs, ar.total_backlogs
         FROM students s
         JOIN departments d ON s.department_id = d.id
         LEFT JOIN academic_records ar ON s.id = ar.student_id
         WHERE s.user_id = ?`,
        [user.id]
      );
      details = students[0] || {};
    } else if (user.role === 'RECRUITER') {
      const [recruiters] = await pool.query(
        `SELECT r.*, c.name AS company_name, c.logo AS company_logo, c.industry, c.location, c.status AS company_status
         FROM recruiters r
         JOIN companies c ON r.company_id = c.id
         WHERE r.user_id = ?`,
        [user.id]
      );
      details = recruiters[0] || {};
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        role: user.role,
        ...details
      }
    });
  } catch (error) {
    next(error);
  }
}

// 5. Refresh Token
async function refreshToken(req, res, next) {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ success: false, message: 'Refresh token is required.' });
    }

    const decoded = jwt.verify(token, getJwtSecret('JWT_REFRESH_SECRET'));
    const [users] = await pool.query('SELECT id, email, role, is_active FROM users WHERE id = ?', [decoded.userId]);

    if (users.length === 0 || !users[0].is_active) {
      return res.status(401).json({ success: false, message: 'Invalid or expired user session.' });
    }

    const [storedTokens] = await pool.query(
      'SELECT id FROM refresh_tokens WHERE user_id = ? AND token = ? AND expires_at > NOW()',
      [users[0].id, hashRefreshToken(token)]
    );
    if (storedTokens.length === 0) {
      return res.status(401).json({ success: false, message: 'Refresh token has been revoked or expired.' });
    }

    const newTokens = generateTokens(users[0]);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query('DELETE FROM refresh_tokens WHERE user_id = ? AND token = ?', [users[0].id, hashRefreshToken(token)]);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await connection.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
        [users[0].id, hashRefreshToken(newTokens.refreshToken), expiresAt]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    res.json({
      success: true,
      data: newTokens
    });
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid refresh token.' });
  }
}

async function logout(req, res, next) {
  try {
    const { token } = req.body;
    if (token) {
      try {
        const decoded = jwt.verify(token, getJwtSecret('JWT_REFRESH_SECRET'));
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = ? AND token = ?', [decoded.userId, hashRefreshToken(token)]);
      } catch (error) {
        if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') throw error;
      }
    }
    return res.json({ success: true, message: 'Session ended.' });
  } catch (error) {
    return next(error);
  }
}

// 6. Forgot Password
async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }

    const [users] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      // Don't reveal account existence for security
      return res.json({ success: true, message: 'If an account exists with this email, a reset token has been generated.' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 3600000); // 1 hour

    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?, ?, ?)`,
      [users[0].id, resetToken, expiresAt]
    );

    // In dev environment, return the token for testing convenience
    res.json({
      success: true,
      message: 'Password reset token generated.',
      ...(process.env.NODE_ENV === 'development' && { devResetToken: resetToken })
    });
  } catch (error) {
    next(error);
  }
}

// 7. Reset Password
async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'Valid token and new password (min 8 characters) are required.' });
    }

    const [tokens] = await pool.query(
      `SELECT id, user_id, expires_at, is_used FROM password_reset_tokens WHERE token = ?`,
      [token]
    );

    if (tokens.length === 0 || tokens[0].is_used || new Date(tokens[0].expires_at) < new Date()) {
      return res.status(400).json({ success: false, message: 'Password reset token is invalid or expired.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, tokens[0].user_id]);
    await pool.query('UPDATE password_reset_tokens SET is_used = 1 WHERE id = ?', [tokens[0].id]);

    await logAudit({
      userId: tokens[0].user_id,
      action: 'PASSWORD_RESET',
      entity: 'users',
      entityId: tokens[0].user_id
    });

    res.json({ success: true, message: 'Password reset successfully. You can now log in with your new password.' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  registerStudent,
  registerRecruiter,
  login,
  getCurrentUser,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword
};
