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
/// Roguelike / Vampire-Survivors Style Auto-Combat Plugin.
/// Features auto-aim nearest enemy targeting, timed multi-weapon cooldown spawner,
/// camera-edge Wave Spawner, collectible EXP Gems with Magnet pull,
/// and Level-Up Pause overlay with 3 random Upgrade Cards.
/// </summary>
public sealed class Roguelike_Survivor_Combat : IEnginePlugin
{
    public string Id => "plugin_roguelike_survivor";
    public string Name => "Roguelike Survivor Auto-Combat";
    public string Version => "1.0.0";
    public string Author => "MakerForge Core";
    public string Description => "Vampire-Survivors style auto-battle: auto-aim projectiles, wave spawner around camera perimeter, magnet EXP gems, and a 3-Card Random Upgrade Draft on level-up.";
    public string Category => "Combat";

    public IReadOnlyList<PluginParameterDef> Parameters { get; } = new[]
    {
        new PluginParameterDef("waveInterval", "Wave Spawn Interval (s)", PluginParamType.Float, "2.8", 0.5f, 15f, "Seconds between enemy wave spawns around camera edges."),
        new PluginParameterDef("enemiesPerWave", "Enemies Per Wave", PluginParamType.Int, "2", 1f, 12f, "Base number of swarm monsters spawned each wave."),
        new PluginParameterDef("magnetRadius", "EXP Magnet Radius (px)", PluginParamType.Float, "96", 32f, 320f, "Distance within which EXP gems fly toward the player."),
        new PluginParameterDef("baseFireCooldown", "Auto-Fire Cooldown (s)", PluginParamType.Float, "0.75", 0.15f, 3.0f, "Base interval for auto-aimed Magic Orb shots.")
    };

    internal static Roguelike_Survivor_Combat? ActiveInstance { get; private set; }

    private sealed class AutoProjectile
    {
        public float X { get; set; }
        public float Y { get; set; }
        public float Vx { get; init; }
        public float Vy { get; init; }
        public int Damage { get; init; }
        public float Radius { get; init; } = 6f;
        public float Life { get; set; } = 2.0f;
        public Color Color { get; init; } = Color.SkyBlue;
    }

    private sealed class ExpGem
    {
        public float X { get; set; }
        public float Y { get; set; }
        public int ExpValue { get; init; }
    }

    private sealed class UpgradeChoice
    {
        public string Id { get; init; } = string.Empty;
        public string Title { get; init; } = string.Empty;
        public string Description { get; init; } = string.Empty;
        public string Tag { get; init; } = string.Empty;
    }

    private PluginContext? _ctx;
    private Guid _lastWorldSessionId;
    private IPluginWorldContext? _lastWorld;
    private readonly Random _rng = new();

    private int _level = 1;
    private int _exp;
    private int _expToNext = 30;
    private int _kills;
    private float _survivalSeconds;
    private float _waveTimer = 1.2f;
    private float _fireTimer = 0.4f;
    private float _bladeAngle;
    private float _touchDamageCooldown;

    private int _projectileCount = 1;
    private float _fireRateMult = 1.0f;
    private int _bonusDamage;
    private float _magnetBonus;
    private bool _hasSpinningBlade;
    private bool _hasTwinWhip;
    private float _whipTimer = 1.4f;

    private bool _draftOpen;
    private readonly List<UpgradeChoice> _currentDraft = new();
    private readonly List<AutoProjectile> _projectiles = new();
    private readonly List<ExpGem> _gems = new();

    private static readonly UpgradeChoice[] UpgradePool =
    {
        new() { Id = "upg_multishot", Title = "+1 Extra Projectile", Description = "Fires an additional auto-aim Magic Orb each volley.", Tag = "Weapon" },
        new() { Id = "upg_haste", Title = "Arcane Haste (+25% Fire Rate)", Description = "Reduces weapon cooldowns by 25%.", Tag = "Passive" },
        new() { Id = "upg_might", Title = "Titan Might (+10 Damage)", Description = "Increases all weapon and blade damage by +10.", Tag = "Passive" },
        new() { Id = "upg_blade", Title = "Orbiting Spirit Blade", Description = "Summons a spinning aura blade that slices nearby foes.", Tag = "Weapon" },
        new() { Id = "upg_whip", Title = "Twin Horizon Whip", Description = "Periodically fires piercing horizontal energy bolts.", Tag = "Weapon" },
        new() { Id = "upg_magnet", Title = "Void Magnet (+70px Range)", Description = "Pulls EXP gems from much farther across the arena.", Tag = "Utility" }
    };

    public void OnLoad(PluginContext ctx)
    {
        _ctx = ctx;
        ActiveInstance = this;

        ctx.EnsureDatabaseTable(new DatabaseTable
        {
            TableId = "UpgradeCards",
            DisplayName = "Upgrade Cards (Survivor)",
            Schema = new List<DatabaseFieldSchema>
            {
                new() { FieldKey = "title", Label = "Card Title", Type = "String", DefaultValue = "+1 Projectile" },
                new() { FieldKey = "tag", Label = "Category Tag", Type = "String", DefaultValue = "Weapon" },
                new() { FieldKey = "description", Label = "Effect Description", Type = "MultilineText", DefaultValue = "Upgrades weapon power." }
            },
            Rows = UpgradePool.Select(u => new DatabaseRow
            {
                Id = u.Id,
                Values = new() { ["title"] = u.Title, ["tag"] = u.Tag, ["description"] = u.Description }
            }).ToList()
        });

        ctx.RegisterCommand(new AddSurvivorWeaponCommand());
        ctx.RegisterCommand(new TriggerLevelUpDraftCommand());
        ResetRun();
    }

    public void OnUnload()
    {
        if (_ctx?.World != null)
            _ctx.World.IsPlayerMovementPaused = false;
        if (ActiveInstance == this) ActiveInstance = null;
        ResetRun();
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
                ResetRun();
            }
            return;
        }

        if (!ReferenceEquals(_lastWorld, world))
        {
            _lastWorld = world;
            ResetRun();
        }
    }

    private void ResetRun()
    {
        _level = 1;
        _exp = 0;
        _expToNext = 30;
        _kills = 0;
        _survivalSeconds = 0f;
        _waveTimer = 1.0f;
        _fireTimer = 0.4f;
        _bladeAngle = 0f;
        _touchDamageCooldown = 0f;
        _projectileCount = 1;
        _fireRateMult = 1.0f;
        _bonusDamage = 0;
        _magnetBonus = 0f;
        _hasSpinningBlade = false;
        _hasTwinWhip = false;
        _whipTimer = 1.4f;
        _draftOpen = false;
        _currentDraft.Clear();
        _projectiles.Clear();
        _gems.Clear();
    }

    public void OnUpdate(float deltaTime)
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;

        EnsureWorldSession(world);

        if (world.IsTitleScreen || world.IsInGameMenuOpen) return;

        if (_draftOpen)
        {
            world.IsPlayerMovementPaused = true;
            if (Raylib.IsKeyPressed(KeyboardKey.Zero + 1) && _currentDraft.Count >= 1) ApplyUpgrade(_currentDraft[0], world);
            else if (Raylib.IsKeyPressed(KeyboardKey.Zero + 2) && _currentDraft.Count >= 2) ApplyUpgrade(_currentDraft[1], world);
            else if (Raylib.IsKeyPressed(KeyboardKey.Zero + 3) && _currentDraft.Count >= 3) ApplyUpgrade(_currentDraft[2], world);
            return;
        }
        world.IsPlayerMovementPaused = false;

        _survivalSeconds += deltaTime;
        if (_touchDamageCooldown > 0f)
            _touchDamageCooldown = MathF.Max(0f, _touchDamageCooldown - deltaTime);

        var player = world.Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player == null) return;

        // 1. Wave Spawner around camera perimeter
        _waveTimer -= deltaTime;
        if (_waveTimer <= 0f)
        {
            _waveTimer = _ctx.GetFloat("waveInterval", 2.8f);
            SpawnWaveAroundPlayer(player, world);
        }

        // 2. Chase AI for spawned survivor enemies
        float px = player.X + player.Physics.Width * 0.5f;
        float py = player.Y + player.Physics.Height * 0.5f;
        foreach (var en in world.Entities.Where(e => e.Tags.Contains("enemy") && !e.Destroyed && !e.Physics.IsStatic))
        {
            float dx = px - (en.X + en.Physics.Width * 0.5f);
            float dy = py - (en.Y + en.Physics.Height * 0.5f);
            float dist = MathF.Sqrt(dx * dx + dy * dy);
            if (dist > 4f)
            {
                float spd = en.MoveSpeed > 1f ? en.MoveSpeed : 62f;
                en.Vx = (dx / dist) * spd;
                en.Vy = (dy / dist) * spd;
            }
        }

        // 3. Auto-aim Magic Orb Firing
        _fireTimer -= deltaTime * _fireRateMult;
        if (_fireTimer <= 0f)
        {
            _fireTimer = _ctx.GetFloat("baseFireCooldown", 0.75f);
            FireAutoAimProjectiles(px, py, world);
        }

        // 4. Optional Twin Horizon Whip
        if (_hasTwinWhip)
        {
            _whipTimer -= deltaTime * _fireRateMult;
            if (_whipTimer <= 0f)
            {
                _whipTimer = 1.6f;
                int dmg = 22 + _bonusDamage;
                _projectiles.Add(new AutoProjectile { X = px, Y = py, Vx = 380f, Vy = 0f, Damage = dmg, Radius = 8f, Life = 1.1f, Color = Color.Gold });
                _projectiles.Add(new AutoProjectile { X = px, Y = py, Vx = -380f, Vy = 0f, Damage = dmg, Radius = 8f, Life = 1.1f, Color = Color.Gold });
            }
        }

        // 5. Optional Spinning Spirit Blade
        if (_hasSpinningBlade)
        {
            _bladeAngle += 4.2f * deltaTime;
            float bx = px + MathF.Cos(_bladeAngle) * 56f;
            float by = py + MathF.Sin(_bladeAngle) * 56f;
            foreach (var enemy in world.Entities.Where(e => e.Tags.Contains("enemy") && !e.Destroyed))
            {
                float ex = enemy.X + enemy.Physics.Width * 0.5f;
                float ey = enemy.Y + enemy.Physics.Height * 0.5f;
                if (MathF.Sqrt((bx - ex) * (bx - ex) + (by - ey) * (by - ey)) < 26f)
                {
                    if (!enemy.LocalNumbers.TryGetValue("blade_cd", out var bcd) || bcd <= 0)
                    {
                        enemy.LocalNumbers["blade_cd"] = 0.35;
                        DamageEnemy(enemy, 18 + _bonusDamage, world);
                    }
                }
                if (enemy.LocalNumbers.TryGetValue("blade_cd", out var cdVal) && cdVal > 0)
                    enemy.LocalNumbers["blade_cd"] = Math.Max(0, cdVal - deltaTime);
            }
        }

        // 6. Update Auto Projectiles & Hit Checks
        for (int i = _projectiles.Count - 1; i >= 0; i--)
        {
            var pr = _projectiles[i];
            pr.X += pr.Vx * deltaTime;
            pr.Y += pr.Vy * deltaTime;
            pr.Life -= deltaTime;

            bool consumed = pr.Life <= 0f;
            if (!consumed)
            {
                foreach (var enemy in world.Entities.Where(e => e.Tags.Contains("enemy") && !e.Destroyed))
                {
                    float ex = enemy.X + enemy.Physics.Width * 0.5f;
                    float ey = enemy.Y + enemy.Physics.Height * 0.5f;
                    float r = pr.Radius + enemy.Physics.Width * 0.5f;
                    if ((pr.X - ex) * (pr.X - ex) + (pr.Y - ey) * (pr.Y - ey) <= r * r)
                    {
                        DamageEnemy(enemy, pr.Damage, world);
                        consumed = true;
                        break;
                    }
                }
            }
            if (consumed) _projectiles.RemoveAt(i);
        }

        // 7. Magnet EXP Gems
        float magnetR = _ctx.GetFloat("magnetRadius", 96f) + _magnetBonus;
        for (int i = _gems.Count - 1; i >= 0; i--)
        {
            var g = _gems[i];
            float dx = px - g.X;
            float dy = py - g.Y;
            float dist = MathF.Sqrt(dx * dx + dy * dy);
            if (dist < magnetR && dist > 1f)
            {
                float pullSpeed = 240f + (magnetR - dist) * 2f;
                g.X += (dx / dist) * pullSpeed * deltaTime;
                g.Y += (dy / dist) * pullSpeed * deltaTime;
            }
            if (dist <= 20f)
            {
                _gems.RemoveAt(i);
                GainExp(g.ExpValue, world);
            }
        }
    }

    private void SpawnWaveAroundPlayer(RuntimeEntity player, IPluginWorldContext world)
    {
        int liveEnemies = world.Entities.Count(e => e.Tags.Contains("enemy") && !e.Destroyed);
        if (liveEnemies >= 28) return;

        int count = _ctx?.GetInt("enemiesPerWave", 2) ?? 2;
        float mapW = Math.Max(256f, world.Map.Width * world.Map.TileSize - 40f);
        float mapH = Math.Max(256f, world.Map.Height * world.Map.TileSize - 40f);

        for (int i = 0; i < count; i++)
        {
            double angle = _rng.NextDouble() * Math.PI * 2.0;
            float dist = 240f + (float)_rng.NextDouble() * 90f;
            float sx = Math.Clamp(player.X + MathF.Cos((float)angle) * dist, 24f, mapW);
            float sy = Math.Clamp(player.Y + MathF.Sin((float)angle) * dist, 24f, mapH);

            int hp = 32 + _level * 10;
            var mob = new RuntimeEntity
            {
                InstanceId = "surv_mob_" + Guid.NewGuid().ToString("N")[..6],
                Name = $"Swarm Slime Lv.{_level}",
                PrefabId = "prefab_slime",
                X = sx,
                Y = sy,
                MoveSpeed = 58f + _level * 3f,
                Through = true,
                Tags = new List<string> { "enemy" },
                Physics = new PhysicsBodyConfig { Width = 24, Height = 24, IsSolid = false, IsStatic = false }
            };
            mob.LocalNumbers["hp"] = hp;
            mob.LocalNumbers["max_hp"] = hp;
            world.AddEntity(mob);
        }
    }

    private void FireAutoAimProjectiles(float px, float py, IPluginWorldContext world)
    {
        var targets = world.Entities
            .Where(e => e.Tags.Contains("enemy") && !e.Destroyed)
            .OrderBy(e => (e.X - px) * (e.X - px) + (e.Y - py) * (e.Y - py))
            .Take(_projectileCount)
            .ToList();

        if (targets.Count == 0) return;

        for (int i = 0; i < _projectileCount; i++)
        {
            var tgt = targets[i % targets.Count];
            float dx = (tgt.X + tgt.Physics.Width * 0.5f) - px;
            float dy = (tgt.Y + tgt.Physics.Height * 0.5f) - py;
            float baseAngle = MathF.Atan2(dy, dx) + (i - (_projectileCount - 1) * 0.5f) * 0.14f;
            _projectiles.Add(new AutoProjectile
            {
                X = px,
                Y = py,
                Vx = MathF.Cos(baseAngle) * 310f,
                Vy = MathF.Sin(baseAngle) * 310f,
                Damage = 18 + _bonusDamage,
                Radius = 6f,
                Life = 1.8f,
                Color = Color.SkyBlue
            });
        }
    }

    private void DamageEnemy(RuntimeEntity enemy, int dmg, IPluginWorldContext world)
    {
        if (!enemy.LocalNumbers.TryGetValue("hp", out var hp)) hp = 40;
        hp -= dmg;
        enemy.LocalNumbers["hp"] = hp;
        if (hp <= 0)
        {
            enemy.Destroyed = true;
            _kills++;
            _gems.Add(new ExpGem
            {
                X = enemy.X + enemy.Physics.Width * 0.5f,
                Y = enemy.Y + enemy.Physics.Height * 0.5f,
                ExpValue = 12 + _level * 2
            });
        }
    }

    private void GainExp(int amount, IPluginWorldContext world)
    {
        _exp += amount;
        if (_exp >= _expToNext)
        {
            _exp -= _expToNext;
            _level++;
            _expToNext = (int)MathF.Round(_expToNext * 1.35f);
            OpenUpgradeDraft(world);
        }
    }

    public void OpenUpgradeDraft(IPluginWorldContext world)
    {
        EnsureWorldSession(world);
        _currentDraft.Clear();
        foreach (var pick in UpgradePool.OrderBy(_ => _rng.Next()).Take(3))
            _currentDraft.Add(pick);
        _draftOpen = true;
        world.IsPlayerMovementPaused = true;
        world.PlaySe("se_levelup");
    }

    public void AddWeapon(string weaponType, IPluginWorldContext world)
    {
        EnsureWorldSession(world);
        if (weaponType.Contains("Blade", StringComparison.OrdinalIgnoreCase)) _hasSpinningBlade = true;
        else if (weaponType.Contains("Whip", StringComparison.OrdinalIgnoreCase)) _hasTwinWhip = true;
        else _projectileCount++;
        world.Log($"[Survivor] Unlocked Weapon: {weaponType}");
    }

    private void ApplyUpgrade(UpgradeChoice card, IPluginWorldContext world)
    {
        switch (card.Id)
        {
            case "upg_multishot": _projectileCount++; break;
            case "upg_haste": _fireRateMult += 0.25f; break;
            case "upg_might": _bonusDamage += 10; break;
            case "upg_blade": _hasSpinningBlade = true; break;
            case "upg_whip": _hasTwinWhip = true; break;
            case "upg_magnet": _magnetBonus += 70f; break;
        }
        _draftOpen = false;
        world.IsPlayerMovementPaused = false;
        world.Log($"[Survivor] Lv.{_level} Selected: {card.Title}");
    }

    public void OnEntityCollide(RuntimeEntity a, RuntimeEntity b)
    {
        if (_ctx?.World == null || _draftOpen || _touchDamageCooldown > 0f) return;
        var world = _ctx.World;

        bool playerHit = (a.Tags.Contains("player") && b.Tags.Contains("enemy")) ||
                         (b.Tags.Contains("player") && a.Tags.Contains("enemy"));
        if (!playerHit) return;

        _touchDamageCooldown = 0.45f;
        double hp = world.GlobalVars.TryGetValue("player_hp", out var hpv) ? hpv : 100;
        world.GlobalVars["player_hp"] = Math.Max(0, hp - 5);
        world.TriggerScreenFlash(new Color((byte)239, (byte)68, (byte)68, (byte)100));
    }

    public void OnDrawWorld()
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;
        int camOffX = (int)MathF.Round(-world.RenderCameraX + world.ScreenShakeOffsetX);
        int camOffY = (int)MathF.Round(-world.RenderCameraY + world.ScreenShakeOffsetY);

        foreach (var gem in _gems)
        {
            int gx = (int)gem.X + camOffX;
            int gy = (int)gem.Y + camOffY;
            Raylib.DrawCircle(gx, gy, 5f, Color.Lime);
            Raylib.DrawCircleLines(gx, gy, 6f, Color.White);
        }

        foreach (var pr in _projectiles)
        {
            int px = (int)pr.X + camOffX;
            int py = (int)pr.Y + camOffY;
            Raylib.DrawCircle(px, py, pr.Radius, pr.Color);
            Raylib.DrawCircleLines(px, py, pr.Radius + 1f, Color.White);
        }

        if (_hasSpinningBlade)
        {
            var player = world.Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
            if (player != null)
            {
                float cx = player.X + player.Physics.Width * 0.5f;
                float cy = player.Y + player.Physics.Height * 0.5f;
                int bx = (int)(cx + MathF.Cos(_bladeAngle) * 56f) + camOffX;
                int by = (int)(cy + MathF.Sin(_bladeAngle) * 56f) + camOffY;
                Raylib.DrawCircle(bx, by, 10f, new Color((byte)56, (byte)189, (byte)248, (byte)200));
                Raylib.DrawCircleLines(bx, by, 11f, Color.White);
            }
        }
    }

    public void OnDrawUI()
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;
        float vx = _ctx.ViewportScreenX;
        float vy = _ctx.ViewportScreenY;
        float vw = Math.Max(460f, _ctx.ViewportDrawW);
        float vh = Math.Max(340f, _ctx.ViewportDrawH);

        // Top Survivor EXP Bar & Wave Stats
        ImGui.SetNextWindowPos(new Vector2(vx + 16f, vy + 12f), ImGuiCond.Always);
        ImGui.SetNextWindowSize(new Vector2(vw - 32f, 54f), ImGuiCond.Always);
        ImGui.PushStyleColor(ImGuiCol.WindowBg, new Vector4(0.05f, 0.08f, 0.14f, 0.85f));
        if (ImGui.Begin("##SurvivorTopHud",
                ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove | ImGuiWindowFlags.NoInputs))
        {
            float expFrac = _expToNext > 0 ? Math.Clamp((float)_exp / _expToNext, 0f, 1f) : 0f;
            ImGui.PushStyleColor(ImGuiCol.PlotHistogram, new Vector4(0.20f, 0.85f, 0.45f, 1f));
            ImGui.ProgressBar(expFrac, new Vector2(-1, 14), $"LV {_level}  ({ _exp }/{ _expToNext } EXP)");
            ImGui.PopStyleColor();
            int mins = (int)_survivalSeconds / 60;
            int secs = (int)_survivalSeconds % 60;
            ImGui.TextDisabled($"Time {mins:00}:{secs:00}   |   Kills: {_kills}   |   Projectiles: {_projectileCount}   |   Fire Rate: {_fireRateMult:0.00}x");
        }
        ImGui.End();
        ImGui.PopStyleColor();

        // 3-Card Level-Up Upgrade Draft Overlay
        if (_draftOpen && _currentDraft.Count > 0)
        {
            ImGui.SetNextWindowPos(new Vector2(vx + 48f, vy + vh * 0.5f - 125f), ImGuiCond.Always);
            ImGui.SetNextWindowSize(new Vector2(vw - 96f, 250f), ImGuiCond.Always);
            ImGui.PushStyleColor(ImGuiCol.WindowBg, new Vector4(0.06f, 0.09f, 0.17f, 0.96f));
            ImGui.PushStyleColor(ImGuiCol.Border, new Vector4(0.98f, 0.75f, 0.24f, 1f));

            if (ImGui.Begin("LEVEL UP! Choose an Upgrade Card (Press 1, 2, or 3)##SurvivorDraft",
                    ImGuiWindowFlags.NoCollapse | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove))
            {
                ImGui.Columns(_currentDraft.Count, "SurvivorCards", true);
                for (int i = 0; i < _currentDraft.Count; i++)
                {
                    var card = _currentDraft[i];
                    ImGui.PushID($"card_{i}");
                    ImGui.TextColored(new Vector4(0.98f, 0.80f, 0.28f, 1f), $"[{i + 1}] {card.Title}");
                    ImGui.TextDisabled($"[{card.Tag}]");
                    ImGui.Spacing();
                    ImGui.TextWrapped(card.Description);
                    ImGui.Spacing();
                    if (ImGui.Button($"Choose Card {i + 1}", new Vector2(-1, 32)))
                        ApplyUpgrade(card, world);
                    ImGui.PopID();
                    ImGui.NextColumn();
                }
                ImGui.Columns(1);
            }
            ImGui.End();
            ImGui.PopStyleColor(2);
        }
    }

    public void OnDrawCustomEditorWindow(ref bool isOpen)
    {
        if (ImGui.Begin("Roguelike Survivor Inspector", ref isOpen))
        {
            ImGui.Text($"Plugin: {Name} v{Version}");
            ImGui.Separator();
            ImGui.Text($"Level: {_level}  |  Kills: {_kills}  |  Gems on Field: {_gems.Count}");
            ImGui.Text($"Orbit Blade: {_hasSpinningBlade}  |  Twin Whip: {_hasTwinWhip}");
        }
        ImGui.End();
    }

    public void OnSave(IDictionary<string, string> saveData)
    {
        saveData["level"] = _level.ToString(CultureInfo.InvariantCulture);
        saveData["exp"] = _exp.ToString(CultureInfo.InvariantCulture);
        saveData["expToNext"] = _expToNext.ToString(CultureInfo.InvariantCulture);
        saveData["kills"] = _kills.ToString(CultureInfo.InvariantCulture);
        saveData["survivalSeconds"] = _survivalSeconds.ToString("0.##", CultureInfo.InvariantCulture);
        saveData["projectileCount"] = _projectileCount.ToString(CultureInfo.InvariantCulture);
        saveData["fireRateMult"] = _fireRateMult.ToString("0.###", CultureInfo.InvariantCulture);
        saveData["bonusDamage"] = _bonusDamage.ToString(CultureInfo.InvariantCulture);
        saveData["magnetBonus"] = _magnetBonus.ToString("0.##", CultureInfo.InvariantCulture);
        saveData["hasSpinningBlade"] = _hasSpinningBlade ? "true" : "false";
        saveData["hasTwinWhip"] = _hasTwinWhip ? "true" : "false";
    }

    public void OnLoad(IReadOnlyDictionary<string, string> saveData)
    {
        _draftOpen = false;
        _currentDraft.Clear();
        _projectiles.Clear();
        _gems.Clear();
        _lastWorld = _ctx?.World;
        _lastWorldSessionId = _ctx?.World?.WorldSessionId ?? Guid.Empty;

        if (saveData.TryGetValue("level", out var lv) && int.TryParse(lv, NumberStyles.Integer, CultureInfo.InvariantCulture, out var lvVal))
            _level = Math.Max(1, lvVal);
        if (saveData.TryGetValue("exp", out var ex) && int.TryParse(ex, NumberStyles.Integer, CultureInfo.InvariantCulture, out var exVal))
            _exp = Math.Max(0, exVal);
        if (saveData.TryGetValue("expToNext", out var exn) && int.TryParse(exn, NumberStyles.Integer, CultureInfo.InvariantCulture, out var exnVal))
            _expToNext = Math.Max(10, exnVal);
        if (saveData.TryGetValue("kills", out var kl) && int.TryParse(kl, NumberStyles.Integer, CultureInfo.InvariantCulture, out var klVal))
            _kills = Math.Max(0, klVal);
        if (saveData.TryGetValue("survivalSeconds", out var ss) && float.TryParse(ss, NumberStyles.Float, CultureInfo.InvariantCulture, out var ssVal))
            _survivalSeconds = MathF.Max(0f, ssVal);
        if (saveData.TryGetValue("projectileCount", out var pc) && int.TryParse(pc, NumberStyles.Integer, CultureInfo.InvariantCulture, out var pcVal))
            _projectileCount = Math.Max(1, pcVal);
        if (saveData.TryGetValue("fireRateMult", out var fr) && float.TryParse(fr, NumberStyles.Float, CultureInfo.InvariantCulture, out var frVal))
            _fireRateMult = MathF.Max(0.25f, frVal);
        if (saveData.TryGetValue("bonusDamage", out var bd) && int.TryParse(bd, NumberStyles.Integer, CultureInfo.InvariantCulture, out var bdVal))
            _bonusDamage = Math.Max(0, bdVal);
        if (saveData.TryGetValue("magnetBonus", out var mb) && float.TryParse(mb, NumberStyles.Float, CultureInfo.InvariantCulture, out var mbVal))
            _magnetBonus = MathF.Max(0f, mbVal);
        if (saveData.TryGetValue("hasSpinningBlade", out var sb))
            _hasSpinningBlade = sb.Equals("true", StringComparison.OrdinalIgnoreCase);
        if (saveData.TryGetValue("hasTwinWhip", out var tw))
            _hasTwinWhip = tw.Equals("true", StringComparison.OrdinalIgnoreCase);
    }
}

public sealed class AddSurvivorWeaponCommand : IPluginCommandHandler
{
    public string CommandId => "AddWeapon";
    public string DisplayName => "Add Auto-Weapon (Survivor Plugin)";

    public Dictionary<string, string> CreateDefaultParameters() => new()
    {
        ["weaponType"] = "SpiritBlade"
    };

    public void DrawEditorFields(Dictionary<string, string> parameters)
    {
        string wt = parameters.GetValueOrDefault("weaponType", "SpiritBlade");
        if (ImGui.InputText("Weapon (SpiritBlade / TwinWhip / MagicOrb)", ref wt, 48))
            parameters["weaponType"] = wt;
    }

    public void Execute(Dictionary<string, string> parameters, RuntimeEntity self, RuntimeEntity? other, IPluginWorldContext world)
    {
        string wt = parameters.GetValueOrDefault("weaponType", "SpiritBlade");
        Roguelike_Survivor_Combat.ActiveInstance?.AddWeapon(wt, world);
    }
}

public sealed class TriggerLevelUpDraftCommand : IPluginCommandHandler
{
    public string CommandId => "TriggerLevelUpDraft";
    public string DisplayName => "Trigger 3-Card Upgrade Draft (Survivor Plugin)";

    public Dictionary<string, string> CreateDefaultParameters() => new();

    public void DrawEditorFields(Dictionary<string, string> parameters)
    {
        ImGui.TextDisabled("Opens the 3-Card Level-Up Draft immediately.");
    }

    public void Execute(Dictionary<string, string> parameters, RuntimeEntity self, RuntimeEntity? other, IPluginWorldContext world)
    {
        Roguelike_Survivor_Combat.ActiveInstance?.OpenUpgradeDraft(world);
    }
}
