import React, { useState, useEffect, useRef } from 'react';
import { soundSynth } from '../lib/soundSynth';
import { Volume2, VolumeX } from 'lucide-react';

// ============================================================================
// LATER WHEN YOU ADD AN MP3:
// 1. Put your file in `src/assets/dhak.mp3` (or `public/dhak.mp3`)
// 2. Uncomment the import below and set USE_MP3_AUDIO = true
// ============================================================================
// import dhakMp3 from '../assets/dhak.mp3';
const USE_MP3_AUDIO = false;
const FALLBACK_MP3_URL = '/audio/dhak-sample.mp3'; // Replace or use `dhakMp3` import above

interface AudioControlProps {
  lang: 'bn' | 'en';
}

export const AudioControl: React.FC<AudioControlProps> = ({ lang }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (USE_MP3_AUDIO) {
      // Swap `FALLBACK_MP3_URL` with `dhakMp3` once imported
      const audio = new Audio(FALLBACK_MP3_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audioRef.current = audio;

      return () => {
        audio.pause();
        audio.currentTime = 0;
        audioRef.current = null;
      };
    }

    return () => {
      soundSynth.stopDhakLoop();
    };
  }, []);

  const toggleAudio = async () => {
    if (USE_MP3_AUDIO && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      }
      return;
    }

    if (isPlaying) {
      soundSynth.stopDhakLoop();
      setIsPlaying(false);
    } else {
      soundSynth.startDhakLoop();
      setIsPlaying(true);
    }
  };

  return (
    <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
      {/* Dhak Ambient Rhythm Toggle */}
      <button
        onClick={toggleAudio}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full shadow-md transition-all text-xs font-semibold ${
          isPlaying
            ? 'bg-[#B8252A] text-white animate-pulse'
            : 'bg-[#FFFDF5] text-[#2C1810] border-2 border-[#D97706] hover:bg-[#FEF3C7]'
        }`}
      >
        {isPlaying ? (
          <>
            <Volume2 className="w-4 h-4 text-amber-300 animate-bounce" />
            <span>{lang === 'bn' ? 'ঢাক বাজছে' : 'Dhak Playing'}</span>
          </>
        ) : (
          <>
            <VolumeX className="w-4 h-4 text-amber-800" />
            <span>{lang === 'bn' ? 'ঢাক সুর' : 'Dhak Rhythm'}</span>
          </>
        )}
      </button>
    </div>
  );
};
