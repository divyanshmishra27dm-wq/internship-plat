const mongoose = require('mongoose');

const trainingBookingSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  topic: {
    type: String,
    trim: true,
    default: '',
  },
  trainer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MentorProfile',
    required: true,
  },
  trainerUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  centre: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Centre',
    required: true,
  },
  bookedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  date: {
    type: String, // YYYY-MM-DD (Start Date)
    required: true,
  },
  endDate: {
    type: String, // YYYY-MM-DD (End Date, defaults to date)
  },
  startTime: {
    type: String, // HH:mm (24h)
    required: true,
  },
  endTime: {
    type: String, // HH:mm (24h)
    required: true,
  },
  status: {
    type: String,
    enum: ['PENDING_ACCEPTANCE', 'ACCEPTED', 'REJECTED', 'CANCELLATION_REQUESTED', 'CANCELLED'],
    default: 'PENDING_ACCEPTANCE',
  },
  trainerResponseNote: {
    type: String,
    trim: true,
    default: '',
  },
  cancellationReason: {
    type: String,
    trim: true,
    default: '',
  },
  cancellationRequestedAt: {
    type: Date,
  },
  adminCancellationNote: {
    type: String,
    trim: true,
    default: '',
  },
  respondedAt: {
    type: Date,
  },
  attendanceMarked: {
    type: Boolean,
    default: false,
  },
  attendanceMarkedAt: {
    type: Date,
  },
  attendanceLocation: {
    latitude: Number,
    longitude: Number,
    accuracy: Number,
    distanceMeters: Number,
    capturedAt: Date,
  },
  attendanceSelfie: {
    type: String, // base64 JPEG data URL
  },
  sessionStarted: {
    type: Boolean,
    default: false,
  },
  sessionStartedAt: {
    type: Date,
  },
}, { timestamps: true });

trainingBookingSchema.index({ trainerUser: 1, date: 1, status: 1 });

module.exports = mongoose.model('TrainingBooking', trainingBookingSchema);
