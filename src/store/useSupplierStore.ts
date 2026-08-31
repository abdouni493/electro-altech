import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Supplier } from '@/types'
import { INITIAL_SUPPLIERS } from '@/data/initialData'
import { uid } from '@/utils/helpers'

interface SupplierState {
  suppliers: Supplier[]
  addSupplier: (data: Omit<Supplier, 'id' | 'createdAt'>) => Supplier
  updateSupplier: (id: string, data: Partial<Supplier>) => void
  deleteSupplier: (id: string) => void
}

export const useSupplierStore = create<SupplierState>()(
  persist(
    (set) => ({
      suppliers: INITIAL_SUPPLIERS,

      addSupplier: (data) => {
        const supplier: Supplier = { ...data, id: uid('sp'), createdAt: new Date().toISOString() }
        set((s) => ({ suppliers: [supplier, ...s.suppliers] }))
        return supplier
      },

      updateSupplier: (id, data) =>
        set((s) => ({ suppliers: s.suppliers.map((x) => (x.id === id ? { ...x, ...data } : x)) })),

      deleteSupplier: (id) => set((s) => ({ suppliers: s.suppliers.filter((x) => x.id !== id) })),
    }),
    { name: 'electropro-demo-suppliers' },
  ),
)
