import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-300 text-sm font-medium hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/5 border border-white/15 text-[#F4F1EA] text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 text-amber-400" />
          <span>تثبيت على iPhone</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0E111A] border border-white/15 p-6 text-right shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-lg font-bold text-[#F4F1EA]">تثبيت نص الليل على جهازك</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="إغلاق"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-mono text-amber-400 font-semibold">1.</span>
                  <span>
                    اضغط على زرار المشاركة <Share className="inline w-4 h-4 text-amber-400 mx-1" /> في شريط Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono text-amber-400 font-semibold">2.</span>
                  <span>انزل لتحت واضغط على &ldquo;إضافة إلى الشاشة الرئيسية&rdquo; (Add to Home Screen).</span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-amber-500 text-[#07080D] font-bold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
              >
                تمام
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
