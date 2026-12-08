import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import {
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, MapPin,
  CheckCircle2, XCircle, AlertTriangle, Check, X, Ban, User, RefreshCw, List,
  Navigation, Play, Loader2
} from 'lucide-react';

const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 08:00 to 20:00
const HOUR_HEIGHT = 56; // px per hour

const toMinutes = (timeStr) => {
  const [h, m] = String(timeStr || '08:00').split(':').map(Number);
  return h * 60 + (m || 0);
};

const formatYMD = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getStartOfWeek = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const getDaysUntilSession = (dateStr, startTimeStr) => {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const [hh, mm] = String(startTimeStr || '09:00').split(':').map(Number);
  const start = new Date(y, m - 1, d, hh, mm, 0);
  return (start.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
};

const MAX_GEOFENCE_RADIUS_METERS = 50;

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

export default function MentorView({ currentView = 'calendar' }) {
  const [activeTab, setActiveTab] = useState(currentView);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Calendar state
  const [calMode, setCalMode] = useState('week'); // 'week' | 'month' | 'day'
  const [anchorDate, setAnchorDate] = useState(() => new Date());

  // Selected booking modal
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [responseNote, setResponseNote] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  // Geotagging state for session day check-in
  const [geoLocation, setGeoLocation] = useState(null);
  const [capturingGeo, setCapturingGeo] = useState(false);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    if (currentView) setActiveTab(currentView);
  }, [currentView]);

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getBookings();
      setBookings(res.bookings || []);
    } catch (err) {
      console.error('Failed to load trainer bookings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
    const handleRefresh = () => fetchBookings();
    window.addEventListener('tvs-bookings-updated', handleRefresh);
    return () => window.removeEventListener('tvs-bookings-updated', handleRefresh);
  }, [fetchBookings]);

  const openBookingModal = (b) => {
    setSelectedBooking(b);
    setResponseNote('');
    setCancelReason('');
    setActionError('');
    setGeoLocation(b.attendanceLocation?.latitude ? b.attendanceLocation : null);
    setGeoError('');
  };

  const handleEnableGeotagging = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser/system.');
      return;
    }
    setCapturingGeo(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
        });
        setCapturingGeo(false);
      },
      (err) => {
        setCapturingGeo(false);
        if (err.code === 1) {
          setGeoError('Location permission denied. Please enable geotagging/location access in your browser & system settings, then try again.');
        } else if (err.code === 2) {
          setGeoError('Location unavailable. Ensure GPS/Wi-Fi location services are enabled.');
        } else {
          setGeoError('Timed out capturing location. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleMarkAttendance = async (bookingId) => {
    if (!geoLocation) {
      setGeoError('Please enable geotagging and capture your location first.');
      return;
    }
    try {
      setActionLoading(true);
      setActionError('');
      const res = await api.markBookingAttendance(bookingId, geoLocation);
      if (res.booking) {
        setSelectedBooking(res.booking);
      }
      await fetchBookings();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
    } catch (err) {
      setActionError(err.message || 'Failed to mark attendance');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartSession = async (bookingId) => {
    try {
      setActionLoading(true);
      setActionError('');
      const res = await api.startBookingSession(bookingId);
      if (res.booking) {
        setSelectedBooking(res.booking);
      }
      await fetchBookings();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
    } catch (err) {
      setActionError(err.message || 'Failed to start session');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRespond = async (bookingId, action) => {
    try {
      setActionLoading(true);
      setActionError('');
      await api.respondToBooking(bookingId, { action, note: responseNote });
      await fetchBookings();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
      setSelectedBooking(null);
    } catch (err) {
      setActionError(err.message || 'Failed to update booking');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async (bookingId) => {
    try {
      setActionLoading(true);
      setActionError('');
      const res = await api.cancelBooking(bookingId, { reason: cancelReason });
      await fetchBookings();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
      setSelectedBooking(null);
      if (res?.message) {
        // Optional subtle feedback
      }
    } catch (err) {
      setActionError(err.message || 'Failed to cancel booking');
    } finally {
      setActionLoading(false);
    }
  };

  const navigateCalendar = (dir) => {
    const d = new Date(anchorDate);
    if (calMode === 'week') d.setDate(d.getDate() + dir * 7);
    else if (calMode === 'day') d.setDate(d.getDate() + dir);
    else d.setMonth(d.getMonth() + dir);
    setAnchorDate(d);
  };

  const pendingBookings = bookings.filter((b) => b.status === 'PENDING_ACCEPTANCE');
  const activeCalendarBookings = bookings.filter((b) =>
    ['ACCEPTED', 'PENDING_ACCEPTANCE', 'CANCELLATION_REQUESTED'].includes(b.status)
  );

  const getEventStyle = (status) => {
    switch (status) {
      case 'ACCEPTED':
        return 'bg-tvs-blue text-white border-l-4 border-l-emerald-400 shadow-sm';
      case 'PENDING_ACCEPTANCE':
        return 'bg-amber-50 text-amber-950 border border-amber-300 border-l-4 border-l-amber-500 shadow-xs';
      case 'CANCELLATION_REQUESTED':
        return 'bg-orange-50 text-orange-950 border border-orange-300 border-l-4 border-l-orange-500 shadow-xs';
      default:
        return 'bg-slate-100 text-slate-600 border border-slate-200';
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACCEPTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold uppercase">
            <CheckCircle2 className="w-3 h-3" /> Confirmed (Slot Blocked)
          </span>
        );
      case 'PENDING_ACCEPTANCE':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-extrabold uppercase">
            <Clock className="w-3 h-3" /> Pending Acceptance
          </span>
        );
      case 'CANCELLATION_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-300 text-[10px] font-extrabold uppercase">
            <AlertTriangle className="w-3 h-3" /> Cancel Approval Pending
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-extrabold uppercase">
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-extrabold uppercase">
            <Ban className="w-3 h-3" /> Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  // Week days array
  const weekStart = getStartOfWeek(anchorDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  // Month grid array
  const monthStart = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
  const monthGridStart = getStartOfWeek(monthStart);
  const monthDays = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(monthGridStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  const todayYMD = formatYMD(new Date());

  const getHeaderRangeLabel = () => {
    if (calMode === 'week') {
      const start = weekDays[0];
      const end = weekDays[6];
      const opts = { month: 'short', day: 'numeric' };
      return `${start.toLocaleDateString('en-US', opts)} – ${end.toLocaleDateString('en-US', { ...opts, year: 'numeric' })}`;
    }
    if (calMode === 'day') {
      return anchorDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    }
    return anchorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  if (loading && bookings.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tvs-blue"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Pending Booking Requests Alert Banner */}
      {pendingBookings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <h2 className="text-xs sm:text-sm font-extrabold text-amber-950">
                {pendingBookings.length} Pending Training Allocation{pendingBookings.length > 1 ? 's' : ''} Requiring Your Response
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {pendingBookings.map((b) => (
              <div key={b._id} className="bg-white rounded-xl border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 truncate">{b.title}</div>
                  <div className="text-[11px] text-slate-600 flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3 h-3 text-tvs-blue shrink-0" />
                    <span>{b.date} &bull; {b.startTime} – {b.endTime}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 flex items-center gap-1.5 mt-0.5 truncate">
                    <MapPin className="w-3 h-3 text-tvs-red shrink-0" />
                    <span className="truncate">{b.centre?.name}, {b.centre?.city}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleRespond(b._id, 'ACCEPT')}
                    disabled={actionLoading}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Accept
                  </button>
                  <button
                    onClick={() => openBookingModal(b)}
                    className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CALENDAR VIEW (MS Teams / Zoom style) */}
      {activeTab === 'calendar' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
          {/* Calendar Toolbar */}
          <div className="p-3 sm:p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 mr-1">
                <CalendarIcon className="w-5 h-5 text-tvs-blue" />
                <h1 className="text-sm sm:text-base font-extrabold text-slate-900">Training Calendar</h1>
              </div>

              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-0.5">
                <button
                  onClick={() => navigateCalendar(-1)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                  aria-label="Previous"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setAnchorDate(new Date())}
                  className="px-2.5 py-1 rounded-lg hover:bg-slate-100 text-xs font-bold text-slate-700"
                >
                  Today
                </button>
                <button
                  onClick={() => navigateCalendar(1)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                  aria-label="Next"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <span className="text-xs sm:text-sm font-extrabold text-slate-800 ml-1">
                {getHeaderRangeLabel()}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={fetchBookings}
                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                title="Refresh Calendar"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center bg-slate-200/70 p-1 rounded-xl">
                {['day', 'week', 'month'].map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setCalMode(mode)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-all ${
                      calMode === mode
                        ? 'bg-white text-tvs-blue shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-4 flex-wrap text-[11px] font-semibold text-slate-600 bg-white">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-tvs-blue inline-block" /> Confirmed (Blocked)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-400 inline-block" /> Pending Acceptance
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-orange-400 inline-block" /> Cancellation Approval Pending
            </span>
          </div>

          {/* WEEK VIEW */}
          {calMode === 'week' && (
            <div className="overflow-x-auto">
              <div className="min-w-[760px]">
                {/* Day Headers */}
                <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-slate-200 bg-slate-50/50">
                  <div className="py-2.5 px-2 text-[10px] font-bold text-slate-400 text-center">GMT+5:30</div>
                  {weekDays.map((day) => {
                    const ymd = formatYMD(day);
                    const isToday = ymd === todayYMD;
                    return (
                      <div
                        key={ymd}
                        className={`py-2 px-2 text-center border-l border-slate-200 ${isToday ? 'bg-blue-50/60' : ''}`}
                      >
                        <div className={`text-[10px] font-bold uppercase ${isToday ? 'text-tvs-blue' : 'text-slate-500'}`}>
                          {day.toLocaleDateString('en-US', { weekday: 'short' })}
                        </div>
                        <div className={`mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold ${
                          isToday ? 'bg-tvs-blue text-white' : 'text-slate-800'
                        }`}>
                          {day.getDate()}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Time Grid */}
                <div className="grid grid-cols-[64px_repeat(7,1fr)] relative" style={{ height: HOURS.length * HOUR_HEIGHT }}>
                  {/* Hour Labels */}
                  <div className="border-r border-slate-200 bg-slate-50/30">
                    {HOURS.map((h) => (
                      <div key={h} style={{ height: HOUR_HEIGHT }} className="pr-2 pt-1 text-right text-[10px] font-semibold text-slate-400 border-b border-slate-100">
                        {String(h).padStart(2, '0')}:00
                      </div>
                    ))}
                  </div>

                  {/* 7 Day Columns */}
                  {weekDays.map((day) => {
                    const ymd = formatYMD(day);
                    const isToday = ymd === todayYMD;
                    const dayBookings = activeCalendarBookings.filter((b) => b.date === ymd);

                    return (
                      <div
                        key={ymd}
                        className={`relative border-l border-slate-200 ${isToday ? 'bg-blue-50/20' : ''}`}
                      >
                        {/* Hour background lines */}
                        {HOURS.map((h) => (
                          <div key={h} style={{ height: HOUR_HEIGHT }} className="border-b border-slate-100" />
                        ))}

                        {/* Events */}
                        {dayBookings.map((b) => {
                          const startMin = Math.max(toMinutes(b.startTime), 8 * 60);
                          const endMin = Math.min(toMinutes(b.endTime), 21 * 60);
                          const topPx = ((startMin - 8 * 60) / 60) * HOUR_HEIGHT;
                          const heightPx = Math.max(((endMin - startMin) / 60) * HOUR_HEIGHT, 32);

                          return (
                            <button
                              key={b._id}
                              type="button"
                              onClick={() => openBookingModal(b)}
                              style={{ top: topPx + 2, height: heightPx - 4 }}
                              className={`absolute left-1 right-1 rounded-lg px-2 py-1 text-left overflow-hidden transition-transform hover:scale-[1.01] hover:z-10 ${getEventStyle(b.status)}`}
                            >
                              <div className="text-[11px] font-extrabold leading-tight truncate">{b.title}</div>
                              <div className="text-[10px] opacity-90 truncate mt-0.5">
                                {b.startTime} – {b.endTime}
                              </div>
                              {heightPx >= 52 && (
                                <div className="text-[10px] opacity-85 truncate flex items-center gap-0.5 mt-0.5">
                                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                                  {b.centre?.city || b.centre?.name}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* MONTH VIEW */}
          {calMode === 'month' && (
            <div>
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center py-2 text-[11px] font-extrabold text-slate-500 uppercase">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 auto-rows-[minmax(95px,auto)]">
                {monthDays.map((day) => {
                  const ymd = formatYMD(day);
                  const isCurrentMonth = day.getMonth() === anchorDate.getMonth();
                  const isToday = ymd === todayYMD;
                  const dayBookings = activeCalendarBookings.filter((b) => b.date === ymd);

                  return (
                    <div
                      key={ymd}
                      className={`p-1.5 border-b border-r border-slate-100 ${
                        isCurrentMonth ? 'bg-white' : 'bg-slate-50/60 text-slate-400'
                      } ${isToday ? 'ring-2 ring-inset ring-tvs-blue/40 bg-blue-50/20' : ''}`}
                    >
                      <div className="flex justify-end mb-1">
                        <span className={`text-[11px] font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                          isToday ? 'bg-tvs-blue text-white' : ''
                        }`}>
                          {day.getDate()}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {dayBookings.map((b) => (
                          <button
                            key={b._id}
                            type="button"
                            onClick={() => openBookingModal(b)}
                            className={`w-full text-left px-1.5 py-1 rounded text-[10px] font-bold truncate ${getEventStyle(b.status)}`}
                          >
                            {b.startTime} {b.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DAY VIEW */}
          {calMode === 'day' && (
            <div className="p-4 space-y-3">
              {(() => {
                const ymd = formatYMD(anchorDate);
                const dayBookings = activeCalendarBookings.filter((b) => b.date === ymd);
                if (dayBookings.length === 0) {
                  return (
                    <div className="py-12 text-center text-xs text-slate-400">
                      No training sessions scheduled on {ymd}. Your calendar is open.
                    </div>
                  );
                }
                return dayBookings.map((b) => (
                  <button
                    key={b._id}
                    type="button"
                    onClick={() => openBookingModal(b)}
                    className={`w-full text-left p-4 rounded-2xl transition-all hover:shadow-md ${getEventStyle(b.status)}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold">{b.title}</div>
                        <div className="text-xs opacity-90 mt-1 flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5" /> {b.startTime} – {b.endTime}
                        </div>
                        <div className="text-xs opacity-90 mt-1 flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5" /> {b.centre?.name}, {b.centre?.city}
                        </div>
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-white/20">
                        {b.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </button>
                ));
              })()}
            </div>
          )}
        </div>
      )}

      {/* LIST / REQUESTS TAB */}
      {activeTab === 'requests' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <List className="w-4 h-4 text-tvs-blue" />
              <h2 className="text-sm font-extrabold text-slate-900">All Allocated Training Sessions</h2>
            </div>
            <button onClick={fetchBookings} className="text-xs font-bold text-tvs-blue hover:underline flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {bookings.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">No training sessions allocated yet.</div>
            ) : (
              bookings.map((b) => (
                <div
                  key={b._id}
                  onClick={() => openBookingModal(b)}
                  className="p-4 hover:bg-slate-50 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-extrabold text-slate-900">{b.title}</span>
                      {getStatusBadge(b.status)}
                    </div>
                    <div className="text-xs text-slate-600 flex items-center gap-3 flex-wrap">
                      <span className="flex items-center gap-1 font-semibold">
                        <Clock className="w-3.5 h-3.5 text-tvs-blue" /> {b.date} &bull; {b.startTime} – {b.endTime}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-tvs-red" /> {b.centre?.name}, {b.centre?.city}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-tvs-blue shrink-0">View / Manage &rarr;</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SESSION DETAIL & ACTION MODAL */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden my-auto">
            <div className="bg-gradient-to-r from-tvs-blue to-tvs-darkBlue text-white p-4 px-5 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm">{selectedBooking.title}</h3>
                <p className="text-[11px] text-blue-100">Training Session Details</p>
              </div>
              <button onClick={() => setSelectedBooking(null)} className="p-1 text-blue-100 hover:text-white rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                {getStatusBadge(selectedBooking.status)}
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <User className="w-3.5 h-3.5" /> Allocated by {selectedBooking.bookedBy?.name || 'Admin'}
                </span>
              </div>

              {selectedBooking.topic && (
                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {selectedBooking.topic}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Date &amp; Time</div>
                  <div className="font-extrabold text-slate-900 mt-1">{selectedBooking.date}</div>
                  <div className="font-bold text-tvs-blue">{selectedBooking.startTime} – {selectedBooking.endTime}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Training Centre</div>
                  <div className="font-extrabold text-slate-900 mt-1">{selectedBooking.centre?.name}</div>
                  <div className="text-[11px] text-slate-600">{selectedBooking.centre?.address}, {selectedBooking.centre?.city}</div>
                </div>
              </div>

              {actionError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {actionError}
                </div>
              )}

              {/* Actions for PENDING_ACCEPTANCE */}
              {selectedBooking.status === 'PENDING_ACCEPTANCE' && (
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Optional Note / Reason (if rejecting)</label>
                    <input
                      type="text"
                      placeholder="e.g. Confirmed, or travelling on this date..."
                      value={responseNote}
                      onChange={(e) => setResponseNote(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-tvs-blue"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={actionLoading}
                      onClick={() => handleRespond(selectedBooking._id, 'ACCEPT')}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" /> Accept &amp; Block Slot
                    </button>
                    <button
                      disabled={actionLoading}
                      onClick={() => handleRespond(selectedBooking._id, 'REJECT')}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <X className="w-4 h-4" /> Reject Booking
                    </button>
                  </div>
                </div>
              )}

              {/* Actions for ACCEPTED (Session-day Geotagging + Attendance + Start, & 2-day cancellation rule) */}
              {selectedBooking.status === 'ACCEPTED' && (() => {
                const daysLeft = getDaysUntilSession(selectedBooking.date, selectedBooking.startTime);
                const canDirectCancel = daysLeft >= 2;
                const isSessionToday = selectedBooking.date === todayYMD;
                const distanceFromCentre = geoLocation
                  ? getDistanceMeters(
                      geoLocation.latitude,
                      geoLocation.longitude,
                      selectedBooking.centre?.latitude,
                      selectedBooking.centre?.longitude
                    )
                  : null;
                const isWithin50m =
                  distanceFromCentre !== null && distanceFromCentre <= MAX_GEOFENCE_RADIUS_METERS;

                return (
                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    {/* Session Day Check-In & Start */}
                    {isSessionToday ? (
                      <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-extrabold text-tvs-blue flex items-center gap-1.5">
                            <Navigation className="w-4 h-4" />
                            Session Day Check-In ({selectedBooking.date})
                          </div>
                          {selectedBooking.sessionStarted && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold uppercase">
                              Session Started
                            </span>
                          )}
                        </div>

                        {/* Step 1: Enable Geotagging */}
                        {!selectedBooking.attendanceMarked && (
                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={handleEnableGeotagging}
                              disabled={capturingGeo}
                              className="w-full py-2 px-3 rounded-xl bg-white hover:bg-slate-50 border border-blue-300 text-tvs-blue text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              {capturingGeo ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Capturing Geotagged Location...
                                </>
                              ) : (
                                <>
                                  <MapPin className="w-3.5 h-3.5 text-tvs-red" />
                                  {geoLocation ? 'Re-capture Geotagged Location' : '1. Enable Geotagging & Capture Location'}
                                </>
                              )}
                            </button>

                            {geoError && (
                              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700">
                                {geoError}
                              </div>
                            )}

                            {geoLocation && (
                              <div className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                                isWithin50m
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-red-50 border-red-200 text-red-800'
                              }`}>
                                <div className="flex items-center justify-between">
                                  <span className="font-bold flex items-center gap-1">
                                    {isWithin50m ? (
                                      <><CheckCircle2 className="w-3.5 h-3.5" /> Within 50m Geofence</>
                                    ) : (
                                      <><AlertTriangle className="w-3.5 h-3.5" /> Outside 50m Radius</>
                                    )}
                                  </span>
                                  <span className="font-mono text-[10px]">
                                    {geoLocation.latitude.toFixed(5)}, {geoLocation.longitude.toFixed(5)}
                                  </span>
                                </div>
                                <div className="text-[10px] font-semibold">
                                  {distanceFromCentre !== null
                                    ? isWithin50m
                                      ? `Distance from ${selectedBooking.centre?.name}: ${distanceFromCentre}m (Allowed <= 50m)`
                                      : `You are ${distanceFromCentre}m away from ${selectedBooking.centre?.name}. You must be within 50m to mark attendance.`
                                    : 'Centre coordinates unavailable to verify 50m radius.'}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Already marked attendance info */}
                        {selectedBooking.attendanceMarked && (
                          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 space-y-0.5">
                            <div className="font-extrabold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Attendance Marked
                            </div>
                            {selectedBooking.attendanceLocation?.latitude && (
                              <div className="font-mono text-[10px]">
                                Geotag: {selectedBooking.attendanceLocation.latitude.toFixed(5)}, {selectedBooking.attendanceLocation.longitude.toFixed(5)}
                                {typeof selectedBooking.attendanceLocation.distanceMeters === 'number'
                                  ? ` (${selectedBooking.attendanceLocation.distanceMeters}m from centre)`
                                  : ''}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Step 2 & 3: Mark My Attendance -> Start Session */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={actionLoading || selectedBooking.attendanceMarked || !geoLocation || !isWithin50m}
                            onClick={() => handleMarkAttendance(selectedBooking._id)}
                            className="py-2.5 px-3 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {selectedBooking.attendanceMarked ? 'Attendance Marked' : '2. Mark My Attendance'}
                          </button>

                          <button
                            type="button"
                            disabled={actionLoading || !selectedBooking.attendanceMarked || selectedBooking.sessionStarted}
                            onClick={() => handleStartSession(selectedBooking._id)}
                            className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
                          >
                            <Play className="w-3.5 h-3.5" />
                            {selectedBooking.sessionStarted ? 'Session Started' : '3. Start Session'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                        On the session day (<span className="font-bold">{selectedBooking.date}</span>), enable geotagging here to mark your attendance and start the session.
                      </div>
                    )}

                    {/* Cancellation Section (only if session has not started) */}
                    {!selectedBooking.sessionStarted && (
                      <>
                        {!canDirectCancel ? (
                          <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-900 flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                            <div>
                              <div className="font-extrabold">Within 2 Days Policy</div>
                              <div className="text-[11px] mt-0.5">
                                Trainers can only cancel directly 2 or more days before the session date. Because this session starts in less than 2 days, you must seek approval from Admin.
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-100 text-[11px] text-tvs-blue font-semibold">
                            This session is {Math.floor(daysLeft)} day(s) away. You may cancel directly (Admin will be notified).
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Cancellation Reason {!canDirectCancel ? '*' : '(Optional)'}
                          </label>
                          <textarea
                            rows={2}
                            placeholder="Provide reason for cancellation..."
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-tvs-blue"
                          />
                        </div>

                        <button
                          disabled={actionLoading || (!canDirectCancel && !cancelReason.trim())}
                          onClick={() => handleCancel(selectedBooking._id)}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                            canDirectCancel
                              ? 'bg-red-600 hover:bg-red-700 text-white'
                              : 'bg-orange-600 hover:bg-orange-700 text-white'
                          }`}
                        >
                          <Ban className="w-4 h-4" />
                          {canDirectCancel ? 'Cancel Booking' : 'Request Cancellation Approval from Admin'}
                        </button>
                      </>
                    )}
                  </div>
                );
              })()}

              {/* Info for CANCELLATION_REQUESTED */}
              {selectedBooking.status === 'CANCELLATION_REQUESTED' && (
                <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-900">
                  <div className="font-bold">Cancellation Approval Pending</div>
                  <div className="text-[11px] mt-0.5">
                    Your request has been sent to Admin. Until approved, this time slot remains blocked on your calendar.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
