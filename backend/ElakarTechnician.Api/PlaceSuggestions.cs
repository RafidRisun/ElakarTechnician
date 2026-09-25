using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace ElakarTechnician.Api;

// Photon supports search-as-you-type. Never send autocomplete to public Nominatim.
public sealed class PlaceSuggestions(IHttpClientFactory clients, IMemoryCache cache, IConfiguration config)
{
    private readonly SemaphoreSlim gate = new(1, 1);
    private DateTimeOffset nextRequest = DateTimeOffset.MinValue;

    public async Task<GeocodePlace[]> Lookup(string? q, string? language, CancellationToken ct)
    {
        q = q?.Trim() ?? "";
        if (q.Length > 160) throw new ApiError(400, "invalid_request");
        if (q.Length < 3) return [];
        if (!config.GetValue<bool>("PlaceSuggestions:Enabled")) throw new ApiError(503, "geocoding_unavailable");
        var baseUrl = config["PlaceSuggestions:BaseUrl"] ?? "https://photon.komoot.io/";
        // The public Photon instance supports English, but not lang=bn. Its default uses local names.
        var path = $"api?q={Uri.EscapeDataString(q)}&limit=5" + (language == "bn" ? "" : "&lang=en");
        var key = "photon:" + baseUrl + path;
        if (cache.TryGetValue<GeocodePlace[]>(key, out var cached)) return cached!;
        await gate.WaitAsync(ct);
        try
        {
            if (cache.TryGetValue<GeocodePlace[]>(key, out cached)) return cached!;
            var delay = nextRequest - DateTimeOffset.UtcNow;
            if (delay > TimeSpan.Zero) await Task.Delay(delay, ct);
            using var client = clients.CreateClient();
            client.BaseAddress = new Uri(baseUrl);
            client.Timeout = TimeSpan.FromSeconds(15);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("ElakarTechnician-Portfolio/1.0");
            nextRequest = DateTimeOffset.UtcNow.AddMilliseconds(1100);
            using var response = await client.GetAsync(path, ct);
            if (!response.IsSuccessStatusCode) throw new ApiError(503, "geocoding_unavailable");
            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
            if (json.RootElement.ValueKind != JsonValueKind.Object ||
                !json.RootElement.TryGetProperty("features", out var features) || features.ValueKind != JsonValueKind.Array)
                throw new ApiError(503, "geocoding_unavailable");
            var places = new List<GeocodePlace>();
            foreach (var feature in features.EnumerateArray())
            {
                if (feature.ValueKind != JsonValueKind.Object ||
                    !feature.TryGetProperty("geometry", out var geometry) || geometry.ValueKind != JsonValueKind.Object ||
                    !geometry.TryGetProperty("coordinates", out var coordinates) || coordinates.ValueKind != JsonValueKind.Array || coordinates.GetArrayLength() != 2 ||
                    coordinates[0].ValueKind != JsonValueKind.Number || coordinates[1].ValueKind != JsonValueKind.Number ||
                    !coordinates[0].TryGetDouble(out var longitude) || !coordinates[1].TryGetDouble(out var latitude) ||
                    !double.IsFinite(latitude) || !double.IsFinite(longitude) || Math.Abs(latitude) > 90 || Math.Abs(longitude) > 180 ||
                    !feature.TryGetProperty("properties", out var properties) || properties.ValueKind != JsonValueKind.Object) continue;
                var parts = new[] { "name", "housenumber", "street", "district", "city", "state", "country" }
                    .Select(field => properties.TryGetProperty(field, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString()?.Trim() : null)
                    .Where(value => !string.IsNullOrEmpty(value)).Distinct();
                var name = string.Join(", ", parts);
                if (name.Length == 0) continue;
                places.Add(new GeocodePlace(name, latitude, longitude));
                if (places.Count == 5) break;
            }
            var result = places.ToArray();
            cache.Set(key, result, TimeSpan.FromHours(24));
            return result;
        }
        catch (HttpRequestException) { throw new ApiError(503, "geocoding_unavailable"); }
        catch (JsonException) { throw new ApiError(503, "geocoding_unavailable"); }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested) { throw new ApiError(503, "geocoding_unavailable"); }
        finally { gate.Release(); }
    }
}
