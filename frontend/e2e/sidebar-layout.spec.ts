import { expect, test, type Page } from '@playwright/test'

async function openSidebar(page: Page, width: number, height: number, role = 'SystemAdministrator') {
  await page.setViewportSize({ width, height })
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/auth/me')) {
      await route.fulfill({ json: {
        userId: 1, userName: 'Demo', roles: [role], studentId: role === 'Student' ? 1 : null,
      } })
    } else if (path.endsWith('/leaves')) {
      await route.fulfill({ json: { items: [], page: 1, pageSize: 25, totalCount: 0 } })
    } else {
      await route.abort()
    }
  })
  await page.goto('/leaves')
  const sidebar = page.getByRole('complementary')
  if (width <= 850) {
    await expect(sidebar).not.toBeInViewport()
    await page.getByRole('button', { name: 'Menüyü aç' }).click()
  }
  await expect(sidebar).toBeInViewport({ ratio: 0.99 })
  await expect(sidebar.locator('.nav-link.active[aria-current="page"]')).toHaveAttribute('href', '/leaves')
  return sidebar
}

for (const width of [360, 390, 768, 1024, 1440, 1920]) {
  test(`sidebar uses the full height and keeps navigation reachable at ${width}px`, async ({ page }) => {
    const sidebar = await openSidebar(page, width, 1152)
    const navigation = sidebar.getByRole('navigation', { name: 'Ana menü' })
    const account = sidebar.getByRole('link', { name: 'Hesap ve parola' })
    const footer = sidebar.locator('.sidebar-footer')
    await expect(navigation.getByRole('link', { name: 'Kullanıcı Yönetimi' })).toBeInViewport()
    await expect(footer).toBeInViewport({ ratio: 1 })
    expect(await sidebar.evaluate((element) => element.clientHeight)).toBe(1152)
    expect(await sidebar.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1)
    expect(await footer.evaluate((element) => innerHeight - element.getBoundingClientRect().bottom)).toBeLessThan(32)
    expect(await navigation.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1)
    const clipped = await sidebar.locator('.nav-link, .nav-group-toggle').evaluateAll((labels) =>
      labels.filter((label) => label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1)
        .map((label) => label.textContent))
    expect(clipped).toEqual([])

    if (width > 850) {
      const expandedWidth = await sidebar.evaluate((element) => element.clientWidth)
      await sidebar.getByRole('button', { name: 'Menüyü daralt' }).click()
      await expect(sidebar.getByRole('button', { name: 'Menüyü genişlet' })).toBeVisible()
      expect(await sidebar.evaluate((element) => element.clientWidth)).toBeLessThan(expandedWidth)
      await expect(sidebar.locator('.nav-link.active')).toHaveAttribute('title', 'İzin İşlemleri')
      await expect(sidebar.getByTitle('İşlem Geçmişi')).toBeInViewport()
      expect(await sidebar.locator('.account-link').evaluate((element) =>
        innerHeight - element.getBoundingClientRect().bottom)).toBeLessThan(32)
      expect(await navigation.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1)
      await sidebar.getByRole('button', { name: 'Menüyü genişlet' }).click()
      await expect(footer).toBeVisible()
    }

    // Below the menu's natural height, only the entire sidebar should scroll.
    await page.setViewportSize({ width, height: 520 })
    expect(await sidebar.evaluate((element) => element.scrollHeight)).toBeGreaterThan(520)
    expect(await navigation.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1)
    await footer.scrollIntoViewIfNeeded()
    await expect(footer).toBeInViewport({ ratio: 0.99 })
    expect(await sidebar.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
    await expect(account).toBeInViewport()
    await account.click()
    await expect(page.getByRole('heading', { name: 'Hesap ve güvenlik' })).toBeVisible()
    if (width <= 850) await expect(sidebar).not.toBeInViewport()
  })
}

test('the shorter student menu fits at a regular phone height and hides admin routes', async ({ page }) => {
  const sidebar = await openSidebar(page, 390, 844, 'Student')
  await expect(sidebar.getByRole('link', { name: 'Profilim' })).toBeInViewport()
  await expect(sidebar.getByRole('link', { name: 'Kullanıcı Yönetimi' })).toHaveCount(0)
  await expect(sidebar.getByRole('link', { name: 'İşlem Geçmişi' })).toHaveCount(0)
  await expect(sidebar.locator('.sidebar-footer')).toBeInViewport({ ratio: 1 })
  expect(await sidebar.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1)
  expect(await sidebar.locator('.nav-list').evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1)
})
