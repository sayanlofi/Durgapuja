import React, { useMemo } from 'react';

/**
 * A field of swaying kash phool (white pampas-like plumes) for the bottom of the intro.
 * Pure SVG + CSS animation, no JS per frame.
 */

const rand = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

// feathery plume strokes, shared by every stalk (viewBox 0 0 60 200)
const PLUME: { x1: number; y1: number; x2: number; y2: number }[] = [];
for (let i = 0; i < 18; i++) {
  const y = 44 + i * 4.6;
  const len = 4 + 17 * Math.sin(((i + 1) / 19) * Math.PI);
  PLUME.push({ x1: 30, y1: y, x2: 30 - len, y2: y - len * 0.75 });
  PLUME.push({ x1: 30, y1: y, x2: 30 + len, y2: y - len * 0.75 });
}

export const KashField: React.FC<{ count?: number; className?: string }> = ({
  count = 26,
  className = '',
}) => {
  const stalks = useMemo(() => {
    const r = rand(11);
    return Array.from({ length: count }, (_, i) => ({
      left: (i / count) * 104 - 2 + (r() - 0.5) * 3,
      h: 110 + r() * 150,
      lean: (r() - 0.5) * 10,
      dur: 4 + r() * 4,
      delay: -r() * 6,
      front: r() > 0.5,
      op: 0.65 + r() * 0.35,
    }));
  }, [count]);

  return (
    <div
      aria-hidden="true"
      className={`absolute left-0 right-0 bottom-0 pointer-events-none ${className}`}
      style={{ height: '34vh' }}
    >
      <style>{`
        @keyframes db-sway {
          0%, 100% { transform: rotate(calc(var(--lean) - 2.5deg)); }
          50%      { transform: rotate(calc(var(--lean) + 2.5deg)); }
        }
        @media (prefers-reduced-motion: reduce) { .db-stalk { animation: none !important; } }
      `}</style>

      {stalks.map((s, i) => (
        <div
          key={i}
          className="db-stalk"
          style={
            {
              position: 'absolute',
              bottom: -4,
              left: `${s.left}%`,
              marginLeft: -(s.h * 0.15),
              transformOrigin: '50% 100%',
              zIndex: s.front ? 2 : 1,
              ['--lean' as string]: `${s.lean}deg`,
              animation: `db-sway ${s.dur}s ease-in-out ${s.delay}s infinite`,
            } as React.CSSProperties
          }
        >
          <svg width={s.h * 0.3} height={s.h} viewBox="0 0 60 200" style={{ overflow: 'visible' }}>
            <path d="M30 200 C29 140 31 90 30 30" stroke="#eadfcf" strokeWidth="1.6" fill="none" />
            <g stroke="#fffaf0" strokeWidth="1.3" strokeLinecap="round" opacity={s.op}>
              <line x1="30" y1="44" x2="30" y2="12" />
              {PLUME.map((l, k) => (
                <line key={k} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
              ))}
            </g>
          </svg>
        </div>
      ))}
    </div>
  );
};
