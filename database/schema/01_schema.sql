USE YurtYonetimSistemi;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE TABLE yys.Universities (
    UniversityId INT IDENTITY PRIMARY KEY,
    Name NVARCHAR(160) NOT NULL,
    City NVARCHAR(80) NOT NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Universities_Active DEFAULT 1,
    CONSTRAINT UQ_Universities_NameCity UNIQUE (Name, City)
);
CREATE TABLE yys.Departments (
    DepartmentId INT IDENTITY PRIMARY KEY,
    UniversityId INT NOT NULL,
    Name NVARCHAR(160) NOT NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Departments_Active DEFAULT 1,
    CONSTRAINT FK_Departments_Universities FOREIGN KEY (UniversityId) REFERENCES yys.Universities(UniversityId),
    CONSTRAINT UQ_Departments_UniversityName UNIQUE (UniversityId, Name)
);
CREATE TABLE yys.Dormitories (
    DormitoryId INT IDENTITY PRIMARY KEY,
    Name NVARCHAR(160) NOT NULL UNIQUE,
    Address NVARCHAR(300) NOT NULL,
    City NVARCHAR(80) NOT NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Dormitories_Active DEFAULT 1,
    CreatedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_Dormitories_Created DEFAULT SYSUTCDATETIME()
);
CREATE TABLE yys.Buildings (
    BuildingId INT IDENTITY PRIMARY KEY,
    DormitoryId INT NOT NULL,
    Name NVARCHAR(100) NOT NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Buildings_Active DEFAULT 1,
    CONSTRAINT FK_Buildings_Dormitories FOREIGN KEY (DormitoryId) REFERENCES yys.Dormitories(DormitoryId),
    CONSTRAINT UQ_Buildings_DormitoryName UNIQUE (DormitoryId, Name)
);
CREATE TABLE yys.Floors (
    FloorId INT IDENTITY PRIMARY KEY,
    BuildingId INT NOT NULL,
    FloorNumber SMALLINT NOT NULL,
    Name NVARCHAR(80) NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Floors_Active DEFAULT 1,
    CONSTRAINT FK_Floors_Buildings FOREIGN KEY (BuildingId) REFERENCES yys.Buildings(BuildingId),
    CONSTRAINT UQ_Floors_BuildingNumber UNIQUE (BuildingId, FloorNumber),
    CONSTRAINT CK_Floors_Number CHECK (FloorNumber >= 0)
);
CREATE TABLE yys.RoomTypes (
    RoomTypeId INT IDENTITY PRIMARY KEY,
    Name NVARCHAR(80) NOT NULL UNIQUE,
    Description NVARCHAR(240) NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_RoomTypes_Active DEFAULT 1
);
CREATE TABLE yys.Rooms (
    RoomId INT IDENTITY PRIMARY KEY,
    FloorId INT NOT NULL,
    RoomTypeId INT NOT NULL,
    RoomNumber NVARCHAR(20) NOT NULL,
    MaintenanceStatus NVARCHAR(20) NOT NULL CONSTRAINT DF_Rooms_Status DEFAULT N'Operational',
    IsActive BIT NOT NULL CONSTRAINT DF_Rooms_Active DEFAULT 1,
    CONSTRAINT FK_Rooms_Floors FOREIGN KEY (FloorId) REFERENCES yys.Floors(FloorId),
    CONSTRAINT FK_Rooms_RoomTypes FOREIGN KEY (RoomTypeId) REFERENCES yys.RoomTypes(RoomTypeId),
    CONSTRAINT UQ_Rooms_FloorNumber UNIQUE (FloorId, RoomNumber),
    CONSTRAINT CK_Rooms_Status CHECK (MaintenanceStatus IN (N'Operational', N'Maintenance', N'OutOfService'))
);
CREATE TABLE yys.Beds (
    BedId INT IDENTITY PRIMARY KEY,
    RoomId INT NOT NULL,
    BedLabel NVARCHAR(20) NOT NULL,
    Status NVARCHAR(20) NOT NULL CONSTRAINT DF_Beds_Status DEFAULT N'Available',
    RowVersion ROWVERSION NOT NULL,
    CONSTRAINT FK_Beds_Rooms FOREIGN KEY (RoomId) REFERENCES yys.Rooms(RoomId),
    CONSTRAINT UQ_Beds_RoomLabel UNIQUE (RoomId, BedLabel),
    CONSTRAINT CK_Beds_Status CHECK (Status IN (N'Available', N'Maintenance', N'OutOfService'))
);
CREATE TABLE yys.Users (
    UserId INT IDENTITY PRIMARY KEY,
    UserName NVARCHAR(80) NOT NULL UNIQUE,
    Email NVARCHAR(254) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(500) NOT NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Users_Active DEFAULT 1,
    FailedLoginCount INT NOT NULL CONSTRAINT DF_Users_FailedLogins DEFAULT 0,
    LockoutUntilUtc DATETIME2(0) NULL,
    CreatedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_Users_Created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_Users_FailedLoginCount CHECK (FailedLoginCount >= 0)
);
CREATE TABLE yys.Roles (
    RoleId INT IDENTITY PRIMARY KEY,
    Code NVARCHAR(40) NOT NULL UNIQUE,
    NameTr NVARCHAR(80) NOT NULL
);
CREATE TABLE yys.UserRoles (
    UserId INT NOT NULL,
    RoleId INT NOT NULL,
    AssignedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_UserRoles_Assigned DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_UserRoles PRIMARY KEY (UserId, RoleId),
    CONSTRAINT FK_UserRoles_Users FOREIGN KEY (UserId) REFERENCES yys.Users(UserId),
    CONSTRAINT FK_UserRoles_Roles FOREIGN KEY (RoleId) REFERENCES yys.Roles(RoleId)
);
CREATE TABLE yys.Students (
    StudentId INT IDENTITY PRIMARY KEY,
    StudentNumber NVARCHAR(24) NOT NULL UNIQUE,
    FirstName NVARCHAR(80) NOT NULL,
    LastName NVARCHAR(80) NOT NULL,
    Email NVARCHAR(254) NOT NULL UNIQUE,
    Phone NVARCHAR(32) NULL,
    EmergencyContactName NVARCHAR(160) NULL,
    EmergencyContactPhone NVARCHAR(32) NULL,
    UniversityId INT NOT NULL,
    DepartmentId INT NULL,
    UserId INT NULL,
    EnrollmentDate DATE NOT NULL,
    DateOfBirth DATE NULL,
    Status NVARCHAR(20) NOT NULL CONSTRAINT DF_Students_Status DEFAULT N'Active',
    CreatedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_Students_Created DEFAULT SYSUTCDATETIME(),
    UpdatedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_Students_Updated DEFAULT SYSUTCDATETIME(),
    RowVersion ROWVERSION NOT NULL,
    CONSTRAINT FK_Students_Universities FOREIGN KEY (UniversityId) REFERENCES yys.Universities(UniversityId),
    CONSTRAINT FK_Students_Departments FOREIGN KEY (DepartmentId) REFERENCES yys.Departments(DepartmentId),
    CONSTRAINT FK_Students_Users FOREIGN KEY (UserId) REFERENCES yys.Users(UserId),
    CONSTRAINT CK_Students_Status CHECK (Status IN (N'Active', N'Suspended', N'Inactive', N'Departed'))
);
CREATE UNIQUE INDEX UX_Students_User ON yys.Students(UserId) WHERE UserId IS NOT NULL;
CREATE INDEX IX_Students_Name ON yys.Students(LastName, FirstName);
CREATE INDEX IX_Students_Status ON yys.Students(Status) INCLUDE (StudentNumber, FirstName, LastName);
CREATE TABLE yys.Placements (
    PlacementId BIGINT IDENTITY PRIMARY KEY,
    StudentId INT NOT NULL,
    BedId INT NOT NULL,
    StartDate DATE NOT NULL,
    EndDate DATE NULL,
    AssignedByUserId INT NULL,
    EndReason NVARCHAR(240) NULL,
    CreatedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_Placements_Created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Placements_Students FOREIGN KEY (StudentId) REFERENCES yys.Students(StudentId),
    CONSTRAINT FK_Placements_Beds FOREIGN KEY (BedId) REFERENCES yys.Beds(BedId),
    CONSTRAINT FK_Placements_AssignedBy FOREIGN KEY (AssignedByUserId) REFERENCES yys.Users(UserId),
    CONSTRAINT CK_Placements_Dates CHECK (EndDate IS NULL OR EndDate >= StartDate)
);
CREATE UNIQUE INDEX UX_Placements_ActiveStudent ON yys.Placements(StudentId) WHERE EndDate IS NULL;
CREATE UNIQUE INDEX UX_Placements_ActiveBed ON yys.Placements(BedId) WHERE EndDate IS NULL;
CREATE INDEX IX_Placements_StudentHistory ON yys.Placements(StudentId, StartDate DESC);
CREATE TABLE yys.RoomTransfers (
    RoomTransferId BIGINT IDENTITY PRIMARY KEY,
    StudentId INT NOT NULL,
    FromPlacementId BIGINT NOT NULL,
    ToPlacementId BIGINT NOT NULL,
    Reason NVARCHAR(300) NOT NULL,
    TransferredAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_RoomTransfers_At DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_RoomTransfers_Students FOREIGN KEY (StudentId) REFERENCES yys.Students(StudentId),
    CONSTRAINT FK_RoomTransfers_FromPlacement FOREIGN KEY (FromPlacementId) REFERENCES yys.Placements(PlacementId),
    CONSTRAINT FK_RoomTransfers_ToPlacement FOREIGN KEY (ToPlacementId) REFERENCES yys.Placements(PlacementId),
    CONSTRAINT CK_RoomTransfers_Different CHECK (FromPlacementId <> ToPlacementId),
    CONSTRAINT UQ_RoomTransfers_To UNIQUE (ToPlacementId)
);
CREATE TABLE yys.FeeTypes (
    FeeTypeId INT IDENTITY PRIMARY KEY,
    Code NVARCHAR(40) NOT NULL UNIQUE,
    NameTr NVARCHAR(120) NOT NULL,
    IsRecurring BIT NOT NULL CONSTRAINT DF_FeeTypes_Recurring DEFAULT 0,
    IsActive BIT NOT NULL CONSTRAINT DF_FeeTypes_Active DEFAULT 1
);
CREATE TABLE yys.StudentFees (
    StudentFeeId BIGINT IDENTITY PRIMARY KEY,
    StudentId INT NOT NULL,
    FeeTypeId INT NOT NULL,
    PeriodStart DATE NULL,
    PeriodEnd DATE NULL,
    Description NVARCHAR(240) NOT NULL,
    Amount DECIMAL(12,2) NOT NULL,
    DueDate DATE NOT NULL,
    CreatedByUserId INT NULL,
    CreatedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_StudentFees_Created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_StudentFees_Students FOREIGN KEY (StudentId) REFERENCES yys.Students(StudentId),
    CONSTRAINT FK_StudentFees_FeeTypes FOREIGN KEY (FeeTypeId) REFERENCES yys.FeeTypes(FeeTypeId),
    CONSTRAINT FK_StudentFees_Users FOREIGN KEY (CreatedByUserId) REFERENCES yys.Users(UserId),
    CONSTRAINT CK_StudentFees_Amount CHECK (Amount > 0),
    CONSTRAINT CK_StudentFees_Period CHECK (PeriodStart IS NULL OR PeriodEnd IS NULL OR PeriodEnd >= PeriodStart)
);
CREATE INDEX IX_StudentFees_StudentDue ON yys.StudentFees(StudentId, DueDate) INCLUDE (Amount, FeeTypeId);
CREATE TABLE yys.Payments (
    PaymentId BIGINT IDENTITY PRIMARY KEY,
    StudentFeeId BIGINT NOT NULL,
    Amount DECIMAL(12,2) NOT NULL,
    PaymentKind NVARCHAR(12) NOT NULL CONSTRAINT DF_Payments_Kind DEFAULT N'Payment',
    PaymentMethod NVARCHAR(24) NOT NULL,
    ReceiptNumber NVARCHAR(40) NOT NULL UNIQUE,
    ReversesPaymentId BIGINT NULL,
    RecordedByUserId INT NULL,
    PaidAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_Payments_PaidAt DEFAULT SYSUTCDATETIME(),
    Note NVARCHAR(240) NULL,
    CONSTRAINT FK_Payments_StudentFees FOREIGN KEY (StudentFeeId) REFERENCES yys.StudentFees(StudentFeeId),
    CONSTRAINT FK_Payments_Reverses FOREIGN KEY (ReversesPaymentId) REFERENCES yys.Payments(PaymentId),
    CONSTRAINT FK_Payments_Users FOREIGN KEY (RecordedByUserId) REFERENCES yys.Users(UserId),
    CONSTRAINT CK_Payments_Amount CHECK (Amount > 0),
    CONSTRAINT CK_Payments_Kind CHECK ((PaymentKind = N'Payment' AND ReversesPaymentId IS NULL) OR (PaymentKind = N'Reversal' AND ReversesPaymentId IS NOT NULL)),
    CONSTRAINT CK_Payments_Method CHECK (PaymentMethod IN (N'Cash', N'BankTransfer', N'Card', N'Other'))
);
CREATE UNIQUE INDEX UX_Payments_OneReversal ON yys.Payments(ReversesPaymentId) WHERE ReversesPaymentId IS NOT NULL;
CREATE INDEX IX_Payments_FeeDate ON yys.Payments(StudentFeeId, PaidAtUtc) INCLUDE (Amount, PaymentKind);
CREATE INDEX IX_Payments_PaidAtUtc ON yys.Payments(PaidAtUtc) INCLUDE (StudentFeeId, PaymentKind, Amount);
CREATE TABLE yys.LeaveRequests (
    LeaveRequestId BIGINT IDENTITY PRIMARY KEY,
    StudentId INT NOT NULL,
    StartsAtUtc DATETIME2(0) NOT NULL,
    EndsAtUtc DATETIME2(0) NOT NULL,
    Reason NVARCHAR(500) NOT NULL,
    Status NVARCHAR(16) NOT NULL CONSTRAINT DF_LeaveRequests_Status DEFAULT N'Pending',
    RequestedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_LeaveRequests_Requested DEFAULT SYSUTCDATETIME(),
    ReviewedByUserId INT NULL,
    ReviewedAtUtc DATETIME2(0) NULL,
    ReviewNote NVARCHAR(300) NULL,
    CONSTRAINT FK_LeaveRequests_Students FOREIGN KEY (StudentId) REFERENCES yys.Students(StudentId),
    CONSTRAINT FK_LeaveRequests_Reviewer FOREIGN KEY (ReviewedByUserId) REFERENCES yys.Users(UserId),
    CONSTRAINT CK_LeaveRequests_Dates CHECK (EndsAtUtc > StartsAtUtc),
    CONSTRAINT CK_LeaveRequests_Status CHECK (Status IN (N'Pending', N'Approved', N'Rejected', N'Cancelled', N'Completed'))
);
CREATE INDEX IX_LeaveRequests_StudentDates ON yys.LeaveRequests(StudentId, StartsAtUtc, EndsAtUtc);
CREATE INDEX IX_LeaveRequests_Status ON yys.LeaveRequests(Status, StartsAtUtc);
CREATE TABLE yys.AccessLogs (
    AccessLogId BIGINT IDENTITY PRIMARY KEY,
    StudentId INT NOT NULL,
    EventType NVARCHAR(8) NOT NULL,
    OccurredAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_AccessLogs_At DEFAULT SYSUTCDATETIME(),
    RecordedByUserId INT NULL,
    Note NVARCHAR(240) NULL,
    CONSTRAINT FK_AccessLogs_Students FOREIGN KEY (StudentId) REFERENCES yys.Students(StudentId),
    CONSTRAINT FK_AccessLogs_Users FOREIGN KEY (RecordedByUserId) REFERENCES yys.Users(UserId),
    CONSTRAINT CK_AccessLogs_Event CHECK (EventType IN (N'Entry', N'Exit'))
);
CREATE INDEX IX_AccessLogs_StudentTime ON yys.AccessLogs(StudentId, OccurredAtUtc DESC);
CREATE INDEX IX_AccessLogs_Recent ON yys.AccessLogs(OccurredAtUtc DESC) INCLUDE (StudentId, EventType);
CREATE TABLE yys.Positions (
    PositionId INT IDENTITY PRIMARY KEY,
    NameTr NVARCHAR(100) NOT NULL UNIQUE,
    IsActive BIT NOT NULL CONSTRAINT DF_Positions_Active DEFAULT 1
);
CREATE TABLE yys.Employees (
    EmployeeId INT IDENTITY PRIMARY KEY,
    EmployeeNumber NVARCHAR(24) NOT NULL UNIQUE,
    FirstName NVARCHAR(80) NOT NULL,
    LastName NVARCHAR(80) NOT NULL,
    Email NVARCHAR(254) NOT NULL UNIQUE,
    Phone NVARCHAR(32) NULL,
    PositionId INT NOT NULL,
    UserId INT NULL,
    HiredOn DATE NOT NULL,
    EmploymentStatus NVARCHAR(16) NOT NULL CONSTRAINT DF_Employees_Status DEFAULT N'Active',
    CONSTRAINT FK_Employees_Positions FOREIGN KEY (PositionId) REFERENCES yys.Positions(PositionId),
    CONSTRAINT FK_Employees_Users FOREIGN KEY (UserId) REFERENCES yys.Users(UserId),
    CONSTRAINT CK_Employees_Status CHECK (EmploymentStatus IN (N'Active', N'Inactive', N'OnLeave'))
);
CREATE UNIQUE INDEX UX_Employees_User ON yys.Employees(UserId) WHERE UserId IS NOT NULL;
CREATE TABLE yys.EmployeeAssignments (
    EmployeeAssignmentId BIGINT IDENTITY PRIMARY KEY,
    EmployeeId INT NOT NULL,
    DormitoryId INT NOT NULL,
    StartsOn DATE NOT NULL,
    EndsOn DATE NULL,
    DutyDescription NVARCHAR(240) NOT NULL,
    CONSTRAINT FK_EmployeeAssignments_Employees FOREIGN KEY (EmployeeId) REFERENCES yys.Employees(EmployeeId),
    CONSTRAINT FK_EmployeeAssignments_Dormitories FOREIGN KEY (DormitoryId) REFERENCES yys.Dormitories(DormitoryId),
    CONSTRAINT CK_EmployeeAssignments_Dates CHECK (EndsOn IS NULL OR EndsOn >= StartsOn)
);
CREATE INDEX IX_EmployeeAssignments_Active ON yys.EmployeeAssignments(DormitoryId, EmployeeId) WHERE EndsOn IS NULL;
CREATE TABLE yys.Departures (
    DepartureId BIGINT IDENTITY PRIMARY KEY,
    StudentId INT NOT NULL UNIQUE,
    PlacementId BIGINT NULL,
    DepartedAtUtc DATETIME2(0) NOT NULL,
    Reason NVARCHAR(300) NOT NULL,
    ProcessedByUserId INT NULL,
    CONSTRAINT FK_Departures_Students FOREIGN KEY (StudentId) REFERENCES yys.Students(StudentId),
    CONSTRAINT FK_Departures_Placements FOREIGN KEY (PlacementId) REFERENCES yys.Placements(PlacementId),
    CONSTRAINT FK_Departures_Users FOREIGN KEY (ProcessedByUserId) REFERENCES yys.Users(UserId)
);
CREATE TABLE yys.AuditLogs (
    AuditLogId BIGINT IDENTITY PRIMARY KEY,
    ActorUserId INT NULL,
    Action NVARCHAR(12) NOT NULL,
    EntityName NVARCHAR(128) NOT NULL,
    EntityKey NVARCHAR(128) NOT NULL,
    OccurredAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_AuditLogs_At DEFAULT SYSUTCDATETIME(),
    Summary NVARCHAR(300) NULL,
    CONSTRAINT FK_AuditLogs_Users FOREIGN KEY (ActorUserId) REFERENCES yys.Users(UserId),
    CONSTRAINT CK_AuditLogs_Action CHECK (Action IN (N'INSERT', N'UPDATE', N'DELETE', N'LOGIN', N'LOGOUT', N'REVERSE'))
);
CREATE INDEX IX_AuditLogs_Time ON yys.AuditLogs(OccurredAtUtc DESC);
CREATE INDEX IX_AuditLogs_Entity ON yys.AuditLogs(EntityName, EntityKey, OccurredAtUtc DESC);
CREATE TABLE yys.SystemSettings (
    SettingKey NVARCHAR(100) NOT NULL PRIMARY KEY,
    SettingValue NVARCHAR(1000) NOT NULL,
    UpdatedAtUtc DATETIME2(0) NOT NULL CONSTRAINT DF_SystemSettings_Updated DEFAULT SYSUTCDATETIME(),
    UpdatedByUserId INT NULL,
    CONSTRAINT FK_SystemSettings_Users FOREIGN KEY (UpdatedByUserId) REFERENCES yys.Users(UserId)
);
GO

