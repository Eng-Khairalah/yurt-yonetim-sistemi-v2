using System.Data.Common;
using Microsoft.Extensions.Configuration;
using Microsoft.Data.SqlClient;
using YYS.Application;

namespace YYS.Infrastructure;

public sealed class SqlConnectionFactory(IConfiguration configuration) : IConnectionFactory
{
    private readonly string _connectionString =
        configuration.GetConnectionString("YYS")
        ?? throw new InvalidOperationException("ConnectionStrings:YYS is required.");

    public async Task<DbConnection> OpenAsync(CancellationToken cancellationToken)
    {
        var connection = new SqlConnection(_connectionString);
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

