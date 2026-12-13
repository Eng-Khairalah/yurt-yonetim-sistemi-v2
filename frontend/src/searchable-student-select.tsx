import { useDeferredValue, useId, useState, type KeyboardEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { api } from './api'
import { LatinDigitInput } from './numeric-input'
import type { StudentLookup } from './types'

type Props = {
  value: string
  onChange: (value: string) => void
  required?: boolean
  placeholder?: string
  placement?: 'placed' | 'unplaced'
  onSelected?: (student: StudentLookup | null) => void
}

export function SearchableStudentSelect({ value, onChange, required = false, placeholder = 'Öğrenci adı veya numarası ara…', placement, onSelected }: Props) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [selected, setSelected] = useState<StudentLookup | null>(null)
  const deferredSearch = useDeferredValue(search)
  const result = useQuery({
    queryKey: ['student-options-search', deferredSearch, page, placement],
    queryFn: () => api.studentOptions(deferredSearch, page, 10, placement),
    enabled: open,
  })
  const items = result.data?.items ?? []
  const pageCount = Math.max(1, Math.ceil((result.data?.totalCount ?? 0) / 10))
  const chosen = selected?.studentId === Number(value) ? selected : null
  const inputValue = open || !value ? search : chosen ? `${chosen.studentNumber} · ${chosen.firstName} ${chosen.lastName}` : ''
  const listId = `student-search-results-${useId().replace(/:/g, '')}`

  function choose(student: StudentLookup) {
    setSelected(student)
    setSearch('')
    setOpen(false)
    setActiveIndex(-1)
    onChange(String(student.studentId))
    onSelected?.(student)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((current) => Math.min(items.length - 1, current + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((current) => Math.max(0, current - 1))
    } else if (event.key === 'Enter' && open && items[activeIndex]) {
      event.preventDefault()
      choose(items[activeIndex])
    } else if (event.key === 'Escape') {
      setOpen(false)
      setActiveIndex(-1)
    }
  }

  return <div className="student-combobox">
    <div className="student-combobox-input">
      <Search size={15} aria-hidden="true" />
      <LatinDigitInput
        role="combobox"
        aria-label="Öğrenci"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
        autoComplete="off"
        required={required && !value}
        value={inputValue}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setSearch(event.target.value)
          setPage(1)
          setActiveIndex(-1)
          setOpen(true)
          if (value) { onChange(''); onSelected?.(null) }
        }}
        onKeyDown={handleKeyDown}
      />
      {value ? <button type="button" aria-label="Öğrenci seçimini temizle" onClick={() => { setSelected(null); setSearch(''); setPage(1); onChange(''); onSelected?.(null) }}><X size={14} /></button> : <ChevronDown size={15} aria-hidden="true" />}
    </div>
    {open && <div className="student-combobox-popover">
      <ul id={listId} role="listbox" aria-label="Öğrenci sonuçları">
        {result.isPending ? <li className="student-option-state" role="presentation">Öğrenciler aranıyor…</li> : result.isError ? <li className="student-option-state" role="presentation">Öğrenci listesi yüklenemedi.</li> : items.length === 0 ? <li className="student-option-state" role="presentation">Eşleşen aktif öğrenci bulunamadı.</li> : items.map((student, index) => (
          <li
            id={`${listId}-option-${index}`}
            role="option"
            aria-selected={chosen?.studentId === student.studentId}
            className={`student-option ${activeIndex === index ? 'student-option-active' : ''}`}
            key={student.studentId}
            onMouseEnter={() => setActiveIndex(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(student)}
          >
            <strong>{student.firstName} {student.lastName}</strong>
            <span>{student.studentNumber}{student.roomNumber ? ` · Oda ${student.roomNumber}` : ''}{student.dormitoryName ? ` · ${student.dormitoryName}` : ''}</span>
          </li>
        ))}
      </ul>
      <div className="student-combobox-footer">
        <span>{result.data?.totalCount ?? 0} sonuç</span>
        <span className="pagination-actions">
          <button type="button" aria-label="Önceki öğrenci sayfası" disabled={page <= 1 || result.isPending} onClick={() => { setPage((current) => Math.max(1, current - 1)); setActiveIndex(-1) }}><ChevronLeft size={14} /></button>
          <span>{result.data?.totalCount ? page : 0} / {result.data?.totalCount ? pageCount : 0}</span>
          <button type="button" aria-label="Sonraki öğrenci sayfası" disabled={page >= pageCount || result.isPending} onClick={() => { setPage((current) => Math.min(pageCount, current + 1)); setActiveIndex(-1) }}><ChevronRight size={14} /></button>
        </span>
      </div>
    </div>}
  </div>
}
