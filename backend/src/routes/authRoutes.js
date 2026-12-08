const express = require('express');
const router = express.Router();
const { login, getProfile, getDemoAccounts } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/login', login);
router.get('/profile', protect, getProfile);
router.get('/demo-accounts', getDemoAccounts);

module.exports = router;
