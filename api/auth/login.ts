import { MongoClient } from 'mongodb';
import crypto from 'crypto';

const MONGODB_URI = process.env.MONGODB_URI || '';
const SESSION_SECRET = process.env.BLUFF_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

let client: MongoClient | null = null;

async function getDb() {
  if (!client) {
    client = new MongoClient(MONGODB_URI);
    await client.connect();
  }
  return client.db('bluff');
}

function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

function signToken(userId: string): string {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { identifier } = req.body ?? {};
    if (typeof identifier !== 'string') {
      return res.status(400).json({ error: 'Mobile number is required.' });
    }

    const trimmed = identifier.trim();
    if (!trimmed) {
      return res.status(400).json({ error: 'Enter your registered 10-digit mobile number.' });
    }

    const normalizedMob = normalizeMobile(trimmed);
    if (!/^\d{10}$/.test(normalizedMob)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }

    const db = await getDb();
    const account = await db.collection('users').findOne({ mobile: normalizedMob });
    if (!account) {
      return res.status(400).json({ error: 'This mobile number is not registered. Please Sign Up first.' });
    }
    
    console.log(`✅ User logged in: ${account.name} (+91 ${account.mobile})`);

    const token = signToken(account.id);
    return res.json({
      token,
      user: {
        id: account.id,
        name: account.name,
        email: account.email || undefined,
        mobile: account.mobile,
        provider: 'direct',
        otpSkipped: false,
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to log in. Please try again.' });
  }
}
