import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Heart, Send, CheckCircle2, Trash2, Lock, Clock } from 'lucide-react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { emailKey, useAuth } from '../contexts/AuthContext';
import { translations } from '../lib/translations';

interface Wish {
  id: string | number;
  name: string;
  message: string;
  color: string;
  authorEmail?: string;
  approved?: boolean;
  created_at?: string;
}

interface WishWallSectionProps {
  wishes: Wish[];
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onSubmitWish: (name: string, message: string, color: string) => Promise<void>;
  onDeleteWish?: (id: string | number) => Promise<void>;
  onOpenLogin?: () => void;
}

type Profile = { name?: string; nickname?: string };

const PER_PAGE = 4; // wishes shown at a time
const ROTATE_MS = 7000; // time before the next four appear
const TILTS = [1, -1, -0.6, 0.8];

/** "Name (Nickname)" — the only way names are shown on the wall */
const formatName = (p: Profile | undefined, fallback: string): string => {
  const base = (p?.name || fallback || '').trim();
  const nick = (p?.nickname || '').trim();
  return nick ? `${base} (${nick})` : base;
};

export const WishWallSection: React.FC<WishWallSectionProps> = ({
  wishes,
  lang,
  isAdmin,
  onSubmitWish,
  onDeleteWish,
  onOpenLogin,
}) => {
  const { user, isApproved, loading } = useAuth();
  const t = translations[lang];
  const reduceMotion = useReducedMotion();

  const [message, setMessage] = useState('');
  const [color, setColor] = useState('#FEF08A');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);

  const [myProfile, setMyProfile] = useState<Profile>({});
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const fetchedRef = useRef<Set<string>>(new Set());

  const defaultWishes: Wish[] = [
    {
      id: 1,
      name: 'Kakoli & Family',
      message:
        'Shubho Bijoya and advanced Durga Puja greetings to all our Durga Bari brothers and sisters! Maa aschhen!',
      color: '#FEF08A',
      approved: true,
    },
    {
      id: 2,
      name: 'Ronojoy & Friends',
      message:
        "Can't wait for the Darjeeling tour! Guitar sessions on the hotel rooftop are going to be epic again!",
      color: '#FED7AA',
      approved: true,
    },
    {
      id: 3,
      name: 'Soma Mashi',
      message:
        'May Goddess Durga bless every child in Durga Bari with endless joy, health and prosperity. Jai Maa Durga!',
      color: '#BBF7D0',
      approved: true,
    },
  ];

  const wishList = wishes && wishes.length > 0 ? wishes : defaultWishes;
  const canWrite = Boolean(user && isApproved);
  const myEmail = (user?.email || '').trim().toLowerCase();

  // my own profile, live (so a name change shows straight away)
  useEffect(() => {
    if (!myEmail) {
      setMyProfile({});
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'user_profiles', emailKey(myEmail)),
      (s) => {
        const d = s.data();
        setMyProfile({ name: d?.name, nickname: d?.nickname });
      },
      () => {}
    );
    return unsub;
  }, [myEmail]);

  // profiles of the people who wrote wishes (one read per person, cached)
  useEffect(() => {
    const emails = new Set<string>();
    wishList.forEach((w) => {
      const em = (w.authorEmail || '').trim().toLowerCase();
      if (em && em !== myEmail) emails.add(em);
    });
    emails.forEach(async (em) => {
      const key = emailKey(em);
      if (fetchedRef.current.has(key)) return;
      fetchedRef.current.add(key);
      try {
        const s = await getDoc(doc(db, 'user_profiles', key));
        if (s.exists()) {
          const d = s.data();
          setProfiles((prev) => ({ ...prev, [key]: { name: d.name, nickname: d.nickname } }));
        }
      } catch {
        /* ignore */
      }
    });
  }, [wishes, myEmail]); // eslint-disable-line react-hooks/exhaustive-deps

  // the name written on a note: the writer's profile name + nickname, else what was saved
  const displayName = (w: Wish): string => {
    const em = (w.authorEmail || '').trim().toLowerCase();
    const p = em ? (em === myEmail ? myProfile : profiles[emailKey(em)]) : undefined;
    return p?.name ? formatName(p, w.name) : w.name;
  };

  const postingAs = formatName(myProfile, user?.displayName || myEmail.split('@')[0] || 'Member');

  // pages of four; the last page wraps around so it is always full
  const pages = useMemo<Wish[][]>(() => {
    const n = wishList.length;
    if (n === 0) return [];
    if (n <= PER_PAGE) return [wishList];
    const count = Math.ceil(n / PER_PAGE);
    return Array.from({ length: count }, (_, p) =>
      Array.from({ length: PER_PAGE }, (_, k) => wishList[(p * PER_PAGE + k) % n])
    );
  }, [wishList]);

  const current = pages.length ? Math.min(page, pages.length - 1) : 0;

  // automatic: four, then the next four, then the next four ...
  useEffect(() => {
    if (pages.length < 2 || paused || reduceMotion) return;
    const id = setInterval(() => {
      setPage((p) => (Math.min(p, pages.length - 1) + 1) % pages.length);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [pages.length, paused, reduceMotion, current]);

  const visible = pages[current] || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    if (!message.trim()) return;

    setSubmitting(true);
    setErrorMsg('');
    try {
      await onSubmitWish(postingAs, message.trim(), color);
      setMessage('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to post wish');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="wish-wall" className="py-20 relative paper-texture bg-[#FAF3E0]">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
          <div>
            <div className="washi-tape px-4 py-1 text-xs font-bold text-amber-900 inline-block mb-2">
              ✦ GUESTBOOK & WISH WALL ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-amber-900">
              {t.wishWall}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Post a Wish Box */}
          <div className="lg:col-span-4 bg-[#FFFDF5] p-6 rounded-lg border-2 border-amber-300 shadow-xl">
            <h3 className="text-xl font-bold text-stone-900 mb-3 flex items-center gap-2">
              <Heart className="w-5 h-5 text-red-600 fill-red-600" />
              <span>{t.postWish}</span>
            </h3>

            {!user ? (
              <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-red-100 text-[#B8252A] flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-stone-800">
                  Only signed-in Durga Bari Family & Admin members can write on the Wish Wall.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenLogin) {
                      onOpenLogin();
                    } else {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="w-full py-2.5 bg-[#B8252A] text-white font-bold rounded shadow hover:bg-red-800 transition-colors text-xs cursor-pointer"
                >
                  Login with Google / Gmail
                </button>
              </div>
            ) : loading ? (
              <div className="py-6 text-center text-xs font-bold text-stone-600">
                Checking family membership...
              </div>
            ) : !canWrite ? (
              <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center mx-auto">
                  <Clock className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-stone-900">Waiting for Admin Approval</p>
                <p className="text-[11px] text-stone-600">
                  Signed in as <span className="font-bold">{user.email}</span>. Once Admin approves
                  your request, you can post wishes here.
                </p>
              </div>
            ) : (
              <>
                {success && (
                  <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 p-3 rounded text-xs font-bold flex items-center gap-2 mb-4">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Thank you! Your wish has been posted to our Durga Bari wall!</span>
                  </div>
                )}

                {errorMsg && (
                  <div className="bg-red-50 border border-red-300 text-red-900 p-3 rounded text-xs font-bold mb-4">
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* the name comes from the profile and cannot be changed here */}
                  <div className="rounded border border-amber-200 bg-amber-50/70 px-3 py-2">
                    <span className="block text-[11px] font-bold text-stone-500">
                      {lang === 'bn' ? 'এই নামে পোস্ট হবে' : 'Posting as'}
                    </span>
                    <span className="block text-sm font-bold text-stone-900 break-words">
                      {postingAs}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Wish Message
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="e.g. Shubho Bijoya to everyone!"
                      className="w-full px-3 py-2 border rounded bg-white text-stone-900 text-sm focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Note Color
                    </label>
                    <div className="flex gap-2">
                      {['#FEF08A', '#FED7AA', '#BBF7D0', '#DDD6FE'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColor(c)}
                          className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                            color === c ? 'scale-110 border-stone-800' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-[#B8252A] text-white font-bold rounded shadow hover:bg-red-800 transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Posting...' : t.submitWish}</span>
                  </button>
                </form>
              </>
            )}
          </div>

          {/* Sticky notes: four at a time, changing by themselves */}
          <div
            className="lg:col-span-8"
            onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setPaused(false)}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.3 } }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:min-h-[26rem] content-start"
              >
                {visible.map((wish, idx) => (
                  <motion.div
                    key={`${current}-${wish.id}-${idx}`}
                    initial={{ opacity: 0, scale: 0.9, y: 16 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ delay: idx * 0.12, type: 'spring', stiffness: 150, damping: 18 }}
                    whileHover={{ rotate: 0 }}
                    style={{ backgroundColor: wish.color || '#FEF08A', rotate: TILTS[idx % 4] }}
                    className="p-5 rounded shadow-lg border border-amber-300 relative"
                  >
                    <div className="w-4 h-4 rounded-full bg-red-700 border border-red-900 absolute -top-2 left-1/2 -translate-x-1/2 shadow-sm" />

                    {isAdmin && onDeleteWish && (
                      <button
                        type="button"
                        onClick={() => onDeleteWish(wish.id)}
                        className="absolute top-2 right-2 text-red-700 hover:text-red-900 p-1 cursor-pointer"
                        title="Delete Wish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    <p className="font-handwriting text-2xl text-stone-900 font-bold leading-relaxed mb-3 break-words">
                      "{wish.message}"
                    </p>

                    <p className="text-xs font-bold text-stone-700 text-right break-words">
                      — {displayName(wish)}
                    </p>
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>

            {pages.length > 1 && (
              <div className="mt-6 flex items-center justify-center gap-2">
                {pages.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPage(i)}
                    aria-label={`${i + 1} / ${pages.length}`}
                    aria-current={i === current ? 'true' : undefined}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      i === current ? 'w-6 bg-[#B8252A]' : 'w-2 bg-amber-900/25 hover:bg-amber-900/45'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
