using Microsoft.AspNetCore.Identity;
using Npgsql;
namespace ElakarTechnician.Api;

public static class AuthEndpoints
{
    private static readonly PasswordHasher<string> Hasher=new();
    private static readonly string DummyHash=Hasher.HashPassword("unknown","unusable-dummy-password");
    public static void Map(RouteGroupBuilder api,IConfiguration config)
    {
        api.MapPost("/auth/register",async(RegisterRequest request,HttpContext ctx,Database db,SessionService sessions)=>{
            var phone=Rules.Phone(request.Phone);
            Rules.Password(request.Password);
            Rules.Coordinates(request.Latitude,request.Longitude);
            var name=Rules.Text(request.Name,100,"invalid_name");
            var area=Rules.Text(request.Area,160,"invalid_area");
            var details=Rules.ProviderDetails(request.PresentAddress,request.PermanentAddress,request.WorkshopAddress,request.Gender,request.DateOfBirth);
            if(!Rules.Services.Contains(request.Service))throw new ApiError(400,"invalid_service");
            var id=Guid.NewGuid();
            await db.Execute("""
                INSERT INTO providers(id,phone,password_hash,name,service,area,location,present_address,permanent_address,workshop_address,gender,date_of_birth)
                VALUES($1,$2,$3,$4,$5,$6,ST_SetSRID(ST_MakePoint($7,$8),4326)::geography,$9,$10,$11,$12,$13::date)
                """,id,phone,Hasher.HashPassword(phone,request.Password),name,request.Service,area,request.Longitude,request.Latitude,
                details.PresentAddress,details.PermanentAddress,details.WorkshopAddress,details.Gender,details.DateOfBirth);
            return Results.Json(new {token=await sessions.Create(id,ctx),profile=await db.Profile(id)},statusCode:201);
        }).RequireRateLimiting("auth");
        api.MapPost("/auth/login",async(LoginRequest request,HttpContext ctx,Database db,SessionService sessions)=>{
            var phone=Rules.Phone(request.Phone);
            if(request.Password is null || request.Password.Length>128)throw new ApiError(401,"invalid_credentials");
            await using var connection=await db.Source.OpenConnectionAsync();
            await using var command=Database.Command(connection,"SELECT id,password_hash FROM providers WHERE phone=$1",phone);
            Guid? id=null;string hash=DummyHash;
            await using(var reader=await command.ExecuteReaderAsync()){
                if(await reader.ReadAsync()){id=reader.GetGuid(0);hash=reader.GetString(1);}
            }
            var result=Hasher.VerifyHashedPassword(phone,hash,request.Password);
            if(id is null || result==PasswordVerificationResult.Failed)throw new ApiError(401,"invalid_credentials");
            if(result==PasswordVerificationResult.SuccessRehashNeeded)
                await db.Execute("UPDATE providers SET password_hash=$1 WHERE id=$2",Hasher.HashPassword(phone,request.Password),id.Value);
            return Results.Ok(new {token=await sessions.Create(id.Value,ctx),profile=await db.Profile(id.Value)});
        }).RequireRateLimiting("auth");
        api.MapPost("/auth/logout",async(HttpContext ctx,SessionService sessions)=>{
            await sessions.Revoke(ctx);return Results.NoContent();
        });
        api.MapGet("/me",async(HttpContext ctx,Database db)=>await db.Profile(SessionService.Current(ctx)));
        api.MapPost("/me/verify-demo",async(HttpContext ctx,Database db,DemoPaymentRequest request)=>{
            var id=SessionService.Current(ctx);
            if(!config.GetValue<bool>("Demo:Enabled"))throw new ApiError(403,"demo_disabled");
            if(!request.ConfirmSimulation)throw new ApiError(400,"confirm_simulation");
            await db.Execute("UPDATE providers SET demo_verified=true WHERE id=$1",id);
            return await db.Profile(id);
        });
        api.MapPut("/me",async(ProfileUpdate request,HttpContext ctx,Database db)=>{
            var id=SessionService.Current(ctx);
            Rules.Coordinates(request.Latitude,request.Longitude);
            var details=Rules.ProviderDetails(request.PresentAddress,request.PermanentAddress,request.WorkshopAddress,request.Gender,request.DateOfBirth);
            await db.Execute("""
                UPDATE providers SET name=$1,area=$2,location=ST_SetSRID(ST_MakePoint($3,$4),4326)::geography,
                    present_address=$6,permanent_address=$7,workshop_address=$8,gender=$9,date_of_birth=$10::date WHERE id=$5
                """,Rules.Text(request.Name,100,"invalid_name"),Rules.Text(request.Area,160,"invalid_area"),request.Longitude,request.Latitude,id,
                details.PresentAddress,details.PermanentAddress,details.WorkshopAddress,details.Gender,details.DateOfBirth);
            return await db.Profile(id);
        });
        api.MapPost("/me/photo",async(PhotoRequest request,HttpContext ctx,Database db,IWebHostEnvironment env)=>{
            var id=SessionService.Current(ctx);
            if(string.IsNullOrEmpty(request.Base64) || request.Base64.Length>4200000)throw new ApiError(400,"invalid_photo");
            byte[] bytes;
            try {bytes=Convert.FromBase64String(request.Base64);}catch(FormatException){throw new ApiError(400,"invalid_photo");}
            var jpeg=bytes.Length>3 && bytes[0]==255 && bytes[1]==216 && bytes[2]==255;
            var png=bytes.Length>8 && bytes.Take(8).SequenceEqual(new byte[]{137,80,78,71,13,10,26,10});
            if(bytes.Length>3*1024*1024 || (!jpeg && !png))throw new ApiError(400,"invalid_photo");
            var folder=Path.Combine(env.WebRootPath,"uploads");
            Directory.CreateDirectory(folder);
            var filename=id+"-"+Guid.NewGuid().ToString("N")+(jpeg?".jpg":".png");
            await File.WriteAllBytesAsync(Path.Combine(folder,filename),bytes);
            await db.Execute("UPDATE providers SET photo_url=$1 WHERE id=$2","/uploads/"+filename,id);
            return await db.Profile(id);
        });
    }
}
