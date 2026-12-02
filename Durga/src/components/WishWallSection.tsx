import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Heart, Send, CheckCircle2, Trash2, Lock, Clock } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { translations } from '../lib/translations';

interface Wish {
  id: string | number;
  name: string;
  message: string;
  color: string;
  approved?: boolean;
  created_at?: string;
}

interface WishWallSectionProps {
  wishes: Wish[];
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onSubmitWish: (name: string, message: string, color: string) => Promise<void>;
  onDeleteWish?: (id: string | number) => Promise<void>;
  onOpenLogin?: () => void;
}

export const WishWallSection: React.FC<WishWallSectionProps> = ({
  wishes,
  lang,
  isAdmin,
  onSubmitWish,
  onDeleteWish,
  onOpenLogin,
}) => {
  const { user } = useAuth();
  const t = translations[lang];

  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [color, setColor] = useState('#FEF08A');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isApprovedFamily, setIsApprovedFamily] = useState(false);
  const [checkingApproval, setCheckingApproval] = useState(false);

  const defaultWishes: Wish[] = [
    {
      id: 1,
      name: 'Kakoli & Family',
      message:
        'Shubho Bijoya and advanced Durga Puja greetings to all our Durga Bari brothers and sisters! Maa aschhen!',
      color: '#FEF08A',
      approved: true,
    },
    {
      id: 2,
      name: 'Ronojoy & Friends',
      message:
        "Can't wait for the Darjeeling tour! Guitar sessions on the hotel rooftop are going to be epic again!",
      color: '#FED7AA',
      approved: true,
    },
    {
      id: 3,
      name: 'Soma Mashi',
      message:
        'May Goddess Durga bless every child in Durga Bari with endless joy, health and prosperity. Jai Maa Durga!',
      color: '#BBF7D0',
      approved: true,
    },
  ];

  useEffect(() => {
    let active = true;

    const verifyFamilyApproval = async () => {
      if (!user?.email) {
        if (active) setIsApprovedFamily(false);
        return;
      }

      if (isAdmin) {
        if (active) {
          setIsApprovedFamily(true);
          if (!name && user.displayName) setName(user.displayName);
        }
        return;
      }

      setCheckingApproval(true);
      try {
        const snap = await getDocs(collection(db, 'family_allowlist'));
        const userEmail = user.email.trim().toLowerCase();
        const matched = snap.docs.find(
          (d) => (d.data().email || '').trim().toLowerCase() === userEmail
        );

        if (active) {
          setIsApprovedFamily(Boolean(matched));
          const approvedName = matched?.data()?.name || user.displayName || '';
          if (!name && approvedName) setName(approvedName);
        }
      } catch {
        if (active) setIsApprovedFamily(false);
      } finally {
        if (active) setCheckingApproval(false);
      }
    };

    verifyFamilyApproval();
    return () => {
      active = false;
    };
  }, [user?.email, user?.displayName, isAdmin]);

  const wishList = wishes && wishes.length > 0 ? wishes : defaultWishes;
  const canWrite = Boolean(user && (isAdmin || isApprovedFamily));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    if (!name.trim() || !message.trim()) return;

    setSubmitting(true);
    setErrorMsg('');
    try {
      await onSubmitWish(name.trim(), message.trim(), color);
      setMessage('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to post wish');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="wish-wall" className="py-20 relative paper-texture bg-[#FAF3E0]">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
          <div>
            <div className="washi-tape px-4 py-1 text-xs font-bold text-amber-900 inline-block mb-2">
              ✦ GUESTBOOK & WISH WALL ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-amber-900">
              {t.wishWall}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Post a Wish Box */}
          <div className="lg:col-span-4 bg-[#FFFDF5] p-6 rounded-lg border-2 border-amber-300 shadow-xl">
            <h3 className="text-xl font-bold text-stone-900 mb-3 flex items-center gap-2">
              <Heart className="w-5 h-5 text-red-600 fill-red-600" />
              <span>{t.postWish}</span>
            </h3>

            {!user ? (
              <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-red-100 text-[#B8252A] flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-stone-800">
                  Only signed-in Durga Bari Family & Admin members can write on the Wish Wall.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenLogin) {
                      onOpenLogin();
                    } else {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="w-full py-2.5 bg-[#B8252A] text-white font-bold rounded shadow hover:bg-red-800 transition-colors text-xs cursor-pointer"
                >
                  Login with Google / Gmail
                </button>
              </div>
            ) : checkingApproval ? (
              <div className="py-6 text-center text-xs font-bold text-stone-600">
                Checking family membership...
              </div>
            ) : !canWrite ? (
              <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center mx-auto">
                  <Clock className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-stone-900">Waiting for Admin Approval</p>
                <p className="text-[11px] text-stone-600">
                  Signed in as <span className="font-bold">{user.email}</span>. Once Admin approves
                  your request, you can post wishes here.
                </p>
              </div>
            ) : (
              <>
                {success && (
                  <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 p-3 rounded text-xs font-bold flex items-center gap-2 mb-4">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Thank you! Your wish has been posted to our Durga Bari wall!</span>
                  </div>
                )}

                {errorMsg && (
                  <div className="bg-red-50 border border-red-300 text-red-900 p-3 rounded text-xs font-bold mb-4">
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Your Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Kakoli Mashi"
                      className="w-full px-3 py-2 border rounded bg-white text-stone-900 text-sm focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Wish Message
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="e.g. Shubho Bijoya to everyone!"
                      className="w-full px-3 py-2 border rounded bg-white text-stone-900 text-sm focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Note Color
                    </label>
                    <div className="flex gap-2">
                      {['#FEF08A', '#FED7AA', '#BBF7D0', '#DDD6FE'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColor(c)}
                          className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                            color === c ? 'scale-110 border-stone-800' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-[#B8252A] text-white font-bold rounded shadow hover:bg-red-800 transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Posting...' : t.submitWish}</span>
                  </button>
                </form>
              </>
            )}
          </div>

          {/* Sticky Notes Corkboard Grid */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {wishList.map((wish, idx) => (
              <motion.div
                key={wish.id || idx}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{ backgroundColor: wish.color || '#FEF08A' }}
                className="p-5 rounded shadow-lg border border-amber-300 relative transform rotate-1 hover:rotate-0 transition-transform"
              >
                <div className="w-4 h-4 rounded-full bg-red-700 border border-red-900 absolute -top-2 left-1/2 -translate-x-1/2 shadow-sm" />

                {isAdmin && onDeleteWish && (
                  <button
                    type="button"
                    onClick={() => onDeleteWish(wish.id)}
                    className="absolute top-2 right-2 text-red-700 hover:text-red-900 p-1 cursor-pointer"
                    title="Delete Wish"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                <p className="font-handwriting text-2xl text-stone-900 font-bold leading-relaxed mb-3">
                  "{wish.message}"
                </p>

                <p className="text-xs font-bold text-stone-700 text-right">— {wish.name}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
