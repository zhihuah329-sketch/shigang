using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: System.Reflection.AssemblyTitle("拾岗 安装程序")]
[assembly: System.Reflection.AssemblyProduct("拾岗 Shigang")]
[assembly: System.Reflection.AssemblyVersion("1.5.2.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.5.2.0")]

class SetupForm : Form {
 const string AppName = "拾岗";
 const string AppVersion = "1.5.2";
 const string RegUninstall = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Shigang";
 TextBox pathBox;
 CheckBox cbDesktop, cbStartMenu, cbLaunch;
 Button btnInstall, btnBrowse, btnCancel;
 Label statusLabel, webViewLabel;

 [DllImport("dwmapi.dll")]
 static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

 [STAThread]
 static void Main(string[] args) {
  Application.EnableVisualStyles();
  Application.SetCompatibleTextRenderingDefault(false);
  if (args.Length >= 2 && args[0] == "--silent-test") {
   try {
    ExtractPayload(args[1]);
    Console.WriteLine("SETUP_TEST_OK " + args[1]);
    Environment.ExitCode = 0;
   } catch (Exception ex) {
    Console.Error.WriteLine("SETUP_TEST_FAIL " + ex.Message);
    Environment.ExitCode = 1;
   }
   return;
  }
  if (args.Length >= 1 && args[0] == "--uninstall") {
   RunUninstall();
   return;
  }
  Application.Run(new SetupForm());
 }

 static bool HasWebView2() {
  string[] keys = {
   @"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
   @"SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
  };
  foreach (var root in new[] { Registry.LocalMachine, Registry.CurrentUser }) {
   foreach (var k in keys) {
    using (var sub = root.OpenSubKey(k)) {
     if (sub != null && !String.IsNullOrWhiteSpace(sub.GetValue("pv") as string)) return true;
    }
   }
  }
  return false;
 }

 static void ExtractPayload(string targetDir) {
  Directory.CreateDirectory(targetDir);
  using (var stream = typeof(SetupForm).Assembly.GetManifestResourceStream("payload.zip")) {
   if (stream == null) throw new InvalidOperationException("安装包数据缺失");
   using (var zip = new ZipArchive(stream, ZipArchiveMode.Read)) {
    string fullRoot = Path.GetFullPath(targetDir).TrimEnd('\\') + "\\";
    foreach (var entry in zip.Entries) {
     if (String.IsNullOrEmpty(entry.Name)) continue;
     string dest = Path.GetFullPath(Path.Combine(targetDir, entry.FullName));
     if (!dest.StartsWith(fullRoot, StringComparison.OrdinalIgnoreCase)) throw new InvalidOperationException("非法路径");
     Directory.CreateDirectory(Path.GetDirectoryName(dest));
     entry.ExtractToFile(dest, true);
    }
   }
  }
 }

 static void CreateShortcut(string shortcutPath, string targetExe, string workDir, string description) {
  Directory.CreateDirectory(Path.GetDirectoryName(shortcutPath));
  var shellType = Type.GetTypeFromProgID("WScript.Shell");
  if (shellType == null) return;
  dynamic shell = Activator.CreateInstance(shellType);
  dynamic sc = shell.CreateShortcut(shortcutPath);
  sc.TargetPath = targetExe;
  sc.WorkingDirectory = workDir;
  sc.IconLocation = targetExe + ",0";
  sc.Description = description;
  sc.Save();
 }

 static void RunUninstall() {
  string dir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
  if (MessageBox.Show("确定要卸载「拾岗」吗？\n安装目录：" + dir, "卸载拾岗", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
  foreach (var p in Process.GetProcessesByName("Shigang")) {
   try {
    if (String.Equals(Path.GetDirectoryName(p.MainModule.FileName), dir, StringComparison.OrdinalIgnoreCase)) {
     MessageBox.Show("请先关闭正在运行的「拾岗」再卸载。", "无法卸载", MessageBoxButtons.OK, MessageBoxIcon.Warning);
     return;
    }
   } catch { }
  }
  bool wipeData = MessageBox.Show("是否同时删除本机个人数据（岗位库、个人经历、沟通记录）？\n选择「否」将保留个人记录以便以后重装恢复。", "保留个人数据？", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes;
  try {
   string desktopLnk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk");
   if (File.Exists(desktopLnk)) File.Delete(desktopLnk);
   string startDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), AppName);
   if (Directory.Exists(startDir)) Directory.Delete(startDir, true);
   Registry.CurrentUser.DeleteSubKeyTree(RegUninstall, false);
   if (wipeData) {
    string dataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ShigangStudio");
    if (Directory.Exists(dataDir)) Directory.Delete(dataDir, true);
   }
   Process.Start(new ProcessStartInfo {
    FileName = "cmd.exe",
    Arguments = "/c ping -n 2 127.0.0.1 >nul & rmdir /s /q \"" + dir + "\"",
    WindowStyle = ProcessWindowStyle.Hidden,
    CreateNoWindow = true
   });
   MessageBox.Show("拾岗已卸载完成。", "卸载完成", MessageBoxButtons.OK, MessageBoxIcon.Information);
  } catch (Exception ex) {
   MessageBox.Show("卸载过程中出现错误：\n" + ex.Message, "卸载失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
  }
 }

 public SetupForm() {
  Text = AppName + " v" + AppVersion + " 安装向导";
  ClientSize = new Size(540, 420);
  FormBorderStyle = FormBorderStyle.FixedDialog;
  MaximizeBox = false;
  StartPosition = FormStartPosition.CenterScreen;
  BackColor = Color.FromArgb(245, 248, 250);
  Font = new Font("Microsoft YaHei UI", 9.5f);
  Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  HandleCreated += (s, e) => {
   try {
    int dark = 1, cap = 0x002E230F, txt = 0x00F5F1E7;
    DwmSetWindowAttribute(Handle, 20, ref dark, 4);
    DwmSetWindowAttribute(Handle, 35, ref cap, 4);
    DwmSetWindowAttribute(Handle, 36, ref txt, 4);
   } catch { }
  };

  var header = new Panel { Dock = DockStyle.Top, Height = 92, BackColor = Color.FromArgb(15, 35, 46), Padding = new Padding(22, 16, 22, 14) };
  var title = new Label { Text = "安装 " + AppName + "  v" + AppVersion, ForeColor = Color.White, Font = new Font("Microsoft YaHei UI", 15f, FontStyle.Bold), AutoSize = true, Location = new Point(22, 16) };
  var sub = new Label { Text = "开源桌面求职工作台 · 纯净安装包 · 个人数据仅保存在你的本机", ForeColor = Color.FromArgb(157, 232, 206), Font = new Font("Microsoft YaHei UI", 9f), AutoSize = true, Location = new Point(24, 52) };
  header.Controls.Add(title);
  header.Controls.Add(sub);
  Controls.Add(header);

  var card = new Panel { Location = new Point(22, 108), Size = new Size(496, 246), BackColor = Color.White, Padding = new Padding(16) };
  card.Paint += (s, e) => ControlPaint.DrawBorder(e.Graphics, card.ClientRectangle, Color.FromArgb(220, 229, 234), ButtonBorderStyle.Solid);

  var lblPath = new Label { Text = "安装位置（当前用户目录，无需管理员权限）", ForeColor = Color.FromArgb(47, 71, 85), Font = new Font("Microsoft YaHei UI", 9f, FontStyle.Bold), AutoSize = true, Location = new Point(16, 16) };
  string defaultDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Shigang");
  pathBox = new TextBox { Text = defaultDir, Location = new Point(16, 40), Size = new Size(378, 28) };
  btnBrowse = new Button { Text = "浏览…", Location = new Point(402, 39), Size = new Size(76, 28), FlatStyle = FlatStyle.System };
  btnBrowse.Click += (s, e) => {
   using (var dlg = new FolderBrowserDialog { Description = "选择拾岗安装目录", SelectedPath = pathBox.Text }) {
    if (dlg.ShowDialog(this) == DialogResult.OK) pathBox.Text = dlg.SelectedPath;
   }
  };

  cbDesktop = new CheckBox { Text = "创建桌面快捷方式", Checked = true, AutoSize = true, Location = new Point(18, 82) };
  cbStartMenu = new CheckBox { Text = "创建开始菜单快捷方式", Checked = true, AutoSize = true, Location = new Point(18, 108) };
  cbLaunch = new CheckBox { Text = "安装完成后立即启动拾岗", Checked = true, AutoSize = true, Location = new Point(18, 134) };

  bool wvOk = HasWebView2();
  webViewLabel = new Label {
   Text = wvOk ? "✓ 已检测到 Microsoft Edge WebView2 运行时" : "⚠ 未检测到 Edge WebView2 运行时，安装后可能需下载运行时",
   ForeColor = wvOk ? Color.FromArgb(5, 122, 85) : Color.FromArgb(180, 83, 9),
   AutoSize = true,
   Location = new Point(18, 168)
  };
  var notice = new Label {
   Text = "MIT 开源协议 · 第三方工具，请遵守招聘平台规则，不自动发送附件简历。",
   ForeColor = Color.FromArgb(92, 116, 130),
   Font = new Font("Microsoft YaHei UI", 8.5f),
   AutoSize = true,
   Location = new Point(18, 198)
  };
  statusLabel = new Label { Text = "", ForeColor = Color.FromArgb(0, 109, 99), AutoSize = true, Location = new Point(18, 220) };

  card.Controls.AddRange(new Control[] { lblPath, pathBox, btnBrowse, cbDesktop, cbStartMenu, cbLaunch, webViewLabel, notice, statusLabel });
  Controls.Add(card);

  btnInstall = new Button { Text = "立即安装", Location = new Point(316, 368), Size = new Size(108, 34), BackColor = Color.FromArgb(0, 109, 99), ForeColor = Color.White, FlatStyle = FlatStyle.Flat, Font = new Font("Microsoft YaHei UI", 9.5f, FontStyle.Bold), Cursor = Cursors.Hand };
  btnInstall.FlatAppearance.BorderSize = 0;
  btnInstall.Click += OnInstall;

  btnCancel = new Button { Text = "取消", Location = new Point(432, 368), Size = new Size(86, 34), FlatStyle = FlatStyle.System };
  btnCancel.Click += (s, e) => Close();

  Controls.Add(btnInstall);
  Controls.Add(btnCancel);
 }

 void OnInstall(object sender, EventArgs e) {
  string targetDir = pathBox.Text.Trim();
  if (String.IsNullOrWhiteSpace(targetDir)) { MessageBox.Show("请选择有效的安装目录。"); return; }
  foreach (var p in Process.GetProcessesByName("Shigang")) {
   try {
    if (String.Equals(Path.GetDirectoryName(p.MainModule.FileName), targetDir.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) {
     MessageBox.Show("检测到目标目录的「拾岗」正在运行，请先关闭后再安装。", "请先关闭程序", MessageBoxButtons.OK, MessageBoxIcon.Warning);
     return;
    }
   } catch { }
  }
  btnInstall.Enabled = btnBrowse.Enabled = false;
  statusLabel.Text = "正在解压安装文件…";
  Application.DoEvents();
  try {
   ExtractPayload(targetDir);
   string mainExe = Path.Combine(targetDir, "Shigang.exe");
   string uninstExe = Path.Combine(targetDir, "Uninstall.exe");
   if (!String.Equals(Path.GetFullPath(Application.ExecutablePath), Path.GetFullPath(uninstExe), StringComparison.OrdinalIgnoreCase)) {
    File.Copy(Application.ExecutablePath, uninstExe, true);
   }
   if (cbDesktop.Checked) {
    CreateShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk"), mainExe, targetDir, "拾岗桌面求职工作台");
   }
   if (cbStartMenu.Checked) {
    string startDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), AppName);
    CreateShortcut(Path.Combine(startDir, AppName + ".lnk"), mainExe, targetDir, "拾岗桌面求职工作台");
    CreateShortcut(Path.Combine(startDir, "卸载 " + AppName + ".lnk"), uninstExe, targetDir, "卸载拾岗");
   }
   using (var key = Registry.CurrentUser.CreateSubKey(RegUninstall)) {
    if (key != null) {
     key.SetValue("DisplayName", AppName + " (Shigang)");
     key.SetValue("DisplayVersion", AppVersion);
     key.SetValue("Publisher", "Shigang Open Source");
     key.SetValue("InstallLocation", targetDir);
     key.SetValue("DisplayIcon", mainExe + ",0");
     key.SetValue("UninstallString", "\"" + uninstExe + "\" --uninstall");
     key.SetValue("NoModify", 1, RegistryValueKind.DWord);
     key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
    }
   }
   statusLabel.Text = "安装完成！";
   if (cbLaunch.Checked && File.Exists(mainExe)) {
    Process.Start(new ProcessStartInfo { FileName = mainExe, WorkingDirectory = targetDir });
   } else {
    MessageBox.Show("拾岗 v" + AppVersion + " 已安装到：\n" + targetDir, "安装完成", MessageBoxButtons.OK, MessageBoxIcon.Information);
   }
   Close();
  } catch (Exception ex) {
   btnInstall.Enabled = btnBrowse.Enabled = true;
   statusLabel.Text = "安装失败";
   MessageBox.Show("安装失败：\n" + ex.Message, "错误", MessageBoxButtons.OK, MessageBoxIcon.Error);
  }
 }
}
