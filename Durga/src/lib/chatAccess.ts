import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth, emailKey } from '../contexts/AuthContext';

/**
 * The chat opens at "/#/chat".
 * The part after # never goes to the server, so it cannot hit a missing page or the
 * offline page of a service worker (that is what "/chat" was running into).
 */
export const CHAT_URL = '/#/chat';

/** true only for approved family + admins (matches canPost() in your rules) */
export function useChatAccess() {
  const { user, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let active = true;
    const run = async () => {
      // no user OR no email on the user -> not allowed
      if (!user || !user.email) {
        if (active) { setAllowed(false); setLoading(false); }
        return;
      }

      // admins are always allowed
      if (isAdmin) {
        if (active) { setAllowed(true); setLoading(false); }
        return;
      }

      // narrow the email to a plain string so emailKey() is happy
      const email: string = user.email;

      try {
        const snap = await getDoc(doc(db, 'family_allowlist', emailKey(email)));
        if (active) setAllowed(snap.exists());
      } catch {
        if (active) setAllowed(false);
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => { active = false; };
  }, [user, isAdmin]);

  return { loading, allowed };
}
