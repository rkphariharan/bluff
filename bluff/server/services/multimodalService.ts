import { Type } from '@google/genai';
import { generateStructuredJson } from '../lib/llmClient.ts';
import type { MultimodalSearchResponse } from '../../src/types/bluff.ts';

export interface MultimodalInput {
  mode: 'image' | 'voice';
  imageDataUrl?: string;
  audioBase64?: string;
  audioMimeType?: string;
  transcriptHint?: string;
}

export async function analyzeMultimodalSearch(
  input: MultimodalInput
): Promise<MultimodalSearchResponse> {
  if (input.mode === 'image') {
    if (!input.imageDataUrl || !input.imageDataUrl.startsWith('data:image/')) {
      throw new Error('Please upload a clear product image.');
    }

    const parsed = await generateStructuredJson<{
      recognizedText?: string;
      vertical?: 'ecom' | 'qcom';
      confidenceNote?: string;
    }>({
      systemInstruction: `You are BLUFF's visual shopping recognizer for Indian E-commerce and Quick Commerce.
Look closely at the uploaded product photo and identify the EXACT product, brand, model/type, and pack size or key spec if visible.
Rules:
- Keep recognizedText concise and clean for search (e.g. "Amul Taaza Toned Milk 1L", "Apple iPhone 17 Pro", "Logitech MX Master 3S Wireless Mouse", "Milky Mist Salted Butter 200g", "Britannia Sweet Bread").
- Do NOT invent details you cannot see. If you only see a generic keyboard or plain milk bottle with no brand label, output the honest generic name (e.g. "Mechanical Keyboard" or "Milk") so BLUFF can ask the user to narrow it down via tiles.
- Pick vertical: "qcom" for groceries/dairy/snacks/daily staples, "ecom" for electronics/fashion/home/accessories.
- Return ONLY JSON with keys: recognizedText (string), vertical ("ecom" | "qcom"), confidenceNote (short 1-sentence string).`,
      userContent: [
        {
          type: 'text',
          text: 'Identify this product for price comparison across Indian platforms.',
        },
        {
          type: 'image_url',
          image_url: { url: input.imageDataUrl },
        },
      ],
      geminiSchema: {
        type: Type.OBJECT,
        properties: {
          recognizedText: { type: Type.STRING },
          vertical: { type: Type.STRING, enum: ['ecom', 'qcom'] },
          confidenceNote: { type: Type.STRING },
        },
        required: ['recognizedText', 'vertical'],
      },
    });

    const recognizedText = parsed.recognizedText?.trim();
    if (!recognizedText) {
      throw new Error('Could not recognize a clear product from this image. Try a closer photo.');
    }

    return {
      recognizedText,
      vertical: parsed.vertical === 'qcom' ? 'qcom' : 'ecom',
      confidenceNote:
        parsed.confidenceNote?.trim() || `Identified "${recognizedText}" from your photo.`,
    };
  }

  // Voice mode (audio recording fallback when browser Web Speech API isn't used)
  if (input.audioBase64 && input.audioMimeType) {
    const parsed = await generateStructuredJson<{
      recognizedText?: string;
      vertical?: 'ecom' | 'qcom';
      confidenceNote?: string;
    }>({
      systemInstruction: `Transcribe this spoken Indian shopping query accurately and clean it up into a concise search query (or comma-separated list if multiple items were spoken, e.g. "keyboard, milk, milky mist salted butter 200g").
Return ONLY JSON: { "recognizedText": string, "vertical": "ecom" | "qcom", "confidenceNote": string }.`,
      userContent: input.transcriptHint
        ? `Transcribe the audio cleanly. Browser partial hint: "${input.transcriptHint}"`
        : 'Transcribe the spoken shopping query cleanly.',
      audioInline: {
        data: input.audioBase64,
        mimeType: input.audioMimeType,
      },
      geminiSchema: {
        type: Type.OBJECT,
        properties: {
          recognizedText: { type: Type.STRING },
          vertical: { type: Type.STRING, enum: ['ecom', 'qcom'] },
          confidenceNote: { type: Type.STRING },
        },
        required: ['recognizedText', 'vertical'],
      },
    });

    const recognizedText = parsed.recognizedText?.trim() || input.transcriptHint?.trim() || '';
    if (!recognizedText) {
      throw new Error('No clear speech detected in the recording.');
    }
    return {
      recognizedText,
      vertical: parsed.vertical === 'qcom' ? 'qcom' : 'ecom',
      confidenceNote: parsed.confidenceNote?.trim() || `Heard "${recognizedText}"`,
    };
  }

  if (input.transcriptHint?.trim()) {
    return {
      recognizedText: input.transcriptHint.trim(),
      confidenceNote: `Heard "${input.transcriptHint.trim()}"`,
    };
  }

  throw new Error('Provide either an image or audio recording for multimodal search.');
}
