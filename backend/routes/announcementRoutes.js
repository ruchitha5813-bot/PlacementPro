const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { getAnnouncements } = require('../controllers/adminController');

const router = express.Router();

// Signed-in users can read notices for their role; the role filter is taken
// from the verified token, never from a query parameter supplied by the client.
router.get('/', authenticateToken, (req, res, next) => {
  req.query.targetRole = req.user.role;
  return getAnnouncements(req, res, next);
});

module.exports = router;
