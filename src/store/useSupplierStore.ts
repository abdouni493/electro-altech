import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Supplier } from '@/types'
import { INITIAL_SUPPLIERS } from '@/data/initialData'
import db from '@/utils/api'
import { sync, pull, reconcile } from '@/utils/sync'
import { uid } from '@/utils/helpers'

interface SupplierState {
  suppliers: Supplier[]
  loadFromServer?: () => Promise<void>
  addSupplier: (data: Omit<Supplier, 'id' | 'createdAt'>) => Supplier
  updateSupplier: (id: string, data: Partial<Supplier>) => void
  deleteSupplier: (id: string) => void
}

export const useSupplierStore = create<SupplierState>()(
  persist(
    (set, get) => ({
      suppliers: INITIAL_SUPPLIERS,

      loadFromServer: async () => {
        const suppliers = await pull('fournisseurs', db.suppliers.list)
        set((s) => ({
          suppliers: reconcile(s.suppliers, suppliers, 'suppliers.save', 'fournisseur'),
        }))
      },

      addSupplier: (data) => {
        const supplier: Supplier = { ...data, id: uid('sp'), createdAt: new Date().toISOString() }
        set((s) => ({ suppliers: [supplier, ...s.suppliers] }))
        sync('fournisseur créé', 'suppliers.save', supplier)
        return supplier
      },

      updateSupplier: (id, data) => {
        set((s) => ({ suppliers: s.suppliers.map((x) => (x.id === id ? { ...x, ...data } : x)) }))
        const supplier = get().suppliers.find((x) => x.id === id)
        if (supplier) sync('fournisseur modifié', 'suppliers.save', supplier)
      },

      deleteSupplier: (id) => {
        set((s) => ({ suppliers: s.suppliers.filter((x) => x.id !== id) }))
        sync('fournisseur supprimé', 'suppliers.remove', id)
      },
    }),
    { name: 'electropro-suppliers' },
  ),
)
