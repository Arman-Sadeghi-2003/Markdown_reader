using Microsoft.Win32;
using System.IO;

namespace MarkdownReader;

/// <summary>
/// Registers / unregisters the .md file association so double-clicking
/// a .md file in Windows Explorer opens this application.
///
/// Call FileAssociation.Register() once (e.g. on first launch or from an installer).
/// </summary>
public static class FileAssociation
{
    private const string ProgId     = "MarkdownReader.md";
    private const string Extension  = ".md";
    private const string FriendlyName = "Markdown File";

    private const string SettingsKey  = @"SOFTWARE\MarkdownReader";
    private const string ConsentValue = "FileAssociationConsent";
    private const string RegisteredPathValue = "RegisteredExePath";

    /// <summary>
    /// What the user has already decided: true to associate, false to leave the
    /// system alone, null if they have never been asked.
    /// </summary>
    public static bool? GetConsent()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(SettingsKey);
            return key?.GetValue(ConsentValue) is int value ? value != 0 : null;
        }
        catch
        {
            return null;
        }
    }

    public static void SetConsent(bool granted)
    {
        try
        {
            using var key = Registry.CurrentUser.CreateSubKey(SettingsKey);
            key.SetValue(ConsentValue, granted ? 1 : 0, RegistryValueKind.DWord);
        }
        catch
        {
            // Non-fatal: worst case we ask again next launch
        }
    }

    /// <summary>
    /// Re-applies the association only when the user has already agreed to it and
    /// the executable has moved since. Registering on every launch would silently
    /// take the file type back from whatever the user has since chosen.
    /// </summary>
    public static void RefreshIfConsented()
    {
        if (GetConsent() != true) return;

        try
        {
            var exePath = CurrentExePath();
            if (exePath is null) return;

            using var key = Registry.CurrentUser.OpenSubKey(SettingsKey);
            var registeredPath = key?.GetValue(RegisteredPathValue) as string;

            if (!string.Equals(registeredPath, exePath, StringComparison.OrdinalIgnoreCase))
                Register();
        }
        catch
        {
            // Non-fatal: association is a convenience, not a requirement
        }
    }

    /// <summary>
    /// Path to register in the shell command.
    ///
    /// Under `dotnet run` the host process is dotnet.exe, and registering that would
    /// write a command that cannot open the viewer. In that case we look for the
    /// build's own apphost next to the assembly instead, and give up rather than
    /// register something wrong.
    /// </summary>
    private static string? CurrentExePath()
    {
        var processPath = Environment.ProcessPath;

        if (processPath is not null &&
            !Path.GetFileNameWithoutExtension(processPath)
                 .Equals("dotnet", StringComparison.OrdinalIgnoreCase))
        {
            return processPath;
        }

        var appHost = Path.Combine(
            AppContext.BaseDirectory,
            Path.GetFileNameWithoutExtension(
                System.Reflection.Assembly.GetEntryAssembly()?.Location ?? string.Empty) + ".exe");

        return File.Exists(appHost) ? appHost : null;
    }

    public static void Register()
    {
        try
        {
            var exePath = CurrentExePath();
            if (exePath is null) return;   // running under a host we cannot register

            // 1. Create ProgID key
            using var progKey = Registry.CurrentUser.CreateSubKey(
                $@"SOFTWARE\Classes\{ProgId}");
            progKey.SetValue("", FriendlyName);

            using var iconKey = progKey.CreateSubKey("DefaultIcon");
            iconKey.SetValue("", $"\"{exePath}\",0");

            using var openKey = progKey.CreateSubKey(@"shell\open\command");
            openKey.SetValue("", $"\"{exePath}\" \"%1\"");

            // 2. Map extension to ProgID
            using var extKey = Registry.CurrentUser.CreateSubKey(
                $@"SOFTWARE\Classes\{Extension}");
            extKey.SetValue("", ProgId);

            // 3. Remember what we registered, so a moved executable can be spotted
            using var settings = Registry.CurrentUser.CreateSubKey(SettingsKey);
            settings.SetValue(RegisteredPathValue, exePath);

            // 4. Notify Windows shell about the change
            SHChangeNotify(0x08000000, 0x0000, IntPtr.Zero, IntPtr.Zero);
        }
        catch
        {
            // Non-fatal: association is a convenience, not a requirement
        }
    }

    public static void Unregister()
    {
        try
        {
            Registry.CurrentUser.DeleteSubKeyTree(
                $@"SOFTWARE\Classes\{ProgId}", throwOnMissingSubKey: false);
        }
        catch { }
    }

    [System.Runtime.InteropServices.DllImport("shell32.dll")]
    private static extern void SHChangeNotify(
        uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
}
