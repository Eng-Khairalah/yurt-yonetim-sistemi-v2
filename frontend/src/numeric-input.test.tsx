import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LatinDigitInput, NumericInput } from './numeric-input'

afterEach(cleanup)

describe('Latin digit entry', () => {
  it('keeps the caret, punctuation and leading zeros in mixed identifiers', () => {
    const read = vi.fn()
    render(<LatinDigitInput onChange={event => read(event.currentTarget.value)} />)
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'TR-٠١٢٣٤٥٦٧٨٩/۰۱۲۳۴۵۶۷۸۹', selectionStart: 5, selectionEnd: 5 } })
    expect(input).toHaveValue('TR-0123456789/0123456789')
    expect(input).toHaveProperty('selectionStart', 5)
    expect(read).toHaveBeenCalledWith('TR-0123456789/0123456789')
  })

  it('validates the displayed integer on initial load and when the bounds change', () => {
    const field = (max: number) => <NumericInput min={1} max={max} value="٦۰" onValueChange={vi.fn()} />
    const { rerender } = render(field(60))
    const input = screen.getByRole('textbox')
    expect(input).toHaveValue('60')
    expect(input).toBeValid()
    rerender(field(59))
    expect(input).toBeInvalid()
  })

  it('rejects partial amounts, grouped numbers and sub-cent values without rounding', () => {
    const field = (value: string) => <NumericInput min={0.01} max={20} step={0.01} value={value} onValueChange={vi.fn()} />
    const { rerender } = render(field('0.01'))
    const input = screen.getByRole('textbox')
    expect(input).toBeValid()
    for (const value of ['', '1.', '1.2.3', '1٬000', '0.001', '1e1', '20.01', '15 TL']) {
      rerender(field(value))
      expect(input).toBeInvalid()
    }
    rerender(field('20.00'))
    expect(input).toBeValid()
  })
})
