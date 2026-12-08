import { useState } from 'react';
import { Loader2, MapPin, X } from 'lucide-react';
import type { IndianLocationPreset } from '../../data/indianLocations';
import { loginDirectApi, signupDirectApi, sendOtpApi, verifyOtpApi } from '../../services/api';
import { signOutFirebase } from '../../services/firebaseClient';
import type { BluffUser } from '../../types/bluff';

interface ProfileModalProps {
  isOpen: boolean;
  currentUser: BluffUser | null;
  currentLocation: IndianLocationPreset;
  onAuthSuccess: (user: BluffUser, token?: string) => void;
  onSignOut: () => Promise<void>;
  onRequestLocation: () => void;
  onClose: () => void;
}

export function ProfileModal({
  isOpen,
  currentUser,
  currentLocation,
  onAuthSuccess,
  onSignOut,
  onRequestLocation,
  onClose,
}: ProfileModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [step, setStep] = useState<'details' | 'otp'>('details');
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [loginMobile, setLoginMobile] = useState('');
  const [otp, setOtp] = useState('');
  
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setStep('details');
    setOtp('');
    setError(null);
  };

  async function handleSignupSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    
    const cleanName = name.trim();
    const cleanMobile = mobile.replace(/\D/g, '');
    
    if (cleanName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    
    setIsBusy(true);
    try {
      await sendOtpApi(cleanMobile, 'signup');
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSignupVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    
    if (otp.length !== 6) {
      setError('Please enter the 6-digit OTP.');
      return;
    }
    
    setIsBusy(true);
    try {
      const cleanMobile = mobile.replace(/\D/g, '');
      await verifyOtpApi(cleanMobile, otp);
      const res = await signupDirectApi({ name, email: email || undefined, mobile: cleanMobile });
      onAuthSuccess(res.user, res.token);
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP. Please try again.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleLoginSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    
    const cleanMobile = loginMobile.replace(/\D/g, '');
    
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    
    setIsBusy(true);
    try {
      await sendOtpApi(cleanMobile, 'login');
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleLoginVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    
    if (otp.length !== 6) {
      setError('Please enter the 6-digit OTP.');
      return;
    }
    
    setIsBusy(true);
    try {
      const cleanMobile = loginMobile.replace(/\D/g, '');
      await verifyOtpApi(cleanMobile, otp);
      const res = await loginDirectApi(cleanMobile);
      onAuthSuccess(res.user, res.token);
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP. Please try again.');
    } finally {
      setIsBusy(false);
    }
  }

  const currentMobile = mode === 'signup' ? mobile : loginMobile;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="BLUFF account"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#00FF00]/35 bg-[#060905] p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2
            className="text-lg font-semibold text-[#00FF00]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {currentUser ? 'Your BLUFF Profile' : mode === 'signup' ? 'Sign Up' : 'Sign In'}
          </h2>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            aria-label="Close profile dialog"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {currentUser ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-black p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 text-xs">Name</span>
                <span className="font-semibold text-slate-100">{currentUser.name}</span>
              </div>
              {currentUser.email && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 text-xs">Email</span>
                  <span className="text-slate-200 text-xs">{currentUser.email}</span>
                </div>
              )}
              {currentUser.mobile && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 text-xs">Mobile</span>
                  <span className="font-mono text-slate-200 text-xs">+91 {currentUser.mobile}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                <span className="text-slate-400 text-xs">Location</span>
                <span className="text-[#00FF00] text-xs font-medium">
                  {currentLocation.city} · {currentLocation.pincode}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestLocation();
                }}
                className="min-h-[40px] px-4 rounded-lg border border-[#00FF00]/40 text-xs font-medium text-[#00FF00] hover:bg-[#00FF00]/10 transition-colors inline-flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Update Location</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (currentUser.provider === 'firebase') {
                    await signOutFirebase();
                  }
                  await onSignOut();
                  onClose();
                }}
                className="min-h-[40px] px-4 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <>
            {step === 'details' && (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black border border-white/10 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    resetForm();
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'login' ? 'bg-[#00FF00] text-black' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    resetForm();
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'signup' ? 'bg-[#00FF00] text-black' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            )}

            {mode === 'signup' ? (
              step === 'details' ? (
                <form onSubmit={handleSignupSendOtp} className="space-y-3">
                  <div>
                    <label htmlFor="bluff-signup-name" className="block text-xs text-slate-300 mb-1">
                      Name <span className="text-red-400">*</span>
                    </label>
                    <input
                      id="bluff-signup-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder=""
                      className="w-full min-h-[42px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bluff-signup-mobile" className="block text-xs text-slate-300 mb-1">
                      Mobile Number <span className="text-red-400">*</span>
                    </label>
                    <input
                      id="bluff-signup-mobile"
                      type="tel"
                      inputMode="numeric"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder=""
                      className="w-full min-h-[42px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm font-mono text-slate-100 focus:outline-none focus:border-[#00FF00]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bluff-signup-email" className="block text-xs text-slate-300 mb-1">
                      Email ID <span className="text-slate-500">(optional)</span>
                    </label>
                    <input
                      id="bluff-signup-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder=""
                      className="w-full min-h-[42px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/40 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="w-full min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    <span>Send OTP</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignupVerify} className="space-y-3">
                  <div className="rounded-lg border border-[#00FF00]/30 bg-[#0c1606] px-3 py-2 text-xs text-slate-200">
                    OTP sent to <span className="font-mono text-[#00FF00]">+91 {currentMobile}</span>
                  </div>
                  
                  <div>
                    <label htmlFor="bluff-signup-otp" className="block text-xs text-slate-300 mb-1">
                      Enter 6-digit OTP
                    </label>
                    <input
                      id="bluff-signup-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder=""
                      className="w-full min-h-[48px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-center text-xl font-mono tracking-[0.5em] text-slate-100 focus:outline-none focus:border-[#00FF00]"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/40 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy || otp.length !== 6}
                    className="w-full min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    <span>Verify & Sign Up</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep('details');
                      setOtp('');
                      setError(null);
                    }}
                    className="w-full text-center text-xs text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    ← Back to edit details
                  </button>
                </form>
              )
            ) : (
              step === 'details' ? (
                <form onSubmit={handleLoginSendOtp} className="space-y-3">
                  <div>
                    <label htmlFor="bluff-login-mobile" className="block text-xs text-slate-300 mb-1">
                      Mobile Number <span className="text-red-400">*</span>
                    </label>
                    <input
                      id="bluff-login-mobile"
                      type="tel"
                      inputMode="numeric"
                      required
                      value={loginMobile}
                      onChange={(e) => setLoginMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder=""
                      className="w-full min-h-[42px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm font-mono text-slate-100 focus:outline-none focus:border-[#00FF00]"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/40 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="w-full min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    <span>Send OTP</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginVerify} className="space-y-3">
                  <div className="rounded-lg border border-[#00FF00]/30 bg-[#0c1606] px-3 py-2 text-xs text-slate-200">
                    OTP sent to <span className="font-mono text-[#00FF00]">+91 {currentMobile}</span>
                  </div>
                  
                  <div>
                    <label htmlFor="bluff-login-otp" className="block text-xs text-slate-300 mb-1">
                      Enter 6-digit OTP
                    </label>
                    <input
                      id="bluff-login-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder=""
                      className="w-full min-h-[48px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-center text-xl font-mono tracking-[0.5em] text-slate-100 focus:outline-none focus:border-[#00FF00]"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/40 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy || otp.length !== 6}
                    className="w-full min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    <span>Verify & Sign In</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep('details');
                      setOtp('');
                      setError(null);
                    }}
                    className="w-full text-center text-xs text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    ← Back to edit mobile
                  </button>
                </form>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
