namespace ElakarTechnician.Application.Common;

// Stable failure codes are part of the existing client's contract.
public sealed class ApiError(int status, string code) : Exception(code)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
}
