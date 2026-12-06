import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-[#07080D] shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>مفيش نت دلوقتي — جاري عرض آخر بيانات محفوظة</span>
    </div>
  );
};
