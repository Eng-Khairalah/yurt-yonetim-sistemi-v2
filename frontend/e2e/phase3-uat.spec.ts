import { expect, test, type Locator, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const evidence = path.resolve(process.cwd(), '..', 'docs', 'screenshots', 'phase3')
mkdirSync(evidence, { recursive: true })

async function selectOptionText(select: Locator, text: string) {
  await expect.poll(async () =>
    (await select.locator('option').allTextContents()).filter((optionText) => optionText.includes(text)).length,
  ).toBe(1)
  const options = await select.locator('option').evaluateAll((elements) =>
    elements.map((element) => ({
      value: (element as HTMLOptionElement).value,
      text: element.textContent?.trim() ?? '',
    })),
  )
  const option = options.find((item) => item.text.includes(text))
  if (!option?.value) throw new Error('No option contains "' + text + '". Available: ' + options.map((item) => item.text).join(', '))
  await select.selectOption(option.value)
}

async function selectSearchOption(page: Page, input: Locator, text: string) {
  const listId = await input.getAttribute('aria-controls')
  if (!listId) throw new Error('Search selector has no results list.')
  await input.fill(text)
  const option = page.locator(`[id="${listId}"]`).getByRole('option').filter({ hasText: text }).first()
  await expect(option).toBeVisible()
  await option.click()
}

async function login(page: Page, userName: string, password: string, dashboardHeading = 'Genel bakış') {
  await page.goto('/login')
  await page.getByLabel('Kullanıcı adı').fill(userName)
  await page.getByLabel('Parola').fill(password)
  await page.getByRole('button', { name: 'Giriş yap' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: dashboardHeading })).toBeVisible()
  if (dashboardHeading === 'Genel bakış') await expect(page.getByText('Kayıtlı öğrenci', { exact: true })).toBeVisible()
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Güvenli çıkış' }).click()
  await expect(page.getByRole('heading', { name: 'Tekrar hoş geldiniz' })).toBeVisible()
}

async function confirmAction(page: Page) {
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Etkilenen kayıt')).toBeVisible()
  await dialog.getByRole('button', { name: 'Onayla', exact: true }).click()
  await expect(dialog).toBeHidden()
}

async function createStudent(page: Page, number: string, first: string, last: string, email: string) {
  await page.getByRole('link', { name: 'Öğrenciler', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Öğrenciler' })).toBeVisible()
  await page.getByRole('button', { name: 'Yeni öğrenci' }).click()
  await page.getByLabel('Öğrenci numarası').fill(number)
  const universitySelect = page.locator('select[name="universityId"]')
  await selectOptionText(universitySelect, 'Ankara Üniversitesi')
  const universityId = await universitySelect.inputValue()
  const departmentSelect = page.locator('select[name="departmentId"]')
  await expect.poll(async () => departmentSelect.locator('option').count()).toBeGreaterThan(1)
  await departmentSelect.selectOption({ index: 1 })
  const departmentId = await departmentSelect.inputValue()
  const departmentName = (await departmentSelect.locator('option:checked').textContent())?.trim() ?? ''
  await page.getByLabel('Ad', { exact: true }).fill(first)
  await page.getByLabel('Soyad', { exact: true }).fill(last)
  await page.getByLabel('E-posta').fill(email)
  await page.getByLabel('Üniversite kayıt tarihi').fill('01.09.2024')
  const createResponsePromise = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/students') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Öğrenciyi kaydet' }).click()
  const createResponse = await createResponsePromise
  if (createResponse.status() !== 201) {
    throw new Error('Student create returned ' + createResponse.status() + ': ' + await createResponse.text())
  }
  await expect(page.getByText('Öğrenci kaydı oluşturuldu.').last()).toBeVisible()
  return { universityId, departmentId, departmentName }
}

async function openStudent(page: Page, number: string) {
  await page.getByRole('link', { name: 'Öğrenciler', exact: true }).click()
  await page.getByLabel('Öğrenci ara').fill(number)
  const link = page.getByRole('link').filter({ hasText: number }).first()
  await expect(link).toBeVisible()
  await link.click()
  await expect(page).toHaveURL(/\/students\/\d+$/)
  const id = Number(page.url().match(/\/students\/(\d+)$/)?.[1])
  if (!id) throw new Error('Student route did not contain a numeric id.')
  return id
}

async function createRoom(page: Page, floorLabel: string, roomTypeIndex: number, roomNumber: string) {
  const form = page.locator('form.infra-form').nth(3)
  await selectOptionText(form.getByLabel('Kat'), floorLabel)
  const roomType = form.getByLabel('Oda türü')
  await expect(roomType.locator('option').nth(roomTypeIndex)).toBeAttached()
  await roomType.selectOption({ index: roomTypeIndex })
  await form.getByLabel('Oda numarası').fill(roomNumber)
  await form.getByLabel('Yatak sayısı (1–12)').fill('1')
  await form.getByRole('button', { name: 'Oda ve yatakları oluştur' }).click()
  await expect(page.getByText('Oda ve yatak kayıtları oluşturuldu.').last()).toBeVisible()
}

async function localDateTime(page: Page, offsetHours: number) {
  return page.evaluate((hours) => {
    const date = new Date(Date.now() + hours * 60 * 60 * 1000)
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000)
    const iso = local.toISOString()
    return iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) + ' ' + iso.slice(11, 16)
  }, offsetHours)
}

test('Phase 3 SQL-backed browser user acceptance journey', async ({ page }) => {
  test.setTimeout(300_000)
  const admin = process.env.YYS_UAT_ADMIN_USER
  const adminPassword = process.env.YYS_UAT_ADMIN_PASSWORD


  const staffUser = process.env.YYS_UAT_STAFF_USER
  const staffPassword = process.env.YYS_UAT_STAFF_PASSWORD
  for (const [label, value] of Object.entries({ admin, adminPassword, staffUser, staffPassword })) {
    if (!value) throw new Error('Missing test-only environment setting: ' + label)
  }

  const suffix = Date.now().toString() + Math.random().toString(36).slice(2, 12).toUpperCase()
  const createdStudentUser = 'p3created-' + suffix.slice(-10).toLowerCase()
  const createdStudentPassword = 'Yys3!' + suffix.slice(-12) + 'Aa'
  const createdStaffUser = 'p3staff-' + suffix.slice(-10).toLowerCase()
  const createdStaffPassword = 'Yys3!' + suffix.slice(-12) + 'Aa'
  const studentNumber = 'P3' + suffix.slice(-10) + '1'
  const secondStudentNumber = 'P3' + suffix.slice(-10) + '2'
  const firstName = 'Kabul' + suffix.slice(-5)
  const lastName = 'Öğrenci'
  const studentEmail = 'p3-' + suffix + '@example.test'
  const secondStudentEmail = 'p3-second-' + suffix + '@example.test'
  const editedLastName = 'Güncel'
  const dormName = 'P3 Yurt ' + suffix.slice(-7)
  const buildingName = 'P3 Bina ' + suffix.slice(-7)
  const floorName = 'Kabul Katı'
  const roomA = 'P3A' + suffix.slice(-7)
  const roomB = 'P3B' + suffix.slice(-7)
  const roomC = 'P3C' + suffix.slice(-7)
  const feeDescription = 'P3 kabul tahakkuku ' + suffix
  const receiptPartial = 'P3-' + suffix.slice(-8) + '-A'
  const receiptFull = 'P3-' + suffix.slice(-8) + '-B'
  const receiptReverse = 'P3-' + suffix.slice(-8) + '-R'
  const receiptSettlement = 'P3-' + suffix.slice(-8) + '-C'
  const leaveApproved = 'P3 kabul izin onay ' + suffix
  const leaveRejected = 'P3 kabul izin red ' + suffix
  const leaveStart = await localDateTime(page, 2)
  const leaveEnd = await localDateTime(page, 4)
  const rejectedLeaveStart = await localDateTime(page, 6)
  const rejectedLeaveEnd = await localDateTime(page, 8)
  const departureDuringLeave = await localDateTime(page, 3)
  const departureAfterLeave = await localDateTime(page, 5)

  // All action confirmations use the accessible Turkish dialog component.

  // Administrator authentication, student registration, editing, account setup, and status changes.
  await login(page, admin!, adminPassword!)
  const initialResidentsText = await page.getByText(/^\d+ aktif yurt sakini$/).textContent()
  const initialResidents = Number(initialResidentsText?.match(/^\d+/)?.[0])
  if (!Number.isFinite(initialResidents)) throw new Error('Dashboard resident count could not be read before UAT.')
  await page.screenshot({ path: path.join(evidence, 'dashboard-admin.png'), fullPage: true })
  const studentAcademicIds = await createStudent(page, studentNumber, firstName, lastName, studentEmail)
  const studentId = await openStudent(page, studentNumber)
  await page.getByRole('button', { name: 'Bilgileri düzenle' }).click()
  await expect(page.locator('select[name="universityId"]')).toHaveValue(studentAcademicIds.universityId)
  await expect(page.locator('select[name="departmentId"]')).toHaveValue(studentAcademicIds.departmentId)
  await page.getByLabel('Soyad', { exact: true }).fill(editedLastName)
  await page.getByRole('button', { name: 'Değişiklikleri kaydet' }).click()
  await expect(page.getByRole('heading', { level: 1, name: firstName + ' ' + editedLastName })).toBeVisible()
  await expect(page.getByText('Öğrenci bilgileri güncellendi.')).toBeVisible()
  await expect(page.locator('.profile-hero')).toContainText(studentAcademicIds.departmentName)
  await page.getByRole('button', { name: 'Portal hesabı oluştur' }).click()
  await page.getByLabel('Kullanıcı adı').fill(createdStudentUser)
  await page.getByLabel('İlk parola (en az 12 karakter)').fill(createdStudentPassword)
  await page.getByRole('button', { name: 'Hesabı oluştur' }).click()
  await expect(page.getByText('Öğrenci portalı hesabı oluşturuldu.')).toBeVisible()
  const studentStatus = page.getByLabel('Öğrenci durumu')
  await studentStatus.selectOption('Suspended')
  await confirmAction(page)
  await expect(studentStatus).toHaveValue('Suspended')
  await studentStatus.selectOption('Active')
  await expect(studentStatus).toHaveValue('Active')
  await page.screenshot({ path: path.join(evidence, 'student-profile-edited.png'), fullPage: true })

  // A second student supports the occupied-bed rejection and resource-scope checks.
  await createStudent(page, secondStudentNumber, 'İkinci', 'Kabul', secondStudentEmail)
  const secondStudentId = await openStudent(page, secondStudentNumber)

  // Dormitory, building, floor, rooms, bed maintenance, and room maintenance through the UI.
  await page.getByRole('link', { name: 'Yurt ve Odalar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Yurt ve yatak planı' })).toBeVisible()
  await page.getByRole('button', { name: 'Altyapıyı yönet' }).click()
  await expect(page.getByRole('heading', { name: 'Yurt altyapısı' })).toBeVisible()
  let form = page.locator('form.infra-form').nth(0)
  await form.getByLabel('Yurt adı').fill(dormName)
  await form.getByLabel('Şehir').fill('Ankara')
  await form.getByLabel('Adres').fill('Phase 3 kabul adresi')
  await form.getByRole('button', { name: 'Yurdu oluştur' }).click()
  await expect(page.getByText('Yurt kaydı oluşturuldu.')).toBeVisible()

  form = page.locator('form.infra-form').nth(1)
  await selectOptionText(form.getByLabel('Yurt'), dormName)
  await form.getByLabel('Bina adı').fill(buildingName)
  await form.getByRole('button', { name: 'Binayı oluştur' }).click()
  await expect(page.getByText('Bina kaydı oluşturuldu.')).toBeVisible()

  form = page.locator('form.infra-form').nth(2)
  await selectOptionText(form.getByLabel('Bina'), buildingName)
  await form.getByLabel('Kat numarası').fill('0')
  await form.getByLabel('Kat adı (isteğe bağlı)').fill(floorName)
  await form.getByRole('button', { name: 'Katı oluştur' }).click()
  await expect(page.getByText('Kat kaydı oluşturuldu.')).toBeVisible()

  const floorLabel = buildingName + ' · Kat 0 · ' + floorName
  await createRoom(page, floorLabel, 1, roomA)
  await createRoom(page, floorLabel, 1, roomB)
  await createRoom(page, floorLabel, 1, roomC)

  await page.getByLabel('Oda doluluklarında ara').fill(roomC)
  await page.getByLabel(roomC + ' oda durumu').selectOption('Maintenance')
  await expect(page.getByText('Oda durumu güncellendi.').last()).toBeVisible()
  await page.getByLabel(roomC + ' oda durumu').selectOption('Operational')
  await expect(page.getByText('Oda durumu güncellendi.').last()).toBeVisible()
  await page.getByLabel('Yatak envanterinde ara').fill(roomC)
  const spareBedState = page.getByLabel(new RegExp(roomC + '.*yatak durumu'))
  await spareBedState.selectOption('Maintenance')
  await expect(page.getByText('Yatak durumu güncellendi.').last()).toBeVisible()
  await spareBedState.selectOption('Available')
  await expect(page.getByText('Yatak durumu güncellendi.').last()).toBeVisible()
  await page.getByRole('button', { name: 'Altyapıyı yönet' }).click()

  // Assign both students, verify the occupied bed is not offered, then transfer the first student.
  const assignmentForm = page.locator('.content-grid.two-col form').first()
  const assignStudent = assignmentForm.getByLabel('Öğrenci', { exact: true })
  await selectSearchOption(page, assignStudent, studentNumber)
  const assignBed = assignmentForm.getByLabel('Yatak', { exact: true })
  await selectSearchOption(page, assignBed, roomA)
  await page.getByRole('button', { name: 'Yatağı ata' }).click()
  await expect(page.getByText('Yatak ataması tamamlandı.').last()).toBeVisible()
  await page.getByLabel('Oda doluluklarında ara').fill(roomA)
  await expect(page.getByRole('row').filter({ hasText: roomA }).last()).toContainText('1 /')
  await page.getByLabel('Yatak envanterinde ara').fill(roomA)
  await expect(page.getByRole('row').filter({ hasText: roomA }).last()).toContainText(firstName)

  await selectSearchOption(page, assignStudent, secondStudentNumber)
  await assignBed.fill(roomA)
  await expect(page.getByRole('option').filter({ hasText: roomA })).toHaveCount(0)
  await selectSearchOption(page, assignBed, roomC)
  await page.getByRole('button', { name: 'Yatağı ata' }).click()
  await expect(page.getByText('Yatak ataması tamamlandı.').last()).toBeVisible()

  const transferForm = page.locator('.content-grid.two-col form').nth(1)
  const transferStudent = transferForm.getByLabel('Öğrenci', { exact: true })
  await selectSearchOption(page, transferStudent, studentNumber)
  await selectSearchOption(page, transferForm.getByLabel('Hedef yatak', { exact: true }), roomB)
  await page.getByLabel('Transfer nedeni').fill('Kabul testi oda değişikliği')
  await page.getByRole('button', { name: 'Transferi uygula' }).click()
  await confirmAction(page)
  await expect(page.getByText('Oda ve yatak transferi tamamlandı.')).toBeVisible()
  await expect(page.locator('.toast')).toHaveCount(0)
  await page.screenshot({ path: path.join(evidence, 'housing-after-transfer.png'), fullPage: true })

  await page.getByRole('link', { name: 'Genel Bakış', exact: true }).click()
  await expect(page.getByText(`${initialResidents + 2} aktif yurt sakini`)).toBeVisible()

  // Fee creation, partial/full payments, reversal, and final settlement.
  await page.getByRole('link', { name: 'Ücret ve Ödemeler', exact: true }).click()
  await page.getByRole('button', { name: 'Yeni ücret' }).click()
  await selectSearchOption(page, page.getByLabel('Öğrenci', { exact: true }), studentNumber)
  await page.getByLabel('Ücret türü').selectOption({ index: 1 })
  await page.getByLabel('Açıklama').fill(feeDescription)
  await page.getByLabel('Tutar (₺)').fill('100')
  await page.getByLabel('Son ödeme tarihi').fill(await page.evaluate(() => { const d = new Date(Date.now() + 86400000); const pad = (n: number) => String(n).padStart(2, '0'); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() }))
  await page.getByRole('button', { name: 'Ücreti kaydet' }).click()
  await expect(page.getByText('Ücret kaydı oluşturuldu.')).toBeVisible()
  await page.getByLabel('Ücret bakiyesi ara').fill(feeDescription)
  const feeRow = page.getByRole('row').filter({ hasText: feeDescription }).first()
  await expect(feeRow).toBeVisible()
  await feeRow.getByRole('button', { name: 'Ödeme al' }).click()
  await page.getByLabel('Ödeme tutarı (₺)').fill('40')
  await page.getByLabel('Makbuz numarası').fill(receiptPartial)
  await page.getByRole('button', { name: 'Ödemeyi kaydet' }).click()
  await expect(page.getByText('Ödeme kaydedildi.').last()).toBeVisible()
  await expect(feeRow).toContainText('60,00')

  await feeRow.getByRole('button', { name: 'Ödeme al' }).click()
  await page.getByLabel('Ödeme tutarı (₺)').fill('60')
  await page.getByLabel('Makbuz numarası').fill(receiptFull)
  await page.getByRole('button', { name: 'Ödemeyi kaydet' }).click()
  await expect(page.getByText('Ödeme kaydedildi.').last()).toBeVisible()

  await page.getByRole('row').filter({ hasText: receiptPartial }).getByRole('button', { name: 'Ters kayıt' }).click()
  await page.getByLabel('Yeni ters kayıt makbuzu').fill(receiptReverse)
  await page.getByLabel('Düzeltme nedeni').fill('Kabul testi yetkili ters kaydı')
  await page.getByRole('button', { name: 'Ters kaydı oluştur' }).click()
  await confirmAction(page)
  await expect(page.getByText('Ters kayıt oluşturuldu; ödeme geçmişi korundu.')).toBeVisible()

  await feeRow.getByRole('button', { name: 'Ödeme al' }).click()
  await page.getByLabel('Ödeme tutarı (₺)').fill('40')
  await page.getByLabel('Makbuz numarası').fill(receiptSettlement)
  await page.getByRole('button', { name: 'Ödemeyi kaydet' }).click()
  await expect(page.getByText('Ödeme kaydedildi.').last()).toBeVisible()
  await expect(feeRow).toContainText('0,00')
  await expect(page.locator('.toast')).toHaveCount(0)
  await page.screenshot({ path: path.join(evidence, 'finance-after-settlement-and-reversal.png'), fullPage: true })

  // Employee creation and status lifecycle.
  await page.getByRole('link', { name: 'Personel', exact: true }).click()
  await page.getByRole('button', { name: 'Personel ekle' }).click()
  await page.getByLabel('Personel numarası').fill('P3E' + suffix.slice(-9))
  await page.getByLabel('Pozisyon').selectOption({ index: 1 })
  await page.getByLabel('Ad', { exact: true }).fill('Kabul')
  await page.getByLabel('Soyad', { exact: true }).fill('Personel')
  await page.getByLabel('E-posta').fill('p3-employee-' + suffix + '@example.test')
  await page.getByLabel('Görev tanımı').fill('Phase 3 kabul görevi')
  const employeeForm = page.locator('form').filter({ has: page.getByRole('button', { name: 'Personeli kaydet' }) })
  await selectOptionText(employeeForm.locator('select[name="dormitoryId"]'), dormName)
  await page.getByRole('button', { name: 'Personeli kaydet' }).click()
  await expect(page.getByText('Personel ve görev kaydı oluşturuldu.')).toBeVisible()
  const employeeRow = page.getByRole('row').filter({ hasText: 'P3E' + suffix.slice(-9) })
  await expect(employeeRow).toBeVisible()
  const employeeStatus = employeeRow.getByRole('combobox')
  await employeeStatus.selectOption('OnLeave')
  await expect(page.getByText('Personel durumu güncellendi.').last()).toBeVisible()
  await employeeStatus.selectOption('Active')
  await expect(page.getByText('Personel durumu güncellendi.').last()).toBeVisible()

  // A staff account can use its work area but cannot open system administration.
  await page.getByRole('link', { name: 'Kullanıcı Yönetimi', exact: true }).click()
  await page.getByRole('button', { name: 'Kullanıcı ekle' }).click()
  await page.getByLabel('Kullanıcı adı').fill(createdStaffUser)
  await page.getByLabel('E-posta').fill(createdStaffUser + '@example.test')
  await page.getByLabel('İlk parola (en az 12 karakter)').fill(createdStaffPassword)
  await page.getByLabel('Başlangıç rolü').selectOption('DormitoryStaff')
  await page.getByRole('button', { name: 'Kullanıcı oluştur' }).click()
  await expect(page.getByText('Kullanıcı hesabı ve rol oluşturuldu.')).toBeVisible()
  await logout(page)
  await login(page, createdStaffUser, createdStaffPassword)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Erişim izniniz yok' })).toBeVisible()
  await logout(page)
  await login(page, admin!, adminPassword!)

  // Student self-service and resource-level authorization.
  await logout(page)
  await login(page, createdStudentUser, createdStudentPassword, 'Öğrenci paneli')
  await page.goto('/students/' + studentId)
  await expect(page.getByRole('heading', { level: 1, name: firstName + ' ' + editedLastName })).toBeVisible()
  await page.goto('/students/' + secondStudentId)
  await expect(page.getByText('Bu öğrenci kaydına erişim izniniz yok.')).toBeVisible()
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Erişim izniniz yok' })).toBeVisible()
  await page.getByRole('link', { name: 'Ücret ve Ödemeler', exact: true }).click()
  await expect(page.getByText(feeDescription).first()).toBeVisible()
  await page.getByRole('link', { name: 'İzin İşlemleri', exact: true }).click()
  await page.getByRole('button', { name: 'İzin başvurusu' }).click()
  await page.getByLabel('Başlangıç').fill(leaveStart)
  await page.getByLabel('Bitiş').fill(leaveEnd)
  await page.getByLabel('İzin nedeni').fill(leaveApproved)
  await page.getByRole('button', { name: 'Başvuruyu gönder' }).click()
  await expect(page.getByText('İzin başvurunuz alındı.').last()).toBeVisible()
  await page.getByRole('button', { name: 'İzin başvurusu' }).click()
  await page.getByLabel('Başlangıç').fill(rejectedLeaveStart)
  await page.getByLabel('Bitiş').fill(rejectedLeaveEnd)
  await page.getByLabel('İzin nedeni').fill(leaveRejected)
  await page.getByRole('button', { name: 'Başvuruyu gönder' }).click()
  await expect(page.getByText('İzin başvurunuz alındı.').last()).toBeVisible()
  await page.screenshot({ path: path.join(evidence, 'student-leave-requests.png'), fullPage: true })

  // Admin review, entry/exit, reports, CSV, print, audit, and departure checks.
  await logout(page)
  await login(page, admin!, adminPassword!)
  await page.getByRole('link', { name: 'İzin İşlemleri', exact: true }).click()
  const approvedRow = page.getByRole('row').filter({ hasText: leaveApproved })
  await approvedRow.getByRole('button', { name: 'Onayla' }).click()
  await expect(page.getByText('İzin başvurusu güncellendi.').last()).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: leaveApproved })).toContainText('Onaylandı')
  const rejectedRow = page.getByRole('row').filter({ hasText: leaveRejected })
  await rejectedRow.getByRole('button', { name: 'Reddet' }).click()
  await expect(page.getByText('İzin başvurusu güncellendi.').last()).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: leaveRejected })).toContainText('Reddedildi')
  await page.screenshot({ path: path.join(evidence, 'leave-review-results.png'), fullPage: true })

  await page.getByRole('link', { name: 'Giriş ve Çıkış', exact: true }).click()
  await selectSearchOption(page, page.getByLabel('Öğrenci', { exact: true }), studentNumber)
  await page.getByLabel('Not (isteğe bağlı)').fill('Phase 3 kabul girişi')
  await page.getByRole('button', { name: 'Girişi kaydet' }).click()
  await expect(page.getByText('Öğrenci girişi kaydedildi.')).toBeVisible()
  await selectSearchOption(page, page.getByLabel('Öğrenci', { exact: true }), studentNumber)
  await page.getByLabel('Hareket türü').selectOption('Exit')
  await page.getByLabel('Not (isteğe bağlı)').fill('Phase 3 kabul çıkışı')
  await page.getByRole('button', { name: 'Çıkışı kaydet' }).click()
  await expect(page.getByText('Öğrenci çıkışı kaydedildi.')).toBeVisible()

  await page.getByRole('link', { name: 'Raporlar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Raporlar ve analizler' })).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: buildingName }).last()).toBeVisible()
  await expect(page.locator('.toast')).toHaveCount(0)
  await page.screenshot({ path: path.join(evidence, 'reports-after-uat.png'), fullPage: true })
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'CSV indir' }).first().click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toContain('yys-finansal-rapor.csv')
  const csvPath = path.join(evidence, 'phase3-financial-report.csv')
  await download.saveAs(csvPath)
  expect((await import('node:fs')).statSync(csvPath).size).toBeGreaterThan(0)

  await page.evaluate(() => { (window as Window & { __yysPrintCalled?: boolean }).__yysPrintCalled = false; window.print = () => { (window as Window & { __yysPrintCalled?: boolean }).__yysPrintCalled = true } })
  await page.getByRole('button', { name: 'Yazdır / PDF' }).click()
  expect(await page.evaluate(() => (window as Window & { __yysPrintCalled?: boolean }).__yysPrintCalled)).toBe(true)
  await page.emulateMedia({ media: 'print' })
  await page.pdf({ path: path.join(evidence, 'phase3-financial-report-print.pdf'), format: 'A4', printBackground: true })
  await page.emulateMedia({ media: null })

  await page.getByRole('link', { name: 'İşlem Geçmişi', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'İşlem geçmişi' })).toBeVisible()
  await page.getByLabel('Denetim kayıtlarında ara').fill('Students')
  const studentAuditCell = page.locator('td[title="Students"]').first()
  await expect(studentAuditCell).toHaveText('Öğrenci')
  await page.screenshot({ path: path.join(evidence, 'audit-after-uat.png'), fullPage: true })

  await page.goto('/students/' + studentId)
  await page.getByRole('tab', { name: 'Ayrılış' }).click()
  await page.getByRole('button', { name: 'Ayrılış işlemi' }).click()
  await page.getByLabel('Ayrılış zamanı (yerel saat)').fill(departureDuringLeave)
  await page.getByLabel('Ayrılış nedeni').fill('Phase 3 onaylı izin çakışması')
  await page.getByRole('button', { name: 'Ayrılışı kaydet' }).click()
  await confirmAction(page)
  await expect(page.getByText('İleri tarihli onaylı izin, bitiş tarihinden sonra ayrılış yapılmasını gerektirir.')).toBeVisible()
  await page.getByLabel('Ayrılış zamanı (yerel saat)').fill(departureAfterLeave)
  await page.getByLabel('Ayrılış nedeni').fill('Phase 3 kabul ayrılışı')
  await page.getByRole('button', { name: 'Ayrılışı kaydet' }).click()
  await confirmAction(page)
  await expect(page.getByText('Ayrılış işlemi tamamlandı.')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: firstName + ' ' + editedLastName })).toBeVisible()
  await expect(page.getByText('Ayrılış kaydı yok')).not.toBeVisible()
  await page.screenshot({ path: path.join(evidence, 'departure-history-after-uat.png'), fullPage: true })

  await page.getByRole('link', { name: 'Genel Bakış', exact: true }).click()
  await expect(page.getByText(`${initialResidents + 1} aktif yurt sakini`)).toBeVisible()
  await page.screenshot({ path: path.join(evidence, 'dashboard-after-departure.png'), fullPage: true })

  // Dark-mode persistence, keyboard-visible navigation, and all target viewport widths.
  const html = page.locator('html')
  await page.getByRole('button', { name: 'Koyu temaya geç' }).click()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByText(/^\d+ aktif yurt sakini$/)).toBeVisible()
  await page.screenshot({ path: path.join(evidence, 'dashboard-dark-after-uat.png'), fullPage: true })
  await page.getByRole('button', { name: 'Açık temaya geç' }).click()
  await expect(html).toHaveAttribute('data-theme', 'light')

  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('button', { name: 'Menüyü aç' }).click()
  await expect(page.getByRole('link', { name: 'Öğrenciler', exact: true })).toBeVisible()
  await expect(page.locator('.sidebar')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
  await page.screenshot({ path: path.join(evidence, 'mobile-navigation-after-uat.png'), fullPage: true })
})
