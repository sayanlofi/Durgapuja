import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, BookOpen, Compass, Camera } from 'lucide-react';
import { translations } from '../lib/translations';
import { BengaliTitle } from './BengaliTitle';
import { DurgaFaceSVG, useImageOk } from './DurgaMaa';
import { ShiuliCanvas } from './ShiuliCanvas';
import { SmokeCanvas } from './SmokeCanvas';

/**
 * HERO: first page of the diary.
 *
 * Layers, bottom -> top:
 *   cream paper -> rotating alpona (left) + Maa Durga boron (right) -> agarbati + dhuno
 *   -> smoke -> falling shiuli -> content (name, tagline, buttons, polaroids)
 */

interface Hero3DCanvasProps {
  lang: 'bn' | 'en';
  onExploreClick: () => void;
  /** boron photo URL (e.g. from settings.heroImage) */
  heroImage?: string;
  /** optional: 4 polaroid image URLs in order: Durga Puja, Dol, Kali Puja, Tour */
  polaroids?: string[];
}

/* =====================================================================
   POLAROID PHOTOS: how to add your real pictures
   ---------------------------------------------------------------------
   EASIEST WAY (no code change): put 4 photos in this folder
        Durga/src/assets/polaroids/
   and name them exactly:
        durga.jpg   dol.jpg   kali.jpg   tour.jpg
   (.jpeg  .png  .webp also work). Keep each photo under ~300 KB.

   If you prefer a normal import instead, it looks like this
   (the file MUST exist, or the build fails):
        // import durgaImg from '../assets/polaroids/durga.jpg';
        // import dolImg   from '../assets/polaroids/dol.jpg';
        // import kaliImg  from '../assets/polaroids/kali.jpg';
        // import tourImg  from '../assets/polaroids/tour.jpg';
        // const BUNDLED = [durgaImg, dolImg, kaliImg, tourImg];
   ===================================================================== */
// @ts-ignore  (import.meta.glob is provided by Vite; a missing folder is fine)
const FOUND: Record<string, string> = import.meta.glob('../assets/polaroids/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { eager: true, import: 'default' });
const NAMES = ['durga', 'dol', 'kali', 'tour'];
const BUNDLED: (string | undefined)[] = NAMES.map(
  (n) => Object.entries(FOUND).find(([path]) => new RegExp(`/${n}\\.[a-z]+$`, 'i').test(path))?.[1]
);

// last-resort location if nothing is bundled (files in Durga/public/images/)
const DEFAULT_POLAROIDS = [
  '/images/polaroid-durga.jpg',
  '/images/polaroid-dol.jpg',
  '/images/polaroid-kali.jpg',
  '/images/polaroid-tour.jpg',
];

const LABELS = {
  bn: ['দুর্গাপূজা', 'দোল উৎসব', 'কালীপূজা', 'বার্ষিক ভ্রমণ'],
  en: ['Durga Puja', 'Dol Utsav', 'Kali Puja', 'Annual Tour'],
};
const TAPES = ['#fde68a', '#fbcfe8', '#fde68a', '#fbcfe8'];
const TILTS = [-3, 2.5, -2, 3];

/* ---------- rotating alpona (left side, faded like Maa Durga on the right) ---------- */
const ring = (n: number, offset = 0) => Array.from({ length: n }, (_, i) => (i * 360) / n + offset);

const AlponaWheel: React.FC = () => (
  <div
    aria-hidden="true"
    className="hidden md:block absolute pointer-events-none"
    style={{
      left: '-7%',
      top: '12%',
      width: 'min(70vh, 640px)',
      aspectRatio: '1 / 1',
      opacity: 0.28,
      WebkitMaskImage: 'radial-gradient(circle, #000 38%, transparent 72%)',
      maskImage: 'radial-gradient(circle, #000 38%, transparent 72%)',
    }}
  >
    <svg viewBox="0 0 400 400" width="100%" height="100%" fill="none" stroke="#b8252a" strokeWidth="2" strokeLinecap="round">
      {/* outer ring turns clockwise */}
      <g className="db-spin-a">
        <circle cx="200" cy="200" r="190" strokeDasharray="1 7" strokeWidth="3" />
        <circle cx="200" cy="200" r="176" />
        {ring(16).map((a) => (
          <path
            key={a}
            d="M200 30 C214 52 214 74 200 82 C186 74 186 52 200 30 Z"
            transform={`rotate(${a} 200 200)`}
          />
        ))}
        <circle cx="200" cy="200" r="112" />
      </g>
      {/* inner lotus turns the other way */}
      <g className="db-spin-b">
        {ring(8).map((a) => (
          <path
            key={a}
            d="M200 92 C232 120 232 150 200 148 C168 150 168 120 200 92 Z"
            transform={`rotate(${a} 200 200)`}
          />
        ))}
        {ring(8, 22.5).map((a) => (
          <circle key={a} cx="200" cy="120" r="6" transform={`rotate(${a} 200 200)`} />
        ))}
        <circle cx="200" cy="200" r="46" />
        {ring(8).map((a) => (
          <ellipse key={a} cx="200" cy="170" rx="7" ry="14" transform={`rotate(${a} 200 200)`} />
        ))}
      </g>
      <circle cx="200" cy="200" r="10" fill="#b8252a" fillOpacity="0.5" />
    </svg>
  </div>
);

/* ---------- small illustrated agarbati (3 sticks) ---------- */
const AGARBATI_W = 40;
const AGARBATI_H = 190;
const Agarbati: React.FC = () => (
  <svg width={AGARBATI_W} height={AGARBATI_H} viewBox="0 0 40 190" aria-hidden="true" style={{ overflow: 'visible' }}>
    <defs>
      <radialGradient id="db-tip">
        <stop offset="0" stopColor="#ffb347" stopOpacity="1" />
        <stop offset="1" stopColor="#ff6a00" stopOpacity="0" />
      </radialGradient>
    </defs>
    {[
      [8, 24],
      [20, 8],
      [32, 28],
    ].map(([x, y], i) => (
      <g key={i}>
        <line x1="20" y1="176" x2={x} y2={y} stroke="#7a4a2a" strokeWidth="2.6" strokeLinecap="round" />
        <line x1={x} y1={y} x2={x + (20 - x) * 0.08} y2={y + 18} stroke="#a39b92" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx={x} cy={y} r="9" fill="url(#db-tip)" style={{ animation: 'db-ember 2.4s ease-in-out infinite', animationDelay: `${i * 0.4}s` }} />
        <circle cx={x} cy={y} r="2.4" fill="#ff7a1a" />
      </g>
    ))}
    {/* brass stand */}
    <path d="M6 176 H34 L30 186 H10 Z" fill="#b8791a" />
    <ellipse cx="20" cy="176" rx="14" ry="3.4" fill="#e0a63a" />
  </svg>
);

/* ---------- dhunuchi with glowing embers ---------- */
const DHUNO_W = 130;
const DHUNO_H = 100;
const Dhunuchi: React.FC = () => (
  <svg width={DHUNO_W} height={DHUNO_H} viewBox="0 0 130 100" aria-hidden="true" style={{ overflow: 'visible' }}>
    <defs>
      <linearGradient id="db-brass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f3c35a" />
        <stop offset="0.55" stopColor="#b8791a" />
        <stop offset="1" stopColor="#7a4a12" />
      </linearGradient>
      <radialGradient id="db-glow">
        <stop offset="0" stopColor="#ff8a1f" stopOpacity="0.85" />
        <stop offset="1" stopColor="#ff6a00" stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle cx="65" cy="44" r="46" fill="url(#db-glow)" style={{ animation: 'db-ember 2.2s ease-in-out infinite' }} />
    <path d="M50 80 L44 96 H86 L80 80 Z" fill="url(#db-brass)" />
    <path d="M105 54 H122 Q128 56 122 62 H100" stroke="url(#db-brass)" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M22 46 Q65 38 108 46 L96 78 Q65 92 34 78 Z" fill="url(#db-brass)" />
    <ellipse cx="65" cy="46" rx="43" ry="8" fill="#6b3d0e" />
    <ellipse cx="65" cy="45" rx="35" ry="5" fill="#ff6a00" style={{ animation: 'db-ember 1.8s ease-in-out infinite' }} />
    <ellipse cx="56" cy="44" rx="7" ry="2.4" fill="#ffd27a" />
    <ellipse cx="76" cy="45" rx="6" ry="2" fill="#ffd27a" />
  </svg>
);

/* ---------- polaroid ---------- */
const Polaroid: React.FC<{
  src: string;
  label: string;
  tape: string;
  tilt: number;
  i: number;
}> = ({ src, label, tape, tilt, i }) => {
  const ok = useImageOk(src);
  return (
    <motion.figure
      initial={{ opacity: 0, y: 40, rotate: tilt * 2 }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      whileHover={{ y: -10, rotate: 0, scale: 1.03 }}
      transition={{ delay: 0.7 + i * 0.12, duration: 0.7 }}
      style={{
        position: 'relative',
        margin: 0,
        background: '#fff',
        padding: '12px 12px 0',
        width: 'clamp(140px, 40vw, 210px)',
        boxShadow: '0 14px 30px rgba(60,30,10,.25)',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: -10,
          left: '50%',
          width: 70,
          height: 20,
          marginLeft: -35,
          background: tape,
          opacity: 0.9,
          transform: 'rotate(-3deg)',
          boxShadow: '0 1px 3px rgba(0,0,0,.15)',
        }}
      />
      <div
        style={{
          aspectRatio: '1 / 1',
          display: 'grid',
          placeItems: 'center',
          background: ok ? `url("${src}") center / cover` : 'linear-gradient(135deg,#f8d9a8,#e9a46b)',
        }}
      >
        {!ok && <Camera size={44} strokeWidth={1.5} color="#a8611f" style={{ opacity: 0.55 }} />}
      </div>
      <figcaption
        className="font-handwriting"
        style={{ padding: '10px 0 14px', textAlign: 'center', fontSize: '1.2rem', color: '#2c1810' }}
      >
        {label}
      </figcaption>
    </motion.figure>
  );
};

/* ---------- hero ---------- */
export const Hero3DCanvas: React.FC<Hero3DCanvasProps> = ({
  lang,
  onExploreClick,
  heroImage = '/images/hero-boron.jpg',
  polaroids,
}) => {
  const t = translations[lang];
  const photoOk = useImageOk(heroImage);
  const layerRef = useRef<HTMLDivElement>(null);

  // how many shiuli fall (phones get fewer; weak devices are halved automatically)
  const shiuliCount = useMemo(
    () => (typeof window !== 'undefined' && window.innerWidth < 640 ? 24 : 60),
    []
  );

  // soft mouse parallax on the boron + alpona layer
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let tx = 0,
      ty = 0,
      cx = 0,
      cy = 0,
      raf = 0;
    const onMove = (e: MouseEvent) => {
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
    };
    const tick = () => {
      const dx = tx - cx;
      const dy = ty - cy;
      if (Math.abs(dx) > 0.0004 || Math.abs(dy) > 0.0004) {
        cx += dx * 0.05;
        cy += dy * 0.05;
        if (layerRef.current)
          layerRef.current.style.transform = `translate3d(${-cx * 28}px, ${-cy * 18}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener('mousemove', onMove);
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('mousemove', onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section
      id="hero"
      className="relative overflow-hidden"
      style={{
        minHeight: '100vh',
        background:
          'radial-gradient(120% 80% at 50% 0%, #fff0c9 0%, #fbf3e4 45%, #f6e6c9 100%)',
      }}
    >
      <style>{`
        @keyframes db-ken { from { transform: scale(1.04); } to { transform: scale(1.14) translate(-1.5%, 1%); } }
        @keyframes db-ember { 0%,100% { opacity: .7; } 50% { opacity: 1; } }
        @keyframes db-spin { to { transform: rotate(360deg); } }
        .db-spin-a { transform-box: fill-box; transform-origin: center; animation: db-spin 140s linear infinite; }
        .db-spin-b { transform-box: fill-box; transform-origin: center; animation: db-spin 90s linear infinite reverse; }
        @media (prefers-reduced-motion: reduce) { .db-ken, .db-ember, .db-spin-a, .db-spin-b { animation: none !important; } }
      `}</style>

      {/* paper dots */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(rgba(184,37,42,.10) 1px, transparent 1.6px)',
          backgroundSize: '22px 22px',
        }}
      />

      {/* lal-par top border */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 right-0 z-20"
        style={{ height: 14, background: 'linear-gradient(#b8252a 0 70%, #f4b400 70% 100%)' }}
      />

      {/* LAYER 1: rotating alpona (left) + Maa Durga boron (right) */}
      <div ref={layerRef} aria-hidden="true" className="absolute pointer-events-none" style={{ inset: '-3%' }}>
        <AlponaWheel />

        {photoOk === true && (
          <>
            <img
              src={heroImage}
              alt=""
              className="db-ken absolute inset-0 w-full h-full"
              style={{
                objectFit: 'cover',
                objectPosition: 'center 30%',
                opacity: 0.3,
                filter: 'sepia(.35) saturate(1.1)',
                WebkitMaskImage: 'radial-gradient(ellipse 62% 66% at 62% 45%, #000 18%, transparent 76%)',
                maskImage: 'radial-gradient(ellipse 62% 66% at 62% 45%, #000 18%, transparent 76%)',
                animation: 'db-ken 28s ease-in-out infinite alternate',
              }}
            />
            {/* cream veil keeps the text readable */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(251,243,228,.55), rgba(251,243,228,.12) 40%, rgba(251,243,228,.8))',
              }}
            />
          </>
        )}
        {photoOk === false && (
          <DurgaFaceSVG
            className="absolute left-1/2 -translate-x-1/2 md:left-auto md:right-[5%] md:translate-x-0"
            style={{ top: '8%', height: '82%', opacity: 0.14 }}
          />
        )}
      </div>

      {/* LAYER 2: agarbati + dhuno, with their smoke */}
      <div
        aria-hidden="true"
        className="absolute pointer-events-none z-[2]"
        style={{ left: '5%', bottom: 0 }}
      >
        <Agarbati />
      </div>
      <div
        aria-hidden="true"
        className="absolute pointer-events-none z-[2]"
        style={{ right: '6%', bottom: 0 }}
      >
        <Dhunuchi />
      </div>
      <SmokeCanvas
        className="z-[3]"
        rgb="115,98,92"
        alpha={0.3}
        rise={0.5}
        sources={(w, h) => [
          { x: w * 0.05 + AGARBATI_W / 2, y: h - AGARBATI_H + 10 },
          { x: w - w * 0.06 - DHUNO_W / 2, y: h - DHUNO_H + 18 },
        ]}
      />

      {/* LAYER 3: falling shiuli (change shiuliCount above to get more or fewer) */}
      <ShiuliCanvas className="z-[4]" count={shiuliCount} />

      {/* CONTENT */}
      <div className="relative z-10 mx-auto flex max-w-5xl flex-col items-center px-4 pt-16 pb-36 text-center md:pb-28">
        <div
          style={{
            display: 'inline-block',
            padding: '4px 22px',
            marginBottom: 6,
            background: 'rgba(253,230,138,.85)',
            color: '#78350f',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '.12em',
            transform: 'rotate(-1.5deg)',
            boxShadow: '0 1px 4px rgba(0,0,0,.15)',
          }}
        >
          ✦ DURGA BARI FAMILY SCRAPBOOK ✦
        </div>

        <BengaliTitle size="xl" tone="cream" delay={0.2} />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1 }}
          className="mt-5"
        >
          <p className="font-handwriting" style={{ fontSize: 'clamp(1.5rem,4vw,2.2rem)', color: '#2c1810', margin: 0 }}>
            “{t.heroTagline}”
          </p>
          <svg width="220" height="12" viewBox="0 0 220 12" aria-hidden="true" style={{ margin: '2px auto 0', display: 'block' }}>
            <path d="M4 8 Q55 0 110 7 T216 6" stroke="#b8252a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </svg>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.2 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-4"
        >
          <button
            onClick={onExploreClick}
            className="group inline-flex items-center gap-2 rounded-md bg-[#B8252A] px-8 py-4 text-base font-bold text-white shadow-lg transition-all hover:-translate-y-0.5 hover:bg-[#961c20]"
          >
            <BookOpen className="h-5 w-5 text-amber-300 transition-transform group-hover:rotate-12" />
            <span>{t.openScrapbook}</span>
            <Sparkles className="h-4 w-4 text-amber-200" />
          </button>
          <a
            href="#next-festival"
            className="inline-flex items-center gap-2 rounded-md border-2 border-[#D97706] bg-[#FFFDF5] px-6 py-4 text-base font-bold text-[#2C1810] shadow-md transition-all hover:bg-[#FEF3C7]"
          >
            <Compass className="h-5 w-5 text-[#B8252A]" />
            <span>{t.nextFestival}</span>
          </a>
        </motion.div>

        <div className="mt-14 flex flex-wrap items-start justify-center gap-5 sm:gap-8">
          {LABELS[lang].map((label, i) => (
            <Polaroid
              key={label}
              i={i}
              label={label}
              src={polaroids?.[i] || BUNDLED[i] || DEFAULT_POLAROIDS[i]}
              tape={TAPES[i]}
              tilt={TILTS[i]}
            />
          ))}
        </div>
      </div>

      {/* soft fade into the next section */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 right-0 z-[5] pointer-events-none"
        style={{ height: 32, background: 'linear-gradient(to top, #FBF3E4, transparent)' }}
      />
    </section>
  );
};
