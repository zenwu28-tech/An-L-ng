import {
  DEFAULT_MAP_CAMERA,
  DEFAULT_MAP_LIGHTING,
  INITIAL_DASH_PLUGIN,
  INITIAL_DATABASE,
  INITIAL_GAME_SYSTEM,
  INITIAL_ICON_SHEET,
  INITIAL_PLUGINS_CONFIG,
  INITIAL_SYSTEM_UI,
  INITIAL_TERM_TYPES,
} from '../data/initialProject';
import { createDemoGuideWorkspace } from '../data/demoGuideProject';
import { MapData, ProjectWorkspaceState } from '../types/engine';
import { createInitialLocalizationData } from './localization';
import { DEFAULT_COMBAT_FORMULAS } from './skillTagSystem';

export function sanitizeFolderSlug(raw: string, fallback = 'NewProject'): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 64);
  if (!cleaned || cleaned === '.' || cleaned === '..') return fallback;
  return cleaned;
}

export function createNewProjectWorkspace(options: {
  folderName: string;
  projectName: string;
  mapCols: number;
  mapRows: number;
  tileSize: number;
  template?: 'blank' | 'demo_guide';
}): ProjectWorkspaceState {
  const folderName = sanitizeFolderSlug(options.folderName, 'NewProject');
  const projectName = options.projectName.trim() || folderName;

  if (options.template === 'demo_guide') {
    const guide = createDemoGuideWorkspace();
    return {
      ...guide,
      folderName: options.folderName ? folderName : guide.folderName,
      projectName: options.projectName.trim() || guide.projectName,
    };
  }

  const width = Math.max(10, Math.min(60, options.mapCols));
  const height = Math.max(8, Math.min(40, options.mapRows));
  const tileSize = Math.max(16, Math.min(64, options.tileSize));

  const ground = new Array(width * height).fill(-1);
  const walls = new Array(width * height).fill(-1);

  const starterMap: MapData = {
    id: 'map_01',
    name: 'Main Map',
    width,
    height,
    tileSize,
    tilesetId: '',
    backgroundColor: '#0f1624',
    ySortEnabled: true,
    physics: {
      mode: 'TopDown2D',
      gravityX: 0,
      gravityY: 0,
      airDrag: 0.95,
      zLaneThickness: 26,
      floorY: 0,
      enablePushboxes: false,
    },
    camera: { ...DEFAULT_MAP_CAMERA, snapGridSize: tileSize },
    audio: {
      autoPlayBgm: false,
      bgmPath: '',
      bgmVolume: 0.75,
      fadeInSeconds: 0.5,
      autoPlayBgs: false,
      bgsPath: '',
      bgsVolume: 0.45,
      fadeOutBgmOnExit: true,
    },
    parallaxLayers: [],
    fogLayer: {
      enabled: false,
      style: 'Sunbeams',
      color: '#fef08a',
      opacity: 0.18,
      speedX: 12,
      speedY: 4,
      scale: 1.0,
    },
    lighting: { ...DEFAULT_MAP_LIGHTING, enabled: false },
    layers: [
      {
        id: 'layer_ground',
        name: 'Ground',
        type: 'TileLayer',
        visible: true,
        hasCollision: false,
        autoTileEnabled: true,
        renderPass: 'Ground',
        ySortOffset: 0,
        tiles: ground,
      },
      {
        id: 'layer_walls',
        name: 'Walls',
        type: 'TileLayer',
        visible: true,
        hasCollision: true,
        autoTileEnabled: true,
        renderPass: 'YSort',
        ySortOffset: 0,
        tiles: walls,
      },
    ],
    entities: [],
  };

  const cleanDatabase = {
    version: 2,
    tables: JSON.parse(JSON.stringify(INITIAL_DATABASE.tables)).map(
      (t: (typeof INITIAL_DATABASE.tables)[number]) => ({
        ...t,
        rows: [],
      })
    ),
  };

  const baseGameSystem = JSON.parse(JSON.stringify(INITIAL_GAME_SYSTEM));
  const cleanGameSystem = {
    ...baseGameSystem,
    startScreen: {
      ...baseGameSystem.startScreen,
      titleText: projectName,
      subtitleText: '',
      footerText: 'Press Enter or Click Start',
    },
    characters: [],
    pets: [],
    partyAiConfig: {
      deployPartyCompanions: true,
      maxActiveAllies: 3,
      followDistance: 54,
    },
    startingItems: [],
    skills: [],
    combos: [],
    quests: [],
    statusEffects: [],
    craftingRecipes: [],
    equipmentTemplates: [],
    formulas: { ...DEFAULT_COMBAT_FORMULAS },
    hud: {
      ...baseGameSystem.hud,
      skillSlots: [],
    },
  };

  const cleanPluginsConfig = JSON.parse(JSON.stringify(INITIAL_PLUGINS_CONFIG));
  cleanPluginsConfig.activeGenreKit = undefined;
  cleanPluginsConfig.plugins = cleanPluginsConfig.plugins.map(
    (p: (typeof INITIAL_PLUGINS_CONFIG.plugins)[number]) => ({
      ...p,
      enabled: false,
    })
  );

  const cleanSystemUi = {
    ...JSON.parse(JSON.stringify(INITIAL_SYSTEM_UI)),
    gameTitle: projectName,
    startMapId: 'map_01',
    hud: cleanGameSystem.hud,
  };

  return {
    schemaVersion: 2,
    folderName,
    projectName,
    activeMapId: 'map_01',
    maps: [starterMap],
    behaviors: {},
    commonEvents: [],
    jsonScripts: [],
    database: cleanDatabase,
    systemUi: cleanSystemUi,
    gameSystem: cleanGameSystem,
    tilesets: [],
    termTypes: JSON.parse(JSON.stringify(INITIAL_TERM_TYPES)),
    sprites: [],
    iconSheet: JSON.parse(JSON.stringify(INITIAL_ICON_SHEET)),
    clips: [],
    dashPlugin: { ...JSON.parse(JSON.stringify(INITIAL_DASH_PLUGIN)), enabled: false },
    pluginsConfig: cleanPluginsConfig,
    particleSystem: {
      presets: [],
      activeWeatherPresetId: '',
      transferPresetId: '',
    },
    localization: createInitialLocalizationData(),
  };
}

export function createCleanStartupWorkspace(): ProjectWorkspaceState {
  return createNewProjectWorkspace({
    folderName: 'NewProject',
    projectName: 'New Project',
    mapCols: 25,
    mapRows: 17,
    tileSize: 32,
    template: 'blank',
  });
}

export function buildPreviewFolderTree(folderName: string, state?: Partial<ProjectWorkspaceState>): string[] {
  const safe = sanitizeFolderSlug(folderName, 'NewProject');
  const mapFiles = (state?.maps ?? [{ id: 'map_01' }]).map((m) => `  data/maps/${m.id}.json`);
  const behaviorFiles = Object.keys(state?.behaviors ?? {}).map((b) => `  data/behaviors/${b}.json`);
  const scriptFiles = (state?.jsonScripts ?? [])
    .filter((s) => typeof s.filePath === 'string' && s.filePath.trim())
    .map((s) => `  ${s.filePath}`);
  const tilesetFiles = (state?.tilesets ?? []).map(
    (ts) => `  data/tilesets/${ts.id}.tileset.json`
  );
  return [
    `${safe}/`,
    `  project.json`,
    `  data/`,
    ...mapFiles,
    `  data/behaviors/`,
    ...behaviorFiles,
    `  data/database/custom_database.json`,
    ...tilesetFiles,
    ...scriptFiles,
    `  data/common_events.json`,
    `  data/game_system.json`,
    `  data/system_ui.json`,
    `  data/term_types.json`,
    `  data/sprites2d.json`,
    `  data/plugins_config.json`,
    `  data/particles.json`,
    `  data/localization.json`,
    `  res/  (Godot res:// alias root)`,
    `  img/tilesets/   <-> assets/tilesets/`,
    `  img/characters/ <-> assets/sprites/`,
    `  img/animations/ <-> assets/vfx/`,
    `  img/system/     <-> assets/icons/`,
    `  img/pictures/   <-> assets/pictures/`,
    `  assets/icons/iconset.meta.json`,
    `  assets/sprites/hero_sheet.meta.json`,
    `  assets/audio/bgm/`,
    `  assets/audio/bgs/`,
    `  assets/audio/sfx/`,
    `  plugins/`,
  ];
}
