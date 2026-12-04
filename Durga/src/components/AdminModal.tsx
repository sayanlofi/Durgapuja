import React, { useState, useEffect, useCallback } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import {
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  collection,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import {
  X,
  Lock,
  Save,
  Plus,
  Trash2,
  Users,
  LogOut,
  ShieldAlert,
  Mail,
  Check,
  UserCircle,
  RefreshCw,
  Camera,
} from 'lucide-react';
import { emailKey, useAuth } from '../contexts/AuthContext';
import { auth, db } from '../lib/firebase';
import { signInWithGoogle } from '../lib/googleAuth';
import { ImageCropper } from './ImageCropper';

interface RoutePointInput {
  place: string;
  day: string;
  lat?: number;
  lng?: number;
}

interface ScheduleItemInput {
  time: string;
  title: string;
  desc: string;
}

interface FamilyEntry {
  id: string;
  name: string;
  nickname?: string;
  email: string;
  photoUrl?: string;
  status?: 'approved' | 'pending' | 'rejected';
}

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProfile?: () => void;
  initialView?: 'panel' | 'profile'; // kept so older callers still compile
  festival: any;
  tour: any;
  albums?: any[];
  members?: any[];
  targets: any[];
  settings?: any;
  onRefreshData: () => void;
}

const DEFAULT_ROUTE_POINTS: RoutePointInput[] = [
  { place: 'Kolkata (Sealdah)', day: 'Day 1 Departure' },
  { place: 'NJP Station', day: 'Day 2 Morning' },
  { place: 'Kurseong Tea Estate', day: 'Day 2 Stay' },
  { place: 'Darjeeling Mall', day: 'Day 3-4 Stay' },
  { place: 'Mirik Lake', day: 'Day 5 Excursion' },
];

const DEFAULT_SCHEDULE: ScheduleItemInput[] = [
  {
    time: 'Oct 18 • Sasthi (08:30 AM)',
    title: 'Bodhon & Kalparambha',
    desc: 'Pandal Inauguration, Chokshu Daan & Sasthi Bodhon worship.',
  },
  {
    time: 'Oct 19 • Saptami (01:30 PM)',
    title: 'Ananda Mela & Mahaprasad Bhog',
    desc: 'Homemade sweet distribution, Khichuri Bhog, and cultural stalls.',
  },
  {
    time: 'Oct 20 • Ashtami (06:45 PM)',
    title: 'Sandhi Puja & Dhunuchi Naach',
    desc: 'Lighting 108 Diyas, traditional Dhunuchi dance competition accompanied by live Dhak.',
  },
  {
    time: 'Oct 21 • Nabami (08:00 PM)',
    title: 'Grand Cultural Night',
    desc: 'Drama by club youth, Rabindra Sangeet, and family musical chorus.',
  },
  {
    time: 'Oct 22 • Dashami (05:00 PM)',
    title: 'Sindoor Khela & Visarjan',
    desc: 'Shubho Bijoya greetings, Sindoor Khela by club ladies, and emotional immersion procession.',
  },
];

const isValidGmailAddress = (rawEmail: string): boolean =>
  /^[a-z0-9._%+-]+@gmail\.com$/.test(rawEmail.trim().toLowerCase());

const formatDisplayName = (fullName: string, nickname?: string): string => {
  const cleanName = fullName.trim() || 'Durga Bari Member';
  const cleanNick = (nickname || '').trim();
  return cleanNick ? `${cleanName} ( ${cleanNick} )` : cleanName;
};

const inputCls = 'w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95';
const smallInputCls = 'px-2.5 py-1.5 border rounded text-xs bg-white text-stone-900';
const sectionCls = 'relative overflow-hidden rounded-lg p-3.5 border border-amber-300/80 bg-[#FFFDF5]/85';

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <label className="block text-xs font-bold text-stone-800 mb-1">{label}</label>
    {children}
  </div>
);

const DEFAULT_FESTIVAL_PHOTO = '/images/durga_puja.jpg';
const DEFAULT_TOUR_PHOTO = '/images/tour_mountains.jpg';

/** one photo: shows the current picture, a new upload replaces it */
const PhotoPicker: React.FC<{
  label: string;
  src: string;
  onPick: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onReset: () => void;
}> = ({ label, src, onPick, onReset }) => (
  <div>
    <label className="block text-xs font-bold text-stone-800 mb-1">{label}</label>
    <div className="rounded border border-amber-300 bg-white/95 p-2.5 space-y-2.5">
      <div className="w-full max-w-sm aspect-video rounded overflow-hidden bg-stone-100 border border-stone-200 flex items-center justify-center">
        {src ? (
          <img src={src} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="text-xs text-stone-500">No photo yet</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#B8252A] hover:bg-red-800 text-white text-xs font-bold cursor-pointer">
          <Camera className="w-3.5 h-3.5" />
          <span>{src ? 'Change photo' : 'Upload photo'}</span>
          <input type="file" accept="image/*" onChange={onPick} className="hidden" />
        </label>
        <button
          type="button"
          onClick={onReset}
          className="px-3 py-1.5 rounded bg-stone-200 hover:bg-stone-300 text-stone-900 text-xs font-bold cursor-pointer"
        >
          Use default photo
        </button>
      </div>
      <p className="text-[11px] text-stone-500">
        A new photo replaces the old one. Press the Save button below to publish it.
      </p>
    </div>
  </div>
);

type TabId = 'festival' | 'tour' | 'targets' | 'approve';

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  onOpenProfile,
  festival,
  tour,
  targets,
  onRefreshData,
}) => {
  const { user, isAdmin, isApproved, loading, familyStatus, signOut, refreshStatus, requestAgain } =
    useAuth();

  const [loginRole, setLoginRole] = useState<'family' | 'admin'>('family');
  const [activeTab, setActiveTab] = useState<TabId>('festival');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [toastMsg, setToastMsg] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const [approvedFamilyList, setApprovedFamilyList] = useState<FamilyEntry[]>([]);
  const [pendingFamilyList, setPendingFamilyList] = useState<FamilyEntry[]>([]);
  const [newFamilyEntry, setNewFamilyEntry] = useState({ name: '', email: '' });

  const [festForm, setFestForm] = useState<{
    id: string;
    name: string;
    tagline: string;
    date: string;
    target_date: string;
    venue: string;
    description: string;
    schedule: ScheduleItemInput[];
    images: string[];
  }>({
    id: festival?.id || 'next',
    name: festival?.name || 'Maha Durga Puja 2026',
    tagline: festival?.tagline || 'Maa Aschhen... Anandame Katu Amader Dingouli',
    date: festival?.date || 'October 18 – October 22, 2026',
    target_date: festival?.target_date || '2026-10-18T00:00:00',
    venue: festival?.venue || 'Durga Bari Ground, Salt Lake, Kolkata',
    description: festival?.description || '',
    schedule:
      Array.isArray(festival?.schedule) && festival.schedule.length > 0
        ? festival.schedule
        : DEFAULT_SCHEDULE,
    images: festival?.images || ['/images/durga_puja.jpg'],
  });

  const [newScheduleItem, setNewScheduleItem] = useState<ScheduleItemInput>({
    time: '',
    title: '',
    desc: '',
  });

  const [tourForm, setTourForm] = useState<{
    id: string;
    destination: string;
    dates: string;
    budget: string;
    meeting_point: string;
    description: string;
    route_points: RoutePointInput[];
    images: string[];
  }>({
    id: tour?.id || 'next',
    destination: tour?.destination || 'Darjeeling & Kurseong Hills',
    dates: tour?.dates || 'November 12 – November 17, 2026',
    budget: tour?.budget || '₹14,500 / person',
    meeting_point: tour?.meeting_point || 'Sealdah Railway Station Platform 9',
    description: tour?.description || '',
    route_points:
      Array.isArray(tour?.route_points) && tour.route_points.length > 0
        ? tour.route_points
        : DEFAULT_ROUTE_POINTS,
    images: tour?.images || ['/images/tour_mountains.jpg'],
  });

  const [newStation, setNewStation] = useState({ place: '', day: '' });
  const [newTarget, setNewTarget] = useState({ title: '', note: '' });
  const [crop, setCrop] = useState<{ file: File; kind: 'festival' | 'tour' } | null>(null);

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToastMsg(msg);
    setToastType(type);
    setTimeout(() => setToastMsg(''), 4000);
  }, []);

  // Admin-only: load approved + pending lists
  const loadFamilyLists = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [appSnap, reqSnap, profSnap] = await Promise.all([
        getDocs(collection(db, 'family_allowlist')),
        getDocs(collection(db, 'family_requests')),
        getDocs(collection(db, 'user_profiles')).catch(() => null),
      ]);

      const profilesByEmail = new Map<
        string,
        { name?: string; nickname?: string; photoUrl?: string }
      >();
      profSnap?.docs.forEach((d) => {
        const p = d.data();
        const em = String(p.email || '').trim().toLowerCase();
        if (em) profilesByEmail.set(em, { name: p.name, nickname: p.nickname, photoUrl: p.photoUrl });
      });

      const toEntry = (d: any, fallback: FamilyEntry['status']): FamilyEntry => {
        const data = d.data();
        const em = String(data.email || '').trim().toLowerCase();
        const prof = profilesByEmail.get(em);
        return {
          id: d.id,
          name: prof?.name || data.name || '',
          nickname: prof?.nickname ?? data.nickname ?? '',
          email: em,
          photoUrl: prof?.photoUrl || data.photoUrl || '',
          status: data.status || fallback,
        };
      };

      setApprovedFamilyList(appSnap.docs.map((d) => toEntry(d, 'approved')));
      setPendingFamilyList(
        reqSnap.docs.map((d) => toEntry(d, 'pending')).filter((r) => r.status === 'pending')
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not load family lists.', 'error');
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    if (isOpen && isAdmin) loadFamilyLists();
  }, [isOpen, isAdmin, loadFamilyLists]);

  useEffect(() => {
    if (festival) {
      setFestForm((prev) => ({
        ...prev,
        id: festival.id || prev.id || 'next',
        name: festival.name ?? prev.name,
        tagline: festival.tagline ?? prev.tagline,
        date: festival.date ?? prev.date,
        target_date: festival.target_date ?? prev.target_date,
        venue: festival.venue ?? prev.venue,
        description: festival.description ?? prev.description,
        schedule:
          Array.isArray(festival.schedule) && festival.schedule.length > 0
            ? festival.schedule
            : prev.schedule,
        images: festival.images ?? prev.images,
      }));
    }
  }, [festival]);

  useEffect(() => {
    if (tour) {
      setTourForm((prev) => ({
        ...prev,
        id: tour.id || prev.id || 'next',
        destination: tour.destination ?? prev.destination,
        dates: tour.dates ?? prev.dates,
        budget: tour.budget ?? prev.budget,
        meeting_point: tour.meeting_point ?? prev.meeting_point,
        description: tour.description ?? prev.description,
        route_points:
          Array.isArray(tour.route_points) && tour.route_points.length > 0
            ? tour.route_points
            : prev.route_points,
        images: tour.images ?? prev.images,
      }));
    }
  }, [tour]);

  useEffect(() => {
    if (!isOpen || crop) return; // the photo cropper handles its own Escape
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, crop, onClose]);

  if (!isOpen) return null;

  // ---------- Photos (festival / tour) ----------
  const pickPhoto = (kind: 'festival' | 'tour') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please choose an image file.', 'error');
      return;
    }
    setCrop({ file, kind });
  };

  const handleCropDone = (dataUrl: string) => {
    if (!crop) return;
    const kind = crop.kind;
    setCrop(null);
    if (dataUrl.length > 700000) {
      showToast('That photo is too large. Please try another one.', 'error');
      return;
    }
    // images holds exactly one picture, so the old one is gone
    if (kind === 'festival') setFestForm((prev) => ({ ...prev, images: [dataUrl] }));
    else setTourForm((prev) => ({ ...prev, images: [dataUrl] }));
  };

  // ---------- Login ----------
  // Note: the approval request itself is created by AuthContext on first sign-in.
  const handleGmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const trimmedEmail = email.trim().toLowerCase();
    if (!isValidGmailAddress(trimmedEmail)) {
      setAuthError('Only @gmail.com accounts are allowed.');
      return;
    }
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      setPassword('');
    } catch (err: any) {
      setAuthError(err?.message || 'Invalid Gmail credentials');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const signedIn = await signInWithGoogle('Durga Bari');
      const signedInEmail = (signedIn?.email || '').toLowerCase();
      if (signedInEmail && !isValidGmailAddress(signedInEmail)) {
        await signOut();
        setAuthError('Only @gmail.com accounts are allowed.');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Google sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRequestAgain = async () => {
    setAuthLoading(true);
    try {
      await requestAgain();
      showToast('Request sent again!');
    } catch (err: any) {
      showToast(err?.message || 'Could not send the request', 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  // ---------- Family approval (admin) ----------
  const handleAddApprovedFamily = async () => {
    const cleanEmail = newFamilyEntry.email.trim().toLowerCase();
    const cleanName = newFamilyEntry.name.trim();
    if (!cleanName || !isValidGmailAddress(cleanEmail)) {
      showToast('Enter a valid Name and @gmail.com address.', 'error');
      return;
    }
    try {
      const docKey = emailKey(cleanEmail);
      await setDoc(
        doc(db, 'family_allowlist', docKey),
        { name: cleanName, email: cleanEmail, status: 'approved', updatedAt: serverTimestamp() },
        { merge: true }
      );
      await deleteDoc(doc(db, 'family_requests', docKey)).catch(() => null);
      setNewFamilyEntry({ name: '', email: '' });
      showToast('Family member added & approved!');
      await loadFamilyLists();
    } catch (err: any) {
      showToast(err?.message || 'Failed to add family member', 'error');
    }
  };

  const handleApproveRequest = async (item: FamilyEntry) => {
    try {
      const cleanEmail = item.email.trim().toLowerCase();
      const docKey = emailKey(cleanEmail);
      await setDoc(
        doc(db, 'family_allowlist', docKey),
        {
          name: item.name || cleanEmail.split('@')[0],
          nickname: item.nickname || '',
          email: cleanEmail,
          photoUrl: item.photoUrl || '',
          status: 'approved',
          approvedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await deleteDoc(doc(db, 'family_requests', docKey)).catch(() => null);
      showToast(`${formatDisplayName(item.name || cleanEmail, item.nickname)} approved!`);
      await loadFamilyLists();
    } catch (err: any) {
      showToast(err?.message || 'Approval failed', 'error');
    }
  };

  // Marks the request as rejected (instead of deleting it) so the person is not
  // asked to re-apply automatically on their next sign-in.
  const handleRejectRequest = async (item: FamilyEntry) => {
    try {
      const cleanEmail = item.email.trim().toLowerCase();
      const docKey = emailKey(cleanEmail);
      await setDoc(
        doc(db, 'family_requests', docKey),
        {
          name: item.name || cleanEmail.split('@')[0],
          email: cleanEmail,
          status: 'rejected',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await deleteDoc(doc(db, 'family_allowlist', docKey)).catch(() => null);
      showToast(`Removed ${formatDisplayName(item.name || cleanEmail, item.nickname)}`);
      await loadFamilyLists();
    } catch (err: any) {
      showToast(err?.message || 'Could not remove request', 'error');
    }
  };

  // ---------- Festival ----------
  const handleAddScheduleItem = () => {
    if (!newScheduleItem.title.trim()) return;
    setFestForm((prev) => ({
      ...prev,
      schedule: [
        ...prev.schedule,
        {
          time: newScheduleItem.time.trim() || 'Scheduled Time',
          title: newScheduleItem.title.trim(),
          desc: newScheduleItem.desc.trim(),
        },
      ],
    }));
    setNewScheduleItem({ time: '', title: '', desc: '' });
  };

  const handleUpdateScheduleItem = (
    index: number,
    field: 'time' | 'title' | 'desc',
    value: string
  ) => {
    setFestForm((prev) => ({
      ...prev,
      schedule: prev.schedule.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  };

  const handleRemoveScheduleItem = (index: number) => {
    setFestForm((prev) => ({ ...prev, schedule: prev.schedule.filter((_, i) => i !== index) }));
  };

  const handleSaveFestival = async () => {
    try {
      const docId = String(festForm.id || 'next');
      const cleanedSchedule = festForm.schedule.filter((item) => item.title.trim().length > 0);
      await setDoc(
        doc(db, 'festivals', docId),
        { ...festForm, id: docId, schedule: cleanedSchedule, updatedAt: serverTimestamp() },
        { merge: true }
      );
      showToast('Next Festival & Utsav er Somoy Suchi updated!');
      onRefreshData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update festival details', 'error');
    }
  };

  // ---------- Tour ----------
  const handleAddStation = () => {
    if (!newStation.place.trim()) return;
    setTourForm((prev) => ({
      ...prev,
      route_points: [
        ...prev.route_points,
        {
          place: newStation.place.trim(),
          day: newStation.day.trim() || `Stop ${prev.route_points.length + 1}`,
        },
      ],
    }));
    setNewStation({ place: '', day: '' });
  };

  const handleUpdateStation = (index: number, field: 'place' | 'day', value: string) => {
    setTourForm((prev) => ({
      ...prev,
      route_points: prev.route_points.map((pt, i) => (i === index ? { ...pt, [field]: value } : pt)),
    }));
  };

  const handleRemoveStation = (index: number) => {
    setTourForm((prev) => ({
      ...prev,
      route_points: prev.route_points.filter((_, i) => i !== index),
    }));
  };

  const handleSaveTour = async () => {
    try {
      const docId = String(tourForm.id || 'next');
      const cleanedStations = tourForm.route_points.filter((pt) => pt.place.trim().length > 0);
      await setDoc(
        doc(db, 'tours', docId),
        { ...tourForm, id: docId, route_points: cleanedStations, updatedAt: serverTimestamp() },
        { merge: true }
      );
      showToast('Next Tour updated!');
      onRefreshData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update tour details', 'error');
    }
  };

  // ---------- Targets ----------
  const handleAddTarget = async () => {
    if (!newTarget.title.trim()) return;
    try {
      await addDoc(collection(db, 'targets'), {
        title: newTarget.title.trim(),
        note: newTarget.note.trim(),
        done: false,
        createdAt: serverTimestamp(),
      });
      showToast('New target goal added!');
      setNewTarget({ title: '', note: '' });
      onRefreshData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to add target', 'error');
    }
  };

  const handleDeleteTarget = async (id: string | number) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'targets', String(id)));
      showToast('Target removed');
      onRefreshData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete target', 'error');
    }
  };

  const tabs: { id: TabId; label: string }[] = [
    { id: 'festival', label: 'Next Festival' },
    { id: 'tour', label: 'Next Tour' },
    { id: 'targets', label: 'Targets' },
    { id: 'approve', label: 'Approve' },
  ];

  const waitingTitle =
    familyStatus === 'approved'
      ? 'Family Member Approved'
      : familyStatus === 'rejected'
      ? 'Request Not Approved'
      : 'Waiting for Admin Approval';

  const waitingText =
    familyStatus === 'approved'
      ? ' You are approved. You can open your profile now.'
      : familyStatus === 'rejected'
      ? ' The Admin did not approve your request this time. You can send it again.'
      : ' Your request has been sent. Please wait until the Admin approves it.';

  return (
    <>
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-[#FFFDF5] w-full max-w-3xl max-h-[90vh] rounded-xl border-4 border-[#B8252A] shadow-2xl overflow-hidden flex flex-col"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: "url('/images/durga_puja.jpg')" }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 bg-[#FFFDF5]/55" />

        {/* Header */}
        <div className="relative z-20 bg-[#B8252A] text-white px-5 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-bold font-serif-title text-lg sm:text-xl">
            <Lock className="w-5 h-5 text-amber-300" />
            <span>Durga Bari Portal</span>
            {isAdmin && (
              <span className="hidden sm:inline-block px-2.5 py-0.5 bg-emerald-600 text-white text-[11px] rounded-full font-sans">
                Admin Active
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <>
                {onOpenProfile && isApproved && (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="px-3 py-1 bg-white/15 hover:bg-white/25 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <UserCircle className="w-3.5 h-3.5" />
                    <span>My Profile</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="px-3 py-1 bg-white/15 hover:bg-white/25 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close portal"
              className="p-1 hover:bg-white/20 rounded-full cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {toastMsg && (
          <div
            className={`relative z-20 px-5 py-2 text-xs font-bold shrink-0 ${
              toastType === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-700 text-white'
            }`}
          >
            {toastMsg}
          </div>
        )}

        <div className="relative z-10 p-4 sm:p-5 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 text-center text-sm font-bold text-stone-700">
              Checking authorization...
            </div>
          ) : !user ? (
            /* ---------- Login ---------- */
            <div className={`${sectionCls} max-w-md mx-auto my-1`}>
              <div className="grid grid-cols-2 border-b-2 border-stone-200 mb-4">
                {(['family', 'admin'] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      setLoginRole(role);
                      setAuthError('');
                    }}
                    className={`py-2.5 text-sm font-bold flex items-center justify-center gap-1.5 border-b-2 -mb-[2px] transition-colors cursor-pointer ${
                      loginRole === role
                        ? 'border-[#991B1B] text-[#991B1B]'
                        : 'border-transparent text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {role === 'family' ? <Users className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    <span>{role === 'family' ? 'Family' : 'Admin'}</span>
                  </button>
                ))}
              </div>

              <div className="text-center mb-3">
                <h3 className="text-lg font-serif-title font-bold text-stone-900">
                  {loginRole === 'family' ? 'Family Sign In' : 'Admin Sign In'}
                </h3>
                <p className="text-xs text-stone-600 font-semibold">
                  {loginRole === 'family'
                    ? 'Sign in with Google or Gmail — your request goes to the Admin for approval. You can set your name in My Profile.'
                    : 'Google or @gmail.com account only'}
                </p>
              </div>

              {authError && (
                <div className="bg-red-50 border border-red-300 text-red-900 p-2.5 rounded text-xs font-bold mb-3">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={authLoading}
                className="w-full py-2.5 bg-white border-2 border-stone-300 hover:border-[#991B1B] text-stone-900 font-bold rounded shadow-sm transition-colors text-xs mb-3 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span>Continue with Google</span>
              </button>

              <div className="relative my-3 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-stone-300"></div>
                </div>
                <span className="relative bg-[#FFFDF5] px-2.5 text-[11px] text-stone-600 font-bold">
                  OR SIGN IN WITH GMAIL
                </span>
              </div>

              <form onSubmit={handleGmailAuth} className="space-y-3">
                <Field label="Gmail Address *">
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="w-full px-3 py-2 pr-9 border rounded bg-white text-stone-900 text-xs focus:ring-2 focus:ring-[#991B1B] focus:border-[#991B1B]"
                    />
                    <Mail className="w-4 h-4 text-stone-400 absolute right-2.5 top-2.5" />
                  </div>
                </Field>
                <Field label="Password *">
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 border rounded bg-white text-stone-900 text-xs focus:ring-2 focus:ring-[#991B1B] focus:border-[#991B1B]"
                  />
                </Field>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 bg-[#991B1B] text-white font-bold rounded shadow hover:bg-red-900 transition-colors text-xs cursor-pointer disabled:opacity-60"
                >
                  {authLoading
                    ? 'Signing in...'
                    : loginRole === 'family'
                    ? 'Login as Family'
                    : 'Login as Admin'}
                </button>
              </form>
            </div>
          ) : !isAdmin ? (
            /* ---------- Signed in, not admin ---------- */
            <div className={`${sectionCls} max-w-md mx-auto my-4 text-center`}>
              <div className="py-5 space-y-3">
                <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center mx-auto">
                  {familyStatus === 'rejected' ? (
                    <ShieldAlert className="w-5 h-5 text-red-700" />
                  ) : (
                    <Users className="w-5 h-5" />
                  )}
                </div>
                <h3 className="text-lg font-serif-title font-bold text-stone-900">{waitingTitle}</h3>
                <p className="text-xs text-stone-700 font-semibold">
                  Signed in as <span className="font-bold text-stone-900">{user.email}</span>.
                  {waitingText}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {familyStatus === 'approved' && onOpenProfile && (
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="px-3.5 py-1.5 bg-amber-700 text-white font-bold text-xs rounded shadow hover:bg-amber-800 cursor-pointer"
                    >
                      My Profile
                    </button>
                  )}
                  {familyStatus === 'pending' && (
                    <button
                      type="button"
                      onClick={refreshStatus}
                      className="px-3.5 py-1.5 bg-white border border-amber-300 text-stone-900 font-bold text-xs rounded shadow-sm hover:bg-amber-50 cursor-pointer"
                    >
                      Check again
                    </button>
                  )}
                  {familyStatus === 'rejected' && (
                    <button
                      type="button"
                      onClick={handleRequestAgain}
                      disabled={authLoading}
                      className="px-3.5 py-1.5 bg-emerald-700 text-white font-bold text-xs rounded shadow hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
                    >
                      {authLoading ? 'Sending...' : 'Request again'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => signOut()}
                    className="px-4 py-1.5 bg-[#991B1B] text-white font-bold text-xs rounded shadow hover:bg-red-900 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ---------- Admin panel ---------- */
            <div>
              <div className="flex border-b border-amber-300/80 gap-1.5 overflow-x-auto pb-2 mb-4">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id === 'approve') loadFamilyLists();
                    }}
                    className={`px-3.5 py-1.5 rounded font-bold text-xs transition-all whitespace-nowrap cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-[#B8252A] text-white shadow'
                        : 'bg-amber-100/90 text-stone-800 hover:bg-amber-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'approve' && (
                <div className={`${sectionCls} space-y-4`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-stone-900 text-base">
                      Family Member Approval & Gmail Allowlist
                    </h3>
                    <button
                      type="button"
                      onClick={loadFamilyLists}
                      className="px-2.5 py-1 bg-white border border-amber-300 rounded text-xs font-bold text-stone-800 hover:bg-amber-50 flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <div className="bg-amber-50/95 p-3 rounded-lg border border-amber-300 space-y-2">
                    <h4 className="font-bold text-xs text-amber-950 uppercase">
                      Add Family Member (Name + Gmail)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="Family Member Name"
                        value={newFamilyEntry.name}
                        onChange={(e) => setNewFamilyEntry({ ...newFamilyEntry, name: e.target.value })}
                        className={`sm:col-span-5 ${smallInputCls}`}
                      />
                      <input
                        type="email"
                        placeholder="member@gmail.com"
                        value={newFamilyEntry.email}
                        onChange={(e) => setNewFamilyEntry({ ...newFamilyEntry, email: e.target.value })}
                        className={`sm:col-span-5 ${smallInputCls}`}
                      />
                      <button
                        type="button"
                        onClick={handleAddApprovedFamily}
                        className="sm:col-span-2 px-2.5 py-1.5 bg-[#B8252A] text-white font-bold text-xs rounded hover:bg-red-800 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-bold text-xs text-stone-900 uppercase">
                      Pending Family Login Requests ({pendingFamilyList.length})
                    </h4>
                    {pendingFamilyList.length === 0 ? (
                      <div className="p-2.5 bg-white/90 rounded border border-stone-200 text-xs text-stone-600">
                        No pending family login requests right now.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {pendingFamilyList.map((req) => (
                          <div
                            key={req.id}
                            className="flex items-center justify-between p-2.5 bg-white/95 rounded border border-amber-300"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {req.photoUrl && (
                                <img
                                  src={req.photoUrl}
                                  alt={req.name}
                                  className="w-8 h-8 rounded-full object-cover"
                                />
                              )}
                              <div className="min-w-0">
                                <span className="font-bold text-xs text-stone-900 block truncate">
                                  {formatDisplayName(req.name || 'Family Member', req.nickname)}
                                </span>
                                <span className="text-[11px] text-stone-600 break-all">{req.email}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleApproveRequest(req)}
                                title="Approve into Family"
                                aria-label={`Approve ${req.name || req.email}`}
                                className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectRequest(req)}
                                title="Reject"
                                aria-label={`Reject ${req.name || req.email}`}
                                className="p-1.5 bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-bold text-xs text-stone-900 uppercase">
                      Approved Family Members ({approvedFamilyList.length})
                    </h4>
                    {approvedFamilyList.length === 0 ? (
                      <div className="p-2.5 bg-white/90 rounded border border-stone-200 text-xs text-stone-600">
                        No approved family accounts listed yet.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {approvedFamilyList.map((fam) => (
                          <div
                            key={fam.id}
                            className="flex items-center justify-between p-2 bg-white/95 rounded border border-stone-200"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {fam.photoUrl && (
                                <img
                                  src={fam.photoUrl}
                                  alt={fam.name}
                                  className="w-8 h-8 rounded-full object-cover"
                                />
                              )}
                              <div className="min-w-0">
                                <span className="font-bold text-xs text-stone-900 block truncate">
                                  {formatDisplayName(fam.name, fam.nickname)}
                                </span>
                                <span className="text-[11px] text-stone-600 break-all">{fam.email}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRejectRequest(fam)}
                              title="Remove Family Member"
                              className="p-1 text-red-700 hover:text-red-900 cursor-pointer shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'festival' && (
                <div className={`${sectionCls} space-y-3`}>
                  <h3 className="font-bold text-stone-900 text-base">
                    Edit Next Festival (Durga Puja / Dol / Kali)
                  </h3>
                  <Field label="Festival Name">
                    <input
                      type="text"
                      value={festForm.name}
                      onChange={(e) => setFestForm({ ...festForm, name: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Tagline">
                    <input
                      type="text"
                      value={festForm.tagline}
                      onChange={(e) => setFestForm({ ...festForm, tagline: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Dates Display">
                      <input
                        type="text"
                        value={festForm.date}
                        onChange={(e) => setFestForm({ ...festForm, date: e.target.value })}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Venue">
                      <input
                        type="text"
                        value={festForm.venue}
                        onChange={(e) => setFestForm({ ...festForm, venue: e.target.value })}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <Field label="Description">
                    <textarea
                      rows={2}
                      value={festForm.description}
                      onChange={(e) => setFestForm({ ...festForm, description: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <PhotoPicker
                    label="Festival Photo"
                    src={festForm.images?.[0] || ''}
                    onPick={pickPhoto('festival')}
                    onReset={() => setFestForm({ ...festForm, images: [DEFAULT_FESTIVAL_PHOTO] })}
                  />

                  <div className="bg-amber-50/90 p-3 rounded-lg border border-amber-300 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-amber-950 uppercase tracking-wider">
                        Utsav er Somoy Suchi (উৎসবের সময়সূচী)
                      </h4>
                      <span className="text-[11px] font-semibold text-amber-800">
                        {festForm.schedule.length} events
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="Time / Day (e.g., Oct 20 • Ashtami)"
                        value={newScheduleItem.time}
                        onChange={(e) => setNewScheduleItem({ ...newScheduleItem, time: e.target.value })}
                        className={`sm:col-span-4 ${smallInputCls}`}
                      />
                      <input
                        type="text"
                        placeholder="Event Title (e.g., Sandhi Puja)"
                        value={newScheduleItem.title}
                        onChange={(e) => setNewScheduleItem({ ...newScheduleItem, title: e.target.value })}
                        className={`sm:col-span-3 ${smallInputCls}`}
                      />
                      <input
                        type="text"
                        placeholder="Short description..."
                        value={newScheduleItem.desc}
                        onChange={(e) => setNewScheduleItem({ ...newScheduleItem, desc: e.target.value })}
                        className={`sm:col-span-3 ${smallInputCls}`}
                      />
                      <button
                        type="button"
                        onClick={handleAddScheduleItem}
                        className="sm:col-span-2 px-2.5 py-1.5 bg-[#B8252A] text-white font-bold text-xs rounded hover:bg-red-800 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {festForm.schedule.map((item, idx) => (
                        <div
                          key={idx}
                          className="bg-white/95 p-2 rounded border border-amber-200 space-y-1.5"
                        >
                          <div className="grid grid-cols-12 gap-1.5 items-center">
                            <span className="col-span-1 text-[11px] font-bold text-[#B8252A] text-center">
                              #{idx + 1}
                            </span>
                            <input
                              type="text"
                              value={item.time}
                              onChange={(e) => handleUpdateScheduleItem(idx, 'time', e.target.value)}
                              placeholder="Time / Day"
                              className="col-span-5 px-2 py-1 border rounded text-xs text-stone-900 bg-white"
                            />
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) => handleUpdateScheduleItem(idx, 'title', e.target.value)}
                              placeholder="Event title"
                              className="col-span-5 px-2 py-1 border rounded text-xs text-stone-900 bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveScheduleItem(idx)}
                              className="col-span-1 text-red-700 hover:text-red-900 flex items-center justify-center p-1 cursor-pointer"
                              title="Remove schedule item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={item.desc}
                            onChange={(e) => handleUpdateScheduleItem(idx, 'desc', e.target.value)}
                            placeholder="Event description..."
                            className="w-full px-2 py-1 border rounded text-xs text-stone-900 bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveFestival}
                    className="px-5 py-2 bg-[#B8252A] text-white font-bold text-xs rounded shadow hover:bg-red-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Festival Details</span>
                  </button>
                </div>
              )}

              {activeTab === 'tour' && (
                <div className={`${sectionCls} space-y-3`}>
                  <h3 className="font-bold text-stone-900 text-base">Edit Next Group Tour</h3>
                  <Field label="Destination">
                    <input
                      type="text"
                      value={tourForm.destination}
                      onChange={(e) => setTourForm({ ...tourForm, destination: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Dates">
                      <input
                        type="text"
                        value={tourForm.dates}
                        onChange={(e) => setTourForm({ ...tourForm, dates: e.target.value })}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Budget Per Person">
                      <input
                        type="text"
                        value={tourForm.budget}
                        onChange={(e) => setTourForm({ ...tourForm, budget: e.target.value })}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <Field label="Meeting Point">
                    <input
                      type="text"
                      value={tourForm.meeting_point}
                      onChange={(e) => setTourForm({ ...tourForm, meeting_point: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Description">
                    <textarea
                      rows={2}
                      value={tourForm.description}
                      onChange={(e) => setTourForm({ ...tourForm, description: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <PhotoPicker
                    label="Tour Photo"
                    src={tourForm.images?.[0] || ''}
                    onPick={pickPhoto('tour')}
                    onReset={() => setTourForm({ ...tourForm, images: [DEFAULT_TOUR_PHOTO] })}
                  />

                  <div className="bg-amber-50/90 p-3 rounded-lg border border-amber-300 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-amber-950 uppercase tracking-wider">
                        Journey Route Stations
                      </h4>
                      <span className="text-[11px] font-semibold text-amber-800">
                        {tourForm.route_points.length} stops
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="Station / Place (e.g., Puri Beach)"
                        value={newStation.place}
                        onChange={(e) => setNewStation({ ...newStation, place: e.target.value })}
                        className={`sm:col-span-6 ${smallInputCls}`}
                      />
                      <input
                        type="text"
                        placeholder="Day / Note (e.g., Day 2 Morning)"
                        value={newStation.day}
                        onChange={(e) => setNewStation({ ...newStation, day: e.target.value })}
                        className={`sm:col-span-4 ${smallInputCls}`}
                      />
                      <button
                        type="button"
                        onClick={handleAddStation}
                        className="sm:col-span-2 px-2.5 py-1.5 bg-amber-800 text-white font-bold text-xs rounded hover:bg-amber-900 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {tourForm.route_points.map((pt, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-12 gap-1.5 items-center bg-white/95 p-1.5 rounded border border-amber-200"
                        >
                          <span className="col-span-1 text-[11px] font-bold text-amber-900 text-center">
                            #{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={pt.place}
                            onChange={(e) => handleUpdateStation(idx, 'place', e.target.value)}
                            placeholder="Station name"
                            className="col-span-5 px-2 py-1 border rounded text-xs text-stone-900 bg-white"
                          />
                          <input
                            type="text"
                            value={pt.day}
                            onChange={(e) => handleUpdateStation(idx, 'day', e.target.value)}
                            placeholder="Day / timing"
                            className="col-span-5 px-2 py-1 border rounded text-xs text-stone-900 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveStation(idx)}
                            className="col-span-1 text-red-700 hover:text-red-900 flex items-center justify-center p-1 cursor-pointer"
                            title="Remove station"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveTour}
                    className="px-5 py-2 bg-amber-800 text-white font-bold text-xs rounded shadow hover:bg-amber-900 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Tour Details</span>
                  </button>
                </div>
              )}

              {activeTab === 'targets' && (
                <div className={`${sectionCls} space-y-4`}>
                  <h3 className="font-bold text-stone-900 text-base">Manage Diary Preparation Targets</h3>
                  <div className="bg-purple-50/90 p-3 rounded border border-purple-200 space-y-2.5">
                    <h4 className="font-bold text-xs text-purple-900 uppercase">Add Target Item</h4>
                    <input
                      type="text"
                      placeholder="Target Title..."
                      value={newTarget.title}
                      onChange={(e) => setNewTarget({ ...newTarget, title: e.target.value })}
                      className={inputCls}
                    />
                    <input
                      type="text"
                      placeholder="Optional Note..."
                      value={newTarget.note}
                      onChange={(e) => setNewTarget({ ...newTarget, note: e.target.value })}
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={handleAddTarget}
                      className="px-4 py-1.5 bg-purple-900 text-white font-bold text-xs rounded shadow hover:bg-purple-950 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Target</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {targets.map((tgt) => (
                      <div
                        key={tgt.id}
                        className="flex items-center justify-between p-2.5 bg-white/95 rounded border border-stone-200"
                      >
                        <div>
                          <span
                            className={`font-bold text-xs ${
                              tgt.done ? 'line-through text-stone-400' : 'text-stone-900'
                            }`}
                          >
                            {tgt.title}
                          </span>
                          {tgt.note && (
                            <span className="text-[11px] text-stone-500 block">{tgt.note}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTarget(tgt.id)}
                          className="text-red-700 hover:text-red-900 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
    {crop && (
      <ImageCropper
        file={crop.file}
        aspect={16 / 9}
        outWidth={1000}
        outHeight={563}
        quality={0.78}
        title={crop.kind === 'festival' ? 'Crop festival photo' : 'Crop tour photo'}
        onCancel={() => setCrop(null)}
        onDone={handleCropDone}
      />
    )}
    </>
  );
};

import React, { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase'; // adjust path to your Firebase db instance
import { AboutSettings } from './AboutSection';

interface AdminAboutEditorProps {
  isAdmin: boolean;
  onSaved?: (updated: AboutSettings) => void;
}

export const AdminAboutEditor: React.FC<AdminAboutEditorProps> = ({ isAdmin, onSaved }) => {
  const [form, setForm] = useState<AboutSettings>({
    about_story: '',
    stats: {
      years_together: 8,
      active_members: 64,
      pujas_celebrated: 24,
      tours_completed: 7,
    },
    social_links: {
      whatsapp: '',
      youtube: '',
      email: '',
      facebook: '',
      instagram: '',
    },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const loadAboutSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'about'));
        if (snap.exists()) {
          const data = snap.data() as AboutSettings;
          setForm((prev) => ({
            about_story: data.about_story ?? prev.about_story,
            stats: { ...prev.stats, ...(data.stats || {}) },
            social_links: { ...prev.social_links, ...(data.social_links || {}) },
          }));
        }
      } catch (err) {
        console.error('Failed to load about settings:', err);
      } finally {
        setLoading(false);
      }
    };

    loadAboutSettings();
  }, []);

  if (!isAdmin) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    try {
      await setDoc(doc(db, 'settings', 'about'), form, { merge: true });
      setStatus('About section updated!');
      onSaved?.(form);
    } catch (err: any) {
      setStatus(err?.message || 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-stone-600">Loading About editor...</p>;

  return (
    <form onSubmit={handleSave} className="space-y-4 bg-white p-6 rounded-xl border border-stone-200 shadow-sm">
      <h3 className="text-lg font-bold text-stone-900">Edit About Section</h3>

      <div>
        <label className="block text-xs font-bold uppercase text-stone-600 mb-1">About Story</label>
        <textarea
          rows={5}
          value={form.about_story || ''}
          onChange={(e) => setForm({ ...form, about_story: e.target.value })}
          className="w-full rounded-lg border border-stone-300 p-2.5 text-sm"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Years Together</label>
          <input
            type="number"
            value={form.stats?.years_together ?? 0}
            onChange={(e) =>
              setForm({
                ...form,
                stats: { ...form.stats, years_together: Number(e.target.value) },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Family Members</label>
          <input
            type="number"
            value={form.stats?.active_members ?? 0}
            onChange={(e) =>
              setForm({
                ...form,
                stats: { ...form.stats, active_members: Number(e.target.value) },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Pujas Organised</label>
          <input
            type="number"
            value={form.stats?.pujas_celebrated ?? 0}
            onChange={(e) =>
              setForm({
                ...form,
                stats: { ...form.stats, pujas_celebrated: Number(e.target.value) },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Tours Made</label>
          <input
            type="number"
            value={form.stats?.tours_completed ?? 0}
            onChange={(e) =>
              setForm({
                ...form,
                stats: { ...form.stats, tours_completed: Number(e.target.value) },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">WhatsApp Link</label>
          <input
            type="url"
            placeholder="https://chat.whatsapp.com/..."
            value={form.social_links?.whatsapp || ''}
            onChange={(e) =>
              setForm({
                ...form,
                social_links: { ...form.social_links, whatsapp: e.target.value },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">YouTube Link</label>
          <input
            type="url"
            placeholder="https://youtube.com/@..."
            value={form.social_links?.youtube || ''}
            onChange={(e) =>
              setForm({
                ...form,
                social_links: { ...form.social_links, youtube: e.target.value },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Email Address</label>
          <input
            type="email"
            placeholder="family@durgabari.org"
            value={form.social_links?.email || ''}
            onChange={(e) =>
              setForm({
                ...form,
                social_links: { ...form.social_links, email: e.target.value },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-bold hover:bg-stone-800 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save About Settings'}
        </button>
        {status && <span className="text-xs font-medium text-emerald-700">{status}</span>}
      </div>
    </form>
  );
};
