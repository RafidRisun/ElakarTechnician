using Microsoft.Extensions.Configuration;

namespace ElakarTechnician.Infrastructure.Learning;

public static class BadgePaymentMode
{
    public static bool IsManual(IConfiguration config) => config["Badges:PaymentMode"] switch
    {
        null or "manual" => true,
        "demo" => false,
        _ => throw new InvalidOperationException("Badges:PaymentMode must be manual or demo.")
    };
}
