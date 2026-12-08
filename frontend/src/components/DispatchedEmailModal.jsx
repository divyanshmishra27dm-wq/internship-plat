import React from 'react';
import { X, Mail, Calendar, User, CheckCircle2 } from 'lucide-react';

export default function DispatchedEmailModal({ isOpen, onClose, email }) {
  if (!isOpen || !email) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-4 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-white" />
            <div>
              <h3 className="font-bold text-sm">Official Email Dispatch Notification</h3>
              <p className="text-[11px] text-blue-100">HDFC Bank Career Hub &bull; Audit Record</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Email Meta bar */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 text-xs text-slate-600 space-y-1 shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <strong className="text-slate-800">To:</strong> {email.recipientName} &lt;{email.recipientEmail}&gt;
            </div>
            <div className="flex items-center gap-1 text-[11px] text-slate-500">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {new Date(email.sentAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
            </div>
          </div>
          <div>
            <strong className="text-slate-800">Subject:</strong> {email.subject}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              DELIVERY STATUS: {email.status || 'SENT'}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              Candidates Collated: {email.studentCount || (email.studentListSummary?.length || 0)}
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-100/60">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6">
            <div
              dangerouslySetInnerHTML={{ __html: email.contentHtml }}
              className="prose prose-sm max-w-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
          >
            Close Email Preview
          </button>
        </div>
      </div>
    </div>
  );
}
