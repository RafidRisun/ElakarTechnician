using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using ElakarTechnician.Api;
using ElakarTechnician.Application.Auth;

namespace PhoneVerificationTests;

sealed record Challenge(Guid Id, string Code);
sealed record RestartFixture(string Connection, string Key, Challenge Locked, Challenge Active);

static partial class VerificationCases
{
    private const string SignupSend = "/auth/phone-verification/send";
    private const string AccountSend = "/me/phone-verification/send";
    private const string AccountConfirm = "/me/phone-verification/confirm";
    private const string Register = "/auth/register";
    private const string Search = "/providers?service=Electrician&latitude=23.81&longitude=90.41";
    private const string First = "01700000001", Second = "01700000002", Third = "01700000003";
    private const string Password = "only-a-test-password";
    private static string NewKey() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    private static object Registration(string phone, Challenge? proof = null, string name = "Integration Technician") => new
    {
        name, phone, password = Password, service = "Electrician", area = "Test area", latitude = 23.81, longitude = 90.41,
        presentAddress = "Present address", permanentAddress = "Permanent address", gender = "other", dateOfBirth = "2000-03-01",
        challengeId = proof?.Id, code = proof?.Code
    };
    private static object Code(Challenge proof) => new { challengeId = proof.Id, code = proof.Code };
    private static string WrongCode(string correct) => correct == "000000" ? "000001" : "000000";

    private static void Check(bool condition, string message)
    {
        if (!condition) throw new InvalidOperationException(message);
    }

    private static JsonNode Expect(Response response, int status, string? error = null)
    {
        Check(response.Status == status, $"Expected HTTP {status}, got {response.Status} ({response.Error}).");
        if (error is not null) Check(response.Error == error, $"Expected {error}, got {response.Error ?? "no error code"}.");
        return response.Body ?? throw new InvalidOperationException("Expected a JSON response.");
    }

    private static async Task<bool> Visible(TestHost host, string phone)
    {
        var results = Expect(await host.Request(Search), 200)["items"]!.AsArray();
        return results.Any(item => (string?)item!["phone"] == phone);
    }

    private static async Task<Challenge> Send(TestHost host, string phone, string? token = null, string delivery = "accepted")
    {
        var before = DateTimeOffset.UtcNow;
        var response = token is null
            ? await host.Request(SignupSend, new { phone })
            : await host.Request(AccountSend, new { }, token);
        var id = ExpectChallenge(response, delivery, before);
        return new Challenge(id, host.Sms.LatestCode(phone));
    }

    private static Guid ExpectChallenge(Response response, string delivery, DateTimeOffset before)
    {
        var result = Expect(response, 200).AsObject();
        Check(result.Select(field => field.Key).ToHashSet().SetEquals(["challengeId", "expiresAt", "resendAt", "delivery"]),
            "A send response must contain only public challenge metadata.");
        Check((string?)result["delivery"] == delivery, "Unexpected public SMS delivery status.");
        var expires = result["expiresAt"]!.GetValue<DateTimeOffset>();
        var resend = result["resendAt"]!.GetValue<DateTimeOffset>();
        Check(resend >= before.AddSeconds(59) && resend <= DateTimeOffset.UtcNow.AddSeconds(61) &&
            expires - resend == TimeSpan.FromMinutes(4), "Expected a 60-second cooldown and a five-minute expiry.");
        return result["challengeId"]!.GetValue<Guid>();
    }

    // Advance the ages of persisted rows in this test's disposable database without waiting minutes.
    private static Task Age(TestDatabase db, TimeSpan by) => db.Db.Execute("""
        UPDATE phone_verification_challenges SET created_at=created_at-$1,expires_at=expires_at-$1
        """, by);

    public static async Task Signup(TestDatabase db)
    {
        await using var host = await TestHost.Start(db.ConnectionString, NewKey());
        Expect(await host.Request(SignupSend, new { phone = "bad" }), 400, "invalid_phone");
        Expect(await host.Request(Register, Registration(First)), 400, "otp_required");
        Check(host.Sms.Count == 0, "Invalid input must not contact the sender.");
        var proof = await Send(host, First);
        Expect(await host.Request(SignupSend, new { phone = "+88 01700-000001" }), 429, "otp_cooldown");
        Check(host.Sms.Count == 1, "Alternate spelling must share the cooldown.");
        Expect(await host.Request(Register, Registration(Second, proof)), 400, "otp_invalid");
        Expect(await host.Request(Register, Registration(First, proof, "X")), 400, "invalid_name");
        Check(await db.Db.Scalar<long>("SELECT count(*) FROM providers") == 0 && !await Visible(host, First),
            "A challenge or failed proof must not create a provider.");

        // Inject a storage failure after proof validation; retry must still be able to consume the code.
        await db.Db.Execute("ALTER TABLE providers ADD CHECK (name <> 'Refused by test storage')");
        Expect(await host.Request(Register, Registration(First, proof, "Refused by test storage")), 503, "service_unavailable");
        var registrations = await Task.WhenAll(host.Request(Register, Registration(First, proof)), host.Request(Register, Registration(First, proof)));
        Check(registrations.Count(item => item.Status == 201) == 1 && registrations.Count(item => item.Status is 400 or 409) == 1,
            "Concurrent registration using one proof must create exactly one account.");
        var profile = registrations.Single(item => item.Status == 201).Body!["profile"]!;
        Check((bool)profile["phoneVerified"]! && !(bool)profile["demoVerified"]! && await Visible(host, First),
            "SMS signup should create a real-verified, discoverable profile.");
        Check(await db.Db.Scalar<long>("SELECT count(*) FROM sessions") == 1, "Only one signup session may exist.");
        Expect(await host.Request(SignupSend, new { phone = First }), 409, "already_exists");
        var login = Expect(await host.Request("/auth/login", new { phone = First, password = Password }), 200);
        Check((bool)login["profile"]!["phoneVerified"]! && host.Sms.Count == 1, "Password login must recover the verified account without a send.");
    }

    public static async Task AttemptsAndExpiry(TestDatabase db)
    {
        await using var host = await TestHost.Start(db.ConnectionString, NewKey());
        var proof = await Send(host, First);
        var wrong = proof with { Code = WrongCode(proof.Code) };
        Expect(await host.Request(Register, Registration(First, proof with { Code = "12a456" })), 400, "otp_invalid");
        for (var i = 0; i < 3; i++)
            Expect(await host.Request(Register, Registration(First, wrong)), 400, "otp_invalid");
        Expect(await host.Request(Register, Registration(First, wrong)), 400, "otp_attempts_exhausted");
        Expect(await host.Request(Register, Registration(First, proof)), 400, "otp_attempts_exhausted");
        var older = await Send(host, Second);
        await Age(db, TimeSpan.FromSeconds(61));
        var current = await Send(host, Second);
        Check(older.Id != current.Id, "A resend must issue a fresh challenge.");
        Expect(await host.Request(Register, Registration(Second, older)), 400, "otp_invalid");
        // A proof just inside the five-minute window must still work.
        await Age(db, TimeSpan.FromMinutes(4.5));
        Expect(await host.Request(Register, Registration(Second, current)), 201);
        var expired = await Send(host, Third);
        await Age(db, TimeSpan.FromMinutes(5) + TimeSpan.FromSeconds(1));
        Expect(await host.Request(Register, Registration(Third, expired)), 400, "otp_expired");
        Check(!await Visible(host, First) && !await Visible(host, Third), "Locked and expired codes must not publish providers.");
    }

    private static async Task<string> DemoProvider(TestHost demo, string phone)
    {
        var created = Expect(await demo.Request(Register, Registration(phone)), 201);
        var token = (string)created["token"]!;
        var profile = Expect(await demo.Request("/me/verify-demo", new { confirmSimulation = true }, token), 200);
        Check((bool)profile["demoVerified"]! && !(bool)profile["phoneVerified"]!, "Simulation must leave actual phone proof unset.");
        return token;
    }

    public static async Task AccountVerification(TestDatabase db)
    {
        var key = NewKey();
        string firstToken, secondToken;
        await using (var demo = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: true))
        {
            firstToken = await DemoProvider(demo, First);
            secondToken = await DemoProvider(demo, Second);
            Check(await Visible(demo, First) && demo.Sms.Count == 0, "Demo signup and discovery must be SMS-free.");
        }
        await using (var unconfigured = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: false))
        {
            Expect(await unconfigured.Request(AccountSend, new { }, firstToken), 503, "otp_unavailable");
            Expect(await unconfigured.Request("/me/verify-demo", new { confirmSimulation = true }, firstToken), 403, "demo_disabled");
            Check(!await Visible(unconfigured, First) && unconfigured.Sms.Count == 0, "Live verification must fail closed while SMS is disabled.");
        }
        // An enabled gateway takes precedence even if the demo configuration is also enabled.
        await using var host = await TestHost.Start(db.ConnectionString, key, smsEnabled: true, demo: true);
        Check(!await Visible(host, First), "Live search must exclude previously demo-verified providers.");
        Expect(await host.Request(AccountSend, new { }), 401, "session_expired");
        var signup = await Send(host, Third);
        Expect(await host.Request(AccountConfirm, Code(signup), firstToken), 400, "otp_invalid");
        var account = await Send(host, First, firstToken);
        Expect(await host.Request(AccountConfirm, Code(account)), 401, "session_expired");
        Expect(await host.Request(AccountConfirm, Code(account), secondToken), 400, "otp_invalid");
        Expect(await host.Request(Register, Registration(Third, account)), 400, "otp_invalid");
        Check(!await Visible(host, First) && !await Visible(host, Second), "Cross-account and wrong-purpose confirmation must leave both owners unverified.");
        await using var paused = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: false);
        var confirmed = Expect(await paused.Request(AccountConfirm, Code(account), firstToken), 200);
        Check((bool)confirmed["phoneVerified"]! && await Visible(host, First) && !await Visible(host, Second),
            "Owner confirmation should enable real discovery for the proven account only.");
        var replay = await host.Request(AccountConfirm, Code(account), firstToken);
        Check(replay.Status is 400 or 409, "Owner proof may only be consumed once.");
        Expect(await host.Request(AccountSend, new { }, firstToken), 409, "phone_already_verified");
        Check(host.Sms.Count == 2, "Already-verified, anonymous and confirmation requests must not send SMS.");
        Check(paused.Sms.Count == 0, "An outstanding challenge must remain confirmable while new sends are paused.");
    }

    public static async Task PerPhoneBudget(TestDatabase db)
    {
        var key = NewKey();
        await using var host = await TestHost.Start(db.ConnectionString, key);
        var firstRequests = await Task.WhenAll(Enumerable.Range(0, 4).Select(i =>
            host.Request(SignupSend, new { phone = i % 2 == 0 ? First : "+88 01700-000001" })));
        Check(firstRequests.Count(result => result.Status == 200) == 1 &&
            firstRequests.Count(result => result.Status == 429 && result.Error == "otp_cooldown") == 3 && host.Sms.Count == 1,
            "Concurrent first sends to the same canonical number must contact the gateway once.");
        var signup = new Challenge(firstRequests.Single(result => result.Status == 200).Body!["challengeId"]!.GetValue<Guid>(),
            host.Sms.LatestCode(First));
        // This fixture models a legacy account created between a signup request and an authenticated request.
        await using var demo = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: true);
        var token = await DemoProvider(demo, First);
        Expect(await host.Request(AccountConfirm, Code(signup), token), 400, "otp_invalid");
        Expect(await host.Request(AccountSend, new { }, token), 429, "otp_cooldown");
        for (var i = 1; i < 5; i++)
        {
            await Age(db, TimeSpan.FromSeconds(61));
            await Send(host, First, token);
        }
        await Age(db, TimeSpan.FromSeconds(61));
        Expect(await host.Request(AccountSend, new { }, token), 429, "otp_send_limit");
        Check(host.Sms.Count == 5, "The shared five-send phone budget must include the original signup send.");
        await Age(db, TimeSpan.FromMinutes(29));
        await Send(host, First, token);
    }

    public static async Task GlobalBudget(TestDatabase db)
    {
        var key = NewKey();
        await using var firstHost = await TestHost.Start(db.ConnectionString, key);
        await using var secondHost = await TestHost.Start(db.ConnectionString, key);
        await using var demo = await TestHost.Start(db.ConnectionString, key, smsEnabled: false, demo: true);
        var token = await DemoProvider(demo, First);
        await Send(firstHost, First, token);
        firstHost.Sms.NextStatus = SmsSendStatus.Rejected;
        Expect(await firstHost.Request(SignupSend, new { phone = Second }), 503, "otp_delivery_rejected");
        var rejectedId = await db.Db.Scalar<Guid>("SELECT id FROM phone_verification_challenges WHERE phone=$1", Second);
        var rejected = new Challenge(rejectedId, firstHost.Sms.LatestCode(Second));
        Expect(await firstHost.Request(Register, Registration(Second, rejected)), 400, "otp_invalid");
        firstHost.Sms.NextStatus = SmsSendStatus.Unknown;
        var uncertain = await Send(firstHost, Third, delivery: "unknown");
        Expect(await firstHost.Request(Register, Registration(Third, uncertain)), 201);
        firstHost.Sms.NextStatus = SmsSendStatus.Accepted;
        await Send(firstHost, "01700000004");

        var race = await Task.WhenAll(Enumerable.Range(5, 8).Select(index =>
            (index % 2 == 0 ? firstHost : secondHost).Request(SignupSend, new { phone = $"017000000{index:00}" })));
        Check(race.Count(response => response.Status == 200) == 1 &&
            race.Count(response => response.Status == 429 && response.Error == "otp_send_limit") == 7 &&
            firstHost.Sms.Count + secondHost.Sms.Count == 5,
            "Parallel requests across two API instances must reserve exactly one remaining submission.");

        // Age only the earliest submission out of the window. The other four must still count.
        await Age(db, TimeSpan.FromMinutes(29));
        await db.Db.Execute("""
            UPDATE phone_verification_challenges SET created_at=created_at-interval '2 minutes',
                expires_at=expires_at-interval '2 minutes' WHERE phone=$1
            """, First);
        await Send(secondHost, "01700000100");
        Expect(await firstHost.Request(SignupSend, new { phone = "01700000101" }), 429, "otp_send_limit");
        Check(firstHost.Sms.Count + secondHost.Sms.Count == 6, "One expired reservation must free exactly one send.");
    }

    public static async Task Restart(TestDatabase db)
    {
        var key = NewKey();
        RestartFixture fixture;
        await using (var host = await TestHost.Start(db.ConnectionString, key))
        {
            var first = await Send(host, First);
            var second = await Send(host, Second);
            for (var i = 0; i < 4; i++)
                Expect(await host.Request(Register, Registration(First, first with { Code = WrongCode(first.Code) })), 400, "otp_invalid");
            foreach (var phone in new[] { Third, "01700000004", "01700000005" })
                await Send(host, phone);
            fixture = new RestartFixture(db.ConnectionString, key, first, second);
        }
        // The second process receives its private, test-only inputs on stdin. Nothing is logged or sent over an API.
        var start = new ProcessStartInfo("dotnet") { RedirectStandardInput = true, UseShellExecute = false, CreateNoWindow = true };
        start.ArgumentList.Add(Assembly.GetExecutingAssembly().Location);
        start.ArgumentList.Add("--restart-check");
        using var restarted = Process.Start(start) ?? throw new InvalidOperationException("Could not launch restart check.");
        await JsonSerializer.SerializeAsync(restarted.StandardInput.BaseStream, fixture);
        restarted.StandardInput.Close();
        await restarted.WaitForExitAsync();
        Check(restarted.ExitCode == 0, "Verification state did not survive process restart.");
    }

    public static async Task AfterRestart(RestartFixture fixture)
    {
        await using var host = await TestHost.Start(fixture.Connection, fixture.Key);
        Expect(await host.Request(SignupSend, new { phone = "01700000200" }), 429, "otp_send_limit");
        Expect(await host.Request(Register, Registration(First, fixture.Locked with { Code = WrongCode(fixture.Locked.Code) })), 400, "otp_attempts_exhausted");
        Expect(await host.Request(Register, Registration(First, fixture.Locked)), 400, "otp_attempts_exhausted");
        Expect(await host.Request(Register, Registration(Second, fixture.Active)), 201);
        Check(host.Sms.Count == 0, "Restart and consumption must not resubmit any SMS.");
    }
}
