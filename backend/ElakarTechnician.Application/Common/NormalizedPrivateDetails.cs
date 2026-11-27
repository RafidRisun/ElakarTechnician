namespace ElakarTechnician.Application.Common;

// Validated owner-only details passed from validation into account writes.
// This shape is deliberately separate from public provider search results.
public sealed record NormalizedPrivateDetails(string PresentAddress, string PermanentAddress, string? WorkshopAddress, string Gender, string DateOfBirth);
