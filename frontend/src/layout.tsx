import { useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  Activity, ArrowLeftRight, Building2, ChartNoAxesCombined, ChevronRight,
  ClipboardList, DoorOpen, GraduationCap, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck,
  Moon, Sun, Users, WalletCards, X,
} from 'lucide-react'
import { api, ApiError } from './api'
import { Button, Field, PageError } from './components'
import { CommandPalette, type CommandPage } from './command-palette'
import { useToast } from './useToast'
import type { RoleCode, Session } from './types'

const topbarDate = new Intl.DateTimeFormat('tr-TR-u-nu-latn', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  weekday: 'long',
})

const navItems = [
  { to: '/dashboard', label: 'Genel Bakış', group: 'Genel', icon: LayoutDashboard, roles: ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff', 'AccountingStaff', 'SecurityStaff', 'Student'] },
  { to: '/students', label: 'Öğrenciler', group: 'Öğrenciler', icon: GraduationCap, roles: ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff'] },
  { to: '/housing', label: 'Yurt ve Odalar', group: 'Barınma', icon: Building2, roles: ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff'] },
  { to: '/finance', label: 'Ücret ve Ödemeler', group: 'Mali İşler', icon: WalletCards, roles: ['SystemAdministrator', 'DormitoryManager', 'AccountingStaff', 'Student'] },
  { to: '/leaves', label: 'İzin İşlemleri', group: 'Günlük Operasyon', icon: ClipboardList, roles: ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff', 'Student'] },
  { to: '/access', label: 'Giriş ve Çıkış', group: 'Günlük Operasyon', icon: DoorOpen, roles: ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff', 'SecurityStaff', 'Student'] },
  { to: '/employees', label: 'Personel', group: 'Personel', icon: Users, roles: ['SystemAdministrator', 'DormitoryManager'] },
  { to: '/reports', label: 'Raporlar', group: 'Raporlama', icon: ChartNoAxesCombined, roles: ['SystemAdministrator', 'DormitoryManager', 'AccountingStaff'] },
  { to: '/admin', label: 'Kullanıcı Yönetimi', group: 'Yönetim', icon: ShieldCheck, roles: ['SystemAdministrator'] },
  { to: '/audit', label: 'İşlem Geçmişi', group: 'Yönetim', icon: Activity, roles: ['SystemAdministrator'] },
] satisfies { to: string; label: string; group: string; icon: typeof LayoutDashboard; roles: RoleCode[] }[]

const loginSchema = z.object({
  userName: z.string().min(1, 'Kullanıcı adı zorunludur.'),
  password: z.string().min(1, 'Parola zorunludur.'),
})
type LoginValues = z.infer<typeof loginSchema>

const bootstrapSchema = z.object({
  token: z.string().min(1, 'Kurulum anahtarı zorunludur.'),
  userName: z.string().min(3, 'Kullanıcı adı en az 3 karakter olmalıdır.'),
  email: z.email('Geçerli e-posta adresi girin.'),
  password: z.string().min(12, 'Parola en az 12 karakter olmalıdır.'),
})
type BootstrapValues = z.infer<typeof bootstrapSchema>

export function LoginPage({ onAuthenticated, serviceError }: {
  onAuthenticated: (session: Session) => void
  serviceError?: string | undefined
}) {
  const bootstrapAvailable = import.meta.env.DEV
  const [mode, setMode] = useState<'login' | 'bootstrap'>('login')
  const [error, setError] = useState<string | null>(serviceError ?? null)
  const loginForm = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })
  const bootstrapForm = useForm<BootstrapValues>({ resolver: zodResolver(bootstrapSchema) })
  const login = useMutation({
    mutationFn: (values: LoginValues) => api.login(values.userName, values.password),
    onSuccess: onAuthenticated,
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Oturum açılamadı.'),
  })
  const bootstrap = useMutation({
    mutationFn: async (values: BootstrapValues) => {
      const csrfResponse = await fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:5055'}/api/v1/auth/csrf`, { credentials: 'include' })
      if (!csrfResponse.ok) throw new ApiError('Güvenlik anahtarı alınamadı.', csrfResponse.status)
      const { token: csrf } = (await csrfResponse.json()) as { token: string }
      const response = await fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:5055'}/api/v1/auth/bootstrap`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': csrf }, body: JSON.stringify(values),
      })
      if (!response.ok) {
        const problem = (await response.json().catch(() => ({}))) as { detail?: string; title?: string }
        throw new Error(problem.detail ?? problem.title ?? 'İlk yönetici oluşturulamadı.')
      }
    },
    onSuccess: () => { setMode('login'); setError('İlk yönetici oluşturuldu. Şimdi giriş yapabilirsiniz.') },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'İlk yönetici oluşturulamadı.'),
  })

  return (
    <main className="login-layout">
      <section className="login-art" aria-label="YYS tanıtımı">
        <div className="login-brand"><span className="login-brand-mark"><Building2 size={21} /></span><span>Yurt Yönetim Sistemi</span></div>
        <div className="login-headline">
          <p className="eyebrow">YYS · YURT YÖNETİM SİSTEMİ</p>
          <h1>Yurt operasyonlarınız, tek çalışma alanında.</h1>
          <p>Öğrenci yaşamını, oda planlamasını ve günlük süreçleri güvenle yönetin.</p>
          <div className="login-illustration" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <span className="login-tower" key={i} />)}</div>
        </div>
        <div className="login-foot">Ankara · Güvenli yönetim platformu</div>
      </section>
      <section className="login-form-wrap">
        <form className="login-form" onSubmit={mode === 'login' ? loginForm.handleSubmit((v) => { setError(null); login.mutate(v) }) : bootstrapForm.handleSubmit((v) => { setError(null); bootstrap.mutate(v) })}>
          <p className="eyebrow">{mode === 'login' ? 'YÖNETİM PANELİ' : 'İLK KURULUM'}</p>
          <h2>{mode === 'login' ? 'Tekrar hoş geldiniz' : 'Yönetici hesabı oluşturun'}</h2>
          <p className="login-subtitle">{mode === 'login' ? 'Devam etmek için hesabınıza giriş yapın.' : 'Yalnızca ilk kurulumda bir sistem yöneticisi oluşturulur.'}</p>
          {mode === 'login' ? (
            <div className="login-fields">
              <Field label="Kullanıcı adı" error={loginForm.formState.errors.userName?.message}>
                <input autoComplete="username" placeholder="Kullanıcı adınız" {...loginForm.register('userName')} />
              </Field>
              <Field label="Parola" error={loginForm.formState.errors.password?.message}>
                <input autoComplete="current-password" type="password" placeholder="Parolanız" {...loginForm.register('password')} />
              </Field>
            </div>
          ) : bootstrapAvailable ? (
            <div className="login-fields">
              <Field label="Kurulum anahtarı" error={bootstrapForm.formState.errors.token?.message}><input type="password" autoComplete="off" {...bootstrapForm.register('token')} /></Field>
              <Field label="Kullanıcı adı" error={bootstrapForm.formState.errors.userName?.message}><input autoComplete="username" {...bootstrapForm.register('userName')} /></Field>
              <Field label="E-posta" error={bootstrapForm.formState.errors.email?.message}><input type="email" autoComplete="email" {...bootstrapForm.register('email')} /></Field>
              <Field label="Parola (en az 12 karakter)" error={bootstrapForm.formState.errors.password?.message}><input type="password" autoComplete="new-password" {...bootstrapForm.register('password')} /></Field>
            </div>
          ) : null}
          {error && <div className="login-error" role="alert">{error}</div>}
          <Button className="login-submit" type="submit" disabled={login.isPending || bootstrap.isPending}>
            {login.isPending || bootstrap.isPending ? 'İşleniyor…' : mode === 'login' ? 'Giriş yap' : 'Yönetici hesabını oluştur'}
          </Button>
          {mode === 'login' ? (
            bootstrapAvailable && <button className="login-switch" type="button" onClick={() => { setError(null); setMode('bootstrap') }}>İlk kurulum mu? Sistem yöneticisi oluşturun</button>
          ) : bootstrapAvailable ? (
            <button className="login-switch" type="button" onClick={() => { setError(null); setMode('login') }}>Giriş ekranına dön</button>
          ) : null}
          <p className="login-security"><ShieldCheck size={14} /> Oturumunuz şifreli ve güvenli bağlantı ile korunur.</p>
        </form>
      </section>
    </main>
  )
}

export function AppShell({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.localStorage.getItem('yys-sidebar-collapsed') === 'true')
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})
  const [commandOpen, setCommandOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
  const location = useLocation()
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('yys-theme', theme)
  }, [theme])
  useEffect(() => {
    window.localStorage.setItem('yys-sidebar-collapsed', String(sidebarCollapsed))
  }, [sidebarCollapsed])
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase('en-US') === 'k') {
        event.preventDefault()
        setCommandOpen(true)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])
  const currentItems = useMemo(() => {
    const items = [...navItems]
    if (session.studentId && session.roles.includes('Student')) {
      items.unshift({ to: `/students/${session.studentId}`, label: 'Profilim', group: 'Öğrenciler', icon: GraduationCap, roles: ['Student'] })
    }
    return items.filter((item) => item.roles.some((role) => session.roles.includes(role)))
  }, [session.roles, session.studentId])
  const groups = useMemo(() => {
    const groupLabels = ['Genel', 'Öğrenciler', 'Barınma', 'Mali İşler', 'Günlük Operasyon', 'Personel', 'Raporlama', 'Yönetim']
    return groupLabels.map((label) => ({ label, items: currentItems.filter((item) => item.group === label) })).filter((group) => group.items.length > 0)
  }, [currentItems])
  const commandPages = useMemo<CommandPage[]>(() => [
    ...currentItems.map(({ to, label, group, icon }) => ({ to, label, group, icon })),
    { to: '/account', label: 'Hesap ve parola', group: 'Ayarlar', icon: ArrowLeftRight },
  ], [currentItems])
  const allowStudentSearch = session.roles.some((role) => ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff'].includes(role))
  const roleLabel = roleName(session.roles[0])
  const initials = session.userName.slice(0, 2).toLocaleUpperCase('tr-TR')
  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <button aria-label="Menüyü kapat" className={`mobile-overlay ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`sidebar ${open ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-head">
          <Link className="brand" to="/dashboard" onClick={() => setOpen(false)} title="Yurt Yönetim Sistemi">
            <span className="brand-mark"><Building2 size={20} /></span>
            <span className="brand-copy"><strong>Yurt Yönetim Sistemi</strong><small>Operasyon paneli</small></span>
          </Link>
          <button className="sidebar-collapse-button" type="button" aria-label={sidebarCollapsed ? 'Menüyü genişlet' : 'Menüyü daralt'} title={sidebarCollapsed ? 'Menüyü genişlet' : 'Menüyü daralt'} onClick={() => setSidebarCollapsed((value) => !value)}>
            {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        </div>
        <p className="nav-label">ÇALIŞMA ALANI</p>
        <nav className="nav-list" aria-label="Ana menü">
          {groups.map((group) => (
            <section className="nav-group" key={group.label} aria-label={group.label}>
              <button className="nav-group-toggle" type="button" aria-expanded={!collapsedGroups[group.label]} onClick={() => setCollapsedGroups((state) => ({ ...state, [group.label]: !state[group.label] }))}>
                <span>{group.label}</span><ChevronRight size={13} className={collapsedGroups[group.label] ? 'group-chevron collapsed' : 'group-chevron'} />
              </button>
              {(!collapsedGroups[group.label] || sidebarCollapsed) && <div className="nav-group-list">
                {group.items.map(({ to, label, icon: Icon }) => (
                  <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} key={to} to={to} title={sidebarCollapsed ? label : undefined} onClick={() => setOpen(false)}>
                    <Icon size={17} /><span>{label}</span><ChevronRight className="nav-chevron" size={14} />
                  </NavLink>
                ))}
              </div>}
            </section>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <Link className="nav-link account-link" to="/account" title={sidebarCollapsed ? 'Hesap ve parola' : undefined} onClick={() => setOpen(false)}><ArrowLeftRight size={17} /><span>Hesap ve parola</span></Link>
        <div className="sidebar-footer"><p><strong>YYS · 1.0</strong><br />Güvenli yurt yönetimi</p></div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'}>{open ? <X size={17} /> : <Menu size={17} />}</button>
          <nav className="topbar-context" aria-label="İz yolu">
            {breadcrumbs(location.pathname).map((crumb, index, items) => <span className="breadcrumb-item" key={`${crumb.label}-${index}`}>
              {index > 0 && <ChevronRight size={13} aria-hidden="true" />}
              {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <strong aria-current="page">{crumb.label}</strong>}
              {index === 0 && items.length === 1 && null}
            </span>)}
          </nav>
          <div className="topbar-right">
            <button className="command-trigger" type="button" aria-label="Ara ve git (Ctrl+K)" onClick={() => setCommandOpen(true)}><Search size={15} /><span>Ara</span><kbd>Ctrl K</kbd></button>
            <span className="topbar-date">{topbarDate.format(new Date())}</span>
            <button className="theme-button" type="button" aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'} title={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'} onClick={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
            <div className="user-chip"><span className="avatar">{initials}</span><span><strong>{session.userName}</strong><span>{roleLabel}</span></span></div>
            <button className="logout-button" aria-label="Güvenli çıkış" title="Güvenli çıkış" onClick={onLogout}><LogOut size={16} /></button>
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} pages={commandPages} allowStudentSearch={allowStudentSearch} roles={session.roles} />
    </div>
  )
}

export function RoleGuard({ session, roles, children }: { session: Session; roles: RoleCode[]; children: React.ReactNode }) {
  if (!roles.some((role) => session.roles.includes(role))) return <PageError title="Erişim izniniz yok" description="Bu bölümü görüntüleme yetkiniz bulunmuyor." />
  return children
}

export function LogoutAction({ onLogout }: { onLogout: () => void }) {
  return <Button variant="ghost" onClick={onLogout}><LogOut size={15} /> Çıkış yap</Button>
}

function roleName(role?: RoleCode) {
  const names: Record<RoleCode, string> = {
    SystemAdministrator: 'Sistem yöneticisi', DormitoryManager: 'Yurt müdürü', DormitoryStaff: 'Yurt personeli',
    AccountingStaff: 'Muhasebe personeli', SecurityStaff: 'Güvenlik personeli', Student: 'Öğrenci',
  }
  return role ? names[role] : 'Kullanıcı'
}

function pageLabel(path: string) {
  if (path.startsWith('/students/')) return 'Öğrenci profili'
  const labels: Record<string, string> = {
    '/dashboard': 'Genel Bakış', '/students': 'Öğrenciler', '/housing': 'Yurt ve Odalar',
    '/finance': 'Ücret ve Ödemeler', '/leaves': 'İzin İşlemleri', '/access': 'Giriş ve Çıkış',
    '/employees': 'Personel', '/reports': 'Raporlar', '/admin': 'Kullanıcı Yönetimi',
    '/audit': 'İşlem Geçmişi', '/account': 'Hesap ve parola',
  }
  return labels[path] ?? 'Yönetim paneli'
}

function breadcrumbs(path: string) {
  if (path.startsWith('/students/')) return [{ label: 'Öğrenciler', to: '/students' }, { label: 'Öğrenci profili' }]
  if (path === '/account') return [{ label: 'Çalışma alanı', to: '/dashboard' }, { label: 'Hesap ve parola' }]
  if (path === '/dashboard') return [{ label: 'Genel Bakış' }]
  return [{ label: 'Çalışma alanı', to: '/dashboard' }, { label: pageLabel(path) }]
}

export function LoginShellError({ error }: { error: unknown }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { show } = useToast()
  const logout = useMutation({
    mutationFn: api.logout,
    onSettled: () => { queryClient.setQueryData(['session'], null); void queryClient.invalidateQueries({ queryKey: ['session'] }); navigate('/login') },
    onError: (reason) => show(reason instanceof Error ? reason.message : 'Çıkış yapılamadı.', 'error'),
  })
  const serviceError = error instanceof ApiError && error.status !== 401 ? error.message : undefined
  return { logout, serviceError }
}
