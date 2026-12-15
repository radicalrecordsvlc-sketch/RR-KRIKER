using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Windows.Forms;

// Small online installer: downloads the newest RADICAL KRICKER installer, checks its SHA-256, runs it.
internal static class Bootstrap
{
    private const string Manifest = "https://kricker-license.radicalrecordsvlc.workers.dev/latest.json";

    [STAThread]
    private static int Main(string[] args)
    {
        string tmp = Path.Combine(Path.GetTempPath(), "kricker-" + Guid.NewGuid().ToString("N"));
        try
        {
            ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; // TLS 1.2
            Directory.CreateDirectory(tmp);
            using (WebClient web = new WebClient())
            {
                string json = web.DownloadString(Manifest);
                Match m = Regex.Match(json, "\"windows-x64\"\\s*:\\s*\\{[^}]*?\"url\"\\s*:\\s*\"([^\"]+)\"[^}]*?\"sha256\"\\s*:\\s*\"([0-9a-fA-F]{64})\"");
                if (!m.Success) throw new InvalidDataException("No se pudo leer la última versión.");
                string url = m.Groups[1].Value;
                if (!url.StartsWith("https://")) throw new InvalidDataException("Dirección de descarga no válida.");
                string file = Path.Combine(tmp, "RADICAL-KRICKER-Setup.exe");
                web.DownloadFile(url, file);
                using (SHA256 sha = SHA256.Create())
                using (FileStream fs = File.OpenRead(file))
                {
                    string got = BitConverter.ToString(sha.ComputeHash(fs)).Replace("-", "").ToLowerInvariant();
                    if (got != m.Groups[2].Value.ToLowerInvariant()) throw new InvalidDataException("La descarga está dañada (suma SHA-256 distinta). Vuelve a intentarlo.");
                }
                Process p = Process.Start(new ProcessStartInfo(file, string.Join(" ", args)) { UseShellExecute = true });
                p.WaitForExit();
                return p.ExitCode;
            }
        }
        catch (Exception ex)
        {
            MessageBox.Show("No se pudo descargar la última versión de RADICAL KRICKER.\n\n" + ex.Message + "\n\nComprueba tu conexión a internet y vuelve a intentarlo.", "RADICAL KRICKER", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
        finally { try { Directory.Delete(tmp, true); } catch (Exception) { } }
    }
}
