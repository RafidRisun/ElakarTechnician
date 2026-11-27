using ElakarTechnician.Application.Auth;
using ElakarTechnician.Infrastructure.Auth.Sms;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ElakarTechnician.Infrastructure.Auth;

public static class ProviderIdentityRegistration
{
    public static void AddProviderIdentityInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<IProviderSessions, PostgresProviderSessions>();
        services.AddScoped<PhoneVerification>();
        services.AddScoped<IProviderPhoneVerification>(scope => scope.GetRequiredService<PhoneVerification>());
        services.AddScoped<PostgresProviderCredentials>();
        services.AddScoped<IProviderCredentials>(scope => scope.GetRequiredService<PostgresProviderCredentials>());
        services.AddScoped<IDemoProviderVerification>(scope => scope.GetRequiredService<PostgresProviderCredentials>());

        services.AddSms(configuration);
        services.AddOptions<SmsBdOptions>()
            .Validate(options => !options.Enabled || PhoneVerification.ValidKey(options.VerificationKey),
                "Set the private backend Sms__VerificationKey to 32 random bytes encoded as Base64 before enabling SMS.")
            .ValidateOnStart();
        services.AddSingleton<PhoneCodeDelivery>();
        services.AddHostedService(scope => scope.GetRequiredService<PhoneCodeDelivery>());
    }
}
