import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Search, UserRound, X, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import { api } from './api'
import { LatinDigitInput } from './numeric-input'
import type { RoleCode } from './types'

export type CommandPage = { to: string; label: string; group: string; icon: LucideIcon }

type Props = {
  open: boolean
  onClose: () => void
  pages: CommandPage[]
  allowStudentSearch: boolean
  roles: RoleCode[]
}

type CommandResult = {
  key: string
  to: string
  label: string
  detail: string
  group: string
  icon: LucideIcon
}

export function CommandPalette({ open, onClose, pages, allowStudentSearch, roles }: Props) {
  const [search, setSearch] = useState('')
  const [serverSearch, setServerSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const navigate = useNavigate()
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputId = useId()
  const listId = useId()
  const query = search.trim()
  useEffect(() => {
    const timer = window.setTimeout(() => setServerSearch(query), 200)
    return () => window.clearTimeout(timer)
  }, [query])
  const studentResults = useQuery({
    queryKey: ['command-student-search', serverSearch, roles],
    queryFn: () => api.students(serverSearch, 1, 8),
    enabled: open && allowStudentSearch && query.length >= 2 && serverSearch === query,
    staleTime: 30_000,
    retry: false,
  })
  const results = useMemo<CommandResult[]>(() => {
    const lowered = query.toLocaleLowerCase('tr-TR')
    const pageMatches = pages
      .filter((page) => !lowered || `${page.label} ${page.group}`.toLocaleLowerCase('tr-TR').includes(lowered))
      .map((page) => ({ key: `page:${page.to}`, to: page.to, label: page.label, detail: page.group, group: 'Sayfalar', icon: page.icon }))
    const matchedStudents = serverSearch === query ? studentResults.data?.items ?? [] : []
    const studentMatches = matchedStudents.map((student) => ({
      key: `student:${student.studentId}`,
      to: `/students/${student.studentId}`,
      label: `${student.firstName} ${student.lastName}`,
      detail: `${student.studentNumber}${student.roomNumber ? ` · Oda ${student.roomNumber}` : ''}`,
      group: 'Öğrenciler',
      icon: UserRound,
    }))
    return [...pageMatches, ...studentMatches].slice(0, 16)
  }, [pages, query, serverSearch, studentResults.data?.items])

  useEffect(() => {
    if (open) dialogRef.current?.querySelector<HTMLInputElement>('input')?.focus()
  }, [open])

  if (!open) return null

  function choose(result: CommandResult | undefined) {
    if (!result) return
    close()
    navigate(result.to)
  }

  function close() {
    setSearch('')
    setActiveIndex(0)
    onClose()
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && results.length) {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % results.length)
    } else if (event.key === 'ArrowUp' && results.length) {
      event.preventDefault()
      setActiveIndex((index) => (index - 1 + results.length) % results.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(results[activeIndex])
    }
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') {
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('input:not(:disabled),button:not(:disabled)')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  return (
    <div className="command-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
      <div className="command-dialog" role="dialog" aria-modal="true" aria-labelledby={`${inputId}-title`} ref={dialogRef} onKeyDown={handleDialogKeyDown}>
        <h2 className="sr-only" id={`${inputId}-title`}>Hızlı arama ve gezinme</h2>
        <div className="command-search">
          <Search size={19} aria-hidden="true" />
          <LatinDigitInput
            id={inputId}
            role="combobox"
            aria-label="Sayfaları ve öğrencileri ara"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[activeIndex] ? `${listId}-option-${activeIndex}` : undefined}
            autoComplete="off"
            placeholder="Bir sayfa veya öğrenci ara…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setActiveIndex(0) }}
            onKeyDown={handleInputKeyDown}
          />
          <button type="button" aria-label="Aramayı kapat" onClick={close}><X size={17} /></button>
        </div>
        <div className="command-status" aria-live="polite">
          {query.length < 2 ? 'Sayfa seçin veya en az 2 harfle öğrenci arayın.' : allowStudentSearch && (serverSearch !== query || studentResults.isFetching) ? 'Öğrenciler aranıyor…' : studentResults.isError ? 'Öğrenci araması şu anda kullanılamıyor.' : ''}
        </div>
        <ul className="command-results" id={listId} role="listbox" aria-label="Arama sonuçları">
          {results.map((result, index) => {
            const Icon = result.icon
            return <li key={result.key} role="presentation">
              <button
                id={`${listId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={activeIndex === index}
                className={`command-option ${activeIndex === index ? 'active' : ''}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(result)}
              >
                <span className="command-option-icon"><Icon size={16} aria-hidden="true" /></span>
                <span className="command-option-copy"><strong>{result.label}</strong><small>{result.detail}</small></span>
                <span className="command-option-group">{result.group}</span>
                <ArrowRight size={15} className="command-option-arrow" aria-hidden="true" />
              </button>
            </li>
          })}
          {results.length === 0 && <li className="command-empty">Bu aramayla eşleşen sonuç bulunamadı.</li>}
        </ul>
        <div className="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd> gezin</span><span><kbd>Enter</kbd> aç</span><span><kbd>Esc</kbd> kapat</span></div>
      </div>
    </div>
  )
}
