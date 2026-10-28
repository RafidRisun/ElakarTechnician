using Microsoft.AspNetCore.Identity;
namespace ElakarTechnician.Api;

// Creates provider accounts and verifies passwords using ASP.NET Identity
// hashes, then returns the signed-in provider's private profile and session transport.
public sealed class AuthWorkflows(Database db, ProviderQueries providers, SessionService sessions)
{
    private static readonly PasswordHasher<string> Hasher = new();
    // Unknown phone numbers still go through password verification, reducing the
    // obvious timing difference between an unknown account and a wrong password.
    private static readonly string DummyHash = Hasher.HashPassword("unknown", "unusable-dummy-password");
    // The server repeats all input validation even when the signup screens have
    // already checked it. The phone uniqueness constraint handles simultaneous signups.
    public async Task<ProviderSessionResponse> Register(RegisterRequest request, HttpContext context)
    {
        var phone = Rules.Phone(request.Phone);
        Rules.Password(request.Password);
        Rules.Coordinates(request.Latitude, request.Longitude);
        var name = Rules.Text(request.Name, 100, "invalid_name");
        var area = Rules.Text(request.Area, 160, "invalid_area");
        var details = Rules.ProviderDetails(request.PresentAddress, request.PermanentAddress, request.WorkshopAddress, request.Gender, request.DateOfBirth);
        if (!Rules.Services.Contains(request.Service)) throw new ApiError(400, "invalid_service");
        var providerId = Guid.NewGuid();
        await db.Execute("""
                INSERT INTO providers(id,phone,password_hash,name,service,area,location,present_address,permanent_address,workshop_address,gender,date_of_birth)
                VALUES($1,$2,$3,$4,$5,$6,ST_SetSRID(ST_MakePoint($7,$8),4326)::geography,$9,$10,$11,$12,$13::date)
                """, providerId, phone, Hasher.HashPassword(phone, request.Password), name, request.Service, area, request.Longitude, request.Latitude,
            details.PresentAddress, details.PermanentAddress, details.WorkshopAddress, details.Gender, details.DateOfBirth);
        // Account insertion, session creation and profile loading are separate
        // operations. A lost response does not make a repeated registration idempotent.
        return new(await sessions.Create(providerId, context), await providers.GetProfile(providerId));
    }
    public async Task<ProviderSessionResponse> Login(LoginRequest request, HttpContext context)
    {
        var phone = Rules.Phone(request.Phone);
        if (request.Password is null || request.Password.Length > 128) throw new ApiError(401, "invalid_credentials");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, "SELECT id,password_hash FROM providers WHERE phone=$1", phone);
        Guid? providerId = null;
        string passwordHash = DummyHash;
        await using (var reader = await command.ExecuteReaderAsync())
        {
            if (await reader.ReadAsync())
            {
                providerId = reader.GetGuid(0);
                passwordHash = reader.GetString(1);
            }
        }
        var verificationResult = Hasher.VerifyHashedPassword(phone, passwordHash, request.Password);
        if (providerId is null || verificationResult == PasswordVerificationResult.Failed) throw new ApiError(401, "invalid_credentials");
        // A successful login can upgrade an older password hash without asking the
        // provider to choose a new password.
        if (verificationResult == PasswordVerificationResult.SuccessRehashNeeded)
            await db.Execute("UPDATE providers SET password_hash=$1 WHERE id=$2", Hasher.HashPassword(phone, request.Password), providerId.Value);
        return new(await sessions.Create(providerId.Value, context), await providers.GetProfile(providerId.Value));
    }
}
