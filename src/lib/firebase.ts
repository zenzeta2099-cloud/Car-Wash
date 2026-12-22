import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { OperationType, type FirestoreErrorInfo } from './types';

export const ADMIN_EMAIL = 'zenzeta2099@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const SECONDARY_APP_NAME = 'EvolutionEmployeeProvisioner';

function getSecondaryAuth() {
  const existing = getApps().find((a) => a.name === SECONDARY_APP_NAME);
  const secondaryApp = existing ?? initializeApp(firebaseConfig, SECONDARY_APP_NAME);
  return getAuth(secondaryApp);
}

/**
 * Generates a cryptographically random strong initial password for new employees.
 */
export function generateSecurePassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?';
  const all = upper + lower + digits + symbols;

  const bytes = new Uint32Array(Math.max(length, 10));
  window.crypto.getRandomValues(bytes);

  const chars: string[] = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];
  for (let i = 4; i < bytes.length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  // Fisher-Yates shuffle with crypto randomness
  const shuffleBytes = new Uint32Array(chars.length);
  window.crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

export interface ProvisionAuthResult {
  created: boolean;
  verificationSent: boolean;
  errorCode?: string;
  message?: string;
}

/**
 * Provisions a Firebase Auth email/password account on a secondary app instance
 * so the Admin stays signed in. Passwords are NEVER persisted in Firestore.
 */
export async function provisionEmployeeAuthAccount(
  email: string,
  initialPassword: string,
): Promise<ProvisionAuthResult> {
  const secondaryAuth = getSecondaryAuth();
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email.trim().toLowerCase(),
      initialPassword,
    );
    let verificationSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationSent = true;
    } catch {
      // ignore if verification email throttled
    }
    await signOut(secondaryAuth);
    return { created: true, verificationSent };
  } catch (err) {
    const code = (err as { code?: string })?.code || 'unknown';
    await signOut(secondaryAuth).catch(() => {});
    if (code === 'auth/email-already-in-use') {
      return {
        created: false,
        verificationSent: false,
        errorCode: code,
        message: 'A login account already exists for this email. Use "Send Reset Email" if they need a new password.',
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        created: false,
        verificationSent: false,
        errorCode: code,
        message:
          'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method). Employee record was saved so they can sign in with Google once authorized, or enable Email/Password to activate password logins.',
      };
    }
    if (code === 'auth/weak-password') {
      return {
        created: false,
        verificationSent: false,
        errorCode: code,
        message: 'Choose a stronger password (at least 8 characters with letters and numbers).',
      };
    }
    return {
      created: false,
      verificationSent: false,
      errorCode: code,
      message: 'Could not provision password login right now. You can send a password reset email after enabling Email/Password auth.',
    };
  }
}

export async function sendEmployeePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export function isAdminUser(email: string | null | undefined, emailVerified?: boolean): boolean {
  return Boolean(emailVerified && email?.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
