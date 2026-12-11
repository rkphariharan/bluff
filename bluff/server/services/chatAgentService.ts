import { generateStructuredJson } from '../lib/llmClient.ts';
import { getProductDetailsExa, searchNewsExa } from './exaService.ts';
import type { ChatAgentResponse, ComparisonResponse, NewsArticle, QueueProductIntent } from '../../src/types/bluff.ts';

export interface ChatTurnInput {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  userName?: string;
  city?: string;
  pincode?: string;
  activeComparison?: ComparisonResponse | null;
  lastHealthEval?: {
    overallScorePct: number;
    pillars: { air: number; water: number; food: number; sleep: number };
    summary: string;
    suggestions: string[];
    screenBalanceNote: string;
  } | null;
  recentReviews?: Array<{
    productName: string;
    rating: number;
    reviewText: string;
    userName: string;
  }> | null;
}

export async function runBluffProductChat(
  input: ChatTurnInput
): Promise<ChatAgentResponse> {
  const historyText = (input.history ?? [])
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'User' : 'BLUFF'}: ${m.text}`)
    .join('\n');

  const comparisonSummary = input.activeComparison
    ? `Active price comparison table on user's screen right now:
Product: "${input.activeComparison.query}" (${input.activeComparison.vertical}, PIN ${input.activeComparison.pincode ?? input.pincode ?? '560001'})
Summary: ${input.activeComparison.summary}
All platform prices:
${input.activeComparison.offers
        .map((o) => `  ${o.platform}: ${o.priceDisplay}${o.isBestDeal ? ' [BEST DEAL]' : ''} | ${o.eta} | ${o.rating ? `⭐${o.rating}` : 'no rating'} | ${o.offerNote !== '—' ? o.offerNote : ''} | ${o.availabilityNote}`)
        .join('\n')}`
    : 'No active comparison table on screen right now.';

  const healthContext = input.lastHealthEval
    ? `User's latest Health Keeper check-in result:
Overall score: ${input.lastHealthEval.overallScorePct}/100
Pillars — Air: ${input.lastHealthEval.pillars.air}, Water: ${input.lastHealthEval.pillars.water}, Food: ${input.lastHealthEval.pillars.food}, Sleep: ${input.lastHealthEval.pillars.sleep}
Summary: ${input.lastHealthEval.summary}
Suggestions: ${input.lastHealthEval.suggestions.join('; ')}
Screen balance: ${input.lastHealthEval.screenBalanceNote}`
    : '';

  const reviewContext = input.recentReviews && input.recentReviews.length > 0
    ? `Community product reviews available:
${input.recentReviews.map((r) => `- ${r.productName}: ${r.rating}/5 — "${r.reviewText.slice(0, 120)}" (by ${r.userName})`).join('\n')}`
    : '';

  const userContext = [
    input.userName ? `Shopper name: ${input.userName}` : 'Shopper: Guest',
    input.pincode ? `Delivery location: ${input.city ?? ''} (PIN ${input.pincode})` : '',
    comparisonSummary,
    healthContext,
    reviewContext,
    historyText ? `Recent conversation:\n${historyText}` : '',
    `Latest user message: "${input.message.trim()}"`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const parsed = await generateStructuredJson<{
    reply?: string;
    isProductRelated?: boolean;
    suggestedSearchQuery?: string;
    suggestedProducts?: string[];
    suggestedVertical?: 'ecom' | 'qcom';
    autoTriggerCompare?: boolean;
    autoTriggerDrilldown?: boolean;
    drilldownBrand?: string;
    drilldownCategory?: string;
    drilldownProductType?: string;
    drilldownVertical?: 'ecom' | 'qcom';
    needsExaFallback?: boolean;
    newsQuery?: string;
    autoTriggerFood?: boolean;
    foodQuery?: string;
    autoTriggerRide?: boolean;
    rideFrom?: string;
    rideTo?: string;
    suggestedQueueItems?: Array<{
      rawText: string;
      normalizedProduct: string;
      vertical: 'ecom' | 'qcom';
      category: string;
      brand?: string;
      filledAttributes?: Array<{ key: string; value: string }>;
      missingSlots?: Array<{
        key: string;
        label: string;
        prompt: string;
        options: string[];
        required: boolean;
      }>;
      readyToSearch: boolean;
      composedQuery: string;
    }>;
  }>({
    systemInstruction: `You are BLUFF's sharp, casual Indian product assistant with deep knowledge of consumer electronics, appliances, grocery, fashion, and all Indian market products.

TONE & STYLE:
- Casual, natural, direct — talk like a knowledgeable friend.
- Crisp answers: 1–3 sentences for quick questions, up to 4 bullet points for spec comparisons.
- Use your own training knowledge to answer product questions confidently. Do NOT say "I don't know" for common products.

SCOPE — you answer ALL of these:
- Product specs, features, comparisons (phones, laptops, TVs, appliances, grocery, fashion, anything consumer)
- Price estimates, value-for-money opinions, which is better
- Indian E-commerce / Quick Commerce platforms and delivery
- Health Keeper results (if provided above)
- Product reviews (if provided above)
- Greetings: welcome casually, ask what they want to bluff today

SCOPE — you DENY these (isProductRelated: false, 1 polite sentence):
- Coding, math, politics, weather, jokes, general trivia, medical advice unrelated to products
- Anything not about consumer products, shopping, or the user's health/review data above

FOOD & NUTRITION IN CHAT:
- When user asks about food, nutrition, recipes, calories, ingredients (e.g. "what is the nutrition in biryani", "how to make butter chicken", "is pizza healthy", "calories in dosa"):
  - Answer directly from your knowledge — nutrition facts, recipe overview, health tips
  - isProductRelated: true
  - If user wants to ORDER food ("order biryani", "I want pizza", "find restaurants near me"), set autoTriggerFood: true with foodQuery (e.g. "biryani")

RIDE & TRAVEL IN CHAT:
- When user asks about travel between two places (e.g. "how long from Mylapore to Guindy", "cab fare from T Nagar to airport", "how much will Ola cost from X to Y"):
  - Use your knowledge to estimate distance, time, and approximate fare ranges for Indian cities
  - Set newsQuery to fetch live traffic info (e.g. "Mylapore to Guindy traffic today Chennai")
  - isProductRelated: true
  - If user wants to BOOK a ride ("book a cab", "compare Ola Uber"), set autoTriggerRide: true with rideFrom and rideTo

PRODUCT SPECS IN CHAT (IMPORTANT):
- When user asks about specs, features, or details of a product that is currently in the active comparison table above:
  - Give a comprehensive answer: key specs, standout features, pros/cons, who it's best for
  - Use bullet points for specs (display, processor, camera, battery, RAM/storage, special features)
  - Reference the prices from the active comparison table in your reply (e.g. "It's available on Flipkart at ₹79,999 and Amazon at ₹81,999 as shown in the comparison")
  - Set suggestedSearchQuery to the product name so user can trigger a fresh compare if needed
- When user selects multiple products and asks to compare specs: give a side-by-side spec comparison in bullet points, then reference prices from the comparison table

DRILL-DOWN TRIGGER:
- When user asks about a brand + product type to explore options (e.g. "tell me about Samsung washing machine", "show me Apple iPhone options", "what OnePlus phones are there"):
  - Set autoTriggerDrilldown: true, drilldownBrand, drilldownCategory (catalog category like "Electronics" or "Home & Kitchen"), drilldownProductType (specific product type like "Smartphones", "Washing Machines", "Laptops"), drilldownVertical
  - In reply: tell them you're loading the product tiles
  - Do NOT set autoTriggerCompare

NEWS QUERY:
- When user asks about current events, news, what happened, what did someone say/do recently (e.g. "what did Modi say in Canada today", "latest news about iPhone 17", "what happened with Zomato"):
  - Set newsQuery to a clean search query for Exa (e.g. "Modi Canada visit", "iPhone 17 launch news", "Zomato latest news")
  - isProductRelated: true (news about products/companies is relevant)
  - In reply: tell them you're fetching the latest news

DEEP SPEC FALLBACK:
- Only set needsExaFallback: true for very specific technical specs you are genuinely uncertain about (e.g. exact RPM of a specific washing machine model, exact battery capacity of a niche product). For common specs of popular products, answer from your own knowledge.

MULTI-ITEM PRICE COMPARISON:
- When user asks to compare/check prices for 2+ items: set autoTriggerCompare: true, populate suggestedQueueItems.
- Complete items (brand+product+variant): readyToSearch: true.
- Incomplete items: readyToSearch: false, include 1–3 missingSlots with Indian market options.

SINGLE ITEM PRICE CHECK:
- Populate suggestedSearchQuery + suggestedVertical.
- If user explicitly asks to compare prices: set autoTriggerCompare: true.

Return ONLY valid JSON:
{
  "reply": string,
  "isProductRelated": boolean,
  "suggestedSearchQuery": string,
  "suggestedProducts": string[],
  "suggestedVertical": "ecom" | "qcom",
  "autoTriggerCompare": boolean,
  "autoTriggerDrilldown": boolean,
  "drilldownBrand": string,
  "drilldownCategory": string,
  "drilldownProductType": string,
  "drilldownVertical": "ecom" | "qcom",
  "needsExaFallback": boolean,
  "newsQuery": string,
  "autoTriggerFood": boolean,
  "foodQuery": string,
  "autoTriggerRide": boolean,
  "rideFrom": string,
  "rideTo": string,
  "suggestedQueueItems": [
    {
      "rawText": string,
      "normalizedProduct": string,
      "vertical": "ecom" | "qcom",
      "category": string,
      "brand": string,
      "filledAttributes": [{"key": string, "value": string}],
      "missingSlots": [{"key": string, "label": string, "prompt": string, "options": string[], "required": boolean}],
      "readyToSearch": boolean,
      "composedQuery": string
    }
  ]
}`,
    userContent: userContext,
    maxTokens: 2000,

  });

  const cleanProducts = Array.isArray(parsed.suggestedProducts)
    ? parsed.suggestedProducts.map((p) => String(p).trim()).filter(Boolean).slice(0, 3)
    : [];

  const queueItems: QueueProductIntent[] = Array.isArray(parsed.suggestedQueueItems)
    ? parsed.suggestedQueueItems
        .filter((q) => q && (q.normalizedProduct || q.rawText))
        .slice(0, 8)
        .map((q, idx) => {
          const filled: Record<string, string> = {};
          for (const attr of q.filledAttributes ?? []) {
            if (attr.key && attr.value) filled[attr.key] = attr.value;
          }
          const slots = (q.missingSlots ?? [])
            .filter((s) => s.key && s.label && Array.isArray(s.options) && s.options.length > 0)
            .slice(0, 3)
            .map((s) => ({
              key: String(s.key).trim(),
              label: String(s.label).trim(),
              prompt: String(s.prompt || `Select ${s.label}:`).trim(),
              options: s.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 6),
              required: s.required !== false,
            }));
          return {
            id: `chat-q-${Date.now()}-${idx}`,
            rawText: (q.rawText || q.normalizedProduct).trim(),
            normalizedProduct: (q.normalizedProduct || q.rawText).trim(),
            vertical: q.vertical === 'ecom' ? 'ecom' : 'qcom',
            category: (q.category || 'General').trim(),
            brand: q.brand?.trim() || undefined,
            filledAttributes: filled,
            missingSlots: slots,
            readyToSearch: Boolean(q.readyToSearch || slots.length === 0),
            composedQuery: (q.composedQuery || q.normalizedProduct || q.rawText).trim(),
          };
        })
    : [];

  // Exa fallback for deep spec questions
  let finalReply = typeof parsed.reply === 'string' && parsed.reply.trim()
    ? parsed.reply.trim()
    : 'Ask me anything about products, specs, or tell me which items you want to compare prices for.';

  if (parsed.needsExaFallback && parsed.suggestedSearchQuery) {
    try {
      const exaDetails = await getProductDetailsExa(parsed.suggestedSearchQuery, 3);
      if (exaDetails.length > 0) {
        const extraInfo = exaDetails
          .slice(0, 2)
          .map((d) => `${d.title}: ${d.summary}`)
          .join(' | ');
        finalReply = `${finalReply}\n\nFrom the web: ${extraInfo}`;
      }
    } catch {
      // Exa fallback failed silently, use LLM reply as-is
    }
  }

  // News query via Exa
  let newsArticles: NewsArticle[] | undefined;
  if (parsed.newsQuery?.trim()) {
    try {
      const exaNews = await searchNewsExa(parsed.newsQuery.trim(), 8);
      newsArticles = exaNews.map((a) => ({
        title: a.title,
        url: a.url,
        publishedDate: a.publishedDate,
        source: a.source,
        summary: a.summary,
        imageUrl: a.imageUrl,
        sources: a.sources,
      }));
      if (newsArticles.length > 0) {
        finalReply = `${finalReply}\n\nHere's what I found:`;
      }
    } catch {
      // Exa news failed silently
    }
  }

  return {
    reply: finalReply,
    isProductRelated: parsed.isProductRelated !== false,
    suggestedSearchQuery:
      parsed.suggestedSearchQuery && parsed.suggestedSearchQuery.trim()
        ? parsed.suggestedSearchQuery.trim()
        : undefined,
    suggestedProducts: cleanProducts.length > 1 ? cleanProducts : undefined,
    suggestedVertical:
      parsed.suggestedVertical === 'qcom' || parsed.suggestedVertical === 'ecom'
        ? parsed.suggestedVertical
        : undefined,
    suggestedQueueItems: queueItems.length > 1 ? queueItems : undefined,
    autoTriggerCompare: Boolean(
      parsed.autoTriggerCompare &&
        (parsed.suggestedSearchQuery?.trim() || queueItems.length > 1)
    ),
    autoTriggerDrilldown: Boolean(parsed.autoTriggerDrilldown && parsed.drilldownBrand),
    drilldownBrand: parsed.drilldownBrand?.trim() || undefined,
    drilldownCategory: parsed.drilldownCategory?.trim() || undefined,
    drilldownProductType: parsed.drilldownProductType?.trim() || undefined,
    drilldownVertical:
      parsed.drilldownVertical === 'qcom' || parsed.drilldownVertical === 'ecom'
        ? parsed.drilldownVertical
        : undefined,
    newsQuery: parsed.newsQuery?.trim() || undefined,
    newsArticles,
    autoTriggerFood: Boolean(parsed.autoTriggerFood && parsed.foodQuery),
    foodQuery: parsed.foodQuery?.trim() || undefined,
    autoTriggerRide: Boolean(parsed.autoTriggerRide),
    rideFrom: parsed.rideFrom?.trim() || undefined,
    rideTo: parsed.rideTo?.trim() || undefined,
  };
}
