'use client';
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  doc, getDoc, collection, query, orderBy, limitToLast, onSnapshot, addDoc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth, emailKey } from '../contexts/AuthContext';
import { MessageCircle, Send, Lock, Users, Smile, ShieldAlert } from 'lucide-react';

interface Props { lang: 'bn' | 'en'; onRequireLogin: () => void; }

const ui = {
  bn: {
    title: 'পাড়ার কথা-বার্তা', sub: 'শুধু পরিবারের সদস্যদের জন্য',
    placeholder: 'একটি বার্তা লিখুন…', empty: 'এখনো কোনো বার্তা নেই — বলো হ্যালো! 👋',
    login: 'চ্যাট দেখতে Google দিয়ে লগইন করুন।', loginBtn: 'লগইন করুন',
    locked: 'এই চ্যাটটি শুধুমাত্র পরিবারের সদস্যদের জন্য।', lockedHint: 'সদস্য না? অ্যাডমিনের কাছে আবেদন করুন।',
    stamp: 'MEMBERS ONLY', sending: 'পাঠানো হচ্ছে…',
  },
  en: {
    title: 'Para Chat', sub: 'For family members only',
    placeholder: 'Type a message…', empty: 'No messages yet — say hello! 👋',
    login: 'Sign in with Google to open the chat.', loginBtn: 'Sign in',
    locked: 'This chat is for family members only.', lockedHint: 'Not a member? Ask the admin to add you.',
    stamp: 'MEMBERS ONLY', sending: 'Sending…',
  },
};

type Profile = { name?: string; nickname?: string; photoUrl?: string };

/** live name + nickname + photo of the signed-in person */
const useMyProfile = (email?: string | null) => {
  const [p, setP] = useState<Profile>({});
  useEffect(() => {
    if (!email) { setP({}); return; }
    const unsub = onSnapshot(doc(db, 'user_profiles', emailKey(email)), (s) => {
      const d = s.data();
      setP({ name: d?.name, nickname: d?.nickname, photoUrl: d?.photoUrl });
    }, () => {});
    return unsub;
  }, [email]);
  return p;
};

const Avatar: React.FC<{ src?: string; name: string; className?: string }> = ({
  src, name, className = 'w-8 h-8',
}) =>
  src ? (
    <img src={src} alt="" className={`${className} rounded-full object-cover border-2 border-amber-300 bg-white shrink-0`} />
  ) : (
    <span aria-hidden="true" className={`${className} rounded-full bg-amber-100 text-[#B8252A] font-bold flex items-center justify-center border-2 border-amber-300 shrink-0`}>
      {(name || '?').trim()[0]?.toUpperCase() || '?'}
    </span>
  );

export const GroupChatSection: React.FC<Props> = ({ lang, onRequireLogin }) => {
  const { user } = useAuth();
  const t = ui[lang];
  const me = useMyProfile(user?.email);

  const [messages, setMessages] = useState<any[]>([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'locked'>('idle');
  const [sending, setSending] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const fetchedRef = useRef<Set<string>>(new Set());
  const endRef = useRef<HTMLDivElement>(null);

  const displayName = me.name || user?.displayName || (user?.email || '').split('@')[0] || 'Member';
  const photo = me.photoUrl || user?.photoURL || '';

  // subscribe to messages (rules decide who actually sees them)
  useEffect(() => {
    if (!user) { setStatus('idle'); return; }
    setStatus('loading');
    const q = query(collection(db, 'group_messages'), orderBy('createdAt', 'asc'), limitToLast(80));
    const unsub = onSnapshot(q,
      (snap) => { setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); setStatus('idle'); },
      (err) => {
        if (err.code === 'permission-denied' || /permission/i.test(err.message)) setStatus('locked');
        else { console.error('Chat subscribe error:', err); setStatus('locked'); }
      }
    );
    return unsub;
  }, [user]);

  // batch-fetch sender profiles (one getDoc per unique email, cached)
  useEffect(() => {
    const emails = Array.from(new Set(messages.map((m) => m.email).filter(Boolean))) as string[];
    emails.forEach(async (email) => {
      const key = emailKey(email);
      if (fetchedRef.current.has(key)) return;
      fetchedRef.current.add(key);
      try {
        const s = await getDoc(doc(db, 'user_profiles', key));
        if (s.exists()) setProfiles((prev) => ({ ...prev, [key]: s.data() as Profile }));
      } catch { /* ignore */ }
    });
  }, [messages]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length, status]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !user || sending) return;
    setSending(true);
    try {
      await addDoc(collection(db, 'group_messages'), {
        text,
        uid: user.uid,
        email: user.email || '',          // ← enables live profile lookup
        name: displayName,                 // snapshot fallback
        nickname: me.nickname || '',       // snapshot fallback
        photoUrl: photo,
        createdAt: serverTimestamp(),
      });
      setDraft('');
    } catch (err: any) {
      console.error('Send failed:', err);
      if (err.code === 'permission-denied') setStatus('locked');
    } finally { setSending(false); }
  };

  // resolve a sender's CURRENT profile, else the message snapshot, else Google-ish fallback
  const profileFor = (m: any): Profile | undefined => (m.email ? profiles[emailKey(m.email)] : undefined);
  const senderName = (m: any): string => {
    const p = profileFor(m);
    const base = p?.name || m.name || 'Member';
    const nick = p?.nickname || m.nickname || '';
    return nick ? `${base} (${nick})` : base;
  };
  const senderPhoto = (m: any): string => {
    const p = profileFor(m);
    return p?.photoUrl || m.photoUrl || '';
  };

  if (!user) return <Gate>{/* login */}</Gate>;

  return (
    <section id="chat" className="relative py-14 px-4">
      <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.5 }} className="max-w-2xl mx-auto">
        <div className="text-center mb-6">
          <span className="washi-tape inline-block px-4 py-1 text-xs font-bold tracking-wide text-[#B8252A] rounded-sm mb-3">✦ {t.sub} ✦</span>
          <h2 className="font-handwriting text-4xl sm:text-5xl text-[#2C1810] flex items-center justify-center gap-3">
            <MessageCircle className="w-8 h-8 text-[#B8252A]" />{t.title}
          </h2>
        </div>

        <div className="rounded-2xl border-2 border-amber-200 bg-[#FFFDF5] shadow-[0_8px_24px_rgba(44,24,16,0.14)] overflow-hidden lal-par-border">
          <div className="bg-[#B8252A] text-white px-4 py-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/15 border-2 border-amber-300 flex items-center justify-center"><Users className="w-5 h-5" /></div>
            <div className="min-w-0">
              <p className="font-bold leading-tight truncate">{t.title}</p>
              <p className="text-[11px] text-white/80 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-300 inline-block animate-pulse" />{t.sub}</p>
            </div>
          </div>

          <div className="chat-bg h-[58vh] max-h-[560px] min-h-[360px] overflow-y-auto p-4 space-y-3">
            {status === 'locked' ? (
              <CenterCard>
                <div className="scrapbook-stamp px-4 py-2 rounded-md text-xs font-bold mb-3">{t.stamp}</div>
                <ShieldAlert className="w-8 h-8 text-[#B8252A] mb-2" />
                <p className="text-sm font-semibold text-stone-700 text-center">{t.locked}</p>
                <p className="text-xs text-stone-500 text-center mt-1">{t.lockedHint}</p>
              </CenterCard>
            ) : status === 'loading' ? (
              <Typing />
            ) : messages.length === 0 ? (
              <p className="text-center text-stone-500 text-sm pt-10 font-handwriting text-xl">{t.empty}</p>
            ) : (
              messages.map((m) => {
                const isMe = m.uid === user.uid;
                return (
                  <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex max-w-[80%] gap-2 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                      {!isMe && <Avatar src={senderPhoto(m)} name={senderName(m)} />}
                      <div className={`chat-bubble ${isMe ? 'bubble-self' : 'bubble-other'}`}>
                        {!isMe && <p className="text-[11px] font-bold text-[#B8252A] mb-0.5">{senderName(m)}</p>}
                        <p className="text-sm text-stone-800 break-words whitespace-pre-wrap">{m.text}</p>
                        <p className="text-[10px] text-stone-400 text-right mt-1">
                          {m.createdAt?.toDate
                            ? new Date(m.createdAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : '…'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {status !== 'locked' && (
            <form onSubmit={send} className="bg-[#FFFDF5] border-t-2 border-amber-200 p-3 flex items-center gap-2">
              <Smile className="w-5 h-5 text-stone-400 shrink-0" />
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t.placeholder}
                className="flex-1 px-4 py-2 rounded-full border-2 border-amber-200 bg-white text-sm focus:outline-none focus:border-[#B8252A] focus:ring-2 focus:ring-red-100" />
              <button type="submit" disabled={!draft.trim() || sending}
                className="p-2.5 rounded-full bg-[#B8252A] text-white hover:bg-red-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer">
                <Send className="w-5 h-5" />
              </button>
            </form>
          )}
        </div>
      </motion.div>
    </section>
  );
};

/* ---- helpers ---- */
const Gate: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <section id="chat" className="relative py-14 px-4">
    <div className="max-w-2xl mx-auto">
      <div className="text-center mb-6">
        <span className="washi-tape inline-block px-4 py-1 text-xs font-bold tracking-wide text-[#B8252A] rounded-sm mb-3">✦ For family members only ✦</span>
        <h2 className="font-handwriting text-4xl sm:text-5xl text-[#2C1810] flex items-center justify-center gap-3"><MessageCircle className="w-8 h-8 text-[#B8252A]" />পাড়ার কথা-বার্তা</h2>
      </div>
      <div className="rounded-2xl border-2 border-amber-200 bg-[#FFFDF5] p-8 text-center shadow-lg">
        <Lock className="w-8 h-8 text-[#B8252A] mx-auto mb-2" />
        <p className="text-sm font-semibold text-stone-700">Sign in with Google to open the chat.</p>
        {children}
      </div>
    </div>
  </section>
);

const CenterCard: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="h-full flex flex-col items-center justify-center text-center p-6">
    <div className="bg-white/70 border-2 border-dashed border-amber-300 rounded-2xl p-6 max-w-xs">{children}</div>
  </div>
);

const Typing: React.FC = () => (
  <div className="flex items-center justify-center text-stone-500 text-sm pt-10">
    <span className="typing-dots"><span></span><span></span><span></span></span>
  </div>
);
