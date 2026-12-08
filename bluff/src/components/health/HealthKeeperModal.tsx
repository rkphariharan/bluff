import { useState } from 'react';
import { Activity, Droplets, Leaf, Moon, X, Loader2, Monitor } from 'lucide-react';
import type { CheckInWindow, CommuteMode, DeviceType, HealthKeeperBasicInput, HealthKeeperEvaluation } from '../../types/bluff';

interface HealthKeeperModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const COMMUTE_OPTIONS: { value: CommuteMode; label: string }[] = [
  { value: 'walk_wfh', label: 'Walk / WFH' },
  { value: 'bike', label: 'Bike / Two-wheeler' },
  { value: 'car', label: 'Car' },
  { value: 'public_transit', label: 'Public Transit' },
];

const DEVICE_OPTIONS: { value: DeviceType; label: string }[] = [
  { value: 'smartphone', label: 'Smartphone' },
  { value: 'laptop', label: 'Laptop / Desktop' },
  { value: 'tablet_tv', label: 'Tablet / TV' },
  { value: 'mixed', label: 'Mixed devices' },
];

export function HealthKeeperModal({ isOpen, onClose }: HealthKeeperModalProps) {
  const [mode, setMode] = useState<'basic' | 'deep'>('basic');
  const [checkInWindow, setCheckInWindow] = useState<CheckInWindow>('midday');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [evaluation, setEvaluation] = useState<HealthKeeperEvaluation | null>(null);

  // Basic mode inputs
  const [place, setPlace] = useState('');
  const [waterLiters, setWaterLiters] = useState(1.5);
  const [foodNotes, setFoodNotes] = useState('');
  const [homeCookedMeals, setHomeCookedMeals] = useState(2);
  const [outsideMeals, setOutsideMeals] = useState(1);
  const [outdoorNatureHours, setOutdoorNatureHours] = useState(0.5);
  const [acHours, setAcHours] = useState(4);
  const [commuteMode, setCommuteMode] = useState<CommuteMode>('car');
  const [commuteMinutes, setCommuteMinutes] = useState(30);
  const [sleepHours, setSleepHours] = useState(7);
  const [sleepRested, setSleepRested] = useState<'rested' | 'moderate' | 'tired'>('moderate');
  const [screenHours, setScreenHours] = useState(6);
  const [deviceType, setDeviceType] = useState<DeviceType>('smartphone');

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const input: HealthKeeperBasicInput = {
        place,
        waterLiters,
        foodNotes,
        homeCookedMeals,
        outsideMeals,
        outdoorNatureHours,
        acHours,
        commuteMode,
        commuteMinutes,
        sleepHours,
        sleepRested,
        screenHours,
        deviceType,
        checkInWindow,
      };

      const res = await fetch('/api/health-keeper/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      if (!res.ok) throw new Error('Failed to evaluate');
      const data = await res.json() as HealthKeeperEvaluation;
      setEvaluation(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setEvaluation(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#00FF00]/40 bg-[#060905] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-5 py-4 border-b border-white/10 bg-[#060905]">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#00FF00]" />
            <h2 className="text-lg font-semibold text-slate-100">Daily Habits</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {/* Mode Toggle */}
          <div className="flex gap-2 mb-5">
            <button
              type="button"
              onClick={() => setMode('basic')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                mode === 'basic'
                  ? 'bg-[#00FF00] text-black'
                  : 'border border-white/20 text-slate-300 hover:border-[#00FF00]/50'
              }`}
            >
              Basic
            </button>
            <button
              type="button"
              onClick={() => setMode('deep')}
              disabled
              className="flex-1 py-2 rounded-lg text-sm font-medium border border-white/10 text-slate-500 cursor-not-allowed"
            >
              Deep (Coming Soon)
            </button>
          </div>

          {evaluation ? (
            /* Results View */
            <div className="space-y-4">
              <div className="text-center py-4">
                <div className="text-5xl font-bold text-[#00FF00]">{evaluation.overallScorePct}%</div>
                <p className="text-sm text-slate-400 mt-1">Healthy Activity</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-black p-3 text-center">
                  <Leaf className="w-5 h-5 text-green-400 mx-auto mb-1" />
                  <div className="text-lg font-semibold text-slate-100">{evaluation.pillars.air}%</div>
                  <p className="text-xs text-slate-400">Air</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black p-3 text-center">
                  <Droplets className="w-5 h-5 text-blue-400 mx-auto mb-1" />
                  <div className="text-lg font-semibold text-slate-100">{evaluation.pillars.water}%</div>
                  <p className="text-xs text-slate-400">Water</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black p-3 text-center">
                  <Heart className="w-5 h-5 text-orange-400 mx-auto mb-1" />
                  <div className="text-lg font-semibold text-slate-100">{evaluation.pillars.food}%</div>
                  <p className="text-xs text-slate-400">Food</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black p-3 text-center">
                  <Moon className="w-5 h-5 text-purple-400 mx-auto mb-1" />
                  <div className="text-lg font-semibold text-slate-100">{evaluation.pillars.sleep}%</div>
                  <p className="text-xs text-slate-400">Sleep</p>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Monitor className="w-4 h-4 text-slate-400" />
                  <span className="text-xs text-slate-400">Screen Balance</span>
                </div>
                <p className="text-sm text-slate-200">{evaluation.screenBalanceNote}</p>
              </div>

              <div className="rounded-xl border border-[#00FF00]/30 bg-[#0d1508] p-3">
                <p className="text-sm text-slate-100 mb-2">{evaluation.summary}</p>
                <ul className="space-y-1.5">
                  {evaluation.suggestions.map((s, i) => (
                    <li key={i} className="text-xs text-slate-300 flex gap-2">
                      <span className="text-[#8ce600]">•</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-[10px] text-slate-500 text-center">{evaluation.disclaimer}</p>

              <button
                type="button"
                onClick={resetForm}
                className="w-full py-2.5 rounded-xl border border-[#00FF00]/40 text-[#00FF00] text-sm font-medium hover:bg-[#00FF00]/10"
              >
                Log Another Check-in
              </button>
            </div>
          ) : (
            /* Input Form */
            <div className="space-y-4">
              {/* Check-in Window */}
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">Check-in Time</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckInWindow('midday')}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium ${
                      checkInWindow === 'midday'
                        ? 'bg-[#00FF00]/20 border border-[#00FF00] text-[#00FF00]'
                        : 'border border-white/20 text-slate-300'
                    }`}
                  >
                    Mid-day
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckInWindow('evening')}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium ${
                      checkInWindow === 'evening'
                        ? 'bg-[#00FF00]/20 border border-[#00FF00] text-[#00FF00]'
                        : 'border border-white/20 text-slate-300'
                    }`}
                  >
                    Evening
                  </button>
                </div>
              </div>

              {/* Place */}
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">Your Location/Place</label>
                <input
                  type="text"
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  placeholder="e.g. Chennai, Office, Home"
                  className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00FF00] focus:outline-none"
                />
              </div>

              {/* Water */}
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">
                  Water intake today: {waterLiters}L
                </label>
                <input
                  type="range"
                  min="0"
                  max="5"
                  step="0.25"
                  value={waterLiters}
                  onChange={(e) => setWaterLiters(parseFloat(e.target.value))}
                  className="w-full accent-[#00FF00]"
                />
              </div>

              {/* Food */}
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">What did you eat today?</label>
                <textarea
                  value={foodNotes}
                  onChange={(e) => setFoodNotes(e.target.value)}
                  placeholder="e.g. idli, dal rice, fruits, coffee..."
                  rows={2}
                  className="w-full rounded-lg border border-white/20 bg-black px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00FF00] focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Home-cooked meals</label>
                  <input
                    type="number"
                    min="0"
                    max="5"
                    value={homeCookedMeals}
                    onChange={(e) => setHomeCookedMeals(parseInt(e.target.value) || 0)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Outside meals</label>
                  <input
                    type="number"
                    min="0"
                    max="5"
                    value={outsideMeals}
                    onChange={(e) => setOutsideMeals(parseInt(e.target.value) || 0)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  />
                </div>
              </div>

              {/* Air */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Outdoor/Nature (hrs)</label>
                  <input
                    type="number"
                    min="0"
                    max="12"
                    step="0.5"
                    value={outdoorNatureHours}
                    onChange={(e) => setOutdoorNatureHours(parseFloat(e.target.value) || 0)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">AC time (hrs)</label>
                  <input
                    type="number"
                    min="0"
                    max="24"
                    value={acHours}
                    onChange={(e) => setAcHours(parseFloat(e.target.value) || 0)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  />
                </div>
              </div>

              {/* Commute */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Commute mode</label>
                  <select
                    value={commuteMode}
                    onChange={(e) => setCommuteMode(e.target.value as CommuteMode)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  >
                    {COMMUTE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Commute (mins)</label>
                  <input
                    type="number"
                    min="0"
                    max="300"
                    value={commuteMinutes}
                    onChange={(e) => setCommuteMinutes(parseInt(e.target.value) || 0)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  />
                </div>
              </div>

              {/* Sleep */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Sleep last night (hrs)</label>
                  <input
                    type="number"
                    min="0"
                    max="14"
                    step="0.5"
                    value={sleepHours}
                    onChange={(e) => setSleepHours(parseFloat(e.target.value) || 0)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">How rested?</label>
                  <select
                    value={sleepRested}
                    onChange={(e) => setSleepRested(e.target.value as 'rested' | 'moderate' | 'tired')}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  >
                    <option value="rested">Well Rested</option>
                    <option value="moderate">Moderate</option>
                    <option value="tired">Tired</option>
                  </select>
                </div>
              </div>

              {/* Screen */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Screen time (hrs)</label>
                  <input
                    type="number"
                    min="0"
                    max="18"
                    step="0.5"
                    value={screenHours}
                    onChange={(e) => setScreenHours(parseFloat(e.target.value) || 0)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Primary device</label>
                  <select
                    value={deviceType}
                    onChange={(e) => setDeviceType(e.target.value as DeviceType)}
                    className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#8ce600] focus:outline-none"
                  >
                    {DEVICE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="w-full py-3 rounded-xl bg-[#00FF00] text-black font-semibold text-sm hover:bg-[#00DD00] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Evaluating...
                  </>
                ) : (
                  'Get My Score'
                )}
              </button>

              <p className="text-[10px] text-slate-500 text-center">
                Evaluates daily habits only. Not medical advice.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
