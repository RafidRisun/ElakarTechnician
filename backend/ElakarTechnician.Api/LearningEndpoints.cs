using Npgsql;
namespace ElakarTechnician.Api;

public static class LearningEndpoints
{
    public static void Map(RouteGroupBuilder api,IConfiguration config)
    {
        api.MapGet("/me/pending-badges",async(HttpContext ctx,Database db)=>{
            var id=SessionService.Current(ctx);
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var command=Database.Command(connection,"SELECT DISTINCT ON (badge) id,badge,score FROM quiz_attempts q WHERE provider_id=$1 AND score>=8 AND paid_at IS NULL AND NOT EXISTS(SELECT 1 FROM earned_badges b WHERE b.provider_id=q.provider_id AND b.badge=q.badge) ORDER BY badge,created_at DESC",id);
            await using var reader=await command.ExecuteReaderAsync();
            var items=new List<object>();
            while(await reader.ReadAsync())items.Add(new {id=reader.GetGuid(0),badge=reader.GetString(1),score=reader.GetInt32(2),passed=true,paid=false,priceBdt=200});
            return items;
        });
        api.MapGet("/courses/{badge}",async(string badge,HttpContext ctx,Database db,CourseCatalog catalog)=>{
            var id=SessionService.Current(ctx);
            var profile=await db.Profile(id);
            var c=catalog.Get(badge,profile.Service);
            var progress=await db.Scalar<int>("SELECT completed FROM lesson_progress WHERE provider_id=$1 AND course_key=$2",id,c.Key);
            return new {c.Badge,c.Title,c.TitleBn,c.Lessons,
                questions=c.Questions.Select(q=>new {q.QuestionText,q.QuestionBn,q.Options,q.OptionsBn}),
                completed=progress,lessonCount=c.Lessons.Length,passScore=8,priceBdt=200};
        });
        api.MapPost("/courses/{badge}/lessons/{index:int}",async(string badge,int index,HttpContext ctx,Database db,CourseCatalog catalog)=>{
            var id=SessionService.Current(ctx);var c=catalog.Get(badge,(await db.Profile(id)).Service);
            if(index<0 || index>=c.Lessons.Length)throw new ApiError(400,"invalid_request");
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var tx=await connection.BeginTransactionAsync();
            await using(var create=Database.Command(connection,"INSERT INTO lesson_progress(provider_id,course_key) VALUES($1,$2) ON CONFLICT DO NOTHING",id,c.Key))
                await create.ExecuteNonQueryAsync();
            await using var read=Database.Command(connection,"SELECT completed FROM lesson_progress WHERE provider_id=$1 AND course_key=$2 FOR UPDATE",id,c.Key);
            var count=(int)(await read.ExecuteScalarAsync())!;
            if(index>count)throw new ApiError(409,"review_lessons");
            var next=Math.Max(count,index+1);
            await using(var update=Database.Command(connection,"UPDATE lesson_progress SET completed=$3 WHERE provider_id=$1 AND course_key=$2",id,c.Key,next))
                await update.ExecuteNonQueryAsync();
            await tx.CommitAsync();return new {completed=next};
        });
        api.MapPost("/courses/{badge}/quiz",async(string badge,AnswersRequest request,HttpContext ctx,Database db,CourseCatalog catalog)=>{
            var id=SessionService.Current(ctx);var c=catalog.Get(badge,(await db.Profile(id)).Service);
            if(request.Answers is null || request.Answers.Length!=10 || request.Answers.Any(a=>a is <0 or >3))
                throw new ApiError(400,"answer_all");
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var tx=await connection.BeginTransactionAsync();
            await using var read=Database.Command(connection,"SELECT completed FROM lesson_progress WHERE provider_id=$1 AND course_key=$2 FOR UPDATE",id,c.Key);
            var count=await read.ExecuteScalarAsync();
            if(count is not int completed || completed!=c.Lessons.Length)throw new ApiError(409,"review_lessons");
            var score=c.Questions.Select((q,i)=>q.Answer==request.Answers[i]?1:0).Sum();
            var attempt=Guid.NewGuid();
            await using(var insert=Database.Command(connection,"INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score) VALUES($1,$2,$3,$4,$5)",attempt,id,badge,c.Key,score))
                await insert.ExecuteNonQueryAsync();
            await using(var reset=Database.Command(connection,"UPDATE lesson_progress SET completed=0 WHERE provider_id=$1 AND course_key=$2",id,c.Key))
                await reset.ExecuteNonQueryAsync();
            await tx.CommitAsync();
            return new {id=attempt,badge,score,passed=score>=8,paid=false,priceBdt=200};
        });
        api.MapGet("/attempts/{attempt:guid}",async(Guid attempt,HttpContext ctx,Database db)=>{
            var id=SessionService.Current(ctx);
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var command=Database.Command(connection,"SELECT badge,score,paid_at IS NOT NULL FROM quiz_attempts WHERE id=$1 AND provider_id=$2",attempt,id);
            await using var reader=await command.ExecuteReaderAsync();
            if(!await reader.ReadAsync())throw new ApiError(404,"not_found");
            var score=reader.GetInt32(1);
            return Results.Ok(new {id=attempt,badge=reader.GetString(0),score,passed=score>=8,paid=reader.GetBoolean(2),priceBdt=200});
        });
        api.MapPost("/attempts/{attempt:guid}/pay-demo",async(Guid attempt,DemoPaymentRequest request,HttpContext ctx,Database db)=>{
            var id=SessionService.Current(ctx);
            if(!config.GetValue<bool>("Demo:Enabled"))throw new ApiError(403,"demo_disabled");
            if(!request.ConfirmSimulation)throw new ApiError(400,"confirm_simulation");
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var tx=await connection.BeginTransactionAsync();
            // Lock the account as well as the attempt to serialize simultaneous awards.
            await using(var account=Database.Command(connection,"SELECT id FROM providers WHERE id=$1 FOR UPDATE",id))
                await account.ExecuteScalarAsync();
            string badge;
            await using(var read=Database.Command(connection,"SELECT badge,score FROM quiz_attempts WHERE id=$1 AND provider_id=$2 FOR UPDATE",attempt,id))
            await using(var reader=await read.ExecuteReaderAsync()){
                if(!await reader.ReadAsync())throw new ApiError(404,"not_found");
                if(reader.GetInt32(1)<8)throw new ApiError(409,"quiz_not_passed");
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
