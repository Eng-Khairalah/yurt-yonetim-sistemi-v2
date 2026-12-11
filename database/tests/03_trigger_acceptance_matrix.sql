-- Phase 3 direct SQL acceptance matrix for every installed user-table trigger.
-- Run only against an isolated YYS database with one active SystemAdministrator.
-- All fixtures are transaction-scoped and rolled back; no seeded/user records are changed.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
SET XACT_ABORT OFF;

DECLARE @Token NVARCHAR(8) = RIGHT(CONVERT(NVARCHAR(36), NEWID()), 8);
DECLARE @ActorUserId INT, @UniversityId INT, @DepartmentId INT, @RoomTypeId INT,
        @PositionId INT, @RoleId INT, @FeeTypeId INT;
SELECT TOP (1) @ActorUserId=u.UserId
FROM yys.Users u JOIN yys.UserRoles ur ON ur.UserId=u.UserId
JOIN yys.Roles r ON r.RoleId=ur.RoleId
WHERE u.IsActive=1 AND r.Code=N'SystemAdministrator' ORDER BY u.UserId;
SELECT TOP (1) @UniversityId=UniversityId FROM yys.Universities WHERE IsActive=1 ORDER BY UniversityId;
SELECT TOP (1) @DepartmentId=DepartmentId FROM yys.Departments WHERE UniversityId=@UniversityId AND IsActive=1 ORDER BY DepartmentId;
SELECT TOP (1) @RoomTypeId=RoomTypeId FROM yys.RoomTypes WHERE IsActive=1 ORDER BY RoomTypeId;
SELECT TOP (1) @PositionId=PositionId FROM yys.Positions WHERE IsActive=1 ORDER BY PositionId;
SELECT TOP (1) @RoleId=RoleId FROM yys.Roles WHERE Code=N'DormitoryStaff';
SELECT TOP (1) @FeeTypeId=FeeTypeId FROM yys.FeeTypes WHERE IsActive=1 ORDER BY FeeTypeId;
IF @ActorUserId IS NULL OR @UniversityId IS NULL OR @RoomTypeId IS NULL OR @PositionId IS NULL OR @RoleId IS NULL OR @FeeTypeId IS NULL
    THROW 51900, 'Required seeded lookup or active administrator is missing.', 1;

DECLARE @Targets TABLE(EntityName NVARCHAR(128) PRIMARY KEY, ExpectedRows BIGINT NOT NULL);
INSERT @Targets VALUES
(N'AccessLogs',2),(N'Beds',4),(N'Buildings',2),(N'Departures',2),(N'Dormitories',2),
(N'EmployeeAssignments',2),(N'Employees',2),(N'Floors',2),(N'LeaveRequests',2),
(N'Placements',2),(N'Rooms',2),(N'StudentFees',2),(N'Students',2),
(N'SystemSettings',2),(N'UserRoles',2),(N'Users',2);
DECLARE @Actions TABLE(ActionName NVARCHAR(12) PRIMARY KEY);
INSERT @Actions VALUES (N'INSERT'),(N'UPDATE'),(N'DELETE');
DECLARE @Baseline TABLE(EntityName NVARCHAR(128), ActionName NVARCHAR(12), ExpectedRows BIGINT, BaselineRows BIGINT);
INSERT @Baseline(EntityName,ActionName,ExpectedRows,BaselineRows)
SELECT t.EntityName,a.ActionName,t.ExpectedRows,
       (SELECT COUNT_BIG(*) FROM yys.AuditLogs l WHERE l.EntityName=t.EntityName AND l.Action=a.ActionName)
FROM @Targets t CROSS JOIN @Actions a;

BEGIN TRANSACTION;

-- Direct invalid foreign-key and CHECK inputs must leave no student or audit row.
DECLARE @BeforeStudents BIGINT=(SELECT COUNT_BIG(*) FROM yys.Students);
BEGIN TRY
    INSERT yys.Students(StudentNumber,FirstName,LastName,Email,UniversityId,DepartmentId,EnrollmentDate)
    VALUES(CONCAT(N'TRG-',@Token,N'-FK'),N'Trigger',N'FK',CONCAT(N'trg-',@Token,N'-fk@example.test'),-2147483647,NULL,CONVERT(DATE,SYSUTCDATETIME()));
    THROW 51901, 'Expected the invalid student university foreign key to fail.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>547 THROW;
END CATCH;
BEGIN TRY
    INSERT yys.Students(StudentNumber,FirstName,LastName,Email,UniversityId,DepartmentId,EnrollmentDate,Status)
    VALUES(CONCAT(N'TRG-',@Token,N'-CK'),N'Trigger',N'CHECK',CONCAT(N'trg-',@Token,N'-ck@example.test'),@UniversityId,@DepartmentId,CONVERT(DATE,SYSUTCDATETIME()),N'Invalid');
    THROW 51902, 'Expected the invalid student status CHECK to fail.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()<>547 THROW;
END CATCH;
IF (SELECT COUNT_BIG(*) FROM yys.Students)<>@BeforeStudents
    THROW 51903, 'Rejected student inserts changed database state.', 1;

-- Two test accounts and role links.
INSERT yys.Users(UserName,Email,PasswordHash)
VALUES(CONCAT(N'trg-',@Token,N'-1'),CONCAT(N'trg-',@Token,N'-1@example.test'),N'test-only-hash'),
      (CONCAT(N'trg-',@Token,N'-2'),CONCAT(N'trg-',@Token,N'-2@example.test'),N'test-only-hash');
DECLARE @User1 INT=(SELECT UserId FROM yys.Users WHERE UserName=CONCAT(N'trg-',@Token,N'-1'));
DECLARE @User2 INT=(SELECT UserId FROM yys.Users WHERE UserName=CONCAT(N'trg-',@Token,N'-2'));
INSERT yys.UserRoles(UserId,RoleId) VALUES(@User1,@RoleId),(@User2,@RoleId);

-- Two test students.
INSERT yys.Students(StudentNumber,FirstName,LastName,Email,UniversityId,DepartmentId,EnrollmentDate)
VALUES(CONCAT(N'TRG-',@Token,N'-1'),N'Trigger',N'One',CONCAT(N'trg-',@Token,N'-s1@example.test'),@UniversityId,@DepartmentId,CONVERT(DATE,SYSUTCDATETIME())),
      (CONCAT(N'TRG-',@Token,N'-2'),N'Trigger',N'Two',CONCAT(N'trg-',@Token,N'-s2@example.test'),@UniversityId,@DepartmentId,CONVERT(DATE,SYSUTCDATETIME()));
DECLARE @Student1 INT=(SELECT StudentId FROM yys.Students WHERE StudentNumber=CONCAT(N'TRG-',@Token,N'-1'));
DECLARE @Student2 INT=(SELECT StudentId FROM yys.Students WHERE StudentNumber=CONCAT(N'TRG-',@Token,N'-2'));

-- Two separate branches of the dormitory hierarchy and four beds.
INSERT yys.Dormitories(Name,Address,City)
VALUES(CONCAT(N'TRG Dorm ',@Token,N' 1'),N'Test address',N'Ankara'),
      (CONCAT(N'TRG Dorm ',@Token,N' 2'),N'Test address',N'Izmir');
DECLARE @Dorm1 INT=(SELECT DormitoryId FROM yys.Dormitories WHERE Name=CONCAT(N'TRG Dorm ',@Token,N' 1'));
DECLARE @Dorm2 INT=(SELECT DormitoryId FROM yys.Dormitories WHERE Name=CONCAT(N'TRG Dorm ',@Token,N' 2'));
INSERT yys.Buildings(DormitoryId,Name)
VALUES(@Dorm1,CONCAT(N'TRG Building ',@Token,N' 1')),
      (@Dorm2,CONCAT(N'TRG Building ',@Token,N' 2'));
DECLARE @Building1 INT=(SELECT BuildingId FROM yys.Buildings WHERE DormitoryId=@Dorm1);
DECLARE @Building2 INT=(SELECT BuildingId FROM yys.Buildings WHERE DormitoryId=@Dorm2);
INSERT yys.Floors(BuildingId,FloorNumber,Name)
VALUES(@Building1,0,N'Test floor 1'),(@Building2,0,N'Test floor 2');
DECLARE @Floor1 INT=(SELECT FloorId FROM yys.Floors WHERE BuildingId=@Building1);
DECLARE @Floor2 INT=(SELECT FloorId FROM yys.Floors WHERE BuildingId=@Building2);
INSERT yys.Rooms(FloorId,RoomTypeId,RoomNumber)
VALUES(@Floor1,@RoomTypeId,CONCAT(N'TRG-',@Token,N'-R1')),
      (@Floor2,@RoomTypeId,CONCAT(N'TRG-',@Token,N'-R2'));
DECLARE @Room1 INT=(SELECT RoomId FROM yys.Rooms WHERE FloorId=@Floor1);
DECLARE @Room2 INT=(SELECT RoomId FROM yys.Rooms WHERE FloorId=@Floor2);
INSERT yys.Beds(RoomId,BedLabel)
VALUES(@Room1,N'1'),(@Room1,N'2'),(@Room2,N'1'),(@Room2,N'2');
DECLARE @Bed1 INT=(SELECT BedId FROM yys.Beds WHERE RoomId=@Room1 AND BedLabel=N'1');
DECLARE @Bed2 INT=(SELECT BedId FROM yys.Beds WHERE RoomId=@Room1 AND BedLabel=N'2');
DECLARE @Bed3 INT=(SELECT BedId FROM yys.Beds WHERE RoomId=@Room2 AND BedLabel=N'1');
DECLARE @Bed4 INT=(SELECT BedId FROM yys.Beds WHERE RoomId=@Room2 AND BedLabel=N'2');

-- Employees and assignments.
INSERT yys.Employees(EmployeeNumber,FirstName,LastName,Email,PositionId,HiredOn)
VALUES(CONCAT(N'TRG-',@Token,N'-E1'),N'Test',N'Employee1',CONCAT(N'trg-',@Token,N'-e1@example.test'),@PositionId,CONVERT(DATE,SYSUTCDATETIME())),
      (CONCAT(N'TRG-',@Token,N'-E2'),N'Test',N'Employee2',CONCAT(N'trg-',@Token,N'-e2@example.test'),@PositionId,CONVERT(DATE,SYSUTCDATETIME()));
DECLARE @Employee1 INT=(SELECT EmployeeId FROM yys.Employees WHERE EmployeeNumber=CONCAT(N'TRG-',@Token,N'-E1'));
DECLARE @Employee2 INT=(SELECT EmployeeId FROM yys.Employees WHERE EmployeeNumber=CONCAT(N'TRG-',@Token,N'-E2'));
INSERT yys.EmployeeAssignments(EmployeeId,DormitoryId,StartsOn,DutyDescription)
VALUES(@Employee1,@Dorm1,CONVERT(DATE,SYSUTCDATETIME()),N'Test assignment 1'),
      (@Employee2,@Dorm2,CONVERT(DATE,SYSUTCDATETIME()),N'Test assignment 2');

-- Placements, departures, balances, leaves, and access movement.
INSERT yys.Placements(StudentId,BedId,StartDate,AssignedByUserId)
VALUES(@Student1,@Bed1,CONVERT(DATE,SYSUTCDATETIME()),@ActorUserId),
      (@Student2,@Bed3,CONVERT(DATE,SYSUTCDATETIME()),@ActorUserId);
DECLARE @Placement1 BIGINT=(SELECT PlacementId FROM yys.Placements WHERE StudentId=@Student1);
DECLARE @Placement2 BIGINT=(SELECT PlacementId FROM yys.Placements WHERE StudentId=@Student2);
INSERT yys.Departures(StudentId,PlacementId,DepartedAtUtc,Reason,ProcessedByUserId)
VALUES(@Student1,@Placement1,SYSUTCDATETIME(),N'Test departure 1',@ActorUserId),
      (@Student2,@Placement2,SYSUTCDATETIME(),N'Test departure 2',@ActorUserId);
INSERT yys.StudentFees(StudentId,FeeTypeId,Description,Amount,DueDate,CreatedByUserId)
VALUES(@Student1,@FeeTypeId,CONCAT(N'TRG fee ',@Token,N' 1'),10.00,CONVERT(DATE,SYSUTCDATETIME()),@ActorUserId),
      (@Student2,@FeeTypeId,CONCAT(N'TRG fee ',@Token,N' 2'),10.00,CONVERT(DATE,SYSUTCDATETIME()),@ActorUserId);
INSERT yys.LeaveRequests(StudentId,StartsAtUtc,EndsAtUtc,Reason)
VALUES(@Student1,DATEADD(DAY,30,SYSUTCDATETIME()),DATEADD(DAY,31,SYSUTCDATETIME()),N'Test leave 1'),
      (@Student2,DATEADD(DAY,32,SYSUTCDATETIME()),DATEADD(DAY,33,SYSUTCDATETIME()),N'Test leave 2');
INSERT yys.AccessLogs(StudentId,EventType,RecordedByUserId,Note)
VALUES(@Student1,N'Entry',@ActorUserId,N'Test movement 1'),
      (@Student2,N'Exit',@ActorUserId,N'Test movement 2');
INSERT yys.SystemSettings(SettingKey,SettingValue,UpdatedByUserId)
VALUES(CONCAT(N'Phase3Acceptance.',@Token,N'.1'),N'test',@ActorUserId),
      (CONCAT(N'Phase3Acceptance.',@Token,N'.2'),N'test',@ActorUserId);

-- Direct multi-row UPDATE against each of the 16 audit-triggered tables.
UPDATE yys.AccessLogs SET Note=Note WHERE StudentId IN(@Student1,@Student2);
UPDATE yys.Beds SET Status=Status WHERE BedId IN(@Bed1,@Bed2,@Bed3,@Bed4);
UPDATE yys.Buildings SET IsActive=IsActive WHERE BuildingId IN(@Building1,@Building2);
UPDATE yys.Departures SET Reason=Reason WHERE StudentId IN(@Student1,@Student2);
UPDATE yys.Dormitories SET City=City WHERE DormitoryId IN(@Dorm1,@Dorm2);
UPDATE yys.EmployeeAssignments SET DutyDescription=DutyDescription WHERE EmployeeId IN(@Employee1,@Employee2);
UPDATE yys.Employees SET EmploymentStatus=EmploymentStatus WHERE EmployeeId IN(@Employee1,@Employee2);
UPDATE yys.Floors SET IsActive=IsActive WHERE FloorId IN(@Floor1,@Floor2);
UPDATE yys.LeaveRequests SET Reason=Reason WHERE StudentId IN(@Student1,@Student2);
UPDATE yys.Placements SET EndReason=EndReason WHERE StudentId IN(@Student1,@Student2);
UPDATE yys.Rooms SET MaintenanceStatus=MaintenanceStatus WHERE RoomId IN(@Room1,@Room2);
UPDATE yys.StudentFees SET Amount=Amount WHERE StudentId IN(@Student1,@Student2);
UPDATE yys.Students SET LastName=LastName WHERE StudentId IN(@Student1,@Student2);
UPDATE yys.SystemSettings SET SettingValue=SettingValue WHERE SettingKey LIKE CONCAT(N'Phase3Acceptance.',@Token,N'.%');
UPDATE yys.UserRoles SET AssignedAtUtc=AssignedAtUtc WHERE UserId IN(@User1,@User2);
UPDATE yys.Users SET IsActive=IsActive WHERE UserId IN(@User1,@User2);

-- Delete the test graph in FK order; Beds DELETE is now permitted because all placement history was removed.
DELETE yys.AccessLogs WHERE StudentId IN(@Student1,@Student2);
DELETE yys.Departures WHERE StudentId IN(@Student1,@Student2);
DELETE yys.EmployeeAssignments WHERE EmployeeId IN(@Employee1,@Employee2);
DELETE yys.LeaveRequests WHERE StudentId IN(@Student1,@Student2);
DELETE yys.StudentFees WHERE StudentId IN(@Student1,@Student2);
DELETE yys.Placements WHERE StudentId IN(@Student1,@Student2);
DELETE yys.Beds WHERE RoomId IN(@Room1,@Room2);
DELETE yys.Rooms WHERE RoomId IN(@Room1,@Room2);
DELETE yys.Floors WHERE FloorId IN(@Floor1,@Floor2);
DELETE yys.Buildings WHERE BuildingId IN(@Building1,@Building2);
DELETE yys.Dormitories WHERE DormitoryId IN(@Dorm1,@Dorm2);
DELETE yys.Employees WHERE EmployeeId IN(@Employee1,@Employee2);
DELETE yys.Students WHERE StudentId IN(@Student1,@Student2);
DELETE yys.UserRoles WHERE UserId IN(@User1,@User2);
DELETE yys.Users WHERE UserId IN(@User1,@User2);
DELETE yys.SystemSettings WHERE SettingKey LIKE CONCAT(N'Phase3Acceptance.',@Token,N'.%');

IF EXISTS
(
    SELECT 1
    FROM @Baseline b
    WHERE (SELECT COUNT_BIG(*) FROM yys.AuditLogs a WHERE a.EntityName=b.EntityName AND a.Action=b.ActionName)
          - b.BaselineRows <> b.ExpectedRows
)
BEGIN
    SELECT b.EntityName,b.ActionName,b.ExpectedRows,
           (SELECT COUNT_BIG(*) FROM yys.AuditLogs a WHERE a.EntityName=b.EntityName AND a.Action=b.ActionName)-b.BaselineRows AS ActualRows
    FROM @Baseline b
    WHERE (SELECT COUNT_BIG(*) FROM yys.AuditLogs a WHERE a.EntityName=b.EntityName AND a.Action=b.ActionName)-b.BaselineRows<>b.ExpectedRows
    ORDER BY b.EntityName,b.ActionName;
    THROW 51907, 'One or more audit triggers failed a multi-row INSERT, UPDATE, or DELETE assertion.', 1;
END;
IF EXISTS(SELECT 1 FROM yys.Students WHERE StudentId IN(@Student1,@Student2))
    THROW 51908, 'Trigger fixture cleanup did not remove the temporary students.', 1;

ROLLBACK TRANSACTION;
PRINT 'PASS: 16 audit IUD triggers; multi-row INSERT/UPDATE/DELETE and audit counts verified; FK/CHECK rejections verified; all fixtures rolled back.';
GO

-- Direct INSERT into Payments is allowed and audited; UPDATE and DELETE are rejected.
DECLARE @PaymentToken NVARCHAR(8)=RIGHT(CONVERT(NVARCHAR(36),NEWID()),8);
DECLARE @TestStudentId INT=(SELECT TOP(1) StudentId FROM yys.Students WHERE Status=N'Active' ORDER BY StudentId);
DECLARE @TestFeeTypeId INT=(SELECT TOP(1) FeeTypeId FROM yys.FeeTypes WHERE IsActive=1 ORDER BY FeeTypeId);
IF @TestStudentId IS NULL OR @TestFeeTypeId IS NULL THROW 51920, 'Payment fixture lookup is missing.', 1;
DECLARE @InsertAuditBefore BIGINT=(SELECT COUNT_BIG(*) FROM yys.AuditLogs WHERE EntityName=N'Payments' AND Action=N'INSERT');
BEGIN TRANSACTION;
DECLARE @TestFeeId BIGINT;
INSERT yys.StudentFees(StudentId,FeeTypeId,Description,Amount,DueDate)
VALUES(@TestStudentId,@TestFeeTypeId,CONCAT(N'TRG payment ',@PaymentToken),10.00,CONVERT(DATE,SYSUTCDATETIME()));
SET @TestFeeId=SCOPE_IDENTITY();
INSERT yys.Payments(StudentFeeId,Amount,PaymentMethod,ReceiptNumber,Note)
VALUES(@TestFeeId,1.00,N'Cash',CONCAT(N'TRG-',@PaymentToken,N'-I1'),N'insert test'),
      (@TestFeeId,1.00,N'Cash',CONCAT(N'TRG-',@PaymentToken,N'-I2'),N'insert test');
IF (SELECT COUNT_BIG(*) FROM yys.AuditLogs WHERE EntityName=N'Payments' AND Action=N'INSERT')<>@InsertAuditBefore+2
    THROW 51921, 'Multi-row Payments INSERT audit assertion failed.', 1;
ROLLBACK TRANSACTION;
PRINT 'PASS: Payments multi-row INSERT audited; insert fixtures rolled back.';
GO

DECLARE @UpdatePaymentId BIGINT=(SELECT TOP(1) PaymentId FROM yys.Payments WHERE PaymentKind=N'Payment' ORDER BY PaymentId);
DECLARE @UpdateOriginalNote NVARCHAR(240),@UpdateAuditBefore BIGINT,@UpdateRejected BIT=0;
IF @UpdatePaymentId IS NULL THROW 51922, 'Seed payment required for immutable UPDATE test is missing.', 1;
SELECT @UpdateOriginalNote=Note FROM yys.Payments WHERE PaymentId=@UpdatePaymentId;
SET @UpdateAuditBefore=(SELECT COUNT_BIG(*) FROM yys.AuditLogs WHERE EntityName=N'Payments' AND Action=N'UPDATE');
BEGIN TRANSACTION;
BEGIN TRY
    UPDATE yys.Payments SET Note=CONCAT(COALESCE(Note,N''),N' changed') WHERE PaymentId=@UpdatePaymentId;
    THROW 51923, 'Expected Payments UPDATE to be rejected.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()=51011 SET @UpdateRejected=1;
    ELSE BEGIN IF XACT_STATE()<>0 ROLLBACK TRANSACTION; THROW; END
END CATCH;
IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
IF @UpdateRejected=0 OR NOT EXISTS
(
    SELECT 1 FROM yys.Payments WHERE PaymentId=@UpdatePaymentId
      AND ((Note=@UpdateOriginalNote) OR (Note IS NULL AND @UpdateOriginalNote IS NULL))
)
    THROW 51924, 'Payment UPDATE rejection did not preserve the committed ledger row.', 1;
IF (SELECT COUNT_BIG(*) FROM yys.AuditLogs WHERE EntityName=N'Payments' AND Action=N'UPDATE')<>@UpdateAuditBefore
    THROW 51925, 'Rejected payment UPDATE wrote audit history.', 1;
PRINT 'PASS: Payments UPDATE rejected with 51011; committed ledger value and audit state preserved.';
GO

DECLARE @DeletePaymentId BIGINT=(SELECT TOP(1) PaymentId FROM yys.Payments WHERE PaymentKind=N'Payment' ORDER BY PaymentId);
DECLARE @DeleteRowsBefore BIGINT,@DeleteAuditBefore BIGINT,@DeleteRejected BIT=0;
IF @DeletePaymentId IS NULL THROW 51926, 'Seed payment required for immutable DELETE test is missing.', 1;
SET @DeleteRowsBefore=(SELECT COUNT_BIG(*) FROM yys.Payments);
SET @DeleteAuditBefore=(SELECT COUNT_BIG(*) FROM yys.AuditLogs WHERE EntityName=N'Payments' AND Action=N'DELETE');
BEGIN TRANSACTION;
BEGIN TRY
    DELETE yys.Payments WHERE PaymentId=@DeletePaymentId;
    THROW 51927, 'Expected Payments DELETE to be rejected.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()=51011 SET @DeleteRejected=1;
    ELSE BEGIN IF XACT_STATE()<>0 ROLLBACK TRANSACTION; THROW; END
END CATCH;
IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
IF @DeleteRejected=0 OR NOT EXISTS(SELECT 1 FROM yys.Payments WHERE PaymentId=@DeletePaymentId)
   OR (SELECT COUNT_BIG(*) FROM yys.Payments)<>@DeleteRowsBefore
    THROW 51928, 'Payment DELETE rejection did not preserve the committed ledger row.', 1;
IF (SELECT COUNT_BIG(*) FROM yys.AuditLogs WHERE EntityName=N'Payments' AND Action=N'DELETE')<>@DeleteAuditBefore
    THROW 51929, 'Rejected payment DELETE wrote audit history.', 1;
PRINT 'PASS: Payments DELETE rejected with 51011; committed ledger row and audit state preserved.';
GO

-- Attempt to delete a committed seed bed with placement history. The transaction is rolled back.
DECLARE @HistoricalBedId INT=(SELECT TOP(1) p.BedId FROM yys.Placements p ORDER BY p.PlacementId);
DECLARE @HistoricalPlacementId BIGINT=(SELECT TOP(1) p.PlacementId FROM yys.Placements p WHERE p.BedId=@HistoricalBedId ORDER BY p.PlacementId);
DECLARE @BedDeleteBefore BIGINT=(SELECT COUNT_BIG(*) FROM yys.AuditLogs WHERE EntityName=N'Beds' AND Action=N'DELETE');
DECLARE @HistoricalDeleteRejected BIT=0;
IF @HistoricalBedId IS NULL OR @HistoricalPlacementId IS NULL THROW 51926, 'Seed bed with placement history is missing.', 1;
BEGIN TRANSACTION;
BEGIN TRY
    DELETE yys.Beds WHERE BedId=@HistoricalBedId;
    THROW 51927, 'Expected historical Bed DELETE to be rejected.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER()=51010 SET @HistoricalDeleteRejected=1;
    ELSE BEGIN IF XACT_STATE()<>0 ROLLBACK TRANSACTION; THROW; END
END CATCH;
IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
IF @HistoricalDeleteRejected=0 OR NOT EXISTS(SELECT 1 FROM yys.Beds WHERE BedId=@HistoricalBedId)
   OR NOT EXISTS(SELECT 1 FROM yys.Placements WHERE PlacementId=@HistoricalPlacementId)
   OR (SELECT COUNT_BIG(*) FROM yys.AuditLogs WHERE EntityName=N'Beds' AND Action=N'DELETE')<>@BedDeleteBefore
    THROW 51928, 'Historical Bed DELETE did not preserve committed bed, placement, and audit state.', 1;
PRINT 'PASS: historical seed Beds DELETE rejected with 51010; committed bed, placement, and audit state preserved.';
GO
