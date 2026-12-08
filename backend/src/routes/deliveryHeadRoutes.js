const express = require('express');
const router = express.Router();
const {
  getPoolsOverview,
  getStudents,
  getMentorsMaster,
  createMentor,
  updateMentor,
  getCentresMaster,
  createCentre,
  assignMentorToStudents,
  getDispatchedEmails,
} = require('../controllers/deliveryHeadController');
const { protect, authorize } = require('../middleware/auth');

// All routes require ADMIN role (or legacy DELIVERY_HEAD / PLACEMENT_TEAM)
router.use(protect);
router.use(authorize('ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'));

router.get('/pools-overview', getPoolsOverview);
router.get('/students', getStudents);
router.get('/mentors', getMentorsMaster);
router.post('/mentors', createMentor);
router.put('/mentors/:mentorId', updateMentor);
router.get('/centres', getCentresMaster);
router.post('/centres', createCentre);
router.post('/assign-mentor', assignMentorToStudents);
router.get('/dispatched-emails', getDispatchedEmails);

module.exports = router;
