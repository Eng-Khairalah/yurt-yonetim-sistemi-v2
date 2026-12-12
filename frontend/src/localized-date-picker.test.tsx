import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LocalizedDateField } from './localized-date-picker'

afterEach(cleanup)

describe('Turkish date controls', () => {
  it('accepts DD.MM.YYYY and emits the ISO date expected by the API', () => {
    const onChange = vi.fn()
    render(<LocalizedDateField label="Kayıt tarihi" value="" onChange={onChange} required />)
    const input = screen.getByLabelText('Kayıt tarihi')
    fireEvent.change(input, { target: { value: '11.12.2026' } })
    expect(input).toHaveValue('11.12.2026')
    expect(onChange).toHaveBeenLastCalledWith('2026-12-11')
  })

  it('supports selecting a calendar day with keyboard-accessible labels', () => {
    const onChange = vi.fn()
    render(<LocalizedDateField label="Kayıt tarihi" value="2026-12-11" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Takvimi aç' }))
    expect(screen.getByRole('dialog', { name: 'Kayıt tarihi takvimi' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '13 Aralık 2026 Pazar' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-12-13')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('rejects invalid 24-hour time values', () => {
    const onChange = vi.fn()
    render(<LocalizedDateField label="Ayrılış zamanı" value="" onChange={onChange} mode="dateTime" />)
    fireEvent.change(screen.getByLabelText('Ayrılış zamanı'), { target: { value: '11.12.2026 24:00' } })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('jumps directly to a historical year and month', () => {
    const onChange = vi.fn()
    render(<LocalizedDateField label="Doğum tarihi" value="2026-12-11" onChange={onChange} minDate="1900-01-01" maxDate="2026-12-12" />)
    fireEvent.click(screen.getByRole('button', { name: 'Takvimi aç' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Yıl' }), { target: { value: '2003' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Ay' }), { target: { value: '3' } })
    expect(screen.getByRole('dialog', { name: 'Doğum tarihi takvimi' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '15 Nisan 2003 Salı' }))
    expect(onChange).toHaveBeenLastCalledWith('2003-04-15')
  })

  it('preserves an existing value when the calendar is opened and dismissed', () => {
    const onChange = vi.fn()
    render(<LocalizedDateField label="Doğum tarihi" value="2003-04-15" onChange={onChange} clearable />)
    const input = screen.getByLabelText('Doğum tarihi')
    fireEvent.click(screen.getByRole('button', { name: 'Takvimi aç' }))
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Doğum tarihi takvimi' }), { key: 'Escape' })
    expect(input).toHaveValue('15.04.2003')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('accepts leap day and rejects a non-leap February date', () => {
    const onChange = vi.fn()
    render(<LocalizedDateField label="Doğum tarihi" value="" onChange={onChange} />)
    const input = screen.getByLabelText('Doğum tarihi')
    fireEvent.change(input, { target: { value: '29.02.2004' } })
    expect(onChange).toHaveBeenLastCalledWith('2004-02-29')
    fireEvent.change(input, { target: { value: '29.02.2003' } })
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(onChange).toHaveBeenLastCalledWith('2004-02-29')
  })

  it('disables dates outside the field-specific range and can clear optional values', () => {
    const onChange = vi.fn()
    render(<LocalizedDateField label="Doğum tarihi" value="2003-04-15" onChange={onChange} minDate="2003-04-02" maxDate="2003-04-28" clearable showTodayButton={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Takvimi aç' }))
    expect(screen.getByRole('button', { name: '2 Nisan 2003 Çarşamba' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '1 Nisan 2003 Salı' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Temizle' }))
    expect(onChange).toHaveBeenLastCalledWith('')
  })
})
