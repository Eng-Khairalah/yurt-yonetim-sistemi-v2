import type {
  AccessLog,
  AuditLog,
  AvailableBed,
  Dashboard,
  Employee,
  FeeBalancePage,
  FeeType,
  FinancialDay,
  HousingSummary,
  LeaveRequest,
  LookupItem,
  InfrastructureCatalog,
  ManagedBed,
  StudentLookup,
  OccupancyRow,
  PageResult,
  PaymentRecord,
  ProblemDetails,
  Role,
  Room,
  Session,
  Student,
  StudentDashboard,
  StudentHistory,
  SystemSetting,
  User,
} from './types'

const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:5055'
let csrfToken: string | null = null

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken
  const response = await fetch(`${baseUrl}/api/v1/auth/csrf`, { credentials: 'include' })
  if (!response.ok) throw new ApiError('Güvenlik anahtarı alınamadı.', response.status)
  const payload = (await response.json()) as { token: string }
  csrfToken = payload.token
  return payload.token
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) {
    headers.set('X-XSRF-TOKEN', await getCsrfToken())
  }
  const response = await fetch(`${baseUrl}/api/v1${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  })
  if (response.status === 204) return undefined as T
  const payload = (await response.json().catch(() => null)) as ProblemDetails | T | null
  if (!response.ok) {
    const problem = payload as ProblemDetails | null
    throw new ApiError(problem?.detail ?? problem?.title ?? 'İşlem tamamlanamadı.', response.status)
  }
  return payload as T
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
})

export const api = {
  session: () => request<Session>('/auth/me'),
  async login(userName: string, password: string) {
    csrfToken = null
    await getCsrfToken()
    await request<void>('/auth/login', json('POST', { userName, password }))
    csrfToken = null
    return request<Session>('/auth/me')
  },
  async logout() {
    await request<void>('/auth/logout', json('POST'))
    csrfToken = null
  },
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('/auth/password', json('POST', { currentPassword, newPassword })),
  dashboard: () => request<Dashboard | StudentDashboard>('/dashboard'),
  students: (search: string, page: number, pageSize = 25) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) params.set('search', search.trim())
    return request<PageResult<Student>>(`/students?${params}`)
  },
  student: (studentId: number) => request<Student>(`/students/${studentId}`),
  studentHistory: (studentId: number) => request<StudentHistory>(`/students/${studentId}/history`),
  universities: () => request<LookupItem[]>('/lookups/universities'),
  departments: (universityId: number) => request<LookupItem[]>(`/lookups/departments?universityId=${universityId}`),
  studentOptions: (search = '', page = 1, pageSize = 10, placement?: 'placed' | 'unplaced') => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) params.set('search', search.trim())
    if (placement) params.set('placement', placement)
    return request<PageResult<StudentLookup>>(`/lookups/students?${params}`)
  },
  createStudent: (body: Record<string, unknown>) => request<{ studentId: number }>('/students', json('POST', body)),
  updateStudent: (studentId: number, body: Record<string, unknown>) =>
    request<void>(`/students/${studentId}`, json('PUT', body)),
  createStudentAccount: (studentId: number, body: { userName: string; password: string }) =>
    request<{ studentId: number; userName: string }>(`/students/${studentId}/account`, json('POST', body)),
  setStudentStatus: (studentId: number, status: string) =>
    request<void>(`/students/${studentId}/status`, json('PUT', { status })),
  rooms: (search = '', page = 1, pageSize = 25) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) params.set('search', search.trim())
    return request<PageResult<Room>>(`/rooms?${params}`)
  },
  housingSummary: () => request<HousingSummary>('/housing/summary'),
  infrastructureCatalog: () => request<InfrastructureCatalog>('/infrastructure/catalog'),
  managedBeds: (search = '', page = 1, pageSize = 25) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) params.set('search', search.trim())
    return request<PageResult<ManagedBed>>(`/beds?${params}`)
  },
  createDormitory: (body: Record<string, unknown>) => request<{ dormitoryId: number }>('/dormitories', json('POST', body)),
  createBuilding: (body: Record<string, unknown>) => request<{ buildingId: number }>('/buildings', json('POST', body)),
  createFloor: (body: Record<string, unknown>) => request<{ floorId: number }>('/floors', json('POST', body)),
  createRoom: (body: Record<string, unknown>) => request<{ roomId: number }>('/rooms', json('POST', body)),
  setRoomState: (roomId: number, maintenanceStatus: string, isActive: boolean) =>
    request<void>(`/rooms/${roomId}/operational-state`, json('PUT', { maintenanceStatus, isActive })),
  setBedState: (bedId: number, status: string) => request<void>(`/beds/${bedId}/state`, json('PUT', { status })),
  availableBeds: (search = '', page = 1, pageSize = 10) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) params.set('search', search.trim())
    return request<PageResult<AvailableBed>>(`/beds/available?${params}`)
  },
  assign: (studentId: number, bedId: number, startDate?: string) =>
    request<{ placementId: number }>('/placements', json('POST', { studentId, bedId, startDate: startDate || null })),
  transfer: (studentId: number, destinationBedId: number, reason: string, effectiveDate?: string) =>
    request<{ placementId: number }>('/transfers', json('POST', { studentId, destinationBedId, reason, effectiveDate: effectiveDate || null })),
  balances: (studentId?: number, search = '', page = 1, pageSize = 25) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (studentId !== undefined) params.set('studentId', String(studentId))
    if (search.trim()) params.set('search', search.trim())
    return request<FeeBalancePage>(`/fees/balances?${params}`)
  },
  feeTypes: () => request<FeeType[]>('/fees/types'),
  createFee: (body: Record<string, unknown>) => request<{ studentFeeId: number }>('/fees', json('POST', body)),
  recordPayment: (body: Record<string, unknown>) => request<{ paymentId: number }>('/payments', json('POST', body)),
  payments: (studentId?: number, search = '', page = 1, pageSize = 25) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (studentId !== undefined) params.set('studentId', String(studentId))
    if (search.trim()) params.set('search', search.trim())
    return request<PageResult<PaymentRecord>>(`/payments?${params}`)
  },
  reversePayment: (paymentId: number, body: { receiptNumber: string; reason: string }) =>
    request<{ reversalId: number }>(`/payments/${paymentId}/reversal`, json('POST', body)),
  leaves: (status?: string, studentId?: number, search = '', page = 1, pageSize = 25) => {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (status) query.set('status', status)
    if (studentId) query.set('studentId', String(studentId))
    if (search.trim()) query.set('search', search.trim())
    return request<PageResult<LeaveRequest>>(`/leaves?${query}`)
  },
  requestLeave: (body: Record<string, unknown>) => request<{ leaveRequestId: number }>('/leaves', json('POST', body)),
  reviewLeave: (id: number, decision: string, reviewNote?: string) =>
    request<void>(`/leaves/${id}/review`, json('POST', { decision, reviewNote: reviewNote || null })),
  cancelLeave: (id: number) => request<void>(`/leaves/${id}/cancel`, json('POST')),
  accessLogs: (studentId?: number, page = 1, pageSize = 25, search = '', from?: string, to?: string) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (studentId !== undefined) params.set('studentId', String(studentId))
    if (search.trim()) params.set('search', search.trim())
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    return request<PageResult<AccessLog>>(`/access-logs?${params}`)
  },
  recordAccess: (body: Record<string, unknown>) => request<{ accessLogId: number }>('/access-logs', json('POST', body)),
  employees: (search = '', page = 1, pageSize = 25) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) params.set('search', search.trim())
    return request<PageResult<Employee>>(`/employees?${params}`)
  },
  dormitories: () => request<LookupItem[]>('/lookups/dormitories'),
  positions: () => request<LookupItem[]>('/lookups/positions'),
  createEmployee: (body: Record<string, unknown>) => request<{ employeeId: number }>('/employees', json('POST', body)),
  updateEmployeeAssignment: (employeeId: number, body: Record<string, unknown>) =>
    request<void>(`/employees/${employeeId}/assignment`, json('PUT', body)),
  setEmployeeStatus: (employeeId: number, employmentStatus: string) =>
    request<void>(`/employees/${employeeId}/status`, json('PUT', { employmentStatus })),
  departure: (studentId: number, departedAtUtc: string, reason: string) =>
    request<{ departureId: number }>(`/departures/${studentId}`, json('POST', { departedAtUtc, reason })),
  occupancy: () => request<OccupancyRow[]>('/reports/occupancy'),
  financial: (from: string, to: string) =>
    request<FinancialDay[]>(`/reports/financial?from=${from}&to=${to}`),
  users: (search = '', page = 1, pageSize = 25) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) params.set('search', search.trim())
    return request<PageResult<User>>(`/users?${params}`)
  },
  roles: () => request<Role[]>('/roles'),
  createUser: (body: Record<string, unknown>) => request<{ userId: number }>('/users', json('POST', body)),
  setUserStatus: (userId: number, isActive: boolean) =>
    request<void>(`/users/${userId}/status`, json('PUT', { isActive })),
  setUserRole: (userId: number, roleCode: string, assign: boolean) =>
    request<void>(`/users/${userId}/roles?assign=${assign}`, json('PUT', { roleCode })),
  auditLogs: (search = '', page = 1, pageSize = 25) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) params.set('search', search.trim())
    return request<PageResult<AuditLog>>(`/audit-logs?${params}`)
  },
  settings: () => request<SystemSetting[]>('/settings'),
  setSetting: (key: string, value: string) => request<void>(`/settings/${encodeURIComponent(key)}`, json('PUT', { settingValue: value })),
}
