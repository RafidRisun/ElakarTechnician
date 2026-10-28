namespace ElakarTechnician.Api;

// Validates and saves changes for the authenticated provider, then reloads the
// owner profile so responses reflect database state and earned badges.
public sealed class ProviderWorkflows(Database db, ProviderQueries providers, ProfilePhotoStorage photos, IConfiguration configuration)
{
    // This persisted demo flag enables discovery after explicit acknowledgement.
    // It makes no SMS request and does not establish real phone ownership.
    public async Task<ProviderProfile> VerifyDemo(Guid providerId, DemoPaymentRequest request)
    {
        if (!configuration.GetValue<bool>("Demo:Enabled")) throw new ApiError(403, "demo_disabled");
        if (!request.ConfirmSimulation) throw new ApiError(400, "confirm_simulation");
        await db.Execute("UPDATE providers SET demo_verified=true WHERE id=$1", providerId);
        return await providers.GetProfile(providerId);
    }

    // The service category and phone are not editable here. Saved public area,
    // confirmed point and private details are validated and written together.
    public async Task<ProviderProfile> UpdateProfile(Guid providerId, ProfileUpdate request)
    {
        Rules.Coordinates(request.Latitude, request.Longitude);
        var details = Rules.ProviderDetails(request.PresentAddress, request.PermanentAddress, request.WorkshopAddress, request.Gender, request.DateOfBirth);
        await db.Execute("""
            UPDATE providers SET name=$1,area=$2,location=ST_SetSRID(ST_MakePoint($3,$4),4326)::geography,
                present_address=$6,permanent_address=$7,workshop_address=$8,gender=$9,date_of_birth=$10::date WHERE id=$5
            """, Rules.Text(request.Name, 100, "invalid_name"), Rules.Text(request.Area, 160, "invalid_area"), request.Longitude, request.Latitude, providerId,
            details.PresentAddress, details.PermanentAddress, details.WorkshopAddress, details.Gender, details.DateOfBirth);
        return await providers.GetProfile(providerId);
    }

    // Write a new file before changing its database URL. This operation is
    // separate from text/profile saving, so clients must handle partial success.
    public async Task<ProviderProfile> UpdatePhoto(Guid providerId, PhotoRequest request)
    {
        var photoUrl = await photos.Save(providerId, request.Base64);
        await db.Execute("UPDATE providers SET photo_url=$1 WHERE id=$2", photoUrl, providerId);
        return await providers.GetProfile(providerId);
    }
}
