import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Disc,
  FastForward,
  Film,
  FolderOpen,
  FolderTree,
  Grid,
  Layers,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  AnimationClipMeta,
  AudioAssetEntry,
  IconSheetConfig,
  Sprite2DAsset,
  TilesetData,
} from '../types/engine';
import { webAudioManager } from '../utils/audioManager';
import { apiFetch } from '../utils/apiClient';
import {
  ProjectAssetFileEntry,
  RESOURCE_DIR_STRUCTURE,
  normalizeAssetPath,
  resolveAssetPreviewUrl,
  toGodotResUri,
} from '../utils/assetPaths';
import {
  measureImageDimensions,
  resolveTilesetImageSrc,
  sliceTilesetFromDimensions,
  uploadTilesetImageFile,
} from '../utils/tilesetHelpers';
import { ICON_META } from '../utils/phase2Helpers';
import { BUILT_IN_ICON_SHEETS } from '../data/builtInVisualAssets';
import { IconGlyph } from './DatabaseModal';

export type ResourceManagerSubTab = 'icons' | 'clips' | 'tileset' | 'audio' | 'assets';

interface ResourceManagerTabProps {
  activeFolderName: string;
  initialSubTab?: ResourceManagerSubTab;
  onSubTabChange?: (tab: ResourceManagerSubTab) => void;
  iconSheet: IconSheetConfig;
  clips: AnimationClipMeta[];
  sprites: Sprite2DAsset[];
  tilesets: TilesetData[];
  onChangeIconSheet: (next: IconSheetConfig) => void;
  onChangeClips: (next: AnimationClipMeta[]) => void;
  onChangeTilesets: (next: TilesetData[]) => void;
}

export const ResourceManagerTab: React.FC<ResourceManagerTabProps> = ({
  activeFolderName,
  initialSubTab,
  onSubTabChange,
  iconSheet,
  clips,
  sprites,
  tilesets,
  onChangeIconSheet,
  onChangeClips,
  onChangeTilesets,
}) => {
  const [subTab, setSubTabState] = useState<ResourceManagerSubTab>(initialSubTab ?? 'icons');
  const setSubTab = (tab: ResourceManagerSubTab) => {
    setSubTabState(tab);
    onSubTabChange?.(tab);
  };

  useEffect(() => {
    if (initialSubTab && initialSubTab !== subTab) {
      setSubTabState(initialSubTab);
    }
  }, [initialSubTab]);

  const [assetFiles, setAssetFiles] = useState<ProjectAssetFileEntry[]>([]);
  const [assetFolderTree, setAssetFolderTree] = useState<string[]>([]);
  const [assetUploadCat, setAssetUploadCat] = useState<'tilesets' | 'sprites' | 'vfx' | 'icons' | 'pictures'>('tilesets');
  const [assetTreeMsg, setAssetTreeMsg] = useState<string | null>(null);
  const [selectedIconIdx, setSelectedIconIdx] = useState(4);
  const [copiedIconJson, setCopiedIconJson] = useState(false);

  // Audio Library & Preview state
  const [audioFiles, setAudioFiles] = useState<AudioAssetEntry[]>([]);
  const [audioCatFilter, setAudioCatFilter] = useState<'all' | 'bgm' | 'bgs' | 'sfx'>('all');
  const [uploadCategory, setUploadCategory] = useState<'bgm' | 'bgs' | 'sfx'>('bgm');
  const [audioPreviewLoop, setAudioPreviewLoop] = useState(true);
  const [audioPreviewVol, setAudioPreviewVol] = useState(0.85);
  const [playingTrackPath, setPlayingTrackPath] = useState<string | null>(
    () => webAudioManager.getStatus().currentPreviewPath
  );
  const [audioMessage, setAudioMessage] = useState<string | null>(null);
  const [copiedAudioPath, setCopiedAudioPath] = useState<string | null>(null);

  // Dedicated Audio Cue & SFX Player Deck state
  const [selectedDeckTrack, setSelectedDeckTrack] = useState<AudioAssetEntry | null>(null);
  const [deckPlaybackRate, setDeckPlaybackRate] = useState<number>(1.0);
  const [deckRandomPitch, setDeckRandomPitch] = useState<boolean>(false);
  const [deckCurrentTime, setDeckCurrentTime] = useState<number>(0);
  const [deckDuration, setDeckDuration] = useState<number>(0);
  const [deckIsPaused, setDeckIsPaused] = useState<boolean>(false);
  const [lastTriggeredCue, setLastTriggeredCue] = useState<string | null>(null);
  const [bgmOverlayActive, setBgmOverlayActive] = useState<boolean>(false);
  const [bgmOverlayTrack, setBgmOverlayTrack] = useState<string>('assets/audio/bgm/forest_theme.wav');
  const [audioSearchQuery, setAudioSearchQuery] = useState<string>('');
  const [comboRunning, setComboRunning] = useState<boolean>(false);
  const visualizerCanvasRef = React.useRef<HTMLCanvasElement | null>(null);

  // Animation Clip Editor state
  const [selectedClipIdx, setSelectedClipIdx] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [previewFrame, setPreviewFrame] = useState(0);

  // Tileset Collider state
  const [selectedTilesetIdx, setSelectedTilesetIdx] = useState(0);
  const [selectedTileId, setSelectedTileId] = useState(0);
  const [tilesetMsg, setTilesetMsg] = useState<string | null>(null);
  const [tilesetDims, setTilesetDims] = useState<{ width: number; height: number } | null>(null);

  const cuePulseRef = React.useRef<number>(0);

  const loadAudioFiles = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/projects/${encodeURIComponent(activeFolderName)}/audio-files`);
      const data = (await res.json()) as { ok?: boolean; files?: AudioAssetEntry[] };
      if (data.ok && Array.isArray(data.files)) {
        setAudioFiles(data.files);
        setSelectedDeckTrack((prev) => prev ?? data.files![0] ?? null);
        const firstBgm = data.files.find((f) => f.category === 'bgm');
        if (firstBgm) {
          setBgmOverlayTrack((prev) =>
            data.files!.some((f) => f.relativePath === prev) ? prev : firstBgm.relativePath
          );
        }
      }
    } catch {
      // Ignore network errors cleanly
    }
  }, [activeFolderName]);

  const loadAssetTree = useCallback(async () => {
    try {
      const res = await apiFetch(
        `/api/projects/${encodeURIComponent(activeFolderName)}/assets-tree`
      );
      const data = (await res.json()) as {
        ok?: boolean;
        files?: ProjectAssetFileEntry[];
        tree?: string[];
      };
      if (data.ok && Array.isArray(data.files)) {
        setAssetFiles(data.files);
      }
      if (data.ok && Array.isArray(data.tree)) {
        setAssetFolderTree(data.tree);
      }
    } catch {
      // Ignore network errors cleanly
    }
  }, [activeFolderName]);

  useEffect(() => {
    loadAudioFiles();
    loadAssetTree();
    const unsub = webAudioManager.subscribe(() => {
      const status = webAudioManager.getStatus();
      setPlayingTrackPath(status.currentPreviewPath);
      const el = webAudioManager.getPreviewElement();
      setDeckIsPaused(Boolean(el?.paused));
    });
    return () => {
      unsub();
      webAudioManager.stopAll();
    };
  }, [loadAudioFiles, loadAssetTree]);

  const handleUploadImageAsset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = String(reader.result || '');
      try {
        const res = await apiFetch(
          `/api/projects/${encodeURIComponent(activeFolderName)}/upload-asset`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              category: assetUploadCat,
              fileName: file.name,
              base64Data,
            }),
          }
        );
        const data = (await res.json()) as {
          ok?: boolean;
          relativePath?: string;
          godotUri?: string;
          error?: string;
        };
        if (res.ok && data.ok && data.relativePath) {
          setAssetTreeMsg(
            `Uploaded ${data.relativePath} (${data.godotUri ?? toGodotResUri(data.relativePath)})`
          );
          await loadAssetTree();
        } else {
          setAssetTreeMsg(data.error || 'Upload failed.');
        }
      } catch {
        setAssetTreeMsg('Failed to upload image asset.');
      }
    };
    reader.readAsDataURL(file);
  };

  // Poll preview element playback time/duration for seekbar
  useEffect(() => {
    if (subTab !== 'audio') return;
    const timer = window.setInterval(() => {
      const el = webAudioManager.getPreviewElement();
      if (el) {
        setDeckCurrentTime(Number.isFinite(el.currentTime) ? el.currentTime : 0);
        setDeckDuration(Number.isFinite(el.duration) ? el.duration : 0);
        setDeckIsPaused(el.paused);
      } else {
        setDeckCurrentTime(0);
        setDeckDuration(0);
        setDeckIsPaused(false);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [subTab]);

  // Waveform / Spectrum visualizer loop for the Audio Cue Player
  useEffect(() => {
    if (subTab !== 'audio') return;
    let rafId = 0;
    let phase = 0;
    const draw = () => {
      const canvas = visualizerCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          ctx.fillStyle = '#070C18';
          ctx.fillRect(0, 0, w, h);

          // Center baseline
          ctx.strokeStyle = 'rgba(51, 65, 85, 0.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          const isDeckPlaying = Boolean(playingTrackPath && !deckIsPaused);
          const isActive = isDeckPlaying || bgmOverlayActive || cuePulseRef.current > 0.02;
          if (cuePulseRef.current > 0) {
            cuePulseRef.current = Math.max(0, cuePulseRef.current * 0.91);
          }

          phase += isActive ? 0.08 * Math.max(0.5, deckPlaybackRate) : 0.015;
          const barCount = 44;
          const barGap = 3;
          const barW = Math.max(2, (w - barGap * (barCount - 1)) / barCount);

          for (let i = 0; i < barCount; i++) {
            const norm = i / barCount;
            const wave =
              Math.sin(phase * 1.9 + i * 0.42) * 0.45 +
              Math.cos(phase * 2.7 - i * 0.25) * 0.35 +
              0.2;
            const envelope = Math.sin(norm * Math.PI);
            const energy = isDeckPlaying
              ? Math.max(0.18, Math.abs(wave) * audioPreviewVol * (0.6 + 0.4 * envelope))
              : bgmOverlayActive
                ? Math.max(0.12, Math.abs(wave) * 0.55 * envelope)
                : 0.06;
            const cueBoost = cuePulseRef.current * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.65 + phase)));
            const amp = Math.min(0.95, energy + cueBoost);
            const barH = Math.max(3, amp * (h - 10));
            const x = i * (barW + barGap);
            const y = (h - barH) * 0.5;

            if (cuePulseRef.current > 0.15) {
              ctx.fillStyle = '#fbbf24';
            } else if (isDeckPlaying) {
              ctx.fillStyle = selectedDeckTrack?.category === 'sfx' ? '#34d399' : '#38bdf8';
            } else if (bgmOverlayActive) {
              ctx.fillStyle = '#818cf8';
            } else {
              ctx.fillStyle = '#1e293b';
            }
            ctx.fillRect(x, y, barW, barH);
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    subTab,
    playingTrackPath,
    deckIsPaused,
    bgmOverlayActive,
    audioPreviewVol,
    deckPlaybackRate,
    selectedDeckTrack,
  ]);

  const formatAudioTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const triggerAudioCue = (track: AudioAssetEntry) => {
    const jitter = deckRandomPitch ? 0.88 + Math.random() * 0.24 : 1.0;
    const rate = Math.max(0.5, Math.min(2.0, deckPlaybackRate * jitter));
    webAudioManager.playSfxWithPitch(track.relativePath, audioPreviewVol, rate);
    cuePulseRef.current = 1.0;
    setLastTriggeredCue(track.relativePath);
  };

  const playDeckTrack = (track: AudioAssetEntry) => {
    setSelectedDeckTrack(track);
    setDeckIsPaused(false);
    const shouldLoop = track.category !== 'sfx' ? audioPreviewLoop : false;
    webAudioManager.previewTrack(track.relativePath, shouldLoop, audioPreviewVol, deckPlaybackRate);
    if (track.category === 'sfx') {
      cuePulseRef.current = 1.0;
      setLastTriggeredCue(track.relativePath);
    }
  };

  const toggleBgmOverlay = () => {
    if (bgmOverlayActive) {
      webAudioManager.stopBgm();
      setBgmOverlayActive(false);
    } else if (bgmOverlayTrack) {
      webAudioManager.playBgm(bgmOverlayTrack, Math.max(0.15, audioPreviewVol * 0.7), 0.4);
      setBgmOverlayActive(true);
    }
  };

  const runCombatComboCueTest = () => {
    if (comboRunning) return;
    const sfxList = audioFiles.filter((a) => a.category === 'sfx');
    if (sfxList.length === 0) return;
    setComboRunning(true);
    const preferredOrder = ['dash', 'slash', 'fire_cast', 'heal', 'chime', 'chest_open'];
    const ordered: AudioAssetEntry[] = [];
    for (const key of preferredOrder) {
      const found = sfxList.find((s) => s.fileName.toLowerCase().includes(key));
      if (found) ordered.push(found);
    }
    const sequence = (ordered.length > 0 ? ordered : sfxList).slice(0, 4);
    sequence.forEach((cue, idx) => {
      window.setTimeout(() => {
        triggerAudioCue(cue);
        if (idx === sequence.length - 1) {
          setComboRunning(false);
        }
      }, idx * 240);
    });
  };

  const handleUploadAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/\.(wav|ogg|mp3)$/i.test(file.name)) {
      setAudioMessage('Supported audio formats: .wav, .ogg, .mp3');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        const res = await apiFetch(
          `/api/projects/${encodeURIComponent(activeFolderName)}/upload-audio`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              category: uploadCategory,
              fileName: file.name,
              base64Data: reader.result,
            }),
          }
        );
        const data = (await res.json()) as {
          ok?: boolean;
          entry?: AudioAssetEntry;
          files?: AudioAssetEntry[];
          error?: string;
        };
        if (data.ok && data.files) {
          setAudioFiles(data.files);
          setAudioMessage(`Uploaded ${data.entry?.relativePath}`);
        } else {
          setAudioMessage(data.error || 'Failed to upload audio file.');
        }
      } catch {
        setAudioMessage('Upload request failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const activeClip = clips[selectedClipIdx] ?? clips[0];
  const safeTilesetIdx =
    tilesets.length === 0 ? 0 : Math.min(selectedTilesetIdx, tilesets.length - 1);
  const activeTileset = tilesets[safeTilesetIdx];
  const activeTilesetImgSrc = resolveTilesetImageSrc(activeFolderName, activeTileset);
  const selectedTile =
    activeTileset?.tiles.find((t) => t.id === selectedTileId) ?? activeTileset?.tiles[0];

  useEffect(() => {
    let mounted = true;
    if (!activeTilesetImgSrc) {
      setTilesetDims(null);
      return;
    }
    void measureImageDimensions(activeTilesetImgSrc).then((dims) => {
      if (mounted) setTilesetDims(dims);
    });
    return () => {
      mounted = false;
    };
  }, [activeTilesetImgSrc]);

  const handleLoadExternalTilesetImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const uploaded = await uploadTilesetImageFile(activeFolderName, file);
      const baseSet: TilesetData = activeTileset ?? {
        id: `tileset_${tilesets.length + 1}`,
        name: file.name.replace(/\.[^.]+$/, '') || 'Tileset',
        tileSize: 32,
        tiles: [],
      };
      const updated =
        uploaded.width > 0 && uploaded.height > 0
          ? sliceTilesetFromDimensions(
              {
                ...baseSet,
                imagePath: uploaded.relativePath,
                customImageUrl: uploaded.dataUrl,
              },
              uploaded.width,
              uploaded.height,
              baseSet.tileSize
            )
          : {
              ...baseSet,
              imagePath: uploaded.relativePath,
              customImageUrl: uploaded.dataUrl,
            };

      if (!activeTileset) {
        onChangeTilesets([...tilesets, updated]);
        setSelectedTilesetIdx(tilesets.length);
      } else {
        onChangeTilesets(
          tilesets.map((ts, idx) => (idx === safeTilesetIdx ? updated : ts))
        );
      }
      setTilesetMsg(
        `Loaded ${uploaded.godotUri} (${uploaded.width}x${uploaded.height}px, ${updated.tiles.length} tiles)`
      );
      await loadAssetTree();
    } catch {
      setTilesetMsg('Failed to load tileset image.');
    }
  };

  const handleLinkAssetFileToTileset = async (rawPath: string) => {
    const normalized = normalizeAssetPath(rawPath);
    if (!normalized) return;
    const baseSet: TilesetData = activeTileset ?? {
      id: `tileset_${tilesets.length + 1}`,
      name: normalized.split('/').pop()?.replace(/\.[^.]+$/, '') || 'Tileset',
      tileSize: 32,
      tiles: [],
    };
    const candidate: TilesetData = {
      ...baseSet,
      imagePath: normalized,
      customImageUrl: undefined,
    };
    const src = resolveTilesetImageSrc(activeFolderName, candidate);
    const dims = src ? await measureImageDimensions(src) : null;
    const finalSet =
      dims && dims.width > 0 && dims.height > 0
        ? sliceTilesetFromDimensions(candidate, dims.width, dims.height, candidate.tileSize)
        : candidate;

    if (!activeTileset) {
      onChangeTilesets([...tilesets, finalSet]);
      setSelectedTilesetIdx(tilesets.length);
    } else {
      onChangeTilesets(
        tilesets.map((ts, idx) => (idx === safeTilesetIdx ? finalSet : ts))
      );
    }
    setTilesetMsg(`Linked ${toGodotResUri(normalized)} (${finalSet.tiles.length} tiles)`);
  };

  useEffect(() => {
    if (!previewPlaying || !activeClip || subTab !== 'clips') return;
    const frameCount = Math.max(1, activeClip.endFrame - activeClip.startFrame + 1);
    const intervalMs = Math.max(40, Math.round(1000 / Math.max(1, activeClip.fps)));
    const timer = window.setInterval(() => {
      setPreviewFrame((prev) => {
        const next = prev + 1;
        if (next >= activeClip.startFrame + frameCount) {
          return activeClip.loop ? activeClip.startFrame : activeClip.endFrame;
        }
        return Math.max(activeClip.startFrame, next);
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [previewPlaying, activeClip, subTab]);

  const handleUploadIconSheet = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeIconSheet({
          ...iconSheet,
          sheetPath: `assets/icons/${file.name}`,
          customImageUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const updateClip = (patch: Partial<AnimationClipMeta>) => {
    onChangeClips(
      clips.map((c, idx) => (idx === selectedClipIdx ? { ...c, ...patch } : c))
    );
  };

  const handleAddClip = () => {
    const idx = clips.length + 1;
    const created: AnimationClipMeta = {
      clipId: `clip_custom_${idx}`,
      name: `New Clip ${idx}`,
      spriteId: sprites[0]?.id ?? '',
      startFrame: 0,
      endFrame: 3,
      fps: 6,
      loop: true,
    };
    onChangeClips([...clips, created]);
    setSelectedClipIdx(clips.length);
  };

  const toggleTilePassable = (tileId: number) => {
    if (!activeTileset) return;
    onChangeTilesets(
      tilesets.map((ts, idx) =>
        idx !== safeTilesetIdx
          ? ts
          : {
              ...ts,
              tiles: ts.tiles.map((t) =>
                t.id === tileId
                  ? {
                      ...t,
                      passable: !t.passable,
                      collisionBitmask: !t.passable ? 0 : 15,
                    }
                  : t
              ),
            }
      )
    );
  };

  const updateTileMeta = (
    tileId: number,
    patch: Partial<TilesetData['tiles'][number]>
  ) => {
    onChangeTilesets(
      tilesets.map((ts, idx) =>
        idx !== safeTilesetIdx
          ? ts
          : {
              ...ts,
              tiles: ts.tiles.map((t) => (t.id === tileId ? { ...t, ...patch } : t)),
            }
      )
    );
  };

  const matchedSprite =
    sprites.find((s) => s.id === activeClip?.spriteId) ?? sprites[0];
  const relativeFrame = activeClip
    ? Math.max(0, previewFrame - activeClip.startFrame)
    : 0;

  return (
    <div className="flex-1 overflow-y-auto bg-[#080D1A] p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header & Sub-tab Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#131B2E] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Asset, Animation & Tileset Resource Manager
            </h2>
            <p className="text-xs text-slate-400">
              Syncs Icon Slicer, .meta.json Animation Clips, and O/X Tileset Colliders with Map & Database editors
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-800 bg-[#0B1120] p-1">
            {(
              [
                { id: 'icons', label: 'Icon Sheet', Icon: Grid },
                { id: 'clips', label: 'VFX & Clips', Icon: Film },
                { id: 'tileset', label: 'Tileset Collider', Icon: Shield },
                { id: 'audio', label: 'Sfx & Audio', Icon: Music },
                { id: 'assets', label: 'res:// / img / assets', Icon: FolderTree },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setSubTab(id)}
                className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subTab === id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 1. TEXTURE & ICON SLICER */}
        {subTab === 'icons' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-[#131B2E] p-5 text-xs lg:col-span-2">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-slate-100">
                  Sliced Icon Grid ({iconSheet.columns} x {iconSheet.rows})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {BUILT_IN_ICON_SHEETS.map((preset) => {
                    const isActive =
                      (preset.customImageUrl && iconSheet.customImageUrl === preset.customImageUrl) ||
                      (!preset.customImageUrl && !iconSheet.customImageUrl);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onChangeIconSheet({
                            sheetPath: preset.sheetPath,
                            customImageUrl: preset.customImageUrl,
                            columns: preset.columns,
                            rows: preset.rows,
                            cellWidth: preset.cellWidth,
                            cellHeight: preset.cellHeight,
                          });
                          setSelectedIconIdx(0);
                        }}
                        title={preset.description}
                        className={`whitespace-nowrap rounded border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                          isActive
                            ? 'border-sky-500 bg-sky-600/20 text-sky-200'
                            : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  <label className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-700">
                    <Upload className="h-3.5 w-3.5" />
                    Load Sheet
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      onChange={handleUploadIconSheet}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {iconSheet.customImageUrl ? (
                <div
                  className="grid gap-1 rounded border border-slate-800 bg-[#0B1120] p-3"
                  style={{
                    gridTemplateColumns: `repeat(${iconSheet.columns}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: iconSheet.columns * iconSheet.rows }).map((_, idx) => {
                    const col = idx % iconSheet.columns;
                    const row = Math.floor(idx / iconSheet.columns);
                    const bgX =
                      iconSheet.columns > 1
                        ? (col / (iconSheet.columns - 1)) * 100
                        : 0;
                    const bgY =
                      iconSheet.rows > 1 ? (row / (iconSheet.rows - 1)) * 100 : 0;
                    return (
                      <button
                        key={idx}
                        onClick={() => setSelectedIconIdx(idx)}
                        className={`relative aspect-square rounded border transition-all ${
                          selectedIconIdx === idx
                            ? 'border-blue-400 ring-2 ring-blue-500'
                            : 'border-slate-800 hover:border-slate-600'
                        }`}
                        style={{
                          backgroundImage: `url(${iconSheet.customImageUrl})`,
                          backgroundSize: `${iconSheet.columns * 100}% ${iconSheet.rows * 100}%`,
                          backgroundPosition: `${bgX}% ${bgY}%`,
                          imageRendering: 'pixelated',
                        }}
                      >
                        <span className="absolute right-1 bottom-0.5 font-mono text-[9px] text-white drop-shadow">
                          {idx}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div
                  className="grid gap-2 rounded border border-slate-800 bg-[#0B1120] p-4"
                  style={{
                    gridTemplateColumns: `repeat(${iconSheet.columns}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: iconSheet.columns * iconSheet.rows }).map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedIconIdx(idx)}
                      className={`flex flex-col items-center justify-center gap-1 rounded border p-2 transition-colors ${
                        selectedIconIdx === idx
                          ? 'border-blue-500 bg-blue-600/20'
                          : 'border-slate-800 bg-[#0F172A] hover:border-slate-600'
                      }`}
                    >
                      <IconGlyph index={idx} size={32} />
                      <span className="font-mono text-[10px] text-slate-400">#{idx}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5 text-xs">
              <div className="font-semibold text-slate-100">Slice Settings & Reference</div>

              <div>
                <label className="mb-1 block text-slate-400">Sheet Path</label>
                <input
                  type="text"
                  value={iconSheet.sheetPath}
                  onChange={(e) =>
                    onChangeIconSheet({ ...iconSheet, sheetPath: e.target.value })
                  }
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Cell Width (px)</label>
                  <input
                    type="number"
                    value={iconSheet.cellWidth}
                    onChange={(e) =>
                      onChangeIconSheet({
                        ...iconSheet,
                        cellWidth: Math.max(8, Number(e.target.value) || 32),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Cell Height (px)</label>
                  <input
                    type="number"
                    value={iconSheet.cellHeight}
                    onChange={(e) =>
                      onChangeIconSheet({
                        ...iconSheet,
                        cellHeight: Math.max(8, Number(e.target.value) || 32),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Columns</label>
                  <input
                    type="number"
                    value={iconSheet.columns}
                    onChange={(e) =>
                      onChangeIconSheet({
                        ...iconSheet,
                        columns: Math.max(1, Math.min(16, Number(e.target.value) || 8)),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Rows</label>
                  <input
                    type="number"
                    value={iconSheet.rows}
                    onChange={(e) =>
                      onChangeIconSheet({
                        ...iconSheet,
                        rows: Math.max(1, Math.min(16, Number(e.target.value) || 4)),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>

              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5">
                <div className="mb-2 flex items-center gap-3">
                  {iconSheet.customImageUrl ? (
                    <div
                      className="h-10 w-10 shrink-0 rounded border border-slate-700 bg-[#0B1120]"
                      style={{
                        backgroundImage: `url(${iconSheet.customImageUrl})`,
                        backgroundSize: `${iconSheet.columns * 100}% ${iconSheet.rows * 100}%`,
                        backgroundPosition: `${
                          iconSheet.columns > 1
                            ? ((selectedIconIdx % iconSheet.columns) / (iconSheet.columns - 1)) * 100
                            : 0
                        }% ${
                          iconSheet.rows > 1
                            ? (Math.floor(selectedIconIdx / iconSheet.columns) / (iconSheet.rows - 1)) * 100
                            : 0
                        }%`,
                        imageRendering: 'pixelated',
                      }}
                    />
                  ) : (
                    <IconGlyph index={selectedIconIdx} size={40} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-slate-100">
                      {iconSheet.customImageUrl
                        ? `Sheet Cell #${selectedIconIdx}`
                        : ICON_META[selectedIconIdx % ICON_META.length].name}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      Index #{selectedIconIdx}
                    </div>
                  </div>
                  {iconSheet.customImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeIconSheet({
                          sheetPath: 'assets/icons/iconset.png',
                          customImageUrl: undefined,
                          columns: 8,
                          rows: 6,
                          cellWidth: 32,
                          cellHeight: 32,
                        })
                      }
                      className="flex shrink-0 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                      title="Reset to built-in 48-icon vector set"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                </div>
                <pre className="overflow-x-auto rounded bg-slate-950 p-2 font-mono text-[11px] text-blue-300">
                  {JSON.stringify({ sheet: iconSheet.sheetPath, index: selectedIconIdx })}
                </pre>
                <button
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      JSON.stringify({ sheet: iconSheet.sheetPath, index: selectedIconIdx })
                    );
                    setCopiedIconJson(true);
                    setTimeout(() => setCopiedIconJson(false), 1500);
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded bg-slate-800 py-1.5 font-medium text-slate-200 hover:bg-slate-700"
                >
                  {copiedIconJson ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedIconJson ? 'Copied IconRef JSON' : 'Copy IconRef JSON'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. ANIMATION CLIP EDITOR */}
        {subTab === 'clips' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-[#131B2E] p-4 text-xs">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-semibold text-slate-100">Animation Clips</span>
                <button
                  onClick={handleAddClip}
                  className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-500"
                >
                  <Plus className="h-3 w-3" />
                  New Clip
                </button>
              </div>
              <div className="space-y-1.5">
                {clips.map((c, idx) => (
                  <button
                    key={c.clipId}
                    onClick={() => {
                      setSelectedClipIdx(idx);
                      setPreviewFrame(c.startFrame);
                    }}
                    className={`flex w-full items-center justify-between rounded px-3 py-2 text-left transition-colors ${
                      idx === selectedClipIdx
                        ? 'bg-blue-600/20 text-blue-200 ring-1 ring-blue-500'
                        : 'bg-[#0F172A] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-medium">{c.name}</div>
                      <div className="font-mono text-[10px] text-slate-500">{c.clipId}</div>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {c.fps} FPS
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {!activeClip && (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#131B2E] p-10 text-center text-xs text-slate-400 lg:col-span-2">
                <p className="mb-3">No animation clips defined yet.</p>
                <button
                  type="button"
                  onClick={handleAddClip}
                  className="flex items-center gap-1.5 rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create First Animation Clip
                </button>
              </div>
            )}
            {activeClip && (
              <div className="grid grid-cols-1 gap-5 rounded-lg border border-slate-800 bg-[#131B2E] p-5 text-xs md:grid-cols-2 lg:col-span-2">
                {/* Clip Parameters */}
                <div className="space-y-4">
                  <div className="font-semibold text-slate-100">Clip Settings (.meta.json)</div>
                  <div>
                    <label className="mb-1 block text-slate-400">Clip Name</label>
                    <input
                      type="text"
                      value={activeClip.name}
                      onChange={(e) => updateClip({ name: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Source Sprite2D Sheet</label>
                    <select
                      value={activeClip.spriteId}
                      onChange={(e) => updateClip({ spriteId: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                    >
                      {sprites.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name} ({sp.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-slate-400">Start Frame</label>
                      <input
                        type="number"
                        min={0}
                        max={7}
                        value={activeClip.startFrame}
                        onChange={(e) =>
                          updateClip({
                            startFrame: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">End Frame</label>
                      <input
                        type="number"
                        min={activeClip.startFrame}
                        max={7}
                        value={activeClip.endFrame}
                        onChange={(e) =>
                          updateClip({
                            endFrame: Math.max(
                              activeClip.startFrame,
                              Number(e.target.value) || activeClip.startFrame
                            ),
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">FPS</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={activeClip.fps}
                        onChange={(e) =>
                          updateClip({ fps: Math.max(1, Number(e.target.value) || 6) })
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={activeClip.loop}
                      onChange={(e) => updateClip({ loop: e.target.checked })}
                      className="accent-blue-500"
                    />
                    Loop Animation
                  </label>
                </div>

                {/* Live Preview */}
                <div className="flex flex-col items-center justify-between rounded border border-slate-800 bg-[#0F172A] p-4">
                  <div className="flex w-full items-center justify-between">
                    <span className="font-semibold text-slate-200">Live Preview</span>
                    <span className="font-mono text-[11px] text-blue-400">
                      Frame #{previewFrame}
                    </span>
                  </div>

                  <div className="my-4 flex h-36 w-36 items-center justify-center rounded border border-slate-800 bg-[#080D1A]">
                    {matchedSprite && (
                      <div
                        className="grid h-20 w-20 transition-transform duration-75"
                        style={{
                          gridTemplateColumns: `repeat(${matchedSprite.width}, 1fr)`,
                          transform: `translateY(${
                            relativeFrame % 2 === 1 ? '-4px' : '0px'
                          }) scale(${relativeFrame % 4 === 2 ? 1.05 : 1})`,
                        }}
                      >
                        {matchedSprite.pixels.map((px, i) => (
                          <div
                            key={i}
                            style={{ backgroundColor: px || 'transparent' }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex w-full items-center justify-between gap-2">
                    <button
                      onClick={() => setPreviewPlaying((p) => !p)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded bg-blue-600 py-1.5 font-medium text-white hover:bg-blue-500"
                    >
                      {previewPlaying ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Play
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. TILESET COLLIDER & AUTO-TILE CONFIGURATOR */}
        {subTab === 'tileset' && !activeTileset && (
          <div className="rounded-lg border border-dashed border-slate-800 bg-[#131B2E] p-10 text-center text-xs text-slate-400">
            <p className="mb-4">
              No tilesets exist in this project yet. Load an external tileset image (.png, .jpg, .webp) or create a blank tileset.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-500">
                <Upload className="h-3.5 w-3.5" />
                Load External Tileset Image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLoadExternalTilesetImage}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  onChangeTilesets([
                    {
                      id: 'tileset_1',
                      name: 'Starter Tileset',
                      tileSize: 32,
                      tiles: [
                        {
                          id: 0,
                          name: 'Ground',
                          color: '#334155',
                          borderColor: '#475569',
                          passable: true,
                          terrainTag: 'Ground',
                        },
                      ],
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Blank Tileset
              </button>
            </div>
          </div>
        )}
        {subTab === 'tileset' && activeTileset && (
          <div className="space-y-4">
            {/* Top Image Loader & Tileset Selector Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#131B2E] p-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={safeTilesetIdx}
                  onChange={(e) => setSelectedTilesetIdx(Number(e.target.value))}
                  className="rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                >
                  {tilesets.map((ts, idx) => (
                    <option key={ts.id} value={idx}>
                      {ts.name} ({ts.tileSize}px)
                    </option>
                  ))}
                </select>
                <select
                  value={activeTileset.tileSize}
                  onChange={(e) =>
                    onChangeTilesets(
                      tilesets.map((ts, idx) =>
                        idx === safeTilesetIdx
                          ? { ...ts, tileSize: Number(e.target.value) || 32 }
                          : ts
                      )
                    )
                  }
                  className="rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 font-mono text-slate-100"
                >
                  {[16, 24, 32, 48, 64].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}px grid
                    </option>
                  ))}
                </select>
                <span className="font-mono text-[11px] text-slate-400">
                  {activeTileset.imagePath ? toGodotResUri(activeTileset.imagePath) : 'No image linked'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500 whitespace-nowrap shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  Load External Image (.png/.jpg/.webp)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLoadExternalTilesetImage}
                    className="hidden"
                  />
                </label>

                <select
                  value={normalizeAssetPath(activeTileset.imagePath ?? '')}
                  onChange={(e) => {
                    if (e.target.value) void handleLinkAssetFileToTileset(e.target.value);
                  }}
                  className="max-w-[210px] rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-[11px] text-slate-100"
                >
                  <option value="">-- Pick res://img/tilesets --</option>
                  {assetFiles
                    .filter((f) => f.kind === 'image')
                    .map((f) => (
                      <option key={f.relativePath} value={normalizeAssetPath(f.relativePath)}>
                        {f.godotUri}
                      </option>
                    ))}
                </select>

                {activeTilesetImgSrc && tilesetDims && (
                  <button
                    type="button"
                    onClick={() => {
                      const sliced = sliceTilesetFromDimensions(
                        activeTileset,
                        tilesetDims.width,
                        tilesetDims.height,
                        activeTileset.tileSize
                      );
                      onChangeTilesets(
                        tilesets.map((ts, idx) => (idx === safeTilesetIdx ? sliced : ts))
                      );
                      setTilesetMsg(
                        `Sliced ${tilesetDims.width}x${tilesetDims.height}px into ${sliced.tiles.length} tiles`
                      );
                    }}
                    className="flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    Slice Grid
                  </button>
                )}

                {activeTilesetImgSrc && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeTilesets(
                        tilesets.map((ts, idx) =>
                          idx === safeTilesetIdx
                            ? { ...ts, imagePath: undefined, customImageUrl: undefined }
                            : ts
                        )
                      )
                    }
                    className="flex items-center gap-1 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
                    title="Clear image"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            {tilesetMsg && (
              <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] text-emerald-300">
                {tilesetMsg}
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="rounded-lg border border-slate-800 bg-[#131B2E] p-5 text-xs lg:col-span-2">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-100">
                      Click Tile to Toggle O (Passable) / X (Blocked)
                    </div>
                    <div className="text-slate-400">
                      Updates tileset collision bitmask &amp; Playtest wall collisions immediately
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {activeTileset.tiles.map((tile) => {
                    const cols = Math.max(
                      1,
                      tilesetDims
                        ? Math.floor(tilesetDims.width / Math.max(8, activeTileset.tileSize || 32))
                        : activeTileset.columns || 1
                    );
                    const rows = Math.max(
                      1,
                      tilesetDims
                        ? Math.floor(tilesetDims.height / Math.max(8, activeTileset.tileSize || 32))
                        : activeTileset.rows || 1
                    );
                    const col = tile.id % cols;
                    const row = Math.floor(tile.id / cols);
                    const cellPx = 56;
                    const scale = cellPx / Math.max(8, activeTileset.tileSize || 32);
                    const bgStyle: React.CSSProperties = activeTilesetImgSrc
                      ? {
                          backgroundImage: `url("${activeTilesetImgSrc}")`,
                          backgroundSize: `${(tilesetDims?.width ?? cols * 32) * scale}px ${(tilesetDims?.height ?? rows * 32) * scale}px`,
                          backgroundPosition: `-${col * cellPx}px -${row * cellPx}px`,
                          backgroundRepeat: 'no-repeat',
                          imageRendering: 'pixelated',
                          borderColor: tile.borderColor,
                        }
                      : {
                          backgroundColor: tile.color,
                          borderColor: tile.borderColor,
                        };
                    return (
                      <div
                        key={tile.id}
                        onClick={() => setSelectedTileId(tile.id)}
                        className={`cursor-pointer rounded-md border p-3 transition-colors ${
                          selectedTileId === tile.id
                            ? 'border-blue-500 bg-blue-600/15'
                            : 'border-slate-800 bg-[#0F172A] hover:border-slate-600'
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-medium text-slate-200">{tile.name}</span>
                          <span className="font-mono text-[10px] text-slate-500">
                            #{tile.id}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTileId(tile.id);
                              toggleTilePassable(tile.id);
                            }}
                            className="relative flex h-14 w-14 items-center justify-center rounded border-2 shadow-inner"
                            style={bgStyle}
                            title="Click to toggle Passable / Blocked"
                          >
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold shadow ${
                                tile.passable
                                  ? 'bg-emerald-950/85 text-emerald-400 ring-1 ring-emerald-400'
                                  : 'bg-red-950/85 text-red-400 ring-1 ring-red-400'
                              }`}
                            >
                              {tile.passable ? 'O' : 'X'}
                            </span>
                          </button>
                          <div className="flex-1 space-y-1 text-[11px] text-slate-400">
                            <div>
                              State:{' '}
                              <span
                                className={
                                  tile.passable ? 'text-emerald-400' : 'text-red-400'
                                }
                              >
                                {tile.passable ? 'Passable' : 'Blocked'}
                              </span>
                            </div>
                            <div>Tag: {tile.terrainTag}</div>
                            <div className="font-mono">
                              AutoGrp: {tile.autoTileGroup ?? tile.id + 1}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {selectedTile && (
                <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5 text-xs">
                  <div className="font-semibold text-slate-100">
                    Selected Tile #{selectedTile.id} Config
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Tile Name</label>
                    <input
                      type="text"
                      value={selectedTile.name}
                      onChange={(e) =>
                        updateTileMeta(selectedTile.id, { name: e.target.value })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Terrain Tag</label>
                    <input
                      type="text"
                      value={selectedTile.terrainTag}
                      onChange={(e) =>
                        updateTileMeta(selectedTile.id, { terrainTag: e.target.value })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Auto-Tile Group</label>
                    <input
                      type="number"
                      value={selectedTile.autoTileGroup ?? 0}
                      onChange={(e) =>
                        updateTileMeta(selectedTile.id, {
                          autoTileGroup: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <button
                    onClick={() => toggleTilePassable(selectedTile.id)}
                    className={`w-full rounded py-2 font-semibold ${
                      selectedTile.passable
                        ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-red-600/20 text-red-300 border border-red-500/40'
                    }`}
                  >
                    {selectedTile.passable
                      ? 'O Passable (Click to Block)'
                      : 'X Blocked (Click to Allow)'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. DEDICATED SOUND EFFECTS & AUDIO CUE PREVIEW PLAYER */}
        {subTab === 'audio' && (
          <div className="space-y-4">
            {/* Top Deck: Sound Effects & Audio Cue Preview Player */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left 7 cols: Transport Deck & Waveform Visualizer */}
              <div className="rounded-lg border border-slate-800 bg-[#131B2E] p-4 text-xs lg:col-span-7 flex flex-col justify-between gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded border border-sky-500/30 bg-sky-500/15 text-sky-400">
                      <Disc className={`h-4 w-4 ${playingTrackPath && !deckIsPaused ? 'animate-spin' : ''}`} />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-100 flex items-center gap-2">
                        Audio &amp; SFX Cue Preview Deck
                        {selectedDeckTrack && (
                          <span className="rounded border border-slate-700 bg-[#0B1120] px-1.5 py-0.5 font-mono text-[10px] uppercase text-sky-400">
                            {selectedDeckTrack.category}
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 truncate max-w-[340px]">
                        {selectedDeckTrack ? selectedDeckTrack.relativePath : 'Select any BGM, BGS, or SFX file below'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-slate-300 bg-[#0B1120] px-2.5 py-1 rounded border border-slate-800">
                    <Activity className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{formatAudioTime(deckCurrentTime)}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-slate-400">{formatAudioTime(deckDuration)}</span>
                  </div>
                </div>

                {/* Live Spectrum / Waveform Visualizer */}
                <div className="rounded border border-slate-800 bg-[#070C18] p-1.5">
                  <canvas
                    ref={visualizerCanvasRef}
                    width={520}
                    height={68}
                    className="h-[68px] w-full rounded"
                  />
                </div>

                {/* Seekbar */}
                <div className="space-y-1">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0.1, deckDuration || 1)}
                    step={0.01}
                    value={Math.min(deckCurrentTime, deckDuration || 1)}
                    disabled={!playingTrackPath || deckDuration <= 0}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      setDeckCurrentTime(t);
                      webAudioManager.seekPreview(t);
                    }}
                    className="w-full accent-sky-500 disabled:opacity-40 cursor-pointer"
                  />
                </div>

                {/* Transport Controls & Pitch/Volume */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-1.5">
                    {playingTrackPath && !deckIsPaused ? (
                      <button
                        type="button"
                        onClick={() => webAudioManager.pausePreview()}
                        className="flex items-center gap-1.5 rounded bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-500"
                      >
                        <Pause className="h-3.5 w-3.5 fill-current" />
                        Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!selectedDeckTrack}
                        onClick={() => {
                          if (playingTrackPath && deckIsPaused) {
                            webAudioManager.resumePreview();
                          } else if (selectedDeckTrack) {
                            playDeckTrack(selectedDeckTrack);
                          }
                        }}
                        className="flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        {playingTrackPath && deckIsPaused ? 'Resume' : 'Play Deck'}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!selectedDeckTrack}
                      onClick={() => {
                        if (selectedDeckTrack) playDeckTrack(selectedDeckTrack);
                      }}
                      className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                      title="Restart from 00:00"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restart
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        webAudioManager.stopAll();
                        setBgmOverlayActive(false);
                      }}
                      className="flex items-center gap-1 rounded border border-red-500/40 bg-red-600/20 px-2.5 py-1.5 font-medium text-red-300 hover:bg-red-600/35"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Stop All
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioPreviewLoop}
                        onChange={(e) => setAudioPreviewLoop(e.target.checked)}
                        className="accent-sky-500"
                      />
                      Loop BGM/BGS
                    </label>
                    <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer" title="Randomize pitch ±12% when firing SFX cues">
                      <input
                        type="checkbox"
                        checked={deckRandomPitch}
                        onChange={(e) => setDeckRandomPitch(e.target.checked)}
                        className="accent-amber-500"
                      />
                      Randomize SFX Pitch
                    </label>
                  </div>
                </div>

                {/* Volume & Pitch Sliders */}
                <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        {audioPreviewVol <= 0.01 ? <VolumeX className="h-3.5 w-3.5 text-slate-500" /> : <Volume2 className="h-3.5 w-3.5 text-sky-400" />}
                        Cue / Master Volume
                      </span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {Math.round(audioPreviewVol * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={audioPreviewVol}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setAudioPreviewVol(v);
                        webAudioManager.setPreviewVolume(v);
                      }}
                      className="w-full accent-sky-500"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <FastForward className="h-3.5 w-3.5 text-amber-400" />
                        Pitch / Playback Rate
                      </span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {deckPlaybackRate.toFixed(2)}x
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        value={deckPlaybackRate}
                        onChange={(e) => {
                          const r = Number(e.target.value);
                          setDeckPlaybackRate(r);
                          webAudioManager.setPreviewPlaybackRate(r);
                        }}
                        className="flex-1 accent-amber-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setDeckPlaybackRate(1.0);
                          webAudioManager.setPreviewPlaybackRate(1.0);
                        }}
                        className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 hover:bg-slate-700"
                      >
                        1.0x
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Instant Sound Effects Cue Matrix & BGM Layer Tester */}
              <div className="rounded-lg border border-slate-800 bg-[#131B2E] p-4 text-xs lg:col-span-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5 text-amber-400" />
                    SFX &amp; Audio Cue Matrix (Polyphonic)
                  </span>
                  <button
                    type="button"
                    disabled={comboRunning || audioFiles.filter((a) => a.category === 'sfx').length === 0}
                    onClick={runCombatComboCueTest}
                    className="flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
                    title="Audition a rapid 4-step combat SFX cue sequence"
                  >
                    <Sparkles className="h-3 w-3" />
                    {comboRunning ? 'Firing Combo...' : 'Test Combat Combo'}
                  </button>
                </div>

                {/* Quick SFX Cue Pads */}
                <div className="grid grid-cols-2 gap-2 max-h-[168px] overflow-y-auto pr-0.5">
                  {audioFiles
                    .filter((a) => a.category === 'sfx')
                    .map((sfx) => {
                      const isLast = lastTriggeredCue === sfx.relativePath;
                      const label = sfx.fileName.replace(/\.(wav|ogg|mp3)$/i, '');
                      return (
                        <button
                          key={sfx.relativePath}
                          type="button"
                          onClick={() => triggerAudioCue(sfx)}
                          className={`group flex items-center justify-between rounded border px-2.5 py-2 text-left transition-all active:scale-[0.98] ${
                            isLast
                              ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                              : 'border-slate-700/80 bg-[#0B1120] text-slate-200 hover:border-emerald-500/50 hover:bg-emerald-950/25'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium">{label}</div>
                            <div className="font-mono text-[10px] text-slate-500 truncate">
                              {sfx.fileName}
                            </div>
                          </div>
                          <Play className="h-3.5 w-3.5 shrink-0 text-emerald-400 opacity-80 group-hover:opacity-100" />
                        </button>
                      );
                    })}
                  {audioFiles.filter((a) => a.category === 'sfx').length === 0 && (
                    <div className="col-span-2 rounded border border-slate-800 bg-[#0B1120] p-4 text-center text-slate-500">
                      No SFX cues found in assets/audio/sfx/. Import .wav/.ogg/.mp3 files below.
                    </div>
                  )}
                </div>

                {/* Simultaneous BGM Bed Mix Tester */}
                <div className="rounded border border-slate-800 bg-[#0B1120] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-medium text-slate-200">
                      <Layers className="h-3.5 w-3.5 text-indigo-400" />
                      Simultaneous BGM Bed (Mix Test)
                    </span>
                    <span className={`font-mono text-[10px] ${bgmOverlayActive ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {bgmOverlayActive ? 'MIXING LIVE' : 'IDLE'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={bgmOverlayTrack}
                      onChange={(e) => {
                        const nextPath = e.target.value;
                        setBgmOverlayTrack(nextPath);
                        if (bgmOverlayActive && nextPath) {
                          webAudioManager.playBgm(nextPath, Math.max(0.15, audioPreviewVol * 0.7), 0.2);
                        }
                      }}
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                    >
                      {audioFiles
                        .filter((a) => a.category === 'bgm' || a.category === 'bgs')
                        .map((bg) => (
                          <option key={bg.relativePath} value={bg.relativePath}>
                            [{bg.category.toUpperCase()}] {bg.fileName}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={toggleBgmOverlay}
                      className={`flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        bgmOverlayActive
                          ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                          : 'border border-indigo-500/40 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25'
                      }`}
                    >
                      <Radio className="h-3 w-3" />
                      {bgmOverlayActive ? 'Stop BGM Bed' : 'Start BGM Bed'}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Layer looping BGM behind SFX Cue Pads to verify combat mix &amp; clarity.
                  </p>
                </div>
              </div>
            </div>

            {/* Filter, Search & Upload Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#131B2E] p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'bgm', 'bgs', 'sfx'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAudioCatFilter(cat)}
                    className={`rounded px-3 py-1.5 font-medium transition-colors ${
                      audioCatFilter === cat
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-700 bg-[#0F172A] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {cat === 'all' ? 'All Audio' : cat.toUpperCase()}
                  </button>
                ))}
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={audioSearchQuery}
                    onChange={(e) => setAudioSearchQuery(e.target.value)}
                    placeholder="Filter BGM / BGS / SFX..."
                    className="w-44 rounded border border-slate-700 bg-[#0F172A] pl-8 pr-2.5 py-1 text-xs text-slate-200 placeholder-slate-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={loadAudioFiles}
                  className="flex items-center gap-1 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-300 hover:bg-slate-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Rescan
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value as 'bgm' | 'bgs' | 'sfx')}
                  className="rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-200"
                >
                  <option value="bgm">Folder: assets/audio/bgm/</option>
                  <option value="bgs">Folder: assets/audio/bgs/</option>
                  <option value="sfx">Folder: assets/audio/sfx/</option>
                </select>
                <label className="flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500">
                  <Upload className="h-3.5 w-3.5" />
                  Import .wav / .ogg / .mp3
                  <input
                    type="file"
                    accept=".wav,.ogg,.mp3,audio/*"
                    onChange={handleUploadAudio}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {audioMessage && (
              <div className="rounded border border-emerald-500/40 bg-emerald-950/30 px-4 py-2 font-mono text-xs text-emerald-300">
                {audioMessage}
              </div>
            )}

            {/* Full Project Audio Asset List */}
            <div className="rounded-lg border border-slate-800 bg-[#131B2E] p-4 text-xs">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-semibold text-slate-100">
                  Project Audio Assets (projects/{activeFolderName}/assets/audio/)
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {
                    audioFiles.filter((a) => {
                      if (audioCatFilter !== 'all' && a.category !== audioCatFilter) return false;
                      if (!audioSearchQuery.trim()) return true;
                      const q = audioSearchQuery.toLowerCase();
                      return (
                        a.fileName.toLowerCase().includes(q) ||
                        a.relativePath.toLowerCase().includes(q)
                      );
                    }).length
                  }{' '}
                  files
                </span>
              </div>

              <div className="divide-y divide-slate-800/80 rounded border border-slate-800 bg-[#0F172A]">
                {audioFiles
                  .filter((a) => {
                    if (audioCatFilter !== 'all' && a.category !== audioCatFilter) return false;
                    if (!audioSearchQuery.trim()) return true;
                    const q = audioSearchQuery.toLowerCase();
                    return (
                      a.fileName.toLowerCase().includes(q) ||
                      a.relativePath.toLowerCase().includes(q)
                    );
                  })
                  .map((track) => {
                    const isPlaying = playingTrackPath === track.relativePath;
                    const isSelected = selectedDeckTrack?.relativePath === track.relativePath;
                    return (
                      <div
                        key={track.relativePath}
                        onClick={() => setSelectedDeckTrack(track)}
                        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 cursor-pointer transition-colors ${
                          isPlaying
                            ? 'bg-sky-600/15'
                            : isSelected
                              ? 'bg-slate-800/60'
                              : 'hover:bg-slate-900/70'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono text-[10px] uppercase px-1.5 py-0.5 rounded ${
                                track.category === 'sfx'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : track.category === 'bgm'
                                    ? 'bg-sky-500/15 text-sky-300'
                                    : 'bg-indigo-500/15 text-indigo-300'
                              }`}
                            >
                              {track.category}
                            </span>
                            <span className="truncate font-medium text-slate-100">
                              {track.fileName}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                              {(track.sizeBytes / 1024).toFixed(1)} KB
                            </span>
                          </div>
                          <div className="truncate font-mono text-[10px] text-slate-500 mt-0.5">
                            {track.relativePath}
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {track.category === 'sfx' && (
                            <button
                              type="button"
                              onClick={() => triggerAudioCue(track)}
                              className="flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/30"
                              title="Trigger polyphonic SFX cue immediately"
                            >
                              <Zap className="h-3 w-3" />
                              Trigger Cue
                            </button>
                          )}
                          {isPlaying ? (
                            <button
                              type="button"
                              onClick={() => webAudioManager.stopPreview()}
                              className="flex items-center gap-1 rounded bg-red-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-red-500"
                            >
                              <Square className="h-3 w-3 fill-current" />
                              Stop
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => playDeckTrack(track)}
                              className="flex items-center gap-1 rounded bg-emerald-600/25 px-2.5 py-1 text-[11px] font-medium text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/40"
                            >
                              <Play className="h-3 w-3 fill-current" />
                              Load &amp; Play
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(track.relativePath);
                              setCopiedAudioPath(track.relativePath);
                              setTimeout(() => setCopiedAudioPath(null), 1400);
                            }}
                            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                            title="Copy relative path for Map Properties or Event Commands"
                          >
                            {copiedAudioPath === track.relativePath ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Path
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* 5. UNIFIED RES:// / IMG / ASSETS EXPLORER */}
        {subTab === 'assets' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 text-xs">
            <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Unified Resource Folders (RPG Maker · Godot res:// · MakerForge)
                  </h3>
                  <p className="text-slate-400">
                    Shared path resolver maps img/*, audio/*, and res://* cleanly to assets/* on both Web &amp; C#
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={assetUploadCat}
                    onChange={(e) =>
                      setAssetUploadCat(
                        e.target.value as 'tilesets' | 'sprites' | 'vfx' | 'icons' | 'pictures'
                      )
                    }
                    className="rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="tilesets">img/tilesets &harr; assets/tilesets</option>
                    <option value="sprites">img/characters &harr; assets/sprites</option>
                    <option value="vfx">img/animations &harr; assets/vfx</option>
                    <option value="icons">img/system &harr; assets/icons</option>
                    <option value="pictures">img/pictures &harr; assets/pictures</option>
                  </select>
                  <label className="flex cursor-pointer items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    Load Image (.png/.jpg/.webp)
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      onChange={handleUploadImageAsset}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void loadAssetTree()}
                    className="flex items-center gap-1 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                  </button>
                </div>
              </div>

              {assetTreeMsg && (
                <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] text-emerald-300">
                  {assetTreeMsg}
                </div>
              )}

              <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-[#0F172A]">
                {RESOURCE_DIR_STRUCTURE.map((dir) => (
                  <div
                    key={dir.category}
                    className="grid grid-cols-1 gap-1 px-3 py-2 sm:grid-cols-4 sm:items-center"
                  >
                    <div className="font-medium text-slate-200">{dir.label}</div>
                    <div className="font-mono text-[11px] text-sky-300">{dir.godotUri}</div>
                    <div className="font-mono text-[11px] text-amber-300">{dir.rpgMakerDir}/</div>
                    <div className="font-mono text-[11px] text-slate-400">{dir.makerForgeDir}/</div>
                  </div>
                ))}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-200">
                    Files in projects/{activeFolderName}/ ({assetFiles.length})
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Copy Godot res:// or import image directly as a Tileset
                  </span>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-800 rounded border border-slate-800 bg-[#0B1120]">
                  {assetFiles.length === 0 ? (
                    <div className="p-4 text-center text-slate-500">
                      Save project or load external images to inspect project files on disk.
                    </div>
                  ) : (
                    assetFiles.map((f) => {
                      const previewUrl =
                        f.kind === 'image'
                          ? f.url || resolveAssetPreviewUrl(activeFolderName, f.relativePath)
                          : null;
                      return (
                        <div
                          key={f.relativePath}
                          className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-slate-800/40"
                        >
                          {previewUrl && (
                            <img
                              src={previewUrl}
                              alt={f.fileName}
                              className="h-8 w-8 shrink-0 rounded border border-slate-700 bg-slate-950 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-mono text-[11px] text-slate-100">
                              {f.relativePath}
                            </div>
                            <div className="truncate font-mono text-[10px] text-slate-400">
                              {f.godotUri} · {f.rpgMakerPath} · {(f.sizeBytes / 1024).toFixed(1)} KB
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {f.kind === 'image' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await handleLinkAssetFileToTileset(f.relativePath);
                                  setAssetTreeMsg(
                                    `Loaded ${f.godotUri} into active Tileset (${activeTileset?.name ?? 'Tileset'})`
                                  );
                                }}
                                className="flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap"
                                title="Set image on active Tileset & slice tiles"
                              >
                                <Grid className="h-3 w-3" />
                                Use as Tileset
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard?.writeText(f.godotUri);
                                setCopiedAudioPath(f.godotUri);
                                setTimeout(() => setCopiedAudioPath(null), 1400);
                              }}
                              className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                            >
                              {copiedAudioPath === f.godotUri ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              res://
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
              <div className="font-semibold text-slate-100">Directory Tree Snapshot</div>
              <pre className="max-h-[34rem] overflow-auto rounded border border-slate-800 bg-[#0B1120] p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                {assetFolderTree.length > 0
                  ? assetFolderTree.join('\n')
                  : `${activeFolderName}/\n  data/\n  res/\n  img/\n  assets/\n  plugins/`}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
