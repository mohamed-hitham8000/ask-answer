import React, { useState } from 'react';
import { ArrowRight, BookOpen, Check, Copy, KeyRound, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { motion } from 'motion/react';
import {
  ReturnCodeRequiredError,
  checkRoomCode,
  joinRoom,
  type SavedPlayerSession,
} from '../lib/gameService';
import { PWAInstallButton } from './PWAInstallButton';

interface PlayerJoinViewProps {
  onJoined: (session: SavedPlayerSession) => void;
  onGoAdmin: () => void;
}

export const PlayerJoinView: React.FC<PlayerJoinViewProps> = ({ onJoined, onGoAdmin }) => {
  const [step, setStep] = useState<'code' | 'username' | 'returnCode' | 'showReturnCode'>('code');
  const [code, setCode] = useState('');
  const [sessionInfo, setSessionInfo] = useState<{
    code: string;
    status: string;
    playerCount: number;
    autoStartCount: number | null;
  } | null>(null);
  const [username, setUsername] = useState('');
  const [returnCodeInput, setReturnCodeInput] = useState('');
  const [issuedReturnCode, setIssuedReturnCode] = useState<string | null>(null);
  const [pendingSession, setPendingSession] = useState<SavedPlayerSession | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCheckCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await checkRoomCode(code);
      setSessionInfo(res);
      setCode(res.code);
      setStep('username');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'كود الجلسة غير صحيح.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'returnCode' && !/^\d{4}$/.test(returnCodeInput.trim())) {
      setError('كود الرجوع لازم يكون 4 أرقام.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await joinRoom(
        code,
        username,
        step === 'returnCode' ? returnCodeInput.trim() : undefined,
      );

      if (res.returnCodeShownOnce) {
        setIssuedReturnCode(res.returnCodeShownOnce);
        setPendingSession(res.session);
        setStep('showReturnCode');
      } else {
        onJoined(res.session);
      }
    } catch (err) {
      if (err instanceof ReturnCodeRequiredError) {
        setStep('returnCode');
      }
      setError(err instanceof Error ? err.message : 'تعذر دخول الجلسة.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyReturnCode = async () => {
    if (!issuedReturnCode) return;
    try {
      await navigator.clipboard.writeText(issuedReturnCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col justify-between bg-[#07080D] overflow-hidden">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src="/src/assets/images/midnight_lounge_bg_1796578957175.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07080D]/80 via-[#07080D]/90 to-[#07080D]" />
      </div>

      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/43d4c39c-b754-4973-8d7b-fbad138d3a67_055c2323.webp"
            alt="Mohamed Hitham Game Studio"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain shrink-0 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
          />
          <span className="font-display text-lg font-extrabold text-[#F4F1EA] whitespace-nowrap">
            نص الليل
          </span>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onGoAdmin}
            className="min-h-[44px] px-3.5 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap cursor-pointer"
          >
            لوحة المضيف
          </button>
        </div>
      </header>

      <main className="relative z-10 w-full max-w-6xl mx-auto px-4 py-4 flex-1 flex flex-col justify-center">
        <div className="w-full grid grid-cols-1 min-[900px]:grid-cols-[1fr_minmax(0,440px)_1fr] items-center gap-5">
          <div className="hidden min-[900px]:block" aria-hidden="true" />

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="w-full max-w-[440px] mx-auto rounded-3xl bg-[#0E111A]/95 border border-white/10 p-5 sm:p-6 shadow-2xl space-y-4"
          >
          <div className="flex flex-col items-center text-center space-y-2">
            <img
              src="/assets/aistudio/43d4c39c-b754-4973-8d7b-fbad138d3a67_055c2323.webp"
              alt="Mohamed Hitham Game Studio"
              className="w-40 h-40 sm:w-44 sm:h-44 object-contain drop-shadow-[0_6px_22px_rgba(0,0,0,0.75)]"
            />
            <div>
              <h1 className="font-display text-3xl font-extrabold text-[#F4F1EA]">
                نص الليل
              </h1>
              <p className="text-sm text-slate-400 mt-1 max-w-xs mx-auto leading-relaxed">
                أسئلة جريئة ومضحكة للسهرة — كل واحد يجاوب في سره والإجابات تنزل مع بعض.
              </p>
            </div>
          </div>

          {step === 'code' && (
            <form onSubmit={(e) => void handleCheckCode(e)} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="session-code" className="block text-sm font-bold text-slate-200">
                  كود الجلسة
                </label>
                <input
                  id="session-code"
                  type="text"
                  dir="ltr"
                  maxLength={5}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    if (error) setError(null);
                  }}
                  placeholder="A7K2M"
                  autoComplete="off"
                  className="w-full h-14 rounded-2xl bg-[#131724] border border-white/15 px-4 py-0 leading-none text-center font-mono text-2xl font-bold tracking-[0.25em] indent-[0.25em] text-amber-400 placeholder:text-slate-600 focus:outline-none focus:border-amber-500"
                />
                <p className="text-xs text-slate-400">
                  خد الكود المكون من 5 حروف أو أرقام من مضيف السهرة.
                </p>
              </div>

              {error && (
                <div role="alert" className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[52px] rounded-2xl bg-amber-500 text-[#07080D] font-display text-base font-extrabold hover:bg-amber-400 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'بنتحقق من الكود...' : 'دخول الغرفة'}
              </button>
            </form>
          )}

          {(step === 'username' || step === 'returnCode') && sessionInfo && (
            <form onSubmit={(e) => void handleJoin(e)} className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span>غرفة</span>
                  <span className="font-mono font-bold text-amber-400">{sessionInfo.code}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    <span className="tabular-nums">{sessionInfo.playerCount} لاعبين</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('code');
                    setError(null);
                    setReturnCodeInput('');
                  }}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer py-1"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>تغيير الكود</span>
                </button>
              </div>

              <div className="space-y-2">
                <label htmlFor="player-username" className="block text-sm font-bold text-slate-200">
                  اسمك في السهرة
                </label>
                <input
                  id="player-username"
                  type="text"
                  maxLength={24}
                  value={username}
                  disabled={step === 'returnCode'}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="مثلاً: عمر أو سارة"
                  className="w-full min-h-[52px] rounded-2xl bg-[#131724] border border-white/15 px-4 text-base text-[#F4F1EA] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 disabled:opacity-70"
                />
              </div>

              {step === 'returnCode' && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="return-code" className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4" />
                      <span>كود الرجوع (4 أرقام)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setStep('username');
                        setReturnCodeInput('');
                        setError(null);
                      }}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      تعديل الاسم
                    </button>
                  </div>
                  <input
                    id="return-code"
                    type="tel"
                    inputMode="numeric"
                    dir="ltr"
                    maxLength={4}
                    value={returnCodeInput}
                    onChange={(e) => setReturnCodeInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="1234"
                    className="w-full h-14 rounded-2xl bg-[#131724] border border-amber-500/40 px-4 py-0 leading-none text-center font-mono text-2xl font-bold tracking-[0.35em] indent-[0.35em] text-amber-400 focus:outline-none focus:border-amber-500"
                  />
                  <p className="text-xs text-slate-400">
                    لو نسيت الكود، اطلبه من الأدمن أو خليه يجددهولك.
                  </p>
                </div>
              )}

              {error && (
                <div role="alert" className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[52px] rounded-2xl bg-amber-500 text-[#07080D] font-display text-base font-extrabold hover:bg-amber-400 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
              >
                {loading
                  ? 'جاري الدخول...'
                  : step === 'returnCode'
                    ? 'تأكيد ودخول'
                    : 'انضم للجلسة'}
              </button>
            </form>
          )}

          {step === 'showReturnCode' && issuedReturnCode && pendingSession && (
            <div className="space-y-5 text-center">
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 space-y-3">
                <div className="flex items-center justify-center gap-2 text-amber-300 text-sm font-bold">
                  <ShieldCheck className="w-5 h-5" />
                  <span>احفظ كود الرجوع بتاعك</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  الكود ده هيظهر مرة واحدة بس. لو فتحت من موبايل أو متصفح تاني بنفس اسمك هتحتاجه.
                </p>
                <div
                  dir="ltr"
                  className="font-mono text-4xl font-extrabold tracking-[0.35em] text-amber-400 py-2 tabular-nums"
                >
                  {issuedReturnCode}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyReturnCode()}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-bold text-[#F4F1EA] transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'اتنسخ الكود!' : 'نسخ الكود'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onJoined(pendingSession)}
                className="w-full min-h-[52px] rounded-2xl bg-amber-500 text-[#07080D] font-display text-base font-extrabold hover:bg-amber-400 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>حفظت الكود، ادخل الغرفة</span>
              </button>
            </div>
          )}
          </motion.div>

          <motion.aside
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05 }}
            aria-label="دليل سريع للعبة"
            className="w-full max-w-[440px] mx-auto min-[900px]:max-w-[270px] min-[900px]:mr-auto min-[900px]:ml-0 rounded-3xl bg-[#0E111A]/90 border border-white/10 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-sm font-extrabold text-[#F4F1EA]">
                  دليل سريع للعبة
                </h2>
                <p className="text-[11px] text-slate-400">ازاي تلعبوا في 3 خطوات</p>
              </div>
            </div>

            <ol className="space-y-3.5 text-xs leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-400 font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  1
                </span>
                <div>
                  <div className="font-bold text-slate-200">خد كود الغرفة</div>
                  <p className="text-slate-400 mt-0.5">
                    اكتب الكود المكون من 5 حروف واختار اسمك، واحفظ كود الرجوع المكون من 4 أرقام.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-400 font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  2
                </span>
                <div>
                  <div className="font-bold text-slate-200">جاوب في سرك</div>
                  <p className="text-slate-400 mt-0.5">
                    الأسئلة بتظهر للكل في نفس اللحظة، ومعاكم 6 دقايق من أول إجابة من غير ما حد يشوف كلام التاني.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-400 font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  3
                </span>
                <div>
                  <div className="font-bold text-slate-200">كشف الإجابات والشات</div>
                  <p className="text-slate-400 mt-0.5">
                    أول ما الكل يجاوب الإجابات بتنزل مع بعض وتقدروا تتفاعلوا بـ 😂 🔥 😳 وتدردشوا في الشات.
                  </p>
                </div>
              </li>
            </ol>

            <div className="pt-3 border-t border-white/10 space-y-1.5 text-[11px] text-slate-400">
              <div className="flex items-center justify-between">
                <span>بنك الأسئلة الجاهزة</span>
                <span className="font-mono font-bold text-amber-400 tabular-nums">150+ سؤال</span>
              </div>
              <div className="flex items-center justify-between">
                <span>التصنيفات</span>
                <span className="text-slate-300">خفيف · محرج · صراحة · نص الليل</span>
              </div>
            </div>
          </motion.aside>
        </div>
      </main>

      <footer className="relative z-10 text-center py-4 px-4 text-xs text-slate-500">
        نص الليل · جلسات صحاب في الوقت الفعلي · <span dir="ltr">mohamed studio</span>
      </footer>
    </div>
  );
};
