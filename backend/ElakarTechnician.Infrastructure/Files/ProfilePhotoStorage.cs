using ElakarTechnician.Application.Providers;

namespace ElakarTechnician.Infrastructure.Files;

public sealed class ProfilePhotoStorage(string webRootPath) : IProfilePhotoFiles
{
    // Bound encoded and decoded sizes, then accept only JPEG/PNG file signatures.
    // This lightweight photo check does not fully decode the image contents.
    public async Task<string> Save(Guid providerId, string? base64, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (string.IsNullOrEmpty(base64) || base64.Length > 4200000) throw new InvalidProfileInput("invalid_photo");
        byte[] bytes;
        try { bytes = Convert.FromBase64String(base64); }
        catch (FormatException) { throw new InvalidProfileInput("invalid_photo"); }
        var jpeg = bytes.Length > 3 && bytes[0] == 255 && bytes[1] == 216 && bytes[2] == 255;
        var png = bytes.Length > 8 && bytes.Take(8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 });
        if (bytes.Length > 3 * 1024 * 1024 || (!jpeg && !png)) throw new InvalidProfileInput("invalid_photo");
        var folder = Path.Combine(webRootPath, "uploads");
        Directory.CreateDirectory(folder);
        // The client supplies no filename or directory. A new GUID gives each upload
        // a fresh URL rather than replacing bytes behind a previously cached photo.
        var filename = providerId + "-" + Guid.NewGuid().ToString("N") + (jpeg ? ".jpg" : ".png");
        await File.WriteAllBytesAsync(Path.Combine(folder, filename), bytes);
        return "/uploads/" + filename;
    }
}
