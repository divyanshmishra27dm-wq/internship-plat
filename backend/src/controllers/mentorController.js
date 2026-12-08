const MentorProfile = require('../models/MentorProfile');
const StudentProfile = require('../models/StudentProfile');
const Goal = require('../models/Goal');
const LeaveRequest = require('../models/LeaveRequest');
const Attendance = require('../models/Attendance');
const ActivityLog = require('../models/ActivityLog');
const DispatchedEmail = require('../models/DispatchedEmail');

// Helper to get mentor profile from user
const getMentorProfileForUser = async (userId) => {
  return await MentorProfile.findOne({ user: userId }).populate('centres');
};

// Helper to check if date string 'YYYY-MM-DD' is Saturday or Sunday
const isWeekend = (dateStr) => {
  if (!dateStr) return false;
  const parts = dateStr.split('-');
  if (parts.length < 3) return false;
  const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  const day = d.getDay();
  return day === 0 || day === 6;
};

// 1. Mentor Dashboard Summary
const getMentorDashboard = async (req, res) => {
  try {
    const mentor = await getMentorProfileForUser(req.user._id);
    if (!mentor) {
      return res.status(404).json({ success: false, message: 'Mentor profile not found' });
    }

    const mentees = await StudentProfile.find({ mentor: mentor._id })
      .populate('user', 'name email phone avatarUrl')
      .populate('centre');

    const menteeIds = mentees.map(m => m._id);

    const pendingGoalsCount = await Goal.countDocuments({
      student: { $in: menteeIds },
      status: 'SUBMITTED'
    });

    const pendingLeavesCount = await LeaveRequest.countDocuments({
      mentor: mentor._id,
      status: 'PENDING'
    });

    const pendingAttendanceCount = await Attendance.countDocuments({
      student: { $in: menteeIds },
      status: 'PENDING_APPROVAL'
    });

    const todayStr = new Date().toISOString().split('T')[0];
    const todayAttendanceCount = await Attendance.countDocuments({
      student: { $in: menteeIds },
      date: todayStr,
      status: 'PRESENT'
    });

    return res.status(200).json({
      success: true,
      mentor,
      stats: {
        totalMentees: mentees.length,
        pendingGoalsCount,
        pendingLeavesCount,
        pendingAttendanceCount,
        todayAttendanceCount,
        centresCount: mentor.centres ? mentor.centres.length : 0
      },
      mentees
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching mentor dashboard', error: err.message });
  }
};

// 2. Get Assigned Mentees
const getAssignedMentees = async (req, res) => {
  try {
    const mentor = await getMentorProfileForUser(req.user._id);
    if (!mentor) {
      return res.status(404).json({ success: false, message: 'Mentor profile not found' });
    }

    const mentees = await StudentProfile.find({ mentor: mentor._id })
      .populate('user', 'name email phone avatarUrl')
      .populate('centre')
      .sort({ createdAt: -1 });

    // Compute live attendance & goal stats for each mentee excluding weekends
    const enriched = await Promise.all(
      mentees.map(async (m) => {
        const totalGoals = await Goal.countDocuments({ student: m._id });
        const approvedGoals = await Goal.countDocuments({ student: m._id, status: 'APPROVED' });
        const pendingGoals = await Goal.countDocuments({ student: m._id, status: 'SUBMITTED' });
        
        const allAttendance = await Attendance.find({ student: m._id });
        const workingAttendance = allAttendance.filter(a => !isWeekend(a.date) && a.status !== 'HOLIDAY');
        const presentDays = workingAttendance.filter(a => a.status === 'PRESENT').length;
        const partialDays = workingAttendance.filter(a => a.status === 'PARTIAL').length;
        const totalScore = presentDays + (partialDays * 0.5);
        const attendancePct = workingAttendance.length > 0 ? Math.round((totalScore / workingAttendance.length) * 100) : 100;

        return {
          ...m.toObject(),
          totalGoals,
          approvedGoals,
          pendingGoals,
          calculatedAttendancePct: attendancePct,
          presentDays,
          totalAttendanceDays: workingAttendance.length
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: enriched.length,
      mentees: enriched
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching mentees', error: err.message });
  }
};

// 3. Get Mentee 360 Detail View
const getMenteeDetails = async (req, res) => {
  try {
    const { menteeId } = req.params;
    const student = await StudentProfile.findById(menteeId)
      .populate('user', 'name email phone avatarUrl')
      .populate('centre')
      .populate({
        path: 'mentor',
        populate: { path: 'user', select: 'name email phone' }
      });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const goals = await Goal.find({ student: student._id }).sort({ targetWeek: 1, createdAt: 1 });
    const attendance = await Attendance.find({ student: student._id }).sort({ date: -1 }).limit(30);
    const activityLogs = await ActivityLog.find({ student: student._id }).sort({ date: -1 }).limit(30);
    const leaveRequests = await LeaveRequest.find({ student: student._id }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      student,
      goals,
      attendance,
      activityLogs,
      leaveRequests
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching mentee details', error: err.message });
  }
};

// 4. Get Pending Goals for Mentor Review
const getPendingGoals = async (req, res) => {
  try {
    const mentor = await getMentorProfileForUser(req.user._id);
    if (!mentor) {
      return res.status(404).json({ success: false, message: 'Mentor profile not found' });
    }

    const mentees = await StudentProfile.find({ mentor: mentor._id }).select('_id');
    const menteeIds = mentees.map(m => m._id);

    const goals = await Goal.find({
      student: { $in: menteeIds },
      status: { $in: ['SUBMITTED', 'PENDING', 'APPROVED', 'DISAPPROVED'] }
    })
      .populate({
        path: 'student',
        populate: { path: 'user', select: 'name email avatarUrl' }
      })
      .sort({ submittedAt: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: goals.length,
      goals
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching goals', error: err.message });
  }
};

// 5. Review Goal (Approve or Disapprove)
const reviewGoal = async (req, res) => {
  try {
    const { goalId } = req.params;
    const { status, mentorFeedback } = req.body;

    if (!['APPROVED', 'DISAPPROVED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be APPROVED or DISAPPROVED' });
    }

    const goal = await Goal.findById(goalId).populate({
      path: 'student',
      populate: { path: 'user', select: 'name email' }
    });

    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found' });
    }

    goal.status = status;
    goal.mentorFeedback = mentorFeedback || (status === 'APPROVED' ? 'Goal verified and approved by mentor.' : 'Please revise and resubmit with necessary evidence.');
    goal.reviewedAt = new Date();

    await goal.save();

    return res.status(200).json({
      success: true,
      message: `Goal successfully ${status.toLowerCase()}!`,
      goal
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error reviewing goal', error: err.message });
  }
};

// 6. Get Pending Leaves for Mentor
const getPendingLeaves = async (req, res) => {
  try {
    const mentor = await getMentorProfileForUser(req.user._id);
    if (!mentor) {
      return res.status(404).json({ success: false, message: 'Mentor profile not found' });
    }

    const leaves = await LeaveRequest.find({
      $or: [
        { mentor: mentor._id },
        {
          student: {
            $in: (await StudentProfile.find({ mentor: mentor._id }).select('_id')).map(s => s._id)
          }
        }
      ]
    })
      .populate({
        path: 'student',
        populate: { path: 'user', select: 'name email phone avatarUrl' }
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: leaves.length,
      leaves
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching leaves', error: err.message });
  }
};

// 7. Review Leave (Approve or Reject)
const reviewLeave = async (req, res) => {
  try {
    const { leaveId } = req.params;
    const { status, mentorRemarks } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be APPROVED or REJECTED' });
    }

    const leave = await LeaveRequest.findById(leaveId).populate({
      path: 'student',
      populate: { path: 'user', select: 'name email' }
    });

    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    leave.status = status;
    leave.mentorRemarks = mentorRemarks || (status === 'APPROVED' ? 'Leave sanctioned.' : 'Leave rejected due to branch schedule requirements.');
    leave.reviewedAt = new Date();

    await leave.save();

    // If approved, mark attendance status as LEAVE for those days
    if (status === 'APPROVED') {
      try {
        await Attendance.findOneAndUpdate(
          { student: leave.student._id, date: leave.startDate },
          {
            student: leave.student._id,
            date: leave.startDate,
            status: 'LEAVE',
            isGeoVerified: true,
            autoApproved: true
          },
          { upsert: true, new: true }
        );
      } catch (e) {
        console.warn('Could not auto-create leave attendance:', e.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: `Leave request ${status.toLowerCase()} successfully!`,
      leave
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error reviewing leave', error: err.message });
  }
};

// 8. Submit Hireability Recommendation (T-1 Milestone)
const submitHireabilityDecision = async (req, res) => {
  try {
    const { menteeId } = req.params;
    const { status, remarks } = req.body;

    if (!['HIREABLE', 'NOT_HIREABLE', 'TALENT_POOL'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid decision status' });
    }

    const student = await StudentProfile.findById(menteeId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    student.hireabilityDecision = {
      status,
      remarks,
      decidedAt: new Date()
    };
    if (status === 'HIREABLE') {
      student.status = 'HIRED';
    }

    await student.save();

    return res.status(200).json({
      success: true,
      message: `Hireability decision '${status}' recorded successfully`,
      student
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error submitting hireability', error: err.message });
  }
};

// 9. Get Mentor Inbox / Dispatched Emails
const getMentorEmails = async (req, res) => {
  try {
    const mentor = await getMentorProfileForUser(req.user._id);
    const userEmail = req.user.email;

    const query = {
      $or: [
        { recipientEmail: userEmail }
      ]
    };
    if (mentor) {
      query.$or.push({ mentor: mentor._id });
    }

    const emails = await DispatchedEmail.find(query).sort({ sentAt: -1 });

    return res.status(200).json({
      success: true,
      count: emails.length,
      emails
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching emails', error: err.message });
  }
};

// 10. Get Out-of-Office Attendance Requests for Mentor Review
const getPendingAttendanceRequests = async (req, res) => {
  try {
    const mentor = await getMentorProfileForUser(req.user._id);
    if (!mentor) {
      return res.status(404).json({ success: false, message: 'Mentor profile not found' });
    }

    const mentees = await StudentProfile.find({ mentor: mentor._id }).select('_id');
    const menteeIds = mentees.map(m => m._id);

    const requests = await Attendance.find({
      student: { $in: menteeIds },
      $or: [
        { status: 'PENDING_APPROVAL' },
        { requiresApproval: true }
      ]
    })
      .populate({
        path: 'student',
        populate: [
          { path: 'user', select: 'name email avatarUrl phone employeeId' },
          { path: 'centre', select: 'name centreCode city' }
        ]
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching attendance requests', error: err.message });
  }
};

// 11. Review Attendance Request (Approve as PRESENT or Reject)
const reviewAttendanceRequest = async (req, res) => {
  try {
    const mentor = await getMentorProfileForUser(req.user._id);
    if (!mentor) {
      return res.status(404).json({ success: false, message: 'Mentor profile not found' });
    }

    const { attendanceId } = req.params;
    const { status, mentorRemarks } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be APPROVED or REJECTED' });
    }

    const attendance = await Attendance.findById(attendanceId).populate('student');
    if (!attendance) {
      return res.status(404).json({ success: false, message: 'Attendance record not found' });
    }

    if (status === 'APPROVED') {
      attendance.status = 'PRESENT';
      attendance.isApprovedByMentor = true;
      attendance.requiresApproval = false;
    } else {
      attendance.status = 'REJECTED';
      attendance.isApprovedByMentor = false;
      attendance.requiresApproval = false;
    }

    attendance.approvedBy = mentor._id;
    attendance.reviewedAt = new Date();
    attendance.mentorRemarks = mentorRemarks || (status === 'APPROVED' ? 'Attendance approved by supervisor / mentor.' : 'Out of office attendance request rejected.');

    await attendance.save();

    // Recalculate student attendance percentage
    const student = await StudentProfile.findById(attendance.student._id);
    if (student) {
      const allAttendance = await Attendance.find({ student: student._id });
      const workingRecords = allAttendance.filter(a => !isWeekend(a.date) && a.status !== 'HOLIDAY');

      let totalScore = 0;
      workingRecords.forEach(a => {
        if (a.status === 'PRESENT') totalScore += 1;
        else if (a.status === 'PARTIAL') totalScore += 0.5;
      });

      student.attendancePercentage = workingRecords.length > 0 ? Math.round((totalScore / workingRecords.length) * 100) : 100;
      await student.save();
    }

    return res.status(200).json({
      success: true,
      message: status === 'APPROVED'
        ? `Attendance approved! Record is marked as PRESENT in student's calendar.`
        : `Attendance request rejected.`,
      attendance,
      updatedPercentage: student ? student.attendancePercentage : undefined
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error reviewing attendance request', error: err.message });
  }
};

module.exports = {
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
};
