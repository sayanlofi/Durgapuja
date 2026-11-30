import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { handleGoogleRedirect } from './lib/googleAuth';
import { soundSynth } from './lib/soundSynth';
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
import { Flame, Sparkles, Volume2 } from 'lucide-react';

// Call handleGoogleRedirect synchronously on startup
handleGoogleRedirect();

function MainApp() {
  const { isAdmin } = useAuth();
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  // Initial Diya Loading Screen state
  const [isDiyaLit, setIsDiyaLit] = useState(false);
  const [splashLoading, setSplashLoading] = useState(true);

  // Backend state
  const [festival, setFestival] = useState<any>(null);
  const [tour, setTour] = useState<any>(null);
  const [albums, setAlbums] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [targets, setTargets] = useState<any[]>([]);
  const [wishes, setWishes] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);

  // Fetch all backend data
  const loadAllData = async () => {
    try {
      const [festRes, tourRes, albumRes, memRes, tgtRes, wishRes, setRes] = await Promise.all([
        fetch('/api/festivals').then(r => r.json()).catch(() => null),
        fetch('/api/tours').then(r => r.json()).catch(() => null),
        fetch('/api/albums').then(r => r.json()).catch(() => []),
        fetch('/api/members').then(r => r.json()).catch(() => []),
        fetch('/api/targets').then(r => r.json()).catch(() => []),
        fetch('/api/wishes').then(r => r.json()).catch(() => []),
        fetch('/api/settings').then(r => r.json()).catch(() => null)
      ]);

      if (festRes) setFestival(festRes);
      if (tourRes) setTour(tourRes);
      if (Array.isArray(albumRes)) setAlbums(albumRes);
      if (Array.isArray(memRes)) setMembers(memRes);
      if (Array.isArray(tgtRes)) setTargets(tgtRes);
      if (Array.isArray(wishRes)) setWishes(wishRes);
      if (setRes) setSettings(setRes);
    } catch (err) {
      console.error('Data load error:', err);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  // Diya lighting splash screen effect
  const handleLightDiya = () => {
    setIsDiyaLit(true);
    soundSynth.playConchSound();
    setTimeout(() => {
      setSplashLoading(false);
    }, 1200);
  };

  // Submit wish handler
  const handlePostWish = async (name: string, message: string, color: string) => {
    const res = await fetch('/api/wishes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, message, color })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to post wish');
    }
    const newWish = await res.json();
    setWishes(prev => [newWish, ...prev]);
  };

  // Delete wish handler (admin)
  const handleDeleteWish = async (id: number) => {
    const res = await fetch('/api/wishes', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    if (res.ok) {
      setWishes(prev => prev.filter(w => w.id !== id));
    }
  };

  // Toggle target done state
  const handleToggleTargetDone = async (target: any) => {
    const updatedDone = !target.done;
    const res = await fetch('/api/targets', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...target,
        done: updatedDone,
        done_date: updatedDone ? new Date().toISOString().split('T')[0] : ''
      })
    });
    if (res.ok) {
      setTargets(prev => prev.map(t => t.id === target.id ? { ...t, done: updatedDone } : t));
    }
  };

  if (splashLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-[#1a0f1d] flex flex-col items-center justify-center p-4 text-center">
        <div className="relative mb-6">
          <button
            onClick={handleLightDiya}
            className={`group relative p-6 rounded-full border-4 transition-all duration-700 ${
              isDiyaLit
                ? 'border-amber-400 bg-amber-500/20 shadow-[0_0_50px_rgba(244,162,89,0.8)] scale-110'
                : 'border-amber-700/50 bg-stone-900 hover:border-amber-400 hover:scale-105'
            }`}
          >
            <Flame className={`w-16 h-16 transition-colors duration-500 ${
              isDiyaLit ? 'text-amber-300 animate-bounce fill-amber-300' : 'text-stone-600 group-hover:text-amber-500'
            }`} />
          </button>
        </div>

        <h1 className="text-4xl font-display font-bold text-amber-200 tracking-wider mb-2">
          DURGA BARI
        </h1>
        <p className="text-xl font-serif-title font-semibold text-red-300 mb-6">
          দুর্গা বাড়ি • একতা পরিবার, চার-টি উৎসব
        </p>

        <p className="text-xs font-bold text-amber-400/80 mb-6 max-w-sm">
          {isDiyaLit ? 'Shankh Sounding... Opening Scrapbook Diary...' : 'Click the Diya to light the lamp & enter our family scrapbook'}
        </p>

        <button
          onClick={handleLightDiya}
          className="px-6 py-2.5 bg-[#B8252A] text-white font-bold text-xs rounded-full shadow-lg hover:bg-red-800 transition-all flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>Light the Diya & Enter</span>
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen paper-texture text-[#2C1810]">
      {/* Edge Diary Bookmarks & Floating Controls */}
      <Navbar
        lang={lang}
        onToggleLang={() => setLang(prev => prev === 'bn' ? 'en' : 'bn')}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      {/* Audio Synthesizer Controls */}
      <AudioControl lang={lang} />

      {/* Hero Section */}
      <Hero3DCanvas
        lang={lang}
        onExploreClick={() => {
          const el = document.getElementById('next-festival');
          el?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      {/* Section 1: Next Festival */}
      <FestivalSection
        festival={festival}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      {/* Section 2: Next Tour */}
      <TourSection
        tour={tour}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      {/* Section 3: Our Memories */}
      <MemoriesSection
        albums={albums}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      {/* Section 4: Our Community */}
      <CommunitySection
        members={members}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      {/* Section 5: Next Target */}
      <TargetsSection
        targets={targets}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
        onToggleDone={handleToggleTargetDone}
      />

      {/* Section 6: About */}
      <AboutSection
        settings={settings}
        lang={lang}
        isAdmin={isAdmin}
        onEdit={() => setIsAdminOpen(true)}
      />

      {/* Section 7: Wish Wall */}
      <WishWallSection
        wishes={wishes}
        lang={lang}
        isAdmin={isAdmin}
        onSubmitWish={handlePostWish}
        onDeleteWish={handleDeleteWish}
      />

      {/* Footer */}
      <Footer lang={lang} />

      {/* Admin Suite Modal */}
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
