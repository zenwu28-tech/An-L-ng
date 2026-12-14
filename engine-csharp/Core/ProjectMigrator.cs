using System.Text.Json;
using MakerForge2D.Models;

namespace MakerForge2D.Core;

/// <summary>
/// Automatically upgrades legacy MakerForge 2D v1 project folders to SchemaVersion v2
/// before Editor or Standalone runtime initialization.
/// </summary>
public static class ProjectMigrator
{
    public const int CurrentSchemaVersion = 2;

    public static void MigrateProjectIfNeeded(string projectRoot)
    {
        if (string.IsNullOrWhiteSpace(projectRoot) || !Directory.Exists(projectRoot))
            return;

        ProjectScaffolder.EnsureProjectFolderTree(projectRoot);

        var manifestPath = Path.Combine(projectRoot, "project.json");
        int detectedVersion = ReadRawSchemaVersion(manifestPath);
        var project = JsonStorage.LoadOrCreate(manifestPath, () => new ProjectConfig());

        bool needsMigration = detectedVersion < CurrentSchemaVersion || project.SchemaVersion < CurrentSchemaVersion;

        // 1. Ensure system_ui.json & game_system.json exist, sync HUD, and upgrade Character/Quest fields
        var sysUiPath = Path.Combine(projectRoot, "data", "system_ui.json");
        var gameSysPath = Path.Combine(projectRoot, "data", "game_system.json");
        var systemUi = JsonStorage.LoadOrCreate(sysUiPath, () => new SystemUiConfig { GameTitle = project.Name });
        var gameSystem = JsonStorage.LoadOrCreate(gameSysPath, () => new GameSystemConfig());

        bool sysChanged = false;
        if (systemUi.Hud == null && gameSystem.Hud != null)
        {
            systemUi.Hud = gameSystem.Hud;
            sysChanged = true;
        }
        else if (systemUi.Hud != null && gameSystem.Hud == null)
        {
            gameSystem.Hud = systemUi.Hud;
            sysChanged = true;
        }

        foreach (var ch in gameSystem.Characters)
        {
            if (ch.Level <= 0) { ch.Level = 1; sysChanged = true; }
            if (ch.NextLevelExp <= 0)
            {
                ch.NextLevelExp = Math.Max(100, ch.Level * 100);
                sysChanged = true;
            }
            if (string.IsNullOrWhiteSpace(ch.AccessoryName))
            {
                ch.AccessoryName = "None";
                sysChanged = true;
            }
        }

        foreach (var q in gameSystem.Quests)
        {
            if (q.ObjectiveProgress == null || q.ObjectiveProgress.Count != q.Objectives.Count)
            {
                bool completed = string.Equals(q.Status, "Completed", StringComparison.OrdinalIgnoreCase);
                q.ObjectiveProgress = q.Objectives.Select(_ => completed).ToList();
                sysChanged = true;
            }
        }

        if (!gameSystem.MenuSections.Any(m => m.Id.Equals("equipment", StringComparison.OrdinalIgnoreCase)))
        {
            gameSystem.MenuSections.Insert(Math.Min(1, gameSystem.MenuSections.Count), new GameMenuTabConfig
            {
                Id = "equipment",
                Label = "Equipment",
                Enabled = true,
                Subtitle = "Equip Gear, RNG Affixes & +15 Enchant"
            });
            sysChanged = true;
        }

        if (needsMigration || sysChanged)
        {
            JsonStorage.Save(sysUiPath, systemUi);
            JsonStorage.Save(gameSysPath, gameSystem);
        }

        // 2. Ensure data/particles.json exists
        var particlesPath = Path.Combine(projectRoot, "data", "particles.json");
        if (!File.Exists(particlesPath))
            JsonStorage.Save(particlesPath, ParticleSystemState.CreateDefault());

        // 3. Ensure data/localization.json exists
        var locPath = Path.Combine(projectRoot, "data", "localization.json");
        if (!File.Exists(locPath))
            JsonStorage.Save(locPath, new LocalizationData());

        // 4. Upgrade data/plugins_config.json from v1 -> v2 (permissions, isolationMode, trust fields)
        var pluginsConfigPath = Path.Combine(projectRoot, "data", "plugins_config.json");
        if (File.Exists(pluginsConfigPath))
        {
            var cfg = JsonStorage.LoadOrCreate(pluginsConfigPath, () => new PluginsConfigFile());
            bool pluginChanged = cfg.Version < CurrentSchemaVersion;
            foreach (var entry in cfg.Plugins)
            {
                if (entry.Permissions == null || entry.Permissions.Count == 0)
                {
                    entry.Permissions = new List<PluginPermission>
                    {
                        PluginPermission.WorldRead,
                        PluginPermission.WorldWrite,
                        PluginPermission.RegisterCommands
                    };
                    pluginChanged = true;
                }
                if (!Enum.IsDefined(typeof(PluginIsolationMode), entry.IsolationMode))
                {
                    entry.IsolationMode = PluginIsolationMode.RestrictedContext;
                    pluginChanged = true;
                }
            }
            if (pluginChanged || needsMigration)
            {
                cfg.Version = CurrentSchemaVersion;
                JsonStorage.Save(pluginsConfigPath, cfg);
            }
        }

        // 5. Ensure all maps have valid camera, lighting, fog, audio, and layer render passes
        var mapsDir = Path.Combine(projectRoot, "data", "maps");
        if (Directory.Exists(mapsDir))
        {
            foreach (var file in Directory.GetFiles(mapsDir, "*.json"))
            {
                if (file.EndsWith(".external.json", StringComparison.OrdinalIgnoreCase)) continue;
                var map = JsonStorage.LoadOrCreate(file, () => new MapData());
                bool mapChanged = false;

                if (map.Camera == null)
                {
                    map.Camera = new MapCameraConfig { SnapGridSize = Math.Max(1, map.TileSize) };
                    mapChanged = true;
                }
                else
                {
                    if (map.Camera.SnapGridSize <= 0) { map.Camera.SnapGridSize = Math.Max(1, map.TileSize); mapChanged = true; }
                    if (map.Camera.SmoothingSpeed <= 0f) { map.Camera.SmoothingSpeed = 8f; mapChanged = true; }
                }

                if (map.Lighting == null) { map.Lighting = new MapLightingConfig(); mapChanged = true; }
                if (map.FogLayer == null) { map.FogLayer = new ForegroundFogConfig(); mapChanged = true; }
                if (map.Audio == null) { map.Audio = new SceneAudioConfig(); mapChanged = true; }
                if (map.Physics == null) { map.Physics = new MapPhysicsConfig(); mapChanged = true; }
                if (map.ParallaxLayers == null) { map.ParallaxLayers = new List<ParallaxLayerConfig>(); mapChanged = true; }

                foreach (var layer in map.Layers)
                {
                    if (string.IsNullOrWhiteSpace(layer.RenderPass))
                    {
                        layer.RenderPass = layer.HasCollision ? "YSort" : "Ground";
                        mapChanged = true;
                    }
                }

                if (mapChanged)
                    JsonStorage.Save(file, map);
            }
        }

        if (needsMigration)
        {
            project.SchemaVersion = CurrentSchemaVersion;
            JsonStorage.Save(manifestPath, project);
        }
    }

    private static int ReadRawSchemaVersion(string manifestPath)
    {
        if (!File.Exists(manifestPath)) return 1;
        try
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(manifestPath));
            if (doc.RootElement.TryGetProperty("schemaVersion", out var prop) && prop.TryGetInt32(out int ver))
                return ver;
            if (doc.RootElement.TryGetProperty("SchemaVersion", out var propPascal) && propPascal.TryGetInt32(out int verPascal))
                return verPascal;
        }
        catch
        {
            // Treat malformed or legacy manifests without schemaVersion as v1
        }
        return 1;
    }
}
