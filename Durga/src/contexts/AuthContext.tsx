import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signOut as firebaseSignOut, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

export type FamilyStatus = 'none' | 'pending' | 'approved' | 'rejected';

interface AuthContextType {
  user: User | null;
  session: User | null;
  loading: boolean;
  isAdmin: boolean;
  /** true for approved family members AND admins */
  isApproved: boolean;
  familyStatus: FamilyStatus;
  refreshStatus: () => Promise<void>;
  /** a rejected person can send their approval request again */
  requestAgain: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  isApproved: false,
  familyStatus: 'none',
  refreshStatus: async () => {},
  requestAgain: async () => {},
  signOut: async () => {},
});

/** Same key format the app already uses for family_allowlist / family_requests / user_profiles */
export const emailKey = (email: string) =>
  email.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '_');

async function resolveAccess(u: User): Promise<{ admin: boolean; status: FamilyStatus }> {
  const email = (u.email || '').trim().toLowerCase();
  if (!email) return { admin: false, status: 'none' };

  let admin = false;
  try {
    admin = (await getDoc(doc(db, 'admins', email))).exists();
  } catch {
    admin = false;
  }
  if (admin) {
    // Make sure admins also appear in the public family list, like everyone else.
    try {
      const ref = doc(db, 'family_allowlist', emailKey(email));
      if (!(await getDoc(ref)).exists()) {
        await setDoc(
          ref,
          {
            name: u.displayName || email.split('@')[0],
            email,
            status: 'approved',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch {
      /* not critical */
    }
    return { admin: true, status: 'approved' };
  }

  const key = emailKey(email);
  try {
    const allowed = await getDoc(doc(db, 'family_allowlist', key));
    if (allowed.exists()) return { admin: false, status: 'approved' };

    const reqRef = doc(db, 'family_requests', key);
    const req = await getDoc(reqRef);
    if (!req.exists()) {
      // First sign-in (Google, mobile redirect or Gmail) -> create the approval request here,
      // so it no longer depends on which button the person pressed.
      await setDoc(reqRef, {
        name: u.displayName || email.split('@')[0],
        email,
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
      return { admin: false, status: 'pending' };
    }
    return { admin: false, status: req.data().status === 'rejected' ? 'rejected' : 'pending' };
  } catch {
    return { admin: false, status: 'pending' };
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [familyStatus, setFamilyStatus] = useState<FamilyStatus>('none');
  const [loading, setLoading] = useState(true);

  const apply = async (u: User | null) => {
    if (!u) {
      setIsAdmin(false);
      setFamilyStatus('none');
      return;
    }
    const result = await resolveAccess(u);
    if (auth.currentUser?.uid !== u.uid) return; // user changed while we were checking
    setIsAdmin(result.admin);
    setFamilyStatus(result.status);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setLoading(true);
      setUser(u);
      await apply(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  const refreshStatus = async () => {
    if (auth.currentUser) await apply(auth.currentUser);
  };

  const requestAgain = async () => {
    const u = auth.currentUser;
    if (!u?.email) return;
    await setDoc(
      doc(db, 'family_requests', emailKey(u.email)),
      { status: 'pending', updatedAt: serverTimestamp() },
      { merge: true }
    );
    await apply(u);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session: user,
        loading,
        isAdmin,
        isApproved: isAdmin || familyStatus === 'approved',
        familyStatus,
        refreshStatus,
        requestAgain,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
