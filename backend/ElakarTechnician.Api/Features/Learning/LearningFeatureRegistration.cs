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
        services.AddScoped<SafetyPilot>();
        services.AddHttpClient<ISafetyPilotModel, CloudflareSafetyPilotModel>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(45);
            client.MaxResponseContentBufferSize = 64 * 1024;
        }).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
        services.AddScoped<BadgeInvoiceWorkflows>();
        services.AddLearningPersistence();
    }
}
