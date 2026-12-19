import { AppProvider, useApp } from './context/AppContext'
import { TenantProvider, useTenant } from './context/TenantContext'
import { supabase } from './lib/supabase'
import RoleBasedRouter from './components/RoleBasedRouter'
import Login from './pages/Login'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import BottomNav from './components/BottomNav'
import { Toast, LoadingSkeleton } from './components/UI'
import { useEffect, useState, useRef, lazy, Suspense } from 'react'
import AutoNotificationService from './services/AutoNotificationService'
import BackupService from './services/BackupService'
import AIChatFloat from './components/AIChatFloat'
import AutoTranslate from './i18n/AutoTranslate'
import WithdrawalFollowUp from './components/WithdrawalFollowUp'

// Lazy load all pages to reduce initial bundle size
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Invoices = lazy(() => import('./pages/Invoices'))
const Customers = lazy(() => import('./pages/Customers'))
const ExpensesPage = lazy(() => import('./pages/Expenses'))
const Items = lazy(() => import('./pages/Items'))
const Payments = lazy(() => import('./pages/Payments'))
const Reports = lazy(() => import('./pages/Reports'))
const Settings = lazy(() => import('./pages/Settings'))
const Subscriptions = lazy(() => import('./pages/Subscriptions'))
const Suppliers = lazy(() => import('./pages/Suppliers'))
const UsersPage = lazy(() => import('./pages/Users'))
const Tasks = lazy(() => import('./pages/Tasks'))
const StripePage = lazy(() => import('./pages/Stripe'))
const HostsPage = lazy(() => import('./pages/Hosts'))
const PaymentNamesPage = lazy(() => import('./pages/PaymentNames'))
const SettlementPage = lazy(() => import('./pages/Settlement'))
const AIChat = lazy(() => import('./components/AIChat'))

const ORG_PAGES = {
  dashboard:              Dashboard,
  invoices:              Invoices,
  customers:             Customers,
  expenses:              ExpensesPage,
  items:                 Items,
  payments:              Payments,
  reports:               Reports,
  settings:              Settings,
  subscriptions:         Subscriptions,
  suppliers:             Suppliers,
  users:                 UsersPage,
  tasks:                 Tasks,
  stripe:                StripePage,
  hosts:                 HostsPage,
  paymentnames:          PaymentNamesPage,
  settlement:            SettlementPage,
  'ai-chat':             AIChat,
}

function OrgAppLayout() {
  const {
    page, navigate, loading, dbLoading, toast, setToast, modal, darkMode, showToast, setTasksAddOpen,
    invoices, customers, items, payments, expenses, users,
    vendors, transfers, activityLog, representatives, paymentModes, depositAccounts, organizations,
  } = useApp()

  // Parse nested routes like "invoices:create" or "invoices:INV-123:edit"
  const pageMatch = page.split(':')
  const basePage = pageMatch[0]
  const action = pageMatch[1] // 'create' or id
  const editId = pageMatch[2] // Only for edit routes

  const PageComponent = ORG_PAGES[basePage] || Dashboard

  // Shkurtoret te ikona e app-it (manifest "shortcuts" te vite.config.js): /?shortcut=invoice|expense|task.
  // Presim sa të ngarkohen të dhënat (dbLoading), që forma të mos hapet me lista bosh.
  const shortcutDone = useRef(false)
  useEffect(() => {
    if (dbLoading || shortcutDone.current) return
    shortcutDone.current = true
    const url = new URL(window.location)
    if (!url.searchParams.has('shortcut')) return
    const target = { invoice: 'invoices:create', expense: 'expenses:create', task: 'tasks' }[url.searchParams.get('shortcut')]
    url.searchParams.delete('shortcut')
    window.history.replaceState(window.history.state, '', url.toString())
    if (!target) return
    navigate(target)
    if (target === 'tasks') setTasksAddOpen(true)
  }, [dbLoading, navigate, setTasksAddOpen])

  // Ctrl+I → faturë e re, Ctrl+E → shpenzim i ri, Ctrl+T → detyrë e re, nga kudo në app
  // (Ctrl+T e marrin vetëm aplikacionet e instaluara; në një tab normal shfletuesi e hap tab të ri vetë)
  // (jo kur një formë fature/shpenzimi është tashmë e hapur — s'humbet çka po shkruhet)
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.repeat) return   // Cmd në Mac
      const key = e.key.toLowerCase()
      const target = { i: 'invoices:create', e: 'expenses:create', t: 'tasks' }[key]
      if (!target) return
      e.preventDefault()
      if (page.startsWith('invoices:') || page.startsWith('expenses:')) return
      navigate(target)
      if (key === 't') setTasksAddOpen(true)   // hap drejt dritaren "Detyrë e Re" (si butoni te menuja "+")
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [page, navigate, setTasksAddOpen])

  // Check for pending auto-notifications once per session (not on every state change)
  const notifChecked = useRef(false)
  useEffect(() => {
    if (notifChecked.current || invoices.length === 0) return
    notifChecked.current = true

    const savedAdvanceDays = localStorage.getItem('arestv_notif_advance_days')
    const advanceDays = savedAdvanceDays ? parseInt(savedAdvanceDays) : 7

    const pending = AutoNotificationService.getPendingNotifications(invoices, customers, advanceDays)

    if (pending.length > 0) {
      console.log(`📬 Found ${pending.length} pending subscription notifications`)
      const sentCount = AutoNotificationService.checkAndSendNotifications(invoices, customers, advanceDays)
      if (sentCount > 0) {
        showToast(`📱 ${sentCount} njoftim u dërgua nëpërmjet WhatsApp`, 'success')
      }
    }
  }, [invoices, customers, showToast])

  // Auto-backup every 3 hours (fixed schedule, not on every refresh)
  useEffect(() => {
    const BACKUP_INTERVAL_MS = 3 * 60 * 60 * 1000 // 3 hours
    const LAST_BACKUP_KEY = 'arestv_last_backup_time'
    const CHECK_INTERVAL_MS = 5 * 60 * 1000 // Check every 5 minutes

    // Function to check if it's time to backup and create if needed
    const checkAndCreateBackup = async () => {
      const lastBackupTime = localStorage.getItem(LAST_BACKUP_KEY)
      const now = Date.now()

      // If no backup exists or 3 hours have passed, create a backup
      if (!lastBackupTime || (now - parseInt(lastBackupTime)) >= BACKUP_INTERVAL_MS) {
        const appState = {
          invoices, customers, items, payments, expenses, users,
          vendors, transfers, activityLog, representatives, paymentModes, depositAccounts, organizations,
        }
        const result = await BackupService.createAutoBackup(appState)
        if (result.success) {
          localStorage.setItem(LAST_BACKUP_KEY, now.toString())
          console.log('✅ Auto-backup created successfully')
        } else {
          console.error('Auto-backup failed:', result.message)
        }
      }
    }

    // Check on app load
    checkAndCreateBackup()

    // Set up interval to check every 5 minutes if it's time to backup
    const backupCheckInterval = setInterval(checkAndCreateBackup, CHECK_INTERVAL_MS)

    // Cleanup interval on unmount
    return () => clearInterval(backupCheckInterval)
  }, [invoices, customers, items, payments, expenses, users, vendors, transfers, activityLog, representatives, paymentModes, depositAccounts, organizations])

  return (
    <div className={`app flex min-h-screen ${darkMode ? 'bg-dk-bg' : 'bg-gray-50'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        <Header />
        <main className={`flex-1 p-3 sm:p-5 md:p-6 pb-36 sm:pb-36 md:pb-36 lg:pb-24 overflow-y-auto ${darkMode ? 'bg-dk-bg' : 'bg-gray-50'}`}>
          {loading ? <LoadingSkeleton /> : (
            <Suspense fallback={<LoadingSkeleton />}>
              <PageComponent />
            </Suspense>
          )}
        </main>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget}>
          {modal}
        </div>
      )}

      <AIChatFloat />

      <BottomNav />
    </div>
  )
}

function AuthWrapper() {
  const { users, setCurrentUser, currentUser } = useApp()
  const { createSession, loading: tenantLoading } = useTenant()
  const [sessionLoading, setSessionLoading] = useState(true)

  // Check for existing Supabase session on mount
  useEffect(() => {
    const restoreSession = async () => {
      try {
        console.log('🔄 Checking for existing Supabase session...')

        // Get current session
        const { data: { session } } = await supabase.auth.getSession()

        if (session?.user) {
          console.log('✅ Session found, restoring user...')

          // Fetch user profile to get org_id
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('email', session.user.email)
            .single()

          // Enhance user object
          const enhancedUser = {
            ...session.user,
            username: session.user.email,
            name: session.user.user_metadata?.name || session.user.email.split('@')[0],
            orgId: profile?.org_id,
            role: profile?.role || 'user',
            isSuperAdmin: false,
            active: true
          }

          console.log('✅ User restored:', enhancedUser.email)
          setCurrentUser(enhancedUser)
          createSession(enhancedUser, enhancedUser.orgId)
        } else {
          console.log('ℹ️ No active session')
        }
      } catch (err) {
        console.error('❌ Session restore error:', err)
      } finally {
        setSessionLoading(false)
      }
    }

    restoreSession()
  }, [])

  if (tenantLoading || sessionLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-900">
      <div className="text-center text-white">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p>Duke u ngarku...</p>
      </div>
    </div>
  }

  if (!currentUser) {
    const handleLogin = (user) => {
      try {
        console.log('👤 handleLogin received user:', { id: user.id, email: user.email, orgId: user.orgId })

        // Set user in AppContext (user object has orgId from Login.jsx)
        setCurrentUser(user)

        // Create session in TenantContext with org_id
        createSession(user, user.orgId)

        console.log('✅ handleLogin complete')
      } catch (err) {
        console.error('❌ handleLogin error:', err)
      }
    }
    return <Login users={users} onLogin={handleLogin} />
  }

  // Route based on user role (super admin or regular user)
  return <RoleBasedRouter AppLayout={OrgAppLayout} />
}

export default function App() {
  return (
    <TenantProvider>
      <AppProvider>
        <AutoTranslate storageKey="arestv_company_data" />
        <WithdrawalFollowUp />
        <AuthWrapper />
      </AppProvider>
    </TenantProvider>
  )
}
