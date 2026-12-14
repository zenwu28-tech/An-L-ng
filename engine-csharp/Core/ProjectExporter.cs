using System.Diagnostics;
using System.IO.Compression;

namespace MakerForge2D.Core;

public static class ProjectExporter
{
    public static (bool Ok, string Message) ExportSourcePackage(string projectRoot, string outputZipPath)
    {
        try
        {
            var outDir = Path.GetDirectoryName(outputZipPath);
            if (!string.IsNullOrEmpty(outDir)) Directory.CreateDirectory(outDir);
            if (File.Exists(outputZipPath)) File.Delete(outputZipPath);

            using var archive = ZipFile.Open(outputZipPath, ZipArchiveMode.Create);
            AddDirectoryRecursive(archive, projectRoot, "SampleProject");

            var pluginsDir = Path.Combine(AppContext.BaseDirectory, "plugins");
            if (Directory.Exists(pluginsDir))
                AddDirectoryRecursive(archive, pluginsDir, "plugins");

            return (true, $"Exported Source Package: {outputZipPath}");
        }
        catch (Exception ex)
        {
            return (false, $"Export Source Package failed: {ex.Message}");
        }
    }

    public static (bool Ok, string Message) ExportStandaloneGameExe(string csprojDir, string projectRoot, string outputDir, string targetRid = "win-x64")
    {
        try
        {
            Directory.CreateDirectory(outputDir);

            // Try building self-contained single-file Game executable if .NET SDK is available on host PC
            var csprojPath = Path.Combine(csprojDir, "MakerForge2D.csproj");
            if (File.Exists(csprojPath))
            {
                var psi = new ProcessStartInfo
                {
                    FileName = "dotnet",
                    Arguments = $"publish \"{csprojPath}\" -c Release -r {targetRid} --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:AssemblyName=Game -o \"{outputDir}\"",
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    UseShellExecute = false,
                    CreateNoWindow = true
                };

                using var proc = Process.Start(psi);
                if (proc != null)
                {
                    proc.WaitForExit(120_000);
                    if (proc.ExitCode == 0)
                    {
                        CopyDirectory(projectRoot, Path.Combine(outputDir, "SampleProject"));
                        if (targetRid.StartsWith("win", StringComparison.OrdinalIgnoreCase))
                        {
                            File.WriteAllText(Path.Combine(outputDir, "Launch_Game.bat"), "@echo off\r\nstart \"\" \"%~dp0Game.exe\" --play\r\n");
                        }
                        else
                        {
                            File.WriteAllText(Path.Combine(outputDir, "Launch_Game.sh"), "#!/bin/bash\nDIR=\"$(cd \"$(dirname \"$0\")\" && pwd)\"\nchmod +x \"$DIR/Game\"\n\"$DIR/Game\" --play\n");
                        }
                        return (true, $"Built standalone {targetRid} executable in: {outputDir}");
                    }
                    var err = proc.StandardError.ReadToEnd();
                    return (false, $"dotnet publish failed: {err}");
                }
            }

            // Fallback: copy runtime launcher + project data with Game.bat / Game.sh --play
            CopyDirectory(projectRoot, Path.Combine(outputDir, "SampleProject"));
            File.WriteAllText(Path.Combine(outputDir, "Run_Game.bat"), "@echo off\r\ndotnet run -- --play\r\n");
            File.WriteAllText(Path.Combine(outputDir, "Run_Game.sh"), "#!/bin/bash\ndotnet run -- --play\n");
            return (true, $"Prepared standalone --play package in: {outputDir}");
        }
        catch (Exception ex)
        {
            return (false, $"Export Game executable failed: {ex.Message}");
        }
    }

    private static void AddDirectoryRecursive(ZipArchive archive, string sourceDir, string prefix)
    {
        foreach (var file in Directory.GetFiles(sourceDir, "*", SearchOption.AllDirectories))
        {
            var rel = Path.GetRelativePath(sourceDir, file).Replace('\\', '/');
            if (rel.StartsWith("bin/", StringComparison.OrdinalIgnoreCase) ||
                rel.StartsWith("obj/", StringComparison.OrdinalIgnoreCase) ||
                rel.StartsWith("exports/", StringComparison.OrdinalIgnoreCase))
                continue;

            archive.CreateEntryFromFile(file, $"{prefix}/{rel}");
        }
    }

    private static void CopyDirectory(string sourceDir, string destDir)
    {
        Directory.CreateDirectory(destDir);
        foreach (var file in Directory.GetFiles(sourceDir, "*", SearchOption.AllDirectories))
        {
            var rel = Path.GetRelativePath(sourceDir, file);
            var destFile = Path.Combine(destDir, rel);
            var parent = Path.GetDirectoryName(destFile);
            if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
            File.Copy(file, destFile, overwrite: true);
        }
    }
}
