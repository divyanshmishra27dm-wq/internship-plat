const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  booking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TrainingBooking',
  },
  type: {
    type: String,
    enum: [
      'BOOKING_ALLOCATED',
      'BOOKING_UPDATED',
      'BOOKING_ACCEPTED',
      'BOOKING_REJECTED',
      'BOOKING_CANCELLED',
      'CANCELLATION_REQUESTED',
      'CANCELLATION_APPROVED',
      'CANCELLATION_DECLINED',
      'ATTENDANCE_MARKED',
      'SESSION_STARTED',
      'INFO'
    ],
    default: 'INFO',
  },
  title: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  isRead: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

module.exports = mongoose.model('Notification', notificationSchema);
