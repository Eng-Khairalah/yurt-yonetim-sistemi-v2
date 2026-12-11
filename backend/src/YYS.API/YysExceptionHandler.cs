using System.Data.Common;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using YYS.Domain;

namespace YYS.API;

public sealed class YysExceptionHandler(ILogger<YysExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        var (status, title, detail) = exception switch
        {
            BusinessRuleException rule when rule.Code == 400 =>
                (StatusCodes.Status400BadRequest, "İşlem doğrulanamadı.", rule.Message),
            BusinessRuleException rule =>
                (StatusCodes.Status409Conflict, "İşlem mevcut kayıtlarla çakışıyor.", rule.Message),
            ArgumentException argument =>
                (StatusCodes.Status400BadRequest, "İstek doğrulanamadı.", argument.Message),
            SqlException sql when sql.Number is 2601 or 2627 =>
                (StatusCodes.Status409Conflict, "Bu bilgi başka bir kayıtta kullanılıyor.", "Benzersiz alanı değiştirip tekrar deneyin."),
            SqlException sql when sql.Number is 53 or -2 or 10060 or 4060 =>
                (StatusCodes.Status503ServiceUnavailable, "Veritabanına ulaşılamıyor.", "SQL Server bağlantısını ve yapılandırmayı kontrol edin."),
            SqlException sql when sql.Number == 51180 =>
                (StatusCodes.Status409Conflict, "Ayrılış tamamlanamadı.", "Etkin öğrenci kaydı bulunamadı."),
            SqlException sql when sql.Number == 51181 =>
                (StatusCodes.Status409Conflict, "Ayrılış tamamlanamadı.", "Açık izin başvuruları ayrılıştan önce sonuçlandırılmalıdır."),
            SqlException sql when sql.Number == 51182 =>
                (StatusCodes.Status409Conflict, "Ayrılış tamamlanamadı.", "İleri tarihli onaylı izin, bitiş tarihinden sonra ayrılış yapılmasını gerektirir."),
            SqlException sql when sql.Number == 51183 =>
                (StatusCodes.Status409Conflict, "Ayrılış tamamlanamadı.", "Ayrılış öncesinde tüm ücret bakiyeleri kapatılmalıdır."),
            SqlException sql when sql.Number is >= 51000 and <= 52999 =>
                (StatusCodes.Status409Conflict, "İşlem iş kuralları nedeniyle tamamlanamadı.", "Kayıt durumunu kontrol edip tekrar deneyin."),
            DbException =>
                (StatusCodes.Status503ServiceUnavailable, "Veritabanı işlemi tamamlanamadı.", "Bağlantı ayarlarını ve SQL Server durumunu kontrol edin."),
            _ =>
                (StatusCodes.Status500InternalServerError, "Beklenmeyen bir hata oluştu.", "İşlem tamamlanamadı.")
        };

        if (status >= 500)
            logger.LogError(exception, "YYS request failed with status {StatusCode}", status);
        else
            logger.LogInformation("YYS request rejected with status {StatusCode}", status);

        context.Response.StatusCode = status;
        context.Response.ContentType = "application/problem+json";
        await context.Response.WriteAsJsonAsync(new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = detail,
            Instance = context.Request.Path
        }, cancellationToken);
        return true;
    }
}

