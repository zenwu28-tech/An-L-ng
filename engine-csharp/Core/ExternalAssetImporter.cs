using System.Text.Json;
using MakerForge2D.Editor;
using MakerForge2D.Models;

namespace MakerForge2D.Core;

public enum ExternalAssetKind
{
    Unknown,
    MapPackage,
    VfxSkillPackage
}

public record ExternalImportInspection(
    bool Ok,
    ExternalAssetKind Kind,
    string AssetId,
    string AssetName,
    string SourceImagePath,
    bool ImageExists,
    string Summary,
    string? ErrorMessage = null
);

public record ExternalImportResult(
    bool Ok,
    ExternalAssetKind Kind,
    string Message,
    string? ImportedMapId = null,
    string? ImportedSkillId = null
);

/// <summary>
/// Imports ExternalMapPackage and ExternalVfxSkillPackage JSON + PNG assets into a MakerForge 2D project,
/// copying files safely and auto-registering entries in Custom Database, Resource Manager, Maps, and Skills.
/// </summary>
public static class ExternalAssetImporter
{
    public static ExternalAssetKind DetectKind(string jsonContent)
    {
        try
        {
            using var doc = JsonDocument.Parse(jsonContent);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return ExternalAssetKind.Unknown;

            if (root.TryGetProperty("assetType", out var at))
            {
                string s = at.GetString() ?? string.Empty;
                if (s.Equals("ExternalMapPackage", StringComparison.OrdinalIgnoreCase))
                    return ExternalAssetKind.MapPackage;
                if (s.Equals("ExternalVfxSkillPackage", StringComparison.OrdinalIgnoreCase))
                    return ExternalAssetKind.VfxSkillPackage;
            }

            if (root.TryGetProperty("gridWidth", out _) || root.TryGetProperty("tilesetImagePath", out _))
                return ExternalAssetKind.MapPackage;
            if (root.TryGetProperty("animation", out _) || root.TryGetProperty("particles", out _) || root.TryGetProperty("spriteSheetPath", out _))
                return ExternalAssetKind.VfxSkillPackage;
        }
        catch
        {
            return ExternalAssetKind.Unknown;
        }
        return ExternalAssetKind.Unknown;
    }

    public static ExternalImportInspection InspectFile(string jsonPath, string? overridePngPath = null)
    {
        if (string.IsNullOrWhiteSpace(jsonPath) || !File.Exists(jsonPath))
            return new ExternalImportInspection(false, ExternalAssetKind.Unknown, "", "", "", false, "", "JSON file does not exist.");

        if (!jsonPath.EndsWith(".json", StringComparison.OrdinalIgnoreCase))
            return new ExternalImportInspection(false, ExternalAssetKind.Unknown, "", "", "", false, "", "Selected file must have .json extension.");

        var info = new FileInfo(jsonPath);
        if (info.Length > SecurityGuard.MaxJsonFileBytes)
            return new ExternalImportInspection(false, ExternalAssetKind.Unknown, "", "", "", false, "", "JSON exceeds 2 MB limit.");

        try
        {
            string raw = File.ReadAllText(jsonPath);
            var kind = DetectKind(raw);
            string baseDir = Path.GetDirectoryName(Path.GetFullPath(jsonPath)) ?? Environment.CurrentDirectory;

            if (kind == ExternalAssetKind.MapPackage)
            {
                var pkg = JsonSerializer.Deserialize<ExternalMapPackage>(raw, JsonStorage.Options);
                if (pkg == null) return new ExternalImportInspection(false, kind, "", "", "", false, "", "Failed to parse ExternalMapPackage.");
                string resolvedPng = ResolveExternalMediaPath(baseDir, string.IsNullOrWhiteSpace(overridePngPath) ? pkg.TilesetImagePath : overridePngPath);
                bool hasPng = !string.IsNullOrEmpty(resolvedPng) && File.Exists(resolvedPng);
                string summary = $"Grid: {pkg.GridWidth}x{pkg.GridHeight} ({pkg.TileSize}px) | Layers: {pkg.Layers.Count} | Spawns: {pkg.Spawns.Count} | Colliders: {pkg.Colliders.Count}";
                return new ExternalImportInspection(true, kind, pkg.MapId, pkg.MapName, resolvedPng, hasPng, summary);
            }

            if (kind == ExternalAssetKind.VfxSkillPackage)
            {
                var pkg = JsonSerializer.Deserialize<ExternalVfxSkillPackage>(raw, JsonStorage.Options);
                if (pkg == null) return new ExternalImportInspection(false, kind, "", "", "", false, "", "Failed to parse ExternalVfxSkillPackage.");
                string resolvedPng = ResolveExternalMediaPath(baseDir, string.IsNullOrWhiteSpace(overridePngPath) ? pkg.SpriteSheetPath : overridePngPath);
                bool hasPng = !string.IsNullOrEmpty(resolvedPng) && File.Exists(resolvedPng);
                string summary = $"Element: {pkg.Element} | MP: {pkg.MpCost} | Frames: {pkg.Animation.StartFrame}-{pkg.Animation.EndFrame} @ {pkg.Animation.Fps}fps | Particles: {(pkg.Particles.Enabled ? pkg.Particles.BurstCount : 0)} | Cmds: {pkg.TriggerCommands.Count}";
                return new ExternalImportInspection(true, kind, pkg.SkillId, pkg.SkillName, resolvedPng, hasPng, summary);
            }

            return new ExternalImportInspection(false, ExternalAssetKind.Unknown, "", "", "", false, "", "Unrecognized JSON contract (expected ExternalMapPackage or ExternalVfxSkillPackage).");
        }
        catch (Exception ex)
        {
            return new ExternalImportInspection(false, ExternalAssetKind.Unknown, "", "", "", false, "", $"Parse error: {ex.Message}");
        }
    }

    public static ExternalImportResult ImportFromFile(
        string jsonPath,
        string projectRoot,
        CustomDatabaseData database,
        ResourceManagerWindow resources,
        Dictionary<string, MapData> allMaps,
        GameSystemConfig gameSystem,
        Dictionary<string, ExternalVfxSkillPackage> vfxPackages,
        string? overridePngPath = null)
    {
        var inspect = InspectFile(jsonPath, overridePngPath);
        if (!inspect.Ok)
            return new ExternalImportResult(false, inspect.Kind, inspect.ErrorMessage ?? "Invalid package.");

        ProjectScaffolder.EnsureProjectFolderTree(projectRoot);
        string raw = File.ReadAllText(jsonPath);
        string sourceDir = Path.GetDirectoryName(Path.GetFullPath(jsonPath)) ?? Environment.CurrentDirectory;

        if (inspect.Kind == ExternalAssetKind.MapPackage)
        {
            var pkg = JsonSerializer.Deserialize<ExternalMapPackage>(raw, JsonStorage.Options)!;
            string safeMapId = SecurityGuard.SanitizeIdentifier(pkg.MapId, "ext_map_01");
            string pngName = $"{safeMapId}_tileset.png";

            // Copy PNG tileset into assets/tilesets/
            string srcPng = ResolveExternalMediaPath(sourceDir, string.IsNullOrWhiteSpace(overridePngPath) ? pkg.TilesetImagePath : overridePngPath);
            if (!string.IsNullOrEmpty(srcPng) && File.Exists(srcPng) && srcPng.EndsWith(".png", StringComparison.OrdinalIgnoreCase))
            {
                if (SecurityGuard.TryResolveSafePath(projectRoot, Path.Combine("assets", "tilesets", pngName), out var dstPng, ".png"))
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(dstPng)!);
                    File.Copy(srcPng, dstPng, overwrite: true);
                    pkg.TilesetImagePath = $"assets/tilesets/{pngName}";
                }
            }

            // Copy raw external package & converted runtime MapData into data/maps/
            if (SecurityGuard.TryResolveSafePath(projectRoot, Path.Combine("data", "maps", $"{safeMapId}.external.json"), out var dstRawMap, ".json"))
                JsonStorage.Save(dstRawMap, pkg);

            var mapData = ConvertExternalMapToMapData(pkg, safeMapId);
            if (SecurityGuard.TryResolveSafePath(projectRoot, Path.Combine("data", "maps", $"{safeMapId}.json"), out var dstMapJson, ".json"))
                JsonStorage.Save(dstMapJson, mapData);

            allMaps[mapData.Id] = mapData;

            // Register in Resource Manager & Custom Database
            resources.RegisterImportedTileset(pngName, pkg.TilesetColumns, pkg.TilesetRows, pkg.TileSize, pkg.MapName);
            resources.SaveMetadata();
            UpsertMapDatabaseRow(database, pkg, safeMapId, mapData);
            JsonStorage.Save(Path.Combine(projectRoot, "data", "database", "custom_database.json"), database);

            return new ExternalImportResult(
                true,
                ExternalAssetKind.MapPackage,
                $"Imported map '{mapData.Name}' -> data/maps/{safeMapId}.json & assets/tilesets/{pngName}",
                ImportedMapId: mapData.Id);
        }

        if (inspect.Kind == ExternalAssetKind.VfxSkillPackage)
        {
            var pkg = JsonSerializer.Deserialize<ExternalVfxSkillPackage>(raw, JsonStorage.Options)!;
            string safeSkillId = SecurityGuard.SanitizeIdentifier(pkg.SkillId, "vfx_skill_01");
            string pngName = $"{safeSkillId}_vfx.png";

            // Copy sprite sheet PNG into assets/vfx/
            string srcPng = ResolveExternalMediaPath(sourceDir, string.IsNullOrWhiteSpace(overridePngPath) ? pkg.SpriteSheetPath : overridePngPath);
            if (!string.IsNullOrEmpty(srcPng) && File.Exists(srcPng) && srcPng.EndsWith(".png", StringComparison.OrdinalIgnoreCase))
            {
                if (SecurityGuard.TryResolveSafePath(projectRoot, Path.Combine("assets", "vfx", pngName), out var dstPng, ".png"))
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(dstPng)!);
                    File.Copy(srcPng, dstPng, overwrite: true);
                    pkg.SpriteSheetPath = $"assets/vfx/{pngName}";
                }
            }

            // Copy optional audio files into assets/audio/sfx/
            CopyOptionalAudio(sourceDir, projectRoot, pkg.Audio.CastSfxPath, s => pkg.Audio.CastSfxPath = s);
            CopyOptionalAudio(sourceDir, projectRoot, pkg.Audio.ImpactSfxPath, s => pkg.Audio.ImpactSfxPath = s);

            // Save VFX package JSON into data/vfx/
            if (SecurityGuard.TryResolveSafePath(projectRoot, Path.Combine("data", "vfx", $"{safeSkillId}.vfx.json"), out var dstVfxJson, ".json"))
                JsonStorage.Save(dstVfxJson, pkg);

            vfxPackages[safeSkillId] = pkg;

            // Register in Resource Manager, GameSystem Skills, & Custom Database
            resources.RegisterImportedVfx(safeSkillId, pkg.SkillName, pngName, pkg.Animation);
            resources.SaveMetadata();
            UpsertGameSkillEntry(gameSystem, pkg, safeSkillId);
            JsonStorage.Save(Path.Combine(projectRoot, "data", "game_system.json"), gameSystem);
            UpsertVfxDatabaseRow(database, pkg, safeSkillId);
            JsonStorage.Save(Path.Combine(projectRoot, "data", "database", "custom_database.json"), database);

            return new ExternalImportResult(
                true,
                ExternalAssetKind.VfxSkillPackage,
                $"Imported VFX/Skill '{pkg.SkillName}' -> data/vfx/{safeSkillId}.vfx.json & assets/vfx/{pngName}",
                ImportedSkillId: safeSkillId);
        }

        return new ExternalImportResult(false, ExternalAssetKind.Unknown, "Unsupported asset format.");
    }

    public static MapData ConvertExternalMapToMapData(ExternalMapPackage pkg, string safeMapId)
    {
        int w = Math.Clamp(pkg.GridWidth, 8, 256);
        int h = Math.Clamp(pkg.GridHeight, 8, 256);
        int ts = Math.Clamp(pkg.TileSize, 8, 128);
        int expectedLen = w * h;

        var map = new MapData
        {
            Id = safeMapId,
            Name = string.IsNullOrWhiteSpace(pkg.MapName) ? safeMapId : pkg.MapName,
            Width = w,
            Height = h,
            TileSize = ts,
            TilesetId = $"tileset_{safeMapId}",
            BackgroundColor = string.IsNullOrWhiteSpace(pkg.BackgroundColor) ? "#0f1624" : pkg.BackgroundColor,
            Physics = new MapPhysicsConfig { GravityX = pkg.Gravity.X, GravityY = pkg.Gravity.Y },
            Camera = pkg.Camera ?? new MapCameraConfig { SnapGridSize = ts },
            Layers = new List<TileLayerData>(),
            Entities = new List<EntityInstanceData>()
        };

        foreach (var layerDto in pkg.Layers)
        {
            var tiles = new int[expectedLen];
            Array.Fill(tiles, -1);
            int copyCount = Math.Min(expectedLen, layerDto.Tiles.Length);
            Array.Copy(layerDto.Tiles, tiles, copyCount);

            map.Layers.Add(new TileLayerData
            {
                Id = SecurityGuard.SanitizeIdentifier(layerDto.Id, "layer"),
                Name = string.IsNullOrWhiteSpace(layerDto.Name) ? "Layer" : layerDto.Name,
                Visible = layerDto.Visible,
                HasCollision = layerDto.HasCollision,
                AutoTileEnabled = layerDto.AutoTile,
                Tiles = tiles
            });
        }

        if (map.Layers.Count == 0)
        {
            map.Layers.Add(new TileLayerData { Id = "ground", Name = "Ground", Tiles = Enumerable.Repeat(0, expectedLen).ToArray() });
        }

        foreach (var sp in pkg.Spawns)
        {
            string kind = (sp.Kind ?? "npc").ToLowerInvariant();
            string prefabId = kind switch
            {
                "player" => "prefab_player",
                "enemy" => "prefab_totem",
                "chest" => "prefab_chest",
                _ => "prefab_slime"
            };
            var tags = sp.Tags.Count > 0
                ? new List<string>(sp.Tags)
                : new List<string> { kind };

            var localVars = new Dictionary<string, JsonElement>();
            foreach (var kv in sp.Metadata)
            {
                localVars[kv.Key] = double.TryParse(kv.Value, out var num)
                    ? JsonStorage.ToJsonElement(num)
                    : JsonStorage.ToJsonElement(kv.Value);
            }

            map.Entities.Add(new EntityInstanceData
            {
                InstanceId = SecurityGuard.SanitizeIdentifier(sp.Id, "ent_" + Guid.NewGuid().ToString("N")[..6]),
                Name = string.IsNullOrWhiteSpace(sp.Name) ? "Spawn" : sp.Name,
                PrefabId = prefabId,
                X = sp.X,
                Y = sp.Y,
                Tags = tags,
                BehaviorId = sp.BehaviorId,
                PhysicsOverride = new PhysicsBodyConfig
                {
                    Width = Math.Max(8f, sp.Width),
                    Height = Math.Max(8f, sp.Height),
                    IsSolid = true,
                    IsStatic = kind != "player" && kind != "enemy"
                },
                InitialLocalVars = localVars
            });
        }

        foreach (var col in pkg.Colliders)
        {
            map.Entities.Add(new EntityInstanceData
            {
                InstanceId = SecurityGuard.SanitizeIdentifier(col.Id, "col_" + Guid.NewGuid().ToString("N")[..6]),
                Name = string.IsNullOrWhiteSpace(col.Name) ? "Collider" : col.Name,
                PrefabId = "prefab_totem",
                X = col.X,
                Y = col.Y,
                Tags = new List<string> { string.IsNullOrWhiteSpace(col.Tag) ? "wall" : col.Tag, col.IsTrigger ? "trigger" : "collider" },
                PhysicsOverride = new PhysicsBodyConfig
                {
                    Width = Math.Max(4f, col.Width),
                    Height = Math.Max(4f, col.Height),
                    IsSolid = col.IsSolid && !col.IsTrigger,
                    IsStatic = true
                }
            });
        }

        return map;
    }

    private static string ResolveExternalMediaPath(string sourceDir, string rawPath)
    {
        if (string.IsNullOrWhiteSpace(rawPath)) return string.Empty;
        string cleaned = rawPath.Trim();
        if (Path.IsPathRooted(cleaned)) return cleaned;
        string candidate = Path.GetFullPath(Path.Combine(sourceDir, cleaned));
        if (File.Exists(candidate)) return candidate;
        return Path.GetFullPath(Path.Combine(sourceDir, Path.GetFileName(cleaned)));
    }

    private static void CopyOptionalAudio(string sourceDir, string projectRoot, string rawAudioPath, Action<string> assignRelative)
    {
        if (string.IsNullOrWhiteSpace(rawAudioPath)) return;
        string src = ResolveExternalMediaPath(sourceDir, rawAudioPath);
        if (!File.Exists(src)) return;
        string ext = Path.GetExtension(src).ToLowerInvariant();
        if (ext is not (".wav" or ".ogg" or ".mp3")) return;
        string safeFile = SecurityGuard.SanitizeIdentifier(Path.GetFileNameWithoutExtension(src), "sfx") + ext;
        if (SecurityGuard.TryResolveSafePath(projectRoot, Path.Combine("assets", "audio", "sfx", safeFile), out var dst, ext))
        {
            Directory.CreateDirectory(Path.GetDirectoryName(dst)!);
            File.Copy(src, dst, overwrite: true);
            assignRelative($"assets/audio/sfx/{safeFile}");
        }
    }

    private static void UpsertGameSkillEntry(GameSystemConfig gameSystem, ExternalVfxSkillPackage pkg, string safeSkillId)
    {
        var existing = gameSystem.Skills.FirstOrDefault(s => s.Id == safeSkillId);
        if (existing == null)
        {
            existing = new GameSkillEntry { Id = safeSkillId };
            gameSystem.Skills.Add(existing);
        }
        existing.Name = pkg.SkillName;
        existing.SkillType = pkg.SkillType;
        existing.Element = pkg.Element;
        existing.MpCost = Math.Max(0, pkg.MpCost);
        existing.Cooldown = Math.Max(0.1f, pkg.CooldownSeconds);
        existing.Formula = string.IsNullOrWhiteSpace(pkg.Damage.Formula) ? $"{pkg.Damage.BaseDamage}" : pkg.Damage.Formula;
        existing.Description = pkg.Description;

        if (!gameSystem.Hud.SkillSlots.Any(s => s.SkillId == safeSkillId) && gameSystem.Hud.SkillSlots.Count < 8)
        {
            int nextIdx = gameSystem.Hud.SkillSlots.Count;
            gameSystem.Hud.SkillSlots.Add(new HudSkillSlotConfig
            {
                SlotIndex = nextIdx,
                SkillId = safeSkillId,
                Label = pkg.SkillName.Length > 7 ? pkg.SkillName[..7] : pkg.SkillName,
                HotkeyCode = $"Digit{nextIdx + 1}",
                HotkeyLabel = $"{nextIdx + 1}",
                AccentColor = string.IsNullOrWhiteSpace(pkg.Particles.StartColor) ? "#f97316" : pkg.Particles.StartColor,
                IconSymbol = "*"
            });
        }
    }

    private static void UpsertMapDatabaseRow(CustomDatabaseData db, ExternalMapPackage pkg, string safeMapId, MapData map)
    {
        var table = db.Tables.FirstOrDefault(t => t.TableId == "ExternalMaps");
        if (table == null)
        {
            table = new DatabaseTable
            {
                TableId = "ExternalMaps",
                DisplayName = "External Maps",
                Schema = new()
                {
                    new() { FieldKey = "name", Label = "Map Name", Type = "String", DefaultValue = "External Map" },
                    new() { FieldKey = "gridSize", Label = "Grid Size", Type = "String", DefaultValue = "25x17" },
                    new() { FieldKey = "tilesetImage", Label = "Tileset PNG", Type = "String", DefaultValue = "" },
                    new() { FieldKey = "spawns", Label = "Spawn Count", Type = "Int", DefaultValue = "0" },
                    new() { FieldKey = "colliders", Label = "Collider Count", Type = "Int", DefaultValue = "0" }
                }
            };
            db.Tables.Add(table);
        }

        var row = table.Rows.FirstOrDefault(r => r.Id == safeMapId);
        if (row == null)
        {
            row = new DatabaseRow { Id = safeMapId };
            table.Rows.Add(row);
        }
        row.Values["name"] = map.Name;
        row.Values["gridSize"] = $"{pkg.GridWidth}x{pkg.GridHeight} ({pkg.TileSize}px)";
        row.Values["tilesetImage"] = pkg.TilesetImagePath;
        row.Values["spawns"] = pkg.Spawns.Count.ToString();
        row.Values["colliders"] = pkg.Colliders.Count.ToString();
    }

    private static void UpsertVfxDatabaseRow(CustomDatabaseData db, ExternalVfxSkillPackage pkg, string safeSkillId)
    {
        var table = db.Tables.FirstOrDefault(t => t.TableId == "VfxSkills");
        if (table == null)
        {
            table = new DatabaseTable
            {
                TableId = "VfxSkills",
                DisplayName = "VFX & Skills",
                Schema = new()
                {
                    new() { FieldKey = "name", Label = "Skill Name", Type = "String", DefaultValue = "VFX Skill" },
                    new() { FieldKey = "element", Label = "Element", Type = "String", DefaultValue = "Fire" },
                    new() { FieldKey = "mpCost", Label = "MP Cost", Type = "Int", DefaultValue = "10" },
                    new() { FieldKey = "damageFormula", Label = "Damage Formula", Type = "Formula", DefaultValue = "a.mat * 2.5" },
                    new() { FieldKey = "vfxJsonPath", Label = "VFX JSON", Type = "String", DefaultValue = "" },
                    new() { FieldKey = "spriteSheetPath", Label = "Sprite Sheet", Type = "SpriteRef", DefaultValue = "" },
                    new() { FieldKey = "icon", Label = "Icon", Type = "IconRef", DefaultValue = "0" }
                }
            };
            db.Tables.Add(table);
        }

        var row = table.Rows.FirstOrDefault(r => r.Id == safeSkillId);
        if (row == null)
        {
            row = new DatabaseRow { Id = safeSkillId };
            table.Rows.Add(row);
        }
        row.Values["name"] = pkg.SkillName;
        row.Values["element"] = pkg.Element;
        row.Values["mpCost"] = pkg.MpCost.ToString();
        row.Values["damageFormula"] = string.IsNullOrWhiteSpace(pkg.Damage.Formula) ? $"{pkg.Damage.BaseDamage}" : pkg.Damage.Formula;
        row.Values["vfxJsonPath"] = $"data/vfx/{safeSkillId}.vfx.json";
        row.Values["spriteSheetPath"] = pkg.SpriteSheetPath;
        row.Values["icon"] = pkg.IconIndex.ToString();
    }
}
