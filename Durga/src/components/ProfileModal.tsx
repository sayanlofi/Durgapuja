import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Camera, Check, Clock, LogOut, Pencil, ShieldCheck, X } from 'lucide-react';
import { db } from '../lib/firebase';
import { emailKey, useAuth } from '../contexts/AuthContext';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAdminPanel?: () => void;
}

interface ProfileData {
  name: string;
  nickname: string;
  bio: string;
  photoUrl: string;
  bannerId: string;
}

const BANNERS: Record<string, string> = {
  sindoor: 'linear-gradient(135deg,#B8252A 0%,#F59E0B 100%)',
  dhak: 'linear-gradient(135deg,#7C2D12 0%,#F97316 100%)',
  shiuli: 'linear-gradient(135deg,#F59E0B 0%,#FDE68A 100%)',
  night: 'linear-gradient(135deg,#312E81 0%,#7E22CE 100%)',
  forest: 'linear-gradient(135deg,#065F46 0%,#34D399 100%)',
  river: 'linear-gradient(135deg,#0C4A6E 0%,#38BDF8 100%)',
};

const LIMITS = { name: 40, nickname: 20, bio: 200 };

const EMPTY: ProfileData = { name: '', nickname: '', bio: '', photoUrl: '', bannerId: 'sindoor' };

/** Centre-crops to a square and shrinks, so the stored image stays small. */
const fileToAvatar = (file: File, size = 256): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2;
      const sy = (img.height - side) / 2;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      URL.revokeObjectURL(url);
      if (!ctx) {
        reject(new Error('Canvas not supported'));
        return;
      }
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };
    img.src = url;
  });

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose, onOpenAdminPanel }) => {
  const { user, isAdmin, familyStatus, signOut, refreshStatus } = useAuth();

  const [saved, setSaved] = useState<ProfileData>(EMPTY);
  const [draft, setDraft] = useState<ProfileData>(EMPTY);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !user?.email) return;
    let cancelled = false;
    const email = user.email;
    setEditing(false);
    setMsg(null);
    refreshStatus();

    (async () => {
      const fallback: ProfileData = {
        name: user.displayName || email.split('@')[0],
        nickname: '',
        bio: '',
        photoUrl: user.photoURL || '',
        bannerId: 'sindoor',
      };
      try {
        const snap = await getDoc(doc(db, 'user_profiles', emailKey(email)));
        const d = snap.exists() ? snap.data() : {};
        const next: ProfileData = {
          name: d.name || fallback.name,
          nickname: d.nickname || '',
          bio: d.bio || '',
          photoUrl: d.photoUrl || fallback.photoUrl,
          bannerId: d.bannerId in BANNERS ? d.bannerId : 'sindoor',
        };
        if (!cancelled) {
          setSaved(next);
          setDraft(next);
        }
      } catch {
        if (!cancelled) {
          setSaved(fallback);
          setDraft(fallback);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, user?.email]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await fileToAvatar(file);
      setDraft((p) => ({ ...p, photoUrl: dataUrl }));
    } catch {
      setMsg({ type: 'err', text: 'Could not read that image. Try a different photo.' });
    }
  };

  const save = async () => {
    if (!user?.email) return;
    const name = draft.name.trim();
    if (!name) {
      setMsg({ type: 'err', text: 'Please enter your name.' });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const next: ProfileData = {
        ...draft,
        name,
        nickname: draft.nickname.trim(),
        bio: draft.bio.trim(),
      };
      await setDoc(
        doc(db, 'user_profiles', emailKey(user.email)),
        { ...next, email: user.email.trim().toLowerCase(), updatedAt: serverTimestamp() },
        { merge: true }
      );
      setSaved(next);
      setDraft(next);
      setEditing(false);
      setMsg({ type: 'ok', text: 'Profile saved.' });
    } catch {
      setMsg({ type: 'err', text: 'Could not save your profile. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setDraft(saved);
    setEditing(false);
    setMsg(null);
  };

  const shown = editing ? draft : saved;

  const role = isAdmin
    ? { label: 'Admin', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300', Icon: ShieldCheck }
    : familyStatus === 'approved'
    ? { label: 'Family member', cls: 'bg-amber-100 text-amber-950 border-amber-300', Icon: Check }
    : familyStatus === 'rejected'
    ? { label: 'Not approved', cls: 'bg-red-100 text-red-900 border-red-300', Icon: X }
    : { label: 'Waiting for approval', cls: 'bg-stone-100 text-stone-800 border-stone-300', Icon: Clock };

  const memberSince = user?.metadata?.creationTime
    ? new Date(user.metadata.creationTime).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      })
    : '';

  const inputCls =
    'w-full px-3 py-2 rounded-lg bg-white border border-amber-300 focus:border-[#B8252A] focus:outline-none text-stone-900 text-sm';

  return (
    <AnimatePresence>
      {isOpen && user && (
        <motion.div
          key="profile-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-5"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="My profile"
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FFFDF5] shadow-2xl"
          >
            <div className="h-28 relative" style={{ background: BANNERS[shown.bannerId] }}>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className="absolute top-3 right-3 p-1.5 rounded-full bg-black/30 hover:bg-black/50 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 pb-6">
              <div className="-mt-12 flex items-end justify-between gap-3">
                <div className="relative">
                  {shown.photoUrl ? (
                    <img
                      src={shown.photoUrl}
                      alt={shown.name}
                      className="w-24 h-24 rounded-full object-cover ring-4 ring-[#FFFDF5] bg-white"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full ring-4 ring-[#FFFDF5] bg-[#B8252A] text-white text-3xl font-bold flex items-center justify-center">
                      {(shown.name || '?').trim()[0]?.toUpperCase() || '?'}
                    </div>
                  )}
                  {editing && (
                    <label
                      className="absolute -bottom-1 -right-1 p-2 rounded-full bg-[#B8252A] text-white shadow cursor-pointer hover:bg-red-800"
                      title="Change photo"
                    >
                      <Camera className="w-4 h-4" />
                      <input type="file" accept="image/*" onChange={pickPhoto} className="hidden" />
                    </label>
                  )}
                </div>

                {!editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setMsg(null);
                      setEditing(true);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#B8252A] hover:bg-red-800 text-white text-sm font-bold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit profile
                  </button>
                )}
              </div>

              {msg && (
                <div
                  role="status"
                  className={`mt-3 rounded-lg px-3 py-2 text-sm font-semibold ${
                    msg.type === 'ok' ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'
                  }`}
                >
                  {msg.text}
                </div>
              )}

              {editing ? (
                <div className="mt-4 space-y-3.5">
                  <div>
                    <span className="block text-xs font-bold text-stone-700 mb-1.5">Banner colour</span>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(BANNERS).map(([id, bg]) => (
                        <button
                          key={id}
                          type="button"
                          aria-label={`Banner ${id}`}
                          onClick={() => setDraft((p) => ({ ...p, bannerId: id }))}
                          style={{ background: bg }}
                          className={`w-9 h-9 rounded-full cursor-pointer ${
                            draft.bannerId === id ? 'ring-2 ring-offset-2 ring-[#B8252A]' : ''
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <label className="block">
                    <span className="block text-xs font-bold text-stone-700 mb-1">Name</span>
                    <input
                      type="text"
                      value={draft.name}
                      maxLength={LIMITS.name}
                      onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                      className={inputCls}
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs font-bold text-stone-700 mb-1">Nickname</span>
                    <input
                      type="text"
                      value={draft.nickname}
                      maxLength={LIMITS.nickname}
                      onChange={(e) => setDraft((p) => ({ ...p, nickname: e.target.value }))}
                      placeholder="e.g. Pokai"
                      className={inputCls}
                    />
                  </label>

                  <label className="block">
                    <span className="flex justify-between text-xs font-bold text-stone-700 mb-1">
                      <span>About me</span>
                      <span className="font-semibold text-stone-500">
                        {draft.bio.length}/{LIMITS.bio}
                      </span>
                    </span>
                    <textarea
                      rows={3}
                      value={draft.bio}
                      maxLength={LIMITS.bio}
                      onChange={(e) => setDraft((p) => ({ ...p, bio: e.target.value }))}
                      placeholder="Tell the family a little about yourself"
                      className={`${inputCls} resize-none`}
                    />
                  </label>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={save}
                      disabled={saving}
                      className="flex-1 py-2.5 rounded-lg bg-[#B8252A] hover:bg-red-800 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                    >
                      {saving ? 'Saving…' : 'Save changes'}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      disabled={saving}
                      className="px-4 py-2.5 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-900 text-sm font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3">
                  <h2 className="text-2xl font-serif-title font-bold text-stone-900 break-words">
                    {saved.name}
                  </h2>
                  {saved.nickname && (
                    <p className="text-sm font-semibold text-stone-600">aka {saved.nickname}</p>
                  )}

                  <span
                    className={`inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full border text-xs font-bold ${role.cls}`}
                  >
                    <role.Icon className="w-3.5 h-3.5" />
                    {role.label}
                  </span>

                  <div className="mt-4 rounded-xl bg-white border border-amber-200 p-3.5">
                    <h3 className="text-xs font-bold text-stone-500 mb-1">About me</h3>
                    {saved.bio ? (
                      <p className="text-sm text-stone-900 whitespace-pre-wrap break-words">
                        {saved.bio}
                      </p>
                    ) : (
                      <p className="text-sm text-stone-500 italic">
                        No bio yet. Tap “Edit profile” to add one.
                      </p>
                    )}
                  </div>

                  <dl className="mt-3 rounded-xl bg-white border border-amber-200 p-3.5 text-sm space-y-2">
                    <div>
                      <dt className="text-xs font-bold text-stone-500">Gmail</dt>
                      <dd className="font-semibold text-stone-900 break-all">{user.email}</dd>
                    </div>
                    {memberSince && (
                      <div>
                        <dt className="text-xs font-bold text-stone-500">Joined</dt>
                        <dd className="font-semibold text-stone-900">{memberSince}</dd>
                      </div>
                    )}
                  </dl>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {isAdmin && onOpenAdminPanel && (
                      <button
                        type="button"
                        onClick={onOpenAdminPanel}
                        className="px-4 py-2 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-sm font-bold cursor-pointer"
                      >
                        Open admin panel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await signOut();
                        onClose();
                      }}
                      className="ml-auto flex items-center gap-1.5 px-4 py-2 rounded-lg bg-stone-800 hover:bg-stone-900 text-white text-sm font-bold cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
