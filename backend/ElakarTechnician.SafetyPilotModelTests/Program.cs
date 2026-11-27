using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Infrastructure.Learning;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

var english = new[] { "Isolate power.", "Check the detector.", "Stop if uncertain.", "Secure the supply.", "Check stored energy." };
var blocks = english.Select(line => JsonSerializer.SerializeToElement(new { type = "paragraph", text = line, textBn = "সতর্ক থাকুন।", src = "hidden.png" })).ToArray();
var lesson = new Lesson("Safety", "নিরাপত্তা", null, null, "safe", blocks);
var question = new { en = "What will you check?", bn = "কী যাচাই করবেন?" };
var targets = english.Select((line, i) => new { block = i + 1, criterion = $"Explains {line}" }).ToArray();
var provider = new Provider();
using var http = new HttpClient(provider);
var config = new ConfigurationBuilder().AddInMemoryCollection().Build();
var model = new CloudflareSafetyPilotModel(http, config, NullLogger<CloudflareSafetyPilotModel>.Instance);
await Fails("pilot_unavailable", () => model.Open(lesson, default));
Check(provider.Calls == 0, "missing credentials made no model request");
config["SafetyPilot:AccountId"] = "account";
config["SafetyPilot:ApiToken"] = "fixture";
provider.Output = new { targets, question };
var opening = await model.Open(lesson, default);
Check(opening.Targets.Length == 5 && opening.Question.Bn == question.bn, "accepted grounded bilingual opening");
Check(opening.Targets[0].Evidence.StartsWith(english[0], StringComparison.Ordinal), "loads evidence from the referenced source block");
Check(provider.Url == "https://api.cloudflare.com/client/v4/accounts/account/ai/run/@cf/google/gemma-4-26b-a4b-it"
    && provider.Bearer == "fixture", "authenticated Workers AI request");
using (var sent = JsonDocument.Parse(provider.Input))
{
    var request = sent.RootElement;
    var format = request.GetProperty("response_format");
    Check(format.GetProperty("type").GetString() == "json_schema"
        && format.GetProperty("json_schema").GetProperty("properties").GetProperty("targets").GetProperty("minItems").GetInt32() == 5,
        "requests structured output with five targets");
    Check(!request.GetProperty("chat_template_kwargs").GetProperty("enable_thinking").GetBoolean(),
        "keeps the Gemma budget for the answer");
}
Check(!provider.Input.Contains("hidden.png"), "excluded non-instructional block metadata");
provider.UseChatCompletion = true;
Check((await model.Open(lesson, default)).Question.Bn == question.bn,
    "accepts the live Workers AI chat completion format");
provider.UseChatCompletion = false;
provider.Output = new { targets = targets.Take(4), question };
await Fails("pilot_retry", () => model.Open(lesson, default));
provider.Output = new { targets = targets.Select(t => new { block = 99, t.criterion }), question };
await Fails("pilot_retry", () => model.Open(lesson, default));
var turns = english.Select((_, i) => new PilotTurn(opening.Question, $"Amar uttor {i + 1}")).ToArray();
provider.Output = question;
await Fails("pilot_retry", () => model.Next(lesson, opening.Targets, turns[..1], default));
var followUp = new { en = "When will you stop?", bn = "কখন থামবেন?" };
provider.Output = followUp;
Check((await model.Next(lesson, opening.Targets, turns[..1], default)).Bn == followUp.bn, "accepted the next bilingual question");
provider.Output = new { en = question.en, bn = "" };
await Fails("pilot_retry", () => model.Next(lesson, opening.Targets, turns[..1], default));
var calls = provider.Calls;
await Fails("pilot_retry", () => model.Next(lesson, opening.Targets, turns, default));
Check(provider.Calls == calls, "never generated a sixth question");
var verdicts = turns.Select((t, i) => new { target = i + 1, credit = i != 4, quote = t.Answer!, reason = new { en = "Reason", bn = "কারণ" } }).ToArray();
provider.Output = new { verdicts };
Check((await model.Grade(lesson, opening.Targets, turns, default)).Count(v => v.Credit) == 4, "five ordered verdicts preserve the pass boundary");
provider.Output = new { verdicts = verdicts.Select(v => new { target = 1, v.credit, v.quote, v.reason }) };
await Fails("pilot_retry", () => model.Grade(lesson, opening.Targets, turns, default));
provider.Output = new { verdicts = verdicts.Select(v => new { v.target, v.quote, v.reason }) };
await Fails("pilot_retry", () => model.Grade(lesson, opening.Targets, turns, default));
provider.Output = new { verdicts = verdicts.Select(v => new { v.target, v.credit, quote = turns[0].Answer, v.reason }) };
await Fails("pilot_retry", () => model.Grade(lesson, opening.Targets, turns, default));
provider.Output = "broken JSON";
await Fails("pilot_retry", () => model.Grade(lesson, opening.Targets, turns, default));
provider.Status = HttpStatusCode.TooManyRequests;
await Fails("pilot_retry", () => model.Grade(lesson, opening.Targets, turns, default));
provider.Status = HttpStatusCode.OK;
provider.Output = new { targets, question };
var environment = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT");
try
{
    config["SafetyPilot:TestBaseUrl"] = "http://127.0.0.1:8089/";
    Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", "Production");
    calls = provider.Calls;
    await Fails("pilot_unavailable", () => model.Open(lesson, default));
    Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", "Testing");
    config["SafetyPilot:TestBaseUrl"] = "http://example.invalid/";
    await Fails("pilot_unavailable", () => model.Open(lesson, default));
    Check(calls == provider.Calls, "rejected invalid endpoint overrides before sending credentials");
    config["SafetyPilot:TestBaseUrl"] = "http://127.0.0.1:8089/";
    await model.Open(lesson, default);
    Check(provider.Url!.StartsWith("http://127.0.0.1:8089/client/v4/accounts/test-account/", StringComparison.Ordinal)
        && provider.Bearer == "test-token", "only dummy credentials reached the test transport");
}
finally
{
    Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", environment);
}
Console.WriteLine("PASS Workers AI model boundary checks");

static void Check(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}

static async Task Fails(string code, Func<Task> operation)
{
    try { await operation(); }
    catch (ApiError error) when (error.Status == 503 && error.Code == code) { return; }
    throw new InvalidOperationException($"Expected 503 {code}");
}

sealed class Provider : HttpMessageHandler
{
    public object Output { get; set; } = "";
    public int Calls { get; private set; }
    public string Input { get; private set; } = "";
    public string? Url { get; private set; }
    public string? Bearer { get; private set; }
    public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;
    public bool UseChatCompletion { get; set; }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        Calls++;
        Url = request.RequestUri?.AbsoluteUri;
        Bearer = request.Headers.Authorization?.Parameter;
        Input = await request.Content!.ReadAsStringAsync(ct);
        var response = Output as string ?? JsonSerializer.Serialize(Output);
        object result = UseChatCompletion
            ? new { choices = new[] { new { message = new { content = response } } } }
            : new { response };
        return new HttpResponseMessage(Status) { Content = JsonContent.Create(new { success = true, result }) };
    }
}
