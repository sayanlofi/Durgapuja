import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Camera, Check, LogOut, Pencil, ShieldCheck, X } from 'lucide-react';
import { db } from '../lib/firebase';
import { emailKey, useAuth } from '../contexts/AuthContext';
import { ImageCropper } from './ImageCropper';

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
  bannerId: string; // colour preset, used when there is no banner image
  bannerUrl: string; // uploaded banner image (data URL), kept in user_banners
}

type CropKind = 'avatar' | 'banner';

const BANNERS: Record<string, string> = {
  sindoor: 'linear-gradient(135deg,#B8252A 0%,#F59E0B 100%)',
  dhak: 'linear-gradient(135deg,#7C2D12 0%,#F97316 100%)',
  shiuli: 'linear-gradient(135deg,#F59E0B 0%,#FDE68A 100%)',
  night: 'linear-gradient(135deg,#312E81 0%,#7E22CE 100%)',
  forest: 'linear-gradient(135deg,#065F46 0%,#34D399 100%)',
  river: 'linear-gradient(135deg,#0C4A6E 0%,#38BDF8 100%)',
};

const LIMITS = { name: 40, nickname: 20, bio: 200 };
const BANNER_ASPECT = 3.5; // matches the banner area on the card

const EMPTY: ProfileData = {
  name: '',
  nickname: '',
  bio: '',
  photoUrl: '',
  bannerId: 'sindoor',
  bannerUrl: '',
};

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose, onOpenAdminPanel }) => {
  const { user, isAdmin, isApproved, signOut } = useAuth();

  const [saved, setSaved] = useState<ProfileData>(EMPTY);
  const [draft, setDraft] = useState<ProfileData>(EMPTY);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [crop, setCrop] = useState<{ file: File; kind: CropKind } | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !user?.email) return;
    let cancelled = false;
    const email = user.email;
    const key = emailKey(email);
    setEditing(false);
    setCrop(null);
    setMsg(null);

    (async () => {
      const fallback: ProfileData = {
        ...EMPTY,
        name: user.displayName || email.split('@')[0],
        photoUrl: user.photoURL || '',
      };
      try {
        const [snap, bSnap] = await Promise.all([
          getDoc(doc(db, 'user_profiles', key)),
          getDoc(doc(db, 'user_banners', key)).catch(() => null),
        ]);
        const d: Record<string, any> = snap.exists() ? snap.data() : {};
        const b: Record<string, any> = bSnap?.exists() ? bSnap.data() : {};
        const next: ProfileData = {
          name: d.name || fallback.name,
          nickname: d.nickname || '',
          bio: d.bio || '',
          photoUrl: d.photoUrl || fallback.photoUrl,
          bannerId: d.bannerId in BANNERS ? d.bannerId : 'sindoor',
          bannerUrl: typeof b.bannerUrl === 'string' ? b.bannerUrl : '',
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
  }, [isOpen, user?.email]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen || crop) return; // the cropper handles its own Escape
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, crop, onClose]);

  const pickFile = (kind: CropKind) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMsg({ type: 'err', text: 'Please choose an image file.' });
      return;
    }
    setMsg(null);
    setCrop({ file, kind });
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
      const key = emailKey(user.email);
      const email = user.email.trim().toLowerCase();
      const next: ProfileData = {
        ...draft,
        name,
        nickname: draft.nickname.trim(),
        bio: draft.bio.trim(),
      };
      await Promise.all([
        setDoc(
          doc(db, 'user_profiles', key),
          {
            name: next.name,
            nickname: next.nickname,
            bio: next.bio,
            photoUrl: next.photoUrl,
            bannerId: next.bannerId,
            email,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        setDoc(
          doc(db, 'user_banners', key),
          { bannerUrl: next.bannerUrl, email, updatedAt: serverTimestamp() },
          { merge: true }
        ),
      ]);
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
  const roleLabel = isAdmin ? 'Admin' : 'Family member';
  const RoleIcon = isAdmin ? ShieldCheck : Check;
  const roleCls = isAdmin
    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
    : 'bg-amber-100 text-amber-950 border-amber-300';

  const inputCls =
    'w-full px-3 py-2 rounded-lg bg-white border border-amber-300 focus:border-[#B8252A] focus:outline-none text-stone-900 text-sm';

  return (
    <>
    <AnimatePresence>
      {isOpen && user && isApproved && (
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
            {/* Banner */}
            <div className="h-32 relative" style={{ background: BANNERS[shown.bannerId] }}>
              {shown.bannerUrl && (
                <img src={shown.bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
              )}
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
                      <input type="file" accept="image/*" onChange={pickFile('avatar')} className="hidden" />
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
                    <span className="block text-xs font-bold text-stone-700 mb-1.5">Banner</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-amber-300 text-xs font-bold text-stone-900 hover:bg-amber-50 cursor-pointer">
                        <Camera className="w-3.5 h-3.5 text-[#B8252A]" />
                        {draft.bannerUrl ? 'Change image' : 'Upload image'}
                        <input type="file" accept="image/*" onChange={pickFile('banner')} className="hidden" />
                      </label>
                      {draft.bannerUrl && (
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, bannerUrl: '' }))}
                          className="px-3 py-2 rounded-lg bg-stone-200 hover:bg-stone-300 text-xs font-bold text-stone-900 cursor-pointer"
                        >
                          Remove image
                        </button>
                      )}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-stone-500">or a colour:</span>
                      {Object.entries(BANNERS).map(([id, bg]) => (
                        <button
                          key={id}
                          type="button"
                          aria-label={`Banner colour ${id}`}
                          onClick={() => setDraft((p) => ({ ...p, bannerId: id, bannerUrl: '' }))}
                          style={{ background: bg }}
                          className={`w-8 h-8 rounded-full cursor-pointer ${
                            !draft.bannerUrl && draft.bannerId === id
                              ? 'ring-2 ring-offset-2 ring-[#B8252A]'
                              : ''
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
                    <span className="inline-block mt-1.5 px-3 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold">
                      “{saved.nickname}”
                    </span>
                  )}

                  <div>
                    <span
                      className={`inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full border text-xs font-bold ${roleCls}`}
                    >
                      <RoleIcon className="w-3.5 h-3.5" />
                      {roleLabel}
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl bg-white border border-amber-200 p-3.5">
                    <h3 className="text-xs font-bold text-stone-500 mb-1">About me</h3>
                    {saved.bio ? (
                      <p className="text-sm text-stone-900 whitespace-pre-wrap break-words">{saved.bio}</p>
                    ) : (
                      <p className="text-sm text-stone-500 italic">
                        No bio yet. Tap “Edit profile” to add one.
                      </p>
                    )}
                  </div>

                  <div className="mt-3 rounded-xl bg-white border border-amber-200 p-3.5 text-sm">
                    <div className="text-xs font-bold text-stone-500">Gmail</div>
                    <div className="font-semibold text-stone-900 break-all">{user.email}</div>
                  </div>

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
      {isOpen && user && isApproved && crop && (
          <ImageCropper
            file={crop.file}
            aspect={crop.kind === 'avatar' ? 1 : BANNER_ASPECT}
            round={crop.kind === 'avatar'}
            outWidth={crop.kind === 'avatar' ? 256 : 840}
            outHeight={crop.kind === 'avatar' ? 256 : 240}
            quality={crop.kind === 'avatar' ? 0.85 : 0.8}
            title={crop.kind === 'avatar' ? 'Crop profile photo' : 'Crop banner'}
            onCancel={() => setCrop(null)}
            onDone={(url) => {
              const kind = crop.kind;
              setDraft((p) => (kind === 'avatar' ? { ...p, photoUrl: url } : { ...p, bannerUrl: url }));
              setCrop(null);
            }}
          />
        )}
    </>
  );
};
