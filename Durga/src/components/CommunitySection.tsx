import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Users, Edit3, Heart } from 'lucide-react';
import { translations } from '../lib/translations';

interface Member {
  id: number;
  name: string;
  role: string;
  photo_url: string;
  quote: string;
  order_index: number;
}

interface CommunitySectionProps {
  members: Member[];
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onEdit: () => void;
}

export const CommunitySection: React.FC<CommunitySectionProps> = ({ members, lang, isAdmin, onEdit }) => {
  const t = translations[lang];
  const [isPaused, setIsPaused] = useState(false);
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  const defaultMembers: Member[] = [
    { id: 1, name: 'Sourav Mukherjee', role: 'Club President & Lead Dhaki', photo_url: '/images/member2.jpg', quote: 'Durga Bari is where my heart beats loudest during Sasthi morning dhak rhythms.', order_index: 1 },
    { id: 2, name: 'Anindita Roy', role: 'Cultural Secretary & Bhog Lead', photo_url: '/images/member1.jpg', quote: 'Cooking Payesh for 200 members with aunty gang is my happiest annual ritual!', order_index: 2 },
    { id: 3, name: 'Prabir Banerji', role: 'Senior Trustee & Tour Organiser', photo_url: '/images/member3.jpg', quote: 'Traveling together creates bonds stronger than blood. Durga Bari is family.', order_index: 3 },
    { id: 4, name: 'Tiyasa Sengupta', role: 'Youth Coordinator & Alpona Artist', photo_url: '/images/member1.jpg', quote: 'Designing the 40ft sasthi Alpona with late night chai is pure magic.', order_index: 4 },
    { id: 5, name: 'Debasis Dasgupta', role: 'Treasurer & Sound Lead', photo_url: '/images/member2.jpg', quote: 'Every rupee spent here brings 100 Smiles in our community.', order_index: 5 },
    { id: 6, name: 'Mousumi & Biplab Bose', role: 'Decoration Leads', photo_url: '/images/member3.jpg', quote: 'Transforming raw bamboo into a lit pandal gives us tears of joy.', order_index: 6 }
  ];

  const memberList = members && members.length > 0 ? members : defaultMembers;

  // Split members into 3 vertical columns for 3D marquee
  const col1 = memberList.filter((_, i) => i % 3 === 0);
  const col2 = memberList.filter((_, i) => i % 3 === 1);
  const col3 = memberList.filter((_, i) => i % 3 === 2);

  // Spotlight rotation every 4 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      if (!isPaused && memberList.length > 0) {
        setSpotlightIdx(prev => (prev + 1) % memberList.length);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [isPaused, memberList.length]);

  return (
    <section id="community" className="py-20 relative paper-texture bg-[#18111e] text-white overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 relative z-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-4">
          <div>
            <div className="washi-tape px-4 py-1 text-xs font-bold text-amber-900 inline-block mb-2">
              ✦ DURGA BARI PORIBAR ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-amber-300">
              {t.community}
            </h2>
          </div>

          {isAdmin && (
            <button
              onClick={onEdit}
              className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-stone-900 rounded-md font-bold text-xs shadow-md hover:bg-amber-500 transition-all"
            >
              <Edit3 className="w-4 h-4" />
              <span>{t.editSection}</span>
            </button>
          )}
        </div>

        {/* 3D Tilted Panel Container */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="relative min-h-[500px] border-2 border-amber-500/30 rounded-2xl p-6 bg-purple-950/40 backdrop-blur-md overflow-hidden transform perspective-1000 rotate-x-2"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Column 1 */}
            <div className="space-y-6">
              {col1.map((mem) => {
                const isSpotlight = memberList[spotlightIdx]?.id === mem.id;
                return (
                  <motion.div
                    key={mem.id}
                    animate={{ scale: isSpotlight ? 1.05 : 1 }}
                    className={`p-4 rounded-xl border transition-all ${
                      isSpotlight
                        ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_25px_rgba(244,162,89,0.4)]'
                        : 'bg-stone-900/80 border-stone-700 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={mem.photo_url || '/images/member1.jpg'}
                        alt={mem.name}
                        className="w-16 h-16 rounded-full object-cover border-2 border-amber-400"
                      />
                      <div>
                        <h4 className="font-bold text-amber-200 text-lg">{mem.name}</h4>
                        <span className="text-xs text-amber-400/80 font-semibold">{mem.role}</span>
                      </div>
                    </div>
                    <p className="font-handwriting text-xl text-stone-200 mt-3 italic">
                      "{mem.quote}"
                    </p>
                  </motion.div>
                );
              })}
            </div>

            {/* Column 2 */}
            <div className="space-y-6 md:translate-y-6">
              {col2.map((mem) => {
                const isSpotlight = memberList[spotlightIdx]?.id === mem.id;
                return (
                  <motion.div
                    key={mem.id}
                    animate={{ scale: isSpotlight ? 1.05 : 1 }}
                    className={`p-4 rounded-xl border transition-all ${
                      isSpotlight
                        ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_25px_rgba(244,162,89,0.4)]'
                        : 'bg-stone-900/80 border-stone-700 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={mem.photo_url || '/images/member2.jpg'}
                        alt={mem.name}
                        className="w-16 h-16 rounded-full object-cover border-2 border-amber-400"
                      />
                      <div>
                        <h4 className="font-bold text-amber-200 text-lg">{mem.name}</h4>
                        <span className="text-xs text-amber-400/80 font-semibold">{mem.role}</span>
                      </div>
                    </div>
                    <p className="font-handwriting text-xl text-stone-200 mt-3 italic">
                      "{mem.quote}"
                    </p>
                  </motion.div>
                );
              })}
            </div>

            {/* Column 3 */}
            <div className="space-y-6 md:-translate-y-3">
              {col3.map((mem) => {
                const isSpotlight = memberList[spotlightIdx]?.id === mem.id;
                return (
                  <motion.div
                    key={mem.id}
                    animate={{ scale: isSpotlight ? 1.05 : 1 }}
                    className={`p-4 rounded-xl border transition-all ${
                      isSpotlight
                        ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_25px_rgba(244,162,89,0.4)]'
                        : 'bg-stone-900/80 border-stone-700 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={mem.photo_url || '/images/member3.jpg'}
                        alt={mem.name}
                        className="w-16 h-16 rounded-full object-cover border-2 border-amber-400"
                      />
                      <div>
                        <h4 className="font-bold text-amber-200 text-lg">{mem.name}</h4>
                        <span className="text-xs text-amber-400/80 font-semibold">{mem.role}</span>
                      </div>
                    </div>
                    <p className="font-handwriting text-xl text-stone-200 mt-3 italic">
                      "{mem.quote}"
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
