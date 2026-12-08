const StudentProfile = require('../models/StudentProfile');
const Goal = require('../models/Goal');
const Attendance = require('../models/Attendance');
const ActivityLog = require('../models/ActivityLog');
const LeaveRequest = require('../models/LeaveRequest');
const Centre = require('../models/Centre');

// Helper to check if a date string 'YYYY-MM-DD' is a Saturday or Sunday
const isWeekend = (dateStr) => {
  if (!dateStr) return false;
  const parts = dateStr.split('-');
  if (parts.length < 3) return false;
  const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  const day = d.getDay(); // 0 is Sunday, 6 is Saturday
  return day === 0 || day === 6;
};

// Helper to compute attendance percentage excluding weekends and holidays
const calculateAttendancePercentage = (records) => {
  const workingRecords = records.filter(a => !isWeekend(a.date) && a.status !== 'HOLIDAY');
  if (workingRecords.length === 0) return 100;
  let totalScore = 0;
  workingRecords.forEach(a => {
    if (a.status === 'PRESENT') totalScore += 1;
    else if (a.status === 'PARTIAL') totalScore += 0.5;
  });
  return Math.round((totalScore / workingRecords.length) * 100);
};

// Helper to get student profile from user
const getStudentProfileForUser = async (userId) => {
  return await StudentProfile.findOne({ user: userId })
    .populate({
      path: 'mentor',
      populate: { path: 'user', select: 'name email phone avatarUrl' }
    })
    .populate('centre');
};

// 1. Student Dashboard Info
const getStudentDashboard = async (req, res) => {
  try {
    const student = await getStudentProfileForUser(req.user._id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    // Attendance stats excluding weekends
    const todayStr = new Date().toISOString().split('T')[0];
    const todayAttendance = await Attendance.findOne({ student: student._id, date: todayStr });
    const allAttendance = await Attendance.find({ student: student._id });
    const workingAttendance = allAttendance.filter(a => !isWeekend(a.date) && a.status !== 'HOLIDAY');
    const presentCount = workingAttendance.filter(a => a.status === 'PRESENT').length;
    const attendancePct = calculateAttendancePercentage(allAttendance);

    // Goals stats
    const goals = await Goal.find({ student: student._id }).sort({ targetWeek: 1, createdAt: 1 });
    const completedGoalsCount = goals.filter(g => g.status === 'APPROVED').length;
    const submittedGoalsCount = goals.filter(g => g.status === 'SUBMITTED').length;

    // Recent activity logs
    const recentActivities = await ActivityLog.find({ student: student._id }).sort({ date: -1 }).limit(5);

    // Leaves
    const leaveRequests = await LeaveRequest.find({ student: student._id }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      student,
      stats: {
        isMarkedToday: !!todayAttendance,
        todayAttendance,
        totalAttendanceDays: workingAttendance.length,
        presentDays: presentCount,
        attendancePercentage: attendancePct,
        totalGoals: goals.length,
        completedGoals: completedGoalsCount,
        submittedGoals: submittedGoalsCount
      },
      goals,
      recentActivities,
      leaveRequests
    });
  } catch (err) {
    console.error('getStudentDashboard error:', err);
    return res.status(500).json({ success: false, message: 'Error fetching student dashboard', error: err.message });
  }
};

// 2. Mark Daily Attendance (supports PRESENT, PARTIAL, and past working day regularization)
const markAttendance = async (req, res) => {
  try {
    const student = await StudentProfile.findOne({ user: req.user._id })
      .populate('centre')
      .populate({
        path: 'mentor',
        populate: { path: 'user', select: 'name email phone' }
      });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const { date, status = 'PRESENT', latitude, longitude, deviceInfo, requestApproval, reason } = req.body;

    const targetDate = date || todayStr;

    // Check future date restriction
    if (targetDate > todayStr) {
      return res.status(400).json({
        success: false,
        message: 'Cannot mark attendance for future dates.'
      });
    }

    // Check weekend restriction (Saturday and Sunday are off)
    if (isWeekend(targetDate)) {
      return res.status(400).json({
        success: false,
        message: 'Attendance cannot be marked on weekends (Saturday and Sunday are non-working days).'
      });
    }

    if (!['PRESENT', 'PARTIAL', 'ABSENT', 'LEAVE', 'PENDING_APPROVAL'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid attendance status. Allowed: PRESENT, PARTIAL, ABSENT, LEAVE, PENDING_APPROVAL.'
      });
    }

    if (!student.centre) {
      return res.status(400).json({
        success: false,
        message: 'No assigned branch centre found for your profile. Please contact the Placement Team.'
      });
    }

    if (!latitude || !longitude) {
      return res.status(400).json({
        success: false,
        message: 'GPS location (latitude & longitude) is required. Attendance can only be marked within 100m of your assigned branch, or submitted for supervisor approval.'
      });
    }

    // Calculate distance to assigned branch and enforce 100m geo-fence radius
    let distanceMeters = null;
    let isGeoVerified = false;
    const allowedRadius = 100; // Mandatory 100m geo-fence radius

    if (student.centre.latitude && student.centre.longitude) {
      const R = 6371e3; // metres
      const φ1 = (student.centre.latitude * Math.PI) / 180;
      const φ2 = (latitude * Math.PI) / 180;
      const Δφ = ((latitude - student.centre.latitude) * Math.PI) / 180;
      const Δλ = ((longitude - student.centre.longitude) * Math.PI) / 180;

      const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
                Math.cos(φ1) * Math.cos(φ2) *
                Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      distanceMeters = Math.round(R * c);
      isGeoVerified = distanceMeters <= allowedRadius;

      // Handle out-of-office / out-of-range approval workflow
      if (!isGeoVerified || requestApproval) {
        if (requestApproval) {
          const attendance = await Attendance.findOneAndUpdate(
            { student: student._id, date: targetDate },
            {
              student: student._id,
              centre: student.centre ? student.centre._id : null,
              date: targetDate,
              checkInTime: new Date(),
              status: 'PENDING_APPROVAL',
              latitude: latitude || (student.centre ? student.centre.latitude : 19.0760),
              longitude: longitude || (student.centre ? student.centre.longitude : 72.8777),
              distanceFromCentreMeters: distanceMeters,
              isGeoVerified: false,
              autoApproved: false,
              requiresApproval: true,
              approvalReason: reason || 'Out of office assignment / Off-site client duty',
              deviceInfo: deviceInfo || 'HDFC Career Hub Web Portal'
            },
            { upsert: true, new: true }
          );

          const allAttendance = await Attendance.find({ student: student._id });
          student.attendancePercentage = calculateAttendancePercentage(allAttendance);
          await student.save();

          const mentorName = student.mentor?.user?.name || 'Supervisor';
          return res.status(200).json({
            success: true,
            requiresApproval: true,
            message: `Out-of-range attendance sent for approval to your mentor/supervisor (${mentorName}). It will be marked as PRESENT upon approval.`,
            attendance,
            updatedPercentage: student.attendancePercentage
          });
        }

        return res.status(403).json({
          success: false,
          canRequestApproval: true,
          message: `Geo-fence verification failed: You are currently ${distanceMeters}m away from your assigned branch (${student.centre.name}). Attendance can only be marked within a 100m radius, or you can send an attendance approval request to your supervisor.`,
          distanceMeters,
          allowedRadius
        });
      }
    }

    // Upsert attendance for targetDate (within range)
    const attendance = await Attendance.findOneAndUpdate(
      { student: student._id, date: targetDate },
      {
        student: student._id,
        centre: student.centre ? student.centre._id : null,
        date: targetDate,
        checkInTime: new Date(),
        status,
        latitude: latitude || (student.centre ? student.centre.latitude : 19.0760),
        longitude: longitude || (student.centre ? student.centre.longitude : 72.8777),
        distanceFromCentreMeters: distanceMeters,
        isGeoVerified,
        autoApproved: true,
        requiresApproval: false,
        deviceInfo: deviceInfo || 'HDFC Career Hub Web Portal'
      },
      { upsert: true, new: true }
    );

    // Update overall student attendance percentage excluding weekends
    const allAttendance = await Attendance.find({ student: student._id });
    student.attendancePercentage = calculateAttendancePercentage(allAttendance);
    await student.save();

    return res.status(200).json({
      success: true,
      message: `Attendance marked as ${status} for ${targetDate}!`,
      attendance,
      updatedPercentage: student.attendancePercentage
    });
  } catch (err) {
    console.error('markAttendance error:', err);
    return res.status(500).json({ success: false, message: 'Error marking attendance', error: err.message });
  }
};

// 3. Get Attendance Records
const getAttendanceHistory = async (req, res) => {
  try {
    const student = await StudentProfile.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const records = await Attendance.find({ student: student._id })
      .populate('centre', 'name centreCode')
      .populate('approvedBy')
      .sort({ date: -1 });

    const workingRecords = records.filter(r => !isWeekend(r.date) && r.status !== 'HOLIDAY');
    const presentCount = workingRecords.filter(r => r.status === 'PRESENT').length;
    const leaveCount = workingRecords.filter(r => r.status === 'LEAVE').length;
    const pendingApprovalCount = workingRecords.filter(r => r.status === 'PENDING_APPROVAL').length;
    const percentage = calculateAttendancePercentage(records);

    return res.status(200).json({
      success: true,
      totalDays: workingRecords.length,
      presentCount,
      leaveCount,
      pendingApprovalCount,
      percentage,
      records
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching attendance history', error: err.message });
  }
};

// 4. Get Student Goals
const getGoals = async (req, res) => {
  try {
    const student = await StudentProfile.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const goals = await Goal.find({ student: student._id }).sort({ targetWeek: 1, createdAt: 1 });

    return res.status(200).json({
      success: true,
      count: goals.length,
      goals
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching goals', error: err.message });
  }
};

// 5. Submit Goal for Mentor Approval
const submitGoal = async (req, res) => {
  try {
    const { goalId } = req.params;
    const { submissionNote, submissionEvidenceUrl } = req.body;

    const student = await StudentProfile.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const goal = await Goal.findOne({ _id: goalId, student: student._id });
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found' });
    }

    goal.status = 'SUBMITTED';
    goal.submissionNote = submissionNote || 'Completed all required activities as per branch guideline.';
    if (submissionEvidenceUrl) goal.submissionEvidenceUrl = submissionEvidenceUrl;
    goal.submittedAt = new Date();

    await goal.save();

    return res.status(200).json({
      success: true,
      message: 'Goal submitted successfully for mentor approval!',
      goal
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error submitting goal', error: err.message });
  }
};

// 6. Log Daily Activity
const createActivityLog = async (req, res) => {
  try {
    const { title, tasksCompleted, keyLearnings, hoursLogged, challengesFaced, date } = req.body;

    if (!title || !tasksCompleted || !keyLearnings) {
      return res.status(400).json({ success: false, message: 'Title, tasks completed, and key learnings are required' });
    }

    const student = await StudentProfile.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const logDate = date || new Date().toISOString().split('T')[0];

    const activity = await ActivityLog.create({
      student: student._id,
      date: logDate,
      title,
      tasksCompleted,
      keyLearnings,
      hoursLogged: hoursLogged || 8,
      challengesFaced
    });

    return res.status(201).json({
      success: true,
      message: 'Daily activity logged successfully!',
      activity
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error logging activity', error: err.message });
  }
};

// 7. Get Activity Logs
const getActivityLogs = async (req, res) => {
  try {
    const student = await StudentProfile.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const activities = await ActivityLog.find({ student: student._id }).sort({ date: -1 });

    return res.status(200).json({
      success: true,
      count: activities.length,
      activities
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching activity logs', error: err.message });
  }
};

// 8. Apply for Leave
const applyLeave = async (req, res) => {
  try {
    const { startDate, endDate, daysCount, leaveType, reason } = req.body;

    if (!startDate || !endDate || !reason) {
      return res.status(400).json({ success: false, message: 'Start date, end date, and reason are required' });
    }

    const student = await StudentProfile.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const leave = await LeaveRequest.create({
      student: student._id,
      mentor: student.mentor,
      startDate,
      endDate,
      daysCount: daysCount || 1,
      leaveType: leaveType || 'CASUAL',
      reason,
      status: 'PENDING'
    });

    return res.status(201).json({
      success: true,
      message: 'Leave application submitted to your mentor for approval',
      leave
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error applying for leave', error: err.message });
  }
};

// 9. Get Leave Requests
const getLeaveRequests = async (req, res) => {
  try {
    const student = await StudentProfile.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const leaves = await LeaveRequest.find({ student: student._id }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: leaves.length,
      leaves
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching leaves', error: err.message });
  }
};

module.exports = {
  getStudentDashboard,
  markAttendance,
  getAttendanceHistory,
  getGoals,
  submitGoal,
  createActivityLog,
  getActivityLogs,
  applyLeave,
  getLeaveRequests,
};
