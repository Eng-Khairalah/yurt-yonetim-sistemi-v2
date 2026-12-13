import { useDeferredValue, useId, useState, type KeyboardEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BedDouble, ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { api } from './api'
import { LatinDigitInput } from './numeric-input'
import type { AvailableBed } from './types'

type Props = {
  value: string
  onChange: (value: string) => void
  onSelected?: (bed: AvailableBed | null) => void
  required?: boolean
  ariaLabel?: string
}

export function SearchableBedSelect({ value, onChange, onSelected, required = false, ariaLabel = 'Yatak' }: Props) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [selected, setSelected] = useState<AvailableBed | null>(null)
  const deferredSearch = useDeferredValue(search)
  const result = useQuery({
    queryKey: ['available-beds-search', deferredSearch, page],
    queryFn: () => api.availableBeds(deferredSearch, page, 10),
    enabled: open,
  })
  const items = result.data?.items ?? []
  const pageCount = Math.max(1, Math.ceil((result.data?.totalCount ?? 0) / 10))
  const chosen = selected?.bedId === Number(value) ? selected : null
  const inputValue = open || !value ? search : chosen ? bedLabel(chosen) : ''
  const listId = `available-bed-search-results-${useId().replace(/:/g, '')}`

  function choose(bed: AvailableBed) {
    setSelected(bed)
    setSearch('')
    setOpen(false)
    setActiveIndex(-1)
    onChange(String(bed.bedId))
    onSelected?.(bed)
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
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
        autoComplete="off"
        required={required && !value}
        value={inputValue}
        placeholder="Yurt, oda veya yatak ara…"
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
      {value ? <button type="button" aria-label="Yatak seçimini temizle" onClick={() => { setSelected(null); setSearch(''); setPage(1); onChange(''); onSelected?.(null) }}><X size={14} /></button> : <ChevronDown size={15} aria-hidden="true" />}
    </div>
    {open && <div className="student-combobox-popover">
      <ul id={listId} role="listbox" aria-label="Müsait yatak sonuçları">
        {result.isPending ? <li className="student-option-state" role="presentation">Yataklar aranıyor…</li> : result.isError ? <li className="student-option-state" role="presentation">Yatak listesi yüklenemedi.</li> : items.length === 0 ? <li className="student-option-state" role="presentation">Eşleşen müsait yatak bulunamadı.</li> : items.map((bed, index) => (
          <li
            id={`${listId}-option-${index}`}
            role="option"
            aria-selected={chosen?.bedId === bed.bedId}
            className={`bed-option ${activeIndex === index ? 'bed-option-active' : ''}`}
            key={bed.bedId}
            onMouseEnter={() => setActiveIndex(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(bed)}
          >
            <span className="bed-option-icon"><BedDouble size={16} aria-hidden="true" /></span>
            <span className="bed-option-copy"><strong>Yatak {bed.bedLabel}</strong><span>{bed.dormitoryName} · {bed.buildingName} · Kat {bed.floorNumber} · Oda {bed.roomNumber} · {bed.roomType}</span></span>
            <span className="bed-option-state">Müsait</span>
          </li>
        ))}
      </ul>
      <div className="student-combobox-footer">
        <span>{result.data?.totalCount ?? 0} sonuç</span>
        <span className="pagination-actions">
          <button type="button" aria-label="Önceki yatak sayfası" disabled={page <= 1 || result.isPending} onClick={() => { setPage((current) => Math.max(1, current - 1)); setActiveIndex(-1) }}><ChevronLeft size={14} /></button>
          <span>{result.data?.totalCount ? page : 0} / {result.data?.totalCount ? pageCount : 0}</span>
          <button type="button" aria-label="Sonraki yatak sayfası" disabled={page >= pageCount || result.isPending} onClick={() => { setPage((current) => Math.min(pageCount, current + 1)); setActiveIndex(-1) }}><ChevronRight size={14} /></button>
        </span>
      </div>
    </div>}
  </div>
}

function bedLabel(bed: AvailableBed) {
  return `${bed.dormitoryName} · ${bed.buildingName} · Oda ${bed.roomNumber} · Yatak ${bed.bedLabel}`
}
