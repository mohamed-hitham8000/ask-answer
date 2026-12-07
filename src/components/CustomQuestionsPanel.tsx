import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Search, Send, Trash2, X } from 'lucide-react';
import { QUESTION_CATEGORIES, type QuestionCategory } from '../data/questionsBank';
import {
  addBulkCustomBankQuestions,
  addCustomBankQuestion,
  createCustomRound,
  deleteCustomBankQuestion,
  updateCustomBankQuestion,
} from '../lib/gameService';
import type { CustomQuestionDoc } from '../types';

interface CustomQuestionsPanelProps {
  questions: CustomQuestionDoc[];
  activeRoomCode: string | null;
  activeRoomEnded: boolean;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
  onPublishedToRoom: () => void;
}

const EDITABLE_CATEGORIES = QUESTION_CATEGORIES.filter(
  (c): c is { id: QuestionCategory; label: string; description: string } => c.id !== 'all',
);

function getCategoryLabel(cat: QuestionCategory): string {
  return EDITABLE_CATEGORIES.find((c) => c.id === cat)?.label ?? cat;
}

export const CustomQuestionsPanel: React.FC<CustomQuestionsPanelProps> = ({
  questions,
  activeRoomCode,
  activeRoomEnded,
  onNotify,
  onError,
  onPublishedToRoom,
}) => {
  const [newQuestionsText, setNewQuestionsText] = useState('');
  const [newCategory, setNewCategory] = useState<QuestionCategory>('bold');
  const [filterCategory, setFilterCategory] = useState<QuestionCategory | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editCategory, setEditCategory] = useState<QuestionCategory>('bold');

  const parsedLinesCount = useMemo(() => {
    return newQuestionsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 3).length;
  }, [newQuestionsText]);

  const filteredQuestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return questions.filter((item) => {
      if (filterCategory !== 'all' && item.category !== filterCategory) return false;
      if (q && !item.text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [questions, filterCategory, searchTerm]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newQuestionsText.trim();
    if (!trimmed) return;

    setBusyKey('add');
    onError('');
    try {
      const lines = trimmed
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length <= 1) {
        await addCustomBankQuestion(lines[0] ?? trimmed, newCategory);
        onNotify('تم حفظ السؤال في بنك أسئلتك اليومي!');
      } else {
        const res = await addBulkCustomBankQuestions(trimmed, newCategory);
        if (res.added === 0) {
          onError('كل الأسئلة دي موجودة بالفعل أو أطول من 400 حرف.');
          return;
        }
        onNotify(
          res.skipped > 0
            ? `تم إضافة ${res.added} أسئلة جديدة (وتجاهل ${res.skipped} مكرر أو غير صالح).`
            : `تم إضافة ${res.added} أسئلة جديدة لبنك أسئلتك!`,
        );
      }
      setNewQuestionsText('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذر إضافة السؤال.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveEdit = async (id: string) => {
    setBusyKey(`edit_${id}`);
    onError('');
    try {
      await updateCustomBankQuestion(id, editText, editCategory);
      setEditingId(null);
      onNotify('تم تحديث السؤال.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذر تعديل السؤال.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyKey(`del_${id}`);
    onError('');
    try {
      await deleteCustomBankQuestion(id);
      onNotify('تم حذف السؤال من بنكك.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذر حذف السؤال.');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePublishDirect = async (q: CustomQuestionDoc) => {
    if (!activeRoomCode) return;
    setBusyKey(`pub_${q.id}`);
    onError('');
    try {
      await createCustomRound(activeRoomCode, q.text, true);
      onNotify(`تم نشر السؤال فوراً في غرفة ${activeRoomCode}!`);
      onPublishedToRoom();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذر نشر السؤال في الغرفة.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Add Daily Questions Card */}
      <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-extrabold text-[#F4F1EA]">
            بنك أسئلتك اليومي ({questions.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            ضيف أي أسئلة جديدة هنا كل يوم — بتتحفظ في قاعدة البيانات وبتظهر تلقائياً بأولوية قبل الأسئلة الجاهزة في كل الغرف ولكل اللاعبين.
          </p>
        </div>

        <form onSubmit={(e) => void handleAdd(e)} className="space-y-3.5">
          <div className="flex flex-wrap gap-1.5">
            {EDITABLE_CATEGORIES.map((cat) => {
              const active = newCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setNewCategory(cat.id)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/20 border border-amber-500/50 text-amber-200'
                      : 'bg-white/[0.04] border border-white/10 text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="daily-q-input" className="block text-xs font-bold text-slate-300">
              اكتب سؤال واحد أو كذا سؤال تحت بعض (كل سطر = سؤال)
            </label>
            <textarea
              id="daily-q-input"
              rows={4}
              value={newQuestionsText}
              onChange={(e) => setNewQuestionsText(e.target.value)}
              placeholder={`مثال:\nإيه أكتر سر خايف الشلة تعرفه؟\nلو رجعت سنة ورا هتغير إيه؟`}
              className="w-full rounded-2xl bg-[#131724] border border-white/15 p-3.5 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400 tabular-nums">
              {parsedLinesCount > 0
                ? `${parsedLinesCount} ${parsedLinesCount === 1 ? 'سؤال جاهز للإضافة' : 'أسئلة جاهزة للإضافة'}`
                : 'طول السؤال بين 3 و400 حرف'}
            </span>
            <button
              type="submit"
              disabled={parsedLinesCount === 0 || busyKey === 'add'}
              className="min-h-[44px] px-5 rounded-xl bg-amber-500 text-[#07080D] font-display font-extrabold text-xs sm:text-sm hover:bg-amber-400 disabled:opacity-45 inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{busyKey === 'add' ? 'جاري الحفظ...' : 'إضافة لبنك الأسئلة'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Saved Questions List */}
      <section className="rounded-3xl bg-[#0E111A] border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold">
            الأسئلة اللي أضفتها ({filteredQuestions.length})
          </h3>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث في أسئلتك..."
              className="w-full min-h-[40px] rounded-xl bg-[#131724] border border-white/10 pr-9 pl-3 text-xs text-[#F4F1EA] placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUESTION_CATEGORIES.map((cat) => {
            const active = filterCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCategory(cat.id)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 border border-amber-500/50 text-amber-200'
                    : 'bg-white/[0.04] border border-white/10 text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="text-sm text-slate-400">
              {questions.length === 0
                ? 'لسه مضفتش أسئلة خاصة بيك — اكتب أول سؤال فوق وهيظهر في اللعب على طول.'
                : 'مفيش أسئلة مطابقة للبحث أو التصنيف ده.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[560px] overflow-y-auto">
            {filteredQuestions.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white/[0.03] border border-white/8 p-4 space-y-3"
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <textarea
                        rows={2}
                        maxLength={400}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full rounded-xl bg-[#131724] border border-white/15 p-3 text-sm text-[#F4F1EA] focus:outline-none focus:border-amber-500 resize-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as QuestionCategory)}
                          className="min-h-[38px] rounded-xl bg-[#131724] border border-white/15 px-3 text-xs text-[#F4F1EA] focus:outline-none focus:border-amber-500"
                        >
                          {EDITABLE_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyKey === `edit_${item.id}`}
                            onClick={() => void handleSaveEdit(item.id)}
                            className="min-h-[38px] px-3.5 rounded-xl bg-amber-500 text-[#07080D] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>حفظ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[38px] px-3 rounded-xl border border-white/15 text-slate-300 text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>إلغاء</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#F4F1EA] leading-relaxed">
                          {item.text}
                        </p>
                        <div className="text-xs text-slate-400">
                          {getCategoryLabel(item.category)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {activeRoomCode && !activeRoomEnded && (
                          <button
                            type="button"
                            disabled={busyKey === `pub_${item.id}`}
                            onClick={() => void handlePublishDirect(item)}
                            className="min-h-[36px] px-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 hover:bg-amber-500/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>نشر في {activeRoomCode}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditText(item.text);
                            setEditCategory(item.category);
                          }}
                          aria-label="تعديل السؤال"
                          className="min-w-[36px] min-h-[36px] rounded-xl bg-white/[0.05] text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={busyKey === `del_${item.id}`}
                          onClick={() => void handleDelete(item.id)}
                          aria-label="حذف السؤال"
                          className="min-w-[36px] min-h-[36px] rounded-xl bg-white/[0.05] text-rose-400 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
