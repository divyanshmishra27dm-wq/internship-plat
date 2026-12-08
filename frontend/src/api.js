// Official Cloudflare Tunnel Endpoint for Mobile App & Remote Access
export const CLOUDFLARE_API_URL = 'https://independence-lets-click-essays.trycloudflare.com/api';

export const getApiBase = () => {
  const custom = localStorage.getItem('tvs_custom_api_url');
  if (custom) return custom;
  // If running inside Capacitor Native Android APK:
  if (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform()) {
    return CLOUDFLARE_API_URL;
  }
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/+$/, '');
  }
  return '/vt/api';
};

export const setCustomApiBase = (url) => {
  if (url) localStorage.setItem('tvs_custom_api_url', url.replace(/\/+$/, ''));
  else localStorage.removeItem('tvs_custom_api_url');
};

export const getAuthToken = () => localStorage.getItem('tvs_token');
export const setAuthToken = (token) => localStorage.setItem('tvs_token', token);
export const removeAuthToken = () => localStorage.removeItem('tvs_token');

export const getStoredUser = () => {
  const user = localStorage.getItem('tvs_user');
  return user ? JSON.parse(user) : null;
};

export const setStoredUser = (user) => {
  localStorage.setItem('tvs_user', JSON.stringify(user));
};

export const clearAuth = () => {
  localStorage.removeItem('tvs_token');
  localStorage.removeItem('tvs_user');
};

const request = async (endpoint, options = {}) => {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const baseUrl = getApiBase();
  let response;
  try {
    response = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (netErr) {
    // If native Android fails on 10.0.2.2, retry with local Wi-Fi IP 172.23.11.27
    if (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform() && baseUrl.includes('10.0.2.2')) {
      try {
        const fallbackUrl = 'http://172.23.11.27:5003/api';
        response = await fetch(`${fallbackUrl}${endpoint}`, {
          ...options,
          headers,
        });
      } catch (fallbackErr) {
        throw new Error('Unable to connect to TVS Training Hub server. Check server status or Wi-Fi network.');
      }
    } else {
      throw netErr;
    }
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.message || `Request failed with status ${response.status}`);
    err.status = response.status;
    err.code = data.code;
    err.data = data;
    throw err;
  }

  return data;
};

export const api = {
  // Auth
  login: (email, password) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }),
  getProfile: () => request('/auth/profile'),
  getDemoAccounts: () => request('/auth/demo-accounts'),

  // Delivery Head
  getPoolsOverview: () => request('/delivery-head/pools-overview'),
  getStudents: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/delivery-head/students?${query}`);
  },
  getMentors: () => request('/delivery-head/mentors'),
  createMentor: (mentorData) => request('/delivery-head/mentors', {
    method: 'POST',
    body: JSON.stringify(mentorData),
  }),
  updateMentor: (mentorId, updateData) => request(`/delivery-head/mentors/${mentorId}`, {
    method: 'PUT',
    body: JSON.stringify(updateData),
  }),
  getCentres: () => request('/delivery-head/centres'),
  createCentre: (centreData) => request('/delivery-head/centres', {
    method: 'POST',
    body: JSON.stringify(centreData),
  }),
  assignMentor: (payload) => request('/delivery-head/assign-mentor', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getDispatchedEmails: () => request('/delivery-head/dispatched-emails'),

  // Mentor
  getMentorDashboard: () => request('/mentor/dashboard'),
  getAssignedMentees: () => request('/mentor/mentees'),
  getMenteeDetails: (menteeId) => request(`/mentor/mentees/${menteeId}`),
  getPendingGoals: () => request('/mentor/goals'),
  reviewGoal: (goalId, payload) => request(`/mentor/goals/${goalId}/review`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  getPendingLeaves: () => request('/mentor/leaves'),
  reviewLeave: (leaveId, payload) => request(`/mentor/leaves/${leaveId}/review`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  getAttendanceRequests: () => request('/mentor/attendance-requests'),
  reviewAttendanceRequest: (attendanceId, payload) => request(`/mentor/attendance-requests/${attendanceId}/review`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  submitHireability: (menteeId, payload) => request(`/mentor/mentees/${menteeId}/hireability`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  getMentorEmails: () => request('/mentor/emails'),

  // Student
  getStudentDashboard: () => request('/student/dashboard'),
  markAttendance: (geoData = {}) => request('/student/attendance/mark', {
    method: 'POST',
    body: JSON.stringify(geoData),
  }),
  getAttendanceHistory: () => request('/student/attendance/history'),
  getStudentGoals: () => request('/student/goals'),
  submitGoal: (goalId, payload) => request(`/student/goals/${goalId}/submit`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  getActivityLogs: () => request('/student/activities'),
  createActivityLog: (logData) => request('/student/activities', {
    method: 'POST',
    body: JSON.stringify(logData),
  }),
  getLeaveRequests: () => request('/student/leaves'),
  applyLeave: (leaveData) => request('/student/leaves', {
    method: 'POST',
    body: JSON.stringify(leaveData),
  }),

  // Grievances & Feedback
  submitGrievance: (payload) => request('/grievances', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getGrievances: () => request('/grievances'),

  // Training Bookings & Availability
  getBookings: () => request('/bookings'),
  getTrainerAvailability: (date, startTime, endTime, endDate, excludeBookingId) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (endDate) params.set('endDate', endDate);
    if (startTime) params.set('startTime', startTime);
    if (endTime) params.set('endTime', endTime);
    if (excludeBookingId) params.set('excludeBookingId', excludeBookingId);
    return request(`/bookings/trainer-availability?${params.toString()}`);
  },
  createBooking: (payload) => request('/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  updateBooking: (bookingId, payload) => request(`/bookings/${bookingId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deleteBooking: (bookingId) => request(`/bookings/${bookingId}`, {
    method: 'DELETE',
  }),
  respondToBooking: (bookingId, payload) => request(`/bookings/${bookingId}/respond`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  cancelBooking: (bookingId, payload = {}) => request(`/bookings/${bookingId}/cancel`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  markBookingAttendance: (bookingId, location) => request(`/bookings/${bookingId}/mark-attendance`, {
    method: 'PUT',
    body: JSON.stringify(location),
  }),
  startBookingSession: (bookingId) => request(`/bookings/${bookingId}/start-session`, {
    method: 'PUT',
  }),
  reviewCancellation: (bookingId, payload) => request(`/bookings/${bookingId}/review-cancellation`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),

  // Notifications
  getNotifications: () => request('/notifications'),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PUT' }),

  // Superadmin (/admin)
  superAdminLogin: (username, password) => request('/superadmin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  }),
  getSuperAdminAnalytics: async (month) => {
    const token = localStorage.getItem('tvs_superadmin_token');
    const baseUrl = getApiBase();
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    const res = await fetch(`${baseUrl}/superadmin/analytics${qs}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || `Request failed with status ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  },

  // Admin
  resetSeedData: () => request('/admin/reset-seed', { method: 'POST' }),
};
