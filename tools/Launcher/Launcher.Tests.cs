using System;
using System.IO;
using System.Diagnostics;
using System.Linq;
using System.Web.Script.Serialization;
using System.Threading;
using System.Net;
using System.Net.Sockets;
using ElakarLauncher;

// Launcher contract checks use synthetic manifests/bundles and short-lived owned Node fixtures.
// Requires Windows Framework and installed Expo dependencies; it does not start the real API.
internal static class LauncherTests
{
    private static int count;
    private static void Check(bool value, string name) { if (!value) throw new Exception(name); count++; Console.WriteLine("PASS " + name); }
    public static int Main(string[] args)
    {
        try
        {
            Check(LauncherCore.IsSupportedNode("v24.3.0"), "supported Node24 is accepted");
            foreach (var version in new[] { "v22.13.0", "v22.20.1", "v24.20.1", "v26.0.0", "v27.1.0" })
                Check(LauncherCore.IsSupportedNode(version), "accept " + version);
            foreach (var version in new[] { "v20.19.0", "v22.12.0", "v23.9.0", "v24.2.9", "v25.0.0", "unknown" })
                Check(!LauncherCore.IsSupportedNode(version), "reject " + version);
            // Positive/negative bundle samples distinguish actual configuration from incidental text.
            const string api = "http://192.168.1.23:5080";
            Check(LauncherCore.HasCorrectApiConfiguration("var API_URL = exports.API_URL = (\"" + api + "\" || fallback).replace(/\\/$/, \"\");",api),"accept exact compiled API initializer");
            Check(!LauncherCore.HasCorrectApiConfiguration("var API_URL = exports.API_URL = (\"" + api + "1\" || fallback);",api),"reject a longer API port prefix");
            Check(!LauncherCore.HasCorrectApiConfiguration("var API_URL = (\"" + api + "/wrong\" || fallback);",api),"reject an API path suffix");
            Check(!LauncherCore.HasCorrectApiConfiguration("const note = \"" + api + "\"; var API_URL = (\"http://localhost:5101\" || fallback);",api),"incidental correct URL does not prove API configuration");
            Check(!LauncherCore.HasCorrectApiConfiguration("const note = \"" + api + "\";",api),"require an API initializer rather than a free string");
            Check(LauncherCore.HasCorrectApiConfiguration("var API_URL = ('" + api + "/' || fallback).replace(/\\/$/, '');",api),"accept the API client's single trailing-slash normalization");
            const string virtualClient = "var _expoVirtualEnv = require(_dependencyMap[0], \"expo/virtual/env\"); var API_URL = (_expoVirtualEnv.env.EXPO_PUBLIC_API_URL || fallback).replace(/\\/$/, \"\");";
            string prelude = "process.env=Object.defineProperties(process.env, {\"EXPO_PUBLIC_API_URL\": { enumerable: true, value: \"";
            const string endPrelude = "\" }});";
            Check(LauncherCore.HasCorrectApiConfiguration(prelude + api + endPrelude + virtualClient,api),"accept SDK58 virtual-env API initialization");
            Check(!LauncherCore.HasCorrectApiConfiguration(prelude + api + "1" + endPrelude + virtualClient,api),"reject SDK58 virtual-env longer port prefix");
            Check(!LauncherCore.HasCorrectApiConfiguration(prelude + api + "/wrong" + endPrelude + virtualClient,api),"reject SDK58 virtual-env path suffix");
            Check(!LauncherCore.HasCorrectApiConfiguration("const note = \"" + api + "\";" + prelude + "http://localhost:5101" + endPrelude + virtualClient,api),"incidental string cannot override SDK58 environment value");
            Check(!LauncherCore.HasCorrectApiConfiguration(prelude + api + endPrelude + virtualClient.Replace("expo/virtual/env","other/env"),api),"require the genuine Expo virtual-env binding");
            Check(LauncherCore.IsElakarHealth("{\"status\":\"ok\",\"demo\":true,\"courseCount\":5}"), "recognize Elakar API health");
            foreach (var json in new[] { "{\"status\":\"ok\"}", "not json", "{\"status\":\"error\",\"demo\":true,\"courseCount\":5}", "{\"status\":\"ok\",\"demo\":true,\"courseCount\":-1}" })
                Check(!LauncherCore.IsElakarHealth(json), "reject unrelated or malformed health");
            // Identity checks prevent reusing a healthy but unrelated service or checkout.
            var root = Path.GetFullPath(args[0]);
            var manifest = new JavaScriptSerializer().Serialize(new { extra = new { expoClient = new { sdkVersion = "58.0.0", slug = "ElakarTechnician" }, expoGo = new { developer = new { projectRoot = root } } } });
            Check(LauncherCore.IsProjectManifest(manifest, root, "ElakarTechnician"), "recognize exact Expo project");
            Check(!LauncherCore.IsProjectManifest(manifest, root + "-other", "ElakarTechnician"), "reject other checkout");
            Check(!LauncherCore.IsProjectManifest(manifest.Replace("58.0.0", "57.0.0"), root, "ElakarTechnician"), "reject wrong Expo SDK");
            Check(!LauncherCore.IsProjectManifest(manifest, root, "OtherApp"), "reject other Expo application");
            Check(!LauncherCore.IsProjectManifest("broken", root, "ElakarTechnician"), "reject malformed manifest");
            Check(LauncherCore.FindProjectRoot(Path.Combine(root, "tools", "Launcher")) == root, "find project from child folder");
            Check(LauncherCore.FindProjectRoot(Path.GetTempPath()) == null, "reject non-project directory");
            var node = args[1];
            // Round-trip Windows argument edge cases before checking basic child shutdown.
            using (var processes = new OwnedProcesses())
            {
                var inputs = new[] { "space in path", "C:\\Tail\\", "literal \"quote\"", "$(not-a-command)&value", "" };
                var arguments = new[] { "-e", "console.log(JSON.stringify(process.argv.slice(1)))" }.Concat(inputs);
                var output = processes.Run(node, arguments.ToArray(), root, null, 10000, System.Threading.CancellationToken.None);
                var actual = new JavaScriptSerializer().Deserialize<string[]>(output);
                Check(actual.SequenceEqual(inputs), "Windows arguments survive spaces quotes trailing slashes and shell characters");
                var child = processes.Start(node, new[] { "-e", "setInterval(()=>{},1000)" }, root, null);
                Check(!child.HasExited, "owned child starts");
                processes.Stop();
                Check(child.WaitForExit(5000), "Stop terminates an owned child");
            }
            // Create a separate sentinel process: stopping an owned worker tree must preserve it.
            // The test itself owns the sentinel and removes it in finally, even on assertion failure.
            using (var unrelated = Process.Start(new ProcessStartInfo(node, "-e " + OwnedProcesses.Quote("setInterval(()=>{},1000)")) { UseShellExecute = false, CreateNoWindow = true }))
            {
                try
                {
                    int descendantId = 0;
                    using (var seen = new ManualResetEvent(false))
                    using (var owned = new OwnedProcesses(line => { if (line.StartsWith("CHILD:")) { descendantId = Int32.Parse(line.Substring(6)); seen.Set(); } }))
                    {
                        owned.Start(node,new[]{"-e","const c=require('node:child_process').spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});console.log('CHILD:'+c.pid);setInterval(()=>{},1000)"},root,null);
                        Check(seen.WaitOne(5000),"owned process starts a worker descendant");
                        using (var descendant = Process.GetProcessById(descendantId))
                        {
                            owned.Stop();
                            Check(descendant.WaitForExit(5000),"Stop terminates the owned worker tree");
                            Check(!unrelated.HasExited,"Stop preserves an unrelated process");
                        }
                    }
                }
                finally { if (!unrelated.HasExited) { unrelated.Kill(); unrelated.WaitForExit(5000); } }
            }
            using (var owned = new OwnedProcesses())
            {
                // Compare every rendered cell with the encoder output, including white border.
                var qrPath = Path.Combine(root,".local","launcher-development","qr-test.json");
                owned.Run(node,new[]{Path.Combine(root,"tools","Launcher","qr.cjs"),"exp://192.168.1.23:8081",qrPath},root,null,10000,CancellationToken.None);
                var qr = new JavaScriptSerializer().Deserialize<QrData>(File.ReadAllText(qrPath));
                Check(qr.url == "exp://192.168.1.23:8081","QR helper encodes the requested LAN URI");
                using (var bitmap = LauncherForm.QrBitmap(qr))
                {
                    Check(bitmap.GetPixel(0,0).ToArgb() == System.Drawing.Color.White.ToArgb(),"QR has a white quiet border");
                    bool same = true;
                    for (int y=0;y<qr.size;y++) for (int x=0;x<qr.size;x++)
                        same &= bitmap.GetPixel((x+4)*10+5,(y+4)*10+5).ToArgb() == (qr.modules[y*qr.size+x]==1 ? System.Drawing.Color.Black : System.Drawing.Color.White).ToArgb();
                    Check(same,"QR bitmap preserves every encoded module and polarity");
                }
            }
            // A loopback listener accepts but stalls a request so cancellation must abort I/O.
            // Finally releases its thread/socket; elapsed time distinguishes abort from timeout.
            using (var cancellation = new CancellationTokenSource())
            using (var release = new ManualResetEvent(false))
            {
                var listener = new TcpListener(IPAddress.Loopback,0); listener.Start();
                var url = "http://127.0.0.1:" + ((IPEndPoint)listener.LocalEndpoint).Port;
                var server = new Thread(delegate() { try { using (var socket = listener.AcceptTcpClient()) release.WaitOne(5000); } catch (SocketException) { } });
                server.IsBackground = true; server.Start(); cancellation.CancelAfter(100);
                bool cancelled = false; var elapsed = Stopwatch.StartNew();
                try { LauncherCore.GetText(url,false,3000,cancellation.Token); }
                catch (OperationCanceledException) { cancelled = true; }
                catch (WebException) { }
                finally { release.Set(); listener.Stop(); server.Join(5000); }
                Check(cancelled,"Stop cancels a pending phone-bundle request");
                Check(elapsed.ElapsedMilliseconds < 2500,"cancelled request does not wait for its network timeout");
            }
            Console.WriteLine(count + " launcher contract checks passed");
            return 0;
        }
        catch (Exception error) { Console.Error.WriteLine("FAIL " + error.Message); return 1; }
    }
}
