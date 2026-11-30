import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';

const isMobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

export async function signInWithGoogle(_appName = 'Durga Bari') {
  try {
    if (isMobile()) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: any) {
    // Fallback to redirect if popup is blocked by the browser
    if (error?.code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    console.error('[google-auth] Firebase sign-in failed:', error?.message || error);
    throw error;
  }
}

export async function handleGoogleRedirect() {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch (error: any) {
    console.error('[google-auth] Firebase redirect failed:', error?.message || error);
    return null;
  }
}

export async function signOutGoogle() {
  await firebaseSignOut(auth);
}
