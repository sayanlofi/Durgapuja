import React, { useEffect, useState } from 'react';
import { Youtube, MessageCircle, Mail, Facebook, Instagram, Pencil, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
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
  isAdmin?: boolean; // kept so App.tsx keeps compiling; the real check is the signed-in admin
  onEdit?: () => void; // not needed any more
}

const normalizeExternalUrl = (url?: string): string => {
  const trimmed = (url || '').trim();
  if (!trimmed) return '#';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const DEFAULT_ABOUT =
  'Durga Bari is not just a club; it is our second home, a sanctuary of laughter, warmth, and shared nostalgic heritage. Started in 2018 by a group of close family friends, we come together to celebrate our four annual pillars: Durga Puja, Dol Jatra, Kali Puja, and our cherished annual Group Tour. From peeling devog bhog potatoes together on Sasthi morning to singing late-night Antakshari under Darjeeling stars, Durga Bari is where friendships turn into lifelong family.';

const copy = {
  bn: {
    edit: 'সম্পাদনা',
    title: 'আমাদের কথা সম্পাদনা',
    story: 'আমাদের গল্প',
    numbers: 'সংখ্যা',
    years: 'একসাথে কত বছর',
    members: 'পরিবারের সদস্য',
    pujas: 'পুজো আয়োজন',
    tours: 'ভ্রমণ',
    links: 'লিংক',
    whatsapp: 'WhatsApp গ্রুপ লিংক',
    youtube: 'YouTube চ্যানেল লিংক',
    email: 'ইমেইল',
    facebook: 'Facebook লিংক (ফাঁকা রাখলে বোতাম লুকানো থাকবে)',
    instagram: 'Instagram লিংক (ফাঁকা রাখলে বোতাম লুকানো থাকবে)',
    save: 'সংরক্ষণ করুন',
    saving: 'সংরক্ষণ হচ্ছে…',
    cancel: 'বাতিল',
    badEmail: 'সঠিক ইমেইল দিন।',
    failed: 'সংরক্ষণ করা গেল না। আবার চেষ্টা করুন।',
  },
  en: {
    edit: 'Edit',
    title: 'Edit About',
    story: 'Our story',
    numbers: 'Numbers',
    years: 'Years together',
    members: 'Family members',
    pujas: 'Pujas organised',
    tours: 'Tours made',
    links: 'Links',
    whatsapp: 'WhatsApp group link',
    youtube: 'YouTube channel link',
    email: 'Email',
    facebook: 'Facebook link (leave empty to hide the button)',
    instagram: 'Instagram link (leave empty to hide the button)',
    save: 'Save',
    saving: 'Saving…',
    cancel: 'Cancel',
    badEmail: 'Please enter a valid email address.',
    failed: 'Could not save. Please try again.',
  },
};

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-white border border-amber-300 focus:border-[#B8252A] focus:outline-none text-stone-900 text-sm';

export const AboutSection: React.FC<AboutSectionProps> = ({ settings, lang }) => {
  const t = translations[lang];
  const c = copy[lang];
  const { isAdmin } = useAuth(); // only the admin sees the edit button

  // what was just saved, shown straight away; cleared when fresh settings arrive
  const [local, setLocal] = useState<AboutSettings | null>(null);
  useEffect(() => setLocal(null), [settings]);
  const data = local ?? settings;

  const story = data?.about_story?.trim() || DEFAULT_ABOUT;

  const stats = {
    years_together: data?.stats?.years_together ?? data?.years_together ?? 8,
    active_members: data?.stats?.active_members ?? data?.active_members ?? 64,
    pujas_celebrated: data?.stats?.pujas_celebrated ?? data?.pujas_celebrated ?? 24,
    tours_completed: data?.stats?.tours_completed ?? data?.tours_completed ?? 7,
  };

  const links = {
    whatsapp: data?.social_links?.whatsapp ?? data?.whatsapp ?? 'https://chat.whatsapp.com',
    youtube: data?.social_links?.youtube ?? data?.youtube ?? 'https://youtube.com',
    email: data?.social_links?.email ?? data?.email ?? 'family@durgabari.org',
    facebook: data?.social_links?.facebook ?? data?.facebook ?? '',
    instagram: data?.social_links?.instagram ?? data?.instagram ?? '',
  };

  const cleanEmail = links.email.replace(/^mailto:/i, '').trim() || 'family@durgabari.org';

  /* ---------- editor ---------- */
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    story: '',
    years: '',
    members: '',
    pujas: '',
    tours: '',
    whatsapp: '',
    youtube: '',
    email: '',
    facebook: '',
    instagram: '',
  });

  const openEditor = () => {
    setForm({
      story: story,
      years: String(stats.years_together),
      members: String(stats.active_members),
      pujas: String(stats.pujas_celebrated),
      tours: String(stats.tours_completed),
      whatsapp: links.whatsapp,
      youtube: links.youtube,
      email: cleanEmail,
      facebook: links.facebook,
      instagram: links.instagram,
    });
    setError('');
    setEditing(true);
  };

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setEditing(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, saving]);

  const num = (v: string) => Math.max(0, Math.round(Number(v) || 0));

  const save = async () => {
    const email = form.email.replace(/^mailto:/i, '').trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError(c.badEmail);
      return;
    }
    const next: AboutSettings = {
      about_story: form.story.trim(),
      stats: {
        years_together: num(form.years),
        active_members: num(form.members),
        pujas_celebrated: num(form.pujas),
        tours_completed: num(form.tours),
      },
      social_links: {
        whatsapp: form.whatsapp.trim(),
        youtube: form.youtube.trim(),
        email,
        facebook: form.facebook.trim(),
        instagram: form.instagram.trim(),
      },
    };
    setSaving(true);
    setError('');
    try {
      await setDoc(doc(db, 'settings', 'site'), { ...next, updatedAt: serverTimestamp() }, { merge: true });
      setLocal(next);
      setEditing(false);
    } catch (err) {
      console.error('About save failed:', err);
      setError(c.failed);
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, node: React.ReactNode) => (
    <label className="block">
      <span className="block text-xs font-bold text-stone-700 mb-1">{label}</span>
      {node}
    </label>
  );

  return (
    <section id="about" className="py-20 relative paper-texture bg-[#F5EAD4]">
      <div className="max-w-5xl mx-auto px-4">
        {/* Section Header */}
        <div className="mb-8 flex items-start justify-between gap-4">
          <div>
            <div className="washi-tape px-4 py-1 text-xs font-bold text-red-900 inline-block mb-2">
              ✦ OUR STORY & FAMILY ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-stone-900">
              {t.about}
            </h2>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={openEditor}
              className="mt-2 flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-white rounded-md text-xs font-bold shadow cursor-pointer shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{c.edit}</span>
            </button>
          )}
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

      {/* admin editor */}
      {editing && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => !saving && setEditing(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={c.title}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FFFDF5] border-4 border-[#B8252A] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-serif-title font-bold text-stone-900">{c.title}</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
                aria-label={c.cancel}
                className="p-1.5 rounded-full hover:bg-stone-200 disabled:opacity-40 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {field(
              c.story,
              <textarea
                rows={6}
                maxLength={1500}
                value={form.story}
                onChange={(e) => setForm({ ...form, story: e.target.value })}
                className={`${inputCls} resize-y`}
              />
            )}

            <div>
              <p className="text-xs font-bold text-stone-700 mb-1.5">{c.numbers}</p>
              <div className="grid grid-cols-2 gap-3">
                {field(
                  c.years,
                  <input
                    type="number"
                    min={0}
                    value={form.years}
                    onChange={(e) => setForm({ ...form, years: e.target.value })}
                    className={inputCls}
                  />
                )}
                {field(
                  c.members,
                  <input
                    type="number"
                    min={0}
                    value={form.members}
                    onChange={(e) => setForm({ ...form, members: e.target.value })}
                    className={inputCls}
                  />
                )}
                {field(
                  c.pujas,
                  <input
                    type="number"
                    min={0}
                    value={form.pujas}
                    onChange={(e) => setForm({ ...form, pujas: e.target.value })}
                    className={inputCls}
                  />
                )}
                {field(
                  c.tours,
                  <input
                    type="number"
                    min={0}
                    value={form.tours}
                    onChange={(e) => setForm({ ...form, tours: e.target.value })}
                    className={inputCls}
                  />
                )}
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold text-stone-700">{c.links}</p>
              {field(
                c.whatsapp,
                <input
                  type="text"
                  value={form.whatsapp}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  placeholder="https://chat.whatsapp.com/..."
                  className={inputCls}
                />
              )}
              {field(
                c.youtube,
                <input
                  type="text"
                  value={form.youtube}
                  onChange={(e) => setForm({ ...form, youtube: e.target.value })}
                  placeholder="https://youtube.com/@..."
                  className={inputCls}
                />
              )}
              {field(
                c.email,
                <input
                  type="text"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="family@example.com"
                  className={inputCls}
                />
              )}
              {field(
                c.facebook,
                <input
                  type="text"
                  value={form.facebook}
                  onChange={(e) => setForm({ ...form, facebook: e.target.value })}
                  className={inputCls}
                />
              )}
              {field(
                c.instagram,
                <input
                  type="text"
                  value={form.instagram}
                  onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                  className={inputCls}
                />
              )}
            </div>

            {error && (
              <div role="alert" className="rounded bg-red-50 border border-red-300 text-red-900 text-xs font-bold p-2.5">
                {error}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="flex-1 py-2.5 rounded-lg bg-[#B8252A] hover:bg-red-800 disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
              >
                {saving ? c.saving : c.save}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
                className="px-4 py-2.5 rounded-lg bg-stone-200 hover:bg-stone-300 disabled:opacity-60 text-stone-900 font-bold text-sm cursor-pointer"
              >
                {c.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
