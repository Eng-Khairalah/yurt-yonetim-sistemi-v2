import { useDeferredValue, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DoorOpen, LogIn, LogOut, Search } from 'lucide-react'
import { api } from '../api'
import { LatinDigitInput } from '../numeric-input'
import { Button, EmptyState, ErrorState, Field, LoadingState, PageTitle, PaginationBar, Panel, StatusBadge, TableFrame } from '../components'
import { useToast } from '../useToast'
import { dateTime } from '../format'
import type { Session } from '../types'
import { SearchableStudentSelect } from '../searchable-student-select'

export function AccessPage({ session }: { session: Session }) {
  const isStudent = session.roles.includes('Student')
  const canRecord = session.roles.some((role) => ['SystemAdministrator', 'DormitoryManager', 'DormitoryStaff', 'SecurityStaff'].includes(role))
  const queryClient = useQueryClient()
  const { show } = useToast()
  const [studentId, setStudentId] = useState('')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [eventType, setEventType] = useState('Entry')
  const [note, setNote] = useState('')
  const logs = useQuery({ queryKey: ['access-logs', isStudent ? session.studentId : 'all', deferredSearch, page, pageSize], queryFn: () => api.accessLogs(isStudent ? session.studentId ?? undefined : undefined, page, pageSize, deferredSearch) })
  const record = useMutation({
    mutationFn: () => api.recordAccess({ studentId: Number(studentId), eventType, note: note.trim() || null, occurredAtUtc: null }),
    onSuccess: () => {
      show(eventType === 'Entry' ? 'Öğrenci girişi kaydedildi.' : 'Öğrenci çıkışı kaydedildi.')
      setStudentId(''); setNote('')
      void queryClient.invalidateQueries({ queryKey: ['access-logs'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['student-history'] })
    },
    onError: (error) => show(error.message, 'error'),
  })
  return (
    <>
      <PageTitle eyebrow="YURT GÜVENLİĞİ" title={isStudent ? 'Giriş ve çıkışlarım' : 'Giriş ve çıkış kayıtları'} description={isStudent ? 'Yurda ait kişisel hareket geçmişinizi görüntüleyin.' : 'Güvenlik ekibi öğrenci hareketlerini tarih sırasıyla kaydeder.'} />
      {canRecord && <Panel title="Hareket kaydı ekle" description="Güncel saat otomatik olarak kaydedilir.">
          <form className="inline-form" onSubmit={(event) => { event.preventDefault(); record.mutate() }}>
            <Field label="Öğrenci"><SearchableStudentSelect value={studentId} onChange={setStudentId} required /></Field>
            <Field label="Hareket türü"><select value={eventType} onChange={(event) => setEventType(event.target.value)}><option value="Entry">Giriş</option><option value="Exit">Çıkış</option></select></Field>
            <Field label="Not (isteğe bağlı)"><input maxLength={240} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ek bilgi" /></Field>
            <Button disabled={!studentId || record.isPending}>{record.isPending ? 'Kaydediliyor…' : <>{eventType === 'Entry' ? <LogIn size={14} /> : <LogOut size={14} />}{eventType === 'Entry' ? 'Girişi kaydet' : 'Çıkışı kaydet'}</>}</Button>
          </form>
      </Panel>}
      {logs.isError && <ErrorState message={logs.error.message} />}
      <Panel className="section-gap" title="Hareket geçmişi" description={isStudent ? 'Kişisel giriş ve çıkış geçmişiniz.' : 'Son kayıt en üstte gösterilir.'}>
        <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={search} placeholder="Öğrenci, numara veya not ara…" aria-label="Giriş ve çıkışlarda ara" onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></div>{logs.data && <span className="muted-count">{logs.data.totalCount} hareket</span>}</div>
        {logs.isPending ? <LoadingState /> : !logs.data?.items.length ? <EmptyState title="Hareket kaydı yok" description={search ? 'Aramanıza uygun hareket bulunamadı.' : 'Henüz giriş veya çıkış olayı kaydedilmemiş.'} /> : (
          <>
          <TableFrame minWidth={750}><thead><tr>{!isStudent && <th>Öğrenci</th>}<th>Hareket</th><th>Tarih ve saat</th><th>Not</th></tr></thead><tbody>
            {logs.data.items.map((item) => <tr key={item.accessLogId}>
              {!isStudent && <td><span className="cell-primary">{item.firstName} {item.lastName}</span><span className="cell-secondary">{item.studentNumber}</span></td>}
              <td><span className="movement-label"><span className={`movement-icon ${item.eventType === 'Entry' ? 'movement-in' : 'movement-out'}`}><DoorOpen size={15} /></span><StatusBadge value={item.eventType} /></span></td>
              <td>{dateTime(item.occurredAtUtc)}</td><td>{item.note ?? '—'}</td>
            </tr>)}
          </tbody></TableFrame>
          <PaginationBar page={page} pageSize={pageSize} totalCount={logs.data.totalCount} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} label="hareket" />
          </>
        )}
      </Panel>
    </>
  )
}
