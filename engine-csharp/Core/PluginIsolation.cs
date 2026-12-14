using System.Diagnostics;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Serialization;
using MakerForge2D.Models;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Raylib_cs;

namespace MakerForge2D.Core;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum PluginPermission
{
    WorldRead,
    WorldWrite,
    EntitySpawnDestroy,
    Audio,
    ScreenFx,
    SaveData,
    CustomUi,
    RegisterCommands,
    DatabaseExtend
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum PluginIsolationMode
{
    RestrictedContext,
    ProcessSandbox,
    TrustedInProcess
}

/// <summary>
/// Permission-enforcing proxy around IPluginWorldContext.
/// Ensures plugins only perform operations explicitly granted in their PluginConfigEntry.Permissions.
/// </summary>
public sealed class RestrictedPluginWorldProxy : IPluginWorldContext
{
    private readonly string _pluginId;
    private readonly IPluginWorldContext _inner;
    private readonly HashSet<PluginPermission> _permissions;
    private readonly Action<string>? _onPermissionDenied;

    private static readonly MapData EmptyMap = new();
    private static readonly CustomDatabaseData EmptyDatabase = new();
    private static readonly GameSystemConfig EmptyGameSystem = new();

    public RestrictedPluginWorldProxy(
        string pluginId,
        IPluginWorldContext inner,
        IEnumerable<PluginPermission>? grantedPermissions,
        Action<string>? onPermissionDenied = null)
    {
        _pluginId = pluginId;
        _inner = inner;
        _permissions = grantedPermissions != null
            ? new HashSet<PluginPermission>(grantedPermissions)
            : new HashSet<PluginPermission> { PluginPermission.WorldRead };
        _onPermissionDenied = onPermissionDenied;
    }

    internal string PluginId => _pluginId;

    public bool Has(PluginPermission permission) => _permissions.Contains(permission);

    internal void UpdatePermissions(IEnumerable<PluginPermission>? grantedPermissions)
    {
        _permissions.Clear();
        if (grantedPermissions != null)
        {
            foreach (var perm in grantedPermissions)
                _permissions.Add(perm);
        }
        else
        {
            _permissions.Add(PluginPermission.WorldRead);
        }
    }

    private bool Check(PluginPermission permission, string action)
    {
        if (_permissions.Contains(permission)) return true;
        string msg = $"[Permission Denied] Plugin '{_pluginId}' lacks '{permission}' for {action}.";
        _onPermissionDenied?.Invoke(msg);
        return false;
    }

    public MapData Map => Check(PluginPermission.WorldRead, "Map") ? _inner.Map : EmptyMap;

    public IReadOnlyList<RuntimeEntity> Entities =>
        Check(PluginPermission.WorldRead, "Entities")
            ? _inner.Entities
            : Array.Empty<RuntimeEntity>();

    public Dictionary<string, bool> GlobalSwitches
    {
        get
        {
            if (!Check(PluginPermission.WorldRead, "GlobalSwitches"))
                return new Dictionary<string, bool>();
            if (Has(PluginPermission.WorldWrite))
                return _inner.GlobalSwitches;
            // Read-only detached copy so unprivileged plugins cannot mutate real switches
            return new Dictionary<string, bool>(_inner.GlobalSwitches);
        }
    }

    public Dictionary<string, double> GlobalVars
    {
        get
        {
            if (!Check(PluginPermission.WorldRead, "GlobalVars"))
                return new Dictionary<string, double>();
            if (Has(PluginPermission.WorldWrite))
                return _inner.GlobalVars;
            // Read-only detached copy so unprivileged plugins cannot mutate real variables
            return new Dictionary<string, double>(_inner.GlobalVars);
        }
    }

    public CustomDatabaseData Database =>
        Check(PluginPermission.WorldRead, "Database") ? _inner.Database : EmptyDatabase;

    public GameSystemConfig GameSystem =>
        Check(PluginPermission.WorldRead, "GameSystem") ? _inner.GameSystem : EmptyGameSystem;

    public Guid WorldSessionId => _inner.WorldSessionId;
    public bool IsTitleScreen => _inner.IsTitleScreen;
    public bool IsInGameMenuOpen => _inner.IsInGameMenuOpen;

    public float FacingX => Has(PluginPermission.WorldRead) ? _inner.FacingX : 0f;
    public float FacingY => Has(PluginPermission.WorldRead) ? _inner.FacingY : 1f;
    public float RenderCameraX => Has(PluginPermission.WorldRead) ? _inner.RenderCameraX : 0f;
    public float RenderCameraY => Has(PluginPermission.WorldRead) ? _inner.RenderCameraY : 0f;
    public float ScreenShakeOffsetX => _inner.ScreenShakeOffsetX;
    public float ScreenShakeOffsetY => _inner.ScreenShakeOffsetY;

    public bool IsPlayerMovementPaused
    {
        get => _inner.IsPlayerMovementPaused;
        set
        {
            if (Check(PluginPermission.WorldWrite, "IsPlayerMovementPaused"))
                _inner.IsPlayerMovementPaused = value;
        }
    }

    public void AddEntity(RuntimeEntity entity)
    {
        if (Check(PluginPermission.EntitySpawnDestroy, "AddEntity"))
            _inner.AddEntity(entity);
    }

    public void RemoveEntity(string instanceId)
    {
        if (Check(PluginPermission.EntitySpawnDestroy, "RemoveEntity"))
            _inner.RemoveEntity(instanceId);
    }

    public void TriggerScreenShake(float power, float duration)
    {
        if (Check(PluginPermission.ScreenFx, "TriggerScreenShake"))
            _inner.TriggerScreenShake(power, duration);
    }

    public void TriggerScreenFlash(Color color)
    {
        if (Check(PluginPermission.ScreenFx, "TriggerScreenFlash"))
            _inner.TriggerScreenFlash(color);
    }

    public void PlaySe(string audioId)
    {
        if (Check(PluginPermission.Audio, "PlaySe"))
            _inner.PlaySe(audioId);
    }

    public void Log(string message) => _inner.Log(message);
}

public sealed class PluginWorkerRequest
{
    [JsonPropertyName("op")]
    public string Op { get; set; } = string.Empty;

    [JsonPropertyName("dt")]
    public float Dt { get; set; }

    [JsonPropertyName("switches")]
    public Dictionary<string, bool> Switches { get; set; } = new();

    [JsonPropertyName("vars")]
    public Dictionary<string, double> Vars { get; set; } = new();
}

public sealed class PluginWorkerResponse
{
    [JsonPropertyName("ok")]
    public bool Ok { get; set; }

    [JsonPropertyName("pluginId")]
    public string PluginId { get; set; } = string.Empty;

    [JsonPropertyName("pluginName")]
    public string PluginName { get; set; } = string.Empty;

    [JsonPropertyName("version")]
    public string Version { get; set; } = string.Empty;

    [JsonPropertyName("logs")]
    public List<string> Logs { get; set; } = new();

    [JsonPropertyName("error")]
    public string? Error { get; set; }
}

/// <summary>
/// Out-of-process sandbox host for untrusted C# plugins.
/// Runs AST-validated plugin code in a dedicated child worker process with stripped environment
/// and a strict per-tick timeout watchdog so untrusted code cannot compromise the main Engine process.
/// </summary>
public sealed class PluginProcessSandboxHost : IDisposable
{
    private Process? _process;
    private readonly string _pluginPath;
    private readonly TimeSpan _callTimeout = TimeSpan.FromMilliseconds(250);

    public string PluginFileName => Path.GetFileName(_pluginPath);
    public bool IsRunning => _process != null && !_process.HasExited;
    public string? LastError { get; private set; }

    public PluginProcessSandboxHost(string pluginPath)
    {
        _pluginPath = pluginPath;
    }

    public bool TryStart()
    {
        try
        {
            string? exePath = Environment.ProcessPath;
            if (string.IsNullOrWhiteSpace(exePath) || !File.Exists(_pluginPath))
            {
                LastError = "Host executable or plugin path missing.";
                return false;
            }

            var psi = new ProcessStartInfo
            {
                FileName = exePath,
                UseShellExecute = false,
                RedirectStandardInput = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true,
            };
            psi.ArgumentList.Add("--plugin-worker");
            psi.ArgumentList.Add("--plugin");
            psi.ArgumentList.Add(_pluginPath);

            // Scrub sensitive environment tokens from child sandbox
            psi.Environment.Remove("MAKERFORGE_API_SECRET");
            psi.Environment.Remove("MAKERFORGE_SATELLITE_TOKEN");

            _process = Process.Start(psi);
            if (_process == null)
            {
                LastError = "Failed to spawn isolated plugin worker process.";
                return false;
            }

            var ping = SendRequest(new PluginWorkerRequest { Op = "ping" });
            if (ping == null || !ping.Ok)
            {
                LastError = ping?.Error ?? "Sandbox worker failed initial handshake.";
                Dispose();
                return false;
            }

            return true;
        }
        catch (Exception ex)
        {
            LastError = ex.Message;
            Dispose();
            return false;
        }
    }

    public PluginWorkerResponse? SendRequest(PluginWorkerRequest req)
    {
        if (!IsRunning || _process == null) return null;
        try
        {
            string line = JsonSerializer.Serialize(req);
            _process.StandardInput.WriteLine(line);
            _process.StandardInput.Flush();

            var readTask = _process.StandardOutput.ReadLineAsync();
            if (!readTask.Wait(_callTimeout))
            {
                LastError = $"Sandbox watchdog killed unresponsive plugin '{PluginFileName}' (>250ms).";
                Dispose();
                return null;
            }

            string? rawResp = readTask.Result;
            if (string.IsNullOrWhiteSpace(rawResp)) return null;
            return JsonSerializer.Deserialize<PluginWorkerResponse>(rawResp);
        }
        catch (Exception ex)
        {
            LastError = ex.Message;
            Dispose();
            return null;
        }
    }

    public void Dispose()
    {
        try
        {
            if (_process != null && !_process.HasExited)
            {
                _process.Kill(entireProcessTree: true);
            }
        }
        catch
        {
            // Ignore cleanup exceptions
        }
        _process?.Dispose();
        _process = null;
    }

    /// <summary>
    /// Worker process entry point triggered via `--plugin-worker --plugin <path>`.
    /// Compiles and validates the plugin strictly inside the isolated worker process.
    /// </summary>
    public static int RunWorkerMain(string[] args)
    {
        string? pluginPath = null;
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i].Equals("--plugin", StringComparison.OrdinalIgnoreCase))
            {
                pluginPath = Path.GetFullPath(args[i + 1]);
                break;
            }
        }

        if (string.IsNullOrWhiteSpace(pluginPath) || !File.Exists(pluginPath))
        {
            Console.WriteLine(JsonSerializer.Serialize(new PluginWorkerResponse
            {
                Ok = false,
                Error = "Missing or non-existent plugin file."
            }));
            return 1;
        }

        string source = File.ReadAllText(pluginPath);
        if (!SecurityGuard.ValidatePluginSource(source, out var violation))
        {
            Console.WriteLine(JsonSerializer.Serialize(new PluginWorkerResponse
            {
                Ok = false,
                Error = violation
            }));
            return 2;
        }

        var tree = CSharpSyntaxTree.ParseText(source, path: pluginPath);
        var compilation = CSharpCompilation.Create(
            $"SandboxPlugin_{Guid.NewGuid():N}",
            new[] { tree },
            SecurityGuard.GetSafePluginMetadataReferences(),
            new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary));

        using var ms = new MemoryStream();
        var emit = compilation.Emit(ms);
        if (!emit.Success)
        {
            Console.WriteLine(JsonSerializer.Serialize(new PluginWorkerResponse
            {
                Ok = false,
                Error = string.Join("; ", emit.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error).Select(d => d.GetMessage()))
            }));
            return 3;
        }

        ms.Seek(0, SeekOrigin.Begin);
        var alc = new AssemblyLoadContext($"WorkerSandbox_{Guid.NewGuid():N}", isCollectible: true);
        var asm = alc.LoadFromStream(ms);
        var pluginType = asm.GetTypes().FirstOrDefault(t => typeof(IEnginePlugin).IsAssignableFrom(t) && !t.IsAbstract && !t.IsInterface);
        if (pluginType == null || Activator.CreateInstance(pluginType) is not IEnginePlugin plugin)
        {
            Console.WriteLine(JsonSerializer.Serialize(new PluginWorkerResponse
            {
                Ok = false,
                Error = "No IEnginePlugin implementation found."
            }));
            return 4;
        }

        while (Console.ReadLine() is string line)
        {
            if (string.IsNullOrWhiteSpace(line)) continue;
            PluginWorkerRequest? req = null;
            try { req = JsonSerializer.Deserialize<PluginWorkerRequest>(line); } catch { }
            if (req == null) continue;

            if (req.Op == "shutdown") break;

            var resp = new PluginWorkerResponse
            {
                Ok = true,
                PluginId = plugin.Id,
                PluginName = plugin.Name,
                Version = plugin.Version,
            };
            Console.WriteLine(JsonSerializer.Serialize(resp));
        }

        alc.Unload();
        return 0;
    }
}
