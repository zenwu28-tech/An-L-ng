using System.Numerics;
using ImGuiNET;
using MakerForge2D.Core;
using MakerForge2D.Models;

namespace MakerForge2D.Editor;

public class ExternalImporterModal
{
    private string _scanFolder;
    private string _jsonPathInput = string.Empty;
    private string _pngOverrideInput = string.Empty;
    private List<string> _discoveredJsonFiles = new();
    private ExternalImportInspection? _lastInspection;
    private string? _feedbackMessage;
    private bool _feedbackIsError;

    public ExternalImporterModal()
    {
        _scanFolder = Path.Combine(AppContext.BaseDirectory, "ExternalExports");
    }

    public void OnOpen()
    {
        _feedbackMessage = null;
        _feedbackIsError = false;
        RefreshFolderScan();
        if (!string.IsNullOrWhiteSpace(_jsonPathInput))
            _lastInspection = ExternalAssetImporter.InspectFile(_jsonPathInput, _pngOverrideInput);
    }

    private void RefreshFolderScan()
    {
        _discoveredJsonFiles.Clear();
        try
        {
            Directory.CreateDirectory(_scanFolder);
            _discoveredJsonFiles.AddRange(
                Directory.GetFiles(_scanFolder, "*.json", SearchOption.TopDirectoryOnly)
                    .OrderBy(f => f, StringComparer.OrdinalIgnoreCase));
        }
        catch
        {
            // Ignore unreadable scan directories
        }
    }

    public void Draw(
        ref bool isOpen,
        string projectRoot,
        CustomDatabaseData database,
        ResourceManagerWindow resources,
        Dictionary<string, MapData> allMaps,
        GameSystemConfig gameSystem,
        Dictionary<string, ExternalVfxSkillPackage> vfxPackages,
        Action<ExternalImportResult> onImported)
    {
        if (!isOpen) return;

        ImGui.SetNextWindowSize(new Vector2(820, 560), ImGuiCond.FirstUseEver);
        if (!ImGui.Begin("Import External Asset (Map / VFX)", ref isOpen))
        {
            ImGui.End();
            return;
        }

        if (ImGui.BeginTabBar("ExternalImportTabs"))
        {
            if (ImGui.BeginTabItem("Import Package (.json + .png)"))
            {
                DrawImportTab(projectRoot, database, resources, allMaps, gameSystem, vfxPackages, onImported);
                ImGui.EndTabItem();
            }

            if (ImGui.BeginTabItem("DATA_CONTRACT.md Reference"))
            {
                DrawContractReferenceTab();
                ImGui.EndTabItem();
            }

            ImGui.EndTabBar();
        }

        ImGui.End();
    }

    private void DrawImportTab(
        string projectRoot,
        CustomDatabaseData database,
        ResourceManagerWindow resources,
        Dictionary<string, MapData> allMaps,
        GameSystemConfig gameSystem,
        Dictionary<string, ExternalVfxSkillPackage> vfxPackages,
        Action<ExternalImportResult> onImported)
    {
        ImGui.TextDisabled("Quick-Scan Export Folder (App Map / App VFX):");
        ImGui.SetNextItemWidth(520);
        ImGui.InputText("##scan_folder", ref _scanFolder, 512);
        ImGui.SameLine();
        if (ImGui.Button("Scan Folder")) RefreshFolderScan();
        ImGui.SameLine();
        if (ImGui.Button("Seed Sample Files"))
        {
            SeedSampleExportFiles();
            RefreshFolderScan();
        }

        ImGui.BeginChild("DiscoveredJsonList", new Vector2(0, 115), true);
        if (_discoveredJsonFiles.Count == 0)
        {
            ImGui.TextDisabled($"No .json files in '{_scanFolder}'. Click 'Seed Sample Files' or paste a path below.");
        }
        else
        {
            foreach (var file in _discoveredJsonFiles)
            {
                bool sel = string.Equals(_jsonPathInput, file, StringComparison.OrdinalIgnoreCase);
                if (ImGui.Selectable($"{Path.GetFileName(file)}  ({file})", sel))
                {
                    _jsonPathInput = file;
                    _lastInspection = ExternalAssetImporter.InspectFile(_jsonPathInput, _pngOverrideInput);
                    _feedbackMessage = null;
                }
            }
        }
        ImGui.EndChild();

        ImGui.Spacing();
        ImGui.TextDisabled("Selected External Package:");
        ImGui.SetNextItemWidth(620);
        if (ImGui.InputText("Package .json", ref _jsonPathInput, 512))
            _lastInspection = null;

        ImGui.SetNextItemWidth(620);
        if (ImGui.InputText("Override .png (Optional)", ref _pngOverrideInput, 512))
            _lastInspection = null;

        if (ImGui.Button("Inspect Package"))
        {
            _lastInspection = ExternalAssetImporter.InspectFile(_jsonPathInput, _pngOverrideInput);
            _feedbackMessage = null;
        }

        ImGui.Spacing();
        ImGui.Separator();

        if (_lastInspection == null && !string.IsNullOrWhiteSpace(_jsonPathInput))
            _lastInspection = ExternalAssetImporter.InspectFile(_jsonPathInput, _pngOverrideInput);

        if (_lastInspection != null)
        {
            if (!_lastInspection.Ok)
            {
                ImGui.TextColored(new Vector4(1f, 0.35f, 0.35f, 1f), $"Validation Failed: {_lastInspection.ErrorMessage}");
            }
            else
            {
                string kindLabel = _lastInspection.Kind == ExternalAssetKind.MapPackage
                    ? "ExternalMapPackage (App Map Editor)"
                    : "ExternalVfxSkillPackage (App VFX & Skill Editor)";

                ImGui.TextColored(new Vector4(0.35f, 0.90f, 0.65f, 1f), $"Detected: {kindLabel}");
                ImGui.Text($"ID: {_lastInspection.AssetId}   |   Name: {_lastInspection.AssetName}");
                ImGui.TextWrapped($"Details: {_lastInspection.Summary}");

                if (_lastInspection.ImageExists)
                {
                    ImGui.TextColored(new Vector4(0.45f, 0.85f, 1f, 1f), $"Companion PNG Ready: {_lastInspection.SourceImagePath}");
                }
                else
                {
                    ImGui.TextColored(new Vector4(0.95f, 0.75f, 0.25f, 1f),
                        string.IsNullOrWhiteSpace(_lastInspection.SourceImagePath)
                            ? "Companion PNG: None specified (fallback visuals will be used)."
                            : $"Companion PNG missing at '{_lastInspection.SourceImagePath}' (specify Override .png if needed).");
                }

                ImGui.Spacing();
                ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.14f, 0.56f, 0.35f, 1f));
                if (ImGui.Button("Import into Project (Copy JSON + PNG & Auto-Register)", new Vector2(420, 32)))
                {
                    var result = ExternalAssetImporter.ImportFromFile(
                        _jsonPathInput,
                        projectRoot,
                        database,
                        resources,
                        allMaps,
                        gameSystem,
                        vfxPackages,
                        string.IsNullOrWhiteSpace(_pngOverrideInput) ? null : _pngOverrideInput);

                    _feedbackIsError = !result.Ok;
                    _feedbackMessage = result.Message;
                    if (result.Ok) onImported(result);
                }
                ImGui.PopStyleColor();
            }
        }

        if (!string.IsNullOrWhiteSpace(_feedbackMessage))
        {
            ImGui.Spacing();
            ImGui.TextColored(
                _feedbackIsError ? new Vector4(1f, 0.35f, 0.35f, 1f) : new Vector4(0.35f, 0.95f, 0.65f, 1f),
                _feedbackMessage);
        }
    }

    private void DrawContractReferenceTab()
    {
        if (ImGui.Button("Copy ExternalMapPackage Sample"))
            ImGui.SetClipboardText(SampleMapContractJson);
        ImGui.SameLine();
        if (ImGui.Button("Copy ExternalVfxSkillPackage Sample"))
            ImGui.SetClipboardText(SampleVfxContractJson);

        ImGui.Separator();
        ImGui.BeginChild("ContractPreviewChild", new Vector2(0, 420), true);
        ImGui.TextDisabled("--- 1. ExternalMapPackage ---");
        ImGui.TextUnformatted(SampleMapContractJson);
        ImGui.Spacing();
        ImGui.TextDisabled("--- 2. ExternalVfxSkillPackage ---");
        ImGui.TextUnformatted(SampleVfxContractJson);
        ImGui.EndChild();
    }

    private void SeedSampleExportFiles()
    {
        try
        {
            Directory.CreateDirectory(_scanFolder);
            File.WriteAllText(Path.Combine(_scanFolder, "crimson_crypt.map.json"), SampleMapContractJson);
            File.WriteAllText(Path.Combine(_scanFolder, "crimson_nova.vfx.json"), SampleVfxContractJson);
            _feedbackIsError = false;
            _feedbackMessage = $"Seeded sample JSON files inside '{_scanFolder}'.";
        }
        catch (Exception ex)
        {
            _feedbackIsError = true;
            _feedbackMessage = $"Failed to seed samples: {ex.Message}";
        }
    }

    public const string SampleMapContractJson = """
{
  "schemaVersion": "1.0",
  "assetType": "ExternalMapPackage",
  "mapId": "ext_dungeon_01",
  "mapName": "Crimson Crypt",
  "gridWidth": 25,
  "gridHeight": 17,
  "tileSize": 32,
  "tilesetImagePath": "crimson_tileset.png",
  "tilesetColumns": 8,
  "tilesetRows": 4,
  "backgroundColor": "#0f1624",
  "gravity": { "x": 0, "y": 0 },
  "layers": [
    {
      "id": "ground",
      "name": "Ground Floor",
      "visible": true,
      "hasCollision": false,
      "autoTile": true,
      "tiles": [0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    {
      "id": "walls",
      "name": "Stone Walls",
      "visible": true,
      "hasCollision": true,
      "autoTile": true,
      "tiles": [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3]
    }
  ],
  "spawns": [
    {
      "id": "spawn_player",
      "name": "Hero Spawn",
      "kind": "player",
      "x": 96,
      "y": 160,
      "width": 26,
      "height": 26,
      "tags": ["player"],
      "behaviorId": "",
      "metadata": { "speed": "165" }
    }
  ],
  "colliders": [
    {
      "id": "col_pillar_01",
      "name": "Ruined Pillar",
      "x": 320,
      "y": 192,
      "width": 32,
      "height": 64,
      "isSolid": true,
      "isTrigger": false,
      "tag": "wall"
    }
  ],
  "camera": {
    "followTarget": "player",
    "clampToMapBounds": true,
    "deadzoneEnabled": true,
    "deadzoneWidth": 96,
    "deadzoneHeight": 64,
    "smoothingEnabled": true,
    "smoothingSpeed": 8,
    "lookAheadX": 0,
    "lookAheadY": 0,
    "snapToGridEnabled": false,
    "snapGridSize": 32,
    "pixelPerfect": true
  }
}
""";

    public const string SampleVfxContractJson = """
{
  "schemaVersion": "1.0",
  "assetType": "ExternalVfxSkillPackage",
  "skillId": "vfx_crimson_nova",
  "skillName": "Crimson Nova",
  "skillType": "Active Magic",
  "element": "Fire",
  "mpCost": 14,
  "cooldownSeconds": 1.6,
  "iconIndex": 3,
  "description": "Unleashes a ring of fiery particles and shockwave frames around the target.",
  "spriteSheetPath": "crimson_nova_sheet.png",
  "animation": {
    "frameWidth": 64,
    "frameHeight": 64,
    "columns": 4,
    "rows": 2,
    "startFrame": 0,
    "endFrame": 7,
    "fps": 14,
    "loop": false,
    "blendMode": "Additive"
  },
  "particles": {
    "enabled": true,
    "burstCount": 28,
    "lifetimeSeconds": 0.65,
    "speedMin": 65,
    "speedMax": 210,
    "sizeMin": 3,
    "sizeMax": 8,
    "spreadDegrees": 360,
    "gravityY": -24,
    "startColor": "#fb923c",
    "endColor": "#ef4444"
  },
  "hitbox": {
    "shape": "Circle",
    "offsetX": 0,
    "offsetY": 0,
    "width": 84,
    "height": 84,
    "radius": 52,
    "projectileSpeed": 300,
    "rangePx": 340,
    "knockback": 140
  },
  "damage": {
    "baseDamage": 40,
    "formula": "a.mat * 2.8 - b.def * 1.1",
    "critRateBonus": 0.12,
    "hitDelaySeconds": 0.06,
    "screenShakePower": 5,
    "flashColor": "#f97316"
  },
  "audio": {
    "castSfxPath": "",
    "impactSfxPath": "",
    "volume": 0.85
  },
  "triggerCommands": [
    { "type": "ShakeScreen", "parameters": { "power": "5", "duration": "0.22" } },
    { "type": "FlashScreen", "parameters": { "color": "#f97316" } },
    { "type": "PlaySE", "parameters": { "audioId": "sfx_fire_nova" } }
  ]
}
""";
}
