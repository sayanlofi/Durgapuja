import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Edit3 } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { translations } from '../lib/translations';

interface Member {
  id: number | string;
  name: string;
  role: string;
  photo_url: string;
  quote: string;
  order_index?: number;
  email?: string;
}

interface CommunitySectionProps {
  members: Member[];
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onEdit: () => void;
}

const formatNameWithNickname = (name: string, nickname?: string): string => {
  const cleanName = (name || '').trim();
  const cleanNick = (nickname || '').trim();
  if (!cleanNick) return cleanName;
  if (cleanName.includes(`( ${cleanNick} )`) || cleanName.includes(`(${cleanNick})`)) {
    return cleanName;
  }
  return `${cleanName} ( ${cleanNick} )`;
};

export const CommunitySection: React.FC<CommunitySectionProps> = ({
  members,
  lang,
  isAdmin,
  onEdit,
}) => {
  const t = translations[lang];
  const [isPaused, setIsPaused] = useState(false);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [syncedMembers, setSyncedMembers] = useState<Member[]>([]);

  const defaultMembers: Member[] = [
    {
      id: 1,
      name: 'Sourav Mukherjee',
      role: 'Club President & Lead Dhaki',
      photo_url: '/images/member2.jpg',
      quote: 'Durga Bari is where my heart beats loudest during Sasthi morning dhak rhythms.',
      order_index: 1,
    },
    {
      id: 2,
      name: 'Anindita Roy',
      role: 'Cultural Secretary & Bhog Lead',
      photo_url: '/images/member1.jpg',
      quote: 'Cooking Payesh for 200 members with aunty gang is my happiest annual ritual!',
      order_index: 2,
    },
    {
      id: 3,
      name: 'Prabir Banerji',
      role: 'Senior Trustee & Tour Organiser',
      photo_url: '/images/member3.jpg',
      quote: 'Traveling together creates bonds stronger than blood. Durga Bari is family.',
      order_index: 3,
    },
    {
      id: 4,
      name: 'Tiyasa Sengupta',
      role: 'Youth Coordinator & Alpona Artist',
      photo_url: '/images/member1.jpg',
      quote: 'Designing the 40ft sasthi Alpona with late night chai is pure magic.',
      order_index: 4,
    },
    {
      id: 5,
      name: 'Debasis Dasgupta',
      role: 'Treasurer & Sound Lead',
      photo_url: '/images/member2.jpg',
      quote: 'Every rupee spent here brings 100 Smiles in our community.',
      order_index: 5,
    },
    {
      id: 6,
      name: 'Mousumi & Biplab Bose',
      role: 'Decoration Leads',
      photo_url: '/images/member3.jpg',
      quote: 'Transforming raw bamboo into a lit pandal gives us tears of joy.',
      order_index: 6,
    },
  ];

  useEffect(() => {
    let active = true;

    const mergeProfilesAndMembers = async () => {
      const baseList = members && members.length > 0 ? members : defaultMembers;

      try {
        const [profSnap, famSnap] = await Promise.all([
          getDocs(collection(db, 'user_profiles')).catch(() => null),
          getDocs(collection(db, 'family_allowlist')).catch(() => null),
        ]);

        const profileMap = new Map<
          string,
          { name?: string; nickname?: string; photoUrl?: string }
        >();

        famSnap?.docs.forEach((d) => {
          const data = d.data();
          const em = (data.email || '').trim().toLowerCase();
          if (em) {
            profileMap.set(em, {
              name: data.name,
              nickname: data.nickname,
              photoUrl: data.photoUrl,
            });
          }
        });

        profSnap?.docs.forEach((d) => {
          const data = d.data();
          const em = (data.email || '').trim().toLowerCase();
          if (em) {
            const existing = profileMap.get(em) || {};
            profileMap.set(em, {
              name: data.name || existing.name,
              nickname: data.nickname !== undefined ? data.nickname : existing.nickname,
              photoUrl: data.photoUrl || existing.photoUrl,
            });
          }
        });

        const updatedBase = baseList.map((mem) => {
          const matchedProfile = Array.from(profileMap.entries()).find(([em, prof]) => {
            if (mem.email && mem.email.toLowerCase() === em) return true;
            const baseMemberName = (mem.name || '').split('(')[0].trim().toLowerCase();
            const profBaseName = (prof.name || '').trim().toLowerCase();
            return profBaseName && baseMemberName === profBaseName;
          });

          if (!matchedProfile) return mem;
          const [, prof] = matchedProfile;
          const resolvedName = prof.name || mem.name;

          return {
            ...mem,
            name: formatNameWithNickname(resolvedName, prof.nickname),
            photo_url: prof.photoUrl || mem.photo_url || '/images/member1.jpg',
          };
        });

        const existingKeys = new Set(
          updatedBase.map((m) => `${(m.email || '').toLowerCase()}|${m.name.toLowerCase()}`)
        );

        const extraFamilyCards: Member[] = [];
        profileMap.forEach((prof, em) => {
          const label = formatNameWithNickname(prof.name || em.split('@')[0], prof.nickname);
          const key = `${em}|${label.toLowerCase()}`;
          const alreadyIncluded = updatedBase.some(
            (m) =>
              (m.email && m.email.toLowerCase() === em) ||
              m.name.toLowerCase().includes((prof.name || '___').trim().toLowerCase())
          );
          if (!existingKeys.has(key) && !alreadyIncluded && prof.name) {
            existingKeys.add(key);
            extraFamilyCards.push({
              id: `family-${em}`,
              name: label,
              role: 'Family Member',
              photo_url: prof.photoUrl || '/images/member1.jpg',
              quote: 'Proud member of Durga Bari Poribar.',
              email: em,
            });
          }
        });

        if (active) {
          setSyncedMembers([...updatedBase, ...extraFamilyCards]);
        }
      } catch {
        if (active) {
          setSyncedMembers(baseList);
        }
      }
    };

    mergeProfilesAndMembers();
    return () => {
      active = false;
    };
  }, [members]);

  const memberList = syncedMembers.length > 0 ? syncedMembers : members?.length ? members : defaultMembers;

  const col1 = memberList.filter((_, i) => i % 3 === 0);
  const col2 = memberList.filter((_, i) => i % 3 === 1);
  const col3 = memberList.filter((_, i) => i % 3 === 2);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!isPaused && memberList.length > 0) {
        setSpotlightIdx((prev) => (prev + 1) % memberList.length);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [isPaused, memberList.length]);

  return (
    <section
      id="community"
      className="py-20 relative paper-texture bg-[#18111e] text-white overflow-hidden"
    >
      <div className="max-w-6xl mx-auto px-4 relative z-10">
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
              type="button"
              onClick={onEdit}
              className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-stone-900 rounded-md font-bold text-xs shadow-md hover:bg-amber-500 transition-all cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              <span>{t.editSection}</span>
            </button>
          )}
        </div>

        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="relative min-h-[500px] border-2 border-amber-500/30 rounded-2xl p-6 bg-purple-950/40 backdrop-blur-md overflow-hidden transform perspective-1000 rotate-x-2"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
