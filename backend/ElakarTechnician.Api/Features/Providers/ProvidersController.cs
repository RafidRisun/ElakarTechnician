using ElakarTechnician.Application.Providers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api/me")]
[EnableRateLimiting("api")]
public sealed class ProvidersController(
    IProfileReader profileReader, UpdateProfile updateProfile, UpdateProfilePhoto updatePhoto,
    FindNearbyProviders findNearbyProviders) : ControllerBase
{
    [HttpGet]
    public Task<ProfileView> Read(CancellationToken cancellationToken) =>
        profileReader.Read(SessionService.Current(HttpContext), cancellationToken);

    [HttpPut]
    public Task<ProfileView> Update(ProfileUpdate request, CancellationToken cancellationToken) =>
        updateProfile.Execute(SessionService.Current(HttpContext), new ProfileInput(
            request.Name, request.Area, request.Latitude, request.Longitude,
            request.PresentAddress, request.PermanentAddress, request.WorkshopAddress,
            request.Gender, request.DateOfBirth), cancellationToken);

    [HttpPost("photo")]
    public Task<ProfileView> UploadPhoto(PhotoRequest request, CancellationToken cancellationToken) =>
        updatePhoto.Execute(SessionService.Current(HttpContext), request.Base64, cancellationToken);

    [HttpGet("/api/providers")]
    public Task<NearbyProvidersPage> Search(
        [FromQuery, BindRequired] string? service,
        [FromQuery, BindRequired] double latitude,
        [FromQuery, BindRequired] double longitude,
        [FromQuery] int? page,
        CancellationToken cancellationToken) =>
        findNearbyProviders.Execute(service, latitude, longitude, page, cancellationToken);
}
