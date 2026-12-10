import { offlineStorage, saveJson, loadJson } from '../storage/offlineCache';
import { apiFetch } from '../api/client';
import { OfflineMutation } from '../../types';

export async function getOfflineQueue(): Promise<OfflineMutation[]> {
  return loadJson<OfflineMutation[]>(offlineStorage.KEYS.QUEUE, []);
}

export async function enqueueOfflineMutation(mutation: Omit<OfflineMutation, 'queuedAt'>): Promise<OfflineMutation[]> {
  const queue = await getOfflineQueue();
  const next: OfflineMutation[] = [
    ...queue,
    { ...mutation, queuedAt: new Date().toISOString() },
  ];
  await saveJson(offlineStorage.KEYS.QUEUE, next);
  return next;
}

export async function flushOfflineQueue(): Promise<{ syncedCount: number; remaining: number }> {
  const queue = await getOfflineQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, remaining: 0 };
  }

  const token = await offlineStorage.getToken();
  if (!token) {
    return { syncedCount: 0, remaining: queue.length };
  }

  const batch = queue.slice(0, 50);
  const res = await apiFetch<{ success: boolean; data: { syncedCount: number } }>('/tasks/sync', {
    method: 'POST',
    body: JSON.stringify({
      operations: batch.map((op) => ({
        offlineClientId: op.offlineClientId,
        type: op.type,
        payload: op.payload,
      })),
    }),
  });

  const remainingOps = queue.slice(batch.length);
  await saveJson(offlineStorage.KEYS.QUEUE, remainingOps);
  return { syncedCount: res.data.syncedCount, remaining: remainingOps.length };
}
