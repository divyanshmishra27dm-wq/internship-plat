const mongoose = require('mongoose');

const leaveRequestSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'StudentProfile',
    required: true,
  },
  mentor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MentorProfile',
  },
  startDate: {
    type: String, // 'YYYY-MM-DD'
    required: true,
  },
  endDate: {
    type: String, // 'YYYY-MM-DD'
    required: true,
  },
  daysCount: {
    type: Number,
    required: true,
    default: 1,
  },
  leaveType: {
    type: String,
    enum: ['CASUAL', 'SICK', 'EMERGENCY', 'EXAM'],
    default: 'CASUAL',
  },
  reason: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'PENDING',
  },
  mentorRemarks: {
    type: String,
  },
  reviewedAt: {
    type: Date,
  }
}, { timestamps: true });

module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);
