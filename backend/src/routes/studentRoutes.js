const express = require('express');
const router = express.Router();
const {
  getStudentDashboard,
  markAttendance,
  getAttendanceHistory,
  getGoals,
  submitGoal,
  createActivityLog,
  getActivityLogs,
  applyLeave,
  getLeaveRequests,
} = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/auth');

// All routes require EMPLOYEE (Student) role
router.use(protect);
router.use(authorize('EMPLOYEE'));

router.get('/dashboard', getStudentDashboard);
router.post('/attendance/mark', markAttendance);
router.get('/attendance/history', getAttendanceHistory);
router.get('/goals', getGoals);
router.put('/goals/:goalId/submit', submitGoal);
router.post('/activities', createActivityLog);
router.get('/activities', getActivityLogs);
router.post('/leaves', applyLeave);
router.get('/leaves', getLeaveRequests);

module.exports = router;
