using ElakarTechnician.Application.Courses;
using ElakarTechnician.Application.Learning;
using Microsoft.Extensions.DependencyInjection;

namespace ElakarTechnician.Infrastructure.Learning;

public static class LearningPersistenceRegistration
{
    public static void AddLearningPersistence(this IServiceCollection services)
    {
        services.AddScoped<ICourseCatalog, DatabaseCourseCatalog>();
        services.AddScoped<ILearningWrites, EfLearningWrites>();
        services.AddScoped<ISafetyPilotStore, EfSafetyPilotStore>();
        services.AddScoped<EfLearningReads>();
        services.AddScoped<ILearningAttemptReader>(provider => provider.GetRequiredService<EfLearningReads>());
        services.AddScoped<ILearningProgressReader>(provider => provider.GetRequiredService<EfLearningReads>());
        services.AddScoped<EfBadgeInvoices>();
        services.AddScoped<IIssueBadgeInvoice>(provider => provider.GetRequiredService<EfBadgeInvoices>());
        services.AddScoped<IBadgeInvoiceReader>(provider => provider.GetRequiredService<EfBadgeInvoices>());
    }
}
