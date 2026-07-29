import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import {
  Plus,
  Pencil,
  Trash2,
  ClipboardList,
  Users,
  Phone,
  Check,
  CreditCard,
  CalendarClock,
} from 'lucide-react'
import { PageHeader, SearchInput, EmptyState } from '@/components/ui/Misc'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useClientStore } from '@/store/useClientStore'
import { useSalesStore } from '@/store/useSalesStore'
import { useTranslation } from '@/i18n/useTranslation'
import { formatMoney, initials } from '@/utils/helpers'
import { clientStats, remaining } from '@/utils/calculations'
import { clientFacilities, installmentAlerts } from '@/utils/installments'
import { ClientPaymentsModal } from './ClientPaymentsModal'
import { cardVariants, staggerContainer } from '@/utils/animations'
import type { Client } from '@/types'

export const ClientsPage = () => {
  const { t } = useTranslation()
  const { clients, addClient, updateClient, deleteClient } = useClientStore()
  const sales = useSalesStore((s) => s.sales)

  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Client | null>(null)
  const [form, setForm] = useState({ name: '', phone: '' })
  const [deleting, setDeleting] = useState<Client | null>(null)
  const [history, setHistory] = useState<Client | null>(null)
  const [paying, setPaying] = useState<Client | null>(null)

  /** Unpaid monthly appointments, indexed by client, for the card badges. */
  const dueByClient = useMemo(() => {
    const { overdue, today, soon } = installmentAlerts(sales)
    const map = new Map<string, { count: number; amount: number; late: number }>()
    for (const row of [...overdue, ...today, ...soon]) {
      if (!row.clientId) continue
      const cur = map.get(row.clientId) ?? { count: 0, amount: 0, late: 0 }
      cur.count += 1
      cur.amount += row.rest
      if (row.state === 'overdue') cur.late += 1
      map.set(row.clientId, cur)
    }
    return map
  }, [sales])

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return clients.filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q))
  }, [clients, search])

  const openNew = () => {
    setEditing(null)
    setForm({ name: '', phone: '' })
    setFormOpen(true)
  }
  const openEdit = (c: Client) => {
    setEditing(c)
    setForm({ name: c.name, phone: c.phone })
    setFormOpen(true)
  }

  const save = () => {
    if (!form.name.trim()) {
      toast.error(t('required'))
      return
    }
    if (editing) updateClient(editing.id, form)
    else addClient(form)
    toast.success(t('saved'))
    setFormOpen(false)
  }

  const historySales = useMemo(
    () => (history ? sales.filter((s) => s.clientId === history.id).sort((a, b) => +new Date(b.date) - +new Date(a.date)) : []),
    [history, sales],
  )

  return (
    <div>
      <PageHeader title={t('clients')} subtitle={`${clients.length}`} actions={<Button onClick={openNew}><Plus size={18} />{t('newClientBtn')}</Button>} />

      <div className="card-panel mb-5 rounded-2xl p-4">
        <SearchInput value={search} onChange={setSearch} placeholder={`${t('search')} (${t('name')} / ${t('phone')})`} />
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t('noData')} hint={t('noDataHint')} icon={<Users size={40} />} action={<Button onClick={openNew}><Plus size={18} />{t('newClientBtn')}</Button>} />
      ) : (
        <motion.div variants={staggerContainer} initial="initial" animate="animate" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <AnimatePresence>
            {filtered.map((c, i) => {
              const st = clientStats(c.id, sales)
              const due = dueByClient.get(c.id)
              const facilityCount = clientFacilities(c.id, sales).length
              return (
                <motion.div key={c.id} variants={cardVariants} custom={i} layout whileHover={{ y: -4 }} className="card-panel rounded-2xl p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-app-btn font-bold text-white">{initials(c.name)}</div>
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-steel-900">{c.name}</h3>
                      <p className="flex items-center gap-1 text-xs text-steel-600"><Phone size={12} />{c.phone || '—'}</p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-steel-50/40 py-1.5"><p className="text-[10px] text-steel-600">{t('totalPurchases')}</p><p className="text-mono font-bold">{formatMoney(st.totalAmount)}</p></div>
                    <div className="rounded-lg bg-eco/10 py-1.5"><p className="text-[10px] text-steel-600">{t('paid')}</p><p className="text-mono font-bold text-eco">{formatMoney(st.totalPaid)}</p></div>
                    <div className="rounded-lg bg-alert/10 py-1.5"><p className="text-[10px] text-steel-600">{t('totalDebt')}</p><p className="text-mono font-bold text-alert">{formatMoney(st.totalDebt)}</p></div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                    {st.totalDebt > 0 && <Badge tone="unpaid">{t('inDebt')}</Badge>}
                    {facilityCount > 0 && (
                      <Badge tone="info">
                        <CalendarClock size={11} />
                        {t('facility')}
                      </Badge>
                    )}
                    {due && (
                      <Badge tone={due.late > 0 ? 'unpaid' : 'partial'}>
                        {due.late > 0 ? t('overdue') : t('dueSoon')} · {due.count}
                      </Badge>
                    )}
                  </div>
                  {due && (
                    <p className="mt-1.5 text-center text-[11px] text-steel-600">
                      {t('facilitiesToCollect')}:{' '}
                      <span className="text-mono font-bold text-alert">{formatMoney(due.amount)}</span>
                    </p>
                  )}
                  <div className="mt-3 flex gap-1.5 border-t border-steel-300/20 pt-3">
                    <Button size="sm" variant="eco" className="flex-1" title={t('paymentsBtn')} onClick={() => setPaying(c)}><CreditCard size={15} /></Button>
                    <Button size="sm" variant="outline" className="flex-1" title={t('clientHistory')} onClick={() => setHistory(c)}><ClipboardList size={15} /></Button>
                    <Button size="sm" variant="outline" className="flex-1" title={t('edit')} onClick={() => openEdit(c)}><Pencil size={15} /></Button>
                    <Button size="sm" variant="danger" className="flex-1" title={t('delete')} onClick={() => setDeleting(c)}><Trash2 size={15} /></Button>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Form */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? t('edit') : t('newClientBtn')} size="sm"
        footer={<><Button variant="outline" onClick={() => setFormOpen(false)}>{t('cancel')}</Button><Button onClick={save}><Check size={16} />{t('save')}</Button></>}>
        <div className="space-y-4">
          <Input label={t('name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label={t('phone')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
      </Modal>

      {/* History */}
      <Modal open={!!history} onClose={() => setHistory(null)} title={history?.name} subtitle={t('clientHistory')} size="lg">
        {history && (
          <div className="space-y-4">
            {(() => {
              const st = clientStats(history.id, sales)
              return (
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-steel-50/40 p-3 text-center"><p className="text-xs text-steel-600">{t('totalPurchases')}</p><p className="text-mono font-bold text-steel-900">{formatMoney(st.totalAmount)}</p></div>
                  <div className="rounded-xl bg-eco/10 p-3 text-center"><p className="text-xs text-steel-600">{t('paid')}</p><p className="text-mono font-bold text-eco">{formatMoney(st.totalPaid)}</p></div>
                  <div className="rounded-xl bg-alert/10 p-3 text-center"><p className="text-xs text-steel-600">{t('totalDebt')}</p><p className="text-mono font-bold text-alert">{formatMoney(st.totalDebt)}</p></div>
                </div>
              )
            })()}
            {historySales.length === 0 ? (
              <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
            ) : (
              <div className="space-y-2">
                {historySales.map((s) => (
                  <div key={s.id} className="rounded-xl border border-steel-300/20 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-mono font-semibold text-steel-900">{s.reference}</span>
                      <span className="text-xs text-steel-600">{format(new Date(s.date), 'dd/MM/yyyy')}</span>
                    </div>
                    <div className="mt-1 flex justify-between text-sm">
                      <span>{t('total')}: <span className="text-mono">{formatMoney(s.total)}</span></span>
                      <span className="text-eco">{t('paid')}: <span className="text-mono">{formatMoney(s.paid)}</span></span>
                      <span className="text-alert">{t('remaining')}: <span className="text-mono">{formatMoney(remaining(s.total, s.paid))}</span></span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Payments & versements manager */}
      <ClientPaymentsModal client={paying} onClose={() => setPaying(null)} />

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => { if (deleting) { deleteClient(deleting.id); toast.success(t('deleted')) } }} />
    </div>
  )
}
