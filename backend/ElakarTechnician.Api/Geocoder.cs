using System.Globalization;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace ElakarTechnician.Api;
public sealed record GeocodePlace(string Name,double Latitude,double Longitude);
public sealed class Geocoder(IHttpClientFactory clients,IMemoryCache cache,IConfiguration config)
{
    private readonly SemaphoreSlim gate=new(1,1);
    private DateTimeOffset nextRequest=DateTimeOffset.MinValue;
    public async Task<GeocodePlace[]> Lookup(string? q,double? latitude,double? longitude,string? language,CancellationToken ct)
    {
        if(!config.GetValue<bool>("Geocoding:Enabled")) throw new ApiError(503,"geocoding_unavailable");
        var lang=language=="bn"?"bn":"en";
        string path;
        if(!string.IsNullOrWhiteSpace(q)) {
            q=Rules.Text(q,160,"invalid_request");
            path=$"search?format=jsonv2&limit=5&accept-language={lang}&q={Uri.EscapeDataString(q)}";
        } else {
            if(latitude is null || longitude is null) throw new ApiError(400,"invalid_request");
            Rules.Coordinates(latitude.Value,longitude.Value);
            path=$"reverse?format=jsonv2&zoom=14&accept-language={lang}&lat={latitude.Value.ToString("F5",CultureInfo.InvariantCulture)}&lon={longitude.Value.ToString("F5",CultureInfo.InvariantCulture)}";
        }
        if(cache.TryGetValue<GeocodePlace[]>(path,out var cached)) return cached!;
        await gate.WaitAsync(ct);
        try {
            if(cache.TryGetValue<GeocodePlace[]>(path,out cached)) return cached!;
            var delay=nextRequest-DateTimeOffset.UtcNow;
            if(delay>TimeSpan.Zero) await Task.Delay(delay,ct);
            using var client=clients.CreateClient();
            client.BaseAddress=new Uri(config["Geocoding:BaseUrl"] ?? "https://nominatim.openstreetmap.org/");
            client.Timeout=TimeSpan.FromSeconds(15);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("ElakarTechnician-Portfolio/1.0");
            nextRequest=DateTimeOffset.UtcNow.AddMilliseconds(1100);
            using var response=await client.GetAsync(path,ct);
            if(!response.IsSuccessStatusCode) throw new ApiError(503,"geocoding_unavailable");
            using var json=JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
            var elements=json.RootElement.ValueKind==JsonValueKind.Array
                ?json.RootElement.EnumerateArray().ToArray():[json.RootElement];
            var places=elements.Where(e=>e.TryGetProperty("lat",out _) && e.TryGetProperty("lon",out _))
                .Select(e=>new GeocodePlace(e.GetProperty("display_name").GetString() ?? "",
                    double.Parse(e.GetProperty("lat").GetString()!,CultureInfo.InvariantCulture),
                    double.Parse(e.GetProperty("lon").GetString()!,CultureInfo.InvariantCulture))).ToArray();
            cache.Set(path,places,TimeSpan.FromHours(24));
            return places;
        } catch(HttpRequestException) { throw new ApiError(503,"geocoding_unavailable"); }
        catch(TaskCanceledException) when(!ct.IsCancellationRequested) { throw new ApiError(503,"geocoding_unavailable"); }
        finally { gate.Release(); }
    }
}
