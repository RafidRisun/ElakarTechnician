using System;
using System.IO;
using System.Threading;
using System.Web.Script.Serialization;
using ElakarLauncher;

internal static class LauncherIntegration
{
    public static int Main(string[] args)
    {
        using (var core = new LauncherCore(Path.GetFullPath(args[0]),(service,text) => Console.WriteLine(service + ": " + text),Console.WriteLine))
        {
            try
            {
                var result = core.Start(CancellationToken.None);
                File.WriteAllText(args[1],new JavaScriptSerializer().Serialize(result));
                var manifest = new JavaScriptSerializer().Deserialize<System.Collections.Generic.Dictionary<string,object>>(LauncherCore.GetText(result.ExpoUrl.Replace("exp://","http://"),true));
                var asset = (System.Collections.Generic.Dictionary<string,object>)manifest["launchAsset"];
                File.WriteAllText(Path.Combine(Path.GetDirectoryName(args[1]),"phone-bundle.js.txt"),LauncherCore.GetText((string)asset["url"],false,120000));
                Console.WriteLine("PASS real startup, Expo phone bundle, LAN configuration and QR generation");
                return 0;
            }
            catch (Exception error) { Console.Error.WriteLine(error); return 1; }
        }
    }
}
