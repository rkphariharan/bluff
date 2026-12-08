import crypto from 'crypto';
import type { BluffUser } from '../../src/types/bluff.ts';
import { createUser, getUserByMobile, getUserById } from './mongoService.ts';

interface OtpRecord {
  otp: string;
  expiresAt: number;
  purpose: 'signup' | 'login';
  verified: boolean;
}

const SESSION_SECRET =
  process.env.BLUFF_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// OTP stored in memory (short-lived, 5 min expiry)
const otpStore = new Map<string, OtpRecord>();

function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Token valid for 30 days - keep user signed in
function signToken(userId: string): string {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token: string): Promise<BluffUser | null> {
  if (!token) return null;
  
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    
    const account = await getUserById(decoded.uid);
    if (!account) return null;
    
    return {
      id: account.id,
      name: account.name,
      email: account.email || undefined,
      mobile: account.mobile,
      provider: 'direct',
      otpSkipped: false,
    };
  } catch (err) {
    console.error('Token verification error:', err);
    return null;
  }
}

export async function sendOtp(mobile: string, purpose: 'signup' | 'login'): Promise<{ success: boolean; message: string }> {
  const cleanMobile = normalizeMobile(mobile);
  
  if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }

  const existingUser = await getUserByMobile(cleanMobile);

  // For login, user must exist
  if (purpose === 'login') {
    if (!existingUser) {
      throw new Error('This mobile number is not registered. Please Sign Up first.');
    }
  }

  // For signup, user must NOT exist
  if (purpose === 'signup') {
    if (existingUser) {
      throw new Error('An account already exists with this mobile number. Please Sign In instead.');
    }
  }

  const otp = generateOtp();
  const expiresAt = Date.now() + 5 * 60 * 1000;

  otpStore.set(cleanMobile, {
    otp,
    expiresAt,
    purpose,
    verified: false,
  });

  // TODO: Integrate SMS gateway for production (MSG91, Twilio, etc.)
  console.log(`📱 OTP for +91 ${cleanMobile}: ${otp} (expires in 5 min, purpose: ${purpose})`);

  return {
    success: true,
    message: `OTP sent to +91 ${cleanMobile}`,
  };
}

export function verifyOtp(mobile: string, otp: string): { success: boolean; message: string } {
  const cleanMobile = normalizeMobile(mobile);
  const record = otpStore.get(cleanMobile);

  if (!record) {
    throw new Error('No OTP was sent to this number. Please request a new OTP.');
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(cleanMobile);
    throw new Error('OTP has expired. Please request a new OTP.');
  }

  if (record.otp !== otp) {
    throw new Error('Invalid OTP. Please check and try again.');
  }

  record.verified = true;
  otpStore.set(cleanMobile, record);

  return {
    success: true,
    message: 'OTP verified successfully.',
  };
}

export async function signupDirectUser(input: {
  name: string;
  email?: string;
  mobile: string;
}): Promise<{ token: string; user: BluffUser }> {
  const cleanName = input.name.trim();
  const cleanEmail = input.email?.trim().toLowerCase() || undefined;
  const cleanMobile = normalizeMobile(input.mobile);

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (cleanEmail && !isValidEmail(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }

  // Check OTP verification
  const otpRecord = otpStore.get(cleanMobile);
  if (!otpRecord || !otpRecord.verified || otpRecord.purpose !== 'signup') {
    throw new Error('Please verify your mobile number with OTP first.');
  }

  // Double-check for duplicate mobile
  const existingUser = await getUserByMobile(cleanMobile);
  if (existingUser) {
    otpStore.delete(cleanMobile);
    throw new Error('An account already exists with this mobile number. Please Sign In instead.');
  }

  const id = crypto.randomUUID();
  
  try {
    await createUser({
      id,
      name: cleanName,
      email: cleanEmail,
      mobile: cleanMobile,
      provider: 'direct',
    });
    
    console.log(`✅ New user registered: ${cleanName} (+91 ${cleanMobile})`);
  } catch (err: unknown) {
    console.error('DB signup error:', err);
    if (err instanceof Error && err.message.includes('already exists')) {
      throw err;
    }
    throw new Error('Unable to create account. Please try again.');
  }
  
  otpStore.delete(cleanMobile);

  const token = signToken(id);
  return {
    token,
    user: {
      id,
      name: cleanName,
      email: cleanEmail,
      mobile: cleanMobile,
      provider: 'direct',
      otpSkipped: false,
    },
  };
}

export async function loginDirectUser(identifier: string): Promise<{ token: string; user: BluffUser }> {
  const trimmed = identifier.trim();
  if (!trimmed) {
    throw new Error('Enter your registered 10-digit mobile number.');
  }

  const normalizedMob = normalizeMobile(trimmed);
  if (!/^\d{10}$/.test(normalizedMob)) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }

  // Check OTP verification
  const otpRecord = otpStore.get(normalizedMob);
  if (!otpRecord || !otpRecord.verified || otpRecord.purpose !== 'login') {
    throw new Error('Please verify your mobile number with OTP first.');
  }

  const account = await getUserByMobile(normalizedMob);
  if (!account) {
    otpStore.delete(normalizedMob);
    throw new Error('This mobile number is not registered. Please Sign Up first.');
  }

  otpStore.delete(normalizedMob);
  
  console.log(`✅ User logged in: ${account.name} (+91 ${account.mobile})`);

  return {
    token: signToken(account.id),
    user: {
      id: account.id,
      name: account.name,
      email: account.email || undefined,
      mobile: account.mobile,
      provider: 'direct',
      otpSkipped: false,
    },
  };
}
