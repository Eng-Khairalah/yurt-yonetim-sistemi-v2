import { useQuery } from '@tanstack/react-query'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, BedDouble, Building2, CircleDollarSign, DoorOpen, GraduationCap, Home, Users, WalletCards } from 'lucide-react'
import { api } from '../api'
import { auditActionLabel, auditEntityLabel, dateTime, money } from '../format'
import { EmptyState, ErrorState, LoadingState, MetricCard, PageTitle, Panel, StatusBadge, TableFrame } from '../components'
import type { Dashboard, Session, StudentDashboard } from '../types'

const chartColors = ['#655fe0', '#36a58d']

export function DashboardPage({ session }: { session: Session }) {
  const query = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard, refetchInterval: 60_000 })
  const isStudent = session.roles.includes('Student')
  return (
    <>
      <PageTitle eyebrow="YYS · GENEL BAKIŞ" title={isStudent ? 'Öğrenci paneli' : 'Genel bakış'} description={isStudent ? 'Konaklama ve kişisel işlemlerinizi buradan takip edin.' : 'Yurt operasyonlarınızın güncel görünümü.'} />
      {query.isPending ? <LoadingState label="Güncel bilgiler getiriliyor…" /> : query.isError ? <ErrorState message={query.error.message} /> : isStudent
        ? <StudentOverview data={query.data as StudentDashboard} />
        : <AdminOverview data={query.data as Dashboard} />}
    </>
  )
}

function AdminOverview({ data }: { data: Dashboard }) {
  const occupancyData = [
    { name: 'Dolu yatak', value: data.occupiedBeds },
    { name: 'Boş yatak', value: data.availableBeds },
  ]
  const revenueData = data.monthlyRevenue.map((item) => ({
    month: new Intl.DateTimeFormat('tr-TR-u-nu-latn', { month: 'short' }).format(new Date(item.revenueMonth)),
    total: item.netRevenue,
  }))
  return (
    <>
      <div className="metric-grid">
        <MetricCard label="Kayıtlı öğrenci" value={data.totalStudents} note={`${data.activeResidents} aktif yurt sakini`} icon={<GraduationCap />} />
        <MetricCard label="Oda ve yatak" value={`${data.totalRooms} / ${data.totalBeds}`} note="Kullanıma açık kapasite" icon={<Building2 />} tone="blue" />
        <MetricCard label="Yatak doluluğu" value={`%${data.occupancyPercent.toLocaleString('tr-TR')}`} note={`${data.availableBeds} yatak müsait`} icon={<BedDouble />} tone="teal" />
        <MetricCard label="Bu ay tahsilat" value={money(data.monthlyCollected)} note={`${money(data.outstandingFees)} açık bakiye`} icon={<CircleDollarSign />} tone="amber" />
      </div>
      <div className="content-grid two-col section-gap">
        <Panel title="Aylık tahsilat" description="Son aylardaki net ödeme hareketleri">
          {revenueData.length === 0 ? <div className="chart-empty">Henüz raporlanacak gelir bulunmuyor.</div> : (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#655fe0" stopOpacity={0.19} /><stop offset="96%" stopColor="#655fe0" stopOpacity={0.01} /></linearGradient></defs>
                  <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} tickFormatter={(value: number) => value === 0 ? '₺0' : `₺${Math.round(value / 1000).toLocaleString('tr-TR')} bin`} />
                  <Tooltip formatter={(value) => [money(Number(value)), 'Tahsilat']} contentStyle={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 9, fontSize: 13 }} />
                  <Area type="monotone" dataKey="total" stroke="#655fe0" strokeWidth={2.5} fill="url(#revenueFill)" activeDot={{ r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel title="Yatak dağılımı" description="Güncel kapasite durumu">
          <div className="donut-layout">
            <div className="donut-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={occupancyData} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="88%" paddingAngle={3} stroke="none">
                    {occupancyData.map((entry, index) => <Cell key={entry.name} fill={chartColors[index]} />)}
                  </Pie>
                  <Tooltip formatter={(value) => [Number(value), 'Yatak']} contentStyle={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 9, fontSize: 13 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center"><strong>{data.occupiedBeds}</strong><span>dolu</span></div>
            </div>
            <div className="donut-legend">
              <div><span className="legend-dot" /><span>Dolu yatak</span><strong>{data.occupiedBeds}</strong></div>
              <div><span className="legend-dot legend-teal" /><span>Boş yatak</span><strong>{data.availableBeds}</strong></div>
              <div className="donut-progress"><span style={{ width: `${Math.min(100, data.occupancyPercent)}%` }} /></div>
              <p>Toplam kapasitenin %{data.occupancyPercent.toLocaleString('tr-TR')}’i dolu.</p>
            </div>
          </div>
          <div className="dashboard-note"><Home size={14} /><span>{data.pendingLeaveRequests} izin başvurusu yanıt bekliyor.</span></div>
        </Panel>
      </div>
      <div className="content-grid two-col section-gap">
        <Panel title="Son giriş ve çıkışlar" description="Yurt hareketlerinden son kayıtlar">
          {data.recentMovements.length === 0 ? <EmptyState title="Hareket kaydı yok" description="Güvenlik ekibi giriş ve çıkış kaydı eklediğinde burada görüntülenir." /> : (
            <TableFrame minWidth={510}><thead><tr><th>Öğrenci</th><th>Hareket</th><th>Tarih ve saat</th></tr></thead><tbody>
              {data.recentMovements.map((item, i) => <tr key={`${item.studentId}-${item.occurredAtUtc}-${i}`}><td><span className="cell-primary">{item.studentName}</span><span className="cell-secondary">Öğrenci #{item.studentId}</span></td><td><StatusBadge value={item.eventType} /></td><td>{dateTime(item.occurredAtUtc)}</td></tr>)}
            </tbody></TableFrame>
          )}
        </Panel>
        <Panel title="Son yönetim işlemleri" description="Kayıt ve işlem günlüğünden son hareketler">
          {data.recentOperations.length === 0 ? <EmptyState title="İşlem geçmişi boş" description="Öğrenci ve finans kayıtlarına ait işlemler burada listelenir." /> : (
            <div className="activity-list">{data.recentOperations.map((item) => <div className="activity-item" key={item.auditLogId}>
              <span className="activity-icon"><Activity size={14} /></span><span className="activity-main"><strong>{auditAction(item.action)} · {entityLabel(item.entityName)}</strong><small>{item.actorName}</small></span><time>{dateTime(item.occurredAtUtc)}</time>
            </div>)}</div>
          )}
        </Panel>
      </div>
    </>
  )
}

function StudentOverview({ data }: { data: StudentDashboard }) {
  const roomLabel = data.roomNumber ? `${data.buildingName ?? 'Yurt'} · Oda ${data.roomNumber}` : 'Henüz yatak ataması yok'
  return (
    <>
      <div className="student-hero">
        <span className="avatar"><GraduationCap size={19} /></span>
        <span><h2>Merhaba, {data.studentName}</h2><p>Kişisel yurt bilgilerinizi ve bekleyen işlemlerinizi buradan takip edin.</p></span>
      </div>
      <div className="content-grid two-col section-gap">
        <div className="content-grid">
          <div className="location-card"><Building2 size={19} /><span><strong>{roomLabel}</strong><span>{data.dormitoryName ?? 'Konaklama bilgisi bulunmuyor'}{data.bedLabel ? ` · Yatak ${data.bedLabel}` : ''}</span></span></div>
          <div className="metric-grid student-metrics">
            <MetricCard label="Açık bakiye" value={money(data.outstandingBalance)} note="Ödenmemiş toplam ücret" icon={<WalletCards />} tone="amber" />
            <MetricCard label="Bekleyen izin" value={data.pendingLeaveRequests} note="Yanıt bekleyen başvuru" icon={<ClipboardIcon />} />
          </div>
        </div>
        <Panel title="Son giriş ve çıkışlar" description="Hareket geçmişiniz">
          {data.recentMovements.length === 0 ? <EmptyState title="Henüz hareket yok" description="Giriş ve çıkış kayıtlarınız burada görünür." /> : (
            <div className="activity-list">{data.recentMovements.map((item) => <div className="activity-item" key={item.accessLogId}>
              <span className={`activity-icon ${item.eventType === 'Entry' ? 'activity-teal' : ''}`}><DoorOpen size={14} /></span><span className="activity-main"><strong><StatusBadge value={item.eventType} /></strong><small>{item.note ?? 'Yurt hareketi'}</small></span><time>{dateTime(item.occurredAtUtc)}</time>
            </div>)}</div>
          )}
        </Panel>
      </div>
      <div className="dashboard-footnote"><Users size={14} /><span>Güncel bilgiler yurt yönetim sisteminden alınmaktadır.</span></div>
    </>
  )
}

function auditAction(action: string) { return auditActionLabel(action) }
function entityLabel(entity: string) { return auditEntityLabel(entity) }
function ClipboardIcon() { return <Activity size={18} /> }
