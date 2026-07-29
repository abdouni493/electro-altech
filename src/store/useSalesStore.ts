import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { InstallmentPlan, Payment, PaymentMethod, Sale } from '@/types'
import { INITIAL_SALES } from '@/data/initialData'
import db from '@/utils/api'
import { sync, pull } from '@/utils/sync'
import { uid } from '@/utils/helpers'
import { allocatePlan, sumPayments, syncSale } from '@/utils/installments'

/** Payload accepted when registering a versement. */
export interface VersementInput {
  amount: number
  /** Full ISO datetime — the collection hour is part of the record. */
  date: string
  note?: string
  method?: PaymentMethod
  /** Scheduled month this versement is meant for (traceability). */
  installmentId?: string
}

interface SalesState {
  sales: Sale[]
  loadFromServer?: () => Promise<void>
  addSale: (data: Omit<Sale, 'id' | 'reference' | 'createdAt'>) => Sale
  updateSale: (id: string, data: Partial<Sale>) => void
  deleteSale: (id: string) => void

  // --- Versements (payments) -------------------------------------------------
  addPayment: (saleId: string, input: VersementInput) => void
  updatePayment: (saleId: string, paymentId: string, input: VersementInput) => void
  deletePayment: (saleId: string, paymentId: string) => void

  // --- Vente par facilité ---------------------------------------------------
  setFacility: (saleId: string, plan: InstallmentPlan | undefined) => void
}

const nextRef = (sales: Sale[]): string => {
  const year = new Date().getFullYear()
  const used = sales
    .map((s) => Number(s.reference?.split('-').pop()))
    .filter((n) => Number.isFinite(n)) as number[]
  const n = (used.length ? Math.max(...used) : 0) + 1
  return `VTE-${year}-${String(n).padStart(3, '0')}`
}

/** Recompute `paid` from the versements and re-spread them over the schedule. */
const recompute = (sale: Sale): Sale => syncSale(sale)

export const useSalesStore = create<SalesState>()(
  persist(
    (set, get) => ({
      sales: INITIAL_SALES,

      loadFromServer: async () => {
        const sales = await pull('ventes', db.sales.list)
        if (sales) set({ sales: sales.map(recompute) })
      },

      addSale: (data) => {
        const sale: Sale = recompute({
          ...data,
          id: uid('sa'),
          reference: nextRef(get().sales),
          createdAt: new Date().toISOString(),
        })
        set((s) => ({ sales: [sale, ...s.sales] }))
        sync('vente enregistrée', () => db.sales.save(sale))
        return sale
      },

      updateSale: (id, data) => {
        set((s) => ({ sales: s.sales.map((x) => (x.id === id ? recompute({ ...x, ...data }) : x)) }))
        const sale = get().sales.find((x) => x.id === id)
        if (sale) sync('vente modifiée', () => db.sales.save(sale))
      },

      deleteSale: (id) => {
        set((s) => ({ sales: s.sales.filter((x) => x.id !== id) }))
        sync('vente supprimée', () => db.sales.remove(id))
      },

      addPayment: (saleId, input) => {
        const payment: Payment = {
          id: uid('vers'),
          amount: input.amount,
          date: input.date,
          note: input.note,
          method: input.method ?? 'cash',
          installmentId: input.installmentId,
        }
        set((s) => ({
          sales: s.sales.map((sale) =>
            sale.id === saleId ? recompute({ ...sale, payments: [...sale.payments, payment] }) : sale,
          ),
        }))
        sync('versement enregistré', () =>
          db.versements.create({
            saleId,
            id: payment.id,
            amount: payment.amount,
            paidAt: payment.date,
            note: payment.note,
            method: payment.method,
            installmentId: payment.installmentId,
          }),
        )
      },

      updatePayment: (saleId, paymentId, input) => {
        set((s) => ({
          sales: s.sales.map((sale) =>
            sale.id === saleId
              ? recompute({
                  ...sale,
                  payments: sale.payments.map((p) =>
                    p.id === paymentId
                      ? {
                          ...p,
                          amount: input.amount,
                          date: input.date,
                          note: input.note,
                          method: input.method ?? p.method ?? 'cash',
                          installmentId: input.installmentId ?? p.installmentId,
                        }
                      : p,
                  ),
                })
              : sale,
          ),
        }))
        sync('versement modifié', () =>
          db.versements.update({
            id: paymentId,
            amount: input.amount,
            paidAt: input.date,
            note: input.note,
            method: input.method ?? 'cash',
          }),
        )
      },

      deletePayment: (saleId, paymentId) => {
        set((s) => ({
          sales: s.sales.map((sale) =>
            sale.id === saleId
              ? recompute({ ...sale, payments: sale.payments.filter((p) => p.id !== paymentId) })
              : sale,
          ),
        }))
        sync('versement supprimé', () => db.versements.remove(paymentId))
      },

      setFacility: (saleId, plan) => {
        set((s) => ({
          sales: s.sales.map((sale) => {
            if (sale.id !== saleId) return sale
            const paid = sumPayments(sale.payments)
            return { ...sale, paid, facility: plan ? allocatePlan(plan, paid) : undefined }
          }),
        }))
        const sale = get().sales.find((x) => x.id === saleId)
        if (sale) sync('plan de facilité', () => db.sales.save(sale))
      },
    }),
    { name: 'electropro-sales' },
  ),
)
