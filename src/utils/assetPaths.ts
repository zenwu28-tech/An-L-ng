export type CanonicalAssetCategory =
  | 'tilesets'
  | 'sprites'
  | 'vfx'
  | 'icons'
  | 'pictures'
  | 'audio_bgm'
  | 'audio_bgs'
  | 'audio_sfx';

export interface ResourceDirectoryMapping {
  category: CanonicalAssetCategory;
  label: string;
  makerForgeDir: string;
  rpgMakerDir: string;
  godotUri: string;
  extensions: string[];
}

export interface ProjectAssetFileEntry {
  relativePath: string;
  godotUri: string;
  rpgMakerPath: string;
  category: string;
  fileName: string;
  sizeBytes: number;
  kind: 'image' | 'audio' | 'data' | 'other';
  url?: string;
}

export const RESOURCE_DIR_STRUCTURE: ResourceDirectoryMapping[] = [
  {
    category: 'tilesets',
    label: 'Tilesets',
    makerForgeDir: 'assets/tilesets',
    rpgMakerDir: 'img/tilesets',
    godotUri: 'res://img/tilesets',
    extensions: ['.png', '.webp', '.jpg'],
  },
  {
    category: 'sprites',
    label: 'Characters / Sprite2D',
    makerForgeDir: 'assets/sprites',
    rpgMakerDir: 'img/characters',
    godotUri: 'res://img/characters',
    extensions: ['.png', '.webp', '.jpg'],
  },
  {
    category: 'vfx',
    label: 'VFX & Animations',
    makerForgeDir: 'assets/vfx',
    rpgMakerDir: 'img/animations',
    godotUri: 'res://img/animations',
    extensions: ['.png', '.webp', '.jpg'],
  },
  {
    category: 'icons',
    label: 'Icons / System UI',
    makerForgeDir: 'assets/icons',
    rpgMakerDir: 'img/system',
    godotUri: 'res://img/system',
    extensions: ['.png', '.webp', '.jpg'],
  },
  {
    category: 'pictures',
    label: 'Pictures / Portraits',
    makerForgeDir: 'assets/pictures',
    rpgMakerDir: 'img/pictures',
    godotUri: 'res://img/pictures',
    extensions: ['.png', '.webp', '.jpg'],
  },
  {
    category: 'audio_bgm',
    label: 'Audio BGM',
    makerForgeDir: 'assets/audio/bgm',
    rpgMakerDir: 'audio/bgm',
    godotUri: 'res://audio/bgm',
    extensions: ['.wav', '.ogg', '.mp3'],
  },
  {
    category: 'audio_bgs',
    label: 'Audio BGS',
    makerForgeDir: 'assets/audio/bgs',
    rpgMakerDir: 'audio/bgs',
    godotUri: 'res://audio/bgs',
    extensions: ['.wav', '.ogg', '.mp3'],
  },
  {
    category: 'audio_sfx',
    label: 'Audio SFX / SE',
    makerForgeDir: 'assets/audio/sfx',
    rpgMakerDir: 'audio/se',
    godotUri: 'res://audio/se',
    extensions: ['.wav', '.ogg', '.mp3'],
  },
];

const RPG_TO_ASSET_PREFIXES: Array<[string, string]> = [
  ['img/tilesets/', 'assets/tilesets/'],
  ['img/characters/', 'assets/sprites/'],
  ['img/sv_actors/', 'assets/sprites/'],
  ['img/enemies/', 'assets/sprites/'],
  ['img/animations/', 'assets/vfx/'],
  ['img/system/', 'assets/icons/'],
  ['img/pictures/', 'assets/pictures/'],
  ['img/faces/', 'assets/pictures/'],
  ['img/titles1/', 'assets/pictures/'],
  ['img/titles2/', 'assets/pictures/'],
  ['audio/bgm/', 'assets/audio/bgm/'],
  ['audio/bgs/', 'assets/audio/bgs/'],
  ['audio/se/', 'assets/audio/sfx/'],
  ['audio/me/', 'assets/audio/sfx/'],
  ['audio/sfx/', 'assets/audio/sfx/'],
];

const ASSET_TO_RPG_PREFIXES: Array<[string, string]> = [
  ['assets/tilesets/', 'img/tilesets/'],
  ['assets/sprites/', 'img/characters/'],
  ['assets/vfx/', 'img/animations/'],
  ['assets/icons/', 'img/system/'],
  ['assets/pictures/', 'img/pictures/'],
  ['assets/audio/bgm/', 'audio/bgm/'],
  ['assets/audio/bgs/', 'audio/bgs/'],
  ['assets/audio/sfx/', 'audio/se/'],
];

/**
 * Normalizes Godot `res://...`, RPG Maker (`img/...`, `audio/...`), and MakerForge (`assets/...`)
 * asset URIs into canonical relative project paths (`assets/...` or `data/...`).
 */
export function normalizeAssetPath(rawPath: string): string {
  if (!rawPath || typeof rawPath !== 'string') return '';
  let clean = rawPath.trim().replace(/\\/g, '/');
  if (clean.startsWith('res://')) {
    clean = clean.slice('res://'.length);
  }
  clean = clean.replace(/^\/+/, '');
  if (clean.startsWith('res/')) {
    clean = clean.slice('res/'.length);
  }
  const lower = clean.toLowerCase();
  for (const [rpgPrefix, assetPrefix] of RPG_TO_ASSET_PREFIXES) {
    if (lower.startsWith(rpgPrefix)) {
      return assetPrefix + clean.slice(rpgPrefix.length);
    }
  }
  return clean;
}

export function toRpgMakerPath(rawPath: string): string {
  const canonical = normalizeAssetPath(rawPath);
  if (!canonical) return '';
  const lower = canonical.toLowerCase();
  for (const [assetPrefix, rpgPrefix] of ASSET_TO_RPG_PREFIXES) {
    if (lower.startsWith(assetPrefix)) {
      return rpgPrefix + canonical.slice(assetPrefix.length);
    }
  }
  return canonical;
}

export function toGodotResUri(rawPath: string): string {
  const rpg = toRpgMakerPath(rawPath);
  return rpg ? `res://${rpg}` : 'res://';
}

export function resolveAssetPreviewUrl(folderName: string, rawPath: string): string | null {
  const canonical = normalizeAssetPath(rawPath);
  if (!canonical) return null;
  const parts = canonical.split('/');
  if (parts.length === 3 && parts[0] === 'assets') {
    const [, category, filename] = parts;
    if (['tilesets', 'vfx', 'icons', 'sprites', 'pictures'].includes(category)) {
      return `/api/projects/${encodeURIComponent(folderName)}/assets/${encodeURIComponent(category)}/${encodeURIComponent(filename)}`;
    }
  }
  if (parts.length === 4 && parts[0] === 'assets' && parts[1] === 'audio') {
    const [, , category, filename] = parts;
    if (['bgm', 'bgs', 'sfx'].includes(category)) {
      return `/api/projects/${encodeURIComponent(folderName)}/audio/${encodeURIComponent(category)}/${encodeURIComponent(filename)}`;
    }
  }
  return null;
}
