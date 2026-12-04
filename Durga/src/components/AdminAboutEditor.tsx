import React, { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { AboutSettings } from './AboutSection';

interface AdminAboutEditorProps {
  isAdmin: boolean;
  onSaved?: (updated: AboutSettings) => void;
}

export const AdminAboutEditor: React.FC<AdminAboutEditorProps> = ({ isAdmin, onSaved }) => {
  const [form, setForm] = useState<AboutSettings>({
    about_story: '',
    stats: {
      years_together: 8,
      active_members: 64,
      pujas_celebrated: 24,
      tours_completed: 7,
    },
    social_links: {
      whatsapp: '',
      youtube: '',
      email: '',
      facebook: '',
      instagram: '',
    },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const loadAboutSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'about'));
        if (snap.exists()) {
          const data = snap.data() as AboutSettings;
          setForm((prev) => ({
            about_story: data.about_story ?? prev.about_story,
            stats: { ...prev.stats, ...(data.stats || {}) },
            social_links: { ...prev.social_links, ...(data.social_links || {}) },
          }));
        }
      } catch (err) {
        console.error('Failed to load about settings:', err);
      } finally {
        setLoading(false);
      }
    };

    loadAboutSettings();
  }, []);

  if (!isAdmin) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    try {
      await setDoc(doc(db, 'settings', 'about'), form, { merge: true });
      setStatus('About section updated!');
      onSaved?.(form);
    } catch (err: any) {
      setStatus(err?.message || 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-stone-600">Loading About editor...</p>;

  return (
    <form onSubmit={handleSave} className="space-y-4 bg-white p-6 rounded-xl border border-stone-200 shadow-sm">
      <h3 className="text-lg font-bold text-stone-900">Edit About Section</h3>

      <div>
        <label className="block text-xs font-bold uppercase text-stone-600 mb-1">About Story</label>
        <textarea
          rows={5}
          value={form.about_story || ''}
          onChange={(e) => setForm({ ...form, about_story: e.target.value })}
          className="w-full rounded-lg border border-stone-300 p-2.5 text-sm"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Years Together</label>
          <input
            type="number"
            value={form.stats?.years_together ?? 0}
            onChange={(e) =>
              setForm({
                ...form,
                stats: { ...form.stats, years_together: Number(e.target.value) },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Family Members</label>
          <input
            type="number"
            value={form.stats?.active_members ?? 0}
            onChange={(e) =>
              setForm({
                ...form,
                stats: { ...form.stats, active_members: Number(e.target.value) },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Pujas Organised</label>
          <input
            type="number"
            value={form.stats?.pujas_celebrated ?? 0}
            onChange={(e) =>
              setForm({
                ...form,
                stats: { ...form.stats, pujas_celebrated: Number(e.target.value) },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Tours Made</label>
          <input
            type="number"
            value={form.stats?.tours_completed ?? 0}
            onChange={(e) =>
              setForm({
                ...form,
                stats: { ...form.stats, tours_completed: Number(e.target.value) },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">WhatsApp Link</label>
          <input
            type="url"
            placeholder="https://chat.whatsapp.com/..."
            value={form.social_links?.whatsapp || ''}
            onChange={(e) =>
              setForm({
                ...form,
                social_links: { ...form.social_links, whatsapp: e.target.value },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">YouTube Link</label>
          <input
            type="url"
            placeholder="https://youtube.com/@..."
            value={form.social_links?.youtube || ''}
            onChange={(e) =>
              setForm({
                ...form,
                social_links: { ...form.social_links, youtube: e.target.value },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Email Address</label>
          <input
            type="email"
            placeholder="family@durgabari.org"
            value={form.social_links?.email || ''}
            onChange={(e) =>
              setForm({
                ...form,
                social_links: { ...form.social_links, email: e.target.value },
              })
            }
            className="w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-bold hover:bg-stone-800 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save About Settings'}
        </button>
        {status && <span className="text-xs font-medium text-emerald-700">{status}</span>}
      </div>
    </form>
  );
};
