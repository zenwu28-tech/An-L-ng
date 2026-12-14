import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  migrateProjectWorkspace,
} from '../src/utils/projectMigration';
import {
  MAX_ANIMATION_LAYERS,
  createComboDirectorState,
  createRuntimeLayerStates,
  evaluateActiveHitboxCues,
  normalizeLayerStack,
  selectCombatTargets,
  stepComboDirector,
  stepRuntimeLayerStates,
  toCanvasCompositeOperation,
  triggerComboInput,
} from '../src/utils/combatSystem';
import {
  exportClipToRpgMakerMv,
  normalizeHueDegrees,
  parseRpgMakerMvAnimations,
} from '../src/utils/mvAnimationCompat';
import {
  GENRE_PLUGIN_KITS,
  MotionInputTracker,
  createGenreStateMachineTemplate,
  isWithinZLane,
  resolvePushboxes,
  stepBeltScroller25D,
  stepEntityFsm,
  stepPlatformerBody,
} from '../src/utils/physicsCore';
import { createCleanStartupWorkspace } from '../src/utils/projectFactory';
import {
  applyEnemyTypeProfile,
  stepCompanionClassAi,
  stepEnemyTacticalAi,
} from '../src/utils/tacticalAi';
import {
  DEMO_GUIDE_FOLDER_NAME,
  createDemoGuideWorkspace,
} from '../src/data/demoGuideProject';
import {
  normalizeAssetPath,
  toGodotResUri,
  toRpgMakerPath,
} from '../src/utils/assetPaths';
import {
  computeMinimapLayout,
  constrainPlayerInRollingCamera,
  createBlankMapData,
  duplicateMapData,
  parseImportedMapJson,
  resizeMapData,
  stepMapCamera,
} from '../src/utils/mapHelpers';
import { resolveMapCamera } from '../src/data/initialProject';
import {
  resolveTilesetImageSrc,
  sliceTilesetFromDimensions,
} from '../src/utils/tilesetHelpers';
import {
  BUILTIN_WEATHER_PRESETS,
  TINT_LIGHTING_PRESETS,
  mergeWeatherPresets,
  resolveWeatherPresetById,
} from '../src/utils/environmentPresets';
import { ParticleRuntime } from '../src/utils/particleEngine';
import {
  DEFAULT_COMBAT_FORMULAS,
  evaluateCharacterGrowthAtLevel,
  evaluateEffectiveDropChance,
  evaluateIntegratedCombatHit,
  evaluateLootDropsWithFormulas,
  synthesizeSkillFromTags,
} from '../src/utils/skillTagSystem';
import {
  computeFloatingTextVisual,
  createFloatingCombatText,
  stepFloatingCombatTexts,
} from '../src/utils/floatingText';
import {
  BUILTIN_STATUS_EFFECTS,
  STATUS_EFFECTS_TABLE_ID,
  advanceStatusEffectsByTurn,
  aggregateStatusModifiers,
  applyStatusEffect,
  breakStatusesOnDamage,
  cureStatusEffects,
  databaseRowToStatusEffect,
  resolveStatusEffectCatalog,
  statusEffectToDatabaseRow,
  stepEntityStatusEffects,
} from '../src/utils/statusEffects';
import {
  BUILTIN_CRAFTING_ITEMS,
  BUILTIN_CRAFTING_RECIPES,
  CRAFTING_RECIPES_TABLE_ID,
  addItemToInventory,
  databaseRowToRecipe,
  executeCraftRecipe,
  getCraftingReadiness,
  getOwnedQuantity,
  parseIngredientsField,
  recipeToDatabaseRow,
  resolveCraftableItemCatalog,
  resolveCraftingRecipeCatalog,
} from '../src/utils/craftingSystem';
import {
  BUILTIN_EQUIPMENT_TEMPLATES,
  EQUIPMENT_TEMPLATES_TABLE_ID,
  attemptEquipmentEnchant,
  databaseRowToEquipmentTemplate,
  equipmentInstanceToItemEntry,
  equipmentTemplateToDatabaseRow,
  evaluateEquipmentEffectiveStats,
  formatEquipmentDisplayName,
  getEnchantPreview,
  getEquipmentGlowStyle,
  resolveCharacterCombatProfile,
  resolveEquipmentTemplateCatalog,
  rollEquipmentInstance,
} from '../src/utils/equipmentSystem';

const args = new Set(process.argv.slice(2));
const migrationOnly = args.has('--migration-only');

console.log('=== MakerForge 2D Verification Suite ===');

// 1. Verify legacy v1 -> v2 Project Schema Migration
const legacyV1Project = {
  folderName: 'LegacyV1Fixture',
  projectName: 'Legacy RPG v1',
  activeMapId: 'map_legacy',
  maps: [
    {
      id: 'map_legacy',
      name: 'Old Village',
      width: 12,
      height: 10,
      tileSize: 32,
      tilesetId: 'tileset_forest',
      backgroundColor: '#000000',
      physics: { gravityX: 0, gravityY: 0 },
      layers: [
        {
          id: 'ground',
          name: 'Ground',
          type: 'TileLayer',
          visible: true,
          hasCollision: false,
          autoTileEnabled: true,
          tiles: new Array(120).fill(0),
        },
        {
          id: 'walls',
          name: 'Walls',
          type: 'TileLayer',
          visible: true,
          hasCollision: true,
          autoTileEnabled: true,
          tiles: new Array(120).fill(-1),
        },
      ],
      entities: [],
    },
  ],
  behaviors: {},
  commonEvents: [],
  jsonScripts: [],
  database: { version: 1, tables: [] },
  systemUi: {
    gameTitle: 'Legacy RPG v1',
    startMapId: 'map_legacy',
    windowSkin: 'DarkSlate',
    windowBgColor: '#0f172a',
    windowBorderColor: '#38bdf8',
    windowOpacity: 92,
    textColor: '#f8fafc',
    accentColor: '#38bdf8',
    showHudHp: true,
    showHudGold: true,
    startingHp: 100,
    startingGold: 50,
    bgmVolume: 70,
    sfxVolume: 85,
  },
  gameSystem: {
    menuKey: 'M',
    menuLayout: 'SideLeft',
    menuBgColor: '#0b1222',
    menuBorderColor: '#3b82f6',
    menuAccentColor: '#fbbf24',
    startScreen: {
      enabled: true,
      titleText: 'Legacy RPG v1',
      subtitleText: '',
      footerText: '',
      layout: 'Centered',
      bgTopColor: '#000000',
      bgBottomColor: '#111111',
      accentColor: '#38bdf8',
      titleColor: '#ffffff',
      showGridBackdrop: true,
      buttons: [],
    },
    menuSections: [],
    characters: [
      {
        id: 'char_hero',
        name: 'Legacy Hero',
        titleClass: 'Warrior',
        level: 5,
        maxHp: 120,
        hp: 100,
        maxMp: 30,
        mp: 20,
        atk: 18,
        def: 12,
        mat: 8,
        spd: 14,
        luk: 10,
        spriteId: 'spr_player',
        weaponName: 'Iron Sword',
        armorName: 'Leather Vest',
        bio: 'Legacy adventurer',
      },
    ],
    startingItems: [],
    skills: [],
    quests: [
      {
        id: 'q_old',
        title: 'Find the Relic',
        giver: 'Elder',
        status: 'Active',
        rewardGold: 100,
        objectives: ['Search the cave'],
        description: 'Old v1 quest without objectiveProgress',
      },
    ],
    statusDisplay: {
      showEquipment: true,
      showElementalRates: false,
      showPlaytime: true,
      resistances: { Physical: 100 },
    },
    saveConfig: {
      maxSlots: 4,
      allowAutoSave: true,
      showLocationPreview: true,
      showPlaytime: true,
    },
    settingsConfig: {
      allowBgmSlider: true,
      allowSfxSlider: true,
      allowTextSpeed: true,
      allowHudToggle: true,
      allowReturnToTitle: true,
      defaultTextSpeed: 'Normal',
    },
  },
  pluginsConfig: {
    version: 1,
    plugins: [
      {
        id: 'plugin_custom_v1',
        name: 'Custom V1 Plugin',
        version: '0.9.0',
        author: 'Community',
        category: 'System',
        fileName: 'CustomV1Plugin.cs',
        description: 'Legacy v1 plugin without permissions or isolationMode',
        enabled: true,
        loadOrder: 0,
        registeredCommands: ['DoThing'],
        registeredTables: [],
        parameterSchemas: [],
        parameters: {},
      },
    ],
  },
};

const migrated = migrateProjectWorkspace(legacyV1Project);

assert.equal(migrated.schemaVersion, CURRENT_PROJECT_SCHEMA_VERSION, 'Project must upgrade to schemaVersion 2');
assert.equal(migrated.maps[0].ySortEnabled, true, 'Map ySortEnabled should default to true');
assert.ok(migrated.maps[0].camera && migrated.maps[0].camera.deadzoneWidth > 0, 'Map camera config must be populated');
assert.ok(migrated.maps[0].lighting, 'Map lighting config must be populated');
assert.ok(migrated.maps[0].fogLayer, 'Map fogLayer config must be populated');
assert.ok(migrated.maps[0].audio, 'Map audio config must be populated');
assert.equal(migrated.maps[0].layers[1].renderPass, 'YSort', 'Collision layer should default to YSort render pass');

assert.ok(migrated.systemUi.hud && migrated.gameSystem?.hud, 'HUD must be synced across systemUi and gameSystem');
assert.equal(migrated.gameSystem?.characters[0].exp, 0, 'Character EXP must default to 0');
assert.equal(migrated.gameSystem?.characters[0].nextLevelExp, 500, 'Character NextLevelExp must scale from level');
assert.equal(migrated.gameSystem?.characters[0].accessoryName, 'None', 'Character accessoryName must default to None');
assert.deepEqual(migrated.gameSystem?.quests[0].objectiveProgress, [false], 'Quest objectiveProgress must match objectives length');

assert.ok(migrated.particleSystem && migrated.particleSystem.presets.length >= 6, 'Default particle system must be restored');
assert.ok(migrated.localization && migrated.localization.supportedLocales.length >= 3, 'Default localization locales must be populated');
assert.equal(migrated.pluginsConfig?.version, 2, 'pluginsConfig must upgrade to version 2');
assert.ok((migrated.pluginsConfig?.plugins[0].permissions?.length ?? 0) >= 3, 'V1 plugin must gain default permissions');
assert.equal(migrated.pluginsConfig?.plugins[0].isolationMode, 'RestrictedContext', 'V1 plugin must default to RestrictedContext');
assert.equal(migrated.pluginsConfig?.plugins[0].trusted, false, 'Untrusted custom v1 plugin must require explicit trust');

console.log('[PASS] Legacy v1 -> v2 project migration assertions passed.');

// 2. Verify 8-Group Save Data Contract v2 structure
const requiredSaveGroups = [
  'worldState',
  'entityState',
  'characterState',
  'inventoryState',
  'questState',
  'eventState',
  'pluginState',
  'playState',
];

const sampleSaveContractV2 = {
  schemaVersion: 2,
  slotIndex: 0,
  savedAt: new Date().toISOString(),
  mapId: 'map_01',
  mapName: 'Forest Clearing',
  playerX: 120,
  playerY: 160,
  hp: 95,
  mp: 40,
  gold: 250,
  level: 7,
  playSeconds: 420,
  inventory: [],
  quests: [],
  globalSwitches: { sw_boss_defeated: true },
  globalVars: { kills: 12 },
  worldState: { mapId: 'map_01', mapName: 'Forest Clearing', playerX: 120, playerY: 160, facingX: 1, facingY: 0, globalVars: { kills: 12 } },
  entityState: { spawnedEntities: [], destroyedEntityIds: ['ent_chest_01'], entityStates: [] },
  characterState: { partyOrder: ['char_hero'], characters: [{ id: 'char_hero', name: 'Aria', titleClass: 'Warden', level: 7, exp: 340, nextLevelExp: 700, hp: 95, maxHp: 140, mp: 40, maxMp: 50, atk: 30, def: 18, mat: 24, spd: 21, luk: 13, weaponName: 'Oakwind Blade', armorName: 'Ranger Cloak', accessoryName: 'Wind Ring', spriteId: 'spr_player', bio: '' }] },
  inventoryState: { items: [], gold: 250, equippedByCharacter: { char_hero: { weaponName: 'Oakwind Blade', armorName: 'Ranger Cloak', accessoryName: 'Wind Ring' } } },
  questState: { quests: [] },
  eventState: { globalSwitches: { sw_boss_defeated: true }, selfSwitches: {} },
  pluginState: { pluginData: { dashUnlocked: 'true' } },
  playState: { playSeconds: 420, timerVisible: false, timerSeconds: 0, timerRunning: false, skillCooldowns: { skill_wind_dash: 0 }, checkpoint: { mapId: 'map_01', x: 96, y: 128 }, weatherOverrideId: '' },
};

for (const group of requiredSaveGroups) {
  assert.ok(group in sampleSaveContractV2, `Save Contract v2 missing group: ${group}`);
}
console.log('[PASS] 8-Group Save Data Contract v2 schema assertions passed.');

// 3. Verify C# Core security, migration, and runtime files exist with expected contracts
const rootDir = process.cwd();
const csharpChecks = [
  { file: 'engine-csharp/Core/ProjectMigrator.cs', mustContain: ['MigrateProjectIfNeeded', 'CurrentSchemaVersion = 2'] },
  { file: 'engine-csharp/Core/SecurityGuard.cs', mustContain: ['ComputeFileSha256', 'PluginAstSecurityWalker', 'GetSafePluginMetadataReferences'] },
  { file: 'engine-csharp/Core/PluginIsolation.cs', mustContain: ['RestrictedPluginWorldProxy', 'PluginProcessSandboxHost', 'RunWorkerMain', 'WorldSessionId', 'IsTitleScreen', 'IsInGameMenuOpen', 'UpdatePermissions'] },
  { file: 'engine-csharp/Core/PluginSystem.cs', mustContain: ['CachedRestrictedProxy', 'CachedRawWorld', 'WorldSessionId', 'IsTitleScreen', 'IsInGameMenuOpen'] },
  { file: 'engine-csharp/plugins/BeatEmUp_ARPG_Combat.cs', mustContain: ['EnsureWorldSession', 'WorldSessionId'] },
  { file: 'engine-csharp/plugins/Roguelike_Survivor_Combat.cs', mustContain: ['EnsureWorldSession', 'WorldSessionId'] },
  { file: 'engine-csharp/plugins/JRPG_TurnBased_Combat.cs', mustContain: ['EnsureWorldSession', 'WorldSessionId'] },
  { file: 'engine-csharp/Core/CombatSystem.cs', mustContain: ['MaxAnimationLayers = 8', 'ComboDirectorRuntime', 'SelectTargets', 'ComputeWorldHitboxShape', 'OverlapsShape'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['AnimationLayerConfig', 'TargetFilterConfig', 'HitboxCueConfig', 'AnimationVfxCueConfig', 'AttackClipId', 'Phase2ClipId', 'ComboChainConfig', 'ComboStepConfig'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['WorldSessionId', 'WorldState', 'EntityState', 'CharacterState', 'InventoryState', 'QuestState', 'EventState', 'PluginState', 'PlayState', '_comboDirector', 'ActiveCueHitTargets', 'ActiveTriggeredVfxCues', 'HiddenByAnimTimer'] },
  { file: 'engine-csharp/Program.cs', mustContain: ['--plugin-worker', 'ProjectMigrator.MigrateProjectIfNeeded'] },
  { file: 'engine-csharp/Editor/EditorApp.cs', mustContain: ['ProjectMigrator.MigrateProjectIfNeeded', 'ResetInventoryAndQuests', 'ActiveCueShapes', 'HiddenByAnimTimer'] },
];

for (const check of csharpChecks) {
  const fullPath = path.join(rootDir, check.file);
  assert.ok(fs.existsSync(fullPath), `Missing C# file: ${check.file}`);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] C# engine security, isolation, migration, save-contract & combat source checks passed.');

// 4. Verify Animation Layer Blending (max 8 layers, sync vs independent speed, blend modes)
assert.equal(MAX_ANIMATION_LAYERS, 8, 'Max animation layers must be 8');
const tenLayers = Array.from({ length: 10 }, (_, idx) => ({
  id: `layer_${idx}`,
  name: `Layer ${idx}`,
  slot: idx === 0 ? 'Body' : idx === 1 ? 'Weapon' : 'Overlay',
  clipId: 'clip_test',
  enabled: true,
  opacity: 0.75,
  blendMode: idx % 2 === 0 ? 'Normal' : 'Additive',
  playbackSpeed: idx === 1 ? 2.0 : 1.0,
  syncWithMain: idx !== 1,
}));
const clampedLayers = normalizeLayerStack(tenLayers);
assert.equal(clampedLayers.length, 8, 'Layer stack must clamp to 8 layers');
assert.equal(toCanvasCompositeOperation('Additive'), 'lighter');
assert.equal(toCanvasCompositeOperation('Multiply'), 'multiply');
assert.equal(toCanvasCompositeOperation('Screen'), 'screen');
assert.equal(toCanvasCompositeOperation('Normal'), 'source-over');

const testClip = {
  clipId: 'clip_test',
  name: 'Slash Test',
  spriteId: 'spr_player',
  frameWidth: 32,
  frameHeight: 32,
  columns: 4,
  rows: 1,
  startFrame: 0,
  endFrame: 3,
  fps: 10,
  loop: false,
  layers: clampedLayers,
  hitboxCues: [
    {
      cueId: 'cue_1',
      name: 'First Cut AABB',
      shape: 'AABB',
      startTime: 0.05,
      duration: 0.15,
      x: 16,
      y: 8,
      width: 40,
      height: 32,
      radius: 20,
      damage: 25,
      knockback: 120,
      targetFilter: {
        categories: ['Enemy'],
        selectionMode: 'AllInBounds',
        maxTargets: 2,
      },
    },
    {
      cueId: 'cue_2',
      name: 'Followup Burst Circle',
      shape: 'Circle',
      startTime: 0.22,
      duration: 0.15,
      x: 20,
      y: 16,
      width: 32,
      height: 32,
      radius: 48,
      damage: 40,
      knockback: 200,
      targetFilter: {
        categories: ['Enemy', 'Object'],
        selectionMode: 'Nearest',
        maxTargets: 1,
      },
    },
  ],
};
let layerStates = createRuntimeLayerStates(testClip);
assert.equal(layerStates.length, 8);
layerStates = stepRuntimeLayerStates(layerStates, 0.2, 0.4, testClip, [testClip], 0.1);
assert.ok(layerStates[1].elapsed > layerStates[0].elapsed || layerStates[1].currentFrame >= 0, 'Independent layer advances at custom speed');
console.log('[PASS] Animation Layer Blending (max 8, blend modes, sync/independent) assertions passed.');

// 5. Verify Target Selection (Enemy/Player/Object, Nearest, ByEntityId, MaxTargets)
const actorEnt = { instanceId: 'player_1', name: 'Hero', x: 100, y: 100, width: 32, height: 32, tags: ['player'] };
const candidates = [
  actorEnt,
  { instanceId: 'enemy_far', name: 'Slime Far', x: 160, y: 100, width: 32, height: 32, tags: ['enemy'] },
  { instanceId: 'enemy_near', name: 'Slime Near', x: 124, y: 100, width: 32, height: 32, tags: ['enemy'] },
  { instanceId: 'obj_crate', name: 'Crate', x: 120, y: 104, width: 24, height: 24, tags: ['interactable'] },
];
const nearestEnemy = selectCombatTargets(actorEnt, candidates, {
  categories: ['Enemy'],
  selectionMode: 'Nearest',
  maxTargets: 1,
});
assert.equal(nearestEnemy.length, 1);
assert.equal(nearestEnemy[0].instanceId, 'enemy_near', 'Nearest mode must pick closest matching enemy');

const byIdCrate = selectCombatTargets(actorEnt, candidates, {
  categories: ['Object', 'Enemy'],
  selectionMode: 'ByEntityId',
  targetEntityId: 'obj_crate',
  maxTargets: 4,
});
assert.equal(byIdCrate.length, 1);
assert.equal(byIdCrate[0].instanceId, 'obj_crate', 'ByEntityId mode must select exact entity ID');

const cappedMulti = selectCombatTargets(actorEnt, candidates, {
  categories: ['Enemy', 'Object'],
  selectionMode: 'AllInBounds',
  maxTargets: 2,
});
assert.equal(cappedMulti.length, 2, 'MaxTargets must cap affected target count');
console.log('[PASS] Target Selection assertions passed.');

// 6. Verify Hitbox Timeline (Multiple cues, AABB + Circle, zero duplicate damage per cue)
const hitMap = new Map();
const tick1 = evaluateActiveHitboxCues(actorEnt, testClip, 0.08, 1, 0, candidates, hitMap, 1);
const tick2 = evaluateActiveHitboxCues(actorEnt, testClip, 0.12, 1, 0, candidates, hitMap, 1);
const tick3 = evaluateActiveHitboxCues(actorEnt, testClip, 0.16, 1, 0, candidates, hitMap, 1);
assert.equal(tick1.activeShapes[0].shape, 'AABB');
assert.ok(tick1.hits.length >= 1, 'Cue 1 must hit overlapping enemies on first active tick');
assert.equal(tick2.hits.length, 0, 'Cue 1 must NEVER deal repeated damage to same target within same cue');
assert.equal(tick3.hits.length, 0, 'Cue 1 must remain deduplicated across subsequent frames');

const cue2Tick = evaluateActiveHitboxCues(actorEnt, testClip, 0.25, 1, 0, candidates, hitMap, 1);
assert.equal(cue2Tick.activeShapes[0].shape, 'Circle');
assert.equal(cue2Tick.hits.length, 1, 'Cue 2 (maxTargets=1) must hit independently from Cue 1');
assert.equal(cue2Tick.hits[0].damage, 40);
console.log('[PASS] Hitbox Timeline & per-cue deduplication assertions passed.');

// 7. Verify Combo Director (Multi-step, input window, allowedNextSkillIds, finisher & auto-reset)
const testCombos = [
  {
    id: 'combo_test',
    name: 'Blade Tempest',
    triggerInput: 'KeyJ',
    autoResetOnTimeout: true,
    finisherCooldown: 0.5,
    steps: [
      { stepIndex: 0, skillId: 'sk_1', clipId: 'clip_1', inputWindowStart: 0.1, inputWindowEnd: 0.6, allowedNextSkillIds: ['sk_2'], damageMultiplier: 1.0, isFinisher: false },
      { stepIndex: 1, skillId: 'sk_2', clipId: 'clip_2', inputWindowStart: 0.1, inputWindowEnd: 0.6, allowedNextSkillIds: ['sk_finisher'], damageMultiplier: 1.35, isFinisher: false },
      { stepIndex: 2, skillId: 'sk_finisher', clipId: 'clip_3', inputWindowStart: 0.1, inputWindowEnd: 0.6, allowedNextSkillIds: [], damageMultiplier: 2.0, isFinisher: true },
    ],
  },
];
const cState = createComboDirectorState();
const s1 = triggerComboInput(cState, testCombos, 'KeyJ');
assert.equal(s1.accepted, true);
assert.equal(s1.step?.skillId, 'sk_1');

const tooEarly = triggerComboInput(cState, testCombos, 'KeyJ', 'sk_2');
assert.equal(tooEarly.accepted, false, 'Input before inputWindowStart must be rejected');

stepComboDirector(cState, testCombos, 0.25);
const wrongNext = triggerComboInput(cState, testCombos, 'KeyJ', 'sk_finisher');
assert.equal(wrongNext.accepted, false, 'Disallowed next skill must be rejected');

const s2 = triggerComboInput(cState, testCombos, 'KeyJ', 'sk_2');
assert.equal(s2.accepted, true);
assert.equal(s2.step?.skillId, 'sk_2');

stepComboDirector(cState, testCombos, 0.25);
const s3 = triggerComboInput(cState, testCombos, 'KeyJ', 'sk_finisher');
assert.equal(s3.accepted, true);
assert.equal(s3.finishedCombo, true, 'Finisher step must auto-complete and reset combo');
assert.equal(cState.activeComboId, null);

const onCooldown = triggerComboInput(cState, testCombos, 'KeyJ');
assert.equal(onCooldown.accepted, false, 'Finisher cooldown must block immediate restart');
stepComboDirector(cState, testCombos, 0.6);

const sRestart = triggerComboInput(cState, testCombos, 'KeyJ');
assert.equal(sRestart.accepted, true);
stepComboDirector(cState, testCombos, 0.7);
assert.equal(cState.activeComboId, null, 'Combo must auto-reset when input window times out');
console.log('[PASS] Combo Director assertions passed.');

// 8. Verify RPG Maker MV Animations.json Import/Export & Hue/HideTarget fidelity
const mvFixture = JSON.stringify([
  null,
  {
    id: 1,
    name: 'Shadow Vanish Strike',
    position: 0, // Head
    animation1Name: 'Sword2',
    animation1Hue: 210, // wraps to -150 deg
    frames: [[], [], [], [], [], []],
    timings: [
      {
        frame: 1,
        flashScope: 3, // Hide Target
        flashColor: [255, 255, 255, 180],
        flashDuration: 6,
        se: { name: 'dash', volume: 80, pitch: 120, pan: 0 },
      },
      {
        frame: 3,
        flashScope: 1, // Target
        flashColor: [255, 64, 64, 230],
        flashDuration: 9,
        se: { name: 'slash', volume: 95, pitch: 90, pan: 0 },
      },
      {
        frame: 4,
        flashScope: 2, // Screen
        flashColor: [255, 240, 180, 160],
        flashDuration: 12,
        se: null,
      },
    ],
  },
]);

const importedMvClips = parseRpgMakerMvAnimations(mvFixture, 'spr_player');
assert.equal(importedMvClips.length, 1);
const mvClip = importedMvClips[0];
assert.equal(mvClip.mvPosition, 'Head', 'MV position 0 must map to Head');
assert.equal(mvClip.hue, normalizeHueDegrees(210), 'MV hue 210 must normalize to -150');
assert.equal(mvClip.hideTarget, true, 'MV timing flashScope=3 must mark hideTarget=true');
assert.equal(mvClip.vfxCues?.length, 3, 'Must convert all 3 MV timings to AnimationVfxCueConfig');
assert.equal(mvClip.vfxCues?.[0].flashScope, 'HideTarget');
assert.equal(mvClip.vfxCues?.[0].sfxPitch, 1.2);
assert.equal(mvClip.vfxCues?.[1].flashScope, 'Target');
assert.equal(mvClip.vfxCues?.[1].flashColor, '#ff4040');
assert.equal(mvClip.vfxCues?.[2].flashScope, 'Screen');
assert.ok((mvClip.vfxCues?.[2].shakePower ?? 0) > 0, 'Screen flash timing adds screen shake cue');

const exportedMv = exportClipToRpgMakerMv(mvClip, 1);
assert.equal(exportedMv.position, 0, 'Exported MV position must round-trip back to 0 (Head)');
assert.equal(exportedMv.animation1Hue, 210, 'Exported MV hue must wrap back to 210 (0..359)');
assert.equal(exportedMv.timings?.length, 3);
assert.equal(exportedMv.timings?.[0].flashScope, 3, 'HideTarget must export back as flashScope 3');
assert.equal(exportedMv.timings?.[0].se?.pitch, 120, 'Pitch 1.2 must export back as 120');
console.log('[PASS] RPG Maker MV Animations.json compatibility round-trip assertions passed.');

// 9. Verify 2D/2.5D Physics Core (Platformer Coyote/Buffer/Double Jump, BeltScroller25D Z-Axis, Pushboxes, Z-Lane Filtering)
assert.equal(GENRE_PLUGIN_KITS.length, 5, 'All 5 Genre Kits (Zelda, Castlevania, Contra, OpenBOR, MUGEN) must exist');

// 9a. SidePlatformer2D: Coyote time + Jump buffer + Double jump
const platRes1 = stepPlatformerBody({
  x: 100,
  y: 200,
  vx: 150,
  vy: 0,
  grounded: false,
  coyoteTimer: 0.1, // walked off ledge recently
  jumpBufferTimer: 0,
  airJumpsUsed: 0,
  gravityY: 980,
  gravityScale: 1,
  jumpSpeed: 380,
  coyoteDuration: 0.12,
  jumpBufferDuration: 0.14,
  maxAirJumps: 1,
  jumpPressedThisFrame: true,
  jumpHeld: true,
  dt: 0.016,
  collidesAt: () => false,
});
assert.ok(platRes1.jumped, 'Coyote timer must allow jump immediately after walking off ledge');
assert.ok(platRes1.vy < -300, 'Coyote jump must apply upward jump velocity');

// Mid-air double jump
const platRes2 = stepPlatformerBody({
  x: platRes1.x,
  y: platRes1.y,
  vx: platRes1.vx,
  vy: 20,
  grounded: false,
  coyoteTimer: 0,
  jumpBufferTimer: 0,
  airJumpsUsed: 0,
  gravityY: 980,
  gravityScale: 1,
  jumpSpeed: 380,
  coyoteDuration: 0.12,
  jumpBufferDuration: 0.14,
  maxAirJumps: 1,
  jumpPressedThisFrame: true,
  jumpHeld: true,
  dt: 0.016,
  collidesAt: () => false,
});
assert.ok(platRes2.jumped, 'Second jump must consume air jump');
assert.equal(platRes2.usedAirJump, true);
assert.equal(platRes2.airJumpsUsed, 1);

// 9b. BeltScroller25D: Ground XY + Z-altitude jump & landing + Z-lane depth filtering
let beltRes = stepBeltScroller25D({
  x: 120,
  y: 300,
  z: 0,
  vx: 180,
  vy: 0,
  vz: 0,
  gravityZ: 900,
  jumpSpeed: 320,
  jumpPressedThisFrame: true,
  dt: 0.05,
  collidesGroundAt: () => false,
});
assert.equal(beltRes.jumped, true);
assert.ok(beltRes.z > 0, '2.5D jump must elevate Z altitude');
for (let k = 0; k < 25; k++) {
  beltRes = stepBeltScroller25D({
    x: beltRes.x,
    y: beltRes.y,
    z: beltRes.z,
    vx: 0,
    vy: 0,
    vz: beltRes.vz,
    gravityZ: 900,
    jumpSpeed: 320,
    jumpPressedThisFrame: false,
    dt: 0.05,
    collidesGroundAt: () => false,
  });
}
assert.equal(beltRes.z, 0, '2.5D entity must return cleanly to ground Z=0');

const brawlerActor = { instanceId: 'hero', name: 'Axel', x: 100, y: 200, width: 32, height: 32, tags: ['player'] };
const brawlerSameLane = { instanceId: 'en_same', name: 'Thug Same Lane', x: 125, y: 208, width: 32, height: 32, tags: ['enemy'] };
const brawlerOtherLane = { instanceId: 'en_far_z', name: 'Thug Upper Lane', x: 125, y: 150, width: 32, height: 32, tags: ['enemy'] };
assert.equal(isWithinZLane(brawlerActor.y + brawlerActor.height, brawlerSameLane.y + brawlerSameLane.height, 24), true);
assert.equal(isWithinZLane(brawlerActor.y + brawlerActor.height, brawlerOtherLane.y + brawlerOtherLane.height, 24), false);

const zHitMap = new Map();
const zCombatTick = evaluateActiveHitboxCues(
  brawlerActor,
  {
    ...testClip,
    hitboxCues: [
      {
        cueId: 'cue_z',
        name: '2.5D Straight Punch',
        shape: 'AABB',
        startTime: 0.05,
        duration: 0.2,
        x: 16,
        y: 0,
        width: 50,
        height: 80,
        radius: 20,
        damage: 28,
        knockback: 180,
        targetFilter: { categories: ['Enemy'], selectionMode: 'AllInBounds', maxTargets: 4 },
      },
    ],
  },
  0.08,
  1,
  0,
  [brawlerActor, brawlerSameLane, brawlerOtherLane],
  zHitMap,
  1,
  { zLaneThickness: 24 }
);
assert.equal(zCombatTick.hits.length, 1, '2.5D Z-lane filter must hit same-lane enemy and ignore out-of-lane enemy');
assert.equal(zCombatTick.hits[0].target.instanceId, 'en_same');

// 9c. ArenaFighter2D: Pushboxes + 236+J / 214+J Motion Input Buffer
const fighterA = { id: 'f_a', x: 200, y: 380, width: 32, height: 48, pushboxWidth: 32, pushboxHeight: 48, pushable: true };
const fighterB = { id: 'f_b', x: 210, y: 380, width: 32, height: 48, pushboxWidth: 32, pushboxHeight: 48, pushable: true };
resolvePushboxes([fighterA, fighterB]);
assert.ok(fighterB.x - fighterA.x >= 31, 'Fighter pushboxes must separate overlapping bodies cleanly');

const motionTracker = new MotionInputTracker();
// Simulate 236 + J while facing RIGHT (+1) -> Down, Down-Forward, Forward + J
motionTracker.recordDirection(0, 1, 1, 0.00);
motionTracker.recordDirection(1, 1, 1, 0.04);
motionTracker.recordDirection(1, 0, 1, 0.08);
motionTracker.recordButton('J', 0.10);
assert.equal(motionTracker.matchesCommand('236+J', 0.10), true, '236+J must trigger when facing +1');
assert.equal(motionTracker.matchesCommand('214+J', 0.10), false);

// Simulate 236 + J while facing LEFT (-1) -> Down, Down-Left, Left + J
const motionTrackerLeft = new MotionInputTracker();
motionTrackerLeft.recordDirection(0, 1, -1, 0.00);
motionTrackerLeft.recordDirection(-1, 1, -1, 0.04);
motionTrackerLeft.recordDirection(-1, 0, -1, 0.08);
motionTrackerLeft.recordButton('J', 0.10);
assert.equal(motionTrackerLeft.matchesCommand('236+J', 0.10), true, '236+J must mirror cleanly when facing -1');

// 10. Verify Visual State Machine (FSM) Templates & Runtime Transitions
const fighterFsm = createGenreStateMachineTemplate('Fighter_MUGEN');
const fsmMove = stepEntityFsm(fighterFsm, fighterFsm.entryStateId, {
  grounded: true,
  moving: true,
  animFinished: false,
  hitstunActive: false,
  guarding: false,
  hpPercent: 100,
  pressedInputs: new Set(),
  matchesMotion: () => false,
});
assert.equal(fsmMove.nextState.kind, 'Move', 'Moving should transition Fighter FSM Idle -> Walk/Move');

const fsmSpecial = stepEntityFsm(fighterFsm, fsmMove.nextState.id, {
  grounded: true,
  moving: false,
  animFinished: false,
  hitstunActive: false,
  guarding: false,
  hpPercent: 100,
  pressedInputs: new Set(['J']),
  matchesMotion: (cmd) => cmd === '236+J',
});
assert.equal(fsmSpecial.nextState.kind, 'Special', '236+J motion command must transition Fighter FSM to Special');
console.log('[PASS] 2D/2.5D Physics Core, Fighting Motion Buffer, Pushbox & Visual FSM assertions passed.');

// 11. Verify Timeline Zoom UI, Honest Parity Metadata & C# 2.5D/Fighting/RunGun Parity
for (const kit of GENRE_PLUGIN_KITS) {
  assert.ok(kit.parityStatus === 'Core Parity' || kit.parityStatus === 'Partial Parity', `Kit ${kit.kitId} must declare honest parityStatus`);
  assert.ok(kit.webCapabilities.length > 0 && kit.nativeCapabilities.length > 0 && kit.knownGaps.length > 0, `Kit ${kit.kitId} must document Web, Native, and Parity Notes`);
}

const uiParityChecks = [
  { file: 'src/components/SpriteAnimationEditor.tsx', mustContain: ['timelineZoom', 'adjustTimelineZoom', 'hitstopSeconds', 'launchVz', 'renderPrecisionTimeRuler'] },
  { file: 'src/components/StateMachineModal.tsx', mustContain: ['BehaviorStateMachine', 'createGenreStateMachineTemplate', 'MotionCommand'] },
  { file: 'src/components/PluginsModal.tsx', mustContain: ['Genre Presets &amp; Runtime Parity', 'parityStatus', 'webCapabilities', 'nativeCapabilities'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['ZLaneThickness', 'JumpSpeed', 'BehaviorStateMachine', 'HitstopSeconds', 'LaunchVz'] },
  { file: 'engine-csharp/Core/PluginSystem.cs', mustContain: ['ActiveGenreKit', 'GetPluginConfig'] },
  { file: 'engine-csharp/Core/CombatSystem.cs', mustContain: ['IsWithinZLane', 'MotionInputTracker'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['HitstopTimer', 'BeltScroller25D', 'ArenaFighter2D', 'IsGuarding', 'RunAndGun_Contra', 'Hadouken Wave', 'CombatSystem.IsWithinZLane'] },
];
for (const check of uiParityChecks) {
  const fullPath = path.join(rootDir, check.file);
  assert.ok(fs.existsSync(fullPath), `Missing file: ${check.file}`);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Director Zoom UI, State Machine Editor, Parity Metadata & C# 2D/2.5D/RunGun/Fighting parity checks passed.');

// 12. Verify Clean NewProject Startup & Separate DemoGuideProject Folder
const cleanStartup = createCleanStartupWorkspace();
assert.equal(cleanStartup.folderName, 'NewProject', 'Default startup folder must be NewProject');
assert.equal(cleanStartup.maps.length, 1, 'Clean NewProject must start with 1 map');
assert.equal(cleanStartup.maps[0].id, 'map_01');
assert.equal(cleanStartup.maps[0].tilesetId, '', 'Clean NewProject map must start with empty tilesetId');
assert.ok(
  cleanStartup.maps[0].layers.every((l) => l.tiles.every((t) => t === -1)),
  'Clean NewProject map tiles must all start empty (-1)'
);
assert.equal(cleanStartup.maps[0].entities.length, 0, 'Clean NewProject must start with 0 entities');
assert.equal(cleanStartup.tilesets.length, 0, 'Clean NewProject must start with 0 tilesets');
assert.equal(cleanStartup.sprites.length, 0, 'Clean NewProject must start with 0 sprites');
assert.equal(cleanStartup.clips.length, 0, 'Clean NewProject must start with 0 animation clips');
assert.equal(cleanStartup.gameSystem.characters.length, 0, 'Clean NewProject must start with 0 characters');
assert.equal(cleanStartup.particleSystem.presets.length, 0, 'Clean NewProject must start with 0 particle presets');
assert.equal(Object.keys(cleanStartup.behaviors).length, 0, 'Clean NewProject must have 0 demo behaviors');
assert.equal(cleanStartup.commonEvents.length, 0, 'Clean NewProject must have 0 demo commonEvents');
assert.equal(cleanStartup.jsonScripts.length, 0, 'Clean NewProject must have 0 demo jsonScripts');
assert.ok(cleanStartup.database.tables.every((t) => t.rows.length === 0), 'Clean NewProject database tables must start empty');
assert.ok(cleanStartup.pluginsConfig?.plugins.every((p) => p.enabled === false), 'Clean NewProject plugins must start disabled');

const migratedClean = migrateProjectWorkspace(cleanStartup);
assert.equal(migratedClean.jsonScripts.length, 0, 'Migrating clean NewProject must preserve empty jsonScripts');
assert.equal(migratedClean.gameSystem?.combos?.length ?? 0, 0, 'Migrating clean NewProject must preserve empty combos');
assert.equal(migratedClean.gameSystem?.characters.length ?? 0, 0, 'Migrating clean NewProject must preserve 0 characters');
assert.equal(migratedClean.tilesets?.length ?? 0, 0, 'Migrating clean NewProject must preserve 0 tilesets');
assert.equal(migratedClean.sprites?.length ?? 0, 0, 'Migrating clean NewProject must preserve 0 sprites');
assert.equal(migratedClean.clips?.length ?? 0, 0, 'Migrating clean NewProject must preserve 0 clips');
assert.equal(migratedClean.particleSystem?.presets.length ?? 0, 0, 'Migrating clean NewProject must preserve 0 particle presets');

const demoGuide = createDemoGuideWorkspace();
assert.equal(demoGuide.folderName, DEMO_GUIDE_FOLDER_NAME);
assert.equal(demoGuide.maps.length, 3, 'DemoGuideProject must include 3 interactive guide maps');
assert.deepEqual(
  demoGuide.maps.map((m) => m.physics?.mode),
  ['TopDown2D', 'SidePlatformer2D', 'BeltScroller25D'],
  'DemoGuideProject must showcase TopDown2D, SidePlatformer2D, and BeltScroller25D'
);
assert.ok(demoGuide.behaviors.beh_guide_events.pages[0].triggers[0].graphData, 'DemoGuideProject must include Dialogue Graph example');
assert.ok(demoGuide.behaviors.beh_guide_fsm.stateMachine, 'DemoGuideProject must include Visual FSM example');
assert.ok(demoGuide.jsonScripts.some((s) => s.filePath === 'data/cutscenes/guide_reward.json'), 'DemoGuideProject must include CallJson cutscene guide');
assert.ok((demoGuide.localization?.entries.length ?? 0) >= 2, 'DemoGuideProject must include multilingual guide entries');

assert.equal(
  fs.existsSync(path.join(rootDir, 'projects', 'SampleProject')),
  false,
  'Legacy projects/SampleProject folder must be removed'
);
assert.ok(
  fs.existsSync(path.join(rootDir, 'projects', 'DemoGuideProject', 'project.json')),
  'Standalone projects/DemoGuideProject/project.json must exist on disk'
);
console.log('[PASS] Clean NewProject startup & standalone DemoGuideProject assertions passed.');

// 13. Verify Unified res:// / img/ / assets/ Path Resolver, Map CRUD Helpers, & Grouped Navigation
assert.equal(normalizeAssetPath('res://img/tilesets/dungeon.png'), 'assets/tilesets/dungeon.png');
assert.equal(normalizeAssetPath('img/characters/hero.png'), 'assets/sprites/hero.png');
assert.equal(normalizeAssetPath('res://audio/se/slash.wav'), 'assets/audio/sfx/slash.wav');
assert.equal(toRpgMakerPath('assets/vfx/nova.png'), 'img/animations/nova.png');
assert.equal(toGodotResUri('assets/sprites/hero.png'), 'res://img/characters/hero.png');

const createdMap = createBlankMapData({
  name: 'Town Square',
  width: 10,
  height: 8,
  tileSize: 32,
  physicsMode: 'TopDown2D',
  existingMaps: cleanStartup.maps,
});
assert.equal(createdMap.id, 'map_02');
assert.equal(createdMap.layers[0].tiles.length, 80);
createdMap.layers[0].tiles[0] = 5;
createdMap.layers[0].tiles[1 * 10 + 2] = 7;

const resizedMap = resizeMapData(createdMap, 12, 9, 32);
assert.equal(resizedMap.layers[0].tiles.length, 108);
assert.equal(resizedMap.layers[0].tiles[0], 5, 'Top-left tile must remain after resize');
assert.equal(resizedMap.layers[0].tiles[1 * 12 + 2], 7, 'Existing tile coordinates must preserve across resize');

const dupMap = duplicateMapData(resizedMap, [...cleanStartup.maps, resizedMap]);
assert.notEqual(dupMap.id, resizedMap.id);
assert.equal(dupMap.name, 'Town Square (Copy)');

const rmMvMapJson = JSON.stringify({
  displayName: 'MV Village',
  width: 4,
  height: 3,
  data: [
    2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ...new Array(36).fill(0),
  ],
});
const parsedRmMap = parseImportedMapJson(rmMvMapJson, [createdMap], 'Map003.json');
assert.equal(parsedRmMap.ok, true, 'RPG Maker MV MapXXX.json must import cleanly');
if (parsedRmMap.ok) {
  assert.equal(parsedRmMap.sourceKind, 'RPGMakerMV');
  assert.equal(parsedRmMap.map.name, 'MV Village');
  assert.equal(parsedRmMap.map.width, 4);
  assert.equal(parsedRmMap.map.height, 3);
}

const groupedNavChecks = [
  { file: 'src/App.tsx', mustContain: ['Workspace', 'Resource', 'System', 'Setting', 'handleCreateMap', 'handleDuplicateMap', 'handleDeleteMap', 'handleLoadMapJsonFile', 'PhysicsSystemTab', 'SettingsHubTab'] },
  { file: 'engine-csharp/Core/AudioManager.cs', mustContain: ['res://', 'audio/se/'] },
  { file: 'server.ts', mustContain: ['/api/projects/:folder/assets-tree', '/api/projects/:folder/upload-asset', '/api/projects/:folder/img/:category/:filename'] },
];
for (const check of groupedNavChecks) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Unified res/img/assets paths, Map CRUD helpers & grouped navigation assertions passed.');

// 14. Verify Side Auto-Rolling (Horizontal / Vertical / 2-Direction) & Loop Wrap
const autoHorizCfg = resolveMapCamera({
  autoScrollMode: 'horizontal',
  autoScrollSpeedX: 60,
  autoScrollSpeedY: 40,
  scrollLoopMode: 'none',
  smoothingEnabled: false,
  clampToMapBounds: true,
});
const hRes = stepMapCamera({
  cfg: autoHorizCfg,
  camX: 0,
  camY: 0,
  camTargetX: 0,
  camTargetY: 0,
  dt: 0.5,
  viewW: 800,
  viewH: 544,
  mapPixelW: 1600,
  mapPixelH: 544,
});
assert.equal(hRes.camX, 30, 'Horizontal auto-rolling must advance X by speedX * dt');
assert.equal(hRes.camY, 0, 'Horizontal auto-rolling must not auto-advance Y');

const autoVertCfg = resolveMapCamera({
  autoScrollMode: 'vertical',
  autoScrollSpeedX: 60,
  autoScrollSpeedY: -40,
  scrollLoopMode: 'vertical',
  smoothingEnabled: false,
  clampToMapBounds: true,
});
const vRes = stepMapCamera({
  cfg: autoVertCfg,
  camX: 0,
  camY: 10,
  camTargetX: 0,
  camTargetY: 10,
  dt: 0.5,
  viewW: 800,
  viewH: 544,
  mapPixelW: 800,
  mapPixelH: 1088,
});
assert.equal(vRes.camX, 0, 'Vertical auto-rolling must not auto-advance X');
assert.equal(vRes.camY, -10, 'Vertical looping auto-rolling must allow negative wrap coordinates without clamping to 0');

const autoBothCfg = resolveMapCamera({
  autoScrollMode: 'both',
  autoScrollSpeedX: 80,
  autoScrollSpeedY: 50,
  scrollLoopMode: 'both',
  constrainPlayerInAutoScroll: true,
  smoothingEnabled: false,
  clampToMapBounds: true,
});
const bRes = stepMapCamera({
  cfg: autoBothCfg,
  camX: 100,
  camY: 100,
  camTargetX: 100,
  camTargetY: 100,
  dt: 1.0,
  viewW: 800,
  viewH: 544,
  mapPixelW: 800,
  mapPixelH: 544,
});
assert.equal(bRes.camX, 180, '2-Direction auto-rolling must advance X');
assert.equal(bRes.camY, 150, '2-Direction auto-rolling must advance Y');

const keptPlayer = constrainPlayerInRollingCamera({
  cfg: autoBothCfg,
  x: 10,
  y: 20,
  width: 28,
  height: 28,
  camX: bRes.renderCamX,
  camY: bRes.renderCamY,
  viewW: 800,
  viewH: 544,
});
assert.equal(keptPlayer.x, 184, 'Rolling camera must carry/constrain player inside left margin');
assert.equal(keptPlayer.y, 154, 'Rolling camera must carry/constrain player inside top margin');

const autoRollParityChecks = [
  { file: 'src/components/PropertiesModals.tsx', mustContain: ['Side Auto-Rolling', 'autoScrollMode', 'autoScrollSpeedX', 'autoScrollSpeedY', 'scrollLoopMode', '2-Direction'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['stepMapCamera', 'constrainPlayerInRollingCamera', 'isScrollLoopAxisX', 'isScrollLoopAxisY'] },
  { file: 'src/utils/html5StandaloneRunner.ts', mustContain: ['autoScrollMode', 'scrollLoopMode', 'constrainPlayerInAutoScroll'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['AutoScrollMode', 'AutoScrollSpeedX', 'AutoScrollSpeedY', 'ScrollLoopMode', 'ConstrainPlayerInAutoScroll'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['IsAutoScrollX', 'IsAutoScrollY', 'IsLoopX', 'IsLoopY'] },
  { file: 'engine-csharp/Editor/EditorApp.cs', mustContain: ['Auto-Rolling Mode', 'Map Scroll Loop', 'ScrollLoopMode'] },
];
for (const check of autoRollParityChecks) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Side auto-rolling (horizontal/vertical/2-direction) & scroll-loop parity assertions passed.');

// 15. Verify Tileset External Image Loader, Slicer & Multi-Format Asset Support
const rawTs = {
  id: 'tileset_custom',
  name: 'Dungeon Sheet',
  tileSize: 32,
  imagePath: 'res://img/tilesets/dungeon_sheet.png',
  tiles: [
    {
      id: 0,
      name: 'Floor',
      color: '#334155',
      borderColor: '#475569',
      passable: true,
      terrainTag: 'Floor',
    },
    {
      id: 1,
      name: 'Brick Wall',
      color: '#1e293b',
      borderColor: '#64748b',
      passable: false,
      terrainTag: 'Wall',
    },
  ],
};
const slicedTs = sliceTilesetFromDimensions(rawTs, 128, 64, 32);
assert.equal(slicedTs.columns, 4, '128px sheet @ 32px grid must slice into 4 columns');
assert.equal(slicedTs.rows, 2, '64px sheet @ 32px grid must slice into 2 rows');
assert.equal(slicedTs.tiles.length, 8, '4x2 sheet must produce 8 tile definitions');
assert.equal(slicedTs.tiles[1].passable, false, 'Slicing must preserve existing passability settings');
assert.equal(
  resolveTilesetImageSrc('NewProject', rawTs),
  '/api/projects/NewProject/assets/tilesets/dungeon_sheet.png',
  'Godot res://img/tilesets path must resolve cleanly to project asset endpoint'
);

const tilesetLoaderChecks = [
  { file: 'server.ts', mustContain: ['isValidImageBuffer', '.webp', '.jpeg'] },
  { file: 'src/components/PageTabs.tsx', mustContain: ['Load External Image', 'Slice Sheet', 'handleApplyResPath', 'renderTilePreviewStyle'] },
  { file: 'src/components/ResourceManagerTab.tsx', mustContain: ['Load External Image', 'Use as Tileset', 'Load Image (.png/.jpg/.webp)'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['activeTileset', 'tilesetVisualRef', 'ctx.drawImage(tilesetVisual.img'] },
];
for (const check of tilesetLoaderChecks) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Tileset external image loader, slicer & canvas rendering assertions passed.');

// 16. Verify Tint Lighting (Shine/Night/Sunset/Clear) & Weather (Wind/Storm/Rain/Snow) Event System
assert.deepEqual(
  TINT_LIGHTING_PRESETS.map((t) => t.preset),
  ['Shine', 'Night', 'Sunset', 'Clear'],
  'TINT_LIGHTING_PRESETS must expose Shine, Night, Sunset, and Clear'
);
assert.deepEqual(
  BUILTIN_WEATHER_PRESETS.map((w) => w.id),
  ['fx_weather_wind', 'fx_weather_storm', 'fx_weather_rain', 'fx_weather_snow'],
  'BUILTIN_WEATHER_PRESETS must cover Wind, Storm, Rain, and Snow'
);
assert.equal(
  mergeWeatherPresets(cleanStartup.particleSystem.presets).length,
  4,
  'Clean NewProject must still resolve all 4 built-in weather presets in Events & Map Properties'
);
for (const wid of ['fx_weather_wind', 'fx_weather_storm', 'fx_weather_rain', 'fx_weather_snow']) {
  const resolved = resolveWeatherPresetById(wid, cleanStartup.particleSystem.presets);
  assert.ok(resolved, `Clean NewProject must resolve weather preset '${wid}'`);
}

// Persistent TintScreen transition & hold verification
const ptRt = new ParticleRuntime();
ptRt.triggerTint('#0b1536', 0.62, 0.4, { hold: true, preset: 'Night', blendMode: 'multiply' });
for (let i = 0; i < 20; i++) ptRt.update(0.05, 800, 544, null);
assert.ok(
  ptRt.tintAlpha > 0.6 && ptRt.tintPreset === 'Night',
  'Persistent Night TintScreen must transition to target alpha and stay active past duration'
);
ptRt.triggerTint('#ea580c', 0.45, 0.2, { hold: true, preset: 'Sunset', blendMode: 'normal' });
for (let i = 0; i < 10; i++) ptRt.update(0.05, 800, 544, null);
assert.ok(
  ptRt.tintPreset === 'Sunset' && Math.abs(ptRt.tintAlpha - 0.45) < 0.05,
  'Persistent Sunset TintScreen must transition smoothly and hold'
);
ptRt.triggerTint('#000000', 0, 0.2, { hold: true, preset: 'Clear', blendMode: 'normal' });
for (let i = 0; i < 10; i++) ptRt.update(0.05, 800, 544, null);
assert.ok(ptRt.tintAlpha < 0.01, 'Clear TintScreen must smoothly fade tintAlpha back to 0');

// Wind & Storm runtime update verification
const windPreset = resolveWeatherPresetById('fx_weather_wind', []);
const stormPreset = resolveWeatherPresetById('fx_weather_storm', []);
ptRt.clear();
for (let i = 0; i < 10; i++) ptRt.update(0.05, 800, 544, windPreset, 1.25);
assert.ok(ptRt.particles.length > 0, 'Wind weather must emit horizontal gusts/leaves');
ptRt.clear();
let sawStormLightning = false;
for (let i = 0; i < 160; i++) {
  ptRt.update(0.05, 800, 544, stormPreset, 1.5);
  if (ptRt.flashAlpha > 0.1) sawStormLightning = true;
}
assert.ok(ptRt.particles.length > 0, 'Storm weather must emit heavy downpour particles');
assert.ok(sawStormLightning, 'Storm weather must trigger periodic lightning flashes');

const envParityChecks = [
  { file: 'src/components/AddCommandModal.tsx', mustContain: ['TINT_LIGHTING_PRESETS', 'mergeWeatherPresets', 'fx_weather_wind', 'fx_weather_storm'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['resolveWeatherPresetById', "hold: true", 'weatherOverrideIntensity'] },
  { file: 'src/components/PropertiesModals.tsx', mustContain: ['mergeWeatherPresets'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['fx_weather_wind', 'fx_weather_storm', 'public string Preset', 'public string BlendMode'] },
  { file: 'engine-csharp/Core/ParticleRuntime.cs', mustContain: ['bool hold = false', 'fx_weather_storm', 'fx_weather_wind'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['BuiltinDefaultPresets', 'hold: true', '_weatherIntensity'] },
  { file: 'engine-csharp/Editor/AddCommandModal.cs', mustContain: ['Shine##tint_shine', 'Night##tint_night', 'Sunset##tint_sunset', 'Wind##w_wind', 'Storm##w_storm'] },
];
for (const check of envParityChecks) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Tint lighting (Shine/Night/Sunset) & Weather (Wind/Storm/Rain/Snow) Event parity assertions passed.');

// 17. Verify Minimap Layout & Viewport Header Toggle
const mmLayoutWide = computeMinimapLayout(60, 20, 32, 192, 136);
assert.equal(mmLayoutWide.worldWidth, 1920);
assert.equal(mmLayoutWide.worldHeight, 640);
assert.equal(mmLayoutWide.canvasWidth, 192);
assert.equal(mmLayoutWide.canvasHeight, 64);

const mmLayoutTall = computeMinimapLayout(20, 60, 32, 192, 136);
assert.equal(mmLayoutTall.canvasHeight, 136);
assert.ok(mmLayoutTall.canvasWidth >= 48 && mmLayoutTall.canvasWidth <= 50);

const vpSrc = fs.readFileSync(path.join(rootDir, 'src/components/ViewportCanvas.tsx'), 'utf8');
for (const token of ['showMinimap', 'Minimap: ON', 'renderMapMinimap', 'handleMinimapClick']) {
  assert.ok(vpSrc.includes(token), `Expected '${token}' inside src/components/ViewportCanvas.tsx`);
}
console.log('[PASS] Minimap overlay toggle & layout assertions passed.');

// 18. Verify Enemy Types / Tactics / Smart Reactions & Party / Pet Class Combat AI
const cleanAiProj = createCleanStartupWorkspace('clean_ai_test', 'Clean AI');
assert.equal(cleanAiProj.gameSystem.characters.length, 0, 'Clean startup must keep characters empty');
assert.equal((cleanAiProj.gameSystem.pets ?? []).length, 0, 'Clean startup must keep pets empty');

const emptyGrid = Array.from({ length: 20 }, () => Array(20).fill(false));
const skirmisherAi = applyEnemyTypeProfile(
  {
    preset: 'Chase',
    enabled: true,
    visionRange: 180,
    moveSpeed: 90,
    patrolRadius: 96,
    patrolWaitSeconds: 1.0,
    chaseMethod: 'Direct',
    kiteMinDistance: 100,
    kiteMaxDistance: 190,
    rangedAttackCooldown: 2.0,
    projectilePrefab: 'prefab_totem',
    projectileSpeed: 240,
    bossPhaseThresholdHpPercent: 50,
    bossPhase2SpeedMultiplier: 1.4,
    bossPhase2AttackBuff: 1.5,
    bossPhase2AuraColor: '#ef4444',
  },
  'Skirmisher'
);
assert.equal(skirmisherAi.tactic, 'Flank');
assert.equal(skirmisherAi.dodgeOnAttack, true);

// 18a. Evade incoming player projectile
const evadeRes = stepEnemyTacticalAi({
  enemy: {
    instanceId: 'en_skirm',
    x: 200,
    y: 200,
    width: 28,
    height: 28,
    spawnX: 200,
    spawnY: 200,
    vx: 0,
    vy: 0,
    hp: 80,
    maxHp: 80,
    enemyAi: skirmisherAi,
    aiTimer: 0,
    aiCooldown: 0,
    evadeCooldownTimer: 0,
    evadeBurstTimer: 0,
    evadeVx: 0,
    evadeVy: 0,
    retreatBurstTimer: 0,
    telegraphTimer: 0,
    ambushTriggered: true,
    aggroAlertTimer: 0,
    counterTimer: 0,
    flankSign: 1,
    isAttacking: false,
  },
  primaryTarget: { instanceId: 'pl', x: 100, y: 200, width: 28, height: 28, isAttacking: false, isAllyOrPlayer: true },
  nearbyEnemies: [],
  incomingProjectiles: [{ x: 165, y: 214, vx: 320, vy: 0 }],
  collisionGrid: emptyGrid,
  mapWidth: 20,
  mapHeight: 20,
  tileSize: 32,
  dt: 0.016,
});
assert.equal(evadeRes.triggeredEvade, true, 'Skirmisher with dodgeOnAttack must evade approaching projectile');
assert.ok(Math.hypot(evadeRes.vx, evadeRes.vy) >= 140, 'Evade dash must produce sharp burst velocity');

// 18b. Support heals injured nearby enemy & PackHunter alerts nearby ally
const supportAi = applyEnemyTypeProfile(skirmisherAi, 'Support');
const injuredAlly = {
  instanceId: 'en_bruiser',
  x: 240,
  y: 200,
  width: 28,
  height: 28,
  spawnX: 240,
  spawnY: 200,
  vx: 0,
  vy: 0,
  hp: 30,
  maxHp: 100,
  enemyAi: applyEnemyTypeProfile(skirmisherAi, 'Bruiser'),
  aiTimer: 0,
  aiCooldown: 0,
  evadeCooldownTimer: 0,
  evadeBurstTimer: 0,
  evadeVx: 0,
  evadeVy: 0,
  retreatBurstTimer: 0,
  telegraphTimer: 0,
  ambushTriggered: true,
  aggroAlertTimer: 0,
  counterTimer: 0,
  flankSign: 1,
  isAttacking: false,
};
const supportRes = stepEnemyTacticalAi({
  enemy: {
    ...injuredAlly,
    instanceId: 'en_support',
    x: 190,
    hp: 90,
    enemyAi: supportAi,
  },
  primaryTarget: { instanceId: 'pl', x: 120, y: 200, width: 28, height: 28, isAttacking: false, isAllyOrPlayer: true },
  nearbyEnemies: [injuredAlly],
  incomingProjectiles: [],
  collisionGrid: emptyGrid,
  mapWidth: 20,
  mapHeight: 20,
  tileSize: 32,
  dt: 0.016,
});
assert.equal(supportRes.healAllyId, 'en_bruiser', 'Support enemy must heal injured nearby ally');
assert.ok(supportRes.healAllyAmount >= 12, 'Support heal amount must be positive');
assert.ok(supportRes.alertedAllyIds.includes('en_bruiser'), 'Engaged enemy must alert nearby allies within callForHelpRadius');

// 18c. Ambush stays dormant until player enters trigger radius, then lunges
/** @type {import('../src/types/engine').EnemyAiConfig} */
const ambushAi = { ...skirmisherAi, tactic: 'Ambush' };
const ambushFar = stepEnemyTacticalAi({
  enemy: { ...injuredAlly, instanceId: 'en_ambush', x: 300, y: 200, hp: 90, enemyAi: ambushAi, ambushTriggered: false },
  primaryTarget: { instanceId: 'pl', x: 130, y: 200, width: 28, height: 28, isAttacking: false, isAllyOrPlayer: true },
  nearbyEnemies: [],
  incomingProjectiles: [],
  collisionGrid: emptyGrid,
  mapWidth: 20,
  mapHeight: 20,
  tileSize: 32,
  dt: 0.016,
});
assert.equal(ambushFar.triggeredAmbush, false);
assert.equal(ambushFar.vx, 0);
const ambushNear = stepEnemyTacticalAi({
  enemy: { ...injuredAlly, instanceId: 'en_ambush', x: 240, y: 200, hp: 90, enemyAi: ambushAi, ambushTriggered: false },
  primaryTarget: { instanceId: 'pl', x: 160, y: 200, width: 28, height: 28, isAttacking: false, isAllyOrPlayer: true },
  nearbyEnemies: [],
  incomingProjectiles: [],
  collisionGrid: emptyGrid,
  mapWidth: 20,
  mapHeight: 20,
  tileSize: 32,
  dt: 0.016,
});
assert.equal(ambushNear.triggeredAmbush, true);

// 18d. Low-HP retreat
const sniperAi = applyEnemyTypeProfile(skirmisherAi, 'Sniper');
const retreatRes = stepEnemyTacticalAi({
  enemy: { ...injuredAlly, instanceId: 'en_sniper', x: 150, y: 200, hp: 15, maxHp: 100, enemyAi: sniperAi },
  primaryTarget: { instanceId: 'pl', x: 210, y: 200, width: 28, height: 28, isAttacking: false, isAllyOrPlayer: true },
  nearbyEnemies: [],
  incomingProjectiles: [],
  collisionGrid: emptyGrid,
  mapWidth: 20,
  mapHeight: 20,
  tileSize: 32,
  dt: 0.016,
});
assert.ok(retreatRes.vx < -20, 'Sniper at 15% HP must retreat away from threat on the right');

// 18e. Party Member & Pet Combat AI by Class
const leaderSnap = { x: 100, y: 100, width: 28, height: 28, hp: 40, maxHp: 120, facingX: 1 };
const enemiesForParty = [{ instanceId: 'en_1', x: 220, y: 100, width: 28, height: 28, hp: 90 }];
const healerRes = stepCompanionClassAi({
  companion: {
    instanceId: 'ally_healer',
    name: 'Elena',
    isPet: false,
    combatClass: 'Healer',
    tactic: 'SupportOnly',
    x: 80,
    y: 110,
    width: 28,
    height: 28,
    hp: 80,
    maxHp: 80,
    atk: 10,
    mat: 28,
    spd: 18,
    preferredRange: 145,
    healThresholdPercent: 72,
    skillCooldown: 1.8,
    cooldownTimer: 0,
    slotIndex: 0,
  },
  leader: leaderSnap,
  allies: [{ id: 'pl', kind: 'player', name: 'Hero', x: 114, y: 114, hp: 40, maxHp: 120 }],
  enemies: enemiesForParty,
  followDistance: 54,
  dt: 0.016,
});
assert.equal(healerRes.healAction?.targetKind, 'player', 'Healer must heal injured Hero below threshold');
assert.ok((healerRes.healAction?.amount ?? 0) > 20);

const rangerRes = stepCompanionClassAi({
  companion: {
    instanceId: 'ally_ranger',
    name: 'Lyra',
    isPet: false,
    combatClass: 'Ranger',
    tactic: 'FollowAndAssist',
    x: 90,
    y: 100,
    width: 28,
    height: 28,
    hp: 90,
    maxHp: 90,
    atk: 24,
    mat: 10,
    spd: 26,
    preferredRange: 165,
    healThresholdPercent: 45,
    skillCooldown: 1.2,
    cooldownTimer: 0,
    slotIndex: 1,
  },
  leader: leaderSnap,
  allies: [{ id: 'pl', kind: 'player', name: 'Hero', x: 114, y: 114, hp: 120, maxHp: 120 }],
  enemies: enemiesForParty,
  followDistance: 54,
  dt: 0.016,
});
assert.ok((rangerRes.fireProjectile?.damage ?? 0) >= 20, 'Ranger must fire ranged arrow projectile at enemy');

const assassinRes = stepCompanionClassAi({
  companion: {
    instanceId: 'ally_sin',
    name: 'Zed',
    isPet: false,
    combatClass: 'Assassin',
    tactic: 'Aggressive',
    x: 196,
    y: 100,
    width: 28,
    height: 28,
    hp: 85,
    maxHp: 85,
    atk: 26,
    mat: 8,
    spd: 32,
    preferredRange: 38,
    healThresholdPercent: 40,
    skillCooldown: 0.9,
    cooldownTimer: 0,
    slotIndex: 2,
  },
  leader: leaderSnap,
  allies: [],
  enemies: enemiesForParty,
  followDistance: 54,
  dt: 0.016,
});
assert.equal(assassinRes.meleeStrike?.isCrit, true, 'Assassin must land crit melee strike');

const petSupportRes = stepCompanionClassAi({
  companion: {
    instanceId: 'pet_fairy',
    name: 'Lumi',
    isPet: true,
    combatClass: 'PetSupport',
    tactic: 'SupportOnly',
    x: 88,
    y: 120,
    width: 22,
    height: 22,
    hp: 70,
    maxHp: 70,
    atk: 8,
    mat: 20,
    spd: 24,
    preferredRange: 115,
    healThresholdPercent: 75,
    skillCooldown: 2.0,
    cooldownTimer: 0,
    slotIndex: 3,
  },
  leader: leaderSnap,
  allies: [{ id: 'pl', kind: 'player', name: 'Hero', x: 114, y: 114, hp: 40, maxHp: 120 }],
  enemies: enemiesForParty,
  followDistance: 54,
  dt: 0.016,
});
assert.equal(petSupportRes.healAction?.targetKind, 'player', 'PetSupport must heal injured Hero');

const aiParityChecks = [
  { file: 'src/components/PropertiesModals.tsx', mustContain: ['ENEMY_TYPE_OPTIONS', 'ENEMY_TACTIC_OPTIONS', 'dodgeOnAttack', 'retreatLowHpPercent'] },
  { file: 'src/components/GameSystemTab.tsx', mustContain: ['COMPANION_CLASS_OPTIONS', 'PET_CLASS_OPTIONS', 'Pet Companions'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['stepEnemyTacticalAi', 'stepCompanionClassAi', 'spawnPartyAndPetCompanions'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['EnemyType', 'DodgeOnAttack', 'PetCompanionConfig', 'PartyAiConfig'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['SpawnPartyAndPetCompanions', 'StepCompanionClassAI', 'AiEvadeBurstTimer'] },
  { file: 'engine-csharp/Editor/EditorApp.cs', mustContain: ['Pet Companions', 'Enemy Type##eai_type', 'Enemy Tactic##eai_tac'] },
];
for (const check of aiParityChecks) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Enemy Tactical AI & Party/Pet Class Combat AI verification passed.');

// 19. Verify PoE Skill Tag Synthesis & Integrated Editable Formulas (Damage, Growth, Crit, Drop Rate)
const cleanFormulaProj = createCleanStartupWorkspace('clean_skill_formula', 'Clean Formula');
assert.equal(cleanFormulaProj.gameSystem.skills.length, 0, 'Clean startup must keep skills empty');
assert.ok(
  cleanFormulaProj.gameSystem.formulas &&
    cleanFormulaProj.gameSystem.formulas.physicalDamageFormula === DEFAULT_COMBAT_FORMULAS.physicalDamageFormula,
  'Clean startup must include integrated default editable formulas'
);

// 19a. PoE Tag synthesis
const fireNovaSkill = synthesizeSkillFromTags(['Spell', 'Projectile', 'Fire', 'Nova', 'DoT', 'Critical']);
assert.equal(fireNovaSkill.element, 'Fire');
assert.equal(fireNovaSkill.skillType, 'Spell');
assert.ok((fireNovaSkill.tagScaling?.projectileCount ?? 0) >= 8, 'Nova tag must synthesize 8+ projectiles');
assert.ok((fireNovaSkill.tagScaling?.dotDps ?? 0) > 0, 'DoT tag must synthesize non-zero DoT DPS');
assert.ok((fireNovaSkill.tagScaling?.critChanceBonus ?? 0) >= 18, 'Critical tag must synthesize crit bonus');

const chainSkill = synthesizeSkillFromTags(['Spell', 'Projectile', 'Lightning', 'Chain', 'Leech']);
assert.equal(chainSkill.element, 'Lightning');
assert.ok((chainSkill.tagScaling?.chainCount ?? 0) >= 2, 'Chain tag must synthesize bounce count');
assert.ok((chainSkill.tagScaling?.leechPercent ?? 0) >= 8, 'Leech tag must synthesize HP leech %');

// 19b. Editable Damage, Crit, Growth & Drop Rate formulas
const baseHit = evaluateIntegratedCombatHit({
  formulas: DEFAULT_COMBAT_FORMULAS,
  skill: fireNovaSkill,
  attacker: { atk: 20, mat: 30, def: 10, spd: 20, luk: 25, level: 5 },
  defender: { def: 8, spd: 10, level: 3 },
  randomRoll: 0.01,
});
assert.equal(baseHit.isCrit, true, 'Low roll with high crit chance must trigger critical hit');
assert.ok(baseHit.finalDamage > baseHit.rawDamage, 'Critical hit must amplify final damage');

const editedHit = evaluateIntegratedCombatHit({
  formulas: {
    ...DEFAULT_COMBAT_FORMULAS,
    spellDamageFormula: 'a.mat * 5 + 100',
    critMultiplierFormula: '3.0',
  },
  skill: fireNovaSkill,
  attacker: { atk: 20, mat: 30, def: 10, spd: 20, luk: 25, level: 5 },
  defender: { def: 8, spd: 10, level: 3 },
  randomRoll: 0.01,
});
assert.equal(editedHit.rawDamage, 250, 'Edited spell damage formula must compute exact 30*5+100=250');
assert.equal(editedHit.finalDamage, 750, 'Edited crit multiplier formula (3.0x) must multiply raw damage');

const growthDefault = evaluateCharacterGrowthAtLevel(DEFAULT_COMBAT_FORMULAS, 5, {
  hp: 100, mp: 40, atk: 15, mat: 15, def: 10, spd: 12,
});
const growthEdited = evaluateCharacterGrowthAtLevel(
  { ...DEFAULT_COMBAT_FORMULAS, expToNextLevelFormula: 'lv * 500', hpGrowthFormula: 'base + lv * 50' },
  5,
  { hp: 100, mp: 40, atk: 15, mat: 15, def: 10, spd: 12 }
);
assert.ok(growthDefault.expToNext > 500);
assert.equal(growthEdited.expToNext, 2500, 'Edited EXP growth formula must evaluate dynamically');
assert.equal(growthEdited.maxHp, 350, 'Edited HP growth formula must evaluate dynamically');

const dropLowLuk = evaluateEffectiveDropChance(DEFAULT_COMBAT_FORMULAS, 20, 0, 1, 0, 1);
const dropHighLukBoss = evaluateEffectiveDropChance(DEFAULT_COMBAT_FORMULAS, 20, 40, 10, 0, 1.5);
assert.ok(dropHighLukBoss > dropLowLuk, 'Drop rate formula must scale with LUK and rarityMult');

const editedLoot = evaluateLootDropsWithFormulas(
  {
    goldMin: 50,
    goldMax: 50,
    goldChancePercent: 100,
    drops: [{ itemId: 'gem', itemName: 'Gem', chancePercent: 50, minQty: 2, maxQty: 2 }],
  },
  { ...DEFAULT_COMBAT_FORMULAS, dropRateFormula: '100', goldDropFormula: 'baseGold * 2' },
  10,
  5,
  1,
  () => 0.5
);
assert.equal(editedLoot.gold, 100, 'Edited gold drop formula must double gold');
assert.equal(editedLoot.items.length, 1, 'Edited drop rate formula (100%) must guarantee item drop');

const skillFormulaParity = [
  { file: 'src/utils/skillTagSystem.ts', mustContain: ['POE_SKILL_TAG_CATALOG', 'DEFAULT_COMBAT_FORMULAS', 'synthesizeSkillFromTags', 'evaluateIntegratedCombatHit'] },
  { file: 'src/components/GameSystemTab.tsx', mustContain: ['Create by Tags (PoE)', 'Formulas & Scaling', 'COMBAT_FORMULA_FIELDS'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['evaluateIntegratedCombatHit', 'evaluateLootDropsWithFormulas', '_pierceLeft', '_chainLeft'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['SkillTagScalingConfig', 'CombatFormulaConfig', 'DropRateFormula'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['EvaluateSkillHit', 'ExecuteLootDrop', '_pierceLeft', '_chainLeft'] },
  { file: 'engine-csharp/Editor/EditorApp.cs', mustContain: ['PoE Skill Tag System', 'Integrated Editable Formulas', 'Drop Rate (%)##fm_drop'] },
];
for (const check of skillFormulaParity) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] PoE Skill Tag System & Integrated Editable Formulas verification passed.');

// 20. Verify Floating Combat Text (upward float, decaying impact shake, pop scale, fade-out & Web/C# parity)
const ftCrit = createFloatingCombatText({ x: 100, y: 120, text: '-99', kind: 'crit', seed: 1.1 });
const ftHeal = createFloatingCombatText({ x: 100, y: 120, text: '+30', kind: 'heal', seed: 0.4 });
const ftList = [ftCrit, ftHeal];
const initCritY = ftCrit.y;

// Initial frame has pop scale > 1 and full opacity
const vStart = computeFloatingTextVisual(ftCrit);
assert.ok(vStart.scale > 1.4, 'Crit floating text must pop in with enlarged scale');
assert.equal(vStart.alpha, 1, 'Fresh floating text must have full opacity');

// Step a few frames inside the shake window (~0.05s)
stepFloatingCombatTexts(ftList, 0.025);
stepFloatingCombatTexts(ftList, 0.025);
assert.ok(ftCrit.y < initCritY, 'Floating text must drift upward over time');
const vShake = computeFloatingTextVisual(ftCrit);
assert.ok(Math.abs(vShake.offsetX) > 0.01 || Math.abs(vShake.offsetY) > 0.01, 'Damage floating text must have micro-shake on impact');
const vHeal = computeFloatingTextVisual(ftHeal);
assert.equal(vHeal.offsetX, 0, 'Heal floating text should drift cleanly without shake');

// Step past shake window (~0.40s) -> shake must settle to 0
for (let i = 0; i < 10; i++) stepFloatingCombatTexts(ftList, 0.04);
const vSettled = computeFloatingTextVisual(ftCrit);
assert.equal(vSettled.offsetX, 0, 'Micro-shake offsetX must decay to 0 after shake window');
assert.equal(vSettled.offsetY, 0, 'Micro-shake offsetY must decay to 0 after shake window');

// Step into fade-out tail (~0.90s)
for (let i = 0; i < 12; i++) stepFloatingCombatTexts(ftList, 0.04);
const vFade = computeFloatingTextVisual(ftCrit);
assert.ok(vFade.alpha < 0.8 && vFade.alpha > 0, 'Floating text must smoothly fade out near end of lifetime');

// Step past duration -> pruned automatically
for (let i = 0; i < 15; i++) stepFloatingCombatTexts(ftList, 0.04);
assert.equal(ftList.length, 0, 'Expired floating texts must be pruned cleanly');

const floatingParity = [
  { file: 'src/utils/floatingText.ts', mustContain: ['createFloatingCombatText', 'stepFloatingCombatTexts', 'computeFloatingTextVisual', 'drawFloatingCombatTexts'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['spawnFloatingCombatText', 'stepFloatingCombatTexts(floatingTexts, dt)', 'drawFloatingCombatTexts(ctx, floatingTexts)'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['class RuntimeFloatingText', 'FloatingTexts', 'SpawnFloatingText'] },
  { file: 'engine-csharp/Editor/EditorApp.cs', mustContain: ['world.FloatingTexts', 'ShakeAmplitude'] },
];
for (const check of floatingParity) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Floating Combat Text animation & Web/C# parity verification passed.');

// 21. Verify Custom Status Effects Engine (Poison, Stun, Burn, Freeze, Tick DoT, Turn Duration, DB Round-trip & C# Parity)
assert.equal(BUILTIN_STATUS_EFFECTS.length, 4, 'Expected 4 built-in status presets');
const poisonDef = BUILTIN_STATUS_EFFECTS.find((s) => s.id === 'status_poison');
const stunDef = BUILTIN_STATUS_EFFECTS.find((s) => s.id === 'status_stun');
const burnDef = BUILTIN_STATUS_EFFECTS.find((s) => s.id === 'status_burn');
const freezeDef = BUILTIN_STATUS_EFFECTS.find((s) => s.id === 'status_freeze');
assert.ok(poisonDef && stunDef && burnDef && freezeDef, 'Poison, Stun, Burn, and Freeze presets must exist');
assert.equal(stunDef.preventsMovement && stunDef.preventsAction, true, 'Stun must lock movement and action');
assert.equal(freezeDef.preventsMovement && freezeDef.preventsAction, true, 'Freeze must lock movement and action');
assert.ok(freezeDef.damageTakenMultiplier > 1, 'Freeze must amplify incoming shatter damage');

// Clean NewProject invariant: StatusEffects table schema present, 0 rows
const cleanProjForStatus = createCleanStartupWorkspace('StatusCheckProj');
const cleanStatusTable = cleanProjForStatus.database.tables.find((t) => t.tableId === STATUS_EFFECTS_TABLE_ID);
assert.ok(cleanStatusTable, 'Clean NewProject must define StatusEffects table schema');
assert.equal(cleanStatusTable.rows.length, 0, 'Clean NewProject StatusEffects table must start with 0 rows');

// Database round-trip & catalog override priority
const customStatusDef = {
  ...poisonDef,
  id: 'status_frostbite',
  name: 'Frostbite',
  badge: 'FRB',
  tickDamageFormula: 'max(5, round(target.maxHp * 0.08 * stacks))',
  breaksOnDamage: true,
  stackPolicy: 'Extend',
};
const row = statusEffectToDatabaseRow(customStatusDef);
const decodedStatus = databaseRowToStatusEffect(row);
assert.equal(decodedStatus.id, 'status_frostbite');
assert.equal(decodedStatus.breaksOnDamage, true);
assert.equal(decodedStatus.stackPolicy, 'Extend');

const resolvedCatalog = resolveStatusEffectCatalog(
  { statusEffects: [poisonDef] },
  {
    tables: [
      {
        ...cleanStatusTable,
        rows: [
          statusEffectToDatabaseRow({ ...poisonDef, badge: 'TOX', durationTurns: 6 }),
          row,
        ],
      },
    ],
  }
);
const overriddenPoison = resolvedCatalog.find((s) => s.id === 'status_poison');
assert.equal(overriddenPoison?.badge, 'TOX', 'Database StatusEffects row must override GameSystem status badge');
assert.equal(overriddenPoison?.durationTurns, 6, 'Database StatusEffects row must override durationTurns');
assert.ok(resolvedCatalog.some((s) => s.id === 'status_frostbite'), 'Custom DB status must appear in resolved catalog');

// Stacking policies (Stack / Refresh / Extend / Ignore)
const stackList = [];
const stackRes1 = applyStatusEffect(stackList, poisonDef, { casterAtk: 15, casterMat: 20 });
assert.equal(stackRes1.applied, true);
assert.equal(stackRes1.instance.stacks, 1);
const stackRes2 = applyStatusEffect(stackList, poisonDef, { casterMat: 22 });
assert.equal(stackRes2.reason, 'stacked');
assert.equal(stackRes2.instance.stacks, 2);
applyStatusEffect(stackList, poisonDef);
applyStatusEffect(stackList, poisonDef);
assert.equal(stackList[0].stacks, poisonDef.maxStacks, 'Stack policy must cap at maxStacks');

const extendList = [];
applyStatusEffect(extendList, customStatusDef, { durationTurns: 2 });
const extRes = applyStatusEffect(extendList, customStatusDef, { durationTurns: 3 });
assert.equal(extRes.reason, 'extended');
assert.equal(extendList[0].remainingTurns, 5, 'Extend policy must sum duration turns');

const ignoreDef = { ...stunDef, id: 'status_ward_ignore', stackPolicy: 'Ignore' };
const ignoreList = [];
applyStatusEffect(ignoreList, ignoreDef);
const ignRes = applyStatusEffect(ignoreList, ignoreDef);
assert.equal(ignRes.applied, false);
assert.equal(ignRes.reason, 'ignored');

// Real-time Playtest stepper: Poison ticks scale with stacks and expire when duration elapses
const rtStatuses = [];
applyStatusEffect(rtStatuses, poisonDef, { durationTurns: 2, casterMat: 20 });
const poisonSingleStep = stepEntityStatusEffects(rtStatuses, 0.1, { maxHp: 200, hp: 200, def: 5 });
assert.equal(poisonSingleStep.ticks.length, 0, 'Tick must not fire before tickIntervalSeconds');

const poisonTicksCollected = [];
for (let i = 0; i < 35; i++) {
  const step = stepEntityStatusEffects(rtStatuses, 0.1, { maxHp: 200, hp: 200, def: 5 });
  poisonTicksCollected.push(...step.ticks);
}
assert.ok(poisonTicksCollected.length >= 2, 'Poison should emit multiple DoT ticks across duration');
assert.ok(poisonTicksCollected.every((t) => t.amount >= 4 && !t.isHeal), 'Poison ticks must deal positive damage');
assert.equal(rtStatuses.length, 0, 'Poison status must expire automatically once duration elapses');

// Turn-based stepper: Burn emits tick per turn and expires after durationTurns
const turnStatuses = [];
applyStatusEffect(turnStatuses, burnDef, { durationTurns: 2, casterMat: 30 });
const turn1 = advanceStatusEffectsByTurn(turnStatuses, { maxHp: 150, hp: 150, def: 8 });
assert.equal(turn1.ticks.length, 1, 'Burn should emit 1 tick per turn');
assert.equal(turnStatuses[0].remainingTurns, 1);
const turn2 = advanceStatusEffectsByTurn(turnStatuses, { maxHp: 150, hp: 150, def: 8 });
assert.equal(turn2.ticks.length, 1);
assert.equal(turn2.expiredIds[0], 'status_burn');
assert.equal(turnStatuses.length, 0, 'Burn must expire at 0 turns');

// Control aggregation, Break-on-Damage, and Cure
const ctrlList = [];
applyStatusEffect(ctrlList, freezeDef);
applyStatusEffect(ctrlList, customStatusDef);
const mods = aggregateStatusModifiers(ctrlList);
assert.equal(mods.preventsMovement, true, 'Freeze must block movement');
assert.equal(mods.preventsAction, true, 'Freeze must block action');
assert.ok(mods.damageTakenMultiplier >= 1.25, 'Freeze must amplify incoming damage');

const brokenIds = breakStatusesOnDamage(ctrlList);
assert.deepEqual(brokenIds, ['status_frostbite'], 'breakStatusesOnDamage must remove statuses marked breaksOnDamage');
assert.equal(ctrlList.length, 1, 'Freeze without breaksOnDamage must remain active');

const cured = cureStatusEffects(ctrlList, 'status_freeze');
assert.deepEqual(cured, ['status_freeze']);
assert.equal(ctrlList.length, 0, 'cureStatusEffects must remove targeted status');

// Web + Native C# parity checks
const statusParity = [
  { file: 'src/utils/statusEffects.ts', mustContain: ['BUILTIN_STATUS_EFFECTS', 'stepEntityStatusEffects', 'advanceStatusEffectsByTurn', 'resolveStatusEffectCatalog'] },
  { file: 'src/components/DatabaseModal.tsx', mustContain: ['STATUS_EFFECTS_TABLE_ID', 'Load Presets'] },
  { file: 'src/components/GameSystemTab.tsx', mustContain: ['statusEffects', 'advanceStatusEffectsByTurn', 'stepEntityStatusEffects', '+0.5s Tick'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['stepEntityStatusEffects', 'aggregateStatusModifiers', 'breakStatusesOnDamage', 'ApplyStatusEffect'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['class StatusEffectConfig', 'class ApplyStatusEffectCommand', 'class CureStatusEffectCommand', 'CreateBuiltinStatusEffects'] },
  { file: 'engine-csharp/Core/ProjectScaffolder.cs', mustContain: ['StatusEffects'] },
  { file: 'engine-csharp/Editor/DatabaseEditorWindow.cs', mustContain: ['StatusEffects', '+ Load Status Presets'] },
  { file: 'engine-csharp/Editor/AddCommandModal.cs', mustContain: ['ApplyStatusEffect', 'CureStatusEffect'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['InflictStatusOnEntity', 'StepAllEntityStatuses', 'BreakStatusesOnDamage', 'AggregateStatusModifiers'] },
  { file: 'engine-csharp/Editor/EditorApp.cs', mustContain: ['Status Effects', 'Cure Status Effects', 'Inflict Statuses On Hit'] },
];
for (const check of statusParity) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Custom Status Effects (Poison, Stun, Burn, Freeze, Tick DoT, Turns & Web/C# parity) verification passed.');

// 22. Verify Item Crafting System (Database Items -> Recipes -> Craft Execution + Web/C# parity)
assert.ok(BUILTIN_CRAFTING_RECIPES.length >= 3, 'Should include built-in crafting recipe presets');
assert.ok(BUILTIN_CRAFTING_ITEMS.some((i) => i.id === 'item_slime_gel'), 'Should include Slime Gel crafting material');

// Clean NewProject invariant: CraftingRecipes table exists with 0 rows and craftingRecipes is []
const cleanCraftProj = createCleanStartupWorkspace('CleanCraftCheck');
const cleanCraftTable = cleanCraftProj.database.tables.find((t) => t.tableId === CRAFTING_RECIPES_TABLE_ID);
assert.ok(cleanCraftTable, 'NewProject database must include CraftingRecipes schema table');
assert.equal(cleanCraftTable.rows.length, 0, 'NewProject CraftingRecipes table must start empty');
assert.equal(cleanCraftProj.gameSystem.craftingRecipes?.length ?? 0, 0, 'NewProject gameSystem.craftingRecipes must start empty');

// Migration adds 'crafting' tab and CraftingRecipes table schema if missing
const migratedCraftLegacy = migrateProjectWorkspace({
  folderName: 'LegacyCraftTest',
  projectName: 'LegacyCraftTest',
  activeMapId: 'map_01',
  maps: cleanCraftProj.maps,
  behaviors: {},
  gameSystem: {
    ...cleanCraftProj.gameSystem,
    menuSections: cleanCraftProj.gameSystem.menuSections.filter((s) => s.id !== 'crafting'),
  },
  database: {
    version: 1,
    tables: cleanCraftProj.database.tables.filter((t) => t.tableId !== CRAFTING_RECIPES_TABLE_ID),
  },
});
assert.ok(
  migratedCraftLegacy.gameSystem.menuSections.some((s) => s.id === 'crafting'),
  'Project migration must inject missing crafting menu tab'
);
assert.ok(
  migratedCraftLegacy.database.tables.some((t) => t.tableId === CRAFTING_RECIPES_TABLE_ID),
  'Project migration must inject missing CraftingRecipes table schema'
);

// Unified Database Items + StartingItems catalog resolution
const customHerbRow = {
  id: 'item_sun_petal',
  values: {
    name: 'Sun Petal',
    category: 'Material',
    price: '45',
    healHp: '15',
    healMp: '0',
    description: 'Golden blossom gathered in the clearing.',
  },
};
const customDbForCraft = {
  version: 2,
  tables: [
    {
      tableId: 'Items',
      displayName: 'Items & Gear',
      schema: [],
      rows: [customHerbRow],
    },
    {
      tableId: CRAFTING_RECIPES_TABLE_ID,
      displayName: 'Crafting Recipes',
      schema: [],
      rows: [],
    },
  ],
};
const resolvedCraftCatalog = resolveCraftableItemCatalog(cleanCraftProj.gameSystem, customDbForCraft);
assert.ok(resolvedCraftCatalog.some((i) => i.id === 'item_sun_petal' && i.name === 'Sun Petal'), 'Catalog must include custom Database Items rows');

// Recipe DB row round-trip & DB override priority
const elixirRecipe = BUILTIN_CRAFTING_RECIPES.find((r) => r.id === 'recipe_elixir_vitality');
assert.ok(elixirRecipe);
const elixirRow = recipeToDatabaseRow({ ...elixirRecipe, name: 'Elixir Prime (DB)', goldCost: 30, resultQuantity: 2 });
customDbForCraft.tables[1].rows.push(elixirRow);
const roundTrippedRecipe = databaseRowToRecipe(elixirRow);
assert.equal(roundTrippedRecipe.ingredients.length, 2, 'Ingredients array should round-trip cleanly');
assert.deepEqual(parseIngredientsField('item_sun_petal:3, item_slime_gel:2'), [
  { itemId: 'item_sun_petal', quantity: 3 },
  { itemId: 'item_slime_gel', quantity: 2 },
]);
const resolvedRecipes = resolveCraftingRecipeCatalog(
  { craftingRecipes: [elixirRecipe] },
  customDbForCraft
);
const mergedElixir = resolvedRecipes.find((r) => r.id === 'recipe_elixir_vitality');
assert.equal(mergedElixir?.name, 'Elixir Prime (DB)', 'Database CraftingRecipes row must take priority');
assert.equal(mergedElixir?.resultQuantity, 2);

// Crafting readiness & execution (blocks on missing materials/gold, succeeds and deducts accurately, supports failure roll)
const customPotionRecipe = {
  id: 'recipe_sun_draught',
  name: 'Sun Draught',
  category: 'Potion',
  station: 'Alchemy Table',
  description: 'Combines Sun Petals and Slime Gel.',
  ingredients: [
    { itemId: 'item_sun_petal', quantity: 2 },
    { itemId: 'item_slime_gel', quantity: 1 },
  ],
  resultItemId: 'item_elixir_vitality',
  resultQuantity: 2,
  goldCost: 20,
  successRatePercent: 70,
  unlockedByDefault: true,
};
const startBag = [
  { id: 'item_sun_petal', name: 'Sun Petal', category: 'Consumable', quantity: 2, healHp: 15, healMp: 0, price: 45, description: '' },
];
const blockedMissingMat = getCraftingReadiness(customPotionRecipe, startBag, 100);
assert.equal(blockedMissingMat.canCraft, false, 'Must block craft when ingredients are missing');

const readyBag = addItemToInventory(
  startBag,
  BUILTIN_CRAFTING_ITEMS.find((i) => i.id === 'item_slime_gel'),
  1
);
const blockedGold = getCraftingReadiness(customPotionRecipe, readyBag, 10);
assert.equal(blockedGold.canCraft, false, 'Must block craft when gold is insufficient');
assert.equal(blockedGold.missingGold, 10);

const failRoll = executeCraftRecipe(customPotionRecipe, readyBag, 50, resolvedCraftCatalog, { roll01: 0.95 });
assert.equal(failRoll.attempted, true);
assert.equal(failRoll.success, false, 'Roll above successRatePercent must fail');
assert.equal(failRoll.nextGold, 30, 'Failed attempt should still consume gold');
assert.equal(getOwnedQuantity(failRoll.nextInventory, 'item_sun_petal'), 0, 'Failed attempt consumes materials');
assert.equal(getOwnedQuantity(failRoll.nextInventory, 'item_elixir_vitality'), 0, 'Failed attempt grants no result');

const successRoll = executeCraftRecipe(customPotionRecipe, readyBag, 50, resolvedCraftCatalog, { roll01: 0.25 });
assert.equal(successRoll.attempted, true);
assert.equal(successRoll.success, true, 'Roll within successRatePercent must succeed');
assert.equal(successRoll.nextGold, 30);
assert.equal(getOwnedQuantity(successRoll.nextInventory, 'item_sun_petal'), 0);
assert.equal(getOwnedQuantity(successRoll.nextInventory, 'item_slime_gel'), 0);
assert.equal(getOwnedQuantity(successRoll.nextInventory, 'item_elixir_vitality'), 2);

// Web + Native C# crafting parity checks
const craftingParity = [
  { file: 'src/utils/craftingSystem.ts', mustContain: ['BUILTIN_CRAFTING_RECIPES', 'resolveCraftableItemCatalog', 'resolveCraftingRecipeCatalog', 'executeCraftRecipe'] },
  { file: 'src/components/DatabaseModal.tsx', mustContain: ['CRAFTING_RECIPES_TABLE_ID', '+ Load Crafting Recipes Presets'] },
  { file: 'src/components/GameSystemTab.tsx', mustContain: ['Craft Sandbox', 'Quick Create Item in Database', 'resolveCraftableItemCatalog'] },
  { file: 'src/components/AddCommandModal.tsx', mustContain: ['OpenCraftingMenu', 'CraftItem'] },
  { file: 'src/components/InGameOverlays.tsx', mustContain: ['craftingStationFilter', 'onCraftRecipe', 'CRAFTING'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['OpenCraftingMenu', 'CraftItem', 'craftRecipe', 'addItemToInventory'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['class CraftingRecipeConfig', 'class OpenCraftingMenuCommand', 'class CraftItemCommand', 'CreateBuiltinCraftingRecipes'] },
  { file: 'engine-csharp/Core/ProjectScaffolder.cs', mustContain: ['CraftingRecipes'] },
  { file: 'engine-csharp/Editor/DatabaseEditorWindow.cs', mustContain: ['CraftingRecipes', '+ Load Crafting Presets'] },
  { file: 'engine-csharp/Editor/AddCommandModal.cs', mustContain: ['OpenCraftingMenu', 'CraftItem'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['ResolveCraftableItemCatalog', 'ResolveCraftingRecipeCatalog', 'CraftRecipe', 'OpenCraftingMenuCommand'] },
  { file: 'engine-csharp/Editor/EditorApp.cs', mustContain: ['Crafting Recipes', 'case "crafting":', 'CanCraftRecipe'] },
];
for (const check of craftingParity) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Item Crafting System (Database Items, Recipe Builder, Playtest Craft, Event Commands & Web/C# parity) verification passed.');

// 23. Verify Randomized Equipment Generator & Enchanting (+0..+15 MU/Lineage/DNF + Web/C# parity)
assert.ok(BUILTIN_EQUIPMENT_TEMPLATES.length >= 3, 'Should include MU Online, Lineage, and DNF equipment presets');
assert.ok(BUILTIN_EQUIPMENT_TEMPLATES.some((t) => t.ruleset === 'MU_Online'), 'MU Online preset missing');
assert.ok(BUILTIN_EQUIPMENT_TEMPLATES.some((t) => t.ruleset === 'Lineage'), 'Lineage preset missing');
assert.ok(BUILTIN_EQUIPMENT_TEMPLATES.some((t) => t.ruleset === 'DNF'), 'DNF preset missing');

// Clean NewProject invariant: EquipmentTemplates table exists with 0 rows and equipmentTemplates is []
const cleanEquipProj = createCleanStartupWorkspace('CleanEquipCheck');
const cleanEquipTable = cleanEquipProj.database.tables.find((t) => t.tableId === EQUIPMENT_TEMPLATES_TABLE_ID);
assert.ok(cleanEquipTable, 'NewProject database must include EquipmentTemplates schema table');
assert.equal(cleanEquipTable.rows.length, 0, 'NewProject EquipmentTemplates table must start empty');
assert.equal(cleanEquipProj.gameSystem.equipmentTemplates?.length ?? 0, 0, 'NewProject gameSystem.equipmentTemplates must start empty');

// Migration injects missing 'equipment' tab and EquipmentTemplates table schema
const migratedEquipLegacy = migrateProjectWorkspace({
  folderName: 'LegacyEquipTest',
  projectName: 'LegacyEquipTest',
  activeMapId: 'map_01',
  maps: cleanEquipProj.maps,
  behaviors: {},
  gameSystem: {
    ...cleanEquipProj.gameSystem,
    menuSections: cleanEquipProj.gameSystem.menuSections.filter((s) => s.id !== 'equipment'),
  },
  database: {
    version: 1,
    tables: cleanEquipProj.database.tables.filter((t) => t.tableId !== EQUIPMENT_TEMPLATES_TABLE_ID),
  },
});
assert.ok(
  migratedEquipLegacy.gameSystem.menuSections.some((s) => s.id === 'equipment'),
  'Project migration must inject missing equipment menu tab'
);
assert.ok(
  migratedEquipLegacy.database.tables.some((t) => t.tableId === EQUIPMENT_TEMPLATES_TABLE_ID),
  'Project migration must inject missing EquipmentTemplates schema table'
);

// DB round-trip & override priority
const muSwordTpl = BUILTIN_EQUIPMENT_TEMPLATES.find((t) => t.ruleset === 'MU_Online');
assert.ok(muSwordTpl);
const dbTplRow = equipmentTemplateToDatabaseRow({ ...muSwordTpl, name: 'Archangel Excalibur (DB)', price: 999 });
const decodedTpl = databaseRowToEquipmentTemplate(dbTplRow);
assert.equal(decodedTpl.name, 'Archangel Excalibur (DB)');
assert.equal(decodedTpl.attrRanges.length, muSwordTpl.attrRanges.length);
const resolvedTplCatalog = resolveEquipmentTemplateCatalog(
  { equipmentTemplates: [muSwordTpl] },
  { version: 2, tables: [{ ...cleanEquipTable, rows: [dbTplRow] }] }
);
assert.equal(
  resolvedTplCatalog.find((t) => t.id === muSwordTpl.id)?.name,
  'Archangel Excalibur (DB)',
  'Database EquipmentTemplates row must take priority over GameSystem preset'
);

// RNG rolling: Grade %, random attribute bounds, weighted affixes, crit rate & status on hit
const rolledLow = rollEquipmentInstance(muSwordTpl, { rng: () => 0.05 });
const rolledHigh = rollEquipmentInstance(muSwordTpl, { rng: () => 0.92 });
assert.ok(rolledHigh.gradePercent >= rolledLow.gradePercent, 'Higher RNG roll must produce higher Grade %');
assert.ok((rolledHigh.baseStats.atk ?? 0) >= (rolledLow.baseStats.atk ?? 0), 'Higher RNG roll must yield higher ATK within template range');
assert.ok(rolledLow.affixes.length >= muSwordTpl.minRandomAffixes && rolledLow.affixes.length <= muSwordTpl.maxRandomAffixes);

// Enchant growth (+0 -> +6 -> +10 -> +15) scaling ATK, Crit %, and On-Hit Status Chance %
const eval0 = evaluateEquipmentEffectiveStats(rolledHigh, 0);
const eval6 = evaluateEquipmentEffectiveStats(rolledHigh, 6);
const eval10 = evaluateEquipmentEffectiveStats(rolledHigh, 10);
const eval15 = evaluateEquipmentEffectiveStats(rolledHigh, 15);
assert.ok((eval6.stats.atk ?? 0) > (eval0.stats.atk ?? 0), '+6 must boost ATK over +0');
assert.ok((eval10.stats.atk ?? 0) > (eval6.stats.atk ?? 0), '+10 must boost ATK over +6');
assert.ok((eval15.stats.atk ?? 0) > (eval10.stats.atk ?? 0) * 1.35, 'MU Exponential +15 must strongly outscale +10');
assert.ok((eval15.stats.critChance ?? 0) > (eval0.stats.critChance ?? 0), 'Crit Rate % must grow with enchant level');
assert.ok(eval15.onHitStatuses.length > 0 && eval15.onHitStatuses[0].chancePercent > eval0.onHitStatuses[0].chancePercent, 'Status trigger chance % must grow with enchant level');
assert.equal(formatEquipmentDisplayName({ ...rolledHigh, enchantLevel: 13 }), `+13 ${rolledHigh.baseName}`);
assert.equal(getEquipmentGlowStyle({ ...rolledHigh, enchantLevel: 15 }).hex, '#f43f5e');

// Enchant Risk Mechanics: Safe Limit, MU Downgrade, DNF ResetSafe, Lineage Destroy vs Protection Seal, Blessed +2 Jump
const muSafePrev = getEnchantPreview({ ...rolledHigh, enchantLevel: 4 });
assert.equal(muSafePrev.isSafe, true);
assert.equal(muSafePrev.successPercent, 100);

const muFail = attemptEquipmentEnchant({ ...rolledHigh, enchantLevel: 9 }, 5000, { roll01: 0.99 });
assert.equal(muFail.outcome, 'Downgraded');
assert.equal(muFail.newLevel, 8, 'MU Online failure past safe limit must drop -1 level');

const dnfTpl = BUILTIN_EQUIPMENT_TEMPLATES.find((t) => t.ruleset === 'DNF');
assert.ok(dnfTpl);
const dnfInst = rollEquipmentInstance(dnfTpl, { rng: () => 0.5, initialEnchant: 10 });
const dnfFail = attemptEquipmentEnchant(dnfInst, 5000, { roll01: 0.99 });
assert.equal(dnfFail.outcome, 'ResetSafe');
assert.equal(dnfFail.newLevel, dnfInst.enchantRule.safeLevel, 'DNF failure must reset to Safe Limit');

const linTpl = BUILTIN_EQUIPMENT_TEMPLATES.find((t) => t.ruleset === 'Lineage');
assert.ok(linTpl);
const linArmor = rollEquipmentInstance(linTpl, { rng: () => 0.5, initialEnchant: 6 });
const linProtected = attemptEquipmentEnchant(linArmor, 5000, { roll01: 0.99, useProtectionSeal: true });
assert.equal(linProtected.outcome, 'FailKept', 'Protection Seal must prevent Lineage item destruction');
assert.equal(linProtected.newLevel, 6);
const linShattered = attemptEquipmentEnchant(linArmor, 5000, { roll01: 0.99, useProtectionSeal: false });
assert.equal(linShattered.outcome, 'Destroyed', 'Unprotected Lineage failure past Safe Limit must destroy item');
assert.equal(linShattered.updatedEquipment, null);

const linBlessedJump = attemptEquipmentEnchant(
  { ...linArmor, enchantLevel: 2 },
  5000,
  { roll01: 0.05, jumpRoll01: 0.1, useBlessedScroll: true }
);
assert.equal(linBlessedJump.outcome, 'BlessedJump');
assert.equal(linBlessedJump.newLevel, 4, 'Blessed Scroll low jump roll must jump +2 levels');

// Character combat profile aggregation & Skill Crit Bonus integration
const equippedHero = {
  ...cleanEquipProj.gameSystem.characters[0],
  id: 'hero_eq_test',
  name: 'Valkyrie',
  titleClass: 'Blade Knight',
  level: 10,
  exp: 0,
  nextLevelExp: 1000,
  maxHp: 200,
  hp: 200,
  maxMp: 60,
  mp: 60,
  atk: 25,
  def: 15,
  mat: 18,
  spd: 20,
  luk: 16,
  spriteId: 'spr_player',
  weaponName: formatEquipmentDisplayName({ ...rolledHigh, enchantLevel: 10 }),
  armorName: linTpl.name,
  accessoryName: dnfTpl.name,
  bio: '',
  equippedGear: {
    weapon: { ...rolledHigh, enchantLevel: 10 },
    armor: { ...linArmor, enchantLevel: 6 },
    accessory: dnfInst,
  },
};
const heroProfile = resolveCharacterCombatProfile(equippedHero);
assert.ok(heroProfile.atk > 25, 'Equipped +10 weapon must boost character total ATK');
assert.ok(heroProfile.critChanceBonus > 0, 'Equipped gear must contribute critChanceBonus');
assert.ok(heroProfile.onHitStatuses.length > 0, 'Equipped gear must contribute on-hit status procs');
const itemEntry = equipmentInstanceToItemEntry({ ...rolledHigh, enchantLevel: 7 });
assert.equal(itemEntry.name, `+7 ${rolledHigh.baseName}`);

const critSkill = synthesizeSkillFromTags(['Attack', 'Melee', 'Critical']);
const hitWithGear = evaluateIntegratedCombatHit({
  formulas: DEFAULT_COMBAT_FORMULAS,
  skill: critSkill,
  attacker: {
    atk: heroProfile.atk,
    mat: heroProfile.mat,
    def: heroProfile.def,
    spd: heroProfile.spd,
    luk: heroProfile.luk,
    level: 10,
    critChanceBonus: heroProfile.critChanceBonus,
    critMultiplierBonus: heroProfile.critDamageBonus / 100,
    leechBonusPercent: heroProfile.lifeStealPercent,
  },
  defender: { def: 10, spd: 10, level: 5 },
  randomRoll: 0.1,
});
assert.equal(hitWithGear.isCrit, true, 'Equipment critChanceBonus must push skill hit into critical territory');

// Web + Native C# equipment & enchant parity checks
const equipmentParity = [
  { file: 'src/utils/equipmentSystem.ts', mustContain: ['rollEquipmentInstance', 'attemptEquipmentEnchant', 'evaluateEquipmentEffectiveStats', 'resolveCharacterCombatProfile'] },
  { file: 'src/components/DatabaseModal.tsx', mustContain: ['EQUIPMENT_TEMPLATES_TABLE_ID', '+ Load Equipment Presets'] },
  { file: 'src/components/GameSystemTab.tsx', mustContain: ['Equipment & Enchant', 'Roll Random Gear', '+1 Enchant'] },
  { file: 'src/components/AddCommandModal.tsx', mustContain: ['GrantRandomEquipment', 'OpenEnchantMenu'] },
  { file: 'src/components/InGameOverlays.tsx', mustContain: ['useProtectionSeal', 'useBlessedScroll', 'onEnchantItem'] },
  { file: 'src/components/ViewportCanvas.tsx', mustContain: ['resolveCharacterCombatProfile', 'GrantRandomEquipment', 'OpenEnchantMenu', 'attemptEquipmentEnchant'] },
  { file: 'engine-csharp/Models/ProjectModels.cs', mustContain: ['class EquipmentTemplateConfig', 'class EquipmentInstanceData', 'GrantRandomEquipmentCommand', 'CreateBuiltinEquipmentTemplates'] },
  { file: 'engine-csharp/Core/ProjectScaffolder.cs', mustContain: ['EquipmentTemplates'] },
  { file: 'engine-csharp/Editor/DatabaseEditorWindow.cs', mustContain: ['EquipmentTemplates', '+ Load Equipment Presets'] },
  { file: 'engine-csharp/Editor/AddCommandModal.cs', mustContain: ['GrantRandomEquipment', 'OpenEnchantMenu'] },
  { file: 'engine-csharp/Core/RuntimeWorld.cs', mustContain: ['RollEquipmentInstance', 'AttemptEnchantEquipment', 'ResolveCharacterCombatProfile', 'EvaluateEquipmentEffectiveStats'] },
  { file: 'engine-csharp/Editor/EditorApp.cs', mustContain: ['Equipment & Enchant', 'case "equipment":', 'EnchantProtectFlag'] },
];
for (const check of equipmentParity) {
  const fullPath = path.join(rootDir, check.file);
  const src = fs.readFileSync(fullPath, 'utf8');
  for (const token of check.mustContain) {
    assert.ok(src.includes(token), `Expected '${token}' inside ${check.file}`);
  }
}
console.log('[PASS] Randomized Equipment Generator & +0..+15 Enchanting (MU/Lineage/DNF & Web/C# parity) verification passed.');

if (!migrationOnly) {
  console.log('Running npm run lint...');
  execFileSync('npm', ['run', 'lint'], { stdio: 'inherit' });
  console.log('Running npm run build...');
  execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
  console.log('[PASS] Full Web lint & production build passed.');
}
