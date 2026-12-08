const mongoose = require('mongoose');

const studentProfileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  studentId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  courseName: {
    type: String,
    required: true,
  },
  courseCode: {
    type: String,
    required: true,
  },
  courseScore: {
    type: Number,
    required: true, // percentage e.g. 88.5
  },
  courseCompletionDate: {
    type: Date,
    required: true,
  },
  // Pool assignment based on course
  pool: {
    type: String,
    required: true,
    enum: ['INTERNSHIP', 'PLACEMENT'],
    default: 'INTERNSHIP',
  },
  // Mapping assignments
  mentor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MentorProfile',
    default: null,
  },
  centre: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Centre',
    default: null,
  },
  mappedAt: {
    type: Date,
    default: null,
  },
  mappedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  doj: {
    type: Date,
    default: null,
  },
  endDate: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    enum: ['READY_FOR_MAPPING', 'MAPPED', 'JOINED', 'IN_PROGRESS', 'COMPLETED', 'HIRED'],
    default: 'READY_FOR_MAPPING',
  },
  stipendPaise: {
    type: Number,
    default: 1500000, // 15,000 INR
  },
  attendancePercentage: {
    type: Number,
    default: 0,
  },
  collegeName: {
    type: String,
  },
  qualification: {
    type: String,
  },
  hireabilityDecision: {
    status: {
      type: String,
      enum: ['PENDING', 'HIREABLE', 'NOT_HIREABLE', 'TALENT_POOL'],
      default: 'PENDING',
    },
    remarks: String,
    decidedAt: Date,
  }
}, { timestamps: true });

module.exports = mongoose.model('StudentProfile', studentProfileSchema);
