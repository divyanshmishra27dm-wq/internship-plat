import React, { useState } from 'react';
import {
  ChevronLeft, ChevronRight, CheckCircle2, Clock, MapPin,
  Calendar as CalendarIcon, ShieldCheck, X, Check, AlertCircle, Sparkles
} from 'lucide-react';

export default function AttendanceCalendar({
  attendanceHistory = [],
  branchName = 'HDFC Bank Branch',
  attendancePercentage = 86,
  onMarkAttendance,
}) {
  // Real-time current date
  const now = new Date();
  const [currentDate, setCurrentDate] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [modalDate, setModalDate] = useState(null); // Selected date object for marking
  const [submitting, setSubmitting] = useState(false);
  const [futureNotice, setFutureNotice] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Days in month
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Day of week for 1st of month: Mon=0, Sun=6
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const startOffset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;

  // Real today string (YYYY-MM-DD)
  const realTodayStr = now.toISOString().split('T')[0];

  // Map attendance records
  const attendanceMap = {};
  attendanceHistory.forEach(item => {
    attendanceMap[item.date] = item;
  });

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setFutureNotice(false);
  };
  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setFutureNotice(false);
  };

  // Generate calendar grid
  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push({ type: 'empty', key: `empty-${i}` });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayOfWeek = (startOffset + day - 1) % 7; // 0=Mon, 5=Sat, 6=Sun
    const isSaturday = dayOfWeek === 5;
    const isSunday = dayOfWeek === 6;
    const isWeekend = isSaturday || isSunday;
    const isToday = dayStr === realTodayStr;
    const isFuture = dayStr > realTodayStr;
    const isPast = dayStr < realTodayStr;

    const record = attendanceMap[dayStr];
    let status = record ? record.status : 'UNMARKED';

    cells.push({
      type: 'day',
      key: `day-${day}`,
      day,
      dayStr,
      isSaturday,
      isSunday,
      isWeekend,
      isToday,
      isFuture,
      isPast,
      status,
      record
    });
  }

  // Handle click on cell
  const handleCellClick = (cell) => {
    if (cell.type === 'empty') return;
    setFutureNotice(false);

    if (cell.isFuture) {
      setFutureNotice(true);
      setTimeout(() => setFutureNotice(false), 3000);
      return;
    }

    if (cell.isWeekend) {
      return; // Saturday & Sunday are non-working days
    }

    // Open modal to mark/edit attendance
    setModalDate(cell);
  };

  // Submit attendance choice
  const handleSelectStatus = async (chosenStatus) => {
    if (!modalDate || submitting) return;
    try {
      setSubmitting(true);
      if (onMarkAttendance) {
        await onMarkAttendance({
          date: modalDate.dayStr,
          status: chosenStatus
        });
      }
      setModalDate(null);
    } catch (err) {
      alert(err.message || 'Failed to update attendance');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Real-time Month Header & Navigation */}
      <div className="flex items-center justify-between bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-blue-50 text-hdfc-blue rounded-lg">
            <CalendarIcon className="w-4 h-4 text-hdfc-blue" />
          </div>
          <div>
            <h4 className="font-bold text-xs sm:text-sm text-slate-800">
              Live Attendance Register &bull; {monthNames[month]} {year}
            </h4>
            <p className="text-[11px] text-slate-400">
              Click today or any past working day to mark Present or Partial attendance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 rounded-lg p-1">
          <button
            onClick={handlePrevMonth}
            className="p-1 hover:bg-white rounded text-slate-600 transition-colors"
            title="Previous Month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold px-2 text-slate-700 min-w-[110px] text-center">
            {monthNames[month]} {year}
          </span>
          <button
            onClick={handleNextMonth}
            className="p-1 hover:bg-white rounded text-slate-600 transition-colors"
            title="Next Month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {futureNotice && (
        <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Attendance cannot be marked in advance for future dates.</span>
          </div>
          <button onClick={() => setFutureNotice(false)} className="text-amber-500 hover:text-amber-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* COMPACT DARK NAVY CALENDAR */}
      <div className="bg-[#0b1222] rounded-xl shadow-lg overflow-hidden border border-slate-800 text-slate-100">
        
        {/* Title Bar */}
        <div className="bg-[#111a2f] px-5 py-3 flex items-center justify-between border-b border-slate-800/80">
          <div className="text-amber-400 font-bold text-xs sm:text-sm tracking-wide flex items-center gap-2">
            <span>{monthNames[month]} {year} &bull; {branchName}</span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {attendancePercentage}%
          </div>
        </div>

        <div className="p-3 sm:p-4">
          {/* Weekday Row: M T W T F S S */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2 text-center text-[11px] font-bold text-slate-400">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((dayChar, idx) => (
              <div key={idx} className="py-0.5">
                {dayChar}
              </div>
            ))}
          </div>

          {/* Days Grid - Sleeker, smaller, compact boxes */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {cells.map(cell => {
              if (cell.type === 'empty') {
                return <div key={cell.key} className="h-10 sm:h-12 w-full" />;
              }

              // Styling rules:
              // 1. Current Day (Today): gold/amber border
              // 2. Future days: disabled, opacity 35%, no clicks
              // 3. Weekends (Saturday & Sunday): muted dark background, non-working day
              // 4. Past Working Days:
              //    - Marked PRESENT: emerald border
              //    - PENDING_APPROVAL: cyan border
              //    - Marked PARTIAL: amber border
              //    - UNMARKED: RED border & red background!
              let containerClass = 'h-10 sm:h-12 rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer relative ';

              if (cell.isToday) {
                // Today
                if (cell.status === 'PRESENT') {
                  containerClass += 'border-2 border-emerald-400 bg-emerald-950/50 text-emerald-200 font-extrabold shadow-lg shadow-emerald-500/20 hover:border-emerald-300 hover:bg-emerald-950/60 ring-1 ring-emerald-400/40';
                } else if (cell.status === 'PENDING_APPROVAL') {
                  containerClass += 'border-2 border-cyan-400 bg-cyan-950/40 text-cyan-200 font-bold shadow-md shadow-cyan-500/20 hover:border-cyan-300';
                } else if (cell.status === 'PARTIAL') {
                  containerClass += 'border-2 border-amber-400 bg-amber-950/40 text-amber-200 font-bold shadow-md shadow-amber-500/15 hover:border-amber-300';
                } else if (cell.isWeekend) {
                  containerClass += 'border border-slate-800/40 bg-[#0c1322]/50 text-slate-500 cursor-default';
                } else {
                  containerClass += 'border-2 border-amber-400 bg-[#16213b] text-white font-extrabold shadow-md shadow-amber-500/15 hover:bg-[#1c2a4b]';
                }
              } else if (cell.isFuture) {
                // Future days: Disabled
                containerClass += 'border border-slate-800/40 bg-[#0d1424]/40 text-slate-600 cursor-not-allowed opacity-40';
              } else if (cell.isWeekend) {
                // Saturdays & Sundays: Muted non-working days
                containerClass += 'border border-slate-800/40 bg-[#0c1322]/50 text-slate-600 cursor-default';
              } else if (cell.status === 'PRESENT') {
                // Marked Present: Crisp Green (Emerald)
                containerClass += 'border-2 border-emerald-500/90 bg-emerald-950/35 text-emerald-300 font-bold hover:border-emerald-400 hover:bg-emerald-950/50';
              } else if (cell.status === 'PENDING_APPROVAL') {
                // Pending Supervisor Approval: Cyan
                containerClass += 'border-2 border-cyan-400/90 bg-cyan-950/40 text-cyan-200 font-bold hover:border-cyan-300';
              } else if (cell.status === 'PARTIAL') {
                // Marked Partial: Amber outline
                containerClass += 'border-2 border-amber-500/80 bg-amber-950/30 text-amber-200 font-bold hover:border-amber-400';
              } else if (cell.status === 'LEAVE') {
                // Leave: Purple outline
                containerClass += 'border-2 border-purple-500/70 bg-purple-950/30 text-purple-200 font-bold hover:border-purple-400';
              } else if (cell.isPast && cell.status === 'UNMARKED') {
                // Past Unmarked Day: RED BORDER & RED HIGHLIGHT (only for weekdays!)
                containerClass += 'border-2 border-red-500/80 bg-red-950/25 text-red-400 font-bold hover:border-red-400 hover:bg-red-950/40';
              } else {
                containerClass += 'border border-slate-800/50 bg-[#131d35]/60 text-slate-400 hover:bg-[#182544]';
              }

              return (
                <div
                  key={cell.key}
                  onClick={() => handleCellClick(cell)}
                  className={containerClass}
                  title={
                    cell.isFuture
                      ? 'Future Date'
                      : cell.isWeekend
                      ? 'Weekend (Non-Working Day - Saturday & Sunday are off)'
                      : cell.isToday
                      ? "Today - Click to mark Present or Partial"
                      : cell.status === 'PENDING_APPROVAL'
                      ? 'Pending Approval from Supervisor/Mentor'
                      : cell.status === 'UNMARKED'
                      ? 'Unmarked Past Working Day (Red) - Click to mark'
                      : `Status: ${cell.status}`
                  }
                >
                  <span className="text-xs sm:text-sm">
                    {cell.day}
                  </span>
                  {cell.status === 'PARTIAL' && (
                    <span className="text-[9px] font-mono text-amber-400 leading-none">½</span>
                  )}
                  {cell.status === 'PENDING_APPROVAL' && (
                    <span className="text-[8px] font-bold text-cyan-400 leading-none tracking-tighter">REQ</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Compact Legend */}
          <div className="mt-3.5 pt-3 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2.5 text-[11px] text-slate-400">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border-2 border-emerald-500 bg-emerald-950/50 inline-block"></span>
                <span className="text-emerald-400 font-semibold">Present</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border-2 border-cyan-400 bg-cyan-950/40 text-[8px] text-cyan-300 font-bold text-center inline-block">REQ</span>
                <span className="text-cyan-300 font-semibold">Pending Approval</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border-2 border-amber-500 bg-amber-950/30 text-[9px] text-center inline-block leading-2.5 font-bold text-amber-400">½</span>
                <span>Partial (Half Day)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border-2 border-red-500 bg-red-950/30 inline-block"></span>
                <span className="text-red-400 font-semibold">Unmarked (Past)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border border-slate-700 bg-[#0c1322] inline-block"></span>
                <span>Weekend (Off)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border-2 border-amber-400 bg-[#16213b] inline-block"></span>
                <span>Today</span>
              </span>
            </div>

            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span>Real-Time Live Calendar</span>
            </div>
          </div>
        </div>
      </div>

      {/* INTERACTIVE MARK ATTENDANCE MODAL */}
      {modalDate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-4 px-5 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">Record Attendance</h4>
                <p className="text-[11px] text-blue-100">
                  {modalDate.dayStr} {modalDate.isToday ? '(Today)' : ''}
                </p>
              </div>
              <button
                onClick={() => setModalDate(null)}
                className="p-1 text-blue-100 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-600">
                Choose attendance status for <strong>{modalDate.dayStr}</strong> at <strong>{branchName}</strong>:
              </p>

              {/* Option 1: Full Day Present (Green) */}
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSelectStatus('PRESENT')}
                className="w-full p-3 rounded-xl border border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-left transition-all flex items-center justify-between group shadow-2xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-xs text-emerald-950 group-hover:text-emerald-800">
                      Mark as Full Day Present
                    </div>
                    <div className="text-[10px] text-emerald-700">
                      Standard 8 Hours &bull; 100% Attendance Credit (Green)
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded shadow-2xs border border-emerald-200">
                  Select
                </span>
              </button>

              {/* Option 2: Partial Attendance */}
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSelectStatus('PARTIAL')}
                className="w-full p-3 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100 text-left transition-all flex items-center justify-between group shadow-2xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold text-xs font-mono">
                    ½
                  </div>
                  <div>
                    <div className="font-bold text-xs text-slate-900 group-hover:text-amber-800">
                      Mark as Partial Attendance
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Half Day / 4 Hours &bull; 50% Credit
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-amber-800 bg-white px-2 py-0.5 rounded shadow-2xs">
                  Select
                </span>
              </button>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setModalDate(null)}
                  className="px-4 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
