USE YurtYonetimSistemi;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE yys.usp_BootstrapAdmin
    @UserName NVARCHAR(80),
    @Email NVARCHAR(254),
    @PasswordHash NVARCHAR(500)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @LockResult INT;
        EXEC @LockResult = sys.sp_getapplock @Resource=N'YYS.BootstrapAdmin',
            @LockMode=N'Exclusive', @LockOwner=N'Transaction', @LockTimeout=5000;
        IF @LockResult < 0 THROW 51210, 'Yönetici kurulumu için kilit alınamadı.', 1;
        IF EXISTS (SELECT 1 FROM yys.Users WITH (UPDLOCK, HOLDLOCK))
            THROW 51211, 'İlk yönetici hesabı daha önce oluşturulmuştur.', 1;
        DECLARE @RoleId INT = (SELECT RoleId FROM yys.Roles WHERE Code=N'SystemAdministrator');
        IF @RoleId IS NULL THROW 51212, 'SystemAdministrator rolü bulunamadı.', 1;
        INSERT yys.Users (UserName, Email, PasswordHash) VALUES (@UserName, @Email, @PasswordHash);
        DECLARE @UserId INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT yys.UserRoles (UserId, RoleId) VALUES (@UserId, @RoleId);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CreateUser
    @UserName NVARCHAR(80),
    @Email NVARCHAR(254),
    @PasswordHash NVARCHAR(500),
    @RoleCode NVARCHAR(40),
    @UserId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @RoleCode=N'Student' THROW 51219, 'Student role must be assigned through a linked student profile.', 1;
        DECLARE @RoleId INT = (SELECT RoleId FROM yys.Roles WHERE Code=@RoleCode);
        IF @RoleId IS NULL THROW 51220, 'Geçersiz rol seçildi.', 1;
        INSERT yys.Users (UserName, Email, PasswordHash) VALUES (@UserName, @Email, @PasswordHash);
        SET @UserId = CONVERT(INT, SCOPE_IDENTITY());
        INSERT yys.UserRoles (UserId, RoleId) VALUES (@UserId, @RoleId);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_SetUserStatus
    @UserId INT,
    @IsActive BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @IsActive=0 AND EXISTS (
            SELECT 1
            FROM yys.UserRoles ur JOIN yys.Roles r ON r.RoleId=ur.RoleId
            JOIN yys.Users u ON u.UserId=ur.UserId
            WHERE u.UserId=@UserId AND u.IsActive=1 AND r.Code=N'SystemAdministrator'
              AND (SELECT COUNT(*) FROM yys.Users u2 JOIN yys.UserRoles ur2 ON ur2.UserId=u2.UserId
                   JOIN yys.Roles r2 ON r2.RoleId=ur2.RoleId
                   WHERE u2.IsActive=1 AND r2.Code=N'SystemAdministrator') <= 1)
            THROW 51221, 'Son etkin sistem yöneticisi devre dışı bırakılamaz.', 1;
        UPDATE yys.Users SET IsActive=@IsActive WHERE UserId=@UserId;
        IF @@ROWCOUNT<>1 THROW 51222, 'Kullanıcı bulunamadı.', 1;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CreateStudentLogin
    @StudentId INT,
    @UserName NVARCHAR(80),
    @PasswordHash NVARCHAR(500)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @Email NVARCHAR(254), @RoleId INT, @UserId INT;
        SELECT @Email=Email
        FROM yys.Students WITH(UPDLOCK,HOLDLOCK)
        WHERE StudentId=@StudentId AND UserId IS NULL AND Status=N'Active';
        IF @Email IS NULL THROW 51226, 'Etkin ve hesabı bulunmayan öğrenci kaydı bulunamadı.', 1;
        SELECT @RoleId=RoleId FROM yys.Roles WHERE Code=N'Student';
        IF @RoleId IS NULL THROW 51227, 'Student rolü bulunamadı.', 1;
        INSERT yys.Users(UserName,Email,PasswordHash) VALUES(@UserName,@Email,@PasswordHash);
        SET @UserId=CONVERT(INT,SCOPE_IDENTITY());
        INSERT yys.UserRoles(UserId,RoleId) VALUES(@UserId,@RoleId);
        UPDATE yys.Students SET UserId=@UserId,UpdatedAtUtc=SYSUTCDATETIME()
        WHERE StudentId=@StudentId AND UserId IS NULL AND Status=N'Active';
        IF @@ROWCOUNT<>1 THROW 51228, 'Öğrenci hesabı eşzamanlı olarak oluşturuldu.', 1;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_SetStudentStatus
    @StudentId INT,
    @Status NVARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Status NOT IN(N'Active',N'Suspended',N'Inactive')
        THROW 51229, 'Durum Active, Suspended veya Inactive olmalıdır.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @CurrentStatus NVARCHAR(20);
        SELECT @CurrentStatus=Status FROM yys.Students WITH(UPDLOCK,HOLDLOCK) WHERE StudentId=@StudentId;
        IF @CurrentStatus IS NULL THROW 51233, 'Öğrenci bulunamadı.', 1;
        IF @CurrentStatus=N'Departed' THROW 51234, 'Ayrılan öğrencinin durumu değiştirilemez.', 1;
        IF @Status=N'Inactive' AND EXISTS(SELECT 1 FROM yys.Placements WHERE StudentId=@StudentId AND EndDate IS NULL)
            THROW 51235, 'Aktif yatak ataması bulunan öğrenci pasif yapılamaz. Ayrılış işlemini tamamlayın.', 1;
        UPDATE yys.Students SET Status=@Status,UpdatedAtUtc=SYSUTCDATETIME() WHERE StudentId=@StudentId;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_SetUserRole
    @UserId INT,
    @RoleCode NVARCHAR(40),
    @Assign BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @RoleCode=N'Student' THROW 51218, 'Student role must be managed through a linked student profile.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @RoleId INT=(SELECT RoleId FROM yys.Roles WHERE Code=@RoleCode);
        IF @RoleId IS NULL OR NOT EXISTS(SELECT 1 FROM yys.Users WHERE UserId=@UserId)
            THROW 51223, 'Kullanıcı veya rol bulunamadı.', 1;
        IF @Assign=1
        BEGIN
            IF NOT EXISTS(SELECT 1 FROM yys.UserRoles WHERE UserId=@UserId AND RoleId=@RoleId)
                INSERT yys.UserRoles(UserId,RoleId) VALUES(@UserId,@RoleId);
        END
        ELSE
        BEGIN
            IF @RoleCode=N'SystemAdministrator'
               AND EXISTS(SELECT 1 FROM yys.UserRoles WHERE UserId=@UserId AND RoleId=@RoleId)
               AND (SELECT COUNT(*) FROM yys.Users u JOIN yys.UserRoles ur ON ur.UserId=u.UserId
                    JOIN yys.Roles r ON r.RoleId=ur.RoleId
                    WHERE u.IsActive=1 AND r.Code=N'SystemAdministrator')<=1
                THROW 51224, 'Son etkin sistem yöneticisi rolü kaldırılamaz.', 1;
            DELETE yys.UserRoles WHERE UserId=@UserId AND RoleId=@RoleId;
        END
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_ChangePassword
    @UserId INT,
    @PasswordHash NVARCHAR(500)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE yys.Users SET PasswordHash=@PasswordHash, FailedLoginCount=0, LockoutUntilUtc=NULL
    WHERE UserId=@UserId AND IsActive=1;
    IF @@ROWCOUNT<>1 THROW 51225, 'Etkin kullanıcı bulunamadı.', 1;
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_UpdateStudent
    @StudentId INT,
    @FirstName NVARCHAR(80),
    @LastName NVARCHAR(80),
    @Email NVARCHAR(254),
    @UniversityId INT,
    @DepartmentId INT=NULL,
    @EnrollmentDate DATE,
    @Phone NVARCHAR(32)=NULL,
    @EmergencyContactName NVARCHAR(160)=NULL,
    @EmergencyContactPhone NVARCHAR(32)=NULL,
    @RowVersion VARBINARY(8),
    @DateOfBirth DATE=NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF NOT EXISTS(SELECT 1 FROM yys.Universities WHERE UniversityId=@UniversityId AND IsActive=1)
        THROW 51230, 'Etkin üniversite bulunamadı.', 1;
    IF @DepartmentId IS NOT NULL AND NOT EXISTS(
        SELECT 1 FROM yys.Departments WHERE DepartmentId=@DepartmentId AND UniversityId=@UniversityId AND IsActive=1)
        THROW 51231, 'Bölüm seçilen üniversiteye bağlı değil.', 1;
    IF @DateOfBirth > CONVERT(DATE, SYSUTCDATETIME())
        THROW 51233, 'Doğum tarihi bugünden ileri olamaz.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        UPDATE yys.Students
        SET FirstName=@FirstName,LastName=@LastName,Email=@Email,UniversityId=@UniversityId,
            DepartmentId=@DepartmentId,EnrollmentDate=@EnrollmentDate,Phone=@Phone,
            EmergencyContactName=@EmergencyContactName,EmergencyContactPhone=@EmergencyContactPhone,DateOfBirth=@DateOfBirth,
            UpdatedAtUtc=SYSUTCDATETIME()
        WHERE StudentId=@StudentId AND RowVersion=@RowVersion;
        IF @@ROWCOUNT<>1 THROW 51232, 'Öğrenci değişmiş veya bulunamıyor; listeyi yenileyip tekrar deneyin.', 1;
        UPDATE u SET Email=@Email
        FROM yys.Users u JOIN yys.Students s ON s.UserId=u.UserId
        WHERE s.StudentId=@StudentId;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_GetUserForLogin
    @UserName NVARCHAR(80)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UserId,u.UserName,u.PasswordHash,u.IsActive,u.LockoutUntilUtc,s.StudentId,r.Code AS RoleCode
    FROM yys.Users u
    LEFT JOIN yys.Students s ON s.UserId=u.UserId
    LEFT JOIN yys.UserRoles ur ON ur.UserId=u.UserId
    LEFT JOIN yys.Roles r ON r.RoleId=ur.RoleId
    WHERE u.UserName=@UserName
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
CREATE OR ALTER PROCEDURE yys.usp_CreateStudentFee
    @StudentId INT,
    @FeeTypeId INT,
    @Description NVARCHAR(240),
    @Amount DECIMAL(12,2),
    @DueDate DATE,
    @CreatedByUserId INT=NULL,
    @PeriodStart DATE=NULL,
    @PeriodEnd DATE=NULL,
    @StudentFeeId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Amount<=0 THROW 51240, 'Ücret tutarı sıfırdan büyük olmalıdır.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM yys.Students WITH(UPDLOCK,HOLDLOCK) WHERE StudentId=@StudentId AND Status=N'Active')
            THROW 51241, 'Yeni ücret yalnızca etkin öğrenciye eklenebilir.', 1;
        IF NOT EXISTS(SELECT 1 FROM yys.FeeTypes WHERE FeeTypeId=@FeeTypeId AND IsActive=1)
            THROW 51242, 'Etkin ücret türü bulunamadı.', 1;
        INSERT yys.StudentFees(StudentId,FeeTypeId,Description,Amount,DueDate,CreatedByUserId,PeriodStart,PeriodEnd)
        VALUES(@StudentId,@FeeTypeId,@Description,@Amount,@DueDate,@CreatedByUserId,@PeriodStart,@PeriodEnd);
        SET @StudentFeeId=CONVERT(BIGINT,SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_TransferStudent
    @StudentId INT,
    @DestinationBedId INT,
    @Reason NVARCHAR(300),
    @TransferredByUserId INT=NULL,
    @EffectiveDate DATE=NULL,
    @NewPlacementId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @EffectiveDate=COALESCE(@EffectiveDate,CONVERT(DATE,SYSUTCDATETIME()));
    DECLARE @OldPlacementId BIGINT,@OldBedId INT;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM yys.Students WITH(UPDLOCK,HOLDLOCK) WHERE StudentId=@StudentId AND Status=N'Active')
            THROW 51250, 'Öğrenci etkin durumda değil.', 1;
        SELECT @OldPlacementId=PlacementId,@OldBedId=BedId
        FROM yys.Placements WITH(UPDLOCK,HOLDLOCK)
        WHERE StudentId=@StudentId AND EndDate IS NULL;
        IF @OldPlacementId IS NULL THROW 51251, 'Öğrencinin etkin yatak ataması bulunamadı.', 1;
        IF @OldBedId=@DestinationBedId THROW 51252, 'Hedef yatak mevcut yatakla aynı.', 1;
        IF NOT EXISTS(
            SELECT 1 FROM yys.Beds bed WITH(UPDLOCK,HOLDLOCK)
            JOIN yys.Rooms r ON r.RoomId=bed.RoomId
            WHERE bed.BedId=@DestinationBedId AND bed.Status=N'Available'
              AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational')
            THROW 51253, 'Hedef yatak uygun veya kullanılabilir değil.', 1;
        IF EXISTS(SELECT 1 FROM yys.Placements WITH(UPDLOCK,HOLDLOCK) WHERE BedId=@DestinationBedId AND EndDate IS NULL)
            THROW 51254, 'Hedef yatak başka bir öğrenciye atanmış.', 1;
        UPDATE yys.Placements SET EndDate=@EffectiveDate,EndReason=@Reason WHERE PlacementId=@OldPlacementId;
        INSERT yys.Placements(StudentId,BedId,StartDate,AssignedByUserId)
        VALUES(@StudentId,@DestinationBedId,@EffectiveDate,@TransferredByUserId);
        SET @NewPlacementId=CONVERT(BIGINT,SCOPE_IDENTITY());
        INSERT yys.RoomTransfers(StudentId,FromPlacementId,ToPlacementId,Reason)
        VALUES(@StudentId,@OldPlacementId,@NewPlacementId,@Reason);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_RecordPayment
    @StudentFeeId BIGINT,
    @Amount DECIMAL(12,2),
    @PaymentMethod NVARCHAR(24),
    @ReceiptNumber NVARCHAR(40),
    @RecordedByUserId INT=NULL,
    @Note NVARCHAR(240)=NULL,
    @PaymentId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Amount<=0 THROW 51260, 'Ödeme tutarı sıfırdan büyük olmalıdır.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @StudentId INT,@FeeAmount DECIMAL(12,2),@Paid DECIMAL(12,2);
        SELECT @StudentId=StudentId FROM yys.StudentFees WHERE StudentFeeId=@StudentFeeId;
        IF @StudentId IS NULL THROW 51261, 'Öğrenci ücreti bulunamadı.', 1;
        IF NOT EXISTS(SELECT 1 FROM yys.Students WITH(UPDLOCK,HOLDLOCK) WHERE StudentId=@StudentId)
            THROW 51262, 'Öğrenci bulunamadı.', 1;
        SELECT @FeeAmount=Amount FROM yys.StudentFees WITH(UPDLOCK,HOLDLOCK)
        WHERE StudentFeeId=@StudentFeeId AND StudentId=@StudentId;
        IF @FeeAmount IS NULL THROW 51261, 'Öğrenci ücreti bulunamadı.', 1;
        SELECT @Paid=COALESCE(SUM(CASE WHEN PaymentKind=N'Payment' THEN Amount ELSE -Amount END),0)
        FROM yys.Payments WITH(UPDLOCK,HOLDLOCK) WHERE StudentFeeId=@StudentFeeId;
        IF @Amount>@FeeAmount-@Paid THROW 51263, 'Ödeme kalan borç tutarını aşamaz.', 1;
        INSERT yys.Payments(StudentFeeId,Amount,PaymentKind,PaymentMethod,ReceiptNumber,RecordedByUserId,Note)
        VALUES(@StudentFeeId,@Amount,N'Payment',@PaymentMethod,@ReceiptNumber,@RecordedByUserId,@Note);
        SET @PaymentId=CONVERT(BIGINT,SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_ReviewLeave
    @LeaveRequestId BIGINT,
    @Decision NVARCHAR(16),
    @ReviewerUserId INT,
    @ReviewNote NVARCHAR(300)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Decision NOT IN(N'Approved',N'Rejected') THROW 51270, 'Karar Approved veya Rejected olmalıdır.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @StudentId INT;
        SELECT @StudentId=StudentId FROM yys.LeaveRequests WHERE LeaveRequestId=@LeaveRequestId;
        IF @StudentId IS NULL THROW 51271, 'İzin kaydı bulunamadı.', 1;
        IF NOT EXISTS(SELECT 1 FROM yys.Students WITH(UPDLOCK,HOLDLOCK) WHERE StudentId=@StudentId)
            THROW 51272, 'Öğrenci bulunamadı.', 1;
        UPDATE yys.LeaveRequests
        SET Status=@Decision,ReviewedByUserId=@ReviewerUserId,ReviewedAtUtc=SYSUTCDATETIME(),ReviewNote=@ReviewNote
        WHERE LeaveRequestId=@LeaveRequestId AND Status=N'Pending';
        IF @@ROWCOUNT<>1 THROW 51273, 'Bekleyen izin kaydı bulunamadı.', 1;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CancelLeave
    @LeaveRequestId BIGINT,
    @StudentId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM yys.Students WITH(UPDLOCK,HOLDLOCK) WHERE StudentId=@StudentId AND Status=N'Active')
            THROW 51274, 'Öğrenci etkin durumda değil.', 1;
        UPDATE yys.LeaveRequests SET Status=N'Cancelled'
        WHERE LeaveRequestId=@LeaveRequestId AND StudentId=@StudentId
          AND Status IN(N'Pending',N'Approved') AND StartsAtUtc>SYSUTCDATETIME();
        IF @@ROWCOUNT<>1 THROW 51275, 'İzin iptal edilemiyor veya kayıt bu öğrenciye ait değil.', 1;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_RecordEntryExit
    @StudentId INT,
    @EventType NVARCHAR(8),
    @RecordedByUserId INT,
    @Note NVARCHAR(240)=NULL,
    @OccurredAtUtc DATETIME2(0)=NULL,
    @AccessLogId BIGINT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @OccurredAtUtc=COALESCE(@OccurredAtUtc,SYSUTCDATETIME());
    IF @EventType NOT IN(N'Entry',N'Exit') THROW 51280, 'Olay Entry veya Exit olmalıdır.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM yys.Students WITH(UPDLOCK,HOLDLOCK) WHERE StudentId=@StudentId)
            THROW 51281, 'Öğrenci bulunamadı.', 1;
        DECLARE @PreviousEvent NVARCHAR(8),@PreviousAt DATETIME2(0);
        SELECT TOP (1) @PreviousEvent=EventType,@PreviousAt=OccurredAtUtc
        FROM yys.AccessLogs WITH(UPDLOCK,HOLDLOCK)
        WHERE StudentId=@StudentId
        ORDER BY OccurredAtUtc DESC,AccessLogId DESC;
        IF @PreviousEvent=@EventType THROW 51282, 'Ardışık aynı giriş veya çıkış olayı kaydedilemez.', 1;
        IF @PreviousAt IS NOT NULL AND @OccurredAtUtc<@PreviousAt
            THROW 51283, 'Yeni hareket önceki hareketten eski olamaz.', 1;
        INSERT yys.AccessLogs(StudentId,EventType,OccurredAtUtc,RecordedByUserId,Note)
        VALUES(@StudentId,@EventType,@OccurredAtUtc,@RecordedByUserId,@Note);
        SET @AccessLogId=CONVERT(BIGINT,SCOPE_IDENTITY());
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CreateEmployee
    @EmployeeNumber NVARCHAR(24), @FirstName NVARCHAR(80), @LastName NVARCHAR(80),
    @Email NVARCHAR(254), @Phone NVARCHAR(32)=NULL, @PositionId INT, @HiredOn DATE,
    @DormitoryId INT, @AssignmentStartsOn DATE, @DutyDescription NVARCHAR(240),
    @EmployeeId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM yys.Positions WHERE PositionId=@PositionId AND IsActive=1)
            THROW 51290, 'Etkin personel pozisyonu bulunamadı.', 1;
        IF NOT EXISTS(SELECT 1 FROM yys.Dormitories WHERE DormitoryId=@DormitoryId AND IsActive=1)
            THROW 51291, 'Etkin yurt bulunamadı.', 1;
        INSERT yys.Employees(EmployeeNumber,FirstName,LastName,Email,Phone,PositionId,HiredOn)
        VALUES(@EmployeeNumber,@FirstName,@LastName,@Email,@Phone,@PositionId,@HiredOn);
        SET @EmployeeId=CONVERT(INT,SCOPE_IDENTITY());
        INSERT yys.EmployeeAssignments(EmployeeId,DormitoryId,StartsOn,DutyDescription)
        VALUES(@EmployeeId,@DormitoryId,@AssignmentStartsOn,@DutyDescription);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_UpdateEmployeeAssignment
    @EmployeeId INT, @DormitoryId INT, @StartsOn DATE, @DutyDescription NVARCHAR(240)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM yys.Employees WITH(UPDLOCK,HOLDLOCK) WHERE EmployeeId=@EmployeeId AND EmploymentStatus<>N'Inactive')
            THROW 51292, 'Etkin personel bulunamadı.', 1;
        IF NOT EXISTS(SELECT 1 FROM yys.Dormitories WHERE DormitoryId=@DormitoryId AND IsActive=1)
            THROW 51293, 'Etkin yurt bulunamadı.', 1;
        DECLARE @CurrentStart DATE;
        SELECT @CurrentStart=StartsOn FROM yys.EmployeeAssignments WITH(UPDLOCK,HOLDLOCK)
        WHERE EmployeeId=@EmployeeId AND EndsOn IS NULL;
        IF @CurrentStart IS NOT NULL AND @StartsOn<=@CurrentStart
            THROW 51294, 'Yeni görev başlangıcı mevcut görevden sonra olmalıdır.', 1;
        UPDATE yys.EmployeeAssignments SET EndsOn=DATEADD(DAY,-1,@StartsOn)
        WHERE EmployeeId=@EmployeeId AND EndsOn IS NULL;
        INSERT yys.EmployeeAssignments(EmployeeId,DormitoryId,StartsOn,DutyDescription)
        VALUES(@EmployeeId,@DormitoryId,@StartsOn,@DutyDescription);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_SetEmployeeStatus
    @EmployeeId INT, @EmploymentStatus NVARCHAR(16)
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmploymentStatus NOT IN(N'Active',N'Inactive',N'OnLeave')
        THROW 51295, 'Geçersiz personel durumu.', 1;
    UPDATE yys.Employees SET EmploymentStatus=@EmploymentStatus WHERE EmployeeId=@EmployeeId;
    IF @@ROWCOUNT<>1 THROW 51296, 'Personel bulunamadı.', 1;
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CreateDormitory
    @Name NVARCHAR(160),@Address NVARCHAR(300),@City NVARCHAR(80),@EntityId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    INSERT yys.Dormitories(Name,Address,City) VALUES(@Name,@Address,@City);
    SET @EntityId=CONVERT(INT,SCOPE_IDENTITY());
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CreateBuilding
    @DormitoryId INT,@Name NVARCHAR(100),@EntityId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS(SELECT 1 FROM yys.Dormitories WHERE DormitoryId=@DormitoryId AND IsActive=1)
        THROW 51300, 'Etkin yurt bulunamadı.', 1;
    INSERT yys.Buildings(DormitoryId,Name) VALUES(@DormitoryId,@Name);
    SET @EntityId=CONVERT(INT,SCOPE_IDENTITY());
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CreateFloor
    @BuildingId INT,@FloorNumber SMALLINT,@Name NVARCHAR(80)=NULL,@EntityId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF @FloorNumber<0 THROW 51301, 'Kat numarası sıfırdan küçük olamaz.', 1;
    IF NOT EXISTS(SELECT 1 FROM yys.Buildings WHERE BuildingId=@BuildingId AND IsActive=1)
        THROW 51302, 'Etkin bina bulunamadı.', 1;
    INSERT yys.Floors(BuildingId,FloorNumber,Name) VALUES(@BuildingId,@FloorNumber,@Name);
    SET @EntityId=CONVERT(INT,SCOPE_IDENTITY());
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_CreateRoom
    @FloorId INT,@RoomTypeId INT,@RoomNumber NVARCHAR(20),@BedCount INT,@EntityId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @BedCount NOT BETWEEN 1 AND 12 THROW 51303, 'Oda yatak sayısı 1 ile 12 arasında olmalıdır.', 1;
    IF NOT EXISTS(SELECT 1 FROM yys.Floors f JOIN yys.Buildings b ON b.BuildingId=f.BuildingId
                 WHERE f.FloorId=@FloorId AND f.IsActive=1 AND b.IsActive=1)
        THROW 51304, 'Etkin kat bulunamadı.', 1;
    IF NOT EXISTS(SELECT 1 FROM yys.RoomTypes WHERE RoomTypeId=@RoomTypeId AND IsActive=1)
        THROW 51305, 'Etkin oda türü bulunamadı.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        INSERT yys.Rooms(FloorId,RoomTypeId,RoomNumber) VALUES(@FloorId,@RoomTypeId,@RoomNumber);
        SET @EntityId=CONVERT(INT,SCOPE_IDENTITY());
        ;WITH BedNumbers AS (
            SELECT 1 AS BedNumber
            UNION ALL SELECT BedNumber+1 FROM BedNumbers WHERE BedNumber<@BedCount
        )
        INSERT yys.Beds(RoomId,BedLabel) SELECT @EntityId,CONVERT(NVARCHAR(20),BedNumber) FROM BedNumbers OPTION(MAXRECURSION 20);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_SetRoomOperationalState
    @RoomId INT,@MaintenanceStatus NVARCHAR(20),@IsActive BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @MaintenanceStatus NOT IN(N'Operational',N'Maintenance',N'OutOfService')
        THROW 51306, 'Geçersiz oda durumu.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM yys.Rooms WITH(UPDLOCK,HOLDLOCK) WHERE RoomId=@RoomId)
            THROW 51307, 'Oda bulunamadı.', 1;
        IF (@IsActive=0 OR @MaintenanceStatus<>N'Operational') AND EXISTS(
            SELECT 1 FROM yys.Beds bed JOIN yys.Placements p ON p.BedId=bed.BedId AND p.EndDate IS NULL
            WHERE bed.RoomId=@RoomId)
            THROW 51308, 'Öğrenci bulunan oda devre dışı bırakılamaz veya bakıma alınamaz.', 1;
        UPDATE yys.Rooms SET MaintenanceStatus=@MaintenanceStatus,IsActive=@IsActive WHERE RoomId=@RoomId;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_SetBedState
    @BedId INT,@Status NVARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Status NOT IN(N'Available',N'Maintenance',N'OutOfService')
        THROW 51309, 'Geçersiz yatak durumu.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM yys.Beds WITH(UPDLOCK,HOLDLOCK) WHERE BedId=@BedId)
            THROW 51310, 'Yatak bulunamadı.', 1;
        IF @Status<>N'Available' AND EXISTS(SELECT 1 FROM yys.Placements WHERE BedId=@BedId AND EndDate IS NULL)
            THROW 51311, 'Öğrenci atanmış yatak bakım veya hizmet dışı durumuna alınamaz.', 1;
        UPDATE yys.Beds SET Status=@Status WHERE BedId=@BedId;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
CREATE OR ALTER PROCEDURE yys.usp_SetSystemSetting
    @SettingKey NVARCHAR(100),@SettingValue NVARCHAR(1000),@UpdatedByUserId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @SettingKey NOT IN(N'AdmissionsOpen',N'MaximumLeaveDays',N'DepartureRequiresClearance')
        THROW 51320, 'Bu sistem ayarı düzenlenemez.', 1;
    IF @SettingKey IN(N'AdmissionsOpen',N'DepartureRequiresClearance')
       AND @SettingValue NOT IN(N'true',N'false')
        THROW 51321, 'Bu ayar için true veya false değeri kullanılmalıdır.', 1;
    IF @SettingKey=N'MaximumLeaveDays'
       AND (TRY_CONVERT(INT,@SettingValue) IS NULL OR TRY_CONVERT(INT,@SettingValue) NOT BETWEEN 1 AND 120)
        THROW 51322, 'Maksimum izin süresi 1 ile 120 gün arasında olmalıdır.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        UPDATE yys.SystemSettings WITH(UPDLOCK,HOLDLOCK)
        SET SettingValue=@SettingValue,UpdatedAtUtc=SYSUTCDATETIME(),UpdatedByUserId=@UpdatedByUserId
        WHERE SettingKey=@SettingKey;
        IF @@ROWCOUNT=0
            INSERT yys.SystemSettings(SettingKey,SettingValue,UpdatedByUserId)
            VALUES(@SettingKey,@SettingValue,@UpdatedByUserId);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

