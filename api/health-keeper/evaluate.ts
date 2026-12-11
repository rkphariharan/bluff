import { evaluateHealthKeeperBasic } from '../../bluff/server/services/healthService.ts';
import { isAzureOpenAiConfigured } from '../../bluff/server/lib/llmClient.ts';
import { isQuickCommerceApiConfigured } from '../../bluff/server/services/quickCommerceService.ts';

export default async function handler(req: any, res: any) {
  // GET /api/health — status check (merged from api/health.ts)
  if (req.method === 'GET') {
    return res.json({
      status: 'ok',
      service: 'bluff-api',
      azureOpenAiConfigured: isAzureOpenAiConfigured(),
      quickCommerceKeyConfigured: isQuickCommerceApiConfigured(),
    });
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const body = req.body ?? {};
    const place = typeof body.place === 'string' ? body.place.trim().slice(0, 100) : 'Home / City';
    const waterLiters = Number(body.waterLiters);
    const foodNotes = typeof body.foodNotes === 'string' ? body.foodNotes.trim().slice(0, 600) : '';
    const homeCookedMeals = Number(body.homeCookedMeals);
    const outsideMeals = Number(body.outsideMeals);
    const outdoorNatureHours = Number(body.outdoorNatureHours);
    const acHours = Number(body.acHours);
    const commuteMinutes = Number(body.commuteMinutes);
    const sleepHours = Number(body.sleepHours);
    const screenHours = Number(body.screenHours);

    const evaluation = await evaluateHealthKeeperBasic({
      place: place || 'City / Home',
      waterLiters: Number.isFinite(waterLiters) ? Math.max(0, Math.min(12, waterLiters)) : 1.5,
      foodNotes,
      homeCookedMeals: Number.isFinite(homeCookedMeals) ? Math.max(0, Math.min(8, homeCookedMeals)) : 2,
      outsideMeals: Number.isFinite(outsideMeals) ? Math.max(0, Math.min(8, outsideMeals)) : 0,
      outdoorNatureHours: Number.isFinite(outdoorNatureHours) ? Math.max(0, Math.min(16, outdoorNatureHours)) : 0.5,
      acHours: Number.isFinite(acHours) ? Math.max(0, Math.min(24, acHours)) : 4,
      commuteMode: body.commuteMode === 'bike' || body.commuteMode === 'car' || body.commuteMode === 'public_transit' || body.commuteMode === 'walk_wfh' ? body.commuteMode : 'walk_wfh',
      commuteMinutes: Number.isFinite(commuteMinutes) ? Math.max(0, Math.min(600, commuteMinutes)) : 20,
      sleepHours: Number.isFinite(sleepHours) ? Math.max(0, Math.min(20, sleepHours)) : 7,
      sleepRested: body.sleepRested === 'rested' || body.sleepRested === 'tired' || body.sleepRested === 'moderate' ? body.sleepRested : 'moderate',
      screenHours: Number.isFinite(screenHours) ? Math.max(0, Math.min(24, screenHours)) : 5,
      deviceType: body.deviceType === 'smartphone' || body.deviceType === 'laptop' || body.deviceType === 'tablet_tv' || body.deviceType === 'mixed' ? body.deviceType : 'smartphone',
      checkInWindow: body.checkInWindow === 'evening' ? 'evening' : 'midday',
    });
    res.json(evaluation);
  } catch (err) {
    res.status(422).json({ error: err instanceof Error ? err.message : 'Unable to evaluate Health Keeper check-in.' });
  }
}
