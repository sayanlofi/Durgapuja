import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBWbnGWPDojGUvzTAx1uwG1nwXSlosJrBQ',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'badamtala-durga.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'badamtala-durga',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'badamtala-durga.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '572415760956',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:572415760956:web:57d612a97f4ca2ddcb0139',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export default app;
