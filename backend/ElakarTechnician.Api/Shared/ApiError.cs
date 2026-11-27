namespace ElakarTechnician.Api;

public sealed record ApiErrorResponse(string Code);
// Course validation additionally returns field-specific issues for the editor.
public sealed record CourseValidationResponse(string Code, CourseIssue[] Issues);
