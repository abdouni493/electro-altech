import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { CreditCard, Check, CalendarClock } from 'lucide-react'
import { format } from 'date-fns'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { useTranslation } from '@/i18n/useTranslation'
import { formatMoney, round2 } from '@/utils/helpers'
import { remaining } from '@/utils/calculations'
import { dueState, installmentRest } from '@/utils/installments'
import type { InstallmentPlan, Payment, PaymentMethod } from '@/types'

export interface PaymentInput {
  amount: number
  /** Full ISO datetime — date **and** hour of collection. */
  date: string
  note?: string
  method?: PaymentMethod
  installmentId?: string
}

interface PaymentModalProps {
  open: boolean
  onClose: () => void
  total: number
  paid: number
  payments: Payment[]
  /** When present the monthly schedule is shown and a month can be pre-filled. */
  facility?: InstallmentPlan
  onPay: (input: PaymentInput) => void
}

/** Combine a `yyyy-MM-dd` date and an `HH:mm` hour into an ISO datetime. */
export const toIso = (date: string, hour: string): string => {
  const d = new Date(`${date}T${hour || '00:00'}`)
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

export const PaymentModal = ({
  open,
  onClose,
  total,
  paid,
  payments,
  facility,
  onPay,
}: PaymentModalProps) => {
  const { t } = useTranslation()
  const rest = remaining(total, paid)
  const [amount, setAmount] = useState(rest)
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [hour, setHour] = useState(format(new Date(), 'HH:mm'))
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [note, setNote] = useState('')
  const [installmentId, setInstallmentId] = useState<string | undefined>()

  useEffect(() => {
    if (!open) return
    const now = new Date()
    // Pre-fill with the oldest month still owed when the sale is on facility.
    const nextDue = facility?.installments.find((i) => i.status !== 'paid')
    setAmount(nextDue ? Math.min(installmentRest(nextDue), rest) : rest)
    setInstallmentId(nextDue?.id)
    setDate(format(now, 'yyyy-MM-dd'))
    setHour(format(now, 'HH:mm'))
    setMethod('cash')
    setNote('')
  }, [open, rest, facility])

  const newRest = round2(Math.max(0, rest - amount))

  const submit = () => {
    if (amount <= 0) {
      toast.error(t('required'))
      return
    }
    onPay({
      amount: Math.min(amount, rest),
      date: toIso(date, hour),
      note: note || undefined,
      method,
      installmentId,
    })
    toast.success(t('saved'))
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('payDebt')}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t('cancel')}</Button>
          <Button variant="eco" onClick={submit}>
            <Check size={16} />
            {t('registerPayment')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-steel-50/70 p-3 text-center">
            <p className="text-xs text-steel-600">{t('invoiceTotal')}</p>
            <p className="text-mono font-bold text-steel-900">{formatMoney(total)}</p>
          </div>
          <div className="rounded-xl bg-eco/10 p-3 text-center">
            <p className="text-xs text-steel-600">{t('alreadyPaid')}</p>
            <p className="text-mono font-bold text-eco">{formatMoney(paid)}</p>
          </div>
          <div className="rounded-xl bg-alert/10 p-3 text-center">
            <p className="text-xs text-steel-600">{t('remaining')}</p>
            <p className="text-mono font-bold text-alert">{formatMoney(rest)}</p>
          </div>
        </div>

        {/* Monthly schedule — click a month to settle exactly that instalment */}
        {facility?.enabled && facility.installments.length > 0 && (
          <div>
            <p className="label-app flex items-center gap-1.5">
              <CalendarClock size={14} />
              {t('schedule')}
            </p>
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-steel-300/30 p-2">
              {facility.installments.map((inst) => {
                const state = dueState(inst)
                const restOfMonth = installmentRest(inst)
                const tone =
                  inst.status === 'paid'
                    ? 'paid'
                    : state === 'overdue'
                      ? 'unpaid'
                      : inst.status === 'partial'
                        ? 'partial'
                        : 'neutral'
                return (
                  <button
                    key={inst.id}
                    type="button"
                    disabled={inst.status === 'paid'}
                    onClick={() => {
                      setAmount(Math.min(restOfMonth, rest))
                      setInstallmentId(inst.id)
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm transition disabled:opacity-60 ${
                      installmentId === inst.id
                        ? 'bg-steel-500/12 ring-1 ring-steel-500/40'
                        : 'hover:bg-steel-50'
                    }`}
                  >
                    <span className="text-steel-600">
                      #{inst.number} · {format(new Date(inst.dueDate), 'dd/MM/yyyy')}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-mono font-semibold text-steel-900">
                        {formatMoney(inst.amount)}
                      </span>
                      <Badge tone={tone}>
                        {inst.status === 'paid'
                          ? t('installmentPaid')
                          : state === 'overdue'
                            ? t('overdue')
                            : inst.status === 'partial'
                              ? t('installmentPartial')
                              : t('installmentPending')}
                      </Badge>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {payments.length > 0 && (
          <div>
            <p className="label-app">{t('versementsHistory')}</p>
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-steel-300/30 p-2">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-steel-50/60 px-3 py-1.5 text-sm"
                >
                  <span className="text-steel-600">
                    {format(new Date(p.date), 'dd/MM/yyyy HH:mm')}
                    {p.note ? ` · ${p.note}` : ''}
                  </span>
                  <span className="text-mono font-semibold text-eco">{formatMoney(p.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t('thisPayment')}
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
          <Select
            label={t('paymentMethod')}
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          >
            <option value="cash">{t('cash')}</option>
            <option value="transfer">{t('bankTransfer')}</option>
            <option value="cheque">{t('cheque')}</option>
            <option value="card">{t('card')}</option>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Input label={t('hour')} type="time" value={hour} onChange={(e) => setHour(e.target.value)} />
        </div>
        <Input label={t('description')} value={note} onChange={(e) => setNote(e.target.value)} />

        <div className="flex items-center justify-between rounded-xl bg-app-btn px-4 py-3 text-white">
          <span className="flex items-center gap-2 font-medium">
            <CreditCard size={18} />
            {t('remaining')}
          </span>
          <span className="text-mono text-lg font-bold">{formatMoney(newRest)}</span>
        </div>
      </div>
    </Modal>
  )
}
