namespace ElakarTechnician.Application.Courses;

// Read-only asynchronous catalog boundary used by learning. Production reads
// published database snapshots; the archive implementation supports validation/import.
public interface ICourseCatalog
{
    Task<Course[]> All();
    Task<Course> Get(string badge, string service);
}
