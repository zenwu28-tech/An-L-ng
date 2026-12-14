using System.Globalization;
using System.Text.Json;
using MakerForge2D.Editor;
using MakerForge2D.Models;
using Raylib_cs;

namespace MakerForge2D.Core;

public class RuntimeEntity
{
    public string InstanceId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string PrefabId { get; set; } = string.Empty;
    public string? SpriteId { get; set; }
    public bool IsRuntimeSpawned { get; set; }
    public float X { get; set; }
    public float Y { get; set; }
    public float Vx { get; set; }
    public float Vy { get; set; }
    public float MoveSpeed { get; set; } = 120f;
    public bool Through { get; set; } = false;
    public List<string> Tags { get; set; } = new();
    public PhysicsBodyConfig Physics { get; set; } = new();
    public string BehaviorId { get; set; } = string.Empty;
    public Dictionary<string, bool> SelfSwitches { get; set; } = new();
    public Dictionary<string, double> LocalNumbers { get; set; } = new();
    public Dictionary<string, string> LocalStrings { get; set; } = new();
    public bool Destroyed { get; set; }
    public int ActivePageIndex { get; set; } = -1;
    public float FootOffset { get; set; } = 0f;
    public PointLightConfig? PointLight { get; set; }

    // Active timeline animation state
    public string? ActiveClipId { get; set; }
    public float ActiveAnimElapsed { get; set; }
    public float ActiveAnimDirX { get; set; } = 1f;
    public float ActiveAnimDirY { get; set; } = 0f;
    public bool ActiveAnimDealDamage { get; set; } = true;
    public float ActiveComboDamageMult { get; set; } = 1f;
    public HashSet<int> ActiveAnimTriggeredFrames { get; } = new();
    public HashSet<string> ActiveAnimHitTargets { get; } = new();
    public Dictionary<string, HashSet<string>> ActiveCueHitTargets { get; } = new(StringComparer.OrdinalIgnoreCase);
    public HashSet<string> ActiveTriggeredCues { get; } = new(StringComparer.OrdinalIgnoreCase);
    public HashSet<string> ActiveTriggeredVfxCues { get; } = new(StringComparer.OrdinalIgnoreCase);
    public List<RuntimeAnimationLayerState> ActiveLayers { get; set; } = new();
    public List<ActiveWorldHitboxShape> ActiveCueShapes { get; set; } = new();
    public Rectangle? ActiveAnimHitbox { get; set; }
    public float ActiveAnimFlashTimer { get; set; }
    public string? ActiveAnimPositionOverride { get; set; }
    public float? ActiveAnimHueOverride { get; set; }
    public string? ActiveAnimTargetEntityId { get; set; }
    public float HiddenByAnimTimer { get; set; }
    public string VfxFlashColor { get; set; } = "#ffffff";
    public float VfxFlashAlpha { get; set; }

    // Enemy AI, Tactical Reactions & Companion AI
    public EnemyAiConfig? EnemyAi { get; set; }
    public LootDropTable? LootTable { get; set; }
    public float AiTimer { get; set; }
    public float AiCooldown { get; set; }
    public float AiTargetX { get; set; }
    public float AiTargetY { get; set; }
    public bool AiPhase2Active { get; set; }
    public float SpawnX { get; set; }
    public float SpawnY { get; set; }
    public float AiEvadeCdTimer { get; set; }
    public float AiEvadeBurstTimer { get; set; }
    public float AiEvadeVx { get; set; }
    public float AiEvadeVy { get; set; }
    public float AiRetreatBurstTimer { get; set; }
    public float AiTelegraphTimer { get; set; }
    public bool AiAmbushTriggered { get; set; }
    public float AiAggroAlertTimer { get; set; }
    public float AiCounterTimer { get; set; }
    public int AiFlankSign { get; set; } = 1;
    public CompanionAiRuntime? CompanionAi { get; set; }
    public List<ActiveStatusInstance> Statuses { get; set; } = new();

public class CompanionAiRuntime
{
    public bool IsPet { get; set; }
    public string CombatClass { get; set; } = "Warrior";
    public string Tactic { get; set; } = "FollowAndAssist";
    public float PreferredRange { get; set; } = 44f;
    public float HealThresholdPercent { get; set; } = 55f;
    public float SkillCooldown { get; set; } = 1.4f;
    public int Atk { get; set; } = 18;
    public int Mat { get; set; } = 18;
    public int Spd { get; set; } = 18;
    public int SlotIndex { get; set; }
}

    // Move route queue
    public Queue<MoveRouteStep> MoveRouteQueue { get; } = new();
    public float MoveRouteWait { get; set; }

    // 2D/2.5D Physics & Fighting Runtime State
    public float Z { get; set; } = 0f;
    public float Vz { get; set; } = 0f;
    public bool Grounded { get; set; } = true;
    public float CoyoteTimer { get; set; } = 0f;
    public float JumpBufferTimer { get; set; } = 0f;
    public int AirJumpsUsed { get; set; } = 0;
    public int FacingSign { get; set; } = 1;
    public float HitstunTimer { get; set; } = 0f;
    public float BlockstunTimer { get; set; } = 0f;
    public bool IsGuarding { get; set; } = false;
    public string? FsmStateId { get; set; }
    public float FsmStateElapsed { get; set; } = 0f;
}

public class RuntimeFloatingText
{
    public float X { get; set; }
    public float Y { get; set; }
    public float Vy { get; set; } = -64f;
    public string Text { get; set; } = string.Empty;
    public string Kind { get; set; } = "damage";
    public float Elapsed { get; set; }
    public float Duration { get; set; } = 0.9f;
    public float Seed { get; set; }
    public float ShakeAmplitude { get; set; } = 3.6f;
    public float ShakeDuration { get; set; } = 0.28f;
    public string? ColorHex { get; set; }
}

public class RuntimePicture
{
    public int Id { get; set; }
    public string ImagePath { get; set; } = string.Empty;
    public float X { get; set; }
    public float Y { get; set; }
    public float Opacity { get; set; } = 1f;
    public float TargetX { get; set; }
    public float TargetY { get; set; }
    public float TargetOpacity { get; set; } = 1f;
    public float MoveDuration { get; set; }
    public float MoveElapsed { get; set; }
}

public class RuntimeWorld : IPluginWorldContext
{
    private readonly Random _rng = new();
    private readonly string _projectRoot;
    private readonly Dictionary<string, MapData> _allMaps;
    private readonly List<CommonEventData> _commonEvents;
    private readonly CustomDatabaseData _database;
    private readonly PluginManager? _pluginManager;
    private readonly TilesetMetaData? _tilesetMeta;
    private readonly SpriteMetaFile? _spriteMeta;
    private readonly AudioManager? _audioManager;
    private readonly ParticleSystemState _particleSystem;
    private string _weatherOverrideId = string.Empty;
    private float _weatherIntensity = 1f;
    private static readonly Lazy<List<ParticlePresetConfig>> BuiltinDefaultPresets =
        new(() => ParticleSystemConfig.CreateDefault().Presets);
    private readonly HashSet<string> _initialMapEntityIds = new(StringComparer.Ordinal);
    private readonly HashSet<string> _destroyedInitialEntityIds = new(StringComparer.Ordinal);
    private readonly List<GameCharacterConfig> _initialCharacters = new();
    private List<string> _partyOrder = new();
    private readonly ComboDirectorRuntime _comboDirector = new();
    public ComboDirectorRuntime ComboDirector => _comboDirector;
    private SaveCheckpointRecord? _checkpoint;
    public float HitstopTimer { get; set; } = 0f;
    private float _elapsedSeconds = 0f;
    private float _runGunCooldown = 0f;
    private readonly MotionInputTracker _motionTracker = new(0.45f);
    public Guid WorldSessionId { get; private set; } = Guid.NewGuid();

    public MapData Map { get; private set; }
    public Dictionary<string, BehaviorData> Behaviors { get; }
    public GameSystemConfig GameSystem { get; }
    public SystemUiConfig SystemUi { get; }
    public CustomDatabaseData Database => _database;
    public TilesetMetaData? TilesetMeta => _tilesetMeta;
    public SpriteMetaFile? SpriteMeta => _spriteMeta;
    internal PluginManager? PluginManager => _pluginManager;
    public ParticleRuntime Particles { get; } = new();
    public bool ShowDebugOverlay { get; set; }
    public Dictionary<string, bool> GlobalSwitches { get; } = new();
    public Dictionary<string, double> GlobalVars { get; } = new() { ["player_hp"] = 100 };
    public List<RuntimeEntity> Entities { get; } = new();
    public List<string> EventLog { get; } = new();
    public Dictionary<int, RuntimePicture> Pictures { get; } = new();
    public List<RuntimeFloatingText> FloatingTexts { get; } = new();
    public CoroutineInterpreter Coroutine { get; }

    // Start Screen & In-Game Menu State
    public bool IsTitleScreen { get; set; }
    public string? TitleSubModal { get; set; } // "load" | "setting" | null
    public int TitleCursor { get; set; }
    public bool IsInGameMenuOpen { get; set; }
    public int MenuTabCursor { get; set; }
    public int MenuItemCursor { get; set; }
    public string CraftingStationFilter { get; set; } = "All";
    public HashSet<string> UnlockedRecipeIds { get; } = new(StringComparer.OrdinalIgnoreCase);
    public int EquipmentCharIdx { get; set; } = 0;
    public bool EnchantProtectFlag { get; set; } = false;
    public bool EnchantBlessedFlag { get; set; } = false;
    public string TextSpeed { get; set; } = "Normal";
    public float PlaySeconds { get; private set; }
    public float FacingX { get; private set; } = 1f;
    public float FacingY { get; private set; } = 0f;
    public bool IsPlayerMovementPaused { get; set; }
    public Dictionary<int, float> SkillCooldowns { get; } = new();
    public List<GameItemEntry> Inventory { get; } = new();
    public List<GameQuestEntry> Quests { get; } = new();
    public RuntimeSaveSlot?[] SaveSlots { get; private set; } = Array.Empty<RuntimeSaveSlot?>();

    IReadOnlyList<RuntimeEntity> IPluginWorldContext.Entities => Entities;

    public void AddEntity(RuntimeEntity entity)
    {
        if (!Entities.Any(e => e.InstanceId == entity.InstanceId))
        {
            entity.IsRuntimeSpawned = true;
            Entities.Add(entity);
        }
    }

    public void RemoveEntity(string instanceId)
    {
        foreach (var e in Entities.Where(x => x.InstanceId == instanceId))
        {
            e.Destroyed = true;
            if (_initialMapEntityIds.Contains(e.InstanceId))
                _destroyedInitialEntityIds.Add(e.InstanceId);
        }
    }

    public void TriggerScreenShake(float power, float duration)
    {
        ScreenShakePower = power;
        ScreenShakeTimer = duration;
    }

    public void TriggerScreenFlash(Color color)
    {
        ScreenFlashColor = color;
        ScreenFlashAlpha = 0.8f;
    }

    public void PlaySe(string audioId)
    {
        _audioManager?.PlaySe(audioId);
        Log($"[PlaySE] {audioId}");
    }

    // UI / Cutscene Overlay State
    public string? ActiveDialogueSpeaker { get; private set; }
    public string? ActiveDialogueText { get; private set; }
    public string ActiveDialoguePosition { get; private set; } = "Bottom";
    public float TypewriterProgress { get; private set; }
    public float TypewriterSpeed { get; private set; } = 45f;

    public ShowChoicesCommand? ActiveChoices { get; private set; }
    private Action<int>? _choiceCallback;
    public int SelectedChoiceIndex { get; private set; }

    public string? ActiveInputVarKey { get; private set; }
    public int ActiveInputDigits { get; private set; }
    public string ActiveInputBuffer { get; private set; } = "0";

    public string? ActiveScrollingText { get; private set; }
    public float ScrollingY { get; private set; }
    public float ScrollingSpeed { get; private set; }

    // Timer & Camera Visual Effects
    public bool TimerVisible { get; private set; }
    public bool TimerRunning { get; private set; }
    public float TimerSeconds { get; private set; }

    public Color ScreenTintColor { get; private set; } = Color.Black;
    public float ScreenTintAlpha { get; private set; }
    public Color ScreenFlashColor { get; private set; } = Color.White;
    public float ScreenFlashAlpha { get; private set; }
    public float ScreenShakeTimer { get; private set; }
    public float ScreenShakePower { get; private set; }
    public float ScreenShakeOffsetX { get; private set; }
    public float ScreenShakeOffsetY { get; private set; }

    public float CameraX { get; private set; }
    public float CameraY { get; private set; }
    public float CameraTargetX { get; private set; }
    public float CameraTargetY { get; private set; }
    public float RenderCameraX { get; private set; }
    public float RenderCameraY { get; private set; }

    private bool _waitingMoveRoute;
    private RuntimeEntity? _moveRouteTarget;

    public bool IsDialogueOpen => ActiveDialogueText != null;
    public bool IsBlockingUiOpen =>
        IsDialogueOpen ||
        ActiveChoices != null ||
        ActiveInputVarKey != null ||
        ActiveScrollingText != null ||
        _waitingMoveRoute;

    public RuntimeWorld(
        MapData map,
        Dictionary<string, BehaviorData> behaviors,
        ProjectConfig project,
        string projectRoot,
        PluginManager? pluginManager = null,
        TilesetMetaData? tilesetMeta = null,
        List<CommonEventData>? commonEvents = null,
        CustomDatabaseData? database = null,
        Dictionary<string, MapData>? allMaps = null,
        GameSystemConfig? gameSystem = null,
        SystemUiConfig? systemUi = null,
        AudioManager? audioManager = null,
        ParticleSystemState? particleSystem = null,
        SpriteMetaFile? spriteMeta = null)
    {
        Map = map;
        Behaviors = behaviors;
        _projectRoot = projectRoot;
        _pluginManager = pluginManager;
        _tilesetMeta = tilesetMeta;
        _spriteMeta = spriteMeta;
        _commonEvents = commonEvents ?? new();
        _database = database ?? new();
        _allMaps = allMaps ?? new() { [map.Id] = map };
        GameSystem = gameSystem ?? new GameSystemConfig();
        SystemUi = systemUi ?? new SystemUiConfig();
        if (SystemUi.Hud != null) GameSystem.Hud = SystemUi.Hud;
        _audioManager = audioManager;
        _particleSystem = particleSystem ?? ParticleSystemState.CreateDefault();
        Coroutine = new CoroutineInterpreter(projectRoot);

        foreach (var kv in project.GlobalSwitches) GlobalSwitches[kv.Key] = kv.Value;
        foreach (var kv in project.GlobalVars) GlobalVars[kv.Key] = kv.Value;

        if (!GlobalVars.ContainsKey("player_hp")) GlobalVars["player_hp"] = SystemUi.StartingHp;
        if (!GlobalVars.ContainsKey("player_mp"))
            GlobalVars["player_mp"] = GameSystem.Characters.FirstOrDefault()?.Mp ?? 45;
        if (!GlobalVars.ContainsKey("gold")) GlobalVars["gold"] = SystemUi.StartingGold;

        _initialCharacters = GameSystem.Characters.Select(CloneCharacter).ToList();
        _partyOrder = GameSystem.Characters.Select(c => c.Id).ToList();

        IsTitleScreen = GameSystem.StartScreen.Enabled;
        TextSpeed = GameSystem.SettingsConfig.DefaultTextSpeed;
        ResetInventoryAndQuests();
        ReloadSaveSlots();

        LoadEntitiesForMap(map);
        var startPlayer = Entities.FirstOrDefault(e => e.Tags.Contains("player"));
        _checkpoint = new SaveCheckpointRecord
        {
            MapId = map.Id,
            X = startPlayer?.X ?? 96f,
            Y = startPlayer?.Y ?? 128f
        };
        ResetCameraToPlayer();
        PrewarmActiveWeather();

        if (!IsTitleScreen)
            _audioManager?.ApplySceneAudio(Map.Audio);
        else
            _audioManager?.PlayBgm("assets/audio/bgm/title_theme.wav", 0.65f, 0.5f);
    }

    private static GameCharacterConfig CloneCharacter(GameCharacterConfig c) => new()
    {
        Id = c.Id,
        Name = c.Name,
        TitleClass = c.TitleClass,
        Level = c.Level,
        Exp = c.Exp,
        NextLevelExp = c.NextLevelExp > 0 ? c.NextLevelExp : 100,
        MaxHp = c.MaxHp,
        Hp = c.Hp,
        MaxMp = c.MaxMp,
        Mp = c.Mp,
        Atk = c.Atk,
        Def = c.Def,
        Mat = c.Mat,
        Spd = c.Spd,
        Luk = c.Luk,
        SpriteId = c.SpriteId,
        RoleType = c.RoleType,
        CombatClass = c.CombatClass,
        AiEnabled = c.AiEnabled,
        AiTactic = c.AiTactic,
        PreferredRange = c.PreferredRange,
        HealThresholdPercent = c.HealThresholdPercent,
        SkillCooldown = c.SkillCooldown,
        WeaponName = c.WeaponName,
        ArmorName = c.ArmorName,
        AccessoryName = string.IsNullOrWhiteSpace(c.AccessoryName) ? "None" : c.AccessoryName,
        EquippedGear = CloneEquippedGearMap(c.EquippedGear),
        Bio = c.Bio
    };

    public ParticlePresetConfig? ResolveActiveWeatherPreset()
    {
        string id = !string.IsNullOrWhiteSpace(_weatherOverrideId)
            ? _weatherOverrideId
            : !string.IsNullOrWhiteSpace(Map.WeatherPresetId)
                ? Map.WeatherPresetId
                : _particleSystem.ActiveWeatherPresetId;

        if (string.IsNullOrWhiteSpace(id) || id.Equals("none", StringComparison.OrdinalIgnoreCase))
            return null;

        return _particleSystem.Presets.FirstOrDefault(p => p.Id.Equals(id, StringComparison.OrdinalIgnoreCase))
            ?? BuiltinDefaultPresets.Value.FirstOrDefault(p => p.Id.Equals(id, StringComparison.OrdinalIgnoreCase));
    }

    private void PrewarmActiveWeather()
    {
        var weather = ResolveActiveWeatherPreset();
        if (weather != null)
            Particles.PrewarmWeather(weather, 800f, 544f);
    }

    public void SetEntitySelfSwitch(string instanceId, string key, bool value)
    {
        var ent = Entities.FirstOrDefault(e => e.InstanceId == instanceId);
        if (ent != null) ent.SelfSwitches[key] = value;
    }

    public void ResetInventoryAndQuests()
    {
        if (_initialCharacters.Count > 0)
        {
            GameSystem.Characters.Clear();
            foreach (var c in _initialCharacters) GameSystem.Characters.Add(CloneCharacter(c));
            _partyOrder = GameSystem.Characters.Select(c => c.Id).ToList();
        }

        Inventory.Clear();
        foreach (var item in GameSystem.StartingItems)
        {
            Inventory.Add(CloneItemEntry(item, item.Quantity));
        }

        Quests.Clear();
        foreach (var q in GameSystem.Quests)
        {
            Quests.Add(new GameQuestEntry
            {
                Id = q.Id,
                Title = q.Title,
                Giver = q.Giver,
                Status = q.Status,
                RewardGold = q.RewardGold,
                Objectives = new List<string>(q.Objectives),
                ObjectiveProgress = q.ObjectiveProgress != null
                    ? new List<bool>(q.ObjectiveProgress)
                    : q.Objectives.Select(_ => q.Status == "Completed").ToList(),
                Description = q.Description
            });
        }

        UnlockedRecipeIds.Clear();
        foreach (var r in ResolveCraftingRecipeCatalog())
        {
            if (r.UnlockedByDefault) UnlockedRecipeIds.Add(r.Id);
        }
    }

    public void ReloadSaveSlots()
    {
        int count = Math.Clamp(GameSystem.SaveConfig.MaxSlots, 1, 8);
        SaveSlots = new RuntimeSaveSlot?[count];
        for (int i = 0; i < count; i++)
        {
            if (SecurityGuard.TryResolveSafePath(_projectRoot, $"saves/slot_{i}.json", out var path) && File.Exists(path))
            {
                try
                {
                    var json = File.ReadAllText(path);
                    SaveSlots[i] = JsonSerializer.Deserialize<RuntimeSaveSlot>(json, JsonStorage.Options);
                }
                catch { SaveSlots[i] = null; }
            }
        }
    }

    public void SaveToSlot(int slotIndex)
    {
        if (slotIndex < 0 || slotIndex >= SaveSlots.Length) return;
        if (!SecurityGuard.TryResolveSafePath(_projectRoot, $"saves/slot_{slotIndex}.json", out var safePath)) return;

        var player = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        float px = player?.X ?? 96f;
        float py = player?.Y ?? 128f;
        int liveHp = (int)Math.Round(GlobalVars.TryGetValue("player_hp", out var hpVal) ? hpVal : SystemUi.StartingHp);
        int liveMp = (int)Math.Round(GlobalVars.TryGetValue("player_mp", out var mpVal) ? mpVal : 45);
        int liveGold = (int)Math.Round(GlobalVars.TryGetValue("gold", out var goldVal) ? goldVal : SystemUi.StartingGold);
        int playSecs = (int)Math.Round(PlaySeconds);

        var inventoryCopy = Inventory.Select(x => new GameItemEntry
        {
            Id = x.Id,
            Name = x.Name,
            Category = x.Category,
            Quantity = x.Quantity,
            HealHp = x.HealHp,
            HealMp = x.HealMp,
            Price = x.Price,
            Description = x.Description
        }).ToList();

        var questsCopy = Quests.Select(x => new GameQuestEntry
        {
            Id = x.Id,
            Title = x.Title,
            Giver = x.Giver,
            Status = x.Status,
            RewardGold = x.RewardGold,
            Objectives = new List<string>(x.Objectives),
            ObjectiveProgress = x.ObjectiveProgress != null
                ? new List<bool>(x.ObjectiveProgress)
                : x.Objectives.Select(_ => x.Status == "Completed").ToList(),
            Description = x.Description
        }).ToList();

        var selfSwitchesCopy = Entities
            .Where(e => !e.Destroyed && e.SelfSwitches.Count > 0)
            .ToDictionary(e => e.InstanceId, e => new Dictionary<string, bool>(e.SelfSwitches));

        var pluginData = new Dictionary<string, string>();
        _pluginManager?.DispatchSave(pluginData, this);

        var spawnedEntities = new List<SaveEntitySpawnRecord>();
        var entityStates = new List<SaveEntityStateRecord>();

        foreach (var ent in Entities.Where(e => !e.Destroyed))
        {
            if (ent.Tags.Contains("player_projectile")) continue;
            bool isSpawned = ent.IsRuntimeSpawned || !_initialMapEntityIds.Contains(ent.InstanceId);
            if (isSpawned)
            {
                spawnedEntities.Add(new SaveEntitySpawnRecord
                {
                    InstanceId = ent.InstanceId,
                    Name = ent.Name,
                    PrefabId = ent.PrefabId,
                    SpriteId = ent.SpriteId,
                    X = ent.X,
                    Y = ent.Y,
                    Vx = ent.Vx,
                    Vy = ent.Vy,
                    Width = ent.Physics.Width,
                    Height = ent.Physics.Height,
                    OffsetX = ent.Physics.OffsetX,
                    OffsetY = ent.Physics.OffsetY,
                    FootOffset = ent.FootOffset,
                    IsSolid = ent.Physics.IsSolid,
                    IsStatic = ent.Physics.IsStatic,
                    Through = ent.Through,
                    Tags = new List<string>(ent.Tags),
                    BehaviorId = ent.BehaviorId,
                    SelfSwitches = new Dictionary<string, bool>(ent.SelfSwitches),
                    LocalNumbers = new Dictionary<string, double>(ent.LocalNumbers),
                    LocalStrings = new Dictionary<string, string>(ent.LocalStrings),
                    PointLight = ent.PointLight,
                    EnemyAi = ent.EnemyAi,
                    LootTable = ent.LootTable
                });
            }
            else
            {
                entityStates.Add(new SaveEntityStateRecord
                {
                    InstanceId = ent.InstanceId,
                    X = ent.X,
                    Y = ent.Y,
                    Vx = ent.Vx,
                    Vy = ent.Vy,
                    Through = ent.Through,
                    AiPhase2Active = ent.AiPhase2Active,
                    SelfSwitches = new Dictionary<string, bool>(ent.SelfSwitches),
                    LocalNumbers = new Dictionary<string, double>(ent.LocalNumbers),
                    LocalStrings = new Dictionary<string, string>(ent.LocalStrings)
                });
            }
        }

        var characterSnapshots = new List<SaveCharacterSnapshot>();
        var equippedByCharacter = new Dictionary<string, SaveEquippedGear>();
        for (int i = 0; i < GameSystem.Characters.Count; i++)
        {
            var ch = GameSystem.Characters[i];
            int chHp = i == 0 ? liveHp : ch.Hp;
            int chMp = i == 0 ? liveMp : ch.Mp;
            string acc = string.IsNullOrWhiteSpace(ch.AccessoryName) ? "None" : ch.AccessoryName;
            characterSnapshots.Add(new SaveCharacterSnapshot
            {
                Id = ch.Id,
                Name = ch.Name,
                TitleClass = ch.TitleClass,
                Level = ch.Level,
                Exp = ch.Exp,
                NextLevelExp = ch.NextLevelExp > 0 ? ch.NextLevelExp : Math.Max(100, ch.Level * 100),
                Hp = chHp,
                MaxHp = ch.MaxHp,
                Mp = chMp,
                MaxMp = ch.MaxMp,
                Atk = ch.Atk,
                Def = ch.Def,
                Mat = ch.Mat,
                Spd = ch.Spd,
                Luk = ch.Luk,
                WeaponName = ch.WeaponName,
                ArmorName = ch.ArmorName,
                AccessoryName = acc,
                EquippedGear = CloneEquippedGearMap(ch.EquippedGear),
                SpriteId = ch.SpriteId,
                Bio = ch.Bio
            });
            equippedByCharacter[ch.Id] = new SaveEquippedGear
            {
                WeaponName = ch.WeaponName,
                ArmorName = ch.ArmorName,
                AccessoryName = acc,
                EquippedGear = CloneEquippedGearMap(ch.EquippedGear)
            };
        }

        var partyOrder = _partyOrder.Count > 0
            ? new List<string>(_partyOrder)
            : GameSystem.Characters.Select(c => c.Id).ToList();

        var slot = new RuntimeSaveSlot
        {
            SchemaVersion = 2,
            SlotIndex = slotIndex,
            SavedAt = DateTime.UtcNow.ToString("O"),
            MapId = Map.Id,
            MapName = Map.Name,
            PlayerX = px,
            PlayerY = py,
            Hp = liveHp,
            Mp = liveMp,
            Gold = liveGold,
            Level = GameSystem.Characters.FirstOrDefault()?.Level ?? 1,
            PlaySeconds = playSecs,
            Inventory = inventoryCopy,
            Quests = questsCopy,
            GlobalSwitches = new Dictionary<string, bool>(GlobalSwitches),
            GlobalVars = new Dictionary<string, double>(GlobalVars),
            SelfSwitches = selfSwitchesCopy,
            PluginData = new Dictionary<string, string>(pluginData),
            WorldState = new SaveWorldStateGroup
            {
                MapId = Map.Id,
                MapName = Map.Name,
                PlayerX = px,
                PlayerY = py,
                FacingX = FacingX,
                FacingY = FacingY,
                GlobalVars = new Dictionary<string, double>(GlobalVars)
            },
            EntityState = new SaveEntityStateGroup
            {
                SpawnedEntities = spawnedEntities,
                DestroyedEntityIds = _destroyedInitialEntityIds.ToList(),
                EntityStates = entityStates
            },
            CharacterState = new SaveCharacterStateGroup
            {
                PartyOrder = partyOrder,
                Characters = characterSnapshots
            },
            InventoryState = new SaveInventoryStateGroup
            {
                Items = inventoryCopy,
                Gold = liveGold,
                EquippedByCharacter = equippedByCharacter,
                UnlockedRecipeIds = UnlockedRecipeIds.ToList()
            },
            QuestState = new SaveQuestStateGroup
            {
                Quests = questsCopy
            },
            EventState = new SaveEventStateGroup
            {
                GlobalSwitches = new Dictionary<string, bool>(GlobalSwitches),
                SelfSwitches = selfSwitchesCopy
            },
            PluginState = new SavePluginStateGroup
            {
                PluginData = new Dictionary<string, string>(pluginData)
            },
            PlayState = new SavePlayStateGroup
            {
                PlaySeconds = playSecs,
                TimerVisible = TimerVisible,
                TimerSeconds = TimerSeconds,
                TimerRunning = TimerRunning,
                SkillCooldowns = SkillCooldowns.ToDictionary(kv => kv.Key.ToString(CultureInfo.InvariantCulture), kv => kv.Value),
                Checkpoint = _checkpoint != null
                    ? new SaveCheckpointRecord { MapId = _checkpoint.MapId, X = _checkpoint.X, Y = _checkpoint.Y }
                    : new SaveCheckpointRecord { MapId = Map.Id, X = px, Y = py },
                WeatherOverrideId = _weatherOverrideId
            }
        };

        JsonStorage.Save(safePath, slot);
        SaveSlots[slotIndex] = slot;
        Log($"Saved Slot {slotIndex + 1} (v2)");
    }

    public void LoadFromSlot(int slotIndex)
    {
        if (slotIndex < 0 || slotIndex >= SaveSlots.Length) return;
        var slot = SaveSlots[slotIndex];
        if (slot == null) return;

        string targetMapId = slot.WorldState?.MapId ?? slot.MapId;
        if (_allMaps.TryGetValue(targetMapId, out var targetMap))
        {
            Map = targetMap;
            LoadEntitiesForMap(targetMap);
        }

        // 2. Entity State (Destroyed initial entities, survived entities, dynamically spawned entities)
        if (slot.EntityState != null)
        {
            foreach (var deadId in slot.EntityState.DestroyedEntityIds)
            {
                _destroyedInitialEntityIds.Add(deadId);
                foreach (var ent in Entities.Where(e => e.InstanceId == deadId))
                    ent.Destroyed = true;
            }
            Entities.RemoveAll(e => e.Destroyed);

            foreach (var rec in slot.EntityState.EntityStates)
            {
                var ent = Entities.FirstOrDefault(e => e.InstanceId == rec.InstanceId);
                if (ent == null) continue;
                ent.X = rec.X;
                ent.Y = rec.Y;
                ent.Vx = rec.Vx;
                ent.Vy = rec.Vy;
                ent.Through = rec.Through;
                ent.AiPhase2Active = rec.AiPhase2Active;
                if (rec.SelfSwitches != null) ent.SelfSwitches = new Dictionary<string, bool>(rec.SelfSwitches);
                if (rec.LocalNumbers != null) ent.LocalNumbers = new Dictionary<string, double>(rec.LocalNumbers);
                if (rec.LocalStrings != null) ent.LocalStrings = new Dictionary<string, string>(rec.LocalStrings);
            }

            foreach (var sp in slot.EntityState.SpawnedEntities)
            {
                if (Entities.Any(e => e.InstanceId == sp.InstanceId)) continue;
                Entities.Add(new RuntimeEntity
                {
                    InstanceId = sp.InstanceId,
                    Name = sp.Name,
                    PrefabId = sp.PrefabId,
                    SpriteId = sp.SpriteId,
                    IsRuntimeSpawned = true,
                    X = sp.X,
                    Y = sp.Y,
                    Vx = sp.Vx,
                    Vy = sp.Vy,
                    Through = sp.Through,
                    FootOffset = sp.FootOffset,
                    Tags = new List<string>(sp.Tags ?? new()),
                    BehaviorId = sp.BehaviorId,
                    Physics = new PhysicsBodyConfig
                    {
                        Width = sp.Width > 0 ? sp.Width : 16f,
                        Height = sp.Height > 0 ? sp.Height : 16f,
                        OffsetX = sp.OffsetX,
                        OffsetY = sp.OffsetY,
                        IsSolid = sp.IsSolid,
                        IsStatic = sp.IsStatic
                    },
                    SelfSwitches = new Dictionary<string, bool>(sp.SelfSwitches ?? new()),
                    LocalNumbers = new Dictionary<string, double>(sp.LocalNumbers ?? new()),
                    LocalStrings = new Dictionary<string, string>(sp.LocalStrings ?? new()),
                    PointLight = sp.PointLight,
                    EnemyAi = sp.EnemyAi,
                    LootTable = sp.LootTable,
                    SpawnX = sp.X,
                    SpawnY = sp.Y,
                    AiTargetX = sp.X,
                    AiTargetY = sp.Y
                });
            }
        }

        var selfSwitchMap = slot.EventState?.SelfSwitches ?? slot.SelfSwitches;
        if (selfSwitchMap != null)
        {
            foreach (var ent in Entities)
            {
                if (selfSwitchMap.TryGetValue(ent.InstanceId, out var ss))
                    ent.SelfSwitches = new Dictionary<string, bool>(ss);
            }
        }

        // 1. World State
        var player = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player != null)
        {
            player.X = slot.WorldState?.PlayerX ?? slot.PlayerX;
            player.Y = slot.WorldState?.PlayerY ?? slot.PlayerY;
        }
        if (slot.WorldState != null)
        {
            FacingX = MathF.Abs(slot.WorldState.FacingX) + MathF.Abs(slot.WorldState.FacingY) > 0.01f ? slot.WorldState.FacingX : 1f;
            FacingY = slot.WorldState.FacingY;
        }

        // 6. Event Switches
        GlobalSwitches.Clear();
        var srcSwitches = slot.EventState?.GlobalSwitches ?? slot.GlobalSwitches;
        if (srcSwitches != null)
        {
            foreach (var kv in srcSwitches) GlobalSwitches[kv.Key] = kv.Value;
        }

        // World GlobalVars
        GlobalVars.Clear();
        var srcVars = slot.WorldState?.GlobalVars ?? slot.GlobalVars;
        if (srcVars != null)
        {
            foreach (var kv in srcVars) GlobalVars[kv.Key] = kv.Value;
        }
        if (!GlobalVars.ContainsKey("player_hp")) GlobalVars["player_hp"] = slot.Hp;
        if (!GlobalVars.ContainsKey("player_mp")) GlobalVars["player_mp"] = slot.Mp;
        if (!GlobalVars.ContainsKey("gold")) GlobalVars["gold"] = slot.InventoryState?.Gold ?? slot.Gold;

        // 3. Character State (Level, EXP, HP, MP, Stats, Equipment, PartyOrder)
        if (slot.CharacterState != null && slot.CharacterState.Characters.Count > 0)
        {
            _partyOrder = slot.CharacterState.PartyOrder.Count > 0
                ? new List<string>(slot.CharacterState.PartyOrder)
                : slot.CharacterState.Characters.Select(c => c.Id).ToList();

            var orderedSnapshots = _partyOrder
                .Select(id => slot.CharacterState.Characters.FirstOrDefault(c => c.Id == id))
                .Where(c => c != null)
                .Concat(slot.CharacterState.Characters.Where(c => !_partyOrder.Contains(c.Id)))
                .OfType<SaveCharacterSnapshot>()
                .ToList();

            GameSystem.Characters.Clear();
            foreach (var snap in orderedSnapshots)
            {
                var eq = slot.InventoryState?.EquippedByCharacter != null &&
                         slot.InventoryState.EquippedByCharacter.TryGetValue(snap.Id, out var gear)
                    ? gear
                    : null;
                GameSystem.Characters.Add(new GameCharacterConfig
                {
                    Id = snap.Id,
                    Name = snap.Name,
                    TitleClass = snap.TitleClass,
                    Level = Math.Max(1, snap.Level),
                    Exp = Math.Max(0, snap.Exp),
                    NextLevelExp = snap.NextLevelExp > 0 ? snap.NextLevelExp : Math.Max(100, snap.Level * 100),
                    Hp = snap.Hp,
                    MaxHp = Math.Max(1, snap.MaxHp),
                    Mp = snap.Mp,
                    MaxMp = Math.Max(0, snap.MaxMp),
                    Atk = snap.Atk,
                    Def = snap.Def,
                    Mat = snap.Mat,
                    Spd = snap.Spd,
                    Luk = snap.Luk,
                    WeaponName = eq?.WeaponName ?? snap.WeaponName,
                    ArmorName = eq?.ArmorName ?? snap.ArmorName,
                    AccessoryName = eq?.AccessoryName ?? snap.AccessoryName,
                    EquippedGear = CloneEquippedGearMap(eq?.EquippedGear ?? snap.EquippedGear),
                    SpriteId = snap.SpriteId,
                    Bio = snap.Bio
                });
            }
        }
        else if (GameSystem.Characters.Count > 0)
        {
            // Legacy v1 slot fallback: restore Level, HP, MP onto lead character
            GameSystem.Characters[0].Level = Math.Max(1, slot.Level);
            GameSystem.Characters[0].Hp = slot.Hp;
            GameSystem.Characters[0].Mp = slot.Mp;
        }

        // 4. Inventory State
        Inventory.Clear();
        var srcItems = slot.InventoryState?.Items ?? slot.Inventory;
        if (srcItems != null)
        {
            foreach (var it in srcItems)
            {
                Inventory.Add(CloneItemEntry(it, it.Quantity));
            }
        }
        if (slot.InventoryState?.UnlockedRecipeIds != null && slot.InventoryState.UnlockedRecipeIds.Count > 0)
        {
            UnlockedRecipeIds.Clear();
            foreach (var rid in slot.InventoryState.UnlockedRecipeIds) UnlockedRecipeIds.Add(rid);
        }

        // 5. Quest State
        Quests.Clear();
        var srcQuests = slot.QuestState?.Quests ?? slot.Quests;
        if (srcQuests != null)
        {
            foreach (var q in srcQuests)
            {
                Quests.Add(new GameQuestEntry
                {
                    Id = q.Id,
                    Title = q.Title,
                    Giver = q.Giver,
                    Status = q.Status,
                    RewardGold = q.RewardGold,
                    Objectives = new List<string>(q.Objectives),
                    ObjectiveProgress = q.ObjectiveProgress != null
                        ? new List<bool>(q.ObjectiveProgress)
                        : q.Objectives.Select(_ => q.Status == "Completed").ToList(),
                    Description = q.Description
                });
            }
        }

        // 8. Play State
        PlaySeconds = slot.PlayState?.PlaySeconds ?? slot.PlaySeconds;
        TimerVisible = slot.PlayState?.TimerVisible ?? false;
        TimerSeconds = slot.PlayState?.TimerSeconds ?? 0f;
        TimerRunning = slot.PlayState?.TimerRunning ?? false;
        SkillCooldowns.Clear();
        if (slot.PlayState?.SkillCooldowns != null)
        {
            foreach (var kv in slot.PlayState.SkillCooldowns)
            {
                if (int.TryParse(kv.Key, NumberStyles.Integer, CultureInfo.InvariantCulture, out int sIdx) && kv.Value > 0f)
                    SkillCooldowns[sIdx] = kv.Value;
            }
        }
        _checkpoint = slot.PlayState?.Checkpoint != null
            ? new SaveCheckpointRecord { MapId = slot.PlayState.Checkpoint.MapId, X = slot.PlayState.Checkpoint.X, Y = slot.PlayState.Checkpoint.Y }
            : new SaveCheckpointRecord { MapId = Map.Id, X = player?.X ?? slot.PlayerX, Y = player?.Y ?? slot.PlayerY };
        _weatherOverrideId = slot.PlayState?.WeatherOverrideId ?? string.Empty;
        _weatherIntensity = 1f;

        // 7. Plugin State
        var srcPluginData = slot.PluginState?.PluginData ?? slot.PluginData ?? new Dictionary<string, string>();
        _pluginManager?.DispatchLoad(srcPluginData, this);
        PrewarmActiveWeather();

        IsTitleScreen = false;
        TitleSubModal = null;
        IsInGameMenuOpen = false;
        ResetCameraToPlayer();
        _audioManager?.ApplySceneAudio(Map.Audio);
        _audioManager?.PlaySe("assets/audio/sfx/chime.wav", 0.7f);
        Log($"Loaded Slot {slotIndex + 1}");
    }

    public void UseInventoryItem(int index)
    {
        if (index < 0 || index >= Inventory.Count) return;
        var item = Inventory[index];
        if (item.Quantity <= 0) return;

        if (item.EquipmentData != null)
        {
            EquipItemById(item.Id, EquipmentCharIdx);
            return;
        }

        int maxHp = ResolveCharacterCombatProfile(GameSystem.Characters.FirstOrDefault()).MaxHp;
        int maxMp = ResolveCharacterCombatProfile(GameSystem.Characters.FirstOrDefault()).MaxMp;
        var pl = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (item.HealHp > 0)
        {
            GlobalVars["player_hp"] = Math.Min(maxHp, (GlobalVars.TryGetValue("player_hp", out var hp) ? hp : 0) + item.HealHp);
            SpawnFloatingText(pl, $"+{item.HealHp}", "heal");
        }
        if (item.HealMp > 0)
            GlobalVars["player_mp"] = Math.Min(maxMp, (GlobalVars.TryGetValue("player_mp", out var mp) ? mp : 0) + item.HealMp);

        if (pl != null && item.CureStatusIds.Count > 0)
        {
            foreach (var cid in item.CureStatusIds)
            {
                var cured = CureStatusEffectsFromList(pl.Statuses, cid);
                if (cured.Count > 0)
                    SpawnFloatingText(pl, $"CURED", "status", "#34d399");
            }
        }
        if (pl != null && item.ApplyStatusEffects.Count > 0)
            ApplyStatusAppsToTarget(pl, item.ApplyStatusEffects, pl);

        item.Quantity--;
        if (item.Quantity <= 0) Inventory.RemoveAt(index);
        _audioManager?.PlaySe("assets/audio/sfx/heal.wav", 0.8f);
        Log($"Used {item.Name}");
    }

    private (int Damage, bool IsCrit, int LeechHeal, float DotDps, float DotDur) EvaluateSkillHit(
        GameSkillEntry sk,
        float comboMult = 1f)
    {
        var f = GameSystem.Formulas ?? new CombatFormulaConfig();
        var ch = GameSystem.Characters.FirstOrDefault();
        var gearProf = ResolveCharacterCombatProfile(ch);
        var tags = sk.Tags ?? new List<string>();
        var sc = sk.TagScaling ?? new SkillTagScalingConfig();
        int skLv = Math.Max(1, sc.SkillLevel);
        var growthVars = new Dictionary<string, double>
        {
            ["skill.base"] = sc.BaseDamage,
            ["skill.lv"] = skLv,
            ["lv"] = skLv
        };
        double effBase = DatabaseEditorWindow.EvaluateFormula(f.SkillGrowthFormula, growthVars);
        if (effBase <= 0) effBase = sc.BaseDamage * (1 + (skLv - 1) * 0.18);

        var vars = new Dictionary<string, double>
        {
            ["a.atk"] = gearProf.Atk,
            ["a.mat"] = gearProf.Mat,
            ["a.def"] = gearProf.Def,
            ["a.spd"] = gearProf.Spd,
            ["a.luk"] = gearProf.Luk,
            ["a.lv"] = Math.Max(1, ch?.Level ?? 1),
            ["b.def"] = 8,
            ["b.spd"] = 12,
            ["b.lv"] = 1,
            ["skill.base"] = effBase,
            ["skill.eff"] = Math.Max(0.2, sc.DamageEffectiveness),
            ["skill.lv"] = skLv,
            ["skill.critBonus"] = sc.CritChanceBonus + gearProf.CritChanceBonus,
            ["skill.critMultBonus"] = sc.CritMultiplierBonus + gearProf.CritDamageBonus / 100.0
        };

        bool isRecovery = tags.Contains("Recovery") ||
                          sk.Name.Contains("Heal", StringComparison.OrdinalIgnoreCase) ||
                          sk.Name.Contains("Mend", StringComparison.OrdinalIgnoreCase);
        bool isSpell = tags.Contains("Spell") && !tags.Contains("Attack");

        string expr = sc.UseCustomFormula && !string.IsNullOrWhiteSpace(sk.Formula)
            ? sk.Formula
            : isRecovery
                ? f.HealFormula
                : isSpell
                    ? f.SpellDamageFormula
                    : (!string.IsNullOrWhiteSpace(sk.Formula) && tags.Count == 0 ? sk.Formula : f.PhysicalDamageFormula);

        var plMod = AggregateStatusModifiers(Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed)?.Statuses);
        double baseVal = Math.Max(1, DatabaseEditorWindow.EvaluateFormula(expr, vars));
        double critChance = Math.Clamp(DatabaseEditorWindow.EvaluateFormula(f.CritChanceFormula, vars), 0, 100);
        double critMult = Math.Max(1.0, DatabaseEditorWindow.EvaluateFormula(f.CritMultiplierFormula, vars));
        bool isCrit = !isRecovery && (_rng.NextDouble() * 100.0 < critChance);
        float atkScale = isRecovery ? 1f : plMod.AttackMult;
        int finalDmg = Math.Max(1, (int)Math.Round(baseVal * Math.Max(0.1f, comboMult) * atkScale * (isCrit ? critMult : 1.0)));
        double totalLeechPct = Math.Max(0.0, sc.LeechPercent + gearProf.LifeStealPercent);
        int leechHeal = !isRecovery && totalLeechPct > 0.0
            ? Math.Max(1, (int)Math.Round(finalDmg * totalLeechPct / 100.0))
            : 0;
        return (finalDmg, isCrit, leechHeal, sc.DotDps, sc.DotDuration > 0 ? sc.DotDuration : 3.5f);
    }

    public void CastSkill(int index)
    {
        if (index < 0 || index >= GameSystem.Skills.Count) return;
        var playerEnt = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (playerEnt != null && AggregateStatusModifiers(playerEnt.Statuses).PreventsAction)
        {
            SpawnFloatingText(playerEnt, "LOCKED", "status", "#facc15");
            return;
        }
        var sk = GameSystem.Skills[index];
        double mp = GlobalVars.TryGetValue("player_mp", out var curMp) ? curMp : 0;
        if (mp < sk.MpCost) return;

        GlobalVars["player_mp"] = mp - sk.MpCost;
        var tags = sk.Tags ?? new List<string>();
        var eval = EvaluateSkillHit(sk, 1f);
        if (tags.Contains("Recovery") || sk.Name.Contains("Heal", StringComparison.OrdinalIgnoreCase) || sk.Name.Contains("Mend", StringComparison.OrdinalIgnoreCase))
        {
            int maxHp = GameSystem.Characters.FirstOrDefault()?.MaxHp ?? Math.Max(100, SystemUi.StartingHp);
            GlobalVars["player_hp"] = Math.Min(maxHp, (GlobalVars.TryGetValue("player_hp", out var hp) ? hp : 0) + eval.Damage);
            var pl = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
            SpawnFloatingText(pl, $"+{eval.Damage}", "heal");
            _audioManager?.PlaySe("assets/audio/sfx/heal.wav", 0.85f);
            Log($"Cast {sk.Name} (+{eval.Damage} HP)");
        }
        else
        {
            _audioManager?.PlaySe("assets/audio/sfx/fire_cast.wav", 0.85f);
            Log($"Cast {sk.Name}");
        }
    }

    public void TriggerSkillSlot(int slotIndex)
    {
        var slot = GameSystem.Hud.SkillSlots.FirstOrDefault(s => s.SlotIndex == slotIndex);
        if (slot == null) return;
        var sk = GameSystem.Skills.FirstOrDefault(s => s.Id == slot.SkillId);
        if (sk == null) return;

        var player = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player != null && AggregateStatusModifiers(player.Statuses).PreventsAction)
        {
            SpawnFloatingText(player, "LOCKED", "status", "#facc15");
            return;
        }

        if (SkillCooldowns.TryGetValue(slotIndex, out var cd) && cd > 0f)
        {
            Log($"{sk.Name} cooling down ({cd:0.0}s)");
            return;
        }

        double mp = GlobalVars.TryGetValue("player_mp", out var curMp) ? curMp : 0;
        if (mp < sk.MpCost)
        {
            Log($"Not enough MP for {sk.Name}");
            return;
        }

        GlobalVars["player_mp"] = mp - sk.MpCost;
        SkillCooldowns[slotIndex] = Math.Max(0.25f, sk.Cooldown > 0f ? sk.Cooldown : 1.0f);

        var tags = sk.Tags ?? new List<string>();
        var sc = sk.TagScaling ?? new SkillTagScalingConfig();
        bool isRecovery = tags.Contains("Recovery") || sk.Name.Contains("Heal", StringComparison.OrdinalIgnoreCase) || sk.Name.Contains("Mend", StringComparison.OrdinalIgnoreCase);
        bool isMovement = tags.Contains("Movement") || sk.Name.Contains("Dash", StringComparison.OrdinalIgnoreCase);

        if (isRecovery)
        {
            var eval = EvaluateSkillHit(sk, 1f);
            int maxHp = GameSystem.Characters.FirstOrDefault()?.MaxHp ?? Math.Max(100, SystemUi.StartingHp);
            GlobalVars["player_hp"] = Math.Min(maxHp, (GlobalVars.TryGetValue("player_hp", out var hp) ? hp : 0) + eval.Damage);
            SpawnFloatingText(player, $"+{eval.Damage}", "heal");
            if ((tags.Contains("AoE") || tags.Contains("Aura")) && player != null)
            {
                float rad = MathF.Max(72f, sc.AoeRadius > 0 ? sc.AoeRadius : 96f);
                foreach (var ally in Entities.Where(e => !e.Destroyed && e.Tags.Contains("ally")))
                {
                    if (MathF.Sqrt((ally.X - player.X) * (ally.X - player.X) + (ally.Y - player.Y) * (ally.Y - player.Y)) <= rad)
                    {
                        double ahp = ally.LocalNumbers.TryGetValue("hp", out var v) ? v : 60;
                        double amax = ally.LocalNumbers.TryGetValue("max_hp", out var mv) && mv > 0 ? mv : Math.Max(60, ahp);
                        ally.LocalNumbers["hp"] = Math.Min(amax, ahp + eval.Damage);
                        SpawnFloatingText(ally, $"+{eval.Damage}", "heal");
                    }
                }
            }
            _audioManager?.PlaySe("assets/audio/sfx/heal.wav", 0.85f);
            Log($"Cast {sk.Name} (+{eval.Damage} HP)");
        }
        else if (isMovement && player != null)
        {
            float len = MathF.Sqrt(FacingX * FacingX + FacingY * FacingY);
            float dx = len > 0.01f ? FacingX / len : 1f;
            float dy = len > 0.01f ? FacingY / len : 0f;
            float distMove = sc.DashDistance > 0 ? sc.DashDistance : 48f;
            player.X = Math.Clamp(player.X + dx * distMove, 0, Math.Max(0, Map.Width * Map.TileSize - player.Physics.Width));
            player.Y = Math.Clamp(player.Y + dy * distMove, 0, Math.Max(0, Map.Height * Map.TileSize - player.Physics.Height));
            if (tags.Contains("Attack") || tags.Contains("Melee"))
            {
                var eval = EvaluateSkillHit(sk, 1f);
                foreach (var tgt in Entities.Where(e => !e.Destroyed && e.Tags.Contains("enemy")).ToList())
                {
                    if (MathF.Sqrt((tgt.X - player.X) * (tgt.X - player.X) + (tgt.Y - player.Y) * (tgt.Y - player.Y)) <= 84f)
                        ApplyCombatDamage(tgt, eval.Damage, dx * 140f, dy * 140f, eval.IsCrit ? $"{sk.Name} CRIT!" : sk.Name, onHitStatuses: sk.StatusEffects, attacker: player);
                }
            }
            _audioManager?.PlaySe("assets/audio/sfx/dash.wav", 0.85f);
            Log($"Triggered {sk.Name}");
        }
        else if (player != null)
        {
            var comboRes = _comboDirector.TryTrigger(GameSystem.Combos, slot.HotkeyCode, sk.Id);
            float comboMult = comboRes.Accepted && comboRes.Step != null ? comboRes.Step.DamageMultiplier : 1f;
            string? resolvedClipId = !string.IsNullOrWhiteSpace(comboRes.Step?.ClipId)
                ? comboRes.Step!.ClipId
                : sk.ClipId;

            AnimationClipMeta? resolvedClip = !string.IsNullOrWhiteSpace(resolvedClipId)
                ? _spriteMeta?.Clips.FirstOrDefault(c => c.ClipId.Equals(resolvedClipId, StringComparison.OrdinalIgnoreCase))
                : null;

            if (resolvedClip != null)
            {
                bool hasBeatEmUp = _pluginManager?.EnabledPlugins.Any(p =>
                    string.Equals(p.Id, "plugin_beatemup_arpg", StringComparison.OrdinalIgnoreCase)) == true;
                TriggerClipAnimation(player, resolvedClip.ClipId, dealDamage: !hasBeatEmUp, comboDamageMult: comboMult);
            }

            var eval = EvaluateSkillHit(sk, comboMult);
            bool firesProj = tags.Contains("Projectile") || tags.Contains("Nova") || tags.Contains("Chain");

            if (tags.Contains("AoE") && !firesProj)
            {
                float rad = MathF.Max(64f, sc.AoeRadius > 0 ? sc.AoeRadius : 92f);
                foreach (var tgt in Entities.Where(e => !e.Destroyed && e.Tags.Contains("enemy")).ToList())
                {
                    float tdx = tgt.X - player.X;
                    float tdy = tgt.Y - player.Y;
                    float dist = MathF.Sqrt(tdx * tdx + tdy * tdy);
                    if (dist <= rad)
                    {
                        float tlen = MathF.Max(1f, dist);
                        ApplyCombatDamage(tgt, eval.Damage, (tdx / tlen) * 145f, (tdy / tlen) * 145f, eval.IsCrit ? $"{sk.Name} CRIT!" : sk.Name, onHitStatuses: sk.StatusEffects, attacker: player);
                        if (eval.DotDps > 0 && !tgt.Destroyed)
                        {
                            tgt.LocalNumbers["_dotDps"] = eval.DotDps;
                            tgt.LocalNumbers["_dotTimer"] = eval.DotDur;
                            tgt.LocalNumbers["_dotTick"] = 0.5;
                        }
                    }
                }
                _audioManager?.PlaySe("assets/audio/sfx/fire_cast.wav", 0.85f);
                Log($"Cast {sk.Name} AoE{(eval.IsCrit ? " [CRIT!]" : "")}");
            }
            else
            {
                bool hasExplicitFilter = !firesProj && sk.TargetFilter != null &&
                    (!sk.TargetFilter.SelectionMode.Equals("AllInBounds", StringComparison.OrdinalIgnoreCase) ||
                     (sk.TargetFilter.RangePx.HasValue && sk.TargetFilter.RangePx.Value > 0f) ||
                     sk.TargetFilter.Categories.Any(c => !c.Equals("Enemy", StringComparison.OrdinalIgnoreCase)));

                if (hasExplicitFilter && (resolvedClip == null || resolvedClip.HitboxCues.Count == 0))
                {
                    var selected = CombatSystem.SelectTargets(player, Entities, sk.TargetFilter);
                    if (selected.Count == 0)
                        Log($"{sk.Name}: No targets in filter");
                    else
                    {
                        foreach (var tgt in selected)
                        {
                            float tdx = tgt.X - player.X;
                            float tdy = tgt.Y - player.Y;
                            float tlen = MathF.Max(1f, MathF.Sqrt(tdx * tdx + tdy * tdy));
                            ApplyCombatDamage(tgt, eval.Damage, (tdx / tlen) * 140f, (tdy / tlen) * 140f, eval.IsCrit ? $"{sk.Name} CRIT!" : sk.Name, onHitStatuses: sk.StatusEffects, attacker: player);
                        }
                    }
                    _audioManager?.PlaySe("assets/audio/sfx/fire_cast.wav", 0.85f);
                }
                else if (firesProj || resolvedClip == null || resolvedClip.HitboxCues.Count == 0)
                {
                    float len = MathF.Sqrt(FacingX * FacingX + FacingY * FacingY);
                    float dx = len > 0.01f ? FacingX / len : 1f;
                    float dy = len > 0.01f ? FacingY / len : 0f;
                    float baseAngle = MathF.Atan2(dy, dx);
                    int projCount = tags.Contains("Nova") ? Math.Max(8, sc.ProjectileCount > 0 ? sc.ProjectileCount : 8) : Math.Max(1, sc.ProjectileCount > 0 ? sc.ProjectileCount : 1);
                    float projSpeed = MathF.Max(180f, sc.ProjectileSpeed > 0 ? sc.ProjectileSpeed : 320f);
                    for (int pi = 0; pi < projCount; pi++)
                    {
                        float angle = tags.Contains("Nova")
                            ? baseAngle + (pi / (float)projCount) * MathF.PI * 2f
                            : projCount == 1
                                ? baseAngle
                                : baseAngle + (pi - (projCount - 1) * 0.5f) * 0.24f;
                        float vxDir = MathF.Cos(angle);
                        float vyDir = MathF.Sin(angle);
                        var proj = new RuntimeEntity
                        {
                            InstanceId = "proj_" + Guid.NewGuid().ToString("N")[..6],
                            Name = sk.Name,
                            PrefabId = "prefab_totem",
                            X = player.X + player.Physics.Width * 0.5f - 6f + vxDir * 18f,
                            Y = player.Y + player.Physics.Height * 0.5f - 6f + vyDir * 18f,
                            Vx = vxDir * projSpeed,
                            Vy = vyDir * projSpeed,
                            Through = true,
                            Tags = new List<string> { "player_projectile" },
                            Physics = new PhysicsBodyConfig { Width = 12, Height = 12, IsSolid = false, IsStatic = false }
                        };
                        proj.LocalNumbers["ttl"] = 1.25;
                        proj.LocalNumbers["_flatDmg"] = eval.Damage;
                        proj.LocalNumbers["_isCrit"] = eval.IsCrit ? 1 : 0;
                        proj.LocalNumbers["_leechPercent"] = sc.LeechPercent;
                        proj.LocalNumbers["_dotDps"] = eval.DotDps;
                        proj.LocalNumbers["_dotDuration"] = eval.DotDur;
                        proj.LocalNumbers["_pierceLeft"] = sc.PierceCount;
                        proj.LocalNumbers["_chainLeft"] = sc.ChainCount;
                        if (sk.StatusEffects.Count > 0)
                            proj.LocalStrings["_statusAppsJson"] = JsonSerializer.Serialize(sk.StatusEffects, JsonStorage.Options);
                        Entities.Add(proj);
                    }
                    _audioManager?.PlaySe("assets/audio/sfx/fire_cast.wav", 0.85f);
                    Log($"Fired {sk.Name}{(eval.IsCrit ? " [CRIT!]" : "")}");
                }
            }
        }
    }

    public void OpenMenuAtTab(string tabId)
    {
        var enabledTabs = GameSystem.MenuSections.Where(t => t.Enabled).ToList();
        int idx = enabledTabs.FindIndex(t => t.Id.Equals(tabId, StringComparison.OrdinalIgnoreCase));
        if (idx >= 0) MenuTabCursor = idx;
        MenuItemCursor = 0;
        IsInGameMenuOpen = true;
    }

    public void OpenCraftingMenu(string? stationFilter = null)
    {
        CraftingStationFilter = string.IsNullOrWhiteSpace(stationFilter) ? "All" : stationFilter;
        OpenMenuAtTab("crafting");
    }

    public List<GameItemEntry> ResolveCraftableItemCatalog()
    {
        var map = new Dictionary<string, GameItemEntry>(StringComparer.OrdinalIgnoreCase);
        var itemsTable = _database?.Tables.FirstOrDefault(t => t.TableId.Equals("Items", StringComparison.OrdinalIgnoreCase));
        if (itemsTable != null)
        {
            foreach (var row in itemsTable.Rows)
            {
                int.TryParse(row.Values.GetValueOrDefault("price", "0"), out int price);
                int.TryParse(row.Values.GetValueOrDefault("healHp", "0"), out int healHp);
                int.TryParse(row.Values.GetValueOrDefault("healMp", "0"), out int healMp);
                map[row.Id] = new GameItemEntry
                {
                    Id = row.Id,
                    Name = row.Values.TryGetValue("name", out var n) && !string.IsNullOrWhiteSpace(n) ? n : row.Id,
                    Category = row.Values.GetValueOrDefault("category", "Material"),
                    Quantity = 1,
                    HealHp = healHp,
                    HealMp = healMp,
                    Price = price,
                    Description = row.Values.GetValueOrDefault("description", string.Empty)
                };
            }
        }
        foreach (var it in GameSystem.StartingItems)
        {
            map[it.Id] = new GameItemEntry
            {
                Id = it.Id,
                Name = it.Name,
                Category = it.Category,
                Quantity = it.Quantity,
                HealHp = it.HealHp,
                HealMp = it.HealMp,
                Price = it.Price,
                IconIndex = it.IconIndex,
                Description = it.Description,
                CureStatusIds = new List<string>(it.CureStatusIds),
                ApplyStatusEffects = new List<SkillStatusApplication>(it.ApplyStatusEffects)
            };
        }
        foreach (var it in Inventory)
        {
            if (!map.ContainsKey(it.Id))
            {
                map[it.Id] = new GameItemEntry
                {
                    Id = it.Id,
                    Name = it.Name,
                    Category = it.Category,
                    Quantity = it.Quantity,
                    HealHp = it.HealHp,
                    HealMp = it.HealMp,
                    Price = it.Price,
                    Description = it.Description
                };
            }
        }
        return map.Values.ToList();
    }

    public List<CraftingRecipeConfig> ResolveCraftingRecipeCatalog()
    {
        var map = new Dictionary<string, CraftingRecipeConfig>(StringComparer.OrdinalIgnoreCase);
        foreach (var r in GameSystem.CraftingRecipes ?? new List<CraftingRecipeConfig>())
        {
            map[r.Id] = r;
        }
        var table = _database?.Tables.FirstOrDefault(t => t.TableId.Equals("CraftingRecipes", StringComparison.OrdinalIgnoreCase));
        if (table != null)
        {
            foreach (var row in table.Rows)
            {
                int.TryParse(row.Values.GetValueOrDefault("resultQuantity", "1"), out int resQty);
                int.TryParse(row.Values.GetValueOrDefault("goldCost", "0"), out int goldCost);
                int.TryParse(row.Values.GetValueOrDefault("successRatePercent", "100"), out int succ);
                bool unlocked = !row.Values.TryGetValue("unlockedByDefault", out var unl) || !unl.Equals("false", StringComparison.OrdinalIgnoreCase);
                var ings = new List<CraftingIngredient>();
                if (row.Values.TryGetValue("ingredients", out var rawIng) && !string.IsNullOrWhiteSpace(rawIng))
                {
                    foreach (var part in rawIng.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                    {
                        var kv = part.Split(':', StringSplitOptions.TrimEntries);
                        if (kv.Length == 0 || string.IsNullOrWhiteSpace(kv[0])) continue;
                        int qty = kv.Length > 1 && int.TryParse(kv[1], out var q) ? Math.Max(1, q) : 1;
                        ings.Add(new CraftingIngredient { ItemId = kv[0], Quantity = qty });
                    }
                }
                map[row.Id] = new CraftingRecipeConfig
                {
                    Id = row.Id,
                    Name = row.Values.TryGetValue("name", out var nm) && !string.IsNullOrWhiteSpace(nm) ? nm : row.Id,
                    Category = row.Values.GetValueOrDefault("category", "Alchemy"),
                    Station = row.Values.GetValueOrDefault("station", "Alchemy"),
                    ResultItemId = row.Values.GetValueOrDefault("resultItemId", "item_healing_herb"),
                    ResultQuantity = Math.Max(1, resQty),
                    GoldCost = Math.Max(0, goldCost),
                    SuccessRatePercent = Math.Clamp(succ, 1, 100),
                    UnlockedByDefault = unlocked,
                    Description = row.Values.GetValueOrDefault("description", string.Empty),
                    Ingredients = ings
                };
            }
        }
        return map.Values.ToList();
    }

    public List<CraftingRecipeConfig> ResolveFilteredCraftingRecipes()
    {
        var all = ResolveCraftingRecipeCatalog();
        if (string.IsNullOrWhiteSpace(CraftingStationFilter) || CraftingStationFilter.Equals("All", StringComparison.OrdinalIgnoreCase))
            return all;
        return all.Where(r => r.Station.Equals("All", StringComparison.OrdinalIgnoreCase)
            || r.Station.Equals(CraftingStationFilter, StringComparison.OrdinalIgnoreCase)).ToList();
    }

    public int GetOwnedItemQuantity(string itemId) =>
        Inventory.Where(i => i.Id.Equals(itemId, StringComparison.OrdinalIgnoreCase)).Sum(i => Math.Max(0, i.Quantity));

    public bool CanCraftRecipe(CraftingRecipeConfig recipe, out string reason)
    {
        reason = "Ready";
        if (recipe.Ingredients.Count == 0) { reason = "No ingredients"; return false; }
        int gold = (int)Math.Round(GlobalVars.TryGetValue("gold", out var g) ? g : 0);
        if (gold < recipe.GoldCost) { reason = $"Need {recipe.GoldCost}G"; return false; }
        foreach (var ing in recipe.Ingredients)
        {
            int owned = GetOwnedItemQuantity(ing.ItemId);
            if (owned < ing.Quantity)
            {
                reason = $"Missing {ing.ItemId} ({owned}/{ing.Quantity})";
                return false;
            }
        }
        return true;
    }

    public void AddItemToInventory(string itemId, int quantity, string? fallbackName = null)
    {
        if (string.IsNullOrWhiteSpace(itemId) || quantity <= 0) return;
        var existing = Inventory.FirstOrDefault(i => i.EquipmentData == null && i.Id.Equals(itemId, StringComparison.OrdinalIgnoreCase));
        if (existing != null)
        {
            existing.Quantity += quantity;
            return;
        }
        var catalogItem = ResolveCraftableItemCatalog().FirstOrDefault(c => c.Id.Equals(itemId, StringComparison.OrdinalIgnoreCase));
        if (catalogItem != null)
        {
            Inventory.Add(CloneItemEntry(catalogItem, quantity));
        }
        else
        {
            var eqTpl = ResolveEquipmentTemplateCatalog().FirstOrDefault(t => t.Id.Equals(itemId, StringComparison.OrdinalIgnoreCase));
            if (eqTpl != null)
            {
                for (int n = 0; n < quantity; n++)
                {
                    var inst = RollEquipmentInstance(eqTpl);
                    Inventory.Add(EquipmentInstanceToItemEntry(inst));
                }
                return;
            }
            Inventory.Add(new GameItemEntry
            {
                Id = itemId,
                Name = string.IsNullOrWhiteSpace(fallbackName) ? itemId : fallbackName,
                Category = "Material",
                Quantity = quantity
            });
        }
    }

    public void CraftRecipeByIndex(int index)
    {
        var list = ResolveFilteredCraftingRecipes();
        if (index < 0 || index >= list.Count) return;
        CraftRecipe(list[index].Id, 1);
    }

    public bool CraftRecipe(string recipeId, int count = 1)
    {
        var recipe = ResolveCraftingRecipeCatalog().FirstOrDefault(r => r.Id.Equals(recipeId, StringComparison.OrdinalIgnoreCase));
        if (recipe == null)
        {
            Log($"[Crafting] Unknown recipe: {recipeId}");
            return false;
        }
        bool craftedAny = false;
        int times = Math.Max(1, count);
        var pl = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        for (int n = 0; n < times; n++)
        {
            if (!CanCraftRecipe(recipe, out var reason))
            {
                Log($"[Crafting] Cannot craft {recipe.Name}: {reason}");
                break;
            }
            if (recipe.GoldCost > 0)
                GlobalVars["gold"] = Math.Max(0, (GlobalVars.TryGetValue("gold", out var g) ? g : 0) - recipe.GoldCost);
            foreach (var ing in recipe.Ingredients)
            {
                int rem = ing.Quantity;
                for (int i = Inventory.Count - 1; i >= 0 && rem > 0; i--)
                {
                    if (!Inventory[i].Id.Equals(ing.ItemId, StringComparison.OrdinalIgnoreCase)) continue;
                    int take = Math.Min(rem, Inventory[i].Quantity);
                    Inventory[i].Quantity -= take;
                    rem -= take;
                    if (Inventory[i].Quantity <= 0) Inventory.RemoveAt(i);
                }
            }
            bool success = recipe.SuccessRatePercent >= 100 || (_rng.NextDouble() * 100.0 <= recipe.SuccessRatePercent);
            if (success)
            {
                AddItemToInventory(recipe.ResultItemId, recipe.ResultQuantity);
                craftedAny = true;
                _audioManager?.PlaySe("assets/audio/sfx/chime.wav", 0.8f);
                SpawnFloatingText(pl, $"Crafted {recipe.ResultQuantity}x {recipe.Name}", "heal", "#34d399");
                Log($"[Crafting] Crafted {recipe.ResultQuantity}x {recipe.ResultItemId} via {recipe.Name}");
            }
            else
            {
                _audioManager?.PlaySe("assets/audio/sfx/hit.wav", 0.65f);
                SpawnFloatingText(pl, $"Craft Failed!", "damage", "#f87171");
                Log($"[Crafting] Crafting {recipe.Name} failed ({recipe.SuccessRatePercent}%)");
            }
        }
        return craftedAny;
    }

    private string GetHotkeyCode(string actionId, string fallback) =>
        GameSystem.Hud.Hotkeys.FirstOrDefault(h => h.ActionId == actionId)?.KeyCode ?? fallback;

    private static KeyboardKey? MapKeyCode(string? keyCode)
    {
        if (string.IsNullOrWhiteSpace(keyCode)) return null;
        if (keyCode.Length == 4 && keyCode.StartsWith("Key", StringComparison.Ordinal) && keyCode[3] is >= 'A' and <= 'Z')
            return KeyboardKey.A + (keyCode[3] - 'A');
        if (keyCode.Length == 6 && keyCode.StartsWith("Digit", StringComparison.Ordinal) && keyCode[5] is >= '0' and <= '9')
            return KeyboardKey.Zero + (keyCode[5] - '0');
        if (keyCode.StartsWith("F", StringComparison.Ordinal) && int.TryParse(keyCode[1..], out int fn) && fn is >= 1 and <= 12)
            return KeyboardKey.F1 + (fn - 1);
        return keyCode switch
        {
            "Space" => KeyboardKey.Space,
            "Escape" => KeyboardKey.Escape,
            "Enter" => KeyboardKey.Enter,
            "ShiftLeft" => KeyboardKey.LeftShift,
            "ShiftRight" => KeyboardKey.RightShift,
            "Tab" => KeyboardKey.Tab,
            _ => null
        };
    }

    private static bool IsHotkeyPressed(string? keyCode)
    {
        var k = MapKeyCode(keyCode);
        return k.HasValue && Raylib.IsKeyPressed(k.Value);
    }

    private static bool IsHotkeyDown(string? keyCode)
    {
        var k = MapKeyCode(keyCode);
        return k.HasValue && Raylib.IsKeyDown(k.Value);
    }

    private void LoadEntitiesForMap(MapData map)
    {
        Entities.Clear();
        _initialMapEntityIds.Clear();
        _destroyedInitialEntityIds.Clear();
        foreach (var ent in map.Entities)
        {
            _initialMapEntityIds.Add(ent.InstanceId);
            Entities.Add(SpawnFromData(ent));
        }
        SpawnPartyAndPetCompanions();
    }

    private static string ResolveCharacterCombatClass(GameCharacterConfig ch)
    {
        if (!string.IsNullOrWhiteSpace(ch.CombatClass)) return ch.CombatClass;
        string tc = (ch.TitleClass ?? string.Empty).ToLowerInvariant();
        if (tc.Contains("heal") || tc.Contains("cleric")) return "Healer";
        if (tc.Contains("mage") || tc.Contains("scholar") || tc.Contains("arcane")) return "Mage";
        if (tc.Contains("rang") || tc.Contains("arch") || tc.Contains("sniper")) return "Ranger";
        if (tc.Contains("assass") || tc.Contains("rogue")) return "Assassin";
        if (tc.Contains("guard") || tc.Contains("tank") || tc.Contains("paladin")) return "Guardian";
        return "Warrior";
    }

    private void SpawnPartyAndPetCompanions()
    {
        var player = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player == null) return;
        var partyCfg = GameSystem.PartyAiConfig ?? new PartyAiConfig();
        int slotIndex = 0;
        float followDist = MathF.Max(36f, partyCfg.FollowDistance);

        if (partyCfg.DeployPartyCompanions && partyCfg.MaxActiveAllies > 0)
        {
            var allies = GameSystem.Characters
                .Where((ch, idx) => (idx > 0 || string.Equals(ch.RoleType, "Ally", StringComparison.OrdinalIgnoreCase)) && ch.AiEnabled)
                .Take(partyCfg.MaxActiveAllies);
            foreach (var ch in allies)
            {
                string cid = $"ally_{ch.Id}";
                if (Entities.Any(e => e.InstanceId == cid)) continue;
                string cls = ResolveCharacterCombatClass(ch);
                bool isPet = string.Equals(ch.RoleType, "Pet", StringComparison.OrdinalIgnoreCase) || cls.StartsWith("Pet", StringComparison.OrdinalIgnoreCase);
                float ang = (slotIndex + 1) * 1.4f;
                float sx = Math.Clamp(player.X + MathF.Cos(ang) * followDist, 0f, MathF.Max(0f, Map.Width * Map.TileSize - 28f));
                float sy = Math.Clamp(player.Y + MathF.Sin(ang) * followDist, 0f, MathF.Max(0f, Map.Height * Map.TileSize - 28f));
                float size = isPet ? 22f : 28f;
                var ent = new RuntimeEntity
                {
                    InstanceId = cid,
                    Name = ch.Name,
                    PrefabId = isPet ? "prefab_pet" : "prefab_ally",
                    SpriteId = string.IsNullOrWhiteSpace(ch.SpriteId) ? player.SpriteId : ch.SpriteId,
                    IsRuntimeSpawned = true,
                    X = sx,
                    Y = sy,
                    Tags = isPet ? new List<string> { "ally", "pet" } : new List<string> { "ally" },
                    AiCooldown = 0.35f,
                    Physics = new PhysicsBodyConfig { Width = size, Height = size, IsSolid = false, IsStatic = false, GravityScale = 1f },
                    CompanionAi = new CompanionAiRuntime
                    {
                        IsPet = isPet,
                        CombatClass = cls,
                        Tactic = string.IsNullOrWhiteSpace(ch.AiTactic) ? "FollowAndAssist" : ch.AiTactic,
                        PreferredRange = ch.PreferredRange > 0f ? ch.PreferredRange : (cls is "Ranger" or "Mage" or "Healer" ? 160f : 44f),
                        HealThresholdPercent = ch.HealThresholdPercent > 0f ? ch.HealThresholdPercent : 60f,
                        SkillCooldown = ch.SkillCooldown > 0f ? ch.SkillCooldown : 1.4f,
                        Atk = Math.Max(4, ch.Atk),
                        Mat = Math.Max(4, ch.Mat),
                        Spd = Math.Max(4, ch.Spd),
                        SlotIndex = slotIndex
                    }
                };
                ent.LocalNumbers["hp"] = Math.Max(1, ch.Hp > 0 ? ch.Hp : ch.MaxHp);
                ent.LocalNumbers["max_hp"] = Math.Max(1, ch.MaxHp);
                Entities.Add(ent);
                slotIndex++;
            }
        }

        foreach (var pet in GameSystem.Pets.Where(p => p.AutoDeploy))
        {
            string pid = $"pet_{pet.Id}";
            if (Entities.Any(e => e.InstanceId == pid)) continue;
            float ang = (slotIndex + 1) * 1.65f;
            float sx = Math.Clamp(player.X + MathF.Cos(ang) * (followDist * 0.8f), 0f, MathF.Max(0f, Map.Width * Map.TileSize - 22f));
            float sy = Math.Clamp(player.Y + MathF.Sin(ang) * (followDist * 0.8f), 0f, MathF.Max(0f, Map.Height * Map.TileSize - 22f));
            var ent = new RuntimeEntity
            {
                InstanceId = pid,
                Name = pet.Name,
                PrefabId = "prefab_pet",
                SpriteId = pet.SpriteId,
                IsRuntimeSpawned = true,
                X = sx,
                Y = sy,
                Tags = new List<string> { "ally", "pet" },
                AiCooldown = 0.35f,
                Physics = new PhysicsBodyConfig { Width = 22f, Height = 22f, IsSolid = false, IsStatic = false, GravityScale = 1f },
                CompanionAi = new CompanionAiRuntime
                {
                    IsPet = true,
                    CombatClass = pet.CombatClass,
                    Tactic = string.IsNullOrWhiteSpace(pet.Tactic) ? "FollowAndAssist" : pet.Tactic,
                    PreferredRange = pet.PreferredRange > 0f ? pet.PreferredRange : (pet.CombatClass is "PetMage" or "PetSupport" ? 130f : 38f),
                    HealThresholdPercent = pet.HealThresholdPercent > 0f ? pet.HealThresholdPercent : 65f,
                    SkillCooldown = pet.SkillCooldown > 0f ? pet.SkillCooldown : 1.35f,
                    Atk = Math.Max(4, pet.Atk),
                    Mat = Math.Max(4, pet.Mat),
                    Spd = Math.Max(4, pet.Spd),
                    SlotIndex = slotIndex
                }
            };
            ent.LocalNumbers["hp"] = Math.Max(1, pet.Hp > 0 ? pet.Hp : pet.MaxHp);
            ent.LocalNumbers["max_hp"] = Math.Max(1, pet.MaxHp);
            Entities.Add(ent);
            slotIndex++;
        }
    }

    private void PruneDestroyedEntities()
    {
        foreach (var ent in Entities)
        {
            if (ent.Destroyed && _initialMapEntityIds.Contains(ent.InstanceId))
                _destroyedInitialEntityIds.Add(ent.InstanceId);
        }
        Entities.RemoveAll(e => e.Destroyed);
    }

    public CommonEventData? FindCommonEvent(string id) =>
        _commonEvents.FirstOrDefault(c => c.Id == id);

    private RuntimeEntity SpawnFromData(EntityInstanceData data)
    {
        var re = new RuntimeEntity
        {
            InstanceId = data.InstanceId,
            Name = data.Name,
            PrefabId = data.PrefabId,
            SpriteId = data.SpriteId,
            IsRuntimeSpawned = false,
            X = data.X,
            Y = data.Y,
            Tags = new List<string>(data.Tags),
            Physics = new PhysicsBodyConfig
            {
                ColliderType = data.PhysicsOverride.ColliderType,
                Width = data.PhysicsOverride.Width,
                Height = data.PhysicsOverride.Height,
                Radius = data.PhysicsOverride.Radius,
                OffsetX = data.PhysicsOverride.OffsetX,
                OffsetY = data.PhysicsOverride.OffsetY,
                GravityScale = data.PhysicsOverride.GravityScale,
                IsSolid = data.PhysicsOverride.IsSolid,
                IsStatic = data.PhysicsOverride.IsStatic,
                JumpSpeed = data.PhysicsOverride.JumpSpeed,
                CoyoteTime = data.PhysicsOverride.CoyoteTime,
                JumpBuffer = data.PhysicsOverride.JumpBuffer,
                MaxAirJumps = data.PhysicsOverride.MaxAirJumps,
                OneWayDropThrough = data.PhysicsOverride.OneWayDropThrough,
                ZLaneThickness = data.PhysicsOverride.ZLaneThickness,
                GroundShadow = data.PhysicsOverride.GroundShadow,
                PushboxWidth = data.PhysicsOverride.PushboxWidth,
                PushboxHeight = data.PhysicsOverride.PushboxHeight,
                Pushable = data.PhysicsOverride.Pushable,
                AllowFlipFacing = data.PhysicsOverride.AllowFlipFacing,
                CanGuardBack = data.PhysicsOverride.CanGuardBack
            },
            BehaviorId = data.BehaviorId,
            FootOffset = data.FootOffset,
            PointLight = data.PointLight == null ? null : new PointLightConfig
            {
                Enabled = data.PointLight.Enabled,
                Color = data.PointLight.Color,
                Radius = data.PointLight.Radius,
                Intensity = data.PointLight.Intensity,
                FlickerSpeed = data.PointLight.FlickerSpeed,
                FlickerAmount = data.PointLight.FlickerAmount,
                OffsetX = data.PointLight.OffsetX,
                OffsetY = data.PointLight.OffsetY
            },
            EnemyAi = data.EnemyAi,
            LootTable = data.LootTable,
            SpawnX = data.X,
            SpawnY = data.Y,
            AiTargetX = data.X,
            AiTargetY = data.Y
        };

        foreach (var kv in data.InitialLocalVars)
        {
            if (kv.Value.ValueKind == JsonValueKind.Number)
                re.LocalNumbers[kv.Key] = kv.Value.GetDouble();
            else if (kv.Value.ValueKind == JsonValueKind.True || kv.Value.ValueKind == JsonValueKind.False)
                re.LocalNumbers[kv.Key] = kv.Value.GetBoolean() ? 1 : 0;
            else
                re.LocalStrings[kv.Key] = kv.Value.ToString();
        }
        return re;
    }

    public void Update(float dt)
    {
        if (!IsTitleScreen && Raylib.IsKeyPressed(KeyboardKey.F3))
            ShowDebugOverlay = !ShowDebugOverlay;

        if (HandleStartOrMenuInput())
            return;

        PlaySeconds += dt;
        _elapsedSeconds += dt;
        if (_runGunCooldown > 0f)
            _runGunCooldown = MathF.Max(0f, _runGunCooldown - dt);

        // Update screen flash/shake/timer/pictures/particles even during overlays
        UpdateVisualEffects(dt);

        if (TimerRunning && TimerSeconds > 0f)
        {
            TimerSeconds = Math.Max(0f, TimerSeconds - dt);
            if (TimerSeconds <= 0f) TimerRunning = false;
        }

        // Handle blocking overlays
        if (HandleBlockingOverlays(dt))
            return;

        // Decay skill cooldowns & step Combo Director
        _comboDirector.Update(GameSystem.Combos, dt);
        foreach (var slotKey in SkillCooldowns.Keys.ToList())
        {
            float next = SkillCooldowns[slotKey] - dt;
            if (next <= 0f) SkillCooldowns.Remove(slotKey);
            else SkillCooldowns[slotKey] = next;
        }

        if (HitstopTimer > 0f)
        {
            HitstopTimer = MathF.Max(0f, HitstopTimer - dt);
            PruneDestroyedEntities();
            UpdateCamera(dt);
            return;
        }

        string physicsMode = string.IsNullOrWhiteSpace(Map.Physics.Mode) ? "TopDown2D" : Map.Physics.Mode;

        // Player movement, interaction, dash, jump & skill hotkeys
        if (!IsPlayerMovementPaused)
        {
            bool dashHeld = IsHotkeyDown(GetHotkeyCode("dash", "ShiftLeft")) || Raylib.IsKeyDown(KeyboardKey.RightShift);
            string interactCode = GetHotkeyCode("interact", "KeyE");

            foreach (var player in Entities.Where(e => e.Tags.Contains("player") && !e.Destroyed))
            {
                if (player.HitstunTimer > 0f) player.HitstunTimer = MathF.Max(0f, player.HitstunTimer - dt);
                if (player.BlockstunTimer > 0f) player.BlockstunTimer = MathF.Max(0f, player.BlockstunTimer - dt);

                if (physicsMode == "ArenaFighter2D")
                {
                    var opponent = Entities.FirstOrDefault(e => e != player && !e.Destroyed && e.Tags.Contains("enemy"));
                    if (opponent != null && player.Physics.AllowFlipFacing != false)
                    {
                        player.FacingSign = opponent.X >= player.X ? 1 : -1;
                        FacingX = player.FacingSign;
                        FacingY = 0f;
                    }
                }

                var playerMod = AggregateStatusModifiers(player.Statuses);
                float speed = (player.LocalNumbers.TryGetValue("speed", out var s) ? (float)s : 165f) *
                              (dashHeld ? 1.65f : 1f) *
                              (playerMod.PreventsMovement ? 0f : playerMod.MoveSpeedMult);
                float ix = 0f, iy = 0f;
                if (!playerMod.PreventsMovement)
                {
                    if (Raylib.IsKeyDown(KeyboardKey.A) || Raylib.IsKeyDown(KeyboardKey.Left)) ix -= 1f;
                    if (Raylib.IsKeyDown(KeyboardKey.D) || Raylib.IsKeyDown(KeyboardKey.Right)) ix += 1f;
                    if (Raylib.IsKeyDown(KeyboardKey.W) || Raylib.IsKeyDown(KeyboardKey.Up)) iy -= 1f;
                    if (Raylib.IsKeyDown(KeyboardKey.S) || Raylib.IsKeyDown(KeyboardKey.Down)) iy += 1f;
                }

                _motionTracker.RecordDirection(ix, iy, player.FacingSign, _elapsedSeconds);

                if (physicsMode == "ArenaFighter2D")
                {
                    player.IsGuarding = !playerMod.PreventsAction && player.Physics.CanGuardBack != false &&
                        ((player.FacingSign > 0 && ix < -0.1f) || (player.FacingSign < 0 && ix > 0.1f));
                }
                else
                {
                    player.IsGuarding = false;
                }

                if (player.HitstunTimer > 0f || player.BlockstunTimer > 0f || playerMod.PreventsMovement)
                {
                    ix = 0f;
                    iy = 0f;
                }

                if (physicsMode is "SidePlatformer2D" or "ArenaFighter2D")
                {
                    if (ix != 0f && physicsMode != "ArenaFighter2D")
                    {
                        player.FacingSign = ix > 0 ? 1 : -1;
                        FacingX = player.FacingSign;
                        FacingY = 0f;
                    }
                    player.Vx = player.HitstunTimer > 0f ? player.Vx * 0.9f : ix * speed;
                    if (Raylib.IsKeyPressed(KeyboardKey.Space) || Raylib.IsKeyPressed(KeyboardKey.W) || Raylib.IsKeyPressed(KeyboardKey.Up) || Raylib.IsKeyPressed(KeyboardKey.K))
                    {
                        player.JumpBufferTimer = player.Physics.JumpBuffer ?? 0.12f;
                    }
                }
                else
                {
                    if (ix != 0 && iy != 0) { ix *= 0.7071f; iy *= 0.7071f; }
                    if (ix != 0f || iy != 0f)
                    {
                        FacingX = ix;
                        FacingY = iy;
                        if (MathF.Abs(ix) > 0.05f) player.FacingSign = ix > 0 ? 1 : -1;
                    }
                    if (player.HitstunTimer <= 0f)
                    {
                        player.Vx = ix * speed;
                        player.Vy = iy * (physicsMode == "BeltScroller25D" ? speed * 0.72f : speed);
                    }
                    if (physicsMode == "BeltScroller25D" && (Raylib.IsKeyPressed(KeyboardKey.Space) || Raylib.IsKeyPressed(KeyboardKey.K)))
                    {
                        player.JumpBufferTimer = player.Physics.JumpBuffer ?? 0.12f;
                    }
                }

                if (!Coroutine.IsRunning && IsHotkeyPressed(interactCode))
                {
                    TriggerNearbyInteraction(player);
                }
            }

            if (!Coroutine.IsRunning)
            {
                var actionPlayer = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
                bool playerActionLocked = actionPlayer != null && AggregateStatusModifiers(actionPlayer.Statuses).PreventsAction;

                foreach (var slot in GameSystem.Hud.SkillSlots)
                {
                    if (IsHotkeyPressed(slot.HotkeyCode))
                        TriggerSkillSlot(slot.SlotIndex);
                }

                string activeKit = _pluginManager?.ActiveGenreKit ?? string.Empty;
                bool runGunActive = string.Equals(activeKit, "RunAndGun_Contra", StringComparison.OrdinalIgnoreCase) ||
                                    (_pluginManager?.GetPluginConfig("plugin_kit_rungun_contra")?.Enabled == true);
                bool isFighter = string.Equals(physicsMode, "ArenaFighter2D", StringComparison.OrdinalIgnoreCase) ||
                                 string.Equals(activeKit, "Fighter_MUGEN", StringComparison.OrdinalIgnoreCase);

                bool attackPressed = Raylib.IsKeyPressed(KeyboardKey.J) || Raylib.IsKeyPressed(KeyboardKey.F);
                bool attackHeld = runGunActive && (Raylib.IsKeyDown(KeyboardKey.J) || Raylib.IsKeyDown(KeyboardKey.F));

                if ((attackPressed || attackHeld) && !playerActionLocked)
                {
                    string keyCode = (Raylib.IsKeyPressed(KeyboardKey.J) || Raylib.IsKeyDown(KeyboardKey.J)) ? "KeyJ" : "KeyF";
                    var player = actionPlayer;
                    if (player != null)
                    {
                        if (attackPressed)
                            _motionTracker.RecordButton("J", _elapsedSeconds);

                        if (attackPressed && isFighter && _motionTracker.MatchesCommand("236+J", _elapsedSeconds))
                        {
                            _motionTracker.ConsumeButton("J");
                            int fDir = player.FacingSign >= 0 ? 1 : -1;
                            var qcfProj = new RuntimeEntity
                            {
                                InstanceId = "qcf_" + Guid.NewGuid().ToString("N")[..6],
                                Name = "Hadouken Wave",
                                PrefabId = "prefab_fireball",
                                X = player.X + player.Physics.Width * 0.5f + fDir * 18f,
                                Y = player.Y + player.Physics.Height * 0.45f - 8f,
                                Vx = fDir * 420f,
                                Vy = 0f,
                                Z = player.Z,
                                Through = true,
                                Tags = new List<string> { "player_projectile" },
                                Physics = new PhysicsBodyConfig { Width = 18, Height = 18, IsSolid = false, IsStatic = false, Pushable = false }
                            };
                            qcfProj.LocalNumbers["ttl"] = 1.6;
                            qcfProj.LocalNumbers["_comboMult"] = 1.75;
                            Entities.Add(qcfProj);
                            TriggerClipAnimation(player, "clip_hero_slash", dealDamage: false, comboDamageMult: 1.75f);
                            _audioManager?.PlaySe("assets/audio/sfx/fire_cast.wav", 0.9f);
                            Log("SPECIAL 236+J (QCF Hadouken)!");
                        }
                        else if (attackPressed && isFighter && _motionTracker.MatchesCommand("214+J", _elapsedSeconds))
                        {
                            _motionTracker.ConsumeButton("J");
                            int fDir = player.FacingSign >= 0 ? 1 : -1;
                            player.Vx = fDir * 260f;
                            TriggerClipAnimation(player, "clip_hero_slash", dealDamage: true, comboDamageMult: 1.5f);
                            _audioManager?.PlaySe("assets/audio/sfx/slash.wav", 0.85f);
                            Log("SPECIAL 214+J (Back-QCF Strike)!");
                        }
                        else if (runGunActive && _runGunCooldown <= 0f)
                        {
                            var rgCfg = _pluginManager?.GetPluginConfig("plugin_kit_rungun_contra");
                            float cooldown = (rgCfg?.Parameters != null &&
                                              rgCfg.Parameters.TryGetValue("fireCooldown", out var cdRaw) &&
                                              float.TryParse(cdRaw, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsedCd))
                                ? Math.Clamp(parsedCd, 0.05f, 1.0f)
                                : 0.14f;
                            float bulletSpeed = (rgCfg?.Parameters != null &&
                                                 rgCfg.Parameters.TryGetValue("bulletSpeed", out var spdRaw) &&
                                                 float.TryParse(spdRaw, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsedSpd))
                                ? Math.Clamp(parsedSpd, 200f, 1200f)
                                : 520f;
                            _runGunCooldown = cooldown;

                            float aimX = 0f, aimY = 0f;
                            if (Raylib.IsKeyDown(KeyboardKey.A) || Raylib.IsKeyDown(KeyboardKey.Left)) aimX -= 1f;
                            if (Raylib.IsKeyDown(KeyboardKey.D) || Raylib.IsKeyDown(KeyboardKey.Right)) aimX += 1f;
                            if (Raylib.IsKeyDown(KeyboardKey.W) || Raylib.IsKeyDown(KeyboardKey.Up)) aimY -= 1f;
                            if (Raylib.IsKeyDown(KeyboardKey.S) || Raylib.IsKeyDown(KeyboardKey.Down)) aimY += 1f;
                            if (aimX == 0f && aimY == 0f) aimX = player.FacingSign >= 0 ? 1f : -1f;
                            float alen = MathF.Max(0.001f, MathF.Sqrt(aimX * aimX + aimY * aimY));
                            float nx = aimX / alen;
                            float ny = aimY / alen;

                            var bullet = new RuntimeEntity
                            {
                                InstanceId = "bullet_" + Guid.NewGuid().ToString("N")[..6],
                                Name = "Contra Round",
                                PrefabId = "prefab_fireball",
                                X = player.X + player.Physics.Width * 0.5f - 5f + nx * 14f,
                                Y = player.Y + player.Physics.Height * 0.45f - 5f + ny * 14f,
                                Vx = nx * bulletSpeed,
                                Vy = ny * bulletSpeed,
                                Z = player.Z,
                                Through = true,
                                Tags = new List<string> { "player_projectile" },
                                Physics = new PhysicsBodyConfig { Width = 10, Height = 10, IsSolid = false, IsStatic = false, Pushable = false }
                            };
                            bullet.LocalNumbers["ttl"] = 1.4;
                            bullet.LocalNumbers["_comboMult"] = 0.9;
                            Entities.Add(bullet);
                            _audioManager?.PlaySe("assets/audio/sfx/slash.wav", 0.7f);
                            Log($"8-Way Fire ({MathF.Round(aimX)},{MathF.Round(aimY)})");
                        }
                        else if (attackPressed)
                        {
                            bool hasBeatEmUp = _pluginManager?.EnabledPlugins.Any(p =>
                                string.Equals(p.Id, "plugin_beatemup_arpg", StringComparison.OrdinalIgnoreCase)) == true;
                            var comboRes = _comboDirector.TryTrigger(GameSystem.Combos, keyCode);
                            if (comboRes.Accepted && comboRes.Step != null)
                            {
                                var stepSk = GameSystem.Skills.FirstOrDefault(s => s.Id == comboRes.Step.SkillId);
                                string clipId = !string.IsNullOrWhiteSpace(comboRes.Step.ClipId)
                                    ? comboRes.Step.ClipId!
                                    : (!string.IsNullOrWhiteSpace(stepSk?.ClipId) ? stepSk.ClipId! : "clip_hero_slash");
                                TriggerClipAnimation(player, clipId, dealDamage: !hasBeatEmUp, comboDamageMult: comboRes.Step.DamageMultiplier);
                                if (!string.IsNullOrWhiteSpace(_comboDirector.StatusLabel))
                                    Log(_comboDirector.StatusLabel);
                            }
                            else if (string.IsNullOrEmpty(_comboDirector.ActiveComboId) &&
                                     _comboDirector.FinisherCooldownTimer <= 0f &&
                                     string.IsNullOrEmpty(player.ActiveClipId))
                            {
                                TriggerClipAnimation(player, "clip_hero_slash", dealDamage: !hasBeatEmUp);
                            }
                            else if (!comboRes.Accepted && !string.IsNullOrWhiteSpace(comboRes.Reason))
                            {
                                Log(comboRes.Reason);
                            }
                        }
                    }
                }
            }
        }
        else
        {
            foreach (var player in Entities.Where(e => e.Tags.Contains("player") && !e.Destroyed))
            {
                player.Vx = 0f;
                player.Vy = 0f;
            }
        }

        // Step active frame-by-frame clip animations & hitbox/SFX/particle frame events
        foreach (var ent in Entities.ToList())
        {
            if (!ent.Destroyed)
                StepEntityAnimation(ent, dt);
        }

        // Dispatch Plugin OnUpdate + Registered GameplaySystems (can override player Vx/Vy or toggle IsPlayerMovementPaused)
        _pluginManager?.DispatchUpdate(dt, this);

        if (IsPlayerMovementPaused)
        {
            PruneDestroyedEntities();
            UpdateCamera(dt);
            return;
        }

        // 1. Evaluate Immediate triggers & MoveRoutes
        var snapshot = Entities.ToList();
        foreach (var entity in snapshot)
        {
            if (entity.Destroyed) continue;
            var page = ResolveActivePage(entity);
            entity.ActivePageIndex = page?.PageIndex ?? -1;

            if (page != null)
            {
                foreach (var trigger in page.Triggers.Where(t => t.TriggerType == "EveryFrame"))
                {
                    ExecuteImmediateBlock(trigger.Commands, entity, null, dt);
                }
            }

            ProcessEntityMoveRoute(entity, dt);
        }

        // 1b. Tick Stack-based CoroutineInterpreter
        Coroutine.Update(dt, this);

        // 1c. Step Enemy Tactical AI & Party/Pet Class Combat AI
        StepEnemyAI(dt);
        StepCompanionClassAI(dt);

        // 2. Integrate Physics & Tile Collisions (2D / Platformer / 2.5D Z-Axis / Pushboxes)
        foreach (var entity in Entities.Where(e => !e.Destroyed && !e.Physics.IsStatic))
        {
            if (entity.HitstunTimer > 0f && !entity.Tags.Contains("player"))
                entity.HitstunTimer = MathF.Max(0f, entity.HitstunTimer - dt);
            if (entity.BlockstunTimer > 0f && !entity.Tags.Contains("player"))
                entity.BlockstunTimer = MathF.Max(0f, entity.BlockstunTimer - dt);

            if (physicsMode == "BeltScroller25D")
            {
                if (entity.JumpBufferTimer > 0f)
                {
                    entity.JumpBufferTimer = MathF.Max(0f, entity.JumpBufferTimer - dt);
                    if (entity.Z <= 0.5f && entity.Vz <= 0f)
                    {
                        entity.Vz = MathF.Abs(entity.Physics.JumpSpeed ?? 420f);
                        entity.Grounded = false;
                        entity.JumpBufferTimer = 0f;
                    }
                }

                float gravZ = Map.Physics.GravityY > 10f ? Map.Physics.GravityY : 920f;
                if (entity.Z > 0f || entity.Vz > 0f)
                {
                    entity.Vz -= gravZ * dt;
                    entity.Z += entity.Vz * dt;
                    if (entity.Z <= 0f)
                    {
                        entity.Z = 0f;
                        entity.Vz = 0f;
                        entity.Grounded = true;
                    }
                    else
                    {
                        entity.Grounded = false;
                    }
                }
            }
            else if (physicsMode is "SidePlatformer2D" or "ArenaFighter2D")
            {
                float grav = (Map.Physics.GravityY > 10f ? Map.Physics.GravityY : 980f) *
                             (entity.Physics.GravityScale > 0.01f ? entity.Physics.GravityScale : 1f);
                entity.Vy += grav * dt;

                if (entity.Grounded)
                {
                    entity.CoyoteTimer = entity.Physics.CoyoteTime ?? 0.1f;
                    entity.AirJumpsUsed = 0;
                }
                else if (entity.CoyoteTimer > 0f)
                {
                    entity.CoyoteTimer = MathF.Max(0f, entity.CoyoteTimer - dt);
                }

                if (entity.JumpBufferTimer > 0f)
                {
                    entity.JumpBufferTimer = MathF.Max(0f, entity.JumpBufferTimer - dt);
                    float jumpVel = -MathF.Abs(entity.Physics.JumpSpeed ?? 390f);
                    int maxAir = entity.Physics.MaxAirJumps ?? 1;
                    if (entity.Grounded || entity.CoyoteTimer > 0f)
                    {
                        entity.Vy = jumpVel;
                        entity.Grounded = false;
                        entity.CoyoteTimer = 0f;
                        entity.JumpBufferTimer = 0f;
                    }
                    else if (entity.AirJumpsUsed < maxAir)
                    {
                        entity.Vy = jumpVel * 0.92f;
                        entity.AirJumpsUsed++;
                        entity.JumpBufferTimer = 0f;
                    }
                }
            }
            else
            {
                entity.Vx += Map.Physics.GravityX * entity.Physics.GravityScale * dt;
                entity.Vy += Map.Physics.GravityY * entity.Physics.GravityScale * dt;
            }

            float nextX = entity.X + entity.Vx * dt;
            if (entity.Through || !CollidesWithSolidTile(entity, nextX, entity.Y))
                entity.X = nextX;
            else
                entity.Vx = 0;

            float nextY = entity.Y + entity.Vy * dt;
            if (entity.Through || !CollidesWithSolidTile(entity, entity.X, nextY))
            {
                entity.Y = nextY;
                if (physicsMode is "SidePlatformer2D" or "ArenaFighter2D")
                {
                    float floorTop = (Map.Physics.FloorY > 0f ? Map.Physics.FloorY : Map.Height * Map.TileSize) - entity.Physics.Height;
                    if (physicsMode == "ArenaFighter2D" && entity.Y >= floorTop)
                    {
                        entity.Y = floorTop;
                        entity.Vy = 0f;
                        entity.Grounded = true;
                    }
                    else
                    {
                        entity.Grounded = false;
                    }
                }
            }
            else
            {
                if (entity.Vy > 0f && physicsMode is "SidePlatformer2D" or "ArenaFighter2D")
                    entity.Grounded = true;
                entity.Vy = 0;
            }

            float maxW = Map.Width * Map.TileSize - entity.Physics.Width;
            float maxH = Map.Height * Map.TileSize - entity.Physics.Height;
            bool loopXAxis = IsLoopX();
            bool loopYAxis = IsLoopY();
            bool hasAutoRoll = !string.Equals(Map.Camera.AutoScrollMode, "none", StringComparison.OrdinalIgnoreCase) &&
                               !string.IsNullOrWhiteSpace(Map.Camera.AutoScrollMode);
            if (loopXAxis && Map.Width * Map.TileSize > 0)
            {
                if (!entity.Tags.Contains("player") || !hasAutoRoll || !Map.Camera.ConstrainPlayerInAutoScroll)
                    entity.X = WrapCoord(entity.X, Map.Width * Map.TileSize);
            }
            else
            {
                entity.X = Math.Clamp(entity.X, 0, Math.Max(0, maxW));
            }
            if (loopYAxis && Map.Height * Map.TileSize > 0)
            {
                if (!entity.Tags.Contains("player") || !hasAutoRoll || !Map.Camera.ConstrainPlayerInAutoScroll)
                    entity.Y = WrapCoord(entity.Y, Map.Height * Map.TileSize);
            }
            else
            {
                entity.Y = Math.Clamp(entity.Y, 0, Math.Max(0, maxH));
            }
        }

        // Pushbox separation for Fighting / Beat'em Up arenas
        if (physicsMode == "ArenaFighter2D" || Map.Physics.EnablePushboxes)
        {
            var actors = Entities.Where(e =>
                !e.Destroyed &&
                !e.Physics.IsStatic &&
                (e.Physics.Pushable ?? true) &&
                !e.Tags.Contains("projectile") &&
                !e.Tags.Contains("player_projectile") &&
                (e.Tags.Contains("player") || e.Tags.Contains("enemy"))).ToList();
            for (int i = 0; i < actors.Count; i++)
            {
                for (int j = i + 1; j < actors.Count; j++)
                {
                    var a = actors[i];
                    var b = actors[j];
                    float aw = a.Physics.PushboxWidth ?? a.Physics.Width;
                    float bw = b.Physics.PushboxWidth ?? b.Physics.Width;
                    float ah = a.Physics.PushboxHeight ?? a.Physics.Height;
                    float bh = b.Physics.PushboxHeight ?? b.Physics.Height;
                    float acx = a.X + a.Physics.Width * 0.5f;
                    float bcx = b.X + b.Physics.Width * 0.5f;
                    float acy = a.Y + a.Physics.Height * 0.5f;
                    float bcy = b.Y + b.Physics.Height * 0.5f;
                    float overlapX = (aw + bw) * 0.5f - MathF.Abs(acx - bcx);
                    float overlapY = (ah + bh) * 0.5f - MathF.Abs(acy - bcy);
                    if (overlapX > 0f && overlapY > 0f)
                    {
                        float push = overlapX * 0.5f + 0.25f;
                        float sign = acx <= bcx ? -1f : 1f;
                        float maxAx = MathF.Max(0f, Map.Width * Map.TileSize - a.Physics.Width);
                        float maxBx = MathF.Max(0f, Map.Width * Map.TileSize - b.Physics.Width);
                        a.X = Math.Clamp(a.X + sign * push, 0f, maxAx);
                        b.X = Math.Clamp(b.X - sign * push, 0f, maxBx);
                    }
                }
            }
        }

        // Tick DoT & Custom Status Effects (Poison / Burn / Stun / Freeze) on all entities
        StepAllEntityStatuses(dt);
        foreach (var enDot in Entities.Where(e => !e.Destroyed && e.Tags.Contains("enemy")).ToList())
        {
            if (enDot.LocalNumbers.TryGetValue("_dotTimer", out var dTimer) && dTimer > 0 &&
                enDot.LocalNumbers.TryGetValue("_dotDps", out var dDps) && dDps > 0)
            {
                enDot.LocalNumbers["_dotTimer"] = Math.Max(0, dTimer - dt);
                double nextTick = (enDot.LocalNumbers.TryGetValue("_dotTick", out var dtck) ? dtck : 0.5) - dt;
                if (nextTick <= 0)
                {
                    nextTick = 0.5;
                    int tickDmg = Math.Max(1, (int)Math.Round(dDps * 0.5));
                    ApplyCombatDamage(enDot, tickDmg, 0f, 0f, "DoT");
                }
                enDot.LocalNumbers["_dotTick"] = nextTick;
            }
        }

        // Decay projectile lifetimes
        foreach (var proj in Entities.Where(e => e.Tags.Contains("player_projectile") && !e.Destroyed))
        {
            if (proj.LocalNumbers.TryGetValue("ttl", out var ttl))
            {
                ttl -= dt;
                proj.LocalNumbers["ttl"] = ttl;
                if (ttl <= 0) proj.Destroyed = true;
            }
        }

        // 3. Entity-to-Entity Collision
        var live = Entities.Where(e => !e.Destroyed).ToList();
        for (int i = 0; i < live.Count; i++)
        {
            for (int j = i + 1; j < live.Count; j++)
            {
                if (CheckOverlap(live[i], live[j]))
                {
                    var a = live[i];
                    var b = live[j];
                    RuntimeEntity? proj = null;
                    RuntimeEntity? enemy = null;
                    if (a.Tags.Contains("player_projectile") && b.Tags.Contains("enemy"))
                    {
                        proj = a;
                        enemy = b;
                    }
                    else if (b.Tags.Contains("player_projectile") && a.Tags.Contains("enemy"))
                    {
                        proj = b;
                        enemy = a;
                    }

                    if (proj != null && enemy != null && !proj.Destroyed && !enemy.Destroyed)
                    {
                        string hitIds = proj.LocalStrings.TryGetValue("_hitIds", out var hi) ? hi : string.Empty;
                        if (hitIds.Split(',').Contains(enemy.InstanceId)) continue;
                        bool zValid = physicsMode != "BeltScroller25D" ||
                                      CombatSystem.IsWithinZLane(proj, enemy, Map.Physics.ZLaneThickness);
                        if (zValid)
                        {
                            proj.LocalStrings["_hitIds"] = string.IsNullOrEmpty(hitIds) ? enemy.InstanceId : $"{hitIds},{enemy.InstanceId}";
                            int dmg;
                            if (proj.LocalNumbers.TryGetValue("_flatDmg", out var fd) && fd > 0)
                            {
                                dmg = Math.Max(1, (int)MathF.Round((float)fd));
                            }
                            else
                            {
                                double mult = proj.LocalNumbers.TryGetValue("_comboMult", out var cm) ? cm : 1.4;
                                int baseAtk = GameSystem.Characters.FirstOrDefault()?.Atk ?? 24;
                                dmg = Math.Max(1, (int)MathF.Round((float)(baseAtk * mult)));
                            }
                            bool isCrit = proj.LocalNumbers.TryGetValue("_isCrit", out var crv) && crv > 0;
                            var projPl = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
                            List<SkillStatusApplication>? pApps = null;
                            if (proj.LocalStrings.TryGetValue("_statusAppsJson", out var sJson) && !string.IsNullOrWhiteSpace(sJson))
                            {
                                try { pApps = JsonSerializer.Deserialize<List<SkillStatusApplication>>(sJson, JsonStorage.Options); } catch { }
                            }
                            ApplyCombatDamage(enemy, dmg, proj.Vx * 0.35f, proj.Vy * 0.35f, isCrit ? $"{proj.Name} [CRIT]" : proj.Name, onHitStatuses: pApps, attacker: projPl);

                            if (proj.LocalNumbers.TryGetValue("_leechPercent", out var lpct) && lpct > 0)
                            {
                                int maxHpCap = GameSystem.Characters.FirstOrDefault()?.MaxHp ?? Math.Max(100, SystemUi.StartingHp);
                                int leechHeal = Math.Max(1, (int)Math.Round(dmg * lpct / 100.0));
                                GlobalVars["player_hp"] = Math.Min(maxHpCap, (GlobalVars.TryGetValue("player_hp", out var curHp) ? curHp : 0) + leechHeal);
                                SpawnFloatingText(projPl, $"+{leechHeal}", "heal");
                            }
                            if (proj.LocalNumbers.TryGetValue("_dotDps", out var ddps) && ddps > 0 && !enemy.Destroyed)
                            {
                                enemy.LocalNumbers["_dotDps"] = ddps;
                                enemy.LocalNumbers["_dotTimer"] = proj.LocalNumbers.TryGetValue("_dotDuration", out var ddur) ? ddur : 3.5;
                                enemy.LocalNumbers["_dotTick"] = 0.5;
                            }

                            int pierceLeft = proj.LocalNumbers.TryGetValue("_pierceLeft", out var plv) ? (int)plv : 0;
                            int chainLeft = proj.LocalNumbers.TryGetValue("_chainLeft", out var clv) ? (int)clv : 0;
                            if (pierceLeft > 0)
                            {
                                proj.LocalNumbers["_pierceLeft"] = pierceLeft - 1;
                            }
                            else if (chainLeft > 0)
                            {
                                var updatedHits = proj.LocalStrings["_hitIds"].Split(',');
                                var nextChain = live.FirstOrDefault(cand =>
                                    !cand.Destroyed &&
                                    cand.Tags.Contains("enemy") &&
                                    !updatedHits.Contains(cand.InstanceId) &&
                                    MathF.Sqrt((cand.X - enemy.X) * (cand.X - enemy.X) + (cand.Y - enemy.Y) * (cand.Y - enemy.Y)) <= 190f);
                                if (nextChain != null)
                                {
                                    proj.LocalNumbers["_chainLeft"] = chainLeft - 1;
                                    float spd = MathF.Max(200f, MathF.Sqrt(proj.Vx * proj.Vx + proj.Vy * proj.Vy));
                                    float cdx = nextChain.X - enemy.X;
                                    float cdy = nextChain.Y - enemy.Y;
                                    float clen = MathF.Max(1f, MathF.Sqrt(cdx * cdx + cdy * cdy));
                                    proj.Vx = (cdx / clen) * spd;
                                    proj.Vy = (cdy / clen) * spd;
                                }
                                else proj.Destroyed = true;
                            }
                            else proj.Destroyed = true;
                        }
                    }
                    else
                    {
                        RuntimeEntity? eProj = null;
                        RuntimeEntity? ally = null;
                        if (a.Tags.Contains("projectile") && !a.Tags.Contains("player_projectile") && b.Tags.Contains("ally"))
                        {
                            eProj = a;
                            ally = b;
                        }
                        else if (b.Tags.Contains("projectile") && !b.Tags.Contains("player_projectile") && a.Tags.Contains("ally"))
                        {
                            eProj = b;
                            ally = a;
                        }
                        if (eProj != null && ally != null && !eProj.Destroyed && !ally.Destroyed)
                        {
                            eProj.Destroyed = true;
                            List<SkillStatusApplication>? eApps = null;
                            if (eProj.LocalStrings.TryGetValue("_onHitStatusesJson", out var ej) && !string.IsNullOrWhiteSpace(ej))
                            {
                                try { eApps = JsonSerializer.Deserialize<List<SkillStatusApplication>>(ej, JsonStorage.Options); } catch { }
                            }
                            ApplyCombatDamage(ally, 9, eProj.Vx * 0.25f, eProj.Vy * 0.25f, "Enemy Shot", onHitStatuses: eApps);
                        }
                        else
                        {
                            RuntimeEntity? pProjEnemy = null;
                            RuntimeEntity? pTarget = null;
                            if (a.Tags.Contains("projectile") && !a.Tags.Contains("player_projectile") && b.Tags.Contains("player"))
                            {
                                pProjEnemy = a;
                                pTarget = b;
                            }
                            else if (b.Tags.Contains("projectile") && !b.Tags.Contains("player_projectile") && a.Tags.Contains("player"))
                            {
                                pProjEnemy = b;
                                pTarget = a;
                            }
                            if (pProjEnemy != null && pTarget != null && !pProjEnemy.Destroyed && !pTarget.Destroyed)
                            {
                                pProjEnemy.Destroyed = true;
                                List<SkillStatusApplication>? pApps2 = null;
                                if (pProjEnemy.LocalStrings.TryGetValue("_onHitStatusesJson", out var pj) && !string.IsNullOrWhiteSpace(pj))
                                {
                                    try { pApps2 = JsonSerializer.Deserialize<List<SkillStatusApplication>>(pj, JsonStorage.Options); } catch { }
                                }
                                ApplyCombatDamage(pTarget, 10, pProjEnemy.Vx * 0.25f, pProjEnemy.Vy * 0.25f, "Enemy Shot", onHitStatuses: pApps2);
                            }
                        }
                    }
                    FireOnCollide(a, b, dt);
                    FireOnCollide(b, a, dt);
                    _pluginManager?.DispatchEntityCollide(a, b, this);
                }
            }
        }

        PruneDestroyedEntities();
        UpdateCamera(dt);
    }

    private bool IsAutoScrollX() =>
        string.Equals(Map.Camera.AutoScrollMode, "horizontal", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(Map.Camera.AutoScrollMode, "both", StringComparison.OrdinalIgnoreCase);

    private bool IsAutoScrollY() =>
        string.Equals(Map.Camera.AutoScrollMode, "vertical", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(Map.Camera.AutoScrollMode, "both", StringComparison.OrdinalIgnoreCase);

    private bool IsLoopX() =>
        string.Equals(Map.Camera.ScrollLoopMode, "horizontal", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(Map.Camera.ScrollLoopMode, "both", StringComparison.OrdinalIgnoreCase);

    private bool IsLoopY() =>
        string.Equals(Map.Camera.ScrollLoopMode, "vertical", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(Map.Camera.ScrollLoopMode, "both", StringComparison.OrdinalIgnoreCase);

    private static float WrapCoord(float value, float span)
    {
        if (span <= 0f) return value;
        float mod = value % span;
        return mod < 0f ? mod + span : mod;
    }

    public void ResetCameraToPlayer(int viewW = 800, int viewH = 544)
    {
        int mapPixelW = Map.Width * Map.TileSize;
        int mapPixelH = Map.Height * Map.TileSize;
        int vw = Math.Min(viewW, mapPixelW);
        int vh = Math.Min(viewH, mapPixelH);
        var cfg = Map.Camera;
        bool loopX = IsLoopX();
        bool loopY = IsLoopY();
        var player = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player != null && cfg.FollowTarget == "player")
        {
            CameraTargetX = player.X + player.Physics.Width * 0.5f - vw * 0.5f;
            CameraTargetY = player.Y + player.Physics.Height * 0.5f - vh * 0.5f;
        }
        else
        {
            CameraTargetX = 0f;
            CameraTargetY = 0f;
        }

        if (cfg.ClampToMapBounds)
        {
            if (!loopX) CameraTargetX = Math.Clamp(CameraTargetX, 0f, Math.Max(0f, mapPixelW - vw));
            if (!loopY) CameraTargetY = Math.Clamp(CameraTargetY, 0f, Math.Max(0f, mapPixelH - vh));
        }
        CameraX = CameraTargetX;
        CameraY = CameraTargetY;
        ComputeRenderCamera(vw, vh, mapPixelW, mapPixelH);
    }

    public void UpdateCamera(float dt, int viewW = 800, int viewH = 544)
    {
        int mapPixelW = Map.Width * Map.TileSize;
        int mapPixelH = Map.Height * Map.TileSize;
        int vw = Math.Min(viewW, mapPixelW);
        int vh = Math.Min(viewH, mapPixelH);
        var cfg = Map.Camera;
        bool autoX = IsAutoScrollX();
        bool autoY = IsAutoScrollY();
        bool loopX = IsLoopX();
        bool loopY = IsLoopY();

        var player = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (autoX)
        {
            CameraTargetX += cfg.AutoScrollSpeedX * dt;
        }
        else if (player != null && cfg.FollowTarget == "player")
        {
            float tx = player.X + player.Physics.Width * 0.5f + FacingX * cfg.LookAheadX;
            if (cfg.DeadzoneEnabled)
            {
                float halfW = Math.Max(0f, cfg.DeadzoneWidth) * 0.5f;
                float left = vw * 0.5f - halfW;
                float right = vw * 0.5f + halfW;
                float sx = tx - CameraTargetX;
                if (sx < left) CameraTargetX -= (left - sx);
                else if (sx > right) CameraTargetX += (sx - right);
            }
            else
            {
                CameraTargetX = tx - vw * 0.5f;
            }
        }

        if (autoY)
        {
            CameraTargetY += cfg.AutoScrollSpeedY * dt;
        }
        else if (player != null && cfg.FollowTarget == "player")
        {
            float ty = player.Y + player.Physics.Height * 0.5f + FacingY * cfg.LookAheadY;
            if (cfg.DeadzoneEnabled)
            {
                float halfH = Math.Max(0f, cfg.DeadzoneHeight) * 0.5f;
                float top = vh * 0.5f - halfH;
                float bottom = vh * 0.5f + halfH;
                float sy = ty - CameraTargetY;
                if (sy < top) CameraTargetY -= (top - sy);
                else if (sy > bottom) CameraTargetY += (sy - bottom);
            }
            else
            {
                CameraTargetY = ty - vh * 0.5f;
            }
        }

        if (cfg.ClampToMapBounds)
        {
            if (!loopX) CameraTargetX = Math.Clamp(CameraTargetX, 0f, Math.Max(0f, mapPixelW - vw));
            if (!loopY) CameraTargetY = Math.Clamp(CameraTargetY, 0f, Math.Max(0f, mapPixelH - vh));
        }

        if (cfg.SmoothingEnabled)
        {
            float alpha = 1f - MathF.Exp(-Math.Max(0.5f, cfg.SmoothingSpeed) * dt);
            CameraX += (CameraTargetX - CameraX) * (autoX ? MathF.Max(alpha, 0.35f) : alpha);
            CameraY += (CameraTargetY - CameraY) * (autoY ? MathF.Max(alpha, 0.35f) : alpha);
        }
        else
        {
            CameraX = CameraTargetX;
            CameraY = CameraTargetY;
        }

        ComputeRenderCamera(vw, vh, mapPixelW, mapPixelH);

        if (player != null && (autoX || autoY) && cfg.ConstrainPlayerInAutoScroll)
        {
            const float margin = 4f;
            float minX = RenderCameraX + margin;
            float maxX = RenderCameraX + MathF.Max(margin, vw - player.Physics.Width - margin);
            if (maxX >= minX) player.X = Math.Clamp(player.X, minX, maxX);

            float minY = RenderCameraY + margin;
            float maxY = RenderCameraY + MathF.Max(margin, vh - player.Physics.Height - margin);
            if (maxY >= minY) player.Y = Math.Clamp(player.Y, minY, maxY);
        }

        if (loopX && mapPixelW > 0 && (CameraX >= mapPixelW || CameraX < 0f))
        {
            float shiftX = MathF.Floor(CameraX / mapPixelW) * mapPixelW;
            CameraX -= shiftX;
            CameraTargetX -= shiftX;
            RenderCameraX -= shiftX;
            if (player != null) player.X -= shiftX;
        }
        if (loopY && mapPixelH > 0 && (CameraY >= mapPixelH || CameraY < 0f))
        {
            float shiftY = MathF.Floor(CameraY / mapPixelH) * mapPixelH;
            CameraY -= shiftY;
            CameraTargetY -= shiftY;
            RenderCameraY -= shiftY;
            if (player != null) player.Y -= shiftY;
        }
    }

    private void ComputeRenderCamera(int vw, int vh, int mapPixelW, int mapPixelH)
    {
        var cfg = Map.Camera;
        bool loopX = IsLoopX();
        bool loopY = IsLoopY();
        float rx = CameraX;
        float ry = CameraY;
        if (cfg.SnapToGridEnabled && cfg.SnapGridSize > 1)
        {
            rx = MathF.Round(rx / cfg.SnapGridSize) * cfg.SnapGridSize;
            ry = MathF.Round(ry / cfg.SnapGridSize) * cfg.SnapGridSize;
        }
        else if (cfg.PixelPerfect)
        {
            rx = MathF.Round(rx);
            ry = MathF.Round(ry);
        }

        if (cfg.ClampToMapBounds)
        {
            if (!loopX) rx = Math.Clamp(rx, 0f, Math.Max(0f, mapPixelW - vw));
            if (!loopY) ry = Math.Clamp(ry, 0f, Math.Max(0f, mapPixelH - vh));
        }
        RenderCameraX = rx;
        RenderCameraY = ry;
    }

    private void UpdateVisualEffects(float dt)
    {
        Particles.Update(dt, 800f, 544f, ResolveActiveWeatherPreset(), _weatherIntensity);

        if (ScreenFlashAlpha > 0f)
            ScreenFlashAlpha = Math.Max(0f, ScreenFlashAlpha - dt * 2.5f);

        var pShake = Particles.GetShakeOffset();
        if (ScreenShakeTimer > 0f)
        {
            ScreenShakeTimer = Math.Max(0f, ScreenShakeTimer - dt);
            ScreenShakeOffsetX = (float)(_rng.NextDouble() * 2 - 1) * ScreenShakePower + pShake.X;
            ScreenShakeOffsetY = (float)(_rng.NextDouble() * 2 - 1) * ScreenShakePower + pShake.Y;
        }
        else
        {
            ScreenShakeOffsetX = pShake.X;
            ScreenShakeOffsetY = pShake.Y;
        }

        foreach (var pic in Pictures.Values)
        {
            if (pic.MoveDuration > 0f && pic.MoveElapsed < pic.MoveDuration)
            {
                pic.MoveElapsed = Math.Min(pic.MoveDuration, pic.MoveElapsed + dt);
                float t = pic.MoveElapsed / pic.MoveDuration;
                pic.X = pic.X + (pic.TargetX - pic.X) * t;
                pic.Y = pic.Y + (pic.TargetY - pic.Y) * t;
                pic.Opacity = pic.Opacity + (pic.TargetOpacity - pic.Opacity) * t;
            }
        }

        float ftDt = MathF.Min(MathF.Max(0f, dt), 0.05f);
        for (int i = FloatingTexts.Count - 1; i >= 0; i--)
        {
            var ft = FloatingTexts[i];
            ft.Elapsed += ftDt;
            if (ft.Elapsed >= ft.Duration)
            {
                FloatingTexts.RemoveAt(i);
                continue;
            }
            ft.Y += ft.Vy * ftDt;
            float dampedVy = ft.Vy * MathF.Exp(-2.15f * ftDt);
            ft.Vy = MathF.Min(dampedVy, -16f);
        }
    }

    private bool HandleStartOrMenuInput()
    {
        if (IsTitleScreen)
        {
            if (TitleSubModal != null)
            {
                if (Raylib.IsKeyPressed(KeyboardKey.Escape))
                {
                    TitleSubModal = null;
                    MenuItemCursor = 0;
                    return true;
                }
                if (TitleSubModal == "load")
                {
                    if (Raylib.IsKeyPressed(KeyboardKey.Up) || Raylib.IsKeyPressed(KeyboardKey.W))
                        MenuItemCursor = Math.Max(0, MenuItemCursor - 1);
                    if (Raylib.IsKeyPressed(KeyboardKey.Down) || Raylib.IsKeyPressed(KeyboardKey.S))
                        MenuItemCursor = Math.Min(SaveSlots.Length - 1, MenuItemCursor + 1);
                    if (Raylib.IsKeyPressed(KeyboardKey.Enter) || Raylib.IsKeyPressed(KeyboardKey.Space))
                        LoadFromSlot(MenuItemCursor);
                }
                else if (TitleSubModal == "setting")
                {
                    if (Raylib.IsKeyPressed(KeyboardKey.Left))
                        SystemUi.BgmVolume = Math.Max(0, SystemUi.BgmVolume - 10);
                    if (Raylib.IsKeyPressed(KeyboardKey.Right))
                        SystemUi.BgmVolume = Math.Min(100, SystemUi.BgmVolume + 10);
                    if (Raylib.IsKeyPressed(KeyboardKey.Enter))
                    {
                        TextSpeed = TextSpeed switch { "Normal" => "Fast", "Fast" => "Instant", _ => "Normal" };
                    }
                }
                return true;
            }

            var buttons = GameSystem.StartScreen.Buttons.Where(b => b.Enabled).ToList();
            if (buttons.Count == 0)
            {
                IsTitleScreen = false;
                _audioManager?.ApplySceneAudio(Map.Audio);
                return false;
            }
            TitleCursor = Math.Clamp(TitleCursor, 0, buttons.Count - 1);
            if (Raylib.IsKeyPressed(KeyboardKey.Up) || Raylib.IsKeyPressed(KeyboardKey.W))
                TitleCursor = (TitleCursor - 1 + buttons.Count) % buttons.Count;
            if (Raylib.IsKeyPressed(KeyboardKey.Down) || Raylib.IsKeyPressed(KeyboardKey.S))
                TitleCursor = (TitleCursor + 1) % buttons.Count;

            if (Raylib.IsKeyPressed(KeyboardKey.Enter) || Raylib.IsKeyPressed(KeyboardKey.Space) || Raylib.IsKeyPressed(KeyboardKey.E))
            {
                var btn = buttons[TitleCursor];
                if (btn.Id == "new_game")
                {
                    WorldSessionId = Guid.NewGuid();
                    ResetInventoryAndQuests();
                    PlaySeconds = 0f;
                    IsTitleScreen = false;
                    _audioManager?.PlaySe("assets/audio/sfx/chime.wav", 0.7f);
                    _audioManager?.ApplySceneAudio(Map.Audio);
                }
                else if (btn.Id == "continue")
                {
                    TitleSubModal = "load";
                    MenuItemCursor = 0;
                }
                else if (btn.Id == "setting")
                {
                    TitleSubModal = "setting";
                }
            }
            return true;
        }

        bool menuKeyPressed = Raylib.IsKeyPressed(KeyboardKey.Escape)
            || IsHotkeyPressed(GetHotkeyCode("open_menu", GameSystem.MenuKey == "Escape" ? "Escape" : "KeyM"));

        if (!IsBlockingUiOpen && !IsInGameMenuOpen)
        {
            if (IsHotkeyPressed(GetHotkeyCode("open_inventory", "KeyI"))) { OpenMenuAtTab("item"); return true; }
            if (IsHotkeyPressed(GetHotkeyCode("open_skills", "KeyK"))) { OpenMenuAtTab("skill"); return true; }
            if (IsHotkeyPressed(GetHotkeyCode("open_quests", "KeyJ"))) { OpenMenuAtTab("quest"); return true; }
            if (IsHotkeyPressed(GetHotkeyCode("quick_save", "F5"))) { SaveToSlot(0); return true; }
            if (IsHotkeyPressed(GetHotkeyCode("quick_load", "F9"))) { LoadFromSlot(0); return true; }
        }

        if (!IsBlockingUiOpen && menuKeyPressed)
        {
            IsInGameMenuOpen = !IsInGameMenuOpen;
            MenuItemCursor = 0;
            return true;
        }

        if (IsInGameMenuOpen)
        {
            var enabledTabs = GameSystem.MenuSections.Where(t => t.Enabled).ToList();
            if (enabledTabs.Count == 0)
            {
                IsInGameMenuOpen = false;
                return false;
            }
            MenuTabCursor = Math.Clamp(MenuTabCursor, 0, enabledTabs.Count - 1);
            if (Raylib.IsKeyPressed(KeyboardKey.Left) || Raylib.IsKeyPressed(KeyboardKey.A) || Raylib.IsKeyPressed(KeyboardKey.Q))
            {
                MenuTabCursor = (MenuTabCursor - 1 + enabledTabs.Count) % enabledTabs.Count;
                MenuItemCursor = 0;
            }
            if (Raylib.IsKeyPressed(KeyboardKey.Right) || Raylib.IsKeyPressed(KeyboardKey.D))
            {
                MenuTabCursor = (MenuTabCursor + 1) % enabledTabs.Count;
                MenuItemCursor = 0;
            }

            string tabId = enabledTabs[MenuTabCursor].Id;
            var gearBag = Inventory.Where(i => i.EquipmentData != null).ToList();
            int maxItems = tabId switch
            {
                "character" => GameSystem.Characters.Count,
                "equipment" => 3 + gearBag.Count, // 0..2 equipped slots (Weapon/Armor/Accessory), 3+ bag equipment items
                "item" => Inventory.Count,
                "crafting" => ResolveFilteredCraftingRecipes().Count,
                "skill" => GameSystem.Skills.Count,
                "quest" => Quests.Count,
                "save" or "load" => SaveSlots.Length,
                "setting" => 4,
                _ => 1
            };
            if (maxItems > 0)
            {
                if (Raylib.IsKeyPressed(KeyboardKey.Up) || Raylib.IsKeyPressed(KeyboardKey.W))
                    MenuItemCursor = (MenuItemCursor - 1 + maxItems) % maxItems;
                if (Raylib.IsKeyPressed(KeyboardKey.Down) || Raylib.IsKeyPressed(KeyboardKey.S))
                    MenuItemCursor = (MenuItemCursor + 1) % maxItems;
            }

            if (tabId == "equipment")
            {
                if (Raylib.IsKeyPressed(KeyboardKey.Tab) && GameSystem.Characters.Count > 0)
                    EquipmentCharIdx = (EquipmentCharIdx + 1) % GameSystem.Characters.Count;
                if (Raylib.IsKeyPressed(KeyboardKey.P))
                    EnchantProtectFlag = !EnchantProtectFlag;
                if (Raylib.IsKeyPressed(KeyboardKey.B))
                    EnchantBlessedFlag = !EnchantBlessedFlag;
                if (Raylib.IsKeyPressed(KeyboardKey.U))
                {
                    if (MenuItemCursor == 0) UnequipCharacterSlot(EquipmentCharIdx, "Weapon");
                    else if (MenuItemCursor == 1) UnequipCharacterSlot(EquipmentCharIdx, "Armor");
                    else if (MenuItemCursor == 2) UnequipCharacterSlot(EquipmentCharIdx, "Accessory");
                }
            }

            if (Raylib.IsKeyPressed(KeyboardKey.Enter) || Raylib.IsKeyPressed(KeyboardKey.Space) || Raylib.IsKeyPressed(KeyboardKey.E))
            {
                switch (tabId)
                {
                    case "equipment":
                        if (MenuItemCursor < 3)
                        {
                            string slotName = MenuItemCursor == 0 ? "Weapon" : MenuItemCursor == 1 ? "Armor" : "Accessory";
                            EnchantEquippedSlot(EquipmentCharIdx, slotName, EnchantProtectFlag, EnchantBlessedFlag);
                        }
                        else if (MenuItemCursor - 3 < gearBag.Count)
                        {
                            EquipItemById(gearBag[MenuItemCursor - 3].Id, EquipmentCharIdx);
                        }
                        break;
                    case "item": UseInventoryItem(MenuItemCursor); break;
                    case "crafting": CraftRecipeByIndex(MenuItemCursor); break;
                    case "skill": CastSkill(MenuItemCursor); break;
                    case "save": SaveToSlot(MenuItemCursor); break;
                    case "load": LoadFromSlot(MenuItemCursor); break;
                    case "setting":
                        if (MenuItemCursor == 0 && GameSystem.SettingsConfig.AllowBgmSlider)
                            SystemUi.BgmVolume = (SystemUi.BgmVolume + 15) % 105;
                        else if (MenuItemCursor == 1 && GameSystem.SettingsConfig.AllowSfxSlider)
                            SystemUi.SfxVolume = (SystemUi.SfxVolume + 15) % 105;
                        else if (MenuItemCursor == 2 && GameSystem.SettingsConfig.AllowTextSpeed)
                            TextSpeed = TextSpeed switch { "Normal" => "Fast", "Fast" => "Instant", _ => "Normal" };
                        else if (MenuItemCursor == 3 && GameSystem.SettingsConfig.AllowReturnToTitle)
                        {
                            IsInGameMenuOpen = false;
                            IsTitleScreen = true;
                            _audioManager?.PlayBgm("assets/audio/bgm/title_theme.wav", 0.65f, 0.4f);
                        }
                        break;
                }
            }
            return true;
        }

        return false;
    }

    private bool HandleBlockingOverlays(float dt)
    {
        if (ActiveDialogueText != null)
        {
            float speedMult = TextSpeed == "Instant" ? 500f : TextSpeed == "Fast" ? 2.2f : 1f;
            TypewriterProgress += TypewriterSpeed * speedMult * dt;
            if (Raylib.IsKeyPressed(KeyboardKey.Space) || Raylib.IsKeyPressed(KeyboardKey.E))
            {
                if (TypewriterProgress < ActiveDialogueText.Length)
                    TypewriterProgress = ActiveDialogueText.Length;
                else
                {
                    ActiveDialogueSpeaker = null;
                    ActiveDialogueText = null;
                }
            }
            return true;
        }

        if (ActiveChoices != null)
        {
            if (Raylib.IsKeyPressed(KeyboardKey.Up) || Raylib.IsKeyPressed(KeyboardKey.W))
                SelectedChoiceIndex = Math.Max(0, SelectedChoiceIndex - 1);
            if (Raylib.IsKeyPressed(KeyboardKey.Down) || Raylib.IsKeyPressed(KeyboardKey.S))
                SelectedChoiceIndex = Math.Min(ActiveChoices.Branches.Count - 1, SelectedChoiceIndex + 1);
            if (Raylib.IsKeyPressed(KeyboardKey.Space) || Raylib.IsKeyPressed(KeyboardKey.E) || Raylib.IsKeyPressed(KeyboardKey.Enter))
            {
                int chosen = SelectedChoiceIndex;
                var cb = _choiceCallback;
                ActiveChoices = null;
                _choiceCallback = null;
                cb?.Invoke(chosen);
            }
            return true;
        }

        if (ActiveInputVarKey != null)
        {
            for (int d = 0; d <= 9; d++)
            {
                if (Raylib.IsKeyPressed(KeyboardKey.Zero + d))
                {
                    if (ActiveInputBuffer == "0") ActiveInputBuffer = d.ToString();
                    else if (ActiveInputBuffer.Length < ActiveInputDigits) ActiveInputBuffer += d.ToString();
                }
            }
            if (Raylib.IsKeyPressed(KeyboardKey.Backspace) && ActiveInputBuffer.Length > 0)
            {
                ActiveInputBuffer = ActiveInputBuffer[..^1];
                if (ActiveInputBuffer.Length == 0) ActiveInputBuffer = "0";
            }
            if (Raylib.IsKeyPressed(KeyboardKey.Enter) || Raylib.IsKeyPressed(KeyboardKey.Space))
            {
                GlobalVars[ActiveInputVarKey] = double.TryParse(ActiveInputBuffer, out var val) ? val : 0;
                ActiveInputVarKey = null;
            }
            return true;
        }

        if (ActiveScrollingText != null)
        {
            ScrollingY -= ScrollingSpeed * dt;
            if (ScrollingY < -140f || Raylib.IsKeyPressed(KeyboardKey.Space) || Raylib.IsKeyPressed(KeyboardKey.E))
                ActiveScrollingText = null;
            return true;
        }

        if (_waitingMoveRoute)
        {
            if (_moveRouteTarget == null || _moveRouteTarget.Destroyed || _moveRouteTarget.MoveRouteQueue.Count == 0)
            {
                _waitingMoveRoute = false;
                _moveRouteTarget = null;
            }
            else
            {
                ProcessEntityMoveRoute(_moveRouteTarget, dt);
                return true;
            }
        }

        return false;
    }

    public void OpenTextDialogue(string speaker, string text, string faceId, string position, float speed)
    {
        ActiveDialogueSpeaker = speaker;
        ActiveDialogueText = text;
        ActiveDialoguePosition = position;
        TypewriterSpeed = Math.Max(10f, speed);
        TypewriterProgress = 0f;
    }

    public void OpenChoicePrompt(ShowChoicesCommand cmd, Action<int> callback)
    {
        ActiveChoices = cmd;
        SelectedChoiceIndex = 0;
        _choiceCallback = callback;
    }

    public void OpenNumberInput(string variableKey, int digits)
    {
        ActiveInputVarKey = variableKey;
        ActiveInputDigits = Math.Clamp(digits, 1, 8);
        ActiveInputBuffer = "0";
    }

    public void OpenScrollingText(string text, float speed)
    {
        ActiveScrollingText = text;
        ScrollingSpeed = Math.Max(15f, speed);
        ScrollingY = 480f;
    }

    public void StartMoveRoute(SetMoveRouteCommand cmd, RuntimeEntity self)
    {
        var target = cmd.TargetInstanceId == "Self"
            ? self
            : cmd.TargetInstanceId == "Player"
                ? Entities.FirstOrDefault(e => e.Tags.Contains("player"))
                : Entities.FirstOrDefault(e => e.InstanceId == cmd.TargetInstanceId);
        if (target == null) return;

        foreach (var step in cmd.Steps) target.MoveRouteQueue.Enqueue(step);
        if (cmd.WaitForCompletion)
        {
            _waitingMoveRoute = true;
            _moveRouteTarget = target;
        }
    }

    private void ProcessEntityMoveRoute(RuntimeEntity ent, float dt)
    {
        if (ent.MoveRouteQueue.Count == 0) return;
        if (ent.MoveRouteWait > 0f)
        {
            ent.MoveRouteWait -= dt;
            return;
        }

        var step = ent.MoveRouteQueue.Dequeue();
        float dist = step.Value <= 0 ? 32f : step.Value;
        switch (step.Action)
        {
            case "MoveLeft": ent.X -= dist; break;
            case "MoveRight": ent.X += dist; break;
            case "MoveUp": ent.Y -= dist; break;
            case "MoveDown": ent.Y += dist; break;
            case "SetSpeed": ent.MoveSpeed = dist; break;
            case "ThroughOn": ent.Through = true; break;
            case "ThroughOff": ent.Through = false; break;
            case "Jump": ent.Y -= MathF.Abs(dist); break;
            case "Wait": ent.MoveRouteWait = step.Value > 0 ? step.Value : 0.25f; break;
            case "MoveTowardPlayer":
                var player = Entities.FirstOrDefault(e => e.Tags.Contains("player"));
                if (player != null)
                {
                    float dx = player.X - ent.X, dy = player.Y - ent.Y;
                    float len = MathF.Sqrt(dx * dx + dy * dy);
                    if (len > 1f) { ent.X += (dx / len) * dist; ent.Y += (dy / len) * dist; }
                }
                break;
            case "MoveRandom":
                int dir = _rng.Next(4);
                if (dir == 0) ent.X -= dist;
                else if (dir == 1) ent.X += dist;
                else if (dir == 2) ent.Y -= dist;
                else ent.Y += dist;
                break;
        }
    }

    private void TriggerNearbyInteraction(RuntimeEntity player)
    {
        float px = player.X + player.Physics.Width * 0.5f;
        float py = player.Y + player.Physics.Height * 0.5f;

        foreach (var other in Entities.Where(e => e != player && !e.Destroyed))
        {
            float ox = other.X + other.Physics.Width * 0.5f;
            float oy = other.Y + other.Physics.Height * 0.5f;
            if (MathF.Sqrt((px - ox) * (px - ox) + (py - oy) * (py - oy)) <= Map.TileSize * 1.6f)
            {
                var page = ResolveActivePage(other);
                var interact = page?.Triggers.FirstOrDefault(t => t.TriggerType == "OnInteract");
                if (interact != null && interact.Commands.Count > 0)
                {
                    Coroutine.StartScript($"OnInteract:{other.Name}", interact.Commands, other, player);
                    break;
                }
            }
        }
    }

    private void FireOnCollide(RuntimeEntity self, RuntimeEntity other, float dt)
    {
        var page = ResolveActivePage(self);
        if (page == null) return;

        foreach (var trig in page.Triggers.Where(t => t.TriggerType == "OnCollide"))
        {
            if (string.IsNullOrEmpty(trig.FilterTag) || other.Tags.Contains(trig.FilterTag))
            {
                ExecuteImmediateBlock(trig.Commands, self, other, dt);
            }
        }
    }

    public BehaviorPage? ResolveActivePage(RuntimeEntity entity)
    {
        if (string.IsNullOrEmpty(entity.BehaviorId) || !Behaviors.TryGetValue(entity.BehaviorId, out var behavior))
            return null;

        for (int i = behavior.Pages.Count - 1; i >= 0; i--)
        {
            var page = behavior.Pages[i];
            if (page.Conditions.All(c => EvaluatePageCondition(entity, c)))
                return page;
        }
        return behavior.Pages.FirstOrDefault();
    }

    private bool EvaluatePageCondition(RuntimeEntity self, PageCondition cond)
    {
        if (cond.Scope == "GlobalSwitch")
            return (GlobalSwitches.TryGetValue(cond.Key, out var v) && v) == (cond.Value.ValueKind == JsonValueKind.True);
        if (cond.Scope == "SelfSwitch")
            return (self.SelfSwitches.TryGetValue(cond.Key, out var v) && v) == (cond.Value.ValueKind == JsonValueKind.True);
        if (cond.Scope == "GlobalVar")
        {
            double actual = GlobalVars.TryGetValue(cond.Key, out var v) ? v : 0;
            double expected = cond.Value.ValueKind == JsonValueKind.Number ? cond.Value.GetDouble() : 0;
            return CompareNumeric(actual, expected, cond.Operator);
        }
        return true;
    }

    public bool EvaluateIfCondition(IfConditionCommand iff, RuntimeEntity self, Dictionary<string, string>? localArgs = null)
    {
        switch (iff.SourceType)
        {
            case "Switch":
                bool sw = GlobalSwitches.TryGetValue(iff.Key, out var sv) && sv;
                bool expSw = iff.CompareValue.Equals("true", StringComparison.OrdinalIgnoreCase);
                return iff.Operator == "NotEquals" ? sw != expSw : sw == expSw;

            case "SelfSwitch":
                bool ssw = self.SelfSwitches.TryGetValue(iff.Key, out var ssv) && ssv;
                bool expSsw = iff.CompareValue.Equals("true", StringComparison.OrdinalIgnoreCase);
                return iff.Operator == "NotEquals" ? ssw != expSsw : ssw == expSsw;

            case "KeyInput":
                return iff.Key.ToUpperInvariant() switch
                {
                    "SHIFT" => Raylib.IsKeyDown(KeyboardKey.LeftShift) || Raylib.IsKeyDown(KeyboardKey.RightShift),
                    "SPACE" => Raylib.IsKeyDown(KeyboardKey.Space),
                    "E" => Raylib.IsKeyDown(KeyboardKey.E),
                    _ => false
                };

            case "Formula":
                double atk = GlobalVars.TryGetValue("atk", out var a) ? a : 25;
                double def = GlobalVars.TryGetValue("def", out var d) ? d : 10;
                double mat = GlobalVars.TryGetValue("mat", out var m) ? m : 18;
                double fVal = DatabaseEditorWindow.EvaluateFormula(iff.Key, atk, def, mat);
                double fTarget = double.TryParse(iff.CompareValue, NumberStyles.Float, CultureInfo.InvariantCulture, out var ft) ? ft : 0;
                return CompareNumeric(fVal, fTarget, iff.Operator);

            default: // Variable
                double actual = GlobalVars.TryGetValue(iff.Key, out var gv)
                    ? gv
                    : (self.LocalNumbers.TryGetValue(iff.Key, out var lv) ? lv : 0);
                string rhsText = iff.CompareValue;
                if (localArgs != null)
                {
                    foreach (var kv in localArgs) rhsText = rhsText.Replace($"${kv.Key}", kv.Value);
                }
                double expected = double.TryParse(rhsText, NumberStyles.Float, CultureInfo.InvariantCulture, out var ev) ? ev : 0;
                return CompareNumeric(actual, expected, iff.Operator);
        }
    }

    private void ExecuteImmediateBlock(List<EventCommand> commands, RuntimeEntity self, RuntimeEntity? other, float dt, int depth = 0, Dictionary<string, string>? localArgs = null)
    {
        if (depth >= SecurityGuard.MaxCallStackDepth)
        {
            Log("[Safety] Immediate recursion limit reached.");
            return;
        }
        foreach (var cmd in commands)
        {
            if (cmd is ExitEventProcessingCommand) return;
            if (cmd is IfConditionCommand iff)
            {
                var next = EvaluateIfCondition(iff, self, localArgs) ? iff.ThenCommands : iff.ElseCommands;
                ExecuteImmediateBlock(next, self, other, dt, depth + 1, localArgs);
            }
            else if (cmd is LoopCommand lp)
            {
                int count = lp.RepeatCount <= 0 ? 1 : Math.Min(lp.RepeatCount, SecurityGuard.MaxImmediateLoopIterations);
                for (int r = 0; r < count; r++)
                    ExecuteImmediateBlock(lp.Commands, self, other, dt, depth + 1, localArgs);
            }
            else if (cmd is CallJsonCommand cj)
            {
                var script = Coroutine.LoadJsonScriptCached(cj.FilePath, this);
                if (script != null)
                {
                    var merged = new Dictionary<string, string>(script.Parameters);
                    if (localArgs != null)
                    {
                        foreach (var kv in localArgs) merged[kv.Key] = kv.Value;
                    }
                    foreach (var kv in cj.Parameters) merged[kv.Key] = kv.Value;
                    ExecuteImmediateBlock(script.Commands, self, other, dt, depth + 1, merged);
                }
            }
            else
            {
                ExecuteImmediateCommand(cmd, self, other, dt, localArgs);
            }
        }
    }

    public void ExecuteImmediateCommand(
        EventCommand cmd,
        RuntimeEntity self,
        RuntimeEntity? other,
        float dt,
        Dictionary<string, string>? localArgs)
    {
        switch (cmd)
        {
            case ControlSwitchesCommand cs:
                GlobalSwitches[cs.SwitchKey] = cs.Operation switch
                {
                    "On" => true,
                    "Off" => false,
                    "Toggle" => !(GlobalSwitches.TryGetValue(cs.SwitchKey, out var curSw) && curSw),
                    _ => true
                };
                break;

            case ControlSelfSwitchCommand css:
                var swTarget = css.TargetInstanceId == "Self"
                    ? self
                    : Entities.FirstOrDefault(e => e.InstanceId == css.TargetInstanceId);
                if (swTarget != null) swTarget.SelfSwitches[css.Key] = css.Value;
                break;

            case ControlVariablesCommand cv:
                double operand = ResolveControlVarOperand(cv, self, dt, localArgs);
                string resolvedKey = cv.VariableKey;
                if (localArgs != null)
                {
                    foreach (var kv in localArgs)
                        resolvedKey = resolvedKey.Replace($"${kv.Key}", kv.Value);
                }
                if (self.LocalNumbers.ContainsKey(resolvedKey))
                {
                    double prevL = self.LocalNumbers[resolvedKey];
                    double nextL = ApplyMathOp(prevL, operand, cv.Operation);
                    self.LocalNumbers[resolvedKey] = nextL;
                    if (resolvedKey == "hp" && nextL != prevL)
                    {
                        int delta = (int)Math.Round(nextL - prevL);
                        if (delta < 0) SpawnFloatingText(self, $"{delta}", "damage");
                        else if (delta > 0) SpawnFloatingText(self, $"+{delta}", "heal");
                    }
                }
                else
                {
                    double curV = GlobalVars.TryGetValue(resolvedKey, out var g) ? g : 0;
                    double nextV = ApplyMathOp(curV, operand, cv.Operation);
                    GlobalVars[resolvedKey] = nextV;
                    if (resolvedKey == "player_hp" && nextV != curV)
                    {
                        var plEnt = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
                        int delta = (int)Math.Round(nextV - curV);
                        if (delta < 0) SpawnFloatingText(plEnt, $"{delta}", "player_damage");
                        else if (delta > 0) SpawnFloatingText(plEnt, $"+{delta}", "heal");
                    }
                }
                break;

            case ControlTimerCommand ct:
                if (ct.Action == "Start") { TimerSeconds = ct.Seconds; TimerRunning = true; TimerVisible = true; }
                else if (ct.Action == "Stop") { TimerRunning = false; }
                else if (ct.Action == "Hide") { TimerRunning = false; TimerVisible = false; }
                break;

            case ApplyStatusEffectCommand ase:
                var stTarget = ase.TargetSelector.Equals("Player", StringComparison.OrdinalIgnoreCase)
                    ? Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed)
                    : ase.TargetSelector.Equals("Other", StringComparison.OrdinalIgnoreCase)
                        ? other
                        : (ase.TargetSelector.Equals("Self", StringComparison.OrdinalIgnoreCase) || string.IsNullOrWhiteSpace(ase.TargetSelector))
                            ? self
                            : Entities.FirstOrDefault(e => e.InstanceId == ase.TargetSelector && !e.Destroyed);
                if (stTarget != null)
                    InflictStatusOnEntity(stTarget, ase.StatusId, ase.ChancePercent, ase.DurationTurns, ase.Stacks, self);
                break;

            case CureStatusEffectCommand cse:
                var crTarget = cse.TargetSelector.Equals("Player", StringComparison.OrdinalIgnoreCase)
                    ? Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed)
                    : cse.TargetSelector.Equals("Other", StringComparison.OrdinalIgnoreCase)
                        ? other
                        : (cse.TargetSelector.Equals("Self", StringComparison.OrdinalIgnoreCase) || string.IsNullOrWhiteSpace(cse.TargetSelector))
                            ? self
                            : Entities.FirstOrDefault(e => e.InstanceId == cse.TargetSelector && !e.Destroyed);
                if (crTarget != null)
                {
                    var removedIds = CureStatusEffectsFromList(crTarget.Statuses, cse.StatusId);
                    if (removedIds.Count > 0)
                        SpawnFloatingText(crTarget, "CURED", "status", "#34d399");
                }
                break;

            case SetVelocityCommand sv:
                var target = sv.Target == "Other" ? other : sv.Target == "Player" ? Entities.FirstOrDefault(e => e.Tags.Contains("player")) : self;
                if (target != null)
                {
                    if (sv.Mode == "Impulse") { target.Vx += sv.Vx; target.Vy += sv.Vy; }
                    else { target.Vx = sv.Vx; target.Vy = sv.Vy; }
                }
                break;

            case ApplyForceCommand af:
                var fTarget = af.Target == "Other" ? other : self;
                if (fTarget != null) { fTarget.Vx += af.ForceX * dt; fTarget.Vy += af.ForceY * dt; }
                break;

            case TransferPlayerCommand tp:
                if (_allMaps.TryGetValue(tp.TargetMapId, out var nextMap))
                {
                    Map = nextMap;
                    _weatherOverrideId = string.Empty;
                    _weatherIntensity = 1f;
                    FloatingTexts.Clear();
                    LoadEntitiesForMap(nextMap);
                    _audioManager?.ApplySceneAudio(nextMap.Audio);
                    PrewarmActiveWeather();
                }
                var pl = Entities.FirstOrDefault(e => e.Tags.Contains("player"));
                if (pl != null) { pl.X = tp.TargetX; pl.Y = tp.TargetY; }
                SpawnPartyAndPetCompanions();
                _checkpoint = new SaveCheckpointRecord { MapId = Map.Id, X = tp.TargetX, Y = tp.TargetY };
                ResetCameraToPlayer();
                if (tp.UseFade)
                {
                    var transferPreset = _particleSystem.Presets.FirstOrDefault(p =>
                        p.Id.Equals(_particleSystem.TransferPresetId, StringComparison.OrdinalIgnoreCase));
                    if (transferPreset != null)
                    {
                        Particles.TriggerPreset(transferPreset, 400f, 272f, 800f, 544f, forceScreenSpace: true);
                        if (!string.IsNullOrWhiteSpace(transferPreset.SfxPath))
                            _audioManager?.PlaySe(transferPreset.SfxPath, 0.7f);
                    }
                    else
                    {
                        Particles.TriggerTransfer("fade_black", "#000000", 0.45f);
                    }
                }
                break;

            case SpawnEntityCommand sp:
                Entities.Add(new RuntimeEntity
                {
                    InstanceId = "spawn_" + Guid.NewGuid().ToString("N")[..6],
                    Name = sp.PrefabId,
                    PrefabId = sp.PrefabId,
                    IsRuntimeSpawned = true,
                    X = self.X + sp.SpawnOffsetX,
                    Y = self.Y + sp.SpawnOffsetY,
                    Vx = sp.InitialVelocityX,
                    Vy = sp.InitialVelocityY,
                    Tags = new List<string> { "projectile" },
                    Physics = new PhysicsBodyConfig { ColliderType = "Circle", Radius = 8f, Width = 16f, Height = 16f, IsSolid = false, IsStatic = false }
                });
                break;

            case DestroyEntityCommand de:
                var dTarget = de.TargetInstanceId == "Self" ? self
                    : de.TargetInstanceId == "Other" ? other
                    : Entities.FirstOrDefault(e => e.InstanceId == de.TargetInstanceId);
                if (dTarget != null)
                {
                    dTarget.Destroyed = true;
                    if (_initialMapEntityIds.Contains(dTarget.InstanceId))
                        _destroyedInitialEntityIds.Add(dTarget.InstanceId);
                }
                break;

            case PlayBgmCommand bgm:
                _audioManager?.PlayBgm(bgm.AudioId, bgm.Volume, 0f, bgm.Pitch);
                Log($"[PlayBGM] {bgm.AudioId} (vol={bgm.Volume:0.##})");
                break;

            case FadeOutBgmCommand fob:
                _audioManager?.FadeOutBgm(fob.Duration);
                Log($"[FadeOutBGM] {fob.Duration:0.##}s");
                break;

            case PlaySeCommand se:
                _audioManager?.PlaySe(se.AudioId, se.Volume, se.Pitch);
                Log($"[PlaySE] {se.AudioId} (vol={se.Volume:0.##})");
                break;

            case ShowPictureCommand pic:
                Pictures[pic.PictureId] = new RuntimePicture
                {
                    Id = pic.PictureId,
                    ImagePath = pic.ImagePath,
                    X = pic.X,
                    Y = pic.Y,
                    Opacity = pic.Opacity,
                    TargetX = pic.X,
                    TargetY = pic.Y,
                    TargetOpacity = pic.Opacity
                };
                break;

            case MovePictureCommand mp:
                if (Pictures.TryGetValue(mp.PictureId, out var existingPic))
                {
                    existingPic.TargetX = mp.TargetX;
                    existingPic.TargetY = mp.TargetY;
                    existingPic.TargetOpacity = mp.TargetOpacity;
                    existingPic.MoveDuration = Math.Max(0.01f, mp.Duration);
                    existingPic.MoveElapsed = 0f;
                }
                break;

            case ErasePictureCommand ep:
                Pictures.Remove(ep.PictureId);
                break;

            case TintScreenCommand ts:
                ScreenTintColor = Color.Black;
                ScreenTintAlpha = 0f;
                Particles.TriggerTint(ts.Color, ts.Intensity, Math.Max(0f, ts.Duration), hold: true, preset: ts.Preset, blendMode: ts.BlendMode);
                break;

            case FlashScreenCommand fs:
                ScreenFlashColor = ParseColor(fs.Color, Color.White);
                ScreenFlashAlpha = 0.8f;
                Particles.TriggerFlash(fs.Color, 0.75f, Math.Max(0.05f, fs.Duration));
                break;

            case ShakeScreenCommand ss:
                ScreenShakePower = ss.Power;
                ScreenShakeTimer = ss.Duration;
                Particles.TriggerShake(ss.Power, ss.Speed, ss.Duration);
                break;

            case PlayAnimationCommand pa:
                var animTarget = pa.TargetInstanceId.Equals("Player", StringComparison.OrdinalIgnoreCase)
                    ? Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed)
                    : pa.TargetInstanceId.Equals("Other", StringComparison.OrdinalIgnoreCase)
                        ? other
                        : (pa.TargetInstanceId.Equals("Self", StringComparison.OrdinalIgnoreCase) || string.IsNullOrWhiteSpace(pa.TargetInstanceId))
                            ? self
                            : Entities.FirstOrDefault(e => e.InstanceId == pa.TargetInstanceId && !e.Destroyed);
                if (animTarget != null)
                {
                    string cid = string.IsNullOrWhiteSpace(pa.ClipId) ? "clip_hero_slash" : pa.ClipId;
                    TriggerClipAnimation(animTarget, cid, dealDamage: pa.DealDamage, comboDamageMult: 1f, positionOverride: pa.PositionOverride, hueOverride: pa.HueOverride, targetEntityId: animTarget.InstanceId);
                }
                Log($"[PlayAnim] {pa.ClipId} on {pa.TargetInstanceId}");
                break;

            case PlayParticleEffectCommand pp:
                var preset = _particleSystem.Presets.FirstOrDefault(p => p.Id.Equals(pp.PresetId, StringComparison.OrdinalIgnoreCase));
                if (preset != null)
                {
                    float px = 400f, py = 272f;
                    bool? forceScreen = null;
                    if (pp.Target.Equals("Player", StringComparison.OrdinalIgnoreCase))
                    {
                        var playerEnt = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed) ?? self;
                        px = playerEnt.X + playerEnt.Physics.Width * 0.5f;
                        py = playerEnt.Y + playerEnt.Physics.Height * 0.5f;
                    }
                    else if (pp.Target.Equals("Self", StringComparison.OrdinalIgnoreCase))
                    {
                        px = self.X + self.Physics.Width * 0.5f;
                        py = self.Y + self.Physics.Height * 0.5f;
                    }
                    else if (pp.Target.Equals("Screen", StringComparison.OrdinalIgnoreCase))
                    {
                        forceScreen = true;
                    }
                    Particles.TriggerPreset(preset, px + pp.OffsetX, py + pp.OffsetY, 800f, 544f, forceScreen);
                    if (!string.IsNullOrWhiteSpace(preset.SfxPath))
                        _audioManager?.PlaySe(preset.SfxPath, 0.75f);
                    Log($"[Particle] {preset.Name}");
                }
                break;

            case SetMapWeatherCommand smw:
                _weatherOverrideId = smw.PresetId;
                _weatherIntensity = smw.Intensity > 0f ? Math.Clamp(smw.Intensity, 0.25f, 3f) : 1f;
                PrewarmActiveWeather();
                Log(string.IsNullOrWhiteSpace(smw.PresetId) || smw.PresetId == "none"
                    ? "[Weather] Cleared"
                    : $"[Weather] {smw.PresetId} ({_weatherIntensity:0.#}x)");
                break;

            case SaveGameCommand sg:
                if (sg.Mode.Equals("OpenMenu", StringComparison.OrdinalIgnoreCase))
                    OpenMenuAtTab("save");
                else
                {
                    int slotIdx = sg.Mode.Equals("QuickSave", StringComparison.OrdinalIgnoreCase)
                        ? 0
                        : Math.Clamp(sg.SlotIndex, 0, Math.Max(0, SaveSlots.Length - 1));
                    SaveToSlot(slotIdx);
                    if (sg.ShowToast)
                        _audioManager?.PlaySe("assets/audio/sfx/chime.wav", 0.7f);
                }
                break;

            case LoadGameCommand lg:
                if (lg.Mode.Equals("OpenMenu", StringComparison.OrdinalIgnoreCase))
                    OpenMenuAtTab("load");
                else
                {
                    int slotIdx = lg.Mode.Equals("QuickLoad", StringComparison.OrdinalIgnoreCase)
                        ? 0
                        : Math.Clamp(lg.SlotIndex, 0, Math.Max(0, SaveSlots.Length - 1));
                    LoadFromSlot(slotIdx);
                }
                break;

            case OpenCraftingMenuCommand ocm:
                OpenCraftingMenu(ocm.StationFilter);
                break;

            case CraftItemCommand ci:
                CraftRecipe(ci.RecipeId, Math.Max(1, ci.Count));
                break;

            case GrantRandomEquipmentCommand gre:
            {
                var tpl = ResolveEquipmentTemplateCatalog().FirstOrDefault(t => t.Id.Equals(gre.TemplateId, StringComparison.OrdinalIgnoreCase))
                          ?? ResolveEquipmentTemplateCatalog().FirstOrDefault();
                if (tpl != null)
                {
                    var inst = RollEquipmentInstance(tpl, gre.RulesetOverride, gre.MinEnchant, gre.MaxEnchant);
                    var item = EquipmentInstanceToItemEntry(inst);
                    Inventory.Add(item);
                    if (gre.AutoEquip && GameSystem.Characters.Count > 0)
                        EquipItemById(item.Id, 0);
                    var plEnt = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
                    SpawnFloatingText(plEnt, $"+{FormatEquipmentDisplayName(inst)}", "heal", "#38bdf8");
                    Log($"[Gear] Rolled {FormatEquipmentDisplayName(inst)} (Grade {inst.GradePercent}%)");
                }
                break;
            }

            case OpenEnchantMenuCommand:
                OpenMenuAtTab("equipment");
                break;

            case RunPluginCommand rpc:
                if (_pluginManager != null && _pluginManager.CustomCommands.TryGetValue(rpc.CommandId, out var handler))
                {
                    var ctx = _pluginManager.GetCommandWorldContext(rpc.CommandId, this);
                    handler.Execute(rpc.Parameters, self, other, ctx);
                }
                break;

            case RunCustomScriptCommand sc:
                Log($"[Script] {self.Name}: {sc.ScriptExpression}");
                break;
        }
    }

    private double ResolveControlVarOperand(
        ControlVariablesCommand cv,
        RuntimeEntity self,
        float dt,
        Dictionary<string, string>? localArgs)
    {
        switch (cv.OperandType)
        {
            case "DeltaTime":
                return dt;
            case "Random":
                int min = Math.Min(cv.RandomMin, cv.RandomMax);
                int max = Math.Max(cv.RandomMin, cv.RandomMax);
                return _rng.Next(min, max + 1);
            case "Variable":
                return GlobalVars.TryGetValue(cv.Value, out var gv)
                    ? gv
                    : (self.LocalNumbers.TryGetValue(cv.Value, out var lv) ? lv : 0);
            case "Database":
                var tbl = _database.Tables.FirstOrDefault(t => t.TableId == cv.DatabaseTable);
                var row = tbl?.Rows.FirstOrDefault(r => r.Id == cv.DatabaseRowId);
                if (row != null && row.Values.TryGetValue(cv.DatabaseField, out var dbVal) &&
                    double.TryParse(dbVal, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsedDb))
                    return parsedDb;
                return 0;
            case "Arg":
                string argText = cv.Value;
                if (localArgs != null)
                {
                    foreach (var kv in localArgs) argText = argText.Replace($"${kv.Key}", kv.Value);
                }
                return double.TryParse(argText, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsedArg) ? parsedArg : 0;
            default:
                if (cv.Value == "$deltaTime") return dt;
                return double.TryParse(cv.Value, NumberStyles.Float, CultureInfo.InvariantCulture, out var c) ? c : 0;
        }
    }

    private static double ApplyMathOp(double cur, double val, string op) => op switch
    {
        "Set" => val,
        "Add" => cur + val,
        "Subtract" => cur - val,
        "Multiply" => cur * val,
        "Divide" => Math.Abs(val) < 1e-6 ? cur : cur / val,
        "Mod" => Math.Abs(val) < 1e-6 ? 0 : cur % val,
        _ => cur
    };

    private static bool CompareNumeric(double a, double b, string op) => op switch
    {
        "Equals" => Math.Abs(a - b) < 0.0001,
        "NotEquals" => Math.Abs(a - b) >= 0.0001,
        "Greater" => a > b,
        "GreaterOrEqual" => a >= b - 0.0001,
        "Less" => a < b,
        "LessOrEqual" => a <= b + 0.0001,
        _ => false
    };

    private static Color ParseColor(string hex, Color fallback)
    {
        string clean = hex.TrimStart('#');
        if (clean.Length < 6) return fallback;
        try
        {
            byte r = Convert.ToByte(clean[..2], 16);
            byte g = Convert.ToByte(clean[2..4], 16);
            byte b = Convert.ToByte(clean[4..6], 16);
            return new Color(r, g, b, (byte)255);
        }
        catch { return fallback; }
    }

    private bool CollidesWithSolidTile(RuntimeEntity entity, float testX, float testY)
    {
        if (!entity.Physics.IsSolid) return false;
        bool loopX = IsLoopX();
        bool loopY = IsLoopY();
        float left = testX + entity.Physics.OffsetX;
        float top = testY + entity.Physics.OffsetY;
        float right = left + entity.Physics.Width - 1;
        float bottom = top + entity.Physics.Height - 1;

        int minCol = loopX ? (int)MathF.Floor(left / Map.TileSize) : Math.Max(0, (int)MathF.Floor(left / Map.TileSize));
        int maxCol = loopX ? (int)MathF.Floor(right / Map.TileSize) : Math.Min(Map.Width - 1, (int)MathF.Floor(right / Map.TileSize));
        int minRow = loopY ? (int)MathF.Floor(top / Map.TileSize) : Math.Max(0, (int)MathF.Floor(top / Map.TileSize));
        int maxRow = loopY ? (int)MathF.Floor(bottom / Map.TileSize) : Math.Min(Map.Height - 1, (int)MathF.Floor(bottom / Map.TileSize));

        foreach (var layer in Map.Layers.Where(l => l.HasCollision))
        {
            for (int r = minRow; r <= maxRow; r++)
            {
                int wr = loopY ? ((r % Map.Height) + Map.Height) % Map.Height : r;
                if (wr < 0 || wr >= Map.Height) continue;
                for (int c = minCol; c <= maxCol; c++)
                {
                    int wc = loopX ? ((c % Map.Width) + Map.Width) % Map.Width : c;
                    if (wc < 0 || wc >= Map.Width) continue;
                    int idx = wr * Map.Width + wc;
                    if (idx >= 0 && idx < layer.Tiles.Length && layer.Tiles[idx] >= 0)
                    {
                        var tileMeta = _tilesetMeta?.Tiles.FirstOrDefault(t => t.TileId == layer.Tiles[idx]);
                        if (tileMeta == null || !tileMeta.Passable) return true;
                    }
                }
            }
        }
        return false;
    }

    private static bool CheckOverlap(RuntimeEntity a, RuntimeEntity b)
    {
        float ax = a.X + a.Physics.OffsetX, ay = a.Y + a.Physics.OffsetY;
        float bx = b.X + b.Physics.OffsetX, by = b.Y + b.Physics.OffsetY;
        return ax < bx + b.Physics.Width && ax + a.Physics.Width > bx &&
               ay < by + b.Physics.Height && ay + a.Physics.Height > by;
    }

    public void Log(string msg)
    {
        EventLog.Add(msg);
        if (EventLog.Count > 24) EventLog.RemoveAt(0);
    }

    public void SpawnFloatingText(RuntimeEntity? target, string text, string kind = "damage", string? colorHex = null)
    {
        if (target == null) return;
        float cx = target.X + MathF.Max(16f, target.Physics.Width) * 0.5f;
        float cy = target.Y - 6f;
        SpawnFloatingText(cx, cy, text, kind, colorHex);
    }

    public void SpawnFloatingText(float x, float y, string text, string kind = "damage", string? colorHex = null)
    {
        float seed = (float)(_rng.NextDouble() * Math.PI * 2.0);
        float jitterX = MathF.Sin(seed * 3.7f) * 8f;
        float vy = kind switch
        {
            "crit" => -78f,
            "player_damage" => -68f,
            "guard" => -52f,
            "dot" => -54f,
            "status" => -56f,
            "heal" => -56f,
            _ => -64f
        };
        float duration = kind switch
        {
            "crit" => 1.08f,
            "player_damage" => 0.98f,
            "guard" => 0.85f,
            "dot" => 0.86f,
            "status" => 0.92f,
            "heal" => 0.95f,
            _ => 0.90f
        };
        float shakeAmp = kind switch
        {
            "crit" => 6.2f,
            "player_damage" => 4.6f,
            "guard" => 2.2f,
            "dot" => 2.4f,
            "status" => 2.0f,
            "heal" => 0f,
            _ => 3.6f
        };
        float shakeDur = kind switch
        {
            "crit" => 0.34f,
            "player_damage" => 0.30f,
            "guard" => 0.22f,
            "dot" => 0.24f,
            "status" => 0.22f,
            "heal" => 0f,
            _ => 0.28f
        };
        FloatingTexts.Add(new RuntimeFloatingText
        {
            X = x + jitterX,
            Y = y,
            Vy = vy,
            Text = text,
            Kind = kind,
            Elapsed = 0f,
            Duration = duration,
            Seed = seed,
            ShakeAmplitude = shakeAmp,
            ShakeDuration = shakeDur,
            ColorHex = colorHex
        });
        if (FloatingTexts.Count > 96)
            FloatingTexts.RemoveRange(0, FloatingTexts.Count - 96);
    }

    private void ApplyCombatDamage(
        RuntimeEntity target,
        int dmg,
        float kx,
        float ky,
        string sourceLabel,
        float hitstopSeconds = 0.04f,
        float hitstunSeconds = 0.22f,
        float blockstunSeconds = 0.14f,
        int chipDamage = 3,
        float launchVz = 0f,
        IEnumerable<SkillStatusApplication>? onHitStatuses = null,
        RuntimeEntity? attacker = null)
    {
        var stMod = AggregateStatusModifiers(target.Statuses);
        bool blocked = target.IsGuarding && !stMod.PreventsAction;
        int scaledDmg = blocked
            ? Math.Max(0, chipDamage)
            : Math.Max(1, (int)Math.Round(dmg * stMod.DamageTakenMult));
        int finalDmg = scaledDmg;
        if (finalDmg > 0)
            BreakStatusesOnDamage(target.Statuses);
        if (blocked)
        {
            target.BlockstunTimer = MathF.Max(target.BlockstunTimer, blockstunSeconds);
            kx *= 0.35f;
            ky *= 0.35f;
        }
        else
        {
            target.HitstunTimer = MathF.Max(target.HitstunTimer, hitstunSeconds);
            if (launchVz > 0f && !target.Physics.IsStatic)
            {
                target.Vz = MathF.Max(target.Vz, launchVz);
                target.Grounded = false;
            }
        }
        if (onHitStatuses != null && !blocked)
            ApplyStatusAppsToTarget(target, onHitStatuses, attacker);
        if (hitstopSeconds > 0f)
            HitstopTimer = MathF.Max(HitstopTimer, hitstopSeconds);

        if (target.Tags.Contains("player"))
        {
            var gearProf = ResolveCharacterCombatProfile(GameSystem.Characters.FirstOrDefault());
            if (!blocked && gearProf.EvasionBonus > 0 && _rng.NextDouble() * 100.0 < Math.Clamp(gearProf.EvasionBonus * 0.65, 0, 45))
            {
                SpawnFloatingText(target, "EVADE", "status", "#38bdf8");
                Log($"[Evade] Player evaded {sourceLabel}");
                return;
            }
            double drMult = 1.0 - Math.Clamp(gearProf.DamageReductionPercent / 100.0, 0.0, 0.75);
            int reducedDmg = blocked ? finalDmg : Math.Max(1, (int)Math.Round(finalDmg * drMult));
            double curHp = GlobalVars.TryGetValue("player_hp", out var hpv) ? hpv : SystemUi.StartingHp;
            GlobalVars["player_hp"] = Math.Max(0, curHp - reducedDmg);
            if (!target.Physics.IsStatic)
            {
                target.Vx += kx;
                target.Vy += ky;
            }
            SpawnFloatingText(target, $"-{reducedDmg}", blocked ? "guard" : "player_damage");
            TriggerScreenShake(blocked ? 1.5f : 3f, 0.08f);
            Log(blocked ? $"[Guard] {sourceLabel} -> Player chip -{reducedDmg}" : $"[Hit] {sourceLabel} -> Player -{reducedDmg} HP");
            return;
        }
        if (!blocked && attacker != null && attacker.Tags.Contains("player"))
        {
            var atkProf = ResolveCharacterCombatProfile(GameSystem.Characters.FirstOrDefault());
            if (atkProf.OnHitStatuses.Count > 0)
                ApplyStatusAppsToTarget(target, atkProf.OnHitStatuses, attacker);
            if (atkProf.LifeStealPercent > 0 && finalDmg > 0)
            {
                int heal = Math.Max(1, (int)Math.Round(finalDmg * atkProf.LifeStealPercent / 100.0));
                GlobalVars["player_hp"] = Math.Min(atkProf.MaxHp, (GlobalVars.TryGetValue("player_hp", out var php) ? php : 0) + heal);
            }
        }

        double hp = target.LocalNumbers.TryGetValue("hp", out var cur) ? cur : 60;
        double maxHp = target.LocalNumbers.TryGetValue("max_hp", out var mh) && mh > 0 ? mh : Math.Max(60, hp);
        hp = Math.Max(0, hp - finalDmg);
        target.LocalNumbers["hp"] = hp;
        if (target.Tags.Contains("enemy") && target.EnemyAi?.CounterOnHit == true && hp > 0)
            target.AiCounterTimer = 0.55f;
        if (!target.Physics.IsStatic)
        {
            target.Vx = kx;
            target.Vy = ky;
        }
        TriggerScreenShake(blocked ? 1.5f : 3f, 0.08f);
        if (target.Tags.Contains("ally"))
        {
            SpawnFloatingText(target, $"-{finalDmg}", blocked ? "guard" : "player_damage");
            if (hp <= 0)
            {
                target.LocalNumbers["hp"] = Math.Max(15, Math.Round(maxHp * 0.3));
                Log($"[Ally] {target.Name} bị choáng tạm thời!");
            }
            else
            {
                Log(blocked ? $"[Guard] {sourceLabel} -> {target.Name} chip -{finalDmg}" : $"[Hit] {sourceLabel} -> {target.Name} -{finalDmg} HP");
            }
            return;
        }
        string popupKind = blocked
            ? "guard"
            : sourceLabel.Contains("CRIT", StringComparison.OrdinalIgnoreCase)
                ? "crit"
                : sourceLabel == "DoT"
                    ? "dot"
                    : "damage";
        SpawnFloatingText(target, $"-{finalDmg}", popupKind);
        Log(blocked ? $"[Guard] {sourceLabel} -> {target.Name} chip -{finalDmg}" : $"[AnimHit] {sourceLabel} -> {target.Name} -{finalDmg} HP");
        if (hp <= 0)
        {
            target.Destroyed = true;
            ExecuteLootDrop(target);
        }
    }

    public void TriggerClipAnimation(
        RuntimeEntity actor,
        string clipId,
        bool dealDamage = true,
        float comboDamageMult = 1f,
        string? positionOverride = null,
        float? hueOverride = null,
        string? targetEntityId = null)
    {
        var clip = _spriteMeta?.Clips.FirstOrDefault(c => c.ClipId.Equals(clipId, StringComparison.OrdinalIgnoreCase))
                   ?? _spriteMeta?.Clips.FirstOrDefault();

        float len = MathF.Sqrt(FacingX * FacingX + FacingY * FacingY);
        actor.ActiveAnimDirX = len > 0.01f ? FacingX / len : 1f;
        actor.ActiveAnimDirY = len > 0.01f ? FacingY / len : 0f;
        actor.ActiveAnimDealDamage = dealDamage;
        actor.ActiveComboDamageMult = MathF.Max(0.1f, comboDamageMult);
        actor.ActiveAnimPositionOverride = positionOverride;
        actor.ActiveAnimHueOverride = hueOverride;
        actor.ActiveAnimTargetEntityId = targetEntityId;
        actor.ActiveAnimTriggeredFrames.Clear();
        actor.ActiveAnimHitTargets.Clear();
        actor.ActiveCueHitTargets.Clear();
        actor.ActiveTriggeredCues.Clear();
        actor.ActiveTriggeredVfxCues.Clear();
        actor.ActiveCueShapes.Clear();
        actor.ActiveAnimHitbox = null;

        if (clip == null)
        {
            actor.ActiveLayers.Clear();
            actor.ActiveAnimFlashTimer = 0.16f;
            _audioManager?.PlaySe("assets/audio/sfx/slash.wav", 0.8f);
            return;
        }

        actor.ActiveClipId = clip.ClipId;
        actor.ActiveAnimElapsed = 0f;
        actor.ActiveAnimFlashTimer = 0.12f;
        actor.ActiveLayers = CombatSystem.CreateLayerStates(clip);
        StepEntityAnimation(actor, 0f);
    }

    private void StepEntityAnimation(RuntimeEntity actor, float dt)
    {
        if (actor.ActiveAnimFlashTimer > 0f)
            actor.ActiveAnimFlashTimer = MathF.Max(0f, actor.ActiveAnimFlashTimer - dt);
        if (actor.HiddenByAnimTimer > 0f)
            actor.HiddenByAnimTimer = MathF.Max(0f, actor.HiddenByAnimTimer - dt);
        if (actor.VfxFlashAlpha > 0.005f)
            actor.VfxFlashAlpha = MathF.Max(0f, actor.VfxFlashAlpha - dt * 3.8f);

        if (string.IsNullOrEmpty(actor.ActiveClipId))
        {
            actor.ActiveAnimHitbox = null;
            actor.ActiveCueShapes.Clear();
            return;
        }

        var clip = _spriteMeta?.Clips.FirstOrDefault(c => c.ClipId.Equals(actor.ActiveClipId, StringComparison.OrdinalIgnoreCase));
        if (clip == null)
        {
            actor.ActiveClipId = null;
            actor.ActiveAnimHitbox = null;
            actor.ActiveCueShapes.Clear();
            actor.ActiveLayers.Clear();
            return;
        }

        actor.ActiveAnimElapsed += dt;
        int start = Math.Max(0, clip.StartFrame);
        int end = Math.Max(start, clip.EndFrame);
        int total = end - start + 1;
        float fps = MathF.Max(1f, clip.Fps);
        float duration = total / fps;

        CombatSystem.StepLayerStates(actor.ActiveLayers, actor.ActiveAnimElapsed, duration, clip, _spriteMeta?.Clips, dt);

        var targetEnt = !string.IsNullOrWhiteSpace(actor.ActiveAnimTargetEntityId)
            ? Entities.FirstOrDefault(e => e.InstanceId == actor.ActiveAnimTargetEntityId && !e.Destroyed) ?? actor
            : actor;
        if (clip.HideTarget)
            targetEnt.HiddenByAnimTimer = MathF.Max(targetEnt.HiddenByAnimTimer, 0.05f);

        foreach (var vc in clip.VfxCues)
        {
            if (actor.ActiveAnimElapsed >= vc.StartTime && actor.ActiveTriggeredVfxCues.Add(vc.CueId))
            {
                string pos = actor.ActiveAnimPositionOverride ?? clip.MvPosition ?? "Center";
                float ax = targetEnt.X + targetEnt.Physics.Width * 0.5f;
                float ay = targetEnt.Y + targetEnt.Physics.Height * 0.5f;
                bool? forceScreen = null;
                if (pos.Equals("Head", StringComparison.OrdinalIgnoreCase)) ay = targetEnt.Y + targetEnt.Physics.Height * 0.15f;
                else if (pos.Equals("Feet", StringComparison.OrdinalIgnoreCase)) ay = targetEnt.Y + targetEnt.Physics.Height * 0.9f;
                else if (pos.Equals("Screen", StringComparison.OrdinalIgnoreCase))
                {
                    ax = RenderCameraX + 400f;
                    ay = RenderCameraY + 272f;
                    forceScreen = true;
                }

                if (!string.IsNullOrWhiteSpace(vc.SfxPath))
                    _audioManager?.PlaySe(vc.SfxPath, vc.SfxVolume > 0f ? vc.SfxVolume : 0.85f);

                if (!string.IsNullOrWhiteSpace(vc.ParticlePresetId))
                {
                    var pPreset = _particleSystem.Presets.FirstOrDefault(p =>
                        p.Id.Equals(vc.ParticlePresetId, StringComparison.OrdinalIgnoreCase));
                    if (pPreset != null)
                        Particles.TriggerPreset(pPreset, ax + vc.ParticleOffsetX, ay + vc.ParticleOffsetY, 800f, 544f, forceScreen);
                }

                if (vc.FlashScope.Equals("Screen", StringComparison.OrdinalIgnoreCase) && vc.FlashIntensity > 0f)
                {
                    ScreenFlashColor = ParseColor(vc.FlashColor, Color.White);
                    ScreenFlashAlpha = Math.Max(ScreenFlashAlpha, vc.FlashIntensity);
                    Particles.TriggerFlash(vc.FlashColor, vc.FlashIntensity, Math.Max(0.05f, vc.Duration));
                }
                else if (vc.FlashScope.Equals("Target", StringComparison.OrdinalIgnoreCase))
                {
                    targetEnt.VfxFlashColor = vc.FlashColor;
                    targetEnt.VfxFlashAlpha = Math.Clamp(vc.FlashIntensity, 0.25f, 1f);
                }

                if (vc.HideTarget || vc.FlashScope.Equals("HideTarget", StringComparison.OrdinalIgnoreCase))
                    targetEnt.HiddenByAnimTimer = MathF.Max(targetEnt.HiddenByAnimTimer, MathF.Max(0.06f, vc.Duration));

                if (vc.ShakePower > 0f && vc.ShakeDuration > 0f)
                {
                    TriggerScreenShake(vc.ShakePower, vc.ShakeDuration);
                    Particles.TriggerShake(vc.ShakePower, vc.ShakeSpeed > 1f ? vc.ShakeSpeed : 22f, vc.ShakeDuration);
                }
            }
        }

        float maxHitCueEnd = clip.HitboxCues.Count > 0
            ? clip.HitboxCues.Max(c => c.StartTime + MathF.Max(0.02f, c.Duration))
            : 0f;
        float maxVfxCueEnd = clip.VfxCues.Count > 0
            ? clip.VfxCues.Max(v => v.StartTime + MathF.Max(0.02f, v.Duration))
            : 0f;
        float maxCueEnd = MathF.Max(maxHitCueEnd, maxVfxCueEnd);
        if (!clip.Loop && actor.ActiveAnimElapsed >= MathF.Max(duration, maxCueEnd))
        {
            actor.ActiveClipId = null;
            actor.ActiveAnimHitbox = null;
            actor.ActiveAnimTriggeredFrames.Clear();
            actor.ActiveAnimHitTargets.Clear();
            actor.ActiveCueHitTargets.Clear();
            actor.ActiveTriggeredCues.Clear();
            actor.ActiveTriggeredVfxCues.Clear();
            actor.ActiveCueShapes.Clear();
            actor.ActiveLayers.Clear();
            return;
        }

        int localFrame = ((int)MathF.Floor(actor.ActiveAnimElapsed * fps)) % total;
        int curFrame = start + localFrame;
        var fe = clip.FrameEvents.FirstOrDefault(f => f.FrameIndex == curFrame);

        if (fe != null && !actor.ActiveAnimTriggeredFrames.Contains(curFrame))
        {
            actor.ActiveAnimTriggeredFrames.Add(curFrame);
            actor.ActiveAnimFlashTimer = 0.14f;

            if (!string.IsNullOrWhiteSpace(fe.SfxPath))
                _audioManager?.PlaySe(fe.SfxPath, fe.SfxVolume > 0f ? fe.SfxVolume : 0.85f);

            if (!string.IsNullOrWhiteSpace(fe.ParticlePresetId))
            {
                var preset = _particleSystem.Presets.FirstOrDefault(p =>
                    p.Id.Equals(fe.ParticlePresetId, StringComparison.OrdinalIgnoreCase));
                if (preset != null)
                {
                    float px = actor.X + actor.Physics.Width * 0.5f + actor.ActiveAnimDirX * 20f + fe.ParticleOffsetX;
                    float py = actor.Y + actor.Physics.Height * 0.5f + actor.ActiveAnimDirY * 20f + fe.ParticleOffsetY;
                    Particles.TriggerPreset(preset, px, py, 800f, 544f);
                }
            }
        }

        if (clip.HitboxCues.Count > 0)
        {
            actor.ActiveAnimHitbox = null;
            actor.ActiveCueShapes.Clear();

            foreach (var cue in clip.HitboxCues)
            {
                float cueEnd = cue.StartTime + MathF.Max(0.02f, cue.Duration);
                if (actor.ActiveAnimElapsed < cue.StartTime || actor.ActiveAnimElapsed > cueEnd)
                    continue;

                var shape = CombatSystem.ComputeWorldHitboxShape(cue, actor, clip, actor.ActiveAnimDirX, actor.ActiveAnimDirY);
                actor.ActiveCueShapes.Add(shape);

                if (actor.ActiveTriggeredCues.Add(cue.CueId))
                {
                    actor.ActiveAnimFlashTimer = 0.14f;
                    if (!string.IsNullOrWhiteSpace(cue.SfxPath))
                        _audioManager?.PlaySe(cue.SfxPath, 0.85f);
                    if (!string.IsNullOrWhiteSpace(cue.ParticlePresetId))
                    {
                        var preset = _particleSystem.Presets.FirstOrDefault(p =>
                            p.Id.Equals(cue.ParticlePresetId, StringComparison.OrdinalIgnoreCase));
                        if (preset != null)
                        {
                            float fxX = shape.IsCircle ? shape.X : shape.X + shape.Width * 0.5f;
                            float fxY = shape.IsCircle ? shape.Y : shape.Y + shape.Height * 0.5f;
                            Particles.TriggerPreset(preset, fxX, fxY, 800f, 544f);
                        }
                    }
                }

                if (!actor.ActiveAnimDealDamage) continue;

                if (!actor.ActiveCueHitTargets.TryGetValue(cue.CueId, out var cueHitSet))
                {
                    cueHitSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                    actor.ActiveCueHitTargets[cue.CueId] = cueHitSet;
                }

                int maxTargets = Math.Clamp(cue.TargetFilter.MaxTargets <= 0 ? 8 : cue.TargetFilter.MaxTargets, 1, 32);
                if (cueHitSet.Count >= maxTargets) continue;

                float zTol = cue.ZDepthTolerance ?? (Map.Physics.Mode == "BeltScroller25D" ? Map.Physics.ZLaneThickness : 0f);
                var overlapping = Entities
                    .Where(e => e != actor && !e.Destroyed && !cueHitSet.Contains(e.InstanceId) &&
                                CombatSystem.OverlapsShape(shape, e) &&
                                (zTol <= 0f || CombatSystem.IsWithinZLane(actor, e, zTol)))
                    .ToList();
                if (overlapping.Count == 0) continue;

                var limitedFilter = new TargetFilterConfig
                {
                    Categories = cue.TargetFilter.Categories,
                    SelectionMode = cue.TargetFilter.SelectionMode,
                    TargetEntityId = cue.TargetFilter.TargetEntityId,
                    MaxTargets = Math.Max(0, maxTargets - cueHitSet.Count),
                    RangePx = cue.TargetFilter.RangePx
                };
                float originX = shape.IsCircle ? shape.X : shape.X + shape.Width * 0.5f;
                float originY = shape.IsCircle ? shape.Y : shape.Y + shape.Height * 0.5f;
                var selected = CombatSystem.SelectTargets(actor, overlapping, limitedFilter, originX, originY);

                float dirLen = MathF.Max(0.001f, MathF.Sqrt(actor.ActiveAnimDirX * actor.ActiveAnimDirX + actor.ActiveAnimDirY * actor.ActiveAnimDirY));
                float kx = (actor.ActiveAnimDirX / dirLen) * cue.Knockback;
                float ky = (actor.ActiveAnimDirY / dirLen) * cue.Knockback;
                int dmg = (int)MathF.Max(1f, MathF.Round(MathF.Max(1f, cue.Damage) * actor.ActiveComboDamageMult));

                foreach (var target in selected)
                {
                    cueHitSet.Add(target.InstanceId);
                    ApplyCombatDamage(
                        target,
                        dmg,
                        kx,
                        ky,
                        cue.Name,
                        cue.HitstopSeconds,
                        cue.HitstunSeconds,
                        cue.BlockstunSeconds,
                        cue.ChipDamage,
                        cue.LaunchVz);
                }
            }
        }
        else if (fe?.Hitbox != null)
        {
            actor.ActiveCueShapes.Clear();
            float cx = actor.X + actor.Physics.Width * 0.5f;
            float cy = actor.Y + actor.Physics.Height * 0.5f;
            Rectangle hb;
            if (MathF.Abs(actor.ActiveAnimDirX) >= MathF.Abs(actor.ActiveAnimDirY))
            {
                float sign = actor.ActiveAnimDirX >= 0f ? 1f : -1f;
                float hx = sign >= 0f ? cx + fe.Hitbox.X : cx - fe.Hitbox.X - fe.Hitbox.Width;
                float hy = cy + fe.Hitbox.Y - fe.Hitbox.Height * 0.5f;
                hb = new Rectangle(hx, hy, fe.Hitbox.Width, fe.Hitbox.Height);
            }
            else
            {
                float sign = actor.ActiveAnimDirY >= 0f ? 1f : -1f;
                float hx = cx + fe.Hitbox.Y - fe.Hitbox.Width * 0.5f;
                float hy = sign >= 0f ? cy + fe.Hitbox.X : cy - fe.Hitbox.X - fe.Hitbox.Height;
                hb = new Rectangle(hx, hy, fe.Hitbox.Width, fe.Hitbox.Height);
            }
            actor.ActiveAnimHitbox = hb;

            if (actor.ActiveAnimDealDamage)
            {
                var gearProf = ResolveCharacterCombatProfile(GameSystem.Characters.FirstOrDefault());
                int baseAtk = gearProf.Atk;
                bool isCrit = _rng.NextDouble() * 100.0 < Math.Clamp(5.0 + gearProf.CritChanceBonus, 0.0, 90.0);
                double critMult = 1.5 + gearProf.CritDamageBonus / 100.0;
                int dmg = (int)MathF.Max(1f, MathF.Round((float)(baseAtk * MathF.Max(0.25f, fe.DamageMultiplier) * actor.ActiveComboDamageMult * (isCrit ? critMult : 1.0))));
                foreach (var en in Entities.Where(e => e != actor && !e.Destroyed && e.Tags.Contains("enemy")))
                {
                    if (actor.ActiveAnimHitTargets.Contains(en.InstanceId)) continue;
                    float ex = en.X + en.Physics.OffsetX;
                    float ey = en.Y + en.Physics.OffsetY;
                    bool overlap = hb.X < ex + en.Physics.Width && hb.X + hb.Width > ex &&
                                   hb.Y < ey + en.Physics.Height && hb.Y + hb.Height > ey;
                    if (!overlap) continue;

                    actor.ActiveAnimHitTargets.Add(en.InstanceId);
                    ApplyCombatDamage(en, dmg, actor.ActiveAnimDirX * 190f, actor.ActiveAnimDirY * 190f, isCrit ? $"{actor.Name} CRIT!" : actor.Name, attacker: actor);
                }
            }
        }
        else
        {
            actor.ActiveAnimHitbox = null;
            actor.ActiveCueShapes.Clear();
        }
    }

    private void ExecuteLootDrop(RuntimeEntity en)
    {
        var loot = en.LootTable;
        if (loot == null) return;

        var f = GameSystem.Formulas ?? new CombatFormulaConfig();
        var ch = GameSystem.Characters.FirstOrDefault();
        double aLuk = ch?.Luk ?? 14;
        double aLv = Math.Max(1, ch?.Level ?? 1);
        double rarityMult = en.EnemyAi?.EnemyType == "Boss" ? 1.5 : 1.0;

        double goldChance = Math.Clamp(DatabaseEditorWindow.EvaluateFormula(f.DropRateFormula, new Dictionary<string, double>
        {
            ["baseChance"] = loot.GoldChancePercent,
            ["a.luk"] = aLuk,
            ["a.lv"] = aLv,
            ["dropBonus"] = 0,
            ["rarityMult"] = rarityMult
        }), 0, 100);

        double gold = 0;
        if (_rng.NextDouble() * 100.0 <= goldChance)
        {
            int minG = Math.Max(0, (int)loot.GoldMin);
            int maxG = Math.Max(minG, (int)loot.GoldMax);
            double rawGold = _rng.Next(minG, maxG + 1);
            gold = Math.Max(0, Math.Round(DatabaseEditorWindow.EvaluateFormula(f.GoldDropFormula, new Dictionary<string, double>
            {
                ["baseGold"] = rawGold,
                ["a.luk"] = aLuk,
                ["a.lv"] = aLv,
                ["rarityMult"] = rarityMult
            })));
            GlobalVars["gold"] = (GlobalVars.TryGetValue("gold", out var g) ? g : 0) + gold;
        }

        var droppedItems = new List<string>();
        foreach (var drop in loot.Drops)
        {
            double effChance = Math.Clamp(DatabaseEditorWindow.EvaluateFormula(f.DropRateFormula, new Dictionary<string, double>
            {
                ["baseChance"] = drop.ChancePercent,
                ["a.luk"] = aLuk,
                ["a.lv"] = aLv,
                ["dropBonus"] = 0,
                ["rarityMult"] = rarityMult
            }), 0, 100);
            if (_rng.NextDouble() * 100.0 <= effChance)
            {
                int minQ = Math.Max(1, (int)drop.MinQty);
                int maxQ = Math.Max(minQ, (int)drop.MaxQty);
                int qty = _rng.Next(minQ, maxQ + 1);
                AddItemToInventory(drop.ItemId, qty, drop.ItemName);
                droppedItems.Add($"{qty}x {drop.ItemName}");
            }
        }

        _audioManager?.PlaySe("assets/audio/sfx/coin.wav", 0.85f);
        string itemSummary = droppedItems.Count > 0 ? $" + [{string.Join(", ", droppedItems)}]" : string.Empty;
        Log($"[Loot] Hạ gục {en.Name} (+{gold} Vàng{itemSummary})");
    }

    private void StepEnemyAI(float dt)
    {
        var player = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player == null) return;

        var liveAlliesAndPlayer = Entities.Where(e => !e.Destroyed && (e.Tags.Contains("player") || e.Tags.Contains("ally"))).ToList();
        var liveEnemies = Entities.Where(e => e.Tags.Contains("enemy") && !e.Destroyed && e.EnemyAi != null && e.EnemyAi.Enabled).ToList();
        var incomingProjs = Entities.Where(e => !e.Destroyed && e.Tags.Contains("player_projectile")).ToList();

        foreach (var en in liveEnemies)
        {
            var ai = en.EnemyAi!;
            if (en.AiCooldown > 0f) en.AiCooldown = MathF.Max(0f, en.AiCooldown - dt);
            if (en.AiTimer > 0f) en.AiTimer = MathF.Max(0f, en.AiTimer - dt);
            if (en.AiEvadeCdTimer > 0f) en.AiEvadeCdTimer = MathF.Max(0f, en.AiEvadeCdTimer - dt);
            if (en.AiEvadeBurstTimer > 0f) en.AiEvadeBurstTimer = MathF.Max(0f, en.AiEvadeBurstTimer - dt);
            if (en.AiRetreatBurstTimer > 0f) en.AiRetreatBurstTimer = MathF.Max(0f, en.AiRetreatBurstTimer - dt);
            if (en.AiTelegraphTimer > 0f) en.AiTelegraphTimer = MathF.Max(0f, en.AiTelegraphTimer - dt);
            if (en.AiAggroAlertTimer > 0f) en.AiAggroAlertTimer = MathF.Max(0f, en.AiAggroAlertTimer - dt);
            if (en.AiCounterTimer > 0f) en.AiCounterTimer = MathF.Max(0f, en.AiCounterTimer - dt);

            var enMod = AggregateStatusModifiers(en.Statuses);
            if (enMod.PreventsAction && enMod.PreventsMovement)
            {
                en.Vx = 0f;
                en.Vy = 0f;
                en.IsGuarding = false;
                continue;
            }

            var primaryThreat = player;
            float bestThreatDist = MathF.Sqrt((player.X - en.X) * (player.X - en.X) + (player.Y - en.Y) * (player.Y - en.Y));
            foreach (var cand in liveAlliesAndPlayer)
            {
                float d = MathF.Sqrt((cand.X - en.X) * (cand.X - en.X) + (cand.Y - en.Y) * (cand.Y - en.Y));
                float bias = (cand.CompanionAi?.CombatClass is "Guardian" or "PetTank") ? 0.72f : 1f;
                if (d * bias < bestThreatDist)
                {
                    bestThreatDist = d * bias;
                    primaryThreat = cand;
                }
            }

            float edx = (primaryThreat.X + primaryThreat.Physics.Width * 0.5f) - (en.X + en.Physics.Width * 0.5f);
            float edy = (primaryThreat.Y + primaryThreat.Physics.Height * 0.5f) - (en.Y + en.Physics.Height * 0.5f);
            float dist = MathF.Sqrt(edx * edx + edy * edy);
            if (dist < 0.001f) dist = 0.001f;
            float nx = edx / dist;
            float ny = edy / dist;
            en.FacingSign = edx >= 0f ? 1 : -1;

            double curHp = en.LocalNumbers.TryGetValue("hp", out var h) ? h : 100;
            double maxHp = en.LocalNumbers.TryGetValue("max_hp", out var mh) ? mh : Math.Max(100, curHp);
            en.LocalNumbers["max_hp"] = maxHp;

            string enemyType = string.IsNullOrWhiteSpace(ai.EnemyType)
                ? (ai.Preset == "BossPhase" ? "Boss" : ai.Preset == "RangedKite" ? "Sniper" : "Bruiser")
                : ai.EnemyType;
            string tactic = string.IsNullOrWhiteSpace(ai.Tactic) ? "Aggressive" : ai.Tactic;

            if (ai.Preset == "BossPhase" || enemyType == "Boss")
            {
                if ((curHp / maxHp) * 100.0 <= ai.BossPhaseThresholdHpPercent && !en.AiPhase2Active)
                {
                    en.AiPhase2Active = true;
                    TriggerScreenShake(5f, 0.4f);
                    _audioManager?.PlaySe("assets/audio/sfx/roar.wav", 0.95f);
                    Log($"[Boss] ⚠️ {en.Name} Cuồng Nộ Phase 2!");
                    en.PointLight = new PointLightConfig
                    {
                        Enabled = true,
                        Color = string.IsNullOrEmpty(ai.BossPhase2AuraColor) ? "#ef4444" : ai.BossPhase2AuraColor,
                        Radius = 140,
                        Intensity = 1.2f,
                        FlickerSpeed = 15f,
                        FlickerAmount = 0.35f
                    };
                    if (!string.IsNullOrWhiteSpace(ai.Phase2ClipId))
                    {
                        TriggerClipAnimation(en, ai.Phase2ClipId, dealDamage: true, comboDamageMult: (float)Math.Max(1f, ai.BossPhase2AttackBuff), targetEntityId: primaryThreat.InstanceId);
                        en.ActiveAnimDirX = nx;
                        en.ActiveAnimDirY = ny;
                    }
                }
            }

            float speedMult = (en.AiPhase2Active ? (float)ai.BossPhase2SpeedMultiplier : 1f) * (enMod.PreventsMovement ? 0f : enMod.MoveSpeedMult);
            float currentSpeed = (float)ai.MoveSpeed * speedMult;
            float effectiveVision = en.AiAggroAlertTimer > 0f ? MathF.Max(ai.VisionRange, 280f) : ai.VisionRange;
            bool seesTarget = dist <= effectiveVision;

            if (seesTarget && ai.CallForHelpRadius > 0f)
            {
                foreach (var ally in liveEnemies)
                {
                    if (ally == en || ally.AiAggroAlertTimer > 0.1f) continue;
                    float ad = MathF.Sqrt((ally.X - en.X) * (ally.X - en.X) + (ally.Y - en.Y) * (ally.Y - en.Y));
                    if (ad <= ai.CallForHelpRadius) ally.AiAggroAlertTimer = 5f;
                }
            }

            if (tactic == "PackHunter" && seesTarget)
            {
                int packCount = liveEnemies.Count(a => a != en &&
                    MathF.Sqrt((a.X - en.X) * (a.X - en.X) + (a.Y - en.Y) * (a.Y - en.Y)) <= MathF.Max(140f, ai.CallForHelpRadius));
                if (packCount > 0) currentSpeed *= 1f + MathF.Min(0.35f, packCount * 0.14f);
            }

            // Smart Evade Reaction
            if (ai.DodgeOnAttack && en.AiEvadeCdTimer <= 0f && en.AiEvadeBurstTimer <= 0f && seesTarget)
            {
                bool shouldEvade = false;
                float tx = nx, ty = ny;
                foreach (var p in incomingProjs)
                {
                    float pdx = (en.X + en.Physics.Width * 0.5f) - (p.X + p.Physics.Width * 0.5f);
                    float pdy = (en.Y + en.Physics.Height * 0.5f) - (p.Y + p.Physics.Height * 0.5f);
                    float pDist = MathF.Sqrt(pdx * pdx + pdy * pdy);
                    if (pDist < 96f)
                    {
                        float pLen = MathF.Max(1f, MathF.Sqrt(p.Vx * p.Vx + p.Vy * p.Vy));
                        float dot = (pdx / MathF.Max(1f, pDist)) * (p.Vx / pLen) + (pdy / MathF.Max(1f, pDist)) * (p.Vy / pLen);
                        if (dot > 0.45f) { shouldEvade = true; tx = p.Vx / pLen; ty = p.Vy / pLen; break; }
                    }
                }
                if (!shouldEvade && !string.IsNullOrEmpty(primaryThreat.ActiveClipId) && dist <= 84f)
                    shouldEvade = true;

                if (shouldEvade)
                {
                    int s = en.AiFlankSign >= 0 ? 1 : -1;
                    float ex = -ty * s - tx * 0.45f;
                    float ey = tx * s - ty * 0.45f;
                    float el = MathF.Max(1f, MathF.Sqrt(ex * ex + ey * ey));
                    float eSpd = MathF.Max(150f, currentSpeed * 2.15f);
                    en.AiEvadeVx = (ex / el) * eSpd;
                    en.AiEvadeVy = (ey / el) * eSpd;
                    en.AiEvadeBurstTimer = 0.24f;
                    en.AiEvadeCdTimer = MathF.Max(0.6f, ai.EvadeCooldown);
                    en.VfxFlashColor = "#38bdf8";
                    en.VfxFlashAlpha = 0.55f;
                }
            }

            if (en.AiEvadeBurstTimer > 0f)
            {
                en.Vx = en.AiEvadeVx;
                en.Vy = en.AiEvadeVy;
                en.IsGuarding = false;
                continue;
            }

            // Support / ProtectAllies heal
            bool didSupportHeal = false;
            if ((enemyType == "Support" || tactic == "ProtectAllies") && en.AiCooldown <= 0f)
            {
                RuntimeEntity? injured = null;
                double lowRatio = 0.78;
                foreach (var ally in liveEnemies)
                {
                    if (ally == en) continue;
                    float d = MathF.Sqrt((ally.X - en.X) * (ally.X - en.X) + (ally.Y - en.Y) * (ally.Y - en.Y));
                    if (d > 220f) continue;
                    double ah = ally.LocalNumbers.TryGetValue("hp", out var hv) ? hv : 80;
                    double am = ally.LocalNumbers.TryGetValue("max_hp", out var mv) && mv > 0 ? mv : Math.Max(80, ah);
                    double ratio = ah / am;
                    if (ratio < lowRatio) { lowRatio = ratio; injured = ally; }
                }
                if (injured != null)
                {
                    double ih = injured.LocalNumbers.TryGetValue("hp", out var hv) ? hv : 80;
                    double im = injured.LocalNumbers.TryGetValue("max_hp", out var mv) && mv > 0 ? mv : Math.Max(80, ih);
                    int healAmt = Math.Max(12, (int)Math.Round(im * 0.18));
                    injured.LocalNumbers["hp"] = Math.Min(im, ih + healAmt);
                    injured.VfxFlashColor = "#22c55e";
                    injured.VfxFlashAlpha = 0.65f;
                    SpawnFloatingText(injured, $"+{healAmt}", "heal");
                    en.AiCooldown = MathF.Max(1.8f, ai.RangedAttackCooldown);
                    _audioManager?.PlaySe("assets/audio/sfx/chime.wav", 0.5f);
                    didSupportHeal = true;
                }
            }

            // Counter on hit
            if (ai.CounterOnHit && en.AiCounterTimer > 0f && dist <= MathF.Max(58f, ai.MeleeRangePx * 1.25f))
            {
                en.AiCounterTimer = 0f;
                en.AiCooldown = MathF.Max(0.45f, ai.MeleeCooldown);
                float buff = (en.AiPhase2Active ? MathF.Max(1f, ai.BossPhase2AttackBuff) : 1f) * 1.25f;
                if (!string.IsNullOrWhiteSpace(ai.AttackClipId))
                {
                    TriggerClipAnimation(en, ai.AttackClipId, dealDamage: true, comboDamageMult: buff, targetEntityId: primaryThreat.InstanceId);
                    en.ActiveAnimDirX = nx;
                    en.ActiveAnimDirY = ny;
                }
                else
                {
                    ApplyCombatDamage(primaryThreat, Math.Max(6, (int)MathF.Round(10f * buff)), nx * 140f, ny * 140f, $"{en.Name} (Phản kích)");
                }
            }

            double hpPct = (curHp / maxHp) * 100.0;
            bool lowHpRetreat = ai.RetreatLowHpPercent > 0f && hpPct <= ai.RetreatLowHpPercent;
            en.IsGuarding = false;

            if (lowHpRetreat && seesTarget)
            {
                en.Vx = -nx * currentSpeed * 1.05f;
                en.Vy = -ny * currentSpeed * 1.05f;
                if (ai.Preset == "RangedKite" && en.AiCooldown <= 0f && !didSupportHeal)
                {
                    en.AiCooldown = MathF.Max(0.6f, ai.RangedAttackCooldown);
                    SpawnEnemyShot(en, ai, nx, ny);
                }
            }
            else if (tactic == "Ambush" && !en.AiAmbushTriggered)
            {
                if (dist <= MathF.Max(64f, effectiveVision * 0.62f))
                {
                    en.AiAmbushTriggered = true;
                    en.AiTelegraphTimer = MathF.Min(0.18f, ai.TelegraphSeconds);
                    en.Vx = nx * currentSpeed * 1.65f;
                    en.Vy = ny * currentSpeed * 1.65f;
                    en.VfxFlashColor = "#f59e0b";
                    en.VfxFlashAlpha = 0.6f;
                }
                else { en.Vx = 0f; en.Vy = 0f; }
            }
            else if (ai.Preset == "Patrol" && !seesTarget)
            {
                if (en.AiTimer <= 0f)
                {
                    float angle = (float)(_rng.NextDouble() * Math.PI * 2);
                    float r = (float)(_rng.NextDouble() * (ai.PatrolRadius > 0 ? ai.PatrolRadius : 96));
                    en.AiTargetX = Math.Clamp(en.SpawnX + MathF.Cos(angle) * r, 32f, Math.Max(32f, Map.Width * Map.TileSize - 32f));
                    en.AiTargetY = Math.Clamp(en.SpawnY + MathF.Sin(angle) * r, 32f, Math.Max(32f, Map.Height * Map.TileSize - 32f));
                    en.AiTimer = (float)(ai.PatrolWaitSeconds + _rng.NextDouble() * 0.8);
                }
                float tdx = en.AiTargetX - en.X;
                float tdy = en.AiTargetY - en.Y;
                float tdist = MathF.Sqrt(tdx * tdx + tdy * tdy);
                if (tdist > 8f) { en.Vx = (tdx / tdist) * currentSpeed * 0.8f; en.Vy = (tdy / tdist) * currentSpeed * 0.8f; }
                else { en.Vx = 0f; en.Vy = 0f; }
            }
            else if (ai.Preset == "RangedKite")
            {
                if (seesTarget)
                {
                    if (en.AiRetreatBurstTimer > 0f || dist < ai.KiteMinDistance) { en.Vx = -nx * currentSpeed; en.Vy = -ny * currentSpeed; }
                    else if (dist > ai.KiteMaxDistance) { en.Vx = nx * currentSpeed; en.Vy = ny * currentSpeed; }
                    else
                    {
                        int s = tactic == "Flank" ? en.AiFlankSign : 1;
                        en.Vx = -ny * s * currentSpeed * 0.55f;
                        en.Vy = nx * s * currentSpeed * 0.55f;
                    }
                    if (en.AiCooldown <= 0f && !didSupportHeal)
                    {
                        en.AiCooldown = MathF.Max(0.5f, ai.RangedAttackCooldown);
                        SpawnEnemyShot(en, ai, nx, ny);
                        if (tactic == "HitAndRun") en.AiRetreatBurstTimer = 0.75f;
                    }
                }
                else { en.Vx *= 0.8f; en.Vy *= 0.8f; }
            }
            else if (seesTarget)
            {
                float meleeRange = MathF.Max(18f, ai.MeleeRangePx > 0f ? ai.MeleeRangePx : 44f);
                if (tactic == "Guard")
                {
                    float sDist = MathF.Sqrt((en.X - en.SpawnX) * (en.X - en.SpawnX) + (en.Y - en.SpawnY) * (en.Y - en.SpawnY));
                    float tether = MathF.Max(90f, ai.PatrolRadius * 1.45f);
                    if (dist <= effectiveVision * 0.65f && !string.IsNullOrEmpty(primaryThreat.ActiveClipId))
                    {
                        en.IsGuarding = true; en.Vx = 0f; en.Vy = 0f;
                    }
                    else if (sDist > tether)
                    {
                        float sLen = MathF.Max(1f, sDist);
                        en.Vx = ((en.SpawnX - en.X) / sLen) * currentSpeed * 0.9f;
                        en.Vy = ((en.SpawnY - en.Y) / sLen) * currentSpeed * 0.9f;
                    }
                    else if (dist > meleeRange * 0.75f)
                    {
                        en.IsGuarding = dist <= meleeRange * 1.8f && string.IsNullOrEmpty(en.ActiveClipId);
                        en.Vx = nx * currentSpeed * (en.IsGuarding ? 0.65f : 0.95f);
                        en.Vy = ny * currentSpeed * (en.IsGuarding ? 0.65f : 0.95f);
                    }
                    else { en.Vx = 0f; en.Vy = 0f; }
                }
                else if (tactic == "HitAndRun" && en.AiRetreatBurstTimer > 0f)
                {
                    en.Vx = -nx * currentSpeed * 1.15f;
                    en.Vy = -ny * currentSpeed * 1.15f;
                }
                else if (tactic == "Flank" && dist > 48f)
                {
                    int fs = en.AiFlankSign >= 0 ? 1 : -1;
                    float fx = nx * 0.65f + -ny * fs * 0.76f;
                    float fy = ny * 0.65f + nx * fs * 0.76f;
                    float fl = MathF.Max(1f, MathF.Sqrt(fx * fx + fy * fy));
                    en.Vx = (fx / fl) * currentSpeed * 1.08f;
                    en.Vy = (fy / fl) * currentSpeed * 1.08f;
                }
                else if (dist > 14f)
                {
                    en.Vx = nx * currentSpeed;
                    en.Vy = ny * currentSpeed;
                }

                if (dist <= meleeRange && en.AiCooldown <= 0f && !enMod.PreventsAction && string.IsNullOrEmpty(en.ActiveClipId))
                {
                    en.AiCooldown = MathF.Max(0.35f, ai.MeleeCooldown > 0f ? ai.MeleeCooldown : 1.4f);
                    float buff = (en.AiPhase2Active ? MathF.Max(1f, ai.BossPhase2AttackBuff) : 1f) * enMod.AttackMult;
                    if (!string.IsNullOrWhiteSpace(ai.AttackClipId))
                    {
                        TriggerClipAnimation(en, ai.AttackClipId, dealDamage: true, comboDamageMult: buff, targetEntityId: primaryThreat.InstanceId);
                        en.ActiveAnimDirX = nx;
                        en.ActiveAnimDirY = ny;
                        if (ai.OnHitStatusEffects.Count > 0)
                            ApplyStatusAppsToTarget(primaryThreat, ai.OnHitStatusEffects, en);
                    }
                    else
                    {
                        ApplyCombatDamage(primaryThreat, Math.Max(5, (int)MathF.Round(10f * buff)), nx * 140f, ny * 140f, en.Name, onHitStatuses: ai.OnHitStatusEffects, attacker: en);
                    }
                    if (tactic == "HitAndRun") en.AiRetreatBurstTimer = 0.85f;
                }
            }
            else
            {
                en.Vx *= 0.8f;
                en.Vy *= 0.8f;
            }
        }
    }

    private void SpawnEnemyShot(RuntimeEntity en, EnemyAiConfig ai, float nx, float ny)
    {
        float pSpeed = ai.ProjectileSpeed > 0f ? ai.ProjectileSpeed : 220f;
        var proj = new RuntimeEntity
        {
            InstanceId = $"enemy_proj_{DateTime.UtcNow.Ticks}_{_rng.Next(100, 999)}",
            Name = "Enemy Shot",
            PrefabId = string.IsNullOrEmpty(ai.ProjectilePrefab) ? "prefab_totem" : ai.ProjectilePrefab,
            X = en.X + en.Physics.Width * 0.5f - 6f,
            Y = en.Y + en.Physics.Height * 0.5f - 6f,
            Vx = nx * pSpeed,
            Vy = ny * pSpeed,
            Physics = new PhysicsBodyConfig { Width = 12, Height = 12, IsSolid = false, IsStatic = false },
            Tags = new List<string> { "projectile" }
        };
        proj.LocalNumbers["ttl"] = 2.5;
        if (ai.OnHitStatusEffects.Count > 0)
            proj.LocalStrings["_onHitStatusesJson"] = JsonSerializer.Serialize(ai.OnHitStatusEffects, JsonStorage.Options);
        Entities.Add(proj);
        _audioManager?.PlaySe("assets/audio/sfx/fireball.wav", 0.65f);
    }

    private void StepCompanionClassAI(float dt)
    {
        var player = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player == null) return;
        var companions = Entities.Where(e => !e.Destroyed && e.Tags.Contains("ally") && e.CompanionAi != null).ToList();
        if (companions.Count == 0) return;

        var enemies = Entities.Where(e => !e.Destroyed && e.Tags.Contains("enemy")).ToList();
        float followDist = GameSystem.PartyAiConfig?.FollowDistance > 0f ? GameSystem.PartyAiConfig.FollowDistance : 54f;
        double playerHp = GlobalVars.TryGetValue("player_hp", out var php) ? php : SystemUi.StartingHp;
        double playerMaxHp = Math.Max(1, GameSystem.Characters.FirstOrDefault()?.MaxHp ?? SystemUi.StartingHp);

        foreach (var comp in companions)
        {
            var cfg = comp.CompanionAi!;
            if (comp.AiCooldown > 0f) comp.AiCooldown = MathF.Max(0f, comp.AiCooldown - dt);
            var compMod = AggregateStatusModifiers(comp.Statuses);
            if (compMod.PreventsAction && compMod.PreventsMovement)
            {
                comp.Vx = 0f;
                comp.Vy = 0f;
                comp.IsGuarding = false;
                continue;
            }

            float moveSpeed = MathF.Max(75f, 95f + cfg.Spd * 2.4f) * (compMod.PreventsMovement ? 0f : compMod.MoveSpeedMult);
            float cx = comp.X + comp.Physics.Width * 0.5f;
            float cy = comp.Y + comp.Physics.Height * 0.5f;
            float lx = player.X + player.Physics.Width * 0.5f;
            float ly = player.Y + player.Physics.Height * 0.5f;

            // Healer / PetSupport check
            bool isHealer = cfg.CombatClass is "Healer" or "PetSupport";
            if (isHealer && comp.AiCooldown <= 0f)
            {
                double pPct = (playerHp / playerMaxHp) * 100.0;
                RuntimeEntity? lowAlly = null;
                double lowPct = Math.Clamp(cfg.HealThresholdPercent, 15f, 95f);
                bool healPlayer = pPct < lowPct;
                if (healPlayer) lowPct = pPct;
                foreach (var al in companions)
                {
                    double ah = al.LocalNumbers.TryGetValue("hp", out var v) ? v : 80;
                    double am = al.LocalNumbers.TryGetValue("max_hp", out var mv) && mv > 0 ? mv : 80;
                    double pct = (ah / am) * 100.0;
                    if (pct < lowPct) { lowPct = pct; lowAlly = al; healPlayer = false; }
                }
                if (healPlayer || lowAlly != null)
                {
                    int amt = Math.Max(12, (int)Math.Round(cfg.Mat * 1.1 + cfg.Atk * 0.4 + 14));
                    comp.AiCooldown = MathF.Max(0.8f, cfg.SkillCooldown);
                    if (healPlayer)
                    {
                        playerHp = Math.Min(playerMaxHp, playerHp + amt);
                        GlobalVars["player_hp"] = playerHp;
                        player.VfxFlashColor = "#22c55e";
                        player.VfxFlashAlpha = 0.6f;
                        SpawnFloatingText(player, $"+{amt}", "heal");
                        Log($"[Heal] {comp.Name} hồi +{amt} HP cho Hero");
                    }
                    else if (lowAlly != null)
                    {
                        double ah = lowAlly.LocalNumbers.TryGetValue("hp", out var v) ? v : 80;
                        double am = lowAlly.LocalNumbers.TryGetValue("max_hp", out var mv) && mv > 0 ? mv : 80;
                        lowAlly.LocalNumbers["hp"] = Math.Min(am, ah + amt);
                        lowAlly.VfxFlashColor = "#22c55e";
                        lowAlly.VfxFlashAlpha = 0.6f;
                        SpawnFloatingText(lowAlly, $"+{amt}", "heal");
                        Log($"[Heal] {comp.Name} hồi +{amt} HP cho {lowAlly.Name}");
                    }
                    _audioManager?.PlaySe("assets/audio/sfx/chime.wav", 0.55f);
                    continue;
                }
            }

            float angleOffset = (cfg.SlotIndex + 1) * MathF.PI * 0.55f + (player.FacingSign < 0 ? 0.35f : MathF.PI - 0.35f);
            float fDist = MathF.Max(36f, followDist) * (cfg.IsPet ? 0.72f : 1f);
            float formX = lx + MathF.Cos(angleOffset) * fDist;
            float formY = ly + MathF.Sin(angleOffset) * fDist;

            float engageR = cfg.Tactic == "Aggressive" ? 340f : cfg.Tactic == "Defensive" ? 145f : cfg.Tactic == "SupportOnly" ? 200f : 245f;
            RuntimeEntity? chosen = null;
            float bestScore = float.MaxValue;
            foreach (var en in enemies)
            {
                float ex = en.X + en.Physics.Width * 0.5f;
                float ey = en.Y + en.Physics.Height * 0.5f;
                float dl = MathF.Sqrt((ex - lx) * (ex - lx) + (ey - ly) * (ey - ly));
                float ds = MathF.Sqrt((ex - cx) * (ex - cx) + (ey - cy) * (ey - cy));
                if (dl > engageR && ds > engageR * 0.8f) continue;
                float sc = cfg.Tactic == "ProtectLeader" ? dl * 0.85f + ds * 0.15f : ds;
                if (sc < bestScore) { bestScore = sc; chosen = en; }
            }

            comp.IsGuarding = false;
            if (chosen == null || (cfg.Tactic == "SupportOnly" && !isHealer))
            {
                float fdx = formX - cx;
                float fdy = formY - cy;
                float fd = MathF.Sqrt(fdx * fdx + fdy * fdy);
                if (fd > 14f)
                {
                    comp.Vx = (fdx / fd) * moveSpeed;
                    comp.Vy = (fdy / fd) * moveSpeed;
                    comp.FacingSign = fdx >= 0f ? 1 : -1;
                }
                else { comp.Vx = 0f; comp.Vy = 0f; }
                continue;
            }

            float tex = chosen.X + chosen.Physics.Width * 0.5f;
            float tey = chosen.Y + chosen.Physics.Height * 0.5f;
            float edx = tex - cx;
            float edy = tey - cy;
            float edist = MathF.Max(1f, MathF.Sqrt(edx * edx + edy * edy));
            float enx = edx / edist;
            float eny = edy / edist;
            comp.FacingSign = edx >= 0f ? 1 : -1;

            bool isRanged = cfg.CombatClass is "Ranger" or "Mage" or "Healer" or "PetMage" or "PetSupport";
            if (isRanged)
            {
                float pref = MathF.Max(95f, cfg.PreferredRange);
                if (edist < pref * 0.65f) { comp.Vx = -enx * moveSpeed; comp.Vy = -eny * moveSpeed; }
                else if (edist > pref * 1.15f) { comp.Vx = enx * moveSpeed; comp.Vy = eny * moveSpeed; }
                else { int s = cfg.SlotIndex % 2 == 0 ? 1 : -1; comp.Vx = -eny * s * moveSpeed * 0.45f; comp.Vy = enx * s * moveSpeed * 0.45f; }

                if (edist <= pref * 1.45f && comp.AiCooldown <= 0f)
                {
                    comp.AiCooldown = MathF.Max(0.5f, cfg.SkillCooldown);
                    bool isMag = cfg.CombatClass is "Mage" or "PetMage" or "Healer";
                    float pSpd = cfg.CombatClass == "Ranger" ? 370f : 300f;
                    int dmg = isMag ? Math.Max(10, (int)MathF.Round(cfg.Mat * 1.35f)) : Math.Max(10, (int)MathF.Round(cfg.Atk * 1.2f + cfg.Spd * 0.35f));
                    var proj = new RuntimeEntity
                    {
                        InstanceId = $"ally_proj_{DateTime.UtcNow.Ticks}_{_rng.Next(100, 999)}",
                        Name = $"{comp.Name} ({cfg.CombatClass})",
                        PrefabId = "prefab_fireball",
                        X = cx - 6f,
                        Y = cy - 6f,
                        Vx = enx * pSpd,
                        Vy = eny * pSpd,
                        Physics = new PhysicsBodyConfig { Width = 12, Height = 12, IsSolid = false, IsStatic = false },
                        Tags = new List<string> { "player_projectile", "ally_projectile" }
                    };
                    proj.LocalNumbers["ttl"] = 2.0;
                    proj.LocalNumbers["_flatDmg"] = dmg;
                    Entities.Add(proj);
                    _audioManager?.PlaySe("assets/audio/sfx/fire_cast.wav", 0.45f);
                }
            }
            else
            {
                float mRange = MathF.Max(32f, cfg.PreferredRange);
                float moveMult = cfg.CombatClass == "Assassin" ? 1.25f : cfg.IsPet ? 1.15f : 1f;
                if (edist > mRange * 0.65f) { comp.Vx = enx * moveSpeed * moveMult; comp.Vy = eny * moveSpeed * moveMult; }
                else { comp.Vx = 0f; comp.Vy = 0f; }

                if (cfg.CombatClass is "Guardian" or "PetTank")
                    comp.IsGuarding = edist < mRange * 2.1f;

                if (edist <= mRange + 10f && comp.AiCooldown <= 0f)
                {
                    comp.AiCooldown = MathF.Max(0.45f, cfg.SkillCooldown);
                    float mult = cfg.CombatClass == "Assassin" ? 1.55f : (cfg.CombatClass is "Guardian" or "PetTank") ? 1f : 1.2f;
                    int dmg = Math.Max(8, (int)MathF.Round((cfg.Atk + cfg.Spd * 0.2f) * mult));
                    float kb = (cfg.CombatClass is "Guardian" or "PetTank") ? 210f : 130f;
                    ApplyCombatDamage(chosen, dmg, enx * kb, eny * kb, $"{comp.Name} ({cfg.CombatClass})");
                    _audioManager?.PlaySe("assets/audio/sfx/slash.wav", 0.55f);
                }
            }
        }
    }

    // =========================================================================
    // CUSTOM STATUS EFFECTS RUNTIME (POISON / STUN / BURN / FREEZE)
    // =========================================================================
    public List<StatusEffectConfig> ResolveStatusEffectCatalog()
    {
        var map = new Dictionary<string, StatusEffectConfig>(StringComparer.OrdinalIgnoreCase);
        if (GameSystem.StatusEffects != null)
        {
            foreach (var st in GameSystem.StatusEffects)
            {
                if (!string.IsNullOrWhiteSpace(st.Id)) map[st.Id] = st;
            }
        }
        var dbTable = _database.Tables.FirstOrDefault(t => t.TableId.Equals("StatusEffects", StringComparison.OrdinalIgnoreCase));
        if (dbTable != null)
        {
            foreach (var row in dbTable.Rows)
            {
                if (string.IsNullOrWhiteSpace(row.Id)) continue;
                var v = row.Values;
                static bool ParseB(Dictionary<string, string> dict, string k, bool fb) =>
                    dict.TryGetValue(k, out var s) ? s.Equals("true", StringComparison.OrdinalIgnoreCase) || s == "1" : fb;
                static float ParseF(Dictionary<string, string> dict, string k, float fb) =>
                    dict.TryGetValue(k, out var s) && float.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var f) ? f : fb;
                static int ParseI(Dictionary<string, string> dict, string k, int fb) =>
                    dict.TryGetValue(k, out var s) && int.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out var n) ? n : fb;

                string name = v.TryGetValue("name", out var nm) && !string.IsNullOrWhiteSpace(nm) ? nm.Trim() : row.Id;
                string badge = v.TryGetValue("badge", out var bg) && !string.IsNullOrWhiteSpace(bg) ? bg.Trim() : name[..Math.Min(3, name.Length)].ToUpperInvariant();
                map[row.Id] = new StatusEffectConfig
                {
                    Id = row.Id,
                    Name = name,
                    Badge = badge,
                    Category = v.TryGetValue("category", out var cat) && !string.IsNullOrWhiteSpace(cat) ? cat : "DoT",
                    Description = v.TryGetValue("description", out var desc) ? desc : string.Empty,
                    Color = v.TryGetValue("color", out var col) && !string.IsNullOrWhiteSpace(col) ? col : "#a855f7",
                    DurationTurns = Math.Max(1, ParseI(v, "durationTurns", 3)),
                    SecondsPerTurn = MathF.Max(0.25f, ParseF(v, "secondsPerTurn", 1.5f)),
                    TickDamageFormula = v.TryGetValue("tickDamageFormula", out var tf) ? tf : "0",
                    TickIntervalSeconds = MathF.Max(0f, ParseF(v, "tickIntervalSeconds", 1.0f)),
                    PreventsMovement = ParseB(v, "preventsMovement", false),
                    PreventsAction = ParseB(v, "preventsAction", false),
                    BreaksOnDamage = ParseB(v, "breaksOnDamage", false),
                    MoveSpeedMultiplier = MathF.Max(0f, ParseF(v, "moveSpeedMultiplier", 1.0f)),
                    AttackMultiplier = MathF.Max(0f, ParseF(v, "attackMultiplier", 1.0f)),
                    DamageTakenMultiplier = MathF.Max(0.1f, ParseF(v, "damageTakenMultiplier", 1.0f)),
                    MaxStacks = Math.Max(1, ParseI(v, "maxStacks", 1)),
                    StackPolicy = v.TryGetValue("stackPolicy", out var sp) && !string.IsNullOrWhiteSpace(sp) ? sp : "Refresh"
                };
            }
        }
        return map.Values.ToList();
    }

    public StatusEffectConfig? FindStatusEffectDefinition(string statusId)
    {
        if (string.IsNullOrWhiteSpace(statusId)) return null;
        var cat = ResolveStatusEffectCatalog();
        return cat.FirstOrDefault(s => s.Id.Equals(statusId, StringComparison.OrdinalIgnoreCase) || s.Name.Equals(statusId, StringComparison.OrdinalIgnoreCase))
            ?? GameSystemConfig.CreateBuiltinStatusEffects().FirstOrDefault(s => s.Id.Equals(statusId, StringComparison.OrdinalIgnoreCase) || s.Name.Equals(statusId, StringComparison.OrdinalIgnoreCase));
    }

    public static (bool PreventsMovement, bool PreventsAction, float MoveSpeedMult, float AttackMult, float DamageTakenMult, string? DominantColor, string? DominantName) AggregateStatusModifiers(
        List<ActiveStatusInstance>? instances)
    {
        if (instances == null || instances.Count == 0)
            return (false, false, 1f, 1f, 1f, null, null);
        bool prevMove = false, prevAct = false;
        float spd = 1f, atk = 1f, taken = 1f;
        string? domCol = null, domName = null;
        foreach (var inst in instances)
        {
            if (inst.PreventsMovement) prevMove = true;
            if (inst.PreventsAction) prevAct = true;
            spd *= MathF.Max(0f, inst.MoveSpeedMultiplier);
            atk *= MathF.Max(0f, inst.AttackMultiplier);
            taken *= MathF.Max(0.1f, inst.DamageTakenMultiplier);
            if (domCol == null || inst.Category.Equals("Control", StringComparison.OrdinalIgnoreCase))
            {
                domCol = inst.Color;
                domName = inst.Name;
            }
        }
        return (prevMove, prevAct, Math.Clamp(spd, 0f, 3f), Math.Clamp(atk, 0f, 3f), Math.Clamp(taken, 0.1f, 4f), domCol, domName);
    }

    public static bool ApplyStatusEffectToList(
        List<ActiveStatusInstance> list,
        StatusEffectConfig def,
        int? durationTurns = null,
        int stacks = 1,
        float casterAtk = 12f,
        float casterMat = 10f,
        int casterLv = 1)
    {
        int turns = Math.Max(1, durationTurns ?? def.DurationTurns);
        float secPerTurn = MathF.Max(0.25f, def.SecondsPerTurn);
        float totalSec = turns * secPerTurn;
        int incStacks = Math.Max(1, stacks);
        int maxStacks = Math.Max(1, def.MaxStacks);

        var existing = list.FirstOrDefault(x => x.StatusId.Equals(def.Id, StringComparison.OrdinalIgnoreCase));
        if (existing != null)
        {
            if (def.StackPolicy.Equals("Ignore", StringComparison.OrdinalIgnoreCase)) return false;
            if (def.StackPolicy.Equals("Extend", StringComparison.OrdinalIgnoreCase))
            {
                existing.RemainingTurns += turns;
                existing.RemainingSeconds += totalSec;
                existing.CasterAtk = MathF.Max(existing.CasterAtk, casterAtk);
                existing.CasterMat = MathF.Max(existing.CasterMat, casterMat);
                return true;
            }
            if (def.StackPolicy.Equals("Stack", StringComparison.OrdinalIgnoreCase))
            {
                existing.Stacks = Math.Min(maxStacks, existing.Stacks + incStacks);
                existing.RemainingTurns = Math.Max(existing.RemainingTurns, turns);
                existing.RemainingSeconds = MathF.Max(existing.RemainingSeconds, totalSec);
                existing.CasterAtk = MathF.Max(existing.CasterAtk, casterAtk);
                existing.CasterMat = MathF.Max(existing.CasterMat, casterMat);
                return true;
            }
            existing.RemainingTurns = Math.Max(existing.RemainingTurns, turns);
            existing.RemainingSeconds = MathF.Max(existing.RemainingSeconds, totalSec);
            existing.TickTimer = 0f;
            existing.CasterAtk = casterAtk;
            existing.CasterMat = casterMat;
            return true;
        }

        list.Add(new ActiveStatusInstance
        {
            StatusId = def.Id,
            Name = def.Name,
            Badge = string.IsNullOrWhiteSpace(def.Badge) ? def.Name[..Math.Min(3, def.Name.Length)].ToUpperInvariant() : def.Badge,
            Category = def.Category,
            Color = string.IsNullOrWhiteSpace(def.Color) ? "#a855f7" : def.Color,
            RemainingTurns = turns,
            SecondsPerTurn = secPerTurn,
            RemainingSeconds = totalSec,
            TickTimer = 0f,
            TickIntervalSeconds = MathF.Max(0f, def.TickIntervalSeconds),
            Stacks = Math.Min(maxStacks, incStacks),
            CasterAtk = casterAtk,
            CasterMat = casterMat,
            CasterLv = casterLv,
            PreventsMovement = def.PreventsMovement,
            PreventsAction = def.PreventsAction,
            BreaksOnDamage = def.BreaksOnDamage,
            MoveSpeedMultiplier = def.MoveSpeedMultiplier,
            AttackMultiplier = def.AttackMultiplier,
            DamageTakenMultiplier = def.DamageTakenMultiplier,
            TickDamageFormula = string.IsNullOrWhiteSpace(def.TickDamageFormula) ? "0" : def.TickDamageFormula
        });
        return true;
    }

    public static List<string> CureStatusEffectsFromList(List<ActiveStatusInstance> list, string statusIdOrAll)
    {
        var removed = new List<string>();
        if (string.IsNullOrWhiteSpace(statusIdOrAll) || statusIdOrAll.Equals("ALL", StringComparison.OrdinalIgnoreCase))
        {
            removed.AddRange(list.Select(s => s.StatusId));
            list.Clear();
            return removed;
        }
        for (int i = list.Count - 1; i >= 0; i--)
        {
            if (list[i].StatusId.Equals(statusIdOrAll, StringComparison.OrdinalIgnoreCase) ||
                list[i].Name.Equals(statusIdOrAll, StringComparison.OrdinalIgnoreCase))
            {
                removed.Add(list[i].StatusId);
                list.RemoveAt(i);
            }
        }
        return removed;
    }

    public static List<string> BreakStatusesOnDamage(List<ActiveStatusInstance> list)
    {
        var broken = new List<string>();
        for (int i = list.Count - 1; i >= 0; i--)
        {
            if (list[i].BreaksOnDamage)
            {
                broken.Add(list[i].StatusId);
                list.RemoveAt(i);
            }
        }
        return broken;
    }

    public bool InflictStatusOnEntity(
        RuntimeEntity target,
        string statusId,
        double chancePercent = 100.0,
        int? durationTurns = null,
        int stacks = 1,
        RuntimeEntity? caster = null)
    {
        if (target.Destroyed) return false;
        double pct = Math.Clamp(chancePercent, 0.0, 100.0);
        if (pct < 100.0 && _rng.NextDouble() * 100.0 > pct) return false;
        var def = FindStatusEffectDefinition(statusId);
        if (def == null) return false;

        var ch = GameSystem.Characters.FirstOrDefault();
        float atk = caster?.CompanionAi?.Atk ?? ch?.Atk ?? 16f;
        float mat = caster?.CompanionAi?.Mat ?? ch?.Mat ?? 16f;
        int lv = ch?.Level ?? 1;
        bool ok = ApplyStatusEffectToList(target.Statuses, def, durationTurns, stacks, atk, mat, lv);
        if (ok)
        {
            target.VfxFlashColor = def.Color;
            target.VfxFlashAlpha = 0.55f;
            SpawnFloatingText(target, def.Badge, "status", def.Color);
            Log($"[Status] {target.Name} <- {def.Name} ({durationTurns ?? def.DurationTurns}T)");
        }
        return ok;
    }

    public void ApplyStatusAppsToTarget(RuntimeEntity target, IEnumerable<SkillStatusApplication>? apps, RuntimeEntity? caster = null)
    {
        if (apps == null) return;
        foreach (var app in apps)
        {
            if (!string.IsNullOrWhiteSpace(app.StatusId))
                InflictStatusOnEntity(target, app.StatusId, app.ChancePercent, app.DurationTurns, Math.Max(1, app.Stacks), caster);
        }
    }

    public static int EvaluateStatusTickAmount(ActiveStatusInstance inst, double maxHp, double curHp, double defStat, int lv = 1)
    {
        string expr = (inst.TickDamageFormula ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(expr) || expr == "0") return 0;
        var vars = new Dictionary<string, double>
        {
            ["target.maxHp"] = Math.Max(1.0, maxHp),
            ["target.hp"] = Math.Max(0.0, curHp),
            ["target.def"] = Math.Max(0.0, defStat),
            ["target.lv"] = Math.Max(1, lv),
            ["caster.atk"] = Math.Max(0f, inst.CasterAtk),
            ["caster.mat"] = Math.Max(0f, inst.CasterMat),
            ["caster.lv"] = Math.Max(1, inst.CasterLv),
            ["stacks"] = Math.Max(1, inst.Stacks),
            ["turns"] = Math.Max(1, inst.RemainingTurns)
        };
        return Math.Max(0, (int)Math.Round(DatabaseEditorWindow.EvaluateFormula(expr, vars)));
    }

    private void StepAllEntityStatuses(float dt)
    {
        if (dt <= 0f) return;
        float clampedDt = MathF.Min(dt, 0.1f);
        var lead = GameSystem.Characters.FirstOrDefault();

        foreach (var ent in Entities.Where(e => !e.Destroyed && e.Statuses.Count > 0).ToList())
        {
            bool isPlayer = ent.Tags.Contains("player");
            bool isAlly = ent.Tags.Contains("ally");
            bool isEnemy = ent.Tags.Contains("enemy");
            double maxHp = isPlayer
                ? (lead?.MaxHp ?? Math.Max(100, SystemUi.StartingHp))
                : (ent.LocalNumbers.TryGetValue("max_hp", out var mh) && mh > 0 ? mh : 80.0);
            double curHp = isPlayer
                ? (GlobalVars.TryGetValue("player_hp", out var ph) ? ph : maxHp)
                : (ent.LocalNumbers.TryGetValue("hp", out var eh) ? eh : maxHp);
            double defStat = isPlayer ? (lead?.Def ?? 12) : 6.0;
            int lv = isPlayer ? (lead?.Level ?? 1) : 1;

            for (int i = ent.Statuses.Count - 1; i >= 0; i--)
            {
                var st = ent.Statuses[i];
                st.RemainingSeconds = MathF.Max(0f, st.RemainingSeconds - clampedDt);
                float turnLen = MathF.Max(0.25f, st.SecondsPerTurn);
                st.RemainingTurns = Math.Max(0, (int)MathF.Ceiling(st.RemainingSeconds / turnLen));

                if (st.TickIntervalSeconds > 0f && !string.IsNullOrWhiteSpace(st.TickDamageFormula) && st.TickDamageFormula.Trim() != "0")
                {
                    st.TickTimer += clampedDt;
                    while (st.TickTimer >= st.TickIntervalSeconds)
                    {
                        st.TickTimer -= st.TickIntervalSeconds;
                        int amt = EvaluateStatusTickAmount(st, maxHp, curHp, defStat, lv);
                        if (amt <= 0) continue;
                        bool isHeal = st.Category.Equals("Buff", StringComparison.OrdinalIgnoreCase);
                        if (isHeal)
                        {
                            curHp = Math.Min(maxHp, curHp + amt);
                            if (isPlayer) GlobalVars["player_hp"] = curHp;
                            else ent.LocalNumbers["hp"] = curHp;
                            SpawnFloatingText(ent, $"+{amt}", "status", st.Color);
                        }
                        else
                        {
                            curHp = Math.Max(0, curHp - amt);
                            if (isPlayer) GlobalVars["player_hp"] = curHp;
                            else if (isAlly && curHp <= 0)
                            {
                                curHp = Math.Max(12, Math.Round(maxHp * 0.25));
                                ent.LocalNumbers["hp"] = curHp;
                            }
                            else
                            {
                                ent.LocalNumbers["hp"] = curHp;
                            }
                            ent.VfxFlashColor = st.Color;
                            ent.VfxFlashAlpha = 0.4f;
                            SpawnFloatingText(ent, $"-{amt} {st.Badge}", "status", st.Color);
                            if (isEnemy && curHp <= 0)
                            {
                                ent.Destroyed = true;
                                ExecuteLootDrop(ent);
                                break;
                            }
                        }
                    }
                }
                if (ent.Destroyed) break;
                if (st.RemainingSeconds <= 0.001f)
                    ent.Statuses.RemoveAt(i);
            }
        }
    }

    public static int ComputeAutoTileMask(TileLayerData layer, int width, int height, int col, int row, int tileId)
    {
        int mask = 0;
        bool Same(int c, int r) =>
            c >= 0 && c < width && r >= 0 && r < height && layer.Tiles[r * width + c] == tileId;
        if (Same(col, row - 1)) mask |= 1;
        if (Same(col + 1, row)) mask |= 2;
        if (Same(col + 1, row + 1)) { }
        if (Same(col, row + 1)) mask |= 4;
        if (Same(col - 1, row)) mask |= 8;
        return mask;
    }

    // =========================================================================
    // RANDOMIZED EQUIPMENT GENERATOR & ENCHANTING ENGINE (+0..+15 MU/LINEAGE/DNF)
    // =========================================================================

    public static EquipmentInstanceData? CloneEquipmentInstance(EquipmentInstanceData? src)
    {
        if (src == null) return null;
        return new EquipmentInstanceData
        {
            InstanceId = src.InstanceId,
            TemplateId = src.TemplateId,
            BaseName = src.BaseName,
            Slot = src.Slot,
            Ruleset = src.Ruleset,
            Rarity = src.Rarity,
            GradePercent = src.GradePercent,
            EnchantLevel = src.EnchantLevel,
            RolledStats = new Dictionary<string, float>(src.RolledStats),
            Affixes = src.Affixes.Select(a => new EquipmentRolledAffix
            {
                Id = a.Id,
                Label = a.Label,
                Category = a.Category,
                Stat = a.Stat,
                BaseValue = a.BaseValue,
                StatusId = a.StatusId,
                StatusBaseChance = a.StatusBaseChance,
                EffectTag = a.EffectTag,
                Description = a.Description
            }).ToList(),
            EnchantRule = new EquipmentEnchantRule
            {
                MaxEnchant = src.EnchantRule.MaxEnchant,
                SafeLimit = src.EnchantRule.SafeLimit,
                CurveType = src.EnchantRule.CurveType,
                GrowthPercentPerLevel = src.EnchantRule.GrowthPercentPerLevel,
                BaseSuccessRate = src.EnchantRule.BaseSuccessRate,
                SuccessDecayPerLevel = src.EnchantRule.SuccessDecayPerLevel,
                FailPenalty = src.EnchantRule.FailPenalty,
                BaseGoldCost = src.EnchantRule.BaseGoldCost,
                CostGrowthMultiplier = src.EnchantRule.CostGrowthMultiplier,
                ProtectionCostMultiplier = src.EnchantRule.ProtectionCostMultiplier,
                AllowBlessedJump = src.EnchantRule.AllowBlessedJump
            }
        };
    }

    public static EquippedGearMap? CloneEquippedGearMap(EquippedGearMap? src)
    {
        if (src == null) return null;
        return new EquippedGearMap
        {
            Weapon = CloneEquipmentInstance(src.Weapon),
            Armor = CloneEquipmentInstance(src.Armor),
            Accessory = CloneEquipmentInstance(src.Accessory)
        };
    }

    public static GameItemEntry CloneItemEntry(GameItemEntry it, int quantityOverride = -1) => new()
    {
        Id = it.Id,
        Name = it.Name,
        Category = it.Category,
        Quantity = quantityOverride > 0 ? quantityOverride : it.Quantity,
        HealHp = it.HealHp,
        HealMp = it.HealMp,
        Price = it.Price,
        IconIndex = it.IconIndex,
        Description = it.Description,
        CureStatusIds = new List<string>(it.CureStatusIds),
        ApplyStatusEffects = new List<SkillStatusApplication>(it.ApplyStatusEffects),
        EquipmentData = CloneEquipmentInstance(it.EquipmentData)
    };

    public List<EquipmentTemplateConfig> ResolveEquipmentTemplateCatalog()
    {
        var map = new Dictionary<string, EquipmentTemplateConfig>(StringComparer.OrdinalIgnoreCase);
        foreach (var tpl in GameSystem.EquipmentTemplates ?? new List<EquipmentTemplateConfig>())
        {
            if (!string.IsNullOrWhiteSpace(tpl.Id)) map[tpl.Id] = tpl;
        }
        var table = _database?.Tables.FirstOrDefault(t => t.TableId.Equals("EquipmentTemplates", StringComparison.OrdinalIgnoreCase));
        if (table != null)
        {
            foreach (var row in table.Rows)
            {
                if (string.IsNullOrWhiteSpace(row.Id)) continue;
                var v = row.Values;
                string slot = v.TryGetValue("slot", out var sl) && !string.IsNullOrWhiteSpace(sl) ? sl : "Weapon";
                string ruleset = v.TryGetValue("ruleset", out var rs) && !string.IsNullOrWhiteSpace(rs) ? rs : "MU";
                var baseRule = GameSystemConfig.CreateEnchantRulePreset(ruleset, slot);
                int.TryParse(v.GetValueOrDefault("gradePercentMin", "85"), out int gMin);
                int.TryParse(v.GetValueOrDefault("gradePercentMax", "115"), out int gMax);
                int.TryParse(v.GetValueOrDefault("affixMinCount", "1"), out int aMin);
                int.TryParse(v.GetValueOrDefault("affixMaxCount", "3"), out int aMax);
                int.TryParse(v.GetValueOrDefault("maxEnchant", baseRule.MaxEnchant.ToString()), out int maxEnch);
                int.TryParse(v.GetValueOrDefault("safeLimit", baseRule.SafeLimit.ToString()), out int safeLim);
                float.TryParse(v.GetValueOrDefault("growthPercentPerLevel", baseRule.GrowthPercentPerLevel.ToString(CultureInfo.InvariantCulture)), NumberStyles.Float, CultureInfo.InvariantCulture, out float growthPct);

                var ranges = new List<EquipmentAttrRange>();
                if (v.TryGetValue("attrRangesJson", out var rawRanges) && !string.IsNullOrWhiteSpace(rawRanges))
                {
                    foreach (var part in rawRanges.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                    {
                        var kv = part.Split(':', StringSplitOptions.TrimEntries);
                        if (kv.Length != 2) continue;
                        var mm = kv[1].Split('-', StringSplitOptions.TrimEntries);
                        if (mm.Length == 2 &&
                            float.TryParse(mm[0], NumberStyles.Float, CultureInfo.InvariantCulture, out float mn) &&
                            float.TryParse(mm[1], NumberStyles.Float, CultureInfo.InvariantCulture, out float mx))
                        {
                            ranges.Add(new EquipmentAttrRange { Stat = kv[0], Min = mn, Max = Math.Max(mn, mx) });
                        }
                    }
                }
                if (ranges.Count == 0 && map.TryGetValue(row.Id, out var existing))
                    ranges = existing.AttrRanges;

                map[row.Id] = new EquipmentTemplateConfig
                {
                    Id = row.Id,
                    Name = v.TryGetValue("name", out var nm) && !string.IsNullOrWhiteSpace(nm) ? nm : row.Id,
                    Slot = slot,
                    Ruleset = ruleset,
                    Rarity = v.TryGetValue("rarity", out var rar) && !string.IsNullOrWhiteSpace(rar) ? rar : "Rare",
                    GradePercentMin = Math.Clamp(gMin > 0 ? gMin : 85, 50, 140),
                    GradePercentMax = Math.Clamp(gMax > 0 ? gMax : 115, 60, 150),
                    Description = v.GetValueOrDefault("description", string.Empty),
                    AttrRanges = ranges,
                    AffixMinCount = Math.Max(0, aMin),
                    AffixMaxCount = Math.Max(Math.Max(0, aMin), aMax),
                    AffixPool = map.TryGetValue(row.Id, out var exTpl) ? exTpl.AffixPool : new(),
                    EnchantRule = new EquipmentEnchantRule
                    {
                        MaxEnchant = Math.Clamp(maxEnch > 0 ? maxEnch : baseRule.MaxEnchant, 1, 20),
                        SafeLimit = Math.Clamp(safeLim, 0, 15),
                        CurveType = v.TryGetValue("curveType", out var ct) && !string.IsNullOrWhiteSpace(ct) ? ct : baseRule.CurveType,
                        GrowthPercentPerLevel = MathF.Max(1f, growthPct > 0f ? growthPct : baseRule.GrowthPercentPerLevel),
                        FailPenalty = v.TryGetValue("failPenalty", out var fp) && !string.IsNullOrWhiteSpace(fp) ? fp : baseRule.FailPenalty,
                        BaseSuccessRate = baseRule.BaseSuccessRate,
                        SuccessDecayPerLevel = baseRule.SuccessDecayPerLevel,
                        BaseGoldCost = baseRule.BaseGoldCost,
                        CostGrowthMultiplier = baseRule.CostGrowthMultiplier,
                        ProtectionCostMultiplier = baseRule.ProtectionCostMultiplier,
                        AllowBlessedJump = baseRule.AllowBlessedJump
                    }
                };
            }
        }
        return map.Values.ToList();
    }

    public EquipmentInstanceData RollEquipmentInstance(
        EquipmentTemplateConfig tpl,
        string? rulesetOverride = null,
        int minEnchant = 0,
        int maxEnchant = 0)
    {
        string ruleset = !string.IsNullOrWhiteSpace(rulesetOverride) ? rulesetOverride : tpl.Ruleset;
        int gMin = Math.Min(tpl.GradePercentMin, tpl.GradePercentMax);
        int gMax = Math.Max(tpl.GradePercentMin, tpl.GradePercentMax);
        int grade = _rng.Next(Math.Max(50, gMin), Math.Max(Math.Max(50, gMin), gMax) + 1);
        double gradeScale = grade / 100.0;

        var rolledStats = new Dictionary<string, float>();
        foreach (var r in tpl.AttrRanges)
        {
            double mn = Math.Min(r.Min, r.Max);
            double mx = Math.Max(r.Min, r.Max);
            double raw = mn + _rng.NextDouble() * (mx - mn);
            float val = (float)Math.Round(raw * gradeScale);
            if (val > 0f) rolledStats[r.Stat] = val;
        }

        var rolledAffixes = new List<EquipmentRolledAffix>();
        var pool = new List<EquipmentAffixPoolEntry>(tpl.AffixPool);
        int aMin = Math.Max(0, tpl.AffixMinCount);
        int aMax = Math.Max(aMin, tpl.AffixMaxCount);
        int targetAffixes = Math.Min(pool.Count, _rng.Next(aMin, aMax + 1));
        for (int i = 0; i < targetAffixes && pool.Count > 0; i++)
        {
            int totalW = Math.Max(1, pool.Sum(a => Math.Max(1, a.Weight)));
            int pick = _rng.Next(totalW);
            int acc = 0;
            int idx = 0;
            for (int j = 0; j < pool.Count; j++)
            {
                acc += Math.Max(1, pool[j].Weight);
                if (pick < acc) { idx = j; break; }
            }
            var entry = pool[idx];
            pool.RemoveAt(idx);
            float val = (float)Math.Round(entry.Min + _rng.NextDouble() * Math.Max(0f, entry.Max - entry.Min));
            float? stChance = entry.StatusId != null
                ? (float)Math.Round((entry.StatusChanceMin ?? 12f) + _rng.NextDouble() * Math.Max(0f, (entry.StatusChanceMax ?? 25f) - (entry.StatusChanceMin ?? 12f)))
                : null;
            rolledAffixes.Add(new EquipmentRolledAffix
            {
                Id = entry.Id,
                Label = entry.Label,
                Category = entry.Category,
                Stat = entry.Stat,
                BaseValue = val,
                StatusId = entry.StatusId,
                StatusBaseChance = stChance,
                EffectTag = entry.EffectTag,
                Description = entry.Description
            });
        }

        var rule = tpl.EnchantRule ?? GameSystemConfig.CreateEnchantRulePreset(ruleset, tpl.Slot);
        int eMin = Math.Clamp(minEnchant, 0, rule.MaxEnchant);
        int eMax = Math.Clamp(maxEnchant, eMin, rule.MaxEnchant);
        int startEnchant = _rng.Next(eMin, eMax + 1);

        return new EquipmentInstanceData
        {
            InstanceId = $"eq_{tpl.Id}_{Guid.NewGuid().ToString("N")[..6]}",
            TemplateId = tpl.Id,
            BaseName = tpl.Name,
            Slot = tpl.Slot,
            Ruleset = ruleset,
            Rarity = tpl.Rarity,
            GradePercent = grade,
            EnchantLevel = startEnchant,
            RolledStats = rolledStats,
            Affixes = rolledAffixes,
            EnchantRule = new EquipmentEnchantRule
            {
                MaxEnchant = rule.MaxEnchant,
                SafeLimit = rule.SafeLimit,
                CurveType = rule.CurveType,
                GrowthPercentPerLevel = rule.GrowthPercentPerLevel,
                BaseSuccessRate = rule.BaseSuccessRate,
                SuccessDecayPerLevel = rule.SuccessDecayPerLevel,
                FailPenalty = rule.FailPenalty,
                BaseGoldCost = rule.BaseGoldCost,
                CostGrowthMultiplier = rule.CostGrowthMultiplier,
                ProtectionCostMultiplier = rule.ProtectionCostMultiplier,
                AllowBlessedJump = rule.AllowBlessedJump
            }
        };
    }

    public static string FormatEquipmentDisplayName(EquipmentInstanceData eq) =>
        eq.EnchantLevel > 0 ? $"+{eq.EnchantLevel} {eq.BaseName}" : eq.BaseName;

    public static (Dictionary<string, float> Stats, List<SkillStatusApplication> OnHitStatuses, List<string> EffectTags, float Mult) EvaluateEquipmentEffectiveStats(EquipmentInstanceData eq)
    {
        var r = eq.EnchantRule;
        int lv = Math.Max(0, eq.EnchantLevel);
        double pct = Math.Max(0.01, r.GrowthPercentPerLevel / 100.0);
        double mult = r.CurveType switch
        {
            "Linear" => 1.0 + lv * pct,
            "StepBreak" => 1.0 + lv * pct + (lv >= 7 ? 0.25 : 0.0) + (lv >= 10 ? 0.45 : 0.0) + (lv >= 13 ? 0.8 : 0.0),
            _ => Math.Pow(1.0 + pct, lv)
        };

        var stats = new Dictionary<string, float>();
        foreach (var kv in eq.RolledStats)
            stats[kv.Key] = (float)Math.Round(kv.Value * mult);
        foreach (var af in eq.Affixes)
        {
            if (!string.IsNullOrWhiteSpace(af.Stat) && af.BaseValue > 0f)
            {
                double scaled = Math.Round(af.BaseValue * (1.0 + lv * 0.06));
                stats[af.Stat] = (stats.TryGetValue(af.Stat, out var cur) ? cur : 0f) + (float)scaled;
            }
        }
        var statuses = eq.Affixes
            .Where(a => !string.IsNullOrWhiteSpace(a.StatusId))
            .Select(a => new SkillStatusApplication
            {
                StatusId = a.StatusId!,
                ChancePercent = MathF.Min(95f, (a.StatusBaseChance ?? 15f) + lv * 1.5f),
                Stacks = 1
            })
            .ToList();
        var tags = eq.Affixes
            .Where(a => !string.IsNullOrWhiteSpace(a.EffectTag))
            .Select(a => a.EffectTag!)
            .Distinct()
            .ToList();
        return (stats, statuses, tags, (float)mult);
    }

    public (int Atk, int Def, int Mat, int Spd, int Luk, int MaxHp, int MaxMp, float CritChanceBonus, float CritDamageBonus, float LifeStealPercent, float EvasionBonus, float DamageReductionPercent, List<SkillStatusApplication> OnHitStatuses) ResolveCharacterCombatProfile(GameCharacterConfig? ch)
    {
        int atk = ch?.Atk ?? 24;
        int def = ch?.Def ?? 14;
        int mat = ch?.Mat ?? 18;
        int spd = ch?.Spd ?? 20;
        int luk = ch?.Luk ?? 14;
        int maxHp = ch?.MaxHp ?? Math.Max(100, SystemUi.StartingHp);
        int maxMp = ch?.MaxMp ?? 45;
        float critCh = 0f, critDmg = 0f, leech = 0f, eva = 0f, dr = 0f;
        var statuses = new List<SkillStatusApplication>();

        if (ch?.EquippedGear != null)
        {
            foreach (var eq in new[] { ch.EquippedGear.Weapon, ch.EquippedGear.Armor, ch.EquippedGear.Accessory })
            {
                if (eq == null) continue;
                var eval = EvaluateEquipmentEffectiveStats(eq);
                atk += (int)eval.Stats.GetValueOrDefault("atk", 0f);
                def += (int)eval.Stats.GetValueOrDefault("def", 0f);
                mat += (int)eval.Stats.GetValueOrDefault("mat", 0f);
                spd += (int)eval.Stats.GetValueOrDefault("spd", 0f);
                luk += (int)eval.Stats.GetValueOrDefault("luk", 0f);
                maxHp += (int)eval.Stats.GetValueOrDefault("maxHp", 0f);
                maxMp += (int)eval.Stats.GetValueOrDefault("maxMp", 0f);
                critCh += eval.Stats.GetValueOrDefault("critChance", 0f);
                critDmg += eval.Stats.GetValueOrDefault("critDamage", 0f);
                leech += eval.Stats.GetValueOrDefault("lifeSteal", 0f);
                eva += eval.Stats.GetValueOrDefault("evasion", 0f);
                dr += eval.Stats.GetValueOrDefault("damageReduction", 0f);
                statuses.AddRange(eval.OnHitStatuses);
            }
        }
        return (atk, def, mat, spd, luk, maxHp, maxMp, critCh, critDmg, leech, eva, dr, statuses);
    }

    public static GameItemEntry EquipmentInstanceToItemEntry(EquipmentInstanceData eq) => new()
    {
        Id = eq.InstanceId,
        Name = FormatEquipmentDisplayName(eq),
        Category = eq.Slot == "Armor" ? "Armor" : "Weapon",
        Quantity = 1,
        Price = Math.Max(80, 120 * (eq.EnchantLevel + 1)),
        Description = $"[{eq.Ruleset} · {eq.Rarity} · Grade {eq.GradePercent}%]",
        EquipmentData = CloneEquipmentInstance(eq)
    };

    public static (bool CanEnchant, int SuccessRate, int GoldCost, string EffectivePenalty, bool IsSafe) GetEnchantPreview(EquipmentInstanceData eq, bool useProtection)
    {
        var r = eq.EnchantRule;
        if (eq.EnchantLevel >= r.MaxEnchant) return (false, 0, 0, "None", true);
        int nextLv = eq.EnchantLevel + 1;
        bool isSafe = nextLv <= r.SafeLimit;
        int overSteps = Math.Max(0, nextLv - r.SafeLimit);
        int rate = isSafe ? 100 : Math.Clamp(r.BaseSuccessRate - overSteps * r.SuccessDecayPerLevel, 12, 98);
        double baseCost = r.BaseGoldCost * Math.Pow(Math.Max(1.05, r.CostGrowthMultiplier), eq.EnchantLevel);
        int goldCost = (int)Math.Max(10, Math.Round(baseCost * (useProtection && !isSafe ? Math.Max(1f, r.ProtectionCostMultiplier) : 1.0)));
        string penalty = (isSafe || useProtection) ? "None" : r.FailPenalty;
        return (true, rate, goldCost, penalty, isSafe);
    }

    public (bool Success, bool Destroyed, int OldLevel, int NewLevel, string Message) AttemptEnchantEquipment(EquipmentInstanceData eq, bool useProtection, bool useBlessed)
    {
        var prev = GetEnchantPreview(eq, useProtection);
        if (!prev.CanEnchant) return (false, false, eq.EnchantLevel, eq.EnchantLevel, "Already max +N");
        int oldLv = eq.EnchantLevel;
        bool pass = prev.IsSafe || _rng.NextDouble() * 100.0 <= prev.SuccessRate;
        if (pass)
        {
            int jump = useBlessed && eq.EnchantRule.AllowBlessedJump && _rng.NextDouble() < 0.38 ? 2 : 1;
            eq.EnchantLevel = Math.Min(eq.EnchantRule.MaxEnchant, oldLv + jump);
            return (true, false, oldLv, eq.EnchantLevel, $"Enchant +{eq.EnchantLevel} Success!");
        }
        if (prev.EffectivePenalty == "Destroy")
            return (false, true, oldLv, 0, $"Shattered (+{oldLv} -> Destroyed)");
        if (prev.EffectivePenalty == "Downgrade1")
            eq.EnchantLevel = Math.Max(0, oldLv - 1);
        else if (prev.EffectivePenalty == "ResetSafe")
            eq.EnchantLevel = Math.Min(oldLv, eq.EnchantRule.SafeLimit);
        return (false, false, oldLv, eq.EnchantLevel, $"Enchant Failed (+{oldLv} -> +{eq.EnchantLevel})");
    }

    public void EquipItemById(string itemId, int charIdx = 0)
    {
        if (GameSystem.Characters.Count == 0) return;
        int idx = Math.Clamp(charIdx, 0, GameSystem.Characters.Count - 1);
        var ch = GameSystem.Characters[idx];
        int invIdx = Inventory.FindIndex(i => i.Id.Equals(itemId, StringComparison.OrdinalIgnoreCase) && i.EquipmentData != null);
        if (invIdx < 0) return;
        var item = Inventory[invIdx];
        var eq = CloneEquipmentInstance(item.EquipmentData)!;
        Inventory.RemoveAt(invIdx);

        ch.EquippedGear ??= new EquippedGearMap();
        EquipmentInstanceData? replaced = eq.Slot switch
        {
            "Armor" => ch.EquippedGear.Armor,
            "Accessory" => ch.EquippedGear.Accessory,
            _ => ch.EquippedGear.Weapon
        };
        if (replaced != null) Inventory.Add(EquipmentInstanceToItemEntry(replaced));

        if (eq.Slot == "Armor") { ch.EquippedGear.Armor = eq; ch.ArmorName = FormatEquipmentDisplayName(eq); }
        else if (eq.Slot == "Accessory") { ch.EquippedGear.Accessory = eq; ch.AccessoryName = FormatEquipmentDisplayName(eq); }
        else { ch.EquippedGear.Weapon = eq; ch.WeaponName = FormatEquipmentDisplayName(eq); }

        _audioManager?.PlaySe("assets/audio/sfx/chime.wav", 0.75f);
        Log($"[Equip] {ch.Name} equipped {FormatEquipmentDisplayName(eq)}");
    }

    public void UnequipCharacterSlot(int charIdx, string slotName)
    {
        if (GameSystem.Characters.Count == 0) return;
        var ch = GameSystem.Characters[Math.Clamp(charIdx, 0, GameSystem.Characters.Count - 1)];
        if (ch.EquippedGear == null) return;
        EquipmentInstanceData? cur = slotName switch
        {
            "Armor" => ch.EquippedGear.Armor,
            "Accessory" => ch.EquippedGear.Accessory,
            _ => ch.EquippedGear.Weapon
        };
        if (cur == null) return;
        Inventory.Add(EquipmentInstanceToItemEntry(cur));
        if (slotName == "Armor") { ch.EquippedGear.Armor = null; ch.ArmorName = "None"; }
        else if (slotName == "Accessory") { ch.EquippedGear.Accessory = null; ch.AccessoryName = "None"; }
        else { ch.EquippedGear.Weapon = null; ch.WeaponName = "None"; }
        Log($"[Equip] {ch.Name} unequipped {FormatEquipmentDisplayName(cur)}");
    }

    public void EnchantEquippedSlot(int charIdx, string slotName, bool useProtection, bool useBlessed)
    {
        if (GameSystem.Characters.Count == 0) return;
        var ch = GameSystem.Characters[Math.Clamp(charIdx, 0, GameSystem.Characters.Count - 1)];
        var eq = slotName switch
        {
            "Armor" => ch.EquippedGear?.Armor,
            "Accessory" => ch.EquippedGear?.Accessory,
            _ => ch.EquippedGear?.Weapon
        };
        if (eq == null) return;
        var preview = GetEnchantPreview(eq, useProtection);
        if (!preview.CanEnchant) return;
        double gold = GlobalVars.TryGetValue("gold", out var g) ? g : 0;
        if (gold < preview.GoldCost) { Log($"[Forge] Need {preview.GoldCost}G"); return; }
        GlobalVars["gold"] = Math.Max(0, gold - preview.GoldCost);
        var res = AttemptEnchantEquipment(eq, useProtection, useBlessed);
        var pl = Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (res.Destroyed)
        {
            if (slotName == "Armor") { ch.EquippedGear!.Armor = null; ch.ArmorName = "None"; }
            else if (slotName == "Accessory") { ch.EquippedGear!.Accessory = null; ch.AccessoryName = "None"; }
            else { ch.EquippedGear!.Weapon = null; ch.WeaponName = "None"; }
            SpawnFloatingText(pl, "SHATTERED!", "damage", "#f87171");
        }
        else
        {
            string dn = FormatEquipmentDisplayName(eq);
            if (slotName == "Armor") ch.ArmorName = dn;
            else if (slotName == "Accessory") ch.AccessoryName = dn;
            else ch.WeaponName = dn;
            SpawnFloatingText(pl, res.Success ? $"+{res.NewLevel}!" : "FAIL", res.Success ? "heal" : "damage", res.Success ? "#fbbf24" : "#fb923c");
        }
        Log($"[Forge] {res.Message}");
    }
}
