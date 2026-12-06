import { useEffect, useRef, useState } from 'react';
import { X, LogIn, UserPlus, MailCheck, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

function GoogleLogo() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function AuthModal({ initialMode = 'login', onClose }) {
  const { user, googleClientId, sendOtp, login, register, loginWithGoogle } = useAuth();
  const googleBtnRef = useRef(null);

  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState('details'); // 'details' | 'otp'
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [upgradeGuest, setUpgradeGuest] = useState(Boolean(user?.isGuest));
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;

    let cancelled = false;
    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setError('');
          setSubmitting(true);
          try {
            await loginWithGoogle(response.credential, upgradeGuest);
            onClose();
          } catch (err) {
            setError(err.response?.data?.error || 'Google authentication failed');
          } finally {
            setSubmitting(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        width: 360,
        text: 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
    } else {
      const existingScript = document.querySelector('script[data-gsi-client]');
      const script = existingScript || document.createElement('script');
      if (!existingScript) {
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.setAttribute('data-gsi-client', 'true');
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderGoogleButton);
      return () => {
        cancelled = true;
        script.removeEventListener('load', renderGoogleButton);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [googleClientId, upgradeGuest, loginWithGoogle, onClose]);

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await sendOtp({ email, username });
      setStep('otp');
      setCooldown(30);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send verification code');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register' && step === 'details') {
      await handleSendOtp();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ username, email, password, otp, upgradeGuest });
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-[#202c48] border border-slate-400/20 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-400/15 px-5 py-4">
          <h3 className="text-base font-semibold text-white">
            {mode === 'login' ? 'Sign In to FlowFile' : 'Create Account'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Close auth modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#162036] p-1 border border-slate-400/15">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setStep('details');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setStep('details');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'register' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Register
            </button>
          </div>

          {mode === 'register' && step === 'otp' ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#162036] border border-blue-500/30 p-3.5 flex items-start gap-3">
                <MailCheck className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-300 leading-relaxed">
                  We sent a 6-digit verification code to{' '}
                  <strong className="text-white">{email}</strong>. Enter it below to verify your
                  email.
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Verification Code (OTP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  autoFocus
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2.5 text-center text-lg font-mono tracking-[0.4em] text-white placeholder-slate-600 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    setOtp('');
                    setError('');
                  }}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Edit email
                </button>

                <button
                  type="button"
                  disabled={cooldown > 0 || submitting}
                  onClick={handleSendOtp}
                  className="text-blue-400 hover:underline disabled:text-slate-500 disabled:no-underline"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Your display name"
                    className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              {mode === 'register' && user?.isGuest && (
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={upgradeGuest}
                    onChange={(e) => setUpgradeGuest(e.target.checked)}
                    className="rounded border-slate-400/30 bg-[#162036] text-blue-600"
                  />
                  Keep my current guest files and folders
                </label>
              )}
            </>
          )}

          {error && (
            <p className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : step === 'details'
              ? 'Send Verification Code'
              : 'Verify & Create Account'}
          </button>

          {/* Google Authentication */}
          <div className="pt-2">
            <div className="relative flex items-center justify-center my-2">
              <div className="w-full border-t border-slate-400/15" />
              <span className="bg-[#202c48] px-3 text-[11px] uppercase tracking-wider text-slate-500">
                or
              </span>
            </div>

            {googleClientId ? (
              <div ref={googleBtnRef} className="flex justify-center pt-1 min-h-[42px]" />
            ) : (
              <div className="space-y-1.5 text-center pt-1">
                <button
                  type="button"
                  disabled
                  className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#162036] border border-slate-400/20 py-2.5 text-xs font-medium text-slate-400 opacity-70"
                >
                  <GoogleLogo />
                  Continue with Google
                </button>
                <p className="text-[11px] text-slate-500">
                  Set <code className="text-slate-400">GOOGLE_CLIENT_ID</code> in{' '}
                  <code className="text-slate-400">server/.env</code> to enable Google Sign-In.
                </p>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
