// Gemini has been removed. This app uses Azure OpenAI exclusively.
export function readGeminiApiKey(): never {
  throw new Error('Gemini has been removed. Use Azure OpenAI.');
}

export function runWithGeminiClient(): never {
  throw new Error('Gemini has been removed. Use Azure OpenAI.');
}

export function getGeminiClient(): never {
  throw new Error('Gemini has been removed. Use Azure OpenAI.');
}
