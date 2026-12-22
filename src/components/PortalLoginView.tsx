import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { PortalMode } from '../lib/types';

export type LoginScreenMode = PortalMode | 'chooser';

interface PortalLoginViewProps {
  mode: LoginScreenMode;
  busy: boolean;
  error: string;
  notice?: string;
  canResendVerification?: boolean;
  onSignIn: (mode: PortalMode) => void;
  onEmployeeEmailSignIn?: (email: string, password: string) => void;
  onEmployeeResetPassword?: (email: string) => Promise<void>;
  onResendVerification?: () => Promise<void>;
  onSwitchMode: (mode: LoginScreenMode) => void;
  onBack: () => void;
}

export function PortalLoginView({
  mode,
  busy,
  error,
  notice = '',
  canResendVerification = false,
  onSignIn,
  onEmployeeEmailSignIn,
  onEmployeeResetPassword,
  onResendVerification,
  onSwitchMode,
  onBack,
}: PortalLoginViewProps) {
  const [empEmail, setEmpEmail] = useState('');
  const [empPassword, setEmpPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const [resendBusy, setResendBusy] = useState(false);

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setResetMessage('');
    setResetError('');
    if (!onEmployeeEmailSignIn) return;
    onEmployeeEmailSignIn(empEmail.trim(), empPassword);
  }

  async function handleForgotPassword() {
    setResetMessage('');
    setResetError('');
    const clean = empEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setResetError('Enter your employee email address above first.');
      return;
    }
    if (!onEmployeeResetPassword) return;
    setResetBusy(true);
    try {
      await onEmployeeResetPassword(clean);
      setResetMessage('If an account exists for that email, a password reset link has been sent.');
    } catch {
      setResetError('Could not send reset email right now. Please try again.');
    } finally {
      setResetBusy(false);
    }
  }
  if (mode === 'chooser') {
    return (
      <div className="min-h-dvh bg-[#F5F5F6] text-[#0A0A0C] flex flex-col">
        <header className="bg-white border-b border-zinc-200">
          <div className="max-w-[980px] mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center cursor-pointer"
              aria-label="Evolution Auto Spa"
            >
              <img
                src="/assets/aistudio/Evolution_Auto_Spa_Logo_ce2c629b.png"
                alt="Evolution Auto Spa"
                className="h-9 sm:h-10 w-auto object-contain"
              />
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-medium text-zinc-600 hover:text-[#0A0A0C] hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          </div>
          <div aria-hidden="true" className="h-[2px] w-full bg-[#DC0600]" />
        </header>

        <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-16">
          <div className="w-full max-w-[920px] space-y-8">
            <div className="text-center max-w-xl mx-auto">
              <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-2">
                Evolution Portal Access
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0C]"
                style={{ textWrap: 'balance' }}
              >
                Choose your portal to sign in
              </h1>
              <p className="text-sm text-zinc-600 mt-2.5 leading-relaxed">
                Select Customer Portal to book and track car washes, or Employee Portal to access the modules assigned to your role.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="max-w-xl mx-auto bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs font-medium"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {/* Customer Portal Card */}
              <article className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-7 hover:border-[#DC0600]/45 transition-colors">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#DC0600]/10 text-[#DC0600] flex items-center justify-center">
                    <UserCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#C80600] mb-1">For Vehicle Owners</p>
                    <h2 className="font-display text-2xl font-bold text-[#0A0A0C] tracking-tight">
                      Customer Portal
                    </h2>
                    <p className="text-sm text-zinc-600 mt-2 leading-relaxed">
                      Explore services and INR pricing, manage multiple garages and vehicles, book washes, view GST invoices, and configure alerts.
                    </p>
                  </div>
                  <ul className="space-y-2 text-xs text-zinc-600 pt-1">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#DC0600] shrink-0" />
                      <span>Doorstep &amp; studio wash bookings</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#DC0600] shrink-0" />
                      <span>Multi-garage &amp; vehicle profile setup</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#DC0600] shrink-0" />
                      <span>Live wash status, invoices &amp; monthly plans</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSwitchMode('customer')}
                  className="w-full min-h-[46px] px-4 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-xl transition-colors cursor-pointer"
                >
                  Continue to Customer Login
                </button>
              </article>

              {/* Employee Portal Card */}
              <article className="bg-[#0F0F12] border border-zinc-800 text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-7 hover:border-zinc-700 transition-colors">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#DC0600]/15 text-[#FF6B63] flex items-center justify-center">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#FF6B63] mb-1">For Authorized Staff</p>
                    <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                      Employee Portal
                    </h2>
                    <p className="text-sm text-zinc-300 mt-2 leading-relaxed">
                      Sign in to open only the modules assigned to your role by the Evolution Admin.
                    </p>
                  </div>
                  <ul className="space-y-2 text-xs text-zinc-300 pt-1">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#FF6B63] shrink-0" />
                      <span>Role-based module visibility</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#FF6B63] shrink-0" />
                      <span>Wash queue &amp; job updates (as permitted)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#FF6B63] shrink-0" />
                      <span>Daily schedule &amp; customer lookup</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSwitchMode('employee')}
                  className="w-full min-h-[46px] px-4 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-xl transition-colors cursor-pointer"
                >
                  Continue to Employee Login
                </button>
              </article>
            </div>

            {/* Subtle Dedicated Admin Entry */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2 text-xs text-zinc-500">
              <span>System administrator?</span>
              <button
                type="button"
                onClick={() => onSwitchMode('admin')}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0A0A0C] hover:text-[#C80600] underline underline-offset-4 cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Go to Admin Login</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const isAdminLogin = mode === 'admin';
  const isEmployee = mode === 'employee';
  const isDark = isEmployee || isAdminLogin;

  return (
    <div
      className={`min-h-dvh flex flex-col ${
        isDark ? 'bg-[#09090B] text-white' : 'bg-[#F5F5F6] text-[#0A0A0C]'
      }`}
    >
      <header
        className={`border-b ${
          isDark ? 'bg-[#0F0F12] border-zinc-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="max-w-[980px] mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className={`flex items-center cursor-pointer ${
              isDark ? 'bg-white rounded-lg px-2 py-1' : ''
            }`}
            aria-label="Evolution Auto Spa"
          >
            <img
              src="/assets/aistudio/Evolution_Auto_Spa_Logo_ce2c629b.png"
              alt="Evolution Auto Spa"
              className="h-8 sm:h-9 w-auto object-contain"
            />
          </button>

          <button
            type="button"
            onClick={() => onSwitchMode('chooser')}
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              isDark
                ? 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                : 'text-zinc-600 hover:text-[#0A0A0C] hover:bg-zinc-100'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Portals</span>
          </button>
        </div>
        <div aria-hidden="true" className="h-[2px] w-full bg-[#DC0600]" />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-16">
        <div
          className={`w-full max-w-md rounded-2xl border p-6 sm:p-8 space-y-6 ${
            isAdminLogin
              ? 'bg-[#0F0F12] border-[#DC0600]/45 text-white'
              : isEmployee
                ? 'bg-[#0F0F12] border-zinc-800 text-white'
                : 'bg-white border-zinc-200 text-[#0A0A0C]'
          }`}
        >
          <div className="space-y-3">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                isDark
                  ? 'bg-[#DC0600]/15 text-[#FF6B63]'
                  : 'bg-[#DC0600]/10 text-[#DC0600]'
              }`}
            >
              {isAdminLogin ? (
                <ShieldAlert className="w-6 h-6" />
              ) : isEmployee ? (
                <Briefcase className="w-6 h-6" />
              ) : (
                <UserCheck className="w-6 h-6" />
              )}
            </div>
            <div>
              <p
                className={`text-xs font-semibold mb-1 ${
                  isDark ? 'text-[#FF6B63]' : 'text-[#C80600]'
                }`}
              >
                {isAdminLogin
                  ? 'Restricted Administrator Console'
                  : isEmployee
                    ? 'Staff Operations Access'
                    : 'Vehicle Owner Access'}
              </p>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                {isAdminLogin
                  ? 'Admin Portal Login'
                  : isEmployee
                    ? 'Employee Portal Login'
                    : 'Customer Portal Login'}
              </h1>
              <p
                className={`text-sm mt-2 leading-relaxed ${
                  isDark ? 'text-zinc-300' : 'text-zinc-600'
                }`}
              >
                {isAdminLogin
                  ? 'Sign in with the single authorized Admin Google account to manage employees, roles, module permissions, website content, and system settings.'
                  : isEmployee
                    ? 'Sign in with the email and initial password assigned by the Admin, or continue with your authorized Google account.'
                    : 'Sign in with your Google account to manage your garages, book washes, and track live service updates.'}
              </p>
            </div>
          </div>

          {isAdminLogin && (
            <div className="rounded-xl bg-[#DC0600]/10 border border-[#DC0600]/35 px-4 py-3 text-xs text-red-100 leading-relaxed">
              Separate single-admin access. Customer and employee accounts are blocked from entering this console.
            </div>
          )}

          {notice && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-xs font-medium border ${
                isDark
                  ? 'bg-emerald-950/60 border-emerald-700/80 text-emerald-200'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className={`rounded-xl px-4 py-3 text-xs font-medium border space-y-2 ${
                isDark
                  ? 'bg-red-950/60 border-red-800/80 text-red-200'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <p>{error}</p>
              {canResendVerification && onResendVerification && (
                <button
                  type="button"
                  disabled={resendBusy}
                  onClick={() => {
                    setResendBusy(true);
                    void onResendVerification().finally(() => setResendBusy(false));
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-2 text-red-200 hover:text-white cursor-pointer disabled:opacity-60"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{resendBusy ? 'Sending...' : 'Resend verification email'}</span>
                </button>
              )}
            </div>
          )}

          {isEmployee && onEmployeeEmailSignIn ? (
            <div className="space-y-4">
              <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
                {resetError && (
                  <p className="text-xs text-red-300 bg-red-950/50 border border-red-800/60 rounded-lg px-3 py-2">
                    {resetError}
                  </p>
                )}
                {resetMessage && (
                  <p className="text-xs text-emerald-200 bg-emerald-950/50 border border-emerald-700/60 rounded-lg px-3 py-2">
                    {resetMessage}
                  </p>
                )}

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-300">Work Email</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    placeholder="staff@evolution.in"
                    className="w-full px-3 py-2.5 text-sm text-white bg-zinc-900 border border-zinc-700 rounded-xl placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#DC0600]/35 focus:border-[#DC0600]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-300">Password</span>
                    {onEmployeeResetPassword && (
                      <button
                        type="button"
                        disabled={resetBusy}
                        onClick={() => void handleForgotPassword()}
                        className="text-[11px] font-medium text-[#FF6B63] hover:underline cursor-pointer disabled:opacity-60"
                      >
                        {resetBusy ? 'Sending...' : 'Forgot password?'}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={empPassword}
                      onChange={(e) => setEmpPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-3 pr-10 py-2.5 text-sm text-white bg-zinc-900 border border-zinc-700 rounded-xl placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#DC0600]/35 focus:border-[#DC0600]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[46px] px-4 text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60 bg-[#DC0600] hover:bg-[#B80500] text-white"
                >
                  {busy ? 'Signing in...' : 'Sign In with Email & Password'}
                </button>
              </form>

              <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                <span className="h-px flex-1 bg-zinc-800" />
                <span>or</span>
                <span className="h-px flex-1 bg-zinc-800" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => onSignIn(mode)}
                className="w-full min-h-[44px] px-4 text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60 bg-white/10 hover:bg-white/15 border border-zinc-700 text-white"
              >
                {busy ? 'Signing in...' : 'Continue with Google'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => onSignIn(mode)}
              className="w-full min-h-[46px] px-4 text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60 bg-[#DC0600] hover:bg-[#B80500] text-white"
            >
              {busy
                ? 'Signing in...'
                : isAdminLogin
                  ? 'Sign In as Admin'
                  : isEmployee
                    ? 'Sign In to Employee Portal'
                    : 'Sign In with Google'}
            </button>
          )}

          <div
            className={`pt-4 border-t flex items-center justify-between gap-3 text-xs ${
              isDark ? 'border-zinc-800 text-zinc-400' : 'border-zinc-100 text-zinc-500'
            }`}
          >
            <span>
              {isAdminLogin
                ? 'Looking for staff access?'
                : isEmployee
                  ? 'Need to book a wash?'
                  : 'Work with Evolution?'}
            </span>
            <button
              type="button"
              onClick={() =>
                onSwitchMode(isAdminLogin ? 'employee' : isEmployee ? 'customer' : 'employee')
              }
              className={`font-semibold hover:underline cursor-pointer ${
                isDark ? 'text-[#FF6B63]' : 'text-[#C80600]'
              }`}
            >
              {isAdminLogin
                ? 'Employee Portal'
                : isEmployee
                  ? 'Customer Portal'
                  : 'Employee Portal'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
