import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { format } from 'date-fns'
import { useReactToPrint } from 'react-to-print'
import toast from 'react-hot-toast'
import {
  Plus,
  Pencil,
  Trash2,
  Printer,
  Check,
  X,
  CalendarClock,
  CreditCard,
  ReceiptText,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Select } from '@/components/ui/Input'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { VersementsPrint } from '@/components/shared/VersementsPrint'
import { toIso } from '@/components/shared/PaymentModal'
import { useSalesStore } from '@/store/useSalesStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useTranslation } from '@/i18n/useTranslation'
import { formatMoney } from '@/utils/helpers'
import { clientStats, remaining } from '@/utils/calculations'
import {
  clientFacilities,
  clientVersements,
  daysUntil,
  dueState,
  installmentRest,
  type ClientVersement,
} from '@/utils/installments'
import type { Client, PaymentMethod } from '@/types'

interface ClientPaymentsModalProps {
  client: Client | null
  onClose: () => void
}

interface FormState {
  saleId: string
  amount: number
  date: string
  hour: string
  method: PaymentMethod
  note: string
}

const emptyForm = (): FormState => {
  const now = new Date()
  return {
    saleId: '',
    amount: 0,
    date: format(now, 'yyyy-MM-dd'),
    hour: format(now, 'HH:mm'),
    method: 'cash',
    note: '',
  }
}

/**
 * The Clients screen "Paiements" action: shows what the customer owes, the
 * monthly facility schedules, and the full versement ledger with create / edit
 * / delete / print.
 */
export const ClientPaymentsModal = ({ client, onClose }: ClientPaymentsModalProps) => {
  const { t } = useTranslation()
  const { sales, addPayment, updatePayment, deletePayment } = useSalesStore()
  const settings = useSettingsStore((s) => s.settings)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ClientVersement | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [deleting, setDeleting] = useState<ClientVersement | null>(null)
  const printRef = useRef<HTMLDivElement>(null)
  const handlePrint = useReactToPrint({ content: () => printRef.current })

  const stats = useMemo(
    () => (client ? clientStats(client.id, sales) : { totalAmount: 0, totalPaid: 0, totalDebt: 0, count: 0 }),
    [client, sales],
  )
  const versements = useMemo(() => (client ? clientVersements(client.id, sales) : []), [client, sales])
  const facilities = useMemo(() => (client ? clientFacilities(client.id, sales) : []), [client, sales])
  /** Invoices of this client that still have a balance — the payable targets. */
  const openInvoices = useMemo(
    () =>
      client
        ? sales
            .filter((s) => s.clientId === client.id && remaining(s.total, s.paid) > 0)
            .sort((a, b) => +new Date(a.date) - +new Date(b.date))
        : [],
    [client, sales],
  )

  const openNew = (saleId?: string, amount?: number, installmentId?: string) => {
    const target = saleId ?? openInvoices[0]?.id ?? ''
    const sale = sales.find((s) => s.id === target)
    setEditing(null)
    setForm({
      ...emptyForm(),
      saleId: target,
      amount: amount ?? (sale ? remaining(sale.total, sale.paid) : 0),
      note: installmentId ? t('installmentNo') : '',
    })
    setFormOpen(true)
  }

  const openEdit = (v: ClientVersement) => {
    const d = new Date(v.date)
    setEditing(v)
    setForm({
      saleId: v.saleId,
      amount: v.amount,
      date: format(d, 'yyyy-MM-dd'),
      hour: format(d, 'HH:mm'),
      method: v.method ?? 'cash',
      note: v.note ?? '',
    })
    setFormOpen(true)
  }

  const save = () => {
    if (!form.saleId) {
      toast.error(t('selectInvoice'))
      return
    }
    if (!form.amount || form.amount <= 0) {
      toast.error(t('required'))
      return
    }
    const payload = {
      amount: form.amount,
      date: toIso(form.date, form.hour),
      note: form.note || undefined,
      method: form.method,
    }
    if (editing) updatePayment(editing.saleId, editing.id, payload)
    else addPayment(form.saleId, payload)
    toast.success(t('saved'))
    setFormOpen(false)
    setEditing(null)
  }

  return (
    <>
      <Modal
        open={!!client}
        onClose={onClose}
        title={client?.name}
        subtitle={t('clientPayments')}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              {t('close')}
            </Button>
            <Button variant="volt" onClick={() => handlePrint()} disabled={!client}>
              <Printer size={16} />
              {t('printHistory')}
            </Button>
            <Button onClick={() => openNew()} disabled={openInvoices.length === 0}>
              <Plus size={16} />
              {t('newVersement')}
            </Button>
          </>
        }
      >
        {client && (
          <div className="space-y-5">
            {/* Balance summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-steel-50/70 p-3 text-center">
                <p className="text-xs text-steel-600">{t('totalPurchases')}</p>
                <p className="text-mono font-bold text-steel-900">{formatMoney(stats.totalAmount)}</p>
              </div>
              <div className="rounded-xl bg-eco/10 p-3 text-center">
                <p className="text-xs text-steel-600">{t('totalVersements')}</p>
                <p className="text-mono font-bold text-eco">{formatMoney(stats.totalPaid)}</p>
              </div>
              <div className="rounded-xl bg-alert/10 p-3 text-center">
                <p className="text-xs text-steel-600">{t('remainingToPay')}</p>
                <p className="text-mono font-bold text-alert">{formatMoney(stats.totalDebt)}</p>
              </div>
            </div>

            {/* Facility schedules */}
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-steel-600">
                <CalendarClock size={15} className="text-steel-500" />
                {t('installmentPlan')}
              </h4>
              {facilities.length === 0 ? (
                <p className="rounded-xl bg-steel-50/60 py-4 text-center text-sm text-steel-600">
                  {t('noPlan')}
                </p>
              ) : (
                <div className="space-y-3">
                  {facilities.map((sale) => (
                    <div key={sale.id} className="rounded-xl border border-steel-300/30 p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-mono text-sm font-bold text-steel-900">
                          {sale.reference}
                        </span>
                        <span className="flex items-center gap-2 text-xs text-steel-600">
                          {sale.facility?.months} × {t('monthlyAmount')} ·{' '}
                          {t('downPayment')}: {formatMoney(sale.facility?.downPayment ?? 0)}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {sale.facility?.installments.map((inst) => {
                          const state = dueState(inst)
                          const rest = installmentRest(inst)
                          const tone =
                            inst.status === 'paid'
                              ? 'paid'
                              : state === 'overdue'
                                ? 'unpaid'
                                : inst.status === 'partial'
                                  ? 'partial'
                                  : 'neutral'
                          return (
                            <div
                              key={inst.id}
                              className="flex flex-wrap items-center gap-2 rounded-lg bg-steel-50/50 px-3 py-1.5 text-sm"
                            >
                              <span className="w-8 font-bold text-steel-500">#{inst.number}</span>
                              <span className="text-steel-600">
                                {format(new Date(inst.dueDate), 'dd/MM/yyyy')}
                              </span>
                              <span className="text-mono ms-auto font-semibold text-steel-900">
                                {formatMoney(inst.amount)}
                              </span>
                              <Badge tone={tone}>
                                {inst.status === 'paid'
                                  ? t('installmentPaid')
                                  : state === 'overdue'
                                    ? t('overdueSinceDays').replace(
                                        '{n}',
                                        String(Math.abs(daysUntil(inst.dueDate))),
                                      )
                                    : state === 'today'
                                      ? t('dueToday')
                                      : inst.status === 'partial'
                                        ? t('installmentPartial')
                                        : t('installmentPending')}
                              </Badge>
                              {inst.status !== 'paid' && (
                                <Button
                                  size="sm"
                                  variant="eco"
                                  onClick={() => openNew(sale.id, rest, inst.id)}
                                >
                                  <CreditCard size={13} />
                                </Button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Versement ledger */}
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-steel-600">
                <ReceiptText size={15} className="text-steel-500" />
                {t('versementsHistory')}
              </h4>
              {versements.length === 0 ? (
                <p className="rounded-xl bg-steel-50/60 py-4 text-center text-sm text-steel-600">
                  {t('noVersements')}
                </p>
              ) : (
                <div className="overflow-hidden rounded-xl border border-steel-300/30">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-steel-50 text-[11px] uppercase tracking-wide text-steel-600">
                        <tr>
                          <th className="px-3 py-2 text-start">{t('date')}</th>
                          <th className="px-3 py-2 text-start">{t('hour')}</th>
                          <th className="px-3 py-2 text-start">{t('reference')}</th>
                          <th className="px-3 py-2 text-start">{t('paymentMethod')}</th>
                          <th className="px-3 py-2 text-end">{t('amount')}</th>
                          <th className="px-3 py-2 text-center">{t('actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {versements.map((v) => (
                          <tr key={v.id} className="border-t border-steel-300/20 hover:bg-steel-50/40">
                            <td className="px-3 py-2">{format(new Date(v.date), 'dd/MM/yyyy')}</td>
                            <td className="text-mono px-3 py-2">{format(new Date(v.date), 'HH:mm')}</td>
                            <td className="text-mono px-3 py-2">{v.reference}</td>
                            <td className="px-3 py-2 text-steel-600">
                              {v.method === 'transfer'
                                ? t('bankTransfer')
                                : v.method === 'cheque'
                                  ? t('cheque')
                                  : v.method === 'card'
                                    ? t('card')
                                    : t('cash')}
                            </td>
                            <td className="text-mono px-3 py-2 text-end font-semibold text-eco">
                              {formatMoney(v.amount)}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex justify-center gap-1">
                                <button
                                  onClick={() => openEdit(v)}
                                  title={t('editVersement')}
                                  className="rounded-lg p-1.5 text-steel-500 transition hover:bg-steel-50"
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  onClick={() => setDeleting(v)}
                                  title={t('deleteVersement')}
                                  className="rounded-lg p-1.5 text-alert transition hover:bg-alert/10"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Create / edit versement */}
            <AnimatePresence>
              {formOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="card-panel card-rail rounded-2xl p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="text-display font-bold text-steel-900">
                        {editing ? t('editVersement') : t('newVersement')}
                      </h4>
                      <button
                        onClick={() => {
                          setFormOpen(false)
                          setEditing(null)
                        }}
                        className="rounded-lg p-1 text-steel-600 hover:bg-steel-50"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <div className="space-y-3">
                      <Select
                        label={t('selectInvoice')}
                        value={form.saleId}
                        disabled={!!editing}
                        onChange={(e) => setForm({ ...form, saleId: e.target.value })}
                      >
                        {editing ? (
                          <option value={editing.saleId}>{editing.reference}</option>
                        ) : (
                          <>
                            <option value="">—</option>
                            {openInvoices.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.reference} · {t('remaining')}:{' '}
                                {formatMoney(remaining(s.total, s.paid))}
                              </option>
                            ))}
                          </>
                        )}
                      </Select>
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label={t('amount')}
                          type="number"
                          step="0.01"
                          value={form.amount}
                          onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                        />
                        <Select
                          label={t('paymentMethod')}
                          value={form.method}
                          onChange={(e) =>
                            setForm({ ...form, method: e.target.value as PaymentMethod })
                          }
                        >
                          <option value="cash">{t('cash')}</option>
                          <option value="transfer">{t('bankTransfer')}</option>
                          <option value="cheque">{t('cheque')}</option>
                          <option value="card">{t('card')}</option>
                        </Select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label={t('date')}
                          type="date"
                          value={form.date}
                          onChange={(e) => setForm({ ...form, date: e.target.value })}
                        />
                        <Input
                          label={t('hour')}
                          type="time"
                          value={form.hour}
                          onChange={(e) => setForm({ ...form, hour: e.target.value })}
                        />
                      </div>
                      <Input
                        label={t('description')}
                        value={form.note}
                        onChange={(e) => setForm({ ...form, note: e.target.value })}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          onClick={() => {
                            setFormOpen(false)
                            setEditing(null)
                          }}
                        >
                          {t('cancel')}
                        </Button>
                        <Button variant="eco" onClick={save}>
                          <Check size={16} />
                          {t('save')}
                        </Button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            deletePayment(deleting.saleId, deleting.id)
            toast.success(t('deleted'))
          }
        }}
      />

      {/* Off-screen printable statement */}
      <div className="hidden">
        {client && (
          <VersementsPrint
            ref={printRef}
            client={client}
            versements={versements}
            facilities={facilities}
            totals={stats}
            settings={settings}
          />
        )}
      </div>
    </>
  )
}
