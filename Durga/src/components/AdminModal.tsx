import React, { useState, useEffect, useCallback } from 'react';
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
  Camera,
  RefreshCw,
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
  initialView?: 'panel' | 'profile';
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

const formatDisplayName = (fullName: string, nickname?: string): string => {
  const cleanName = fullName.trim() || 'Durga Bari Member';
  const cleanNick = (nickname || '').trim();
  return cleanNick ? `${cleanName} ( ${cleanNick} )` : cleanName;
};

const readImageAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSize = 240;
        const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = String(reader.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  initialView = 'panel',
  onClose,
  festival,
  tour,
  members,
  targets,
  onRefreshData,
}) => {
  const { user, isAdmin, loading, signOut } = useAuth();

  const [viewMode, setViewMode] = useState<'panel' | 'profile'>(initialView);
  const [loginRole, setLoginRole] = useState<'family' | 'admin'>('family');
  const [familyNameInput, setFamilyNameInput] = useState('');
  const [familyStatus, setFamilyStatus] = useState<'none' | 'pending' | 'approved' | 'rejected'>('none');

  const [profileName, setProfileName] = useState('');
  const [profileNickname, setProfileNickname] = useState('');
  const [profilePhoto, setProfilePhoto] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [activeTab, setActiveTab] = useState<'festival' | 'tour' | 'members' | 'targets' | 'approve'>(
    'festival'
  );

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

  const [newMember, setNewMember] = useState({
    name: '',
    role: '',
    quote: '',
    photo_url: '/images/member1.jpg',
  });

  const [newTarget, setNewTarget] = useState({ title: '', note: '' });

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToastMsg(msg);
    setToastType(type);
    setTimeout(() => setToastMsg(''), 4000);
  }, []);

  useEffect(() => {
    setViewMode(initialView);
  }, [initialView, isOpen]);

  useEffect(() => {
    if (!user) return;
    const baseName =
      familyNameInput.trim() || user.displayName || (user.email || '').split('@')[0] || '';
    setProfileName((prev) => prev || baseName);
    setProfilePhoto((prev) => prev || user.photoURL || '');
  }, [user, familyNameInput]);

  const loadFamilyLists = useCallback(async () => {
    try {
      const [appSnap, reqSnap, profSnap] = await Promise.all([
        getDocs(collection(db, 'family_allowlist')),
        getDocs(collection(db, 'family_requests')),
        getDocs(collection(db, 'user_profiles')).catch(() => null),
      ]);

      const profilesByEmail = new Map<string, { nickname?: string; photoUrl?: string; name?: string }>();
      if (profSnap) {
        profSnap.docs.forEach((d) => {
          const p = d.data();
          const em = (p.email || '').trim().toLowerCase();
          if (em) {
            profilesByEmail.set(em, {
              name: p.name,
              nickname: p.nickname,
              photoUrl: p.photoUrl,
            });
          }
        });
      }

      const approved = appSnap.docs.map((d) => {
        const data = d.data();
        const em = (data.email || '').trim().toLowerCase();
        const prof = profilesByEmail.get(em);
        return {
          id: d.id,
          name: prof?.name || data.name || '',
          nickname: prof?.nickname ?? data.nickname ?? '',
          email: em,
          photoUrl: prof?.photoUrl || data.photoUrl || '',
          status: 'approved' as const,
        };
      });

      const requests = reqSnap.docs.map((d) => {
        const data = d.data();
        const em = (data.email || '').trim().toLowerCase();
        const prof = profilesByEmail.get(em);
        return {
          id: d.id,
          name: prof?.name || data.name || '',
          nickname: prof?.nickname ?? data.nickname ?? '',
          email: em,
          photoUrl: prof?.photoUrl || data.photoUrl || '',
          status: (data.status || 'pending') as 'pending' | 'approved' | 'rejected',
        };
      });

      setApprovedFamilyList(approved);
      setPendingFamilyList(requests.filter((r) => r.status === 'pending'));

      if (user?.email) {
        const uEmail = user.email.trim().toLowerCase();
        const isApproved = approved.some((a) => a.email === uEmail);
        const myReq = requests.find((r) => r.email === uEmail);

        if (isApproved || myReq?.status === 'approved') {
          setFamilyStatus('approved');
        } else if (myReq?.status === 'rejected') {
          setFamilyStatus('rejected');
        } else if (!isAdmin) {
          setFamilyStatus('pending');
        }

        const myProf = profilesByEmail.get(uEmail);
        if (myProf) {
          if (myProf.name) setProfileName(myProf.name);
          if (myProf.nickname !== undefined) setProfileNickname(myProf.nickname);
          if (myProf.photoUrl) setProfilePhoto(myProf.photoUrl);
        }
      }
    } catch (err: any) {
      if (isAdmin) {
        showToast(err?.message || 'Could not load family requests. Check Firestore rules.', 'error');
      }
    }
  }, [user?.email, isAdmin, showToast]);

  useEffect(() => {
    if (isOpen) {
      loadFamilyLists();
    }
  }, [isOpen, loadFamilyLists]);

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
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const submitFamilyApprovalRequest = async (gmailAddr: string, displayName?: string) => {
    const cleanEmail = gmailAddr.trim().toLowerCase();
    const cleanName =
      (displayName || familyNameInput).trim() || cleanEmail.split('@')[0] || 'Family Member';
    const docKey = cleanEmail.replace(/[^a-z0-9._-]/g, '_');

    await setDoc(
      doc(db, 'family_requests', docKey),
      {
        name: cleanName,
        email: cleanEmail,
        status: 'pending',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    setFamilyStatus('pending');
  };

  const handleGmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const trimmedEmail = email.trim().toLowerCase();

    if (!isValidGmailAddress(trimmedEmail)) {
      setAuthError('Only @gmail.com accounts are allowed.');
      return;
    }

    if (loginRole === 'family' && !familyNameInput.trim()) {
      setAuthError('Please enter your name for Family approval.');
      return;
    }

    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      if (loginRole === 'family') {
        const cleanName = familyNameInput.trim();
        setProfileName(cleanName);
        await submitFamilyApprovalRequest(trimmedEmail, cleanName);
        await setDoc(
          doc(db, 'user_profiles', trimmedEmail.replace(/[^a-z0-9._-]/g, '_')),
          { name: cleanName, email: trimmedEmail, role: 'family', updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(() => null);
        showToast('Family request sent to Admin for approval!');
      } else {
        showToast('Signed in! Opening admin panel...');
        setViewMode('panel');
        setActiveTab('festival');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Invalid Gmail credentials');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (loginRole === 'family' && !familyNameInput.trim()) {
      setAuthError('Please enter your name before continuing with Google.');
      return;
    }

    setAuthLoading(true);
    setAuthError('');
    try {
      const result: any = await signInWithGoogle('Durga Bari');
      const signedInEmail = (result?.user?.email || '').toLowerCase();
      if (signedInEmail && !isValidGmailAddress(signedInEmail)) {
        await signOut();
        setAuthError('Only @gmail.com accounts are allowed.');
        return;
      }

      if (loginRole === 'family' && signedInEmail) {
        const chosenName = familyNameInput.trim() || result?.user?.displayName || '';
        setProfileName(chosenName);
        if (result?.user?.photoURL) setProfilePhoto(result.user.photoURL);
        await submitFamilyApprovalRequest(signedInEmail, chosenName);
        await setDoc(
          doc(db, 'user_profiles', signedInEmail.replace(/[^a-z0-9._-]/g, '_')),
          {
            name: chosenName || signedInEmail.split('@')[0],
            email: signedInEmail,
            photoUrl: result?.user?.photoURL || '',
            role: 'family',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => null);
        showToast('Family request sent to Admin for approval!');
      } else {
        setViewMode('panel');
        setActiveTab('festival');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Google sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedDataUrl = await readImageAsDataUrl(file);
      setProfilePhoto(compressedDataUrl);
    } catch {
      showToast('Could not read selected image', 'error');
    }
  };

  const handleSaveProfile = async () => {
    if (!user?.email) return;
    setSavingProfile(true);
    try {
      const cleanEmail = user.email.trim().toLowerCase();
      const docKey = cleanEmail.replace(/[^a-z0-9._-]/g, '_');
      const cleanName = profileName.trim() || user.displayName || cleanEmail.split('@')[0];
      const cleanNickname = profileNickname.trim();
      const displayLabel = formatDisplayName(cleanName, cleanNickname);

      await setDoc(
        doc(db, 'user_profiles', docKey),
        {
          name: cleanName,
          nickname: cleanNickname,
          photoUrl: profilePhoto,
          email: cleanEmail,
          role: isAdmin ? 'admin' : 'family',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Sync into family_allowlist if already approved so DP & nickname show everywhere
      if (approvedFamilyList.some((f) => f.email === cleanEmail)) {
        await setDoc(
          doc(db, 'family_allowlist', docKey),
          { name: cleanName, nickname: cleanNickname, photoUrl: profilePhoto, email: cleanEmail },
          { merge: true }
        ).catch(() => null);
      }

      // Also sync matching community member card if name or email matches
      const matchingMember = members.find(
        (m) =>
          (m.email && m.email.toLowerCase() === cleanEmail) ||
          m.name?.toLowerCase() === cleanName.toLowerCase()
      );
      if (matchingMember) {
        await setDoc(
          doc(db, 'members', String(matchingMember.id)),
          {
            name: displayLabel,
            photo_url: profilePhoto || matchingMember.photo_url || '/images/member1.jpg',
          },
          { merge: true }
        ).catch(() => null);
        onRefreshData();
      }

      showToast('Profile saved!');
      await loadFamilyLists();
    } catch (err: any) {
      showToast(err.message || 'Could not save profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddApprovedFamily = async () => {
    const cleanEmail = newFamilyEntry.email.trim().toLowerCase();
    const cleanName = newFamilyEntry.name.trim();
    if (!cleanName || !isValidGmailAddress(cleanEmail)) {
      showToast('Enter a valid Name and @gmail.com address.', 'error');
      return;
    }

    try {
      const docKey = cleanEmail.replace(/[^a-z0-9._-]/g, '_');
      await setDoc(
        doc(db, 'family_allowlist', docKey),
        {
          name: cleanName,
          email: cleanEmail,
          status: 'approved',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await deleteDoc(doc(db, 'family_requests', docKey)).catch(() => null);
      setNewFamilyEntry({ name: '', email: '' });
      showToast('Family member added & approved!');
      await loadFamilyLists();
    } catch (err: any) {
      showToast(err.message || 'Failed to add family member', 'error');
    }
  };

  const handleApproveRequest = async (reqItem: FamilyEntry) => {
    try {
      const cleanEmail = reqItem.email.trim().toLowerCase();
      const docKey = cleanEmail.replace(/[^a-z0-9._-]/g, '_');
      await setDoc(
        doc(db, 'family_allowlist', docKey),
        {
          name: reqItem.name || cleanEmail.split('@')[0],
          nickname: reqItem.nickname || '',
          email: cleanEmail,
          photoUrl: reqItem.photoUrl || '',
          status: 'approved',
          approvedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await deleteDoc(doc(db, 'family_requests', reqItem.id)).catch(() => null);
      showToast(
        `${formatDisplayName(reqItem.name || cleanEmail, reqItem.nickname)} approved into Family!`
      );
      await loadFamilyLists();
    } catch (err: any) {
      showToast(err.message || 'Approval failed', 'error');
    }
  };

  const handleRejectRequest = async (reqItem: FamilyEntry) => {
    try {
      await deleteDoc(doc(db, 'family_requests', reqItem.id)).catch(() => null);
      const docKey = reqItem.email.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '_');
      await deleteDoc(doc(db, 'family_allowlist', docKey)).catch(() => null);
      showToast(`Removed ${formatDisplayName(reqItem.name || reqItem.email, reqItem.nickname)}`);
      await loadFamilyLists();
    } catch (err: any) {
      showToast(err.message || 'Could not remove request', 'error');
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
    if (!isAdmin) return;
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
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'targets', String(id)));
      showToast('Target removed');
      onRefreshData();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete target', 'error');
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

  const currentRoleLabel = isAdmin
    ? 'Admin'
    : familyStatus === 'approved'
    ? 'Family Member (Approved)'
    : familyStatus === 'pending'
    ? 'Family Member (Pending Approval)'
    : 'Family Member';

  const formattedProfileName = formatDisplayName(
    profileName || familyNameInput.trim() || user?.displayName || 'Durga Bari Member',
    profileNickname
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
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <>
                <button
                  type="button"
                  onClick={() => setViewMode(viewMode === 'profile' ? 'panel' : 'profile')}
                  className="px-3 py-1 bg-white/15 hover:bg-white/25 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <UserCircle className="w-3.5 h-3.5" />
                  <span>{viewMode === 'profile' ? 'Portal' : 'My Profile'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setFamilyStatus('none');
                    setProfileName('');
                    setProfileNickname('');
                    setProfilePhoto('');
                    await signOut();
                  }}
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
                <div className="grid grid-cols-2 border-b-2 border-stone-200 mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('family');
                      setAuthError('');
                    }}
                    className={`py-2.5 text-sm font-bold flex items-center justify-center gap-1.5 border-b-2 -mb-[2px] transition-colors cursor-pointer ${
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
                    className={`py-2.5 text-sm font-bold flex items-center justify-center gap-1.5 border-b-2 -mb-[2px] transition-colors cursor-pointer ${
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
                    {loginRole === 'family'
                      ? 'Login with Google or @gmail.com — goes to Admin for approval'
                      : 'Google or @gmail.com account only'}
                  </p>
                </div>

                {authError && (
                  <div className="bg-red-50 border border-red-300 text-red-900 p-2.5 rounded text-xs font-bold mb-3">
                    {authError}
                  </div>
                )}

                {loginRole === 'family' && (
                  <div className="mb-3">
                    <label className="block text-xs font-bold text-stone-800 mb-1">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      value={familyNameInput}
                      onChange={(e) => setFamilyNameInput(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full px-3 py-2 border rounded bg-white text-stone-900 text-xs focus:ring-2 focus:ring-[#991B1B]"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={authLoading}
                  className="w-full py-2.5 bg-white border-2 border-stone-300 hover:border-[#991B1B] text-stone-900 font-bold rounded shadow-sm transition-colors text-xs mb-3 flex items-center justify-center gap-2 cursor-pointer"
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
                    className="w-full py-2.5 bg-[#991B1B] text-white font-bold rounded shadow hover:bg-red-900 transition-colors text-xs cursor-pointer"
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
          ) : viewMode === 'profile' ? (
            <div className={`${sectionBackdropClass} max-w-md mx-auto my-1`}>
              {renderDurgaWatermark()}
              <div className="relative z-10 space-y-3.5">
                <div className="flex items-center gap-3 border-b border-amber-300 pb-3">
                  <div className="relative w-14 h-14 rounded-full bg-[#B8252A] text-white flex items-center justify-center font-bold text-xl overflow-hidden border-2 border-amber-300 shrink-0">
                    {profilePhoto ? (
                      <img
                        src={profilePhoto}
                        alt={formattedProfileName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{formattedProfileName[0].toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-serif-title font-bold text-stone-900">
                      My Profile
                    </h3>
                    <p className="text-xs font-bold text-stone-800">{formattedProfileName}</p>
                    <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-950 border border-amber-300">
                      {currentRoleLabel}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="text-stone-700 font-bold block mb-1">Profile DP</label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded font-bold text-stone-900 hover:bg-amber-50 cursor-pointer">
                      <Camera className="w-3.5 h-3.5 text-[#B8252A]" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePhotoChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div>
                    <label className="text-stone-700 font-bold block mb-1">Name</label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="e.g. Somitavo"
                      className="w-full px-3 py-1.5 bg-white border border-amber-200 rounded text-stone-900 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-stone-700 font-bold block mb-1">
                      Nickname (Optional)
                    </label>
                    <input
                      type="text"
                      value={profileNickname}
                      onChange={(e) => setProfileNickname(e.target.value)}
                      placeholder="e.g. Pokai"
                      className="w-full px-3 py-1.5 bg-white border border-amber-200 rounded text-stone-900 font-semibold"
                    />
                  </div>

                  <div className="bg-white/95 p-2.5 rounded border border-amber-200">
                    <span className="text-stone-500 font-bold block">Gmail</span>
                    <span className="text-stone-900 font-bold">{user.email}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    disabled={savingProfile}
                    className="px-4 py-2 bg-[#B8252A] text-white font-bold text-xs rounded shadow hover:bg-red-800 cursor-pointer"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile'}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setViewMode('panel')}
                      className="px-3.5 py-2 bg-amber-800 text-white font-bold text-xs rounded shadow hover:bg-amber-900 cursor-pointer"
                    >
                      Open Admin Panel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      setFamilyStatus('none');
                      setProfileName('');
                      setProfileNickname('');
                      setProfilePhoto('');
                      await signOut();
                    }}
                    className="px-3.5 py-2 bg-stone-800 text-white font-bold text-xs rounded shadow hover:bg-stone-900 ml-auto cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          ) : !isAdmin ? (
            <div className={`${sectionBackdropClass} max-w-md mx-auto my-4 text-center`}>
              {renderDurgaWatermark()}
              <div className="relative z-10 py-5 space-y-3">
                <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center mx-auto">
                  {familyStatus === 'rejected' ? (
                    <ShieldAlert className="w-5 h-5 text-red-700" />
                  ) : (
                    <Users className="w-5 h-5" />
                  )}
                </div>
                <h3 className="text-lg font-serif-title font-bold text-stone-900">
                  {familyStatus === 'approved'
                    ? 'Family Member Approved'
                    : familyStatus === 'rejected'
                    ? 'Family Access Not Approved'
                    : 'Waiting for Admin Approval'}
                </h3>
                <p className="text-xs text-stone-700 font-semibold">
                  Signed in as <span className="font-bold text-stone-900">{user.email}</span>.
                  {familyStatus === 'approved'
                    ? ' You are approved as a Family Member and can post wishes and items.'
                    : familyStatus === 'rejected'
                    ? ' Your request was declined by the Admin.'
                    : ' Your name and Gmail have been sent to the Admin for approval.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('profile')}
                    className="px-3.5 py-1.5 bg-amber-700 text-white font-bold text-xs rounded shadow hover:bg-amber-800 cursor-pointer"
                  >
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setFamilyStatus('none');
                      await signOut();
                    }}
                    className="px-4 py-1.5 bg-[#991B1B] text-white font-bold text-xs rounded shadow hover:bg-red-900 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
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
                  { id: 'approve', label: 'Approve' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id as any);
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
                <div className={sectionBackdropClass}>
                  {renderDurgaWatermark()}
                  <div className="relative z-10 space-y-4">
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
                          onChange={(e) =>
                            setNewFamilyEntry({ ...newFamilyEntry, name: e.target.value })
                          }
                          className="sm:col-span-5 px-2.5 py-1.5 border rounded text-xs bg-white text-stone-900"
                        />
                        <input
                          type="email"
                          placeholder="member@gmail.com"
                          value={newFamilyEntry.email}
                          onChange={(e) =>
                            setNewFamilyEntry({ ...newFamilyEntry, email: e.target.value })
                          }
                          className="sm:col-span-5 px-2.5 py-1.5 border rounded text-xs bg-white text-stone-900"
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
                              <div className="flex items-center gap-2.5">
                                {req.photoUrl && (
                                  <img
                                    src={req.photoUrl}
                                    alt={req.name}
                                    className="w-8 h-8 rounded-full object-cover"
                                  />
                                )}
                                <div>
                                  <span className="font-bold text-xs text-stone-900 block">
                                    {formatDisplayName(req.name || 'Family Member', req.nickname)}
                                  </span>
                                  <span className="text-[11px] text-stone-600">{req.email}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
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
                                  title="Reject / Remove"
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
                              <div className="flex items-center gap-2.5">
                                {fam.photoUrl && (
                                  <img
                                    src={fam.photoUrl}
                                    alt={fam.name}
                                    className="w-8 h-8 rounded-full object-cover"
                                  />
                                )}
                                <div>
                                  <span className="font-bold text-xs text-stone-900 block">
                                    {formatDisplayName(fam.name, fam.nickname)}
                                  </span>
                                  <span className="text-[11px] text-stone-600">{fam.email}</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRejectRequest(fam)}
                                title="Remove Family Member"
                                className="p-1 text-red-700 hover:text-red-900 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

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
                                className="col-span-1 text-red-700 hover:text-red-900 flex items-center justify-center p-1 cursor-pointer"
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
                      type="button"
                      onClick={handleSaveFestival}
                      className="px-5 py-2 bg-[#B8252A] text-white font-bold text-xs rounded shadow hover:bg-red-800 transition-colors flex items-center gap-1.5 cursor-pointer"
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
                          type="button"
                          onClick={handleAddMember}
                          className="px-4 py-1.5 bg-emerald-700 text-white font-bold text-xs rounded shadow hover:bg-emerald-800 transition-colors flex items-center gap-1 cursor-pointer"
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
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMember(mem.id)}
                              className="text-red-700 hover:text-red-900 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTarget(tgt.id)}
                              className="text-red-700 hover:text-red-900 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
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
