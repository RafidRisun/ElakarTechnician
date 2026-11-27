using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

// Windows startup orchestration shared by the launcher UI and its test entry points.
// Readiness is established with project-specific HTTP/bundle checks, not just open ports.
namespace ElakarLauncher
{
    // Retain handles only for children created here. Reused servers and the persistent
    // PostgreSQL cluster are deliberately outside the server-shutdown ownership list.
    public sealed class OwnedProcesses : IDisposable
    {
        private readonly object gate = new object();
        private readonly List<Process> children = new List<Process>();
        private readonly Action<string> log;
        private bool stopped;
        public OwnedProcesses(Action<string> output = null) { log = output ?? delegate { }; }

        // Escape argv according to Windows quote/backslash rules, without a command shell.
        public static string Quote(string value)
        {
            var result = new StringBuilder("\"");
            int slashes = 0;
            foreach (char c in value)
            {
                if (c == '\\') { slashes++; continue; }
                if (c == '"') result.Append('\\', slashes * 2 + 1);
                else result.Append('\\', slashes);
                slashes = 0; result.Append(c);
            }
            return result.Append('\\', slashes * 2).Append('"').ToString();
        }

        // Apply per-child environment overrides and stream diagnostics asynchronously.
        // The lock makes starting/tracking atomic with respect to Stop's cancellation gate.
        private Process Begin(string exe, string[] args, string cwd, Dictionary<string,string> env, Action<string> capture, Action<string> errors, bool track)
        {
            var info = new ProcessStartInfo(exe, String.Join(" ", args.Select(Quote))) {
                WorkingDirectory = cwd, UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardOutput = true, RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
            };
            if (env != null) foreach (var item in env)
            {
                if (item.Value == null) info.EnvironmentVariables.Remove(item.Key);
                else info.EnvironmentVariables[item.Key] = item.Value;
            }
            var process = new Process { StartInfo = info };
            process.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e) { if (e.Data != null) { log(e.Data); if (capture != null) capture(e.Data); } };
            process.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e) { if (e.Data != null) { log(e.Data); if (errors != null) errors(e.Data); } };
            lock (gate)
            {
                if (stopped) throw new OperationCanceledException();
                process.Start();
                if (track) children.Add(process);
                process.BeginOutputReadLine(); process.BeginErrorReadLine();
            }
            return process;
        }

        public Process Start(string exe, string[] args, string cwd, Dictionary<string,string> env)
        { return Begin(exe, args, cwd, env, null, null, true); }

        // Short-lived prerequisite/build commands are polled for timeout and cancellation.
        // Database bootstrap can preserve its descendants so PostgreSQL outlives this command.
        public string Run(string exe, string[] args, string cwd, Dictionary<string,string> env, int timeout, CancellationToken token, bool preserveChildren = false)
        {
            var output = new StringBuilder(); var errors = new StringBuilder();
            var process = Begin(exe, args, cwd, env, s => { lock(output) output.AppendLine(s); }, s => { lock(errors) errors.AppendLine(s); }, !preserveChildren);
            var watch = Stopwatch.StartNew();
            while (!process.WaitForExit(200))
            {
                if (token.IsCancellationRequested || watch.ElapsedMilliseconds > timeout)
                {
                    StopOne(process, !preserveChildren);
                    token.ThrowIfCancellationRequested();
                    throw new TimeoutException(Path.GetFileName(exe) + " took too long. See the launcher log.");
                }
            }
            process.WaitForExit(); // Drain asynchronous output callbacks before reading their buffers.
            if (process.ExitCode != 0) throw new InvalidOperationException(Path.GetFileName(exe) + " failed: " + errors.ToString().Trim());
            return output.ToString().Trim();
        }

        // Terminate an owned process tree when appropriate; already exited children are benign.
        private static void StopOne(Process process, bool tree)
        {
            try
            {
                // The original Process handle prevents an exited/reused PID from being targeted.
                if (process.HasExited) return;
                if (tree)
                {
                    using (var killer = Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "taskkill.exe"), "/PID " + process.Id + " /T /F") { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true }))
                    { killer.WaitForExit(10000); }
                }
                else process.Kill();
                process.WaitForExit(5000);
            }
            catch (InvalidOperationException) { }
            catch (System.ComponentModel.Win32Exception) { }
        }
        public int[] RunningIds { get { lock(gate) return children.Where(p => !p.HasExited).Select(p => p.Id).ToArray(); } }
        // Prevent further starts before taking the snapshot, then stop children in reverse order.
        public void Stop()
        {
            Process[] snapshot;
            lock(gate) { stopped = true; snapshot = children.ToArray(); }
            foreach (var process in snapshot.Reverse()) StopOne(process, true);
        }
        public void Dispose() { Stop(); lock(gate) foreach (var process in children) process.Dispose(); }
    }

    // JSON contracts used by the Node encoder, UI renderer and last-run diagnostic file.
    public sealed class QrData { public string url; public int size; public int[] modules; }
    public sealed class LaunchResult
    {
        public string ProjectRoot, ApiUrl, ExpoUrl, NodePath, Account;
        public bool ReusedApi, ReusedExpo;
        public int[] OwnedProcessIds;
        public QrData Qr;
    }

    public sealed class LauncherCore : IDisposable
    {
        private readonly string root;
        private readonly Action<string,string> status;
        private readonly Action<string> log;
        private readonly OwnedProcesses owned;
        private readonly JavaScriptSerializer json = new JavaScriptSerializer();
        public LauncherCore(string projectRoot, Action<string,string> progress, Action<string> output)
        {
            root = projectRoot; status = progress ?? delegate { }; log = output ?? delegate { };
            owned = new OwnedProcesses(log);
        }
        public static bool IsSupportedNode(string value)
        {
            var match = Regex.Match(value.Trim(), @"^v?(\d+)\.(\d+)\.(\d+)$");
            if (!match.Success) return false;
            int major = Int32.Parse(match.Groups[1].Value), minor = Int32.Parse(match.Groups[2].Value);
            return major == 22 && minor >= 13 || major == 24 && minor >= 3 || major >= 26;
        }
        // Inspect the API client's actual initializer so an unrelated matching URL elsewhere
        // in the bundle cannot make a stale or loopback-only phone configuration look valid.
        public static bool HasCorrectApiConfiguration(string bundle, string expected)
        {
            // SDK58 development bundles use expo/virtual/env plus the serialized HMR prelude.
            // Also accept a literal initializer, as used by non-development transforms.
            const string initializer = @"\bAPI_URL\s*=\s*(?:exports\.API_URL\s*=\s*)?(?:\(\s*)*";
            const string literalPattern = @"(?<value>""(?:[^""\\]|\\.)*""|'(?:[^'\\]|\\.)*')";
            var literals = Regex.Matches(bundle,initializer + literalPattern);
            var environments = Regex.Matches(bundle,initializer + @"(?<binding>[_$A-Za-z][\w$]*)\.env\.EXPO_PUBLIC_API_URL\b");
            if (literals.Count + environments.Count != 1) return false;
            try
            {
                string literal;
                if (literals.Count == 1) literal = literals[0].Groups["value"].Value;
                else
                {
                    string binding = Regex.Escape(environments[0].Groups["binding"].Value);
                    if (!Regex.IsMatch(bundle,@"\b(?:var|let|const)\s+" + binding + @"\s*=\s*require\([^;\r\n]*[""']expo/virtual/env[""']\s*\)")) return false;
                    var prelude = Regex.Matches(bundle,@"process\.env\s*=\s*Object\.defineProperties\(process\.env,\s*\{(?<properties>.*?)\}\s*\)",RegexOptions.Singleline);
                    if (prelude.Count != 1) return false;
                    var values = Regex.Matches(prelude[0].Groups["properties"].Value,@"[""']EXPO_PUBLIC_API_URL[""']\s*:\s*\{[^{}]*\bvalue\s*:\s*" + literalPattern);
                    if (values.Count != 1) return false;
                    literal = values[0].Groups["value"].Value;
                }
                string actual = literal[0] == '"' ? new JavaScriptSerializer().Deserialize<string>(literal) : Regex.Unescape(literal.Substring(1,literal.Length-2).Replace("\\/","/"));
                if (actual.EndsWith("/",StringComparison.Ordinal)) actual = actual.Substring(0,actual.Length-1);
                return actual == expected;
            }
            catch { return false; }
        }
        private static Dictionary<string,object> Parse(string value) { return new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(value); }
        // Recognize the API's structured health contract rather than accepting arbitrary HTTP 200.
        public static bool IsElakarHealth(string value)
        {
            try { var data = Parse(value); return data != null && (string)data["status"] == "ok" && data["demo"] is bool && data["courseCount"] is int && (int)data["courseCount"] >= 0; }
            catch { return false; }
        }
        private static Dictionary<string,object> Object(Dictionary<string,object> parent, string key) { return (Dictionary<string,object>)parent[key]; }
        // A reused Expo server must match SDK, app slug and this exact filesystem checkout.
        public static bool IsProjectManifest(string value, string projectRoot, string slug)
        {
            try
            {
                var extra = Object(Parse(value), "extra"); var client = Object(extra, "expoClient");
                var developer = Object(Object(extra, "expoGo"), "developer");
                return (string)client["sdkVersion"] == "58.0.0" && (string)client["slug"] == slug
                    && String.Equals(Path.GetFullPath((string)developer["projectRoot"]).TrimEnd('\\','/'), Path.GetFullPath(projectRoot).TrimEnd('\\','/'), StringComparison.OrdinalIgnoreCase);
            }
            catch { return false; }
        }
        public static string FindProjectRoot(string directory)
        {
            for (var folder = new DirectoryInfo(directory); folder != null; folder = folder.Parent)
                if (File.Exists(Path.Combine(folder.FullName,"package.json")) && File.Exists(Path.Combine(folder.FullName,"backend","ElakarTechnician.Api","ElakarTechnician.Api.csproj")) && File.Exists(Path.Combine(folder.FullName,"scripts","start-local.ps1"))) return folder.FullName;
            return null;
        }
        private static string Executable(string name)
        {
            foreach (var folder in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator))
            { var path = Path.Combine(folder.Trim('"'), name); if (File.Exists(path)) return path; }
            throw new InvalidOperationException(name + " is missing. Install the prerequisites listed in README.md.");
        }
        // Prefer the bundled runtime, but validate every candidate against supported versions.
        private string Node(CancellationToken token)
        {
            var candidates = new List<string>();
            candidates.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".cache", "codex-runtimes", "codex-primary-runtime", "dependencies", "node", "bin", "node.exe"));
            foreach (var folder in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator)) candidates.Add(Path.Combine(folder.Trim('"'), "node.exe"));
            foreach (var path in candidates.Distinct(StringComparer.OrdinalIgnoreCase).Where(File.Exists))
            { token.ThrowIfCancellationRequested(); if (IsSupportedNode(owned.Run(path,new[]{"--version"},root,null,10000,token))) return path; }
            throw new InvalidOperationException("Install Node 24 or use a Node version supported by package.json.");
        }
        // Select a usable IPv4 interface with a gateway, excluding loopback/tunnel/link-local.
        // Phone/API addresses must be reachable from the same network as this Windows PC.
        private static string LanAddress()
        {
            foreach (var nic in NetworkInterface.GetAllNetworkInterfaces().Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType != NetworkInterfaceType.Loopback && n.NetworkInterfaceType != NetworkInterfaceType.Tunnel))
            {
                var properties = nic.GetIPProperties();
                if (!properties.GatewayAddresses.Any(g => g.Address.AddressFamily == AddressFamily.InterNetwork && !g.Address.Equals(IPAddress.Any))) continue;
                var address = properties.UnicastAddresses.FirstOrDefault(a => a.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(a.Address) && !a.Address.ToString().StartsWith("169.254."));
                if (address != null) return address.Address.ToString();
            }
            throw new InvalidOperationException("Connect this PC to Wi-Fi or Ethernet, then start again.");
        }
        private static bool Listening(int port)
        {
            using (var client = new TcpClient())
            { try { var attempt = client.BeginConnect("127.0.0.1",port,null,null); if (!attempt.AsyncWaitHandle.WaitOne(500)) return false; client.EndConnect(attempt); return true; } catch { return false; } }
        }
        public static string GetText(string url, bool expo = false, int timeout = 3000)
        { return GetText(url,expo,timeout,CancellationToken.None); }
        // Expo headers request an iOS Expo Go manifest; Abort interrupts a pending HTTP read
        // when the UI cancels startup, instead of waiting for a long bundle timeout.
        public static string GetText(string url, bool expo, int timeout, CancellationToken token)
        {
            var request = (HttpWebRequest)WebRequest.Create(url); request.Proxy = null;
            request.Timeout = timeout; request.ReadWriteTimeout = timeout;
            if (expo) { request.Headers["Expo-Platform"] = "ios"; request.Accept = "application/expo+json"; }
            using (token.Register(request.Abort))
            {
                token.ThrowIfCancellationRequested();
                try { using (var response = request.GetResponse()) using (var reader = new StreamReader(response.GetResponseStream())) return reader.ReadToEnd(); }
                catch { token.ThrowIfCancellationRequested(); throw; }
            }
        }
        private static string TryText(string url, bool expo)
        { try { return GetText(url,expo); } catch (WebException) { return ""; } }
        // Poll a semantic readiness predicate while also detecting owned-child exit and Stop.
        private void WaitFor(string label, Func<bool> ready, Process process, int seconds, CancellationToken token)
        {
            var watch = Stopwatch.StartNew();
            while (watch.Elapsed.TotalSeconds < seconds)
            {
                token.ThrowIfCancellationRequested();
                if (process != null && process.HasExited) throw new InvalidOperationException(label + " exited. Read the log below for the cause.");
                if (ready()) return;
                token.WaitHandle.WaitOne(500);
            }
            throw new TimeoutException(label + " did not become ready. Read the log below and try again.");
        }
        // Startup phases: prerequisites/LAN, safe server reuse, database, API, Expo phone bundle,
        // then QR. A QR is published only after all configuration and payload checks pass.
        public LaunchResult Start(CancellationToken token)
        {
            token.ThrowIfCancellationRequested();
            if (FindProjectRoot(root) != root) throw new InvalidOperationException("Keep this executable in the ElakarTechnician project folder beside package.json.");
            if (!File.Exists(Path.Combine(root,"node_modules","expo","bin","cli"))) throw new InvalidOperationException("Dependencies are missing. Run npm ci in this project once, then open the launcher again.");
            status("all","Checking prerequisites");
            var node = Node(token); var dotnet = Executable("dotnet.exe");
            if (!Regex.IsMatch(owned.Run(dotnet,new[]{"--list-sdks"},root,null,15000,token),@"(?m)^10\.")) throw new InvalidOperationException("Install the .NET 10 SDK, then open the launcher again.");
            var ip = LanAddress(); var api = "http://" + ip + ":5080"; var expo = "http://" + ip + ":8081";
            var slug = (string)Object(Parse(File.ReadAllText(Path.Combine(root,"app.json"))),"expo")["slug"];
            // An occupied port is reusable only if it answers this application's identity checks.
            bool reuseApi = Listening(5080), reuseExpo = Listening(8081);
            if (reuseApi && !IsElakarHealth(TryText(api + "/api/health",false))) throw new InvalidOperationException("Port 5080 is occupied or its API is not reachable over the LAN. Stop that server before starting this launcher.");
            if (reuseExpo && !IsProjectManifest(TryText(expo,true),root,slug)) throw new InvalidOperationException("Port 8081 is occupied by another server/project. Stop that server before starting this launcher.");
            // These are public connection settings, not passwords. The LAN API URL must be
            // compiled into the mobile bundle because localhost on a phone means the phone.
            var env = new Dictionary<string,string> { {"EXPO_PUBLIC_API_URL",api}, {"REACT_NATIVE_PACKAGER_HOSTNAME",ip}, {"PATH",Path.GetDirectoryName(node) + Path.PathSeparator + Environment.GetEnvironmentVariable("PATH")}, {"CI",null}, {"EXPO_OFFLINE",null}, {"FORCE_COLOR",null}, {"NO_COLOR","1"} };
            string account = owned.Run(node,new[]{"node_modules/expo/bin/cli","whoami"},root,env,45000,token);
            if (account.IndexOf("not logged",StringComparison.OrdinalIgnoreCase) >= 0) throw new InvalidOperationException("Sign into Expo CLI once using expo login. Use the same account as Expo Go on your phone.");
            if (!Listening(55432) || !File.Exists(Path.Combine(root,"backend","ElakarTechnician.Api","appsettings.Local.json")))
            {
                status("database","Starting existing local database");
                // Let the persistent database bootstrap finish. It is never part of owned server shutdown.
                owned.Run(Path.Combine(Environment.SystemDirectory,"WindowsPowerShell","v1.0","powershell.exe"),new[]{"-NoLogo","-NoProfile","-ExecutionPolicy","Bypass","-File",Path.Combine(root,"scripts","start-local.ps1"),"-DatabaseOnly"},root,env,180000,CancellationToken.None,true);
            }
            status("database","Running"); token.ThrowIfCancellationRequested();
            var output = Path.Combine(root,".local","launcher"); Directory.CreateDirectory(output);
            Process apiProcess = null, expoProcess = null;
            // Build into ignored launcher output, then start an owned API bound for LAN access.
            if (!reuseApi)
            {
                status("api","Building backend");
                var project = Path.Combine(root,"backend","ElakarTechnician.Api"); var build = Path.Combine(output,"backend");
                owned.Run(dotnet,new[]{"build",Path.Combine(project,"ElakarTechnician.Api.csproj"),"--nologo","--output",build},root,env,180000,token);
                token.ThrowIfCancellationRequested();
                var apiEnv = new Dictionary<string,string>(env) { {"Urls","http://0.0.0.0:5080"}, {"ContentPath",Path.Combine(project,"Content","courses.json")}, {"Cors__Origins__0","http://localhost:8081"}, {"Cors__Origins__1","http://127.0.0.1:8081"}, {"Cors__Origins__2",expo} };
                apiEnv["Database__MigrateOnStartup"] = "true";
                apiProcess = owned.Start(dotnet,new[]{Path.Combine(build,"ElakarTechnician.Api.dll")},project,apiEnv);
            }
            WaitFor("Backend",() => IsElakarHealth(TryText(api + "/api/health",false)),apiProcess,45,token);
            status("api",reuseApi ? "Already running" : "Running");
            // Reused Expo remains outside owned; newly started Metro/worker children stop together.
            if (!reuseExpo)
            {
                status("expo","Starting Expo Go"); token.ThrowIfCancellationRequested();
                expoProcess = owned.Start(node,new[]{"node_modules/expo/bin/cli","start","--go","--lan","--port","8081","--max-workers","2"},root,env);
            }
            WaitFor("Expo",() => IsProjectManifest(TryText(expo,true),root,slug),expoProcess,180,token);
            status("expo","Preparing phone bundle (first start may take a minute)");
            var manifest = Parse(GetText(expo,true));
            var assetUrl = (string)Object(manifest,"launchAsset")["url"]; var asset = new Uri(assetUrl);
            if (asset.Scheme != "http" || asset.Port != 8081 || asset.Host != ip) throw new InvalidOperationException("Expo returned an unexpected bundle address. Restart its existing server.");
            // Fetching the launch asset forces bundle compilation before the UI reports Ready.
            var bundle = GetText(assetUrl,false,180000,token); token.ThrowIfCancellationRequested();
            if (!HasCorrectApiConfiguration(bundle,api)) throw new InvalidOperationException("Expo is using a different API address. Stop its existing server, then start this launcher again.");
            // Generate locally, validate the matrix shape/polarity, and retain startup diagnostics.
            var uri = "exp://" + ip + ":8081"; var qrPath = Path.Combine(output,"qr.json");
            owned.Run(node,new[]{Path.Combine(root,"tools","Launcher","qr.cjs"),uri,qrPath},root,env,15000,token);
            var qr = json.Deserialize<QrData>(File.ReadAllText(qrPath));
            if (qr.url != uri || qr.size < 21 || qr.size > 177 || qr.size % 4 != 1 || qr.modules == null || qr.modules.Length != qr.size * qr.size || qr.modules.Any(v => v != 0 && v != 1)) throw new InvalidOperationException("Could not generate a valid Expo Go QR code.");
            var result = new LaunchResult { ProjectRoot = root, ApiUrl = api, ExpoUrl = uri, NodePath = node, Account = account.Trim(), ReusedApi = reuseApi, ReusedExpo = reuseExpo, OwnedProcessIds = owned.RunningIds, Qr = qr };
            token.ThrowIfCancellationRequested();
            File.WriteAllText(Path.Combine(output,"last-run.json"),json.Serialize(result),Encoding.UTF8);
            status("expo",reuseExpo ? "Already running" : "Running"); status("all","Ready — scan with Expo Go SDK 58");
            return result;
        }
        public void Stop() { owned.Stop(); }
        public void Dispose() { owned.Dispose(); }
    }
}
