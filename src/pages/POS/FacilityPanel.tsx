import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'
import { CalendarClock, RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useTranslation } from '@/i18n/useTranslation'
import { formatMoney, round2 } from '@/utils/helpers'
import { buildSchedule, scheduleTotal } from '@/utils/installments'
import type { Installment } from '@/types'

interface FacilityPanelProps {
  /** Amount left to finance once the down payment is taken at the till. */
  balance: number
  enabled: boolean
  onEnabledChange: (v: boolean) => void
  months: number
  onMonthsChange: (n: number) => void
  startDate: string
  onStartDateChange: (d: string) => void
  installments: Installment[]
  onInstallmentsChange: (list: Installment[]) => void
  /** Set when a facility cannot be opened (no client / nothing left to finance). */
  blockedReason?: string
}

/**
 * "Vente par facilité" — the option that turns the outstanding balance of a
 * sale into monthly payment appointments. Each month's **date** and **amount**
 * stays editable so the shop can match whatever was agreed with the customer.
 */
export const FacilityPanel = ({
  balance,
  enabled,
  onEnabledChange,
  months,
  onMonthsChange,
  startDate,
  onStartDateChange,
  installments,
  onInstallmentsChange,
  blockedReason,
}: FacilityPanelProps) => {
  const { t } = useTranslation()

  // Re-generate the schedule whenever the deal's shape changes. Manual edits to
  // individual rows survive until one of these inputs moves again.
  useEffect(() => {
    if (!enabled) return
    onInstallmentsChange(buildSchedule(balance, months, startDate))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, months, startDate, balance])

  const total = scheduleTotal(installments)
  const mismatch = Math.abs(total - balance) > 0.01

  const patch = (id: string, data: Partial<Installment>) =>
    onInstallmentsChange(installments.map((i) => (i.id === id ? { ...i, ...data } : i)))

  return (
    <div className="rounded-xl border border-steel-300/35 bg-steel-50/40 p-2.5">
      <label className="flex items-center gap-2 text-sm font-medium text-steel-700">
        <input
          type="checkbox"
          checked={enabled}
          disabled={!!blockedReason}
          onChange={(e) => onEnabledChange(e.target.checked)}
          className="accent-steel-500 disabled:opacity-40"
        />
        <CalendarClock size={15} className="text-steel-500" />
        {t('enableFacility')}
      </label>

      {blockedReason && !enabled && (
        <p className="mt-1 ps-6 text-[11px] text-steel-600/80">{blockedReason}</p>
      )}

      <AnimatePresence>
        {enabled && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 space-y-2.5 border-t border-steel-300/30 pt-2.5">
              <p className="text-[11px] leading-snug text-steel-600">{t('facilityHint')}</p>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-steel-600">
                    {t('installmentsCount')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={months}
                    onChange={(e) => onMonthsChange(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                    className="input-app py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-steel-600">
                    {t('firstDueDate')}
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => onStartDateChange(e.target.value)}
                    className="input-app py-1.5"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-steel-600">
                  {t('schedule')}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onInstallmentsChange(buildSchedule(balance, months, startDate))}
                >
                  <RefreshCw size={13} />
                  {t('generateSchedule')}
                </Button>
              </div>

              {/* Editable month-by-month appointments */}
              <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-lg border border-steel-300/30 bg-white/70 p-2">
                {installments.map((inst) => (
                  <div key={inst.id} className="flex items-center gap-1.5">
                    <span className="w-7 shrink-0 text-center text-[11px] font-bold text-steel-500">
                      #{inst.number}
                    </span>
                    <input
                      type="date"
                      value={inst.dueDate.slice(0, 10)}
                      onChange={(e) => patch(inst.id, { dueDate: e.target.value })}
                      className="input-app min-w-0 flex-1 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={inst.amount}
                      onChange={(e) => patch(inst.id, { amount: round2(Number(e.target.value) || 0) })}
                      className="input-app w-24 shrink-0 px-2 py-1 text-end text-xs"
                    />
                  </div>
                ))}
              </div>

              <div
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                  mismatch ? 'bg-alert/10 text-alert' : 'bg-eco/10 text-eco'
                }`}
              >
                <span className="flex items-center gap-1.5 font-medium">
                  {mismatch && <TriangleAlert size={14} />}
                  {t('scheduleTotal')}
                </span>
                <span className="text-mono font-bold">{formatMoney(total)}</span>
              </div>
              {mismatch && (
                <p className="text-[11px] text-alert">
                  {t('scheduleMismatch')} ({formatMoney(balance)})
                </p>
              )}
              {installments.length > 0 && (
                <p className="text-[11px] text-steel-600">
                  {t('nextDue')}: {format(new Date(installments[0].dueDate), 'dd/MM/yyyy')} ·{' '}
                  <span className="text-mono">{formatMoney(installments[0].amount)}</span>
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
