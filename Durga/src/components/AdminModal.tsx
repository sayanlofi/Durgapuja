import React, { useState, useEffect, useRef } from 'react';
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
  KeyRound,
  LogOut,
  ShieldAlert,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';

interface RoutePointInput {
  place: string;
  day: string;
  lat?: number;
  lng?: number;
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
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<
    'login' | 'festival' | 'tour' | 'albums' | 'members' | 'targets' | 'settings'
  >('festival');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [toastMsg, setToastMsg] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const [festForm, setFestForm] = useState({
    id: festival?.id || 'next',
    name: festival?.name || 'Maha Durga Puja 2026',
    tagline: festival?.tagline || 'Maa Aschhen... Anandame Katu Amader Dingouli',
    date: festival?.date || 'October 18 – October 22, 2026',
    target_date: festival?.target_date || '2026-10-18T00:00:00',
    venue: festival?.venue || 'Durga Bari Ground, Salt Lake, Kolkata',
    description: festival?.description || '',
    images: festival?.images || ['/images/durga_puja.jpg'],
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

  const scrollPanelBy = (delta: number) => {
    scrollBodyRef.current?.scrollBy({ top: delta, behavior: 'smooth' });
  };

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMsg(msg);
    setToastType(type);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      showToast('Signed in! Opening admin panel...');
      setActiveTab('festival');
    } catch (err: any) {
      setAuthError(err.message || 'Invalid credentials');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithGoogle('Durga Bari');
      setActiveTab('festival');
    } catch (err: any) {
      setAuthError(err.message || 'Google sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveFestival = async () => {
    try {
      const docId = String(festForm.id || 'next');
      await setDoc(
        doc(db, 'festivals', docId),
        {
          ...festForm,
          id: docId,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Next Festival updated!');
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

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-[#FFFDF5] w-full max-w-2xl max-h-[85vh] rounded-xl border-4 border-[#B8252A] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Faded Maa Durga Background Artwork */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center opacity-15"
          style={{ backgroundImage: "url('/images/durga_puja.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-[#FFFDF5]/75 via-[#FFFDF5]/65 to-[#FFFDF5]/85"
        />

        {/* Top Header */}
        <div className="relative z-20 bg-[#B8252A] text-white px-4 py-2.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-bold font-serif-title text-base sm:text-lg">
            <Lock className="w-4 h-4 text-amber-300" />
            <span>Durga Bari Admin Suite</span>
            {isAdmin && (
              <span className="hidden sm:inline-block px-2 py-0.5 bg-emerald-600 text-white text-[10px] rounded-full font-sans">
                Admin Active
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {user && (
              <button
                onClick={signOut}
                className="px-2.5 py-1 bg-white/15 hover:bg-white/25 rounded text-xs font-bold flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close admin panel"
              className="p-1 hover:bg-white/20 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {toastMsg && (
          <div
            className={`relative z-20 px-4 py-1.5 text-xs font-bold shrink-0 ${
              toastType === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-700 text-white'
            }`}
          >
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Main Content + Side Up/Down Controls */}
        <div className="relative z-10 flex flex-1 min-h-0">
          <div
            ref={scrollBodyRef}
            className="p-3.5 sm:p-4 pr-11 overflow-y-auto flex-1 [scrollbar-width:thin] [scrollbar-color:#B8252A_#FDE68A]"
          >
            {loading ? (
              <div className="py-10 text-center text-sm font-bold text-stone-700">
                Checking authorization...
              </div>
            ) : !user ? (
              <div className="max-w-md mx-auto py-3">
                <div className="text-center mb-3">
                  <div className="w-10 h-10 rounded-full bg-red-100 text-[#B8252A] flex items-center justify-center mx-auto mb-1.5">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-serif-title font-bold text-stone-900">
                    Authorized Admin Sign In
                  </h3>
                  <p className="text-xs text-stone-600 font-semibold">
                    Sign in with an approved committee Firebase account
                  </p>
                </div>

                {authError && (
                  <div className="bg-red-50 border border-red-300 text-red-900 p-2 rounded text-xs font-bold mb-3">
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={authLoading}
                  className="w-full py-2 bg-white/95 border-2 border-stone-300 hover:border-[#B8252A] text-stone-900 font-bold rounded shadow-sm transition-colors text-xs mb-3"
                >
                  Continue with Google
                </button>

                <div className="relative my-2.5 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-stone-300"></div>
                  </div>
                  <span className="relative bg-[#FFFDF5] px-2 text-[11px] text-stone-600 font-bold">
                    OR SIGN IN WITH EMAIL
                  </span>
                </div>

                <form onSubmit={handleEmailAuth} className="space-y-2.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-800 mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your-approved-email@gmail.com"
                      className="w-full px-3 py-1.5 border rounded bg-white/95 text-stone-900 text-xs focus:ring-2 focus:ring-red-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-800 mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-1.5 border rounded bg-white/95 text-stone-900 text-xs focus:ring-2 focus:ring-red-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2 bg-[#B8252A] text-white font-bold rounded shadow hover:bg-red-800 transition-colors text-xs"
                  >
                    {authLoading ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>
              </div>
            ) : !isAdmin ? (
              <div className="max-w-md mx-auto py-8 text-center space-y-3">
                <div className="w-11 h-11 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-serif-title font-bold text-stone-900">Access Denied</h3>
                <p className="text-xs text-stone-700 font-semibold">
                  Signed in as <span className="font-bold text-stone-900">{user.email}</span>, but
                  this account is not on the authorized Durga Bari admin list.
                </p>
                <button
                  onClick={signOut}
                  className="px-4 py-1.5 bg-[#B8252A] text-white font-bold text-xs rounded shadow hover:bg-red-800"
                >
                  Sign Out & Switch Account
                </button>
              </div>
            ) : (
              <div>
                <div className="flex border-b border-amber-300/80 gap-1.5 overflow-x-auto pb-2 mb-3">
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
                      className={`px-3 py-1 rounded font-bold text-xs transition-all whitespace-nowrap ${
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
                  <div className="space-y-2.5">
                    <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                      Edit Next Festival (Durga Puja / Dol / Kali)
                    </h3>
                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-0.5">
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
                      <label className="block text-xs font-bold text-stone-800 mb-0.5">Tagline</label>
                      <input
                        type="text"
                        value={festForm.tagline}
                        onChange={(e) => setFestForm({ ...festForm, tagline: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-0.5">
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
                        <label className="block text-xs font-bold text-stone-800 mb-0.5">
                          Venue
                        </label>
                        <input
                          type="text"
                          value={festForm.venue}
                          onChange={(e) => setFestForm({ ...festForm, venue: e.target.value })}
                          className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-0.5">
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
                      <label className="block text-xs font-bold text-stone-800 mb-0.5">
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

                    <button
                      onClick={handleSaveFestival}
                      className="px-4 py-1.5 bg-[#B8252A] text-white font-bold text-xs rounded shadow hover:bg-red-800 transition-colors flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Festival Details</span>
                    </button>
                  </div>
                )}

                {activeTab === 'tour' && (
                  <div className="space-y-2.5">
                    <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                      Edit Next Group Tour
                    </h3>
                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-0.5">
                        Destination
                      </label>
                      <input
                        type="text"
                        value={tourForm.destination}
                        onChange={(e) => setTourForm({ ...tourForm, destination: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-0.5">
                          Dates
                        </label>
                        <input
                          type="text"
                          value={tourForm.dates}
                          onChange={(e) => setTourForm({ ...tourForm, dates: e.target.value })}
                          className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-0.5">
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
                      <label className="block text-xs font-bold text-stone-800 mb-0.5">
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
                      <label className="block text-xs font-bold text-stone-800 mb-0.5">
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
                      <label className="block text-xs font-bold text-stone-800 mb-0.5">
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

                    <div className="bg-amber-50/90 p-2.5 rounded-lg border border-amber-300 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-[11px] text-amber-950 uppercase tracking-wider">
                          Journey Route Stations
                        </h4>
                        <span className="text-[11px] font-semibold text-amber-800">
                          {tourForm.route_points.length} stops
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                        <input
                          type="text"
                          placeholder="Station / Place (e.g., Puri Beach)"
                          value={newStation.place}
                          onChange={(e) => setNewStation({ ...newStation, place: e.target.value })}
                          className="sm:col-span-6 px-2.5 py-1 border rounded text-xs bg-white text-stone-900"
                        />
                        <input
                          type="text"
                          placeholder="Day / Note (e.g., Day 2 Morning)"
                          value={newStation.day}
                          onChange={(e) => setNewStation({ ...newStation, day: e.target.value })}
                          className="sm:col-span-4 px-2.5 py-1 border rounded text-xs bg-white text-stone-900"
                        />
                        <button
                          type="button"
                          onClick={handleAddStation}
                          className="sm:col-span-2 px-2 py-1 bg-amber-800 text-white font-bold text-xs rounded hover:bg-amber-900 flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </div>

                      <div className="space-y-1 max-h-28 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:#92400E_#FEF3C7]">
                        {tourForm.route_points.map((pt, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-12 gap-1.5 items-center bg-white/95 p-1 rounded border border-amber-200"
                          >
                            <span className="col-span-1 text-[11px] font-bold text-amber-900 text-center">
                              #{idx + 1}
                            </span>
                            <input
                              type="text"
                              value={pt.place}
                              onChange={(e) => handleUpdateStation(idx, 'place', e.target.value)}
                              placeholder="Station name"
                              className="col-span-5 px-2 py-0.5 border rounded text-xs text-stone-900 bg-white"
                            />
                            <input
                              type="text"
                              value={pt.day}
                              onChange={(e) => handleUpdateStation(idx, 'day', e.target.value)}
                              placeholder="Day / timing"
                              className="col-span-5 px-2 py-0.5 border rounded text-xs text-stone-900 bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveStation(idx)}
                              className="col-span-1 text-red-700 hover:text-red-900 flex items-center justify-center p-0.5"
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
                      className="px-4 py-1.5 bg-amber-800 text-white font-bold text-xs rounded shadow hover:bg-amber-900 transition-colors flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Tour Details</span>
                    </button>
                  </div>
                )}

                {activeTab === 'members' && (
                  <div className="space-y-3">
                    <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                      Manage Community Members
                    </h3>
                    <div className="bg-stone-100/90 p-3 rounded border border-stone-300 space-y-2">
                      <h4 className="font-bold text-xs text-stone-800 uppercase">Add New Member</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Member Name"
                          value={newMember.name}
                          onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                          className="px-2.5 py-1 border rounded text-xs bg-white text-stone-900"
                        />
                        <input
                          type="text"
                          placeholder="Role / Title"
                          value={newMember.role}
                          onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                          className="px-2.5 py-1 border rounded text-xs bg-white text-stone-900"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Personal Quote..."
                        value={newMember.quote}
                        onChange={(e) => setNewMember({ ...newMember, quote: e.target.value })}
                        className="w-full px-2.5 py-1 border rounded text-xs bg-white text-stone-900"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          placeholder="/images/member1.jpg"
                          value={newMember.photo_url}
                          onChange={(e) =>
                            setNewMember({ ...newMember, photo_url: e.target.value })
                          }
                          className="flex-1 min-w-[160px] px-2.5 py-1 border rounded text-xs bg-white text-stone-900"
                        />
                        <button
                          onClick={handleAddMember}
                          className="px-3 py-1 bg-emerald-700 text-white font-bold text-xs rounded shadow hover:bg-emerald-800 transition-colors flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Member</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {members.map((mem) => (
                        <div
                          key={mem.id}
                          className="flex items-center justify-between p-2 bg-white/95 rounded border border-stone-200"
                        >
                          <div className="flex items-center gap-2">
                            <img
                              src={mem.photo_url || '/images/member1.jpg'}
                              alt={mem.name}
                              className="w-8 h-8 rounded-full object-cover"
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
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'targets' && (
                  <div className="space-y-3">
                    <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                      Manage Diary Preparation Targets
                    </h3>
                    <div className="bg-purple-50/90 p-3 rounded border border-purple-200 space-y-2">
                      <h4 className="font-bold text-xs text-purple-900 uppercase">Add Target Item</h4>
                      <input
                        type="text"
                        placeholder="Target Title..."
                        value={newTarget.title}
                        onChange={(e) => setNewTarget({ ...newTarget, title: e.target.value })}
                        className="w-full px-2.5 py-1 border rounded text-xs bg-white text-stone-900"
                      />
                      <input
                        type="text"
                        placeholder="Optional Note..."
                        value={newTarget.note}
                        onChange={(e) => setNewTarget({ ...newTarget, note: e.target.value })}
                        className="w-full px-2.5 py-1 border rounded text-xs bg-white text-stone-900"
                      />
                      <button
                        onClick={handleAddTarget}
                        className="px-3 py-1 bg-purple-900 text-white font-bold text-xs rounded shadow hover:bg-purple-950 transition-colors flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Target</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {targets.map((tgt) => (
                        <div
                          key={tgt.id}
                          className="flex items-center justify-between p-2 bg-white/95 rounded border border-stone-200"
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
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'settings' && (
                  <div className="space-y-2.5">
                    <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                      Site Settings & Statistics
                    </h3>
                    <div>
                      <label className="block text-xs font-bold text-stone-800 mb-1">
                        About Story
                      </label>
                      <textarea
                        rows={3}
                        value={settingsForm.about_story}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, about_story: e.target.value })
                        }
                        className="w-full px-3 py-1.5 border rounded text-xs text-stone-900 bg-white/95"
                      />
                    </div>

                    <button
                      onClick={handleSaveSettings}
                      className="px-4 py-1.5 bg-stone-900 text-white font-bold text-xs rounded shadow hover:bg-stone-800 transition-colors flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Settings</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Side Up / Down Quick Controls */}
          <div className="w-9 bg-amber-100/90 border-l border-amber-300 flex flex-col items-center justify-between py-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollPanelBy(-180)}
              title="Scroll up"
              aria-label="Scroll admin panel up"
              className="w-7 h-7 rounded bg-white hover:bg-[#B8252A] text-stone-800 hover:text-white border border-amber-300 flex items-center justify-center shadow-sm transition-colors"
            >
              <ChevronUp className="w-4 h-4" />
            </button>

            <div className="w-1.5 h-24 rounded-full bg-amber-300/80 my-1" />

            <button
              type="button"
              onClick={() => scrollPanelBy(180)}
              title="Scroll down"
              aria-label="Scroll admin panel down"
              className="w-7 h-7 rounded bg-white hover:bg-[#B8252A] text-stone-800 hover:text-white border border-amber-300 flex items-center justify-center shadow-sm transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
