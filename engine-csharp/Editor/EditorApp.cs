using System.Globalization;
using System.Numerics;
using System.Text.Json;
using ImGuiNET;
using MakerForge2D.Core;
using MakerForge2D.Models;
using Raylib_cs;
using rlImGui_cs;

namespace MakerForge2D.Editor;

public enum EditorMode { MapMode, EventMode, PhysicsMode }
public enum PaintTool { Brush, Fill, Eraser }
public enum WorkspaceTab { Viewport, GameSystem, SystemUI, Tileset, TermType, Sprite2D }

public class EditorApp
{
    private string _projectRoot;
    private readonly string _projectsBaseDir;
    private readonly string _sampleTemplateRoot;
    private ProjectConfig _project = null!;
    private Dictionary<string, MapData> _allMaps = new();
    private MapData _currentMap = null!;
    private Dictionary<string, BehaviorData> _behaviors = new();
    private List<CommonEventData> _commonEvents = new();
    private CustomDatabaseData _database = null!;

    private WorkspaceTab _activeTab = WorkspaceTab.Viewport;
    private GameSystemConfig _gameSystem = new();
    private int _gameSystemSectionIdx = 0;
    private SystemUiConfig _systemUi = new();
    private TermTypeConfig _termTypes = new();
    private List<Sprite2DAsset> _sprites = new();

    private EditorMode _mode = EditorMode.MapMode;
    private PaintTool _tool = PaintTool.Brush;
    private int _selectedLayerIdx = 0;
    private int _selectedTileId = 1;
    private string _selectedPrefabId = "prefab_totem";
    private string? _selectedEntityId;

    // Collapsible docks
    private bool _leftDockCollapsed = false;
    private bool _rightDockCollapsed = false;

    private bool _isPlaying = false;
    private RuntimeWorld? _runtime;

    private readonly PluginManager _pluginManager = new();
    private readonly PluginManagerWindow _pluginManagerWindow = new();
    private readonly DatabaseEditorWindow _databaseWindow = new();
    private readonly AddCommandModal _addCmdModal = new();
    private readonly ExternalImporterModal _externalImporterModal = new();
    private Dictionary<string, ExternalVfxSkillPackage> _vfxPackages = new(StringComparer.OrdinalIgnoreCase);
    private ProjectHotReloader? _hotReloader;
    private ResourceManagerWindow _resourceManager = null!;
    private readonly AudioManager _audioManager = new();
    private ParticleSystemState _particleSystem = ParticleSystemState.CreateDefault();

    private bool _showDatabaseModal = false;
    private bool _showPluginManagerModal = false;
    private bool _showResourceModal = false;
    private bool _showCommonEventsModal = false;
    private bool _showEntityPropsModal = false;
    private bool _showMapPropsModal = false;
    private bool _showHelpModal = false;
    private bool _showNewProjectModal = false;
    private bool _showLoadProjectModal = false;
    private bool _showSaveAsModal = false;
    private bool _showExternalImporterModal = false;
    private readonly List<string> _recentProjects = new();
    private string _projectFolderInput = "MyAdventureGame";
    private string _projectTitleInput = "My Adventure Game";
    private int _newProjWidth = 800;
    private int _newProjHeight = 544;
    private int _newProjTileSize = 32;
    private bool _newProjIncludeStarter = true;
    private string? _projectModalError;
    private List<ProjectEntryInfo> _availableProjects = new();
    private List<string> _selectedProjectTree = new();
    private string? _statusBanner;
    private float _statusBannerTimer = 0f;

    private float _contextWorldX = 0f, _contextWorldY = 0f;
    private string _newTermInput = string.Empty;
    private int _selectedCommonEventIdx = 0;

    private RenderTexture2D _viewportTarget;
    private static RenderTexture2D _sharedLightMap;
    private const int ViewportW = 800;
    private const int ViewportH = 544;

    private static readonly (int Id, string Name, Color Color)[] TilePalette =
    {
        (0, "Grass", new Color(64, 145, 86, 255)),
        (1, "Dirt Path", new Color(161, 122, 82, 255)),
        (2, "Water", new Color(45, 118, 189, 255)),
        (3, "Stone Wall", new Color(92, 102, 115, 255)),
        (4, "Wood Floor", new Color(138, 94, 54, 255)),
    };

    private static readonly (string PrefabId, string Label, Color Color)[] PrefabPalette =
    {
        ("prefab_player", "Player", new Color(56, 189, 248, 255)),
        ("prefab_totem", "Trap Totem", new Color(249, 115, 22, 255)),
        ("prefab_slime", "Slime NPC", new Color(163, 230, 53, 255)),
        ("prefab_chest", "Chest Event", new Color(250, 204, 21, 255)),
    };

    public EditorApp(string projectRoot)
    {
        _projectRoot = Path.GetFullPath(projectRoot);
        _sampleTemplateRoot = Path.GetFullPath(projectRoot);
        _projectsBaseDir = Path.Combine(AppContext.BaseDirectory, "Projects");
        Directory.CreateDirectory(_projectsBaseDir);
    }

    public void Run()
    {
        Raylib.SetConfigFlags(ConfigFlags.ResizableWindow);
        Raylib.InitWindow(1440, 860, "MakerForge 2D - Hybrid RPG Maker & GameMaker Studio");
        Raylib.SetTargetFPS(60);

        rlImGui.Setup(true);
        ImGui.GetIO().ConfigFlags |= ImGuiConfigFlags.DockingEnable;

        _viewportTarget = Raylib.LoadRenderTexture(ViewportW, ViewportH);
        _audioManager.Initialize(_projectRoot);
        _resourceManager = new ResourceManagerWindow(_projectRoot);
        _resourceManager.Initialize();
        LoadProjectData();
        RestartHotReloader();

        while (!Raylib.WindowShouldClose())
        {
            float dt = Raylib.GetFrameTime();

            if (_statusBannerTimer > 0f)
            {
                _statusBannerTimer -= dt;
                if (_statusBannerTimer <= 0f) _statusBanner = null;
            }

            ProcessHotReloadQueue();
            _audioManager.Update(dt, _systemUi.BgmVolume, _systemUi.SfxVolume);
            _resourceManager.UpdateAnimationPreview(dt);
            if (_isPlaying && _runtime != null)
            {
                _runtime.Update(dt);
            }

            RenderViewportToTexture();

            Raylib.BeginDrawing();
            Raylib.ClearBackground(new Color(18, 22, 30, 255));

            rlImGui.Begin();
            DrawEditorLayout();
            rlImGui.End();

            Raylib.EndDrawing();
        }

        _hotReloader?.Dispose();
        _audioManager.Dispose();
        _resourceManager.Dispose();
        DisposeSharedRenderTargets();
        Raylib.UnloadRenderTexture(_viewportTarget);
        rlImGui.Shutdown();
        Raylib.CloseWindow();
    }

    private void LoadProjectData()
    {
        ProjectMigrator.MigrateProjectIfNeeded(_projectRoot);
        _allMaps.Clear();
        _behaviors.Clear();
        _selectedEntityId = null;

        _project = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "project.json"), () => new ProjectConfig());
        _currentMap = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "data", "maps", "map_01.json"), CreateDefaultMap);
        _allMaps[_currentMap.Id] = _currentMap;

        var mapsDir = Path.Combine(_projectRoot, "data", "maps");
        foreach (var file in Directory.GetFiles(mapsDir, "*.json"))
        {
            if (file.EndsWith(".external.json", StringComparison.OrdinalIgnoreCase)) continue;
            var m = JsonStorage.LoadOrCreate(file, () => _currentMap);
            _allMaps[m.Id] = m;
        }
        if (_allMaps.TryGetValue(_project.StartMapId, out var startMap))
            _currentMap = startMap;

        _vfxPackages.Clear();
        var vfxDir = Path.Combine(_projectRoot, "data", "vfx");
        if (Directory.Exists(vfxDir))
        {
            foreach (var vf in Directory.GetFiles(vfxDir, "*.vfx.json"))
            {
                try
                {
                    var pkg = JsonSerializer.Deserialize<ExternalVfxSkillPackage>(File.ReadAllText(vf), JsonStorage.Options);
                    if (pkg != null && !string.IsNullOrWhiteSpace(pkg.SkillId))
                        _vfxPackages[pkg.SkillId] = pkg;
                }
                catch { /* ignore malformed external vfx file */ }
            }
        }

        _database = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "data", "database", "custom_database.json"), CreateDefaultDatabase);
        _commonEvents = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "data", "common_events.json"), CreateDefaultCommonEvents);
        _systemUi = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "data", "system_ui.json"), () => new SystemUiConfig());
        _gameSystem = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "data", "game_system.json"), () => new GameSystemConfig());
        if (_systemUi.Hud != null) _gameSystem.Hud = _systemUi.Hud;
        else _systemUi.Hud = _gameSystem.Hud;
        _particleSystem = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "data", "particles.json"), ParticleSystemState.CreateDefault);
        _termTypes = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "data", "term_types.json"), () => new TermTypeConfig());
        _sprites = JsonStorage.LoadOrCreate(Path.Combine(_projectRoot, "data", "sprites2d.json"), () => new List<Sprite2DAsset>
        {
            new() { Id = "spr_player", Name = "Hero Knight" },
            new() { Id = "spr_totem", Name = "Flame Totem" },
            new() { Id = "spr_slime", Name = "Forest Slime" },
            new() { Id = "spr_chest", Name = "Treasure Chest" },
        });

        var behaviorDir = Path.Combine(_projectRoot, "data", "behaviors");
        Directory.CreateDirectory(behaviorDir);
        var behaviorFiles = Directory.GetFiles(behaviorDir, "*.json");
        if (behaviorFiles.Length == 0 && string.Equals(_projectRoot, _sampleTemplateRoot, StringComparison.OrdinalIgnoreCase))
        {
            var totemBehavior = JsonStorage.LoadOrCreate(Path.Combine(behaviorDir, "behavior_totem.json"), CreateDefaultTotemBehavior);
            var chestBehavior = JsonStorage.LoadOrCreate(Path.Combine(behaviorDir, "behavior_chest.json"), CreateDefaultChestBehavior);
            _behaviors[totemBehavior.BehaviorId] = totemBehavior;
            _behaviors[chestBehavior.BehaviorId] = chestBehavior;
        }
        else
        {
            foreach (var file in behaviorFiles)
            {
                var loaded = JsonStorage.LoadOrCreate(file, () => new BehaviorData());
                if (!string.IsNullOrEmpty(loaded.BehaviorId))
                    _behaviors[loaded.BehaviorId] = loaded;
            }
        }

        if (_currentMap.Entities.Count > 0)
            _selectedEntityId = _currentMap.Entities[0].InstanceId;

        _pluginManager.AttachProjectAndReload(
            Path.Combine(AppContext.BaseDirectory, "plugins"),
            _projectRoot,
            _database);

        Raylib.SetWindowTitle($"MakerForge 2D - {_project.Name} [{Path.GetFileName(_projectRoot)}]");
        RecordRecentProject(_projectRoot);
    }

    private void RecordRecentProject(string projectPath)
    {
        var full = Path.GetFullPath(projectPath);
        _recentProjects.RemoveAll(p => string.Equals(p, full, StringComparison.OrdinalIgnoreCase));
        _recentProjects.Insert(0, full);
        if (_recentProjects.Count > 5) _recentProjects.RemoveRange(5, _recentProjects.Count - 5);
    }

    private void SwitchProjectRoot(string newProjectRoot)
    {
        _isPlaying = false;
        _runtime = null;
        _audioManager.StopSceneAudio();
        _projectRoot = Path.GetFullPath(newProjectRoot);
        _audioManager.SetProjectRoot(_projectRoot);
        _resourceManager.Dispose();
        _resourceManager = new ResourceManagerWindow(_projectRoot);
        _resourceManager.Initialize();
        LoadProjectData();
        RestartHotReloader();
    }

    private void RestartHotReloader()
    {
        _hotReloader?.Dispose();
        _hotReloader = new ProjectHotReloader(_projectRoot);
    }

    private void ProcessHotReloadQueue()
    {
        if (_hotReloader == null) return;
        var events = _hotReloader.DrainReadyEvents();
        if (events.Count == 0) return;

        foreach (var ev in events)
        {
            try
            {
                if (ev.Kind == HotReloadFileKind.Png)
                {
                    var rel = _resourceManager.ReloadTextureByPath(ev.FullPath);
                    if (rel != null)
                        ShowToast($"Hot-Reloaded Texture: {rel}");
                }
                else if (ev.Kind == HotReloadFileKind.Audio)
                {
                    var rel = _audioManager.ReloadAudioByPath(ev.FullPath);
                    if (rel != null)
                        ShowToast($"Hot-Reloaded Audio: {rel}");
                }
                else if (ev.Kind == HotReloadFileKind.Json)
                {
                    string rel = ev.RelativePath;
                    if (rel.StartsWith("data/maps/", StringComparison.OrdinalIgnoreCase) &&
                        rel.EndsWith(".external.json", StringComparison.OrdinalIgnoreCase))
                    {
                        var pkg = JsonSerializer.Deserialize<ExternalMapPackage>(File.ReadAllText(ev.FullPath), JsonStorage.Options);
                        if (pkg != null)
                        {
                            string safeId = SecurityGuard.SanitizeIdentifier(pkg.MapId, Path.GetFileNameWithoutExtension(ev.FullPath).Replace(".external", ""));
                            var converted = ExternalAssetImporter.ConvertExternalMapToMapData(pkg, safeId);
                            _allMaps[converted.Id] = converted;
                            if (_currentMap.Id == converted.Id) _currentMap = converted;
                            ShowToast($"Hot-Reloaded External Map: {converted.Name}");
                        }
                    }
                    else if (rel.StartsWith("data/maps/", StringComparison.OrdinalIgnoreCase))
                    {
                        var loadedMap = JsonSerializer.Deserialize<MapData>(File.ReadAllText(ev.FullPath), JsonStorage.Options);
                        if (loadedMap != null && !string.IsNullOrWhiteSpace(loadedMap.Id))
                        {
                            _allMaps[loadedMap.Id] = loadedMap;
                            if (_currentMap.Id == loadedMap.Id) _currentMap = loadedMap;
                            ShowToast($"Hot-Reloaded Map: {loadedMap.Name}");
                        }
                    }
                    else if (rel.StartsWith("data/vfx/", StringComparison.OrdinalIgnoreCase))
                    {
                        var pkg = JsonSerializer.Deserialize<ExternalVfxSkillPackage>(File.ReadAllText(ev.FullPath), JsonStorage.Options);
                        if (pkg != null && !string.IsNullOrWhiteSpace(pkg.SkillId))
                        {
                            string safeId = SecurityGuard.SanitizeIdentifier(pkg.SkillId, "vfx_skill");
                            _vfxPackages[safeId] = pkg;
                            _resourceManager.RegisterImportedVfx(safeId, pkg.SkillName, $"{safeId}_vfx.png", pkg.Animation);
                            ShowToast($"Hot-Reloaded VFX/Skill: {pkg.SkillName}");
                        }
                    }
                    else if (rel.Equals("data/database/custom_database.json", StringComparison.OrdinalIgnoreCase))
                    {
                        var db = JsonSerializer.Deserialize<CustomDatabaseData>(File.ReadAllText(ev.FullPath), JsonStorage.Options);
                        if (db != null)
                        {
                            _database = db;
                            ShowToast("Hot-Reloaded Custom Database");
                        }
                    }
                    else if (rel.Equals("data/game_system.json", StringComparison.OrdinalIgnoreCase))
                    {
                        var gs = JsonSerializer.Deserialize<GameSystemConfig>(File.ReadAllText(ev.FullPath), JsonStorage.Options);
                        if (gs != null)
                        {
                            _gameSystem = gs;
                            _systemUi.Hud = gs.Hud;
                            ShowToast("Hot-Reloaded Game System");
                        }
                    }
                    else if (rel.Equals("data/system_ui.json", StringComparison.OrdinalIgnoreCase))
                    {
                        var su = JsonSerializer.Deserialize<SystemUiConfig>(File.ReadAllText(ev.FullPath), JsonStorage.Options);
                        if (su != null)
                        {
                            _systemUi = su;
                            if (su.Hud != null) _gameSystem.Hud = su.Hud;
                            ShowToast("Hot-Reloaded System UI");
                        }
                    }
                    else if (rel.Equals("data/particles.json", StringComparison.OrdinalIgnoreCase))
                    {
                        var ps = JsonSerializer.Deserialize<ParticleSystemState>(File.ReadAllText(ev.FullPath), JsonStorage.Options);
                        if (ps != null)
                        {
                            _particleSystem = ps;
                            ShowToast("Hot-Reloaded Particle Presets");
                        }
                    }
                    else if (rel.StartsWith("data/behaviors/", StringComparison.OrdinalIgnoreCase))
                    {
                        var beh = JsonSerializer.Deserialize<BehaviorData>(File.ReadAllText(ev.FullPath), JsonStorage.Options);
                        if (beh != null && !string.IsNullOrWhiteSpace(beh.BehaviorId))
                        {
                            _behaviors[beh.BehaviorId] = beh;
                            ShowToast($"Hot-Reloaded Behavior: {beh.Name}");
                        }
                    }
                }
            }
            catch
            {
                // Ignore transient partial-write errors; FileSystemWatcher will re-trigger if modified again.
            }
        }
    }

    private void SaveAllData()
    {
        ProjectScaffolder.EnsureProjectFolderTree(_projectRoot);
        JsonStorage.Save(Path.Combine(_projectRoot, "project.json"), _project);
        foreach (var map in _allMaps.Values)
        {
            var safeMapId = SecurityGuard.SanitizeIdentifier(map.Id, "map_01");
            JsonStorage.Save(Path.Combine(_projectRoot, "data", "maps", $"{safeMapId}.json"), map);
        }
        _systemUi.Hud = _gameSystem.Hud;
        JsonStorage.Save(Path.Combine(_projectRoot, "data", "database", "custom_database.json"), _database);
        JsonStorage.Save(Path.Combine(_projectRoot, "data", "common_events.json"), _commonEvents);
        JsonStorage.Save(Path.Combine(_projectRoot, "data", "system_ui.json"), _systemUi);
        JsonStorage.Save(Path.Combine(_projectRoot, "data", "game_system.json"), _gameSystem);
        JsonStorage.Save(Path.Combine(_projectRoot, "data", "particles.json"), _particleSystem);
        JsonStorage.Save(Path.Combine(_projectRoot, "data", "term_types.json"), _termTypes);
        JsonStorage.Save(Path.Combine(_projectRoot, "data", "sprites2d.json"), _sprites);
        _resourceManager.SaveMetadata();
        foreach (var b in _behaviors.Values)
        {
            var safeBehaviorId = SecurityGuard.SanitizeIdentifier(b.BehaviorId, "behavior_entry");
            JsonStorage.Save(Path.Combine(_projectRoot, "data", "behaviors", $"{safeBehaviorId}.json"), b);
        }

        ShowToast($"Saved project to '{Path.GetFileName(_projectRoot)}/'");
    }

    private void ShowToast(string msg)
    {
        _statusBanner = msg;
        _statusBannerTimer = 4.5f;
    }

    private void OpenLoadProjectModal()
    {
        _availableProjects = ProjectScaffolder.ListAvailableProjects(_projectsBaseDir, _sampleTemplateRoot);
        _selectedProjectTree = ProjectScaffolder.GetFolderTreePreview(_projectRoot);
        _projectModalError = null;
        _showLoadProjectModal = true;
    }

    private void DrawMainMenuBar()
    {
        if (!ImGui.BeginMainMenuBar()) return;

        if (ImGui.BeginMenu("File"))
        {
            if (ImGui.MenuItem("New Project...", "Ctrl+N"))
            {
                _projectModalError = null;
                _projectFolderInput = $"Project_{DateTime.Now:HHmm}";
                _projectTitleInput = "New 2D Game";
                _showNewProjectModal = true;
            }
            if (ImGui.MenuItem("Load...", "Ctrl+O"))
            {
                OpenLoadProjectModal();
            }
            if (ImGui.BeginMenu("Recent Projects"))
            {
                if (_recentProjects.Count == 0)
                {
                    ImGui.TextDisabled("No recent projects");
                }
                else
                {
                    foreach (var recentPath in _recentProjects.ToList())
                    {
                        var folderLabel = Path.GetFileName(recentPath);
                        if (ImGui.MenuItem($"{folderLabel}/##rec_{recentPath}"))
                        {
                            if (Directory.Exists(recentPath))
                                SwitchProjectRoot(recentPath);
                            else
                                ShowToast($"Missing folder: {folderLabel}");
                        }
                    }
                    ImGui.Separator();
                    if (ImGui.MenuItem("Clear Recent Projects"))
                        _recentProjects.Clear();
                }
                ImGui.EndMenu();
            }
            if (ImGui.MenuItem("Save", "Ctrl+S"))
            {
                SaveAllData();
            }
            if (ImGui.MenuItem("Save As...", "Ctrl+Shift+S"))
            {
                _projectModalError = null;
                _projectFolderInput = SecurityGuard.SanitizeProjectFolderName($"{Path.GetFileName(_projectRoot)}_Copy");
                _projectTitleInput = $"{_project.Name} Copy";
                _showSaveAsModal = true;
            }
            ImGui.Separator();
            if (ImGui.MenuItem("Export Source Package (.zip)..."))
            {
                SaveAllData();
                var outZip = Path.Combine(AppContext.BaseDirectory, "exports", $"{Path.GetFileName(_projectRoot)}_SourcePackage.zip");
                var (_, msg) = ProjectExporter.ExportSourcePackage(_projectRoot, outZip);
                ShowToast(msg);
            }
            if (ImGui.MenuItem("Export Standalone Game.exe..."))
            {
                SaveAllData();
                var outDir = Path.Combine(AppContext.BaseDirectory, "exports", "GameBuild");
                var csprojDir = Directory.GetCurrentDirectory();
                var (_, msg) = ProjectExporter.ExportStandaloneGameExe(csprojDir, _projectRoot, outDir);
                ShowToast(msg);
            }
            ImGui.EndMenu();
        }

        if (ImGui.BeginMenu("Edit"))
        {
            var sel = _currentMap.Entities.FirstOrDefault(e => e.InstanceId == _selectedEntityId);
            if (ImGui.MenuItem("Duplicate Selected Entity", null, false, sel != null) && sel != null)
            {
                var dup = CreateEntityFromPrefab(sel.PrefabId, sel.X + 24, sel.Y + 24);
                dup.Name = $"{sel.Name} Copy";
                _currentMap.Entities.Add(dup);
                _selectedEntityId = dup.InstanceId;
            }
            if (ImGui.MenuItem("Snap Selected to Tile Grid", null, false, sel != null) && sel != null)
            {
                int ts = _currentMap.TileSize;
                sel.X = MathF.Round(sel.X / ts) * ts;
                sel.Y = MathF.Round(sel.Y / ts) * ts;
            }
            ImGui.Separator();
            if (ImGui.MenuItem("Map Properties..."))
            {
                _showMapPropsModal = true;
            }
            ImGui.EndMenu();
        }

        if (ImGui.BeginMenu("Database"))
        {
            if (ImGui.MenuItem("Rich Custom Database", "F9")) _showDatabaseModal = true;
            if (ImGui.MenuItem("Global Common Events")) _showCommonEventsModal = true;
            ImGui.Separator();
            if (ImGui.MenuItem("Game System Editor (Start & Menus)")) _activeTab = WorkspaceTab.GameSystem;
            if (ImGui.MenuItem("Term Types & Vocabulary")) _activeTab = WorkspaceTab.TermType;
            ImGui.EndMenu();
        }

        if (ImGui.BeginMenu($"Plugin ({_pluginManager.EnabledPlugins.Count}/{_pluginManager.Plugins.Count})"))
        {
            if (ImGui.MenuItem("Plugin Manager...", "F10"))
                _showPluginManagerModal = true;
            if (ImGui.MenuItem("Reload All Plugins (.cs / .dll)"))
            {
                _pluginManager.ReloadPlugins();
                ShowToast($"Reloaded {_pluginManager.Records.Count} plugins");
            }
            ImGui.Separator();
            foreach (var rec in _pluginManager.Records)
            {
                string stateTag = rec.Config.Enabled ? "ON" : "OFF";
                if (ImGui.MenuItem($"[{stateTag}] {rec.Instance.Name} v{rec.Instance.Version}", null, false, rec.Config.Enabled))
                    _pluginManager.SetWindowOpen(rec.Instance.Id, true);
            }
            if (_pluginManager.Plugins.Count == 0)
                ImGui.TextDisabled("No plugins found in /plugins");
            ImGui.EndMenu();
        }

        if (ImGui.BeginMenu("Asset"))
        {
            if (ImGui.MenuItem("Resource & Animation Manager")) _showResourceModal = true;
            if (ImGui.MenuItem("Tileset Passability")) _activeTab = WorkspaceTab.Tileset;
            if (ImGui.MenuItem("Sprite2D Library")) _activeTab = WorkspaceTab.Sprite2D;
            ImGui.EndMenu();
        }

        if (ImGui.BeginMenu("View"))
        {
            if (ImGui.MenuItem("Toggle Left Dock (Scenes/Palette)", null, !_leftDockCollapsed))
                _leftDockCollapsed = !_leftDockCollapsed;
            if (ImGui.MenuItem("Toggle Right Dock (Inspector/Events)", null, !_rightDockCollapsed))
                _rightDockCollapsed = !_rightDockCollapsed;
            if (ImGui.MenuItem("Reset Dock Layout"))
            {
                _leftDockCollapsed = false;
                _rightDockCollapsed = false;
            }
            ImGui.EndMenu();
        }

        if (ImGui.BeginMenu("Help"))
        {
            if (ImGui.MenuItem("Controls & CallJson Architecture")) _showHelpModal = true;
            ImGui.EndMenu();
        }

        ImGui.EndMainMenuBar();
    }

    private void DrawEditorLayout()
    {
        DrawMainMenuBar();

        var vp = ImGui.GetMainViewport();
        float menuBarH = ImGui.GetFrameHeight();
        float toolbarH = 42f;
        float tabBarH = 34f;

        float leftW = _leftDockCollapsed ? 32f : 270f;
        float rightW = _rightDockCollapsed ? 32f : 360f;

        // 1. COMPACT MODE + PLAYTEST BAR
        ImGui.SetNextWindowPos(new Vector2(vp.WorkPos.X, vp.WorkPos.Y));
        ImGui.SetNextWindowSize(new Vector2(vp.WorkSize.X, toolbarH));
        ImGui.Begin("TopToolbar", ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove | ImGuiWindowFlags.NoScrollbar);

        DrawModeButton("Map Mode", EditorMode.MapMode);
        ImGui.SameLine();
        DrawModeButton("Event Mode", EditorMode.EventMode);
        ImGui.SameLine();
        DrawModeButton("Physics Collider", EditorMode.PhysicsMode);
        ImGui.SameLine(0, 20);

        if (!_isPlaying)
        {
            ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.10f, 0.55f, 0.30f, 1f));
            if (ImGui.Button("Playtest"))
            {
                _audioManager.StopPreview();
                _runtime = new RuntimeWorld(
                    _currentMap,
                    _behaviors,
                    _project,
                    _projectRoot,
                    _pluginManager,
                    _resourceManager.TilesetMeta,
                    _commonEvents,
                    _database,
                    _allMaps,
                    _gameSystem,
                    _systemUi,
                    _audioManager,
                    _particleSystem,
                    _resourceManager.SpriteMeta);
                _isPlaying = true;
            }
            ImGui.PopStyleColor();
        }
        else
        {
            ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.75f, 0.20f, 0.20f, 1f));
            if (ImGui.Button("Stop Playtest"))
            {
                _runtime?.ResetInventoryAndQuests();
                _isPlaying = false;
                _runtime = null;
                _audioManager.StopSceneAudio();
            }
            ImGui.PopStyleColor();

            if (_runtime != null)
            {
                ImGui.SameLine(0, 8);
                bool dbg = _runtime.ShowDebugOverlay;
                if (dbg) ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.85f, 0.55f, 0.12f, 1f));
                if (ImGui.Button(dbg ? "Debug Overlay [F3: ON]" : "Debug [F3]"))
                    _runtime.ShowDebugOverlay = !dbg;
                if (dbg) ImGui.PopStyleColor();
            }
        }

        ImGui.SameLine(0, 14);
        ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.16f, 0.44f, 0.68f, 1f));
        if (ImGui.Button("Import External Asset (Map / VFX)"))
        {
            _externalImporterModal.OnOpen();
            _showExternalImporterModal = true;
        }
        ImGui.PopStyleColor();

        ImGui.SameLine(0, 8);
        ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.32f, 0.28f, 0.62f, 1f));
        if (ImGui.Button("Plugins (F10)"))
            _showPluginManagerModal = !_showPluginManagerModal;
        ImGui.PopStyleColor();

        if (_hotReloader != null && _hotReloader.IsActive)
        {
            ImGui.SameLine(0, 12);
            ImGui.TextColored(new Vector4(0.35f, 0.90f, 0.65f, 1f),
                _hotReloader.ReloadCount > 0 ? $"[Hot-Reload: {_hotReloader.ReloadCount}]" : "[Hot-Reload: ON]");
        }

        if (_statusBanner != null)
        {
            ImGui.SameLine(0, 20);
            ImGui.TextColored(new Vector4(0.35f, 0.90f, 0.65f, 1f), _statusBanner);
        }

        if (Raylib.IsKeyPressed(KeyboardKey.F9)) _showDatabaseModal = !_showDatabaseModal;
        if (Raylib.IsKeyPressed(KeyboardKey.F10)) _showPluginManagerModal = !_showPluginManagerModal;

        bool ctrlHeld = Raylib.IsKeyDown(KeyboardKey.LeftControl) || Raylib.IsKeyDown(KeyboardKey.RightControl);
        bool shiftHeld = Raylib.IsKeyDown(KeyboardKey.LeftShift) || Raylib.IsKeyDown(KeyboardKey.RightShift);
        if (ctrlHeld && Raylib.IsKeyPressed(KeyboardKey.S))
        {
            if (shiftHeld)
            {
                _projectModalError = null;
                _projectFolderInput = SecurityGuard.SanitizeProjectFolderName($"{Path.GetFileName(_projectRoot)}_Copy");
                _projectTitleInput = $"{_project.Name} Copy";
                _showSaveAsModal = true;
            }
            else
            {
                SaveAllData();
            }
        }
        if (ctrlHeld && Raylib.IsKeyPressed(KeyboardKey.N))
        {
            _projectModalError = null;
            _projectFolderInput = $"Project_{DateTime.Now:HHmm}";
            _projectTitleInput = "New 2D Game";
            _showNewProjectModal = true;
        }
        if (ctrlHeld && Raylib.IsKeyPressed(KeyboardKey.O))
        {
            OpenLoadProjectModal();
        }
        ImGui.End();

        // 2. PAGE TABS BAR (Viewport | System UI | Tileset | Term Type | Sprite2D)
        ImGui.SetNextWindowPos(new Vector2(vp.WorkPos.X, vp.WorkPos.Y + toolbarH));
        ImGui.SetNextWindowSize(new Vector2(vp.WorkSize.X, tabBarH));
        ImGui.Begin("PageTabsBar", ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove | ImGuiWindowFlags.NoScrollbar);
        if (ImGui.BeginTabBar("WorkspacePageTabs"))
        {
            if (ImGui.BeginTabItem("Scene Viewport")) { _activeTab = WorkspaceTab.Viewport; ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Game System")) { _activeTab = WorkspaceTab.GameSystem; ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("System UI")) { _activeTab = WorkspaceTab.SystemUI; ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Tileset")) { _activeTab = WorkspaceTab.Tileset; ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Term Type")) { _activeTab = WorkspaceTab.TermType; ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Sprite2D")) { _activeTab = WorkspaceTab.Sprite2D; ImGui.EndTabItem(); }
            ImGui.EndTabBar();
        }
        ImGui.End();

        float bodyY = vp.WorkPos.Y + toolbarH + tabBarH;
        float bodyH = vp.WorkSize.Y - toolbarH - tabBarH;
        _ = menuBarH;

        if (_activeTab != WorkspaceTab.Viewport)
        {
            ImGui.SetNextWindowPos(new Vector2(vp.WorkPos.X, bodyY));
            ImGui.SetNextWindowSize(new Vector2(vp.WorkSize.X, bodyH));
            ImGui.Begin("PageTabContent", ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove);
            DrawSelectedPageTab();
            ImGui.End();

            DrawSharedModals();
            return;
        }

        // 3. LEFT DOCK (COLLAPSIBLE)
        ImGui.SetNextWindowPos(new Vector2(vp.WorkPos.X, bodyY));
        ImGui.SetNextWindowSize(new Vector2(leftW, bodyH));
        ImGui.Begin("LeftDock", ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove);
        if (_leftDockCollapsed)
        {
            if (ImGui.Button(">##expandLeft", new Vector2(18, 40)))
                _leftDockCollapsed = false;
        }
        else
        {
            ImGui.TextDisabled("SCENES & PALETTE");
            ImGui.SameLine(leftW - 36);
            if (ImGui.SmallButton("<##collapseLeft"))
                _leftDockCollapsed = true;
            ImGui.Separator();

            DrawLeftDockContent();
        }
        ImGui.End();

        // 4. CENTER VIEWPORT
        float centerW = vp.WorkSize.X - leftW - rightW;
        ImGui.SetNextWindowPos(new Vector2(vp.WorkPos.X + leftW, bodyY));
        ImGui.SetNextWindowSize(new Vector2(centerW, bodyH));
        ImGui.Begin(_isPlaying ? "Playtest Viewport (WASD + E/Space)" : "Viewport", ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove | ImGuiWindowFlags.NoCollapse);

        var imgPos = ImGui.GetCursorScreenPos();
        var avail = ImGui.GetContentRegionAvail();
        float scale = MathF.Min(avail.X / ViewportW, avail.Y / ViewportH);
        int drawW = Math.Max(1, (int)(ViewportW * scale));
        int drawH = Math.Max(1, (int)(ViewportH * scale));

        rlImGui.ImageRect(_viewportTarget.Texture, drawW, drawH, new Rectangle(0, 0, ViewportW, -ViewportH));

        if (_isPlaying && _runtime != null)
        {
            _pluginManager.SetViewportRect(imgPos.X, imgPos.Y, drawW, drawH);
            _pluginManager.DispatchDrawUI(_runtime);
        }

        if (!_isPlaying && ImGui.IsItemHovered())
        {
            var mouse = ImGui.GetMousePos();
            float vx = (mouse.X - imgPos.X) / scale;
            float vy = (mouse.Y - imgPos.Y) / scale;
            HandleViewportInteraction(vx, vy);

            if (ImGui.IsMouseClicked(ImGuiMouseButton.Right))
            {
                _contextWorldX = vx;
                _contextWorldY = vy;
                var hitRight = _currentMap.Entities.FirstOrDefault(e =>
                    vx >= e.X && vx <= e.X + e.PhysicsOverride.Width &&
                    vy >= e.Y && vy <= e.Y + e.PhysicsOverride.Height);
                if (hitRight != null) _selectedEntityId = hitRight.InstanceId;
                ImGui.OpenPopup("ViewportContextMenu");
            }
        }

        DrawViewportContextMenu();
        ImGui.End();

        // 5. RIGHT DOCK (COLLAPSIBLE)
        ImGui.SetNextWindowPos(new Vector2(vp.WorkPos.X + leftW + centerW, bodyY));
        ImGui.SetNextWindowSize(new Vector2(rightW, bodyH));
        ImGui.Begin("RightDock", ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove);
        if (_rightDockCollapsed)
        {
            if (ImGui.Button("<##expandRight", new Vector2(18, 40)))
                _rightDockCollapsed = false;
        }
        else
        {
            if (ImGui.SmallButton(">##collapseRight"))
                _rightDockCollapsed = true;
            ImGui.SameLine();
            ImGui.TextDisabled("INSPECTOR & EVENT SHEET");
            ImGui.Separator();
            DrawInspectorPanel();
        }
        ImGui.End();

        DrawSharedModals();
    }

    private void DrawSharedModals()
    {
        var sel = _currentMap.Entities.FirstOrDefault(e => e.InstanceId == _selectedEntityId);
        _addCmdModal.Draw(_projectRoot, sel, _behaviors, _commonEvents, _pluginManager);
        DrawEntityPropertiesModal();
        DrawMapPropertiesModal();
        if (_showDatabaseModal) _databaseWindow.DrawWindow(ref _showDatabaseModal, _database, _resourceManager, _audioManager);
        if (_showPluginManagerModal) _pluginManagerWindow.Draw(ref _showPluginManagerModal, _pluginManager, _projectRoot, ShowToast);
        if (_showResourceModal) _resourceManager.DrawWindow(ref _showResourceModal, _audioManager);
        if (_showCommonEventsModal) DrawCommonEventsModal();
        if (_showHelpModal) DrawHelpModal();
        if (_showNewProjectModal) DrawNewProjectModal();
        if (_showLoadProjectModal) DrawLoadProjectModal();
        if (_showSaveAsModal) DrawSaveAsModal();
        if (_showExternalImporterModal)
        {
            _externalImporterModal.Draw(
                ref _showExternalImporterModal,
                _projectRoot,
                _database,
                _resourceManager,
                _allMaps,
                _gameSystem,
                _vfxPackages,
                result =>
                {
                    if (result.ImportedMapId != null && _allMaps.TryGetValue(result.ImportedMapId, out var importedMap))
                    {
                        _currentMap = importedMap;
                        _selectedEntityId = importedMap.Entities.FirstOrDefault()?.InstanceId;
                        _activeTab = WorkspaceTab.Viewport;
                    }
                    ShowToast(result.Message);
                });
        }
        if (_isPlaying && _runtime != null && _runtime.ShowDebugOverlay)
            DrawPlaytestLiveDebugger(_runtime);
        _pluginManager.DrawPluginWindows();
    }

    private void DrawLeftDockContent()
    {
        ImGui.Text($"Map: {_currentMap.Name} ({_currentMap.Width}x{_currentMap.Height})");
        foreach (var map in _allMaps.Values)
        {
            if (ImGui.Selectable($"[Map] {map.Name} ({map.Id})", _currentMap.Id == map.Id))
            {
                _currentMap = map;
                _selectedEntityId = map.Entities.FirstOrDefault()?.InstanceId;
            }
        }

        ImGui.Spacing();
        ImGui.TextDisabled("TILE LAYERS");
        for (int i = 0; i < _currentMap.Layers.Count; i++)
        {
            var layer = _currentMap.Layers[i];
            bool selected = _selectedLayerIdx == i;
            if (ImGui.Selectable($"{layer.Name} {(layer.HasCollision ? "[Solid]" : "")}##layer{i}", selected))
                _selectedLayerIdx = i;
        }

        ImGui.Spacing();
        ImGui.Separator();
        ImGui.Spacing();

        if (_mode == EditorMode.MapMode)
        {
            ImGui.TextDisabled("TILE BRUSH & TOOLS");
            if (ImGui.RadioButton("Brush", _tool == PaintTool.Brush)) _tool = PaintTool.Brush;
            ImGui.SameLine();
            if (ImGui.RadioButton("Fill", _tool == PaintTool.Fill)) _tool = PaintTool.Fill;
            ImGui.SameLine();
            if (ImGui.RadioButton("Erase", _tool == PaintTool.Eraser)) _tool = PaintTool.Eraser;

            if (_selectedLayerIdx < _currentMap.Layers.Count)
            {
                bool autoTile = _currentMap.Layers[_selectedLayerIdx].AutoTileEnabled;
                if (ImGui.Checkbox("Auto-tile Connect", ref autoTile))
                    _currentMap.Layers[_selectedLayerIdx].AutoTileEnabled = autoTile;
            }

            ImGui.Spacing();
            foreach (var t in TilePalette)
            {
                var col = new Vector4(t.Color.R / 255f, t.Color.G / 255f, t.Color.B / 255f, 1f);
                ImGui.ColorButton($"##tc{t.Id}", col, ImGuiColorEditFlags.NoTooltip, new Vector2(18, 18));
                ImGui.SameLine();
                if (ImGui.Selectable($"{t.Name}##tile{t.Id}", _selectedTileId == t.Id))
                {
                    _selectedTileId = t.Id;
                    if (_tool == PaintTool.Eraser) _tool = PaintTool.Brush;
                }
            }
        }
        else
        {
            ImGui.TextDisabled("PREFAB PALETTE (Click Viewport)");
            foreach (var p in PrefabPalette)
            {
                var col = new Vector4(p.Color.R / 255f, p.Color.G / 255f, p.Color.B / 255f, 1f);
                ImGui.ColorButton($"##pc{p.PrefabId}", col, ImGuiColorEditFlags.NoTooltip, new Vector2(18, 18));
                ImGui.SameLine();
                if (ImGui.Selectable($"{p.Label}##pf{p.PrefabId}", _selectedPrefabId == p.PrefabId))
                    _selectedPrefabId = p.PrefabId;
            }
        }
    }

    private void DrawModeButton(string label, EditorMode target)
    {
        bool active = _mode == target;
        if (active) ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.22f, 0.45f, 0.85f, 1f));
        if (ImGui.Button(label)) _mode = target;
        if (active) ImGui.PopStyleColor();
    }

    private void HandleViewportInteraction(float vx, float vy)
    {
        int col = (int)(vx / _currentMap.TileSize);
        int row = (int)(vy / _currentMap.TileSize);

        if (_mode == EditorMode.MapMode)
        {
            if (col < 0 || col >= _currentMap.Width || row < 0 || row >= _currentMap.Height) return;
            var layer = _currentMap.Layers[_selectedLayerIdx];

            if (ImGui.IsMouseDown(ImGuiMouseButton.Left))
            {
                if (_tool == PaintTool.Brush)
                    layer.Tiles[row * _currentMap.Width + col] = _selectedTileId;
                else if (_tool == PaintTool.Eraser)
                    layer.Tiles[row * _currentMap.Width + col] = -1;
            }
            if (ImGui.IsMouseClicked(ImGuiMouseButton.Left) && _tool == PaintTool.Fill)
                FloodFill(layer, col, row, _selectedTileId);
            if (ImGui.IsMouseDown(ImGuiMouseButton.Right))
                layer.Tiles[row * _currentMap.Width + col] = -1;
        }
        else
        {
            if (ImGui.IsMouseClicked(ImGuiMouseButton.Left))
            {
                var hit = _currentMap.Entities.FirstOrDefault(e =>
                    vx >= e.X && vx <= e.X + e.PhysicsOverride.Width &&
                    vy >= e.Y && vy <= e.Y + e.PhysicsOverride.Height);

                if (hit != null)
                {
                    _selectedEntityId = hit.InstanceId;
                    if (ImGui.IsMouseDoubleClicked(ImGuiMouseButton.Left))
                        _showEntityPropsModal = true;
                }
                else if (_mode == EditorMode.EventMode)
                {
                    var newEnt = CreateEntityFromPrefab(_selectedPrefabId, vx - 14f, vy - 14f);
                    _currentMap.Entities.Add(newEnt);
                    _selectedEntityId = newEnt.InstanceId;
                }
            }
        }
    }

    private void DrawViewportContextMenu()
    {
        if (!ImGui.BeginPopup("ViewportContextMenu")) return;

        var hit = _currentMap.Entities.FirstOrDefault(e => e.InstanceId == _selectedEntityId &&
            _contextWorldX >= e.X && _contextWorldX <= e.X + e.PhysicsOverride.Width &&
            _contextWorldY >= e.Y && _contextWorldY <= e.Y + e.PhysicsOverride.Height);

        if (hit != null)
        {
            ImGui.TextDisabled($"Object: {hit.Name}");
            ImGui.Separator();
            if (ImGui.MenuItem("Open Properties (Double-Click)")) _showEntityPropsModal = true;
            if (ImGui.MenuItem("Add Event Command...")) _addCmdModal.Open();
            if (ImGui.MenuItem("Duplicate Object"))
            {
                var dup = CreateEntityFromPrefab(hit.PrefabId, hit.X + 24, hit.Y + 24);
                dup.Name = $"{hit.Name} Copy";
                _currentMap.Entities.Add(dup);
                _selectedEntityId = dup.InstanceId;
            }
            if (ImGui.MenuItem("Snap to Tile Grid"))
            {
                int ts = _currentMap.TileSize;
                hit.X = MathF.Round(hit.X / ts) * ts;
                hit.Y = MathF.Round(hit.Y / ts) * ts;
            }
            if (ImGui.MenuItem("Delete Object"))
            {
                _currentMap.Entities.Remove(hit);
                _selectedEntityId = null;
            }
        }
        else
        {
            ImGui.TextDisabled($"Screen ({_contextWorldX:0}, {_contextWorldY:0})");
            ImGui.Separator();
            if (ImGui.MenuItem("Create Trap Totem Here")) SpawnAtContext("prefab_totem");
            if (ImGui.MenuItem("Create Slime NPC Here")) SpawnAtContext("prefab_slime");
            if (ImGui.MenuItem("Create Chest Event Here")) SpawnAtContext("prefab_chest");
            ImGui.Separator();
            if (ImGui.MenuItem("Map Properties...")) _showMapPropsModal = true;
        }

        ImGui.EndPopup();
    }

    private void SpawnAtContext(string prefabId)
    {
        var ent = CreateEntityFromPrefab(prefabId, _contextWorldX - 14, _contextWorldY - 14);
        _currentMap.Entities.Add(ent);
        _selectedEntityId = ent.InstanceId;
    }

    private void DrawEntityPropertiesModal()
    {
        if (!_showEntityPropsModal) return;
        var ent = _currentMap.Entities.FirstOrDefault(e => e.InstanceId == _selectedEntityId);
        if (ent == null) { _showEntityPropsModal = false; return; }

        ImGui.SetNextWindowSize(new Vector2(440, 420), ImGuiCond.FirstUseEver);
        if (ImGui.Begin("Object Properties", ref _showEntityPropsModal))
        {
            string name = ent.Name;
            if (ImGui.InputText("Name", ref name, 64)) ent.Name = name;
            float x = ent.X, y = ent.Y;
            if (ImGui.DragFloat("Pixel X", ref x, 1f)) ent.X = x;
            if (ImGui.DragFloat("Pixel Y", ref y, 1f)) ent.Y = y;
            float footOff = ent.FootOffset;
            if (ImGui.DragFloat("Y-Sort Foot Offset", ref footOff, 1f, -128f, 128f)) ent.FootOffset = footOff;
            float w = ent.PhysicsOverride.Width, h = ent.PhysicsOverride.Height;
            if (ImGui.DragFloat("Width", ref w, 1f, 4f, 256f)) ent.PhysicsOverride.Width = w;
            if (ImGui.DragFloat("Height", ref h, 1f, 4f, 256f)) ent.PhysicsOverride.Height = h;
            bool isSolid = ent.PhysicsOverride.IsSolid;
            if (ImGui.Checkbox("Solid Collision", ref isSolid)) ent.PhysicsOverride.IsSolid = isSolid;
            bool isStatic = ent.PhysicsOverride.IsStatic;
            if (ImGui.Checkbox("Static Body", ref isStatic)) ent.PhysicsOverride.IsStatic = isStatic;

            ImGui.Separator();
            bool hasLight = ent.PointLight?.Enabled ?? false;
            if (ImGui.Checkbox("Enable 2D Point Light Emitter", ref hasLight))
            {
                ent.PointLight ??= new PointLightConfig { Color = "#fb923c", Radius = 140f, Intensity = 0.9f };
                ent.PointLight.Enabled = hasLight;
            }
            if (ent.PointLight is { Enabled: true } pl)
            {
                string lcol = pl.Color;
                if (ImGui.InputText("Light Color Hex", ref lcol, 16)) pl.Color = lcol;
                float lrad = pl.Radius;
                if (ImGui.SliderFloat("Light Radius", ref lrad, 16f, 480f)) pl.Radius = lrad;
                float lint = pl.Intensity;
                if (ImGui.SliderFloat("Light Intensity", ref lint, 0.1f, 1.5f)) pl.Intensity = lint;
                float lf = pl.FlickerSpeed;
                if (ImGui.SliderFloat("Flicker Speed", ref lf, 0f, 20f)) pl.FlickerSpeed = lf;
            }
        }
        ImGui.End();
    }

    private void DrawMapPropertiesModal()
    {
        if (!_showMapPropsModal) return;
        ImGui.SetNextWindowSize(new Vector2(520, 480), ImGuiCond.FirstUseEver);
        if (ImGui.Begin("Scene / Map Properties", ref _showMapPropsModal))
        {
            if (ImGui.BeginTabBar("MapPropsTabs"))
            {
                if (ImGui.BeginTabItem("General & Physics"))
                {
                    string mapName = _currentMap.Name;
                    if (ImGui.InputText("Scene Name", ref mapName, 64)) _currentMap.Name = mapName;
                    float gx = _currentMap.Physics.GravityX;
                    if (ImGui.InputFloat("Gravity X (px/s^2)", ref gx)) _currentMap.Physics.GravityX = gx;
                    float gy = _currentMap.Physics.GravityY;
                    if (ImGui.InputFloat("Gravity Y (Platformer)", ref gy)) _currentMap.Physics.GravityY = gy;
                    string bg = _currentMap.BackgroundColor;
                    if (ImGui.InputText("Viewport BG Hex", ref bg, 16)) _currentMap.BackgroundColor = bg;
                    bool ySort = _currentMap.YSortEnabled;
                    if (ImGui.Checkbox("Enable Y-Sorting (Interleaved Depth)", ref ySort))
                        _currentMap.YSortEnabled = ySort;

                    ImGui.Separator();
                    var weatherPresets = _particleSystem.Presets
                        .Where(p => p.Category == "weather" || p.EmitterMode == "area_fullscreen")
                        .ToList();
                    string curWeatherLabel = string.IsNullOrEmpty(_currentMap.WeatherPresetId)
                        ? "(None)"
                        : (weatherPresets.FirstOrDefault(p => p.Id == _currentMap.WeatherPresetId)?.Name ?? _currentMap.WeatherPresetId);
                    if (ImGui.BeginCombo("Weather Particle", curWeatherLabel))
                    {
                        if (ImGui.Selectable("(None)", string.IsNullOrEmpty(_currentMap.WeatherPresetId)))
                            _currentMap.WeatherPresetId = string.Empty;
                        foreach (var wp in weatherPresets)
                        {
                            if (ImGui.Selectable($"{wp.Name} ({wp.Id})", _currentMap.WeatherPresetId == wp.Id))
                                _currentMap.WeatherPresetId = wp.Id;
                        }
                        ImGui.EndCombo();
                    }
                    ImGui.EndTabItem();
                }

                if (ImGui.BeginTabItem("Camera"))
                {
                    var cam = _currentMap.Camera;
                    bool followPlayer = cam.FollowTarget == "player";
                    if (ImGui.Checkbox("Follow Player", ref followPlayer))
                        cam.FollowTarget = followPlayer ? "player" : "none";
                    bool clamp = cam.ClampToMapBounds;
                    if (ImGui.Checkbox("Clamp to Map Bounds", ref clamp))
                        cam.ClampToMapBounds = clamp;

                    ImGui.Separator();
                    ImGui.TextColored(new Vector4(0.22f, 0.74f, 0.97f, 1f), "Side Auto-Rolling & Scroll Loop");
                    if (ImGui.BeginCombo("Auto-Rolling Mode", cam.AutoScrollMode))
                    {
                        foreach (var mode in new[] { "none", "horizontal", "vertical", "both" })
                        {
                            if (ImGui.Selectable(mode, mode == cam.AutoScrollMode))
                                cam.AutoScrollMode = mode;
                        }
                        ImGui.EndCombo();
                    }
                    if (cam.AutoScrollMode is "horizontal" or "both")
                    {
                        float sx = cam.AutoScrollSpeedX;
                        if (ImGui.DragFloat("Auto-Roll Speed X (px/s)", ref sx, 2f, -400f, 400f))
                            cam.AutoScrollSpeedX = sx;
                    }
                    if (cam.AutoScrollMode is "vertical" or "both")
                    {
                        float sy = cam.AutoScrollSpeedY;
                        if (ImGui.DragFloat("Auto-Roll Speed Y (px/s)", ref sy, 2f, -400f, 400f))
                            cam.AutoScrollSpeedY = sy;
                    }
                    if (ImGui.BeginCombo("Map Scroll Loop", cam.ScrollLoopMode))
                    {
                        foreach (var lm in new[] { "none", "horizontal", "vertical", "both" })
                        {
                            if (ImGui.Selectable(lm, lm == cam.ScrollLoopMode))
                                cam.ScrollLoopMode = lm;
                        }
                        ImGui.EndCombo();
                    }
                    bool constrain = cam.ConstrainPlayerInAutoScroll;
                    if (ImGui.Checkbox("Keep Player Inside Rolling View", ref constrain))
                        cam.ConstrainPlayerInAutoScroll = constrain;

                    ImGui.Separator();
                    bool dzOn = cam.DeadzoneEnabled;
                    if (ImGui.Checkbox("Enable Camera Deadzone", ref dzOn)) cam.DeadzoneEnabled = dzOn;
                    if (cam.DeadzoneEnabled)
                    {
                        float dzW = cam.DeadzoneWidth;
                        if (ImGui.SliderFloat("Deadzone Width (px)", ref dzW, 0f, 400f)) cam.DeadzoneWidth = dzW;
                        float dzH = cam.DeadzoneHeight;
                        if (ImGui.SliderFloat("Deadzone Height (px)", ref dzH, 0f, 300f)) cam.DeadzoneHeight = dzH;
                    }

                    ImGui.Separator();
                    bool smOn = cam.SmoothingEnabled;
                    if (ImGui.Checkbox("Enable Follow Smoothing", ref smOn)) cam.SmoothingEnabled = smOn;
                    if (cam.SmoothingEnabled)
                    {
                        float smSpd = cam.SmoothingSpeed;
                        if (ImGui.SliderFloat("Smoothing Damping", ref smSpd, 0.5f, 25f)) cam.SmoothingSpeed = smSpd;
                    }
                    float lax = cam.LookAheadX;
                    if (ImGui.DragFloat("Look-Ahead X (px)", ref lax, 1f, -160f, 160f)) cam.LookAheadX = lax;
                    float lay = cam.LookAheadY;
                    if (ImGui.DragFloat("Look-Ahead Y (px)", ref lay, 1f, -160f, 160f)) cam.LookAheadY = lay;

                    ImGui.Separator();
                    bool snapOn = cam.SnapToGridEnabled;
                    if (ImGui.Checkbox("Snap Camera to Grid", ref snapOn)) cam.SnapToGridEnabled = snapOn;
                    if (cam.SnapToGridEnabled)
                    {
                        int gs = cam.SnapGridSize;
                        if (ImGui.InputInt("Snap Grid Size (px)", ref gs)) cam.SnapGridSize = Math.Max(1, gs);
                    }
                    bool pp = cam.PixelPerfect;
                    if (ImGui.Checkbox("Pixel-Perfect Rounding", ref pp)) cam.PixelPerfect = pp;
                    ImGui.EndTabItem();
                }

                if (ImGui.BeginTabItem("Parallax & Fog"))
                {
                    if (ImGui.Button("+ Add Parallax Layer"))
                    {
                        _currentMap.ParallaxLayers.Add(new ParallaxLayerConfig
                        {
                            Id = "px_" + Guid.NewGuid().ToString("N")[..5],
                            Name = $"Parallax {_currentMap.ParallaxLayers.Count + 1}",
                            Style = "Forest",
                            Enabled = true
                        });
                    }
                    for (int i = 0; i < _currentMap.ParallaxLayers.Count; i++)
                    {
                        var px = _currentMap.ParallaxLayers[i];
                        ImGui.PushID($"px_{i}");
                        bool en = px.Enabled;
                        if (ImGui.Checkbox("##en", ref en)) px.Enabled = en;
                        ImGui.SameLine();
                        string pname = px.Name;
                        if (ImGui.InputText("Name", ref pname, 48)) px.Name = pname;
                        string pstyle = px.Style;
                        if (ImGui.BeginCombo("Style", pstyle))
                        {
                            foreach (var st in new[] { "Forest", "Mountains", "Clouds", "Stars", "CavernMist" })
                            {
                                if (ImGui.Selectable(st, st == px.Style)) px.Style = st;
                            }
                            ImGui.EndCombo();
                        }
                        float sx = px.ScrollX, ax = px.AutoScrollX, op = px.Opacity;
                        if (ImGui.SliderFloat("Scroll X", ref sx, 0f, 1f)) px.ScrollX = sx;
                        if (ImGui.DragFloat("Auto Drift X", ref ax, 1f, -120f, 120f)) px.AutoScrollX = ax;
                        if (ImGui.SliderFloat("Opacity", ref op, 0.05f, 1f)) px.Opacity = op;
                        if (ImGui.SmallButton("Remove Layer"))
                        {
                            _currentMap.ParallaxLayers.RemoveAt(i);
                            ImGui.PopID();
                            break;
                        }
                        ImGui.Separator();
                        ImGui.PopID();
                    }

                    ImGui.TextColored(new Vector4(0.35f, 0.85f, 0.98f, 1f), "Foreground Fog Overlay");
                    var fog = _currentMap.FogLayer;
                    bool fogOn = fog.Enabled;
                    if (ImGui.Checkbox("Enable Foreground Fog", ref fogOn)) fog.Enabled = fogOn;
                    if (ImGui.BeginCombo("Fog Style", fog.Style))
                    {
                        foreach (var fs in new[] { "Sunbeams", "DriftingMist", "CaveVignette", "RainHaze" })
                        {
                            if (ImGui.Selectable(fs, fs == fog.Style)) fog.Style = fs;
                        }
                        ImGui.EndCombo();
                    }
                    string fcol = fog.Color;
                    if (ImGui.InputText("Fog Color Hex", ref fcol, 16)) fog.Color = fcol;
                    float fop = fog.Opacity;
                    if (ImGui.SliderFloat("Fog Opacity", ref fop, 0.05f, 0.8f)) fog.Opacity = fop;
                    float fsx = fog.SpeedX;
                    if (ImGui.DragFloat("Fog Drift X", ref fsx, 1f, -80f, 80f)) fog.SpeedX = fsx;
                    ImGui.EndTabItem();
                }

                if (ImGui.BeginTabItem("2D Lighting"))
                {
                    var lit = _currentMap.Lighting;
                    bool litOn = lit.Enabled;
                    if (ImGui.Checkbox("Enable Dynamic 2D Darkness & Lights", ref litOn)) lit.Enabled = litOn;
                    string acol = lit.AmbientColor;
                    if (ImGui.InputText("Ambient Darkness Color", ref acol, 16)) lit.AmbientColor = acol;
                    float aalpha = lit.AmbientAlpha;
                    if (ImGui.SliderFloat("Ambient Darkness Alpha", ref aalpha, 0f, 0.95f)) lit.AmbientAlpha = aalpha;
                    float glowMult = lit.ShaderGlowMultiplier;
                    if (ImGui.SliderFloat("Shader Glow Multiplier", ref glowMult, 0.4f, 2.2f)) lit.ShaderGlowMultiplier = glowMult;

                    ImGui.Separator();
                    ImGui.TextColored(new Vector4(0.98f, 0.8f, 0.35f, 1f), "Player Lantern / Point Light");
                    bool plOn = lit.PlayerLight.Enabled;
                    if (ImGui.Checkbox("Player Light Enabled", ref plOn)) lit.PlayerLight.Enabled = plOn;
                    string plCol = lit.PlayerLight.Color;
                    if (ImGui.InputText("Player Light Color", ref plCol, 16)) lit.PlayerLight.Color = plCol;
                    float plRad = lit.PlayerLight.Radius;
                    if (ImGui.SliderFloat("Player Light Radius", ref plRad, 24f, 480f)) lit.PlayerLight.Radius = plRad;
                    float plInt = lit.PlayerLight.Intensity;
                    if (ImGui.SliderFloat("Player Light Intensity", ref plInt, 0.1f, 1.5f)) lit.PlayerLight.Intensity = plInt;
                    ImGui.EndTabItem();
                }

                if (ImGui.BeginTabItem("Scene Audio"))
                {
                    var aud = _currentMap.Audio;
                    ImGui.TextColored(new Vector4(0.45f, 0.85f, 1f, 1f), "Background Music (Auto BGM)");
                    bool autoBgm = aud.AutoPlayBgm;
                    if (ImGui.Checkbox("Auto-Play BGM on Scene Enter", ref autoBgm)) aud.AutoPlayBgm = autoBgm;

                    var bgmTracks = _audioManager.ProjectAudioFiles.Where(a => a.Category == "bgm").ToList();
                    if (ImGui.BeginCombo("BGM Track Preset", string.IsNullOrEmpty(aud.BgmPath) ? "(None)" : Path.GetFileName(aud.BgmPath)))
                    {
                        foreach (var tr in bgmTracks)
                        {
                            if (ImGui.Selectable(tr.RelativePath, tr.RelativePath == aud.BgmPath))
                                aud.BgmPath = tr.RelativePath;
                        }
                        ImGui.EndCombo();
                    }
                    string bgmPath = aud.BgmPath;
                    if (ImGui.InputText("BGM Path", ref bgmPath, 160)) aud.BgmPath = bgmPath;
                    float bgmVol = aud.BgmVolume;
                    if (ImGui.SliderFloat("BGM Volume", ref bgmVol, 0f, 1f)) aud.BgmVolume = bgmVol;
                    float fadeIn = aud.FadeInSeconds;
                    if (ImGui.SliderFloat("Fade-In (sec)", ref fadeIn, 0f, 5f)) aud.FadeInSeconds = fadeIn;
                    if (ImGui.Button("Preview BGM")) _audioManager.PlayPreview(aud.BgmPath, true, aud.BgmVolume);
                    ImGui.SameLine();
                    if (ImGui.Button("Stop Preview##bgm")) _audioManager.StopPreview();

                    ImGui.Separator();
                    ImGui.TextColored(new Vector4(0.45f, 0.95f, 0.72f, 1f), "Ambient Background Sound (BGS)");
                    bool autoBgs = aud.AutoPlayBgs;
                    if (ImGui.Checkbox("Auto-Play Ambient BGS", ref autoBgs)) aud.AutoPlayBgs = autoBgs;

                    var bgsTracks = _audioManager.ProjectAudioFiles.Where(a => a.Category == "bgs").ToList();
                    if (ImGui.BeginCombo("BGS Track Preset", string.IsNullOrEmpty(aud.BgsPath) ? "(None)" : Path.GetFileName(aud.BgsPath)))
                    {
                        foreach (var tr in bgsTracks)
                        {
                            if (ImGui.Selectable(tr.RelativePath, tr.RelativePath == aud.BgsPath))
                                aud.BgsPath = tr.RelativePath;
                        }
                        ImGui.EndCombo();
                    }
                    string bgsPath = aud.BgsPath;
                    if (ImGui.InputText("BGS Path", ref bgsPath, 160)) aud.BgsPath = bgsPath;
                    float bgsVol = aud.BgsVolume;
                    if (ImGui.SliderFloat("BGS Volume", ref bgsVol, 0f, 1f)) aud.BgsVolume = bgsVol;
                    if (ImGui.Button("Preview BGS")) _audioManager.PlayPreview(aud.BgsPath, true, aud.BgsVolume);
                    ImGui.SameLine();
                    if (ImGui.Button("Stop Preview##bgs")) _audioManager.StopPreview();

                    ImGui.Separator();
                    bool fadeExit = aud.FadeOutBgmOnExit;
                    if (ImGui.Checkbox("Stop/Fade BGM if Target Scene has No Auto-BGM", ref fadeExit))
                        aud.FadeOutBgmOnExit = fadeExit;
                    ImGui.EndTabItem();
                }

                ImGui.EndTabBar();
            }
        }
        ImGui.End();
    }

    private void DrawCommonEventsModal()
    {
        ImGui.SetNextWindowSize(new Vector2(720, 440), ImGuiCond.FirstUseEver);
        if (!ImGui.Begin("Global Common Events (data/common_events.json)", ref _showCommonEventsModal))
        {
            ImGui.End();
            return;
        }

        ImGui.Columns(2, "CommonEventCols", true);
        ImGui.SetColumnWidth(0, 230);
        for (int i = 0; i < _commonEvents.Count; i++)
        {
            var ce = _commonEvents[i];
            if (ImGui.Selectable($"{ce.Name} ({ce.Id})##ce{i}", _selectedCommonEventIdx == i))
                _selectedCommonEventIdx = i;
        }
        if (ImGui.Button("+ New Common Event"))
        {
            _commonEvents.Add(new CommonEventData { Id = $"ce_{_commonEvents.Count + 1}", Name = "New Common Event" });
            _selectedCommonEventIdx = _commonEvents.Count - 1;
        }

        ImGui.NextColumn();
        if (_commonEvents.Count > 0)
        {
            var ce = _commonEvents[Math.Clamp(_selectedCommonEventIdx, 0, _commonEvents.Count - 1)];
            string name = ce.Name;
            if (ImGui.InputText("Name", ref name, 64)) ce.Name = name;
            string id = ce.Id;
            if (ImGui.InputText("ID", ref id, 64)) ce.Id = id;
            ImGui.Separator();
            ImGui.TextDisabled($"Commands ({ce.Commands.Count}):");
            for (int i = 0; i < ce.Commands.Count; i++)
                ImGui.BulletText($"{i + 1}. {ce.Commands[i].Summary}");
        }
        ImGui.Columns(1);
        ImGui.End();
    }

    private void DrawHelpModal()
    {
        ImGui.SetNextWindowSize(new Vector2(560, 320), ImGuiCond.FirstUseEver);
        if (ImGui.Begin("MakerForge 2D Controls & CallJson Guide", ref _showHelpModal))
        {
            ImGui.BulletText("Playtest Controls: WASD / Arrows to move, E or Space to interact & advance text.");
            ImGui.BulletText("Left/Right Docks: Click < / > or View menu to collapse docks and expand Viewport.");
            ImGui.BulletText("CallJson: Store reusable cutscenes/skills in data/cutscenes/*.json.");
            ImGui.BulletText("Parameters ($itemId, $amount) passed to CallJson are injected into local stack frame.");
            ImGui.BulletText("Safety Guard: Call stack capped at 32 frames, file paths confined to project root.");
        }
        ImGui.End();
    }

    private void DrawNewProjectModal()
    {
        ImGui.SetNextWindowSize(new Vector2(560, 440), ImGuiCond.FirstUseEver);
        if (!ImGui.Begin("File -> New Project (Create Project Folder)", ref _showNewProjectModal))
        {
            ImGui.End();
            return;
        }

        ImGui.TextDisabled($"Workspace Base: {_projectsBaseDir}");
        ImGui.Separator();
        ImGui.InputText("Project Title", ref _projectTitleInput, 64);
        ImGui.InputText("Folder Name", ref _projectFolderInput, 64);
        ImGui.InputInt("Base Width", ref _newProjWidth);
        ImGui.InputInt("Base Height", ref _newProjHeight);
        ImGui.InputInt("Tile Size", ref _newProjTileSize);
        ImGui.Checkbox("Include Starter Assets & Cutscene Templates", ref _newProjIncludeStarter);

        string safePreview = SecurityGuard.SanitizeProjectFolderName(_projectFolderInput, "NewProject");
        ImGui.Spacing();
        ImGui.TextDisabled("Generated Folder Structure:");
        ImGui.BeginChild("NewProjTreePreview", new Vector2(0, 140), true);
        ImGui.TextUnformatted($"{safePreview}/\n  project.json\n  data/maps/map_01.json\n  data/behaviors/\n  data/database/custom_database.json\n  data/tilesets/\n  data/cutscenes/\n  data/skills/\n  assets/icons/, assets/sprites/, assets/tilesets/, assets/audio/, assets/pictures/\n  plugins/");
        ImGui.EndChild();

        if (!string.IsNullOrEmpty(_projectModalError))
            ImGui.TextColored(new Vector4(1f, 0.35f, 0.35f, 1f), _projectModalError);

        if (ImGui.Button("Create Project Folder"))
        {
            var (ok, msg, newDir) = ProjectScaffolder.CreateNewProject(
                _projectsBaseDir,
                _projectFolderInput,
                _projectTitleInput,
                _newProjWidth,
                _newProjHeight,
                _newProjTileSize,
                _newProjIncludeStarter,
                _sampleTemplateRoot);
            if (!ok)
            {
                _projectModalError = msg;
            }
            else
            {
                _showNewProjectModal = false;
                SwitchProjectRoot(newDir);
                ShowToast(msg);
            }
        }
        ImGui.SameLine();
        if (ImGui.Button("Cancel")) _showNewProjectModal = false;
        ImGui.End();
    }

    private void DrawLoadProjectModal()
    {
        ImGui.SetNextWindowSize(new Vector2(680, 440), ImGuiCond.FirstUseEver);
        if (!ImGui.Begin("File -> Load Project Folder", ref _showLoadProjectModal))
        {
            ImGui.End();
            return;
        }

        if (ImGui.Button("Refresh List"))
            _availableProjects = ProjectScaffolder.ListAvailableProjects(_projectsBaseDir, _sampleTemplateRoot);

        ImGui.SameLine();
        ImGui.TextDisabled($"Active: {Path.GetFileName(_projectRoot)}/");
        ImGui.Separator();

        ImGui.Columns(2, "LoadProjCols", true);
        ImGui.SetColumnWidth(0, 320);

        ImGui.TextDisabled("Available Project Folders:");
        foreach (var entry in _availableProjects)
        {
            bool isActive = string.Equals(entry.FullPath, _projectRoot, StringComparison.OrdinalIgnoreCase);
            string label = $"{entry.FolderName}/ — {entry.ProjectName} ({entry.MapCount} maps)";
            if (ImGui.Selectable(label, isActive))
            {
                _selectedProjectTree = ProjectScaffolder.GetFolderTreePreview(entry.FullPath);
                SwitchProjectRoot(entry.FullPath);
                _showLoadProjectModal = false;
                ShowToast($"Loaded project folder '{entry.FolderName}/'.");
            }
        }

        ImGui.NextColumn();
        ImGui.TextDisabled("Folder Tree Preview:");
        ImGui.BeginChild("LoadTreePreview", new Vector2(0, 310), true);
        foreach (var line in _selectedProjectTree)
            ImGui.TextUnformatted(line);
        ImGui.EndChild();
        ImGui.Columns(1);
        ImGui.End();
    }

    private void DrawSaveAsModal()
    {
        ImGui.SetNextWindowSize(new Vector2(520, 260), ImGuiCond.FirstUseEver);
        if (!ImGui.Begin("File -> Save Project As...", ref _showSaveAsModal))
        {
            ImGui.End();
            return;
        }

        ImGui.TextDisabled($"Current Folder: {Path.GetFileName(_projectRoot)}/");
        ImGui.Separator();
        ImGui.InputText("New Project Title", ref _projectTitleInput, 64);
        ImGui.InputText("New Folder Name", ref _projectFolderInput, 64);

        if (!string.IsNullOrEmpty(_projectModalError))
            ImGui.TextColored(new Vector4(1f, 0.35f, 0.35f, 1f), _projectModalError);

        ImGui.Spacing();
        if (ImGui.Button("Save Project As Folder"))
        {
            var (ok, msg, targetDir) = ProjectScaffolder.PrepareSaveAsDirectory(
                _projectsBaseDir,
                _projectRoot,
                _projectFolderInput);
            if (!ok)
            {
                _projectModalError = msg;
            }
            else
            {
                _project.Name = string.IsNullOrWhiteSpace(_projectTitleInput) ? Path.GetFileName(targetDir) : _projectTitleInput.Trim();
                _projectRoot = targetDir;
                _resourceManager.Dispose();
                _resourceManager = new ResourceManagerWindow(_projectRoot);
                _resourceManager.Initialize();
                SaveAllData();
                RestartHotReloader();
                Raylib.SetWindowTitle($"MakerForge 2D - {_project.Name} [{Path.GetFileName(_projectRoot)}]");
                _showSaveAsModal = false;
                ShowToast($"Saved copy as '{Path.GetFileName(_projectRoot)}/'.");
            }
        }
        ImGui.SameLine();
        if (ImGui.Button("Cancel")) _showSaveAsModal = false;
        ImGui.End();
    }

    private void DrawSelectedPageTab()
    {
        switch (_activeTab)
        {
            case WorkspaceTab.GameSystem:
                DrawGameSystemEditorTab();
                break;

            case WorkspaceTab.SystemUI:
                ImGui.Text("System & UI Settings");
                ImGui.Separator();
                string title = _systemUi.GameTitle;
                if (ImGui.InputText("Game Title", ref title, 64)) _systemUi.GameTitle = title;
                int hp = _systemUi.StartingHp;
                if (ImGui.InputInt("Starting HP", ref hp)) _systemUi.StartingHp = Math.Max(1, hp);
                int gold = _systemUi.StartingGold;
                if (ImGui.InputInt("Starting Gold", ref gold)) _systemUi.StartingGold = Math.Max(0, gold);
                int bgm = _systemUi.BgmVolume;
                if (ImGui.SliderInt("BGM Volume", ref bgm, 0, 100)) _systemUi.BgmVolume = bgm;
                break;

            case WorkspaceTab.Tileset:
                ImGui.Text($"Tileset Passability: {_resourceManager.TilesetMeta.Name}");
                ImGui.Separator();
                foreach (var t in _resourceManager.TilesetMeta.Tiles)
                {
                    bool pass = t.Passable;
                    if (ImGui.Checkbox($"#{t.TileId} {t.Name} [{t.TerrainTag}] Passable", ref pass))
                    {
                        t.Passable = pass;
                        t.CollisionBitmask = pass ? 0 : 15;
                    }
                }
                break;

            case WorkspaceTab.TermType:
                ImGui.Text("Term Types & Vocabulary");
                ImGui.Separator();
                string hpLbl = _termTypes.HpLabel;
                if (ImGui.InputText("HP Label", ref hpLbl, 32)) _termTypes.HpLabel = hpLbl;
                string cur = _termTypes.CurrencyUnit;
                if (ImGui.InputText("Currency Unit", ref cur, 32)) _termTypes.CurrencyUnit = cur;
                ImGui.InputText("New Element Type", ref _newTermInput, 32);
                ImGui.SameLine();
                if (ImGui.Button("Add Element") && !string.IsNullOrWhiteSpace(_newTermInput))
                {
                    _termTypes.Elements.Add(_newTermInput.Trim());
                    _newTermInput = string.Empty;
                }
                foreach (var el in _termTypes.Elements) ImGui.BulletText(el);
                break;

            case WorkspaceTab.Sprite2D:
                ImGui.Text("Sprite2D Library");
                ImGui.Separator();
                foreach (var spr in _sprites)
                    ImGui.BulletText($"{spr.Name} ({spr.Id}) - {spr.Width}x{spr.Height} @ {spr.Fps} FPS [{spr.Origin}]");
                break;
        }
    }

    private void DrawGameSystemEditorTab()
    {
        string[] sections = { "Start Game (Title)", "Menu Layout & Tabs", "Character", "Item", "Skill", "Quest", "Status", "Save & Load", "Setting", "HUD & Hotkeys", "Status Effects", "Crafting Recipes", "Equipment & Enchant" };
        ImGui.Columns(2, "GameSystemCols", true);
        ImGui.SetColumnWidth(0, 220);

        ImGui.TextDisabled("GAME SYSTEM SECTIONS");
        ImGui.Separator();
        for (int i = 0; i < sections.Length; i++)
        {
            if (ImGui.Selectable($"{sections[i]}##gs_sec_{i}", _gameSystemSectionIdx == i))
                _gameSystemSectionIdx = i;
        }

        ImGui.NextColumn();
        switch (_gameSystemSectionIdx)
        {
            case 0: // Start Game
                ImGui.Text("Start Game / Title Screen Designer");
                ImGui.Separator();
                bool startEnabled = _gameSystem.StartScreen.Enabled;
                if (ImGui.Checkbox("Show Start Screen on Playtest", ref startEnabled)) _gameSystem.StartScreen.Enabled = startEnabled;
                string tt = _gameSystem.StartScreen.TitleText;
                if (ImGui.InputText("Title Text", ref tt, 128)) _gameSystem.StartScreen.TitleText = tt;
                string sub = _gameSystem.StartScreen.SubtitleText;
                if (ImGui.InputText("Subtitle Text", ref sub, 160)) _gameSystem.StartScreen.SubtitleText = sub;
                string foot = _gameSystem.StartScreen.FooterText;
                if (ImGui.InputText("Footer Text", ref foot, 128)) _gameSystem.StartScreen.FooterText = foot;
                string layout = _gameSystem.StartScreen.Layout;
                if (ImGui.RadioButton("Centered", layout == "Centered")) _gameSystem.StartScreen.Layout = "Centered";
                ImGui.SameLine();
                if (ImGui.RadioButton("LeftAligned", layout == "LeftAligned")) _gameSystem.StartScreen.Layout = "LeftAligned";
                ImGui.SameLine();
                if (ImGui.RadioButton("ClassicBottomBox", layout == "ClassicBottomBox")) _gameSystem.StartScreen.Layout = "ClassicBottomBox";

                ImGui.Separator();
                ImGui.TextDisabled("Start Menu Buttons:");
                for (int i = 0; i < _gameSystem.StartScreen.Buttons.Count; i++)
                {
                    var btn = _gameSystem.StartScreen.Buttons[i];
                    bool be = btn.Enabled;
                    if (ImGui.Checkbox($"##sb_en_{i}", ref be)) btn.Enabled = be;
                    ImGui.SameLine();
                    string bl = btn.Label;
                    if (ImGui.InputText($"({btn.Id})##sb_lbl_{i}", ref bl, 48)) btn.Label = bl;
                }
                break;

            case 1: // Menu Layout & Tabs
                ImGui.Text("In-Game Pause Menu Layout & Tabs");
                ImGui.Separator();
                if (ImGui.RadioButton("Key M", _gameSystem.MenuKey == "M")) _gameSystem.MenuKey = "M";
                ImGui.SameLine();
                if (ImGui.RadioButton("Key Escape", _gameSystem.MenuKey == "Escape")) _gameSystem.MenuKey = "Escape";
                ImGui.Separator();
                for (int i = 0; i < _gameSystem.MenuSections.Count; i++)
                {
                    var sec = _gameSystem.MenuSections[i];
                    bool se = sec.Enabled;
                    if (ImGui.Checkbox($"##ms_en_{i}", ref se)) sec.Enabled = se;
                    ImGui.SameLine();
                    string sl = sec.Label;
                    if (ImGui.InputText($"({sec.Id})##ms_lbl_{i}", ref sl, 48)) sec.Label = sl;
                }
                break;

            case 2: // Character, Party AI & Pets
                ImGui.Text($"Party Characters ({_gameSystem.Characters.Count})");
                if (ImGui.Button("+ Add Character"))
                    _gameSystem.Characters.Add(new GameCharacterConfig { Id = $"char_{_gameSystem.Characters.Count + 1}", Name = "New Hero", RoleType = _gameSystem.Characters.Count == 0 ? "Hero" : "Ally" });
                ImGui.SameLine();
                bool depParty = _gameSystem.PartyAiConfig.DeployPartyCompanions;
                if (ImGui.Checkbox("Deploy Party Companions", ref depParty)) _gameSystem.PartyAiConfig.DeployPartyCompanions = depParty;
                ImGui.Separator();
                string[] roleOpts = { "Hero", "Ally", "Pet" };
                string[] classOpts = { "Warrior", "Guardian", "Ranger", "Mage", "Healer", "Assassin", "PetStriker", "PetSupport", "PetTank", "PetMage" };
                string[] tacticOpts = { "FollowAndAssist", "Aggressive", "Defensive", "ProtectLeader", "SupportOnly" };
                for (int i = 0; i < _gameSystem.Characters.Count; i++)
                {
                    var ch = _gameSystem.Characters[i];
                    if (ImGui.CollapsingHeader($"{ch.Name} (Lv.{ch.Level} · {ch.CombatClass})##ch_{i}", ImGuiTreeNodeFlags.DefaultOpen))
                    {
                        string cn = ch.Name; if (ImGui.InputText($"Name##cn_{i}", ref cn, 48)) ch.Name = cn;
                        string cc = ch.TitleClass; if (ImGui.InputText($"Title##cc_{i}", ref cc, 48)) ch.TitleClass = cc;
                        int roleIdx = Math.Max(0, Array.IndexOf(roleOpts, ch.RoleType));
                        if (ImGui.Combo($"Role##cr_{i}", ref roleIdx, roleOpts, roleOpts.Length)) ch.RoleType = roleOpts[roleIdx];
                        int clsIdx = Math.Max(0, Array.IndexOf(classOpts, ch.CombatClass));
                        if (ImGui.Combo($"Combat Class##ccls_{i}", ref clsIdx, classOpts, classOpts.Length)) ch.CombatClass = classOpts[clsIdx];
                        int tacIdx = Math.Max(0, Array.IndexOf(tacticOpts, ch.AiTactic));
                        if (ImGui.Combo($"AI Tactic##ctac_{i}", ref tacIdx, tacticOpts, tacticOpts.Length)) ch.AiTactic = tacticOpts[tacIdx];
                        bool aien = ch.AiEnabled;
                        if (ImGui.Checkbox($"Enable Companion AI##cai_{i}", ref aien)) ch.AiEnabled = aien;
                        float pr = ch.PreferredRange;
                        if (ImGui.DragFloat($"Preferred Range##cpr_{i}", ref pr, 2f, 24f, 320f)) ch.PreferredRange = pr;
                        int lv = ch.Level; if (ImGui.InputInt($"Level##clv_{i}", ref lv)) ch.Level = Math.Max(1, lv);
                        int mhp = ch.MaxHp; if (ImGui.InputInt($"Max HP##cmhp_{i}", ref mhp)) { ch.MaxHp = Math.Max(1, mhp); ch.Hp = ch.MaxHp; }
                        int atk = ch.Atk; if (ImGui.InputInt($"ATK##catk_{i}", ref atk)) ch.Atk = atk;
                        int mat = ch.Mat; if (ImGui.InputInt($"MAT##cmat_{i}", ref mat)) ch.Mat = mat;
                        int spd = ch.Spd; if (ImGui.InputInt($"SPD##cspd_{i}", ref spd)) ch.Spd = spd;
                    }
                }
                ImGui.Separator();
                ImGui.Text($"Pet Companions ({_gameSystem.Pets.Count})");
                if (ImGui.Button("+ Add Pet"))
                    _gameSystem.Pets.Add(new PetCompanionConfig { Id = $"pet_{_gameSystem.Pets.Count + 1}", Name = $"Pet {_gameSystem.Pets.Count + 1}" });
                string[] petClassOpts = { "PetStriker", "PetSupport", "PetTank", "PetMage" };
                for (int pi = 0; pi < _gameSystem.Pets.Count; pi++)
                {
                    var pet = _gameSystem.Pets[pi];
                    if (ImGui.CollapsingHeader($"{pet.Name} ({pet.CombatClass})##pet_{pi}", ImGuiTreeNodeFlags.DefaultOpen))
                    {
                        string pn = pet.Name; if (ImGui.InputText($"Pet Name##pn_{pi}", ref pn, 48)) pet.Name = pn;
                        bool pad = pet.AutoDeploy; if (ImGui.Checkbox($"Auto Deploy##pad_{pi}", ref pad)) pet.AutoDeploy = pad;
                        int pcIdx = Math.Max(0, Array.IndexOf(petClassOpts, pet.CombatClass));
                        if (ImGui.Combo($"Pet Class##pcls_{pi}", ref pcIdx, petClassOpts, petClassOpts.Length)) pet.CombatClass = petClassOpts[pcIdx];
                        int ptIdx = Math.Max(0, Array.IndexOf(tacticOpts, pet.Tactic));
                        if (ImGui.Combo($"Pet Tactic##ptac_{pi}", ref ptIdx, tacticOpts, tacticOpts.Length)) pet.Tactic = tacticOpts[ptIdx];
                        int patk = pet.Atk; if (ImGui.InputInt($"Pet ATK##patk_{pi}", ref patk)) pet.Atk = patk;
                        int pmat = pet.Mat; if (ImGui.InputInt($"Pet MAT##pmat_{pi}", ref pmat)) pet.Mat = pmat;
                    }
                }
                break;

            case 3: // Item
                ImGui.Text($"Starting Inventory Items ({_gameSystem.StartingItems.Count})");
                if (ImGui.Button("+ Add Item"))
                    _gameSystem.StartingItems.Add(new GameItemEntry { Id = $"item_{_gameSystem.StartingItems.Count + 1}", Name = "New Potion" });
                ImGui.Separator();
                for (int i = 0; i < _gameSystem.StartingItems.Count; i++)
                {
                    var it = _gameSystem.StartingItems[i];
                    if (ImGui.CollapsingHeader($"{it.Name} x{it.Quantity}##it_{i}", ImGuiTreeNodeFlags.DefaultOpen))
                    {
                        string nm = it.Name; if (ImGui.InputText($"Name##itn_{i}", ref nm, 48)) it.Name = nm;
                        int qty = it.Quantity; if (ImGui.InputInt($"Qty##itq_{i}", ref qty)) it.Quantity = Math.Max(0, qty);
                        int hhp = it.HealHp; if (ImGui.InputInt($"Heal HP##ith_{i}", ref hhp)) it.HealHp = hhp;
                        int hmp = it.HealMp; if (ImGui.InputInt($"Heal MP##itm_{i}", ref hmp)) it.HealMp = hmp;
                        ImGui.TextDisabled("Cure Status Effects:");
                        foreach (var st in _gameSystem.StatusEffects)
                        {
                            bool cures = it.CureStatusIds.Contains(st.Id);
                            if (ImGui.Checkbox($"Cure {st.Name}##itc_{i}_{st.Id}", ref cures))
                            {
                                if (cures && !it.CureStatusIds.Contains(st.Id)) it.CureStatusIds.Add(st.Id);
                                else if (!cures) it.CureStatusIds.Remove(st.Id);
                            }
                            ImGui.SameLine();
                        }
                        ImGui.NewLine();
                    }
                }
                break;

            case 4: // Skill
                ImGui.Text($"Skills & Abilities ({_gameSystem.Skills.Count}) · PoE Skill Tag System");
                if (ImGui.Button("+ Add Skill"))
                    _gameSystem.Skills.Add(new GameSkillEntry { Id = $"skill_{_gameSystem.Skills.Count + 1}", Name = "New Art", Tags = new() { "Attack", "Melee", "Physical" } });
                ImGui.SameLine();
                if (ImGui.Button("+ Fireball AoE (PoE)"))
                    _gameSystem.Skills.Add(new GameSkillEntry { Id = $"skill_{_gameSystem.Skills.Count + 1}", Name = "Inferno Fireball", SkillType = "Spell", Element = "Fire", MpCost = 14, Cooldown = 1.4f, Formula = "max(1, (a.mat * 1.65 + 26) * 1.25 - b.def * 0.25)", Tags = new() { "Spell", "Projectile", "Fire", "AoE", "DoT" }, TagScaling = new() { BaseDamage = 26, DamageEffectiveness = 1.25, ProjectileCount = 1, AoeRadius = 88, DotDps = 10 } });
                ImGui.SameLine();
                if (ImGui.Button("+ Tempest Arc (Chain)"))
                    _gameSystem.Skills.Add(new GameSkillEntry { Id = $"skill_{_gameSystem.Skills.Count + 1}", Name = "Tempest Arc", SkillType = "Spell", Element = "Lightning", MpCost = 12, Cooldown = 1.1f, Formula = "max(1, (a.mat * 1.65 + 24) * 1.15 - b.def * 0.25)", Tags = new() { "Spell", "Projectile", "Lightning", "Chain", "Critical" }, TagScaling = new() { BaseDamage = 24, DamageEffectiveness = 1.15, ProjectileCount = 1, ChainCount = 2, CritChanceBonus = 24 } });
                ImGui.Separator();
                string[] poeTags = { "Attack", "Spell", "Melee", "Projectile", "AoE", "Movement", "Recovery", "Physical", "Fire", "Cold", "Lightning", "Chaos", "Critical", "DoT", "Chain", "Pierce", "Leech", "Nova" };
                for (int i = 0; i < _gameSystem.Skills.Count; i++)
                {
                    var sk = _gameSystem.Skills[i];
                    sk.Tags ??= new();
                    sk.TagScaling ??= new();
                    if (ImGui.CollapsingHeader($"{sk.Name} ({sk.MpCost} MP)##sk_{i}", ImGuiTreeNodeFlags.DefaultOpen))
                    {
                        string nm = sk.Name; if (ImGui.InputText($"Name##skn_{i}", ref nm, 48)) sk.Name = nm;
                        int mp = sk.MpCost; if (ImGui.InputInt($"MP Cost##skmp_{i}", ref mp)) sk.MpCost = Math.Max(0, mp);
                        string fm = sk.Formula; if (ImGui.InputText($"Formula##skf_{i}", ref fm, 128)) sk.Formula = fm;
                        ImGui.TextDisabled("PoE Skill Tags:");
                        for (int ti = 0; ti < poeTags.Length; ti++)
                        {
                            string t = poeTags[ti];
                            bool hasT = sk.Tags.Contains(t);
                            if (ImGui.Checkbox($"{t}##sktag_{i}_{t}", ref hasT))
                            {
                                if (hasT && !sk.Tags.Contains(t)) sk.Tags.Add(t);
                                else if (!hasT) sk.Tags.Remove(t);
                            }
                            if ((ti + 1) % 6 != 0 && ti + 1 < poeTags.Length) ImGui.SameLine();
                        }
                        int slv = sk.TagScaling.SkillLevel; if (ImGui.InputInt($"Gem Lv##sklv_{i}", ref slv)) sk.TagScaling.SkillLevel = Math.Max(1, slv);
                        float bd = (float)sk.TagScaling.BaseDamage; if (ImGui.InputFloat($"Base Dmg##skbd_{i}", ref bd)) sk.TagScaling.BaseDamage = Math.Max(0, bd);
                        int prc = sk.TagScaling.PierceCount; if (ImGui.InputInt($"Pierce #/Chain##skpr_{i}", ref prc)) sk.TagScaling.PierceCount = Math.Max(0, prc);
                        int chn = sk.TagScaling.ChainCount; if (ImGui.InputInt($"Chain #/Bounces##skch_{i}", ref chn)) sk.TagScaling.ChainCount = Math.Max(0, chn);
                        ImGui.TextDisabled("Inflict Statuses On Hit:");
                        foreach (var stDef in _gameSystem.StatusEffects)
                        {
                            var match = sk.StatusEffects.FirstOrDefault(s => s.StatusId == stDef.Id);
                            bool inf = match != null;
                            if (ImGui.Checkbox($"{stDef.Name} ({stDef.Badge})##skst_{i}_{stDef.Id}", ref inf))
                            {
                                if (inf && match == null)
                                    sk.StatusEffects.Add(new SkillStatusApplication { StatusId = stDef.Id, ChancePercent = 65f, Stacks = 1 });
                                else if (!inf && match != null)
                                    sk.StatusEffects.Remove(match);
                            }
                            ImGui.SameLine();
                        }
                        ImGui.NewLine();
                    }
                }
                ImGui.Separator();
                if (ImGui.CollapsingHeader("Integrated Editable Formulas (Damage / Crit / Growth / Drop Rate)##formulas_cfg"))
                {
                    var fm = _gameSystem.Formulas ??= new CombatFormulaConfig();
                    string physF = fm.PhysicalDamageFormula; if (ImGui.InputText("Physical Damage##fm_phys", ref physF, 160)) fm.PhysicalDamageFormula = physF;
                    string splF = fm.SpellDamageFormula; if (ImGui.InputText("Spell Damage##fm_spell", ref splF, 160)) fm.SpellDamageFormula = splF;
                    string critF = fm.CritChanceFormula; if (ImGui.InputText("Crit Chance (%)##fm_crit", ref critF, 160)) fm.CritChanceFormula = critF;
                    string critMF = fm.CritMultiplierFormula; if (ImGui.InputText("Crit Multiplier##fm_critm", ref critMF, 160)) fm.CritMultiplierFormula = critMF;
                    string expF = fm.ExpToNextLevelFormula; if (ImGui.InputText("EXP Growth##fm_exp", ref expF, 160)) fm.ExpToNextLevelFormula = expF;
                    string hpF = fm.HpGrowthFormula; if (ImGui.InputText("HP Growth##fm_hp", ref hpF, 160)) fm.HpGrowthFormula = hpF;
                    string dropF = fm.DropRateFormula; if (ImGui.InputText("Drop Rate (%)##fm_drop", ref dropF, 160)) fm.DropRateFormula = dropF;
                    string goldF = fm.GoldDropFormula; if (ImGui.InputText("Gold Drop##fm_gold", ref goldF, 160)) fm.GoldDropFormula = goldF;
                    if (ImGui.Button("Reset Default Formulas"))
                        _gameSystem.Formulas = new CombatFormulaConfig();
                }
                break;

            case 5: // Quest
                ImGui.Text($"Quest Log ({_gameSystem.Quests.Count})");
                if (ImGui.Button("+ Add Quest"))
                    _gameSystem.Quests.Add(new GameQuestEntry { Id = $"quest_{_gameSystem.Quests.Count + 1}", Title = "New Quest" });
                ImGui.Separator();
                for (int i = 0; i < _gameSystem.Quests.Count; i++)
                {
                    var q = _gameSystem.Quests[i];
                    if (ImGui.CollapsingHeader($"{q.Title} [{q.Status}]##q_{i}", ImGuiTreeNodeFlags.DefaultOpen))
                    {
                        string qt = q.Title; if (ImGui.InputText($"Title##qti_{i}", ref qt, 64)) q.Title = qt;
                        string qg = q.Giver; if (ImGui.InputText($"Giver##qg_{i}", ref qg, 48)) q.Giver = qg;
                        int rg = q.RewardGold; if (ImGui.InputInt($"Reward Gold##qrg_{i}", ref rg)) q.RewardGold = Math.Max(0, rg);
                    }
                }
                break;

            case 6: // Status
                ImGui.Text("Status & Resistance Display");
                ImGui.Separator();
                bool shEq = _gameSystem.StatusDisplay.ShowEquipment;
                if (ImGui.Checkbox("Show Equipment Slots", ref shEq)) _gameSystem.StatusDisplay.ShowEquipment = shEq;
                bool shEl = _gameSystem.StatusDisplay.ShowElementalRates;
                if (ImGui.Checkbox("Show Elemental Rates", ref shEl)) _gameSystem.StatusDisplay.ShowElementalRates = shEl;
                bool shPt = _gameSystem.StatusDisplay.ShowPlaytime;
                if (ImGui.Checkbox("Show Playtime", ref shPt)) _gameSystem.StatusDisplay.ShowPlaytime = shPt;
                break;

            case 7: // Save & Load
                ImGui.Text("Save & Load Slot Rules");
                ImGui.Separator();
                int ms = _gameSystem.SaveConfig.MaxSlots;
                if (ImGui.SliderInt("Max Save Slots", ref ms, 1, 8)) _gameSystem.SaveConfig.MaxSlots = ms;
                bool loc = _gameSystem.SaveConfig.ShowLocationPreview;
                if (ImGui.Checkbox("Show Map Location Preview", ref loc)) _gameSystem.SaveConfig.ShowLocationPreview = loc;
                bool pt = _gameSystem.SaveConfig.ShowPlaytime;
                if (ImGui.Checkbox("Show Playtime on Slots", ref pt)) _gameSystem.SaveConfig.ShowPlaytime = pt;
                break;

            case 8: // Setting
                ImGui.Text("In-Game Settings Menu");
                ImGui.Separator();
                bool bgmOn = _gameSystem.SettingsConfig.AllowBgmSlider;
                if (ImGui.Checkbox("Allow BGM Volume Slider", ref bgmOn)) _gameSystem.SettingsConfig.AllowBgmSlider = bgmOn;
                bool sfxOn = _gameSystem.SettingsConfig.AllowSfxSlider;
                if (ImGui.Checkbox("Allow SFX Volume Slider", ref sfxOn)) _gameSystem.SettingsConfig.AllowSfxSlider = sfxOn;
                bool tsOn = _gameSystem.SettingsConfig.AllowTextSpeed;
                if (ImGui.Checkbox("Allow Text Speed Control", ref tsOn)) _gameSystem.SettingsConfig.AllowTextSpeed = tsOn;
                bool rtt = _gameSystem.SettingsConfig.AllowReturnToTitle;
                if (ImGui.Checkbox("Allow Return to Title Screen", ref rtt)) _gameSystem.SettingsConfig.AllowReturnToTitle = rtt;
                break;

            case 9: // HUD & Hotkeys
                DrawHudDesignerSection();
                break;

            case 10: // Status Effects (Poison, Stun, Burn, Freeze & Custom)
                ImGui.Text($"Status Effects ({_gameSystem.StatusEffects.Count}) · DoT / Control / Buff");
                if (ImGui.Button("+ Load Built-in Presets"))
                {
                    foreach (var p in GameSystemConfig.CreateBuiltinStatusEffects())
                    {
                        if (!_gameSystem.StatusEffects.Any(s => s.Id == p.Id))
                            _gameSystem.StatusEffects.Add(p);
                    }
                }
                ImGui.SameLine();
                if (ImGui.Button("+ New Status Effect"))
                {
                    _gameSystem.StatusEffects.Add(new StatusEffectConfig
                    {
                        Id = $"status_{_gameSystem.StatusEffects.Count + 1}",
                        Name = "Custom Status",
                        Badge = "CST"
                    });
                }
                ImGui.Separator();
                string[] stCategories = { "DoT", "Control", "Debuff", "Buff" };
                string[] stPolicies = { "Refresh", "Stack", "Extend", "Ignore" };
                for (int si = 0; si < _gameSystem.StatusEffects.Count; si++)
                {
                    var st = _gameSystem.StatusEffects[si];
                    if (ImGui.CollapsingHeader($"{st.Name} [{st.Badge}] ({st.Category})##stdef_{si}", ImGuiTreeNodeFlags.DefaultOpen))
                    {
                        string sn = st.Name; if (ImGui.InputText($"Name##stn_{si}", ref sn, 48)) st.Name = sn;
                        string sb = st.Badge; if (ImGui.InputText($"Badge##stb_{si}", ref sb, 8)) st.Badge = sb;
                        int catIdx = Math.Max(0, Array.IndexOf(stCategories, st.Category));
                        if (ImGui.Combo($"Category##stcat_{si}", ref catIdx, stCategories, stCategories.Length)) st.Category = stCategories[catIdx];
                        string scol = st.Color; if (ImGui.InputText($"Hex Color##stcol_{si}", ref scol, 16)) st.Color = scol;
                        int dtTurns = st.DurationTurns; if (ImGui.InputInt($"Duration (Turns)##std_{si}", ref dtTurns)) st.DurationTurns = Math.Max(1, dtTurns);
                        float spt = st.SecondsPerTurn; if (ImGui.DragFloat($"Sec / Turn##stspt_{si}", ref spt, 0.05f, 0.25f, 10f)) st.SecondsPerTurn = spt;
                        float tickInt = st.TickIntervalSeconds; if (ImGui.DragFloat($"Tick Interval (s)##stti_{si}", ref tickInt, 0.05f, 0f, 10f)) st.TickIntervalSeconds = tickInt;
                        string tfm = st.TickDamageFormula; if (ImGui.InputText($"Tick Formula##stf_{si}", ref tfm, 160)) st.TickDamageFormula = tfm;
                        bool pm = st.PreventsMovement; if (ImGui.Checkbox($"Prevents Movement##stpm_{si}", ref pm)) st.PreventsMovement = pm;
                        ImGui.SameLine();
                        bool pa = st.PreventsAction; if (ImGui.Checkbox($"Prevents Action##stpa_{si}", ref pa)) st.PreventsAction = pa;
                        ImGui.SameLine();
                        bool bod = st.BreaksOnDamage; if (ImGui.Checkbox($"Breaks On Hit##stbod_{si}", ref bod)) st.BreaksOnDamage = bod;
                        float msMul = st.MoveSpeedMultiplier; if (ImGui.DragFloat($"Move Speed Mult##stms_{si}", ref msMul, 0.05f, 0f, 3f)) st.MoveSpeedMultiplier = msMul;
                        float atkMul = st.AttackMultiplier; if (ImGui.DragFloat($"Attack Mult##statk_{si}", ref atkMul, 0.05f, 0f, 3f)) st.AttackMultiplier = atkMul;
                        float dtMul = st.DamageTakenMultiplier; if (ImGui.DragFloat($"Dmg Taken Mult##stdt_{si}", ref dtMul, 0.05f, 0.1f, 4f)) st.DamageTakenMultiplier = dtMul;
                        int maxSt = st.MaxStacks; if (ImGui.InputInt($"Max Stacks##stmst_{si}", ref maxSt)) st.MaxStacks = Math.Max(1, maxSt);
                        int polIdx = Math.Max(0, Array.IndexOf(stPolicies, st.StackPolicy));
                        if (ImGui.Combo($"Stack Policy##stpol_{si}", ref polIdx, stPolicies, stPolicies.Length)) st.StackPolicy = stPolicies[polIdx];
                    }
                }
                break;

            case 11: // Crafting Recipes (Combine Database Items -> New Item)
            {
                _gameSystem.CraftingRecipes ??= new();
                ImGui.Text($"Crafting Recipes ({_gameSystem.CraftingRecipes.Count}) · Database Items -> New Item");
                if (ImGui.Button("+ Load Built-in Presets##cr_presets"))
                {
                    foreach (var p in GameSystemConfig.CreateBuiltinCraftingRecipes())
                    {
                        if (!_gameSystem.CraftingRecipes.Any(r => r.Id == p.Id))
                            _gameSystem.CraftingRecipes.Add(p);
                    }
                }
                ImGui.SameLine();
                if (ImGui.Button("+ New Recipe##cr_new"))
                {
                    _gameSystem.CraftingRecipes.Add(new CraftingRecipeConfig
                    {
                        Id = $"recipe_{_gameSystem.CraftingRecipes.Count + 1}",
                        Name = "New Crafted Item",
                        ResultItemId = _gameSystem.StartingItems.FirstOrDefault()?.Id ?? "item_healing_herb",
                        Ingredients = new() { new() { ItemId = _gameSystem.StartingItems.FirstOrDefault()?.Id ?? "item_healing_herb", Quantity = 2 } }
                    });
                }
                ImGui.Separator();

                var itemOptions = new List<string>();
                var itemsTable = _database?.Tables.FirstOrDefault(t => t.TableId.Equals("Items", StringComparison.OrdinalIgnoreCase));
                if (itemsTable != null)
                {
                    foreach (var row in itemsTable.Rows)
                        if (!itemOptions.Contains(row.Id)) itemOptions.Add(row.Id);
                }
                foreach (var it in _gameSystem.StartingItems)
                {
                    if (!itemOptions.Contains(it.Id)) itemOptions.Add(it.Id);
                }
                if (itemOptions.Count == 0) itemOptions.Add("item_healing_herb");
                string[] itemArr = itemOptions.ToArray();
                string[] craftStations = { "All", "Alchemy", "Forge", "Cooking", "Arcane", "Campfire" };
                string[] craftCats = { "Consumable", "Weapon", "Armor", "Material", "Alchemy", "Forge", "KeyItem" };

                for (int ri = 0; ri < _gameSystem.CraftingRecipes.Count; ri++)
                {
                    var rec = _gameSystem.CraftingRecipes[ri];
                    rec.Ingredients ??= new();
                    if (ImGui.CollapsingHeader($"{rec.Name} -> {rec.ResultItemId} x{rec.ResultQuantity}##cr_hd_{ri}", ImGuiTreeNodeFlags.DefaultOpen))
                    {
                        string rName = rec.Name; if (ImGui.InputText($"Recipe Name##cr_nm_{ri}", ref rName, 64)) rec.Name = rName;
                        string rId = rec.Id; if (ImGui.InputText($"Recipe ID##cr_id_{ri}", ref rId, 64)) rec.Id = rId;
                        int stIdx = Math.Max(0, Array.IndexOf(craftStations, rec.Station));
                        if (ImGui.Combo($"Station##cr_st_{ri}", ref stIdx, craftStations, craftStations.Length)) rec.Station = craftStations[stIdx];
                        int catIdx = Math.Max(0, Array.IndexOf(craftCats, rec.Category));
                        if (ImGui.Combo($"Category##cr_cat_{ri}", ref catIdx, craftCats, craftCats.Length)) rec.Category = craftCats[catIdx];

                        int resIdx = Math.Max(0, Array.IndexOf(itemArr, rec.ResultItemId));
                        if (ImGui.Combo($"Result Item (DB)##cr_res_{ri}", ref resIdx, itemArr, itemArr.Length)) rec.ResultItemId = itemArr[resIdx];
                        int rQty = rec.ResultQuantity; if (ImGui.InputInt($"Result Qty##cr_rq_{ri}", ref rQty)) rec.ResultQuantity = Math.Max(1, rQty);
                        int gCost = rec.GoldCost; if (ImGui.InputInt($"Gold Cost##cr_gc_{ri}", ref gCost)) rec.GoldCost = Math.Max(0, gCost);
                        int sRate = rec.SuccessRatePercent; if (ImGui.SliderInt($"Success Rate %##cr_sr_{ri}", ref sRate, 1, 100)) rec.SuccessRatePercent = sRate;

                        ImGui.TextDisabled($"Ingredients ({rec.Ingredients.Count}):");
                        for (int ii = 0; ii < rec.Ingredients.Count; ii++)
                        {
                            var ing = rec.Ingredients[ii];
                            int ingIdx = Math.Max(0, Array.IndexOf(itemArr, ing.ItemId));
                            ImGui.SetNextItemWidth(190);
                            if (ImGui.Combo($"##cr_ing_{ri}_{ii}", ref ingIdx, itemArr, itemArr.Length)) ing.ItemId = itemArr[ingIdx];
                            ImGui.SameLine();
                            ImGui.SetNextItemWidth(80);
                            int iq = ing.Quantity;
                            if (ImGui.InputInt($"Qty##cr_iq_{ri}_{ii}", ref iq)) ing.Quantity = Math.Max(1, iq);
                            ImGui.SameLine();
                            if (ImGui.Button($"X##cr_del_{ri}_{ii}") && rec.Ingredients.Count > 1)
                            {
                                rec.Ingredients.RemoveAt(ii);
                                break;
                            }
                        }
                        if (ImGui.Button($"+ Add Ingredient##cr_add_ing_{ri}"))
                            rec.Ingredients.Add(new CraftingIngredient { ItemId = itemArr[0], Quantity = 1 });
                    }
                }
                break;
            }

            case 12: // Equipment & Enchant Forge (MU / Lineage / DNF RNG + Growth)
            {
                _gameSystem.EquipmentTemplates ??= new();
                ImGui.Text($"Equipment & Enchant Forge ({_gameSystem.EquipmentTemplates.Count}) · MU / Lineage / DNF");
                if (ImGui.Button("+ Load Built-in Presets##eq_presets"))
                {
                    foreach (var p in GameSystemConfig.CreateBuiltinEquipmentTemplates())
                    {
                        if (!_gameSystem.EquipmentTemplates.Any(t => t.Id == p.Id))
                            _gameSystem.EquipmentTemplates.Add(p);
                    }
                }
                ImGui.SameLine();
                if (ImGui.Button("+ New Equipment Template##eq_new"))
                {
                    _gameSystem.EquipmentTemplates.Add(new EquipmentTemplateConfig
                    {
                        Id = $"eq_tpl_{_gameSystem.EquipmentTemplates.Count + 1}",
                        Name = "Forged Rune Blade",
                        Slot = "Weapon",
                        Ruleset = "MU",
                        Rarity = "Rare",
                        AttrRanges = new()
                        {
                            new() { Stat = "atk", Min = 10, Max = 20 },
                            new() { Stat = "critChance", Min = 4, Max = 10 }
                        },
                        EnchantRule = GameSystemConfig.CreateEnchantRulePreset("MU", "Weapon")
                    });
                }
                ImGui.Separator();

                string[] slots = { "Weapon", "Armor", "Accessory" };
                string[] rulesets = { "MU", "Lineage", "DNF", "Custom" };
                string[] rarities = { "Common", "Rare", "Excellent", "Heroic", "Mythic" };
                string[] curves = { "Linear", "Exponential", "StepBreak" };
                string[] penalties = { "None", "Downgrade1", "ResetSafe", "Destroy" };
                string[] statKeys = { "atk", "def", "mat", "spd", "luk", "maxHp", "maxMp", "critChance", "critDamage", "lifeSteal", "accuracy", "evasion", "damageReduction" };

                for (int ei = 0; ei < _gameSystem.EquipmentTemplates.Count; ei++)
                {
                    var tpl = _gameSystem.EquipmentTemplates[ei];
                    if (ImGui.CollapsingHeader($"[{tpl.Ruleset}] {tpl.Name} ({tpl.Slot} · {tpl.Rarity})##eq_hd_{ei}", ImGuiTreeNodeFlags.DefaultOpen))
                    {
                        string tName = tpl.Name; if (ImGui.InputText($"Name##eq_nm_{ei}", ref tName, 64)) tpl.Name = tName;
                        string tId = tpl.Id; if (ImGui.InputText($"Template ID##eq_id_{ei}", ref tId, 64)) tpl.Id = tId;
                        int slIdx = Math.Max(0, Array.IndexOf(slots, tpl.Slot));
                        if (ImGui.Combo($"Slot##eq_sl_{ei}", ref slIdx, slots, slots.Length)) tpl.Slot = slots[slIdx];
                        int rsIdx = Math.Max(0, Array.IndexOf(rulesets, tpl.Ruleset));
                        if (ImGui.Combo($"Ruleset##eq_rs_{ei}", ref rsIdx, rulesets, rulesets.Length))
                        {
                            tpl.Ruleset = rulesets[rsIdx];
                            if (tpl.Ruleset != "Custom")
                                tpl.EnchantRule = GameSystemConfig.CreateEnchantRulePreset(tpl.Ruleset, tpl.Slot);
                        }
                        int raIdx = Math.Max(0, Array.IndexOf(rarities, tpl.Rarity));
                        if (ImGui.Combo($"Rarity##eq_ra_{ei}", ref raIdx, rarities, rarities.Length)) tpl.Rarity = rarities[raIdx];

                        ImGui.TextDisabled($"Enchant Rule (+0..+{tpl.EnchantRule.MaxEnchant}, Safe +{tpl.EnchantRule.SafeLimit}):");
                        int maxE = tpl.EnchantRule.MaxEnchant; if (ImGui.SliderInt($"Max Enchant##eq_me_{ei}", ref maxE, 5, 20)) tpl.EnchantRule.MaxEnchant = maxE;
                        int safeE = tpl.EnchantRule.SafeLimit; if (ImGui.SliderInt($"Safe Limit##eq_se_{ei}", ref safeE, 0, maxE)) tpl.EnchantRule.SafeLimit = safeE;
                        int cvIdx = Math.Max(0, Array.IndexOf(curves, tpl.EnchantRule.CurveType));
                        if (ImGui.Combo($"Growth Curve##eq_cv_{ei}", ref cvIdx, curves, curves.Length)) tpl.EnchantRule.CurveType = curves[cvIdx];
                        float gPct = tpl.EnchantRule.GrowthPercentPerLevel;
                        if (ImGui.InputFloat($"Growth % / Lv##eq_gp_{ei}", ref gPct)) tpl.EnchantRule.GrowthPercentPerLevel = MathF.Max(1f, gPct);
                        int fpIdx = Math.Max(0, Array.IndexOf(penalties, tpl.EnchantRule.FailPenalty));
                        if (ImGui.Combo($"Fail Penalty##eq_fp_{ei}", ref fpIdx, penalties, penalties.Length)) tpl.EnchantRule.FailPenalty = penalties[fpIdx];

                        ImGui.TextDisabled($"Random Stat Ranges ({tpl.AttrRanges.Count}):");
                        for (int ri = 0; ri < tpl.AttrRanges.Count; ri++)
                        {
                            var ar = tpl.AttrRanges[ri];
                            int stIdx = Math.Max(0, Array.IndexOf(statKeys, ar.Stat));
                            ImGui.SetNextItemWidth(140);
                            if (ImGui.Combo($"##eq_st_{ei}_{ri}", ref stIdx, statKeys, statKeys.Length)) ar.Stat = statKeys[stIdx];
                            ImGui.SameLine();
                            ImGui.SetNextItemWidth(80);
                            float mn = ar.Min; if (ImGui.InputFloat($"Min##eq_mn_{ei}_{ri}", ref mn)) ar.Min = mn;
                            ImGui.SameLine();
                            ImGui.SetNextItemWidth(80);
                            float mx = ar.Max; if (ImGui.InputFloat($"Max##eq_mx_{ei}_{ri}", ref mx)) ar.Max = MathF.Max(ar.Min, mx);
                        }
                        if (ImGui.Button($"+ Add Stat Range##eq_add_sr_{ei}"))
                            tpl.AttrRanges.Add(new EquipmentAttrRange { Stat = "atk", Min = 5, Max = 15 });
                    }
                }
                break;
            }
        }
        ImGui.Columns(1);
    }

    private void DrawHudDesignerSection()
    {
        var hud = _gameSystem.Hud;
        ImGui.Text("In-Game HUD Layout, Skill Slots & Hotkeys (800x544)");
        ImGui.Separator();

        bool hudEnabled = hud.Enabled;
        if (ImGui.Checkbox("Enable Custom HUD Overlay", ref hudEnabled)) hud.Enabled = hudEnabled;
        ImGui.SameLine();
        if (ImGui.Button("Preset: ActionRPG")) ApplyHudPreset("ActionRPG");
        ImGui.SameLine();
        if (ImGui.Button("Preset: BottomCenter")) ApplyHudPreset("BottomCenter");
        ImGui.SameLine();
        if (ImGui.Button("Preset: MinimalTop")) ApplyHudPreset("MinimalTop");

        int op = hud.Opacity;
        if (ImGui.SliderInt("HUD Opacity %", ref op, 30, 100)) hud.Opacity = op;
        int slotSize = hud.SkillSlotSize;
        if (ImGui.SliderInt("Skill Slot Size", ref slotSize, 32, 72)) hud.SkillSlotSize = slotSize;
        int slotGap = hud.SkillSlotGap;
        if (ImGui.SliderInt("Skill Slot Gap", ref slotGap, 2, 20)) hud.SkillSlotGap = slotGap;

        ImGui.Separator();
        if (ImGui.CollapsingHeader("HUD Widgets Position & Size", ImGuiTreeNodeFlags.DefaultOpen))
        {
            foreach (var kv in hud.Widgets)
            {
                var w = kv.Value;
                if (ImGui.TreeNode($"{w.Label} ({w.X}, {w.Y})##hudw_{kv.Key}"))
                {
                    bool vis = w.Visible;
                    if (ImGui.Checkbox($"Visible##vis_{kv.Key}", ref vis)) w.Visible = vis;
                    int wx = w.X, wy = w.Y, ww = w.Width, wh = w.Height;
                    if (ImGui.DragInt($"X##wx_{kv.Key}", ref wx, 1, 0, ViewportW - 16)) w.X = wx;
                    if (ImGui.DragInt($"Y##wy_{kv.Key}", ref wy, 1, 0, ViewportH - 16)) w.Y = wy;
                    if (ImGui.DragInt($"Width##ww_{kv.Key}", ref ww, 1, 24, 520)) w.Width = ww;
                    if (ImGui.DragInt($"Height##wh_{kv.Key}", ref wh, 1, 12, 320)) w.Height = wh;
                    string style = w.StyleVariant;
                    if (ImGui.InputText($"Style##ws_{kv.Key}", ref style, 32)) w.StyleVariant = style;
                    string fill = w.FillColor;
                    if (ImGui.InputText($"Fill Hex##wf_{kv.Key}", ref fill, 16)) w.FillColor = fill;
                    ImGui.TreePop();
                }
            }
        }

        if (ImGui.CollapsingHeader($"Skill Buttons / Slots ({hud.SkillSlots.Count}/8)", ImGuiTreeNodeFlags.DefaultOpen))
        {
            if (hud.SkillSlots.Count < 8 && ImGui.Button("+ Add Skill Slot"))
            {
                int idx = hud.SkillSlots.Count;
                string firstSkillId = _gameSystem.Skills.FirstOrDefault()?.Id ?? "skill_fireball";
                hud.SkillSlots.Add(new HudSkillSlotConfig
                {
                    SlotIndex = idx,
                    SkillId = firstSkillId,
                    Label = $"Art {idx + 1}",
                    HotkeyCode = $"Digit{idx + 1}",
                    HotkeyLabel = $"{idx + 1}",
                    AccentColor = "#38bdf8",
                    IconSymbol = "*"
                });
            }

            string[] quickSlotKeys = { "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "KeyQ", "KeyR", "KeyF" };
            for (int i = 0; i < hud.SkillSlots.Count; i++)
            {
                var slot = hud.SkillSlots[i];
                ImGui.Separator();
                ImGui.Text($"Slot #{i + 1} [{slot.HotkeyLabel}]");
                string lbl = slot.Label;
                if (ImGui.InputText($"Label##sl_{i}", ref lbl, 24)) slot.Label = lbl;
                string sym = slot.IconSymbol;
                if (ImGui.InputText($"Symbol##ss_{i}", ref sym, 8)) slot.IconSymbol = sym;
                if (_gameSystem.Skills.Count > 0)
                {
                    int curSkIdx = Math.Max(0, _gameSystem.Skills.FindIndex(s => s.Id == slot.SkillId));
                    string[] skNames = _gameSystem.Skills.Select(s => s.Name).ToArray();
                    if (ImGui.Combo($"Skill##skid_{i}", ref curSkIdx, skNames, skNames.Length))
                        slot.SkillId = _gameSystem.Skills[curSkIdx].Id;
                }
                int curKeyIdx = Math.Max(0, Array.IndexOf(quickSlotKeys, slot.HotkeyCode));
                if (ImGui.Combo($"Hotkey##shk_{i}", ref curKeyIdx, quickSlotKeys, quickSlotKeys.Length))
                {
                    slot.HotkeyCode = quickSlotKeys[curKeyIdx];
                    slot.HotkeyLabel = slot.HotkeyCode.StartsWith("Digit") ? slot.HotkeyCode[5..] : slot.HotkeyCode.Replace("Key", "");
                }
                if (hud.SkillSlots.Count > 1 && ImGui.SmallButton($"Remove Slot##rm_{i}"))
                {
                    hud.SkillSlots.RemoveAt(i);
                    for (int k = 0; k < hud.SkillSlots.Count; k++) hud.SkillSlots[k].SlotIndex = k;
                    break;
                }
            }
        }

        if (ImGui.CollapsingHeader("Hotkey Bindings", ImGuiTreeNodeFlags.DefaultOpen))
        {
            string[] bindableKeys = { "KeyE", "KeyI", "KeyK", "KeyJ", "KeyM", "KeyQ", "KeyR", "KeyF", "ShiftLeft", "Space", "Escape", "F5", "F9" };
            for (int i = 0; i < hud.Hotkeys.Count; i++)
            {
                var hk = hud.Hotkeys[i];
                int idx = Math.Max(0, Array.IndexOf(bindableKeys, hk.KeyCode));
                if (ImGui.Combo($"{hk.Label}##hk_{i}", ref idx, bindableKeys, bindableKeys.Length))
                {
                    hk.KeyCode = bindableKeys[idx];
                    hk.KeyLabel = hk.KeyCode switch
                    {
                        "ShiftLeft" => "Shift",
                        _ when hk.KeyCode.StartsWith("Key") => hk.KeyCode[3..],
                        _ => hk.KeyCode
                    };
                }
            }
        }
    }

    private void ApplyHudPreset(string preset)
    {
        var hud = _gameSystem.Hud;
        hud.PresetName = preset;
        if (preset == "BottomCenter")
        {
            SetWidgetRect(hud, "avatar", 200, 464, 56, 56, true);
            SetWidgetRect(hud, "hpBar", 264, 468, 176, 20, true);
            SetWidgetRect(hud, "mpBar", 264, 494, 176, 16, true);
            SetWidgetRect(hud, "skillBar", 448, 464, 220, 56, true, "Horizontal");
            SetWidgetRect(hud, "goldBadge", 16, 16, 140, 36, true);
            SetWidgetRect(hud, "quickMenuBtn", 708, 16, 76, 36, true);
        }
        else if (preset == "MinimalTop")
        {
            SetWidgetRect(hud, "avatar", 16, 16, 48, 48, false);
            SetWidgetRect(hud, "hpBar", 16, 16, 184, 18, true);
            SetWidgetRect(hud, "mpBar", 16, 40, 148, 14, true);
            SetWidgetRect(hud, "skillBar", 16, 476, 220, 52, true, "Horizontal");
            SetWidgetRect(hud, "goldBadge", 564, 16, 136, 32, true);
            SetWidgetRect(hud, "quickMenuBtn", 708, 16, 76, 32, true);
        }
        else
        {
            SetWidgetRect(hud, "avatar", 16, 16, 64, 64, true);
            SetWidgetRect(hud, "hpBar", 88, 20, 200, 22, true);
            SetWidgetRect(hud, "mpBar", 88, 48, 168, 18, true);
            SetWidgetRect(hud, "goldBadge", 560, 16, 140, 36, true);
            SetWidgetRect(hud, "skillBar", 16, 472, 220, 56, true, "Horizontal");
            SetWidgetRect(hud, "quickMenuBtn", 708, 16, 76, 36, true);
        }
    }

    private static void SetWidgetRect(HudConfig hud, string id, int x, int y, int w, int h, bool visible, string? style = null)
    {
        if (!hud.Widgets.TryGetValue(id, out var widget)) return;
        widget.X = x;
        widget.Y = y;
        widget.Width = w;
        widget.Height = h;
        widget.Visible = visible;
        if (style != null) widget.StyleVariant = style;
    }

    private void FloodFill(TileLayerData layer, int startCol, int startRow, int replacement)
    {
        int w = _currentMap.Width;
        int h = _currentMap.Height;
        int target = layer.Tiles[startRow * w + startCol];
        if (target == replacement) return;

        var stack = new Stack<(int c, int r)>();
        stack.Push((startCol, startRow));
        while (stack.Count > 0)
        {
            var (c, r) = stack.Pop();
            if (c < 0 || c >= w || r < 0 || r >= h) continue;
            int idx = r * w + c;
            if (layer.Tiles[idx] != target) continue;
            layer.Tiles[idx] = replacement;
            stack.Push((c + 1, r));
            stack.Push((c - 1, r));
            stack.Push((c, r + 1));
            stack.Push((c, r - 1));
        }
    }

    private void DrawInspectorPanel()
    {
        var ent = _currentMap.Entities.FirstOrDefault(e => e.InstanceId == _selectedEntityId);
        if (ent == null)
        {
            ImGui.TextDisabled("Select or place an Entity on the Viewport.");
            return;
        }

        ImGui.Text($"Entity: {ent.Name}");
        ImGui.TextDisabled($"ID: {ent.InstanceId} | Prefab: {ent.PrefabId}");
        ImGui.Separator();

        float x = ent.X, y = ent.Y;
        if (ImGui.DragFloat("Pixel X", ref x, 1f)) ent.X = x;
        if (ImGui.DragFloat("Pixel Y", ref y, 1f)) ent.Y = y;

        bool isSolid = ent.PhysicsOverride.IsSolid;
        if (ImGui.Checkbox("Is Solid", ref isSolid)) ent.PhysicsOverride.IsSolid = isSolid;
        ImGui.SameLine();
        bool isStatic = ent.PhysicsOverride.IsStatic;
        if (ImGui.Checkbox("Is Static", ref isStatic)) ent.PhysicsOverride.IsStatic = isStatic;

        float w = ent.PhysicsOverride.Width, h = ent.PhysicsOverride.Height;
        if (ImGui.DragFloat("Hitbox W", ref w, 1f, 4f, 256f)) ent.PhysicsOverride.Width = w;
        if (ImGui.DragFloat("Hitbox H", ref h, 1f, 4f, 256f)) ent.PhysicsOverride.Height = h;

        if (ent.Tags.Contains("enemy") || ent.EnemyAi != null)
        {
            ImGui.Spacing();
            ImGui.Separator();
            ent.EnemyAi ??= new EnemyAiConfig();
            bool aiEn = ent.EnemyAi.Enabled;
            if (ImGui.Checkbox("Enable Enemy AI##eai_en", ref aiEn)) ent.EnemyAi.Enabled = aiEn;
            if (ent.EnemyAi.Enabled)
            {
                string[] typeOpts = { "Bruiser", "Skirmisher", "Sniper", "Caster", "Tank", "Support", "Boss" };
                string[] tacOpts = { "Aggressive", "Flank", "Guard", "HitAndRun", "Ambush", "PackHunter", "ProtectAllies" };
                int etIdx = Math.Max(0, Array.IndexOf(typeOpts, ent.EnemyAi.EnemyType));
                if (ImGui.Combo("Enemy Type##eai_type", ref etIdx, typeOpts, typeOpts.Length)) ent.EnemyAi.EnemyType = typeOpts[etIdx];
                int taIdx = Math.Max(0, Array.IndexOf(tacOpts, ent.EnemyAi.Tactic));
                if (ImGui.Combo("Enemy Tactic##eai_tac", ref taIdx, tacOpts, tacOpts.Length)) ent.EnemyAi.Tactic = tacOpts[taIdx];
                bool dg = ent.EnemyAi.DodgeOnAttack;
                if (ImGui.Checkbox("Dodge Incoming Attacks##eai_dg", ref dg)) ent.EnemyAi.DodgeOnAttack = dg;
                bool ct = ent.EnemyAi.CounterOnHit;
                if (ImGui.Checkbox("Counter On Hit##eai_ct", ref ct)) ent.EnemyAi.CounterOnHit = ct;
                float rh = ent.EnemyAi.RetreatLowHpPercent;
                if (ImGui.DragFloat("Retreat Low HP %##eai_rh", ref rh, 1f, 0f, 75f)) ent.EnemyAi.RetreatLowHpPercent = rh;
                float cfh = ent.EnemyAi.CallForHelpRadius;
                if (ImGui.DragFloat("Call For Help Radius##eai_cfh", ref cfh, 5f, 0f, 320f)) ent.EnemyAi.CallForHelpRadius = cfh;
                ImGui.TextDisabled("On-Hit Inflicted Statuses:");
                foreach (var stDef in _gameSystem.StatusEffects)
                {
                    var match = ent.EnemyAi.OnHitStatusEffects.FirstOrDefault(s => s.StatusId == stDef.Id);
                    bool inf = match != null;
                    if (ImGui.Checkbox($"{stDef.Name}##eaist_{stDef.Id}", ref inf))
                    {
                        if (inf && match == null)
                            ent.EnemyAi.OnHitStatusEffects.Add(new SkillStatusApplication { StatusId = stDef.Id, ChancePercent = 40f, Stacks = 1 });
                        else if (!inf && match != null)
                            ent.EnemyAi.OnHitStatusEffects.Remove(match);
                    }
                    ImGui.SameLine();
                }
                ImGui.NewLine();
            }
        }

        ImGui.Spacing();
        ImGui.Separator();
        ImGui.Text("Event Sheet (RPG Maker MV + CallJson)");

        if (!_behaviors.TryGetValue(ent.BehaviorId, out var behavior))
        {
            if (ImGui.Button("Attach New Behavior"))
            {
                var nb = new BehaviorData
                {
                    BehaviorId = $"behavior_{ent.InstanceId}",
                    Name = $"{ent.Name} Behavior",
                    Pages = new List<BehaviorPage> { new() { PageIndex = 0, Name = "Default Page" } }
                };
                _behaviors[nb.BehaviorId] = nb;
                ent.BehaviorId = nb.BehaviorId;
            }
            return;
        }

        if (ImGui.Button("+ Add Event Command (6 Groups)"))
            _addCmdModal.Open();

        ImGui.Spacing();
        foreach (var page in behavior.Pages)
        {
            if (ImGui.CollapsingHeader($"Page {page.PageIndex}: {page.Name}", ImGuiTreeNodeFlags.DefaultOpen))
            {
                foreach (var trig in page.Triggers)
                {
                    ImGui.BulletText($"[{trig.TriggerType}] ({trig.ExecutionMode})");
                    ImGui.Indent(16f);
                    for (int i = 0; i < trig.Commands.Count; i++)
                    {
                        var cmd = trig.Commands[i];
                        ImGui.TextWrapped($"{i + 1}. {cmd.Summary}");
                        if (ImGui.BeginPopupContextItem($"cmd_ctx_{trig.TriggerType}_{i}"))
                        {
                            if (ImGui.MenuItem("Move Up") && i > 0)
                                (trig.Commands[i - 1], trig.Commands[i]) = (trig.Commands[i], trig.Commands[i - 1]);
                            if (ImGui.MenuItem("Move Down") && i < trig.Commands.Count - 1)
                                (trig.Commands[i + 1], trig.Commands[i]) = (trig.Commands[i], trig.Commands[i + 1]);
                            if (ImGui.MenuItem("Delete Command"))
                            {
                                trig.Commands.RemoveAt(i);
                                ImGui.EndPopup();
                                break;
                            }
                            ImGui.EndPopup();
                        }
                    }
                    ImGui.Unindent(16f);
                }
            }
        }
    }

    private void RenderViewportToTexture()
    {
        if (_isPlaying && _runtime != null)
        {
            PrepareRuntimeLightMap(_runtime, ViewportW, ViewportH);
        }
        else
        {
            PrepareEditorLightMap(_currentMap, ViewportW, ViewportH);
        }

        Raylib.BeginTextureMode(_viewportTarget);
        Raylib.ClearBackground(new Color(22, 27, 36, 255));

        if (_isPlaying && _runtime != null)
        {
            _resourceManager.ImportedTilesetTextures.TryGetValue($"{_runtime.Map.Id}_tileset.png", out var rtTex);
            DrawRuntimeScene(_runtime, ViewportW, ViewportH, rtTex.Id > 0 ? rtTex : null);
        }
        else
        {
            double now = Raylib.GetTime();
            Raylib.DrawRectangle(0, 0, ViewportW, ViewportH, ParseHexColor(_currentMap.BackgroundColor, 255));
            DrawParallaxLayers(_currentMap, 0f, 0f, ViewportW, ViewportH, now);

            _resourceManager.ImportedTilesetTextures.TryGetValue($"{_currentMap.Id}_tileset.png", out var importedTex);
            Texture2D? tex = importedTex.Id > 0 ? importedTex : null;

            void DrawEditorEntity(EntityInstanceData ent)
            {
                var c = PrefabPalette.FirstOrDefault(p => p.PrefabId == ent.PrefabId).Color;
                if (c.A == 0) c = Color.Orange;
                Raylib.DrawRectangle((int)ent.X, (int)ent.Y, (int)ent.PhysicsOverride.Width, (int)ent.PhysicsOverride.Height, c);

                if (ent.PointLight?.Enabled == true)
                {
                    Color lc = ParseHexColor(ent.PointLight.Color, 170);
                    Raylib.DrawCircleLines(
                        (int)(ent.X + ent.PhysicsOverride.Width * 0.5f + ent.PointLight.OffsetX),
                        (int)(ent.Y + ent.PhysicsOverride.Height * 0.5f + ent.PointLight.OffsetY),
                        10f,
                        lc);
                }

                if (_mode == EditorMode.PhysicsMode)
                {
                    Raylib.DrawRectangleLines(
                        (int)(ent.X + ent.PhysicsOverride.OffsetX),
                        (int)(ent.Y + ent.PhysicsOverride.OffsetY),
                        (int)ent.PhysicsOverride.Width,
                        (int)ent.PhysicsOverride.Height,
                        Color.Lime);
                }
                if (ent.InstanceId == _selectedEntityId)
                    Raylib.DrawRectangleLines((int)ent.X - 2, (int)ent.Y - 2, (int)ent.PhysicsOverride.Width + 4, (int)ent.PhysicsOverride.Height + 4, Color.Yellow);

                Raylib.DrawText(ent.Name, (int)ent.X, (int)ent.Y - 12, 10, Color.White);
            }

            if (_currentMap.YSortEnabled)
            {
                DrawTileLayersByPass(_currentMap, "Ground", 0, 0, tex, _resourceManager.TilesetMeta, now);

                var yItems = new List<(float sortY, int order, Action draw)>();
                int ts = _currentMap.TileSize;
                foreach (var layer in _currentMap.Layers.Where(l => l.Visible && l.RenderPass.Equals("YSort", StringComparison.OrdinalIgnoreCase)))
                {
                    for (int r = 0; r < _currentMap.Height; r++)
                    {
                        for (int c = 0; c < _currentMap.Width; c++)
                        {
                            int tileId = layer.Tiles[r * _currentMap.Width + c];
                            if (tileId < 0) continue;
                            int capR = r, capC = c, capTile = tileId;
                            var capLayer = layer;
                            float sy = (r + 1) * ts + layer.YSortOffset;
                            yItems.Add((sy, 0, () => DrawTileCell(_currentMap, capLayer, capR, capC, capTile, 0, 0, tex, _resourceManager.TilesetMeta, now)));
                        }
                    }
                }
                foreach (var ent in _currentMap.Entities)
                {
                    var capEnt = ent;
                    float sy = capEnt.Y + capEnt.PhysicsOverride.Height + capEnt.FootOffset;
                    yItems.Add((sy, 1, () => DrawEditorEntity(capEnt)));
                }
                yItems.Sort((a, b) =>
                {
                    int cmp = a.sortY.CompareTo(b.sortY);
                    return cmp != 0 ? cmp : a.order.CompareTo(b.order);
                });
                foreach (var item in yItems) item.draw();

                DrawTileLayersByPass(_currentMap, "Overhead", 0, 0, tex, _resourceManager.TilesetMeta, now);
            }
            else
            {
                DrawMapTiles(_currentMap, showGrid: false, importedTexture: tex, tilesetMeta: _resourceManager.TilesetMeta, now: now);
                foreach (var ent in _currentMap.Entities)
                    DrawEditorEntity(ent);
            }

            // Grid overlay in Editor
            int gts = _currentMap.TileSize;
            for (int c = 0; c <= _currentMap.Width; c++)
                Raylib.DrawLine(c * gts, 0, c * gts, _currentMap.Height * gts, new Color(255, 255, 255, 24));
            for (int r = 0; r <= _currentMap.Height; r++)
                Raylib.DrawLine(0, r * gts, _currentMap.Width * gts, r * gts, new Color(255, 255, 255, 24));

            DrawForegroundFog(_currentMap, 0f, 0f, ViewportW, ViewportH, now);
            Draw2DLightingComposite(_currentMap, CollectEditorLightSources(_currentMap, 0f, 0f, now), ViewportW, ViewportH);
        }

        Raylib.EndTextureMode();
    }

    public static void DrawRuntimeScene(RuntimeWorld world, int viewportW, int viewportH, Texture2D? importedTilesetTex = null)
    {
        double now = Raylib.GetTime();
        int shakeX = (int)world.ScreenShakeOffsetX;
        int shakeY = (int)world.ScreenShakeOffsetY;
        int camOffX = (int)MathF.Round(-world.RenderCameraX) + shakeX;
        int camOffY = (int)MathF.Round(-world.RenderCameraY) + shakeY;

        Raylib.DrawRectangle(0, 0, viewportW, viewportH, ParseHexColor(world.Map.BackgroundColor, 255));
        DrawParallaxLayers(world.Map, world.RenderCameraX, world.RenderCameraY, viewportW, viewportH, now);

        void DrawRuntimeEntity(RuntimeEntity ent)
        {
            if (ent.HiddenByAnimTimer > 0f && string.IsNullOrEmpty(ent.ActiveClipId))
                return;

            var c = PrefabPalette.FirstOrDefault(p => p.PrefabId == ent.PrefabId).Color;
            if (c.A == 0)
            {
                if (ent.Tags.Contains("pet")) c = Color.Orange;
                else if (ent.Tags.Contains("ally")) c = Color.Lime;
                else c = Color.Red;
            }
            int ew = (int)ent.Physics.Width;
            int eh = (int)ent.Physics.Height;
            int groundEx = (int)ent.X + camOffX;
            int groundEy = (int)ent.Y + camOffY;
            bool showShadow = ent.Physics.GroundShadow ?? (world.Map.Physics.Mode == "BeltScroller25D");
            if (showShadow && ent.HiddenByAnimTimer <= 0f)
            {
                float sScale = Math.Clamp(1f - ent.Z / 220f, 0.45f, 1f);
                Raylib.DrawEllipse(groundEx + ew / 2, groundEy + eh - 2, (ew * 0.46f) * sScale, MathF.Max(3f, eh * 0.14f * sScale), new Color((byte)2, (byte)6, (byte)23, (byte)130));
            }
            int ex = groundEx;
            int ey = (int)(ent.Y - ent.Z) + camOffY;

            if (ent.AiTelegraphTimer > 0f)
                Raylib.DrawCircleLines(ex + ew / 2, ey + eh / 2, MathF.Max(ew, eh) * 0.72f, Color.Gold);

            if (ent.HiddenByAnimTimer <= 0f)
            {
                Raylib.DrawRectangle(ex, ey, ew, eh, c);
                if (ent.IsGuarding)
                {
                    int gx = ent.FacingSign >= 0 ? ex + ew + 2 : ex - 4;
                    Raylib.DrawRectangle(gx, ey + 2, 3, eh - 4, Color.SkyBlue);
                }
                if (ent.VfxFlashAlpha > 0.01f)
                {
                    byte fa = (byte)Math.Clamp((int)MathF.Round(ent.VfxFlashAlpha * 255f), 0, 255);
                    Raylib.DrawRectangle(ex, ey, ew, eh, ParseHexColor(ent.VfxFlashColor, fa));
                }
            }
            if (ent.ActiveLayers.Count > 0)
            {
                foreach (var layer in ent.ActiveLayers)
                {
                    var cfg = layer.Config;
                    if (!cfg.Enabled || cfg.Opacity <= 0.01f) continue;
                    byte alpha = (byte)Math.Clamp((int)MathF.Round(cfg.Opacity * 255f), 0, 255);
                    Color layerColor = ParseHexColor(cfg.TintColor, alpha);
                    if (string.IsNullOrWhiteSpace(cfg.TintColor))
                        layerColor = new Color(c.R, c.G, c.B, alpha);

                    var blend = cfg.BlendMode.ToLowerInvariant() switch
                    {
                        "additive" => BlendMode.Additive,
                        "screen" => BlendMode.Additive,
                        "multiply" => BlendMode.Multiplied,
                        _ => BlendMode.Alpha
                    };
                    Raylib.BeginBlendMode(blend);
                    int lx = ex + (int)cfg.OffsetX;
                    int ly = ey + (int)cfg.OffsetY;
                    if (cfg.Slot.Equals("Weapon", StringComparison.OrdinalIgnoreCase))
                    {
                        float cx = lx + ew * 0.5f + ent.ActiveAnimDirX * 14f;
                        float cy = ly + eh * 0.5f + ent.ActiveAnimDirY * 14f;
                        Raylib.DrawCircle((int)cx, (int)cy, MathF.Max(ew, 24) * 0.55f, layerColor);
                    }
                    else if (cfg.Slot.Equals("Overlay", StringComparison.OrdinalIgnoreCase))
                    {
                        Raylib.DrawCircle(lx + ew / 2, ly + eh / 2, MathF.Max(ew, eh) * 0.65f, layerColor);
                    }
                    else
                    {
                        Raylib.DrawRectangle(lx, ly, ew, eh, layerColor);
                    }
                    Raylib.EndBlendMode();
                }
            }
            if (ent.ActiveAnimFlashTimer > 0f)
                Raylib.DrawRectangleLines(ex - 2, ey - 2, ew + 4, eh + 4, Color.Gold);

            if ((ent.Tags.Contains("enemy") || ent.Tags.Contains("ally")) && ent.LocalNumbers.TryGetValue("hp", out var hpVal))
            {
                float maxHp = ent.LocalNumbers.TryGetValue("max_hp", out var mh) && mh > 0 ? (float)mh : 60f;
                float pct = Math.Clamp((float)hpVal / maxHp, 0f, 1f);
                Raylib.DrawRectangle(ex, ey - 8, ew, 4, new Color((byte)15, (byte)23, (byte)42, (byte)220));
                Raylib.DrawRectangle(ex, ey - 8, (int)(ew * pct), 4, ent.Tags.Contains("ally") ? Color.Green : Color.Red);
            }

            if (ent.Statuses.Count > 0)
            {
                var stMod = RuntimeWorld.AggregateStatusModifiers(ent.Statuses);
                if (!string.IsNullOrWhiteSpace(stMod.DominantColor))
                    Raylib.DrawRectangleLines(ex - 2, ey - 2, ew + 4, eh + 4, ParseHexColor(stMod.DominantColor, 220));
                int bx = ex;
                int by = ey - 30;
                foreach (var st in ent.Statuses.Take(4))
                {
                    string lbl = st.Stacks > 1 ? $"{st.Badge}x{st.Stacks}" : st.Badge;
                    int bw = Math.Max(22, lbl.Length * 6 + 6);
                    Raylib.DrawRectangle(bx, by, bw, 11, new Color((byte)10, (byte)15, (byte)28, (byte)220));
                    Raylib.DrawRectangleLines(bx, by, bw, 11, ParseHexColor(st.Color, 240));
                    Raylib.DrawText(lbl, bx + 3, by + 1, 8, ParseHexColor(st.Color, 255));
                    bx += bw + 2;
                }
            }

            foreach (var shape in ent.ActiveCueShapes)
            {
                if (shape.IsCircle)
                {
                    Raylib.DrawCircle((int)shape.X + camOffX, (int)shape.Y + camOffY, shape.Radius, new Color((byte)245, (byte)158, (byte)11, (byte)85));
                    Raylib.DrawCircleLines((int)shape.X + camOffX, (int)shape.Y + camOffY, shape.Radius, Color.Orange);
                }
                else
                {
                    Raylib.DrawRectangle((int)shape.X + camOffX, (int)shape.Y + camOffY, (int)shape.Width, (int)shape.Height, new Color((byte)251, (byte)113, (byte)133, (byte)85));
                    Raylib.DrawRectangleLines((int)shape.X + camOffX, (int)shape.Y + camOffY, (int)shape.Width, (int)shape.Height, Color.Pink);
                }
            }

            if (ent.ActiveAnimHitbox.HasValue && ent.ActiveCueShapes.Count == 0)
            {
                var hb = ent.ActiveAnimHitbox.Value;
                Raylib.DrawRectangle((int)hb.X + camOffX, (int)hb.Y + camOffY, (int)hb.Width, (int)hb.Height, new Color((byte)251, (byte)191, (byte)36, (byte)95));
                Raylib.DrawRectangleLines((int)hb.X + camOffX, (int)hb.Y + camOffY, (int)hb.Width, (int)hb.Height, Color.Gold);
            }

            Raylib.DrawText(ent.Name, ex, ey - 18, 10, Color.White);
        }

        bool loopX = world.Map.Camera.ScrollLoopMode is "horizontal" or "both";
        bool loopY = world.Map.Camera.ScrollLoopMode is "vertical" or "both";
        int tsDraw = Math.Max(1, world.Map.TileSize);
        int startCol = loopX ? (int)MathF.Floor(world.RenderCameraX / tsDraw) - 1 : 0;
        int endCol = loopX ? (int)MathF.Ceiling((world.RenderCameraX + viewportW) / tsDraw) + 1 : world.Map.Width - 1;
        int startRow = loopY ? (int)MathF.Floor(world.RenderCameraY / tsDraw) - 1 : 0;
        int endRow = loopY ? (int)MathF.Ceiling((world.RenderCameraY + viewportH) / tsDraw) + 1 : world.Map.Height - 1;

        if (world.Map.YSortEnabled)
        {
            DrawTileLayersByPass(world.Map, "Ground", camOffX, camOffY, importedTilesetTex, world.TilesetMeta, now, startCol, endCol, startRow, endRow, loopX, loopY);

            var yItems = new List<(float sortY, int order, Action draw)>();
            int ts = world.Map.TileSize;
            foreach (var layer in world.Map.Layers.Where(l => l.Visible && l.RenderPass.Equals("YSort", StringComparison.OrdinalIgnoreCase)))
            {
                for (int r = startRow; r <= endRow; r++)
                {
                    int wr = loopY ? ((r % world.Map.Height) + world.Map.Height) % world.Map.Height : r;
                    if (wr < 0 || wr >= world.Map.Height) continue;
                    for (int c = startCol; c <= endCol; c++)
                    {
                        int wc = loopX ? ((c % world.Map.Width) + world.Map.Width) % world.Map.Width : c;
                        if (wc < 0 || wc >= world.Map.Width) continue;
                        int tileId = layer.Tiles[wr * world.Map.Width + wc];
                        if (tileId < 0) continue;
                        int capR = r, capC = c, capWr = wr, capWc = wc, capTile = tileId;
                        var capLayer = layer;
                        float sy = (r + 1) * ts + layer.YSortOffset;
                        yItems.Add((sy, 0, () => DrawTileCell(world.Map, capLayer, capR, capC, capTile, camOffX, camOffY, importedTilesetTex, world.TilesetMeta, now, capWr, capWc)));
                    }
                }
            }
            foreach (var ent in world.Entities)
            {
                var capEnt = ent;
                float sy = capEnt.Y + capEnt.Physics.Height + capEnt.FootOffset;
                yItems.Add((sy, 1, () => DrawRuntimeEntity(capEnt)));
            }
            yItems.Sort((a, b) =>
            {
                int cmp = a.sortY.CompareTo(b.sortY);
                return cmp != 0 ? cmp : a.order.CompareTo(b.order);
            });
            foreach (var item in yItems) item.draw();

            DrawTileLayersByPass(world.Map, "Overhead", camOffX, camOffY, importedTilesetTex, world.TilesetMeta, now, startCol, endCol, startRow, endRow, loopX, loopY);
        }
        else
        {
            DrawMapTiles(world.Map, showGrid: false, offsetX: camOffX, offsetY: camOffY, importedTexture: importedTilesetTex, tilesetMeta: world.TilesetMeta, now: now, startCol: startCol, endCol: endCol, startRow: startRow, endRow: endRow, loopX: loopX, loopY: loopY);
            foreach (var ent in world.Entities)
                DrawRuntimeEntity(ent);
        }

        // Plugin World-Space Combat Visuals (Hitboxes, Slashes, EXP Gems, Floating Damage)
        world.PluginManager?.DispatchDrawWorld(world);

        // World-Space Particles (Fire, Magic Nova, Sparks) & Floating Combat Text
        world.Particles.RenderWorldParticles(camOffX, camOffY);
        foreach (var ft in world.FloatingTexts)
        {
            float progress = Math.Clamp(ft.Elapsed / Math.Max(0.01f, ft.Duration), 0f, 1f);
            float offsetX = 0f, offsetY = 0f;
            if (ft.ShakeAmplitude > 0f && ft.ShakeDuration > 0f && ft.Elapsed < ft.ShakeDuration)
            {
                float ratio = 1f - ft.Elapsed / ft.ShakeDuration;
                float decay = ratio * ratio;
                offsetX = MathF.Sin(ft.Elapsed * 64f + ft.Seed) * ft.ShakeAmplitude * decay;
                offsetY = MathF.Cos(ft.Elapsed * 52f + ft.Seed * 1.7f) * ft.ShakeAmplitude * 0.45f * decay;
            }
            float popScale = 1f;
            if (ft.Elapsed < 0.16f)
            {
                float t = ft.Elapsed / 0.16f;
                float easeOut = 1f - (1f - t) * (1f - t);
                float peak = ft.Kind == "crit" ? 1.62f : ft.Kind == "player_damage" ? 1.42f : 1.32f;
                popScale = peak - (peak - 1f) * easeOut;
            }
            float alphaF = progress <= 0.65f ? 1f : Math.Clamp(1f - (progress - 0.65f) / 0.35f, 0f, 1f);
            byte alpha = (byte)(alphaF * 255f);
            if (alpha <= 2) continue;

            int baseFontSize = ft.Kind == "crit" ? 16 : ft.Kind == "player_damage" ? 14 : 13;
            int fontSize = Math.Max(10, (int)MathF.Round(baseFontSize * popScale));
            string label = ft.Kind == "crit" ? $"CRIT {ft.Text}" : ft.Text;
            int tw = Raylib.MeasureText(label, fontSize);
            int drawX = (int)MathF.Round(ft.X + offsetX - camOffX - tw * 0.5f);
            int drawY = (int)MathF.Round(ft.Y + offsetY - camOffY);

            Color fillColor = !string.IsNullOrWhiteSpace(ft.ColorHex)
                ? ParseHexColor(ft.ColorHex, alpha)
                : ft.Kind switch
                {
                    "crit" => new Color((byte)253, (byte)224, (byte)71, alpha),
                    "player_damage" => new Color((byte)251, (byte)113, (byte)133, alpha),
                    "guard" => new Color((byte)147, (byte)197, (byte)253, alpha),
                    "dot" => new Color((byte)192, (byte)132, (byte)252, alpha),
                    "status" => new Color((byte)216, (byte)180, (byte)254, alpha),
                    "heal" => new Color((byte)74, (byte)222, (byte)128, alpha),
                    _ => new Color((byte)255, (byte)255, (byte)255, alpha)
                };
            Color outlineColor = new Color((byte)15, (byte)23, (byte)42, alpha);
            Raylib.DrawText(label, drawX - 1, drawY, fontSize, outlineColor);
            Raylib.DrawText(label, drawX + 1, drawY, fontSize, outlineColor);
            Raylib.DrawText(label, drawX, drawY - 1, fontSize, outlineColor);
            Raylib.DrawText(label, drawX, drawY + 1, fontSize, outlineColor);
            Raylib.DrawText(label, drawX, drawY, fontSize, fillColor);
        }

        // Foreground Fog / Sunbeams / Vignette & 2D Lighting Pass
        DrawForegroundFog(world.Map, world.RenderCameraX, world.RenderCameraY, viewportW, viewportH, now);
        Draw2DLightingComposite(world.Map, CollectRuntimeLightSources(world, camOffX, camOffY, now), viewportW, viewportH);

        // Playtest Live Debug Overlay (F3): Grid coords, Hitboxes/Hurtboxes, Velocity, Camera Deadzone
        if (world.ShowDebugOverlay)
        {
            DrawDebugOverlay(world, camOffX, camOffY, viewportW, viewportH);
        }

        // Pictures overlay
        foreach (var pic in world.Pictures.Values)
        {
            byte a = (byte)(Math.Clamp(pic.Opacity, 0f, 1f) * 230);
            Raylib.DrawRectangle((int)pic.X - 48, (int)pic.Y - 36, 96, 72, new Color((byte)30, (byte)41, (byte)59, a));
            Raylib.DrawRectangleLines((int)pic.X - 48, (int)pic.Y - 36, 96, 72, new Color((byte)56, (byte)189, (byte)248, a));
            Raylib.DrawText($"Pic #{pic.Id}", (int)pic.X - 36, (int)pic.Y - 6, 12, Color.White);
        }

        // Screen-Space Particles (Weather Rain/Snow/Leaves) & Screen Transfers/Tint/Flash
        world.Particles.RenderScreenParticles(0f, 0f);
        world.Particles.RenderScreenOverlays(0f, 0f, viewportW, viewportH);

        // Legacy Screen Tint & Flash fallback
        if (world.ScreenTintAlpha > 0.01f)
        {
            var t = world.ScreenTintColor;
            Raylib.DrawRectangle(0, 0, viewportW, viewportH, new Color(t.R, t.G, t.B, (byte)(world.ScreenTintAlpha * 255)));
        }
        if (world.ScreenFlashAlpha > 0.01f)
        {
            var f = world.ScreenFlashColor;
            Raylib.DrawRectangle(0, 0, viewportW, viewportH, new Color(f.R, f.G, f.B, (byte)(world.ScreenFlashAlpha * 255)));
        }

        // Timer HUD
        if (world.TimerVisible)
        {
            int mins = (int)world.TimerSeconds / 60;
            int secs = (int)world.TimerSeconds % 60;
            Raylib.DrawRectangle(viewportW - 106, 12, 94, 28, new Color(15, 23, 42, 220));
            Raylib.DrawRectangleLines(viewportW - 106, 12, 94, 28, Color.Gold);
            Raylib.DrawText($"{mins:00}:{secs:00}", viewportW - 92, 18, 16, Color.Gold);
        }

        // Custom HUD Overlay (Avatar, HP/MP Bars, Gold, Skill Slots, Quick Menu Button)
        if (!world.IsTitleScreen && world.GameSystem.Hud.Enabled)
        {
            DrawCustomHudOverlay(world);
        }

        // Scrolling Text (Credits/Intro)
        if (world.ActiveScrollingText != null)
        {
            Raylib.DrawRectangle(0, 0, viewportW, viewportH, new Color(10, 14, 22, 190));
            Raylib.DrawText(world.ActiveScrollingText, 80, (int)world.ScrollingY, 20, Color.White);
        }

        // Dialogue Typewriter Box
        if (world.IsDialogueOpen && world.ActiveDialogueText != null)
        {
            int boxY = world.ActiveDialoguePosition switch
            {
                "Top" => 24,
                "Middle" => viewportH / 2 - 52,
                _ => viewportH - 122
            };
            int shownChars = Math.Clamp((int)world.TypewriterProgress, 0, world.ActiveDialogueText.Length);
            string shownText = world.ActiveDialogueText[..shownChars];

            Raylib.DrawRectangle(40, boxY, viewportW - 80, 102, new Color(10, 15, 25, 235));
            Raylib.DrawRectangleLines(40, boxY, viewportW - 80, 102, Color.SkyBlue);
            Raylib.DrawText(world.ActiveDialogueSpeaker ?? "", 56, boxY + 12, 16, Color.Yellow);
            Raylib.DrawText(shownText, 56, boxY + 40, 16, Color.White);
            Raylib.DrawText("E / Space", viewportW - 140, boxY + 78, 12, Color.LightGray);
        }

        // Choices Box
        if (world.ActiveChoices != null)
        {
            int boxW = 300;
            int boxH = 44 + world.ActiveChoices.Branches.Count * 28;
            int bx = viewportW / 2 - boxW / 2;
            int by = viewportH / 2 - boxH / 2;
            Raylib.DrawRectangle(bx, by, boxW, boxH, new Color(10, 15, 25, 240));
            Raylib.DrawRectangleLines(bx, by, boxW, boxH, Color.Gold);
            Raylib.DrawText(world.ActiveChoices.Prompt, bx + 14, by + 10, 14, Color.SkyBlue);
            for (int i = 0; i < world.ActiveChoices.Branches.Count; i++)
            {
                bool sel = i == world.SelectedChoiceIndex;
                string prefix = sel ? "> " : "  ";
                Raylib.DrawText($"{prefix}{world.ActiveChoices.Branches[i].Label}", bx + 18, by + 36 + i * 28, 16, sel ? Color.Gold : Color.White);
            }
        }

        // InputNumber Box
        if (world.ActiveInputVarKey != null)
        {
            int bx = viewportW / 2 - 140;
            int by = viewportH / 2 - 48;
            Raylib.DrawRectangle(bx, by, 280, 96, new Color(10, 15, 25, 240));
            Raylib.DrawRectangleLines(bx, by, 280, 96, Color.Lime);
            Raylib.DrawText($"Input {world.ActiveInputVarKey}:", bx + 16, by + 14, 15, Color.LightGray);
            Raylib.DrawText(world.ActiveInputBuffer, bx + 16, by + 44, 24, Color.Lime);
        }

        // Start Game / Title Screen Overlay
        if (world.IsTitleScreen)
        {
            Raylib.DrawRectangle(0, 0, viewportW, viewportH, new Color(10, 15, 31, 245));
            if (world.GameSystem.StartScreen.ShowGridBackdrop)
            {
                for (int gx = 0; gx < viewportW; gx += 32)
                    Raylib.DrawLine(gx, 0, gx, viewportH, new Color(56, 189, 248, 22));
                for (int gy = 0; gy < viewportH; gy += 32)
                    Raylib.DrawLine(0, gy, viewportW, gy, new Color(56, 189, 248, 22));
            }
            Raylib.DrawText(world.GameSystem.StartScreen.TitleText, 72, 110, 28, Color.White);
            Raylib.DrawText(world.GameSystem.StartScreen.SubtitleText, 72, 148, 15, Color.SkyBlue);

            var btns = world.GameSystem.StartScreen.Buttons.Where(b => b.Enabled).ToList();
            for (int i = 0; i < btns.Count; i++)
            {
                bool sel = i == world.TitleCursor;
                int bx = 72, by = 220 + i * 38;
                Raylib.DrawRectangle(bx, by, 230, 32, sel ? new Color(37, 99, 235, 240) : new Color(15, 23, 42, 220));
                Raylib.DrawRectangleLines(bx, by, 230, 32, sel ? Color.SkyBlue : Color.Gray);
                Raylib.DrawText((sel ? "> " : "  ") + btns[i].Label, bx + 12, by + 8, 15, Color.White);
            }
            Raylib.DrawText(world.GameSystem.StartScreen.FooterText, 72, viewportH - 36, 12, Color.Gray);

            if (world.TitleSubModal == "load")
            {
                Raylib.DrawRectangle(140, 110, viewportW - 280, 300, new Color(15, 23, 42, 248));
                Raylib.DrawRectangleLines(140, 110, viewportW - 280, 300, Color.SkyBlue);
                Raylib.DrawText("LOAD GAME (Enter to Load, Esc Back)", 160, 126, 16, Color.SkyBlue);
                for (int s = 0; s < world.SaveSlots.Length; s++)
                {
                    var slot = world.SaveSlots[s];
                    bool sel = s == world.MenuItemCursor;
                    string txt = slot == null ? $"Slot {s + 1}: Empty" : $"Slot {s + 1}: {slot.MapName} HP {slot.Hp} ({slot.PlaySeconds}s)";
                    Raylib.DrawText((sel ? "> " : "  ") + txt, 165, 168 + s * 32, 14, sel ? Color.Gold : Color.White);
                }
            }
            else if (world.TitleSubModal == "setting")
            {
                Raylib.DrawRectangle(140, 140, viewportW - 280, 220, new Color(15, 23, 42, 248));
                Raylib.DrawRectangleLines(140, 140, viewportW - 280, 220, Color.SkyBlue);
                Raylib.DrawText("SETTINGS (Left/Right BGM, Enter Speed, Esc Back)", 160, 160, 14, Color.SkyBlue);
                Raylib.DrawText($"BGM Volume: {world.SystemUi.BgmVolume}%", 170, 204, 16, Color.White);
                Raylib.DrawText($"Text Speed: {world.TextSpeed}", 170, 238, 16, Color.White);
            }
        }

        // In-Game Pause Menu Overlay (8 Sections)
        if (world.IsInGameMenuOpen && !world.IsTitleScreen)
        {
            Raylib.DrawRectangle(0, 0, viewportW, viewportH, new Color(5, 10, 20, 200));
            Raylib.DrawRectangle(36, 36, viewportW - 72, viewportH - 72, new Color(15, 23, 42, 245));
            Raylib.DrawRectangleLines(36, 36, viewportW - 72, viewportH - 72, Color.SkyBlue);

            var tabs = world.GameSystem.MenuSections.Where(t => t.Enabled).ToList();
            for (int i = 0; i < tabs.Count; i++)
            {
                bool sel = i == world.MenuTabCursor;
                int ty = 56 + i * 36;
                Raylib.DrawRectangle(52, ty, 150, 30, sel ? new Color(37, 99, 235, 230) : new Color(30, 41, 59, 180));
                Raylib.DrawText(tabs[i].Label, 64, ty + 7, 14, sel ? Color.White : Color.LightGray);
            }

            if (tabs.Count > 0)
            {
                var curTab = tabs[Math.Clamp(world.MenuTabCursor, 0, tabs.Count - 1)];
                int cx = 224, cy = 56;
                Raylib.DrawText($"{curTab.Label.ToUpperInvariant()} — {curTab.Subtitle}", cx, cy, 16, Color.SkyBlue);
                int gold = (int)Math.Round(world.GlobalVars.TryGetValue("gold", out var g) ? g : 0);
                int hp = (int)Math.Round(world.GlobalVars.TryGetValue("player_hp", out var h) ? h : 100);
                int mp = (int)Math.Round(world.GlobalVars.TryGetValue("player_mp", out var m) ? m : 45);
                Raylib.DrawText($"HP {hp} | MP {mp} | Gold {gold}", cx, cy + 26, 13, Color.Gold);

                int rowY = cy + 60;
                switch (curTab.Id)
                {
                    case "character":
                        for (int i = 0; i < world.GameSystem.Characters.Count; i++)
                        {
                            var ch = world.GameSystem.Characters[i];
                            Raylib.DrawText($"{ch.Name} (Lv.{ch.Level} {ch.TitleClass}) ATK:{ch.Atk} DEF:{ch.Def} | {ch.WeaponName}", cx, rowY + i * 38, 13, Color.White);
                        }
                        break;
                    case "equipment":
                    {
                        var chars = world.GameSystem.Characters;
                        var ch = chars.Count > 0 ? chars[Math.Clamp(world.EquipmentCharIdx, 0, chars.Count - 1)] : null;
                        if (ch != null)
                        {
                            var prof = world.ResolveCharacterCombatProfile(ch);
                            Raylib.DrawText($"Hero: {ch.Name} [Tab Switch] | [P] Protect:{(world.EnchantProtectFlag ? "ON" : "OFF")} | [B] Blessed:{(world.EnchantBlessedFlag ? "ON" : "OFF")}", cx, rowY - 22, 12, Color.SkyBlue);
                            Raylib.DrawText($"Stats: ATK {prof.Atk} DEF {prof.Def} MAT {prof.Mat} CRIT +{prof.CritChanceBonus:0.#}% LCH +{prof.LifeStealPercent:0.#}% DR {prof.DamageReductionPercent:0.#}%", cx, rowY - 6, 11, Color.LightGray);
                            var eqSlots = new (string Label, EquipmentInstanceData? Data)[]
                            {
                                ("Weapon", ch.EquippedGear?.Weapon),
                                ("Armor", ch.EquippedGear?.Armor),
                                ("Accessory", ch.EquippedGear?.Accessory)
                            };
                            for (int si = 0; si < 3; si++)
                            {
                                bool s = si == world.MenuItemCursor;
                                var eq = eqSlots[si].Data;
                                string title = eq != null ? $"{RuntimeWorld.FormatEquipmentDisplayName(eq)} [{eq.Ruleset} {eq.GradePercent}%]" : "(Empty)";
                                Raylib.DrawText($"{(s ? "> " : "  ")}[{eqSlots[si].Label}] {title}  (Enter:+1 / U:Unequip)", cx, rowY + 14 + si * 24, 13, s ? Color.Gold : (eq != null && eq.EnchantLevel >= 7 ? Color.SkyBlue : Color.White));
                            }
                            var gearBag = world.Inventory.Where(i => i.EquipmentData != null).ToList();
                            Raylib.DrawText($"Bag Equipment ({gearBag.Count}):", cx, rowY + 94, 12, Color.Gray);
                            for (int bi = 0; bi < gearBag.Count; bi++)
                            {
                                bool s = (3 + bi) == world.MenuItemCursor;
                                var eq = gearBag[bi].EquipmentData!;
                                Raylib.DrawText($"{(s ? "> " : "  ")}{RuntimeWorld.FormatEquipmentDisplayName(eq)} ({eq.Slot} · {eq.Ruleset} {eq.GradePercent}%) [Enter:Equip]", cx, rowY + 114 + bi * 22, 13, s ? Color.Gold : Color.White);
                            }
                        }
                        break;
                    }
                    case "item":
                        for (int i = 0; i < world.Inventory.Count; i++)
                        {
                            var it = world.Inventory[i];
                            bool s = i == world.MenuItemCursor;
                            string suffix = it.EquipmentData != null ? $"[{it.EquipmentData.Slot} · {it.EquipmentData.Ruleset} {it.EquipmentData.GradePercent}%]" : $"(+{it.HealHp}HP +{it.HealMp}MP)";
                            Raylib.DrawText($"{(s ? "> " : "  ")}{it.Name} x{it.Quantity} {suffix}", cx, rowY + i * 28, 14, s ? Color.Gold : Color.White);
                        }
                        break;
                    case "crafting":
                    {
                        var recipes = world.ResolveFilteredCraftingRecipes();
                        Raylib.DrawText($"Station: {world.CraftingStationFilter} · Enter to Craft", cx, rowY - 22, 12, Color.SkyBlue);
                        for (int i = 0; i < recipes.Count; i++)
                        {
                            var rec = recipes[i];
                            bool s = i == world.MenuItemCursor;
                            bool ready = world.CanCraftRecipe(rec, out var reason);
                            string ings = string.Join(", ", rec.Ingredients.Select(ing => $"{ing.ItemId} {world.GetOwnedItemQuantity(ing.ItemId)}/{ing.Quantity}"));
                            string line = $"{(s ? "> " : "  ")}{rec.Name} -> {rec.ResultItemId} x{rec.ResultQuantity} [{ings}] {(rec.GoldCost > 0 ? $"({rec.GoldCost}G)" : "")}";
                            Raylib.DrawText(line, cx, rowY + i * 32, 13, s ? (ready ? Color.Gold : Color.Orange) : (ready ? Color.White : Color.Gray));
                            if (s && !ready)
                                Raylib.DrawText($"    Blocked: {reason}", cx, rowY + i * 32 + 15, 11, Color.Orange);
                        }
                        break;
                    }
                    case "skill":
                        for (int i = 0; i < world.GameSystem.Skills.Count; i++)
                        {
                            var sk = world.GameSystem.Skills[i];
                            bool s = i == world.MenuItemCursor;
                            Raylib.DrawText($"{(s ? "> " : "  ")}{sk.Name} [{sk.Element}] ({sk.MpCost} MP)", cx, rowY + i * 28, 14, s ? Color.Gold : Color.White);
                        }
                        break;
                    case "quest":
                        for (int i = 0; i < world.Quests.Count; i++)
                        {
                            var q = world.Quests[i];
                            Raylib.DrawText($"[{q.Status}] {q.Title} — Giver: {q.Giver} ({q.RewardGold}G)", cx, rowY + i * 34, 13, q.Status == "Completed" ? Color.Lime : Color.White);
                        }
                        break;
                    case "status":
                        var lead = world.GameSystem.Characters.FirstOrDefault();
                        if (lead != null)
                        {
                            var prof = world.ResolveCharacterCombatProfile(lead);
                            Raylib.DrawText($"Leader: {lead.Name} · ATK {prof.Atk} DEF {prof.Def} MAT {prof.Mat} SPD {prof.Spd} CRIT +{prof.CritChanceBonus:0.#}%", cx, rowY, 14, Color.White);
                            Raylib.DrawText($"Equipment: {lead.WeaponName} / {lead.ArmorName} / {lead.AccessoryName}", cx, rowY + 28, 14, Color.LightGray);
                        }
                        break;
                    case "save":
                    case "load":
                        for (int i = 0; i < world.SaveSlots.Length; i++)
                        {
                            var slot = world.SaveSlots[i];
                            bool s = i == world.MenuItemCursor;
                            string label = slot == null ? $"Slot {i + 1}: Empty" : $"Slot {i + 1}: {slot.MapName} HP {slot.Hp} ({slot.PlaySeconds}s)";
                            Raylib.DrawText((s ? "> " : "  ") + label, cx, rowY + i * 32, 14, s ? Color.Gold : Color.White);
                        }
                        break;
                    case "setting":
                        string[] opts =
                        {
                            $"BGM Volume: {world.SystemUi.BgmVolume}%",
                            $"SFX Volume: {world.SystemUi.SfxVolume}%",
                            $"Text Speed: {world.TextSpeed}",
                            "Return to Title Screen"
                        };
                        for (int i = 0; i < opts.Length; i++)
                        {
                            bool s = i == world.MenuItemCursor;
                            Raylib.DrawText((s ? "> " : "  ") + opts[i], cx, rowY + i * 32, 14, s ? Color.Gold : Color.White);
                        }
                        break;
                }
            }
            Raylib.DrawText("Left/Right: Switch Tab · Up/Down: Select · Enter: Confirm · M/Esc: Close", 52, viewportH - 60, 12, Color.Gray);
        }
    }

    private static void DrawDebugOverlay(RuntimeWorld world, int camOffX, int camOffY, int viewportW, int viewportH)
    {
        int ts = Math.Max(8, world.Map.TileSize);
        int minCol = Math.Max(0, (int)MathF.Floor(world.RenderCameraX / ts));
        int maxCol = Math.Min(world.Map.Width - 1, (int)MathF.Ceiling((world.RenderCameraX + viewportW) / ts));
        int minRow = Math.Max(0, (int)MathF.Floor(world.RenderCameraY / ts));
        int maxRow = Math.Min(world.Map.Height - 1, (int)MathF.Ceiling((world.RenderCameraY + viewportH) / ts));

        Color gridCol = new(56, 189, 248, 55);
        for (int c = minCol; c <= maxCol + 1; c++)
        {
            int x = c * ts + camOffX;
            Raylib.DrawLine(x, minRow * ts + camOffY, x, (maxRow + 1) * ts + camOffY, gridCol);
        }
        for (int r = minRow; r <= maxRow + 1; r++)
        {
            int y = r * ts + camOffY;
            Raylib.DrawLine(minCol * ts + camOffX, y, (maxCol + 1) * ts + camOffX, y, gridCol);
        }
        for (int r = minRow; r <= maxRow; r += 2)
        {
            for (int c = minCol; c <= maxCol; c += 2)
                Raylib.DrawText($"{c},{r}", c * ts + camOffX + 2, r * ts + camOffY + 2, 9, new Color(148, 163, 184, 150));
        }

        // Entity Hitbox/Hurtbox Colliders & Velocity vectors
        foreach (var ent in world.Entities)
        {
            float hx = ent.X + ent.Physics.OffsetX + camOffX;
            float hy = ent.Y + ent.Physics.OffsetY + camOffY;
            bool isPlayer = ent.Tags.Contains("player");
            bool isEnemy = ent.Tags.Contains("enemy") || ent.Tags.Contains("hazard");
            Color boxCol = isPlayer ? Color.SkyBlue : isEnemy ? Color.Red : Color.Lime;

            if (ent.Physics.ColliderType.Equals("Circle", StringComparison.OrdinalIgnoreCase))
            {
                float rad = ent.Physics.Radius > 0 ? ent.Physics.Radius : ent.Physics.Width * 0.5f;
                Raylib.DrawCircleLines((int)(hx + ent.Physics.Width * 0.5f), (int)(hy + ent.Physics.Height * 0.5f), rad, boxCol);
            }
            else
            {
                Raylib.DrawRectangleLines((int)hx, (int)hy, (int)ent.Physics.Width, (int)ent.Physics.Height, boxCol);
            }

            if (MathF.Abs(ent.Vx) > 1f || MathF.Abs(ent.Vy) > 1f)
            {
                int cx = (int)(hx + ent.Physics.Width * 0.5f);
                int cy = (int)(hy + ent.Physics.Height * 0.5f);
                Raylib.DrawLine(cx, cy, cx + (int)(ent.Vx * 0.16f), cy + (int)(ent.Vy * 0.16f), Color.Yellow);
            }
        }

        // Camera Deadzone box
        var cam = world.Map.Camera;
        if (cam.DeadzoneEnabled)
        {
            int dzW = (int)Math.Max(16, cam.DeadzoneWidth);
            int dzH = (int)Math.Max(16, cam.DeadzoneHeight);
            int dzX = viewportW / 2 - dzW / 2;
            int dzY = viewportH / 2 - dzH / 2;
            Raylib.DrawRectangleLines(dzX, dzY, dzW, dzH, new Color(250, 204, 21, 210));
            Raylib.DrawLine(viewportW / 2 - 8, viewportH / 2, viewportW / 2 + 8, viewportH / 2, Color.Gold);
            Raylib.DrawLine(viewportW / 2, viewportH / 2 - 8, viewportW / 2, viewportH / 2 + 8, Color.Gold);
            Raylib.DrawText($"DEADZONE {dzW}x{dzH}", dzX + 4, dzY + 4, 10, Color.Gold);
        }

        Raylib.DrawRectangle(8, viewportH - 26, 360, 20, new Color(10, 15, 28, 210));
        Raylib.DrawText($"[F3 DEBUG] Cam({world.RenderCameraX:0},{world.RenderCameraY:0}) Ent:{world.Entities.Count} Fx:{world.Particles.ActiveParticleCount}",
            14, viewportH - 21, 11, Color.Gold);
    }

    private string _dbgNewSwitchKey = "door_opened";
    private string _dbgNewVarKey = "bonus_score";
    private double _dbgNewVarVal = 100;

    private void DrawPlaytestLiveDebugger(RuntimeWorld world)
    {
        ImGui.SetNextWindowSize(new Vector2(440, 460), ImGuiCond.FirstUseEver);
        bool open = world.ShowDebugOverlay;
        if (!ImGui.Begin("Playtest Live Debugger (F3)", ref open))
        {
            world.ShowDebugOverlay = open;
            ImGui.End();
            return;
        }
        world.ShowDebugOverlay = open;

        ImGui.TextColored(new Vector4(0.98f, 0.80f, 0.28f, 1f),
            $"Map: {world.Map.Name}  |  Cam: ({world.RenderCameraX:0}, {world.RenderCameraY:0})  |  Particles: {world.Particles.ActiveParticleCount}");
        ImGui.Separator();

        if (ImGui.BeginTabBar("LiveDebugTabs"))
        {
            if (ImGui.BeginTabItem("Switches"))
            {
                ImGui.InputText("New Switch##dbgsw", ref _dbgNewSwitchKey, 48);
                ImGui.SameLine();
                if (ImGui.Button("Add ON") && !string.IsNullOrWhiteSpace(_dbgNewSwitchKey))
                    world.GlobalSwitches[_dbgNewSwitchKey.Trim()] = true;
                ImGui.Separator();

                foreach (var key in world.GlobalSwitches.Keys.OrderBy(k => k).ToList())
                {
                    bool v = world.GlobalSwitches[key];
                    if (ImGui.Checkbox($"{key}##sw_{key}", ref v))
                        world.GlobalSwitches[key] = v;
                }
                ImGui.EndTabItem();
            }

            if (ImGui.BeginTabItem("Variables"))
            {
                ImGui.InputText("Key##dbgvk", ref _dbgNewVarKey, 48);
                ImGui.InputDouble("Value##dbgvv", ref _dbgNewVarVal);
                if (ImGui.Button("Set Variable") && !string.IsNullOrWhiteSpace(_dbgNewVarKey))
                    world.GlobalVars[_dbgNewVarKey.Trim()] = _dbgNewVarVal;
                ImGui.Separator();

                foreach (var key in world.GlobalVars.Keys.OrderBy(k => k).ToList())
                {
                    double val = world.GlobalVars[key];
                    ImGui.PushID(key);
                    if (ImGui.InputDouble(key, ref val, 1, 10, "%.2f"))
                        world.GlobalVars[key] = val;
                    ImGui.PopID();
                }
                ImGui.EndTabItem();
            }

            if (ImGui.BeginTabItem("Entities"))
            {
                foreach (var ent in world.Entities.ToList())
                {
                    if (ImGui.TreeNode($"{ent.Name} ({ent.InstanceId}) [{ent.X:0},{ent.Y:0}]##ent_{ent.InstanceId}"))
                    {
                        float ex = ent.X, ey = ent.Y;
                        if (ImGui.DragFloat("X", ref ex, 1f)) ent.X = ex;
                        if (ImGui.DragFloat("Y", ref ey, 1f)) ent.Y = ey;

                        ImGui.Text("SelfSwitches:");
                        foreach (var ss in new[] { "A", "B", "C", "D" })
                        {
                            ImGui.SameLine();
                            bool on = ent.SelfSwitches.TryGetValue(ss, out var sv) && sv;
                            if (ImGui.Checkbox($"{ss}##{ent.InstanceId}_{ss}", ref on))
                                ent.SelfSwitches[ss] = on;
                        }
                        if (!ent.Tags.Contains("player") && ImGui.SmallButton($"Destroy##del_{ent.InstanceId}"))
                            ent.Destroyed = true;
                        ImGui.TreePop();
                    }
                }
                ImGui.EndTabItem();
            }

            ImGui.EndTabBar();
        }
        ImGui.End();
    }

    private static Color ParseHexColor(string? hex, byte alpha = 255)
    {
        if (string.IsNullOrWhiteSpace(hex)) return new Color((byte)56, (byte)189, (byte)248, alpha);
        string h = hex.Trim().TrimStart('#');
        if (h.Length == 6 &&
            byte.TryParse(h[..2], System.Globalization.NumberStyles.HexNumber, null, out byte r) &&
            byte.TryParse(h[2..4], System.Globalization.NumberStyles.HexNumber, null, out byte g) &&
            byte.TryParse(h[4..6], System.Globalization.NumberStyles.HexNumber, null, out byte b))
        {
            return new Color(r, g, b, alpha);
        }
        return new Color((byte)56, (byte)189, (byte)248, alpha);
    }

    private static void DrawCustomHudOverlay(RuntimeWorld world)
    {
        var hud = world.GameSystem.Hud;
        byte alpha = (byte)Math.Clamp((int)Math.Round(hud.Opacity / 100.0 * 240), 40, 250);

        var lead = world.GameSystem.Characters.FirstOrDefault();
        int maxHp = lead?.MaxHp ?? Math.Max(100, world.SystemUi.StartingHp);
        int maxMp = lead?.MaxMp ?? 45;
        int hp = Math.Clamp((int)Math.Round(world.GlobalVars.TryGetValue("player_hp", out var hpVal) ? hpVal : maxHp), 0, maxHp);
        int mp = Math.Clamp((int)Math.Round(world.GlobalVars.TryGetValue("player_mp", out var mpVal) ? mpVal : maxMp), 0, maxMp);
        int gold = (int)Math.Round(world.GlobalVars.TryGetValue("gold", out var gVal) ? gVal : world.SystemUi.StartingGold);

        if (hud.Widgets.TryGetValue("avatar", out var av) && av.Visible)
        {
            Raylib.DrawRectangle(av.X, av.Y, av.Width, av.Height, ParseHexColor(av.BgColor, alpha));
            Raylib.DrawRectangleLines(av.X, av.Y, av.Width, av.Height, ParseHexColor(av.BorderColor, 255));
            string initials = (lead?.Name ?? "H")[..1].ToUpperInvariant();
            Raylib.DrawText(initials, av.X + av.Width / 2 - 6, av.Y + av.Height / 2 - 12, 22, ParseHexColor(av.FillColor, 255));
            if (av.ShowText)
                Raylib.DrawText($"Lv.{lead?.Level ?? 1}", av.X + 6, av.Y + av.Height - 16, 11, Color.Gold);
        }

        if (hud.Widgets.TryGetValue("hpBar", out var hpW) && hpW.Visible)
        {
            float ratio = maxHp > 0 ? Math.Clamp((float)hp / maxHp, 0f, 1f) : 0f;
            Raylib.DrawRectangle(hpW.X, hpW.Y, hpW.Width, hpW.Height, ParseHexColor(hpW.BgColor, alpha));
            Raylib.DrawRectangle(hpW.X + 2, hpW.Y + 2, Math.Max(0, (int)((hpW.Width - 4) * ratio)), Math.Max(2, hpW.Height - 4), ParseHexColor(hpW.FillColor, 235));
            Raylib.DrawRectangleLines(hpW.X, hpW.Y, hpW.Width, hpW.Height, ParseHexColor(hpW.BorderColor, 255));
            if (hpW.ShowText)
                Raylib.DrawText($"HP {hp}/{maxHp}", hpW.X + 8, hpW.Y + Math.Max(2, hpW.Height / 2 - 6), 12, ParseHexColor(hpW.TextColor, 255));
        }

        if (hud.Widgets.TryGetValue("mpBar", out var mpW) && mpW.Visible)
        {
            float ratio = maxMp > 0 ? Math.Clamp((float)mp / maxMp, 0f, 1f) : 0f;
            Raylib.DrawRectangle(mpW.X, mpW.Y, mpW.Width, mpW.Height, ParseHexColor(mpW.BgColor, alpha));
            Raylib.DrawRectangle(mpW.X + 2, mpW.Y + 2, Math.Max(0, (int)((mpW.Width - 4) * ratio)), Math.Max(2, mpW.Height - 4), ParseHexColor(mpW.FillColor, 235));
            Raylib.DrawRectangleLines(mpW.X, mpW.Y, mpW.Width, mpW.Height, ParseHexColor(mpW.BorderColor, 255));
            if (mpW.ShowText)
                Raylib.DrawText($"MP {mp}/{maxMp}", mpW.X + 8, mpW.Y + Math.Max(1, mpW.Height / 2 - 5), 11, ParseHexColor(mpW.TextColor, 255));

            var plEnt = world.Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
            if (plEnt != null && plEnt.Statuses.Count > 0)
            {
                int sx = mpW.X;
                int sy = mpW.Y + mpW.Height + 6;
                foreach (var st in plEnt.Statuses.Take(6))
                {
                    string lbl = st.Stacks > 1 ? $"{st.Badge}x{st.Stacks} {st.RemainingTurns}T" : $"{st.Badge} {st.RemainingTurns}T";
                    int bw = Math.Max(34, lbl.Length * 6 + 8);
                    Raylib.DrawRectangle(sx, sy, bw, 14, new Color((byte)15, (byte)23, (byte)42, alpha));
                    Raylib.DrawRectangleLines(sx, sy, bw, 14, ParseHexColor(st.Color, 240));
                    Raylib.DrawText(lbl, sx + 4, sy + 2, 10, ParseHexColor(st.Color, 255));
                    sx += bw + 4;
                }
            }
        }

        if (hud.Widgets.TryGetValue("goldBadge", out var gb) && gb.Visible)
        {
            Raylib.DrawRectangle(gb.X, gb.Y, gb.Width, gb.Height, ParseHexColor(gb.BgColor, alpha));
            Raylib.DrawRectangleLines(gb.X, gb.Y, gb.Width, gb.Height, ParseHexColor(gb.BorderColor, 255));
            Raylib.DrawText($"{gold} G · {world.Map.Name}", gb.X + 8, gb.Y + Math.Max(4, gb.Height / 2 - 6), 12, ParseHexColor(gb.TextColor, 255));
        }

        if (hud.Widgets.TryGetValue("quickMenuBtn", out var mb) && mb.Visible)
        {
            Raylib.DrawRectangle(mb.X, mb.Y, mb.Width, mb.Height, ParseHexColor(mb.BgColor, alpha));
            Raylib.DrawRectangleLines(mb.X, mb.Y, mb.Width, mb.Height, ParseHexColor(mb.BorderColor, 255));
            string menuKeyLabel = hud.Hotkeys.FirstOrDefault(h => h.ActionId == "open_menu")?.KeyLabel ?? "M";
            Raylib.DrawText($"[{menuKeyLabel}] MENU", mb.X + 8, mb.Y + Math.Max(4, mb.Height / 2 - 6), 11, ParseHexColor(mb.TextColor, 255));
        }

        if (hud.Widgets.TryGetValue("skillBar", out var sb) && sb.Visible)
        {
            bool vertical = sb.StyleVariant.Equals("Vertical", StringComparison.OrdinalIgnoreCase);
            int sz = Math.Clamp(hud.SkillSlotSize, 32, 72);
            int gap = Math.Clamp(hud.SkillSlotGap, 2, 20);
            for (int i = 0; i < hud.SkillSlots.Count; i++)
            {
                var slot = hud.SkillSlots[i];
                int sx = sb.X + (vertical ? 0 : i * (sz + gap));
                int sy = sb.Y + (vertical ? i * (sz + gap) : 0);
                var sk = world.GameSystem.Skills.FirstOrDefault(s => s.Id == slot.SkillId);
                double cd = world.SkillCooldowns.TryGetValue(slot.SlotIndex, out var cdVal) ? cdVal : 0.0;

                Raylib.DrawRectangle(sx, sy, sz, sz, new Color((byte)15, (byte)23, (byte)42, alpha));
                Raylib.DrawRectangleLines(sx, sy, sz, sz, ParseHexColor(slot.AccentColor, 255));
                Raylib.DrawText(slot.IconSymbol, sx + sz / 2 - 4, sy + 10, 16, ParseHexColor(slot.AccentColor, 255));
                Raylib.DrawText(slot.Label, sx + 4, sy + sz - 14, 10, Color.White);
                if (hud.ShowHotkeyBadges)
                    Raylib.DrawText(slot.HotkeyLabel, sx + 4, sy + 3, 10, Color.Gold);
                if (hud.ShowSkillMpCost && sk != null)
                    Raylib.DrawText($"{sk.MpCost}", sx + sz - 14, sy + 3, 10, Color.SkyBlue);
                if (hud.ShowSkillCooldowns && cd > 0.05)
                {
                    Raylib.DrawRectangle(sx, sy, sz, sz, new Color((byte)5, (byte)10, (byte)18, (byte)180));
                    Raylib.DrawText($"{cd:0.0}s", sx + 8, sy + sz / 2 - 6, 12, Color.Yellow);
                }
            }
        }
    }

    private static void EnsureSharedLightMap(int w, int h)
    {
        if (_sharedLightMap.Id > 0 && _sharedLightMap.Texture.Width == w && _sharedLightMap.Texture.Height == h)
            return;
        if (_sharedLightMap.Id > 0)
            Raylib.UnloadRenderTexture(_sharedLightMap);
        _sharedLightMap = Raylib.LoadRenderTexture(w, h);
    }

    public static void DisposeSharedRenderTargets()
    {
        if (_sharedLightMap.Id > 0)
        {
            Raylib.UnloadRenderTexture(_sharedLightMap);
            _sharedLightMap = default;
        }
    }

    private static List<(float x, float y, Color color, float radius, float intensity)> CollectEditorLightSources(
        MapData map,
        float offsetX,
        float offsetY,
        double now)
    {
        var list = new List<(float, float, Color, float, float)>();
        if (!map.Lighting.Enabled) return list;

        var playerEnt = map.Entities.FirstOrDefault(e => e.Tags.Contains("player"));
        if (map.Lighting.PlayerLight.Enabled && playerEnt != null)
        {
            var pl = map.Lighting.PlayerLight;
            float flick = 1f + MathF.Sin((float)now * pl.FlickerSpeed) * pl.FlickerAmount;
            list.Add((
                playerEnt.X + playerEnt.PhysicsOverride.Width * 0.5f + pl.OffsetX + offsetX,
                playerEnt.Y + playerEnt.PhysicsOverride.Height * 0.5f + pl.OffsetY + offsetY,
                ParseHexColor(pl.Color, 255),
                MathF.Max(16f, pl.Radius * flick),
                Math.Clamp(pl.Intensity, 0.1f, 1.5f)));
        }

        foreach (var ent in map.Entities)
        {
            if (ent.PointLight?.Enabled != true) continue;
            var el = ent.PointLight;
            float flick = 1f + MathF.Sin((float)now * el.FlickerSpeed + ent.X * 0.13f) * el.FlickerAmount;
            list.Add((
                ent.X + ent.PhysicsOverride.Width * 0.5f + el.OffsetX + offsetX,
                ent.Y + ent.PhysicsOverride.Height * 0.5f + el.OffsetY + offsetY,
                ParseHexColor(el.Color, 255),
                MathF.Max(16f, el.Radius * flick),
                Math.Clamp(el.Intensity, 0.1f, 1.5f)));
        }
        return list;
    }

    private static List<(float x, float y, Color color, float radius, float intensity)> CollectRuntimeLightSources(
        RuntimeWorld world,
        int camOffX,
        int camOffY,
        double now)
    {
        var list = new List<(float, float, Color, float, float)>();
        if (!world.Map.Lighting.Enabled) return list;

        var playerEnt = world.Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (world.Map.Lighting.PlayerLight.Enabled && playerEnt != null)
        {
            var pl = world.Map.Lighting.PlayerLight;
            float flick = 1f + MathF.Sin((float)now * pl.FlickerSpeed) * pl.FlickerAmount;
            list.Add((
                playerEnt.X + playerEnt.Physics.Width * 0.5f + pl.OffsetX + camOffX,
                playerEnt.Y + playerEnt.Physics.Height * 0.5f + pl.OffsetY + camOffY,
                ParseHexColor(pl.Color, 255),
                MathF.Max(16f, pl.Radius * flick),
                Math.Clamp(pl.Intensity, 0.1f, 1.5f)));
        }

        foreach (var ent in world.Entities)
        {
            if (ent.Destroyed || ent.PointLight?.Enabled != true) continue;
            var el = ent.PointLight;
            float flick = 1f + MathF.Sin((float)now * el.FlickerSpeed + ent.X * 0.13f) * el.FlickerAmount;
            list.Add((
                ent.X + ent.Physics.Width * 0.5f + el.OffsetX + camOffX,
                ent.Y + ent.Physics.Height * 0.5f + el.OffsetY + camOffY,
                ParseHexColor(el.Color, 255),
                MathF.Max(16f, el.Radius * flick),
                Math.Clamp(el.Intensity, 0.1f, 1.5f)));
        }

        var pLights = new List<(float x, float y, Color color, float radius, float intensity)>();
        world.Particles.CollectWorldPointLights(pLights, 48);
        foreach (var pl in pLights)
            list.Add((pl.x + camOffX, pl.y + camOffY, pl.color, pl.radius, pl.intensity));

        return list;
    }

    private static void PrepareEditorLightMap(MapData map, int vw, int vh)
    {
        if (!map.Lighting.Enabled) return;
        PrepareLightMapFromSources(map, CollectEditorLightSources(map, 0f, 0f, Raylib.GetTime()), vw, vh);
    }

    public static void PrepareRuntimeLightMap(RuntimeWorld world, int vw, int vh)
    {
        if (!world.Map.Lighting.Enabled) return;
        int camOffX = (int)MathF.Round(-world.RenderCameraX) + (int)world.ScreenShakeOffsetX;
        int camOffY = (int)MathF.Round(-world.RenderCameraY) + (int)world.ScreenShakeOffsetY;
        PrepareLightMapFromSources(world.Map, CollectRuntimeLightSources(world, camOffX, camOffY, Raylib.GetTime()), vw, vh);
    }

    private static void PrepareLightMapFromSources(
        MapData map,
        List<(float x, float y, Color color, float radius, float intensity)> lights,
        int vw,
        int vh)
    {
        EnsureSharedLightMap(vw, vh);
        float ambAlpha = Math.Clamp(map.Lighting.AmbientAlpha, 0f, 0.95f);
        Color amb = ParseHexColor(map.Lighting.AmbientColor, 255);
        byte baseR = (byte)Math.Clamp((int)(255f * (1f - ambAlpha) + amb.R * ambAlpha), 0, 255);
        byte baseG = (byte)Math.Clamp((int)(255f * (1f - ambAlpha) + amb.G * ambAlpha), 0, 255);
        byte baseB = (byte)Math.Clamp((int)(255f * (1f - ambAlpha) + amb.B * ambAlpha), 0, 255);

        Raylib.BeginTextureMode(_sharedLightMap);
        Raylib.ClearBackground(new Color(baseR, baseG, baseB, (byte)255));
        Raylib.BeginBlendMode(BlendMode.Additive);
        foreach (var l in lights)
        {
            byte ia = (byte)Math.Clamp((int)(255f * Math.Clamp(l.intensity, 0.1f, 1.2f)), 10, 255);
            byte ca = (byte)Math.Clamp((int)(210f * Math.Clamp(l.intensity, 0.1f, 1.2f)), 10, 255);
            Color warmInner = new(
                (byte)Math.Min(255, l.color.R + 70),
                (byte)Math.Min(255, l.color.G + 70),
                (byte)Math.Min(255, l.color.B + 70),
                ia);
            Color outerZero = new(l.color.R, l.color.G, l.color.B, (byte)0);
            Raylib.DrawCircleGradient((int)l.x, (int)l.y, l.radius, warmInner, outerZero);
            Raylib.DrawCircleGradient((int)l.x, (int)l.y, l.radius * 0.45f, new Color((byte)255, (byte)255, (byte)255, ca), outerZero);
        }
        Raylib.EndBlendMode();
        Raylib.EndTextureMode();
    }

    private static void Draw2DLightingComposite(
        MapData map,
        List<(float x, float y, Color color, float radius, float intensity)> lights,
        int vw,
        int vh)
    {
        if (!map.Lighting.Enabled || _sharedLightMap.Id == 0) return;

        Raylib.BeginBlendMode(BlendMode.Multiplied);
        Raylib.DrawTexturePro(
            _sharedLightMap.Texture,
            new Rectangle(0, 0, _sharedLightMap.Texture.Width, -_sharedLightMap.Texture.Height),
            new Rectangle(0, 0, vw, vh),
            Vector2.Zero,
            0f,
            Color.White);
        Raylib.EndBlendMode();

        float glow = Math.Clamp(map.Lighting.ShaderGlowMultiplier, 0f, 3f);
        if (glow > 0.05f && lights.Count > 0)
        {
            Raylib.BeginBlendMode(BlendMode.Additive);
            foreach (var l in lights)
            {
                byte ba = (byte)Math.Clamp((int)(l.intensity * glow * 34f), 0, 120);
                if (ba <= 1) continue;
                Raylib.DrawCircleGradient(
                    (int)l.x,
                    (int)l.y,
                    l.radius * 0.85f,
                    new Color(l.color.R, l.color.G, l.color.B, ba),
                    new Color(l.color.R, l.color.G, l.color.B, (byte)0));
            }
            Raylib.EndBlendMode();
        }
    }

    private static void DrawParallaxLayers(MapData map, float camX, float camY, int vw, int vh, double now)
    {
        if (map.ParallaxLayers == null || map.ParallaxLayers.Count == 0) return;
        foreach (var layer in map.ParallaxLayers)
        {
            if (!layer.Enabled || layer.Opacity <= 0.01f) continue;
            byte alpha = (byte)Math.Clamp((int)(layer.Opacity * 255f), 0, 255);
            Color colA = ParseHexColor(layer.ColorA, alpha);
            Color colB = ParseHexColor(layer.ColorB, alpha);
            float shiftX = camX * layer.ScrollX + (float)now * layer.AutoScrollX;
            float baseTop = layer.YOffset - camY * layer.ScrollY * 0.25f;
            float bandH = vh * Math.Clamp(layer.HeightScale, 0.2f, 2f);

            switch (layer.Style)
            {
                case "Stars":
                    Raylib.DrawRectangleGradientV(0, 0, vw, vh, colA, colB);
                    for (int i = 0; i < 42; i++)
                    {
                        float sx = ((i * 97f - shiftX * 0.35f) % vw + vw) % vw;
                        float sy = ((i * 53f + baseTop) % vh + vh) % vh;
                        byte sa = (byte)Math.Clamp((int)(alpha * (0.45f + 0.55f * MathF.Abs(MathF.Sin((float)now * 1.8f + i)))), 20, 255);
                        Raylib.DrawCircle((int)sx, (int)sy, i % 4 == 0 ? 2f : 1.2f, new Color((byte)248, (byte)250, (byte)252, sa));
                    }
                    break;
                case "Clouds":
                    for (int i = 0; i < 8; i++)
                    {
                        float cx = ((i * 150f - shiftX) % (vw + 160) + (vw + 160)) % (vw + 160) - 80f;
                        float cy = baseTop + (i % 3) * 44f + 36f;
                        Raylib.DrawEllipse((int)cx, (int)cy, 62f, 20f, colB);
                        Raylib.DrawEllipse((int)(cx + 26f), (int)(cy - 8f), 42f, 16f, colA);
                    }
                    break;
                case "Mountains":
                    for (int i = -1; i < 8; i++)
                    {
                        float mx = i * 160f - ((shiftX % 160f + 160f) % 160f);
                        float peakY = baseTop + vh - bandH * (0.45f + (i % 3) * 0.14f);
                        Vector2 p1 = new(mx, vh);
                        Vector2 p2 = new(mx + 90f, peakY);
                        Vector2 p3 = new(mx + 185f, vh);
                        Raylib.DrawTriangle(p1, p3, p2, i % 2 == 0 ? colA : colB);
                    }
                    break;
                case "CavernMist":
                    Raylib.DrawRectangleGradientV(0, (int)baseTop, vw, (int)bandH, colA, colB);
                    for (int i = 0; i < 6; i++)
                    {
                        float rx = ((i * 190f - shiftX) % (vw + 140) + (vw + 140)) % (vw + 140) - 70f;
                        Raylib.DrawEllipse((int)rx, (int)(vh * 0.72f + (i % 2) * 28f), 110f, 34f, new Color(colB.R, colB.G, colB.B, (byte)(alpha * 0.55f)));
                    }
                    break;
                default: // Forest
                    for (int i = -1; i < 16; i++)
                    {
                        float tx = i * 64f - ((shiftX % 64f + 64f) % 64f);
                        float treeH = 72f + (i % 3) * 22f;
                        Raylib.DrawRectangle((int)(tx + 24), (int)(vh - treeH * 0.55f), 14, (int)(treeH * 0.55f), colA);
                        Raylib.DrawCircle((int)(tx + 31), (int)(vh - treeH * 0.65f), 28f + (i % 2) * 6f, colB);
                    }
                    break;
            }
        }
    }

    private static void DrawForegroundFog(MapData map, float camX, float camY, int vw, int vh, double now)
    {
        var fog = map.FogLayer;
        if (fog == null || !fog.Enabled || fog.Opacity <= 0.01f) return;

        byte alpha = (byte)Math.Clamp((int)(fog.Opacity * 255f), 0, 220);
        Color col = ParseHexColor(fog.Color, alpha);
        float driftX = (float)now * fog.SpeedX - camX * 0.35f;
        float driftY = (float)now * fog.SpeedY - camY * 0.25f;

        switch (fog.Style)
        {
            case "Sunbeams":
                Raylib.BeginBlendMode(BlendMode.Additive);
                for (int i = 0; i < 5; i++)
                {
                    float bx = ((i * 210f + driftX * 0.6f) % (vw + 180f) + (vw + 180f)) % (vw + 180f) - 90f;
                    Vector2 p1 = new(bx, 0);
                    Vector2 p2 = new(bx + 68f * fog.Scale, 0);
                    Vector2 p3 = new(bx + 190f * fog.Scale, vh);
                    Vector2 p4 = new(bx + 70f * fog.Scale, vh);
                    Raylib.DrawTriangle(p1, p4, p2, new Color(col.R, col.G, col.B, (byte)(alpha * 0.55f)));
                    Raylib.DrawTriangle(p2, p4, p3, new Color(col.R, col.G, col.B, (byte)(alpha * 0.45f)));
                }
                Raylib.EndBlendMode();
                break;
            case "CaveVignette":
                Raylib.DrawRectangleGradientV(0, 0, vw, 110, col, new Color(col.R, col.G, col.B, (byte)0));
                Raylib.DrawRectangleGradientV(0, vh - 110, vw, 110, new Color(col.R, col.G, col.B, (byte)0), col);
                Raylib.DrawRectangleGradientH(0, 0, 110, vh, col, new Color(col.R, col.G, col.B, (byte)0));
                Raylib.DrawRectangleGradientH(vw - 110, 0, 110, vh, new Color(col.R, col.G, col.B, (byte)0), col);
                break;
            case "RainHaze":
                Raylib.DrawRectangle(0, 0, vw, vh, new Color(col.R, col.G, col.B, (byte)(alpha * 0.45f)));
                for (int i = 0; i < 18; i++)
                {
                    float rx = ((i * 68f + driftX * 2f) % vw + vw) % vw;
                    float ry = ((i * 49f + driftY * 3f) % vh + vh) % vh;
                    Raylib.DrawLine((int)rx, (int)ry, (int)(rx - 8), (int)(ry + 20), new Color(col.R, col.G, col.B, alpha));
                }
                break;
            default: // DriftingMist
                for (int i = 0; i < 7; i++)
                {
                    float mx = ((i * 185f + driftX) % (vw + 220f) + (vw + 220f)) % (vw + 220f) - 110f;
                    float my = ((i * 95f + driftY) % (vh + 120f) + (vh + 120f)) % (vh + 120f) - 60f;
                    Raylib.DrawEllipse((int)mx, (int)my, 125f * fog.Scale, 42f * fog.Scale, new Color(col.R, col.G, col.B, (byte)(alpha * 0.6f)));
                }
                break;
        }
    }

    private static void DrawTileLayersByPass(
        MapData map,
        string renderPass,
        int offsetX,
        int offsetY,
        Texture2D? importedTexture,
        TilesetMetaData? tilesetMeta,
        double now,
        int? startCol = null,
        int? endCol = null,
        int? startRow = null,
        int? endRow = null,
        bool loopX = false,
        bool loopY = false)
    {
        int r0 = startRow ?? 0;
        int r1 = endRow ?? (map.Height - 1);
        int c0 = startCol ?? 0;
        int c1 = endCol ?? (map.Width - 1);
        foreach (var layer in map.Layers.Where(l => l.Visible && l.RenderPass.Equals(renderPass, StringComparison.OrdinalIgnoreCase)))
        {
            for (int r = r0; r <= r1; r++)
            {
                int wr = loopY ? ((r % map.Height) + map.Height) % map.Height : r;
                if (wr < 0 || wr >= map.Height) continue;
                for (int c = c0; c <= c1; c++)
                {
                    int wc = loopX ? ((c % map.Width) + map.Width) % map.Width : c;
                    if (wc < 0 || wc >= map.Width) continue;
                    int tileId = layer.Tiles[wr * map.Width + wc];
                    if (tileId < 0) continue;
                    DrawTileCell(map, layer, r, c, tileId, offsetX, offsetY, importedTexture, tilesetMeta, now, wr, wc);
                }
            }
        }
    }

    private static void DrawTileCell(
        MapData map,
        TileLayerData layer,
        int r,
        int c,
        int tileId,
        int offsetX,
        int offsetY,
        Texture2D? importedTexture,
        TilesetMetaData? tilesetMeta,
        double now,
        int? wrapR = null,
        int? wrapC = null)
    {
        int ts = map.TileSize;
        int px = c * ts + offsetX;
        int py = r * ts + offsetY;
        int tc = wrapC ?? c;
        int tr = wrapR ?? r;
        var meta = tilesetMeta?.Tiles.FirstOrDefault(t => t.TileId == tileId);

        if (importedTexture.HasValue && importedTexture.Value.Id > 0)
        {
            int texCols = Math.Max(1, importedTexture.Value.Width / ts);
            int srcCol = tileId % texCols;
            int srcRow = tileId / texCols;
            var srcRect = new Rectangle(srcCol * ts, srcRow * ts, ts, ts);
            var dstRect = new Rectangle(px, py, ts, ts);
            Raylib.DrawTexturePro(importedTexture.Value, srcRect, dstRect, Vector2.Zero, 0f, Color.White);
            if (meta != null && meta.Animated)
            {
                byte shimmer = (byte)(30 + 25 * MathF.Sin((float)now * MathF.Max(1f, meta.AnimFps) * 2.2f + tc * 0.7f + tr * 0.5f));
                Raylib.DrawRectangle(px, py, ts, ts, new Color((byte)255, (byte)255, (byte)255, shimmer));
            }
            return;
        }

        var baseColor = TilePalette.FirstOrDefault(t => t.Id == tileId).Color;
        if (baseColor.A == 0) baseColor = Color.Gray;

        if (meta != null && meta.Animated && meta.AnimColors.Count > 0)
        {
            int frameIdx = (int)MathF.Floor((float)now * MathF.Max(0.5f, meta.AnimFps)) % meta.AnimColors.Count;
            baseColor = ParseHexColor(meta.AnimColors[frameIdx], 255);
        }

        Raylib.DrawRectangle(px, py, ts, ts, baseColor);

        if (meta != null && meta.Animated)
        {
            float wave = MathF.Sin((float)now * MathF.Max(1f, meta.AnimFps) * 2.4f + tc * 0.9f + tr * 0.6f);
            int wy = py + (int)((0.35f + 0.25f * wave) * ts);
            Raylib.DrawLine(px + 3, wy, px + ts - 4, wy, new Color((byte)255, (byte)255, (byte)255, (byte)95));
        }

        if (layer.AutoTileEnabled)
        {
            int mask = RuntimeWorld.ComputeAutoTileMask(layer, map.Width, map.Height, tc, tr, tileId);
            Color edge = new Color((byte)(baseColor.R * 0.65f), (byte)(baseColor.G * 0.65f), (byte)(baseColor.B * 0.65f), (byte)255);
            if ((mask & 1) == 0) Raylib.DrawRectangle(px, py, ts, 3, edge);
            if ((mask & 2) == 0) Raylib.DrawRectangle(px + ts - 3, py, 3, ts, edge);
            if ((mask & 4) == 0) Raylib.DrawRectangle(px, py + ts - 3, ts, 3, edge);
            if ((mask & 8) == 0) Raylib.DrawRectangle(px, py, 3, ts, edge);
        }
    }

    private static void DrawMapTiles(
        MapData map,
        bool showGrid,
        int offsetX = 0,
        int offsetY = 0,
        Texture2D? importedTexture = null,
        TilesetMetaData? tilesetMeta = null,
        double now = 0.0,
        int? startCol = null,
        int? endCol = null,
        int? startRow = null,
        int? endRow = null,
        bool loopX = false,
        bool loopY = false)
    {
        int ts = map.TileSize;
        int r0 = startRow ?? 0;
        int r1 = endRow ?? (map.Height - 1);
        int c0 = startCol ?? 0;
        int c1 = endCol ?? (map.Width - 1);
        foreach (var layer in map.Layers.Where(l => l.Visible))
        {
            for (int r = r0; r <= r1; r++)
            {
                int wr = loopY ? ((r % map.Height) + map.Height) % map.Height : r;
                if (wr < 0 || wr >= map.Height) continue;
                for (int c = c0; c <= c1; c++)
                {
                    int wc = loopX ? ((c % map.Width) + map.Width) % map.Width : c;
                    if (wc < 0 || wc >= map.Width) continue;
                    int tileId = layer.Tiles[wr * map.Width + wc];
                    if (tileId < 0) continue;
                    DrawTileCell(map, layer, r, c, tileId, offsetX, offsetY, importedTexture, tilesetMeta, now, wr, wc);
                }
            }
        }

        if (showGrid)
        {
            for (int c = 0; c <= map.Width; c++)
                Raylib.DrawLine(c * ts, 0, c * ts, map.Height * ts, new Color(255, 255, 255, 24));
            for (int r = 0; r <= map.Height; r++)
                Raylib.DrawLine(0, r * ts, map.Width * ts, r * ts, new Color(255, 255, 255, 24));
        }
    }

    private EntityInstanceData CreateEntityFromPrefab(string prefabId, float x, float y) => new()
    {
        InstanceId = "ent_" + Guid.NewGuid().ToString("N")[..6],
        Name = prefabId.Replace("prefab_", ""),
        PrefabId = prefabId,
        X = x,
        Y = y,
        Tags = prefabId == "prefab_player" ? new List<string> { "player" } : new List<string> { "npc" },
        PhysicsOverride = new PhysicsBodyConfig { Width = 28, Height = 28, IsSolid = true, IsStatic = prefabId != "prefab_player" },
        BehaviorId = prefabId == "prefab_totem" ? "behavior_totem"
            : prefabId == "prefab_chest" ? "behavior_chest"
            : string.Empty
    };

    private static MapData CreateDefaultMap()
    {
        int w = 25, h = 17;
        var ground = Enumerable.Repeat(0, w * h).ToArray();
        var walls = Enumerable.Repeat(-1, w * h).ToArray();
        for (int c = 0; c < w; c++) { walls[c] = 3; walls[(h - 1) * w + c] = 3; }
        for (int r = 0; r < h; r++) { walls[r * w] = 3; walls[r * w + w - 1] = 3; }

        return new MapData
        {
            Id = "map_01",
            Name = "Forest Clearing",
            Width = w,
            Height = h,
            TileSize = 32,
            Layers = new List<TileLayerData>
            {
                new() { Id = "ground", Name = "Ground", HasCollision = false, AutoTileEnabled = true, Tiles = ground },
                new() { Id = "walls", Name = "Walls", HasCollision = true, AutoTileEnabled = true, Tiles = walls }
            },
            Entities = new List<EntityInstanceData>
            {
                new()
                {
                    InstanceId = "ent_player_01",
                    Name = "Player",
                    PrefabId = "prefab_player",
                    X = 96,
                    Y = 128,
                    Tags = new List<string> { "player" },
                    PhysicsOverride = new PhysicsBodyConfig { Width = 26, Height = 26, IsSolid = true, IsStatic = false },
                    InitialLocalVars = new Dictionary<string, JsonElement> { ["speed"] = JsonStorage.ToJsonElement(165.0) }
                },
                new()
                {
                    InstanceId = "ent_totem_01",
                    Name = "Trap Totem",
                    PrefabId = "prefab_totem",
                    X = 352,
                    Y = 224,
                    Tags = new List<string> { "enemy" },
                    PhysicsOverride = new PhysicsBodyConfig { Width = 28, Height = 28, IsSolid = true, IsStatic = true },
                    BehaviorId = "behavior_totem",
                    InitialLocalVars = new Dictionary<string, JsonElement> { ["cooldown"] = JsonStorage.ToJsonElement(1.5) }
                },
                new()
                {
                    InstanceId = "ent_chest_01",
                    Name = "Ancient Chest",
                    PrefabId = "prefab_chest",
                    X = 192,
                    Y = 128,
                    Tags = new List<string> { "interactable" },
                    PhysicsOverride = new PhysicsBodyConfig { Width = 28, Height = 28, IsSolid = true, IsStatic = true },
                    BehaviorId = "behavior_chest"
                }
            }
        };
    }

    private static BehaviorData CreateDefaultTotemBehavior() => new()
    {
        BehaviorId = "behavior_totem",
        Name = "Totem Shooter",
        Pages = new List<BehaviorPage>
        {
            new()
            {
                PageIndex = 0,
                Name = "Active",
                Triggers = new List<EventTriggerBlock>
                {
                    new()
                    {
                        TriggerType = "EveryFrame",
                        ExecutionMode = "Immediate",
                        Commands = new List<EventCommand>
                        {
                            new ControlVariablesCommand { VariableKey = "cooldown", Operation = "Subtract", OperandType = "DeltaTime" },
                            new IfConditionCommand
                            {
                                SourceType = "Variable",
                                Key = "cooldown",
                                Operator = "LessOrEqual",
                                CompareValue = "0",
                                ThenCommands = new List<EventCommand>
                                {
                                    new CallJsonCommand
                                    {
                                        FilePath = "data/skills/fireball_logic.json",
                                        Parameters = new() { ["speed"] = "-180", ["damage"] = "18" }
                                    },
                                    new ControlVariablesCommand { VariableKey = "cooldown", Operation = "Set", OperandType = "Constant", Value = "2.2" }
                                }
                            }
                        }
                    },
                    new()
                    {
                        TriggerType = "OnInteract",
                        ExecutionMode = "Coroutine",
                        Commands = new List<EventCommand>
                        {
                            new ShowTextCommand { Speaker = "Ancient Totem", Position = "Bottom", Text = "Beware the forest guardians!" }
                        }
                    }
                }
            }
        }
    };

    private static BehaviorData CreateDefaultChestBehavior() => new()
    {
        BehaviorId = "behavior_chest",
        Name = "Treasure Chest (CallJson)",
        Pages = new List<BehaviorPage>
        {
            new()
            {
                PageIndex = 0,
                Name = "Closed",
                Triggers = new List<EventTriggerBlock>
                {
                    new()
                    {
                        TriggerType = "OnInteract",
                        ExecutionMode = "Coroutine",
                        Commands = new List<EventCommand>
                        {
                            new CallJsonCommand
                            {
                                FilePath = "data/cutscenes/chest_reward.json",
                                Parameters = new()
                                {
                                    ["itemId"] = "item_healing_herb",
                                    ["amount"] = "2",
                                    ["bonusGold"] = "150"
                                }
                            },
                            new ControlSelfSwitchCommand { TargetInstanceId = "Self", Key = "A", Value = true }
                        }
                    }
                }
            },
            new()
            {
                PageIndex = 1,
                Name = "Opened",
                Conditions = new List<PageCondition>
                {
                    new() { Scope = "SelfSwitch", Key = "A", Operator = "Equals", Value = JsonStorage.ToJsonElement(true) }
                },
                Triggers = new List<EventTriggerBlock>
                {
                    new()
                    {
                        TriggerType = "OnInteract",
                        ExecutionMode = "Coroutine",
                        Commands = new List<EventCommand>
                        {
                            new ShowTextCommand { Speaker = "System", Position = "Bottom", Text = "The treasure chest is empty." }
                        }
                    }
                }
            }
        }
    };

    private static List<CommonEventData> CreateDefaultCommonEvents() => new()
    {
        new()
        {
            Id = "ce_unlock_dash_reward",
            Name = "Unlock Dash Reward Sequence",
            Commands = new List<EventCommand>
            {
                new RunPluginCommand { CommandId = "UnlockDash", Parameters = new() { ["dashSpeed"] = "480", ["cooldown"] = "0.7" } },
                new WaitCommand { Seconds = 0.25f },
                new ShowTextCommand { Speaker = "System", Position = "Bottom", Text = "Dash Ability unlocked! Press SHIFT to dash." }
            }
        }
    };

    private static CustomDatabaseData CreateDefaultDatabase() => new()
    {
        Version = 2,
        Tables = new List<DatabaseTable>
        {
            new()
            {
                TableId = "Items",
                DisplayName = "Items & Gear",
                Schema = new List<DatabaseFieldSchema>
                {
                    new() { FieldKey = "name", Label = "Item Name", Type = "String", DefaultValue = "New Item" },
                    new() { FieldKey = "icon", Label = "Icon", Type = "IconRef", DefaultValue = "{\"sheet\":\"assets/icons/iconset.png\",\"index\":0}" },
                    new() { FieldKey = "description", Label = "Description", Type = "MultilineText", DefaultValue = "Item description." },
                    new() { FieldKey = "price", Label = "Price", Type = "Int", DefaultValue = "50" },
                    new() { FieldKey = "consumable", Label = "Consumable", Type = "Bool", DefaultValue = "true" },
                    new() { FieldKey = "tint", Label = "Rarity Color", Type = "Color", DefaultValue = "#38bdf8ff" },
                    new() { FieldKey = "useSfx", Label = "Use Audio", Type = "AudioRef", DefaultValue = "assets/audio/sfx/heal.wav" },
                    new() { FieldKey = "formula", Label = "Effect Formula", Type = "Formula", DefaultValue = "a.mat * 2 + 30" }
                },
                Rows = new List<DatabaseRow>
                {
                    new()
                    {
                        Id = "item_healing_herb",
                        Values = new()
                        {
                            ["name"] = "Healing Herb",
                            ["icon"] = "{\"sheet\":\"assets/icons/iconset.png\",\"index\":4}",
                            ["description"] = "Restores HP using forest essence.",
                            ["price"] = "35",
                            ["consumable"] = "true",
                            ["tint"] = "#22c55eff",
                            ["useSfx"] = "assets/audio/sfx/heal.wav",
                            ["formula"] = "a.mat * 1.5 + 30"
                        }
                    }
                }
            }
        }
    };
}
