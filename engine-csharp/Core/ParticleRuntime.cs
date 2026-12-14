using System.Numerics;
using MakerForge2D.Models;
using Raylib_cs;

namespace MakerForge2D.Core;

public sealed class ParticleRuntime
{
    private sealed class LiveParticle
    {
        public float X;
        public float Y;
        public float Vx;
        public float Vy;
        public float Age;
        public float Life;
        public float SizeStart;
        public float SizeEnd;
        public float AlphaStart;
        public float AlphaEnd;
        public float Rotation;
        public float RotSpeed;
        public float Drag;
        public float GravityX;
        public float GravityY;
        public float Turbulence;
        public string Shape = "circle";
        public string BlendMode = "lighter";
        public Color ColorStart;
        public Color ColorMid;
        public Color ColorEnd;
        public bool ScreenSpace;
        public bool EmitLight;
        public Color LightColor;
        public float LightRadius;
        public float LightIntensity;
    }

    private sealed class ActiveEmitter
    {
        public ParticlePresetConfig Preset = null!;
        public float OriginX;
        public float OriginY;
        public float Remaining;
        public float Accumulator;
        public bool ScreenSpace;
    }

    private readonly List<LiveParticle> _particles = new();
    private readonly List<ActiveEmitter> _emitters = new();
    private readonly Random _rng = new();

    private float _weatherAccumulator;
    private float _weatherTimer;
    private float _stormLightningTimer = 3.2f;
    private float _shakeRemaining;
    private float _shakeDuration;
    private float _shakePower;
    private float _shakeSpeed;
    private float _shakeElapsed;

    private Color _tintColor = Color.Black;
    private float _tintAlpha;
    private float _tintRemaining;
    private float _tintDuration;
    private string _tintPreset = "Custom";
    private string _tintBlendMode = "normal";
    private string _tintMode = "none"; // none | transient | persistent
    private Color _tintStartColor = Color.Black;
    private Color _tintTargetColor = Color.Black;
    private float _tintStartAlpha;
    private float _tintTargetAlpha;
    private float _tintTransitionElapsed;
    private float _tintTransitionDuration;
    private float _tintClock;

    private Color _flashColor = Color.White;
    private float _flashAlpha;
    private float _flashRemaining;
    private float _flashDuration;

    private string _transferStyle = "none";
    private Color _transferColor = Color.Black;
    private float _transferRemaining;
    private float _transferDuration;

    public int ActiveParticleCount => _particles.Count;

    public void Clear()
    {
        _particles.Clear();
        _emitters.Clear();
        _weatherAccumulator = 0f;
        _weatherTimer = 0f;
        _stormLightningTimer = 3.2f;
        _shakeRemaining = 0f;
        _tintColor = Color.Black;
        _tintAlpha = 0f;
        _tintRemaining = 0f;
        _tintMode = "none";
        _tintPreset = "Custom";
        _tintBlendMode = "normal";
        _tintTargetAlpha = 0f;
        _tintTransitionElapsed = 0f;
        _tintTransitionDuration = 0f;
        _flashRemaining = 0f;
        _transferRemaining = 0f;
        _transferStyle = "none";
    }

    public void TriggerPreset(
        ParticlePresetConfig preset,
        float originX,
        float originY,
        float viewW,
        float viewH,
        bool? forceScreenSpace = null)
    {
        bool screenSpace = forceScreenSpace ?? (preset.EmitterMode == "area_fullscreen");
        int count = Math.Max(0, preset.BurstCount);
        for (int i = 0; i < count; i++)
        {
            SpawnParticle(preset, originX, originY, viewW, viewH, screenSpace, spawnAnywhere: false);
        }

        if ((preset.Loop || preset.Duration > 0f) && preset.EmissionRate > 0f && preset.Category != "weather")
        {
            _emitters.Add(new ActiveEmitter
            {
                Preset = preset,
                OriginX = originX,
                OriginY = originY,
                Remaining = preset.Loop ? 9999f : Math.Max(0.05f, preset.Duration),
                ScreenSpace = screenSpace
            });
        }

        if (preset.ScreenShake.Enabled)
        {
            TriggerShake(preset.ScreenShake.Power, preset.ScreenShake.Speed, preset.ScreenShake.Duration);
        }
        if (preset.ScreenTint.Enabled)
        {
            TriggerTint(preset.ScreenTint.Color, preset.ScreenTint.Intensity, preset.ScreenTint.Duration);
        }
        if (preset.ScreenFlash.Enabled)
        {
            TriggerFlash(preset.ScreenFlash.Color, preset.ScreenFlash.Intensity, preset.ScreenFlash.Duration);
        }
        if (!string.IsNullOrEmpty(preset.TransferEffect.Style) && preset.TransferEffect.Style != "none")
        {
            TriggerTransfer(preset.TransferEffect.Style, preset.TransferEffect.Color, preset.TransferEffect.Duration);
        }
    }

    public void PrewarmWeather(ParticlePresetConfig preset, float viewW, float viewH)
    {
        if (preset.EmitterMode != "area_fullscreen" && preset.Category != "weather")
            return;

        int prewarmCount = Math.Clamp((int)(preset.EmissionRate * 0.9f), 12, Math.Max(16, preset.MaxParticles));
        for (int i = 0; i < prewarmCount; i++)
        {
            SpawnParticle(preset, viewW * 0.5f, viewH * 0.5f, viewW, viewH, screenSpace: true, spawnAnywhere: true);
        }
    }

    public void TriggerShake(float power, float speed, float duration)
    {
        _shakePower = MathF.Max(_shakePower, power);
        _shakeSpeed = MathF.Max(1f, speed);
        _shakeDuration = MathF.Max(0.05f, duration);
        _shakeRemaining = MathF.Max(_shakeRemaining, _shakeDuration);
    }

    public void TriggerTint(
        string hex,
        float intensity,
        float duration,
        bool hold = false,
        string? preset = null,
        string? blendMode = null)
    {
        string resolvedPreset = string.IsNullOrWhiteSpace(preset) ? "Custom" : preset;
        string resolvedBlend = string.IsNullOrWhiteSpace(blendMode) ? "normal" : blendMode;
        float clampedTarget = resolvedPreset.Equals("Clear", StringComparison.OrdinalIgnoreCase)
            ? 0f
            : Math.Clamp(intensity, 0f, 0.95f);
        Color targetCol = ParseHex(hex, Color.Black);

        if (hold)
        {
            _tintStartColor = _tintColor;
            _tintTargetColor = targetCol;
            _tintStartAlpha = _tintAlpha;
            _tintTargetAlpha = clampedTarget;
            _tintTransitionElapsed = 0f;
            _tintTransitionDuration = MathF.Max(0f, duration);
            _tintMode = "persistent";
            if (clampedTarget > 0.001f || !resolvedPreset.Equals("Clear", StringComparison.OrdinalIgnoreCase))
            {
                _tintPreset = resolvedPreset;
                _tintBlendMode = resolvedBlend;
            }
            if (_tintTransitionDuration <= 0.02f)
            {
                _tintColor = targetCol;
                _tintAlpha = clampedTarget;
                if (clampedTarget <= 0.001f)
                {
                    _tintMode = "none";
                    _tintPreset = "Custom";
                }
            }
            _tintRemaining = 0f;
            return;
        }

        _tintColor = targetCol;
        _tintPreset = resolvedPreset;
        _tintBlendMode = resolvedBlend;
        _tintAlpha = clampedTarget;
        _tintDuration = MathF.Max(0.1f, duration);
        _tintRemaining = _tintDuration;
        _tintMode = "transient";
    }

    public void TriggerFlash(string hex, float intensity, float duration)
    {
        _flashColor = ParseHex(hex, Color.White);
        _flashAlpha = Math.Clamp(intensity, 0f, 1f);
        _flashDuration = MathF.Max(0.05f, duration);
        _flashRemaining = _flashDuration;
    }

    public void TriggerTransfer(string style, string hex, float duration)
    {
        _transferStyle = style;
        _transferColor = ParseHex(hex, Color.Black);
        _transferDuration = MathF.Max(0.15f, duration);
        _transferRemaining = _transferDuration;
    }

    public Vector2 GetShakeOffset()
    {
        if (_shakeRemaining <= 0f || _shakeDuration <= 0f)
            return Vector2.Zero;

        float decay = Math.Clamp(_shakeRemaining / _shakeDuration, 0f, 1f);
        float amp = _shakePower * decay;
        float ox = MathF.Sin(_shakeElapsed * _shakeSpeed * 1.7f) * amp;
        float oy = MathF.Cos(_shakeElapsed * _shakeSpeed * 2.3f) * amp;
        return new Vector2(ox, oy);
    }

    public void Update(float dt, float viewW, float viewH, ParticlePresetConfig? activeWeather, float weatherIntensity = 1f)
    {
        _tintClock += dt;
        if (_shakeRemaining > 0f)
        {
            _shakeElapsed += dt;
            _shakeRemaining = MathF.Max(0f, _shakeRemaining - dt);
            if (_shakeRemaining <= 0f) _shakePower = 0f;
        }
        if (_tintMode == "persistent")
        {
            if (_tintTransitionElapsed < _tintTransitionDuration && _tintTransitionDuration > 0.01f)
            {
                _tintTransitionElapsed = MathF.Min(_tintTransitionDuration, _tintTransitionElapsed + dt);
                float k = Math.Clamp(_tintTransitionElapsed / _tintTransitionDuration, 0f, 1f);
                _tintColor = new Color(
                    (byte)Math.Clamp((int)MathF.Round(_tintStartColor.R + (_tintTargetColor.R - _tintStartColor.R) * k), 0, 255),
                    (byte)Math.Clamp((int)MathF.Round(_tintStartColor.G + (_tintTargetColor.G - _tintStartColor.G) * k), 0, 255),
                    (byte)Math.Clamp((int)MathF.Round(_tintStartColor.B + (_tintTargetColor.B - _tintStartColor.B) * k), 0, 255),
                    (byte)255);
                _tintAlpha = _tintStartAlpha + (_tintTargetAlpha - _tintStartAlpha) * k;
                if (k >= 1f && _tintTargetAlpha <= 0.001f)
                {
                    _tintMode = "none";
                    _tintPreset = "Custom";
                }
            }
            else
            {
                _tintAlpha = _tintTargetAlpha;
                if (_tintTargetAlpha <= 0.001f)
                {
                    _tintMode = "none";
                    _tintPreset = "Custom";
                }
            }
        }
        else if (_tintRemaining > 0f)
        {
            _tintRemaining = MathF.Max(0f, _tintRemaining - dt);
            if (_tintRemaining <= 0f)
            {
                _tintAlpha = 0f;
                _tintMode = "none";
            }
        }
        if (_flashRemaining > 0f) _flashRemaining = MathF.Max(0f, _flashRemaining - dt);
        if (_transferRemaining > 0f) _transferRemaining = MathF.Max(0f, _transferRemaining - dt);

        for (int i = _emitters.Count - 1; i >= 0; i--)
        {
            var em = _emitters[i];
            em.Remaining -= dt;
            em.Accumulator += dt * em.Preset.EmissionRate;
            int toSpawn = (int)em.Accumulator;
            if (toSpawn > 0) em.Accumulator -= toSpawn;
            for (int k = 0; k < toSpawn; k++)
            {
                if (_particles.Count < Math.Max(40, em.Preset.MaxParticles * 3))
                    SpawnParticle(em.Preset, em.OriginX, em.OriginY, viewW, viewH, em.ScreenSpace, false);
            }
            if (em.Remaining <= 0f) _emitters.RemoveAt(i);
        }

        float intensityMult = Math.Clamp(weatherIntensity <= 0f ? 1f : weatherIntensity, 0.1f, 3f);
        if (activeWeather != null)
        {
            float rate = MathF.Max(1f, activeWeather.EmissionRate * intensityMult);
            _weatherAccumulator += dt * rate;
            int wCount = (int)_weatherAccumulator;
            if (wCount > 0) _weatherAccumulator -= wCount;
            int maxWeatherCap = Math.Max(40, activeWeather.MaxParticles);
            for (int k = 0; k < wCount; k++)
            {
                if (_particles.Count < maxWeatherCap * 2)
                    SpawnParticle(activeWeather, viewW * 0.5f, viewH * 0.5f, viewW, viewH, screenSpace: true, spawnAnywhere: false);
            }
            if (activeWeather.ScreenTint.Enabled && _tintMode != "persistent" && _tintRemaining <= 0.05f)
            {
                _tintColor = ParseHex(activeWeather.ScreenTint.Color, Color.Black);
                _tintAlpha = Math.Clamp(activeWeather.ScreenTint.Intensity, 0f, 0.95f);
                _tintPreset = "Custom";
                _tintBlendMode = "normal";
            }
            if (activeWeather.Id.Equals("fx_weather_storm", StringComparison.OrdinalIgnoreCase))
            {
                _stormLightningTimer -= dt;
                if (_stormLightningTimer <= 0f)
                {
                    _stormLightningTimer = 3.2f + (float)_rng.NextDouble() * 3.0f;
                    TriggerFlash("#e0f2fe", 0.5f, 0.24f);
                }
            }
            _weatherTimer += dt;
        }
        else
        {
            _weatherAccumulator = 0f;
            if (_weatherTimer > 0f && _tintMode != "persistent" && _tintRemaining <= 0f)
            {
                _tintAlpha = MathF.Max(0f, _tintAlpha - dt * 1.5f);
            }
            _weatherTimer = 0f;
        }

        for (int i = _particles.Count - 1; i >= 0; i--)
        {
            var p = _particles[i];
            p.Age += dt;
            if (p.Age >= p.Life)
            {
                _particles.RemoveAt(i);
                continue;
            }

            if (p.Turbulence > 0f)
            {
                p.Vx += ((float)_rng.NextDouble() * 2f - 1f) * p.Turbulence * dt * 6f;
                p.Vy += ((float)_rng.NextDouble() * 2f - 1f) * p.Turbulence * dt * 6f;
            }

            p.Vx += p.GravityX * dt;
            p.Vy += p.GravityY * dt;

            if (p.Drag > 0f)
            {
                float damp = MathF.Exp(-p.Drag * dt);
                p.Vx *= damp;
                p.Vy *= damp;
            }

            p.X += p.Vx * dt;
            p.Y += p.Vy * dt;
            p.Rotation += p.RotSpeed * dt;
        }
    }

    public void RenderWorldParticles(float offsetX = 0f, float offsetY = 0f)
    {
        RenderGroup(screenSpace: false, offsetX, offsetY);
    }

    public void RenderScreenParticles(float offsetX = 0f, float offsetY = 0f)
    {
        RenderGroup(screenSpace: true, offsetX, offsetY);
    }

    public void CollectWorldPointLights(
        List<(float x, float y, Color color, float radius, float intensity)> outList,
        int maxLights = 48)
    {
        outList.Clear();
        for (int i = 0; i < _particles.Count && outList.Count < maxLights; i++)
        {
            var p = _particles[i];
            if (p.ScreenSpace || !p.EmitLight) continue;
            float t = Math.Clamp(p.Age / MathF.Max(0.01f, p.Life), 0f, 1f);
            float fade = 1f - t * 0.7f;
            outList.Add((p.X, p.Y, p.LightColor, p.LightRadius * (0.65f + 0.35f * fade), p.LightIntensity * fade));
        }
    }

    private void RenderGroup(bool screenSpace, float offsetX, float offsetY)
    {
        bool additiveActive = false;
        foreach (var p in _particles)
        {
            if (p.ScreenSpace != screenSpace) continue;

            bool wantsAdditive = string.Equals(p.BlendMode, "lighter", StringComparison.OrdinalIgnoreCase);
            if (wantsAdditive && !additiveActive)
            {
                Raylib.BeginBlendMode(BlendMode.Additive);
                additiveActive = true;
            }
            else if (!wantsAdditive && additiveActive)
            {
                Raylib.EndBlendMode();
                additiveActive = false;
            }

            float t = Math.Clamp(p.Age / MathF.Max(0.01f, p.Life), 0f, 1f);
            float size = p.SizeStart + (p.SizeEnd - p.SizeStart) * t;
            float alpha = Math.Clamp(p.AlphaStart + (p.AlphaEnd - p.AlphaStart) * t, 0f, 1f);
            Color col = EvaluateColorRamp(p.ColorStart, p.ColorMid, p.ColorEnd, t, alpha);

            float px = p.X + offsetX;
            float py = p.Y + offsetY;
            DrawParticleShape(p.Shape, px, py, size, p.Rotation, p.Vx, p.Vy, col);
        }

        if (additiveActive)
            Raylib.EndBlendMode();
    }

    public void RenderScreenOverlays(float originX, float originY, float viewW, float viewH)
    {
        float activeTintAlpha = _tintMode == "persistent"
            ? _tintAlpha
            : (_tintRemaining > 0f && _tintDuration > 0f
                ? _tintAlpha * Math.Clamp(_tintRemaining / _tintDuration, 0f, 1f)
                : (_weatherTimer > 0f ? _tintAlpha : 0f));

        if (activeTintAlpha > 0.01f)
        {
            int ox = (int)originX;
            int oy = (int)originY;
            int vw = (int)viewW;
            int vh = (int)viewH;
            float alpha = Math.Clamp(activeTintAlpha, 0f, 0.95f);

            if (_tintPreset.Equals("Shine", StringComparison.OrdinalIgnoreCase))
            {
                float pulse = 0.92f + MathF.Sin(_tintClock * 1.4f) * 0.08f;
                Raylib.BeginBlendMode(BlendMode.Additive);
                byte glowA = (byte)Math.Clamp((int)(alpha * 115f * pulse), 0, 220);
                Raylib.DrawCircleGradient(
                    ox + (int)(viewW * 0.85f),
                    oy + (int)(viewH * 0.1f),
                    MathF.Max(viewW, viewH) * 0.85f,
                    new Color((byte)254, (byte)249, (byte)195, glowA),
                    new Color((byte)251, (byte)146, (byte)60, (byte)0));
                byte beamA = (byte)Math.Clamp((int)(alpha * 55f * pulse), 0, 140);
                for (int i = 0; i < 3; i++)
                {
                    float bx = originX + viewW * (0.48f + i * 0.2f);
                    float bw = viewW * (0.12f + (i % 2) * 0.06f);
                    Raylib.DrawTriangle(
                        new Vector2(bx, originY),
                        new Vector2(bx - viewW * 0.36f, originY + viewH),
                        new Vector2(bx + bw, originY),
                        new Color((byte)254, (byte)240, (byte)138, beamA));
                }
                Raylib.EndBlendMode();
            }
            else if (_tintPreset.Equals("Night", StringComparison.OrdinalIgnoreCase))
            {
                byte a = (byte)Math.Clamp((int)(alpha * 255f), 0, 245);
                Raylib.DrawRectangle(ox, oy, vw, vh, new Color(_tintColor.R, _tintColor.G, _tintColor.B, a));
                byte moonA = (byte)Math.Clamp((int)(alpha * 38f), 0, 90);
                Raylib.DrawCircleGradient(
                    ox + (int)(viewW * 0.25f),
                    oy + (int)(viewH * 0.18f),
                    MathF.Max(viewW, viewH) * 0.48f,
                    new Color((byte)147, (byte)197, (byte)253, moonA),
                    new Color((byte)11, (byte)21, (byte)54, (byte)0));
            }
            else if (_tintPreset.Equals("Sunset", StringComparison.OrdinalIgnoreCase))
            {
                byte topA = (byte)Math.Clamp((int)(alpha * 195f), 0, 230);
                byte botA = (byte)Math.Clamp((int)(alpha * 235f), 0, 240);
                Raylib.DrawRectangleGradientV(
                    ox, oy, vw, vh,
                    new Color((byte)88, (byte)28, (byte)135, topA),
                    new Color((byte)249, (byte)115, (byte)22, botA));
                Raylib.BeginBlendMode(BlendMode.Additive);
                byte glowA = (byte)Math.Clamp((int)(alpha * 110f), 0, 180);
                Raylib.DrawCircleGradient(
                    ox + (int)(viewW * 0.5f),
                    oy + (int)(viewH * 0.95f),
                    MathF.Max(viewW, viewH) * 0.65f,
                    new Color((byte)253, (byte)186, (byte)116, glowA),
                    new Color((byte)234, (byte)88, (byte)12, (byte)0));
                Raylib.EndBlendMode();
            }
            else
            {
                bool addBlend = _tintBlendMode.Equals("screen", StringComparison.OrdinalIgnoreCase) ||
                                _tintBlendMode.Equals("lighter", StringComparison.OrdinalIgnoreCase);
                if (addBlend) Raylib.BeginBlendMode(BlendMode.Additive);
                byte a = (byte)Math.Clamp((int)(alpha * 255f), 0, 255);
                Raylib.DrawRectangle(ox, oy, vw, vh, new Color(_tintColor.R, _tintColor.G, _tintColor.B, a));
                if (addBlend) Raylib.EndBlendMode();
            }
        }

        if (_flashRemaining > 0f && _flashDuration > 0f)
        {
            float factor = Math.Clamp(_flashRemaining / _flashDuration, 0f, 1f);
            byte a = (byte)Math.Clamp((int)(_flashAlpha * factor * 255f), 0, 255);
            Raylib.DrawRectangle((int)originX, (int)originY, (int)viewW, (int)viewH, new Color(_flashColor.R, _flashColor.G, _flashColor.B, a));
        }

        if (_transferRemaining > 0f && _transferDuration > 0f && _transferStyle != "none")
        {
            float progress = 1f - Math.Clamp(_transferRemaining / _transferDuration, 0f, 1f);
            float fade = 1f - progress;
            switch (_transferStyle)
            {
                case "fade_black":
                {
                    byte a = (byte)Math.Clamp((int)(fade * 255f), 0, 255);
                    Raylib.DrawRectangle((int)originX, (int)originY, (int)viewW, (int)viewH, new Color((byte)0, (byte)0, (byte)0, a));
                    break;
                }
                case "fade_white":
                {
                    byte a = (byte)Math.Clamp((int)(fade * 255f), 0, 255);
                    Raylib.DrawRectangle((int)originX, (int)originY, (int)viewW, (int)viewH, new Color((byte)255, (byte)255, (byte)255, a));
                    break;
                }
                case "pixel_wipe":
                {
                    int cols = 16;
                    float colW = viewW / cols;
                    for (int c = 0; c < cols; c++)
                    {
                        float delay = (c / (float)cols) * 0.55f;
                        float local = Math.Clamp(1f - (progress - delay) / 0.45f, 0f, 1f);
                        if (local > 0.01f)
                        {
                            byte a = (byte)Math.Clamp((int)(local * 245f), 0, 255);
                            Raylib.DrawRectangle((int)(originX + c * colW), (int)originY, (int)MathF.Ceiling(colW), (int)viewH, new Color(_transferColor.R, _transferColor.G, _transferColor.B, a));
                        }
                    }
                    break;
                }
                case "portal_flash":
                {
                    byte a = (byte)Math.Clamp((int)(fade * 220f), 0, 255);
                    Raylib.DrawRectangle((int)originX, (int)originY, (int)viewW, (int)viewH, new Color(_transferColor.R, _transferColor.G, _transferColor.B, a));
                    float radius = MathF.Max(12f, progress * MathF.Max(viewW, viewH) * 0.65f);
                    Raylib.DrawCircleLines((int)(originX + viewW * 0.5f), (int)(originY + viewH * 0.5f), radius, new Color((byte)56, (byte)189, (byte)248, a));
                    break;
                }
                case "iris_vortex":
                default:
                {
                    byte a = (byte)Math.Clamp((int)(fade * 220f), 0, 255);
                    float maxR = MathF.Sqrt(viewW * viewW + viewH * viewH) * 0.55f;
                    float curR = MathF.Max(8f, progress * maxR);
                    int steps = 6;
                    for (int s = 0; s < steps; s++)
                    {
                        float rOuter = curR + s * 42f;
                        Raylib.DrawCircleLines((int)(originX + viewW * 0.5f), (int)(originY + viewH * 0.5f), rOuter, new Color(_transferColor.R, _transferColor.G, _transferColor.B, a));
                    }
                    Raylib.DrawRectangle((int)originX, (int)originY, (int)viewW, (int)viewH, new Color(_transferColor.R, _transferColor.G, _transferColor.B, (byte)(a * 0.65f)));
                    break;
                }
            }
        }
    }

    private void SpawnParticle(
        ParticlePresetConfig preset,
        float originX,
        float originY,
        float viewW,
        float viewH,
        bool screenSpace,
        bool spawnAnywhere)
    {
        float sx = originX;
        float sy = originY;
        if (screenSpace)
        {
            bool isWindHorizontal = MathF.Abs(preset.AngleMin) <= 35f && MathF.Abs(preset.AngleMax) <= 35f;
            if (isWindHorizontal)
            {
                sx = _rng.NextDouble() < 0.65
                    ? -48f + (float)_rng.NextDouble() * 72f
                    : (float)_rng.NextDouble() * MathF.Max(64f, viewW);
                sy = (float)_rng.NextDouble() * MathF.Max(64f, viewH);
            }
            else
            {
                sx = (float)_rng.NextDouble() * MathF.Max(64f, viewW);
                sy = spawnAnywhere ? (float)_rng.NextDouble() * MathF.Max(64f, viewH) : -8f;
            }
        }
        else if (preset.EmitterMode == "ring")
        {
            float a = (float)_rng.NextDouble() * MathF.PI * 2f;
            float r = MathF.Max(1f, preset.SpawnRadius);
            sx += MathF.Cos(a) * r;
            sy += MathF.Sin(a) * r;
        }
        else if (preset.SpawnRadius > 0f)
        {
            float a = (float)_rng.NextDouble() * MathF.PI * 2f;
            float r = (float)_rng.NextDouble() * preset.SpawnRadius;
            sx += MathF.Cos(a) * r;
            sy += MathF.Sin(a) * r;
        }

        float minDeg = MathF.Min(preset.AngleMin, preset.AngleMax);
        float maxDeg = MathF.Max(preset.AngleMin, preset.AngleMax);
        float deg = minDeg + (float)_rng.NextDouble() * MathF.Max(0.1f, maxDeg - minDeg);
        float rad = deg * (MathF.PI / 180f);

        float spdMin = MathF.Min(preset.SpeedMin, preset.SpeedMax);
        float spdMax = MathF.Max(preset.SpeedMin, preset.SpeedMax);
        float spd = spdMin + (float)_rng.NextDouble() * MathF.Max(0f, spdMax - spdMin);

        float lifeMin = MathF.Max(0.05f, MathF.Min(preset.LifetimeMin, preset.LifetimeMax));
        float lifeMax = MathF.Max(lifeMin, preset.LifetimeMax);
        float life = lifeMin + (float)_rng.NextDouble() * MathF.Max(0f, lifeMax - lifeMin);

        bool isWindLeaf = preset.Id.Equals("fx_weather_wind", StringComparison.OrdinalIgnoreCase) && _rng.NextDouble() < 0.26;

        _particles.Add(new LiveParticle
        {
            X = sx,
            Y = sy,
            Vx = MathF.Cos(rad) * spd,
            Vy = MathF.Sin(rad) * spd,
            Age = spawnAnywhere ? (float)_rng.NextDouble() * life * 0.75f : 0f,
            Life = life,
            SizeStart = isWindLeaf ? 5.5f : preset.SizeStart,
            SizeEnd = isWindLeaf ? 4.2f : preset.SizeEnd,
            AlphaStart = preset.AlphaStart,
            AlphaEnd = preset.AlphaEnd,
            Rotation = (float)_rng.NextDouble() * 360f,
            RotSpeed = preset.RotationSpeed,
            Drag = preset.Drag,
            GravityX = preset.GravityX,
            GravityY = preset.GravityY,
            Turbulence = preset.Turbulence,
            Shape = isWindLeaf ? "leaf" : preset.Shape,
            BlendMode = preset.BlendMode,
            ColorStart = isWindLeaf ? ParseHex("#bef264", Color.Green) : ParseHex(preset.ColorStart, Color.White),
            ColorMid = isWindLeaf ? ParseHex("#4ade80", Color.Green) : ParseHex(preset.ColorMid, Color.Orange),
            ColorEnd = isWindLeaf ? ParseHex("#eab308", Color.Yellow) : ParseHex(preset.ColorEnd, Color.Red),
            ScreenSpace = screenSpace,
            EmitLight = preset.EmitLight,
            LightColor = ParseHex(string.IsNullOrWhiteSpace(preset.LightColor) ? preset.ColorStart : preset.LightColor, Color.Orange),
            LightRadius = MathF.Max(16f, preset.LightRadius),
            LightIntensity = Math.Clamp(preset.LightIntensity, 0.1f, 1.5f)
        });
    }

    private static void DrawParticleShape(string shape, float x, float y, float size, float rotDeg, float vx, float vy, Color col)
    {
        float r = MathF.Max(0.8f, size * 0.5f);
        switch (shape)
        {
            case "line":
            {
                float len = MathF.Max(4f, size);
                float mag = MathF.Sqrt(vx * vx + vy * vy);
                float nx = mag > 1f ? vx / mag : 0f;
                float ny = mag > 1f ? vy / mag : 1f;
                Raylib.DrawLineEx(new Vector2(x, y), new Vector2(x - nx * len, y - ny * len), 1.6f, col);
                break;
            }
            case "ring":
                Raylib.DrawCircleLines((int)x, (int)y, r, col);
                break;
            case "diamond":
            {
                float rad = rotDeg * (MathF.PI / 180f);
                float c = MathF.Cos(rad), s = MathF.Sin(rad);
                Vector2 p0 = new(x + (-r * s), y + (-r * c));
                Vector2 p1 = new(x + (r * c), y + (r * s));
                Vector2 p2 = new(x + (r * s), y + (r * c));
                Vector2 p3 = new(x + (-r * c), y + (-r * s));
                Raylib.DrawTriangle(p0, p2, p1, col);
                Raylib.DrawTriangle(p0, p3, p2, col);
                break;
            }
            case "spark":
                Raylib.DrawLineEx(new Vector2(x - r, y), new Vector2(x + r, y), 1.8f, col);
                Raylib.DrawLineEx(new Vector2(x, y - r), new Vector2(x, y + r), 1.8f, col);
                break;
            case "snowflake":
                Raylib.DrawCircle((int)x, (int)y, MathF.Max(1.2f, r * 0.6f), col);
                Raylib.DrawLine((int)(x - r), (int)y, (int)(x + r), (int)y, col);
                Raylib.DrawLine((int)x, (int)(y - r), (int)x, (int)(y + r), col);
                break;
            case "leaf":
                Raylib.DrawRectanglePro(new Rectangle(x, y, size * 0.85f, size * 0.45f), new Vector2(size * 0.42f, size * 0.22f), rotDeg, col);
                break;
            default:
                Raylib.DrawCircle((int)x, (int)y, r, col);
                break;
        }
    }

    private static Color EvaluateColorRamp(Color a, Color b, Color c, float t, float alpha)
    {
        Color lerped;
        if (t < 0.5f)
        {
            float u = t * 2f;
            lerped = new Color(
                (byte)(a.R + (b.R - a.R) * u),
                (byte)(a.G + (b.G - a.G) * u),
                (byte)(a.B + (b.B - a.B) * u),
                (byte)255);
        }
        else
        {
            float u = (t - 0.5f) * 2f;
            lerped = new Color(
                (byte)(b.R + (c.R - b.R) * u),
                (byte)(b.G + (c.G - b.G) * u),
                (byte)(b.B + (c.B - b.B) * u),
                (byte)255);
        }
        return new Color(lerped.R, lerped.G, lerped.B, (byte)Math.Clamp((int)(alpha * 255f), 0, 255));
    }

    private static Color ParseHex(string hex, Color fallback)
    {
        if (string.IsNullOrWhiteSpace(hex)) return fallback;
        string clean = hex.Trim().TrimStart('#');
        if (clean.Length < 6) return fallback;
        try
        {
            byte r = Convert.ToByte(clean[..2], 16);
            byte g = Convert.ToByte(clean[2..4], 16);
            byte b = Convert.ToByte(clean[4..6], 16);
            return new Color(r, g, b, (byte)255);
        }
        catch
        {
            return fallback;
        }
    }
}
