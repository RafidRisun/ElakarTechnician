using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Courses;

namespace ElakarTechnician.Application.Learning;

public static class LearningRules
{
    public static void RequireRevision(Course course, string? revision)
    {
        if (course.SchemaVersion == 2 && revision != course.Key)
            throw new ApiError(409, "content_changed");
    }

    public static void RequireLessonAvailable(Course course, int index, int completed, HashSet<string> passed)
    {
        if (index > completed)
            throw new ApiError(409, "review_lessons");
        var boundary = course.SchemaVersion == 2
            ? course.Quizzes!.FirstOrDefault(group => !passed.Contains(group.Id))
            : null;
        if (boundary is not null && index > FindLesson(course, boundary.LessonIds[^1]))
            throw new ApiError(409, "review_lessons");
    }

    public static void RequireQuizReady(Course course, CourseQuiz quiz, int completed, HashSet<string> passed)
    {
        var next = course.Quizzes!.FirstOrDefault(group => !passed.Contains(group.Id));
        if (next?.Id != quiz.Id || completed <= FindLesson(course, quiz.LessonIds[^1]))
            throw new ApiError(409, "review_lessons");
    }

    public static int FindLesson(Course course, string id) =>
        Array.FindIndex(course.Lessons, lesson => lesson.Id == id);

    public static PublicQuestion ToPublicQuestion(Question question) =>
        new(question.QuestionText, question.QuestionBn, question.Options, question.OptionsBn);
}
