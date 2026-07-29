// ============================================================================
// Vente par facilité — schedule building, payment allocation and due alerts.
// ============================================================================

import { addMonths, format } from 'date-fns'
import type {
  Installment,
  InstallmentPlan,
  InstallmentStatus,
  Payment,
  Sale,
} from '@/types'
import { round2, uid } from './helpers'

/** An instalment is flagged "due soon" this many days before its due date. */
export const INSTALLMENT_SOON_DAYS = 30

const MS_PER_DAY = 86_400_000

/** Whole days from today to `dateStr` — negative when the date has passed. */
export const daysUntil = (dateStr: string): number => {
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return 0
  const now = new Date()
  const target = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target - today) / MS_PER_DAY)
}

/**
 * Split `amount` into `months` monthly instalments starting at `startDate`.
 * Rounding drift is absorbed by the last month so the schedule always totals
 * exactly `amount`.
 */
export const buildSchedule = (amount: number, months: number, startDate: string): Installment[] => {
  const n = Math.max(1, Math.floor(months))
  const target = round2(Math.max(0, amount))
  const base = round2(Math.floor((target / n) * 100) / 100)
  const start = new Date(startDate)
  const out: Installment[] = []
  for (let i = 0; i < n; i++) {
    const isLast = i === n - 1
    out.push({
      id: uid('inst'),
      number: i + 1,
      dueDate: format(addMonths(start, i), 'yyyy-MM-dd'),
      amount: isLast ? round2(target - base * (n - 1)) : base,
      paidAmount: 0,
      status: 'pending',
    })
  }
  return out
}

/** Create a fresh plan for a sale balance. */
export const buildPlan = (
  balance: number,
  months: number,
  downPayment: number,
  startDate: string,
): InstallmentPlan => ({
  enabled: true,
  months: Math.max(1, Math.floor(months)),
  downPayment: round2(Math.max(0, downPayment)),
  startDate,
  installments: buildSchedule(balance, months, startDate),
  createdAt: new Date().toISOString(),
})

export const scheduleTotal = (installments: Installment[]): number =>
  round2(installments.reduce((s, i) => s + i.amount, 0))

export const sumPayments = (payments: Payment[]): number =>
  round2(payments.reduce((s, p) => s + p.amount, 0))

/**
 * Spread everything the client has paid across the schedule, oldest month
 * first — the usual way an instalment ledger is settled.
 *
 * The down payment is collected at the till and is *not* part of the schedule,
 * so it is deducted from the pool before allocation. `Payment.installmentId`
 * is kept for traceability only; it does not steer the allocation.
 */
export const allocatePlan = (plan: InstallmentPlan, totalPaid: number): InstallmentPlan => {
  let pool = round2(Math.max(0, totalPaid - plan.downPayment))
  const installments = [...plan.installments]
    .sort((a, b) => a.number - b.number)
    .map((inst) => {
      const take = round2(Math.min(pool, inst.amount))
      pool = round2(pool - take)
      const status: InstallmentStatus =
        take >= inst.amount - 0.001 ? 'paid' : take > 0.001 ? 'partial' : 'pending'
      return { ...inst, paidAmount: take, status }
    })
  return { ...plan, installments }
}

/** Recompute a sale's `paid` total and re-allocate its schedule. */
export const syncSale = (sale: Sale): Sale => {
  const paid = sumPayments(sale.payments)
  return {
    ...sale,
    paid,
    facility: sale.facility ? allocatePlan(sale.facility, paid) : sale.facility,
  }
}

export const installmentRest = (inst: Installment): number =>
  round2(Math.max(0, inst.amount - inst.paidAmount))

// ----------------------------------------------------------------------------
// Dashboard / header alerts
// ----------------------------------------------------------------------------

export type DueState = 'paid' | 'overdue' | 'today' | 'soon' | 'upcoming'

export const dueState = (inst: Installment): DueState => {
  if (inst.status === 'paid') return 'paid'
  const days = daysUntil(inst.dueDate)
  if (days < 0) return 'overdue'
  if (days === 0) return 'today'
  if (days <= INSTALLMENT_SOON_DAYS) return 'soon'
  return 'upcoming'
}

export interface InstallmentAlert {
  saleId: string
  reference: string
  clientId: string | null
  clientName: string
  installment: Installment
  /** Amount still owed on this specific month. */
  rest: number
  /** Days until the due date — negative when overdue. */
  days: number
  state: DueState
}

export interface InstallmentAlerts {
  overdue: InstallmentAlert[]
  today: InstallmentAlert[]
  soon: InstallmentAlert[]
  upcoming: InstallmentAlert[]
  /** Total still owed across overdue + today + soon. */
  totalDue: number
  /** overdue + today + soon — what the badge counts. */
  actionableCount: number
}

/** Collect every unpaid monthly appointment across all facility sales. */
export const installmentAlerts = (sales: Sale[]): InstallmentAlerts => {
  const rows: InstallmentAlert[] = []
  for (const sale of sales) {
    if (!sale.facility?.enabled) continue
    for (const inst of sale.facility.installments) {
      const state = dueState(inst)
      if (state === 'paid') continue
      rows.push({
        saleId: sale.id,
        reference: sale.reference,
        clientId: sale.clientId,
        clientName: sale.clientName,
        installment: inst,
        rest: installmentRest(inst),
        days: daysUntil(inst.dueDate),
        state,
      })
    }
  }
  rows.sort((a, b) => a.days - b.days)

  const overdue = rows.filter((r) => r.state === 'overdue')
  const today = rows.filter((r) => r.state === 'today')
  const soon = rows.filter((r) => r.state === 'soon')
  const upcoming = rows.filter((r) => r.state === 'upcoming')
  const actionable = [...overdue, ...today, ...soon]

  return {
    overdue,
    today,
    soon,
    upcoming,
    totalDue: round2(actionable.reduce((s, r) => s + r.rest, 0)),
    actionableCount: actionable.length,
  }
}

/** Every facility sale of one client, most recent first. */
export const clientFacilities = (clientId: string, sales: Sale[]): Sale[] =>
  sales
    .filter((s) => s.clientId === clientId && s.facility?.enabled)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))

export interface ClientVersement extends Payment {
  saleId: string
  reference: string
}

/** Flatten every versement of one client across all their invoices. */
export const clientVersements = (clientId: string, sales: Sale[]): ClientVersement[] =>
  sales
    .filter((s) => s.clientId === clientId)
    .flatMap((s) => s.payments.map((p) => ({ ...p, saleId: s.id, reference: s.reference })))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
