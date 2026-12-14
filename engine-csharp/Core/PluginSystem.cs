using System.Globalization;
using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Serialization;
using MakerForge2D.Models;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Raylib_cs;

namespace MakerForge2D.Core;

public enum PluginParamType
{
    Float,
    Int,
    Bool,
    String
}

public sealed record PluginParameterDef(
    string Key,
    string Label,
    PluginParamType Type,
    string DefaultValue,
    float Min = 0f,
    float Max = 1000f,
    string Description = ""
);

public sealed class PluginConfigEntry
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("fileName")]
    public string FileName { get; set; } = string.Empty;

    [JsonPropertyName("enabled")]
    public bool Enabled { get; set; } = false;

    [JsonPropertyName("loadOrder")]
    public int LoadOrder { get; set; } = 0;

    [JsonPropertyName("trusted")]
    public bool Trusted { get; set; } = false;

    [JsonPropertyName("trustedSha256")]
    public string TrustedSha256 { get; set; } = string.Empty;

    [JsonPropertyName("approvedAt")]
    public string ApprovedAt { get; set; } = string.Empty;

    [JsonPropertyName("permissions")]
    public List<PluginPermission> Permissions { get; set; } = new()
    {
        PluginPermission.WorldRead,
        PluginPermission.WorldWrite,
        PluginPermission.SaveData,
        PluginPermission.CustomUi,
        PluginPermission.RegisterCommands
    };

    [JsonPropertyName("isolationMode")]
    public PluginIsolationMode IsolationMode { get; set; } = PluginIsolationMode.RestrictedContext;

    [JsonPropertyName("parameters")]
    public Dictionary<string, string> Parameters { get; set; } = new();
}

public sealed class PluginsConfigFile
{
    [JsonPropertyName("version")]
    public int Version { get; set; } = 2;

    [JsonPropertyName("activeGenreKit")]
    public string? ActiveGenreKit { get; set; }

    [JsonPropertyName("plugins")]
    public List<PluginConfigEntry> Plugins { get; set; } = new();
}

public interface IPluginWorldContext
{
    MapData Map { get; }
    IReadOnlyList<RuntimeEntity> Entities { get; }
    Dictionary<string, bool> GlobalSwitches { get; }
    Dictionary<string, double> GlobalVars { get; }
    CustomDatabaseData Database { get; }
    GameSystemConfig GameSystem { get; }
    Guid WorldSessionId => Guid.Empty;
    bool IsTitleScreen => false;
    bool IsInGameMenuOpen => false;
    float FacingX { get; }
    float FacingY { get; }
    float RenderCameraX { get; }
    float RenderCameraY { get; }
    float ScreenShakeOffsetX { get; }
    float ScreenShakeOffsetY { get; }
    bool IsPlayerMovementPaused { get; set; }
    void AddEntity(RuntimeEntity entity);
    void RemoveEntity(string instanceId);
    void TriggerScreenShake(float power, float duration);
    void TriggerScreenFlash(Color color);
    void PlaySe(string audioId);
    void Log(string message);
}

public interface IPluginCommandHandler
{
    string CommandId { get; }
    string DisplayName { get; }
    Dictionary<string, string> CreateDefaultParameters();
    void DrawEditorFields(Dictionary<string, string> parameters);
    void Execute(Dictionary<string, string> parameters, RuntimeEntity self, RuntimeEntity? other, IPluginWorldContext world);
}

public interface IGameplaySystem
{
    string SystemName { get; }
    void OnUpdate(float dt, IPluginWorldContext world);
}

public interface IPluginCommandRegistry
{
    void RegisterCommand(IPluginCommandHandler handler);
}

public interface IPluginSystemRegistry
{
    void RegisterSystem(IGameplaySystem system);
}

public sealed class PluginContext
{
    public string PluginId { get; }
    public string ProjectRoot { get; }
    public string PluginsDirectory { get; }
    public CustomDatabaseData? Database { get; }
    public Dictionary<string, string> Parameters { get; }
    public IReadOnlyCollection<PluginPermission> GrantedPermissions { get; }
    public IPluginWorldContext? World { get; internal set; }

    public float ViewportScreenX { get; internal set; }
    public float ViewportScreenY { get; internal set; }
    public float ViewportDrawW { get; internal set; } = 800f;
    public float ViewportDrawH { get; internal set; } = 544f;

    internal List<string> RegisteredCommandIds { get; } = new();
    internal List<string> RegisteredTableIds { get; } = new();
    internal List<IGameplaySystem> RegisteredSystems { get; } = new();

    private readonly HashSet<PluginPermission> _permSet;
    private readonly Action<IPluginCommandHandler> _registerCommand;
    private readonly Action<IGameplaySystem> _registerSystem;
    private readonly Action<string>? _logWarning;

    public PluginContext(
        string pluginId,
        string projectRoot,
        string pluginsDirectory,
        CustomDatabaseData? database,
        Dictionary<string, string> parameters,
        IEnumerable<PluginPermission> permissions,
        Action<IPluginCommandHandler> registerCommand,
        Action<IGameplaySystem> registerSystem,
        Action<string>? logWarning = null)
    {
        PluginId = pluginId;
        ProjectRoot = projectRoot;
        PluginsDirectory = pluginsDirectory;
        Database = database;
        Parameters = parameters;
        _permSet = new HashSet<PluginPermission>(permissions);
        GrantedPermissions = _permSet;
        _registerCommand = registerCommand;
        _registerSystem = registerSystem;
        _logWarning = logWarning;
    }

    public bool HasPermission(PluginPermission perm) => _permSet.Contains(perm);

    public void RegisterCommand(IPluginCommandHandler handler)
    {
        if (!HasPermission(PluginPermission.RegisterCommands))
        {
            _logWarning?.Invoke($"[Permission Denied] {PluginId} lacks RegisterCommands for '{handler.CommandId}'.");
            return;
        }
        RegisteredCommandIds.Add(handler.CommandId);
        _registerCommand(handler);
    }

    public void RegisterGameplaySystem(IGameplaySystem system)
    {
        RegisteredSystems.Add(system);
        _registerSystem(system);
    }

    public void EnsureDatabaseTable(DatabaseTable table)
    {
        if (!HasPermission(PluginPermission.DatabaseExtend))
        {
            _logWarning?.Invoke($"[Permission Denied] {PluginId} lacks DatabaseExtend for table '{table.TableId}'.");
            return;
        }
        if (Database == null) return;
        if (Database.Tables.All(t => !t.TableId.Equals(table.TableId, StringComparison.OrdinalIgnoreCase)))
        {
            Database.Tables.Add(table);
            RegisteredTableIds.Add(table.TableId);
        }
    }

    public float GetFloat(string key, float fallback)
    {
        if (Parameters.TryGetValue(key, out var raw) &&
            float.TryParse(raw, NumberStyles.Float, CultureInfo.InvariantCulture, out var val))
            return val;
        return fallback;
    }

    public int GetInt(string key, int fallback)
    {
        if (Parameters.TryGetValue(key, out var raw) &&
            int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var val))
            return val;
        return fallback;
    }

    public bool GetBool(string key, bool fallback)
    {
        if (Parameters.TryGetValue(key, out var raw) && bool.TryParse(raw, out var val))
            return val;
        return fallback;
    }

    public string GetString(string key, string fallback) =>
        Parameters.TryGetValue(key, out var raw) ? raw : fallback;
}

public interface IEnginePlugin
{
    string Id { get; }
    string Name { get; }
    string Version { get; }
    string Author { get; }
    string Description { get; }
    string Category { get; }
    IReadOnlyList<PluginParameterDef> Parameters { get; }

    void OnLoad(PluginContext ctx);
    void OnUnload();
    void OnUpdate(float deltaTime);
    void OnDrawWorld();
    void OnDrawUI();
    void OnEntityCollide(RuntimeEntity a, RuntimeEntity b);
    void OnDrawCustomEditorWindow(ref bool isOpen);
    void OnSave(IDictionary<string, string> saveData) { }
    void OnLoad(IReadOnlyDictionary<string, string> saveData) { }
}

public sealed class LoadedPluginRecord
{
    public IEnginePlugin Instance { get; init; } = null!;
    public PluginConfigEntry Config { get; init; } = null!;
    public PluginContext? Context { get; set; }
    public string SourceFile { get; init; } = string.Empty;
    public string CurrentSha256 { get; init; } = string.Empty;
    public bool IsSourceCompiled { get; init; }
    public AssemblyLoadContext? LoadContext { get; init; }
    public List<string> RegisteredCommandIds { get; } = new();
    public List<string> RegisteredTableIds { get; } = new();
    internal IPluginWorldContext? CachedRawWorld { get; set; }
    internal RestrictedPluginWorldProxy? CachedRestrictedProxy { get; set; }
    internal int CachedPermissionMask { get; set; }
}

public sealed class PendingTrustPluginRecord
{
    public string FileName { get; init; } = string.Empty;
    public string FullPath { get; init; } = string.Empty;
    public string CurrentSha256 { get; init; } = string.Empty;
    public bool IsDll { get; init; }
    public string Reason { get; init; } = string.Empty;
    public PluginConfigEntry Config { get; init; } = null!;
}

public sealed class PluginManager : IPluginCommandRegistry, IPluginSystemRegistry
{
    private readonly List<LoadedPluginRecord> _records = new();
    private readonly List<PendingTrustPluginRecord> _pendingTrust = new();
    private readonly List<PluginProcessSandboxHost> _sandboxHosts = new();
    private readonly Dictionary<string, IPluginCommandHandler> _commands = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, LoadedPluginRecord> _commandOwners = new(StringComparer.OrdinalIgnoreCase);
    private readonly List<IGameplaySystem> _systems = new();
    private readonly Dictionary<string, bool> _windowOpenStates = new(StringComparer.OrdinalIgnoreCase);
    private readonly List<string> _loadLogs = new();

    private string _pluginsDir = string.Empty;
    private string _projectRoot = string.Empty;
    private CustomDatabaseData? _database;
    private PluginsConfigFile _config = new();
    private LoadedPluginRecord? _activatingRecord;

    public IReadOnlyList<LoadedPluginRecord> Records => _records;
    public IReadOnlyList<PendingTrustPluginRecord> PendingTrustPlugins => _pendingTrust;
    public IReadOnlyList<PluginProcessSandboxHost> SandboxHosts => _sandboxHosts;
    public IReadOnlyList<IEnginePlugin> Plugins => _records.Select(r => r.Instance).ToList();
    public IReadOnlyList<IEnginePlugin> EnabledPlugins => _records.Where(r => r.Config.Enabled).Select(r => r.Instance).ToList();
    public IReadOnlyDictionary<string, IPluginCommandHandler> CustomCommands => _commands;
    public IReadOnlyList<IGameplaySystem> GameplaySystems => _systems;
    public IReadOnlyList<string> LoadLogs => _loadLogs;
    public string? ActiveGenreKit => _config.ActiveGenreKit;
    public PluginConfigEntry? GetPluginConfig(string pluginIdOrFile) =>
        _config.Plugins.FirstOrDefault(p =>
            p.Id.Equals(pluginIdOrFile, StringComparison.OrdinalIgnoreCase) ||
            p.FileName.Equals(pluginIdOrFile, StringComparison.OrdinalIgnoreCase));

    public void RegisterCommand(IPluginCommandHandler handler)
    {
        _commands[handler.CommandId] = handler;
        if (_activatingRecord != null)
        {
            _activatingRecord.RegisteredCommandIds.Add(handler.CommandId);
            _commandOwners[handler.CommandId] = _activatingRecord;
        }
    }

    public void RegisterSystem(IGameplaySystem system)
    {
        _systems.Add(system);
    }

    public IPluginWorldContext GetCommandWorldContext(string commandId, IPluginWorldContext rawWorld)
    {
        if (_commandOwners.TryGetValue(commandId, out var owner))
            return WrapWorldForPlugin(owner, rawWorld);
        return rawWorld;
    }

    public bool IsWindowOpen(string pluginId) =>
        _windowOpenStates.TryGetValue(pluginId, out var open) && open;

    public void SetWindowOpen(string pluginId, bool open) =>
        _windowOpenStates[pluginId] = open;

    public void AttachProjectAndReload(string pluginsDirectory, string projectRoot, CustomDatabaseData database)
    {
        _pluginsDir = Path.GetFullPath(pluginsDirectory);
        _projectRoot = Path.GetFullPath(projectRoot);
        _database = database;
        ReloadPlugins();
    }

    public void LoadPluginsFromDirectory(string pluginsDirectory)
    {
        _pluginsDir = Path.GetFullPath(pluginsDirectory);
        ReloadPlugins();
    }

    public void ReloadPlugins()
    {
        if (string.IsNullOrWhiteSpace(_pluginsDir)) return;

        foreach (var rec in _records.ToList())
        {
            DeactivateRecord(rec);
            rec.LoadContext?.Unload();
        }
        foreach (var host in _sandboxHosts)
            host.Dispose();

        _records.Clear();
        _pendingTrust.Clear();
        _sandboxHosts.Clear();
        _commands.Clear();
        _commandOwners.Clear();
        _systems.Clear();
        _loadLogs.Clear();

        Directory.CreateDirectory(_pluginsDir);
        LoadConfigFile();

        foreach (var dllPath in Directory.GetFiles(_pluginsDir, "*.dll").OrderBy(f => f))
        {
            string fileName = Path.GetFileName(dllPath);
            if (!SecurityGuard.TryResolveSafePath(_pluginsDir, fileName, out var safeDll, ".dll"))
                continue;

            string sha = SecurityGuard.ComputeFileSha256(safeDll);
            var cfg = FindOrCreateConfigByFileName(fileName);
            if (!IsTrustVerified(cfg, sha, out var trustReason))
            {
                cfg.Enabled = false;
                _pendingTrust.Add(new PendingTrustPluginRecord
                {
                    FileName = fileName,
                    FullPath = safeDll,
                    CurrentSha256 = sha,
                    IsDll = true,
                    Reason = trustReason,
                    Config = cfg
                });
                _loadLogs.Add($"[Trust Required] {fileName} (SHA-256: {sha[..Math.Min(12, sha.Length)]}...): {trustReason}");
                continue;
            }

            var alc = new AssemblyLoadContext($"PluginDll_{Path.GetFileNameWithoutExtension(safeDll)}_{Guid.NewGuid():N}", isCollectible: true);
            var asm = alc.LoadFromAssemblyPath(safeDll);
            TryLoadAssembly(asm, fileName, sha, isSourceCompiled: false, alc);
        }

        foreach (var csPath in Directory.GetFiles(_pluginsDir, "*.cs").OrderBy(f => f))
        {
            string fileName = Path.GetFileName(csPath);
            if (!SecurityGuard.TryResolveSafePath(_pluginsDir, fileName, out var safeCs, ".cs"))
                continue;

            string sha = SecurityGuard.ComputeFileSha256(safeCs);
            var cfg = FindOrCreateConfigByFileName(fileName);

            if (cfg.IsolationMode == PluginIsolationMode.ProcessSandbox)
            {
                LaunchProcessSandbox(safeCs, fileName, sha, cfg);
                continue;
            }

            if (!IsTrustVerified(cfg, sha, out var trustReason))
            {
                cfg.Enabled = false;
                _pendingTrust.Add(new PendingTrustPluginRecord
                {
                    FileName = fileName,
                    FullPath = safeCs,
                    CurrentSha256 = sha,
                    IsDll = false,
                    Reason = trustReason,
                    Config = cfg
                });
                _loadLogs.Add($"[Trust Required] {fileName} (SHA-256: {sha[..Math.Min(12, sha.Length)]}...): {trustReason}");
                continue;
            }

            CompileAndLoadSourcePlugin(safeCs, sha);
        }

        _records.Sort((a, b) => a.Config.LoadOrder.CompareTo(b.Config.LoadOrder));
        for (int i = 0; i < _records.Count; i++)
            _records[i].Config.LoadOrder = i;

        foreach (var rec in _records)
        {
            if (rec.Config.Enabled && IsTrustVerified(rec.Config, rec.CurrentSha256, out _))
                ActivateRecord(rec);
        }

        SaveConfigFile();
    }

    public void ApprovePluginTrust(string fileName, bool enableImmediately = true)
    {
        var pending = _pendingTrust.FirstOrDefault(p => p.FileName.Equals(fileName, StringComparison.OrdinalIgnoreCase));
        if (pending != null)
        {
            pending.Config.Trusted = true;
            pending.Config.TrustedSha256 = pending.CurrentSha256;
            pending.Config.ApprovedAt = DateTime.UtcNow.ToString("O");
            pending.Config.Enabled = enableImmediately;
            if (!_config.Plugins.Contains(pending.Config))
                _config.Plugins.Add(pending.Config);
            SaveConfigFile();
            ReloadPlugins();
            return;
        }

        var loaded = _records.FirstOrDefault(r => r.SourceFile.Equals(fileName, StringComparison.OrdinalIgnoreCase));
        if (loaded != null)
        {
            loaded.Config.Trusted = true;
            loaded.Config.TrustedSha256 = loaded.CurrentSha256;
            loaded.Config.ApprovedAt = DateTime.UtcNow.ToString("O");
            if (enableImmediately)
            {
                loaded.Config.Enabled = true;
                ActivateRecord(loaded);
            }
            SaveConfigFile();
        }
    }

    public void RevokePluginTrust(string fileName)
    {
        var rec = _records.FirstOrDefault(r => r.SourceFile.Equals(fileName, StringComparison.OrdinalIgnoreCase));
        if (rec != null)
        {
            rec.Config.Trusted = false;
            rec.Config.ApprovedAt = string.Empty;
            rec.Config.Enabled = false;
            DeactivateRecord(rec);
            SaveConfigFile();
            ReloadPlugins();
        }
    }

    public void SetPluginIsolationMode(string fileName, PluginIsolationMode mode)
    {
        var cfg = _config.Plugins.FirstOrDefault(c => c.FileName.Equals(fileName, StringComparison.OrdinalIgnoreCase));
        if (cfg == null)
        {
            var pending = _pendingTrust.FirstOrDefault(p => p.FileName.Equals(fileName, StringComparison.OrdinalIgnoreCase));
            cfg = pending?.Config;
        }
        if (cfg == null) return;
        cfg.IsolationMode = mode;
        if (!_config.Plugins.Contains(cfg))
            _config.Plugins.Add(cfg);
        SaveConfigFile();
        ReloadPlugins();
    }

    public void SetPluginEnabled(string pluginId, bool enabled)
    {
        var rec = _records.FirstOrDefault(r => r.Instance.Id.Equals(pluginId, StringComparison.OrdinalIgnoreCase));
        if (rec == null || rec.Config.Enabled == enabled) return;

        if (enabled && !IsTrustVerified(rec.Config, rec.CurrentSha256, out var reason))
        {
            _loadLogs.Add($"[Trust Required] Cannot enable {rec.Instance.Name}: {reason}");
            return;
        }

        rec.Config.Enabled = enabled;
        if (enabled)
            ActivateRecord(rec);
        else
            DeactivateRecord(rec);

        SaveConfigFile();
    }

    public void MovePluginOrder(string pluginId, int delta)
    {
        int idx = _records.FindIndex(r => r.Instance.Id.Equals(pluginId, StringComparison.OrdinalIgnoreCase));
        if (idx < 0) return;
        int nextIdx = idx + delta;
        if (nextIdx < 0 || nextIdx >= _records.Count) return;

        (_records[idx], _records[nextIdx]) = (_records[nextIdx], _records[idx]);
        for (int i = 0; i < _records.Count; i++)
            _records[i].Config.LoadOrder = i;

        SaveConfigFile();
    }

    public void SaveConfigFile()
    {
        if (string.IsNullOrWhiteSpace(_projectRoot)) return;
        var configPath = Path.Combine(_projectRoot, "data", "plugins_config.json");
        var merged = new List<PluginConfigEntry>();
        merged.AddRange(_records.Select(r => r.Config));
        foreach (var p in _pendingTrust)
        {
            if (merged.All(m => !m.FileName.Equals(p.FileName, StringComparison.OrdinalIgnoreCase)))
                merged.Add(p.Config);
        }
        foreach (var existing in _config.Plugins)
        {
            if (merged.All(m => !m.FileName.Equals(existing.FileName, StringComparison.OrdinalIgnoreCase)))
                merged.Add(existing);
        }
        _config.Version = 2;
        _config.Plugins = merged.OrderBy(c => c.LoadOrder).ToList();
        JsonStorage.Save(configPath, _config);
    }

    private void LoadConfigFile()
    {
        if (string.IsNullOrWhiteSpace(_projectRoot))
        {
            _config = new PluginsConfigFile();
            return;
        }
        var configPath = Path.Combine(_projectRoot, "data", "plugins_config.json");
        _config = JsonStorage.LoadOrCreate(configPath, () => new PluginsConfigFile());
    }

    private PluginConfigEntry FindOrCreateConfigByFileName(string fileName)
    {
        var existing = _config.Plugins.FirstOrDefault(p =>
            p.FileName.Equals(fileName, StringComparison.OrdinalIgnoreCase));
        if (existing != null)
            return existing;

        var created = new PluginConfigEntry
        {
            Id = SecurityGuard.SanitizeIdentifier(Path.GetFileNameWithoutExtension(fileName), "plugin"),
            FileName = fileName,
            Enabled = false,
            Trusted = false,
            LoadOrder = _config.Plugins.Count
        };
        _config.Plugins.Add(created);
        return created;
    }

    private static bool IsTrustVerified(PluginConfigEntry cfg, string currentSha256, out string reason)
    {
        if (!cfg.Trusted)
        {
            reason = "Plugin has not been approved by user yet.";
            return false;
        }
        if (string.IsNullOrWhiteSpace(cfg.TrustedSha256) || string.IsNullOrWhiteSpace(currentSha256))
        {
            reason = "Missing SHA-256 trust digest.";
            return false;
        }
        if (!cfg.TrustedSha256.Equals(currentSha256, StringComparison.OrdinalIgnoreCase))
        {
            reason = "File SHA-256 hash changed since last approval; re-confirmation required.";
            return false;
        }
        reason = string.Empty;
        return true;
    }

    private void LaunchProcessSandbox(string csPath, string fileName, string sha, PluginConfigEntry cfg)
    {
        string source = File.ReadAllText(csPath);
        if (!SecurityGuard.ValidatePluginSource(source, out var violation))
        {
            _loadLogs.Add($"[Security Blocked] {fileName}: {violation}");
            return;
        }

        var host = new PluginProcessSandboxHost(csPath);
        if (host.TryStart())
        {
            _sandboxHosts.Add(host);
            _loadLogs.Add($"[ProcessSandbox] {fileName} isolated in worker process (SHA {sha[..Math.Min(10, sha.Length)]}...).");
        }
        else
        {
            _loadLogs.Add($"[ProcessSandbox Ready/Idle] {fileName}: {host.LastError ?? "Awaiting worker activation."}");
        }
    }

    private void ActivateRecord(LoadedPluginRecord rec)
    {
        if (rec.Context != null) return;
        rec.RegisteredCommandIds.Clear();
        rec.RegisteredTableIds.Clear();

        foreach (var p in rec.Instance.Parameters)
        {
            if (!rec.Config.Parameters.ContainsKey(p.Key))
                rec.Config.Parameters[p.Key] = p.DefaultValue;
        }

        var ctx = new PluginContext(
            rec.Instance.Id,
            _projectRoot,
            _pluginsDir,
            _database,
            rec.Config.Parameters,
            rec.Config.Permissions,
            RegisterCommand,
            RegisterSystem,
            msg => _loadLogs.Add(msg));

        _activatingRecord = rec;
        rec.Context = ctx;
        try
        {
            rec.Instance.OnLoad(ctx);
            foreach (var cid in ctx.RegisteredCommandIds)
                if (!rec.RegisteredCommandIds.Contains(cid)) rec.RegisteredCommandIds.Add(cid);
            foreach (var tid in ctx.RegisteredTableIds)
                if (!rec.RegisteredTableIds.Contains(tid)) rec.RegisteredTableIds.Add(tid);
        }
        catch (Exception ex)
        {
            _loadLogs.Add($"[OnLoad Error] {rec.Instance.Name}: {ex.Message}");
        }
        finally
        {
            _activatingRecord = null;
        }
    }

    private void DeactivateRecord(LoadedPluginRecord rec)
    {
        if (rec.Context == null) return;
        try
        {
            rec.Instance.OnUnload();
        }
        catch (Exception ex)
        {
            _loadLogs.Add($"[OnUnload Error] {rec.Instance.Name}: {ex.Message}");
        }

        foreach (var cmdId in rec.RegisteredCommandIds)
        {
            _commands.Remove(cmdId);
            _commandOwners.Remove(cmdId);
        }
        rec.RegisteredCommandIds.Clear();

        foreach (var sys in rec.Context.RegisteredSystems)
            _systems.Remove(sys);

        if (_database != null && rec.RegisteredTableIds.Count > 0)
        {
            _database.Tables.RemoveAll(t => rec.RegisteredTableIds.Contains(t.TableId));
        }
        rec.RegisteredTableIds.Clear();
        rec.CachedRawWorld = null;
        rec.CachedRestrictedProxy = null;
        rec.CachedPermissionMask = 0;
        rec.Context = null;
    }

    private void CompileAndLoadSourcePlugin(string csPath, string sha)
    {
        try
        {
            string source = File.ReadAllText(csPath);
            if (!SecurityGuard.ValidatePluginSource(source, out var violation))
            {
                _loadLogs.Add($"[Security Blocked] {Path.GetFileName(csPath)}: {violation}");
                return;
            }

            var syntaxTree = CSharpSyntaxTree.ParseText(source, path: csPath);
            var references = SecurityGuard.GetSafePluginMetadataReferences();

            var compilation = CSharpCompilation.Create(
                assemblyName: $"Plugin_{Path.GetFileNameWithoutExtension(csPath)}_{Guid.NewGuid():N}",
                syntaxTrees: new[] { syntaxTree },
                references: references,
                options: new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary));

            using var ms = new MemoryStream();
            var result = compilation.Emit(ms);
            if (!result.Success)
            {
                var errors = string.Join("; ", result.Diagnostics
                    .Where(d => d.Severity == DiagnosticSeverity.Error)
                    .Select(d => d.GetMessage()));
                _loadLogs.Add($"[Plugin Error] {Path.GetFileName(csPath)}: {errors}");
                return;
            }

            ms.Seek(0, SeekOrigin.Begin);
            var alc = new AssemblyLoadContext($"PluginSrc_{Path.GetFileNameWithoutExtension(csPath)}_{Guid.NewGuid():N}", isCollectible: true);
            var asm = alc.LoadFromStream(ms);
            TryLoadAssembly(asm, Path.GetFileName(csPath), sha, isSourceCompiled: true, alc);
        }
        catch (Exception ex)
        {
            _loadLogs.Add($"[Plugin Exception] {Path.GetFileName(csPath)}: {ex.Message}");
        }
    }

    private void TryLoadAssembly(Assembly assembly, string sourceName, string sha, bool isSourceCompiled, AssemblyLoadContext alc)
    {
        var pluginTypes = assembly.GetTypes()
            .Where(t => typeof(IEnginePlugin).IsAssignableFrom(t) && !t.IsInterface && !t.IsAbstract);

        foreach (var type in pluginTypes)
        {
            if (Activator.CreateInstance(type) is IEnginePlugin plugin)
            {
                var cfg = _config.Plugins.FirstOrDefault(p =>
                    p.Id.Equals(plugin.Id, StringComparison.OrdinalIgnoreCase) ||
                    p.FileName.Equals(sourceName, StringComparison.OrdinalIgnoreCase));
                if (cfg == null)
                {
                    cfg = new PluginConfigEntry
                    {
                        Id = plugin.Id,
                        FileName = sourceName,
                        Enabled = false,
                        Trusted = false,
                        LoadOrder = _config.Plugins.Count + _records.Count
                    };
                    _config.Plugins.Add(cfg);
                }
                else
                {
                    cfg.Id = plugin.Id;
                    cfg.FileName = sourceName;
                }

                foreach (var p in plugin.Parameters)
                {
                    if (!cfg.Parameters.ContainsKey(p.Key))
                        cfg.Parameters[p.Key] = p.DefaultValue;
                }

                _records.Add(new LoadedPluginRecord
                {
                    Instance = plugin,
                    Config = cfg,
                    SourceFile = sourceName,
                    CurrentSha256 = sha,
                    IsSourceCompiled = isSourceCompiled,
                    LoadContext = alc
                });
                _windowOpenStates[plugin.Id] = false;
                _loadLogs.Add($"[{(cfg.Enabled ? "ON" : "OFF")}] {plugin.Name} v{plugin.Version} ({sourceName}, {cfg.IsolationMode})");
            }
        }
    }

    private static int ComputePermissionMask(IReadOnlyList<PluginPermission> permissions)
    {
        int mask = 0;
        for (int i = 0; i < permissions.Count; i++)
            mask |= 1 << (int)permissions[i];
        return mask;
    }

    private IPluginWorldContext WrapWorldForPlugin(LoadedPluginRecord rec, IPluginWorldContext rawWorld)
    {
        if (rec.Config.IsolationMode == PluginIsolationMode.TrustedInProcess)
            return rawWorld;

        if (rawWorld is RestrictedPluginWorldProxy existingProxy &&
            existingProxy.PluginId.Equals(rec.Instance.Id, StringComparison.OrdinalIgnoreCase))
        {
            return existingProxy;
        }

        int mask = ComputePermissionMask(rec.Config.Permissions);
        if (ReferenceEquals(rec.CachedRawWorld, rawWorld) && rec.CachedRestrictedProxy != null)
        {
            if (rec.CachedPermissionMask != mask)
            {
                rec.CachedRestrictedProxy.UpdatePermissions(rec.Config.Permissions);
                rec.CachedPermissionMask = mask;
            }
            return rec.CachedRestrictedProxy;
        }

        var proxy = new RestrictedPluginWorldProxy(
            rec.Instance.Id,
            rawWorld,
            rec.Config.Permissions,
            msg =>
            {
                if (_loadLogs.Count < 256 && (_loadLogs.Count == 0 || _loadLogs[^1] != msg))
                    _loadLogs.Add(msg);
            });
        rec.CachedRawWorld = rawWorld;
        rec.CachedRestrictedProxy = proxy;
        rec.CachedPermissionMask = mask;
        return proxy;
    }

    public void DispatchUpdate(float dt, IPluginWorldContext world)
    {
        foreach (var rec in _records)
        {
            if (!rec.Config.Enabled || rec.Context == null) continue;
            rec.Context.World = WrapWorldForPlugin(rec, world);
            rec.Instance.OnUpdate(dt);
        }
        foreach (var sys in _systems)
            sys.OnUpdate(dt, world);
    }

    public void DispatchDrawWorld(IPluginWorldContext world)
    {
        foreach (var rec in _records)
        {
            if (!rec.Config.Enabled || rec.Context == null) continue;
            rec.Context.World = WrapWorldForPlugin(rec, world);
            rec.Instance.OnDrawWorld();
        }
    }

    public void SetViewportRect(float screenX, float screenY, float drawW, float drawH)
    {
        foreach (var rec in _records)
        {
            if (rec.Context == null) continue;
            rec.Context.ViewportScreenX = screenX;
            rec.Context.ViewportScreenY = screenY;
            rec.Context.ViewportDrawW = drawW;
            rec.Context.ViewportDrawH = drawH;
        }
    }

    public void DispatchDrawUI(IPluginWorldContext world)
    {
        foreach (var rec in _records)
        {
            if (!rec.Config.Enabled || rec.Context == null) continue;
            if (!rec.Context.HasPermission(PluginPermission.CustomUi)) continue;
            rec.Context.World = WrapWorldForPlugin(rec, world);
            rec.Instance.OnDrawUI();
        }
    }

    public void DispatchEntityCollide(RuntimeEntity a, RuntimeEntity b, IPluginWorldContext world)
    {
        foreach (var rec in _records)
        {
            if (!rec.Config.Enabled || rec.Context == null) continue;
            rec.Context.World = WrapWorldForPlugin(rec, world);
            rec.Instance.OnEntityCollide(a, b);
        }
    }

    public void DispatchSave(IDictionary<string, string> saveData, IPluginWorldContext world)
    {
        foreach (var rec in _records)
        {
            if (!rec.Config.Enabled || rec.Context == null) continue;
            if (!rec.Context.HasPermission(PluginPermission.SaveData)) continue;
            rec.Context.World = WrapWorldForPlugin(rec, world);
            var scoped = new Dictionary<string, string>();
            rec.Instance.OnSave(scoped);
            string prefix = rec.Instance.Id + ":";
            foreach (var kv in scoped)
                saveData[prefix + kv.Key] = kv.Value;
        }
    }

    public void DispatchLoad(IReadOnlyDictionary<string, string>? saveData, IPluginWorldContext world)
    {
        if (saveData == null) return;
        foreach (var rec in _records)
        {
            if (!rec.Config.Enabled || rec.Context == null) continue;
            if (!rec.Context.HasPermission(PluginPermission.SaveData)) continue;
            rec.Context.World = WrapWorldForPlugin(rec, world);
            string prefix = rec.Instance.Id + ":";
            var scoped = new Dictionary<string, string>();
            foreach (var kv in saveData)
            {
                if (kv.Key.StartsWith(prefix, StringComparison.Ordinal))
                    scoped[kv.Key[prefix.Length..]] = kv.Value;
            }
            rec.Instance.OnLoad(scoped);
        }
    }

    public void DrawPluginWindows()
    {
        foreach (var rec in _records)
        {
            if (!rec.Config.Enabled || rec.Context == null) continue;
            if (!rec.Context.HasPermission(PluginPermission.CustomUi)) continue;
            bool open = IsWindowOpen(rec.Instance.Id);
            if (open)
            {
                rec.Instance.OnDrawCustomEditorWindow(ref open);
                _windowOpenStates[rec.Instance.Id] = open;
            }
        }
    }
}
