import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { AlertTriangle, ArrowRight, X } from 'lucide-react'
import { ConfirmationContext, type ConfirmationRequest } from './confirmation-context'

type PendingConfirmation = { request: ConfirmationRequest; resolve: (accepted: boolean) => void }

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirmation | null>(null)
  const confirmButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const confirm = useCallback((request: ConfirmationRequest) =>
    new Promise<boolean>((resolve) => setPending({ request, resolve })), [])
  const finish = useCallback((accepted: boolean) => {
    if (!pending) return
    pending.resolve(accepted)
    setPending(null)
  }, [pending])
  const value = useMemo(() => ({ confirm }), [confirm])

  useEffect(() => {
    if (!pending) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    confirmButton.current?.focus()
    return () => {
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [pending])

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      finish(false)
      return
    }
    if (event.key !== 'Tab') return
    const first = closeButton.current
    const last = confirmButton.current
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  return (
    <ConfirmationContext.Provider value={value}>
      {children}
      {pending && (
        <div className="confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) finish(false) }}>
          <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description" onKeyDown={handleKeyDown}>
            <div className="confirm-heading">
              <span className={pending.request.tone === 'danger' ? 'confirm-icon confirm-icon-danger' : 'confirm-icon'}><AlertTriangle size={19} /></span>
              <button ref={closeButton} type="button" className="confirm-close" aria-label="Onay penceresini kapat" onClick={() => finish(false)}><X size={17} /></button>
            </div>
            <h2 id="confirm-title">{pending.request.title}</h2>
            <p id="confirm-description">{pending.request.description}</p>
            <dl className="confirm-details">
              <div><dt>Etkilenen kayıt</dt><dd>{pending.request.affectedRecord}</dd></div>
              {pending.request.currentState && <div><dt>Mevcut durum</dt><dd>{pending.request.currentState}</dd></div>}
              {pending.request.proposedState && <div className="confirm-proposed"><dt><ArrowRight size={13} /> Önerilen durum</dt><dd>{pending.request.proposedState}</dd></div>}
              <div className="confirm-consequence"><dt>İşlem sonucu</dt><dd>{pending.request.consequences}</dd></div>
            </dl>
            <div className="confirm-actions">
              <button ref={cancelButton} type="button" className="button button-secondary" onClick={() => finish(false)}>Vazgeç</button>
              <button ref={confirmButton} type="button" className={pending.request.tone === 'danger' ? 'button button-danger' : 'button button-primary'} onClick={() => finish(true)}>{pending.request.confirmLabel ?? 'Onayla'}</button>
            </div>
          </section>
        </div>
      )}
    </ConfirmationContext.Provider>
  )
}
