import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageCropperProps {
  file: File;
  /** width / height of the crop frame (1 = square) */
  aspect: number;
  /** show a circular frame (for profile photos) */
  round?: boolean;
  outWidth: number;
  outHeight: number;
  quality?: number;
  title: string;
  onCancel: () => void;
  onDone: (dataUrl: string) => void;
}

const MAX_SOURCE = 1600; // big phone photos are shrunk first so the cropper stays smooth
const MAX_ZOOM = 4;

const loadScaled = (file: File): Promise<HTMLCanvasElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, MAX_SOURCE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      const ctx = canvas.getContext('2d');
      URL.revokeObjectURL(url);
      if (!ctx) {
        reject(new Error('Canvas not supported'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };
    img.src = url;
  });

export const ImageCropper: React.FC<ImageCropperProps> = ({
  file,
  aspect,
  round = false,
  outWidth,
  outHeight,
  quality = 0.85,
  title,
  onCancel,
  onDone,
}) => {
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  const stage = useMemo(
    () => ({
      w: Math.min(window.innerWidth - 32, 440),
      h: Math.min(Math.round(window.innerHeight * 0.5), 380),
    }),
    []
  );

  const frame = useMemo(() => {
    if (aspect === 1) {
      const side = Math.min(stage.w, stage.h) - 24;
      return { w: side, h: side };
    }
    const w = stage.w - 24;
    return { w, h: Math.round(w / aspect) };
  }, [aspect, stage]);

  useEffect(() => {
    let cancelled = false;
    loadScaled(file)
      .then((c) => {
        if (!cancelled) setSource(c);
      })
      .catch(() => {
        if (!cancelled) setError('Could not open this image. Please try another photo.');
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const previewUrl = useMemo(
    () => (source ? source.toDataURL('image/jpeg', 0.9) : ''),
    [source]
  );

  // the picture always covers the frame at zoom 1
  const minScale = source ? Math.max(frame.w / source.width, frame.h / source.height) : 1;
  const scale = minScale * zoom;

  const clampPos = (x: number, y: number, sc: number) => {
    if (!source) return { x: 0, y: 0 };
    const maxX = Math.max(0, (source.width * sc - frame.w) / 2);
    const maxY = Math.max(0, (source.height * sc - frame.h) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  };

  // keep the picture inside the frame whenever zoom or the picture changes
  useEffect(() => {
    setPos((p) => clampPos(p.x, p.y, scale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, source]);

  // mouse wheel zoom
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) => Math.min(MAX_ZOOM, Math.max(1, z - e.deltaY * 0.002)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const rotate = () => {
    if (!source) return;
    const c = document.createElement('canvas');
    c.width = source.height;
    c.height = source.width;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(source, -source.width / 2, -source.height / 2);
    setSource(c);
    setZoom(1);
    setPos({ x: 0, y: 0 });
  };

  const finish = () => {
    if (!source) return;
    const sw = frame.w / scale;
    const sh = frame.h / scale;
    const sx = source.width / 2 - pos.x / scale - sw / 2;
    const sy = source.height / 2 - pos.y / scale - sh / 2;
    const out = document.createElement('canvas');
    out.width = outWidth;
    out.height = outHeight;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outWidth, outHeight);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, outWidth, outHeight);
    onDone(out.toDataURL('image/jpeg', quality));
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-4"
    >
      <div className="flex items-center justify-between w-full text-white" style={{ maxWidth: stage.w }}>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel"
          className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
        <h2 className="font-bold text-sm">{title}</h2>
        <button
          type="button"
          onClick={rotate}
          disabled={!source}
          aria-label="Rotate"
          className="p-2 rounded-full hover:bg-white/15 disabled:opacity-40 cursor-pointer"
        >
          <RotateCw className="w-5 h-5" />
        </button>
      </div>

      <div
        ref={stageRef}
        className="relative overflow-hidden bg-black rounded-xl touch-none select-none cursor-grab active:cursor-grabbing"
        style={{ width: stage.w, height: stage.h }}
        onPointerDown={(e) => {
          if (!source) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          setPos(clampPos(d.x + e.clientX - d.px, d.y + e.clientY - d.py, scale));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {source && previewUrl && (
          <img
            src={previewUrl}
            alt=""
            draggable={false}
            className="absolute pointer-events-none"
            style={{
              width: source.width * scale,
              height: source.height * scale,
              left: stage.w / 2 - (source.width * scale) / 2 + pos.x,
              top: stage.h / 2 - (source.height * scale) / 2 + pos.y,
              maxWidth: 'none',
            }}
          />
        )}

        {!source && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-white/80 px-6 text-center">
            {error || 'Loading photo…'}
          </div>
        )}

        {/* the crop frame: everything outside it is dimmed */}
        <div
          aria-hidden="true"
          className="absolute pointer-events-none"
          style={{
            left: '50%',
            top: '50%',
            width: frame.w,
            height: frame.h,
            marginLeft: -frame.w / 2,
            marginTop: -frame.h / 2,
            borderRadius: round ? '50%' : 8,
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.62)',
            outline: '2px solid rgba(255,255,255,0.9)',
          }}
        />
      </div>

      <div className="flex items-center gap-3 w-full text-white" style={{ maxWidth: stage.w }}>
        <ZoomOut className="w-4 h-4 opacity-70 shrink-0" />
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          disabled={!source}
          onChange={(e) => setZoom(Number(e.target.value))}
          aria-label="Zoom"
          className="flex-1 accent-amber-400"
        />
        <ZoomIn className="w-4 h-4 opacity-70 shrink-0" />
      </div>
      <p className="text-xs text-white/60 -mt-1">Drag to move the photo, use the slider to zoom</p>

      <div className="flex gap-3 w-full" style={{ maxWidth: stage.w }}>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-sm cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={finish}
          disabled={!source}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#B8252A] hover:bg-red-800 disabled:opacity-50 text-white font-bold text-sm cursor-pointer"
        >
          <Check className="w-4 h-4" />
          Done
        </button>
      </div>
    </div>,
    document.body
  );
};
