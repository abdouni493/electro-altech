import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { pageVariants } from '@/utils/animations'
import { useIsDesktop } from '@/utils/useMediaQuery'

/**
 * Application shell.
 *
 * The sidebar has two distinct behaviours and they are kept in two distinct
 * pieces of state, which is what makes the mobile drawer predictable:
 *
 * · desktop (≥ lg) — the sidebar is part of the layout and `collapsed` toggles
 *   between the full panel and the icon rail;
 * · mobile  (< lg) — the sidebar is off-canvas and `mobileOpen` slides it in
 *   over the page. It is toggled from the header button and closes on its own
 *   as soon as a module is opened.
 */
export const Layout = () => {
  const isDesktop = useIsDesktop()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  // Opening a module hides the drawer — on a phone it covers the page it just
  // navigated to.
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  // Growing past the breakpoint hands control back to the docked sidebar, so a
  // drawer left open must not stay latched.
  useEffect(() => {
    if (isDesktop) setMobileOpen(false)
  }, [isDesktop])

  // Escape closes the drawer, like every other overlay in the app.
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  return (
    <div className="flex h-dvh overflow-hidden bg-app-bg">
      <Sidebar
        isDesktop={isDesktop}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggle={() => setCollapsed((v) => !v)}
        onClose={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header onMenuClick={() => setMobileOpen((v) => !v)} sidebarOpen={mobileOpen} />
        <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
