using ElakarTechnician.Application.CourseAdmin;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

// Images include measured dimensions so the learner can reserve their layout space.
internal sealed class CourseImageStorage(string webRootPath) : ICourseImageStorage
{
    // Fully validate the supported PNG structure before writing. CreateNew and
    // a new server-generated name preserve existing course images on every upload.
    public async Task<StoredCourseImage> Save(string? base64, CancellationToken cancellationToken)
    {
        var image = PngImage.Decode(base64);
        var folder = Path.Combine(webRootPath, "course-assets");
        Directory.CreateDirectory(folder);
        var filename = "admin-" + Guid.NewGuid().ToString("N") + ".png";
        await using (var file = new FileStream(Path.Combine(folder, filename), FileMode.CreateNew, FileAccess.Write, FileShare.None))
            await file.WriteAsync(image.Bytes, cancellationToken);
        return new("/course-assets/" + filename, image.Width, image.Height);
    }
}
