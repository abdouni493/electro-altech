import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Worker,
  WorkerAdvance,
  WorkerAbsence,
  WorkerPayment,
  Permissions,
} from '@/types'
import { INITIAL_WORKERS, INITIAL_ROLES } from '@/data/initialData'
import db from '@/utils/api'
import { sync, pull, reconcile, reconcileNames } from '@/utils/sync'
import { uid } from '@/utils/helpers'

interface WorkerState {
  workers: Worker[]
  roles: string[]
  loadFromServer?: () => Promise<void>
  addWorker: (data: Omit<Worker, 'id' | 'createdAt' | 'advances' | 'absences' | 'payments'>) => Worker
  updateWorker: (id: string, data: Partial<Worker>) => void
  deleteWorker: (id: string) => void
  setPermissions: (id: string, permissions: Permissions) => void
  addRole: (name: string) => void
  addAdvance: (workerId: string, advance: Omit<WorkerAdvance, 'id' | 'deducted'>) => void
  addAbsence: (workerId: string, absence: Omit<WorkerAbsence, 'id'>) => void
  addPayment: (workerId: string, payment: Omit<WorkerPayment, 'id'>) => void
}

/**
 * Create the employee's Supabase Auth login when the "compte de connexion"
 * switch is on, so the worker can sign in straight away with their own
 * credentials and permissions.
 */
const provisionAccount = (worker: Worker) => {
  if (!worker.hasAccount || !worker.email || !worker.password) return
  sync(`compte de ${worker.fullName}`, 'auth.createAccount', {
    email: worker.email,
    password: worker.password,
    fullName: worker.fullName,
    username: worker.username || worker.email,
    role: worker.role,
    permissions: worker.permissions,
    isAdmin: false,
    workerId: worker.id,
  })
}

export const useWorkerStore = create<WorkerState>()(
  persist(
    (set, get) => ({
      workers: INITIAL_WORKERS,
      roles: INITIAL_ROLES,

      loadFromServer: async () => {
        const [workers, roles] = await Promise.all([
          pull('employés', db.workers.list),
          pull('rôles', db.taxonomy.roles),
        ])
        set((s) => ({
          workers: reconcile(s.workers, workers, 'workers.save', 'employé'),
          roles: reconcileNames(s.roles, roles, 'taxonomy.addRole', 'rôle'),
        }))
      },

      addWorker: (data) => {
        const worker: Worker = {
          ...data,
          id: uid('w'),
          advances: [],
          absences: [],
          payments: [],
          createdAt: new Date().toISOString(),
        }
        set((s) => ({ workers: [worker, ...s.workers] }))
        sync('employé créé', 'workers.save', worker)
        provisionAccount(worker)
        return worker
      },

      updateWorker: (id, data) => {
        const before = get().workers.find((w) => w.id === id)
        set((s) => ({ workers: s.workers.map((w) => (w.id === id ? { ...w, ...data } : w)) }))
        const worker = get().workers.find((w) => w.id === id)
        if (!worker) return
        sync('employé modifié', 'workers.save', worker)
        // A login account was just switched on for an existing employee.
        if (!before?.hasAccount && worker.hasAccount) provisionAccount(worker)
      },

      deleteWorker: (id) => {
        set((s) => ({ workers: s.workers.filter((w) => w.id !== id) }))
        sync('employé supprimé', 'workers.remove', id)
      },

      setPermissions: (id, permissions) => {
        set((s) => ({ workers: s.workers.map((w) => (w.id === id ? { ...w, permissions } : w)) }))
        const worker = get().workers.find((w) => w.id === id)
        if (worker) sync('permissions mises à jour', 'workers.save', worker)
      },

      addRole: (name) =>
        set((s) => {
          if (s.roles.includes(name)) return s
          sync('rôle ajouté', 'taxonomy.addRole', name)
          return { roles: [...s.roles, name] }
        }),

      addAdvance: (workerId, advance) => {
        set((s) => ({
          workers: s.workers.map((w) =>
            w.id === workerId
              ? { ...w, advances: [{ ...advance, id: uid('adv'), deducted: false }, ...w.advances] }
              : w,
          ),
        }))
        const worker = get().workers.find((w) => w.id === workerId)
        if (worker) sync('acompte enregistré', 'workers.save', worker)
      },

      addAbsence: (workerId, absence) => {
        set((s) => ({
          workers: s.workers.map((w) =>
            w.id === workerId ? { ...w, absences: [{ ...absence, id: uid('abs') }, ...w.absences] } : w,
          ),
        }))
        const worker = get().workers.find((w) => w.id === workerId)
        if (worker) sync('absence enregistrée', 'workers.save', worker)
      },

      addPayment: (workerId, payment) => {
        set((s) => ({
          workers: s.workers.map((w) =>
            w.id === workerId
              ? {
                  ...w,
                  payments: [{ ...payment, id: uid('wp') }, ...w.payments],
                  advances: w.advances.map((a) => ({ ...a, deducted: true })),
                }
              : w,
          ),
        }))
        const worker = get().workers.find((w) => w.id === workerId)
        if (worker) sync('salaire payé', 'workers.save', worker)
      },
    }),
    { name: 'electropro-workers' },
  ),
)
