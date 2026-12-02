import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Lock, Send, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { translations } from '../lib/translations';

interface CommunitySectionProps {
  lang: 'bn' | 'en';
  onRequestLogin?: () => void;
}

interface FamilyComment {
  id: string; // = author's uid
  authorUid: string;
  authorEmail: string;
  name: string;
  text: string;
  createdAtMs: number;
}

interface Profile {
  name?: string;
  nickname?: string;
  photoUrl?: string;
}

const MAX_LEN = 300;

const copy = {
  bn: {
    placeholder: 'পরিবারের জন্য কিছু লিখুন…',
    post: 'পোস্ট করুন',
    posting: 'পোস্ট হচ্ছে…',
    posted: 'আপনি কমেন্ট করেছেন। নতুন কিছু লিখতে হলে আগে নিচের আপনার কমেন্টটি মুছুন।',
    login: 'কমেন্ট দেখতে সবাই পারবেন, লিখতে লগইন করুন।',
    loginBtn: 'লগইন',
    pending: 'অ্যাডমিনের অনুমোদনের অপেক্ষায় আছেন। অনুমোদন পেলে কমেন্ট লিখতে পারবেন।',
    rejected: 'আপনার অনুরোধ অনুমোদিত হয়নি।',
    recheck: 'আবার দেখুন',
    empty: 'এখনো কোনো কমেন্ট নেই। প্রথমটি আপনার হোক!',
    del: 'মুছুন',
    confirmDelete: 'এই কমেন্টটি মুছে ফেলবেন?',
    failed: 'কিছু একটা ভুল হয়েছে, আবার চেষ্টা করুন।',
    denied: 'আপনি আগেই একটি কমেন্ট করেছেন। নতুন লিখতে আগেরটি মুছুন।',
    loading: 'লোড হচ্ছে…',
  },
  en: {
    placeholder: 'Write something for the family…',
    post: 'Post comment',
    posting: 'Posting…',
    posted: 'You have already posted. To write a new comment, delete yours below first.',
    login: 'Everyone can read. Sign in to write a comment.',
    loginBtn: 'Sign in',
    pending: 'Waiting for admin approval. You can write once you are approved.',
    rejected: 'Your request was not approved.',
    recheck: 'Check again',
    empty: 'No comments yet. Be the first one!',
    del: 'Delete',
    confirmDelete: 'Delete this comment?',
    failed: 'Something went wrong. Please try again.',
    denied: 'You already have a comment. Delete it before writing a new one.',
    loading: 'Loading…',
  },
};

const timeAgo = (ms: number, lang: 'bn' | 'en'): string => {
  const diffSec = Math.round((ms - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), 'day');
  return new Date(ms).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' });
};

const Avatar: React.FC<{ src?: string; name: string }> = ({ src, name }) =>
  src ? (
    <img
      src={src}
      alt={name}
      className="w-12 h-12 rounded-full object-cover border-2 border-amber-400 shrink-0"
    />
  ) : (
    <div
      aria-hidden="true"
      className="w-12 h-12 rounded-full bg-[#B8252A] text-white font-bold text-lg flex items-center justify-center border-2 border-amber-400 shrink-0"
    >
      {(name || '?').trim()[0]?.toUpperCase() || '?'}
    </div>
  );

export const CommunitySection: React.FC<CommunitySectionProps> = ({ lang, onRequestLogin }) => {
  const t = translations[lang];
  const c = copy[lang];
  const { user, isAdmin, isApproved, familyStatus, loading, refreshStatus } = useAuth();

  const [comments, setComments] = useState<FamilyComment[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Live comments, newest first
  useEffect(() => {
    const q = query(collection(db, 'family_comments'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setComments(
          snap.docs.map((d) => {
            const data = d.data({ serverTimestamps: 'estimate' });
            return {
              id: d.id,
              authorUid: data.authorUid || d.id,
              authorEmail: String(data.authorEmail || '').toLowerCase(),
              name: data.name || '',
              text: data.text || '',
              createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            };
          })
        );
        setReady(true);
      },
      (err) => {
        console.error('[family_comments]', err);
        setReady(true);
      }
    );
    return unsub;
  }, []);

  // Live profiles: name / nickname / photo are looked up at display time,
  // so changing your profile updates every comment automatically.
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'user_profiles'),
      (snap) => {
        const map: Record<string, Profile> = {};
        snap.docs.forEach((d) => {
          const p = d.data();
          const em = String(p.email || '').trim().toLowerCase();
          if (em) map[em] = { name: p.name, nickname: p.nickname, photoUrl: p.photoUrl };
        });
        setProfiles(map);
      },
      () => {}
    );
    return unsub;
  }, []);

  const myEmail = (user?.email || '').trim().toLowerCase();
  const myComment = user ? comments.find((cm) => cm.authorUid === user.uid) : undefined;

  const post = async () => {
    const text = draft.trim();
    if (!user || !text || busy) return;
    setBusy(true);
    setError('');
    try {
      const name = profiles[myEmail]?.name || user.displayName || myEmail.split('@')[0];
      await setDoc(doc(db, 'family_comments', user.uid), {
        authorUid: user.uid,
        authorEmail: myEmail,
        name,
        text,
        createdAt: serverTimestamp(),
      });
      setDraft('');
    } catch (e: any) {
      setError(e?.code === 'permission-denied' ? c.denied : c.failed);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(c.confirmDelete)) return;
    setError('');
    try {
      await deleteDoc(doc(db, 'family_comments', id));
    } catch {
      setError(c.failed);
    }
  };

  const renderComposer = () => {
    if (loading) return null;

    if (!user) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-stone-900/70 p-4">
          <span className="flex items-center gap-2 text-sm text-stone-200">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            {c.login}
          </span>
          <button
            type="button"
            onClick={onRequestLogin}
            className="px-4 py-2 bg-[#B8252A] hover:bg-red-800 text-white text-sm font-bold rounded-lg cursor-pointer"
          >
            {c.loginBtn}
          </button>
        </div>
      );
    }

    if (!isApproved) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-stone-900/70 p-4">
          <span className="flex items-center gap-2 text-sm text-stone-200">
            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
            {familyStatus === 'rejected' ? c.rejected : c.pending}
          </span>
          <button
            type="button"
            onClick={refreshStatus}
            className="px-4 py-2 bg-stone-700 hover:bg-stone-600 text-white text-sm font-bold rounded-lg cursor-pointer"
          >
            {c.recheck}
          </button>
        </div>
      );
    }

    if (myComment) {
      return (
        <div className="rounded-2xl border border-amber-400/40 bg-stone-900/70 p-4 text-sm text-stone-200">
          {c.posted}
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-amber-400/40 bg-stone-900/70 p-4">
        <textarea
          rows={3}
          maxLength={MAX_LEN}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={c.placeholder}
          className="w-full resize-none rounded-xl bg-stone-950/70 border border-stone-700 focus:border-amber-400 focus:outline-none px-3 py-2.5 text-stone-100 placeholder:text-stone-500"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-stone-400">
            {draft.length}/{MAX_LEN}
          </span>
          <button
            type="button"
            onClick={post}
            disabled={busy || !draft.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-[#B8252A] hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-lg cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {busy ? c.posting : c.post}
          </button>
        </div>
      </div>
    );
  };

  return (
    <section
      id="community"
      className="py-20 relative paper-texture bg-[#18111e] text-white overflow-hidden"
    >
      <div className="max-w-3xl mx-auto px-4 relative z-10">
        <div className="mb-8">
          <div className="washi-tape px-4 py-1 text-xs font-bold text-amber-900 inline-block mb-2">
            ✦ DURGA BARI PORIBAR ✦
          </div>
          <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-amber-300">
            {t.community}
          </h2>
        </div>

        <div className="rounded-2xl border-2 border-amber-500/30 bg-purple-950/40 backdrop-blur-md p-4 sm:p-6 space-y-4">
          {renderComposer()}

          {error && (
            <div role="alert" className="rounded-lg bg-red-900/70 border border-red-500/60 px-3 py-2 text-sm">
              {error}
            </div>
          )}

          {!ready ? (
            <p className="text-center text-sm text-stone-300 py-8">{c.loading}</p>
          ) : comments.length === 0 ? (
            <p className="text-center text-sm text-stone-300 py-8">{c.empty}</p>
          ) : (
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {comments.map((cm) => {
                  const prof = profiles[cm.authorEmail];
                  const name = prof?.name || cm.name || cm.authorEmail.split('@')[0];
                  const nick = (prof?.nickname || '').trim();
                  const mine = user?.uid === cm.authorUid;
                  return (
                    <motion.article
                      key={cm.id}
                      layout
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -24 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                      className={`flex gap-3 p-4 rounded-2xl border ${
                        mine
                          ? 'bg-amber-500/10 border-amber-400/60'
                          : 'bg-stone-900/80 border-stone-700'
                      }`}
                    >
                      <Avatar src={prof?.photoUrl} name={name} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h4 className="font-bold text-amber-200 break-words">{name}</h4>
                          {nick && (
                            <span className="text-xs text-amber-300 bg-amber-500/10 border border-amber-400/30 px-2 py-0.5 rounded-full">
                              {nick}
                            </span>
                          )}
                          <span className="text-xs text-stone-400 sm:ml-auto">
                            {timeAgo(cm.createdAtMs, lang)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-stone-100 whitespace-pre-wrap break-words">
                          {cm.text}
                        </p>
                      </div>
                      {(isAdmin || (mine && isApproved)) && (
                        <button
                          type="button"
                          onClick={() => remove(cm.id)}
                          title={c.del}
                          aria-label={c.del}
                          className="self-start p-1.5 text-stone-400 hover:text-red-400 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
