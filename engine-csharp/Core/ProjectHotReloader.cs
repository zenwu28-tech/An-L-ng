using System.Collections.Concurrent;

namespace MakerForge2D.Core;

public enum HotReloadFileKind
{
    Json,
    Png,
    Audio
}

public record HotReloadEvent(string FullPath, string RelativePath, HotReloadFileKind Kind);

/// <summary>
/// Watches a MakerForge 2D Project folder for external .json, .png, and audio edits
/// and surfaces debounced events to be safely applied on the main Raylib thread.
/// </summary>
public sealed class ProjectHotReloader : IDisposable
{
    private readonly string _projectRoot;
    private readonly FileSystemWatcher _watcher;
    private readonly ConcurrentDictionary<string, long> _pendingTimestamps = new(StringComparer.OrdinalIgnoreCase);
    private const long DebounceMs = 180;

    public bool IsActive => _watcher.EnableRaisingEvents;
    public int ReloadCount { get; private set; }
    public string? LastReloadSummary { get; private set; }

    public ProjectHotReloader(string projectRoot)
    {
        _projectRoot = Path.GetFullPath(projectRoot);
        Directory.CreateDirectory(_projectRoot);

        _watcher = new FileSystemWatcher(_projectRoot)
        {
            IncludeSubdirectories = true,
            NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.Size | NotifyFilters.CreationTime,
            Filter = "*.*"
        };

        _watcher.Changed += OnFileActivity;
        _watcher.Created += OnFileActivity;
        _watcher.Renamed += (_, e) => EnqueueIfRelevant(e.FullPath);
        _watcher.EnableRaisingEvents = true;
    }

    private void OnFileActivity(object sender, FileSystemEventArgs e)
    {
        EnqueueIfRelevant(e.FullPath);
    }

    private void EnqueueIfRelevant(string fullPath)
    {
        if (string.IsNullOrWhiteSpace(fullPath)) return;
        string ext = Path.GetExtension(fullPath).ToLowerInvariant();
        if (ext != ".json" && ext != ".png" && ext != ".wav" && ext != ".ogg" && ext != ".mp3") return;

        // Ignore save slots or backup metadata files
        string rel = Path.GetRelativePath(_projectRoot, fullPath).Replace('\\', '/');
        if (rel.StartsWith("saves/", StringComparison.OrdinalIgnoreCase)) return;

        _pendingTimestamps[Path.GetFullPath(fullPath)] = Environment.TickCount64;
    }

    public List<HotReloadEvent> DrainReadyEvents()
    {
        var ready = new List<HotReloadEvent>();
        long now = Environment.TickCount64;

        foreach (var kv in _pendingTimestamps.ToArray())
        {
            if (now - kv.Value < DebounceMs) continue;
            if (!File.Exists(kv.Key))
            {
                _pendingTimestamps.TryRemove(kv.Key, out _);
                continue;
            }
            if (!CanReadFileExclusiveCheck(kv.Key)) continue;

            if (_pendingTimestamps.TryRemove(kv.Key, out _))
            {
                string ext = Path.GetExtension(kv.Key).ToLowerInvariant();
                string rel = Path.GetRelativePath(_projectRoot, kv.Key).Replace('\\', '/');
                var kind = ext switch
                {
                    ".png" => HotReloadFileKind.Png,
                    ".wav" or ".ogg" or ".mp3" => HotReloadFileKind.Audio,
                    _ => HotReloadFileKind.Json
                };
                ready.Add(new HotReloadEvent(kv.Key, rel, kind));
            }
        }

        if (ready.Count > 0)
        {
            ReloadCount += ready.Count;
            LastReloadSummary = string.Join(", ", ready.Select(r => Path.GetFileName(r.RelativePath)));
        }

        return ready;
    }

    private static bool CanReadFileExclusiveCheck(string path)
    {
        try
        {
            using var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
            return fs.Length >= 0;
        }
        catch
        {
            return false;
        }
    }

    public void Dispose()
    {
        _watcher.EnableRaisingEvents = false;
        _watcher.Dispose();
    }
}
