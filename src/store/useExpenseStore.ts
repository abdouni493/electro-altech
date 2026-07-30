import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Expense } from '@/types'
import { INITIAL_EXPENSES } from '@/data/initialData'
import db from '@/utils/api'
import { sync, pull, reconcile } from '@/utils/sync'
import { uid } from '@/utils/helpers'

interface ExpenseState {
  expenses: Expense[]
  loadFromServer?: () => Promise<void>
  addExpense: (data: Omit<Expense, 'id' | 'createdAt'>) => Expense
  updateExpense: (id: string, data: Partial<Expense>) => void
  deleteExpense: (id: string) => void
}

export const useExpenseStore = create<ExpenseState>()(
  persist(
    (set, get) => ({
      expenses: INITIAL_EXPENSES,

      loadFromServer: async () => {
        const expenses = await pull('dépenses', db.expenses.list)
        set((s) => ({ expenses: reconcile(s.expenses, expenses, 'expenses.save', 'dépense') }))
      },

      addExpense: (data) => {
        const expense: Expense = { ...data, id: uid('e'), createdAt: new Date().toISOString() }
        set((s) => ({ expenses: [expense, ...s.expenses] }))
        sync('dépense créée', 'expenses.save', expense)
        return expense
      },

      updateExpense: (id, data) => {
        set((s) => ({ expenses: s.expenses.map((e) => (e.id === id ? { ...e, ...data } : e)) }))
        const expense = get().expenses.find((e) => e.id === id)
        if (expense) sync('dépense modifiée', 'expenses.save', expense)
      },

      deleteExpense: (id) => {
        set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) }))
        sync('dépense supprimée', 'expenses.remove', id)
      },
    }),
    { name: 'electropro-expenses' },
  ),
)
