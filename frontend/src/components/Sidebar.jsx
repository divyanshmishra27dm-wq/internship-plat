import React from 'react';
import {
  Users, Building2, Calendar, LogOut, Shield, ChevronRight, X, ClipboardList, CalendarCheck, CheckCircle2
} from 'lucide-react';
import tvsLogo from '../assets/tvs-logo.png';

export default function Sidebar({
  currentUser,
  currentView,
  onViewChange,
  onLogout,
  isOpenMobile = false,
  onCloseMobile,
}) {
  if (!currentUser) return null;

  const isAdmin = ['ADMIN', 'DELIVERY_HEAD', 'PLACEMENT_TEAM'].includes(currentUser.role);
  const isTrainer = ['TRAINER', 'MENTOR'].includes(currentUser.role);

  let navItems = [];
  if (isAdmin) {
    navItems = [
      { id: 'bookings', label: 'Training Bookings', icon: CalendarCheck },
      { id: 'mentors', label: 'Trainers Master', icon: Users },
      { id: 'centres', label: 'Training Centres & Map', icon: Building2 },
    ];
  } else if (isTrainer) {
    navItems = [
      { id: 'calendar', label: 'My Training Calendar', icon: Calendar },
      { id: 'attendance', label: 'Attendance', icon: CheckCircle2 },
      { id: 'requests', label: 'Session Requests & List', icon: ClipboardList },
    ];
  }

  const getRoleTag = () => {
    if (isAdmin) {
      return <span className="bg-red-50 text-tvs-red border border-red-200 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase">Admin</span>;
    }
    if (isTrainer) {
      return <span className="bg-blue-50 text-tvs-blue border border-blue-200 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase">Trainer</span>;
    }
    return null;
  };

  const handleNavClick = (id) => {
    onViewChange(id);
    if (onCloseMobile) onCloseMobile();
  };

  const sidebarContent = (
    <>
      <div className="flex flex-col min-h-0 flex-1">
        {/* TVS Brand Header */}
        <div className="px-3 py-3 sm:px-5 sm:py-4 border-b border-slate-200 shrink-0 bg-white flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-2">
              <img src={tvsLogo} alt="TVS Motor" className="h-8 sm:h-9 w-auto object-contain shrink-0" />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] sm:text-[11px] text-slate-500 font-semibold whitespace-nowrap">Training Hub</span>
              {getRoleTag()}
            </div>
          </div>

          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="md:hidden h-8 w-8 shrink-0 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Sidebar Nav Items */}
        <div className="p-2.5 sm:p-3 space-y-1 overflow-y-auto flex-1 min-h-0">
          <div className="px-3 py-1.5 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
            Workspace
          </div>
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-tvs-blue text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/80" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Profile & Logout */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/70 shrink-0 space-y-2">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          {currentUser.avatarUrl ? (
            <img src={currentUser.avatarUrl} alt={currentUser.name} className="w-8 h-8 rounded-full border border-slate-200 bg-white shrink-0" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-tvs-blue text-white flex items-center justify-center font-bold text-xs shrink-0">
              {currentUser.name?.charAt(0) || 'T'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-800 truncate">{currentUser.name}</div>
            <div className="text-[10px] text-slate-500 truncate font-mono">{currentUser.employeeId || currentUser.email}</div>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-tvs-red hover:bg-red-50 border border-slate-200 bg-white transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>

        <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400 pt-0.5">
          <Shield className="w-3 h-3" />
          <span>TVS Motor Training Portal</span>
        </div>
      </div>
    </>
  );

  return (
    <>
      <aside className="hidden md:flex md:flex-col w-64 shrink-0 bg-white border-r border-slate-200 h-screen select-none">
        {sidebarContent}
      </aside>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
