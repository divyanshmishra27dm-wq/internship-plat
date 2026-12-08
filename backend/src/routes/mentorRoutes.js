const express = require('express');
const router = express.Router();
const {
  getMentorDashboard,
  getAssignedMentees,
  getMenteeDetails,
  getPendingGoals,
  reviewGoal,
  getPendingLeaves,
  reviewLeave,
  submitHireabilityDecision,
  getMentorEmails,
  getPendingAttendanceRequests,
  reviewAttendanceRequest,
} = require('../controllers/mentorController');
const { protect, authorize } = require('../middleware/auth');

// All routes require MENTOR role
router.use(protect);
router.use(authorize('MENTOR'));

router.get('/dashboard', getMentorDashboard);
router.get('/mentees', getAssignedMentees);
router.get('/mentees/:menteeId', getMenteeDetails);
router.get('/goals', getPendingGoals);
router.put('/goals/:goalId/review', reviewGoal);
router.get('/leaves', getPendingLeaves);
router.put('/leaves/:leaveId/review', reviewLeave);
router.get('/attendance-requests', getPendingAttendanceRequests);
router.put('/attendance-requests/:attendanceId/review', reviewAttendanceRequest);
router.put('/mentees/:menteeId/hireability', submitHireabilityDecision);
router.get('/emails', getMentorEmails);

module.exports = router;
