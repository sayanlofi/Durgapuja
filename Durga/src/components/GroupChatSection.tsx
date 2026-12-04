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
  updateDoc,
  deleteField,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ArrowLeft, Camera, ChevronDown, Lock, Smile, Trash2, Users } from 'lucide-react';
import { db } from '../lib/firebase';
import { emailKey, useAuth } from '../contexts/AuthContext';
import { ImageCropper } from './ImageCropper';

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
  reactions: Record<string, string>; // uid -> reaction code
}

type Profile = { name?: string; nickname?: string; photoUrl?: string };

type Item =
  | { kind: 'day'; key: string; label: string }
  | { kind: 'msg'; key: string; m: ChatMsg; firstOfRun: boolean; lastOfRun: boolean };

const PAGE = 40; // messages loaded at first, and per "earlier messages" tap
const RUN_MS = 5 * 60 * 1000; // messages from one person within 5 minutes form a group
const GRADIENT = 'linear-gradient(135deg,#B8252A 0%,#E0562B 100%)';

// codes are what is stored (and checked by the Firestore rules); emoji are only for display
const REACTIONS = [
  { code: 'heart', e: '❤️' },
  { code: 'laugh', e: '😂' },
  { code: 'wow', e: '😮' },
  { code: 'sad', e: '😢' },
  { code: 'like', e: '👍' },
  { code: 'pray', e: '🙏' },
];

const STICKERS = [
  { code: 'jai_maa', emoji: '🙏', bn: 'জয় মা দুর্গা', en: 'Jai Maa Durga', from: '#B8252A', to: '#E0562B' },
  { code: 'bijoya', emoji: '🌺', bn: 'শুভ বিজয়া', en: 'Shubho Bijoya', from: '#9D174D', to: '#F472B6' },
  { code: 'dhak', emoji: '🥁', bn: 'ঢাক বাজছে!', en: 'Dhak beats!', from: '#B45309', to: '#FBBF24' },
  { code: 'diya', emoji: '🪔', bn: 'আলোর উৎসব', en: 'Festival of lights', from: '#7C2D12', to: '#F59E0B' },
  { code: 'haha', emoji: '😂', bn: 'হা হা হা!', en: 'Haha!', from: '#047857', to: '#34D399' },
  { code: 'love', emoji: '❤️', bn: 'ভালোবাসা', en: 'Love', from: '#BE123C', to: '#FB7185' },
  { code: 'thanks', emoji: '🤝', bn: 'ধন্যবাদ', en: 'Thank you', from: '#0F766E', to: '#5EEAD4' },
  { code: 'party', emoji: '🎉', bn: 'আনন্দ করো!', en: 'Celebrate!', from: '#6D28D9', to: '#C4B5FD' },
  { code: 'bhog', emoji: '🍛', bn: 'ভোগ খাবো!', en: 'Bhog time!', from: '#A16207', to: '#FDE68A' },
  { code: 'miss', emoji: '🥺', bn: 'মিস করছি', en: 'Missing you', from: '#1D4ED8', to: '#93C5FD' },
  { code: 'sleepy', emoji: '😴', bn: 'ঘুম পাচ্ছে', en: 'Sleepy', from: '#475569', to: '#CBD5E1' },
  { code: 'ok', emoji: '👍', bn: 'ঠিক আছে', en: 'Okay!', from: '#15803D', to: '#86EFAC' },
];
type Sticker = (typeof STICKERS)[number];

const EMOJI_GROUPS = [
  {
    bn: 'মুখ',
    en: 'Faces',
    items: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😋', '😎', '🤩', '🥳', '😏', '😴', '🤔', '🤗', '😢', '😭', '😡', '🥺', '😱', '🤯', '🙄'],
  },
  {
    bn: 'উৎসব ও খাবার',
    en: 'Festival & food',
    items: ['🙏', '🪔', '🌺', '🌼', '🌸', '🥁', '🎉', '🎊', '✨', '🔥', '🎶', '🎸', '🍛', '🍚', '🍮', '🍬', '🍨', '☕', '🥭', '🏔️', '🚂', '📸', '🎁', '🕉️'],
  },
  {
    bn: 'হাত ও হৃদয়',
    en: 'Hands & hearts',
    items: ['👍', '👏', '🙌', '🤝', '💪', '👋', '🤞', '✌️', '❤️', '🧡', '💛', '💚', '💙', '💜', '🤍', '💖', '💯', '🎯', '👀', '😻'],
  },
];

// each person gets one accent colour on their message bubbles
const ACCENTS = ['#B8252A', '#D97706', '#047857', '#4338CA', '#0F766E', '#9D174D', '#7C2D12'];
const accentFor = (uid: string): string => {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  return ACCENTS[h % ACCENTS.length];
};

// a sticker is sent as a message whose text is "sticker:<code>"
const stickerOf = (text: string): Sticker | undefined =>
  text.startsWith('sticker:') ? STICKERS.find((s) => `sticker:${s.code}` === text) : undefined;

const EMOJI_ONLY = new RegExp('^[\\p{Extended_Pictographic}\\u200d\\ufe0f\\s]+$', 'u');
const EMOJI_ONE = new RegExp('\\p{Extended_Pictographic}', 'u');
const isEmojiOnly = (text: string): boolean => {
  const s = text.trim();
  if (!s || !EMOJI_ONLY.test(s)) return false;
  return Array.from(s).filter((ch) => EMOJI_ONE.test(ch)).length <= 3;
};

const StickerView: React.FC<{ sticker: Sticker; lang: 'bn' | 'en'; small?: boolean }> = ({
  sticker,
  lang,
  small,
}) => (
  <div
    className={`${small ? 'w-24 h-24' : 'w-32 h-32'} rounded-3xl flex flex-col items-center justify-center text-center p-2 border-4 border-white shadow-lg`}
    style={{
      background: `linear-gradient(135deg, ${sticker.from}, ${sticker.to})`,
      transform: small ? undefined : 'rotate(-3deg)',
    }}
  >
    <span
      className={small ? 'text-3xl' : 'text-5xl'}
      style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,.25))' }}
    >
      {sticker.emoji}
    </span>
    <span
      className={`${small ? 'text-[11px]' : 'text-sm'} mt-1 font-extrabold leading-tight text-white`}
      style={{ textShadow: '0 1px 2px rgba(0,0,0,.35)' }}
    >
      {lang === 'bn' ? sticker.bn : sticker.en}
    </span>
  </div>
);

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
    emojiTab: 'ইমোজি',
    stickerTab: 'স্টিকার',
    changePhoto: 'গ্রুপের ছবি বদলান',
    cropTitle: 'গ্রুপের ছবি',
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
    emojiTab: 'Emoji',
    stickerTab: 'Stickers',
    changePhoto: 'Change group photo',
    cropTitle: 'Group photo',
  },
};

/* ------------------------------------------------------------------ */
/* Decoration: faded kash flowers growing from the ground + falling   */
/* shiuli. Pure SVG + CSS, so it stays light on phones.               */
/* ------------------------------------------------------------------ */

const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

const KASH = Array.from({ length: 26 }, (_, i) => ({
  x: 24 + (i * 1152) / 25 + (rand(i + 7) - 0.5) * 30,
  h: 120 + rand(i + 31) * 100,
  lean: (rand(i + 55) - 0.5) * 50,
  delay: -rand(i + 77) * 6,
  dur: 4 + rand(i + 91) * 3,
}));

const SHIULI = Array.from({ length: 12 }, (_, i) => ({
  left: rand(i + 1) * 100,
  size: 18 + rand(i + 20) * 18,
  dur: 14 + rand(i + 40) * 12,
  delay: -rand(i + 60) * 26,
  dx: (rand(i + 80) - 0.5) * 80,
  rot: rand(i + 100) * 360,
  op: 0.3 + rand(i + 120) * 0.25,
  swing: 3 + rand(i + 140) * 3,
}));

// marigold garland hanging across the top: positions along four sagging arcs
const GARLAND_PATH = Array.from({ length: 4 }, (_, s) => {
  const x0 = 300 * s;
  return `${s === 0 ? `M${x0} 8 ` : ''}Q${x0 + 150} 62 ${x0 + 300} 8`;
}).join(' ');
const GARLAND = (() => {
  const pts: { x: number; y: number; k: number }[] = [];
  for (let s = 0; s < 4; s++) {
    const x0 = 300 * s;
    const x1 = x0 + 300;
    const cx = x0 + 150;
    for (let i = 0; i <= 8; i++) {
      if (s > 0 && i === 0) continue;
      const t = i / 8;
      pts.push({
        x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1,
        y: (1 - t) * (1 - t) * 8 + 2 * (1 - t) * t * 62 + t * t * 8,
        k: pts.length,
      });
    }
  }
  return pts;
})();

const DECOR_CSS = `
@keyframes chatFall {
  0%   { transform: translate3d(0,-12vh,0) rotate(var(--r0)); }
  100% { transform: translate3d(var(--dx),112vh,0) rotate(calc(var(--r0) + 300deg)); }
}
@keyframes chatSwing {
  from { transform: translateX(-10px) rotate(-14deg); }
  to   { transform: translateX(10px) rotate(14deg); }
}
@keyframes chatSway {
  from { transform: rotate(-1.8deg); }
  to   { transform: rotate(1.8deg); }
}
@keyframes chatHeartPop {
  0%   { transform: scale(.3); opacity: 0; }
  30%  { transform: scale(1.3); opacity: 1; }
  100% { transform: scale(1) translateY(-16px); opacity: 0; }
}
.chat-fall  { animation: chatFall linear infinite; will-change: transform; }
.chat-swing { animation: chatSwing ease-in-out infinite alternate; }
.chat-sway  { animation: chatSway ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes chatGarland {
  from { transform: rotate(-0.7deg); }
  to   { transform: rotate(0.7deg); }
}
@keyframes chatFlicker {
  0%, 100% { transform: scale(1, 1); opacity: .95; }
  50%      { transform: scale(.88, 1.12); opacity: .75; }
}
.chat-garland { animation: chatGarland 6s ease-in-out infinite alternate; transform-origin: 50% 0; }
.chat-flame   { animation: chatFlicker 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
@media (prefers-reduced-motion: reduce) {
  .chat-fall, .chat-swing, .chat-sway, .chat-garland, .chat-flame { animation: none; }
  .chat-fall { display: none; }
}
`;

const ChatDecor: React.FC = React.memo(() => (
  <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
    {/* one flower, drawn once and reused */}
    <svg width="0" height="0" style={{ position: 'absolute' }}>
      <defs>
        <symbol id="chat-shiuli" viewBox="0 0 40 40">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse
              key={a}
              cx="20"
              cy="9.5"
              rx="4.6"
              ry="9"
              fill="#ffffff"
              stroke="#EADBC0"
              strokeWidth="0.8"
              transform={`rotate(${a} 20 20)`}
            />
          ))}
          <circle cx="20" cy="20" r="3.6" fill="#F59E0B" />
        </symbol>
        <symbol id="chat-diya" viewBox="0 0 40 40">
          <path d="M3 22 Q20 41 37 22 Q20 28 3 22Z" fill="#B45309" />
          <ellipse cx="20" cy="22" rx="17" ry="3" fill="#D97706" />
          <g className="chat-flame">
            <path d="M20 3 Q28 14 20 22 Q12 14 20 3Z" fill="#FBBF24" />
            <path d="M20 9 Q24.5 16 20 22 Q15.5 16 20 9Z" fill="#F97316" />
          </g>
        </symbol>
        <linearGradient id="chat-kash-grad" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#EDE2C8" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>
    </svg>

    {/* very faint Durga picture, like the portal */}
    <div
      className="absolute inset-0 bg-cover bg-center opacity-[0.07]"
      style={{ backgroundImage: "url('/images/durga_puja.jpg')" }}
    />

    {/* falling shiuli */}
    {SHIULI.map((f, i) => (
      <span
        key={i}
        className="chat-fall absolute top-0"
        style={
          {
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.op,
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
            '--dx': `${f.dx}px`,
            '--r0': `${f.rot}deg`,
          } as React.CSSProperties
        }
      >
        <svg
          viewBox="0 0 40 40"
          width="100%"
          height="100%"
          className="chat-swing"
          style={{ animationDuration: `${f.swing}s` }}
        >
          <use href="#chat-shiuli" width="40" height="40" />
        </svg>
      </span>
    ))}

    {/* marigold garland (genda phool) hanging from the top */}
    <svg
      viewBox="0 0 1200 80"
      preserveAspectRatio="xMidYMin slice"
      className="chat-garland absolute top-0 left-0 w-full h-[46px] opacity-85"
    >
      <path d={GARLAND_PATH} stroke="#7C8B4F" strokeWidth="2" fill="none" />
      {GARLAND.map((g) => (
        <g key={g.k} transform={`translate(${g.x} ${g.y})`}>
          <circle r="9" fill={g.k % 3 === 0 ? '#EA580C' : '#F59E0B'} />
          <circle r="6.2" fill={g.k % 3 === 0 ? '#F59E0B' : '#FBBF24'} />
          <circle r="2.6" fill="#B45309" />
        </g>
      ))}
    </svg>

    {/* two small lamps standing on the ground */}
    <svg viewBox="0 0 40 40" className="absolute bottom-1 left-2 w-9 h-9 opacity-80">
      <use href="#chat-diya" width="40" height="40" />
    </svg>
    <svg viewBox="0 0 40 40" className="absolute bottom-1 right-2 w-9 h-9 opacity-80">
      <use href="#chat-diya" width="40" height="40" />
    </svg>

    {/* kash flowers growing from the ground */}
    <svg
      viewBox="0 0 1200 240"
      preserveAspectRatio="xMidYMax slice"
      className="absolute bottom-0 left-0 w-full h-[140px] sm:h-[190px] opacity-45"
    >
      <rect x="0" y="234" width="1200" height="6" fill="#C9D3A5" opacity="0.5" />
      {KASH.map((k, i) => {
        const topY = 240 - k.h;
        return (
          <g
            key={i}
            className="chat-sway"
            style={{ animationDelay: `${k.delay}s`, animationDuration: `${k.dur}s` }}
          >
            {i % 3 === 0 && (
              <>
                <path
                  d={`M${k.x} 240 Q ${k.x - 22} 205 ${k.x - 40} 172`}
                  stroke="#A7B885"
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d={`M${k.x} 240 Q ${k.x + 22} 208 ${k.x + 38} 180`}
                  stroke="#A7B885"
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                />
              </>
            )}
            <path
              d={`M${k.x} 240 C ${k.x + k.lean * 0.1} ${240 - k.h * 0.4}, ${k.x + k.lean * 0.6} ${
                240 - k.h * 0.75
              }, ${k.x + k.lean} ${topY}`}
              stroke="#B3AE8C"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
            <g transform={`translate(${k.x + k.lean} ${topY}) rotate(${k.lean * 0.9})`}>
              <ellipse
                cx="0"
                cy="-26"
                rx="10"
                ry="34"
                fill="url(#chat-kash-grad)"
                stroke="#E4D7BC"
                strokeWidth="0.8"
              />
              <path
                d="M0 0 Q-7 -22 -14 -46 M0 0 Q0 -28 0 -62 M0 0 Q7 -22 14 -46 M0 -6 Q-9 -20 -17 -34 M0 -6 Q9 -20 17 -34"
                stroke="#F4EBD6"
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
              />
            </g>
          </g>
        );
      })}
    </svg>
  </div>
));

/* ------------------------------------------------------------------ */

const toMsg = (d: QueryDocumentSnapshot<DocumentData>): ChatMsg => {
  const data = d.data({ serverTimestamps: 'estimate' });
  const reactions: Record<string, string> =
    data.reactions && typeof data.reactions === 'object' ? (data.reactions as Record<string, string>) : {};
  return {
    id: d.id,
    uid: data.uid || '',
    email: String(data.email || '').trim().toLowerCase(),
    name: data.name || '',
    nickname: data.nickname || '',
    legacyPhoto: data.photoUrl || '',
    text: data.text || '',
    ms: data.createdAt?.toMillis?.() ?? Date.now(),
    reactions,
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
  const [popId, setPopId] = useState<string | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [panel, setPanel] = useState<null | 'emoji' | 'sticker'>(null);
  const [crop, setCrop] = useState<File | null>(null);
  const [groupPhoto, setGroupPhoto] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const cursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const firstSnapRef = useRef(true);
  const nearBottomRef = useRef(true);
  const lastIdRef = useRef('');
  const restoreRef = useRef<{ prevH: number; prevTop: number } | null>(null);
  const fetchedRef = useRef<Set<string>>(new Set());
  const tapRef = useRef<{ id: string; t: number; timer: number | null }>({ id: '', t: 0, timer: null });

  const displayName = (me.name || user?.displayName || (user?.email || '').split('@')[0] || 'Member').slice(0, 60);

  // the group's picture (set by the admin)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'chatGroup'),
      (s) => setGroupPhoto(String(s.data()?.photoUrl || '')),
      () => {}
    );
    return unsub;
  }, []);

  // keep the page itself from scrolling behind the chat
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Live: the newest PAGE messages. Everything that arrives is kept, so nothing disappears
  // from the screen when the live window moves on. Reactions arrive the same way.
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
  }, [vp.h, panel]);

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

  const post = async (text: string): Promise<boolean> => {
    if (!text || !user || sending) return false;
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
      return true;
    } catch (err: any) {
      console.error('Send failed:', err);
      if (err?.code === 'permission-denied') setStatus('locked');
      return false;
    } finally {
      setSending(false);
    }
  };

  const send = async () => {
    const ok = await post(draft.trim());
    if (ok) {
      setDraft('');
      taRef.current?.focus(); // keeps the phone keyboard open
    }
  };

  const sendSticker = async (code: string) => {
    setPanel(null);
    await post(`sticker:${code}`);
  };

  const addEmoji = (emoji: string) => {
    const ta = taRef.current;
    const start = ta?.selectionStart ?? draft.length;
    const end = ta?.selectionEnd ?? draft.length;
    setDraft((draft.slice(0, start) + emoji + draft.slice(end)).slice(0, 1000));
    const pos = start + emoji.length;
    requestAnimationFrame(() => taRef.current?.setSelectionRange(pos, pos));
  };

  const togglePanel = () => {
    setPanel((p) => (p ? null : 'emoji'));
    taRef.current?.blur(); // hides the phone keyboard
  };

  const saveGroupPhoto = async (url: string) => {
    setCrop(null);
    try {
      await setDoc(
        doc(db, 'settings', 'chatGroup'),
        { photoUrl: url, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (err) {
      console.error('Group photo failed:', err);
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

  // ---- reactions ----
  const setLocalReaction = (id: string, uid: string, code: string | undefined) => {
    setById((prev) => {
      const cur = prev.get(id);
      if (!cur) return prev;
      const next = new Map(prev);
      const r = { ...cur.reactions };
      if (code) r[uid] = code;
      else delete r[uid];
      next.set(id, { ...cur, reactions: r });
      return next;
    });
  };

  const react = async (m: ChatMsg, code: string) => {
    if (!user) return;
    const previous = m.reactions[user.uid];
    const removing = previous === code;
    setLocalReaction(m.id, user.uid, removing ? undefined : code); // instant
    try {
      await updateDoc(doc(db, 'group_messages', m.id), {
        [`reactions.${user.uid}`]: removing ? deleteField() : code,
      });
    } catch (err) {
      console.error('Reaction failed:', err);
      setLocalReaction(m.id, user.uid, previous); // put it back
    }
  };

  const heartPop = (m: ChatMsg) => {
    if (user && m.reactions[user.uid] !== 'heart') react(m, 'heart');
    setPopId(m.id);
    window.setTimeout(() => setPopId((p) => (p === m.id ? null : p)), 700);
  };

  // one tap: open the reaction bar. double tap: heart.
  const onBubbleClick = (e: React.MouseEvent, m: ChatMsg) => {
    e.stopPropagation();
    const now = Date.now();
    const tp = tapRef.current;
    if (tp.id === m.id && now - tp.t < 300) {
      if (tp.timer) window.clearTimeout(tp.timer);
      tapRef.current = { id: '', t: 0, timer: null };
      heartPop(m);
      return;
    }
    if (tp.timer) window.clearTimeout(tp.timer);
    const timer = window.setTimeout(() => setActiveId((a) => (a === m.id ? null : m.id)), 280);
    tapRef.current = { id: m.id, t: now, timer };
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
    <>
    <div
      className="fixed left-0 w-full flex flex-col bg-[#FFFDF5] text-[#2C1810] z-50"
      style={{ height: vp.h, top: vp.top }}
    >
      <style>{DECOR_CSS}</style>

      {/* slim top bar */}
      <header className="shrink-0 flex items-center gap-2.5 px-3 py-2 bg-[#FFFDF5]">
        <a href="/" aria-label={t.back} className="p-2 -ml-1 rounded-full hover:bg-amber-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-stone-800" />
        </a>
        <div className="relative shrink-0">
          <div
            className="w-10 h-10 rounded-full text-white flex items-center justify-center overflow-hidden ring-2 ring-amber-300"
            style={{ background: GRADIENT }}
          >
            {groupPhoto ? (
              <img src={groupPhoto} alt="" className="w-full h-full object-cover" />
            ) : (
              <Users className="w-5 h-5" />
            )}
          </div>
          {isAdmin && (
            <label
              title={t.changePhoto}
              className="absolute -bottom-1 -right-1 p-1 rounded-full bg-[#B8252A] text-white shadow cursor-pointer hover:bg-red-800"
            >
              <Camera className="w-3 h-3" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f && f.type.startsWith('image/')) setCrop(f);
                }}
              />
            </label>
          )}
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
      {/* red and cream border, like a lal-par sari */}
      <div
        className="h-[4px] shrink-0"
        style={{ background: 'repeating-linear-gradient(90deg,#B8252A 0 8px,#FFFDF5 8px 14px)' }}
      />

      {/* messages */}
      <div className="relative flex-1 min-h-0 paper-texture overflow-hidden">
        <ChatDecor />

        <div
          ref={scrollRef}
          onScroll={onScroll}
          onClick={() => setActiveId(null)}
          className="absolute inset-0 overflow-y-auto overscroll-contain px-3 py-3"
        >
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
            <p className="h-full flex items-center justify-center text-center text-stone-600 text-sm px-6">
              {t.empty}
            </p>
          ) : (
            <>
              {hasMore && (
                <div className="flex justify-center pb-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      loadOlder();
                    }}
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
                      <span className="washi-tape inline-block px-3 py-0.5 text-[11px] font-bold text-amber-900">
                        {it.label}
                      </span>
                    </div>
                  );
                }

                const { m, firstOfRun, lastOfRun } = it;
                const mine = m.uid === user.uid;
                const canDelete = mine || isAdmin;
                const open = activeId === m.id;
                const myReaction = m.reactions[user.uid];
                const accent = accentFor(m.uid);
                const sticker = stickerOf(m.text);
                const bigEmoji = !sticker && isEmojiOnly(m.text);

                const counts: Record<string, number> = {};
                Object.values(m.reactions).forEach((c) => {
                  counts[c] = (counts[c] || 0) + 1;
                });
                const chips = REACTIONS.filter((r) => counts[r.code]);

                const radius = mine
                  ? `rounded-3xl ${!firstOfRun ? 'rounded-tr-md' : ''} ${!lastOfRun ? 'rounded-br-md' : ''}`
                  : `rounded-3xl ${!firstOfRun ? 'rounded-tl-md' : ''} ${!lastOfRun ? 'rounded-bl-md' : ''}`;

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
                        <span className="text-[11px] font-bold mb-0.5 ml-1" style={{ color: accent }}>
                          {senderName(m)}
                        </span>
                      )}

                      <div className="relative max-w-full">
                        {sticker ? (
                          <div onClick={(e) => onBubbleClick(e, m)} className="select-none cursor-pointer">
                            <StickerView sticker={sticker} lang={lang} />
                          </div>
                        ) : bigEmoji ? (
                          <div
                            onClick={(e) => onBubbleClick(e, m)}
                            className="text-5xl leading-tight select-none cursor-pointer"
                          >
                            {m.text.trim()}
                          </div>
                        ) : (
                          <div
                            onClick={(e) => onBubbleClick(e, m)}
                            className={`px-3.5 py-2 text-[15px] leading-snug break-words whitespace-pre-wrap select-none cursor-pointer ${radius} ${
                              mine ? 'text-white' : 'bg-white text-stone-900'
                            }`}
                            style={
                              mine
                                ? {
                                    backgroundImage: `radial-gradient(rgba(255,255,255,0.2) 1px, transparent 1.3px), ${GRADIENT}`,
                                    backgroundSize: '10px 10px, auto',
                                    boxShadow:
                                      'inset 0 0 0 1px rgba(255,255,255,0.25), 0 2px 6px rgba(184,37,42,0.28)',
                                  }
                                : {
                                    backgroundImage:
                                      'radial-gradient(rgba(184,37,42,0.09) 1px, transparent 1.3px)',
                                    backgroundSize: '10px 10px',
                                    borderLeft: `4px solid ${accent}`,
                                    boxShadow: '0 1px 4px rgba(44,24,16,0.12)',
                                  }
                            }
                          >
                            {m.text}
                          </div>
                        )}
                        {popId === m.id && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 flex items-center justify-center pointer-events-none text-4xl"
                            style={{ animation: 'chatHeartPop 0.7s ease-out forwards' }}
                          >
                            ❤️
                          </span>
                        )}
                      </div>

                      {chips.length > 0 && (
                        <div className={`flex flex-wrap gap-1 -mt-1.5 relative z-10 ${mine ? 'justify-end pr-2' : 'justify-start pl-2'}`}>
                          {chips.map((r) => (
                            <button
                              key={r.code}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                react(m, r.code);
                              }}
                              className={`flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-xs shadow-sm cursor-pointer ${
                                myReaction === r.code
                                  ? 'bg-red-50 border-red-300'
                                  : 'bg-white border-amber-200'
                              }`}
                            >
                              <span className="text-sm leading-none">{r.e}</span>
                              {counts[r.code] > 1 && (
                                <span className="font-bold text-stone-700">{counts[r.code]}</span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}

                      {open && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-1.5 flex items-center gap-0.5 rounded-full bg-white border border-amber-200 shadow-md px-1.5 py-1"
                        >
                          {REACTIONS.map((r) => (
                            <button
                              key={r.code}
                              type="button"
                              aria-label={r.code}
                              onClick={() => {
                                react(m, r.code);
                                setActiveId(null);
                              }}
                              className={`text-xl leading-none p-1 rounded-full hover:scale-125 transition-transform cursor-pointer ${
                                myReaction === r.code ? 'bg-amber-100' : ''
                              }`}
                            >
                              {r.e}
                            </button>
                          ))}
                          {canDelete && (
                            <button
                              type="button"
                              aria-label={t.del}
                              title={t.del}
                              onClick={() => remove(m)}
                              className="ml-0.5 p-1.5 rounded-full text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}

                      {lastOfRun && (
                        <span className="text-[10px] text-stone-500 mt-1 mx-1">{time(m.ms)}</span>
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
            className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-3.5 py-1.5 rounded-full text-white text-xs font-bold shadow-lg cursor-pointer z-20"
            style={{ background: GRADIENT }}
          >
            <ChevronDown className="w-4 h-4" />
            {t.jump}
          </button>
        )}
      </div>

      {/* message box */}
      {status !== 'locked' && (
        <div className="shrink-0 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#FFFDF5] border-t-2 border-dashed border-amber-300">
          <div className="flex items-end gap-1 rounded-3xl border border-amber-300 bg-white pl-1.5 pr-2 py-1.5 focus-within:border-[#B8252A] transition-colors">
            <button
              type="button"
              onClick={togglePanel}
              aria-label="Emoji"
              className={`p-2 rounded-full cursor-pointer transition-colors ${
                panel ? 'bg-amber-100 text-[#B8252A]' : 'text-stone-500 hover:bg-amber-50'
              }`}
            >
              <Smile className="w-5 h-5" />
            </button>
            <textarea
              ref={taRef}
              rows={1}
              value={draft}
              maxLength={1000}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              onFocus={() => setPanel(null)}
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

          {panel && (
            <div className="mt-2 rounded-2xl border border-amber-200 bg-white overflow-hidden">
              <div className="flex border-b border-amber-100">
                {(['emoji', 'sticker'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPanel(tab)}
                    className={`flex-1 py-2 text-xs font-bold cursor-pointer ${
                      panel === tab ? 'text-[#B8252A] border-b-2 border-[#B8252A]' : 'text-stone-500'
                    }`}
                  >
                    {tab === 'emoji' ? `😊 ${t.emojiTab}` : `🏷️ ${t.stickerTab}`}
                  </button>
                ))}
              </div>
              <div className="h-48 overflow-y-auto p-2">
                {panel === 'emoji' ? (
                  EMOJI_GROUPS.map((g) => (
                    <div key={g.en} className="mb-2">
                      <p className="text-[11px] font-bold text-stone-500 mb-1 px-1">
                        {lang === 'bn' ? g.bn : g.en}
                      </p>
                      <div className="grid grid-cols-8 gap-0.5">
                        {g.items.map((e) => (
                          <button
                            key={e}
                            type="button"
                            onClick={() => addEmoji(e)}
                            className="text-2xl leading-none p-1 rounded hover:bg-amber-100 cursor-pointer"
                          >
                            {e}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="grid grid-cols-3 gap-2 justify-items-center">
                    {STICKERS.map((st) => (
                      <button
                        key={st.code}
                        type="button"
                        onClick={() => sendSticker(st.code)}
                        className="cursor-pointer hover:scale-105 transition-transform"
                      >
                        <StickerView sticker={st} lang={lang} small />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>

    {crop && (
      <ImageCropper
        file={crop}
        aspect={1}
        round
        outWidth={256}
        outHeight={256}
        quality={0.85}
        title={t.cropTitle}
        onCancel={() => setCrop(null)}
        onDone={saveGroupPhoto}
      />
    )}
    </>
  );
};
