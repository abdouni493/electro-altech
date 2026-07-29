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

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storageKey: 'electropro-auth',
  },
})

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
