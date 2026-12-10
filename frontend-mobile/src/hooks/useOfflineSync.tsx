import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { MobileUser } from '../types';
import { offlineStorage } from '../services/storage/offlineCache';
import { flushOfflineQueue, getOfflineQueue } from '../services/sync/offlineQueue';

interface AppContextValue {
  user: MobileUser | null;
  isOnline: boolean;
  pendingSyncCount: number;
  lastSyncMessage: string | null;
  setAuthSession: (token: string, user: MobileUser) => Promise<void>;
  signOut: () => Promise<void>;
  refreshQueueCount: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  const refreshQueueCount = useCallback(async () => {
    const q = await getOfflineQueue();
    setPendingSyncCount(q.length);
  }, []);

  const syncNow = useCallback(async () => {
    try {
      const res = await flushOfflineQueue();
      await refreshQueueCount();
      if (res.syncedCount > 0) {
        setLastSyncMessage(`Auto-synced ${res.syncedCount} offline item(s) to AWS!`);
        setTimeout(() => setLastSyncMessage(null), 5000);
      }
    } catch {
      // Remain queued until network/API recovers
    }
  }, [refreshQueueCount]);

  useEffect(() => {
    offlineStorage.getUser<MobileUser>().then((u) => {
      if (u) setUser(u);
    });
    refreshQueueCount();

    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(online);
      if (online) {
        syncNow();
      }
    });

    return () => unsubscribe();
  }, [refreshQueueCount, syncNow]);

  const setAuthSession = useCallback(async (token: string, nextUser: MobileUser) => {
    await offlineStorage.saveToken(token);
    await offlineStorage.saveUser(nextUser);
    setUser(nextUser);
  }, []);

  const signOut = useCallback(async () => {
    await offlineStorage.clearSession();
    setUser(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        isOnline,
        pendingSyncCount,
        lastSyncMessage,
        setAuthSession,
        signOut,
        refreshQueueCount,
        syncNow,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
}
