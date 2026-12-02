import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { emailKey, useAuth } from '../contexts/AuthContext';
import { translations } from '../lib/translations';
import {
  BookMarked,
  CalendarDays,
  Compass,
  Globe,
  Heart,
  Images,
  Info,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  Target,
  UserCircle,
  Users,
} from 'lucide-react';

interface NavbarProps {
  lang: 'bn' | 'en';
  onToggleLang: () => void;
  onOpenAdmin: () => void;
  onOpenProfile?: () => void;
}

const TABS = [
  { id: 'next-festival', Icon: CalendarDays, short: { bn: 'উৎসব', en: 'Festival' } },
  { id: 'next-tour', Icon: Compass, short: { bn: 'ভ্রমণ', en: 'Tour' } },
  { id: 'memories', Icon: Images, short: { bn: 'স্মৃতি', en: 'Memories' } },
  { id: 'community', Icon: Users, short: { bn: 'পরিবার', en: 'Family' } },
];

const MORE_ITEMS = [
  { id: 'targets', Icon: Target },
  { id: 'about', Icon: Info },
  { id: 'wish-wall', Icon: Heart },
];

const ALL_IDS = [...TABS, ...MORE_ITEMS].map((x) => x.id);

const ui = {
  bn: {
    more: 'আরও',
    profile: 'আমার প্রোফাইল',
    admin: 'অ্যাডমিন প্যানেল',
    login: 'লগইন',
    loginHint: 'পরিবারের সদস্য বা অ্যাডমিন — Google দিয়ে লগইন করুন।',
    family: 'পরিবারের সদস্য',
    admin_role: 'অ্যাডমিন',
  },
  en: {
    more: 'More',
    profile: 'My profile',
    admin: 'Admin panel',
    login: 'Login',
    loginHint: 'Family member or admin — sign in with Google.',
    family: 'Family member',
    admin_role: 'Admin',
  },
};

/** Live name + photo of the signed-in person */
const useMyProfile = (email?: string | null) => {
  const [p, setP] = useState<{ name?: string; photoUrl?: string }>({});
  useEffect(() => {
    if (!email) {
      setP({});
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'user_profiles', emailKey(email)),
      (snap) => {
        const d = snap.data();
        setP({ name: d?.name, photoUrl: d?.photoUrl });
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
    <img
      src={src}
      alt=""
      className={`${className} rounded-full object-cover border-2 border-amber-300 bg-white shrink-0`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${className} rounded-full bg-amber-100 text-[#B8252A] font-bold flex items-center justify-center border-2 border-amber-300 shrink-0`}
    >
      {(name || '?').trim()[0]?.toUpperCase() || '?'}
    </span>
  );

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  onToggleLang,
  onOpenAdmin,
  onOpenProfile,
}) => {
  const { user, isAdmin, signOut } = useAuth();
  const t = translations[lang];
  const c = ui[lang];
  const me = useMyProfile(user?.email);

  const [moreOpen, setMoreOpen] = useState(false);
  const [active, setActive] = useState('');

  const displayName =
    me.name || user?.displayName || (user?.email || '').split('@')[0] || '';
  const photo = me.photoUrl || user?.photoURL || '';

  const navItems = [
    { id: 'next-festival', label: t.nextFestival, color: 'bg-red-700 text-white' },
    { id: 'next-tour', label: t.nextTour, color: 'bg-amber-700 text-white' },
    { id: 'memories', label: t.memories, color: 'bg-emerald-800 text-white' },
    { id: 'community', label: t.community, color: 'bg-indigo-900 text-white' },
    { id: 'targets', label: t.targets, color: 'bg-purple-900 text-white' },
    { id: 'about', label: t.about, color: 'bg-stone-800 text-white' },
    { id: 'wish-wall', label: t.wishWall, color: 'bg-amber-900 text-white' },
  ];

  const moreLabels: Record<string, string> = {
    targets: t.targets,
    about: t.about,
    'wish-wall': t.wishWall,
  };

  // Highlight the tab of the section currently on screen
  useEffect(() => {
    const els = ALL_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => !!el
    );
    if (els.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) setActive(en.target.id);
        });
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  const goTo = (id: string) => {
    setMoreOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const moreIsActive = MORE_ITEMS.some((m) => m.id === active);

  return (
    <>
      {/* Desktop side bookmarks (unchanged) */}
      <aside className="hidden lg:flex fixed right-0 top-1/4 z-40 flex-col gap-2 pointer-events-auto">
        {navItems.map((item, idx) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`${item.color} flex items-center gap-2 px-4 py-2.5 rounded-l-lg shadow-md font-handwriting text-lg font-bold hover:translate-x-[-6px] transition-all border-l-4 border-amber-300`}
            style={{ transform: `rotate(${(idx % 2 === 0 ? 1 : -1) * 1.5}deg)` }}
          >
            <BookMarked className="w-4 h-4 opacity-80" />
            <span>{item.label}</span>
          </a>
        ))}
      </aside>

      {/* Top-left: language + account */}
      <div className="fixed top-3 left-3 sm:top-4 sm:left-4 z-[60] pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleLang}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFDF5] text-[#2C1810] border-2 border-[#D97706] rounded-full shadow-md hover:bg-[#FEF3C7] transition-colors text-xs font-bold cursor-pointer"
        >
          <Globe className="w-4 h-4 text-[#B8252A]" />
          <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
        </button>

        {user ? (
          <div className="flex items-center gap-1 rounded-full bg-[#B8252A] text-white p-0.5 pr-1 shadow-md text-xs font-bold">
            <button
              type="button"
              onClick={onOpenProfile}
              title={c.profile}
              aria-label={c.profile}
              className="flex items-center gap-2 rounded-full pr-1.5 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Avatar src={photo} name={displayName} />
              <span className="hidden sm:inline max-w-[110px] truncate">{displayName}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                title={c.admin}
                className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-200" />
                <span>{c.admin_role}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => signOut()}
              title={t.logout}
              aria-label={t.logout}
              className="hidden sm:flex p-1.5 rounded-full hover:bg-white/20 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#B8252A] text-white rounded-full shadow-md hover:bg-red-800 transition-colors text-xs font-bold cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{c.login}</span>
          </button>
        )}
      </div>

      {/* Mobile bottom tabs */}
      <nav
        aria-label="Sections"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFDF5]/95 backdrop-blur-md border-t-2 border-[#B8252A] shadow-2xl pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5">
          {TABS.map(({ id, Icon, short }) => {
            const isActive = active === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => goTo(id)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`relative w-full flex flex-col items-center gap-0.5 pt-2.5 pb-2 text-[11px] font-bold transition-colors cursor-pointer ${
                    isActive ? 'text-[#B8252A]' : 'text-stone-600'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="tab-indicator"
                      className="absolute top-0 h-[3px] w-9 rounded-b bg-[#B8252A]"
                    />
                  )}
                  <Icon className="w-5 h-5" />
                  <span className="max-w-full truncate px-1">{short[lang]}</span>
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              className={`relative w-full flex flex-col items-center gap-0.5 pt-2.5 pb-2 text-[11px] font-bold transition-colors cursor-pointer ${
                moreIsActive ? 'text-[#B8252A]' : 'text-stone-600'
              }`}
            >
              {moreIsActive && (
                <motion.span
                  layoutId="tab-indicator"
                  className="absolute top-0 h-[3px] w-9 rounded-b bg-[#B8252A]"
                />
              )}
              <Menu className="w-5 h-5" />
              <span>{c.more}</span>
            </button>
          </li>
        </ul>
      </nav>

      {/* More sheet */}
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            key="more-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMoreOpen(false)}
            className="lg:hidden fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-end"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={c.more}
              onClick={(e) => e.stopPropagation()}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="w-full max-h-[85vh] overflow-y-auto rounded-t-3xl bg-[#FFFDF5] border-t-4 border-[#B8252A] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            >
              <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-stone-300" />

              {user ? (
                <div className="rounded-2xl bg-white border border-amber-200 p-3">
                  <div className="flex items-center gap-3">
                    <Avatar src={photo} name={displayName} className="w-12 h-12 text-lg" />
                    <div className="min-w-0">
                      <p className="font-bold text-stone-900 truncate">{displayName}</p>
                      <p className="text-xs font-semibold text-stone-600">
                        {isAdmin ? c.admin_role : c.family}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onOpenProfile?.();
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#B8252A] text-white text-sm font-bold cursor-pointer"
                    >
                      <UserCircle className="w-4 h-4" />
                      {c.profile}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          onOpenAdmin();
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-800 text-white text-sm font-bold cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        {c.admin}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        signOut();
                      }}
                      className="ml-auto flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-800 text-white text-sm font-bold cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      {t.logout}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-amber-200 p-3">
                  <p className="text-sm text-stone-700 font-semibold">{c.loginHint}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenAdmin();
                    }}
                    className="mt-3 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#B8252A] text-white text-sm font-bold cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    {c.login}
                  </button>
                </div>
              )}

              <div className="mt-3 grid grid-cols-3 gap-2">
                {MORE_ITEMS.map(({ id, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => goTo(id)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-xs font-bold cursor-pointer ${
                      active === id
                        ? 'bg-red-50 border-[#B8252A] text-[#B8252A]'
                        : 'bg-white border-amber-200 text-stone-800'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-center leading-tight">{moreLabels[id]}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  onToggleLang();
                  setMoreOpen(false);
                }}
                className="mt-3 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-[#D97706] bg-[#FFFDF5] text-sm font-bold text-[#2C1810] cursor-pointer"
              >
                <Globe className="w-4 h-4 text-[#B8252A]" />
                {lang === 'bn' ? 'English' : 'বাংলা'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
