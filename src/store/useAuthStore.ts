// ============================================================================
// Authentication — entirely local.
//
// There is no authentication server and no database: signing in is a lookup in
// the demo accounts (`data/initialData.ts`) plus the employees that were given
// a login on the Employés screen. The signed-in user is persisted so a reload
// lands back where it left off.
// ============================================================================

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppUser } from '@/types'
import { DEMO_ADMIN, DEMO_USERS } from '@/data/initialData'
import { uid } from '@/utils/helpers'
import { useWorkerStore } from './useWorkerStore'

export type LoginOutcome = { ok: true; user: AppUser } | { ok: false; reason: 'credentials' }

/** Why creating an administrator failed — drives the message on the login page. */
export type CreateAdminError = 'taken'

export type CreateAdminOutcome = { ok: true; user: AppUser } | { ok: false; reason: CreateAdminError }

interface AuthState {
  /** Every account that can sign in: the demo accounts plus any created here. */
  users: AppUser[]
  currentUser: AppUser | null
  login: (identifier: string, password: string) => LoginOutcome
  /** One-click sign-in as the demo administrator — the button on the login page. */
  loginAsDemo: () => AppUser
  createAdmin: (data: {
    fullName: string
    username: string
    email: string
    password: string
  }) => CreateAdminOutcome
  logout: () => void
  updateAccount: (
    data: Partial<Pick<AppUser, 'fullName' | 'username' | 'email' | 'password'>>,
  ) => void
  /** Drop every locally created account and go back to the demo ones. */
  resetAccounts: () => void
}

/** Rebuild an AppUser from an employee record that was given a login. */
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
      users: DEMO_USERS,
      currentUser: null,

      login: (identifier, password) => {
        const id = identifier.trim().toLowerCase()
        // Registered accounts first, then the employees who have a login: an
        // employee's permissions live on their worker record, so the worker
        // lookup always reflects the latest edit made on the Employés screen.
        const user =
          get().users.find(
            (u) =>
              (u.email.toLowerCase() === id || u.username.toLowerCase() === id) &&
              u.password === password,
          ) ?? workerAsUser(identifier, password)

        if (!user) return { ok: false, reason: 'credentials' }
        set({ currentUser: user })
        return { ok: true, user }
      },

      loginAsDemo: () => {
        // Always sign in against the constant, so a demo account edited during
        // a previous session cannot lock the button out.
        set((s) => ({
          currentUser: DEMO_ADMIN,
          users: s.users.some((u) => u.id === DEMO_ADMIN.id)
            ? s.users.map((u) => (u.id === DEMO_ADMIN.id ? DEMO_ADMIN : u))
            : [DEMO_ADMIN, ...s.users],
        }))
        return DEMO_ADMIN
      },

      createAdmin: ({ fullName, username, email, password }) => {
        const address = email.trim().toLowerCase()
        const handle = username.trim().toLowerCase()
        const taken = get().users.some(
          (u) => u.email.toLowerCase() === address || u.username.toLowerCase() === handle,
        )
        if (taken) return { ok: false, reason: 'taken' }

        const user: AppUser = {
          id: uid('user'),
          fullName,
          username,
          email: address,
          password,
          role: 'Administrateur',
          permissions: 'ALL',
        }
        set((s) => ({ users: [...s.users, user], currentUser: user }))
        return { ok: true, user }
      },

      logout: () => set({ currentUser: null }),

      updateAccount: (data) =>
        set((s) => {
          if (!s.currentUser) return s
          const updated = { ...s.currentUser, ...data }
          return {
            currentUser: updated,
            users: s.users.map((u) => (u.id === updated.id ? updated : u)),
          }
        }),

      resetAccounts: () => set({ users: DEMO_USERS, currentUser: null }),
    }),
    {
      name: 'electropro-demo-auth',
      partialize: (s) => ({ users: s.users, currentUser: s.currentUser }) as AuthState,
    },
  ),
)
