const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const {
  createOffer,
  getCompanyOffers,
  revokeOffer
} = require('../controllers/offerController');

router.use(authenticateToken);
router.use(requireRole(['RECRUITER', 'ADMIN']));

router.post('/', upload.single('offer_letter'), createOffer);
router.get('/company', getCompanyOffers);
router.post('/:id/revoke', revokeOffer);

module.exports = router;
