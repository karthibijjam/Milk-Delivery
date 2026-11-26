import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Lock, Mail, User } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LoginScreen: React.FC = () => {
  const { profile, signInWithEmail, signUpWithEmail } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);

    if (mode === 'signin') {
      const res = await signInWithEmail(email, password);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error || 'Unable to sign in');
        return;
      }
      if (fromPath && fromPath !== '/login') {
        navigate(fromPath, { replace: true });
      }
    } else {
      const res = await signUpWithEmail(fullName, email, password);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error || 'Unable to create account');
        return;
      }
      if (res.needsConfirmation) {
        setInfo('Account created! Please check your email to confirm, then sign in.');
        setMode('signin');
        return;
      }
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-200/70 flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-[#F4F8F5] shadow-2xl flex flex-col">
        {/* Top Organic Green Hero */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#14532D] via-[#166534] to-[#15803D] px-6 pt-12 pb-10 rounded-b-[34px] shadow-md text-center">
          <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute -left-10 bottom-0 w-32 h-32 rounded-full bg-emerald-400/10 pointer-events-none" />

          <div className="relative flex flex-col items-center">
            <div className="w-24 h-24 rounded-full bg-[#FCF9EE] p-1 shadow-lg border-2 border-[#D9F99D]/80 overflow-hidden mb-4">
              <img
                src={profile.logoUrl || '/bijjam-farms-logo.jpg'}
                alt={profile.farmName}
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <h1 className="text-[24px] font-extrabold text-white tracking-tight">
              {profile.farmName}
            </h1>
            <p className="text-[11px] font-semibold tracking-widest uppercase text-emerald-100 bg-white/15 px-3 py-1 rounded-full mt-1.5">
              Natural • Pure • Organic
            </p>
            <p className="text-[13px] text-emerald-100/90 mt-3 max-w-[260px]">
              Milk & Dairy Delivery Management Portal
            </p>
          </div>
        </div>

        {/* Auth Card */}
        <div className="flex-1 px-5 -mt-5 pb-8">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-lg space-y-4"
          >
            {/* Mode Toggle */}
            <div className="bg-emerald-50 p-1 rounded-full grid grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setInfo('');
                }}
                className={`py-2 rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-[#15803D] shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                  setInfo('');
                }}
                className={`py-2 rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-[#15803D] shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[12.5px] font-semibold text-rose-600">
                {error}
              </div>
            )}

            {info && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[12.5px] font-semibold text-emerald-700">
                {info}
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter full name"
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-[14px] font-medium text-slate-800 focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@bijjamfarms.com"
                  className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-[14px] font-medium text-slate-800 focus:outline-none focus:border-[#15803D]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-[14px] font-medium text-slate-800 focus:outline-none focus:border-[#15803D]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 disabled:opacity-60 text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-[11.5px] text-slate-400 mt-5">
            {profile.registeredEntityName}
          </p>
        </div>
      </div>
    </div>
  );
};
