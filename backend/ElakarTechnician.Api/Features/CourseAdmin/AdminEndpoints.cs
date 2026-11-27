namespace ElakarTechnician.Api;

// Groups Course Studio routes under /api/admin, matching the separate admin
// cookie scope. Auth and authoring route modules apply their own access checks.
public static class AdminEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        var admin = api.MapGroup("/admin");
        AdminAuthEndpoints.Map(admin);
        CourseContentEndpoints.Map(admin);
        BadgeReviewEndpoints.Map(admin);
    }
}
