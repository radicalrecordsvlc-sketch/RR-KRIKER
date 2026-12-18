using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using System.Diagnostics;
using System.Threading;
using Microsoft.Win32;
using System.Drawing;

[assembly: AssemblyTitle("Radical Kricker Setup")]
[assembly: AssemblyDescription("Radical Records VST3 installer")]
[assembly: AssemblyCompany("Radical Records")]
[assembly: AssemblyProduct("RADICAL KRICKER")]
[assembly: AssemblyVersion("0.1.15.0")]
[assembly: AssemblyFileVersion("0.1.15.0")]

internal static class Installer
{
    [STAThread]
    private static int Main(string[] args)
    {
#if QA
        bool selfTest = args.Length == 2 && args[0] == "--verify-payload";
        if (!selfTest) return 2;
#else
        bool selfTest = false;
#endif
        bool silent = false, wait = false, uninstall = false;
        foreach (string a in args)
        {
            string l = a.ToLowerInvariant();
            if (l == "--silent" || l == "/s" || l == "/silent") silent = true;
            else if (l == "--wait") wait = true;
            else if (l == "--uninstall") uninstall = true;
        }
        if (uninstall && !selfTest) return Uninstall(silent);
        string destination = selfTest ? Path.GetFullPath(args[1]) :
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonProgramFiles), "VST3");
        if (!selfTest && !silent && !Welcome(destination)) return 0;
        const string bundleName = "RADICAL KRICKER.vst3";
        string staging = Path.Combine(destination, "StingSetup-" + Guid.NewGuid().ToString("N"));
        string bundle = Path.Combine(destination, bundleName);
        string backupRoot = selfTest ? Path.Combine(destination, "_qa_backups") :
            Path.Combine(Path.GetDirectoryName(destination), "Radical Records VST3 Backups");
        string backup = Path.Combine(backupRoot, "StingPrevious-" + Guid.NewGuid().ToString("N"));
        string legacyBundle = Path.Combine(destination, "RADICAL STING.vst3");
        string legacyBackup = Path.Combine(backupRoot, "StingLegacy-" + Guid.NewGuid().ToString("N"));
        bool backedUp = false;
        bool legacyBackedUp = false;
        try
        {
            if (wait && !selfTest) WaitUntilUnlocked(bundle);
            Directory.CreateDirectory(staging);
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Sting.VST3.zip"))
            using (ZipArchive archive = new ZipArchive(stream, ZipArchiveMode.Read))
                archive.ExtractToDirectory(staging);
            string stagedBundle = Path.Combine(staging, bundleName);
            string binary = Path.Combine(stagedBundle, "Contents", "x86_64-win", bundleName);
            if (!File.Exists(binary) || !File.Exists(Path.Combine(stagedBundle, "Contents", "Resources", "moduleinfo.json")))
                throw new InvalidDataException("El paquete VST3 está incompleto.");
            if (Directory.Exists(bundle))
            {
                Directory.CreateDirectory(backupRoot);
                Directory.Move(bundle, backup);
                backedUp = true;
            }
            // Keep the old binary outside the normal VST3 scan folder, so the
            // host finds one class ID under its new filename rather than two copies.
            if (Directory.Exists(legacyBundle))
            {
                Directory.CreateDirectory(backupRoot);
                Directory.Move(legacyBundle, legacyBackup);
                legacyBackedUp = true;
            }
            Directory.Move(stagedBundle, bundle);
            // The new version is in place: the old program is replaced, so remove its leftovers (no stale copies, no clutter).
            if (!selfTest)
            {
                try { if (backedUp && Directory.Exists(backup)) Directory.Delete(backup, true); } catch (Exception) { }
                try { if (legacyBackedUp && Directory.Exists(legacyBackup)) Directory.Delete(legacyBackup, true); } catch (Exception) { }
                try { if (Directory.Exists(backupRoot) && Directory.GetFileSystemEntries(backupRoot).Length == 0) Directory.Delete(backupRoot); } catch (Exception) { }
            }
            if (!selfTest) RegisterInstall(bundle);
            if (!selfTest && !silent) MessageBox.Show("RADICAL KRICKER instalado en " + destination + "\n\nEn FL Studio: Options > Manage plugins. Activa Verify plugins y Rescan previously verified plugins, y pulsa Find installed plugins.\n\nLos nombres de canales ya guardados y de favoritos pueden conservar Sting: puedes renombrarlos en FL Studio.", "Radical Records Kricker", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 0;
        }
        catch (Exception ex)
        {
            if (backedUp && !Directory.Exists(bundle)) {
                try { Directory.Move(backup, bundle); } catch (IOException) { }
            }
            if (legacyBackedUp && !Directory.Exists(legacyBundle)) {
                try { Directory.Move(legacyBackup, legacyBundle); } catch (IOException) { }
            }
            if (selfTest) {
                try { File.WriteAllText(Path.Combine(destination, "setup-error.txt"), ex.ToString()); } catch (IOException) { }
            }
            else if (!silent) MessageBox.Show(ex.Message, "Instalación de Kricker", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
        finally
        {
            try { if (Directory.Exists(staging)) Directory.Delete(staging, true); } catch (UnauthorizedAccessException) { } catch (IOException) { }
        }
    }

    private const string Version = "0.1.15";
    private const string UninstallKey = @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\RadicalKricker";

    // A running DAW keeps the DLL locked: retry for up to 6 hours (used by auto-update).
    private static void WaitUntilUnlocked(string bundle)
    {
        string dll = Path.Combine(bundle, "Contents", "x86_64-win", "RADICAL KRICKER.vst3");
        for (int i = 0; i < 21600 && File.Exists(dll); i++)
        {
            try { using (File.Open(dll, FileMode.Open, FileAccess.ReadWrite, FileShare.None)) { return; } }
            catch (IOException) { Thread.Sleep(1000); }
        }
    }

    private static void RegisterInstall(string bundle)
    {
        try
        {
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "Radical Records", "Kricker");
            Directory.CreateDirectory(dir);
            string self = Path.Combine(dir, "Setup.exe");
            string me = Assembly.GetExecutingAssembly().Location;
            if (!string.Equals(me, self, StringComparison.OrdinalIgnoreCase)) File.Copy(me, self, true);
            using (RegistryKey k = Registry.LocalMachine.CreateSubKey(@"SOFTWARE\Radical Records\Kricker"))
            { k.SetValue("Version", Version); k.SetValue("InstallDir", bundle); }
            using (RegistryKey k = Registry.LocalMachine.CreateSubKey(UninstallKey))
            {
                k.SetValue("DisplayName", "RADICAL KRICKER");
                k.SetValue("DisplayVersion", Version);
                k.SetValue("Publisher", "Radical Records");
                k.SetValue("UninstallString", "\"" + self + "\" --uninstall");
                k.SetValue("QuietUninstallString", "\"" + self + "\" --uninstall --silent");
                k.SetValue("NoModify", 1); k.SetValue("NoRepair", 1);
            }
        }
        catch (Exception) { /* registration is best-effort; the plugin itself is installed */ }
    }

    private static int Uninstall(bool silent)
    {
        string bundle = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonProgramFiles), "VST3", "RADICAL KRICKER.vst3");
        try
        {
            if (Directory.Exists(bundle)) Directory.Delete(bundle, true);
            try { Registry.LocalMachine.DeleteSubKeyTree(@"SOFTWARE\Radical Records\Kricker", false); } catch (Exception) { }
            try { Registry.LocalMachine.DeleteSubKeyTree(UninstallKey, false); } catch (Exception) { }
            if (!silent) MessageBox.Show("RADICAL KRICKER desinstalado.", "Radical Records Kricker", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 0;
        }
        catch (Exception ex)
        {
            if (!silent) MessageBox.Show(ex.Message + "\n\nCierra el DAW e inténtalo de nuevo.", "Desinstalación de Kricker", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    private static bool Welcome(string destination)
    {
        Application.EnableVisualStyles();
        using (Form form = new Form())
        {
            form.Text = "Radical Records — KRICKER Setup";
            form.ClientSize = new Size(560, 365);
            form.FormBorderStyle = FormBorderStyle.FixedDialog;
            form.MaximizeBox = false;
            form.StartPosition = FormStartPosition.CenterScreen;
            form.BackColor = Color.FromArgb(43, 48, 61);
            form.ForeColor = Color.FromArgb(224, 232, 224);
            form.Font = new Font("Segoe UI", 10);
            Label brand = new Label { Text = "RADICAL RECORDS", Location = new Point(30, 25), AutoSize = true, ForeColor = Color.FromArgb(231, 173, 131), Font = new Font("Segoe UI", 11, FontStyle.Bold) };
            Label title = new Label { Text = "KRICKER", Location = new Point(25, 50), AutoSize = true, Font = new Font("Segoe UI", 34, FontStyle.Bold | FontStyle.Italic) };
            Label subtitle = new Label { Text = "SINTETIZADOR VST3  /  WINDOWS x64  /  v0.1.15", Location = new Point(31, 120), AutoSize = true, Font = new Font("Segoe UI", 9) };
            Label details = new Label { Text = "Cierra FL Studio antes de instalar.\n\nSe instalará el instrumento completo en:", Location = new Point(31, 158), Size = new Size(490, 65) };
            Label target = new Label { Text = destination, Location = new Point(31, 228), Size = new Size(495, 40), ForeColor = Color.FromArgb(186, 212, 160), Font = new Font("Consolas", 9) };
            Label note = new Label { Text = "Interfaz: requiere Microsoft Edge WebView2 Runtime.", Location = new Point(31, 278), AutoSize = true, Font = new Font("Segoe UI", 9) };
            Button install = new Button { Text = "Instalar VST3", DialogResult = DialogResult.OK, Location = new Point(360, 316), Size = new Size(167, 32), BackColor = Color.FromArgb(223, 170, 127), ForeColor = Color.FromArgb(30, 36, 45), FlatStyle = FlatStyle.Flat };
            Button cancel = new Button { Text = "Salir", DialogResult = DialogResult.Cancel, Location = new Point(251, 316), Size = new Size(97, 32), FlatStyle = FlatStyle.Flat };
            form.Controls.AddRange(new Control[] { brand, title, subtitle, details, target, note, install, cancel });
            form.AcceptButton = install;
            form.CancelButton = cancel;
            return form.ShowDialog() == DialogResult.OK;
        }
    }
}
