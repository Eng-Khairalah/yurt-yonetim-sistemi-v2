import { expect, test } from '@playwright/test'

test('renders the Turkish sign-in page when no session exists', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Tekrar hoş geldiniz' })).toBeVisible()
  await expect(page.getByLabel('Kullanıcı adı')).toBeVisible()
  await expect(page.getByLabel('Parola')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeEnabled()
})

test('supports keyboard navigation with a visible focus indicator', async ({ page }) => {
  await page.goto('/login')
  const userName = page.getByLabel('Kullanıcı adı')
  const password = page.getByLabel('Parola')
  const submit = page.getByRole('button', { name: 'Giriş yap' })

  await page.keyboard.press('Tab')
  await expect(userName).toBeFocused()
  await expect(userName).toHaveCSS('outline-width', '2px')
  await page.keyboard.press('Tab')
  await expect(password).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(submit).toBeFocused()
  await expect(submit).toHaveCSS('outline-width', '2px')
})
