USE YurtYonetimSistemi;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER yys.trg_Students_Audit_IUD
ON yys.Students
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT = TRY_CONVERT(INT, SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs (ActorUserId, Action, EntityName, EntityKey, Summary)
    SELECT @ActorUserId,
           CASE WHEN d.StudentId IS NULL THEN N'INSERT'
                WHEN i.StudentId IS NULL THEN N'DELETE'
                ELSE N'UPDATE' END,
           N'Students',
           CONVERT(NVARCHAR(128), COALESCE(i.StudentId, d.StudentId)),
           N'Student record changed'
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.StudentId = i.StudentId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Users_Audit_IUD
ON yys.Users AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.UserId IS NULL THEN N'INSERT' WHEN i.UserId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Users',CONVERT(NVARCHAR(128),COALESCE(i.UserId,d.UserId)),N'User account changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.UserId=i.UserId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_UserRoles_Audit_IUD
ON yys.UserRoles AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.UserId IS NULL THEN N'INSERT' WHEN i.UserId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'UserRoles',CONCAT(COALESCE(i.UserId,d.UserId),N':',COALESCE(i.RoleId,d.RoleId)),N'User role changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.UserId=i.UserId AND d.RoleId=i.RoleId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Beds_PreventHistoricalDelete
ON yys.Beds
INSTEAD OF DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1
        FROM deleted d
        JOIN yys.Placements p ON p.BedId = d.BedId
    )
        THROW 51010, 'Yatak atama geçmişi olan bir yatak silinemez.', 1;

    DELETE b
    FROM yys.Beds b
    JOIN deleted d ON d.BedId = b.BedId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Payments_ImmutableLedger
ON yys.Payments
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
        THROW 51011, 'Ödeme geçmişi değiştirilemez veya silinemez; yetkili ters kayıt oluşturun.', 1;

    DECLARE @ActorUserId INT = TRY_CONVERT(INT, SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs (ActorUserId, Action, EntityName, EntityKey, Summary)
    SELECT @ActorUserId,
           CASE WHEN PaymentKind = N'Reversal' THEN N'REVERSE' ELSE N'INSERT' END,
           N'Payments', CONVERT(NVARCHAR(128), PaymentId),
           CASE WHEN PaymentKind = N'Reversal' THEN N'Payment reversal recorded' ELSE N'Payment recorded' END
    FROM inserted;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Placements_Audit_IUD
ON yys.Placements AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.PlacementId IS NULL THEN N'INSERT' WHEN i.PlacementId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Placements',CONVERT(NVARCHAR(128),COALESCE(i.PlacementId,d.PlacementId)),N'Placement record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.PlacementId=i.PlacementId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_LeaveRequests_Audit_IUD
ON yys.LeaveRequests AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.LeaveRequestId IS NULL THEN N'INSERT' WHEN i.LeaveRequestId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'LeaveRequests',CONVERT(NVARCHAR(128),COALESCE(i.LeaveRequestId,d.LeaveRequestId)),N'Leave request changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.LeaveRequestId=i.LeaveRequestId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_AccessLogs_Audit_IUD
ON yys.AccessLogs AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.AccessLogId IS NULL THEN N'INSERT' WHEN i.AccessLogId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'AccessLogs',CONVERT(NVARCHAR(128),COALESCE(i.AccessLogId,d.AccessLogId)),N'Access record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.AccessLogId=i.AccessLogId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Employees_Audit_IUD
ON yys.Employees AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.EmployeeId IS NULL THEN N'INSERT' WHEN i.EmployeeId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Employees',CONVERT(NVARCHAR(128),COALESCE(i.EmployeeId,d.EmployeeId)),N'Employee record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.EmployeeId=i.EmployeeId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_EmployeeAssignments_Audit_IUD
ON yys.EmployeeAssignments AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.EmployeeAssignmentId IS NULL THEN N'INSERT' WHEN i.EmployeeAssignmentId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'EmployeeAssignments',CONVERT(NVARCHAR(128),COALESCE(i.EmployeeAssignmentId,d.EmployeeAssignmentId)),N'Employee assignment changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.EmployeeAssignmentId=i.EmployeeAssignmentId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Departures_Audit_IUD
ON yys.Departures AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.DepartureId IS NULL THEN N'INSERT' WHEN i.DepartureId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Departures',CONVERT(NVARCHAR(128),COALESCE(i.DepartureId,d.DepartureId)),N'Departure record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.DepartureId=i.DepartureId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_StudentFees_Audit_IUD
ON yys.StudentFees AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.StudentFeeId IS NULL THEN N'INSERT' WHEN i.StudentFeeId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'StudentFees',CONVERT(NVARCHAR(128),COALESCE(i.StudentFeeId,d.StudentFeeId)),N'Student fee changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.StudentFeeId=i.StudentFeeId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Rooms_Audit_IUD
ON yys.Rooms AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.RoomId IS NULL THEN N'INSERT' WHEN i.RoomId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Rooms',CONVERT(NVARCHAR(128),COALESCE(i.RoomId,d.RoomId)),N'Room record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.RoomId=i.RoomId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Dormitories_Audit_IUD
ON yys.Dormitories AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.DormitoryId IS NULL THEN N'INSERT' WHEN i.DormitoryId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Dormitories',CONVERT(NVARCHAR(128),COALESCE(i.DormitoryId,d.DormitoryId)),N'Dormitory record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.DormitoryId=i.DormitoryId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Buildings_Audit_IUD
ON yys.Buildings AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.BuildingId IS NULL THEN N'INSERT' WHEN i.BuildingId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Buildings',CONVERT(NVARCHAR(128),COALESCE(i.BuildingId,d.BuildingId)),N'Building record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.BuildingId=i.BuildingId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Floors_Audit_IUD
ON yys.Floors AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.FloorId IS NULL THEN N'INSERT' WHEN i.FloorId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Floors',CONVERT(NVARCHAR(128),COALESCE(i.FloorId,d.FloorId)),N'Floor record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.FloorId=i.FloorId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_Beds_Audit_IUD
ON yys.Beds AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.BedId IS NULL THEN N'INSERT' WHEN i.BedId IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'Beds',CONVERT(NVARCHAR(128),COALESCE(i.BedId,d.BedId)),N'Bed record changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.BedId=i.BedId;
END;
GO
CREATE OR ALTER TRIGGER yys.trg_SystemSettings_Audit_IUD
ON yys.SystemSettings AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ActorUserId INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'ActorUserId'));
    INSERT yys.AuditLogs(ActorUserId,Action,EntityName,EntityKey,Summary)
    SELECT @ActorUserId,CASE WHEN d.SettingKey IS NULL THEN N'INSERT' WHEN i.SettingKey IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'SystemSettings',COALESCE(i.SettingKey,d.SettingKey),N'System setting changed'
    FROM inserted i FULL OUTER JOIN deleted d ON d.SettingKey=i.SettingKey;
END;
GO

