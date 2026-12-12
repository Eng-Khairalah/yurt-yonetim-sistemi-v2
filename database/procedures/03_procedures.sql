USE YurtYonetimSistemi;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE yys.usp_RegisterStudent
    @StudentNumber NVARCHAR(24),
    @FirstName NVARCHAR(80),
    @LastName NVARCHAR(80),
    @Email NVARCHAR(254),
    @UniversityId INT,
    @DepartmentId INT = NULL,
    @EnrollmentDate DATE,
    @Phone NVARCHAR(32) = NULL,
    @EmergencyContactName NVARCHAR(160) = NULL,
    @EmergencyContactPhone NVARCHAR(32) = NULL,
    @DateOfBirth DATE = NULL,
    @StudentId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF COALESCE((SELECT SettingValue FROM yys.SystemSettings WHERE SettingKey=N'AdmissionsOpen'),N'true') NOT IN(N'true',N'True',N'1')
        THROW 51104, 'Yeni öğrenci kayıtları geçici olarak kapalıdır.', 1;
    IF NOT EXISTS (SELECT 1 FROM yys.Universities WHERE UniversityId = @UniversityId AND IsActive = 1)
        THROW 51100, 'Etkin üniversite bulunamadı.', 1;
    IF @DepartmentId IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM yys.Departments WHERE DepartmentId = @DepartmentId AND UniversityId = @UniversityId AND IsActive = 1)
        THROW 51101, 'Bölüm seçilen üniversiteye bağlı değil.', 1;
    IF @DateOfBirth > CONVERT(DATE, SYSUTCDATETIME())
        THROW 51105, 'Doğum tarihi bugünden ileri olamaz.', 1;
    INSERT yys.Students (StudentNumber, FirstName, LastName, Email, UniversityId, DepartmentId,
                         EnrollmentDate, Phone, EmergencyContactName, EmergencyContactPhone, DateOfBirth)
    VALUES (@StudentNumber, @FirstName, @LastName, @Email, @UniversityId, @DepartmentId,
            @EnrollmentDate, @Phone, @EmergencyContactName, @EmergencyContactPhone, @DateOfBirth);
    SET @StudentId = CONVERT(INT, SCOPE_IDENTITY());
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_AssignStudentToBed
    @StudentId INT,
    @BedId INT,
    @AssignedByUserId INT = NULL,
    @StartDate DATE = NULL,
    @PlacementId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @StartDate = COALESCE(@StartDate, CONVERT(DATE, SYSUTCDATETIME()));
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM yys.Students WITH (UPDLOCK, HOLDLOCK) WHERE StudentId = @StudentId AND Status = N'Active')
            THROW 51110, 'Öğrenci etkin ve yerleştirmeye uygun değil.', 1;
        IF EXISTS (SELECT 1 FROM yys.Placements WITH (UPDLOCK, HOLDLOCK) WHERE StudentId = @StudentId AND EndDate IS NULL)
            THROW 51111, 'Öğrencinin zaten etkin bir yatak ataması var.', 1;
        IF NOT EXISTS (
            SELECT 1
            FROM yys.Beds bed WITH (UPDLOCK, HOLDLOCK)
            JOIN yys.Rooms r ON r.RoomId = bed.RoomId
            WHERE bed.BedId = @BedId AND bed.Status = N'Available'
              AND r.IsActive = 1 AND r.MaintenanceStatus = N'Operational')
            THROW 51112, 'Yatak uygun veya kullanılabilir değil.', 1;
        IF EXISTS (SELECT 1 FROM yys.Placements WITH (UPDLOCK, HOLDLOCK) WHERE BedId = @BedId AND EndDate IS NULL)
            THROW 51113, 'Yatak başka bir öğrenciye atanmış.', 1;
        INSERT yys.Placements (StudentId, BedId, StartDate, AssignedByUserId)
        VALUES (@StudentId, @BedId, @StartDate, @AssignedByUserId);
        SET @PlacementId = CONVERT(BIGINT, SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_TransferStudent
    @StudentId INT,
    @DestinationBedId INT,
    @Reason NVARCHAR(300),
    @TransferredByUserId INT = NULL,
    @EffectiveDate DATE = NULL,
    @NewPlacementId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @EffectiveDate = COALESCE(@EffectiveDate, CONVERT(DATE, SYSUTCDATETIME()));
    DECLARE @OldPlacementId BIGINT, @OldBedId INT;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT @OldPlacementId = PlacementId, @OldBedId = BedId
        FROM yys.Placements WITH (UPDLOCK, HOLDLOCK)
        WHERE StudentId = @StudentId AND EndDate IS NULL;
        IF @OldPlacementId IS NULL THROW 51120, 'Öğrencinin etkin yatak ataması bulunamadı.', 1;
        IF @OldBedId = @DestinationBedId THROW 51121, 'Hedef yatak mevcut yatakla aynı.', 1;
        IF NOT EXISTS (SELECT 1 FROM yys.Students WITH (UPDLOCK, HOLDLOCK) WHERE StudentId = @StudentId AND Status = N'Active')
            THROW 51122, 'Öğrenci etkin durumda değil.', 1;
        IF NOT EXISTS (
            SELECT 1
            FROM yys.Beds bed WITH (UPDLOCK, HOLDLOCK)
            JOIN yys.Rooms r ON r.RoomId = bed.RoomId
            WHERE bed.BedId = @DestinationBedId AND bed.Status = N'Available'
              AND r.IsActive = 1 AND r.MaintenanceStatus = N'Operational')
            THROW 51123, 'Hedef yatak uygun veya kullanılabilir değil.', 1;
        IF EXISTS (SELECT 1 FROM yys.Placements WITH (UPDLOCK, HOLDLOCK) WHERE BedId = @DestinationBedId AND EndDate IS NULL)
            THROW 51124, 'Hedef yatak başka bir öğrenciye atanmış.', 1;
        UPDATE yys.Placements SET EndDate = @EffectiveDate, EndReason = @Reason
        WHERE PlacementId = @OldPlacementId;
        INSERT yys.Placements (StudentId, BedId, StartDate, AssignedByUserId)
        VALUES (@StudentId, @DestinationBedId, @EffectiveDate, @TransferredByUserId);
        SET @NewPlacementId = CONVERT(BIGINT, SCOPE_IDENTITY());
        INSERT yys.RoomTransfers (StudentId, FromPlacementId, ToPlacementId, Reason)
        VALUES (@StudentId, @OldPlacementId, @NewPlacementId, @Reason);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CreateStudentFee
    @StudentId INT,
    @FeeTypeId INT,
    @Description NVARCHAR(240),
    @Amount DECIMAL(12,2),
    @DueDate DATE,
    @CreatedByUserId INT = NULL,
    @PeriodStart DATE = NULL,
    @PeriodEnd DATE = NULL,
    @StudentFeeId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Amount <= 0 THROW 51130, 'Ücret tutarı sıfırdan büyük olmalıdır.', 1;
    IF NOT EXISTS (SELECT 1 FROM yys.Students WHERE StudentId = @StudentId)
        THROW 51131, 'Öğrenci bulunamadı.', 1;
    IF NOT EXISTS (SELECT 1 FROM yys.FeeTypes WHERE FeeTypeId = @FeeTypeId AND IsActive = 1)
        THROW 51132, 'Etkin ücret türü bulunamadı.', 1;
    INSERT yys.StudentFees (StudentId, FeeTypeId, Description, Amount, DueDate, CreatedByUserId, PeriodStart, PeriodEnd)
    VALUES (@StudentId, @FeeTypeId, @Description, @Amount, @DueDate, @CreatedByUserId, @PeriodStart, @PeriodEnd);
    SET @StudentFeeId = CONVERT(BIGINT, SCOPE_IDENTITY());
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_RecordPayment
    @StudentFeeId BIGINT,
    @Amount DECIMAL(12,2),
    @PaymentMethod NVARCHAR(24),
    @ReceiptNumber NVARCHAR(40),
    @RecordedByUserId INT = NULL,
    @Note NVARCHAR(240) = NULL,
    @PaymentId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Amount <= 0 THROW 51140, 'Ödeme tutarı sıfırdan büyük olmalıdır.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @FeeAmount DECIMAL(12,2), @Paid DECIMAL(12,2);
        SELECT @FeeAmount = Amount
        FROM yys.StudentFees WITH (UPDLOCK, HOLDLOCK)
        WHERE StudentFeeId = @StudentFeeId;
        IF @FeeAmount IS NULL THROW 51141, 'Öğrenci ücreti bulunamadı.', 1;
        SELECT @Paid = COALESCE(SUM(CASE WHEN PaymentKind = N'Payment' THEN Amount ELSE -Amount END), 0)
        FROM yys.Payments WITH (UPDLOCK, HOLDLOCK)
        WHERE StudentFeeId = @StudentFeeId;
        IF @Amount > @FeeAmount - @Paid THROW 51142, 'Ödeme kalan borç tutarını aşamaz.', 1;
        INSERT yys.Payments (StudentFeeId, Amount, PaymentKind, PaymentMethod, ReceiptNumber, RecordedByUserId, Note)
        VALUES (@StudentFeeId, @Amount, N'Payment', @PaymentMethod, @ReceiptNumber, @RecordedByUserId, @Note);
        SET @PaymentId = CONVERT(BIGINT, SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_ReversePayment
    @PaymentId BIGINT,
    @ReceiptNumber NVARCHAR(40),
    @Reason NVARCHAR(240),
    @RecordedByUserId INT = NULL,
    @ReversalId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @FeeId BIGINT, @Amount DECIMAL(12,2), @Kind NVARCHAR(12);
        SELECT @FeeId = StudentFeeId, @Amount = Amount, @Kind = PaymentKind
        FROM yys.Payments WITH (UPDLOCK, HOLDLOCK)
        WHERE PaymentId = @PaymentId;
        IF @FeeId IS NULL OR @Kind <> N'Payment' THROW 51150, 'Ters kayıt için geçerli ödeme bulunamadı.', 1;
        IF EXISTS (SELECT 1 FROM yys.Payments WITH (UPDLOCK, HOLDLOCK) WHERE ReversesPaymentId = @PaymentId)
            THROW 51151, 'Bu ödeme zaten ters kayıtla düzeltilmiş.', 1;
        INSERT yys.Payments (StudentFeeId, Amount, PaymentKind, PaymentMethod, ReceiptNumber,
                             ReversesPaymentId, RecordedByUserId, Note)
        VALUES (@FeeId, @Amount, N'Reversal', N'Other', @ReceiptNumber,
                @PaymentId, @RecordedByUserId, @Reason);
        SET @ReversalId = CONVERT(BIGINT, SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_RequestLeave
    @StudentId INT,
    @StartsAtUtc DATETIME2(0),
    @EndsAtUtc DATETIME2(0),
    @Reason NVARCHAR(500),
    @LeaveRequestId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @EndsAtUtc <= @StartsAtUtc THROW 51160, 'İzin bitişi başlangıçtan sonra olmalıdır.', 1;
    DECLARE @MaximumLeaveDays INT=TRY_CONVERT(INT,(SELECT SettingValue FROM yys.SystemSettings WHERE SettingKey=N'MaximumLeaveDays'));
    SET @MaximumLeaveDays=COALESCE(@MaximumLeaveDays,60);
    IF @EndsAtUtc>DATEADD(DAY,@MaximumLeaveDays,@StartsAtUtc)
        THROW 51166, 'İzin süresi sistemde tanımlanan üst sınırı aşıyor.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM yys.Students WITH (UPDLOCK, HOLDLOCK) WHERE StudentId = @StudentId AND Status = N'Active')
            THROW 51161, 'İzin yalnızca etkin öğrenci tarafından istenebilir.', 1;
        IF EXISTS (
            SELECT 1 FROM yys.LeaveRequests WITH (UPDLOCK, HOLDLOCK)
            WHERE StudentId = @StudentId AND Status IN (N'Pending', N'Approved')
              AND @StartsAtUtc < EndsAtUtc AND @EndsAtUtc > StartsAtUtc)
            THROW 51162, 'Bu tarih aralığı başka bir açık izinle çakışıyor.', 1;
        INSERT yys.LeaveRequests (StudentId, StartsAtUtc, EndsAtUtc, Reason)
        VALUES (@StudentId, @StartsAtUtc, @EndsAtUtc, @Reason);
        SET @LeaveRequestId = CONVERT(BIGINT, SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_ReviewLeave
    @LeaveRequestId BIGINT,
    @Decision NVARCHAR(16),
    @ReviewerUserId INT,
    @ReviewNote NVARCHAR(300) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Decision NOT IN (N'Approved', N'Rejected') THROW 51163, 'Karar Approved veya Rejected olmalıdır.', 1;
    UPDATE yys.LeaveRequests
    SET Status = @Decision, ReviewedByUserId = @ReviewerUserId,
        ReviewedAtUtc = SYSUTCDATETIME(), ReviewNote = @ReviewNote
    WHERE LeaveRequestId = @LeaveRequestId AND Status = N'Pending';
    IF @@ROWCOUNT <> 1 THROW 51164, 'Bekleyen izin kaydı bulunamadı.', 1;
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CancelLeave
    @LeaveRequestId BIGINT,
    @StudentId INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE yys.LeaveRequests SET Status = N'Cancelled'
    WHERE LeaveRequestId = @LeaveRequestId AND StudentId = @StudentId
      AND Status IN (N'Pending', N'Approved') AND StartsAtUtc > SYSUTCDATETIME();
    IF @@ROWCOUNT <> 1 THROW 51165, 'İzin iptal edilemiyor veya kayıt bu öğrenciye ait değil.', 1;
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_RecordEntryExit
    @StudentId INT,
    @EventType NVARCHAR(8),
    @RecordedByUserId INT,
    @Note NVARCHAR(240) = NULL,
    @OccurredAtUtc DATETIME2(0) = NULL,
    @AccessLogId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @OccurredAtUtc = COALESCE(@OccurredAtUtc, SYSUTCDATETIME());
    IF @EventType NOT IN (N'Entry', N'Exit') THROW 51170, 'Olay Entry veya Exit olmalıdır.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM yys.Students WITH (UPDLOCK, HOLDLOCK) WHERE StudentId = @StudentId)
            THROW 51171, 'Öğrenci bulunamadı.', 1;
        DECLARE @PreviousEvent NVARCHAR(8);
        SELECT TOP (1) @PreviousEvent = EventType
        FROM yys.AccessLogs WITH (UPDLOCK, HOLDLOCK)
        WHERE StudentId = @StudentId
        ORDER BY OccurredAtUtc DESC, AccessLogId DESC;
        IF @PreviousEvent = @EventType THROW 51172, 'Ardışık aynı giriş veya çıkış olayı kaydedilemez.', 1;
        INSERT yys.AccessLogs (StudentId, EventType, OccurredAtUtc, RecordedByUserId, Note)
        VALUES (@StudentId, @EventType, @OccurredAtUtc, @RecordedByUserId, @Note);
        SET @AccessLogId = CONVERT(BIGINT, SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_ProcessDeparture
    @StudentId INT,
    @DepartedAtUtc DATETIME2(0),
    @Reason NVARCHAR(300),
    @ProcessedByUserId INT,
    @DepartureId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM yys.Students WITH (UPDLOCK, HOLDLOCK) WHERE StudentId = @StudentId AND Status = N'Active')
            THROW 51180, 'Etkin öğrenci bulunamadı.', 1;
        IF EXISTS (SELECT 1 FROM yys.LeaveRequests WITH (UPDLOCK, HOLDLOCK)
                   WHERE StudentId = @StudentId AND Status = N'Pending')
            THROW 51181, 'Açık izin başvuruları ayrılmadan önce sonuçlandırılmalıdır.', 1;
        IF EXISTS (SELECT 1 FROM yys.LeaveRequests WITH (UPDLOCK, HOLDLOCK)
                   WHERE StudentId = @StudentId AND Status = N'Approved' AND EndsAtUtc > @DepartedAtUtc)
            THROW 51182, 'İleri tarihli onaylı izin kaydı ayrılmadan önce kapatılmalıdır.', 1;
        IF COALESCE((SELECT SettingValue FROM yys.SystemSettings WHERE SettingKey=N'DepartureRequiresClearance'),N'true') IN(N'true',N'True',N'1')
           AND EXISTS (SELECT 1 FROM yys.vw_StudentBalances
                       WHERE StudentId = @StudentId AND Balance > 0)
            THROW 51183, 'Ayrılma öncesinde tüm ücretler kapatılmalıdır.', 1;
        DECLARE @PlacementId BIGINT;
        SELECT @PlacementId = PlacementId
        FROM yys.Placements WITH (UPDLOCK, HOLDLOCK)
        WHERE StudentId = @StudentId AND EndDate IS NULL;
        IF @PlacementId IS NOT NULL
            UPDATE yys.Placements
            SET EndDate = CONVERT(DATE, @DepartedAtUtc), EndReason = @Reason
            WHERE PlacementId = @PlacementId;
        UPDATE yys.Students SET Status = N'Departed', UpdatedAtUtc = SYSUTCDATETIME()
        WHERE StudentId = @StudentId;
        INSERT yys.Departures (StudentId, PlacementId, DepartedAtUtc, Reason, ProcessedByUserId)
        VALUES (@StudentId, @PlacementId, @DepartedAtUtc, @Reason, @ProcessedByUserId);
        SET @DepartureId = CONVERT(BIGINT, SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_DeleteUnusedBed
    @BedId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM yys.Beds WITH (UPDLOCK, HOLDLOCK) WHERE BedId = @BedId)
            THROW 51190, 'Yatak bulunamadı.', 1;
        IF EXISTS (SELECT 1 FROM yys.Placements WHERE BedId = @BedId)
            THROW 51191, 'Atama geçmişi bulunan yatak silinemez.', 1;
        DELETE yys.Beds WHERE BedId = @BedId;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_GetOccupancyReport
    @DormitoryId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT DormitoryId, DormitoryName, BuildingId, BuildingName,
           SUM(OperationalBeds) AS OperationalBeds, SUM(OccupiedBeds) AS OccupiedBeds,
           SUM(AvailableBeds) AS AvailableBeds,
           CAST(100.0 * SUM(OccupiedBeds) / NULLIF(SUM(OperationalBeds), 0) AS DECIMAL(5,2)) AS OccupancyPercent
    FROM yys.vw_RoomOccupancy
    WHERE @DormitoryId IS NULL OR DormitoryId = @DormitoryId
    GROUP BY DormitoryId, DormitoryName, BuildingId, BuildingName
    ORDER BY DormitoryName, BuildingName;
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_GetFinancialReport
    @FromDate DATE,
    @ToDate DATE,
    @DormitoryId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @ToDate < @FromDate THROW 51200, 'Bitiş tarihi başlangıç tarihinden önce olamaz.', 1;
    IF @DormitoryId IS NULL
    BEGIN
        SELECT CONVERT(DATE, pay.PaidAtUtc) AS PaymentDate,
               SUM(CASE WHEN pay.PaymentKind = N'Payment' THEN pay.Amount ELSE -pay.Amount END) AS NetCollected,
               COUNT_BIG(CASE WHEN pay.PaymentKind = N'Payment' THEN 1 END) AS ReceiptCount
        FROM yys.Payments pay
        WHERE pay.PaidAtUtc >= @FromDate AND pay.PaidAtUtc < DATEADD(DAY, 1, @ToDate)
        GROUP BY CONVERT(DATE, pay.PaidAtUtc)
        ORDER BY PaymentDate;
        RETURN;
    END;
    SELECT CONVERT(DATE, pay.PaidAtUtc) AS PaymentDate,
           SUM(CASE WHEN pay.PaymentKind = N'Payment' THEN pay.Amount ELSE -pay.Amount END) AS NetCollected,
           COUNT_BIG(CASE WHEN pay.PaymentKind = N'Payment' THEN 1 END) AS ReceiptCount
    FROM yys.Payments pay
    JOIN yys.StudentFees sf ON sf.StudentFeeId = pay.StudentFeeId
    LEFT JOIN yys.Placements p ON p.StudentId = sf.StudentId AND p.EndDate IS NULL
    LEFT JOIN yys.Beds bed ON bed.BedId = p.BedId
    LEFT JOIN yys.Rooms r ON r.RoomId = bed.RoomId
    LEFT JOIN yys.Floors f ON f.FloorId = r.FloorId
    LEFT JOIN yys.Buildings b ON b.BuildingId = f.BuildingId
    WHERE pay.PaidAtUtc >= @FromDate AND pay.PaidAtUtc < DATEADD(DAY, 1, @ToDate)
      AND (@DormitoryId IS NULL OR b.DormitoryId = @DormitoryId)
    GROUP BY CONVERT(DATE, pay.PaidAtUtc)
    ORDER BY PaymentDate;
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_GetUserForLogin
    @UserName NVARCHAR(80)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UserId, u.UserName, u.PasswordHash, u.IsActive, u.LockoutUntilUtc,
           s.StudentId, r.Code AS RoleCode
    FROM yys.Users u
    LEFT JOIN yys.Students s ON s.UserId=u.UserId
    LEFT JOIN yys.UserRoles ur ON ur.UserId = u.UserId
    LEFT JOIN yys.Roles r ON r.RoleId = ur.RoleId
    WHERE u.UserName = @UserName
      AND (
          NOT EXISTS (
              SELECT 1
              FROM yys.UserRoles studentRole
              JOIN yys.Roles studentRoleType ON studentRoleType.RoleId=studentRole.RoleId
              WHERE studentRole.UserId=u.UserId AND studentRoleType.Code=N'Student'
          )
          OR EXISTS (
              SELECT 1 FROM yys.Students activeStudent
              WHERE activeStudent.UserId=u.UserId AND activeStudent.Status=N'Active'
          )
      );
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_RecordLoginFailure
    @UserId INT,
    @MaxFailures INT = 5,
    @LockoutMinutes INT = 15
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE yys.Users
    SET FailedLoginCount = FailedLoginCount + 1,
        LockoutUntilUtc = CASE WHEN FailedLoginCount + 1 >= @MaxFailures
                               THEN DATEADD(MINUTE, @LockoutMinutes, SYSUTCDATETIME())
                               ELSE LockoutUntilUtc END
    WHERE UserId = @UserId;
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_RecordLoginSuccess
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE yys.Users SET FailedLoginCount = 0, LockoutUntilUtc = NULL WHERE UserId = @UserId;
END;
GO

