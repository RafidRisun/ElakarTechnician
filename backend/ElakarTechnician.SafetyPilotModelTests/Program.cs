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
var targets = english.Select((line, i) => new { block = i + 1, criterion = $"Explains {line}", evidence = line }).ToArray();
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
Check(provider.Url == "https://api.cloudflare.com/client/v4/accounts/account/ai/run/@cf/ibm-granite/granite-4.0-h-micro"
    && provider.Bearer == "fixture", "authenticated Workers AI request");
Check(!provider.Input.Contains("hidden.png"), "excluded non-instructional block metadata");
provider.Output = new { targets = targets.Take(4), question };
await Fails("pilot_retry", () => model.Open(lesson, default));
provider.Output = new { targets = targets.Select(t => new { block = 1, t.criterion, t.evidence }), question };
await Fails("pilot_retry", () => model.Open(lesson, default));
var turns = english.Select((_, i) => new PilotTurn(opening.Question, $"Amar uttor {i + 1}")).ToArray();
provider.Output = question;
Check((await model.Next(lesson, opening.Targets, turns[..1], default)).Bn == question.bn, "accepted the next bilingual question");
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

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        Calls++;
        Url = request.RequestUri?.AbsoluteUri;
        Bearer = request.Headers.Authorization?.Parameter;
        Input = await request.Content!.ReadAsStringAsync(ct);
        var response = Output as string ?? JsonSerializer.Serialize(Output);
        return new HttpResponseMessage(Status) { Content = JsonContent.Create(new { success = true, result = new { response } }) };
    }
}
