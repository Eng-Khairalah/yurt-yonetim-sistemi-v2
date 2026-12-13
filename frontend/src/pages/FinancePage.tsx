import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleDollarSign, CreditCard, Plus, ReceiptText, RotateCcw, Search } from 'lucide-react'
import { api } from '../api'
import { LatinDigitInput, NumericInput } from '../numeric-input'
import { useConfirmation } from '../useConfirmation'
import { Button, EmptyState, ErrorState, Field, LoadingState, MetricCard, PageTitle, PaginationBar, Panel, StatusBadge, TableFrame } from '../components'
import { useToast } from '../useToast'
import { date, money } from '../format'
import { LocalizedDateField } from '../localized-date-picker'
import { todayLocalDate } from '../date-utils'
import type { FeeBalance, PaymentRecord, Session } from '../types'
import { SearchableStudentSelect } from '../searchable-student-select'

export function FinancePage({ session }: { session: Session }) {
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [balancePage, setBalancePage] = useState(1)
  const [balancePageSize, setBalancePageSize] = useState(25)
  const [paymentSearch, setPaymentSearch] = useState('')
  const deferredPaymentSearch = useDeferredValue(paymentSearch)
  const [showFee, setShowFee] = useState(false)
  const [paymentFee, setPaymentFee] = useState<FeeBalance | null>(null)
  const [reversalPayment, setReversalPayment] = useState<PaymentRecord | null>(null)
  const [paymentPage, setPaymentPage] = useState(1)
  const [paymentPageSize, setPaymentPageSize] = useState(25)
  const queryClient = useQueryClient()
  const { show } = useToast()
  const confirm = useConfirmation()
  const isStudent = session.roles.includes('Student')
  const canManage = session.roles.some((role) => ['SystemAdministrator', 'DormitoryManager', 'AccountingStaff'].includes(role))
  const balances = useQuery({ queryKey: ['balances', isStudent ? session.studentId : 'all', deferredSearch, balancePage, balancePageSize], queryFn: () => api.balances(isStudent ? session.studentId ?? undefined : undefined, deferredSearch, balancePage, balancePageSize) })
  const payments = useQuery({ queryKey: ['payments', isStudent ? session.studentId : 'all', deferredPaymentSearch, paymentPage, paymentPageSize], queryFn: () => api.payments(isStudent ? session.studentId ?? undefined : undefined, deferredPaymentSearch, paymentPage, paymentPageSize) })
  const feeTypes = useQuery({ queryKey: ['fee-types'], queryFn: api.feeTypes, enabled: canManage })
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['balances'] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['student-history'] })
    void queryClient.invalidateQueries({ queryKey: ['payments'] })
  }
  const createFee = useMutation({
    mutationFn: (values: FeeValues) => api.createFee({ ...values, studentId: Number(values.studentId), feeTypeId: Number(values.feeTypeId), amount: Number(values.amount), periodStart: null, periodEnd: null }),
    onSuccess: () => { show('Ücret kaydı oluşturuldu.'); setShowFee(false); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  const recordPayment = useMutation({
    mutationFn: (values: PaymentValues) => api.recordPayment({ ...values, studentFeeId: Number(values.studentFeeId), amount: Number(values.amount) }),
    onSuccess: () => { show('Ödeme kaydedildi. Makbuz numarası ödeme defterine işlendi.'); setPaymentFee(null); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  const reversePayment = useMutation({
    mutationFn: (values: { paymentId: number; receiptNumber: string; reason: string }) => api.reversePayment(values.paymentId, { receiptNumber: values.receiptNumber, reason: values.reason }),
    onSuccess: () => { show('Ters kayıt oluşturuldu; ödeme geçmişi korundu.'); setReversalPayment(null); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  return (
    <>
      <PageTitle eyebrow="MUHASEBE VE TAHSİLAT" title={isStudent ? 'Ücretlerim' : 'Ücret ve ödemeler'} description={isStudent ? 'Ücret bakiyelerinizi ve ödeme durumunuzu görüntüleyin.' : 'Ücretleri tanımlayın, tahsilatları kaydedin ve açık bakiyeleri izleyin.'}
        action={canManage ? <Button onClick={() => setShowFee((value) => !value)}><Plus size={15} /> Yeni ücret</Button> : undefined} />
      {balances.isError && <ErrorState message={balances.error.message} />}
      <div className="metric-grid finance-metrics">
        <MetricCard label={isStudent ? 'Ücret toplamı' : 'Toplam tahakkuk'} value={money(balances.data?.totalFees ?? 0)} note="Arama ölçütüne uyan tüm kayıtlar" icon={<ReceiptText />} />
        <MetricCard label="Tahsil edilen" value={money(balances.data?.totalPaid ?? 0)} note="Eşleşen ücret kayıtlarına göre" icon={<CreditCard />} tone="teal" />
        <MetricCard label={isStudent ? 'Açık bakiyeniz' : 'Açık bakiye'} value={money(balances.data?.totalBalance ?? 0)} note="Eşleşen ödenmemiş tutar" icon={<CircleDollarSign />} tone="amber" />
        <MetricCard label="Ücret kaydı" value={balances.data?.totalCount ?? 0} note="Arama sonucundaki kayıt sayısı" icon={<ReceiptText />} tone="blue" />
      </div>
      {showFee && canManage && <FeeForm types={feeTypes.data ?? []} busy={createFee.isPending} onSubmit={(values) => createFee.mutate(values)} onCancel={() => setShowFee(false)} />}
      {paymentFee && canManage && <PaymentForm fee={paymentFee} busy={recordPayment.isPending} onSubmit={(values) => recordPayment.mutate(values)} onCancel={() => setPaymentFee(null)} />}
      {reversalPayment && canManage && <ReversalForm payment={reversalPayment} busy={reversePayment.isPending} onCancel={() => setReversalPayment(null)} onSubmit={(values) => {
        void confirm({ title: 'Ödeme ters kaydı oluşturulsun mu?', description: 'Düzeltme için yeni bir ters kayıt hazırlanacak; önceki tahsilat değiştirilmez.', affectedRecord: 'Makbuz ' + reversalPayment.receiptNumber, currentState: money(reversalPayment.amount) + ' tutarında kayıtlı ödeme', proposedState: 'Yeni ters kayıt oluşturulacak', consequences: 'Önceki ödeme geçmişte korunur; açık bakiye yeniden hesaplanır.', tone: 'danger' }).then((accepted) => { if (accepted) reversePayment.mutate({ paymentId: reversalPayment.paymentId, ...values }) })
      }} />}
      <Panel className="section-gap" title="Ücret bakiyeleri" description="Öğrenci ve vade bazında tahakkuk, tahsilat ve kalan tutar">
        <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={search} onChange={(event) => { setSearch(event.target.value); setBalancePage(1) }} placeholder="Öğrenci veya ücret ara…" aria-label="Ücret bakiyesi ara" /></div>{balances.data && <span className="muted-count">{balances.data.totalCount} kayıt</span>}</div>
        {balances.isPending ? <LoadingState /> : !balances.data?.items.length ? <EmptyState title="Ücret kaydı yok" description="Eşleşen ücret veya bakiye kaydı bulunamadı." /> : (
          <>
          <TableFrame minWidth={920}><thead><tr><th>Öğrenci</th><th>Ücret</th><th>Vade</th><th>Tutar</th><th>Tahsilat</th><th>Bakiye</th><th>Durum</th>{canManage && <th />}</tr></thead><tbody>
            {balances.data.items.map((item) => <tr key={item.studentFeeId}>
              <td><Link className="table-link" to={`/students/${item.studentId}`}><span className="cell-primary">{item.firstName} {item.lastName}</span><span className="cell-secondary">{item.studentNumber}</span></Link></td>
              <td><span className="cell-primary">{item.feeType}</span><span className="cell-secondary">{item.description}</span></td>
              <td>{date(item.dueDate)}</td><td>{money(item.amount)}</td><td>{money(item.amountPaid)}</td><td><strong className={item.balance > 0 ? 'amount-open' : 'amount-settled'}>{money(Math.max(0, item.balance))}</strong></td><td><StatusBadge value={item.balanceStatus} /></td>
              {canManage && <td>{item.balance > 0 && <Button className="button-small" variant="secondary" onClick={() => setPaymentFee(item)}><CreditCard size={13} /> Ödeme al</Button>}</td>}
            </tr>)}
          </tbody></TableFrame>
          <PaginationBar page={balancePage} pageSize={balancePageSize} totalCount={balances.data.totalCount} onPageChange={setBalancePage} onPageSizeChange={(size) => { setBalancePageSize(size); setBalancePage(1) }} label="ücret kaydı" />
          </>
        )}
      </Panel>
      <Panel className="section-gap" title="Ödeme defteri" description="Tahsilatlar ve ters kayıtlar. Düzeltmeler yeni bir kayıt ekler; kaynak ödeme değiştirilmez.">
        <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={paymentSearch} onChange={(event) => { setPaymentSearch(event.target.value); setPaymentPage(1) }} placeholder="Öğrenci, makbuz veya ücret ara…" aria-label="Ödeme hareketlerinde ara" /></div>{payments.data && <span className="muted-count">{payments.data.totalCount} hareket</span>}</div>
        {payments.isPending ? <LoadingState /> : payments.isError ? <ErrorState message={payments.error.message} /> : !payments.data.items.length ? <EmptyState title="Ödeme hareketi yok" description={paymentSearch ? 'Aramanıza uygun ödeme hareketi yok.' : 'Kaydedilen tahsilatlar ve ters kayıtlar burada listelenir.'} /> : <>
        <TableFrame minWidth={1050}><thead><tr><th>Tarih</th><th>Öğrenci</th><th>Makbuz</th><th>Ücret</th><th>Yöntem</th><th>Tutar</th><th>Tür</th>{canManage && <th>İşlem</th>}</tr></thead><tbody>{payments.data.items.map((item) => <tr key={item.paymentId}>
          <td>{date(item.paidAtUtc)}</td><td><Link className="table-link" to={`/students/${item.studentId}`}><span className="cell-primary">{item.studentName}</span><span className="cell-secondary">{item.studentNumber}</span></Link></td>
          <td>{item.receiptNumber}{item.reversesPaymentId && <span className="cell-secondary">Ödeme #{item.reversesPaymentId}</span>}</td><td>{item.description}</td><td>{paymentMethod(item.paymentMethod)}</td><td>{money(item.paymentKind === 'Reversal' ? -item.amount : item.amount)}</td><td><StatusBadge value={item.paymentKind} /></td>
          {canManage && <td>{item.paymentKind === 'Payment' && !item.isReversed ? <Button className="button-small" variant="danger" onClick={() => setReversalPayment(item)}><RotateCcw size={13} /> Ters kayıt</Button> : item.isReversed ? <span className="cell-secondary">Ters kayıt işlendi</span> : '—'}</td>}
        </tr>)}</tbody></TableFrame>
        <PaginationBar page={paymentPage} pageSize={paymentPageSize} totalCount={payments.data.totalCount} onPageChange={setPaymentPage} onPageSizeChange={(size) => { setPaymentPageSize(size); setPaymentPage(1) }} label="ödeme hareketi" />
        </>}
      </Panel>
    </>
  )
}

type FeeValues = { studentId: string; feeTypeId: string; description: string; amount: string; dueDate: string }
type PaymentValues = { studentFeeId: string; amount: string; paymentMethod: string; receiptNumber: string; note: string }

function FeeForm({ types, busy, onSubmit, onCancel }: { types: { feeTypeId: number; nameTr: string }[]; busy: boolean; onSubmit: (values: FeeValues) => void; onCancel: () => void }) {
  const [values, setValues] = useState<FeeValues>({ studentId: '', feeTypeId: '', description: '', amount: '', dueDate: todayLocalDate() })
  return <Panel className="section-gap" title="Yeni ücret tanımla" description="Öğrenci, ücret türü, tutar ve son ödeme tarihi belirleyin.">
    <form className="form-grid" onSubmit={(event) => { event.preventDefault(); onSubmit(values) }}>
      <Field label="Öğrenci"><SearchableStudentSelect value={values.studentId} onChange={(studentId) => setValues({ ...values, studentId })} required /></Field>
      <Field label="Ücret türü"><select required value={values.feeTypeId} onChange={(event) => setValues({ ...values, feeTypeId: event.target.value })}><option value="">Tür seçin</option>{types.map((type) => <option key={type.feeTypeId} value={type.feeTypeId}>{type.nameTr}</option>)}</select></Field>
      <Field label="Açıklama"><input required maxLength={240} value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} placeholder="Örn. Eylül 2026 yurt ücreti" /></Field>
      <Field label="Tutar (₺)"><NumericInput min={0.01} max={9_999_999_999.99} step={0.01} value={values.amount} onValueChange={(amount) => setValues({ ...values, amount })} /></Field>
      <LocalizedDateField label="Son ödeme tarihi" required value={values.dueDate} onChange={(value) => setValues({ ...values, dueDate: value })} />
      <div className="form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Vazgeç</Button><Button disabled={busy || !types.length || !values.studentId}>{busy ? 'Kaydediliyor…' : 'Ücreti kaydet'}</Button></div>
    </form>
  </Panel>
}

function PaymentForm({ fee, busy, onSubmit, onCancel }: { fee: FeeBalance; busy: boolean; onSubmit: (values: PaymentValues) => void; onCancel: () => void }) {
  const [values, setValues] = useState<PaymentValues>({ studentFeeId: String(fee.studentFeeId), amount: String(Math.max(0, fee.balance).toFixed(2)), paymentMethod: 'BankTransfer', receiptNumber: '', note: '' })
  return <Panel className="section-gap" title="Tahsilat kaydet" description={`${fee.firstName} ${fee.lastName} · ${fee.description} · Kalan ${money(fee.balance)}`}>
    <form className="form-grid" onSubmit={(event) => { event.preventDefault(); onSubmit(values) }}>
      <Field label="Ödeme tutarı (₺)"><NumericInput min={0.01} max={fee.balance} step={0.01} value={values.amount} onValueChange={(amount) => setValues({ ...values, amount })} /></Field>
      <Field label="Ödeme yöntemi"><select value={values.paymentMethod} onChange={(event) => setValues({ ...values, paymentMethod: event.target.value })}><option value="BankTransfer">Banka transferi</option><option value="Cash">Nakit</option><option value="Card">Kart</option><option value="Other">Diğer</option></select></Field>
      <Field label="Makbuz numarası"><LatinDigitInput required maxLength={40} value={values.receiptNumber} onChange={(event) => setValues({ ...values, receiptNumber: event.target.value })} /></Field>
      <Field label="Not (isteğe bağlı)"><input maxLength={240} value={values.note} onChange={(event) => setValues({ ...values, note: event.target.value })} /></Field>
      <div className="form-actions span-two"><Button type="button" variant="secondary" onClick={onCancel}>Vazgeç</Button><Button disabled={busy || Number(values.amount) > fee.balance}>{busy ? 'Kaydediliyor…' : 'Ödemeyi kaydet'}</Button></div>
    </form>
  </Panel>
}

type ReversalValues = { receiptNumber: string; reason: string }
function ReversalForm({ payment, busy, onSubmit, onCancel }: { payment: PaymentRecord; busy: boolean; onSubmit: (values: ReversalValues) => void; onCancel: () => void }) {
  const [values, setValues] = useState<ReversalValues>({ receiptNumber: '', reason: '' })
  return <Panel className="section-gap" title="Ödeme düzeltmesi" description={`${payment.studentName} · ${payment.receiptNumber} · ${money(payment.amount)}. Ters kayıt aynı tutar üzerinden oluşturulur.`}>
    <form className="form-grid" onSubmit={(event) => { event.preventDefault(); onSubmit(values) }}>
      <Field label="Yeni ters kayıt makbuzu"><LatinDigitInput required maxLength={40} value={values.receiptNumber} onChange={(event) => setValues({ ...values, receiptNumber: event.target.value })} /></Field>
      <Field label="Düzeltme nedeni"><input required minLength={2} maxLength={240} value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} /></Field>
      <div className="form-actions span-two"><Button type="button" variant="secondary" onClick={onCancel}>Vazgeç</Button><Button variant="danger" disabled={busy || !values.receiptNumber.trim() || values.reason.trim().length < 2}>{busy ? 'İşleniyor…' : 'Ters kaydı oluştur'}</Button></div>
    </form>
  </Panel>
}

function paymentMethod(value: string) {
  const labels: Record<string, string> = { Cash: 'Nakit', BankTransfer: 'Banka transferi', Card: 'Kart', Other: 'Diğer' }
  return labels[value] ?? value
}
