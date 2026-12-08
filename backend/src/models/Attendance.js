const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'StudentProfile',
    required: true,
  },
  centre: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Centre',
  },
  date: {
    type: String, // 'YYYY-MM-DD'
    required: true,
  },
  checkInTime: {
    type: Date,
    default: Date.now,
  },
  checkOutTime: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['PRESENT', 'PARTIAL', 'ABSENT', 'LEAVE', 'HOLIDAY', 'PENDING_APPROVAL', 'REJECTED'],
    default: 'PRESENT',
  },
  latitude: {
    type: Number,
  },
  longitude: {
    type: Number,
  },
  distanceFromCentreMeters: {
    type: Number,
  },
  isGeoVerified: {
    type: Boolean,
    default: true,
  },
  autoApproved: {
    type: Boolean,
    default: true,
  },
  requiresApproval: {
    type: Boolean,
    default: false,
  },
  approvalReason: {
    type: String,
  },
  isApprovedByMentor: {
    type: Boolean,
    default: false,
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MentorProfile',
  },
  reviewedAt: {
    type: Date,
  },
  mentorRemarks: {
    type: String,
  },
  deviceInfo: {
    type: String,
    default: 'Web Portal (Chrome/Mac)',
  }
}, { timestamps: true });

// Prevent duplicate attendance for the same day
attendanceSchema.index({ student: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
