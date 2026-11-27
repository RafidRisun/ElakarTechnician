using ElakarTechnician.Application.Auth;
using ElakarTechnician.Infrastructure.Auth;

namespace ElakarTechnician.Api;

public static class IdentityRegistration
{
    public static void AddProviderIdentity(this WebApplicationBuilder builder)
    {
        builder.Services.AddScoped(_ => new ProviderIdentityMode(PhoneVerificationMode.IsSms(builder.Configuration)));
        builder.Services.AddScoped<ProviderAccounts>();
        builder.Services.AddScoped<ProviderPhoneCodes>();
        builder.Services.AddScoped<SessionService>();
        builder.Services.AddProviderIdentityInfrastructure(builder.Configuration);
    }
}
