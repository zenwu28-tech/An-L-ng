using MakerForge2D.Models;
using Raylib_cs;

namespace MakerForge2D.Core;

public sealed class RuntimeAnimationLayerState
{
    public AnimationLayerConfig Config { get; init; } = new();
    public float Elapsed { get; set; }
    public int CurrentFrame { get; set; }
}

public sealed record ActiveWorldHitboxShape(
    HitboxCueConfig Cue,
    bool IsCircle,
    float X,
    float Y,
    float Width,
    float Height,
    float Radius
);

public sealed record ComboTriggerOutcome(
    bool Accepted,
    string Reason,
    ComboChainConfig? Combo,
    ComboStepConfig? Step,
    bool FinishedCombo
);

public sealed class ComboDirectorRuntime
{
    public string? ActiveComboId { get; private set; }
    public int CurrentStepIndex { get; private set; } = -1;
    public float StepElapsed { get; private set; }
    public float FinisherCooldownTimer { get; private set; }
    public string StatusLabel { get; private set; } = string.Empty;

    public void Reset()
    {
        ActiveComboId = null;
        CurrentStepIndex = -1;
        StepElapsed = 0f;
        FinisherCooldownTimer = 0f;
        StatusLabel = string.Empty;
    }

    public void Update(IReadOnlyList<ComboChainConfig> combos, float dt)
    {
        if (FinisherCooldownTimer > 0f)
            FinisherCooldownTimer = MathF.Max(0f, FinisherCooldownTimer - dt);

        if (string.IsNullOrEmpty(ActiveComboId)) return;
        StepElapsed += dt;

        var chain = combos.FirstOrDefault(c => c.Id.Equals(ActiveComboId, StringComparison.OrdinalIgnoreCase));
        if (chain == null || CurrentStepIndex < 0 || CurrentStepIndex >= chain.Steps.Count)
        {
            ActiveComboId = null;
            CurrentStepIndex = -1;
            return;
        }

        var step = chain.Steps[CurrentStepIndex];
        if (chain.AutoResetOnTimeout && StepElapsed > step.InputWindowEnd)
        {
            if (step.IsFinisher)
                FinisherCooldownTimer = MathF.Max(0f, chain.FinisherCooldown);
            ActiveComboId = null;
            CurrentStepIndex = -1;
            StatusLabel = string.Empty;
        }
    }

    public ComboTriggerOutcome TryTrigger(IReadOnlyList<ComboChainConfig> combos, string triggerInput, string? requestedSkillId = null)
    {
        if (FinisherCooldownTimer > 0f)
            return new ComboTriggerOutcome(false, $"Finisher cooldown ({FinisherCooldownTimer:0.00}s)", null, null, false);

        if (string.IsNullOrEmpty(ActiveComboId))
        {
            var chain = combos.FirstOrDefault(c => c.Steps.Count > 0 && c.TriggerInput.Equals(triggerInput, StringComparison.OrdinalIgnoreCase))
                        ?? (string.IsNullOrEmpty(requestedSkillId)
                            ? null
                            : combos.FirstOrDefault(c => c.Steps.Count > 0 && c.Steps[0].SkillId == requestedSkillId));

            if (chain == null || chain.Steps.Count == 0)
                return new ComboTriggerOutcome(false, "No matching combo chain", null, null, false);

            var first = chain.Steps[0];
            bool finishedNow = first.IsFinisher || chain.Steps.Count == 1;
            if (finishedNow)
            {
                ActiveComboId = null;
                CurrentStepIndex = -1;
                FinisherCooldownTimer = MathF.Max(0f, chain.FinisherCooldown);
                StatusLabel = $"{chain.Name} · Finisher Complete!";
            }
            else
            {
                ActiveComboId = chain.Id;
                CurrentStepIndex = 0;
                StepElapsed = 0f;
                StatusLabel = $"{chain.Name} · Step 1/{chain.Steps.Count}";
            }

            return new ComboTriggerOutcome(true, "Started", chain, first, finishedNow);
        }

        var activeChain = combos.FirstOrDefault(c => c.Id.Equals(ActiveComboId, StringComparison.OrdinalIgnoreCase));
        if (activeChain == null || CurrentStepIndex < 0 || CurrentStepIndex >= activeChain.Steps.Count)
        {
            ActiveComboId = null;
            CurrentStepIndex = -1;
            return new ComboTriggerOutcome(false, "Combo unavailable", null, null, false);
        }

        var curStep = activeChain.Steps[CurrentStepIndex];
        if (StepElapsed < curStep.InputWindowStart)
            return new ComboTriggerOutcome(false, "Input too early", activeChain, null, false);

        if (StepElapsed > curStep.InputWindowEnd)
        {
            ActiveComboId = null;
            CurrentStepIndex = -1;
            StatusLabel = string.Empty;
            return new ComboTriggerOutcome(false, "Combo input window expired", activeChain, null, false);
        }

        int nextIdx = CurrentStepIndex + 1;
        if (nextIdx >= activeChain.Steps.Count || curStep.IsFinisher)
        {
            ActiveComboId = null;
            CurrentStepIndex = -1;
            FinisherCooldownTimer = MathF.Max(0f, activeChain.FinisherCooldown);
            return new ComboTriggerOutcome(false, "Combo already finished", activeChain, null, false);
        }

        var nextStep = activeChain.Steps[nextIdx];
        if (!string.IsNullOrEmpty(requestedSkillId))
        {
            var match = activeChain.Steps.Skip(nextIdx).FirstOrDefault(s => s.SkillId == requestedSkillId);
            if (match == null)
                return new ComboTriggerOutcome(false, $"Skill '{requestedSkillId}' not in remaining steps", activeChain, null, false);
            nextStep = match;
            nextIdx = activeChain.Steps.IndexOf(match);
        }

        if (curStep.AllowedNextSkillIds.Count > 0 && !curStep.AllowedNextSkillIds.Contains(nextStep.SkillId))
            return new ComboTriggerOutcome(false, $"Skill '{nextStep.SkillId}' blocked after step {CurrentStepIndex + 1}", activeChain, null, false);

        bool finished = nextStep.IsFinisher || nextIdx >= activeChain.Steps.Count - 1;
        if (finished)
        {
            ActiveComboId = null;
            CurrentStepIndex = -1;
            FinisherCooldownTimer = MathF.Max(0f, activeChain.FinisherCooldown);
            StatusLabel = $"{activeChain.Name} · FINISHER!";
        }
        else
        {
            CurrentStepIndex = nextIdx;
            StepElapsed = 0f;
            StatusLabel = $"{activeChain.Name} · Step {nextIdx + 1}/{activeChain.Steps.Count}";
        }

        return new ComboTriggerOutcome(true, "Advanced", activeChain, nextStep, finished);
    }
}

public sealed class MotionInputTracker
{
    private readonly List<(string Dir, float Time)> _dirs = new();
    private readonly List<(string Button, float Time)> _buttons = new();
    private string _lastDir = "5";
    private readonly float _windowSeconds;

    public MotionInputTracker(float windowSeconds = 0.45f)
    {
        _windowSeconds = MathF.Max(0.2f, windowSeconds);
    }

    public static string ToRelativeNumpad(float rawX, float rawY, int facingSign)
    {
        float forward = rawX * (facingSign >= 0 ? 1f : -1f);
        if (rawY > 0.1f)
        {
            if (forward < -0.1f) return "1";
            if (forward > 0.1f) return "3";
            return "2";
        }
        if (rawY < -0.1f)
        {
            if (forward < -0.1f) return "7";
            if (forward > 0.1f) return "9";
            return "8";
        }
        if (forward < -0.1f) return "4";
        if (forward > 0.1f) return "6";
        return "5";
    }

    public string RecordDirection(float rawX, float rawY, int facingSign, float nowSeconds)
    {
        string dir = ToRelativeNumpad(rawX, rawY, facingSign);
        if (dir != _lastDir)
        {
            _dirs.Add((dir, nowSeconds));
            _lastDir = dir;
        }
        Prune(nowSeconds);
        return dir;
    }

    public void RecordButton(string button, float nowSeconds)
    {
        string norm = (button ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrEmpty(norm)) return;
        _buttons.Add((norm, nowSeconds));
        Prune(nowSeconds);
    }

    private void Prune(float nowSeconds)
    {
        float cutoff = nowSeconds - MathF.Max(0.25f, _windowSeconds * 1.5f);
        if (_dirs.Count > 24)
            _dirs.RemoveRange(0, _dirs.Count - 24);
        _dirs.RemoveAll(d => d.Time < cutoff);
        _buttons.RemoveAll(b => b.Time < cutoff);
    }

    public string GetRecentSequenceString(int limit = 8)
    {
        var nonNeutral = _dirs.Where(d => d.Dir != "5").Select(d => d.Dir).ToList();
        if (nonNeutral.Count > limit)
            nonNeutral = nonNeutral.Skip(nonNeutral.Count - limit).ToList();
        return string.Concat(nonNeutral);
    }

    public bool MatchesCommand(string pattern, float nowSeconds)
    {
        string trimmed = (pattern ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrEmpty(trimmed)) return false;

        var parts = trimmed.Split('+');
        string dirSequence = new(parts[0].Where(c => c is >= '1' and <= '9').ToArray());
        string requiredButton = parts.Length > 1 ? parts[1].Trim() : string.Empty;

        if (!string.IsNullOrEmpty(requiredButton))
        {
            bool hasBtn = _buttons.Any(b => b.Button == requiredButton && (nowSeconds - b.Time) <= 0.16f);
            if (!hasBtn) return false;
        }

        if (string.IsNullOrEmpty(dirSequence))
            return !string.IsNullOrEmpty(requiredButton);

        float cutoff = nowSeconds - _windowSeconds;
        var recentDirs = _dirs.Where(d => d.Time >= cutoff && d.Dir != "5").ToList();
        if (recentDirs.Count < dirSequence.Length) return false;

        int seqIdx = 0;
        foreach (var sample in recentDirs)
        {
            if (sample.Dir == dirSequence[seqIdx].ToString())
            {
                seqIdx++;
                if (seqIdx == dirSequence.Length) return true;
            }
        }
        return false;
    }

    public void ConsumeButton(string button)
    {
        string norm = (button ?? string.Empty).Trim().ToUpperInvariant();
        _buttons.RemoveAll(b => b.Button == norm);
    }

    public void Reset()
    {
        _dirs.Clear();
        _buttons.Clear();
        _lastDir = "5";
    }
}

public static class CombatSystem
{
    public const int MaxAnimationLayers = 8;

    public static string? ClassifyEntityCategory(RuntimeEntity entity)
    {
        if (entity.Tags.Contains("projectile") || entity.Tags.Contains("player_projectile"))
            return null;
        if (entity.Tags.Contains("player"))
            return "Player";
        if (entity.Tags.Contains("enemy") || entity.Tags.Contains("hazard"))
            return "Enemy";
        return "Object";
    }

    public static List<RuntimeEntity> SelectTargets(
        RuntimeEntity? actor,
        IEnumerable<RuntimeEntity> candidates,
        TargetFilterConfig? filter,
        float? originX = null,
        float? originY = null)
    {
        var f = filter ?? new TargetFilterConfig();
        var cats = f.Categories.Count > 0 ? f.Categories : new List<string> { "Enemy" };
        int maxTargets = Math.Clamp(f.MaxTargets <= 0 ? 8 : f.MaxTargets, 1, 32);

        float ox = originX ?? (actor != null ? actor.X + actor.Physics.Width * 0.5f : 0f);
        float oy = originY ?? (actor != null ? actor.Y + actor.Physics.Height * 0.5f : 0f);

        var matched = new List<(RuntimeEntity Entity, float DistSq)>();
        foreach (var cand in candidates)
        {
            if (cand.Destroyed || cand == actor) continue;

            if (f.SelectionMode.Equals("ByEntityId", StringComparison.OrdinalIgnoreCase))
            {
                if (string.IsNullOrWhiteSpace(f.TargetEntityId) ||
                    !cand.InstanceId.Equals(f.TargetEntityId.Trim(), StringComparison.OrdinalIgnoreCase))
                    continue;
            }

            var cat = ClassifyEntityCategory(cand);
            if (cat == null || !cats.Any(c => c.Equals(cat, StringComparison.OrdinalIgnoreCase)))
                continue;

            float cx = cand.X + cand.Physics.OffsetX + cand.Physics.Width * 0.5f;
            float cy = cand.Y + cand.Physics.OffsetY + cand.Physics.Height * 0.5f;
            float dx = cx - ox;
            float dy = cy - oy;
            float distSq = dx * dx + dy * dy;

            if (f.RangePx.HasValue && f.RangePx.Value > 0f && distSq > f.RangePx.Value * f.RangePx.Value)
                continue;

            matched.Add((cand, distSq));
        }

        matched.Sort((a, b) => a.DistSq.CompareTo(b.DistSq));
        return matched.Take(maxTargets).Select(m => m.Entity).ToList();
    }

    public static ActiveWorldHitboxShape ComputeWorldHitboxShape(
        HitboxCueConfig cue,
        RuntimeEntity actor,
        AnimationClipMeta clip,
        float dirX,
        float dirY)
    {
        float fw = MathF.Max(16f, clip.FrameWidth);
        float fh = MathF.Max(16f, clip.FrameHeight);
        float sx = actor.Physics.Width / fw;
        float sy = actor.Physics.Height / fh;
        float acx = actor.X + actor.Physics.Width * 0.5f;
        float acy = actor.Y + actor.Physics.Height * 0.5f;

        if (cue.Shape.Equals("Circle", StringComparison.OrdinalIgnoreCase))
        {
            float r = MathF.Max(8f, (cue.Radius > 0f ? cue.Radius : 20f) * MathF.Max(sx, sy));
            float reach = MathF.Max(10f, MathF.Abs(cue.X) * sx);
            float len = MathF.Sqrt(dirX * dirX + dirY * dirY);
            if (len < 0.001f) len = 1f;
            float cx = acx + (dirX / len) * reach;
            float cy = acy + (dirY / len) * reach + (cue.Y - fh * 0.5f) * sy * 0.5f;
            return new ActiveWorldHitboxShape(cue, true, cx, cy, r * 2f, r * 2f, r);
        }

        float w = MathF.Max(12f, cue.Width * sx);
        float h = MathF.Max(12f, cue.Height * sy);
        if (MathF.Abs(dirX) >= MathF.Abs(dirY))
        {
            float sign = dirX >= 0f ? 1f : -1f;
            float reach = MathF.Max(8f, MathF.Abs(cue.X) * sx);
            float wx = sign >= 0f ? acx + reach - w * 0.25f : acx - reach - w * 0.75f;
            float wy = acy + (cue.Y - fh * 0.5f) * sy;
            return new ActiveWorldHitboxShape(cue, false, wx, wy, w, h, 0f);
        }
        else
        {
            float sign = dirY >= 0f ? 1f : -1f;
            float reach = MathF.Max(8f, MathF.Abs(cue.X) * sy);
            float wx = acx - w * 0.5f;
            float wy = sign >= 0f ? acy + reach - h * 0.25f : acy - reach - h * 0.75f;
            return new ActiveWorldHitboxShape(cue, false, wx, wy, w, h, 0f);
        }
    }

    public static bool IsWithinZLane(RuntimeEntity attacker, RuntimeEntity target, float tolerance)
    {
        float ay = attacker.Y + attacker.Physics.Height;
        float ty = target.Y + target.Physics.Height;
        return MathF.Abs(ay - ty) <= MathF.Max(4f, tolerance);
    }

    public static bool OverlapsShape(ActiveWorldHitboxShape shape, RuntimeEntity target)
    {
        float tx = target.X + target.Physics.OffsetX;
        float ty = target.Y + target.Physics.OffsetY;
        float tw = target.Physics.Width;
        float th = target.Physics.Height;

        if (shape.IsCircle)
        {
            float closestX = Math.Clamp(shape.X, tx, tx + tw);
            float closestY = Math.Clamp(shape.Y, ty, ty + th);
            float dx = shape.X - closestX;
            float dy = shape.Y - closestY;
            return dx * dx + dy * dy <= shape.Radius * shape.Radius;
        }

        return shape.X < tx + tw && shape.X + shape.Width > tx &&
               shape.Y < ty + th && shape.Y + shape.Height > ty;
    }

    public static List<RuntimeAnimationLayerState> CreateLayerStates(AnimationClipMeta clip)
    {
        return clip.Layers
            .Where(l => l.Enabled)
            .Take(MaxAnimationLayers)
            .Select(l => new RuntimeAnimationLayerState
            {
                Config = l,
                Elapsed = 0f,
                CurrentFrame = clip.StartFrame
            })
            .ToList();
    }

    public static void StepLayerStates(
        List<RuntimeAnimationLayerState> layers,
        float mainElapsed,
        float mainDuration,
        AnimationClipMeta mainClip,
        IReadOnlyList<AnimationClipMeta>? allClips,
        float dt)
    {
        foreach (var layer in layers)
        {
            var clip = (!string.IsNullOrWhiteSpace(layer.Config.ClipId)
                ? allClips?.FirstOrDefault(c => c.ClipId.Equals(layer.Config.ClipId, StringComparison.OrdinalIgnoreCase))
                : null) ?? mainClip;

            int start = Math.Max(0, clip.StartFrame);
            int end = Math.Max(start, clip.EndFrame);
            int total = Math.Max(1, end - start + 1);
            float fps = MathF.Max(1f, clip.Fps);
            float duration = total / fps;
            float speed = Math.Clamp(layer.Config.PlaybackSpeed, 0.1f, 4f);

            if (layer.Config.SyncWithMain)
            {
                float norm = mainDuration > 0f ? mainElapsed / mainDuration : 0f;
                layer.Elapsed = norm * duration * speed;
            }
            else
            {
                layer.Elapsed += dt * speed;
            }

            int rawFrame = (int)MathF.Floor(layer.Elapsed * fps);
            int offset = (clip.Loop || !layer.Config.SyncWithMain)
                ? ((rawFrame % total) + total) % total
                : Math.Clamp(rawFrame, 0, total - 1);

            layer.CurrentFrame = start + offset;
        }
    }
}
