using System.Data;
using Dapper;
using YYS.Application;

namespace YYS.Infrastructure;

public sealed class SqlYysDataStore(IConnectionFactory connections) : IYysDataStore
{
    static SqlYysDataStore()
    {
        SqlMapper.AddTypeHandler(new SqlDateOnlyTypeHandler());
    }

    private static CommandDefinition Sql(string text, object? parameters, CancellationToken ct) =>
        new(text, parameters, commandTimeout: 30, cancellationToken: ct);

    private static CommandDefinition Proc(string name, object? parameters, CancellationToken ct) =>
        new(name, parameters, commandType: CommandType.StoredProcedure, commandTimeout: 30, cancellationToken: ct);

    private static async Task<T> InActorContextAsync<T>(IDbConnection connection, int actorUserId,
        Func<Task<T>> action, CancellationToken ct)
    {
        await connection.ExecuteAsync(Sql(
            "EXEC sys.sp_set_session_context @key=N'ActorUserId', @value=@ActorUserId;",
            new { ActorUserId = actorUserId }, ct));
        try { return await action(); }
        finally
        {
            await connection.ExecuteAsync(Sql(
                "EXEC sys.sp_set_session_context @key=N'ActorUserId', @value=NULL;",
                null, CancellationToken.None));
        }
    }

    public async Task<IReadOnlyList<AuthAccountRow>> GetLoginRowsAsync(string userName, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var rows = await db.QueryAsync<AuthAccountRow>(Proc("yys.usp_GetUserForLogin", new { UserName = userName }, cancellationToken));
        return rows.AsList();
    }

    public async Task RecordLoginFailureAsync(int userId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await db.ExecuteAsync(Proc("yys.usp_RecordLoginFailure", new { UserId = userId }, cancellationToken));
    }

    public async Task RecordLoginSuccessAsync(int userId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await db.ExecuteAsync(Proc("yys.usp_RecordLoginSuccess", new { UserId = userId }, cancellationToken));
    }

    public async Task BootstrapAdminAsync(string userName, string email, string passwordHash, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await db.ExecuteAsync(Proc("yys.usp_BootstrapAdmin", new { UserName = userName, Email = email, PasswordHash = passwordHash }, cancellationToken));
    }

    public async Task ChangePasswordAsync(int userId, string passwordHash, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await db.ExecuteAsync(Proc("yys.usp_ChangePassword", new { UserId = userId, PasswordHash = passwordHash }, cancellationToken));
    }

    public async Task<PageResult<StudentListItem>> GetStudentsAsync(string? search, int page, int pageSize,
        int? onlyStudentId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*) FROM yys.Students s
            WHERE (@OnlyStudentId IS NULL OR s.StudentId = @OnlyStudentId)
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%'
                   OR s.Email LIKE N'%' + @Search + N'%');
            SELECT s.StudentId, s.StudentNumber, s.FirstName, s.LastName, s.Email, s.Phone,
                   u.Name AS UniversityName, d.Name AS DepartmentName, s.Status,
                   resident.DormitoryName, resident.BuildingName, resident.FloorNumber,
                   resident.RoomNumber, resident.BedLabel, s.UniversityId, s.DepartmentId,
                   s.EnrollmentDate, CONVERT(BIT,CASE WHEN s.UserId IS NULL THEN 0 ELSE 1 END) AS HasUserAccount,
                   s.EmergencyContactName, s.EmergencyContactPhone, s.RowVersion, s.DateOfBirth
            FROM yys.Students s
            JOIN yys.Universities u ON u.UniversityId = s.UniversityId
            LEFT JOIN yys.Departments d ON d.DepartmentId = s.DepartmentId
            LEFT JOIN yys.vw_ActiveResidents resident ON resident.StudentId = s.StudentId
            WHERE (@OnlyStudentId IS NULL OR s.StudentId = @OnlyStudentId)
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%'
                   OR s.Email LIKE N'%' + @Search + N'%')
            ORDER BY s.LastName, s.FirstName, s.StudentId
            OFFSET (@Page - 1) * @PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new { Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize, OnlyStudentId = onlyStudentId }, cancellationToken));
        var count = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<StudentListItem>()).AsList();
        return new PageResult<StudentListItem>(items, page, pageSize, count);
    }

    public async Task<StudentListItem?> GetStudentAsync(int studentId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT s.StudentId, s.StudentNumber, s.FirstName, s.LastName, s.Email, s.Phone,
                   u.Name AS UniversityName, d.Name AS DepartmentName, s.Status,
                   resident.DormitoryName, resident.BuildingName, resident.FloorNumber,
                   resident.RoomNumber, resident.BedLabel, s.UniversityId, s.DepartmentId,
                   s.EnrollmentDate, CONVERT(BIT,CASE WHEN s.UserId IS NULL THEN 0 ELSE 1 END) AS HasUserAccount,
                   s.EmergencyContactName, s.EmergencyContactPhone, s.RowVersion, s.DateOfBirth
            FROM yys.Students s
            JOIN yys.Universities u ON u.UniversityId = s.UniversityId
            LEFT JOIN yys.Departments d ON d.DepartmentId = s.DepartmentId
            LEFT JOIN yys.vw_ActiveResidents resident ON resident.StudentId = s.StudentId
            WHERE s.StudentId = @StudentId;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        return await db.QuerySingleOrDefaultAsync<StudentListItem>(Sql(sql, new { StudentId = studentId }, cancellationToken));
    }

    public async Task<IReadOnlyList<LookupItem>> GetUniversitiesAsync(CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        return (await db.QueryAsync<LookupItem>(Sql("SELECT UniversityId AS Id,Name FROM yys.Universities WHERE IsActive=1 ORDER BY Name;", null, cancellationToken))).AsList();
    }

    public async Task<IReadOnlyList<LookupItem>> GetDepartmentsAsync(int universityId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        return (await db.QueryAsync<LookupItem>(Sql("SELECT DepartmentId AS Id,Name FROM yys.Departments WHERE UniversityId=@UniversityId AND IsActive=1 ORDER BY Name;", new { UniversityId = universityId }, cancellationToken))).AsList();
    }

    public async Task<IReadOnlyList<LookupItem>> GetDormitoriesAsync(CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        return (await db.QueryAsync<LookupItem>(Sql("SELECT DormitoryId AS Id,Name FROM yys.Dormitories WHERE IsActive=1 ORDER BY Name;", null, cancellationToken))).AsList();
    }

    public async Task<IReadOnlyList<LookupItem>> GetPositionsAsync(CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        return (await db.QueryAsync<LookupItem>(Sql("SELECT PositionId AS Id,NameTr AS Name FROM yys.Positions WHERE IsActive=1 ORDER BY NameTr;", null, cancellationToken))).AsList();
    }

    public async Task<PageResult<StudentLookupItem>> GetStudentLookupsAsync(string? search, string? placement, int page, int pageSize, int? studentId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM yys.Students s
            WHERE s.Status=N'Active' AND (@StudentId IS NULL OR s.StudentId=@StudentId)
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%')
              AND (@Placement IS NULL
                   OR (@Placement=N'placed' AND EXISTS (SELECT 1 FROM yys.Placements p WHERE p.StudentId=s.StudentId AND p.EndDate IS NULL))
                   OR (@Placement=N'unplaced' AND NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.StudentId=s.StudentId AND p.EndDate IS NULL)));
            SELECT s.StudentId,s.StudentNumber,s.FirstName,s.LastName,ar.DormitoryName,ar.RoomNumber
            FROM yys.Students s LEFT JOIN yys.vw_ActiveResidents ar ON ar.StudentId=s.StudentId
            WHERE s.Status=N'Active' AND (@StudentId IS NULL OR s.StudentId=@StudentId)
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%')
              AND (@Placement IS NULL
                   OR (@Placement=N'placed' AND ar.StudentId IS NOT NULL)
                   OR (@Placement=N'unplaced' AND ar.StudentId IS NULL))
            ORDER BY s.LastName,s.FirstName,s.StudentId
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            StudentId = studentId, Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Placement = placement,
            Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<StudentLookupItem>()).AsList();
        return new PageResult<StudentLookupItem>(items, page, pageSize, total);
    }

    public async Task<StudentHistory> GetStudentHistoryAsync(int studentId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT p.PlacementId,p.StartDate,p.EndDate,d.Name AS DormitoryName,b.Name AS BuildingName,
                   f.FloorNumber,r.RoomNumber,bed.BedLabel,p.EndReason
            FROM yys.Placements p JOIN yys.Beds bed ON bed.BedId=p.BedId
            JOIN yys.Rooms r ON r.RoomId=bed.RoomId JOIN yys.Floors f ON f.FloorId=r.FloorId
            JOIN yys.Buildings b ON b.BuildingId=f.BuildingId JOIN yys.Dormitories d ON d.DormitoryId=b.DormitoryId
            WHERE p.StudentId=@StudentId ORDER BY p.StartDate DESC,p.PlacementId DESC;
            SELECT sf.StudentFeeId,sf.StudentId,s.StudentNumber,s.FirstName,s.LastName,ft.NameTr AS FeeType,
                   sf.Description,sf.Amount,sf.DueDate,COALESCE(pay.AmountPaid,0) AS AmountPaid,
                   sf.Amount-COALESCE(pay.AmountPaid,0) AS Balance,
                   CASE WHEN sf.Amount-COALESCE(pay.AmountPaid,0)<=0 THEN N'Paid'
                        WHEN sf.DueDate<SYSUTCDATETIME() THEN N'Overdue' ELSE N'Pending' END AS BalanceStatus
            FROM yys.StudentFees sf JOIN yys.Students s ON s.StudentId=sf.StudentId
            JOIN yys.FeeTypes ft ON ft.FeeTypeId=sf.FeeTypeId
            OUTER APPLY (SELECT SUM(CASE WHEN PaymentKind=N'Payment' THEN Amount ELSE -Amount END) AS AmountPaid
                         FROM yys.Payments WHERE StudentFeeId=sf.StudentFeeId) pay
            WHERE sf.StudentId=@StudentId ORDER BY sf.DueDate DESC,sf.StudentFeeId DESC;
            SELECT pay.PaymentId,pay.StudentFeeId,sf.Description,pay.Amount,pay.PaymentKind,
                   pay.PaymentMethod,pay.ReceiptNumber,pay.PaidAtUtc,pay.Note
            FROM yys.Payments pay JOIN yys.StudentFees sf ON sf.StudentFeeId=pay.StudentFeeId
            WHERE sf.StudentId=@StudentId ORDER BY pay.PaidAtUtc DESC,pay.PaymentId DESC;
            SELECT lr.LeaveRequestId,lr.StudentId,s.StudentNumber,s.FirstName,s.LastName,
                   lr.StartsAtUtc,lr.EndsAtUtc,lr.Reason,lr.Status,lr.ReviewNote,lr.RequestedAtUtc
            FROM yys.LeaveRequests lr JOIN yys.Students s ON s.StudentId=lr.StudentId
            WHERE lr.StudentId=@StudentId ORDER BY lr.RequestedAtUtc DESC;
            SELECT a.AccessLogId,a.StudentId,s.StudentNumber,s.FirstName,s.LastName,
                   a.EventType,a.OccurredAtUtc,a.Note
            FROM yys.AccessLogs a JOIN yys.Students s ON s.StudentId=a.StudentId
            WHERE a.StudentId=@StudentId ORDER BY a.OccurredAtUtc DESC;
            SELECT DepartureId,DepartedAtUtc,Reason FROM yys.Departures
            WHERE StudentId=@StudentId ORDER BY DepartedAtUtc DESC;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new { StudentId = studentId }, cancellationToken));
        return new StudentHistory(
            (await grid.ReadAsync<PlacementHistoryRow>()).AsList(),
            (await grid.ReadAsync<FeeBalance>()).AsList(),
            (await grid.ReadAsync<PaymentHistoryRow>()).AsList(),
            (await grid.ReadAsync<LeaveRow>()).AsList(),
            (await grid.ReadAsync<AccessLogRow>()).AsList(),
            (await grid.ReadAsync<DepartureHistoryRow>()).AsList());
    }

    public async Task<int> CreateStudentAsync(CreateStudentRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var parameters = new DynamicParameters();
        parameters.Add("StudentNumber", request.StudentNumber);
        parameters.Add("FirstName", request.FirstName);
        parameters.Add("LastName", request.LastName);
        parameters.Add("Email", request.Email);
        parameters.Add("UniversityId", request.UniversityId);
        parameters.Add("DepartmentId", request.DepartmentId);
        parameters.Add("EnrollmentDate", request.EnrollmentDate);
        parameters.Add("Phone", request.Phone);
        parameters.Add("EmergencyContactName", request.EmergencyContactName);
        parameters.Add("EmergencyContactPhone", request.EmergencyContactPhone);
        parameters.Add("DateOfBirth", request.DateOfBirth);
        parameters.Add("StudentId", dbType: DbType.Int32, direction: ParameterDirection.Output);
        return await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_RegisterStudent", parameters, cancellationToken));
            return parameters.Get<int>("StudentId");
        }, cancellationToken);
    }

    public async Task UpdateStudentAsync(int studentId, UpdateStudentRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        byte[] rowVersion;
        try { rowVersion = Convert.FromBase64String(request.RowVersion); }
        catch (FormatException) { throw new ArgumentException("Eşzamanlılık anahtarı geçersiz."); }
        if (rowVersion.Length != 8) throw new ArgumentException("Eşzamanlılık anahtarı geçersiz.");
        await using var db = await connections.OpenAsync(cancellationToken);
        var args = new
        {
            StudentId = studentId, request.FirstName, request.LastName, request.Email,
            request.UniversityId, request.DepartmentId, request.EnrollmentDate,
            request.Phone, request.EmergencyContactName, request.EmergencyContactPhone,
            request.DateOfBirth,
            RowVersion = rowVersion
        };
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_UpdateStudent", args, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task CreateStudentAccountAsync(int studentId, CreateStudentAccountRequest request, string passwordHash, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_CreateStudentLogin", new { StudentId = studentId, request.UserName, PasswordHash = passwordHash }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task SetStudentStatusAsync(int studentId, string status, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_SetStudentStatus", new { StudentId = studentId, Status = status }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task<DashboardSummary> GetDashboardAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
              (SELECT COUNT(*) FROM yys.Students) AS TotalStudents,
              (SELECT COUNT(*) FROM yys.vw_ActiveResidents) AS ActiveResidents,
              (SELECT COUNT(*) FROM yys.Rooms WHERE IsActive=1) AS TotalRooms,
              (SELECT COUNT(*) FROM yys.Beds WHERE Status=N'Available') AS TotalBeds,
              (SELECT COUNT(*) FROM yys.Placements WHERE EndDate IS NULL) AS OccupiedBeds,
              (SELECT COUNT(*) FROM yys.vw_AvailableBeds) AS AvailableBeds,
              CAST(100.0 * (SELECT COUNT(*) FROM yys.Placements WHERE EndDate IS NULL)
                / NULLIF((SELECT COUNT(*) FROM yys.Beds WHERE Status=N'Available'), 0) AS DECIMAL(5,2)) AS OccupancyPercent,
              COALESCE((SELECT SUM(CASE WHEN PaymentKind=N'Payment' THEN Amount ELSE -Amount END)
                        FROM yys.Payments
                        WHERE PaidAtUtc >= DATEFROMPARTS(YEAR(SYSUTCDATETIME()), MONTH(SYSUTCDATETIME()), 1)),0) AS MonthlyCollected,
              COALESCE((SELECT SUM(Balance) FROM yys.vw_StudentBalances WHERE Balance > 0),0) AS OutstandingFees,
              (SELECT COUNT(*) FROM yys.LeaveRequests WHERE Status=N'Pending') AS PendingLeaveRequests;
            DECLARE @CurrentMonth DATE = DATEFROMPARTS(YEAR(SYSUTCDATETIME()), MONTH(SYSUTCDATETIME()), 1);
            DECLARE @FirstRevenueMonth DATE = DATEADD(MONTH, -5, @CurrentMonth);
            ;WITH MonthRange AS (
              SELECT @FirstRevenueMonth AS RevenueMonth
              UNION ALL
              SELECT DATEADD(MONTH, 1, RevenueMonth)
              FROM MonthRange
              WHERE RevenueMonth < @CurrentMonth
            ), Revenue AS (
              SELECT DATEFROMPARTS(YEAR(PaidAtUtc), MONTH(PaidAtUtc), 1) AS RevenueMonth,
                     SUM(CASE WHEN PaymentKind=N'Payment' THEN Amount ELSE -Amount END) AS NetRevenue
              FROM yys.Payments
              WHERE PaidAtUtc >= @FirstRevenueMonth AND PaidAtUtc < DATEADD(MONTH, 1, @CurrentMonth)
              GROUP BY DATEFROMPARTS(YEAR(PaidAtUtc), MONTH(PaidAtUtc), 1)
            )
            SELECT m.RevenueMonth, COALESCE(r.NetRevenue, 0) AS NetRevenue
            FROM MonthRange m
            LEFT JOIN Revenue r ON r.RevenueMonth = m.RevenueMonth
            ORDER BY m.RevenueMonth
            OPTION (MAXRECURSION 6);
            SELECT TOP (8) a.StudentId, CONCAT(s.FirstName, N' ', s.LastName) AS StudentName,
                   a.EventType, a.OccurredAtUtc
            FROM yys.AccessLogs a JOIN yys.Students s ON s.StudentId=a.StudentId
            ORDER BY a.OccurredAtUtc DESC;
            SELECT TOP (8) a.AuditLogId, COALESCE(u.UserName,N'Sistem') AS ActorName,
                   a.Action, a.EntityName, a.OccurredAtUtc
            FROM yys.AuditLogs a LEFT JOIN yys.Users u ON u.UserId=a.ActorUserId
            ORDER BY a.OccurredAtUtc DESC;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, null, cancellationToken));
        var kpi = await grid.ReadSingleAsync<DashboardKpi>();
        var revenue = (await grid.ReadAsync<MonthlyRevenuePoint>()).AsList();
        var movements = (await grid.ReadAsync<RecentMovement>()).AsList();
        var operations = (await grid.ReadAsync<RecentOperation>()).AsList();
        return new DashboardSummary(kpi.TotalStudents, kpi.ActiveResidents, kpi.TotalRooms, kpi.TotalBeds,
            kpi.OccupiedBeds, kpi.AvailableBeds, kpi.OccupancyPercent ?? 0, kpi.MonthlyCollected,
            kpi.OutstandingFees, kpi.PendingLeaveRequests, revenue, movements, operations);
    }

    public async Task<StudentDashboardSummary?> GetStudentDashboardAsync(int studentId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT CONCAT(s.FirstName,N' ',s.LastName) AS StudentName,
                   ar.DormitoryName, ar.BuildingName, ar.RoomNumber, ar.BedLabel,
                   COALESCE((SELECT SUM(Balance) FROM yys.vw_StudentBalances WHERE StudentId=s.StudentId AND Balance>0),0) AS OutstandingBalance,
                   (SELECT COUNT(*) FROM yys.LeaveRequests lr WHERE lr.StudentId=s.StudentId AND lr.Status=N'Pending') AS PendingLeaveRequests
            FROM yys.Students s
            LEFT JOIN yys.vw_ActiveResidents ar ON ar.StudentId=s.StudentId
            WHERE s.StudentId=@StudentId;
            SELECT TOP (8) a.AccessLogId,a.StudentId,s.StudentNumber,s.FirstName,s.LastName,
                   a.EventType,a.OccurredAtUtc,a.Note
            FROM yys.AccessLogs a JOIN yys.Students s ON s.StudentId=a.StudentId
            WHERE a.StudentId=@StudentId ORDER BY a.OccurredAtUtc DESC;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new { StudentId = studentId }, cancellationToken));
        var header = await grid.ReadSingleOrDefaultAsync<StudentDashboardHeader>();
        if (header is null) return null;
        var movements = (await grid.ReadAsync<AccessLogRow>()).AsList();
        return new StudentDashboardSummary(header.StudentName, header.DormitoryName, header.BuildingName,
            header.RoomNumber, header.BedLabel, header.OutstandingBalance, header.PendingLeaveRequests, movements);
    }

    public async Task<PageResult<RoomOccupancy>> GetRoomsAsync(int? dormitoryId, string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM yys.Rooms r JOIN yys.RoomTypes rt ON rt.RoomTypeId=r.RoomTypeId
            JOIN yys.Floors f ON f.FloorId=r.FloorId JOIN yys.Buildings b ON b.BuildingId=f.BuildingId
            JOIN yys.Dormitories d ON d.DormitoryId=b.DormitoryId
            WHERE (@DormitoryId IS NULL OR d.DormitoryId=@DormitoryId)
              AND (@Search IS NULL OR d.Name LIKE N'%' + @Search + N'%' OR b.Name LIKE N'%' + @Search + N'%'
                   OR f.Name LIKE N'%' + @Search + N'%' OR r.RoomNumber LIKE N'%' + @Search + N'%'
                   OR rt.Name LIKE N'%' + @Search + N'%' OR r.MaintenanceStatus LIKE N'%' + @Search + N'%');
            SELECT r.RoomId,d.DormitoryId,d.Name AS DormitoryName,b.BuildingId,b.Name AS BuildingName,
                   f.FloorId,f.FloorNumber,r.RoomNumber,rt.Name AS RoomType,
                   SUM(CASE WHEN bed.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational' THEN 1 ELSE 0 END) AS OperationalBeds,
                   SUM(CASE WHEN bed.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational' AND p.PlacementId IS NOT NULL THEN 1 ELSE 0 END) AS OccupiedBeds,
                   SUM(CASE WHEN bed.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational' AND p.PlacementId IS NULL THEN 1 ELSE 0 END) AS AvailableBeds,
                   CAST(100.0*SUM(CASE WHEN bed.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational' AND p.PlacementId IS NOT NULL THEN 1 ELSE 0 END)
                     /NULLIF(SUM(CASE WHEN bed.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational' THEN 1 ELSE 0 END),0) AS DECIMAL(5,2)) AS OccupancyPercent,
                   r.MaintenanceStatus,r.IsActive
            FROM yys.Rooms r JOIN yys.RoomTypes rt ON rt.RoomTypeId=r.RoomTypeId
            JOIN yys.Floors f ON f.FloorId=r.FloorId JOIN yys.Buildings b ON b.BuildingId=f.BuildingId
            JOIN yys.Dormitories d ON d.DormitoryId=b.DormitoryId
            LEFT JOIN yys.Beds bed ON bed.RoomId=r.RoomId
            LEFT JOIN yys.Placements p ON p.BedId=bed.BedId AND p.EndDate IS NULL
            WHERE (@DormitoryId IS NULL OR d.DormitoryId=@DormitoryId)
              AND (@Search IS NULL OR d.Name LIKE N'%' + @Search + N'%' OR b.Name LIKE N'%' + @Search + N'%'
                   OR f.Name LIKE N'%' + @Search + N'%' OR r.RoomNumber LIKE N'%' + @Search + N'%'
                   OR rt.Name LIKE N'%' + @Search + N'%' OR r.MaintenanceStatus LIKE N'%' + @Search + N'%')
            GROUP BY r.RoomId,d.DormitoryId,d.Name,b.BuildingId,b.Name,f.FloorId,f.FloorNumber,
                     r.RoomNumber,rt.Name,r.MaintenanceStatus,r.IsActive
            ORDER BY d.Name,b.Name,f.FloorNumber,r.RoomNumber,r.RoomId
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            DormitoryId = dormitoryId, Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<RoomOccupancy>()).AsList();
        return new PageResult<RoomOccupancy>(items, page, pageSize, total);
    }

    public async Task<HousingSummary> GetHousingSummaryAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(DISTINCT r.RoomId) AS TotalRooms,
                   COUNT(DISTINCT CASE WHEN bed.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational' THEN bed.BedId END) AS OperationalBeds,
                   COUNT(DISTINCT CASE WHEN bed.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational' AND p.PlacementId IS NOT NULL THEN bed.BedId END) AS OccupiedBeds,
                   COUNT(DISTINCT CASE WHEN bed.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational' AND p.PlacementId IS NULL THEN bed.BedId END) AS AvailableBeds
            FROM yys.Rooms r LEFT JOIN yys.Beds bed ON bed.RoomId=r.RoomId
            LEFT JOIN yys.Placements p ON p.BedId=bed.BedId AND p.EndDate IS NULL;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        return await db.QuerySingleAsync<HousingSummary>(Sql(sql, null, cancellationToken));
    }

    public async Task<InfrastructureCatalog> GetInfrastructureCatalogAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT DormitoryId,Name,Address,City,IsActive FROM yys.Dormitories ORDER BY Name;
            SELECT b.BuildingId,b.DormitoryId,d.Name AS DormitoryName,b.Name,b.IsActive
            FROM yys.Buildings b JOIN yys.Dormitories d ON d.DormitoryId=b.DormitoryId ORDER BY d.Name,b.Name;
            SELECT f.FloorId,f.BuildingId,b.Name AS BuildingName,f.FloorNumber,f.Name,f.IsActive
            FROM yys.Floors f JOIN yys.Buildings b ON b.BuildingId=f.BuildingId ORDER BY b.Name,f.FloorNumber;
            SELECT RoomTypeId AS Id,Name FROM yys.RoomTypes WHERE IsActive=1 ORDER BY Name;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, null, cancellationToken));
        return new InfrastructureCatalog(
            (await grid.ReadAsync<DormitoryItem>()).AsList(),
            (await grid.ReadAsync<BuildingItem>()).AsList(),
            (await grid.ReadAsync<FloorItem>()).AsList(),
            (await grid.ReadAsync<LookupItem>()).AsList());
    }

    public async Task<PageResult<ManagedBed>> GetManagedBedsAsync(int? dormitoryId, string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM yys.Beds bed JOIN yys.Rooms r ON r.RoomId=bed.RoomId JOIN yys.Floors f ON f.FloorId=r.FloorId
            JOIN yys.Buildings b ON b.BuildingId=f.BuildingId JOIN yys.Dormitories d ON d.DormitoryId=b.DormitoryId
            LEFT JOIN yys.Placements p ON p.BedId=bed.BedId AND p.EndDate IS NULL
            LEFT JOIN yys.Students s ON s.StudentId=p.StudentId
            WHERE (@DormitoryId IS NULL OR d.DormitoryId=@DormitoryId)
              AND (@Search IS NULL OR d.Name LIKE N'%' + @Search + N'%' OR b.Name LIKE N'%' + @Search + N'%'
                   OR r.RoomNumber LIKE N'%' + @Search + N'%' OR bed.BedLabel LIKE N'%' + @Search + N'%'
                   OR bed.Status LIKE N'%' + @Search + N'%' OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%');
            SELECT bed.BedId,bed.BedLabel,bed.Status,r.RoomId,r.RoomNumber,f.FloorNumber,b.Name AS BuildingName,
                   d.Name AS DormitoryName,s.StudentId,s.StudentNumber,
                   CASE WHEN s.StudentId IS NULL THEN NULL ELSE CONCAT(s.FirstName,N' ',s.LastName) END AS StudentName
            FROM yys.Beds bed JOIN yys.Rooms r ON r.RoomId=bed.RoomId JOIN yys.Floors f ON f.FloorId=r.FloorId
            JOIN yys.Buildings b ON b.BuildingId=f.BuildingId JOIN yys.Dormitories d ON d.DormitoryId=b.DormitoryId
            LEFT JOIN yys.Placements p ON p.BedId=bed.BedId AND p.EndDate IS NULL
            LEFT JOIN yys.Students s ON s.StudentId=p.StudentId
            WHERE (@DormitoryId IS NULL OR d.DormitoryId=@DormitoryId)
              AND (@Search IS NULL OR d.Name LIKE N'%' + @Search + N'%' OR b.Name LIKE N'%' + @Search + N'%'
                   OR r.RoomNumber LIKE N'%' + @Search + N'%' OR bed.BedLabel LIKE N'%' + @Search + N'%'
                   OR bed.Status LIKE N'%' + @Search + N'%' OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%')
            ORDER BY d.Name,b.Name,f.FloorNumber,r.RoomNumber,bed.BedLabel,bed.BedId
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            DormitoryId = dormitoryId, Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<ManagedBed>()).AsList();
        return new PageResult<ManagedBed>(items, page, pageSize, total);
    }

    private async Task<int> ExecuteInfrastructureCreateAsync(string procedure, DynamicParameters parameters, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc(procedure, parameters, cancellationToken));
            return 0;
        }, cancellationToken);
        return parameters.Get<int>("EntityId");
    }

    public Task<int> CreateDormitoryAsync(CreateDormitoryRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        var p = new DynamicParameters(request);
        p.Add("EntityId", dbType: DbType.Int32, direction: ParameterDirection.Output);
        return ExecuteInfrastructureCreateAsync("yys.usp_CreateDormitory", p, actorUserId, cancellationToken);
    }

    public Task<int> CreateBuildingAsync(CreateBuildingRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        var p = new DynamicParameters(request);
        p.Add("EntityId", dbType: DbType.Int32, direction: ParameterDirection.Output);
        return ExecuteInfrastructureCreateAsync("yys.usp_CreateBuilding", p, actorUserId, cancellationToken);
    }

    public Task<int> CreateFloorAsync(CreateFloorRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        var p = new DynamicParameters(request);
        p.Add("EntityId", dbType: DbType.Int32, direction: ParameterDirection.Output);
        return ExecuteInfrastructureCreateAsync("yys.usp_CreateFloor", p, actorUserId, cancellationToken);
    }

    public Task<int> CreateRoomAsync(CreateRoomRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        var p = new DynamicParameters(request);
        p.Add("EntityId", dbType: DbType.Int32, direction: ParameterDirection.Output);
        return ExecuteInfrastructureCreateAsync("yys.usp_CreateRoom", p, actorUserId, cancellationToken);
    }

    public async Task SetRoomOperationalStateAsync(int roomId, SetRoomOperationalStateRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_SetRoomOperationalState", new { RoomId = roomId, request.MaintenanceStatus, request.IsActive }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task SetBedStateAsync(int bedId, string status, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_SetBedState", new { BedId = bedId, Status = status }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task<PageResult<AvailableBed>> GetAvailableBedsAsync(string? search, int page, int pageSize, int? dormitoryId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*) FROM yys.vw_AvailableBeds
            WHERE (@DormitoryId IS NULL OR DormitoryId=@DormitoryId)
              AND (@Search IS NULL OR BedLabel LIKE N'%' + @Search + N'%'
                   OR RoomNumber LIKE N'%' + @Search + N'%' OR BuildingName LIKE N'%' + @Search + N'%'
                   OR DormitoryName LIKE N'%' + @Search + N'%' OR RoomType LIKE N'%' + @Search + N'%');
            SELECT BedId,BedLabel,RoomId,RoomNumber,FloorNumber,BuildingId,BuildingName,DormitoryId,DormitoryName,RoomType
            FROM yys.vw_AvailableBeds
            WHERE (@DormitoryId IS NULL OR DormitoryId=@DormitoryId)
              AND (@Search IS NULL OR BedLabel LIKE N'%' + @Search + N'%' OR RoomNumber LIKE N'%' + @Search + N'%'
                   OR BuildingName LIKE N'%' + @Search + N'%' OR DormitoryName LIKE N'%' + @Search + N'%'
                   OR RoomType LIKE N'%' + @Search + N'%')
            ORDER BY DormitoryName,BuildingName,FloorNumber,RoomNumber,BedLabel,BedId
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize, DormitoryId = dormitoryId
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<AvailableBed>()).AsList();
        return new PageResult<AvailableBed>(items, page, pageSize, total);
    }

    public async Task<long> AssignStudentAsync(CreatePlacementRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("StudentId", request.StudentId); p.Add("BedId", request.BedId); p.Add("AssignedByUserId", actorUserId);
        p.Add("StartDate", request.StartDate); p.Add("PlacementId", dbType: DbType.Int64, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_AssignStudentToBed", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<long>("PlacementId");
    }

    public async Task<long> TransferStudentAsync(TransferRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("StudentId", request.StudentId); p.Add("DestinationBedId", request.DestinationBedId);
        p.Add("Reason", request.Reason); p.Add("TransferredByUserId", actorUserId); p.Add("EffectiveDate", request.EffectiveDate);
        p.Add("NewPlacementId", dbType: DbType.Int64, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_TransferStudent", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<long>("NewPlacementId");
    }

    public async Task<FeeBalancePage> GetBalancesAsync(int? studentId, string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*) AS TotalCount,COALESCE(SUM(Amount),0) AS TotalFees,
                   COALESCE(SUM(AmountPaid),0) AS TotalPaid,
                   COALESCE(SUM(CASE WHEN Balance>0 THEN Balance ELSE 0 END),0) AS TotalBalance
            FROM yys.vw_StudentBalances
            WHERE (@StudentId IS NULL OR StudentId=@StudentId)
              AND (@Search IS NULL OR StudentNumber LIKE N'%' + @Search + N'%'
                   OR FirstName LIKE N'%' + @Search + N'%' OR LastName LIKE N'%' + @Search + N'%'
                   OR FeeType LIKE N'%' + @Search + N'%' OR Description LIKE N'%' + @Search + N'%');
            SELECT StudentFeeId,StudentId,StudentNumber,FirstName,LastName,FeeType,Description,Amount,DueDate,
                   AmountPaid,Balance,BalanceStatus
            FROM yys.vw_StudentBalances
            WHERE (@StudentId IS NULL OR StudentId=@StudentId)
              AND (@Search IS NULL OR StudentNumber LIKE N'%' + @Search + N'%'
                   OR FirstName LIKE N'%' + @Search + N'%' OR LastName LIKE N'%' + @Search + N'%'
                   OR FeeType LIKE N'%' + @Search + N'%' OR Description LIKE N'%' + @Search + N'%')
            ORDER BY DueDate,LastName,FirstName,StudentFeeId
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            StudentId = studentId, Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize
        }, cancellationToken));
        var summary = await grid.ReadSingleAsync<FeeBalanceSummary>();
        var items = (await grid.ReadAsync<FeeBalance>()).AsList();
        return new FeeBalancePage(items, page, pageSize, summary.TotalCount, summary.TotalFees, summary.TotalPaid, summary.TotalBalance);
    }

    public async Task<IReadOnlyList<FeeTypeItem>> GetFeeTypesAsync(CancellationToken cancellationToken)
    {
        const string sql = "SELECT FeeTypeId,Code,NameTr,IsRecurring,IsActive FROM yys.FeeTypes WHERE IsActive=1 ORDER BY NameTr;";
        await using var db = await connections.OpenAsync(cancellationToken);
        return (await db.QueryAsync<FeeTypeItem>(Sql(sql, null, cancellationToken))).AsList();
    }

    public async Task<long> CreateFeeAsync(CreateFeeRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("StudentId", request.StudentId); p.Add("FeeTypeId", request.FeeTypeId);
        p.Add("Description", request.Description); p.Add("Amount", request.Amount);
        p.Add("DueDate", request.DueDate); p.Add("CreatedByUserId", actorUserId);
        p.Add("PeriodStart", request.PeriodStart); p.Add("PeriodEnd", request.PeriodEnd);
        p.Add("StudentFeeId", dbType: DbType.Int64, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_CreateStudentFee", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<long>("StudentFeeId");
    }

    public async Task<long> RecordPaymentAsync(RecordPaymentRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("StudentFeeId", request.StudentFeeId); p.Add("Amount", request.Amount);
        p.Add("PaymentMethod", request.PaymentMethod); p.Add("ReceiptNumber", request.ReceiptNumber);
        p.Add("RecordedByUserId", actorUserId); p.Add("Note", request.Note);
        p.Add("PaymentId", dbType: DbType.Int64, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_RecordPayment", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<long>("PaymentId");
    }

    public async Task<PageResult<PaymentListItem>> GetPaymentsAsync(int? studentId, string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM yys.Payments pay
            JOIN yys.StudentFees sf ON sf.StudentFeeId=pay.StudentFeeId
            JOIN yys.Students s ON s.StudentId=sf.StudentId
            WHERE (@StudentId IS NULL OR sf.StudentId=@StudentId)
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%'
                   OR sf.Description LIKE N'%' + @Search + N'%' OR pay.ReceiptNumber LIKE N'%' + @Search + N'%'
                   OR pay.PaymentMethod LIKE N'%' + @Search + N'%' OR pay.PaymentKind LIKE N'%' + @Search + N'%');
            SELECT pay.PaymentId,s.StudentId,s.StudentNumber,CONCAT(s.FirstName,N' ',s.LastName) AS StudentName,
                   sf.Description,pay.Amount,pay.PaymentKind,pay.PaymentMethod,pay.ReceiptNumber,pay.PaidAtUtc,
                   pay.Note,pay.ReversesPaymentId,
                   CONVERT(BIT,CASE WHEN EXISTS(SELECT 1 FROM yys.Payments rev WHERE rev.ReversesPaymentId=pay.PaymentId) THEN 1 ELSE 0 END) AS IsReversed
            FROM yys.Payments pay
            JOIN yys.StudentFees sf ON sf.StudentFeeId=pay.StudentFeeId
            JOIN yys.Students s ON s.StudentId=sf.StudentId
            WHERE (@StudentId IS NULL OR sf.StudentId=@StudentId)
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%'
                   OR sf.Description LIKE N'%' + @Search + N'%' OR pay.ReceiptNumber LIKE N'%' + @Search + N'%'
                   OR pay.PaymentMethod LIKE N'%' + @Search + N'%' OR pay.PaymentKind LIKE N'%' + @Search + N'%')
            ORDER BY pay.PaidAtUtc DESC,pay.PaymentId DESC
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            StudentId = studentId, Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<PaymentListItem>()).AsList();
        return new PageResult<PaymentListItem>(items, page, pageSize, total);
    }

    public async Task<long> ReversePaymentAsync(long paymentId, ReversePaymentRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("PaymentId", paymentId); p.Add("ReceiptNumber", request.ReceiptNumber);
        p.Add("Reason", request.Reason); p.Add("RecordedByUserId", actorUserId);
        p.Add("ReversalId", dbType: DbType.Int64, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_ReversePayment", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<long>("ReversalId");
    }

    public async Task<PageResult<LeaveRow>> GetLeavesAsync(int? studentId, string? status, string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM yys.LeaveRequests lr JOIN yys.Students s ON s.StudentId=lr.StudentId
            WHERE (@StudentId IS NULL OR lr.StudentId=@StudentId)
              AND (@Status IS NULL OR lr.Status=@Status)
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%'
                   OR lr.Reason LIKE N'%' + @Search + N'%');
            SELECT lr.LeaveRequestId,lr.StudentId,s.StudentNumber,s.FirstName,s.LastName,
                   lr.StartsAtUtc,lr.EndsAtUtc,lr.Reason,lr.Status,lr.ReviewNote,lr.RequestedAtUtc
            FROM yys.LeaveRequests lr JOIN yys.Students s ON s.StudentId=lr.StudentId
            WHERE (@StudentId IS NULL OR lr.StudentId=@StudentId)
              AND (@Status IS NULL OR lr.Status=@Status)
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%'
                   OR lr.Reason LIKE N'%' + @Search + N'%')
            ORDER BY CASE WHEN lr.Status=N'Pending' THEN 0 ELSE 1 END,lr.StartsAtUtc,lr.LeaveRequestId
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            StudentId = studentId, Status = string.IsNullOrWhiteSpace(status) ? null : status,
            Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<LeaveRow>()).AsList();
        return new PageResult<LeaveRow>(items, page, pageSize, total);
    }

    public async Task<long> RequestLeaveAsync(int studentId, RequestLeaveRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("StudentId", studentId); p.Add("StartsAtUtc", request.StartsAtUtc);
        p.Add("EndsAtUtc", request.EndsAtUtc); p.Add("Reason", request.Reason);
        p.Add("LeaveRequestId", dbType: DbType.Int64, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_RequestLeave", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<long>("LeaveRequestId");
    }

    public async Task ReviewLeaveAsync(long leaveRequestId, ReviewLeaveRequest request, int reviewerUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, reviewerUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_ReviewLeave", new { LeaveRequestId = leaveRequestId, Decision = request.Decision, ReviewerUserId = reviewerUserId, ReviewNote = request.ReviewNote }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task CancelLeaveAsync(long leaveRequestId, int studentId, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_CancelLeave", new { LeaveRequestId = leaveRequestId, StudentId = studentId }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task<PageResult<AccessLogRow>> GetAccessLogsAsync(int? studentId, DateOnly? from, DateOnly? to, string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM yys.AccessLogs a JOIN yys.Students s ON s.StudentId=a.StudentId
            WHERE (@StudentId IS NULL OR a.StudentId=@StudentId)
              AND (@FromDate IS NULL OR a.OccurredAtUtc>=CONVERT(DATETIME2,@FromDate))
              AND (@ToDate IS NULL OR a.OccurredAtUtc<DATEADD(DAY,1,CONVERT(DATETIME2,@ToDate)))
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%'
                   OR a.Note LIKE N'%' + @Search + N'%');
            SELECT a.AccessLogId,a.StudentId,s.StudentNumber,s.FirstName,s.LastName,
                   a.EventType,a.OccurredAtUtc,a.Note
            FROM yys.AccessLogs a JOIN yys.Students s ON s.StudentId=a.StudentId
            WHERE (@StudentId IS NULL OR a.StudentId=@StudentId)
              AND (@FromDate IS NULL OR a.OccurredAtUtc>=CONVERT(DATETIME2,@FromDate))
              AND (@ToDate IS NULL OR a.OccurredAtUtc<DATEADD(DAY,1,CONVERT(DATETIME2,@ToDate)))
              AND (@Search IS NULL OR s.StudentNumber LIKE N'%' + @Search + N'%'
                   OR s.FirstName LIKE N'%' + @Search + N'%' OR s.LastName LIKE N'%' + @Search + N'%'
                   OR a.Note LIKE N'%' + @Search + N'%')
            ORDER BY a.OccurredAtUtc DESC,a.AccessLogId DESC
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            StudentId = studentId, FromDate = from, ToDate = to, Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(),
            Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<AccessLogRow>()).AsList();
        return new PageResult<AccessLogRow>(items, page, pageSize, total);
    }

    public async Task<long> RecordAccessAsync(RecordAccessRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("StudentId", request.StudentId); p.Add("EventType", request.EventType);
        p.Add("RecordedByUserId", actorUserId); p.Add("Note", request.Note); p.Add("OccurredAtUtc", request.OccurredAtUtc);
        p.Add("AccessLogId", dbType: DbType.Int64, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_RecordEntryExit", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<long>("AccessLogId");
    }

    public async Task<PageResult<EmployeeRow>> GetEmployeesAsync(string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*) FROM yys.Employees e
            WHERE @Search IS NULL OR e.EmployeeNumber LIKE N'%' + @Search + N'%'
               OR e.FirstName LIKE N'%' + @Search + N'%' OR e.LastName LIKE N'%' + @Search + N'%'
               OR e.Email LIKE N'%' + @Search + N'%';
            SELECT e.EmployeeId,e.EmployeeNumber,e.FirstName,e.LastName,e.Email,e.Phone,
                   p.NameTr AS PositionName,e.EmploymentStatus,assignment.Name AS DormitoryName,
                   assignment.DutyDescription
            FROM yys.Employees e JOIN yys.Positions p ON p.PositionId=e.PositionId
            OUTER APPLY (
                SELECT TOP (1) d.Name,ea.DutyDescription
                FROM yys.EmployeeAssignments ea JOIN yys.Dormitories d ON d.DormitoryId=ea.DormitoryId
                WHERE ea.EmployeeId=e.EmployeeId AND ea.EndsOn IS NULL
                ORDER BY ea.StartsOn DESC,ea.EmployeeAssignmentId DESC
            ) assignment
            WHERE @Search IS NULL OR e.EmployeeNumber LIKE N'%' + @Search + N'%'
               OR e.FirstName LIKE N'%' + @Search + N'%' OR e.LastName LIKE N'%' + @Search + N'%'
               OR e.Email LIKE N'%' + @Search + N'%'
            ORDER BY e.LastName,e.FirstName,e.EmployeeId
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<EmployeeRow>()).AsList();
        return new PageResult<EmployeeRow>(items, page, pageSize, total);
    }

    public async Task<int> CreateEmployeeAsync(CreateEmployeeRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("EmployeeNumber", request.EmployeeNumber); p.Add("FirstName", request.FirstName);
        p.Add("LastName", request.LastName); p.Add("Email", request.Email); p.Add("Phone", request.Phone);
        p.Add("PositionId", request.PositionId); p.Add("HiredOn", request.HiredOn);
        p.Add("DormitoryId", request.DormitoryId); p.Add("AssignmentStartsOn", request.AssignmentStartsOn);
        p.Add("DutyDescription", request.DutyDescription);
        p.Add("EmployeeId", dbType: DbType.Int32, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_CreateEmployee", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<int>("EmployeeId");
    }

    public async Task UpdateEmployeeAssignmentAsync(int employeeId, UpdateEmployeeAssignmentRequest request, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_UpdateEmployeeAssignment", new { EmployeeId = employeeId, request.DormitoryId, request.StartsOn, request.DutyDescription }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task SetEmployeeStatusAsync(int employeeId, string status, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_SetEmployeeStatus", new { EmployeeId = employeeId, EmploymentStatus = status }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task<long> ProcessDepartureAsync(int studentId, DateTime departedAtUtc, string reason, int actorUserId, CancellationToken cancellationToken)
    {
        if (departedAtUtc.Kind != DateTimeKind.Utc) throw new ArgumentException("Ayrılma zamanı UTC olmalıdır.");
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("StudentId", studentId); p.Add("DepartedAtUtc", departedAtUtc);
        p.Add("Reason", reason); p.Add("ProcessedByUserId", actorUserId);
        p.Add("DepartureId", dbType: DbType.Int64, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_ProcessDeparture", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<long>("DepartureId");
    }

    public async Task<IReadOnlyList<OccupancyRow>> GetOccupancyAsync(int? dormitoryId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        return (await db.QueryAsync<OccupancyRow>(Proc("yys.usp_GetOccupancyReport", new { DormitoryId = dormitoryId }, cancellationToken))).AsList();
    }

    public async Task<IReadOnlyList<FinancialDayRow>> GetFinancialReportAsync(DateOnly from, DateOnly to, int? dormitoryId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        return (await db.QueryAsync<FinancialDayRow>(Proc("yys.usp_GetFinancialReport", new { FromDate = from, ToDate = to, DormitoryId = dormitoryId }, cancellationToken))).AsList();
    }

    public async Task<PageResult<UserRow>> GetUsersAsync(string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*) FROM yys.Users u
            WHERE @Search IS NULL OR u.UserName LIKE N'%' + @Search + N'%' OR u.Email LIKE N'%' + @Search + N'%';
            SELECT u.UserId,u.UserName,u.Email,u.IsActive,
                   COALESCE(STRING_AGG(r.NameTr,N', '),N'') AS Roles
            FROM yys.Users u LEFT JOIN yys.UserRoles ur ON ur.UserId=u.UserId
            LEFT JOIN yys.Roles r ON r.RoleId=ur.RoleId
            WHERE @Search IS NULL OR u.UserName LIKE N'%' + @Search + N'%' OR u.Email LIKE N'%' + @Search + N'%'
            GROUP BY u.UserId,u.UserName,u.Email,u.IsActive
            ORDER BY u.UserName,u.UserId
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<UserRow>()).AsList();
        return new PageResult<UserRow>(items, page, pageSize, total);
    }

    public async Task<IReadOnlyList<RoleRow>> GetRolesAsync(CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        return (await db.QueryAsync<RoleRow>(Sql("SELECT RoleId,Code,NameTr FROM yys.Roles ORDER BY RoleId;", null, cancellationToken))).AsList();
    }

    public async Task<int> CreateUserAsync(CreateUserRequest request, string passwordHash, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        var p = new DynamicParameters();
        p.Add("UserName", request.UserName); p.Add("Email", request.Email);
        p.Add("PasswordHash", passwordHash); p.Add("RoleCode", request.RoleCode);
        p.Add("UserId", dbType: DbType.Int32, direction: ParameterDirection.Output);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_CreateUser", p, cancellationToken));
            return 0;
        }, cancellationToken);
        return p.Get<int>("UserId");
    }

    public async Task SetUserStatusAsync(int userId, bool isActive, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_SetUserStatus", new { UserId = userId, IsActive = isActive }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task SetUserRoleAsync(int userId, string roleCode, bool assign, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_SetUserRole", new { UserId = userId, RoleCode = roleCode, Assign = assign }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    public async Task<PageResult<AuditRow>> GetAuditLogsAsync(string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM yys.AuditLogs a LEFT JOIN yys.Users u ON u.UserId=a.ActorUserId
            WHERE @Search IS NULL OR u.UserName LIKE N'%' + @Search + N'%'
               OR a.Action LIKE N'%' + @Search + N'%' OR a.EntityName LIKE N'%' + @Search + N'%'
               OR a.EntityKey LIKE N'%' + @Search + N'%' OR a.Summary LIKE N'%' + @Search + N'%';
            SELECT a.AuditLogId,a.ActorUserId,u.UserName AS ActorName,a.Action,a.EntityName,a.EntityKey,a.OccurredAtUtc,a.Summary
            FROM yys.AuditLogs a LEFT JOIN yys.Users u ON u.UserId=a.ActorUserId
            WHERE @Search IS NULL OR u.UserName LIKE N'%' + @Search + N'%'
               OR a.Action LIKE N'%' + @Search + N'%' OR a.EntityName LIKE N'%' + @Search + N'%'
               OR a.EntityKey LIKE N'%' + @Search + N'%' OR a.Summary LIKE N'%' + @Search + N'%'
            ORDER BY a.OccurredAtUtc DESC,a.AuditLogId DESC
            OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;
        await using var db = await connections.OpenAsync(cancellationToken);
        using var grid = await db.QueryMultipleAsync(Sql(sql, new
        {
            Search = string.IsNullOrWhiteSpace(search) ? null : search.Trim(), Page = page, PageSize = pageSize
        }, cancellationToken));
        var total = await grid.ReadSingleAsync<int>();
        var items = (await grid.ReadAsync<AuditRow>()).AsList();
        return new PageResult<AuditRow>(items, page, pageSize, total);
    }

    public async Task<IReadOnlyList<SystemSettingItem>> GetSystemSettingsAsync(CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        const string sql = "SELECT SettingKey,SettingValue,UpdatedAtUtc FROM yys.SystemSettings WHERE SettingKey IN(N'AdmissionsOpen',N'MaximumLeaveDays',N'DepartureRequiresClearance') ORDER BY SettingKey;";
        return (await db.QueryAsync<SystemSettingItem>(Sql(sql, null, cancellationToken))).AsList();
    }

    public async Task SetSystemSettingAsync(string settingKey, string settingValue, int actorUserId, CancellationToken cancellationToken)
    {
        await using var db = await connections.OpenAsync(cancellationToken);
        await InActorContextAsync(db, actorUserId, async () =>
        {
            await db.ExecuteAsync(Proc("yys.usp_SetSystemSetting", new { SettingKey = settingKey, SettingValue = settingValue, UpdatedByUserId = actorUserId }, cancellationToken));
            return 0;
        }, cancellationToken);
    }

    private sealed record DashboardKpi(int TotalStudents, int ActiveResidents, int TotalRooms, int TotalBeds,
        int OccupiedBeds, int AvailableBeds, decimal? OccupancyPercent, decimal MonthlyCollected,
        decimal OutstandingFees, int PendingLeaveRequests);
    private sealed record StudentDashboardHeader(string StudentName, string? DormitoryName, string? BuildingName,
        string? RoomNumber, string? BedLabel, decimal OutstandingBalance, int PendingLeaveRequests);
    private sealed record FeeBalanceSummary(int TotalCount, decimal TotalFees, decimal TotalPaid, decimal TotalBalance);
}

