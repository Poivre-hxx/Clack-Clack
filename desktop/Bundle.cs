using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Threading;
using System.Windows;

namespace DiDi {
    // The release EXE carries the web page, the WebView2 bindings, and their
    // notices. No installer, second executable, or network fetch at startup.
    internal static class Bundle {
        private static readonly string[] Files = {
            "Di~~.html", "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.Wpf.dll",
            "WebView2Loader.dll", "LICENSE.txt", "NOTICE.txt"
        };

        private static bool Matches(string file, byte[] expected) {
            if (!File.Exists(file)) return false;
            using (var sha = SHA256.Create())
            using (var input = File.OpenRead(file))
                return BitConverter.ToString(sha.ComputeHash(input)) == BitConverter.ToString(expected);
        }

        private static void Materialize(string folder, string name, Stream resource) {
            string target = Path.Combine(folder, name);
            byte[] digest;
            using (var sha = SHA256.Create()) digest = sha.ComputeHash(resource);
            for (int attempt = 0; ; attempt++) {
                string temporary = null;
                try {
                    // Recheck on retry in case another launch finished the same file.
                    if (Matches(target, digest)) return;
                    resource.Position = 0;
                    temporary = Path.Combine(folder, Path.GetRandomFileName());
                    using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write))
                        resource.CopyTo(output);
                    if (File.Exists(target)) File.Replace(temporary, target, null);
                    else File.Move(temporary, target);
                    return;
                } catch (IOException) {
                    if (attempt == 2) throw;
                } finally {
                    if (File.Exists(temporary)) BestEffort(() => File.Delete(temporary));
                }
                Thread.Sleep(120);
            }
        }

        private static void BestEffort(Action cleanup) {
            try { cleanup(); }
            catch (Exception ex) { CrashLog.Write("Bundle cleanup", ex); }
        }

        private static void CleanRuntime(string folder) {
            DirectoryInfo[] siblings;
            try { siblings = new DirectoryInfo(folder).Parent.GetDirectories(); }
            catch (Exception ex) { CrashLog.Write("List runtimes", ex); return; }
            foreach (var dir in siblings) {
                Guid id;
                if (!Guid.TryParseExact(dir.Name, "N", out id) || id == typeof(Bundle).Module.ModuleVersionId ||
                    (dir.Attributes & FileAttributes.ReparsePoint) != 0) continue;
                BestEffort(delegate {
                    // Check for locks first so a running build keeps all its files.
                    foreach (var file in dir.GetFiles())
                        using (file.Open(FileMode.Open, FileAccess.Read, FileShare.None)) { }
                    dir.Delete(true);
                });
            }
        }

        internal static string Prepare(bool test) {
            var assembly = typeof(Bundle).Assembly;
            string root = test ? Path.GetTempPath() :
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string folder = Path.Combine(root, "DiDi", test ? "TestRuntime" : "Runtime",
                assembly.ManifestModule.ModuleVersionId.ToString("N"));
            Directory.CreateDirectory(folder);
            foreach (string name in Files) {
                using (var file = assembly.GetManifestResourceStream(name)) {
                    if (file == null) throw new InvalidDataException("缺少内置文件 " + name);
                    Materialize(folder, name, file);
                }
            }
            var core = Assembly.LoadFrom(Path.Combine(folder, "Microsoft.Web.WebView2.Core.dll"));
            var wpf = Assembly.LoadFrom(Path.Combine(folder, "Microsoft.Web.WebView2.Wpf.dll"));
            AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs e) {
                if (e.Name == core.FullName) return core;
                if (e.Name == wpf.FullName) return wpf;
                return null;
            };
            return folder;
        }

        // Resolve the managed bindings before the JIT touches WebView2 types.
        [MethodImpl(MethodImplOptions.NoInlining)]
        private static int Run(string[] args, string folder) {
            // Only the instance holding the mutex may retire previous builds.
            return PetWindow.Run(args, folder, CleanRuntime);
        }

        [STAThread]
        public static int Main(string[] args) {
            bool test = Array.IndexOf(args, "--smoke-test") >= 0 || Array.IndexOf(args, "--capture-demo") >= 0;
            try {
                if (!test) CrashLog.Initialize();
                return Run(args, Prepare(test));
            } catch (Exception ex) {
                CrashLog.Write("Bundle", ex);
                if (!test) MessageBox.Show("无法打开 Di~~。\n" + ex.Message, "Di~~");
                else Console.Error.WriteLine(ex);
                return 7;
            }
        }
    }
}
