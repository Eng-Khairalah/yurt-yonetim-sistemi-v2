import { useDeferredValue, useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useParams } from 'react-router'
import { ArrowLeft, ChevronRight, Plus, Search, UserRound, UserRoundPen } from 'lucide-react'
import { api } from '../api'
import { LatinDigitInput } from '../numeric-input'
import { latinDigits } from '../latin-digits'
import { useConfirmation } from '../useConfirmation'
import { Button, EmptyState, ErrorState, Field, LoadingState, PageTitle, PaginationBar, Panel, StatusBadge, TableFrame } from '../components'
import { useToast } from '../useToast'
import { date, dateTime, money } from '../format'
import type { Session, Student, StudentHistory } from '../types'
import { LocalizedDateField } from '../localized-date-picker'
import { todayLocalDate, todayLocalDateTime, todayUtcDate } from '../date-utils'

const createSchema = z.object({
  studentNumber: z.string().trim().min(1, 'Öğrenci numarası zorunludur.'),
  firstName: z.string().trim().min(1, 'Ad zorunludur.'),
  lastName: z.string().trim().min(1, 'Soyad zorunludur.'),
  email: z.email('Geçerli e-posta adresi girin.'),
  phone: z.string(),
  universityId: z.string().min(1, 'Üniversite seçin.'),
  departmentId: z.string(),
  enrollmentDate: z.string().min(1, 'Kayıt tarihi zorunludur.'),
  dateOfBirth: z.string(),
  emergencyContactName: z.string(),
  emergencyContactPhone: z.string(),
})
type CreateValues = z.infer<typeof createSchema>

const updateSchema = createSchema.omit({ studentNumber: true }).extend({ rowVersion: z.string() })
type UpdateValues = z.infer<typeof updateSchema>
const studentAccountSchema = z.object({
  userName: z.string().trim().min(3, 'Kullanıcı adı en az 3 karakter olmalıdır.'),
  password: z.string().min(12, 'Parola en az 12 karakter olmalıdır.'),
})
type StudentAccountValues = z.infer<typeof studentAccountSchema>

export function StudentsPage() {
  const [search, setSearch] = useState(() => latinDigits(window.sessionStorage.getItem('yys-students-search') ?? ''))
  const deferredSearch = useDeferredValue(search)
  const [page, setPage] = useState(() => {
    const savedPage = Number(window.sessionStorage.getItem('yys-students-page'))
    return Number.isInteger(savedPage) && savedPage > 0 ? savedPage : 1
  })
  const [pageSize, setPageSize] = useState(25)
  const [showCreate, setShowCreate] = useState(false)
  const queryClient = useQueryClient()
  const { show } = useToast()
  const query = useQuery({ queryKey: ['students', deferredSearch, page, pageSize], queryFn: () => api.students(deferredSearch, page, pageSize) })
  useEffect(() => {
    window.sessionStorage.setItem('yys-students-search', search)
    window.sessionStorage.setItem('yys-students-page', String(page))
  }, [search, page])
  const create = useMutation({
    mutationFn: (values: CreateValues) => api.createStudent({
      ...values,
      universityId: Number(values.universityId),
      departmentId: values.departmentId ? Number(values.departmentId) : null,
      phone: values.phone || null,
      emergencyContactName: values.emergencyContactName || null,
      emergencyContactPhone: values.emergencyContactPhone || null,
      dateOfBirth: values.dateOfBirth || null,
    }),
    onSuccess: () => {
      show('Öğrenci kaydı oluşturuldu.')
      setShowCreate(false)
      setPage(1)
      void queryClient.invalidateQueries({ queryKey: ['students'] })
    },
    onError: (error) => show(error.message, 'error'),
  })
  return (
    <>
      <PageTitle eyebrow="KAYIT VE PROFİLLER" title="Öğrenciler" description="Öğrenci kayıtlarını arayın, inceleyin ve güncelleyin."
        action={<Button onClick={() => setShowCreate((value) => !value)}><Plus size={15} /> Yeni öğrenci</Button>} />
      {showCreate && <StudentCreateForm onSubmit={(values) => create.mutate(values)} onCancel={() => setShowCreate(false)} busy={create.isPending} />}
      <Panel title="Öğrenci listesi" description="Arama öğrenci numarası, ad, soyad ve e-posta alanlarında yapılır.">
        <div className="toolbar">
          <div className="toolbar-left"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={search} placeholder="Öğrenci ara…" aria-label="Öğrenci ara" onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></div></div>
          {query.data && <div className="toolbar-right"><span className="muted-count">{query.data.totalCount.toLocaleString('tr-TR')} kayıt</span></div>}
        </div>
        {query.isPending ? <LoadingState /> : query.isError ? <ErrorState message={query.error.message} /> : query.data.items.length === 0 ?
          <EmptyState title="Öğrenci bulunamadı" description={search ? 'Aramanıza uygun bir öğrenci kaydı yok.' : 'Henüz öğrenci kaydı oluşturulmamış.'} /> : (
            <>
              <TableFrame><thead><tr><th>Öğrenci</th><th>Üniversite / bölüm</th><th>Konaklama</th><th>Durum</th><th /></tr></thead><tbody>
                {query.data.items.map((student) => <tr key={student.studentId}>
                  <td><Link className="student-cell" to={`/students/${student.studentId}`}><span className="table-avatar">{student.firstName.slice(0, 1)}{student.lastName.slice(0, 1)}</span><span><span className="cell-primary">{student.firstName} {student.lastName}</span><span className="cell-secondary">{student.studentNumber} · {student.email}</span></span></Link></td>
                  <td><span className="cell-primary">{student.universityName}</span><span className="cell-secondary">{student.departmentName ?? 'Bölüm belirtilmemiş'}</span></td>
                  <td><span className="cell-primary">{student.roomNumber ? `${student.buildingName} · ${student.roomNumber}` : 'Atama yok'}</span><span className="cell-secondary">{student.dormitoryName ?? '—'}{student.bedLabel ? ` · ${student.bedLabel}` : ''}</span></td>
                  <td><StatusBadge value={student.status} /></td>
                  <td><Link className="table-link" to={`/students/${student.studentId}`}>Profili aç <ChevronRight size={13} /></Link></td>
                </tr>)}
              </tbody></TableFrame>
              <PaginationBar page={page} pageSize={pageSize} totalCount={query.data.totalCount} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} label="öğrenci" />
            </>
          )}
      </Panel>
    </>
  )
}

function StudentCreateForm({ onSubmit, onCancel, busy }: { onSubmit: (values: CreateValues) => void; onCancel: () => void; busy: boolean }) {
  const universities = useQuery({ queryKey: ['universities'], queryFn: api.universities })
  const form = useForm<CreateValues>({ resolver: zodResolver(createSchema), defaultValues: { studentNumber: '', firstName: '', lastName: '', email: '', phone: '', universityId: '', departmentId: '', enrollmentDate: todayLocalDate(), dateOfBirth: '', emergencyContactName: '', emergencyContactPhone: '' } })
  const universityId = useWatch({ control: form.control, name: 'universityId' })
  const departmentId = useWatch({ control: form.control, name: 'departmentId' })
  const universityField = form.register('universityId', { onChange: (event) => {
    if (event.target.value !== universityId) form.setValue('departmentId', '', { shouldDirty: true, shouldValidate: true })
  } })
  const departments = useQuery({ queryKey: ['departments', universityId], queryFn: () => api.departments(Number(universityId)), enabled: Boolean(universityId) })
  return (
    <Panel className="section-gap" title="Yeni öğrenci kaydı" description="Temel ve iletişim bilgilerini girin.">
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {universities.isError && <ErrorState message={universities.error.message} />}
        <div className="form-grid">
          <Field label="Öğrenci numarası" error={form.formState.errors.studentNumber?.message}><LatinDigitInput {...form.register('studentNumber')} autoComplete="off" /></Field>
          <Field label="Üniversite" error={form.formState.errors.universityId?.message}><select {...universityField} value={universityId}><option value="">Üniversite seçin</option>{universities.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
          <Field label="Ad" error={form.formState.errors.firstName?.message}><input {...form.register('firstName')} autoComplete="given-name" /></Field>
          <Field label="Soyad" error={form.formState.errors.lastName?.message}><input {...form.register('lastName')} autoComplete="family-name" /></Field>
          <Field label="E-posta" error={form.formState.errors.email?.message}><input type="email" {...form.register('email')} autoComplete="email" /></Field>
          <Field label="Telefon"><LatinDigitInput type="tel" {...form.register('phone')} autoComplete="tel" /></Field>
          <Field label="Bölüm"><select {...form.register('departmentId')} value={departmentId} disabled={!universityId || departments.isPending}><option value="">Bölüm seçin (isteğe bağlı)</option>{departments.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
          <Controller control={form.control} name="enrollmentDate" render={({ field }) => <LocalizedDateField label="Üniversite kayıt tarihi" value={field.value} onChange={field.onChange} required error={form.formState.errors.enrollmentDate?.message} />} />
          <Controller control={form.control} name="dateOfBirth" render={({ field }) => <LocalizedDateField label="Doğum tarihi (isteğe bağlı)" value={field.value} onChange={field.onChange} minDate="1900-01-01" maxDate={todayUtcDate()} clearable showTodayButton={false} />} />
          <Field label="Acil durumda aranacak kişi"><input {...form.register('emergencyContactName')} /></Field>
          <Field label="Acil kişi telefonu"><LatinDigitInput type="tel" {...form.register('emergencyContactPhone')} /></Field>
        </div>
        <div className="form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Vazgeç</Button><Button type="submit" disabled={busy || universities.isPending}>{busy ? 'Kaydediliyor…' : 'Öğrenciyi kaydet'}</Button></div>
      </form>
    </Panel>
  )
}

export function StudentDetailPage({ session }: { session: Session }) {
  const params = useParams()
  const studentId = Number(params.studentId)
  const [tab, setTab] = useState('profile')
  const studentQuery = useQuery({ queryKey: ['student', studentId], queryFn: () => api.student(studentId), enabled: Number.isInteger(studentId) && studentId > 0 })
  const historyQuery = useQuery({ queryKey: ['student-history', studentId], queryFn: () => api.studentHistory(studentId), enabled: Number.isInteger(studentId) && studentId > 0 })
  if (studentQuery.isPending || historyQuery.isPending) return <LoadingState label="Öğrenci profili yükleniyor…" />
  if (studentQuery.isError || !studentQuery.data) return <ErrorState message={studentQuery.error?.message ?? 'Öğrenci bulunamadı.'} />
  if (historyQuery.isError || !historyQuery.data) return <ErrorState message={historyQuery.error?.message ?? 'Öğrenci geçmişi yüklenemedi.'} />
  const isStaff = session.roles.some((role) => ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff'].includes(role))
  return <StudentProfile student={studentQuery.data} history={historyQuery.data} isStaff={isStaff} tab={tab} onTab={setTab} />
}

function StudentProfile({ student, history, isStaff, tab, onTab }: { student: Student; history: StudentHistory; isStaff: boolean; tab: string; onTab: (tab: string) => void }) {
  const tabs = [
    ['profile', 'Genel bilgiler'], ['placements', 'Yerleşim geçmişi'], ['finance', 'Ücret ve ödemeler'],
    ['leaves', 'İzin geçmişi'], ['movements', 'Giriş ve çıkış'], ['departure', 'Ayrılış'],
  ] as const
  return (
    <>
      <PageTitle eyebrow="ÖĞRENCİ PROFİLİ" title={`${student.firstName} ${student.lastName}`} description={`${student.studentNumber} · ${student.email}`} action={<Link to={isStaff ? '/students' : '/dashboard'} className="button button-secondary"><ArrowLeft size={14} /> {isStaff ? 'Öğrenci listesi' : 'Panele dön'}</Link>} />
      <div className="student-hero profile-hero"><span className="avatar"><UserRound size={20} /></span><span><h2>{student.firstName} {student.lastName}</h2><p>{student.universityName}{student.departmentName ? ` · ${student.departmentName}` : ''}</p></span><span className="profile-status"><StatusBadge value={student.status} /></span></div>
      <div className="tabs" role="tablist" aria-label="Öğrenci profili bölümleri">{tabs.map(([id, label]) => <button key={id} className={`tab ${tab === id ? 'active' : ''}`} role="tab" aria-selected={tab === id} onClick={() => onTab(id)}>{label}</button>)}</div>
      {tab === 'profile' && <ProfileFields student={student} isStaff={isStaff} />}
      {tab === 'placements' && <PlacementHistory history={history} />}
      {tab === 'finance' && <FinanceHistory history={history} />}
      {tab === 'leaves' && <LeaveHistory history={history} />}
      {tab === 'movements' && <MovementHistory history={history} />}
      {tab === 'departure' && <DepartureHistory history={history} student={student} isStaff={isStaff} />}
    </>
  )
}

function ProfileFields({ student, isStaff }: { student: Student; isStaff: boolean }) {
  const [editing, setEditing] = useState(false)
  const [showAccountForm, setShowAccountForm] = useState(false)
  const queryClient = useQueryClient()
  const { show } = useToast()
  const confirm = useConfirmation()
  const update = useMutation({
    mutationFn: (values: UpdateValues) => api.updateStudent(student.studentId, {
      firstName: values.firstName, lastName: values.lastName, email: values.email,
      phone: values.phone || null, universityId: Number(values.universityId),
      departmentId: values.departmentId ? Number(values.departmentId) : null,
      enrollmentDate: values.enrollmentDate, emergencyContactName: values.emergencyContactName || null,
      emergencyContactPhone: values.emergencyContactPhone || null, rowVersion: student.rowVersion,
      dateOfBirth: values.dateOfBirth || null,
    }),
    onSuccess: () => { show('Öğrenci bilgileri güncellendi.'); setEditing(false); void queryClient.invalidateQueries({ queryKey: ['student', student.studentId] }); void queryClient.invalidateQueries({ queryKey: ['students'] }) },
    onError: (error) => show(error.message, 'error'),
  })
  const createAccount = useMutation({
    mutationFn: (values: StudentAccountValues) => api.createStudentAccount(student.studentId, values),
    onSuccess: () => {
      show('Öğrenci portalı hesabı oluşturuldu.')
      setShowAccountForm(false)
      void queryClient.invalidateQueries({ queryKey: ['student', student.studentId] })
      void queryClient.invalidateQueries({ queryKey: ['students'] })
    },
    onError: (error) => show(error.message, 'error'),
  })
  const setStatus = useMutation({
    mutationFn: (status: string) => api.setStudentStatus(student.studentId, status),
    onSuccess: () => {
      show('Öğrenci durumu güncellendi.')
      void queryClient.invalidateQueries({ queryKey: ['student', student.studentId] })
      void queryClient.invalidateQueries({ queryKey: ['students'] })
    },
    onError: (error) => show(error.message, 'error'),
  })
  return (
    <>
      <Panel title="Öğrenci bilgileri" description="İletişim ve üniversite bilgileri" action={isStaff ? <Button variant="secondary" onClick={() => setEditing((value) => !value)}><UserRoundPen size={14} />{editing ? 'Düzenlemeyi kapat' : 'Bilgileri düzenle'}</Button> : undefined}>
        {editing ? <StudentEditForm student={student} onSubmit={(values) => update.mutate(values)} onCancel={() => setEditing(false)} busy={update.isPending} /> : (
          <div className="detail-grid">
            <Detail label="Öğrenci numarası" value={student.studentNumber} /><Detail label="Durum" value={<StatusBadge value={student.status} />} />
            <Detail label="E-posta" value={student.email} /><Detail label="Telefon" value={student.phone ?? 'Belirtilmemiş'} />
            <Detail label="Üniversite" value={student.universityName} /><Detail label="Bölüm" value={student.departmentName ?? 'Belirtilmemiş'} />
            <Detail label="Doğum tarihi" value={student.dateOfBirth ? date(student.dateOfBirth) : 'Belirtilmemiş'} />
            <Detail label="Yurt ve oda" value={student.roomNumber ? `${student.dormitoryName} · ${student.buildingName} · ${student.roomNumber} · ${student.bedLabel}` : 'Aktif yatak ataması yok'} />
          </div>
        )}
        {isStaff && student.status !== 'Departed' && <div className="form-grid section-gap"><Field label="Öğrenci durumu"><select value={student.status} disabled={setStatus.isPending} onChange={(event) => {
          const nextStatus = event.target.value
          if (nextStatus === 'Active') setStatus.mutate(nextStatus)
          else void confirm({ title: 'Öğrenci durumu değiştirilsin mi?', description: 'Durum değişikliği yeni yerleşim ve portal işlemlerini etkileyebilir.', affectedRecord: student.studentNumber + ' · ' + student.firstName + ' ' + student.lastName, currentState: student.status === 'Suspended' ? 'Donduruldu' : student.status === 'Inactive' ? 'Pasif' : 'Aktif', proposedState: nextStatus === 'Suspended' ? 'Donduruldu' : 'Pasif', consequences: 'Öğrenci kaydı ve geçmiş işlemleri korunur.', tone: 'danger' }).then((accepted) => { if (accepted) setStatus.mutate(nextStatus) })
        }}><option value="Active">Aktif</option><option value="Suspended">Donduruldu</option><option value="Inactive">Pasif</option></select></Field></div>}
      </Panel>
      {isStaff && <Panel title="Öğrenci portalı" description="Öğrencinin kendi izin ve hesap bilgilerine erişmesi için giriş hesabı">
        {student.hasUserAccount ? <p className="page-description">Portal hesabı bu öğrenci profiline bağlı.</p> : student.status !== 'Active' ? <p className="page-description">Portal hesabı oluşturmak için öğrenci durumu Aktif olmalıdır.</p> : <>
          {!showAccountForm && <Button variant="secondary" onClick={() => setShowAccountForm(true)}><Plus size={14} /> Portal hesabı oluştur</Button>}
          {showAccountForm && <StudentAccountForm student={student} busy={createAccount.isPending} onCancel={() => setShowAccountForm(false)} onSubmit={(values) => createAccount.mutate(values)} />}
        </>}
      </Panel>}
    </>
  )
}

function StudentEditForm({ student, onSubmit, onCancel, busy }: { student: Student; onSubmit: (values: UpdateValues) => void; onCancel: () => void; busy: boolean }) {
  const universities = useQuery({ queryKey: ['universities'], queryFn: api.universities })
  const form = useForm<UpdateValues>({ resolver: zodResolver(updateSchema), defaultValues: { firstName: student.firstName, lastName: student.lastName, email: student.email, phone: latinDigits(student.phone ?? ''), universityId: String(student.universityId), departmentId: student.departmentId ? String(student.departmentId) : '', enrollmentDate: student.enrollmentDate, dateOfBirth: student.dateOfBirth ?? '', emergencyContactName: student.emergencyContactName ?? '', emergencyContactPhone: latinDigits(student.emergencyContactPhone ?? ''), rowVersion: student.rowVersion } })
  const universityId = useWatch({ control: form.control, name: 'universityId' })
  const departmentId = useWatch({ control: form.control, name: 'departmentId' })
  const universityField = form.register('universityId', { onChange: (event) => {
    if (event.target.value !== universityId) form.setValue('departmentId', '', { shouldDirty: true, shouldValidate: true })
  } })
  const departments = useQuery({ queryKey: ['departments', universityId], queryFn: () => api.departments(Number(universityId)), enabled: Boolean(universityId) })
  return <form onSubmit={form.handleSubmit(onSubmit)} className="section-gap">
    <div className="form-grid">
      <Field label="Ad" error={form.formState.errors.firstName?.message}><input {...form.register('firstName')} /></Field>
      <Field label="Soyad" error={form.formState.errors.lastName?.message}><input {...form.register('lastName')} /></Field>
      <Field label="E-posta" error={form.formState.errors.email?.message}><input type="email" {...form.register('email')} /></Field>
      <Field label="Telefon"><LatinDigitInput type="tel" {...form.register('phone')} /></Field>
      <Field label="Üniversite"><select {...universityField} value={universityId}><option value="">Seçin</option>{universities.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <Field label="Bölüm"><select {...form.register('departmentId')} value={departmentId} disabled={!universityId}><option value="">Seçin</option>{departments.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <Controller control={form.control} name="enrollmentDate" render={({ field }) => <LocalizedDateField label="Kayıt tarihi" value={field.value} onChange={field.onChange} required />} />
      <Controller control={form.control} name="dateOfBirth" render={({ field }) => <LocalizedDateField label="Doğum tarihi (isteğe bağlı)" value={field.value} onChange={field.onChange} minDate="1900-01-01" maxDate={todayUtcDate()} clearable showTodayButton={false} />} />
      <Field label="Acil kişi"><input {...form.register('emergencyContactName')} /></Field>
      <Field label="Acil kişi telefonu"><LatinDigitInput type="tel" {...form.register('emergencyContactPhone')} /></Field>
    </div>
    <div className="form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Vazgeç</Button><Button disabled={busy}>{busy ? 'Kaydediliyor…' : 'Değişiklikleri kaydet'}</Button></div>
  </form>
}

function StudentAccountForm({ student, onSubmit, onCancel, busy }: { student: Student; onSubmit: (values: StudentAccountValues) => void; onCancel: () => void; busy: boolean }) {
  const form = useForm<StudentAccountValues>({
    resolver: zodResolver(studentAccountSchema),
    defaultValues: { userName: student.email.split('@')[0] ?? '', password: '' },
  })
  return <form onSubmit={form.handleSubmit(onSubmit)} className="section-gap">
    <div className="form-grid">
      <Field label="Kullanıcı adı" error={form.formState.errors.userName?.message}><input autoComplete="username" {...form.register('userName')} /></Field>
      <Field label="İlk parola (en az 12 karakter)" error={form.formState.errors.password?.message}><input type="password" autoComplete="new-password" {...form.register('password')} /></Field>
    </div>
    <p className="page-description">Hesap, {student.email} e-posta adresine bağlanır. Öğrenci daha sonra parolasını Hesap ve parola bölümünden değiştirebilir.</p>
    <div className="form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Vazgeç</Button><Button disabled={busy}>{busy ? 'Oluşturuluyor…' : 'Hesabı oluştur'}</Button></div>
  </form>
}

function PlacementHistory({ history }: { history: StudentHistory }) {
  return <Panel title="Yerleşim geçmişi" description="Yurt, bina, kat, oda ve yatak atamaları">
    {history.placements.length === 0 ? <EmptyState title="Yerleşim kaydı bulunmuyor" description="Öğrenciye henüz yatak ataması yapılmamış." /> : <TableFrame><thead><tr><th>Yurt / oda</th><th>Yatak</th><th>Başlangıç</th><th>Bitiş</th><th>Açıklama</th></tr></thead><tbody>{history.placements.map((item) => <tr key={item.placementId}><td><span className="cell-primary">{item.dormitoryName} · {item.buildingName}</span><span className="cell-secondary">Kat {item.floorNumber} · Oda {item.roomNumber}</span></td><td>{item.bedLabel}</td><td>{date(item.startDate)}</td><td>{date(item.endDate)}</td><td>{item.endReason ?? (item.endDate ? '—' : <StatusBadge value="Active" />)}</td></tr>)}</tbody></TableFrame>}
  </Panel>
}

function FinanceHistory({ history }: { history: StudentHistory }) {
  return <div className="content-grid">
    <Panel title="Ücretler" description="Ücret ve tahsilat bakiye özeti">{history.fees.length === 0 ? <EmptyState title="Ücret kaydı bulunmuyor" description="Henüz bu öğrenciye ücret tanımlanmamış." /> : <TableFrame><thead><tr><th>Ücret</th><th>Vade</th><th>Tutar</th><th>Ödenen</th><th>Bakiye</th><th>Durum</th></tr></thead><tbody>{history.fees.map((item) => <tr key={item.studentFeeId}><td><span className="cell-primary">{item.feeType}</span><span className="cell-secondary">{item.description}</span></td><td>{date(item.dueDate)}</td><td>{money(item.amount)}</td><td>{money(item.amountPaid)}</td><td>{money(item.balance)}</td><td><StatusBadge value={item.balanceStatus} /></td></tr>)}</tbody></TableFrame>}</Panel>
    <Panel title="Ödeme hareketleri" description="Makbuzlar ve değiştirilemez ödeme defteri">{history.payments.length === 0 ? <EmptyState title="Ödeme hareketi yok" description="Öğrenciye ait tahsilat ve ters kayıt bulunmuyor." /> : <TableFrame><thead><tr><th>Tarih</th><th>Makbuz</th><th>Yöntem</th><th>Tutar</th><th>Tür</th></tr></thead><tbody>{history.payments.map((item) => <tr key={item.paymentId}><td>{dateTime(item.paidAtUtc)}</td><td>{item.receiptNumber}</td><td>{paymentMethod(item.paymentMethod)}</td><td>{money(item.amount)}</td><td><StatusBadge value={item.paymentKind} /></td></tr>)}</tbody></TableFrame>}</Panel>
  </div>
}

function LeaveHistory({ history }: { history: StudentHistory }) {
  return <Panel title="İzin geçmişi" description="Başvuru ve değerlendirme kayıtları">{history.leaves.length === 0 ? <EmptyState title="İzin başvurusu yok" description="Öğrencinin izin başvuruları burada listelenir." /> : <TableFrame><thead><tr><th>Başlangıç / bitiş</th><th>Neden</th><th>Başvuru tarihi</th><th>Durum</th><th>Değerlendirme</th></tr></thead><tbody>{history.leaves.map((item) => <tr key={item.leaveRequestId}><td><span className="cell-primary">{dateTime(item.startsAtUtc)}</span><span className="cell-secondary">{dateTime(item.endsAtUtc)}</span></td><td>{item.reason}</td><td>{date(item.requestedAtUtc)}</td><td><StatusBadge value={item.status} /></td><td>{item.reviewNote ?? '—'}</td></tr>)}</tbody></TableFrame>}</Panel>
}

function MovementHistory({ history }: { history: StudentHistory }) {
  return <Panel title="Giriş ve çıkış geçmişi" description="Güvenlik tarafından kaydedilen hareketler">{history.movements.length === 0 ? <EmptyState title="Hareket bulunmuyor" description="Henüz giriş veya çıkış kaydı yok." /> : <TableFrame><thead><tr><th>Hareket</th><th>Tarih ve saat</th><th>Not</th></tr></thead><tbody>{history.movements.map((item) => <tr key={item.accessLogId}><td><StatusBadge value={item.eventType} /></td><td>{dateTime(item.occurredAtUtc)}</td><td>{item.note ?? '—'}</td></tr>)}</tbody></TableFrame>}</Panel>
}

function DepartureHistory({ history, student, isStaff }: { history: StudentHistory; student: Student; isStaff: boolean }) {
  const [showForm, setShowForm] = useState(false)
  const queryClient = useQueryClient()
  const { show } = useToast()
  const confirm = useConfirmation()
  const form = useForm<{ departedAtUtc: string; reason: string }>({ defaultValues: { departedAtUtc: todayLocalDateTime(), reason: '' } })
  const departure = useMutation({
    mutationFn: (values: { departedAtUtc: string; reason: string }) => api.departure(student.studentId, new Date(values.departedAtUtc).toISOString(), values.reason),
    onSuccess: () => { show('Ayrılış işlemi tamamlandı.'); setShowForm(false); void queryClient.invalidateQueries({ queryKey: ['student', student.studentId] }); void queryClient.invalidateQueries({ queryKey: ['student-history', student.studentId] }); void queryClient.invalidateQueries({ queryKey: ['dashboard'] }) },
    onError: (error) => show(error.message, 'error'),
  })
  return <div className="content-grid">
    <Panel title="Ayrılış geçmişi" description="Öğrencinin yurttan ayrılma kayıtları" action={isStaff && student.status === 'Active' ? <Button variant="danger" onClick={() => setShowForm((value) => !value)}>Ayrılış işlemi</Button> : undefined}>
      {showForm && <form className="inline-form" onSubmit={form.handleSubmit(async (value) => {
        const accepted = await confirm({ title: 'Yurttan ayrılış onaylansın mı?', description: 'Ayrılış politikası açık bakiye ve izin kurallarını denetler.', affectedRecord: student.studentNumber + ' · ' + student.firstName + ' ' + student.lastName, currentState: 'Aktif yurt sakini', proposedState: 'Yurttan ayrıldı', consequences: 'Yerleşim kapatılır; öğrenci ve geçmiş kayıtları korunur.', tone: 'danger' })
        if (accepted) departure.mutate(value)
      })}><Controller control={form.control} name="departedAtUtc" render={({ field }) => <LocalizedDateField label="Ayrılış zamanı (yerel saat)" value={field.value} onChange={field.onChange} mode="dateTime" required />} /><Field label="Ayrılış nedeni"><input required minLength={2} {...form.register('reason')} /></Field><Button disabled={departure.isPending}>{departure.isPending ? 'İşleniyor…' : 'Ayrılışı kaydet'}</Button></form>}
      {history.departures.length === 0 ? <EmptyState title="Ayrılış kaydı yok" description="Ayrılış işlemleri bu bölümde geçmiş olarak tutulur." /> : <TableFrame><thead><tr><th>Tarih</th><th>Neden</th></tr></thead><tbody>{history.departures.map((item) => <tr key={item.departureId}><td>{dateTime(item.departedAtUtc)}</td><td>{item.reason}</td></tr>)}</tbody></TableFrame>}
    </Panel>
  </div>
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return <div className="detail-item"><span>{label}</span><strong>{value}</strong></div>
}

function paymentMethod(value: string) {
  const labels: Record<string, string> = { Cash: 'Nakit', BankTransfer: 'Banka transferi', Card: 'Kart', Other: 'Diğer' }
  return labels[value] ?? value
}
