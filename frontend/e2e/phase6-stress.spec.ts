import { expect, test, type Page } from '@playwright/test'

async function navigateTo(page: Page, label: string) {
  const link = page.locator('.sidebar').getByRole('link', { name: label, exact: true })
  await expect(link).toBeVisible()
  await link.click()
}

test('stress dataset dashboard and high-volume pages stay usable', async ({ page }) => {
  const userName = process.env.YYS_STRESS_ADMIN_USER
  const password = process.env.YYS_STRESS_ADMIN_PASSWORD
  if (!userName || !password) throw new Error('Set the local stress-test admin environment values.')

  const pageErrors: string[] = []
  const apiTimings: Array<{ path: string; milliseconds: number; status: number }> = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('requestfinished', async (request) => {
    const url = new URL(request.url())
    if (!url.pathname.startsWith('/api/v1/')) return
    const response = await request.response()
    const timing = request.timing()
    if (response && timing.responseEnd >= 0) {
      apiTimings.push({ path: url.pathname, milliseconds: timing.responseEnd - timing.startTime, status: response.status() })
    }
  })

  await page.goto('/login')
  await page.getByLabel('Kullanıcı adı').fill(userName)
  await page.getByLabel('Parola').fill(password)
  await page.getByRole('button', { name: 'Giriş yap' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Genel bakış' })).toBeVisible()

  await navigateTo(page, 'Öğrenciler')
  await expect(page.getByRole('heading', { name: 'Öğrenciler' })).toBeVisible()
  await expect(page.locator('table tbody tr').first()).toBeVisible()

  await navigateTo(page, 'Ücret ve Ödemeler')
  await expect(page.getByRole('heading', { name: 'Ücret ve ödemeler' })).toBeVisible()
  await expect(page.locator('table tbody tr').first()).toBeVisible()

  await navigateTo(page, 'Giriş ve Çıkış')
  await expect(page.getByRole('heading', { name: 'Giriş ve çıkış kayıtları' })).toBeVisible()
  await expect(page.locator('table tbody tr').first()).toBeVisible()

  await navigateTo(page, 'Raporlar')
  await expect(page.getByRole('heading', { name: 'Raporlar ve analizler' })).toBeVisible()
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Genel bakış' })).toBeVisible()
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }

  const apiBaseUrl = process.env.YYS_STRESS_API_BASE_URL ?? 'http://localhost:5057'
  const burst = await page.evaluate(async (baseUrl) => {
    const routes = [
      '/api/v1/dashboard',
      '/api/v1/students?page=1&pageSize=100',
      '/api/v1/fees/balances?page=1&pageSize=100',
      '/api/v1/payments?page=1&pageSize=100',
      '/api/v1/access-logs?page=1&pageSize=100',
      '/api/v1/reports/occupancy',
      '/api/v1/reports/financial?from=2026-01-01&to=2026-12-31',
    ]
    const requests = Array.from({ length: 4 }, () => routes).flat()
    const started = performance.now()
    const measurements = await Promise.all(requests.map(async (route) => {
      const requestStarted = performance.now()
      const response = await fetch(`${baseUrl}${route}`, { credentials: 'include' })
      await response.arrayBuffer()
      return { path: new URL(route, baseUrl).pathname, status: response.status, milliseconds: performance.now() - requestStarted }
    }))
    const sorted = measurements.map((item) => item.milliseconds).sort((left, right) => left - right)
    const endpointTimes = new Map()
    for (const item of measurements) {
      const values = endpointTimes.get(item.path) ?? []
      values.push(item.milliseconds)
      endpointTimes.set(item.path, values)
    }
    return {
      requestCount: measurements.length,
      failures: measurements.filter((item) => item.status !== 200).length,
      elapsedMilliseconds: Math.round(performance.now() - started),
      p50Milliseconds: Math.round(sorted[Math.ceil(sorted.length * 0.5) - 1]),
      p95Milliseconds: Math.round(sorted[Math.ceil(sorted.length * 0.95) - 1]),
      maxMilliseconds: Math.round(sorted[sorted.length - 1]),
      endpoints: Array.from(endpointTimes, ([path, values]) => {
        const ordered = values.sort((left, right) => left - right)
        return {
          path,
          p50Milliseconds: Math.round(ordered[Math.ceil(ordered.length * 0.5) - 1]),
          maxMilliseconds: Math.round(ordered[ordered.length - 1]),
        }
      }),
    }
  }, apiBaseUrl)
  expect(burst.requestCount).toBe(28)
  expect(burst.failures).toBe(0)
  await expect.poll(() => apiTimings.length).toBeGreaterThanOrEqual(burst.requestCount)
  console.log(`Concurrent API read burst: ${burst.requestCount} requests in ${burst.elapsedMilliseconds} ms; no failed responses.`)
  console.log(`Concurrent per-request time: p50 ${burst.p50Milliseconds} ms, p95 ${burst.p95Milliseconds} ms, max ${burst.maxMilliseconds} ms.`)
  for (const endpoint of burst.endpoints) {
    console.log(`${endpoint.path}: concurrent p50 ${endpoint.p50Milliseconds} ms, max ${endpoint.maxMilliseconds} ms.`)
  }

  expect(pageErrors).toEqual([])
  expect(apiTimings.filter((timing) => timing.status >= 500)).toEqual([])
  expect(apiTimings.some((timing) => timing.path === '/api/v1/dashboard')).toBe(true)
  expect(apiTimings.some((timing) => timing.path === '/api/v1/students')).toBe(true)
  expect(apiTimings.some((timing) => timing.path === '/api/v1/payments')).toBe(true)
  expect(apiTimings.some((timing) => timing.path === '/api/v1/access-logs')).toBe(true)
  console.log(`Stress UI smoke passed with ${apiTimings.length} API responses; no page errors or 5xx responses.`)
})
