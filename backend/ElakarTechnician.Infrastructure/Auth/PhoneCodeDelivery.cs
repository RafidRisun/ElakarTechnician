using System.Threading.Channels;
using ElakarTechnician.Application.Auth;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ElakarTechnician.Infrastructure.Auth;

// Recovery returns conditional acceptance without waiting for the gateway.
// Only committed, spend-limited reservations enter this process-local queue.
internal sealed class PhoneCodeDelivery(IServiceScopeFactory scopes, ISmsSender sender, ILogger<PhoneCodeDelivery> logger) : BackgroundService
{
    private sealed record Message(Guid Id, string Phone, string Text)
    {
        public override string ToString() => nameof(Message);
    }

    private readonly Channel<Message> resets = Channel.CreateBounded<Message>(PhoneVerificationChallenges.SendLimit);

    internal void QueueReset(Guid id, string phone, string code)
    {
        var message = new Message(id, phone, $"Elakar: পাসওয়ার্ড রিসেট/Password reset: {code}. ৫ মিনিট/5 min.");
        if (!resets.Writer.TryWrite(message))
            logger.LogWarning("Password recovery SMS queue was unavailable.");
    }

    internal async Task<SmsSendStatus> SendVerification(
        Guid id, string phone, string code, CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ElakarDbContext>();
        return await Dispatch(db, new(id, phone, $"Elakar Technician কোড/Code: {code}. মেয়াদ ৫ মিনিট/5 min."),
            cancellationToken);
    }

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Parallel.ForEachAsync(resets.Reader.ReadAllAsync(stoppingToken), new ParallelOptions
        {
            MaxDegreeOfParallelism = PhoneVerificationChallenges.SendLimit,
            CancellationToken = stoppingToken
        }, async (message, token) =>
        {
            try
            {
                // A handset can receive its code before the gateway replies.
                // From the start of submission a crash leaves delivery unknown.
                await using var scope = scopes.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<ElakarDbContext>();
                var started = await db.PhoneVerificationChallenges
                    .Where(row => row.Id == message.Id && row.Delivery == "pending"
                        && row.SupersededAt == null && row.ExpiresAt > DateTime.UtcNow)
                    .ExecuteUpdateAsync(setters => setters.SetProperty(row => row.Delivery, "unknown"), token);
                if (started == 1) await Dispatch(db, message, token);
            }
            catch (Exception error)
            {
                // Never log the recipient, code, or provider exception message.
                logger.LogError("Password recovery SMS dispatch failed ({ExceptionType}).", error.GetType().Name);
            }
        });

    private async Task<SmsSendStatus> Dispatch(ElakarDbContext db, Message message, CancellationToken cancellationToken)
    {
        SmsSendResult result;
        try { result = await sender.SendAsync(message.Phone, message.Text, cancellationToken); }
        catch (OperationCanceledException) { result = new(SmsSendStatus.Unknown); }
        var delivery = result.Status switch
        {
            SmsSendStatus.Accepted => "accepted",
            SmsSendStatus.Disabled or SmsSendStatus.Rejected => "rejected",
            _ => "unknown"
        };
        await db.PhoneVerificationChallenges.Where(row => row.Id == message.Id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(row => row.Delivery, delivery));
        return result.Status;
    }
}
