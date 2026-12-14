import { TilesetData } from '../types/engine';
import { apiFetch } from './apiClient';
import { normalizeAssetPath, resolveAssetPreviewUrl, toGodotResUri } from './assetPaths';

const FALLBACK_TILE_SWATCHES = [
  ['#334155', '#475569'],
  ['#166534', '#22c55e'],
  ['#1e3a8a', '#38bdf8'],
  ['#78350f', '#d97706'],
  ['#581c87', '#a855f7'],
  ['#475569', '#94a3b8'],
];

export function resolveTilesetImageSrc(
  folderName: string,
  tileset?: Pick<TilesetData, 'imagePath' | 'customImageUrl'> | null
): string | null {
  if (!tileset) return null;
  if (tileset.customImageUrl && tileset.customImageUrl.trim()) {
    return tileset.customImageUrl.trim();
  }
  if (tileset.imagePath && tileset.imagePath.trim()) {
    const resolved = resolveAssetPreviewUrl(folderName, tileset.imagePath);
    if (resolved) return resolved;
    if (/^(data:|https?:|blob:|\/)/i.test(tileset.imagePath.trim())) {
      return tileset.imagePath.trim();
    }
  }
  return null;
}

export function measureImageDimensions(
  src: string
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined' || !src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width || 0,
        height: img.naturalHeight || img.height || 0,
      });
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function sliceTilesetFromDimensions(
  tileset: TilesetData,
  imgWidth: number,
  imgHeight: number,
  tileSizeOverride?: number,
  maxTiles = 256
): TilesetData {
  const ts = Math.max(8, Math.min(128, Math.floor(tileSizeOverride ?? tileset.tileSize ?? 32)));
  const cols = Math.max(1, Math.floor(Math.max(ts, imgWidth) / ts));
  const rows = Math.max(1, Math.floor(Math.max(ts, imgHeight) / ts));
  const total = Math.max(1, Math.min(maxTiles, cols * rows));

  const existingById = new Map(tileset.tiles.map((t) => [t.id, t]));
  const nextTiles = Array.from({ length: total }, (_, id) => {
    const existing = existingById.get(id);
    if (existing) return existing;
    const [color, borderColor] = FALLBACK_TILE_SWATCHES[id % FALLBACK_TILE_SWATCHES.length];
    return {
      id,
      name: `Tile ${id}`,
      color,
      borderColor,
      passable: true,
      terrainTag: 'Ground',
    };
  });

  return {
    ...tileset,
    tileSize: ts,
    columns: cols,
    rows,
    tiles: nextTiles,
  };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadTilesetImageFile(
  folderName: string,
  file: File
): Promise<{
  relativePath: string;
  godotUri: string;
  assetUrl: string | null;
  dataUrl: string;
  width: number;
  height: number;
  uploadedToServer: boolean;
}> {
  const dataUrl = await readFileAsDataUrl(file);
  const dims = await measureImageDimensions(dataUrl);
  const width = dims?.width ?? 0;
  const height = dims?.height ?? 0;

  try {
    const res = await apiFetch(
      `/api/projects/${encodeURIComponent(folderName)}/upload-asset`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: 'tilesets',
          fileName: file.name,
          base64Data: dataUrl,
        }),
      }
    );
    const payload = (await res.json()) as {
      ok?: boolean;
      relativePath?: string;
      godotUri?: string;
      assetUrl?: string;
    };
    if (res.ok && payload.ok && payload.relativePath) {
      return {
        relativePath: payload.relativePath,
        godotUri: payload.godotUri ?? toGodotResUri(payload.relativePath),
        assetUrl: payload.assetUrl ?? resolveAssetPreviewUrl(folderName, payload.relativePath),
        dataUrl,
        width,
        height,
        uploadedToServer: true,
      };
    }
  } catch {
    // Fallback cleanly to local data URL + canonical path when offline
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const rel = normalizeAssetPath(`assets/tilesets/${safeName}`);
  return {
    relativePath: rel,
    godotUri: toGodotResUri(rel),
    assetUrl: null,
    dataUrl,
    width,
    height,
    uploadedToServer: false,
  };
}
