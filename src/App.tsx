import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { Loader2, WashingMachine } from 'lucide-react'
import { Layout } from '@/components/layout/Layout'
import { useAuthStore } from '@/store/useAuthStore'
import { Login } from '@/pages/Login'
import { Dashboard } from '@/pages/Dashboard'
import { StockPage } from '@/pages/Stock/StockPage'
import { PurchasePage } from '@/pages/Purchase/PurchasePage'
import { POSPage } from '@/pages/POS/POSPage'
import { SalesPage } from '@/pages/Sales/SalesPage'
import { ClientsPage } from '@/pages/Clients/ClientsPage'
import { SuppliersPage } from '@/pages/Suppliers/SuppliersPage'
import { WorkersPage } from '@/pages/Workers/WorkersPage'
import { ExpensesPage } from '@/pages/Expenses/ExpensesPage'
import { CaissePage } from '@/pages/Caisse/CaissePage'
import { ReportsPage } from '@/pages/Reports/ReportsPage'
import { SettingsPage } from '@/pages/Settings/SettingsPage'
import { useProductStore } from '@/store/useProductStore'
import { useClientStore } from '@/store/useClientStore'
import { useSupplierStore } from '@/store/useSupplierStore'
import { usePurchaseStore } from '@/store/usePurchaseStore'
import { useSalesStore } from '@/store/useSalesStore'
import { useWorkerStore } from '@/store/useWorkerStore'
import { useExpenseStore } from '@/store/useExpenseStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useCaisseStore } from '@/store/useCaisseStore'
import { flush } from '@/utils/sync'
import { useTranslation } from '@/i18n/useTranslation'

/** Shown while the Supabase session is being restored, before routing decides. */
const Splash = () => {
  const { t } = useTranslation()
  return (
    <div className="tech-sheen flex min-h-screen flex-col items-center justify-center gap-4 bg-app-sidebar">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-neon-shine bg-[length:200%_200%] text-white shadow-neon animate-gradient-shift">
        <WashingMachine size={32} />
      </div>
      <p className="flex items-center gap-2 text-sm text-white/70">
        <Loader2 size={15} className="animate-spin" />
        {t('restoringSession')}
      </p>
    </div>
  )
}

/**
 * Guards the application routes.
 *
 * A refresh must land back on the page the user was on, so nothing is decided
 * while the session lookup is still in flight: redirecting on an unknown
 * session is what used to bounce every reload to the login screen.
 */
const RequireAuth = () => {
  const currentUser = useAuthStore((s) => s.currentUser)
  const authReady = useAuthStore((s) => s.authReady)
  const location = useLocation()

  if (currentUser) return <Outlet />
  if (!authReady) return <Splash />
  // Remember where the user was so the login page can send them back there.
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
}

/** Someone already signed in has no business on the login screen. */
const RedirectIfAuthed = () => {
  const currentUser = useAuthStore((s) => s.currentUser)
  return currentUser ? <Navigate to="/dashboard" replace /> : <Login />
}

export default function App() {
  const userId = useAuthStore((s) => s.currentUser?.id)
  const authReady = useAuthStore((s) => s.authReady)
  const online = useAuthStore((s) => s.online)

  // Restore any live Supabase session first (survives an app restart).
  useEffect(() => {
    void useAuthStore.getState().restoreSession()
  }, [])

  // Pull the shop's data once a user is signed in AND a session is available —
  // row-level security answers an unauthenticated query with an empty list, so
  // reading without one would just report "no data".
  useEffect(() => {
    if (!authReady || !userId || !online) return
    let cancelled = false

    void (async () => {
      // Anything created while the connection was down goes up first, so the
      // read that follows cannot come back without it.
      await flush()
      if (cancelled) return
      await Promise.all([
        useProductStore.getState().loadFromServer?.(),
        useClientStore.getState().loadFromServer?.(),
        useSupplierStore.getState().loadFromServer?.(),
        usePurchaseStore.getState().loadFromServer?.(),
        useSalesStore.getState().loadFromServer?.(),
        useWorkerStore.getState().loadFromServer?.(),
        useExpenseStore.getState().loadFromServer?.(),
        useSettingsStore.getState().loadFromServer?.(),
        useCaisseStore.getState().loadFromServer?.(),
      ])
    })()

    return () => {
      cancelled = true
    }
  }, [authReady, userId, online])

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'linear-gradient(145deg, #FFFFFF 0%, #F7FBFE 100%)',
            color: '#0D1B2A',
            border: '1px solid rgba(121, 199, 242, 0.35)',
            boxShadow: '0 8px 30px rgba(10, 27, 46, 0.18)',
            fontWeight: 500,
          },
          success: { iconTheme: { primary: '#0EA47A', secondary: '#fff' } },
          error: { iconTheme: { primary: '#E23D4E', secondary: '#fff' } },
        }}
      />
      <Routes>
        <Route path="/login" element={<RedirectIfAuthed />} />
        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/stock" element={<StockPage />} />
            <Route path="/purchase" element={<PurchasePage />} />
            <Route path="/pos" element={<POSPage />} />
            <Route path="/sales" element={<SalesPage />} />
            <Route path="/clients" element={<ClientsPage />} />
            <Route path="/suppliers" element={<SuppliersPage />} />
            <Route path="/workers" element={<WorkersPage />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/caisse" element={<CaissePage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
