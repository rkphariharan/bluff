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
    const { name, email, mobile } = req.body ?? {};
    if (typeof name !== 'string' || typeof mobile !== 'string') {
      return res.status(400).json({ error: 'Name and mobile number are required.' });
    }

    const cleanName = name.trim();
    const cleanEmail = email?.trim().toLowerCase() || undefined;
    const cleanMobile = normalizeMobile(mobile);

    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    const db = await getDb();
    
    // Check for duplicate mobile
    const existingUser = await db.collection('users').findOne({ mobile: cleanMobile });
    if (existingUser) {
      return res.status(400).json({ error: 'An account already exists with this mobile number. Please Sign In instead.' });
    }

    const id = crypto.randomUUID();
    
    await db.collection('users').insertOne({
      id,
      name: cleanName,
      email: cleanEmail,
      mobile: cleanMobile,
      provider: 'direct',
      created_at: new Date(),
      updated_at: new Date(),
    });

    console.log(`✅ New user registered: ${cleanName} (+91 ${cleanMobile})`);

    const token = signToken(id);
    return res.json({
      token,
      user: {
        id,
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        provider: 'direct',
        otpSkipped: false,
      },
    });
  } catch (err: any) {
    console.error('Signup error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ error: 'An account already exists with this mobile number.' });
    }
    return res.status(500).json({ error: 'Unable to create account. Please try again.' });
  }
}
