-- Run with sqlcmd -S <server> -d <isolated-database> -E -C -b -i this-file.
-- Preconditions: the schema and seed have been installed and one administrator exists.
-- Every successful-path fixture is enclosed in an outer transaction and rolled back.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @Token NVARCHAR(8) = RIGHT(CONVERT(NVARCHAR(36), NEWID()), 8);
DECLARE @Today DATE=CONVERT(DATE,SYSUTCDATETIME()), @FutureDate DATE=DATEADD(DAY,1,CONVERT(DATE,SYSUTCDATETIME())), @Now DATETIME2(0)=SYSUTCDATETIME();
DECLARE @FirstLeaveStart DATETIME2(0)=DATEADD(DAY,4,SYSUTCDATETIME()), @FirstLeaveEnd DATETIME2(0)=DATEADD(DAY,5,SYSUTCDATETIME());
DECLARE @SecondLeaveStart DATETIME2(0)=DATEADD(DAY,6,SYSUTCDATETIME()), @SecondLeaveEnd DATETIME2(0)=DATEADD(DAY,7,SYSUTCDATETIME());
DECLARE @ExitAt DATETIME2(0)=DATEADD(SECOND,2,SYSUTCDATETIME()), @DepartureAt DATETIME2(0)=DATEADD(DAY,8,SYSUTCDATETIME());
DECLARE @NewEmployeeAssignmentDate DATE=DATEADD(DAY,1,CONVERT(DATE,SYSUTCDATETIME()));
DECLARE @DormitoryName NVARCHAR(160)=CONCAT(N'Phase2-',@Token), @BuildingName NVARCHAR(100)=CONCAT(N'Bina-',@Token), @RoomNumber NVARCHAR(20)=CONCAT(N'P',@Token);
DECLARE @EmployeeNumber NVARCHAR(24)=CONCAT(N'P2-',@Token), @EmployeeEmail NVARCHAR(254)=CONCAT(N'phase2-employee-',@Token,N'@example.test');
DECLARE @TestUserName NVARCHAR(80)=CONCAT(N'phase2-',@Token), @TestUserEmail NVARCHAR(254)=CONCAT(N'phase2-user-',@Token,N'@example.test');
DECLARE @StudentNumber NVARCHAR(24)=CONCAT(N'P2-',@Token), @StudentEmail NVARCHAR(254)=CONCAT(N'phase2-student-',@Token,N'@example.test');
DECLARE @StudentUserName NVARCHAR(80)=CONCAT(N'phase2-student-',@Token), @SettlementReceipt NVARCHAR(40)=CONCAT(N'PH2-',@Token,N'-SETTLE');
DECLARE @ActorUserId INT = (
    SELECT TOP (1) u.UserId
    FROM yys.Users u
    JOIN yys.UserRoles ur ON ur.UserId=u.UserId
    JOIN yys.Roles r ON r.RoleId=ur.RoleId
    WHERE u.IsActive=1 AND r.Code=N'SystemAdministrator'
    ORDER BY u.UserId
);
IF @ActorUserId IS NULL THROW 51910, 'Smoke test requires an active SystemAdministrator account.', 1;

-- Bootstrap is intentionally invalid once the seeded administrator exists.
BEGIN TRY
    EXEC yys.usp_BootstrapAdmin @UserName=N'phase2-duplicate-admin', @Email=N'phase2-duplicate-admin@example.test', @PasswordHash=N'test-only-hash';
    THROW 51911, 'Expected BootstrapAdmin to reject a second administrator.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51211 THROW;
END CATCH;

-- Validate representative rejected inputs whose guards run before data changes.
BEGIN TRY
    DECLARE @RejectedUserId INT;
    EXEC yys.usp_CreateUser @UserName=N'phase2-invalid-student-role', @Email=N'phase2-invalid-role@example.test', @PasswordHash=N'test-only-hash', @RoleCode=N'Student', @UserId=@RejectedUserId OUTPUT;
    THROW 51912, 'Expected CreateUser to reject an unlinked Student role.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51219 THROW;
END CATCH;
BEGIN TRY
    EXEC yys.usp_SetSystemSetting @SettingKey=N'MaximumLeaveDays', @SettingValue=N'0', @UpdatedByUserId=@ActorUserId;
    THROW 51913, 'Expected SetSystemSetting to reject a zero-day limit.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51322 THROW;
END CATCH;
BEGIN TRY
    EXEC yys.usp_SetRoomOperationalState @RoomId=-1, @MaintenanceStatus=N'Unknown', @IsActive=1;
    THROW 51914, 'Expected SetRoomOperationalState to reject an invalid state.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51306 THROW;
END CATCH;
BEGIN TRY
    EXEC yys.usp_SetBedState @BedId=-1, @Status=N'Unknown';
    THROW 51915, 'Expected SetBedState to reject an invalid state.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51309 THROW;
END CATCH;
BEGIN TRY
    EXEC yys.usp_SetStudentStatus @StudentId=-1, @Status=N'Unknown';
    THROW 51916, 'Expected SetStudentStatus to reject an invalid state.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51229 THROW;
END CATCH;
BEGIN TRY
    EXEC yys.usp_ReviewLeave @LeaveRequestId=-1, @Decision=N'Unknown', @ReviewerUserId=@ActorUserId;
    THROW 51917, 'Expected ReviewLeave to reject an invalid decision.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51163 AND ERROR_NUMBER()<>51270 THROW;
END CATCH;
BEGIN TRY
    EXEC yys.usp_GetFinancialReport @FromDate='2026-12-12', @ToDate='2026-12-11';
    THROW 51918, 'Expected GetFinancialReport to reject a reversed date range.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51200 THROW;
END CATCH;
BEGIN TRY
    DECLARE @InvalidPaymentId BIGINT;
    EXEC yys.usp_RecordPayment @StudentFeeId=-1, @Amount=0, @PaymentMethod=N'Cash', @ReceiptNumber=N'PH2-INVALID', @PaymentId=@InvalidPaymentId OUTPUT;
    THROW 51919, 'Expected RecordPayment to reject a zero amount.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51260 THROW;
END CATCH;

DECLARE @DormitoryId INT, @BuildingId INT, @FloorId INT, @RoomId INT, @UnusedRoomId INT;
DECLARE @EmployeeId INT, @PositionId INT, @StudentId INT, @UniversityId INT, @DepartmentId INT;
DECLARE @TestUserId INT, @FeeTypeId INT, @StudentFeeId BIGINT;
DECLARE @PlacementId BIGINT, @NewPlacementId BIGINT, @PaymentId BIGINT, @ReversalId BIGINT;
DECLARE @LeaveRequestId BIGINT, @CancelledLeaveId BIGINT, @DepartureId BIGINT, @AccessLogId BIGINT;
DECLARE @Bed1 INT, @Bed2 INT, @Bed3 INT, @Bed4 INT, @RoomTypeId INT, @RowVersion VARBINARY(8);
DECLARE @FeePaymentId BIGINT, @TestReceipt NVARCHAR(40)=CONCAT(N'PH2-',@Token,N'-PAY');
DECLARE @ReversalReceipt NVARCHAR(40)=CONCAT(N'PH2-',@Token,N'-REV');

BEGIN TRANSACTION;

EXEC yys.usp_CreateDormitory @Name=@DormitoryName, @Address=N'Test adresi', @City=N'Ankara', @EntityId=@DormitoryId OUTPUT;
EXEC yys.usp_CreateBuilding @DormitoryId=@DormitoryId, @Name=@BuildingName, @EntityId=@BuildingId OUTPUT;
EXEC yys.usp_CreateFloor @BuildingId=@BuildingId, @FloorNumber=0, @Name=N'Test katı', @EntityId=@FloorId OUTPUT;
SELECT TOP (1) @RoomTypeId=RoomTypeId FROM yys.RoomTypes WHERE IsActive=1 ORDER BY RoomTypeId;
EXEC yys.usp_CreateRoom @FloorId=@FloorId, @RoomTypeId=@RoomTypeId, @RoomNumber=@RoomNumber, @BedCount=4, @EntityId=@RoomId OUTPUT;
SELECT @Bed1=MIN(BedId), @Bed4=MAX(BedId) FROM yys.Beds WHERE RoomId=@RoomId;
SELECT @Bed2=MIN(BedId) FROM yys.Beds WHERE RoomId=@RoomId AND BedId>@Bed1;
SELECT @Bed3=MIN(BedId) FROM yys.Beds WHERE RoomId=@RoomId AND BedId>@Bed2;

SELECT TOP (1) @PositionId=PositionId FROM yys.Positions WHERE IsActive=1 ORDER BY PositionId;
EXEC yys.usp_CreateEmployee
    @EmployeeNumber=@EmployeeNumber, @FirstName=N'Faz', @LastName=N'Test',
    @Email=@EmployeeEmail, @Phone=NULL,
    @PositionId=@PositionId, @HiredOn=@Today,
    @DormitoryId=@DormitoryId, @AssignmentStartsOn=@Today,
    @DutyDescription=N'İşlem smoke testi', @EmployeeId=@EmployeeId OUTPUT;
EXEC yys.usp_SetEmployeeStatus @EmployeeId=@EmployeeId, @EmploymentStatus=N'OnLeave';
EXEC yys.usp_SetEmployeeStatus @EmployeeId=@EmployeeId, @EmploymentStatus=N'Active';
EXEC yys.usp_UpdateEmployeeAssignment @EmployeeId=@EmployeeId, @DormitoryId=@DormitoryId,
    @StartsOn=@NewEmployeeAssignmentDate, @DutyDescription=N'Güncellenen görev';

EXEC yys.usp_CreateUser @UserName=@TestUserName, @Email=@TestUserEmail,
    @PasswordHash=N'test-only-hash', @RoleCode=N'AccountingStaff', @UserId=@TestUserId OUTPUT;
EXEC yys.usp_SetUserRole @UserId=@TestUserId, @RoleCode=N'DormitoryStaff', @Assign=1;
EXEC yys.usp_SetUserRole @UserId=@TestUserId, @RoleCode=N'DormitoryStaff', @Assign=0;
EXEC yys.usp_SetUserStatus @UserId=@TestUserId, @IsActive=0;
EXEC yys.usp_SetUserStatus @UserId=@TestUserId, @IsActive=1;
EXEC yys.usp_RecordLoginFailure @UserId=@TestUserId, @MaxFailures=5, @LockoutMinutes=15;
EXEC yys.usp_RecordLoginSuccess @UserId=@TestUserId;
EXEC yys.usp_ChangePassword @UserId=@TestUserId, @PasswordHash=N'test-only-updated-hash';
EXEC yys.usp_GetUserForLogin @UserName=@TestUserName;

SELECT TOP (1) @UniversityId=UniversityId FROM yys.Universities WHERE IsActive=1 ORDER BY UniversityId;
SELECT TOP (1) @DepartmentId=DepartmentId FROM yys.Departments WHERE UniversityId=@UniversityId AND IsActive=1 ORDER BY DepartmentId;
EXEC yys.usp_RegisterStudent
    @StudentNumber=@StudentNumber, @FirstName=N'Faz', @LastName=N'Doğrulama',
    @Email=@StudentEmail, @UniversityId=@UniversityId,
    @DepartmentId=@DepartmentId, @EnrollmentDate=@Today,
    @Phone=NULL, @EmergencyContactName=NULL, @EmergencyContactPhone=NULL,
    @DateOfBirth='2003-02-28', @StudentId=@StudentId OUTPUT;
IF NOT EXISTS (SELECT 1 FROM yys.Students WHERE StudentId=@StudentId AND DateOfBirth=CONVERT(DATE,'20030228'))
    THROW 51925, 'Student registration did not retain its date of birth.', 1;
SELECT @RowVersion=RowVersion FROM yys.Students WHERE StudentId=@StudentId;
EXEC yys.usp_UpdateStudent @StudentId=@StudentId, @FirstName=N'Faz', @LastName=N'Doğrulama Güncel',
    @Email=@StudentEmail, @UniversityId=@UniversityId,
    @DepartmentId=@DepartmentId, @EnrollmentDate=@Today,
    @Phone=NULL, @EmergencyContactName=NULL, @EmergencyContactPhone=NULL,
    @DateOfBirth='2003-02-28', @RowVersion=@RowVersion;
EXEC yys.usp_SetStudentStatus @StudentId=@StudentId, @Status=N'Suspended';
EXEC yys.usp_SetStudentStatus @StudentId=@StudentId, @Status=N'Active';
EXEC yys.usp_CreateStudentLogin @StudentId=@StudentId, @UserName=@StudentUserName, @PasswordHash=N'test-only-hash';

EXEC yys.usp_AssignStudentToBed @StudentId=@StudentId, @BedId=@Bed1, @AssignedByUserId=@ActorUserId, @PlacementId=@PlacementId OUTPUT;
EXEC yys.usp_TransferStudent @StudentId=@StudentId, @DestinationBedId=@Bed2, @Reason=N'Smoke test transfer',
    @TransferredByUserId=@ActorUserId, @EffectiveDate=@Today, @NewPlacementId=@NewPlacementId OUTPUT;

SELECT TOP (1) @FeeTypeId=FeeTypeId FROM yys.FeeTypes WHERE IsActive=1 ORDER BY FeeTypeId;
EXEC yys.usp_CreateStudentFee @StudentId=@StudentId, @FeeTypeId=@FeeTypeId, @Description=N'Procedure smoke fee',
    @Amount=100.00, @DueDate=@Today, @CreatedByUserId=@ActorUserId, @StudentFeeId=@StudentFeeId OUTPUT;
EXEC yys.usp_RecordPayment @StudentFeeId=@StudentFeeId, @Amount=40.00, @PaymentMethod=N'Cash',
    @ReceiptNumber=@TestReceipt, @RecordedByUserId=@ActorUserId, @Note=N'Smoke test payment', @PaymentId=@FeePaymentId OUTPUT;
EXEC yys.usp_ReversePayment @PaymentId=@FeePaymentId, @ReceiptNumber=@ReversalReceipt,
    @Reason=N'Smoke test reversal', @RecordedByUserId=@ActorUserId, @ReversalId=@ReversalId OUTPUT;
EXEC yys.usp_RecordPayment @StudentFeeId=@StudentFeeId, @Amount=100.00, @PaymentMethod=N'BankTransfer',
    @ReceiptNumber=@SettlementReceipt, @RecordedByUserId=@ActorUserId,
    @Note=N'Smoke test settlement', @PaymentId=@PaymentId OUTPUT;

EXEC yys.usp_RequestLeave @StudentId=@StudentId, @StartsAtUtc=@FirstLeaveStart,
    @EndsAtUtc=@FirstLeaveEnd, @Reason=N'İptal akışı smoke testi', @LeaveRequestId=@CancelledLeaveId OUTPUT;
EXEC yys.usp_CancelLeave @LeaveRequestId=@CancelledLeaveId, @StudentId=@StudentId;
EXEC yys.usp_RequestLeave @StudentId=@StudentId, @StartsAtUtc=@SecondLeaveStart,
    @EndsAtUtc=@SecondLeaveEnd, @Reason=N'Onay akışı smoke testi', @LeaveRequestId=@LeaveRequestId OUTPUT;
EXEC yys.usp_ReviewLeave @LeaveRequestId=@LeaveRequestId, @Decision=N'Approved', @ReviewerUserId=@ActorUserId, @ReviewNote=N'Smoke test onayı';
EXEC yys.usp_RecordEntryExit @StudentId=@StudentId, @EventType=N'Entry', @RecordedByUserId=@ActorUserId,
    @Note=N'Smoke test', @OccurredAtUtc=@Now, @AccessLogId=@AccessLogId OUTPUT;
EXEC yys.usp_RecordEntryExit @StudentId=@StudentId, @EventType=N'Exit', @RecordedByUserId=@ActorUserId,
    @Note=N'Smoke test', @OccurredAtUtc=@ExitAt, @AccessLogId=@AccessLogId OUTPUT;

EXEC yys.usp_ProcessDeparture @StudentId=@StudentId, @DepartedAtUtc=@DepartureAt,
    @Reason=N'Procedure smoke test', @ProcessedByUserId=@ActorUserId, @DepartureId=@DepartureId OUTPUT;
EXEC yys.usp_SetBedState @BedId=@Bed1, @Status=N'Maintenance';
EXEC yys.usp_SetBedState @BedId=@Bed1, @Status=N'Available';
EXEC yys.usp_DeleteUnusedBed @BedId=@Bed4;
EXEC yys.usp_SetRoomOperationalState @RoomId=@RoomId, @MaintenanceStatus=N'Maintenance', @IsActive=1;
EXEC yys.usp_SetRoomOperationalState @RoomId=@RoomId, @MaintenanceStatus=N'Operational', @IsActive=0;
EXEC yys.usp_SetRoomOperationalState @RoomId=@RoomId, @MaintenanceStatus=N'Operational', @IsActive=1;
EXEC yys.usp_SetSystemSetting @SettingKey=N'MaximumLeaveDays', @SettingValue=N'59', @UpdatedByUserId=@ActorUserId;
EXEC yys.usp_GetOccupancyReport @DormitoryId=@DormitoryId;
EXEC yys.usp_GetFinancialReport @FromDate='2020-01-01', @ToDate='2027-12-31', @DormitoryId=@DormitoryId;

IF (SELECT COUNT(*) FROM sys.procedures WHERE schema_id=SCHEMA_ID(N'yys'))<>35
    THROW 51920, 'Expected 35 installed YYS procedures; update this smoke suite if the catalog changed.', 1;
ROLLBACK TRANSACTION;
PRINT 'All 35 installed stored procedures executed; valid-path fixtures rolled back.';
GO
