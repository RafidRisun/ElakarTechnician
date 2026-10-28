namespace ElakarTechnician.Api;

// Course image storage returns validated PNG dimensions alongside its static
// URL so the lesson renderer can reserve the correct image proportions.
public sealed record StoredCourseImage(string Src, int Width, int Height);

public sealed class CourseImageStorage(IWebHostEnvironment environment)
{
    // Fully validate the supported PNG structure before writing. CreateNew and
    // a new server-generated name preserve existing course images on every upload.
    public async Task<StoredCourseImage> Save(string? base64, CancellationToken cancellationToken)
    {
        var image = PngImage.Decode(base64);
        var folder = Path.Combine(environment.WebRootPath, "course-assets");
        Directory.CreateDirectory(folder);
        var filename = "admin-" + Guid.NewGuid().ToString("N") + ".png";
        await using (var file = new FileStream(Path.Combine(folder, filename), FileMode.CreateNew, FileAccess.Write, FileShare.None))
            await file.WriteAsync(image.Bytes, cancellationToken);
        return new("/course-assets/" + filename, image.Width, image.Height);
    }
}
