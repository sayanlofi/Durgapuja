import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, ChevronLeft, ChevronRight, X, Edit3, Plus, Trash2 } from 'lucide-react';
import { translations } from '../lib/translations';

interface Album {
  id: number;
  title: string;
  year: number;
  type: string;
  cover_image: string;
  photos: string[];
}

interface MemoriesSectionProps {
  albums: Album[];
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onEdit: () => void;
}

export const MemoriesSection: React.FC<MemoriesSectionProps> = ({ albums, lang, isAdmin, onEdit }) => {
  const t = translations[lang];
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const defaultAlbums: Album[] = [
    {
      id: 1,
      title: 'Maha Durga Puja 2025 Memories',
      year: 2025,
      type: 'durga_puja',
      cover_image: '/images/durga_puja.jpg',
      photos: ['/images/durga_puja.jpg', '/images/dhunuchi_dance.jpg', '/images/kali_puja.jpg']
    },
    {
      id: 2,
      title: 'Spring Dol Utsav & Abir Khela 2025',
      year: 2025,
      type: 'dol',
      cover_image: '/images/dol_holi.jpg',
      photos: ['/images/dol_holi.jpg', '/images/durga_puja.jpg']
    },
    {
      id: 3,
      title: 'Misty North Bengal Hills Tour 2024',
      year: 2024,
      type: 'tour',
      cover_image: '/images/tour_mountains.jpg',
      photos: ['/images/tour_mountains.jpg', '/images/dol_holi.jpg']
    }
  ];

  const albumList = albums && albums.length > 0 ? albums : defaultAlbums;

  const filteredAlbums = activeFilter === 'all'
    ? albumList
    : albumList.filter(a => a.type === activeFilter || a.year.toString() === activeFilter);

  return (
    <section id="memories" className="py-20 relative paper-texture">
      <div className="max-w-6xl mx-auto px-4">
        {/* Section Title */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
          <div>
            <div className="washi-tape px-4 py-1 text-xs font-bold text-emerald-900 inline-block mb-2">
              ✦ PHOTO DIARY ALBUMS ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-emerald-900">
              {t.memories}
            </h2>
          </div>

          {isAdmin && (
            <button
              onClick={onEdit}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-800 text-white rounded-md font-bold text-xs shadow-md hover:bg-emerald-900 transition-all"
            >
              <Edit3 className="w-4 h-4" />
              <span>{t.editSection}</span>
            </button>
          )}
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-2 mb-10">
          {['all', 'durga_puja', 'dol', 'tour', '2025', '2024'].map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                activeFilter === filter
                  ? 'bg-emerald-800 text-white shadow-md'
                  : 'bg-[#FFFDF5] text-stone-700 border border-stone-300 hover:border-emerald-800'
              }`}
            >
              {filter === 'all' ? 'All Albums' : filter.replace('_', ' ').toUpperCase()}
            </button>
          ))}
        </div>

        {/* 3D Interactive Album Book Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredAlbums.map((album, idx) => (
            <motion.div
              key={album.id || idx}
              whileHover={{ y: -8, rotateY: 8 }}
              transition={{ type: 'spring', stiffness: 200, damping: 15 }}
              onClick={() => setSelectedAlbum(album)}
              className="cursor-pointer group relative bg-[#FFFDF5] rounded-r-xl border-l-8 border-emerald-900 p-4 shadow-xl border border-stone-300 transform perspective-1000"
            >
              {/* Album Spine & Tape */}
              <div className="absolute top-2 left-2 washi-tape px-3 py-0.5 text-[10px] font-bold">
                {album.year}
              </div>

              <div className="w-full h-52 overflow-hidden rounded shadow-inner mb-4 bg-stone-900 mt-4">
                <img
                  src={album.cover_image || '/images/durga_puja.jpg'}
                  alt={album.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
              </div>

              <h3 className="font-handwriting text-2xl font-bold text-emerald-950 group-hover:text-emerald-700 transition-colors">
                {album.title}
              </h3>
              <p className="text-xs font-semibold text-stone-500 mt-1 flex items-center justify-between">
                <span>{album.photos ? album.photos.length : 0} Memory Photos</span>
                <span className="text-emerald-700 underline font-bold">{t.viewPhotos} →</span>
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Album Page-Flip & Lightbox Modal */}
      <AnimatePresence>
        {selectedAlbum && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div className="bg-[#FFFDF5] w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg p-6 relative border-4 border-emerald-900 shadow-2xl">
              <button
                onClick={() => setSelectedAlbum(null)}
                className="absolute top-4 right-4 p-2 bg-stone-200 text-stone-800 rounded-full hover:bg-red-700 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="mb-6">
                <span className="washi-tape px-4 py-1 text-xs font-bold text-emerald-900">
                  {selectedAlbum.year} • ALBUM
                </span>
                <h3 className="text-3xl font-serif-title font-bold text-emerald-900 mt-2">
                  {selectedAlbum.title}
                </h3>
              </div>

              {/* Photo Grid inside Album */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {selectedAlbum.photos && selectedAlbum.photos.map((photo, idx) => (
                  <div
                    key={idx}
                    onClick={() => setActivePhotoIdx(idx)}
                    className="polaroid-card cursor-pointer hover:scale-105 transition-transform"
                  >
                    <div className="w-full h-44 overflow-hidden rounded">
                      <img src={photo} alt="Album memory" className="w-full h-full object-cover" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Single Photo Zoom Lightbox Modal */}
      <AnimatePresence>
        {selectedAlbum && activePhotoIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          >
            <button
              onClick={() => setActivePhotoIdx(null)}
              className="absolute top-6 right-6 p-3 bg-white/20 text-white rounded-full hover:bg-red-600 transition-colors z-10"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Left Prev Arrow */}
            {activePhotoIdx > 0 && (
              <button
                onClick={() => setActivePhotoIdx(prev => (prev !== null ? prev - 1 : 0))}
                className="absolute left-4 p-3 bg-white/20 text-white rounded-full hover:bg-white/40 transition-colors"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <div className="max-w-4xl max-h-[85vh] p-2">
              <img
                src={selectedAlbum.photos[activePhotoIdx]}
                alt="Zoomed memory"
                className="max-w-full max-h-[80vh] object-contain rounded shadow-2xl border-4 border-white"
              />
              <p className="text-center text-stone-300 font-handwriting text-2xl mt-4">
                {selectedAlbum.title} • ({activePhotoIdx + 1} of {selectedAlbum.photos.length})
              </p>
            </div>

            {/* Right Next Arrow */}
            {activePhotoIdx < selectedAlbum.photos.length - 1 && (
              <button
                onClick={() => setActivePhotoIdx(prev => (prev !== null ? prev + 1 : 0))}
                className="absolute right-4 p-3 bg-white/20 text-white rounded-full hover:bg-white/40 transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
