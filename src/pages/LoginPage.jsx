import React, { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { Landmark, ShieldCheck, Lock, BarChart3, CheckCircle2, Mail, User as UserIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/formatters';

export default function LoginPage() {
  const { loginWithGoogleCredential, loginWithEmail, registerWithEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('register'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authenticating, setAuthenticating] = useState(false);

  const googleEnabled = import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true';
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const isGoogleConfigured = Boolean(googleEnabled && clientId && !clientId.startsWith('your-'));

  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse?.credential) {
      showToast('Google sign-in did not return a valid credential', 'error');
      return;
    }
    setAuthenticating(true);
    try {
      await loginWithGoogleCredential(credentialResponse.credential);
      showToast('Signed in with Google successfully!');
      navigate('/dashboard');
    } catch (err) {
      showToast(getErrorMessage(err, 'Google authentication failed'), 'error');
    } finally {
      setAuthenticating(false);
    }
  };

  const handleLocalSubmit = async (e) => {
    e.preventDefault();
    setAuthenticating(true);
    try {
      if (mode === 'register') {
        await registerWithEmail(fullName, email, password);
        showToast('Account created! Welcome to FinLedger.');
      } else {
        await loginWithEmail(email, password);
        showToast('Signed in successfully!');
      }
      navigate('/dashboard');
    } catch (err) {
      showToast(getErrorMessage(err, 'Authentication failed'), 'error');
    } finally {
      setAuthenticating(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-950 p-4">
      <div className="max-w-4xl w-full grid md:grid-cols-2 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden border border-slate-200/20">
        {/* Left Brand Panel */}
        <div className="p-8 sm:p-10 bg-emerald-700 text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">FinLedger</h1>
                <p className="text-xs text-emerald-100">Finance & Loan Management</p>
              </div>
            </div>

            <h2 className="mt-8 text-2xl sm:text-3xl font-extrabold leading-tight">
              Manage Customers, Interest & Collections in One Place.
            </h2>
            <p className="mt-3 text-sm text-emerald-100 leading-relaxed">
              Every user account maintains its own completely isolated PostgreSQL ledger, borrower profiles, and attendance-style collection register.
            </p>
          </div>

          <div className="mt-8 space-y-3 text-sm text-emerald-50">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-200" />
              <span>Strict user-level data isolation in PostgreSQL</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 shrink-0 text-emerald-200" />
              <span>Decimal-precision balances & immutable audit history</span>
            </div>
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-4 h-4 shrink-0 text-emerald-200" />
              <span>Weekly/Monthly registers with PDF & Excel exports</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In / Create Account Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 mb-6">
            <div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                {mode === 'register' ? 'Create Finance Account' : 'Sign in to your account'}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {mode === 'register'
                  ? 'Register a new account to explore all features immediately.'
                  : 'Sign in with your registered email and password.'}
              </p>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-5">
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleLocalSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name *</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Santhosh Kumar"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={authenticating}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              {authenticating
                ? 'Please wait...'
                : mode === 'register'
                ? 'Create Account & Explore'
                : 'Sign In to Dashboard'}
            </button>
          </form>

          {isGoogleConfigured && (
            <div className="mt-5">
              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                <span className="flex-shrink mx-3 text-xs text-slate-400">OR</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
              </div>
              <div className="mt-2 flex justify-center">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => showToast('Google Sign-In popup failed or was cancelled', 'error')}
                  theme="outline"
                  size="large"
                  width="320"
                  text="continue_with"
                />
              </div>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Private JWT session tokens with automatic refresh</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Google OAuth 2.0 can be re-enabled anytime via .env</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
