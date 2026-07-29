// ============================================================================
// Local-first sync helpers.
//
// ElectroPro runs on the shop counter, so the UI must never stall or fail on a
// flaky connection: the persisted zustand state is the working copy and
// Supabase is kept in step in the background.
// ============================================================================

const log = (label: string, e: unknown) =>
  console.warn(`[ElectroPro] ${label} — sync différé:`, e instanceof Error ? e.message : e)

/** Push a change to Supabase without blocking the caller. */
export const sync = (label: string, fn: () => Promise<unknown>): void => {
  void fn().catch((e) => log(label, e))
}

/** Best-effort read: returns null when Supabase is unreachable or not migrated yet. */
export const pull = async <T>(label: string, fn: () => Promise<T>): Promise<T | null> => {
  try {
    return await fn()
  } catch (e) {
    log(label, e)
    return null
  }
}
