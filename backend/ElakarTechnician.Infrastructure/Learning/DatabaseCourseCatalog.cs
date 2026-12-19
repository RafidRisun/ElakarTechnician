using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ElakarTechnician.Infrastructure.Learning;

// Only immutable published snapshots leave this learner-facing catalog.
internal sealed class DatabaseCourseCatalog(ElakarDbContext db) : ICourseCatalog
{
    private IQueryable<PublishedCourse> Publications() =>
        from course in db.Courses.AsNoTracking()
        join publication in db.CoursePublications.AsNoTracking()
            on new { CourseId = course.Id, Revision = course.PublishedRevision }
            equals new { publication.CourseId, Revision = (string?)publication.Revision }
        where course.SchemaVersion == Course.AiSchema
        select new PublishedCourse
        {
            Id = course.Id,
            Badge = course.Badge,
            Service = course.Service,
            Content = publication.SerializedContent,
        };

    public async Task<Course[]> All()
    {
        var entries = await Publications().OrderBy(item => item.Id).Select(item => item.Content).ToListAsync();
        return entries.Select(CourseSerialization.Deserialize).ToArray();
    }

    // Prefer the service's publication, falling back to the shared course.
    public async Task<Course> Get(string badge, string service)
    {
        Rules.Badge(badge);
        var text = await Publications().Where(item => item.Badge == badge && (item.Service == service || item.Service == "all"))
            .OrderByDescending(item => item.Service == service)
            .Select(item => item.Content)
            .FirstOrDefaultAsync();
        return text is null
            ? throw new ApiError(404, "content_not_ready")
            : CourseSerialization.Deserialize(text);
    }

    private sealed class PublishedCourse
    {
        public required string Id { get; init; }
        public required string Badge { get; init; }
        public required string Service { get; init; }
        public required string Content { get; init; }
    }
}
