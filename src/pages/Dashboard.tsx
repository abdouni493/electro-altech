import { useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import {
  TrendingUp,
  Refrigerator,
  Truck,
  Users,
  Wallet,
  Coins,
  AlertTriangle,
  Wrench,
  CalendarClock,
  CalendarX,
  CalendarCheck2,
  HandCoins,
} from 'lucide-react'
import { StatCard } from '@/components/ui/StatCard'
import { PageHeader } from '@/components/ui/Misc'
import { Badge } from '@/components/ui/Badge'
import { useTranslation } from '@/i18n/useTranslation'
import { useProductStore } from '@/store/useProductStore'
import { useSalesStore } from '@/store/useSalesStore'
import { usePurchaseStore } from '@/store/usePurchaseStore'
import { useExpenseStore } from '@/store/useExpenseStore'
import { useClientStore } from '@/store/useClientStore'
import { useSupplierStore } from '@/store/useSupplierStore'
import { useWorkerStore } from '@/store/useWorkerStore'
import {
  dashboardStats,
  last12Months,
  topProducts,
  clientStats,
  supplierStats,
} from '@/utils/calculations'
import { formatMoney, formatNumber, expiryInfo, type ExpiryInfo } from '@/utils/helpers'
import { installmentAlerts, type InstallmentAlert } from '@/utils/installments'
import type { TranslationKey } from '@/i18n/translations'
import type { Product } from '@/types'
import { fadeUp, staggerContainer } from '@/utils/animations'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

const PIE_COLORS = ['#0C7BC4', '#22D3EE', '#0EA47A', '#F59E0B', '#6366F1']

const Panel = ({ title, icon, children, className = '' }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <motion.div variants={fadeUp} className={`card-panel rounded-2xl p-5 ${className}`}>
    <div className="mb-4 flex items-center gap-2">
      {icon}
      <h3 className="text-display text-lg font-bold text-steel-900">{title}</h3>
    </div>
    {children}
  </motion.div>
)

/** One monthly payment appointment inside the dashboard alert panels. */
const InstallmentRow = ({
  row,
  t,
}: {
  row: InstallmentAlert
  t: (key: TranslationKey) => string
}) => {
  const late = row.state === 'overdue'
  const today = row.state === 'today'
  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 ${
        late ? 'bg-alert/8' : today ? 'bg-volt/10' : 'bg-steel-50/60'
      }`}
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-steel-900">{row.clientName}</p>
        <p className="text-mono text-[11px] text-steel-600">
          {row.reference} · #{row.installment.number} ·{' '}
          {format(new Date(row.installment.dueDate), 'dd/MM/yyyy')}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <span className={`text-mono text-sm font-bold ${late ? 'text-alert' : 'text-steel-900'}`}>
          {formatMoney(row.rest)}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            late
              ? 'border-alert/30 bg-alert/15 text-alert'
              : today
                ? 'border-volt/40 bg-volt/15 text-[#8A5A06]'
                : 'border-steel-300/40 bg-steel-500/10 text-steel-600'
          }`}
        >
          <CalendarClock size={10} />
          {late
            ? t('overdueSinceDays').replace('{n}', String(Math.abs(row.days)))
            : today
              ? t('dueToday')
              : t('dueInDays').replace('{n}', String(row.days))}
        </span>
      </div>
    </div>
  )
}

export const Dashboard = () => {
  const { t } = useTranslation()
  const products = useProductStore((s) => s.products)
  const sales = useSalesStore((s) => s.sales)
  const purchases = usePurchaseStore((s) => s.purchases)
  const expenses = useExpenseStore((s) => s.expenses)
  const clients = useClientStore((s) => s.clients)
  const suppliers = useSupplierStore((s) => s.suppliers)
  const workers = useWorkerStore((s) => s.workers)

  const stats = useMemo(
    () => dashboardStats(sales, purchases, expenses, products, workers),
    [sales, purchases, expenses, products, workers],
  )
  const monthly = useMemo(() => last12Months(sales, purchases, expenses), [sales, purchases, expenses])
  const top5 = useMemo(() => topProducts(sales, 5), [sales])

  const clientDebts = useMemo(
    () =>
      clients
        .map((c) => ({ ...c, ...clientStats(c.id, sales) }))
        .filter((c) => c.totalDebt > 0)
        .sort((a, b) => b.totalDebt - a.totalDebt)
        .slice(0, 5),
    [clients, sales],
  )

  const supplierDebts = useMemo(
    () =>
      suppliers
        .map((s) => ({ ...s, ...supplierStats(s.id, purchases) }))
        .filter((s) => s.totalDebt > 0)
        .sort((a, b) => b.totalDebt - a.totalDebt),
    [suppliers, purchases],
  )

  const lowStock = useMemo(() => products.filter((p) => p.quantity <= p.minQuantity), [products])

  /** Monthly instalment appointments coming due (or already late). */
  const facility = useMemo(() => installmentAlerts(sales), [sales])

  const expiryAlerts = useMemo(() => {
    const rows: { product: Product; info: ExpiryInfo }[] = []
    for (const p of products) {
      if (!p.hasExpiration || !p.expirationDate) continue
      const info = expiryInfo(p.expirationDate)
      if (info && info.status !== 'ok') rows.push({ product: p, info })
    }
    rows.sort((a, b) => a.info.days - b.info.days)
    return {
      expired: rows.filter((r) => r.info.status === 'expired'),
      soon: rows.filter((r) => r.info.status === 'soon'),
    }
  }, [products])
  const recentSales = useMemo(() => [...sales].sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 5), [sales])
  const recentPurchases = useMemo(() => [...purchases].sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 5), [purchases])
  const recentExpenses = useMemo(() => [...expenses].sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 4), [expenses])

  const activeWorkers = workers.filter((w) => w.active).length
  const salaryDue = workers.filter((w) => w.hasSalary && w.active).reduce((s, w) => s + (w.salaryType === 'monthly' ? w.salaryAmount : w.salaryAmount * 26), 0)

  const kpis = [
    { icon: <TrendingUp size={22} />, label: t('revenueMonth'), value: stats.revenueMonth, suffix: 'DA', decimals: true, accent: 'from-eco to-green-600', hint: <>{t('today')}: {formatMoney(stats.revenueToday)}</> },
    { icon: <Refrigerator size={22} />, label: t('productsInStock'), value: stats.productsInStock, accent: 'from-steel-600 to-steel-300', hint: <span className="text-alert">{stats.stockAlertCount} {t('stockAlerts')}</span> },
    { icon: <Truck size={22} />, label: t('purchasesMonth'), value: stats.purchasesMonth, suffix: 'DA', decimals: true, accent: 'from-steel-500 to-volt' },
    { icon: <Users size={22} />, label: t('activeClients'), value: clients.length, accent: 'from-steel-300 to-steel-200' },
    { icon: <Wallet size={22} />, label: t('expensesMonth'), value: stats.expensesMonth, suffix: 'DA', decimals: true, accent: 'from-alert to-red-600' },
    { icon: <Coins size={22} />, label: t('netProfit'), value: stats.netProfit, suffix: 'DA', decimals: true, accent: 'from-volt to-volt-light' },
    {
      icon: <HandCoins size={22} />,
      label: t('facilitiesToCollect'),
      value: facility.totalDue,
      suffix: 'DA',
      decimals: true,
      accent: 'from-steel-500 to-steel-300',
      hint:
        facility.overdue.length > 0 ? (
          <span className="text-alert">
            {facility.overdue.length} {t('overdue')}
          </span>
        ) : (
          <>
            {facility.actionableCount} {t('installmentNo')}
          </>
        ),
    },
  ]

  return (
    <motion.div variants={staggerContainer} initial="initial" animate="animate">
      <PageHeader title={t('dashboard')} subtitle={format(new Date(), 'EEEE dd MMMM yyyy', { locale: fr })} />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {kpis.map((k, i) => (
          <StatCard key={k.label} index={i} {...k} />
        ))}
      </div>

      {/* Vente par facilité — monthly payment appointments */}
      {facility.actionableCount > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel
            title={t('overdueInstallments')}
            icon={<AlertTriangle size={18} className="text-alert" />}
          >
            {facility.overdue.length === 0 && facility.today.length === 0 ? (
              <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
            ) : (
              <div className="space-y-2">
                {[...facility.overdue, ...facility.today].slice(0, 7).map((row) => (
                  <InstallmentRow key={row.installment.id} row={row} t={t} />
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title={t('dueSoonInstallments')}
            icon={<CalendarCheck2 size={18} className="text-steel-500" />}
          >
            {facility.soon.length === 0 ? (
              <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
            ) : (
              <div className="space-y-2">
                {facility.soon.slice(0, 7).map((row) => (
                  <InstallmentRow key={row.installment.id} row={row} t={t} />
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* Expiration alerts */}
      {(expiryAlerts.expired.length > 0 || expiryAlerts.soon.length > 0) && (
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title={t('expiredProducts')} icon={<CalendarX size={18} className="text-alert" />}>
            {expiryAlerts.expired.length === 0 ? (
              <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
            ) : (
              <div className="space-y-2">
                {expiryAlerts.expired.slice(0, 6).map(({ product, info }) => (
                  <div key={product.id} className="flex items-center justify-between gap-2 rounded-xl bg-alert/8 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-steel-900">{product.name}</p>
                      <p className="text-[11px] text-steel-600">{product.brand}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-alert/30 bg-alert/15 px-2.5 py-0.5 text-[11px] font-semibold text-alert">
                      <CalendarX size={12} />
                      {info.days === 0 ? t('expiresToday') : t('expiredSinceDays').replace('{n}', String(Math.abs(info.days)))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title={t('expiringSoonProducts')} icon={<CalendarClock size={18} className="text-[#8A5A06]" />}>
            {expiryAlerts.soon.length === 0 ? (
              <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
            ) : (
              <div className="space-y-2">
                {expiryAlerts.soon.slice(0, 6).map(({ product, info }) => (
                  <div key={product.id} className="flex items-center justify-between gap-2 rounded-xl bg-volt/10 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-steel-900">{product.name}</p>
                      <p className="text-[11px] text-steel-600">{format(new Date(product.expirationDate!), 'dd/MM/yyyy')}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-volt/40 bg-volt/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5A06]">
                      <CalendarClock size={12} />
                      {info.days === 0 ? t('expiresToday') : t('expiresInDays').replace('{n}', String(info.days))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* Charts */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={t('salesEvolution')} icon={<TrendingUp size={18} className="text-eco" />}>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#79C7F240" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#3D6488' }} />
              <YAxis tick={{ fontSize: 11, fill: '#3D6488' }} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip formatter={(v: number) => formatMoney(v)} contentStyle={{ borderRadius: 12, border: '1px solid #79C7F240' }} />
              <Line type="monotone" dataKey="sales" name={t('sales')} stroke="#0EA47A" strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title={t('comparison')} icon={<TrendingUp size={18} className="text-steel-500" />}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#79C7F240" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#3D6488' }} />
              <YAxis tick={{ fontSize: 11, fill: '#3D6488' }} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip formatter={(v: number) => formatMoney(v)} contentStyle={{ borderRadius: 12, border: '1px solid #79C7F240' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="sales" name={t('sales')} fill="#0EA47A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="purchases" name={t('purchase')} fill="#0C7BC4" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name={t('expenses')} fill="#E23D4E" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      {/* Debts & alerts */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title={t('stockAlerts')} icon={<AlertTriangle size={18} className="text-alert" />}>
          {lowStock.length === 0 ? (
            <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
          ) : (
            <div className="space-y-2">
              {lowStock.slice(0, 6).map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl bg-alert/5 px-3 py-2">
                  <span className="truncate text-sm font-medium text-steel-900">{p.name}</span>
                  <Badge tone="unpaid">{p.quantity} / {p.minQuantity}</Badge>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title={t('clientDebts')} icon={<Users size={18} className="text-steel-500" />}>
          {clientDebts.length === 0 ? (
            <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
          ) : (
            <div className="space-y-2">
              {clientDebts.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-xl bg-steel-50/40 px-3 py-2">
                  <span className="truncate text-sm font-medium text-steel-900">{c.name}</span>
                  <span className="text-mono text-sm font-bold text-alert">{formatMoney(c.totalDebt)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title={t('supplierDebts')} icon={<Truck size={18} className="text-steel-600" />}>
          {supplierDebts.length === 0 ? (
            <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
          ) : (
            <div className="space-y-2">
              {supplierDebts.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-xl bg-steel-50/40 px-3 py-2">
                  <span className="truncate text-sm font-medium text-steel-900">{s.name}</span>
                  <span className="text-mono text-sm font-bold text-alert">{formatMoney(s.totalDebt)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* Recent activity + top products */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title={t('recentSales')}>
          <div className="space-y-2">
            {recentSales.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl bg-steel-50/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-steel-900">{s.clientName}</p>
                  <p className="text-[11px] text-steel-600">{format(new Date(s.date), 'dd/MM/yyyy')}</p>
                </div>
                <span className="text-mono text-sm font-bold text-eco">{formatMoney(s.total)}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title={t('recentPurchases')}>
          <div className="space-y-2">
            {recentPurchases.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl bg-steel-50/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-steel-900">{p.supplierName}</p>
                  <p className="text-[11px] text-steel-600">{format(new Date(p.date), 'dd/MM/yyyy')}</p>
                </div>
                <span className="text-mono text-sm font-bold text-steel-500">{formatMoney(p.total)}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title={t('recentExpenses')}>
          <div className="space-y-2">
            {recentExpenses.map((e) => (
              <div key={e.id} className="flex items-center justify-between rounded-xl bg-steel-50/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-steel-900">{e.name}</p>
                  <p className="text-[11px] text-steel-600">{format(new Date(e.date), 'dd/MM/yyyy')}</p>
                </div>
                <span className="text-mono text-sm font-bold text-alert">{formatMoney(e.amount)}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Employees + top products donut */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title={t('workers')} icon={<Wrench size={18} className="text-volt" />} className="lg:col-span-1">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-eco/10 p-3 text-center">
              <p className="text-mono text-2xl font-bold text-eco">{activeWorkers}</p>
              <p className="text-xs text-steel-600">{t('activeWorkers')}</p>
            </div>
            <div className="rounded-xl bg-alert/10 p-3 text-center">
              <p className="text-mono text-2xl font-bold text-alert">{workers.length - activeWorkers}</p>
              <p className="text-xs text-steel-600">{t('inactive')}</p>
            </div>
            <div className="col-span-2 rounded-xl bg-volt/10 p-3 text-center">
              <p className="text-mono text-xl font-bold text-[#8A5A06]">{formatMoney(salaryDue)}</p>
              <p className="text-xs text-steel-600">{t('salariesToPay')}</p>
            </div>
          </div>
        </Panel>

        <Panel title={t('topProducts')} icon={<Refrigerator size={18} className="text-steel-500" />} className="lg:col-span-2">
          {top5.length === 0 ? (
            <p className="py-6 text-center text-sm text-steel-600">{t('noData')}</p>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <ResponsiveContainer width="100%" height={200} className="max-w-[240px]">
                <PieChart>
                  <Pie data={top5} dataKey="quantity" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={3}>
                    {top5.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatNumber(v)} contentStyle={{ borderRadius: 12, border: '1px solid #79C7F240' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2 self-stretch">
                {top5.map((p, i) => (
                  <div key={p.productId} className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    <span className="flex-1 truncate text-sm text-steel-900">{p.name}</span>
                    <span className="text-mono text-sm font-bold text-steel-600">{p.quantity}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>
      </div>
    </motion.div>
  )
}
