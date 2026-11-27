using Microsoft.AspNetCore.Identity;
using Npgsql;
namespace ElakarTechnician.Api;

// Creates provider accounts and verifies passwords using ASP.NET Identity
// hashes, then returns the signed-in provider's private profile and session transport.
public sealed class AuthWorkflows(Database db, ProviderQueries providers, PhoneVerification verification, IConfiguration config)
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
        var token = SessionService.NewToken();
        var smsRequired = PhoneVerificationMode.IsSms(config);
        async Task InsertProvider(NpgsqlConnection connection)
        {
            await using var insert = Database.Command(connection, """
                INSERT INTO providers(id,phone,password_hash,name,service,area,location,present_address,permanent_address,workshop_address,gender,date_of_birth,phone_verified_at)
                VALUES($1,$2,$3,$4,$5,$6,ST_SetSRID(ST_MakePoint($7,$8),4326)::geography,$9,$10,$11,$12,$13::date,
                    CASE WHEN $14 THEN statement_timestamp() END)
                """, providerId, phone, Hasher.HashPassword(phone, request.Password), name, request.Service, area,
                request.Longitude, request.Latitude, details.PresentAddress, details.PermanentAddress, details.WorkshopAddress,
                details.Gender, details.DateOfBirth, smsRequired);
            await insert.ExecuteNonQueryAsync();
            await SessionService.Store(connection, providerId, token);
        }
        if (smsRequired)
            await verification.ConfirmSignup(phone, request.ChallengeId, request.Code, InsertProvider);
        else
        {
            await using var connection = await db.Source.OpenConnectionAsync();
            await using var transaction = await connection.BeginTransactionAsync();
            await InsertProvider(connection);
            await transaction.CommitAsync();
        }
        return new(SessionService.Deliver(token, context), await providers.GetProfile(providerId));
    }
    public async Task<ProviderSessionResponse> Login(LoginRequest request, HttpContext context)
    {
        var phone = Rules.Phone(request.Phone);
        if (request.Password is null || request.Password.Length > 128) throw new ApiError(401, "invalid_credentials");
        var session = await CreateLoginSession(phone, request.Password);
        return new(SessionService.Deliver(session.Token, context), await providers.GetProfile(session.ProviderId));
    }

    private async Task<(Guid ProviderId, string Token)> CreateLoginSession(string phone, string password)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await using var command = Database.Command(connection, "SELECT id,password_hash FROM providers WHERE phone=$1 FOR UPDATE", phone);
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
        var verificationResult = Hasher.VerifyHashedPassword(phone, passwordHash, password);
        if (providerId is null || verificationResult == PasswordVerificationResult.Failed) throw new ApiError(401, "invalid_credentials");
        // A successful login can upgrade an older password hash without asking the
        // provider to choose a new password.
        if (verificationResult == PasswordVerificationResult.SuccessRehashNeeded)
        {
            await using var upgrade = Database.Command(connection, "UPDATE providers SET password_hash=$1 WHERE id=$2",
                Hasher.HashPassword(phone, password), providerId.Value);
            await upgrade.ExecuteNonQueryAsync();
        }
        var token = SessionService.NewToken();
        await SessionService.Store(connection, providerId.Value, token);
        await transaction.CommitAsync();
        return (providerId.Value, token);
    }

    public async Task ResetPassword(ResetPasswordRequest request)
    {
        var phone = Rules.Phone(request.Phone);
        Rules.Password(request.NewPassword);
        await verification.ConfirmPasswordReset(phone, request.ChallengeId, request.Code, async (connection, providerId) =>
        {
            await using var update = Database.Command(connection, "UPDATE providers SET password_hash=$1 WHERE id=$2",
                Hasher.HashPassword(phone, request.NewPassword!), providerId);
            await update.ExecuteNonQueryAsync();
            await using var revoke = Database.Command(connection, "DELETE FROM sessions WHERE provider_id=$1", providerId);
            await revoke.ExecuteNonQueryAsync();
        });
    }
}
