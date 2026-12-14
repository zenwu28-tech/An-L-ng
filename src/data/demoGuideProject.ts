import {
  BehaviorData,
  CommonEventData,
  CustomDatabaseData,
  JsonScriptAsset,
  LocalizationData,
  MapData,
  ProjectWorkspaceState,
} from '../types/engine';
import {
  DEFAULT_ENEMY_AI,
  DEFAULT_LOOT_TABLE,
  DEFAULT_MAP_AUDIO,
  DEFAULT_MAP_CAMERA,
  DEFAULT_MAP_LIGHTING,
  INITIAL_ANIMATION_CLIPS,
  INITIAL_DASH_PLUGIN,
  INITIAL_DATABASE,
  INITIAL_GAME_SYSTEM,
  INITIAL_ICON_SHEET,
  INITIAL_PARTICLE_SYSTEM,
  INITIAL_PLUGINS_CONFIG,
  INITIAL_SPRITES,
  INITIAL_SYSTEM_UI,
  INITIAL_TERM_TYPES,
  INITIAL_TILESETS,
} from './initialProject';
import { createGenreStateMachineTemplate } from '../utils/physicsCore';
import { DEFAULT_LOCALES } from '../utils/localization';

export const DEMO_GUIDE_FOLDER_NAME = 'DemoGuideProject';
export const DEMO_GUIDE_PROJECT_NAME = 'MakerForge Engine Guide';

function createGuideHubMap(): MapData {
  const width = 26;
  const height = 18;
  const ground = new Array(width * height).fill(0);
  const walls = new Array(width * height).fill(-1);

  for (let c = 0; c < width; c++) {
    walls[c] = 3;
    walls[(height - 1) * width + c] = 3;
  }
  for (let r = 0; r < height; r++) {
    walls[r * width] = 3;
    walls[r * width + (width - 1)] = 3;
  }
  // Central cobblestone plaza & walkway paths
  for (let c = 3; c <= 22; c++) {
    ground[8 * width + c] = 1;
    ground[9 * width + c] = 1;
  }
  for (let r = 3; r <= 14; r++) {
    ground[r * width + 12] = 1;
    ground[r * width + 13] = 1;
  }
  // Decorative stone pillars
  walls[5 * width + 10] = 3;
  walls[5 * width + 15] = 3;
  walls[12 * width + 10] = 3;
  walls[12 * width + 15] = 3;

  return {
    id: 'guide_01_hub',
    name: '01. Hub & Event Guide (TopDown 2D)',
    width,
    height,
    tileSize: 32,
    tilesetId: 'tileset_forest',
    backgroundColor: '#0b1220',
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
    camera: { ...DEFAULT_MAP_CAMERA },
    audio: { ...DEFAULT_MAP_AUDIO, autoPlayBgs: true },
    parallaxLayers: [
      {
        id: 'px_guide_canopy',
        name: 'Distant Canopy',
        enabled: true,
        style: 'Forest',
        colorA: '#091322',
        colorB: '#13312b',
        scrollX: 0.25,
        scrollY: 0.15,
        autoScrollX: 5,
        autoScrollY: 0,
        opacity: 0.45,
        yOffset: 0,
        heightScale: 1,
      },
    ],
    fogLayer: {
      enabled: true,
      style: 'Sunbeams',
      color: '#fde68a',
      opacity: 0.12,
      speedX: 10,
      speedY: 2,
      scale: 1,
    },
    lighting: { ...DEFAULT_MAP_LIGHTING, enabled: false },
    layers: [
      {
        id: 'layer_ground',
        name: 'Ground (Walkable)',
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
        name: 'Walls (YSort + Collision)',
        type: 'TileLayer',
        visible: true,
        hasCollision: true,
        autoTileEnabled: true,
        renderPass: 'YSort',
        ySortOffset: 0,
        tiles: walls,
      },
    ],
    entities: [
      {
        instanceId: 'guide_player',
        name: 'Hero (Player)',
        prefabId: 'prefab_player',
        spriteId: 'spr_player',
        x: 96,
        y: 264,
        layerOrder: 10,
        tags: ['player'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 26,
          height: 26,
          radius: 13,
          offsetX: 1,
          offsetY: 1,
          gravityScale: 0,
          isSolid: true,
          isStatic: false,
        },
        behaviorId: '',
        initialLocalVars: { speed: 175 },
      },
      {
        instanceId: 'npc_guide_tiles',
        name: 'Guide: Map & Lighting',
        prefabId: 'prefab_totem',
        spriteId: 'spr_player',
        x: 192,
        y: 160,
        layerOrder: 10,
        tags: ['interactable', 'guide'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: true,
          isStatic: true,
        },
        behaviorId: 'beh_guide_tiles',
        initialLocalVars: {},
      },
      {
        instanceId: 'npc_guide_events',
        name: 'Guide: Events & Dialogue Tree',
        prefabId: 'prefab_totem',
        spriteId: 'spr_player',
        x: 384,
        y: 160,
        layerOrder: 10,
        tags: ['interactable', 'guide'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: true,
          isStatic: true,
        },
        behaviorId: 'beh_guide_events',
        initialLocalVars: {},
      },
      {
        instanceId: 'npc_guide_fsm',
        name: 'Guide: FSM & Plugins (F10)',
        prefabId: 'prefab_totem',
        spriteId: 'spr_player',
        x: 576,
        y: 160,
        layerOrder: 10,
        tags: ['interactable', 'guide'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: true,
          isStatic: true,
        },
        behaviorId: 'beh_guide_fsm',
        initialLocalVars: {},
      },
      {
        instanceId: 'guide_chest_01',
        name: 'Guide Chest (SelfSwitch + CallJson)',
        prefabId: 'prefab_chest',
        spriteId: 'spr_chest',
        x: 384,
        y: 352,
        layerOrder: 9,
        tags: ['interactable'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 26,
          radius: 14,
          offsetX: 0,
          offsetY: 2,
          gravityScale: 0,
          isSolid: true,
          isStatic: true,
        },
        behaviorId: 'beh_guide_chest',
        initialLocalVars: {},
      },
      {
        instanceId: 'guide_slime_01',
        name: 'Patrol Slime (Enemy AI & Loot)',
        prefabId: 'prefab_slime',
        spriteId: 'spr_slime',
        x: 544,
        y: 384,
        layerOrder: 10,
        tags: ['enemy'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 26,
          height: 24,
          radius: 13,
          offsetX: 1,
          offsetY: 2,
          gravityScale: 0,
          isSolid: true,
          isStatic: false,
        },
        behaviorId: '',
        enemyAi: {
          ...DEFAULT_ENEMY_AI,
          preset: 'Patrol',
          enabled: true,
          patrolRadius: 72,
          moveSpeed: 65,
        },
        lootTable: { ...DEFAULT_LOOT_TABLE },
        initialLocalVars: { hp: 60, max_hp: 60 },
      },
      {
        instanceId: 'guide_totem_01',
        name: 'Light Totem (PointLight + Ranged AI)',
        prefabId: 'prefab_totem',
        spriteId: 'spr_totem',
        x: 640,
        y: 352,
        layerOrder: 10,
        tags: ['enemy', 'hazard'],
        pointLight: {
          enabled: true,
          color: '#fb923c',
          radius: 145,
          intensity: 0.95,
          flickerSpeed: 7,
          flickerAmount: 0.1,
          offsetX: 0,
          offsetY: -4,
        },
        physicsOverride: {
          colliderType: 'Circle',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: true,
          isStatic: true,
        },
        behaviorId: '',
        enemyAi: {
          ...DEFAULT_ENEMY_AI,
          preset: 'RangedKite',
          enabled: true,
          visionRange: 210,
          rangedAttackCooldown: 2.6,
        },
        initialLocalVars: { hp: 80, max_hp: 80 },
      },
      {
        instanceId: 'guide_portal_1to2',
        name: 'Portal → 02. Platformer Guide',
        prefabId: 'prefab_chest',
        spriteId: 'spr_totem',
        x: 736,
        y: 256,
        layerOrder: 8,
        pointLight: {
          enabled: true,
          color: '#38bdf8',
          radius: 110,
          intensity: 0.85,
          flickerSpeed: 4,
          flickerAmount: 0.08,
          offsetX: 0,
          offsetY: 0,
        },
        tags: ['portal', 'interactable'],
        physicsOverride: {
          colliderType: 'Circle',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: false,
          isStatic: true,
        },
        behaviorId: 'beh_portal_1to2',
        initialLocalVars: {},
      },
    ],
  };
}

function createPlatformerGuideMap(): MapData {
  const width = 25;
  const height = 17;
  const ground = new Array(width * height).fill(4);
  const walls = new Array(width * height).fill(-1);

  for (let c = 0; c < width; c++) {
    walls[c] = 3;
    walls[(height - 1) * width + c] = 3;
    walls[(height - 2) * width + c] = 3;
  }
  for (let r = 0; r < height; r++) {
    walls[r * width] = 3;
    walls[r * width + (width - 1)] = 3;
  }
  // Stepped platformer ledges for Coyote Time & Double Jump demo
  for (let c = 6; c <= 10; c++) walls[12 * width + c] = 3;
  for (let c = 12; c <= 16; c++) walls[9 * width + c] = 3;
  for (let c = 18; c <= 22; c++) walls[11 * width + c] = 3;

  return {
    id: 'guide_02_platformer',
    name: '02. Platformer & Run-Gun Guide (Side 2D)',
    width,
    height,
    tileSize: 32,
    tilesetId: 'tileset_forest',
    backgroundColor: '#0e1629',
    ySortEnabled: false,
    physics: {
      mode: 'SidePlatformer2D',
      gravityX: 0,
      gravityY: 980,
      airDrag: 0.04,
      zLaneThickness: 28,
      floorY: 480,
      enablePushboxes: false,
    },
    camera: { ...DEFAULT_MAP_CAMERA },
    audio: {
      ...DEFAULT_MAP_AUDIO,
      bgmPath: 'assets/audio/bgm/cavern_depths.wav',
    },
    parallaxLayers: [
      {
        id: 'px_plat_mist',
        name: 'Distant Cavern Horizon',
        enabled: true,
        style: 'CavernMist',
        colorA: '#080e1d',
        colorB: '#1e293b',
        scrollX: 0.35,
        scrollY: 0.1,
        autoScrollX: 4,
        autoScrollY: 0,
        opacity: 0.55,
        yOffset: 0,
        heightScale: 1,
      },
    ],
    fogLayer: {
      enabled: false,
      style: 'DriftingMist',
      color: '#6366f1',
      opacity: 0.12,
      speedX: 8,
      speedY: 0,
      scale: 1,
    },
    lighting: { ...DEFAULT_MAP_LIGHTING, enabled: false },
    layers: [
      {
        id: 'layer_bg',
        name: 'Backdrop',
        type: 'TileLayer',
        visible: true,
        hasCollision: false,
        autoTileEnabled: true,
        renderPass: 'Ground',
        ySortOffset: 0,
        tiles: ground,
      },
      {
        id: 'layer_platforms',
        name: 'Solid Platforms',
        type: 'TileLayer',
        visible: true,
        hasCollision: true,
        autoTileEnabled: true,
        renderPass: 'YSort',
        ySortOffset: 0,
        tiles: walls,
      },
    ],
    entities: [
      {
        instanceId: 'guide_plat_player',
        name: 'Hero (Platformer Physics)',
        prefabId: 'prefab_player',
        spriteId: 'spr_player',
        x: 96,
        y: 416,
        layerOrder: 10,
        tags: ['player'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 26,
          height: 28,
          radius: 13,
          offsetX: 1,
          offsetY: 2,
          gravityScale: 1,
          isSolid: true,
          isStatic: false,
          jumpSpeed: 395,
          coyoteTime: 0.12,
          jumpBuffer: 0.14,
          maxAirJumps: 1,
          allowFlipFacing: true,
        },
        behaviorId: '',
        initialLocalVars: { speed: 190 },
      },
      {
        instanceId: 'guide_plat_npc',
        name: 'Guide: Platformer & Contra Aim',
        prefabId: 'prefab_totem',
        spriteId: 'spr_player',
        x: 192,
        y: 448,
        layerOrder: 10,
        tags: ['interactable', 'guide'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: false,
          isStatic: true,
        },
        behaviorId: 'beh_guide_platformer',
        initialLocalVars: {},
      },
      {
        instanceId: 'guide_plat_slime',
        name: 'Target Slime',
        prefabId: 'prefab_slime',
        spriteId: 'spr_slime',
        x: 448,
        y: 256,
        layerOrder: 10,
        tags: ['enemy'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 26,
          height: 24,
          radius: 13,
          offsetX: 1,
          offsetY: 2,
          gravityScale: 1,
          isSolid: true,
          isStatic: false,
        },
        behaviorId: '',
        initialLocalVars: { hp: 60, max_hp: 60 },
      },
      {
        instanceId: 'guide_portal_2to3',
        name: 'Portal → 03. 2.5D & Fighting Guide',
        prefabId: 'prefab_chest',
        spriteId: 'spr_totem',
        x: 704,
        y: 448,
        layerOrder: 8,
        pointLight: {
          enabled: true,
          color: '#38bdf8',
          radius: 110,
          intensity: 0.85,
          flickerSpeed: 4,
          flickerAmount: 0.08,
          offsetX: 0,
          offsetY: 0,
        },
        tags: ['portal', 'interactable'],
        physicsOverride: {
          colliderType: 'Circle',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: false,
          isStatic: true,
        },
        behaviorId: 'beh_portal_2to3',
        initialLocalVars: {},
      },
    ],
  };
}

function createBrawler25DGuideMap(): MapData {
  const width = 25;
  const height = 17;
  const ground = new Array(width * height).fill(1);
  const walls = new Array(width * height).fill(-1);

  for (let c = 0; c < width; c++) {
    for (let r = 0; r < 6; r++) {
      ground[r * width + c] = 0;
    }
    walls[5 * width + c] = 3; // Street curb boundary
    walls[(height - 1) * width + c] = 3;
  }
  for (let r = 0; r < height; r++) {
    walls[r * width] = 3;
    walls[r * width + (width - 1)] = 3;
  }

  return {
    id: 'guide_03_brawler_25d',
    name: "03. 2.5D Beat'em Up & Fighting Guide",
    width,
    height,
    tileSize: 32,
    tilesetId: 'tileset_forest',
    backgroundColor: '#131624',
    ySortEnabled: true,
    physics: {
      mode: 'BeltScroller25D',
      gravityX: 0,
      gravityY: 940,
      airDrag: 0.04,
      zLaneThickness: 28,
      floorY: 448,
      enablePushboxes: true,
    },
    camera: { ...DEFAULT_MAP_CAMERA },
    audio: { ...DEFAULT_MAP_AUDIO },
    parallaxLayers: [],
    fogLayer: {
      enabled: false,
      style: 'Sunbeams',
      color: '#fde68a',
      opacity: 0.1,
      speedX: 8,
      speedY: 0,
      scale: 1,
    },
    lighting: { ...DEFAULT_MAP_LIGHTING, enabled: false },
    layers: [
      {
        id: 'layer_street',
        name: 'Street Floor (2.5D Depth)',
        type: 'TileLayer',
        visible: true,
        hasCollision: false,
        autoTileEnabled: true,
        renderPass: 'Ground',
        ySortOffset: 0,
        tiles: ground,
      },
      {
        id: 'layer_curb',
        name: 'Curb & Arena Walls',
        type: 'TileLayer',
        visible: true,
        hasCollision: true,
        autoTileEnabled: true,
        renderPass: 'YSort',
        ySortOffset: 0,
        tiles: walls,
      },
    ],
    entities: [
      {
        instanceId: 'guide_25d_player',
        name: 'Brawler Hero (Z-Jump + Combo)',
        prefabId: 'prefab_player',
        spriteId: 'spr_player',
        x: 128,
        y: 320,
        layerOrder: 10,
        tags: ['player'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 30,
          radius: 14,
          offsetX: 1,
          offsetY: 1,
          gravityScale: 0,
          isSolid: true,
          isStatic: false,
          jumpSpeed: 340,
          zLaneThickness: 28,
          groundShadow: true,
          pushboxWidth: 28,
          pushboxHeight: 28,
          pushable: true,
          allowFlipFacing: true,
          canGuardBack: true,
        },
        behaviorId: 'beh_guide_fsm',
        initialLocalVars: { speed: 185 },
      },
      {
        instanceId: 'guide_25d_npc',
        name: 'Guide: 2.5D Z-Lane, Hitstop & Pushbox',
        prefabId: 'prefab_totem',
        spriteId: 'spr_player',
        x: 224,
        y: 256,
        layerOrder: 10,
        tags: ['interactable', 'guide'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: true,
          isStatic: true,
          groundShadow: true,
        },
        behaviorId: 'beh_guide_brawler',
        initialLocalVars: {},
      },
      {
        instanceId: 'guide_25d_enemy_same_lane',
        name: 'Sparring Brawler (Same Z-Lane)',
        prefabId: 'prefab_slime',
        spriteId: 'spr_slime',
        x: 416,
        y: 320,
        layerOrder: 10,
        tags: ['enemy'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: true,
          isStatic: false,
          groundShadow: true,
          pushboxWidth: 28,
          pushboxHeight: 28,
          pushable: true,
        },
        behaviorId: '',
        initialLocalVars: { hp: 120, max_hp: 120 },
      },
      {
        instanceId: 'guide_25d_enemy_back_lane',
        name: 'Sparring Brawler (Upper Z-Lane)',
        prefabId: 'prefab_slime',
        spriteId: 'spr_slime',
        x: 480,
        y: 224,
        layerOrder: 10,
        tags: ['enemy'],
        physicsOverride: {
          colliderType: 'AABB',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: true,
          isStatic: false,
          groundShadow: true,
          pushboxWidth: 28,
          pushboxHeight: 28,
          pushable: true,
        },
        behaviorId: '',
        initialLocalVars: { hp: 120, max_hp: 120 },
      },
      {
        instanceId: 'guide_portal_3to1',
        name: 'Portal → 01. Hub Guide',
        prefabId: 'prefab_chest',
        spriteId: 'spr_totem',
        x: 704,
        y: 320,
        layerOrder: 8,
        pointLight: {
          enabled: true,
          color: '#38bdf8',
          radius: 110,
          intensity: 0.85,
          flickerSpeed: 4,
          flickerAmount: 0.08,
          offsetX: 0,
          offsetY: 0,
        },
        tags: ['portal', 'interactable'],
        physicsOverride: {
          colliderType: 'Circle',
          width: 28,
          height: 28,
          radius: 14,
          offsetX: 0,
          offsetY: 0,
          gravityScale: 0,
          isSolid: false,
          isStatic: true,
        },
        behaviorId: 'beh_portal_3to1',
        initialLocalVars: {},
      },
    ],
  };
}

const GUIDE_BEHAVIORS: Record<string, BehaviorData> = {
  beh_guide_tiles: {
    behaviorId: 'beh_guide_tiles',
    name: 'Guide: Map, Layers & Lighting',
    pages: [
      {
        pageIndex: 0,
        name: 'Explain Map Systems',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnInteract',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'g_tile_1',
                type: 'ShowText',
                speaker: 'Hướng dẫn Bản đồ & Y-Sort',
                text: '1) Layer Render Pass: Chia thành Ground (nền), YSort (vật thể tự xếp trước/sau theo trục Y) và Overhead (tán cây/mái nhà).',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
              {
                id: 'g_tile_2',
                type: 'ShowText',
                speaker: 'Hướng dẫn Camera & Ánh sáng',
                text: '2) Nhấn đúp chuột vào Canvas hoặc Map Properties để cấu hình Parallax, Fog Layer, PointLight và Camera Deadzone.',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
            ],
          },
        ],
      },
    ],
  },
  beh_guide_events: {
    behaviorId: 'beh_guide_events',
    name: 'Guide: Events, Choices & Dialogue Graph',
    pages: [
      {
        pageIndex: 0,
        name: 'Interactive Event Tree',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnInteract',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'g_ev_1',
                type: 'ShowText',
                speaker: 'Hướng dẫn Event & Dialogue Graph',
                text: 'Mọi Entity đều có thể chuyển đổi qua lại giữa Danh sách Lệnh (Command List) và Sơ đồ Nhánh (Dialogue Tree) ở Inspector bên phải.',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
              {
                id: 'g_ev_2',
                type: 'ShowChoices',
                prompt: 'Bạn muốn xem hướng dẫn phần nào?',
                cancelType: -1,
                branches: [
                  {
                    label: 'Switches & Variables',
                    commands: [
                      {
                        id: 'g_ev_b1',
                        type: 'ShowText',
                        speaker: 'Hệ thống Biến & Công tắc',
                        text: 'Global Switches / Vars dùng cho tiến trình toàn game. Self Switches (A-D) dùng riêng cho từng Entity (như Rương bên dưới).',
                        position: 'Bottom',
                        typewriterSpeed: 48,
                      },
                    ],
                  },
                  {
                    label: 'CallJson Cutscene Tái sử dụng',
                    commands: [
                      {
                        id: 'g_ev_b2',
                        type: 'CallJson',
                        filePath: 'data/cutscenes/guide_reward.json',
                        parameters: { rewardGold: '50' },
                      },
                    ],
                  },
                ],
              },
            ],
            graphData: {
              startNodeId: 'dn_start',
              nodes: [
                {
                  id: 'dn_start',
                  type: 'Dialogue',
                  title: 'Giới thiệu Event & Graph',
                  x: 80,
                  y: 110,
                  speaker: 'Hướng dẫn Event & Dialogue Graph',
                  text: 'Chuyển qua lại giữa Command List và Dialogue Tree trực quan.',
                  position: 'Bottom',
                  typewriterSpeed: 48,
                },
                {
                  id: 'dn_choice',
                  type: 'Choice',
                  title: 'Chọn chủ đề',
                  x: 340,
                  y: 110,
                  text: 'Bạn muốn xem hướng dẫn phần nào?',
                  choices: [
                    { id: 'c0', label: 'Switches & Variables' },
                    { id: 'c1', label: 'CallJson Cutscene Tái sử dụng' },
                  ],
                },
                {
                  id: 'dn_vars',
                  type: 'Dialogue',
                  title: 'Switches & Variables',
                  x: 610,
                  y: 40,
                  speaker: 'Hệ thống Biến',
                  text: 'Global Switches / Self Switches A-D điều khiển Behavior Page.',
                  position: 'Bottom',
                  typewriterSpeed: 48,
                },
                {
                  id: 'dn_cutscene',
                  type: 'Action',
                  title: 'CallJson Cutscene',
                  x: 610,
                  y: 200,
                  actionCommand: {
                    id: 'dn_call_cmd',
                    type: 'CallJson',
                    filePath: 'data/cutscenes/guide_reward.json',
                    parameters: { rewardGold: '50' },
                  },
                },
              ],
              edges: [
                { id: 'de_1', fromNodeId: 'dn_start', fromPortId: 'out', toNodeId: 'dn_choice', toPortId: 'in' },
                { id: 'de_2', fromNodeId: 'dn_choice', fromPortId: 'choice_0', toNodeId: 'dn_vars', toPortId: 'in' },
                { id: 'de_3', fromNodeId: 'dn_choice', fromPortId: 'choice_1', toNodeId: 'dn_cutscene', toPortId: 'in' },
              ],
            },
          },
        ],
      },
    ],
  },
  beh_guide_fsm: {
    behaviorId: 'beh_guide_fsm',
    name: 'Guide: Visual FSM & Physics Kits',
    stateMachine: createGenreStateMachineTemplate('Fighter_MUGEN'),
    pages: [
      {
        pageIndex: 0,
        name: 'Explain FSM & Plugins',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnInteract',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'g_fsm_1',
                type: 'ShowText',
                speaker: 'Hướng dẫn Plugins & Visual FSM',
                text: '1) Mở Plugins & Kits (F10) để chọn 1 trong 5 bộ công cụ thể loại: Action RPG, Platformer, Run & Gun, 2.5D Beat\'em Up hoặc Đối kháng 2D.',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
              {
                id: 'g_fsm_2',
                type: 'ShowText',
                speaker: 'Trình biên tập Visual FSM',
                text: '2) Chọn NPC này trong Editor rồi nhấn nút Visual FSM ở Inspector phải để chỉnh sửa sơ đồ State Machine (Idle, Walk, Attack, Special 236+J, Guard).',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
            ],
          },
        ],
      },
    ],
  },
  beh_guide_chest: {
    behaviorId: 'beh_guide_chest',
    name: 'Guide Chest (SelfSwitch Demo)',
    pages: [
      {
        pageIndex: 0,
        name: 'Closed Chest',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnInteract',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'g_ch_1',
                type: 'CallJson',
                filePath: 'data/cutscenes/guide_reward.json',
                parameters: { rewardGold: '150' },
              },
              {
                id: 'g_ch_2',
                type: 'ControlSelfSwitch',
                targetInstanceId: 'Self',
                key: 'A',
                value: true,
              },
            ],
          },
        ],
      },
      {
        pageIndex: 1,
        name: 'Already Opened',
        conditions: [
          { scope: 'SelfSwitch', key: 'A', operator: 'Equals', value: true },
        ],
        triggers: [
          {
            triggerType: 'OnInteract',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'g_ch_3',
                type: 'ShowText',
                speaker: 'Rương mẫu (Page 2)',
                text: 'Self Switch A đã bật nên Behavior tự chuyển sang Page 2 — rương sẽ không thưởng lại vàng nữa.',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
            ],
          },
        ],
      },
    ],
  },
  beh_guide_platformer: {
    behaviorId: 'beh_guide_platformer',
    name: 'Guide: 2D Platformer & Run-Gun',
    pages: [
      {
        pageIndex: 0,
        name: 'Platformer Physics Tips',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnInteract',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'g_plat_1',
                type: 'ShowText',
                speaker: 'Hướng dẫn Đi cảnh & Bắn súng 2D',
                text: 'Map này dùng chế độ SidePlatformer2D với trọng lực Y=980, Coyote Time (0.12s), Jump Buffer (0.14s) và Double Jump (nhấn Space 2 lần).',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
              {
                id: 'g_plat_2',
                type: 'ShowText',
                speaker: 'Mẹo Run & Gun (Contra)',
                text: 'Bật kit Run & Gun trong Plugins (F10) để bắn đạn 8 hướng theo phím W/A/S/D bằng phím J hoặc K.',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
            ],
          },
        ],
      },
    ],
  },
  beh_guide_brawler: {
    behaviorId: 'beh_guide_brawler',
    name: "Guide: 2.5D Beat'em Up & Fighter",
    pages: [
      {
        pageIndex: 0,
        name: '2.5D & Fighting Tips',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnInteract',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'g_br_1',
                type: 'ShowText',
                speaker: 'Hướng dẫn 2.5D & Đối kháng',
                text: 'Map này dùng BeltScroller25D: đi sâu lên/xuống theo trục Z, nhấn Space để nhảy theo độ cao Z (có bóng đổ dưới đất), nhấn J để chém theo tầng Z-Lane.',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
              {
                id: 'g_br_2',
                type: 'ShowText',
                speaker: 'Hitbox Zoom & Chế độ Đối kháng',
                text: 'Vào Sprite2D -> Director Timeline để dùng Zoom 1x-8x chỉnh Hitstop, Hitstun, Launch VZ. Đổi Map Mode sang ArenaFighter2D để bật Pushbox, Đỡ lùi & Motion 236+J!',
                position: 'Bottom',
                typewriterSpeed: 48,
              },
            ],
          },
        ],
      },
    ],
  },
  beh_portal_1to2: {
    behaviorId: 'beh_portal_1to2',
    name: 'Portal Hub -> Platformer',
    pages: [
      {
        pageIndex: 0,
        name: 'Transfer',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnCollide',
            filterTag: 'player',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'p12_1',
                type: 'TransferPlayer',
                targetMapId: 'guide_02_platformer',
                targetX: 96,
                targetY: 416,
                useFade: true,
              },
            ],
          },
        ],
      },
    ],
  },
  beh_portal_2to3: {
    behaviorId: 'beh_portal_2to3',
    name: 'Portal Platformer -> 2.5D',
    pages: [
      {
        pageIndex: 0,
        name: 'Transfer',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnCollide',
            filterTag: 'player',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'p23_1',
                type: 'TransferPlayer',
                targetMapId: 'guide_03_brawler_25d',
                targetX: 128,
                targetY: 320,
                useFade: true,
              },
            ],
          },
        ],
      },
    ],
  },
  beh_portal_3to1: {
    behaviorId: 'beh_portal_3to1',
    name: 'Portal 2.5D -> Hub',
    pages: [
      {
        pageIndex: 0,
        name: 'Transfer',
        conditions: [],
        triggers: [
          {
            triggerType: 'OnCollide',
            filterTag: 'player',
            executionMode: 'Coroutine',
            commands: [
              {
                id: 'p31_1',
                type: 'TransferPlayer',
                targetMapId: 'guide_01_hub',
                targetX: 96,
                targetY: 264,
                useFade: true,
              },
            ],
          },
        ],
      },
    ],
  },
};

const GUIDE_COMMON_EVENTS: CommonEventData[] = [
  {
    id: 'ce_guide_heal',
    name: 'Guide Common Event: Quick Heal',
    trigger: 'None',
    switchKey: '',
    commands: [
      { id: 'ce_g_1', type: 'PlaySE', audioId: 'assets/audio/sfx/heal.wav', volume: 0.85 },
      {
        id: 'ce_g_2',
        type: 'ControlVariables',
        variableKey: 'player_hp',
        operation: 'Add',
        operandType: 'Constant',
        value: '25',
      },
      {
        id: 'ce_g_3',
        type: 'ShowText',
        speaker: 'Common Event',
        text: 'Common Event tái sử dụng được gọi từ bất kỳ Behavior hoặc Cutscene nào!',
        position: 'Bottom',
        typewriterSpeed: 48,
      },
    ],
  },
];

const GUIDE_JSON_SCRIPTS: JsonScriptAsset[] = [
  {
    filePath: 'data/cutscenes/guide_reward.json',
    scriptId: 'cutscene_guide_reward',
    name: 'Guide Cutscene (CallJson)',
    description: 'Cutscene JSON mẫu minh họa tham số $rewardGold và hiệu ứng Flash + SFX.',
    parameters: { rewardGold: '150' },
    commands: [
      { id: 'gj_1', type: 'PlaySE', audioId: 'assets/audio/sfx/chest_open.wav', volume: 0.9 },
      { id: 'gj_2', type: 'FlashScreen', color: '#fde047', duration: 0.2, waitForCompletion: false },
      {
        id: 'gj_3',
        type: 'ControlVariables',
        variableKey: 'gold',
        operation: 'Add',
        operandType: 'Arg',
        value: '$rewardGold',
      },
      {
        id: 'gj_4',
        type: 'ShowText',
        speaker: 'Cutscene JSON',
        text: 'Nhận +$rewardGold Gold từ CallJson (data/cutscenes/guide_reward.json)!',
        position: 'Bottom',
        typewriterSpeed: 48,
      },
    ],
  },
];

const GUIDE_LOCALIZATION: LocalizationData = {
  defaultLocale: 'vi',
  activeLocale: 'vi',
  supportedLocales: DEFAULT_LOCALES,
  entries: [
    {
      key: 'guide_welcome_title',
      category: 'ui',
      sourceText: 'Hướng dẫn Tính năng MakerForge',
      translations: {
        en: 'MakerForge Engine Feature Guide',
        ja: 'MakerForge エンジン機能ガイド',
      },
    },
    {
      key: 'guide_fsm_tip',
      category: 'dialogue',
      sourceText: 'Mở Plugins & Kits (F10) để chuyển nhanh 5 thể loại 2D & 2.5D.',
      translations: {
        en: 'Open Plugins & Kits (F10) to switch across 5 2D & 2.5D genres.',
        ja: 'Plugins & Kits (F10) で5つの2D/2.5Dジャンルを即座に切り替えられます。',
      },
    },
  ],
};

const GUIDE_DATABASE: CustomDatabaseData = JSON.parse(JSON.stringify(INITIAL_DATABASE));

export function createDemoGuideWorkspace(): ProjectWorkspaceState {
  const maps = [
    createGuideHubMap(),
    createPlatformerGuideMap(),
    createBrawler25DGuideMap(),
  ];

  const gameSystem = JSON.parse(JSON.stringify(INITIAL_GAME_SYSTEM));
  gameSystem.startScreen.titleText = DEMO_GUIDE_PROJECT_NAME;
  gameSystem.startScreen.subtitleText =
    'Interactive Guide: Maps · Dialogue Graph · FSM · 2D/2.5D Physics · AI & Director';
  gameSystem.startScreen.backgroundImageUrl = '/src/assets/images/title_fantasy_ruins_1796986766633.jpg';
  gameSystem.startScreen.backdropOpacity = 0.72;
  gameSystem.startScreen.emblemIconIndex = 10;

  return {
    schemaVersion: 2,
    folderName: DEMO_GUIDE_FOLDER_NAME,
    projectName: DEMO_GUIDE_PROJECT_NAME,
    activeMapId: maps[0].id,
    maps,
    behaviors: JSON.parse(JSON.stringify(GUIDE_BEHAVIORS)),
    commonEvents: JSON.parse(JSON.stringify(GUIDE_COMMON_EVENTS)),
    jsonScripts: JSON.parse(JSON.stringify(GUIDE_JSON_SCRIPTS)),
    database: JSON.parse(JSON.stringify(GUIDE_DATABASE)),
    systemUi: {
      ...JSON.parse(JSON.stringify(INITIAL_SYSTEM_UI)),
      gameTitle: DEMO_GUIDE_PROJECT_NAME,
    },
    gameSystem,
    tilesets: JSON.parse(JSON.stringify(INITIAL_TILESETS)),
    termTypes: JSON.parse(JSON.stringify(INITIAL_TERM_TYPES)),
    sprites: JSON.parse(JSON.stringify(INITIAL_SPRITES)),
    iconSheet: JSON.parse(JSON.stringify(INITIAL_ICON_SHEET)),
    clips: JSON.parse(JSON.stringify(INITIAL_ANIMATION_CLIPS)),
    dashPlugin: JSON.parse(JSON.stringify(INITIAL_DASH_PLUGIN)),
    pluginsConfig: JSON.parse(JSON.stringify(INITIAL_PLUGINS_CONFIG)),
    particleSystem: JSON.parse(JSON.stringify(INITIAL_PARTICLE_SYSTEM)),
    localization: JSON.parse(JSON.stringify(GUIDE_LOCALIZATION)),
  };
}
