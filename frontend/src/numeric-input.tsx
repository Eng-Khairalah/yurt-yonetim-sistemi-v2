import type { ComponentPropsWithRef } from 'react'
import { latinDigits } from './latin-digits'

// Identifiers, telephone numbers and searches can contain letters and punctuation.
// Normalize before the caller reads the field, including uncontrolled form registrations.
export function LatinDigitInput({ value, onChange, ...props }: ComponentPropsWithRef<'input'>) {
  return <input
    {...props}
    dir="ltr"
    lang="tr-TR-u-nu-latn"
    value={typeof value === 'string' ? latinDigits(value) : value}
    onChange={(event) => {
      const input = event.currentTarget
      const normalized = latinDigits(input.value)
      if (input.value !== normalized) {
        const { selectionStart, selectionEnd } = input
        input.value = normalized
        input.setSelectionRange(selectionStart, selectionEnd)
      }
      onChange?.(event)
    }}
  />
}

type NumericInputProps = {
  value: string
  onValueChange: (value: string) => void
  min: number
  max: number
  step?: 1 | 0.01
  'aria-label'?: string
}

function validationMessage(value: string, min: number, max: number, decimal: boolean) {
  if (!value) return 'Bu alan zorunludur.'
  if (decimal) {
    if (!/^(?:[0-9]+|[0-9]*\.[0-9]{1,2})$/u.test(value)) return 'En fazla iki ondalık basamaklı bir tutar girin.'
  } else if (!/^[0-9]+$/u.test(value)) {
    return 'Bir tam sayı girin.'
  }
  const number = Number(value)
  if (number < min || number > max) return `${min} ile ${max} arasında bir değer girin.`
  return ''
}

export function NumericInput({ value, onValueChange, min, max, step = 1, ...props }: NumericInputProps) {
  const decimal = step === 0.01
  const error = validationMessage(latinDigits(value), min, max, decimal)
  return <LatinDigitInput
    {...props}
    type="text"
    required
    inputMode={decimal ? 'decimal' : 'numeric'}
    value={value}
    ref={(input) => input?.setCustomValidity(error)}
    onChange={(event) => {
      const next = event.currentTarget.value
      onValueChange(decimal ? next.replace(/[,٫]/gu, '.') : next)
    }}
  />
}
