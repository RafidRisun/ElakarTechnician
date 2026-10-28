namespace ElakarTechnician.Api;

// Validated owner-only details passed from validation into account writes.
// This shape is deliberately separate from public provider search results.
public sealed record PrivateProviderDetails(string PresentAddress, string PermanentAddress, string? WorkshopAddress, string Gender, string DateOfBirth);
