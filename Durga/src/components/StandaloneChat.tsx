'use client';
import React from 'react';
import { ArrowLeft, MessageCircle, Lock, ShieldAlert, LogIn } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useChatAccess, CHAT_URL } from '../lib/chatAccess';
import { GroupChatSection } from './GroupChatSection';
// ⚠️ if your Google sign-in fn has a different name (you likely call it inside AdminModal),
//    fix this one import line to match what ./lib/googleAuth exports.
import { signInWithGoogle } from '../lib/googleAuth';

const ui = {
  bn: { back: 'সাইটে ফিরুন', login: 'চ্যাট দেখতে Google দিয়ে লগইন করুন।', loginBtn: 'লগইন করুন', locked: 'এই চ্যাটটি শুধুমাত্র অনুমোদিত পরিবারের সদস্যদের জন্য।', lockedHint: 'সদস্য না? অ্যাডমিনের কাছে আবেদন করুন।', stamp: 'MEMBERS ONLY' },
  en: { back: 'Back to site', login: 'Sign in with Google to open the chat.', loginBtn: 'Sign in', locked: 'This chat is for approved family members only.', lockedHint: 'Not a member? Ask the admin to approve you.', stamp: 'MEMBERS ONLY' },
};

export const StandaloneChat: React.FC = () => {
  const { user } = useAuth();
  const { loading, allowed } = useChatAccess();
  const lang: 'bn' | 'en' = 'bn'; // set from your lang state if you want; default Bangla
  const t = ui[lang];

  return (
    <div className="min-h-screen paper-texture text-[#2C1810] flex flex-col">
      {/* slim top bar — makes it feel like its own app/site */}
      <header className="sticky top-0 z-50 bg-[#B8252A] text-white px-4 py-3 flex items-center gap-3 shadow-md">
        <a href="/" className="flex items-center gap-1.5 text-sm font-bold hover:bg-white/10 rounded-full px-2 py-1 transition-colors">
          <ArrowLeft className="w-4 h-4" /> {t.back}
        </a>
        <span className="ml-auto flex items-center gap-2 font-handwriting text-lg">
          <MessageCircle className="w-5 h-5" /> {lang === 'bn' ? 'পাড়ার কথা-বার্তা' : 'Para Chat'}
        </span>
      </header>

      <main className="flex-1">
        {loading ? (
          <div className="h-[60vh] flex items-center justify-center">
            <span className="typing-dots"><span></span><span></span><span></span></span>
          </div>
        ) : !user ? (
          <Gate>
            <Lock className="w-9 h-9 text-[#B8252A] mb-3" />
            <p className="text-sm font-semibold text-stone-700 text-center">{t.login}</p>
            <button onClick={() => signInWithGoogle()}
              className="mt-4 flex items-center gap-2 px-5 py-2.5 bg-[#B8252A] text-white text-sm font-bold rounded-lg hover:bg-red-900 cursor-pointer">
              <LogIn className="w-4 h-4" /> {t.loginBtn}
            </button>
          </Gate>
        ) : !allowed ? (
          <Gate>
            <div className="scrapbook-stamp px-4 py-2 rounded-md text-xs font-bold mb-3">{t.stamp}</div>
            <ShieldAlert className="w-9 h-9 text-[#B8252A] mb-3" />
            <p className="text-sm font-semibold text-stone-700 text-center">{t.locked}</p>
            <p className="text-xs text-stone-500 text-center mt-1">{t.lockedHint}</p>
          </Gate>
        ) : (
          <GroupChatSection lang={lang} onRequireLogin={() => signInWithGoogle()} />
        )}
      </main>
    </div>
  );
};

const Gate: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="h-[70vh] flex items-center justify-center p-6">
    <div className="bg-white/80 border-2 border-dashed border-amber-300 rounded-2xl p-8 max-w-sm shadow-lg">
      {children}
    </div>
  </div>
);
