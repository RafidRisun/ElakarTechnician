using ElakarTechnician.Application.Learning;
using ElakarTechnician.Infrastructure.Learning;

namespace ElakarTechnician.Api;

public static class LearningFeatureRegistration
{
    public static void AddLearningFeature(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped(_ => new LearningOptions(
            BadgePaymentMode.IsManual(configuration), configuration.GetValue<bool>("Demo:Enabled")));
        services.AddScoped<LearningWorkflows>();
        services.AddScoped<GetPublishedCourse>();
        services.AddScoped<BadgeInvoiceWorkflows>();
        services.AddLearningPersistence();
    }
}
