using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Numerics;
using ImGuiNET;
using MakerForge2D.Core;
using Raylib_cs;

namespace MakerForge2D.Plugins;

/// <summary>
/// Beat'em Up / Action RPG Real-Time Combat Plugin.
/// Supports 3-hit Attack Combo (J / F / Left Click), directional Attack Hitbox,
/// Knockback impulse, Hitstop freeze frames, Invulnerability frames, optional 2.5D Z-jump (K),
/// slash/hitbox rendering, Boss/Target HP bar, plus PerformAttack & Dash Event Commands.
/// </summary>
public sealed class BeatEmUp_ARPG_Combat : IEnginePlugin
{
    public string Id => "plugin_beatemup_arpg";
    public string Name => "Beat'em Up / ARPG Combat";
    public string Version => "1.0.0";
    public string Author => "MakerForge Core";
    public string Description => "Real-time Action-RPG melee system with 3-hit combos, directional hitboxes, knockback impulses, 0.05s hitstop, 0.5s i-frames, 2.5D Z-jump (K), and PerformAttack/Dash commands.";
    public string Category => "Combat";

    public IReadOnlyList<PluginParameterDef> Parameters { get; } = new[]
    {
        new PluginParameterDef("baseDamage", "Base Melee Damage", PluginParamType.Int, "22", 5f, 150f, "Damage dealt on Combo Hit 1."),
        new PluginParameterDef("knockbackForce", "Knockback Force", PluginParamType.Float, "260", 40f, 800f, "Impulse velocity applied to struck enemies."),
        new PluginParameterDef("hitstopDuration", "Hitstop Duration (s)", PluginParamType.Float, "0.05", 0f, 0.25f, "Brief impact freeze duration on melee hit."),
        new PluginParameterDef("invulnDuration", "Player i-Frames (s)", PluginParamType.Float, "0.5", 0.1f, 2.0f, "Invulnerability time after player takes damage."),
        new PluginParameterDef("enableJump25D", "Enable 2.5D Z-Axis Jump (K)", PluginParamType.Bool, "true", 0f, 1f, "Allows pressing K to jump with a ground shadow.")
    };

    internal static BeatEmUp_ARPG_Combat? ActiveInstance { get; private set; }

    private sealed class ActiveHitbox
    {
        public float X { get; init; }
        public float Y { get; init; }
        public float W { get; init; }
        public float H { get; init; }
        public float DirX { get; init; }
        public float DirY { get; init; }
        public int Damage { get; init; }
        public float Knockback { get; init; }
        public int ComboStep { get; init; }
        public float Timer { get; set; }
        public float MaxTimer { get; init; }
        public HashSet<string> HitEntityIds { get; } = new();
    }

    private sealed class DamagePopup
    {
        public string Text { get; init; } = string.Empty;
        public float X { get; init; }
        public float Y { get; set; }
        public float Timer { get; set; } = 0.75f;
        public Color Color { get; init; } = Color.Gold;
    }

    private PluginContext? _ctx;
    private Guid _lastWorldSessionId;
    private IPluginWorldContext? _lastWorld;

    private int _comboStep;
    private float _comboWindowTimer;
    private float _attackCooldown;
    private float _hitstopTimer;
    private float _playerInvulnTimer;

    // 2.5D Jump state
    private float _playerZ;
    private float _playerVz;

    // Dash impulse state
    private float _dashTimer;
    private float _dashVx;
    private float _dashVy;

    private readonly List<ActiveHitbox> _hitboxes = new();
    private readonly List<DamagePopup> _popups = new();
    private string? _lastHitTargetName;
    private int _lastHitTargetHp;
    private int _lastHitTargetMaxHp;
    private float _targetHudTimer;

    public void OnLoad(PluginContext ctx)
    {
        _ctx = ctx;
        ActiveInstance = this;
        ctx.RegisterCommand(new PerformAttackCommand());
        ctx.RegisterCommand(new ArpgDashCommand());
        ResetState();
    }

    public void OnUnload()
    {
        if (_ctx?.World != null)
            _ctx.World.IsPlayerMovementPaused = false;
        if (ActiveInstance == this) ActiveInstance = null;
        ResetState();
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
                ResetState();
            }
            return;
        }

        if (!ReferenceEquals(_lastWorld, world))
        {
            _lastWorld = world;
            ResetState();
        }
    }

    private void ResetState()
    {
        _comboStep = 0;
        _comboWindowTimer = 0f;
        _attackCooldown = 0f;
        _hitstopTimer = 0f;
        _playerInvulnTimer = 0f;
        _playerZ = 0f;
        _playerVz = 0f;
        _dashTimer = 0f;
        _targetHudTimer = 0f;
        _lastHitTargetName = null;
        _hitboxes.Clear();
        _popups.Clear();
    }

    public void OnUpdate(float deltaTime)
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;

        EnsureWorldSession(world);

        if (world.IsTitleScreen || world.IsInGameMenuOpen) return;

        // Popups always animate smoothly
        for (int i = _popups.Count - 1; i >= 0; i--)
        {
            _popups[i].Y -= 32f * deltaTime;
            _popups[i].Timer -= deltaTime;
            if (_popups[i].Timer <= 0f) _popups.RemoveAt(i);
        }

        if (_targetHudTimer > 0f)
            _targetHudTimer = MathF.Max(0f, _targetHudTimer - deltaTime);

        // Hitstop freeze frame handling
        if (_hitstopTimer > 0f)
        {
            _hitstopTimer = MathF.Max(0f, _hitstopTimer - deltaTime);
            world.IsPlayerMovementPaused = _hitstopTimer > 0f;
            return;
        }
        world.IsPlayerMovementPaused = false;

        if (_attackCooldown > 0f) _attackCooldown = MathF.Max(0f, _attackCooldown - deltaTime);
        if (_playerInvulnTimer > 0f) _playerInvulnTimer = MathF.Max(0f, _playerInvulnTimer - deltaTime);
        if (_comboWindowTimer > 0f)
        {
            _comboWindowTimer = MathF.Max(0f, _comboWindowTimer - deltaTime);
            if (_comboWindowTimer <= 0f) _comboStep = 0;
        }

        var player = world.Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player == null) return;

        // Optional 2.5D Jump (K key)
        if (_ctx.GetBool("enableJump25D", true))
        {
            if (_playerZ <= 0.01f && Raylib.IsKeyPressed(KeyboardKey.K))
                _playerVz = 260f;
            if (_playerZ > 0f || _playerVz > 0f)
            {
                _playerVz -= 780f * deltaTime;
                _playerZ += _playerVz * deltaTime;
                if (_playerZ <= 0f)
                {
                    _playerZ = 0f;
                    _playerVz = 0f;
                }
            }
        }

        // Dash velocity decay
        if (_dashTimer > 0f)
        {
            _dashTimer = MathF.Max(0f, _dashTimer - deltaTime);
            player.Vx = _dashVx;
            player.Vy = _dashVy;
        }

        // Decay knockback friction on enemies
        foreach (var en in world.Entities.Where(e => e.Tags.Contains("enemy") && !e.Destroyed))
        {
            if (en.LocalNumbers.TryGetValue("kb_timer", out var kb) && kb > 0)
            {
                en.LocalNumbers["kb_timer"] = Math.Max(0, kb - deltaTime);
                en.Vx *= MathF.Pow(0.05f, deltaTime);
                en.Vy *= MathF.Pow(0.05f, deltaTime);
            }
            else if (en.Physics.IsStatic == false)
            {
                en.Vx *= 0.85f;
                en.Vy *= 0.85f;
            }
        }

        // Trigger 3-hit melee combo via J, F, or viewport click
        bool attackPressed = Raylib.IsKeyPressed(KeyboardKey.J) || Raylib.IsKeyPressed(KeyboardKey.F);
        if (attackPressed && _attackCooldown <= 0f)
        {
            int baseDmg = _ctx.GetInt("baseDamage", 22);
            float kb = _ctx.GetFloat("knockbackForce", 260f);
            PerformPlayerComboAttack(player, world, 38f, baseDmg, kb);
        }

        // Resolve active hitboxes against enemies
        for (int i = _hitboxes.Count - 1; i >= 0; i--)
        {
            var hb = _hitboxes[i];
            hb.Timer -= deltaTime;

            foreach (var enemy in world.Entities.Where(e => e.Tags.Contains("enemy") && !e.Destroyed))
            {
                if (hb.HitEntityIds.Contains(enemy.InstanceId)) continue;
                float ex = enemy.X + enemy.Physics.OffsetX;
                float ey = enemy.Y + enemy.Physics.OffsetY;
                bool overlap = hb.X < ex + enemy.Physics.Width && hb.X + hb.W > ex &&
                               hb.Y < ey + enemy.Physics.Height && hb.Y + hb.H > ey;
                if (!overlap) continue;

                hb.HitEntityIds.Add(enemy.InstanceId);
                ApplyMeleeHit(enemy, hb, world);
            }

            if (hb.Timer <= 0f)
                _hitboxes.RemoveAt(i);
        }
    }

    public void PerformPlayerComboAttack(RuntimeEntity actor, IPluginWorldContext world, float width, int baseDamage, float knockback)
    {
        EnsureWorldSession(world);
        _comboStep = (_comboStep % 3) + 1;
        _comboWindowTimer = 0.65f;
        _attackCooldown = _comboStep == 3 ? 0.34f : 0.18f;

        float fx = world.FacingX;
        float fy = world.FacingY;
        float len = MathF.Sqrt(fx * fx + fy * fy);
        if (len < 0.01f) { fx = 1f; fy = 0f; }
        else { fx /= len; fy /= len; }

        float scaleMult = _comboStep == 3 ? 1.45f : _comboStep == 2 ? 1.15f : 1.0f;
        float hbSize = width * (_comboStep == 3 ? 1.35f : 1.0f);
        float cx = actor.X + actor.Physics.Width * 0.5f + fx * (actor.Physics.Width * 0.5f + hbSize * 0.45f);
        float cy = actor.Y + actor.Physics.Height * 0.5f + fy * (actor.Physics.Height * 0.5f + hbSize * 0.45f);

        _hitboxes.Add(new ActiveHitbox
        {
            X = cx - hbSize * 0.5f,
            Y = cy - hbSize * 0.5f,
            W = hbSize,
            H = hbSize,
            DirX = fx,
            DirY = fy,
            Damage = (int)MathF.Round(baseDamage * scaleMult),
            Knockback = knockback * (_comboStep == 3 ? 1.35f : 1f),
            ComboStep = _comboStep,
            Timer = 0.16f,
            MaxTimer = 0.16f
        });
        world.PlaySe("se_slash");
    }

    public void TriggerDash(RuntimeEntity actor, IPluginWorldContext world, float speed, float duration)
    {
        EnsureWorldSession(world);
        float fx = world.FacingX;
        float fy = world.FacingY;
        float len = MathF.Sqrt(fx * fx + fy * fy);
        if (len < 0.01f) { fx = 1f; fy = 0f; }
        else { fx /= len; fy /= len; }

        _dashVx = fx * speed;
        _dashVy = fy * speed;
        _dashTimer = MathF.Max(0.05f, duration);
        _playerInvulnTimer = MathF.Max(_playerInvulnTimer, duration);
        world.Log($"[ARPG] Dash! ({speed:0} px/s)");
    }

    private void ApplyMeleeHit(RuntimeEntity enemy, ActiveHitbox hb, IPluginWorldContext world)
    {
        if (!enemy.LocalNumbers.TryGetValue("hp", out var curHp))
            curHp = 80;
        if (!enemy.LocalNumbers.TryGetValue("max_hp", out var maxHp))
        {
            maxHp = Math.Max(80, curHp);
            enemy.LocalNumbers["max_hp"] = maxHp;
        }

        curHp -= hb.Damage;
        enemy.LocalNumbers["hp"] = Math.Max(0, curHp);

        if (!enemy.Physics.IsStatic)
        {
            enemy.Vx = hb.DirX * hb.Knockback;
            enemy.Vy = hb.DirY * hb.Knockback;
            enemy.LocalNumbers["kb_timer"] = 0.24;
        }

        float hs = _ctx?.GetFloat("hitstopDuration", 0.05f) ?? 0.05f;
        _hitstopTimer = Math.Max(_hitstopTimer, hs);
        world.TriggerScreenShake(hb.ComboStep == 3 ? 6f : 3f, 0.12f);

        _popups.Add(new DamagePopup
        {
            Text = hb.ComboStep == 3 ? $"{hb.Damage}!!" : $"{hb.Damage}",
            X = enemy.X + 4f,
            Y = enemy.Y - 12f,
            Color = hb.ComboStep == 3 ? Color.Orange : Color.Gold
        });

        _lastHitTargetName = enemy.Name;
        _lastHitTargetHp = (int)Math.Max(0, curHp);
        _lastHitTargetMaxHp = (int)maxHp;
        _targetHudTimer = 3.5f;

        if (curHp <= 0)
        {
            enemy.Destroyed = true;
            double g = world.GlobalVars.TryGetValue("gold", out var curG) ? curG : 0;
            world.GlobalVars["gold"] = g + 25;
            world.Log($"[ARPG] Defeated {enemy.Name}! +25 Gold");
        }
    }

    public void OnEntityCollide(RuntimeEntity a, RuntimeEntity b)
    {
        if (_ctx?.World == null || _playerInvulnTimer > 0f || _playerZ > 12f) return;
        var world = _ctx.World;

        RuntimeEntity? player = null;
        RuntimeEntity? enemy = null;
        if (a.Tags.Contains("player") && (b.Tags.Contains("enemy") || b.Tags.Contains("hazard")))
        {
            player = a; enemy = b;
        }
        else if (b.Tags.Contains("player") && (a.Tags.Contains("enemy") || a.Tags.Contains("hazard")))
        {
            player = b; enemy = a;
        }
        if (player == null || enemy == null || enemy.Destroyed) return;

        int dmg = 10;
        double hp = world.GlobalVars.TryGetValue("player_hp", out var hpv) ? hpv : 100;
        hp = Math.Max(0, hp - dmg);
        world.GlobalVars["player_hp"] = hp;

        _playerInvulnTimer = _ctx.GetFloat("invulnDuration", 0.5f);
        float dx = player.X - enemy.X;
        float dy = player.Y - enemy.Y;
        float len = MathF.Sqrt(dx * dx + dy * dy);
        if (len > 0.01f)
        {
            player.X += (dx / len) * 14f;
            player.Y += (dy / len) * 14f;
        }
        world.TriggerScreenFlash(new Color((byte)239, (byte)68, (byte)68, (byte)130));
        _popups.Add(new DamagePopup { Text = $"-{dmg}", X = player.X, Y = player.Y - 14f, Color = Color.Red });
    }

    public void OnDrawWorld()
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;
        int camOffX = (int)MathF.Round(-world.RenderCameraX + world.ScreenShakeOffsetX);
        int camOffY = (int)MathF.Round(-world.RenderCameraY + world.ScreenShakeOffsetY);

        var player = world.Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player != null)
        {
            // Draw 2.5D Jump Shadow & indicator if airborne
            if (_playerZ > 0.5f)
            {
                int shX = (int)(player.X + player.Physics.Width * 0.5f) + camOffX;
                int shY = (int)(player.Y + player.Physics.Height) + camOffY;
                Raylib.DrawEllipse(shX, shY, 12f, 5f, new Color((byte)0, (byte)0, (byte)0, (byte)130));
                Raylib.DrawRectangleLines((int)player.X + camOffX, (int)(player.Y - _playerZ) + camOffY,
                    (int)player.Physics.Width, (int)player.Physics.Height, Color.SkyBlue);
            }

            // Draw blinking ring during i-Frames
            if (_playerInvulnTimer > 0f && ((int)(_playerInvulnTimer * 20f) % 2 == 0))
            {
                Raylib.DrawRectangleLines((int)player.X + camOffX - 3, (int)player.Y + camOffY - 3,
                    (int)player.Physics.Width + 6, (int)player.Physics.Height + 6, Color.White);
            }
        }

        // Draw active slash hitboxes
        foreach (var hb in _hitboxes)
        {
            float alpha = Math.Clamp(hb.Timer / hb.MaxTimer, 0.2f, 1f);
            byte aByte = (byte)(alpha * 170);
            Color fill = hb.ComboStep == 3
                ? new Color((byte)249, (byte)115, (byte)22, aByte)
                : new Color((byte)56, (byte)189, (byte)248, aByte);
            Color border = hb.ComboStep == 3 ? Color.Gold : Color.White;

            Raylib.DrawRectangle((int)hb.X + camOffX, (int)hb.Y + camOffY, (int)hb.W, (int)hb.H, fill);
            Raylib.DrawRectangleLines((int)hb.X + camOffX, (int)hb.Y + camOffY, (int)hb.W, (int)hb.H, border);
        }

        // Draw Enemy HP mini-bars
        foreach (var en in world.Entities.Where(e => e.Tags.Contains("enemy") && !e.Destroyed))
        {
            if (en.LocalNumbers.TryGetValue("hp", out var hp) &&
                en.LocalNumbers.TryGetValue("max_hp", out var mhp) && mhp > 0)
            {
                int bx = (int)en.X + camOffX;
                int by = (int)en.Y + camOffY - 20;
                int bw = Math.Max(28, (int)en.Physics.Width);
                float ratio = Math.Clamp((float)(hp / mhp), 0f, 1f);
                Raylib.DrawRectangle(bx, by, bw, 5, new Color((byte)15, (byte)23, (byte)42, (byte)220));
                Raylib.DrawRectangle(bx, by, (int)(bw * ratio), 5, new Color((byte)239, (byte)68, (byte)68, (byte)255));
            }
        }

        // Floating damage numbers
        foreach (var p in _popups)
        {
            Raylib.DrawText(p.Text, (int)p.X + camOffX + 1, (int)p.Y + camOffY + 1, 16, Color.Black);
            Raylib.DrawText(p.Text, (int)p.X + camOffX, (int)p.Y + camOffY, 16, p.Color);
        }
    }

    public void OnDrawUI()
    {
        if (_ctx?.World == null) return;
        float vx = _ctx.ViewportScreenX;
        float vy = _ctx.ViewportScreenY;
        float vw = Math.Max(400f, _ctx.ViewportDrawW);

        // Action prompt & Combo Counter
        ImGui.SetNextWindowPos(new Vector2(vx + 16f, vy + 74f), ImGuiCond.Always);
        ImGui.PushStyleColor(ImGuiCol.WindowBg, new Vector4(0.05f, 0.08f, 0.14f, 0.78f));
        if (ImGui.Begin("##ArpgHudBadge",
                ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.AlwaysAutoResize | ImGuiWindowFlags.NoMove | ImGuiWindowFlags.NoInputs))
        {
            ImGui.TextColored(new Vector4(0.98f, 0.75f, 0.24f, 1f),
                $"[ARPG] J/F: 3-Hit Combo ({_comboStep}/3)  |  K: Jump");
        }
        ImGui.End();
        ImGui.PopStyleColor();

        // Boss / Last Hit Enemy HP Bar
        if (_targetHudTimer > 0f && !string.IsNullOrEmpty(_lastHitTargetName))
        {
            ImGui.SetNextWindowPos(new Vector2(vx + vw * 0.5f - 170f, vy + 18f), ImGuiCond.Always);
            ImGui.SetNextWindowSize(new Vector2(340f, 56f), ImGuiCond.Always);
            ImGui.PushStyleColor(ImGuiCol.WindowBg, new Vector4(0.06f, 0.09f, 0.16f, 0.90f));
            if (ImGui.Begin("##ArpgTargetBar",
                    ImGuiWindowFlags.NoTitleBar | ImGuiWindowFlags.NoResize | ImGuiWindowFlags.NoMove | ImGuiWindowFlags.NoInputs))
            {
                ImGui.TextColored(new Vector4(1f, 0.45f, 0.45f, 1f), _lastHitTargetName);
                float ratio = _lastHitTargetMaxHp > 0 ? Math.Clamp((float)_lastHitTargetHp / _lastHitTargetMaxHp, 0f, 1f) : 0f;
                ImGui.PushStyleColor(ImGuiCol.PlotHistogram, new Vector4(0.92f, 0.24f, 0.24f, 1f));
                ImGui.ProgressBar(ratio, new Vector2(-1, 18), $"HP {_lastHitTargetHp} / {_lastHitTargetMaxHp}");
                ImGui.PopStyleColor();
            }
            ImGui.End();
            ImGui.PopStyleColor();
        }
    }

    public void OnDrawCustomEditorWindow(ref bool isOpen)
    {
        if (ImGui.Begin("Beat'em Up / ARPG Inspector", ref isOpen))
        {
            ImGui.Text($"Plugin: {Name} v{Version}");
            ImGui.Separator();
            ImGui.Text($"Active Hitboxes: {_hitboxes.Count}  |  Combo Step: {_comboStep}/3");
            ImGui.Text($"Player Z-Height: {_playerZ:0.0}px  |  i-Frames: {_playerInvulnTimer:0.00}s");
        }
        ImGui.End();
    }

    public void OnSave(IDictionary<string, string> saveData)
    {
        saveData["comboStep"] = _comboStep.ToString(CultureInfo.InvariantCulture);
        saveData["invulnTimer"] = _playerInvulnTimer.ToString("0.###", CultureInfo.InvariantCulture);
        saveData["playerZ"] = _playerZ.ToString("0.##", CultureInfo.InvariantCulture);
    }

    public void OnLoad(IReadOnlyDictionary<string, string> saveData)
    {
        ResetState();
        _lastWorld = _ctx?.World;
        _lastWorldSessionId = _ctx?.World?.WorldSessionId ?? Guid.Empty;
        if (saveData.TryGetValue("comboStep", out var csRaw) &&
            int.TryParse(csRaw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var cs))
            _comboStep = Math.Clamp(cs, 0, 3);
        if (saveData.TryGetValue("invulnTimer", out var itRaw) &&
            float.TryParse(itRaw, NumberStyles.Float, CultureInfo.InvariantCulture, out var it))
            _playerInvulnTimer = MathF.Max(0f, it);
        if (saveData.TryGetValue("playerZ", out var zRaw) &&
            float.TryParse(zRaw, NumberStyles.Float, CultureInfo.InvariantCulture, out var pz))
            _playerZ = MathF.Max(0f, pz);
    }
}

public sealed class PerformAttackCommand : IPluginCommandHandler
{
    public string CommandId => "PerformAttack";
    public string DisplayName => "Perform Melee Attack (ARPG Plugin)";

    public Dictionary<string, string> CreateDefaultParameters() => new()
    {
        ["hitboxWidth"] = "42",
        ["damage"] = "24",
        ["knockbackForce"] = "280"
    };

    public void DrawEditorFields(Dictionary<string, string> parameters)
    {
        float w = float.TryParse(parameters.GetValueOrDefault("hitboxWidth", "42"), out var pw) ? pw : 42f;
        if (ImGui.InputFloat("Hitbox Width", ref w))
            parameters["hitboxWidth"] = w.ToString("0.#", CultureInfo.InvariantCulture);

        int dmg = int.TryParse(parameters.GetValueOrDefault("damage", "24"), out var pd) ? pd : 24;
        if (ImGui.InputInt("Damage", ref dmg))
            parameters["damage"] = dmg.ToString(CultureInfo.InvariantCulture);

        float kb = float.TryParse(parameters.GetValueOrDefault("knockbackForce", "280"), out var pk) ? pk : 280f;
        if (ImGui.InputFloat("Knockback Force", ref kb))
            parameters["knockbackForce"] = kb.ToString("0.#", CultureInfo.InvariantCulture);
    }

    public void Execute(Dictionary<string, string> parameters, RuntimeEntity self, RuntimeEntity? other, IPluginWorldContext world)
    {
        float w = float.TryParse(parameters.GetValueOrDefault("hitboxWidth", "42"), NumberStyles.Float, CultureInfo.InvariantCulture, out var pw) ? pw : 42f;
        int dmg = int.TryParse(parameters.GetValueOrDefault("damage", "24"), NumberStyles.Integer, CultureInfo.InvariantCulture, out var pd) ? pd : 24;
        float kb = float.TryParse(parameters.GetValueOrDefault("knockbackForce", "280"), NumberStyles.Float, CultureInfo.InvariantCulture, out var pk) ? pk : 280f;
        BeatEmUp_ARPG_Combat.ActiveInstance?.PerformPlayerComboAttack(self, world, w, dmg, kb);
    }
}

public sealed class ArpgDashCommand : IPluginCommandHandler
{
    public string CommandId => "Dash";
    public string DisplayName => "Perform ARPG Dash (ARPG Plugin)";

    public Dictionary<string, string> CreateDefaultParameters() => new()
    {
        ["speed"] = "480",
        ["duration"] = "0.18"
    };

    public void DrawEditorFields(Dictionary<string, string> parameters)
    {
        float spd = float.TryParse(parameters.GetValueOrDefault("speed", "480"), out var ps) ? ps : 480f;
        if (ImGui.InputFloat("Dash Speed", ref spd))
            parameters["speed"] = spd.ToString("0.#", CultureInfo.InvariantCulture);

        float dur = float.TryParse(parameters.GetValueOrDefault("duration", "0.18"), out var pd) ? pd : 0.18f;
        if (ImGui.InputFloat("Duration (s)", ref dur))
            parameters["duration"] = dur.ToString("0.###", CultureInfo.InvariantCulture);
    }

    public void Execute(Dictionary<string, string> parameters, RuntimeEntity self, RuntimeEntity? other, IPluginWorldContext world)
    {
        float spd = float.TryParse(parameters.GetValueOrDefault("speed", "480"), NumberStyles.Float, CultureInfo.InvariantCulture, out var ps) ? ps : 480f;
        float dur = float.TryParse(parameters.GetValueOrDefault("duration", "0.18"), NumberStyles.Float, CultureInfo.InvariantCulture, out var pd) ? pd : 0.18f;
        BeatEmUp_ARPG_Combat.ActiveInstance?.TriggerDash(self, world, spd, dur);
    }
}
