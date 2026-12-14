using System.Numerics;
using ImGuiNET;
using MakerForge2D.Core;
using MakerForge2D.Models;
using Raylib_cs;
using rlImGui_cs;

namespace MakerForge2D.Editor;

public class ResourceManagerWindow : IDisposable
{
    private readonly string _projectRoot;
    public TilesetMetaData TilesetMeta { get; private set; } = null!;
    public SpriteMetaFile SpriteMeta { get; private set; } = null!;

    public Texture2D IconSetTexture { get; private set; }
    public Texture2D SpriteSheetTexture { get; private set; }
    public Texture2D TilesetTexture { get; private set; }
    public Dictionary<string, Texture2D> VfxTextures { get; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, Texture2D> ImportedTilesetTextures { get; } = new(StringComparer.OrdinalIgnoreCase);

    private int _subTab = 0; // 0 = Icon Slicer, 1 = Animation Clip, 2 = Tileset Collider, 3 = Audio Library
    private int _sliceCellW = 32;
    private int _sliceCellH = 32;
    private int _selectedIconIdx = 0;
    private int _selectedClipIdx = 0;
    private int _selectedFrameIdx = 0;
    private int _selectedTileMetaIdx = 0;
    private float _animTimer = 0f;
    private int _animPreviewFrame = 0;
    private int _audioCatFilter = 0; // 0=All, 1=BGM, 2=BGS, 3=SFX
    private int _selectedAudioIdx = 0;
    private float _audioPreviewVol = 0.85f;
    private bool _audioPreviewLoop = false;

    public ResourceManagerWindow(string projectRoot)
    {
        _projectRoot = projectRoot;
    }

    public void Initialize()
    {
        TilesetMeta = JsonStorage.LoadOrCreate(
            Path.Combine(_projectRoot, "data", "tilesets", "tileset_forest.tileset.json"),
            CreateDefaultTilesetMeta);

        SpriteMeta = JsonStorage.LoadOrCreate(
            Path.Combine(_projectRoot, "assets", "sprites", "hero_sheet.meta.json"),
            CreateDefaultSpriteMeta);

        IconSetTexture = LoadOrGenerateSheet(
            Path.Combine(_projectRoot, "assets", "icons", "iconset.png"),
            256, 128, 32, 32, isTileset: false);

        SpriteSheetTexture = LoadOrGenerateSheet(
            Path.Combine(_projectRoot, "assets", "sprites", "hero_sheet.png"),
            128, 64, 32, 32, isTileset: false);

        TilesetTexture = LoadOrGenerateSheet(
            Path.Combine(_projectRoot, "assets", "tilesets", "forest_tileset.png"),
            256, 128, 32, 32, isTileset: true);

        LoadAdditionalVfxAndTilesetTextures();
    }

    private void LoadAdditionalVfxAndTilesetTextures()
    {
        var vfxDir = Path.Combine(_projectRoot, "assets", "vfx");
        if (Directory.Exists(vfxDir))
        {
            foreach (var png in Directory.GetFiles(vfxDir, "*.png"))
            {
                var key = Path.GetFileName(png);
                if (VfxTextures.TryGetValue(key, out var oldTex)) Raylib.UnloadTexture(oldTex);
                VfxTextures[key] = Raylib.LoadTexture(png);
            }
        }

        var tsDir = Path.Combine(_projectRoot, "assets", "tilesets");
        if (Directory.Exists(tsDir))
        {
            foreach (var png in Directory.GetFiles(tsDir, "*.png"))
            {
                var key = Path.GetFileName(png);
                if (string.Equals(key, "forest_tileset.png", StringComparison.OrdinalIgnoreCase)) continue;
                if (ImportedTilesetTextures.TryGetValue(key, out var oldTex)) Raylib.UnloadTexture(oldTex);
                ImportedTilesetTextures[key] = Raylib.LoadTexture(png);
            }
        }
    }

    public void RegisterImportedTileset(string fileName, int cols, int rows, int tileSize, string mapName)
    {
        if (SecurityGuard.TryResolveSafePath(_projectRoot, Path.Combine("assets", "tilesets", fileName), out var fullPng, ".png")
            && File.Exists(fullPng))
        {
            if (ImportedTilesetTextures.TryGetValue(fileName, out var old)) Raylib.UnloadTexture(old);
            ImportedTilesetTextures[fileName] = Raylib.LoadTexture(fullPng);
        }

        TilesetMeta.Name = mapName;
        TilesetMeta.Columns = Math.Max(1, cols);
        TilesetMeta.Rows = Math.Max(1, rows);
        TilesetMeta.TileWidth = Math.Clamp(tileSize, 8, 128);
        TilesetMeta.TileHeight = Math.Clamp(tileSize, 8, 128);
        TilesetMeta.ImagePath = $"assets/tilesets/{fileName}";
    }

    public void RegisterImportedVfx(string skillId, string skillName, string pngFileName, ExternalVfxFrameConfig anim)
    {
        if (SecurityGuard.TryResolveSafePath(_projectRoot, Path.Combine("assets", "vfx", pngFileName), out var fullPng, ".png")
            && File.Exists(fullPng))
        {
            if (VfxTextures.TryGetValue(pngFileName, out var old)) Raylib.UnloadTexture(old);
            VfxTextures[pngFileName] = Raylib.LoadTexture(fullPng);
        }

        string clipId = $"clip_{SecurityGuard.SanitizeIdentifier(skillId)}";
        var existing = SpriteMeta.Clips.FirstOrDefault(c => c.ClipId == clipId);
        if (existing == null)
        {
            existing = new AnimationClipMeta { ClipId = clipId };
            SpriteMeta.Clips.Add(existing);
        }
        existing.Name = $"{skillName} VFX";
        existing.StartFrame = anim.StartFrame;
        existing.EndFrame = Math.Max(anim.StartFrame, anim.EndFrame);
        existing.Fps = MathF.Max(1f, anim.Fps);
        existing.Loop = anim.Loop;
    }

    public string? ReloadTextureByPath(string fullPath)
    {
        if (!File.Exists(fullPath)) return null;
        string rel = Path.GetRelativePath(_projectRoot, fullPath).Replace('\\', '/');
        if (rel.Equals("assets/icons/iconset.png", StringComparison.OrdinalIgnoreCase))
        {
            Raylib.UnloadTexture(IconSetTexture);
            IconSetTexture = Raylib.LoadTexture(fullPath);
            return rel;
        }
        if (rel.Equals("assets/sprites/hero_sheet.png", StringComparison.OrdinalIgnoreCase))
        {
            Raylib.UnloadTexture(SpriteSheetTexture);
            SpriteSheetTexture = Raylib.LoadTexture(fullPath);
            return rel;
        }
        if (rel.Equals("assets/tilesets/forest_tileset.png", StringComparison.OrdinalIgnoreCase))
        {
            Raylib.UnloadTexture(TilesetTexture);
            TilesetTexture = Raylib.LoadTexture(fullPath);
            return rel;
        }
        if (rel.StartsWith("assets/vfx/", StringComparison.OrdinalIgnoreCase))
        {
            string key = Path.GetFileName(fullPath);
            if (VfxTextures.TryGetValue(key, out var old)) Raylib.UnloadTexture(old);
            VfxTextures[key] = Raylib.LoadTexture(fullPath);
            return rel;
        }
        if (rel.StartsWith("assets/tilesets/", StringComparison.OrdinalIgnoreCase))
        {
            string key = Path.GetFileName(fullPath);
            if (ImportedTilesetTextures.TryGetValue(key, out var old)) Raylib.UnloadTexture(old);
            ImportedTilesetTextures[key] = Raylib.LoadTexture(fullPath);
            return rel;
        }
        return null;
    }

    public void SaveMetadata()
    {
        JsonStorage.Save(Path.Combine(_projectRoot, "data", "tilesets", "tileset_forest.tileset.json"), TilesetMeta);
        JsonStorage.Save(Path.Combine(_projectRoot, "assets", "sprites", "hero_sheet.meta.json"), SpriteMeta);
    }

    public void UpdateAnimationPreview(float dt)
    {
        if (SpriteMeta.Clips.Count == 0) return;
        var clip = SpriteMeta.Clips[Math.Clamp(_selectedClipIdx, 0, SpriteMeta.Clips.Count - 1)];
        float frameDur = 1f / MathF.Max(1f, clip.Fps);
        _animTimer += dt;
        if (_animTimer >= frameDur)
        {
            _animTimer -= frameDur;
            _animPreviewFrame++;
            if (_animPreviewFrame > clip.EndFrame || _animPreviewFrame < clip.StartFrame)
            {
                _animPreviewFrame = clip.Loop ? clip.StartFrame : clip.EndFrame;
            }
        }
    }

    public void DrawWindow(ref bool isOpen, AudioManager? audioManager = null)
    {
        ImGui.SetNextWindowSize(new Vector2(880, 580), ImGuiCond.FirstUseEver);
        if (!ImGui.Begin("Resource Manager (Assets, Animation, Tileset & Audio)", ref isOpen))
        {
            ImGui.End();
            return;
        }

        if (ImGui.BeginTabBar("ResourceTabs"))
        {
            if (ImGui.BeginTabItem("Icon & Texture Slicer"))
            {
                _subTab = 0;
                DrawIconSlicer();
                ImGui.EndTabItem();
            }
            if (ImGui.BeginTabItem("Animation Clip Editor"))
            {
                _subTab = 1;
                DrawAnimationEditor();
                ImGui.EndTabItem();
            }
            if (ImGui.BeginTabItem("Tileset Collider & Auto-Tile"))
            {
                _subTab = 2;
                DrawTilesetColliderEditor();
                ImGui.EndTabItem();
            }
            if (ImGui.BeginTabItem("Audio Library (.wav/.ogg/.mp3)"))
            {
                _subTab = 3;
                DrawAudioLibrary(audioManager);
                ImGui.EndTabItem();
            }
            ImGui.EndTabBar();
        }

        ImGui.Separator();
        if (ImGui.Button("Save .meta.json & .tileset.json"))
        {
            SaveMetadata();
        }
        ImGui.End();
    }

    private void DrawIconSlicer()
    {
        ImGui.Text($"Sheet: assets/icons/iconset.png ({IconSetTexture.Width}x{IconSetTexture.Height})");
        ImGui.SetNextItemWidth(100);
        ImGui.InputInt("Cell W", ref _sliceCellW);
        ImGui.SameLine();
        ImGui.SetNextItemWidth(100);
        ImGui.InputInt("Cell H", ref _sliceCellH);
        _sliceCellW = Math.Clamp(_sliceCellW, 8, 128);
        _sliceCellH = Math.Clamp(_sliceCellH, 8, 128);

        int cols = Math.Max(1, IconSetTexture.Width / _sliceCellW);
        int rows = Math.Max(1, IconSetTexture.Height / _sliceCellH);
        ImGui.Text($"Grid: {cols} x {rows} | Selected Icon Index: #{_selectedIconIdx}");
        ImGui.Separator();

        for (int r = 0; r < rows; r++)
        {
            for (int c = 0; c < cols; c++)
            {
                int idx = r * cols + c;
                if (c > 0) ImGui.SameLine();
                var src = new Rectangle(c * _sliceCellW, r * _sliceCellH, _sliceCellW, _sliceCellH);
                if (idx == _selectedIconIdx)
                    ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.22f, 0.52f, 0.90f, 1f));

                if (ImGui.ImageButton($"##icon_{idx}", new IntPtr(IconSetTexture.Id), new Vector2(40, 40),
                    new Vector2(src.X / IconSetTexture.Width, src.Y / IconSetTexture.Height),
                    new Vector2((src.X + src.Width) / IconSetTexture.Width, (src.Y + src.Height) / IconSetTexture.Height)))
                {
                    _selectedIconIdx = idx;
                }

                if (idx == _selectedIconIdx) ImGui.PopStyleColor();
            }
        }
    }

    private void DrawAnimationEditor()
    {
        ImGui.Columns(2, "AnimCols", true);
        ImGui.SetColumnWidth(0, 260);

        ImGui.TextDisabled("ANIMATION CLIPS");
        for (int i = 0; i < SpriteMeta.Clips.Count; i++)
        {
            var c = SpriteMeta.Clips[i];
            if (ImGui.Selectable($"{c.Name} ({c.ClipId})##clip{i}", _selectedClipIdx == i))
            {
                _selectedClipIdx = i;
                _animPreviewFrame = c.StartFrame;
            }
        }
        if (ImGui.Button("+ New Clip"))
        {
            SpriteMeta.Clips.Add(new AnimationClipMeta
            {
                ClipId = $"clip_{SpriteMeta.Clips.Count + 1}",
                Name = $"Clip {SpriteMeta.Clips.Count + 1}",
                StartFrame = 0,
                EndFrame = 3,
                Fps = 6,
                Loop = true
            });
            _selectedClipIdx = SpriteMeta.Clips.Count - 1;
        }

        ImGui.NextColumn();
        if (SpriteMeta.Clips.Count > 0)
        {
            var clip = SpriteMeta.Clips[Math.Clamp(_selectedClipIdx, 0, SpriteMeta.Clips.Count - 1)];
            string name = clip.Name;
            if (ImGui.InputText("Clip Name", ref name, 64)) clip.Name = name;

            int fw = clip.FrameWidth, fh = clip.FrameHeight;
            if (ImGui.InputInt("Frame W", ref fw)) clip.FrameWidth = Math.Clamp(fw, 8, 256);
            if (ImGui.InputInt("Frame H", ref fh)) clip.FrameHeight = Math.Clamp(fh, 8, 256);

            int sf = clip.StartFrame, ef = clip.EndFrame;
            if (ImGui.InputInt("Start Frame", ref sf)) clip.StartFrame = Math.Clamp(sf, 0, 31);
            if (ImGui.InputInt("End Frame", ref ef)) clip.EndFrame = Math.Clamp(ef, clip.StartFrame, 31);

            float fps = clip.Fps;
            if (ImGui.SliderFloat("FPS", ref fps, 1f, 30f)) clip.Fps = fps;
            bool loop = clip.Loop;
            if (ImGui.Checkbox("Loop Animation", ref loop)) clip.Loop = loop;

            ImGui.Spacing();
            ImGui.Text($"Live Preview (Frame {_animPreviewFrame}):");
            int cols = Math.Max(1, clip.Columns > 0 ? clip.Columns : SpriteMeta.Columns);
            int cellW = Math.Max(8, clip.FrameWidth > 0 ? clip.FrameWidth : SpriteMeta.FrameWidth);
            int cellH = Math.Max(8, clip.FrameHeight > 0 ? clip.FrameHeight : SpriteMeta.FrameHeight);
            int col = _animPreviewFrame % cols;
            int row = _animPreviewFrame / cols;
            var src = new Rectangle(col * cellW, row * cellH, cellW, cellH);
            rlImGui.ImageRect(SpriteSheetTexture, 96, 96, src);

            ImGui.Separator();
            ImGui.TextDisabled("FRAME-BY-FRAME TIMELINE TRIGGERS:");
            _selectedFrameIdx = Math.Clamp(_selectedFrameIdx, clip.StartFrame, Math.Max(clip.StartFrame, clip.EndFrame));
            for (int f = clip.StartFrame; f <= clip.EndFrame; f++)
            {
                if (f > clip.StartFrame) ImGui.SameLine();
                var feCheck = clip.FrameEvents.FirstOrDefault(x => x.FrameIndex == f);
                string tag = feCheck?.Hitbox != null ? "*" : "";
                if (ImGui.Selectable($"F{f}{tag}##tl_{f}", _selectedFrameIdx == f, ImGuiSelectableFlags.None, new Vector2(38, 22)))
                    _selectedFrameIdx = f;
            }

            var fe = clip.FrameEvents.FirstOrDefault(x => x.FrameIndex == _selectedFrameIdx);
            if (fe == null)
            {
                if (ImGui.Button($"+ Add Frame #{_selectedFrameIdx} Trigger"))
                {
                    clip.FrameEvents.Add(new AnimationFrameEvent { FrameIndex = _selectedFrameIdx });
                }
            }
            else
            {
                bool hasHit = fe.Hitbox != null;
                if (ImGui.Checkbox("Active Hitbox (Attack)", ref hasHit))
                    fe.Hitbox = hasHit ? new FrameBoxRect { X = 20, Y = 4, Width = 24, Height = 22 } : null;
                if (fe.Hitbox != null)
                {
                    float hx = fe.Hitbox.X, hy = fe.Hitbox.Y, hw = fe.Hitbox.Width, hh = fe.Hitbox.Height;
                    if (ImGui.DragFloat("Hitbox X", ref hx, 1f)) fe.Hitbox.X = hx;
                    if (ImGui.DragFloat("Hitbox Y", ref hy, 1f)) fe.Hitbox.Y = hy;
                    if (ImGui.DragFloat("Hitbox W", ref hw, 1f, 4f, 128f)) fe.Hitbox.Width = hw;
                    if (ImGui.DragFloat("Hitbox H", ref hh, 1f, 4f, 128f)) fe.Hitbox.Height = hh;
                    float dmgMult = fe.DamageMultiplier;
                    if (ImGui.SliderFloat("DMG Multiplier", ref dmgMult, 0.25f, 4f)) fe.DamageMultiplier = dmgMult;
                }

                bool hasHurt = fe.Hurtbox != null;
                if (ImGui.Checkbox("Custom Hurtbox", ref hasHurt))
                    fe.Hurtbox = hasHurt ? new FrameBoxRect { X = 4, Y = 2, Width = 24, Height = 28 } : null;

                string sfx = fe.SfxPath ?? string.Empty;
                if (ImGui.InputText("Frame SFX Path", ref sfx, 120))
                    fe.SfxPath = string.IsNullOrWhiteSpace(sfx) ? null : sfx;

                string pfx = fe.ParticlePresetId ?? string.Empty;
                if (ImGui.InputText("Frame Particle ID", ref pfx, 64))
                    fe.ParticlePresetId = string.IsNullOrWhiteSpace(pfx) ? null : pfx;
            }

            ImGui.Separator();
            ImGui.TextDisabled($"ANIMATION LAYERS ({clip.Layers.Count}/8):");
            if (clip.Layers.Count < 8 && ImGui.Button("+ Add Layer"))
            {
                clip.Layers.Add(new AnimationLayerConfig
                {
                    Id = $"layer_{clip.Layers.Count + 1}",
                    Name = $"Layer {clip.Layers.Count + 1}",
                    Slot = "Overlay",
                    ClipId = clip.ClipId,
                    Enabled = true,
                    Opacity = 0.85f,
                    BlendMode = "Additive",
                    PlaybackSpeed = 1f,
                    SyncWithMain = true
                });
            }
            for (int li = 0; li < clip.Layers.Count; li++)
            {
                var layer = clip.Layers[li];
                bool lEnabled = layer.Enabled;
                if (ImGui.Checkbox($"[{layer.Slot}] {layer.Name} ({layer.BlendMode})##layer_{li}", ref lEnabled))
                    layer.Enabled = lEnabled;
                ImGui.SameLine();
                float lOp = layer.Opacity;
                ImGui.SetNextItemWidth(90);
                if (ImGui.SliderFloat($"Op##lop_{li}", ref lOp, 0f, 1f)) layer.Opacity = lOp;
                ImGui.SameLine();
                float lSpd = layer.PlaybackSpeed;
                ImGui.SetNextItemWidth(90);
                if (ImGui.SliderFloat($"Spd##lspd_{li}", ref lSpd, 0.1f, 3f)) layer.PlaybackSpeed = lSpd;
                ImGui.SameLine();
                bool lSync = layer.SyncWithMain;
                if (ImGui.Checkbox($"Sync##lsync_{li}", ref lSync)) layer.SyncWithMain = lSync;
            }

            ImGui.Separator();
            ImGui.TextDisabled($"HITBOX TIMELINE CUES ({clip.HitboxCues.Count}):");
            if (ImGui.Button("+ Add Hitbox Cue"))
            {
                clip.HitboxCues.Add(new HitboxCueConfig
                {
                    CueId = $"cue_{clip.HitboxCues.Count + 1}",
                    Name = $"Hit Cue {clip.HitboxCues.Count + 1}",
                    Shape = "AABB",
                    StartTime = 0.08f,
                    Duration = 0.16f,
                    X = 18f,
                    Y = 4f,
                    Width = 28f,
                    Height = 24f,
                    Radius = 22f,
                    Damage = 25,
                    Knockback = 160f
                });
            }
            for (int ci = 0; ci < clip.HitboxCues.Count; ci++)
            {
                var cue = clip.HitboxCues[ci];
                ImGui.Text($"#{ci + 1} {cue.Name} [{cue.Shape}] @ {cue.StartTime:0.00}s ({cue.Duration:0.00}s) DMG={cue.Damage}");
                ImGui.SameLine();
                int cueDmg = cue.Damage;
                ImGui.SetNextItemWidth(70);
                if (ImGui.InputInt($"DMG##cdmg_{ci}", ref cueDmg)) cue.Damage = Math.Clamp(cueDmg, 1, 9999);
            }
        }
        ImGui.Columns(1);
    }

    private void DrawTilesetColliderEditor()
    {
        ImGui.Text($"Tileset: {TilesetMeta.Name} (Click cell to toggle Passable [O] / Blocked [X])");
        ImGui.Separator();

        int cols = Math.Max(1, TilesetMeta.Columns);
        int rows = Math.Max(1, TilesetMeta.Rows);

        for (int r = 0; r < rows; r++)
        {
            for (int c = 0; c < cols; c++)
            {
                int tileId = r * cols + c;
                if (c > 0) ImGui.SameLine();

                var meta = TilesetMeta.Tiles.FirstOrDefault(t => t.TileId == tileId);
                if (meta == null)
                {
                    meta = new TilesetTileMeta { TileId = tileId, Name = $"Tile {tileId}", Passable = true };
                    TilesetMeta.Tiles.Add(meta);
                }

                var src = new Rectangle(c * TilesetMeta.TileWidth, r * TilesetMeta.TileHeight, TilesetMeta.TileWidth, TilesetMeta.TileHeight);
                var uv0 = new Vector2(src.X / TilesetTexture.Width, src.Y / TilesetTexture.Height);
                var uv1 = new Vector2((src.X + src.Width) / TilesetTexture.Width, (src.Y + src.Height) / TilesetTexture.Height);

                ImGui.BeginGroup();
                if (ImGui.ImageButton($"##ts_{tileId}", new IntPtr(TilesetTexture.Id), new Vector2(44, 44), uv0, uv1))
                {
                    meta.Passable = !meta.Passable;
                    meta.CollisionBitmask = meta.Passable ? 0 : 15;
                    _selectedTileMetaIdx = tileId;
                }
                ImGui.TextColored(
                    meta.Passable ? new Vector4(0.2f, 0.85f, 0.45f, 1f) : new Vector4(0.95f, 0.35f, 0.35f, 1f),
                    meta.Passable ? $"  O #{tileId}" : $"  X #{tileId}");
                ImGui.EndGroup();
            }
        }

        var selected = TilesetMeta.Tiles.FirstOrDefault(t => t.TileId == _selectedTileMetaIdx);
        if (selected != null)
        {
            ImGui.Separator();
            string tag = selected.TerrainTag;
            if (ImGui.InputText("Terrain Tag", ref tag, 32)) selected.TerrainTag = tag;
            int grp = selected.AutoTileGroup;
            if (ImGui.InputInt("Auto-Tile Group", ref grp)) selected.AutoTileGroup = Math.Max(0, grp);
            bool anim = selected.Animated;
            if (ImGui.Checkbox("Animated Tile (Water/Lava/Flora)", ref anim)) selected.Animated = anim;
            if (selected.Animated)
            {
                float afps = selected.AnimFps;
                if (ImGui.SliderFloat("Tile Anim FPS", ref afps, 1f, 15f)) selected.AnimFps = afps;
            }
        }
    }

    private void DrawAudioLibrary(AudioManager? audio)
    {
        if (audio == null)
        {
            ImGui.TextDisabled("AudioManager not attached.");
            return;
        }

        ImGui.TextColored(
            audio.IsDeviceReady ? new Vector4(0.3f, 0.9f, 0.55f, 1f) : new Vector4(0.95f, 0.45f, 0.35f, 1f),
            audio.IsDeviceReady ? "Raylib AudioDevice: READY (Real .wav/.ogg/.mp3 Playback)" : "Raylib AudioDevice: UNAVAILABLE (Headless)");
        ImGui.SameLine(0, 20);
        if (ImGui.Button("Rescan assets/audio/"))
        {
            audio.RefreshAudioLibrary();
        }
        ImGui.SameLine();
        if (ImGui.Button("Stop All Audio"))
        {
            audio.StopAll();
        }

        ImGui.Separator();
        string[] cats = { "All", "BGM (Music)", "BGS (Ambient)", "SFX (Effects)" };
        for (int i = 0; i < cats.Length; i++)
        {
            if (i > 0) ImGui.SameLine();
            bool active = _audioCatFilter == i;
            if (active) ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.22f, 0.48f, 0.85f, 1f));
            if (ImGui.Button(cats[i])) { _audioCatFilter = i; _selectedAudioIdx = 0; }
            if (active) ImGui.PopStyleColor();
        }

        var filtered = audio.ProjectAudioFiles.Where(a => _audioCatFilter switch
        {
            1 => a.Category == "bgm",
            2 => a.Category == "bgs",
            3 => a.Category == "sfx",
            _ => true
        }).ToList();

        ImGui.Spacing();
        ImGui.Columns(2, "AudioLibCols", true);
        ImGui.SetColumnWidth(0, 380);

        ImGui.BeginChild("AudioListChild", new Vector2(0, 340), ImGuiChildFlags.Border);
        if (filtered.Count == 0)
        {
            ImGui.TextDisabled("No .wav / .ogg / .mp3 files found in assets/audio/.");
        }
        else
        {
            _selectedAudioIdx = Math.Clamp(_selectedAudioIdx, 0, filtered.Count - 1);
            for (int i = 0; i < filtered.Count; i++)
            {
                var item = filtered[i];
                bool isPlaying = string.Equals(audio.CurrentPreviewPath, item.RelativePath, StringComparison.OrdinalIgnoreCase);
                string prefix = isPlaying ? "[PLAYING] " : "";
                if (ImGui.Selectable($"{prefix}[{item.Category.ToUpperInvariant()}] {item.FileName} ({item.SizeBytes / 1024.0:0.0} KB)##aud_{i}", _selectedAudioIdx == i))
                {
                    _selectedAudioIdx = i;
                }
            }
        }
        ImGui.EndChild();

        ImGui.NextColumn();
        if (filtered.Count > 0)
        {
            var sel = filtered[Math.Clamp(_selectedAudioIdx, 0, filtered.Count - 1)];
            ImGui.Text($"File: {sel.FileName}");
            ImGui.TextDisabled($"Path: {sel.RelativePath}");
            ImGui.TextDisabled($"Category: {sel.Category.ToUpperInvariant()} | Size: {sel.SizeBytes:N0} bytes");
            ImGui.Separator();

            ImGui.SliderFloat("Preview Volume", ref _audioPreviewVol, 0f, 1f);
            ImGui.Checkbox("Loop Track", ref _audioPreviewLoop);
            ImGui.Spacing();

            if (ImGui.Button("Play / Stream Preview", new Vector2(180, 30)))
            {
                if (sel.Category == "sfx" && !_audioPreviewLoop)
                    audio.PlaySe(sel.RelativePath, _audioPreviewVol);
                else
                    audio.PlayPreview(sel.RelativePath, _audioPreviewLoop, _audioPreviewVol);
            }
            ImGui.SameLine();
            if (ImGui.Button("Stop Preview", new Vector2(120, 30)))
            {
                audio.StopPreview();
            }

            if (!string.IsNullOrEmpty(audio.CurrentPreviewPath))
            {
                ImGui.Spacing();
                ImGui.TextColored(new Vector4(0.35f, 0.9f, 0.65f, 1f), $"Now Streaming: {audio.CurrentPreviewPath}");
            }
        }
        ImGui.Columns(1);
    }

    public bool DrawIconPickerPopup(string popupId, ref int currentIndex)
    {
        bool changed = false;
        if (ImGui.BeginPopup(popupId))
        {
            int cols = 8;
            int rows = 4;
            for (int r = 0; r < rows; r++)
            {
                for (int c = 0; c < cols; c++)
                {
                    int idx = r * cols + c;
                    if (c > 0) ImGui.SameLine();
                    var uv0 = new Vector2((c * 32f) / IconSetTexture.Width, (r * 32f) / IconSetTexture.Height);
                    var uv1 = new Vector2(((c + 1) * 32f) / IconSetTexture.Width, ((r + 1) * 32f) / IconSetTexture.Height);
                    if (ImGui.ImageButton($"##pick_{idx}", new IntPtr(IconSetTexture.Id), new Vector2(28, 28), uv0, uv1))
                    {
                        currentIndex = idx;
                        changed = true;
                        ImGui.CloseCurrentPopup();
                    }
                }
            }
            ImGui.EndPopup();
        }
        return changed;
    }

    private static Texture2D LoadOrGenerateSheet(string path, int w, int h, int cellW, int cellH, bool isTileset)
    {
        if (File.Exists(path))
            return Raylib.LoadTexture(path);

        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

        Image img = Raylib.GenImageColor(w, h, new Color(24, 30, 42, 255));
        int cols = w / cellW;
        int rows = h / cellH;
        for (int r = 0; r < rows; r++)
        {
            for (int c = 0; c < cols; c++)
            {
                int idx = r * cols + c;
                byte cr = (byte)((idx * 53 + (isTileset ? 40 : 90)) % 200 + 40);
                byte cg = (byte)((idx * 97 + 60) % 190 + 45);
                byte cb = (byte)((idx * 31 + 110) % 180 + 50);
                Raylib.ImageDrawRectangle(ref img, c * cellW + 2, r * cellH + 2, cellW - 4, cellH - 4, new Color(cr, cg, cb, (byte)255));
                Raylib.ImageDrawRectangleLines(new Rectangle(c * cellW, r * cellH, cellW, cellH), 1, new Color(15, 23, 42, 255), ref img);
            }
        }
        Raylib.ExportImage(img, path);
        Texture2D tex = Raylib.LoadTextureFromImage(img);
        Raylib.UnloadImage(img);
        return tex;
    }

    public void Dispose()
    {
        Raylib.UnloadTexture(IconSetTexture);
        Raylib.UnloadTexture(SpriteSheetTexture);
        Raylib.UnloadTexture(TilesetTexture);
        foreach (var t in VfxTextures.Values) Raylib.UnloadTexture(t);
        VfxTextures.Clear();
        foreach (var t in ImportedTilesetTextures.Values) Raylib.UnloadTexture(t);
        ImportedTilesetTextures.Clear();
    }

    private static TilesetMetaData CreateDefaultTilesetMeta() => new()
    {
        Tiles = new()
        {
            new() { TileId = 0, Name = "Meadow Grass", Passable = true, TerrainTag = "Nature", AutoTileGroup = 1 },
            new() { TileId = 1, Name = "Dirt Road", Passable = true, TerrainTag = "Road", AutoTileGroup = 2 },
            new() { TileId = 2, Name = "Deep Water", Passable = false, TerrainTag = "Water", AutoTileGroup = 3, CollisionBitmask = 15, Animated = true, AnimFps = 3f, AnimColors = new() { "#2b6cb0", "#3182ce", "#2563eb", "#38bdf8" } },
            new() { TileId = 3, Name = "Stone Wall", Passable = false, TerrainTag = "Wall", AutoTileGroup = 4, CollisionBitmask = 15 },
            new() { TileId = 4, Name = "Wood Planks", Passable = true, TerrainTag = "Interior", AutoTileGroup = 5 },
        }
    };

    private static SpriteMetaFile CreateDefaultSpriteMeta() => new()
    {
        Clips = new()
        {
            new() { ClipId = "clip_hero_idle", Name = "Hero Idle", SpriteId = "spr_player", StartFrame = 0, EndFrame = 3, Fps = 6, Loop = true },
            new()
            {
                ClipId = "clip_hero_slash",
                Name = "Hero 3-Frame Slash",
                SpriteId = "spr_player",
                StartFrame = 0,
                EndFrame = 3,
                Fps = 12,
                Loop = false,
                FrameEvents = new()
                {
                    new() { FrameIndex = 1, SfxPath = "assets/audio/sfx/dash.wav", SfxVolume = 0.45f },
                    new() { FrameIndex = 2, Hitbox = new FrameBoxRect { X = 20, Y = 4, Width = 26, Height = 24 }, Hurtbox = new FrameBoxRect { X = 4, Y = 3, Width = 22, Height = 26 }, SfxPath = "assets/audio/sfx/slash.wav", SfxVolume = 0.9f, ParticlePresetId = "fx_arcane_nova", ParticleOffsetX = 22, DamageMultiplier = 1.25f }
                }
            },
            new() { ClipId = "clip_slime_idle", Name = "Slime Bounce", SpriteId = "spr_slime", StartFrame = 4, EndFrame = 7, Fps = 8, Loop = true },
            new() { ClipId = "clip_totem_fire", Name = "Totem Pulse", SpriteId = "spr_totem", StartFrame = 0, EndFrame = 2, Fps = 4, Loop = true },
        }
    };
}
