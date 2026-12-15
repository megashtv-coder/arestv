import { CreditCard, Scale, Link2, UserCheck } from 'lucide-react'
import { useApp } from '../context/AppContext'

/* ══════════════════════════════════════════════════════════
   Nën-tabet e menusë "Pagesat" — Stripe, Barazimi (WU/Ria/MG) dhe
   Emrat për Pagesa jetojnë si faqe brenda kësaj menuje, jo si zëra
   të veçantë në sidebar. Secila faqe e vet (Payments/Settlement/
   Stripe/PaymentNames) e rendit këtë komponent lart.
══════════════════════════════════════════════════════════ */
const TABS = [
  { id: 'payments',     label: 'Pagesat',            icon: CreditCard },
  { id: 'stripe',       label: 'Link Pagese',         icon: Link2 },
  { id: 'paymentnames', label: 'Emrat për Pagesa',    icon: UserCheck },
  { id: 'settlement',   label: 'Barazim me Referent', icon: Scale },
]

export default function PaymentsSubTabs() {
  const { page, navigate } = useApp()

  return (
    <div className="flex gap-1 bg-gray-200/60 dark:bg-dk-low dark:border dark:border-white/[0.07] rounded-2xl dark:rounded-xl p-1 overflow-x-auto w-full sm:w-fit max-w-full">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => navigate(id)}
          className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            page === id
              ? 'bg-white dark:bg-dk-high text-gray-900 dark:text-white shadow-sm dark:border dark:border-white/[0.07]'
              : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 dark:hover:bg-dk-card'
          }`}
        >
          <Icon size={14} className={page === id ? 'text-blue-500 dark:text-accent' : 'text-gray-400 dark:text-gray-500'} />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  )
}
