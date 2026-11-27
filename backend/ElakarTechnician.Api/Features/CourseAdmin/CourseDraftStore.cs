using Npgsql;
using System.Text.Json;
namespace ElakarTechnician.Api;

// Each caller supplies the connection that owns its draft lock and transaction.
// Persists/reassembles editable courses across parent, lesson, quiz and question
// tables. Helpers use the caller's connection and never split its transaction.
internal static class CourseDraftStore
{
    internal static async Task Insert(NpgsqlConnection connection, string courseId, Course course)
    {
        await using (var insert = Database.Command(connection, """
            INSERT INTO courses(id,schema_version,content_id,badge,service,title,title_bn)
            VALUES($1,$2,$3,$4,$5,$6,$7)
            """, courseId, course.SchemaVersion, course.Id, course.Badge, course.Service, course.Title, course.TitleBn)) await insert.ExecuteNonQueryAsync();
        await WriteChildren(connection, courseId, course, replace: false);
    }

    // Replace ordered draft children as one part of the editor's transaction.
    // Stored positions preserve presentation order; stable IDs preserve course references.
    internal static async Task WriteChildren(NpgsqlConnection connection, string courseId, Course course, bool replace)
    {
        if (replace)
        {
            await using (var clearLessons = Database.Command(connection, "DELETE FROM course_lessons WHERE course_id=$1", courseId))
                await clearLessons.ExecuteNonQueryAsync();
            await using (var clearGroups = Database.Command(connection, "DELETE FROM course_quiz_groups WHERE course_id=$1", courseId))
                await clearGroups.ExecuteNonQueryAsync();
        }
        for (int position = 0; position < course.Lessons.Length; position++)
        {
            var lesson = course.Lessons[position];
            await using var insert = Database.Command(connection, """
                INSERT INTO course_lessons(course_id,position,id,title,title_bn,body,body_bn,blocks)
                VALUES($1,$2,$3,$4,$5,$6,$7,$8::json)
                """, courseId, position, lesson.Id, lesson.Title, lesson.TitleBn, lesson.Body, lesson.BodyBn, lesson.Blocks is null ? null : JsonSerializer.Serialize(lesson.Blocks));
            await insert.ExecuteNonQueryAsync();
        }
        // Represent the legacy final quiz as a storage-only group. Read converts it
        // back to Course.Questions so legacy serialization and revision hashes stay compatible.
        var groups = course.SchemaVersion == 1 ? new[] { new CourseQuiz("legacy-final", "", "", [], course.Questions!) } : course.Quizzes!;
        for (int position = 0; position < groups.Length; position++)
        {
            var quiz = groups[position];
            await using (var insert = Database.Command(connection, """
                INSERT INTO course_quiz_groups(course_id,position,id,title,title_bn,lesson_ids,attempt_size) VALUES($1,$2,$3,$4,$5,$6,$7)
                """, courseId, position, quiz.Id, quiz.Title, quiz.TitleBn, quiz.LessonIds, quiz.AttemptSize)) await insert.ExecuteNonQueryAsync();
            for (int questionPosition = 0; questionPosition < quiz.Questions.Length; questionPosition++)
            {
                var question = quiz.Questions[questionPosition];
                await using var insert = Database.Command(connection, """
                    INSERT INTO course_quiz_questions(course_id,quiz_position,position,question_text,question_bn,options,options_bn,answer)
                    VALUES($1,$2,$3,$4,$5,$6,$7,$8)
                    """, courseId, position, questionPosition, question.QuestionText, question.QuestionBn, question.Options, question.OptionsBn, question.Answer);
                await insert.ExecuteNonQueryAsync();
            }
        }
    }

    // Rebuild one course in stored order. Writers request a parent-row lock;
    // read-only callers supply a consistent transaction snapshot instead. The optional
    // FOR UPDATE clause is server-selected text, and the course ID stays parameterized.
    internal static async Task<AdminCourseDetail> Read(NpgsqlConnection connection, string courseId, bool locked = false)
    {
        int schemaVersion, version;
        string? contentId, publishedRevision;
        string badge, service, title, titleBn;
        await using (var command = Database.Command(connection, "SELECT schema_version,content_id,badge,service,title,title_bn,version,published_revision FROM courses WHERE id=$1" + (locked ? " FOR UPDATE" : ""), courseId))
        await using (var reader = await command.ExecuteReaderAsync())
        {
            if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
            schemaVersion = reader.GetInt32(0);
            contentId = reader.IsDBNull(1) ? null : reader.GetString(1);
            badge = reader.GetString(2);
            service = reader.GetString(3);
            title = reader.GetString(4);
            titleBn = reader.GetString(5);
            version = reader.GetInt32(6);
            publishedRevision = reader.IsDBNull(7) ? null : reader.GetString(7);
        }
        List<Lesson> lessons = [];
        await using (var command = Database.Command(connection, "SELECT id,title,title_bn,body,body_bn,blocks::text FROM course_lessons WHERE course_id=$1 ORDER BY position", courseId))
        await using (var reader = await command.ExecuteReaderAsync())
            while (await reader.ReadAsync())
            {
                lessons.Add(new(
                    reader.GetString(1), reader.GetString(2),
                    reader.IsDBNull(3) ? null : reader.GetString(3),
                    reader.IsDBNull(4) ? null : reader.GetString(4),
                    reader.IsDBNull(0) ? null : reader.GetString(0),
                    reader.IsDBNull(5) ? null : JsonSerializer.Deserialize<JsonElement[]>(reader.GetString(5))));
            }
        Dictionary<int, List<Question>> questions = [];
        await using (var command = Database.Command(connection, "SELECT quiz_position,question_text,question_bn,options,options_bn,answer FROM course_quiz_questions WHERE course_id=$1 ORDER BY quiz_position,position", courseId))
        await using (var reader = await command.ExecuteReaderAsync())
            while (await reader.ReadAsync())
            {
                var position = reader.GetInt32(0);
                if (!questions.TryGetValue(position, out var items)) questions[position] = items = [];
                items.Add(new(reader.GetString(1), reader.GetString(2), reader.GetFieldValue<string[]>(3), reader.GetFieldValue<string[]>(4), reader.GetInt32(5)));
            }
        List<CourseQuiz> groups = [];
        await using (var command = Database.Command(connection, "SELECT position,id,title,title_bn,lesson_ids,attempt_size FROM course_quiz_groups WHERE course_id=$1 ORDER BY position", courseId))
        await using (var reader = await command.ExecuteReaderAsync())
            while (await reader.ReadAsync())
            {
                groups.Add(new(reader.GetString(1), reader.GetString(2), reader.GetString(3),
                    reader.GetFieldValue<string[]>(4), questions.GetValueOrDefault(reader.GetInt32(0), []).ToArray(),
                    reader.IsDBNull(5) ? null : reader.GetInt32(5)));
            }
        var course = new Course(badge, service, title, titleBn, lessons.ToArray(),
            schemaVersion == 1 ? groups.SelectMany(quiz => quiz.Questions).ToArray() : null,
            schemaVersion, contentId, schemaVersion == 1 ? null : groups.ToArray());
        // Dirty compares actual content with the published hash. Saving an unchanged
        // document may increment the editor version without changing the learner revision.
        return new(course, version, publishedRevision, course.Key != publishedRevision);
    }
}
