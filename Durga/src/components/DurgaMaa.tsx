import React, { useEffect, useId, useState } from 'react';

/** true = image loads, false = missing/broken, null = still checking */
export const useImageOk = (src?: string) => {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (!src) {
      setOk(false);
      return;
    }
    let alive = true;
    const img = new Image();
    img.onload = () => alive && setOk(true);
    img.onerror = () => alive && setOk(false);
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src]);
  return ok;
};

/**
 * A stylised Maa Durga inside a chalchitra arch (crown, big "tana" eyes, bindi,
 * nose-ring, white sari with red lal-par border). It is the fallback that shows
 * until you add your own boron / pandal photo at /public/images/hero-boron.jpg.
 */
export const DurgaFaceSVG: React.FC<{ className?: string; style?: React.CSSProperties }> = ({
  className,
  style,
}) => {
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}-${uid}`;
  const ref = (n: string) => `url(#${id(n)})`;

  return (
    <svg
      viewBox="0 0 400 470"
      className={className}
      style={style}
      role="img"
      aria-label="Maa Durga"
    >
      <defs>
        <linearGradient id={id('arch')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7d0f1c" />
          <stop offset="1" stopColor="#c1121f" />
        </linearGradient>
        <radialGradient id={id('halo')} cx="50%" cy="50%" r="50%">
          <stop offset="0.6" stopColor="#ffe9a6" />
          <stop offset="1" stopColor="#f4a300" />
        </radialGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset="0.5" stopColor="#f4b400" />
          <stop offset="1" stopColor="#b8791a" />
        </linearGradient>
      </defs>

      {/* chalchitra arch */}
      <path
        d="M30 470 V200 A170 170 0 0 1 370 200 V470 Z"
        fill={ref('arch')}
        stroke={ref('gold')}
        strokeWidth="8"
      />
      <path
        d="M52 470 V200 A148 148 0 0 1 348 200 V470"
        fill="none"
        stroke="#ffd166"
        strokeWidth="2.5"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />

      {/* arms (suggested as golden rays) */}
      <g transform="translate(200 215)" stroke={ref('gold')} strokeWidth="9" strokeLinecap="round">
        {[-85, -68, -51, -34, -20, 20, 34, 51, 68, 85].map((a) => (
          <line key={a} x1="0" y1="-112" x2="0" y2="-146" transform={`rotate(${a})`} />
        ))}
      </g>

      {/* halo */}
      <circle cx="200" cy="215" r="104" fill={ref('halo')} stroke={ref('gold')} strokeWidth="4" />

      {/* sari / shoulders */}
      <path d="M96 470 Q110 340 178 318 Q200 336 222 318 Q290 340 304 470 Z" fill="#fff6e6" />
      <path d="M128 410 Q150 348 190 328" stroke="#c1121f" strokeWidth="10" fill="none" strokeLinecap="round" />
      <path d="M272 410 Q250 348 210 328" stroke="#c1121f" strokeWidth="10" fill="none" strokeLinecap="round" />

      {/* neck + necklaces */}
      <path d="M178 290 L178 322 Q200 338 222 322 L222 290 Z" fill="#e8b886" />
      <path d="M166 328 Q200 372 234 328" stroke={ref('gold')} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M176 322 Q200 352 224 322" stroke={ref('gold')} strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="200" cy="364" r="8" fill={ref('gold')} />
      <circle cx="200" cy="364" r="3" fill="#c1121f" />

      {/* face */}
      <ellipse cx="200" cy="224" rx="58" ry="72" fill="#f3c99b" />

      {/* hair framing the forehead */}
      <path d="M142 150 Q200 110 258 150 L262 196 Q250 160 200 152 Q150 160 138 196 Z" fill="#2a1210" />
      <path d="M200 150 V164" stroke="#c1121f" strokeWidth="3" strokeLinecap="round" />

      {/* brows */}
      <path d="M148 198 Q172 178 194 192" stroke="#2a1210" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M252 198 Q228 178 206 192" stroke="#2a1210" strokeWidth="4" fill="none" strokeLinecap="round" />

      {/* long almond eyes */}
      <path d="M148 214 Q170 198 194 212 Q172 224 148 214 Z" fill="#fff" stroke="#2a1210" strokeWidth="2.5" />
      <path d="M252 214 Q230 198 206 212 Q228 224 252 214 Z" fill="#fff" stroke="#2a1210" strokeWidth="2.5" />
      <path d="M148 214 L135 207 M252 214 L265 207" stroke="#2a1210" strokeWidth="3" strokeLinecap="round" />
      <circle cx="172" cy="212" r="6.5" fill="#2a1210" />
      <circle cx="228" cy="212" r="6.5" fill="#2a1210" />
      <circle cx="174" cy="210" r="2" fill="#fff" />
      <circle cx="230" cy="210" r="2" fill="#fff" />

      {/* bindi */}
      <circle cx="200" cy="178" r="9" fill="#c1121f" />
      <circle cx="200" cy="178" r="14" fill="none" stroke="#c1121f" strokeWidth="1.5" />

      {/* nose + nath */}
      <path d="M200 222 Q196 244 188 250 Q200 256 212 250 Q204 244 200 222" stroke="#b9794a" strokeWidth="2" fill="none" />
      <circle cx="217" cy="252" r="6" stroke={ref('gold')} strokeWidth="2.5" fill="none" />

      {/* lips */}
      <path d="M178 274 Q190 266 200 270 Q210 266 222 274 Q200 292 178 274 Z" fill="#c1121f" />

      {/* earrings */}
      <circle cx="140" cy="244" r="6" fill={ref('gold')} />
      <circle cx="140" cy="258" r="4" fill={ref('gold')} />
      <circle cx="260" cy="244" r="6" fill={ref('gold')} />
      <circle cx="260" cy="258" r="4" fill={ref('gold')} />

      {/* crown */}
      <path
        d="M138 142 L146 84 L172 112 L200 60 L228 112 L254 84 L262 142 Z"
        fill={ref('gold')}
        stroke="#9a6a12"
        strokeWidth="2"
      />
      <rect x="136" y="128" width="128" height="16" rx="4" fill={ref('gold')} stroke="#9a6a12" strokeWidth="2" />
      <circle cx="146" cy="84" r="6" fill="#c1121f" />
      <circle cx="254" cy="84" r="6" fill="#c1121f" />
      <circle cx="200" cy="60" r="7" fill="#c1121f" />
      <circle cx="200" cy="136" r="6" fill="#c1121f" />
    </svg>
  );
};
