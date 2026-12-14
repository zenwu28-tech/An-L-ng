using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using ImGuiNET;
using MakerForge2D.Core;
using Raylib_cs;

namespace MakerForge2D.Plugins;

public sealed class DashAbilityPlugin : IEnginePlugin
{
    public string Id => "plugin_dash_ability";
    public string Name => "Dash Ability System";
    public string Version => "1.1.0";
    public string Author => "MakerForge Core";
    public string Description => "Adds Shift/Space burst dash movement with configurable speed, cooldown, and the UnlockDash Event Command.";
    public string Category => "System";

    public IReadOnlyList<PluginParameterDef> Parameters { get; } = new[]
    {
        new PluginParameterDef("defaultDashSpeed", "Default Dash Speed (px/s)", PluginParamType.Float, "460", 150f, 950f, "Horizontal/vertical burst speed when dashing."),
        new PluginParameterDef("defaultCooldown", "Dash Cooldown (sec)", PluginParamType.Float, "0.8", 0.1f, 5.0f, "Recovery time between dashes."),
        new PluginParameterDef("unlockedAtStart", "Unlocked at Game Start", PluginParamType.Bool, "false", 0f, 1f, "If true, dash is immediately usable without calling UnlockDash.")
    };

    private PluginContext? _ctx;
    private float _currentCooldown;
    private float _dashBurstTimer;
    private float _dashVx;
    private float _dashVy;
    private bool _startUnlockedApplied;

    public void OnLoad(PluginContext ctx)
    {
        _ctx = ctx;
        ctx.RegisterCommand(new UnlockDashCommand());
        _currentCooldown = 0f;
        _dashBurstTimer = 0f;
        _startUnlockedApplied = false;
    }

    public void OnUnload()
    {
        _ctx = null;
        _currentCooldown = 0f;
        _dashBurstTimer = 0f;
        _startUnlockedApplied = false;
    }

    public void OnUpdate(float deltaTime)
    {
        if (_ctx?.World == null) return;
        var world = _ctx.World;

        if (!_startUnlockedApplied)
        {
            _startUnlockedApplied = true;
            if (_ctx.GetBool("unlockedAtStart", false))
                world.GlobalSwitches["dash_unlocked"] = true;
        }

        if (_currentCooldown > 0f)
            _currentCooldown = MathF.Max(0f, _currentCooldown - deltaTime);

        var player = world.Entities.FirstOrDefault(e => e.Tags.Contains("player") && !e.Destroyed);
        if (player == null || world.IsPlayerMovementPaused) return;

        bool unlocked = world.GlobalSwitches.TryGetValue("dash_unlocked", out var u) && u;
        if (!unlocked) return;

        if (_dashBurstTimer > 0f)
        {
            _dashBurstTimer -= deltaTime;
            player.Vx = _dashVx;
            player.Vy = _dashVy;
            return;
        }

        if (_currentCooldown <= 0f && (Raylib.IsKeyPressed(KeyboardKey.LeftShift) || Raylib.IsKeyPressed(KeyboardKey.Space)))
        {
            float dirX = 0f, dirY = 0f;
            if (Raylib.IsKeyDown(KeyboardKey.A) || Raylib.IsKeyDown(KeyboardKey.Left)) dirX -= 1f;
            if (Raylib.IsKeyDown(KeyboardKey.D) || Raylib.IsKeyDown(KeyboardKey.Right)) dirX += 1f;
            if (Raylib.IsKeyDown(KeyboardKey.W) || Raylib.IsKeyDown(KeyboardKey.Up)) dirY -= 1f;
            if (Raylib.IsKeyDown(KeyboardKey.S) || Raylib.IsKeyDown(KeyboardKey.Down)) dirY += 1f;

            if (dirX == 0f && dirY == 0f)
            {
                dirX = world.FacingX;
                dirY = world.FacingY;
            }
            float len = MathF.Sqrt(dirX * dirX + dirY * dirY);
            if (len < 0.01f) { dirX = 1f; dirY = 0f; len = 1f; }
            dirX /= len;
            dirY /= len;

            float spd = world.GlobalVars.TryGetValue("dash_speed", out var gs)
                ? (float)gs
                : _ctx.GetFloat("defaultDashSpeed", 460f);
            float cd = world.GlobalVars.TryGetValue("dash_cooldown", out var gc)
                ? (float)gc
                : _ctx.GetFloat("defaultCooldown", 0.8f);

            _dashVx = dirX * spd;
            _dashVy = dirY * spd;
            _dashBurstTimer = 0.16f;
            _currentCooldown = cd;
            world.Log($"[DashPlugin] Dash triggered! ({_dashVx:0}, {_dashVy:0})");
        }
    }

    public void OnDrawWorld() { }

    public void OnDrawUI() { }

    public void OnEntityCollide(RuntimeEntity a, RuntimeEntity b) { }

    public void OnDrawCustomEditorWindow(ref bool isOpen)
    {
        if (ImGui.Begin("Dash Ability Plugin Inspector", ref isOpen))
        {
            ImGui.Text($"Plugin: {Name} v{Version}");
            ImGui.Separator();
            ImGui.TextWrapped(Description);
            ImGui.Text($"Runtime Cooldown Timer: {_currentCooldown:0.00}s");
        }
        ImGui.End();
    }

    public void OnSave(IDictionary<string, string> saveData)
    {
        saveData["cooldown"] = _currentCooldown.ToString("0.###", CultureInfo.InvariantCulture);
        saveData["startUnlockedApplied"] = _startUnlockedApplied ? "true" : "false";
    }

    public void OnLoad(IReadOnlyDictionary<string, string> saveData)
    {
        if (saveData.TryGetValue("cooldown", out var cdRaw) &&
            float.TryParse(cdRaw, NumberStyles.Float, CultureInfo.InvariantCulture, out var cd))
            _currentCooldown = MathF.Max(0f, cd);
        else
            _currentCooldown = 0f;

        if (saveData.TryGetValue("startUnlockedApplied", out var suRaw))
            _startUnlockedApplied = suRaw.Equals("true", StringComparison.OrdinalIgnoreCase);

        _dashBurstTimer = 0f;
    }
}

public sealed class UnlockDashCommand : IPluginCommandHandler
{
    public string CommandId => "UnlockDash";
    public string DisplayName => "Unlock Dash Ability (Plugin)";

    public Dictionary<string, string> CreateDefaultParameters() => new()
    {
        ["dashSpeed"] = "460",
        ["cooldown"] = "0.8"
    };

    public void DrawEditorFields(Dictionary<string, string> parameters)
    {
        float speed = float.TryParse(parameters.GetValueOrDefault("dashSpeed", "460"), out var s) ? s : 460f;
        if (ImGui.InputFloat("Dash Speed (px/s)", ref speed))
            parameters["dashSpeed"] = speed.ToString("0.##");

        float cd = float.TryParse(parameters.GetValueOrDefault("cooldown", "0.8"), out var c) ? c : 0.8f;
        if (ImGui.InputFloat("Cooldown (s)", ref cd))
            parameters["cooldown"] = cd.ToString("0.##");
    }

    public void Execute(Dictionary<string, string> parameters, RuntimeEntity self, RuntimeEntity? other, IPluginWorldContext world)
    {
        world.GlobalSwitches["dash_unlocked"] = true;
        if (double.TryParse(parameters.GetValueOrDefault("dashSpeed", "460"), out var spd))
            world.GlobalVars["dash_speed"] = spd;
        if (double.TryParse(parameters.GetValueOrDefault("cooldown", "0.8"), out var cd))
            world.GlobalVars["dash_cooldown"] = cd;

        world.Log("[DashPlugin] Dash Ability Unlocked!");
    }
}
