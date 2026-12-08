import React, { useState, useEffect } from 'react';
import { X, CalendarCheck, AlertTriangle, Clock, MapPin, UserCheck, Ban, Loader2, Search } from 'lucide-react';
import { api } from '../api';

const getTomorrowDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const TIME_SLOTS_24H = Array.from({ length: 24 * 4 }, (_, idx) => {
  const h = String(Math.floor(idx / 4)).padStart(2, '0');
  const m = String((idx % 4) * 15).padStart(2, '0');
  return `${h}:${m}`;
});

export default function BookTrainingModal({ isOpen, onClose, centres = [], onBooked, editingBooking = null }) {
  const isEditing = Boolean(editingBooking);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [centreId, setCentreId] = useState('');
  const [date, setDate] = useState(getTomorrowDate());
  const [endDate, setEndDate] = useState(getTomorrowDate());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [selectedTrainerId, setSelectedTrainerId] = useState('');

  const [trainers, setTrainers] = useState([]);
  const [trainerSearch, setTrainerSearch] = useState('');
  const [loadingTrainers, setLoadingTrainers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Dedicated Pop-up for Trainer Not Available
  const [conflictPopup, setConflictPopup] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setTrainerSearch('');
    if (editingBooking) {
      setTitle(editingBooking.title || '');
      setTopic(editingBooking.topic || '');
      setCentreId(editingBooking.centre?._id || editingBooking.centre || '');
      setDate(editingBooking.date || getTomorrowDate());
      setEndDate(editingBooking.endDate || editingBooking.date || getTomorrowDate());
      setStartTime(editingBooking.startTime || '10:00');
      setEndTime(editingBooking.endTime || '13:00');
      setSelectedTrainerId(editingBooking.trainer?._id || editingBooking.trainer || '');
    } else {
      setTitle('');
      setTopic('');
      setCentreId(centres[0]?._id || '');
      const tmr = getTomorrowDate();
      setDate(tmr);
      setEndDate(tmr);
      setStartTime('10:00');
      setEndTime('13:00');
      setSelectedTrainerId('');
    }
  }, [isOpen, editingBooking, centres]);

  const isValidDateTimeRange =
    Boolean(date && endDate && startTime && endTime) &&
    (endDate > date || (endDate === date && endTime > startTime));

  const validEndTimeSlots =
    endDate === date ? TIME_SLOTS_24H.filter((slot) => slot > startTime) : TIME_SLOTS_24H;

  const handleStartDateChange = (newDate) => {
    const wasSameDay = endDate === date;
    setDate(newDate);
    if (wasSameDay || endDate < newDate) {
      setEndDate(newDate);
      if (endTime <= startTime) {
        const nextSlot = TIME_SLOTS_24H.find((s) => s > startTime);
        if (nextSlot) setEndTime(nextSlot);
      }
    }
  };

  const handleEndDateChange = (newEndDate) => {
    setEndDate(newEndDate);
    if (newEndDate === date && endTime <= startTime) {
      const nextSlot = TIME_SLOTS_24H.find((s) => s > startTime);
      if (nextSlot) setEndTime(nextSlot);
    }
  };

  const handleStartTimeChange = (newStartTime) => {
    setStartTime(newStartTime);
    if (endDate === date && endTime <= newStartTime) {
      const validSlots = TIME_SLOTS_24H.filter((s) => s > newStartTime);
      if (validSlots.length > 0) {
        // Pick ~1 hour later if available, otherwise the next 15-min slot
        const oneHourLaterIdx = Math.min(3, validSlots.length - 1);
        setEndTime(validSlots[oneHourLaterIdx]);
      }
    }
  };

  useEffect(() => {
    if (!isOpen || !isValidDateTimeRange) return;
    let active = true;

    const checkAvailability = async () => {
      try {
        setLoadingTrainers(true);
        const res = await api.getTrainerAvailability(
          date,
          startTime,
          endTime,
          endDate,
          editingBooking?._id
        );
        if (!active) return;
        const list = res.trainers || [];
        setTrainers(list);

        if (selectedTrainerId) {
          const picked = list.find((t) => t._id === selectedTrainerId);
          if (picked && !picked.isAvailable) {
            setSelectedTrainerId('');
            setConflictPopup({
              trainerName: picked.user?.name || 'Selected Trainer',
              conflict: picked.conflictingBooking,
            });
          }
        }
      } catch (err) {
        console.error('Failed to check trainer availability:', err);
      } finally {
        if (active) setLoadingTrainers(false);
      }
    };

    checkAvailability();
    return () => { active = false; };
  }, [isOpen, date, endDate, startTime, endTime, isValidDateTimeRange, editingBooking?._id]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Please enter a training session title.');
      return;
    }
    if (!centreId) {
      setError('Please select a TVS Training Centre.');
      return;
    }
    if (!isValidDateTimeRange) {
      setError('End date and time must be after start date and time.');
      return;
    }
    if (!selectedTrainerId) {
      setError('Please select an available trainer.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        title: title.trim(),
        topic: topic.trim(),
        trainerId: selectedTrainerId,
        centreId,
        date,
        endDate,
        startTime,
        endTime,
      };

      if (isEditing) {
        await api.updateBooking(editingBooking._id, payload);
      } else {
        await api.createBooking(payload);
      }

      if (onBooked) onBooked();
      onClose();
    } catch (err) {
      if (err.status === 409 || err.code === 'TRAINER_UNAVAILABLE') {
        setConflictPopup({
          trainerName: trainers.find(t => t._id === selectedTrainerId)?.user?.name || 'Trainer',
          conflict: err.data?.conflictingBooking || null,
          message: err.message,
        });
        // Refresh availability
        const res = await api.getTrainerAvailability(date, startTime, endTime, endDate, editingBooking?._id).catch(() => null);
        if (res?.trainers) setTrainers(res.trainers);
        setSelectedTrainerId('');
      } else {
        setError(err.message || 'Failed to create training booking.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="bg-gradient-to-r from-tvs-blue to-tvs-darkBlue text-white p-4 px-5 sm:px-6 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <CalendarCheck className="w-5 h-5 text-white" />
              <div>
                <h3 className="font-bold text-sm">
                  {isEditing ? 'Edit / Reschedule Training Session' : 'Book Training Session'}
                </h3>
                <p className="text-[11px] text-blue-100">
                  {isEditing
                    ? 'Update trainer, training centre, or reschedule date & time'
                    : 'Allocate a TVS Trainer to a Training Centre & Time Slot'}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Training Session Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. TVS iQube EV Powertrain & BMS Diagnostics"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Topic / Agenda (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Hands-on fault diagnosis and certification assessment"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">TVS Training Centre *</label>
                <select
                  required
                  value={centreId}
                  onChange={(e) => setCentreId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none bg-white"
                >
                  <option value="">-- Select Training Centre --</option>
                  {centres.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.city}, {c.state}) [{c.centreCode}]
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Start Date *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Start Time (24h) *</label>
                <select
                  required
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none bg-white"
                >
                  {TIME_SLOTS_24H.map((slot) => (
                    <option key={slot} value={slot}>{slot}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">End Date *</label>
                <input
                  type="date"
                  required
                  min={date}
                  value={endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">End Time (24h) *</label>
                <select
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  disabled={validEndTimeSlots.length === 0}
                  className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none bg-white disabled:bg-slate-100"
                >
                  {validEndTimeSlots.length === 0 ? (
                    <option value="">Select next-day End Date</option>
                  ) : (
                    validEndTimeSlots.map((slot) => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))
                  )}
                </select>
              </div>

              {!isValidDateTimeRange && (
                <div className="sm:col-span-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  End date and time must be after start date and time.
                </div>
              )}
            </div>

            {/* Trainer Availability Selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-tvs-blue" />
                  Select Trainer for {date} {startTime} &ndash; {endDate !== date ? `${endDate} ` : ''}{endTime} *
                </label>
                {loadingTrainers && (
                  <span className="text-[11px] text-tvs-blue flex items-center gap-1 font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" /> Checking calendar...
                  </span>
                )}
              </div>

              {/* Search Trainer */}
              <div className="relative mb-2.5">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search trainer by name, ID, domain, or location..."
                  value={trainerSearch}
                  onChange={(e) => setTrainerSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-tvs-blue"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {(() => {
                  const selectedCentre = centres.find((c) => c._id === centreId);
                  const centreTokens = [
                    selectedCentre?.city,
                    selectedCentre?.state,
                    ...(selectedCentre?.city ? selectedCentre.city.split(/\s+/) : []),
                  ]
                    .map((s) => String(s || '').toLowerCase().trim())
                    .filter((s) => s.length >= 4);

                  const isLocationMatch = (t) => {
                    const loc = String(t.location || '').toLowerCase();
                    if (!loc || centreTokens.length === 0) return false;
                    return centreTokens.some((tok) => loc.includes(tok));
                  };

                  const q = trainerSearch.toLowerCase().trim();
                  const filtered = trainers.filter((t) => {
                    if (!q) return true;
                    return (
                      t.user?.name?.toLowerCase().includes(q) ||
                      t.employeeCode?.toLowerCase().includes(q) ||
                      t.department?.toLowerCase().includes(q) ||
                      t.designation?.toLowerCase().includes(q) ||
                      t.location?.toLowerCase().includes(q)
                    );
                  });

                  const sorted = [...filtered].sort((a, b) => {
                    if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
                    const aLocal = isLocationMatch(a);
                    const bLocal = isLocationMatch(b);
                    if (aLocal !== bLocal) return aLocal ? -1 : 1;
                    return String(a.user?.name || '').localeCompare(String(b.user?.name || ''));
                  });

                  if (sorted.length === 0) {
                    return (
                      <div className="sm:col-span-2 py-6 text-center text-xs text-slate-400">
                        No trainers match &ldquo;{trainerSearch}&rdquo;.
                      </div>
                    );
                  }

                  return sorted.map((t) => {
                    const isAvailable = t.isAvailable;
                    const isSelected = selectedTrainerId === t._id;
                    const localMatch = isLocationMatch(t);

                    if (!isAvailable) {
                      return (
                        <button
                          key={t._id}
                          type="button"
                          disabled
                          aria-disabled="true"
                          className="p-3 rounded-xl border-2 border-red-400 bg-red-50 text-left cursor-not-allowed opacity-90 select-none transition-none"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-red-900 truncate">{t.user?.name}</div>
                              <div className="text-[10px] text-red-700 truncate">{t.department}</div>
                            </div>
                            <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-extrabold uppercase">
                              <Ban className="w-2.5 h-2.5" /> Unavailable
                            </span>
                          </div>
                          {t.location && (
                            <div className="mt-1 text-[10px] text-red-800 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0" /> {t.location}
                            </div>
                          )}
                          {t.conflictingBooking && (
                            <div className="mt-1.5 pt-1.5 border-t border-red-200 text-[10px] text-red-800 space-y-0.5">
                              <div className="font-bold flex items-center gap-1">
                                <Clock className="w-3 h-3 shrink-0" />
                                Booked: {t.conflictingBooking.startTime} – {t.conflictingBooking.endTime}
                              </div>
                              <div className="truncate flex items-center gap-1 text-red-700">
                                <MapPin className="w-3 h-3 shrink-0" />
                                {t.conflictingBooking.centreName}
                              </div>
                            </div>
                          )}
                        </button>
                      );
                    }

                    return (
                      <button
                        key={t._id}
                        type="button"
                        onClick={() => setSelectedTrainerId(t._id)}
                        className={`p-3 rounded-xl border-2 text-left transition-all ${
                          isSelected
                            ? 'border-tvs-blue bg-blue-50/70 ring-2 ring-tvs-blue/20'
                            : 'border-slate-200 bg-white hover:border-tvs-blue/50 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 truncate">{t.user?.name}</div>
                            <div className="text-[10px] text-slate-500 truncate">{t.department}</div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {localMatch && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-tvs-blue border border-blue-200 text-[9px] font-extrabold uppercase">
                                Local
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-extrabold uppercase">
                              Available
                            </span>
                          </div>
                        </div>
                        <div className="mt-1.5 text-[10px] text-slate-500 truncate">
                          {t.location ? `${t.location} • ` : ''}{t.employeeCode}
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedTrainerId || !isValidDateTimeRange}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-tvs-blue hover:bg-tvs-darkBlue text-white shadow-sm disabled:opacity-50 flex items-center gap-1.5"
              >
                {submitting
                  ? (isEditing ? 'Saving...' : 'Allocating...')
                  : (isEditing ? 'Save Changes & Notify Trainer' : 'Book & Notify Trainer')}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Pop-up Modal: Trainer Not Available at That Time */}
      {conflictPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border-2 border-red-300 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-red-600 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                <h4 className="font-extrabold text-sm">Trainer Not Available</h4>
              </div>
              <button onClick={() => setConflictPopup(null)} className="text-red-100 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-sm font-bold text-slate-900">
                Trainer is not available at that time.
              </p>
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">{conflictPopup.trainerName}</span> already has a confirmed training session blocking this time slot.
              </p>
              {conflictPopup.conflict && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                  <div className="font-bold">{conflictPopup.conflict.title}</div>
                  <div>Date: {conflictPopup.conflict.date} &bull; {conflictPopup.conflict.startTime} – {conflictPopup.conflict.endTime}</div>
                  {conflictPopup.conflict.centreName && (
                    <div>Location: {conflictPopup.conflict.centreName}</div>
                  )}
                </div>
              )}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setConflictPopup(null)}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  Choose Another Trainer / Slot
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
