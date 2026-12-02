import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';

/**
 * Popup first, on phones too.
 * The redirect flow often silently fails on phones: the browser blocks the storage the
 * redirect needs when the site (vercel.app) and Firebase's auth domain (firebaseapp.com)
 * are different. A popup does not have that problem. Redirect is only the fallback.
 */
const REDIRECT_FALLBACK_CODES = [
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
];

const QUIET_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

export async function signInWithGoogle(_appName = 'Durga Bari') {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: any) {
    if (REDIRECT_FALLBACK_CODES.includes(error?.code)) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    if (QUIET_CODES.includes(error?.code)) {
      return null; // the person simply closed the window
    }
    console.error('[google-auth] Firebase sign-in failed:', error?.code, error?.message || error);
    throw error;
  }
}

export async function handleGoogleRedirect() {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch (error: any) {
    console.error('[google-auth] Firebase redirect failed:', error?.code, error?.message || error);
    return null;
  }
}

export async function signOutGoogle() {
  await firebaseSignOut(auth);
}
