using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using ElakarTechnician.Api;
using ElakarTechnician.Application.Auth;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace PhoneVerificationTests;

sealed class SmsInbox : ISmsSender
{
    private readonly ConcurrentQueue<(string Phone, string Code, string Message)> deliveries = new();
    public SmsSendStatus NextStatus { get; set; } = SmsSendStatus.Accepted;
    public Func<Task>? BeforeReply { get; set; }
    public int Count => deliveries.Count;
    public string LatestCode(string phone) => deliveries.Last(item => item.Phone == phone).Code;
    public string LatestMessage(string phone) => deliveries.Last(item => item.Phone == phone).Message;

    public async Task<SmsSendResult> SendAsync(string phone, string message, CancellationToken cancellationToken)
    {
        var codes = Regex.Matches(message, @"(?<![0-9])[0-9]{6}(?![0-9])");
        if (codes.Count != 1) throw new InvalidOperationException("Expected exactly one six-digit code in the SMS.");
        deliveries.Enqueue((phone, codes[0].Value, message));
        var status = NextStatus;
        if (BeforeReply is { } beforeReply) await beforeReply().WaitAsync(cancellationToken);
        return new SmsSendResult(status);
    }
}

sealed class TestDatabase : IAsyncDisposable
{
    private readonly NpgsqlConnection admin;
    private readonly string name = "elakar_otp_test_" + Guid.NewGuid().ToString("N");
    public string ConnectionString { get; }
    public Database Db { get; }

    private TestDatabase(NpgsqlConnectionStringBuilder connection)
    {
        admin = new NpgsqlConnection(connection.ConnectionString);
        connection.Database = name;
        ConnectionString = connection.ConnectionString;
        Db = new Database(NpgsqlDataSource.Create(ConnectionString));
    }

    public static async Task<TestDatabase> Create()
    {
        // Match scripts/test-api.py. Only connect to loopback and use a newly generated database.
        var db = new TestDatabase(new NpgsqlConnectionStringBuilder
        {
            Host = "127.0.0.1",
            Port = int.Parse(Environment.GetEnvironmentVariable("ELAKAR_TEST_DB_PORT") ?? "55432"),
            Username = "elakar", Database = "postgres", Pooling = false,
            Password = Environment.GetEnvironmentVariable("ELAKAR_TEST_DB_PASSWORD")
                ?? (await File.ReadAllTextAsync(".local/db-password.txt")).Trim()
        });
        await db.admin.OpenAsync();
        await using var create = new NpgsqlCommand($"CREATE DATABASE {db.name}", db.admin);
        await create.ExecuteNonQueryAsync();
        try
        {
            var services = new ServiceCollection();
            services.AddElakarPersistence(db.ConnectionString);
            await using var provider = services.BuildServiceProvider();
            await using var scope = provider.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<DatabaseSchema>()
                .Migrate(Path.GetFullPath("backend/ElakarTechnician.Api/Sql"));
            return db;
        }
        catch
        {
            await db.DisposeAsync();
            throw;
        }
    }

    public async ValueTask DisposeAsync()
    {
        await Db.Source.DisposeAsync();
        await using var drop = new NpgsqlCommand($"DROP DATABASE {name}", admin);
        await drop.ExecuteNonQueryAsync();
        await admin.DisposeAsync();
    }
}

sealed record Response(int Status, JsonNode? Body)
{
    public string? Error => Body?["code"]?.GetValue<string>();
}

sealed class TestHost(WebApplication app, HttpClient client, SmsInbox sms) : IAsyncDisposable
{
    public SmsInbox Sms => sms;

    public static async Task<TestHost> Start(string connection, string verificationKey, bool smsEnabled = true, bool demo = false)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions
        {
            ApplicationName = typeof(ProvidersController).Assembly.GetName().Name,
        });
        builder.Configuration.Sources.Clear();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Database"] = connection, ["Demo:Enabled"] = demo.ToString(),
            ["Sms:Enabled"] = smsEnabled.ToString(), ["Sms:ApiKey"] = "test-only",
            ["Sms:VerificationKey"] = verificationKey,
        });
        builder.Logging.ClearProviders();
        builder.WebHost.ConfigureKestrel(options => options.Listen(IPAddress.Loopback, 0));
        builder.AddApplicationServices();
        var inbox = new SmsInbox();
        builder.Services.RemoveAll<ISmsSender>();
        builder.Services.AddSingleton<ISmsSender>(inbox);
        var app = builder.Build();
        app.UseMiddleware<ApiErrorMiddleware>();
        app.UseRateLimiter();
        app.UseMiddleware<SessionMiddleware>();
        app.MapControllers();
        await app.StartAsync();
        var client = new HttpClient(new HttpClientHandler { UseCookies = false }) { BaseAddress = new Uri(app.Urls.Single()) };
        client.DefaultRequestHeaders.Add("X-Elakar-Client", "native");
        return new TestHost(app, client, inbox);
    }

    public async Task<Response> Request(string path, object? data = null, string? token = null, HttpMethod? method = null)
    {
        using var request = new HttpRequestMessage(method ?? (data is null ? HttpMethod.Get : HttpMethod.Post), "/api" + path);
        if (data is not null) request.Content = JsonContent.Create(data);
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var response = await client.SendAsync(request);
        var body = await response.Content.ReadAsStringAsync();
        return new Response((int)response.StatusCode, string.IsNullOrWhiteSpace(body) ? null : JsonNode.Parse(body));
    }

    public async ValueTask DisposeAsync()
    {
        client.Dispose();
        await app.StopAsync();
        await app.DisposeAsync();
    }
}
