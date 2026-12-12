export type RoleCode =
  | 'SystemAdministrator'
  | 'DormitoryManager'
  | 'DormitoryStaff'
  | 'AccountingStaff'
  | 'SecurityStaff'
  | 'Student'

export interface Session {
  userId: number
  userName: string
  studentId: number | null
  roles: RoleCode[]
}

export interface PageResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
}
export interface LookupItem { id: number; name: string }
export interface StudentLookup { studentId: number; studentNumber: string; firstName: string; lastName: string; dormitoryName: string | null; roomNumber: string | null }

export interface Student {
  studentId: number
  studentNumber: string
  firstName: string
  lastName: string
  email: string
  phone: string | null
  universityName: string
  departmentName: string | null
  status: string
  dormitoryName: string | null
  buildingName: string | null
  floorNumber: number | null
  roomNumber: string | null
  bedLabel: string | null
  universityId: number
  departmentId: number | null
  enrollmentDate: string
  dateOfBirth: string | null
  hasUserAccount: boolean
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  rowVersion: string
}

export interface StudentHistory {
  placements: { placementId: number; startDate: string; endDate: string | null; dormitoryName: string; buildingName: string; floorNumber: number; roomNumber: string; bedLabel: string; endReason: string | null }[]
  fees: FeeBalance[]
  payments: { paymentId: number; studentFeeId: number; description: string; amount: number; paymentKind: string; paymentMethod: string; receiptNumber: string; paidAtUtc: string; note: string | null }[]
  leaves: LeaveRequest[]
  movements: AccessLog[]
  departures: { departureId: number; departedAtUtc: string; reason: string }[]
}

export interface PaymentRecord {
  paymentId: number
  studentId: number
  studentNumber: string
  studentName: string
  description: string
  amount: number
  paymentKind: string
  paymentMethod: string
  receiptNumber: string
  paidAtUtc: string
  note: string | null
  reversesPaymentId: number | null
  isReversed: boolean
}

export interface Dashboard {
  totalStudents: number
  activeResidents: number
  totalRooms: number
  totalBeds: number
  occupiedBeds: number
  availableBeds: number
  occupancyPercent: number
  monthlyCollected: number
  outstandingFees: number
  pendingLeaveRequests: number
  monthlyRevenue: { revenueMonth: string; netRevenue: number }[]
  recentMovements: { studentId: number; studentName: string; eventType: string; occurredAtUtc: string }[]
  recentOperations: { auditLogId: number; actorName: string; action: string; entityName: string; occurredAtUtc: string }[]
}

export interface StudentDashboard {
  studentName: string
  dormitoryName: string | null
  buildingName: string | null
  roomNumber: string | null
  bedLabel: string | null
  outstandingBalance: number
  pendingLeaveRequests: number
  recentMovements: AccessLog[]
}

export interface Room {
  roomId: number
  dormitoryId: number
  dormitoryName: string
  buildingId: number
  buildingName: string
  floorId: number
  floorNumber: number
  roomNumber: string
  roomType: string
  operationalBeds: number
  occupiedBeds: number
  availableBeds: number
  occupancyPercent: number | null
  maintenanceStatus: string
  isActive: boolean
}

export interface HousingSummary { totalRooms: number; operationalBeds: number; occupiedBeds: number; availableBeds: number }

export interface InfrastructureCatalog {
  dormitories: { dormitoryId: number; name: string; address: string; city: string; isActive: boolean }[]
  buildings: { buildingId: number; dormitoryId: number; dormitoryName: string; name: string; isActive: boolean }[]
  floors: { floorId: number; buildingId: number; buildingName: string; floorNumber: number; name: string | null; isActive: boolean }[]
  roomTypes: { id: number; name: string }[]
}

export interface ManagedBed {
  bedId: number
  bedLabel: string
  status: string
  roomId: number
  roomNumber: string
  floorNumber: number
  buildingName: string
  dormitoryName: string
  studentId: number | null
  studentNumber: string | null
  studentName: string | null
}

export interface AvailableBed {
  bedId: number
  bedLabel: string
  roomId: number
  roomNumber: string
  floorNumber: number
  buildingId: number
  buildingName: string
  dormitoryId: number
  dormitoryName: string
  roomType: string
}

export interface FeeBalance {
  studentFeeId: number
  studentId: number
  studentNumber: string
  firstName: string
  lastName: string
  feeType: string
  description: string
  amount: number
  dueDate: string
  amountPaid: number
  balance: number
  balanceStatus: string
}

export interface FeeBalancePage extends PageResult<FeeBalance> {
  totalFees: number
  totalPaid: number
  totalBalance: number
}

export interface FeeType {
  feeTypeId: number
  code: string
  nameTr: string
  isRecurring: boolean
  isActive: boolean
}

export interface LeaveRequest {
  leaveRequestId: number
  studentId: number
  studentNumber: string
  firstName: string
  lastName: string
  startsAtUtc: string
  endsAtUtc: string
  reason: string
  status: string
  reviewNote: string | null
  requestedAtUtc: string
}

export interface AccessLog {
  accessLogId: number
  studentId: number
  studentNumber: string
  firstName: string
  lastName: string
  eventType: string
  occurredAtUtc: string
  note: string | null
}

export interface Employee {
  employeeId: number
  employeeNumber: string
  firstName: string
  lastName: string
  email: string
  phone: string | null
  positionName: string
  employmentStatus: string
  dormitoryName: string | null
  dutyDescription: string | null
}

export interface OccupancyRow {
  dormitoryId: number
  dormitoryName: string
  buildingId: number
  buildingName: string
  operationalBeds: number | null
  occupiedBeds: number | null
  availableBeds: number | null
  occupancyPercent: number | null
}

export interface FinancialDay {
  paymentDate: string
  netCollected: number
  receiptCount: number
}

export interface User {
  userId: number
  userName: string
  email: string
  isActive: boolean
  roles: string
}

export interface Role {
  roleId: number
  code: RoleCode
  nameTr: string
}

export interface AuditLog {
  auditLogId: number
  actorUserId: number | null
  actorName: string | null
  action: string
  entityName: string
  entityKey: string
  occurredAtUtc: string
  summary: string | null
}

export interface SystemSetting {
  settingKey: string
  settingValue: string
  updatedAtUtc: string
}

export interface ProblemDetails {
  title?: string
  detail?: string
  status?: number
}
