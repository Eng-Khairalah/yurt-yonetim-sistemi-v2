# Column-Level Data Dictionary

Derived directly from `database/schema/01_schema.sql`; the SQL definition is reproduced to keep nullability, defaults, and inline constraints visible. Table-level purpose and relationship overview is in [data-dictionary.md](data-dictionary.md).

The schema source defines 25 tables.

The optional student-to-portal-account relationship is one-to-one through the filtered unique index `UX_Students_User` on `Students.UserId` where the value is not NULL. Multiple students may therefore remain unlinked.

## yys.Universities

| Column | SQL definition |
|---|---|
| `UniversityId` | `INT IDENTITY PRIMARY KEY` |
| `Name` | `NVARCHAR(160) NOT NULL` |
| `City` | `NVARCHAR(80) NOT NULL` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_Universities_Active DEFAULT 1` |

## yys.Departments

| Column | SQL definition |
|---|---|
| `DepartmentId` | `INT IDENTITY PRIMARY KEY` |
| `UniversityId` | `INT NOT NULL` |
| `Name` | `NVARCHAR(160) NOT NULL` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_Departments_Active DEFAULT 1` |

## yys.Dormitories

| Column | SQL definition |
|---|---|
| `DormitoryId` | `INT IDENTITY PRIMARY KEY` |
| `Name` | `NVARCHAR(160) NOT NULL UNIQUE` |
| `Address` | `NVARCHAR(300) NOT NULL` |
| `City` | `NVARCHAR(80) NOT NULL` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_Dormitories_Active DEFAULT 1` |
| `CreatedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_Dormitories_Created DEFAULT SYSUTCDATETIME()` |

## yys.Buildings

| Column | SQL definition |
|---|---|
| `BuildingId` | `INT IDENTITY PRIMARY KEY` |
| `DormitoryId` | `INT NOT NULL` |
| `Name` | `NVARCHAR(100) NOT NULL` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_Buildings_Active DEFAULT 1` |

## yys.Floors

| Column | SQL definition |
|---|---|
| `FloorId` | `INT IDENTITY PRIMARY KEY` |
| `BuildingId` | `INT NOT NULL` |
| `FloorNumber` | `SMALLINT NOT NULL` |
| `Name` | `NVARCHAR(80) NULL` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_Floors_Active DEFAULT 1` |

## yys.RoomTypes

| Column | SQL definition |
|---|---|
| `RoomTypeId` | `INT IDENTITY PRIMARY KEY` |
| `Name` | `NVARCHAR(80) NOT NULL UNIQUE` |
| `Description` | `NVARCHAR(240) NULL` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_RoomTypes_Active DEFAULT 1` |

## yys.Rooms

| Column | SQL definition |
|---|---|
| `RoomId` | `INT IDENTITY PRIMARY KEY` |
| `FloorId` | `INT NOT NULL` |
| `RoomTypeId` | `INT NOT NULL` |
| `RoomNumber` | `NVARCHAR(20) NOT NULL` |
| `MaintenanceStatus` | `NVARCHAR(20) NOT NULL CONSTRAINT DF_Rooms_Status DEFAULT N'Operational'` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_Rooms_Active DEFAULT 1` |

## yys.Beds

| Column | SQL definition |
|---|---|
| `BedId` | `INT IDENTITY PRIMARY KEY` |
| `RoomId` | `INT NOT NULL` |
| `BedLabel` | `NVARCHAR(20) NOT NULL` |
| `Status` | `NVARCHAR(20) NOT NULL CONSTRAINT DF_Beds_Status DEFAULT N'Available'` |
| `RowVersion` | `ROWVERSION NOT NULL` |

## yys.Users

| Column | SQL definition |
|---|---|
| `UserId` | `INT IDENTITY PRIMARY KEY` |
| `UserName` | `NVARCHAR(80) NOT NULL UNIQUE` |
| `Email` | `NVARCHAR(254) NOT NULL UNIQUE` |
| `PasswordHash` | `NVARCHAR(500) NOT NULL` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_Users_Active DEFAULT 1` |
| `FailedLoginCount` | `INT NOT NULL CONSTRAINT DF_Users_FailedLogins DEFAULT 0` |
| `LockoutUntilUtc` | `DATETIME2(0) NULL` |
| `CreatedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_Users_Created DEFAULT SYSUTCDATETIME()` |

## yys.Roles

| Column | SQL definition |
|---|---|
| `RoleId` | `INT IDENTITY PRIMARY KEY` |
| `Code` | `NVARCHAR(40) NOT NULL UNIQUE` |
| `NameTr` | `NVARCHAR(80) NOT NULL` |

## yys.UserRoles

| Column | SQL definition |
|---|---|
| `UserId` | `INT NOT NULL` |
| `RoleId` | `INT NOT NULL` |
| `AssignedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_UserRoles_Assigned DEFAULT SYSUTCDATETIME()` |

## yys.Students

| Column | SQL definition |
|---|---|
| `StudentId` | `INT IDENTITY PRIMARY KEY` |
| `StudentNumber` | `NVARCHAR(24) NOT NULL UNIQUE` |
| `FirstName` | `NVARCHAR(80) NOT NULL` |
| `LastName` | `NVARCHAR(80) NOT NULL` |
| `Email` | `NVARCHAR(254) NOT NULL UNIQUE` |
| `Phone` | `NVARCHAR(32) NULL` |
| `EmergencyContactName` | `NVARCHAR(160) NULL` |
| `EmergencyContactPhone` | `NVARCHAR(32) NULL` |
| `UniversityId` | `INT NOT NULL` |
| `DepartmentId` | `INT NULL` |
| `UserId` | `INT NULL` |
| `EnrollmentDate` | `DATE NOT NULL` |
| `Status` | `NVARCHAR(20) NOT NULL CONSTRAINT DF_Students_Status DEFAULT N'Active'` |
| `CreatedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_Students_Created DEFAULT SYSUTCDATETIME()` |
| `UpdatedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_Students_Updated DEFAULT SYSUTCDATETIME()` |
| `RowVersion` | `ROWVERSION NOT NULL` |

## yys.Placements

| Column | SQL definition |
|---|---|
| `PlacementId` | `BIGINT IDENTITY PRIMARY KEY` |
| `StudentId` | `INT NOT NULL` |
| `BedId` | `INT NOT NULL` |
| `StartDate` | `DATE NOT NULL` |
| `EndDate` | `DATE NULL` |
| `AssignedByUserId` | `INT NULL` |
| `EndReason` | `NVARCHAR(240) NULL` |
| `CreatedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_Placements_Created DEFAULT SYSUTCDATETIME()` |

## yys.RoomTransfers

| Column | SQL definition |
|---|---|
| `RoomTransferId` | `BIGINT IDENTITY PRIMARY KEY` |
| `StudentId` | `INT NOT NULL` |
| `FromPlacementId` | `BIGINT NOT NULL` |
| `ToPlacementId` | `BIGINT NOT NULL` |
| `Reason` | `NVARCHAR(300) NOT NULL` |
| `TransferredAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_RoomTransfers_At DEFAULT SYSUTCDATETIME()` |

## yys.FeeTypes

| Column | SQL definition |
|---|---|
| `FeeTypeId` | `INT IDENTITY PRIMARY KEY` |
| `Code` | `NVARCHAR(40) NOT NULL UNIQUE` |
| `NameTr` | `NVARCHAR(120) NOT NULL` |
| `IsRecurring` | `BIT NOT NULL CONSTRAINT DF_FeeTypes_Recurring DEFAULT 0` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_FeeTypes_Active DEFAULT 1` |

## yys.StudentFees

| Column | SQL definition |
|---|---|
| `StudentFeeId` | `BIGINT IDENTITY PRIMARY KEY` |
| `StudentId` | `INT NOT NULL` |
| `FeeTypeId` | `INT NOT NULL` |
| `PeriodStart` | `DATE NULL` |
| `PeriodEnd` | `DATE NULL` |
| `Description` | `NVARCHAR(240) NOT NULL` |
| `Amount` | `DECIMAL(12,2) NOT NULL` |
| `DueDate` | `DATE NOT NULL` |
| `CreatedByUserId` | `INT NULL` |
| `CreatedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_StudentFees_Created DEFAULT SYSUTCDATETIME()` |

## yys.Payments

| Column | SQL definition |
|---|---|
| `PaymentId` | `BIGINT IDENTITY PRIMARY KEY` |
| `StudentFeeId` | `BIGINT NOT NULL` |
| `Amount` | `DECIMAL(12,2) NOT NULL` |
| `PaymentKind` | `NVARCHAR(12) NOT NULL CONSTRAINT DF_Payments_Kind DEFAULT N'Payment'` |
| `PaymentMethod` | `NVARCHAR(24) NOT NULL` |
| `ReceiptNumber` | `NVARCHAR(40) NOT NULL UNIQUE` |
| `ReversesPaymentId` | `BIGINT NULL` |
| `RecordedByUserId` | `INT NULL` |
| `PaidAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_Payments_PaidAt DEFAULT SYSUTCDATETIME()` |
| `Note` | `NVARCHAR(240) NULL` |

## yys.LeaveRequests

| Column | SQL definition |
|---|---|
| `LeaveRequestId` | `BIGINT IDENTITY PRIMARY KEY` |
| `StudentId` | `INT NOT NULL` |
| `StartsAtUtc` | `DATETIME2(0) NOT NULL` |
| `EndsAtUtc` | `DATETIME2(0) NOT NULL` |
| `Reason` | `NVARCHAR(500) NOT NULL` |
| `Status` | `NVARCHAR(16) NOT NULL CONSTRAINT DF_LeaveRequests_Status DEFAULT N'Pending'` |
| `RequestedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_LeaveRequests_Requested DEFAULT SYSUTCDATETIME()` |
| `ReviewedByUserId` | `INT NULL` |
| `ReviewedAtUtc` | `DATETIME2(0) NULL` |
| `ReviewNote` | `NVARCHAR(300) NULL` |

## yys.AccessLogs

| Column | SQL definition |
|---|---|
| `AccessLogId` | `BIGINT IDENTITY PRIMARY KEY` |
| `StudentId` | `INT NOT NULL` |
| `EventType` | `NVARCHAR(8) NOT NULL` |
| `OccurredAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_AccessLogs_At DEFAULT SYSUTCDATETIME()` |
| `RecordedByUserId` | `INT NULL` |
| `Note` | `NVARCHAR(240) NULL` |

## yys.Positions

| Column | SQL definition |
|---|---|
| `PositionId` | `INT IDENTITY PRIMARY KEY` |
| `NameTr` | `NVARCHAR(100) NOT NULL UNIQUE` |
| `IsActive` | `BIT NOT NULL CONSTRAINT DF_Positions_Active DEFAULT 1` |

## yys.Employees

| Column | SQL definition |
|---|---|
| `EmployeeId` | `INT IDENTITY PRIMARY KEY` |
| `EmployeeNumber` | `NVARCHAR(24) NOT NULL UNIQUE` |
| `FirstName` | `NVARCHAR(80) NOT NULL` |
| `LastName` | `NVARCHAR(80) NOT NULL` |
| `Email` | `NVARCHAR(254) NOT NULL UNIQUE` |
| `Phone` | `NVARCHAR(32) NULL` |
| `PositionId` | `INT NOT NULL` |
| `UserId` | `INT NULL` |
| `HiredOn` | `DATE NOT NULL` |
| `EmploymentStatus` | `NVARCHAR(16) NOT NULL CONSTRAINT DF_Employees_Status DEFAULT N'Active'` |

## yys.EmployeeAssignments

| Column | SQL definition |
|---|---|
| `EmployeeAssignmentId` | `BIGINT IDENTITY PRIMARY KEY` |
| `EmployeeId` | `INT NOT NULL` |
| `DormitoryId` | `INT NOT NULL` |
| `StartsOn` | `DATE NOT NULL` |
| `EndsOn` | `DATE NULL` |
| `DutyDescription` | `NVARCHAR(240) NOT NULL` |

## yys.Departures

| Column | SQL definition |
|---|---|
| `DepartureId` | `BIGINT IDENTITY PRIMARY KEY` |
| `StudentId` | `INT NOT NULL UNIQUE` |
| `PlacementId` | `BIGINT NULL` |
| `DepartedAtUtc` | `DATETIME2(0) NOT NULL` |
| `Reason` | `NVARCHAR(300) NOT NULL` |
| `ProcessedByUserId` | `INT NULL` |

## yys.AuditLogs

| Column | SQL definition |
|---|---|
| `AuditLogId` | `BIGINT IDENTITY PRIMARY KEY` |
| `ActorUserId` | `INT NULL` |
| `Action` | `NVARCHAR(12) NOT NULL` |
| `EntityName` | `NVARCHAR(128) NOT NULL` |
| `EntityKey` | `NVARCHAR(128) NOT NULL` |
| `OccurredAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_AuditLogs_At DEFAULT SYSUTCDATETIME()` |
| `Summary` | `NVARCHAR(300) NULL` |

## yys.SystemSettings

| Column | SQL definition |
|---|---|
| `SettingKey` | `NVARCHAR(100) NOT NULL PRIMARY KEY` |
| `SettingValue` | `NVARCHAR(1000) NOT NULL` |
| `UpdatedAtUtc` | `DATETIME2(0) NOT NULL CONSTRAINT DF_SystemSettings_Updated DEFAULT SYSUTCDATETIME()` |
| `UpdatedByUserId` | `INT NULL` |

