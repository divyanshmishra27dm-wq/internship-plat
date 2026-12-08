const mongoose = require('mongoose');

const mentorProfileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  employeeCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  department: {
    type: String,
    required: true,
    enum: [
      'Vehicle Service & Diagnostics',
      'EV & Powertrain Systems',
      'Sales & Dealership Operations',
      'Quality & Manufacturing',
      'Customer Experience & Soft Skills',
      'Parts & Logistics'
    ],
  },
  designation: {
    type: String,
    required: true,
  },
  location: {
    type: String,
    trim: true,
    default: '',
  },
  centres: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Centre',
  }],
  maxCapacity: {
    type: Number,
    default: 10,
  },
  currentMenteesCount: {
    type: Number,
    default: 0,
  },
  yearsOfExperience: {
    type: Number,
    default: 8,
  },
  rating: {
    type: Number,
    default: 4.8,
  },
  bio: {
    type: String,
  }
}, { timestamps: true });

module.exports = mongoose.model('MentorProfile', mentorProfileSchema);
