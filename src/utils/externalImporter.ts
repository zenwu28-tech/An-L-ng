import {
  AnimationClipMeta,
  CustomDatabaseData,
  DatabaseRow,
  DatabaseTable,
  EntityInstanceData,
  ExternalMapPackage,
  ExternalVfxSkillPackage,
  GameSkillEntry,
  GameSystemConfig,
  MapData,
  TilesetData,
} from '../types/engine';
import { resolveHudConfig, resolveMapCamera } from '../data/initialProject';

export type ExternalPackageKind = 'ExternalMapPackage' | 'ExternalVfxSkillPackage' | 'Unknown';

export function sanitizeIdentifier(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return cleaned || fallback;
}

export function detectExternalPackageKind(rawJson: string): {
  kind: ExternalPackageKind;
  parsed: Record<string, unknown> | null;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { kind: 'Unknown', parsed: null, error: 'JSON root must be an object.' };
    }
    const obj = parsed as Record<string, unknown>;
    const assetType = String(obj.assetType || '');
    if (
      assetType === 'ExternalMapPackage' ||
      ('gridWidth' in obj && 'layers' in obj) ||
      'tilesetImagePath' in obj
    ) {
      return { kind: 'ExternalMapPackage', parsed: obj };
    }
    if (
      assetType === 'ExternalVfxSkillPackage' ||
      'animation' in obj ||
      'particles' in obj ||
      'spriteSheetPath' in obj
    ) {
      return { kind: 'ExternalVfxSkillPackage', parsed: obj };
    }
    return {
      kind: 'Unknown',
      parsed: obj,
      error: 'Expected assetType "ExternalMapPackage" or "ExternalVfxSkillPackage".',
    };
  } catch (err) {
    return { kind: 'Unknown', parsed: null, error: (err as Error).message };
  }
}

export function convertExternalMapToMapData(pkg: ExternalMapPackage): MapData {
  const safeId = sanitizeIdentifier(pkg.mapId, 'ext_map_01');
  const width = Math.max(8, Math.min(256, Math.round(pkg.gridWidth || 25)));
  const height = Math.max(8, Math.min(256, Math.round(pkg.gridHeight || 17)));
  const tileSize = Math.max(8, Math.min(128, Math.round(pkg.tileSize || 32)));
  const expectedLen = width * height;

  const layers = (pkg.layers || []).map((l, idx) => {
    const padded = new Array<number>(expectedLen).fill(-1);
    const src = Array.isArray(l.tiles) ? l.tiles : [];
    for (let i = 0; i < Math.min(expectedLen, src.length); i++) {
      padded[i] = Number.isFinite(src[i]) ? src[i] : -1;
    }
    return {
      id: sanitizeIdentifier(l.id, `layer_${idx}`),
      name: l.name || `Layer ${idx + 1}`,
      type: 'TileLayer' as const,
      visible: l.visible !== false,
      hasCollision: Boolean(l.hasCollision),
      autoTileEnabled: Boolean(l.autoTile),
      tiles: padded,
    };
  });

  if (layers.length === 0) {
    layers.push({
      id: 'ground',
      name: 'Ground',
      type: 'TileLayer',
      visible: true,
      hasCollision: false,
      autoTileEnabled: true,
      tiles: new Array<number>(expectedLen).fill(0),
    });
  }

  const entities: EntityInstanceData[] = [];

  for (const sp of pkg.spawns || []) {
    const kind = String(sp.kind || 'npc').toLowerCase();
    const prefabId =
      kind === 'player'
        ? 'prefab_player'
        : kind === 'enemy'
          ? 'prefab_totem'
          : kind === 'chest'
            ? 'prefab_chest'
            : 'prefab_slime';

    const localVars: Record<string, number | string | boolean> = {};
    for (const [k, v] of Object.entries(sp.metadata || {})) {
      const n = Number(v);
      localVars[k] = Number.isFinite(n) && v.trim() !== '' ? n : v;
    }

    entities.push({
      instanceId: sanitizeIdentifier(sp.id, 'ent_' + Math.random().toString(36).slice(2, 8)),
      name: sp.name || 'Spawn',
      prefabId,
      spriteId:
        kind === 'player'
          ? 'spr_player'
          : kind === 'enemy'
            ? 'spr_totem'
            : kind === 'chest'
              ? 'spr_chest'
              : 'spr_slime',
      x: Number(sp.x) || 0,
      y: Number(sp.y) || 0,
      layerOrder: 10,
      tags: Array.isArray(sp.tags) && sp.tags.length > 0 ? [...sp.tags] : [kind],
      physicsOverride: {
        colliderType: 'AABB',
        width: Math.max(8, Number(sp.width) || 28),
        height: Math.max(8, Number(sp.height) || 28),
        radius: 14,
        offsetX: 0,
        offsetY: 0,
        gravityScale: 0,
        isSolid: true,
        isStatic: kind !== 'player' && kind !== 'enemy',
      },
      behaviorId: sp.behaviorId || '',
      initialLocalVars: localVars,
    });
  }

  for (const col of pkg.colliders || []) {
    entities.push({
      instanceId: sanitizeIdentifier(col.id, 'col_' + Math.random().toString(36).slice(2, 8)),
      name: col.name || 'Collider',
      prefabId: 'prefab_totem',
      x: Number(col.x) || 0,
      y: Number(col.y) || 0,
      layerOrder: 5,
      tags: [col.tag || 'wall', col.isTrigger ? 'trigger' : 'collider'],
      physicsOverride: {
        colliderType: 'AABB',
        width: Math.max(4, Number(col.width) || 32),
        height: Math.max(4, Number(col.height) || 32),
        radius: 16,
        offsetX: 0,
        offsetY: 0,
        gravityScale: 0,
        isSolid: col.isSolid !== false && !col.isTrigger,
        isStatic: true,
      },
      behaviorId: '',
      initialLocalVars: {},
    });
  }

  return {
    id: safeId,
    name: pkg.mapName || safeId,
    width,
    height,
    tileSize,
    tilesetId: `tileset_${safeId}`,
    backgroundColor: pkg.backgroundColor || '#0f1624',
    physics: {
      gravityX: pkg.gravity?.x ?? 0,
      gravityY: pkg.gravity?.y ?? 0,
    },
    camera: resolveMapCamera({
      ...(pkg.camera || {}),
      snapGridSize: pkg.camera?.snapGridSize ?? tileSize,
    }),
    layers,
    entities,
  };
}

export function upsertExternalMapTileset(
  tilesets: TilesetData[],
  pkg: ExternalMapPackage
): TilesetData[] {
  const safeId = sanitizeIdentifier(pkg.mapId, 'ext_map_01');
  const tsId = `tileset_${safeId}`;
  const cols = Math.max(1, pkg.tilesetColumns || 8);
  const rows = Math.max(1, pkg.tilesetRows || 4);
  const tileSize = Math.max(8, Math.min(128, pkg.tileSize || 32));
  const nextTs: TilesetData = {
    id: tsId,
    name: `${pkg.mapName || safeId} Tileset`,
    tileSize,
    imagePath: pkg.tilesetImagePath || `assets/tilesets/${safeId}_tileset.png`,
    columns: cols,
    rows,
    tiles: Array.from({ length: Math.min(32, cols * rows) }, (_, i) => ({
      id: i,
      name: `Tile #${i}`,
      color: '#475569',
      borderColor: '#1e293b',
      passable: i !== 2 && i !== 3,
      terrainTag: i === 2 ? 'Water' : i === 3 ? 'Wall' : 'Ground',
      autoTileGroup: i + 1,
      collisionBitmask: i === 2 || i === 3 ? 15 : 0,
    })),
  };

  const exists = tilesets.some((t) => t.id === tsId);
  return exists ? tilesets.map((t) => (t.id === tsId ? nextTs : t)) : [...tilesets, nextTs];
}

export function upsertExternalMapDatabaseRow(
  db: CustomDatabaseData,
  pkg: ExternalMapPackage
): CustomDatabaseData {
  const safeId = sanitizeIdentifier(pkg.mapId, 'ext_map_01');
  let table = db.tables.find((t) => t.tableId === 'ExternalMaps');
  if (!table) {
    table = {
      tableId: 'ExternalMaps',
      displayName: 'External Maps',
      schema: [
        { fieldKey: 'name', label: 'Map Name', type: 'String', defaultValue: 'External Map' },
        { fieldKey: 'gridSize', label: 'Grid Size', type: 'String', defaultValue: '25x17' },
        { fieldKey: 'tilesetImage', label: 'Tileset PNG', type: 'String', defaultValue: '' },
        { fieldKey: 'spawns', label: 'Spawn Count', type: 'Int', defaultValue: '0' },
        { fieldKey: 'colliders', label: 'Collider Count', type: 'Int', defaultValue: '0' },
      ],
      rows: [],
    };
  }

  const nextRow: DatabaseRow = {
    id: safeId,
    values: {
      name: pkg.mapName || safeId,
      gridSize: `${pkg.gridWidth}x${pkg.gridHeight} (${pkg.tileSize}px)`,
      tilesetImage: pkg.tilesetImagePath || '',
      spawns: String(pkg.spawns?.length ?? 0),
      colliders: String(pkg.colliders?.length ?? 0),
    },
  };

  const nextRows = table.rows.some((r) => r.id === safeId)
    ? table.rows.map((r) => (r.id === safeId ? nextRow : r))
    : [...table.rows, nextRow];
  const updatedTable: DatabaseTable = { ...table, rows: nextRows };

  return {
    ...db,
    tables: db.tables.some((t) => t.tableId === 'ExternalMaps')
      ? db.tables.map((t) => (t.tableId === 'ExternalMaps' ? updatedTable : t))
      : [...db.tables, updatedTable],
  };
}

export function upsertExternalVfxDatabaseRow(
  db: CustomDatabaseData,
  pkg: ExternalVfxSkillPackage
): CustomDatabaseData {
  const safeId = sanitizeIdentifier(pkg.skillId, 'vfx_skill_01');
  let table = db.tables.find((t) => t.tableId === 'VfxSkills');
  if (!table) {
    table = {
      tableId: 'VfxSkills',
      displayName: 'VFX & Skills',
      schema: [
        { fieldKey: 'name', label: 'Skill Name', type: 'String', defaultValue: 'VFX Skill' },
        { fieldKey: 'element', label: 'Element', type: 'String', defaultValue: 'Fire' },
        { fieldKey: 'mpCost', label: 'MP Cost', type: 'Int', defaultValue: '10' },
        { fieldKey: 'damageFormula', label: 'Damage Formula', type: 'Formula', defaultValue: 'a.mat * 2.5' },
        { fieldKey: 'vfxJsonPath', label: 'VFX JSON', type: 'String', defaultValue: '' },
        { fieldKey: 'spriteSheetPath', label: 'Sprite Sheet', type: 'SpriteRef', defaultValue: '' },
        { fieldKey: 'icon', label: 'Icon', type: 'IconRef', defaultValue: '0' },
      ],
      rows: [],
    };
  }

  const nextRow: DatabaseRow = {
    id: safeId,
    values: {
      name: pkg.skillName || safeId,
      element: pkg.element || 'Fire',
      mpCost: String(pkg.mpCost ?? 10),
      damageFormula: pkg.damage?.formula || String(pkg.damage?.baseDamage ?? 30),
      vfxJsonPath: `data/vfx/${safeId}.vfx.json`,
      spriteSheetPath: pkg.spriteSheetPath || '',
      icon: String(pkg.iconIndex ?? 0),
    },
  };

  const nextRows = table.rows.some((r) => r.id === safeId)
    ? table.rows.map((r) => (r.id === safeId ? nextRow : r))
    : [...table.rows, nextRow];
  const updatedTable: DatabaseTable = { ...table, rows: nextRows };

  return {
    ...db,
    tables: db.tables.some((t) => t.tableId === 'VfxSkills')
      ? db.tables.map((t) => (t.tableId === 'VfxSkills' ? updatedTable : t))
      : [...db.tables, updatedTable],
  };
}

export function upsertExternalVfxClip(
  clips: AnimationClipMeta[],
  pkg: ExternalVfxSkillPackage
): AnimationClipMeta[] {
  const safeId = sanitizeIdentifier(pkg.skillId, 'vfx_skill_01');
  const clipId = `clip_${safeId}`;
  const nextClip: AnimationClipMeta = {
    clipId,
    name: `${pkg.skillName || safeId} VFX`,
    spriteId: pkg.spriteSheetPath || `assets/vfx/${safeId}_vfx.png`,
    startFrame: pkg.animation?.startFrame ?? 0,
    endFrame: Math.max(pkg.animation?.startFrame ?? 0, pkg.animation?.endFrame ?? 3),
    fps: Math.max(1, pkg.animation?.fps ?? 12),
    loop: Boolean(pkg.animation?.loop),
  };
  return clips.some((c) => c.clipId === clipId)
    ? clips.map((c) => (c.clipId === clipId ? nextClip : c))
    : [...clips, nextClip];
}

export function upsertExternalVfxGameSkill(
  gameSystem: GameSystemConfig,
  pkg: ExternalVfxSkillPackage
): GameSystemConfig {
  const safeId = sanitizeIdentifier(pkg.skillId, 'vfx_skill_01');
  const entry: GameSkillEntry = {
    id: safeId,
    name: pkg.skillName || safeId,
    skillType: pkg.skillType || 'Active Magic',
    element: pkg.element || 'Fire',
    mpCost: Math.max(0, pkg.mpCost ?? 10),
    cooldown: Math.max(0.1, pkg.cooldownSeconds ?? 1.5),
    formula: pkg.damage?.formula || String(pkg.damage?.baseDamage ?? 30),
    description: pkg.description || '',
  };

  const nextSkills = gameSystem.skills.some((s) => s.id === safeId)
    ? gameSystem.skills.map((s) => (s.id === safeId ? entry : s))
    : [...gameSystem.skills, entry];

  const hud = resolveHudConfig(gameSystem.hud);
  let nextSlots = hud.skillSlots;
  if (!nextSlots.some((s) => s.skillId === safeId) && nextSlots.length < 8) {
    const idx = nextSlots.length;
    nextSlots = [
      ...nextSlots,
      {
        slotIndex: idx,
        skillId: safeId,
        label: (pkg.skillName || safeId).slice(0, 7),
        hotkeyCode: `Digit${idx + 1}`,
        hotkeyLabel: `${idx + 1}`,
        accentColor: pkg.particles?.startColor || '#f97316',
        iconSymbol: '✦',
      },
    ];
  }

  return {
    ...gameSystem,
    skills: nextSkills,
    hud: {
      ...hud,
      skillSlots: nextSlots,
    },
  };
}

export const SAMPLE_EXTERNAL_MAP_JSON = JSON.stringify(
  {
    schemaVersion: '1.0',
    assetType: 'ExternalMapPackage',
    mapId: 'ext_dungeon_01',
    mapName: 'Crimson Crypt',
    gridWidth: 25,
    gridHeight: 17,
    tileSize: 32,
    tilesetImagePath: 'crimson_tileset.png',
    tilesetColumns: 8,
    tilesetRows: 4,
    backgroundColor: '#0f1624',
    gravity: { x: 0, y: 0 },
    layers: [
      {
        id: 'ground',
        name: 'Ground Floor',
        visible: true,
        hasCollision: false,
        autoTile: true,
        tiles: Array.from({ length: 25 * 17 }, (_, i) => (i % 7 === 0 ? 1 : 0)),
      },
      {
        id: 'walls',
        name: 'Stone Walls',
        visible: true,
        hasCollision: true,
        autoTile: true,
        tiles: Array.from({ length: 25 * 17 }, (_, i) => {
          const c = i % 25;
          const r = Math.floor(i / 25);
          return r === 0 || r === 16 || c === 0 || c === 24 ? 3 : -1;
        }),
      },
    ],
    spawns: [
      {
        id: 'spawn_player',
        name: 'Hero Spawn',
        kind: 'player',
        x: 96,
        y: 160,
        width: 26,
        height: 26,
        tags: ['player'],
        behaviorId: '',
        metadata: { speed: '165' },
      },
      {
        id: 'spawn_boss_01',
        name: 'Crypt Warden',
        kind: 'enemy',
        x: 480,
        y: 256,
        width: 30,
        height: 30,
        tags: ['enemy', 'boss'],
        behaviorId: 'behavior_totem',
        metadata: { hp: '240', cooldown: '1.4' },
      },
    ],
    colliders: [
      {
        id: 'col_pillar_01',
        name: 'Ruined Pillar',
        x: 320,
        y: 192,
        width: 32,
        height: 64,
        isSolid: true,
        isTrigger: false,
        tag: 'wall',
      },
    ],
    camera: {
      followTarget: 'player',
      clampToMapBounds: true,
      deadzoneEnabled: true,
      deadzoneWidth: 96,
      deadzoneHeight: 64,
      smoothingEnabled: true,
      smoothingSpeed: 8,
      lookAheadX: 0,
      lookAheadY: 0,
      snapToGridEnabled: false,
      snapGridSize: 32,
      pixelPerfect: true,
    },
  },
  null,
  2
);

export const SAMPLE_EXTERNAL_VFX_JSON = JSON.stringify(
  {
    schemaVersion: '1.0',
    assetType: 'ExternalVfxSkillPackage',
    skillId: 'vfx_crimson_nova',
    skillName: 'Crimson Nova',
    skillType: 'Active Magic',
    element: 'Fire',
    mpCost: 14,
    cooldownSeconds: 1.6,
    iconIndex: 3,
    description: 'Unleashes a ring of fiery particles and shockwave frames around the target.',
    spriteSheetPath: 'crimson_nova_sheet.png',
    animation: {
      frameWidth: 64,
      frameHeight: 64,
      columns: 4,
      rows: 2,
      startFrame: 0,
      endFrame: 7,
      fps: 14,
      loop: false,
      blendMode: 'Additive',
    },
    particles: {
      enabled: true,
      burstCount: 28,
      lifetimeSeconds: 0.65,
      speedMin: 65,
      speedMax: 210,
      sizeMin: 3,
      sizeMax: 8,
      spreadDegrees: 360,
      gravityY: -24,
      startColor: '#fb923c',
      endColor: '#ef4444',
    },
    hitbox: {
      shape: 'Circle',
      offsetX: 0,
      offsetY: 0,
      width: 84,
      height: 84,
      radius: 52,
      projectileSpeed: 300,
      rangePx: 340,
      knockback: 140,
    },
    damage: {
      baseDamage: 40,
      formula: 'a.mat * 2.8 - b.def * 1.1',
      critRateBonus: 0.12,
      hitDelaySeconds: 0.06,
      screenShakePower: 5,
      flashColor: '#f97316',
    },
    audio: {
      castSfxPath: '',
      impactSfxPath: '',
      volume: 0.85,
    },
    triggerCommands: [
      { type: 'ShakeScreen', parameters: { power: '5', duration: '0.22' } },
      { type: 'FlashScreen', parameters: { color: '#f97316' } },
      { type: 'PlaySE', parameters: { audioId: 'sfx_fire_nova' } },
    ],
  },
  null,
  2
);
