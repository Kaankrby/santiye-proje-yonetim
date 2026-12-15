import type { RoomHandover } from './room-handover';

export type OfflineQueueItem =
  | {
      id: string;
      kind: 'room_update';
      entityKey: string;
      queuedAt: string;
      payload: RoomHandover;
    }
  | {
      id: string;
      kind: 'task_update';
      entityKey: string;
      queuedAt: string;
      payload: { taskCode: string; patch: Record<string, unknown> };
    }
  | {
      id: string;
      kind: 'confirmation_update';
      entityKey: string;
      queuedAt: string;
      payload: { code: string; patch: Record<string, unknown> };
    };

const STORAGE_KEY = 'santiye_offline_sync_queue_v1';

export function loadOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items: OfflineQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Enqueues an offline mutation, replacing any older queued entry for the same
 * (kind, entityKey) so only the freshest field state is synced when online.
 */
export function enqueueOfflineItem(
  item: Omit<OfflineQueueItem, 'id' | 'queuedAt'>,
): OfflineQueueItem[] {
  const current = loadOfflineQueue();
  const nextItem = {
    ...item,
    id: `oq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    queuedAt: new Date().toISOString(),
  } as OfflineQueueItem;
  const deduped = current.filter(
    (entry) =>
      !(entry.kind === item.kind && entry.entityKey === item.entityKey),
  );
  const next = [...deduped, nextItem];
  saveOfflineQueue(next);
  return next;
}

export function removeOfflineItem(id: string): OfflineQueueItem[] {
  const next = loadOfflineQueue().filter((entry) => entry.id !== id);
  saveOfflineQueue(next);
  return next;
}
