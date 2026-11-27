using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NetTopologySuite.Geometries;

namespace ElakarTechnician.Infrastructure.Providers;

internal sealed class ProviderRow
{
    public Guid Id { get; set; }
    public required string Phone { get; set; }
    public required string PasswordHash { get; set; }
    public required string Name { get; set; }
    public required string Service { get; set; }
    public required string Area { get; set; }
    public required Point Location { get; set; }
    public string? PhotoUrl { get; set; }
    public bool DemoVerified { get; set; }
    public DateTime CreatedAt { get; set; }
    public string? PresentAddress { get; set; }
    public string? PermanentAddress { get; set; }
    public string? WorkshopAddress { get; set; }
    public string? Gender { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public DateTime? PhoneVerifiedAt { get; set; }
}

internal sealed class ProviderMapping : IEntityTypeConfiguration<ProviderRow>
{
    public void Configure(EntityTypeBuilder<ProviderRow> entity)
    {
        entity.ToTable("providers", table =>
        {
            table.HasCheckConstraint("providers_area_check", "(((length(area) >= 2) AND (length(area) <= 160)))");
            table.HasCheckConstraint("providers_gender_check", "(((gender IS NULL) OR (gender = ANY (ARRAY['male'::text, 'female'::text, 'other'::text]))))");
            table.HasCheckConstraint("providers_name_check", "(((length(name) >= 2) AND (length(name) <= 100)))");
            table.HasCheckConstraint("providers_permanent_address_check", "(((permanent_address IS NULL) OR ((length(permanent_address) >= 2) AND (length(permanent_address) <= 500))))");
            table.HasCheckConstraint("providers_present_address_check", "(((present_address IS NULL) OR ((length(present_address) >= 2) AND (length(present_address) <= 500))))");
            table.HasCheckConstraint("providers_service_check", "((service = ANY (ARRAY['Electrician'::text, 'Fridge Mechanic'::text, 'AC Mechanic'::text, 'TV Mechanic'::text])))");
            table.HasCheckConstraint("providers_workshop_address_check", "(((workshop_address IS NULL) OR ((length(workshop_address) >= 2) AND (length(workshop_address) <= 500))))");
        });
        entity.HasKey(row => row.Id).HasName("providers_pkey");
        entity.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        entity.Property(row => row.Phone).HasColumnName("phone");
        entity.Property(row => row.PasswordHash).HasColumnName("password_hash");
        entity.Property(row => row.Name).HasColumnName("name");
        entity.Property(row => row.Service).HasColumnName("service");
        entity.Property(row => row.Area).HasColumnName("area");
        entity.Property(row => row.Location).HasColumnName("location").HasColumnType("geography(Point,4326)");
        entity.Property(row => row.PhotoUrl).HasColumnName("photo_url");
        entity.Property(row => row.DemoVerified).HasColumnName("demo_verified").HasDefaultValue(false);
        entity.Property(row => row.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");
        entity.Property(row => row.PresentAddress).HasColumnName("present_address");
        entity.Property(row => row.PermanentAddress).HasColumnName("permanent_address");
        entity.Property(row => row.WorkshopAddress).HasColumnName("workshop_address");
        entity.Property(row => row.Gender).HasColumnName("gender");
        entity.Property(row => row.DateOfBirth).HasColumnName("date_of_birth");
        entity.Property(row => row.PhoneVerifiedAt).HasColumnName("phone_verified_at");
        entity.HasAlternateKey(row => row.Phone).HasName("providers_phone_key");
        entity.HasIndex(row => row.Location, "providers_location_idx").HasMethod("gist");
        entity.HasIndex(row => row.Service, "providers_service_idx")
            .HasFilter("demo_verified");
        entity.HasIndex(row => row.Location, "providers_verified_location_idx").HasMethod("gist")
            .HasFilter("(phone_verified_at IS NOT NULL)");
    }
}
