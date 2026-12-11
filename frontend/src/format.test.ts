import { describe, expect, it } from 'vitest'
import { auditActionLabel, auditEntityLabel, count, date, dateTime, money } from './format'

describe('Turkish display formatting', () => {
  it('formats currency in Turkish lira', () => {
    expect(money(1234.5)).toContain('1.234,50')
    expect(money(1234.5)).toContain('₺')
  })

  it('formats dates with Latin digits in DD.MM.YYYY order', () => {
    expect(date('2026-12-11')).toBe('11.12.2026')
    expect(count(1280)).toBe('1.280')
  })

  it('formats date/time with a 24-hour clock', () => {
    expect(dateTime('2026-12-11T21:30:00+03:00')).toMatch(/^11\.12\.2026 [0-2][0-9]:[0-5][0-9]$/)
  })

  it('translates common audit entities and actions while preserving unknown identifiers', () => {
    expect(auditEntityLabel('StudentFees')).toBe('Ücret kaydı')
    expect(auditActionLabel('UPDATE')).toBe('Kayıt güncellendi')
    expect(auditEntityLabel('unmapped_object')).toBe('unmapped_object')
  })
})