import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';
import type { IndianLocationPreset } from '../data/indianLocations';
import type { BluffUser } from '../types/bluff';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function sanitizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits.slice(0, 15);
}

function sanitizePincode(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 6);
  return /^\d{6}$/.test(digits) ? digits : '';
}

export function subscribeToFirebaseAuth(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogleFirebase(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function loadUserProfileFromFirestore(
  uid: string
): Promise<{ user: BluffUser; location?: IndianLocationPreset } | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const user: BluffUser = {
      id: String(data.uid ?? uid),
      name: String(data.name ?? 'Shopper'),
      email: String(data.email ?? ''),
      mobile: String(data.mobile ?? ''),
      provider: 'firebase',
    };
    const pincode = typeof data.pincode === 'string' ? data.pincode : '';
    const city = typeof data.city === 'string' ? data.city : '';
    const lat = typeof data.lat === 'number' ? data.lat : 12.9716;
    const lon = typeof data.lon === 'number' ? data.lon : 77.5946;

    const location: IndianLocationPreset | undefined =
      pincode && city
        ? { id: 'custom', city, pincode, lat, lon }
        : undefined;

    return { user, location };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfileToFirestore(params: {
  user: User;
  name: string;
  mobile: string;
  location: IndianLocationPreset;
}): Promise<BluffUser> {
  const uid = params.user.uid;
  const path = `users/${uid}`;
  const cleanName = (params.name || params.user.displayName || 'Shopper').trim().slice(0, 80) || 'Shopper';
  const cleanEmail = (params.user.email || '').trim().slice(0, 160);
  const cleanMobile = sanitizeMobile(params.mobile);
  const cleanCity = params.location.city.trim().slice(0, 80);
  const cleanPincode = sanitizePincode(params.location.pincode);

  try {
    const ref = doc(db, 'users', uid);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid,
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        city: cleanCity,
        pincode: cleanPincode,
        lat: params.location.lat,
        lon: params.location.lon,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: cleanName,
        mobile: cleanMobile,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      id: uid,
      name: cleanName,
      email: cleanEmail,
      mobile: cleanMobile,
      provider: 'firebase',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserLocationInFirestore(
  uid: string,
  location: IndianLocationPreset
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      city: location.city.trim().slice(0, 80),
      pincode: sanitizePincode(location.pincode),
      lat: location.lat,
      lon: location.lon,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
