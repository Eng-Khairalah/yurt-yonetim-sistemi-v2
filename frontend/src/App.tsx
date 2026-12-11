import { lazy, Suspense } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, Route, Routes, useNavigate } from 'react-router'
import { ApiError, api } from './api'
import { LoadingState, PageError } from './components'
import { useToast } from './useToast'
import { AppShell, LoginPage, RoleGuard } from './layout'
import type { RoleCode, Session } from './types'

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const StudentsPage = lazy(() => import('./pages/StudentsPage').then((module) => ({ default: module.StudentsPage })))
const StudentDetailPage = lazy(() => import('./pages/StudentsPage').then((module) => ({ default: module.StudentDetailPage })))
const HousingPage = lazy(() => import('./pages/HousingPage').then((module) => ({ default: module.HousingPage })))
const FinancePage = lazy(() => import('./pages/FinancePage').then((module) => ({ default: module.FinancePage })))
const LeavesPage = lazy(() => import('./pages/LeavesPage').then((module) => ({ default: module.LeavesPage })))
const AccessPage = lazy(() => import('./pages/AccessPage').then((module) => ({ default: module.AccessPage })))
const EmployeesPage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.EmployeesPage })))
const ReportsPage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.ReportsPage })))
const AccountPage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.AccountPage })))
const AdminPage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.AdminPage })))
const AuditPage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.AuditPage })))

const allRoles: RoleCode[] = ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff', 'AccountingStaff', 'SecurityStaff', 'Student']
const housingRoles: RoleCode[] = ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff']
const studentOps: RoleCode[] = ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff']
const financeRoles: RoleCode[] = ['SystemAdministrator', 'DormitoryManager', 'AccountingStaff', 'Student']
const operations: RoleCode[] = ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff']
const accessRoles: RoleCode[] = ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff', 'SecurityStaff', 'Student']
const managerRoles: RoleCode[] = ['SystemAdministrator', 'DormitoryManager']
const reportRoles: RoleCode[] = ['SystemAdministrator', 'DormitoryManager', 'AccountingStaff']

function Gate({ session, roles, children }: { session: Session; roles: RoleCode[]; children: React.ReactNode }) {
  return <RoleGuard session={session} roles={roles}>{children}</RoleGuard>
}

export default function App() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { show } = useToast()
  const sessionQuery = useQuery({ queryKey: ['session'], queryFn: api.session, retry: false })
  const session = sessionQuery.data
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.setQueryData(['session'], null)
      void queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' })
      navigate('/login', { replace: true })
      show('Oturumunuz güvenli şekilde kapatıldı.')
    },
    onError: (error) => show(error instanceof Error ? error.message : 'Çıkış yapılamadı.', 'error'),
  })

  if (sessionQuery.isPending) return <LoadingState label="Oturum doğrulanıyor…" />
  if (!session) {
    const serviceError = sessionQuery.error instanceof ApiError && sessionQuery.error.status !== 401
      ? sessionQuery.error.message
      : undefined
    return <Suspense fallback={<LoadingState label="Sayfa hazırlanıyor…" />}><Routes>
      <Route path="/login" element={<LoginPage onAuthenticated={(authenticated) => {
        queryClient.setQueryData(['session'], authenticated)
        navigate('/dashboard', { replace: true })
      }} serviceError={serviceError} />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes></Suspense>
  }

  return (
    <Suspense fallback={<LoadingState label="Sayfa hazırlanıyor…" />}><Routes>
      <Route element={<AppShell session={session} onLogout={() => logout.mutate()} />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Gate session={session} roles={allRoles}><DashboardPage session={session} /></Gate>} />
        <Route path="/students" element={<Gate session={session} roles={studentOps}><StudentsPage /></Gate>} />
        <Route path="/students/:studentId" element={<Gate session={session} roles={[...studentOps, 'Student']}><StudentDetailPage session={session} /></Gate>} />
        <Route path="/profile" element={session.studentId ? <Navigate to={`/students/${session.studentId}`} replace /> : <PageError title="Öğrenci profili bulunamadı" description="Bu hesaba bağlı öğrenci kaydı bulunmuyor." />} />
        <Route path="/housing" element={<Gate session={session} roles={housingRoles}><HousingPage /></Gate>} />
        <Route path="/finance" element={<Gate session={session} roles={financeRoles}><FinancePage session={session} /></Gate>} />
        <Route path="/leaves" element={<Gate session={session} roles={operations.concat(['Student'])}><LeavesPage session={session} /></Gate>} />
        <Route path="/access" element={<Gate session={session} roles={accessRoles}><AccessPage session={session} /></Gate>} />
        <Route path="/employees" element={<Gate session={session} roles={managerRoles}><EmployeesPage /></Gate>} />
        <Route path="/reports" element={<Gate session={session} roles={reportRoles}><ReportsPage session={session} /></Gate>} />
        <Route path="/admin" element={<Gate session={session} roles={['SystemAdministrator']}><AdminPage session={session} /></Gate>} />
        <Route path="/audit" element={<Gate session={session} roles={['SystemAdministrator']}><AuditPage /></Gate>} />
        <Route path="/account" element={<AccountPage session={session} />} />
        <Route path="*" element={<PageError />} />
      </Route>
    </Routes></Suspense>
  )
}
