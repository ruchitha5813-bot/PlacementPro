const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const {
  getDriveRounds,
  addRound,
  updateRound,
  getRoundCandidates,
  evaluateCandidate,
  publishRoundResults
} = require('../controllers/roundController');

router.use(authenticateToken);

// View rounds
router.get('/drive/:driveId', getDriveRounds);
router.get('/:roundId/candidates', requireRole(['RECRUITER', 'ADMIN']), getRoundCandidates);

// Manage rounds & evaluation
router.post('/drive/:driveId', requireRole(['RECRUITER', 'ADMIN']), addRound);
router.put('/:roundId', requireRole(['RECRUITER', 'ADMIN']), updateRound);
router.post('/:roundId/evaluate', requireRole(['RECRUITER', 'ADMIN']), evaluateCandidate);
router.post('/:roundId/publish-results', requireRole(['RECRUITER', 'ADMIN']), publishRoundResults);

module.exports = router;
