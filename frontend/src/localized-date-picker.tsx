import { useEffect, useId, useRef, useState } from 'react'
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
}

export function LocalizedDateField({
  label,
  value,
  onChange,
  mode = 'date',
  required = false,
  disabled = false,
  error,
}: LocalizedDateFieldProps) {
  const inputId = useId()
  const errorId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState(() => formatValue(value, mode))
  const [editing, setEditing] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [visibleMonth, setVisibleMonth] = useState(() => monthFor(value))

  useEffect(() => {
    if (!calendarOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setCalendarOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [calendarOpen])

  const parsedDate = parseIsoDate(value)
  const year = visibleMonth.getFullYear()
  const month = visibleMonth.getMonth()
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7
  const monthLength = new Date(year, month + 1, 0).getDate()
  const today = todayLocalDate()
  const pattern = mode === 'dateTime'
    ? '[0-9]{2}\\.[0-9]{2}\\.[0-9]{4} ([01][0-9]|2[0-3]):[0-5][0-9]'
    : '[0-9]{2}\\.[0-9]{2}\\.[0-9]{4}'

  function applyDraft(nextDraft: string) {
    setDraft(nextDraft)
    setEditing(true)
    onChange(parseDraft(nextDraft, mode) ?? '')
  }

  function chooseDay(dayNumber: number) {
    const chosen = new Date(year, month, dayNumber)
    const chosenDate = todayLocalDate(chosen)
    const next = mode === 'dateTime'
      ? chosenDate + 'T' + timeFromValue(value)
      : chosenDate
    onChange(next)
    setDraft(formatValue(next, mode))
    setEditing(false)
    setCalendarOpen(false)
    inputRef.current?.focus()
  }

  function toggleCalendar() {
    if (disabled) return
    setVisibleMonth(monthFor(value))
    setCalendarOpen((open) => !open)
  }

  return (
    <div className="localized-date-field field" ref={rootRef}>
      <div className="localized-date-control">
        <input
          id={inputId}
          ref={inputRef}
          aria-label={label}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={mode === 'dateTime' ? 'GG.AA.YYYY SS:DD' : 'GG.AA.YYYY'}
          pattern={pattern}
          required={required}
          disabled={disabled}
          value={editing ? draft : formatValue(value, mode)}
          onChange={(event) => applyDraft(event.target.value)}
          onBlur={() => {
            const parsed = parseDraft(draft, mode)
            if (parsed) {
              setDraft(formatValue(parsed, mode))
              onChange(parsed)
            } else if (draft) {
              setDraft(formatValue(value, mode))
              if (required) onChange('')
            }
            setEditing(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && calendarOpen) {
              setCalendarOpen(false)
              inputRef.current?.focus()
            }
            if (event.key === 'ArrowDown' && event.altKey) {
              event.preventDefault()
              toggleCalendar()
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
          onClick={toggleCalendar}
        >
          <CalendarDays size={16} aria-hidden="true" />
        </button>
      </div>
      {calendarOpen && (
        <div
          className="localized-calendar"
          role="dialog"
          aria-label={label + ' takvimi'}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setCalendarOpen(false)
              inputRef.current?.focus()
            }
          }}
        >
          <div className="localized-calendar-heading">
            <button
              aria-label="Önceki ay"
              type="button"
              onClick={() => setVisibleMonth(new Date(year, month - 1, 1))}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <strong aria-live="polite">{monthName(visibleMonth)}</strong>
            <button
              aria-label="Sonraki ay"
              type="button"
              onClick={() => setVisibleMonth(new Date(year, month + 1, 1))}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="localized-calendar-grid" role="group" aria-label={monthName(visibleMonth)}>
            {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((day) => (
              <span className="localized-calendar-weekday" key={day} role="columnheader">{day}</span>
            ))}
            {Array.from({ length: firstDayOffset }, (_, index) => (
              <span aria-hidden="true" className="localized-calendar-empty" key={'empty-' + index} />
            ))}
            {Array.from({ length: monthLength }, (_, index) => {
              const day = index + 1
              const isoDate = todayLocalDate(new Date(year, month, day))
              return (
                <button
                  aria-label={new Intl.DateTimeFormat('tr-TR-u-nu-latn', {
                    dateStyle: 'full',
                  }).format(new Date(year, month, day))}
                  aria-pressed={parsedDate === isoDate}
                  aria-current={isoDate === today ? 'date' : undefined}
                  className={'localized-calendar-day' + (parsedDate === isoDate ? ' selected' : '')}
                  key={isoDate}
                  type="button"
                  onClick={() => chooseDay(day)}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {error && <span className="field-error" id={errorId}>{error}</span>}
    </div>
  )
}

function parseIsoDate(value: string) {
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return [year, pad(month), pad(day)].join('-')
}

function parseDraft(value: string, mode: 'date' | 'dateTime') {
  const match = mode === 'dateTime'
    ? /^([0-9]{2})\.([0-9]{2})\.([0-9]{4}) ([0-9]{2}):([0-9]{2})$/.exec(value.trim())
    : /^([0-9]{2})\.([0-9]{2})\.([0-9]{4})$/.exec(value.trim())
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const hour = mode === 'dateTime' ? Number(match[4]) : 0
  const minute = mode === 'dateTime' ? Number(match[5]) : 0
  const date = new Date(year, month - 1, day, hour, minute)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  if (mode === 'dateTime' && (hour > 23 || minute > 59)) return null
  return [year, pad(month), pad(day)].join('-') + (mode === 'dateTime' ? 'T' + pad(hour) + ':' + pad(minute) : '')
}

function formatValue(value: string, mode: 'date' | 'dateTime') {
  const date = parseIsoDate(value)
  if (!date) return ''
  const [, year, month, day] = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(date)!
  if (mode === 'date') return day + '.' + month + '.' + year
  const time = timeFromValue(value)
  return day + '.' + month + '.' + year + ' ' + time
}

function timeFromValue(value: string) {
  const match = /T([0-9]{2}):([0-9]{2})/.exec(value)
  return match ? match[1] + ':' + match[2] : '00:00'
}

function monthFor(value: string) {
  const iso = parseIsoDate(value) ?? todayLocalDate()
  const [year, month] = iso.split('-').map(Number)
  return new Date(year, month - 1, 1)
}

function monthName(value: Date) {
  const month = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(value)
  return month.charAt(0).toLocaleUpperCase('tr-TR') + month.slice(1)
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}