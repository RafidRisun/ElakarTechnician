namespace ElakarTechnician.Application.Providers;

public sealed class UpdateProfilePhoto(IProfilePhotoFiles files, IProfilePhotoWriter writer)
{
    public async Task<ProfileView> Execute(Guid providerId, string? base64, CancellationToken cancellationToken)
    {
        var url = await files.Save(providerId, base64, cancellationToken);
        // Once the file exists, finish updating the reference even if the response is abandoned.
        return await writer.SetPhoto(providerId, url, CancellationToken.None);
    }
}
