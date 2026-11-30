import React, { useEffect } from 'react';
import { motion } from 'framer-motion';

/**
 * "দুর্গা বাড়ি" in a brush-calligraphy Bengali font (Galada) with a
 * flowing multi-colour gradient and an alpona-style flourish underneath.
 * Used by BOTH the intro and the hero so the name looks identical everywhere.
 */

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Galada&family=Hind+Siliguri:wght@500;700&display=swap';

/** Loads the Bengali fonts once (you can also add this <link> to index.html). */
export const useBengaliFont = () => {
  useEffect(() => {
    if (document.getElementById('db-bn-font')) return;
    const link = document.createElement('link');
    link.id = 'db-bn-font';
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    document.head.appendChild(link);
  }, []);
};

type Tone = 'night' | 'cream';

const PALETTE: Record<
  Tone,
  { a: string; b: string; glow: string; caption: string; line: string }
> = {
  // for dark / dawn backgrounds (intro)
  night: {
    a: 'linear-gradient(100deg,#ffe29a,#ffb347,#ff6b6b,#ffe29a)',
    b: 'linear-gradient(100deg,#ffd6a5,#ff8fab,#c77dff,#ffd6a5)',
    glow: 'drop-shadow(0 3px 0 rgba(90,20,40,.55)) drop-shadow(0 0 22px rgba(255,190,90,.55))',
    caption: '#ffe9bd',
    line: '#ffd166',
  },
  // for the cream paper hero
  cream: {
    a: 'linear-gradient(100deg,#a4161a,#e85d04,#f4a300,#a4161a)',
    b: 'linear-gradient(100deg,#6a1b9a,#d6336c,#e8590c,#6a1b9a)',
    glow: 'drop-shadow(0 3px 0 rgba(255,255,255,.9)) drop-shadow(0 6px 10px rgba(120,40,20,.25))',
    caption: '#7a2e12',
    line: '#b8252a',
  },
};

interface BengaliTitleProps {
  size?: 'xl' | 'lg';
  tone?: Tone;
  /** seconds before the reveal starts */
  delay?: number;
  showEnglish?: boolean;
}

export const BengaliTitle: React.FC<BengaliTitleProps> = ({
  size = 'xl',
  tone = 'cream',
  delay = 0,
  showEnglish = true,
}) => {
  useBengaliFont();
  const p = PALETTE[tone];
  const fontSize = size === 'xl' ? 'clamp(3.6rem, 12vw, 9rem)' : 'clamp(2.8rem, 9vw, 6.2rem)';

  // NOTE: Bengali letters join into conjuncts, so we animate whole WORDS, never single letters.
  const word = (text: string, bg: string, d: number, rot: number) => (
    <motion.span
      initial={{ opacity: 0, y: 34, filter: 'blur(14px)', rotate: rot * 2 }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)', rotate: rot }}
      transition={{ duration: 1.1, delay: delay + d, ease: [0.22, 1, 0.36, 1] }}
      style={{
        display: 'inline-block',
        fontFamily: "'Galada','Hind Siliguri','Noto Serif Bengali',cursive",
        fontSize,
        lineHeight: 1.45,
        padding: '0 .12em .08em',
        background: bg,
        backgroundSize: '300% 100%',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        WebkitTextFillColor: 'transparent',
        animation: 'db-title-flow 7s ease-in-out infinite alternate',
      }}
    >
      {text}
    </motion.span>
  );

  return (
    <div style={{ textAlign: 'center' }}>
      <style>{`
        @keyframes db-title-flow { 0% { background-position: 0% 50%; } 100% { background-position: 100% 50%; } }
        @media (prefers-reduced-motion: reduce) { .db-title * { animation: none !important; } }
      `}</style>

      <h1
        className="db-title"
        aria-label="দুর্গা বাড়ি (Durga Bari)"
        style={{
          margin: 0,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          columnGap: '.18em',
          filter: p.glow,
        }}
      >
        {word('দুর্গা', p.a, 0, -2)}
        {word('বাড়ি', p.b, 0.25, 2)}
      </h1>

      {/* alpona-style flourish */}
      <motion.svg
        width="280"
        height="26"
        viewBox="0 0 280 26"
        aria-hidden="true"
        initial={{ opacity: 0, scaleX: 0.3 }}
        animate={{ opacity: 1, scaleX: 1 }}
        transition={{ delay: delay + 0.8, duration: 0.9 }}
        style={{ display: 'block', margin: '2px auto 0', maxWidth: '70vw' }}
      >
        <path
          d="M6 13 C40 13 60 4 100 13 M174 13 C214 4 234 13 274 13"
          stroke={p.line}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <g transform="translate(140 13)" fill="none" stroke={p.line} strokeWidth="1.6">
          {[0, 45, 90, 135].map((a) => (
            <ellipse key={a} rx="16" ry="5" transform={`rotate(${a})`} />
          ))}
          <circle r="3.2" fill="#f4b400" stroke="none" />
        </g>
        <circle cx="6" cy="13" r="2.5" fill={p.line} />
        <circle cx="274" cy="13" r="2.5" fill={p.line} />
      </motion.svg>

      {showEnglish && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: delay + 1.1, duration: 0.8 }}
          style={{
            fontFamily: "'Playfair Display', Georgia, serif",
            letterSpacing: '.55em',
            paddingLeft: '.55em',
            fontSize: 'clamp(.7rem, 1.6vw, 1rem)',
            fontWeight: 700,
            color: p.caption,
            margin: '8px 0 0',
          }}
        >
          DURGA BARI
        </motion.p>
      )}
    </div>
  );
};
