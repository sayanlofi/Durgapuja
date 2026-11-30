import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BengaliTitle } from './BengaliTitle';
import { DurgaFaceSVG, useImageOk } from './DurgaMaa';
import { KashField } from './KashField';
import { ShiuliCanvas } from './ShiuliCanvas';
import { SmokeCanvas } from './SmokeCanvas';

/**
 * Opening film (about 7.5 seconds, NO tapping needed, NO sound):
 *   dawn brightens -> kash swaying + shiuli falling -> Maa Durga fades in
 *   -> "দুর্গা বাড়ি" appears in colourful Bengali calligraphy -> tagline
 *   -> everything dissolves softly into the hero.
 * Shown once per browser session. A small Skip button is always available.
 *
 * Usage (in App): <IntroSequence lang={lang} />
 */

const SEEN_KEY = 'durga-bari-intro-seen';
const TOTAL_MS = 7600;

const alreadySeen = () => {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

interface IntroProps {
  lang: 'bn' | 'en';
  /** your own Maa Durga / boron photo; falls back to the illustration if missing */
  photoSrc?: string;
  onFinish?: () => void;
}

export const IntroSequence: React.FC<IntroProps> = ({
  lang,
  photoSrc = '/images/hero-boron.jpg',
  onFinish,
}) => {
  const [visible, setVisible] = useState(() => !alreadySeen());
  const [phase, setPhase] = useState(0);
  const photoOk = useImageOk(photoSrc);

  const finish = () => {
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* ignore */
    }
    setVisible(false);
  };

  useEffect(() => {
    if (!visible) return;
    document.body.style.overflow = 'hidden';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const k = reduce ? 0.35 : 1;
    const timers = [
      setTimeout(() => setPhase(1), 500 * k), // Maa Durga
      setTimeout(() => setPhase(2), 2700 * k), // name
      setTimeout(() => setPhase(3), 4300 * k), // tagline
      setTimeout(finish, TOTAL_MS * k), // dissolve
    ];
    return () => {
      timers.forEach(clearTimeout);
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const tagline = lang === 'bn' ? 'একটি পরিবার, চারটি উৎসব' : 'One family, four festivals';

  return (
    <AnimatePresence
      onExitComplete={() => {
        document.body.style.overflow = '';
        onFinish?.();
      }}
    >
      {visible && (
        <motion.div
          key="durga-bari-intro"
          className="fixed inset-0 z-[100] overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg,#1b1038 0%,#4a1d5c 28%,#b83a6a 55%,#f08a5d 78%,#ffd9a0 100%)',
          }}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04, transition: { duration: 1.1, ease: 'easeInOut' } }}
        >
          {/* night -> dawn: a dark veil that lifts */}
          <motion.div
            className="absolute inset-0"
            style={{ background: '#140a24' }}
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 5, ease: 'easeOut' }}
          />

          {/* sun glow behind Maa */}
          <motion.div
            className="absolute left-1/2 rounded-full"
            style={{
              top: '40%',
              width: '90vmin',
              height: '90vmin',
              marginLeft: '-45vmin',
              marginTop: '-45vmin',
              background:
                'radial-gradient(circle, rgba(255,222,140,.95) 0%, rgba(255,170,90,.45) 40%, rgba(255,170,90,0) 70%)',
            }}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 3, delay: 0.3, ease: 'easeOut' }}
          />

          {/* ground haze so kash stands out */}
          <div
            className="absolute left-0 right-0 bottom-0"
            style={{
              height: '18vh',
              background: 'linear-gradient(to top, rgba(42,18,51,.85), rgba(42,18,51,0))',
            }}
          />

          {/* kash field rises in */}
          <motion.div
            className="absolute inset-0"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 2.2, ease: 'easeOut' }}
          >
            <KashField count={28} />
          </motion.div>

          {/* incense / dhuno smoke drifting up from the ground */}
          <SmokeCanvas
            sources={(w, h) => [
              { x: w * 0.18, y: h - 20 },
              { x: w * 0.82, y: h - 20 },
            ]}
            rgb="255,236,214"
            alpha={0.22}
            rise={0.55}
            className="z-[25]"
          />

          {/* Maa Durga */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pb-[10vh] z-[30]">
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.92, filter: 'blur(10px)' }}
              animate={
                phase >= 1
                  ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
                  : { opacity: 0, y: 30, scale: 0.92, filter: 'blur(10px)' }
              }
              transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
              style={{
                height: '40vh',
                maxHeight: 380,
                aspectRatio: '400 / 470',
                filter: 'drop-shadow(0 0 36px rgba(255,200,90,.55))',
              }}
            >
              {photoOk ? (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    overflow: 'hidden',
                    borderRadius: '50% 50% 8px 8px / 38% 38% 8px 8px',
                    border: '6px solid #f4b400',
                    boxShadow: 'inset 0 0 0 3px #7d0f1c',
                  }}
                >
                  <img
                    src={photoSrc}
                    alt="Maa Durga"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
              ) : (
                <DurgaFaceSVG style={{ width: '100%', height: '100%' }} />
              )}
            </motion.div>

            {/* the name */}
            <div className="mt-3" style={{ minHeight: '9rem' }}>
              {phase >= 2 && <BengaliTitle size="lg" tone="night" />}
            </div>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={phase >= 3 ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              transition={{ duration: 1 }}
              style={{
                margin: '6px 0 0',
                color: '#fff3d6',
                fontFamily: "'Hind Siliguri','Noto Serif Bengali',serif",
                fontWeight: 500,
                fontSize: 'clamp(1rem, 2.6vw, 1.4rem)',
                textShadow: '0 2px 10px rgba(60,10,40,.6)',
                textAlign: 'center',
              }}
            >
              {tagline}
            </motion.p>
          </div>

          {/* falling shiuli over everything except the text */}
          <ShiuliCanvas count={18} className="z-[35]" />

          {/* vignette */}
          <div
            className="absolute inset-0 pointer-events-none z-[36]"
            style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(20,8,36,.4) 100%)' }}
          />

          {/* lal-par progress line */}
          <motion.div
            className="absolute top-0 left-0 h-1.5 z-[40]"
            style={{ background: 'linear-gradient(90deg,#b8252a,#f4b400)' }}
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: TOTAL_MS / 1000, ease: 'linear' }}
          />

          <button
            onClick={finish}
            className="absolute top-4 right-4 z-[40] rounded-full px-4 py-1.5 text-sm font-semibold"
            style={{
              background: 'rgba(255,248,234,.2)',
              color: '#fff3d6',
              border: '1px solid rgba(255,243,214,.5)',
              backdropFilter: 'blur(4px)',
            }}
          >
            {lang === 'bn' ? 'এড়িয়ে যান' : 'Skip'}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
