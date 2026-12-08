const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/bookingController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', getBookings);
router.get('/trainer-availability', authorize('ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'), getTrainerAvailability);
router.post('/', authorize('ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'), createBooking);
router.put('/:id', authorize('ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'), updateBooking);
router.delete('/:id', authorize('ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'), deleteBooking);
router.put('/:id/respond', authorize('TRAINER', 'MENTOR'), respondToBooking);
router.put('/:id/cancel', authorize('TRAINER', 'MENTOR'), cancelBooking);
router.put('/:id/mark-attendance', authorize('TRAINER', 'MENTOR'), markAttendance);
router.put('/:id/start-session', authorize('TRAINER', 'MENTOR'), startSession);
router.put('/:id/review-cancellation', authorize('ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'), reviewCancellation);

module.exports = router;
