import { create } from 'zustand'

/**
 * Live state of the background synchronisation with Supabase.
 *
 * Deliberately NOT persisted: it describes the current session only. The queue
 * it reports on lives in `utils/sync.ts` and is the part that survives a reload.
 */
interface SyncState {
  /** Writes still waiting to reach Supabase. */
  pending: number
  /** A flush is running right now. */
  syncing: boolean
  /** True once a Supabase session is available (reads/writes can pass RLS). */
  online: boolean
  /** Last synchronisation error, shown in the header indicator. */
  lastError: string | null
  /** ISO timestamp of the last fully drained queue. */
  lastSyncedAt: string | null
  set: (patch: Partial<Omit<SyncState, 'set'>>) => void
}

export const useSyncStore = create<SyncState>()((set) => ({
  pending: 0,
  syncing: false,
  online: false,
  lastError: null,
  lastSyncedAt: null,
  set: (patch) => set(patch),
}))
