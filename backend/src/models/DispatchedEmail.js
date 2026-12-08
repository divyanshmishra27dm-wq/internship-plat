const mongoose = require('mongoose');

const dispatchedEmailSchema = new mongoose.Schema({
  mentor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MentorProfile',
  },
  recipientEmail: {
    type: String,
    required: true,
  },
  recipientName: {
    type: String,
    required: true,
  },
  subject: {
    type: String,
    required: true,
  },
  contentHtml: {
    type: String,
    required: true,
  },
  studentCount: {
    type: Number,
    default: 0,
  },
  studentListSummary: [{
    studentName: String,
    studentId: String,
    courseName: String,
    courseScore: Number,
    phone: String,
    email: String,
    pool: String,
    centreName: String,
  }],
  status: {
    type: String,
    enum: ['SENT', 'FAILED', 'QUEUED'],
    default: 'SENT',
  },
  sentAt: {
    type: Date,
    default: Date.now,
  }
}, { timestamps: true });

module.exports = mongoose.model('DispatchedEmail', dispatchedEmailSchema);
