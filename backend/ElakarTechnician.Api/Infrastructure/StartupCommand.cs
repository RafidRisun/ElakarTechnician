namespace ElakarTechnician.Api;

// Separates the app's content-validation/admin-bootstrap switches from the
// arguments that ASP.NET Core should interpret as host configuration.
public sealed record StartupCommand(bool ValidateContent, bool MigrateDatabase, string? AdminUsername, string? CredentialsFile, string[] BuilderArguments)
{
    public static StartupCommand Parse(string[] args)
    {
        var createAdmin = Array.IndexOf(args, "--create-admin");
        var credentialsFile = Array.IndexOf(args, "--credentials-file");
        if (createAdmin >= 0 && (createAdmin + 1 >= args.Length || credentialsFile < 0 || credentialsFile + 1 >= args.Length))
            throw new InvalidOperationException("Usage: --create-admin <username> --credentials-file <absolute ignored local file>");
        // Remove both each custom switch and its value; otherwise the web host could
        // interpret a username or credentials path as one of its own arguments.
        var builderArguments = args.Where((argument, index) => argument is not ("--validate-content" or "--migrate-database")
            && index != createAdmin && (createAdmin < 0 || index != createAdmin + 1)
            && index != credentialsFile && (credentialsFile < 0 || index != credentialsFile + 1)).ToArray();
        return new(args.Contains("--validate-content"), args.Contains("--migrate-database"), createAdmin >= 0 ? args[createAdmin + 1] : null,
            credentialsFile >= 0 ? args[credentialsFile + 1] : null, builderArguments);
    }
}
