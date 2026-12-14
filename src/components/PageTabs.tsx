import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  FlipHorizontal,
  Eraser,
  Film,
  Grid,
  Upload,
  FolderOpen,
  Scissors,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  AnimationClipMeta,
  MapData,
  ParticlePresetConfig,
  Sprite2DAsset,
  SystemUiConfig,
  TermTypeConfig,
  TilesetData,
} from '../types/engine';
import { apiFetch } from '../utils/apiClient';
import {
  ProjectAssetFileEntry,
  normalizeAssetPath,
  toGodotResUri,
} from '../utils/assetPaths';
import {
  measureImageDimensions,
  resolveTilesetImageSrc,
  sliceTilesetFromDimensions,
  uploadTilesetImageFile,
} from '../utils/tilesetHelpers';
import { SpriteAnimationEditor } from './SpriteAnimationEditor';

// ==========================================
// 1. SYSTEM UI TAB
// ==========================================
interface SystemUiTabProps {
  config: SystemUiConfig;
  maps: MapData[];
  terms: TermTypeConfig['terms'];
  onChange: (next: SystemUiConfig) => void;
}

export const SystemUiTab: React.FC<SystemUiTabProps> = ({
  config,
  maps,
  terms,
  onChange,
}) => {
  const applyPreset = (skin: SystemUiConfig['windowSkin']) => {
    if (skin === 'DarkSlate') {
      onChange({
        ...config,
        windowSkin: skin,
        windowBgColor: '#0b1222',
        windowBorderColor: '#60a5fa',
        textColor: '#f1f5f9',
        accentColor: '#fbbf24',
      });
    } else if (skin === 'ClassicBlue') {
      onChange({
        ...config,
        windowSkin: skin,
        windowBgColor: '#132568',
        windowBorderColor: '#e2e8f0',
        textColor: '#ffffff',
        accentColor: '#fde047',
      });
    } else {
      onChange({
        ...config,
        windowSkin: skin,
        windowBgColor: '#f5ebd6',
        windowBorderColor: '#78350f',
        textColor: '#292524',
        accentColor: '#b45309',
      });
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#080D1A] p-6">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Settings */}
        <div className="space-y-5 rounded-lg border border-slate-800 bg-[#131B2E] p-5 text-xs">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">System & UI Configuration</h2>
            <p className="mt-0.5 text-slate-400">
              Controls starting state, window skin, and Playtest HUD appearance
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Game Title</label>
              <input
                type="text"
                value={config.gameTitle}
                onChange={(e) => onChange({ ...config, gameTitle: e.target.value })}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Starting Map</label>
              <select
                value={config.startMapId}
                onChange={(e) => onChange({ ...config, startMapId: e.target.value })}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              >
                {maps.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-slate-400">Window Skin Preset</label>
            <div className="grid grid-cols-3 gap-2">
              {(['DarkSlate', 'ClassicBlue', 'Parchment'] as const).map((skin) => (
                <button
                  key={skin}
                  type="button"
                  onClick={() => applyPreset(skin)}
                  className={`rounded border px-3 py-2 font-medium transition-colors ${
                    config.windowSkin === skin
                      ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                      : 'border-slate-700 bg-[#0F172A] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {skin}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Window Background</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.windowBgColor}
                  onChange={(e) => onChange({ ...config, windowBgColor: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
                />
                <span className="font-mono text-slate-300">{config.windowBgColor}</span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Border Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.windowBorderColor}
                  onChange={(e) => onChange({ ...config, windowBorderColor: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
                />
                <span className="font-mono text-slate-300">{config.windowBorderColor}</span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Speaker Accent</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.accentColor}
                  onChange={(e) => onChange({ ...config, accentColor: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
                />
                <span className="font-mono text-slate-300">{config.accentColor}</span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-slate-400">
                Opacity ({config.windowOpacity}%)
              </label>
              <input
                type="range"
                min={50}
                max={100}
                value={config.windowOpacity}
                onChange={(e) =>
                  onChange({ ...config, windowOpacity: Number(e.target.value) })
                }
                className="w-full accent-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-800 pt-4">
            <div>
              <label className="mb-1 block text-slate-400">
                Starting {terms.hpLabel}
              </label>
              <input
                type="number"
                value={config.startingHp}
                onChange={(e) =>
                  onChange({ ...config, startingHp: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">
                Starting {terms.currencyUnit}
              </label>
              <input
                type="number"
                value={config.startingGold}
                onChange={(e) =>
                  onChange({ ...config, startingGold: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={config.showHudHp}
                onChange={(e) => onChange({ ...config, showHudHp: e.target.checked })}
                className="accent-blue-500"
              />
              Show {terms.hpLabel} on HUD
            </label>
            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={config.showHudGold}
                onChange={(e) => onChange({ ...config, showHudGold: e.target.checked })}
                className="accent-blue-500"
              />
              Show {terms.currencyUnit} on HUD
            </label>
          </div>
        </div>

        {/* Right: Live Dialogue & HUD Preview */}
        <div className="flex flex-col justify-between rounded-lg border border-slate-800 bg-[#131B2E] p-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Live UI Preview</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Preview reflects exact Playtest dialogue and HUD styling
            </p>
          </div>

          <div className="relative my-4 flex h-72 flex-col justify-between rounded-md border border-slate-800 bg-gradient-to-b from-slate-900 to-[#0f1624] p-4">
            {/* HUD Preview */}
            <div className="flex items-center justify-between rounded border border-slate-700/70 bg-slate-950/80 px-3 py-1.5 text-xs">
              <div className="flex items-center gap-4 font-mono tabular-nums">
                {config.showHudHp && (
                  <span className="text-emerald-400">
                    {terms.hpLabel}: {config.startingHp}
                  </span>
                )}
                {config.showHudGold && (
                  <span className="text-amber-400">
                    {terms.currencyUnit}: {config.startingGold}
                  </span>
                )}
              </div>
              <span className="text-slate-300">{config.gameTitle}</span>
            </div>

            {/* Dialogue Box Preview */}
            <div
              style={{
                backgroundColor: config.windowBgColor,
                borderColor: config.windowBorderColor,
                opacity: config.windowOpacity / 100,
                color: config.textColor,
              }}
              className="rounded-md border-2 p-4 shadow-xl"
            >
              <div
                style={{ color: config.accentColor }}
                className="mb-1 text-xs font-semibold"
              >
                Guardian NPC
              </div>
              <div className="text-sm">
                Welcome to {config.gameTitle}! Use WASD to explore freely.
              </div>
              <div className="mt-2 text-right text-[11px] opacity-70">
                {terms.interactPrompt}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-slate-800 pt-4 text-xs">
            <div>
              <label className="mb-1 block text-slate-400">
                BGM Volume ({config.bgmVolume}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={config.bgmVolume}
                onChange={(e) => onChange({ ...config, bgmVolume: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">
                SFX Volume ({config.sfxVolume}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={config.sfxVolume}
                onChange={(e) => onChange({ ...config, sfxVolume: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. TILESET TAB
// ==========================================
interface TilesetTabProps {
  activeFolderName: string;
  tilesets: TilesetData[];
  onChange: (next: TilesetData[]) => void;
}

export const TilesetTab: React.FC<TilesetTabProps> = ({
  activeFolderName,
  tilesets,
  onChange,
}) => {
  const [selectedSetIdx, setSelectedSetIdx] = useState(0);
  const safeSetIdx =
    tilesets.length === 0 ? 0 : Math.min(selectedSetIdx, tilesets.length - 1);
  const currentSet = tilesets[safeSetIdx];

  const [diskTilesetImages, setDiskTilesetImages] = useState<ProjectAssetFileEntry[]>([]);
  const [pathInput, setPathInput] = useState<string>('');
  const [imageDims, setImageDims] = useState<{ width: number; height: number } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const currentImageSrc = resolveTilesetImageSrc(activeFolderName, currentSet);

  useEffect(() => {
    setPathInput(currentSet?.imagePath ?? '');
  }, [currentSet?.id, currentSet?.imagePath]);

  useEffect(() => {
    let active = true;
    if (!currentImageSrc) {
      setImageDims(null);
      return;
    }
    void measureImageDimensions(currentImageSrc).then((dims) => {
      if (active) setImageDims(dims);
    });
    return () => {
      active = false;
    };
  }, [currentImageSrc]);

  const loadProjectTilesetImages = useCallback(async () => {
    try {
      const res = await apiFetch(
        `/api/projects/${encodeURIComponent(activeFolderName)}/assets-tree`
      );
      const data = (await res.json()) as {
        ok?: boolean;
        files?: ProjectAssetFileEntry[];
      };
      if (data.ok && Array.isArray(data.files)) {
        const imgs = data.files.filter(
          (f) =>
            f.kind === 'image' &&
            (f.relativePath.startsWith('assets/tilesets/') ||
              f.relativePath.startsWith('img/tilesets/') ||
              f.relativePath.startsWith('assets/'))
        );
        setDiskTilesetImages(imgs);
      }
    } catch {
      // Ignore network errors cleanly when running offline
    }
  }, [activeFolderName]);

  useEffect(() => {
    void loadProjectTilesetImages();
  }, [loadProjectTilesetImages]);

  const updateCurrentSet = (updater: (ts: TilesetData) => TilesetData) => {
    onChange(tilesets.map((ts, idx) => (idx === safeSetIdx ? updater(ts) : ts)));
  };

  const handleAddTile = () => {
    if (!currentSet) return;
    const nextId =
      currentSet.tiles.reduce((max, t) => Math.max(max, t.id), -1) + 1;
    updateCurrentSet((ts) => ({
      ...ts,
      tiles: [
        ...ts.tiles,
        {
          id: nextId,
          name: `Tile ${nextId}`,
          color: '#6366f1',
          borderColor: '#4338ca',
          passable: true,
          terrainTag: 'Custom',
        },
      ],
    }));
  };

  const updateTile = (
    tileId: number,
    patch: Partial<TilesetData['tiles'][number]>
  ) => {
    updateCurrentSet((ts) => ({
      ...ts,
      tiles: ts.tiles.map((t) => (t.id === tileId ? { ...t, ...patch } : t)),
    }));
  };

  const removeTile = (tileId: number) => {
    updateCurrentSet((ts) => ({
      ...ts,
      tiles: ts.tiles.filter((t) => t.id !== tileId),
    }));
  };

  const handleCreateTileset = () => {
    const idx = tilesets.length + 1;
    const newSet: TilesetData = {
      id: `tileset_${idx}`,
      name: `Tileset ${idx}`,
      tileSize: 32,
      columns: 4,
      rows: 1,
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
    };
    onChange([...tilesets, newSet]);
    setSelectedSetIdx(tilesets.length);
  };

  const handleDeleteCurrentTileset = () => {
    if (!currentSet) return;
    const next = tilesets.filter((_, idx) => idx !== safeSetIdx);
    onChange(next);
    setSelectedSetIdx(Math.max(0, safeSetIdx - 1));
  };

  const handleLoadExternalImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploading(true);
    setStatusMessage(null);
    try {
      const uploaded = await uploadTilesetImageFile(activeFolderName, file);
      const baseSet: TilesetData = currentSet ?? {
        id: `tileset_${tilesets.length + 1}`,
        name: file.name.replace(/\.[^.]+$/, '') || 'Custom Tileset',
        tileSize: 32,
        tiles: [],
      };
      const nextTileSize = Math.max(8, baseSet.tileSize || 32);
      const sliced =
        uploaded.width > 0 && uploaded.height > 0
          ? sliceTilesetFromDimensions(
              {
                ...baseSet,
                imagePath: uploaded.relativePath,
                customImageUrl: uploaded.dataUrl,
              },
              uploaded.width,
              uploaded.height,
              nextTileSize
            )
          : {
              ...baseSet,
              imagePath: uploaded.relativePath,
              customImageUrl: uploaded.dataUrl,
            };

      if (!currentSet) {
        onChange([...tilesets, sliced]);
        setSelectedSetIdx(tilesets.length);
      } else {
        updateCurrentSet(() => sliced);
      }

      setPathInput(uploaded.relativePath);
      if (uploaded.width > 0 && uploaded.height > 0) {
        setImageDims({ width: uploaded.width, height: uploaded.height });
      }
      setStatusMessage(
        uploaded.uploadedToServer
          ? `Loaded & saved to ${uploaded.godotUri} (${uploaded.width}x${uploaded.height}px, ${sliced.tiles.length} tiles)`
          : `Loaded local preview (${uploaded.width}x${uploaded.height}px, ${sliced.tiles.length} tiles)`
      );
      await loadProjectTilesetImages();
    } catch {
      setStatusMessage('Failed to load tileset image.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleApplyResPath = async (rawPath: string) => {
    const normalized = normalizeAssetPath(rawPath);
    if (!normalized) return;
    const baseSet: TilesetData = currentSet ?? {
      id: `tileset_${tilesets.length + 1}`,
      name: normalized.split('/').pop()?.replace(/\.[^.]+$/, '') || 'Tileset',
      tileSize: 32,
      tiles: [],
    };
    const nextCandidate: TilesetData = {
      ...baseSet,
      imagePath: normalized,
      customImageUrl: undefined,
    };
    const resolvedSrc = resolveTilesetImageSrc(activeFolderName, nextCandidate);
    const dims = resolvedSrc ? await measureImageDimensions(resolvedSrc) : null;
    const finalSet =
      dims && dims.width > 0 && dims.height > 0
        ? sliceTilesetFromDimensions(
            nextCandidate,
            dims.width,
            dims.height,
            nextCandidate.tileSize
          )
        : nextCandidate;

    if (!currentSet) {
      onChange([...tilesets, finalSet]);
      setSelectedSetIdx(tilesets.length);
    } else {
      updateCurrentSet(() => finalSet);
    }
    setPathInput(normalized);
    setStatusMessage(
      dims
        ? `Linked ${toGodotResUri(normalized)} (${dims.width}x${dims.height}px, ${finalSet.tiles.length} tiles)`
        : `Linked path ${toGodotResUri(normalized)}`
    );
  };

  const handleSliceCurrentImage = async () => {
    if (!currentSet || !currentImageSrc) return;
    const dims = imageDims ?? (await measureImageDimensions(currentImageSrc));
    if (!dims || dims.width <= 0 || dims.height <= 0) {
      setStatusMessage('Could not read image dimensions to slice.');
      return;
    }
    const sliced = sliceTilesetFromDimensions(
      currentSet,
      dims.width,
      dims.height,
      currentSet.tileSize
    );
    updateCurrentSet(() => sliced);
    setStatusMessage(
      `Sliced ${dims.width}x${dims.height}px into ${sliced.columns}x${sliced.rows} (${sliced.tiles.length} tiles @ ${sliced.tileSize}px)`
    );
  };

  const previewCols = Math.max(
    1,
    imageDims
      ? Math.floor(imageDims.width / Math.max(8, currentSet?.tileSize || 32))
      : currentSet?.columns || 1
  );
  const previewRows = Math.max(
    1,
    imageDims
      ? Math.floor(imageDims.height / Math.max(8, currentSet?.tileSize || 32))
      : currentSet?.rows || 1
  );

  const renderTilePreviewStyle = (
    tile: TilesetData['tiles'][number],
    sizePx: number
  ): React.CSSProperties => {
    if (currentImageSrc && currentSet) {
      const cols = Math.max(1, previewCols);
      const col = tile.id % cols;
      const row = Math.floor(tile.id / cols);
      const scale = sizePx / Math.max(8, currentSet.tileSize || 32);
      const sheetW = imageDims ? imageDims.width * scale : cols * sizePx;
      const sheetH = imageDims ? imageDims.height * scale : previewRows * sizePx;
      return {
        backgroundImage: `url("${currentImageSrc}")`,
        backgroundSize: `${sheetW}px ${sheetH}px`,
        backgroundPosition: `-${col * sizePx}px -${row * sizePx}px`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
        borderColor: tile.borderColor,
      };
    }
    return {
      backgroundColor: tile.color,
      borderColor: tile.borderColor,
    };
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#080D1A] p-6">
      <div className="mx-auto max-w-6xl space-y-5 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Tileset, res://img/tilesets &amp; Passability Manager
            </h2>
            <p className="text-xs text-slate-400">
              Load external PNG/JPG/WebP tilesets, slice grid cells, and toggle O/X passability live
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tilesets.length > 0 && (
              <select
                value={safeSetIdx}
                onChange={(e) => setSelectedSetIdx(Number(e.target.value))}
                className="rounded border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs text-slate-100"
              >
                {tilesets.map((ts, idx) => (
                  <option key={ts.id} value={idx}>
                    {ts.name} ({ts.tileSize}px)
                  </option>
                ))}
              </select>
            )}
            <label className="flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 whitespace-nowrap shrink-0">
              <Upload className="h-3.5 w-3.5" />
              {isUploading ? 'Loading...' : 'Load External Image'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLoadExternalImage}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleCreateTileset}
              className="flex items-center gap-1.5 rounded border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New Tileset
            </button>
            {currentSet && (
              <>
                <button
                  type="button"
                  onClick={handleAddTile}
                  className="flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Tile
                </button>
                <button
                  type="button"
                  onClick={handleDeleteCurrentTileset}
                  title="Remove active tileset"
                  className="flex items-center gap-1 rounded border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/20 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] text-emerald-300">
            {statusMessage}
          </div>
        )}

        {!currentSet ? (
          <div className="rounded border border-dashed border-slate-700 bg-[#0F172A] p-8 text-center text-xs text-slate-400">
            <p className="mb-4">
              No tilesets exist in this clean project yet. Load an external tileset image (.png, .jpg, .webp) or create a blank tileset.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-500">
                <Upload className="h-3.5 w-3.5" />
                Load External Tileset Image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLoadExternalImage}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={handleCreateTileset}
                className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Blank Tileset
              </button>
            </div>
            {diskTilesetImages.length > 0 && (
              <div className="mx-auto mt-5 max-w-md text-left">
                <label className="mb-1 block text-[11px] text-slate-400">
                  Or pick existing image from res://img/tilesets/
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) void handleApplyResPath(e.target.value);
                  }}
                  className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value="">-- Select res:// project image --</option>
                  {diskTilesetImages.map((f) => (
                    <option key={f.relativePath} value={f.relativePath}>
                      {f.godotUri} ({(f.sizeBytes / 1024).toFixed(1)} KB)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Image Loader & Sheet Slicer Panel */}
            <div className="grid grid-cols-1 gap-4 rounded-md border border-slate-800 bg-[#0F172A] p-4 text-xs lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">
                    Tileset Image Source (res://img/tilesets)
                  </span>
                  {imageDims && (
                    <span className="font-mono text-[11px] text-sky-300">
                      {imageDims.width}x{imageDims.height}px ({previewCols}x{previewRows})
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Tileset Name
                    </label>
                    <input
                      type="text"
                      value={currentSet.name}
                      onChange={(e) =>
                        updateCurrentSet((ts) => ({ ...ts, name: e.target.value }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Tile Grid Size (px)
                    </label>
                    <select
                      value={currentSet.tileSize}
                      onChange={(e) =>
                        updateCurrentSet((ts) => ({
                          ...ts,
                          tileSize: Number(e.target.value) || 32,
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 font-mono text-slate-100"
                    >
                      {[16, 24, 32, 48, 64].map((sz) => (
                        <option key={sz} value={sz}>
                          {sz} x {sz} px
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Image Path (res://img/tilesets/... or assets/tilesets/...)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={pathInput}
                      onChange={(e) => setPathInput(e.target.value)}
                      placeholder="res://img/tilesets/my_tileset.png"
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 font-mono text-[11px] text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => void handleApplyResPath(pathInput)}
                      className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      Apply Path
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-500 whitespace-nowrap shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    Load Image (.png/.jpg/.webp)
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLoadExternalImage}
                      className="hidden"
                    />
                  </label>

                  {currentImageSrc && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSliceCurrentImage()}
                        className="flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        Slice Sheet ({previewCols * previewRows} Tiles)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateCurrentSet((ts) => ({
                            ...ts,
                            imagePath: undefined,
                            customImageUrl: undefined,
                          }));
                          setPathInput('');
                        }}
                        className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700 whitespace-nowrap shrink-0"
                      >
                        <X className="h-3 w-3" />
                        Clear Image
                      </button>
                    </>
                  )}
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <FolderOpen className="h-3 w-3" />
                      Pick from res://img/tilesets
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadProjectTilesetImages()}
                      className="inline-flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Refresh
                    </button>
                  </div>
                  <select
                    value={normalizeAssetPath(currentSet.imagePath ?? '')}
                    onChange={(e) => {
                      if (e.target.value) void handleApplyResPath(e.target.value);
                    }}
                    className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 text-[11px] text-slate-100"
                  >
                    <option value="">
                      {diskTilesetImages.length === 0
                        ? '-- No images in res://img/tilesets yet --'
                        : '-- Select an uploaded tileset image --'}
                    </option>
                    {diskTilesetImages.map((f) => (
                      <option key={f.relativePath} value={normalizeAssetPath(f.relativePath)}>
                        {f.godotUri} ({(f.sizeBytes / 1024).toFixed(1)} KB)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Right 7 cols: Interactive Sprite Sheet Grid Preview */}
              <div className="lg:col-span-7">
                <div className="mb-2 flex items-center justify-between text-[11px] text-slate-300">
                  <span className="font-semibold">
                    Visual Sheet Preview &amp; Clickable Passability Grid
                  </span>
                  <span className="text-slate-400">
                    Click any cell on sheet to toggle O (Passable) / X (Blocked)
                  </span>
                </div>
                {!currentImageSrc ? (
                  <div className="flex h-48 flex-col items-center justify-center rounded border border-dashed border-slate-700 bg-[#0B1120] p-4 text-center text-slate-400">
                    <p className="mb-2">
                      No tileset image linked yet. Tiles currently render using solid colors.
                    </p>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-medium text-emerald-300 hover:bg-emerald-500/25">
                      <Upload className="h-3.5 w-3.5" />
                      Load Image from Disk (.png, .jpg, .webp)
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLoadExternalImage}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="max-h-64 overflow-auto rounded border border-slate-800 bg-[#0B1120] p-2">
                    <div
                      className="relative inline-block border border-slate-700 bg-slate-950"
                      style={{
                        width: `${previewCols * 36}px`,
                        height: `${previewRows * 36}px`,
                      }}
                    >
                      <img
                        src={currentImageSrc}
                        alt={currentSet.name}
                        className="h-full w-full object-fill"
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <div
                        className="absolute inset-0 grid"
                        style={{
                          gridTemplateColumns: `repeat(${previewCols}, 36px)`,
                          gridTemplateRows: `repeat(${previewRows}, 36px)`,
                        }}
                      >
                        {Array.from(
                          { length: Math.min(256, previewCols * previewRows) },
                          (_, id) => {
                            const tile = currentSet.tiles.find((t) => t.id === id);
                            const passable = tile ? tile.passable : true;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => {
                                  if (tile) {
                                    updateTile(id, { passable: !tile.passable });
                                  } else {
                                    updateCurrentSet((ts) => ({
                                      ...ts,
                                      tiles: [
                                        ...ts.tiles,
                                        {
                                          id,
                                          name: `Tile ${id}`,
                                          color: '#334155',
                                          borderColor: '#475569',
                                          passable: false,
                                          terrainTag: 'Ground',
                                        },
                                      ],
                                    }));
                                  }
                                }}
                                title={`Tile #${id} (${passable ? 'O Passable' : 'X Blocked'})`}
                                className="flex items-end justify-between border border-white/15 p-0.5 text-[9px] font-bold hover:border-blue-400 hover:bg-blue-500/20"
                              >
                                <span className="rounded bg-slate-950/75 px-0.5 font-mono text-slate-300">
                                  {id}
                                </span>
                                <span
                                  className={`rounded px-1 ${
                                    passable
                                      ? 'bg-emerald-950/80 text-emerald-300'
                                      : 'bg-red-950/85 text-red-300'
                                  }`}
                                >
                                  {passable ? 'O' : 'X'}
                                </span>
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Tile Definition Table */}
            <div className="overflow-x-auto rounded border border-slate-800 bg-[#0F172A]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-900 text-slate-300">
                  <tr>
                    <th className="px-3 py-2.5">ID</th>
                    <th className="px-3 py-2.5">Preview</th>
                    <th className="px-3 py-2.5">Tile Name</th>
                    <th className="px-3 py-2.5">Fill Color</th>
                    <th className="px-3 py-2.5">Auto-Tile Edge</th>
                    <th className="px-3 py-2.5">Passability</th>
                    <th className="px-3 py-2.5">Terrain Tag</th>
                    <th className="px-3 py-2.5">Animated Tile</th>
                    <th className="w-10 px-2 py-2.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {currentSet.tiles.map((tile) => (
                    <tr key={tile.id} className="hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-400">
                        #{tile.id}
                      </td>
                      <td className="px-3 py-2">
                        <div
                          className="h-7 w-7 rounded-sm border-2"
                          style={renderTilePreviewStyle(tile, 28)}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={tile.name}
                          onChange={(e) => updateTile(tile.id, { name: e.target.value })}
                          className="w-32 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="color"
                          value={tile.color}
                          onChange={(e) => updateTile(tile.id, { color: e.target.value })}
                          className="h-7 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="color"
                          value={tile.borderColor}
                          onChange={(e) =>
                            updateTile(tile.id, { borderColor: e.target.value })
                          }
                          className="h-7 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => updateTile(tile.id, { passable: !tile.passable })}
                          className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                            tile.passable
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {tile.passable ? 'O Passable' : 'X Blocked'}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={tile.terrainTag}
                          onChange={(e) =>
                            updateTile(tile.id, { terrainTag: e.target.value })
                          }
                          className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                            <input
                              type="checkbox"
                              checked={Boolean(tile.animated)}
                              onChange={(e) =>
                                updateTile(tile.id, {
                                  animated: e.target.checked,
                                  animFps: tile.animFps || 3,
                                  animColors:
                                    tile.animColors && tile.animColors.length >= 2
                                      ? tile.animColors
                                      : [tile.color, tile.borderColor, '#38bdf8'],
                                })
                              }
                              className="accent-sky-500"
                            />
                            Anim
                          </label>
                          {tile.animated && (
                            <>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={tile.animFps ?? 3}
                                onChange={(e) =>
                                  updateTile(tile.id, {
                                    animFps: Math.max(1, Number(e.target.value) || 3),
                                  })
                                }
                                title="Animation FPS"
                                className="w-12 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-100"
                              />
                              <input
                                type="color"
                                value={tile.animColors?.[1] ?? tile.borderColor}
                                onChange={(e) => {
                                  const cols = [
                                    ...(tile.animColors ?? [
                                      tile.color,
                                      tile.borderColor,
                                      '#38bdf8',
                                    ]),
                                  ];
                                  cols[1] = e.target.value;
                                  updateTile(tile.id, { animColors: cols });
                                }}
                                title="Shimmer / Frame 2 Color"
                                className="h-6 w-7 cursor-pointer rounded border border-slate-700 bg-transparent"
                              />
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          onClick={() => removeTile(tile.id)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400"
                          title="Remove tile"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 3. TERM TYPE TAB
// ==========================================
interface TermTypeTabProps {
  config: TermTypeConfig;
  onChange: (next: TermTypeConfig) => void;
}

export const TermTypeTab: React.FC<TermTypeTabProps> = ({ config, onChange }) => {
  const [newValues, setNewValues] = useState<Record<string, string>>({
    elements: '',
    weaponTypes: '',
    skillTypes: '',
    entityTags: '',
  });

  const addTypeItem = (
    key: 'elements' | 'weaponTypes' | 'skillTypes' | 'entityTags'
  ) => {
    const val = (newValues[key] ?? '').trim();
    if (!val || config[key].includes(val)) return;
    onChange({ ...config, [key]: [...config[key], val] });
    setNewValues((prev) => ({ ...prev, [key]: '' }));
  };

  const removeTypeItem = (
    key: 'elements' | 'weaponTypes' | 'skillTypes' | 'entityTags',
    item: string
  ) => {
    onChange({ ...config, [key]: config[key].filter((x) => x !== item) });
  };

  const typeSections: {
    key: 'elements' | 'weaponTypes' | 'skillTypes' | 'entityTags';
    title: string;
  }[] = [
    { key: 'elements', title: 'Element Types' },
    { key: 'weaponTypes', title: 'Weapon Types' },
    { key: 'skillTypes', title: 'Skill Types' },
    { key: 'entityTags', title: 'Entity Collision Tags' },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-[#080D1A] p-6">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 cols: Types */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2">
          {typeSections.map((sec) => (
            <div
              key={sec.key}
              className="flex flex-col rounded-lg border border-slate-800 bg-[#131B2E] p-4 text-xs"
            >
              <div className="mb-3 font-semibold text-slate-100">{sec.title}</div>
              <div className="flex-1 space-y-1.5">
                {config[sec.key].map((item, idx) => (
                  <div
                    key={item}
                    className="flex items-center justify-between rounded border border-slate-800 bg-[#0F172A] px-2.5 py-1.5"
                  >
                    <span className="text-slate-200">
                      <span className="mr-2 font-mono text-slate-500">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {item}
                    </span>
                    <button
                      onClick={() => removeTypeItem(sec.key, item)}
                      className="text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2 border-t border-slate-800 pt-3">
                <input
                  type="text"
                  value={newValues[sec.key]}
                  onChange={(e) =>
                    setNewValues((prev) => ({ ...prev, [sec.key]: e.target.value }))
                  }
                  placeholder="Add type..."
                  className="flex-1 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                />
                <button
                  onClick={() => addTypeItem(sec.key)}
                  className="rounded bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-500"
                >
                  Add
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right col: System Terms */}
        <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5 text-xs">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">System Terms</h2>
            <p className="mt-0.5 text-slate-400">
              In-game labels synced to HUD and dialogue prompts
            </p>
          </div>

          {(
            [
              ['hpLabel', 'Health / HP Label'],
              ['currencyUnit', 'Currency Unit'],
              ['interactPrompt', 'Dialogue Continue Prompt'],
              ['confirmLabel', 'Confirm Button Text'],
              ['cancelLabel', 'Cancel Button Text'],
              ['gameOverText', 'Game Over Message'],
            ] as const
          ).map(([field, label]) => (
            <div key={field}>
              <label className="mb-1 block text-slate-400">{label}</label>
              <input
                type="text"
                value={config.terms[field]}
                onChange={(e) =>
                  onChange({
                    ...config,
                    terms: { ...config.terms, [field]: e.target.value },
                  })
                }
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 4. SPRITE2D TAB
// ==========================================
interface Sprite2DTabProps {
  activeFolderName: string;
  sprites: Sprite2DAsset[];
  clips: AnimationClipMeta[];
  particlePresets: ParticlePresetConfig[];
  onChange: (next: Sprite2DAsset[]) => void;
  onChangeClips: (next: AnimationClipMeta[]) => void;
}

const PIXEL_PALETTE = [
  '#38bdf8',
  '#0284c7',
  '#f97316',
  '#ef4444',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#fde68a',
  '#ffffff',
  '#94a3b8',
  '#475569',
  '#0f172a',
];

export const Sprite2DTab: React.FC<Sprite2DTabProps> = ({
  activeFolderName,
  sprites,
  clips,
  particlePresets,
  onChange,
  onChangeClips,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [subMode, setSubMode] = useState<'timeline' | 'pixel'>('timeline');
  const [activeColor, setActiveColor] = useState(PIXEL_PALETTE[0]);
  const [isErasing, setIsErasing] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);

  const sprite = sprites[selectedIdx] ?? sprites[0];

  const updateSprite = (patch: Partial<Sprite2DAsset>) => {
    onChange(sprites.map((s, i) => (i === selectedIdx ? { ...s, ...patch } : s)));
  };

  const paintPixel = (idx: number, forceErase = false) => {
    if (!sprite) return;
    const nextVal = forceErase || isErasing ? '' : activeColor;
    if (sprite.pixels[idx] === nextVal) return;
    const nextPixels = [...sprite.pixels];
    nextPixels[idx] = nextVal;
    updateSprite({ pixels: nextPixels });
  };

  const handleFlipHorizontal = () => {
    if (!sprite) return;
    const next = [...sprite.pixels];
    for (let r = 0; r < sprite.height; r++) {
      for (let c = 0; c < sprite.width; c++) {
        next[r * sprite.width + c] =
          sprite.pixels[r * sprite.width + (sprite.width - 1 - c)];
      }
    }
    updateSprite({ pixels: next });
  };

  const handleNewSprite = () => {
    const id = `spr_custom_${sprites.length + 1}`;
    const created: Sprite2DAsset = {
      id,
      name: `Sprite ${sprites.length + 1}`,
      width: 16,
      height: 16,
      origin: 'Center',
      fps: 6,
      tint: '#ffffff',
      pixels: new Array(16 * 16).fill(''),
    };
    onChange([...sprites, created]);
    setSelectedIdx(sprites.length);
  };

  return (
    <div
      className="flex-1 overflow-y-auto bg-[#080D1A] p-6"
      onMouseUp={() => setIsDrawing(false)}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-5 lg:flex-row">
        {/* Sprite List */}
        <div className="w-full shrink-0 rounded-lg border border-slate-800 bg-[#131B2E] p-4 text-xs lg:w-60">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-semibold text-slate-100">Sprite2D Library</span>
            <button
              onClick={handleNewSprite}
              className="flex items-center gap-1 rounded bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-500"
            >
              <Plus className="h-3 w-3" />
              New
            </button>
          </div>

          <div className="space-y-1.5">
            {sprites.map((sp, idx) => (
              <button
                key={sp.id}
                onClick={() => setSelectedIdx(idx)}
                className={`flex w-full items-center gap-3 rounded px-2.5 py-2 text-left transition-colors ${
                  idx === selectedIdx
                    ? 'bg-blue-600/20 text-blue-200 ring-1 ring-blue-500'
                    : 'bg-[#0F172A] text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div
                  className="grid h-7 w-7 shrink-0 rounded border border-slate-700 bg-slate-950"
                  style={{ gridTemplateColumns: `repeat(${sp.width}, 1fr)` }}
                >
                  {sp.pixels.map((p, pi) => (
                    <div key={pi} style={{ backgroundColor: p || 'transparent' }} />
                  ))}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-medium">{sp.name}</div>
                  <div className="font-mono text-[10px] text-slate-500">{sp.id}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Pixel Editor OR Sheet & Hitbox Timeline Editor */}
        {!sprite ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#131B2E] p-10 text-center text-xs text-slate-400">
            <p className="mb-3">No sprites created in this project yet.</p>
            <button
              type="button"
              onClick={handleNewSprite}
              className="flex items-center gap-1.5 rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Blank 16x16 Sprite
            </button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  {sprite.name} — Sprite Sheet, Hitbox & Frame Timeline
                </h2>
                <p className="text-[11px] text-slate-400">
                  Slice sprite sheets and bind per-frame Hitbox, Hurtbox, SFX, and Particle triggers
                </p>
              </div>
              <div className="flex items-center gap-1 rounded border border-slate-800 bg-[#0F172A] p-1">
                <button
                  type="button"
                  onClick={() => setSubMode('timeline')}
                  className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                    subMode === 'timeline'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  Sheet & Hitbox Timeline
                </button>
                <button
                  type="button"
                  onClick={() => setSubMode('pixel')}
                  className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                    subMode === 'pixel'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Grid className="h-3.5 w-3.5" />
                  16x16 Pixel Draw
                </button>
              </div>
            </div>

            {subMode === 'timeline' ? (
              <SpriteAnimationEditor
                activeFolderName={activeFolderName}
                sprite={sprite}
                clips={clips}
                particlePresets={particlePresets}
                onChangeClips={onChangeClips}
                onUpdateSprite={updateSprite}
              />
            ) : (
              <div className="flex flex-1 flex-col gap-5 md:flex-row">
                {/* Pixel Canvas */}
                <div className="flex flex-col items-center">
                  <div className="mb-2 flex w-full items-center justify-between">
                    <span className="font-semibold text-slate-200">
                      16x16 Pixel Editor (Live on Viewport)
                    </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setIsErasing((e) => !e)}
                    className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                      isErasing
                        ? 'bg-red-600 text-white'
                        : 'border border-slate-700 bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Eraser className="h-3 w-3" />
                    Eraser
                  </button>
                  <button
                    onClick={handleFlipHorizontal}
                    className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                  >
                    <FlipHorizontal className="h-3 w-3" />
                    Flip H
                  </button>
                </div>
              </div>

              <div
                onContextMenu={(e) => e.preventDefault()}
                className="grid select-none border border-slate-700 bg-[#0B1120]"
                style={{
                  gridTemplateColumns: `repeat(${sprite.width}, 20px)`,
                  gridTemplateRows: `repeat(${sprite.height}, 20px)`,
                }}
              >
                {sprite.pixels.map((col, idx) => (
                  <div
                    key={idx}
                    onMouseDown={(e) => {
                      setIsDrawing(true);
                      paintPixel(idx, e.button === 2);
                    }}
                    onMouseEnter={(e) => {
                      if (isDrawing) paintPixel(idx, (e.buttons & 2) !== 0);
                    }}
                    style={{ backgroundColor: col || 'transparent' }}
                    className="h-5 w-5 border border-white/[0.04] hover:ring-1 hover:ring-white/60"
                  />
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {PIXEL_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => {
                      setActiveColor(hex);
                      setIsErasing(false);
                    }}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded border ${
                      activeColor === hex && !isErasing
                        ? 'scale-110 border-white ring-2 ring-blue-500'
                        : 'border-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Sprite Properties */}
            <div className="flex-1 space-y-4 border-t border-slate-800 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5">
              <div className="font-semibold text-slate-100">Sprite2D Properties</div>
              <div>
                <label className="mb-1 block text-slate-400">Sprite Name</label>
                <input
                  type="text"
                  value={sprite.name}
                  onChange={(e) => updateSprite({ name: e.target.value })}
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Origin Anchor</label>
                  <select
                    value={sprite.origin}
                    onChange={(e) =>
                      updateSprite({
                        origin: e.target.value as Sprite2DAsset['origin'],
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="TopLeft">TopLeft</option>
                    <option value="Center">Center</option>
                    <option value="BottomCenter">BottomCenter</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Animation FPS</label>
                  <input
                    type="number"
                    value={sprite.fps}
                    onChange={(e) =>
                      updateSprite({ fps: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                <div className="mb-2 text-slate-400">1x & 2x Preview</div>
                <div className="flex items-center gap-6">
                  <div
                    className="grid h-8 w-8 border border-slate-800"
                    style={{ gridTemplateColumns: `repeat(${sprite.width}, 1fr)` }}
                  >
                    {sprite.pixels.map((p, i) => (
                      <div key={i} style={{ backgroundColor: p || 'transparent' }} />
                    ))}
                  </div>
                  <div
                    className="grid h-16 w-16 border border-slate-800"
                    style={{ gridTemplateColumns: `repeat(${sprite.width}, 1fr)` }}
                  >
                    {sprite.pixels.map((p, i) => (
                      <div key={i} style={{ backgroundColor: p || 'transparent' }} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
