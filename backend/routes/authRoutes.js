const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const {
  registerStudent,
  registerRecruiter,
  login,
  getCurrentUser,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword
} = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');

// Rate limiting for auth endpoints (prevents brute-force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 attempts per window
  message: { success: false, message: 'Too many login or registration attempts. Please try again after 15 minutes.' }
});

router.post('/register-student', authLimiter, registerStudent);
router.post('/register-recruiter', authLimiter, registerRecruiter);
router.post('/login', authLimiter, login);
router.get('/me', authenticateToken, getCurrentUser);
router.post('/refresh-token', refreshToken);
router.post('/logout', logout);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);

module.exports = router;
