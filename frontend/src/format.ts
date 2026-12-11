const trDate = new Intl.DateTimeFormat('tr-TR-u-nu-latn', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const trDateTime = new Intl.DateTimeFormat('tr-TR-u-nu-latn', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const tryCurrency = new Intl.NumberFormat('tr-TR-u-nu-latn', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 })
const integer = new Intl.NumberFormat('tr-TR-u-nu-latn')

export const money = (amount: number) => tryCurrency.format(amount)
export const count = (value: number) => integer.format(value)
export const date = (value: string | Date | null | undefined) => {
  if (!value) return '—'
  const parsed = parseDate(value)
  return Number.isNaN(parsed.getTime()) ? '—' : trDate.format(parsed)
}
export const dateTime = (value: string | Date | null | undefined) => {
  if (!value) return '—'
  const parsed = value instanceof Date ? value : new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : trDateTime.format(parsed)
}
export const fullName = (first: string, last: string) => first + ' ' + last

const auditEntities: Record<string, string> = {
  Students: 'Öğrenci',
  StudentFees: 'Ücret kaydı',
  Payments: 'Ödeme',
  PaymentReversals: 'Ödeme ters kaydı',
  Dormitories: 'Yurt',
  Buildings: 'Bina',
  Floors: 'Kat',
  Rooms: 'Oda',
  Beds: 'Yatak',
  Placements: 'Yatak yerleşimi',
  Transfers: 'Oda transferi',
  LeaveRequests: 'İzin başvurusu',
  AccessLogs: 'Giriş/çıkış hareketi',
  Employees: 'Personel',
  EmployeeAssignments: 'Personel görevi',
  Users: 'Kullanıcı hesabı',
  UserRoles: 'Kullanıcı rolü',
  SystemSettings: 'Sistem ayarı',
  Departures: 'Yurt ayrılışı',
}

const auditActions: Record<string, string> = {
  INSERT: 'Yeni kayıt',
  UPDATE: 'Kayıt güncellendi',
  DELETE: 'Kayıt silindi',
  REVERSE: 'Ters kayıt',
  LOGIN_SUCCESS: 'Başarılı giriş',
  LOGIN_FAILURE: 'Başarısız giriş',
  ROLE_ADDED: 'Rol eklendi',
  ROLE_REMOVED: 'Rol kaldırıldı',
  STATUS_CHANGED: 'Durum değiştirildi',
}

export const auditEntityLabel = (entity: string) => auditEntities[entity] ?? entity
export const auditActionLabel = (action: string) => auditActions[action] ?? action

function parseDate(value: string | Date) {
  if (value instanceof Date) return value
  const localDate = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value)
  if (localDate) return new Date(Number(localDate[1]), Number(localDate[2]) - 1, Number(localDate[3]))
  return new Date(value)
}