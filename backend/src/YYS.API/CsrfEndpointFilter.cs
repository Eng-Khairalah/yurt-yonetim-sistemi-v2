using Microsoft.AspNetCore.Antiforgery;

namespace YYS.API;

public sealed class CsrfEndpointFilter(IAntiforgery antiforgery) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var request = context.HttpContext.Request;
        if (HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method)
            || HttpMethods.IsOptions(request.Method) || HttpMethods.IsTrace(request.Method))
            return await next(context);

        try
        {
            await antiforgery.ValidateRequestAsync(context.HttpContext);
        }
        catch (AntiforgeryValidationException)
        {
            return Results.Problem(
                title: "Güvenlik doğrulaması başarısız.",
                detail: "İşlemi yenileyip tekrar deneyin.",
                statusCode: StatusCodes.Status400BadRequest);
        }
        return await next(context);
    }
}

