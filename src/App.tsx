/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerGameView } from './components/PlayerGameView';
import { PlayerJoinView } from './components/PlayerJoinView';
import {
  clearPlayerSession,
  getSavedPlayerSession,
  verifySavedPlayerSession,
  type SavedPlayerSession,
} from './lib/gameService';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'حدث خطأ غير متوقع.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07080D] text-[#F4F1EA] flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-3xl bg-[#0E111A] border border-white/10 p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-bold">حصل خطأ في الاتصال بقاعدة البيانات</h1>
            <p className="text-xs text-slate-400 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 text-[#07080D] font-bold text-sm cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [route, setRoute] = useState<'player' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'player',
  );
  const [playerSession, setPlayerSession] = useState<SavedPlayerSession | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'player');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      const saved = getSavedPlayerSession();
      if (saved) {
        const valid = await verifySavedPlayerSession(saved);
        if (valid) {
          setPlayerSession(saved);
        } else {
          clearPlayerSession();
        }
      }
      setBooting(false);
    };
    void restoreSession();
  }, []);

  const navigateTo = (path: '/' | '/admin') => {
    window.history.pushState({}, '', path);
    setRoute(path === '/admin' ? 'admin' : 'player');
  };

  return (
    <AppErrorBoundary>
      <OfflineIndicator />
      {route === 'admin' ? (
        <AdminDashboard
          onBackToPlayer={() => navigateTo('/')}
          onJoinedAsPlayer={(session) => {
            setPlayerSession(session);
            navigateTo('/');
          }}
        />
      ) : booting ? (
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center text-sm text-slate-400">
          جاري تحميل نص الليل...
        </div>
      ) : playerSession ? (
        <PlayerGameView
          playerSession={playerSession}
          onExit={() => setPlayerSession(null)}
          onOpenAdmin={() => navigateTo('/admin')}
        />
      ) : (
        <PlayerJoinView
          onJoined={(session) => setPlayerSession(session)}
          onGoAdmin={() => navigateTo('/admin')}
        />
      )}
    </AppErrorBoundary>
  );
}
