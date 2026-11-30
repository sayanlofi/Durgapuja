import React, { useEffect, useRef } from 'react';

/**
 * Soft agarbati / dhuno smoke. Puffs are born at the given source points, rise
 * slowly, curl side to side, grow, and fade to nothing well before the text.
 */

export interface SmokeSource {
  x: number;
  y: number;
}

interface SmokeProps {
  /** returns smoke source points (in px, relative to this canvas's parent) */
  sources: (w: number, h: number) => SmokeSource[];
  /** "r,g,b" of the smoke. Grey-brown for cream paper, warm white for dark skies */
  rgb?: string;
  /** overall strength 0-1 */
  alpha?: number;
  /** how far the smoke climbs, as a share of the height (capped by maxRisePx) */
  rise?: number;
  maxRisePx?: number;
  className?: string;
}

interface Puff {
  x0: number;
  y0: number;
  age: number;
  life: number;
  s0: number;
  s1: number;
  ph: number;
  amp: number;
  drift: number;
}

export const SmokeCanvas: React.FC<SmokeProps> = ({
  sources,
  rgb = '110,95,90',
  alpha = 0.32,
  rise = 0.5,
  maxRisePx = 460,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const sourcesRef = useRef(sources);
  sourcesRef.current = sources;

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !parent || !ctx) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const nav = navigator as Navigator & { deviceMemory?: number };
    const weak = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4;
    const perSecond = weak ? 3.5 : 6.5; // per source
    const MAX = weak ? 60 : 130;

    // pre-rendered soft puff
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const sg = sprite.getContext('2d')!;
    const gr = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(0.5, `rgba(${rgb},0.4)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    sg.fillStyle = gr;
    sg.fillRect(0, 0, 64, 64);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    const resize = () => {
      const r = parent.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, w * dpr);
      canvas.height = Math.max(1, h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const puffs: Puff[] = [];
    let acc = 0;
    let idx = 0;
    let raf = 0;
    let last = performance.now();
    let visible = true;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (visible && !document.hidden) {
        const list = sourcesRef.current(w, h);
        acc += dt * perSecond * list.length;
        while (acc >= 1 && list.length && puffs.length < MAX) {
          acc -= 1;
          const s = list[idx++ % list.length];
          puffs.push({
            x0: s.x + (Math.random() - 0.5) * 4,
            y0: s.y,
            age: 0,
            life: 6 + Math.random() * 3,
            s0: 8 + Math.random() * 8,
            s1: 70 + Math.random() * 60,
            ph: Math.random() * 6.28,
            amp: 14 + Math.random() * 22,
            drift: (Math.random() - 0.3) * 14,
          });
        }
        acc = Math.min(acc, 3);

        ctx.clearRect(0, 0, w, h);
        const climb = Math.min(h * rise, maxRisePx);
        for (let i = puffs.length - 1; i >= 0; i--) {
          const p = puffs[i];
          p.age += dt;
          const k = p.age / p.life;
          if (k >= 1) {
            puffs.splice(i, 1);
            continue;
          }
          const x = p.x0 + Math.sin(p.age * 1.1 + p.ph) * p.amp * k + p.drift * p.age;
          const y = p.y0 - climb * Math.pow(k, 0.85);
          const size = p.s0 + (p.s1 - p.s0) * k;
          const a = alpha * Math.min(k * 7, 1) * Math.pow(1 - k, 1.6);
          ctx.globalAlpha = a;
          ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
        }
        ctx.globalAlpha = 1;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [rgb, alpha, rise, maxRisePx]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none ${className}`}
    />
  );
};
