using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;

// Windows entry point: locate this checkout and keep one launcher window per project path.
namespace ElakarLauncher
{
    internal static class Program
    {
        [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr window);
        [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr window, int command);
        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
            string root = LauncherCore.FindProjectRoot(AppDomain.CurrentDomain.BaseDirectory);
            if (root == null) { MessageBox.Show("Keep Start Elakar Technician.exe in the project folder beside package.json.","Elakar Technician"); return; }
            // A path-derived mutex distinguishes separate checkouts without storing credentials.
            string key;
            using (var hash = SHA256.Create()) key = BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(root.ToUpperInvariant()))).Replace("-","");
            bool created;
            using (var single = new Mutex(true,"Local\\ElakarTechnicianLauncher-" + key,out created))
            {
                // A second invocation focuses the existing matching executable instead of
                // starting another set of API/Expo processes for the same checkout.
                if (!created)
                {
                    var current = Process.GetCurrentProcess();
                    foreach (var process in Process.GetProcessesByName(current.ProcessName))
                    {
                        try
                        {
                            if (process.Id != current.Id && process.MainWindowHandle != IntPtr.Zero && String.Equals(process.MainModule.FileName,current.MainModule.FileName,StringComparison.OrdinalIgnoreCase))
                            { ShowWindow(process.MainWindowHandle,9); SetForegroundWindow(process.MainWindowHandle); break; }
                        }
                        catch (System.ComponentModel.Win32Exception) { }
                    }
                    return;
                }
                // The form owns shutdown; release the single-instance lock when its loop ends.
                try { Application.Run(new LauncherForm(root)); }
                finally { single.ReleaseMutex(); }
            }
        }
    }
}
