using System.Globalization;
using System.Numerics;
using ImGuiNET;
using MakerForge2D.Core;
using MakerForge2D.Models;

namespace MakerForge2D.Editor;

/// <summary>
/// RPG Maker MV/MZ style 2-column Plugin Manager window in rlImGui (F10).
/// Enforces SHA-256 Trust Confirmation, Granular Permissions, and Sandbox Isolation Mode.
/// </summary>
public sealed class PluginManagerWindow
{
    private string? _selectedPluginId;
    private string? _selectedPendingFile;

    public void Draw(
        ref bool isOpen,
        PluginManager pluginManager,
        string projectRoot,
        Action<string> notify)
    {
        if (!isOpen) return;

        ImGui.SetNextWindowSize(new Vector2(980, 640), ImGuiCond.FirstUseEver);
        if (!ImGui.Begin("Plugin Manager (F10) — Trust Gate, Permissions & Sandbox", ref isOpen))
        {
            ImGui.End();
            return;
        }

        // Top action bar
        ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.16f, 0.45f, 0.72f, 1f));
        if (ImGui.Button("Reload Plugins (.cs / .dll)"))
        {
            pluginManager.ReloadPlugins();
            notify($"Reloaded {pluginManager.Records.Count} trusted + {pluginManager.PendingTrustPlugins.Count} pending plugins");
        }
        ImGui.PopStyleColor();

        ImGui.SameLine();
        if (ImGui.Button("Save plugins_config.json"))
        {
            pluginManager.SaveConfigFile();
            notify("Saved data/plugins_config.json");
        }

        ImGui.SameLine(0, 16);
        ImGui.TextDisabled($"Active: {pluginManager.EnabledPlugins.Count} | Trusted: {pluginManager.Records.Count} | Pending Trust: {pluginManager.PendingTrustPlugins.Count}");
        ImGui.Separator();

        var records = pluginManager.Records;
        var pending = pluginManager.PendingTrustPlugins;

        if (string.IsNullOrEmpty(_selectedPluginId) && string.IsNullOrEmpty(_selectedPendingFile))
        {
            if (records.Count > 0) _selectedPluginId = records[0].Instance.Id;
            else if (pending.Count > 0) _selectedPendingFile = pending[0].FileName;
        }

        ImGui.Columns(2, "PluginMgrCols", true);
        ImGui.SetColumnWidth(0, 410);

        // LEFT COLUMN: Pending Trust + Trusted Plugins + Loader Logs
        ImGui.TextDisabled("PLUGINS IN plugins/ (Trust Gate + LoadOrder)");
        ImGui.BeginChild("PluginListChild", new Vector2(0, 385), true);

        if (pending.Count > 0)
        {
            ImGui.TextColored(new Vector4(1f, 0.78f, 0.30f, 1f), "AWAITING TRUST APPROVAL:");
            foreach (var p in pending)
            {
                bool isSel = _selectedPendingFile == p.FileName;
                if (ImGui.Selectable($"[UNTRUSTED] {p.FileName}##pend_{p.FileName}", isSel))
                {
                    _selectedPendingFile = p.FileName;
                    _selectedPluginId = null;
                }
            }
            ImGui.Separator();
        }

        for (int i = 0; i < records.Count; i++)
        {
            var rec = records[i];
            var p = rec.Instance;
            bool enabled = rec.Config.Enabled;

            ImGui.PushID(p.Id);
            if (ImGui.Checkbox("##en", ref enabled))
            {
                pluginManager.SetPluginEnabled(p.Id, enabled);
                notify($"{p.Name}: {(enabled ? "ENABLED" : "DISABLED")}");
            }

            ImGui.SameLine();
            if (ImGui.SmallButton("^")) pluginManager.MovePluginOrder(p.Id, -1);
            ImGui.SameLine();
            if (ImGui.SmallButton("v")) pluginManager.MovePluginOrder(p.Id, 1);
            ImGui.SameLine();

            bool isSelected = _selectedPluginId == p.Id;
            string badge = string.IsNullOrWhiteSpace(p.Category) ? "System" : p.Category;
            string rowText = $"#{i + 1} [{badge}] {p.Name} v{p.Version}";

            if (!enabled) ImGui.PushStyleColor(ImGuiCol.Text, new Vector4(0.55f, 0.58f, 0.65f, 1f));
            if (ImGui.Selectable(rowText, isSelected))
            {
                _selectedPluginId = p.Id;
                _selectedPendingFile = null;
            }
            if (!enabled) ImGui.PopStyleColor();

            ImGui.PopID();
        }

        if (records.Count == 0 && pending.Count == 0)
            ImGui.TextDisabled("No .cs or .dll plugins found in plugins/");

        ImGui.EndChild();

        ImGui.Spacing();
        ImGui.TextDisabled("AST SECURITY, TRUST & LOADER LOG:");
        ImGui.BeginChild("PluginLoadLogs", new Vector2(0, -1), true);
        foreach (var log in pluginManager.LoadLogs)
        {
            bool err = log.Contains("Error", StringComparison.OrdinalIgnoreCase)
                || log.Contains("Blocked", StringComparison.OrdinalIgnoreCase)
                || log.Contains("Trust Required", StringComparison.OrdinalIgnoreCase);
            ImGui.TextColored(
                err ? new Vector4(1f, 0.50f, 0.35f, 1f) : new Vector4(0.45f, 0.90f, 0.68f, 1f),
                log);
        }
        ImGui.EndChild();

        // RIGHT COLUMN
        ImGui.NextColumn();
        var pendingSel = pending.FirstOrDefault(p => p.FileName == _selectedPendingFile);
        var selected = records.FirstOrDefault(r => r.Instance.Id == _selectedPluginId);

        if (pendingSel != null)
        {
            ImGui.TextColored(new Vector4(1f, 0.78f, 0.30f, 1f), $"[UNTRUSTED] {pendingSel.FileName}");
            ImGui.Separator();
            ImGui.TextWrapped($"Status: {pendingSel.Reason}");
            ImGui.Text($"SHA-256: {pendingSel.CurrentSha256}");
            ImGui.Spacing();
            ImGui.TextWrapped("Untrusted plugins are NOT compiled or loaded into the Engine process until explicitly trusted, or isolated into ProcessSandbox.");
            ImGui.Spacing();

            ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.15f, 0.62f, 0.35f, 1f));
            if (ImGui.Button("Confirm Trust & Enable Plugin"))
            {
                pluginManager.ApprovePluginTrust(pendingSel.FileName, enableImmediately: true);
                _selectedPendingFile = null;
                notify($"Trusted & loaded {pendingSel.FileName}");
            }
            ImGui.PopStyleColor();

            if (!pendingSel.IsDll)
            {
                ImGui.SameLine();
                if (ImGui.Button("Isolate in ProcessSandbox"))
                {
                    pluginManager.SetPluginIsolationMode(pendingSel.FileName, PluginIsolationMode.ProcessSandbox);
                    _selectedPendingFile = null;
                    notify($"Isolated {pendingSel.FileName} in ProcessSandbox");
                }
            }
        }
        else if (selected == null)
        {
            ImGui.TextDisabled("Select a plugin on the left to inspect trust, permissions, and parameters.");
        }
        else
        {
            var inst = selected.Instance;
            bool isOn = selected.Config.Enabled;

            ImGui.TextColored(new Vector4(0.40f, 0.78f, 1f, 1f), inst.Name);
            ImGui.SameLine(0, 14);
            ImGui.TextColored(
                isOn ? new Vector4(0.30f, 0.90f, 0.55f, 1f) : new Vector4(0.95f, 0.45f, 0.45f, 1f),
                isOn ? "[ACTIVE]" : "[DISABLED]");

            ImGui.TextDisabled($"ID: {inst.Id}   |   Author: {inst.Author}   |   Source: {selected.SourceFile}");
            ImGui.TextDisabled($"SHA-256: {selected.CurrentSha256}   |   Mode: {selected.Config.IsolationMode}");
            if (ImGui.SmallButton("Revoke Trust"))
            {
                pluginManager.RevokePluginTrust(selected.SourceFile);
                _selectedPluginId = null;
                _selectedPendingFile = selected.SourceFile;
                notify($"Revoked trust for {inst.Name}");
            }
            ImGui.Spacing();
            ImGui.TextWrapped(inst.Description);
            ImGui.Separator();

            // Permissions editor
            ImGui.TextDisabled("GRANTED PERMISSIONS:");
            bool permChanged = false;
            int colCount = 0;
            foreach (PluginPermission perm in Enum.GetValues<PluginPermission>())
            {
                bool has = selected.Config.Permissions.Contains(perm);
                if (ImGui.Checkbox(perm.ToString(), ref has))
                {
                    if (has && !selected.Config.Permissions.Contains(perm))
                        selected.Config.Permissions.Add(perm);
                    else if (!has)
                        selected.Config.Permissions.Remove(perm);
                    permChanged = true;
                }
                colCount++;
                if (colCount % 3 != 0) ImGui.SameLine(0, 14);
            }
            if (permChanged)
                pluginManager.SaveConfigFile();

            ImGui.Separator();

            // Lifecycle & Registered Extensions Summary
            ImGui.TextDisabled("REGISTERED EXTENSIONS:");
            if (!isOn)
            {
                ImGui.TextDisabled("  (Enable this plugin to activate its Event Commands, DB Tables, and Runtime Hooks)");
            }
            else
            {
                string cmds = selected.RegisteredCommandIds.Count > 0
                    ? string.Join(", ", selected.RegisteredCommandIds)
                    : "None";
                string tables = selected.RegisteredTableIds.Count > 0
                    ? string.Join(", ", selected.RegisteredTableIds)
                    : "None";
                ImGui.BulletText($"Event Commands: {cmds}");
                ImGui.BulletText($"Custom DB Tables: {tables}");
            }

            if (isOn && ImGui.Button("Open Plugin Custom Window"))
                pluginManager.SetWindowOpen(inst.Id, true);

            ImGui.Spacing();
            ImGui.Separator();
            ImGui.TextDisabled("PLUGIN PARAMETERS (Persisted to data/plugins_config.json):");
            ImGui.Spacing();

            if (inst.Parameters.Count == 0)
            {
                ImGui.TextDisabled("This plugin exposes no configurable parameters.");
            }
            else
            {
                bool changed = false;
                ImGui.BeginChild("PluginParamsChild", new Vector2(0, -1), true);
                foreach (var param in inst.Parameters)
                {
                    if (!selected.Config.Parameters.TryGetValue(param.Key, out var curRaw))
                        curRaw = param.DefaultValue;

                    ImGui.PushID(param.Key);
                    switch (param.Type)
                    {
                        case PluginParamType.Float:
                            float fv = float.TryParse(curRaw, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsedF)
                                ? parsedF
                                : float.TryParse(param.DefaultValue, NumberStyles.Float, CultureInfo.InvariantCulture, out var df) ? df : 1f;
                            if (ImGui.SliderFloat(param.Label, ref fv, param.Min, param.Max))
                            {
                                selected.Config.Parameters[param.Key] = fv.ToString("0.###", CultureInfo.InvariantCulture);
                                changed = true;
                            }
                            break;

                        case PluginParamType.Int:
                            int iv = int.TryParse(curRaw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsedI)
                                ? parsedI
                                : int.TryParse(param.DefaultValue, out var di) ? di : 0;
                            if (ImGui.InputInt(param.Label, ref iv))
                            {
                                iv = Math.Clamp(iv, (int)param.Min, (int)param.Max);
                                selected.Config.Parameters[param.Key] = iv.ToString(CultureInfo.InvariantCulture);
                                changed = true;
                            }
                            break;

                        case PluginParamType.Bool:
                            bool bv = bool.TryParse(curRaw, out var parsedB) && parsedB;
                            if (ImGui.Checkbox(param.Label, ref bv))
                            {
                                selected.Config.Parameters[param.Key] = bv ? "true" : "false";
                                changed = true;
                            }
                            break;

                        default:
                            string sv = curRaw ?? string.Empty;
                            if (ImGui.InputText(param.Label, ref sv, 128))
                            {
                                selected.Config.Parameters[param.Key] = sv;
                                changed = true;
                            }
                            break;
                    }

                    if (!string.IsNullOrWhiteSpace(param.Description))
                        ImGui.TextDisabled($"   {param.Description}");
                    ImGui.Spacing();
                    ImGui.PopID();
                }
                ImGui.EndChild();

                if (changed)
                    pluginManager.SaveConfigFile();
            }
        }

        ImGui.Columns(1);
        ImGui.End();
    }
}
