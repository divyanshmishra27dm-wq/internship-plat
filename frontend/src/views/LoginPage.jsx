import React, { useState } from 'react';
import { api, setAuthToken, setStoredUser } from '../api';
import { Lock, Mail, ArrowRight, AlertCircle, KeyRound } from 'lucide-react';
import tvsLogo from '../assets/tvs-logo.png';

export default function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('tvs@123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e, directEmail, directPass) => {
    if (e) e.preventDefault();
    const loginEmail = directEmail || email;
    const loginPass = directPass || password;

    if (!loginEmail || !loginPass) {
      setError('Please provide your official email and password.');
      return;
    }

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
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('tvs@123');
  };

  return (
    <div className="relative min-h-screen h-full overflow-y-auto bg-[#eef4fb] flex flex-col items-center justify-start py-5 px-4 sm:justify-center sm:py-10 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-tvs-blue/10 blur-3xl"></div>
        <div className="absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-tvs-red/[0.08] blur-3xl"></div>
      </div>

      <div className="relative sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex h-20 items-center justify-center rounded-2xl border border-white/80 bg-white px-7 shadow-[0_12px_35px_rgba(24,68,140,0.12)] sm:h-24 sm:px-9">
          <img src={tvsLogo} alt="TVS Motor" className="h-12 w-auto object-contain sm:h-14" />
        </div>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-[32px]">
          TVS Training Hub
        </h1>
        <p className="mt-1.5 text-xs font-medium text-slate-500 sm:text-sm">
          Sign in to Admin or Trainer Workspace
        </p>
      </div>

      <div className="relative mt-6 w-full sm:mx-auto sm:max-w-md">
        <div className="rounded-[24px] border border-white bg-white/95 px-5 py-6 shadow-[0_18px_50px_rgba(24,68,140,0.14)] backdrop-blur sm:px-8 sm:py-7">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Official Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  placeholder="e.g. name@tvsmotor.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3 py-3 text-sm text-slate-800 bg-slate-50/80 border border-slate-200 rounded-xl outline-none transition-all placeholder:text-slate-400 focus:bg-white focus:ring-4 focus:ring-tvs-blue/10 focus:border-tvs-blue"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3 py-3 text-sm text-slate-800 bg-slate-50/80 border border-slate-200 rounded-xl outline-none transition-all placeholder:text-slate-400 focus:bg-white focus:ring-4 focus:ring-tvs-blue/10 focus:border-tvs-blue"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-gradient-to-r from-tvs-blue to-[#2563EB] hover:from-tvs-darkBlue hover:to-tvs-blue text-white font-bold rounded-xl text-sm transition-all shadow-[0_8px_18px_rgba(24,68,140,0.24)] flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99]"
            >
              {loading ? 'Authenticating...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Authorized Test Credentials Assistance */}
          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-tvs-blue" />
              Demo Accounts (Password: tvs@123)
            </div>

            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => handleFillDemo('admin1@tvsmotor.com')}
                className="w-full p-2.5 rounded-xl border border-red-200 bg-red-50/40 hover:bg-red-50 text-left transition-all flex items-center justify-between active:scale-[0.99]"
              >
                <div>
                  <div className="font-bold text-red-900">Admin 1 (Placement Head - Rajesh Verma)</div>
                  <div className="text-[10px] text-red-600 font-mono">admin1@tvsmotor.com</div>
                </div>
                <span className="text-[10px] font-semibold text-red-700 bg-white px-2 py-0.5 rounded shadow-2xs">Fill</span>
              </button>

              <button
                type="button"
                onClick={() => handleFillDemo('admin2@tvsmotor.com')}
                className="w-full p-2.5 rounded-xl border border-rose-200 bg-rose-50/40 hover:bg-rose-50 text-left transition-all flex items-center justify-between active:scale-[0.99]"
              >
                <div>
                  <div className="font-bold text-rose-900">Admin 2 (Placement Head - Sneha Iyer)</div>
                  <div className="text-[10px] text-rose-600 font-mono">admin2@tvsmotor.com</div>
                </div>
                <span className="text-[10px] font-semibold text-rose-700 bg-white px-2 py-0.5 rounded shadow-2xs">Fill</span>
              </button>

              <button
                type="button"
                onClick={() => handleFillDemo('trainer1@tvsmotor.com')}
                className="w-full p-2.5 rounded-xl border border-blue-200 bg-blue-50/40 hover:bg-blue-50 text-left transition-all flex items-center justify-between active:scale-[0.99]"
              >
                <div>
                  <div className="font-bold text-tvs-blue">Trainer 1 (Arvind Krishnan - EV & Powertrain)</div>
                  <div className="text-[10px] text-blue-600 font-mono">trainer1@tvsmotor.com</div>
                </div>
                <span className="text-[10px] font-semibold text-tvs-blue bg-white px-2 py-0.5 rounded shadow-2xs">Fill</span>
              </button>

              <button
                type="button"
                onClick={() => handleFillDemo('trainer2@tvsmotor.com')}
                className="w-full p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50 text-left transition-all flex items-center justify-between active:scale-[0.99]"
              >
                <div>
                  <div className="font-bold text-indigo-900">Trainer 2 (Meera Nair - Service & Diagnostics)</div>
                  <div className="text-[10px] text-indigo-600 font-mono">trainer2@tvsmotor.com</div>
                </div>
                <span className="text-[10px] font-semibold text-indigo-700 bg-white px-2 py-0.5 rounded shadow-2xs">Fill</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-400">
          TVS Motor Company &copy; {new Date().getFullYear()} &bull; Training &amp; Placement Operations
        </div>
      </div>
    </div>
  );
}
