import { useState } from 'react';
import { Loader2, MapPin, Navigation, X } from 'lucide-react';
import { INDIAN_LOCATIONS, type IndianLocationPreset } from '../../data/indianLocations';

interface LocationPromptModalProps {
  isOpen: boolean;
  currentLocation: IndianLocationPreset;
  isDetectingGps: boolean;
  gpsError: string | null;
  reason?: 'landing' | 'post_login' | 'manual';
  onRequestGps: () => Promise<boolean>;
  onSelectCity: (presetId: string) => void;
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
  onSelectCity,
  onApplyPincode,
  onClose,
}: LocationPromptModalProps) {
  const [pincodeInput, setPincodeInput] = useState(currentLocation.pincode);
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
            Or pick city / pincode
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          {INDIAN_LOCATIONS.map((loc) => {
            const active = currentLocation.pincode === loc.pincode;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  onSelectCity(loc.id);
                  setPincodeInput(loc.pincode);
                  onClose();
                }}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#00FF00] bg-[#00FF00]/15 text-[#00FF00]'
                    : 'border-white/10 bg-black text-slate-300 hover:border-[#00FF00]/60 hover:text-white'
                }`}
              >
                {loc.city}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = pincodeInput.replace(/\D/g, '').slice(0, 6);
            if (cleaned.length !== 6) {
              setLocalError('Enter a valid 6-digit Indian pincode.');
              return;
            }
            onApplyPincode(cleaned);
            onClose();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={pincodeInput}
            onChange={(e) => {
              setLocalError(null);
              setPincodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
            }}
            placeholder="Enter 6-digit PIN (e.g. 600001)"
            aria-label="6-digit delivery pincode"
            className="flex-1 min-h-[42px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm font-mono tabular-nums text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-[#00FF00]"
          />
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-lg border border-[#00FF00]/50 text-xs font-semibold text-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-colors whitespace-nowrap shrink-0"
          >
            Set PIN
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
