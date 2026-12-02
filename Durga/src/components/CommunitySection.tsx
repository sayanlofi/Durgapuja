import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { translations } from '../lib/translations';

interface CommunitySectionProps {
  lang: 'bn' | 'en';
  onRequestLogin?: () => void; // kept so App.tsx does not need to change
}

interface MemberCard {
  id: string;
  name: string;
  nickname: string;
  about: string;
  photoUrl: string;
}

const AUTOPLAY_MS = 6000;
const TILTS = [-1.6, 0.8, -0.6];

const copy = {
  bn: {
    sub: 'দুর্গা বাড়ির প্রিয় মুখগুলি',
    count: (n: number) => `${n.toLocaleString('bn-IN')} জন সদস্য`,
    defaultAbout: 'দুর্গা বাড়ি পরিবারের গর্বিত সদস্য।',
    empty: 'Hello...',
    loading: 'লোড হচ্ছে…',
    prev: 'আগের সদস্যরা',
    next: 'পরের সদস্যরা',
  },
  en: {
    sub: 'The faces of Durga Bari',
    count: (n: number) => `${n} ${n === 1 ? 'member' : 'members'}`,
    defaultAbout: 'Hello...',
    empty: 'No members to show yet.',
    loading: 'Loading…',
    prev: 'Previous members',
    next: 'Next members',
  },
};

const getPerPage = () =>
  typeof window !== 'undefined' && window.innerWidth < 768 ? 1 : 3;

const usePerPage = () => {
  const [perPage, setPerPage] = useState(getPerPage);
  useEffect(() => {
    const onResize = () => setPerPage(getPerPage());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return perPage;
};

const Avatar: React.FC<{ src: string; name: string }> = ({ src, name }) =>
  src ? (
    <img
      src={src}
      alt={name}
      className="w-14 h-14 rounded-full object-cover bg-white ring-2 ring-[#B8252A]/90 ring-offset-2 ring-offset-[#FFFDF5]"
    />
  ) : (
    <div
      aria-hidden="true"
      className="w-14 h-14 rounded-full bg-[#B8252A] text-white text-xl font-bold flex items-center justify-center ring-2 ring-[#B8252A]/90 ring-offset-2 ring-offset-[#FFFDF5]"
    >
      {(name || '?').trim()[0]?.toUpperCase() || '?'}
    </div>
  );

export const CommunitySection: React.FC<CommunitySectionProps> = ({ lang }) => {
  const t = translations[lang];
  const c = copy[lang];
  const perPage = usePerPage();
  const reduceMotion = useReducedMotion();

  const [allow, setAllow] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);

  // Everyone in the family list (admins are included automatically and look the same)
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'family_allowlist'),
      (snap) => {
        setAllow(snap.docs.map((d) => ({ ...d.data(), _id: d.id })));
        setReady(true);
      },
      () => setReady(true)
    );
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'user_profiles'),
      (snap) => {
        const map: Record<string, any> = {};
        snap.docs.forEach((d) => {
          const p = d.data();
          const em = String(p.email || '').trim().toLowerCase();
          map[d.id] = p;
          if (em) map[em] = p;
        });
        setProfiles(map);
      },
      () => {}
    );
    return unsub;
  }, []);

  const members = useMemo<MemberCard[]>(() => {
    return allow
      .map((a) => {
        const em = String(a.email || '').trim().toLowerCase();
        const p = profiles[a._id] || profiles[em] || {};
        return {
          id: em,
          name: String(p.name || a.name || em.split('@')[0] || '').trim(),
          nickname: String(p.nickname || a.nickname || '').trim(),
          about: String(p.bio || '').trim(),
          photoUrl: p.photoUrl || a.photoUrl || '',
        };
      })
      .filter((m) => m.id && m.name)
      .sort((x, y) => x.name.localeCompare(y.name));
  }, [allow, profiles]);

  // Pages of `perPage` people; the last page wraps around so it is always full
  const pages = useMemo<MemberCard[][]>(() => {
    const n = members.length;
    if (n === 0) return [];
    if (n <= perPage) return [members];
    const count = Math.ceil(n / perPage);
    return Array.from({ length: count }, (_, p) =>
      Array.from({ length: perPage }, (_, k) => members[(p * perPage + k) % n])
    );
  }, [members, perPage]);

  const current = pages.length ? Math.min(page, pages.length - 1) : 0;
  const go = (delta: number) => {
    if (pages.length < 2) return;
    setPage((current + delta + pages.length) % pages.length);
  };

  useEffect(() => {
    if (pages.length < 2 || paused || reduceMotion) return;
    const id = setInterval(() => {
      setPage((p) => (Math.min(p, pages.length - 1) + 1) % pages.length);
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [pages.length, paused, reduceMotion, current]);

  const visible = pages[current] || [];

  return (
    <section
      id="community"
      className="py-12 relative overflow-hidden text-white"
      style={{
        background:
          'radial-gradient(ellipse at 50% 0%, rgba(245,158,11,0.20), transparent 60%), linear-gradient(180deg,#1b0f26 0%,#2a0e1a 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(#f5c97a 0.75px, transparent 0.75px)',
          backgroundSize: '28px 28px',
        }}
      />

      <div className="max-w-6xl mx-auto px-4 relative z-10">
        <div className="text-center mb-8">
          <div className="washi-tape px-4 py-1 text-xs font-bold text-amber-900 inline-block mb-3">
            ✦ DURGA BARI PORIBAR ✦
          </div>
          <h2 className="text-3xl md:text-4xl font-serif-title font-bold text-amber-300">
            {t.community}
          </h2>
          <p className="mt-2 text-sm text-amber-100/80 font-semibold">{c.sub}</p>
          {members.length > 0 && (
            <p className="mt-1 text-[11px] tracking-widest uppercase text-amber-200/60">
              {c.count(members.length)}
            </p>
          )}
        </div>

        {!ready ? (
          <p className="text-center text-sm text-amber-100/70 py-16">{c.loading}</p>
        ) : members.length === 0 ? (
          <p className="text-center text-sm text-amber-100/70 py-16">{c.empty}</p>
        ) : (
          <div
            role="group"
            aria-roledescription="carousel"
            onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${current}-${perPage}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.25 } }}
                drag={perPage === 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) go(1);
                  else if (info.offset.x > 60) go(-1);
                }}
                className="flex flex-col md:flex-row md:justify-center gap-8 md:gap-4 pt-3"
              >
                {visible.map((m, k) => (
                  <motion.article
                    key={`${current}-${m.id}`}
                    initial={{ opacity: 0, y: 32, rotate: 0 }}
                    animate={{ opacity: 1, y: 0, rotate: perPage === 1 ? 0 : TILTS[k % 3] }}
                    whileHover={{ rotate: 0, y: -8 }}
                    transition={{ delay: k * 0.12, type: 'spring', stiffness: 140, damping: 18 }}
                    className="relative w-full max-w-[16rem] mx-auto md:mx-0 md:flex-1 md:max-w-[15rem] bg-[#FFFDF5] rounded-sm border-b-[3px] border-[#B8252A] px-4 pt-7 pb-5 text-center shadow-[0_14px_30px_-12px_rgba(0,0,0,0.7)]"
                  >
                    <span
                      aria-hidden="true"
                      className={`${k % 2 === 0 ? 'washi-tape' : 'washi-tape-alt'} absolute -top-2 left-1/2 -ml-8 w-16 h-4`}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute top-2 right-3 text-4xl leading-none font-serif-title text-[#B8252A]/10 select-none"
                    >
                      ”
                    </span>

                    <div className="flex justify-center">
                      <Avatar src={m.photoUrl} name={m.name} />
                    </div>

                    <h3 className="mt-3 text-base font-serif-title font-bold text-stone-900 break-words">
                      {m.name}
                    </h3>
                    {m.nickname && (
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                        “{m.nickname}”
                      </span>
                    )}

                    <div className="mx-auto my-3 h-px w-10 bg-gradient-to-r from-transparent via-[#B8252A]/60 to-transparent" />

                    <p className="text-xs leading-relaxed text-stone-700 italic line-clamp-3 min-h-[3rem]">
                      {m.about || c.defaultAbout}
                    </p>
                  </motion.article>
                ))}
              </motion.div>
            </AnimatePresence>

            {pages.length > 1 && (
              <div className="mt-7 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={c.prev}
                  className="p-1.5 rounded-full border border-amber-300/40 text-amber-200 hover:bg-amber-300/15 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2">
                  {pages.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPage(i)}
                      aria-label={`${i + 1} / ${pages.length}`}
                      aria-current={i === current ? 'true' : undefined}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        i === current ? 'w-5 bg-amber-300' : 'w-2 bg-white/30 hover:bg-white/50'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={c.next}
                  className="p-1.5 rounded-full border border-amber-300/40 text-amber-200 hover:bg-amber-300/15 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
