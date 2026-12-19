using System;
using System.Globalization;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using Drawing = System.Drawing;
using Forms = System.Windows.Forms;

namespace DiDi {
    // Offscreen demo driver. There is no screen capture, system input polling,
    // socket, or file command. Only the caller's scripted events are replayed.
    internal sealed partial class PetWindow {
        private readonly bool capturing;
        private TaskCompletionSource<string> frameResult;

        private Forms.ToolStripDropDown MenuAt(int parent) {
            if (parent == -1) return menu;
            if (parent != 0 && parent != 3) throw new ArgumentOutOfRangeException("parent");
            return ((Forms.ToolStripMenuItem)menu.Items[parent]).DropDown;
        }

        private string MenuImage(int parent, int selected) {
            var list=MenuAt(parent);
            list.PerformLayout();
            list.Size=list.GetPreferredSize(Drawing.Size.Empty);
            if (selected>=0) list.Items[selected].Select();
            using (var bitmap=new Drawing.Bitmap(list.Width,list.Height))
            using (var bytes=new MemoryStream()) {
                list.DrawToBitmap(bitmap, list.ClientRectangle);
                bitmap.Save(bytes,Drawing.Imaging.ImageFormat.Png);
                var rows=new StringBuilder();
                foreach (Forms.ToolStripItem item in list.Items) {
                    if (rows.Length>0) rows.Append(",");
                    rows.Append(item.Bounds.Y + item.Height/2);
                }
                return "menu "+rows+" "+Convert.ToBase64String(bytes.ToArray());
            }
        }

        private async void CaptureDemo() {
            var culture=CultureInfo.InvariantCulture;
            using (var output=new StreamWriter(Console.OpenStandardOutput(),new UTF8Encoding(false),65536))
            using (var reader=new StreamReader(Console.OpenStandardInput(),Encoding.UTF8)) {
                output.AutoFlush=true;
                output.WriteLine("ready");
                while (!closed) {
                    string line=await reader.ReadLineAsync();
                    if (line==null) { Close(); return; }
                    string[] command=line.Split(' ');
                    string response="ok";
                    switch (command[0]) {
                        case "frame":
                            frameResult=new TaskCompletionSource<string>();
                            Send(command.Length==2 && command[1]=="50"
                                ? "{\"op\":\"frame\",\"fps\":50}" : "{\"op\":\"frame\"}");
                            response=await frameResult.Task;
                            break;
                        case "key":
                            char letter=lettersItem.Checked && command.Length==2 && command[1].Length==1
                                ? command[1][0] : (char)0;
                            Send(Activity.KeyMessage(letter));
                            break;
                        case "move":
                            int x=int.Parse(command[1],culture), y=int.Parse(command[2],culture);
                            Send(string.Format(culture,"{{\"op\":\"move\",\"x\":{0},\"y\":{1},\"down\":{2}}}",
                                x/1000.0,y/1000.0,command[3]=="1"?"true":"false"));
                            break;
                        case "menu":
                            response=MenuImage(int.Parse(command[1],culture),int.Parse(command[2],culture));
                            break;
                        case "click":
                            var list=MenuAt(int.Parse(command[1],culture));
                            int target=int.Parse(command[2],culture);
                            if (list==menu && target==6) {
                                output.WriteLine("exit");
                                list.Items[target].PerformClick();
                                return;
                            }
                            list.Items[target].PerformClick();
                            response="ok "+Width.ToString(culture);
                            break;
                        default:
                            throw new InvalidDataException("Unknown demo action");
                    }
                    await output.WriteLineAsync(response);
                }
            }
        }
    }
}
