import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { signInWithGoogle } from '../lib/googleAuth';
import {
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  collection,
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
} from 'lucide-react';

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

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  festival: any;
  tour: any;
  albums: any[];
  members: any[];
  targets: any[];
  settings: any;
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

const isValidGmailAddress = (rawEmail: string): boolean => {
  const normalized = rawEmail.trim().toLowerCase();
  return /^[a-z0-9._%+-]+@gmail\.com$/.test(normalized);
};

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  festival,
  tour,
  albums,
  members,
  targets,
  settings,
  onRefreshData,
}) => {
  const { user, isAdmin, loading, signOut } = useAuth();

  const [loginRole, setLoginRole] = useState<'family' | 'admin'>('admin');
  const [familyAccessGranted, setFamilyAccessGranted] = useState(false);

  const [activeTab, setActiveTab] = useState<
    'festival' | 'tour' | 'albums' | 'members' | 'targets' | 'settings'
  >('festival');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [toastMsg, setToastMsg] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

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

  const [newMember, setNewMember] = useState({
    name: '',
    role: '',
    quote: '',
    photo_url: '/images/member1.jpg',
  });

  const [newTarget, setNewTarget] = useState({ title: '', note: '' });

  const [settingsForm, setSettingsForm] = useState({
    about_story: settings?.about_story || '',
    stats: settings?.stats || {
      years_together: 8,
      active_members: 64,
      pujas_celebrated: 24,
      tours_completed: 7,
    },
    social_links: settings?.social_links || {
      youtube: '',
      whatsapp: '',
      email: '',
      facebook: '',
      instagram: '',
    },
  });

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
    if (settings) {
      setSettingsForm((prev) => ({
        about_story: settings.about_story ?? prev.about_story,
        stats: settings.stats ?? prev.stats,
        social_links: settings.social_links ?? prev.social_links,
      }));
    }
  }, [settings]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMsg(msg);
    setToastType(type);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const handleGmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const trimmedEmail = email.trim().toLowerCase();

    if (!isValidGmailAddress(trimmedEmail)) {
      setAuthError('Only @gmail.com Google accounts are allowed.');
      return;
    }

    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      if (loginRole === 'family') {
        localStorage.setItem('durgabari_login_mode', 'family');
        setFamilyAccessGranted(true);
        showToast('Signed in with Gmail for Family access!');
        onClose();
      } else {
        localStorage.setItem('durgabari_login_mode', 'admin');
        showToast('Signed in! Opening admin panel...');
        setActiveTab('festival');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Invalid Gmail credentials');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const result: any = await signInWithGoogle('Durga Bari');
      const signedInEmail = result?.user?.email || '';
      if (signedInEmail && !isValidGmailAddress(signedInEmail)) {
        await signOut();
        setAuthError('Only @gmail.com accounts are allowed.');
        return;
      }

      if (loginRole === 'family') {
        localStorage.setItem('durgabari_login_mode', 'family');
        setFamilyAccessGranted(true);
        showToast('Signed in with Google for Family access!');
        onClose();
      } else {
        localStorage.setItem('durgabari_login_mode', 'admin');
        setActiveTab('festival');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Google sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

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
      schedule: prev.schedule.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleRemoveScheduleItem = (index: number) => {
    setFestForm((prev) => ({
      ...prev,
      schedule: prev.schedule.filter((_, i) => i !== index),
    }));
  };

  const handleSaveFestival = async () => {
    try {
      const docId = String(festForm.id || 'next');
      const cleanedSchedule = festForm.schedule.filter((item) => item.title.trim().length > 0);
      await setDoc(
        doc(db, 'festivals', docId),
        {
          ...festForm,
          id: docId,
          schedule: cleanedSchedule,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Next Festival & Utsav er Somoy Suchi updated!');
      onRefreshData();
    } catch (err: any) {
      showToast(err.message || 'Failed to update festival details', 'error');
    }
  };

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
      route_points: prev.route_points.map((pt, i) =>
        i === index ? { ...pt, [field]: value } : pt
      ),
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
        {
          ...tourForm,
          id: docId,
          route_points: cleanedStations,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Next Tour updated!');
      onRefreshData();
    } catch (err: any) {
      showToast(err.message || 'Failed to update tour details', 'error');
    }
  };

  const handleAddMember = async () => {
    if (!newMember.name.trim()) return;
    try {
      await addDoc(collection(db, 'members'), {
        name: newMember.name.trim(),
        role: newMember.role.trim(),
        quote: newMember.quote.trim(),
        photo_url: newMember.photo_url.trim() || '/images/member1.jpg',
        createdAt: serverTimestamp(),
      });
      showToast('New member added!');
      setNewMember({ name: '', role: '', quote: '', photo_url: '/images/member1.jpg' });
      onRefreshData();
    } catch (err: any) {
      showToast(err.message || 'Failed to add member', 'error');
    }
  };

  const handleDeleteMember = async (id: string | number) => {
    if (!confirm('Are you sure you want to delete this member?')) return;
    try {
      await deleteDoc(doc(db, 'members', String(id)));
      showToast('Member removed');
      onRefreshData();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete member', 'error');
    }
  };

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
      showToast(err.message || 'Failed to add target', 'error');
    }
  };

  const handleDeleteTarget = async (id: string | number) => {
    try {
      await deleteDoc(doc(db, 'targets', String(id)));
      showToast('Target removed');
      onRefreshData();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete target', 'error');
    }
  };

  const handleSaveSettings = async () => {
    try {
      await setDoc(
        doc(db, 'settings', 'site'),
        {
          ...settingsForm,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Settings saved!');
      onRefreshData();
    } catch (err: any) {
      showToast(err.message || 'Failed to save settings', 'error');
    }
  };

  const sectionBackdropClass =
    'relative overflow-hidden rounded-lg p-3.5 border border-amber-300/80 bg-[#FFFDF5]/85';

  const renderDurgaWatermark = () => (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center opacity-25"
        style={{ backgroundImage: "url('/images/durga_puja.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[#FFFDF5]/55"
      />
    </>
  );

  return (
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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[#FFFDF5]/55"
        />

        <div className="relative z-20 bg-[#B8252A] text-white px-5 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-bold font-serif-title text-lg sm:text-xl">
            <Lock className="w-5 h-5 text-amber-300" />
            <span>Durga Bari Portal</span>
            {isAdmin && (
              <span className="hidden sm:inline-block px-2.5 py-0.5 bg-emerald-600 text-white text-[11px] rounded-full font-sans">
                Admin Active
              </span>
            )}
            {!isAdmin && familyAccessGranted && user && (
              <span className="hidden sm:inline-block px-2.5 py-0.5 bg-amber-600 text-white text-[11px] rounded-full font-sans">
                Family Member
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <button
                onClick={async () => {
                  setFamilyAccessGranted(false);
                  localStorage.removeItem('durgabari_login_mode');
                  await signOut();
                }}
                className="px-3 py-1 bg-white/15 hover:bg-white/25 rounded text-xs font-bold flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close portal"
              className="p-1 hover:bg-white/20 rounded-full"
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
            <span>{toastMsg}</span>
          </div>
        )}

        <div className="relative z-10 p-4 sm:p-5 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 text-center text-sm font-bold text-stone-700">
              Checking authorization...
            </div>
          ) : !user ? (
            <div className={`${sectionBackdropClass} max-w-md mx-auto my-1`}>
              {renderDurgaWatermark()}
              <div className="relative z-10">
                {/* Two Split Mode Tabs: Family & Admin */}
                <div className="grid grid-cols-2 border-b-2 border-stone-200 mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('family');
                      setAuthError('');
                    }}
                    className={`py-2.5 text-sm font-bold flex items-center justify-center gap-1.5 border-b-2 -mb-[2px] transition-colors ${
                      loginRole === 'family'
                        ? 'border-[#991B1B] text-[#991B1B]'
                        : 'border-transparent text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Family</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('admin');
                      setAuthError('');
                    }}
                    className={`py-2.5 text-sm font-bold flex items-center justify-center gap-1.5 border-b-2 -mb-[2px] transition-colors ${
                      loginRole === 'admin'
                        ? 'border-[#991B1B] text-[#991B1B]'
                        : 'border-transparent text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Lock className="w-4 h-4" />
                    <span>Admin</span>
                  </button>
                </div>

                <div className="text-center mb-3">
                  <h3 className="text-lg font-serif-title font-bold text-stone-900">
                    {loginRole === 'family' ? 'Family Sign In' : 'Admin Sign In'}
                  </h3>
                  <p className="text-xs text-stone-600 font-semibold">
                    Google or @gmail.com account only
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
                  className="w-full py-2.5 bg-white border-2 border-stone-300 hover:border-[#991B1B] text-stone-900 font-bold rounded shadow-sm transition-colors text-xs mb-3 flex items-center justify-center gap-2"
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
                  <div>
                    <label className="block text-xs font-bold text-stone-800 mb-1">
                      Gmail Address *
                    </label>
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
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-800 mb-1">
                      Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 border rounded bg-white text-stone-900 text-xs focus:ring-2 focus:ring-[#991B1B] focus:border-[#991B1B]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 bg-[#991B1B] text-white font-bold rounded shadow hover:bg-red-900 transition-colors text-xs"
                  >
                    {authLoading
                      ? 'Signing in...'
                      : loginRole === 'family'
                      ? 'Login as Family'
                      : 'Login as Admin'}
                  </button>
                </form>
              </div>
            </div>
          ) : !isAdmin ? (
            <div className={`${sectionBackdropClass} max-w-md mx-auto my-4 text-center`}>
              {renderDurgaWatermark()}
              <div className="relative z-10 py-6 space-y-3">
                <div className="w-11 h-11 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-serif-title font-bold text-stone-900">
                  {familyAccessGranted ? 'Family Account Signed In' : 'Admin Access Required'}
                </h3>
                <p className="text-xs text-stone-700 font-semibold">
                  Signed in as <span className="font-bold text-stone-900">{user.email}</span>.
                  {familyAccessGranted
                    ? ' You can browse Durga Bari memories, schedule, and wish wall.'
                    : ' This Gmail account is not on the authorized Durga Bari admin list.'}
                </p>
                <button
                  onClick={async () => {
                    setFamilyAccessGranted(false);
                    localStorage.removeItem('durgabari_login_mode');
                    await signOut();
                  }}
                  className="px-4 py-1.5 bg-[#991B1B] text-white font-bold text-xs rounded shadow hover:bg-red-900"
                >
                  Sign Out & Switch Gmail Account
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex border-b border-amber-300/80 gap-1.5 overflow-x-auto pb-2 mb-4">
                {[
                  { id: 'festival', label: 'Next Festival' },
                  { id: 'tour', label: 'Next Tour' },
                  { id: 'members', label: 'Community' },
                  { id: 'targets', label: 'Targets' },
                  { id: 'settings', label: 'Settings & Stats' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-3.5 py-1.5 rounded font-bold text-xs transition-all whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-[#B8252A] text-white shadow'
                        : 'bg-amber-100/90 text-stone-800 hover:bg-amber-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'festival' && (
                <div className={sectionBackdropClass}>
                  {renderDurgaWatermark()}
                  <div className="relative z-10 space-y-3">
                    <h3 className="font-bold text-stone-900 text-base">
                      Edit Next Festival (Durga Puja / Dol / Kali)
                    </h3>
                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        Festival Name
                      </label>
                      <input
                        type="text"
                        value={festForm.name}
                        onChange={(e) => setFestForm({ ...festForm, name: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">Tagline</label>
                      <input
                        type="text"
                        value={festForm.tagline}
                        onChange={(e) => setFestForm({ ...festForm, tagline: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-1">
                          Dates Display
                        </label>
                        <input
                          type="text"
                          value={festForm.date}
                          onChange={(e) => setFestForm({ ...festForm, date: e.target.value })}
                          className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-1">Venue</label>
                        <input
                          type="text"
                          value={festForm.venue}
                          onChange={(e) => setFestForm({ ...festForm, venue: e.target.value })}
                          className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        Description
                      </label>
                      <textarea
                        rows={2}
                        value={festForm.description}
                        onChange={(e) => setFestForm({ ...festForm, description: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        Festival Photo Path (from public/images on GitHub)
                      </label>
                      <input
                        type="text"
                        value={festForm.images?.[0] || ''}
                        onChange={(e) =>
                          setFestForm({
                            ...festForm,
                            images: [e.target.value, ...(festForm.images?.slice(1) || [])],
                          })
                        }
                        placeholder="/images/durga_puja.jpg"
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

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
                          onChange={(e) =>
                            setNewScheduleItem({ ...newScheduleItem, time: e.target.value })
                          }
                          className="sm:col-span-4 px-2.5 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                        <input
                          type="text"
                          placeholder="Event Title (e.g., Sandhi Puja)"
                          value={newScheduleItem.title}
                          onChange={(e) =>
                            setNewScheduleItem({ ...newScheduleItem, title: e.target.value })
                          }
                          className="sm:col-span-3 px-2.5 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                        <input
                          type="text"
                          placeholder="Short description..."
                          value={newScheduleItem.desc}
                          onChange={(e) =>
                            setNewScheduleItem({ ...newScheduleItem, desc: e.target.value })
                          }
                          className="sm:col-span-3 px-2.5 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                        <button
                          type="button"
                          onClick={handleAddScheduleItem}
                          className="sm:col-span-2 px-2.5 py-1.5 bg-[#B8252A] text-white font-bold text-xs rounded hover:bg-red-800 flex items-center justify-center gap-1"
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
                                onChange={(e) =>
                                  handleUpdateScheduleItem(idx, 'time', e.target.value)
                                }
                                placeholder="Time / Day"
                                className="col-span-5 px-2 py-1 border rounded text-xs text-stone-900 bg-white"
                              />
                              <input
                                type="text"
                                value={item.title}
                                onChange={(e) =>
                                  handleUpdateScheduleItem(idx, 'title', e.target.value)
                                }
                                placeholder="Event title"
                                className="col-span-5 px-2 py-1 border rounded text-xs text-stone-900 bg-white"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveScheduleItem(idx)}
                                className="col-span-1 text-red-700 hover:text-red-900 flex items-center justify-center p-1"
                                title="Remove schedule item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={item.desc}
                              onChange={(e) =>
                                handleUpdateScheduleItem(idx, 'desc', e.target.value)
                              }
                              placeholder="Event description..."
                              className="w-full px-2 py-1 border rounded text-xs text-stone-900 bg-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={handleSaveFestival}
                      className="px-5 py-2 bg-[#B8252A] text-white font-bold text-xs rounded shadow hover:bg-red-800 transition-colors flex items-center gap-1.5"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Festival Details</span>
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'tour' && (
                <div className={sectionBackdropClass}>
                  {renderDurgaWatermark()}
                  <div className="relative z-10 space-y-3">
                    <h3 className="font-bold text-stone-900 text-base">Edit Next Group Tour</h3>
                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        Destination
                      </label>
                      <input
                        type="text"
                        value={tourForm.destination}
                        onChange={(e) => setTourForm({ ...tourForm, destination: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-1">Dates</label>
                        <input
                          type="text"
                          value={tourForm.dates}
                          onChange={(e) => setTourForm({ ...tourForm, dates: e.target.value })}
                          className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-1">
                          Budget Per Person
                        </label>
                        <input
                          type="text"
                          value={tourForm.budget}
                          onChange={(e) => setTourForm({ ...tourForm, budget: e.target.value })}
                          className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        Meeting Point
                      </label>
                      <input
                        type="text"
                        value={tourForm.meeting_point}
                        onChange={(e) =>
                          setTourForm({ ...tourForm, meeting_point: e.target.value })
                        }
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        Description
                      </label>
                      <textarea
                        rows={2}
                        value={tourForm.description}
                        onChange={(e) => setTourForm({ ...tourForm, description: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        Tour Photo Path (from public/images on GitHub)
                      </label>
                      <input
                        type="text"
                        value={tourForm.images?.[0] || ''}
                        onChange={(e) =>
                          setTourForm({
                            ...tourForm,
                            images: [e.target.value, ...(tourForm.images?.slice(1) || [])],
                          })
                        }
                        placeholder="/images/tour_mountains.jpg"
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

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
                          className="sm:col-span-6 px-2.5 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                        <input
                          type="text"
                          placeholder="Day / Note (e.g., Day 2 Morning)"
                          value={newStation.day}
                          onChange={(e) => setNewStation({ ...newStation, day: e.target.value })}
                          className="sm:col-span-4 px-2.5 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                        <button
                          type="button"
                          onClick={handleAddStation}
                          className="sm:col-span-2 px-2.5 py-1.5 bg-amber-800 text-white font-bold text-xs rounded hover:bg-amber-900 flex items-center justify-center gap-1"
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
                              className="col-span-1 text-red-700 hover:text-red-900 flex items-center justify-center p-1"
                              title="Remove station"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={handleSaveTour}
                      className="px-5 py-2 bg-amber-800 text-white font-bold text-xs rounded shadow hover:bg-amber-900 transition-colors flex items-center gap-1.5"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Tour Details</span>
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'members' && (
                <div className={sectionBackdropClass}>
                  {renderDurgaWatermark()}
                  <div className="relative z-10 space-y-4">
                    <h3 className="font-bold text-stone-900 text-base">Manage Community Members</h3>
                    <div className="bg-stone-100/90 p-3 rounded border border-stone-300 space-y-2.5">
                      <h4 className="font-bold text-xs text-stone-800 uppercase">Add New Member</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          placeholder="Member Name"
                          value={newMember.name}
                          onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                          className="px-3 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                        <input
                          type="text"
                          placeholder="Role / Title"
                          value={newMember.role}
                          onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                          className="px-3 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Personal Quote..."
                        value={newMember.quote}
                        onChange={(e) => setNewMember({ ...newMember, quote: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs bg-white text-stone-900"
                      />
                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="text"
                          placeholder="/images/member1.jpg"
                          value={newMember.photo_url}
                          onChange={(e) =>
                            setNewMember({ ...newMember, photo_url: e.target.value })
                          }
                          className="flex-1 min-w-[180px] px-3 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                        <button
                          onClick={handleAddMember}
                          className="px-4 py-1.5 bg-emerald-700 text-white font-bold text-xs rounded shadow hover:bg-emerald-800 transition-colors flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Member</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {members.map((mem) => (
                        <div
                          key={mem.id}
                          className="flex items-center justify-between p-2.5 bg-white/95 rounded border border-stone-200"
                        >
                          <div className="flex items-center gap-2.5">
                            <img
                              src={mem.photo_url || '/images/member1.jpg'}
                              alt={mem.name}
                              className="w-9 h-9 rounded-full object-cover"
                            />
                            <div>
                              <span className="font-bold text-xs text-stone-900">{mem.name}</span>
                              <span className="text-[11px] text-stone-500 block">{mem.role}</span>
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteMember(mem.id)}
                            className="text-red-700 hover:text-red-900 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'targets' && (
                <div className={sectionBackdropClass}>
                  {renderDurgaWatermark()}
                  <div className="relative z-10 space-y-4">
                    <h3 className="font-bold text-stone-900 text-base">
                      Manage Diary Preparation Targets
                    </h3>
                    <div className="bg-purple-50/90 p-3 rounded border border-purple-200 space-y-2.5">
                      <h4 className="font-bold text-xs text-purple-900 uppercase">Add Target Item</h4>
                      <input
                        type="text"
                        placeholder="Target Title..."
                        value={newTarget.title}
                        onChange={(e) => setNewTarget({ ...newTarget, title: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs bg-white text-stone-900"
                      />
                      <input
                        type="text"
                        placeholder="Optional Note..."
                        value={newTarget.note}
                        onChange={(e) => setNewTarget({ ...newTarget, note: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs bg-white text-stone-900"
                      />
                      <button
                        onClick={handleAddTarget}
                        className="px-4 py-1.5 bg-purple-900 text-white font-bold text-xs rounded shadow hover:bg-purple-950 transition-colors flex items-center gap-1"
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
                            onClick={() => handleDeleteTarget(tgt.id)}
                            className="text-red-700 hover:text-red-900 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'settings' && (
                <div className={sectionBackdropClass}>
                  {renderDurgaWatermark()}
                  <div className="relative z-10 space-y-3">
                    <h3 className="font-bold text-stone-900 text-base">
                      Site Settings & Statistics
                    </h3>
                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        About Story
                      </label>
                      <textarea
                        rows={4}
                        value={settingsForm.about_story}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, about_story: e.target.value })
                        }
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <button
                      onClick={handleSaveSettings}
                      className="px-5 py-2 bg-stone-900 text-white font-bold text-xs rounded shadow hover:bg-stone-800 transition-colors flex items-center gap-1.5"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Settings</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
