import {
  INITIAL_ANIMATION_CLIPS,
  INITIAL_DASH_PLUGIN,
  INITIAL_DATABASE,
  INITIAL_GAME_SYSTEM,
  INITIAL_ICON_SHEET,
  INITIAL_JSON_SCRIPTS,
  INITIAL_MAPS,
  INITIAL_PLUGINS_CONFIG,
  INITIAL_SPRITES,
  INITIAL_SYSTEM_UI,
  INITIAL_TERM_TYPES,
  INITIAL_TILESETS,
  resolveFogLayer,
  resolveHudConfig,
  resolveMapAudio,
  resolveMapCamera,
  resolveMapLighting,
  resolveParticleSystem,
} from '../data/initialProject';
import {
  EnginePluginEntry,
  GameCharacterConfig,
  GameQuestEntry,
  MapData,
  PluginPermission,
  PluginsConfigState,
  ProjectWorkspaceState,
} from '../types/engine';
import { createInitialLocalizationData } from './localization';
import {
  BUILTIN_STATUS_EFFECTS,
  STATUS_EFFECTS_TABLE_ID,
  STATUS_EFFECTS_TABLE_SCHEMA,
  statusEffectToDatabaseRow,
} from './statusEffects';
import {
  BUILTIN_CRAFTING_RECIPES,
  CRAFTING_RECIPES_TABLE_ID,
  CRAFTING_RECIPES_TABLE_SCHEMA,
  recipeToDatabaseRow,
} from './craftingSystem';
import {
  BUILTIN_EQUIPMENT_TEMPLATES,
  EQUIPMENT_TEMPLATES_TABLE_ID,
  EQUIPMENT_TEMPLATES_TABLE_SCHEMA,
  equipmentTemplateToDatabaseRow,
} from './equipmentSystem';

export const CURRENT_PROJECT_SCHEMA_VERSION = 2;

const DEFAULT_FALLBACK_PERMISSIONS: PluginPermission[] = [
  'WorldRead',
  'WorldWrite',
  'RegisterCommands',
];

function migrateMapData(map: MapData): MapData {
  const safeLayers = Array.isArray(map.layers)
    ? map.layers.map((layer) => ({
        ...layer,
        renderPass: layer.renderPass ?? (layer.hasCollision ? 'YSort' : 'Ground'),
        ySortOffset: layer.ySortOffset ?? 0,
      }))
    : [];

  return {
    ...map,
    ySortEnabled: map.ySortEnabled ?? true,
    physics: {
      gravityX: map.physics?.gravityX ?? 0,
      gravityY: map.physics?.gravityY ?? 0,
      mode:
        map.physics?.mode ??
        ((map.physics?.gravityY ?? 0) > 50 ? 'SidePlatformer2D' : 'TopDown2D'),
      airDrag: map.physics?.airDrag ?? 0.95,
      zLaneThickness: map.physics?.zLaneThickness ?? 26,
      floorY: map.physics?.floorY ?? 0,
      enablePushboxes: map.physics?.enablePushboxes ?? false,
    },
    camera: resolveMapCamera(map.camera),
    audio: resolveMapAudio(map.audio),
    parallaxLayers: Array.isArray(map.parallaxLayers) ? map.parallaxLayers : [],
    fogLayer: resolveFogLayer(map.fogLayer),
    lighting: resolveMapLighting(map.lighting),
    layers: safeLayers,
    entities: Array.isArray(map.entities) ? map.entities : [],
  };
}

function migrateCharacter(char: GameCharacterConfig): GameCharacterConfig {
  const level = Math.max(1, Number(char.level || 1));
  const nextLevelExp =
    typeof char.nextLevelExp === 'number' && char.nextLevelExp > 0
      ? char.nextLevelExp
      : Math.max(100, level * 100);
  return {
    ...char,
    level,
    exp: typeof char.exp === 'number' && char.exp >= 0 ? char.exp : 0,
    nextLevelExp,
    accessoryName: char.accessoryName ?? 'None',
  };
}

function migrateQuest(quest: GameQuestEntry): GameQuestEntry {
  const objectives = Array.isArray(quest.objectives) ? quest.objectives : [];
  const completed = quest.status === 'Completed';
  const objectiveProgress =
    Array.isArray(quest.objectiveProgress) && quest.objectiveProgress.length === objectives.length
      ? quest.objectiveProgress
      : objectives.map(() => completed);
  return {
    ...quest,
    objectives,
    objectiveProgress,
  };
}

function migratePluginsConfig(
  rawConfig?: PluginsConfigState,
  dashPlugin?: ProjectWorkspaceState['dashPlugin']
): PluginsConfigState {
  const defaults = INITIAL_PLUGINS_CONFIG.plugins;
  if (!rawConfig || !Array.isArray(rawConfig.plugins) || rawConfig.plugins.length === 0) {
    const cloned: PluginsConfigState = JSON.parse(JSON.stringify(INITIAL_PLUGINS_CONFIG));
    if (dashPlugin) {
      const dashEntry = cloned.plugins.find((p) => p.id === 'plugin_dash_ability');
      if (dashEntry) {
        dashEntry.enabled = Boolean(dashPlugin.enabled);
        dashEntry.parameters = {
          ...dashEntry.parameters,
          defaultDashSpeed: String(dashPlugin.defaultSpeed ?? 460),
          defaultCooldown: String(dashPlugin.defaultCooldown ?? 0.8),
          unlockedAtStart: String(Boolean(dashPlugin.unlockedAtStart)),
        };
      }
    }
    return cloned;
  }

  const upgradedPlugins: EnginePluginEntry[] = rawConfig.plugins.map((entry, idx) => {
    const template = defaults.find(
      (d) => d.id === entry.id || d.fileName === entry.fileName
    );
    const permissions =
      Array.isArray(entry.permissions) && entry.permissions.length > 0
        ? entry.permissions
        : template?.permissions
          ? [...template.permissions]
          : [...DEFAULT_FALLBACK_PERMISSIONS];

    return {
      ...(template ?? {}),
      ...entry,
      loadOrder: typeof entry.loadOrder === 'number' ? entry.loadOrder : idx,
      enabled: Boolean(entry.enabled),
      trusted: typeof entry.trusted === 'boolean' ? entry.trusted : Boolean(template?.trusted),
      trustedSha256: entry.trustedSha256 ?? template?.trustedSha256 ?? '',
      permissions,
      isolationMode: entry.isolationMode ?? template?.isolationMode ?? 'RestrictedContext',
      registeredCommands: Array.isArray(entry.registeredCommands)
        ? entry.registeredCommands
        : template?.registeredCommands ?? [],
      registeredTables: Array.isArray(entry.registeredTables)
        ? entry.registeredTables
        : template?.registeredTables ?? [],
      parameterSchemas: Array.isArray(entry.parameterSchemas)
        ? entry.parameterSchemas
        : template?.parameterSchemas ?? [],
      parameters: entry.parameters ?? template?.parameters ?? {},
    };
  });

  const existingIds = new Set(upgradedPlugins.map((p) => p.id));
  defaults.forEach((def) => {
    if (!existingIds.has(def.id)) {
      upgradedPlugins.push({
        ...def,
        loadOrder: upgradedPlugins.length,
        permissions: def.permissions ? [...def.permissions] : [...DEFAULT_FALLBACK_PERMISSIONS],
        parameterSchemas: [...def.parameterSchemas],
        parameters: { ...def.parameters },
      });
    }
  });

  return {
    version: CURRENT_PROJECT_SCHEMA_VERSION,
    activeGenreKit: rawConfig.activeGenreKit,
    plugins: upgradedPlugins,
  };
}

/**
 * Upgrades legacy v1 project snapshots/folders to SchemaVersion v2 cleanly,
 * ensuring HUD sync, camera/lighting/fog defaults, character EXP/accessory fields,
 * particle presets, localization, and plugin trust/permission metadata.
 */
export function migrateProjectWorkspace(
  raw: Partial<ProjectWorkspaceState> & Pick<ProjectWorkspaceState, 'folderName' | 'projectName'>
): ProjectWorkspaceState {
  const rawMaps = Array.isArray(raw.maps) && raw.maps.length > 0 ? raw.maps : INITIAL_MAPS;
  const migratedMaps = rawMaps.map(migrateMapData);
  const activeMapId =
    raw.activeMapId && migratedMaps.some((m) => m.id === raw.activeMapId)
      ? raw.activeMapId
      : migratedMaps[0].id;

  const mergedHud = resolveHudConfig(raw.gameSystem?.hud ?? raw.systemUi?.hud);
  const systemUi = {
    ...INITIAL_SYSTEM_UI,
    ...(raw.systemUi ?? {}),
    gameTitle: raw.systemUi?.gameTitle || raw.projectName || INITIAL_SYSTEM_UI.gameTitle,
    hud: mergedHud,
  };

  const isSchemaV2 = typeof raw.schemaVersion === 'number' && raw.schemaVersion >= 2;
  const baseGameSystem = raw.gameSystem ?? INITIAL_GAME_SYSTEM;
  const migratedCharacters = (
    Array.isArray(baseGameSystem.characters) && (baseGameSystem.characters.length > 0 || isSchemaV2)
      ? baseGameSystem.characters
      : INITIAL_GAME_SYSTEM.characters
  ).map(migrateCharacter);

  const migratedQuests = (
    Array.isArray(baseGameSystem.quests) ? baseGameSystem.quests : INITIAL_GAME_SYSTEM.quests
  ).map(migrateQuest);

  const rawMenuSections = Array.isArray(baseGameSystem.menuSections)
    ? [...baseGameSystem.menuSections]
    : JSON.parse(JSON.stringify(INITIAL_GAME_SYSTEM.menuSections));
  if (!rawMenuSections.some((s: { id?: string }) => s?.id === 'crafting')) {
    const itemIdx = rawMenuSections.findIndex((s: { id?: string }) => s?.id === 'item');
    const craftingEntry = {
      id: 'crafting',
      label: 'Crafting',
      enabled: true,
      subtitle: 'Combine materials & forge new items',
    };
    if (itemIdx >= 0) {
      rawMenuSections.splice(itemIdx + 1, 0, craftingEntry);
    } else {
      rawMenuSections.push(craftingEntry);
    }
  }
  if (!rawMenuSections.some((s: { id?: string }) => s?.id === 'equipment')) {
    const charIdx = rawMenuSections.findIndex((s: { id?: string }) => s?.id === 'character');
    const equipEntry = {
      id: 'equipment',
      label: 'Equipment',
      enabled: true,
      subtitle: 'Equip, roll & enchant +15 gear',
    };
    if (charIdx >= 0) {
      rawMenuSections.splice(charIdx + 1, 0, equipEntry);
    } else {
      rawMenuSections.unshift(equipEntry);
    }
  }

  const gameSystem = {
    ...INITIAL_GAME_SYSTEM,
    ...baseGameSystem,
    menuSections: rawMenuSections,
    characters: migratedCharacters,
    quests: migratedQuests,
    combos: Array.isArray(baseGameSystem.combos)
      ? baseGameSystem.combos
      : JSON.parse(JSON.stringify(INITIAL_GAME_SYSTEM.combos ?? [])),
    statusEffects:
      Array.isArray(baseGameSystem.statusEffects) &&
      (baseGameSystem.statusEffects.length > 0 || isSchemaV2)
        ? baseGameSystem.statusEffects
        : JSON.parse(JSON.stringify(BUILTIN_STATUS_EFFECTS)),
    craftingRecipes:
      Array.isArray(baseGameSystem.craftingRecipes) &&
      (baseGameSystem.craftingRecipes.length > 0 || isSchemaV2)
        ? baseGameSystem.craftingRecipes
        : JSON.parse(JSON.stringify(BUILTIN_CRAFTING_RECIPES)),
    equipmentTemplates:
      Array.isArray(baseGameSystem.equipmentTemplates) &&
      (baseGameSystem.equipmentTemplates.length > 0 || isSchemaV2)
        ? baseGameSystem.equipmentTemplates
        : JSON.parse(JSON.stringify(BUILTIN_EQUIPMENT_TEMPLATES)),
    hud: mergedHud,
  };

  const localization =
    raw.localization && Array.isArray(raw.localization.entries)
      ? raw.localization
      : createInitialLocalizationData();

  const rawDatabase = raw.database ?? JSON.parse(JSON.stringify(INITIAL_DATABASE));
  const rawTables = Array.isArray(rawDatabase.tables) ? [...rawDatabase.tables] : [];
  const hasStatusTable = rawTables.some(
    (t: { tableId?: string }) => t?.tableId === STATUS_EFFECTS_TABLE_ID
  );
  if (!hasStatusTable) {
    rawTables.push({
      tableId: STATUS_EFFECTS_TABLE_ID,
      displayName: 'Status Effects',
      schema: STATUS_EFFECTS_TABLE_SCHEMA,
      rows: isSchemaV2 ? [] : BUILTIN_STATUS_EFFECTS.map(statusEffectToDatabaseRow),
    });
  }
  const hasCraftingTable = rawTables.some(
    (t: { tableId?: string }) => t?.tableId === CRAFTING_RECIPES_TABLE_ID
  );
  if (!hasCraftingTable) {
    rawTables.push({
      tableId: CRAFTING_RECIPES_TABLE_ID,
      displayName: 'Crafting Recipes',
      schema: CRAFTING_RECIPES_TABLE_SCHEMA,
      rows: isSchemaV2 ? [] : BUILTIN_CRAFTING_RECIPES.map(recipeToDatabaseRow),
    });
  }
  const hasEquipmentTable = rawTables.some(
    (t: { tableId?: string }) => t?.tableId === EQUIPMENT_TEMPLATES_TABLE_ID
  );
  if (!hasEquipmentTable) {
    rawTables.push({
      tableId: EQUIPMENT_TEMPLATES_TABLE_ID,
      displayName: 'Equipment Templates',
      schema: EQUIPMENT_TEMPLATES_TABLE_SCHEMA,
      rows: isSchemaV2 ? [] : BUILTIN_EQUIPMENT_TEMPLATES.map(equipmentTemplateToDatabaseRow),
    });
  }
  const migratedDatabase = {
    ...rawDatabase,
    tables: rawTables,
  };

  return {
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    folderName: raw.folderName || 'NewProject',
    projectName: raw.projectName || systemUi.gameTitle || raw.folderName || 'New Project',
    activeMapId,
    maps: migratedMaps,
    behaviors: raw.behaviors ?? {},
    commonEvents: Array.isArray(raw.commonEvents) ? raw.commonEvents : [],
    jsonScripts: Array.isArray(raw.jsonScripts)
      ? raw.jsonScripts
      : JSON.parse(JSON.stringify(INITIAL_JSON_SCRIPTS)),
    database: migratedDatabase,
    systemUi,
    gameSystem,
    tilesets:
      Array.isArray(raw.tilesets) && (raw.tilesets.length > 0 || isSchemaV2)
        ? raw.tilesets
        : JSON.parse(JSON.stringify(INITIAL_TILESETS)),
    termTypes: raw.termTypes ?? JSON.parse(JSON.stringify(INITIAL_TERM_TYPES)),
    sprites:
      Array.isArray(raw.sprites) && (raw.sprites.length > 0 || isSchemaV2)
        ? raw.sprites
        : JSON.parse(JSON.stringify(INITIAL_SPRITES)),
    iconSheet: raw.iconSheet ?? JSON.parse(JSON.stringify(INITIAL_ICON_SHEET)),
    clips:
      Array.isArray(raw.clips) && (raw.clips.length > 0 || isSchemaV2)
        ? raw.clips
        : JSON.parse(JSON.stringify(INITIAL_ANIMATION_CLIPS)),
    dashPlugin: raw.dashPlugin ?? JSON.parse(JSON.stringify(INITIAL_DASH_PLUGIN)),
    pluginsConfig: migratePluginsConfig(raw.pluginsConfig, raw.dashPlugin),
    vfxPackages: Array.isArray(raw.vfxPackages) ? raw.vfxPackages : undefined,
    particleSystem: resolveParticleSystem(raw.particleSystem, isSchemaV2),
    localization,
  };
}
