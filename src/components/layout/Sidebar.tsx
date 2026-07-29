import { motion, AnimatePresence } from 'framer-motion'
import { NavLink, useNavigate } from 'react-router-dom'
import { LogOut, WashingMachine, Zap, ChevronLeft, ChevronRight } from 'lucide-react'
import { NAV_ITEMS } from './navConfig'
import { useTranslation } from '@/i18n/useTranslation'
import { useAuthStore } from '@/store/useAuthStore'
import { moduleEnabled } from '@/utils/helpers'
import { clsx } from '@/utils/clsx'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export const Sidebar = ({ collapsed, onToggle }: SidebarProps) => {
  const { t, isRTL } = useTranslation()
  const navigate = useNavigate()
  const currentUser = useAuthStore((s) => s.currentUser)
  const logout = useAuthStore((s) => s.logout)

  const items = NAV_ITEMS.filter((item) => moduleEnabled(currentUser?.permissions, item.key))

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const CollapseIcon = collapsed ? (isRTL ? ChevronLeft : ChevronRight) : isRTL ? ChevronRight : ChevronLeft

  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 256 }}
      transition={{ type: 'spring', damping: 26, stiffness: 240 }}
      className="tech-sheen relative z-30 flex h-screen flex-col bg-app-sidebar shadow-panel-lg"
    >
      {/* Brand */}
      <div className="flex items-center gap-3 px-4 py-5">
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neon-shine bg-[length:200%_200%] text-white shadow-neon animate-gradient-shift">
          <WashingMachine size={22} />
          <span className="absolute -bottom-1 -end-1 flex h-5 w-5 items-center justify-center rounded-lg bg-volt-shine shadow-volt">
            <Zap size={11} className="text-steel-900" />
          </span>
        </div>
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="overflow-hidden"
            >
              <h1 className="text-display text-xl font-bold leading-none text-white">{t('appName')}</h1>
              <p className="mt-0.5 truncate text-[10px] text-steel-200/80">{t('appTagline')}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        aria-label="toggle sidebar"
        className="absolute -end-3 top-16 z-40 flex h-6 w-6 items-center justify-center rounded-full border border-steel-300/40 bg-steel-50 text-steel-900 shadow-panel transition hover:bg-white"
      >
        <CollapseIcon size={14} />
      </button>

      {/* Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 py-2">
        {items.map((item) => (
          <NavLink key={item.key} to={item.path} title={collapsed ? t(item.labelKey) : undefined}>
            {({ isActive }) => (
              <motion.div
                whileHover={{ x: isRTL ? -6 : 6 }}
                className={clsx(
                  'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
                  isActive
                    ? 'bg-white/15 shadow-panel-inset ring-1 ring-white/20 backdrop-blur-sm'
                    : 'hover:bg-white/10',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeBar"
                    className="absolute inset-y-1.5 start-0 w-1 rounded-full bg-gradient-to-b from-volt to-steel-300"
                  />
                )}
                {/* Module icon on its own tinted tile — reads like an appliance badge */}
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition"
                  style={{
                    backgroundColor: `${item.color}1F`,
                    color: item.color,
                    boxShadow: isActive ? `inset 0 0 0 1px ${item.color}66` : undefined,
                  }}
                >
                  <item.icon size={17} />
                </span>
                <AnimatePresence>
                  {!collapsed && (
                    <motion.span
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      className={clsx(
                        'truncate text-sm font-medium',
                        isActive ? 'text-white' : 'text-steel-50/90',
                      )}
                    >
                      {t(item.labelKey)}
                    </motion.span>
                  )}
                </AnimatePresence>
                {isActive && !collapsed && (
                  <motion.div layoutId="activeDot" className="ms-auto h-2 w-2 rounded-full bg-volt-light" />
                )}
              </motion.div>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="border-t border-white/10 p-3">
        <motion.button
          whileHover={{ x: isRTL ? -6 : 6 }}
          onClick={handleLogout}
          title={collapsed ? t('logout') : undefined}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-steel-50/90 transition hover:bg-alert/30"
        >
          <LogOut size={20} className="shrink-0 text-alert" />
          {!collapsed && <span className="text-sm font-medium">{t('logout')}</span>}
        </motion.button>
      </div>
    </motion.aside>
  )
}
