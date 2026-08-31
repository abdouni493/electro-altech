import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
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

/**
 * Guards the application routes.
 *
 * There is no session to fetch: the signed-in user is restored synchronously
 * from localStorage before the first render, so a refresh lands straight back
 * on the page the user was on.
 */
const RequireAuth = () => {
  const currentUser = useAuthStore((s) => s.currentUser)
  const location = useLocation()

  if (currentUser) return <Outlet />
  // Remember where the user was so the login page can send them back there.
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
}

/** Someone already signed in has no business on the login screen. */
const RedirectIfAuthed = () => {
  const currentUser = useAuthStore((s) => s.currentUser)
  return currentUser ? <Navigate to="/dashboard" replace /> : <Login />
}

export default function App() {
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
