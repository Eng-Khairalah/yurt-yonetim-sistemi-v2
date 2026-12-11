import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'
import { AppShell } from './layout'
import type { Session } from './types'

const session: Session = { userId: 1, userName: 'admin', studentId: null, roles: ['SystemAdministrator'] }

function renderShell() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<AppShell session={session} onLogout={vi.fn()} />}>
            <Route path="*" element={<><h1>Genel Bakış</h1><LocationProbe /></>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function LocationProbe() {
  const location = useLocation()
  return <span data-testid="current-path">{location.pathname}</span>
}

describe('AppShell theme', () => {
  beforeEach(() => {
    cleanup()
    vi.restoreAllMocks()
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it('toggles the theme and restores the saved preference', async () => {
    const firstRender = renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Koyu temaya geç' }))
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(window.localStorage.getItem('yys-theme')).toBe('dark')
    })
    firstRender.unmount()

    document.documentElement.dataset.theme = window.localStorage.getItem('yys-theme') ?? 'light'
    renderShell()
    expect(screen.getByRole('button', { name: 'Açık temaya geç' })).toBeInTheDocument()
  })

  it('opens the Ctrl+K command palette and navigates to a matching page', async () => {
    vi.spyOn(api, 'students').mockResolvedValue({ items: [], page: 1, pageSize: 8, totalCount: 0 })
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const dialog = screen.getByRole('dialog', { name: 'Hızlı arama ve gezinme' })
    const search = screen.getByRole('combobox', { name: 'Sayfaları ve öğrencileri ara' })
    fireEvent.change(search, { target: { value: 'Mali' } })
    fireEvent.keyDown(search, { key: 'Enter' })
    await waitFor(() => expect(screen.getByTestId('current-path')).toHaveTextContent('/finance'))
    expect(dialog).not.toBeInTheDocument()
  })

  it('collapses navigation groups and persists the desktop icon-only mode', async () => {
    renderShell()
    const studentGroup = screen.getByRole('button', { name: 'Öğrenciler' })
    expect(studentGroup).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(studentGroup)
    expect(screen.queryByRole('link', { name: 'Öğrenciler' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Menüyü daralt' }))
    await waitFor(() => expect(window.localStorage.getItem('yys-sidebar-collapsed')).toBe('true'))
    expect(document.querySelector('.sidebar')).toHaveClass('collapsed')
  })
})
