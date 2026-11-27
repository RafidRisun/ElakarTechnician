using ElakarTechnician.Api;
using ElakarTechnician.Application.Auth;

namespace PhoneVerificationTests;

static partial class VerificationCases
{
    private const string ResetSend = "/auth/password-reset/send", ResetConfirm = "/auth/password-reset/confirm";
    private const string Replacement = "a-new-test-password";

    private static async Task<string> VerifiedProvider(TestHost host, string phone)
    {
        var signup = await Send(host, phone);
        var profile = Expect(await host.Request(Register, Registration(phone, signup)), 201);
        return (string)profile["token"]!;
    }

    private static Task<Response> ChangePassword(TestHost host, string phone, Challenge proof, string password = Replacement) =>
        host.Request(ResetConfirm, new { phone, challengeId = proof.Id, code = proof.Code, newPassword = password });

    private static Task<Response> Login(TestHost host, string phone, string password) =>
        host.Request("/auth/login", new { phone, password });

    private static async Task<Guid> RequestReset(TestHost host, string phone)
    {
        var before = DateTimeOffset.UtcNow;
        return ExpectChallenge(await host.Request(ResetSend, new { phone }), "accepted", before);
    }

    private static async Task WaitForAcceptedDispatches(TestDatabase db)
    {
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        while (await db.Db.Scalar<long>("SELECT count(*) FROM phone_verification_challenges WHERE delivery IN ('pending','unknown')") > 0)
            await Task.Delay(30, deadline.Token);
    }

    private static async Task<Challenge> ResetProof(TestDatabase db, TestHost host, string phone, string? input = null,
        string delivery = "accepted")
    {
        var before = host.Sms.Count;
        var id = await RequestReset(host, input ?? phone);
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        while (host.Sms.Count == before || await db.Db.Scalar<string>("SELECT delivery FROM phone_verification_challenges WHERE id=$1", id) != delivery)
            await Task.Delay(30, deadline.Token);
        return new(id, host.Sms.LatestCode(phone));
    }

    public static async Task ResetPassword(TestDatabase db)
    {
        var key = NewKey();
        await using var host = await TestHost.Start(db.ConnectionString, key);
        var original = await VerifiedProvider(host, First);
        var secondSession = (string)Expect(await Login(host, First, Password), 200)["token"]!;
        var otherSession = await VerifiedProvider(host, Second);
        await Age(db, TimeSpan.FromSeconds(61));
        var proof = await ResetProof(db, host, First, "+88 01700-000001");
        var message = host.Sms.LatestMessage(First);
        Check(message.Contains("রিসেট") && message.Contains("reset", StringComparison.OrdinalIgnoreCase),
            "A recovery SMS must identify its purpose in Bengali and English.");
        Expect(await ChangePassword(host, First, proof, "short"), 400, "invalid_password");
        Expect(await ChangePassword(host, Second, proof), 400, "otp_invalid");

        // Fail the session deletion to check that password replacement and proof consumption roll back too.
        await db.Db.Execute("""
            CREATE FUNCTION block_reset_in_test() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN RAISE EXCEPTION 'reset rollback check'; END $$;
            CREATE TRIGGER block_reset_in_test BEFORE DELETE ON sessions FOR EACH ROW EXECUTE FUNCTION block_reset_in_test()
            """);
        Expect(await ChangePassword(host, First, proof), 503, "service_unavailable");
        Expect(await host.Request("/me", token: original), 200);
        var afterFailure = (string)Expect(await Login(host, First, Password), 200)["token"]!;
        Expect(await Login(host, First, Replacement), 401, "invalid_credentials");
        await db.Db.Execute("DROP TRIGGER block_reset_in_test ON sessions");

        // Two API instances receive the same valid code, including a retry after a lost response.
        await using var secondHost = await TestHost.Start(db.ConnectionString, key);
        var concurrentLogin = Login(secondHost, First, Password);
        var confirmations = await Task.WhenAll(ChangePassword(host, First, proof), ChangePassword(secondHost, First, proof));
        Check(confirmations.Count(result => result.Status == 204 && result.Body is null) == 1 &&
            confirmations.Count(result => result.Status == 400 && result.Error == "otp_invalid") == 1,
            "Only one confirmation may consume the proof, and it must return no session or content.");
        var signingIn = await concurrentLogin;
        if (signingIn.Status == 200)
            Expect(await host.Request("/me", token: (string)signingIn.Body!["token"]!), 401, "session_expired");
        else
            Expect(signingIn, 401, "invalid_credentials");
        Check(await db.Db.Scalar<long>("SELECT count(*) FROM sessions") == 1, "Only the other provider's session should remain.");
        foreach (var token in new[] { original, secondSession, afterFailure })
            Expect(await host.Request("/me", token: token), 401, "session_expired");
        Expect(await host.Request("/me", token: otherSession), 200);
        Expect(await Login(host, First, Password), 401, "invalid_credentials");
        Expect(await ChangePassword(host, First, proof, "another-test-password"), 400, "otp_invalid");
        var login = Expect(await Login(host, First, Replacement), 200);
        Check((string?)login["profile"]!["phone"] == First && (bool)login["profile"]!["phoneVerified"]!,
            "Signing in with the new password must open the same verified account.");
        Expect(await Login(host, Second, Password), 200);
    }

    public static async Task ResetEligibility(TestDatabase db)
    {
        var key = NewKey();
        await using var host = await TestHost.Start(db.ConnectionString, key);
        await using var demo = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: true);
        var owner = await VerifiedProvider(host, First);
        var legacy = await DemoProvider(demo, Second);
        // Exercise the normal profile-write endpoint with an extra phone field.
        var updated = Expect(await host.Request("/me", Registration(Third), token: owner, method: HttpMethod.Put), 200);
        Check((string?)updated["phone"] == First && (string?)Expect(await host.Request("/me", token: owner), 200)["phone"] == First,
            "A profile update must preserve the registered phone number.");

        Expect(await host.Request(ResetSend, new { phone = "invalid" }), 400, "invalid_phone");
        var unknown = new Challenge(await RequestReset(host, Third), "000000");
        var unverified = new Challenge(await RequestReset(host, Second), "000000");
        Check(host.Sms.Count == 1, "Recovery requests for an unknown or demo-only number must not submit SMS.");
        Expect(await host.Request(ResetSend, new { phone = Third }), 429, "otp_cooldown");
        Expect(await host.Request(ResetSend, new { phone = Second }), 429, "otp_cooldown");
        Expect(await ChangePassword(host, Third, unknown), 400, "otp_invalid");
        for (var guess = 1; guess <= 5; guess++)
            Expect(await ChangePassword(host, Second, unverified), 400, guess < 5 ? "otp_invalid" : "otp_attempts_exhausted");
        Expect(await Login(host, Second, Replacement), 401, "invalid_credentials");
        Expect(await host.Request("/me", token: legacy), 200);

        await Age(db, TimeSpan.FromSeconds(61));
        // Genuine signup and authenticated verification codes belong exclusively to their issuing flow.
        var signup = await Send(host, Third);
        var account = await Send(host, Second, legacy);
        Expect(await ChangePassword(host, Third, signup), 400, "otp_invalid");
        Expect(await ChangePassword(host, First, signup), 400, "otp_invalid");
        Expect(await ChangePassword(host, Second, account), 400, "otp_invalid");
        Expect(await host.Request(AccountConfirm, Code(account), legacy), 200);
        Expect(await ChangePassword(host, Second, unverified), 400);
        var proof = await ResetProof(db, host, First);
        Expect(await host.Request(Register, Registration(Third, proof)), 400, "otp_invalid");
        Expect(await host.Request(Register, Registration(Third, signup)), 201);

        // Reset authorizes the provider who owned the number when the code was sent. Model replacement
        // by a different, verified provider between send and confirmation in this disposable database.
        await db.Db.Execute("DELETE FROM providers WHERE phone=$1", First);
        await Age(db, TimeSpan.FromSeconds(61));
        await VerifiedProvider(host, First);
        Expect(await ChangePassword(host, First, proof), 400, "otp_invalid");
        Expect(await Login(host, First, Replacement), 401, "invalid_credentials");
        Expect(await Login(host, First, Password), 200);
    }

    public static async Task ResetDelivery(TestDatabase db)
    {
        var key = NewKey();
        await using var host = await TestHost.Start(db.ConnectionString, key);
        var token = await VerifiedProvider(host, First);
        await Age(db, TimeSpan.FromMinutes(31));
        await using var demo = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: true);
        await using var paused = await TestHost.Start(db.ConnectionString, key, smsEnabled: false);
        Expect(await demo.Request(ResetSend, new { phone = First }), 503, "otp_unavailable");
        Expect(await paused.Request(ResetSend, new { phone = First }), 503, "otp_unavailable");

        host.Sms.NextStatus = SmsSendStatus.Rejected;
        var rejected = await ResetProof(db, host, First, delivery: "rejected");
        Expect(await ChangePassword(host, First, rejected), 400, "otp_invalid");
        Expect(await host.Request(ResetSend, new { phone = First }), 429, "otp_cooldown");
        await Age(db, TimeSpan.FromSeconds(61));
        host.Sms.NextStatus = SmsSendStatus.Accepted;
        var locked = await ResetProof(db, host, First);
        var wrong = locked with { Code = WrongCode(locked.Code) };
        for (var guess = 1; guess <= 5; guess++)
            Expect(await ChangePassword(host, First, wrong), 400, guess < 5 ? "otp_invalid" : "otp_attempts_exhausted");
        Expect(await ChangePassword(host, First, locked), 400, "otp_attempts_exhausted");
        await Age(db, TimeSpan.FromSeconds(61));
        var superseded = await ResetProof(db, host, First);
        await Age(db, TimeSpan.FromSeconds(61));
        var expired = await ResetProof(db, host, First);
        Expect(await ChangePassword(host, First, superseded), 400, "otp_invalid");
        await Age(db, TimeSpan.FromSeconds(301));
        Expect(await ChangePassword(host, First, expired), 400, "otp_expired");

        host.Sms.NextStatus = SmsSendStatus.Unknown;
        var uncertain = await ResetProof(db, host, First, delivery: "unknown");
        Expect(await ChangePassword(demo, First, uncertain), 503, "otp_unavailable");
        Expect(await host.Request("/me", token: token), 200);
        Check((await ChangePassword(paused, First, uncertain)).Status == 204, "A received code from an uncertain send should still work when new sends are paused.");
        Expect(await host.Request("/me", token: token), 401, "session_expired");
        Expect(await host.Request(ResetSend, new { phone = Third }), 429, "otp_send_limit");
        Check(host.Sms.Count == 6 && paused.Sms.Count == 0 && demo.Sms.Count == 0,
            "One signup and five recovery submissions, including a rejection and an uncertain result, must make exactly six gateway calls.");
    }

    public static async Task ResetPhoneBudget(TestDatabase db)
    {
        var key = NewKey();
        await using var host = await TestHost.Start(db.ConnectionString, key);
        await using var demo = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: true);
        await using var another = await TestHost.Start(db.ConnectionString, key);
        await Send(host, First);
        var owner = await DemoProvider(demo, First);
        await Age(db, TimeSpan.FromSeconds(61));
        var verify = await Send(host, First, owner);
        Expect(await host.Request(AccountConfirm, Code(verify), owner), 200);
        Expect(await another.Request(ResetSend, new { phone = "+88 01700-000001" }), 429, "otp_cooldown");
        for (var send = 0; send < 3; send++)
        {
            await Age(db, TimeSpan.FromSeconds(61));
            var requests = await Task.WhenAll(host.Request(ResetSend, new { phone = First }),
                another.Request(ResetSend, new { phone = "+88 01700-000001" }));
            Check(requests.Count(result => result.Status == 200) == 1 &&
                requests.Count(result => result.Status == 429 && result.Error is "otp_cooldown" or "otp_send_limit") == 1,
                "Two API instances must agree on a single SMS submission during the cooldown.");
            await WaitForAcceptedDispatches(db);
        }
        await Age(db, TimeSpan.FromSeconds(61));
        Expect(await another.Request(ResetSend, new { phone = First }), 429, "otp_send_limit");
        Check(host.Sms.Count + another.Sms.Count == 5, "The phone budget must include all three verification purposes.");
        // Move only the first signup out of the rolling window, releasing exactly one slot.
        await db.Db.Execute("""
            UPDATE phone_verification_challenges SET created_at=created_at-interval '30 minutes', expires_at=expires_at-interval '30 minutes'
            WHERE phone=$1 AND purpose='signup'
            """, First);
        await RequestReset(another, First);
        Expect(await host.Request(SignupSend, new { phone = Third }), 429, "otp_send_limit");
    }

    public static async Task ResetPendingGateway(TestDatabase db)
    {
        await using var host = await TestHost.Start(db.ConnectionString, NewKey());
        await VerifiedProvider(host, First);
        await Age(db, TimeSpan.FromSeconds(61));
        var received = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        host.Sms.BeforeReply = () =>
        {
            received.TrySetResult();
            return release.Task;
        };
        try
        {
            var send = RequestReset(host, First);
            await received.Task.WaitAsync(TimeSpan.FromSeconds(15));
            var id = await send.WaitAsync(TimeSpan.FromSeconds(5));
            var code = new Challenge(id, host.Sms.LatestCode(First));
            Check((await ChangePassword(host, First, code)).Status == 204,
                "A code received before the gateway returns must work without waiting for a callback.");
            Expect(await ChangePassword(host, First, code), 400, "otp_invalid");
        }
        finally
        {
            release.TrySetResult();
        }
        await WaitForAcceptedDispatches(db);
        Expect(await Login(host, First, Replacement), 200);
        Check(host.Sms.Count == 2, "A delayed gateway reply must not trigger another SMS submission.");
    }

    public static async Task ResetGlobalBudget(TestDatabase db)
    {
        var key = NewKey();
        await using var host = await TestHost.Start(db.ConnectionString, key);
        await using var another = await TestHost.Start(db.ConnectionString, key);
        await using var demo = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: true);
        await VerifiedProvider(host, First);
        await VerifiedProvider(host, Second);
        var legacy = await DemoProvider(demo, Third);
        await Age(db, TimeSpan.FromMinutes(31));
        var before = host.Sms.Count;
        await RequestReset(another, "01700000009"); // An ineligible number must not spend the shared SMS budget.
        await Send(host, Third, legacy);
        await RequestReset(host, First);
        await Send(host, "01700000004");
        await Send(another, "01700000005");
        var finalSlot = await Task.WhenAll(host.Request(ResetSend, new { phone = Second }),
            another.Request(SignupSend, new { phone = "01700000006" }));
        Check(finalSlot.Count(result => result.Status == 200) == 1 &&
            finalSlot.Count(result => result.Status == 429 && result.Error == "otp_send_limit") == 1,
            "Exactly one instance may reserve the last submission across recovery and signup.");
        Expect(await another.Request(ResetSend, new { phone = Second }), 429, "otp_send_limit");
        Expect(await another.Request(ResetSend, new { phone = "01700000008" }), 429, "otp_send_limit");
        await WaitForAcceptedDispatches(db);
        Check(host.Sms.Count + another.Sms.Count - before == 5, "Five gateway submissions must exhaust the shared rolling budget.");
    }
}
