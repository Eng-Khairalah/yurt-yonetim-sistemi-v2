import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { todayLocalDate } from './date-utils'

export type LocalizedDateFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  mode?: 'date' | 'dateTime'
  required?: boolean
  disabled?: boolean
  error?: string | undefined
  minDate?: string
  maxDate?: string
  clearable?: boolean
  showTodayButton?: boolean
}

const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat('tr-TR-u-nu-latn', { month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2020, month, 1)))
    .replace(/^./u, (letter) => letter.toLocaleUpperCase('tr-TR')),
)
const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

export function LocalizedDateField({
  label, value, onChange, mode = 'date', required = false, disabled = false,
  error, minDate, maxDate, clearable = false, showTodayButton = true,
}: LocalizedDateFieldProps) {
  const inputId = useId()
  const errorId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState(() => formatValue(value, mode))
  const [editing, setEditing] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [visibleMonth, setVisibleMonth] = useState(() => monthFor(value, minDate, maxDate))
  const [yearDraft, setYearDraft] = useState<string | null>(null)
  const [focusedDate, setFocusedDate] = useState(() => isoDate(value) ?? todayLocalDate())
  const [popupStyle, setPopupStyle] = useState<CSSProperties>({ visibility: 'hidden' })
  const finalError = error ?? validationError

  useEffect(() => {
    if (!calendarOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node
      if (!rootRef.current?.contains(target) && !popupRef.current?.contains(target)) setCalendarOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [calendarOpen])

  useEffect(() => {
    if (!calendarOpen) return
    const placePopup = () => {
      const anchor = rootRef.current?.getBoundingClientRect()
      const popup = popupRef.current
      if (!anchor || !popup) return
      const width = popup.offsetWidth || Math.min(360, window.innerWidth - 24)
      const height = popup.offsetHeight || 370
      const left = Math.max(12, Math.min(anchor.left, window.innerWidth - width - 12))
      const below = anchor.bottom + 8
      const top = below + height <= window.innerHeight - 12
        ? below
        : Math.max(12, anchor.top - height - 8)
      setPopupStyle({ position: 'fixed', left, top, visibility: 'visible' })
    }
    placePopup()
    window.addEventListener('resize', placePopup)
    window.addEventListener('scroll', placePopup, true)
    return () => {
      window.removeEventListener('resize', placePopup)
      window.removeEventListener('scroll', placePopup, true)
    }
  }, [calendarOpen, visibleMonth, focusedDate, clearable, showTodayButton])

  useEffect(() => {
    if (!calendarOpen) return
    const frame = requestAnimationFrame(() => {
      const target = popupRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focusedDate}"]`)
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [calendarOpen, focusedDate, visibleMonth])

  const selectedDate = isoDate(value)
  const today = todayLocalDate()
  const min = isoDate(minDate ?? '')
  const max = isoDate(maxDate ?? '')
  const year = visibleMonth.getFullYear()
  const month = visibleMonth.getMonth()
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7
  const monthLength = new Date(year, month + 1, 0).getDate()
  const yearFloor = min ? Number(min.slice(0, 4)) : 1900
  const yearCeiling = max ? Number(max.slice(0, 4)) : 2100
  const previousDisabled = Boolean(min && monthKey(year, month) <= min.slice(0, 7))
  const nextDisabled = Boolean(max && monthKey(year, month) >= max.slice(0, 7))
  const monthLabel = `${MONTHS[month]} ${year}`

  function openCalendar() {
    if (disabled) return
    const startingDate = selectedDate ?? bounded(today, min, max)
    setFocusedDate(startingDate)
    setVisibleMonth(monthFor(startingDate, minDate, maxDate))
    setYearDraft(null)
    setCalendarOpen(true)
  }

  function commitDraft(input: string) {
    const nextDraft = latinDigits(input)
    setDraft(nextDraft)
    setEditing(true)
    if (!nextDraft.trim()) {
      setValidationError('')
      if (!required) onChange('')
      return
    }
    const parsed = parseDraft(nextDraft, mode)
    if (!parsed) {
      const complete = mode === 'dateTime'
        ? /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/u.test(nextDraft.trim())
        : /^\d{2}\.\d{2}\.\d{4}$/u.test(nextDraft.trim())
      setValidationError(complete ? 'Geçerli bir tarih ve saat girin.' : '')
      return
    }
    const onlyDate = parsed.slice(0, 10)
    if ((min && onlyDate < min) || (max && onlyDate > max)) {
      setValidationError(min && onlyDate < min ? `Tarih ${formatDate(min)} tarihinden önce olamaz.` : `Tarih ${formatDate(max!)} tarihinden sonra olamaz.`)
      return
    }
    setValidationError('')
    onChange(parsed)
  }

  function chooseDate(iso: string) {
    const boundedDate = bounded(iso, min, max)
    const next = mode === 'dateTime' ? `${boundedDate}T${timeFromValue(value)}` : boundedDate
    onChange(next)
    setDraft(formatValue(next, mode))
    setEditing(false)
    setValidationError('')
    setCalendarOpen(false)
    inputRef.current?.focus()
  }

  function moveMonth(amount: number) {
    const next = new Date(year, month + amount, 1)
    setVisibleMonth(next)
    const candidate = makeIso(next.getFullYear(), next.getMonth() + 1, Math.min(Number(focusedDate.slice(8, 10)), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
    setFocusedDate(bounded(candidate, min, max))
  }

  function moveFocus(next: string) {
    const withinRange = bounded(next, min, max)
    setFocusedDate(withinRange)
    setVisibleMonth(monthFor(withinRange, minDate, maxDate))
  }

  function editYear(input: string) {
    const digits = latinDigits(input)
    if (!/^[0-9]{0,4}$/u.test(digits)) return
    setYearDraft(digits)
    if (digits.length !== 4) return
    const nextYear = Number(digits)
    if (nextYear < yearFloor || nextYear > yearCeiling) return

    const lastDay = new Date(nextYear, month + 1, 0).getDate()
    const day = Math.min(Number(focusedDate.slice(8, 10)), lastDay)
    moveFocus(makeIso(nextYear, month + 1, day))
  }

  function handleCalendarKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let next: string | undefined
    const date = localDate(focusedDate)
    if (event.key === 'ArrowLeft') next = addDays(date, -1)
    else if (event.key === 'ArrowRight') next = addDays(date, 1)
    else if (event.key === 'ArrowUp') next = addDays(date, -7)
    else if (event.key === 'ArrowDown') next = addDays(date, 7)
    else if (event.key === 'Home') next = addDays(date, -((date.getDay() + 6) % 7))
    else if (event.key === 'End') next = addDays(date, 6 - ((date.getDay() + 6) % 7))
    else if (event.key === 'PageUp') next = addMonths(date, event.shiftKey ? -12 : -1)
    else if (event.key === 'PageDown') next = addMonths(date, event.shiftKey ? 12 : 1)
    else if (event.key === 'Enter' && (event.target as HTMLElement).dataset.date) {
      event.preventDefault()
      chooseDate((event.target as HTMLElement).dataset.date!)
      return
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setCalendarOpen(false)
      inputRef.current?.focus()
      return
    }
    if (next) {
      event.preventDefault()
      moveFocus(next)
    }
  }

  return (
    <div className="localized-date-field field" ref={rootRef}>
      <label className="field-label" htmlFor={inputId}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      <div className="localized-date-control">
        <input
          id={inputId}
          ref={inputRef}
          aria-label={label}
          aria-invalid={Boolean(finalError)}
          aria-describedby={finalError ? errorId : undefined}
          type="text"
          dir="ltr"
          lang="tr-TR-u-nu-latn"
          inputMode="numeric"
          autoComplete="off"
          placeholder={mode === 'dateTime' ? 'GG.AA.YYYY SS:DD' : 'GG.AA.YYYY'}
          required={required}
          disabled={disabled}
          value={editing ? draft : formatValue(value, mode)}
          onChange={(event) => commitDraft(event.target.value)}
          onBlur={() => {
            if (!validationError) setEditing(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && calendarOpen) {
              setCalendarOpen(false)
              inputRef.current?.focus()
            }
            if (event.key === 'ArrowDown' && event.altKey) {
              event.preventDefault()
              openCalendar()
            }
          }}
        />
        <button
          aria-label={calendarOpen ? 'Takvimi kapat' : 'Takvimi aç'}
          aria-haspopup="dialog"
          aria-expanded={calendarOpen}
          className="localized-date-trigger"
          type="button"
          disabled={disabled}
          onClick={() => calendarOpen ? setCalendarOpen(false) : openCalendar()}
        >
          <CalendarDays size={18} aria-hidden="true" />
        </button>
      </div>
      {calendarOpen && createPortal(
        <div
          className="localized-calendar"
          ref={popupRef}
          role="dialog"
          aria-label={`${label} takvimi`}
          style={popupStyle}
          onKeyDown={handleCalendarKeyDown}
        >
          <div className="localized-calendar-heading">
            <button aria-label="Önceki ay" type="button" disabled={previousDisabled} onClick={() => moveMonth(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
            <label className="localized-calendar-month">
              <span className="sr-only">Ay</span>
              <select aria-label="Ay" value={month} onChange={(event) => {
                const nextMonth = Number(event.target.value)
                setVisibleMonth(new Date(year, nextMonth, 1))
                const candidate = makeIso(year, nextMonth + 1, Math.min(Number(focusedDate.slice(8, 10)), new Date(year, nextMonth + 1, 0).getDate()))
                setFocusedDate(bounded(candidate, min, max))
              }}>{MONTHS.map((name, index) => <option key={name} value={index}>{name}</option>)}</select>
            </label>
            <label className="localized-calendar-year">
              <span className="sr-only">Yıl</span>
              <input
                aria-label="Yıl"
                type="text"
                inputMode="numeric"
                dir="ltr"
                lang="tr-TR-u-nu-latn"
                autoComplete="off"
                value={yearDraft ?? String(year)}
                onChange={(event) => editYear(event.target.value)}
                onBlur={() => setYearDraft(null)}
                onKeyDown={(event) => {
                  if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) event.stopPropagation()
                }}
              />
            </label>
            <button aria-label="Sonraki ay" type="button" disabled={nextDisabled} onClick={() => moveMonth(1)}><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
          <p className="localized-calendar-caption" aria-live="polite">{monthLabel}</p>
          <div className="localized-calendar-grid" role="group" aria-label={monthLabel}>
            {WEEKDAYS.map((day) => <span className="localized-calendar-weekday" key={day}>{day}</span>)}
            {Array.from({ length: firstDayOffset }, (_, index) => <span aria-hidden="true" className="localized-calendar-empty" key={`empty-${index}`} />)}
            {Array.from({ length: monthLength }, (_, index) => {
              const iso = makeIso(year, month + 1, index + 1)
              const unavailable = Boolean((min && iso < min) || (max && iso > max))
              return <button
                aria-label={fullDateLabel(iso)}
                aria-pressed={selectedDate === iso}
                aria-current={iso === today ? 'date' : undefined}
                className={`localized-calendar-day${selectedDate === iso ? ' selected' : ''}`}
                data-date={iso}
                disabled={unavailable}
                key={iso}
                tabIndex={focusedDate === iso ? 0 : -1}
                type="button"
                onFocus={() => setFocusedDate(iso)}
                onClick={() => chooseDate(iso)}
              >{index + 1}</button>
            })}
          </div>
          <div className="localized-calendar-actions">
            {showTodayButton && <button type="button" disabled={Boolean((min && today < min) || (max && today > max))} onClick={() => chooseDate(today)}>Bugün</button>}
            {clearable && !required && <button type="button" onClick={() => { onChange(''); setDraft(''); setEditing(false); setValidationError(''); setCalendarOpen(false); inputRef.current?.focus() }}>Temizle</button>}
          </div>
        </div>, document.body,
      )}
      {finalError && <span className="field-error" id={errorId}>{finalError}</span>}
    </div>
  )
}

function latinDigits(input: string) {
  return input
    .replace(/[٠-٩]/gu, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/gu, digit => String(digit.charCodeAt(0) - 0x06f0))
}

function parseDraft(value: string, mode: 'date' | 'dateTime') {
  const match = mode === 'dateTime'
    ? /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/u.exec(value.trim())
    : /^(\d{2})\.(\d{2})\.(\d{4})$/u.exec(value.trim())
  if (!match) return null
  const day = Number(match[1]); const month = Number(match[2]); const year = Number(match[3])
  const hour = mode === 'dateTime' ? Number(match[4]) : 0
  const minute = mode === 'dateTime' ? Number(match[5]) : 0
  const date = createLocalDate(year, month - 1, day, hour, minute)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || hour > 23 || minute > 59) return null
  return makeIso(year, month, day) + (mode === 'dateTime' ? `T${pad(hour)}:${pad(minute)}` : '')
}

function formatValue(value: string, mode: 'date' | 'dateTime') {
  const date = isoDate(value)
  if (!date) return ''
  return formatDate(date) + (mode === 'dateTime' ? ` ${timeFromValue(value)}` : '')
}

function isoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/u.exec(value)
  if (!match) return null
  const year = Number(match[1]); const month = Number(match[2]); const day = Number(match[3])
  const date = createLocalDate(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? `${match[1]}-${match[2]}-${match[3]}` : null
}

function monthFor(value: string, minDate?: string, maxDate?: string) {
  const iso = isoDate(value) ?? bounded(todayLocalDate(), isoDate(minDate ?? ''), isoDate(maxDate ?? ''))
  const [year, month] = iso.split('-').map(Number)
  return new Date(year, month - 1, 1)
}

function localDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number)
  return createLocalDate(year, month - 1, day)
}

function createLocalDate(year: number, month: number, day: number, hour = 12, minute = 0) {
  const date = new Date(0)
  date.setFullYear(year, month, day)
  date.setHours(hour, minute, 0, 0)
  return date
}

function makeIso(year: number, month: number, day: number) { return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}` }
function formatDate(iso: string) { return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` }
function monthKey(year: number, month: number) { return `${String(year).padStart(4, '0')}-${pad(month + 1)}` }
function timeFromValue(value: string) { const match = /T(\d{2}):(\d{2})/u.exec(value); return match ? `${match[1]}:${match[2]}` : '00:00' }
function pad(value: number) { return String(value).padStart(2, '0') }
function bounded(iso: string, min: string | null, max: string | null) { return min && iso < min ? min : max && iso > max ? max : iso }
function addDays(date: Date, amount: number) { const next = new Date(date); next.setDate(next.getDate() + amount); return todayLocalDate(next) }
function addMonths(date: Date, amount: number) {
  const day = date.getDate(); const next = new Date(date.getFullYear(), date.getMonth() + amount, 1)
  return makeIso(next.getFullYear(), next.getMonth() + 1, Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
}
function fullDateLabel(iso: string) { return new Intl.DateTimeFormat('tr-TR-u-nu-latn', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`)) }
