using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Input;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using Microsoft.Win32;
using Forms = System.Windows.Forms;
using Drawing = System.Drawing;

[assembly: System.Reflection.AssemblyTitle("Di~~")]
[assembly: System.Reflection.AssemblyProduct("Di~~")]
[assembly: System.Reflection.AssemblyDescription("Live2D 分层好运兔 · 键盘同步桌宠")]
[assembly: System.Reflection.AssemblyVersion("0.2.0.0")]

namespace DiDi {
    internal static class CrashLog {
        private static string path;
        internal static string WebViewVersion = "n/a";

        internal static void Initialize() {
            if (path != null) return;
            path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DiDi", "crash.log");
            AppDomain.CurrentDomain.UnhandledException += (s, e) => Write("AppDomain", e.ExceptionObject as Exception);
            Forms.Application.ThreadException += (s, e) => Write("WinForms", e.Exception);
            TaskScheduler.UnobservedTaskException += (s, e) => {
                Write("Task", e.Exception.GetBaseException());
                e.SetObserved();
            };
        }

        internal static void Write(string tag, Exception ex = null) {
            if (path == null) return;
            try {
                // Exception messages may contain input or IPC data. Keep only type, code and stack.
                string entry = DateTime.UtcNow.ToString("o") + " " + typeof(CrashLog).Module.ModuleVersionId +
                    " CLR " + Environment.Version + " WebView2 " + WebViewVersion + " " + Environment.OSVersion + " " + tag;
                if (ex != null) entry += " " + ex.GetType().FullName + " 0x" + ex.HResult.ToString("X8") +
                    Environment.NewLine + ex.StackTrace;
                lock (typeof(CrashLog)) {
                    Directory.CreateDirectory(Path.GetDirectoryName(path));
                    var file = new FileInfo(path);
                    using (var writer = new StreamWriter(path, file.Exists && file.Length < 512 * 1024))
                        writer.WriteLine(entry);
                }
            } catch (Exception) { } // A failed log write must not hide the original exception.
        }
    }

    // Lightweight non-blocking keyboard/mouse sampler.
    // Floating letter popping is controlled directly by the user's tray menu toggle ("开启字符弹射").
    internal sealed class Activity {
        [DllImport("user32.dll")]
        private static extern short GetAsyncKeyState(int key);

        private struct KeyDef {
            public readonly int Vk;
            public readonly string Code;
            public KeyDef(int vk, string code) { Vk = vk; Code = code; }
        }

        // Physical key table for exact keyboard depression & paw targeting.
        private static readonly KeyDef[] TrackedKeys = BuildKeyTable();

        private static KeyDef[] BuildKeyTable() {
            var list = new List<KeyDef>();
            for (int i = 0; i < 26; i++) list.Add(new KeyDef('A' + i, "Key" + (char)('A' + i)));
            for (int i = 0; i <= 9; i++) list.Add(new KeyDef('0' + i, "Digit" + i));
            for (int i = 1; i <= 12; i++) list.Add(new KeyDef(0x6F + i, "F" + i));
            list.Add(new KeyDef(0x1B, "Escape"));
            list.Add(new KeyDef(0xC0, "Backquote"));
            list.Add(new KeyDef(0xBD, "Minus"));
            list.Add(new KeyDef(0xBB, "Equal"));
            list.Add(new KeyDef(0x08, "Backspace"));
            list.Add(new KeyDef(0x09, "Tab"));
            list.Add(new KeyDef(0xDB, "BracketLeft"));
            list.Add(new KeyDef(0xDD, "BracketRight"));
            list.Add(new KeyDef(0xDC, "Backslash"));
            list.Add(new KeyDef(0x14, "CapsLock"));
            list.Add(new KeyDef(0xBA, "Semicolon"));
            list.Add(new KeyDef(0xDE, "Quote"));
            list.Add(new KeyDef(0x0D, "Enter"));
            list.Add(new KeyDef(0xA0, "ShiftLeft"));
            list.Add(new KeyDef(0xA1, "ShiftRight"));
            list.Add(new KeyDef(0xBC, "Comma"));
            list.Add(new KeyDef(0xBE, "Period"));
            list.Add(new KeyDef(0xBF, "Slash"));
            list.Add(new KeyDef(0xA2, "ControlLeft"));
            list.Add(new KeyDef(0xA3, "ControlRight"));
            list.Add(new KeyDef(0x5B, "MetaLeft"));
            list.Add(new KeyDef(0xA4, "AltLeft"));
            list.Add(new KeyDef(0xA5, "AltRight"));
            list.Add(new KeyDef(0x20, "Space"));
            list.Add(new KeyDef(0x2E, "Delete"));
            list.Add(new KeyDef(0x26, "ArrowUp"));
            list.Add(new KeyDef(0x28, "ArrowDown"));
            list.Add(new KeyDef(0x25, "ArrowLeft"));
            list.Add(new KeyDef(0x27, "ArrowRight"));
            return list.ToArray();
        }

        private readonly bool[] keyDown = new bool[TrackedKeys.Length];
        private bool initialized;
        private Drawing.Point position;
        private Forms.MouseButtons buttons;

        public void Reset() {
            initialized = false;
            Array.Clear(keyDown, 0, keyDown.Length);
            // Clear stale GetAsyncKeyState low-order transition bits on resume.
            for (int i = 0; i < TrackedKeys.Length; i++) GetAsyncKeyState(TrackedKeys[i].Vk);
        }

        internal static string KeyMessage(char letter) {
            if (letter < 'A' || letter > 'Z') return "{\"op\":\"key\"}";
            return "{\"op\":\"key\",\"code\":\"Key" + letter + "\"}";
        }

        public void Tick(bool showLetters, Action<string> send) {
            Drawing.Point current = Forms.Cursor.Position;
            Forms.MouseButtons held = Forms.Control.MouseButtons;
            bool clicked = held != buttons;

            if (!initialized) {
                initialized = true;
                position = current;
                buttons = held;
                for (int i = 0; i < TrackedKeys.Length; i++) {
                    short s = GetAsyncKeyState(TrackedKeys[i].Vk);
                    keyDown[i] = (s & 0x8000) != 0;
                }
                return;
            }

            // Require >= 2px cursor displacement so optical sensor jitter never falsely triggers mouse animation!
            bool moved = (Math.Abs(current.X - position.X) + Math.Abs(current.Y - position.Y)) >= 2;
            if (moved) position = current;
            buttons = held;

            // 1. Mouse movement / clicks (ONLY fires on real cursor movement or button state change!)
            if (moved || clicked) {
                Drawing.Rectangle monitor = Forms.Screen.FromPoint(current).Bounds;
                double x = 2.0 * (current.X - monitor.Left) / Math.Max(1, monitor.Width - 1) - 1.0;
                double y = 2.0 * (current.Y - monitor.Top) / Math.Max(1, monitor.Height - 1) - 1.0;
                bool leftDown = (held & Forms.MouseButtons.Left) != 0;
                bool rightDown = (held & Forms.MouseButtons.Right) != 0;
                send(string.Format(CultureInfo.InvariantCulture,
                    "{{\"op\":\"move\",\"x\":{0:F4},\"y\":{1:F4},\"left\":{2},\"right\":{3}}}",
                    x, y, leftDown ? "true" : "false", rightDown ? "true" : "false"));
            }

            // 2. Keyboard scanning (checks BOTH current down 0x8000 and pressed-since-last-poll 0x0001)
            bool ctrlOrAlt = (GetAsyncKeyState(0x11) & 0x8000) != 0 ||
                             (GetAsyncKeyState(0x12) & 0x8000) != 0 ||
                             (GetAsyncKeyState(0x5B) & 0x8000) != 0 ||
                             (GetAsyncKeyState(0x5C) & 0x8000) != 0;

            for (int i = 0; i < TrackedKeys.Length; i++) {
                short state = GetAsyncKeyState(TrackedKeys[i].Vk);
                bool down = (state & 0x8000) != 0;
                bool tapped = (state & 0x0001) != 0;
                bool newlyPressed = (down && !keyDown[i]) || (!keyDown[i] && tapped);
                bool released = !down && keyDown[i];
                keyDown[i] = down;

                if (newlyPressed) {
                    string code = TrackedKeys[i].Code;
                    bool allowBubble = showLetters && !ctrlOrAlt;
                    send("{\"op\":\"key\",\"code\":\"" + code + "\",\"bubble\":" + (allowBubble ? "true" : "false") + "}");
                    if (!down) {
                        send("{\"op\":\"release\",\"code\":\"" + code + "\"}");
                    }
                } else if (released) {
                    string code = TrackedKeys[i].Code;
                    send("{\"op\":\"release\",\"code\":\"" + code + "\"}");
                }
            }
        }
    }

    internal sealed partial class PetWindow : Window {
        private static readonly int[] RetryDelays = { 1000, 3000, 10000 };
        private WebView2CompositionControl view;
        private readonly DispatcherTimer ticker = new DispatcherTimer();
        private readonly DispatcherTimer timeout = new DispatcherTimer();
        private readonly Activity input = new Activity();
        private readonly bool test;
        private readonly Uri page;
        private readonly string profile;
        private Forms.NotifyIcon tray;
        private Drawing.Icon trayIcon;
        private Forms.ContextMenuStrip menu;
        private Forms.ToolStripMenuItem rabbitItem, pomItem, shepherdItem;
        private Forms.ToolStripMenuItem pauseItem;
        private Forms.ToolStripMenuItem lettersItem;
        private bool ready, recovering, closing, closed, dragging, sessionLocked, suspended;
        private int initGen, retryCount;
        private DateTime readySince, lastHang;
        private string currentPet = "rabbit";

        [STAThread]
        public static int Main(string[] args) {
            return Run(args, AppDomain.CurrentDomain.BaseDirectory);
        }

        internal static int Run(string[] args, string folder, Action<string> cleanup = null) {
            bool capture = Array.IndexOf(args, "--capture-demo") >= 0;
            bool test = capture || Array.IndexOf(args, "--smoke-test") >= 0;
            if (!test) CrashLog.Initialize();
            bool first = true;
            using (var mutex = test ? null : new Mutex(true, @"Local\DiDi.DesktopPet", out first)) {
                if (!first) return 0;
                try {
                    if (!test && cleanup != null) cleanup(folder);
                    CoreWebView2Environment.SetLoaderDllFolderPath(folder);
                    var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
                    app.DispatcherUnhandledException += (s, e) => {
                        CrashLog.Write("Dispatcher", e.Exception);
                        e.Handled = !(e.Exception is OutOfMemoryException || e.Exception is AccessViolationException);
                        if (test) {
                            Console.Error.WriteLine(e.Exception);
                            app.Shutdown(4);
                        }
                    };
                    return app.Run(new PetWindow(test, folder, capture));
                } finally {
                    if (mutex != null) mutex.ReleaseMutex();
                }
            }
        }

        public PetWindow(bool smoke, string folder, bool capture) {
            test = smoke;
            capturing = capture;
            Title = "Di~~";
            page = new Uri(Path.Combine(folder, "Di~~.html"));
            profile = Path.Combine(test ? Path.GetTempPath() : Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "DiDi", test ? "TestWebView" : "WebView");
            WindowStyle = WindowStyle.None;
            ResizeMode = ResizeMode.NoResize;
            AllowsTransparency = true;
            Background = System.Windows.Media.Brushes.Transparent;
            ShowActivated = false;
            ShowInTaskbar = false;
            Topmost = !test;
            WindowStartupLocation = WindowStartupLocation.Manual;
            SetWidth(496);
            Home();
            if (test) { Left = -32000; Top = -32000; Opacity = 0; }
            ticker.Interval = TimeSpan.FromMilliseconds(16);
            ticker.Tick += delegate {
                if (!dragging && !menu.Visible) input.Tick(lettersItem.Checked, Send);
            };
            timeout.Interval = TimeSpan.FromSeconds(25);
            timeout.Tick += delegate {
                if (test) Fail("内置页面未能载入。", 2);
                else Recover("Page timeout");
            };
            if (!test) {
                SystemEvents.SessionSwitch += SessionChanged;
                SystemEvents.PowerModeChanged += PowerChanged;
            }
            Loaded += delegate { Open(); };
            Closing += delegate { closing = true; };
            Closed += delegate {
                closed = true;
                ticker.Stop();
                timeout.Stop();
                if (!test) {
                    SystemEvents.SessionSwitch -= SessionChanged;
                    SystemEvents.PowerModeChanged -= PowerChanged;
                }
                if (tray != null) {
                    try { tray.Visible = false; }
                    catch (Exception ex) { CrashLog.Write("Hide tray", ex); }
                }
                DisposeSafely(tray);
                DisposeSafely(trayIcon);
                DisposeSafely(menu);
                DisposeSafely(view);
            };
        }

        private static void DisposeSafely(IDisposable item) {
            if (item == null) return;
            try { item.Dispose(); }
            catch (Exception ex) { CrashLog.Write("Dispose " + item.GetType().Name, ex); }
        }

        private void SessionChanged(object sender, SessionSwitchEventArgs e) {
            if (e.Reason != SessionSwitchReason.SessionLock && e.Reason != SessionSwitchReason.SessionUnlock) return;
            Dispatcher.BeginInvoke(new Action(delegate {
                sessionLocked = e.Reason == SessionSwitchReason.SessionLock;
                UpdateTicker();
            }));
        }

        private void PowerChanged(object sender, PowerModeChangedEventArgs e) {
            if (e.Mode != PowerModes.Suspend && e.Mode != PowerModes.Resume) return;
            Dispatcher.BeginInvoke(new Action(delegate {
                suspended = e.Mode == PowerModes.Suspend;
                UpdateTicker();
            }));
        }

        private void UpdateTicker() {
            ticker.Stop();
            if (closing || !ready || sessionLocked || suspended) return;
            if (ForgetInput() && !pauseItem.Checked) ticker.Start();
        }

        private bool ForgetInput() {
            input.Reset();
            return TrySend("{\"op\":\"forget\"}");
        }

        private void SetWidth(double size) {
            Width = size;
            Height = 9 * size / 16;
        }
        private void Home() {
            Rect area = SystemParameters.WorkArea;
            Left = Math.Max(area.Left, area.Right - Width);
            Top = Math.Max(area.Top, area.Bottom - Height);
        }

        private void Send(string json) { TrySend(json); }

        private bool TrySend(string json) {
            if (closing || !ready) return false;
            try {
                var core = view.CoreWebView2;
                if (core == null) throw new InvalidOperationException();
                core.PostWebMessageAsJson(json);
                return true;
            } catch (InvalidOperationException ex) { Recover("Send", ex); }
            catch (COMException ex) { Recover("Send", ex); }
            return false;
        }

        private void Fail(string reason, int code) {
            if (closing) return;
            closing = true;
            CrashLog.Write("Fail " + code);
            ticker.Stop();
            timeout.Stop();
            if (!test) MessageBox.Show(reason, "Di~~");
            else Console.Error.WriteLine(reason);
            Application.Current.Shutdown(code);
        }

        private void ProcessFailed(CoreWebView2ProcessFailedKind kind) {
            bool hung = kind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive;
            bool repeated = hung && DateTime.UtcNow - lastHang < TimeSpan.FromSeconds(30);
            lastHang = hung ? DateTime.UtcNow : DateTime.MinValue;
            if (kind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                Recover(kind.ToString(), reload: true);
            else if (kind == CoreWebView2ProcessFailedKind.BrowserProcessExited || repeated)
                Recover(kind.ToString());
            else
                CrashLog.Write(kind.ToString()); // WebView2 restarts GPU and utility processes.
        }

        private void Recover(string reason, Exception ex = null, bool reload = false) {
            if (closing || recovering) return;
            CrashLog.Write(reason, ex);
            if (ready && DateTime.UtcNow - readySince >= TimeSpan.FromMinutes(1)) retryCount = 0;
            recovering = true;
            ready = false;
            ticker.Stop();
            timeout.Stop();
            Dispatcher.BeginInvoke(new Action(() => Retry(reload)));
        }

        private async void Retry(bool reload) {
            if (closing) return;
            if (test || retryCount >= RetryDelays.Length) {
                Fail("无法载入桌宠，请检查 Microsoft Edge WebView2 运行时。", 5);
                return;
            }
            await Task.Delay(RetryDelays[retryCount++]);
            if (closing) return;
            recovering = false;
            if (reload) {
                try {
                    timeout.Start();
                    view.CoreWebView2.Reload();
                    return;
                } catch (Exception ex) { CrashLog.Write("Reload", ex); }
            }
            Open();
        }

        private bool Current(int gen) {
            return !closing && !recovering && gen == initGen;
        }

        private async void Open() {
            int gen = ++initGen;
            timeout.Start();
            try {
                if (!File.Exists(page.LocalPath)) { Fail("请把 Di~~.html 和桌宠程序放在同一目录。", 3); return; }
                // Dispose while still mounted so the SDK can detach Window.LocationChanged.
                DisposeSafely(view);
                view = new WebView2CompositionControl {
                    DefaultBackgroundColor = Drawing.Color.Transparent, Focusable = false, AllowDrop = false
                };
                Content = view;
                var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var env = await CoreWebView2Environment.CreateAsync(null, profile, options);
                if (!Current(gen)) return;
                CrashLog.WebViewVersion = env.BrowserVersionString;
                await view.EnsureCoreWebView2Async(env);
                if (!Current(gen)) return;
                var core = view.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsWebMessageEnabled = true;
                core.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs nav) {
                    Uri target;
                    if (!Uri.TryCreate(nav.Uri, UriKind.Absolute, out target) || target != page) nav.Cancel = true;
                };
                core.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs args) { args.Handled = true; };
                core.ProcessFailed += (s, e) => { if (Current(gen)) ProcessFailed(e.ProcessFailedKind); };
                core.WebMessageReceived += (s, e) => { if (Current(gen)) Receive(gen, e); };
                await core.AddScriptToExecuteOnDocumentCreatedAsync("window.diDiDesktop = true;" +
                    (capturing ? "window.diDiCapture = true;" : ""));
                if (Current(gen)) core.Navigate(page.AbsoluteUri);
            } catch (Exception ex) {
                if (Current(gen)) Recover("Open", ex);
            }
        }

        private void Receive(int gen, CoreWebView2WebMessageReceivedEventArgs args) {
            string message;
            try {
                Uri source;
                if (!Uri.TryCreate(args.Source, UriKind.Absolute, out source) || source != page) return;
                message = args.TryGetWebMessageAsString();
            } catch (ArgumentException ex) { CrashLog.Write("Invalid message", ex); return; }
            catch (InvalidOperationException ex) { Recover("Receive", ex); return; }
            catch (COMException ex) { Recover("Receive", ex); return; }
            if (string.IsNullOrEmpty(message)) return;
            // Leave the WebView2 callback before starting any nested message loop.
            Dispatcher.BeginInvoke(new Action(delegate {
                if (Current(gen)) HandleMessage(message);
            }));
        }

        private void HandleMessage(string message) {
            lastHang = DateTime.MinValue;
            if (message == "ready" && !ready) {
                ready = true;
                readySince = DateTime.UtcNow;
                if (capturing) {
                    timeout.Stop();
                    BuildTray();
                    CaptureDemo();
                    return;
                }
                if (test) {
                    using (var icon = LoadTrayIcon()) {
                        if (icon == null || icon.Size != Forms.SystemInformation.SmallIconSize) {
                            Fail("托盘图标尺寸不正确。", 7);
                            return;
                        }
                    }
                    Send("{\"op\":\"test\"}");
                    return;
                }
                timeout.Stop();
                if (menu == null) BuildTray();
                SyncPet(currentPet);
                SyncLetters();
                SyncPause();
            } else if (capturing && message.StartsWith("frame ")) {
                if (frameResult != null) frameResult.TrySetResult(message);
            } else if (message == "renderError") {
                Recover("renderError");
            } else if (message == "petError" && currentPet != "rabbit") {
                CrashLog.Write("Pet load failed: " + currentPet);
                SyncPet("rabbit");
            } else if (message == "error") {
                Fail("动画资源未能载入。", 6);
            } else if (test && message == "tested") {
                Close();
            } else if (!test && message == "menu" && menu != null) {
                menu.Show(Forms.Cursor.Position);
            } else if (!test && message == "drag" && !dragging && Mouse.LeftButton == MouseButtonState.Pressed) {
                dragging = true;
                try { DragMove(); }
                catch (InvalidOperationException ex) { CrashLog.Write("DragMove", ex); }
                finally {
                    dragging = false;
                    ForgetInput();
                }
            }
        }

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        private static extern uint ExtractIconEx(string file, int index, IntPtr large, out IntPtr small, uint count);

        [DllImport("user32.dll")]
        private static extern bool DestroyIcon(IntPtr icon);

        private static Drawing.Icon LoadTrayIcon() {
            string file = Forms.Application.ExecutablePath;
            IntPtr small;
            if (ExtractIconEx(file, 0, IntPtr.Zero, out small, 1) != 1 || small == IntPtr.Zero)
                return Drawing.Icon.ExtractAssociatedIcon(file);
            try {
                using (var icon = Drawing.Icon.FromHandle(small)) return (Drawing.Icon)icon.Clone();
            } finally { DestroyIcon(small); }
        }

        private void AddStartupItem() {
            const string runKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
            const string name = "Di~~";
            string command = "\"" + Forms.Application.ExecutablePath + "\"";
            var item = new Forms.ToolStripMenuItem("开机启动");
            menu.Items.Add(item);
            menu.Opening += delegate {
                try {
                    using (var key = Registry.CurrentUser.OpenSubKey(runKey)) {
                        item.Checked = key != null && string.Equals(key.GetValue(name) as string,
                            command, StringComparison.OrdinalIgnoreCase);
                    }
                    item.Enabled = true;
                    item.ToolTipText = "";
                } catch (Exception ex) {
                    item.Checked = false;
                    item.Enabled = false;
                    item.ToolTipText = "无法读取开机启动设置。\n" + ex.Message;
                }
            };
            item.Click += delegate {
                bool enable = !item.Checked;
                if (enable && MessageBox.Show(this, "要在每次登录 Windows 时自动启动 Di~~ 吗？",
                    "Di~~ · 开机启动", MessageBoxButton.OKCancel, MessageBoxImage.Question,
                    MessageBoxResult.Cancel) != MessageBoxResult.OK) return;
                try {
                    using (var key = Registry.CurrentUser.CreateSubKey(runKey)) {
                        if (enable) key.SetValue(name, command, RegistryValueKind.String);
                        else key.DeleteValue(name, false);
                    }
                    item.Checked = enable;
                } catch (Exception ex) {
                    MessageBox.Show(this, "无法更改开机启动设置。\n" + ex.Message, "Di~~",
                        MessageBoxButton.OK, MessageBoxImage.Warning);
                }
            };
        }

        private void SyncPet(string id) {
            currentPet = id;
            rabbitItem.Checked = id == "rabbit";
            pomItem.Checked = id == "pomeranian";
            shepherdItem.Checked = id == "shepherd";
            string petLabel = id == "pomeranian" ? pomItem.Text : (id == "shepherd" ? shepherdItem.Text : rabbitItem.Text);
            if (tray != null) tray.Text = "Di~~ · " + petLabel;
            Send("{\"op\":\"pet\",\"id\":\"" + currentPet + "\"}");
        }
        private void SyncLetters() {
            Send(lettersItem.Checked ? "{\"op\":\"showLetters\"}" : "{\"op\":\"hideLetters\"}");
        }
        private void SyncPause() {
            Send(pauseItem.Checked ? "{\"op\":\"pause\",\"value\":true}" : "{\"op\":\"pause\",\"value\":false}");
            if (!test) UpdateTicker();
        }

        private void BuildTray() {
            menu = new Forms.ContextMenuStrip();
            var petMenu = new Forms.ToolStripMenuItem("切换桌宠");
            rabbitItem = new Forms.ToolStripMenuItem("好运兔") { Checked = true };
            pomItem = new Forms.ToolStripMenuItem("奶团博美");
            shepherdItem = new Forms.ToolStripMenuItem("德牧");
            rabbitItem.Click += delegate { SyncPet("rabbit"); };
            pomItem.Click += delegate { SyncPet("pomeranian"); };
            shepherdItem.Click += delegate { SyncPet("shepherd"); };
            petMenu.DropDownItems.Add(rabbitItem);
            petMenu.DropDownItems.Add(pomItem);
            petMenu.DropDownItems.Add(shepherdItem);
            menu.Items.Add(petMenu);

            pauseItem = new Forms.ToolStripMenuItem("暂停同步") { CheckOnClick = true };
            pauseItem.Click += delegate {
                pauseItem.Text = pauseItem.Checked ? "继续同步" : "暂停同步";
                SyncPause();
            };
            menu.Items.Add(pauseItem);

            lettersItem = new Forms.ToolStripMenuItem("开启字符弹射") { CheckOnClick = true, Checked = true };
            lettersItem.ToolTipText = "开启或关闭打字时键盘上方弹出的 A–Z 字符效果。";
            lettersItem.Click += delegate { SyncLetters(); };
            menu.Items.Add(lettersItem);

            var zoom = new Forms.ToolStripMenuItem("显示大小");
            foreach (int size in new int[] { 352, 496, 640, 800 }) {
                int requested = size;
                var entry = new Forms.ToolStripMenuItem(size + " px") { Checked = Width == size };
                entry.Click += delegate {
                    foreach (Forms.ToolStripMenuItem other in zoom.DropDownItems) other.Checked = other == entry;
                    Left += (Width - requested) / 2;
                    Top += Height - requested * 9.0 / 16;
                    SetWidth(requested);
                };
                zoom.DropDownItems.Add(entry);
            }
            menu.Items.Add(zoom);
            menu.Items.Add("回到右下角", null, delegate { Home(); });
            menu.Items.Add(new Forms.ToolStripSeparator());
            if (!capturing) AddStartupItem();
            menu.Items.Add("退出 Di~~", null, delegate { Dispatcher.BeginInvoke(new Action(Close)); });
            menu.Opening += delegate { ForgetInput(); };
            menu.Closed += delegate { ForgetInput(); };
            if (capturing) return;
            trayIcon = LoadTrayIcon();
            tray = new Forms.NotifyIcon {
                Text = "Di~~ · 好运兔",
                ContextMenuStrip = menu,
                Icon = trayIcon,
                Visible = true
            };
            tray.DoubleClick += delegate { Home(); };
        }
    }
}
