import { useState, useEffect } from 'react';
import { Activity, Droplets, Utensils, Car, Moon, Monitor, Plus, X, Star, TrendingUp } from 'lucide-react';

interface HealthEntry {
  id: string;
  type: 'water' | 'food' | 'commute' | 'sleep' | 'screen' | 'activity';
  value: string;
  time: string;
  details?: Record<string, any>;
  timestamp: Date;
}

interface DailyScore {
  date: string;
  score: number;
  entries: HealthEntry[];
}

const RESTAURANT_TIERS = [
  { id: 'roadside', label: 'Roadside' },
  { id: 'small', label: 'Small Local' },
  { id: 'medium', label: 'Medium' },
  { id: 'premium', label: 'Premium' },
  { id: 'elite', label: 'Elite' },
];

const COMMUTE_MODES = [
  { id: 'walk', label: 'Walk' },
  { id: 'bike', label: 'Bike' },
  { id: 'car', label: 'Car' },
  { id: 'public', label: 'Public Transit' },
];

const ACTIVITY_TYPES = [
  { id: 'walk', label: 'Walk' },
  { id: 'jog', label: 'Jog' },
  { id: 'exercise', label: 'Exercise' },
  { id: 'weightlift', label: 'Weightlift' },
  { id: 'yoga', label: 'Yoga' },
  { id: 'other', label: 'Other' },
];

const SCREEN_DEVICES = [
  { id: 'mobile', label: 'Mobile' },
  { id: 'laptop', label: 'Laptop' },
  { id: 'tv', label: 'TV' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'desktop', label: 'Desktop' },
  { id: 'gaming', label: 'Gaming Console' },
];

const WATER_OPTIONS = [
  { value: '250', label: '250ml' },
  { value: '500', label: '500ml' },
  { value: '750', label: '750ml' },
  { value: '1000', label: '1L' },
  { value: '1500', label: '1.5L' },
  { value: '2000', label: '2L' },
];

function calculateScore(entries: HealthEntry[]): number {
  if (entries.length === 0) return 0;
  
  // Simple scoring logic - will be enhanced later
  const waterEntries = entries.filter(e => e.type === 'water');
  const foodEntries = entries.filter(e => e.type === 'food');
  const sleepEntries = entries.filter(e => e.type === 'sleep');
  
  let score = 0; // Start from 0
  
  // Water: +5 for each 500ml (max +20)
  const waterTotal = waterEntries.reduce((sum, e) => sum + parseInt(e.value || '0'), 0);
  score += Math.min(20, Math.floor(waterTotal / 500) * 5);
  
  // Food: +10 for home-cooked, +5 for outside (max +30)
  const homeCooked = foodEntries.filter(f => f.details?.type === 'home').length;
  const outside = foodEntries.filter(f => f.details?.type === 'outside').length;
  score += Math.min(30, (homeCooked * 10) + (outside * 5));
  
  // Sleep: +5 for each hour (max +35)
  const sleepHours = sleepEntries.reduce((sum, e) => sum + parseFloat(e.value || '0'), 0);
  score += Math.min(35, Math.floor(sleepHours) * 5);
  
  // Quality bonus: +2 per star (max +10)
  const sleepQuality = sleepEntries.reduce((sum, e) => sum + (e.details?.quality || 0), 0);
  score += Math.min(10, sleepQuality * 2);
  
  return Math.min(100, Math.max(0, score));
}

function getScoreColor(score: number): string {
  if (score >= 70) return 'text-green-400';
  if (score >= 40) return 'text-yellow-400';
  return 'text-red-400';
}

function getScoreBgColor(score: number): string {
  if (score >= 70) return 'bg-green-400/10';
  if (score >= 40) return 'bg-yellow-400/10';
  return 'bg-red-400/10';
}

interface HealthKeeperModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEvalComplete?: (eval_: {
    overallScorePct: number;
    pillars: { air: number; water: number; food: number; sleep: number };
    summary: string;
    suggestions: string[];
    screenBalanceNote: string;
  }) => void;
}

export function HealthKeeperModal({ isOpen, onClose, onEvalComplete }: HealthKeeperModalProps) {
  const [entries, setEntries] = useState<HealthEntry[]>([]);
  const [activeTab, setActiveTab] = useState<'log' | 'trends'>('log');
  const [showAddForm, setShowAddForm] = useState(true);
  const [newEntryType, setNewEntryType] = useState<HealthEntry['type']>('water');
  
  // New entry form state
  const [waterAmount, setWaterAmount] = useState('500');
  const [foodItem, setFoodItem] = useState('');
  const [foodType, setFoodType] = useState<'home' | 'outside'>('home');
  const [restaurantTier, setRestaurantTier] = useState('medium');
  const [commuteMode, setCommuteMode] = useState('walk');
  const [commuteDuration, setCommuteDuration] = useState('');
  const [sleepQuality, setSleepQuality] = useState(3);
  const [screenDevice, setScreenDevice] = useState('mobile');
  const [screenFromTime, setScreenFromTime] = useState('09:00');
  const [screenToTime, setScreenToTime] = useState('17:00');
  const [activityType, setActivityType] = useState('walk');
  const [activityFromTime, setActivityFromTime] = useState('09:00');
  const [activityToTime, setActivityToTime] = useState('10:00');
  const [activityDescription, setActivityDescription] = useState('');
  const [sleepFromTime, setSleepFromTime] = useState('22:00');
  const [sleepToTime, setSleepToTime] = useState('06:00');
  const [entryTime, setEntryTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [entryAmPm, setEntryAmPm] = useState<'AM' | 'PM'>(() => new Date().getHours() >= 12 ? 'PM' : 'AM');
  const [use24Hour, setUse24Hour] = useState(false);

  useEffect(() => {
    // Load saved entries from localStorage
    const saved = localStorage.getItem('bluff_health_entries');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setEntries(parsed.map((e: any) => ({
          ...e,
          timestamp: new Date(e.timestamp)
        })));
      } catch (error) {
        console.error('Failed to load health entries:', error);
      }
    }
  }, []);

  useEffect(() => {
    // Save entries to localStorage
    localStorage.setItem('bluff_health_entries', JSON.stringify(entries));
  }, [entries]);

  useEffect(() => {
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes().toString().padStart(2, '0');
    if (use24Hour) {
      setEntryTime(`${h.toString().padStart(2, '0')}:${m}`);
    } else {
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = (h % 12 || 12).toString().padStart(2, '0');
      setEntryTime(`${h12}:${m}`);
      setEntryAmPm(ampm);
    }
  }, [use24Hour]);

  const dailyScore = calculateScore(entries);
  const today = new Date().toLocaleDateString('en-IN', { 
    weekday: 'short', 
    day: 'numeric', 
    month: 'short' 
  });

  // Bubble up eval to App whenever score changes
  useEffect(() => {
    if (entries.length > 0 && onEvalComplete) {
      const waterTotal = entries.filter(e => e.type === 'water').reduce((s, e) => s + parseInt(e.value || '0'), 0);
      const sleepTotal = entries.filter(e => e.type === 'sleep').reduce((s, e) => s + parseFloat(e.value || '0'), 0);
      const foodEntries = entries.filter(e => e.type === 'food');
      onEvalComplete({
        overallScorePct: dailyScore,
        pillars: {
          air: 70,
          water: Math.min(100, Math.round((waterTotal / 2000) * 100)),
          food: Math.min(100, foodEntries.filter(f => f.details?.type === 'home').length * 33),
          sleep: Math.min(100, Math.round((sleepTotal / 8) * 100)),
        },
        summary: `Today's health score is ${dailyScore}/100.`,
        suggestions: dailyScore < 50 ? ['Drink more water', 'Get 7-8 hours of sleep', 'Eat home-cooked meals'] : ['Keep it up!'],
        screenBalanceNote: entries.filter(e => e.type === 'screen').length > 0 ? 'Screen time logged today.' : 'No screen time logged.',
      });
    }
  }, [dailyScore, entries, onEvalComplete]);

  const addEntry = () => {
    // Create timestamp with current date and time
    const now = new Date();
    
    // Format time for display based on selected format
    let displayTime = '';
    if (newEntryType === 'water' || newEntryType === 'food' || newEntryType === 'commute') {
      if (use24Hour) {
        displayTime = entryTime;
      } else {
        displayTime = `${entryTime} ${entryAmPm}`;
      }
    }
    
    const newEntry: HealthEntry = {
      id: `entry-${Date.now()}`,
      type: newEntryType,
      value: '',
      time: displayTime,
      timestamp: now,
    };

    switch (newEntryType) {
      case 'water':
        newEntry.value = waterAmount;
        newEntry.details = { amount: `${waterAmount}ml` };
        break;
      case 'food':
        newEntry.value = foodItem;
        newEntry.details = {
          type: foodType,
          restaurantTier: foodType === 'outside' ? restaurantTier : undefined
        };
        break;
      case 'commute':
        newEntry.value = `${commuteDuration} min`;
        newEntry.details = { mode: commuteMode, duration: commuteDuration };
        break;
      case 'sleep':
        newEntry.value = `${sleepFromTime} - ${sleepToTime}`;
        newEntry.details = { from: sleepFromTime, to: sleepToTime, quality: sleepQuality };
        break;
      case 'screen':
        newEntry.value = `${screenFromTime} - ${screenToTime}`;
        newEntry.details = { device: screenDevice, from: screenFromTime, to: screenToTime };
        break;
      case 'activity':
        newEntry.value = activityType === 'other' ? activityDescription : activityType;
        newEntry.details = { 
          type: activityType, 
          from: activityFromTime,
          to: activityToTime,
          description: activityType === 'other' ? activityDescription : undefined
        };
        break;
    }

    setEntries([...entries, newEntry]);
    setShowAddForm(false);
    resetForm();
  };

  const resetForm = () => {
    setWaterAmount('500');
    setFoodItem('');
    setFoodType('home');
    setRestaurantTier('medium');
    setCommuteMode('walk');
    setCommuteDuration('');
    setSleepQuality(3);
    setScreenDevice('mobile');
    setScreenFromTime('09:00');
    setScreenToTime('17:00');
    setActivityType('walk');
    setActivityFromTime('09:00');
    setActivityToTime('10:00');
    setActivityDescription('');
    setSleepFromTime('22:00');
    setSleepToTime('06:00');
    
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes().toString().padStart(2, '0');
    if (use24Hour) {
      setEntryTime(`${h.toString().padStart(2, '0')}:${m}`);
    } else {
      setEntryAmPm(h >= 12 ? 'PM' : 'AM');
      setEntryTime(`${(h % 12 || 12).toString().padStart(2, '0')}:${m}`);
    }
  };

  const removeEntry = (id: string) => {
    setEntries(entries.filter(entry => entry.id !== id));
  };

  const getEntryIcon = (type: HealthEntry['type']) => {
    switch (type) {
      case 'water': return <Droplets className="w-4 h-4" />;
      case 'food': return <Utensils className="w-4 h-4" />;
      case 'commute': return <Car className="w-4 h-4" />;
      case 'sleep': return <Moon className="w-4 h-4" />;
      case 'screen': return <Monitor className="w-4 h-4" />;
      case 'activity': return <Activity className="w-4 h-4" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  const getEntryLabel = (type: HealthEntry['type']) => {
    switch (type) {
      case 'water': return 'Water';
      case 'food': return 'Food';
      case 'commute': return 'Commute';
      case 'sleep': return 'Sleep';
      case 'screen': return 'Screen';
      case 'activity': return 'Activity';
      default: return 'Activity';
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Health Tracker"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#00FF00]/35 bg-[#060905] p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#00FF00]/15 border border-[#00FF00]/35 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5 text-[#00FF00]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-100">Daily Health Tracker</h2>
              <p className="text-xs text-slate-400">Track your daily habits</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUse24Hour(!use24Hour)}
              className="px-3 py-1.5 rounded-lg border border-[#00FF00]/30 bg-black text-xs text-slate-300 hover:text-[#00FF00] hover:border-[#00FF00] transition-colors"
            >
              {use24Hour ? '24h' : '12h'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close health tracker"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Daily Score Display - Only show when entries exist */}
        {entries.length > 0 && (
          <div className={`rounded-xl border ${getScoreBgColor(dailyScore)} border-[#00FF00]/25 p-4 mb-6`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400">Today's Score</p>
                <p className="text-xs text-slate-500">{today}</p>
              </div>
              <div className="text-right">
                <p className={`text-3xl font-bold ${getScoreColor(dailyScore)}`}>{dailyScore}</p>
                <p className="text-xs text-slate-400">/ 100</p>
              </div>
            </div>
            <div className="mt-3 h-2 bg-black rounded-full overflow-hidden">
              <div 
                className={`h-full ${dailyScore >= 70 ? 'bg-green-400' : dailyScore >= 40 ? 'bg-yellow-400' : 'bg-red-400'}`}
                style={{ width: `${dailyScore}%` }}
              />
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 border-b border-white/10 text-xs mb-6">
          <button
            type="button"
            onClick={() => setActiveTab('log')}
            className={`py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
              activeTab === 'log'
                ? 'border-[#00FF00] text-[#00FF00]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Log</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trends')}
            className={`py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
              activeTab === 'trends'
                ? 'border-[#00FF00] text-[#00FF00]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Trends</span>
          </button>
        </div>

        {activeTab === 'log' && (
          <>
            {/* Add Entry Form */}
            <div className="mb-6 rounded-xl border border-[#00FF00]/30 bg-black p-4">
              <h3 className="text-sm font-medium text-slate-200 mb-4">Add New Entry</h3>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  {(['water', 'food', 'commute', 'sleep', 'screen', 'activity'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setNewEntryType(type)}
                      className={`min-h-[40px] rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-2 ${
                        newEntryType === type
                          ? 'border-[#00FF00] bg-[#00FF00]/15 text-[#00FF00]'
                          : 'border-white/10 bg-black text-slate-300 hover:border-[#00FF00]/60'
                      }`}
                    >
                      {getEntryIcon(type)}
                      <span>{getEntryLabel(type)}</span>
                    </button>
                  ))}
                </div>

                {/* Entry Type Specific Form */}
                <div className="space-y-3">
                  {/* Time Input - Only show for water, food, commute */}
                  {(newEntryType === 'water' || newEntryType === 'food' || newEntryType === 'commute') && (
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Time</label>
                      <div className="flex gap-2">
                        <input
                          type="time"
                          value={entryTime}
                          onChange={(e) => setEntryTime(e.target.value)}
                          className="flex-1 min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                        />
                        {!use24Hour && (
                          <div className="flex rounded-lg border border-[#00FF00]/30 overflow-hidden">
                            {(['AM', 'PM'] as const).map(period => (
                              <button
                                key={period}
                                type="button"
                                onClick={() => setEntryAmPm(period)}
                                className={`px-3 text-xs font-medium transition-colors ${
                                  entryAmPm === period
                                    ? 'bg-[#00FF00] text-black'
                                    : 'bg-black text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {period}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Water Form */}
                  {newEntryType === 'water' && (
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Amount</label>
                      <select
                        value={waterAmount}
                        onChange={(e) => setWaterAmount(e.target.value)}
                        className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                      >
                        {WATER_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Food Form */}
                  {newEntryType === 'food' && (
                    <>
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">Food Item</label>
                        <input
                          type="text"
                          value={foodItem}
                          onChange={(e) => setFoodItem(e.target.value)}
                          placeholder="What did you eat?"
                          className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">Type</label>
                          <select
                            value={foodType}
                            onChange={(e) => setFoodType(e.target.value as 'home' | 'outside')}
                            className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                          >
                            <option value="home">Home-cooked</option>
                            <option value="outside">Outside</option>
                          </select>
                        </div>
                        {foodType === 'outside' && (
                          <div>
                            <label className="block text-xs text-slate-300 mb-1">Restaurant Tier</label>
                            <select
                              value={restaurantTier}
                              onChange={(e) => setRestaurantTier(e.target.value)}
                              className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                            >
                              {RESTAURANT_TIERS.map(tier => (
                                <option key={tier.id} value={tier.id}>{tier.label}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Commute Form */}
                  {newEntryType === 'commute' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">Mode</label>
                        <select
                          value={commuteMode}
                          onChange={(e) => setCommuteMode(e.target.value)}
                          className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                        >
                          {COMMUTE_MODES.map(mode => (
                            <option key={mode.id} value={mode.id}>{mode.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">Duration (min)</label>
                        <input
                          type="number"
                          value={commuteDuration}
                          onChange={(e) => setCommuteDuration(e.target.value)}
                          placeholder="30"
                          className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Screen Form */}
                  {newEntryType === 'screen' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">Device</label>
                        <select
                          value={screenDevice}
                          onChange={(e) => setScreenDevice(e.target.value)}
                          className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                        >
                          {SCREEN_DEVICES.map(device => (
                            <option key={device.id} value={device.id}>{device.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">From</label>
                          <input
                            type="time"
                            value={screenFromTime}
                            onChange={(e) => setScreenFromTime(e.target.value)}
                            className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">To</label>
                          <input
                            type="time"
                            value={screenToTime}
                            onChange={(e) => setScreenToTime(e.target.value)}
                            className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sleep Form */}
                  {newEntryType === 'sleep' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">From</label>
                          <input
                            type="time"
                            value={sleepFromTime}
                            onChange={(e) => setSleepFromTime(e.target.value)}
                            className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">To</label>
                          <input
                            type="time"
                            value={sleepToTime}
                            onChange={(e) => setSleepToTime(e.target.value)}
                            className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">Quality (1-5)</label>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map(star => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setSleepQuality(star)}
                              className={`p-1 ${star <= sleepQuality ? 'text-yellow-400' : 'text-slate-600'}`}
                            >
                              <Star className="w-4 h-4 fill-current" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Activity Form */}
                  {newEntryType === 'activity' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">Activity Type</label>
                        <select
                          value={activityType}
                          onChange={(e) => setActivityType(e.target.value)}
                          className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                        >
                          {ACTIVITY_TYPES.map(activity => (
                            <option key={activity.id} value={activity.id}>{activity.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">From</label>
                          <input
                            type="time"
                            value={activityFromTime}
                            onChange={(e) => setActivityFromTime(e.target.value)}
                            className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">To</label>
                          <input
                            type="time"
                            value={activityToTime}
                            onChange={(e) => setActivityToTime(e.target.value)}
                            className="w-full min-h-[36px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                          />
                        </div>
                      </div>
                      {activityType === 'other' && (
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">Description</label>
                          <textarea
                            value={activityDescription}
                            onChange={(e) => setActivityDescription(e.target.value)}
                            rows={2}
                            placeholder="Describe your activity..."
                            className="w-full rounded-lg border border-[#00FF00]/30 bg-black px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00] resize-none"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={addEntry}
                    className="w-full min-h-[40px] mt-4 rounded-lg bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] transition-colors"
                  >
                    Add Entry
                  </button>
                </div>
              </div>

            {/* Entries List */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-slate-200">Today's Entries</h3>
              {entries.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">No entries yet. Add your first health entry!</p>
              ) : (
                entries.map(entry => (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-white/10 bg-black p-3 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#00FF00]/10 border border-[#00FF00]/25 flex items-center justify-center">
                        {getEntryIcon(entry.type)}
                      </div>
                      <div>
                        <p className="text-sm text-slate-200">{getEntryLabel(entry.type)}</p>
                        <p className="text-xs text-slate-400">
                          {entry.timestamp.toLocaleDateString('en-IN', { 
                            day: 'numeric', 
                            month: 'short', 
                            hour: '2-digit', 
                            minute: '2-digit',
                            hour12: !use24Hour
                          })} • {entry.value}
                        </p>
                        {entry.details && (
                          <p className="text-xs text-slate-500 mt-1">
                            {entry.details.type === 'outside' && `Restaurant: ${RESTAURANT_TIERS.find(t => t.id === entry.details?.restaurantTier)?.label}`}
                            {entry.details.quality && `Quality: ${entry.details.quality}/5`}
                            {entry.details.mode && `Mode: ${COMMUTE_MODES.find(m => m.id === entry.details?.mode)?.label}`}
                            {entry.details.device && `Device: ${SCREEN_DEVICES.find(d => d.id === entry.details?.device)?.label}`}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeEntry(entry.id)}
                      className="p-1 text-slate-500 hover:text-red-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        )}

{activeTab === 'trends' && (
          <div className="text-center py-8">
            <p className="text-sm text-slate-400">Weekly trends and analytics coming soon!</p>
          </div>
        )}
      </div>
    </div>
  );
}
