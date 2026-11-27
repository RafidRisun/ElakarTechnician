using ElakarTechnician.Application.Providers;
using ElakarTechnician.Infrastructure.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace ElakarTechnician.Infrastructure.Persistence;

public static class PersistenceRegistration
{
    public static void AddElakarPersistence(this IServiceCollection services, string connectionString)
    {
        // PostgreSQL's infinity sentinel is distinct from the earliest accepted calendar date.
        AppContext.SetSwitch("Npgsql.DisableDateTimeInfinityConversions", true);
        services.AddSingleton(_ =>
        {
            var source = new NpgsqlDataSourceBuilder(connectionString);
            source.UseNetTopologySuite();
            return source.Build();
        });
        services.AddDbContext<ElakarDbContext>((provider, options) =>
            options.UseNpgsql(provider.GetRequiredService<NpgsqlDataSource>(), postgres => postgres.UseNetTopologySuite()));
        services.AddScoped<DatabaseSchema>();
        services.AddScoped<IProfileReader, EfProfileReader>();
        services.AddScoped<INearbyProviderSearch, EfNearbyProviderSearch>();
        services.AddScoped<EfProfileWriter>();
        services.AddScoped<IProfileUpdateWriter>(provider => provider.GetRequiredService<EfProfileWriter>());
        services.AddScoped<IProfilePhotoWriter>(provider => provider.GetRequiredService<EfProfileWriter>());
    }
}
