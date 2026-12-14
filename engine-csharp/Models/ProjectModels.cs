using System.Text.Json;
using System.Text.Json.Serialization;

namespace MakerForge2D.Models;

public class ProjectConfig
{
    public int SchemaVersion { get; set; } = 2;
    public string Name { get; set; } = "Untitled 2D Project";
    public int BaseWidth { get; set; } = 800;
    public int BaseHeight { get; set; } = 544;
    public int TileSize { get; set; } = 32;
    public string StartMapId { get; set; } = "map_01";
    public Dictionary<string, bool> GlobalSwitches { get; set; } = new();
    public Dictionary<string, double> GlobalVars { get; set; } = new();
}

public class MapData
{
    public string Id { get; set; } = "map_01";
    public string Name { get; set; } = "Map 01";
    public int Width { get; set; } = 25;
    public int Height { get; set; } = 17;
    public int TileSize { get; set; } = 32;
    public string TilesetId { get; set; } = "tileset_forest";
    public string BackgroundColor { get; set; } = "#0f1624";
    public bool YSortEnabled { get; set; } = true;
    public string WeatherPresetId { get; set; } = string.Empty;
    public MapPhysicsConfig Physics { get; set; } = new();
    public MapCameraConfig Camera { get; set; } = new();
    public SceneAudioConfig Audio { get; set; } = new();
    public List<ParallaxLayerConfig> ParallaxLayers { get; set; } = new();
    public ForegroundFogConfig FogLayer { get; set; } = new();
    public MapLightingConfig Lighting { get; set; } = new();
    public List<TileLayerData> Layers { get; set; } = new();
    public List<EntityInstanceData> Entities { get; set; } = new();
}

public class PointLightConfig
{
    public bool Enabled { get; set; } = false;
    public string Color { get; set; } = "#fb923c";
    public float Radius { get; set; } = 135f;
    public float Intensity { get; set; } = 0.85f;
    public float FlickerSpeed { get; set; } = 6f;
    public float FlickerAmount { get; set; } = 0.08f;
    public float OffsetX { get; set; } = 0f;
    public float OffsetY { get; set; } = 0f;
}

public class ParallaxLayerConfig
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N")[..6];
    public string Name { get; set; } = "Distant Canopy";
    public bool Enabled { get; set; } = true;
    public string Style { get; set; } = "Forest"; // Stars | Clouds | Forest | Mountains | CavernMist
    public string ColorA { get; set; } = "#0f172a";
    public string ColorB { get; set; } = "#1e293b";
    public float ScrollX { get; set; } = 0.35f;
    public float ScrollY { get; set; } = 0.15f;
    public float AutoScrollX { get; set; } = 8f;
    public float AutoScrollY { get; set; } = 0f;
    public float Opacity { get; set; } = 0.65f;
    public float YOffset { get; set; } = 0f;
    public float HeightScale { get; set; } = 1f;
}

public class ForegroundFogConfig
{
    public bool Enabled { get; set; } = false;
    public string Style { get; set; } = "Sunbeams"; // Sunbeams | DriftingMist | CaveVignette | RainHaze
    public string Color { get; set; } = "#fef08a";
    public float Opacity { get; set; } = 0.22f;
    public float SpeedX { get; set; } = 14f;
    public float SpeedY { get; set; } = 4f;
    public float Scale { get; set; } = 1f;
}

public class MapLightingConfig
{
    public bool Enabled { get; set; } = false;
    public string AmbientColor { get; set; } = "#050914";
    public float AmbientAlpha { get; set; } = 0.62f;
    public float ShaderGlowMultiplier { get; set; } = 1.0f;
    public PointLightConfig PlayerLight { get; set; } = new()
    {
        Enabled = true,
        Color = "#fef08a",
        Radius = 150f,
        Intensity = 0.9f,
        FlickerSpeed = 5f,
        FlickerAmount = 0.06f
    };
}

public class SceneAudioConfig
{
    public bool AutoPlayBgm { get; set; } = true;
    public string BgmPath { get; set; } = "assets/audio/bgm/forest_theme.wav";
    public float BgmVolume { get; set; } = 0.75f;
    public float FadeInSeconds { get; set; } = 0.6f;
    public bool AutoPlayBgs { get; set; } = false;
    public string BgsPath { get; set; } = "assets/audio/bgs/forest_wind.wav";
    public float BgsVolume { get; set; } = 0.45f;
    public bool FadeOutBgmOnExit { get; set; } = true;
}

public class MapPhysicsConfig
{
    public string Mode { get; set; } = "TopDown2D"; // TopDown2D | SidePlatformer2D | BeltScroller25D | ArenaFighter2D
    public float GravityX { get; set; } = 0f;
    public float GravityY { get; set; } = 0f;
    public float AirDrag { get; set; } = 0.04f;
    public float ZLaneThickness { get; set; } = 28f;
    public float FloorY { get; set; } = 440f;
    public bool EnablePushboxes { get; set; } = false;
}

public class MapCameraConfig
{
    public string FollowTarget { get; set; } = "player";
    public bool ClampToMapBounds { get; set; } = true;
    public string AutoScrollMode { get; set; } = "none"; // none | horizontal | vertical | both
    public float AutoScrollSpeedX { get; set; } = 48f;
    public float AutoScrollSpeedY { get; set; } = 36f;
    public string ScrollLoopMode { get; set; } = "none"; // none | horizontal | vertical | both
    public bool ConstrainPlayerInAutoScroll { get; set; } = true;
    public bool DeadzoneEnabled { get; set; } = true;
    public float DeadzoneWidth { get; set; } = 96f;
    public float DeadzoneHeight { get; set; } = 64f;
    public bool SmoothingEnabled { get; set; } = true;
    public float SmoothingSpeed { get; set; } = 8f;
    public float LookAheadX { get; set; } = 0f;
    public float LookAheadY { get; set; } = 0f;
    public bool SnapToGridEnabled { get; set; } = false;
    public int SnapGridSize { get; set; } = 32;
    public bool PixelPerfect { get; set; } = true;
}

public class TileLayerData
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N")[..8];
    public string Name { get; set; } = "Ground";
    public string Type { get; set; } = "TileLayer";
    public bool Visible { get; set; } = true;
    public bool HasCollision { get; set; } = false;
    public bool AutoTileEnabled { get; set; } = true;
    public string RenderPass { get; set; } = "Ground"; // Ground | YSort | Overhead
    public float YSortOffset { get; set; } = 0f;
    public int[] Tiles { get; set; } = Array.Empty<int>();
}

public class EnemyWaypoint
{
    public float X { get; set; }
    public float Y { get; set; }
}

public class EnemyAiConfig
{
    public string Preset { get; set; } = "None"; // None | Patrol | Chase | RangedKite | BossPhase
    public bool Enabled { get; set; } = false;
    public string EnemyType { get; set; } = "Bruiser"; // Bruiser | Skirmisher | Sniper | Caster | Tank | Support | Boss
    public string Tactic { get; set; } = "Aggressive"; // Aggressive | Flank | Guard | HitAndRun | Ambush | PackHunter | ProtectAllies
    public float VisionRange { get; set; } = 160f;
    public float MoveSpeed { get; set; } = 80f;
    public float PatrolRadius { get; set; } = 96f;
    public float PatrolWaitSeconds { get; set; } = 1.2f;
    public List<EnemyWaypoint> Waypoints { get; set; } = new();
    public string ChaseMethod { get; set; } = "AStar"; // Direct | AStar
    public float KiteMinDistance { get; set; } = 100f;
    public float KiteMaxDistance { get; set; } = 190f;
    public float RangedAttackCooldown { get; set; } = 2.0f;
    public string ProjectilePrefab { get; set; } = "prefab_totem";
    public float ProjectileSpeed { get; set; } = 260f;
    public float BossPhaseThresholdHpPercent { get; set; } = 50f;
    public float BossPhase2SpeedMultiplier { get; set; } = 1.4f;
    public float BossPhase2AttackBuff { get; set; } = 1.5f;
    public string BossPhase2AuraColor { get; set; } = "#ef4444";
    public string? AttackClipId { get; set; }
    public string? Phase2ClipId { get; set; }
    public float MeleeRangePx { get; set; } = 44f;
    public float MeleeCooldown { get; set; } = 1.4f;
    public bool DodgeOnAttack { get; set; } = false;
    public float EvadeCooldown { get; set; } = 2.4f;
    public float RetreatLowHpPercent { get; set; } = 0f;
    public float CallForHelpRadius { get; set; } = 120f;
    public bool CounterOnHit { get; set; } = false;
    public float TelegraphSeconds { get; set; } = 0.25f;
    public List<SkillStatusApplication> OnHitStatusEffects { get; set; } = new();
}

public class LootDropEntry
{
    public string ItemId { get; set; } = string.Empty;
    public string ItemName { get; set; } = string.Empty;
    public float ChancePercent { get; set; } = 50f;
    public int MinQty { get; set; } = 1;
    public int MaxQty { get; set; } = 1;
}

public class LootDropTable
{
    public int GoldMin { get; set; } = 5;
    public int GoldMax { get; set; } = 25;
    public float GoldChancePercent { get; set; } = 100f;
    public List<LootDropEntry> Drops { get; set; } = new();
}

public class DialogueGraphNode
{
    public string Id { get; set; } = string.Empty;
    public string Type { get; set; } = "Dialogue";
    public string Title { get; set; } = string.Empty;
    public float X { get; set; }
    public float Y { get; set; }
    public string? Speaker { get; set; }
    public string? Text { get; set; }
    public float? TypewriterSpeed { get; set; }
    public string? Position { get; set; }
}

public class DialogueGraphEdge
{
    public string Id { get; set; } = string.Empty;
    public string FromNodeId { get; set; } = string.Empty;
    public string FromPortId { get; set; } = "out";
    public string ToNodeId { get; set; } = string.Empty;
    public string ToPortId { get; set; } = "in";
}

public class DialogueGraphData
{
    public List<DialogueGraphNode> Nodes { get; set; } = new();
    public List<DialogueGraphEdge> Edges { get; set; } = new();
    public string? StartNodeId { get; set; }
}

public class LocalizationEntry
{
    public string Key { get; set; } = string.Empty;
    public string Category { get; set; } = "dialogue";
    public string SourceText { get; set; } = string.Empty;
    public Dictionary<string, string> Translations { get; set; } = new();
}

public class LocalizationSupportedLocale
{
    public string Code { get; set; } = "vi";
    public string Name { get; set; } = "Tiếng Việt";
}

public class LocalizationData
{
    public string DefaultLocale { get; set; } = "vi";
    public string ActiveLocale { get; set; } = "vi";
    public List<LocalizationSupportedLocale> SupportedLocales { get; set; } = new()
    {
        new() { Code = "vi", Name = "Tiếng Việt" },
        new() { Code = "en", Name = "English" },
        new() { Code = "ja", Name = "日本語" }
    };
    public List<LocalizationEntry> Entries { get; set; } = new();
}

public class EntityInstanceData
{
    public string InstanceId { get; set; } = "ent_" + Guid.NewGuid().ToString("N")[..6];
    public string Name { get; set; } = "New Entity";
    public string PrefabId { get; set; } = "prefab_npc";
    public string? SpriteId { get; set; }
    public float X { get; set; }
    public float Y { get; set; }
    public int LayerOrder { get; set; } = 10;
    public float FootOffset { get; set; } = 0f;
    public PointLightConfig? PointLight { get; set; }
    public EnemyAiConfig? EnemyAi { get; set; }
    public LootDropTable? LootTable { get; set; }
    public List<string> Tags { get; set; } = new();
    public PhysicsBodyConfig PhysicsOverride { get; set; } = new();
    public string BehaviorId { get; set; } = string.Empty;
    public Dictionary<string, JsonElement> InitialLocalVars { get; set; } = new();
}

public class PhysicsBodyConfig
{
    public string ColliderType { get; set; } = "AABB";
    public float Width { get; set; } = 28f;
    public float Height { get; set; } = 28f;
    public float Radius { get; set; } = 14f;
    public float OffsetX { get; set; } = 2f;
    public float OffsetY { get; set; } = 2f;
    public float GravityScale { get; set; } = 0f;
    public bool IsSolid { get; set; } = true;
    public bool IsStatic { get; set; } = false;
    public float? JumpSpeed { get; set; }
    public float? CoyoteTime { get; set; }
    public float? JumpBuffer { get; set; }
    public int? MaxAirJumps { get; set; }
    public bool OneWayDropThrough { get; set; } = false;
    public float? ZLaneThickness { get; set; }
    public bool? GroundShadow { get; set; }
    public float? PushboxWidth { get; set; }
    public float? PushboxHeight { get; set; }
    public bool? Pushable { get; set; }
    public bool? AllowFlipFacing { get; set; }
    public bool? CanGuardBack { get; set; }
}

public class FsmTransition
{
    public string Id { get; set; } = string.Empty;
    public string ToStateId { get; set; } = string.Empty;
    public string Condition { get; set; } = "Always"; // Always | InputPressed | MotionCommand | OnGround | InAir | Moving | AnimFinished | HitstunActive | Guarding | HpBelowPercent | LocalVarCompare
    public string? Key { get; set; }
    public string? MotionCommand { get; set; }
    public string? VarKey { get; set; }
    public string? Operator { get; set; }
    public double? Value { get; set; }
    public int Priority { get; set; } = 0;
}

public class FsmStateNode
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = "State";
    public string Kind { get; set; } = "Custom"; // Idle | Move | Jump | Fall | Attack | Special | Guard | Hitstun | KO | Custom
    public string? ClipId { get; set; }
    public float MoveSpeedScale { get; set; } = 1f;
    public bool AllowMovement { get; set; } = true;
    public bool CanGuard { get; set; } = false;
    public bool GrantInvuln { get; set; } = false;
    public float? VzImpulse { get; set; }
    public float X { get; set; } = 60f;
    public float Y { get; set; } = 60f;
    public string? Color { get; set; }
    public List<FsmTransition> Transitions { get; set; } = new();
}

public class BehaviorStateMachine
{
    public bool Enabled { get; set; } = false;
    public string EntryStateId { get; set; } = string.Empty;
    public List<FsmStateNode> States { get; set; } = new();
}

public class BehaviorData
{
    public string BehaviorId { get; set; } = "behavior_default";
    public string Name { get; set; } = "Default Behavior";
    public List<BehaviorPage> Pages { get; set; } = new();
    public BehaviorStateMachine? StateMachine { get; set; }
}

public class BehaviorPage
{
    public int PageIndex { get; set; }
    public string Name { get; set; } = "Page 1";
    public List<PageCondition> Conditions { get; set; } = new();
    public List<EventTriggerBlock> Triggers { get; set; } = new();
}

public class PageCondition
{
    public string Scope { get; set; } = "GlobalSwitch"; // GlobalSwitch | GlobalVar | SelfSwitch | LocalVar
    public string Key { get; set; } = string.Empty;
    public string Operator { get; set; } = "Equals";
    public JsonElement Value { get; set; }
}

public class EventTriggerBlock
{
    public string TriggerType { get; set; } = "EveryFrame"; // OnCreate | EveryFrame | OnCollide | OnInteract
    public string FilterTag { get; set; } = string.Empty;
    public string ExecutionMode { get; set; } = "Immediate"; // Immediate | Coroutine
    public List<EventCommand> Commands { get; set; } = new();
    public DialogueGraphData? GraphData { get; set; }
}

public class CommonEventData
{
    public string Id { get; set; } = "ce_new";
    public string Name { get; set; } = "New Common Event";
    public string Trigger { get; set; } = "None"; // None | Autorun | Parallel
    public string SwitchKey { get; set; } = string.Empty;
    public List<EventCommand> Commands { get; set; } = new();
}

public class JsonScriptAsset
{
    public string ScriptId { get; set; } = "script_01";
    public string Name { get; set; } = "Cutscene Script";
    public string Description { get; set; } = string.Empty;
    public Dictionary<string, string> Parameters { get; set; } = new();
    public List<EventCommand> Commands { get; set; } = new();
}

// =========================================================================
// RPG MAKER MV COMPLETE EVENT COMMAND HIERARCHY ([JsonPolymorphic])
// =========================================================================
[JsonPolymorphic(TypeDiscriminatorPropertyName = "type")]
// 1. Message & UI
[JsonDerivedType(typeof(ShowTextCommand), "ShowText")]
[JsonDerivedType(typeof(ShowChoicesCommand), "ShowChoices")]
[JsonDerivedType(typeof(InputNumberCommand), "InputNumber")]
[JsonDerivedType(typeof(ShowScrollingTextCommand), "ShowScrollingText")]
// 2. Flow Control
[JsonDerivedType(typeof(IfConditionCommand), "IfCondition")]
[JsonDerivedType(typeof(LoopCommand), "Loop")]
[JsonDerivedType(typeof(BreakLoopCommand), "BreakLoop")]
[JsonDerivedType(typeof(WaitCommand), "Wait")]
[JsonDerivedType(typeof(LabelCommand), "Label")]
[JsonDerivedType(typeof(JumpToLabelCommand), "JumpToLabel")]
[JsonDerivedType(typeof(ExitEventProcessingCommand), "ExitEventProcessing")]
// 3. Game Progression & Data
[JsonDerivedType(typeof(ControlSwitchesCommand), "ControlSwitches")]
[JsonDerivedType(typeof(ControlSelfSwitchCommand), "ControlSelfSwitch")]
[JsonDerivedType(typeof(ControlVariablesCommand), "ControlVariables")]
[JsonDerivedType(typeof(ControlTimerCommand), "ControlTimer")]
[JsonDerivedType(typeof(SaveGameCommand), "SaveGame")]
[JsonDerivedType(typeof(LoadGameCommand), "LoadGame")]
[JsonDerivedType(typeof(ApplyStatusEffectCommand), "ApplyStatusEffect")]
[JsonDerivedType(typeof(CureStatusEffectCommand), "CureStatusEffect")]
[JsonDerivedType(typeof(OpenCraftingMenuCommand), "OpenCraftingMenu")]
[JsonDerivedType(typeof(CraftItemCommand), "CraftItem")]
[JsonDerivedType(typeof(GrantRandomEquipmentCommand), "GrantRandomEquipment")]
[JsonDerivedType(typeof(OpenEnchantMenuCommand), "OpenEnchantMenu")]
// 4. Movement & Physics
[JsonDerivedType(typeof(SetMoveRouteCommand), "SetMoveRoute")]
[JsonDerivedType(typeof(SetVelocityCommand), "SetVelocity")]
[JsonDerivedType(typeof(ApplyForceCommand), "ApplyForce")]
[JsonDerivedType(typeof(TransferPlayerCommand), "TransferPlayer")]
[JsonDerivedType(typeof(SpawnEntityCommand), "SpawnEntity")]
[JsonDerivedType(typeof(DestroyEntityCommand), "DestroyEntity")]
// 5. Audio & Visual
[JsonDerivedType(typeof(PlayBgmCommand), "PlayBGM")]
[JsonDerivedType(typeof(FadeOutBgmCommand), "FadeOutBGM")]
[JsonDerivedType(typeof(PlaySeCommand), "PlaySE")]
[JsonDerivedType(typeof(PlayParticleEffectCommand), "PlayParticleEffect")]
[JsonDerivedType(typeof(SetMapWeatherCommand), "SetMapWeather")]
[JsonDerivedType(typeof(ShowPictureCommand), "ShowPicture")]
[JsonDerivedType(typeof(MovePictureCommand), "MovePicture")]
[JsonDerivedType(typeof(ErasePictureCommand), "ErasePicture")]
[JsonDerivedType(typeof(TintScreenCommand), "TintScreen")]
[JsonDerivedType(typeof(FlashScreenCommand), "FlashScreen")]
[JsonDerivedType(typeof(ShakeScreenCommand), "ShakeScreen")]
[JsonDerivedType(typeof(PlayAnimationCommand), "PlayAnimation")]
// 6. Advanced & Modular Execution
[JsonDerivedType(typeof(CallCommonEventCommand), "CallCommonEvent")]
[JsonDerivedType(typeof(CallEntityEventCommand), "CallEntityEvent")]
[JsonDerivedType(typeof(CallJsonCommand), "CallJson")]
[JsonDerivedType(typeof(RunPluginCommand), "RunPluginCommand")]
[JsonDerivedType(typeof(RunCustomScriptCommand), "RunCustomScript")]
public abstract class EventCommand
{
    [JsonIgnore]
    public abstract string Summary { get; }
}

// --- 1. Message & UI ---
public class ShowTextCommand : EventCommand
{
    public string Speaker { get; set; } = "NPC";
    public string FaceId { get; set; } = string.Empty;
    public string Position { get; set; } = "Bottom"; // Top | Middle | Bottom
    public float TypewriterSpeed { get; set; } = 45f; // chars/sec
    public string Text { get; set; } = "Hello traveler!";
    public override string Summary => $"ShowText [{Speaker}/{Position}]: \"{Text}\"";
}

public class ChoiceBranch
{
    public string Label { get; set; } = "Choice";
    public List<EventCommand> Commands { get; set; } = new();
}

public class ShowChoicesCommand : EventCommand
{
    public string Prompt { get; set; } = "Choose an option:";
    public int CancelType { get; set; } = -1; // -1 Disallow, 0..N Branch index
    public List<ChoiceBranch> Branches { get; set; } = new()
    {
        new ChoiceBranch { Label = "Yes" },
        new ChoiceBranch { Label = "No" }
    };
    public override string Summary => $"ShowChoices ({string.Join(" / ", Branches.Select(b => b.Label))})";
}

public class InputNumberCommand : EventCommand
{
    public string VariableKey { get; set; } = "input_num";
    public int Digits { get; set; } = 4;
    public override string Summary => $"InputNumber -> Var[{VariableKey}] ({Digits} digits)";
}

public class ShowScrollingTextCommand : EventCommand
{
    public string Text { get; set; } = "A long time ago in a quiet forest...";
    public float ScrollSpeed { get; set; } = 42f; // px/sec
    public override string Summary => $"ShowScrollingText (speed={ScrollSpeed:0})";
}

// --- 2. Flow Control ---
public class IfConditionCommand : EventCommand
{
    public string SourceType { get; set; } = "Variable"; // Switch | SelfSwitch | Variable | KeyInput | Formula
    public string Key { get; set; } = "gold";
    public string Operator { get; set; } = "GreaterOrEqual"; // Equals | NotEquals | Greater | GreaterOrEqual | Less | LessOrEqual
    public string CompareValue { get; set; } = "0";
    public List<EventCommand> ThenCommands { get; set; } = new();
    public List<EventCommand> ElseCommands { get; set; } = new();
    public override string Summary => $"If ({SourceType}:{Key} {Operator} {CompareValue}) -> Then[{ThenCommands.Count}] Else[{ElseCommands.Count}]";
}

public class LoopCommand : EventCommand
{
    public int RepeatCount { get; set; } = 0; // 0 = infinite until BreakLoop
    public List<EventCommand> Commands { get; set; } = new();
    public override string Summary => RepeatCount > 0 ? $"Loop {RepeatCount}x ({Commands.Count} cmds)" : $"Loop Forever ({Commands.Count} cmds)";
}

public class BreakLoopCommand : EventCommand
{
    public override string Summary => "BreakLoop";
}

public class WaitCommand : EventCommand
{
    public float Seconds { get; set; } = 0.5f;
    public int Frames { get; set; } = 0;
    public override string Summary => Frames > 0 ? $"Wait {Frames} frames" : $"Wait {Seconds:0.##}s";
}

public class LabelCommand : EventCommand
{
    public string LabelName { get; set; } = "start";
    public override string Summary => $"Label ::{LabelName}::";
}

public class JumpToLabelCommand : EventCommand
{
    public string LabelName { get; set; } = "start";
    public override string Summary => $"JumpToLabel -> {LabelName}";
}

public class ExitEventProcessingCommand : EventCommand
{
    public override string Summary => "ExitEventProcessing";
}

// --- 3. Game Progression & Data ---
public class ControlSwitchesCommand : EventCommand
{
    public string SwitchKey { get; set; } = "switch_01";
    public string EndSwitchKey { get; set; } = string.Empty; // Optional range if numeric suffix
    public string Operation { get; set; } = "On"; // On | Off | Toggle
    public override string Summary => string.IsNullOrEmpty(EndSwitchKey)
        ? $"ControlSwitch [{SwitchKey}] = {Operation}"
        : $"ControlSwitch [{SwitchKey}..{EndSwitchKey}] = {Operation}";
}

public class ControlSelfSwitchCommand : EventCommand
{
    public string TargetInstanceId { get; set; } = "Self"; // Self or specific InstanceId
    public string Key { get; set; } = "A"; // A | B | C | D
    public bool Value { get; set; } = true;
    public override string Summary => $"SelfSwitch ({TargetInstanceId}).{Key} = {Value}";
}

public class ControlVariablesCommand : EventCommand
{
    public string VariableKey { get; set; } = "gold";
    public string Operation { get; set; } = "Add"; // Set | Add | Subtract | Multiply | Divide | Mod
    public string OperandType { get; set; } = "Constant"; // Constant | Variable | Random | Database | DeltaTime | Arg
    public string Value { get; set; } = "10";
    public int RandomMin { get; set; } = 1;
    public int RandomMax { get; set; } = 10;
    public string DatabaseTable { get; set; } = "Items";
    public string DatabaseRowId { get; set; } = "item_healing_herb";
    public string DatabaseField { get; set; } = "price";

    public override string Summary => OperandType switch
    {
        "Random" => $"Var [{VariableKey}] {Operation} Random({RandomMin}..{RandomMax})",
        "Database" => $"Var [{VariableKey}] {Operation} DB({DatabaseTable}.{DatabaseRowId}.{DatabaseField})",
        _ => $"Var [{VariableKey}] {Operation} {OperandType}({Value})"
    };
}

public class ControlTimerCommand : EventCommand
{
    public string Action { get; set; } = "Start"; // Start | Stop | Hide
    public float Seconds { get; set; } = 60f;
    public override string Summary => Action == "Start" ? $"ControlTimer Start ({Seconds:0}s)" : $"ControlTimer {Action}";
}

public class ApplyStatusEffectCommand : EventCommand
{
    public string TargetSelector { get; set; } = "Player"; // Player | Self | Other | <instanceId>
    public string StatusId { get; set; } = "status_poison";
    public float ChancePercent { get; set; } = 100f;
    public int? DurationTurns { get; set; }
    public int Stacks { get; set; } = 1;
    public override string Summary => $"ApplyStatus '{StatusId}' -> {TargetSelector} ({ChancePercent:0}%)";
}

public class CureStatusEffectCommand : EventCommand
{
    public string TargetSelector { get; set; } = "Player"; // Player | Self | Other | <instanceId>
    public string StatusId { get; set; } = "ALL"; // ALL or statusId
    public override string Summary => $"CureStatus '{StatusId}' -> {TargetSelector}";
}

public class OpenCraftingMenuCommand : EventCommand
{
    public string StationFilter { get; set; } = "All"; // All | Alchemy | Forge | Cooking | Arcane | Campfire
    public string Title { get; set; } = "Crafting Workshop";
    public override string Summary => $"OpenCraftingMenu ({StationFilter})";
}

public class CraftItemCommand : EventCommand
{
    public string RecipeId { get; set; } = "recipe_elixir_vitality";
    public int Count { get; set; } = 1;
    public override string Summary => $"CraftItem [{RecipeId}] x{Math.Max(1, Count)}";
}

public class GrantRandomEquipmentCommand : EventCommand
{
    public string TemplateId { get; set; } = "eq_tpl_mu_archangel";
    public string? RulesetOverride { get; set; }
    public int MinEnchant { get; set; } = 0;
    public int MaxEnchant { get; set; } = 4;
    public bool AutoEquip { get; set; } = false;
    public override string Summary => $"GrantRandomEquipment [{TemplateId}] (+{MinEnchant}..+{MaxEnchant})";
}

public class OpenEnchantMenuCommand : EventCommand
{
    public string Title { get; set; } = "Blacksmith Forge & Enchant";
    public override string Summary => $"OpenEnchantMenu ({Title})";
}

// --- 4. Movement & Physics ---
public class MoveRouteStep
{
    public string Action { get; set; } = "MoveRight"; // MoveLeft | MoveRight | MoveUp | MoveDown | MoveTowardPlayer | MoveRandom | Turn | Jump | SetSpeed | ThroughOn | ThroughOff | Wait
    public float Value { get; set; } = 32f;
}

public class SetMoveRouteCommand : EventCommand
{
    public string TargetInstanceId { get; set; } = "Self"; // Self | Player | <instanceId>
    public bool WaitForCompletion { get; set; } = true;
    public List<MoveRouteStep> Steps { get; set; } = new();
    public override string Summary => $"SetMoveRoute ({TargetInstanceId}, {Steps.Count} steps){(WaitForCompletion ? " [Wait]" : "")}";
}

public class SetVelocityCommand : EventCommand
{
    public string Target { get; set; } = "Self"; // Self | Other | Player
    public float Vx { get; set; }
    public float Vy { get; set; }
    public string Mode { get; set; } = "Override"; // Override | Impulse
    public override string Summary => $"SetVelocity ({Target}) -> ({Vx:0.#}, {Vy:0.#}) [{Mode}]";
}

public class ApplyForceCommand : EventCommand
{
    public string Target { get; set; } = "Self";
    public float ForceX { get; set; }
    public float ForceY { get; set; }
    public override string Summary => $"ApplyForce ({Target}) ({ForceX:0.#}, {ForceY:0.#})";
}

public class TransferPlayerCommand : EventCommand
{
    public string TargetMapId { get; set; } = "map_02";
    public float TargetX { get; set; } = 128f;
    public float TargetY { get; set; } = 256f;
    public bool UseFade { get; set; } = true;
    public override string Summary => $"TransferPlayer -> {TargetMapId} ({TargetX:0}, {TargetY:0})";
}

public class SpawnEntityCommand : EventCommand
{
    public string PrefabId { get; set; } = "prefab_fireball";
    public float SpawnOffsetX { get; set; }
    public float SpawnOffsetY { get; set; }
    public float InitialVelocityX { get; set; }
    public float InitialVelocityY { get; set; }
    public override string Summary => $"Spawn {PrefabId} (+{SpawnOffsetX:0},+{SpawnOffsetY:0}) v=({InitialVelocityX:0},{InitialVelocityY:0})";
}

public class DestroyEntityCommand : EventCommand
{
    public string TargetInstanceId { get; set; } = "Self"; // Self | Other | <instanceId>
    public override string Summary => $"DestroyEntity ({TargetInstanceId})";
}

// --- 5. Audio & Visual ---
public class PlayBgmCommand : EventCommand
{
    public string AudioId { get; set; } = "assets/audio/bgm/forest.ogg";
    public float Volume { get; set; } = 0.8f;
    public float Pitch { get; set; } = 1.0f;
    public override string Summary => $"PlayBGM '{AudioId}' (vol={Volume:0.##})";
}

public class FadeOutBgmCommand : EventCommand
{
    public float Duration { get; set; } = 1.5f;
    public override string Summary => $"FadeOutBGM ({Duration:0.##}s)";
}

public class PlaySeCommand : EventCommand
{
    public string AudioId { get; set; } = "assets/audio/sfx/chime.wav";
    public float Volume { get; set; } = 0.9f;
    public float Pitch { get; set; } = 1.0f;
    public override string Summary => $"PlaySE '{AudioId}' (vol={Volume:0.##})";
}

public class ShowPictureCommand : EventCommand
{
    public int PictureId { get; set; } = 1;
    public string ImagePath { get; set; } = "assets/pictures/portrait.png";
    public float X { get; set; } = 400f;
    public float Y { get; set; } = 260f;
    public float Opacity { get; set; } = 1.0f;
    public override string Summary => $"ShowPicture #{PictureId} '{ImagePath}' ({X:0},{Y:0})";
}

public class MovePictureCommand : EventCommand
{
    public int PictureId { get; set; } = 1;
    public float TargetX { get; set; } = 400f;
    public float TargetY { get; set; } = 220f;
    public float TargetOpacity { get; set; } = 1.0f;
    public float Duration { get; set; } = 0.5f;
    public bool WaitForCompletion { get; set; } = true;
    public override string Summary => $"MovePicture #{PictureId} -> ({TargetX:0},{TargetY:0}) in {Duration:0.##}s";
}

public class ErasePictureCommand : EventCommand
{
    public int PictureId { get; set; } = 1;
    public override string Summary => $"ErasePicture #{PictureId}";
}

public class TintScreenCommand : EventCommand
{
    public string Color { get; set; } = "#000000";
    public float Intensity { get; set; } = 0.4f;
    public float Duration { get; set; } = 0.5f;
    public bool WaitForCompletion { get; set; } = false;
    public string Preset { get; set; } = "Custom";
    public string BlendMode { get; set; } = "normal";
    public override string Summary
    {
        get
        {
            string tag = !string.IsNullOrEmpty(Preset) && Preset != "Custom" ? $"[{Preset}] " : string.Empty;
            if (Preset == "Clear" || Intensity <= 0.001f)
                return $"TintScreen {tag}(Clear in {Duration:0.##}s)";
            return $"TintScreen {tag}{Color} ({Intensity:0.##}) in {Duration:0.##}s";
        }
    }
}

public class FlashScreenCommand : EventCommand
{
    public string Color { get; set; } = "#ffffff";
    public float Duration { get; set; } = 0.25f;
    public bool WaitForCompletion { get; set; } = false;
    public override string Summary => $"FlashScreen {Color} ({Duration:0.##}s)";
}

public class ShakeScreenCommand : EventCommand
{
    public float Power { get; set; } = 5f;
    public float Speed { get; set; } = 20f;
    public float Duration { get; set; } = 0.35f;
    public bool WaitForCompletion { get; set; } = false;
    public override string Summary => $"ShakeScreen (power={Power:0.#}, {Duration:0.##}s)";
}

public class PlayAnimationCommand : EventCommand
{
    public string ClipId { get; set; } = "clip_totem_fire";
    public string TargetInstanceId { get; set; } = "Self";
    public bool WaitForCompletion { get; set; } = false;
    public string? PositionOverride { get; set; } // Head | Center | Feet | Screen
    public float? HueOverride { get; set; }
    public bool DealDamage { get; set; } = true;
    public override string Summary => $"PlayAnimation '{ClipId}' on {TargetInstanceId}";
}

public class PlayParticleEffectCommand : EventCommand
{
    public string PresetId { get; set; } = "fx_fire_torch";
    public string Target { get; set; } = "Player"; // Player | Self | Center | Screen
    public float OffsetX { get; set; } = 0f;
    public float OffsetY { get; set; } = 0f;
    public bool WaitForCompletion { get; set; } = false;
    public override string Summary => $"PlayParticleEffect '{PresetId}' @ {Target}";
}

public class SetMapWeatherCommand : EventCommand
{
    public string PresetId { get; set; } = string.Empty;
    public float Intensity { get; set; } = 1f;
    public override string Summary => string.IsNullOrEmpty(PresetId)
        ? "SetMapWeather (Clear)"
        : MathF.Abs(Intensity - 1f) > 0.05f
            ? $"SetMapWeather '{PresetId}' ({Intensity:0.#}x)"
            : $"SetMapWeather '{PresetId}'";
}

public class SaveGameCommand : EventCommand
{
    public string Mode { get; set; } = "OpenMenu"; // OpenMenu | Slot | QuickSave
    public int SlotIndex { get; set; } = 0;
    public bool ShowToast { get; set; } = true;
    public override string Summary => Mode == "OpenMenu"
        ? "SaveGame -> Open Save Menu"
        : $"SaveGame ({Mode} Slot {SlotIndex + 1})";
}

public class LoadGameCommand : EventCommand
{
    public string Mode { get; set; } = "OpenMenu"; // OpenMenu | Slot | QuickLoad
    public int SlotIndex { get; set; } = 0;
    public bool ShowToast { get; set; } = true;
    public override string Summary => Mode == "OpenMenu"
        ? "LoadGame -> Open Load Menu"
        : $"LoadGame ({Mode} Slot {SlotIndex + 1})";
}

// --- 6. Advanced & Modular Execution ---
public class CallCommonEventCommand : EventCommand
{
    public string CommonEventId { get; set; } = "ce_unlock_dash_reward";
    public override string Summary => $"CallCommonEvent -> [{CommonEventId}]";
}

public class CallEntityEventCommand : EventCommand
{
    public string TargetSelector { get; set; } = "ent_totem_01"; // InstanceId or Tag
    public string TriggerType { get; set; } = "OnInteract";
    public override string Summary => $"CallEntityEvent -> {TargetSelector}.{TriggerType}";
}

public class CallJsonCommand : EventCommand
{
    public string FilePath { get; set; } = "data/cutscenes/chest_reward.json";
    public Dictionary<string, string> Parameters { get; set; } = new();
    public override string Summary =>
        $"CallJson '{FilePath}' ({string.Join(", ", Parameters.Select(kv => $"${kv.Key}={kv.Value}"))})";
}

public class RunPluginCommand : EventCommand
{
    public string CommandId { get; set; } = "UnlockDash";
    public Dictionary<string, string> Parameters { get; set; } = new();
    public override string Summary =>
        $"[Plugin] {CommandId} ({string.Join(", ", Parameters.Select(kv => $"{kv.Key}={kv.Value}"))})";
}

public class RunCustomScriptCommand : EventCommand
{
    public string ScriptExpression { get; set; } = "self.vx = Math.Sin(time) * 120;";
    public override string Summary => $"Script: {ScriptExpression}";
}

// =========================================================================
// CUSTOM DATABASE, RESOURCES, TILESET & UI MODELS
// =========================================================================
public class CustomDatabaseData
{
    public int Version { get; set; } = 2;
    public List<DatabaseTable> Tables { get; set; } = new();
}

public class DatabaseTable
{
    public string TableId { get; set; } = "Items";
    public string DisplayName { get; set; } = "Items";
    public List<DatabaseFieldSchema> Schema { get; set; } = new();
    public List<DatabaseRow> Rows { get; set; } = new();
}

public class DatabaseFieldSchema
{
    public string FieldKey { get; set; } = "name";
    public string Label { get; set; } = "Name";
    public string Type { get; set; } = "String";
    public List<string> Options { get; set; } = new();
    public string ReferenceTable { get; set; } = string.Empty;
    public string ArrayElementType { get; set; } = "String";
    public string DefaultValue { get; set; } = string.Empty;
}

public class DatabaseRow
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N")[..8];
    public Dictionary<string, string> Values { get; set; } = new();
}

public class StatCurveValue
{
    public float BaseVal { get; set; } = 80f;
    public float Growth { get; set; } = 15f;
    public float Exponent { get; set; } = 1.2f;

    public float Evaluate(int level)
    {
        int lv = Math.Clamp(level, 1, 99);
        return BaseVal + Growth * MathF.Pow(lv - 1, Exponent);
    }
}

public class IconRefValue
{
    public string Sheet { get; set; } = "assets/icons/iconset.png";
    public int Index { get; set; } = 0;
}

public class TilesetMetaData
{
    public string Id { get; set; } = "tileset_forest";
    public string Name { get; set; } = "Forest & Ruins Tileset";
    public string ImagePath { get; set; } = "assets/tilesets/forest_tileset.png";
    public int TileWidth { get; set; } = 32;
    public int TileHeight { get; set; } = 32;
    public int Columns { get; set; } = 8;
    public int Rows { get; set; } = 4;
    public List<TilesetTileMeta> Tiles { get; set; } = new();
}

public class TilesetTileMeta
{
    public int TileId { get; set; }
    public string Name { get; set; } = "Tile";
    public bool Passable { get; set; } = true;
    public string TerrainTag { get; set; } = "Default";
    public int AutoTileGroup { get; set; } = 0;
    public int CollisionBitmask { get; set; } = 0;
    public bool Animated { get; set; } = false;
    public float AnimFps { get; set; } = 3f;
    public List<string> AnimColors { get; set; } = new();
}

public class SpriteMetaFile
{
    public string AssetId { get; set; } = "spr_hero_sheet";
    public string ImagePath { get; set; } = "assets/sprites/hero_sheet.png";
    public string AssetType { get; set; } = "SpriteSheet";
    public int FrameWidth { get; set; } = 32;
    public int FrameHeight { get; set; } = 32;
    public int Columns { get; set; } = 4;
    public int Rows { get; set; } = 2;
    public List<AnimationClipMeta> Clips { get; set; } = new();
}

public class FrameBoxRect
{
    public float X { get; set; }
    public float Y { get; set; }
    public float Width { get; set; } = 20f;
    public float Height { get; set; } = 20f;
}

public class AnimationLayerConfig
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N")[..6];
    public string Name { get; set; } = "Layer";
    public string Slot { get; set; } = "Body"; // Body | Upper | Lower | Weapon | Overlay
    public string ClipId { get; set; } = string.Empty;
    public bool Enabled { get; set; } = true;
    public float Opacity { get; set; } = 1.0f;
    public string BlendMode { get; set; } = "Normal"; // Normal | Additive | Multiply | Screen
    public float PlaybackSpeed { get; set; } = 1.0f;
    public bool SyncWithMain { get; set; } = true;
    public string? TintColor { get; set; }
    public float OffsetX { get; set; }
    public float OffsetY { get; set; }
}

public class TargetFilterConfig
{
    public List<string> Categories { get; set; } = new() { "Enemy" }; // Enemy | Player | Object
    public string SelectionMode { get; set; } = "AllInBounds"; // AllInBounds | Nearest | ByEntityId
    public string? TargetEntityId { get; set; }
    public int MaxTargets { get; set; } = 8;
    public float? RangePx { get; set; }
}

public class HitboxCueConfig
{
    public string CueId { get; set; } = "cue_1";
    public string Name { get; set; } = "Strike Cue";
    public string Shape { get; set; } = "AABB"; // AABB | Circle
    public float StartTime { get; set; } = 0.08f;
    public float Duration { get; set; } = 0.14f;
    public float X { get; set; } = 20f;
    public float Y { get; set; } = 4f;
    public float Width { get; set; } = 24f;
    public float Height { get; set; } = 22f;
    public float Radius { get; set; } = 22f;
    public int Damage { get; set; } = 24;
    public float Knockback { get; set; } = 190f;
    public float HitstopSeconds { get; set; } = 0.04f;
    public float HitstunSeconds { get; set; } = 0.22f;
    public float BlockstunSeconds { get; set; } = 0.14f;
    public int ChipDamage { get; set; } = 3;
    public float? ZDepthTolerance { get; set; }
    public float LaunchVz { get; set; } = 0f;
    public TargetFilterConfig TargetFilter { get; set; } = new();
    public string? SfxPath { get; set; }
    public string? ParticlePresetId { get; set; }
}

public class AnimationFrameEvent
{
    public int FrameIndex { get; set; }
    public FrameBoxRect? Hitbox { get; set; }
    public FrameBoxRect? Hurtbox { get; set; }
    public string? SfxPath { get; set; }
    public float SfxVolume { get; set; } = 0.85f;
    public string? ParticlePresetId { get; set; }
    public float ParticleOffsetX { get; set; }
    public float ParticleOffsetY { get; set; }
    public float DamageMultiplier { get; set; } = 1f;
}

public class AnimationVfxCueConfig
{
    public string CueId { get; set; } = "vfx_1";
    public string Name { get; set; } = "VFX Cue";
    public float StartTime { get; set; } = 0.08f;
    public float Duration { get; set; } = 0.14f;
    public string FlashScope { get; set; } = "None"; // None | Target | Screen | HideTarget
    public string FlashColor { get; set; } = "#ffffff";
    public float FlashIntensity { get; set; } = 0.75f;
    public float ShakePower { get; set; } = 0f;
    public float ShakeSpeed { get; set; } = 22f;
    public float ShakeDuration { get; set; } = 0f;
    public string? ParticlePresetId { get; set; }
    public float ParticleOffsetX { get; set; }
    public float ParticleOffsetY { get; set; }
    public string? SfxPath { get; set; }
    public float SfxVolume { get; set; } = 0.85f;
    public float SfxPitch { get; set; } = 1.0f;
    public bool HideTarget { get; set; } = false;
    public float? Hue { get; set; }
    public string? TintColor { get; set; }
}

public class AnimationClipMeta
{
    public string ClipId { get; set; } = "clip_idle";
    public string Name { get; set; } = "Idle";
    public string SpriteId { get; set; } = "spr_player";
    public string? SheetPath { get; set; }
    public int FrameWidth { get; set; } = 32;
    public int FrameHeight { get; set; } = 32;
    public int Columns { get; set; } = 4;
    public int Rows { get; set; } = 2;
    public int StartFrame { get; set; } = 0;
    public int EndFrame { get; set; } = 3;
    public float Fps { get; set; } = 6f;
    public bool Loop { get; set; } = true;
    public string MvPosition { get; set; } = "Center"; // Head | Center | Feet | Screen
    public float Hue { get; set; } = 0f;
    public string? TintColor { get; set; }
    public float TintIntensity { get; set; } = 0f;
    public bool HideTarget { get; set; } = false;
    public List<AnimationFrameEvent> FrameEvents { get; set; } = new();
    public List<AnimationLayerConfig> Layers { get; set; } = new();
    public List<HitboxCueConfig> HitboxCues { get; set; } = new();
    public List<AnimationVfxCueConfig> VfxCues { get; set; } = new();
}

public class SystemUiConfig
{
    public string GameTitle { get; set; } = "Forest Chronicles 2D";
    public string StartMapId { get; set; } = "map_01";
    public string WindowSkin { get; set; } = "DarkSlate";
    public string WindowBgColor { get; set; } = "#0f172a";
    public string WindowBorderColor { get; set; } = "#38bdf8";
    public int WindowOpacity { get; set; } = 92;
    public string TextColor { get; set; } = "#f8fafc";
    public string AccentColor { get; set; } = "#38bdf8";
    public bool ShowHudHp { get; set; } = true;
    public bool ShowHudGold { get; set; } = true;
    public int StartingHp { get; set; } = 100;
    public int StartingGold { get; set; } = 0;
    public int BgmVolume { get; set; } = 75;
    public int SfxVolume { get; set; } = 90;
    public HudConfig? Hud { get; set; }
}

public class TermTypeConfig
{
    public List<string> Elements { get; set; } = new() { "Physical", "Fire", "Ice", "Lightning" };
    public List<string> WeaponTypes { get; set; } = new() { "Sword", "Staff", "Bow", "Dagger" };
    public List<string> EntityTags { get; set; } = new() { "player", "enemy", "hazard", "interactable" };
    public string HpLabel { get; set; } = "HP";
    public string CurrencyUnit { get; set; } = "Gold";
    public string InteractPrompt { get; set; } = "Press Space or E to continue";
}

public class Sprite2DAsset
{
    public string Id { get; set; } = "spr_player";
    public string Name { get; set; } = "Hero Knight";
    public int Width { get; set; } = 16;
    public int Height { get; set; } = 16;
    public string Origin { get; set; } = "Center";
    public int Fps { get; set; } = 6;
}

public class StartButtonConfig
{
    public string Id { get; set; } = "new_game";
    public string Label { get; set; } = "New Game";
    public bool Enabled { get; set; } = true;
}

public class StartScreenConfig
{
    public bool Enabled { get; set; } = true;
    public string TitleText { get; set; } = "FOREST CHRONICLES 2D";
    public string SubtitleText { get; set; } = "An Action-RPG Built with MakerForge 2D";
    public string FooterText { get; set; } = "Press Enter or Click to Begin · v1.0";
    public string Layout { get; set; } = "Centered";
    public string BgTopColor { get; set; } = "#090f1f";
    public string BgBottomColor { get; set; } = "#172542";
    public string AccentColor { get; set; } = "#38bdf8";
    public string TitleColor { get; set; } = "#f8fafc";
    public bool ShowGridBackdrop { get; set; } = true;
    public string? BackgroundImageUrl { get; set; }
    public float BackdropOpacity { get; set; } = 0.75f;
    public int? EmblemIconIndex { get; set; }
    public List<StartButtonConfig> Buttons { get; set; } = new()
    {
        new() { Id = "new_game", Label = "New Game", Enabled = true },
        new() { Id = "continue", Label = "Load Game", Enabled = true },
        new() { Id = "setting", Label = "Settings", Enabled = true },
        new() { Id = "exit", Label = "Exit", Enabled = true }
    };
}

public class GameMenuTabConfig
{
    public string Id { get; set; } = "character";
    public string Label { get; set; } = "Character";
    public bool Enabled { get; set; } = true;
    public string Subtitle { get; set; } = "Party Roster & Equipment";
}

public class GameCharacterConfig
{
    public string Id { get; set; } = "char_aria";
    public string Name { get; set; } = "Aria";
    public string TitleClass { get; set; } = "Blade Dancer";
    public string RoleType { get; set; } = "Hero"; // Hero | Ally | Pet
    public string CombatClass { get; set; } = "Warrior"; // Warrior | Ranger | Mage | Healer | Assassin | Guardian | PetStriker | PetSupport | PetTank | PetMage
    public bool AiEnabled { get; set; } = true;
    public string AiTactic { get; set; } = "FollowAndAssist"; // FollowAndAssist | Aggressive | Defensive | ProtectLeader | SupportOnly
    public float PreferredRange { get; set; } = 48f;
    public float HealThresholdPercent { get; set; } = 55f;
    public float SkillCooldown { get; set; } = 1.4f;
    public int Level { get; set; } = 5;
    public int Exp { get; set; } = 0;
    public int NextLevelExp { get; set; } = 100;
    public int MaxHp { get; set; } = 120;
    public int Hp { get; set; } = 120;
    public int MaxMp { get; set; } = 45;
    public int Mp { get; set; } = 45;
    public int Atk { get; set; } = 28;
    public int Def { get; set; } = 16;
    public int Mat { get; set; } = 18;
    public int Spd { get; set; } = 24;
    public int Luk { get; set; } = 14;
    public string SpriteId { get; set; } = "spr_player";
    public string WeaponName { get; set; } = "Azure Sabre";
    public string ArmorName { get; set; } = "Ranger Cloak";
    public string AccessoryName { get; set; } = "None";
    public EquippedGearMap? EquippedGear { get; set; }
    public string Bio { get; set; } = "Guardian of the Elder Woods armed with wind-infused blade arts.";
}

public class PetCompanionConfig
{
    public string Id { get; set; } = "pet_1";
    public string Name { get; set; } = "Ember Fox";
    public string CombatClass { get; set; } = "PetStriker"; // PetStriker | PetSupport | PetTank | PetMage
    public string Tactic { get; set; } = "FollowAndAssist";
    public string SpriteId { get; set; } = "spr_slime";
    public int Level { get; set; } = 1;
    public int MaxHp { get; set; } = 80;
    public int Hp { get; set; } = 80;
    public int Atk { get; set; } = 18;
    public int Mat { get; set; } = 18;
    public int Spd { get; set; } = 24;
    public float SkillCooldown { get; set; } = 1.4f;
    public float PreferredRange { get; set; } = 44f;
    public float HealThresholdPercent { get; set; } = 60f;
    public bool AutoDeploy { get; set; } = true;
    public string Bio { get; set; } = string.Empty;
}

public class PartyAiConfig
{
    public bool DeployPartyCompanions { get; set; } = true;
    public int MaxActiveAllies { get; set; } = 3;
    public float FollowDistance { get; set; } = 54f;
}

public class StatusEffectConfig
{
    public string Id { get; set; } = "status_poison";
    public string Name { get; set; } = "Poison";
    public string Badge { get; set; } = "PSN";
    public string Category { get; set; } = "DoT"; // DoT | Control | Debuff | Buff
    public string Description { get; set; } = string.Empty;
    public string Color { get; set; } = "#a855f7";
    public int? IconIndex { get; set; }
    public int DurationTurns { get; set; } = 3;
    public float SecondsPerTurn { get; set; } = 1.5f;
    public string TickDamageFormula { get; set; } = "max(4, round((target.maxHp * 0.05 + caster.mat * 0.12) * stacks))";
    public float TickIntervalSeconds { get; set; } = 1.0f;
    public bool PreventsMovement { get; set; } = false;
    public bool PreventsAction { get; set; } = false;
    public bool BreaksOnDamage { get; set; } = false;
    public float MoveSpeedMultiplier { get; set; } = 1.0f;
    public float AttackMultiplier { get; set; } = 1.0f;
    public float DamageTakenMultiplier { get; set; } = 1.0f;
    public int MaxStacks { get; set; } = 3;
    public string StackPolicy { get; set; } = "Refresh"; // Refresh | Stack | Extend | Ignore
}

public class SkillStatusApplication
{
    public string StatusId { get; set; } = "status_poison";
    public float ChancePercent { get; set; } = 100f;
    public int? DurationTurns { get; set; }
    public int Stacks { get; set; } = 1;
}

public class ActiveStatusInstance
{
    public string StatusId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Badge { get; set; } = "STS";
    public string Category { get; set; } = "DoT";
    public string Color { get; set; } = "#a855f7";
    public int RemainingTurns { get; set; }
    public float SecondsPerTurn { get; set; } = 1.5f;
    public float RemainingSeconds { get; set; }
    public float TickTimer { get; set; }
    public float TickIntervalSeconds { get; set; }
    public int Stacks { get; set; } = 1;
    public float CasterAtk { get; set; } = 12f;
    public float CasterMat { get; set; } = 10f;
    public int CasterLv { get; set; } = 1;
    public bool PreventsMovement { get; set; }
    public bool PreventsAction { get; set; }
    public bool BreaksOnDamage { get; set; }
    public float MoveSpeedMultiplier { get; set; } = 1.0f;
    public float AttackMultiplier { get; set; } = 1.0f;
    public float DamageTakenMultiplier { get; set; } = 1.0f;
    public string TickDamageFormula { get; set; } = "0";
}

public class GameItemEntry
{
    public string Id { get; set; } = "item_healing_herb";
    public string Name { get; set; } = "Healing Herb";
    public string Category { get; set; } = "Consumable";
    public int Quantity { get; set; } = 3;
    public int HealHp { get; set; } = 40;
    public int HealMp { get; set; } = 0;
    public int Price { get; set; } = 35;
    public int? IconIndex { get; set; }
    public string Description { get; set; } = "Restores 40 HP with crisp forest essence.";
    public List<string> CureStatusIds { get; set; } = new();
    public List<SkillStatusApplication> ApplyStatusEffects { get; set; } = new();
    public EquipmentInstanceData? EquipmentData { get; set; }
}

public class EquipmentAttrRange
{
    public string Stat { get; set; } = "atk";
    public float Min { get; set; } = 1f;
    public float Max { get; set; } = 5f;
}

public class EquipmentAffixPoolEntry
{
    public string Id { get; set; } = "affix_crit_chance";
    public string Label { get; set; } = "Deadly Precision";
    public string Category { get; set; } = "Crit"; // Stat | Crit | Status | Effect
    public int Weight { get; set; } = 25;
    public string? Stat { get; set; }
    public float Min { get; set; } = 1f;
    public float Max { get; set; } = 5f;
    public string? StatusId { get; set; }
    public float? StatusChanceMin { get; set; }
    public float? StatusChanceMax { get; set; }
    public string? EffectTag { get; set; }
    public string? Description { get; set; }
}

public class EquipmentEnchantRule
{
    public int MaxEnchant { get; set; } = 15;
    public int SafeLimit { get; set; } = 6;
    public string CurveType { get; set; } = "Exponential"; // Linear | Exponential | StepBreak
    public float GrowthPercentPerLevel { get; set; } = 11f;
    public int BaseSuccessRate { get; set; } = 95;
    public int SuccessDecayPerLevel { get; set; } = 6;
    public string FailPenalty { get; set; } = "Downgrade1"; // None | Downgrade1 | ResetSafe | Destroy
    public int BaseGoldCost { get; set; } = 120;
    public float CostGrowthMultiplier { get; set; } = 1.35f;
    public float ProtectionCostMultiplier { get; set; } = 2.0f;
    public bool AllowBlessedJump { get; set; } = true;
}

public class EquipmentTemplateConfig
{
    public string Id { get; set; } = "eq_tpl_mu_archangel";
    public string Name { get; set; } = "Archangel Rune Blade";
    public string Slot { get; set; } = "Weapon"; // Weapon | Armor | Accessory
    public string Ruleset { get; set; } = "MU"; // MU | Lineage | DNF | Custom
    public string Rarity { get; set; } = "Excellent"; // Common | Rare | Excellent | Heroic | Mythic
    public string GradeLabel { get; set; } = "Excellent";
    public int GradePercentMin { get; set; } = 85;
    public int GradePercentMax { get; set; } = 115;
    public string? Description { get; set; }
    public List<EquipmentAttrRange> AttrRanges { get; set; } = new();
    public int AffixMinCount { get; set; } = 1;
    public int AffixMaxCount { get; set; } = 3;
    public List<EquipmentAffixPoolEntry> AffixPool { get; set; } = new();
    public EquipmentEnchantRule EnchantRule { get; set; } = new();
}

public class EquipmentRolledAffix
{
    public string Id { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string Category { get; set; } = "Stat";
    public string? Stat { get; set; }
    public float BaseValue { get; set; }
    public string? StatusId { get; set; }
    public float? StatusBaseChance { get; set; }
    public string? EffectTag { get; set; }
    public string? Description { get; set; }
}

public class EquipmentInstanceData
{
    public string InstanceId { get; set; } = string.Empty;
    public string TemplateId { get; set; } = string.Empty;
    public string BaseName { get; set; } = string.Empty;
    public string Slot { get; set; } = "Weapon";
    public string Ruleset { get; set; } = "MU";
    public string Rarity { get; set; } = "Rare";
    public int GradePercent { get; set; } = 100;
    public int EnchantLevel { get; set; } = 0;
    public Dictionary<string, float> RolledStats { get; set; } = new();
    public List<EquipmentRolledAffix> Affixes { get; set; } = new();
    public EquipmentEnchantRule EnchantRule { get; set; } = new();
}

public class EquippedGearMap
{
    public EquipmentInstanceData? Weapon { get; set; }
    public EquipmentInstanceData? Armor { get; set; }
    public EquipmentInstanceData? Accessory { get; set; }
}

public class CraftingIngredient
{
    public string ItemId { get; set; } = string.Empty;
    public int Quantity { get; set; } = 1;
}

public class CraftingRecipeConfig
{
    public string Id { get; set; } = "recipe_custom";
    public string Name { get; set; } = "Custom Recipe";
    public string Category { get; set; } = "Alchemy"; // Consumable | Weapon | Armor | Material | Alchemy | Forge | KeyItem
    public string Station { get; set; } = "Alchemy"; // All | Alchemy | Forge | Cooking | Arcane | Campfire
    public string Description { get; set; } = string.Empty;
    public string ResultItemId { get; set; } = "item_healing_herb";
    public int ResultQuantity { get; set; } = 1;
    public int GoldCost { get; set; } = 0;
    public int SuccessRatePercent { get; set; } = 100;
    public bool UnlockedByDefault { get; set; } = true;
    public List<CraftingIngredient> Ingredients { get; set; } = new();
}

public class SkillTagScalingConfig
{
    public int SkillLevel { get; set; } = 1;
    public double BaseDamage { get; set; } = 18;
    public double DamageEffectiveness { get; set; } = 1.0;
    public double DamagePerLevel { get; set; } = 6;
    public double CritChanceBonus { get; set; }
    public double CritMultiplierBonus { get; set; }
    public float AoeRadius { get; set; }
    public int ProjectileCount { get; set; }
    public float ProjectileSpeed { get; set; } = 340f;
    public int PierceCount { get; set; }
    public int ChainCount { get; set; }
    public float DotDps { get; set; }
    public float DotDuration { get; set; } = 3.5f;
    public float LeechPercent { get; set; }
    public float DashDistance { get; set; }
    public bool UseCustomFormula { get; set; }
}

public class CombatFormulaConfig
{
    public string PhysicalDamageFormula { get; set; } = "max(1, (a.atk * 1.45 + skill.base) * skill.eff - b.def * 0.5)";
    public string SpellDamageFormula { get; set; } = "max(1, (a.mat * 1.65 + skill.base) * skill.eff - b.def * 0.25)";
    public string HealFormula { get; set; } = "max(10, a.mat * 1.5 + skill.base + a.lv * 3)";
    public string CritChanceFormula { get; set; } = "clamp(5 + a.luk * 0.45 + a.spd * 0.15 + skill.critBonus, 0, 95)";
    public string CritMultiplierFormula { get; set; } = "1.5 + a.luk * 0.008 + skill.critMultBonus";
    public string AccuracyFormula { get; set; } = "clamp(92 + (a.spd - b.spd) * 0.4, 35, 100)";
    public string ExpToNextLevelFormula { get; set; } = "round(100 * pow(lv, 1.45))";
    public string HpGrowthFormula { get; set; } = "round(base + (lv - 1) * (14 + lv * 0.8))";
    public string MpGrowthFormula { get; set; } = "round(base + (lv - 1) * (6 + lv * 0.35))";
    public string StatGrowthFormula { get; set; } = "round(base + (lv - 1) * 3.2)";
    public string SkillGrowthFormula { get; set; } = "round(skill.base * (1 + (skill.lv - 1) * 0.18))";
    public string DropRateFormula { get; set; } = "clamp(baseChance * (1 + a.luk * 0.015 + dropBonus) * rarityMult, 0, 100)";
    public string GoldDropFormula { get; set; } = "round(baseGold * (1 + a.lv * 0.05 + a.luk * 0.01) * rarityMult)";
}

public class GameSkillEntry
{
    public string Id { get; set; } = "skill_fireball";
    public string Name { get; set; } = "Ignite Bolt";
    public string SkillType { get; set; } = "Active Magic";
    public string Element { get; set; } = "Fire";
    public int MpCost { get; set; } = 12;
    public float Cooldown { get; set; } = 1.5f;
    public string Formula { get; set; } = "a.mat * 2.2 - b.def";
    public string Description { get; set; } = "Launches a blazing orb that scorches foes on impact.";
    public int? IconIndex { get; set; }
    public string? ClipId { get; set; }
    public TargetFilterConfig? TargetFilter { get; set; }
    public List<string> Tags { get; set; } = new();
    public SkillTagScalingConfig? TagScaling { get; set; }
    public List<SkillStatusApplication> StatusEffects { get; set; } = new();
}

public class ComboStepConfig
{
    public int StepIndex { get; set; }
    public string SkillId { get; set; } = string.Empty;
    public string? ClipId { get; set; }
    public float InputWindowStart { get; set; } = 0.12f;
    public float InputWindowEnd { get; set; } = 0.72f;
    public List<string> AllowedNextSkillIds { get; set; } = new();
    public float DamageMultiplier { get; set; } = 1f;
    public bool IsFinisher { get; set; }
}

public class ComboChainConfig
{
    public string Id { get; set; } = "combo_blade_tempest";
    public string Name { get; set; } = "Blade Tempest Combo";
    public string TriggerInput { get; set; } = "KeyJ";
    public bool AutoResetOnTimeout { get; set; } = true;
    public float FinisherCooldown { get; set; } = 0.65f;
    public List<ComboStepConfig> Steps { get; set; } = new();
}

public class GameQuestEntry
{
    public string Id { get; set; } = "quest_ruins";
    public string Title { get; set; } = "Whispers of the Ancient Chest";
    public string Giver { get; set; } = "Village Elder";
    public string Status { get; set; } = "Active";
    public int RewardGold { get; set; } = 250;
    public List<string> Objectives { get; set; } = new()
    {
        "Explore Forest Clearing",
        "Inspect the Ancient Chest in the clearing",
        "Survive the Trap Totem volley"
    };
    public List<bool>? ObjectiveProgress { get; set; }
    public string Description { get; set; } = "Uncover the relic sealed inside the eastern ruins and claim your reward.";
}

public class StatusDisplayConfig
{
    public bool ShowEquipment { get; set; } = true;
    public bool ShowElementalRates { get; set; } = true;
    public bool ShowPlaytime { get; set; } = true;
    public Dictionary<string, int> Resistances { get; set; } = new()
    {
        ["Physical"] = 100,
        ["Fire"] = 85,
        ["Ice"] = 110,
        ["Lightning"] = 95
    };
}

public class GameSaveSlotConfig
{
    public int MaxSlots { get; set; } = 4;
    public bool AllowAutoSave { get; set; } = true;
    public bool ShowLocationPreview { get; set; } = true;
    public bool ShowPlaytime { get; set; } = true;
}

public class GameSettingsMenuConfig
{
    public bool AllowBgmSlider { get; set; } = true;
    public bool AllowSfxSlider { get; set; } = true;
    public bool AllowTextSpeed { get; set; } = true;
    public bool AllowHudToggle { get; set; } = true;
    public bool AllowReturnToTitle { get; set; } = true;
    public string DefaultTextSpeed { get; set; } = "Normal";
}

public class GameSystemConfig
{
    public string MenuKey { get; set; } = "M";
    public string MenuLayout { get; set; } = "SideLeft";
    public string MenuBgColor { get; set; } = "#0f172a";
    public string MenuBorderColor { get; set; } = "#334155";
    public string MenuAccentColor { get; set; } = "#38bdf8";
    public StartScreenConfig StartScreen { get; set; } = new();
    public List<GameMenuTabConfig> MenuSections { get; set; } = CreateDefaultMenuSections();
    public List<GameCharacterConfig> Characters { get; set; } = new()
    {
        new(),
        new()
        {
            Id = "char_kael",
            Name = "Kael",
            TitleClass = "Arcane Scholar",
            Level = 4,
            MaxHp = 95,
            Hp = 95,
            MaxMp = 80,
            Mp = 80,
            Atk = 14,
            Def = 12,
            Mat = 34,
            Spd = 19,
            Luk = 16,
            SpriteId = "spr_slime",
            WeaponName = "Runic Oak Staff",
            ArmorName = "Starweave Robe",
            Bio = "Researcher of forgotten totem sigils and fire elemental spells."
        }
    };
    public List<GameItemEntry> StartingItems { get; set; } = new()
    {
        new(),
        new()
        {
            Id = "item_mana_tonic",
            Name = "Mana Tonic",
            Category = "Consumable",
            Quantity = 2,
            HealHp = 0,
            HealMp = 25,
            Price = 45,
            Description = "Replenishes 25 MP for rapid skill casting."
        },
        new()
        {
            Id = "item_sun_key",
            Name = "Sanctum Key",
            Category = "KeyItem",
            Quantity = 1,
            HealHp = 0,
            HealMp = 0,
            Price = 0,
            Description = "Opens the sealed stone gate in the northern ruins."
        }
    };
    public List<GameSkillEntry> Skills { get; set; } = new()
    {
        new(),
        new()
        {
            Id = "skill_mend",
            Name = "Forest Mend",
            SkillType = "Recovery",
            Element = "Physical",
            MpCost = 10,
            Cooldown = 2.0f,
            Formula = "a.mat * 1.6 + 35",
            Description = "Channels soothing vitality to restore ally HP."
        },
        new()
        {
            Id = "skill_dash_slash",
            Name = "Gale Dash",
            SkillType = "Movement Art",
            Element = "Lightning",
            MpCost = 6,
            Cooldown = 0.8f,
            Formula = "a.atk * 1.4 + a.spd",
            Description = "Lunge forward in a flash while slicing nearby targets."
        }
    };
    public List<GameQuestEntry> Quests { get; set; } = new()
    {
        new(),
        new()
        {
            Id = "quest_slimes",
            Title = "Clear the Northern Glade",
            Giver = "Captain Rowan",
            Status = "Completed",
            RewardGold = 120,
            Objectives = new() { "Defeat 3 wandering slimes", "Report back to Rowan" },
            Description = "Secured the safe passage along the main merchant road."
        }
    };
    public StatusDisplayConfig StatusDisplay { get; set; } = new();
    public GameSaveSlotConfig SaveConfig { get; set; } = new();
    public GameSettingsMenuConfig SettingsConfig { get; set; } = new();
    public HudConfig Hud { get; set; } = new();
    public List<ComboChainConfig> Combos { get; set; } = new();
    public List<PetCompanionConfig> Pets { get; set; } = new();
    public PartyAiConfig PartyAiConfig { get; set; } = new();
    public CombatFormulaConfig Formulas { get; set; } = new();
    public List<StatusEffectConfig> StatusEffects { get; set; } = CreateBuiltinStatusEffects();
    public List<CraftingRecipeConfig> CraftingRecipes { get; set; } = CreateBuiltinCraftingRecipes();
    public List<EquipmentTemplateConfig> EquipmentTemplates { get; set; } = CreateBuiltinEquipmentTemplates();

    public static EquipmentEnchantRule CreateEnchantRulePreset(string ruleset, string slot = "Weapon") => ruleset switch
    {
        "Lineage" => new EquipmentEnchantRule
        {
            MaxEnchant = 12,
            SafeLimit = slot == "Armor" ? 4 : 6,
            CurveType = "Linear",
            GrowthPercentPerLevel = 9f,
            BaseSuccessRate = 100,
            SuccessDecayPerLevel = 12,
            FailPenalty = "Destroy",
            BaseGoldCost = 200,
            CostGrowthMultiplier = 1.45f,
            ProtectionCostMultiplier = 2.4f,
            AllowBlessedJump = true
        },
        "DNF" => new EquipmentEnchantRule
        {
            MaxEnchant = 15,
            SafeLimit = 4,
            CurveType = "StepBreak",
            GrowthPercentPerLevel = 10f,
            BaseSuccessRate = 95,
            SuccessDecayPerLevel = 7,
            FailPenalty = "ResetSafe",
            BaseGoldCost = 180,
            CostGrowthMultiplier = 1.38f,
            ProtectionCostMultiplier = 2.2f,
            AllowBlessedJump = false
        },
        _ => new EquipmentEnchantRule
        {
            MaxEnchant = 15,
            SafeLimit = 6,
            CurveType = "Exponential",
            GrowthPercentPerLevel = 11f,
            BaseSuccessRate = 95,
            SuccessDecayPerLevel = 6,
            FailPenalty = "Downgrade1",
            BaseGoldCost = 120,
            CostGrowthMultiplier = 1.35f,
            ProtectionCostMultiplier = 2.0f,
            AllowBlessedJump = true
        }
    };

    public static List<EquipmentTemplateConfig> CreateBuiltinEquipmentTemplates() => new()
    {
        new()
        {
            Id = "eq_tpl_mu_archangel",
            Name = "Archangel Rune Blade",
            Slot = "Weapon",
            Ruleset = "MU",
            Rarity = "Excellent",
            GradeLabel = "Excellent",
            GradePercentMin = 92,
            GradePercentMax = 118,
            Description = "MU-style glowing blade: rolls Excellent Atk/Crit/LifeSteal & scales exponentially to +15.",
            AttrRanges = new()
            {
                new() { Stat = "atk", Min = 14, Max = 26 },
                new() { Stat = "mat", Min = 6, Max = 14 },
                new() { Stat = "critChance", Min = 4, Max = 12 },
                new() { Stat = "critDamage", Min = 15, Max = 40 },
                new() { Stat = "lifeSteal", Min = 2, Max = 6 }
            },
            AffixMinCount = 2,
            AffixMaxCount = 3,
            AffixPool = new()
            {
                new() { Id = "aff_ex_crit", Label = "Excellent Crit +%", Category = "Crit", Weight = 35, Stat = "critChance", Min = 4, Max = 10 },
                new() { Id = "aff_ex_leech", Label = "Life After Hunt", Category = "Effect", Weight = 25, Stat = "lifeSteal", Min = 3, Max = 7, EffectTag = "ManaLifeHunt" },
                new() { Id = "aff_burn", Label = "Scorching Edge (Burn)", Category = "Status", Weight = 25, StatusId = "status_burn", StatusChanceMin = 15, StatusChanceMax = 35 },
                new() { Id = "aff_stun", Label = "Shock Impact (Stun)", Category = "Status", Weight = 18, StatusId = "status_stun", StatusChanceMin = 10, StatusChanceMax = 24 }
            },
            EnchantRule = CreateEnchantRulePreset("MU", "Weapon")
        },
        new()
        {
            Id = "eq_tpl_lin_katana",
            Name = "Demonbane Katana",
            Slot = "Weapon",
            Ruleset = "Lineage",
            Rarity = "Heroic",
            GradeLabel = "Blessed",
            GradePercentMin = 96,
            GradePercentMax = 114,
            Description = "Lineage-style safe +6 blade; supports Blessed +1~+2 jumps & high-risk over-enchant.",
            AttrRanges = new()
            {
                new() { Stat = "atk", Min = 16, Max = 24 },
                new() { Stat = "accuracy", Min = 5, Max = 12 },
                new() { Stat = "critChance", Min = 6, Max = 14 },
                new() { Stat = "spd", Min = 3, Max = 8 }
            },
            AffixMinCount = 1,
            AffixMaxCount = 3,
            AffixPool = new()
            {
                new() { Id = "aff_lin_poison", Label = "Venom Coated (Poison)", Category = "Status", Weight = 26, StatusId = "status_poison", StatusChanceMin = 18, StatusChanceMax = 38 },
                new() { Id = "aff_lin_critdmg", Label = "Fatal Strike %", Category = "Crit", Weight = 30, Stat = "critDamage", Min = 20, Max = 45 },
                new() { Id = "aff_lin_pierce", Label = "Armor Piercing", Category = "Effect", Weight = 22, Stat = "atk", Min = 5, Max = 11, EffectTag = "ArmorPierce" }
            },
            EnchantRule = CreateEnchantRulePreset("Lineage", "Weapon")
        },
        new()
        {
            Id = "eq_tpl_lin_plate",
            Name = "Mithril Dragon Mail",
            Slot = "Armor",
            Ruleset = "Lineage",
            Rarity = "Rare",
            GradeLabel = "Safe +4 Armor",
            GradePercentMin = 90,
            GradePercentMax = 115,
            Description = "Lineage-inspired heavy armor with Safe Limit +4, Defense/DR & Evasion rolls.",
            AttrRanges = new()
            {
                new() { Stat = "def", Min = 12, Max = 22 },
                new() { Stat = "maxHp", Min = 35, Max = 80 },
                new() { Stat = "damageReduction", Min = 4, Max = 10 },
                new() { Stat = "evasion", Min = 3, Max = 8 }
            },
            AffixMinCount = 1,
            AffixMaxCount = 2,
            AffixPool = new()
            {
                new() { Id = "aff_arm_dr", Label = "Iron Fortitude", Category = "Stat", Weight = 30, Stat = "damageReduction", Min = 3, Max = 8 },
                new() { Id = "aff_arm_eva", Label = "Phantom Step", Category = "Stat", Weight = 25, Stat = "evasion", Min = 4, Max = 10 },
                new() { Id = "aff_arm_hp", Label = "Vitality Plating", Category = "Stat", Weight = 28, Stat = "maxHp", Min = 25, Max = 60 }
            },
            EnchantRule = CreateEnchantRulePreset("Lineage", "Armor")
        },
        new()
        {
            Id = "eq_tpl_dnf_ring",
            Name = "Bloodjade Sacred Ring",
            Slot = "Accessory",
            Ruleset = "DNF",
            Rarity = "Mythic",
            GradeLabel = "Superior 95%",
            GradePercentMin = 80,
            GradePercentMax = 120,
            Description = "DNF-style accessory with Grade %, StepBreak spikes at +7/+10/+13 & Frost/Crit affixes.",
            AttrRanges = new()
            {
                new() { Stat = "atk", Min = 6, Max = 14 },
                new() { Stat = "mat", Min = 8, Max = 16 },
                new() { Stat = "critChance", Min = 5, Max = 15 },
                new() { Stat = "critDamage", Min = 15, Max = 35 },
                new() { Stat = "luk", Min = 4, Max = 12 }
            },
            AffixMinCount = 2,
            AffixMaxCount = 3,
            AffixPool = new()
            {
                new() { Id = "aff_dnf_freeze", Label = "Glacial Sigil (Freeze)", Category = "Status", Weight = 26, StatusId = "status_freeze", StatusChanceMin = 12, StatusChanceMax = 28 },
                new() { Id = "aff_dnf_crit", Label = "Overdrive Crit", Category = "Crit", Weight = 32, Stat = "critChance", Min = 5, Max = 12 },
                new() { Id = "aff_dnf_leech", Label = "Bloodjade Siphon", Category = "Effect", Weight = 24, Stat = "lifeSteal", Min = 2, Max = 6, EffectTag = "ManaLifeHunt" }
            },
            EnchantRule = CreateEnchantRulePreset("DNF", "Accessory")
        }
    };

    public static List<CraftingRecipeConfig> CreateBuiltinCraftingRecipes() => new()
    {
        new()
        {
            Id = "recipe_elixir_vitality",
            Name = "Brew Vitality Elixir",
            Category = "Alchemy",
            Station = "Alchemy",
            Description = "Distills Healing Herbs with Slime Gel into a potent restorative elixir.",
            ResultItemId = "item_elixir_vitality",
            ResultQuantity = 1,
            GoldCost = 10,
            SuccessRatePercent = 100,
            UnlockedByDefault = true,
            Ingredients = new()
            {
                new() { ItemId = "item_healing_herb", Quantity = 2 },
                new() { ItemId = "item_slime_gel", Quantity = 1 }
            }
        },
        new()
        {
            Id = "recipe_antidote_brew",
            Name = "Distill Antidote Vial",
            Category = "Alchemy",
            Station = "Alchemy",
            Description = "Refines forest herbs and mana tonic into a poison-clearing brew.",
            ResultItemId = "item_antidote",
            ResultQuantity = 2,
            GoldCost = 5,
            SuccessRatePercent = 100,
            UnlockedByDefault = true,
            Ingredients = new()
            {
                new() { ItemId = "item_healing_herb", Quantity = 1 },
                new() { ItemId = "item_mana_tonic", Quantity = 1 }
            }
        },
        new()
        {
            Id = "recipe_ember_blade",
            Name = "Forge Emberlong Blade",
            Category = "Forge",
            Station = "Forge",
            Description = "Infuses a standard Iron Blade with an Ember Core in the smithy forge.",
            ResultItemId = "item_ember_blade",
            ResultQuantity = 1,
            GoldCost = 50,
            SuccessRatePercent = 95,
            UnlockedByDefault = true,
            Ingredients = new()
            {
                new() { ItemId = "item_iron_blade", Quantity = 1 },
                new() { ItemId = "item_ember_core", Quantity = 2 }
            }
        }
    };

    public static List<StatusEffectConfig> CreateBuiltinStatusEffects() => new()
    {
        new()
        {
            Id = "status_poison",
            Name = "Poison",
            Badge = "PSN",
            Category = "DoT",
            Description = "Inflicts stacking toxic damage over time every 1.0s and weakens physical vigor.",
            Color = "#a855f7",
            IconIndex = 2,
            DurationTurns = 4,
            SecondsPerTurn = 1.5f,
            TickDamageFormula = "max(4, round((target.maxHp * 0.05 + caster.mat * 0.12) * stacks))",
            TickIntervalSeconds = 1.0f,
            PreventsMovement = false,
            PreventsAction = false,
            BreaksOnDamage = false,
            MoveSpeedMultiplier = 0.9f,
            AttackMultiplier = 0.9f,
            DamageTakenMultiplier = 1.05f,
            MaxStacks = 3,
            StackPolicy = "Stack"
        },
        new()
        {
            Id = "status_stun",
            Name = "Stun",
            Badge = "STN",
            Category = "Control",
            Description = "Completely locks movement and attacks for the duration of the shock.",
            Color = "#facc15",
            IconIndex = 46,
            DurationTurns = 2,
            SecondsPerTurn = 1.0f,
            TickDamageFormula = "0",
            TickIntervalSeconds = 0f,
            PreventsMovement = true,
            PreventsAction = true,
            BreaksOnDamage = false,
            MoveSpeedMultiplier = 0f,
            AttackMultiplier = 0f,
            DamageTakenMultiplier = 1.15f,
            MaxStacks = 1,
            StackPolicy = "Refresh"
        },
        new()
        {
            Id = "status_burn",
            Name = "Burn",
            Badge = "BRN",
            Category = "DoT",
            Description = "Scorches the target for heavy fire damage ticks and reduces attack power.",
            Color = "#f97316",
            IconIndex = 44,
            DurationTurns = 3,
            SecondsPerTurn = 1.5f,
            TickDamageFormula = "max(6, round((caster.mat * 0.35 + target.maxHp * 0.04) * stacks))",
            TickIntervalSeconds = 0.9f,
            PreventsMovement = false,
            PreventsAction = false,
            BreaksOnDamage = false,
            MoveSpeedMultiplier = 1.0f,
            AttackMultiplier = 0.85f,
            DamageTakenMultiplier = 1.1f,
            MaxStacks = 2,
            StackPolicy = "Stack"
        },
        new()
        {
            Id = "status_freeze",
            Name = "Freeze",
            Badge = "FRZ",
            Category = "Control",
            Description = "Encases the target in solid ice, preventing movement and actions while increasing shatter damage taken.",
            Color = "#38bdf8",
            IconIndex = 17,
            DurationTurns = 2,
            SecondsPerTurn = 1.25f,
            TickDamageFormula = "max(3, round(caster.mat * 0.15))",
            TickIntervalSeconds = 1.25f,
            PreventsMovement = true,
            PreventsAction = true,
            BreaksOnDamage = false,
            MoveSpeedMultiplier = 0f,
            AttackMultiplier = 0f,
            DamageTakenMultiplier = 1.25f,
            MaxStacks = 1,
            StackPolicy = "Refresh"
        }
    };

    public static List<GameMenuTabConfig> CreateDefaultMenuSections() => new()
    {
        new() { Id = "character", Label = "Character", Enabled = true, Subtitle = "Party Roster & Equipment" },
        new() { Id = "equipment", Label = "Equipment", Enabled = true, Subtitle = "Equip Gear, RNG Affixes & +15 Enchant" },
        new() { Id = "item", Label = "Item", Enabled = true, Subtitle = "Consumables, Gear & Key Items" },
        new() { Id = "crafting", Label = "Crafting", Enabled = true, Subtitle = "Combine materials & forge new items" },
        new() { Id = "skill", Label = "Skill", Enabled = true, Subtitle = "Combat Arts & Spells" },
        new() { Id = "quest", Label = "Quest", Enabled = true, Subtitle = "Active & Completed Quests" },
        new() { Id = "status", Label = "Status", Enabled = true, Subtitle = "Parameters & Resistances" },
        new() { Id = "save", Label = "Save", Enabled = true, Subtitle = "Write Progress to Slot" },
        new() { Id = "load", Label = "Load", Enabled = true, Subtitle = "Resume Saved Slot" },
        new() { Id = "setting", Label = "Setting", Enabled = true, Subtitle = "Audio, Text Speed & System" }
    };
}

public class HudWidgetLayout
{
    public string Id { get; set; } = "hpBar";
    public string Label { get; set; } = "HP Bar";
    public bool Visible { get; set; } = true;
    public int X { get; set; } = 88;
    public int Y { get; set; } = 20;
    public int Width { get; set; } = 200;
    public int Height { get; set; } = 22;
    public string BgColor { get; set; } = "#0f172a";
    public string FillColor { get; set; } = "#10b981";
    public string BorderColor { get; set; } = "#334155";
    public string TextColor { get; set; } = "#f8fafc";
    public string StyleVariant { get; set; } = "Beveled";
    public bool ShowText { get; set; } = true;
}

public class HudSkillSlotConfig
{
    public int SlotIndex { get; set; }
    public string SkillId { get; set; } = "skill_fireball";
    public string Label { get; set; } = "Bolt";
    public string HotkeyCode { get; set; } = "Digit1";
    public string HotkeyLabel { get; set; } = "1";
    public string AccentColor { get; set; } = "#f97316";
    public string IconSymbol { get; set; } = "*";
}

public class HotkeyBindingEntry
{
    public string ActionId { get; set; } = "interact";
    public string Label { get; set; } = "Interact";
    public string KeyCode { get; set; } = "KeyE";
    public string KeyLabel { get; set; } = "E";
    public string Description { get; set; } = string.Empty;
}

public class HudConfig
{
    public bool Enabled { get; set; } = true;
    public string PresetName { get; set; } = "ActionRPG";
    public bool SnapToGrid { get; set; } = true;
    public int GridSize { get; set; } = 8;
    public int Opacity { get; set; } = 94;
    public bool ShowSkillCooldowns { get; set; } = true;
    public bool ShowSkillMpCost { get; set; } = true;
    public bool ShowHotkeyBadges { get; set; } = true;
    public int SkillSlotSize { get; set; } = 48;
    public int SkillSlotGap { get; set; } = 8;
    public Dictionary<string, HudWidgetLayout> Widgets { get; set; } = new()
    {
        ["avatar"] = new() { Id = "avatar", Label = "Hero Avatar", X = 16, Y = 16, Width = 64, Height = 64, FillColor = "#38bdf8", BorderColor = "#38bdf8", StyleVariant = "RoundedSquare" },
        ["hpBar"] = new() { Id = "hpBar", Label = "HP Bar", X = 88, Y = 20, Width = 200, Height = 22, FillColor = "#10b981", StyleVariant = "Beveled" },
        ["mpBar"] = new() { Id = "mpBar", Label = "MP Bar", X = 88, Y = 48, Width = 168, Height = 18, FillColor = "#3b82f6", StyleVariant = "Beveled" },
        ["goldBadge"] = new() { Id = "goldBadge", Label = "Gold & Map Info", X = 560, Y = 16, Width = 140, Height = 36, FillColor = "#f59e0b", TextColor = "#fbbf24", StyleVariant = "Flat" },
        ["skillBar"] = new() { Id = "skillBar", Label = "Skill Slots Bar", X = 16, Y = 472, Width = 220, Height = 56, FillColor = "#38bdf8", StyleVariant = "Horizontal" },
        ["quickMenuBtn"] = new() { Id = "quickMenuBtn", Label = "Menu Button", X = 708, Y = 16, Width = 76, Height = 36, FillColor = "#3b82f6", StyleVariant = "RoundedSquare" }
    };
    public List<HudSkillSlotConfig> SkillSlots { get; set; } = new()
    {
        new() { SlotIndex = 0, SkillId = "skill_fireball", Label = "Bolt", HotkeyCode = "Digit1", HotkeyLabel = "1", AccentColor = "#f97316", IconSymbol = "*" },
        new() { SlotIndex = 1, SkillId = "skill_mend", Label = "Mend", HotkeyCode = "Digit2", HotkeyLabel = "2", AccentColor = "#10b981", IconSymbol = "+" },
        new() { SlotIndex = 2, SkillId = "skill_dash_slash", Label = "Dash", HotkeyCode = "Digit3", HotkeyLabel = "3", AccentColor = "#38bdf8", IconSymbol = ">" }
    };
    public List<HotkeyBindingEntry> Hotkeys { get; set; } = new()
    {
        new() { ActionId = "interact", Label = "Interact / Confirm", KeyCode = "KeyE", KeyLabel = "E", Description = "Talk to NPCs and open chests" },
        new() { ActionId = "dash", Label = "Dash Ability", KeyCode = "ShiftLeft", KeyLabel = "Shift", Description = "Trigger directional dash" },
        new() { ActionId = "open_menu", Label = "Pause / System Menu", KeyCode = "KeyM", KeyLabel = "M", Description = "Open in-game pause menu" },
        new() { ActionId = "open_inventory", Label = "Open Bag (Items)", KeyCode = "KeyI", KeyLabel = "I", Description = "Jump to Item menu" },
        new() { ActionId = "open_skills", Label = "Open Skill Book", KeyCode = "KeyK", KeyLabel = "K", Description = "Jump to Skill menu" },
        new() { ActionId = "open_quests", Label = "Open Quest Log", KeyCode = "KeyJ", KeyLabel = "J", Description = "Jump to Quest menu" },
        new() { ActionId = "quick_save", Label = "Quick Save (Slot 1)", KeyCode = "F5", KeyLabel = "F5", Description = "Save to Slot 1" },
        new() { ActionId = "quick_load", Label = "Quick Load (Slot 1)", KeyCode = "F9", KeyLabel = "F9", Description = "Load from Slot 1" }
    };
}

public class SaveWorldStateGroup
{
    public string MapId { get; set; } = "map_01";
    public string MapName { get; set; } = "Starting Map";
    public float PlayerX { get; set; }
    public float PlayerY { get; set; }
    public float FacingX { get; set; } = 1f;
    public float FacingY { get; set; }
    public Dictionary<string, double> GlobalVars { get; set; } = new();
}

public class SaveEntitySpawnRecord
{
    public string InstanceId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string PrefabId { get; set; } = string.Empty;
    public string? SpriteId { get; set; }
    public float X { get; set; }
    public float Y { get; set; }
    public float Vx { get; set; }
    public float Vy { get; set; }
    public float Width { get; set; } = 16f;
    public float Height { get; set; } = 16f;
    public float OffsetX { get; set; }
    public float OffsetY { get; set; }
    public float FootOffset { get; set; }
    public bool IsSolid { get; set; }
    public bool IsStatic { get; set; }
    public bool Through { get; set; }
    public List<string> Tags { get; set; } = new();
    public string BehaviorId { get; set; } = string.Empty;
    public Dictionary<string, bool> SelfSwitches { get; set; } = new();
    public Dictionary<string, double> LocalNumbers { get; set; } = new();
    public Dictionary<string, string> LocalStrings { get; set; } = new();
    public PointLightConfig? PointLight { get; set; }
    public EnemyAiConfig? EnemyAi { get; set; }
    public LootDropTable? LootTable { get; set; }
}

public class SaveEntityStateRecord
{
    public string InstanceId { get; set; } = string.Empty;
    public float X { get; set; }
    public float Y { get; set; }
    public float Vx { get; set; }
    public float Vy { get; set; }
    public bool Through { get; set; }
    public bool AiPhase2Active { get; set; }
    public Dictionary<string, bool> SelfSwitches { get; set; } = new();
    public Dictionary<string, double> LocalNumbers { get; set; } = new();
    public Dictionary<string, string> LocalStrings { get; set; } = new();
}

public class SaveEntityStateGroup
{
    public List<SaveEntitySpawnRecord> SpawnedEntities { get; set; } = new();
    public List<string> DestroyedEntityIds { get; set; } = new();
    public List<SaveEntityStateRecord> EntityStates { get; set; } = new();
}

public class SaveCharacterSnapshot
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string TitleClass { get; set; } = string.Empty;
    public int Level { get; set; } = 1;
    public int Exp { get; set; }
    public int NextLevelExp { get; set; } = 100;
    public int Hp { get; set; }
    public int MaxHp { get; set; }
    public int Mp { get; set; }
    public int MaxMp { get; set; }
    public int Atk { get; set; }
    public int Def { get; set; }
    public int Mat { get; set; }
    public int Spd { get; set; }
    public int Luk { get; set; }
    public string WeaponName { get; set; } = string.Empty;
    public string ArmorName { get; set; } = string.Empty;
    public string AccessoryName { get; set; } = "None";
    public EquippedGearMap? EquippedGear { get; set; }
    public string SpriteId { get; set; } = "spr_player";
    public string Bio { get; set; } = string.Empty;
}

public class SaveCharacterStateGroup
{
    public List<string> PartyOrder { get; set; } = new();
    public List<SaveCharacterSnapshot> Characters { get; set; } = new();
}

public class SaveEquippedGear
{
    public string WeaponName { get; set; } = string.Empty;
    public string ArmorName { get; set; } = string.Empty;
    public string AccessoryName { get; set; } = "None";
    public EquippedGearMap? EquippedGear { get; set; }
}

public class SaveInventoryStateGroup
{
    public List<GameItemEntry> Items { get; set; } = new();
    public int Gold { get; set; }
    public Dictionary<string, SaveEquippedGear> EquippedByCharacter { get; set; } = new();
    public List<string> UnlockedRecipeIds { get; set; } = new();
}

public class SaveQuestStateGroup
{
    public List<GameQuestEntry> Quests { get; set; } = new();
}

public class SaveEventStateGroup
{
    public Dictionary<string, bool> GlobalSwitches { get; set; } = new();
    public Dictionary<string, Dictionary<string, bool>> SelfSwitches { get; set; } = new();
}

public class SavePluginStateGroup
{
    public Dictionary<string, string> PluginData { get; set; } = new();
}

public class SaveCheckpointRecord
{
    public string MapId { get; set; } = string.Empty;
    public float X { get; set; }
    public float Y { get; set; }
}

public class SavePlayStateGroup
{
    public int PlaySeconds { get; set; }
    public bool TimerVisible { get; set; }
    public float TimerSeconds { get; set; }
    public bool TimerRunning { get; set; }
    public Dictionary<string, float> SkillCooldowns { get; set; } = new();
    public SaveCheckpointRecord? Checkpoint { get; set; }
    public string WeatherOverrideId { get; set; } = string.Empty;
}

public class RuntimeSaveSlot
{
    public int SchemaVersion { get; set; } = 2;
    public int SlotIndex { get; set; }
    public string SavedAt { get; set; } = string.Empty;
    public string MapId { get; set; } = "map_01";
    public string MapName { get; set; } = "Starting Map";
    public float PlayerX { get; set; }
    public float PlayerY { get; set; }
    public int Hp { get; set; }
    public int Mp { get; set; }
    public int Gold { get; set; }
    public int Level { get; set; } = 1;
    public int PlaySeconds { get; set; }
    public List<GameItemEntry> Inventory { get; set; } = new();
    public List<GameQuestEntry> Quests { get; set; } = new();
    public Dictionary<string, bool> GlobalSwitches { get; set; } = new();
    public Dictionary<string, double> GlobalVars { get; set; } = new();
    public Dictionary<string, Dictionary<string, bool>> SelfSwitches { get; set; } = new();
    public Dictionary<string, string> PluginData { get; set; } = new();

    // 8-Group Save Data Contract v2
    public SaveWorldStateGroup? WorldState { get; set; }
    public SaveEntityStateGroup? EntityState { get; set; }
    public SaveCharacterStateGroup? CharacterState { get; set; }
    public SaveInventoryStateGroup? InventoryState { get; set; }
    public SaveQuestStateGroup? QuestState { get; set; }
    public SaveEventStateGroup? EventState { get; set; }
    public SavePluginStateGroup? PluginState { get; set; }
    public SavePlayStateGroup? PlayState { get; set; }
}

// =========================================================================
// PARTICLE SYSTEM MODELS (data/particles.json)
// =========================================================================
public class ParticleScreenShake
{
    public bool Enabled { get; set; }
    public float Power { get; set; } = 6f;
    public float Speed { get; set; } = 24f;
    public float Duration { get; set; } = 0.35f;
}

public class ParticleScreenTint
{
    public bool Enabled { get; set; }
    public string Color { get; set; } = "#0f172a";
    public float Intensity { get; set; } = 0.35f;
    public float Duration { get; set; } = 1.2f;
}

public class ParticleScreenFlash
{
    public bool Enabled { get; set; }
    public string Color { get; set; } = "#ffffff";
    public float Intensity { get; set; } = 0.7f;
    public float Duration { get; set; } = 0.25f;
}

public class ParticleTransferEffect
{
    public string Style { get; set; } = "none"; // none | fade_black | fade_white | iris_vortex | pixel_wipe | portal_flash
    public float Duration { get; set; } = 0.5f;
    public string Color { get; set; } = "#000000";
}

public class ParticlePresetConfig
{
    public string Id { get; set; } = "fx_custom";
    public string Name { get; set; } = "Custom Effect";
    public string Category { get; set; } = "custom"; // fire | magic | shake | tint | transfer | weather | custom
    public string Description { get; set; } = string.Empty;
    public string EmitterMode { get; set; } = "point"; // point | ring | area_fullscreen | directional_cone
    public float EmissionRate { get; set; } = 24f;
    public int BurstCount { get; set; } = 16;
    public bool Loop { get; set; } = false;
    public float Duration { get; set; } = 1.0f;
    public int MaxParticles { get; set; } = 120;
    public float SpawnRadius { get; set; } = 8f;
    public float LifetimeMin { get; set; } = 0.4f;
    public float LifetimeMax { get; set; } = 0.9f;
    public float SpeedMin { get; set; } = 20f;
    public float SpeedMax { get; set; } = 90f;
    public float AngleMin { get; set; } = 0f;
    public float AngleMax { get; set; } = 360f;
    public float GravityX { get; set; } = 0f;
    public float GravityY { get; set; } = 0f;
    public float Drag { get; set; } = 0.1f;
    public float Turbulence { get; set; } = 12f;
    public float RotationSpeed { get; set; } = 0f;
    public string Shape { get; set; } = "circle"; // circle | spark | ring | diamond | line | snowflake | leaf
    public string BlendMode { get; set; } = "lighter"; // normal | lighter
    public float SizeStart { get; set; } = 8f;
    public float SizeEnd { get; set; } = 2f;
    public float AlphaStart { get; set; } = 0.9f;
    public float AlphaEnd { get; set; } = 0f;
    public string ColorStart { get; set; } = "#ffffff";
    public string ColorMid { get; set; } = "#fb923c";
    public string ColorEnd { get; set; } = "#ef4444";
    public string? SfxPath { get; set; }
    public bool EmitLight { get; set; } = false;
    public string LightColor { get; set; } = "#fb923c";
    public float LightRadius { get; set; } = 90f;
    public float LightIntensity { get; set; } = 0.7f;
    public ParticleScreenShake ScreenShake { get; set; } = new();
    public ParticleScreenTint ScreenTint { get; set; } = new();
    public ParticleScreenFlash ScreenFlash { get; set; } = new();
    public ParticleTransferEffect TransferEffect { get; set; } = new();
}

public class ParticleSystemState
{
    public List<ParticlePresetConfig> Presets { get; set; } = new();
    public string ActiveWeatherPresetId { get; set; } = string.Empty;
    public string TransferPresetId { get; set; } = "fx_transfer_portal";

    public static ParticleSystemState CreateDefault() => new()
    {
        ActiveWeatherPresetId = string.Empty,
        TransferPresetId = "fx_transfer_portal",
        Presets = new List<ParticlePresetConfig>
        {
            new()
            {
                Id = "fx_fire_torch",
                Name = "Torch Blaze",
                Category = "fire",
                Description = "Rising ember flames with warm additive glow.",
                EmitterMode = "directional_cone",
                EmissionRate = 38f,
                BurstCount = 22,
                Loop = true,
                Duration = 1.2f,
                MaxParticles = 140,
                SpawnRadius = 7f,
                LifetimeMin = 0.45f,
                LifetimeMax = 0.95f,
                SpeedMin = 28f,
                SpeedMax = 88f,
                AngleMin = 246f,
                AngleMax = 294f,
                GravityY = -42f,
                Drag = 0.3f,
                Turbulence = 26f,
                Shape = "circle",
                BlendMode = "lighter",
                SizeStart = 11f,
                SizeEnd = 2.5f,
                AlphaStart = 0.92f,
                AlphaEnd = 0f,
                ColorStart = "#fef08a",
                ColorMid = "#f97316",
                ColorEnd = "#dc2626",
                SfxPath = "assets/audio/sfx/fire_cast.wav"
            },
            new()
            {
                Id = "fx_arcane_nova",
                Name = "Arcane Spell Nova",
                Category = "magic",
                Description = "Radial violet-cyan shockwave burst for spells.",
                EmitterMode = "ring",
                EmissionRate = 0f,
                BurstCount = 46,
                Loop = false,
                Duration = 0.9f,
                MaxParticles = 120,
                SpawnRadius = 18f,
                LifetimeMin = 0.4f,
                LifetimeMax = 0.85f,
                SpeedMin = 70f,
                SpeedMax = 190f,
                AngleMin = 0f,
                AngleMax = 360f,
                Drag = 1.4f,
                Turbulence = 18f,
                RotationSpeed = 140f,
                Shape = "diamond",
                BlendMode = "lighter",
                SizeStart = 10f,
                SizeEnd = 2f,
                AlphaStart = 1f,
                AlphaEnd = 0f,
                ColorStart = "#e0f2fe",
                ColorMid = "#38bdf8",
                ColorEnd = "#a855f7",
                SfxPath = "assets/audio/sfx/chime.wav",
                ScreenFlash = new ParticleScreenFlash { Enabled = true, Color = "#38bdf8", Intensity = 0.35f, Duration = 0.2f }
            },
            new()
            {
                Id = "fx_transfer_portal",
                Name = "Map Transfer Iris",
                Category = "transfer",
                Description = "Iris vortex transition with portal sparks.",
                EmitterMode = "ring",
                BurstCount = 34,
                Duration = 0.6f,
                MaxParticles = 90,
                SpawnRadius = 24f,
                LifetimeMin = 0.35f,
                LifetimeMax = 0.7f,
                SpeedMin = 40f,
                SpeedMax = 140f,
                Shape = "spark",
                BlendMode = "lighter",
                SizeStart = 8f,
                SizeEnd = 1.5f,
                ColorStart = "#bae6fd",
                ColorMid = "#38bdf8",
                ColorEnd = "#6366f1",
                TransferEffect = new ParticleTransferEffect { Style = "iris_vortex", Duration = 0.55f, Color = "#020617" }
            },
            new()
            {
                Id = "fx_weather_wind",
                Name = "Wind",
                Category = "weather",
                Description = "Sweeping horizontal wind gusts with drifting leaves across the viewport.",
                EmitterMode = "area_fullscreen",
                EmissionRate = 56f,
                Loop = true,
                Duration = 2.5f,
                MaxParticles = 200,
                LifetimeMin = 1.1f,
                LifetimeMax = 2.1f,
                SpeedMin = 240f,
                SpeedMax = 430f,
                AngleMin = 6f,
                AngleMax = 22f,
                GravityX = 45f,
                GravityY = 18f,
                Drag = 0.01f,
                Turbulence = 52f,
                RotationSpeed = 3.4f,
                Shape = "line",
                BlendMode = "normal",
                SizeStart = 16f,
                SizeEnd = 8f,
                AlphaStart = 0.68f,
                AlphaEnd = 0.1f,
                ColorStart = "#e2e8f0",
                ColorMid = "#cbd5e1",
                ColorEnd = "#94a3b8"
            },
            new()
            {
                Id = "fx_weather_storm",
                Name = "Storm",
                Category = "weather",
                Description = "Heavy gale-driven downpour with dark storm tint and periodic lightning flashes.",
                EmitterMode = "area_fullscreen",
                EmissionRate = 210f,
                Loop = true,
                Duration = 2.0f,
                MaxParticles = 420,
                LifetimeMin = 0.45f,
                LifetimeMax = 0.78f,
                SpeedMin = 520f,
                SpeedMax = 720f,
                AngleMin = 106f,
                AngleMax = 118f,
                GravityX = -85f,
                GravityY = 220f,
                Turbulence = 18f,
                Shape = "line",
                BlendMode = "normal",
                SizeStart = 18f,
                SizeEnd = 15f,
                AlphaStart = 0.78f,
                AlphaEnd = 0.22f,
                ColorStart = "#e0f2fe",
                ColorMid = "#7dd3fc",
                ColorEnd = "#1d4ed8",
                ScreenTint = new ParticleScreenTint { Enabled = true, Color = "#09152b", Intensity = 0.34f, Duration = 1.0f }
            },
            new()
            {
                Id = "fx_weather_rain",
                Name = "Rain",
                Category = "weather",
                Description = "Diagonal rainfall streaks across the viewport with cool storm-blue tint.",
                EmitterMode = "area_fullscreen",
                EmissionRate = 135f,
                Loop = true,
                Duration = 2.0f,
                MaxParticles = 340,
                LifetimeMin = 0.65f,
                LifetimeMax = 1.05f,
                SpeedMin = 410f,
                SpeedMax = 560f,
                AngleMin = 98f,
                AngleMax = 105f,
                GravityX = -25f,
                GravityY = 140f,
                Shape = "line",
                BlendMode = "normal",
                SizeStart = 14f,
                SizeEnd = 14f,
                AlphaStart = 0.65f,
                AlphaEnd = 0.15f,
                ColorStart = "#bae6fd",
                ColorMid = "#7dd3fc",
                ColorEnd = "#38bdf8",
                ScreenTint = new ParticleScreenTint { Enabled = true, Color = "#0f294a", Intensity = 0.2f, Duration = 1.2f }
            },
            new()
            {
                Id = "fx_weather_snow",
                Name = "Snowfall Drift",
                Category = "weather",
                Description = "Soft swaying snowflakes.",
                EmitterMode = "area_fullscreen",
                EmissionRate = 38f,
                Loop = true,
                Duration = 1.0f,
                MaxParticles = 180,
                LifetimeMin = 3.2f,
                LifetimeMax = 5.0f,
                SpeedMin = 36f,
                SpeedMax = 68f,
                AngleMin = 80f,
                AngleMax = 105f,
                Turbulence = 28f,
                Shape = "snowflake",
                BlendMode = "normal",
                SizeStart = 6f,
                SizeEnd = 4f,
                AlphaStart = 0.9f,
                AlphaEnd = 0.2f,
                ColorStart = "#ffffff",
                ColorMid = "#e0f2fe",
                ColorEnd = "#bae6fd"
            }
        }
    };
}

