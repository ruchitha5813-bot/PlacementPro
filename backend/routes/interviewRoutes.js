const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const {
  scheduleInterview,
  updateInterview,
  getRoundInterviews
} = require('../controllers/interviewController');

router.use(authenticateToken);
router.use(requireRole(['RECRUITER', 'ADMIN']));

router.post('/schedule', scheduleInterview);
router.put('/:id', updateInterview);
router.get('/round/:roundId', getRoundInterviews);

module.exports = router;
