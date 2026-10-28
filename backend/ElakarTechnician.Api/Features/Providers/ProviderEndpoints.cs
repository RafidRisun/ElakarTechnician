namespace ElakarTechnician.Api;

// Adapts HTTP requests to provider reads/writes. All /me operations use the
// provider identity established by middleware; nearby search is open to guests.
public static class ProviderEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/me", (HttpContext context, ProviderQueries providers) =>
            providers.GetProfile(SessionService.Current(context)));
        api.MapPost("/me/verify-demo", (DemoPaymentRequest request, HttpContext context, ProviderWorkflows providers) =>
            providers.VerifyDemo(SessionService.Current(context), request));
        api.MapPut("/me", (ProfileUpdate request, HttpContext context, ProviderWorkflows providers) =>
            providers.UpdateProfile(SessionService.Current(context), request));
        api.MapPost("/me/photo", (PhotoRequest request, HttpContext context, ProviderWorkflows providers) =>
            providers.UpdatePhoto(SessionService.Current(context), request));
        api.MapGet("/providers", Search);
    }

    // Validate query inputs before the spatial query. Read one extra result to
    // report HasMore while returning a page of 20 within the fixed 500-metre radius.
    private static async Task<ProviderSearchResponse> Search(string service, double latitude, double longitude, int? page, ProviderQueries providers)
    {
        Rules.Coordinates(latitude, longitude);
        if (!Rules.Services.Contains(service)) throw new ApiError(400, "invalid_service");
        if (page is < 0 or > 100) throw new ApiError(400, "invalid_request");
        var pageNumber = page ?? 0;
        var items = await providers.Search(service, latitude, longitude, pageNumber);
        return new(items.Take(20), items.Count > 20, pageNumber, 500);
    }
}
