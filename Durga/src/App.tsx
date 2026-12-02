import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { handleGoogleRedirect } from './lib/googleAuth';
import { db } from './lib/firebase';
import {
  doc,
  getDoc,
  getDocs,
  collection,
  addDoc,
  deleteDoc,
  updateDoc,
  query,
  orderBy,
  serverTimestamp,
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
import { Footer } from './components/Footer';

// Call handleGoogleRedirect synchronously on startup
handleGoogleRedirect();

function MainApp() {
  const { isAdmin } = useAuth();
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const [festival, setFestival] = useState<any>(null);
  const [tour, setTour] = useState<any>(null);
  const [albums, setAlbums] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [targets, setTargets] = useState<any[]>([]);
  const [wishes, setWishes] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    el?.scrollIntoView({ behavior: 'smooth' });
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
            getDocs(collection(db, 'wishes')).catch(() => null)
          ),
          getDoc(doc(db, 'settings', 'site')).catch(() => null),
        ]);

      if (festSnap?.exists()) {
        setFestival({ id: festSnap.id, ...festSnap.data() });
      }
      if (tourSnap?.exists()) {
        setTour({ id: tourSnap.id, ...tourSnap.data() });
      }
      if (albumSnap) {
        setAlbums(albumSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      if (memSnap) {
        setMembers(memSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      if (tgtSnap) {
        setTargets(tgtSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      if (wishSnap) {
        setWishes(wishSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      if (setSnap?.exists()) {
        setSettings({ id: setSnap.id, ...setSnap.data() });
      }
    } catch (err) {
      console.error('Data load error:', err);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handlePostWish = async (name: string, message: string, color: string) => {
    const docRef = await addDoc(collection(db, 'wishes'), {
      name,
      message,
      color,
      createdAt: serverTimestamp(),
    });
    const newWish = { id: docRef.id, name, message, color };
    setWishes((prev) => [newWish, ...prev]);
  };

  const handleDeleteWish = async (id: string | number) => {
    await deleteDoc(doc(db, 'wishes', String(id)));
    setWishes((prev) => prev.filter((w) => String(w.id) !== String(id)));
  };

  const handleToggleTargetDone = async (target: any) => {
    const updatedDone = !target.done;
    const doneDate = updatedDone ? new Date().toISOString().split('T')[0] : '';
    await updateDoc(doc(db, 'targets', String(target.id)), {
      done: updatedDone,
      done_date: doneDate,
    });
    setTargets((prev) =>
      prev.map((t) =>
        String(t.id) === String(target.id)
          ? { ...t, done: updatedDone, done_date: doneDate }
          : t
      )
    );
  };

  return (
    <div className="min-h-screen paper-texture text-[#2C1810]">
      <IntroSequence lang={lang} />

      <Navbar
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'bn' ? 'en' : 'bn'))}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      <AudioControl lang={lang} />

      <Hero3DCanvas
        lang={lang}
        onExploreClick={() => scrollToSection('memories')}
        onMemoriesClick={() => scrollToSection('memories')}
        onFestivalClick={() => scrollToSection('next-festival')}
      />

      <FestivalSection
        festival={festival}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      <TourSection
        tour={tour}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      <MemoriesSection
        albums={albums}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      <CommunitySection
        members={members}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      <TargetsSection
        targets={targets}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
        onToggleDone={handleToggleTargetDone}
      />

      <AboutSection
        settings={settings}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      <WishWallSection
        wishes={wishes}
        lang={lang}
        isAdmin={isAdmin}
        onSubmitWish={handlePostWish}
        onDeleteWish={handleDeleteWish}
      />

      <Footer lang={lang} />

      <AdminModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        festival={festival}
        tour={tour}
        albums={albums}
        members={members}
        targets={targets}
        settings={settings}
        onRefreshData={loadAllData}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
```[cite: 17, 18]

If `Hero3DCanvas.tsx` has its own click handler on the **Open Memories Diary** button, paste `Hero3DCanvas.tsx` and I'll wire its button directly to `#memories`[cite: 17, 18].
