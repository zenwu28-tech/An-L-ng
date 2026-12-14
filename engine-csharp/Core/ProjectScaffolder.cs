using System.Text.Json;
using MakerForge2D.Models;

namespace MakerForge2D.Core;

public record ProjectEntryInfo(
    string FolderName,
    string FullPath,
    string ProjectName,
    int MapCount,
    DateTime LastModifiedUtc
);

/// <summary>
/// Creates, lists, copies, and inspects MakerForge 2D Project folder structures safely.
/// </summary>
public static class ProjectScaffolder
{
    public static readonly string[] CanonicalDirectories =
    {
        "data",
        "data/maps",
        "data/behaviors",
        "data/database",
        "data/tilesets",
        "data/cutscenes",
        "data/skills",
        "data/vfx",
        "assets",
        "assets/icons",
        "assets/sprites",
        "assets/tilesets",
        "assets/vfx",
        "assets/audio",
        "assets/audio/bgm",
        "assets/audio/bgs",
        "assets/audio/sfx",
        "assets/pictures",
        "plugins",
        "saves"
    };

    public static void EnsureProjectFolderTree(string projectDir)
    {
        Directory.CreateDirectory(projectDir);
        foreach (var rel in CanonicalDirectories)
        {
            if (SecurityGuard.TryResolveSafePath(projectDir, rel, out var fullSub))
            {
                Directory.CreateDirectory(fullSub);
            }
        }
    }

    public static (bool Ok, string Message, string ProjectDir) CreateNewProject(
        string projectsBaseDir,
        string requestedFolderName,
        string projectTitle,
        int baseWidth,
        int baseHeight,
        int tileSize,
        bool includeStarterContent,
        string? templateSampleDir = null)
    {
        Directory.CreateDirectory(projectsBaseDir);
        string safeFolder = SecurityGuard.SanitizeProjectFolderName(requestedFolderName, "NewProject");

        if (!SecurityGuard.TryResolveProjectDirectory(projectsBaseDir, safeFolder, out var projectDir))
            return (false, "Invalid project folder name.", string.Empty);

        var manifestPath = Path.Combine(projectDir, "project.json");
        if (File.Exists(manifestPath))
            return (false, $"Project folder '{safeFolder}' already exists.", string.Empty);

        EnsureProjectFolderTree(projectDir);

        var config = new ProjectConfig
        {
            Name = string.IsNullOrWhiteSpace(projectTitle) ? safeFolder : projectTitle.Trim(),
            BaseWidth = Math.Clamp(baseWidth, 320, 1920),
            BaseHeight = Math.Clamp(baseHeight, 240, 1080),
            TileSize = Math.Clamp(tileSize, 16, 64),
            StartMapId = "map_01"
        };
        JsonStorage.Save(manifestPath, config);

        // Starter map_01
        int cols = Math.Max(10, config.BaseWidth / config.TileSize);
        int rows = Math.Max(8, config.BaseHeight / config.TileSize);
        var ground = Enumerable.Repeat(0, cols * rows).ToArray();
        var walls = Enumerable.Repeat(-1, cols * rows).ToArray();
        for (int c = 0; c < cols; c++) { walls[c] = 3; walls[(rows - 1) * cols + c] = 3; }
        for (int r = 0; r < rows; r++) { walls[r * cols] = 3; walls[r * cols + cols - 1] = 3; }

        var starterMap = new MapData
        {
            Id = "map_01",
            Name = "Starting Map",
            Width = cols,
            Height = rows,
            TileSize = config.TileSize,
            TilesetId = "tileset_forest",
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
                    X = config.TileSize * 3,
                    Y = config.TileSize * 4,
                    Tags = new List<string> { "player" },
                    PhysicsOverride = new PhysicsBodyConfig { Width = 26, Height = 26, IsSolid = true, IsStatic = false },
                    InitialLocalVars = new Dictionary<string, JsonElement> { ["speed"] = JsonStorage.ToJsonElement(165.0) }
                }
            }
        };
        JsonStorage.Save(Path.Combine(projectDir, "data", "maps", "map_01.json"), starterMap);

        // Core data files
        JsonStorage.Save(Path.Combine(projectDir, "data", "system_ui.json"), new SystemUiConfig { GameTitle = config.Name });
        var gameSys = new GameSystemConfig();
        gameSys.StartScreen.TitleText = config.Name.ToUpperInvariant();
        JsonStorage.Save(Path.Combine(projectDir, "data", "game_system.json"), gameSys);
        JsonStorage.Save(Path.Combine(projectDir, "data", "term_types.json"), new TermTypeConfig());
        JsonStorage.Save(Path.Combine(projectDir, "data", "sprites2d.json"), new List<Sprite2DAsset>
        {
            new() { Id = "spr_player", Name = "Hero Knight" },
            new() { Id = "spr_chest", Name = "Treasure Chest" }
        });
        JsonStorage.Save(Path.Combine(projectDir, "data", "common_events.json"), new List<CommonEventData>());
        JsonStorage.Save(Path.Combine(projectDir, "data", "particles.json"), ParticlePresetDefaults());
        JsonStorage.Save(Path.Combine(projectDir, "data", "database", "custom_database.json"), new CustomDatabaseData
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
                        new() { FieldKey = "price", Label = "Price", Type = "Int", DefaultValue = "50" }
                    },
                    Rows = new List<DatabaseRow>()
                },
                new()
                {
                    TableId = "StatusEffects",
                    DisplayName = "Status Effects",
                    Schema = new List<DatabaseFieldSchema>
                    {
                        new() { FieldKey = "name", Label = "Name", Type = "String", DefaultValue = "Poison" },
                        new() { FieldKey = "badge", Label = "Badge", Type = "String", DefaultValue = "PSN" },
                        new() { FieldKey = "category", Label = "Category", Type = "Enum", Options = new() { "DoT", "Control", "Debuff", "Buff" }, DefaultValue = "DoT" },
                        new() { FieldKey = "description", Label = "Description", Type = "MultilineText", DefaultValue = "" },
                        new() { FieldKey = "color", Label = "Color", Type = "Color", DefaultValue = "#a855f7" },
                        new() { FieldKey = "durationTurns", Label = "Duration Turns", Type = "Int", DefaultValue = "3" },
                        new() { FieldKey = "secondsPerTurn", Label = "Sec / Turn", Type = "Float", DefaultValue = "1.5" },
                        new() { FieldKey = "tickDamageFormula", Label = "Tick Formula", Type = "Formula", DefaultValue = "max(4, round(target.maxHp * 0.06 * stacks))" },
                        new() { FieldKey = "tickIntervalSeconds", Label = "Tick Interval (s)", Type = "Float", DefaultValue = "1.0" },
                        new() { FieldKey = "preventsMovement", Label = "Prevents Movement", Type = "Boolean", DefaultValue = "false" },
                        new() { FieldKey = "preventsAction", Label = "Prevents Action", Type = "Boolean", DefaultValue = "false" },
                        new() { FieldKey = "breaksOnDamage", Label = "Breaks On Damage", Type = "Boolean", DefaultValue = "false" },
                        new() { FieldKey = "moveSpeedMultiplier", Label = "Move Speed Mult", Type = "Float", DefaultValue = "1.0" },
                        new() { FieldKey = "attackMultiplier", Label = "Attack Mult", Type = "Float", DefaultValue = "1.0" },
                        new() { FieldKey = "damageTakenMultiplier", Label = "Dmg Taken Mult", Type = "Float", DefaultValue = "1.0" },
                        new() { FieldKey = "maxStacks", Label = "Max Stacks", Type = "Int", DefaultValue = "3" },
                        new() { FieldKey = "stackPolicy", Label = "Stack Policy", Type = "Enum", Options = new() { "Refresh", "Stack", "Extend", "Ignore" }, DefaultValue = "Refresh" }
                    },
                    Rows = new List<DatabaseRow>()
                },
                new()
                {
                    TableId = "CraftingRecipes",
                    DisplayName = "Crafting Recipes",
                    Schema = new List<DatabaseFieldSchema>
                    {
                        new() { FieldKey = "name", Label = "Recipe Name", Type = "String", DefaultValue = "New Recipe" },
                        new() { FieldKey = "category", Label = "Category", Type = "Enum", Options = new() { "Consumable", "Weapon", "Armor", "Material", "Alchemy", "Forge", "KeyItem" }, DefaultValue = "Alchemy" },
                        new() { FieldKey = "station", Label = "Station", Type = "Enum", Options = new() { "All", "Alchemy", "Forge", "Cooking", "Arcane", "Campfire" }, DefaultValue = "Alchemy" },
                        new() { FieldKey = "resultItemId", Label = "Result Item ID", Type = "String", DefaultValue = "item_healing_herb" },
                        new() { FieldKey = "resultQuantity", Label = "Result Qty", Type = "Int", DefaultValue = "1" },
                        new() { FieldKey = "ingredients", Label = "Ingredients (id:qty,...)", Type = "String", DefaultValue = "item_healing_herb:2" },
                        new() { FieldKey = "goldCost", Label = "Gold Cost", Type = "Int", DefaultValue = "0" },
                        new() { FieldKey = "successRatePercent", Label = "Success %", Type = "Int", DefaultValue = "100" },
                        new() { FieldKey = "unlockedByDefault", Label = "Unlocked", Type = "Boolean", DefaultValue = "true" },
                        new() { FieldKey = "description", Label = "Description", Type = "MultilineText", DefaultValue = "" }
                    },
                    Rows = new List<DatabaseRow>()
                },
                new()
                {
                    TableId = "EquipmentTemplates",
                    DisplayName = "Equipment Templates",
                    Schema = new List<DatabaseFieldSchema>
                    {
                        new() { FieldKey = "name", Label = "Base Gear Name", Type = "String", DefaultValue = "New Equipment" },
                        new() { FieldKey = "slot", Label = "Slot", Type = "Enum", Options = new() { "Weapon", "Armor", "Accessory" }, DefaultValue = "Weapon" },
                        new() { FieldKey = "ruleset", Label = "Ruleset", Type = "Enum", Options = new() { "MU", "Lineage", "DNF", "Custom" }, DefaultValue = "MU" },
                        new() { FieldKey = "rarity", Label = "Rarity", Type = "Enum", Options = new() { "Common", "Rare", "Excellent", "Heroic", "Mythic" }, DefaultValue = "Rare" },
                        new() { FieldKey = "gradePercentMin", Label = "Grade Min %", Type = "Int", DefaultValue = "85" },
                        new() { FieldKey = "gradePercentMax", Label = "Grade Max %", Type = "Int", DefaultValue = "115" },
                        new() { FieldKey = "attrRangesJson", Label = "Attribute Ranges (stat:min-max,...)", Type = "String", DefaultValue = "atk:10-20,critChance:4-10" },
                        new() { FieldKey = "affixMinCount", Label = "Min Affixes", Type = "Int", DefaultValue = "1" },
                        new() { FieldKey = "affixMaxCount", Label = "Max Affixes", Type = "Int", DefaultValue = "3" },
                        new() { FieldKey = "maxEnchant", Label = "Max Enchant (+N)", Type = "Int", DefaultValue = "15" },
                        new() { FieldKey = "safeLimit", Label = "Safe Limit (+N)", Type = "Int", DefaultValue = "6" },
                        new() { FieldKey = "curveType", Label = "Growth Curve", Type = "Enum", Options = new() { "Linear", "Exponential", "StepBreak" }, DefaultValue = "Exponential" },
                        new() { FieldKey = "growthPercentPerLevel", Label = "Growth % / Lv", Type = "Float", DefaultValue = "11" },
                        new() { FieldKey = "failPenalty", Label = "Fail Penalty", Type = "Enum", Options = new() { "None", "Downgrade1", "ResetSafe", "Destroy" }, DefaultValue = "Downgrade1" },
                        new() { FieldKey = "description", Label = "Description", Type = "MultilineText", DefaultValue = "" }
                    },
                    Rows = new List<DatabaseRow>()
                }
            }
        });

        // Copy reusable cutscenes/skills/assets when templateSampleDir is present
        if (includeStarterContent && !string.IsNullOrEmpty(templateSampleDir) && Directory.Exists(templateSampleDir))
        {
            CopySubdirectoryIfExists(Path.Combine(templateSampleDir, "data", "cutscenes"), Path.Combine(projectDir, "data", "cutscenes"));
            CopySubdirectoryIfExists(Path.Combine(templateSampleDir, "data", "skills"), Path.Combine(projectDir, "data", "skills"));
            CopySubdirectoryIfExists(Path.Combine(templateSampleDir, "data", "vfx"), Path.Combine(projectDir, "data", "vfx"));
            CopySubdirectoryIfExists(Path.Combine(templateSampleDir, "data", "tilesets"), Path.Combine(projectDir, "data", "tilesets"));
            CopySubdirectoryIfExists(Path.Combine(templateSampleDir, "assets"), Path.Combine(projectDir, "assets"));
        }

        return (true, $"Created project folder '{safeFolder}/' with full data & asset structure.", projectDir);
    }

    public static (bool Ok, string Message, string TargetDir) PrepareSaveAsDirectory(
        string projectsBaseDir,
        string sourceProjectDir,
        string targetFolderName)
    {
        Directory.CreateDirectory(projectsBaseDir);
        string safeFolder = SecurityGuard.SanitizeProjectFolderName(targetFolderName, "ProjectCopy");

        if (!SecurityGuard.TryResolveProjectDirectory(projectsBaseDir, safeFolder, out var targetDir))
            return (false, "Invalid target folder name.", string.Empty);

        if (string.Equals(Path.GetFullPath(sourceProjectDir), Path.GetFullPath(targetDir), StringComparison.OrdinalIgnoreCase))
            return (false, "Target folder must be different from the current project folder.", string.Empty);

        EnsureProjectFolderTree(targetDir);

        // Copy assets, cutscenes, skills, and plugins so Save As preserves full project folder contents
        CopySubdirectoryIfExists(Path.Combine(sourceProjectDir, "assets"), Path.Combine(targetDir, "assets"));
        CopySubdirectoryIfExists(Path.Combine(sourceProjectDir, "data", "cutscenes"), Path.Combine(targetDir, "data", "cutscenes"));
        CopySubdirectoryIfExists(Path.Combine(sourceProjectDir, "data", "skills"), Path.Combine(targetDir, "data", "skills"));
        CopySubdirectoryIfExists(Path.Combine(sourceProjectDir, "data", "vfx"), Path.Combine(targetDir, "data", "vfx"));
        CopySubdirectoryIfExists(Path.Combine(sourceProjectDir, "data", "tilesets"), Path.Combine(targetDir, "data", "tilesets"));
        CopySubdirectoryIfExists(Path.Combine(sourceProjectDir, "plugins"), Path.Combine(targetDir, "plugins"));

        return (true, $"Prepared Save As folder '{safeFolder}/'.", targetDir);
    }

    public static List<ProjectEntryInfo> ListAvailableProjects(string projectsBaseDir, string? sampleProjectDir = null)
    {
        var results = new List<ProjectEntryInfo>();
        Directory.CreateDirectory(projectsBaseDir);

        if (!string.IsNullOrEmpty(sampleProjectDir) && File.Exists(Path.Combine(sampleProjectDir, "project.json")))
        {
            results.Add(ReadProjectInfo(sampleProjectDir));
        }

        foreach (var dir in Directory.GetDirectories(projectsBaseDir))
        {
            if (File.Exists(Path.Combine(dir, "project.json")))
            {
                results.Add(ReadProjectInfo(dir));
            }
        }

        return results.OrderByDescending(p => p.LastModifiedUtc).ToList();
    }

    public static List<string> GetFolderTreePreview(string projectDir, int maxEntries = 36)
    {
        var lines = new List<string>();
        if (!Directory.Exists(projectDir)) return lines;

        string rootName = Path.GetFileName(projectDir.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar));
        lines.Add($"{rootName}/");

        var dirs = Directory.GetDirectories(projectDir, "*", SearchOption.AllDirectories)
            .Select(d => Path.GetRelativePath(projectDir, d).Replace('\\', '/') + "/")
            .OrderBy(p => p);

        var files = Directory.GetFiles(projectDir, "*", SearchOption.AllDirectories)
            .Select(f => Path.GetRelativePath(projectDir, f).Replace('\\', '/'))
            .OrderBy(p => p);

        foreach (var entry in dirs.Concat(files).OrderBy(p => p).Take(maxEntries))
        {
            lines.Add("  " + entry);
        }

        return lines;
    }

    private static ProjectEntryInfo ReadProjectInfo(string dir)
    {
        var manifest = Path.Combine(dir, "project.json");
        var cfg = JsonStorage.LoadOrCreate(manifest, () => new ProjectConfig());
        var mapsDir = Path.Combine(dir, "data", "maps");
        int mapCount = Directory.Exists(mapsDir) ? Directory.GetFiles(mapsDir, "*.json").Length : 0;
        return new ProjectEntryInfo(
            Path.GetFileName(dir),
            Path.GetFullPath(dir),
            cfg.Name,
            mapCount,
            File.GetLastWriteTimeUtc(manifest));
    }

    private static void CopySubdirectoryIfExists(string src, string dst)
    {
        if (!Directory.Exists(src)) return;
        Directory.CreateDirectory(dst);
        foreach (var file in Directory.GetFiles(src, "*", SearchOption.AllDirectories))
        {
            var rel = Path.GetRelativePath(src, file);
            var targetFile = Path.Combine(dst, rel);
            var parent = Path.GetDirectoryName(targetFile);
            if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
            File.Copy(file, targetFile, overwrite: true);
        }
    }

    private static ParticleSystemState ParticlePresetDefaults() => ParticleSystemState.CreateDefault();
}
