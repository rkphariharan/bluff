import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, LogOut, MapPin, Navigation, X } from 'lucide-react';
import {
  rideStatusApi, rideAddressSearchApi, rideAuthInitiateApi,
  rideAuthVerifyApi, rideAuthDisconnectApi, rideCompareApi,
} from '../../services/api';

type RideProvider = 'ola' | 'uber' | 'rapido';
type RideStep = 'setup' | 'route' | 'results';
type OtpStep = 'idle' | 'sending' | 'enter_otp' | 'verifying' | 'done' | 'error';

interface ProviderStatus { connected: boolean; mobile?: string; }
interface RideStatus { ola: ProviderStatus; uber: ProviderStatus; rapido: ProviderStatus; }
interface AddressSuggestion { displayName: string; lat: number; lon: number; placeId: string; }
interface RideFare {
  provider: RideProvider; rideType: string; fareMin: number; fareMax: number;
  fareDisplay: string; eta: string; distance: string; duration: string;
  surge?: string; requiresAuth: boolean; url: string;
}

const PROVIDERS: RideProvider[] = ['ola', 'uber', 'rapido'];
const PROVIDER_META: Record<RideProvider, { label: string; color: string; border: string }> = {
  ola: { label: 'Ola', color: 'text-green-400', border: 'border-green-400/30' },
  uber: { label: 'Uber', color: 'text-white', border: 'border-white/20' },
  rapido: { label: 'Rapido', color: 'text-yellow-400', border: 'border-yellow-400/30' },
};

interface RidePanelProps {
  authToken: string;
  userMobile: string;
  city: string;
  onClose: () => void;
  initialFrom?: string;
  initialTo?: string;
}

function ProviderOtpSetup({ provider, mobile, authToken, onDone, onSkip }: {
  provider: RideProvider; mobile: string; authToken: string;
  onDone: () => void; onSkip: () => void;
}) {
  const [otpStep, setOtpStep] = useState<OtpStep>('idle');
  const [otp, setOtp] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const meta = PROVIDER_META[provider];

  const send = useCallback(async () => {
    setOtpStep('sending'); setError(null);
    try {
      console.log(`[Ride] Sending OTP for ${provider} to +91 ${mobile}`);
      const r = await rideAuthInitiateApi(authToken, provider, mobile);
      console.log(`[Ride] ${provider} OTP response:`, r);
      setOtpToken(r.requestId ?? r.sessionToken ?? '');
      setOtpStep('enter_otp');
    } catch (err) {
      console.error(`[Ride] ${provider} OTP error:`, err);
      setError(err instanceof Error ? err.message : 'Failed to send OTP.');
      setOtpStep('error');
    }
  }, [authToken, provider, mobile]);

  const verify = async () => {
    setOtpStep('verifying'); setError(null);
    try {
      await rideAuthVerifyApi(authToken, {
        provider, mobile, otp,
        ...(provider === 'uber' ? { sessionToken: otpToken } : { requestId: otpToken }),
      });
      setOtpStep('done');
      setTimeout(onDone, 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
      setOtpStep('enter_otp');
    }
  };

  return (
    <div className={`rounded-xl border ${meta.border} bg-black p-5`}>
      <div className="flex items-center justify-between mb-4">
        <p className={`text-sm font-semibold ${meta.color}`}>{meta.label}</p>
        {otpStep === 'done' && <CheckCircle2 className="w-5 h-5 text-[#00FF00]" />}
      </div>
      {otpStep === 'idle' && (
        <div className="space-y-3">
          <p className="text-xs text-slate-400">Connect {meta.label} using +91 {mobile}</p>
          <button type="button" onClick={() => void send()}
            className="w-full min-h-[42px] rounded-lg bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a]">
            Send OTP via {meta.label}
          </button>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">OTP will be sent to your mobile</span>
            <button type="button" onClick={onSkip} className="text-slate-500 hover:text-slate-300">Skip {meta.label}</button>
          </div>
        </div>
      )}
      {otpStep === 'enter_otp' && (
        <div className="space-y-3">
          <p className="text-xs text-slate-400">OTP sent to +91 {mobile} by {meta.label}:</p>
          <div className="flex gap-2">
            <input type="text" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit OTP" maxLength={6} autoFocus
              className="flex-1 min-h-[42px] rounded-lg border border-white/15 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00] tracking-widest text-center" />
            <button type="button" onClick={() => void verify()} disabled={otp.length < 4}
              className="px-5 rounded-lg bg-[#00FF00] text-black text-xs font-semibold disabled:opacity-40">
              Connect
            </button>
          </div>
          <div className="flex items-center justify-between text-xs">
            <button type="button" onClick={() => void send()} className="text-slate-500 hover:text-slate-300">Resend OTP</button>
            <button type="button" onClick={onSkip} className="text-slate-500 hover:text-slate-300">Skip {meta.label}</button>
          </div>
          {error && <p className="text-xs text-red-300">{error}</p>}
        </div>
      )}
      {otpStep === 'verifying' && (
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#00FF00]" /> Verifying...
        </div>
      )}
      {otpStep === 'done' && <p className="text-xs text-[#00FF00]">✓ Connected successfully</p>}
      {otpStep === 'error' && (
        <div className="space-y-2">
          <p className="text-xs text-red-300">{error}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => void send()} className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-slate-300 hover:border-[#00FF00]/50">Retry</button>
            <button type="button" onClick={onSkip} className="text-xs text-slate-500 hover:text-slate-300">Skip {meta.label}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function AddressInput({ label, icon, value, onChange, onSelect, city }: {
  label: string; icon: React.ReactNode; value: string;
  onChange: (v: string) => void; onSelect: (s: AddressSuggestion) => void; city: string;
}) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = (v: string) => {
    onChange(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (v.length < 3) { setSuggestions([]); setOpen(false); return; }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await rideAddressSearchApi(v, city) as AddressSuggestion[];
        setSuggestions(results); setOpen(results.length > 0);
      } catch { setSuggestions([]); }
      finally { setLoading(false); }
    }, 400);
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black px-3 focus-within:border-[#00FF00] transition-colors">
        <span className="text-slate-500 shrink-0">{icon}</span>
        <input type="text" value={value} onChange={(e) => handleChange(e.target.value)} placeholder={label}
          className="flex-1 min-h-[44px] bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none" />
        {loading && <Loader2 className="w-4 h-4 text-slate-500 animate-spin shrink-0" />}
      </div>
      {open && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-xl border border-white/15 bg-[#060905] shadow-2xl overflow-hidden">
          {suggestions.map((s) => (
            <button key={s.placeId} type="button"
              onClick={() => { onChange(s.displayName); onSelect(s); setOpen(false); setSuggestions([]); }}
              className="w-full text-left px-4 py-3 text-xs text-slate-200 hover:bg-[#0d1508] border-b border-white/5 last:border-0 transition-colors">
              <span className="text-[#00FF00] mr-2">📍</span>{s.displayName}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function RidePanel({ authToken, userMobile, city, onClose, initialFrom = '', initialTo = '' }: RidePanelProps) {
  const [status, setStatus] = useState<RideStatus | null>(null);
  const [step, setStep] = useState<RideStep>('setup');
  const [setupIdx, setSetupIdx] = useState(0); // which provider index we're setting up
  const [fromText, setFromText] = useState(initialFrom);
  const [toText, setToText] = useState(initialTo);
  const [fromCoords, setFromCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [toCoords, setToCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [fares, setFares] = useState<RideFare[]>([]);
  const [distanceKm, setDistanceKm] = useState(0);
  const [requiresAuth, setRequiresAuth] = useState<string[]>([]);
  const [isComparing, setIsComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const s = await rideStatusApi(authToken) as RideStatus;
      setStatus(s);
      // Find first unconnected provider
      const firstUnconnected = PROVIDERS.findIndex((p) => !s[p].connected);
      if (firstUnconnected === -1) { setStep('route'); return; } // all connected
      setSetupIdx(firstUnconnected);
    } catch {}
  }, [authToken]);

  useEffect(() => { void loadStatus(); }, [loadStatus]);

  useEffect(() => {
    if (initialFrom) setFromText(initialFrom);
    if (initialTo) setToText(initialTo);
  }, [initialFrom, initialTo]);

  const handleProviderDone = async (idx: number) => {
    await loadStatus();
    const nextIdx = idx + 1;
    if (nextIdx >= PROVIDERS.length) { setStep('route'); return; }
    // Check if next is already connected
    const s = await rideStatusApi(authToken) as RideStatus;
    const nextUnconnected = PROVIDERS.findIndex((p, i) => i >= nextIdx && !s[p].connected);
    if (nextUnconnected === -1) { setStep('route'); } else { setSetupIdx(nextUnconnected); }
  };

  const handleProviderSkip = async (idx: number) => {
    const nextIdx = idx + 1;
    if (nextIdx >= PROVIDERS.length) {
      await loadStatus();
      setStep('route');
    } else {
      setSetupIdx(nextIdx);
    }
  };

  const disconnect = async (provider: RideProvider) => {
    try { await rideAuthDisconnectApi(authToken, provider); await loadStatus(); } catch {}
  };

  const anyConnected = status ? PROVIDERS.some((p) => status[p].connected) : false;
  const currentProvider = PROVIDERS[setupIdx];

  const compare = async () => {
    if (!fromCoords || !toCoords) return;
    setIsComparing(true); setCompareError(null);
    try {
      const result = await rideCompareApi(authToken, {
        pickupLat: fromCoords.lat, pickupLon: fromCoords.lon,
        dropLat: toCoords.lat, dropLon: toCoords.lon,
        fromName: fromText, toName: toText,
      }) as { fares: RideFare[]; distanceKm: number; requiresAuth: string[] };
      setFares(result.fares); setDistanceKm(result.distanceKm); setRequiresAuth(result.requiresAuth);
      setStep('results');
    } catch (err) { setCompareError(err instanceof Error ? err.message : 'Comparison failed.'); }
    finally { setIsComparing(false); }
  };

  const bestFare = fares.find((f) => !f.requiresAuth && f.fareMin > 0);

  return (
    <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-5 py-6 sm:px-8">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          {step === 'results' && (
            <button type="button" onClick={() => setStep('route')} className="p-1.5 text-slate-400 hover:text-[#00FF00]">
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-100">
              Ride <span className="text-[#00FF00]">· Ola · Uber · Rapido</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {step === 'setup' && 'Connect your accounts'}
              {step === 'route' && 'Where are you going?'}
              {step === 'results' && fromText && toText && `${fromText.split(',')[0]} → ${toText.split(',')[0]}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {step !== 'setup' && (
            <button type="button" onClick={() => setStep('setup')}
              className="text-xs text-slate-500 hover:text-slate-300 px-2 py-1 rounded border border-white/10">
              Accounts
            </button>
          )}
          <button type="button" onClick={onClose}
            className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-slate-100 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* STEP: Setup */}
      {step === 'setup' && (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-slate-400">Connect your accounts one by one using +91 {userMobile}</p>
          {status && (
            <div className="space-y-2">
              {PROVIDERS.filter((p) => status[p].connected).map((p) => {
                const meta = PROVIDER_META[p];
                return (
                  <div key={p} className={`rounded-xl border ${meta.border} bg-black p-4 flex items-center justify-between`}>
                    <div>
                      <p className={`text-sm font-semibold ${meta.color}`}>{meta.label} ✓ Connected</p>
                      <p className="text-xs text-slate-400 mt-0.5">+91 {status[p].mobile}</p>
                    </div>
                    <button type="button" onClick={() => void disconnect(p)} className="p-1.5 text-slate-500 hover:text-red-400">
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {status && !status[currentProvider]?.connected && (
            <ProviderOtpSetup
              key={`${currentProvider}-${setupIdx}`}
              provider={currentProvider}
              mobile={userMobile}
              authToken={authToken}
              onDone={() => void handleProviderDone(setupIdx)}
              onSkip={() => void handleProviderSkip(setupIdx)}
            />
          )}
          {anyConnected && (
            <button type="button" onClick={() => setStep('route')}
              className="w-full min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a]">
              Continue →
            </button>
          )}
        </div>
      )}

      {/* STEP: Route */}
      {step === 'route' && (
        <div className="mt-4 space-y-3">
          <AddressInput label="Pickup location" icon={<Navigation className="w-4 h-4" />}
            value={fromText} onChange={setFromText} onSelect={(s) => setFromCoords({ lat: s.lat, lon: s.lon })} city={city} />
          <AddressInput label="Drop location" icon={<MapPin className="w-4 h-4" />}
            value={toText} onChange={setToText} onSelect={(s) => setToCoords({ lat: s.lat, lon: s.lon })} city={city} />
          {compareError && <p className="text-xs text-red-300 bg-red-950/30 border border-red-500/30 rounded-lg px-3 py-2">{compareError}</p>}
          <button type="button" onClick={() => void compare()} disabled={isComparing || !fromCoords || !toCoords}
            className="w-full min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] disabled:opacity-40 inline-flex items-center justify-center gap-2">
            {isComparing ? <><Loader2 className="w-4 h-4 animate-spin" /> Comparing fares...</> : 'Compare Fares →'}
          </button>
        </div>
      )}

      {/* STEP: Results */}
      {step === 'results' && (
        <div className="mt-4">
          <div className="rounded-xl border border-white/10 bg-black p-4 mb-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Navigation className="w-3.5 h-3.5 text-[#00FF00]" />
              <span className="text-slate-200 font-medium">{fromText.split(',')[0]}</span>
              <ArrowRight className="w-3.5 h-3.5" />
              <MapPin className="w-3.5 h-3.5 text-red-400" />
              <span className="text-slate-200 font-medium">{toText.split(',')[0]}</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">{distanceKm.toFixed(1)} km · {fares[0]?.duration ?? '—'}</p>
          </div>
          {requiresAuth.length > 0 && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
              {requiresAuth.join(', ')} session expired.{' '}
              <button type="button" onClick={() => setStep('setup')} className="underline">Reconnect →</button>
              {' '}Showing AI estimates.
            </div>
          )}
          {bestFare && (
            <div className="mb-4 rounded-xl border border-[#00FF00]/30 bg-[#0d1508] px-4 py-3">
              <p className="text-xs text-slate-400">Best option</p>
              <p className="text-lg font-bold text-[#00FF00]">{bestFare.fareDisplay}</p>
              <p className="text-xs text-slate-400">{PROVIDER_META[bestFare.provider].label} {bestFare.rideType} · {bestFare.eta} · {bestFare.distance}</p>
            </div>
          )}
          <div className="space-y-2">
            {fares.map((fare, idx) => {
              const meta = PROVIDER_META[fare.provider];
              return (
                <div key={`${fare.provider}-${fare.rideType}-${idx}`}
                  className={`rounded-xl border ${meta.border} bg-black p-4 flex items-center justify-between gap-3`}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold ${meta.color}`}>{meta.label}</span>
                      <span className="text-xs text-slate-400">{fare.rideType}</span>
                      {fare.surge && <span className="text-[11px] text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded">{fare.surge}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-400">
                      <span>🕐 {fare.eta}</span><span>📍 {fare.distance}</span><span>⏱ {fare.duration}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-100">{fare.fareDisplay}</p>
                    <a href={fare.url} target="_blank" rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-[#00FF00]/40 text-[11px] text-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-colors">
                      Book
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
