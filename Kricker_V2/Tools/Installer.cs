using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using System.Drawing;

[assembly: AssemblyTitle("Radical Kricker 2 Setup")]
[assembly: AssemblyDescription("Radical Records VST3 installer")]
[assembly: AssemblyCompany("Radical Records")]
[assembly: AssemblyProduct("RADICAL KRICKER 2")]
[assembly: AssemblyVersion("2.3.0.0")]
[assembly: AssemblyFileVersion("2.3.0.0")]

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
        string destination = selfTest ? Path.GetFullPath(args[1]) :
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonProgramFiles), "VST3");
        if (!selfTest && !Welcome(destination)) return 0;
        string[] bundleNames = { "RADICAL KRICKER 2.vst3", "RADICAL KRICKER FX.vst3" };
        string staging = Path.Combine(destination, "Kricker2Setup-" + Guid.NewGuid().ToString("N"));
        string backupRoot = selfTest ? Path.Combine(destination, "_qa_backups") :
            Path.Combine(Path.GetDirectoryName(destination), "Radical Records VST3 Backups");
        string backup = Path.Combine(backupRoot, "Kricker2Previous-" + Guid.NewGuid().ToString("N"));
        bool[] backedUp = new bool[bundleNames.Length];
        bool[] installed = new bool[bundleNames.Length];
        try
        {
            Directory.CreateDirectory(staging);
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Kricker2.VST3.zip"))
            using (ZipArchive archive = new ZipArchive(stream, ZipArchiveMode.Read))
                archive.ExtractToDirectory(staging);
            foreach (string name in bundleNames)
            {
                string stagedBundle = Path.Combine(staging, name);
                if (!File.Exists(Path.Combine(stagedBundle, "Contents", "x86_64-win", name)) ||
                    !File.Exists(Path.Combine(stagedBundle, "Contents", "Resources", "moduleinfo.json")))
                    throw new InvalidDataException("Paquete VST3 incompleto: " + name);
                if (File.Exists(Path.Combine(destination, name)))
                    throw new IOException("Hay un archivo que impide instalar: " + name);
            }
            for (int i = 0; i < bundleNames.Length; ++i)
            {
                string name = bundleNames[i];
                string bundle = Path.Combine(destination, name);
                if (Directory.Exists(bundle))
                {
                    Directory.CreateDirectory(backup);
                    Directory.Move(bundle, Path.Combine(backup, name));
                    backedUp[i] = true;
                }
                Directory.Move(Path.Combine(staging, name), bundle);
                installed[i] = true;
            }
            if (!selfTest) MessageBox.Show("KRICKER 2 y KRICKER FX instalados en " + destination + "\n\nEn FL Studio: Options > Manage plugins > Find installed plugins.", "Radical Records Kricker", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 0;
        }
        catch (Exception ex)
        {
            string recovery = "";
            for (int i = bundleNames.Length - 1; i >= 0; --i)
            {
                string name = bundleNames[i];
                string bundle = Path.Combine(destination, name);
                try
                {
                    if (installed[i]) Directory.Move(bundle, Path.Combine(staging, name));
                    if (backedUp[i]) Directory.Move(Path.Combine(backup, name), bundle);
                }
                catch (IOException rollbackError)
                {
                    recovery += "\n" + name + ": " + rollbackError.Message + " · respaldo: " + backup;
                }
            }
            if (selfTest) {
                try { File.WriteAllText(Path.Combine(destination, "setup-error.txt"), ex + recovery); } catch (IOException) { }
            }
            else MessageBox.Show(ex.Message + recovery, "Instalación de Kricker", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
        finally
        {
            try { if (Directory.Exists(staging)) Directory.Delete(staging, true); } catch (UnauthorizedAccessException) { } catch (IOException) { }
        }
    }

    private static bool Welcome(string destination)
    {
        Application.EnableVisualStyles();
        using (Form form = new Form())
        {
            form.Text = "Radical Records — KRICKER 2 Setup";
            form.ClientSize = new Size(560, 365);
            form.FormBorderStyle = FormBorderStyle.FixedDialog;
            form.MaximizeBox = false;
            form.StartPosition = FormStartPosition.CenterScreen;
            form.BackColor = Color.FromArgb(43, 48, 61);
            form.ForeColor = Color.FromArgb(224, 232, 224);
            form.Font = new Font("Segoe UI", 10);
            Label brand = new Label { Text = "RADICAL RECORDS", Location = new Point(30, 25), AutoSize = true, ForeColor = Color.FromArgb(231, 173, 131), Font = new Font("Segoe UI", 11, FontStyle.Bold) };
            Label title = new Label { Text = "KRICKER 2", Location = new Point(25, 50), AutoSize = true, Font = new Font("Segoe UI", 34, FontStyle.Bold | FontStyle.Italic) };
            Label subtitle = new Label { Text = "SINTETIZADOR + FX VST3  /  WINDOWS x64  /  v2.3.0", Location = new Point(31, 120), AutoSize = true, Font = new Font("Segoe UI", 9) };
            Label details = new Label { Text = "Cierra FL Studio antes de instalar. Kricker 1 se conserva.\n\nSe instalarán KRICKER 2 y KRICKER FX en:", Location = new Point(31, 158), Size = new Size(490, 65) };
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
