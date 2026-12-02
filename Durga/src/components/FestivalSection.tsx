import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Calendar, MapPin, Clock, Edit3 } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { translations } from '../lib/translations';

interface ScheduleItem {
  time: string;
  title: string;
  desc: string;
}

interface FestivalData {
  id?: string | number;
  name: string;
  tagline: string;
  date: string;
  target_date: string;
  venue: string;
  description: string;
  schedule: ScheduleItem[];
  images: string[];
}

interface FestivalSectionProps {
  festival: FestivalData | null;
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onEdit: () => void;
}

const DEFAULT_FESTIVAL: FestivalData = {
  name: 'Maha Durga Puja 2026',
  tagline: 'Maa Aschhen... Anandame Katu Amader Dingouli',
  date: 'October 18 – October 22, 2026',
  target_date: '2026-10-18T00:00:00',
  venue: 'Durga Bari Ground & Pandal, Salt Lake Sector III, Kolkata',
  description:
    'The soul of Durga Bari! Five magical days of traditional Dhak beats, fragrant Shiuli blossoms, glowing Dhunuchi dance competitions, grand evening Arati, and authentic Mahaprasad Bhog cooked with love by club members.',
  schedule: [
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
  ],
  images: ['/images/durga_puja.jpg', '/images/dhunuchi_dance.jpg', '/images/kali_puja.jpg'],
};

export const FestivalSection: React.FC<FestivalSectionProps> = ({
  festival,
  lang,
  isAdmin,
  onEdit,
}) => {
  const t = translations[lang];
  const [liveFestival, setLiveFestival] = useState<FestivalData | null>(festival);
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  useEffect(() => {
    if (festival) {
      setLiveFestival(festival);
    }
  }, [festival]);

  useEffect(() => {
    const festRef = doc(db, 'festivals', 'next');
    const unsub = onSnapshot(
      festRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<FestivalData>;
          setLiveFestival((prev) => ({
            ...DEFAULT_FESTIVAL,
            ...(prev || {}),
            ...d,
            id: snap.id,
            schedule:
              Array.isArray(d.schedule) && d.schedule.length > 0
                ? d.schedule
                : prev?.schedule || DEFAULT_FESTIVAL.schedule,
            images:
              Array.isArray(d.images) && d.images.length > 0
                ? d.images
                : prev?.images || DEFAULT_FESTIVAL.images,
          }));
        }
      },
      () => {
        // Keep existing or fallback data on read error
      }
    );
    return unsub;
  }, []);

  const data: FestivalData = {
    ...DEFAULT_FESTIVAL,
    ...(liveFestival || {}),
    name: liveFestival?.name || DEFAULT_FESTIVAL.name,
    tagline: liveFestival?.tagline || DEFAULT_FESTIVAL.tagline,
    date: liveFestival?.date || DEFAULT_FESTIVAL.date,
    target_date: liveFestival?.target_date || DEFAULT_FESTIVAL.target_date,
    venue: liveFestival?.venue || DEFAULT_FESTIVAL.venue,
    description: liveFestival?.description ?? DEFAULT_FESTIVAL.description,
    schedule:
      Array.isArray(liveFestival?.schedule) && liveFestival.schedule.length > 0
        ? liveFestival.schedule
        : DEFAULT_FESTIVAL.schedule,
    images:
      Array.isArray(liveFestival?.images) && liveFestival.images.length > 0
        ? liveFestival.images
        : DEFAULT_FESTIVAL.images,
  };

  useEffect(() => {
    const target = new Date(data.target_date || '2026-10-18T00:00:00').getTime();

    const updateCountdown = () => {
      const now = new Date().getTime();
      const diff = target - now;

      if (diff > 0) {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft({ days, hours, mins, secs });
      } else {
        setTimeLeft({ days: 0, hours: 0, mins: 0, secs: 0 });
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [data.target_date]);

  const images = data.images.filter(Boolean);
  const safeImages = images.length > 0 ? images : ['/images/durga_puja.jpg'];
  const currentImage = safeImages[activePhotoIdx % safeImages.length];

  return (
    <section id="next-festival" className="py-20 relative paper-texture overflow-hidden">
      <div className="h-3 lal-par-border mb-12" />

      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-10 gap-4">
          <div className="relative">
            <div className="washi-tape px-4 py-1 text-xs font-bold text-red-900 inline-block mb-2">
              ✦ FESTIVAL SCRAPBOOK ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-[#B8252A]">
              {t.nextFestival}: {data.name}
            </h2>
            <p className="text-xl font-handwriting text-amber-800 font-semibold mt-1">
              "{data.tagline}"
            </p>
          </div>

          {isAdmin && (
            <button
              onClick={onEdit}
              className="flex items-center gap-2 px-4 py-2 bg-[#B8252A] text-white rounded-md font-bold text-xs shadow-md hover:bg-red-800 transition-all"
            >
              <Edit3 className="w-4 h-4" />
              <span>{t.editSection}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-6">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              <motion.div
                key={activePhotoIdx}
                initial={{ opacity: 0, scale: 0.95, rotate: -2 }}
                animate={{ opacity: 1, scale: 1, rotate: -2 }}
                transition={{ duration: 0.4 }}
                className="polaroid-card relative z-10 transform"
              >
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 washi-tape px-6 py-1 text-xs font-bold">
                  PUJA 2026
                </div>

                <div className="w-full h-80 sm:h-96 overflow-hidden rounded bg-stone-900">
                  <img
                    src={currentImage}
                    alt={data.name}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="mt-4 text-center">
                  <p className="font-handwriting text-2xl font-bold text-red-900">
                    {data.name} - Durga Bari Ground
                  </p>
                </div>
              </motion.div>

              {safeImages.length > 1 && (
                <div className="flex justify-center gap-3 mt-4">
                  {safeImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActivePhotoIdx(idx)}
                      className={`w-16 h-16 rounded overflow-hidden border-2 transition-all ${
                        idx === activePhotoIdx
                          ? 'border-[#B8252A] scale-110 shadow-md'
                          : 'border-stone-300 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#FFFDF5] border-2 border-dashed border-[#B8252A] p-6 rounded-lg shadow-lg relative torn-paper-top">
              <div className="scrapbook-stamp absolute top-4 right-4 px-2 py-0.5 text-[11px] font-bold">
                COUNTDOWN
              </div>
              <h3 className="text-lg font-bold text-stone-800 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#B8252A]" />
                <span>Mahasasthi Countdown</span>
              </h3>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-red-900 text-white p-3 rounded-md shadow">
                  <span className="text-2xl sm:text-3xl font-black font-display">
                    {timeLeft.days}
                  </span>
                  <span className="block text-[10px] uppercase tracking-wider font-semibold text-amber-200">
                    {t.countdownDays}
                  </span>
                </div>
                <div className="bg-amber-700 text-white p-3 rounded-md shadow">
                  <span className="text-2xl sm:text-3xl font-black font-display">
                    {timeLeft.hours}
                  </span>
                  <span className="block text-[10px] uppercase tracking-wider font-semibold text-amber-100">
                    {t.countdownHours}
                  </span>
                </div>
                <div className="bg-amber-600 text-white p-3 rounded-md shadow">
                  <span className="text-2xl sm:text-3xl font-black font-display">
                    {timeLeft.mins}
                  </span>
                  <span className="block text-[10px] uppercase tracking-wider font-semibold text-amber-100">
                    {t.countdownMins}
                  </span>
                </div>
                <div className="bg-stone-800 text-white p-3 rounded-md shadow">
                  <span className="text-2xl sm:text-3xl font-black font-display">
                    {timeLeft.secs}
                  </span>
                  <span className="block text-[10px] uppercase tracking-wider font-semibold text-amber-200">
                    {t.countdownSecs}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="bg-[#FFFDF5] p-6 rounded-lg border border-amber-300 shadow-md relative">
              <div className="flex items-center gap-2 text-stone-700 font-bold mb-2">
                <Calendar className="w-5 h-5 text-[#B8252A]" />
                <span>{data.date}</span>
              </div>
              <div className="flex items-start gap-2 text-stone-700 font-semibold mb-4 text-sm">
                <MapPin className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <span>{data.venue}</span>
              </div>

              <p className="text-lg font-handwriting text-stone-800 font-semibold leading-relaxed border-t border-amber-200 pt-3">
                {data.description}
              </p>
            </div>

            <div className="bg-[#FFFDF5] p-6 rounded-lg border-2 border-[#D97706]/30 shadow-lg">
              <h3 className="text-2xl font-serif-title font-bold text-[#B8252A] mb-4 border-b pb-2">
                {t.scheduleTitle}
              </h3>

              <div className="space-y-4">
                {data.schedule &&
                  data.schedule.map((item, idx) => (
                    <div key={idx} className="flex gap-4 items-start group">
                      <div className="w-3 h-3 rounded-full bg-[#B8252A] mt-1.5 shrink-0 group-hover:scale-125 transition-transform" />
                      <div>
                        <span className="inline-block px-2 py-0.5 bg-amber-100 text-amber-900 text-xs font-bold rounded mb-1">
                          {item.time}
                        </span>
                        <h4 className="text-base font-bold text-stone-900">{item.title}</h4>
                        <p className="text-xs text-stone-600 mt-0.5">{item.desc}</p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
```[cite: 24]

Would you like to share `App.tsx` (or whichever file renders `TourSection`, `CommunitySection`, `TargetsSection`, and `AboutSection`) so I can wire those up to Firestore too?
