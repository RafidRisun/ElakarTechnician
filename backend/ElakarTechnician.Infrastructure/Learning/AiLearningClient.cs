using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ElakarTechnician.Application.Common;
using Microsoft.Extensions.Configuration;

namespace ElakarTechnician.Infrastructure.Learning;

internal sealed class AiLearningClient(HttpClient http, IConfiguration configuration)
{
    internal static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    internal bool Configured => Uri.TryCreate(configuration["AiLearning:Url"], UriKind.Absolute, out var uri) &&
        uri.Scheme is "http" or "https" && !string.IsNullOrWhiteSpace(configuration["AiLearning:ServiceToken"]);

    internal async Task<bool> Available(CancellationToken token)
    {
        if (!Configured || !Directory.Exists(configuration["AiLearning:SourceDirectory"])) return false;
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(token);
        timeout.CancelAfter(TimeSpan.FromSeconds(4));
        try
        {
            var state = await Request<JsonElement>("/v1/ready", null, timeout.Token);
            return state.TryGetProperty("ready", out var ready) && ready.ValueKind == JsonValueKind.True;
        }
        catch (ApiError) { return false; }
        catch (OperationCanceledException) when (!token.IsCancellationRequested) { return false; }
    }

    internal Task<AiResult> Send(string kind, Guid id, object? payload, CancellationToken token) =>
        Request<AiResult>($"/v1/operations/{kind}/{id}", payload, token, background: kind is "import" or "index");

    internal Task<JsonElement> ReadPages(Guid id, Guid document, int after, CancellationToken token) =>
        Request<JsonElement>($"/v1/operations/import/{id}/documents/{document}/pages?after={after}", null, token);

    private async Task<T> Request<T>(string path, object? payload, CancellationToken token, bool background = false)
    {
        if (!Configured) throw new ApiError(503, "ai_unavailable");
        using var request = new HttpRequestMessage(payload is null ? HttpMethod.Get : HttpMethod.Put,
            configuration["AiLearning:Url"]!.TrimEnd('/') + path);
        request.Headers.Authorization = new("Bearer", configuration["AiLearning:ServiceToken"]);
        if (payload is not null) request.Content = JsonContent.Create(payload, options: Json);
        try
        {
            using var response = await http.SendAsync(request, token);
            if (response.StatusCode == HttpStatusCode.TooManyRequests)
                throw new ApiError(429, "ai_busy");
            if (background && (int)response.StatusCode is >= 400 and < 500 && response.StatusCode != HttpStatusCode.RequestTimeout)
                throw new ApiError(503, "ai_request_rejected");
            if (!response.IsSuccessStatusCode)
                throw new ApiError(503, "ai_unavailable");
            return await response.Content.ReadFromJsonAsync<T>(Json, token) is { } result
                ? result : throw new ApiError(503, "ai_unavailable");
        }
        catch (Exception error) when (error is HttpRequestException or JsonException || error is OperationCanceledException && !token.IsCancellationRequested)
        {
            throw new ApiError(503, "ai_unavailable");
        }
    }
}

internal sealed record AiResult(string State, JsonElement? Result);
