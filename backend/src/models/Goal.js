const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'StudentProfile',
    required: true,
  },
  mentor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MentorProfile',
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    enum: ['Compliance & KYC', 'Customer Acquisition', 'Branch Operations', 'Product Portfolio', 'Digital Banking', 'Professional Conduct'],
    default: 'Branch Operations',
  },
  targetWeek: {
    type: String,
    default: 'Week 1',
  },
  dueDate: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['PENDING', 'SUBMITTED', 'APPROVED', 'DISAPPROVED'],
    default: 'PENDING',
  },
  submissionNote: {
    type: String,
  },
  submissionEvidenceUrl: {
    type: String,
  },
  submittedAt: {
    type: Date,
  },
  mentorFeedback: {
    type: String,
  },
  reviewedAt: {
    type: Date,
  }
}, { timestamps: true });

module.exports = mongoose.model('Goal', goalSchema);
