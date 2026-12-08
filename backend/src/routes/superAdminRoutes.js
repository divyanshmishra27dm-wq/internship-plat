const express = require('express');
const router = express.Router();
const {
  superAdminLogin,
  protectSuperAdmin,
  getAnalytics,
} = require('../controllers/superAdminController');

router.post('/login', superAdminLogin);
router.get('/analytics', protectSuperAdmin, getAnalytics);

module.exports = router;
