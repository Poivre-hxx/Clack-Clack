using System;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Automation;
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
[assembly: System.Reflection.AssemblyDescription("键盘同步桌宠")]
[assembly: System.Reflection.AssemblyVersion("0.1.5.0")]

namespace DiDi {
    // Only the optional keycap display identifies letters. Other keys are
    // reduced to a single down/up signal for the animation.
    internal sealed class Activity {
        [StructLayout(LayoutKind.Sequential)]
        private struct LastInput {
            public uint size;
            public uint time;
        }
        [DllImport("user32.dll")]
        private static extern bool GetLastInputInfo(ref LastInput info);
        [DllImport("user32.dll")]
        private static extern short GetAsyncKeyState(int key);
        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        private bool initialized;
        private uint timestamp;
        private Drawing.Point position;
        private Forms.MouseButtons buttons;
        private int heldLetters;
        private int revision;
        private bool checkingFocus;

        public void Reset() { initialized = false; heldLetters=0; ++revision; }

        internal static string KeyMessage(char letter) {
            if (letter<'A' || letter>'Z') return "{\"op\":\"key\"}";
            return "{\"op\":\"key\",\"code\":\"Key"+letter+"\"}";
        }
        private static bool Down(int key) { return GetAsyncKeyState(key)<0; }

        private static bool AnyDown(int first,int last) {
            for(int key=first;key<=last;key++) if(Down(key)) return true;
            return false;
        }

        // GetLastInputInfo also changes on release and wheel events. Test
        // for a held key only on a fresh input sample, never on idle frames.
        private static bool TypingKeyDown(bool includeLetters) {
            return (includeLetters && AnyDown('A','Z')) || Down(0x20) || Down(8) || Down(9) ||
                Down(13) || Down(27) || AnyDown(0x21,0x28) || AnyDown(0x2D,0x39) ||
                AnyDown(0x60,0x7B) || AnyDown(0xBA,0xC0) || AnyDown(0xDB,0xDF) || Down(0xE2);
        }

        // Check only the accessibility password flag. A slow or inaccessible
        // foreground application must not block the animation or reveal a key.
        private static bool AllowsLetter() {
            try {
                var control=AutomationElement.FocusedElement;
                if (control==null) return false;
                var flag=control.GetCurrentPropertyValue(AutomationElement.IsPasswordProperty,true);
                return flag is bool && !(bool)flag;
            } catch (Exception) { return false; }
        }

        public async void Tick(bool showLetters, Action<string> send) {
            string message=Sample();
            if(message==null) return;
            int ticket=++revision;
            if(message!=KeyMessage((char)0)) { send(message); return; }
            int held=0;
            if(showLetters) for(int i=0;i<26;i++) if(Down('A'+i)) held|=1<<i;
            int pressed=held & ~heldLetters, released=heldLetters & ~held;
            heldLetters=held;
            if(held==0 && !TypingKeyDown(!showLetters)) {
                send("{\"op\":\"release\"}");
                return;
            }
            if (pressed==0 && released!=0) return;
            if (pressed==0 || checkingFocus || Down(0x11) || Down(0x12) || Down(0x5B) || Down(0x5C)) {
                send(message);return;
            }
            int index=0;
            while((pressed & (1<<index))==0) index++;
            char letter=(char)('A'+index);
            bool right="QWERTASDFGZXCVB".IndexOf(letter)<0;
            // Start the gesture now. A late focus check may add a label to
            // this tap, but must never replay it or interrupt mouse input.
            send(right ? "{\"op\":\"key\",\"right\":true}" : "{\"op\":\"key\",\"right\":false}");
            IntPtr foreground=GetForegroundWindow();
            checkingFocus=true;
            int start=Environment.TickCount;
            bool allowed=await Task.Run((Func<bool>)AllowsLetter);
            checkingFocus=false;
            if(ticket==revision && allowed && (uint)(Environment.TickCount-start)<45 &&
               foreground==GetForegroundWindow())
                send("{\"op\":\"letter\",\"code\":\"Key"+letter+"\"}");
        }

        private string Sample() {
            LastInput info = new LastInput { size = (uint)Marshal.SizeOf(typeof(LastInput)) };
            if (!GetLastInputInfo(ref info)) return null;
            Drawing.Point current = Forms.Cursor.Position;
            Forms.MouseButtons held = Forms.Control.MouseButtons;
            bool moved = current != position;
            bool clicked = held != buttons;
            bool changed = info.time != timestamp;
            position = current;
            timestamp = info.time;
            buttons = held;
            if (!initialized) { initialized = true; return null; }
            if (moved || clicked) {
                Drawing.Rectangle monitor = Forms.Screen.FromPoint(current).Bounds;
                double x = 2.0 * (current.X - monitor.Left) / Math.Max(1,monitor.Width-1) - 1.0;
                double y = 2.0 * (current.Y - monitor.Top) / Math.Max(1,monitor.Height-1) - 1.0;
                return string.Format(CultureInfo.InvariantCulture,
                    "{{\"op\":\"move\",\"x\":{0:F4},\"y\":{1:F4},\"down\":{2}}}",
                    x,y,clicked && held != Forms.MouseButtons.None ? "true" : "false");
            }
            return changed ? "{\"op\":\"key\"}" : null;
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
        private Forms.ToolStripMenuItem soundItem;
        private bool ready, closed;

        [STAThread]
        public static int Main(string[] args) {
            return Run(args, AppDomain.CurrentDomain.BaseDirectory);
        }

        internal static int Run(string[] args, string folder) {
            bool capture = Array.IndexOf(args,"--capture-demo")>=0;
            bool test = capture || Array.IndexOf(args,"--smoke-test")>=0;
            CoreWebView2Environment.SetLoaderDllFolderPath(folder);
            var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
            app.DispatcherUnhandledException += delegate(object sender, DispatcherUnhandledExceptionEventArgs e) {
                e.Handled = true;
                if (!test) MessageBox.Show(e.Exception.Message,"Di~~");
                else Console.Error.WriteLine(e.Exception);
                app.Shutdown(4);
            };
            return app.Run(new PetWindow(test, folder, capture));
        }

        public PetWindow(bool smoke, string folder, bool capture) {
            test=smoke;
            capturing=capture;
            Title="Di~~";
            page = new Uri(Path.Combine(folder,"Di~~.html"));
            profile=Path.Combine(test ? Path.GetTempPath() : Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "DiDi",test ? "TestWebView" : "WebView");
            WindowStyle=WindowStyle.None;
            ResizeMode=ResizeMode.NoResize;
            AllowsTransparency=true;
            Background=System.Windows.Media.Brushes.Transparent;
            ShowActivated=false;
            ShowInTaskbar=false;
            Topmost=!test;
            WindowStartupLocation=WindowStartupLocation.Manual;
            SetWidth(496);
            Home();
            if (test) { Left=-32000; Top=-32000; Opacity=0; }
            view.DefaultBackgroundColor=Drawing.Color.Transparent;
            view.Focusable=false;
            view.AllowDrop=false;
            Content=view;
            ticker.Interval=TimeSpan.FromMilliseconds(16);
            ticker.Tick+=delegate {
                if (!ready || pauseItem.Checked || menu.Visible) return;
                input.Tick(lettersItem.Checked,Send);
            };
            timeout.Interval=TimeSpan.FromSeconds(25);
            timeout.Tick+=delegate { Fail("内置页面未能载入。",2); };
            Loaded+=Open;
            Closed+=delegate {
                closed=true;
                input.Reset();
                ticker.Stop();
                timeout.Stop();
                if (tray!=null) {
                    var icon=tray.Icon;
                    tray.Visible=false;
                    tray.Dispose();
                    if (icon!=null) icon.Dispose();
                }
                if (menu!=null) menu.Dispose();
                view.Dispose();
            };
        }

        private void SetWidth(double size) {
            Width=size;
            Height=9*size/16;
        }
        private void Home() {
            Rect area=SystemParameters.WorkArea;
            Left=Math.Max(area.Left,area.Right-Width);
            Top=Math.Max(area.Top,area.Bottom-Height);
        }
        private void Send(string json) {
            if (!closed && ready) view.CoreWebView2.PostWebMessageAsJson(json);
        }
        private void Fail(string reason,int code) {
            if (closed) return;
            timeout.Stop();
            if (!test) MessageBox.Show(reason,"Di~~");
            else Console.Error.WriteLine(reason);
            Application.Current.Shutdown(code);
        }

        private async void Open(object sender,RoutedEventArgs e) {
            timeout.Start();
            try {
                if (!File.Exists(page.LocalPath)) { Fail("请把 Di~~.html 和桌宠程序放在同一目录。",3); return; }
                var options=new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var env=await CoreWebView2Environment.CreateAsync(null,profile,options);
                if (closed) return;
                await view.EnsureCoreWebView2Async(env);
                if (closed) return;
                var core=view.CoreWebView2;
                core.Settings.AreDevToolsEnabled=false;
                core.Settings.AreDefaultContextMenusEnabled=false;
                core.Settings.AreBrowserAcceleratorKeysEnabled=false;
                core.Settings.IsZoomControlEnabled=false;
                core.Settings.IsStatusBarEnabled=false;
                core.Settings.IsWebMessageEnabled=true;
                core.NavigationStarting+=delegate(object s, CoreWebView2NavigationStartingEventArgs nav) {
                    if (new Uri(nav.Uri)!=page) nav.Cancel=true;
                };
                core.NewWindowRequested+=delegate(object s, CoreWebView2NewWindowRequestedEventArgs args) { args.Handled=true; };
                core.WebMessageReceived+=Receive;
                await core.AddScriptToExecuteOnDocumentCreatedAsync("window.diDiDesktop = true;" +
                    (capturing ? "window.diDiCapture = true;" : ""));
                core.Navigate(page.AbsoluteUri);
            } catch (Exception ex) {
                Fail("无法启动桌宠，请检查 Microsoft Edge WebView2 运行时。\n"+ex.Message,5);
            }
        }

        private void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs args) {
            if (closed || new Uri(args.Source)!=page) return;
            string message=args.TryGetWebMessageAsString();
            if (message=="ready" && !ready) {
                ready=true;
                if (capturing) {
                    timeout.Stop();
                    BuildTray();
                    CaptureDemo();
                    return;
                }
                if (test) {
                    using (var icon=LoadTrayIcon()) {
                        if (icon==null || icon.Size!=Forms.SystemInformation.SmallIconSize) {
                            Fail("托盘图标尺寸不正确。",7);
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
            } else if (message=="error") {
                Fail("动画资源未能载入。",6);
            } else if (test && message=="tested") {
                timeout.Stop();
                Application.Current.Shutdown(0);
            } else if (!test && message=="menu" && menu!=null) {
                menu.Show(Forms.Cursor.Position);
            } else if (!test && message=="drag") {
                Dispatcher.BeginInvoke(new Action(delegate {
                    if (!closed && Mouse.LeftButton==MouseButtonState.Pressed) DragMove();
                    input.Reset();
                }));
            }
        }

        // Request the native small icon directly so Explorer gets the
        // pixel-fitted eyelids and smile for the current Windows scale.
        [DllImport("shell32.dll", CharSet=CharSet.Unicode)]
        private static extern uint ExtractIconEx(string file, int index, IntPtr large, out IntPtr small, uint count);

        [DllImport("user32.dll")]
        private static extern bool DestroyIcon(IntPtr icon);

        private static Drawing.Icon LoadTrayIcon() {
            string file=Forms.Application.ExecutablePath;
            IntPtr small;
            if (ExtractIconEx(file,0,IntPtr.Zero,out small,1)!=1 || small==IntPtr.Zero)
                return Drawing.Icon.ExtractAssociatedIcon(file);
            try {
                using (var icon=Drawing.Icon.FromHandle(small)) return (Drawing.Icon)icon.Clone();
            } finally { DestroyIcon(small); }
        }

        private void AddStartupItem() {
            const string runKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
            const string name="Di~~";
            string command="\""+Forms.Application.ExecutablePath+"\"";
            var item=new Forms.ToolStripMenuItem("开机启动");
            menu.Items.Add(item);
            menu.Opening+=delegate {
                try {
                    using (var key=Registry.CurrentUser.OpenSubKey(runKey)) {
                        item.Checked=key!=null && string.Equals(key.GetValue(name) as string,
                            command,StringComparison.OrdinalIgnoreCase);
                    }
                    item.Enabled=true;
                    item.ToolTipText="";
                } catch (Exception ex) {
                    item.Checked=false;
                    item.Enabled=false;
                    item.ToolTipText="无法读取开机启动设置。\n"+ex.Message;
                }
            };
            item.Click+=delegate {
                bool enable=!item.Checked;
                if (enable && MessageBox.Show(this,"要在每次登录 Windows 时自动启动 Di~~ 吗？",
                    "Di~~ · 开机启动",MessageBoxButton.OKCancel,MessageBoxImage.Question,
                    MessageBoxResult.Cancel)!=MessageBoxResult.OK) return;
                try {
                    using (var key=Registry.CurrentUser.CreateSubKey(runKey)) {
                        if (enable) key.SetValue(name,command,RegistryValueKind.String);
                        else key.DeleteValue(name,false);
                    }
                    item.Checked=enable;
                } catch (Exception ex) {
                    MessageBox.Show(this,"无法更改开机启动设置。\n"+ex.Message,"Di~~",
                        MessageBoxButton.OK,MessageBoxImage.Warning);
                }
            };
        }

        private void BuildTray() {
            menu=new Forms.ContextMenuStrip();
            var animals=new Forms.ToolStripMenuItem("切换角色");
            string[] names={"边牧","德牧","西高地","好运兔","博美"};
            for (int i=0;i<names.Length;i++) {
                int id=i;
                var entry=new Forms.ToolStripMenuItem(names[i]) { Checked=names[i]=="博美" };
                entry.Click+=delegate {
                    foreach(Forms.ToolStripMenuItem other in animals.DropDownItems) other.Checked=other==entry;
                    if (pauseItem.Checked) pauseItem.PerformClick();
                    input.Reset();
                    Send("{\"op\":\"choose\",\"id\":"+id+"}");
                };
                animals.DropDownItems.Add(entry);
            }
            menu.Items.Add(animals);
            pauseItem=new Forms.ToolStripMenuItem("暂停同步") { CheckOnClick=true };
            pauseItem.Click+=delegate {
                input.Reset();
                pauseItem.Text=pauseItem.Checked?"继续同步":"暂停同步";
                Send(pauseItem.Checked?"{\"op\":\"pause\",\"value\":true}":"{\"op\":\"pause\",\"value\":false}");
            };
            menu.Items.Add(pauseItem);
            lettersItem=new Forms.ToolStripMenuItem("显示按键字母") { CheckOnClick=true, Checked=true };
            lettersItem.ToolTipText="默认显示 A–Z 键位。输入隐私信息或共享屏幕前请关闭。";
            lettersItem.Click+=delegate {
                input.Reset();
                if (!lettersItem.Checked) Send("{\"op\":\"hideLetters\"}");
            };
            menu.Items.Add(lettersItem);
            soundItem=new Forms.ToolStripMenuItem("换班音效") { CheckOnClick=true, Checked=true };
            soundItem.Click+=delegate {
                input.Reset();
                Send(soundItem.Checked?"{\"op\":\"mute\",\"value\":false}":"{\"op\":\"mute\",\"value\":true}");
            };
            menu.Items.Add(soundItem);
            var zoom=new Forms.ToolStripMenuItem("显示大小");
            foreach(int size in new int[]{352,496,640,800}) {
                int requested=size;
                var entry=new Forms.ToolStripMenuItem(size+" px") { Checked=Width==size };
                entry.Click+=delegate {
                    foreach(Forms.ToolStripMenuItem other in zoom.DropDownItems) other.Checked=other==entry;
                    Left+=(Width-requested)/2;
                    Top+=Height-requested*9.0/16;
                    SetWidth(requested);
                };
                zoom.DropDownItems.Add(entry);
            }
            menu.Items.Add(zoom);
            menu.Items.Add("回到右下角",null,delegate { Home(); });
            menu.Items.Add(new Forms.ToolStripSeparator());
            // Scripted demo clicks must never change Windows startup settings.
            if (!capturing) AddStartupItem();
            menu.Items.Add("退出 Di~~",null,delegate { Close(); });
            menu.Opening+=delegate { input.Reset(); };
            menu.Closed+=delegate { input.Reset(); };
            if (capturing) return;
            tray=new Forms.NotifyIcon {
                Text="Di~~", ContextMenuStrip=menu,
                Icon=LoadTrayIcon(),
                Visible=true
            };
            tray.DoubleClick+=delegate { Home(); };
        }
    }
}
