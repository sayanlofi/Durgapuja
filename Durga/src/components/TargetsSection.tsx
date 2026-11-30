import React from 'react';
import { motion } from 'framer-motion';
import { CheckSquare, Square, Edit3, Plus, CheckCircle2 } from 'lucide-react';
import { translations } from '../lib/translations';

interface TargetItem {
  id: number;
  title: string;
  note: string;
  done: boolean;
  order_index: number;
  done_date?: string;
}

interface TargetsSectionProps {
  targets: TargetItem[];
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onEdit: () => void;
  onToggleDone?: (target: TargetItem) => void;
}

export const TargetsSection: React.FC<TargetsSectionProps> = ({ targets, lang, isAdmin, onEdit, onToggleDone }) => {
  const t = translations[lang];

  const defaultTargets: TargetItem[] = [
    { id: 1, title: 'Finalize Pandal Craftsmanship Contractor', note: 'Eco-friendly bamboo & terracotta theme approved by executive committee.', done: true, order_index: 1, done_date: '2026-02-10' },
    { id: 2, title: 'Book Darjeeling Tour Hill Resort & Volvo Bus', note: 'Advance payment made for 45 members at Central Mall Hotel.', done: true, order_index: 2, done_date: '2026-03-01' },
    { id: 3, title: 'Order Custom Kash & Shiuli Pattern Silk Sarees', note: 'For ladies Dhunuchi Naach team.', done: true, order_index: 3, done_date: '2026-04-15' },
    { id: 4, title: 'Design & Print Annual Scrapbook Souvenir Booklet', note: 'Smaranika section containing poems, member travelogues & artwork.', done: false, order_index: 4 },
    { id: 5, title: 'Organize Pre-Puja Medical Camp & Blood Donation Drive', note: 'Partnered with Rotary Club Lake Town.', done: false, order_index: 5 },
    { id: 6, title: 'Dhunuchi Naach Rehearsals & Dhak Rhythm Workshops', note: 'Weekly weekend practice starting sasthi minus 30 days.', done: false, order_index: 6 }
  ];

  const targetList = targets && targets.length > 0 ? targets : defaultTargets;

  const doneCount = targetList.filter(t => t.done).length;
  const totalCount = targetList.length;
  const progressPercent = Math.round((doneCount / totalCount) * 100) || 0;

  return (
    <section id="targets" className="py-20 relative paper-texture">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
          <div>
            <div className="washi-tape px-4 py-1 text-xs font-bold text-purple-900 inline-block mb-2">
              ✦ CLUB PREPARATION DIARY ✦
            </div>
            <h2 className="text-4xl md:text-5xl font-serif-title font-bold text-purple-950">
              {t.targets}
            </h2>
          </div>

          {isAdmin && (
            <button
              onClick={onEdit}
              className="flex items-center gap-2 px-4 py-2 bg-purple-900 text-white rounded-md font-bold text-xs shadow-md hover:bg-purple-950 transition-all"
            >
              <Edit3 className="w-4 h-4" />
              <span>{t.editSection}</span>
            </button>
          )}
        </div>

        {/* Animated Progress Bar */}
        <div className="bg-[#FFFDF5] p-6 rounded-lg border-2 border-purple-300 shadow-md mb-8">
          <div className="flex items-center justify-between font-bold text-stone-800 mb-2">
            <span>{doneCount} of {totalCount} goals completed</span>
            <span className="text-purple-900">{progressPercent}% DONE</span>
          </div>

          <div className="w-full h-4 bg-stone-200 rounded-full overflow-hidden p-0.5 border border-purple-200">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 1 }}
              className="h-full bg-gradient-to-r from-purple-700 to-purple-900 rounded-full shadow"
            />
          </div>
        </div>

        {/* Diary Checklist Columns: Done & Pending */}
        <div className="bg-[#FFFDF5] p-8 rounded-xl border-2 border-stone-300 shadow-2xl relative torn-paper-bottom">
          <div className="space-y-6">
            {targetList.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-4 pb-4 border-b border-stone-200 group"
              >
                <button
                  onClick={() => isAdmin && onToggleDone && onToggleDone(item)}
                  disabled={!isAdmin}
                  className="mt-1 shrink-0"
                >
                  {item.done ? (
                    <CheckSquare className="w-6 h-6 text-purple-900" />
                  ) : (
                    <Square className="w-6 h-6 text-stone-400 group-hover:text-purple-700" />
                  )}
                </button>

                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className={`text-xl font-handwriting font-bold ${
                      item.done ? 'line-through text-stone-400 decoration-purple-900 decoration-2' : 'text-stone-900'
                    }`}>
                      {item.title}
                    </h3>
                    {item.done && (
                      <span className="scrapbook-stamp-green px-2 py-0.5 text-[10px] font-bold">
                        COMPLETED
                      </span>
                    )}
                  </div>
                  {item.note && (
                    <p className="text-xs text-stone-600 mt-1 font-semibold">{item.note}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
