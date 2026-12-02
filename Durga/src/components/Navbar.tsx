import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { translations } from '../lib/translations';
import { BookMarked, Globe, Lock, LogOut, Sparkles, UserCircle } from 'lucide-react';

interface NavbarProps {
  lang: 'bn' | 'en';
  onToggleLang: () => void;
  onOpenAdmin: () => void;
  onOpenProfile?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  onToggleLang,
  onOpenAdmin,
  onOpenProfile,
}) => {
  const { user, isAdmin, signOut } = useAuth();
  const t = translations[lang];

  const navItems = [
    { id: 'next-festival', label: t.nextFestival, color: 'bg-red-700 text-white' },
    { id: 'next-tour', label: t.nextTour, color: 'bg-amber-700 text-white' },
    { id: 'memories', label: t.memories, color: 'bg-emerald-800 text-white' },
    { id: 'community', label: t.community, color: 'bg-indigo-900 text-white' },
    { id: 'targets', label: t.targets, color: 'bg-purple-900 text-white' },
    { id: 'about', label: t.about, color: 'bg-stone-800 text-white' },
    { id: 'wish-wall', label: t.wishWall, color: 'bg-amber-900 text-white' },
  ];

  return (
    <>
      <aside className="hidden lg:flex fixed right-0 top-1/4 z-40 flex-col gap-2 pointer-events-auto">
        {navItems.map((item, idx) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`${item.color} flex items-center gap-2 px-4 py-2.5 rounded-l-lg shadow-md font-handwriting text-lg font-bold hover:translate-x-[-6px] transition-all border-l-4 border-amber-300`}
            style={{ transform: `rotate(${(idx % 2 === 0 ? 1 : -1) * 1.5}deg)` }}
          >
            <BookMarked className="w-4 h-4 opacity-80" />
            <span>{item.label}</span>
          </a>
        ))}
      </aside>

      <div className="fixed top-4 left-4 z-[60] pointer-events-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleLang}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFDF5] text-[#2C1810] border-2 border-[#D97706] rounded-full shadow-md hover:bg-[#FEF3C7] transition-all text-xs font-bold cursor-pointer"
        >
          <Globe className="w-4 h-4 text-[#B8252A]" />
          <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
        </button>

        {user ? (
          <div className="flex items-center gap-1.5 bg-[#B8252A] text-white px-2.5 py-1 rounded-full shadow-md text-xs font-bold">
            <button
              type="button"
              onClick={onOpenAdmin}
              title="Open Portal"
              className="flex items-center gap-1.5 px-1 py-0.5 hover:text-amber-200 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-spin" />
              <span>{isAdmin ? 'Admin Active' : 'Family Active'}</span>
            </button>

            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                title="My Profile"
                className="flex items-center gap-1 px-2 py-0.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors cursor-pointer"
              >
                <UserCircle className="w-3.5 h-3.5 text-amber-200" />
                <span>My Profile</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                signOut();
              }}
              title={t.logout}
              className="p-1 hover:bg-white/20 rounded-full transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFDF5]/90 text-stone-700 border border-stone-300 rounded-full shadow-sm hover:border-[#B8252A] hover:text-[#B8252A] transition-all text-xs font-semibold cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t.adminLogin}</span>
          </button>
        )}
      </div>

      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFDF5]/95 backdrop-blur-md border-t-2 border-[#B8252A] px-2 py-2 shadow-2xl flex items-center justify-around">
        {navItems.slice(0, 5).map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className="flex flex-col items-center text-[10px] font-bold text-stone-800 hover:text-[#B8252A] transition-colors p-1"
          >
            <span className="w-2 h-2 rounded-full bg-[#B8252A] mb-1" />
            <span className="truncate max-w-[64px]">{item.label}</span>
          </a>
        ))}
      </div>
    </>
  );
};
