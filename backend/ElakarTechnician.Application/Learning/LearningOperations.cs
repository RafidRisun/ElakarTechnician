using ElakarTechnician.Application.Courses;

namespace ElakarTechnician.Application.Learning;

public sealed record LearningOptions(bool ManualPayment, bool DemoEnabled);
public sealed record LearningProgressSnapshot(int Completed, HashSet<string> PassedQuizIds);

public interface ILearningProgressReader
{
    Task<LearningProgressSnapshot> Read(Guid providerId, string courseKey, CancellationToken cancellationToken);
}

public interface ILearningAttemptReader
{
    Task<List<LearningAttempt>> GetPendingBadges(Guid providerId, CancellationToken cancellationToken);
    Task<LearningAttempt> GetAttempt(Guid providerId, Guid attempt, CancellationToken cancellationToken);
}

public interface ILearningWrites
{
    Task<LessonProgressResponse> CompleteLesson(Guid providerId, Course course, int index);
    Task<PublicQuizDraw> StartQuizDraw(Guid providerId, Course course, CourseQuiz quiz, int size);
    Task<LearningAttempt> SubmitQuizGroup(Guid providerId, Course course, CourseQuiz quiz, int[] answers, Guid? drawId);
    Task<LearningAttempt> SubmitLegacyQuiz(Guid providerId, Course course, int[] answers);
    Task PayDemo(Guid providerId, Guid attempt);
}

public interface IIssueBadgeInvoice
{
    Task<BadgeInvoice> CreateOrResume(Guid providerId, Guid attempt);
}

public interface IBadgeInvoiceReader
{
    Task<BadgeInvoice> Get(Guid providerId, long reference, CancellationToken cancellationToken);
    Task<List<BadgeInvoice>> List(Guid providerId, CancellationToken cancellationToken);
}
