namespace ElakarTechnician.Api;

public static class PhoneVerificationMode
{
    // Disabling the gateway on a live server must never enable simulated verification.
    public static bool IsSms(IConfiguration config) =>
        config.GetValue<bool>("Sms:Enabled") || !config.GetValue<bool>("Demo:Enabled");

    public static string Name(IConfiguration config) => IsSms(config) ? "sms" : "demo";
}
