import { useDeferredValue, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BedDouble, Building2, Home, MoveRight, Plus, Search, Settings2, UserRoundCheck } from 'lucide-react'
import { api } from '../api'
import { LatinDigitInput, NumericInput } from '../numeric-input'
import { useConfirmation } from '../useConfirmation'
import { Button, EmptyState, ErrorState, Field, LoadingState, MetricCard, PageTitle, PaginationBar, Panel, TableFrame } from '../components'
import { useToast } from '../useToast'
import type { AvailableBed, InfrastructureCatalog, ManagedBed, StudentLookup } from '../types'
import { LocalizedDateField } from '../localized-date-picker'
import { todayLocalDate } from '../date-utils'
import { SearchableStudentSelect } from '../searchable-student-select'
import { SearchableBedSelect } from '../searchable-bed-select'

export function HousingPage() {
  const queryClient = useQueryClient()
  const { show } = useToast()
  const confirm = useConfirmation()
  const [roomSearch, setRoomSearch] = useState('')
  const deferredRoomSearch = useDeferredValue(roomSearch)
  const [roomPage, setRoomPage] = useState(1)
  const [roomPageSize, setRoomPageSize] = useState(25)
  const [bedSearch, setBedSearch] = useState('')
  const deferredBedSearch = useDeferredValue(bedSearch)
  const [bedPage, setBedPage] = useState(1)
  const [bedPageSize, setBedPageSize] = useState(25)
  const rooms = useQuery({ queryKey: ['rooms', deferredRoomSearch, roomPage, roomPageSize], queryFn: () => api.rooms(deferredRoomSearch, roomPage, roomPageSize) })
  const summary = useQuery({ queryKey: ['housing-summary'], queryFn: api.housingSummary })
  const availability = useQuery({ queryKey: ['available-beds-summary'], queryFn: () => api.availableBeds('', 1, 1) })
  const catalog = useQuery({ queryKey: ['infrastructure-catalog'], queryFn: api.infrastructureCatalog })
  const managedBeds = useQuery({ queryKey: ['managed-beds', deferredBedSearch, bedPage, bedPageSize], queryFn: () => api.managedBeds(deferredBedSearch, bedPage, bedPageSize) })
  const [showInfrastructure, setShowInfrastructure] = useState(false)
  const [studentId, setStudentId] = useState('')
  const [bedId, setBedId] = useState('')
  const [startDate, setStartDate] = useState(todayLocalDate())
  const [transferStudentId, setTransferStudentId] = useState('')
  const [transferBedId, setTransferBedId] = useState('')
  const [selectedTransferStudent, setSelectedTransferStudent] = useState<StudentLookup | null>(null)
  const [selectedTransferBed, setSelectedTransferBed] = useState<AvailableBed | null>(null)
  const [reason, setReason] = useState('')
  const [effectiveDate, setEffectiveDate] = useState(todayLocalDate())
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['rooms'] })
    void queryClient.invalidateQueries({ queryKey: ['housing-summary'] })
    void queryClient.invalidateQueries({ queryKey: ['available-beds-search'] })
    void queryClient.invalidateQueries({ queryKey: ['managed-beds'] })
    void queryClient.invalidateQueries({ queryKey: ['infrastructure-catalog'] })
    void queryClient.invalidateQueries({ queryKey: ['students'] })
    void queryClient.invalidateQueries({ queryKey: ['student-options-search'] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }
  const assign = useMutation({
    mutationFn: () => api.assign(Number(studentId), Number(bedId), startDate),
    onSuccess: () => { show('Yatak ataması tamamlandı.'); setStudentId(''); setBedId(''); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  const transfer = useMutation({
    mutationFn: () => api.transfer(Number(transferStudentId), Number(transferBedId), reason.trim(), effectiveDate),
    onSuccess: () => { show('Oda ve yatak transferi tamamlandı.'); setTransferStudentId(''); setTransferBedId(''); setSelectedTransferStudent(null); setSelectedTransferBed(null); setReason(''); refresh() },
    onError: (error) => show(error.message, 'error'),
  })
  const roomRows = rooms.data?.items ?? []
  const occupied = summary.data?.occupiedBeds ?? roomRows.reduce((sum, item) => sum + item.occupiedBeds, 0)
  const available = summary.data?.availableBeds ?? availability.data?.totalCount ?? 0
  const capacity = summary.data?.operationalBeds ?? 0
  const totalRooms = summary.data?.totalRooms ?? rooms.data?.totalCount ?? 0
  const issue = rooms.error ?? availability.error ?? catalog.error ?? managedBeds.error ?? summary.error

  const roomState = useMutation({
    mutationFn: ({ id, status, isActive }: { id: number; status: string; isActive: boolean }) => api.setRoomState(id, status, isActive),
    onSuccess: () => { refresh(); show('Oda durumu güncellendi.') },
    onError: (error) => show(error.message, 'error'),
  })
  const bedState = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.setBedState(id, status),
    onSuccess: () => { refresh(); show('Yatak durumu güncellendi.') },
    onError: (error) => show(error.message, 'error'),
  })

  return (
    <>
      <PageTitle eyebrow="KONAKLAMA OPERASYONLARI" title="Yurt ve yatak planı" description="Doluluk durumunu izleyin, yatak atayın ve transferleri yönetin."
        action={<Button variant="secondary" onClick={() => setShowInfrastructure((value) => !value)}><Settings2 size={14} /> Altyapıyı yönet</Button>} />
      {issue && <ErrorState message={issue.message} />}
      {showInfrastructure && <InfrastructureEditor catalog={catalog.data} onChanged={refresh} />}
      <div className="metric-grid">
        <MetricCard label="Toplam oda" value={totalRooms} note="Yurt envanterindeki odalar" icon={<Home />} />
        <MetricCard label="Operasyonel yatak" value={capacity} note="Bakım dışı yatak kapasitesi" icon={<BedDouble />} tone="blue" />
        <MetricCard label="Dolu yatak" value={occupied} note="Aktif yerleşim" icon={<UserRoundCheck />} tone="teal" />
        <MetricCard label="Boş yatak" value={available} note="Yeni atama yapılabilir" icon={<Building2 />} tone="amber" />
      </div>
      <div className="content-grid two-col section-gap">
        <Panel title="Yeni yatak ataması" description="Aktif öğrenciyi müsait yatağa yerleştirin.">
            <form className="form-grid" onSubmit={(event) => { event.preventDefault(); assign.mutate() }}>
              <Field label="Öğrenci"><SearchableStudentSelect value={studentId} onChange={setStudentId} placement="unplaced" required /></Field>
              <Field label="Yatak"><SearchableBedSelect value={bedId} onChange={setBedId} required /></Field>
              <LocalizedDateField label="Başlangıç tarihi" required value={startDate} onChange={setStartDate} />
              <div className="form-actions form-submit-row"><Button disabled={!studentId || !bedId || assign.isPending}><Plus size={14} />{assign.isPending ? 'Atanıyor…' : 'Yatağı ata'}</Button></div>
            </form>
        </Panel>
        <Panel title="Oda transferi" description="Öğrencinin mevcut yerleşimini yeni yatağa taşıyın.">
            <form className="form-grid" onSubmit={(event) => {
              event.preventDefault()
              const student = selectedTransferStudent
              const bed = selectedTransferBed
              if (student && bed) void confirm({ title: 'Oda transferi onaylansın mı?', description: 'Öğrencinin yatak ataması seçtiğiniz hedef yatağa taşınacak.', affectedRecord: student.studentNumber + ' · ' + student.firstName + ' ' + student.lastName, currentState: 'Mevcut oda ' + student.roomNumber, proposedState: bedLocation(bed), consequences: 'Eski yerleşim geçmişte kalır; değişiklik tek transaction içinde uygulanır.' }).then((accepted) => { if (accepted) transfer.mutate() })
            }}>
              <Field label="Öğrenci"><SearchableStudentSelect value={transferStudentId} onChange={setTransferStudentId} placement="placed" onSelected={setSelectedTransferStudent} required /></Field>
              <Field label="Hedef yatak"><SearchableBedSelect value={transferBedId} onChange={setTransferBedId} onSelected={setSelectedTransferBed} ariaLabel="Hedef yatak" required /></Field>
              <Field label="Transfer nedeni" className="span-two"><input required minLength={3} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Örn. Oda değişikliği talebi" /></Field>
              <LocalizedDateField label="Geçerlilik tarihi" required value={effectiveDate} onChange={setEffectiveDate} />
              <div className="form-actions form-submit-row"><Button variant="secondary" disabled={!transferStudentId || !transferBedId || reason.trim().length < 3 || transfer.isPending}><MoveRight size={14} />{transfer.isPending ? 'Taşınıyor…' : 'Transferi uygula'}</Button></div>
            </form>
        </Panel>
      </div>
      <div className="section-gap">
        <Panel title="Oda dolulukları" description="Yurt, bina, kat ve oda bazında güncel yatak durumu">
          <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={roomSearch} placeholder="Yurt, bina veya oda ara…" aria-label="Oda doluluklarında ara" onChange={(event) => { setRoomSearch(event.target.value); setRoomPage(1) }} /></div>{rooms.data && <span className="muted-count">{rooms.data.totalCount} oda</span>}</div>
          {rooms.isPending ? <LoadingState /> : roomRows.length === 0 ? <EmptyState title="Oda kaydı bulunamadı" description={roomSearch ? 'Aramanıza uygun oda bulunamadı.' : 'Veritabanına oda ve yatak eklediğinizde doluluk görünümü burada listelenir.'} /> : (
            <>
            <TableFrame minWidth={830}><thead><tr><th>Yurt / bina</th><th>Kat / oda</th><th>Oda tipi</th><th>Yatak</th><th>Doluluk</th><th>Durum</th></tr></thead><tbody>
              {roomRows.map((room) => <tr key={room.roomId}><td><span className="cell-primary">{room.dormitoryName}</span><span className="cell-secondary">{room.buildingName}</span></td><td>Kat {room.floorNumber} · {room.roomNumber}</td><td>{room.roomType}</td><td><span className="cell-primary">{room.occupiedBeds} / {room.operationalBeds}</span><span className="cell-secondary">{room.availableBeds} boş</span></td><td><div className="table-progress"><span style={{ width: `${room.occupancyPercent ?? 0}%` }} /></div><span className="cell-secondary">%{(room.occupancyPercent ?? 0).toLocaleString('tr-TR')}</span></td><td><div className="row-actions"><select className="status-select" aria-label={`${room.roomNumber} oda durumu`} value={room.maintenanceStatus} disabled={roomState.isPending || (room.occupiedBeds > 0 && room.maintenanceStatus === 'Operational')} onChange={(event) => roomState.mutate({ id: room.roomId, status: event.target.value, isActive: room.isActive })}><option value="Operational">Kullanımda</option><option value="Maintenance">Bakımda</option><option value="OutOfService">Hizmet dışı</option></select><Button className="button-small" variant={room.isActive ? 'secondary' : 'ghost'} disabled={roomState.isPending || (room.occupiedBeds > 0 && room.isActive)} onClick={() => roomState.mutate({ id: room.roomId, status: room.maintenanceStatus, isActive: !room.isActive })}>{room.isActive ? 'Aktif' : 'Pasif'}</Button></div></td></tr>)}
            </tbody></TableFrame>
            <PaginationBar page={roomPage} pageSize={roomPageSize} totalCount={rooms.data?.totalCount ?? 0} onPageChange={setRoomPage} onPageSizeChange={(size) => { setRoomPageSize(size); setRoomPage(1) }} label="oda" />
            </>
          )}
        </Panel>
      </div>
      <div className="section-gap">
        <Panel title="Yatak envanteri" description="Operasyonel durum ve varsa güncel öğrenci ataması">
          <div className="toolbar"><div className="search-box"><Search size={15} /><LatinDigitInput className="input" value={bedSearch} placeholder="Yurt, oda, yatak veya öğrenci ara…" aria-label="Yatak envanterinde ara" onChange={(event) => { setBedSearch(event.target.value); setBedPage(1) }} /></div>{managedBeds.data && <span className="muted-count">{managedBeds.data.totalCount} yatak</span>}</div>
          {managedBeds.isPending ? <LoadingState /> : !managedBeds.data?.items.length ? <EmptyState title="Yatak kaydı bulunamadı" description={bedSearch ? 'Aramanıza uygun yatak bulunamadı.' : 'Oda oluşturduğunuzda yataklar burada listelenir.'} /> : <>
            <TableFrame minWidth={850}><thead><tr><th>Yurt / oda</th><th>Yatak</th><th>Atanan öğrenci</th><th>Durum</th></tr></thead><tbody>{managedBeds.data.items.map((bed) => <BedRow key={bed.bedId} bed={bed} busy={bedState.isPending} onChange={(status) => bedState.mutate({ id: bed.bedId, status })} />)}</tbody></TableFrame>
            <PaginationBar page={bedPage} pageSize={bedPageSize} totalCount={managedBeds.data.totalCount} onPageChange={setBedPage} onPageSizeChange={(size) => { setBedPageSize(size); setBedPage(1) }} label="yatak" />
          </>}
        </Panel>
      </div>
    </>
  )
}

function bedLocation(bed: AvailableBed) {
  return `${bed.dormitoryName} · ${bed.buildingName} · Kat ${bed.floorNumber} · ${bed.roomNumber} · Yatak ${bed.bedLabel} (${bed.roomType})`
}

function InfrastructureEditor({ catalog, onChanged }: { catalog: InfrastructureCatalog | undefined; onChanged: () => void }) {
  const { show } = useToast()
  const queryClient = useQueryClient()
  const [dormitory, setDormitory] = useState({ name: '', address: '', city: '' })
  const [building, setBuilding] = useState({ dormitoryId: '', name: '' })
  const [floor, setFloor] = useState({ buildingId: '', floorNumber: '0', name: '' })
  const [room, setRoom] = useState({ floorId: '', roomTypeId: '', roomNumber: '', bedCount: '4' })
  const finish = (message: string) => {
    show(message)
    onChanged()
    void queryClient.invalidateQueries({ queryKey: ['infrastructure-catalog'] })
  }
  const failed = (error: Error) => show(error.message, 'error')
  const createDormitory = useMutation({ mutationFn: () => api.createDormitory(dormitory), onSuccess: () => { setDormitory({ name: '', address: '', city: '' }); finish('Yurt kaydı oluşturuldu.') }, onError: failed })
  const createBuilding = useMutation({ mutationFn: () => api.createBuilding({ dormitoryId: Number(building.dormitoryId), name: building.name }), onSuccess: () => { setBuilding({ ...building, name: '' }); finish('Bina kaydı oluşturuldu.') }, onError: failed })
  const createFloor = useMutation({ mutationFn: () => api.createFloor({ buildingId: Number(floor.buildingId), floorNumber: Number(floor.floorNumber), name: floor.name || null }), onSuccess: () => { setFloor({ ...floor, name: '' }); finish('Kat kaydı oluşturuldu.') }, onError: failed })
  const createRoom = useMutation({ mutationFn: () => api.createRoom({ floorId: Number(room.floorId), roomTypeId: Number(room.roomTypeId), roomNumber: room.roomNumber, bedCount: Number(room.bedCount) }), onSuccess: () => { setRoom({ ...room, roomNumber: '' }); finish('Oda ve yatak kayıtları oluşturuldu.') }, onError: failed })
  return <Panel className="section-gap" title="Yurt altyapısı" description="Hiyerarşik olarak yurt, bina, kat ve oda ekleyin. Oda oluşturulunca yataklar otomatik açılır.">
    {!catalog ? <LoadingState label="Altyapı listeleri getiriliyor…" /> : <div className="content-grid two-col">
      <form className="form-grid infra-form" onSubmit={(event) => { event.preventDefault(); createDormitory.mutate() }}><strong className="infra-heading">Yurt ekle</strong><Field label="Yurt adı"><input required value={dormitory.name} onChange={(event) => setDormitory({ ...dormitory, name: event.target.value })} /></Field><Field label="Şehir"><input required value={dormitory.city} onChange={(event) => setDormitory({ ...dormitory, city: event.target.value })} /></Field><Field label="Adres" className="span-two"><input required value={dormitory.address} onChange={(event) => setDormitory({ ...dormitory, address: event.target.value })} /></Field><Button disabled={createDormitory.isPending}>{createDormitory.isPending ? 'Ekleniyor…' : 'Yurdu oluştur'}</Button></form>
      <form className="form-grid infra-form" onSubmit={(event) => { event.preventDefault(); createBuilding.mutate() }}><strong className="infra-heading">Bina ekle</strong><Field label="Yurt"><select required value={building.dormitoryId} onChange={(event) => setBuilding({ ...building, dormitoryId: event.target.value })}><option value="">Yurt seçin</option>{catalog.dormitories.filter((item) => item.isActive).map((item) => <option key={item.dormitoryId} value={item.dormitoryId}>{item.name}</option>)}</select></Field><Field label="Bina adı"><input required value={building.name} onChange={(event) => setBuilding({ ...building, name: event.target.value })} /></Field><Button disabled={createBuilding.isPending || !catalog.dormitories.length}>{createBuilding.isPending ? 'Ekleniyor…' : 'Binayı oluştur'}</Button></form>
      <form className="form-grid infra-form" onSubmit={(event) => { event.preventDefault(); createFloor.mutate() }}><strong className="infra-heading">Kat ekle</strong><Field label="Bina"><select required value={floor.buildingId} onChange={(event) => setFloor({ ...floor, buildingId: event.target.value })}><option value="">Bina seçin</option>{catalog.buildings.filter((item) => item.isActive).map((item) => <option key={item.buildingId} value={item.buildingId}>{item.dormitoryName} · {item.name}</option>)}</select></Field><Field label="Kat numarası"><NumericInput min={0} max={100} value={floor.floorNumber} onValueChange={(floorNumber) => setFloor({ ...floor, floorNumber })} /></Field><Field label="Kat adı (isteğe bağlı)"><input value={floor.name} onChange={(event) => setFloor({ ...floor, name: event.target.value })} /></Field><Button disabled={createFloor.isPending || !catalog.buildings.length}>{createFloor.isPending ? 'Ekleniyor…' : 'Katı oluştur'}</Button></form>
      <form className="form-grid infra-form" onSubmit={(event) => { event.preventDefault(); createRoom.mutate() }}><strong className="infra-heading">Oda ve yatak ekle</strong><Field label="Kat"><select required value={room.floorId} onChange={(event) => setRoom({ ...room, floorId: event.target.value })}><option value="">Kat seçin</option>{catalog.floors.filter((item) => item.isActive).map((item) => <option key={item.floorId} value={item.floorId}>{item.buildingName} · Kat {item.floorNumber}{item.name ? ` · ${item.name}` : ''}</option>)}</select></Field><Field label="Oda türü"><select required value={room.roomTypeId} onChange={(event) => setRoom({ ...room, roomTypeId: event.target.value })}><option value="">Tür seçin</option>{catalog.roomTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><Field label="Oda numarası"><LatinDigitInput required value={room.roomNumber} onChange={(event) => setRoom({ ...room, roomNumber: event.target.value })} /></Field><Field label="Yatak sayısı (1–12)"><NumericInput min={1} max={12} value={room.bedCount} onValueChange={(bedCount) => setRoom({ ...room, bedCount })} /></Field><Button disabled={createRoom.isPending || !catalog.floors.length || !catalog.roomTypes.length}>{createRoom.isPending ? 'Oluşturuluyor…' : 'Oda ve yatakları oluştur'}</Button></form>
    </div>}
  </Panel>
}

function BedRow({ bed, busy, onChange }: { bed: ManagedBed; busy: boolean; onChange: (status: string) => void }) {
  return <tr><td><span className="cell-primary">{bed.dormitoryName} · {bed.buildingName}</span><span className="cell-secondary">Kat {bed.floorNumber} · Oda {bed.roomNumber}</span></td><td>{bed.bedLabel}</td><td>{bed.studentName ? <><span className="cell-primary">{bed.studentName}</span><span className="cell-secondary">{bed.studentNumber}</span></> : '—'}</td><td><select className="status-select" aria-label={`${bed.roomNumber} ${bed.bedLabel} yatak durumu`} value={bed.status} disabled={busy || Boolean(bed.studentId)} onChange={(event) => onChange(event.target.value)}><option value="Available">Müsait</option><option value="Maintenance">Bakımda</option><option value="OutOfService">Hizmet dışı</option></select></td></tr>
}
