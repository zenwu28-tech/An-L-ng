using System.Globalization;
using System.Text.Json;
using MakerForge2D.Models;

namespace MakerForge2D.Core;

public sealed class ExecutionFrame
{
    public string SourceName { get; init; } = "Event";
    public List<EventCommand> Commands { get; init; } = new();
    public int ProgramCounter { get; set; } = 0;
    public Dictionary<string, string> LocalArgs { get; init; } = new();
    public RuntimeEntity Self { get; init; } = null!;
    public RuntimeEntity? Other { get; init; }
    public Dictionary<string, int> Labels { get; } = new();
    public bool IsLoopFrame { get; init; } = false;
    public int RemainingLoops { get; set; } = -1; // -1 = infinite until BreakLoop

    public void IndexLabels()
    {
        Labels.Clear();
        for (int i = 0; i < Commands.Count; i++)
        {
            if (Commands[i] is LabelCommand lbl && !string.IsNullOrWhiteSpace(lbl.LabelName))
                Labels[lbl.LabelName] = i;
        }
    }
}

public sealed class CoroutineInterpreter
{
    private readonly Stack<ExecutionFrame> _callStack = new();
    private readonly Dictionary<string, JsonScriptAsset> _jsonCache = new(StringComparer.OrdinalIgnoreCase);
    private readonly string _projectRoot;

    public bool IsRunning => _callStack.Count > 0;
    public int StackDepth => _callStack.Count;
    public float WaitTimer { get; private set; }
    public int WaitFrames { get; private set; }

    public CoroutineInterpreter(string projectRoot)
    {
        _projectRoot = Path.GetFullPath(projectRoot);
    }

    public void ClearCache() => _jsonCache.Clear();

    public void Reset()
    {
        _callStack.Clear();
        WaitTimer = 0f;
        WaitFrames = 0;
    }

    public bool StartScript(
        string sourceName,
        List<EventCommand> commands,
        RuntimeEntity self,
        RuntimeEntity? other = null,
        Dictionary<string, string>? args = null)
    {
        Reset();
        return PushFrame(sourceName, commands, self, other, args);
    }

    public bool PushFrame(
        string sourceName,
        List<EventCommand> commands,
        RuntimeEntity self,
        RuntimeEntity? other = null,
        Dictionary<string, string>? args = null,
        bool isLoop = false,
        int repeatCount = -1)
    {
        if (_callStack.Count >= SecurityGuard.MaxCallStackDepth)
        {
            return false;
        }

        var mergedArgs = new Dictionary<string, string>();
        if (_callStack.Count > 0)
        {
            foreach (var kv in _callStack.Peek().LocalArgs)
                mergedArgs[kv.Key] = kv.Value;
        }
        if (args != null)
        {
            foreach (var kv in args)
                mergedArgs[kv.Key] = kv.Value;
        }

        var frame = new ExecutionFrame
        {
            SourceName = sourceName,
            Commands = commands,
            ProgramCounter = 0,
            LocalArgs = mergedArgs,
            Self = self,
            Other = other,
            IsLoopFrame = isLoop,
            RemainingLoops = repeatCount
        };
        frame.IndexLabels();
        _callStack.Push(frame);
        return true;
    }

    public void Update(float dt, RuntimeWorld world)
    {
        if (_callStack.Count == 0) return;

        // Wait gates (Wait command, Dialogue, Choices, InputNumber, ScrollingText, MoveRoute)
        if (world.IsBlockingUiOpen) return;

        if (WaitFrames > 0)
        {
            WaitFrames--;
            return;
        }
        if (WaitTimer > 0f)
        {
            WaitTimer -= dt;
            if (WaitTimer > 0f) return;
            WaitTimer = 0f;
        }

        int stepsThisTick = 0;
        while (_callStack.Count > 0 && stepsThisTick < SecurityGuard.MaxImmediateLoopIterations)
        {
            stepsThisTick++;
            var frame = _callStack.Peek();

            if (frame.ProgramCounter >= frame.Commands.Count)
            {
                if (frame.IsLoopFrame)
                {
                    if (frame.RemainingLoops == -1 || --frame.RemainingLoops > 0)
                    {
                        frame.ProgramCounter = 0;
                        continue;
                    }
                }
                _callStack.Pop();
                continue;
            }

            var cmd = frame.Commands[frame.ProgramCounter++];
            var outcome = ExecuteFrameCommand(cmd, frame, dt, world);

            if (outcome == CommandStepOutcome.YieldFrame)
                return;
        }

        if (stepsThisTick >= SecurityGuard.MaxImmediateLoopIterations)
        {
            world.Log("[Safety] Coroutine step cap reached this frame; yielding to prevent freeze.");
        }
    }

    public string ResolveArgPlaceholders(string input, ExecutionFrame? frame = null)
    {
        var active = frame ?? (_callStack.Count > 0 ? _callStack.Peek() : null);
        if (active == null || string.IsNullOrEmpty(input)) return input;

        string result = input;
        foreach (var kv in active.LocalArgs)
        {
            result = result.Replace($"${kv.Key}", kv.Value, StringComparison.Ordinal);
        }
        return result;
    }

    private enum CommandStepOutcome { Continue, YieldFrame }

    private CommandStepOutcome ExecuteFrameCommand(
        EventCommand cmd,
        ExecutionFrame frame,
        float dt,
        RuntimeWorld world)
    {
        switch (cmd)
        {
            case WaitCommand wait:
                if (wait.Frames > 0) WaitFrames = wait.Frames;
                else WaitTimer = Math.Max(0f, wait.Seconds);
                return CommandStepOutcome.YieldFrame;

            case TintScreenCommand tint when tint.WaitForCompletion && tint.Duration > 0f:
                world.ExecuteImmediateCommand(tint, frame.Self, frame.Other, dt, frame.LocalArgs);
                WaitTimer = Math.Max(0f, tint.Duration);
                return CommandStepOutcome.YieldFrame;

            case ShowTextCommand txt:
                world.OpenTextDialogue(
                    ResolveArgPlaceholders(txt.Speaker, frame),
                    ResolveArgPlaceholders(txt.Text, frame),
                    txt.FaceId,
                    txt.Position,
                    txt.TypewriterSpeed);
                return CommandStepOutcome.YieldFrame;

            case ShowChoicesCommand choices:
                world.OpenChoicePrompt(choices, selectedIdx =>
                {
                    if (selectedIdx >= 0 && selectedIdx < choices.Branches.Count)
                    {
                        var branch = choices.Branches[selectedIdx];
                        if (branch.Commands.Count > 0)
                        {
                            PushFrame($"Choice:{branch.Label}", branch.Commands, frame.Self, frame.Other);
                        }
                    }
                });
                return CommandStepOutcome.YieldFrame;

            case InputNumberCommand inp:
                world.OpenNumberInput(inp.VariableKey, inp.Digits);
                return CommandStepOutcome.YieldFrame;

            case ShowScrollingTextCommand scroll:
                world.OpenScrollingText(ResolveArgPlaceholders(scroll.Text, frame), scroll.ScrollSpeed);
                return CommandStepOutcome.YieldFrame;

            case IfConditionCommand iff:
                bool condPassed = world.EvaluateIfCondition(iff, frame.Self, frame.LocalArgs);
                var branchCmds = condPassed ? iff.ThenCommands : iff.ElseCommands;
                if (branchCmds.Count > 0)
                {
                    if (!PushFrame("IfBranch", branchCmds, frame.Self, frame.Other))
                        world.Log("[Error] MaxCallStackDepth exceeded inside IfCondition.");
                }
                return CommandStepOutcome.Continue;

            case LoopCommand lp:
                if (lp.Commands.Count > 0)
                {
                    int reps = lp.RepeatCount <= 0 ? -1 : lp.RepeatCount;
                    if (!PushFrame("Loop", lp.Commands, frame.Self, frame.Other, isLoop: true, repeatCount: reps))
                        world.Log("[Error] MaxCallStackDepth exceeded inside Loop.");
                }
                return CommandStepOutcome.Continue;

            case BreakLoopCommand:
                while (_callStack.Count > 0)
                {
                    var popped = _callStack.Pop();
                    if (popped.IsLoopFrame) break;
                }
                return CommandStepOutcome.Continue;

            case LabelCommand:
                return CommandStepOutcome.Continue;

            case JumpToLabelCommand jmp:
                if (frame.Labels.TryGetValue(jmp.LabelName, out int targetPc))
                    frame.ProgramCounter = targetPc;
                return CommandStepOutcome.Continue;

            case ExitEventProcessingCommand:
                _callStack.Clear();
                return CommandStepOutcome.YieldFrame;

            case CallCommonEventCommand cce:
                var ce = world.FindCommonEvent(cce.CommonEventId);
                if (ce == null)
                {
                    world.Log($"[CallCommonEvent] Not found: {cce.CommonEventId}");
                    return CommandStepOutcome.Continue;
                }
                if (!PushFrame($"CommonEvent:{ce.Id}", ce.Commands, frame.Self, frame.Other))
                    world.Log($"[Error] MaxCallStackDepth ({SecurityGuard.MaxCallStackDepth}) exceeded calling {ce.Id}");
                return CommandStepOutcome.Continue;

            case CallEntityEventCommand cee:
                var targetEnt = world.Entities.FirstOrDefault(e =>
                    !e.Destroyed &&
                    (e.InstanceId == cee.TargetSelector || e.Tags.Contains(cee.TargetSelector)));
                if (targetEnt != null &&
                    world.Behaviors.TryGetValue(targetEnt.BehaviorId, out var beh))
                {
                    var page = world.ResolveActivePage(targetEnt) ?? beh.Pages.FirstOrDefault();
                    var trig = page?.Triggers.FirstOrDefault(t => t.TriggerType == cee.TriggerType);
                    if (trig != null && trig.Commands.Count > 0)
                    {
                        if (!PushFrame($"Entity:{targetEnt.Name}.{cee.TriggerType}", trig.Commands, targetEnt, frame.Self))
                            world.Log($"[Error] MaxCallStackDepth exceeded calling entity {targetEnt.Name}");
                    }
                }
                return CommandStepOutcome.Continue;

            case CallJsonCommand cj:
                var script = LoadJsonScriptCached(cj.FilePath, world);
                if (script != null && script.Commands.Count > 0)
                {
                    var resolvedArgs = new Dictionary<string, string>(script.Parameters);
                    foreach (var kv in cj.Parameters)
                        resolvedArgs[kv.Key] = ResolveArgPlaceholders(kv.Value, frame);

                    if (!PushFrame($"Json:{cj.FilePath}", script.Commands, frame.Self, frame.Other, resolvedArgs))
                        world.Log($"[Error] MaxCallStackDepth ({SecurityGuard.MaxCallStackDepth}) exceeded calling {cj.FilePath}");
                }
                return CommandStepOutcome.Continue;

            case SetMoveRouteCommand mr:
                world.StartMoveRoute(mr, frame.Self);
                return mr.WaitForCompletion ? CommandStepOutcome.YieldFrame : CommandStepOutcome.Continue;

            case SaveGameCommand sg when sg.Mode.Equals("OpenMenu", StringComparison.OrdinalIgnoreCase):
                world.OpenMenuAtTab("save");
                return CommandStepOutcome.YieldFrame;

            case LoadGameCommand lg when lg.Mode.Equals("OpenMenu", StringComparison.OrdinalIgnoreCase):
                world.OpenMenuAtTab("load");
                return CommandStepOutcome.YieldFrame;

            case OpenCraftingMenuCommand ocm:
                world.OpenCraftingMenu(ocm.StationFilter);
                return CommandStepOutcome.YieldFrame;

            case OpenEnchantMenuCommand:
                world.OpenMenuAtTab("equipment");
                return CommandStepOutcome.YieldFrame;

            default:
                world.ExecuteImmediateCommand(cmd, frame.Self, frame.Other, dt, frame.LocalArgs);
                return CommandStepOutcome.Continue;
        }
    }

    public JsonScriptAsset? LoadJsonScriptCached(string relativePath, RuntimeWorld world)
    {
        if (!SecurityGuard.TryResolveSafePath(_projectRoot, relativePath, out var safeFullPath, ".json"))
        {
            world.Log($"[Security Blocked] Invalid CallJson path outside project root: {relativePath}");
            return null;
        }

        if (_jsonCache.TryGetValue(safeFullPath, out var cached))
            return cached;

        if (!File.Exists(safeFullPath))
        {
            world.Log($"[CallJson] Missing script file: {relativePath}");
            return null;
        }

        var info = new FileInfo(safeFullPath);
        if (info.Length > SecurityGuard.MaxJsonFileBytes)
        {
            world.Log($"[Security Blocked] JSON file exceeds 2 MB limit: {relativePath}");
            return null;
        }

        try
        {
            string json = File.ReadAllText(safeFullPath);
            var parsed = JsonSerializer.Deserialize<JsonScriptAsset>(json, JsonStorage.Options);
            if (parsed == null) return null;

            if (_jsonCache.Count >= SecurityGuard.MaxJsonCacheEntries)
                _jsonCache.Clear();

            _jsonCache[safeFullPath] = parsed;
            return parsed;
        }
        catch (Exception ex)
        {
            world.Log($"[CallJson Error] {relativePath}: {ex.Message}");
            return null;
        }
    }
}
