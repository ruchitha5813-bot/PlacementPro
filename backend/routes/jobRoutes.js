const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const {
  getJobs,
  getJobById,
  checkEligibility,
  applyForJob,
  withdrawApplication
} = require('../controllers/jobController');

// Optional auth on browse / get details so guests can see jobs, but logged-in students get eligibility badges
router.get('/', (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authenticateToken(req, res, next);
  }
  next();
}, getJobs);

router.get('/:id', (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authenticateToken(req, res, next);
  }
  next();
}, getJobById);

// Student actions require JWT + STUDENT role
router.get('/:id/check-eligibility', authenticateToken, requireRole('STUDENT'), checkEligibility);
router.post('/:id/apply', authenticateToken, requireRole('STUDENT'), applyForJob);
router.post('/:id/withdraw', authenticateToken, requireRole('STUDENT'), withdrawApplication);

module.exports = router;
