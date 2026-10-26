using Npgsql;
using System.Text.Json;

namespace ElakarTechnician.Api;

public sealed record AdminCourseDetail(Course Course, int Version, string? PublishedRevision, bool Dirty);
public sealed record AdminCourseSummary(string Id, string Badge, string Service, string Title, string TitleBn,
    int LessonCount, int QuizCount, int Version, string? PublishedRevision, bool Dirty);

public sealed class DatabaseCourseCatalog(Database db) : ICourseCatalog
{
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };
    public const string ImportName = "initial-catalog-v1";
    private static Course Deserialize(string text) => JsonSerializer.Deserialize<Course>(text, JsonOptions)
        ?? throw new InvalidDataException("Stored course publication is missing.");
    private static string CatalogId(Course c) => c.Id ?? $"legacy-{c.Badge}-{c.Service.ToLowerInvariant().Replace(' ', '-')}";

    public async Task Import(string path)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var tx = await connection.BeginTransactionAsync();
        await using (var gate = Database.Command(connection, "SELECT pg_advisory_xact_lock(72948103)")) await gate.ExecuteNonQueryAsync();
        await using (var exists = Database.Command(connection, "SELECT EXISTS(SELECT 1 FROM course_catalog_imports WHERE name=$1)", ImportName))
            if ((bool)(await exists.ExecuteScalarAsync())!) { await tx.CommitAsync(); return; }
        // The archive is read only before the durable import marker exists. This
        // also marks empty fixture catalogs, rather than reimporting on restart.
        var source = new CourseCatalog(path);
        foreach (var course in source.Courses)
        {
            var id = CatalogId(course);
            await Insert(connection, id, course);
            await PublishSnapshot(connection, id, course);
        }
        await using (var mark = Database.Command(connection,
            "INSERT INTO course_catalog_imports(name,course_count) VALUES($1,$2)", ImportName, source.Courses.Length))
            await mark.ExecuteNonQueryAsync();
        await tx.CommitAsync();
    }

    public async Task<Course[]> All()
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, """
            SELECT p.serialized_content FROM courses c JOIN course_publications p
            ON p.course_id=c.id AND p.revision=c.published_revision ORDER BY c.id
            """);
        await using var reader = await command.ExecuteReaderAsync();
        List<Course> courses=[];
        while(await reader.ReadAsync()) courses.Add(Deserialize(reader.GetString(0)));
        return courses.ToArray();
    }

    public async Task<Course> Get(string badge, string service)
    {
        Rules.Badge(badge);
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, """
            SELECT p.serialized_content FROM courses c JOIN course_publications p
            ON p.course_id=c.id AND p.revision=c.published_revision
            WHERE c.badge=$1 AND (c.service=$2 OR c.service='all')
            ORDER BY CASE WHEN c.service=$2 THEN 0 ELSE 1 END LIMIT 1
            """, badge, service);
        return await command.ExecuteScalarAsync() is string text ? Deserialize(text) : throw new ApiError(404,"content_not_ready");
    }

    public async Task<AdminCourseSummary[]> List()
    {
        // Read all normalized records in one consistent transaction so summaries
        // cannot mix one editor's version with another editor's content.
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var tx = await connection.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        List<string> ids=[];
        await using(var command = Database.Command(connection,"SELECT id FROM courses ORDER BY badge,service,id"))
        await using(var reader = await command.ExecuteReaderAsync())
            while(await reader.ReadAsync()) ids.Add(reader.GetString(0));
        List<AdminCourseSummary> items=[];
        foreach(var id in ids)
        {
            var d=await Read(connection,id);
            var c=d.Course;
            items.Add(new(id,c.Badge,c.Service,c.Title,c.TitleBn,c.Lessons.Length,c.SchemaVersion==1?1:c.Quizzes!.Length,d.Version,d.PublishedRevision,d.Dirty));
        }
        await tx.CommitAsync();
        return items.ToArray();
    }

    public async Task<AdminCourseDetail> Detail(string id)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var tx = await connection.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        var result=await Read(connection,id);
        await tx.CommitAsync();
        return result;
    }

    public async Task<AdminCourseDetail> Create(Course? course)
    {
        CourseValidation.Require(course,publication:false);
        await using var connection=await db.Source.OpenConnectionAsync();
        await using var tx=await connection.BeginTransactionAsync();
        await Insert(connection,course!.Id!,course);
        var result=await Read(connection,course.Id!);
        await tx.CommitAsync();
        return result;
    }

    public async Task<AdminCourseDetail> Save(string id,Course? course,int version)
    {
        await using var connection=await db.Source.OpenConnectionAsync();
        await using var tx=await connection.BeginTransactionAsync();
        var previous=await Read(connection,id,locked:true);
        if(previous.Version!=version)throw new ApiError(409,"edit_conflict");
        CourseValidation.Require(course,publication:false,allowLegacy:previous.Course.SchemaVersion==1);
        var c=course!;
        if(c.Id!=previous.Course.Id || c.SchemaVersion!=previous.Course.SchemaVersion || c.Badge!=previous.Course.Badge || c.Service!=previous.Course.Service)
            throw new CourseValidationException([new("id","Course ID, schema, badge and service cannot change after creation.","তৈরির পর কোর্সের আইডি, স্কিমা, ব্যাজ ও সেবা পরিবর্তন করা যাবে না।")]);
        await using(var update=Database.Command(connection,"UPDATE courses SET title=$2,title_bn=$3,version=version+1,updated_at=now() WHERE id=$1",id,c.Title,c.TitleBn))
            await update.ExecuteNonQueryAsync();
        await WriteChildren(connection,id,c,replace:true);
        var result=await Read(connection,id);
        await tx.CommitAsync();
        return result;
    }

    public async Task<AdminCourseDetail> Publish(string id,int version)
    {
        await using var connection=await db.Source.OpenConnectionAsync();
        await using var tx=await connection.BeginTransactionAsync();
        var draft=await Read(connection,id,locked:true);
        if(draft.Version!=version)throw new ApiError(409,"edit_conflict");
        CourseValidation.Require(draft.Course,publication:true,allowLegacy:true);
        await PublishSnapshot(connection,id,draft.Course);
        await using(var update=Database.Command(connection,"UPDATE courses SET version=version+1,updated_at=now() WHERE id=$1",id))
            await update.ExecuteNonQueryAsync();
        var result=await Read(connection,id);
        await tx.CommitAsync();
        return result;
    }

    private static async Task Insert(NpgsqlConnection connection,string id,Course c)
    {
        await using(var insert=Database.Command(connection,"""
            INSERT INTO courses(id,schema_version,content_id,badge,service,title,title_bn)
            VALUES($1,$2,$3,$4,$5,$6,$7)
            """,id,c.SchemaVersion,c.Id,c.Badge,c.Service,c.Title,c.TitleBn)) await insert.ExecuteNonQueryAsync();
        await WriteChildren(connection,id,c,replace:false);
    }

    private static async Task WriteChildren(NpgsqlConnection connection,string id,Course c,bool replace)
    {
        if(replace)
        {
            await using(var clearLessons=Database.Command(connection,"DELETE FROM course_lessons WHERE course_id=$1",id))
                await clearLessons.ExecuteNonQueryAsync();
            await using(var clearGroups=Database.Command(connection,"DELETE FROM course_quiz_groups WHERE course_id=$1",id))
                await clearGroups.ExecuteNonQueryAsync();
        }
        for(int i=0;i<c.Lessons.Length;i++)
        {
            var l=c.Lessons[i];
            await using var insert=Database.Command(connection,"""
                INSERT INTO course_lessons(course_id,position,id,title,title_bn,body,body_bn,blocks)
                VALUES($1,$2,$3,$4,$5,$6,$7,$8::json)
                """,id,i,l.Id,l.Title,l.TitleBn,l.Body,l.BodyBn,l.Blocks is null?null:JsonSerializer.Serialize(l.Blocks));
            await insert.ExecuteNonQueryAsync();
        }
        var groups=c.SchemaVersion==1 ? new[]{new CourseQuiz("legacy-final","","",[],c.Questions!)} : c.Quizzes!;
        for(int i=0;i<groups.Length;i++)
        {
            var q=groups[i];
            await using(var insert=Database.Command(connection,"""
                INSERT INTO course_quiz_groups(course_id,position,id,title,title_bn,lesson_ids) VALUES($1,$2,$3,$4,$5,$6)
                """,id,i,q.Id,q.Title,q.TitleBn,q.LessonIds)) await insert.ExecuteNonQueryAsync();
            for(int j=0;j<q.Questions.Length;j++)
            {
                var question=q.Questions[j];
                await using var insert=Database.Command(connection,"""
                    INSERT INTO course_quiz_questions(course_id,quiz_position,position,question_text,question_bn,options,options_bn,answer)
                    VALUES($1,$2,$3,$4,$5,$6,$7,$8)
                    """,id,i,j,question.QuestionText,question.QuestionBn,question.Options,question.OptionsBn,question.Answer);
                await insert.ExecuteNonQueryAsync();
            }
        }
    }

    private static async Task PublishSnapshot(NpgsqlConnection connection,string id,Course c)
    {
        await using(var snapshot=Database.Command(connection,"""
            INSERT INTO course_publications(course_id,revision,serialized_content) VALUES($1,$2,$3)
            ON CONFLICT(course_id,revision) DO NOTHING
            """,id,c.Key,JsonSerializer.Serialize(c))) await snapshot.ExecuteNonQueryAsync();
        await using(var update=Database.Command(connection,"UPDATE courses SET published_revision=$2 WHERE id=$1",id,c.Key))
            await update.ExecuteNonQueryAsync();
    }

    private static async Task<AdminCourseDetail> Read(NpgsqlConnection connection,string id,bool locked=false)
    {
        int schema,version; string? contentId,published; string badge,service,title,titleBn;
        await using(var command=Database.Command(connection,"SELECT schema_version,content_id,badge,service,title,title_bn,version,published_revision FROM courses WHERE id=$1"+(locked?" FOR UPDATE":""),id))
        await using(var reader=await command.ExecuteReaderAsync())
        {
            if(!await reader.ReadAsync())throw new ApiError(404,"not_found");
            schema=reader.GetInt32(0);contentId=reader.IsDBNull(1)?null:reader.GetString(1);
            badge=reader.GetString(2);service=reader.GetString(3);title=reader.GetString(4);titleBn=reader.GetString(5);
            version=reader.GetInt32(6);published=reader.IsDBNull(7)?null:reader.GetString(7);
        }
        List<Lesson> lessons=[];
        await using(var command=Database.Command(connection,"SELECT id,title,title_bn,body,body_bn,blocks::text FROM course_lessons WHERE course_id=$1 ORDER BY position",id))
        await using(var reader=await command.ExecuteReaderAsync())
            while(await reader.ReadAsync()) lessons.Add(new(reader.GetString(1),reader.GetString(2),reader.IsDBNull(3)?null:reader.GetString(3),reader.IsDBNull(4)?null:reader.GetString(4),reader.IsDBNull(0)?null:reader.GetString(0),reader.IsDBNull(5)?null:JsonSerializer.Deserialize<JsonElement[]>(reader.GetString(5))));
        Dictionary<int,List<Question>> questions=[];
        await using(var command=Database.Command(connection,"SELECT quiz_position,question_text,question_bn,options,options_bn,answer FROM course_quiz_questions WHERE course_id=$1 ORDER BY quiz_position,position",id))
        await using(var reader=await command.ExecuteReaderAsync())
            while(await reader.ReadAsync())
            {
                var position=reader.GetInt32(0);
                if(!questions.TryGetValue(position,out var items))questions[position]=items=[];
                items.Add(new(reader.GetString(1),reader.GetString(2),reader.GetFieldValue<string[]>(3),reader.GetFieldValue<string[]>(4),reader.GetInt32(5)));
            }
        List<CourseQuiz> groups=[];
        await using(var command=Database.Command(connection,"SELECT position,id,title,title_bn,lesson_ids FROM course_quiz_groups WHERE course_id=$1 ORDER BY position",id))
        await using(var reader=await command.ExecuteReaderAsync())
            while(await reader.ReadAsync())groups.Add(new(reader.GetString(1),reader.GetString(2),reader.GetString(3),reader.GetFieldValue<string[]>(4),questions.GetValueOrDefault(reader.GetInt32(0),[]).ToArray()));
        var course=new Course(badge,service,title,titleBn,lessons.ToArray(),schema==1?groups.SelectMany(q=>q.Questions).ToArray():null,schema,contentId,schema==1?null:groups.ToArray());
        return new(course,version,published,course.Key!=published);
    }
}
