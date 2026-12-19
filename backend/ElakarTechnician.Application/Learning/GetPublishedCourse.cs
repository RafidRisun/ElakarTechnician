using ElakarTechnician.Application.Courses;
using ElakarTechnician.Application.Providers;
using ElakarTechnician.Domain.Learning;
using static ElakarTechnician.Application.Learning.LearningRules;

namespace ElakarTechnician.Application.Learning;

public sealed class GetPublishedCourse(IProfileReader profiles, ICourseCatalog catalog, ILearningProgressReader progress)
{
    public async Task<PublicCourse> Execute(Guid providerId, string badge, CancellationToken cancellationToken)
    {
        var profile = await profiles.Read(providerId, cancellationToken);
        var course = await catalog.Get(badge, profile.Service);
        var revision = course.Key;
        var (completed, passedQuizIds) = await progress.Read(providerId, revision, cancellationToken);
        var activeQuiz = course.Quizzes?.FirstOrDefault(quiz => !passedQuizIds.Contains(quiz.Id)) ?? course.Quizzes?.LastOrDefault();

        // Learners receive question options. Answer keys stay in the assessment workflow.
        return new(course.Id, revision, course.SchemaVersion, course.Badge, course.Title, course.TitleBn,
            course.Lessons.Select(lesson => new PublicLesson(lesson.Id, lesson.Title, lesson.TitleBn, lesson.Body, lesson.BodyBn, lesson.Blocks)),
            (course.Questions ?? []).Select(ToPublicQuestion),
            (course.Quizzes ?? []).Select(quiz => new PublicQuiz(quiz.Id, quiz.Title, quiz.TitleBn, quiz.LessonIds,
                quiz.AttemptSize is null ? quiz.Questions.Select(ToPublicQuestion) : [], quiz.AttemptSize)),
            (course.Quizzes ?? []).Where(quiz => passedQuizIds.Contains(quiz.Id)).Select(quiz => quiz.Id),
            completed, course.Lessons.Length, course.SchemaVersion >= 2 ? course.SchemaVersion == Course.AiSchema ? 25 : course.Quizzes!.Sum(quiz => quiz.QuestionCount) : course.Questions!.Length,
            80, course.SchemaVersion == Course.AiSchema ? 4 : QuizScoring.PassScore(activeQuiz?.QuestionCount ?? course.Questions!.Length), 200);
    }
}
