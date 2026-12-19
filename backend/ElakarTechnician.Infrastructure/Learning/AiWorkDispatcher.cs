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
    private sealed record Work(Guid Id, string Kind, string State, string Payload);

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
                    catch (ApiError)
                    {
                        // A lost response leaves the same operation available for replay.
                        await database.Execute("UPDATE ai_learning_work SET next_poll=now()+interval '10 seconds' WHERE id=$1", work.Id);
                        continue;
                    }
                    var state = result.State is "ready" or "failed" ? result.State : "working";
                    await database.Execute("""
                        UPDATE ai_learning_work SET state=$2,result=$3::jsonb,next_poll=now()+interval '4 seconds'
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

    private async Task<Work?> Claim(CancellationToken token)
    {
        await using var connection = await database.Source.OpenConnectionAsync(token);
        await using var command = Database.Command(connection, """
            UPDATE ai_learning_work SET next_poll=now()+interval '2 minutes'
            WHERE id=(
                SELECT id FROM ai_learning_work WHERE state IN ('queued','working') AND next_poll<=now()
                ORDER BY next_poll FOR UPDATE SKIP LOCKED LIMIT 1
            )
            RETURNING id,kind,state,CASE WHEN state='queued' THEN payload::text ELSE '' END
            """);
        await using var reader = await command.ExecuteReaderAsync(token);
        return await reader.ReadAsync(token) ? new(reader.GetGuid(0), reader.GetString(1), reader.GetString(2), reader.GetString(3)) : null;
    }
}
