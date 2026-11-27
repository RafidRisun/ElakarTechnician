using System.Reflection;
using ElakarTechnician.Api;
using ElakarTechnician.Application.Providers;
using ElakarTechnician.Domain.Providers;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;

var domain = typeof(ProviderRules).Assembly;
var application = typeof(UpdateProfile).Assembly;
var infrastructure = typeof(ElakarDbContext).Assembly;

CheckDependencies(domain, []);
CheckDependencies(application, [domain.GetName().Name!]);

var api = typeof(ProvidersController).Assembly;
foreach (var controller in api.GetTypes().Where(type => !type.IsAbstract && type.IsSubclassOf(typeof(ControllerBase))))
{
    var dependencies = controller.GetConstructors().SelectMany(constructor => constructor.GetParameters());
    Check(dependencies.All(parameter => parameter.ParameterType.Assembly == application || parameter.ParameterType.Assembly == api),
        $"{controller.Name} receives application operations or API services");
}
Check(infrastructure.GetReferencedAssemblies().Any(reference => reference.Name == application.GetName().Name),
    "Infrastructure implements contracts owned by Application");

static void CheckDependencies(Assembly assembly, string[] allowedProjects)
{
    var outward = assembly.GetReferencedAssemblies()
        .Select(reference => reference.Name!)
        .Where(name => (name.StartsWith("ElakarTechnician.", StringComparison.Ordinal) && !allowedProjects.Contains(name))
            || name.StartsWith("Microsoft.AspNetCore", StringComparison.Ordinal)
            || name.StartsWith("Microsoft.EntityFrameworkCore", StringComparison.Ordinal)
            || name.StartsWith("Npgsql", StringComparison.Ordinal)
            || name.StartsWith("NetTopologySuite", StringComparison.Ordinal))
        .ToArray();
    Check(outward.Length == 0, $"{assembly.GetName().Name} has inward dependencies ({string.Join(", ", outward)})");
}

static void Check(bool condition, string description)
{
    if (!condition) throw new InvalidOperationException(description);
    Console.WriteLine($"PASS {description}");
}
