using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Numerics;
using ImGuiNET;
using MakerForge2D.Core;
using MakerForge2D.Models;
using Raylib_cs;

namespace MakerForge2D.Plugins;

/// <summary>
/// JRPG Turn-Based Combat Plugin.
/// Colliding with an "enemy" entity (or calling StartBattle) pauses map exploration,
/// builds an AGI-sorted turn queue, renders an RPG Maker style ImGui Battle Window
/// (Attack / Skill / Guard / Escape), and spawns floating damage popups + hit flash.
/// </summary>
public sealed class JRPG_TurnBased_Combat : IEnginePlugin
{
    public string Id => "plugin_jrpg_turn_based";
    public string Name => "JRPG Turn-Based Combat";
    public string Version => "1.0.0";
    public string Author => "MakerForge Core";
    public string Description => "Classic Turn-Based RPG battle system: enemy encounter trigger, AGI turn order queue, Attack/Skill/Guard/Escape ImGui battle overlay, Atk*2-Def formula, DB tables, and StartBattle/RecoverAll commands.";
    public string Category => "Combat";

    public IReadOnlyList<PluginParameterDef> Parameters { get; } = new[]
    {
        new PluginParameterDef("escapeChance", "Escape Success (%)", PluginParamType.Int, "65", 10f, 100f, "Percentage chance to flee a turn-based encounter."),
        new PluginParameterDef("guardMultiplier", "Guard Damage Factor", PluginParamType.Float, "0.4", 0.1f, 0.9f, "Multiplier applied to incoming enemy damage while guarding."),
        new PluginParameterDef("autoHealOnVictory", "Restore MP on Victory", PluginParamType.Int, "8", 0f, 50f, "MP recovered after winning a battle.")
    };

    internal static JRPG_TurnBased_Combat? ActiveInstance { get; private set; }

    private sealed class BattleActor
    {
        public string Id { get; init; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public bool IsPlayer { get; init; }
        public int Hp { get; set; }
        public int MaxHp { get; set; }
        public int Mp { get; set; }
        public int MaxMp { get; set; }
        public int Atk { get; set; }
        public int Def { get; set; }
        public int Agi { get; set; }
        public bool Guarding { get; set; }
        public float HitFlashTimer { get; set; }
    }

    private sealed class FloatingNumber
    {
        public string Text { get; init; } = string.Empty;
        public float WorldX { get; init; }
        public float WorldY { get; set; }
        public float Timer { get; set; } = 1.0f;
        public Color Color { get; init; } = Color.White;
    }

    private PluginContext? _ctx;
    private Guid _lastWorldSessionId;
    private IPluginWorldContext? _lastWorld;
    private readonly Random _rng = new();

    private bool _inBattle;
    private string _battleBanner = string.Empty;
    private string _encounterEnemyInstanceId = string.Empty;
    private float _encounterCooldown;
    private float _enemyTurnDelay;
    private bool _showSkillSubmenu;
    private int _selectedTargetIndex;

    private readonly List<BattleActor> _party = new();
    private readonly List<BattleActor> _enemies = new();
    private readonly Queue<BattleActor> _turnQueue = new();
    private BattleActor? _currentTurnActor;
    private readonly List<string> _battleLog = new();
    private readonly List<FloatingNumber> _popups = new();

    public void OnLoad(PluginContext ctx)
    {
        _ctx = ctx;
        ActiveInstance = this;

        RegisterDatabaseTables(ctx);
        ctx.RegisterCommand(new StartBattleCommand());
        ctx.RegisterCommand(new RecoverAllCommand());
        ResetBattleState();
    }

    public void OnUnload()
    {
        if (_ctx?.World != null)
            _ctx.World.IsPlayerMovementPaused = false;
        if (ActiveInstance == this) ActiveInstance = null;
        ResetBattleState();
        _ctx = null;
        _lastWorldSessionId = Guid.Empty;
        _lastWorld = null;
    }

    private void EnsureWorldSession(IPluginWorldContext world)
    {
        Guid sessionId = world.WorldSessionId;
        if (sessionId != Guid.Empty)
        {
            if (_lastWorldSessionId != sessionId)
            {
                _lastWorldSessionId = sessionId;
                _lastWorld = world;
                ResetBattleState();
            }
            return;
        }

        if (!ReferenceEquals(_lastWorld, world))
        {
            _lastWorld = world;
            ResetBattleState();
        }
    }

    private void ResetBattleState()
    {
        _inBattle = false;
        _encounterCooldown = 0f;
        _enemyTurnDelay = 0f;
        _showSkillSubmenu = false;
        _selectedTargetIndex = 0;
        _party.Clear();
        _enemies.Clear();
        _turnQueue.Clear();
        _currentTurnActor = null;
        _battleLog.Clear();
        _popups.Clear();
    }

    private static void RegisterDatabaseTables(PluginContext ctx)
    {
        ctx.EnsureDatabaseTable(new DatabaseTable
        {
            TableId = "BattleEnemies",
            DisplayName = "Battle Enemies (JRPG)",
            Schema = new List<DatabaseFieldSchema>
            {
                new() { FieldKey = "name", Label = "Enemy Name", Type = "String", DefaultValue = "Forest Slime" },
                new() { FieldKey = "maxHp", Label = "Max HP", Type = "Int", DefaultValue = "90" },
                new() { FieldKey = "atk", Label = "ATK", Type = "Int", DefaultValue = "18" },
                new() { FieldKey = "def", Label = "DEF", Type = "Int", DefaultValue = "6" },
                new() { FieldKey = "agi", Label = "AGI (Speed)", Type = "Int", DefaultValue = "14" },
                new() { FieldKey = "goldReward", Label = "Gold Drop", Type = "Int", DefaultValue = "35" }
            },
            Rows = new List<DatabaseRow>
            {
                new()
                {
                    Id = "grp_slime_pack",
                    Values = new() { ["name"] = "Forest Slime", ["maxHp"] = "85", ["atk"] = "18", ["def"] = "6", ["agi"] = "14", ["goldReward"] = "40" }
                },
                new()
                {
                    Id = "grp_totem_guard",
                    Values = new() { ["name"] = "Ancient Totem", ["maxHp"] = "150", ["atk"] = "26", ["def"] = "11", ["agi"] = "12", ["goldReward"] = "95" }
                }
            }
        });

        ctx.EnsureDatabaseTable(new DatabaseTable
        {
            TableId = "BattleSkills",
            DisplayName = "Battle Skills (JRPG)",
            Schema = new List<DatabaseFieldSchema>
            {
                new() { FieldKey = "name", Label = "Skill Name", Type = "String", DefaultValue = "Power Slash" },
                new() { FieldKey = "mpCost", Label = "MP Cost", Type = "Int", DefaultValue = "8" },
                new() { FieldKey = "powerMult", Label = "Power Multiplier", Type = "Float", DefaultValue = "1.6" },
                new() { FieldKey = "isHeal", Label = "Is Healing", Type = "Bool", DefaultValue = "false" }
            },
            Rows = new List<DatabaseRow>
            {
                new() { Id = "sk_power_slash", Values = new() { ["name"] = "Power Slash", ["mpCost"] = "8", ["powerMult"] = "1.7", ["isHeal"] = "false" } },
                new() { Id = "sk_forest_heal", Values = new() { ["name"] = "Forest Mend", ["mpCost"] = "10", ["powerMult"] = "1.8", ["isHeal"] = "true" } }
            }
        });
    }

    public void OnUpdate(float deltaTime)
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;

        EnsureWorldSession(world);

        if (_encounterCooldown > 0f)
            _encounterCooldown = MathF.Max(0f, _encounterCooldown - deltaTime);

        for (int i = _popups.Count - 1; i >= 0; i--)
        {
            _popups[i].WorldY -= 26f * deltaTime;
            _popups[i].Timer -= deltaTime;
            if (_popups[i].Timer <= 0f)
                _popups.RemoveAt(i);
        }

        foreach (var a in _party)
            if (a.HitFlashTimer > 0f) a.HitFlashTimer = MathF.Max(0f, a.HitFlashTimer - deltaTime);
        foreach (var e in _enemies)
            if (e.HitFlashTimer > 0f) e.HitFlashTimer = MathF.Max(0f, e.HitFlashTimer - deltaTime);

        if (!_inBattle) return;

        world.IsPlayerMovementPaused = true;

        // Check Victory or Defeat
        if (_enemies.All(e => e.Hp <= 0))
        {
            EndBattleVictory(world);
            return;
        }
        if (_party.All(p => p.Hp <= 0))
        {
            EndBattleDefeat(world);
            return;
        }

        if (_currentTurnActor == null || _currentTurnActor.Hp <= 0)
            AdvanceTurnQueue();

        if (_currentTurnActor != null && !_currentTurnActor.IsPlayer)
        {
            _enemyTurnDelay -= deltaTime;
            if (_enemyTurnDelay <= 0f)
            {
                ExecuteEnemyTurn(_currentTurnActor, world);
                _currentTurnActor = null;
            }
        }
    }

    public void OnEntityCollide(RuntimeEntity a, RuntimeEntity b)
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;
        EnsureWorldSession(world);
        if (_inBattle || _encounterCooldown > 0f) return;
        if (world.IsTitleScreen || world.IsInGameMenuOpen) return;

        RuntimeEntity? enemy = null;
        if (a.Tags.Contains("player") && b.Tags.Contains("enemy")) enemy = b;
        else if (b.Tags.Contains("player") && a.Tags.Contains("enemy")) enemy = a;
        if (enemy == null || enemy.Destroyed) return;

        string groupId = enemy.Name.Contains("Totem", StringComparison.OrdinalIgnoreCase)
            ? "grp_totem_guard"
            : "grp_slime_pack";

        StartBattle(groupId, enemy.Name, enemy.InstanceId, world);
    }

    public void StartBattle(string enemyGroupId, string? customName, string? entityInstanceId, IPluginWorldContext world)
    {
        EnsureWorldSession(world);
        if (_inBattle) return;
        _inBattle = true;
        _encounterEnemyInstanceId = entityInstanceId ?? string.Empty;
        _showSkillSubmenu = false;
        _selectedTargetIndex = 0;
        _battleLog.Clear();
        _party.Clear();
        _enemies.Clear();
        _turnQueue.Clear();
        _currentTurnActor = null;

        int curHp = (int)Math.Round(world.GlobalVars.TryGetValue("player_hp", out var hpv) ? hpv : 100);
        int curMp = (int)Math.Round(world.GlobalVars.TryGetValue("player_mp", out var mpv) ? mpv : 45);
        var lead = world.GameSystem.Characters.FirstOrDefault();

        _party.Add(new BattleActor
        {
            Id = "hero_lead",
            Name = lead?.Name ?? "Aria",
            IsPlayer = true,
            Hp = Math.Max(1, curHp),
            MaxHp = lead?.MaxHp ?? Math.Max(100, curHp),
            Mp = Math.Max(0, curMp),
            MaxMp = lead?.MaxMp ?? 45,
            Atk = lead?.Atk ?? 28,
            Def = lead?.Def ?? 14,
            Agi = lead?.Spd ?? 24
        });

        // Build enemy from DB row if available
        var enemyRow = world.Database.Tables
            .FirstOrDefault(t => t.TableId.Equals("BattleEnemies", StringComparison.OrdinalIgnoreCase))?
            .Rows.FirstOrDefault(r => r.Id.Equals(enemyGroupId, StringComparison.OrdinalIgnoreCase));

        string eName = customName ?? enemyRow?.Values.GetValueOrDefault("name") ?? "Wild Slime";
        int eHp = TryParseInt(enemyRow?.Values.GetValueOrDefault("maxHp"), 90);
        int eAtk = TryParseInt(enemyRow?.Values.GetValueOrDefault("atk"), 18);
        int eDef = TryParseInt(enemyRow?.Values.GetValueOrDefault("def"), 6);
        int eAgi = TryParseInt(enemyRow?.Values.GetValueOrDefault("agi"), 14);

        _enemies.Add(new BattleActor
        {
            Id = enemyGroupId,
            Name = eName,
            IsPlayer = false,
            Hp = eHp,
            MaxHp = eHp,
            Mp = 20,
            MaxMp = 20,
            Atk = eAtk,
            Def = eDef,
            Agi = eAgi
        });

        if (enemyGroupId.Contains("slime", StringComparison.OrdinalIgnoreCase))
        {
            _enemies.Add(new BattleActor
            {
                Id = enemyGroupId + "_b",
                Name = $"{eName} B",
                IsPlayer = false,
                Hp = Math.Max(40, eHp - 20),
                MaxHp = Math.Max(40, eHp - 20),
                Atk = Math.Max(10, eAtk - 3),
                Def = eDef,
                Agi = eAgi + 2
            });
        }

        _battleBanner = $"Encountered {string.Join(" & ", _enemies.Select(e => e.Name))}!";
        _battleLog.Add(_battleBanner);
        world.IsPlayerMovementPaused = true;
        world.TriggerScreenFlash(new Color((byte)255, (byte)255, (byte)255, (byte)220));
        RebuildTurnQueue();
        AdvanceTurnQueue();
    }

    private void RebuildTurnQueue()
    {
        _turnQueue.Clear();
        var order = _party.Concat(_enemies)
            .Where(x => x.Hp > 0)
            .OrderByDescending(x => x.Agi + _rng.Next(0, 6))
            .ToList();
        foreach (var actor in order)
            _turnQueue.Enqueue(actor);
    }

    private void AdvanceTurnQueue()
    {
        while (_turnQueue.Count > 0)
        {
            var next = _turnQueue.Dequeue();
            if (next.Hp > 0)
            {
                next.Guarding = false;
                _currentTurnActor = next;
                _enemyTurnDelay = next.IsPlayer ? 0f : 0.65f;
                return;
            }
        }
        RebuildTurnQueue();
        if (_turnQueue.Count > 0)
        {
            _currentTurnActor = _turnQueue.Dequeue();
            _currentTurnActor.Guarding = false;
            _enemyTurnDelay = _currentTurnActor.IsPlayer ? 0f : 0.65f;
        }
    }

    private void ExecutePlayerAttack(BattleActor player, BattleActor target, float multiplier, string actionLabel, IPluginWorldContext world)
    {
        int raw = (int)MathF.Round(player.Atk * 2f * multiplier - target.Def);
        int dmg = Math.Max(4, raw + _rng.Next(-2, 4));
        target.Hp = Math.Max(0, target.Hp - dmg);
        target.HitFlashTimer = 0.22f;

        SpawnBattlePopup($"-{dmg}", target, world, Color.Gold);
        world.TriggerScreenShake(4f, 0.14f);
        world.PlaySe("se_slash");
        _battleLog.Add($"{player.Name} used {actionLabel} on {target.Name} for {dmg} DMG!");
        if (_battleLog.Count > 6) _battleLog.RemoveAt(0);

        _showSkillSubmenu = false;
        _currentTurnActor = null;
    }

    private void ExecuteEnemyTurn(BattleActor enemy, IPluginWorldContext world)
    {
        var target = _party.FirstOrDefault(p => p.Hp > 0);
        if (target == null) return;

        float guardFactor = _ctx?.GetFloat("guardMultiplier", 0.4f) ?? 0.4f;
        int raw = Math.Max(3, enemy.Atk * 2 - target.Def);
        if (target.Guarding)
            raw = Math.Max(1, (int)MathF.Round(raw * guardFactor));

        target.Hp = Math.Max(0, target.Hp - raw);
        target.HitFlashTimer = 0.25f;
        world.GlobalVars["player_hp"] = target.Hp;

        SpawnBattlePopup($"-{raw}", target, world, new Color((byte)248, (byte)113, (byte)113, (byte)255));
        world.TriggerScreenShake(5f, 0.16f);
        _battleLog.Add($"{enemy.Name} attacks {target.Name} for {raw} DMG{(target.Guarding ? " (Guarded)" : "")}!");
        if (_battleLog.Count > 6) _battleLog.RemoveAt(0);
    }

    private void SpawnBattlePopup(string text, BattleActor actor, IPluginWorldContext world, Color color)
    {
        var playerEnt = world.Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        float wx = (playerEnt?.X ?? world.RenderCameraX + 400f) + (actor.IsPlayer ? -32f : 42f);
        float wy = (playerEnt?.Y ?? world.RenderCameraY + 260f) - 18f;
        _popups.Add(new FloatingNumber { Text = text, WorldX = wx, WorldY = wy, Color = color, Timer = 1.0f });
    }

    private void EndBattleVictory(IPluginWorldContext world)
    {
        var lead = _party.FirstOrDefault();
        if (lead != null)
        {
            int bonusMp = _ctx?.GetInt("autoHealOnVictory", 8) ?? 8;
            world.GlobalVars["player_hp"] = lead.Hp;
            world.GlobalVars["player_mp"] = Math.Min(lead.MaxMp, lead.Mp + bonusMp);
        }
        double curGold = world.GlobalVars.TryGetValue("gold", out var g) ? g : 0;
        int rewardGold = _enemies.Count * 40;
        world.GlobalVars["gold"] = curGold + rewardGold;

        if (!string.IsNullOrEmpty(_encounterEnemyInstanceId))
            world.RemoveEntity(_encounterEnemyInstanceId);

        world.Log($"[JRPG] Victory! Earned {rewardGold} Gold.");
        world.IsPlayerMovementPaused = false;
        _inBattle = false;
        _encounterCooldown = 1.8f;
    }

    private void EndBattleDefeat(IPluginWorldContext world)
    {
        world.GlobalVars["player_hp"] = 30;
        world.Log("[JRPG] Defeated! Revived at 30 HP.");
        world.IsPlayerMovementPaused = false;
        _inBattle = false;
        _encounterCooldown = 3.0f;
    }

    public void OnDrawWorld()
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;
        int camOffX = (int)MathF.Round(-world.RenderCameraX + world.ScreenShakeOffsetX);
        int camOffY = (int)MathF.Round(-world.RenderCameraY + world.ScreenShakeOffsetY);

        foreach (var pop in _popups)
        {
            int sx = (int)pop.WorldX + camOffX;
            int sy = (int)pop.WorldY + camOffY;
            Raylib.DrawText(pop.Text, sx + 1, sy + 1, 18, Color.Black);
            Raylib.DrawText(pop.Text, sx, sy, 18, pop.Color);
        }
    }

    public void OnDrawUI()
    {
        if (!_inBattle || _ctx?.World == null) return;
        var world = _ctx.World;

        float vx = _ctx.ViewportScreenX;
        float vy = _ctx.ViewportScreenY;
        float vw = Math.Max(460f, _ctx.ViewportDrawW);
        float vh = Math.Max(340f, _ctx.ViewportDrawH);

        ImGui.SetNextWindowPos(new Vector2(vx + 24f, vy + 24f), ImGuiCond.Always);
        ImGui.SetNextWindowSize(new Vector2(vw - 48f, vh - 48f), ImGuiCond.Always);
        ImGui.PushStyleColor(ImGuiCol.WindowBg, new Vector4(0.05f, 0.08f, 0.14f, 0.94f));
        ImGui.PushStyleColor(ImGuiCol.Border, new Vector4(0.22f, 0.74f, 0.97f, 0.95f));

        if (ImGui.Begin("JRPG Turn-Based Battle##BattleOverlay",
                ImGuiWindowFlags.NoCollapse | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove))
        {
            ImGui.TextColored(new Vector4(0.38f, 0.80f, 1f, 1f), _battleBanner);
            ImGui.SameLine();
            string turnTxt = _currentTurnActor != null ? $"Turn: {_currentTurnActor.Name}" : "Resolving...";
            ImGui.TextDisabled($"   |   {turnTxt}");
            ImGui.Separator();

            // 1. Enemy Stage
            ImGui.Columns(Math.Max(1, _enemies.Count), "BattleEnemyStage", false);
            for (int i = 0; i < _enemies.Count; i++)
            {
                var en = _enemies[i];
                bool selected = i == _selectedTargetIndex;
                ImGui.PushID($"en_{i}");
                if (en.HitFlashTimer > 0f)
                    ImGui.PushStyleColor(ImGuiCol.Text, new Vector4(1f, 0.35f, 0.35f, 1f));

                string label = $"{(selected ? ">> " : "")}{en.Name} {(en.Hp <= 0 ? "[KO]" : "")}";
                if (ImGui.Selectable(label, selected))
                    _selectedTargetIndex = i;

                if (en.HitFlashTimer > 0f) ImGui.PopStyleColor();

                float hpFrac = en.MaxHp > 0 ? Math.Clamp((float)en.Hp / en.MaxHp, 0f, 1f) : 0f;
                ImGui.PushStyleColor(ImGuiCol.PlotHistogram, new Vector4(0.90f, 0.25f, 0.28f, 1f));
                ImGui.ProgressBar(hpFrac, new Vector2(-1, 18), $"HP {en.Hp}/{en.MaxHp}");
                ImGui.PopStyleColor();
                ImGui.TextDisabled($"ATK {en.Atk}  DEF {en.Def}  AGI {en.Agi}");
                ImGui.PopID();
                ImGui.NextColumn();
            }
            ImGui.Columns(1);
            ImGui.Spacing();
            ImGui.Separator();

            // 2. Battle Log
            ImGui.BeginChild("JrpgLog", new Vector2(0, 76), true);
            foreach (var line in _battleLog)
                ImGui.TextWrapped(line);
            ImGui.EndChild();
            ImGui.Spacing();

            // 3. Party Status + Command Deck
            ImGui.Columns(2, "JrpgBottom", true);
            ImGui.SetColumnWidth(0, (vw - 64f) * 0.45f);

            ImGui.TextDisabled("PARTY STATUS");
            foreach (var p in _party)
            {
                ImGui.Text($"{p.Name}  {(p.Guarding ? "[GUARD]" : "")}");
                float hpRatio = p.MaxHp > 0 ? (float)p.Hp / p.MaxHp : 0f;
                float mpRatio = p.MaxMp > 0 ? (float)p.Mp / p.MaxMp : 0f;
                ImGui.PushStyleColor(ImGuiCol.PlotHistogram, new Vector4(0.16f, 0.78f, 0.45f, 1f));
                ImGui.ProgressBar(hpRatio, new Vector2(-1, 16), $"HP {p.Hp}/{p.MaxHp}");
                ImGui.PopStyleColor();
                ImGui.PushStyleColor(ImGuiCol.PlotHistogram, new Vector4(0.24f, 0.56f, 0.96f, 1f));
                ImGui.ProgressBar(mpRatio, new Vector2(-1, 14), $"MP {p.Mp}/{p.MaxMp}");
                ImGui.PopStyleColor();
            }

            ImGui.NextColumn();
            ImGui.TextDisabled("BATTLE COMMANDS");
            bool isPlayerTurn = _currentTurnActor != null && _currentTurnActor.IsPlayer;
            if (!isPlayerTurn)
            {
                ImGui.TextColored(new Vector4(1f, 0.8f, 0.3f, 1f), "Enemy is taking action...");
            }
            else if (_currentTurnActor != null)
            {
                var actor = _currentTurnActor;
                if (_enemies.Count > 0)
                {
                    _selectedTargetIndex = Math.Clamp(_selectedTargetIndex, 0, _enemies.Count - 1);
                    if (_enemies[_selectedTargetIndex].Hp <= 0)
                        _selectedTargetIndex = Math.Max(0, _enemies.FindIndex(e => e.Hp > 0));
                }
                var target = _enemies.ElementAtOrDefault(_selectedTargetIndex);

                if (ImGui.Button("Attack", new Vector2(115, 32)) && target != null)
                    ExecutePlayerAttack(actor, target, 1.0f, "Attack", world);

                ImGui.SameLine();
                if (ImGui.Button("Skill", new Vector2(115, 32)))
                    _showSkillSubmenu = !_showSkillSubmenu;

                if (ImGui.Button("Guard", new Vector2(115, 32)))
                {
                    actor.Guarding = true;
                    _battleLog.Add($"{actor.Name} enters Guard stance (reduced DMG)!");
                    _showSkillSubmenu = false;
                    _currentTurnActor = null;
                }

                ImGui.SameLine();
                if (ImGui.Button("Escape", new Vector2(115, 32)))
                {
                    int chance = _ctx.GetInt("escapeChance", 65);
                    if (_rng.Next(0, 100) < chance)
                    {
                        world.GlobalVars["player_hp"] = actor.Hp;
                        world.GlobalVars["player_mp"] = actor.Mp;
                        world.Log("[JRPG] Successfully escaped from battle!");
                        world.IsPlayerMovementPaused = false;
                        _inBattle = false;
                        _encounterCooldown = 2.0f;
                    }
                    else
                    {
                        _battleLog.Add("Escape failed!");
                        _currentTurnActor = null;
                    }
                }

                if (_showSkillSubmenu)
                {
                    ImGui.Spacing();
                    ImGui.Separator();
                    var skillTable = world.Database.Tables
                        .FirstOrDefault(t => t.TableId.Equals("BattleSkills", StringComparison.OrdinalIgnoreCase));
                    if (skillTable != null)
                    {
                        foreach (var row in skillTable.Rows)
                        {
                            string sName = row.Values.GetValueOrDefault("name", row.Id);
                            int cost = TryParseInt(row.Values.GetValueOrDefault("mpCost"), 8);
                            float mult = float.TryParse(row.Values.GetValueOrDefault("powerMult", "1.5"),
                                NumberStyles.Float, CultureInfo.InvariantCulture, out var m) ? m : 1.5f;
                            bool isHeal = row.Values.GetValueOrDefault("isHeal", "false")
                                .Equals("true", StringComparison.OrdinalIgnoreCase);

                            bool enoughMp = actor.Mp >= cost;
                            if (!enoughMp) ImGui.BeginDisabled();
                            if (ImGui.Button($"{sName} ({cost} MP)##{row.Id}"))
                            {
                                actor.Mp -= cost;
                                world.GlobalVars["player_mp"] = actor.Mp;
                                if (isHeal)
                                {
                                    int heal = (int)(35 * mult);
                                    actor.Hp = Math.Min(actor.MaxHp, actor.Hp + heal);
                                    world.GlobalVars["player_hp"] = actor.Hp;
                                    SpawnBattlePopup($"+{heal}", actor, world, Color.Lime);
                                    _battleLog.Add($"{actor.Name} cast {sName}, restored {heal} HP!");
                                    _showSkillSubmenu = false;
                                    _currentTurnActor = null;
                                }
                                else if (target != null)
                                {
                                    ExecutePlayerAttack(actor, target, mult, sName, world);
                                }
                            }
                            if (!enoughMp) ImGui.EndDisabled();
                            ImGui.SameLine();
                        }
                    }
                }
            }
            ImGui.Columns(1);
        }
        ImGui.End();
        ImGui.PopStyleColor(2);
    }

    public void OnDrawCustomEditorWindow(ref bool isOpen)
    {
        if (ImGui.Begin("JRPG Combat Inspector", ref isOpen))
        {
            ImGui.Text($"Plugin: {Name} v{Version}");
            ImGui.Separator();
            ImGui.Text($"In Battle: {_inBattle}");
            ImGui.Text($"Party Size: {_party.Count}   |   Enemies: {_enemies.Count}");
        }
        ImGui.End();
    }

    public void OnSave(IDictionary<string, string> saveData)
    {
        saveData["encounterCooldown"] = _encounterCooldown.ToString("0.###", CultureInfo.InvariantCulture);
        saveData["inBattle"] = _inBattle ? "true" : "false";
    }

    public void OnLoad(IReadOnlyDictionary<string, string> saveData)
    {
        ResetBattleState();
        _lastWorld = _ctx?.World;
        _lastWorldSessionId = _ctx?.World?.WorldSessionId ?? Guid.Empty;
        if (saveData.TryGetValue("encounterCooldown", out var ecRaw) &&
            float.TryParse(ecRaw, NumberStyles.Float, CultureInfo.InvariantCulture, out var ec))
            _encounterCooldown = MathF.Max(0f, ec);
    }

    private static int TryParseInt(string? raw, int fallback) =>
        int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var val) ? val : fallback;
}

public sealed class StartBattleCommand : IPluginCommandHandler
{
    public string CommandId => "StartBattle";
    public string DisplayName => "Start Battle (JRPG Plugin)";

    public Dictionary<string, string> CreateDefaultParameters() => new()
    {
        ["enemyGroupId"] = "grp_slime_pack"
    };

    public void DrawEditorFields(Dictionary<string, string> parameters)
    {
        string gid = parameters.GetValueOrDefault("enemyGroupId", "grp_slime_pack");
        if (ImGui.InputText("Enemy Group ID", ref gid, 64))
            parameters["enemyGroupId"] = gid;
    }

    public void Execute(Dictionary<string, string> parameters, RuntimeEntity self, RuntimeEntity? other, IPluginWorldContext world)
    {
        string gid = parameters.GetValueOrDefault("enemyGroupId", "grp_slime_pack");
        JRPG_TurnBased_Combat.ActiveInstance?.StartBattle(gid, null, null, world);
    }
}

public sealed class RecoverAllCommand : IPluginCommandHandler
{
    public string CommandId => "RecoverAll";
    public string DisplayName => "Recover All Party HP/MP (JRPG Plugin)";

    public Dictionary<string, string> CreateDefaultParameters() => new();

    public void DrawEditorFields(Dictionary<string, string> parameters)
    {
        ImGui.TextDisabled("Restores party HP and MP to maximum values.");
    }

    public void Execute(Dictionary<string, string> parameters, RuntimeEntity self, RuntimeEntity? other, IPluginWorldContext world)
    {
        var lead = world.GameSystem.Characters.FirstOrDefault();
        int maxHp = lead?.MaxHp ?? Math.Max(100, world.GameSystem.Hud.Enabled ? 120 : 100);
        int maxMp = lead?.MaxMp ?? 45;
        world.GlobalVars["player_hp"] = maxHp;
        world.GlobalVars["player_mp"] = maxMp;
        world.Log("[JRPG] Party fully recovered (HP/MP MAX)!");
    }
}
