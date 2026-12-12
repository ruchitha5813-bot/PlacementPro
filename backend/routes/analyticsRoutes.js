const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const { getPlacementAnalytics, exportReport } = require('../controllers/analyticsController');

router.use(authenticateToken);
// Recruiter and Admin can access analytics
router.use(requireRole(['ADMIN', 'RECRUITER']));

router.get('/dashboard', getPlacementAnalytics);
router.get('/export', exportReport);

module.exports = router;
