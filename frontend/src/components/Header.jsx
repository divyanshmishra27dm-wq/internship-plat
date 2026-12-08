import React, { useState, useEffect, useCallback } from 'react';
import { LogOut, Bell, Menu, Check, X, MapPin, Calendar, Clock, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { api } from '../api';
import tvsLogo from '../assets/tvs-logo.png';

export default function Header({ currentUser, onLogout, onToggleMobileNav }) {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const isAdmin = ['ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'].includes(currentUser?.role);
  const isTrainer = ['TRAINER', 'MENTOR'].includes(currentUser?.role);

  const loadNotifications = useCallback(async () => {
    if (!currentUser) return;
    try {
      const res = await api.getNotifications();
      if (res.success) {
        setNotifications(res.notifications || []);
      }
    } catch (err) {
      // silent fail during background poll
    }
  }, [currentUser]);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 10000);
    const handleRefresh = () => loadNotifications();
    window.addEventListener('tvs-bookings-updated', handleRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('tvs-bookings-updated', handleRefresh);
    };
  }, [loadNotifications]);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.error(err);
    }
  };

  const handleTrainerRespond = async (notif, action) => {
    const bookingId = notif.booking?._id || notif.metadata?.bookingId;
    if (!bookingId) return;
    try {
      setActionLoadingId(notif._id);
      await api.respondToBooking(bookingId, { action });
      await api.markNotificationRead(notif._id);
      await loadNotifications();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
    } catch (err) {
      alert(err.message || 'Action failed');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAdminReviewCancel = async (notif, action) => {
    const bookingId = notif.booking?._id || notif.metadata?.bookingId;
    if (!bookingId) return;
    try {
      setActionLoadingId(notif._id);
      await api.reviewCancellation(bookingId, { action });
      await api.markNotificationRead(notif._id);
      await loadNotifications();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
    } catch (err) {
      alert(err.message || 'Action failed');
    } finally {
      setActionLoadingId(null);
    }
  };

  const getRoleBadge = () => {
    if (isAdmin) {
      return <span className="bg-red-50 text-tvs-red border border-red-200 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase whitespace-nowrap">Admin (Placement Head)</span>;
    }
    if (isTrainer) {
      return <span className="bg-blue-50 text-tvs-blue border border-blue-200 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase whitespace-nowrap">Trainer</span>;
    }
    return null;
  };

  const getNotifIcon = (type) => {
    switch (type) {
      case 'BOOKING_ALLOCATED':
        return <Calendar className="w-4 h-4 text-tvs-blue" />;
      case 'BOOKING_ACCEPTED':
      case 'CANCELLATION_APPROVED':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case 'BOOKING_REJECTED':
      case 'BOOKING_CANCELLED':
      case 'CANCELLATION_DECLINED':
        return <XCircle className="w-4 h-4 text-red-600" />;
      case 'CANCELLATION_REQUESTED':
        return <AlertTriangle className="w-4 h-4 text-amber-600" />;
      default:
        return <Bell className="w-4 h-4 text-tvs-blue" />;
    }
  };

  return (
    <header className="shrink-0 z-20 h-14 sm:h-[60px] bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm px-2.5 sm:px-5 flex items-center justify-between select-none relative">
      {/* Left: Mobile Hamburger & Title */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          onClick={onToggleMobileNav}
          className="md:hidden h-9 w-9 shrink-0 flex items-center justify-center text-slate-600 hover:text-tvs-blue hover:bg-slate-100 rounded-xl transition-colors active:scale-95"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="md:hidden flex items-center gap-2 min-w-0">
          <img src={tvsLogo} alt="TVS Motor" className="h-6 w-auto object-contain" />
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
            Training Hub
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700">
            TVS Motor &mdash; Training &amp; Placement Operations
          </span>
        </div>
      </div>

      {/* Right User Bar */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Notifications Bell */}
        <div className="relative">
          <button
            onClick={() => {
              setIsOpen(prev => !prev);
              if (!isOpen) loadNotifications();
            }}
            className="relative h-9 w-9 flex items-center justify-center rounded-xl text-slate-600 hover:text-tvs-blue hover:bg-slate-100 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-tvs-red text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Dropdown Panel */}
          {isOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
              <div className="absolute right-0 mt-2 w-[350px] sm:w-[410px] max-h-[75vh] bg-white rounded-2xl shadow-2xl border border-slate-200 z-40 flex flex-col overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-tvs-blue" />
                    <span className="text-xs font-extrabold text-slate-800">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="bg-tvs-red text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-semibold text-tvs-blue hover:underline flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" /> Mark all read
                      </button>
                    )}
                    <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
                  {notifications.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.map((notif) => {
                      const meta = notif.metadata || {};
                      const liveStatus = notif.booking?.status || meta.status;
                      const isPendingTrainerAction = isTrainer && notif.type === 'BOOKING_ALLOCATED' && liveStatus === 'PENDING_ACCEPTANCE';
                      const isPendingAdminCancelReview = isAdmin && notif.type === 'CANCELLATION_REQUESTED' && liveStatus === 'CANCELLATION_REQUESTED';

                      return (
                        <div
                          key={notif._id}
                          className={`p-3.5 transition-colors ${notif.isRead ? 'bg-white' : 'bg-blue-50/40'}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="mt-0.5 shrink-0 p-1.5 rounded-lg bg-slate-100">
                              {getNotifIcon(notif.type)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 truncate">{notif.title}</span>
                                {!notif.isRead && (
                                  <span className="w-2 h-2 rounded-full bg-tvs-red shrink-0" />
                                )}
                              </div>
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{notif.message}</p>

                              {/* Full session details */}
                              {(meta.date || meta.centreName) && (
                                <div className="mt-2 p-2 rounded-lg bg-slate-50 border border-slate-100 text-[10px] text-slate-600 space-y-1">
                                  {meta.date && (
                                    <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                                      <Clock className="w-3 h-3 text-tvs-blue" />
                                      <span>{meta.date} &bull; {meta.startTime} – {meta.endTime}</span>
                                    </div>
                                  )}
                                  {meta.centreName && (
                                    <div className="flex items-start gap-1.5">
                                      <MapPin className="w-3 h-3 text-tvs-red shrink-0 mt-0.5" />
                                      <span>{meta.centreName}{meta.centreCity ? `, ${meta.centreCity}` : ''}</span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Direct Accept / Reject for Trainer */}
                              {isPendingTrainerAction && (
                                <div className="mt-2.5 flex items-center gap-2">
                                  <button
                                    disabled={actionLoadingId === notif._id}
                                    onClick={() => handleTrainerRespond(notif, 'ACCEPT')}
                                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                                  >
                                    <Check className="w-3 h-3" /> Accept
                                  </button>
                                  <button
                                    disabled={actionLoadingId === notif._id}
                                    onClick={() => handleTrainerRespond(notif, 'REJECT')}
                                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                                  >
                                    <X className="w-3 h-3" /> Reject
                                  </button>
                                </div>
                              )}

                              {/* Direct Approve / Decline Cancellation for Admin */}
                              {isPendingAdminCancelReview && (
                                <div className="mt-2.5 flex items-center gap-2">
                                  <button
                                    disabled={actionLoadingId === notif._id}
                                    onClick={() => handleAdminReviewCancel(notif, 'APPROVE')}
                                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                                  >
                                    <Check className="w-3 h-3" /> Approve Cancel
                                  </button>
                                  <button
                                    disabled={actionLoadingId === notif._id}
                                    onClick={() => handleAdminReviewCancel(notif, 'DECLINE')}
                                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                                  >
                                    <X className="w-3 h-3" /> Decline
                                  </button>
                                </div>
                              )}

                              <div className="text-[10px] text-slate-400 mt-1.5">
                                {new Date(notif.createdAt).toLocaleString()}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Role & User Pill */}
        <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
          {getRoleBadge()}
          <span className="text-xs font-bold text-slate-700 max-w-[140px] truncate">{currentUser?.name}</span>
        </div>

        <button
          onClick={onLogout}
          className="h-9 px-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-tvs-red hover:bg-red-50 flex items-center gap-1.5 transition-colors"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
