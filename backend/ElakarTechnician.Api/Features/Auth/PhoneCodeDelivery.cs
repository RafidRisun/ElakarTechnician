using System.Threading.Channels;

namespace ElakarTechnician.Api;

// Recovery returns conditional acceptance without waiting for the gateway.
// Only committed, spend-limited reservations enter this process-local queue.
public sealed class PhoneCodeDelivery(Database db, ISmsSender sender, ILogger<PhoneCodeDelivery> logger) : BackgroundService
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

    internal Task<SmsSendStatus> SendVerification(Guid id, string phone, string code, CancellationToken cancellationToken) =>
        Dispatch(new(id, phone, $"Elakar Technician কোড/Code: {code}. মেয়াদ ৫ মিনিট/5 min."), cancellationToken);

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
                var started = await db.Execute("""
                    UPDATE phone_verification_challenges SET delivery='unknown'
                    WHERE id=$1 AND delivery='pending' AND superseded_at IS NULL AND expires_at>statement_timestamp()
                    """, message.Id);
                if (started == 1) await Dispatch(message, token);
            }
            catch (Exception error)
            {
                // Never log the recipient, code, or provider exception message.
                logger.LogError("Password recovery SMS dispatch failed ({ExceptionType}).", error.GetType().Name);
            }
        });

    private async Task<SmsSendStatus> Dispatch(Message message, CancellationToken cancellationToken)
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
        await db.Execute("UPDATE phone_verification_challenges SET delivery=$2 WHERE id=$1", message.Id, delivery);
        return result.Status;
    }
}
