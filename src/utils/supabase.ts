import { createClient } from '@supabase/supabase-js'

// ----------------------------------------------------------------------------
// Supabase connection.
//
// Values come from .env (VITE_SUPABASE_*). The literals below are the project's
// published anon credentials and act as a fallback so the packaged desktop
// launcher keeps working even without a .env file. The anon key is designed to
// be public — every table is protected by row-level security, see
// electropro_supabase.sql.
// ----------------------------------------------------------------------------

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://gkvwppmxxkadpjgqzbhk.supabase.co'

export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdrdndwcG14eGthZHBqZ3F6YmhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUzNTY5MzQsImV4cCI6MjEwMDkzMjkzNH0.FNhWjLfqLI7dC_UN8IeIEQ1LOjjYXDEFU3EZquK2NmY'

/**
 * Where the Supabase session lives in localStorage.
 *
 * It MUST NOT collide with any zustand `persist` name: both write raw JSON to
 * the same storage, so a shared key means each one silently overwrites the
 * other. That is exactly what used to happen with `electropro-auth` (the auth
 * store's key): the session was destroyed on every state change, every
 * RLS-protected read then came back empty, and the app wiped its own data on
 * the next reload.
 */
const SESSION_KEY = 'electropro-sb-session'

/**
 * One-off rescue of sessions written under the old, colliding key. Only a value
 * that really is a Supabase session is moved — a zustand snapshot is left alone
 * for the auth store to rehydrate from.
 */
const migrateLegacySession = () => {
  try {
    if (typeof localStorage === 'undefined') return
    if (localStorage.getItem(SESSION_KEY)) return
    const legacy = localStorage.getItem('electropro-auth')
    if (!legacy) return
    const parsed = JSON.parse(legacy) as Record<string, unknown>
    if (parsed && typeof parsed === 'object' && 'access_token' in parsed) {
      localStorage.setItem(SESSION_KEY, legacy)
      localStorage.removeItem('electropro-auth')
    }
  } catch {
    // Unparseable leftovers: nothing to rescue, the user signs in again.
  }
}

migrateLegacySession()

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: SESSION_KEY,
  },
})

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

/** True when a live Supabase session is available — i.e. reads/writes can pass RLS. */
export const hasSession = async (): Promise<boolean> => {
  try {
    const { data } = await supabase.auth.getSession()
    return Boolean(data.session)
  } catch {
    return false
  }
}
