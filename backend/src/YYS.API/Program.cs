using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using YYS.API;
using YYS.Application;
using YYS.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<YysExceptionHandler>();
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-XSRF-TOKEN";
    options.Cookie.Name = ".YYS.AntiForgery";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
});
builder.Services.AddDataProtection();
builder.Services.AddCors(options =>
{
    options.AddPolicy("frontend", policy =>
    {
        var origins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>()
            ?? ["http://localhost:5173"];
        policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
    });
});
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = ".YYS.Session";
        options.Cookie.HttpOnly = true;
        options.Cookie.Path = "/";
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("students", p => p.RequireRole("SystemAdministrator", "DormitoryManager", "DormitoryStaff", "Student"));
    options.AddPolicy("studentOrStaff", p => p.RequireRole("SystemAdministrator", "DormitoryManager", "DormitoryStaff", "AccountingStaff", "SecurityStaff", "Student"));
    options.AddPolicy("studentOperations", p => p.RequireRole("SystemAdministrator", "DormitoryManager", "DormitoryStaff"));
    options.AddPolicy("housing", p => p.RequireRole("SystemAdministrator", "DormitoryManager", "DormitoryStaff"));
    options.AddPolicy("accounting", p => p.RequireRole("SystemAdministrator", "DormitoryManager", "AccountingStaff"));
    options.AddPolicy("accountingOrStudent", p => p.RequireRole("SystemAdministrator", "DormitoryManager", "AccountingStaff", "Student"));
    options.AddPolicy("security", p => p.RequireRole("SystemAdministrator", "DormitoryManager", "DormitoryStaff", "SecurityStaff"));
    options.AddPolicy("manager", p => p.RequireRole("SystemAdministrator", "DormitoryManager"));
    options.AddPolicy("administrator", p => p.RequireRole("SystemAdministrator"));
});
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", httpContext =>
    {
        var key = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 8,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        });
    });
});
builder.Services.AddSingleton<IPasswordHasher<AuthUserIdentity>, PasswordHasher<AuthUserIdentity>>();
builder.Services.AddScoped<IConnectionFactory, SqlConnectionFactory>();
builder.Services.AddScoped<IYysDataStore, SqlYysDataStore>();
builder.Logging.AddJsonConsole();

var app = builder.Build();
app.UseExceptionHandler();
app.UseCors("frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options => options.SwaggerEndpoint("/openapi/v1.json", "YYS API v1"));
}

app.MapYysEndpoints(builder.Environment.IsDevelopment());
app.MapGet("/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapGet("/health/ready", async (IConnectionFactory connections, CancellationToken cancellationToken) =>
{
    await using var connection = await connections.OpenAsync(cancellationToken);
    await using var command = connection.CreateCommand();
    command.CommandText = "SELECT 1;";
    await command.ExecuteScalarAsync(cancellationToken);
    return Results.Ok(new { status = "ready", database = "ok" });
}).AllowAnonymous();
app.Run();

public partial class Program { }

