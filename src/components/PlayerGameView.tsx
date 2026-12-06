import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Copy,
  Flag,
  History,
  LogOut,
  Send,
  Shield,
  SkipForward,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ApiError, apiRequest, setInMemoryPlayerToken } from '../lib/api';
import type { PlayerSessionState, ReactionEmoji } from '../types';
import { ArchiveView } from './ArchiveView';
import { BrandLogo } from './BrandLogo';
import { ChatPanel } from './ChatPanel';
import { PWAInstallButton } from './PWAInstallButton';

interface PlayerGameViewProps {
  sessionCode: string;
  onExit: () => void;
  onOpenAdmin?: () => void;
}

const EMOJIS: ReactionEmoji[] = ['😂', '🔥', '😳'];

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const PlayerGameView: React.FC<PlayerGameViewProps> = ({
  sessionCode,
  onExit,
  onOpenAdmin,
}) => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [state, setState] = useState<PlayerSessionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [tab, setTab] = useState<'game' | 'archive'>('game');
  const [answerText, setAnswerText] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [skippingNext, setSkippingNext] = useState(false);
  const [reactingId, setReactingId] = useState<string | null>(null);
  const [votingBusy, setVotingBusy] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  const fetchState = useCallback(async () => {
    try {
      const data = await apiRequest<PlayerSessionState>(`/api/sessions/${sessionCode}/state`);
      setState(data);
      setServerOffsetMs(data.serverTime - Date.now());
      setFatalError(null);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
        setFatalError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [sessionCode]);

  // 2-second reliable polling
  useEffect(() => {
    void fetchState();
    const poll = setInterval(() => {
      void fetchState();
    }, 2000);
    return () => clearInterval(poll);
  }, [fetchState]);

  useEffect(() => {
    void apiRequest<{ authenticated: boolean }>('/api/admin/me', { authRole: 'admin' })
      .then((res) => setIsAdmin(Boolean(res.authenticated)))
      .catch(() => setIsAdmin(false));
  }, []);

  // Smooth 1-second local clock tick for countdowns
  useEffect(() => {
    const tick = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(tick);
  }, []);

  const syncedNow = nowMs + serverOffsetMs;

  const autoStartSeconds = useMemo(() => {
    if (!state?.session.autoStartAt) return null;
    return Math.max(0, Math.ceil((state.session.autoStartAt - syncedNow) / 1000));
  }, [state?.session.autoStartAt, syncedNow]);

  const roundDeadlineRemainingMs = useMemo(() => {
    if (!state?.currentRound?.deadlineAt || state.currentRound.status !== 'active') return null;
    return Math.max(0, state.currentRound.deadlineAt - syncedNow);
  }, [state?.currentRound?.deadlineAt, state?.currentRound?.status, syncedNow]);

  const autoNextSeconds = useMemo(() => {
    if (!state?.currentRound?.autoNextAt || state.currentRound.status !== 'revealed') return null;
    if (!state.session.autoNextEnabled) return null;
    return Math.max(0, Math.ceil((state.currentRound.autoNextAt - syncedNow) / 1000));
  }, [state?.currentRound?.autoNextAt, state?.currentRound?.status, state?.session.autoNextEnabled, syncedNow]);

  const handleLeave = async () => {
    try {
      await apiRequest(`/api/sessions/${sessionCode}/leave`, { method: 'POST' });
    } catch {
      // Ignore network errors when leaving
    }
    setInMemoryPlayerToken(null);
    onExit();
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state?.currentRound || submittingAnswer) return;
    const trimmed = answerText.trim();
    if (!trimmed) return;
    setSubmittingAnswer(true);
    setActionError(null);
    try {
      const updated = await apiRequest<PlayerSessionState>(
        `/api/sessions/${sessionCode}/rounds/${state.currentRound.id}/answer`,
        { method: 'POST', body: { text: trimmed } },
      );
      setState(updated);
      setAnswerText('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إرسال الإجابة.');
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleSkipPause = async () => {
    if (!state?.currentRound || skippingNext) return;
    setSkippingNext(true);
    setActionError(null);
    try {
      const updated = await apiRequest<PlayerSessionState>(
        `/api/sessions/${sessionCode}/rounds/${state.currentRound.id}/next`,
        { method: 'POST' },
      );
      setState(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر الانتقال للسؤال التالي.');
    } finally {
      setSkippingNext(false);
    }
  };

  const handleReact = async (answerId: string, emoji: ReactionEmoji) => {
    setReactingId(answerId);
    try {
      const updated = await apiRequest<PlayerSessionState>(
        `/api/sessions/${sessionCode}/answers/${answerId}/react`,
        { method: 'POST', body: { emoji } },
      );
      setState(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تسجيل التفاعل.');
    } finally {
      setReactingId(null);
    }
  };

  const handleSendChat = async (text: string) => {
    const updated = await apiRequest<PlayerSessionState>(`/api/sessions/${sessionCode}/chat`, {
      method: 'POST',
      body: { text },
    });
    setState(updated);
  };

  const handleStartEndVote = async () => {
    if (votingBusy) return;
    setVotingBusy(true);
    setActionError(null);
    try {
      const updated = await apiRequest<PlayerSessionState>(`/api/sessions/${sessionCode}/vote/start`, {
        method: 'POST',
      });
      setState(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر بدء التصويت.');
    } finally {
      setVotingBusy(false);
    }
  };

  const handleCastVote = async (choice: 'yes' | 'no') => {
    if (!state?.activeVote || votingBusy) return;
    setVotingBusy(true);
    setActionError(null);
    try {
      const updated = await apiRequest<PlayerSessionState>(
        `/api/sessions/${sessionCode}/vote/${state.activeVote.id}/cast`,
        { method: 'POST', body: { choice } },
      );
      setState(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تسجيل صوتك.');
    } finally {
      setVotingBusy(false);
    }
  };

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(sessionCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#07080D] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <BrandLogo size="lg" />
          <p className="text-sm text-slate-400">بندخل غرفة {sessionCode}...</p>
        </div>
      </div>
    );
  }

  if (fatalError || !state) {
    return (
      <div className="min-h-screen bg-[#07080D] flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-3xl bg-[#0E111A] border border-white/10 p-6 text-center space-y-4">
          <BrandLogo size="md" />
          <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
            {fatalError || 'تعذر تحميل الغرفة'}
          </h2>
          <button
            type="button"
            onClick={onExit}
            className="w-full min-h-[48px] rounded-2xl bg-amber-500 text-[#07080D] font-bold text-sm hover:bg-amber-400 cursor-pointer"
          >
            الرجوع للشاشة الرئيسية
          </button>
        </div>
      </div>
    );
  }

  const { session, me, players, currentRound, archiveRounds, activeVote, chat } = state;
  const voteCooldownSec = Math.ceil(me.voteCooldownRemainingMs / 1000);

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F4F1EA] flex flex-col">
      {/* Compact Sticky Top Bar (<= 15% mobile height) */}
      <header className="sticky top-0 z-30 bg-[#07080D]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" />
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display font-extrabold text-base whitespace-nowrap">نص الليل</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => void copyRoomCode()}
                title="نسخ كود الجلسة"
                className="font-mono text-xs font-bold text-amber-400 hover:text-amber-300 tracking-wider cursor-pointer tabular-nums"
              >
                {codeCopied ? 'اتنسخ!' : session.code}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                title="الرجوع للوحة المضيف"
                className="min-h-[40px] px-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold hover:bg-amber-500/25 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">المضيف</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab(tab === 'game' ? 'archive' : 'game')}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'archive'
                  ? 'bg-amber-500 text-[#07080D]'
                  : 'bg-white/[0.05] text-slate-200 hover:bg-white/10'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>{tab === 'archive' ? 'اللعبة' : `الأرشيف (${archiveRounds.length})`}</span>
            </button>

            {session.status !== 'ended' && (
              <button
                type="button"
                disabled={votingBusy || Boolean(activeVote) || voteCooldownSec > 0}
                onClick={() => void handleStartEndVote()}
                title={voteCooldownSec > 0 ? `انتظر ${voteCooldownSec} ثانية` : 'طلب إنهاء الجلسة'}
                className="min-h-[40px] px-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-bold hover:bg-rose-500/25 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{voteCooldownSec > 0 ? `خلاص (${voteCooldownSec}ث)` : 'خلاص'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleLeave()}
              aria-label="خروج من الجلسة"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.04] text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Layout: centered 480px column + desktop side chat panel */}
      <div className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-8 flex justify-center items-start gap-6">
        <main className="w-full max-w-[480px] space-y-4">
          {/* Active "خلاص" Vote Banner */}
          <AnimatePresence>
            {activeVote && (
              <motion.section
                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10 }}
                className="rounded-2xl bg-[#141724] border border-rose-500/40 p-4 space-y-3 shadow-xl"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-[#F4F1EA]">
                    {activeVote.requesterName} عايز يخلص. موافقين؟
                  </p>
                  <span className="text-xs text-slate-400 tabular-nums">
                    أيوه {activeVote.yesCount} · لا {activeVote.noCount}
                  </span>
                </div>

                {activeVote.myVote ? (
                  <p className="text-xs text-amber-300 font-medium">
                    سجلنا صوتك ({activeVote.myVote === 'yes' ? 'أيوه' : 'لا'}) — مستنيين باقي اللاعبين ({activeVote.yesCount + activeVote.noCount}/{activeVote.totalActive}).
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={votingBusy}
                      onClick={() => void handleCastVote('yes')}
                      className="min-h-[44px] rounded-xl bg-rose-500 text-white font-bold text-sm hover:bg-rose-400 cursor-pointer"
                    >
                      أيوه، خلاص
                    </button>
                    <button
                      type="button"
                      disabled={votingBusy}
                      onClick={() => void handleCastVote('no')}
                      className="min-h-[44px] rounded-xl bg-white/10 text-[#F4F1EA] font-bold text-sm hover:bg-white/15 cursor-pointer"
                    >
                      لا، نكمّل
                    </button>
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {actionError && (
            <div role="alert" className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300">
              {actionError}
            </div>
          )}

          {tab === 'archive' ? (
            <ArchiveView
              rounds={archiveRounds}
              onReact={handleReact}
              reactingId={reactingId}
            />
          ) : session.status === 'lobby' ? (
            /* LOBBY STATE */
            <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-6 space-y-5">
              <div className="text-center space-y-2">
                <p className="text-xs text-slate-400">أهلاً يا {me.username} · كود الغرفة</p>
                <div className="flex items-center justify-center gap-3">
                  <span dir="ltr" className="font-mono text-3xl font-extrabold tracking-[0.25em] text-amber-400 tabular-nums">
                    {session.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyRoomCode()}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                    aria-label="نسخ كود الجلسة"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
                {autoStartSeconds !== null ? (
                  <p className="text-sm font-bold text-amber-300 pt-1 tabular-nums">
                    العدد اكتمل! اللعبة هتبدأ تلقائياً بعد {autoStartSeconds} ثواني...
                  </p>
                ) : session.autoStartCount ? (
                  <p className="text-xs text-slate-400 tabular-nums">
                    مستنيين يكتمل {session.autoStartCount} لاعبين (أو المضيف يدوس ابدأ) — حالياً {players.length}/{session.autoStartCount}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400">
                    في صالة الانتظار — اللعبة هتبدأ أول ما المضيف يضغط &ldquo;ابدأ&rdquo;.
                  </p>
                )}
              </div>

              <div className="border-t border-white/10 pt-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-300">
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    <span>اللاعبين في الغرفة</span>
                  </span>
                  <span className="tabular-nums">{players.length}</span>
                </div>
                <ul className="divide-y divide-white/8">
                  {players.map((p) => (
                    <li key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                      <span className={p.id === me.id ? 'text-amber-400 font-bold' : 'text-[#F4F1EA]'}>
                        {p.username} {p.id === me.id ? '(أنت)' : ''}
                      </span>
                      <span className="text-xs text-slate-500">جاهز</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ) : session.status === 'ended' ? (
            /* ENDED STATE */
            <div className="space-y-5">
              <section className="rounded-3xl bg-[#0E111A] border border-amber-500/30 p-6 text-center space-y-3">
                <h1 className="font-display text-2xl font-extrabold text-[#F4F1EA]">
                  السهرة خلصت!
                </h1>
                <p className="text-sm text-slate-400 leading-relaxed">
                  كل جولات الجلسة دي محفوظة تحت في الأرشيف عشان ترجعلها في أي وقت.
                </p>
                <button
                  type="button"
                  onClick={() => void handleLeave()}
                  className="min-h-[46px] px-6 rounded-2xl bg-amber-500 text-[#07080D] font-bold text-sm hover:bg-amber-400 cursor-pointer"
                >
                  دخول جلسة تانية
                </button>
              </section>
              <ArchiveView rounds={archiveRounds} />
            </div>
          ) : !currentRound ? (
            /* PLAYING - WAITING FOR QUESTION */
            <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-7 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/12 border border-amber-500/25 flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6 text-amber-400" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-[#F4F1EA]">
                  السؤال الجاي في الطريق...
                </h2>
                <p className="text-sm text-slate-400">
                  المضيف بيجهز السؤال الجديد دلوقتي. دردشوا في الشات لحد ما ينزل!
                </p>
              </div>
              <div className="pt-2 text-xs text-slate-500 tabular-nums">
                {players.length} لاعبين متصلين في الغرفة
              </div>
            </section>
          ) : (
            /* ACTIVE OR REVEALED ROUND */
            <motion.section
              key={currentRound.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Question Card */}
              <div className="rounded-3xl bg-[#0E111A] border border-white/10 p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-400 font-bold">جولة {currentRound.roundNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      جاوب {currentRound.answeredCount} من {currentRound.totalActivePlayers}
                    </span>
                  </div>
                  {roundDeadlineRemainingMs !== null && (
                    <span className="font-mono font-bold text-amber-300 tabular-nums inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatCountdown(roundDeadlineRemainingMs)}</span>
                    </span>
                  )}
                </div>

                <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#F4F1EA] leading-snug text-balance">
                  {currentRound.question}
                </h1>

                {/* Player Answer Box (Active round) */}
                {currentRound.status === 'active' && (
                  currentRound.myAnswer ? (
                    <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>إجابتك اتسجلت في السر</span>
                      </div>
                      <p className="text-sm text-[#F4F1EA] leading-relaxed">{currentRound.myAnswer}</p>
                      <p className="text-xs text-slate-400 pt-1">
                        {currentRound.deadlineAt
                          ? 'أول ما الكل يجاوب أو يخلص العداد، كل الإجابات هتظهر مع بعض.'
                          : 'العداد هيبدأ أول ما الكل يشوف الإجابة الأولى.'}
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleSubmitAnswer(e)} className="space-y-3 pt-1">
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        placeholder="اكتب بصراحة وبلاش دبلوماسية..."
                        className="w-full rounded-2xl bg-[#131724] border border-white/15 p-3.5 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                      />
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500">إجابة واحدة بس، بدون تعديل.</span>
                        <button
                          type="submit"
                          disabled={submittingAnswer || !answerText.trim()}
                          className="min-h-[46px] px-6 rounded-2xl bg-amber-500 text-[#07080D] font-bold text-sm hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 cursor-pointer shrink-0"
                        >
                          <Send className="w-4 h-4" />
                          <span>{submittingAnswer ? 'بيتبعت...' : 'ابعت إجابتك'}</span>
                        </button>
                      </div>
                    </form>
                  )
                )}

                {/* Player live progress strip */}
                {currentRound.status === 'active' && (
                  <div className="pt-2 border-t border-white/8 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                    {players.map((p) => (
                      <span
                        key={p.id}
                        className={p.hasAnsweredCurrent ? 'text-amber-400 font-medium' : 'text-slate-500'}
                      >
                        {p.username} {p.hasAnsweredCurrent ? '✓' : '...'}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* REVEALED ANSWERS */}
              {currentRound.status === 'revealed' && (
                <div className="space-y-3">
                  {/* Auto-Next Countdown Bar */}
                  {autoNextSeconds !== null && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="rounded-2xl bg-amber-500/12 border border-amber-500/35 px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <span className="text-sm font-bold text-amber-200 tabular-nums">
                        السؤال التالي بعد {autoNextSeconds} ثانية
                      </span>
                      <button
                        type="button"
                        disabled={skippingNext}
                        onClick={() => void handleSkipPause()}
                        className="min-h-[40px] px-4 rounded-xl bg-amber-500 text-[#07080D] text-xs font-extrabold hover:bg-amber-400 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <span>{skippingNext ? 'جاري التحضير...' : 'التالي دلوقتي'}</span>
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  )}

                  {currentRound.autoNextError && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-200">
                      {currentRound.autoNextError}
                    </div>
                  )}

                  {/* Late Answer Input if revealed due to timeout and player hasn't answered */}
                  {!currentRound.myAnswer && currentRound.revealReason === 'timeout' && (
                    <form
                      onSubmit={(e) => void handleSubmitAnswer(e)}
                      className="rounded-2xl bg-[#0E111A] border border-amber-500/35 p-4 space-y-2.5"
                    >
                      <p className="text-xs font-bold text-amber-300">
                        الوقت خلص بس لسه تقدر تبعت إجابتك المتأخرة وتظهر للكل:
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={500}
                          value={answerText}
                          onChange={(e) => setAnswerText(e.target.value)}
                          placeholder="اكتب إجابتك المتأخرة..."
                          className="flex-1 min-h-[44px] rounded-xl bg-[#131724] border border-white/15 px-3.5 text-sm text-[#F4F1EA] focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="submit"
                          disabled={submittingAnswer || !answerText.trim()}
                          className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#07080D] font-bold text-xs hover:bg-amber-400 disabled:opacity-45 cursor-pointer shrink-0"
                        >
                          إرسال
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Revealed Answer Cards */}
                  <div className="space-y-3">
                    {currentRound.answers.map((ans, idx) => (
                      <motion.div
                        key={ans.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.05, 0.35) }}
                        className={`rounded-2xl bg-[#0E111A] p-4 space-y-2.5 border ${
                          ans.isFunniest ? 'border-amber-500/50 bg-amber-500/[0.06]' : 'border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 font-bold text-slate-200">
                            <span>{ans.username}</span>
                            {ans.isLate && (
                              <span className="text-amber-300/90 font-normal">· إجابة متأخرة</span>
                            )}
                          </div>
                          {ans.isFunniest && (
                            <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                              <Award className="w-4 h-4" />
                              <span>أكتر واحد جاب ضحك</span>
                            </span>
                          )}
                        </div>

                        <p
                          className={`text-base leading-relaxed ${
                            ans.isMissing ? 'text-slate-500 italic' : 'text-[#F4F1EA]'
                          }`}
                        >
                          {ans.text}
                        </p>

                        {!ans.isMissing && (
                          <div className="flex items-center gap-2 pt-1">
                            {EMOJIS.map((emoji) => {
                              const count = ans.reactions[emoji] ?? 0;
                              const active = ans.myReaction === emoji;
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  disabled={reactingId === ans.id}
                                  onClick={() => void handleReact(ans.id, emoji)}
                                  className={`min-h-[40px] px-3 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                                    active
                                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                                      : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.09]'
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  <span>{count}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}
            </motion.section>
          )}
        </main>

        {/* Chat: Desktop Side Panel + Mobile Slide-Up Sheet */}
        <ChatPanel
          messages={chat}
          myPlayerId={me.id}
          isMuted={me.isMuted}
          onSend={handleSendChat}
        />
      </div>
    </div>
  );
};
