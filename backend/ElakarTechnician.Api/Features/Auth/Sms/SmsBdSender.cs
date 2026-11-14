using System.Globalization;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace ElakarTechnician.Api;

// Feature-owned transport only. Durable challenge/abuse/spend accounting belongs
// in the future verification workflow, before it is exposed through any endpoint.
public sealed class SmsBdSender(IHttpClientFactory clients, IOptions<SmsBdOptions> options) : ISmsSender
{
    private readonly SmsBdOptions settings = options.Value;
    private static readonly SmsSendResult Unknown = new(SmsSendStatus.Unknown);

    public async Task<SmsSendResult> SendAsync(string phone, string message, CancellationToken cancellationToken = default)
    {
        if (!settings.Enabled) return new(SmsSendStatus.Disabled);
        var recipient = Rules.Phone(phone);
        if (string.IsNullOrWhiteSpace(message) || message.Length > 800)
            throw new ArgumentException("SMS text must contain 1 to 800 characters.", nameof(message));
        cancellationToken.ThrowIfCancellationRequested();
        using var client = clients.CreateClient(SmsServices.ClientName);
        using var body = new FormUrlEncodedContent(new Dictionary<string, string>
            { ["api_key"] = settings.ApiKey!, ["to"] = recipient, ["msg"] = message });
        try
        {
            // Exactly one application submission attempt. The key is in the body,
            // never in the URL. No retry or provider response/exception logging.
            using var response = await client.PostAsync("https://api.sms.net.bd/sendsms", body, cancellationToken);
            if (!response.IsSuccessStatusCode && ((int)response.StatusCode < 400 || (int)response.StatusCode >= 500))
                return Unknown;
            return ParseResponse(await response.Content.ReadAsByteArrayAsync(cancellationToken), response.IsSuccessStatusCode);
        }
        catch (HttpRequestException) { return Unknown; }
        catch (OperationCanceledException) { return Unknown; }
        catch (IOException) { return Unknown; }
    }

    private static SmsSendResult ParseResponse(ReadOnlyMemory<byte> body, bool httpSuccess)
    {
        try
        {
            // Parse bounded UTF-8 JSON bytes directly; a provider-controlled charset
            // must not trigger a decoder exception containing upstream header text.
            using var json = JsonDocument.Parse(body);
            var root = json.RootElement;
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("error", out var error) || !TryNumber(error, out var code))
                return Unknown;
            if (code is 400 or 403 or 404 or 405 or 410 or 411 or 412 or 413 or 414 or 415 or 416 or 417 or 420)
                return new(SmsSendStatus.Rejected, ProviderErrorCode: code);
            if (!httpSuccess || code != 0 || !root.TryGetProperty("data", out var data)
                || data.ValueKind != JsonValueKind.Object || !data.TryGetProperty("request_id", out var id))
                return Unknown;
            // Only numeric IDs are accepted; malformed provider text cannot escape
            // as a request ID. Both number and numeric-string responses are supported.
            var text = id.ValueKind == JsonValueKind.String ? id.GetString() : id.GetRawText();
            if (!long.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out var requestId) || requestId <= 0)
                return Unknown;
            return new(SmsSendStatus.Accepted, requestId.ToString(CultureInfo.InvariantCulture));
        }
        catch (JsonException) { return Unknown; }
        // JsonDocument decodes strings lazily: malformed UTF-8 or surrogate
        // escapes can throw here even after the document's structure was parsed.
        // Keep this catch inside the response parser, away from HTTP/configuration.
        catch (InvalidOperationException) { return Unknown; }
    }

    private static bool TryNumber(JsonElement value, out int number)
    {
        if (value.ValueKind == JsonValueKind.Number) return value.TryGetInt32(out number);
        if (value.ValueKind == JsonValueKind.String)
            return int.TryParse(value.GetString(), NumberStyles.None, CultureInfo.InvariantCulture, out number);
        number = 0;
        return false;
    }
}
