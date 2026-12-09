import { useState } from 'react';
import { Loader2, MapPin, Navigation, X } from 'lucide-react';
import type { IndianLocationPreset } from '../../data/indianLocations';

interface LocationPromptModalProps {
  isOpen: boolean;
  currentLocation: IndianLocationPreset;
  isDetectingGps: boolean;
  gpsError: string | null;
  reason?: 'landing' | 'post_login' | 'manual';
  onRequestGps: () => Promise<boolean>;
  onApplyPincode: (pincode: string) => boolean;
  onClose: () => void;
}

export function LocationPromptModal({
  isOpen,
  currentLocation,
  isDetectingGps,
  gpsError,
  reason = 'landing',
  onRequestGps,
  onApplyPincode,
  onClose,
}: LocationPromptModalProps) {
  const [pincodeInput, setPincodeInput] = useState(currentLocation.pincode);
  const [cityInput, setCityInput] = useState(currentLocation.city);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const headline =
    reason === 'post_login'
      ? 'Turn on location for live store prices'
      : 'Where are you shopping from?';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Set delivery location"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#00FF00]/35 bg-[#060905] p-6">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#00FF00]/15 border border-[#00FF00]/35 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-[#00FF00]" />
            </div>
            <div>
              <h2
                className="text-base sm:text-lg font-semibold text-slate-100"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {headline}
              </h2>
              <p className="text-xs text-slate-400">
                For live stock &amp; delivery times near you
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Skip location setup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          disabled={isDetectingGps}
          onClick={async () => {
            setLocalError(null);
            const ok = await onRequestGps();
            if (ok) onClose();
          }}
          className="w-full min-h-[48px] mt-3 rounded-xl bg-[#00FF00] text-black hover:bg-[#a3ff1a] font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {isDetectingGps ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Detecting GPS location...</span>
            </>
          ) : (
            <>
              <Navigation className="w-4 h-4" />
              <span>Turn On Device Location (GPS)</span>
            </>
          )}
        </button>

        {(gpsError || localError) && (
          <p className="mt-2.5 text-xs text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg px-3 py-2">
            {gpsError || localError}
          </p>
        )}

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-slate-500">
            Or enter manually
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleanedPincode = pincodeInput.replace(/\D/g, '').slice(0, 6);
            const cleanedCity = cityInput.trim();
            
            if (cleanedCity.length < 2) {
              setLocalError('Enter your city name');
              return;
            }
            if (cleanedPincode.length !== 6) {
              setLocalError('Enter a valid 6-digit Indian pincode');
              return;
            }
            
            // Update location with manual city and pincode
            // This will be handled by the parent component
            onApplyPincode(cleanedPincode);
            onClose();
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="city-input" className="block text-xs text-slate-300 mb-1">
              City
            </label>
            <input
              id="city-input"
              type="text"
              value={cityInput}
              onChange={(e) => {
                setLocalError(null);
                setCityInput(e.target.value);
              }}
              aria-label="Enter your city"
              className="w-full min-h-[42px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
            />
          </div>
          
          <div>
            <label htmlFor="pincode-input" className="block text-xs text-slate-300 mb-1">
              6-digit Pincode
            </label>
            <input
              id="pincode-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincodeInput}
              onChange={(e) => {
                setLocalError(null);
                setPincodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
              }}
              aria-label="6-digit delivery pincode"
              className="w-full min-h-[42px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#00FF00]"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[42px] rounded-lg border border-[#00FF00]/50 text-sm font-semibold text-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-colors"
          >
            Set Location
          </button>
        </form>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full text-center text-xs text-slate-500 hover:text-slate-300 transition-colors"
        >
          Continue with {currentLocation.city} ({currentLocation.pincode})
        </button>
      </div>
    </div>
  );
}
