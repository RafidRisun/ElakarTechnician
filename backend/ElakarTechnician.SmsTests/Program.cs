using System.Net;
using System.Text;
using ElakarTechnician.Application.Auth;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Infrastructure.Auth.Sms;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

// Only the external HTTP boundary is replaced. The real sender, options and DI run;
// no database, real phone, API key or SMS credit is needed by these checks.
const string Phone = "01700000000";
const string Message = "Elakar Technician transport test";
const string Key = "test-only-key&=+?";
int checks = 0;
void Check(bool condition, string label)
{
    if (!condition) throw new InvalidOperationException(label);
    checks++;
    Console.WriteLine("PASS " + label);
}

using (var fixture = new SmsFixture())
{
    var result = await fixture.Sender.SendAsync(Phone, Message);
    Check(result.Status == SmsSendStatus.Disabled && fixture.Handler.Calls == 0, "disabled configuration never sends");
}

foreach (var missingKey in new string?[] { null, "", "  " })
{
    var builder = Host.CreateApplicationBuilder();
    builder.Logging.ClearProviders();
    builder.Configuration.Sources.Clear();
    builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?> { ["Sms:Enabled"] = "true", ["Sms:ApiKey"] = missingKey });
    builder.Services.AddSms(builder.Configuration);
    using var host = builder.Build();
    try { await host.StartAsync(); throw new InvalidOperationException("missing key started successfully"); }
    catch (OptionsValidationException) { Check(true, "enabled sender rejects missing/blank key at startup"); }
}

using (var fixture = new SmsFixture(true, Key))
{
    var text = "এলাকার টেকনিশিয়ান: টেস্ট & + = ?";
    var result = await fixture.Sender.SendAsync("+88017-0000-0000", text);
    Check(result.Status == SmsSendStatus.Accepted && result.RequestId == "1234", "successful provider submission is accepted with its ID");
    Check(fixture.Handler.Method == HttpMethod.Post && fixture.Handler.Url == "https://api.sms.net.bd/sendsms", "uses fixed HTTPS POST without credentials in URL");
    var form = fixture.Handler.Body!.Split('&').Select(pair => pair.Split('=', 2))
        .ToDictionary(pair => WebUtility.UrlDecode(pair[0]), pair => WebUtility.UrlDecode(pair[1]));
    Check(form.Count == 3 && form["api_key"] == Key && form["to"] == "01700000000" && form["msg"] == text, "form preserves Unicode/metacharacters and normalizes one phone");
    Check(fixture.Handler.ContentType == "application/x-www-form-urlencoded", "uses the documented form content type");
}

foreach (var code in new[] { 400, 403, 404, 405, 410, 411, 412, 413, 414, 415, 416, 417, 420 })
{
    using var fixture = new SmsFixture(true, Key, $"{{\"error\":{code},\"msg\":\"private-provider-text\"}}");
    var result = await fixture.Sender.SendAsync(Phone, Message);
    Check(result.Status == SmsSendStatus.Rejected && result.ProviderErrorCode == code && result.RequestId is null, $"known provider rejection {code} is explicit");
    Check(fixture.Handler.Calls == 1 && !result.ToString().Contains("private-provider-text"), "rejection is not retried and provider text is discarded");
}

foreach (var reply in new[] {
    "not JSON", "[]", "null", "{}", "{\"error\":409}", "{\"error\":999}",
    "{\"error\":false}", "{\"error\":0}", "{\"error\":0,\"data\":null}",
    "{\"error\":\"\\ud800\"}", "{\"error\":0,\"data\":{\"request_id\":\"\\ud800\"}}",
    "{\"error\":0,\"data\":{\"request_id\":0}}", "{\"error\":0,\"data\":{\"request_id\":-1}}",
    "{\"error\":0,\"data\":{\"request_id\":\"private-provider-text\"}}",
    "{\"error\":0,\"data\":{\"request_id\":1.5}}", new string('x', 20000)
})
{
    using var fixture = new SmsFixture(true, Key, reply);
    var result = await fixture.Sender.SendAsync(Phone, Message);
    Check(result.Status == SmsSendStatus.Unknown && result.RequestId is null && fixture.Handler.Calls == 1, "ambiguous/invalid/oversized reply remains unknown without retry");
}

using (var fixture = new SmsFixture(true, Key, "{\"error\":\"0\",\"data\":{\"request_id\":\"1234\"}}"))
    Check((await fixture.Sender.SendAsync(Phone, Message)).RequestId == "1234", "accepts numeric-string response fields");

using (var fixture = new SmsFixture(true, Key))
{
    fixture.Handler.Charset = "private-provider-text";
    Check((await fixture.Sender.SendAsync(Phone, Message)).Status == SmsSendStatus.Accepted, "UTF-8 JSON classification does not trust provider charset text");
}

foreach (var prefix in new[] { "{\"error\":\"", "{\"error\":0,\"data\":{\"request_id\":\"" })
{
    using var fixture = new SmsFixture(true, Key);
    var suffix = prefix.Contains("request_id") ? "\"}}" : "\"}";
    fixture.Handler.BytesResponse = Encoding.UTF8.GetBytes(prefix).Concat(new byte[] { 0xff }).Concat(Encoding.UTF8.GetBytes(suffix)).ToArray();
    Check((await fixture.Sender.SendAsync(Phone, Message)).Status == SmsSendStatus.Unknown, "malformed UTF-8 fields remain unknown without a decoder exception");
}

foreach (var status in new[] { HttpStatusCode.InternalServerError, HttpStatusCode.ServiceUnavailable, HttpStatusCode.TemporaryRedirect, HttpStatusCode.Unauthorized })
{
    using var fixture = new SmsFixture(true, Key);
    fixture.Handler.Status = status;
    var result = await fixture.Sender.SendAsync(Phone, Message);
    Check(result.Status == SmsSendStatus.Unknown && result.RequestId is null && fixture.Handler.Calls == 1, "HTTP failure or redirect never claims acceptance or retries");
}

foreach (var status in new[] { HttpStatusCode.TemporaryRedirect, HttpStatusCode.InternalServerError })
{
    using var fixture = new SmsFixture(true, Key, "{\"error\":417}");
    fixture.Handler.Status = status;
    Check((await fixture.Sender.SendAsync(Phone, Message)).Status == SmsSendStatus.Unknown, "redirect/server error cannot establish rejection from its body");
}

using (var fixture = new SmsFixture(true, Key, "{\"error\":417}"))
{
    fixture.Handler.Status = HttpStatusCode.BadRequest;
    Check((await fixture.Sender.SendAsync(Phone, Message)).Status == SmsSendStatus.Rejected, "explicit client-error response preserves known rejection");
}

foreach (var error in new Exception[] { new HttpRequestException("private-provider-text"), new TaskCanceledException("private-provider-text"), new IOException("private-provider-text") })
{
    using var fixture = new SmsFixture(true, Key);
    fixture.Handler.Error = error;
    var result = await fixture.Sender.SendAsync(Phone, Message);
    Check(result.Status == SmsSendStatus.Unknown && fixture.Handler.Calls == 1 && !result.ToString().Contains("private-provider-text"), "transport failures/timeouts remain unknown without exposing exception text");
}

using (var fixture = new SmsFixture(true, Key))
using (var cancellation = new CancellationTokenSource())
{
    cancellation.Cancel();
    try { await fixture.Sender.SendAsync(Phone, Message, cancellation.Token); throw new InvalidOperationException("cancelled call succeeded"); }
    catch (OperationCanceledException) { Check(fixture.Handler.Calls == 0, "pre-cancelled call never sends"); }
}

using (var fixture = new SmsFixture(true, Key))
using (var cancellation = new CancellationTokenSource())
{
    fixture.Handler.AfterSubmission = cancellation.Cancel;
    fixture.Handler.Error = new OperationCanceledException(cancellation.Token);
    Check((await fixture.Sender.SendAsync(Phone, Message, cancellation.Token)).Status == SmsSendStatus.Unknown && fixture.Handler.Calls == 1, "in-flight cancellation remains unknown");
}

foreach (var phone in new[] { "01700000000,01800000000", "not-a-phone", "0170000000", "" })
{
    using var fixture = new SmsFixture(true, Key);
    try { await fixture.Sender.SendAsync(phone, Message); throw new InvalidOperationException("invalid phone sent"); }
    catch (ApiError) { Check(fixture.Handler.Calls == 0, "invalid/multiple recipients fail before sending"); }
}

foreach (var message in new[] { "", "  ", new string('x', 801) })
{
    using var fixture = new SmsFixture(true, Key);
    try { await fixture.Sender.SendAsync(Phone, message); throw new InvalidOperationException("invalid message sent"); }
    catch (ArgumentException) { Check(fixture.Handler.Calls == 0, "blank/oversized messages fail before sending"); }
}

Console.WriteLine($"\n{checks} SMS transport checks passed; no live SMS sent.");

sealed class SmsFixture : IDisposable
{
    public FixtureHandler Handler { get; }
    private readonly ServiceProvider provider;
    public ISmsSender Sender => provider.GetRequiredService<ISmsSender>();
    public SmsFixture(bool enabled = false, string? key = null, string response = "{\"error\":0,\"data\":{\"request_id\":1234}}")
    {
        Handler = new FixtureHandler { BodyResponse = response };
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            { ["Sms:Enabled"] = enabled.ToString(), ["Sms:ApiKey"] = key }).Build();
        var services = new ServiceCollection();
        services.AddSms(config);
        services.AddHttpClient(SmsServices.ClientName).ConfigurePrimaryHttpMessageHandler(() => Handler);
        provider = services.BuildServiceProvider();
    }
    public void Dispose() => provider.Dispose();
}

sealed class FixtureHandler : HttpMessageHandler
{
    public int Calls { get; private set; }
    public string? Url { get; private set; }
    public HttpMethod? Method { get; private set; }
    public string? Body { get; private set; }
    public string? ContentType { get; private set; }
    public string BodyResponse { get; init; } = "";
    public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;
    public Exception? Error { get; set; }
    public string? Charset { get; set; }
    public byte[]? BytesResponse { get; set; }
    public Action? AfterSubmission { get; set; }
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Calls++;
        Url = request.RequestUri!.AbsoluteUri;
        Method = request.Method;
        Body = await request.Content!.ReadAsStringAsync(cancellationToken);
        ContentType = request.Content.Headers.ContentType?.MediaType;
        AfterSubmission?.Invoke();
        if (Error is not null) throw Error;
        HttpContent content = BytesResponse is null ? new StringContent(BodyResponse) : new ByteArrayContent(BytesResponse);
        if (Charset is not null) content.Headers.ContentType!.CharSet = Charset;
        return new HttpResponseMessage(Status) { Content = content };
    }
}
