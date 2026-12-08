import { Type } from '@google/genai';
import { generateStructuredJson } from '../lib/llmClient.ts';
import type { ChatAgentResponse, ComparisonResponse, QueueProductIntent } from '../../src/types/bluff.ts';

export interface ChatTurnInput {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  userName?: string;
  city?: string;
  pincode?: string;
  activeComparison?: ComparisonResponse | null;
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
Query: "${input.activeComparison.query}" (${input.activeComparison.vertical}, PIN ${input.activeComparison.pincode ?? input.pincode ?? '560001'})
Summary: ${input.activeComparison.summary}
Top offers: ${input.activeComparison.offers
        .slice(0, 5)
        .map((o) => `${o.platform}: ${o.priceDisplay} (${o.eta}, ${o.availabilityNote})`)
        .join(' | ')}`
    : 'No active comparison table on screen right now.';

  const userContext = [
    input.userName ? `Shopper name: ${input.userName}` : 'Shopper: Guest',
    input.pincode ? `Delivery location: ${input.city ?? ''} (PIN ${input.pincode})` : '',
    comparisonSummary,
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
    systemInstruction: `You are BLUFF's sharp, casual Indian product assistant.

TONE & STYLE:
- Casual, natural, direct — talk like a knowledgeable friend helping them decide what to buy in India.
- Keep answers crisp and precise (1–3 short sentences for quick questions, or up to 4 tight bullet points when comparing specs).

STRICT PRODUCT-ONLY GUARDRAIL:
- You ONLY answer questions about consumer products, specs, comparisons between products, variants, pricing/value, delivery options, or Indian E-commerce / Quick Commerce stores.
- For greetings ("hi", "hey", "hello"), welcome them casually (using their name if provided), tell them they can ask any question about products, specs, or price comparisons, and ask what they are looking to bluff today (isProductRelated: true).
- If the user asks ANY unrelated non-product question (coding, math homework, politics, weather, jokes, medical advice, general trivia, history, etc.), set isProductRelated: false and politely decline in 1 crisp sentence steering back to products.

INTELLIGENT MULTI-ITEM & BROKEN-KEYWORD HOME SCREEN HANDOFF (CRITICAL):
- Users frequently ask in natural speech for MULTIPLE products at once, with some incomplete/broken and some complete — for example:
  "Give me price comparison for keyboard, milk, kellogs, britannia sweet bread, milky mist salted butter 200g"
- Whenever the user asks to check/compare prices for 2 or more items in a list:
  - Set isProductRelated: true and autoTriggerCompare: true.
  - Populate "suggestedQueueItems" with ONE entry per distinct item, properly categorized (e.g. "Electronics", "Dairy & Bakery", "Breakfast & Cereals", "Staples & Grocery", "Snacks & Beverages"):
    - Any COMPLETE item (brand + product + variant/pack weight, e.g. "milky mist salted butter 200g"): set readyToSearch: true, missingSlots: [], composedQuery: "Milky Mist Salted Butter 200g".
    - Any BROKEN/INCOMPLETE item (e.g. "keyboard", "milk", "kellogs", "britannia sweet bread"): set readyToSearch: false and include 1–3 concise missingSlots (with 3–6 Indian market options each for Brand, Product Type/Flavour, Pack Weight/Connectivity) so the user can tap tiles on the home screen down to the exact item before comparing!
  - Also tell the user clearly in "reply" which items are already comparing live and which broken items now have quick selector tiles waiting on the home screen.
- For single-item or head-to-head spec comparisons ("iPhone 17 vs Galaxy S25", "tell me specs of oneplus 13"):
  - Give a crisp spec comparison or answer.
  - Populate suggestedSearchQuery & suggestedVertical ("ecom" or "qcom").
  - If they explicitly ask to check/compare prices ("check its price", "compare prices for both", "bluff it"), set autoTriggerCompare: true (and suggestedProducts if 2-3 specific models).

Return ONLY valid JSON:
{
  "reply": string,
  "isProductRelated": boolean,
  "suggestedSearchQuery": string,
  "suggestedProducts": string[],
  "suggestedVertical": "ecom" | "qcom",
  "autoTriggerCompare": boolean,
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
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        reply: { type: Type.STRING },
        isProductRelated: { type: Type.BOOLEAN },
        suggestedSearchQuery: { type: Type.STRING },
        suggestedProducts: { type: Type.ARRAY, items: { type: Type.STRING } },
        suggestedVertical: { type: Type.STRING, enum: ['ecom', 'qcom'] },
        autoTriggerCompare: { type: Type.BOOLEAN },
      },
      required: ['reply', 'isProductRelated'],
    },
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

  return {
    reply:
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'Ask me anything about products, specs, or tell me which items you want to compare prices for.',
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
  };
}
