import React, { useState } from 'react';
import { X, UserCheck, Mail, Building, Award, CheckCircle2, AlertCircle, MapPin, Navigation } from 'lucide-react';

export default function AssignMentorModal({ isOpen, onClose, selectedStudents = [], mentors = [], centres = [], onAssigned }) {
  const [selectedMentorId, setSelectedMentorId] = useState('');
  const [selectedCentreId, setSelectedCentreId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dispatchedResult, setDispatchedResult] = useState(null);

  if (!isOpen) return null;

  const selectedMentor = mentors.find(m => m._id === selectedMentorId);

  // Mentor's assigned centres list
  const mentorAssignedCentres = selectedMentor?.centres?.map(c => 
    typeof c === 'object' ? c : centres.find(item => item._id === c)
  ).filter(Boolean) || [];

  // When mentor changes, automatically assign and lock to the mentor's centre!
  const handleMentorChange = (mentorId) => {
    setSelectedMentorId(mentorId);
    const m = mentors.find(item => item._id === mentorId);
    if (m && m.centres && m.centres.length > 0) {
      const primaryCentre = typeof m.centres[0] === 'object' ? m.centres[0]._id : m.centres[0];
      setSelectedCentreId(primaryCentre);
    } else {
      setSelectedCentreId('');
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedMentorId) {
      setError('Please select a Mentor');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const studentIds = selectedStudents.map(s => s._id);
      const res = await onAssigned({
        studentIds,
        mentorId: selectedMentorId,
        centreId: selectedCentreId || undefined
      });

      setDispatchedResult(res);
    } catch (err) {
      setError(err.message || 'Failed to assign mentor');
    } finally {
      setLoading(false);
    }
  };

  const handleFinish = () => {
    setDispatchedResult(null);
    setSelectedMentorId('');
    setSelectedCentreId('');
    onClose();
  };

  const activeCentre = centres.find(c => c._id === selectedCentreId) || mentorAssignedCentres[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-lg">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base">Assign Mentor & Centre</h3>
              <p className="text-xs text-blue-100">
                Candidates inherit the mentor's mastered centre & receive official email notification
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Screen after assignment */}
        {dispatchedResult ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-bold text-slate-800">
              Mentor & Centre Successfully Mapped!
            </h4>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              {dispatchedResult.message || `Mapped ${selectedStudents.length} candidate(s).`}
            </p>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-left max-w-lg mx-auto text-xs space-y-2">
              <div className="flex items-center gap-2 text-hdfc-blue font-bold">
                <Mail className="w-4 h-4 text-hdfc-blue" />
                Notification Dispatched with Candidate Roster:
              </div>
              <div className="text-slate-700">
                <strong>Assigned Mentor:</strong> {selectedMentor?.user?.name} ({selectedMentor?.user?.email})
              </div>
              <div className="text-slate-700">
                <strong>Allocated Centre:</strong> {activeCentre?.name} ({activeCentre?.city}, {activeCentre?.state})
              </div>
              <div className="text-slate-700">
                <strong>Mapped Candidates:</strong> {selectedStudents.map(s => s.user?.name).join(', ')}
              </div>
              <div className="text-slate-500 text-[11px] pt-1">
                Status: <span className="text-emerald-700 font-semibold">ALL STUDENTS MAPPED TO THIS SAME CENTRE & EMAIL DISPATCHED</span>
              </div>
            </div>

            <div className="pt-3">
              <button
                onClick={handleFinish}
                className="px-6 py-2.5 bg-hdfc-blue text-white rounded-xl text-xs font-semibold hover:bg-hdfc-darkBlue transition-colors shadow-sm"
              >
                Done & Return to Pools
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAssign} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            {/* Students Summary */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Selected Candidates ({selectedStudents.length})
              </label>
              <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-slate-50/60 p-1">
                {selectedStudents.map(s => (
                  <div key={s._id} className="p-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">{s.user?.name}</span>
                      <span className="text-slate-400 text-[11px] ml-2 font-mono">({s.studentId})</span>
                      <div className="text-[11px] text-slate-500">{s.courseName}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-bold">
                        {s.courseScore}%
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        s.pool === 'PLACEMENT' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'
                      }`}>
                        {s.pool}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mentor Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Select Mentor <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedMentorId}
                onChange={(e) => handleMentorChange(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
              >
                <option value="">-- Choose Mentor --</option>
                {mentors.map(m => {
                  const capacityLeft = (m.maxCapacity || 10) - (m.currentMenteesCount || 0);
                  const centreNames = m.centres?.map(c => c.name || c).join(', ') || 'No Centre Mapped';
                  return (
                    <option key={m._id} value={m._id}>
                      {m.user?.name} &bull; {m.designation} &bull; Mastered at: {centreNames} (Cap: {capacityLeft} slots left)
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Automatic Same-Centre Allocation Display */}
            {selectedMentor && (
              <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 text-hdfc-blue font-bold">
                  <MapPin className="w-4 h-4 text-hdfc-blue shrink-0" />
                  <span>Automatic Centre Allocation (Inherited from Mentor)</span>
                </div>

                {mentorAssignedCentres.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-slate-600 text-[11px]">
                      The candidate(s) will be automatically allocated to <strong>{selectedMentor.user?.name}</strong>'s mastered branch:
                    </p>
                    
                    {mentorAssignedCentres.length === 1 ? (
                      <div className="p-2.5 bg-white border border-blue-200 rounded-lg shadow-2xs">
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span>{mentorAssignedCentres[0].name}</span>
                          <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                            {mentorAssignedCentres[0].centreCode}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {mentorAssignedCentres[0].address}, {mentorAssignedCentres[0].city}, {mentorAssignedCentres[0].state}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1 font-mono">
                          Exact Coordinates: {mentorAssignedCentres[0].latitude?.toFixed(4)}°N, {mentorAssignedCentres[0].longitude?.toFixed(4)}°E
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Mentor has multiple mastered centres. Select branch for these candidates:
                        </label>
                        <select
                          value={selectedCentreId}
                          onChange={(e) => setSelectedCentreId(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30"
                        >
                          {mentorAssignedCentres.map(c => (
                            <option key={c._id} value={c._id}>
                              {c.name} ({c.city}, {c.state} - {c.centreCode})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-[11px]">
                    <strong>Note:</strong> {selectedMentor.user?.name} has not been assigned a centre yet. You can assign one in the "Mentor Master & Capacity" tab, or choose from master centres below:
                    <select
                      value={selectedCentreId}
                      onChange={(e) => setSelectedCentreId(e.target.value)}
                      className="w-full mt-1.5 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30"
                    >
                      <option value="">-- Choose Mastered Centre --</option>
                      {centres.map(c => (
                        <option key={c._id} value={c._id}>
                          {c.name} ({c.city}, {c.state})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !selectedMentorId}
                className="px-5 py-2 bg-hdfc-blue text-white rounded-xl text-xs font-semibold hover:bg-hdfc-darkBlue transition-colors shadow-sm disabled:opacity-50 flex items-center gap-1.5"
              >
                {loading ? 'Assigning & Emailing...' : 'Assign & Dispatch Email'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
