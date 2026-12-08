const TrainingBooking = require('../models/TrainingBooking');
const MentorProfile = require('../models/MentorProfile');
const Centre = require('../models/Centre');
const Notification = require('../models/Notification');
const User = require('../models/User');

const BLOCKED_STATUSES = ['ACCEPTED', 'CANCELLATION_REQUESTED'];

const toTimestamp = (dateStr, timeStr) => {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  const [hh, mm] = String(timeStr || '00:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0).getTime();
};

const dateTimeRangesOverlap = (startDateA, startTimeA, endDateA, endTimeA, startDateB, startTimeB, endDateB, endTimeB) => {
  const aStart = toTimestamp(startDateA, startTimeA);
  const aEnd = toTimestamp(endDateA || startDateA, endTimeA);
  const bStart = toTimestamp(startDateB, startTimeB);
  const bEnd = toTimestamp(endDateB || startDateB, endTimeB);
  return aStart < bEnd && bStart < aEnd;
};

const buildBookingMetadata = (booking, centre, trainerUser, adminUser) => ({
  bookingId: booking._id,
  title: booking.title,
  topic: booking.topic,
  date: booking.date,
  endDate: booking.endDate || booking.date,
  startTime: booking.startTime,
  endTime: booking.endTime,
  status: booking.status,
  centreName: centre?.name || '',
  centreCode: centre?.centreCode || '',
  centreAddress: centre?.address || '',
  centreCity: centre?.city || '',
  centreState: centre?.state || '',
  trainerName: trainerUser?.name || '',
  trainerEmail: trainerUser?.email || '',
  adminName: adminUser?.name || '',
  cancellationReason: booking.cancellationReason || '',
  trainerResponseNote: booking.trainerResponseNote || '',
});

const notifyAllAdmins = async ({ senderId, booking, type, title, message, metadata }) => {
  const admins = await User.find({
    role: { $in: ['ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'] },
    isActive: true,
  }).select('_id');

  if (!admins.length) return;
  await Notification.insertMany(
    admins.map((admin) => ({
      recipient: admin._id,
      sender: senderId,
      booking: booking._id,
      type,
      title,
      message,
      metadata,
    }))
  );
};

// GET /api/bookings/trainer-availability?date=YYYY-MM-DD&endDate=YYYY-MM-DD&startTime=HH:mm&endTime=HH:mm&excludeBookingId=...
const getTrainerAvailability = async (req, res) => {
  try {
    const { date, endDate, startTime, endTime, excludeBookingId } = req.query;
    const effectiveEndDate = endDate || date;

    const trainers = await MentorProfile.find()
      .populate('user', 'name email phone employeeId avatarUrl role isActive')
      .populate('centres', 'centreCode name city state address');

    const activeTrainers = trainers.filter((t) => t.user && t.user.isActive !== false);

    let blockedBookings = [];
    const hasValidRange =
      date &&
      startTime &&
      endTime &&
      toTimestamp(effectiveEndDate, endTime) > toTimestamp(date, startTime);

    if (hasValidRange) {
      const query = { status: { $in: BLOCKED_STATUSES } };
      if (excludeBookingId) {
        query._id = { $ne: excludeBookingId };
      }
      blockedBookings = await TrainingBooking.find(query).populate('centre', 'name city centreCode');
    }

    const result = activeTrainers.map((trainer) => {
      const trainerObj = trainer.toObject();
      let conflictingBooking = null;

      if (hasValidRange) {
        conflictingBooking = blockedBookings.find(
          (b) =>
            String(b.trainerUser) === String(trainer.user._id) &&
            dateTimeRangesOverlap(
              date,
              startTime,
              effectiveEndDate,
              endTime,
              b.date,
              b.startTime,
              b.endDate || b.date,
              b.endTime
            )
        ) || null;
      }

      return {
        ...trainerObj,
        isAvailable: !conflictingBooking,
        conflictingBooking: conflictingBooking
          ? {
              _id: conflictingBooking._id,
              title: conflictingBooking.title,
              date: conflictingBooking.date,
              endDate: conflictingBooking.endDate || conflictingBooking.date,
              startTime: conflictingBooking.startTime,
              endTime: conflictingBooking.endTime,
              centreName: conflictingBooking.centre?.name,
              centreCity: conflictingBooking.centre?.city,
            }
          : null,
      };
    });

    return res.status(200).json({ success: true, trainers: result });
  } catch (err) {
    console.error('getTrainerAvailability error:', err);
    return res.status(500).json({ success: false, message: 'Failed to check trainer availability', error: err.message });
  }
};

// GET /api/bookings
const getBookings = async (req, res) => {
  try {
    const isAdmin = ['ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'].includes(req.user.role);
    const filter = isAdmin ? {} : { trainerUser: req.user._id };

    const bookings = await TrainingBooking.find(filter)
      .populate({
        path: 'trainer',
        populate: { path: 'user', select: 'name email phone employeeId avatarUrl' },
      })
      .populate('trainerUser', 'name email phone employeeId avatarUrl')
      .populate('centre', 'centreCode name branchType address city state pincode latitude longitude')
      .populate('bookedBy', 'name email employeeId')
      .sort({ date: 1, startTime: 1, createdAt: -1 });

    return res.status(200).json({ success: true, bookings });
  } catch (err) {
    console.error('getBookings error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch bookings', error: err.message });
  }
};

// POST /api/bookings (Admin creates a booking for a trainer at a training centre)
const createBooking = async (req, res) => {
  try {
    const { title, topic, trainerId, centreId, date, endDate, startTime, endTime } = req.body;
    const effectiveEndDate = endDate || date;

    if (!title || !trainerId || !centreId || !date || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'Title, trainer, training centre, start date, start time, and end time are required.',
      });
    }

    if (toTimestamp(effectiveEndDate, endTime) <= toTimestamp(date, startTime)) {
      return res.status(400).json({
        success: false,
        message: 'End date and time must be after start date and time.',
      });
    }

    const trainerProfile = await MentorProfile.findById(trainerId).populate('user', 'name email');
    if (!trainerProfile || !trainerProfile.user) {
      return res.status(404).json({ success: false, message: 'Trainer not found.' });
    }

    const centre = await Centre.findById(centreId);
    if (!centre) {
      return res.status(404).json({ success: false, message: 'Training centre not found.' });
    }

    // Check if trainer has any ACCEPTED (or CANCELLATION_REQUESTED) booking overlapping this slot
    const existingAccepted = await TrainingBooking.find({
      trainerUser: trainerProfile.user._id,
      status: { $in: BLOCKED_STATUSES },
    }).populate('centre', 'name city');

    const conflict = existingAccepted.find((b) =>
      dateTimeRangesOverlap(
        date,
        startTime,
        effectiveEndDate,
        endTime,
        b.date,
        b.startTime,
        b.endDate || b.date,
        b.endTime
      )
    );

    if (conflict) {
      return res.status(409).json({
        success: false,
        code: 'TRAINER_UNAVAILABLE',
        message: 'Trainer is not available at that time',
        conflictingBooking: {
          title: conflict.title,
          date: conflict.date,
          endDate: conflict.endDate || conflict.date,
          startTime: conflict.startTime,
          endTime: conflict.endTime,
          centreName: conflict.centre?.name,
        },
      });
    }

    const booking = await TrainingBooking.create({
      title,
      topic: topic || '',
      trainer: trainerProfile._id,
      trainerUser: trainerProfile.user._id,
      centre: centre._id,
      bookedBy: req.user._id,
      date,
      endDate: effectiveEndDate,
      startTime,
      endTime,
      status: 'PENDING_ACCEPTANCE',
    });

    // Notify Trainer with full details and option to accept/reject
    const metadata = buildBookingMetadata(booking, centre, trainerProfile.user, req.user);
    const dateRangeLabel = effectiveEndDate !== date ? `${date} to ${effectiveEndDate}` : date;
    await Notification.create({
      recipient: trainerProfile.user._id,
      sender: req.user._id,
      booking: booking._id,
      type: 'BOOKING_ALLOCATED',
      title: `New Training Allocation: ${title}`,
      message: `${req.user.name} allocated you for "${title}" at ${centre.name}, ${centre.city} on ${dateRangeLabel} (${startTime} - ${endTime}). Please accept or reject.`,
      metadata,
    });

    const populated = await TrainingBooking.findById(booking._id)
      .populate({ path: 'trainer', populate: { path: 'user', select: 'name email phone employeeId avatarUrl' } })
      .populate('trainerUser', 'name email phone employeeId avatarUrl')
      .populate('centre', 'centreCode name branchType address city state pincode')
      .populate('bookedBy', 'name email employeeId');

    return res.status(201).json({
      success: true,
      message: 'Training booking allocated and trainer notified.',
      booking: populated,
    });
  } catch (err) {
    console.error('createBooking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create booking', error: err.message });
  }
};

// PUT /api/bookings/:id/respond (Trainer accepts or rejects booking)
const respondToBooking = async (req, res) => {
  try {
    const { action, note } = req.body; // 'ACCEPT' | 'REJECT'
    if (!['ACCEPT', 'REJECT'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid action. Must be ACCEPT or REJECT.' });
    }

    const booking = await TrainingBooking.findById(req.params.id)
      .populate('centre')
      .populate('bookedBy', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (String(booking.trainerUser) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You can only respond to your own bookings.' });
    }

    if (booking.status !== 'PENDING_ACCEPTANCE') {
      return res.status(400).json({ success: false, message: `Booking is already ${booking.status}.` });
    }

    if (action === 'ACCEPT') {
      // Check for another ACCEPTED booking at the same time
      const existingAccepted = await TrainingBooking.find({
        _id: { $ne: booking._id },
        trainerUser: req.user._id,
        status: { $in: BLOCKED_STATUSES },
      });

      const conflict = existingAccepted.find((b) =>
        dateTimeRangesOverlap(
          booking.date,
          booking.startTime,
          booking.endDate || booking.date,
          booking.endTime,
          b.date,
          b.startTime,
          b.endDate || b.date,
          b.endTime
        )
      );

      if (conflict) {
        return res.status(409).json({
          success: false,
          message: `You already have an accepted session ("${conflict.title}" ${conflict.startTime}-${conflict.endTime}) overlapping this slot.`,
        });
      }

      booking.status = 'ACCEPTED';
      booking.respondedAt = new Date();
      booking.trainerResponseNote = note || '';
      await booking.save();

      const metadata = buildBookingMetadata(booking, booking.centre, req.user, booking.bookedBy);
      await notifyAllAdmins({
        senderId: req.user._id,
        booking,
        type: 'BOOKING_ACCEPTED',
        title: `Booking Accepted: ${booking.title}`,
        message: `${req.user.name} accepted "${booking.title}" at ${booking.centre?.name} on ${booking.date} (${booking.startTime} - ${booking.endTime}). Calendar slot is now blocked.`,
        metadata,
      });

      return res.status(200).json({
        success: true,
        message: 'Booking accepted! Your calendar slot is now blocked and Admin has been notified.',
        booking,
      });
    } else {
      booking.status = 'REJECTED';
      booking.respondedAt = new Date();
      booking.trainerResponseNote = note || '';
      await booking.save();

      const metadata = buildBookingMetadata(booking, booking.centre, req.user, booking.bookedBy);
      await notifyAllAdmins({
        senderId: req.user._id,
        booking,
        type: 'BOOKING_REJECTED',
        title: `Booking Rejected: ${booking.title}`,
        message: `${req.user.name} rejected "${booking.title}" at ${booking.centre?.name} on ${booking.date} (${booking.startTime} - ${booking.endTime}).${note ? ` Reason: ${note}` : ''}`,
        metadata,
      });

      return res.status(200).json({
        success: true,
        message: 'Booking rejected. Admin has been notified.',
        booking,
      });
    }
  } catch (err) {
    console.error('respondToBooking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to respond to booking', error: err.message });
  }
};

// PUT /api/bookings/:id/cancel (Trainer cancels >= 2 days before, else requests Admin approval)
const cancelBooking = async (req, res) => {
  try {
    const { reason } = req.body;
    const booking = await TrainingBooking.findById(req.params.id)
      .populate('centre')
      .populate('bookedBy', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (String(booking.trainerUser) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You can only cancel your own bookings.' });
    }

    if (booking.status !== 'ACCEPTED') {
      return res.status(400).json({ success: false, message: 'Only accepted bookings can be cancelled.' });
    }

    // Calculate days until session start
    const [year, month, day] = booking.date.split('-').map(Number);
    const [hour, minute] = booking.startTime.split(':').map(Number);
    const sessionStart = new Date(year, month - 1, day, hour, minute, 0);
    const diffMs = sessionStart.getTime() - Date.now();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffDays >= 2) {
      booking.status = 'CANCELLED';
      booking.cancellationReason = reason || 'Cancelled by trainer (2+ days prior)';
      await booking.save();

      const metadata = buildBookingMetadata(booking, booking.centre, req.user, booking.bookedBy);
      await notifyAllAdmins({
        senderId: req.user._id,
        booking,
        type: 'BOOKING_CANCELLED',
        title: `Booking Cancelled: ${booking.title}`,
        message: `${req.user.name} cancelled "${booking.title}" scheduled for ${booking.date} (${booking.startTime} - ${booking.endTime}) at ${booking.centre?.name}.${reason ? ` Reason: ${reason}` : ''}`,
        metadata,
      });

      return res.status(200).json({
        success: true,
        directCancel: true,
        message: 'Booking cancelled and calendar slot released. Admin has been notified.',
        booking,
      });
    } else {
      if (!reason || !reason.trim()) {
        return res.status(400).json({
          success: false,
          requiresApproval: true,
          message: 'Sessions within 2 days require Admin approval. Please provide a reason for cancellation.',
        });
      }

      booking.status = 'CANCELLATION_REQUESTED';
      booking.cancellationReason = reason.trim();
      booking.cancellationRequestedAt = new Date();
      await booking.save();

      const metadata = buildBookingMetadata(booking, booking.centre, req.user, booking.bookedBy);
      await notifyAllAdmins({
        senderId: req.user._id,
        booking,
        type: 'CANCELLATION_REQUESTED',
        title: `Cancellation Approval Needed: ${booking.title}`,
        message: `${req.user.name} requested cancellation for "${booking.title}" on ${booking.date} (${booking.startTime} - ${booking.endTime}) — within 2 days of session. Reason: ${reason.trim()}`,
        metadata,
      });

      return res.status(200).json({
        success: true,
        directCancel: false,
        requiresApproval: true,
        message: 'Session is within 2 days. Cancellation approval request sent to Admin.',
        booking,
      });
    }
  } catch (err) {
    console.error('cancelBooking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to process cancellation', error: err.message });
  }
};

// PUT /api/bookings/:id/review-cancellation (Admin approves or declines trainer's <2 day cancellation request)
const reviewCancellation = async (req, res) => {
  try {
    const { action, note } = req.body; // 'APPROVE' | 'DECLINE'
    if (!['APPROVE', 'DECLINE'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid action. Must be APPROVE or DECLINE.' });
    }

    const booking = await TrainingBooking.findById(req.params.id)
      .populate('centre')
      .populate('trainerUser', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.status !== 'CANCELLATION_REQUESTED') {
      return res.status(400).json({ success: false, message: 'This booking does not have a pending cancellation request.' });
    }

    if (action === 'APPROVE') {
      booking.status = 'CANCELLED';
      booking.adminCancellationNote = note || 'Approved by Admin';
      await booking.save();

      const metadata = buildBookingMetadata(booking, booking.centre, booking.trainerUser, req.user);
      await Notification.create({
        recipient: booking.trainerUser._id,
        sender: req.user._id,
        booking: booking._id,
        type: 'CANCELLATION_APPROVED',
        title: `Cancellation Approved: ${booking.title}`,
        message: `${req.user.name} approved your cancellation request for "${booking.title}" on ${booking.date} (${booking.startTime} - ${booking.endTime}). Slot has been released.`,
        metadata,
      });

      return res.status(200).json({
        success: true,
        message: 'Cancellation approved and trainer notified.',
        booking,
      });
    } else {
      booking.status = 'ACCEPTED';
      booking.adminCancellationNote = note || 'Declined by Admin';
      await booking.save();

      const metadata = buildBookingMetadata(booking, booking.centre, booking.trainerUser, req.user);
      await Notification.create({
        recipient: booking.trainerUser._id,
        sender: req.user._id,
        booking: booking._id,
        type: 'CANCELLATION_DECLINED',
        title: `Cancellation Declined: ${booking.title}`,
        message: `${req.user.name} declined your cancellation request for "${booking.title}" on ${booking.date} (${booking.startTime} - ${booking.endTime}). The session remains confirmed on your calendar.${note ? ` Note: ${note}` : ''}`,
        metadata,
      });

      return res.status(200).json({
        success: true,
        message: 'Cancellation declined; session remains confirmed.',
        booking,
      });
    }
  } catch (err) {
    console.error('reviewCancellation error:', err);
    return res.status(500).json({ success: false, message: 'Failed to review cancellation', error: err.message });
  }
};

// Helper: Haversine distance in meters
const getDistanceMeters = (lat1, lon1, lat2, lon2) => {
  if ([lat1, lon1, lat2, lon2].some((v) => typeof v !== 'number' || Number.isNaN(v))) return null;
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const getTodayYMD = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// PUT /api/bookings/:id/mark-attendance (Trainer marks attendance on session day with geotagging)
const markAttendance = async (req, res) => {
  try {
    const { latitude, longitude, accuracy, selfieDataUrl } = req.body;
    const booking = await TrainingBooking.findById(req.params.id)
      .populate('centre')
      .populate('bookedBy', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    if (String(booking.trainerUser) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You can only mark attendance for your own bookings.' });
    }
    if (booking.status !== 'ACCEPTED') {
      return res.status(400).json({ success: false, message: 'Attendance can only be marked for accepted bookings.' });
    }

    const todayYMD = getTodayYMD();
    if (booking.date !== todayYMD) {
      return res.status(400).json({
        success: false,
        message: `Attendance can only be marked on the day of the session (${booking.date}).`,
      });
    }

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return res.status(400).json({
        success: false,
        message: 'Geotagging location is required. Please enable location access in your browser/system.',
      });
    }

    if (!selfieDataUrl || typeof selfieDataUrl !== 'string' || !selfieDataUrl.startsWith('data:image/')) {
      return res.status(400).json({
        success: false,
        message: 'A live selfie photo is required to mark attendance.',
      });
    }

    const distanceMeters = getDistanceMeters(
      latitude,
      longitude,
      booking.centre?.latitude,
      booking.centre?.longitude
    );

    const MAX_RADIUS_METERS = 50;
    if (distanceMeters === null || distanceMeters > MAX_RADIUS_METERS) {
      return res.status(403).json({
        success: false,
        code: 'OUTSIDE_GEOFENCE',
        distanceMeters,
        maxRadiusMeters: MAX_RADIUS_METERS,
        message: `You are ${distanceMeters !== null ? `${distanceMeters}m` : 'too far'} away from ${booking.centre?.name || 'the training centre'}. You must be within ${MAX_RADIUS_METERS}m to mark attendance.`,
      });
    }

    booking.attendanceMarked = true;
    booking.attendanceMarkedAt = new Date();
    booking.attendanceLocation = {
      latitude,
      longitude,
      accuracy: typeof accuracy === 'number' ? accuracy : null,
      distanceMeters,
      capturedAt: new Date(),
    };
    booking.attendanceSelfie = selfieDataUrl;
    await booking.save();

    const metadata = buildBookingMetadata(booking, booking.centre, req.user, booking.bookedBy);
    await notifyAllAdmins({
      senderId: req.user._id,
      booking,
      type: 'ATTENDANCE_MARKED',
      title: `Trainer Attendance Marked: ${booking.title}`,
      message: `${req.user.name} marked geotagged attendance for "${booking.title}" at ${booking.centre?.name} (${latitude.toFixed(5)}, ${longitude.toFixed(5)}).`,
      metadata,
    });

    return res.status(200).json({
      success: true,
      message: 'Geotagged attendance marked successfully. You can now start the session.',
      booking,
    });
  } catch (err) {
    console.error('markAttendance error:', err);
    return res.status(500).json({ success: false, message: 'Failed to mark attendance', error: err.message });
  }
};

// PUT /api/bookings/:id/start-session (Trainer starts session after marking attendance)
const startSession = async (req, res) => {
  try {
    const booking = await TrainingBooking.findById(req.params.id)
      .populate('centre')
      .populate('bookedBy', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    if (String(booking.trainerUser) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You can only start your own sessions.' });
    }
    if (booking.status !== 'ACCEPTED') {
      return res.status(400).json({ success: false, message: 'Only accepted bookings can be started.' });
    }

    const todayYMD = getTodayYMD();
    if (booking.date !== todayYMD) {
      return res.status(400).json({
        success: false,
        message: `Session can only be started on the session date (${booking.date}).`,
      });
    }

    if (!booking.attendanceMarked) {
      return res.status(400).json({
        success: false,
        message: 'Please enable geotagging and mark your attendance before starting the session.',
      });
    }

    if (!booking.sessionStarted) {
      booking.sessionStarted = true;
      booking.sessionStartedAt = new Date();
      await booking.save();

      const metadata = buildBookingMetadata(booking, booking.centre, req.user, booking.bookedBy);
      await notifyAllAdmins({
        senderId: req.user._id,
        booking,
        type: 'SESSION_STARTED',
        title: `Training Session Started: ${booking.title}`,
        message: `${req.user.name} started "${booking.title}" at ${booking.centre?.name}.`,
        metadata,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Training session started!',
      booking,
    });
  } catch (err) {
    console.error('startSession error:', err);
    return res.status(500).json({ success: false, message: 'Failed to start session', error: err.message });
  }
};

// PUT /api/bookings/:id (Admin edits trainer, reschedules date/time/centre, or updates title/topic)
const updateBooking = async (req, res) => {
  try {
    const { title, topic, trainerId, centreId, date, endDate, startTime, endTime } = req.body;
    const booking = await TrainingBooking.findById(req.params.id)
      .populate('centre')
      .populate('trainerUser', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const nextTitle = title ? title.trim() : booking.title;
    const nextTopic = topic !== undefined ? topic.trim() : booking.topic;
    const nextDate = date || booking.date;
    const nextEndDate = endDate || nextDate;
    const nextStartTime = startTime || booking.startTime;
    const nextEndTime = endTime || booking.endTime;

    if (toTimestamp(nextEndDate, nextEndTime) <= toTimestamp(nextDate, nextStartTime)) {
      return res.status(400).json({
        success: false,
        message: 'End date and time must be after start date and time.',
      });
    }

    const trainerProfile = trainerId
      ? await MentorProfile.findById(trainerId).populate('user', 'name email')
      : await MentorProfile.findById(booking.trainer).populate('user', 'name email');

    if (!trainerProfile || !trainerProfile.user) {
      return res.status(404).json({ success: false, message: 'Trainer not found.' });
    }

    const centre = centreId ? await Centre.findById(centreId) : booking.centre;
    if (!centre) {
      return res.status(404).json({ success: false, message: 'Training centre not found.' });
    }

    // Check overlap excluding this booking itself
    const existingAccepted = await TrainingBooking.find({
      _id: { $ne: booking._id },
      trainerUser: trainerProfile.user._id,
      status: { $in: BLOCKED_STATUSES },
    }).populate('centre', 'name city');

    const conflict = existingAccepted.find((b) =>
      dateTimeRangesOverlap(
        nextDate,
        nextStartTime,
        nextEndDate,
        nextEndTime,
        b.date,
        b.startTime,
        b.endDate || b.date,
        b.endTime
      )
    );

    if (conflict) {
      return res.status(409).json({
        success: false,
        code: 'TRAINER_UNAVAILABLE',
        message: 'Trainer is not available at that time',
        conflictingBooking: {
          title: conflict.title,
          date: conflict.date,
          endDate: conflict.endDate || conflict.date,
          startTime: conflict.startTime,
          endTime: conflict.endTime,
          centreName: conflict.centre?.name,
        },
      });
    }

    const prevTrainerUserId = String(booking.trainerUser?._id || booking.trainerUser);
    const nextTrainerUserId = String(trainerProfile.user._id);
    const trainerChanged = prevTrainerUserId !== nextTrainerUserId;
    const scheduleChanged =
      nextDate !== booking.date ||
      nextEndDate !== (booking.endDate || booking.date) ||
      nextStartTime !== booking.startTime ||
      nextEndTime !== booking.endTime ||
      String(centre._id) !== String(booking.centre?._id || booking.centre);

    booking.title = nextTitle;
    booking.topic = nextTopic;
    booking.trainer = trainerProfile._id;
    booking.trainerUser = trainerProfile.user._id;
    booking.centre = centre._id;
    booking.date = nextDate;
    booking.endDate = nextEndDate;
    booking.startTime = nextStartTime;
    booking.endTime = nextEndTime;

    if (trainerChanged || scheduleChanged) {
      booking.status = 'PENDING_ACCEPTANCE';
      booking.respondedAt = undefined;
      booking.attendanceMarked = false;
      booking.attendanceMarkedAt = undefined;
      booking.attendanceLocation = undefined;
      booking.sessionStarted = false;
      booking.sessionStartedAt = undefined;
    }

    await booking.save();

    const dateRangeLabel = nextEndDate !== nextDate ? `${nextDate} to ${nextEndDate}` : nextDate;
    const metadata = buildBookingMetadata(booking, centre, trainerProfile.user, req.user);

    if (trainerChanged) {
      // Notify previous trainer
      await Notification.create({
        recipient: prevTrainerUserId,
        sender: req.user._id,
        booking: booking._id,
        type: 'BOOKING_CANCELLED',
        title: `Session Reassigned: ${nextTitle}`,
        message: `${req.user.name} reassigned "${nextTitle}" (${dateRangeLabel} ${nextStartTime} - ${nextEndTime}) to another trainer.`,
        metadata,
      });

      // Notify new trainer
      await Notification.create({
        recipient: trainerProfile.user._id,
        sender: req.user._id,
        booking: booking._id,
        type: 'BOOKING_ALLOCATED',
        title: `New Training Allocation: ${nextTitle}`,
        message: `${req.user.name} allocated you for "${nextTitle}" at ${centre.name}, ${centre.city} on ${dateRangeLabel} (${nextStartTime} - ${nextEndTime}). Please accept or reject.`,
        metadata,
      });
    } else if (scheduleChanged) {
      await Notification.create({
        recipient: trainerProfile.user._id,
        sender: req.user._id,
        booking: booking._id,
        type: 'BOOKING_ALLOCATED',
        title: `Training Rescheduled: ${nextTitle}`,
        message: `${req.user.name} rescheduled "${nextTitle}" to ${dateRangeLabel} (${nextStartTime} - ${nextEndTime}) at ${centre.name}, ${centre.city}. Please accept or reject.`,
        metadata,
      });
    }

    const populated = await TrainingBooking.findById(booking._id)
      .populate({ path: 'trainer', populate: { path: 'user', select: 'name email phone employeeId avatarUrl' } })
      .populate('trainerUser', 'name email phone employeeId avatarUrl')
      .populate('centre', 'centreCode name branchType address city state pincode')
      .populate('bookedBy', 'name email employeeId');

    return res.status(200).json({
      success: true,
      message: 'Training session updated successfully.',
      booking: populated,
    });
  } catch (err) {
    console.error('updateBooking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update booking', error: err.message });
  }
};

// DELETE /api/bookings/:id (Admin deletes a training session)
const deleteBooking = async (req, res) => {
  try {
    const booking = await TrainingBooking.findById(req.params.id)
      .populate('centre')
      .populate('trainerUser', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.trainerUser?._id) {
      const metadata = buildBookingMetadata(booking, booking.centre, booking.trainerUser, req.user);
      await Notification.create({
        recipient: booking.trainerUser._id,
        sender: req.user._id,
        type: 'BOOKING_CANCELLED',
        title: `Training Session Removed: ${booking.title}`,
        message: `${req.user.name} deleted the training session "${booking.title}" scheduled for ${booking.date} (${booking.startTime} - ${booking.endTime}) at ${booking.centre?.name || 'Training Centre'}.`,
        metadata,
      });
    }

    await Notification.deleteMany({ booking: booking._id });
    await TrainingBooking.findByIdAndDelete(booking._id);

    return res.status(200).json({
      success: true,
      message: 'Training session deleted.',
    });
  } catch (err) {
    console.error('deleteBooking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete booking', error: err.message });
  }
};

module.exports = {
  getTrainerAvailability,
  getBookings,
  createBooking,
  updateBooking,
  deleteBooking,
  respondToBooking,
  cancelBooking,
  reviewCancellation,
  markAttendance,
  startSession,
};
