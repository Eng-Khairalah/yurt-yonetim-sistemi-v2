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
    expect(onChange).toHaveBeenLastCalledWith('')
  })
})