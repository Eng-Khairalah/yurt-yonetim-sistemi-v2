USE YurtYonetimSistemi;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
-- The outer transaction is only a demo harness so a successful procedure result can be checked and rolled back.
-- Production callers invoke each procedure directly; the procedures own their multi-table transaction.

DECLARE @Token NVARCHAR(8) = RIGHT(CONVERT(NVARCHAR(36), NEWID()), 8);
DECLARE @StudentNumber NVARCHAR(24) = CONCAT(N'TX-', @Token);
DECLARE @StudentEmail NVARCHAR(254) = CONCAT(N'tx-', @Token, N'@example.test');
DECLARE @UniversityId INT = (SELECT TOP (1) UniversityId FROM yys.Universities ORDER BY UniversityId);
DECLARE @DepartmentId INT = (SELECT TOP (1) DepartmentId FROM yys.Departments WHERE UniversityId = @UniversityId ORDER BY DepartmentId);
DECLARE @StudentId INT, @PlacementId BIGINT, @BedId INT;

-- 1a. Successful placement path.
SELECT TOP (1) @BedId = BedId FROM yys.vw_AvailableBeds ORDER BY BedId;
BEGIN TRANSACTION;
EXEC yys.usp_RegisterStudent
    @StudentNumber = @StudentNumber, @FirstName = N'İşlem', @LastName = N'Denemesi',
    @Email = @StudentEmail, @UniversityId = @UniversityId,
    @DepartmentId = @DepartmentId, @EnrollmentDate = '2026-09-01', @StudentId = @StudentId OUTPUT;
EXEC yys.usp_AssignStudentToBed
    @StudentId = @StudentId, @BedId = @BedId, @AssignedByUserId = NULL,
    @StartDate = NULL, @PlacementId = @PlacementId OUTPUT;
IF NOT EXISTS (SELECT 1 FROM yys.Placements WHERE PlacementId = @PlacementId AND EndDate IS NULL)
    THROW 52000, 'Placement success assertion failed.', 1;
ROLLBACK TRANSACTION;

-- 1b. Invalid placement fails without a partial assignment.
BEGIN TRY
    EXEC yys.usp_AssignStudentToBed
        @StudentId = -1, @BedId = -1, @AssignedByUserId = NULL,
        @StartDate = NULL, @PlacementId = @PlacementId OUTPUT;
    THROW 52001, 'Expected invalid placement to fail.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 52001 THROW;
END CATCH;

DECLARE @ActiveStudentId INT, @DestinationBedId INT, @OldStartDate DATE;
DECLARE @NewPlacementId BIGINT, @BeforeActivePlacement BIGINT;
DECLARE @EffectiveDate DATE = CONVERT(DATE, SYSUTCDATETIME());
DECLARE @InvalidTransferDate DATE;
SELECT TOP (1) @ActiveStudentId = StudentId FROM yys.Placements WHERE EndDate IS NULL ORDER BY StudentId;
SELECT TOP (1) @DestinationBedId = BedId FROM yys.vw_AvailableBeds ORDER BY BedId DESC;
SELECT @OldStartDate = StartDate, @BeforeActivePlacement = PlacementId
FROM yys.Placements WHERE StudentId = @ActiveStudentId AND EndDate IS NULL;

-- 2a. Successful transfer path followed by rollback of the demonstration data.
BEGIN TRANSACTION;
EXEC yys.usp_TransferStudent
    @StudentId = @ActiveStudentId, @DestinationBedId = @DestinationBedId,
    @Reason = N'Test başarılı transferi', @TransferredByUserId = NULL,
    @EffectiveDate = @EffectiveDate, @NewPlacementId = @NewPlacementId OUTPUT;
IF NOT EXISTS (SELECT 1 FROM yys.Placements WHERE PlacementId = @NewPlacementId AND EndDate IS NULL)
    THROW 52002, 'Transfer success assertion failed.', 1;
ROLLBACK TRANSACTION;

-- 2b. A date before the old placement start makes the close fail; the prior placement must remain active.
SET @InvalidTransferDate = DATEADD(DAY, -1, @OldStartDate);
BEGIN TRY
    EXEC yys.usp_TransferStudent
        @StudentId = @ActiveStudentId, @DestinationBedId = @DestinationBedId,
        @Reason = N'Test rollback', @TransferredByUserId = NULL,
        @EffectiveDate = @InvalidTransferDate, @NewPlacementId = @NewPlacementId OUTPUT;
    THROW 52003, 'Expected invalid transfer date to fail.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 52003 THROW;
END CATCH;
IF (SELECT PlacementId FROM yys.Placements WHERE StudentId = @ActiveStudentId AND EndDate IS NULL) <> @BeforeActivePlacement
    THROW 52004, 'Failed transfer did not preserve the original placement.', 1;

DECLARE @FeeId BIGINT, @PaymentId BIGINT, @Balance DECIMAL(12,2);
DECLARE @PaymentReceipt NVARCHAR(40) = CONCAT(N'TX-', @Token, N'-PAY');
DECLARE @OverpayReceipt NVARCHAR(40) = CONCAT(N'TX-', @Token, N'-OVER');
DECLARE @OverpayAmount DECIMAL(12,2);
SELECT TOP (1) @FeeId = StudentFeeId, @Balance = Balance
FROM yys.vw_StudentBalances WHERE Balance > 0 ORDER BY StudentFeeId;

-- 3a. Successful payment path followed by rollback of the demonstration data.
BEGIN TRANSACTION;
EXEC yys.usp_RecordPayment
    @StudentFeeId = @FeeId, @Amount = 1.00, @PaymentMethod = N'Cash',
    @ReceiptNumber = @PaymentReceipt, @RecordedByUserId = NULL,
    @Note = N'Test transaction', @PaymentId = @PaymentId OUTPUT;
IF NOT EXISTS (SELECT 1 FROM yys.Payments WHERE PaymentId = @PaymentId)
    THROW 52005, 'Payment success assertion failed.', 1;
ROLLBACK TRANSACTION;

-- 3b. Overpayment is rejected before a ledger row can be created.
SET @OverpayAmount = @Balance + 1.00;
BEGIN TRY
    EXEC yys.usp_RecordPayment
        @StudentFeeId = @FeeId, @Amount = @OverpayAmount, @PaymentMethod = N'Cash',
        @ReceiptNumber = @OverpayReceipt, @RecordedByUserId = NULL,
        @Note = N'Expected failure', @PaymentId = @PaymentId OUTPUT;
    THROW 52006, 'Expected overpayment to fail.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 52006 THROW;
END CATCH;

DECLARE @DepartureStudentId INT, @DepartureId BIGINT, @DepartedAtUtc DATETIME2(0) = SYSUTCDATETIME();
SELECT TOP (1) @DepartureStudentId = s.StudentId
FROM yys.Students s
WHERE s.Status = N'Active'
  AND NOT EXISTS (SELECT 1 FROM yys.LeaveRequests lr WHERE lr.StudentId = s.StudentId AND lr.Status IN (N'Pending', N'Approved'))
  AND NOT EXISTS (SELECT 1 FROM yys.vw_StudentBalances sb WHERE sb.StudentId = s.StudentId AND sb.Balance > 0)
ORDER BY s.StudentId;

-- 4a. Successful departure path, with all writes rolled back after assertions.
BEGIN TRANSACTION;
EXEC yys.usp_ProcessDeparture
    @StudentId = @DepartureStudentId, @DepartedAtUtc = @DepartedAtUtc,
    @Reason = N'Test başarılı ayrılışı', @ProcessedByUserId = NULL,
    @DepartureId = @DepartureId OUTPUT;
IF NOT EXISTS (SELECT 1 FROM yys.Departures WHERE DepartureId = @DepartureId)
    THROW 52007, 'Departure success assertion failed.', 1;
ROLLBACK TRANSACTION;

-- 4b. A student with an unpaid balance is rejected and remains active.
DECLARE @IndebtedStudentId INT;
SELECT TOP (1) @IndebtedStudentId = StudentId FROM yys.vw_StudentBalances WHERE Balance > 0 ORDER BY StudentId;
BEGIN TRY
    EXEC yys.usp_ProcessDeparture
        @StudentId = @IndebtedStudentId, @DepartedAtUtc = @DepartedAtUtc,
        @Reason = N'Beklenen ret', @ProcessedByUserId = NULL,
        @DepartureId = @DepartureId OUTPUT;
    THROW 52008, 'Expected financial clearance to fail.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 52008 THROW;
END CATCH;
IF NOT EXISTS (SELECT 1 FROM yys.Students WHERE StudentId = @IndebtedStudentId AND Status = N'Active')
    THROW 52009, 'Failed departure changed student status.', 1;
PRINT 'Transaction scenarios passed; successful demo writes were rolled back.';
GO

