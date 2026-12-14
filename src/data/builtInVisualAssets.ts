export interface BuiltInTitleBackdrop {
  id: string;
  label: string;
  genreHint: string;
  url: string;
  recommendedAccent: string;
  recommendedTopBg: string;
  recommendedBottomBg: string;
}

export interface BuiltInIconSheetPreset {
  id: string;
  label: string;
  sheetPath: string;
  customImageUrl?: string;
  columns: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  description: string;
}

export interface BuiltInVfxSheetPreset {
  id: string;
  label: string;
  sheetPath: string;
  columns: number;
  rows: number;
  startFrame: number;
  endFrame: number;
  fps: number;
  frameWidth: number;
  frameHeight: number;
  description: string;
}

export const BUILT_IN_TITLE_BACKDROPS: BuiltInTitleBackdrop[] = [
  {
    id: 'title_fantasy_ruins',
    label: 'Ancient Ruins & Lanterns',
    genreHint: 'Action RPG / Fantasy',
    url: '/src/assets/images/title_fantasy_ruins_1796986766633.jpg',
    recommendedAccent: '#38bdf8',
    recommendedTopBg: '#07141f',
    recommendedBottomBg: '#0d2638',
  },
  {
    id: 'title_crimson_street',
    label: 'Rainy Dojo Courtyard',
    genreHint: "2.5D Beat'em Up / Fighter",
    url: '/src/assets/images/title_crimson_street_1796986766115.jpg',
    recommendedAccent: '#fbbf24',
    recommendedTopBg: '#0b1024',
    recommendedBottomBg: '#1c2440',
  },
  {
    id: 'title_sky_citadel',
    label: 'Crimson Sky Citadel',
    genreHint: 'Platformer / Metroidvania',
    url: '/src/assets/images/title_sky_citadel_1796986765405.jpg',
    recommendedAccent: '#fb923c',
    recommendedTopBg: '#1b1020',
    recommendedBottomBg: '#3b1c26',
  },
];

export const BUILT_IN_ICON_SHEETS: BuiltInIconSheetPreset[] = [
  {
    id: 'vector_48',
    label: 'Vector RPG Icons (48)',
    sheetPath: 'assets/icons/iconset.png',
    customImageUrl: undefined,
    columns: 8,
    rows: 6,
    cellWidth: 32,
    cellHeight: 32,
    description: 'Crisp built-in 48-icon vector set (8x6 grid) matching RPG items, weapons & skills.',
  },
  {
    id: 'painted_rpg_64',
    label: 'Pixel-Painted RPG Sheet (64)',
    sheetPath: 'assets/icons/rpg_painted_64.jpg',
    customImageUrl: '/src/assets/images/asset_rpg_icons_1796986769107.jpg',
    columns: 8,
    rows: 8,
    cellWidth: 128,
    cellHeight: 128,
    description: 'High-detail pixel-painterly 8x8 sheet (64 icons: potions, swords, axes, bows, staffs, shields, rings, gems, keys & scrolls).',
  },
];

export const BUILT_IN_VFX_SHEETS: BuiltInVfxSheetPreset[] = [
  {
    id: 'vfx_crescent_slash',
    label: 'Golden Crescent Slash & Burst (8f)',
    sheetPath: '/src/assets/images/asset_vfx_slash_1796986768592.jpg',
    columns: 4,
    rows: 4,
    startFrame: 4,
    endFrame: 11,
    fps: 16,
    frameWidth: 256,
    frameHeight: 256,
    description: '8-frame golden-amber sword arc + cyan shockwave burst sliced from 4x4 VFX sheet (frames 4..11).',
  },
];
