import React from 'react';
import { ArrowLeft, Lock, LogIn, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useChatAccess } from '../lib/chatAccess';
import { GroupChatSection } from './GroupChatSection';
import { signInWithGoogle } from '../lib/googleAuth';

const ui = {
  bn: {
    back: 'সাইটে ফিরুন',
    login: 'চ্যাট দেখতে Google দিয়ে লগইন করুন।',
    loginBtn: 'লগইন করুন',
    locked: 'এই চ্যাটটি শুধুমাত্র অনুমোদিত পরিবারের সদস্যদের জন্য।',
    lockedHint: 'সদস্য না? অ্যাডমিনের কাছে আবেদন করুন।',
  },
  en: {
    back: 'Back to site',
    login: 'Sign in with Google to open the chat.',
    loginBtn: 'Sign in',
    locked: 'This chat is for approved family members only.',
    lockedHint: 'Not a member? Ask the admin to approve you.',
  },
};

export const StandaloneChat: React.FC = () => {
  const { user } = useAuth();
  const { loading, allowed } = useChatAccess();
  const lang: 'bn' | 'en' = 'bn'; // default Bangla
  const t = ui[lang];

  // approved member (or admin): the full-screen chat, nothing else on the page
  if (!loading && user && allowed) {
    return <GroupChatSection lang={lang} onRequireLogin={() => signInWithGoogle()} />;
  }

  return (
    <div className="min-h-screen paper-texture text-[#2C1810] flex flex-col">
      <a
        href="/"
        aria-label={t.back}
        className="m-3 self-start flex items-center gap-1.5 text-sm font-bold text-stone-800 hover:bg-amber-100 rounded-full px-3 py-2 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> {t.back}
      </a>

      <main className="flex-1 flex items-center justify-center p-6">
        {loading ? (
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#B8252A]/60 animate-pulse" />
            <span className="w-2 h-2 rounded-full bg-[#B8252A]/60 animate-pulse [animation-delay:150ms]" />
            <span className="w-2 h-2 rounded-full bg-[#B8252A]/60 animate-pulse [animation-delay:300ms]" />
          </div>
        ) : !user ? (
          <Card>
            <Lock className="w-9 h-9 text-[#B8252A] mb-3" />
            <p className="text-sm font-semibold text-stone-700 text-center">{t.login}</p>
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="mt-4 flex items-center gap-2 px-5 py-2.5 bg-[#B8252A] text-white text-sm font-bold rounded-lg hover:bg-red-900 cursor-pointer"
            >
              <LogIn className="w-4 h-4" /> {t.loginBtn}
            </button>
          </Card>
        ) : (
          <Card>
            <ShieldAlert className="w-9 h-9 text-[#B8252A] mb-3" />
            <p className="text-sm font-semibold text-stone-700 text-center">{t.locked}</p>
            <p className="text-xs text-stone-500 text-center mt-1">{t.lockedHint}</p>
          </Card>
        )}
      </main>
    </div>
  );
};

const Card: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex flex-col items-center bg-white/80 border-2 border-dashed border-amber-300 rounded-2xl p-8 max-w-sm shadow-lg">
    {children}
  </div>
);
