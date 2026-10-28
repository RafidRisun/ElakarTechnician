using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

// Windows Forms view over LauncherCore: background startup stays cancellable while the
// UI displays service status, persistent logs and a locally rendered Expo Go QR image.
namespace ElakarLauncher
{
    public sealed class LauncherForm : Form
    {
        private readonly string root, logPath;
        private readonly object logGate = new object();
        private readonly Label summary = new Label(), address = new Label();
        private readonly Dictionary<string,Label> services = new Dictionary<string,Label>();
        private readonly TextBox logs = new TextBox();
        private readonly PictureBox qr = new PictureBox();
        private readonly Button start = new Button(), stop = new Button(), copy = new Button(), open = new Button();
        private readonly ProgressBar progress = new ProgressBar();
        private LauncherCore core;
        private CancellationTokenSource cancellation;
        private Task<LaunchResult> startup;
        private Task shutdown;
        private LaunchResult result;
        private bool stopping, allowClose;

        // Build controls once, wire lifecycle events, and auto-start after the window is shown.
        public LauncherForm(string projectRoot)
        {
            root = projectRoot;
            var directory = Path.Combine(root,".local","launcher","logs"); Directory.CreateDirectory(directory);
            logPath = Path.Combine(directory,"launcher-" + DateTime.Now.ToString("yyyyMMdd-HHmmss") + "-" + System.Diagnostics.Process.GetCurrentProcess().Id + ".log");
            Text = "Elakar Technician Launcher"; ClientSize = new Size(900,730); MinimumSize = new Size(860,700);
            StartPosition = FormStartPosition.CenterScreen; BackColor = Color.White; Font = new Font("Segoe UI",10);
            AutoScaleMode = AutoScaleMode.Dpi;
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(22), ColumnCount = 2, RowCount = 5 };
            layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,54)); layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,46));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute,47)); layout.RowStyles.Add(new RowStyle(SizeType.Absolute,44));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute,347)); layout.RowStyles.Add(new RowStyle(SizeType.Absolute,32)); layout.RowStyles.Add(new RowStyle(SizeType.Percent,100));
            var title = new Label { Text = "Elakar Technician", Dock = DockStyle.Fill, Font = new Font("Segoe UI",23,FontStyle.Bold), ForeColor = Color.FromArgb(38,95,138) };
            layout.Controls.Add(title,0,0); layout.SetColumnSpan(title,2);
            summary.Text = "Preparing your application..."; summary.Dock = DockStyle.Fill; summary.AutoEllipsis = true;
            layout.Controls.Add(summary,0,1); layout.SetColumnSpan(summary,2);

            var details = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true };
            foreach (var item in new[] { new[]{"database","Database"}, new[]{"api","Backend"}, new[]{"expo","Expo Go"} })
            {
                var label = new Label { Text = item[1] + ": Waiting", Width = 430, Height = 42, AutoEllipsis = true };
                services[item[0]] = label; details.Controls.Add(label);
            }
            address.Width = 430; address.Height = 31; address.Text = "The Expo address will appear here."; details.Controls.Add(address);
            var buttons = new FlowLayoutPanel { Width = 435, Height = 48, WrapContents = false };
            SetButton(start,"Start",95); SetButton(stop,"Stop",95); SetButton(copy,"Copy address",130);
            buttons.Controls.Add(start); buttons.Controls.Add(stop); buttons.Controls.Add(copy); details.Controls.Add(buttons);
            var note = new Label { Width = 425, Height = 88, Text = "Keep this window open while using Expo Go.\nClosing stops servers started here. Existing servers\nand your database stay running.\nYour phone must use the same network as this PC." };
            details.Controls.Add(note);
            var qrPanel = new TableLayoutPanel { Dock = DockStyle.Fill, RowCount = 2, ColumnCount = 1 };
            qrPanel.RowStyles.Add(new RowStyle(SizeType.Percent,100)); qrPanel.RowStyles.Add(new RowStyle(SizeType.Absolute,34));
            qr.Dock = DockStyle.Fill; qr.SizeMode = PictureBoxSizeMode.Zoom; qr.BackColor = Color.White;
            qrPanel.Controls.Add(qr,0,0);
            var caption = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, Text = "Scan with Expo Go (SDK 58)" }; qrPanel.Controls.Add(caption,0,1);
            layout.Controls.Add(details,0,2); layout.Controls.Add(qrPanel,1,2);
            var logHeader = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.LeftToRight };
            logHeader.Controls.Add(new Label { Text = "Startup and server logs", Width = 190, Height = 28 });
            SetButton(open,"Open log",105); logHeader.Controls.Add(open);
            progress.Width = 300; progress.Height = 16; progress.MarqueeAnimationSpeed = 24; logHeader.Controls.Add(progress);
            layout.Controls.Add(logHeader,0,3); layout.SetColumnSpan(logHeader,2);
            logs.Dock = DockStyle.Fill; logs.Multiline = true; logs.ReadOnly = true; logs.ScrollBars = ScrollBars.Both; logs.WordWrap = false;
            logs.Font = new Font("Consolas",9); logs.BackColor = Color.FromArgb(246,248,250);
            layout.Controls.Add(logs,0,4); layout.SetColumnSpan(logs,2); Controls.Add(layout);
            start.Click += async delegate { await StartAsync(); };
            stop.Click += async delegate { await StopAsync(); };
            copy.Click += delegate { if (result != null) Clipboard.SetText(result.ExpoUrl); };
            open.Click += delegate { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(logPath) { UseShellExecute = true }); };
            copy.Enabled = false; stop.Enabled = false;
            Shown += async delegate { await StartAsync(); };
            FormClosing += OnClosing;
        }
        private static void SetButton(Button button, string text, int width)
        { button.Text = text; button.Width = width; button.Height = 31; button.FlatStyle = FlatStyle.System; }
        // Status/log callbacks arrive from worker threads; dispatch only while the form is alive.
        private void Ui(Action action)
        {
            if (IsDisposed || Disposing) return;
            try { if (InvokeRequired) BeginInvoke(action); else action(); } catch (InvalidOperationException) { }
        }
        // Keep the complete log on disk while bounding the in-window text buffer.
        private void Log(string line)
        {
            string text = DateTime.Now.ToString("HH:mm:ss") + "  " + line + Environment.NewLine;
            lock(logGate) File.AppendAllText(logPath,text);
            Ui(delegate { if (logs.TextLength > 200000) logs.Text = logs.Text.Substring(logs.TextLength - 100000); logs.AppendText(text); });
        }
        private void Status(string service, string text)
        {
            Log(service + ": " + text);
            Ui(delegate { if (service == "all") summary.Text = text; else if (services.ContainsKey(service)) services[service].Text = (service == "api" ? "Backend" : service == "expo" ? "Expo Go" : "Database") + ": " + text; });
        }
        // Suppress duplicate starts and allocate a fresh core/token for each attempt.
        // Awaiting the worker returns to the UI thread before updating controls or images.
        private async Task StartAsync()
        {
            if (stopping || startup != null && !startup.IsCompleted || result != null) return;
            if (core != null) core.Dispose();
            if (cancellation != null) cancellation.Dispose();
            cancellation = new CancellationTokenSource(); core = new LauncherCore(root,Status,Log);
            start.Enabled = false; stop.Enabled = true; copy.Enabled = false; progress.Style = ProgressBarStyle.Marquee;
            bool failed = false;
            try
            {
                startup = Task.Run(() => core.Start(cancellation.Token));
                var ready = await startup;
                cancellation.Token.ThrowIfCancellationRequested();
                // Show/save only a validated readiness result; replace and dispose old bitmaps.
                var bitmap = QrBitmap(ready.Qr);
                bitmap.Save(Path.Combine(root,".local","launcher","expo-go-qr.png"),System.Drawing.Imaging.ImageFormat.Png);
                var previous = qr.Image; qr.Image = bitmap; if (previous != null) previous.Dispose();
                Log("Expo account: " + ready.Account + ". Use the same account on your phone.");
                result = ready; address.Text = ready.ExpoUrl; copy.Enabled = true;
            }
            catch (OperationCanceledException) { Status("all","Stopped"); }
            catch (Exception error)
            {
                result = null; copy.Enabled = false;
                Log(error.ToString()); summary.Text = "Could not start: " + error.Message;
                failed = true;
            }
            // Failed partial startup must release any API/Expo children it already created.
            if (failed && !stopping) await Task.Run(() => core.Stop());
            progress.Style = ProgressBarStyle.Blocks;
            if (!stopping) { start.Enabled = result == null; stop.Enabled = result != null; }
        }
        // Stop and window-close share one in-flight shutdown task rather than racing cleanup.
        private Task StopAsync()
        {
            if (shutdown != null && !shutdown.IsCompleted) return shutdown;
            shutdown = StopInternalAsync(); return shutdown;
        }
        // Cancel startup, let its persistent-database bootstrap finish, then stop owned servers.
        // Reused API/Expo instances and PostgreSQL keep running outside this ownership boundary.
        private async Task StopInternalAsync()
        {
            stopping = true; start.Enabled = false; stop.Enabled = false; copy.Enabled = false;
            summary.Text = "Stopping servers started by this launcher...";
            if (cancellation != null) cancellation.Cancel();
            if (startup != null) { try { await startup; } catch { } }
            if (core != null) await Task.Run(() => core.Stop());
            services["api"].Text = "Backend: " + (result != null && result.ReusedApi ? "Already running" : "Stopped / check on Start");
            services["expo"].Text = "Expo Go: " + (result != null && result.ReusedExpo ? "Already running" : "Stopped / check on Start");
            result = null; var previous = qr.Image; qr.Image = null; if (previous != null) previous.Dispose();
            address.Text = ""; summary.Text = "Stopped. Existing servers and database were preserved.";
            progress.Style = ProgressBarStyle.Blocks; stopping = false; start.Enabled = true;
        }
        // Defer the close until asynchronous shutdown completes; the second Close is allowed.
        private async void OnClosing(object sender, FormClosingEventArgs e)
        {
            if (allowClose) return;
            e.Cancel = true;
            await StopAsync(); allowClose = true; Close();
        }
        // Preserve each encoded module at integer scale and add the scanner's white quiet zone.
        public static Bitmap QrBitmap(QrData data)
        {
            const int quiet = 4, scale = 10;
            var bitmap = new Bitmap((data.size + quiet * 2) * scale,(data.size + quiet * 2) * scale);
            using (var graphics = Graphics.FromImage(bitmap))
            {
                graphics.Clear(Color.White);
                for (int y = 0; y < data.size; y++) for (int x = 0; x < data.size; x++)
                    if (data.modules[y * data.size + x] == 1) graphics.FillRectangle(Brushes.Black,(x + quiet) * scale,(y + quiet) * scale,scale,scale);
            }
            return bitmap;
        }
    }
}
