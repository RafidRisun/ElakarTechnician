using System.Globalization;
namespace ElakarTechnician.Api;

// Read-only provider queries with explicit selected columns. Private account
// reads and public discovery use different SQL projections and response types.
public sealed class ProviderQueries(Database db)
{
    // The caller supplies the authenticated owner ID. PostGIS stores longitude
    // as X and latitude as Y; convert the saved point back to the API's field order.
    public async Task<ProviderProfile> GetProfile(Guid providerId)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, """
            SELECT p.id,p.name,p.phone,p.service,p.area,
            ST_Y(p.location::geometry),ST_X(p.location::geometry),p.photo_url,p.demo_verified,
            ARRAY(SELECT badge FROM earned_badges WHERE provider_id=p.id ORDER BY badge),
            p.present_address,p.permanent_address,p.workshop_address,p.gender,p.date_of_birth
            FROM providers p WHERE p.id=$1
            """, providerId);
        await using var reader = await command.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) throw new ApiError(401, "session_expired");
        return new(reader.GetGuid(0), reader.GetString(1), reader.GetString(2), reader.GetString(3), reader.GetString(4),
            reader.GetDouble(5), reader.GetDouble(6), reader.IsDBNull(7) ? null : reader.GetString(7), reader.GetBoolean(8), reader.GetFieldValue<string[]>(9),
            reader.IsDBNull(10) ? null : reader.GetString(10), reader.IsDBNull(11) ? null : reader.GetString(11),
            reader.IsDBNull(12) ? null : reader.GetString(12), reader.IsDBNull(13) ? null : reader.GetString(13),
            reader.IsDBNull(14) ? null : reader.GetFieldValue<DateOnly>(14).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
    }
    // Geography distance is measured in metres: ST_DWithin enforces 500 metres.
    // Only demo-verified providers of the requested service qualify. More badges
    // rank first, then nearer distance, then ID for stable ordering of equal results.
    // Exact coordinates and private details never enter this public projection.
    public async Task<List<PublicProvider>> Search(string service, double latitude, double longitude, int page)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, """
            SELECT p.id,p.name,p.service,p.phone,p.area,p.photo_url,
              ARRAY(SELECT badge FROM earned_badges WHERE provider_id=p.id ORDER BY badge) AS badges
            FROM providers p
            WHERE p.demo_verified AND p.service=$1
              AND ST_DWithin(p.location,ST_SetSRID(ST_MakePoint($2,$3),4326)::geography,500)
            ORDER BY (SELECT count(*) FROM earned_badges WHERE provider_id=p.id) DESC,
              ST_Distance(p.location,ST_SetSRID(ST_MakePoint($2,$3),4326)::geography),p.id
            LIMIT 21 OFFSET $4
            """, service, longitude, latitude, page * 20);
        await using var reader = await command.ExecuteReaderAsync();
        List<PublicProvider> results = [];
        while (await reader.ReadAsync())
            results.Add(new(reader.GetGuid(0), reader.GetString(1), reader.GetString(2), reader.GetString(3),
                reader.GetString(4), reader.IsDBNull(5) ? null : reader.GetString(5), reader.GetFieldValue<string[]>(6)));
        return results;
    }
}
