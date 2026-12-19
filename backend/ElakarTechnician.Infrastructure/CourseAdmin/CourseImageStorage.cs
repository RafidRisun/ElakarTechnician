using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Infrastructure.Persistence;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

// Images include measured dimensions so the learner can reserve their layout space.
internal sealed class CourseImageStorage(string webRootPath, Database database) : ICourseImageStorage
{
    public Stream? Read(string file)
    {
        if (file.Length != 42 || !file.StartsWith("admin-", StringComparison.Ordinal) ||
            !file.EndsWith(".png", StringComparison.Ordinal) || !Guid.TryParseExact(file.AsSpan(6, 32), "N", out _))
            return null;
        var path = Path.Combine(webRootPath, "course-assets", file);
        return File.Exists(path) ? File.OpenRead(path) : null;
    }

    public Task<bool> IsPublished(string file) => database.Scalar<bool>("""
        SELECT EXISTS(
            SELECT FROM courses c
            JOIN course_publications p ON p.course_id=c.id AND p.revision=c.published_revision
            CROSS JOIN LATERAL jsonb_array_elements(p.serialized_content::jsonb->'Lessons') lesson
            CROSS JOIN LATERAL jsonb_array_elements(lesson->'Blocks') block
            WHERE c.schema_version=3 AND block->>'type'='image' AND block->>'src'=$1
        )
        """, "/course-assets/" + file);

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
