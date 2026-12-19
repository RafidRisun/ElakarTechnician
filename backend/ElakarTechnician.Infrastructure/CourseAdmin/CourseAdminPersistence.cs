using ElakarTechnician.Infrastructure.Persistence;
using ElakarTechnician.Application.CourseAdmin;
using Microsoft.Extensions.DependencyInjection;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

public static class CourseAdminPersistence
{
    public static void AddCourseAdminPersistence(this IServiceCollection services, string webRootPath)
    {
        services.AddScoped<IAdminAccountOperations, AdminAccountOperations>();
        services.AddScoped<IAdminBootstrap, AdminBootstrap>();
        services.AddScoped<ICourseEditorOperations, CourseEditor>();
        services.AddScoped<ICourseArchiveImport, ArchiveCatalogImporter>();
        services.AddScoped<IBadgeReviewOperations, BadgeReview>();
        services.AddSingleton<ICourseImageStorage>(provider =>
            new CourseImageStorage(webRootPath, provider.GetRequiredService<Database>()));
    }
}
