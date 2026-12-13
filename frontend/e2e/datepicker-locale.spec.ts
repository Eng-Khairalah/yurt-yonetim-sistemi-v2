import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const locales = ['ar-SA', 'ar-YE', 'tr-TR', 'en-US']
const emptyPage = { items: [], page: 1, pageSize: 25, totalCount: 0 }

// Exercise the actual forms and their requests without a login or database writes.
async function mockFormApi(page: Page, student = false) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const pathname = new URL(request.url()).pathname
    if (pathname.endsWith('/auth/me')) {
      await route.fulfill({ json: {
        userId: 1, userName: 'Demo', roles: [student ? 'Student' : 'DormitoryManager'], studentId: student ? 1 : null,
      } })
    } else if (pathname.endsWith('/auth/csrf')) {
      await route.fulfill({ json: { token: 'fixture' } })
    } else if (pathname.endsWith('/lookups/universities')) {
      await route.fulfill({ json: [{ id: 1, name: 'Demo Üniversitesi' }] })
    } else if (pathname.endsWith('/lookups/departments')) {
      await route.fulfill({ json: [] })
    } else if (pathname.endsWith('/students') || pathname.endsWith('/leaves')) {
      await route.fulfill({ json: request.method() === 'POST' ? { studentId: 1, leaveRequestId: 1 } : emptyPage })
    } else {
      await route.abort()
    }
  })
}

async function captureArabicCalendar(page: Page, locale: string, theme: string) {
  if (!locale.startsWith('ar-') || !process.env.YYS_CAPTURE_DATEPICKER) return
  const directory = path.resolve('..', 'docs', 'screenshots', 'phase7-1')
  await mkdir(directory, { recursive: true })
  await page.screenshot({ path: path.join(directory, `${locale}-${theme}.png`), animations: 'disabled' })
}

for (const locale of locales) {
  test.describe(locale, () => {
    test.use({ locale, timezoneId: 'Europe/Istanbul', viewport: { width: 1440, height: 960 } })

    test('date entry and calendar use Latin digits in both themes', async ({ page }) => {
      await mockFormApi(page)
      await page.clock.setFixedTime(new Date('2026-12-13T09:00:00Z'))
      await page.goto('/students')
      expect(await page.evaluate(() => navigator.language)).toBe(locale)
      await expect(page.locator('.topbar-date')).toHaveText('13.12.2026 Pazar')
      await page.getByRole('button', { name: 'Yeni öğrenci' }).click()

      const birthDate = page.getByLabel('Doğum tarihi (isteğe bağlı)', { exact: true })
      const calendar = page.getByRole('dialog', { name: 'Doğum tarihi (isteğe bağlı) takvimi' })
      const year = calendar.getByRole('textbox', { name: 'Yıl' })
      await birthDate.press('Alt+ArrowDown')
      await expect(year).toHaveValue('2026')
      await expect(year).toHaveCSS('direction', 'ltr')
      await expect(year).toHaveAttribute('inputmode', 'numeric')
      await expect(calendar.locator('.localized-calendar-weekday')).toHaveText(['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'])
      await year.fill('٢٠٠٣')
      await calendar.getByLabel('Ay', { exact: true }).selectOption({ label: 'Nisan' })
      await expect(year).toHaveValue('2003')
      await expect(calendar.locator('.localized-calendar-caption')).toHaveText('Nisan 2003')
      const fifteenth = calendar.getByRole('button', { name: '15 Nisan 2003 Salı', exact: true })
      await expect(fifteenth).toHaveText('15')
      await captureArabicCalendar(page, locale, 'light')
      await fifteenth.click()
      await expect(birthDate).toHaveValue('15.04.2003')
      await birthDate.press('Alt+ArrowDown')
      await expect(fifteenth).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect(calendar.getByRole('button', { name: '16 Nisan 2003 Çarşamba' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(birthDate).toHaveValue('16.04.2003')

      for (const invalid of ['٢٩.٠٢.٢٠٠٣', '۳۱.۱۲.۱۸۹۹', '١٤.١٢.٢٠٢٦']) {
        await birthDate.fill(invalid)
        await expect(birthDate).toHaveAttribute('aria-invalid', 'true')
      }
      await birthDate.fill('٢٩.٠٢.٢٠٠٤')
      await expect(birthDate).toHaveValue('29.02.2004')
      await expect(birthDate).toHaveAttribute('aria-invalid', 'false')
      await page.getByRole('button', { name: 'Koyu temaya geç' }).click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
      await birthDate.press('Alt+ArrowDown')
      await year.fill('۲۰۲۶')
      await expect(year).toHaveValue('2026')
      await expect(calendar.locator('.localized-calendar-caption')).toHaveText('Şubat 2026')
      await captureArabicCalendar(page, locale, 'dark')
      await page.keyboard.press('Escape')
      await expect(birthDate).toHaveValue('29.02.2004')

      await page.getByLabel('Öğrenci numarası', { exact: true }).fill('LOCALE')
      await page.getByLabel('Ad', { exact: true }).fill('Demo')
      await page.getByLabel('Soyad', { exact: true }).fill('Öğrenci')
      await page.getByLabel('E-posta', { exact: true }).fill('demo@example.invalid')
      await page.getByRole('combobox', { name: 'Üniversite', exact: true }).selectOption('1')
      const submission = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/students'))
      await page.getByRole('button', { name: 'Öğrenciyi kaydet' }).click()
      expect((await submission).postDataJSON()).toMatchObject({ dateOfBirth: '2004-02-29', enrollmentDate: '2026-12-13' })
    })

    test('manual date-time entry preserves local time in the ISO submission', async ({ page }) => {
      await mockFormApi(page, true)
      await page.goto('/leaves')
      await page.getByRole('button', { name: 'İzin başvurusu', exact: true }).click()
      const start = page.getByLabel('Başlangıç', { exact: true })
      const end = page.getByLabel('Bitiş', { exact: true })
      await start.fill('٣٠.٠٤.٢٠٢٦ ١٣:٤٥')
      await end.fill('۰۱.۰۵.۲۰۲۶ ۱۴:۵۰')
      await expect(start).toHaveValue('30.04.2026 13:45')
      await expect(end).toHaveValue('01.05.2026 14:50')
      await page.getByLabel('İzin nedeni').fill('Demo')
      const submission = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/leaves'))
      await page.getByRole('button', { name: 'Başvuruyu gönder' }).click()
      expect((await submission).postDataJSON()).toMatchObject({
        startsAtUtc: '2026-04-30T10:45:00.000Z', endsAtUtc: '2026-05-01T11:50:00.000Z',
      })
    })
  })
}
