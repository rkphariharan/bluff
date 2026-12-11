import { MongoClient } from 'mongodb';
import crypto from 'crypto';
import { verifySessionToken } from '../../bluff/server/services/authService.ts';

const MONGODB_URI = process.env.MONGODB_URI || '';
const SESSION_SECRET = process.env.BLUFF_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

let client: MongoClient | null = null;
async function getDb() {
  if (!client) { client = new MongoClient(MONGODB_URI); await client.connect(); }
  return client.db('bluff');
}

function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
}

function signToken(userId: string): string {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export default async function handler(req: any, res: any) {
  const action = req.url?.split('?')[0].split('/api/auth/')[1] ?? '';

  // GET /api/auth/me
  if (action === 'me') {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const authHeader = req.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'Authentication required.' });
    const user = await verifySessionToken(token);
    if (!user) return res.status(401).json({ error: 'Session expired or invalid.' });
    return res.json({ user });
  }

  // POST /api/auth/login
  if (action === 'login') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    try {
      const { identifier } = req.body ?? {};
      if (typeof identifier !== 'string' || !identifier.trim())
        return res.status(400).json({ error: 'Mobile number is required.' });
      const mob = normalizeMobile(identifier.trim());
      if (!/^\d{10}$/.test(mob))
        return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      const db = await getDb();
      const account = await db.collection('users').findOne({ mobile: mob });
      if (!account)
        return res.status(400).json({ error: 'This mobile number is not registered. Please Sign Up first.' });
      return res.json({
        token: signToken(account.id),
        user: { id: account.id, name: account.name, email: account.email || undefined, mobile: account.mobile, provider: 'direct', otpSkipped: false },
      });
    } catch {
      return res.status(500).json({ error: 'Unable to log in. Please try again.' });
    }
  }

  // POST /api/auth/signup
  if (action === 'signup') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    try {
      const { name, email, mobile } = req.body ?? {};
      if (typeof name !== 'string' || typeof mobile !== 'string')
        return res.status(400).json({ error: 'Name and mobile number are required.' });
      const cleanName = name.trim();
      const cleanEmail = email?.trim().toLowerCase() || undefined;
      const cleanMobile = normalizeMobile(mobile);
      if (cleanName.length < 2 || cleanName.length > 80)
        return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      if (!/^[6-9]\d{9}$/.test(cleanMobile))
        return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      const db = await getDb();
      const existing = await db.collection('users').findOne({ mobile: cleanMobile });
      if (existing)
        return res.status(400).json({ error: 'An account already exists with this mobile number. Please Sign In instead.' });
      const id = crypto.randomUUID();
      await db.collection('users').insertOne({ id, name: cleanName, email: cleanEmail, mobile: cleanMobile, provider: 'direct', created_at: new Date(), updated_at: new Date() });
      return res.json({
        token: signToken(id),
        user: { id, name: cleanName, email: cleanEmail, mobile: cleanMobile, provider: 'direct', otpSkipped: false },
      });
    } catch (err: any) {
      if (err.code === 11000)
        return res.status(400).json({ error: 'An account already exists with this mobile number.' });
      return res.status(500).json({ error: 'Unable to create account. Please try again.' });
    }
  }

  return res.status(404).json({ error: 'Not found' });
}
