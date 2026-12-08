import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import {
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, ChevronDown, Clock, MapPin,
  CheckCircle2, XCircle, AlertTriangle, Check, X, Ban, User, RefreshCw, List,
  Navigation, Play, Loader2
} from 'lucide-react';

const HOURS = Array.from({ length: 12 }, (_, i) => i + 8); // 08:00 to 19:00
const HOUR_HEIGHT = 36; // compact px per hour so full day fits on screen without scroll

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

export default function MentorView({ currentView = 'calendar', onOpenAttendance }) {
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
  const [showCancelSection, setShowCancelSection] = useState(false);
  const [openSections, setOpenSections] = useState({
    today: true,
    upcoming: true,
    completed: false,
    other: false,
  });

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
    setShowCancelSection(false);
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
    <div className="space-y-3 pb-4">
      {/* Pending Booking Requests Alert Banner */}
      {pendingBookings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 sm:p-3.5 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <h2 className="text-xs font-extrabold text-amber-950">
                {pendingBookings.length} Pending Allocation{pendingBookings.length > 1 ? 's' : ''}
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {pendingBookings.map((b) => (
              <div key={b._id} className="bg-white rounded-xl border border-amber-200 p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 truncate">{b.title}</div>
                  <div className="text-[10px] text-slate-600 truncate">
                    {b.date} &bull; {b.startTime}–{b.endTime} &bull; {b.centre?.city}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleRespond(b._id, 'ACCEPT')}
                    disabled={actionLoading}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> Accept
                  </button>
                  <button
                    onClick={() => openBookingModal(b)}
                    className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[10px] font-bold flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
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
          <div className="p-2.5 sm:p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70">
            <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <CalendarIcon className="w-4 h-4 text-tvs-blue shrink-0" />
                <h1 className="text-xs sm:text-sm font-extrabold text-slate-900">Calendar</h1>
              </div>

              <div className="flex items-center gap-0.5 bg-white border border-slate-200 rounded-xl p-0.5">
                <button
                  onClick={() => navigateCalendar(-1)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
                  aria-label="Previous"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setAnchorDate(new Date())}
                  className="px-2 py-0.5 rounded-lg hover:bg-slate-100 text-[11px] font-bold text-slate-700"
                >
                  Today
                </button>
                <button
                  onClick={() => navigateCalendar(1)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
                  aria-label="Next"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="text-[11px] sm:text-xs font-extrabold text-slate-800">
                {getHeaderRangeLabel()}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2">
              <button
                onClick={fetchBookings}
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                title="Refresh Calendar"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center bg-slate-200/70 p-0.5 rounded-xl flex-1 sm:flex-initial">
                {['day', 'week', 'month'].map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setCalMode(mode)}
                    className={`flex-1 sm:flex-initial px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-all ${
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

          {/* Compact Single-Row Legend */}
          <div className="px-3 py-1.5 border-b border-slate-100 flex items-center gap-x-3 gap-y-1 flex-wrap text-[10px] font-semibold text-slate-600 bg-white">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-tvs-blue inline-block" /> Confirmed
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-amber-400 inline-block" /> Pending
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-orange-400 inline-block" /> Cancel Pending
            </span>
          </div>

          {/* WEEK VIEW — 7-column MS Teams-style time-grid fitting all screen widths */}
          {calMode === 'week' && (
            <div className="w-full overflow-hidden">
              {/* Day Headers */}
              <div className="grid grid-cols-[34px_repeat(7,minmax(0,1fr))] sm:grid-cols-[54px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50/70">
                <div className="py-2 px-0.5 text-[8px] sm:text-[10px] font-bold text-slate-400 text-center flex items-center justify-center">
                  IST
                </div>
                {weekDays.map((day) => {
                  const ymd = formatYMD(day);
                  const isToday = ymd === todayYMD;
                  return (
                    <div
                      key={ymd}
                      className={`py-1.5 px-0.5 text-center border-l border-slate-200 relative ${
                        isToday ? 'bg-blue-50/70 border-t-2 border-t-tvs-blue' : ''
                      }`}
                    >
                      <div className={`text-[11px] sm:text-xs font-extrabold leading-tight ${
                        isToday ? 'text-tvs-blue' : 'text-slate-800'
                      }`}>
                        {String(day.getDate()).padStart(2, '0')}
                      </div>
                      <div className={`text-[9px] sm:text-[10px] font-bold uppercase leading-tight ${
                        isToday ? 'text-tvs-blue' : 'text-slate-500'
                      }`}>
                        {day.toLocaleDateString('en-US', { weekday: 'short' })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Time Grid */}
              <div
                className="grid grid-cols-[34px_repeat(7,minmax(0,1fr))] sm:grid-cols-[54px_repeat(7,minmax(0,1fr))] relative"
                style={{ height: HOURS.length * HOUR_HEIGHT }}
              >
                {/* Hour Labels */}
                <div className="border-r border-slate-200 bg-slate-50/40">
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      style={{ height: HOUR_HEIGHT }}
                      className="pr-1 sm:pr-1.5 pt-0.5 text-right text-[9px] sm:text-[10px] font-semibold text-slate-400 border-b border-slate-100"
                    >
                      <span className="sm:hidden">{String(h).padStart(2, '0')}</span>
                      <span className="hidden sm:inline">{String(h).padStart(2, '0')}:00</span>
                    </div>
                  ))}
                </div>

                {/* 7 Day Columns */}
                {weekDays.map((day) => {
                  const ymd = formatYMD(day);
                  const isToday = ymd === todayYMD;
                  const dayBookings = activeCalendarBookings.filter((b) => b.date === ymd);
                  const now = new Date();
                  const nowMin = now.getHours() * 60 + now.getMinutes();
                  const showNowLine = isToday && nowMin >= 8 * 60 && nowMin <= 20 * 60;
                  const nowTopPx = ((nowMin - 8 * 60) / 60) * HOUR_HEIGHT;

                  return (
                    <div
                      key={ymd}
                      className={`relative border-l border-slate-200 min-w-0 ${isToday ? 'bg-blue-50/25' : ''}`}
                    >
                      {HOURS.map((h) => (
                        <div key={h} style={{ height: HOUR_HEIGHT }} className="border-b border-slate-100" />
                      ))}

                      {/* MS Teams-style current time indicator */}
                      {showNowLine && (
                        <div
                          style={{ top: nowTopPx }}
                          className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                        >
                          <span className="w-2 h-2 rounded-full bg-tvs-red -ml-1 shrink-0" />
                          <span className="h-[1.5px] w-full bg-tvs-red" />
                        </div>
                      )}

                      {dayBookings.map((b) => {
                        const startMin = Math.max(toMinutes(b.startTime), 8 * 60);
                        const endMin = Math.min(toMinutes(b.endTime), 20 * 60);
                        const topPx = ((startMin - 8 * 60) / 60) * HOUR_HEIGHT;
                        const heightPx = Math.max(((endMin - startMin) / 60) * HOUR_HEIGHT, 24);

                        return (
                          <button
                            key={b._id}
                            type="button"
                            onClick={() => openBookingModal(b)}
                            style={{ top: topPx + 1, height: heightPx - 2 }}
                            className={`absolute left-0.5 right-0.5 rounded sm:rounded-lg px-0.5 sm:px-1.5 py-0.5 text-left overflow-hidden transition-transform hover:scale-[1.01] hover:z-10 ${getEventStyle(b.status)}`}
                          >
                            <div className="text-[8px] sm:text-[10px] font-extrabold leading-tight truncate">
                              {b.title}
                            </div>
                            <div className="text-[7px] sm:text-[9px] opacity-90 truncate">
                              {b.startTime}–{b.endTime}
                            </div>
                            {heightPx >= 46 && (
                              <div className="hidden sm:flex text-[9px] opacity-85 truncate items-center gap-0.5">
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
          )}

          {/* MONTH VIEW */}
          {calMode === 'month' && (
            <div>
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center py-1.5 text-[10px] font-extrabold text-slate-500 uppercase">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthDays.map((day) => {
                  const ymd = formatYMD(day);
                  const isCurrentMonth = day.getMonth() === anchorDate.getMonth();
                  const isToday = ymd === todayYMD;
                  const dayBookings = activeCalendarBookings.filter((b) => b.date === ymd);
                  const hasMore = dayBookings.length > 3;
                  const visibleBookings = hasMore ? dayBookings.slice(0, 2) : dayBookings.slice(0, 3);
                  const remainingCount = dayBookings.length - visibleBookings.length;

                  return (
                    <div
                      key={ymd}
                      onClick={() => {
                        setAnchorDate(new Date(day));
                        setCalMode('day');
                      }}
                      className={`h-[76px] sm:h-[96px] overflow-hidden p-1 border-b border-r border-slate-100 cursor-pointer hover:bg-slate-50/80 transition-colors flex flex-col ${
                        isCurrentMonth ? 'bg-white' : 'bg-slate-50/60 text-slate-400'
                      } ${isToday ? 'ring-2 ring-inset ring-tvs-blue/40 bg-blue-50/20' : ''}`}
                    >
                      <div className="flex justify-end mb-0.5 shrink-0">
                        <span className={`text-[10px] font-bold w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded-full ${
                          isToday ? 'bg-tvs-blue text-white' : ''
                        }`}>
                          {day.getDate()}
                        </span>
                      </div>
                      <div className="space-y-0.5 min-h-0 flex-1 overflow-hidden">
                        {visibleBookings.map((b) => (
                          <button
                            key={b._id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openBookingModal(b);
                            }}
                            className={`w-full text-left px-1 py-0.5 rounded text-[8px] sm:text-[9px] font-bold truncate leading-tight ${getEventStyle(b.status)}`}
                          >
                            <span className="hidden sm:inline">{b.startTime} </span>{b.title}
                          </button>
                        ))}
                        {hasMore && (
                          <div className="w-full text-center px-1 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-tvs-blue text-[8px] sm:text-[9px] font-extrabold leading-tight truncate">
                            +{remainingCount} more
                          </div>
                        )}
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
      {activeTab === 'requests' && (() => {
        const now = new Date();
        const isSessionEnded = (b) => {
          const endD = b.endDate || b.date;
          const [y, m, d] = String(endD).split('-').map(Number);
          const [hh, mm] = String(b.endTime || '23:59').split(':').map(Number);
          return new Date(y, m - 1, d, hh, mm, 0).getTime() < now.getTime();
        };

        const isTodaySession = (b) => {
          if (['CANCELLED', 'REJECTED'].includes(b.status)) return false;
          const endD = b.endDate || b.date;
          return todayYMD >= b.date && todayYMD <= endD && !isSessionEnded(b);
        };

        const isUpcomingSession = (b) => {
          if (['CANCELLED', 'REJECTED'].includes(b.status)) return false;
          return b.date > todayYMD;
        };

        const isCompletedSession = (b) => {
          if (b.status === 'ACCEPTED' && isSessionEnded(b)) return true;
          if ((b.endDate || b.date) < todayYMD) return true;
          return false;
        };

        const todayList = bookings.filter(isTodaySession);
        const upcomingList = bookings.filter(isUpcomingSession);
        const completedList = bookings.filter(isCompletedSession);
        const otherList = bookings.filter(
          (b) => !isTodaySession(b) && !isUpcomingSession(b) && !isCompletedSession(b)
        );

        const sections = [
          { id: 'today', label: "Today's Sessions", items: todayList },
          { id: 'upcoming', label: 'Upcoming Sessions', items: upcomingList },
          { id: 'completed', label: 'Completed Sessions', items: completedList },
          { id: 'other', label: 'Cancelled / Rejected', items: otherList },
        ].filter((sec) => sec.items.length > 0);

        const toggleSection = (id) => {
          setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
        };

        const renderLifecycleTags = (b) => {
          if (b.status !== 'ACCEPTED') return null;
          const endD = b.endDate || b.date;
          const isToday = todayYMD >= b.date && todayYMD <= endD;
          const ended = isSessionEnded(b);

          return (
            <>
              {b.sessionStarted ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold uppercase">
                  <Play className="w-2.5 h-2.5" /> Session Started
                </span>
              ) : b.attendanceMarked ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-extrabold uppercase">
                  <Clock className="w-3 h-3" /> Session Yet to Be Started
                </span>
              ) : isToday && !ended ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-extrabold uppercase">
                  <AlertTriangle className="w-3 h-3" /> Attendance to be Marked
                </span>
              ) : null}

              {ended && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 text-[10px] font-extrabold uppercase">
                  <CheckCircle2 className="w-3 h-3" /> Completed
                </span>
              )}
            </>
          );
        };

        return (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <List className="w-4 h-4 text-tvs-blue" />
                <h2 className="text-sm font-extrabold text-slate-900">Training Sessions</h2>
              </div>
              <button
                onClick={fetchBookings}
                className="text-xs font-bold text-tvs-blue hover:underline flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>

            {sections.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 py-12 text-center text-xs text-slate-400">
                No training sessions allocated yet.
              </div>
            ) : (
              sections.map((sec) => {
                const isOpen = !!openSections[sec.id];
                return (
                  <div key={sec.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleSection(sec.id)}
                      className="w-full px-4 py-3 bg-slate-50/70 hover:bg-slate-100/70 flex items-center justify-between transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        {isOpen ? (
                          <ChevronDown className="w-4 h-4 text-tvs-blue" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-500" />
                        )}
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900">{sec.label}</span>
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-tvs-blue border border-blue-200 text-[10px] font-extrabold">
                          {sec.items.length}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {isOpen ? 'Hide' : 'Show'}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="divide-y divide-slate-100 border-t border-slate-200">
                        {sec.items.map((b) => (
                          <div
                            key={b._id}
                            onClick={() => openBookingModal(b)}
                            className="p-4 hover:bg-slate-50 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-extrabold text-slate-900">{b.title}</span>
                                {getStatusBadge(b.status)}
                                {renderLifecycleTags(b)}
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
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        );
      })()}

      {/* SESSION DETAIL & ACTION MODAL */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden max-h-[94vh] flex flex-col">
            <div className="bg-gradient-to-r from-tvs-blue to-tvs-darkBlue text-white p-3 px-4 flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <h3 className="font-extrabold text-sm truncate">{selectedBooking.title}</h3>
                <p className="text-[10px] text-blue-100">Allocated by {selectedBooking.bookedBy?.name || 'Admin'}</p>
              </div>
              <button onClick={() => setSelectedBooking(null)} className="p-1 text-blue-100 hover:text-white rounded-lg shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 sm:p-4 space-y-2.5 overflow-y-auto">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                {getStatusBadge(selectedBooking.status)}
                {selectedBooking.topic && (
                  <span className="text-[11px] text-slate-500 truncate max-w-[200px] sm:max-w-xs">
                    {selectedBooking.topic}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[9px] font-bold text-slate-400 uppercase">Date &amp; Time</div>
                  <div className="font-extrabold text-slate-900 mt-0.5 text-[11px]">{selectedBooking.date}</div>
                  <div className="font-bold text-tvs-blue text-[11px]">{selectedBooking.startTime} – {selectedBooking.endTime}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 min-w-0">
                  <div className="text-[9px] font-bold text-slate-400 uppercase">Training Centre</div>
                  <div className="font-extrabold text-slate-900 mt-0.5 text-[11px] truncate">{selectedBooking.centre?.name}</div>
                  <div className="text-[10px] text-slate-600 truncate">{selectedBooking.centre?.city}</div>
                </div>
              </div>

              {actionError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-[11px] flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {actionError}
                </div>
              )}

              {/* Actions for PENDING_ACCEPTANCE */}
              {selectedBooking.status === 'PENDING_ACCEPTANCE' && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <input
                    type="text"
                    placeholder="Optional note / reason (if rejecting)..."
                    value={responseNote}
                    onChange={(e) => setResponseNote(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-tvs-blue"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      disabled={actionLoading}
                      onClick={() => handleRespond(selectedBooking._id, 'ACCEPT')}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" /> Accept
                    </button>
                    <button
                      disabled={actionLoading}
                      onClick={() => handleRespond(selectedBooking._id, 'REJECT')}
                      className="flex-1 py-2 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Actions for ACCEPTED (Show Attendance CTA ONLY on the session date + collapsible 2-day cancellation) */}
              {selectedBooking.status === 'ACCEPTED' && (() => {
                const daysLeft = getDaysUntilSession(selectedBooking.date, selectedBooking.startTime);
                const canDirectCancel = daysLeft >= 2;
                const endD = selectedBooking.endDate || selectedBooking.date;
                const isSessionToday = todayYMD >= selectedBooking.date && todayYMD <= endD;

                return (
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    {/* Dedicated Attendance & Start Session Journey CTA — ONLY on session date */}
                    {isSessionToday && (
                      <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[11px] font-extrabold text-tvs-blue flex items-center gap-1.5">
                            <Navigation className="w-3.5 h-3.5" />
                            Session Day Check-In
                          </div>
                          {selectedBooking.sessionStarted ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold uppercase">
                              Session Started
                            </span>
                          ) : selectedBooking.attendanceMarked ? (
                            <span className="px-2 py-0.5 rounded-full bg-tvs-blue text-white text-[9px] font-extrabold uppercase">
                              Attendance Marked
                            </span>
                          ) : null}
                        </div>

                        {onOpenAttendance && (
                          <button
                            type="button"
                            onClick={() => {
                              const id = selectedBooking._id;
                              setSelectedBooking(null);
                              onOpenAttendance(id);
                            }}
                            className="w-full py-2 px-3 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs"
                          >
                            <Play className="w-3.5 h-3.5" />
                            {selectedBooking.sessionStarted
                              ? 'View Attendance & Session Log'
                              : 'Go to Trainer Attendance & Start Session →'}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Collapsible Cancellation Section (only if session has not started) */}
                    {!selectedBooking.sessionStarted && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setShowCancelSection((prev) => !prev)}
                          className="w-full py-2 px-3 rounded-xl border border-red-200 bg-red-50/50 hover:bg-red-50 text-red-700 text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {showCancelSection
                            ? 'Hide Cancellation Options'
                            : (canDirectCancel ? 'Cancel Booking' : 'Request Cancellation (Within 2 Days)')}
                        </button>

                        {showCancelSection && (
                          <div className="mt-2 space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                            <div className={`text-[10px] font-semibold ${canDirectCancel ? 'text-tvs-blue' : 'text-orange-800'}`}>
                              {canDirectCancel
                                ? `Session is ${Math.floor(daysLeft)} day(s) away. You may cancel directly.`
                                : 'Within 2 days: cancellation requires Admin approval.'}
                            </div>

                            <textarea
                              rows={2}
                              placeholder={canDirectCancel ? 'Reason (optional)...' : 'Reason for cancellation (required)...'}
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-tvs-blue bg-white"
                            />

                            <button
                              disabled={actionLoading || (!canDirectCancel && !cancelReason.trim())}
                              onClick={() => handleCancel(selectedBooking._id)}
                              className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                                canDirectCancel
                                  ? 'bg-red-600 hover:bg-red-700 text-white'
                                  : 'bg-orange-600 hover:bg-orange-700 text-white'
                              }`}
                            >
                              <Ban className="w-3.5 h-3.5" />
                              {canDirectCancel ? 'Confirm Cancel' : 'Send Approval Request to Admin'}
                            </button>
                          </div>
                        )}
                      </div>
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
