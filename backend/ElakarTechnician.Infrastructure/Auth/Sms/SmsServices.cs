using ElakarTechnician.Application.Auth;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ElakarTechnician.Infrastructure.Auth.Sms;

public static class SmsServices
{
    public const string ClientName = "smsbd";

    public static IServiceCollection AddSms(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<SmsBdOptions>().Bind(configuration.GetSection("Sms"))
            .Validate(options => !options.Enabled || !string.IsNullOrWhiteSpace(options.ApiKey),
                "Set the private backend Sms__ApiKey before enabling Sms__Enabled.")
            .ValidateOnStart();
        services.AddHttpClient(ClientName, client =>
        {
            client.Timeout = TimeSpan.FromSeconds(30);
            client.MaxResponseContentBufferSize = 16 * 1024;
        })
            // Never follow a redirect with sensitive form data or retain cookies.
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
            .RemoveAllLoggers();
        services.AddSingleton<ISmsSender, SmsBdSender>();
        return services;
    }
}
