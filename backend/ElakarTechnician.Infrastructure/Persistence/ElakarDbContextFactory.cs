using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace ElakarTechnician.Infrastructure.Persistence;

public sealed class ElakarDbContextFactory : IDesignTimeDbContextFactory<ElakarDbContext>
{
    public ElakarDbContext CreateDbContext(string[] args)
    {
        // Generating a migration only needs the model. Commands that connect
        // to a database get the destination from configuration or --connection.
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__Database")
            ?? "Host=localhost;Database=elakar";
        var options = new DbContextOptionsBuilder<ElakarDbContext>()
            .UseNpgsql(connection, postgres => postgres.UseNetTopologySuite());
        return new ElakarDbContext(options.Options);
    }
}
