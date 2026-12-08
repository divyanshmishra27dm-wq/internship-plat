import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import LoginPage from './views/LoginPage';
import DeliveryHeadView from './views/DeliveryHeadView';
import MentorView from './views/MentorView';
import TrainerAttendancePage from './views/TrainerAttendancePage';
import TrainerAttendanceHistory from './views/TrainerAttendanceHistory';
import SuperAdminView from './views/SuperAdminView';
import tvsLogo from './assets/tvs-logo.png';
import { api, getStoredUser, clearAuth, setStoredUser } from './api';

export default function App() {
  const isSuperAdminRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/'));

  if (isSuperAdminRoute) {
    return <SuperAdminView />;
  }

  const [currentUser, setCurrentUser] = useState(null);
  const [currentView, setCurrentView] = useState(() => localStorage.getItem('tvs_active_view') || 'bookings');
  const [loading, setLoading] = useState(true);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [attendanceBookingId, setAttendanceBookingId] = useState(null);

  const isAdminRole = (role) => ['ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'].includes(role);
  const isTrainerRole = (role) => ['TRAINER', 'MENTOR'].includes(role);

  useEffect(() => {
    if (!currentUser) return;

    const savedView = localStorage.getItem('tvs_active_view');
    const adminViews = ['bookings', 'mentors', 'centres'];
    const trainerViews = ['calendar', 'attendance', 'checkin', 'requests'];

    let allowedViews = [];
    let defaultView = 'bookings';
    if (isAdminRole(currentUser.role)) {
      allowedViews = adminViews;
      defaultView = 'bookings';
    } else if (isTrainerRole(currentUser.role)) {
      allowedViews = trainerViews;
      defaultView = 'calendar';
    }

    const restoredView = savedView && allowedViews.includes(savedView) ? savedView : defaultView;
    setCurrentView(restoredView);
  }, [currentUser?.role]);

  useEffect(() => {
    const stored = getStoredUser();
    if (stored) {
      setCurrentUser(stored);
      api.getProfile()
        .then(res => {
          if (res.success) {
            setCurrentUser(res.user);
            setStoredUser(res.user);
          }
        })
        .catch(() => {
          clearAuth();
          setCurrentUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogout = () => {
    clearAuth();
    setCurrentUser(null);
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <div className="flex items-center justify-center gap-3 bg-white px-6 py-3.5 rounded-2xl shadow-sm mb-4 border border-slate-100">
          <img src={tvsLogo} alt="TVS Motor" className="h-12 w-auto object-contain" />
          <span className="h-7 w-px bg-slate-200" />
          <span className="text-sm font-extrabold text-slate-800 whitespace-nowrap">Training Hub</span>
        </div>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tvs-blue"></div>
        <p className="text-xs text-slate-500 mt-3 font-medium">Loading TVS Training & Placement Hub...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#f8fafc] flex text-slate-800">
      <Sidebar
        currentUser={currentUser}
        currentView={currentView}
        onViewChange={(viewId) => {
          setCurrentView(viewId);
          localStorage.setItem('tvs_active_view', viewId);
          setIsMobileNavOpen(false);
        }}
        onLogout={handleLogout}
        isOpenMobile={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <Header
          currentUser={currentUser}
          onLogout={handleLogout}
          onToggleMobileNav={() => setIsMobileNavOpen(prev => !prev)}
        />

        <main className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 px-3 py-3 sm:px-6 sm:py-4 max-w-7xl w-full mx-auto flex flex-col overscroll-contain">
          {isAdminRole(currentUser.role) && (
            <DeliveryHeadView currentView={currentView} currentUser={currentUser} />
          )}
          {isTrainerRole(currentUser.role) && currentView === 'attendance' && (
            <TrainerAttendanceHistory currentUser={currentUser} />
          )}
          {isTrainerRole(currentUser.role) && currentView === 'checkin' && (
            <TrainerAttendancePage
              currentUser={currentUser}
              initialBookingId={attendanceBookingId}
              onBackToCalendar={() => {
                setCurrentView('calendar');
                localStorage.setItem('tvs_active_view', 'calendar');
              }}
            />
          )}
          {isTrainerRole(currentUser.role) && currentView !== 'attendance' && currentView !== 'checkin' && (
            <MentorView
              currentView={currentView}
              onOpenAttendance={(bookingId) => {
                setAttendanceBookingId(bookingId);
                setCurrentView('checkin');
                localStorage.setItem('tvs_active_view', 'checkin');
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
