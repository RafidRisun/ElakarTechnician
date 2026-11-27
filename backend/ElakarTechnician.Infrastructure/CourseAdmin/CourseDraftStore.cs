using Npgsql;
using System.Text.Json;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

// Map an editable course to its ordered parent, lesson, group and question rows.
// Each caller owns the transaction that protects the draft.
internal static class CourseDraftStore
{
    internal static Task Insert(ElakarDbContext context, string courseId, Course course)
    {
        context.Courses.Add(new CourseRow
        {
            Id = courseId,
            SchemaVersion = course.SchemaVersion,
            ContentId = course.Id,
            Badge = course.Badge,
            Service = course.Service,
            Title = course.Title,
            TitleBn = course.TitleBn,
        });
        return WriteChildren(context, courseId, course, replace: false);
    }

    // Replace ordered draft children as one part of the editor's transaction.
    // Stored positions preserve presentation order; stable IDs preserve course references.
    internal static async Task WriteChildren(ElakarDbContext context, string courseId, Course course, bool replace)
    {
        if (replace)
        {
            await context.CourseLessons.Where(lesson => lesson.CourseId == courseId).ExecuteDeleteAsync();
            // Each group's foreign key cascades to its questions.
            await context.CourseQuizGroups.Where(group => group.CourseId == courseId).ExecuteDeleteAsync();
        }
        for (int position = 0; position < course.Lessons.Length; position++)
        {
            var lesson = course.Lessons[position];
            context.CourseLessons.Add(new CourseLessonRow
            {
                CourseId = courseId,
                Position = position,
                Id = lesson.Id,
                Title = lesson.Title,
                TitleBn = lesson.TitleBn,
                Body = lesson.Body,
                BodyBn = lesson.BodyBn,
                Blocks = lesson.Blocks is null ? null : JsonSerializer.Serialize(lesson.Blocks),
            });
        }
        // Represent the legacy final quiz as a storage-only group. Read converts it
        // back to Course.Questions so legacy serialization and revision hashes stay compatible.
        var groups = course.SchemaVersion == 1 ? new[] { new CourseQuiz("legacy-final", "", "", [], course.Questions!) } : course.Quizzes!;
        for (int position = 0; position < groups.Length; position++)
        {
            var quiz = groups[position];
            context.CourseQuizGroups.Add(new CourseQuizGroupRow
            {
                CourseId = courseId,
                Position = position,
                Id = quiz.Id,
                Title = quiz.Title,
                TitleBn = quiz.TitleBn,
                LessonIds = quiz.LessonIds,
                AttemptSize = quiz.AttemptSize,
            });
            for (int questionPosition = 0; questionPosition < quiz.Questions.Length; questionPosition++)
            {
                var question = quiz.Questions[questionPosition];
                context.CourseQuizQuestions.Add(new CourseQuizQuestionRow
                {
                    CourseId = courseId,
                    QuizPosition = position,
                    Position = questionPosition,
                    QuestionText = question.QuestionText,
                    QuestionBn = question.QuestionBn,
                    Options = question.Options,
                    OptionsBn = question.OptionsBn,
                    Answer = question.Answer,
                });
            }
        }
        await context.SaveChangesAsync();
    }

    // Rebuild one draft in stored order using the caller's transaction. Writers
    // lock the parent row before reading normalized children.
    internal static async Task<AdminCourseDetail> Read(ElakarDbContext context, string courseId, bool locked = false)
    {
        if (locked)
        {
            var connection = (NpgsqlConnection)context.Database.GetDbConnection();
            await using var command = Database.Command(connection, "SELECT 1 FROM courses WHERE id=$1 FOR UPDATE", courseId);
            if (await command.ExecuteScalarAsync() is null) throw new ApiError(404, "not_found");
        }
        var draft = await context.Courses.AsNoTracking()
            .SingleOrDefaultAsync(course => course.Id == courseId) ?? throw new ApiError(404, "not_found");
        var lessonRows = await context.CourseLessons.AsNoTracking()
            .Where(lesson => lesson.CourseId == courseId).OrderBy(lesson => lesson.Position).ToArrayAsync();
        var groupRows = await context.CourseQuizGroups.AsNoTracking()
            .Where(group => group.CourseId == courseId).OrderBy(group => group.Position).ToArrayAsync();
        var questionRows = await context.CourseQuizQuestions.AsNoTracking()
            .Where(question => question.CourseId == courseId)
            .OrderBy(question => question.QuizPosition).ThenBy(question => question.Position).ToArrayAsync();

        var lessons = lessonRows.Select(lesson => new Lesson(lesson.Title, lesson.TitleBn, lesson.Body,
            lesson.BodyBn, lesson.Id, lesson.Blocks is null ? null : JsonSerializer.Deserialize<JsonElement[]>(lesson.Blocks))).ToArray();
        var questions = questionRows.ToLookup(question => question.QuizPosition, question => new Question(
            question.QuestionText, question.QuestionBn, question.Options, question.OptionsBn, question.Answer));
        var groups = groupRows.Select(group => new CourseQuiz(group.Id, group.Title, group.TitleBn,
            group.LessonIds, questions[group.Position].ToArray(), group.AttemptSize)).ToArray();
        var legacy = draft.SchemaVersion == 1;
        var course = new Course(draft.Badge, draft.Service, draft.Title, draft.TitleBn, lessons,
            legacy ? groups.SelectMany(group => group.Questions).ToArray() : null,
            draft.SchemaVersion, draft.ContentId, legacy ? null : groups);
        // Dirty compares actual content with the published hash. Saving an unchanged
        // document may increment the editor version without changing the learner revision.
        return new(course, draft.Version, draft.PublishedRevision, course.Key != draft.PublishedRevision);
    }
}
