import { Type } from '@google/genai';
import { generateStructuredJson } from '../lib/llmClient.ts';
import type {
  HealthKeeperBasicInput,
  HealthKeeperEvaluation,
} from '../../src/types/bluff.ts';

function clampPct(value: number): number {
  return Math.max(5, Math.min(100, Math.round(value)));
}

function scoreWater(liters: number, window: 'midday' | 'evening'): number {
  const target = window === 'midday' ? 1.5 : 2.6;
  const ratio = Math.max(0, liters) / target;
  if (ratio >= 1) return clampPct(94 + Math.min(6, (ratio - 1) * 10));
  if (ratio >= 0.75) return clampPct(74 + ((ratio - 0.75) / 0.25) * 20);
  if (ratio >= 0.5) return clampPct(52 + ((ratio - 0.5) / 0.25) * 22);
  return clampPct(18 + (ratio / 0.5) * 34);
}

function scoreAir(input: HealthKeeperBasicInput): number {
  let score = 52;
  // Outdoor nature time gives strong fresh-air bonus
  score += Math.min(34, input.outdoorNatureHours * 22);

  // Prolonged AC without fresh air reduces air quality balance slightly
  if (input.acHours > 4) {
    score -= Math.min(18, (input.acHours - 4) * 3);
  } else if (input.acHours <= 2) {
    score += 4;
  }

  // Commute mode & duration adjustment
  if (input.commuteMode === 'walk_wfh') {
    score += 10;
  } else if (input.commuteMode === 'bike') {
    const mins = Math.max(0, input.commuteMinutes);
    score -= Math.min(18, Math.round(mins * 0.28));
  } else if (input.commuteMode === 'public_transit') {
    score -= Math.min(8, Math.round(input.commuteMinutes * 0.12));
  } else if (input.commuteMode === 'car') {
    score -= Math.min(6, Math.round(input.commuteMinutes * 0.08));
  }

  return clampPct(score);
}

function scoreFoodBase(input: HealthKeeperBasicInput): number {
  const totalMeals = Math.max(1, input.homeCookedMeals + input.outsideMeals);
  const homeRatio = input.homeCookedMeals / totalMeals;
  let score = 48 + homeRatio * 38;

  const text = input.foodNotes.toLowerCase();
  if (/\b(salad|fruit|fruits|veg|vegetables|dal|roti|millet|oats|eggs|curd|yogurt|sprouts|idli|dosa|soup|nuts)\b/.test(text)) {
    score += 10;
  }
  if (/\b(fried|chips|pizza|burger|soda|cola|cake|pastry|sweet|biryani|fast food|packaged)\b/.test(text)) {
    score -= 12;
  }
  return clampPct(score);
}

function scoreSleep(hours: number, rested: 'rested' | 'moderate' | 'tired'): number {
  let score = 60;
  if (hours >= 7 && hours <= 8.5) {
    score = 94;
  } else if (hours > 8.5 && hours <= 9.5) {
    score = 86;
  } else if (hours >= 6 && hours < 7) {
    score = 74;
  } else if (hours >= 5 && hours < 6) {
    score = 52;
  } else if (hours < 5) {
    score = 32;
  } else {
    score = 72;
  }

  if (rested === 'rested') score += 5;
  if (rested === 'tired') score -= 12;
  return clampPct(score);
}

function computeScreenAdjustment(input: HealthKeeperBasicInput): {
  delta: number;
  fallbackNote: string;
} {
  if (input.screenHours <= 3.5) {
    return { delta: 4, fallbackNote: 'Screen exposure is well balanced today.' };
  }
  if (input.screenHours <= 6.5) {
    return {
      delta: -2,
      fallbackNote: 'Moderate screen time — follow 20-20-20 eye breaks every hour.',
    };
  }
  const penalty = input.deviceType === 'smartphone' ? -9 : -6;
  return {
    delta: penalty,
    fallbackNote: `High ${input.deviceType.replace('_', '/')} screen time (${input.screenHours}h) — step away from screens before sleep.`,
  };
}

export async function evaluateHealthKeeperBasic(
  input: HealthKeeperBasicInput
): Promise<HealthKeeperEvaluation> {
  const waterScore = scoreWater(input.waterLiters, input.checkInWindow);
  const airScore = scoreAir(input);
  const foodBaseScore = scoreFoodBase(input);
  const sleepScore = scoreSleep(input.sleepHours, input.sleepRested);
  const screenAdj = computeScreenAdjustment(input);

  let foodAdjustment = 0;
  let screenBalanceNote = screenAdj.fallbackNote;
  let summary = '';
  let suggestions: string[] = [];

  try {
    const llm = await generateStructuredJson<{
      foodAdjustment?: number;
      screenBalanceNote?: string;
      summary?: string;
      suggestions?: string[];
    }>({
      systemInstruction: `You are Health Keeper Basic Mode's wellness habit evaluator.
You ONLY assess general daily lifestyle habits across 4 pillars: Air, Water, Food, Sleep, plus Screen balance.
STRICT RULES:
- Never diagnose medical conditions, prescribe treatments, or claim clinical authority.
- Never recommend or link any shopping products, supplements, or apps.
- Provide practical, encouraging ${input.checkInWindow === 'midday' ? 'mid-day' : 'evening'} adjustments based on the user's real inputs.
- Set foodAdjustment strictly between -12 and +12 based on foodNotes quality.
- Return ONLY JSON:
  {
    "foodAdjustment": number,
    "screenBalanceNote": string,
    "summary": string,
    "suggestions": string[] (3 crisp actionable habit tips for the rest of today)
  }`,
      userContent: JSON.stringify({
        place: input.place,
        checkInWindow: input.checkInWindow,
        waterLiters: input.waterLiters,
        foodNotes: input.foodNotes,
        homeCookedMeals: input.homeCookedMeals,
        outsideMeals: input.outsideMeals,
        outdoorNatureHours: input.outdoorNatureHours,
        acHours: input.acHours,
        commuteMode: input.commuteMode,
        commuteMinutes: input.commuteMinutes,
        sleepHours: input.sleepHours,
        sleepRested: input.sleepRested,
        screenHours: input.screenHours,
        deviceType: input.deviceType,
        ruleBaselineScores: {
          air: airScore,
          water: waterScore,
          foodBase: foodBaseScore,
          sleep: sleepScore,
        },
      }),
      geminiSchema: {
        type: Type.OBJECT,
        properties: {
          foodAdjustment: { type: Type.NUMBER },
          screenBalanceNote: { type: Type.STRING },
          summary: { type: Type.STRING },
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['foodAdjustment', 'screenBalanceNote', 'summary', 'suggestions'],
      },
    });

    if (typeof llm.foodAdjustment === 'number' && Number.isFinite(llm.foodAdjustment)) {
      foodAdjustment = Math.max(-12, Math.min(12, Math.round(llm.foodAdjustment)));
    }
    if (llm.screenBalanceNote?.trim()) {
      screenBalanceNote = llm.screenBalanceNote.trim();
    }
    if (llm.summary?.trim()) {
      summary = llm.summary.trim();
    }
    if (Array.isArray(llm.suggestions) && llm.suggestions.length > 0) {
      suggestions = llm.suggestions.map((s) => s.trim()).filter(Boolean).slice(0, 4);
    }
  } catch {
    // Deterministic rules handle evaluation smoothly when LLM is unavailable
  }

  const finalFoodScore = clampPct(foodBaseScore + foodAdjustment);
  const weightedAverage =
    airScore * 0.25 +
    waterScore * 0.25 +
    finalFoodScore * 0.25 +
    sleepScore * 0.25 +
    screenAdj.delta;
  const overallScorePct = clampPct(weightedAverage);

  if (!summary) {
    summary = `Today you scored ${overallScorePct}% on healthy basic habits (${input.checkInWindow} check-in).`;
  }

  if (suggestions.length === 0) {
    suggestions = [
      waterScore < 80
        ? `Drink 1–2 glasses of water over the next couple of hours to lift your hydration score (${waterScore}%).`
        : 'Hydration is on track — keep sipping steadily until evening.',
      airScore < 75
        ? `Spend 15–20 minutes outdoors in fresh air away from AC or traffic to raise your Air score (${airScore}%).`
        : 'Great fresh-air balance today — keep outdoor light/air breaks consistent.',
      sleepScore < 75 || input.screenHours > 6
        ? 'Dim screens 45 minutes before bed tonight to protect sleep recovery.'
        : 'Keep meal portions balanced with fibre and protein for steady energy.',
    ];
  }

  return {
    id: `hk-${Date.now()}`,
    createdAt: new Date().toISOString(),
    overallScorePct,
    pillars: {
      air: airScore,
      water: waterScore,
      food: finalFoodScore,
      sleep: sleepScore,
    },
    screenBalanceNote,
    summary,
    suggestions,
    disclaimer:
      'Wellness indicator for daily habit awareness only (not medical advice). Scoring thresholds are MVP defaults and should be validated with a health professional before public launch.',
    inputSnapshot: input,
  };
}
