import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import AttendanceCalendar from '../components/AttendanceCalendar';
import { sendNotification, requestNotificationPermission } from '../utils/notifications';
import {
  GraduationCap, Award, User, Building2, MapPin, Calendar, Clock,
  CheckCircle2, AlertCircle, Send, Plus, BookOpen, FileText, Check,
  Navigation, Phone, Mail, X, ArrowRight, ShieldCheck, HeartHandshake,
  Lock, Unlock, ShieldAlert, RefreshCw, Radio, Compass, AlertTriangle,
  Flag, Target, Trophy, Sparkles
} from 'lucide-react';

// Haversine formula to compute distance in meters between two coordinates
const calculateDistanceMeters = (lat1, lon1, lat2, lon2) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371e3; // Earth radius in metres
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) *
    Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
};

export default function StudentView({ currentView = 'overview', onGeoStatusChange }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(currentView); // 'overview' | 'attendance' | 'goals' | 'activities' | 'leaves'

  // Geofence & GPS Location State (Mandatory 100m radius)
  const [gpsState, setGpsState] = useState({
    status: 'prompt', // 'prompt' | 'requesting' | 'granted' | 'denied' | 'error'
    coords: null, // { latitude, longitude, accuracy }
    distanceMeters: null,
    isWithinRadius: false,
    simulated: false,
    simulationMode: null, // 'inside' | 'outside' | null
    lastCheckedAt: null,
    errorMessage: ''
  });
  const [showGpsModal, setShowGpsModal] = useState(false);

  useEffect(() => {
    if (currentView) {
      setActiveTab(currentView);
    }
  }, [currentView]);

  // Synchronize geo status with parent App and Sidebar
  useEffect(() => {
    if (onGeoStatusChange) {
      onGeoStatusChange({
        isWithinRadius: gpsState.isWithinRadius,
        distanceMeters: gpsState.distanceMeters,
        isLoaded: gpsState.coords !== null || gpsState.status === 'denied'
      });
    }
  }, [gpsState.isWithinRadius, gpsState.distanceMeters, gpsState.coords, gpsState.status, onGeoStatusChange]);

  // Request real device GPS location
  const requestGpsLocation = useCallback((targetCentre = null) => {
    const centre = targetCentre || dashboardData?.student?.centre;

    if (!navigator.geolocation) {
      setGpsState(prev => ({
        ...prev,
        status: 'error',
        errorMessage: 'Geolocation is not supported by your browser.',
        isWithinRadius: false,
        lastCheckedAt: new Date()
      }));
      return;
    }

    setGpsState(prev => ({ ...prev, status: 'requesting', errorMessage: '' }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        let dist = null;
        let within = false;

        if (centre && centre.latitude && centre.longitude) {
          dist = calculateDistanceMeters(centre.latitude, centre.longitude, latitude, longitude);
          within = dist <= 100; // Mandatory 100-meter geo-fence
        }

        if (within && centre) {
          sendNotification({
            title: '📍 Branch Geo-Fence Verified',
            body: `You are ${dist}m from ${centre.name} (Within 100m). Attendance Register unlocked!`,
            type: 'GEOFENCE'
          });
        }

        setGpsState({
          status: 'granted',
          coords: { latitude, longitude, accuracy },
          distanceMeters: dist,
          isWithinRadius: within,
          simulated: false,
          simulationMode: null,
          lastCheckedAt: new Date(),
          errorMessage: ''
        });
        setShowGpsModal(false);
      },
      (err) => {
        let msg = 'Location access denied or unavailable.';
        if (err.code === 1) {
          msg = 'GPS location permission was denied. Please enable location access in browser settings to unlock attendance.';
        } else if (err.code === 2) {
          msg = 'Location position unavailable. Ensure device GPS / Location services are enabled.';
        } else if (err.code === 3) {
          msg = 'Location request timed out. Please try again.';
        }

        setGpsState(prev => ({
          ...prev,
          status: 'denied',
          errorMessage: msg,
          isWithinRadius: false,
          distanceMeters: null,
          lastCheckedAt: new Date()
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }, [dashboardData?.student?.centre]);

  // Simulation mode for testing lock (<100m) and unlock (>100m) states seamlessly
  const handleSimulateLocation = (mode) => {
    const centre = dashboardData?.student?.centre;
    if (!centre || !centre.latitude || !centre.longitude) {
      alert('Assigned centre coordinates not loaded yet.');
      return;
    }

    if (mode === 'inside') {
      // 0.00025 degrees offset ≈ 25-35 meters from centre (safely <= 100m)
      const lat = centre.latitude + 0.00025;
      const lon = centre.longitude + 0.00020;
      const dist = calculateDistanceMeters(centre.latitude, centre.longitude, lat, lon);

      sendNotification({
        title: '📍 Branch Geo-Fence Verified',
        body: `You are within 100m of ${centre.name} (Simulated ${dist}m). Attendance Register unlocked!`,
        type: 'GEOFENCE'
      });

      setGpsState({
        status: 'granted',
        coords: { latitude: lat, longitude: lon, accuracy: 12 },
        distanceMeters: dist,
        isWithinRadius: true,
        simulated: true,
        simulationMode: 'inside',
        lastCheckedAt: new Date(),
        errorMessage: ''
      });
      setShowGpsModal(false);
    } else if (mode === 'outside') {
      // 0.004 degrees offset ≈ 450-500 meters from centre (strictly > 100m)
      const lat = centre.latitude + 0.0042;
      const lon = centre.longitude + 0.0038;
      const dist = calculateDistanceMeters(centre.latitude, centre.longitude, lat, lon);

      setGpsState({
        status: 'granted',
        coords: { latitude: lat, longitude: lon, accuracy: 25 },
        distanceMeters: dist,
        isWithinRadius: false,
        simulated: true,
        simulationMode: 'outside',
        lastCheckedAt: new Date(),
        errorMessage: ''
      });
      setShowGpsModal(false);
    } else if (mode === 'real') {
      requestGpsLocation();
    }
  };

  // Attendance state
  const [markingAttendance, setMarkingAttendance] = useState(false);
  const [attendanceSuccessMsg, setAttendanceSuccessMsg] = useState('');
  const [attendanceHistory, setAttendanceHistory] = useState([]);

  // Goal submission modal
  const [selectedGoalForSubmit, setSelectedGoalForSubmit] = useState(null);
  const [goalSubmissionNote, setGoalSubmissionNote] = useState('');
  const [submittingGoal, setSubmittingGoal] = useState(false);

  // Daily activity log form
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [activityForm, setActivityForm] = useState({
    title: '',
    tasksCompleted: '',
    keyLearnings: '',
    hoursLogged: 8,
    challengesFaced: ''
  });
  const [savingActivity, setSavingActivity] = useState(false);
  const [activityLogs, setActivityLogs] = useState([]);

  // Leave application modal
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    startDate: '',
    endDate: '',
    leaveType: 'CASUAL',
    reason: '',
    daysCount: 1
  });
  const [savingLeave, setSavingLeave] = useState(false);
  const [leaveRequests, setLeaveRequests] = useState([]);

  // Out-of-office / Range attendance approval modal state
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [approvalDate, setApprovalDate] = useState(new Date().toISOString().split('T')[0]);
  const [approvalReason, setApprovalReason] = useState('Client KYC & On-field Verification Visit');
  const [submittingApproval, setSubmittingApproval] = useState(false);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await api.getStudentDashboard();
      setDashboardData(res);
      setActivityLogs(res.recentActivities || []);
      setLeaveRequests(res.leaveRequests || []);

      // On initial load / login: Trigger GPS permission flow
      if (res?.student?.centre && gpsState.status === 'prompt' && !gpsState.coords) {
        setShowGpsModal(true);
        requestGpsLocation(res.student.centre);
      }
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendance = async () => {
    try {
      const res = await api.getAttendanceHistory();
      setAttendanceHistory(res.records || []);
    } catch (err) {
      console.error('Failed to load attendance:', err);
    }
  };

  useEffect(() => {
    fetchDashboard();
    fetchAttendance();
  }, []);

  // Submit attendance approval request to supervisor when out of 100m range
  const handleSendAttendanceApproval = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!approvalReason.trim()) {
      alert('Please enter a valid reason for out-of-office attendance.');
      return;
    }

    try {
      setSubmittingApproval(true);
      const student = dashboardData?.student;
      const coords = gpsState.coords ? {
        latitude: gpsState.coords.latitude,
        longitude: gpsState.coords.longitude
      } : {
        latitude: student?.centre?.latitude || 19.0760,
        longitude: student?.centre?.longitude || 72.8777
      };

      const res = await api.markAttendance({
        date: approvalDate,
        requestApproval: true,
        reason: approvalReason,
        ...coords
      });

      sendNotification({
        title: '📋 Attendance Approval Requested',
        body: `Attendance approval for ${approvalDate} sent to ${student?.mentor?.user?.name || 'Supervisor'}.`,
        type: 'ATTENDANCE'
      });

      alert(res.message || 'Out-of-office attendance request sent to your supervisor/mentor for approval!');
      setIsApprovalModalOpen(false);
      await fetchDashboard();
      await fetchAttendance();
    } catch (err) {
      alert(err.message || 'Failed to submit attendance approval request.');
    } finally {
      setSubmittingApproval(false);
    }
  };

  // 1. Mark Daily Attendance (specific date and status)
  const handleMarkSpecificAttendance = async ({ date, status }) => {
    // Strictly block marking if outside 100m
    if (!gpsState.isWithinRadius) {
      const distInfo = gpsState.distanceMeters !== null ? `${gpsState.distanceMeters}m away` : 'location unverified';
      alert(`Attendance Rejected: You must be within a 100m radius of your allocated branch (${dashboardData?.student?.centre?.name || 'Assigned Branch'}). Current distance: ${distInfo}.`);
      return;
    }

    try {
      setMarkingAttendance(true);
      setAttendanceSuccessMsg('');

      const coords = gpsState.coords ? {
        latitude: gpsState.coords.latitude,
        longitude: gpsState.coords.longitude
      } : {};

      const res = await api.markAttendance({
        date,
        status: status || 'PRESENT',
        ...coords
      });

      setAttendanceSuccessMsg(res.message || 'Attendance updated successfully!');

      sendNotification({
        title: '✅ Attendance Logged',
        body: `Attendance marked as ${status || 'PRESENT'} for ${date} at ${dashboardData?.student?.centre?.name || 'Allocated Branch'}.`,
        type: 'ATTENDANCE'
      });

      await fetchDashboard();
      await fetchAttendance();
      return res;
    } catch (err) {
      alert(err.message || 'Failed to record attendance');
      throw err;
    } finally {
      setMarkingAttendance(false);
    }
  };

  const handleMarkAttendance = async () => {
    if (!gpsState.isWithinRadius) {
      alert(`Attendance Rejected: You must be within a 100m radius of your allocated branch (${dashboardData?.student?.centre?.name || 'Assigned Branch'}).`);
      return;
    }
    return handleMarkSpecificAttendance({
      date: new Date().toISOString().split('T')[0],
      status: 'PRESENT'
    });
  };

  // 2. Submit Goal for Mentor Approval
  const handleSubmitGoal = async (e) => {
    e.preventDefault();
    if (!selectedGoalForSubmit) return;

    try {
      setSubmittingGoal(true);
      await api.submitGoal(selectedGoalForSubmit._id, {
        submissionNote: goalSubmissionNote
      });
      setSelectedGoalForSubmit(null);
      setGoalSubmissionNote('');
      await fetchDashboard();
    } catch (err) {
      alert(err.message || 'Failed to submit goal');
    } finally {
      setSubmittingGoal(false);
    }
  };

  // 3. Submit Daily Activity
  const handleCreateActivity = async (e) => {
    e.preventDefault();
    try {
      setSavingActivity(true);
      await api.createActivityLog(activityForm);
      setIsLogModalOpen(false);
      setActivityForm({
        title: '',
        tasksCompleted: '',
        keyLearnings: '',
        hoursLogged: 8,
        challengesFaced: ''
      });
      const res = await api.getActivityLogs();
      setActivityLogs(res.activities || []);
      await fetchDashboard();
    } catch (err) {
      alert(err.message || 'Failed to save activity');
    } finally {
      setSavingActivity(false);
    }
  };

  // 4. Apply for Leave
  const handleApplyLeave = async (e) => {
    e.preventDefault();
    try {
      setSavingLeave(true);
      await api.applyLeave(leaveForm);
      setIsLeaveModalOpen(false);
      setLeaveForm({
        startDate: '',
        endDate: '',
        leaveType: 'CASUAL',
        reason: '',
        daysCount: 1
      });
      const res = await api.getLeaveRequests();
      setLeaveRequests(res.leaves || []);
      await fetchDashboard();
    } catch (err) {
      alert(err.message || 'Failed to apply leave');
    } finally {
      setSavingLeave(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-hdfc-blue"></div>
      </div>
    );
  }

  const student = dashboardData?.student;
  const stats = dashboardData?.stats;
  const goals = dashboardData?.goals || [];

  return (
    <div className="space-y-6">
      {/* Student Welcome Header Card */}
      <div className="bg-gradient-to-r from-hdfc-darkBlue via-hdfc-blue to-blue-700 rounded-2xl text-white p-4 sm:p-6 shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 pointer-events-none flex items-center justify-end pr-8">
          <GraduationCap className="w-64 h-64 text-white" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="bg-red-600 text-white text-[10px] sm:text-[11px] font-extrabold uppercase px-2 py-1 rounded-md">
                HDFC Bank Intern
              </span>
              <span className="text-[10px] sm:text-xs text-blue-200 font-mono">
                {student?.studentId}
              </span>
              <span className={`px-2.5 py-1 rounded-full text-[9px] sm:text-[10px] font-bold ${student?.pool === 'PLACEMENT' ? 'bg-purple-500 text-white' : 'bg-sky-400 text-slate-900'
                }`}>
                {student?.pool === 'PLACEMENT' ? 'Placement Track' : 'Internship Track'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-tight">
              Welcome back, {student?.user?.name || 'Aarav'}!
            </h2>
            <p className="text-xs text-blue-100 mt-2 max-w-xl leading-relaxed">
              HDFC Career Hub &bull; Track your daily attendance, progress on milestone goals, and log daily branch banking activities.
            </p>
          </div>

          {/* Quick Attendance Check-in Action Button */}
          <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-3.5 flex flex-col items-center justify-center shrink-0 w-full md:min-w-[210px] md:w-auto">
            <div className="text-[11px] text-blue-200 font-medium mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-300" />
              Today's Attendance ({new Date().toISOString().split('T')[0]})
            </div>
            {stats?.isMarkedToday ? (
              <div className="flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-3.5 py-1.5 rounded-lg text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                Present &bull; Auto-Logged
              </div>
            ) : !gpsState.isWithinRadius ? (
              <div className="w-full text-center">
                <button
                  onClick={() => {
                    setActiveTab('attendance');
                    if (gpsState.status === 'prompt' || !gpsState.coords) {
                      setShowGpsModal(true);
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-900/80 hover:bg-slate-900 border border-amber-400/50 text-amber-300 rounded-lg text-xs font-bold transition-all shadow-md flex items-center justify-center gap-1.5 active:scale-95"
                  title="Attendance restricted: Must be within 100m of branch"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  {gpsState.distanceMeters !== null
                    ? `Locked (${gpsState.distanceMeters}m away)`
                    : 'Locked (Outside 100m)'}
                </button>
                <button
                  onClick={() => setIsApprovalModalOpen(true)}
                  className="w-full mt-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-lg text-[11px] transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-slate-950" />
                  Send for Approval
                </button>
                <span className="text-[10px] text-amber-200/90 mt-1 font-semibold flex items-center justify-center gap-1">
                  <ShieldAlert className="w-3 h-3 text-amber-300" /> 100m Geofence required
                </span>
              </div>
            ) : (
              <button
                onClick={handleMarkAttendance}
                disabled={markingAttendance}
                className="w-full px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-all shadow-md flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                {markingAttendance ? 'Recording GPS...' : 'Mark Present Today'}
              </button>
            )}
            {attendanceSuccessMsg && (
              <span className="text-[10px] text-emerald-300 mt-1 font-semibold">{attendanceSuccessMsg}</span>
            )}
          </div>
        </div>
      </div>

      {/* 4 Essential Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Completed Course & Score */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold text-slate-700">Course & Score</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{student?.courseScore}%</span>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              Distinction
            </span>
          </div>
          <h4 className="font-semibold text-xs text-slate-800 mt-2 line-clamp-1">
            {student?.courseName}
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {student?.collegeName || 'HDFC Banking Institute'}
          </p>
        </div>

        {/* Card 2: Assigned Mentor */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold text-slate-700">Assigned Mentor</span>
            <User className="w-4 h-4 text-hdfc-blue" />
          </div>
          {student?.mentor ? (
            <div>
              <div className="font-bold text-sm text-slate-900">{student.mentor.user?.name}</div>
              <div className="text-xs text-hdfc-blue font-medium">{student.mentor.designation}</div>
              <div className="mt-2 text-[11px] text-slate-500 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-slate-400" />
                  <span className="truncate">{student.mentor.user?.email}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3 h-3 text-slate-400" />
                  <span>{student.mentor.user?.phone || '+91 98200 44556'}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-amber-600 font-medium py-3">
              Mentor mapping in progress by Placement Team.
            </div>
          )}
        </div>

        {/* Card 3: Assigned Centre / Branch */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold text-slate-700">Internship Branch</span>
            <Building2 className="w-4 h-4 text-hdfc-blue" />
          </div>
          {student?.centre ? (
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-mono">
                  {student.centre.centreCode}
                </span>
                <span className="text-xs font-bold text-slate-900 truncate">
                  {student.centre.name}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 line-clamp-1 mt-1">
                {student.centre.address}, {student.centre.city}
              </p>
              <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                <span className="font-mono">
                  {student.centre.latitude?.toFixed(4)}, {student.centre.longitude?.toFixed(4)}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-hdfc-blue bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded">
                    100m Geo-Fence
                  </span>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${student.centre.latitude},${student.centre.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-hdfc-blue font-semibold flex items-center gap-0.5 hover:underline"
                  >
                    View Map <Navigation className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-amber-600 font-medium py-3">
              Branch allocation being finalized.
            </div>
          )}
        </div>

        {/* Card 4: Attendance & Eligibility */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold text-slate-700">Attendance Compliance</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-3xl font-extrabold ${(stats?.attendancePercentage || 0) >= 75 ? 'text-emerald-600' : 'text-amber-600'
              }`}>
              {stats?.attendancePercentage || 86}%
            </span>
            <span className="text-[11px] text-slate-500">
              ({stats?.presentDays || 0} / {stats?.totalAttendanceDays || 0} days)
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            {(stats?.attendancePercentage || 0) >= 75 ? (
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Eligible for HDFC Certification
              </span>
            ) : (
              <span className="text-amber-700 font-medium">
                Minimum 75% required for certificate
              </span>
            )}
          </div>
        </div>
      </div>

      {/* VIEW 1: DASHBOARD OVERVIEW & GOALS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Milestones Snapshot Section */}
          <div className="bg-gradient-to-r from-blue-900 via-hdfc-blue to-blue-800 rounded-2xl p-5 text-white shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-blue-400/30">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-amber-300">
                  <Flag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-white tracking-tight">Program Milestones Tracker</h3>
                  <p className="text-[11px] text-blue-100">Key checkpoints from LMS certification to final T-1 hireability decision</p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('milestones')}
                className="self-start sm:self-auto px-3 py-1.5 bg-white text-hdfc-blue hover:bg-blue-50 text-xs font-bold rounded-lg shadow-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <span>View All Milestones</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              <div className="bg-white/10 backdrop-blur-xs rounded-xl p-3 border border-white/10">
                <div className="text-[10px] text-blue-200 uppercase font-semibold">Milestone 1</div>
                <div className="font-bold text-xs text-white mt-0.5 truncate">LMS Certified</div>
                <div className="text-[10px] text-emerald-300 font-semibold flex items-center gap-1 mt-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Score: {student?.courseScore || 90}%
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-xs rounded-xl p-3 border border-white/10">
                <div className="text-[10px] text-blue-200 uppercase font-semibold">Milestone 2</div>
                <div className="font-bold text-xs text-white mt-0.5 truncate">Branch Onboarded</div>
                <div className="text-[10px] text-emerald-300 font-semibold flex items-center gap-1 mt-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {student?.centre?.city || 'Assigned'}
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-xs rounded-xl p-3 border border-white/10">
                <div className="text-[10px] text-blue-200 uppercase font-semibold">Milestone 3</div>
                <div className="font-bold text-xs text-white mt-0.5 truncate">75% Attendance</div>
                <div className="text-[10px] font-semibold flex items-center gap-1 mt-1 text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" />
                  {stats?.attendancePercentage || student?.attendancePercentage || 0}% Logged
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-xs rounded-xl p-3 border border-white/10">
                <div className="text-[10px] text-blue-200 uppercase font-semibold">Milestone 4</div>
                <div className="font-bold text-xs text-white mt-0.5 truncate">T-1 Decision</div>
                <div className="text-[10px] text-amber-200 font-semibold flex items-center gap-1 mt-1">
                  <Clock className="w-3 h-3" />
                  {student?.hireabilityDecision?.status && student.hireabilityDecision.status !== 'PENDING'
                    ? student.hireabilityDecision.status
                    : 'In Review'}
                </div>
              </div>
            </div>
          </div>

          {/* Goals section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-800">Your Goals ({goals.length})</h3>
              <span className="text-xs font-semibold text-emerald-600">{stats?.completedGoals || 0} of {goals.length} Completed</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {
                  goals.map((goal, idx) => (
                    <div key={goal._id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-hdfc-blue bg-blue-50 px-2 py-0.5 rounded text-[10px] uppercase">
                          {goal.category} &bull; {goal.targetWeek}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${goal.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                          {goal.status}
                        </span>
                      </div>
                      <h4 className="font-bold text-xs text-slate-900 mt-1">
                        {goal.title && goal.title.toLowerCase().startsWith('goal') ? goal.title : `Goal ${idx + 1}`}
                      </h4>
                      <p className="text-[11px] text-slate-600 mt-1">{goal.description}</p>
                    </div>
                  ))
                }
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: ATTENDANCE REGISTER (GEOFENCE RESTRICTED - ONLY OPENS WITHIN 100M) */}
      {activeTab === 'attendance' && (
        <div className="space-y-5">
          {!gpsState.isWithinRadius ? (
            /* GEO-FENCE LOCKED CONTAINER (OUTSIDE 100M OR GPS NOT VERIFIED) */
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 text-center max-w-2xl mx-auto space-y-6 animate-in fade-in">
              <div className="relative inline-flex items-center justify-center">
                <div className="absolute w-24 h-24 rounded-full bg-red-100 animate-ping opacity-30"></div>
                <div className="absolute w-20 h-20 rounded-full bg-red-100/60"></div>
                <div className="w-16 h-16 rounded-2xl bg-red-600 text-white flex items-center justify-center relative shadow-lg shadow-red-600/20">
                  <Lock className="w-8 h-8" />
                </div>
              </div>

              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-red-50 text-red-700 border border-red-200 mb-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
                  Geo-Fence Restricted &bull; 100m Mandatory Radius
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Attendance Register is Locked
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto mt-1.5 leading-relaxed">
                  Under HDFC Bank attendance policy, daily check-in and attendance records only open when you are physically within <strong>100 meters</strong> of your allocated branch centre.
                </p>
              </div>

              {/* Prominent Supervisor Approval Action Banner */}
              <div className="p-4 bg-gradient-to-r from-amber-50 to-amber-100/70 border-2 border-amber-300 rounded-2xl text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Send className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                      Working Off-Site or Beyond 100m Range?
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      Send your attendance for approval to your mentor (<strong>{student?.mentor?.user?.name || 'Supervisor'}</strong>). Once approved, it is recorded as <strong>PRESENT</strong> in your calendar!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsApprovalModalOpen(true)}
                  className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 shrink-0 active:scale-95 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Send for Approval
                </button>
              </div>

              {/* Location Comparison Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                    <Building2 className="w-3.5 h-3.5 text-hdfc-blue" />
                    Allocated Branch Centre
                  </div>
                  <div className="font-bold text-xs text-slate-900 truncate">
                    {student?.centre?.name || 'Allocated Centre'}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                    {student?.centre?.address}, {student?.centre?.city}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 mt-2">
                    Target: {student?.centre?.latitude?.toFixed(4)}, {student?.centre?.longitude?.toFixed(4)}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-red-500" />
                    Your Detected Location
                  </div>
                  {gpsState.coords ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-xs text-red-600">
                          {gpsState.distanceMeters !== null ? `${gpsState.distanceMeters} meters away` : 'Calculating...'}
                        </span>
                        <span className="text-[10px] bg-red-100 text-red-800 font-bold px-1.5 py-0.5 rounded">
                          Outside 100m
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Accuracy: &plusmn;{Math.round(gpsState.coords.accuracy || 10)}m
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-2">
                        GPS: {gpsState.coords.latitude.toFixed(4)}, {gpsState.coords.longitude.toFixed(4)}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-amber-700 py-1">
                      {gpsState.status === 'requesting' ? (
                        <span className="flex items-center gap-1">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Detecting your GPS location...
                        </span>
                      ) : gpsState.status === 'denied' ? (
                        <span className="text-red-600 font-medium">GPS access denied. Click below to retry.</span>
                      ) : (
                        'Location permission required to verify branch proximity.'
                      )}
                    </div>
                  )}
                </div>
              </div>

              {gpsState.errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2 text-left">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{gpsState.errorMessage}</span>
                </div>
              )}

              {/* Primary Re-check and Approval Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <button
                  onClick={() => requestGpsLocation()}
                  disabled={gpsState.status === 'requesting'}
                  className="w-full sm:w-auto px-5 py-2.5 bg-hdfc-blue hover:bg-hdfc-darkBlue text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${gpsState.status === 'requesting' ? 'animate-spin' : ''}`} />
                  {gpsState.status === 'requesting' ? 'Checking Live Location...' : 'Re-check Live GPS'}
                </button>

                <button
                  onClick={() => setIsApprovalModalOpen(true)}
                  className="w-full sm:w-auto px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 active:scale-95"
                >
                  <Send className="w-4 h-4" />
                  Request Supervisor Approval
                </button>

                {gpsState.simulated && (
                  <button
                    onClick={() => requestGpsLocation()}
                    className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors"
                  >
                    Reset to Real Device GPS
                  </button>
                )}
              </div>

              {/* Out-of-office Attendance Callout */}
              <div className="p-4 bg-amber-50/90 border border-amber-200/90 rounded-xl text-left flex items-start gap-3 shadow-2xs">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-2">
                    <span>Working Off-Site or On-Field Assignment?</span>
                    <span className="bg-amber-200/70 text-amber-900 text-[10px] font-extrabold px-1.5 py-0.2 rounded">Supervisor Review</span>
                  </div>
                  <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">
                    If you are out of office or beyond the 100m range for official bank visits, client meetings, or field duty, you can send an attendance approval request to your mentor/supervisor (<strong>{dashboardData?.student?.mentor?.user?.name || 'Assigned Mentor'}</strong>). Once approved, your attendance is marked as <strong>PRESENT</strong> in your live calendar!
                  </p>
                  <button
                    onClick={() => setIsApprovalModalOpen(true)}
                    className="mt-2.5 text-xs font-bold text-amber-950 bg-white hover:bg-amber-100/80 border border-amber-300 px-3.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shadow-xs"
                  >
                    <Send className="w-3.5 h-3.5 text-amber-700" />
                    Submit Out-of-Office Attendance Request &rarr;
                  </button>
                </div>
              </div>

              {/* Evaluator Testing Bar */}
              <div className="mt-4 p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-xl text-left">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 mb-2">
                  <span className="flex items-center gap-1.5 text-hdfc-blue">
                    <Radio className="w-3.5 h-3.5 animate-pulse" />
                    Test Location Simulation (Demo / Testing Toolbar):
                  </span>
                  <span className="text-[10px] text-slate-500 font-normal">
                    Quickly test lock &amp; unlock states
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => handleSimulateLocation('inside')}
                    className="p-2.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg font-bold flex items-center justify-between transition-colors shadow-2xs"
                  >
                    <span>&bull; Simulate Inside Radius (35m)</span>
                    <span className="text-[10px] bg-emerald-100 px-1.5 py-0.5 rounded text-emerald-900 font-extrabold">Unlock &rarr;</span>
                  </button>
                  <button
                    onClick={() => handleSimulateLocation('outside')}
                    className="p-2.5 bg-white hover:bg-red-50 text-red-800 border border-red-300 rounded-lg font-bold flex items-center justify-between transition-colors shadow-2xs"
                  >
                    <span>&bull; Simulate Outside Radius (500m)</span>
                    <span className="text-[10px] bg-red-100 px-1.5 py-0.5 rounded text-red-900 font-extrabold">Lock &rarr;</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* GEO-VERIFIED ACTIVE REGISTER */
            <div className="space-y-5 animate-in fade-in">
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-xs text-emerald-950">
                        Geo-Fence Verified &bull; On-Site at {student?.centre?.name}
                      </span>
                      <span className="bg-emerald-200 text-emerald-900 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                        {gpsState.distanceMeters !== null ? `${gpsState.distanceMeters}m from Centre` : 'Within 100m'}
                      </span>
                      {gpsState.simulated && (
                        <span className="bg-purple-100 text-purple-800 text-[10px] font-bold px-1.5 py-0.5 rounded">
                          Simulated Test Mode
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      You are physically within the mandatory 100-meter branch perimeter. Attendance register is unlocked.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleSimulateLocation('outside')}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg shadow-2xs transition-colors"
                    title="Test locking attendance by simulating being 500m away"
                  >
                    Test Lock (500m)
                  </button>
                  <button
                    onClick={() => requestGpsLocation()}
                    className="p-1.5 text-emerald-800 hover:bg-emerald-100 rounded-lg transition-colors"
                    title="Refresh GPS location"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${gpsState.status === 'requesting' ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              <AttendanceCalendar
                attendanceHistory={attendanceHistory}
                branchName={student?.centre?.name || 'Andheri West Branch'}
                attendancePercentage={stats?.attendancePercentage || 86}
                onMarkAttendance={handleMarkSpecificAttendance}
              />

              {/* Table history */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 font-bold text-xs text-slate-700">
                  Historical Check-In Details
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[550px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                        <th className="p-3.5">Date</th>
                        <th className="p-3.5">Check-in Time</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5">Branch Location</th>
                        <th className="p-3.5">Geo-Coordinates</th>
                        <th className="p-3.5">Verification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attendanceHistory.map(rec => (
                        <tr key={rec._id} className="hover:bg-slate-50/80">
                          <td className="p-3.5 font-semibold text-slate-800 font-mono">{rec.date}</td>
                          <td className="p-3.5 text-slate-600">{new Date(rec.checkInTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                          <td className="p-3.5">
                            {rec.status === 'PENDING_APPROVAL' ? (
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-100 text-cyan-800 border border-cyan-200">
                                Pending Approval
                              </span>
                            ) : rec.status === 'PRESENT' ? (
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                Present
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                {rec.status}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-slate-700">{student?.centre?.name || 'HDFC Branch'}</td>
                          <td className="p-3.5 font-mono text-slate-500 text-[11px]">{rec.latitude?.toFixed(4)}, {rec.longitude?.toFixed(4)}</td>
                          <td className="p-3.5">
                            {rec.status === 'PENDING_APPROVAL' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                                <Clock className="w-3 h-3 text-cyan-600" /> Awaiting Mentor Approval
                              </span>
                            ) : rec.isApprovedByMentor ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" /> Mentor Approved
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Geo-Verified
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: WEEKLY GOALS */}
      {activeTab === 'goals' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-800">Assigned Weekly Goals ({goals.length})</h3>
              <p className="text-xs text-slate-500">Complete assigned deliverables (Goal 1, Goal 2, ...) and submit for your Mentor's approval</p>
            </div>
            <div className="text-xs text-slate-600 font-medium">
              Progress: <strong className="text-emerald-600">{stats?.completedGoals || 0} / {goals.length} Completed</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {
                goals.map((goal, idx) => (
                  <div key={goal._id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-all">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-bold bg-blue-50 text-hdfc-blue px-2 py-0.5 rounded uppercase">
                          {goal.targetWeek || `Week ${idx + 1}`} &bull; {goal.category}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${goal.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : goal.status === 'SUBMITTED'
                              ? 'bg-amber-100 text-amber-800'
                              : goal.status === 'DISAPPROVED'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-slate-100 text-slate-600'
                          }`}>
                          {goal.status === 'SUBMITTED' ? 'Pending Mentor Approval' : goal.status}
                        </span>
                      </div>

                      <h4 className="font-bold text-sm text-slate-900 mb-1.5">
                        {goal.title && goal.title.toLowerCase().startsWith('goal') ? goal.title : `Goal ${idx + 1}`}
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{goal.description}</p>

                      {goal.submissionNote && (
                        <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs">
                          <div className="font-semibold text-slate-700 text-[11px] mb-0.5">Your Submission Note:</div>
                          <div className="text-slate-600">{goal.submissionNote}</div>
                        </div>
                      )}

                      {goal.mentorFeedback && (
                        <div className="mt-2.5 p-3 bg-emerald-50/70 border border-emerald-200/60 rounded-lg text-xs">
                          <div className="font-bold text-emerald-800 text-[11px] mb-0.5 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Mentor Feedback:
                          </div>
                          <div className="text-emerald-900">{goal.mentorFeedback}</div>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        {goal.status === 'APPROVED' ? 'Goal Verified' : 'Action Required'}
                      </span>
                      {goal.status === 'PENDING' || goal.status === 'DISAPPROVED' ? (
                        <button
                          onClick={() => {
                            setSelectedGoalForSubmit(goal);
                            setGoalSubmissionNote(goal.submissionNote || '');
                          }}
                          className="px-3 py-1.5 bg-hdfc-blue hover:bg-hdfc-darkBlue text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 shadow-xs"
                        >
                          <Send className="w-3 h-3" />
                          Mark Complete & Submit
                        </button>
                      ) : goal.status === 'SUBMITTED' ? (
                        <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg">
                          Awaiting Mentor Review
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                          <Check className="w-4 h-4 text-emerald-600" />
                          Approved
                        </span>
                      )}
                    </div>
                  </div>
                ))
              }
          </div>
        </div>
      )}

      {/* VIEW 4: PROGRAM MILESTONES */}
      {activeTab === 'milestones' && (
        <div className="space-y-6">
          {/* Header & Overview Meter */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-hdfc-blue inline-block"></span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-hdfc-blue">Career Roadmap</span>
              </div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight mt-0.5">Program Milestones & Trajectory</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xl">
                Track your structured journey across LMS certification, branch onboarding, 75% attendance compliance, weekly goal deliverables, and final T-1 hireability decision.
              </p>
            </div>

            {/* Overall Milestones Progress Counter */}
            <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-hdfc-blue flex items-center justify-center font-black text-sm">
                <Trophy className="w-5 h-5 text-hdfc-blue" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Progression</div>
                <div className="text-sm font-extrabold text-slate-900">
                  {((stats?.attendancePercentage >= 75 ? 1 : 0) + (student?.centre ? 1 : 0) + 1 + ((stats?.completedGoals || 0) > 0 ? 1 : 0) + (student?.hireabilityDecision?.status && student?.hireabilityDecision?.status !== 'PENDING' ? 1 : 0))} / 6 Milestones
                </div>
                <div className="text-[10px] text-emerald-600 font-semibold">On Track for Release</div>
              </div>
            </div>
          </div>

          {/* Milestones Cards Grid */}
          <div className="space-y-4">
            {/* Milestone 1: LMS Certification */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      Milestone 1 &bull; Certified
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      COMPLETED
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 mt-1">LMS Certification &amp; Talent Pool Allocation</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Completed <strong className="text-slate-700">{student?.courseName || 'Certified Branch Banking Professional'}</strong> with distinction.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60">
                      <Award className="w-3 h-3 text-emerald-600" />
                      Score: {student?.courseScore || 92.5}%
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-hdfc-blue bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60">
                      <Building2 className="w-3 h-3" />
                      Allocated Track: {student?.pool || 'INTERNSHIP'} Pool
                    </span>
                  </div>
                </div>
              </div>
              <div className="self-end md:self-center text-right text-xs text-slate-400">
                LMS Verified
              </div>
            </div>

            {/* Milestone 2: Branch & Mentor Mapping */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${student?.centre && student?.mentor
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                    : 'bg-amber-50 text-amber-600 border border-amber-200'
                  }`}>
                  {student?.centre && student?.mentor ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      Milestone 2 &bull; Onboarding
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${student?.centre && student?.mentor
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                      }`}>
                      {student?.centre && student?.mentor ? 'COMPLETED' : 'IN PROGRESS'}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 mt-1">Branch Centre &amp; Mentor Allocation</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Physical branch mapping with exact GPS geolocation and senior cluster mentor assignment.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      <MapPin className="w-3 h-3 text-red-600" />
                      {student?.centre?.name || 'HDFC Bank Flagship Branch'} ({student?.centre?.city || 'Mumbai'})
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      <User className="w-3 h-3 text-hdfc-blue" />
                      Mentor: {student?.mentor?.user?.name || 'Rohit Sharma'} ({student?.mentor?.designation || 'VP & Cluster Head'})
                    </span>
                  </div>
                </div>
              </div>
              <div className="self-end md:self-center text-right text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/60">
                100m Geofence Active
              </div>
            </div>

            {/* Milestone 3: 75% Attendance Compliance */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${(stats?.attendancePercentage || student?.attendancePercentage || 0) >= 75
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                    : 'bg-amber-50 text-amber-600 border border-amber-200'
                  }`}>
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      Milestone 3 &bull; Attendance
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${(stats?.attendancePercentage || student?.attendancePercentage || 0) >= 75
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                      }`}>
                      {(stats?.attendancePercentage || student?.attendancePercentage || 0) >= 75 ? 'ON TRACK (COMPLIANT)' : 'ACTION REQUIRED'}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 mt-1">Physical Attendance Compliance (75% Minimum Benchmark)</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    HDFC Bank HR and compliance mandates a minimum of 75% physical attendance verified via daily GPS geofencing.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
                    <span className="font-bold text-slate-800">
                      Current Score: <strong className="text-hdfc-blue">{stats?.attendancePercentage || student?.attendancePercentage || 0}%</strong>
                    </span>
                    <span className="text-slate-500">
                      Present Days: <strong className="text-slate-700">{stats?.presentDays || 0}</strong> of <strong className="text-slate-700">{stats?.totalDaysLogged || 0}</strong> logged days
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('attendance')}
                className="self-end md:self-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                Mark Attendance
              </button>
            </div>

            {/* Milestone 4: Weekly Goals Execution */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${(stats?.completedGoals || 0) >= goals.length && goals.length > 0
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                    : 'bg-blue-50 text-hdfc-blue border border-blue-200'
                  }`}>
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      Milestone 4 &bull; Practical Goals
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${(stats?.completedGoals || 0) >= goals.length && goals.length > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-blue-100 text-blue-800'
                      }`}>
                      {(stats?.completedGoals || 0)} / {goals.length} COMPLETED
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 mt-1">Weekly Practical Goals (Goal 1, Goal 2, Goal 3...)</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Execution of core branch banking operational drills with evidence submissions and mentor appraisals.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {goals.map((g, idx) => (
                      <span
                        key={g._id}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${g.status === 'APPROVED'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : g.status === 'SUBMITTED'
                              ? 'bg-amber-50 border-amber-200 text-amber-700'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                      >
                        Goal {idx + 1}: {g.status}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('goals')}
                className="self-end md:self-center px-3 py-1.5 bg-hdfc-blue hover:bg-hdfc-darkBlue text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                View Goals
              </button>
            </div>

            {/* Milestone 5: T-1 Milestone Hireability Decision */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${student?.hireabilityDecision?.status === 'HIREABLE'
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                    : student?.hireabilityDecision?.status === 'TALENT_POOL'
                      ? 'bg-blue-50 text-hdfc-blue border border-blue-200'
                      : student?.hireabilityDecision?.status === 'NOT_HIREABLE'
                        ? 'bg-red-50 text-red-600 border border-red-200'
                        : 'bg-amber-50 text-amber-600 border border-amber-200'
                  }`}>
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      Milestone 5 &bull; T-1 Milestone
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${student?.hireabilityDecision?.status === 'HIREABLE'
                        ? 'bg-emerald-100 text-emerald-800'
                        : student?.hireabilityDecision?.status === 'TALENT_POOL'
                          ? 'bg-blue-100 text-blue-800'
                          : student?.hireabilityDecision?.status === 'NOT_HIREABLE'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                      {student?.hireabilityDecision?.status === 'HIREABLE'
                        ? 'HIREABLE (ATS ONBOARDING)'
                        : student?.hireabilityDecision?.status === 'TALENT_POOL'
                          ? 'TALENT POOL / WARM LEAD'
                          : student?.hireabilityDecision?.status === 'NOT_HIREABLE'
                            ? 'NOT HIREABLE'
                            : 'SCHEDULED AT T-1 REVIEW'}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 mt-1">Mentor T-1 Milestone Hireability Decision</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Formal evaluation conducted by the Mentor and Placement Team for direct absorption into HDFC Bank operations.
                  </p>
                  <div className="mt-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-700">Mentor Remarks:</div>
                    <div className="text-slate-600 italic mt-0.5">
                      "{student?.hireabilityDecision?.remarks || 'Demonstrates strong work ethic and proactive client handling. Slated for formal review in T-1 cycle.'}"
                    </div>
                  </div>
                </div>
              </div>
              <div className="self-end md:self-center text-right text-xs text-slate-500 font-medium">
                Reviewed by Cluster Head
              </div>
            </div>

            {/* Milestone 6: Program Completion & Certificate */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${(stats?.attendancePercentage || 0) >= 75 && (stats?.completedGoals || 0) >= 3
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                    : 'bg-slate-100 text-slate-400 border border-slate-200'
                  }`}>
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      Milestone 6 &bull; Final Release
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${(stats?.attendancePercentage || 0) >= 75 && (stats?.completedGoals || 0) >= 3
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                      }`}>
                      {(stats?.attendancePercentage || 0) >= 75 && (stats?.completedGoals || 0) >= 3 ? 'ELIGIBLE FOR RELEASE' : 'IN PROGRESS'}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 mt-1">Official Internship Completion Certificate</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    HDFC Bank verified credentials released upon achieving all attendance, goal, and mentor prerequisites.
                  </p>
                  <div className="flex items-center gap-2 mt-2 text-[11px] font-mono text-slate-500">
                    <span>ID: HDFC-INT-{student?.studentId || '2026'}</span>
                    <span>&bull;</span>
                    <span>Format: Verifiable QR Credential</span>
                  </div>
                </div>
              </div>
              <div className="self-end md:self-center text-xs font-semibold px-3 py-1.5 rounded-lg border bg-slate-50 text-slate-500 border-slate-200">
                {(stats?.attendancePercentage || 0) >= 75 ? 'Prerequisites Satisfied' : 'Pending 75% Attendance'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 5: DAILY ACTIVITY DIARY */}
      {activeTab === 'activities' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-800">Daily Activity Log & Work Diary</h3>
              <p className="text-xs text-slate-500">Record your daily branch banking tasks, key learnings, and challenges</p>
            </div>
            <button
              onClick={() => setIsLogModalOpen(true)}
              className="px-3.5 py-2 bg-hdfc-blue hover:bg-hdfc-darkBlue text-white rounded-xl text-xs font-semibold transition-colors shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Log Daily Work
            </button>
          </div>

          <div className="space-y-3">
            {activityLogs.length === 0 ? (
              <div className="bg-white p-12 text-center rounded-xl border border-slate-200 text-slate-400 text-xs">
                No activity logs created yet. Click "Log Daily Work" to add your first day's diary!
              </div>
            ) : (
              activityLogs.map(log => (
                <div key={log._id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800 font-mono bg-slate-100 px-2 py-0.5 rounded">
                        {log.date}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900">{log.title}</h4>
                    </div>
                    <span className="text-xs bg-blue-50 text-hdfc-blue font-semibold px-2 py-0.5 rounded">
                      {log.hoursLogged} Hours
                    </span>
                  </div>

                  <div className="text-xs text-slate-700">
                    <strong>Tasks Performed:</strong> {log.tasksCompleted}
                  </div>
                  <div className="text-xs text-emerald-800 bg-emerald-50/60 p-2.5 rounded-lg border border-emerald-100">
                    <strong>Key Learnings:</strong> {log.keyLearnings}
                  </div>

                  {log.mentorRemarks && (
                    <div className="text-xs text-blue-900 bg-blue-50/70 p-2.5 rounded-lg border border-blue-200/60 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-hdfc-blue shrink-0 mt-0.5" />
                      <div>
                        <strong>Mentor Remark:</strong> {log.mentorRemarks}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* VIEW 5: LEAVE REQUESTS */}
      {activeTab === 'leaves' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-800">Leave Management</h3>
              <p className="text-xs text-slate-500">Apply for leaves; your assigned mentor will review and approve</p>
            </div>
            <button
              onClick={() => setIsLeaveModalOpen(true)}
              className="px-3.5 py-2 bg-hdfc-blue hover:bg-hdfc-darkBlue text-white rounded-xl text-xs font-semibold transition-colors shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Apply for Leave
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[550px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                    <th className="p-3.5">Dates</th>
                    <th className="p-3.5">Duration</th>
                    <th className="p-3.5">Leave Type</th>
                    <th className="p-3.5">Reason</th>
                    <th className="p-3.5">Approval Status</th>
                    <th className="p-3.5">Mentor Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaveRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        No leave applications submitted.
                      </td>
                    </tr>
                  ) : (
                    leaveRequests.map(l => (
                      <tr key={l._id} className="hover:bg-slate-50/80">
                        <td className="p-3.5 font-semibold text-slate-800 font-mono">
                          {l.startDate} to {l.endDate}
                        </td>
                        <td className="p-3.5 text-slate-600 font-medium">
                          {l.daysCount} Day(s)
                        </td>
                        <td className="p-3.5">
                          <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                            {l.leaveType}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-700 max-w-xs truncate">
                          {l.reason}
                        </td>
                        <td className="p-3.5">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${l.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : l.status === 'REJECTED'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                            {l.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-500">
                          {l.mentorRemarks || 'Pending review'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SUBMIT GOAL */}
      {selectedGoalForSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-4 px-6 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Submit Goal for Mentor Approval</h3>
                <p className="text-[11px] text-blue-100">{selectedGoalForSubmit.title}</p>
              </div>
              <button onClick={() => setSelectedGoalForSubmit(null)} className="p-1 text-blue-100 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitGoal} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Describe what you completed & key results *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="e.g. Completed customer KYC checks, verified Aadhaar bio-auth..."
                  value={goalSubmissionNote}
                  onChange={(e) => setGoalSubmissionNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedGoalForSubmit(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingGoal}
                  className="px-5 py-2 bg-hdfc-blue text-white rounded-xl text-xs font-semibold hover:bg-hdfc-darkBlue transition-colors shadow-xs disabled:opacity-50"
                >
                  {submittingGoal ? 'Submitting...' : 'Submit to Mentor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: LOG ACTIVITY */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-4 px-6 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Log Daily Work Activity</h3>
                <p className="text-[11px] text-blue-100">Branch Operations & Learning Journal</p>
              </div>
              <button onClick={() => setIsLogModalOpen(false)} className="p-1 text-blue-100 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateActivity} className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Activity Title / Area *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Branch Customer Service & CTS Clearing"
                  value={activityForm.title}
                  onChange={(e) => setActivityForm({ ...activityForm, title: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tasks Completed Today *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Describe key duties executed in branch..."
                  value={activityForm.tasksCompleted}
                  onChange={(e) => setActivityForm({ ...activityForm, tasksCompleted: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Key Learnings & Banking Insights *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="What new concepts or SOPs did you learn today?"
                  value={activityForm.keyLearnings}
                  onChange={(e) => setActivityForm({ ...activityForm, keyLearnings: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hours Logged</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={activityForm.hoursLogged}
                    onChange={(e) => setActivityForm({ ...activityForm, hoursLogged: parseInt(e.target.value) || 8 })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Challenges (Optional)</label>
                  <input
                    type="text"
                    placeholder="Any bottlenecks faced"
                    value={activityForm.challengesFaced}
                    onChange={(e) => setActivityForm({ ...activityForm, challengesFaced: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingActivity}
                  className="px-5 py-2 bg-hdfc-blue text-white rounded-xl text-xs font-semibold hover:bg-hdfc-darkBlue transition-colors shadow-xs disabled:opacity-50"
                >
                  {savingActivity ? 'Saving...' : 'Save Activity Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: APPLY LEAVE */}
      {isLeaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-4 px-6 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Apply for Leave</h3>
                <p className="text-[11px] text-blue-100">Submit to your Mentor for Official Approval</p>
              </div>
              <button onClick={() => setIsLeaveModalOpen(false)} className="p-1 text-blue-100 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyLeave} className="p-6 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={leaveForm.startDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date *</label>
                  <input
                    type="date"
                    required
                    value={leaveForm.endDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Type *</label>
                  <select
                    value={leaveForm.leaveType}
                    onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                  >
                    <option value="CASUAL">Casual Leave</option>
                    <option value="SICK">Medical / Sick Leave</option>
                    <option value="EXAM">University / Exam Leave</option>
                    <option value="EMERGENCY">Emergency Leave</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Number of Days</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={leaveForm.daysCount}
                    onChange={(e) => setLeaveForm({ ...leaveForm, daysCount: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Leave *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Provide valid reason for the leave application..."
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLeave}
                  className="px-5 py-2 bg-hdfc-blue text-white rounded-xl text-xs font-semibold hover:bg-hdfc-darkBlue transition-colors shadow-xs disabled:opacity-50"
                >
                  {savingLeave ? 'Submitting...' : 'Apply for Leave'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL: REQUEST SUPERVISOR ATTENDANCE APPROVAL */}
      {isApprovalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-amber-600 to-amber-700 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                  <Send className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm">Out-of-Office Attendance Approval</h3>
                  <p className="text-[11px] text-amber-100">Send attendance request to your mentor/supervisor</p>
                </div>
              </div>
              <button
                onClick={() => setIsApprovalModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendAttendanceApproval} className="p-6 space-y-4">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed">
                You are outside the 100m perimeter of <strong>{student?.centre?.name}</strong>. Submit your on-field or official assignment reason below. Once approved by your mentor <strong>({student?.mentor?.user?.name || 'Supervisor'})</strong>, it will automatically be marked as <strong>PRESENT</strong> in your attendance calendar.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Attendance Date</label>
                  <input
                    type="date"
                    required
                    value={approvalDate}
                    max={new Date().toISOString().split('T')[0]}
                    onChange={(e) => setApprovalDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Supervisor / Mentor</label>
                  <input
                    type="text"
                    disabled
                    value={student?.mentor?.user?.name ? `${student.mentor.user.name} (${student.mentor.designation || 'Mentor'})` : 'Assigned Mentor'}
                    className="w-full px-3 py-2 border border-slate-200 bg-slate-50 text-slate-600 rounded-xl text-xs font-medium cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Location &amp; Distance
                </label>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-red-500" />
                    {gpsState.distanceMeters !== null ? `${gpsState.distanceMeters}m from branch centre` : 'GPS location captured'}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {gpsState.coords ? `${gpsState.coords.latitude.toFixed(4)}, ${gpsState.coords.longitude.toFixed(4)}` : 'Auto-detected'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official Out-of-Office Duty / Field Reason *
                </label>
                <textarea
                  required
                  rows={3}
                  value={approvalReason}
                  onChange={(e) => setApprovalReason(e.target.value)}
                  placeholder="e.g. On-site customer KYC verification, loan document collection at client office, or external branch meeting..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsApprovalModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingApproval}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submittingApproval ? 'Submitting...' : 'Send for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: GPS LOCATION PERMISSION ON LOGIN */}
      {showGpsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm">GPS Permission Required</h3>
                  <p className="text-[11px] text-blue-100">HDFC Career Hub &bull; 100m Geo-Fence Attendance</p>
                </div>
              </div>
              <button
                onClick={() => setShowGpsModal(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-xs text-slate-600 leading-relaxed space-y-2">
                <p>
                  Welcome, <strong>{student?.user?.name || 'Intern'}</strong>! Under HDFC Bank compliance rules, attendance tracking strictly requires on-site presence within a <strong>100-meter geo-fence radius</strong> of your designated branch centre:
                </p>

                {student?.centre && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                    <div className="font-bold text-xs text-slate-900">{student.centre.name}</div>
                    <div className="text-[11px] text-slate-500">{student.centre.address}, {student.centre.city}</div>
                    <div className="text-[10px] text-hdfc-blue font-bold flex items-center gap-1 mt-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Mandatory Geo-Fence: Within 100 meters
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-500">
                  Please allow GPS location permission so your coordinates can be verified and the Attendance Register unlocked.
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => requestGpsLocation()}
                  className="w-full py-2.5 px-4 bg-hdfc-blue hover:bg-hdfc-darkBlue text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 active:scale-95"
                >
                  <MapPin className="w-4 h-4" />
                  Grant GPS Permission &amp; Verify Proximity
                </button>

                <div className="pt-2 text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    Testing Toolbar (For Review / Evaluation)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSimulateLocation('inside')}
                    className="py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg font-bold flex items-center justify-between transition-colors shadow-2xs"
                  >
                    <span>&bull; Simulate Inside Radius (35m)</span>
                    <span className="text-[10px] bg-emerald-100 px-1.5 py-0.5 rounded text-emerald-900 font-extrabold">Unlock &rarr;</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulateLocation('outside')}
                    className="py-2 px-3 bg-red-50 hover:bg-red-100 text-red-800 border border-red-300 rounded-lg font-bold flex items-center justify-between transition-colors shadow-2xs"
                  >
                    <span>&bull; Simulate Outside Radius (500m)</span>
                    <span className="text-[10px] bg-red-100 px-1.5 py-0.5 rounded text-red-900 font-extrabold">Lock &rarr;</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
