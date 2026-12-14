using System.Numerics;
using System.Text.Json;
using ImGuiNET;
using MakerForge2D.Core;
using MakerForge2D.Models;

namespace MakerForge2D.Editor;

public sealed class AddCommandModal
{
    private bool _shouldOpen = false;
    private int _categoryTab = 0;
    private int _triggerIdx = 2; // Default OnInteract
    private string _selectedCommandType = "ShowText";

    // Message & UI
    private string _speaker = "Guardian";
    private string _faceId = "face_guardian";
    private int _textPosIdx = 2;
    private float _typeSpeed = 45f;
    private string _dialogueText = "Welcome to Forest Clearing!";
    private string _choicePrompt = "Choose your next path:";
    private readonly List<string> _choiceLabels = new() { "Accept Quest", "Maybe Later" };
    private string _inputVarKey = "passcode";
    private int _inputDigits = 4;
    private string _scrollText = "MakerForge 2D Chronicles\nA Hybrid RPG & Action Engine";
    private float _scrollSpeed = 42f;

    // Flow Control
    private int _ifSourceIdx = 2; // Variable
    private string _ifKey = "gold";
    private int _ifOpIdx = 3; // GreaterOrEqual
    private string _ifValue = "10";
    private int _loopRepeat = 3;
    private float _waitSeconds = 0.5f;
    private int _waitFrames = 0;
    private string _labelName = "checkpoint";

    // Progression & Data
    private string _switchKey = "switch_gate";
    private string _endSwitchKey = string.Empty;
    private int _switchOpIdx = 0;
    private string _selfSwitchTarget = "Self";
    private int _selfSwitchKeyIdx = 0;
    private bool _selfSwitchVal = true;
    private string _varKey = "gold";
    private int _varOpIdx = 1; // Add
    private int _varOperandIdx = 0; // Constant
    private string _varValue = "25";
    private int _varRandMin = 1, _varRandMax = 10;
    private string _dbTable = "Items", _dbRowId = "item_healing_herb", _dbField = "price";
    private int _timerActionIdx = 0;
    private float _timerSeconds = 60f;
    private string _statusTarget = "Player";
    private string _statusId = "status_poison";
    private float _statusChance = 100f;
    private int _statusDurationTurns = 0;
    private int _statusStacks = 1;
    private string _cureStatusId = "ALL";
    private int _craftStationIdx = 0;
    private string _craftTitle = "Crafting Workshop";
    private string _craftRecipeId = "recipe_elixir_vitality";
    private int _craftCount = 1;
    private string _eqTemplateId = "eq_tpl_mu_archangel";
    private int _eqRulesetIdx = 0; // Inherit | MU | Lineage | DNF
    private int _eqMinEnchant = 0;
    private int _eqMaxEnchant = 4;
    private bool _eqAutoEquip = false;
    private string _enchantTitle = "Blacksmith Forge & Enchant";

    // Movement & Physics
    private string _moveTarget = "Self";
    private bool _moveWait = true;
    private readonly List<MoveRouteStep> _moveSteps = new()
    {
        new() { Action = "MoveRight", Value = 32f },
        new() { Action = "MoveDown", Value = 32f }
    };
    private string _velTarget = "Self";
    private float _vx = 0f, _vy = -140f;
    private int _velModeIdx = 0;
    private string _transferMapId = "map_02";
    private float _transferX = 128f, _transferY = 256f;
    private bool _transferFade = true;
    private string _spawnPrefab = "prefab_fireball";
    private float _spawnOffX = 0f, _spawnOffY = 0f;
    private string _destroyTarget = "Self";

    // Audio & Visual
    private string _audioPath = "assets/audio/sfx/chime.wav";
    private float _audioVol = 0.9f;
    private float _fadeSeconds = 1.5f;
    private int _picId = 1;
    private string _picPath = "assets/pictures/portrait.png";
    private float _picX = 400f, _picY = 250f, _picOpacity = 1f, _picDur = 0.5f;
    private Vector4 _fxColor = new(0.04f, 0.08f, 0.21f, 1f);
    private float _fxIntensity = 0.62f, _fxDuration = 0.8f, _shakePower = 6f, _shakeSpeed = 20f;
    private string _tintPreset = "Night";
    private int _tintBlendIdx = 1; // 0:normal | 1:multiply | 2:screen | 3:lighter
    private bool _tintWait = false;
    private string _animClipId = "clip_hero_slash";
    private int _animPosOverrideIdx = 0; // Default | Head | Center | Feet | Screen
    private float _animHueOverride = 0f;
    private bool _animUseHueOverride = false;
    private bool _animDealDamage = true;
    private string _vfxPresetId = "fx_fire_torch";
    private int _vfxTargetIdx = 0; // Player | Self | Center | Screen
    private float _vfxOffsetX = 0f, _vfxOffsetY = 0f;
    private string _weatherPresetId = "fx_weather_rain";
    private float _weatherIntensity = 1f;
    private int _saveLoadModeIdx = 0; // OpenMenu | Slot | Quick
    private int _saveLoadSlotIdx = 0;
    private bool _saveLoadShowToast = true;

    // Advanced & CallJson
    private string _commonEventId = "ce_unlock_dash_reward";
    private string _entitySelector = "ent_totem_01";
    private string _entityTrigger = "OnInteract";
    private string _callJsonPath = "data/cutscenes/chest_reward.json";
    private readonly List<(string Key, string Value)> _callJsonParams = new()
    {
        ("itemId", "item_healing_herb"),
        ("amount", "2"),
        ("bonusGold", "150")
    };
    private int _pluginCmdIdx = 0;
    private Dictionary<string, string> _pluginCmdParams = new();
    private string _customScript = "self.vx = Math.Sin(time) * 120;";

    public void Open() => _shouldOpen = true;

    public void Draw(
        string projectRoot,
        EntityInstanceData? selectedEntity,
        Dictionary<string, BehaviorData> behaviors,
        List<CommonEventData> commonEvents,
        PluginManager pluginManager)
    {
        if (_shouldOpen)
        {
            ImGui.OpenPopup("AddEventCommandModal");
            _shouldOpen = false;
        }

        ImGui.SetNextWindowSize(new Vector2(780, 560), ImGuiCond.FirstUseEver);
        bool open = true;
        if (!ImGui.BeginPopupModal("AddEventCommandModal", ref open))
            return;

        string[] triggers = { "EveryFrame", "OnCollide", "OnInteract" };
        ImGui.SetNextItemWidth(180);
        ImGui.Combo("Target Trigger", ref _triggerIdx, triggers, triggers.Length);
        ImGui.SameLine();
        ImGui.TextDisabled(triggers[_triggerIdx] == "OnInteract"
            ? "(Runs as Coroutine Stack)"
            : "(Runs in Immediate Mode)");
        ImGui.Separator();

        // 6 Category Tabs matching RPG Maker MV
        if (ImGui.BeginTabBar("AddCommandCategories"))
        {
            if (ImGui.BeginTabItem("Message & UI")) { _categoryTab = 0; DrawCategorySelector(new[] { "ShowText", "ShowChoices", "InputNumber", "ShowScrollingText" }); ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Flow Control")) { _categoryTab = 1; DrawCategorySelector(new[] { "IfCondition", "Loop", "BreakLoop", "Wait", "Label", "JumpToLabel", "ExitEventProcessing" }); ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Progression & Data")) { _categoryTab = 2; DrawCategorySelector(new[] { "ControlSwitches", "ControlSelfSwitch", "ControlVariables", "ControlTimer", "ApplyStatusEffect", "CureStatusEffect", "OpenCraftingMenu", "CraftItem", "GrantRandomEquipment", "OpenEnchantMenu", "SaveGame", "LoadGame" }); ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Movement & Physics")) { _categoryTab = 3; DrawCategorySelector(new[] { "SetMoveRoute", "SetVelocity", "ApplyForce", "TransferPlayer", "SpawnEntity", "DestroyEntity" }); ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Audio & Visual")) { _categoryTab = 4; DrawCategorySelector(new[] { "PlayBGM", "FadeOutBGM", "PlaySE", "PlayParticleEffect", "SetMapWeather", "ShowPicture", "MovePicture", "ErasePicture", "TintScreen", "FlashScreen", "ShakeScreen", "PlayAnimation" }); ImGui.EndTabItem(); }
            if (ImGui.BeginTabItem("Advanced & Call JSON")) { _categoryTab = 5; DrawCategorySelector(new[] { "CallCommonEvent", "CallEntityEvent", "CallJson", "RunPluginCommand", "RunCustomScript" }); ImGui.EndTabItem(); }
            ImGui.EndTabBar();
        }

        ImGui.Separator();
        ImGui.BeginChild("CommandParametersPane", new Vector2(0, -44), ImGuiChildFlags.Border);
        DrawSelectedCommandEditor(projectRoot, commonEvents, pluginManager);
        ImGui.EndChild();

        if (ImGui.Button("Add Command", new Vector2(140, 32)) && selectedEntity != null && behaviors.TryGetValue(selectedEntity.BehaviorId, out var beh))
        {
            var page = beh.Pages.First();
            string trigName = triggers[_triggerIdx];
            var trig = page.Triggers.FirstOrDefault(t => t.TriggerType == trigName);
            if (trig == null)
            {
                trig = new EventTriggerBlock
                {
                    TriggerType = trigName,
                    ExecutionMode = trigName == "OnInteract" ? "Coroutine" : "Immediate"
                };
                page.Triggers.Add(trig);
            }

            trig.Commands.Add(BuildCommand(pluginManager));
            ImGui.CloseCurrentPopup();
        }
        ImGui.SameLine();
        if (ImGui.Button("Cancel", new Vector2(100, 32)))
            ImGui.CloseCurrentPopup();

        ImGui.EndPopup();
    }

    private void DrawCategorySelector(string[] items)
    {
        if (!items.Contains(_selectedCommandType))
            _selectedCommandType = items[0];

        for (int i = 0; i < items.Length; i++)
        {
            if (i > 0 && i % 4 != 0) ImGui.SameLine();
            bool active = _selectedCommandType == items[i];
            if (active) ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.20f, 0.48f, 0.88f, 1f));
            if (ImGui.Button(items[i], new Vector2(170, 28)))
                _selectedCommandType = items[i];
            if (active) ImGui.PopStyleColor();
        }
    }

    private void DrawSelectedCommandEditor(
        string projectRoot,
        List<CommonEventData> commonEvents,
        PluginManager pluginManager)
    {
        switch (_selectedCommandType)
        {
            case "ShowText":
                ImGui.InputText("Speaker", ref _speaker, 64);
                ImGui.InputText("Face / Portrait ID", ref _faceId, 64);
                string[] positions = { "Top", "Middle", "Bottom" };
                ImGui.Combo("Window Position", ref _textPosIdx, positions, positions.Length);
                ImGui.SliderFloat("Typewriter (chars/s)", ref _typeSpeed, 15f, 120f);
                ImGui.InputTextMultiline("Dialogue Text", ref _dialogueText, 512, new Vector2(-1, 110));
                break;

            case "ShowChoices":
                ImGui.InputText("Prompt", ref _choicePrompt, 128);
                ImGui.TextDisabled("Choice Branches (up to 6):");
                for (int i = 0; i < _choiceLabels.Count; i++)
                {
                    string lbl = _choiceLabels[i];
                    if (ImGui.InputText($"Choice {i + 1}", ref lbl, 64))
                        _choiceLabels[i] = lbl;
                }
                if (_choiceLabels.Count < 6 && ImGui.Button("+ Add Branch"))
                    _choiceLabels.Add($"Choice {_choiceLabels.Count + 1}");
                break;

            case "InputNumber":
                ImGui.InputText("Target Variable Key", ref _inputVarKey, 64);
                ImGui.SliderInt("Max Digits", ref _inputDigits, 1, 8);
                break;

            case "ShowScrollingText":
                ImGui.SliderFloat("Scroll Speed (px/s)", ref _scrollSpeed, 15f, 120f);
                ImGui.InputTextMultiline("Scrolling Text", ref _scrollText, 1024, new Vector2(-1, 140));
                break;

            case "IfCondition":
                string[] srcTypes = { "Switch", "SelfSwitch", "Variable", "KeyInput", "Formula" };
                string[] ops = { "Equals", "NotEquals", "Greater", "GreaterOrEqual", "Less", "LessOrEqual" };
                ImGui.Combo("Condition Source", ref _ifSourceIdx, srcTypes, srcTypes.Length);
                ImGui.InputText("Key / Expression", ref _ifKey, 128);
                ImGui.Combo("Operator", ref _ifOpIdx, ops, ops.Length);
                ImGui.InputText("Compare Value", ref _ifValue, 64);
                break;

            case "Loop":
                ImGui.InputInt("Repeat Count (0 = Forever)", ref _loopRepeat);
                _loopRepeat = Math.Max(0, _loopRepeat);
                break;

            case "Wait":
                ImGui.InputFloat("Seconds", ref _waitSeconds);
                ImGui.InputInt("Frames (overrides Seconds if > 0)", ref _waitFrames);
                _waitFrames = Math.Max(0, _waitFrames);
                break;

            case "Label":
            case "JumpToLabel":
                ImGui.InputText("Label Name", ref _labelName, 64);
                break;

            case "BreakLoop":
            case "ExitEventProcessing":
                ImGui.TextDisabled($"No additional fields required for {_selectedCommandType}.");
                break;

            case "ControlSwitches":
                string[] swOps = { "On", "Off", "Toggle" };
                ImGui.InputText("Switch Key", ref _switchKey, 64);
                ImGui.InputText("End Switch Key (Optional Range)", ref _endSwitchKey, 64);
                ImGui.Combo("Operation", ref _switchOpIdx, swOps, swOps.Length);
                break;

            case "ControlSelfSwitch":
                string[] ssKeys = { "A", "B", "C", "D" };
                ImGui.InputText("Target Entity ('Self' or InstanceId)", ref _selfSwitchTarget, 64);
                ImGui.Combo("Self Switch", ref _selfSwitchKeyIdx, ssKeys, ssKeys.Length);
                ImGui.Checkbox("Enabled", ref _selfSwitchVal);
                break;

            case "ControlVariables":
                string[] vOps = { "Set", "Add", "Subtract", "Multiply", "Divide", "Mod" };
                string[] operands = { "Constant", "Variable", "Random", "Database", "DeltaTime", "Arg" };
                ImGui.InputText("Variable Key", ref _varKey, 64);
                ImGui.Combo("Operation", ref _varOpIdx, vOps, vOps.Length);
                ImGui.Combo("Operand Source", ref _varOperandIdx, operands, operands.Length);
                if (operands[_varOperandIdx] == "Random")
                {
                    ImGui.InputInt("Random Min", ref _varRandMin);
                    ImGui.InputInt("Random Max", ref _varRandMax);
                }
                else if (operands[_varOperandIdx] == "Database")
                {
                    ImGui.InputText("DB Table", ref _dbTable, 64);
                    ImGui.InputText("DB Row ID", ref _dbRowId, 64);
                    ImGui.InputText("DB Field", ref _dbField, 64);
                }
                else
                {
                    ImGui.InputText("Operand Value / Key", ref _varValue, 64);
                }
                break;

            case "ControlTimer":
                string[] tActs = { "Start", "Stop", "Hide" };
                ImGui.Combo("Timer Action", ref _timerActionIdx, tActs, tActs.Length);
                if (_timerActionIdx == 0) ImGui.InputFloat("Seconds", ref _timerSeconds);
                break;

            case "ApplyStatusEffect":
                ImGui.InputText("Target ('Player', 'Self', 'Other', or ID)", ref _statusTarget, 64);
                ImGui.TextDisabled("Quick Preset Status:");
                if (ImGui.Button("Poison##st_psn")) _statusId = "status_poison";
                ImGui.SameLine();
                if (ImGui.Button("Stun##st_stn")) _statusId = "status_stun";
                ImGui.SameLine();
                if (ImGui.Button("Burn##st_brn")) _statusId = "status_burn";
                ImGui.SameLine();
                if (ImGui.Button("Freeze##st_frz")) _statusId = "status_freeze";
                ImGui.InputText("Status ID", ref _statusId, 64);
                ImGui.SliderFloat("Chance %", ref _statusChance, 0f, 100f);
                ImGui.InputInt("Duration Override Turns (0 = Default)", ref _statusDurationTurns);
                _statusDurationTurns = Math.Max(0, _statusDurationTurns);
                ImGui.InputInt("Stacks", ref _statusStacks);
                _statusStacks = Math.Max(1, _statusStacks);
                break;

            case "CureStatusEffect":
                ImGui.InputText("Target ('Player', 'Self', 'Other', or ID)", ref _statusTarget, 64);
                ImGui.InputText("Status ID ('ALL' = Cure All)", ref _cureStatusId, 64);
                break;

            case "OpenCraftingMenu":
            {
                string[] stations = { "All", "Alchemy", "Forge", "Cooking", "Arcane", "Campfire" };
                ImGui.Combo("Station Filter", ref _craftStationIdx, stations, stations.Length);
                ImGui.InputText("Workshop Title", ref _craftTitle, 64);
                break;
            }

            case "CraftItem":
                ImGui.InputText("Recipe ID", ref _craftRecipeId, 64);
                ImGui.InputInt("Repeat Count", ref _craftCount);
                _craftCount = Math.Max(1, _craftCount);
                break;

            case "GrantRandomEquipment":
            {
                string[] rulesets = { "Template Default", "MU", "Lineage", "DNF" };
                ImGui.InputText("Equipment Template ID", ref _eqTemplateId, 64);
                ImGui.Combo("Ruleset Override", ref _eqRulesetIdx, rulesets, rulesets.Length);
                ImGui.InputInt("Min Initial Enchant", ref _eqMinEnchant);
                ImGui.InputInt("Max Initial Enchant", ref _eqMaxEnchant);
                _eqMinEnchant = Math.Clamp(_eqMinEnchant, 0, 15);
                _eqMaxEnchant = Math.Clamp(_eqMaxEnchant, _eqMinEnchant, 15);
                ImGui.Checkbox("Auto-Equip Rolled Gear", ref _eqAutoEquip);
                break;
            }

            case "OpenEnchantMenu":
                ImGui.InputText("Forge Menu Title", ref _enchantTitle, 64);
                break;

            case "SaveGame":
            case "LoadGame":
            {
                bool isSave = _selectedCommandType == "SaveGame";
                string[] modes = isSave
                    ? new[] { "OpenMenu", "Slot", "QuickSave" }
                    : new[] { "OpenMenu", "Slot", "QuickLoad" };
                ImGui.Combo("Mode", ref _saveLoadModeIdx, modes, modes.Length);
                if (_saveLoadModeIdx == 1)
                {
                    ImGui.SliderInt("Save Slot (0 = Slot 1)", ref _saveLoadSlotIdx, 0, 7);
                }
                ImGui.Checkbox("Show Save/Load Notification Log", ref _saveLoadShowToast);
                break;
            }

            case "SetMoveRoute":
                ImGui.InputText("Target ('Self', 'Player', or ID)", ref _moveTarget, 64);
                ImGui.Checkbox("Wait For Completion", ref _moveWait);
                for (int i = 0; i < _moveSteps.Count; i++)
                {
                    ImGui.BulletText($"{i + 1}. {_moveSteps[i].Action} ({_moveSteps[i].Value:0})");
                }
                if (ImGui.Button("+ Step Right")) _moveSteps.Add(new MoveRouteStep { Action = "MoveRight", Value = 32f });
                ImGui.SameLine();
                if (ImGui.Button("+ Step Down")) _moveSteps.Add(new MoveRouteStep { Action = "MoveDown", Value = 32f });
                ImGui.SameLine();
                if (ImGui.Button("+ Jump")) _moveSteps.Add(new MoveRouteStep { Action = "Jump", Value = 24f });
                break;

            case "SetVelocity":
            case "ApplyForce":
                string[] vModes = { "Override", "Impulse" };
                ImGui.InputText("Target ('Self', 'Other', 'Player')", ref _velTarget, 64);
                ImGui.InputFloat("X", ref _vx);
                ImGui.InputFloat("Y", ref _vy);
                if (_selectedCommandType == "SetVelocity")
                    ImGui.Combo("Mode", ref _velModeIdx, vModes, vModes.Length);
                break;

            case "TransferPlayer":
                ImGui.InputText("Target Map ID", ref _transferMapId, 64);
                ImGui.InputFloat("Target X (px)", ref _transferX);
                ImGui.InputFloat("Target Y (px)", ref _transferY);
                ImGui.Checkbox("Use Fade Transition", ref _transferFade);
                break;

            case "SpawnEntity":
                ImGui.InputText("Prefab ID", ref _spawnPrefab, 64);
                ImGui.InputFloat("Offset X", ref _spawnOffX);
                ImGui.InputFloat("Offset Y", ref _spawnOffY);
                ImGui.InputFloat("Initial Vx", ref _vx);
                ImGui.InputFloat("Initial Vy", ref _vy);
                break;

            case "DestroyEntity":
                ImGui.InputText("Target ('Self', 'Other', or InstanceId)", ref _destroyTarget, 64);
                break;

            case "PlayBGM":
            case "PlaySE":
                ImGui.InputText("Audio File Path", ref _audioPath, 128);
                ImGui.SliderFloat("Volume", ref _audioVol, 0f, 1f);
                break;

            case "FadeOutBGM":
                ImGui.InputFloat("Fade Duration (s)", ref _fadeSeconds);
                break;

            case "ShowPicture":
            case "MovePicture":
                ImGui.InputInt("Picture ID", ref _picId);
                if (_selectedCommandType == "ShowPicture")
                    ImGui.InputText("Image Path", ref _picPath, 128);
                ImGui.InputFloat("X", ref _picX);
                ImGui.InputFloat("Y", ref _picY);
                ImGui.SliderFloat("Opacity", ref _picOpacity, 0f, 1f);
                if (_selectedCommandType == "MovePicture")
                    ImGui.InputFloat("Duration (s)", ref _picDur);
                break;

            case "ErasePicture":
                ImGui.InputInt("Picture ID", ref _picId);
                break;

            case "TintScreen":
            {
                ImGui.TextDisabled("Lighting Atmosphere Preset:");
                if (ImGui.Button("Shine##tint_shine")) { _tintPreset = "Shine"; _fxColor = new Vector4(0.99f, 0.90f, 0.54f, 1f); _fxIntensity = 0.42f; _fxDuration = 0.8f; _tintBlendIdx = 2; }
                ImGui.SameLine();
                if (ImGui.Button("Night##tint_night")) { _tintPreset = "Night"; _fxColor = new Vector4(0.04f, 0.08f, 0.21f, 1f); _fxIntensity = 0.62f; _fxDuration = 0.8f; _tintBlendIdx = 1; }
                ImGui.SameLine();
                if (ImGui.Button("Sunset##tint_sunset")) { _tintPreset = "Sunset"; _fxColor = new Vector4(0.92f, 0.35f, 0.05f, 1f); _fxIntensity = 0.45f; _fxDuration = 0.8f; _tintBlendIdx = 0; }
                ImGui.SameLine();
                if (ImGui.Button("Clear##tint_clear")) { _tintPreset = "Clear"; _fxColor = new Vector4(0f, 0f, 0f, 1f); _fxIntensity = 0f; _fxDuration = 0.6f; _tintBlendIdx = 0; }
                ImGui.SameLine();
                if (ImGui.Button("Custom##tint_custom")) { _tintPreset = "Custom"; }

                if (ImGui.ColorEdit3("Color", ref _fxColor))
                    _tintPreset = "Custom";
                ImGui.SliderFloat("Intensity", ref _fxIntensity, 0f, 0.95f);
                ImGui.InputFloat("Transition (s)", ref _fxDuration);
                string[] blendChoices = { "normal", "multiply", "screen", "lighter" };
                ImGui.Combo("Blend Mode", ref _tintBlendIdx, blendChoices, blendChoices.Length);
                ImGui.Checkbox("Wait for Transition Completion", ref _tintWait);
                break;
            }

            case "FlashScreen":
                ImGui.ColorEdit3("Color", ref _fxColor);
                ImGui.InputFloat("Duration (s)", ref _fxDuration);
                break;

            case "ShakeScreen":
                ImGui.SliderFloat("Power (px)", ref _shakePower, 1f, 24f);
                ImGui.SliderFloat("Speed", ref _shakeSpeed, 5f, 40f);
                ImGui.InputFloat("Duration (s)", ref _fxDuration);
                break;

            case "PlayAnimation":
                ImGui.InputText("Clip ID", ref _animClipId, 64);
                ImGui.InputText("Target Instance ID", ref _destroyTarget, 64);
                string[] posChoices = { "(Use Clip Default)", "Head", "Center", "Feet", "Screen" };
                ImGui.Combo("MV Anchor Override", ref _animPosOverrideIdx, posChoices, posChoices.Length);
                ImGui.Checkbox("Override Hue", ref _animUseHueOverride);
                if (_animUseHueOverride)
                    ImGui.SliderFloat("Hue (-180..180)", ref _animHueOverride, -180f, 180f);
                ImGui.Checkbox("Trigger Hitbox Cues", ref _animDealDamage);
                break;

            case "PlayParticleEffect":
                string[] vfxTargets = { "Player", "Self", "Center", "Screen" };
                ImGui.InputText("Particle Preset ID", ref _vfxPresetId, 64);
                ImGui.Combo("Origin Target", ref _vfxTargetIdx, vfxTargets, vfxTargets.Length);
                ImGui.InputFloat("Offset X (px)", ref _vfxOffsetX);
                ImGui.InputFloat("Offset Y (px)", ref _vfxOffsetY);
                break;

            case "SetMapWeather":
                ImGui.TextDisabled("Quick Weather Type:");
                if (ImGui.Button("Clear##w_clear")) _weatherPresetId = string.Empty;
                ImGui.SameLine();
                if (ImGui.Button("Wind##w_wind")) _weatherPresetId = "fx_weather_wind";
                ImGui.SameLine();
                if (ImGui.Button("Storm##w_storm")) _weatherPresetId = "fx_weather_storm";
                ImGui.SameLine();
                if (ImGui.Button("Rain##w_rain")) _weatherPresetId = "fx_weather_rain";
                ImGui.SameLine();
                if (ImGui.Button("Snow##w_snow")) _weatherPresetId = "fx_weather_snow";
                ImGui.InputText("Weather Preset ID (empty = Clear)", ref _weatherPresetId, 64);
                ImGui.SliderFloat("Weather Intensity", ref _weatherIntensity, 0.25f, 3.0f);
                break;

            case "CallCommonEvent":
                ImGui.TextDisabled("Global Common Events:");
                foreach (var ce in commonEvents)
                {
                    if (ImGui.Selectable($"{ce.Name} [{ce.Id}]##ce_{ce.Id}", _commonEventId == ce.Id))
                        _commonEventId = ce.Id;
                }
                ImGui.InputText("Common Event ID", ref _commonEventId, 64);
                break;

            case "CallEntityEvent":
                ImGui.InputText("Target Selector (InstanceId or Tag)", ref _entitySelector, 64);
                ImGui.InputText("Trigger Type", ref _entityTrigger, 32);
                break;

            case "CallJson":
                DrawCallJsonEditor(projectRoot);
                break;

            case "RunPluginCommand":
                var pluginCmds = pluginManager.CustomCommands.Values.ToList();
                if (pluginCmds.Count == 0)
                {
                    ImGui.TextDisabled("No plugin commands registered.");
                }
                else
                {
                    string[] pNames = pluginCmds.Select(c => $"{c.DisplayName} ({c.CommandId})").ToArray();
                    _pluginCmdIdx = Math.Clamp(_pluginCmdIdx, 0, pluginCmds.Count - 1);
                    if (ImGui.Combo("Plugin Command", ref _pluginCmdIdx, pNames, pNames.Length) || _pluginCmdParams.Count == 0)
                    {
                        _pluginCmdParams = pluginCmds[_pluginCmdIdx].CreateDefaultParameters();
                    }
                    pluginCmds[_pluginCmdIdx].DrawEditorFields(_pluginCmdParams);
                }
                break;

            case "RunCustomScript":
                ImGui.InputTextMultiline("C# Script Expression", ref _customScript, 512, new Vector2(-1, 100));
                break;
        }
    }

    private void DrawCallJsonEditor(string projectRoot)
    {
        ImGui.InputText("Relative JSON Script Path", ref _callJsonPath, 256);

        // Scan data/cutscenes and data/skills safely inside projectRoot
        var jsonChoices = ScanJsonScripts(projectRoot);
        if (jsonChoices.Count > 0)
        {
            ImGui.TextDisabled("Available JSON Scripts (Click to select & load parameters):");
            foreach (var rel in jsonChoices)
            {
                if (ImGui.Selectable(rel, _callJsonPath.Equals(rel, StringComparison.OrdinalIgnoreCase)))
                {
                    _callJsonPath = rel;
                    LoadDefaultParametersFromFile(projectRoot, rel);
                }
            }
        }

        ImGui.Separator();
        ImGui.TextDisabled("Parameters Passed Into JSON Script ($key):");
        for (int i = 0; i < _callJsonParams.Count; i++)
        {
            var (k, v) = _callJsonParams[i];
            ImGui.PushID(i);
            ImGui.SetNextItemWidth(160);
            ImGui.InputText("##k", ref k, 48);
            ImGui.SameLine();
            ImGui.SetNextItemWidth(220);
            ImGui.InputText("##v", ref v, 128);
            ImGui.SameLine();
            if (ImGui.Button("X"))
            {
                _callJsonParams.RemoveAt(i);
                ImGui.PopID();
                break;
            }
            _callJsonParams[i] = (k, v);
            ImGui.PopID();
        }
        if (ImGui.Button("+ Add Parameter"))
            _callJsonParams.Add(("newParam", "1"));
    }

    private static List<string> ScanJsonScripts(string projectRoot)
    {
        var results = new List<string>();
        foreach (var folder in new[] { Path.Combine("data", "cutscenes"), Path.Combine("data", "skills") })
        {
            var fullDir = Path.Combine(projectRoot, folder);
            if (!Directory.Exists(fullDir)) continue;
            foreach (var file in Directory.GetFiles(fullDir, "*.json"))
            {
                var rel = Path.GetRelativePath(projectRoot, file).Replace('\\', '/');
                results.Add(rel);
            }
        }
        return results;
    }

    private void LoadDefaultParametersFromFile(string projectRoot, string relativePath)
    {
        if (!SecurityGuard.TryResolveSafePath(projectRoot, relativePath, out var safePath, ".json")) return;
        if (!File.Exists(safePath)) return;
        try
        {
            var info = new FileInfo(safePath);
            if (info.Length > SecurityGuard.MaxJsonFileBytes) return;
            var asset = JsonSerializer.Deserialize<JsonScriptAsset>(File.ReadAllText(safePath), JsonStorage.Options);
            if (asset != null)
            {
                _callJsonParams.Clear();
                foreach (var kv in asset.Parameters)
                    _callJsonParams.Add((kv.Key, kv.Value));
            }
        }
        catch { }
    }

    private EventCommand BuildCommand(PluginManager pluginManager)
    {
        string[] positions = { "Top", "Middle", "Bottom" };
        string[] srcTypes = { "Switch", "SelfSwitch", "Variable", "KeyInput", "Formula" };
        string[] ops = { "Equals", "NotEquals", "Greater", "GreaterOrEqual", "Less", "LessOrEqual" };
        string[] swOps = { "On", "Off", "Toggle" };
        string[] ssKeys = { "A", "B", "C", "D" };
        string[] vOps = { "Set", "Add", "Subtract", "Multiply", "Divide", "Mod" };
        string[] operands = { "Constant", "Variable", "Random", "Database", "DeltaTime", "Arg" };
        string[] tActs = { "Start", "Stop", "Hide" };
        string[] vModes = { "Override", "Impulse" };

        static string ToHex(Vector4 c) =>
            $"#{(int)(c.X * 255):X2}{(int)(c.Y * 255):X2}{(int)(c.Z * 255):X2}";

        return _selectedCommandType switch
        {
            "ShowText" => new ShowTextCommand { Speaker = _speaker, FaceId = _faceId, Position = positions[_textPosIdx], TypewriterSpeed = _typeSpeed, Text = _dialogueText },
            "ShowChoices" => new ShowChoicesCommand { Prompt = _choicePrompt, Branches = _choiceLabels.Select(l => new ChoiceBranch { Label = l }).ToList() },
            "InputNumber" => new InputNumberCommand { VariableKey = _inputVarKey, Digits = _inputDigits },
            "ShowScrollingText" => new ShowScrollingTextCommand { Text = _scrollText, ScrollSpeed = _scrollSpeed },
            "IfCondition" => new IfConditionCommand { SourceType = srcTypes[_ifSourceIdx], Key = _ifKey, Operator = ops[_ifOpIdx], CompareValue = _ifValue },
            "Loop" => new LoopCommand { RepeatCount = _loopRepeat },
            "BreakLoop" => new BreakLoopCommand(),
            "Wait" => new WaitCommand { Seconds = _waitSeconds, Frames = _waitFrames },
            "Label" => new LabelCommand { LabelName = _labelName },
            "JumpToLabel" => new JumpToLabelCommand { LabelName = _labelName },
            "ExitEventProcessing" => new ExitEventProcessingCommand(),
            "ControlSwitches" => new ControlSwitchesCommand { SwitchKey = _switchKey, EndSwitchKey = _endSwitchKey, Operation = swOps[_switchOpIdx] },
            "ControlSelfSwitch" => new ControlSelfSwitchCommand { TargetInstanceId = _selfSwitchTarget, Key = ssKeys[_selfSwitchKeyIdx], Value = _selfSwitchVal },
            "ControlVariables" => new ControlVariablesCommand
            {
                VariableKey = _varKey,
                Operation = vOps[_varOpIdx],
                OperandType = operands[_varOperandIdx],
                Value = _varValue,
                RandomMin = _varRandMin,
                RandomMax = _varRandMax,
                DatabaseTable = _dbTable,
                DatabaseRowId = _dbRowId,
                DatabaseField = _dbField
            },
            "ControlTimer" => new ControlTimerCommand { Action = tActs[_timerActionIdx], Seconds = _timerSeconds },
            "ApplyStatusEffect" => new ApplyStatusEffectCommand
            {
                TargetSelector = _statusTarget,
                StatusId = _statusId,
                ChancePercent = _statusChance,
                DurationTurns = _statusDurationTurns > 0 ? _statusDurationTurns : null,
                Stacks = Math.Max(1, _statusStacks)
            },
            "CureStatusEffect" => new CureStatusEffectCommand
            {
                TargetSelector = _statusTarget,
                StatusId = string.IsNullOrWhiteSpace(_cureStatusId) ? "ALL" : _cureStatusId
            },
            "OpenCraftingMenu" => new OpenCraftingMenuCommand
            {
                StationFilter = new[] { "All", "Alchemy", "Forge", "Cooking", "Arcane", "Campfire" }[Math.Clamp(_craftStationIdx, 0, 5)],
                Title = _craftTitle
            },
            "CraftItem" => new CraftItemCommand
            {
                RecipeId = _craftRecipeId,
                Count = Math.Max(1, _craftCount)
            },
            "GrantRandomEquipment" => new GrantRandomEquipmentCommand
            {
                TemplateId = _eqTemplateId,
                RulesetOverride = _eqRulesetIdx == 0 ? null : new[] { "", "MU", "Lineage", "DNF" }[_eqRulesetIdx],
                MinEnchant = Math.Clamp(_eqMinEnchant, 0, 15),
                MaxEnchant = Math.Clamp(_eqMaxEnchant, Math.Clamp(_eqMinEnchant, 0, 15), 15),
                AutoEquip = _eqAutoEquip
            },
            "OpenEnchantMenu" => new OpenEnchantMenuCommand
            {
                Title = _enchantTitle
            },
            "SaveGame" => new SaveGameCommand
            {
                Mode = _saveLoadModeIdx == 1 ? "Slot" : _saveLoadModeIdx == 2 ? "QuickSave" : "OpenMenu",
                SlotIndex = Math.Clamp(_saveLoadSlotIdx, 0, 7),
                ShowToast = _saveLoadShowToast
            },
            "LoadGame" => new LoadGameCommand
            {
                Mode = _saveLoadModeIdx == 1 ? "Slot" : _saveLoadModeIdx == 2 ? "QuickLoad" : "OpenMenu",
                SlotIndex = Math.Clamp(_saveLoadSlotIdx, 0, 7),
                ShowToast = _saveLoadShowToast
            },
            "SetMoveRoute" => new SetMoveRouteCommand { TargetInstanceId = _moveTarget, WaitForCompletion = _moveWait, Steps = _moveSteps.Select(s => new MoveRouteStep { Action = s.Action, Value = s.Value }).ToList() },
            "SetVelocity" => new SetVelocityCommand { Target = _velTarget, Vx = _vx, Vy = _vy, Mode = vModes[_velModeIdx] },
            "ApplyForce" => new ApplyForceCommand { Target = _velTarget, ForceX = _vx, ForceY = _vy },
            "TransferPlayer" => new TransferPlayerCommand { TargetMapId = _transferMapId, TargetX = _transferX, TargetY = _transferY, UseFade = _transferFade },
            "SpawnEntity" => new SpawnEntityCommand { PrefabId = _spawnPrefab, SpawnOffsetX = _spawnOffX, SpawnOffsetY = _spawnOffY, InitialVelocityX = _vx, InitialVelocityY = _vy },
            "DestroyEntity" => new DestroyEntityCommand { TargetInstanceId = _destroyTarget },
            "PlayBGM" => new PlayBgmCommand { AudioId = _audioPath, Volume = _audioVol },
            "FadeOutBGM" => new FadeOutBgmCommand { Duration = _fadeSeconds },
            "PlaySE" => new PlaySeCommand { AudioId = _audioPath, Volume = _audioVol },
            "PlayParticleEffect" => new PlayParticleEffectCommand
            {
                PresetId = _vfxPresetId,
                Target = new[] { "Player", "Self", "Center", "Screen" }[Math.Clamp(_vfxTargetIdx, 0, 3)],
                OffsetX = _vfxOffsetX,
                OffsetY = _vfxOffsetY
            },
            "SetMapWeather" => new SetMapWeatherCommand
            {
                PresetId = _weatherPresetId,
                Intensity = Math.Clamp(_weatherIntensity, 0.25f, 3f)
            },
            "ShowPicture" => new ShowPictureCommand { PictureId = _picId, ImagePath = _picPath, X = _picX, Y = _picY, Opacity = _picOpacity },
            "MovePicture" => new MovePictureCommand { PictureId = _picId, TargetX = _picX, TargetY = _picY, TargetOpacity = _picOpacity, Duration = _picDur },
            "ErasePicture" => new ErasePictureCommand { PictureId = _picId },
            "TintScreen" => new TintScreenCommand
            {
                Color = ToHex(_fxColor),
                Intensity = _tintPreset == "Clear" ? 0f : Math.Clamp(_fxIntensity, 0f, 0.95f),
                Duration = Math.Max(0f, _fxDuration),
                WaitForCompletion = _tintWait,
                Preset = _tintPreset,
                BlendMode = new[] { "normal", "multiply", "screen", "lighter" }[Math.Clamp(_tintBlendIdx, 0, 3)]
            },
            "FlashScreen" => new FlashScreenCommand { Color = ToHex(_fxColor), Duration = _fxDuration },
            "ShakeScreen" => new ShakeScreenCommand { Power = _shakePower, Speed = _shakeSpeed, Duration = _fxDuration },
            "PlayAnimation" => new PlayAnimationCommand
            {
                ClipId = _animClipId,
                TargetInstanceId = _destroyTarget,
                PositionOverride = _animPosOverrideIdx switch
                {
                    1 => "Head",
                    2 => "Center",
                    3 => "Feet",
                    4 => "Screen",
                    _ => null
                },
                HueOverride = _animUseHueOverride ? _animHueOverride : null,
                DealDamage = _animDealDamage
            },
            "CallCommonEvent" => new CallCommonEventCommand { CommonEventId = _commonEventId },
            "CallEntityEvent" => new CallEntityEventCommand { TargetSelector = _entitySelector, TriggerType = _entityTrigger },
            "CallJson" => new CallJsonCommand
            {
                FilePath = _callJsonPath,
                Parameters = _callJsonParams.Where(p => !string.IsNullOrWhiteSpace(p.Key)).ToDictionary(p => p.Key, p => p.Value)
            },
            "RunPluginCommand" => BuildPluginCommand(pluginManager),
            _ => new RunCustomScriptCommand { ScriptExpression = _customScript }
        };
    }

    private RunPluginCommand BuildPluginCommand(PluginManager pluginManager)
    {
        var cmds = pluginManager.CustomCommands.Values.ToList();
        if (cmds.Count == 0) return new RunPluginCommand();
        var cmd = cmds[Math.Clamp(_pluginCmdIdx, 0, cmds.Count - 1)];
        return new RunPluginCommand
        {
            CommandId = cmd.CommandId,
            Parameters = new Dictionary<string, string>(_pluginCmdParams)
        };
    }
}
