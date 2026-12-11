import { useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { AlertCircle, Check, ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react'
import { ToastContext, type ToastContextValue, type ToastItem } from './toast-context'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const value = useMemo<ToastContextValue>(
    () => ({
      show(message, tone = 'success') {
        const id = Date.now() + Math.random()
        setItems((current) => [...current, { id, tone, message }])
        window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4200)
      },
    }),
    [],
  )
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="toast-stack">
        {items.map((item) => (
          <div className={`toast toast-${item.tone}`} key={item.id} role="status">
            {item.tone === 'success' ? <Check size={17} /> : <AlertCircle size={17} />}
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function PageTitle({ eyebrow, title, description, action }: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="page-title-row">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="page-title-action">{action}</div>}
    </div>
  )
}

export function Panel({ children, title, description, action, className = '' }: {
  children: ReactNode
  title?: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || description || action) && (
        <div className="panel-heading">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Button({ children, className = '', variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
}) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>
}

export function MetricCard({ label, value, note, icon, tone = 'indigo' }: {
  label: string
  value: ReactNode
  note?: string
  icon: ReactNode
  tone?: 'indigo' | 'teal' | 'amber' | 'blue'
}) {
  return (
    <article className="metric-card">
      <div className={`metric-icon tone-${tone}`}>{icon}</div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      {note && <div className="metric-note">{note}</div>}
    </article>
  )
}

export function StatusBadge({ value }: { value: string }) {
  const key = value.toLocaleLowerCase('en-US')
  const labels: Record<string, string> = {
    active: 'Aktif', inactive: 'Pasif', available: 'Müsait', departed: 'Ayrıldı', suspended: 'Donduruldu', open: 'Açık',
    pending: 'Bekliyor', approved: 'Onaylandı', rejected: 'Reddedildi', reversal: 'Ters kayıt', cancelled: 'İptal edildi',
    completed: 'Tamamlandı', paid: 'Ödendi', payment: 'Ödendi', partial: 'Kısmi', overdue: 'Gecikmiş',
    entry: 'Giriş', exit: 'Çıkış', operational: 'Kullanımda', maintenance: 'Bakımda',
    'outofservice': 'Hizmet dışı', onleave: 'İzinli',
  }
  const tone = ['active', 'approved', 'paid', 'entry', 'operational', 'completed'].includes(key)
    ? 'positive'
    : ['pending', 'partial', 'maintenance', 'onleave'].includes(key)
      ? 'warning'
      : ['rejected', 'reversal', 'cancelled', 'inactive', 'departed', 'suspended', 'overdue', 'exit', 'outofservice'].includes(key)
        ? 'negative'
        : 'neutral'
  return <span className={`badge badge-${tone}`}><span className="badge-dot" />{labels[key] ?? value}</span>
}

export function LoadingState({ label = 'Yükleniyor…' }: { label?: string }) {
  return <div className="state-box"><LoaderCircle className="spin" size={22} /><span>{label}</span></div>
}

export function ErrorState({ message }: { message: string }) {
  return <div className="state-box state-error"><AlertCircle size={20} /><span>{message}</span></div>
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><div className="empty-mark">Y</div><h3>{title}</h3><p>{description}</p></div>
}

export function TableFrame({ children, minWidth = 680 }: { children: ReactNode; minWidth?: number }) {
  return <div className="table-scroll"><table style={{ minWidth }}>{children}</table></div>
}

export function PaginationBar({ page, pageSize, totalCount, onPageChange, onPageSizeChange, label = 'Kayıt' }: {
  page: number
  pageSize: number
  totalCount: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  label?: string
}) {
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize))
  const start = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, totalCount)
  return <div className="pagination" aria-label={`${label} sayfalama`}>
    <span aria-live="polite">{start}–{end} / {totalCount} {label.toLocaleLowerCase('tr-TR')}</span>
    <label className="page-size">Sayfa başına
      <select aria-label="Sayfa başına kayıt" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
        {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
      </select>
    </label>
    <div className="pagination-actions">
      <button type="button" aria-label="Önceki sayfa" disabled={page <= 1 || totalCount === 0} onClick={() => onPageChange(Math.max(1, page - 1))}><ChevronLeft size={15} /></button>
      <span className="pagination-number">{totalCount === 0 ? 0 : page} / {pageCount}</span>
      <button type="button" aria-label="Sonraki sayfa" disabled={page >= pageCount || totalCount === 0} onClick={() => onPageChange(Math.min(pageCount, page + 1))}><ChevronRight size={15} /></button>
    </div>
  </div>
}

export function Field({ label, error, children, className = '' }: {
  label: string
  error?: string | undefined
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  )
}

export function PageError({ title = 'Bu sayfa bulunamadı', description = 'Adres değişmiş ya da erişiminiz olmayabilir.' }: {
  title?: string
  description?: string
}) {
  return <div className="page-error"><AlertCircle size={22} /><h1>{title}</h1><p>{description}</p><a className="button button-secondary" href="/dashboard">Panele dön</a></div>
}
