import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('browser API authentication', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.restoreAllMocks()
  })

  it('refreshes CSRF tokens when login and logout change the identity', async () => {
    const session = JSON.stringify({ userId: 7, userName: 'admin', studentId: null, roles: ['SystemAdministrator'] })
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'anonymous-csrf' }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(session, { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'authenticated-csrf' }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ studentId: 9 }), { status: 201, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'next-anonymous-csrf' }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(session, { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)
    const { api } = await import('./api')

    const firstSession = await api.login('admin', 'correct horse battery staple')
    await api.createStudent({})
    await api.logout()
    const secondSession = await api.login('admin', 'correct horse battery staple')

    expect(firstSession.userId).toBe(7)
    expect(secondSession.userId).toBe(7)
    expect(fetchMock).toHaveBeenCalledTimes(9)
    const firstLogin = fetchMock.mock.calls[1]?.[1] as RequestInit
    const studentCreate = fetchMock.mock.calls[4]?.[1] as RequestInit
    const logout = fetchMock.mock.calls[5]?.[1] as RequestInit
    const nextLogin = fetchMock.mock.calls[7]?.[1] as RequestInit
    expect(firstLogin.credentials).toBe('include')
    expect(new Headers(firstLogin.headers).get('X-XSRF-TOKEN')).toBe('anonymous-csrf')
    expect(new Headers(studentCreate.headers).get('X-XSRF-TOKEN')).toBe('authenticated-csrf')
    expect(new Headers(logout.headers).get('X-XSRF-TOKEN')).toBe('authenticated-csrf')
    expect(new Headers(nextLogin.headers).get('X-XSRF-TOKEN')).toBe('next-anonymous-csrf')
  })
})