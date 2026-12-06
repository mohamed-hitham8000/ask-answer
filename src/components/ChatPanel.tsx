import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, VolumeX, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ChatMessage } from '../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  myPlayerId: string;
  isMuted: boolean;
  onSend: (text: string) => Promise<void>;
  disabled?: boolean;
}

function formatArabicTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  myPlayerId,
  isMuted,
  onSend,
  disabled = false,
}) => {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lastReadCount, setLastReadCount] = useState(messages.length);

  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const mobileScrollRef = useRef<HTMLDivElement>(null);

  const unreadCount = mobileOpen ? 0 : Math.max(0, messages.length - lastReadCount);

  useEffect(() => {
    if (mobileOpen) {
      setLastReadCount(messages.length);
    }
  }, [mobileOpen, messages.length]);

  useEffect(() => {
    if (desktopScrollRef.current) {
      desktopScrollRef.current.scrollTop = desktopScrollRef.current.scrollHeight;
    }
    if (mobileOpen && mobileScrollRef.current) {
      mobileScrollRef.current.scrollTop = mobileScrollRef.current.scrollHeight;
    }
  }, [messages.length, mobileOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || isMuted || disabled) return;
    setSending(true);
    setError(null);
    try {
      await onSend(trimmed);
      setText('');
      setLastReadCount(messages.length + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  const renderMessageList = (scrollRef: React.RefObject<HTMLDivElement | null>) => (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
      {messages.length === 0 ? (
        <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center text-slate-400 text-sm px-4">
          <MessageCircle className="w-7 h-7 text-slate-600 mb-2" />
          <p>الشات فاضي لسه — افتح الكلام مع الشلة!</p>
        </div>
      ) : (
        messages.map((msg) => {
          const isMe = msg.playerId === myPlayerId;
          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-start' : 'items-end'}`}>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1 px-1">
                <span className={isMe ? 'text-amber-400 font-bold' : 'text-slate-300 font-medium'}>
                  {msg.username}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatArabicTime(msg.createdAt)}</span>
              </div>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words ${
                  isMe
                    ? 'bg-amber-500/15 border border-amber-500/30 text-[#F4F1EA]'
                    : 'bg-white/[0.05] border border-white/10 text-slate-100'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  const renderInputBar = () => (
    <form onSubmit={(e) => void handleSubmit(e)} className="p-3 border-t border-white/10 bg-[#0A0C12]">
      {isMuted ? (
        <div className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs font-medium">
          <VolumeX className="w-4 h-4 shrink-0" />
          <span>أنت مكتوم حالياً في الشات</span>
        </div>
      ) : (
        <>
          {error && <p className="text-xs text-rose-400 mb-2 px-1">{error}</p>}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              disabled={sending || disabled}
              placeholder="اكتب رسالة للشلة..."
              className="flex-1 min-h-[44px] rounded-xl bg-[#131724] border border-white/10 px-3.5 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
            />
            <button
              type="submit"
              disabled={sending || disabled || !text.trim()}
              aria-label="إرسال"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-amber-500 text-[#07080D] flex items-center justify-center hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </form>
  );

  return (
    <>
      {/* Wide screens: dedicated side panel */}
      <aside
        aria-label="الشات الجماعي"
        className="hidden lg:flex flex-col w-[350px] shrink-0 h-[calc(100vh-96px)] sticky top-20 rounded-2xl bg-[#0E111A] border border-white/10 overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-sm font-bold text-[#F4F1EA]">شات الجلسة</h2>
          </div>
          <span className="text-xs text-slate-400 tabular-nums">{messages.length} رسالة</span>
        </div>
        {renderMessageList(desktopScrollRef)}
        {renderInputBar()}
      </aside>

      {/* Mobile: floating trigger button with unread badge */}
      <div className="lg:hidden fixed bottom-4 left-4 z-30">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="فتح الشات الجماعي"
          className="relative min-h-[48px] px-4 rounded-2xl bg-[#131724] border border-amber-500/40 text-[#F4F1EA] shadow-xl flex items-center gap-2 hover:bg-[#191F30] transition-colors cursor-pointer"
        >
          <MessageCircle className="w-5 h-5 text-amber-400" />
          <span className="text-sm font-bold">الشات</span>
          {unreadCount > 0 && (
            <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-amber-500 text-[#07080D] text-xs font-extrabold flex items-center justify-center tabular-nums">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Mobile: slide-up sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="relative z-10 w-full max-h-[82vh] h-[72vh] rounded-t-3xl bg-[#0E111A] border-t border-white/15 flex flex-col overflow-hidden shadow-2xl"
            >
              <div className="pt-2.5 pb-3 px-4 border-b border-white/10">
                <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-3" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-amber-400" />
                    <h2 className="font-display text-base font-bold text-[#F4F1EA]">شات الجلسة</h2>
                    <span className="text-xs text-slate-400 tabular-nums">· {messages.length}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="إغلاق الشات"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              {renderMessageList(mobileScrollRef)}
              {renderInputBar()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
