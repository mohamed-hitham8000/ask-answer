/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerGameView } from './components/PlayerGameView';
import { PlayerJoinView } from './components/PlayerJoinView';
import { apiRequest } from './lib/api';

export default function App() {
  const [route, setRoute] = useState<'player' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'player',
  );
  const [activeSessionCode, setActiveSessionCode] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'player');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Same-device auto-login via HttpOnly cookie
  useEffect(() => {
    const checkMe = async () => {
      try {
        const res = await apiRequest<{
          authenticated: boolean;
          sessionCode?: string;
        }>('/api/player/me');
        if (res.authenticated && res.sessionCode) {
          setActiveSessionCode(res.sessionCode);
        }
      } catch {
        // Not logged in yet
      } finally {
        setBooting(false);
      }
    };
    void checkMe();
  }, []);

  const navigateTo = (path: '/' | '/admin') => {
    window.history.pushState({}, '', path);
    setRoute(path === '/admin' ? 'admin' : 'player');
  };

  return (
    <>
      <OfflineIndicator />
      {route === 'admin' ? (
        <AdminDashboard
          onBackToPlayer={() => navigateTo('/')}
          onJoinedAsPlayer={(code) => {
            setActiveSessionCode(code);
            navigateTo('/');
          }}
        />
      ) : booting ? (
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center text-sm text-slate-400">
          جاري تحميل نص الليل...
        </div>
      ) : activeSessionCode ? (
        <PlayerGameView
          sessionCode={activeSessionCode}
          onExit={() => setActiveSessionCode(null)}
          onOpenAdmin={() => navigateTo('/admin')}
        />
      ) : (
        <PlayerJoinView
          onJoined={(code) => setActiveSessionCode(code)}
          onGoAdmin={() => navigateTo('/admin')}
        />
      )}
    </>
  );
}
