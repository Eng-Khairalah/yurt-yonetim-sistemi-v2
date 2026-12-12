-- Run with sqlcmd against an initialized isolated YYS database.
-- The rejected future-date path runs outside a transaction because XACT_ABORT is enabled by the procedure.
SET NOCOUNT ON;
SET XACT_ABORT ON;
DECLARE @Token NVARCHAR(12)=REPLACE(CONVERT(NVARCHAR(36),NEWID()),N'-',N''),
        @Today DATE=CONVERT(DATE,SYSUTCDATETIME()),
        @FutureDate DATE=DATEADD(DAY,1,CONVERT(DATE,SYSUTCDATETIME())),
        @StudentNumber NVARCHAR(24),
        @StudentEmail NVARCHAR(254),
        @FutureEmail NVARCHAR(254),
        @UniversityId INT,
        @StudentId INT;
SELECT @StudentNumber=CONCAT(N'P7-',@Token),
       @StudentEmail=CONCAT(N'phase7-',@Token,N'@example.invalid'),
       @FutureEmail=CONCAT(N'phase7-future-',@Token,N'@example.invalid');
SELECT TOP (1) @UniversityId=UniversityId FROM yys.Universities WHERE IsActive=1 ORDER BY UniversityId;
IF @UniversityId IS NULL THROW 51930, 'Date-of-birth tests require an active university.', 1;

BEGIN TRANSACTION;
EXEC yys.usp_RegisterStudent
    @StudentNumber=@StudentNumber, @FirstName=N'Test', @LastName=N'DateOfBirth',
    @Email=@StudentEmail, @UniversityId=@UniversityId,
    @EnrollmentDate=@Today, @DateOfBirth='2003-02-28', @StudentId=@StudentId OUTPUT;
IF NOT EXISTS (SELECT 1 FROM yys.Students WHERE StudentId=@StudentId AND DateOfBirth=CONVERT(DATE,'20030228'))
    THROW 51931, 'Student registration did not retain the 2003 date of birth.', 1;
ROLLBACK TRANSACTION;
SET @StudentId=NULL;

BEGIN TRY
    EXEC yys.usp_RegisterStudent
        @StudentNumber=@StudentNumber, @FirstName=N'Test', @LastName=N'FutureDate',
        @Email=@FutureEmail, @UniversityId=@UniversityId,
        @EnrollmentDate=@Today, @DateOfBirth=@FutureDate, @StudentId=@StudentId OUTPUT;
    IF @StudentId IS NOT NULL DELETE FROM yys.Students WHERE StudentId=@StudentId;
    THROW 51932, 'The registration procedure accepted a future date of birth.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>51105 THROW;
END CATCH;
PRINT 'Phase 7 date-of-birth persistence and future-date validation passed.';
GO
