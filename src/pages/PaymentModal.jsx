import { useState, useRef } from 'react'
import { CreditCard, ChevronLeft, ChevronRight, AlertCircle, Pencil, Copy, Check } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useFeatures } from '../features/useFeatures'
import { Modal, FormGroup } from '../components/UI'
import ReferentSelect from '../components/ReferentSelect'
import { depositedToOptions, trackingMethods } from '../data/mockData'
import { round2 } from '../utils/money'
import { checkInvoiceFresh } from '../utils/freshInvoiceCheck'
import { paymentBelongsToInvoice } from '../utils/invoicePayments'
import { applyFeeEdit } from '../utils/feeExpenses'

/* ── horizontal chip-slider per deposit accounts ── */
function SlideSelect({ value, onChange, options }) {
  const ref = useRef(null)
  const scroll = dir => ref.current && (ref.current.scrollLeft += dir * 160)

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => scroll(-1)}
        className="flex-shrink-0 w-7 h-7 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:bg-gray-50 hover:text-gray-600 transition-colors dark:border-gray-700 dark:text-gray-500 dark:hover:bg-gray-900/50 dark:hover:text-gray-300 dark:hidden"
      >
        <ChevronLeft size={14} />
      </button>

      <div
        ref={ref}
        className="flex gap-2 overflow-x-auto scroll-smooth flex-1"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {options.map(opt => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(value === opt ? '' : opt)}
            className={`flex-shrink-0 px-6 py-2 rounded-full dark:rounded-xl text-sm font-semibold border transition-all whitespace-nowrap min-w-[calc(50%-8px)] ${
              value === opt
                ? 'bg-blue-500 text-white border-blue-500 shadow-sm dark:bg-dk-high dark:border-white/30'
                : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300 hover:text-blue-500 dark:bg-dk-low dark:text-gray-400 dark:border-white/10 dark:hover:bg-dk-card dark:hover:text-gray-200'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => scroll(1)}
        className="flex-shrink-0 w-7 h-7 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:bg-gray-50 hover:text-gray-600 transition-colors dark:border-gray-700 dark:text-gray-500 dark:hover:bg-gray-900/50 dark:hover:text-gray-300 dark:hidden"
      >
        <ChevronRight size={14} />
      </button>
    </div>
  )
}

/* ── metoda e pagesës — pills ── */
function MethodPills({ value, onChange, modes }) {
  const icons = {
    'PayPal': '🅿️', 'Transfer Bankar': '🏦', 'Kesh': '💵',
    'Western Union': '🌐', 'Ria': '🔄', 'Money Gram': '💱',
    'Crypto': '₿', 'Stripe': '⚡',
  }
  return (
    <div className="flex flex-wrap gap-2">
      {modes.map(m => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
            value === m
              ? 'bg-blue-500 text-white border-blue-500 shadow-sm dark:bg-accent dark:border-accent'
              : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300 hover:text-blue-500 dark:bg-dk-card dark:text-gray-200 dark:border-white/10 dark:hover:bg-dk-high'
          }`}
        >
          <span>{icons[m] || '💳'}</span> {m}
        </button>
      ))}
    </div>
  )
}

/* ── main modal ── */
/* invoice  = pre-selected invoice (create mode from invoice row)  */
/* payment  = existing payment to edit (edit mode)                  */
export default function PaymentModal({ invoice, payment: editPayment, onClose, isFormPage }) {
  const {
    invoices, setInvoices,
    payments, setPayments, setExpenses,
    paymentModes,
    showToast, fmtRaw: fmt, logActivity,
  } = useApp()

  const { canUseDepositAccounts } = useFeatures()

  const isEdit = !!editPayment
  const today  = new Date().toISOString().slice(0, 10)

  /* In edit mode, find the invoice that this payment belongs to */
  const editInvoice    = isEdit ? invoices.find(i => i.id === editPayment.invoiceId) : null
  const displayInvoice = isEdit ? editInvoice : invoice   // shown in the blue header card

  /* Invoice dropdown (only used in create mode without a pre-selected invoice) */
  const [selectedInvId, setSelectedInvId] = useState(
    isEdit ? editPayment.invoiceId : (invoice?.id || '')
  )
  const selectedInv = displayInvoice || invoices.find(i => i.id === selectedInvId)

  /* Form state — pre-fill from editPayment in edit mode */
  // Borxhi i mbetur i faturës = totali − pagesat e regjistruara (njësoj si kontrolli te freshInvoiceCheck)
  const paidOf = inv => {
    const list = payments.filter(p => paymentBelongsToInvoice(p, inv))
    if (list.length) return round2(list.reduce((s, p) => s + Number(p.amount || 0), 0))
    return inv.status === 'paid' ? Number(inv.amount) || 0 : 0
  }
  const remainingOf = inv => Math.max(0, round2((Number(inv.amount) || 0) - paidOf(inv)))

  const [form, setForm] = useState(isEdit ? {
    amount:         String(editPayment.amount),
    date:           editPayment.date,
    method:         editPayment.method,
    depositAccount: editPayment.depositAccount || '',
    fee:            editPayment.fee > 0 ? String(editPayment.fee) : '',
    reference:      editPayment.reference || '',
    depositedTo:    editPayment.depositedTo || '',
    notes:          editPayment.notes || '',
    trackingNumber: editPayment.trackingNumber || '',
  } : {
    amount:         invoice ? remainingOf(invoice) : '',
    date:           today,
    method:         paymentModes[0],
    depositAccount: '',
    fee:            '',
    reference:      '',
    depositedTo:    '',
    notes:          '',
    trackingNumber: '',
  })

  const [err, setErr] = useState('')

  // Butoni "Kopjo" te shënimet: kopjon përmbledhjen e pagesës (pranuesi, metoda, nr. i tërheqjes, shuma, shënime)
  const [copied, setCopied] = useState(false)
  const copyDetails = async () => {
    const lines = [
      `Emri i pranusit: ${form.reference || ''}`,
      `Metoda e pageses: ${form.method || ''}`,
      ...(trackingMethods.includes(form.method) ? [`Nr. i terheqjes: ${form.trackingNumber || ''}`] : []),
      `Shuma: ${form.amount !== '' && form.amount != null ? fmt(Number(form.amount) || 0) : ''}`,
      `Shenime: ${form.notes || ''}`,
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      showToast('Të dhënat e pagesës u kopjuan ✓')
      setTimeout(() => setCopied(false), 1800)
    } catch {
      showToast("S'mund ta kopjoj — kopjoje dorazi.", 'error')
    }
  }
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const unpaidInvoices = invoices.filter(i => {
    // Shfaq faturat e paguara totalisht ose në pritje/pjesërisht
    return i.status !== 'paid' && i.status !== 'draft' && i.status !== 'void'
  })

  const save = async () => {
    if (!selectedInv)
      { setErr('Zgjidh faturën.'); return }
    if (!form.amount || isNaN(Number(form.amount)) || Number(form.amount) <= 0)
      { setErr('Shuma duhet të jetë numër pozitiv.'); return }

    // Deposit fields are required only if feature is enabled
    if (canUseDepositAccounts && !form.depositedTo)
      { setErr('Zgjidh te kush depozitohet.'); return }

    const fee = form.fee === '' ? 0 : round2(Number(form.fee))
    const amount = round2(Number(form.amount))
    const net = round2(amount - fee)

    if (isEdit) {
      /* ── UPDATE existing payment ── */
      onClose()
      setTimeout(() => {
        setPayments(prev => prev.map(p =>
          p.id === editPayment.id
            ? {
                ...p,
                amount,
                fee,
                net,
                date:           form.date,
                method:         form.method,
                depositAccount: form.depositAccount,
                reference:      form.reference,
                depositedTo:    form.depositedTo,
                notes:          form.notes,
                trackingNumber: form.trackingNumber,
              }
            : p
        ))
        // Sinkronizon shpenzimin e fee-së të kësaj pagese (përditëson / fshin / krijon sipas fee-së së re).
        // Prek VETËM shpenzimet — pagesa dhe fatura mbeten siç i ruan kodi ekzistues.
        setExpenses(prev => applyFeeEdit(prev, editPayment, { fee, date: form.date, method: form.method, depositedTo: form.depositedTo }))
        logActivity(`Përditësoi pagesën ${editPayment.id} — ${editPayment.customer} €${amount}`, 'Pagesat')
        showToast(`Pagesa u përditësua! Neto: ${fmt(net)} ✓`)
      }, 0)
      return
    }

    /* ── CREATE new payment ── */
    // Kontroll me gjendjen e fundit në Supabase: nëse një përdorues tjetër e ka
    // paguar tashmë faturën (pajisje tjetër), mos e regjistro për së dyti.
    const fresh = await checkInvoiceFresh(selectedInv.id, amount)
    if (!fresh.ok) {
      setInvoices(prev => prev.map(i => i.id === fresh.invoice.id ? { ...i, ...fresh.invoice } : i))
      setPayments(prev => {
        const have = new Set(prev.map(p => p.id))
        const missing = fresh.payments.filter(p => !have.has(p.id))
        return missing.length ? [...missing, ...prev] : prev
      })
      setErr(fresh.message)
      showToast(fresh.message, 'error')
      return
    }

    const payment = {
      id:             `PAY-${Date.now()}`,
      invoiceId:      selectedInv.id,
      customer:       selectedInv.customer,
      amount,
      fee,
      net,
      date:           form.date,
      method:         form.method,
      depositAccount: form.depositAccount,
      reference:      form.reference,
      depositedTo:    form.depositedTo,
      notes:          form.notes,
      trackingNumber: form.trackingNumber,
    }

    onClose()
    setTimeout(() => {
      setPayments(prev => [payment, ...prev])
      logActivity(`Regjistroi pagesën ${payment.id} — ${selectedInv.customer} €${amount}`, 'Pagesat')
      setInvoices(prev => prev.map(i => {
        if (i.id !== selectedInv.id) return i
        const newPaidAmount = round2((fresh.paidAmount ?? (i.paidAmount || 0)) + amount)
        const invoiceTotal = i.amount
        let status = 'pending'
        if (newPaidAmount >= invoiceTotal) status = 'paid'
        else if (newPaidAmount > 0) status = 'partial'
        const updates = { ...i, paidAmount: newPaidAmount, status }
        if (status === 'paid' && !i.paidDate) updates.paidDate = form.date
        return updates
      }))
      if (fee > 0) {
        setExpenses(prev => [{
          id:            `EXP-${Date.now() + 1}`,
          date:          form.date,
          type:          'Pagesa tjera',
          vendor:        form.method,
          reference:     `Fee transaksioni — ${form.method} (${selectedInv.id})`,
          paidBy:        form.depositedTo,
          recurring:     false,
          recurringFreq: '',
          amount:        fee,
          invoiceId:     selectedInv.id,
          paymentId:     payment.id,
        }, ...prev])
      }
      showToast(`Pagesa u regjistrua! Neto: ${fmt(net)} ✓`)
    }, 0)
  }

  return (
    <Modal
      className="inv-form"
      title={
        <span className="flex items-center gap-2">
          {isEdit
            ? <Pencil size={18} className="text-blue-500" />
            : <CreditCard size={18} className="text-emerald-500" />}
          {isEdit ? 'Ndrysho Pagesën' : 'Regjistro Pagesën'}
        </span>
      }
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-outline" onClick={onClose}>Anulo</button>
          <button
            className={`btn gap-2 text-white ${
              isEdit
                ? 'bg-blue-500 hover:bg-blue-600 dark:bg-accent dark:hover:bg-accent/90 dark:text-accent-on'
                : 'bg-emerald-600 hover:bg-emerald-700 dark:bg-[#10b981] dark:hover:bg-[#059669] dark:shadow-lg dark:shadow-emerald-950/40'
            }`}
            onClick={save}
          >
            {isEdit
              ? <><Pencil size={15} /> Ruaj ndryshimet</>
              : <><CreditCard size={15} /> Konfirmo Pagesën</>}
          </button>
        </>
      }
    >
      {err && (
        <div className="flex items-center gap-2 text-xs text-blue-500 bg-blue-50 border border-blue-100 dark:bg-[#93000a]/30 dark:border-transparent dark:text-[#ffb4ab] rounded-lg px-3 py-2 mb-4">
          <AlertCircle size={14} /> {err}
        </div>
      )}

      {/* Edit-mode info banner */}
      {isEdit && (
        <div className="flex items-center gap-2 text-xs text-blue-500 bg-blue-50 border border-blue-100 dark:bg-[#93000a]/30 dark:border-transparent dark:text-[#ffb4ab] rounded-lg px-3 py-2 mb-4">
          ✏️ Duke ndryshuar pagesën ekzistuese. Shënim: ndryshimi i fee nuk përditëson automatikisht shpenzimet e krijuara.
        </div>
      )}

      {/* Fatura */}
      {displayInvoice ? (
        <div className="flex items-center justify-between bg-blue-50 rounded-xl px-4 py-3 mb-4">
          <div>
            <p className="text-xs text-blue-400 font-semibold uppercase tracking-wide">Fatura</p>
            <p className="font-bold text-blue-600 text-sm mt-0.5">
              {displayInvoice.id} — {displayInvoice.customer}
            </p>
          </div>
          {!isEdit && paidOf(displayInvoice) > 0 ? (
            // Pagesë e pjesshme: tregohet borxhi i mbetur, jo totali
            <div className="text-right">
              <span className="font-bold text-blue-500 text-lg">{fmt(remainingOf(displayInvoice))}</span>
              <p className="text-[11px] text-blue-400 font-medium">mbetet nga {fmt(displayInvoice.amount)} (paguar {fmt(paidOf(displayInvoice))})</p>
            </div>
          ) : (
            <span className="font-bold text-blue-500 text-lg">{fmt(displayInvoice.amount)}</span>
          )}
        </div>
      ) : (
        <FormGroup label="Zgjidh faturën *">
          <select
            className="form-control"
            value={selectedInvId}
            onChange={e => {
              setSelectedInvId(e.target.value)
              const inv = invoices.find(i => i.id === e.target.value)
              if (inv) set('amount', remainingOf(inv))
            }}
          >
            <option value="">— Zgjidh faturën —</option>
            {unpaidInvoices.map(i => (
              <option key={i.id} value={i.id}>
                {i.id} · {i.customer} · {fmt(i.amount)}{i.status === 'partial' ? ` (mbetet ${fmt(remainingOf(i))})` : ''}
              </option>
            ))}
          </select>
        </FormGroup>
      )}

      {/* Shuma + Data */}
      <div className="grid grid-cols-2 gap-4">
        <FormGroup label="Shuma e paguar *">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm select-none dark:text-gray-500">€</span>
            <input
              className="form-control pl-7"
              type="number" min="0" step="0.01"
              value={form.amount}
              onChange={e => set('amount', e.target.value)}
              placeholder="0.00"
            />
          </div>
        </FormGroup>
        <FormGroup label="Data e pagesës">
          <input
            className="form-control"
            type="date"
            value={form.date}
            onChange={e => set('date', e.target.value)}
          />
        </FormGroup>
      </div>

      {/* Metoda e pagesës */}
      <FormGroup label="Metoda e pagesës">
        <MethodPills
          value={form.method}
          onChange={v => set('method', v)}
          modes={paymentModes}
        />
      </FormGroup>

      {/* Numri i tërheqjes — vetëm për metoda pa evidencë automatike (WU/Ria/MoneyGram) */}
      {trackingMethods.includes(form.method) && (
        <FormGroup label="Numri i tërheqjes (MTCN)">
          <input
            className="form-control font-mono"
            value={form.trackingNumber}
            onChange={e => set('trackingNumber', e.target.value)}
            placeholder="p.sh. 1234567890"
          />
          <p className="text-xs text-gray-400 mt-1 dark:text-gray-500">
            Opsionale — kështu e ke gati te "Barazimi" pa e kërkuar prapë
          </p>
        </FormGroup>
      )}

      {/* Fee + Referenca */}
      <div className="grid grid-cols-2 gap-4">
        <FormGroup label="Fee transaksioni (€)">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm select-none dark:text-gray-500">€</span>
            <input
              className="form-control pl-7"
              type="number" min="0" step="0.01"
              value={form.fee}
              onChange={e => set('fee', e.target.value)}
              placeholder="0.00"
            />
          </div>
          {form.fee > 0 && (
            <p className="text-xs text-amber-500 mt-1">
              {isEdit
                ? '⚠ Ndryshimi nuk përditëson shpenzimet ekzistuese'
                : '⚠ Do regjistrohet si shpenzim automatikisht'}
            </p>
          )}
        </FormGroup>
        <FormGroup label="Referenca (kush pranoi)">
          <ReferentSelect value={form.reference} onChange={v => set('reference', v)} />
        </FormGroup>
      </div>

      {/* Live net amount */}
      {form.amount > 0 && (
        <div className="grid grid-cols-3 gap-3 my-1 text-center">
          <div className="bg-gray-50 rounded-xl dark:rounded-2xl py-3 dark:bg-dk-card dark:border dark:border-white/10">
            <p className="text-xs text-gray-400 mb-1 dark:text-gray-500">Shuma</p>
            <p className="font-bold text-gray-700 dark:text-gray-200">{fmt(Number(form.amount) || 0)}</p>
          </div>
          <div className="bg-amber-50 rounded-xl dark:rounded-2xl py-3">
            <p className="text-xs text-gray-400 mb-1 dark:text-amber-600">Fee</p>
            <p className="font-bold text-amber-500">- {fmt(Number(form.fee) || 0)}</p>
          </div>
          <div className="bg-emerald-50 rounded-xl dark:rounded-2xl py-3">
            <p className="text-xs text-gray-400 mb-1 dark:text-emerald-600">Neto</p>
            <p className="font-bold text-emerald-600">
              {fmt((Number(form.amount) || 0) - (Number(form.fee) || 0))}
            </p>
          </div>
        </div>
      )}

      {/* Depozituar tek — slide select (cards) - Only for organizations with feature enabled */}
      {canUseDepositAccounts && (
        <FormGroup label="Depozituar tek *">
          <SlideSelect
            value={form.depositedTo}
            onChange={v => set('depositedTo', v)}
            options={depositedToOptions}
          />
          {form.depositedTo && (
            <p className="text-xs text-blue-500 mt-1.5 font-medium">✓ {form.depositedTo}</p>
          )}
        </FormGroup>
      )}

      {/* Shënime */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2.5">
          <label className="form-label !mb-0">Shënime (opsionale)</label>
          <button
            type="button"
            onClick={copyDetails}
            title="Kopjo të dhënat e pagesës (pranuesi, metoda, nr. i tërheqjes, shuma, shënime)"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-dk-card text-[11px] font-bold text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-dk-high transition-colors"
          >
            {copied ? <><Check size={12} className="text-emerald-500" /> U kopjua!</> : <><Copy size={12} /> Kopjo</>}
          </button>
        </div>
        <textarea
          className="form-control resize-none"
          rows={2}
          value={form.notes}
          onChange={e => set('notes', e.target.value)}
          placeholder="Çdo shënim shtesë..."
        />
      </div>
    </Modal>
  )
}
