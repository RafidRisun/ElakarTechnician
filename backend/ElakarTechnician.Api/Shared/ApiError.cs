namespace ElakarTechnician.Api;

// Expected application failure with a stable client-facing code and HTTP
// status. ApiErrorMiddleware turns it into JSON; screens translate the code.
public sealed class ApiError(int status, string code) : Exception(code)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
}

public sealed record ApiErrorResponse(string Code);
// Course validation additionally returns field-specific issues for the editor.
public sealed record CourseValidationResponse(string Code, CourseIssue[] Issues);
