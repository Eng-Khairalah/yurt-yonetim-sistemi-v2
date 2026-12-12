using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using YYS.Application;

namespace YYS.API;

public sealed record LoginRequest(string UserName, string Password);
public sealed record PasswordChangeRequest(string CurrentPassword, string NewPassword);
public sealed record BootstrapRequest(string Token, string UserName, string Email, string Password);
public sealed record DepartureRequest(DateTime DepartedAtUtc, string Reason);
public sealed record SetEmployeeEmploymentStatusRequest(string EmploymentStatus);

public sealed class AuthUserIdentity(int userId, string userName)
{
    public int UserId { get; } = userId;
    public string UserName { get; } = userName;
}

public static class ApiEndpoints
{
    public static void MapYysEndpoints(this IEndpointRouteBuilder routes, bool development)
    {
        var api = routes.MapGroup("/api/v1").AddEndpointFilter<CsrfEndpointFilter>();
        var auth = api.MapGroup("/auth");
        auth.MapGet("/csrf", (HttpContext context, IAntiforgery antiforgery) =>
        {
            var tokens = antiforgery.GetAndStoreTokens(context);
            return Results.Ok(new { token = tokens.RequestToken });
        }).AllowAnonymous();
        auth.MapPost("/login", LoginAsync).AllowAnonymous().RequireRateLimiting("login");
        auth.MapPost("/logout", async (HttpContext context) =>
        {
            await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.NoContent();
        }).RequireAuthorization();
        auth.MapGet("/me", (ClaimsPrincipal user) => Results.Ok(new
        {
            userId = UserId(user),
            userName = user.Identity?.Name,
            studentId = StudentId(user),
            roles = user.FindAll(ClaimTypes.Role).Select(c => c.Value).Distinct().ToArray()
        })).RequireAuthorization();
        auth.MapPost("/password", ChangePasswordAsync).RequireAuthorization();

        if (development)
            auth.MapPost("/bootstrap", BootstrapAsync).AllowAnonymous().RequireRateLimiting("login");

        api.MapGet("/dashboard", async (HttpContext context, IYysDataStore store, CancellationToken ct) =>
        {
            if (context.User.IsInRole("Student"))
            {
                var studentId = StudentId(context.User);
                if (studentId is null) return Problem(403, "Öğrenci hesabı eşleşmemiş.");
                var studentDashboard = await store.GetStudentDashboardAsync(studentId.Value, ct);
                return studentDashboard is null ? Problem(404, "Öğrenci bulunamadı.") : Results.Ok(studentDashboard);
            }
            return Results.Ok(await store.GetDashboardAsync(ct));
        }).RequireAuthorization("studentOrStaff");

        api.MapGet("/students", async (HttpContext context, IYysDataStore store, string? search,
            int page = 1, int pageSize = 25, CancellationToken ct = default) =>
        {
            var ownId = context.User.IsInRole("Student") ? StudentId(context.User) : null;
            if (context.User.IsInRole("Student") && ownId is null) return Problem(403, "Öğrenci hesabı eşleşmemiş.");
            return Results.Ok(await store.GetStudentsAsync(search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ownId, ct));
        }).RequireAuthorization("students");
        api.MapGet("/lookups/universities", async (IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetUniversitiesAsync(ct))).RequireAuthorization("students");
        api.MapGet("/lookups/departments", async (int universityId, IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetDepartmentsAsync(universityId, ct))).RequireAuthorization("students");
        api.MapGet("/lookups/students", async (HttpContext context, IYysDataStore store, CancellationToken ct,
            string? search, string? placement, int page = 1, int pageSize = 10) =>
        {
            var ownId = context.User.IsInRole("Student") ? StudentId(context.User) : null;
            if (context.User.IsInRole("Student") && ownId is null) return Problem(403, "Öğrenci hesabı eşleşmemiş.");
            if (placement is not (null or "placed" or "unplaced")) return Problem(400, "Öğrenci atama filtresi geçersiz.");
            return Results.Ok(await store.GetStudentLookupsAsync(search, placement, Math.Max(1, page), Math.Clamp(pageSize, 1, 50), ownId, ct));
        }).RequireAuthorization("studentOrStaff");
        api.MapGet("/students/{studentId:int}", async (HttpContext context, int studentId, IYysDataStore store, CancellationToken ct) =>
        {
            if (context.User.IsInRole("Student") && StudentId(context.User) != studentId) return Problem(403, "Bu öğrenci kaydına erişim izniniz yok.");
            var student = await store.GetStudentAsync(studentId, ct);
            return student is null ? Problem(404, "Öğrenci bulunamadı.") : Results.Ok(student);
        }).RequireAuthorization("students");
        api.MapGet("/students/{studentId:int}/history", async (HttpContext context, int studentId, IYysDataStore store, CancellationToken ct) =>
        {
            if (context.User.IsInRole("Student") && StudentId(context.User) != studentId) return Problem(403, "Bu öğrenci kaydına erişim izniniz yok.");
            var student = await store.GetStudentAsync(studentId, ct);
            return student is null ? Problem(404, "Öğrenci bulunamadı.") : Results.Ok(await store.GetStudentHistoryAsync(studentId, ct));
        }).RequireAuthorization("students");
        api.MapPost("/students", async (HttpContext context, CreateStudentRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (!ValidStudent(request, out var message)) return Problem(400, message);
            var id = await store.CreateStudentAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/students/{id}", new { studentId = id });
        }).RequireAuthorization("studentOperations");
        api.MapPut("/students/{studentId:int}", async (HttpContext context, int studentId, UpdateStudentRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (!ValidStudentFields(request.FirstName, request.LastName, request.Email, out var message)) return Problem(400, message);
            if (request.DateOfBirth is { } dateOfBirth && dateOfBirth > DateOnly.FromDateTime(DateTime.UtcNow)) return Problem(400, "Doğum tarihi bugünden ileri olamaz.");
            await store.UpdateStudentAsync(studentId, request, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("studentOperations");
        api.MapPost("/students/{studentId:int}/account", async (HttpContext context, int studentId, CreateStudentAccountRequest request, IYysDataStore store, IPasswordHasher<AuthUserIdentity> hasher, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.UserName) || request.UserName.Trim().Length < 3 || request.UserName.Length > 80
                || string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 12)
                return Problem(400, "Kullanıcı adı 3-80, parola en az 12 karakter olmalıdır.");
            await store.CreateStudentAccountAsync(studentId, request, hasher.HashPassword(new AuthUserIdentity(0, request.UserName), request.Password), UserId(context.User), ct);
            return Results.Created($"/api/v1/students/{studentId}", new { studentId, userName = request.UserName });
        }).RequireAuthorization("studentOperations");
        api.MapPut("/students/{studentId:int}/status", async (HttpContext context, int studentId, SetStudentStatusRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.Status is not ("Active" or "Suspended" or "Inactive")) return Problem(400, "Durum Active, Suspended veya Inactive olmalıdır. Ayrılış durumu ayrılış işlemiyle kaydedilir.");
            await store.SetStudentStatusAsync(studentId, request.Status, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("studentOperations");

        api.MapGet("/rooms", async (int? dormitoryId, string? search, IYysDataStore store, CancellationToken ct,
            int page = 1, int pageSize = 25) =>
            Results.Ok(await store.GetRoomsAsync(dormitoryId, search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct))).RequireAuthorization("housing");
        api.MapGet("/housing/summary", async (IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetHousingSummaryAsync(ct))).RequireAuthorization("housing");
        api.MapGet("/infrastructure/catalog", async (IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetInfrastructureCatalogAsync(ct))).RequireAuthorization("housing");
        api.MapGet("/beds", async (int? dormitoryId, string? search, IYysDataStore store, CancellationToken ct,
            int page = 1, int pageSize = 25) =>
            Results.Ok(await store.GetManagedBedsAsync(dormitoryId, search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct))).RequireAuthorization("housing");
        api.MapGet("/beds/available", async (int? dormitoryId, string? search, IYysDataStore store, CancellationToken ct,
            int page = 1, int pageSize = 10) =>
            Results.Ok(await store.GetAvailableBedsAsync(search, Math.Max(1, page), Math.Clamp(pageSize, 1, 50), dormitoryId, ct))).RequireAuthorization("housing");
        api.MapPost("/dormitories", async (HttpContext context, CreateDormitoryRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Address) || string.IsNullOrWhiteSpace(request.City)) return Problem(400, "Yurt adı, adresi ve şehri zorunludur.");
            var id = await store.CreateDormitoryAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/dormitories/{id}", new { dormitoryId = id });
        }).RequireAuthorization("housing");
        api.MapPost("/buildings", async (HttpContext context, CreateBuildingRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.DormitoryId <= 0 || string.IsNullOrWhiteSpace(request.Name)) return Problem(400, "Yurt ve bina adı zorunludur.");
            var id = await store.CreateBuildingAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/buildings/{id}", new { buildingId = id });
        }).RequireAuthorization("housing");
        api.MapPost("/floors", async (HttpContext context, CreateFloorRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.BuildingId <= 0 || request.FloorNumber < 0) return Problem(400, "Bina ve sıfır veya daha büyük kat numarası zorunludur.");
            var id = await store.CreateFloorAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/floors/{id}", new { floorId = id });
        }).RequireAuthorization("housing");
        api.MapPost("/rooms", async (HttpContext context, CreateRoomRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.FloorId <= 0 || request.RoomTypeId <= 0 || string.IsNullOrWhiteSpace(request.RoomNumber) || request.BedCount is < 1 or > 12) return Problem(400, "Kat, oda türü, oda numarası ve 1–12 arası yatak sayısı zorunludur.");
            var id = await store.CreateRoomAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/rooms/{id}", new { roomId = id });
        }).RequireAuthorization("housing");
        api.MapPut("/rooms/{roomId:int}/operational-state", async (HttpContext context, int roomId, SetRoomOperationalStateRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.MaintenanceStatus is not ("Operational" or "Maintenance" or "OutOfService")) return Problem(400, "Geçersiz oda durumu.");
            await store.SetRoomOperationalStateAsync(roomId, request, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("housing");
        api.MapPut("/beds/{bedId:int}/state", async (HttpContext context, int bedId, SetBedStateRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.Status is not ("Available" or "Maintenance" or "OutOfService")) return Problem(400, "Geçersiz yatak durumu.");
            await store.SetBedStateAsync(bedId, request.Status, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("housing");
        api.MapPost("/placements", async (HttpContext context, CreatePlacementRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            var id = await store.AssignStudentAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/placements/{id}", new { placementId = id });
        }).RequireAuthorization("housing");
        api.MapPost("/transfers", async (HttpContext context, TransferRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.Reason)) return Problem(400, "Oda değişikliği nedeni zorunludur.");
            var id = await store.TransferStudentAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/transfers/{id}", new { placementId = id });
        }).RequireAuthorization("housing");

        api.MapGet("/fees/types", async (IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetFeeTypesAsync(ct))).RequireAuthorization("accounting");
        api.MapGet("/fees/balances", async (HttpContext context, int? studentId, string? search,
            IYysDataStore store, CancellationToken ct, int page = 1, int pageSize = 25) =>
        {
            var scopedId = context.User.IsInRole("Student") ? StudentId(context.User) : studentId;
            if (context.User.IsInRole("Student") && scopedId is null) return Problem(403, "Öğrenci hesabı eşleşmemiş.");
            return Results.Ok(await store.GetBalancesAsync(scopedId, search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct));
        }).RequireAuthorization("studentOrStaff");
        api.MapPost("/fees", async (HttpContext context, CreateFeeRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.Amount <= 0) return Problem(400, "Ücret sıfırdan büyük olmalıdır.");
            var id = await store.CreateFeeAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/fees/balances?studentId={request.StudentId}", new { studentFeeId = id });
        }).RequireAuthorization("accounting");
        api.MapPost("/payments", async (HttpContext context, RecordPaymentRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.Amount <= 0 || string.IsNullOrWhiteSpace(request.ReceiptNumber)) return Problem(400, "Tutar ve makbuz numarası zorunludur.");
            var id = await store.RecordPaymentAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/payments/{id}", new { paymentId = id });
        }).RequireAuthorization("accounting");
        api.MapGet("/payments", async (HttpContext context, int? studentId, string? search, IYysDataStore store,
            CancellationToken ct, int page = 1, int pageSize = 25) =>
        {
            var scopedId = context.User.IsInRole("Student") ? StudentId(context.User) : studentId;
            if (context.User.IsInRole("Student") && scopedId is null) return Problem(403, "Öğrenci hesabı eşleşmemiş.");
            return Results.Ok(await store.GetPaymentsAsync(scopedId, search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct));
        }).RequireAuthorization("accountingOrStudent");
        api.MapPost("/payments/{paymentId:long}/reversal", async (HttpContext context, long paymentId, ReversePaymentRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.ReceiptNumber) || request.ReceiptNumber.Length > 40
                || string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < 2 || request.Reason.Length > 240)
                return Problem(400, "Yeni makbuz numarası ve 2-240 karakterlik düzeltme nedeni zorunludur.");
            var id = await store.ReversePaymentAsync(paymentId, request, UserId(context.User), ct);
            return Results.Created($"/api/v1/payments/{id}", new { reversalId = id });
        }).RequireAuthorization("accounting");

        api.MapGet("/leaves", async (HttpContext context, string? status, int? studentId, string? search,
            IYysDataStore store, CancellationToken ct, int page = 1, int pageSize = 25) =>
        {
            var ownId = context.User.IsInRole("Student") ? StudentId(context.User) : studentId;
            if (context.User.IsInRole("Student") && ownId is null) return Problem(403, "Öğrenci hesabı eşleşmemiş.");
            return Results.Ok(await store.GetLeavesAsync(ownId, status, search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct));
        }).RequireAuthorization("studentOrStaff");
        api.MapPost("/leaves", async (HttpContext context, RequestLeaveRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            var studentId = StudentId(context.User);
            if (!context.User.IsInRole("Student") || studentId is null) return Problem(403, "İzin başvurusunu yalnızca öğrenci hesabı gönderebilir.");
            if (request.EndsAtUtc <= request.StartsAtUtc || string.IsNullOrWhiteSpace(request.Reason)) return Problem(400, "Tarih aralığı ve izin nedeni geçerli olmalıdır.");
            var id = await store.RequestLeaveAsync(studentId.Value, request, UserId(context.User), ct);
            return Results.Created($"/api/v1/leaves/{id}", new { leaveRequestId = id });
        }).RequireAuthorization();
        api.MapPost("/leaves/{leaveRequestId:long}/review", async (HttpContext context, long leaveRequestId, ReviewLeaveRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.Decision is not ("Approved" or "Rejected")) return Problem(400, "Karar Approved veya Rejected olmalıdır.");
            await store.ReviewLeaveAsync(leaveRequestId, request, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("studentOperations");
        api.MapPost("/leaves/{leaveRequestId:long}/cancel", async (HttpContext context, long leaveRequestId, IYysDataStore store, CancellationToken ct) =>
        {
            var studentId = StudentId(context.User);
            if (!context.User.IsInRole("Student") || studentId is null) return Problem(403, "İzin iptalini yalnızca öğrenci hesabı yapabilir.");
            await store.CancelLeaveAsync(leaveRequestId, studentId.Value, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization();

        api.MapGet("/access-logs", async (HttpContext context, int? studentId, DateOnly? from, DateOnly? to,
            string? search, IYysDataStore store, CancellationToken ct, int page = 1, int pageSize = 25) =>
        {
            var scopedId = context.User.IsInRole("Student") ? StudentId(context.User) : studentId;
            if (context.User.IsInRole("Student") && scopedId is null) return Problem(403, "Öğrenci hesabı eşleşmemiş.");
            return Results.Ok(await store.GetAccessLogsAsync(scopedId, from, to, search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct));
        }).RequireAuthorization("studentOrStaff");
        api.MapPost("/access-logs", async (HttpContext context, RecordAccessRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.EventType is not ("Entry" or "Exit")) return Problem(400, "Olay Entry veya Exit olmalıdır.");
            var id = await store.RecordAccessAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/access-logs/{id}", new { accessLogId = id });
        }).RequireAuthorization("security");

        api.MapGet("/employees", async (string? search, IYysDataStore store, CancellationToken ct, int page = 1, int pageSize = 25) =>
            Results.Ok(await store.GetEmployeesAsync(search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct))).RequireAuthorization("manager");
        api.MapPost("/employees", async (HttpContext context, CreateEmployeeRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.EmployeeNumber) || string.IsNullOrWhiteSpace(request.FirstName)
                || string.IsNullOrWhiteSpace(request.LastName) || !new EmailAddressAttribute().IsValid(request.Email)
                || string.IsNullOrWhiteSpace(request.DutyDescription) || request.PositionId <= 0 || request.DormitoryId <= 0)
                return Problem(400, "Personel, görev, pozisyon ve yurt bilgileri zorunludur.");
            var id = await store.CreateEmployeeAsync(request, UserId(context.User), ct);
            return Results.Created($"/api/v1/employees/{id}", new { employeeId = id });
        }).RequireAuthorization("manager");
        api.MapPut("/employees/{employeeId:int}/assignment", async (HttpContext context, int employeeId, UpdateEmployeeAssignmentRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.DutyDescription) || request.DormitoryId <= 0)
                return Problem(400, "Yurt ve görev açıklaması zorunludur.");
            await store.UpdateEmployeeAssignmentAsync(employeeId, request, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("manager");
        api.MapPut("/employees/{employeeId:int}/status", async (HttpContext context, int employeeId, SetEmployeeEmploymentStatusRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.EmploymentStatus is not ("Active" or "Inactive" or "OnLeave")) return Problem(400, "Geçersiz personel durumu.");
            await store.SetEmployeeStatusAsync(employeeId, request.EmploymentStatus, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("manager");
        api.MapGet("/lookups/dormitories", async (IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetDormitoriesAsync(ct))).RequireAuthorization("manager");
        api.MapGet("/lookups/positions", async (IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetPositionsAsync(ct))).RequireAuthorization("manager");
        api.MapPost("/departures/{studentId:int}", async (HttpContext context, int studentId, DepartureRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.Reason) || request.DepartedAtUtc.Kind != DateTimeKind.Utc)
                return Problem(400, "Ayrılma nedeni ve UTC tarih bilgisi zorunludur.");
            var id = await store.ProcessDepartureAsync(studentId, request.DepartedAtUtc, request.Reason, UserId(context.User), ct);
            return Results.Created($"/api/v1/departures/{id}", new { departureId = id });
        }).RequireAuthorization("studentOperations");

        api.MapGet("/reports/occupancy", async (int? dormitoryId, IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetOccupancyAsync(dormitoryId, ct))).RequireAuthorization("manager");
        api.MapGet("/reports/financial", async (DateOnly from, DateOnly to, int? dormitoryId, IYysDataStore store, CancellationToken ct) =>
        {
            if (to < from) return Problem(400, "Bitiş tarihi başlangıç tarihinden önce olamaz.");
            return Results.Ok(await store.GetFinancialReportAsync(from, to, dormitoryId, ct));
        }).RequireAuthorization("accounting");

        api.MapGet("/users", async (IYysDataStore store, CancellationToken ct, string? search, int page = 1, int pageSize = 25) =>
            Results.Ok(await store.GetUsersAsync(search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct))).RequireAuthorization("administrator");
        api.MapGet("/roles", async (IYysDataStore store, CancellationToken ct) => Results.Ok(await store.GetRolesAsync(ct))).RequireAuthorization("administrator");
        api.MapPost("/users", CreateUserAsync).RequireAuthorization("administrator");
        api.MapPut("/users/{userId:int}/status", async (HttpContext context, int userId, SetUserStatusRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            await store.SetUserStatusAsync(userId, request.IsActive, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("administrator");
        api.MapPut("/users/{userId:int}/roles", async (HttpContext context, int userId, SetUserRoleRequest request, bool assign, IYysDataStore store, CancellationToken ct) =>
        {
            if (request.RoleCode == "Student") return Problem(400, "Öğrenci rolü yalnızca öğrenci profiline bağlı portal hesabıyla yönetilir.");
            await store.SetUserRoleAsync(userId, request.RoleCode, assign, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("administrator");
        api.MapGet("/audit-logs", async (IYysDataStore store, CancellationToken ct, string? search, int page = 1, int pageSize = 25) =>
            Results.Ok(await store.GetAuditLogsAsync(search, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), ct)))
            .RequireAuthorization("administrator");
        api.MapGet("/settings", async (IYysDataStore store, CancellationToken ct) =>
            Results.Ok(await store.GetSystemSettingsAsync(ct))).RequireAuthorization("administrator");
        api.MapPut("/settings/{settingKey}", async (HttpContext context, string settingKey, SetSystemSettingRequest request, IYysDataStore store, CancellationToken ct) =>
        {
            await store.SetSystemSettingAsync(settingKey, request.SettingValue, UserId(context.User), ct);
            return Results.NoContent();
        }).RequireAuthorization("administrator");
    }

    private static async Task<IResult> LoginAsync(LoginRequest request, HttpContext context, IYysDataStore store,
        IPasswordHasher<AuthUserIdentity> hasher, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.UserName) || string.IsNullOrWhiteSpace(request.Password))
            return Problem(400, "Kullanıcı adı ve parola zorunludur.");
        var rows = await store.GetLoginRowsAsync(request.UserName.Trim(), ct);
        var account = rows.FirstOrDefault();
        if (account is null || !account.IsActive || account.LockoutUntilUtc > DateTime.UtcNow)
            return Problem(401, "Kullanıcı adı veya parola geçersiz.");
        var subject = new AuthUserIdentity(account.UserId, account.UserName);
        var verification = hasher.VerifyHashedPassword(subject, account.PasswordHash, request.Password);
        if (verification == PasswordVerificationResult.Failed)
        {
            await store.RecordLoginFailureAsync(account.UserId, ct);
            return Problem(401, "Kullanıcı adı veya parola geçersiz.");
        }
        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
            await store.ChangePasswordAsync(account.UserId, hasher.HashPassword(subject, request.Password), ct);
        await store.RecordLoginSuccessAsync(account.UserId, ct);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, account.UserId.ToString()),
            new(ClaimTypes.Name, account.UserName)
        };
        if (account.StudentId is not null) claims.Add(new Claim("student_id", account.StudentId.Value.ToString()));
        claims.AddRange(rows.Where(r => !string.IsNullOrWhiteSpace(r.RoleCode))
            .Select(r => new Claim(ClaimTypes.Role, r.RoleCode!)).DistinctBy(c => c.Value));
        await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)),
            new AuthenticationProperties { IsPersistent = false, AllowRefresh = true });
        return Results.NoContent();
    }

    private static async Task<IResult> ChangePasswordAsync(PasswordChangeRequest request, HttpContext context,
        IYysDataStore store, IPasswordHasher<AuthUserIdentity> hasher, CancellationToken ct)
    {
        if (request.NewPassword.Length < 12) return Problem(400, "Yeni parola en az 12 karakter olmalıdır.");
        var userName = context.User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(userName)) return Problem(401, "Oturum geçersiz.");
        var rows = await store.GetLoginRowsAsync(userName, ct);
        var account = rows.FirstOrDefault();
        if (account is null) return Problem(401, "Oturum geçersiz.");
        var identity = new AuthUserIdentity(account.UserId, account.UserName);
        if (hasher.VerifyHashedPassword(identity, account.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
            return Problem(400, "Mevcut parola hatalı.");
        await store.ChangePasswordAsync(account.UserId, hasher.HashPassword(identity, request.NewPassword), ct);
        return Results.NoContent();
    }

    private static async Task<IResult> BootstrapAsync(BootstrapRequest request, HttpContext context,
        IConfiguration configuration, IYysDataStore store, IPasswordHasher<AuthUserIdentity> hasher,
        CancellationToken ct)
    {
        if (context.Connection.RemoteIpAddress is not { } remote || !System.Net.IPAddress.IsLoopback(remote))
            return Problem(403, "İlk yönetici kurulumu yalnızca yerel makineden yapılabilir.");
        var expectedToken = configuration["YYS_BOOTSTRAP_TOKEN"];
        if (string.IsNullOrEmpty(expectedToken) || !CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(expectedToken), Encoding.UTF8.GetBytes(request.Token ?? string.Empty)))
            return Problem(403, "Kurulum anahtarı geçersiz.");
        if (!ValidUser(request.UserName, request.Email, request.Password, out var message)) return Problem(400, message);
        var subject = new AuthUserIdentity(0, request.UserName);
        await store.BootstrapAdminAsync(request.UserName, request.Email,
            hasher.HashPassword(subject, request.Password), ct);
        return Results.Created("/api/v1/auth/me", new { userName = request.UserName, role = "SystemAdministrator" });
    }

    private static async Task<IResult> CreateUserAsync(HttpContext context, CreateUserRequest request,
        IYysDataStore store, IPasswordHasher<AuthUserIdentity> hasher, CancellationToken ct)
    {
        if (request.RoleCode == "Student") return Problem(400, "Öğrenci hesapları öğrenci profilinden oluşturulmalıdır.");
        if (!ValidUser(request.UserName, request.Email, request.Password, out var message)) return Problem(400, message);
        var subject = new AuthUserIdentity(0, request.UserName);
        var id = await store.CreateUserAsync(request, hasher.HashPassword(subject, request.Password), UserId(context.User), ct);
        return Results.Created($"/api/v1/users/{id}", new { userId = id });
    }

    private static bool ValidStudent(CreateStudentRequest request, out string message)
    {
        if (request.DateOfBirth is { } dateOfBirth && dateOfBirth > DateOnly.FromDateTime(DateTime.UtcNow))
        {
            message = "Doğum tarihi bugünden ileri olamaz.";
            return false;
        }
        if (!ValidStudentFields(request.FirstName, request.LastName, request.Email, out message)) return false;
        if (string.IsNullOrWhiteSpace(request.StudentNumber) || request.UniversityId <= 0)
        {
            message = "Öğrenci numarası ve üniversite zorunludur.";
            return false;
        }
        return true;
    }

    private static bool ValidStudentFields(string firstName, string lastName, string email, out string message)
    {
        if (string.IsNullOrWhiteSpace(firstName) || string.IsNullOrWhiteSpace(lastName))
        {
            message = "Ad ve soyad zorunludur.";
            return false;
        }
        if (!new EmailAddressAttribute().IsValid(email))
        {
            message = "Geçerli bir e-posta adresi girin.";
            return false;
        }
        message = string.Empty;
        return true;
    }

    private static bool ValidUser(string userName, string email, string password, out string message)
    {
        if (string.IsNullOrWhiteSpace(userName) || !new EmailAddressAttribute().IsValid(email))
        {
            message = "Kullanıcı adı ve geçerli e-posta zorunludur.";
            return false;
        }
        if (password.Length < 12)
        {
            message = "Parola en az 12 karakter olmalıdır.";
            return false;
        }
        message = string.Empty;
        return true;
    }

    private static int UserId(ClaimsPrincipal user) =>
        int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;

    private static int? StudentId(ClaimsPrincipal user) =>
        int.TryParse(user.FindFirstValue("student_id"), out var id) ? id : null;

    private static IResult Problem(int status, string detail) =>
        Results.Problem(title: status == 403 ? "Erişim reddedildi." : "İstek tamamlanamadı.", detail: detail, statusCode: status);
}

