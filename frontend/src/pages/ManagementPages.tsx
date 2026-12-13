import { useDeferredValue, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, CircleDollarSign, Download, KeyRound, Printer, Search, UserPlus } from 'lucide-react'
import { api } from '../api'
import { LatinDigitInput, NumericInput } from '../numeric-input'
import { latinDigits } from '../latin-digits'
import { useConfirmation } from '../useConfirmation'
import { Button, EmptyState, ErrorState, Field, LoadingState, MetricCard, PageTitle, PaginationBar, Panel, StatusBadge, TableFrame } from '../components'
import { useToast } from '../useToast'
import { auditActionLabel, auditEntityLabel, date, dateTime, money } from '../format'
import type { RoleCode, Session } from '../types'
import { LocalizedDateField } from '../localized-date-picker'
import { todayLocalDate } from '../date-utils'

export function EmployeesPage() {
  const [showForm, setShowForm] = useState(false)
  const [assignmentId, setAssignmentId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const queryClient = useQueryClient()
  const { show } = useToast()
  const confirm = useConfirmation()
  const employees = useQuery({ queryKey: ['employees', deferredSearch, page, pageSize], queryFn: () => api.employees(deferredSearch, page, pageSize) })
  const positions = useQuery({ queryKey: ['employee-positions'], queryFn: api.positions })
  const dormitories = useQuery({ queryKey: ['dormitories'], queryFn: api.dormitories })
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['employees'] }) }
  const create = useMutation({
    mutationFn: (values: EmployeeValues) => api.createEmployee({ ...values, positionId: Number(values.positionId), dormitoryId: Number(values.dormitoryId), phone: values.phone || null }),
    onSuccess: () => { show('Personel ve görev kaydı oluşturuldu.'); setShowForm(false); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  const changeStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.setEmployeeStatus(id, status),
    onSuccess: () => { show('Personel durumu güncellendi.'); refresh() }, onError: (error) => show(error.message, 'error'),
  })
  const assignment = useMutation({
    mutationFn: ({ id, values }: { id: number; values: AssignmentValues }) => api.updateEmployeeAssignment(id, { ...values, dormitoryId: Number(values.dormitoryId) }),
    onSuccess: () => { show('Görev ataması güncellendi.'); setAssignmentId(null); refresh() }, onError: (error) => show(error.message, 'error'),
  })
  return <>
    <PageTitle eyebrow="İNSAN KAYNAKLARI" title="Personel ve görevler" description="Personel kayıtlarını, çalışma durumunu ve yurt sorumluluklarını yönetin." action={<Button onClick={() => setShowForm((value) => !value)}><UserPlus size={15} /> Personel ekle</Button>} />
    {employees.isError && <ErrorState message={employees.error.message} />}
      {showForm && <EmployeeForm positions={positions.data ?? []} dormitories={dormitories.data ?? []} busy={create.isPending} onSubmit={(values) => create.mutate(values)} onCancel={() => setShowForm(false)} />}
    <Panel className="section-gap" title="Personel listesi" description="Aktif görev ve personel durumu">
      <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={search} placeholder="Personel ara…" aria-label="Personel ara" onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></div>{employees.data && <span className="muted-count">{employees.data.totalCount} kayıt</span>}</div>
      {employees.isPending ? <LoadingState /> : !employees.data?.items.length ? <EmptyState title="Personel kaydı yok" description={search ? 'Aramanıza uygun personel bulunamadı.' : 'Yeni personel eklediğinizde burada görüntülenir.'} /> : <>
        <TableFrame minWidth={950}><thead><tr><th>Personel</th><th>Pozisyon</th><th>Yurt ve sorumluluk</th><th>Durum</th><th>İşlemler</th></tr></thead><tbody>
        {employees.data.items.map((employee) => <tr key={employee.employeeId}>
          <td><span className="cell-primary">{employee.firstName} {employee.lastName}</span><span className="cell-secondary">{employee.employeeNumber} · {employee.email}</span></td>
          <td>{employee.positionName}</td><td><span className="cell-primary">{employee.dormitoryName ?? 'Atanmamış'}</span><span className="cell-secondary">{employee.dutyDescription ?? 'Görev açıklaması yok'}</span></td>
          <td><StatusBadge value={employee.employmentStatus} /></td>
          <td><div className="row-actions"><Button className="button-small" variant="secondary" onClick={() => setAssignmentId(assignmentId === employee.employeeId ? null : employee.employeeId)}>Görev değiştir</Button><select aria-label={`${employee.firstName} personel durumu`} className="status-select" value={employee.employmentStatus} disabled={changeStatus.isPending} onChange={(event) => {
            const nextStatus = event.target.value
            if (nextStatus !== 'Inactive') changeStatus.mutate({ id: employee.employeeId, status: nextStatus })
            else void confirm({ title: 'Personel pasif yapılsın mı?', description: 'Personel yeni görev işlemlerinde seçilemeyecek.', affectedRecord: employee.employeeNumber + ' · ' + employee.firstName + ' ' + employee.lastName, currentState: 'Aktif görev durumu', proposedState: 'Pasif', consequences: 'Personel ve görev geçmişi korunur.', tone: 'danger' }).then((accepted) => { if (accepted) changeStatus.mutate({ id: employee.employeeId, status: nextStatus }) })
          }}><option value="Active">Aktif</option><option value="OnLeave">İzinli</option><option value="Inactive">Pasif</option></select></div>
            {assignmentId === employee.employeeId && <AssignmentForm dormitories={dormitories.data ?? []} busy={assignment.isPending} onSubmit={(values) => assignment.mutate({ id: employee.employeeId, values })} />}
          </td>
        </tr>)}
      </tbody></TableFrame>
      <PaginationBar page={page} pageSize={pageSize} totalCount={employees.data.totalCount} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} label="personel" />
      </>}
    </Panel>
  </>
}

type EmployeeValues = { employeeNumber: string; firstName: string; lastName: string; email: string; phone: string; positionId: string; hiredOn: string; dormitoryId: string; assignmentStartsOn: string; dutyDescription: string }
type AssignmentValues = { dormitoryId: string; startsOn: string; dutyDescription: string }

function EmployeeForm({ positions, dormitories, busy, onSubmit, onCancel }: { positions: { id: number; name: string }[]; dormitories: { id: number; name: string }[]; busy: boolean; onSubmit: (values: EmployeeValues) => void; onCancel: () => void }) {
  const form = useForm<EmployeeValues>({ resolver: zodResolver(z.object({ employeeNumber: z.string().min(1, 'Personel numarası zorunludur.'), firstName: z.string().min(1, 'Ad zorunludur.'), lastName: z.string().min(1, 'Soyad zorunludur.'), email: z.email('Geçerli e-posta girin.'), phone: z.string(), positionId: z.string().min(1, 'Pozisyon seçin.'), hiredOn: z.string().min(1, 'İşe giriş tarihi zorunludur.'), dormitoryId: z.string().min(1, 'Yurt seçin.'), assignmentStartsOn: z.string().min(1, 'Görev başlangıcı zorunludur.'), dutyDescription: z.string().min(2, 'Görev açıklaması zorunludur.') })), defaultValues: { employeeNumber: '', firstName: '', lastName: '', email: '', phone: '', positionId: '', hiredOn: todayLocalDate(), dormitoryId: '', assignmentStartsOn: todayLocalDate(), dutyDescription: '' } })
  return <Panel title="Yeni personel" description="Personel bilgilerini ve ilk görev atamasını girin."><form className="form-grid" onSubmit={form.handleSubmit(onSubmit)}>
    <Field label="Personel numarası" error={form.formState.errors.employeeNumber?.message}><LatinDigitInput {...form.register('employeeNumber')} /></Field><Field label="Pozisyon" error={form.formState.errors.positionId?.message}><select {...form.register('positionId')}><option value="">Pozisyon seçin</option>{positions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
    <Field label="Ad" error={form.formState.errors.firstName?.message}><input {...form.register('firstName')} /></Field><Field label="Soyad" error={form.formState.errors.lastName?.message}><input {...form.register('lastName')} /></Field>
    <Field label="E-posta" error={form.formState.errors.email?.message}><input type="email" {...form.register('email')} /></Field><Field label="Telefon"><LatinDigitInput type="tel" {...form.register('phone')} /></Field>
    <Controller control={form.control} name="hiredOn" render={({ field }) => <LocalizedDateField label="İşe giriş tarihi" value={field.value} onChange={field.onChange} required error={form.formState.errors.hiredOn?.message} />} /><Controller control={form.control} name="assignmentStartsOn" render={({ field }) => <LocalizedDateField label="Görev başlangıç tarihi" value={field.value} onChange={field.onChange} required error={form.formState.errors.assignmentStartsOn?.message} />} />
    <Field label="Yurt"><select {...form.register('dormitoryId')}><option value="">Yurt seçin</option>{dormitories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><Field label="Görev tanımı"><input {...form.register('dutyDescription')} placeholder="Örn. Öğrenci işleri" /></Field>
    <div className="form-actions span-two"><Button type="button" variant="secondary" onClick={onCancel}>Vazgeç</Button><Button disabled={busy || !positions.length || !dormitories.length}>{busy ? 'Kaydediliyor…' : 'Personeli kaydet'}</Button></div>
  </form></Panel>
}

function AssignmentForm({ dormitories, busy, onSubmit }: { dormitories: { id: number; name: string }[]; busy: boolean; onSubmit: (values: AssignmentValues) => void }) {
  const form = useForm<AssignmentValues>({ defaultValues: { dormitoryId: '', startsOn: todayLocalDate(), dutyDescription: '' } })
  return <form className="assignment-form" onSubmit={form.handleSubmit(onSubmit)}><select required aria-label="Yeni görev yurdu" {...form.register('dormitoryId')}><option value="">Yurt seçin</option>{dormitories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><Controller control={form.control} name="startsOn" render={({ field }) => <LocalizedDateField label="Yeni görev başlangıcı" value={field.value} onChange={field.onChange} required />} /><input required aria-label="Yeni görev açıklaması" placeholder="Görev tanımı" {...form.register('dutyDescription')} /><Button className="button-small" disabled={busy}>Uygula</Button></form>
}

export function ReportsPage({ session }: { session: Session }) {
  const isManager = session.roles.some((role) => ['SystemAdministrator', 'DormitoryManager'].includes(role))
  const [from, setFrom] = useState(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`)
  const [to, setTo] = useState(todayLocalDate())
  const occupancy = useQuery({ queryKey: ['report-occupancy'], queryFn: api.occupancy, enabled: isManager })
  const financial = useQuery({ queryKey: ['report-financial', from, to], queryFn: () => api.financial(from, to), enabled: Boolean(from && to && from <= to) })
  const netCollected = (financial.data ?? []).reduce((sum, item) => sum + item.netCollected, 0)
  const receipts = (financial.data ?? []).reduce((sum, item) => sum + item.receiptCount, 0)
  const occupancyChart = useMemo(() => (occupancy.data ?? []).map((item) => ({ name: `${item.buildingName}`, doluluk: item.occupancyPercent ?? 0 })), [occupancy.data])
  return <>
    <PageTitle eyebrow="RAPORLAMA" title="Raporlar ve analizler" description="Gerçek yurt ve ödeme kayıtlarından oluşturulan yönetim raporları." action={<Button variant="secondary" onClick={() => window.print()}><Printer size={14} /> Yazdır / PDF</Button>} />
    <Panel title="Finansal rapor dönemi" description="Tarih aralığını seçin; tahsilat toplamı ve günlük hareketler güncellenir.">
      <div className="report-filter"><LocalizedDateField label="Başlangıç tarihi" value={from} onChange={setFrom} required /><LocalizedDateField label="Bitiş tarihi" value={to} onChange={setTo} required /></div>
      {financial.isError && <ErrorState message={financial.error.message} />}
    </Panel>
    <div className="metric-grid section-gap"><MetricCard label="Net tahsilat" value={money(netCollected)} note="Seçili tarih aralığı" icon={<CircleDollarSign />} tone="teal" /><MetricCard label="Ödeme makbuzu" value={receipts} note="Ters kayıtlar net tutardan düşülür" icon={<Activity />} tone="blue" /></div>
    <div className="content-grid report-grid section-gap">
      <Panel title="Günlük finans hareketi" description={`${date(from)} – ${date(to)}`} action={financial.data?.length ? <Button className="button-small" variant="secondary" onClick={() => downloadCsv('yys-finansal-rapor.csv', ['Tarih', 'Net tahsilat (TRY)', 'Makbuz sayısı'], financial.data!.map((item) => [date(item.paymentDate), item.netCollected, item.receiptCount]))}><Download size={13} /> CSV indir</Button> : undefined}>
        {financial.isPending ? <LoadingState /> : !financial.data?.length ? <EmptyState title="Finansal hareket yok" description="Bu tarih aralığında ödeme bulunamadı." /> : <TableFrame><thead><tr><th>Tarih</th><th>Net tahsilat</th><th>Makbuz</th></tr></thead><tbody>{financial.data.map((item) => <tr key={item.paymentDate}><td>{date(item.paymentDate)}</td><td><strong>{money(item.netCollected)}</strong></td><td>{item.receiptCount}</td></tr>)}</tbody></TableFrame>}
      </Panel>
      {isManager && <Panel title="Bina doluluk özeti" description="Kullanılabilir yataklar üzerinden hesaplanır" action={occupancy.data?.length ? <Button className="button-small" variant="secondary" onClick={() => downloadCsv('yys-bina-doluluk.csv', ['Yurt', 'Bina', 'Operasyonel yatak', 'Dolu yatak', 'Boş yatak', 'Doluluk %'], occupancy.data!.map((item) => [item.dormitoryName, item.buildingName, item.operationalBeds ?? 0, item.occupiedBeds ?? 0, item.availableBeds ?? 0, item.occupancyPercent ?? 0]))}><Download size={13} /> CSV indir</Button> : undefined}>
        {occupancy.isPending ? <LoadingState /> : occupancy.isError ? <ErrorState message={occupancy.error.message} /> : !occupancyChart.length ? <EmptyState title="Doluluk verisi yok" description="Aktif binalar için yatak bilgisi bulunamadı." /> : <div className="chart-wrap-short"><ResponsiveContainer width="100%" height="100%"><BarChart data={occupancyChart} margin={{ top: 6, right: 7, left: -22, bottom: 4 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} /><YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} tickFormatter={(value) => `${value}%`} /><Tooltip formatter={(value) => [`%${Number(value).toLocaleString('tr-TR')}`, 'Doluluk']} contentStyle={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 9, fontSize: 13 }} /><Bar dataKey="doluluk" fill="#655fe0" radius={[5, 5, 0, 0]} maxBarSize={42} /></BarChart></ResponsiveContainer></div>}
        {occupancy.data && <TableFrame minWidth={520}><thead><tr><th>Bina</th><th>Yatak</th><th>Dolu</th><th>Boş</th><th>Doluluk</th></tr></thead><tbody>{occupancy.data.map((item) => <tr key={item.buildingId}><td><span className="cell-primary">{item.buildingName}</span><span className="cell-secondary">{item.dormitoryName}</span></td><td>{item.operationalBeds ?? 0}</td><td>{item.occupiedBeds ?? 0}</td><td>{item.availableBeds ?? 0}</td><td>%{(item.occupancyPercent ?? 0).toLocaleString('tr-TR')}</td></tr>)}</tbody></TableFrame>}
      </Panel>}
    </div>
  </>
}

export function AdminPage({ session }: { session: Session }) {
  const [showForm, setShowForm] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const deferredUserSearch = useDeferredValue(userSearch)
  const [userPage, setUserPage] = useState(1)
  const [userPageSize, setUserPageSize] = useState(25)
  const queryClient = useQueryClient()
  const { show } = useToast()
  const confirm = useConfirmation()
  const users = useQuery({ queryKey: ['users', deferredUserSearch, userPage, userPageSize], queryFn: () => api.users(deferredUserSearch, userPage, userPageSize) })
  const roles = useQuery({ queryKey: ['roles'], queryFn: api.roles })
  const settings = useQuery({ queryKey: ['system-settings'], queryFn: api.settings })
  const [selectedRole, setSelectedRole] = useState<Record<number, string>>({})
  const create = useMutation({
    mutationFn: (values: UserValues) => api.createUser(values),
    onSuccess: () => { show('Kullanıcı hesabı ve rol oluşturuldu.'); setShowForm(false); void queryClient.invalidateQueries({ queryKey: ['users'] }) },
    onError: (error) => show(error.message, 'error'),
  })
  const status = useMutation({ mutationFn: ({ userId, isActive }: { userId: number; isActive: boolean }) => api.setUserStatus(userId, isActive), onSuccess: () => { show('Kullanıcı durumu güncellendi.'); void queryClient.invalidateQueries({ queryKey: ['users'] }) }, onError: (error) => show(error.message, 'error') })
  const role = useMutation({ mutationFn: ({ userId, roleCode, assign }: { userId: number; roleCode: string; assign: boolean }) => api.setUserRole(userId, roleCode, assign), onSuccess: () => { show('Kullanıcı rolü güncellendi.'); void queryClient.invalidateQueries({ queryKey: ['users'] }) }, onError: (error) => show(error.message, 'error') })
  const updateSetting = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) => api.setSetting(key, value),
    onSuccess: () => { show('Sistem ayarı güncellendi.'); void queryClient.invalidateQueries({ queryKey: ['system-settings'] }) },
    onError: (error) => show(error.message, 'error'),
  })
  return <>
    <PageTitle eyebrow="ERİŞİM VE YETKİ" title="Kullanıcı yönetimi" description={`Hesapların durumunu ve rollerini yönetin. Oturum sahibi: ${session.userName}.`} action={<Button onClick={() => setShowForm((value) => !value)}><UserPlus size={15} /> Kullanıcı ekle</Button>} />
    {users.isError && <ErrorState message={users.error.message} />}
    {showForm && <CreateUserForm roles={roles.data ?? []} busy={create.isPending} onSubmit={(values) => create.mutate(values)} onCancel={() => setShowForm(false)} />}
    <Panel className="section-gap" title="Kullanıcı hesapları" description="Her hesap en az bir rol ile kullanılır.">
      <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={userSearch} placeholder="Kullanıcı adı veya e-posta ara…" aria-label="Kullanıcı ara" onChange={(event) => { setUserSearch(event.target.value); setUserPage(1) }} /></div>{users.data && <span className="muted-count">{users.data.totalCount} hesap</span>}</div>
      {users.isPending ? <LoadingState /> : !users.data?.items.length ? <EmptyState title="Kullanıcı yok" description={userSearch ? 'Aramanıza uygun hesap bulunamadı.' : 'İlk sistem yöneticisi kurulum sürecinde oluşturulur.'} /> : <>
      <TableFrame minWidth={980}><thead><tr><th>Kullanıcı</th><th>Roller</th><th>Rol ekle / kaldır</th><th>Durum</th></tr></thead><tbody>{users.data.items.map((user) => <tr key={user.userId}>
        <td><span className="cell-primary">{user.userName}</span><span className="cell-secondary">{user.email}</span></td><td>{user.roles || 'Rol atanmamış'}</td>
        <td><div className="row-actions"><select aria-label={`${user.userName} için rol`} className="role-select" value={selectedRole[user.userId] ?? ''} onChange={(event) => setSelectedRole({ ...selectedRole, [user.userId]: event.target.value })}><option value="">Rol seçin</option>{roles.data?.filter((item) => item.code !== 'Student').map((item) => <option key={item.roleId} value={item.code}>{item.nameTr}</option>)}</select><Button className="button-small" disabled={!selectedRole[user.userId] || role.isPending} onClick={() => role.mutate({ userId: user.userId, roleCode: selectedRole[user.userId]!, assign: true })}>Ekle</Button><Button className="button-small" variant="ghost" disabled={!selectedRole[user.userId] || role.isPending} onClick={() => {
          const roleCode = selectedRole[user.userId]!
          const roleName = roles.data?.find((item) => item.code === roleCode)?.nameTr ?? roleCode
          void confirm({ title: 'Kullanıcı rolü kaldırılsın mı?', description: 'Bu erişim rolü kullanıcı hesabından kaldırılacak.', affectedRecord: user.userName, currentState: user.roles || 'Rol atanmamış', proposedState: roleName + ' rolü kaldırılacak', consequences: 'Kullanıcı ve denetim geçmişi korunur.', tone: 'danger' }).then((accepted) => { if (accepted) role.mutate({ userId: user.userId, roleCode, assign: false }) })
        }}>Kaldır</Button></div></td>
        <td><Button className="button-small" variant={user.isActive ? 'danger' : 'secondary'} disabled={status.isPending || (session.userId === user.userId && user.isActive)} onClick={() => {
          const nextActive = !user.isActive
          if (nextActive) status.mutate({ userId: user.userId, isActive: true })
          else void confirm({ title: 'Kullanıcı hesabı devre dışı bırakılsın mı?', description: 'Bu kullanıcı yeni bir oturum açamaz.', affectedRecord: user.userName + ' · ' + user.email, currentState: 'Hesap etkin', proposedState: 'Hesap devre dışı', consequences: 'Hesap ve işlem geçmişi korunur.', tone: 'danger' }).then((accepted) => { if (accepted) status.mutate({ userId: user.userId, isActive: false }) })
        }}>{user.isActive ? 'Hesabı kapat' : 'Etkinleştir'}</Button></td>
      </tr>)}</tbody></TableFrame>
      <PaginationBar page={userPage} pageSize={userPageSize} totalCount={users.data.totalCount} onPageChange={setUserPage} onPageSizeChange={(size) => { setUserPageSize(size); setUserPage(1) }} label="kullanıcı" />
      </>}
    </Panel>
    <SystemSettingsPanel key={settings.data?.find((item) => item.settingKey === 'MaximumLeaveDays')?.settingValue ?? '60'} settings={settings.data ?? []} busy={updateSetting.isPending} onSave={(key, value) => updateSetting.mutate({ key, value })} />
  </>
}

function SystemSettingsPanel({ settings, busy, onSave }: { settings: { settingKey: string; settingValue: string }[]; busy: boolean; onSave: (key: string, value: string) => void }) {
  const [maximumDays, setMaximumDays] = useState(() => latinDigits(settings.find((item) => item.settingKey === 'MaximumLeaveDays')?.settingValue ?? '60'))
  const admissionOpen = settings.find((item) => item.settingKey === 'AdmissionsOpen')?.settingValue !== 'false'
  const clearanceRequired = settings.find((item) => item.settingKey === 'DepartureRequiresClearance')?.settingValue !== 'false'
  return <Panel className="section-gap" title="Sistem ayarları" description="Operasyon kuralları veritabanında saklanır ve iş akışlarında uygulanır.">
    {!settings.length ? <LoadingState label="Sistem ayarları yükleniyor…" /> : <div className="settings-grid">
      <div className="setting-row"><span><strong>Yeni öğrenci kabulü</strong><small>Kapatıldığında yeni öğrenci kayıtları engellenir.</small></span><Button className="button-small" variant={admissionOpen ? 'secondary' : 'danger'} disabled={busy} onClick={() => onSave('AdmissionsOpen', admissionOpen ? 'false' : 'true')}>{admissionOpen ? 'Açık' : 'Kapalı'}</Button></div>
      <form className="setting-row" onSubmit={(event) => { event.preventDefault(); onSave('MaximumLeaveDays', maximumDays) }}><span><strong>En uzun izin süresi</strong><small>İzin başvurusu en fazla bu gün sayısı kadar sürebilir.</small></span><span className="setting-input"><NumericInput aria-label="Maksimum izin süresi" min={1} max={120} value={maximumDays} onValueChange={setMaximumDays} /><Button className="button-small" disabled={busy}>Kaydet</Button></span></form>
      <div className="setting-row"><span><strong>Ayrılışta mali onay</strong><small>Açıkken öğrencinin açık bakiyesi varsa ayrılış durdurulur.</small></span><Button className="button-small" variant={clearanceRequired ? 'secondary' : 'danger'} disabled={busy} onClick={() => onSave('DepartureRequiresClearance', clearanceRequired ? 'false' : 'true')}>{clearanceRequired ? 'Zorunlu' : 'İsteğe bağlı'}</Button></div>
    </div>}
  </Panel>
}

type UserValues = { userName: string; email: string; password: string; roleCode: string }
function CreateUserForm({ roles, busy, onSubmit, onCancel }: { roles: { code: RoleCode; nameTr: string }[]; busy: boolean; onSubmit: (values: UserValues) => void; onCancel: () => void }) {
  const schema = z.object({ userName: z.string().min(3, 'Kullanıcı adı en az 3 karakter olmalıdır.'), email: z.email('Geçerli e-posta girin.'), password: z.string().min(12, 'Parola en az 12 karakter olmalıdır.'), roleCode: z.string().min(1, 'Rol seçin.') })
  const form = useForm<UserValues>({ resolver: zodResolver(schema), defaultValues: { userName: '', email: '', password: '', roleCode: '' } })
  return <Panel title="Yeni kullanıcı hesabı" description="Güçlü parola ve uygun bir başlangıç rolü belirleyin."><form className="form-grid" onSubmit={form.handleSubmit(onSubmit)}>
    <Field label="Kullanıcı adı" error={form.formState.errors.userName?.message}><input autoComplete="username" {...form.register('userName')} /></Field><Field label="E-posta" error={form.formState.errors.email?.message}><input type="email" autoComplete="email" {...form.register('email')} /></Field>
    <Field label="İlk parola (en az 12 karakter)" error={form.formState.errors.password?.message}><input type="password" autoComplete="new-password" {...form.register('password')} /></Field><Field label="Başlangıç rolü" error={form.formState.errors.roleCode?.message}><select {...form.register('roleCode')}><option value="">Rol seçin</option>{roles.filter((item) => item.code !== 'Student').map((item) => <option key={item.code} value={item.code}>{item.nameTr}</option>)}</select></Field>
    <div className="form-actions span-two"><Button type="button" variant="secondary" onClick={onCancel}>Vazgeç</Button><Button disabled={busy}>{busy ? 'Oluşturuluyor…' : 'Kullanıcı oluştur'}</Button></div>
  </form></Panel>
}

export function AuditPage() {
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const logs = useQuery({ queryKey: ['audit-logs', deferredSearch, page, pageSize], queryFn: () => api.auditLogs(deferredSearch, page, pageSize) })
  return <>
    <PageTitle eyebrow="DENETİM VE İZLENEBİLİRLİK" title="İşlem geçmişi" description="Veritabanı tetikleyicileri ile kaydedilen son yönetim işlemleri." />
    <Panel title="Denetim kayıtları" description="En yeni işlem en üstte gösterilir.">
      <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={search} placeholder="İşlem, kullanıcı veya kayıt ara…" aria-label="Denetim kayıtlarında ara" onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></div>{logs.data && <span className="muted-count">{logs.data.totalCount} kayıt</span>}</div>
      {logs.isPending ? <LoadingState /> : logs.isError ? <ErrorState message={logs.error.message} /> : !logs.data.items.length ? <EmptyState title="Denetim kaydı bulunamadı" description={search ? 'Aramanıza uygun denetim kaydı bulunamadı.' : 'Veritabanı işlemleri burada listelenir.'} /> : <>
        <TableFrame><thead><tr><th>Tarih</th><th>İşlemi yapan</th><th>İşlem</th><th>Varlık</th><th>Kayıt no.</th><th>Özet</th></tr></thead><tbody>{logs.data.items.map((row) => <tr key={row.auditLogId}><td>{dateTime(row.occurredAtUtc)}</td><td>{row.actorName ?? 'Sistem'}</td><td><span title={row.action}>{auditActionLabel(row.action)}</span></td><td title={row.entityName}>{auditEntityLabel(row.entityName)}</td><td>{row.entityKey}</td><td>{row.summary ?? '—'}</td></tr>)}</tbody></TableFrame>
        <PaginationBar page={page} pageSize={pageSize} totalCount={logs.data.totalCount} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} label="denetim kaydı" />
      </>}
    </Panel>
  </>
}

export function AccountPage({ session }: { session: Session }) {
  const { show } = useToast()
  const form = useForm<PasswordValues>({ resolver: zodResolver(z.object({ currentPassword: z.string().min(1, 'Mevcut parolanızı girin.'), newPassword: z.string().min(12, 'Yeni parola en az 12 karakter olmalıdır.'), repeatPassword: z.string().min(1, 'Yeni parolayı tekrar girin.') }).refine((value) => value.newPassword === value.repeatPassword, { path: ['repeatPassword'], message: 'Yeni parolalar aynı olmalıdır.' })), defaultValues: { currentPassword: '', newPassword: '', repeatPassword: '' } })
  const mutation = useMutation({ mutationFn: (values: PasswordValues) => api.changePassword(values.currentPassword, values.newPassword), onSuccess: () => { show('Parolanız güncellendi.'); form.reset() }, onError: (error) => show(error.message, 'error') })
  return <>
    <PageTitle eyebrow="HESAP AYARLARI" title="Hesap ve güvenlik" description="Oturum bilgilerinizi ve parolanızı yönetin." />
    <div className="content-grid two-col">
      <Panel title="Oturum bilgileri" description="Bu oturumun rol ve hesap özeti"><div className="detail-grid"><Detail label="Kullanıcı adı" value={session.userName} /><Detail label="Kullanıcı no." value={session.userId} /><Detail label="Roller" value={session.roles.map(roleName).join(', ')} /></div></Panel>
      <Panel title="Parola değiştir" description="En az 12 karakterli yeni bir parola seçin."><form className="form-grid one-column" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
        <Field label="Mevcut parola" error={form.formState.errors.currentPassword?.message}><input type="password" autoComplete="current-password" {...form.register('currentPassword')} /></Field>
        <Field label="Yeni parola" error={form.formState.errors.newPassword?.message}><input type="password" autoComplete="new-password" {...form.register('newPassword')} /></Field>
        <Field label="Yeni parola tekrar" error={form.formState.errors.repeatPassword?.message}><input type="password" autoComplete="new-password" {...form.register('repeatPassword')} /></Field>
        <div className="form-actions"><Button disabled={mutation.isPending}><KeyRound size={14} />{mutation.isPending ? 'Güncelleniyor…' : 'Parolayı güncelle'}</Button></div>
      </form></Panel>
    </div>
  </>
}

type PasswordValues = { currentPassword: string; newPassword: string; repeatPassword: string }
function Detail({ label, value }: { label: string; value: string | number }) { return <div className="detail-item"><span>{label}</span><strong>{value}</strong></div> }
function roleName(role: RoleCode) { const names: Record<RoleCode, string> = { SystemAdministrator: 'Sistem yöneticisi', DormitoryManager: 'Yurt müdürü', DormitoryStaff: 'Yurt personeli', AccountingStaff: 'Muhasebe personeli', SecurityStaff: 'Güvenlik personeli', Student: 'Öğrenci' }; return names[role] }

function downloadCsv(fileName: string, headers: string[], rows: (string | number)[][]) {
  const cell = (value: string | number) => {
    const raw = String(value)
    const safe = typeof value === 'string' && /^[=+@-]/.test(raw) ? `'${raw}` : raw
    return `"${safe.replaceAll('"', '""')}"`
  }
  const csv = [headers, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  URL.revokeObjectURL(url)
}
