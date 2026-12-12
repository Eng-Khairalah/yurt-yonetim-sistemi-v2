using Microsoft.Data.SqlClient;
using System.Data;
using System.Data.Common;
using YYS.Application;
using YYS.Infrastructure;

namespace YYS.IntegrationTests;

public sealed class SqlServerFactAttribute : FactAttribute
{
    public SqlServerFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")))
            Skip = "YYS_TEST_CONNECTION is not set; SQL Server integration tests require a configured disposable test database.";
    }
}

public sealed class SqlContractTests
{
    [SqlServerFact]
    public async Task InitializedDatabaseContainsTheRequiredAcademicObjects()
    {
        var connectionString = Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")!;
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT
              (SELECT COUNT(*) FROM sys.tables WHERE schema_id=SCHEMA_ID(N'yys')) AS TableCount,
              (SELECT COUNT(*) FROM sys.views WHERE schema_id=SCHEMA_ID(N'yys')) AS ViewCount,
              (SELECT COUNT(*) FROM sys.procedures WHERE schema_id=SCHEMA_ID(N'yys')) AS ProcedureCount,
              (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1 AND OBJECT_SCHEMA_NAME(parent_id)=N'yys') AS TriggerCount,
              (SELECT COUNT(*) FROM sys.columns WHERE object_id=OBJECT_ID(N'yys.Students') AND name=N'DateOfBirth') AS DateOfBirthColumnCount;
            """;
        await using var reader = await command.ExecuteReaderAsync();
        Assert.True(await reader.ReadAsync());
        Assert.True(reader.GetInt32(0) >= 20, "Expected the normalized YYS table set.");
        Assert.True(reader.GetInt32(1) >= 4, "Expected reporting views.");
        Assert.True(reader.GetInt32(2) >= 10, "Expected stored procedure workflows.");
        Assert.True(reader.GetInt32(3) >= 5, "Expected integrity and audit triggers.");
        Assert.Equal(1, reader.GetInt32(4));
    }

    [SqlServerFact]
    public async Task StudentAndFeeReadModelsMapSqlServerDateColumns()
    {
        var connectionString = Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")!;
        var store = new SqlYysDataStore(new SqlTestConnectionFactory(connectionString));
        var page = await store.GetStudentsAsync(null, 1, 5, null, CancellationToken.None);

        Assert.NotEmpty(page.Items);
        Assert.IsType<DateOnly>(page.Items[0].EnrollmentDate);

        var student = await store.GetStudentAsync(page.Items[0].StudentId, CancellationToken.None);
        Assert.NotNull(student);

        var history = await store.GetStudentHistoryAsync(page.Items[0].StudentId, CancellationToken.None);
        Assert.NotEmpty(history.Placements);
        Assert.NotEmpty(history.Fees);

        var balances = await store.GetBalancesAsync(null, null, 1, 25, CancellationToken.None);
        Assert.NotEmpty(balances.Items);
        Assert.IsType<DateOnly>(balances.Items[0].DueDate);
    }

    [SqlServerFact]
    public async Task AvailableBedSearchDoesNotReturnUnmatchedRows()
    {
        var connectionString = Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")!;
        var store = new SqlYysDataStore(new SqlTestConnectionFactory(connectionString));

        var page = await store.GetAvailableBedsAsync($"YYS_NO_MATCH_{Guid.NewGuid():N}", 1, 10, null, CancellationToken.None);

        Assert.Equal(0, page.TotalCount);
        Assert.Empty(page.Items);
    }

    [SqlServerFact]
    public async Task ConcurrentAssignmentsCannotClaimTheSameBed()
    {
        var connectionString = Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")!;
        var token = Guid.NewGuid().ToString("N")[..12];
        var studentIds = new List<int>();
        int bedId;
        int universityId;

        await using (var connection = new SqlConnection(connectionString))
        {
            await connection.OpenAsync();
            await using var command = connection.CreateCommand();
            command.CommandText = """
                SELECT TOP (1) b.BedId, u.UniversityId
                FROM yys.Beds b
                JOIN yys.Rooms r ON r.RoomId=b.RoomId
                JOIN yys.Floors f ON f.FloorId=r.FloorId
                JOIN yys.Buildings bl ON bl.BuildingId=f.BuildingId
                JOIN yys.Dormitories d ON d.DormitoryId=bl.DormitoryId
                CROSS JOIN (SELECT TOP (1) UniversityId FROM yys.Universities WHERE IsActive=1 ORDER BY UniversityId) u
                WHERE b.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational'
                  AND d.IsActive=1 AND bl.IsActive=1 AND f.IsActive=1
                  AND NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.BedId=b.BedId AND p.EndDate IS NULL)
                ORDER BY b.BedId;
                """;
            await using var reader = await command.ExecuteReaderAsync();
            Assert.True(await reader.ReadAsync(), "The seeded test database must contain an available operational bed.");
            bedId = reader.GetInt32(0);
            universityId = reader.GetInt32(1);
        }

        try
        {
            await using (var connection = new SqlConnection(connectionString))
            {
                await connection.OpenAsync();
                await using var command = connection.CreateCommand();
                command.CommandText = """
                    DECLARE @CreatedStudents TABLE (StudentId INT);
                    INSERT yys.Students (StudentNumber,FirstName,LastName,Email,UniversityId,EnrollmentDate,Status)
                    OUTPUT inserted.StudentId INTO @CreatedStudents
                    VALUES
                      (@Number1,N'Test',N'ConcurrencyOne',@Email1,@UniversityId,CONVERT(date,SYSUTCDATETIME()),N'Active'),
                      (@Number2,N'Test',N'ConcurrencyTwo',@Email2,@UniversityId,CONVERT(date,SYSUTCDATETIME()),N'Active');
                    SELECT StudentId FROM @CreatedStudents;
                    """;
                command.Parameters.AddWithValue("@Number1", $"TEST-C-{token}-1");
                command.Parameters.AddWithValue("@Email1", $"test-c-{token}-1@example.test");
                command.Parameters.AddWithValue("@Number2", $"TEST-C-{token}-2");
                command.Parameters.AddWithValue("@Email2", $"test-c-{token}-2@example.test");
                command.Parameters.AddWithValue("@UniversityId", universityId);
                await using var reader = await command.ExecuteReaderAsync();
                while (await reader.ReadAsync()) studentIds.Add(reader.GetInt32(0));
            }

            Assert.Equal(2, studentIds.Count);
            var start = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            var attempts = studentIds.Select(id => TryAssignAsync(connectionString, id, bedId, start.Task)).ToArray();
            start.SetResult(true);
            var results = await Task.WhenAll(attempts);

            Assert.Single(results, result => result is null);
            var conflict = Assert.Single(results, result => result is not null);
            Assert.Contains(conflict.GetValueOrDefault(), new[] { 51112, 51113, 2601, 2627 });

            await using var verify = new SqlConnection(connectionString);
            await verify.OpenAsync();
            await using var verifyCommand = verify.CreateCommand();
            verifyCommand.CommandText = "SELECT COUNT(*) FROM yys.Placements WHERE BedId=@BedId AND EndDate IS NULL;";
            verifyCommand.Parameters.AddWithValue("@BedId", bedId);
            Assert.Equal(1, Convert.ToInt32(await verifyCommand.ExecuteScalarAsync()));
        }
        finally
        {
            if (studentIds.Count > 0)
            {
                await using var cleanup = new SqlConnection(connectionString);
                await cleanup.OpenAsync();
                await using var cleanupCommand = cleanup.CreateCommand();
                cleanupCommand.CommandText = """
                    DELETE FROM yys.Placements WHERE StudentId IN (@Student1,@Student2);
                    DELETE FROM yys.Students WHERE StudentId IN (@Student1,@Student2);
                    """;
                cleanupCommand.Parameters.AddWithValue("@Student1", studentIds[0]);
                cleanupCommand.Parameters.AddWithValue("@Student2", studentIds.Count > 1 ? studentIds[1] : studentIds[0]);
                await cleanupCommand.ExecuteNonQueryAsync();
            }
        }
    }

    [SqlServerFact]
    public async Task ConcurrentAssignmentsCannotPlaceOneStudentInTwoBeds()
    {
        var connectionString = Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")!;
        var token = Guid.NewGuid().ToString("N")[..12];
        var bedIds = await GetAvailableBedIdsAsync(connectionString, 2);
        Assert.Equal(2, bedIds.Count);
        var studentId = await CreateTestStudentAsync(connectionString, token);

        try
        {
            var start = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            var attempts = bedIds.Select(bedId => TryAssignAsync(connectionString, studentId, bedId, start.Task)).ToArray();
            start.SetResult(true);
            var results = await Task.WhenAll(attempts);

            Assert.Single(results, result => result is null);
            var conflict = Assert.Single(results, result => result is not null);
            Assert.Contains(conflict.GetValueOrDefault(), new[] { 51111, 2601, 2627 });

            await using var verify = new SqlConnection(connectionString);
            await verify.OpenAsync();
            await using var verifyCommand = verify.CreateCommand();
            verifyCommand.CommandText = "SELECT COUNT(*) FROM yys.Placements WHERE StudentId=@StudentId AND EndDate IS NULL;";
            verifyCommand.Parameters.AddWithValue("@StudentId", studentId);
            Assert.Equal(1, Convert.ToInt32(await verifyCommand.ExecuteScalarAsync()));
        }
        finally
        {
            await CleanupStudentPlacementsAsync(connectionString, studentId);
        }
    }

    [SqlServerFact]
    public async Task ConcurrentPaymentsCannotExceedOutstandingBalance()
    {
        var connectionString = Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")!;
        var token = Guid.NewGuid().ToString("N")[..12];
        var studentId = await CreateTestStudentAsync(connectionString, token);
        var studentFeeId = await CreateTestFeeAsync(connectionString, studentId, token);

        var start = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        var attempts = Enumerable.Range(1, 2)
            .Select(index => TryRecordPaymentAsync(connectionString, studentFeeId, 75m, $"TEST-P-{token}-{index}", start.Task))
            .ToArray();
        start.SetResult(true);
        var results = await Task.WhenAll(attempts);

        Assert.Single(results, result => result is null);
        Assert.Equal(51263, Assert.Single(results, result => result is not null));

        await using var verify = new SqlConnection(connectionString);
        await verify.OpenAsync();
        await using var verifyCommand = verify.CreateCommand();
        verifyCommand.CommandText = "SELECT COALESCE(SUM(CASE WHEN PaymentKind=N'Payment' THEN Amount ELSE -Amount END),0) FROM yys.Payments WHERE StudentFeeId=@StudentFeeId;";
        verifyCommand.Parameters.AddWithValue("@StudentFeeId", studentFeeId);
        Assert.Equal(75m, Convert.ToDecimal(await verifyCommand.ExecuteScalarAsync()));
        // Payment rows are an immutable ledger, so this dedicated test fixture remains in the isolated verification database.
    }

    [SqlServerFact]
    public async Task ConcurrentTransfersPreserveOneActivePlacementAndTransferHistory()
    {
        var connectionString = Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")!;
        var token = Guid.NewGuid().ToString("N")[..12];
        var bedIds = await GetAvailableBedIdsAsync(connectionString, 3);
        Assert.Equal(3, bedIds.Count);
        var studentId = await CreateTestStudentAsync(connectionString, token);

        try
        {
            await using (var assignConnection = new SqlConnection(connectionString))
            {
                await assignConnection.OpenAsync();
                await using var assign = assignConnection.CreateCommand();
                assign.CommandText = "EXEC yys.usp_AssignStudentToBed @StudentId=@StudentId,@BedId=@BedId,@PlacementId=@PlacementId OUTPUT;";
                assign.Parameters.AddWithValue("@StudentId", studentId);
                assign.Parameters.AddWithValue("@BedId", bedIds[0]);
                assign.Parameters.Add("@PlacementId", SqlDbType.BigInt).Direction = ParameterDirection.Output;
                await assign.ExecuteNonQueryAsync();
            }

            var start = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            var attempts = bedIds.Skip(1)
                .Select(bedId => TryTransferAsync(connectionString, studentId, bedId, start.Task))
                .ToArray();
            start.SetResult(true);
            var results = await Task.WhenAll(attempts);

            Assert.All(results, result => Assert.Null(result));
            await using var verify = new SqlConnection(connectionString);
            await verify.OpenAsync();
            await using var verifyCommand = verify.CreateCommand();
            verifyCommand.CommandText = "SELECT (SELECT COUNT(*) FROM yys.Placements WHERE StudentId=@StudentId AND EndDate IS NULL), (SELECT COUNT(*) FROM yys.RoomTransfers WHERE StudentId=@StudentId);";
            verifyCommand.Parameters.AddWithValue("@StudentId", studentId);
            await using var reader = await verifyCommand.ExecuteReaderAsync();
            Assert.True(await reader.ReadAsync());
            Assert.Equal(1, reader.GetInt32(0));
            Assert.Equal(2, reader.GetInt32(1));
        }
        finally
        {
            await CleanupStudentPlacementsAsync(connectionString, studentId);
        }
    }

    [SqlServerFact]
    public async Task InactiveStudentCannotAuthenticateThroughAnAdditionalRole()
    {
        var connectionString = Environment.GetEnvironmentVariable("YYS_TEST_CONNECTION")!;
        var token = Guid.NewGuid().ToString("N")[..12];
        int? userId = null;
        int? studentId = null;

        try
        {
            await using var connection = new SqlConnection(connectionString);
            await connection.OpenAsync();
            await using var command = connection.CreateCommand();
            command.CommandText = """
                SELECT
                  (SELECT TOP (1) UniversityId FROM yys.Universities WHERE IsActive=1 ORDER BY UniversityId),
                  (SELECT RoleId FROM yys.Roles WHERE Code=N'Student'),
                  (SELECT RoleId FROM yys.Roles WHERE Code=N'DormitoryStaff');
                """;
            await using (var reader = await command.ExecuteReaderAsync())
            {
                Assert.True(await reader.ReadAsync(), "The seeded database must include a university and the required roles.");
                var universityId = reader.GetInt32(0);
                var studentRoleId = reader.GetInt32(1);
                var staffRoleId = reader.GetInt32(2);

                await reader.CloseAsync();
                command.Parameters.Clear();
                command.CommandText = "DECLARE @CreatedUsers TABLE (UserId INT); INSERT yys.Users (UserName,Email,PasswordHash) OUTPUT inserted.UserId INTO @CreatedUsers VALUES (@UserName,@Email,N'test-only-hash'); SELECT UserId FROM @CreatedUsers;";
                command.Parameters.AddWithValue("@UserName", $"test-login-{token}");
                command.Parameters.AddWithValue("@Email", $"test-login-{token}@example.test");
                userId = Convert.ToInt32(await command.ExecuteScalarAsync());

                command.Parameters.Clear();
                command.CommandText = """
                    DECLARE @CreatedStudents TABLE (StudentId INT);
                    INSERT yys.Students (StudentNumber,FirstName,LastName,Email,UniversityId,UserId,EnrollmentDate,Status)
                    OUTPUT inserted.StudentId INTO @CreatedStudents
                    VALUES (@StudentNumber,N'Test',N'InactiveLogin',@StudentEmail,@UniversityId,@UserId,
                            CONVERT(date,SYSUTCDATETIME()),N'Suspended');
                    SELECT StudentId FROM @CreatedStudents;
                    """;
                command.Parameters.AddWithValue("@StudentNumber", $"TEST-L-{token}");
                command.Parameters.AddWithValue("@StudentEmail", $"test-student-{token}@example.test");
                command.Parameters.AddWithValue("@UniversityId", universityId);
                command.Parameters.AddWithValue("@UserId", userId.Value);
                studentId = Convert.ToInt32(await command.ExecuteScalarAsync());

                command.Parameters.Clear();
                command.CommandText = "INSERT yys.UserRoles (UserId,RoleId) VALUES (@UserId,@StudentRoleId),(@UserId,@StaffRoleId);";
                command.Parameters.AddWithValue("@UserId", userId.Value);
                command.Parameters.AddWithValue("@StudentRoleId", studentRoleId);
                command.Parameters.AddWithValue("@StaffRoleId", staffRoleId);
                await command.ExecuteNonQueryAsync();

                command.Parameters.Clear();
                command.CommandText = "EXEC yys.usp_GetUserForLogin @UserName=@UserName;";
                command.Parameters.AddWithValue("@UserName", $"test-login-{token}");
                var returnedRows = 0;
                await using var loginRows = await command.ExecuteReaderAsync();
                while (await loginRows.ReadAsync()) returnedRows++;
                Assert.Equal(0, returnedRows);
            }
        }
        finally
        {
            if (userId.HasValue)
            {
                await using var cleanup = new SqlConnection(connectionString);
                await cleanup.OpenAsync();
                await using var cleanupCommand = cleanup.CreateCommand();
                cleanupCommand.CommandText = """
                    DELETE FROM yys.UserRoles WHERE UserId=@UserId;
                    IF @StudentId IS NOT NULL DELETE FROM yys.Students WHERE StudentId=@StudentId;
                    DELETE FROM yys.Users WHERE UserId=@UserId;
                    """;
                cleanupCommand.Parameters.AddWithValue("@UserId", userId.Value);
                cleanupCommand.Parameters.AddWithValue("@StudentId", (object?)studentId ?? DBNull.Value);
                await cleanupCommand.ExecuteNonQueryAsync();
            }
        }
    }

    private static async Task<int?> TryAssignAsync(string connectionString, int studentId, int bedId, Task start)
    {
        await start;
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = "EXEC yys.usp_AssignStudentToBed @StudentId=@StudentId, @BedId=@BedId, @PlacementId=@PlacementId OUTPUT;";
        command.Parameters.Add("@StudentId", SqlDbType.Int).Value = studentId;
        command.Parameters.Add("@BedId", SqlDbType.Int).Value = bedId;
        command.Parameters.Add("@PlacementId", SqlDbType.BigInt).Direction = ParameterDirection.Output;
        try
        {
            await command.ExecuteNonQueryAsync();
            return null;
        }
        catch (SqlException error)
        {
            return error.Number;
        }
    }

    private static async Task<List<int>> GetAvailableBedIdsAsync(string connectionString, int count)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT TOP (@Count) b.BedId
            FROM yys.Beds b
            JOIN yys.Rooms r ON r.RoomId=b.RoomId
            JOIN yys.Floors f ON f.FloorId=r.FloorId
            JOIN yys.Buildings bl ON bl.BuildingId=f.BuildingId
            JOIN yys.Dormitories d ON d.DormitoryId=bl.DormitoryId
            WHERE b.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational'
              AND f.IsActive=1 AND bl.IsActive=1 AND d.IsActive=1
              AND NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.BedId=b.BedId AND p.EndDate IS NULL)
            ORDER BY b.BedId;
            """;
        command.Parameters.AddWithValue("@Count", count);
        var results = new List<int>();
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync()) results.Add(reader.GetInt32(0));
        return results;
    }

    private static async Task<int> CreateTestStudentAsync(string connectionString, string token)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            DECLARE @CreatedStudents TABLE (StudentId INT);
            INSERT yys.Students (StudentNumber,FirstName,LastName,Email,UniversityId,EnrollmentDate,Status)
            OUTPUT inserted.StudentId INTO @CreatedStudents
            VALUES (@StudentNumber,N'Phase2',N'Concurrency',@Email,
                    (SELECT TOP (1) UniversityId FROM yys.Universities WHERE IsActive=1 ORDER BY UniversityId),
                    CONVERT(date,SYSUTCDATETIME()),N'Active');
            SELECT StudentId FROM @CreatedStudents;
            """;
        command.Parameters.AddWithValue("@StudentNumber", $"TEST-P2-{token}");
        command.Parameters.AddWithValue("@Email", $"test-p2-{token}@example.test");
        return Convert.ToInt32(await command.ExecuteScalarAsync());
    }

    private static async Task<long> CreateTestFeeAsync(string connectionString, int studentId, string token)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = "EXEC yys.usp_CreateStudentFee @StudentId=@StudentId,@FeeTypeId=@FeeTypeId,@Description=@Description,@Amount=@Amount,@DueDate=@DueDate,@StudentFeeId=@StudentFeeId OUTPUT;";
        command.Parameters.AddWithValue("@StudentId", studentId);
        command.Parameters.AddWithValue("@FeeTypeId", Convert.ToInt32(await GetScalarAsync(connection, "SELECT TOP (1) FeeTypeId FROM yys.FeeTypes WHERE IsActive=1 ORDER BY FeeTypeId;")));
        command.Parameters.AddWithValue("@Description", $"Concurrency payment test {token}");
        command.Parameters.Add(new SqlParameter("@Amount", SqlDbType.Decimal) { Precision = 12, Scale = 2, Value = 100m });
        command.Parameters.Add("@DueDate", SqlDbType.Date).Value = DateTime.UtcNow.Date;
        command.Parameters.Add("@StudentFeeId", SqlDbType.BigInt).Direction = ParameterDirection.Output;
        await command.ExecuteNonQueryAsync();
        return Convert.ToInt64(command.Parameters["@StudentFeeId"].Value);
    }

    private static async Task<object?> GetScalarAsync(SqlConnection connection, string sql)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = sql;
        return await command.ExecuteScalarAsync();
    }

    private static async Task<int?> TryTransferAsync(string connectionString, int studentId, int bedId, Task start)
    {
        await start;
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = "EXEC yys.usp_TransferStudent @StudentId=@StudentId,@DestinationBedId=@BedId,@Reason=N'Concurrency verification',@NewPlacementId=@PlacementId OUTPUT;";
        command.Parameters.AddWithValue("@StudentId", studentId);
        command.Parameters.AddWithValue("@BedId", bedId);
        command.Parameters.Add("@PlacementId", SqlDbType.BigInt).Direction = ParameterDirection.Output;
        try
        {
            await command.ExecuteNonQueryAsync();
            return null;
        }
        catch (SqlException error)
        {
            return error.Number;
        }
    }

    private static async Task<int?> TryRecordPaymentAsync(string connectionString, long studentFeeId, decimal amount, string receipt, Task start)
    {
        await start;
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = "EXEC yys.usp_RecordPayment @StudentFeeId=@StudentFeeId,@Amount=@Amount,@PaymentMethod=N'Cash',@ReceiptNumber=@ReceiptNumber,@PaymentId=@PaymentId OUTPUT;";
        command.Parameters.AddWithValue("@StudentFeeId", studentFeeId);
        command.Parameters.Add(new SqlParameter("@Amount", SqlDbType.Decimal) { Precision = 12, Scale = 2, Value = amount });
        command.Parameters.AddWithValue("@ReceiptNumber", receipt);
        command.Parameters.Add("@PaymentId", SqlDbType.BigInt).Direction = ParameterDirection.Output;
        try
        {
            await command.ExecuteNonQueryAsync();
            return null;
        }
        catch (SqlException error)
        {
            return error.Number;
        }
    }

    private static async Task CleanupStudentPlacementsAsync(string connectionString, int studentId)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = "DELETE FROM yys.RoomTransfers WHERE StudentId=@StudentId; DELETE FROM yys.Placements WHERE StudentId=@StudentId; DELETE FROM yys.Students WHERE StudentId=@StudentId;";
        command.Parameters.AddWithValue("@StudentId", studentId);
        await command.ExecuteNonQueryAsync();
    }

    private sealed class SqlTestConnectionFactory(string connectionString) : IConnectionFactory
    {
        public async Task<DbConnection> OpenAsync(CancellationToken cancellationToken)
        {
            var connection = new SqlConnection(connectionString);
            try
            {
                await connection.OpenAsync(cancellationToken);
                return connection;
            }
            catch
            {
                await connection.DisposeAsync();
                throw;
            }
        }
    }
}
