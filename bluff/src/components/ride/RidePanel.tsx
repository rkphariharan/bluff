import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, MapPin, Navigation, X } from 'lucide-react';
import { rideAddressSearchApi, rideCompareApi } from '../../services/api';

type RideProvider = 'ola' | 'uber' | 'rapido';
type RideStep = 'route' | 'results';

interface AddressSuggestion { displayName: string; lat: number; lon: number; placeId: string; }
interface RideFare {
  provider: RideProvider; rideType: string; fareMin: number; fareMax: number;
  fareDisplay: string; eta: string; distance: string; duration: string;
  surge?: string; requiresAuth: boolean; url: string;
}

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

export function RidePanel({ authToken, city, onClose, initialFrom = '', initialTo = '' }: RidePanelProps) {
  const [step, setStep] = useState<RideStep>('route');
  const [fromText, setFromText] = useState(initialFrom);
  const [toText, setToText] = useState(initialTo);
  const [fromCoords, setFromCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [toCoords, setToCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [fares, setFares] = useState<RideFare[]>([]);
  const [distanceKm, setDistanceKm] = useState(0);
  const [isComparing, setIsComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  const compare = async () => {
    if (!fromCoords || !toCoords) return;
    setIsComparing(true); setCompareError(null);
    try {
      const result = await rideCompareApi(authToken, {
        pickupLat: fromCoords.lat, pickupLon: fromCoords.lon,
        dropLat: toCoords.lat, dropLon: toCoords.lon,
        fromName: fromText, toName: toText,
      }) as { fares: RideFare[]; distanceKm: number; requiresAuth: string[] };
      setFares(result.fares); setDistanceKm(result.distanceKm);
      setStep('results');
    } catch (err) { setCompareError(err instanceof Error ? err.message : 'Comparison failed.'); }
    finally { setIsComparing(false); }
  };

  const bestFare = fares.find((f) => f.fareMin > 0);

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
              {step === 'route' ? 'Where are you going?' : `${fromText.split(',')[0]} → ${toText.split(',')[0]}`}
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose}
          className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-slate-100 transition-colors shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>

      {step === 'route' && (
        <div className="mt-4 space-y-3">
          <AddressInput label="Pickup location" icon={<Navigation className="w-4 h-4" />}
            value={fromText} onChange={setFromText} onSelect={(s) => setFromCoords({ lat: s.lat, lon: s.lon })} city={city} />
          <AddressInput label="Drop location" icon={<MapPin className="w-4 h-4" />}
            value={toText} onChange={setToText} onSelect={(s) => setToCoords({ lat: s.lat, lon: s.lon })} city={city} />
          {compareError && <p className="text-xs text-red-300 bg-red-950/30 border border-red-500/30 rounded-lg px-3 py-2">{compareError}</p>}
          <button type="button" onClick={() => void compare()} disabled={isComparing || !fromCoords || !toCoords}
            className="w-full min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] disabled:opacity-40 inline-flex items-center justify-center gap-2">
            {isComparing ? <><Loader2 className="w-4 h-4 animate-spin" /> Getting fares...</> : 'Compare Fares →'}
          </button>
          <p className="text-[11px] text-slate-500 text-center">Fare estimates powered by AI · Open app to book</p>
        </div>
      )}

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

          {bestFare && (
            <div className="mb-4 rounded-xl border border-[#00FF00]/30 bg-[#0d1508] px-4 py-3">
              <p className="text-xs text-slate-400">Best estimate</p>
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
          <p className="text-[11px] text-slate-500 text-center mt-3">AI fare estimates · Actual fares may vary · Tap Book to open app</p>
        </div>
      )}
    </section>
  );
}
