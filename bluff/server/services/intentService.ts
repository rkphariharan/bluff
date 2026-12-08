import { Type } from '@google/genai';
import { generateStructuredJson } from '../lib/llmClient.ts';
import type { IntentAnalysisResponse, IntentSlot, QueueProductIntent } from '../../src/types/bluff.ts';

export interface AnalyzeIntentInput {
  query: string;
  vertical?: 'ecom' | 'qcom';
  category?: string;
  brand?: string;
  filledSlots?: Record<string, string>;
  skippedSlots?: string[];
}

function normalizeSlots(
  rawSlots: Array<{
    key?: string;
    label?: string;
    prompt?: string;
    options?: string[];
    required?: boolean;
  }> = [],
  filledMap: Record<string, string> = {},
  skipped: string[] = []
): IntentSlot[] {
  const blockedKeys = new Set([
    ...Object.keys(filledMap).map((k) => k.toLowerCase()),
    ...skipped.map((k) => k.toLowerCase()),
  ]);

  return rawSlots
    .filter((s) => s.key && s.label && Array.isArray(s.options) && s.options.length > 0)
    .filter((s) => !blockedKeys.has(s.key!.toLowerCase()))
    .slice(0, 3)
    .map((s) => ({
      key: String(s.key).trim(),
      label: String(s.label).trim(),
      prompt: String(s.prompt || `Select ${s.label}:`).trim(),
      options: (s.options ?? []).map((o) => String(o).trim()).filter(Boolean).slice(0, 6),
      required: s.required !== false,
    }));
}

export async function analyzeSearchIntent(
  input: AnalyzeIntentInput
): Promise<IntentAnalysisResponse> {
  const contextLines = [
    `Raw user keyword/query: "${input.query.trim()}"`,
    input.vertical ? `Selected vertical tab: ${input.vertical}` : '',
    input.category ? `Selected category: ${input.category}` : '',
    input.brand ? `Selected brand: ${input.brand}` : '',
    input.filledSlots && Object.keys(input.filledSlots).length > 0
      ? `Already selected attributes: ${JSON.stringify(input.filledSlots)}`
      : '',
    input.skippedSlots && input.skippedSlots.length > 0
      ? `User explicitly skipped these attributes (do NOT ask for them again): ${input.skippedSlots.join(', ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const parsed = await generateStructuredJson<{
    queryMode?: 'search' | 'chat';
    chatPrompt?: string;
    normalizedProduct?: string;
    detectedVertical?: 'ecom' | 'qcom';
    detectedCategory?: string;
    detectedBrand?: string;
    comparisonProducts?: string[];
    filledAttributes?: Array<{ key: string; value: string }>;
    missingSlots?: Array<{
      key: string;
      label: string;
      prompt: string;
      options: string[];
      required: boolean;
    }>;
    queueItems?: Array<{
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
    readyToSearch?: boolean;
    composedQuery?: string;
  }>({
    systemInstruction: `You are BLUFF's Indian commerce intent engine.
Your job is to classify what the user typed in the Search bar, decompose multi-item lists if any, and ensure incomplete/broken product queries ask progressive narrowing tiles down to the last distinguishing spec.

Rules:
1. QUERY MODE DETECTION:
   - Set queryMode = "chat" if the user asked an open-ended question, greeting, advice request, or general inquiry (e.g. "hi", "which is better iphone 17 or s25?", "what is difference between toned and full cream milk?", "suggest best headphones under 20k"). Set readyToSearch = false, missingSlots = [], queueItems = [].
   - Set queryMode = "search" for product keywords, broken product lists, or price comparison requests (e.g. "keyboard", "milk", "milky mist salted butter 200g", "keyboard, milk, kellogs, britannia sweet bread, milky mist salted butter 200g").

2. MULTI-ITEM SHOPPING / BROKEN-KEYWORD QUEUE (IMPORTANT):
   - When the user enters 2 or more distinct items to check/compare (e.g. "keyboard, milk, kellogs, britannia sweet bread, milky mist salted butter 200g" or "milk and bread and butter"):
     - Populate "queueItems" with ONE entry per distinct item.
     - Classify EACH item's category cleanly ("Electronics", "Dairy & Bakery", "Breakfast & Cereals", "Snacks & Beverages", "Staples & Grocery", "Apparels", etc.) and vertical ("qcom" vs "ecom").
     - For complete items that already have brand + product/type + pack size/model (e.g. "milky mist salted butter 200g"): set readyToSearch = true, missingSlots = [], composedQuery = "Milky Mist Salted Butter 200g".
     - For broken/incomplete items (e.g. "keyboard", "milk", "kellogs", "britannia sweet bread"): set readyToSearch = false and provide 1 to 3 crisp missingSlots tiles so the user can pick brand, product variant/type, and pack size/connectivity/storage down to the exact final product!
   - If they only typed a strict head-to-head comparison of 2 specific models ("iphone 17 vs galaxy s25"), populate comparisonProducts (["Apple iPhone 17", "Samsung Galaxy S25"]), set readyToSearch = true, queueItems = [].

3. SINGLE-ITEM PROGRESSIVE COMPLETION (NO BLIND GUESSING FOR BROAD KEYWORDS):
   - For single items: fix spelling & expand partial names cleanly without duplicating brand ("galaxy s25" -> "Samsung Galaxy S25").
   - If the query is already exact/complete down to its key variant/pack size (e.g. "Apple iPhone 17 Pro Max 256GB", "Milky Mist Salted Butter 200g", "Amul Taaza 1L", "Sony WH-1000XM6"), set readyToSearch = true and missingSlots = [].
   - If the query is broken or missing final distinguishing specs (e.g. "keyboard", "milk", "kellogs", "britannia sweet bread", "samsung", "shoes", "iphone 17" without storage): set readyToSearch = false and provide 1 to 3 missingSlots with concrete Indian market options (3–6 realistic options each) for Brand / Type / Variant / Pack Size / Storage so the user can fill tiles down to the exact item!
   - Never re-ask any attribute already present in filledSlots or skippedSlots.

Return ONLY valid JSON with keys:
{
  "queryMode": "search" | "chat",
  "chatPrompt": string,
  "normalizedProduct": string,
  "detectedVertical": "ecom" | "qcom",
  "detectedCategory": string,
  "detectedBrand": string,
  "comparisonProducts": string[],
  "filledAttributes": [{"key": string, "value": string}],
  "missingSlots": [{"key": string, "label": string, "prompt": string, "options": string[], "required": boolean}],
  "queueItems": [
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
  ],
  "readyToSearch": boolean,
  "composedQuery": string
}`,
    userContent: contextLines,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        queryMode: { type: Type.STRING, enum: ['search', 'chat'] },
        chatPrompt: { type: Type.STRING },
        normalizedProduct: { type: Type.STRING },
        detectedVertical: { type: Type.STRING, enum: ['ecom', 'qcom'] },
        detectedCategory: { type: Type.STRING },
        detectedBrand: { type: Type.STRING },
        comparisonProducts: { type: Type.ARRAY, items: { type: Type.STRING } },
        filledAttributes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: { key: { type: Type.STRING }, value: { type: Type.STRING } },
            required: ['key', 'value'],
          },
        },
        missingSlots: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              key: { type: Type.STRING },
              label: { type: Type.STRING },
              prompt: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              required: { type: Type.BOOLEAN },
            },
            required: ['key', 'label', 'prompt', 'options', 'required'],
          },
        },
        readyToSearch: { type: Type.BOOLEAN },
        composedQuery: { type: Type.STRING },
      },
      required: [
        'queryMode',
        'normalizedProduct',
        'detectedVertical',
        'detectedCategory',
        'filledAttributes',
        'missingSlots',
        'readyToSearch',
        'composedQuery',
      ],
    },
  });

  const filledMap: Record<string, string> = {};
  for (const entry of parsed.filledAttributes ?? []) {
    if (entry.key && entry.value) {
      filledMap[entry.key] = entry.value;
    }
  }

  const queueItems: QueueProductIntent[] = (parsed.queueItems ?? [])
    .filter((q) => q && (q.normalizedProduct || q.rawText))
    .slice(0, 8)
    .map((q, idx) => {
      const itemFilled: Record<string, string> = {};
      for (const attr of q.filledAttributes ?? []) {
        if (attr.key && attr.value) {
          itemFilled[attr.key] = attr.value;
        }
      }
      const slots = normalizeSlots(q.missingSlots ?? [], itemFilled, []);
      const isReady = Boolean(q.readyToSearch || slots.length === 0);
      return {
        id: `qitem-${Date.now()}-${idx}`,
        rawText: (q.rawText || q.normalizedProduct).trim(),
        normalizedProduct: (q.normalizedProduct || q.rawText).trim(),
        vertical: q.vertical === 'ecom' ? 'ecom' : 'qcom',
        category: (q.category || 'General').trim(),
        brand: q.brand?.trim() || undefined,
        filledAttributes: itemFilled,
        missingSlots: slots,
        readyToSearch: isReady,
        composedQuery: (q.composedQuery || q.normalizedProduct || q.rawText).trim(),
      };
    });

  const cleanProducts = (parsed.comparisonProducts ?? [])
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 3);

  const normalizedMissingSlots =
    parsed.queryMode === 'chat' || queueItems.length > 1
      ? []
      : normalizeSlots(parsed.missingSlots ?? [], filledMap, input.skippedSlots ?? []);

  const detectedVertical =
    parsed.detectedVertical === 'qcom' ? 'qcom' : 'ecom';

  return {
    queryMode: parsed.queryMode === 'chat' ? 'chat' : 'search',
    chatPrompt: parsed.chatPrompt?.trim() || input.query.trim(),
    normalizedProduct: (parsed.normalizedProduct || input.query).trim(),
    detectedVertical,
    detectedCategory: (parsed.detectedCategory || 'General').trim(),
    detectedBrand: parsed.detectedBrand?.trim() || undefined,
    comparisonProducts: cleanProducts.length > 1 ? cleanProducts : undefined,
    filledAttributes: filledMap,
    missingSlots: normalizedMissingSlots,
    queueItems: queueItems.length > 1 ? queueItems : undefined,
    readyToSearch:
      parsed.queryMode === 'chat'
        ? false
        : queueItems.length > 1
          ? false
          : Boolean(parsed.readyToSearch || normalizedMissingSlots.length === 0),
    composedQuery: (parsed.composedQuery || parsed.normalizedProduct || input.query).trim(),
  };
}
