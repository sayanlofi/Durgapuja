import React from 'react';
import { Youtube, MessageCircle, Mail, Facebook, Instagram } from 'lucide-react';
import { translations } from '../lib/translations';

export interface AboutSettings {
  about_story?: string;
  stats?: {
    years_together?: number;
    active_members?: number;
    pujas_celebrated?: number;
    tours_completed?: number;
  };
  social_links?: {
    youtube?: string;
    whatsapp?: string;
    email?: string;
    facebook?: string;
    instagram?: string;
  };
  // Optional fallback keys in case settings are stored flat
  years_together?: number;
  active_members?: number;
  pujas_celebrated?: number;
  tours_completed?: number;
  youtube?: string;
  whatsapp?: string;
  email?: string;
  facebook?: string;
  instagram?: string;
}

interface AboutSectionProps {
  settings: AboutSettings | null;
  lang: 'bn' | 'en';
}

const normalizeExternalUrl = (url?: string): string => {
  const trimmed = (url || '').trim();
  if (!trimmed) return '#';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

export const AboutSection: React.FC<AboutSectionProps> = ({ settings, lang }) => {
  const t = translations[lang];

  const defaultAbout =
    'Durga Bari is not just a club; it is our second home, a sanctuary of laughter, warmth, and shared nostalgic heritage. Started in 2018 by a group of close family friends, we come together to celebrate our four annual pillars: Durga Puja, Dol Jatra, Kali Puja, and our cherished annual Group Tour. From peeling devog bhog potatoes together on Sasthi morning to singing late-night Antakshari under Darjeeling stars, Durga Bari is where friendships turn into lifelong family.';

  const story = settings?.about_story?.trim() || defaultAbout;

  const stats = {
    years_together: settings?.stats?.years_together ?? settings?.years_together ?? 8,
    active_members: settings?.stats?.active_members ?? settings?.active_members ?? 64,
    pujas_celebrated: settings?.stats?.pujas_celebrated ?? settings?.pujas_celebrated ?? 24,
    tours_completed: settings?.stats?.tours_completed ?? settings?.tours_completed ?? 7,
  };

  const links = {
    whatsapp: settings?.social_links?.whatsapp ?? settings?.whatsapp ?? 'https://chat.whatsapp.com',
    youtube: settings?.social_links?.youtube ?? settings?.youtube ?? 'https://youtube.com',
    email: settings?.social_links?.email ?? settings?.email ?? 'family@durgabari.org',
    facebook: settings?.social_links?.facebook ?? settings?.facebook ?? '',
    instagram: settings?.social_links?.instagram ?? settings?.instagram ?? '',
  };

  const cleanEmail = links.email.replace(/^mailto:/i, '').trim() || 'family@durgabari.org';

  return (
    <section id="about" className="py-20 relative paper-texture bg-[#F5EAD4]">
      <div className="max-w-5xl mx-auto px-4">
        {/* Section Header */}
        <div className="mb-8">
          <div className="washi-tape px-4 py-1 text-xs font-bold text-red-900 inline-block mb-2">
            ✦ OUR STORY & FAMILY ✦
          </div>
          <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-stone-900">
            {t.about}
          </h2>
        </div>

        {/* Notebook Story Page */}
        <div className="bg-[#FFFDF5] p-8 sm:p-12 rounded-xl border-2 border-stone-300 shadow-xl relative mb-12 transform -rotate-1">
          <div className="absolute -top-4 right-12 washi-tape-alt px-6 py-1 text-xs font-bold">
            ABOUT DURGA BARI
          </div>

          <p className="font-handwriting text-2xl sm:text-3xl text-stone-800 font-bold leading-relaxed">
            "{story}"
          </p>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-12">
          <div className="bg-[#FFFDF5] p-6 rounded-lg border border-amber-300 shadow text-center">
            <span className="text-3xl sm:text-4xl font-black font-display text-[#B8252A]">
              {stats.years_together}+
            </span>
            <span className="block text-xs font-bold text-stone-600 uppercase mt-1">
              Years Together
            </span>
          </div>

          <div className="bg-[#FFFDF5] p-6 rounded-lg border border-amber-300 shadow text-center">
            <span className="text-3xl sm:text-4xl font-black font-display text-amber-800">
              {stats.active_members}+
            </span>
            <span className="block text-xs font-bold text-stone-600 uppercase mt-1">
              Family Members
            </span>
          </div>

          <div className="bg-[#FFFDF5] p-6 rounded-lg border border-amber-300 shadow text-center">
            <span className="text-3xl sm:text-4xl font-black font-display text-emerald-800">
              {stats.pujas_celebrated}
            </span>
            <span className="block text-xs font-bold text-stone-600 uppercase mt-1">
              Pujas Organised
            </span>
          </div>

          <div className="bg-[#FFFDF5] p-6 rounded-lg border border-amber-300 shadow text-center">
            <span className="text-3xl sm:text-4xl font-black font-display text-purple-900">
              {stats.tours_completed}
            </span>
            <span className="block text-xs font-bold text-stone-600 uppercase mt-1">
              Tours Made
            </span>
          </div>
        </div>

        {/* Social Link Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <a
            href={normalizeExternalUrl(links.whatsapp)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-700 text-white rounded-full font-bold text-xs shadow hover:bg-emerald-800 transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Group</span>
          </a>

          <a
            href={normalizeExternalUrl(links.youtube)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-5 py-2.5 bg-red-700 text-white rounded-full font-bold text-xs shadow hover:bg-red-800 transition-all"
          >
            <Youtube className="w-4 h-4" />
            <span>YouTube Channel</span>
          </a>

          <a
            href={`mailto:${cleanEmail}`}
            className="flex items-center gap-2 px-5 py-2.5 bg-amber-800 text-white rounded-full font-bold text-xs shadow hover:bg-amber-900 transition-all"
          >
            <Mail className="w-4 h-4" />
            <span>Email Us</span>
          </a>

          {links.facebook.trim() && (
            <a
              href={normalizeExternalUrl(links.facebook)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-700 text-white rounded-full font-bold text-xs shadow hover:bg-blue-800 transition-all"
            >
              <Facebook className="w-4 h-4" />
              <span>Facebook</span>
            </a>
          )}

          {links.instagram.trim() && (
            <a
              href={normalizeExternalUrl(links.instagram)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-5 py-2.5 bg-pink-700 text-white rounded-full font-bold text-xs shadow hover:bg-pink-800 transition-all"
            >
              <Instagram className="w-4 h-4" />
              <span>Instagram</span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
};
