import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import CentresMap from '../components/CentresMap';
import AddCentreModal from '../components/AddCentreModal';
import AddMentorModal from '../components/AddMentorModal';
import BookTrainingModal from '../components/BookTrainingModal';
import {
  Users, Building2, CalendarCheck, CheckCircle2, Clock, AlertTriangle,
  Plus, RefreshCw, MapPin, Search, Check, X, Ban, Pencil, Trash2
} from 'lucide-react';

export default function DeliveryHeadView({ currentView = 'bookings' }) {
  const [activeTab, setActiveTab] = useState(currentView);
  const [bookings, setBookings] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [centres, setCentres] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState(null);
  const [deletingBooking, setDeletingBooking] = useState(null);
  const [isAddCentreOpen, setIsAddCentreOpen] = useState(false);
  const [isAddMentorOpen, setIsAddMentorOpen] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  useEffect(() => {
    if (currentView) setActiveTab(currentView);
  }, [currentView]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [bookingsRes, mentorsRes, centresRes] = await Promise.all([
        api.getBookings(),
        api.getMentors(),
        api.getCentres(),
      ]);
      setBookings(bookingsRes.bookings || []);
      setMentors(mentorsRes.mentors || []);
      setCentres(centresRes.centres || []);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const handleRefresh = () => fetchData();
    window.addEventListener('tvs-bookings-updated', handleRefresh);
    return () => window.removeEventListener('tvs-bookings-updated', handleRefresh);
  }, [fetchData]);

  const handleReviewCancellation = async (bookingId, action) => {
    try {
      setActionLoadingId(bookingId);
      await api.reviewCancellation(bookingId, { action });
      await fetchData();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
    } catch (err) {
      alert(err.message || 'Failed to review cancellation');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteBooking = async () => {
    if (!deletingBooking) return;
    try {
      setActionLoadingId(deletingBooking._id);
      await api.deleteBooking(deletingBooking._id);
      setDeletingBooking(null);
      await fetchData();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
    } catch (err) {
      alert(err.message || 'Failed to delete training session');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCreateCentre = async (centreData) => {
    await api.createCentre(centreData);
    await fetchData();
  };

  const handleCreateMentor = async (mentorData) => {
    await api.createMentor(mentorData);
    await fetchData();
  };

  const handleUpdateMentorCentres = async (mentorId, newCentres) => {
    await api.updateMentor(mentorId, { centres: newCentres });
    await fetchData();
  };

  const filteredBookings = bookings.filter((b) => {
    const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      b.title?.toLowerCase().includes(q) ||
      b.trainerUser?.name?.toLowerCase().includes(q) ||
      b.centre?.name?.toLowerCase().includes(q) ||
      b.centre?.city?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const stats = {
    total: bookings.length,
    accepted: bookings.filter((b) => b.status === 'ACCEPTED').length,
    pending: bookings.filter((b) => b.status === 'PENDING_ACCEPTANCE').length,
    cancelReq: bookings.filter((b) => b.status === 'CANCELLATION_REQUESTED').length,
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACCEPTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold uppercase">
            <CheckCircle2 className="w-3 h-3" /> Accepted (Blocked)
          </span>
        );
      case 'PENDING_ACCEPTANCE':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-extrabold uppercase">
            <Clock className="w-3 h-3" /> Pending Trainer
          </span>
        );
      case 'CANCELLATION_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-300 text-[10px] font-extrabold uppercase">
            <AlertTriangle className="w-3 h-3" /> Cancel Approval Needed
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-extrabold uppercase">
            <X className="w-3 h-3" /> Rejected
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

  if (loading && bookings.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tvs-blue"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
            {activeTab === 'bookings' && 'Training Bookings & Trainer Allocation'}
            {activeTab === 'mentors' && 'TVS Trainers Master'}
            {activeTab === 'centres' && 'TVS Training Centres & Map Master'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeTab === 'bookings' && 'Allocate training sessions at TVS Training Centres and track trainer confirmations.'}
            {activeTab === 'mentors' && 'Manage TVS trainers and their base locations.'}
            {activeTab === 'centres' && 'Create and geo-locate TVS Training Centres across India.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={fetchData}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>

          {activeTab === 'bookings' && (
            <button
              onClick={() => setIsBookModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Book Training Session
            </button>
          )}

          {activeTab === 'mentors' && (
            <button
              onClick={() => setIsAddMentorOpen(true)}
              className="px-4 py-2 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Trainer
            </button>
          )}

          {activeTab === 'centres' && (
            <button
              onClick={() => setIsAddCentreOpen(true)}
              className="px-4 py-2 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Training Centre
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: TRAINING BOOKINGS */}
      {activeTab === 'bookings' && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Bookings</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-700 uppercase">Confirmed &amp; Blocked</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">{stats.accepted}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
              <div className="text-[11px] font-bold text-amber-700 uppercase">Pending Trainer</div>
              <div className="text-2xl font-extrabold text-amber-700 mt-1">{stats.pending}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-orange-200 shadow-xs">
              <div className="text-[11px] font-bold text-orange-700 uppercase">Cancel Approvals</div>
              <div className="text-2xl font-extrabold text-orange-700 mt-1">{stats.cancelReq}</div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by training title, trainer, or centre..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-tvs-blue"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {['ALL', 'PENDING_ACCEPTANCE', 'ACCEPTED', 'CANCELLATION_REQUESTED', 'CANCELLED', 'REJECTED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    statusFilter === st
                      ? 'bg-tvs-blue text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Bookings Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase">
                    <th className="py-3 px-4">Training Session</th>
                    <th className="py-3 px-4">Trainer</th>
                    <th className="py-3 px-4">Training Centre</th>
                    <th className="py-3 px-4">Date &amp; Time</th>
                    <th className="py-3 px-4">Booked By</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredBookings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No training bookings found. Click "Book Training Session" to allocate one.
                      </td>
                    </tr>
                  ) : (
                    filteredBookings.map((b) => (
                      <tr key={b._id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{b.title}</div>
                          {b.topic && <div className="text-[11px] text-slate-500 truncate max-w-xs">{b.topic}</div>}
                          {b.cancellationReason && (
                            <div className="mt-1 text-[10px] text-orange-700 bg-orange-50 px-2 py-0.5 rounded inline-block">
                              Reason: {b.cancellationReason}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800">{b.trainerUser?.name}</div>
                          <div className="text-[10px] text-slate-500">{b.trainer?.department}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-tvs-red shrink-0" />
                            <span>{b.centre?.name}</span>
                          </div>
                          <div className="text-[10px] text-slate-500">{b.centre?.city}, {b.centre?.state}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold text-slate-800">
                            {b.date}{b.endDate && b.endDate !== b.date ? ` → ${b.endDate}` : ''}
                          </div>
                          <div className="text-[11px] text-tvs-blue font-semibold">{b.startTime} – {b.endTime}</div>
                        </td>
                        <td className="py-3 px-4 text-[11px] text-slate-600">
                          {b.bookedBy?.name || 'Admin'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="space-y-1">
                            <div>{getStatusBadge(b.status)}</div>
                            {b.attendanceMarked && (
                              <div className="text-[10px] font-bold text-tvs-blue">
                                Geotagged &amp; Checked In
                              </div>
                            )}
                            {b.sessionStarted && (
                              <div className="text-[10px] font-extrabold text-emerald-700">
                                Session Started
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            {b.status === 'CANCELLATION_REQUESTED' && (
                              <>
                                <button
                                  disabled={actionLoadingId === b._id}
                                  onClick={() => handleReviewCancellation(b._id, 'APPROVE')}
                                  className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" /> Approve
                                </button>
                                <button
                                  disabled={actionLoadingId === b._id}
                                  onClick={() => handleReviewCancellation(b._id, 'DECLINE')}
                                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <X className="w-3 h-3" /> Decline
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              title="Edit Trainer / Reschedule"
                              onClick={() => {
                                setEditingBooking(b);
                                setIsBookModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-tvs-blue border border-blue-200 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete Training Session"
                              onClick={() => setDeletingBooking(b)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: TRAINERS MASTER */}
      {activeTab === 'mentors' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mentors.map((m) => (
            <div key={m._id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <img
                      src={m.user?.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${m.user?.name}`}
                      alt={m.user?.name}
                      className="w-11 h-11 rounded-full border border-slate-200 bg-slate-50"
                    />
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{m.user?.name}</h3>
                      <p className="text-[11px] font-semibold text-tvs-blue">{m.designation}</p>
                      <p className="text-[10px] text-slate-500 font-mono">{m.employeeCode} &bull; {m.user?.email}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                  <div className="text-[11px] text-slate-600">
                    <span className="font-bold text-slate-700">Domain:</span> {m.department}
                  </div>
                  <div className="text-[11px] text-slate-700 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-tvs-red shrink-0" />
                    <span className="font-semibold">{m.location || 'Location not specified'}</span>
                  </div>
                  {m.bio && <p className="text-[11px] text-slate-500 line-clamp-2">{m.bio}</p>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: TRAINING CENTRES & MAP MASTER */}
      {activeTab === 'centres' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs h-[calc(100vh-195px)] min-h-[460px]">
          <CentresMap centres={centres} />
        </div>
      )}

      {/* Modals */}
      <BookTrainingModal
        isOpen={isBookModalOpen}
        onClose={() => {
          setIsBookModalOpen(false);
          setEditingBooking(null);
        }}
        centres={centres}
        editingBooking={editingBooking}
        onBooked={fetchData}
      />

      {deletingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="bg-red-600 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                <h4 className="font-extrabold text-sm">Delete Training Session</h4>
              </div>
              <button onClick={() => setDeletingBooking(null)} className="text-red-100 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-700">
                Are you sure you want to delete <span className="font-extrabold text-slate-900">&ldquo;{deletingBooking.title}&rdquo;</span>?
              </p>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                <div><span className="font-bold">Trainer:</span> {deletingBooking.trainerUser?.name}</div>
                <div><span className="font-bold">Schedule:</span> {deletingBooking.date} ({deletingBooking.startTime} – {deletingBooking.endTime})</div>
                <div><span className="font-bold">Centre:</span> {deletingBooking.centre?.name}</div>
              </div>
              <p className="text-[11px] text-slate-500">
                This will remove the session from the trainer&apos;s calendar and notify them.
              </p>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingBooking(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionLoadingId === deletingBooking._id}
                  onClick={handleDeleteBooking}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {actionLoadingId === deletingBooking._id ? 'Deleting...' : 'Delete Session'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AddCentreModal
        isOpen={isAddCentreOpen}
        onClose={() => setIsAddCentreOpen(false)}
        onCreated={handleCreateCentre}
      />

      <AddMentorModal
        isOpen={isAddMentorOpen}
        onClose={() => setIsAddMentorOpen(false)}
        onCreated={handleCreateMentor}
      />
    </div>
  );
}
