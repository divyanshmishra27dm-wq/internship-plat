import React, { useEffect, useState } from 'react';
import { Headphones, AlertTriangle, MessageSquareText, Star, Send, CheckCircle2, Clock, Mail } from 'lucide-react';
import { api } from '../api';

const categories = [
  { value: 'CUSTOMER_SERVICE', label: 'Customer Service', icon: Headphones },
  { value: 'RAISE_ISSUE', label: 'Raise an Issue', icon: AlertTriangle },
  { value: 'COMPLAINT', label: 'Register a Complaint', icon: MessageSquareText },
  { value: 'FEEDBACK', label: 'General Feedback', icon: Mail },
  { value: 'MENTOR_RATING', label: 'Rate My Mentor', icon: Star },
  { value: 'TECHNICAL', label: 'Technical Problem', icon: AlertTriangle },
  { value: 'OTHER', label: 'Other', icon: MessageSquareText },
];

export default function GrievanceView({ currentUser }) {
  const [category, setCategory] = useState('CUSTOMER_SERVICE');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [rating, setRating] = useState(5);
  const [mentorName, setMentorName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const [assignedMentorName, setAssignedMentorName] = useState('');

  const loadHistory = async () => {
    try {
      const res = await api.getGrievances();
      setHistory(res.grievances || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadHistory();
    api.getStudentDashboard()
      .then(res => {
        const mentor = res?.student?.mentor;
        const name = mentor?.user?.name || mentor?.name || '';
        setAssignedMentorName(name);
        setMentorName(name);
      })
      .catch(err => console.error('Failed to load assigned mentor:', err));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.submitGrievance({
        category,
        subject,
        description,
        priority,
        mentorRating: category === 'MENTOR_RATING' ? rating : undefined,
        mentorName: category === 'MENTOR_RATING' ? assignedMentorName : undefined,
      });
      setSuccess(res.message);
      setSubject('');
      setDescription('');
      setMentorName('');
      setRating(5);
      loadHistory();
    } catch (err) {
      setError(err.message || 'Unable to submit your request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[1500px] mx-auto space-y-3 pb-4">
      <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue rounded-xl px-4 py-3 text-white shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center"><Headphones className="w-5 h-5 text-amber-300" /></div>
          <div><h1 className="text-base font-extrabold">Grievance & Feedback</h1><p className="text-[11px] text-blue-100">Send issues, complaints or feedback to hdfchelpdesk@niit.com</p></div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px] gap-3 items-start">
        <form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-sm space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">What can we help you with?</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
              {categories.map(({ value, label, icon: Icon }) => (
                <button type="button" key={value} onClick={() => setCategory(value)} className={`min-h-[64px] xl:min-h-[72px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center text-center transition-all ${category === value ? 'border-hdfc-blue bg-blue-50 text-hdfc-blue' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                  <Icon className="w-4 h-4 mb-1" /><span className="block text-[10px] sm:text-[11px] font-bold">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {category === 'MENTOR_RATING' && (
            <div className="grid sm:grid-cols-2 gap-3 p-3 bg-amber-50 border border-amber-100 rounded-xl">
              <div><label className="block text-[11px] font-bold text-slate-700 mb-1">Your assigned mentor</label><input value={assignedMentorName || 'No mentor assigned'} readOnly className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 outline-none cursor-not-allowed" /></div>
              <div><label className="block text-[11px] font-bold text-slate-700 mb-1">Rating</label><div className="flex gap-1 py-1">{[1,2,3,4,5].map(n => <button type="button" key={n} onClick={() => setRating(n)} className="p-1"><Star className={`w-6 h-6 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} /></button>)}</div></div>
            </div>
          )}

          <div className="grid sm:grid-cols-[minmax(0,1fr)_150px] gap-3">
            <div><label className="block text-[11px] font-bold text-slate-700 mb-1">Subject *</label><input required maxLength={150} value={subject} onChange={e => setSubject(e.target.value)} placeholder="Brief summary" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-xs outline-none focus:border-hdfc-blue" /></div>
            <div><label className="block text-[11px] font-bold text-slate-700 mb-1">Priority</label><select value={priority} onChange={e => setPriority(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-xs outline-none focus:border-hdfc-blue"><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>URGENT</option></select></div>
          </div>
          <div><label className="block text-[11px] font-bold text-slate-700 mb-1">Details *</label><textarea required maxLength={3000} rows={5} value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the issue, complaint or feedback in detail..." className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-xs outline-none min-h-[116px] xl:min-h-[150px] resize-none focus:border-hdfc-blue" /></div>

          {success && <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700"><CheckCircle2 className="w-4 h-4 shrink-0" />{success}</div>}
          {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}

          <button disabled={submitting} className="w-full sm:w-auto px-5 py-2.5 bg-hdfc-blue hover:bg-hdfc-darkBlue disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2"><Send className="w-4 h-4" />{submitting ? 'Submitting...' : 'Submit to Helpdesk'}</button>
        </form>

        <aside className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-sm h-fit lg:sticky lg:top-0">
          <h2 className="text-xs font-extrabold text-slate-800 mb-3">Recent Submissions</h2>
          {history.length === 0 ? <p className="text-[11px] text-slate-400 py-6 text-center">No submissions yet</p> : <div className="space-y-2 max-h-[calc(100vh-220px)] overflow-y-auto pr-1">{history.map(item => (
            <div key={item._id} className="border border-slate-200 rounded-xl p-3"><div className="flex items-start justify-between gap-2"><p className="text-[11px] font-bold text-slate-800 line-clamp-2">{item.subject}</p><Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" /></div><p className="text-[9px] text-slate-400 mt-1">{item.category.replaceAll('_',' ')} · {new Date(item.createdAt).toLocaleDateString()}</p><span className={`inline-block mt-2 px-1.5 py-0.5 rounded text-[9px] font-bold ${item.status === 'SENT' ? 'bg-emerald-100 text-emerald-700' : item.status === 'FAILED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{item.status}</span></div>
          ))}</div>}
        </aside>
      </div>
    </div>
  );
}
