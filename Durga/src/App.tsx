import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { handleGoogleRedirect } from './lib/googleAuth';
import { db } from './lib/firebase';
import {
  doc, getDoc, getDocs, collection, addDoc, deleteDoc, updateDoc,
  query, orderBy, serverTimestamp,
} from 'firebase/firestore';
import { Navbar } from './components/Navbar';
import { AudioControl } from './components/AudioControl';
import { IntroSequence } from './components/IntroSequence';
import { Hero3DCanvas } from './components/Hero3DCanvas';
import { FestivalSection } from './components/FestivalSection';
import { TourSection } from './components/TourSection';
import { MemoriesSection } from './components/MemoriesSection';
import { CommunitySection } from './components/CommunitySection';
import { TargetsSection } from './components/TargetsSection';
import { AboutSection } from './components/AboutSection';
import { WishWallSection } from './components/WishWallSection';
import { AdminModal } from './components/AdminModal';
import { ProfileModal } from './components/ProfileModal';
import { Footer } from './components/Footer';
import { StandaloneChat } from './components/StandaloneChat';
import { useChatAccess, CHAT_URL } from './lib/chatAccess';
import { MessageCircle } from 'lucide-react';

handleGoogleRedirect();

function MainApp() {
  const { user, isAdmin, isApproved } = useAuth();
  const { allowed: canChat } = useChatAccess(); // gate the floating button
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const [festival, setFestival] = useState<any>(null);
  const [tour, setTour] = useState<any>(null);
  const [albums, setAlbums] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [targets, setTargets] = useState<any[]>([]);
  const [wishes, setWishes] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);

  const scrollToSection = useCallback((sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      const [festSnap, tourSnap, albumSnap, memSnap, tgtSnap, wishSnap, setSnap] =
        await Promise.all([
          getDoc(doc(db, 'festivals', 'next')).catch(() => null),
          getDoc(doc(db, 'tours', 'next')).catch(() => null),
          getDocs(collection(db, 'albums')).catch(() => null),
          getDocs(collection(db, 'members')).catch(() => null),
          getDocs(collection(db, 'targets')).catch(() => null),
          getDocs(query(collection(db, 'wishes'), orderBy('createdAt', 'desc'))).catch(() =>
            getDocs(collection(db, 'wishes')).catch(() => null)),
          getDoc(doc(db, 'settings', 'site')).catch(() => null),
        ]);
      if (festSnap?.exists()) setFestival({ id: festSnap.id, ...festSnap.data() });
      if (tourSnap?.exists()) setTour({ id: tourSnap.id, ...tourSnap.data() });
      if (albumSnap) setAlbums(albumSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      if (memSnap) setMembers(memSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      if (tgtSnap) setTargets(tgtSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      if (wishSnap) setWishes(wishSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      if (setSnap?.exists()) setSettings({ id: setSnap.id, ...setSnap.data() });
    } catch (err) { console.error('Data load error:', err); }
  }, []);

  useEffect(() => { loadAllData(); }, [loadAllData]);

  const openPanel = () => { setIsProfileOpen(false); setIsAdminOpen(true); };

  // Only approved members / admins can open the profile card.
  // Everyone else just sees their request status in the portal.
  const openProfile = () => {
    if (!user || !isApproved) { openPanel(); return; }
    setIsAdminOpen(false);
    setIsProfileOpen(true);
  };

  const handlePostWish = async (name: string, message: string, color: string) => {
    if (!user) { openPanel(); throw new Error('Please sign in with Google or Gmail first to post a wish.'); }
    const docRef = await addDoc(collection(db, 'wishes'), { name, message, color, authorEmail: user.email || '', createdAt: serverTimestamp() });
    setWishes((prev) => [{ id: docRef.id, name, message, color, authorEmail: user.email || '' }, ...prev]);
  };

  const handleDeleteWish = async (id: string | number) => {
    if (!isAdmin) return;
    await deleteDoc(doc(db, 'wishes', String(id)));
    setWishes((prev) => prev.filter((w) => String(w.id) !== String(id)));
  };

  const handleToggleTargetDone = async (target: any) => {
    if (!user) { openPanel(); return; }
    if (!isAdmin) return;
    const updatedDone = !target.done;
    const doneDate = updatedDone ? new Date().toISOString().split('T')[0] : '';
    await updateDoc(doc(db, 'targets', String(target.id)), { done: updatedDone, done_date: doneDate });
    setTargets((prev) => prev.map((t) => String(t.id) === String(target.id) ? { ...t, done: updatedDone, done_date: doneDate } : t));
  };

  return (
    <div className="min-h-screen paper-texture text-[#2C1810]">
      <IntroSequence lang={lang} />
      <Navbar lang={lang} onToggleLang={() => setLang((p) => (p === 'bn' ? 'en' : 'bn'))} onOpenAdmin={openPanel} onOpenProfile={openProfile} />
      <AudioControl lang={lang} />

      <div className="relative">
        <Hero3DCanvas lang={lang} onExploreClick={() => scrollToSection('memories')} />

        {/* Floating chat bubble — ONLY approved members/admins, opens the chat in a new tab */}
        {canChat && (
          <a href={CHAT_URL} target="_blank" rel="noopener noreferrer"
            aria-label={lang === 'bn' ? 'চ্যাট' : 'Chat'}
            className="hidden lg:flex absolute left-[26%] top-[52%] z-30 items-center gap-2
                       bg-[#FFFDF5] border-2 border-[#B8252A] rounded-2xl px-4 py-3
                       text-[#B8252A] font-bold shadow-[0_8px_20px_rgba(44,24,16,0.18)]
                       hover:bg-red-50 hover:-translate-y-0.5 transition-all cursor-pointer animate-float-slow">
            <span className="relative">
              <MessageCircle className="w-6 h-6" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-[#FFFDF5]" />
            </span>
            <span className="font-handwriting text-lg leading-none">{lang === 'bn' ? 'চ্যাট' : 'Chat'}</span>
          </a>
        )}
      </div>

      <FestivalSection festival={festival} lang={lang} isAdmin={isAdmin} onEdit={openPanel} />
      <TourSection tour={tour} lang={lang} isAdmin={isAdmin} onEdit={openPanel} />
      <MemoriesSection albums={albums} lang={lang} isAdmin={isAdmin} onEdit={openPanel} />
      <CommunitySection lang={lang} onRequestLogin={openPanel} />

      <TargetsSection targets={targets} lang={lang} isAdmin={isAdmin} onEdit={openPanel} onToggleDone={handleToggleTargetDone} />
      <AboutSection settings={settings} lang={lang} isAdmin={isAdmin} onEdit={openPanel} />

      <div className="relative">
        <WishWallSection wishes={wishes} lang={lang} isAdmin={isAdmin} onSubmitWish={handlePostWish} onDeleteWish={handleDeleteWish} />
        {!user && (
          <div className="max-w-5xl mx-auto px-4 pb-6 -mt-2 flex items-center justify-between bg-amber-50 border border-amber-300 rounded-lg p-3 text-xs">
            <span className="font-semibold text-stone-800">Viewing only — sign in with Google or Gmail to write wishes or update items.</span>
            <button type="button" onClick={openPanel} className="px-3 py-1.5 bg-[#991B1B] text-white font-bold rounded hover:bg-red-900 cursor-pointer">Login to Write</button>
          </div>
        )}
      </div>

      <Footer lang={lang} />
      <AdminModal isOpen={isAdminOpen} initialView="panel" onClose={() => setIsAdminOpen(false)} onOpenProfile={openProfile}
        festival={festival} tour={tour} albums={albums} members={members} targets={targets} settings={settings} onRefreshData={loadAllData} />
      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} onOpenAdminPanel={openPanel} />
    </div>
  );
}

/** the chat lives at "/#/chat" (also "/chat" if the server is set up for it) */
const readIsChatRoute = () =>
  typeof window !== 'undefined' &&
  (window.location.pathname === '/chat' || window.location.hash === '#/chat');

export default function App() {
  const [isChatRoute, setIsChatRoute] = useState(readIsChatRoute);

  // follow the address even when only the part after # changes
  useEffect(() => {
    const update = () => setIsChatRoute(readIsChatRoute());
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, []);

  return <AuthProvider>{isChatRoute ? <StandaloneChat /> : <MainApp />}</AuthProvider>;
}
