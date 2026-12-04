import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight, Lock, Trash2, X } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  where,
} from 'firebase/firestore';
import type { DocumentData, QueryConstraint, QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { emailKey, useAuth } from '../contexts/AuthContext';
import { translations } from '../lib/translations';

interface MemoriesSectionProps {
  lang: 'bn' | 'en';
  // kept so App.tsx does not need to change
  albums?: unknown;
  isAdmin?: boolean;
  onEdit?: () => void;
}

interface Memory {
  id: string;
  uid: string;
  name: string;
  year: number;
  thumb: string;
}

const PAGE = 12; // photos shown at first, and per "show more"
const MAX_PER_YEAR = 12; // photos one person can add for one year
const KEY = 1e10; // sortKey = year * KEY + seconds, so one year is one range of numbers
const TILTS = [-1.5, 1, -0.7, 1.4];

const copy = {
  bn: {
    add: 'ছবি যোগ করুন',
    note: 'শুধু সর্বশেষ ৩ বছরের ছবি রাখা হয়। নতুন বছর এলে সবচেয়ে পুরনো বছরের ছবি নিজে থেকেই মুছে যায়।',
    empty: (y: number) => `${y.toLocaleString('bn-IN', { useGrouping: false })} সালের কোনো ছবি এখনো নেই। প্রথম ছবিটি আপনি যোগ করুন!`,
    locked: 'পরিবারের ছবি শুধু অনুমোদিত সদস্যরা দেখতে ও যোগ করতে পারেন।',
    more: 'আরও দেখুন',
    loading: 'লোড হচ্ছে…',
    uploadTitle: 'ছবি আপলোড',
    chooseYear: 'কোন বছরের ছবি?',
    choose: 'ছবি বাছুন',
    left: (n: number) => `এই বছরে আপনি আরও ${n.toLocaleString('bn-IN')}টি ছবি যোগ করতে পারবেন`,
    full: 'এই বছরের জন্য আপনার ছবির সীমা শেষ। আগের কোনো ছবি মুছে নতুন যোগ করুন।',
    upload: 'আপলোড করুন',
    uploading: (a: number, b: number) => `আপলোড হচ্ছে… ${a.toLocaleString('bn-IN')}/${b.toLocaleString('bn-IN')}`,
    cancel: 'বাতিল',
    close: 'বন্ধ করুন',
    failed: 'ছবি আপলোড করা গেল না। আবার চেষ্টা করুন।',
    confirmDelete: 'ছবিটি মুছে ফেলবেন?',
    del: 'মুছুন',
    by: 'যোগ করেছেন',
  },
  en: {
    add: 'Add photos',
    note: 'Only the latest 3 years are kept. When a new year starts, the oldest year is removed automatically.',
    empty: (y: number) => `No photos for ${y} yet. Be the first to add one!`,
    locked: 'Family photos can only be seen and added by approved members.',
    more: 'Show more',
    loading: 'Loading…',
    uploadTitle: 'Upload photos',
    chooseYear: 'Which year?',
    choose: 'Choose photos',
    left: (n: number) => `You can add ${n} more ${n === 1 ? 'photo' : 'photos'} for this year`,
    full: 'You have used all your photos for this year. Delete an older one to add a new photo.',
    upload: 'Upload',
    uploading: (a: number, b: number) => `Uploading… ${a}/${b}`,
    cancel: 'Cancel',
    close: 'Close',
    failed: 'Could not upload the photos. Please try again.',
    confirmDelete: 'Delete this photo?',
    del: 'Delete',
    by: 'Added by',
  },
};

/* ---------- picture helpers ---------- */

const loadImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };
    img.src = url;
  });

const renderJpeg = (img: HTMLImageElement, maxSide: number, quality: number): string => {
  const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * ratio));
  canvas.height = Math.max(1, Math.round(img.height * ratio));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
};

/** a small picture for the grid and a larger one for the viewer */
const makeVersions = async (file: File): Promise<{ full: string; thumb: string }> => {
  const img = await loadImage(file);
  let q = 0.78;
  let full = renderJpeg(img, 1400, q);
  while (full.length > 420000 && q > 0.45) {
    q -= 0.1;
    full = renderJpeg(img, 1400, q);
  }
  if (full.length > 450000) full = renderJpeg(img, 1000, 0.6);
  const thumb = renderJpeg(img, 360, 0.7);
  return { full, thumb };
};

const toMemory = (d: QueryDocumentSnapshot<DocumentData>): Memory => {
  const data = d.data();
  return {
    id: d.id,
    uid: String(data.uid || ''),
    name: String(data.name || ''),
    year: Number(data.year || 0),
    thumb: String(data.thumb || ''),
  };
};

/* ---------- upload window ---------- */

const Uploader: React.FC<{
  lang: 'bn' | 'en';
  years: number[];
  defaultYear: number;
  onClose: () => void;
  onDone: (year: number) => void;
}> = ({ lang, years, defaultYear, onClose, onDone }) => {
  const { user } = useAuth();
  const c = copy[lang];

  const [year, setYear] = useState(defaultYear);
  const [files, setFiles] = useState<File[]>([]);
  const [left, setLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  // how many more photos this person may add for the chosen year
  useEffect(() => {
    let alive = true;
    setLeft(null);
    if (!user) return;
    getCountFromServer(
      query(collection(db, 'memories'), where('uid', '==', user.uid), where('year', '==', year))
    )
      .then((s) => {
        if (alive) setLeft(Math.max(0, MAX_PER_YEAR - s.data().count));
      })
      .catch(() => {
        if (alive) setLeft(MAX_PER_YEAR);
      });
    return () => {
      alive = false;
    };
  }, [user, year]);

  const room = left ?? MAX_PER_YEAR;

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    setError('');
    setFiles(picked.slice(0, Math.max(room, 0)));
  };

  const upload = async () => {
    if (!user || busy) return;
    const batch = files.slice(0, room);
    if (batch.length === 0) return;
    setBusy(true);
    setError('');
    setProgress(0);
    try {
      let name = user.displayName || (user.email || '').split('@')[0] || 'Member';
      try {
        const ps = await getDoc(doc(db, 'user_profiles', emailKey(user.email || '')));
        const d = ps.data();
        if (d?.name) name = d.nickname ? `${d.name} (${d.nickname})` : String(d.name);
      } catch {
        /* keep the Google name */
      }
      name = name.slice(0, 60);

      for (let i = 0; i < batch.length; i++) {
        const { full, thumb } = await makeVersions(batch[i]);
        const id = doc(collection(db, 'memories')).id;
        await setDoc(doc(db, 'memory_images', id), {
          uid: user.uid,
          data: full,
          createdAt: serverTimestamp(),
        });
        try {
          await setDoc(doc(db, 'memories', id), {
            uid: user.uid,
            name,
            year,
            sortKey: year * KEY + Math.floor(Date.now() / 1000),
            thumb,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          await deleteDoc(doc(db, 'memory_images', id)).catch(() => null);
          throw err;
        }
        setProgress(i + 1);
      }
      onDone(year);
    } catch (err) {
      console.error('Upload failed:', err);
      setError(c.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={c.uploadTitle}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FFFDF5] border-4 border-emerald-900 shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-serif-title font-bold text-emerald-900">{c.uploadTitle}</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={c.close}
            className="p-1.5 rounded-full hover:bg-stone-200 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <p className="text-xs font-bold text-stone-700 mb-1.5">{c.chooseYear}</p>
          <div className="flex gap-2">
            {years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                disabled={busy}
                className={`px-4 py-1.5 rounded-full text-sm font-bold cursor-pointer ${
                  year === y
                    ? 'bg-emerald-800 text-white'
                    : 'bg-white border border-stone-300 text-stone-700 hover:border-emerald-800'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold text-sm ${
              room === 0 || busy
                ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                : 'bg-emerald-800 hover:bg-emerald-900 text-white cursor-pointer'
            }`}
          >
            <Camera className="w-4 h-4" />
            {c.choose}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={room === 0 || busy}
              onChange={onPick}
              className="hidden"
            />
          </label>
          <p className="text-[11px] text-stone-600">
            {left === null ? c.loading : room === 0 ? c.full : c.left(room)}
          </p>
        </div>

        {previews.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {previews.map((u, i) => (
              <img key={i} src={u} alt="" className="w-full aspect-square object-cover rounded" />
            ))}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded bg-red-50 border border-red-300 text-red-900 text-xs font-bold p-2.5">
            {error}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={upload}
            disabled={busy || files.length === 0 || room === 0}
            className="flex-1 py-2.5 rounded-lg bg-[#B8252A] hover:bg-red-800 disabled:opacity-50 text-white font-bold text-sm cursor-pointer"
          >
            {busy ? c.uploading(progress, Math.min(files.length, room)) : c.upload}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2.5 rounded-lg bg-stone-200 hover:bg-stone-300 disabled:opacity-50 text-stone-900 font-bold text-sm cursor-pointer"
          >
            {c.cancel}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------- the section ---------- */

export const MemoriesSection: React.FC<MemoriesSectionProps> = ({ lang }) => {
  const t = translations[lang];
  const c = copy[lang];
  const { user, isApproved, isAdmin } = useAuth();

  const thisYear = new Date().getFullYear();
  const years = [thisYear, thisYear - 1, thisYear - 2];

  const [year, setYear] = useState(thisYear);
  const [items, setItems] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [full, setFull] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  const cursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const reqRef = useRef(0);

  const load = useCallback(
    async (y: number, more: boolean) => {
      if (!isApproved) return;
      const req = ++reqRef.current;
      setLoading(true);
      try {
        const parts: QueryConstraint[] = [
          where('sortKey', '>=', y * KEY),
          where('sortKey', '<', (y + 1) * KEY),
          orderBy('sortKey', 'desc'),
          limit(PAGE),
        ];
        if (more && cursorRef.current) parts.push(startAfter(cursorRef.current));
        const snap = await getDocs(query(collection(db, 'memories'), ...parts));
        if (req !== reqRef.current) return; // a newer request replaced this one
        if (snap.docs.length) cursorRef.current = snap.docs[snap.docs.length - 1];
        setHasMore(snap.docs.length === PAGE);
        const list = snap.docs.map(toMemory);
        setItems((prev) => (more ? [...prev, ...list] : list));
      } catch (err) {
        console.error('Memories load failed:', err);
      } finally {
        if (req === reqRef.current) setLoading(false);
      }
    },
    [isApproved]
  );

  useEffect(() => {
    cursorRef.current = null;
    setItems([]);
    setHasMore(false);
    setViewIdx(null);
    load(year, false);
  }, [year, load]);

  // years that fell out of the three-year window are removed for good
  useEffect(() => {
    if (!isApproved) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'memories'), where('sortKey', '<', (thisYear - 2) * KEY), limit(20))
        );
        for (const d of snap.docs) {
          if (cancelled) return;
          await deleteDoc(doc(db, 'memory_images', d.id)).catch(() => null);
          await deleteDoc(d.ref).catch(() => null);
        }
      } catch {
        /* try again next visit */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isApproved, thisYear]);

  // the larger picture is only fetched when someone opens it
  useEffect(() => {
    if (viewIdx === null) return;
    const m = items[viewIdx];
    if (!m || full[m.id]) return;
    let alive = true;
    getDoc(doc(db, 'memory_images', m.id))
      .then((s) => {
        if (alive && s.exists()) setFull((p) => ({ ...p, [m.id]: String(s.data().data || '') }));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [viewIdx, items, full]);

  useEffect(() => {
    if (viewIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewIdx(null);
      if (e.key === 'ArrowRight') setViewIdx((i) => (i !== null && i < items.length - 1 ? i + 1 : i));
      if (e.key === 'ArrowLeft') setViewIdx((i) => (i !== null && i > 0 ? i - 1 : i));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewIdx, items.length]);

  const removeMemory = async (m: Memory) => {
    if (!window.confirm(c.confirmDelete)) return;
    try {
      await deleteDoc(doc(db, 'memory_images', m.id));
      await deleteDoc(doc(db, 'memories', m.id));
      setItems((prev) => prev.filter((x) => x.id !== m.id));
      setViewIdx(null);
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const current = viewIdx !== null ? items[viewIdx] : undefined;
  const canDeleteCurrent = !!current && (isAdmin || current.uid === user?.uid);

  return (
    <section id="memories" className="py-20 relative paper-texture">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
          <div>
            <div className="washi-tape px-4 py-1 text-xs font-bold text-emerald-900 inline-block mb-2">
              ✦ PHOTO DIARY ALBUMS ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-emerald-900">
              {t.memories}
            </h2>
          </div>

          {isApproved && (
            <button
              type="button"
              onClick={() => setUploading(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-800 text-white rounded-md font-bold text-sm shadow-md hover:bg-emerald-900 transition-all cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>{c.add}</span>
            </button>
          )}
        </div>

        {/* the three years: this year and the two before it */}
        <div className="flex flex-wrap gap-2 mb-3">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setYear(y)}
              className={`px-5 py-1.5 rounded-full text-sm font-bold transition-all cursor-pointer ${
                year === y
                  ? 'bg-emerald-800 text-white shadow-md'
                  : 'bg-[#FFFDF5] text-stone-700 border border-stone-300 hover:border-emerald-800'
              }`}
            >
              {y}
            </button>
          ))}
        </div>
        <p className="text-xs text-stone-600 mb-8">{c.note}</p>

        {!isApproved ? (
          <div className="max-w-md mx-auto flex flex-col items-center text-center bg-[#FFFDF5] border-2 border-dashed border-emerald-800/40 rounded-2xl p-8">
            <Lock className="w-8 h-8 text-emerald-800 mb-2" />
            <p className="text-sm font-semibold text-stone-700">{c.locked}</p>
          </div>
        ) : loading && items.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square rounded bg-stone-200/70 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="text-center text-sm text-stone-600 py-12">{c.empty(year)}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {items.map((m, i) => (
                <motion.button
                  key={m.id}
                  type="button"
                  onClick={() => setViewIdx(i)}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i % PAGE, 11) * 0.04 }}
                  whileHover={{ y: -6, rotate: 0 }}
                  style={{ rotate: TILTS[i % 4] }}
                  className="polaroid-card relative text-left cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className={`${i % 2 ? 'washi-tape-alt' : 'washi-tape'} absolute -top-2 left-1/2 -ml-8 w-16 h-4`}
                  />
                  <div className="w-full aspect-square overflow-hidden rounded-sm bg-stone-100">
                    <img src={m.thumb} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </div>
                  <p className="mt-2 text-[11px] font-bold text-stone-600 truncate">{m.name}</p>
                </motion.button>
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center mt-8">
                <button
                  type="button"
                  onClick={() => load(year, true)}
                  disabled={loading}
                  className="px-6 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  {loading ? c.loading : c.more}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {uploading && (
        <Uploader
          lang={lang}
          years={years}
          defaultYear={year}
          onClose={() => setUploading(false)}
          onDone={(y) => {
            setUploading(false);
            if (y === year) load(year, false);
            else setYear(y);
          }}
        />
      )}

      {/* big picture viewer */}
      <AnimatePresence>
        {current && viewIdx !== null && (
          <motion.div
            key="viewer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4"
            onClick={() => setViewIdx(null)}
          >
            <button
              type="button"
              onClick={() => setViewIdx(null)}
              aria-label={c.close}
              className="absolute top-5 right-5 p-3 bg-white/20 text-white rounded-full hover:bg-red-600 transition-colors z-10 cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            {viewIdx > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewIdx(viewIdx - 1);
                }}
                className="absolute left-3 p-3 bg-white/20 text-white rounded-full hover:bg-white/40 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <div className="max-w-4xl max-h-[88vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
              <img
                src={full[current.id] || current.thumb}
                alt=""
                className={`max-w-full max-h-[76vh] object-contain rounded shadow-2xl border-4 border-white transition-[filter] duration-300 ${
                  full[current.id] ? '' : 'blur-sm'
                }`}
              />
              <p className="mt-3 text-center text-stone-200 text-sm font-semibold">
                {c.by} {current.name} • {current.year} • {viewIdx + 1}/{items.length}
              </p>
              {canDeleteCurrent && (
                <button
                  type="button"
                  onClick={() => removeMemory(current)}
                  className="mt-2 flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {c.del}
                </button>
              )}
            </div>

            {viewIdx < items.length - 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewIdx(viewIdx + 1);
                }}
                className="absolute right-3 p-3 bg-white/20 text-white rounded-full hover:bg-white/40 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
