import { Home, FileText, CreditCard, Menu } from 'lucide-react'
import { useApp } from '../context/AppContext'
import QuickAddMenu from './QuickAddMenu'

/* Shiriti poshtë — vetëm telefon/tablet: faqet kryesore, "+" në mes dhe menuja djathtas, afër gishtit */
export default function BottomNav() {
  const { page, navigate, sidebarOpen, setSidebarOpen } = useApp()
  const current = page.split(':')[0]
  const item = 'flex flex-col items-center justify-center gap-1 h-14 text-[11px] font-semibold transition-colors'
  const idle = 'text-gray-500 dark:text-gray-400'

  const PAYMENTS_GROUP = ['payments', 'stripe', 'paymentnames', 'settlement']
  const isActive = id => (id === 'payments' ? PAYMENTS_GROUP.includes(current) : current === id)
  const tab = (id, Icon, label) => (
    <button
      type="button"
      onClick={() => navigate(id)}
      aria-current={isActive(id) ? 'page' : undefined}
      className={`${item} ${isActive(id) ? 'text-blue-500 dark:text-accent' : idle}`}
    >
      <Icon size={21} />{label}
    </button>
  )

  return (
    // z-40 që menuja "+" të dalë mbi butonin e chat-it; kur hapet sidebar-i, bie poshtë hijes së tij
    <nav className={`lg:hidden fixed inset-x-0 bottom-0 ${sidebarOpen ? 'z-30' : 'z-40'} grid grid-cols-5 items-center px-1 pb-[env(safe-area-inset-bottom)] bg-white dark:bg-dk-side border-t border-gray-200 dark:border-white/5`}>
      {tab('dashboard', Home, 'Dashboard')}
      {tab('invoices', FileText, 'Faturat')}
      <QuickAddMenu bottom />
      {tab('payments', CreditCard, 'Pagesat')}
      <button type="button" onClick={() => setSidebarOpen(true)} className={`${item} ${idle}`} aria-label="Menuja">
        <Menu size={21} />Menuja
      </button>
    </nav>
  )
}
