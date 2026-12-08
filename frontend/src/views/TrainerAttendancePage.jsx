import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../api';
import {
  ArrowLeft, MapPin, Camera, Smartphone, CheckCircle2, AlertTriangle,
  Play, Check, Loader2, RefreshCw, Clock, UserCheck, ShieldCheck
} from 'lucide-react';

const MAX_GEOFENCE_RADIUS_METERS = 50;

const formatYMD = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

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

const compressImageToDataUrl = (sourceCanvasOrImg, maxWidth = 640, quality = 0.78) => {
  const w = sourceCanvasOrImg.videoWidth || sourceCanvasOrImg.naturalWidth || sourceCanvasOrImg.width;
  const h = sourceCanvasOrImg.videoHeight || sourceCanvasOrImg.naturalHeight || sourceCanvasOrImg.height;
  const scale = w > maxWidth ? maxWidth / w : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sourceCanvasOrImg, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
};

export default function TrainerAttendancePage({ currentUser, initialBookingId = null, onBackToCalendar }) {
  const [bookings, setBookings] = useState([]);
  const [selectedId, setSelectedId] = useState(initialBookingId || '');
  const [loading, setLoading] = useState(true);

  // Location state
  const [geoLocation, setGeoLocation] = useState(null);
  const [capturingGeo, setCapturingGeo] = useState(false);
  const [geoError, setGeoError] = useState('');

  // Camera / Selfie state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [selfieDataUrl, setSelfieDataUrl] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // Action state
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [successModal, setSuccessModal] = useState('');

  const todayYMD = formatYMD(new Date());

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getBookings();
      const acceptedToday = (res.bookings || []).filter((b) => {
        if (b.status !== 'ACCEPTED') return false;
        const endD = b.endDate || b.date;
        return todayYMD >= b.date && todayYMD <= endD;
      });
      setBookings(acceptedToday);

      if (initialBookingId && acceptedToday.some((b) => b._id === initialBookingId)) {
        setSelectedId(initialBookingId);
      } else if (!selectedId || !acceptedToday.some((b) => b._id === selectedId)) {
        setSelectedId(acceptedToday[0]?._id || '');
      }
    } catch (err) {
      console.error('Failed to load accepted sessions:', err);
    } finally {
      setLoading(false);
    }
  }, [initialBookingId, selectedId, todayYMD]);

  useEffect(() => {
    fetchBookings();
    const handleRefresh = () => fetchBookings();
    window.addEventListener('tvs-bookings-updated', handleRefresh);
    return () => window.removeEventListener('tvs-bookings-updated', handleRefresh);
  }, [fetchBookings]);

  const selectedBooking = bookings.find((b) => b._id === selectedId) || null;

  // Reset transient geo/selfie when switching sessions
  useEffect(() => {
    setGeoError('');
    setCameraError('');
    setActionError('');
    stopCamera();
    if (selectedBooking?.attendanceLocation?.latitude) {
      setGeoLocation(selectedBooking.attendanceLocation);
    } else {
      setGeoLocation(null);
    }
    setSelfieDataUrl(selectedBooking?.attendanceSelfie || '');
  }, [selectedId, selectedBooking?.attendanceMarked]);

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser or device.');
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
          setGeoError('Location permission denied. Please allow location access in your browser/system settings.');
        } else if (err.code === 2) {
          setGeoError('Location unavailable. Ensure GPS/Wi-Fi location services are turned on.');
        } else {
          setGeoError('Timed out capturing location. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleOpenLiveCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera is not supported here. Please use "Use phone camera" instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      setCameraError('Could not access live camera. Please grant camera permission or use "Use phone camera".');
    }
  };

  const handleCaptureLiveSelfie = () => {
    if (!videoRef.current) return;
    const dataUrl = compressImageToDataUrl(videoRef.current, 640, 0.78);
    setSelfieDataUrl(dataUrl);
    stopCamera();
  };

  const handlePhoneCameraFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const dataUrl = compressImageToDataUrl(img, 640, 0.78);
        setSelfieDataUrl(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const isSessionToday = selectedBooking?.date === todayYMD;
  const distanceFromCentre =
    geoLocation && selectedBooking?.centre
      ? getDistanceMeters(
          geoLocation.latitude,
          geoLocation.longitude,
          selectedBooking.centre.latitude,
          selectedBooking.centre.longitude
        )
      : null;
  const isWithin50m = distanceFromCentre !== null && distanceFromCentre <= MAX_GEOFENCE_RADIUS_METERS;

  const handleMarkAttendance = async () => {
    if (!selectedBooking || !geoLocation || !selfieDataUrl) return;
    try {
      setSubmitting(true);
      setActionError('');
      await api.markBookingAttendance(selectedBooking._id, {
        ...geoLocation,
        selfieDataUrl,
      });
      await fetchBookings();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
      setSuccessModal('Location matched & selfie verified. Attendance marked successfully!');
    } catch (err) {
      setActionError(err.message || 'Failed to mark attendance');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartSession = async () => {
    if (!selectedBooking) return;
    try {
      setSubmitting(true);
      setActionError('');
      await api.startBookingSession(selectedBooking._id);
      await fetchBookings();
      window.dispatchEvent(new CustomEvent('tvs-bookings-updated'));
      setSuccessModal('Training session started! Admin has been notified.');
    } catch (err) {
      setActionError(err.message || 'Failed to start session');
    } finally {
      setSubmitting(false);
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
    <div className="max-w-3xl mx-auto w-full space-y-4 pb-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-tvs-blue to-tvs-darkBlue text-white rounded-2xl p-4 sm:p-5 shadow-sm border-b-4 border-tvs-red">
        <div className="flex items-center justify-between gap-3">
          <div>
            {onBackToCalendar && (
              <button
                type="button"
                onClick={onBackToCalendar}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-100 hover:text-white mb-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Calendar
              </button>
            )}
            <h1 className="text-base sm:text-lg font-extrabold">TVS Motor &middot; Trainer Attendance</h1>
            <p className="text-xs text-blue-100 mt-0.5">
              Mark attendance from the training site (within 50m radius) with a geotagged selfie
            </p>
          </div>
          <button
            type="button"
            onClick={fetchBookings}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {bookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700">No Training Sessions Scheduled for Today ({todayYMD})</p>
          <p className="text-xs text-slate-500">
            Attendance is only available on the exact date of an accepted training session.
          </p>
          {onBackToCalendar && (
            <button
              type="button"
              onClick={onBackToCalendar}
              className="mt-2 px-4 py-2 rounded-xl bg-tvs-blue text-white text-xs font-bold"
            >
              Go to My Calendar
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Session Picker */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2">
            <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              Select Confirmed Training Session
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2.5 text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-tvs-blue"
            >
              {bookings.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.date === todayYMD ? '[TODAY] ' : ''}{b.title} — {b.date} ({b.startTime}–{b.endTime}) @ {b.centre?.city}
                </option>
              ))}
            </select>
          </div>

          {selectedBooking && (
            <>
              {/* Trainer Details (Non-editable, Auto-filled) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-tvs-blue" /> Trainer Details
                  </h2>
                  <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    Auto-filled &amp; Non-editable
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Trainer Name</label>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={currentUser?.name || ''}
                      className="w-full px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 rounded-xl cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Employee ID</label>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={currentUser?.employeeId || 'N/A'}
                      className="w-full px-3 py-2 text-xs font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 rounded-xl cursor-not-allowed"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Training Location</label>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={`${selectedBooking.centre?.name || ''} — ${selectedBooking.centre?.address || ''}, ${selectedBooking.centre?.city || ''}`}
                      className="w-full px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-xl cursor-not-allowed"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Attendance is allowed only on the session day ({selectedBooking.date}) and within a <strong>50m</strong> radius of the training centre.
                    </p>
                  </div>
                </div>
              </div>

              {!isSessionToday && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    This session is scheduled for <strong>{selectedBooking.date}</strong>. Attendance &amp; Start Session are enabled only on the day of the session.
                  </span>
                </div>
              )}

              {/* 1. Check Your Location */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
                <h2 className="text-sm font-extrabold text-slate-900">1. Check your location</h2>

                <button
                  type="button"
                  onClick={handleGetLocation}
                  disabled={capturingGeo || selectedBooking.attendanceMarked}
                  className="w-full py-2.5 px-4 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {capturingGeo ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Checking your location...</>
                  ) : (
                    <><MapPin className="w-4 h-4" /> Get my location</>
                  )}
                </button>

                {geoError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                    {geoError}
                  </div>
                )}

                {!geoLocation ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                    Location not checked yet.
                  </div>
                ) : (
                  <div className={`p-3 rounded-xl border text-xs space-y-1 ${
                    isWithin50m
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}>
                    <div className="flex items-center justify-between font-extrabold">
                      <span className="flex items-center gap-1.5">
                        {isWithin50m ? (
                          <><CheckCircle2 className="w-4 h-4" /> Within 50m radius</>
                        ) : (
                          <><AlertTriangle className="w-4 h-4" /> Outside 50m radius</>
                        )}
                      </span>
                      <span className="font-mono text-[11px]">
                        {geoLocation.latitude.toFixed(5)}, {geoLocation.longitude.toFixed(5)}
                      </span>
                    </div>
                    <div className="text-[11px]">
                      {distanceFromCentre !== null
                        ? isWithin50m
                          ? `Verified: ${distanceFromCentre}m from ${selectedBooking.centre?.name} (Allowed <= 50m).`
                          : `You are ${distanceFromCentre}m away from ${selectedBooking.centre?.name}. You must be within 50m to mark attendance.`
                        : 'Training centre coordinates unavailable.'}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Take a Selfie */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
                <h2 className="text-sm font-extrabold text-slate-900">2. Take a selfie</h2>

                {!selectedBooking.attendanceMarked && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleOpenLiveCamera}
                      className="py-2.5 px-4 rounded-xl border-2 border-tvs-blue text-tvs-blue hover:bg-blue-50 text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <Camera className="w-4 h-4" /> Open live camera
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="py-2.5 px-4 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <Smartphone className="w-4 h-4" /> Use phone camera
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={handlePhoneCameraFile}
                      className="hidden"
                    />
                  </div>
                )}

                <p className="text-[11px] text-slate-500">
                  If the live camera does not open on your iPhone or Android, use &ldquo;Use phone camera&rdquo; to open your device camera app.
                </p>

                {cameraError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                    {cameraError}
                  </div>
                )}

                {/* Live Camera Stream */}
                {cameraOpen && (
                  <div className="space-y-2.5">
                    <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-300 aspect-video max-h-72 mx-auto flex items-center justify-center">
                      <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCaptureLiveSelfie}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        Capture Selfie
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Selfie Preview */}
                {selfieDataUrl && !cameraOpen && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={selfieDataUrl}
                        alt="Trainer Selfie"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-300"
                      />
                      <div>
                        <div className="text-xs font-extrabold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Selfie Captured
                        </div>
                        <div className="text-[11px] text-slate-500">Ready for attendance verification</div>
                      </div>
                    </div>
                    {!selectedBooking.attendanceMarked && (
                      <button
                        type="button"
                        onClick={() => setSelfieDataUrl('')}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100"
                      >
                        Retake
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Mark Attendance & Start Session */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
                <h2 className="text-sm font-extrabold text-slate-900">3. Mark attendance &amp; Start session</h2>

                {actionError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {actionError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={
                      submitting ||
                      selectedBooking.attendanceMarked ||
                      !isSessionToday ||
                      !isWithin50m ||
                      !selfieDataUrl
                    }
                    onClick={handleMarkAttendance}
                    className="py-3 px-4 rounded-xl bg-tvs-blue hover:bg-tvs-darkBlue text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    <Check className="w-4 h-4" />
                    {selectedBooking.attendanceMarked ? 'Attendance Marked ✓' : 'Mark My Attendance'}
                  </button>

                  <button
                    type="button"
                    disabled={
                      submitting ||
                      !isSessionToday ||
                      !selectedBooking.attendanceMarked ||
                      selectedBooking.sessionStarted
                    }
                    onClick={handleStartSession}
                    className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    <Play className="w-4 h-4" />
                    {selectedBooking.sessionStarted ? 'Session Started ✓' : 'Start Session'}
                  </button>
                </div>
              </div>

              {/* Attendance Log */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-2">
                <h2 className="text-sm font-extrabold text-slate-900">Attendance log</h2>
                {!selectedBooking.attendanceMarked ? (
                  <p className="text-xs text-slate-400">No attendance marked yet for this session.</p>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                    <div className="space-y-1 text-xs text-emerald-900">
                      <div className="font-extrabold flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        Checked In at {new Date(selectedBooking.attendanceMarkedAt).toLocaleTimeString([], { hour12: false })}
                      </div>
                      {selectedBooking.attendanceLocation?.latitude && (
                        <div className="font-mono text-[11px]">
                          Geotag: {selectedBooking.attendanceLocation.latitude.toFixed(5)}, {selectedBooking.attendanceLocation.longitude.toFixed(5)} ({selectedBooking.attendanceLocation.distanceMeters}m from centre)
                        </div>
                      )}
                      {selectedBooking.sessionStarted && (
                        <div className="font-bold text-emerald-700">
                          Session Started at {new Date(selectedBooking.sessionStartedAt).toLocaleTimeString([], { hour12: false })}
                        </div>
                      )}
                    </div>
                    {selectedBooking.attendanceSelfie && (
                      <img
                        src={selectedBooking.attendanceSelfie}
                        alt="Verified Selfie"
                        className="w-12 h-12 rounded-lg object-cover border border-emerald-300 shrink-0"
                      />
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* Success Confirmation Popup */}
      {successModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-extrabold text-slate-900">Verified</h3>
            <p className="text-xs text-slate-600">{successModal}</p>
            <button
              type="button"
              onClick={() => setSuccessModal('')}
              className="w-full py-2.5 rounded-xl bg-tvs-blue text-white text-xs font-bold"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
