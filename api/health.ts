import { isAzureOpenAiConfigured } from '../bluff/server/lib/llmClient.ts';
import { isQuickCommerceApiConfigured } from '../bluff/server/services/quickCommerceService.ts';

export default function handler(_req: any, res: any) {
  res.json({
    status: 'ok',
    service: 'bluff-api',
    azureOpenAiConfigured: isAzureOpenAiConfigured(),
    quickCommerceKeyConfigured: isQuickCommerceApiConfigured(),
  });
}
