import React from 'react';
import { Heart } from 'lucide-react';
import { translations } from '../lib/translations';

interface FooterProps {
  lang: 'bn' | 'en';
}

export const Footer: React.FC<FooterProps> = ({ lang }) => {
  return (
    <footer className="py-12 relative bg-[#1c121e] text-stone-300 border-t-4 border-[#B8252A]">
      <div className="max-w-6xl mx-auto px-4 text-center">
        <h3 className="text-3xl font-display font-bold text-amber-300 mb-2">
          DURGA BARI
        </h3>
        <p className="text-lg font-serif-title font-semibold text-red-300 mb-6">
          দুর্গা বাড়ি • একটি পাড়া - একটি পরিবার
        </p>

        <p className="font-handwriting text-2xl text-stone-300 flex items-center justify-center gap-1.5 mb-4">
          <span>Made with</span>
          <Heart className="w-5 h-5 text-red-500 fill-red-500 inline" />
          <span>by Durga Bari family</span>
        </p>

        <div className="text-xs text-stone-500 font-semibold border-t border-stone-800 pt-6">
       © {new Date().getFullYear()} Durga Bari Parichalan Samiti. All rights reserved. Licensed under <span className="font-bold text-stone-300">MIT license</span>.
        </div>
      </div>
    </footer>
  );
};
