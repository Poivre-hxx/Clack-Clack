using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Windows;

namespace DiDi {
    // The release EXE carries the web page, the WebView2 bindings, and their
    // notices. No installer, second executable, or network fetch at startup.
    internal static class Bundle {
        private static readonly string[] Files = {
            "Di-Di.html", "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.Wpf.dll",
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
            if (Matches(target, digest)) return;
            resource.Position = 0;
            string temporary = Path.Combine(folder, Path.GetRandomFileName());
            try {
                using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write))
                    resource.CopyTo(output);
                if (File.Exists(target)) File.Replace(temporary, target, null);
                else File.Move(temporary, target);
            } catch (IOException) {
                // Two simultaneous starts may have prepared the same file.
                if (!Matches(target, digest)) throw;
            } finally {
                if (File.Exists(temporary)) File.Delete(temporary);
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
            return PetWindow.Run(args, folder);
        }

        [STAThread]
        public static int Main(string[] args) {
            bool test = Array.IndexOf(args, "--smoke-test") >= 0 || Array.IndexOf(args, "--capture-demo") >= 0;
            try {
                return Run(args, Prepare(test));
            } catch (Exception ex) {
                if (!test) MessageBox.Show("无法打开 Di Di。\n" + ex.Message, "Di Di");
                else Console.Error.WriteLine(ex);
                return 7;
            }
        }
    }
}
