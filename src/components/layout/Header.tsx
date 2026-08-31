import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { Bell, ChevronRight, Globe, LogOut, AlertTriangle, CalendarClock, CalendarX, HandCoins, Menu } from 'lucide-react'
import { DemoBadge } from './DemoBadge'
import { useTranslation } from '@/i18n/useTranslation'
import { useAuthStore } from '@/store/useAuthStore'
import { useProductStore } from '@/store/useProductStore'
import { useSalesStore } from '@/store/useSalesStore'
import { NAV_ITEMS } from './navConfig'
import { initials, expiryInfo, formatMoney, type ExpiryInfo } from '@/utils/helpers'
import { installmentAlerts } from '@/utils/installments'
import type { Product } from '@/types'

interface HeaderProps {
  /**
   * Toggles the off-canvas sidebar — only reachable below the `lg` breakpoint.
   * A toggle rather than an open: a handle that can only ever open is stuck for
   * good the moment the drawer's state and what is on screen disagree.
   */
  onMenuClick: () => void
  sidebarOpen: boolean
}

export const Header = ({ onMenuClick, sidebarOpen }: HeaderProps) => {
  const { t, toggleLang, lang } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const currentUser = useAuthStore((s) => s.currentUser)
  const logout = useAuthStore((s) => s.logout)
  const products = useProductStore((s) => s.products)
  const sales = useSalesStore((s) => s.sales)
  const [notifOpen, setNotifOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const lowStock = useMemo(() => products.filter((p) => p.quantity <= p.minQuantity), [products])

  const expiring = useMemo(() => {
    const rows: { product: Product; info: ExpiryInfo }[] = []
    for (const p of products) {
      if (!p.hasExpiration || !p.expirationDate) continue
      const info = expiryInfo(p.expirationDate)
      if (info && info.status !== 'ok') rows.push({ product: p, info })
    }
    return rows.sort((a, b) => a.info.days - b.info.days)
  }, [products])

  /** Monthly instalments that are late, due today or due within 30 days. */
  const facility = useMemo(() => installmentAlerts(sales), [sales])
  const dueInstallments = useMemo(
    () => [...facility.overdue, ...facility.today, ...facility.soon],
    [facility],
  )

  const alertCount = lowStock.length + expiring.length + dueInstallments.length

  const current = NAV_ITEMS.find((i) => location.pathname.startsWith(i.path))
  const crumb = current ? t(current.labelKey) : ''

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-steel-300/20 bg-steel-25/80 px-3 py-3 backdrop-blur-md sm:gap-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        {/* Sidebar handle — the only way to reach the menu on a phone */}
        <button
          onClick={onMenuClick}
          aria-label={t('openMenu')}
          aria-expanded={sidebarOpen}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-steel-300/40 bg-white/70 text-steel-600 transition hover:bg-steel-50 lg:hidden"
        >
          <Menu size={18} />
        </button>

        {/* Breadcrumb — the root drops away when space is tight */}
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <Link
            to="/dashboard"
            className="hidden text-steel-600/70 hover:text-steel-500 sm:inline"
          >
            {t('appName')}
          </Link>
          {crumb && (
            <>
              <ChevronRight size={14} className="hidden text-steel-600/40 rtl:rotate-180 sm:inline" />
              <span className="truncate font-semibold text-steel-900">{crumb}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* No database behind this build — say so, and offer a reset. */}
        <DemoBadge />

        {/* Language */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={toggleLang}
          className="flex items-center gap-1.5 rounded-xl border border-steel-300/40 bg-white/70 px-3 py-2 text-xs font-semibold text-steel-600 transition hover:bg-steel-50"
        >
          <Globe size={16} />
          {lang === 'fr' ? 'FR' : 'ع'}
        </motion.button>

        {/* Notifications */}
        <div className="relative">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setNotifOpen((v) => !v)
              setMenuOpen(false)
            }}
            className="relative rounded-xl border border-steel-300/40 bg-white/70 p-2 text-steel-600 transition hover:bg-steel-50"
          >
            <Bell size={18} />
            {alertCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-alert px-1 text-[10px] font-bold text-white">
                {alertCount}
              </span>
            )}
          </motion.button>
          <AnimatePresence>
            {notifOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className="card-panel absolute end-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl p-3 shadow-panel-lg"
              >
                {alertCount === 0 ? (
                  <p className="px-1 py-3 text-center text-xs text-steel-600">{t('noData')}</p>
                ) : (
                  <div className="max-h-80 space-y-3 overflow-y-auto">
                    {/* Facility payment appointments — the most time-critical alerts */}
                    {dueInstallments.length > 0 && (
                      <div>
                        <p className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-steel-600">
                          {t('paymentAlerts')}
                        </p>
                        <div className="space-y-1">
                          {dueInstallments.slice(0, 8).map((row) => {
                            const late = row.state === 'overdue'
                            const today = row.state === 'today'
                            return (
                              <Link
                                key={row.installment.id}
                                to="/clients"
                                onClick={() => setNotifOpen(false)}
                                className="flex items-center gap-2 rounded-lg p-2 transition hover:bg-steel-50"
                              >
                                <HandCoins
                                  size={16}
                                  className={`shrink-0 ${late ? 'text-alert' : today ? 'text-[#8A5A06]' : 'text-steel-500'}`}
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-xs font-medium text-steel-900">
                                    {row.clientName}
                                  </span>
                                  <span className="text-mono block text-[10px] text-steel-600">
                                    {row.reference} · #{row.installment.number}
                                  </span>
                                </span>
                                <span className="shrink-0 text-end">
                                  <span
                                    className={`block text-xs font-bold ${late ? 'text-alert' : 'text-steel-900'}`}
                                  >
                                    {formatMoney(row.rest)}
                                  </span>
                                  <span
                                    className={`block text-[10px] font-semibold ${late ? 'text-alert' : today ? 'text-[#8A5A06]' : 'text-steel-600'}`}
                                  >
                                    {late
                                      ? t('overdueSinceDays').replace('{n}', String(Math.abs(row.days)))
                                      : today
                                        ? t('dueToday')
                                        : t('dueInDays').replace('{n}', String(row.days))}
                                  </span>
                                </span>
                              </Link>
                            )
                          })}
                        </div>
                      </div>
                    )}
                    {lowStock.length > 0 && (
                      <div>
                        <p className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-steel-600">{t('stockAlerts')}</p>
                        <div className="space-y-1">
                          {lowStock.map((p) => (
                            <Link
                              key={p.id}
                              to="/stock"
                              onClick={() => setNotifOpen(false)}
                              className="flex items-center gap-2 rounded-lg p-2 transition hover:bg-steel-50"
                            >
                              <AlertTriangle size={16} className="shrink-0 text-alert" />
                              <span className="flex-1 truncate text-xs font-medium text-steel-900">{p.name}</span>
                              <span className="text-xs font-bold text-alert">{p.quantity}/{p.minQuantity}</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                    {expiring.length > 0 && (
                      <div>
                        <p className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-steel-600">{t('expirationAlerts')}</p>
                        <div className="space-y-1">
                          {expiring.map(({ product, info }) => {
                            const isExpired = info.status === 'expired'
                            return (
                              <Link
                                key={product.id}
                                to="/stock"
                                onClick={() => setNotifOpen(false)}
                                className="flex items-center gap-2 rounded-lg p-2 transition hover:bg-steel-50"
                              >
                                {isExpired ? (
                                  <CalendarX size={16} className="shrink-0 text-alert" />
                                ) : (
                                  <CalendarClock size={16} className="shrink-0 text-[#8A5A06]" />
                                )}
                                <span className="flex-1 truncate text-xs font-medium text-steel-900">{product.name}</span>
                                <span className={`text-xs font-bold ${isExpired ? 'text-alert' : 'text-[#8A5A06]'}`}>
                                  {info.days === 0
                                    ? t('expiresToday')
                                    : isExpired
                                      ? t('expiredSinceDays').replace('{n}', String(Math.abs(info.days)))
                                      : t('expiresInDays').replace('{n}', String(info.days))}
                                </span>
                              </Link>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* User */}
        <div className="relative">
          <motion.button
            whileHover={{ scale: 1.02 }}
            onClick={() => {
              setMenuOpen((v) => !v)
              setNotifOpen(false)
            }}
            className="flex items-center gap-2 rounded-xl border border-steel-300/40 bg-white/70 p-1.5 transition hover:bg-steel-50 sm:pe-3"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-app-btn text-xs font-bold text-white">
              {initials(currentUser?.fullName ?? 'U')}
            </div>
            {/* Identity is the first thing to go when the bar gets narrow */}
            <div className="hidden max-w-[9rem] text-start sm:block">
              <p className="truncate text-xs font-bold leading-none text-steel-900">
                {currentUser?.fullName}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-steel-600">{currentUser?.role}</p>
            </div>
          </motion.button>
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className="card-panel absolute end-0 mt-2 w-48 rounded-2xl p-2 shadow-panel-lg"
              >
                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm text-steel-900 transition hover:bg-steel-50"
                >
                  {t('myAccount')}
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-alert transition hover:bg-alert/10"
                >
                  <LogOut size={15} />
                  {t('logout')}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}
