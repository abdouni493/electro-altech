import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CaisseTransaction } from '@/types'
import { uid } from '@/utils/helpers'
import db from '@/utils/api'
import { sync, pull } from '@/utils/sync'

interface CaisseState {
  transactions: CaisseTransaction[]
  loadFromServer: () => Promise<void>
  addTransaction: (data: Omit<CaisseTransaction, 'id' | 'createdAt'>) => CaisseTransaction
  updateTransaction: (id: string, data: Partial<CaisseTransaction>) => void
  deleteTransaction: (id: string) => void
}

export const useCaisseStore = create<CaisseState>()(
  persist(
    (set, get) => ({
      transactions: [],

      loadFromServer: async () => {
        const transactions = await pull('caisse', db.caisse.list)
        if (transactions) set({ transactions })
      },

      addTransaction: (data) => {
        const tx: CaisseTransaction = { ...data, id: uid('cx'), createdAt: new Date().toISOString() }
        set((s) => ({ transactions: [tx, ...s.transactions] }))
        sync('mouvement de caisse', () => db.caisse.save(tx))
        return tx
      },

      updateTransaction: (id, data) => {
        set((s) => ({
          transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...data } : t)),
        }))
        const tx = get().transactions.find((t) => t.id === id)
        if (tx) sync('mouvement modifié', () => db.caisse.save(tx))
      },

      deleteTransaction: (id) => {
        set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) }))
        sync('mouvement supprimé', () => db.caisse.remove(id))
      },
    }),
    { name: 'electropro-caisse' },
  ),
)
