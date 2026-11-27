using System.Text.Json;
using PhoneVerificationTests;

if (args is ["--restart-check"])
{
    var fixture = await JsonSerializer.DeserializeAsync<RestartFixture>(Console.OpenStandardInput());
    await VerificationCases.AfterRestart(fixture!);
    return;
}

foreach (var (label, test) in new (string, Func<TestDatabase, Task>)[]
{
    ("Password reset atomically replaces the password, consumes its code and revokes only the owner's sessions", VerificationCases.ResetPassword),
    ("Only the registered, SMS-verified number can receive an account recovery code", VerificationCases.ResetEligibility),
    ("Recovery handles uncertain delivery, supersession, expiry, guess limits and paused sends", VerificationCases.ResetDelivery),
    ("Recovery returns while the gateway is pending and honors the delivered code once", VerificationCases.ResetPendingGateway),
    ("The rolling phone budget spans signup, account verification and password recovery", VerificationCases.ResetPhoneBudget),
    ("Concurrent recovery and verification requests share the app-wide SMS budget", VerificationCases.ResetGlobalBudget),
    ("Signup requires fresh phone-bound proof and creates one discoverable account", VerificationCases.Signup),
    ("Five wrong guesses lock a code and only the latest unexpired resend is usable", VerificationCases.AttemptsAndExpiry),
    ("A demo-verified owner gains live visibility only after verifying their own phone", VerificationCases.AccountVerification),
    ("First sends and resends share both purposes' rolling phone budget", VerificationCases.PerPhoneBudget),
    ("Rejected and uncertain sends count toward the concurrent app-wide limit", VerificationCases.GlobalBudget),
    ("Restart preserves the submission budget, guesses and usable code", VerificationCases.Restart),
})
{
    await using var database = await TestDatabase.Create();
    await test(database);
    Console.WriteLine("PASS " + label);
}
