import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { MapPin, CheckCircle2, Clock, RefreshCw, Play, Camera } from 'lucide-react';

export default function TrainerAttendanceHistory({ currentUser }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getBookings();
      const marked = (res.bookings || [])
        .filter((b) => b.attendanceMarked)
        .sort((a, b) => new Date(b.attendanceMarkedAt || b.date) - new Date(a.attendanceMarkedAt || a.date));
      setRecords(marked);
    } catch (err) {
      console.error('Failed to load attendance history:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAttendance();
    const handleRefresh = () => fetchAttendance();
    window.addEventListener('tvs-bookings-updated', handleRefresh);
    return () => window.removeEventListener('tvs-bookings-updated', handleRefresh);
  }, [fetchAttendance]);

  if (loading && records.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tvs-blue"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto w-full space-y-4 pb-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-tvs-blue to-tvs-darkBlue text-white rounded-2xl p-4 sm:p-5 shadow-sm border-b-4 border-tvs-red flex items-center justify-between gap-3">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold">My Attendance</h1>
          <p className="text-xs text-blue-100 mt-0.5">
            {currentUser?.name} &bull; {currentUser?.employeeId || currentUser?.email}
          </p>
        </div>
        <button
          type="button"
          onClick={fetchAttendance}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
          title="Refresh"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Attendance Cards */}
      {records.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2 shadow-xs">
          <Camera className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">No Attendance Marked Yet</p>
          <p className="text-xs text-slate-500">
            On the day of an accepted training session, open it from <strong>My Training Calendar</strong> to mark your geotagged attendance.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((rec) => {
            const checkInTime = rec.attendanceMarkedAt
              ? new Date(rec.attendanceMarkedAt).toLocaleString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                })
              : rec.date;

            return (
              <div
                key={rec._id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  {rec.attendanceSelfie ? (
                    <img
                      src={rec.attendanceSelfie}
                      alt={rec.title}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <Camera className="w-6 h-6" />
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">{rec.title}</h3>
                    <div className="text-xs text-slate-600 flex items-center gap-1.5 flex-wrap">
                      <Clock className="w-3.5 h-3.5 text-tvs-blue shrink-0" />
                      <span>{rec.date} &middot; checked in {checkInTime}</span>
                    </div>
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-tvs-red shrink-0" />
                      <span className="truncate">{rec.centre?.name}{rec.centre?.city ? `, ${rec.centre.city}` : ''}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-3 flex-wrap">
                      {typeof rec.attendanceLocation?.distanceMeters === 'number' && (
                        <span>{rec.attendanceLocation.distanceMeters} m from venue</span>
                      )}
                      {rec.sessionStarted && (
                        <span className="inline-flex items-center gap-1 text-tvs-blue font-bold">
                          <Play className="w-3 h-3" /> Session Started
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Present
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
