import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppUser } from '@/types'
import { DEMO_ADMIN } from '@/data/initialData'
import db from '@/utils/api'
import { supabase } from '@/utils/supabase'
import { uid } from '@/utils/helpers'
import { useSyncStore } from './useSyncStore'
import { useWorkerStore } from './useWorkerStore'

export type LoginOutcome =
  | { ok: true; user: AppUser; source: 'supabase' | 'local' }
  | { ok: false; reason: 'credentials' | 'offline' }

/** Why creating the administrator failed — drives the message on the login page. */
export type CreateAdminError = 'offline' | 'exists' | 'taken' | 'refused' | 'unknown'

export type CreateAdminOutcome =
  | { ok: true; user: AppUser }
  | { ok: false; reason: CreateAdminError; message?: string }

interface AuthState {
  /** Local mirror of the accounts — lets the shop keep working offline. */
  users: AppUser[]
  currentUser: AppUser | null
  /** True when the last authentication round-trip reached Supabase. */
  online: boolean
  /**
   * Has the Supabase session been looked up yet?
   *
   * The router must not decide anything before this flips: redirecting on a
   * still-unknown session is what used to bounce a simple page refresh back to
   * the login screen. Never persisted — it describes this page load only.
   */
  authReady: boolean
  /**
   * Does Supabase already hold an administrator?
   * `null` while unknown (not checked yet, offline, or schema not migrated).
   */
  remoteAdminExists: boolean | null
  /** Restore a live Supabase session; resolves once `authReady` is set. */
  restoreSession: () => Promise<void>
  /** Ask Supabase whether an administrator account already exists. */
  checkAdminExists: () => Promise<boolean | null>
  login: (identifier: string, password: string) => Promise<LoginOutcome>
  createAdmin: (data: {
    fullName: string
    username: string
    email: string
    password: string
  }) => Promise<CreateAdminOutcome>
  logout: () => Promise<void>
  updateAccount: (
    data: Partial<Pick<AppUser, 'fullName' | 'username' | 'email' | 'password'>>,
  ) => void
}

/** Classify the error raised by `create_app_account`. */
const classifyCreateError = (message: string): CreateAdminError => {
  if (/administrateur peut créer|permission|42501/i.test(message)) return 'refused'
  if (/duplicate key|already registered|already exists|unique constraint/i.test(message))
    return 'taken'
  return 'unknown'
}

/** A wrong password — as opposed to a network or schema problem. */
const isCredentialsError = (message: string) =>
  /invalid login credentials|email not confirmed|invalid grant/i.test(message)

/**
 * Bound a network call so an unreachable server cannot leave the login button
 * spinning forever — the shop must fall back to the offline path quickly.
 */
const withTimeout = async <T>(promise: Promise<T>, ms = 8000): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer!)
  }
}

/** Rebuild an AppUser from a locally stored employee record (offline login). */
const workerAsUser = (identifier: string, password: string): AppUser | null => {
  const id = identifier.trim().toLowerCase()
  const worker = useWorkerStore
    .getState()
    .workers.find(
      (w) =>
        w.hasAccount &&
        w.active &&
        w.password === password &&
        (w.email.toLowerCase() === id || w.username.toLowerCase() === id),
    )
  if (!worker) return null
  return {
    id: worker.id,
    fullName: worker.fullName,
    username: worker.username,
    email: worker.email,
    password: worker.password,
    role: worker.role,
    permissions: worker.permissions,
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      users: DEMO_ADMIN ? [DEMO_ADMIN] : [],
      currentUser: null,
      online: false,
      authReady: false,
      remoteAdminExists: null,

      checkAdminExists: async () => {
        try {
          const exists = Boolean(await withTimeout(db.auth.adminExists()))
          set({ remoteAdminExists: exists })
          return exists
        } catch {
          // Offline, or the schema is not migrated yet. A previously confirmed
          // administrator stays confirmed: the answer is persisted, so a flaky
          // connection must not make the create-admin option reappear.
          set((s) => ({ remoteAdminExists: s.remoteAdminExists === true ? true : null }))
          return get().remoteAdminExists
        }
      },

      /**
       * Restore the Supabase session that survived the reload.
       *
       * A missing or expired session does NOT sign the user out: the persisted
       * profile keeps the app usable offline. It only means `online` is false,
       * so the data stores hold their local copy instead of replacing it with
       * the empty answer an unauthenticated query returns.
       */
      restoreSession: async () => {
        try {
          const session = await withTimeout(db.auth.session())
          if (session?.user) {
            const profile = await db.auth.profile(session.user.id).catch(() => null)
            set((s) => ({
              currentUser: profile ?? s.currentUser,
              online: true,
              users: profile
                ? s.users.some((u) => u.id === profile.id)
                  ? s.users.map((u) => (u.id === profile.id ? profile : u))
                  : [...s.users, profile]
                : s.users,
            }))
          } else {
            set({ online: false })
          }
        } catch {
          // No Supabase yet (schema not migrated / offline) — stay on local state.
          set({ online: false })
        } finally {
          set({ authReady: true })
          useSyncStore.getState().set({ online: get().online })
        }
      },

      login: async (identifier, password) => {
        const raw = identifier.trim()
        /** Did we manage to talk to Supabase at all during this attempt? */
        let reachable = false

        // `resolve_login_email` accepts a username OR an e-mail and answers with
        // the address exactly as it is stored. Routing e-mails through it too is
        // what makes signing in with a different capitalisation work.
        let email = raw.includes('@') ? raw.toLowerCase() : ''
        try {
          const resolved = await withTimeout(db.auth.resolveEmail(raw))
          reachable = true
          if (resolved) email = resolved.trim().toLowerCase()
        } catch (e) {
          console.warn(
            '[ElectroPro] identifiant non résolu côté Supabase:',
            e instanceof Error ? e.message : e,
          )
        }

        // ---- 1. Supabase Auth (the real accounts: admin + employees) --------
        if (email) {
          try {
            const authUser = await withTimeout(db.auth.signIn(email, password))
            if (authUser) {
              reachable = true
              // A profile that fails to load must not cancel a valid sign-in:
              // fall back to the identity carried by the auth user itself.
              const profile = await db.auth.profile(authUser.id).catch((e) => {
                console.warn(
                  '[ElectroPro] profil introuvable, identité de secours:',
                  e instanceof Error ? e.message : e,
                )
                return null
              })
              const user: AppUser = profile ?? {
                id: authUser.id,
                fullName: (authUser.user_metadata?.full_name as string) ?? email,
                username: (authUser.user_metadata?.username as string) ?? raw,
                email,
                password: '',
                role: 'Administrateur',
                permissions: 'ALL',
              }
              set((s) => ({
                currentUser: user,
                online: true,
                authReady: true,
                users: s.users.some((u) => u.id === user.id)
                  ? s.users.map((u) => (u.id === user.id ? user : u))
                  : [...s.users, user],
              }))
              useSyncStore.getState().set({ online: true })
              return { ok: true, user, source: 'supabase' }
            }
          } catch (e) {
            const msg = e instanceof Error ? e.message : ''
            if (isCredentialsError(msg)) reachable = true
            else console.warn('[ElectroPro] Supabase indisponible, connexion locale:', msg)
          }
        }

        // ---- 2. Offline fallback: local admins, then local employees --------
        // Reached even after a rejected sign-in, so an account that only exists
        // on this workstation can still open the app.
        const id = raw.toLowerCase()
        const local =
          get().users.find(
            (u) =>
              (u.email.toLowerCase() === id || u.username.toLowerCase() === id) &&
              u.password === password,
          ) ?? workerAsUser(raw, password)

        if (local) {
          set({ currentUser: local, online: false, authReady: true })
          return { ok: true, user: local, source: 'local' }
        }
        return { ok: false, reason: reachable ? 'credentials' : 'offline' }
      },

      /**
       * Create the very first administrator, in Supabase.
       *
       * Supabase is the only source of truth here: the account has to exist
       * there before this reports success, because success is what hides the
       * option on the login page. A local-only administrator would hide it
       * while nobody could sign in from another browser or workstation — so
       * when Supabase cannot be reached we fail with `offline` and leave the
       * option in place. (Signing in stays local-first: see `login`.)
       */
      createAdmin: async ({ fullName, username, email, password }) => {
        const address = email.trim().toLowerCase()
        let exists: boolean
        try {
          exists = Boolean(await withTimeout(db.auth.adminExists()))
        } catch (e) {
          // Offline, or electropro_supabase.sql has not been run on the project.
          console.warn(
            '[ElectroPro] Supabase injoignable, création du compte admin impossible:',
            e instanceof Error ? e.message : e,
          )
          return { ok: false, reason: 'offline' }
        }

        if (exists) {
          set({ remoteAdminExists: true })
          return { ok: false, reason: 'exists' }
        }

        let remoteId: string
        try {
          remoteId = await db.auth.createAccount({
            email: address,
            password,
            fullName,
            username,
            role: 'Administrateur',
            permissions: 'ALL',
            isAdmin: true,
          })
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e)
          console.warn('[ElectroPro] création du compte admin refusée:', message)
          return { ok: false, reason: classifyCreateError(message), message }
        }

        const user: AppUser = {
          id: remoteId || uid('user'),
          fullName,
          username,
          email: address,
          password,
          role: 'Administrateur',
          permissions: 'ALL',
        }

        // The account exists from here on; a failed auto sign-in must not undo
        // that, so it only affects the `online` flag.
        let online = false
        try {
          const { error } = await supabase.auth.signInWithPassword({
            email: address,
            password,
          })
          if (error) throw new Error(error.message)
          online = true
        } catch (e) {
          console.warn(
            '[ElectroPro] compte admin créé, connexion automatique impossible:',
            e instanceof Error ? e.message : e,
          )
        }

        set((s) => ({
          users: [...s.users.filter((u) => u.email.toLowerCase() !== address), user],
          currentUser: user,
          remoteAdminExists: true,
          authReady: true,
          online,
        }))
        useSyncStore.getState().set({ online })
        return { ok: true, user }
      },

      logout: async () => {
        set({ currentUser: null, online: false, authReady: true })
        useSyncStore.getState().set({ online: false })
        try {
          await db.auth.signOut()
        } catch {
          // Offline logout is a local-only operation.
        }
      },

      updateAccount: (data) =>
        set((s) => {
          if (!s.currentUser) return s
          const updated = { ...s.currentUser, ...data }
          return {
            currentUser: updated,
            users: s.users.map((u) => (u.id === updated.id ? updated : u)),
          }
        }),
    }),
    {
      name: 'electropro-auth',
      partialize: (s) =>
        ({
          users: s.users,
          currentUser: s.currentUser,
          // Remembered so the create-admin option stays hidden after a reload
          // even when Supabase cannot be reached to re-confirm.
          remoteAdminExists: s.remoteAdminExists,
        }) as AuthState,
    },
  ),
)

// Keep `online` in step with the session Supabase refreshes in the background,
// so a token that expires mid-shift downgrades to offline instead of letting
// the app believe its writes are landing.
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    useAuthStore.setState({ online: false })
    useSyncStore.getState().set({ online: false })
    return
  }
  const online = Boolean(session)
  useAuthStore.setState({ online })
  useSyncStore.getState().set({ online })
})
