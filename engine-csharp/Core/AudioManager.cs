using System.Text;
using MakerForge2D.Models;
using Raylib_cs;

namespace MakerForge2D.Core;

public record AudioAssetEntry(
    string RelativePath,
    string Category, // bgm | bgs | sfx
    string FileName,
    long SizeBytes
);

/// <summary>
/// Real Raylib AudioDevice manager supporting streaming BGM, looping Ambient BGS,
/// cached SFX playback, smooth fade-in / fade-out transitions, and starter PCM .wav synthesis.
/// </summary>
public sealed class AudioManager : IDisposable
{
    private static readonly HashSet<string> SupportedExts = new(StringComparer.OrdinalIgnoreCase)
    {
        ".wav", ".ogg", ".mp3"
    };

    private string _projectRoot = string.Empty;
    private readonly Dictionary<string, Sound> _sfxCache = new(StringComparer.OrdinalIgnoreCase);

    private Music? _bgmStream;
    private string? _bgmPath;
    private float _bgmBaseVolume = 0.8f;
    private float _bgmFadeGain = 1f;
    private float _bgmFadeInTime = 0f;
    private float _bgmFadeInElapsed = 0f;
    private float _bgmFadeOutTime = 0f;
    private float _bgmFadeOutElapsed = 0f;
    private bool _bgmFadingOut = false;

    private Music? _bgsStream;
    private string? _bgsPath;
    private float _bgsBaseVolume = 0.6f;

    private Music? _previewStream;
    private string? _previewPath;
    private bool _previewLooping = false;

    private int _masterBgmPercent = 75;
    private int _masterSfxPercent = 90;
    private bool _deviceInitialized = false;

    public bool IsDeviceReady => _deviceInitialized && Raylib.IsAudioDeviceReady();
    public string? CurrentBgmPath => _bgmPath;
    public string? CurrentBgsPath => _bgsPath;
    public string? CurrentPreviewPath => _previewPath;
    public List<AudioAssetEntry> ProjectAudioFiles { get; } = new();

    public void Initialize(string projectRoot)
    {
        if (!Raylib.IsAudioDeviceReady())
        {
            Raylib.InitAudioDevice();
        }
        _deviceInitialized = Raylib.IsAudioDeviceReady();
        SetProjectRoot(projectRoot);
    }

    public void SetProjectRoot(string projectRoot)
    {
        StopAll();
        UnloadSfxCache();
        _projectRoot = Path.GetFullPath(projectRoot);
        EnsureStarterAudioAssets(_projectRoot);
        RefreshAudioLibrary();
    }

    public void RefreshAudioLibrary()
    {
        ProjectAudioFiles.Clear();
        if (string.IsNullOrEmpty(_projectRoot)) return;

        foreach (var cat in new[] { "bgm", "bgs", "sfx" })
        {
            var dir = Path.Combine(_projectRoot, "assets", "audio", cat);
            if (!Directory.Exists(dir)) continue;

            foreach (var file in Directory.GetFiles(dir).OrderBy(f => f, StringComparer.OrdinalIgnoreCase))
            {
                var ext = Path.GetExtension(file);
                if (!SupportedExts.Contains(ext)) continue;
                var info = new FileInfo(file);
                var rel = Path.GetRelativePath(_projectRoot, file).Replace('\\', '/');
                ProjectAudioFiles.Add(new AudioAssetEntry(rel, cat, Path.GetFileName(file), info.Length));
            }
        }
    }

    public void Update(float dt, int masterBgmPercent, int masterSfxPercent)
    {
        _masterBgmPercent = Math.Clamp(masterBgmPercent, 0, 100);
        _masterSfxPercent = Math.Clamp(masterSfxPercent, 0, 100);
        if (!IsDeviceReady) return;

        float masterBgm = _masterBgmPercent / 100f;

        if (_bgmStream.HasValue)
        {
            var bgm = _bgmStream.Value;
            Raylib.UpdateMusicStream(bgm);

            if (_bgmFadingOut)
            {
                _bgmFadeOutElapsed += dt;
                float t = _bgmFadeOutTime > 0.001f ? Math.Clamp(1f - (_bgmFadeOutElapsed / _bgmFadeOutTime), 0f, 1f) : 0f;
                _bgmFadeGain = t;
                if (_bgmFadeOutElapsed >= _bgmFadeOutTime)
                {
                    StopBgm();
                }
                else
                {
                    Raylib.SetMusicVolume(bgm, Math.Clamp(_bgmBaseVolume * _bgmFadeGain * masterBgm, 0f, 1f));
                }
            }
            else if (_bgmFadeInTime > 0.001f && _bgmFadeInElapsed < _bgmFadeInTime)
            {
                _bgmFadeInElapsed += dt;
                _bgmFadeGain = Math.Clamp(_bgmFadeInElapsed / _bgmFadeInTime, 0f, 1f);
                Raylib.SetMusicVolume(bgm, Math.Clamp(_bgmBaseVolume * _bgmFadeGain * masterBgm, 0f, 1f));
            }
            else
            {
                _bgmFadeGain = 1f;
                Raylib.SetMusicVolume(bgm, Math.Clamp(_bgmBaseVolume * masterBgm, 0f, 1f));
            }
        }

        if (_bgsStream.HasValue)
        {
            var bgs = _bgsStream.Value;
            Raylib.UpdateMusicStream(bgs);
            Raylib.SetMusicVolume(bgs, Math.Clamp(_bgsBaseVolume * masterBgm, 0f, 1f));
        }

        if (_previewStream.HasValue)
        {
            var prv = _previewStream.Value;
            Raylib.UpdateMusicStream(prv);
            Raylib.SetMusicVolume(prv, Math.Clamp(0.85f * masterBgm, 0f, 1f));
            if (!_previewLooping && !Raylib.IsMusicStreamPlaying(prv))
            {
                StopPreview();
            }
        }
    }

    public bool PlayBgm(string relPath, float volume = 0.8f, float fadeInSeconds = 0f, float pitch = 1.0f)
    {
        if (string.IsNullOrWhiteSpace(relPath))
        {
            StopBgm();
            return false;
        }

        string norm = relPath.Trim().Replace('\\', '/');
        if (_bgmStream.HasValue && !_bgmFadingOut && string.Equals(_bgmPath, norm, StringComparison.OrdinalIgnoreCase))
        {
            _bgmBaseVolume = Math.Clamp(volume, 0f, 1f);
            if (IsDeviceReady)
            {
                Raylib.SetMusicPitch(_bgmStream.Value, Math.Clamp(pitch, 0.5f, 2.0f));
                Raylib.SetMusicVolume(_bgmStream.Value, Math.Clamp(_bgmBaseVolume * (_masterBgmPercent / 100f), 0f, 1f));
            }
            return true;
        }

        StopBgm();
        if (!IsDeviceReady) return false;
        if (!TryResolveAudioFile(norm, out var fullPath)) return false;

        var stream = Raylib.LoadMusicStream(fullPath);
        if (!Raylib.IsMusicReady(stream)) return false;

        stream.Looping = true;
        _bgmStream = stream;
        _bgmPath = norm;
        _bgmBaseVolume = Math.Clamp(volume, 0f, 1f);
        _bgmFadingOut = false;
        _bgmFadeInTime = Math.Max(0f, fadeInSeconds);
        _bgmFadeInElapsed = 0f;
        _bgmFadeGain = _bgmFadeInTime > 0.001f ? 0f : 1f;

        Raylib.SetMusicPitch(stream, Math.Clamp(pitch, 0.5f, 2.0f));
        Raylib.SetMusicVolume(stream, Math.Clamp(_bgmBaseVolume * _bgmFadeGain * (_masterBgmPercent / 100f), 0f, 1f));
        Raylib.PlayMusicStream(stream);
        return true;
    }

    public void FadeOutBgm(float durationSeconds)
    {
        if (!_bgmStream.HasValue) return;
        if (durationSeconds <= 0.05f)
        {
            StopBgm();
            return;
        }
        _bgmFadingOut = true;
        _bgmFadeOutTime = durationSeconds;
        _bgmFadeOutElapsed = 0f;
    }

    public void StopBgm()
    {
        if (_bgmStream.HasValue)
        {
            if (IsDeviceReady)
            {
                Raylib.StopMusicStream(_bgmStream.Value);
                Raylib.UnloadMusicStream(_bgmStream.Value);
            }
            _bgmStream = null;
        }
        _bgmPath = null;
        _bgmFadingOut = false;
    }

    public bool PlayBgs(string relPath, float volume = 0.6f)
    {
        if (string.IsNullOrWhiteSpace(relPath))
        {
            StopBgs();
            return false;
        }

        string norm = relPath.Trim().Replace('\\', '/');
        if (_bgsStream.HasValue && string.Equals(_bgsPath, norm, StringComparison.OrdinalIgnoreCase))
        {
            _bgsBaseVolume = Math.Clamp(volume, 0f, 1f);
            if (IsDeviceReady)
                Raylib.SetMusicVolume(_bgsStream.Value, Math.Clamp(_bgsBaseVolume * (_masterBgmPercent / 100f), 0f, 1f));
            return true;
        }

        StopBgs();
        if (!IsDeviceReady) return false;
        if (!TryResolveAudioFile(norm, out var fullPath)) return false;

        var stream = Raylib.LoadMusicStream(fullPath);
        if (!Raylib.IsMusicReady(stream)) return false;

        stream.Looping = true;
        _bgsStream = stream;
        _bgsPath = norm;
        _bgsBaseVolume = Math.Clamp(volume, 0f, 1f);
        Raylib.SetMusicVolume(stream, Math.Clamp(_bgsBaseVolume * (_masterBgmPercent / 100f), 0f, 1f));
        Raylib.PlayMusicStream(stream);
        return true;
    }

    public void StopBgs()
    {
        if (_bgsStream.HasValue)
        {
            if (IsDeviceReady)
            {
                Raylib.StopMusicStream(_bgsStream.Value);
                Raylib.UnloadMusicStream(_bgsStream.Value);
            }
            _bgsStream = null;
        }
        _bgsPath = null;
    }

    public bool PlaySe(string relPath, float volume = 0.9f, float pitch = 1.0f)
    {
        if (!IsDeviceReady || string.IsNullOrWhiteSpace(relPath)) return false;
        if (!TryResolveAudioFile(relPath, out var fullPath)) return false;

        if (!_sfxCache.TryGetValue(fullPath, out var sound))
        {
            sound = Raylib.LoadSound(fullPath);
            if (!Raylib.IsSoundReady(sound)) return false;
            _sfxCache[fullPath] = sound;
        }

        float gain = Math.Clamp(volume, 0f, 1f) * (_masterSfxPercent / 100f);
        Raylib.SetSoundVolume(sound, Math.Clamp(gain, 0f, 1f));
        Raylib.SetSoundPitch(sound, Math.Clamp(pitch, 0.5f, 2.0f));
        Raylib.PlaySound(sound);
        return true;
    }

    public void PlayPreview(string relPath, bool loop = false, float volume = 0.85f)
    {
        StopPreview();
        if (!IsDeviceReady || string.IsNullOrWhiteSpace(relPath)) return;
        if (!TryResolveAudioFile(relPath, out var fullPath)) return;

        var stream = Raylib.LoadMusicStream(fullPath);
        if (!Raylib.IsMusicReady(stream)) return;

        stream.Looping = loop;
        _previewStream = stream;
        _previewPath = relPath.Replace('\\', '/');
        _previewLooping = loop;
        Raylib.SetMusicVolume(stream, Math.Clamp(volume * (_masterBgmPercent / 100f), 0f, 1f));
        Raylib.PlayMusicStream(stream);
    }

    public void StopPreview()
    {
        if (_previewStream.HasValue)
        {
            if (IsDeviceReady)
            {
                Raylib.StopMusicStream(_previewStream.Value);
                Raylib.UnloadMusicStream(_previewStream.Value);
            }
            _previewStream = null;
        }
        _previewPath = null;
        _previewLooping = false;
    }

    public void ApplySceneAudio(SceneAudioConfig? sceneAudio)
    {
        if (sceneAudio == null)
        {
            StopBgm();
            StopBgs();
            return;
        }

        if (sceneAudio.AutoPlayBgm && !string.IsNullOrWhiteSpace(sceneAudio.BgmPath))
            PlayBgm(sceneAudio.BgmPath, sceneAudio.BgmVolume, sceneAudio.FadeInSeconds);
        else if (sceneAudio.FadeOutBgmOnExit)
            StopBgm();

        if (sceneAudio.AutoPlayBgs && !string.IsNullOrWhiteSpace(sceneAudio.BgsPath))
            PlayBgs(sceneAudio.BgsPath, sceneAudio.BgsVolume);
        else
            StopBgs();
    }

    public void StopSceneAudio()
    {
        StopBgm();
        StopBgs();
    }

    public void StopAll()
    {
        StopBgm();
        StopBgs();
        StopPreview();
    }

    public string? ReloadAudioByPath(string fullPath)
    {
        if (!File.Exists(fullPath)) return null;
        var full = Path.GetFullPath(fullPath);
        if (_sfxCache.TryGetValue(full, out var oldSound))
        {
            if (IsDeviceReady) Raylib.UnloadSound(oldSound);
            _sfxCache.Remove(full);
        }

        string rel = Path.GetRelativePath(_projectRoot, full).Replace('\\', '/');
        if (_bgmPath != null && string.Equals(_bgmPath, rel, StringComparison.OrdinalIgnoreCase))
        {
            PlayBgm(_bgmPath, _bgmBaseVolume);
        }
        if (_bgsPath != null && string.Equals(_bgsPath, rel, StringComparison.OrdinalIgnoreCase))
        {
            PlayBgs(_bgsPath, _bgsBaseVolume);
        }
        RefreshAudioLibrary();
        return rel;
    }

    private bool TryResolveAudioFile(string rawPath, out string fullPath)
    {
        fullPath = string.Empty;
        if (string.IsNullOrEmpty(_projectRoot) || string.IsNullOrWhiteSpace(rawPath)) return false;

        string clean = rawPath.Trim().Replace('\\', '/');
        if (clean.StartsWith("res://", StringComparison.OrdinalIgnoreCase))
            clean = clean.Substring("res://".Length);
        clean = clean.TrimStart('/');
        if (clean.StartsWith("res/", StringComparison.OrdinalIgnoreCase))
            clean = clean.Substring("res/".Length);

        if (clean.StartsWith("audio/bgm/", StringComparison.OrdinalIgnoreCase))
            clean = "assets/audio/bgm/" + clean.Substring("audio/bgm/".Length);
        else if (clean.StartsWith("audio/bgs/", StringComparison.OrdinalIgnoreCase))
            clean = "assets/audio/bgs/" + clean.Substring("audio/bgs/".Length);
        else if (clean.StartsWith("audio/se/", StringComparison.OrdinalIgnoreCase))
            clean = "assets/audio/sfx/" + clean.Substring("audio/se/".Length);
        else if (clean.StartsWith("audio/sfx/", StringComparison.OrdinalIgnoreCase))
            clean = "assets/audio/sfx/" + clean.Substring("audio/sfx/".Length);

        // Allow short aliases like "dash", "heal", "slash" by searching assets/audio/
        if (!clean.Contains('/') && !Path.HasExtension(clean))
        {
            var aliasHit = ProjectAudioFiles.FirstOrDefault(a =>
                Path.GetFileNameWithoutExtension(a.FileName).Equals(clean, StringComparison.OrdinalIgnoreCase));
            if (aliasHit != null) clean = aliasHit.RelativePath;
        }

        foreach (var ext in SupportedExts)
        {
            if (SecurityGuard.TryResolveSafePath(_projectRoot, clean, out var resolved, ext) && File.Exists(resolved))
            {
                fullPath = resolved;
                return true;
            }
        }
        return false;
    }

    private void UnloadSfxCache()
    {
        if (IsDeviceReady)
        {
            foreach (var sfx in _sfxCache.Values)
            {
                Raylib.UnloadSound(sfx);
            }
        }
        _sfxCache.Clear();
    }

    public void Dispose()
    {
        StopAll();
        UnloadSfxCache();
        if (_deviceInitialized && Raylib.IsAudioDeviceReady())
        {
            Raylib.CloseAudioDevice();
        }
        _deviceInitialized = false;
    }

    /// <summary>
    /// Generates clean starter PCM RIFF .wav files on disk if none exist yet so both
    /// C# Raylib AudioDevice and Web Studio have working .wav assets out-of-the-box.
    /// </summary>
    public static void EnsureStarterAudioAssets(string projectRoot)
    {
        if (string.IsNullOrWhiteSpace(projectRoot)) return;
        Directory.CreateDirectory(Path.Combine(projectRoot, "assets", "audio", "bgm"));
        Directory.CreateDirectory(Path.Combine(projectRoot, "assets", "audio", "bgs"));
        Directory.CreateDirectory(Path.Combine(projectRoot, "assets", "audio", "sfx"));

        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "bgm", "forest_theme.wav"),
            durationSec: 4.0f, freqStart: 220f, freqEnd: 220f, waveform: "chords_forest", gain: 0.24f);
        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "bgm", "cavern_depths.wav"),
            durationSec: 4.0f, freqStart: 146.83f, freqEnd: 146.83f, waveform: "chords_cavern", gain: 0.24f);
        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "bgm", "title_theme.wav"),
            durationSec: 4.0f, freqStart: 261.63f, freqEnd: 261.63f, waveform: "chords_title", gain: 0.24f);

        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "bgs", "forest_wind.wav"),
            durationSec: 2.5f, freqStart: 110f, freqEnd: 110f, waveform: "wind", gain: 0.16f);
        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "bgs", "cavern_drip.wav"),
            durationSec: 2.5f, freqStart: 92f, freqEnd: 92f, waveform: "cavern_amb", gain: 0.16f);

        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "sfx", "heal.wav"),
            durationSec: 0.28f, freqStart: 523.25f, freqEnd: 1046.5f, waveform: "sine", gain: 0.35f);
        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "sfx", "chest_open.wav"),
            durationSec: 0.32f, freqStart: 440f, freqEnd: 880f, waveform: "chime", gain: 0.35f);
        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "sfx", "slash.wav"),
            durationSec: 0.18f, freqStart: 420f, freqEnd: 110f, waveform: "saw", gain: 0.32f);
        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "sfx", "dash.wav"),
            durationSec: 0.16f, freqStart: 240f, freqEnd: 680f, waveform: "tri", gain: 0.32f);
        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "sfx", "fire_cast.wav"),
            durationSec: 0.26f, freqStart: 320f, freqEnd: 160f, waveform: "fire", gain: 0.34f);
        WriteWavIfMissing(Path.Combine(projectRoot, "assets", "audio", "sfx", "chime.wav"),
            durationSec: 0.24f, freqStart: 659.25f, freqEnd: 987.77f, waveform: "chime", gain: 0.32f);
    }

    private static void WriteWavIfMissing(string filePath, float durationSec, float freqStart, float freqEnd, string waveform, float gain)
    {
        if (File.Exists(filePath)) return;

        const int sampleRate = 22050;
        int totalSamples = Math.Max(1, (int)(sampleRate * durationSec));
        var pcm = new short[totalSamples];
        var rng = new Random(filePath.GetHashCode());

        for (int i = 0; i < totalSamples; i++)
        {
            float t = (float)i / sampleRate;
            float u = (float)i / totalSamples;
            float env = 1f;
            if (waveform.StartsWith("chords_", StringComparison.Ordinal) || waveform == "wind" || waveform == "cavern_amb")
            {
                // Smooth loop crossfade edges
                float fade = 0.08f;
                if (u < fade) env = u / fade;
                else if (u > 1f - fade) env = (1f - u) / fade;
            }
            else
            {
                env = MathF.Pow(1f - u, 1.4f);
            }

            float freq = freqStart + (freqEnd - freqStart) * u;
            float sample = 0f;

            switch (waveform)
            {
                case "chords_forest":
                {
                    float[] notes = { 220f, 261.63f, 329.63f, 293.66f };
                    int bar = (int)(u * 4f) % 4;
                    float f = notes[bar];
                    sample = 0.55f * MathF.Sin(2f * MathF.PI * f * t)
                           + 0.30f * MathF.Sin(2f * MathF.PI * (f * 1.5f) * t)
                           + 0.15f * MathF.Sin(2f * MathF.PI * (f * 0.5f) * t);
                    break;
                }
                case "chords_cavern":
                {
                    float[] notes = { 146.83f, 174.61f, 164.81f, 130.81f };
                    int bar = (int)(u * 4f) % 4;
                    float f = notes[bar];
                    sample = 0.6f * MathF.Sin(2f * MathF.PI * f * t)
                           + 0.25f * MathF.Sin(2f * MathF.PI * (f * 1.189f) * t);
                    break;
                }
                case "chords_title":
                {
                    float[] notes = { 261.63f, 329.63f, 392.00f, 349.23f };
                    int bar = (int)(u * 4f) % 4;
                    float f = notes[bar];
                    sample = 0.5f * MathF.Sin(2f * MathF.PI * f * t)
                           + 0.35f * MathF.Sin(2f * MathF.PI * (f * 1.25f) * t)
                           + 0.15f * MathF.Sin(2f * MathF.PI * (f * 2f) * t);
                    break;
                }
                case "wind":
                {
                    float mod = 0.5f + 0.5f * MathF.Sin(2f * MathF.PI * 0.6f * t);
                    float noise = (float)(rng.NextDouble() * 2.0 - 1.0);
                    sample = noise * 0.45f * mod + 0.35f * MathF.Sin(2f * MathF.PI * 115f * t) * mod;
                    break;
                }
                case "cavern_amb":
                {
                    float noise = (float)(rng.NextDouble() * 2.0 - 1.0) * 0.22f;
                    float dripEnv = (u > 0.45f && u < 0.60f) ? MathF.Sin((u - 0.45f) / 0.15f * MathF.PI) : 0f;
                    float drip = MathF.Sin(2f * MathF.PI * 980f * t) * dripEnv * 0.7f;
                    sample = noise + drip + 0.25f * MathF.Sin(2f * MathF.PI * 82f * t);
                    break;
                }
                case "saw":
                {
                    float phase = (t * freq) % 1f;
                    sample = 2f * phase - 1f;
                    break;
                }
                case "tri":
                {
                    float phase = (t * freq) % 1f;
                    sample = 1f - 4f * MathF.Abs(phase - 0.5f);
                    break;
                }
                case "fire":
                {
                    float noise = (float)(rng.NextDouble() * 2.0 - 1.0) * 0.45f;
                    sample = noise + 0.55f * MathF.Sin(2f * MathF.PI * freq * t);
                    break;
                }
                case "chime":
                {
                    sample = 0.65f * MathF.Sin(2f * MathF.PI * freq * t)
                           + 0.35f * MathF.Sin(2f * MathF.PI * freq * 1.5f * t);
                    break;
                }
                default:
                    sample = MathF.Sin(2f * MathF.PI * freq * t);
                    break;
            }

            float val = Math.Clamp(sample * env * gain, -1f, 1f);
            pcm[i] = (short)(val * short.MaxValue);
        }

        using var fs = new FileStream(filePath, FileMode.Create, FileAccess.Write);
        using var bw = new BinaryWriter(fs, Encoding.ASCII);
        int byteRate = sampleRate * 2;
        int dataSize = pcm.Length * 2;

        bw.Write(Encoding.ASCII.GetBytes("RIFF"));
        bw.Write(36 + dataSize);
        bw.Write(Encoding.ASCII.GetBytes("WAVE"));
        bw.Write(Encoding.ASCII.GetBytes("fmt "));
        bw.Write(16);
        bw.Write((short)1); // PCM
        bw.Write((short)1); // Mono
        bw.Write(sampleRate);
        bw.Write(byteRate);
        bw.Write((short)2); // BlockAlign
        bw.Write((short)16); // BitsPerSample
        bw.Write(Encoding.ASCII.GetBytes("data"));
        bw.Write(dataSize);
        foreach (var s in pcm) bw.Write(s);
    }
}
