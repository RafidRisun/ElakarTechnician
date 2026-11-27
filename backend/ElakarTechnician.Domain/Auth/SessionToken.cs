using System.Security.Cryptography;
using System.Text;

namespace ElakarTechnician.Domain.Auth;

public static class SessionToken
{
    public static string Create() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32));

    public static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
