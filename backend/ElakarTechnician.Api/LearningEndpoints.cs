using Npgsql;
namespace ElakarTechnician.Api;

public sealed record LearningAttempt(Guid Id, string Badge, int Score, bool Passed, bool Paid, int PriceBdt, int Total, string? QuizId, bool QualifiesBadge);
public static class LearningEndpoints
{
    private const string AttemptColumns="id,badge,score,paid_at IS NOT NULL,total,quiz_id,qualifies_badge";
    private static LearningAttempt Attempt(NpgsqlDataReader r) => new(r.GetGuid(0),r.GetString(1),r.GetInt32(2),r.GetInt32(2)*100>=r.GetInt32(4)*80,r.GetBoolean(3),200,r.GetInt32(4),r.IsDBNull(5)?null:r.GetString(5),r.GetBoolean(6));
    private static object PublicQuestion(Question q) => new {q.QuestionText,q.QuestionBn,q.Options,q.OptionsBn};
    private static void Revision(Course c,string? revision)
    {
        if(c.SchemaVersion==2 && revision!=c.Key)throw new ApiError(409,"content_changed");
    }
    private static async Task<int> LockProgress(NpgsqlConnection connection,Guid id,Course c)
    {
        await using(var create=Database.Command(connection,"INSERT INTO lesson_progress(provider_id,course_key) VALUES($1,$2) ON CONFLICT DO NOTHING",id,c.Key))
            await create.ExecuteNonQueryAsync();
        await using var read=Database.Command(connection,"SELECT completed FROM lesson_progress WHERE provider_id=$1 AND course_key=$2 FOR UPDATE",id,c.Key);
        return (int)(await read.ExecuteScalarAsync())!;
    }
    private static async Task<HashSet<string>> Passes(NpgsqlConnection connection,Guid id,Course c)
    {
        await using var command=Database.Command(connection,"SELECT quiz_id FROM quiz_group_passes WHERE provider_id=$1 AND course_key=$2",id,c.Key);
        await using var reader=await command.ExecuteReaderAsync();
        HashSet<string> result=[];
        while(await reader.ReadAsync())result.Add(reader.GetString(0));
        return result;
    }
    public static void Map(RouteGroupBuilder api,IConfiguration config)
    {
        api.MapGet("/me/pending-badges",async(HttpContext ctx,Database db)=>{
            var id=SessionService.Current(ctx);
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var command=Database.Command(connection,$"SELECT DISTINCT ON (badge) {AttemptColumns} FROM quiz_attempts q WHERE provider_id=$1 AND score*100>=total*80 AND qualifies_badge AND paid_at IS NULL AND NOT EXISTS(SELECT 1 FROM earned_badges b WHERE b.provider_id=q.provider_id AND b.badge=q.badge) ORDER BY badge,created_at DESC,id DESC",id);
            await using var reader=await command.ExecuteReaderAsync();
            List<LearningAttempt> items=[];
            while(await reader.ReadAsync())items.Add(Attempt(reader));
            return items;
        });
        api.MapGet("/courses/{badge}",async(string badge,HttpContext ctx,Database db,ICourseCatalog catalog)=>{
            var id=SessionService.Current(ctx);
            var c=await catalog.Get(badge,(await db.Profile(id)).Service);
            var progress=await db.Scalar<int>("SELECT completed FROM lesson_progress WHERE provider_id=$1 AND course_key=$2",id,c.Key);
            await using var connection=await db.Source.OpenConnectionAsync();
            var passes=await Passes(connection,id,c);
            return new {c.Id,revision=c.Key,c.SchemaVersion,c.Badge,c.Title,c.TitleBn,
                lessons=c.Lessons.Select(l=>new {l.Id,l.Title,l.TitleBn,l.Body,l.BodyBn,l.Blocks}),
                questions=(c.Questions ?? []).Select(PublicQuestion),
                quizzes=(c.Quizzes ?? []).Select(q=>new {q.Id,q.Title,q.TitleBn,q.LessonIds,questions=q.Questions.Select(PublicQuestion)}),
                passedQuizIds=(c.Quizzes ?? []).Where(q=>passes.Contains(q.Id)).Select(q=>q.Id),
                completed=progress,lessonCount=c.Lessons.Length,questionCount=c.SchemaVersion==2?c.Quizzes!.Sum(q=>q.Questions.Length):c.Questions!.Length,
                passPercent=80,passScore=8,priceBdt=200};
        });
        api.MapPost("/courses/{badge}/lessons/{index:int}",async(string badge,int index,string? revision,HttpContext ctx,Database db,ICourseCatalog catalog)=>{
            var id=SessionService.Current(ctx);var c=await catalog.Get(badge,(await db.Profile(id)).Service);
            Revision(c,revision);
            if(index<0 || index>=c.Lessons.Length)throw new ApiError(400,"invalid_request");
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var tx=await connection.BeginTransactionAsync();
            var count=await LockProgress(connection,id,c);
            if(index>count)throw new ApiError(409,"review_lessons");
            if(c.SchemaVersion==2)
            {
                var passes=await Passes(connection,id,c);
                var boundary=c.Quizzes!.FirstOrDefault(q=>!passes.Contains(q.Id));
                if(boundary is not null && index>Array.FindIndex(c.Lessons,l=>l.Id==boundary.LessonIds[^1]))
                    throw new ApiError(409,"review_lessons");
            }
            var next=Math.Max(count,index+1);
            await using(var update=Database.Command(connection,"UPDATE lesson_progress SET completed=$3 WHERE provider_id=$1 AND course_key=$2",id,c.Key,next))
                await update.ExecuteNonQueryAsync();
            await tx.CommitAsync();return new {completed=next};
        });
        api.MapPost("/courses/{badge}/quizzes/{quizId}",async(string badge,string quizId,AnswersRequest request,HttpContext ctx,Database db,ICourseCatalog catalog)=>{
            var id=SessionService.Current(ctx);var c=await catalog.Get(badge,(await db.Profile(id)).Service);
            Revision(c,request.Revision);
            var quiz=c.SchemaVersion==2?c.Quizzes!.FirstOrDefault(q=>q.Id==quizId):null;
            if(quiz is null)throw new ApiError(404,"not_found");
            if(request.Answers is null || request.Answers.Length!=quiz.Questions.Length || request.Answers.Any(a=>a is <0 or >3))
                throw new ApiError(400,"answer_all");
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var tx=await connection.BeginTransactionAsync();
            var count=await LockProgress(connection,id,c);
            // Progress lock serializes lesson updates, repeated submissions and group pass insertion.
            await using(var previous=Database.Command(connection,$"SELECT {AttemptColumns} FROM quiz_attempts WHERE id=(SELECT attempt_id FROM quiz_group_passes WHERE provider_id=$1 AND course_key=$2 AND quiz_id=$3)",id,c.Key,quizId))
            await using(var reader=await previous.ExecuteReaderAsync())
            {
                if(await reader.ReadAsync())return Results.Ok(Attempt(reader));
            }
            var passes=await Passes(connection,id,c);
            var next=c.Quizzes!.First(q=>!passes.Contains(q.Id));
            var last=Array.FindIndex(c.Lessons,l=>l.Id==quiz.LessonIds[^1]);
            if(next.Id!=quizId || count<last+1)throw new ApiError(409,"review_lessons");
            var total=quiz.Questions.Length;
            var score=quiz.Questions.Select((q,i)=>q.Answer==request.Answers[i]?1:0).Sum();
            var passed=score*100>=total*80;
            var qualifies=passed && passes.Count+1==c.Quizzes!.Length;
            var attempt=Guid.NewGuid();
            await using(var insert=Database.Command(connection,"INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score,total,quiz_id,qualifies_badge) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",attempt,id,badge,c.Key,score,total,quizId,qualifies))
                await insert.ExecuteNonQueryAsync();
            if(passed)
            {
                await using var pass=Database.Command(connection,"INSERT INTO quiz_group_passes(provider_id,course_key,quiz_id,attempt_id) VALUES($1,$2,$3,$4)",id,c.Key,quizId,attempt);
                await pass.ExecuteNonQueryAsync();
            }
            else
            {
                var first=Array.FindIndex(c.Lessons,l=>l.Id==quiz.LessonIds[0]);
                await using var reset=Database.Command(connection,"UPDATE lesson_progress SET completed=$3 WHERE provider_id=$1 AND course_key=$2",id,c.Key,first);
                await reset.ExecuteNonQueryAsync();
            }
            await tx.CommitAsync();
            return Results.Ok(new LearningAttempt(attempt,badge,score,passed,false,200,total,quizId,qualifies));
        });
        api.MapPost("/courses/{badge}/quiz",async(string badge,AnswersRequest request,HttpContext ctx,Database db,ICourseCatalog catalog)=>{
            var id=SessionService.Current(ctx);var c=await catalog.Get(badge,(await db.Profile(id)).Service);
            if(c.SchemaVersion!=1)throw new ApiError(409,"quiz_group_required");
            if(request.Answers is null || request.Answers.Length!=10 || request.Answers.Any(a=>a is <0 or >3))
                throw new ApiError(400,"answer_all");
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var tx=await connection.BeginTransactionAsync();
            var completed=await LockProgress(connection,id,c);
            if(completed!=c.Lessons.Length)throw new ApiError(409,"review_lessons");
            var score=c.Questions!.Select((q,i)=>q.Answer==request.Answers[i]?1:0).Sum();
            var attempt=Guid.NewGuid();
            await using(var insert=Database.Command(connection,"INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score) VALUES($1,$2,$3,$4,$5)",attempt,id,badge,c.Key,score))
                await insert.ExecuteNonQueryAsync();
            await using(var reset=Database.Command(connection,"UPDATE lesson_progress SET completed=0 WHERE provider_id=$1 AND course_key=$2",id,c.Key))
                await reset.ExecuteNonQueryAsync();
            await tx.CommitAsync();
            return new LearningAttempt(attempt,badge,score,score>=8,false,200,10,null,true);
        });
        api.MapGet("/attempts/{attempt:guid}",async(Guid attempt,HttpContext ctx,Database db)=>{
            var id=SessionService.Current(ctx);
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var command=Database.Command(connection,$"SELECT {AttemptColumns} FROM quiz_attempts WHERE id=$1 AND provider_id=$2",attempt,id);
            await using var reader=await command.ExecuteReaderAsync();
            if(!await reader.ReadAsync())throw new ApiError(404,"not_found");
            return Results.Ok(Attempt(reader));
        });
        api.MapPost("/attempts/{attempt:guid}/pay-demo",async(Guid attempt,DemoPaymentRequest request,HttpContext ctx,Database db)=>{
            var id=SessionService.Current(ctx);
            if(!config.GetValue<bool>("Demo:Enabled"))throw new ApiError(403,"demo_disabled");
            if(!request.ConfirmSimulation)throw new ApiError(400,"confirm_simulation");
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var tx=await connection.BeginTransactionAsync();
            await using(var account=Database.Command(connection,"SELECT id FROM providers WHERE id=$1 FOR UPDATE",id))
                await account.ExecuteScalarAsync();
            string badge;
            await using(var read=Database.Command(connection,"SELECT badge,score,total,qualifies_badge FROM quiz_attempts WHERE id=$1 AND provider_id=$2 FOR UPDATE",attempt,id))
            await using(var reader=await read.ExecuteReaderAsync()){
                if(!await reader.ReadAsync())throw new ApiError(404,"not_found");
                if(reader.GetInt32(1)*100<reader.GetInt32(2)*80 || !reader.GetBoolean(3))throw new ApiError(409,"quiz_not_passed");
                badge=reader.GetString(0);
            }
            await using(var award=Database.Command(connection,"INSERT INTO earned_badges(provider_id,badge,attempt_id) VALUES($1,$2,$3) ON CONFLICT(provider_id,badge) DO NOTHING",id,badge,attempt))
                await award.ExecuteNonQueryAsync();
            await using(var paid=Database.Command(connection,"UPDATE quiz_attempts SET paid_at=COALESCE(paid_at,now()) WHERE id=$1",attempt))
                await paid.ExecuteNonQueryAsync();
            await tx.CommitAsync();
            return await db.Profile(id);
        });
    }
}
