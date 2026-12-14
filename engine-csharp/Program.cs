using MakerForge2D.Core;
using MakerForge2D.Editor;
using MakerForge2D.Models;
using Raylib_cs;

namespace MakerForge2D;

internal static class Program
{
    [STAThread]
    public static void Main(string[] args)
    {
        if (args.Any(a => a.Equals("--plugin-worker", StringComparison.OrdinalIgnoreCase)))
        {
            Environment.ExitCode = PluginProcessSandboxHost.RunWorkerMain(args);
            return;
        }

        var projectRoot = Path.Combine(AppContext.BaseDirectory, "SampleProject");
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i].Equals("--project", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(args[i + 1]))
            {
                var candidate = Path.GetFullPath(args[i + 1]);
                if (Directory.Exists(candidate))
                    projectRoot = candidate;
                break;
            }
        }

        bool playStandalone = args.Any(a =>
                a.Equals("--play", StringComparison.OrdinalIgnoreCase) ||
                a.Equals("--playtest", StringComparison.OrdinalIgnoreCase))
            || Path.GetFileNameWithoutExtension(Environment.ProcessPath ?? string.Empty)
                .Equals("Game", StringComparison.OrdinalIgnoreCase);

        if (playStandalone)
        {
            RunStandalonePlayer(projectRoot);
            return;
        }

        var app = new EditorApp(projectRoot);
        app.Run();
    }

    private static void RunStandalonePlayer(string projectRoot)
    {
        ProjectMigrator.MigrateProjectIfNeeded(projectRoot);
        var project = JsonStorage.LoadOrCreate(Path.Combine(projectRoot, "project.json"), () => new ProjectConfig());
        var systemUi = JsonStorage.LoadOrCreate(Path.Combine(projectRoot, "data", "system_ui.json"), () => new SystemUiConfig());
        var gameSystem = JsonStorage.LoadOrCreate(Path.Combine(projectRoot, "data", "game_system.json"), () => new GameSystemConfig());
        if (systemUi.Hud != null) gameSystem.Hud = systemUi.Hud;
        var database = JsonStorage.LoadOrCreate(Path.Combine(projectRoot, "data", "database", "custom_database.json"), () => new CustomDatabaseData());
        var tileset = JsonStorage.LoadOrCreate(Path.Combine(projectRoot, "data", "tilesets", "tileset_forest.tileset.json"), () => new TilesetMetaData());
        var commonEvents = JsonStorage.LoadOrCreate(Path.Combine(projectRoot, "data", "common_events.json"), () => new List<CommonEventData>());
        var particleSystem = JsonStorage.LoadOrCreate(Path.Combine(projectRoot, "data", "particles.json"), ParticleSystemState.CreateDefault);

        var allMaps = new Dictionary<string, MapData>();
        var mapsDir = Path.Combine(projectRoot, "data", "maps");
        if (Directory.Exists(mapsDir))
        {
            foreach (var file in Directory.GetFiles(mapsDir, "*.json"))
            {
                if (file.EndsWith(".external.json", StringComparison.OrdinalIgnoreCase)) continue;
                var m = JsonStorage.LoadOrCreate(file, () => new MapData());
                allMaps[m.Id] = m;
            }
        }
        var startMap = allMaps.TryGetValue(project.StartMapId, out var sm)
            ? sm
            : allMaps.Values.FirstOrDefault() ?? new MapData();

        var behaviors = new Dictionary<string, BehaviorData>();
        var behaviorDir = Path.Combine(projectRoot, "data", "behaviors");
        if (Directory.Exists(behaviorDir))
        {
            foreach (var file in Directory.GetFiles(behaviorDir, "*.json"))
            {
                var b = JsonStorage.LoadOrCreate(file, () => new BehaviorData());
                if (!string.IsNullOrWhiteSpace(b.BehaviorId))
                    behaviors[b.BehaviorId] = b;
            }
        }

        var pluginManager = new PluginManager();
        var pluginsDir = Path.Combine(AppContext.BaseDirectory, "plugins");
        if (!Directory.Exists(pluginsDir))
            pluginsDir = Path.Combine(Directory.GetCurrentDirectory(), "plugins");
        pluginManager.AttachProjectAndReload(pluginsDir, projectRoot, database);

        Raylib.InitWindow(project.BaseWidth, project.BaseHeight, systemUi.GameTitle);
        Raylib.SetTargetFPS(60);

        var audioManager = new AudioManager();
        audioManager.Initialize(projectRoot);

        var spriteMetaPath = Path.Combine(projectRoot, "assets", "sprites", "hero_sheet.meta.json");
        var spriteMeta = File.Exists(spriteMetaPath)
            ? JsonStorage.LoadOrCreate(spriteMetaPath, () => new SpriteMetaFile())
            : new SpriteMetaFile();

        var world = new RuntimeWorld(
            startMap,
            behaviors,
            project,
            projectRoot,
            pluginManager,
            tileset,
            commonEvents,
            database,
            allMaps,
            gameSystem,
            systemUi,
            audioManager,
            particleSystem,
            spriteMeta);

        while (!Raylib.WindowShouldClose())
        {
            float dt = Raylib.GetFrameTime();
            audioManager.Update(dt, systemUi.BgmVolume, systemUi.SfxVolume);
            world.Update(dt);

            EditorApp.PrepareRuntimeLightMap(world, project.BaseWidth, project.BaseHeight);
            Raylib.BeginDrawing();
            Raylib.ClearBackground(new Color(22, 27, 36, 255));
            EditorApp.DrawRuntimeScene(world, project.BaseWidth, project.BaseHeight);
            Raylib.EndDrawing();
        }

        EditorApp.DisposeSharedRenderTargets();
        audioManager.Dispose();
        Raylib.CloseWindow();
    }
}
