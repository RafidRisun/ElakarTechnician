namespace ElakarTechnician.Api;

// Small HTTP response shapes for runtime health and public map/demo settings.
// They expose no database connection details or private account configuration.
public sealed record HealthResponse(string Status, bool Demo, int CourseCount);
public sealed record ApiConfigResponse(string? TileUrl, bool Demo, string BadgePaymentMode, string VerificationMode);
