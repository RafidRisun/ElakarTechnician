using ElakarTechnician.Application.Auth;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Providers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api")]
[EnableRateLimiting("api")]
public sealed class IdentityController(ProviderAccounts accounts, ProviderPhoneCodes codes) : ControllerBase
{
    [HttpPost("auth/register")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        var session = await accounts.Register(new SignupInput(
            request.Name, request.Phone, request.Password, request.Service, request.Area, request.Latitude, request.Longitude,
            request.PresentAddress, request.PermanentAddress, request.WorkshopAddress, request.Gender, request.DateOfBirth,
            request.ChallengeId, request.Code));
        return StatusCode(201, DeliverSession(session));
    }

    [HttpPost("auth/login")]
    [EnableRateLimiting("auth")]
    public async Task<ProviderSessionResponse> Login(LoginRequest request) =>
        DeliverSession(await accounts.Login(request.Phone, request.Password));

    [HttpPost("auth/logout")]
    public async Task<IActionResult> Logout([FromServices] SessionService sessions)
    {
        await sessions.Revoke(HttpContext);
        return NoContent();
    }

    [HttpPost("auth/phone-verification/send")]
    [EnableRateLimiting("auth")]
    public Task<PhoneChallengeResponse> SendSignupCode(SendPhoneCodeRequest request, CancellationToken cancellationToken) =>
        codes.SendSignup(request.Phone, cancellationToken);

    [HttpPost("me/phone-verification/send")]
    [EnableRateLimiting("auth")]
    public Task<PhoneChallengeResponse> SendAccountCode(CancellationToken cancellationToken) =>
        codes.SendAccount(SessionService.Current(HttpContext), cancellationToken);

    [HttpPost("me/phone-verification/confirm")]
    [EnableRateLimiting("auth")]
    public Task<ProfileView> ConfirmAccountCode(ConfirmPhoneRequest request) =>
        codes.ConfirmAccount(SessionService.Current(HttpContext), new PhoneProof(request.ChallengeId, request.Code));

    [HttpPost("auth/password-reset/send")]
    [EnableRateLimiting("auth")]
    public Task<PhoneChallengeResponse> SendResetCode(SendPhoneCodeRequest request, CancellationToken cancellationToken) =>
        codes.SendPasswordReset(request.Phone, cancellationToken);

    [HttpPost("auth/password-reset/confirm")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ConfirmResetCode(ResetPasswordRequest request)
    {
        await accounts.ResetPassword(request.Phone, request.NewPassword, new PhoneProof(request.ChallengeId, request.Code));
        return NoContent();
    }

    [HttpPost("me/verify-demo")]
    public Task<ProfileView> VerifyDemo(DemoPaymentRequest request) =>
        accounts.VerifyDemo(SessionService.Current(HttpContext), request.ConfirmSimulation);

    private ProviderSessionResponse DeliverSession(AuthenticatedProvider session) =>
        new(SessionService.Deliver(session.Token, HttpContext), session.Profile);
}
