namespace YYS.Application;

public sealed record PageResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount);
public sealed record AuthAccountRow(int UserId, string UserName, string PasswordHash, bool IsActive,
    DateTime? LockoutUntilUtc, int? StudentId, string? RoleCode);
public sealed record StudentListItem(int StudentId, string StudentNumber, string FirstName, string LastName,
    string Email, string? Phone, string UniversityName, string? DepartmentName, string Status,
    string? DormitoryName, string? BuildingName, short? FloorNumber, string? RoomNumber, string? BedLabel,
    int UniversityId, int? DepartmentId, DateOnly EnrollmentDate, bool HasUserAccount,
    string? EmergencyContactName, string? EmergencyContactPhone, byte[] RowVersion, DateOnly? DateOfBirth = null);
public sealed record LookupItem(int Id, string Name);
public sealed record StudentLookupItem(int StudentId, string StudentNumber, string FirstName, string LastName,
    string? DormitoryName, string? RoomNumber);
public sealed record PlacementHistoryRow(long PlacementId, DateOnly StartDate, DateOnly? EndDate,
    string DormitoryName, string BuildingName, short FloorNumber, string RoomNumber, string BedLabel,
    string? EndReason);
public sealed record PaymentHistoryRow(long PaymentId, long StudentFeeId, string Description, decimal Amount,
    string PaymentKind, string PaymentMethod, string ReceiptNumber, DateTime PaidAtUtc, string? Note);
public sealed record PaymentListItem(long PaymentId, int StudentId, string StudentNumber, string StudentName,
    string Description, decimal Amount, string PaymentKind, string PaymentMethod, string ReceiptNumber,
    DateTime PaidAtUtc, string? Note, long? ReversesPaymentId, bool IsReversed);
public sealed record DepartureHistoryRow(long DepartureId, DateTime DepartedAtUtc, string Reason);
public sealed record StudentHistory(IReadOnlyList<PlacementHistoryRow> Placements,
    IReadOnlyList<FeeBalance> Fees, IReadOnlyList<PaymentHistoryRow> Payments,
    IReadOnlyList<LeaveRow> Leaves, IReadOnlyList<AccessLogRow> Movements,
    IReadOnlyList<DepartureHistoryRow> Departures);
public sealed record CreateStudentRequest(string StudentNumber, string FirstName, string LastName, string Email,
    int UniversityId, int? DepartmentId, DateOnly EnrollmentDate, string? Phone,
    string? EmergencyContactName, string? EmergencyContactPhone, DateOnly? DateOfBirth = null);
public sealed record UpdateStudentRequest(string FirstName, string LastName, string Email, int UniversityId,
    int? DepartmentId, DateOnly EnrollmentDate, string? Phone, string? EmergencyContactName,
    string? EmergencyContactPhone, string RowVersion, DateOnly? DateOfBirth = null);
public sealed record AvailableBed(int BedId, string BedLabel, int RoomId, string RoomNumber, short FloorNumber,
    int BuildingId, string BuildingName, int DormitoryId, string DormitoryName, string RoomType);
public sealed record RoomOccupancy(int RoomId, int DormitoryId, string DormitoryName, int BuildingId,
    string BuildingName, int FloorId, short FloorNumber, string RoomNumber, string RoomType,
    int OperationalBeds, int OccupiedBeds, int AvailableBeds, decimal? OccupancyPercent,
    string MaintenanceStatus, bool IsActive);
public sealed record HousingSummary(int TotalRooms, int OperationalBeds, int OccupiedBeds, int AvailableBeds);
public sealed record InfrastructureCatalog(IReadOnlyList<DormitoryItem> Dormitories,
    IReadOnlyList<BuildingItem> Buildings, IReadOnlyList<FloorItem> Floors,
    IReadOnlyList<LookupItem> RoomTypes);
public sealed record DormitoryItem(int DormitoryId, string Name, string Address, string City, bool IsActive);
public sealed record BuildingItem(int BuildingId, int DormitoryId, string DormitoryName, string Name, bool IsActive);
public sealed record FloorItem(int FloorId, int BuildingId, string BuildingName, short FloorNumber, string? Name, bool IsActive);
public sealed record ManagedBed(int BedId, string BedLabel, string Status, int RoomId, string RoomNumber,
    short FloorNumber, string BuildingName, string DormitoryName, int? StudentId, string? StudentNumber,
    string? StudentName);
public sealed record CreateDormitoryRequest(string Name, string Address, string City);
public sealed record CreateBuildingRequest(int DormitoryId, string Name);
public sealed record CreateFloorRequest(int BuildingId, short FloorNumber, string? Name);
public sealed record CreateRoomRequest(int FloorId, int RoomTypeId, string RoomNumber, int BedCount);
public sealed record SetRoomOperationalStateRequest(string MaintenanceStatus, bool IsActive);
public sealed record SetBedStateRequest(string Status);
public sealed record CreatePlacementRequest(int StudentId, int BedId, DateOnly? StartDate);
public sealed record TransferRequest(int StudentId, int DestinationBedId, string Reason, DateOnly? EffectiveDate);
public sealed record FeeBalance(long StudentFeeId, int StudentId, string StudentNumber, string FirstName,
    string LastName, string FeeType, string Description, decimal Amount, DateOnly DueDate,
    decimal AmountPaid, decimal Balance, string BalanceStatus);
public sealed record FeeBalancePage(IReadOnlyList<FeeBalance> Items, int Page, int PageSize, int TotalCount,
    decimal TotalFees, decimal TotalPaid, decimal TotalBalance);
public sealed record FeeTypeItem(int FeeTypeId, string Code, string NameTr, bool IsRecurring, bool IsActive);
public sealed record CreateFeeRequest(int StudentId, int FeeTypeId, string Description, decimal Amount,
    DateOnly DueDate, DateOnly? PeriodStart, DateOnly? PeriodEnd);
public sealed record RecordPaymentRequest(long StudentFeeId, decimal Amount, string PaymentMethod,
    string ReceiptNumber, string? Note);
public sealed record ReversePaymentRequest(string ReceiptNumber, string Reason);
public sealed record LeaveRow(long LeaveRequestId, int StudentId, string StudentNumber, string FirstName,
    string LastName, DateTime StartsAtUtc, DateTime EndsAtUtc, string Reason, string Status,
    string? ReviewNote, DateTime RequestedAtUtc);
public sealed record RequestLeaveRequest(DateTime StartsAtUtc, DateTime EndsAtUtc, string Reason);
public sealed record ReviewLeaveRequest(string Decision, string? ReviewNote);
public sealed record AccessLogRow(long AccessLogId, int StudentId, string StudentNumber, string FirstName,
    string LastName, string EventType, DateTime OccurredAtUtc, string? Note);
public sealed record RecordAccessRequest(int StudentId, string EventType, string? Note, DateTime? OccurredAtUtc);
public sealed record EmployeeRow(int EmployeeId, string EmployeeNumber, string FirstName, string LastName,
    string Email, string? Phone, string PositionName, string EmploymentStatus, string? DormitoryName,
    string? DutyDescription);
public sealed record CreateEmployeeRequest(string EmployeeNumber, string FirstName, string LastName,
    string Email, string? Phone, int PositionId, DateOnly HiredOn, int DormitoryId,
    DateOnly AssignmentStartsOn, string DutyDescription);
public sealed record UpdateEmployeeAssignmentRequest(int DormitoryId, DateOnly StartsOn, string DutyDescription);
public sealed record AuditRow(long AuditLogId, int? ActorUserId, string? ActorName, string Action,
    string EntityName, string EntityKey, DateTime OccurredAtUtc, string? Summary);
public sealed record OccupancyRow(int DormitoryId, string DormitoryName, int BuildingId, string BuildingName,
    int? OperationalBeds, int? OccupiedBeds, int? AvailableBeds, decimal? OccupancyPercent);
public sealed record FinancialDayRow(DateTime PaymentDate, decimal NetCollected, long ReceiptCount);
public sealed record UserRow(int UserId, string UserName, string Email, bool IsActive, string Roles);
public sealed record RoleRow(int RoleId, string Code, string NameTr);
public sealed record MonthlyRevenuePoint(DateTime RevenueMonth, decimal NetRevenue);
public sealed record RecentMovement(int StudentId, string StudentName, string EventType, DateTime OccurredAtUtc);
public sealed record RecentOperation(long AuditLogId, string ActorName, string Action, string EntityName, DateTime OccurredAtUtc);
public sealed record DashboardSummary(int TotalStudents, int ActiveResidents, int TotalRooms, int TotalBeds,
    int OccupiedBeds, int AvailableBeds, decimal OccupancyPercent, decimal MonthlyCollected,
    decimal OutstandingFees, int PendingLeaveRequests, IReadOnlyList<MonthlyRevenuePoint> MonthlyRevenue,
    IReadOnlyList<RecentMovement> RecentMovements, IReadOnlyList<RecentOperation> RecentOperations);
public sealed record StudentDashboardSummary(string StudentName, string? DormitoryName, string? BuildingName,
    string? RoomNumber, string? BedLabel, decimal OutstandingBalance, int PendingLeaveRequests,
    IReadOnlyList<AccessLogRow> RecentMovements);
public sealed record CreateUserRequest(string UserName, string Email, string Password, string RoleCode);
public sealed record CreateStudentAccountRequest(string UserName, string Password);
public sealed record SetStudentStatusRequest(string Status);
public sealed record SetUserStatusRequest(bool IsActive);
public sealed record SetUserRoleRequest(string RoleCode);
public sealed record SystemSettingItem(string SettingKey, string SettingValue, DateTime UpdatedAtUtc);
public sealed record SetSystemSettingRequest(string SettingValue);

public interface IYysDataStore
{
    Task<IReadOnlyList<AuthAccountRow>> GetLoginRowsAsync(string userName, CancellationToken cancellationToken);
    Task RecordLoginFailureAsync(int userId, CancellationToken cancellationToken);
    Task RecordLoginSuccessAsync(int userId, CancellationToken cancellationToken);
    Task BootstrapAdminAsync(string userName, string email, string passwordHash, CancellationToken cancellationToken);
    Task ChangePasswordAsync(int userId, string passwordHash, CancellationToken cancellationToken);
    Task<PageResult<StudentListItem>> GetStudentsAsync(string? search, int page, int pageSize, int? onlyStudentId, CancellationToken cancellationToken);
    Task<StudentListItem?> GetStudentAsync(int studentId, CancellationToken cancellationToken);
    Task<IReadOnlyList<LookupItem>> GetUniversitiesAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<LookupItem>> GetDepartmentsAsync(int universityId, CancellationToken cancellationToken);
    Task<IReadOnlyList<LookupItem>> GetDormitoriesAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<LookupItem>> GetPositionsAsync(CancellationToken cancellationToken);
    Task<PageResult<StudentLookupItem>> GetStudentLookupsAsync(string? search, string? placement, int page, int pageSize, int? studentId, CancellationToken cancellationToken);
    Task<StudentHistory> GetStudentHistoryAsync(int studentId, CancellationToken cancellationToken);
    Task<int> CreateStudentAsync(CreateStudentRequest request, int actorUserId, CancellationToken cancellationToken);
    Task UpdateStudentAsync(int studentId, UpdateStudentRequest request, int actorUserId, CancellationToken cancellationToken);
    Task CreateStudentAccountAsync(int studentId, CreateStudentAccountRequest request, string passwordHash, int actorUserId, CancellationToken cancellationToken);
    Task SetStudentStatusAsync(int studentId, string status, int actorUserId, CancellationToken cancellationToken);
    Task<DashboardSummary> GetDashboardAsync(CancellationToken cancellationToken);
    Task<StudentDashboardSummary?> GetStudentDashboardAsync(int studentId, CancellationToken cancellationToken);
    Task<PageResult<RoomOccupancy>> GetRoomsAsync(int? dormitoryId, string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<HousingSummary> GetHousingSummaryAsync(CancellationToken cancellationToken);
    Task<InfrastructureCatalog> GetInfrastructureCatalogAsync(CancellationToken cancellationToken);
    Task<PageResult<ManagedBed>> GetManagedBedsAsync(int? dormitoryId, string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<int> CreateDormitoryAsync(CreateDormitoryRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<int> CreateBuildingAsync(CreateBuildingRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<int> CreateFloorAsync(CreateFloorRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<int> CreateRoomAsync(CreateRoomRequest request, int actorUserId, CancellationToken cancellationToken);
    Task SetRoomOperationalStateAsync(int roomId, SetRoomOperationalStateRequest request, int actorUserId, CancellationToken cancellationToken);
    Task SetBedStateAsync(int bedId, string status, int actorUserId, CancellationToken cancellationToken);
    Task<PageResult<AvailableBed>> GetAvailableBedsAsync(string? search, int page, int pageSize, int? dormitoryId, CancellationToken cancellationToken);
    Task<long> AssignStudentAsync(CreatePlacementRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<long> TransferStudentAsync(TransferRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<FeeBalancePage> GetBalancesAsync(int? studentId, string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<IReadOnlyList<FeeTypeItem>> GetFeeTypesAsync(CancellationToken cancellationToken);
    Task<long> CreateFeeAsync(CreateFeeRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<long> RecordPaymentAsync(RecordPaymentRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<PageResult<PaymentListItem>> GetPaymentsAsync(int? studentId, string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<long> ReversePaymentAsync(long paymentId, ReversePaymentRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<PageResult<LeaveRow>> GetLeavesAsync(int? studentId, string? status, string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<long> RequestLeaveAsync(int studentId, RequestLeaveRequest request, int actorUserId, CancellationToken cancellationToken);
    Task ReviewLeaveAsync(long leaveRequestId, ReviewLeaveRequest request, int reviewerUserId, CancellationToken cancellationToken);
    Task CancelLeaveAsync(long leaveRequestId, int studentId, int actorUserId, CancellationToken cancellationToken);
    Task<PageResult<AccessLogRow>> GetAccessLogsAsync(int? studentId, DateOnly? from, DateOnly? to, string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<long> RecordAccessAsync(RecordAccessRequest request, int actorUserId, CancellationToken cancellationToken);
    Task<PageResult<EmployeeRow>> GetEmployeesAsync(string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<int> CreateEmployeeAsync(CreateEmployeeRequest request, int actorUserId, CancellationToken cancellationToken);
    Task UpdateEmployeeAssignmentAsync(int employeeId, UpdateEmployeeAssignmentRequest request, int actorUserId, CancellationToken cancellationToken);
    Task SetEmployeeStatusAsync(int employeeId, string status, int actorUserId, CancellationToken cancellationToken);
    Task<long> ProcessDepartureAsync(int studentId, DateTime departedAtUtc, string reason, int actorUserId, CancellationToken cancellationToken);
    Task<IReadOnlyList<OccupancyRow>> GetOccupancyAsync(int? dormitoryId, CancellationToken cancellationToken);
    Task<IReadOnlyList<FinancialDayRow>> GetFinancialReportAsync(DateOnly from, DateOnly to, int? dormitoryId, CancellationToken cancellationToken);
    Task<PageResult<UserRow>> GetUsersAsync(string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<IReadOnlyList<RoleRow>> GetRolesAsync(CancellationToken cancellationToken);
    Task<int> CreateUserAsync(CreateUserRequest request, string passwordHash, int actorUserId, CancellationToken cancellationToken);
    Task SetUserStatusAsync(int userId, bool isActive, int actorUserId, CancellationToken cancellationToken);
    Task SetUserRoleAsync(int userId, string roleCode, bool assign, int actorUserId, CancellationToken cancellationToken);
    Task<PageResult<AuditRow>> GetAuditLogsAsync(string? search, int page, int pageSize, CancellationToken cancellationToken);
    Task<IReadOnlyList<SystemSettingItem>> GetSystemSettingsAsync(CancellationToken cancellationToken);
    Task SetSystemSettingAsync(string settingKey, string settingValue, int actorUserId, CancellationToken cancellationToken);
}

public interface IConnectionFactory
{
    Task<System.Data.Common.DbConnection> OpenAsync(CancellationToken cancellationToken);
}


