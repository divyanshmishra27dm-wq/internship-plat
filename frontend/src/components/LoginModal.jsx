import React, { useState } from 'react';
import { api, setAuthToken, setStoredUser } from '../api';
import { Lock, Mail, ShieldCheck, ArrowRight, AlertCircle, Sparkles } from 'lucide-react';

export default function LoginModal({ onLoginSuccess }) {
  const [email, setEmail] = useState('deliveryhead@hdfcbank.com');
  const [password, setPassword] = useState('hdfc@123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e, directEmail) => {
    if (e) e.preventDefault();
    const loginEmail = directEmail || email;
    const loginPass = password || 'hdfc@123';

    try {
      setLoading(true);
      setError('');
      const res = await api.login(loginEmail, loginPass);
      if (res.success) {
        setAuthToken(res.token);
        setStoredUser(res.user);
        onLoginSuccess(res.user);
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        {/* Brand Emblem */}
        <div className="inline-flex items-center gap-2 bg-[#004c8f] text-white px-4 py-2 rounded-xl font-black text-lg tracking-tight shadow-md">
          <span className="w-3.5 h-3.5 bg-[#ed1c24] rounded-xs inline-block"></span>
          HDFC BANK
        </div>
        <h2 className="mt-4 text-2xl font-extrabold text-slate-900 tracking-tight">
          Career Hub &bull; Internship Platform
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Sign in to access your designated role portal
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl rounded-2xl border border-slate-200 sm:px-10">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={(e) => handleLogin(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Official Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-hdfc-blue hover:bg-hdfc-darkBlue text-white font-semibold rounded-xl text-xs transition-colors shadow-xs flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Sign In to Portal'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Accounts Selection */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center mb-3 flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              One-Click Demo Personas
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleLogin(null, 'deliveryhead@hdfcbank.com')}
                className="w-full p-2.5 rounded-xl border border-red-200 bg-red-50/50 hover:bg-red-50 text-left transition-colors flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-red-900">Placement Team (Admin)</div>
                  <div className="text-[10px] text-red-600">deliveryhead@hdfcbank.com &bull; Pools & Allocation</div>
                </div>
                <span className="text-[10px] font-bold text-red-700 bg-white px-2 py-0.5 rounded shadow-2xs">Login</span>
              </button>

              <button
                type="button"
                onClick={() => handleLogin(null, 'rohit.sharma@hdfcbank.com')}
                className="w-full p-2.5 rounded-xl border border-blue-200 bg-blue-50/50 hover:bg-blue-50 text-left transition-colors flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-hdfc-blue">Mentor (Rohit Sharma - VP Branch Banking)</div>
                  <div className="text-[10px] text-blue-600">rohit.sharma@hdfcbank.com &bull; Goals & Leaves Review</div>
                </div>
                <span className="text-[10px] font-bold text-hdfc-blue bg-white px-2 py-0.5 rounded shadow-2xs">Login</span>
              </button>

              <button
                type="button"
                onClick={() => handleLogin(null, 'aarav.mehta@example.com')}
                className="w-full p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-left transition-colors flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-emerald-900">Student (Aarav Mehta - Internship Track)</div>
                  <div className="text-[10px] text-emerald-600">aarav.mehta@example.com &bull; Attendance, Goals, Daily Log</div>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded shadow-2xs">Login</span>
              </button>

              <button
                type="button"
                onClick={() => handleLogin(null, 'ishita.roy@example.com')}
                className="w-full p-2.5 rounded-xl border border-purple-200 bg-purple-50/50 hover:bg-purple-50 text-left transition-colors flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-purple-900">Student (Ishita Roy - Placement Track)</div>
                  <div className="text-[10px] text-purple-600">ishita.roy@example.com &bull; Wealth Advisory (96% Score)</div>
                </div>
                <span className="text-[10px] font-bold text-purple-700 bg-white px-2 py-0.5 rounded shadow-2xs">Login</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-400">
          HDFC Bank Ltd &copy; {new Date().getFullYear()} &bull; Information Security Classified
        </div>
      </div>
    </div>
  );
}
