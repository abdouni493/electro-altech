import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Purchase, Payment, PaymentMethod } from '@/types'
import { INITIAL_PURCHASES } from '@/data/initialData'
import db from '@/utils/api'
import { sync, pull, reconcile } from '@/utils/sync'
import { uid, round2 } from '@/utils/helpers'

interface PurchaseState {
  purchases: Purchase[]
  loadFromServer?: () => Promise<void>
  addPurchase: (data: Omit<Purchase, 'id' | 'reference' | 'createdAt'>) => Purchase
  updatePurchase: (id: string, data: Partial<Purchase>) => void
  deletePurchase: (id: string) => void
  addPayment: (
    purchaseId: string,
    input: { amount: number; date: string; note?: string; method?: PaymentMethod },
  ) => void
}

const nextRef = (purchases: Purchase[]): string => {
  const year = new Date().getFullYear()
  const used = purchases
    .map((p) => Number(p.reference?.split('-').pop()))
    .filter((n) => Number.isFinite(n)) as number[]
  const n = (used.length ? Math.max(...used) : 0) + 1
  return `ACH-${year}-${String(n).padStart(3, '0')}`
}

export const usePurchaseStore = create<PurchaseState>()(
  persist(
    (set, get) => ({
      purchases: INITIAL_PURCHASES,

      loadFromServer: async () => {
        const purchases = await pull('achats', db.purchases.list)
        set((s) => ({ purchases: reconcile(s.purchases, purchases, 'purchases.save', 'achat') }))
      },

      addPurchase: (data) => {
        const purchase: Purchase = {
          ...data,
          id: uid('pu'),
          reference: nextRef(get().purchases),
          createdAt: new Date().toISOString(),
        }
        set((s) => ({ purchases: [purchase, ...s.purchases] }))
        sync('achat enregistré', 'purchases.save', purchase)
        return purchase
      },

      updatePurchase: (id, data) => {
        set((s) => ({ purchases: s.purchases.map((p) => (p.id === id ? { ...p, ...data } : p)) }))
        const purchase = get().purchases.find((p) => p.id === id)
        if (purchase) sync('achat modifié', 'purchases.save', purchase)
      },

      deletePurchase: (id) => {
        set((s) => ({ purchases: s.purchases.filter((p) => p.id !== id) }))
        sync('achat supprimé', 'purchases.remove', id)
      },

      addPayment: (purchaseId, input) => {
        const payment: Payment = {
          id: uid('pay'),
          amount: input.amount,
          date: input.date,
          note: input.note,
          method: input.method ?? 'cash',
        }
        set((s) => ({
          purchases: s.purchases.map((p) =>
            p.id === purchaseId
              ? { ...p, paid: round2(p.paid + payment.amount), payments: [...p.payments, payment] }
              : p,
          ),
        }))
        const purchase = get().purchases.find((p) => p.id === purchaseId)
        if (purchase) sync('paiement fournisseur', 'purchases.save', purchase)
      },
    }),
    { name: 'electropro-purchases' },
  ),
)
