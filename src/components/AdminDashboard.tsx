import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Gamepad2,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { apiRequest, setInMemoryAdminToken, setInMemoryPlayerToken } from '../lib/api';
import type { AdminSessionDetail, AdminSessionSummary } from '../types';
import { BrandLogo } from './BrandLogo';

interface AdminDashboardProps {
  onBackToPlayer: () => void;
  onJoinedAsPlayer: (sessionCode: string) => void;
}

function statusArabic(status: string): string {
  if (status === 'lobby') return 'في الانتظار';
  if (status === 'playing') return 'شغالة الآن';
  return 'منتهية (أرشيف)';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onBackToPlayer,
  onJoinedAsPlayer,
}) => {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminName, setAdminName] = useState('mohamed');

  // Login form
  const [loginUser, setLoginUser] = useState('mohamed');
  const [loginPass, setLoginPass] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [sessions, setSessions] = useState<AdminSessionSummary[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminSessionDetail | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Create session modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [autoStartCountInput, setAutoStartCountInput] = useState('');
  const [createAutoNext, setCreateAutoNext] = useState(true);

  // Change password modal
  const [showPassModal, setShowPassModal] = useState(false);
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');

  // Question drafting
  const [customQuestion, setCustomQuestion] = useState('');
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [revealedCodes, setRevealedCodes] = useState<Record<string, boolean>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    const res = await apiRequest<{ sessions: AdminSessionSummary[] }>('/api/admin/sessions', {
      authRole: 'admin',
    });
    setSessions(res.sessions);
    setSelectedCode((prev) => {
      if (prev && res.sessions.some((s) => s.code === prev)) return prev;
      return res.sessions[0]?.code ?? null;
    });
  }, []);

  const loadDetail = useCallback(async (code: string) => {
    const res = await apiRequest<AdminSessionDetail>(`/api/admin/sessions/${code}`, {
      authRole: 'admin',
    });
    setDetail(res);
  }, []);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await apiRequest<{ authenticated: boolean; username?: string }>('/api/admin/me', {
          authRole: 'admin',
        });
        if (res.authenticated) {
          setAuthenticated(true);
          if (res.username) setAdminName(res.username);
        }
      } catch {
        setAuthenticated(false);
      } finally {
        setCheckingAuth(false);
      }
    };
    void check();
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    void loadSessions();
    const timer = setInterval(() => {
      void loadSessions();
    }, 3000);
    return () => clearInterval(timer);
  }, [authenticated, loadSessions]);

  useEffect(() => {
    if (!authenticated || !selectedCode) {
      setDetail(null);
      return;
    }
    void loadDetail(selectedCode);
    const timer = setInterval(() => {
      void loadDetail(selectedCode);
    }, 2000);
    return () => clearInterval(timer);
  }, [authenticated, selectedCode, loadDetail]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await apiRequest<{ token: string; username: string }>('/api/admin/login', {
        method: 'POST',
        authRole: 'none',
        body: { username: loginUser.trim(), password: loginPass },
      });
      setInMemoryAdminToken(res.token);
      setAdminName(res.username);
      setAuthenticated(true);
      setLoginPass('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'فشل تسجيل الدخول.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/admin/logout', { method: 'POST', authRole: 'admin' });
    } catch {
      // ignore
    }
    setInMemoryAdminToken(null);
    setAuthenticated(false);
    setDetail(null);
    setSessions([]);
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('create');
    setActionError(null);
    try {
      const res = await apiRequest<{ session: AdminSessionSummary }>('/api/admin/sessions', {
        method: 'POST',
        authRole: 'admin',
        body: {
          autoStartCount: autoStartCountInput.trim() ? Number(autoStartCountInput.trim()) : null,
          autoNextEnabled: createAutoNext,
        },
      });
      setShowCreateModal(false);
      setAutoStartCountInput('');
      await loadSessions();
      setSelectedCode(res.session.code);
      setActionSuccess(`تم إنشاء الغرفة بكود ${res.session.code}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إنشاء الغرفة.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('pass');
    setActionError(null);
    try {
      await apiRequest('/api/admin/change-password', {
        method: 'POST',
        authRole: 'admin',
        body: { currentPassword: currPass, newPassword: newPass },
      });
      setShowPassModal(false);
      setCurrPass('');
      setNewPass('');
      setActionSuccess('تم تغيير باسورد الأدمن بنجاح.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور.');
    } finally {
      setBusyAction(null);
    }
  };

  const runSessionAction = async (
    key: string,
    fn: () => Promise<AdminSessionDetail>,
    successMsg?: string,
  ) => {
    setBusyAction(key);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await fn();
      setDetail(updated);
      void loadSessions();
      if (successMsg) setActionSuccess(successMsg);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'حصل خطأ في تنفيذ الإجراء.');
    } finally {
      setBusyAction(null);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // ignore
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#07080D] flex items-center justify-center p-6">
        <p className="text-sm text-slate-400">جاري التحقق من صلاحية المضيف...</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#07080D] text-[#F4F1EA] flex flex-col justify-center items-center px-4 py-8">
        <div className="w-full max-w-[420px] rounded-3xl bg-[#0E111A] border border-white/10 p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex flex-col items-center text-center space-y-2.5">
            <BrandLogo size="md" />
            <h1 className="font-display text-2xl font-extrabold">لوحة مضيف نص الليل</h1>
            <p className="text-xs text-slate-400">سجّل دخول بحساب الأدمن لإدارة الغرف والأسئلة.</p>
          </div>

          <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="adm-user" className="block text-xs font-bold text-slate-300">
                اسم المستخدم
              </label>
              <input
                id="adm-user"
                type="text"
                dir="ltr"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                className="w-full min-h-[48px] rounded-2xl bg-[#131724] border border-white/15 px-4 text-sm text-[#F4F1EA] focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adm-pass" className="block text-xs font-bold text-slate-300">
                كلمة المرور
              </label>
              <input
                id="adm-pass"
                type="password"
                dir="ltr"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="••••••••••••"
                className="w-full min-h-[48px] rounded-2xl bg-[#131724] border border-white/15 px-4 text-sm text-[#F4F1EA] focus:outline-none focus:border-amber-500"
              />
            </div>

            {loginError && (
              <div role="alert" className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-300">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full min-h-[50px] rounded-2xl bg-amber-500 text-[#07080D] font-display font-extrabold text-sm hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
            >
              {loginBusy ? 'بندخل...' : 'دخول الأدمن'}
            </button>
          </form>

          <button
            type="button"
            onClick={onBackToPlayer}
            className="w-full min-h-[44px] rounded-2xl border border-white/10 text-xs font-medium text-slate-400 hover:text-white hover:bg-white/[0.04] cursor-pointer"
          >
            الرجوع لشاشة اللاعبين
          </button>
        </div>
      </div>
    );
  }

  const draftRounds = detail?.rounds.filter((r) => r.status === 'draft') ?? [];
  const activeOrPastRounds = detail?.rounds.filter((r) => r.status !== 'draft') ?? [];

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F4F1EA]">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-30 bg-[#07080D]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <span className="font-display font-extrabold text-base block truncate">
                إدارة نص الليل · {adminName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="min-h-[42px] px-4 rounded-xl bg-amber-500 text-[#07080D] font-bold text-xs sm:text-sm hover:bg-amber-400 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء لعبة جديدة</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPassModal(true)}
              title="تغيير باسورد الأدمن"
              className="min-h-[42px] px-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-medium text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">تغيير الباسورد</span>
            </button>

            <button
              type="button"
              onClick={onBackToPlayer}
              className="min-h-[42px] px-3 rounded-xl bg-white/[0.05] text-xs font-medium text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              شاشة اللاعب
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="تسجيل خروج"
              className="min-w-[42px] min-h-[42px] rounded-xl bg-white/[0.04] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {actionError && (
          <div role="alert" className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300 flex items-center justify-between gap-3">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} className="text-rose-200 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {actionSuccess && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300 flex items-center justify-between gap-3">
            <span>{actionSuccess}</span>
            <button type="button" onClick={() => setActionSuccess(null)} className="text-emerald-200 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sessions Sidebar */}
          <aside className="lg:col-span-4 rounded-3xl bg-[#0E111A] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-sm font-bold text-[#F4F1EA]">كل الجلسات والأرشيف</h2>
              <span className="text-xs text-slate-400 tabular-nums">{sessions.length}</span>
            </div>

            {sessions.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-slate-400">مفيش جلسات لسه.</p>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#07080D] text-xs font-bold cursor-pointer"
                >
                  اعمل أول غرفة دلوقتي
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto">
                {sessions.map((s) => {
                  const selected = s.code === selectedCode;
                  return (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => setSelectedCode(s.code)}
                      className={`w-full text-right rounded-2xl p-3.5 border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/12 border-amber-500/50'
                          : 'bg-white/[0.02] border-white/8 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span dir="ltr" className="font-mono text-base font-extrabold text-amber-400 tracking-wider">
                          {s.code}
                        </span>
                        <span className="text-xs text-slate-300 font-medium">{statusArabic(s.status)}</span>
                      </div>
                      <div className="mt-1.5 text-xs text-slate-400 flex items-center gap-2 tabular-nums">
                        <span>{s.playerCount} لاعبين</span>
                        <span aria-hidden="true">·</span>
                        <span>{s.roundCount} جولات</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Selected Session Details */}
          <main className="lg:col-span-8 space-y-5">
            {!detail ? (
              <div className="rounded-3xl bg-[#0E111A] border border-white/10 p-10 text-center text-slate-400 text-sm">
                اختار جلسة من القائمة أو أنشئ لعبة جديدة عشان تبدأ.
              </div>
            ) : (
              <>
                {/* Session Header & Controls */}
                <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span dir="ltr" className="font-mono text-3xl font-extrabold tracking-[0.2em] text-amber-400">
                        {detail.session.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyCode(detail.session.code)}
                        className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedCode === detail.session.code ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCode === detail.session.code ? 'اتنسخ' : 'نسخ الكود'}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyAction === 'play_self'}
                        onClick={() => {
                          setBusyAction('play_self');
                          setActionError(null);
                          void apiRequest<{ token: string; sessionCode: string }>(
                            `/api/admin/sessions/${detail.session.code}/join-as-player`,
                            { method: 'POST', authRole: 'admin', body: {} },
                          )
                            .then((res) => {
                              setInMemoryPlayerToken(res.token);
                              onJoinedAsPlayer(res.sessionCode);
                            })
                            .catch((err) => {
                              setActionError(
                                err instanceof Error ? err.message : 'تعذر الدخول كلاعب.',
                              );
                            })
                            .finally(() => setBusyAction(null));
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#07080D] font-bold text-xs sm:text-sm hover:bg-amber-400 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Gamepad2 className="w-4 h-4" />
                        <span>{busyAction === 'play_self' ? 'جاري الدخول...' : 'العب في الجلسة دي'}</span>
                      </button>

                      {detail.session.status === 'lobby' && (
                        <button
                          type="button"
                          disabled={busyAction === 'start'}
                          onClick={() =>
                            void runSessionAction('start', () =>
                              apiRequest(`/api/admin/sessions/${detail.session.code}/start`, {
                                method: 'POST',
                                authRole: 'admin',
                              }),
                            )
                          }
                          className="min-h-[44px] px-5 rounded-xl bg-emerald-500 text-[#07080D] font-bold text-sm hover:bg-emerald-400 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                          <span>ابدأ اللعبة</span>
                        </button>
                      )}

                      {detail.session.status !== 'ended' && (
                        <button
                          type="button"
                          disabled={busyAction === 'end'}
                          onClick={() =>
                            void runSessionAction('end', () =>
                              apiRequest(`/api/admin/sessions/${detail.session.code}/end`, {
                                method: 'POST',
                                authRole: 'admin',
                              }),
                            )
                          }
                          className="min-h-[44px] px-4 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 font-bold text-xs hover:bg-rose-500/25 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Square className="w-3.5 h-3.5" />
                          <span>إنهاء اللعبة</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Settings strip */}
                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="text-slate-400 flex items-center gap-2">
                      <span>الحالة: {statusArabic(detail.session.status)}</span>
                      {detail.session.autoStartCount && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">بدء تلقائي عند {detail.session.autoStartCount} لاعبين</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={busyAction === 'toggleAutoNext'}
                      onClick={() =>
                        void runSessionAction('toggleAutoNext', () =>
                          apiRequest(`/api/admin/sessions/${detail.session.code}/settings`, {
                            method: 'PATCH',
                            authRole: 'admin',
                            body: { autoNextEnabled: !detail.session.autoNextEnabled },
                          }),
                        )
                      }
                      className={`min-h-[38px] px-3.5 rounded-xl border font-bold transition-colors cursor-pointer ${
                        detail.session.autoNextEnabled
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-white/[0.04] border-white/10 text-slate-400'
                      }`}
                    >
                      السؤال التالي تلقائياً: {detail.session.autoNextEnabled ? 'شغال' : 'مقفول'}
                    </button>
                  </div>
                </section>

                {/* Question Composer (Active sessions) */}
                {detail.session.status !== 'ended' && (
                  <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display text-base font-bold">إدارة الأسئلة</h3>
                      <button
                        type="button"
                        disabled={busyAction === 'gen'}
                        onClick={() =>
                          void runSessionAction(
                            'gen',
                            () =>
                              apiRequest(`/api/admin/sessions/${detail.session.code}/rounds/generate`, {
                                method: 'POST',
                                authRole: 'admin',
                                body: {},
                              }),
                            'تم توليد مسودة سؤال بـ Gemini — راجعها قبل النشر.',
                          )
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#07080D] font-bold text-xs sm:text-sm hover:bg-amber-400 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>{busyAction === 'gen' ? 'Gemini بيكتب السؤال...' : 'سؤال جديد بـ Gemini'}</span>
                      </button>
                    </div>

                    {/* Draft Previews (editable/regeneratable before showing to players) */}
                    {draftRounds.map((draft) => {
                      const draftVal = draftEdits[draft.id] ?? draft.question;
                      return (
                        <div
                          key={draft.id}
                          className="rounded-2xl bg-amber-500/[0.07] border border-amber-500/35 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between text-xs text-amber-300 font-bold">
                            <span>مسودة جولة {draft.roundNumber} (لسه مظهرتش للاعبين)</span>
                            <span>{draft.source === 'gemini' ? 'مولد بـ Gemini' : 'سؤال مخصص'}</span>
                          </div>
                          <textarea
                            rows={2}
                            maxLength={400}
                            value={draftVal}
                            onChange={(e) =>
                              setDraftEdits((prev) => ({ ...prev, [draft.id]: e.target.value }))
                            }
                            className="w-full rounded-xl bg-[#0E111A] border border-white/15 p-3 text-sm text-[#F4F1EA] focus:outline-none focus:border-amber-500 resize-none"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={busyAction === `pub_${draft.id}`}
                              onClick={() =>
                                void runSessionAction(
                                  `pub_${draft.id}`,
                                  () =>
                                    apiRequest(
                                      `/api/admin/sessions/${detail.session.code}/rounds/${draft.id}`,
                                      {
                                        method: 'PATCH',
                                        authRole: 'admin',
                                        body: { question: draftVal, publish: true },
                                      },
                                    ),
                                  'تم نشر السؤال لكل اللاعبين!',
                                )
                              }
                              className="min-h-[42px] px-4 rounded-xl bg-amber-500 text-[#07080D] font-bold text-xs hover:bg-amber-400 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>اعتماد ونشر السؤال</span>
                            </button>

                            <button
                              type="button"
                              disabled={busyAction === `regen_${draft.id}`}
                              onClick={() =>
                                void runSessionAction(`regen_${draft.id}`, async () => {
                                  const res = await apiRequest<AdminSessionDetail>(
                                    `/api/admin/sessions/${detail.session.code}/rounds/generate`,
                                    {
                                      method: 'POST',
                                      authRole: 'admin',
                                      body: { roundId: draft.id },
                                    },
                                  );
                                  setDraftEdits((prev) => {
                                    const copy = { ...prev };
                                    delete copy[draft.id];
                                    return copy;
                                  });
                                  return res;
                                })
                              }
                              className="min-h-[42px] px-3.5 rounded-xl bg-white/[0.07] text-slate-200 font-bold text-xs hover:bg-white/12 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>إعادة توليد</span>
                            </button>

                            <button
                              type="button"
                              disabled={busyAction === `save_${draft.id}`}
                              onClick={() =>
                                void runSessionAction(
                                  `save_${draft.id}`,
                                  () =>
                                    apiRequest(
                                      `/api/admin/sessions/${detail.session.code}/rounds/${draft.id}`,
                                      {
                                        method: 'PATCH',
                                        authRole: 'admin',
                                        body: { question: draftVal },
                                      },
                                    ),
                                  'تم حفظ التعديل.',
                                )
                              }
                              className="min-h-[42px] px-3.5 rounded-xl border border-white/15 text-slate-300 text-xs hover:bg-white/[0.06] cursor-pointer"
                            >
                              حفظ التعديل
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Custom Question Input */}
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <label htmlFor="custom-q" className="block text-xs font-bold text-slate-300">
                        أو اكتب سؤال من عندك
                      </label>
                      <textarea
                        id="custom-q"
                        rows={2}
                        maxLength={400}
                        value={customQuestion}
                        onChange={(e) => setCustomQuestion(e.target.value)}
                        placeholder="اكتب سؤال جريء ومضحك هنا..."
                        className="w-full rounded-2xl bg-[#131724] border border-white/15 p-3 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!customQuestion.trim() || busyAction === 'custom_pub'}
                          onClick={() =>
                            void runSessionAction('custom_pub', async () => {
                              const res = await apiRequest<AdminSessionDetail>(
                                `/api/admin/sessions/${detail.session.code}/rounds`,
                                {
                                  method: 'POST',
                                  authRole: 'admin',
                                  body: { question: customQuestion.trim(), publishNow: true },
                                },
                              );
                              setCustomQuestion('');
                              return res;
                            })
                          }
                          className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-[#F4F1EA] disabled:opacity-45 cursor-pointer"
                        >
                          نشر السؤال فوراً
                        </button>
                        <button
                          type="button"
                          disabled={!customQuestion.trim() || busyAction === 'custom_draft'}
                          onClick={() =>
                            void runSessionAction('custom_draft', async () => {
                              const res = await apiRequest<AdminSessionDetail>(
                                `/api/admin/sessions/${detail.session.code}/rounds`,
                                {
                                  method: 'POST',
                                  authRole: 'admin',
                                  body: { question: customQuestion.trim(), publishNow: false },
                                },
                              );
                              setCustomQuestion('');
                              return res;
                            })
                          }
                          className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-medium text-slate-300 hover:bg-white/[0.05] disabled:opacity-45 cursor-pointer"
                        >
                          حفظ كمسودة
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* Live Players List */}
                <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold">اللاعبين ({detail.players.length})</h3>
                    <span className="text-xs text-slate-400">تحديث لحظي</span>
                  </div>

                  {detail.players.length === 0 ? (
                    <p className="text-sm text-slate-400 py-3">لسه مفيش لاعبين دخلوا بالكود.</p>
                  ) : (
                    <div className="divide-y divide-white/8">
                      {detail.players.map((p) => {
                        const showCode = Boolean(revealedCodes[p.id]);
                        return (
                          <div
                            key={p.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 text-sm font-bold text-[#F4F1EA]">
                                <span>{p.username}</span>
                                {p.isMuted && <span className="text-xs text-rose-400 font-normal">· مكتوم</span>}
                              </div>
                              <div className="text-xs text-slate-400 font-mono tabular-nums">
                                كود الرجوع: {showCode ? p.returnCode : '••••'}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedCodes((prev) => ({ ...prev, [p.id]: !prev[p.id] }))
                                }
                                title="عرض/إخفاء كود الرجوع"
                                className="min-h-[38px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-xs text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                              >
                                {showCode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                <span>{showCode ? 'إخفاء' : 'عرض الكود'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void runSessionAction(`rc_${p.id}`, async () => {
                                    const res = await apiRequest<{
                                      returnCode: string;
                                      detail: AdminSessionDetail;
                                    }>(
                                      `/api/admin/sessions/${detail.session.code}/players/${p.id}/reset-code`,
                                      { method: 'POST', authRole: 'admin' },
                                    );
                                    setRevealedCodes((prev) => ({ ...prev, [p.id]: true }));
                                    setActionSuccess(`كود الرجوع الجديد لـ ${p.username}: ${res.returnCode}`);
                                    return res.detail;
                                  })
                                }
                                title="إعادة تعيين كود الرجوع"
                                className="min-h-[38px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-xs text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>تغيير الكود</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void runSessionAction(`mute_${p.id}`, () =>
                                    apiRequest(
                                      `/api/admin/sessions/${detail.session.code}/players/${p.id}/mute`,
                                      {
                                        method: 'POST',
                                        authRole: 'admin',
                                        body: { muted: !p.isMuted },
                                      },
                                    ),
                                  )
                                }
                                className={`min-h-[38px] px-2.5 rounded-xl text-xs inline-flex items-center gap-1 cursor-pointer ${
                                  p.isMuted
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'
                                }`}
                              >
                                {p.isMuted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                                <span>{p.isMuted ? 'فك الكتم' : 'كتم'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void runSessionAction(`delp_${p.id}`, () =>
                                    apiRequest(
                                      `/api/admin/sessions/${detail.session.code}/players/${p.id}`,
                                      { method: 'DELETE', authRole: 'admin' },
                                    ),
                                  )
                                }
                                aria-label={`حذف ${p.username}`}
                                className="min-w-[38px] min-h-[38px] rounded-xl bg-rose-500/12 text-rose-300 hover:bg-rose-500/25 flex items-center justify-center cursor-pointer"
                              >
                                <UserX className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Rounds & Answers Inspector (Admin sees all answers even before reveal) */}
                <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-5 space-y-4">
                  <h3 className="font-display text-base font-bold">
                    الجولات والإجابات ({activeOrPastRounds.length})
                  </h3>

                  {activeOrPastRounds.length === 0 ? (
                    <p className="text-sm text-slate-400">لم يتم نشر أي سؤال في الجلسة دي لسه.</p>
                  ) : (
                    <div className="space-y-4">
                      {activeOrPastRounds.map((round) => (
                        <div key={round.id} className="rounded-2xl bg-[#131724] border border-white/8 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs text-slate-400 flex items-center gap-2">
                              <span className="text-amber-400 font-bold">جولة {round.roundNumber}</span>
                              <span aria-hidden="true">·</span>
                              <span>{round.status === 'active' ? 'جارية (مخفية للاعبين)' : 'ظاهرة للجميع'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {round.answeredCount}/{round.totalActivePlayers} إجابات
                              </span>
                            </div>

                            {round.status === 'active' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void runSessionAction(`rev_${round.id}`, () =>
                                    apiRequest(
                                      `/api/admin/sessions/${detail.session.code}/rounds/${round.id}`,
                                      {
                                        method: 'PATCH',
                                        authRole: 'admin',
                                        body: { revealNow: true },
                                      },
                                    ),
                                  )
                                }
                                className="min-h-[36px] px-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold hover:bg-amber-500/25 cursor-pointer"
                              >
                                إظهار الإجابات دلوقتي
                              </button>
                            )}
                          </div>

                          <p className="font-display text-base font-bold text-[#F4F1EA]">{round.question}</p>

                          {round.answers.length === 0 ? (
                            <p className="text-xs text-slate-500">مفيش إجابات وصلت للجولة دي لسه.</p>
                          ) : (
                            <div className="divide-y divide-white/8">
                              {round.answers.map((ans) => (
                                <div key={ans.id} className="py-2.5 flex items-start justify-between gap-3">
                                  <div className="space-y-0.5">
                                    <div className="text-xs font-bold text-slate-300">
                                      {ans.username}{' '}
                                      {ans.isFunniest && <span className="text-amber-400">· أكتر ضحك 😂</span>}
                                    </div>
                                    <p className={`text-sm ${ans.isMissing ? 'text-slate-500 italic' : 'text-[#F4F1EA]'}`}>
                                      {ans.text}
                                    </p>
                                  </div>
                                  {!ans.isMissing && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void runSessionAction(`dela_${ans.id}`, () =>
                                          apiRequest(
                                            `/api/admin/sessions/${detail.session.code}/answers/${ans.id}`,
                                            { method: 'DELETE', authRole: 'admin' },
                                          ),
                                        )
                                      }
                                      aria-label="حذف الإجابة"
                                      className="min-w-[36px] min-h-[36px] rounded-xl text-rose-400 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer shrink-0"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Live Chat Moderation */}
                <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold inline-flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-amber-400" />
                      <span>مراقبة الشات ({detail.chat.length})</span>
                    </h3>
                  </div>

                  {detail.chat.length === 0 ? (
                    <p className="text-sm text-slate-400">مفيش رسائل شات في الغرفة دي.</p>
                  ) : (
                    <div className="divide-y divide-white/8 max-h-72 overflow-y-auto">
                      {detail.chat.map((msg) => (
                        <div key={msg.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-amber-300">{msg.username}: </span>
                            <span className="text-sm text-slate-200 break-words">{msg.text}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void runSessionAction(`delm_${msg.id}`, () =>
                                apiRequest(
                                  `/api/admin/sessions/${detail.session.code}/chat/${msg.id}`,
                                  { method: 'DELETE', authRole: 'admin' },
                                ),
                              )
                            }
                            aria-label="حذف الرسالة"
                            className="min-w-[36px] min-h-[36px] rounded-xl text-rose-400 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </main>
        </div>
      </div>

      {/* Create Session Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#0E111A] border border-white/15 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">إنشاء لعبة جديدة</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateSession(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="auto-start-count" className="block text-xs font-bold text-slate-300">
                  عدد اللاعبين للبدء التلقائي (اختياري)
                </label>
                <input
                  id="auto-start-count"
                  type="number"
                  min={2}
                  max={50}
                  value={autoStartCountInput}
                  onChange={(e) => setAutoStartCountInput(e.target.value)}
                  placeholder="سيبه فاضي للبدء اليدوي فقط (مثلاً: 4)"
                  className="w-full min-h-[46px] rounded-xl bg-[#131724] border border-white/15 px-3.5 text-sm text-[#F4F1EA] focus:outline-none focus:border-amber-500"
                />
                <p className="text-[11px] text-slate-400">
                  لو حددت رقم، أول ما العدد يكتمل اللعبة تبدأ لوحدها بعد عداد 5 ثواني.
                </p>
              </div>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
                <span className="text-xs font-bold text-slate-200">
                  توليد السؤال التالي تلقائياً بعد 30 ثانية من ظهور الإجابات
                </span>
                <input
                  type="checkbox"
                  checked={createAutoNext}
                  onChange={(e) => setCreateAutoNext(e.target.checked)}
                  className="w-5 h-5 accent-amber-500 cursor-pointer"
                />
              </label>

              <button
                type="submit"
                disabled={busyAction === 'create'}
                className="w-full min-h-[48px] rounded-2xl bg-amber-500 text-[#07080D] font-display font-extrabold text-sm hover:bg-amber-400 cursor-pointer"
              >
                {busyAction === 'create' ? 'جاري الإنشاء...' : 'توليد كود الغرفة'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Change Admin Password Modal */}
      {showPassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#0E111A] border border-white/15 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">تغيير باسورد الأدمن</h2>
              <button
                type="button"
                onClick={() => setShowPassModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="curr-pass" className="block text-xs font-bold text-slate-300">
                  الباسورد الحالي
                </label>
                <input
                  id="curr-pass"
                  type="password"
                  dir="ltr"
                  required
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl bg-[#131724] border border-white/15 px-3.5 text-sm text-[#F4F1EA] focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="new-pass" className="block text-xs font-bold text-slate-300">
                  الباسورد الجديد (6 حروف على الأقل)
                </label>
                <input
                  id="new-pass"
                  type="password"
                  dir="ltr"
                  minLength={6}
                  required
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl bg-[#131724] border border-white/15 px-3.5 text-sm text-[#F4F1EA] focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={busyAction === 'pass'}
                className="w-full min-h-[48px] rounded-2xl bg-amber-500 text-[#07080D] font-display font-extrabold text-sm hover:bg-amber-400 cursor-pointer"
              >
                {busyAction === 'pass' ? 'جاري الحفظ...' : 'تحديث الباسورد'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
