const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'StudentProfile',
    required: true,
  },
  date: {
    type: String, // 'YYYY-MM-DD'
    required: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  tasksCompleted: {
    type: String,
    required: true,
  },
  keyLearnings: {
    type: String,
    required: true,
  },
  hoursLogged: {
    type: Number,
    default: 8,
    min: 1,
    max: 16,
  },
  challengesFaced: {
    type: String,
  },
  mentorRemarks: {
    type: String,
  },
  mentorReviewed: {
    type: Boolean,
    default: false,
  }
}, { timestamps: true });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
