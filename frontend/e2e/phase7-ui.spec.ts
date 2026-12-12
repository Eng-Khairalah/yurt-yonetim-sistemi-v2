import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const evidence = path.resolve(process.cwd(), '..', 'docs', 'screenshots', 'phase7', 'after')
const widths = [360, 390, 768, 1024, 1440, 1920]

async function navigateTo(page: Page, label: string) {
  const link = page.locator('.sidebar').getByRole('link', { name: label, exact: true })
  await expect(link).toBeVisible()
  await link.click()
}

async function themeContrast(page: Page) {
  return page.evaluate(() => {
    const styles = getComputedStyle(document.documentElement)
    const channels = (color: string) => {
      if (color.startsWith('#')) {
        const values = color.slice(1).match(/../gu)!.map((value) => Number.parseInt(value, 16) / 255)
        return values
      }
      return color.match(/[\d.]+/gu)!.slice(0, 3).map((value) => Number(value) / 255)
    }
    const luminance = (color: string) => {
      const [red, green, blue] = channels(color).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }
    const ratio = (foreground: string, background: string) => {
      const [lighter, darker] = [luminance(foreground), luminance(background)].sort((left, right) => right - left)
      return (lighter + 0.05) / (darker + 0.05)
    }
    const secondary = styles.getPropertyValue('--text-secondary').trim()
    const brand = styles.getPropertyValue('--brand').trim()
    return {
      secondaryText: ratio(secondary, styles.backgroundColor),
      primaryControl: ratio('#ffffff', brand),
    }
  })
}

test('Phase 7 visual and keyboard QA across responsive widths', async ({ page }) => {
  const userName = process.env.YYS_STRESS_ADMIN_USER
  const password = process.env.YYS_STRESS_ADMIN_PASSWORD
  if (!userName || !password) throw new Error('Set the local stress-test admin environment values.')

  mkdirSync(evidence, { recursive: true })
  const pageErrors: string[] = []
  const failedApiResponses: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.startsWith('/api/v1/') && response.status() >= 500) {
      failedApiResponses.push(`${response.status()} ${new URL(response.url()).pathname}`)
    }
  })

  await page.goto('/login')
  await page.getByLabel('Kullanıcı adı').fill(userName)
  await page.getByLabel('Parola').fill(password)
  await page.getByRole('button', { name: 'Giriş yap' }).click()
  await expect(page).toHaveURL(/\/dashboard$/u)
  await expect(page.getByRole('heading', { name: 'Genel bakış' })).toBeVisible()
  await expect(page.getByText('Güncel bilgiler getiriliyor...')).toHaveCount(0)
  await expect(page.locator('.recharts-area-curve')).toBeVisible()
  const lightContrast = await themeContrast(page)
  expect(lightContrast.secondaryText).toBeGreaterThanOrEqual(4.5)
  expect(lightContrast.primaryControl).toBeGreaterThanOrEqual(4.5)

  for (const width of widths) {
    await page.setViewportSize({ width, height: 960 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.screenshot({ path: path.join(evidence, 'dashboard-light.png') })

  await navigateTo(page, 'Öğrenciler')
  await expect(page.getByRole('heading', { name: 'Öğrenciler' })).toBeVisible()
  await page.getByRole('button', { name: 'Yeni öğrenci' }).click()
  await page.getByRole('button', { name: 'Öğrenciyi kaydet' }).click()
  await expect(page.getByText('Öğrenci numarası zorunludur.')).toBeVisible()
  await page.getByRole('button', { name: 'Vazgeç' }).click()
  await page.getByRole('button', { name: 'Yeni öğrenci' }).click()

  const turkishSearch = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/v1/students' && response.status() === 200)
  await page.getByLabel('Öğrenci ara').fill('Aslı')
  await turkishSearch
  await expect(page.getByText('Aslı Aksoy').first()).toBeVisible()
  const lowerTurkishSearch = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/v1/students' && response.status() === 200)
  await page.getByLabel('Öğrenci ara').fill('aslı')
  await lowerTurkishSearch
  await expect(page.getByText('Aslı Aksoy').first()).toBeVisible()
  await page.getByLabel('Öğrenci ara').fill('')
  await expect(page.getByRole('heading', { name: 'Yeni öğrenci kaydı' })).toBeVisible()

  const birthDate = page.getByLabel('Doğum tarihi (isteğe bağlı)')
  const dateButtons = page.getByRole('button', { name: 'Takvimi aç' })
  await dateButtons.nth(1).click()
  const calendar = page.getByRole('dialog', { name: 'Doğum tarihi (isteğe bağlı) takvimi' })
  await calendar.getByLabel('Yıl').fill('2003')
  await calendar.getByLabel('Ay', { exact: true }).selectOption('3')
  await expect(calendar.locator('.localized-calendar-caption')).toHaveText('Nisan 2003')
  const popupBounds = await calendar.boundingBox()
  expect(popupBounds).not.toBeNull()
  expect(popupBounds!.x).toBeGreaterThanOrEqual(0)
  expect(popupBounds!.x + popupBounds!.width).toBeLessThanOrEqual(1440)
  await page.screenshot({ path: path.join(evidence, 'student-date-picker-2003.png') })
  await calendar.getByRole('button', { name: '15 Nisan 2003 Salı' }).click()
  await expect(birthDate).toHaveValue('15.04.2003')
  await birthDate.press('Alt+ArrowDown')
  await expect(calendar).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(birthDate).toHaveValue('16.04.2003')
  await birthDate.fill('29.02.2003')
  await expect(birthDate).toHaveAttribute('aria-invalid', 'true')
  await birthDate.fill('29.02.2004')
  await expect(birthDate).toHaveValue('29.02.2004')

  for (const width of widths) {
    await page.setViewportSize({ width, height: 960 })
    await dateButtons.nth(1).click()
    await expect(calendar).toBeVisible()
    const bounds = await calendar.boundingBox()
    const viewport = page.viewportSize()
    expect(bounds).not.toBeNull()
    expect(viewport).not.toBeNull()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.y).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport!.width)
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport!.height)
    await page.keyboard.press('Escape')
  }
  await page.setViewportSize({ width: 1440, height: 960 })

  await page.getByRole('button', { name: 'Koyu temaya geç' }).click()
  await birthDate.evaluate((input) => input.scrollIntoView({ block: 'center' }))
  await dateButtons.nth(1).click()
  await expect(calendar).toBeVisible()
  await page.screenshot({ path: path.join(evidence, 'student-date-picker-dark.png') })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Açık temaya geç' }).click()

  for (const width of widths) {
    await page.setViewportSize({ width, height: 960 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.screenshot({ path: path.join(evidence, 'student-registration.png') })
  await page.getByRole('button', { name: 'Vazgeç' }).click()
  await expect(page.locator('table tbody tr').first()).toBeVisible()
  await page.screenshot({ path: path.join(evidence, 'students-table.png') })

  await navigateTo(page, 'Kullanıcı Yönetimi')
  await expect(page.getByRole('heading', { name: 'Kullanıcı yönetimi' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sistem ayarları' })).toBeVisible()
  for (const width of widths) {
    await page.setViewportSize({ width, height: 960 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.screenshot({ path: path.join(evidence, 'users-and-settings.png') })

  await page.getByRole('button', { name: 'Koyu temaya geç' }).click()
  await page.goto('/dashboard')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByText('Güncel bilgiler getiriliyor...')).toHaveCount(0)
  await expect(page.locator('.recharts-area-curve')).toBeVisible()
  const darkContrast = await themeContrast(page)
  expect(darkContrast.secondaryText).toBeGreaterThanOrEqual(4.5)
  expect(darkContrast.primaryControl).toBeGreaterThanOrEqual(4.5)
  await page.waitForTimeout(1600)
  await page.screenshot({ path: path.join(evidence, 'dashboard-dark.png') })

  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('button', { name: 'Menüyü aç' }).click()
  await expect(page.locator('.sidebar')).toHaveClass(/open/u)
  await expect(page.locator('.sidebar').getByRole('link', { name: 'Öğrenciler' })).toBeVisible()
  await page.screenshot({ path: path.join(evidence, 'mobile-navigation.png') })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

  expect(pageErrors).toEqual([])
  expect(failedApiResponses).toEqual([])
})
