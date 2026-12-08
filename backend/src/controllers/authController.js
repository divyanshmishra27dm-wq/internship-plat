const jwt = require('jsonwebtoken');
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const MentorProfile = require('../models/MentorProfile');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'hdfc_bank_super_secure_jwt_secret_key_2026', {
    expiresIn: '30d'
  });
};

// Login user
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    let profile = null;
    if (user.role === 'EMPLOYEE') {
      profile = await StudentProfile.findOne({ user: user._id })
        .populate('mentor')
        .populate('centre');
    } else if (user.role === 'MENTOR' || user.role === 'TRAINER') {
      profile = await MentorProfile.findOne({ user: user._id }).populate('centres');
    }

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        employeeId: user.employeeId,
        avatarUrl: user.avatarUrl,
      },
      profile
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, message: 'Server error during login', error: err.message });
  }
};

// Get current user profile
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    let profile = null;

    if (user.role === 'EMPLOYEE') {
      profile = await StudentProfile.findOne({ user: user._id })
        .populate({
          path: 'mentor',
          populate: { path: 'user', select: 'name email phone avatarUrl' }
        })
        .populate('centre');
    } else if (user.role === 'MENTOR' || user.role === 'TRAINER') {
      profile = await MentorProfile.findOne({ user: user._id }).populate('centres');
    }

    return res.status(200).json({
      success: true,
      user,
      profile
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error', error: err.message });
  }
};

// Demo quick-login switch helper for UI evaluation
const getDemoAccounts = async (req, res) => {
  try {
    const users = await User.find({ isActive: true }).select('name email role employeeId avatarUrl').limit(20);
    
    const admins = users.filter(u => u.role === 'ADMIN' || u.role === 'DELIVERY_HEAD' || u.role === 'PLACEMENT_TEAM');
    const trainers = users.filter(u => u.role === 'TRAINER' || u.role === 'MENTOR');

    return res.status(200).json({
      success: true,
      accounts: {
        admins,
        trainers,
        placementTeam: admins,
        deliveryHeads: admins,
        mentors: trainers,
        employees: []
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error', error: err.message });
  }
};

module.exports = { login, getProfile, getDemoAccounts };
