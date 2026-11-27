using ElakarTechnician.Application.CourseAdmin;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api/admin")]
[EnableRateLimiting("api")]
public sealed class AdminAuthController(AdminSessionService sessions) : ControllerBase
{
    [HttpPost("login")]
    [EnableRateLimiting("auth")]
    public Task<AdminSessionResponse> Login(AdminLoginRequest request) =>
        sessions.Login(request.Username, request.Password, HttpContext);

    [HttpGet("session")]
    public AdminUser Session() => AdminSessionService.Current(HttpContext);

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await sessions.Logout(HttpContext);
        return NoContent();
    }

    [HttpPost("password")]
    [EnableRateLimiting("auth")]
    public Task<AdminSessionResponse> ChangePassword(AdminPasswordRequest request) =>
        sessions.Password(request.CurrentPassword, request.NewPassword, HttpContext);
}
