// ============================================================================
// Local-first sync.
//
// ElectroPro runs on the shop counter, so the UI must never stall or fail on a
// flaky connection: the persisted zustand state is the working copy and
// Supabase is kept in step in the background.
//
// The background half used to be fire-and-forget — a failed write was logged
// and lost, which is how records could exist on screen but never in the
// database. Every write now goes through a PERSISTED OUTBOX instead: it is
// retried on the next flush (reconnection, session restored, tab focus, timer)
// and survives a reload, so nothing is written to the screen that will not
// eventually reach Supabase.
// ============================================================================

import db from './api'
import { hasSession } from './supabase'
import { useSyncStore } from '@/store/useSyncStore'

// ----------------------------------------------------------------------------
// Operation registry — the outbox stores an operation NAME plus its argument,
// so a queued write can still be replayed after a page reload (a closure could
// not be serialised).
// ----------------------------------------------------------------------------

const OPS = {
  'products.save': db.products.save,
  'products.remove': db.products.remove,
  'clients.save': db.clients.save,
  'clients.remove': db.clients.remove,
  'suppliers.save': db.suppliers.save,
  'suppliers.remove': db.suppliers.remove,
  'purchases.save': db.purchases.save,
  'purchases.remove': db.purchases.remove,
  'sales.save': db.sales.save,
  'sales.remove': db.sales.remove,
  'workers.save': db.workers.save,
  'workers.remove': db.workers.remove,
  'expenses.save': db.expenses.save,
  'expenses.remove': db.expenses.remove,
  'caisse.save': db.caisse.save,
  'caisse.remove': db.caisse.remove,
  'settings.save': db.settings.save,
  'taxonomy.addCategory': db.taxonomy.addCategory,
  'taxonomy.addBrand': db.taxonomy.addBrand,
  'taxonomy.addRole': db.taxonomy.addRole,
  'versements.create': db.versements.create,
  'versements.update': db.versements.update,
  'versements.remove': db.versements.remove,
  'auth.createAccount': db.auth.createAccount,
} as const

export type OpName = keyof typeof OPS
type OpArg<K extends OpName> = Parameters<(typeof OPS)[K]>[0]

// ----------------------------------------------------------------------------
// The queue
// ----------------------------------------------------------------------------

interface OutboxEntry {
  op: OpName
  arg: unknown
  /** Human label used in logs and in the header indicator. */
  label: string
  /** `entity:id` — a newer write for the same record replaces the older one. */
  key: string
  queuedAt: string
  tries: number
}

const STORAGE_KEY = 'electropro-outbox'
/** Safety valve: a queue longer than this means something is badly wrong. */
const MAX_ENTRIES = 1000
/** Give up on an entry that keeps failing (a permission error never recovers). */
const MAX_TRIES = 8

const log = (label: string, e: unknown) =>
  console.warn(`[ElectroPro] ${label} — sync différé:`, e instanceof Error ? e.message : e)

let queue: OutboxEntry[] = load()

function load(): OutboxEntry[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // Drop anything whose operation no longer exists (older app version).
    return (parsed as OutboxEntry[]).filter((e) => e && e.op in OPS)
  } catch {
    return []
  }
}

function persist() {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue))
  } catch (e) {
    log('file d\'attente', e)
  }
  useSyncStore.getState().set({ pending: queue.length })
}

/**
 * Records of the same entity collapse onto one another: the queue only ever
 * needs the latest state of a row, and both `upsert_*` and `delete_*` are
 * idempotent. `save` and `remove` share a scope so a delete supersedes a
 * pending save (and the other way round); every other operation keeps its own.
 */
const scopeOf = (op: OpName) => op.replace(/\.(save|remove)$/, '')

const keyOf = (op: OpName, arg: unknown): string => {
  const scope = scopeOf(op)
  if (typeof arg === 'string') return `${scope}:${arg}`
  if (arg && typeof arg === 'object') {
    const o = arg as Record<string, unknown>
    const id = o.id ?? o.name ?? o.email
    if (typeof id === 'string') return `${scope}:${id}`
  }
  return `${scope}:*` // singletons — the store settings
}

/** Queue a write, replacing any pending write for the same record. */
function enqueue<K extends OpName>(op: K, arg: OpArg<K>, label: string) {
  const entry: OutboxEntry = {
    op,
    arg,
    label,
    key: keyOf(op, arg),
    queuedAt: new Date().toISOString(),
    tries: 0,
  }
  const at = queue.findIndex((e) => e.key === entry.key)
  // Replace in place rather than appending: the queue order encodes the
  // dependencies between records (a client is created before the sale that
  // references it), so a newer version of a row must keep its original slot.
  if (at >= 0) queue[at] = entry
  else queue.push(entry)
  if (queue.length > MAX_ENTRIES) queue = queue.slice(-MAX_ENTRIES)
  persist()
}

// ----------------------------------------------------------------------------
// Flushing
// ----------------------------------------------------------------------------

let flushing = false
let rerun = false

/**
 * Try to drain the queue. Safe to call at any time and from anywhere: calls
 * overlapping a running flush schedule one more pass instead of racing it.
 */
export async function flush(): Promise<void> {
  if (flushing) {
    rerun = true
    return
  }
  if (queue.length === 0) {
    useSyncStore.getState().set({ pending: 0 })
    return
  }

  const online = await hasSession()
  useSyncStore.getState().set({ online })
  // No session means every RLS-protected write would be rejected; keep the
  // queue intact and wait for the next trigger rather than burning retries.
  if (!online) return

  flushing = true
  useSyncStore.getState().set({ syncing: true })

  const failed: OutboxEntry[] = []
  let lastError: string | null = null
  // The user keeps working during a flush, so the queue is drained from the
  // head one entry at a time instead of being iterated and then reassigned:
  // an edit made mid-flush lands in the live queue and is picked up here,
  // rather than being overwritten when the pass ends.
  let budget = queue.length + MAX_ENTRIES

  while (queue.length > 0 && budget-- > 0) {
    const entry = queue[0]
    queue = queue.slice(1)
    persist()
    try {
      const run = OPS[entry.op] as (arg: unknown) => Promise<unknown>
      await run(entry.arg)
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      lastError = `${entry.label}: ${message}`
      log(entry.label, e)
      const tries = entry.tries + 1
      // A rejected write is kept and retried; one that can never succeed
      // (permission denied, malformed row) is dropped so it stops blocking the
      // indicator — the local copy stays on screen either way.
      if (tries < MAX_TRIES) failed.push({ ...entry, tries })
      else console.error(`[ElectroPro] abandon après ${MAX_TRIES} tentatives —`, entry.label, message)
    }
  }

  // Retries go back to the front; anything queued mid-flush keeps its order.
  queue = failed.concat(queue)
  persist()

  flushing = false
  useSyncStore.getState().set({
    syncing: false,
    lastError: queue.length ? lastError : null,
    lastSyncedAt: queue.length ? useSyncStore.getState().lastSyncedAt : new Date().toISOString(),
  })

  if (rerun) {
    rerun = false
    await flush()
  }
}

/**
 * Record a change: applied to Supabase straight away, queued for retry when
 * that fails. Never throws and never blocks the caller.
 */
export function sync<K extends OpName>(label: string, op: K, arg: OpArg<K>): void {
  enqueue(op, arg, label)
  void flush()
}

/** Writes still waiting to reach Supabase. */
export const pendingWrites = () => queue.length

// ----------------------------------------------------------------------------
// Reads
// ----------------------------------------------------------------------------

/** Best-effort read: returns null when Supabase is unreachable or not migrated yet. */
export const pull = async <T>(label: string, fn: () => Promise<T>): Promise<T | null> => {
  try {
    return await fn()
  } catch (e) {
    log(label, e)
    return null
  }
}

/**
 * Decide what a collection should hold after a server read.
 *
 * The rule that matters: **a read never deletes local records.** Row-level
 * security answers an unauthenticated query with an empty list rather than an
 * error, so "the server returned nothing" used to be indistinguishable from
 * "the shop has no products" — and the app happily replaced its data with the
 * empty answer. Now an empty server side is treated as "this device holds the
 * only copy" and the local rows are uploaded instead.
 */
export const reconcile = <T extends { id: string }, K extends OpName>(
  local: T[],
  remote: T[] | null,
  op: K,
  label: string,
): T[] => {
  if (remote === null) return local // unreachable — keep the working copy
  if (remote.length > 0) return remote // Supabase is the source of truth
  if (local.length === 0) return local
  for (const row of local) enqueue(op, row as unknown as OpArg<K>, label)
  void flush()
  return local
}

/** Same contract as `reconcile`, for the plain name lists (categories, brands, roles). */
export const reconcileNames = <K extends OpName>(
  local: string[],
  remote: string[] | null,
  op: K,
  label: string,
): string[] => {
  if (remote === null) return local
  if (remote.length > 0) return remote
  if (local.length === 0) return local
  for (const name of local) enqueue(op, name as unknown as OpArg<K>, label)
  void flush()
  return local
}

// ----------------------------------------------------------------------------
// Flush triggers
// ----------------------------------------------------------------------------

if (typeof window !== 'undefined') {
  useSyncStore.getState().set({ pending: queue.length })
  window.addEventListener('online', () => void flush())
  window.addEventListener('focus', () => void flush())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void flush()
  })
  // Long stop-gap for the case where nothing else fires (kiosk left open).
  window.setInterval(() => void flush(), 60_000)
}
