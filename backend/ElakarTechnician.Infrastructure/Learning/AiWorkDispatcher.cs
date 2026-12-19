using System.Text.Json;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Infrastructure.CourseAdmin;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ElakarTechnician.Infrastructure.Learning;

public static class AiLearningRegistration
{
    public static void AddAiLearning(this IServiceCollection services, string webRootPath)
    {
        services.AddHttpClient<AiLearningClient>(http =>
        {
            http.Timeout = TimeSpan.FromSeconds(65);
            http.MaxResponseContentBufferSize = 12 * 1024 * 1024;
        }).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
        services.AddScoped<IAiQuizzes, AiQuizzes>();
        services.AddScoped<IAiCourseImports, AiCourseImports>();
        services.AddSingleton(new AiPdfStorage(webRootPath));
        services.AddScoped<IAiPdfUploads, AiPdfUploads>();
        services.AddHostedService<AiWorkDispatcher>();
    }
}

internal sealed class AiWorkDispatcher(Database database, IServiceScopeFactory scopes, ILogger<AiWorkDispatcher> logger) : BackgroundService
{
    private sealed record Work(Guid Id, string Kind, string State, string Payload, int Failures);
    private const int MaxFailures = 8;

    protected override async Task ExecuteAsync(CancellationToken token)
    {
        while (!token.IsCancellationRequested)
        {
            try
            {
                using var scope = scopes.CreateScope();
                var client = scope.ServiceProvider.GetRequiredService<AiLearningClient>();
                if (client.Configured && await Claim(token) is { } work)
                {
                    AiResult result;
                    try
                    {
                        result = await client.Send(work.Kind, work.Id,
                            work.State == "queued" ? JsonSerializer.Deserialize<JsonElement>(work.Payload) : null, token);
                    }
                    catch (ApiError error)
                    {
                        await RecordFailure(work, error.Code);
                        continue;
                    }
                    if (result.State is not ("queued" or "working" or "ready" or "failed")
                        || (result.State == "ready" && result.Result is null))
                    {
                        await RecordFailure(work, "ai_invalid_response");
                        continue;
                    }
                    var state = result.State is "ready" or "failed" ? result.State : "working";
                    await database.Execute("""
                        UPDATE ai_learning_work SET state=$2,result=$3::jsonb,dispatch_failures=0,next_poll=now()+interval '4 seconds'
                        WHERE id=$1 AND state IN ('queued','working')
                        """, work.Id, state, result.Result?.GetRawText());
                    continue;
                }
            }
            catch (OperationCanceledException) when (token.IsCancellationRequested) { return; }
            catch (Exception error)
            {
                logger.LogWarning("AI learning dispatch will retry after {ExceptionType}", error.GetType().Name);
            }
            await Task.Delay(TimeSpan.FromSeconds(3), token);
        }
    }

    private async Task RecordFailure(Work work, string code)
    {
        // Reuse the operation ID after a lost reply. Provider quota waits are
        // durable worker states and do not consume this transport retry budget.
        var failures = work.Failures + 1;
        var terminal = code == "ai_request_rejected" || failures >= MaxFailures;
        var delay = Math.Min(300, 5 << Math.Min(failures - 1, 6)) + Random.Shared.Next(5);
        await database.Execute("""
            UPDATE ai_learning_work SET dispatch_failures=$2,
                state=CASE WHEN $3 THEN 'failed' ELSE state END,
                result=CASE WHEN $3 THEN jsonb_build_object('code', $4::text) ELSE result END,
                next_poll=now()+make_interval(secs => $5)
            WHERE id=$1 AND state IN ('queued','working')
            """, work.Id, failures, terminal, code, delay);
        logger.LogWarning("AI {Kind} operation {Operation} dispatch failure {Attempt}: {Code}, terminal={Terminal}",
            work.Kind, work.Id, failures, code, terminal);
    }

    private async Task<Work?> Claim(CancellationToken token)
    {
        await using var connection = await database.Source.OpenConnectionAsync(token);
        await using var command = Database.Command(connection, """
            UPDATE ai_learning_work SET next_poll=now()+interval '2 minutes'
            WHERE id=(
                SELECT id FROM ai_learning_work WHERE state IN ('queued','working') AND next_poll<=now()
                ORDER BY next_poll FOR UPDATE SKIP LOCKED LIMIT 1
            )
            RETURNING id,kind,state,CASE WHEN state='queued' THEN payload::text ELSE '' END,dispatch_failures
            """);
        await using var reader = await command.ExecuteReaderAsync(token);
        return await reader.ReadAsync(token)
            ? new(reader.GetGuid(0), reader.GetString(1), reader.GetString(2), reader.GetString(3), reader.GetInt32(4))
            : null;
    }
}
