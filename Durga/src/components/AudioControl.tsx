import React, { useState, useEffect } from 'react';
import { soundSynth } from '../lib/soundSynth';
import { Volume2, VolumeX, Disc } from 'lucide-react';

interface AudioControlProps {
  lang: 'bn' | 'en';
}

export const AudioControl: React.FC<AudioControlProps> = ({ lang }) => {
  const [isPlaying, setIsPlaying] = useState(false);

  const toggleAudio = () => {
    if (isPlaying) {
      soundSynth.stopDhakLoop();
      setIsPlaying(false);
    } else {
      soundSynth.startDhakLoop();
      soundSynth.playConchSound();
      setIsPlaying(true);
    }
  };

  const playConchOnly = () => {
    soundSynth.playConchSound();
  };

  return (
    <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
      {/* Conch Shell Quick Sound Button */}
      <button
        onClick={playConchOnly}
        title={lang === 'bn' ? 'শঙ্খ ধ্বনি বাজান' : 'Blow Conch Shell'}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFDF5] text-[#B8252A] border-2 border-[#B8252A] rounded-full shadow-md hover:bg-[#B8252A] hover:text-white transition-all text-xs font-semibold"
      >
        <Disc className="w-3.5 h-3.5 animate-spin-slow" />
        <span>{lang === 'bn' ? 'শঙ্খ' : 'Conch'}</span>
      </button>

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
