import React, { useState } from 'react';
import { X, UserPlus, AlertCircle, MapPin } from 'lucide-react';

export default function AddMentorModal({ isOpen, onClose, onCreated }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    employeeCode: '',
    department: 'EV & Powertrain Systems',
    designation: 'Senior Technical Trainer',
    location: '',
    bio: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      await onCreated(formData);
      setFormData({
        name: '',
        email: '',
        phone: '',
        employeeCode: '',
        department: 'EV & Powertrain Systems',
        designation: 'Senior Technical Trainer',
        location: '',
        bio: ''
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to add trainer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto max-h-[90vh] flex flex-col">
        <div className="bg-gradient-to-r from-tvs-blue to-tvs-darkBlue text-white p-4 px-5 sm:px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-white" />
            <div>
              <h3 className="font-bold text-sm">Add New TVS Trainer</h3>
              <p className="text-[11px] text-blue-100">Add Trainer &amp; Base Location to Master Data</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Suresh Deshmukh"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Employee ID *</label>
              <input
                type="text"
                required
                placeholder="e.g. TVS-TRN-105"
                value={formData.employeeCode}
                onChange={(e) => setFormData({ ...formData, employeeCode: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Official Email *</label>
              <input
                type="email"
                required
                placeholder="trainer@tvsmotor.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
              <input
                type="text"
                placeholder="+91 98200 12345"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
              <select
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none bg-white"
              >
                <option value="EV & Powertrain Systems">EV &amp; Powertrain Systems</option>
                <option value="Vehicle Service & Diagnostics">Vehicle Service &amp; Diagnostics</option>
                <option value="Sales & Dealership Operations">Sales &amp; Dealership Operations</option>
                <option value="Quality & Manufacturing">Quality &amp; Manufacturing</option>
                <option value="Customer Experience & Soft Skills">Customer Experience &amp; Soft Skills</option>
                <option value="Parts & Logistics">Parts &amp; Logistics</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Designation *</label>
              <input
                type="text"
                required
                placeholder="e.g. Senior Technical Trainer"
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Trainer Location *</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-tvs-red absolute left-3 top-2.5" />
              <input
                type="text"
                required
                placeholder="e.g. Chennai, Tamil Nadu"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Bio / Specialization (Optional)</label>
            <textarea
              rows={2}
              placeholder="e.g. EV powertrain diagnostics, dealership technician coaching..."
              value={formData.bio}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue outline-none"
            />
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
              disabled={loading}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-tvs-blue hover:bg-tvs-darkBlue text-white shadow-sm disabled:opacity-50"
            >
              {loading ? 'Adding...' : 'Add Trainer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
