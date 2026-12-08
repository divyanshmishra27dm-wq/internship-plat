const jwt = require('jsonwebtoken');
const MentorProfile = require('../models/MentorProfile');
const Centre = require('../models/Centre');
const TrainingBooking = require('../models/TrainingBooking');

const JWT_SECRET = process.env.JWT_SECRET || 'hdfc_bank_super_secure_jwt_secret_key_2026';

const SUPERADMIN_USERNAME = process.env.SUPERADMIN_USERNAME || 'superadmin';
const SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD || '@dm!n@1234';

// Map city/state keywords to canonical Indian state names
const CITY_TO_STATE = {
  chennai: 'Tamil Nadu',
  hosur: 'Tamil Nadu',
  coimbatore: 'Tamil Nadu',
  madurai: 'Tamil Nadu',
  bengaluru: 'Karnataka',
  bangalore: 'Karnataka',
  mysuru: 'Karnataka',
  mumbai: 'Maharashtra',
  pune: 'Maharashtra',
  nagpur: 'Maharashtra',
  thane: 'Maharashtra',
  'new delhi': 'Delhi',
  delhi: 'Delhi',
  gurugram: 'Haryana',
  gurgaon: 'Haryana',
  faridabad: 'Haryana',
  noida: 'Uttar Pradesh',
  lucknow: 'Uttar Pradesh',
  kanpur: 'Uttar Pradesh',
  hyderabad: 'Telangana',
  ahmedabad: 'Gujarat',
  surat: 'Gujarat',
  vadodara: 'Gujarat',
  kolkata: 'West Bengal',
  jaipur: 'Rajasthan',
  udaipur: 'Rajasthan',
  kochi: 'Kerala',
  thiruvananthapuram: 'Kerala',
  chandigarh: 'Chandigarh',
  indore: 'Madhya Pradesh',
  bhopal: 'Madhya Pradesh',
  patna: 'Bihar',
  bhubaneswar: 'Odisha',
  guwahati: 'Assam',
  srinagar: 'Jammu & Kashmir',
  jammu: 'Jammu & Kashmir',
  dehradun: 'Uttarakhand',
  shimla: 'Himachal Pradesh',
  ranchi: 'Jharkhand',
  raipur: 'Chhattisgarh',
  panaji: 'Goa',
};

const CANONICAL_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Chandigarh'
];

const inferState = (locationStr) => {
  const raw = String(locationStr || '').toLowerCase().trim();
  if (!raw) return 'Unassigned';

  for (const state of CANONICAL_STATES) {
    if (raw.includes(state.toLowerCase())) return state;
  }
  for (const [city, state] of Object.entries(CITY_TO_STATE)) {
    if (raw.includes(city)) return state;
  }
  return 'Other';
};

const toTimestamp = (dateStr, timeStr) => {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  const [hh, mm] = String(timeStr || '00:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0).getTime();
};

// POST /api/superadmin/login
const superAdminLogin = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (username !== SUPERADMIN_USERNAME || password !== SUPERADMIN_PASSWORD) {
      return res.status(401).json({
        success: false,
        message: 'Invalid superadmin username or password.',
      });
    }

    const token = jwt.sign(
      { role: 'SUPERADMIN', username: SUPERADMIN_USERNAME },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    return res.status(200).json({
      success: true,
      token,
      user: { username: SUPERADMIN_USERNAME, role: 'SUPERADMIN', name: 'TVS Super Admin' },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Superadmin login failed', error: err.message });
  }
};

// Middleware: protectSuperAdmin
const protectSuperAdmin = (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) {
    return res.status(401).json({ success: false, message: 'Superadmin authentication required.' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== 'SUPERADMIN') {
      return res.status(403).json({ success: false, message: 'Forbidden: Superadmin access required.' });
    }
    req.superAdmin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired superadmin token.' });
  }
};

// GET /api/superadmin/analytics?month=YYYY-MM
const getAnalytics = async (req, res) => {
  try {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const selectedMonth = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : defaultMonth;

    const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    const nowMs = now.getTime();

    const [trainers, centres, bookings] = await Promise.all([
      MentorProfile.find().populate('user', 'name email phone employeeId isActive avatarUrl'),
      Centre.find({ isActive: true }),
      TrainingBooking.find()
        .populate('centre', 'centreCode name city state branchType')
        .populate('trainerUser', 'name email employeeId'),
    ]);

    const activeTrainers = trainers.filter((t) => t.user && t.user.isActive !== false);

    // 1. State-wise distribution
    const stateMap = {};
    const ensureState = (st) => {
      if (!stateMap[st]) {
        stateMap[st] = {
          state: st,
          trainersCount: 0,
          centresCount: 0,
          bookingsCount: 0,
          sessionsTaken: 0,
          sessionsToTake: 0,
          trainers: [],
          centres: [],
        };
      }
      return stateMap[st];
    };

    activeTrainers.forEach((t) => {
      const st = inferState(t.location);
      const entry = ensureState(st);
      entry.trainersCount += 1;
      entry.trainers.push({
        id: t._id,
        name: t.user?.name,
        employeeCode: t.employeeCode,
        department: t.department,
        location: t.location,
      });
    });

    centres.forEach((c) => {
      const st = c.state || inferState(c.city);
      const entry = ensureState(st);
      entry.centresCount += 1;
      entry.centres.push({
        id: c._id,
        name: c.name,
        centreCode: c.centreCode,
        city: c.city,
        branchType: c.branchType,
      });
    });

    // 2. Bookings status & centre breakdown
    const statusCounts = {
      ACCEPTED: 0,
      PENDING_ACCEPTANCE: 0,
      CANCELLATION_REQUESTED: 0,
      CANCELLED: 0,
      REJECTED: 0,
    };
    const centreLoadMap = {};

    bookings.forEach((b) => {
      if (statusCounts[b.status] !== undefined) statusCounts[b.status] += 1;

      const cId = String(b.centre?._id || b.centre || 'unknown');
      if (!centreLoadMap[cId]) {
        centreLoadMap[cId] = {
          centreId: cId,
          centreName: b.centre?.name || 'Unknown Centre',
          city: b.centre?.city || '',
          state: b.centre?.state || '',
          totalBookings: 0,
          acceptedBookings: 0,
          pendingBookings: 0,
        };
      }
      centreLoadMap[cId].totalBookings += 1;
      if (b.status === 'ACCEPTED') centreLoadMap[cId].acceptedBookings += 1;
      if (b.status === 'PENDING_ACCEPTANCE') centreLoadMap[cId].pendingBookings += 1;

      if (b.centre?.state) {
        const entry = ensureState(b.centre.state);
        entry.bookingsCount += 1;
        if (b.status === 'ACCEPTED') {
          const endMs = toTimestamp(b.endDate || b.date, b.endTime);
          if (b.sessionStarted || endMs < nowMs) entry.sessionsTaken += 1;
          else entry.sessionsToTake += 1;
        }
      }
    });

    // 3. Department distribution of trainers
    const departmentMap = {};
    activeTrainers.forEach((t) => {
      const dept = t.department || 'General';
      departmentMap[dept] = (departmentMap[dept] || 0) + 1;
    });

    // 4. Robust per-trainer utilization & monthly report
    const trainerReports = activeTrainers.map((t) => {
      const userId = String(t.user._id);
      const trainerBookings = bookings.filter((b) => String(b.trainerUser?._id || b.trainerUser) === userId);
      const monthBookings = trainerBookings.filter((b) => String(b.date || '').startsWith(selectedMonth));

      const takenInMonth = [];
      const toTakeInMonth = [];
      let pendingCount = 0;
      let cancelledRejectedCount = 0;

      monthBookings.forEach((b) => {
        if (b.status === 'ACCEPTED') {
          const endMs = toTimestamp(b.endDate || b.date, b.endTime);
          const item = {
            id: b._id,
            title: b.title,
            date: b.date,
            endDate: b.endDate || b.date,
            startTime: b.startTime,
            endTime: b.endTime,
            centreName: b.centre?.name || '',
            city: b.centre?.city || '',
            state: b.centre?.state || '',
            attendanceMarked: Boolean(b.attendanceMarked),
            sessionStarted: Boolean(b.sessionStarted),
          };
          if (b.sessionStarted || endMs < nowMs) {
            takenInMonth.push(item);
          } else {
            toTakeInMonth.push(item);
          }
        } else if (b.status === 'PENDING_ACCEPTANCE') {
          pendingCount += 1;
        } else if (['CANCELLED', 'REJECTED'].includes(b.status)) {
          cancelledRejectedCount += 1;
        }
      });

      // Past 30 days utilization check (any ACCEPTED booking in [now - 30d, now])
      const past30DaysBookings = trainerBookings.filter((b) => {
        if (b.status !== 'ACCEPTED') return false;
        const startMs = toTimestamp(b.date, b.startTime);
        return startMs >= thirtyDaysAgoMs && startMs <= nowMs;
      });

      // Last active accepted session date overall
      const acceptedAll = trainerBookings
        .filter((b) => b.status === 'ACCEPTED')
        .sort((a, b) => toTimestamp(b.date, b.startTime) - toTimestamp(a.date, a.startTime));
      const lastSessionDate = acceptedAll[0]?.date || null;

      const isUnutilized30Days = past30DaysBookings.length === 0;
      const totalMonthActive = takenInMonth.length + toTakeInMonth.length;

      return {
        trainerId: t._id,
        userId,
        name: t.user.name,
        email: t.user.email,
        employeeCode: t.employeeCode,
        department: t.department,
        designation: t.designation,
        location: t.location || 'Unassigned',
        state: inferState(t.location),
        month: selectedMonth,
        sessionsTakenCount: takenInMonth.length,
        sessionsToTakeCount: toTakeInMonth.length,
        pendingCount,
        cancelledRejectedCount,
        totalMonthActive,
        past30DaysCount: past30DaysBookings.length,
        isUnutilized30Days,
        lastSessionDate,
        sessionsTaken: takenInMonth,
        sessionsToTake: toTakeInMonth,
      };
    });

    const unutilizedTrainersCount = trainerReports.filter((r) => r.isUnutilized30Days).length;
    const totalSessionsTakenMonth = trainerReports.reduce((acc, r) => acc + r.sessionsTakenCount, 0);
    const totalSessionsToTakeMonth = trainerReports.reduce((acc, r) => acc + r.sessionsToTakeCount, 0);

    return res.status(200).json({
      success: true,
      selectedMonth,
      kpis: {
        totalTrainers: activeTrainers.length,
        totalCentres: centres.length,
        totalBookings: bookings.length,
        totalSessionsTakenMonth,
        totalSessionsToTakeMonth,
        unutilizedTrainers30d: unutilizedTrainersCount,
        activeStatesCount: Object.values(stateMap).filter((s) => s.trainersCount > 0 || s.centresCount > 0).length,
      },
      stateDistribution: Object.values(stateMap).sort((a, b) => (b.trainersCount + b.centresCount) - (a.trainersCount + a.centresCount)),
      statusBreakdown: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
      departmentBreakdown: Object.entries(departmentMap).map(([department, count]) => ({ department, count })),
      centreLoad: Object.values(centreLoadMap).sort((a, b) => b.totalBookings - a.totalBookings),
      trainerReports,
    });
  } catch (err) {
    console.error('superAdmin getAnalytics error:', err);
    return res.status(500).json({ success: false, message: 'Failed to compute analytics', error: err.message });
  }
};

module.exports = {
  superAdminLogin,
  protectSuperAdmin,
  getAnalytics,
};
