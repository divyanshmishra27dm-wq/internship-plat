import React, { useState, useEffect } from 'react';
import { X, Building2, MapPin, Check, Search } from 'lucide-react';

export default function AssignCentresModal({ isOpen, onClose, mentor, centres = [], onSaved }) {
  const [selectedCentres, setSelectedCentres] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (mentor && mentor.centres) {
      setSelectedCentres(mentor.centres.map(c => (typeof c === 'object' ? c._id : c)));
    } else {
      setSelectedCentres([]);
    }
  }, [mentor]);

  if (!isOpen || !mentor) return null;

  const handleToggle = (centreId) => {
    setSelectedCentres(prev =>
      prev.includes(centreId)
        ? prev.filter(id => id !== centreId)
        : [...prev, centreId]
    );
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      await onSaved(mentor._id, { centres: selectedCentres });
      onClose();
    } catch (err) {
      alert(err.message || 'Failed to update centres');
    } finally {
      setLoading(false);
    }
  };

  // Filter centres by place name, city, address, or code
  const filteredCentres = centres.filter(c => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q) ||
      c.state.toLowerCase().includes(q) ||
      c.centreCode.toLowerCase().includes(q) ||
      (c.address && c.address.toLowerCase().includes(q))
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-4 px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-white" />
            <div>
              <h3 className="font-bold text-sm">Assign Mastered Centres to Mentor</h3>
              <p className="text-[11px] text-blue-100">{mentor.user?.name} &bull; {mentor.designation}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600">
            Search the place name where you saved the centre to assign it to <strong>{mentor.user?.name}</strong>. Students assigned to this mentor will automatically inherit this centre.
          </p>

          {/* Place Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search place name (e.g. Nariman, BKC, Connaught, MG Road, Pune)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
              autoFocus
            />
          </div>

          {/* Selected Summary Pill Bar */}
          {selectedCentres.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-slate-500">Selected ({selectedCentres.length}):</span>
              {selectedCentres.map(id => {
                const c = centres.find(item => item._id === id);
                if (!c) return null;
                return (
                  <span
                    key={id}
                    onClick={() => handleToggle(id)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold bg-blue-50 text-hdfc-blue border border-blue-200 px-2 py-0.5 rounded-full cursor-pointer hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors"
                    title="Click to remove"
                  >
                    {c.name} &times;
                  </span>
                );
              })}
            </div>
          )}

          {/* Filtered Centres List */}
          <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
            {filteredCentres.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No centres found matching "{searchQuery}". Master new centres in the "Centres Master & Live Map" tab.
              </div>
            ) : (
              filteredCentres.map(c => {
                const isChecked = selectedCentres.includes(c._id);
                return (
                  <div
                    key={c._id}
                    onClick={() => handleToggle(c._id)}
                    className={`p-3 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isChecked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">{c.name}</span>
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                          {c.centreCode}
                        </span>
                        <span className="text-[10px] text-slate-400">&bull; {c.branchType}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {c.address}, {c.city}, {c.state} &bull; <span className="font-mono text-slate-400">{c.latitude?.toFixed(4)}, {c.longitude?.toFixed(4)}</span>
                      </div>
                    </div>
                    <div className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors shrink-0 ml-3 ${
                      isChecked ? 'bg-hdfc-blue border-hdfc-blue text-white shadow-xs' : 'border-slate-300 bg-white'
                    }`}>
                      {isChecked && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={loading}
              className="px-5 py-2 bg-hdfc-blue text-white rounded-xl text-xs font-semibold hover:bg-hdfc-darkBlue transition-colors shadow-xs disabled:opacity-50"
            >
              {loading ? 'Saving...' : `Save ${selectedCentres.length} Centre Mapping(s)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
