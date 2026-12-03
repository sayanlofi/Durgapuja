import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  addDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ArrowLeft, ChevronDown, Lock, Trash2, Users } from 'lucide-react';
import { db } from '../lib/firebase';
import { emailKey, useAuth } from '../contexts/AuthContext';

interface Props {
  lang: 'bn' | 'en';
  onRequireLogin?: () => void;
}

interface ChatMsg {
  id: string;
  uid: string;
  email: string;
  name: string;
  nickname: string;
  legacyPhoto: string; // old messages stored a photo copy; new ones do not
  text: string;
  ms: number;
}

type Profile = { name?: string; nickname?: string; photoUrl?: string };

type Item =
  | { kind: 'day'; key: string; label: string }
  | { kind: 'msg'; key: string; m: ChatMsg; firstOfRun: boolean; lastOfRun: boolean };

const PAGE = 40; // messages loaded at first, and per "earlier messages" tap
const RUN_MS = 5 * 60 * 1000; // messages from one person within 5 minutes form a group
const GRADIENT = 'linear-gradient(135deg,#B8252A 0%,#E0562B 100%)';

const ui = {
  bn: {
    title: 'পাড়ার কথা-বার্তা',
    back: 'সাইটে ফিরুন',
    placeholder: 'বার্তা লিখুন…',
    send: 'পাঠান',
    empty: 'এখনো কোনো বার্তা নেই — বলো হ্যালো! 👋',
    locked: 'এই চ্যাটটি শুধুমাত্র অনুমোদিত সদস্যদের জন্য।',
    today: 'আজ',
    yesterday: 'গতকাল',
    earlier: 'আগের বার্তা দেখুন',
    del: 'মুছুন',
    confirmDelete: 'বার্তাটি মুছে ফেলবেন?',
    jump: 'নতুন বার্তা',
  },
  en: {
    title: 'Para Chat',
    back: 'Back to site',
    placeholder: 'Message…',
    send: 'Send',
    empty: 'No messages yet — say hello! 👋',
    locked: 'This chat is for approved members only.',
    today: 'Today',
    yesterday: 'Yesterday',
    earlier: 'Load earlier messages',
    del: 'Delete',
    confirmDelete: 'Delete this message?',
    jump: 'New messages',
  },
};

const toMsg = (d: QueryDocumentSnapshot<DocumentData>): ChatMsg => {
  const data = d.data({ serverTimestamps: 'estimate' });
  return {
    id: d.id,
    uid: data.uid || '',
    email: String(data.email || '').trim().toLowerCase(),
    name: data.name || '',
    nickname: data.nickname || '',
    legacyPhoto: data.photoUrl || '',
    text: data.text || '',
    ms: data.createdAt?.toMillis?.() ?? Date.now(),
  };
};

/** The visible screen height (shrinks when the phone keyboard opens) */
const useViewport = () => {
  const read = () => ({
    h: window.visualViewport?.height ?? window.innerHeight,
    top: window.visualViewport?.offsetTop ?? 0,
  });
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => setVp(read());
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return vp;
};

/** live name + nickname of the signed-in person */
const useMyProfile = (email?: string | null) => {
  const [p, setP] = useState<Profile>({});
  useEffect(() => {
    if (!email) {
      setP({});
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'user_profiles', emailKey(email)),
      (s) => {
        const d = s.data();
        setP({ name: d?.name, nickname: d?.nickname, photoUrl: d?.photoUrl });
      },
      () => {}
    );
    return unsub;
  }, [email]);
  return p;
};

const Avatar: React.FC<{ src?: string; name: string; className?: string }> = ({
  src,
  name,
  className = 'w-7 h-7',
}) =>
  src ? (
    <img src={src} alt="" className={`${className} rounded-full object-cover bg-white shrink-0`} />
  ) : (
    <span
      aria-hidden="true"
      className={`${className} rounded-full bg-amber-100 text-[#B8252A] text-xs font-bold flex items-center justify-center shrink-0`}
    >
      {(name || '?').trim()[0]?.toUpperCase() || '?'}
    </span>
  );

export const GroupChatSection: React.FC<Props> = ({ lang }) => {
  const { user, isAdmin } = useAuth();
  const t = ui[lang];
  const me = useMyProfile(user?.email);
  const vp = useViewport();

  const [byId, setById] = useState<Map<string, ChatMsg>>(new Map());
  const [status, setStatus] = useState<'loading' | 'ready' | 'locked'>('loading');
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});

  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const cursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const firstSnapRef = useRef(true);
  const nearBottomRef = useRef(true);
  const lastIdRef = useRef('');
  const restoreRef = useRef<{ prevH: number; prevTop: number } | null>(null);
  const fetchedRef = useRef<Set<string>>(new Set());

  const displayName = (me.name || user?.displayName || (user?.email || '').split('@')[0] || 'Member').slice(0, 60);

  // keep the page itself from scrolling behind the chat
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Live: the newest PAGE messages. Everything that arrives is kept, so nothing disappears
  // from the screen when the live window moves on.
  useEffect(() => {
    if (!user) return;
    setStatus('loading');
    setById(new Map());
    cursorRef.current = null;
    firstSnapRef.current = true;
    lastIdRef.current = '';

    const q = query(collection(db, 'group_messages'), orderBy('createdAt', 'desc'), limit(PAGE));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (firstSnapRef.current) {
          firstSnapRef.current = false;
          cursorRef.current = snap.docs[snap.docs.length - 1] ?? null;
          setHasMore(snap.docs.length === PAGE);
        }
        setById((prev) => {
          const next = new Map(prev);
          snap.docChanges().forEach((ch) => {
            if (ch.type === 'removed') next.delete(ch.doc.id);
            else next.set(ch.doc.id, toMsg(ch.doc));
          });
          return next;
        });
        setStatus('ready');
      },
      (err) => {
        console.error('Chat subscribe error:', err);
        setStatus('locked');
      }
    );
    return unsub;
  }, [user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const messages = useMemo(
    () => Array.from(byId.values()).sort((a, b) => a.ms - b.ms || a.id.localeCompare(b.id)),
    [byId]
  );

  // profiles of the people who wrote messages (one read per person, cached)
  useEffect(() => {
    const emails = Array.from(new Set(messages.map((m) => m.email).filter(Boolean)));
    emails.forEach(async (email) => {
      const key = emailKey(email);
      if (fetchedRef.current.has(key)) return;
      fetchedRef.current.add(key);
      try {
        const s = await getDoc(doc(db, 'user_profiles', key));
        if (s.exists()) setProfiles((prev) => ({ ...prev, [key]: s.data() as Profile }));
      } catch {
        /* ignore */
      }
    });
  }, [messages]);

  const loadOlder = async () => {
    const cur = cursorRef.current;
    if (!cur || loadingOlder) return;
    setLoadingOlder(true);
    const el = scrollRef.current;
    const before = { prevH: el?.scrollHeight ?? 0, prevTop: el?.scrollTop ?? 0 };
    try {
      const snap = await getDocs(
        query(collection(db, 'group_messages'), orderBy('createdAt', 'desc'), startAfter(cur), limit(PAGE))
      );
      if (snap.docs.length) cursorRef.current = snap.docs[snap.docs.length - 1];
      setHasMore(snap.docs.length === PAGE);
      restoreRef.current = before;
      setById((prev) => {
        const next = new Map(prev);
        snap.docs.forEach((d) => next.set(d.id, toMsg(d)));
        return next;
      });
    } catch (err) {
      console.error('Load earlier failed:', err);
    } finally {
      setLoadingOlder(false);
    }
  };

  // scrolling: stay put when older messages are added on top, follow new ones at the bottom
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (restoreRef.current) {
      const { prevH, prevTop } = restoreRef.current;
      el.scrollTop = el.scrollHeight - prevH + prevTop;
      restoreRef.current = null;
      return;
    }
    const last = messages[messages.length - 1];
    const lastId = last?.id || '';
    if (lastId === lastIdRef.current) return;
    const first = lastIdRef.current === '';
    lastIdRef.current = lastId;
    if (first || nearBottomRef.current || last?.uid === user?.uid) {
      el.scrollTo({ top: el.scrollHeight, behavior: first ? 'auto' : 'smooth' });
      setShowJump(false);
    } else {
      setShowJump(true);
    }
  }, [messages, user?.uid]);

  // keyboard opened / closed: keep the newest messages in view
  useEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [vp.h]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    nearBottomRef.current = near;
    if (near) setShowJump(false);
  };

  const jumpToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    setShowJump(false);
  };

  // growing message box
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, [draft]);

  const send = async () => {
    const text = draft.trim();
    if (!text || !user || sending) return;
    setSending(true);
    try {
      await addDoc(collection(db, 'group_messages'), {
        text,
        uid: user.uid,
        email: user.email || '',
        name: displayName,
        nickname: me.nickname || '',
        createdAt: serverTimestamp(),
      });
      setDraft('');
      taRef.current?.focus(); // keeps the phone keyboard open
    } catch (err: any) {
      console.error('Send failed:', err);
      if (err?.code === 'permission-denied') setStatus('locked');
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    if (e.key === 'Enter' && !e.shiftKey && !touch) {
      e.preventDefault();
      send();
    }
  };

  const remove = async (m: ChatMsg) => {
    setActiveId(null);
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteDoc(doc(db, 'group_messages', m.id));
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const profileFor = (m: ChatMsg): Profile | undefined => (m.email ? profiles[emailKey(m.email)] : undefined);
  const senderName = (m: ChatMsg): string => {
    const p = profileFor(m);
    const base = p?.name || m.name || 'Member';
    const nick = p?.nickname || m.nickname || '';
    return nick ? `${base} (${nick})` : base;
  };
  const senderPhoto = (m: ChatMsg): string => profileFor(m)?.photoUrl || m.legacyPhoto || '';

  const dayLabel = (ms: number): string => {
    const d = new Date(ms);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return t.today;
    if (d.toDateString() === yesterday.toDateString()) return t.yesterday;
    return d.toLocaleDateString(lang, {
      day: 'numeric',
      month: 'long',
      ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' as const } : {}),
    });
  };

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    let prevDay = '';
    messages.forEach((m, i) => {
      const day = new Date(m.ms).toDateString();
      if (day !== prevDay) {
        out.push({ kind: 'day', key: `day-${day}`, label: dayLabel(m.ms) });
        prevDay = day;
      }
      const prev = messages[i - 1];
      const next = messages[i + 1];
      const sameAsPrev =
        !!prev && prev.uid === m.uid && m.ms - prev.ms < RUN_MS && new Date(prev.ms).toDateString() === day;
      const sameAsNext =
        !!next && next.uid === m.uid && next.ms - m.ms < RUN_MS && new Date(next.ms).toDateString() === day;
      out.push({ kind: 'msg', key: m.id, m, firstOfRun: !sameAsPrev, lastOfRun: !sameAsNext });
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, lang]);

  // faces for the top bar: the most recent different people
  const recentPeople = useMemo(() => {
    const seen = new Set<string>();
    const out: ChatMsg[] = [];
    for (let i = messages.length - 1; i >= 0 && out.length < 4; i--) {
      if (!seen.has(messages[i].uid)) {
        seen.add(messages[i].uid);
        out.push(messages[i]);
      }
    }
    return out;
  }, [messages]);

  const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (!user) return null;

  return (
    <div
      className="fixed left-0 w-full flex flex-col bg-[#FFFDF5] text-[#2C1810] z-50"
      style={{ height: vp.h, top: vp.top }}
    >
      {/* slim top bar */}
      <header className="shrink-0 flex items-center gap-2.5 px-3 py-2 border-b border-amber-200/70 bg-[#FFFDF5]">
        <a href="/" aria-label={t.back} className="p-2 -ml-1 rounded-full hover:bg-amber-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-stone-800" />
        </a>
        <div
          className="w-10 h-10 rounded-full text-white flex items-center justify-center shrink-0"
          style={{ background: GRADIENT }}
        >
          <Users className="w-5 h-5" />
        </div>
        <h1 className="font-bold text-stone-900 truncate">{t.title}</h1>
        <div className="ml-auto flex -space-x-2">
          {recentPeople.map((m) => (
            <span key={m.uid} className="rounded-full ring-2 ring-[#FFFDF5]">
              <Avatar src={senderPhoto(m)} name={senderName(m)} className="w-7 h-7" />
            </span>
          ))}
        </div>
      </header>

      {/* messages */}
      <div className="relative flex-1 min-h-0">
        <div ref={scrollRef} onScroll={onScroll} className="absolute inset-0 overflow-y-auto overscroll-contain px-3 py-3">
          {status === 'locked' ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-stone-600 gap-2 px-6">
              <Lock className="w-8 h-8 text-[#B8252A]" />
              <p className="text-sm font-semibold">{t.locked}</p>
            </div>
          ) : status === 'loading' ? (
            <div className="h-full flex items-center justify-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#B8252A]/60 animate-pulse" />
              <span className="w-2 h-2 rounded-full bg-[#B8252A]/60 animate-pulse [animation-delay:150ms]" />
              <span className="w-2 h-2 rounded-full bg-[#B8252A]/60 animate-pulse [animation-delay:300ms]" />
            </div>
          ) : messages.length === 0 ? (
            <p className="h-full flex items-center justify-center text-center text-stone-500 text-sm px-6">
              {t.empty}
            </p>
          ) : (
            <>
              {hasMore && (
                <div className="flex justify-center pb-2">
                  <button
                    type="button"
                    onClick={loadOlder}
                    disabled={loadingOlder}
                    className="px-4 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200 text-xs font-bold text-amber-900 disabled:opacity-60 cursor-pointer"
                  >
                    {loadingOlder ? '…' : t.earlier}
                  </button>
                </div>
              )}

              {items.map((it) => {
                if (it.kind === 'day') {
                  return (
                    <div key={it.key} className="flex justify-center my-3">
                      <span className="text-[11px] font-semibold text-stone-500 bg-stone-100 rounded-full px-3 py-0.5">
                        {it.label}
                      </span>
                    </div>
                  );
                }

                const { m, firstOfRun, lastOfRun } = it;
                const mine = m.uid === user.uid;
                const canDelete = mine || isAdmin;
                const active = activeId === m.id && canDelete;

                const radius = mine
                  ? `rounded-3xl ${!firstOfRun ? 'rounded-tr-md' : ''} ${!lastOfRun ? 'rounded-br-md' : ''}`
                  : `rounded-3xl ${!firstOfRun ? 'rounded-tl-md' : ''} ${!lastOfRun ? 'rounded-bl-md' : ''}`;

                const deleteBtn = active && (
                  <button
                    type="button"
                    onClick={() => remove(m)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                    {t.del}
                  </button>
                );

                return (
                  <div
                    key={it.key}
                    className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${
                      firstOfRun ? 'mt-3' : 'mt-0.5'
                    }`}
                  >
                    {!mine &&
                      (lastOfRun ? (
                        <Avatar src={senderPhoto(m)} name={senderName(m)} className="w-7 h-7" />
                      ) : (
                        <span className="w-7 shrink-0" />
                      ))}

                    <div className={`flex flex-col max-w-[78%] ${mine ? 'items-end' : 'items-start'}`}>
                      {!mine && firstOfRun && (
                        <span className="text-[11px] font-semibold text-stone-500 mb-0.5 ml-1">
                          {senderName(m)}
                        </span>
                      )}

                      <div className="flex items-center gap-2 max-w-full">
                        {mine && deleteBtn}
                        <div
                          onClick={() => canDelete && setActiveId((a) => (a === m.id ? null : m.id))}
                          className={`px-3.5 py-2 text-[15px] leading-snug break-words whitespace-pre-wrap min-w-0 ${radius} ${
                            mine ? 'text-white' : 'bg-[#F2ECE0] text-stone-900'
                          } ${canDelete ? 'cursor-pointer' : ''}`}
                          style={mine ? { background: GRADIENT } : undefined}
                        >
                          {m.text}
                        </div>
                        {!mine && deleteBtn}
                      </div>

                      {lastOfRun && (
                        <span className="text-[10px] text-stone-400 mt-1 mx-1">{time(m.ms)}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {showJump && (
          <button
            type="button"
            onClick={jumpToBottom}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-3.5 py-1.5 rounded-full text-white text-xs font-bold shadow-lg cursor-pointer"
            style={{ background: GRADIENT }}
          >
            <ChevronDown className="w-4 h-4" />
            {t.jump}
          </button>
        )}
      </div>

      {/* message box */}
      {status !== 'locked' && (
        <div className="shrink-0 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#FFFDF5]">
          <div className="flex items-end gap-2 rounded-3xl border border-amber-300 bg-white pl-4 pr-2 py-1.5 focus-within:border-[#B8252A] transition-colors">
            <textarea
              ref={taRef}
              rows={1}
              value={draft}
              maxLength={1000}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={t.placeholder}
              className="flex-1 resize-none bg-transparent outline-none text-[15px] leading-snug py-1.5 max-h-[120px] text-stone-900 placeholder:text-stone-400"
            />
            <button
              type="button"
              onClick={send}
              disabled={!draft.trim() || sending}
              className="px-3 py-1.5 text-sm font-bold text-[#B8252A] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              {t.send}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
