const mongoose = require('mongoose');

const centreSchema = new mongoose.Schema({
  centreCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  branchType: {
    type: String,
    enum: [
      'Technical Training Centre',
      'Dealership Training Hub',
      'Regional Skill Academy',
      'Service & Diagnostics Lab',
      'Manufacturing Excellence Centre'
    ],
    default: 'Technical Training Centre',
  },
  address: {
    type: String,
    required: true,
  },
  city: {
    type: String,
    required: true,
    trim: true,
  },
  state: {
    type: String,
    required: true,
    trim: true,
  },
  pincode: {
    type: String,
    required: true,
    trim: true,
  },
  latitude: {
    type: Number,
    required: true,
  },
  longitude: {
    type: Number,
    required: true,
  },
  radiusMeters: {
    type: Number,
    default: 100, // geo-fence threshold (100 meters)
  },
  contactPhone: {
    type: String,
  },
  email: {
    type: String,
  },
  capacity: {
    type: Number,
    default: 25,
  },
  isActive: {
    type: Boolean,
    default: true,
  }
}, { timestamps: true });

module.exports = mongoose.model('Centre', centreSchema);
