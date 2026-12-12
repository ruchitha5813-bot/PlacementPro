const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const {
  getDashboard,
  getCompanyProfile,
  updateCompanyProfile,
  createJob,
  updateJob,
  getJobApplicants,
  shortlistCandidate,
  rejectCandidate,
  getInterviewers,
  addInterviewer
} = require('../controllers/recruiterController');

router.use(authenticateToken);
router.use(requireRole(['RECRUITER', 'ADMIN']));

router.get('/dashboard', getDashboard);
router.get('/company', getCompanyProfile);
router.put('/company', updateCompanyProfile);
router.post('/jobs', createJob);
router.put('/jobs/:jobId', requireRole('RECRUITER'), updateJob);
router.get('/jobs/:jobId/applicants', getJobApplicants);
router.post('/applications/:applicationId/shortlist', shortlistCandidate);
router.post('/applications/:applicationId/reject', rejectCandidate);

router.get('/interviewers', getInterviewers);
router.post('/interviewers', addInterviewer);

module.exports = router;
