const mongoose = require('mongoose');

const grievanceSchema = new mongoose.Schema({
  submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  category: {
    type: String,
    enum: ['CUSTOMER_SERVICE', 'RAISE_ISSUE', 'COMPLAINT', 'FEEDBACK', 'MENTOR_RATING', 'TECHNICAL', 'OTHER'],
    required: true,
  },
  subject: { type: String, required: true, trim: true, maxlength: 150 },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  priority: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
    default: 'MEDIUM',
  },
  mentorRating: { type: Number, min: 1, max: 5 },
  mentorName: { type: String, trim: true },
  status: {
    type: String,
    enum: ['QUEUED', 'SENT', 'FAILED'],
    default: 'QUEUED',
  },
  recipientEmail: { type: String, default: 'hdfchelpdesk@niit.com' },
  sentAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('Grievance', grievanceSchema);
