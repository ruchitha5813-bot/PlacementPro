const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const {
  getAdminOverview,
  getStudents,
  verifyStudent,
  toggleUserStatus,
  getCompanies,
  reviewCompany,
  getJobApprovals,
  reviewJob,
  getRecruiterDetail,
  getRecruiters,
  updateRecruiterAccess,
  getCompanyDetail,
  getStudentDetail,
  getApplications,
  getApplicationDetail,
  createPlacementDrive,
  getPlacementDrives,
  updatePlacementDrive,
  getDepartments,
  createDepartment,
  getPolicies,
  updatePolicy,
  getAuditLogs,
  getAnnouncements,
  createAnnouncement,
  deleteAnnouncement
} = require('../controllers/adminController');

router.use(authenticateToken);
router.use(requireRole('ADMIN'));

router.get('/overview', getAdminOverview);
router.get('/students', getStudents);
router.get('/students/:id', getStudentDetail);
router.put('/students/:id/verify', verifyStudent);
router.put('/users/:userId/status', toggleUserStatus);

router.get('/companies', getCompanies);
router.get('/companies/:id', getCompanyDetail);
router.put('/companies/:id/review', reviewCompany);
router.get('/jobs', getJobApprovals);
router.put('/jobs/:id/review', reviewJob);
router.get('/recruiters', getRecruiters);
router.get('/recruiters/:id', getRecruiterDetail);
router.put('/recruiters/:id/access', updateRecruiterAccess);
router.get('/drives', getPlacementDrives);
router.post('/drives', createPlacementDrive);
router.put('/drives/:id', updatePlacementDrive);
router.get('/applications', getApplications);
router.get('/applications/:id', getApplicationDetail);

router.get('/departments', getDepartments);
router.post('/departments', createDepartment);

router.get('/policies', getPolicies);
router.put('/policies/:id', updatePolicy);

router.get('/audit-logs', getAuditLogs);

router.get('/announcements', getAnnouncements);
router.post('/announcements', createAnnouncement);
router.delete('/announcements/:id', deleteAnnouncement);

module.exports = router;
