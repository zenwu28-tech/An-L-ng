using System.Text.Json.Serialization;

namespace MakerForge2D.Models;

/// <summary>
/// Data Contract DTO for importing maps exported by external Map Editor tool.
/// Matches camelCase JSON fields defined in DATA_CONTRACT.md.
/// </summary>
public class ExternalMapPackage
{
    [JsonPropertyName("schemaVersion")]
    public string SchemaVersion { get; set; } = "1.0";

    [JsonPropertyName("assetType")]
    public string AssetType { get; set; } = "ExternalMapPackage";

    [JsonPropertyName("mapId")]
    public string MapId { get; set; } = "ext_map_01";

    [JsonPropertyName("mapName")]
    public string MapName { get; set; } = "External Map";

    [JsonPropertyName("gridWidth")]
    public int GridWidth { get; set; } = 25;

    [JsonPropertyName("gridHeight")]
    public int GridHeight { get; set; } = 17;

    [JsonPropertyName("tileSize")]
    public int TileSize { get; set; } = 32;

    [JsonPropertyName("tilesetImagePath")]
    public string TilesetImagePath { get; set; } = "tileset.png";

    [JsonPropertyName("tilesetColumns")]
    public int TilesetColumns { get; set; } = 8;

    [JsonPropertyName("tilesetRows")]
    public int TilesetRows { get; set; } = 4;

    [JsonPropertyName("backgroundColor")]
    public string BackgroundColor { get; set; } = "#0f1624";

    [JsonPropertyName("gravity")]
    public ExternalVector2Dto Gravity { get; set; } = new();

    [JsonPropertyName("layers")]
    public List<ExternalMapLayerDto> Layers { get; set; } = new();

    [JsonPropertyName("spawns")]
    public List<ExternalSpawnPointDto> Spawns { get; set; } = new();

    [JsonPropertyName("colliders")]
    public List<ExternalCollisionZoneDto> Colliders { get; set; } = new();

    [JsonPropertyName("camera")]
    public MapCameraConfig? Camera { get; set; }
}

public class ExternalVector2Dto
{
    [JsonPropertyName("x")]
    public float X { get; set; }

    [JsonPropertyName("y")]
    public float Y { get; set; }
}

public class ExternalMapLayerDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = "ground";

    [JsonPropertyName("name")]
    public string Name { get; set; } = "Ground";

    [JsonPropertyName("visible")]
    public bool Visible { get; set; } = true;

    [JsonPropertyName("hasCollision")]
    public bool HasCollision { get; set; } = false;

    [JsonPropertyName("autoTile")]
    public bool AutoTile { get; set; } = true;

    [JsonPropertyName("tiles")]
    public int[] Tiles { get; set; } = Array.Empty<int>();
}

public class ExternalSpawnPointDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = "spawn_01";

    [JsonPropertyName("name")]
    public string Name { get; set; } = "Player Spawn";

    [JsonPropertyName("kind")]
    public string Kind { get; set; } = "player"; // "player" | "enemy" | "npc" | "chest" | "portal"

    [JsonPropertyName("x")]
    public float X { get; set; }

    [JsonPropertyName("y")]
    public float Y { get; set; }

    [JsonPropertyName("width")]
    public float Width { get; set; } = 28f;

    [JsonPropertyName("height")]
    public float Height { get; set; } = 28f;

    [JsonPropertyName("tags")]
    public List<string> Tags { get; set; } = new();

    [JsonPropertyName("behaviorId")]
    public string BehaviorId { get; set; } = string.Empty;

    [JsonPropertyName("metadata")]
    public Dictionary<string, string> Metadata { get; set; } = new();
}

public class ExternalCollisionZoneDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = "col_01";

    [JsonPropertyName("name")]
    public string Name { get; set; } = "Wall Collider";

    [JsonPropertyName("x")]
    public float X { get; set; }

    [JsonPropertyName("y")]
    public float Y { get; set; }

    [JsonPropertyName("width")]
    public float Width { get; set; } = 32f;

    [JsonPropertyName("height")]
    public float Height { get; set; } = 32f;

    [JsonPropertyName("isSolid")]
    public bool IsSolid { get; set; } = true;

    [JsonPropertyName("isTrigger")]
    public bool IsTrigger { get; set; } = false;

    [JsonPropertyName("tag")]
    public string Tag { get; set; } = "wall";
}

/// <summary>
/// Data Contract DTO for importing VFX & Skill packages exported by external VFX/Skill Editor tool.
/// Matches camelCase JSON fields defined in DATA_CONTRACT.md.
/// </summary>
public class ExternalVfxSkillPackage
{
    [JsonPropertyName("schemaVersion")]
    public string SchemaVersion { get; set; } = "1.0";

    [JsonPropertyName("assetType")]
    public string AssetType { get; set; } = "ExternalVfxSkillPackage";

    [JsonPropertyName("skillId")]
    public string SkillId { get; set; } = "vfx_fire_nova";

    [JsonPropertyName("skillName")]
    public string SkillName { get; set; } = "Fire Nova";

    [JsonPropertyName("skillType")]
    public string SkillType { get; set; } = "Active Magic";

    [JsonPropertyName("element")]
    public string Element { get; set; } = "Fire";

    [JsonPropertyName("mpCost")]
    public int MpCost { get; set; } = 12;

    [JsonPropertyName("cooldownSeconds")]
    public float CooldownSeconds { get; set; } = 1.5f;

    [JsonPropertyName("iconIndex")]
    public int IconIndex { get; set; } = 0;

    [JsonPropertyName("description")]
    public string Description { get; set; } = string.Empty;

    [JsonPropertyName("spriteSheetPath")]
    public string SpriteSheetPath { get; set; } = "fire_nova_sheet.png";

    [JsonPropertyName("animation")]
    public ExternalVfxFrameConfig Animation { get; set; } = new();

    [JsonPropertyName("particles")]
    public ExternalParticleEmitterDto Particles { get; set; } = new();

    [JsonPropertyName("hitbox")]
    public ExternalSkillHitboxDto Hitbox { get; set; } = new();

    [JsonPropertyName("damage")]
    public ExternalDamageConfigDto Damage { get; set; } = new();

    [JsonPropertyName("audio")]
    public ExternalVfxAudioDto Audio { get; set; } = new();

    [JsonPropertyName("triggerCommands")]
    public List<ExternalVfxTriggerCommandDto> TriggerCommands { get; set; } = new();
}

public class ExternalVfxFrameConfig
{
    [JsonPropertyName("frameWidth")]
    public int FrameWidth { get; set; } = 64;

    [JsonPropertyName("frameHeight")]
    public int FrameHeight { get; set; } = 64;

    [JsonPropertyName("columns")]
    public int Columns { get; set; } = 4;

    [JsonPropertyName("rows")]
    public int Rows { get; set; } = 2;

    [JsonPropertyName("startFrame")]
    public int StartFrame { get; set; } = 0;

    [JsonPropertyName("endFrame")]
    public int EndFrame { get; set; } = 7;

    [JsonPropertyName("fps")]
    public float Fps { get; set; } = 14f;

    [JsonPropertyName("loop")]
    public bool Loop { get; set; } = false;

    [JsonPropertyName("blendMode")]
    public string BlendMode { get; set; } = "Additive"; // "Alpha" | "Additive"
}

public class ExternalParticleEmitterDto
{
    [JsonPropertyName("enabled")]
    public bool Enabled { get; set; } = true;

    [JsonPropertyName("burstCount")]
    public int BurstCount { get; set; } = 24;

    [JsonPropertyName("lifetimeSeconds")]
    public float LifetimeSeconds { get; set; } = 0.65f;

    [JsonPropertyName("speedMin")]
    public float SpeedMin { get; set; } = 60f;

    [JsonPropertyName("speedMax")]
    public float SpeedMax { get; set; } = 190f;

    [JsonPropertyName("sizeMin")]
    public float SizeMin { get; set; } = 3f;

    [JsonPropertyName("sizeMax")]
    public float SizeMax { get; set; } = 8f;

    [JsonPropertyName("spreadDegrees")]
    public float SpreadDegrees { get; set; } = 360f;

    [JsonPropertyName("gravityY")]
    public float GravityY { get; set; } = -20f;

    [JsonPropertyName("startColor")]
    public string StartColor { get; set; } = "#fb923c";

    [JsonPropertyName("endColor")]
    public string EndColor { get; set; } = "#ef4444";
}

public class ExternalSkillHitboxDto
{
    [JsonPropertyName("shape")]
    public string Shape { get; set; } = "Circle"; // "Circle" | "AABB"

    [JsonPropertyName("offsetX")]
    public float OffsetX { get; set; } = 0f;

    [JsonPropertyName("offsetY")]
    public float OffsetY { get; set; } = 0f;

    [JsonPropertyName("width")]
    public float Width { get; set; } = 72f;

    [JsonPropertyName("height")]
    public float Height { get; set; } = 72f;

    [JsonPropertyName("radius")]
    public float Radius { get; set; } = 48f;

    [JsonPropertyName("projectileSpeed")]
    public float ProjectileSpeed { get; set; } = 280f;

    [JsonPropertyName("rangePx")]
    public float RangePx { get; set; } = 320f;

    [JsonPropertyName("knockback")]
    public float Knockback { get; set; } = 120f;
}

public class ExternalDamageConfigDto
{
    [JsonPropertyName("baseDamage")]
    public int BaseDamage { get; set; } = 35;

    [JsonPropertyName("formula")]
    public string Formula { get; set; } = "a.mat * 2.8 - b.def * 1.1";

    [JsonPropertyName("critRateBonus")]
    public float CritRateBonus { get; set; } = 0.1f;

    [JsonPropertyName("hitDelaySeconds")]
    public float HitDelaySeconds { get; set; } = 0.08f;

    [JsonPropertyName("screenShakePower")]
    public float ScreenShakePower { get; set; } = 4f;

    [JsonPropertyName("flashColor")]
    public string FlashColor { get; set; } = "#f97316";
}

public class ExternalVfxAudioDto
{
    [JsonPropertyName("castSfxPath")]
    public string CastSfxPath { get; set; } = string.Empty;

    [JsonPropertyName("impactSfxPath")]
    public string ImpactSfxPath { get; set; } = string.Empty;

    [JsonPropertyName("volume")]
    public float Volume { get; set; } = 0.85f;
}

public class ExternalVfxTriggerCommandDto
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = "PlaySE";

    [JsonPropertyName("parameters")]
    public Dictionary<string, string> Parameters { get; set; } = new();
}
