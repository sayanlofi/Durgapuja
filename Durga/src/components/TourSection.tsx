import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plane, Calendar, IndianRupee, Edit3, Navigation } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { translations } from '../lib/translations';

interface RoutePoint {
  place: string;
  lat?: number;
  lng?: number;
  day: string;
}

interface TourData {
  id?: string | number;
  destination: string;
  dates: string;
  budget: string;
  meeting_point: string;
  description: string;
  route_points: RoutePoint[];
  images: string[];
}

interface TourSectionProps {
  tour: TourData | null;
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onEdit: () => void;
}

const DEFAULT_TOUR: TourData = {
  destination: 'Darjeeling, Kurseong & Mirik Hills',
  dates: 'November 12 – November 17, 2026',
  budget: '14,500 / person (All inclusive: Stay, Food & Sightseeing)',
  meeting_point: 'Sealdah Railway Station Platform No. 9 @ 08:30 PM',
  description:
    'Pack your woolens, acoustic guitars, and cards! Our annual group adventure takes us to the misty pine forests of Darjeeling and Kurseong. Enjoy morning hot chai overlooking Kanchenjunga sunrise, cozy bonfire music nights, and scenic toy train rides.',
  route_points: [
    { place: 'Kolkata (Sealdah)', lat: 22.5726, lng: 88.3639, day: 'Day 1 Departure' },
    { place: 'NJP Station', lat: 26.6834, lng: 88.4418, day: 'Day 2 Morning' },
    { place: 'Kurseong Tea Estate', lat: 26.8812, lng: 88.278, day: 'Day 2 Stay' },
    { place: 'Darjeeling Mall', lat: 27.041, lng: 88.2663, day: 'Day 3-4 Stay' },
    { place: 'Mirik Lake', lat: 26.8893, lng: 88.1818, day: 'Day 5 Excursion' },
  ],
  images: ['/images/tour_mountains.jpg', '/images/dol_holi.jpg'],
};

export const TourSection: React.FC<TourSectionProps> = ({ tour, lang, isAdmin, onEdit }) => {
  const t = translations[lang];
  const [liveTour, setLiveTour] = useState<TourData | null>(tour);

  useEffect(() => {
    if (tour) {
      setLiveTour(tour);
    }
  }, [tour]);

  useEffect(() => {
    const tourRef = doc(db, 'tours', 'next');
    const unsub = onSnapshot(
      tourRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<TourData>;
          setLiveTour((prev) => ({
            ...DEFAULT_TOUR,
            ...(prev || {}),
            ...d,
            id: snap.id,
            route_points:
              Array.isArray(d.route_points) && d.route_points.length > 0
                ? d.route_points
                : prev?.route_points && prev.route_points.length > 0
                  ? prev.route_points
                  : DEFAULT_TOUR.route_points,
            images:
              Array.isArray(d.images) && d.images.length > 0
                ? d.images
                : prev?.images && prev.images.length > 0
                  ? prev.images
                  : DEFAULT_TOUR.images,
          }));
        }
      },
      () => {
        // Keep existing or fallback data on read error
      }
    );
    return unsub;
  }, []);

  const data: TourData = {
    ...DEFAULT_TOUR,
    ...(liveTour || {}),
    destination: liveTour?.destination || DEFAULT_TOUR.destination,
    dates: liveTour?.dates || DEFAULT_TOUR.dates,
    budget: liveTour?.budget || DEFAULT_TOUR.budget,
    meeting_point: liveTour?.meeting_point || DEFAULT_TOUR.meeting_point,
    description: liveTour?.description ?? DEFAULT_TOUR.description,
    route_points:
      Array.isArray(liveTour?.route_points) && liveTour.route_points.length > 0
        ? liveTour.route_points
        : DEFAULT_TOUR.route_points,
    images:
      Array.isArray(liveTour?.images) && liveTour.images.length > 0
        ? liveTour.images
        : DEFAULT_TOUR.images,
  };

  return (
    <section id="next-tour" className="py-20 relative paper-texture bg-[#F7EEDD]">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-10 gap-4">
          <div>
            <div className="washi-tape-alt px-4 py-1 text-xs font-bold text-red-900 inline-block mb-2">
              ✦ ANNUAL GROUP TOUR DIARY ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-amber-900">
              {t.nextTour}: {data.destination}
            </h2>
          </div>

          {isAdmin && (
            <button
              onClick={onEdit}
              className="flex items-center gap-2 px-4 py-2 bg-amber-800 text-white rounded-md font-bold text-xs shadow-md hover:bg-amber-900 transition-all"
            >
              <Edit3 className="w-4 h-4" />
              <span>{t.editSection}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-[#FFFDF5] border-2 border-dashed border-amber-700 p-6 rounded-lg shadow-xl relative overflow-hidden transform -rotate-1">
              <div className="scrapbook-stamp-green absolute top-4 right-4 px-3 py-1 text-xs font-bold">
                BOARDING PASS
              </div>

              <div className="flex items-center gap-3 border-b border-amber-200 pb-4 mb-4">
                <div className="w-10 h-10 rounded-full bg-amber-800 text-white flex items-center justify-center font-bold">
                  <Plane className="w-5 h-5 transform rotate-45" />
                </div>
                <div>
                  <h3 className="text-xs uppercase font-bold tracking-widest text-stone-500">
                    DURGA BARI TOUR EXCURSION
                  </h3>
                  <p className="text-xl font-bold text-amber-900">{data.destination}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs font-semibold text-stone-800 mb-4">
                <div>
                  <span className="text-stone-500 block text-[10px] uppercase">{t.dates}</span>
                  <span className="flex items-center gap-1 text-amber-900 font-bold">
                    <Calendar className="w-3.5 h-3.5 text-amber-700" />
                    {data.dates}
                  </span>
                </div>
                <div>
                  <span className="text-stone-500 block text-[10px] uppercase">{t.budget}</span>
                  <span className="flex items-center gap-1 text-emerald-800 font-bold">
                    <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                    {data.budget}
                  </span>
                </div>
              </div>

              <div className="bg-amber-50 p-3 rounded border border-amber-200 text-xs">
                <span className="text-stone-500 block text-[10px] uppercase font-bold mb-1">
                  {t.meetingPoint}
                </span>
                <span className="text-stone-800 font-bold">{data.meeting_point}</span>
              </div>
            </div>

            <div className="polaroid-card transform rotate-2">
              <div className="w-full h-64 overflow-hidden rounded">
                <img
                  src={data.images && data.images[0] ? data.images[0] : '/images/tour_mountains.jpg'}
                  alt={data.destination}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
              </div>
              <p className="font-handwriting text-2xl font-bold text-center text-amber-900 mt-3">
                Postcard from {data.destination}
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="bg-[#FFFDF5] p-6 rounded-lg border-2 border-amber-300 shadow-lg">
              <h3 className="text-2xl font-serif-title font-bold text-amber-900 mb-3 flex items-center gap-2">
                <Navigation className="w-5 h-5 text-red-700" />
                <span>Tour Story & Route</span>
              </h3>

              <p className="font-handwriting text-xl text-stone-800 font-semibold leading-relaxed mb-6">
                {data.description}
              </p>

              <div className="border-t border-amber-200 pt-4">
                <h4 className="text-xs uppercase tracking-wider font-bold text-stone-500 mb-4">
                  JOURNEY ROUTE STATIONS
                </h4>

                <div className="space-y-4 relative pl-6 border-l-2 border-dashed border-amber-600">
                  {data.route_points.map((pt, idx) => (
                    <motion.div
                      key={`${pt.place}-${idx}`}
                      initial={{ opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: idx * 0.1 }}
                      className="relative flex items-center justify-between"
                    >
                      <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-amber-800 border-2 border-white shadow" />
                      <div>
                        <span className="text-sm font-bold text-stone-900">{pt.place}</span>
                        <span className="block text-[11px] text-stone-500 font-semibold">
                          {pt.day}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-900 text-[10px] font-bold rounded">
                        Stop {idx + 1}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
