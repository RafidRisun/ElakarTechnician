using Npgsql;

namespace ElakarTechnician.Api;

public sealed record BadgeInvoice(string Reference, string ProviderName, string Badge, string CourseRevision,
    int AmountBdt, string Recipient, string SupportPhone, DateTime CreatedAt, bool Enabled, int Version);

public sealed class BadgeInvoices(Database db, IConfiguration config)
{
    private const string Details = """
        SELECT i.reference::text, i.provider_name, i.badge, a.course_key,
               i.amount_bdt, i.recipient, i.support_phone, i.created_at, COALESCE(b.enabled, false), COALESCE(b.version, 0)
        FROM badge_invoices i JOIN quiz_attempts a ON a.id = i.attempt_id
        LEFT JOIN manual_badges b ON b.provider_id=i.provider_id AND b.badge=i.badge
        """;

    public async Task<BadgeInvoice> CreateOrResume(Guid owner, Guid attempt)
    {
        RequireManualMode();
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        string badge;
        // The invoice has separate unique keys for the attempt and the provider/badge.
        // Serialize retries for one attempt before resolving the provider/badge conflict.
        await using (var qualification = Database.Command(connection, """
            SELECT badge, qualifies_badge AND score >= quiz_pass_score(total)
            FROM quiz_attempts WHERE provider_id = $1 AND id = $2 FOR UPDATE
            """, owner, attempt))
        await using (var reader = await qualification.ExecuteReaderAsync())
        {
            if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
            if (!reader.GetBoolean(1)) throw new ApiError(409, "quiz_not_passed");
            badge = reader.GetString(0);
        }

        // Keep the original snapshot even if a later pass qualifies for the same badge.
        await using (var insert = Database.Command(connection, """
            INSERT INTO badge_invoices(provider_id, badge, attempt_id, provider_name, amount_bdt, recipient, support_phone)
            SELECT id, $2, $3, name, 200, '01671048227', '01671048227' FROM providers WHERE id = $1
            ON CONFLICT (provider_id, badge) DO NOTHING
            """, owner, badge, attempt))
            await insert.ExecuteNonQueryAsync();
        await using var select = Database.Command(connection, Details + " WHERE i.provider_id = $1 AND i.badge = $2", owner, badge);
        var invoice = await Read(select);
        await transaction.CommitAsync();
        return invoice;
    }

    public async Task<BadgeInvoice> Get(Guid owner, long reference)
    {
        RequireManualMode();
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var select = Database.Command(connection, Details + " WHERE i.provider_id = $1 AND i.reference = $2", owner, reference);
        return await Read(select);
    }

    private static async Task<BadgeInvoice> Read(NpgsqlCommand select)
    {
        await using var reader = await select.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
        return FromRow(reader);
    }

    public async Task<List<BadgeInvoice>> List(Guid owner)
    {
        RequireManualMode();
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var select = Database.Command(connection, Details + " WHERE i.provider_id=$1 ORDER BY i.created_at DESC,i.reference DESC", owner);
        await using var reader = await select.ExecuteReaderAsync();
        List<BadgeInvoice> invoices = [];
        while (await reader.ReadAsync()) invoices.Add(FromRow(reader));
        return invoices;
    }

    private void RequireManualMode()
    {
        if (!BadgePaymentMode.IsManual(config)) throw new ApiError(403, "manual_payment_disabled");
    }

    private static BadgeInvoice FromRow(NpgsqlDataReader reader) =>
        new(reader.GetString(0), reader.GetString(1), reader.GetString(2), reader.GetString(3),
            reader.GetInt32(4), reader.GetString(5), reader.GetString(6), reader.GetDateTime(7), reader.GetBoolean(8), reader.GetInt32(9));
}
