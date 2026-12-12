const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const {
  getProfile,
  updateProfile,
  updateAcademicRecord,
  addOrUpdateSkill,
  removeSkill,
  addCertification,
  removeCertification,
  uploadResume,
  setPrimaryResume,
  deleteResume,
  downloadResume,
  getMyApplications,
  getMyInterviews,
  getMyOffers,
  respondToOffer
} = require('../controllers/studentController');

// All student routes require valid JWT and STUDENT role (except download which allows recruiter/admin)
router.get('/resumes/download/:id', authenticateToken, downloadResume);

router.use(authenticateToken);
router.use(requireRole('STUDENT'));

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/academic', updateAcademicRecord);

router.post('/skills', addOrUpdateSkill);
router.delete('/skills/:skillId', removeSkill);

router.post('/certifications', addCertification);
router.delete('/certifications/:id', removeCertification);

router.post('/resumes', upload.single('resume'), uploadResume);
router.put('/resumes/:id/primary', setPrimaryResume);
router.delete('/resumes/:id', deleteResume);

router.get('/applications', getMyApplications);
router.get('/interviews', getMyInterviews);
router.get('/offers', getMyOffers);
router.post('/offers/:offerId/decision', respondToOffer);

module.exports = router;
