import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import IndiaDistributionMap from '../components/IndiaDistributionMap';
import { PieChartCard, StackedBarChartCard, BarChartCard } from '../components/AnalyticsCharts';
import tvsLogo from '../assets/tvs-logo.png';
import {
  Lock, User, ArrowRight, AlertCircle, Download, RefreshCw, LogOut,
  Users, Building2, CalendarCheck, AlertTriangle, Search, MapPin, ShieldCheck
} from 'lucide-react';

const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const escapeCSV = (val) => {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const downloadCSV = (filename, headers, rows) => {
  const lines = [
    headers.map(escapeCSV).join(','),
    ...rows.map((r) => r.map(escapeCSV).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export default function SuperAdminView() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(localStorage.getItem('tvs_superadmin_token')));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);

  // Table filters
  const [searchQuery, setSearchQuery] = useState('');
  const [utilizationFilter, setUtilizationFilter] = useState('ALL'); // 'ALL' | 'UNUTILIZED' | 'ACTIVE'

  const fetchAnalytics = useCallback(async () => {
    if (!localStorage.getItem('tvs_superadmin_token')) return;
    try {
      setLoading(true);
      const res = await api.getSuperAdminAnalytics(selectedMonth);
      setAnalytics(res);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        localStorage.removeItem('tvs_superadmin_token');
        setIsAuthenticated(false);
      }
      console.error('Failed to load superadmin analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchAnalytics();
    }
  }, [isAuthenticated, fetchAnalytics]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      setLoggingIn(true);
      const res = await api.superAdminLogin(username.trim(), password);
      if (res.success && res.token) {
        localStorage.setItem('tvs_superadmin_token', res.token);
        setIsAuthenticated(true);
      }
    } catch (err) {
      setLoginError(err.message || 'Invalid credentials');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('tvs_superadmin_token');
    setIsAuthenticated(false);
    setAnalytics(null);
  };

  // CSV Export 1: Full Trainer Utilization & Monthly Report
  const handleDownloadTrainerReport = (onlyUnutilized = false) => {
    if (!analytics?.trainerReports) return;
    const list = onlyUnutilized
      ? analytics.trainerReports.filter((r) => r.isUnutilized30Days)
      : analytics.trainerReports;

    const headers = [
      'Employee ID',
      'Trainer Name',
      'Email',
      'Department',
      'Designation',
      'Base Location',
      'State',
      'Report Month',
      'Sessions Taken (Month)',
      'Sessions Taken Venues & Dates',
      'Sessions To Take (Month)',
      'Upcoming Venues & Dates',
      'Pending Acceptance',
      'Cancelled / Rejected',
      'Sessions in Past 30 Days',
      'Unutilized Past 30 Days',
      'Last Active Session Date',
    ];

    const rows = list.map((r) => [
      r.employeeCode,
      r.name,
      r.email,
      r.department,
      r.designation,
      r.location,
      r.state,
      r.month,
      r.sessionsTakenCount,
      r.sessionsTaken.map((s) => `${s.date} (${s.startTime}-${s.endTime}) @ ${s.centreName}, ${s.city}`).join(' | ') || 'None',
      r.sessionsToTakeCount,
      r.sessionsToTake.map((s) => `${s.date} (${s.startTime}-${s.endTime}) @ ${s.centreName}, ${s.city}`).join(' | ') || 'None',
      r.pendingCount,
      r.cancelledRejectedCount,
      r.past30DaysCount,
      r.isUnutilized30Days ? 'YES' : 'NO',
      r.lastSessionDate || 'Never',
    ]);

    const suffix = onlyUnutilized ? 'unutilized-30d' : 'full-report';
    downloadCSV(`tvs-trainer-utilization-${selectedMonth}-${suffix}.csv`, headers, rows);
  };

  // CSV Export 2: State-wise Distribution
  const handleDownloadStateReport = () => {
    if (!analytics?.stateDistribution) return;
    const headers = ['State', 'Trainers Count', 'Training Centres Count', 'Total Bookings', 'Sessions Taken', 'Sessions To Take'];
    const rows = analytics.stateDistribution.map((s) => [
      s.state,
      s.trainersCount,
      s.centresCount,
      s.bookingsCount,
      s.sessionsTaken,
      s.sessionsToTake,
    ]);
    downloadCSV(`tvs-india-state-distribution-${selectedMonth}.csv`, headers, rows);
  };

  // LOGIN SCREEN
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#eef4fb] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <div className="inline-flex h-20 items-center justify-center rounded-2xl bg-white px-7 shadow-md border border-white">
              <img src={tvsLogo} alt="TVS Motor" className="h-12 w-auto object-contain" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Super Admin Analytics</h1>
            <p className="text-xs text-slate-500 mt-1">TVS Motor &bull; National Trainer &amp; Centre Intelligence</p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-100">
            {loginError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Username</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="superadmin"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-tvs-blue"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-tvs-blue"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                {loggingIn ? 'Authenticating...' : 'Sign In to /admin'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const kpis = analytics?.kpis || {};
  const trainerReports = analytics?.trainerReports || [];

  const filteredReports = trainerReports.filter((r) => {
    if (utilizationFilter === 'UNUTILIZED' && !r.isUnutilized30Days) return false;
    if (utilizationFilter === 'ACTIVE' && r.totalMonthActive === 0) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      r.employeeCode.toLowerCase().includes(q) ||
      r.department.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q) ||
      r.state.toLowerCase().includes(q)
    );
  });

  const statusColors = {
    ACCEPTED: '#10B981',
    PENDING_ACCEPTANCE: '#F59E0B',
    CANCELLATION_REQUESTED: '#F97316',
    CANCELLED: '#64748B',
    REJECTED: '#E31E24',
  };

  const pieStatusData = (analytics?.statusBreakdown || []).map((s) => ({
    label: s.status.replace(/_/g, ' '),
    value: s.count,
    color: statusColors[s.status] || '#18448C',
  }));

  const pieDeptData = (analytics?.departmentBreakdown || []).map((d) => ({
    label: d.department,
    value: d.count,
  }));

  const trainerStackedRows = trainerReports.map((r) => ({
    label: `${r.name} (${r.state})`,
    taken: r.sessionsTakenCount,
    upcoming: r.sessionsToTakeCount,
    cancelled: r.cancelledRejectedCount,
  }));

  const stateStackedRows = (analytics?.stateDistribution || [])
    .filter((s) => s.trainersCount > 0 || s.centresCount > 0)
    .map((s) => ({
      label: s.state,
      trainers: s.trainersCount,
      centres: s.centresCount,
      bookings: s.bookingsCount,
    }));

  const centreBarData = (analytics?.centreLoad || []).slice(0, 8).map((c) => ({
    label: c.city || c.centreName,
    value: c.totalBookings,
  }));

  return (
    <div className="h-screen w-screen overflow-y-auto overflow-x-hidden bg-[#f4f7fb] text-slate-800">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src={tvsLogo} alt="TVS Motor" className="h-7 sm:h-8 w-auto object-contain shrink-0" />
          <div className="hidden sm:block h-6 w-px bg-slate-200" />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5 truncate">
              <ShieldCheck className="w-4 h-4 text-tvs-red shrink-0" />
              <span className="truncate">TVS Super Admin</span>
            </div>
            <div className="hidden sm:block text-[10px] text-slate-500">National Trainer Distribution, Centre Load &amp; Utilization Reports</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-2 py-1.5 rounded-xl border border-slate-200 text-[11px] sm:text-xs font-bold bg-slate-50 outline-none focus:border-tvs-blue"
          />
          <button
            type="button"
            onClick={fetchAnalytics}
            className="p-1.5 sm:p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Refresh Analytics"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-tvs-blue' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-tvs-red text-[11px] sm:text-xs font-bold flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Export Reports Action Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Downloadable Utilization Reports ({selectedMonth})</h2>
            <p className="text-[11px] text-slate-500">
              Export CSV reports showing sessions taken, upcoming sessions &amp; locations, and trainers unutilized for the past 30 days.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleDownloadTrainerReport(false)}
              className="px-3.5 py-2 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" /> Full Trainer Report (CSV)
            </button>
            <button
              type="button"
              onClick={() => handleDownloadTrainerReport(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" /> Unutilized 30d (CSV)
            </button>
            <button
              type="button"
              onClick={handleDownloadStateReport}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> State Distribution (CSV)
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-tvs-blue" /> Trainers
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{kpis.totalTrainers ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-tvs-red" /> Centres
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{kpis.totalCentres ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Active States</div>
            <div className="text-2xl font-extrabold text-tvs-blue mt-1">{kpis.activeStatesCount ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
            <div className="text-[10px] font-bold text-emerald-700 uppercase">Taken ({selectedMonth})</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{kpis.totalSessionsTakenMonth ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-xs">
            <div className="text-[10px] font-bold text-tvs-blue uppercase">To Take ({selectedMonth})</div>
            <div className="text-2xl font-extrabold text-tvs-blue mt-1">{kpis.totalSessionsToTakeMonth ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
            <div className="text-[10px] font-bold text-amber-700 uppercase flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Unutilized (30d)
            </div>
            <div className="text-2xl font-extrabold text-amber-700 mt-1">{kpis.unutilizedTrainers30d ?? 0}</div>
          </div>
        </div>

        {/* India Distribution Map */}
        <IndiaDistributionMap stateDistribution={analytics?.stateDistribution || []} />

        {/* Charts Row 1: Pie Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <PieChartCard
            title="Bookings by Status"
            subtitle="Distribution of all training allocations across lifecycle states"
            data={pieStatusData}
          />
          <PieChartCard
            title="Trainers by Domain / Department"
            subtitle="Specialization mix across TVS training teams"
            data={pieDeptData}
          />
        </div>

        {/* Charts Row 2: Stacked Bar Charts & Bar Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <StackedBarChartCard
            title={`Trainer Session Breakdown (${selectedMonth})`}
            subtitle="Sessions taken vs upcoming sessions to take vs cancelled/rejected"
            rows={trainerStackedRows}
            series={[
              { key: 'taken', label: 'Taken', color: '#10B981' },
              { key: 'upcoming', label: 'To Take', color: '#18448C' },
              { key: 'cancelled', label: 'Cancelled/Rejected', color: '#E31E24' },
            ]}
          />
          <StackedBarChartCard
            title="State-Wise Resource Stack"
            subtitle="Trainers, Training Centres, and Total Sessions per state"
            rows={stateStackedRows}
            series={[
              { key: 'trainers', label: 'Trainers', color: '#18448C' },
              { key: 'centres', label: 'Centres', color: '#E31E24' },
              { key: 'bookings', label: 'Sessions', color: '#F59E0B' },
            ]}
          />
        </div>

        <BarChartCard
          title="Training Centre Booking Load"
          subtitle="Total training sessions allocated per TVS Training Centre"
          bars={centreBarData}
          color="#18448C"
        />

        {/* Detailed Trainer Utilization Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Trainer Utilization &amp; Session Details ({selectedMonth})
              </h3>
              <p className="text-[11px] text-slate-500">
                Track sessions taken, upcoming sessions with exact venues, and 30-day inactivity.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search trainer or state..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-tvs-blue"
                />
              </div>

              {['ALL', 'UNUTILIZED', 'ACTIVE'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setUtilizationFilter(f)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold ${
                    utilizationFilter === f
                      ? 'bg-tvs-blue text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f === 'ALL' ? 'All' : f === 'UNUTILIZED' ? 'Unutilized (30d)' : 'Active This Month'}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Cards View */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredReports.map((r) => (
              <div key={r.trainerId} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">{r.name}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{r.employeeCode} &bull; {r.department}</div>
                    <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3 text-tvs-red" /> {r.location} ({r.state})
                    </div>
                  </div>
                  {r.isUnutilized30Days ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[9px] font-extrabold uppercase shrink-0">
                      Unutilized 30d
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-extrabold uppercase shrink-0">
                      Active ({r.past30DaysCount})
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">Taken</div>
                    <div className="text-sm font-extrabold text-emerald-800">{r.sessionsTakenCount}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-100">
                    <div className="text-[10px] font-bold text-tvs-blue uppercase">To Take</div>
                    <div className="text-sm font-extrabold text-tvs-blue">{r.sessionsToTakeCount}</div>
                  </div>
                </div>

                {r.sessionsToTake.length > 0 && (
                  <div className="text-[10px] text-slate-600 space-y-0.5">
                    <span className="font-bold text-slate-700">Upcoming:</span>
                    {r.sessionsToTake.map((s) => (
                      <div key={s.id}>{s.date} ({s.startTime}–{s.endTime}) @ {s.centreName}</div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold text-slate-500 uppercase">
                  <th className="py-3 px-4">Trainer</th>
                  <th className="py-3 px-4">Base Location</th>
                  <th className="py-3 px-4">Sessions Taken ({selectedMonth})</th>
                  <th className="py-3 px-4">Sessions To Take ({selectedMonth})</th>
                  <th className="py-3 px-4">Past 30 Days Status</th>
                  <th className="py-3 px-4">Last Session</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReports.map((r) => (
                  <tr key={r.trainerId} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-slate-900">{r.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono">{r.employeeCode} &bull; {r.department}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-tvs-red" /> {r.location}
                      </div>
                      <div className="text-[10px] text-slate-500">State: {r.state}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-emerald-700">{r.sessionsTakenCount} session(s)</div>
                      {r.sessionsTaken.map((s) => (
                        <div key={s.id} className="text-[10px] text-slate-600 mt-0.5">
                          {s.date} &bull; {s.centreName} ({s.city})
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-tvs-blue">{r.sessionsToTakeCount} session(s)</div>
                      {r.sessionsToTake.map((s) => (
                        <div key={s.id} className="text-[10px] text-slate-600 mt-0.5">
                          {s.date} ({s.startTime}–{s.endTime}) &bull; {s.centreName} ({s.city})
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {r.isUnutilized30Days ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-extrabold uppercase">
                          <AlertTriangle className="w-3 h-3" /> Unutilized (30d)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold uppercase">
                          <CalendarCheck className="w-3 h-3" /> Active ({r.past30DaysCount} in 30d)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-600">
                      {r.lastSessionDate || 'Never'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
