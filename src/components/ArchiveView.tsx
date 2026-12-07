import React from 'react';
import { Award, History } from 'lucide-react';
import type { ReactionEmoji, SanitizedRound } from '../types';

interface ArchiveViewProps {
  rounds: SanitizedRound[];
  onReact?: (roundId: string, answerId: string, emoji: ReactionEmoji) => Promise<void>;
  reactingId?: string | null;
}

const EMOJIS: ReactionEmoji[] = ['😂', '🔥', '😳'];

export const ArchiveView: React.FC<ArchiveViewProps> = ({ rounds, onReact, reactingId }) => {
  if (rounds.length === 0) {
    return (
      <div className="rounded-2xl bg-[#0E111A] border border-white/10 p-8 text-center">
        <History className="w-8 h-8 text-slate-500 mx-auto mb-3" />
        <h3 className="font-display text-base font-bold text-[#F4F1EA] mb-1">الأرشيف فاضي لسه</h3>
        <p className="text-sm text-slate-400">أول ما تخلص جولة وتظهر إجاباتها، هتتسجل هنا تلقائياً.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {rounds.map((round) => (
        <article
          key={round.id}
          className="rounded-2xl bg-[#0E111A] border border-white/10 p-5 space-y-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="text-amber-400 font-bold">جولة {round.roundNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{round.answers.filter((a) => !a.isMissing).length} إجابة</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#F4F1EA] leading-snug">
              {round.question}
            </h3>
          </div>

          <div className="divide-y divide-white/8">
            {round.answers.map((ans) => (
              <div
                key={ans.id}
                className={`py-3 first:pt-1 last:pb-0 space-y-2 ${
                  ans.isFunniest ? 'bg-amber-500/[0.06] -mx-3 px-3 rounded-xl border border-amber-500/25' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-300 font-bold">
                    <span>{ans.username}</span>
                    {ans.isLate && (
                      <span className="text-amber-300/90 font-normal">· متأخر</span>
                    )}
                  </div>
                  {ans.isFunniest && (
                    <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                      <Award className="w-3.5 h-3.5" />
                      <span>أكتر واحد جاب ضحك</span>
                    </span>
                  )}
                </div>

                <p className={`text-sm leading-relaxed ${ans.isMissing ? 'text-slate-500 italic' : 'text-[#F4F1EA]'}`}>
                  {ans.text}
                </p>

                {!ans.isMissing && (
                  <div className="flex items-center gap-2 pt-1">
                    {EMOJIS.map((emoji) => {
                      const count = ans.reactions[emoji] ?? 0;
                      const active = ans.myReaction === emoji;
                      if (!onReact) {
                        return (
                          <span
                            key={emoji}
                            className="inline-flex items-center gap-1 text-xs text-slate-300 tabular-nums"
                          >
                            <span>{emoji}</span>
                            <span>{count}</span>
                          </span>
                        );
                      }
                      return (
                        <button
                          key={emoji}
                          type="button"
                          disabled={reactingId === ans.id}
                          onClick={() => void onReact(round.id, ans.id, emoji)}
                          className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                            active
                              ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                              : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                          }`}
                        >
                          <span>{emoji}</span>
                          <span>{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
};
