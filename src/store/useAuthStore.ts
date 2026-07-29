import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppUser } from '@/types'
import { DEMO_ADMIN } from '@/data/initialData'
import db from '@/utils/api'
import { supabase } from '@/utils/supabase'
import { uid } from '@/utils/helpers'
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
   * Does Supabase already hold an administrator?
   * `null` while unknown (not checked yet, offline, or schema not migrated).
   */
  remoteAdminExists: boolean | null
  loadFromServer?: () => Promise<void>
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
      remoteAdminExists: null,

      checkAdminExists: async () => {
        try {
          const exists = Boolean(await db.auth.adminExists())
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

      /** Restore a live Supabase session (survives an app restart). */
      loadFromServer: async () => {
        try {
          const session = await db.auth.session()
          if (!session?.user) return
          const profile = await db.auth.profile(session.user.id)
          if (profile) set({ currentUser: profile, online: true })
        } catch {
          // No Supabase yet (schema not migrated / offline) — stay on local state.
        }
      },

      login: async (identifier, password) => {
        // ---- 1. Supabase Auth (the real accounts: admin + employees) --------
        try {
          const email = identifier.includes('@')
            ? identifier.trim()
            : ((await db.auth.resolveEmail(identifier.trim())) ?? '')

          if (email) {
            const authUser = await db.auth.signIn(email, password)
            if (authUser) {
              const profile = await db.auth.profile(authUser.id)
              const user: AppUser =
                profile ?? {
                  id: authUser.id,
                  fullName: (authUser.user_metadata?.full_name as string) ?? email,
                  username: identifier,
                  email,
                  password: '',
                  role: 'Administrateur',
                  permissions: 'ALL',
                }
              set((s) => ({
                currentUser: user,
                online: true,
                users: s.users.some((u) => u.id === user.id)
                  ? s.users.map((u) => (u.id === user.id ? user : u))
                  : [...s.users, user],
              }))
              return { ok: true, user, source: 'supabase' }
            }
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : ''
          // Wrong password / unknown user → a genuine credentials failure.
          // Anything else (network, missing schema) → fall through to local.
          if (/invalid login credentials|email not confirmed/i.test(msg)) {
            return { ok: false, reason: 'credentials' }
          }
          console.warn('[ElectroPro] Supabase indisponible, connexion locale:', msg)
        }

        // ---- 2. Offline fallback: local admins, then local employees --------
        const id = identifier.trim().toLowerCase()
        const local =
          get().users.find(
            (u) =>
              (u.email.toLowerCase() === id || u.username.toLowerCase() === id) &&
              u.password === password,
          ) ?? workerAsUser(identifier, password)

        if (local) {
          set({ currentUser: local, online: false })
          return { ok: true, user: local, source: 'local' }
        }
        return { ok: false, reason: 'credentials' }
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
        let exists: boolean
        try {
          exists = Boolean(await db.auth.adminExists())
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
            email,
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
          email,
          password,
          role: 'Administrateur',
          permissions: 'ALL',
        }

        // The account exists from here on; a failed auto sign-in must not undo
        // that, so it only affects the `online` flag.
        try {
          await supabase.auth.signInWithPassword({ email, password })
          set({ online: true })
        } catch (e) {
          console.warn(
            '[ElectroPro] compte admin créé, connexion automatique impossible:',
            e instanceof Error ? e.message : e,
          )
        }

        set((s) => ({
          users: [...s.users.filter((u) => u.email.toLowerCase() !== email.toLowerCase()), user],
          currentUser: user,
          remoteAdminExists: true,
        }))
        return { ok: true, user }
      },

      logout: async () => {
        set({ currentUser: null })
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
