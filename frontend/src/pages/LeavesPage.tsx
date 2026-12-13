import { useDeferredValue, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { CalendarDays, Check, Search, X } from 'lucide-react'
import { api } from '../api'
import { LatinDigitInput } from '../numeric-input'
import { useConfirmation } from '../useConfirmation'
import { Button, EmptyState, ErrorState, Field, LoadingState, PageTitle, PaginationBar, Panel, StatusBadge, TableFrame } from '../components'
import { useToast } from '../useToast'
import { dateTime } from '../format'
import type { Session } from '../types'
import { LocalizedDateField } from '../localized-date-picker'

const requestSchema = z.object({ startsAt: z.string().min(1, 'Başlangıç zamanı zorunludur.'), endsAt: z.string().min(1, 'Bitiş zamanı zorunludur.'), reason: z.string().trim().min(3, 'İzin nedeni en az 3 karakter olmalıdır.').max(500) }).refine((value) => new Date(value.endsAt) > new Date(value.startsAt), { path: ['endsAt'], message: 'Bitiş zamanı başlangıçtan sonra olmalıdır.' })
type RequestValues = z.infer<typeof requestSchema>

export function LeavesPage({ session }: { session: Session }) {
  const isStudent = session.roles.includes('Student')
  const canReview = session.roles.some((role) => ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff'].includes(role))
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const queryClient = useQueryClient()
  const { show } = useToast()
  const confirm = useConfirmation()
  const leaves = useQuery({ queryKey: ['leaves', isStudent ? session.studentId : 'all', status, deferredSearch, page, pageSize], queryFn: () => api.leaves(status || undefined, isStudent ? session.studentId ?? undefined : undefined, deferredSearch, page, pageSize) })
  const form = useForm<RequestValues>({ resolver: zodResolver(requestSchema), defaultValues: { startsAt: '', endsAt: '', reason: '' } })
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['leaves'] }); void queryClient.invalidateQueries({ queryKey: ['dashboard'] }); void queryClient.invalidateQueries({ queryKey: ['student-history'] }) }
  const request = useMutation({
    mutationFn: (values: RequestValues) => api.requestLeave({ startsAtUtc: new Date(values.startsAt).toISOString(), endsAtUtc: new Date(values.endsAt).toISOString(), reason: values.reason.trim() }),
    onSuccess: () => { show('İzin başvurunuz alındı.'); setShowForm(false); form.reset(); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  const review = useMutation({
    mutationFn: ({ id, decision, note }: { id: number; decision: string; note: string }) => api.reviewLeave(id, decision, note),
    onSuccess: () => { show('İzin başvurusu güncellendi.'); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  const cancel = useMutation({
    mutationFn: api.cancelLeave,
    onSuccess: () => { show('İzin başvurusu iptal edildi.'); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  return (
    <>
      <PageTitle eyebrow="İZİN YÖNETİMİ" title={isStudent ? 'İzin başvurularım' : 'İzin işlemleri'} description={isStudent ? 'İzin başvurusu gönderin ve güncel durumunu takip edin.' : 'Öğrenci izinlerini inceleyin, onaylayın veya reddedin.'}
        action={isStudent ? <Button onClick={() => setShowForm((value) => !value)}><CalendarDays size={15} /> İzin başvurusu</Button> : undefined} />
      {showForm && isStudent && <Panel title="Yeni izin başvurusu" description="Tarih aralığını ve kısa bir açıklama girin.">
        <form className="form-grid" onSubmit={form.handleSubmit((values) => request.mutate(values))}>
          <Controller control={form.control} name="startsAt" render={({ field }) => <LocalizedDateField label="Başlangıç" value={field.value} onChange={field.onChange} mode="dateTime" required error={form.formState.errors.startsAt?.message} />} />
          <Controller control={form.control} name="endsAt" render={({ field }) => <LocalizedDateField label="Bitiş" value={field.value} onChange={field.onChange} mode="dateTime" required error={form.formState.errors.endsAt?.message} />} />
          <Field label="İzin nedeni" className="span-two" error={form.formState.errors.reason?.message}><textarea maxLength={500} placeholder="İzin talebinizi kısaca açıklayın" {...form.register('reason')} /></Field>
          <div className="form-actions span-two"><Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Vazgeç</Button><Button disabled={request.isPending}>{request.isPending ? 'Gönderiliyor…' : 'Başvuruyu gönder'}</Button></div>
        </form>
      </Panel>}
      {leaves.isError && <ErrorState message={leaves.error.message} />}
      <Panel className="section-gap" title={canReview ? 'Başvuru kuyruğu' : 'Başvurularım'} description={canReview ? 'Bekleyen başvurular listenin başında gösterilir.' : 'Başvuru durumunuz ve değerlendirme notları.'}>
        <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={search} placeholder="Öğrenci veya izin nedeni ara…" aria-label="İzin başvurularında ara" onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></div><label className="filter-select">Durum<select aria-label="İzin durumu" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">Tüm durumlar</option><option value="Pending">Bekliyor</option><option value="Approved">Onaylandı</option><option value="Rejected">Reddedildi</option><option value="Cancelled">İptal edildi</option><option value="Completed">Tamamlandı</option></select></label>{leaves.data && <span className="muted-count">{leaves.data.totalCount} başvuru</span>}</div>
        {leaves.isPending ? <LoadingState /> : !leaves.data?.items.length ? <EmptyState title="İzin başvurusu yok" description={search || status ? 'Filtrelerinize uygun başvuru bulunamadı.' : isStudent ? 'Henüz bir izin başvurusu göndermediniz.' : 'Bekleyen veya geçmiş başvurular bulunmuyor.'} /> : (
          <>
          <TableFrame minWidth={canReview ? 940 : 780}><thead><tr>{canReview && <th>Öğrenci</th>}<th>İzin dönemi</th><th>Neden</th><th>Başvuru</th><th>Durum</th><th>Değerlendirme</th>{canReview && <th>İşlem</th>}{isStudent && <th />}</tr></thead><tbody>
            {leaves.data.items.map((item) => <tr key={item.leaveRequestId}>
              {canReview && <td><span className="cell-primary">{item.firstName} {item.lastName}</span><span className="cell-secondary">{item.studentNumber}</span></td>}
              <td><span className="cell-primary">{dateTime(item.startsAtUtc)}</span><span className="cell-secondary">{dateTime(item.endsAtUtc)}</span></td>
              <td className="reason-cell">{item.reason}</td><td>{dateTime(item.requestedAtUtc)}</td><td><StatusBadge value={item.status} /></td><td>{item.reviewNote ?? '—'}</td>
              {canReview && item.status === 'Pending' && <td><ReviewActions id={item.leaveRequestId} busy={review.isPending} onDecide={(decision, note) => review.mutate({ id: item.leaveRequestId, decision, note })} />{review.isPending && <span className="cell-secondary">İşleniyor…</span>}</td>}
              {isStudent && ['Pending', 'Approved'].includes(item.status) && new Date(item.startsAtUtc) > new Date() && <td><Button className="button-small" variant="ghost" disabled={cancel.isPending} onClick={() => {
                void confirm({ title: 'İzin başvurusu iptal edilsin mi?', description: 'Bu başvuru için izin onayı artık geçerli olmayacak.', affectedRecord: 'Başvuru #' + item.leaveRequestId + ' · ' + dateTime(item.startsAtUtc), currentState: item.status === 'Approved' ? 'Onaylandı' : 'Yanıt bekliyor', proposedState: 'İptal edildi', consequences: 'Başvuru ve değerlendirme geçmişi korunur.', tone: 'danger' }).then((accepted) => { if (accepted) cancel.mutate(item.leaveRequestId) })
              }}><X size={13} /> İptal et</Button></td>}
            </tr>)}
          </tbody></TableFrame>
          <PaginationBar page={page} pageSize={pageSize} totalCount={leaves.data.totalCount} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} label="izin başvurusu" />
          </>
        )}
      </Panel>
    </>
  )
}

function ReviewActions({ id, busy, onDecide }: { id: number; busy: boolean; onDecide: (decision: string, note: string) => void }) {
  const [note, setNote] = useState('')
  return <div className="review-actions" aria-label={`Başvuru ${id} değerlendirme işlemleri`}>
    <input aria-label="Değerlendirme notu" placeholder="Not" maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
    <Button className="button-small" disabled={busy} title="Onayla" aria-label="Onayla" onClick={() => onDecide('Approved', note)}><Check size={13} /></Button>
    <Button className="button-small" variant="danger" disabled={busy} title="Reddet" aria-label="Reddet" onClick={() => onDecide('Rejected', note)}><X size={13} /></Button>
  </div>
}
