import type { VercelRequest, VercelResponse } from '@vercel/node';
import { signupDirectUser } from '../../bluff/server/services/authService.js';
import { connectMongo } from '../../bluff/server/services/mongoService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    await connectMongo();
    const { name, email, mobile } = req.body ?? {};
    if (typeof name !== 'string' || typeof mobile !== 'string') {
      return res.status(400).json({ error: 'Name and mobile number are required.' });
    }
    const result = await signupDirectUser({
      name,
      email: typeof email === 'string' ? email : undefined,
      mobile,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to sign up.' });
  }
}
