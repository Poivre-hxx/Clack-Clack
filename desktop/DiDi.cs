using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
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
        private readonly WebView2CompositionControl view = new WebView2CompositionControl();
        private readonly DispatcherTimer ticker = new DispatcherTimer();
        private readonly DispatcherTimer timeout = new DispatcherTimer();
        private readonly Activity input = new Activity();
        private readonly bool test;
        private readonly Uri page;
        private readonly string profile;
        private Forms.NotifyIcon tray;
        private Forms.ContextMenuStrip menu;
        private Forms.ToolStripMenuItem pauseItem;
        private Forms.ToolStripMenuItem lettersItem;
        private bool ready, closed;

        [STAThread]
        public static int Main(string[] args) {
            return Run(args, AppDomain.CurrentDomain.BaseDirectory);
        }

        internal static int Run(string[] args, string folder) {
            bool capture = Array.IndexOf(args, "--capture-demo") >= 0;
            bool test = capture || Array.IndexOf(args, "--smoke-test") >= 0;
            CoreWebView2Environment.SetLoaderDllFolderPath(folder);
            var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
            app.DispatcherUnhandledException += delegate(object sender, DispatcherUnhandledExceptionEventArgs e) {
                e.Handled = true;
                if (!test) MessageBox.Show(e.Exception.Message, "Di~~");
                else Console.Error.WriteLine(e.Exception);
                app.Shutdown(4);
            };
            return app.Run(new PetWindow(test, folder, capture));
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
            view.DefaultBackgroundColor = Drawing.Color.Transparent;
            view.Focusable = false;
            view.AllowDrop = false;
            Content = view;
            ticker.Interval = TimeSpan.FromMilliseconds(16);
            ticker.Tick += delegate {
                if (!ready || pauseItem.Checked || menu.Visible) return;
                input.Tick(lettersItem.Checked, Send);
            };
            timeout.Interval = TimeSpan.FromSeconds(25);
            timeout.Tick += delegate { Fail("内置页面未能载入。", 2); };
            Loaded += Open;
            Closed += delegate {
                closed = true;
                input.Reset();
                ticker.Stop();
                timeout.Stop();
                if (tray != null) {
                    var icon = tray.Icon;
                    tray.Visible = false;
                    tray.Dispose();
                    if (icon != null) icon.Dispose();
                }
                if (menu != null) menu.Dispose();
                view.Dispose();
            };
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
        private void Send(string json) {
            if (!closed && ready) view.CoreWebView2.PostWebMessageAsJson(json);
        }
        private void Fail(string reason, int code) {
            if (closed) return;
            timeout.Stop();
            if (!test) MessageBox.Show(reason, "Di~~");
            else Console.Error.WriteLine(reason);
            Application.Current.Shutdown(code);
        }

        private async void Open(object sender, RoutedEventArgs e) {
            timeout.Start();
            try {
                if (!File.Exists(page.LocalPath)) { Fail("请把 Di~~.html 和桌宠程序放在同一目录。", 3); return; }
                var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var env = await CoreWebView2Environment.CreateAsync(null, profile, options);
                if (closed) return;
                await view.EnsureCoreWebView2Async(env);
                if (closed) return;
                var core = view.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsWebMessageEnabled = true;
                core.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs nav) {
                    if (new Uri(nav.Uri) != page) nav.Cancel = true;
                };
                core.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs args) { args.Handled = true; };
                core.WebMessageReceived += Receive;
                await core.AddScriptToExecuteOnDocumentCreatedAsync("window.diDiDesktop = true;" +
                    (capturing ? "window.diDiCapture = true;" : ""));
                core.Navigate(page.AbsoluteUri);
            } catch (Exception ex) {
                Fail("无法启动桌宠，请检查 Microsoft Edge WebView2 运行时。\n" + ex.Message, 5);
            }
        }

        private void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs args) {
            if (closed || new Uri(args.Source) != page) return;
            string message = args.TryGetWebMessageAsString();
            if (message == "ready" && !ready) {
                ready = true;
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
                BuildTray();
                ticker.Start();
            } else if (capturing && message.StartsWith("frame ")) {
                frameResult.SetResult(message);
            } else if (message == "error") {
                Fail("动画资源未能载入。", 6);
            } else if (test && message == "tested") {
                timeout.Stop();
                Application.Current.Shutdown(0);
            } else if (!test && message == "menu" && menu != null) {
                menu.Show(Forms.Cursor.Position);
            } else if (!test && message == "drag") {
                Dispatcher.BeginInvoke(new Action(delegate {
                    if (!closed && Mouse.LeftButton == MouseButtonState.Pressed) DragMove();
                    input.Reset();
                }));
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

        private void BuildTray() {
            menu = new Forms.ContextMenuStrip();
            var petMenu = new Forms.ToolStripMenuItem("切换桌宠");
            var rabbitItem = new Forms.ToolStripMenuItem("好运兔") { Checked = true };
            var pomItem = new Forms.ToolStripMenuItem("奶团博美") { Checked = false };
            rabbitItem.Click += delegate {
                rabbitItem.Checked = true;
                pomItem.Checked = false;
                if (tray != null) tray.Text = "Di~~ · 好运兔";
                Send("{\"op\":\"pet\",\"id\":\"rabbit\"}");
            };
            pomItem.Click += delegate {
                rabbitItem.Checked = false;
                pomItem.Checked = true;
                if (tray != null) tray.Text = "Di~~ · 奶团博美";
                Send("{\"op\":\"pet\",\"id\":\"pomeranian\"}");
            };
            petMenu.DropDownItems.Add(rabbitItem);
            petMenu.DropDownItems.Add(pomItem);
            menu.Items.Add(petMenu);

            pauseItem = new Forms.ToolStripMenuItem("暂停同步") { CheckOnClick = true };
            pauseItem.Click += delegate {
                input.Reset();
                pauseItem.Text = pauseItem.Checked ? "继续同步" : "暂停同步";
                Send(pauseItem.Checked ? "{\"op\":\"pause\",\"value\":true}" : "{\"op\":\"pause\",\"value\":false}");
            };
            menu.Items.Add(pauseItem);

            lettersItem = new Forms.ToolStripMenuItem("开启字符弹射") { CheckOnClick = true, Checked = true };
            lettersItem.ToolTipText = "开启或关闭打字时键盘上方弹出的 A–Z 字符效果。";
            lettersItem.Click += delegate {
                input.Reset();
                Send(lettersItem.Checked ? "{\"op\":\"showLetters\"}" : "{\"op\":\"hideLetters\"}");
            };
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
            menu.Items.Add("退出 Di~~", null, delegate { Close(); });
            menu.Opening += delegate { input.Reset(); };
            menu.Closed += delegate { input.Reset(); };
            if (capturing) return;
            tray = new Forms.NotifyIcon {
                Text = "Di~~ · 好运兔",
                ContextMenuStrip = menu,
                Icon = LoadTrayIcon(),
                Visible = true
            };
            tray.DoubleClick += delegate { Home(); };
        }
    }
}
