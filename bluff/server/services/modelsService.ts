import { generateStructuredJson } from '../lib/llmClient.ts';

export interface DynamicModel {
  id: string;
  label: string;
  variants: string[];
  variantPrompt: string;
}

export async function fetchDynamicModels(
  brand: string,
  productType: string,
  vertical: 'ecom' | 'qcom'
): Promise<DynamicModel[]> {
  const parsed = await generateStructuredJson<{
    models: Array<{
      label: string;
      variants: string[];
      variantPrompt: string;
    }>;
  }>({
    systemInstruction: `You are a product catalog assistant for the Indian market.
Given a brand and product type, return the current lineup of models available in India.
Rules:
- Return only real, currently available models in India (as of your training data).
- For ecom (electronics/apparel): return specific model names (e.g. "iPhone 16", "iPhone 16 Pro", "iPhone 17").
- For qcom (grocery/dairy): return specific product variants (e.g. "Amul Butter 100g", "Amul Butter 500g").
- variants: list of key differentiators (storage options, colors, pack sizes, etc.) — max 6.
- variantPrompt: a short question to ask the user about variants (e.g. "Select storage:" or "Select pack size:").
- Return 4–10 models max. Most popular/recent first.
- Return ONLY valid JSON.`,
    userContent: `Brand: ${brand}\nProduct Type: ${productType}\nVertical: ${vertical === 'qcom' ? 'Quick Commerce (grocery/daily needs)' : 'E-commerce (electronics/apparel/general)'}\n\nReturn JSON:\n{\n  "models": [\n    {\n      "label": "model name",\n      "variants": ["variant1", "variant2"],\n      "variantPrompt": "Select variant:"\n    }\n  ]\n}`,
    maxTokens: 1000,
    temperature: 0.1,
  });

  return (parsed.models ?? [])
    .filter((m) => m.label?.trim())
    .slice(0, 10)
    .map((m, idx) => ({
      id: `${brand}-${productType}-${idx}`.toLowerCase().replace(/\s+/g, '-'),
      label: m.label.trim(),
      variants: (m.variants ?? []).map((v) => String(v).trim()).filter(Boolean).slice(0, 6),
      variantPrompt: m.variantPrompt?.trim() || `Select variant for ${m.label}:`,
    }));
}
