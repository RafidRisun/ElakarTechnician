using System.Globalization;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Learning;

namespace ElakarTechnician.Application.CourseAdmin;

public sealed record LatestInvoice(string Reference, string Badge, DateTime CreatedAt);
public sealed record ReviewProvider(Guid Id, string Name, string Phone, LatestInvoice? LatestInvoice);
public sealed record ProviderReviewPage(List<ReviewProvider> Items, Guid? Next);
public sealed record CurrentModule(string Revision, string Title, string TitleBn, int LessonsReviewed, int LessonCount,
    int GroupsPassed, int GroupCount, bool Completed);
public sealed record EarlierQualification(Guid AttemptId, string Revision, DateTime PassedAt);
public sealed record ReviewBadge(string Badge, CurrentModule? Current, EarlierQualification? EarlierPass, BadgeInvoice? Invoice);
public sealed record ProviderReview(Guid Id, string Name, string Phone, string Service, bool ManualReview, List<ReviewBadge> Badges);
public sealed record ManualBadgeState(bool Enabled, int Version);
public sealed record BadgeReviewMode(bool Enabled);

public sealed record ProviderReviewSearch(string SearchText, string Phone, long Reference, Guid? After, int Limit);
public sealed record ManualBadgeChange(Guid ActorId, Guid ProviderId, string Badge, long Reference, bool Enabled, int Version);

public interface IBadgeReviewOperations
{
    Task<ProviderReviewPage> List(ProviderReviewSearch search);
    Task<ProviderReview> Detail(Guid providerId, bool manualReview);
    Task<ManualBadgeState> Change(ManualBadgeChange change);
}

public sealed class ReviewProviderBadges(IBadgeReviewOperations badges, BadgeReviewMode mode)
{
    public Task<ProviderReviewPage> List(string? search, Guid? after, int limit)
    {
        if (limit is < 1 or > 100 || search?.Length > 50)
            throw new ApiError(400, "invalid_search");

        // Keep invoice references as text. Bangladesh phones also accept a country prefix.
        var number = (search ?? "").Trim().Replace(" ", "").Replace("-", "");
        number = string.Concat(number.Select(c => c is >= '০' and <= '৯' ? (char)('0' + c - '০') : c));
        var phone = number.StartsWith("+8801", StringComparison.Ordinal) ? number[3..]
            : number.StartsWith("8801", StringComparison.Ordinal) ? number[2..] : number;
        long.TryParse(number, NumberStyles.None, CultureInfo.InvariantCulture, out var reference);
        if (number.StartsWith('0')) reference = 0;
        return badges.List(new(number, phone, reference, after, limit));
    }

    public Task<ProviderReview> Detail(Guid providerId) => badges.Detail(providerId, mode.Enabled);

    public Task<ManualBadgeState> Change(Guid actorId, Guid providerId, string badge, string? referenceText, bool enabled, int version)
    {
        if (!mode.Enabled) throw new ApiError(403, "manual_review_disabled");
        Rules.Badge(badge);
        if (version < 0 || !long.TryParse(referenceText, NumberStyles.None, CultureInfo.InvariantCulture, out var reference) ||
            reference <= 0)
            throw new ApiError(400, "invalid_review");
        return badges.Change(new(actorId, providerId, badge, reference, enabled, version));
    }

    public static ManualBadgeState NextState(ManualBadgeState current, ManualBadgeChange change)
    {
        if (current.Enabled == change.Enabled) return current;
        if (current.Version != change.Version) throw new ApiError(409, "badge_conflict");
        return new(change.Enabled, current.Version + 1);
    }
}
