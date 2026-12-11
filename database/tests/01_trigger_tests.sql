USE YurtYonetimSistemi;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;

-- Direct, multi-row SQL INSERT, UPDATE, and DELETE against Students.
DECLARE @UniversityId INT = (SELECT TOP (1) UniversityId FROM yys.Universities ORDER BY UniversityId);
DECLARE @DepartmentId INT = (SELECT TOP (1) DepartmentId FROM yys.Departments WHERE UniversityId = @UniversityId ORDER BY DepartmentId);
DECLARE @Token NVARCHAR(8) = RIGHT(CONVERT(NVARCHAR(36), NEWID()), 8);
DECLARE @Before INT = (SELECT COUNT(*) FROM yys.AuditLogs WHERE EntityName = N'Students');
BEGIN TRANSACTION;
INSERT yys.Students (StudentNumber, FirstName, LastName, Email, UniversityId, DepartmentId, EnrollmentDate)
VALUES
(CONCAT(N'TEST-', @Token, N'-1'), N'Deneme', N'Bir', CONCAT(N'test-', @Token, N'-1@example.test'), @UniversityId, @DepartmentId, CONVERT(DATE, SYSUTCDATETIME())),
(CONCAT(N'TEST-', @Token, N'-2'), N'Deneme', N'İki', CONCAT(N'test-', @Token, N'-2@example.test'), @UniversityId, @DepartmentId, CONVERT(DATE, SYSUTCDATETIME()));
IF (SELECT COUNT(*) FROM yys.AuditLogs WHERE EntityName = N'Students') <> @Before + 2
    THROW 51900, 'Multi-row INSERT audit trigger failed.', 1;
UPDATE yys.Students SET Phone = N'+90 555 000 00'
WHERE StudentNumber IN (CONCAT(N'TEST-', @Token, N'-1'), CONCAT(N'TEST-', @Token, N'-2'));
IF (SELECT COUNT(*) FROM yys.AuditLogs WHERE EntityName = N'Students') <> @Before + 4
    THROW 51901, 'Multi-row UPDATE audit trigger failed.', 1;
DELETE yys.Students
WHERE StudentNumber IN (CONCAT(N'TEST-', @Token, N'-1'), CONCAT(N'TEST-', @Token, N'-2'));
IF (SELECT COUNT(*) FROM yys.AuditLogs WHERE EntityName = N'Students') <> @Before + 6
    THROW 51902, 'Multi-row DELETE audit trigger failed.', 1;
ROLLBACK TRANSACTION;

DECLARE @StudentId INT = (SELECT TOP (1) StudentId FROM yys.Students WHERE Status = N'Active' ORDER BY StudentId);
DECLARE @FeeTypeId INT = (SELECT TOP (1) FeeTypeId FROM yys.FeeTypes ORDER BY FeeTypeId);
DECLARE @StudentFeeId BIGINT, @PaymentId BIGINT;
DECLARE @Receipt1 NVARCHAR(40) = CONCAT(N'TEST-', @Token, N'-I1');
DECLARE @Receipt2 NVARCHAR(40) = CONCAT(N'TEST-', @Token, N'-I2');
DECLARE @Receipt3 NVARCHAR(40) = CONCAT(N'TEST-', @Token, N'-U');
DECLARE @Receipt4 NVARCHAR(40) = CONCAT(N'TEST-', @Token, N'-D');
DECLARE @BeforePayments INT = (SELECT COUNT(*) FROM yys.AuditLogs WHERE EntityName = N'Payments');

-- Multi-row direct INSERT and insert audit behavior.
BEGIN TRANSACTION;
INSERT yys.StudentFees (StudentId, FeeTypeId, Description, Amount, DueDate)
VALUES (@StudentId, @FeeTypeId, CONCAT(N'Test fee ', @Token), 100.00, CONVERT(DATE, SYSUTCDATETIME()));
SET @StudentFeeId = SCOPE_IDENTITY();
INSERT yys.Payments (StudentFeeId, Amount, PaymentKind, PaymentMethod, ReceiptNumber, Note)
VALUES (@StudentFeeId, 1.00, N'Payment', N'Cash', @Receipt1, N'Transaction test'),
       (@StudentFeeId, 1.00, N'Payment', N'Cash', @Receipt2, N'Transaction test');
IF (SELECT COUNT(*) FROM yys.AuditLogs WHERE EntityName = N'Payments') <> @BeforePayments + 2
    THROW 51903, 'Multi-row payment INSERT audit trigger failed.', 1;
ROLLBACK TRANSACTION;

-- UPDATE is rejected and its transaction is rolled back.
BEGIN TRANSACTION;
INSERT yys.StudentFees (StudentId, FeeTypeId, Description, Amount, DueDate)
VALUES (@StudentId, @FeeTypeId, CONCAT(N'Test update fee ', @Token), 100.00, CONVERT(DATE, SYSUTCDATETIME()));
SET @StudentFeeId = SCOPE_IDENTITY();
INSERT yys.Payments (StudentFeeId, Amount, PaymentKind, PaymentMethod, ReceiptNumber, Note)
VALUES (@StudentFeeId, 1.00, N'Payment', N'Cash', @Receipt3, N'Transaction test');
SET @PaymentId = SCOPE_IDENTITY();
BEGIN TRY
    UPDATE yys.Payments SET Note = N'Attempted edit' WHERE PaymentId = @PaymentId;
    THROW 51904, 'Expected payment UPDATE to be rejected.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 51904 THROW;
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
END CATCH;

-- DELETE is rejected in its own transaction.
BEGIN TRANSACTION;
INSERT yys.StudentFees (StudentId, FeeTypeId, Description, Amount, DueDate)
VALUES (@StudentId, @FeeTypeId, CONCAT(N'Test delete fee ', @Token), 100.00, CONVERT(DATE, SYSUTCDATETIME()));
SET @StudentFeeId = SCOPE_IDENTITY();
INSERT yys.Payments (StudentFeeId, Amount, PaymentKind, PaymentMethod, ReceiptNumber, Note)
VALUES (@StudentFeeId, 1.00, N'Payment', N'Cash', @Receipt4, N'Transaction test');
SET @PaymentId = SCOPE_IDENTITY();
BEGIN TRY
    DELETE yys.Payments WHERE PaymentId = @PaymentId;
    THROW 51905, 'Expected payment DELETE to be rejected.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 51905 THROW;
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
END CATCH;
PRINT 'Direct SQL trigger assertions passed; test data was rolled back.';
GO

