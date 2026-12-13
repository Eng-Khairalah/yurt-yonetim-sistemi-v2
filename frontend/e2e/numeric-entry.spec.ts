import { expect, test, type Locator, type Page } from '@playwright/test'

const emptyPage = { page: 1, pageSize: 25, totalCount: 0, items: [] }
const student = { studentId: 7, studentNumber: 'TR-007', firstName: 'Ada', lastName: 'Kaya' }
const fixtures: Record<string, unknown> = {
  '/auth/me': { userId: 1, userName: 'Demo', roles: ['SystemAdministrator'] },
  '/auth/csrf': { token: 'fixture' },
  '/roles': [],
  '/settings': [{ settingKey: 'MaximumLeaveDays', settingValue: '٤۵' }],
  '/lookups/universities': [{ id: 1, name: 'Demo Üniversitesi' }],
  '/lookups/departments': [],
  '/lookups/positions': [{ id: 1, name: 'Görevli' }],
  '/lookups/dormitories': [{ id: 2, name: 'Demo' }],
  '/lookups/students': { ...emptyPage, totalCount: 1, items: [student] },
  '/infrastructure/catalog': {
    dormitories: [],
    buildings: [{ buildingId: 1, dormitoryName: 'Demo', name: 'A', isActive: true }],
    floors: [{ floorId: 2, buildingName: 'A', floorNumber: 1, isActive: true }],
    roomTypes: [{ id: 3, name: 'Standart' }],
  },
  '/fees/types': [{ feeTypeId: 1, nameTr: 'Kira' }],
  '/payments': {
    ...emptyPage, totalCount: 1,
    items: [{ ...student, studentName: 'Ada Kaya', paymentId: 9, receiptNumber: 'M-007', description: 'Kira',
      amount: 10, paymentKind: 'Payment', paymentMethod: 'Cash', paidAtUtc: '2026-12-01T10:00:00Z' }],
  },
  '/fees/balances': {
    ...emptyPage, totalCount: 1,
    items: [{ ...student, studentFeeId: 8, feeType: 'Kira', description: 'Kira', dueDate: '2026-12-01',
      amount: 50.25, amountPaid: 0, balance: 50.25, balanceStatus: 'Open' }],
  },
}

test.beforeEach(async ({ page }) => {
  // Intercept all API traffic, including the form submissions checked below.
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.slice('/api/v1'.length)
    if (request.method() === 'GET') await route.fulfill({ json: fixtures[path] ?? emptyPage })
    else await route.fulfill({ status: 204 })
  })
})

async function submit(page: Page, button: string, endpoint: string, expected: Record<string, unknown>) {
  const method = endpoint.startsWith('/settings/') ? 'PUT' : 'POST'
  const sent = page.waitForRequest(request => request.method() === method && request.url().endsWith('/api/v1' + endpoint))
  await page.getByRole('button', { name: button, exact: true }).click()
  expect((await sent).postDataJSON()).toMatchObject(expected)
}

async function checkNumber(input: Locator, mode: 'numeric' | 'decimal', invalid: string[], draft: string, expected: string) {
  await expect(input).toHaveAttribute('type', 'text')
  await expect(input).toHaveAttribute('inputmode', mode)
  await expect(input).toHaveCSS('direction', 'ltr')
  for (const value of invalid) {
    await input.clear()
    await input.fill(value)
    await expect(input).not.toHaveJSProperty('validationMessage', '')
  }
  await input.fill(draft)
  await expect(input).toHaveValue(expected)
  await expect(input).toHaveJSProperty('validationMessage', '')
}

async function checkCode(page: Page, label: string) {
  const input = page.getByLabel(label, { exact: true })
  await input.fill('P-٠۰٧')
  await expect(input).toHaveValue('P-007')
}

for (const locale of ['ar-SA', 'ar-YE', 'tr-TR', 'en-US']) {
  test.describe(locale, () => {
    test.use({ locale })

    test('settings and housing enforce integer bounds and retain API types', async ({ page }) => {
      await page.goto('/admin')
      expect(await page.evaluate(() => navigator.language)).toBe(locale)
      const days = page.getByLabel('Maksimum izin süresi')
      await expect(days).toHaveValue('45')
      await checkNumber(days, 'numeric', ['٠', '۱۲۱', '١.٥', '1e2'], '١۲٠', '120')
      await submit(page, 'Kaydet', '/settings/MaximumLeaveDays', { settingValue: '120' })
      await checkCode(page, 'Kullanıcı ara')

      await page.goto('/housing')
      await checkCode(page, 'Oda doluluklarında ara')
      await checkCode(page, 'Yatak envanterinde ara')
      await page.getByRole('button', { name: 'Altyapıyı yönet' }).click()
      const select = (name: string) => page.getByRole('combobox', { name, exact: true })
      await select('Bina').selectOption('1')
      await checkNumber(page.getByLabel('Kat numarası'), 'numeric', ['-1', '١٠١'], '۰', '0')
      await submit(page, 'Katı oluştur', '/floors', { buildingId: 1, floorNumber: 0 })
      await select('Kat').selectOption('2')
      await select('Oda türü').selectOption('3')
      await page.getByLabel('Oda numarası').fill('A-٠۱')
      await checkNumber(page.getByLabel('Yatak sayısı (1–12)'), 'numeric', ['٠', '۱۳'], '۱۲', '12')
      await submit(page, 'Oda ve yatakları oluştur', '/rooms', { roomNumber: 'A-01', bedCount: 12 })
      await select('Yatak').fill('A-٠۱')
      await expect(select('Yatak')).toHaveValue('A-01')
    })

    test('fees and payments enforce cents and the outstanding balance', async ({ page }) => {
      await page.goto('/finance')
      await page.getByRole('button', { name: 'Yeni ücret' }).click()
      const lookup = page.getByRole('combobox', { name: 'Öğrenci', exact: true })
      await lookup.fill('TR-٠۰٧')
      await expect(lookup).toHaveValue('TR-007')
      await page.getByRole('option', { name: /Ada Kaya/ }).click()
      await page.getByRole('combobox', { name: 'Ücret türü' }).selectOption('1')
      await page.getByLabel('Açıklama', { exact: true }).fill('Kira')
      await checkNumber(page.getByLabel('Tutar (₺)', { exact: true }), 'decimal', ['٠', '١٫٢٣٤'], '١٢٫٥٠', '12.50')
      await submit(page, 'Ücreti kaydet', '/fees', { studentId: 7, amount: 12.5 })
      await page.getByRole('button', { name: 'Ödeme al' }).click()
      const payment = page.getByLabel('Ödeme tutarı (₺)')
      await expect(payment).toHaveValue('50.25')
      await checkNumber(payment, 'decimal', ['۰', '۵۰,۲۶', '١.٠٠١'], '۵۰,۲۵', '50.25')
      await page.getByLabel('Makbuz numarası').fill('M-٠۰١')
      await submit(page, 'Ödemeyi kaydet', '/payments', { studentFeeId: 8, amount: 50.25, receiptNumber: 'M-001' })
      await page.getByRole('button', { name: 'Ters kayıt', exact: true }).click()
      await checkCode(page, 'Yeni ters kayıt makbuzu')
      await checkCode(page, 'Ücret bakiyesi ara')
      await checkCode(page, 'Ödeme hareketlerinde ara')
    })

    test('employee numbers, phone and cross-page searches normalize mixed digits', async ({ page }) => {
      await page.goto('/employees')
      await checkCode(page, 'Personel ara')
      await page.getByRole('button', { name: 'Personel ekle' }).click()
      await checkCode(page, 'Personel numarası')
      await page.getByLabel('Telefon', { exact: true }).fill('+٩۰ ۵۳۲ ٠٠١')
      await page.getByLabel('Ad', { exact: true }).fill('Ada')
      await page.getByLabel('Soyad', { exact: true }).fill('Kaya')
      await page.getByLabel('E-posta', { exact: true }).fill('ada@example.invalid')
      await page.getByRole('combobox', { name: 'Pozisyon', exact: true }).selectOption('1')
      await page.getByRole('combobox', { name: 'Yurt', exact: true }).selectOption('2')
      await page.getByLabel('Görev tanımı').fill('Danışma')
      await submit(page, 'Personeli kaydet', '/employees', { employeeNumber: 'P-007', phone: '+90 532 001' })
      await page.goto('/access')
      await checkCode(page, 'Giriş ve çıkışlarda ara')
      await page.goto('/leaves')
      await checkCode(page, 'İzin başvurularında ara')
      await page.goto('/audit')
      await checkCode(page, 'Denetim kayıtlarında ara')
      await page.keyboard.press('Control+k')
      await checkCode(page, 'Sayfaları ve öğrencileri ara')
    })

    test('student search, identifiers and phones retain punctuation and leading zeros', async ({ page }) => {
      await page.goto('/students')
      const search = page.getByLabel('Öğrenci ara', { exact: true })
      const query = page.waitForRequest(request => new URL(request.url()).searchParams.get('search') === 'TR-007')
      await search.fill('TR-٠۰٧')
      await expect(search).toHaveValue('TR-007')
      await query
      await page.getByRole('button', { name: 'Yeni öğrenci' }).click()
      await page.getByLabel('Öğrenci numarası').fill('TR-٠۰٧')
      await page.getByLabel('Ad', { exact: true }).fill('Ada')
      await page.getByLabel('Soyad', { exact: true }).fill('Kaya')
      await page.getByLabel('E-posta', { exact: true }).fill('ada@example.invalid')
      await page.getByRole('combobox', { name: 'Üniversite', exact: true }).selectOption('1')
      const phone = page.getByLabel('Telefon', { exact: true })
      await phone.fill('+٩۰ (٥٣٢) ۰۰۱-۲۳۴۵')
      await expect(phone).toHaveValue('+90 (532) 001-2345')
      await page.getByLabel('Acil kişi telefonu').fill('٠٥٥٥ ۱۲۳ ۴۵ ۶۷')
      await submit(page, 'Öğrenciyi kaydet', '/students', {
        studentNumber: 'TR-007', phone: '+90 (532) 001-2345', emergencyContactPhone: '0555 123 45 67',
      })
    })
  })
}
