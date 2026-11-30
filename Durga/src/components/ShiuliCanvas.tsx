import React, { useEffect, useRef } from 'react';

/**
 * Falling shiuli (night jasmine): white 5-petal flowers with an orange centre.
 * - 2D canvas, sprite-based (very light), sizes vary for depth
 * - gentle sway + rotation, mouse pushes nearby flowers away
 * - pauses when off-screen / tab hidden, halves on weak devices
 * - prefers-reduced-motion => one still frame
 */

const makeSprite = (): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  g.translate(48, 48);
  for (let i = 0; i < 5; i++) {
    g.save();
    g.rotate((i * Math.PI * 2) / 5);
    g.beginPath();
    g.ellipse(0, -19, 10, 22, 0, 0, Math.PI * 2);
    g.shadowColor = 'rgba(120,85,55,0.5)';
    g.shadowBlur = 4;
    g.fillStyle = 'rgba(255,255,255,0.98)';
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(205,175,145,0.55)';
    g.lineWidth = 1;
    g.stroke();
    g.restore();
  }
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 11);
  rg.addColorStop(0, '#ffa62b');
  rg.addColorStop(1, '#f97316');
  g.fillStyle = rg;
  g.beginPath();
  g.arc(0, 0, 9, 0, Math.PI * 2);
  g.fill();
  return c;
};

interface Particle {
  x: number;
  y: number;
  s: number;
  vy: number;
  ph: number;
  sw: number;
  rot: number;
  vr: number;
  a: number;
  px: number;
}

export const ShiuliCanvas: React.FC<{ count?: number; className?: string }> = ({
  count,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !parent || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nav = navigator as Navigator & { deviceMemory?: number };
    const weak = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4;
    let n = count ?? (window.innerWidth < 640 ? 10 : 25);
    if (weak) n = Math.ceil(n / 2);

    const sprite = makeSprite();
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

    const spawn = (initial: boolean): Particle => {
      const depth = Math.random(); // 0 = far, 1 = near
      const s = 16 + depth * 32;
      return {
        x: Math.random() * w,
        y: initial ? Math.random() * h : -s,
        s,
        vy: 18 + depth * 34,
        ph: Math.random() * 6.28,
        sw: 12 + Math.random() * 26,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 1.2,
        a: 0.45 + depth * 0.55,
        px: 0,
      };
    };
    const ps = Array.from({ length: n }, () => spawn(true));

    const mouse = { x: -999, y: -999 };
    const onMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    window.addEventListener('mousemove', onMove);

    let t = 0;
    const draw = (dt: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        if (dt > 0) {
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
          const dx = p.x + p.px - mouse.x;
          const dy = p.y - mouse.y;
          const d = Math.hypot(dx, dy);
          if (d < 110 && d > 0) p.px += (dx / d) * (110 - d) * dt * 3;
          p.px *= 1 - Math.min(1, dt * 0.8);
          if (p.y > h + p.s) Object.assign(p, spawn(false));
        }
        const x = p.x + p.px + Math.sin(t * 0.9 + p.ph) * p.sw;
        ctx.save();
        ctx.globalAlpha = p.a;
        ctx.translate(x, p.y);
        ctx.rotate(p.rot + Math.sin(t + p.ph) * 0.3);
        ctx.drawImage(sprite, -p.s / 2, -p.s / 2, p.s, p.s);
        ctx.restore();
      }
    };

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;
      if (visible && !document.hidden) draw(dt);
      raf = requestAnimationFrame(loop);
    };
    if (reduce) draw(0);
    else raf = requestAnimationFrame(loop);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(canvas);
    const ro = new ResizeObserver(() => {
      resize();
      if (reduce) draw(0);
    });
    ro.observe(parent);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      io.disconnect();
      ro.disconnect();
    };
  }, [count]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none ${className}`}
    />
  );
};
