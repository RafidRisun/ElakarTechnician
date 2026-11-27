using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Infrastructure.CourseAdmin;
using ElakarTechnician.Infrastructure.Learning;

namespace ElakarTechnician.Api;

public static class CourseAdminRegistration
{
    public static void AddCourseAdminFeature(this IServiceCollection services, string webRootPath)
    {
        services.AddCourseAdminPersistence(webRootPath);
        services.AddScoped<AdminAccess>();
        services.AddScoped<AdminSessionService>();
        services.AddScoped<CourseStudio>();
        services.AddScoped<ReviewProviderBadges>();
        services.AddScoped(provider => new BadgeReviewMode(
            BadgePaymentMode.IsManual(provider.GetRequiredService<IConfiguration>())));
    }
}
