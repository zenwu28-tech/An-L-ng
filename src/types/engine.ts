export type EditorMode = 'map' | 'event' | 'physics';
export type PaintTool = 'brush' | 'fill' | 'eraser';
export type WorkspaceTab =
  | 'viewport'
  | 'database'
  | 'game_system'
  | 'particles'
  | 'resources'
  | 'system_ui'
  | 'hud'
  | 'physics_system'
  | 'tileset'
  | 'term_type'
  | 'sprite2d'
  | 'settings_debug'
  | 'settings_import'
  | 'settings_export';

export type TileLayerRenderPass = 'Ground' | 'YSort' | 'Overhead';

export interface TileLayerData {
  id: string;
  name: string;
  type: 'TileLayer';
  visible: boolean;
  hasCollision: boolean;
  autoTileEnabled: boolean;
  renderPass?: TileLayerRenderPass;
  ySortOffset?: number;
  tiles: number[]; // -1 = empty
}

export type GameplayPhysicsMode =
  | 'TopDown2D'
  | 'SidePlatformer2D'
  | 'BeltScroller25D'
  | 'ArenaFighter2D';

export type GameplayGenreKitId =
  | 'Custom'
  | 'ActionRPG_Zelda'
  | 'Platformer_Castlevania'
  | 'RunAndGun_Contra'
  | 'BeatEmUp_OpenBOR'
  | 'Fighter_MUGEN';

export interface PhysicsBodyConfig {
  colliderType: 'AABB' | 'Circle';
  width: number;
  height: number;
  radius: number;
  offsetX: number;
  offsetY: number;
  gravityScale: number;
  isSolid: boolean;
  isStatic: boolean;
  jumpSpeed?: number;
  coyoteTime?: number;
  jumpBuffer?: number;
  maxAirJumps?: number;
  oneWayDropThrough?: boolean;
  zLaneThickness?: number;
  groundShadow?: boolean;
  pushboxWidth?: number;
  pushboxHeight?: number;
  pushable?: boolean;
  allowFlipFacing?: boolean;
  canGuardBack?: boolean;
}

export interface PointLightConfig {
  enabled: boolean;
  color: string;
  radius: number;
  intensity: number; // 0.1..1.5
  flickerSpeed: number;
  flickerAmount: number; // 0..0.5
  offsetX: number;
  offsetY: number;
}

export type EnemyAiPreset = 'None' | 'Patrol' | 'Chase' | 'RangedKite' | 'BossPhase';

export type EnemyTypeRole =
  | 'Bruiser'
  | 'Skirmisher'
  | 'Sniper'
  | 'Caster'
  | 'Tank'
  | 'Support'
  | 'Boss';

export type EnemyTacticStyle =
  | 'Aggressive'
  | 'Flank'
  | 'Guard'
  | 'HitAndRun'
  | 'Ambush'
  | 'PackHunter'
  | 'ProtectAllies';

export interface EnemyWaypoint {
  x: number;
  y: number;
}

export interface EnemyAiConfig {
  preset: EnemyAiPreset;
  enabled: boolean;
  enemyType?: EnemyTypeRole;
  tactic?: EnemyTacticStyle;
  visionRange: number; // default 160
  moveSpeed: number; // default 80
  patrolRadius: number; // default 96
  patrolWaitSeconds: number; // default 1.2
  waypoints?: EnemyWaypoint[];
  chaseMethod: 'Direct' | 'AStar';
  kiteMinDistance: number; // default 100
  kiteMaxDistance: number; // default 190
  rangedAttackCooldown: number; // default 2.0
  projectilePrefab: string; // default 'prefab_totem'
  projectileSpeed: number; // default 260
  bossPhaseThresholdHpPercent: number; // default 50
  bossPhase2SpeedMultiplier: number; // default 1.4
  bossPhase2AttackBuff: number; // default 1.5
  bossPhase2AuraColor: string; // default '#ef4444'
  attackClipId?: string;
  phase2ClipId?: string;
  meleeRangePx?: number;
  meleeCooldown?: number;
  dodgeOnAttack?: boolean;
  evadeCooldown?: number;
  retreatLowHpPercent?: number;
  callForHelpRadius?: number;
  counterOnHit?: boolean;
  telegraphSeconds?: number;
  onHitStatusEffects?: SkillStatusApplication[];
}

export interface LootDropEntry {
  itemId: string;
  itemName: string;
  chancePercent: number; // 1..100
  minQty: number;
  maxQty: number;
}

export interface LootDropTable {
  goldMin: number;
  goldMax: number;
  goldChancePercent: number; // 0..100
  drops: LootDropEntry[];
}

export type DialogueGraphNodeType =
  | 'Dialogue'
  | 'Choice'
  | 'Condition'
  | 'Action'
  | 'Exit';

export interface DialogueGraphNode {
  id: string;
  type: DialogueGraphNodeType;
  title: string;
  x: number;
  y: number;
  speaker?: string;
  text?: string;
  typewriterSpeed?: number;
  position?: 'Top' | 'Middle' | 'Bottom';
  choices?: { id: string; label: string }[];
  condition?: {
    sourceType: 'Switch' | 'SelfSwitch' | 'Variable';
    key: string;
    operator:
      | 'Equals'
      | 'NotEquals'
      | 'Greater'
      | 'GreaterOrEqual'
      | 'Less'
      | 'LessOrEqual';
    compareValue: string;
  };
  actionCommand?: EventCommand;
}

export interface DialogueGraphEdge {
  id: string;
  fromNodeId: string;
  fromPortId: string; // 'out' | 'choice_0' | 'choice_1' | 'true' | 'false'
  toNodeId: string;
  toPortId: string; // 'in'
}

export interface DialogueGraphData {
  nodes: DialogueGraphNode[];
  edges: DialogueGraphEdge[];
  startNodeId?: string;
}

export interface LocalizationEntry {
  key: string;
  category: 'dialogue' | 'choice' | 'item' | 'skill' | 'quest' | 'ui' | 'system';
  sourceText: string;
  translations: Record<string, string>;
}

export interface LocalizationData {
  defaultLocale: string;
  activeLocale: string;
  supportedLocales: { code: string; name: string }[];
  entries: LocalizationEntry[];
}

export interface EntityInstanceData {
  instanceId: string;
  name: string;
  prefabId: string;
  spriteId?: string;
  x: number;
  y: number;
  layerOrder: number;
  footOffset?: number;
  pointLight?: PointLightConfig;
  tags: string[];
  physicsOverride: PhysicsBodyConfig;
  behaviorId: string;
  initialLocalVars: Record<string, number | string | boolean>;
  enemyAi?: EnemyAiConfig;
  lootTable?: LootDropTable;
}

export interface ParallaxLayerConfig {
  id: string;
  name: string;
  enabled: boolean;
  style: 'Stars' | 'Clouds' | 'Forest' | 'Mountains' | 'CavernMist';
  colorA: string;
  colorB: string;
  scrollX: number;
  scrollY: number;
  autoScrollX: number;
  autoScrollY: number;
  opacity: number;
  yOffset: number;
  heightScale: number;
}

export interface ForegroundFogConfig {
  enabled: boolean;
  style: 'Sunbeams' | 'DriftingMist' | 'CaveVignette' | 'RainHaze';
  color: string;
  opacity: number;
  speedX: number;
  speedY: number;
  scale: number;
}

export interface MapLightingConfig {
  enabled: boolean;
  ambientColor: string;
  ambientAlpha: number; // 0..0.95 darkness
  shaderGlowMultiplier: number; // 0.5..2.0
  playerLight: PointLightConfig;
}

export type AutoScrollDirection = 'none' | 'horizontal' | 'vertical' | 'both';
export type MapScrollLoopMode = 'none' | 'horizontal' | 'vertical' | 'both';

export interface MapCameraConfig {
  followTarget: 'player' | 'none';
  clampToMapBounds: boolean;
  autoScrollMode?: AutoScrollDirection;
  autoScrollSpeedX?: number;
  autoScrollSpeedY?: number;
  scrollLoopMode?: MapScrollLoopMode;
  constrainPlayerInAutoScroll?: boolean;
  deadzoneEnabled: boolean;
  deadzoneWidth: number;
  deadzoneHeight: number;
  smoothingEnabled: boolean;
  smoothingSpeed: number;
  lookAheadX: number;
  lookAheadY: number;
  snapToGridEnabled: boolean;
  snapGridSize: number;
  pixelPerfect: boolean;
}

export interface SceneAudioConfig {
  autoPlayBgm: boolean;
  bgmPath: string;
  bgmVolume: number; // 0..1
  fadeInSeconds: number;
  autoPlayBgs: boolean;
  bgsPath: string;
  bgsVolume: number; // 0..1
  fadeOutBgmOnExit: boolean;
}

export interface AudioAssetEntry {
  relativePath: string;
  category: 'bgm' | 'bgs' | 'sfx';
  fileName: string;
  sizeBytes: number;
}

export interface MapData {
  id: string;
  name: string;
  width: number;
  height: number;
  tileSize: number;
  tilesetId: string;
  backgroundColor?: string;
  ySortEnabled?: boolean;
  physics: {
    gravityX: number;
    gravityY: number;
    mode?: GameplayPhysicsMode;
    airDrag?: number;
    zLaneThickness?: number;
    floorY?: number;
    enablePushboxes?: boolean;
  };
  camera?: MapCameraConfig;
  audio?: SceneAudioConfig;
  parallaxLayers?: ParallaxLayerConfig[];
  fogLayer?: ForegroundFogConfig;
  lighting?: MapLightingConfig;
  weatherPresetId?: string;
  layers: TileLayerData[];
  entities: EntityInstanceData[];
}

export type TriggerType = 'EveryFrame' | 'OnCollide' | 'OnInteract';

export type CommandCategory =
  | 'message'
  | 'flow'
  | 'progression'
  | 'movement'
  | 'audio_visual'
  | 'advanced';

export interface ChoiceBranch {
  label: string;
  commands: EventCommand[];
}

export interface MoveRouteStep {
  action:
    | 'MoveLeft'
    | 'MoveRight'
    | 'MoveUp'
    | 'MoveDown'
    | 'MoveTowardPlayer'
    | 'MoveRandom'
    | 'Jump'
    | 'Wait';
  value: number;
}

export type TintPresetKind = 'Custom' | 'Shine' | 'Night' | 'Sunset' | 'Clear';
export type TintBlendMode = 'normal' | 'screen' | 'lighter' | 'multiply';

// Unified RPG Maker MV + CallJson Event Command Union (deduplicated)
export type EventCommand =
  // 1. Message & UI
  | {
      id: string;
      type: 'ShowText';
      speaker: string;
      faceId?: string;
      position: 'Top' | 'Middle' | 'Bottom';
      typewriterSpeed: number;
      text: string;
    }
  | {
      id: string;
      type: 'ShowChoices';
      prompt: string;
      cancelType: number;
      branches: ChoiceBranch[];
    }
  | {
      id: string;
      type: 'InputNumber';
      variableKey: string;
      digits: number;
    }
  | {
      id: string;
      type: 'ShowScrollingText';
      text: string;
      scrollSpeed: number;
    }
  // 2. Flow Control
  | {
      id: string;
      type: 'IfCondition';
      sourceType: 'Switch' | 'SelfSwitch' | 'Variable' | 'KeyInput' | 'Formula';
      key: string;
      operator:
        | 'Equals'
        | 'NotEquals'
        | 'Greater'
        | 'GreaterOrEqual'
        | 'Less'
        | 'LessOrEqual';
      compareValue: string;
      thenCommands: EventCommand[];
      elseCommands: EventCommand[];
    }
  | {
      id: string;
      type: 'Loop';
      repeatCount: number; // 0 = forever until BreakLoop
      commands: EventCommand[];
    }
  | {
      id: string;
      type: 'BreakLoop';
    }
  | {
      id: string;
      type: 'Wait';
      seconds: number;
      frames?: number;
    }
  | {
      id: string;
      type: 'Label';
      labelName: string;
    }
  | {
      id: string;
      type: 'JumpToLabel';
      labelName: string;
    }
  | {
      id: string;
      type: 'ExitEventProcessing';
    }
  // 3. Game Progression & Data
  | {
      id: string;
      type: 'ControlSwitches';
      switchKey: string;
      endSwitchKey?: string;
      operation: 'On' | 'Off' | 'Toggle';
    }
  | {
      id: string;
      type: 'ControlSelfSwitch';
      targetInstanceId: string; // 'Self' or InstanceId
      key: 'A' | 'B' | 'C' | 'D';
      value: boolean;
    }
  | {
      id: string;
      type: 'ControlVariables';
      variableKey: string;
      operation: 'Set' | 'Add' | 'Subtract' | 'Multiply' | 'Divide' | 'Mod';
      operandType: 'Constant' | 'Variable' | 'Random' | 'Database' | 'DeltaTime' | 'Arg';
      value: string;
      randomMin?: number;
      randomMax?: number;
      databaseTable?: string;
      databaseRowId?: string;
      databaseField?: string;
    }
  | {
      id: string;
      type: 'ControlTimer';
      action: 'Start' | 'Stop' | 'Hide';
      seconds: number;
    }
  | {
      id: string;
      type: 'SaveGame';
      mode: 'OpenMenu' | 'Slot' | 'QuickSave';
      slotIndex: number;
      showToast: boolean;
    }
  | {
      id: string;
      type: 'LoadGame';
      mode: 'OpenMenu' | 'Slot' | 'QuickLoad';
      slotIndex: number;
    }
  // 4. Movement & Physics
  | {
      id: string;
      type: 'SetMoveRoute';
      targetInstanceId: string;
      waitForCompletion: boolean;
      steps: MoveRouteStep[];
    }
  | {
      id: string;
      type: 'SetVelocity';
      target: 'Self' | 'Other' | 'Player';
      vx: number;
      vy: number;
      mode: 'Override' | 'Impulse';
    }
  | {
      id: string;
      type: 'ApplyForce';
      target: 'Self' | 'Other';
      forceX: number;
      forceY: number;
    }
  | {
      id: string;
      type: 'TransferPlayer';
      targetMapId: string;
      targetX: number;
      targetY: number;
      useFade: boolean;
    }
  | {
      id: string;
      type: 'SpawnEntity';
      prefabId: string;
      spawnOffsetX: number;
      spawnOffsetY: number;
      initialVelocityX: number;
      initialVelocityY: number;
    }
  | {
      id: string;
      type: 'DestroyEntity';
      targetInstanceId: string;
    }
  // 5. Audio & Visual
  | {
      id: string;
      type: 'PlayBGM';
      audioId: string;
      volume: number;
      pitch?: number;
    }
  | {
      id: string;
      type: 'FadeOutBGM';
      duration: number;
    }
  | {
      id: string;
      type: 'PlaySE';
      audioId: string;
      volume: number;
      pitch?: number;
    }
  | {
      id: string;
      type: 'ShowPicture';
      pictureId: number;
      imagePath: string;
      x: number;
      y: number;
      opacity: number;
    }
  | {
      id: string;
      type: 'MovePicture';
      pictureId: number;
      targetX: number;
      targetY: number;
      targetOpacity: number;
      duration: number;
      waitForCompletion: boolean;
    }
  | {
      id: string;
      type: 'ErasePicture';
      pictureId: number;
    }
  | {
      id: string;
      type: 'TintScreen';
      color: string;
      intensity: number;
      duration: number;
      waitForCompletion: boolean;
      preset?: TintPresetKind;
      blendMode?: TintBlendMode;
    }
  | {
      id: string;
      type: 'FlashScreen';
      color: string;
      duration: number;
      waitForCompletion: boolean;
    }
  | {
      id: string;
      type: 'ShakeScreen';
      power: number;
      speed: number;
      duration: number;
      waitForCompletion: boolean;
    }
  | {
      id: string;
      type: 'PlayAnimation';
      clipId: string;
      targetInstanceId: string;
      waitForCompletion: boolean;
      positionOverride?: AnimationPosition;
      hueOverride?: number;
      dealDamage?: boolean;
    }
  | {
      id: string;
      type: 'PlayParticleEffect';
      presetId: string;
      target: 'Player' | 'Self' | 'Center' | 'Screen';
      offsetX: number;
      offsetY: number;
      waitForCompletion: boolean;
    }
  | {
      id: string;
      type: 'SetMapWeather';
      presetId: string;
      intensity?: number;
    }
  // 6. Advanced & Modular Execution
  | {
      id: string;
      type: 'CallCommonEvent';
      commonEventId: string;
    }
  | {
      id: string;
      type: 'CallEntityEvent';
      targetSelector: string;
      triggerType: TriggerType;
    }
  | {
      id: string;
      type: 'CallJson';
      filePath: string;
      parameters: Record<string, string>;
    }
  | {
      id: string;
      type: 'RunPluginCommand';
      commandId: string;
      parameters: Record<string, string>;
    }
  | {
      id: string;
      type: 'RunCustomScript';
      scriptExpression: string;
    }
  | {
      id: string;
      type: 'ApplyStatusEffect';
      target: 'Player' | 'Self' | 'Other';
      statusId: string;
      durationTurns?: number;
      stacks?: number;
    }
  | {
      id: string;
      type: 'CureStatusEffect';
      target: 'Player' | 'Self' | 'Other';
      statusId: string; // 'ALL' or specific statusId
    }
  | {
      id: string;
      type: 'OpenCraftingMenu';
      stationFilter?: string;
      title?: string;
    }
  | {
      id: string;
      type: 'CraftItem';
      recipeId: string;
      count?: number;
    }
  | {
      id: string;
      type: 'GrantRandomEquipment';
      templateId: string;
      rulesetOverride?: EquipmentRuleset;
      minEnchant?: number;
      maxEnchant?: number;
      autoEquip?: boolean;
    }
  | {
      id: string;
      type: 'OpenEnchantMenu';
      title?: string;
    };

export interface CommonEventData {
  id: string;
  name: string;
  trigger: 'None' | 'Autorun' | 'Parallel';
  switchKey: string;
  commands: EventCommand[];
}

export interface JsonScriptAsset {
  filePath: string; // e.g. 'data/cutscenes/chest_reward.json'
  scriptId: string;
  name: string;
  description: string;
  parameters: Record<string, string>;
  commands: EventCommand[];
}

export interface EventTriggerBlock {
  triggerType: TriggerType;
  filterTag?: string;
  executionMode: 'Immediate' | 'Coroutine';
  commands: EventCommand[];
  graphData?: DialogueGraphData;
}

export interface PageCondition {
  scope: 'GlobalSwitch' | 'SelfSwitch' | 'GlobalVar';
  key: string;
  operator: 'Equals' | 'NotEquals' | 'Greater' | 'LessOrEqual';
  value: boolean | number;
}

export interface BehaviorPage {
  pageIndex: number;
  name: string;
  conditions: PageCondition[];
  triggers: EventTriggerBlock[];
}

export type FsmConditionType =
  | 'Always'
  | 'InputPressed'
  | 'MotionCommand'
  | 'OnGround'
  | 'InAir'
  | 'Moving'
  | 'AnimFinished'
  | 'HitstunActive'
  | 'Guarding'
  | 'HpBelowPercent'
  | 'LocalVarCompare';

export interface FsmTransition {
  id: string;
  toStateId: string;
  conditionType: FsmConditionType;
  param?: string;
  compareOp?: 'Equals' | 'LessOrEqual' | 'GreaterOrEqual';
  value?: number;
  priority?: number;
}

export interface FsmStateNode {
  id: string;
  name: string;
  kind:
    | 'Idle'
    | 'Move'
    | 'Jump'
    | 'Attack'
    | 'Special'
    | 'Guard'
    | 'Hitstun'
    | 'Dead'
    | 'Custom';
  x: number;
  y: number;
  clipId?: string;
  moveSpeedScale?: number;
  vxOverride?: number;
  vzImpulse?: number;
  grantInvuln?: boolean;
  canGuard?: boolean;
  loops?: boolean;
  onEnterCommands?: EventCommand[];
  transitions: FsmTransition[];
}

export interface BehaviorStateMachine {
  enabled: boolean;
  entryStateId: string;
  states: FsmStateNode[];
}

export interface BehaviorData {
  behaviorId: string;
  name: string;
  pages: BehaviorPage[];
  stateMachine?: BehaviorStateMachine;
}

export type FieldType =
  | 'String'
  | 'MultilineText'
  | 'Int'
  | 'Float'
  | 'Bool'
  | 'Boolean'
  | 'Color'
  | 'IconRef'
  | 'SpriteRef'
  | 'AudioRef'
  | 'TableRef'
  | 'Reference'
  | 'Array'
  | 'StatCurve'
  | 'Formula'
  | 'Enum';

export interface DatabaseFieldSchema {
  fieldKey: string;
  label: string;
  type: FieldType;
  options?: string[];
  referenceTable?: string;
  arrayElementType?: string;
  defaultValue: string;
}

export interface DatabaseRow {
  id: string;
  values: Record<string, string>;
}

export interface DatabaseTable {
  tableId: string;
  displayName: string;
  schema: DatabaseFieldSchema[];
  rows: DatabaseRow[];
}

export interface CustomDatabaseData {
  version: number;
  tables: DatabaseTable[];
}

export interface SystemUiConfig {
  gameTitle: string;
  startMapId: string;
  windowSkin: 'DarkSlate' | 'ClassicBlue' | 'Parchment';
  windowBgColor: string;
  windowBorderColor: string;
  windowOpacity: number;
  textColor: string;
  accentColor: string;
  showHudHp: boolean;
  showHudGold: boolean;
  startingHp: number;
  startingGold: number;
  bgmVolume: number;
  sfxVolume: number;
  hud?: HudConfig;
}

export interface TileItemConfig {
  id: number;
  name: string;
  color: string;
  borderColor: string;
  passable: boolean;
  terrainTag: string;
  autoTileGroup?: number;
  collisionBitmask?: number;
  animated?: boolean;
  animFps?: number;
  animColors?: string[];
}

export interface TilesetData {
  id: string;
  name: string;
  tileSize: number;
  imagePath?: string;
  customImageUrl?: string;
  columns?: number;
  rows?: number;
  tiles: TileItemConfig[];
}

export interface TermTypeConfig {
  elements: string[];
  weaponTypes: string[];
  skillTypes: string[];
  entityTags: string[];
  terms: {
    hpLabel: string;
    currencyUnit: string;
    interactPrompt: string;
    confirmLabel: string;
    cancelLabel: string;
    gameOverText: string;
  };
}

export interface Sprite2DAsset {
  id: string;
  name: string;
  width: number;
  height: number;
  origin: 'TopLeft' | 'Center' | 'BottomCenter';
  fps: number;
  tint: string;
  pixels: string[];
  sheetUrl?: string;
  frameWidth?: number;
  frameHeight?: number;
  columns?: number;
  rows?: number;
}

export interface FrameBoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AnimationLayerSlot = 'Body' | 'Upper' | 'Lower' | 'Weapon' | 'Overlay';
export type AnimationLayerBlendMode = 'Normal' | 'Additive' | 'Multiply' | 'Screen';

export interface AnimationLayerConfig {
  id: string;
  name: string;
  slot: AnimationLayerSlot;
  clipId: string;
  enabled: boolean;
  opacity: number;
  blendMode: AnimationLayerBlendMode;
  playbackSpeed: number;
  syncWithMain: boolean;
  tintColor?: string;
  offsetX?: number;
  offsetY?: number;
}

export type TargetCategory = 'Enemy' | 'Player' | 'Object';
export type TargetSelectionMode = 'AllInBounds' | 'Nearest' | 'ByEntityId';

export interface TargetFilterConfig {
  categories: TargetCategory[];
  selectionMode: TargetSelectionMode;
  targetEntityId?: string;
  maxTargets: number;
  rangePx?: number;
}

export type HitboxShape = 'AABB' | 'Circle';

export interface HitboxCueConfig {
  cueId: string;
  name: string;
  shape: HitboxShape;
  startTime: number;
  duration: number;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  damage: number;
  knockback: number;
  targetFilter: TargetFilterConfig;
  sfxPath?: string;
  particlePresetId?: string;
  hitstopSeconds?: number;
  hitstunSeconds?: number;
  blockstunSeconds?: number;
  chipDamage?: number;
  zDepthTolerance?: number;
  launchVz?: number;
}

export interface AnimationFrameEvent {
  frameIndex: number;
  hitbox?: FrameBoxRect;
  hurtbox?: FrameBoxRect;
  sfxPath?: string;
  sfxVolume?: number;
  particlePresetId?: string;
  particleOffsetX?: number;
  particleOffsetY?: number;
  damageMultiplier?: number;
}

export type AnimationPosition = 'Head' | 'Center' | 'Feet' | 'Screen';
export type VfxFlashScope = 'None' | 'Target' | 'Screen' | 'HideTarget';

export interface AnimationVfxCueConfig {
  cueId: string;
  name: string;
  startTime: number;
  duration: number;
  flashScope: VfxFlashScope;
  flashColor: string;
  flashIntensity: number; // 0..1
  shakePower: number;
  shakeSpeed: number;
  shakeDuration: number;
  particlePresetId?: string;
  particleOffsetX?: number;
  particleOffsetY?: number;
  sfxPath?: string;
  sfxVolume?: number;
  sfxPitch?: number; // 0.5..2.0 (1.0 = MV pitch 100)
  hideTarget?: boolean;
  hue?: number; // -180..180
  tintColor?: string;
}

export interface AnimationClipMeta {
  clipId: string;
  name: string;
  spriteId: string;
  sheetPath?: string;
  frameWidth?: number;
  frameHeight?: number;
  columns?: number;
  rows?: number;
  startFrame: number;
  endFrame: number;
  fps: number;
  loop: boolean;
  mvPosition?: AnimationPosition;
  hue?: number; // -180..180
  tintColor?: string;
  tintIntensity?: number; // 0..1
  hideTarget?: boolean;
  frameEvents?: AnimationFrameEvent[];
  layers?: AnimationLayerConfig[];
  hitboxCues?: HitboxCueConfig[];
  vfxCues?: AnimationVfxCueConfig[];
}

export interface IconSheetConfig {
  sheetPath: string;
  cellWidth: number;
  cellHeight: number;
  columns: number;
  rows: number;
  customImageUrl?: string;
}

export interface DashPluginConfig {
  id: string;
  name: string;
  version: string;
  author: string;
  enabled: boolean;
  defaultSpeed: number;
  defaultCooldown: number;
  unlockedAtStart: boolean;
}

export type PluginParamValueType = 'Float' | 'Int' | 'Bool' | 'String';

export type PluginPermission =
  | 'WorldRead'
  | 'WorldWrite'
  | 'EntitySpawnDestroy'
  | 'Audio'
  | 'ScreenFx'
  | 'SaveData'
  | 'CustomUi'
  | 'RegisterCommands'
  | 'DatabaseExtend';

export type PluginIsolationMode =
  | 'RestrictedContext'
  | 'ProcessSandbox'
  | 'TrustedInProcess';

export interface PluginParamSchema {
  key: string;
  label: string;
  type: PluginParamValueType;
  defaultValue: string;
  min?: number;
  max?: number;
  description?: string;
}

export interface EnginePluginEntry {
  id: string;
  name: string;
  version: string;
  author: string;
  category: 'System' | 'Combat' | string;
  fileName: string;
  description: string;
  enabled: boolean;
  loadOrder: number;
  trusted?: boolean;
  trustedSha256?: string;
  approvedAt?: string;
  permissions?: PluginPermission[];
  isolationMode?: PluginIsolationMode;
  registeredCommands: string[];
  registeredTables: string[];
  parameterSchemas: PluginParamSchema[];
  parameters: Record<string, string>;
}

export interface PluginsConfigState {
  version: number;
  activeGenreKit?: GameplayGenreKitId;
  plugins: EnginePluginEntry[];
}

export interface TileDef {
  id: number;
  name: string;
  color: string;
  borderColor: string;
}

export interface PrefabDef {
  prefabId: string;
  label: string;
  color: string;
  defaultSpriteId: string;
  defaultBehaviorId: string;
  tags: string[];
  isStatic: boolean;
}

export const TILE_PALETTE: TileDef[] = [
  { id: 0, name: 'Grass', color: '#3b7d4f', borderColor: '#275736' },
  { id: 1, name: 'Dirt Path', color: '#9c754d', borderColor: '#6d4f32' },
  { id: 2, name: 'Water', color: '#2b6cb0', borderColor: '#1e4e82' },
  { id: 3, name: 'Stone Wall', color: '#586475', borderColor: '#374151' },
  { id: 4, name: 'Wood Floor', color: '#825736', borderColor: '#573922' },
];

export const PREFAB_PALETTE: PrefabDef[] = [
  {
    prefabId: 'prefab_player',
    label: 'Player',
    color: '#38bdf8',
    defaultSpriteId: 'spr_player',
    defaultBehaviorId: '',
    tags: ['player'],
    isStatic: false,
  },
  {
    prefabId: 'prefab_totem',
    label: 'Trap Totem',
    color: '#f97316',
    defaultSpriteId: 'spr_totem',
    defaultBehaviorId: 'behavior_totem',
    tags: ['enemy', 'hazard'],
    isStatic: true,
  },
  {
    prefabId: 'prefab_slime',
    label: 'Slime Patrol',
    color: '#84cc16',
    defaultSpriteId: 'spr_slime',
    defaultBehaviorId: 'behavior_slime',
    tags: ['enemy'],
    isStatic: false,
  },
  {
    prefabId: 'prefab_chest',
    label: 'Chest Event',
    color: '#eab308',
    defaultSpriteId: 'spr_chest',
    defaultBehaviorId: 'behavior_chest',
    tags: ['interactable'],
    isStatic: true,
  },
];

export function formatCommandSummary(cmd: EventCommand): string {
  switch (cmd.type) {
    case 'ShowText':
      return `ShowText [${cmd.speaker}/${cmd.position}]: "${cmd.text}"`;
    case 'ShowChoices':
      return `ShowChoices (${cmd.branches.map((b) => b.label).join(' / ')})`;
    case 'InputNumber':
      return `InputNumber -> Var[${cmd.variableKey}] (${cmd.digits} digits)`;
    case 'ShowScrollingText':
      return `ShowScrollingText (speed=${cmd.scrollSpeed})`;
    case 'IfCondition':
      return `If (${cmd.sourceType}:${cmd.key} ${cmd.operator} ${cmd.compareValue}) -> Then[${cmd.thenCommands.length}] Else[${cmd.elseCommands.length}]`;
    case 'Loop':
      return cmd.repeatCount > 0 ? `Loop ${cmd.repeatCount}x (${cmd.commands.length} cmds)` : `Loop Forever`;
    case 'BreakLoop':
      return 'BreakLoop';
    case 'Wait':
      return cmd.frames && cmd.frames > 0 ? `Wait ${cmd.frames} frames` : `Wait ${cmd.seconds}s`;
    case 'Label':
      return `Label ::${cmd.labelName}::`;
    case 'JumpToLabel':
      return `JumpToLabel -> ${cmd.labelName}`;
    case 'ExitEventProcessing':
      return 'ExitEventProcessing';
    case 'ControlSwitches':
      return `ControlSwitch [${cmd.switchKey}] = ${cmd.operation}`;
    case 'ControlSelfSwitch':
      return `SelfSwitch (${cmd.targetInstanceId}).${cmd.key} = ${cmd.value}`;
    case 'ControlVariables':
      return `Var [${cmd.variableKey}] ${cmd.operation} ${cmd.operandType}(${cmd.value})`;
    case 'ControlTimer':
      return cmd.action === 'Start' ? `Timer Start (${cmd.seconds}s)` : `Timer ${cmd.action}`;
    case 'SaveGame':
      return cmd.mode === 'OpenMenu'
        ? 'SaveGame (Open Menu)'
        : cmd.mode === 'QuickSave'
          ? 'SaveGame (Quick Save Slot 1)'
          : `SaveGame (Slot ${cmd.slotIndex + 1})`;
    case 'LoadGame':
      return cmd.mode === 'OpenMenu'
        ? 'LoadGame (Open Menu)'
        : cmd.mode === 'QuickLoad'
          ? 'LoadGame (Quick Load Slot 1)'
          : `LoadGame (Slot ${cmd.slotIndex + 1})`;
    case 'SetMoveRoute':
      return `SetMoveRoute (${cmd.targetInstanceId}, ${cmd.steps.length} steps)`;
    case 'SetVelocity':
      return `SetVelocity (${cmd.target}) -> (${cmd.vx}, ${cmd.vy})`;
    case 'ApplyForce':
      return `ApplyForce (${cmd.target}) (${cmd.forceX}, ${cmd.forceY})`;
    case 'TransferPlayer':
      return `TransferPlayer -> ${cmd.targetMapId} (${cmd.targetX}, ${cmd.targetY})`;
    case 'SpawnEntity':
      return `Spawn ${cmd.prefabId} v=(${cmd.initialVelocityX}, ${cmd.initialVelocityY})`;
    case 'DestroyEntity':
      return `DestroyEntity (${cmd.targetInstanceId})`;
    case 'PlayBGM':
      return `PlayBGM "${cmd.audioId}"`;
    case 'FadeOutBGM':
      return `FadeOutBGM (${cmd.duration}s)`;
    case 'PlaySE':
      return `PlaySE "${cmd.audioId}"`;
    case 'ShowPicture':
      return `ShowPicture #${cmd.pictureId} (${cmd.x}, ${cmd.y})`;
    case 'MovePicture':
      return `MovePicture #${cmd.pictureId} -> (${cmd.targetX}, ${cmd.targetY})`;
    case 'ErasePicture':
      return `ErasePicture #${cmd.pictureId}`;
    case 'TintScreen': {
      const tag = cmd.preset && cmd.preset !== 'Custom' ? `[${cmd.preset}] ` : '';
      if (cmd.preset === 'Clear' || cmd.intensity <= 0.001) {
        return `TintScreen ${tag}(Clear in ${cmd.duration}s)`;
      }
      return `TintScreen ${tag}${cmd.color} (${Math.round(cmd.intensity * 100)}%, ${cmd.duration}s)`;
    }
    case 'FlashScreen':
      return `FlashScreen ${cmd.color} (${cmd.duration}s)`;
    case 'ShakeScreen':
      return `ShakeScreen power=${cmd.power} (${cmd.duration}s)`;
    case 'PlayAnimation':
      return `PlayAnimation "${cmd.clipId}" on ${cmd.targetInstanceId}`;
    case 'PlayParticleEffect':
      return `PlayVFX "${cmd.presetId}" @ ${cmd.target} (${cmd.offsetX}, ${cmd.offsetY})`;
    case 'SetMapWeather': {
      if (!cmd.presetId) return 'ClearMapWeather';
      const labelMap: Record<string, string> = {
        fx_weather_wind: 'Wind',
        fx_weather_storm: 'Storm',
        fx_weather_rain: 'Rain',
        fx_weather_snow: 'Snow',
      };
      const label = labelMap[cmd.presetId] ?? cmd.presetId;
      const mult =
        typeof cmd.intensity === 'number' && Math.abs(cmd.intensity - 1) > 0.05
          ? ` (${cmd.intensity.toFixed(1)}x)`
          : '';
      return `SetWeather -> ${label}${mult}`;
    }
    case 'CallCommonEvent':
      return `CallCommonEvent -> [${cmd.commonEventId}]`;
    case 'CallEntityEvent':
      return `CallEntityEvent -> ${cmd.targetSelector}.${cmd.triggerType}`;
    case 'CallJson': {
      const argStr = Object.entries(cmd.parameters)
        .map(([k, v]) => `$${k}=${v}`)
        .join(', ');
      return `CallJson "${cmd.filePath}" (${argStr})`;
    }
    case 'RunPluginCommand':
      return `[Plugin] ${cmd.commandId}`;
    case 'RunCustomScript':
      return `Script: ${cmd.scriptExpression}`;
    case 'ApplyStatusEffect':
      return `ApplyStatus [${cmd.statusId}] -> ${cmd.target}${cmd.durationTurns ? ` (${cmd.durationTurns}t)` : ''}`;
    case 'CureStatusEffect':
      return cmd.statusId === 'ALL'
        ? `CureAllStatuses (${cmd.target})`
        : `CureStatus [${cmd.statusId}] (${cmd.target})`;
    case 'OpenCraftingMenu':
      return `OpenCraftingMenu (${cmd.stationFilter && cmd.stationFilter !== 'Any' ? cmd.stationFilter : 'All Recipes'})`;
    case 'CraftItem':
      return `CraftItem [${cmd.recipeId}] x${Math.max(1, cmd.count ?? 1)}`;
    case 'GrantRandomEquipment':
      return `GrantEquip [${cmd.templateId}] (+${cmd.minEnchant ?? 0}..+${cmd.maxEnchant ?? 0})`;
    case 'OpenEnchantMenu':
      return `OpenEnchantMenu${cmd.title ? ` (${cmd.title})` : ''}`;
  }
}

export type GameMenuSectionId =
  | 'character'
  | 'item'
  | 'equipment'
  | 'crafting'
  | 'skill'
  | 'quest'
  | 'status'
  | 'save'
  | 'load'
  | 'setting';

export interface StartButtonConfig {
  id: 'new_game' | 'continue' | 'setting' | 'exit';
  label: string;
  enabled: boolean;
}

export interface StartScreenConfig {
  enabled: boolean;
  titleText: string;
  subtitleText: string;
  footerText: string;
  layout: 'Centered' | 'LeftAligned' | 'ClassicBottomBox';
  bgTopColor: string;
  bgBottomColor: string;
  accentColor: string;
  titleColor: string;
  showGridBackdrop: boolean;
  backgroundImageUrl?: string;
  backdropOpacity?: number;
  emblemIconIndex?: number;
  buttons: StartButtonConfig[];
}

export interface GameMenuTabConfig {
  id: GameMenuSectionId;
  label: string;
  enabled: boolean;
  subtitle: string;
}

export type CompanionRoleType = 'Hero' | 'Ally' | 'Pet';

export type CombatAiClass =
  | 'Warrior'
  | 'Ranger'
  | 'Mage'
  | 'Healer'
  | 'Assassin'
  | 'Guardian'
  | 'PetStriker'
  | 'PetSupport'
  | 'PetTank'
  | 'PetMage';

export type CompanionAiTactic =
  | 'FollowAndAssist'
  | 'Aggressive'
  | 'Defensive'
  | 'ProtectLeader'
  | 'SupportOnly';

export interface GameCharacterConfig {
  id: string;
  name: string;
  titleClass: string;
  roleType?: CompanionRoleType;
  combatClass?: CombatAiClass;
  aiEnabled?: boolean;
  aiTactic?: CompanionAiTactic;
  preferredRange?: number;
  healThresholdPercent?: number;
  skillCooldown?: number;
  level: number;
  exp?: number;
  nextLevelExp?: number;
  maxHp: number;
  hp: number;
  maxMp: number;
  mp: number;
  atk: number;
  def: number;
  mat: number;
  spd: number;
  luk: number;
  spriteId: string;
  weaponName: string;
  armorName: string;
  accessoryName?: string;
  equippedGear?: {
    weapon?: EquipmentInstanceData | null;
    armor?: EquipmentInstanceData | null;
    accessory?: EquipmentInstanceData | null;
  };
  bio: string;
}

export interface PetCompanionConfig {
  id: string;
  name: string;
  combatClass: 'PetStriker' | 'PetSupport' | 'PetTank' | 'PetMage';
  tactic: CompanionAiTactic;
  spriteId: string;
  level: number;
  maxHp: number;
  hp: number;
  atk: number;
  mat: number;
  spd: number;
  skillCooldown: number;
  preferredRange: number;
  healThresholdPercent: number;
  autoDeploy: boolean;
  bio?: string;
}

export interface PartyAiConfig {
  deployPartyCompanions: boolean;
  maxActiveAllies: number;
  followDistance: number;
}

export type EquipmentRuleset = 'MU_Online' | 'Lineage' | 'DNF' | 'Custom';
export type EquipmentSlotType = 'Weapon' | 'Armor' | 'Accessory';
export type EquipmentRarity =
  | 'Common'
  | 'Magic'
  | 'Rare'
  | 'Excellent'
  | 'Epic'
  | 'Mythic';
export type EquipmentStatKey =
  | 'atk'
  | 'def'
  | 'mat'
  | 'spd'
  | 'luk'
  | 'maxHp'
  | 'maxMp'
  | 'critChance'
  | 'critDamage'
  | 'lifeSteal'
  | 'accuracy'
  | 'evasion'
  | 'damageReduction';

export interface EquipmentAttrRange {
  stat: EquipmentStatKey;
  min: number;
  max: number;
  growthPerLevel: number;
  growthPercentPerLevel?: number;
}

export interface EquipmentAffixPoolEntry {
  id: string;
  label: string;
  kind: 'Stat' | 'Crit' | 'StatusOnHit' | 'StatusResist' | 'SpecialEffect';
  stat?: EquipmentStatKey;
  minVal: number;
  maxVal: number;
  growthPerLevel: number;
  statusId?: string;
  chanceMin?: number;
  chanceMax?: number;
  chanceGrowthPerLevel?: number;
  durationTurns?: number;
  effectTag?: string;
  weight: number;
}

export interface EquipmentEnchantRule {
  maxLevel: number;
  safeLevel: number;
  growthMode: 'Linear' | 'Exponential' | 'StepBreak';
  statGrowthPercentPerLevel: number;
  highTierMultiplierFromPlus?: number;
  critGrowthPerLevel: number;
  statusChanceGrowthPerLevel: number;
  baseSuccessPercent: number;
  decayPercentPerLevel: number;
  minSuccessPercent: number;
  onFailBehavior: 'Keep' | 'Downgrade1' | 'ResetSafe' | 'Destroy';
  allowBlessedJump?: boolean;
  goldCostBase: number;
  goldCostStep: number;
  materialItemId?: string;
  materialQtyBase: number;
}

export interface EquipmentTemplateConfig {
  id: string;
  name: string;
  slot: EquipmentSlotType;
  subType: string;
  ruleset: EquipmentRuleset;
  rarity: EquipmentRarity;
  levelReq: number;
  iconIndex?: number;
  price: number;
  description: string;
  attrRanges: EquipmentAttrRange[];
  minRandomAffixes: number;
  maxRandomAffixes: number;
  affixPool: EquipmentAffixPoolEntry[];
  guaranteedStatuses?: SkillStatusApplication[];
  enchantRule: EquipmentEnchantRule;
}

export interface EquipmentRolledAffix {
  id: string;
  label: string;
  kind: EquipmentAffixPoolEntry['kind'];
  stat?: EquipmentStatKey;
  baseValue: number;
  growthPerLevel: number;
  statusId?: string;
  baseChancePercent?: number;
  chanceGrowthPerLevel?: number;
  durationTurns?: number;
  effectTag?: string;
}

export interface EquipmentInstanceData {
  instanceId: string;
  templateId: string;
  baseName: string;
  slot: EquipmentSlotType;
  subType: string;
  ruleset: EquipmentRuleset;
  rarity: EquipmentRarity;
  gradePercent: number;
  enchantLevel: number;
  maxEnchantLevel: number;
  baseStats: Partial<Record<EquipmentStatKey, number>>;
  statGrowthPerLevel: Partial<Record<EquipmentStatKey, number>>;
  statGrowthPercentPerLevel?: Partial<Record<EquipmentStatKey, number>>;
  affixes: EquipmentRolledAffix[];
  enchantRule: EquipmentEnchantRule;
  enchantAttempts?: number;
  enchantSuccesses?: number;
  isBlessed?: boolean;
}

export interface GameItemEntry {
  id: string;
  name: string;
  category: 'Consumable' | 'Equipment' | 'KeyItem';
  quantity: number;
  healHp: number;
  healMp: number;
  price: number;
  description: string;
  iconIndex?: number;
  cureStatusIds?: string[];
  applyStatusEffects?: SkillStatusApplication[];
  equipmentData?: EquipmentInstanceData;
}

export type CraftingCategory = 'Potion' | 'Equipment' | 'Material' | 'Relic' | 'Custom';

export interface CraftingIngredient {
  itemId: string;
  quantity: number;
}

export interface CraftingRecipeConfig {
  id: string;
  name: string;
  category: CraftingCategory;
  station: string;
  description: string;
  ingredients: CraftingIngredient[];
  resultItemId: string;
  resultQuantity: number;
  goldCost: number;
  successRatePercent: number;
  unlockedByDefault: boolean;
  iconIndex?: number;
}

export type PoeSkillTag =
  | 'Attack'
  | 'Spell'
  | 'Melee'
  | 'Projectile'
  | 'AoE'
  | 'Movement'
  | 'Channelling'
  | 'Recovery'
  | 'Aura'
  | 'Physical'
  | 'Fire'
  | 'Cold'
  | 'Lightning'
  | 'Chaos'
  | 'Critical'
  | 'DoT'
  | 'Chain'
  | 'Pierce'
  | 'Leech'
  | 'Nova';

export interface SkillTagScalingConfig {
  skillLevel?: number;
  baseDamage?: number;
  damageEffectiveness?: number;
  damagePerLevel?: number;
  critChanceBonus?: number;
  critMultiplierBonus?: number;
  aoeRadius?: number;
  projectileCount?: number;
  projectileSpeed?: number;
  pierceCount?: number;
  chainCount?: number;
  dotDps?: number;
  dotDuration?: number;
  leechPercent?: number;
  dashDistance?: number;
  useCustomFormula?: boolean;
}

export interface CombatFormulaConfig {
  physicalDamageFormula: string;
  spellDamageFormula: string;
  healFormula: string;
  critChanceFormula: string;
  critMultiplierFormula: string;
  accuracyFormula: string;
  expToNextLevelFormula: string;
  hpGrowthFormula: string;
  mpGrowthFormula: string;
  statGrowthFormula: string;
  skillGrowthFormula: string;
  dropRateFormula: string;
  goldDropFormula: string;
}

export type StatusEffectCategory = 'DoT' | 'Control' | 'Debuff' | 'Buff';
export type StatusStackPolicy = 'Refresh' | 'Stack' | 'Extend' | 'Ignore';

export interface StatusEffectConfig {
  id: string;
  name: string;
  badge: string;
  category: StatusEffectCategory;
  description: string;
  color: string;
  iconIndex?: number;
  durationTurns: number;
  secondsPerTurn: number;
  tickDamageFormula: string;
  tickIntervalSeconds: number;
  preventsMovement: boolean;
  preventsAction: boolean;
  breaksOnDamage?: boolean;
  moveSpeedMultiplier: number;
  attackMultiplier: number;
  damageTakenMultiplier: number;
  maxStacks: number;
  stackPolicy: StatusStackPolicy;
}

export interface SkillStatusApplication {
  statusId: string;
  chancePercent: number; // 1..100
  durationTurns?: number;
  stacks?: number;
}

export interface ActiveStatusInstance {
  statusId: string;
  name: string;
  badge: string;
  category: StatusEffectCategory;
  color: string;
  remainingTurns: number;
  secondsPerTurn: number;
  remainingSeconds: number;
  tickTimer: number;
  tickIntervalSeconds: number;
  stacks: number;
  casterAtk: number;
  casterMat: number;
  casterLv: number;
  preventsMovement: boolean;
  preventsAction: boolean;
  breaksOnDamage: boolean;
  moveSpeedMultiplier: number;
  attackMultiplier: number;
  damageTakenMultiplier: number;
  tickDamageFormula: string;
}

export type SkillKind = 'Active' | 'Passive';

export interface SkillPassiveStats {
  atk?: number;
  def?: number;
  mat?: number;
  spd?: number;
  luk?: number;
  maxHp?: number;
  maxMp?: number;
  critChance?: number;
  lifeSteal?: number;
  damageReduction?: number;
}

export interface GameSkillEntry {
  id: string;
  name: string;
  skillType: string;
  element: string;
  mpCost: number;
  cooldown: number;
  formula: string;
  description: string;
  skillKind?: SkillKind;
  passiveStats?: SkillPassiveStats;
  iconIndex?: number;
  clipId?: string;
  targetFilter?: TargetFilterConfig;
  tags?: PoeSkillTag[];
  tagScaling?: SkillTagScalingConfig;
  statusEffects?: SkillStatusApplication[];
}

export interface ComboStepConfig {
  stepIndex: number;
  skillId: string;
  clipId?: string;
  inputWindowStart: number;
  inputWindowEnd: number;
  allowedNextSkillIds: string[];
  damageMultiplier: number;
  isFinisher: boolean;
}

export interface ComboChainConfig {
  id: string;
  name: string;
  triggerInput: string;
  autoResetOnTimeout: boolean;
  finisherCooldown: number;
  steps: ComboStepConfig[];
}

export interface GameQuestEntry {
  id: string;
  title: string;
  giver: string;
  status: 'Active' | 'Completed';
  rewardGold: number;
  objectives: string[];
  objectiveProgress?: boolean[];
  description: string;
}

export interface GameSaveSlotConfig {
  maxSlots: number;
  allowAutoSave: boolean;
  showLocationPreview: boolean;
  showPlaytime: boolean;
}

export interface GameSettingsMenuConfig {
  allowBgmSlider: boolean;
  allowSfxSlider: boolean;
  allowTextSpeed: boolean;
  allowHudToggle: boolean;
  allowReturnToTitle: boolean;
  defaultTextSpeed: 'Normal' | 'Fast' | 'Instant';
}

export type HudWidgetId =
  | 'avatar'
  | 'hpBar'
  | 'mpBar'
  | 'goldBadge'
  | 'skillBar'
  | 'quickMenuBtn';

export interface HudWidgetLayout {
  id: HudWidgetId;
  label: string;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  bgColor: string;
  fillColor: string;
  borderColor: string;
  textColor: string;
  styleVariant:
    | 'Flat'
    | 'Segmented'
    | 'Beveled'
    | 'RoundedSquare'
    | 'Circle'
    | 'Horizontal'
    | 'Vertical';
  showText: boolean;
}

export interface HudSkillSlotConfig {
  slotIndex: number;
  skillId: string;
  label: string;
  hotkeyCode: string;
  hotkeyLabel: string;
  accentColor: string;
  iconSymbol: string;
}

export type HotkeyActionId =
  | 'interact'
  | 'dash'
  | 'open_menu'
  | 'open_inventory'
  | 'open_skills'
  | 'open_quests'
  | 'quick_save'
  | 'quick_load';

export interface HotkeyBindingEntry {
  actionId: HotkeyActionId;
  label: string;
  keyCode: string;
  keyLabel: string;
  description: string;
}

export interface HudConfig {
  enabled: boolean;
  presetName: 'ActionRPG' | 'BottomCenter' | 'MinimalTop' | 'Custom';
  snapToGrid: boolean;
  gridSize: number;
  opacity: number;
  showSkillCooldowns: boolean;
  showSkillMpCost: boolean;
  showHotkeyBadges: boolean;
  skillSlotSize: number;
  skillSlotGap: number;
  widgets: Record<HudWidgetId, HudWidgetLayout>;
  skillSlots: HudSkillSlotConfig[];
  hotkeys: HotkeyBindingEntry[];
}

export interface GameSystemConfig {
  menuKey: 'Escape' | 'M';
  menuLayout: 'SideLeft' | 'SideRight' | 'TopBar';
  menuBgColor: string;
  menuBorderColor: string;
  menuAccentColor: string;
  startScreen: StartScreenConfig;
  menuSections: GameMenuTabConfig[];
  characters: GameCharacterConfig[];
  startingItems: GameItemEntry[];
  skills: GameSkillEntry[];
  quests: GameQuestEntry[];
  statusDisplay: {
    showEquipment: boolean;
    showElementalRates: boolean;
    showPlaytime: boolean;
    resistances: Record<string, number>;
  };
  saveConfig: GameSaveSlotConfig;
  settingsConfig: GameSettingsMenuConfig;
  hud?: HudConfig;
  combos?: ComboChainConfig[];
  pets?: PetCompanionConfig[];
  partyAiConfig?: PartyAiConfig;
  formulas?: CombatFormulaConfig;
  statusEffects?: StatusEffectConfig[];
  craftingRecipes?: CraftingRecipeConfig[];
  equipmentTemplates?: EquipmentTemplateConfig[];
}

export interface SaveWorldStateGroup {
  mapId: string;
  mapName: string;
  playerX: number;
  playerY: number;
  facingX: number;
  facingY: number;
  globalVars: Record<string, number>;
}

export interface SaveEntitySpawnRecord {
  instanceId: string;
  name: string;
  prefabId: string;
  spriteId?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  footOffset: number;
  isSolid: boolean;
  isStatic: boolean;
  through?: boolean;
  tags: string[];
  behaviorId: string;
  selfSwitches: Record<string, boolean>;
  localNumbers: Record<string, number>;
  localStrings: Record<string, string>;
  pointLight?: PointLightConfig;
  enemyAi?: EnemyAiConfig;
  lootTable?: LootDropTable;
}

export interface SaveEntityStateRecord {
  instanceId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  through?: boolean;
  aiPhase2Active?: boolean;
  selfSwitches: Record<string, boolean>;
  localNumbers: Record<string, number>;
  localStrings: Record<string, string>;
}

export interface SaveEntityStateGroup {
  spawnedEntities: SaveEntitySpawnRecord[];
  destroyedEntityIds: string[];
  entityStates: SaveEntityStateRecord[];
}

export interface SaveCharacterSnapshot {
  id: string;
  name: string;
  titleClass: string;
  level: number;
  exp: number;
  nextLevelExp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  mat: number;
  spd: number;
  luk: number;
  weaponName: string;
  armorName: string;
  accessoryName: string;
  equippedGear?: {
    weapon?: EquipmentInstanceData | null;
    armor?: EquipmentInstanceData | null;
    accessory?: EquipmentInstanceData | null;
  };
  spriteId: string;
  bio: string;
}

export interface SaveCharacterStateGroup {
  partyOrder: string[];
  characters: SaveCharacterSnapshot[];
}

export interface SaveEquippedGear {
  weaponName: string;
  armorName: string;
  accessoryName: string;
  equippedGear?: {
    weapon?: EquipmentInstanceData | null;
    armor?: EquipmentInstanceData | null;
    accessory?: EquipmentInstanceData | null;
  };
}

export interface SaveInventoryStateGroup {
  items: GameItemEntry[];
  gold: number;
  equippedByCharacter: Record<string, SaveEquippedGear>;
  unlockedRecipeIds?: string[];
}

export interface SaveQuestStateGroup {
  quests: GameQuestEntry[];
}

export interface SaveEventStateGroup {
  globalSwitches: Record<string, boolean>;
  selfSwitches: Record<string, Record<string, boolean>>;
}

export interface SavePluginStateGroup {
  pluginData: Record<string, string>;
}

export interface SaveCheckpointRecord {
  mapId: string;
  x: number;
  y: number;
}

export interface SavePlayStateGroup {
  playSeconds: number;
  timerVisible: boolean;
  timerSeconds: number;
  timerRunning: boolean;
  skillCooldowns: Record<string, number>;
  checkpoint?: SaveCheckpointRecord | null;
  weatherOverrideId?: string;
}

export interface RuntimeSaveSlot {
  schemaVersion?: number;
  slotIndex: number;
  savedAt: string;
  mapId: string;
  mapName: string;
  playerX: number;
  playerY: number;
  hp: number;
  mp: number;
  gold: number;
  level: number;
  playSeconds: number;
  inventory: GameItemEntry[];
  quests: GameQuestEntry[];
  globalSwitches: Record<string, boolean>;
  globalVars: Record<string, number>;
  selfSwitches?: Record<string, Record<string, boolean>>;
  pluginData?: Record<string, string>;
  worldState?: SaveWorldStateGroup;
  entityState?: SaveEntityStateGroup;
  characterState?: SaveCharacterStateGroup;
  inventoryState?: SaveInventoryStateGroup;
  questState?: SaveQuestStateGroup;
  eventState?: SaveEventStateGroup;
  pluginState?: SavePluginStateGroup;
  playState?: SavePlayStateGroup;
}

export interface ProjectWorkspaceState {
  schemaVersion?: number;
  folderName: string;
  projectName: string;
  activeMapId: string;
  maps: MapData[];
  behaviors: Record<string, BehaviorData>;
  commonEvents: CommonEventData[];
  jsonScripts: JsonScriptAsset[];
  database: CustomDatabaseData;
  systemUi: SystemUiConfig;
  gameSystem?: GameSystemConfig;
  tilesets: TilesetData[];
  termTypes: TermTypeConfig;
  sprites: Sprite2DAsset[];
  iconSheet: IconSheetConfig;
  clips: AnimationClipMeta[];
  dashPlugin: DashPluginConfig;
  pluginsConfig?: PluginsConfigState;
  vfxPackages?: ExternalVfxSkillPackage[];
  particleSystem?: ParticleSystemState;
  localization?: LocalizationData;
}

export type ParticlePresetCategory =
  | 'fire'
  | 'magic'
  | 'shake'
  | 'tint'
  | 'transfer'
  | 'weather'
  | 'custom';

export type ParticleBlendMode = 'normal' | 'lighter';

export type ParticleShape =
  | 'circle'
  | 'spark'
  | 'ring'
  | 'diamond'
  | 'line'
  | 'snowflake'
  | 'leaf';

export type ParticleEmitterMode =
  | 'point'
  | 'ring'
  | 'area_fullscreen'
  | 'directional_cone';

export interface ParticlePresetConfig {
  id: string;
  name: string;
  category: ParticlePresetCategory;
  description: string;
  emitterMode: ParticleEmitterMode;
  emissionRate: number;
  burstCount: number;
  loop: boolean;
  duration: number;
  maxParticles: number;
  spawnRadius: number;
  lifetimeMin: number;
  lifetimeMax: number;
  speedMin: number;
  speedMax: number;
  angleMin: number;
  angleMax: number;
  gravityX: number;
  gravityY: number;
  drag: number;
  turbulence: number;
  rotationSpeed: number;
  shape: ParticleShape;
  blendMode: ParticleBlendMode;
  sizeStart: number;
  sizeEnd: number;
  alphaStart: number;
  alphaEnd: number;
  colorStart: string;
  colorMid: string;
  colorEnd: string;
  sfxPath?: string;
  emitLight?: boolean;
  lightColor?: string;
  lightRadius?: number;
  lightIntensity?: number;
  screenShake: {
    enabled: boolean;
    power: number;
    speed: number;
    duration: number;
  };
  screenTint: {
    enabled: boolean;
    color: string;
    intensity: number;
    duration: number;
  };
  screenFlash: {
    enabled: boolean;
    color: string;
    intensity: number;
    duration: number;
  };
  transferEffect: {
    style:
      | 'none'
      | 'fade_black'
      | 'fade_white'
      | 'iris_vortex'
      | 'pixel_wipe'
      | 'portal_flash';
    duration: number;
    color: string;
  };
}

export interface ParticleSystemState {
  presets: ParticlePresetConfig[];
  activeWeatherPresetId: string;
  transferPresetId: string;
}

export interface ProjectFolderSummary {
  folderName: string;
  folderPath: string;
  projectName: string;
  mapCount: number;
  updatedAt: string;
  tree: string[];
}

export interface ExternalMapLayerDto {
  id: string;
  name: string;
  visible: boolean;
  hasCollision: boolean;
  autoTile: boolean;
  tiles: number[];
}

export interface ExternalSpawnPointDto {
  id: string;
  name: string;
  kind: 'player' | 'enemy' | 'npc' | 'chest' | 'portal' | string;
  x: number;
  y: number;
  width: number;
  height: number;
  tags: string[];
  behaviorId: string;
  metadata: Record<string, string>;
}

export interface ExternalCollisionZoneDto {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isSolid: boolean;
  isTrigger: boolean;
  tag: string;
}

export interface ExternalMapPackage {
  schemaVersion: string;
  assetType: 'ExternalMapPackage';
  mapId: string;
  mapName: string;
  gridWidth: number;
  gridHeight: number;
  tileSize: number;
  tilesetImagePath: string;
  tilesetColumns: number;
  tilesetRows: number;
  backgroundColor: string;
  gravity: { x: number; y: number };
  layers: ExternalMapLayerDto[];
  spawns: ExternalSpawnPointDto[];
  colliders: ExternalCollisionZoneDto[];
  camera?: MapCameraConfig;
}

export interface ExternalVfxSkillPackage {
  schemaVersion: string;
  assetType: 'ExternalVfxSkillPackage';
  skillId: string;
  skillName: string;
  skillType: string;
  element: string;
  mpCost: number;
  cooldownSeconds: number;
  iconIndex: number;
  description: string;
  spriteSheetPath: string;
  animation: {
    frameWidth: number;
    frameHeight: number;
    columns: number;
    rows: number;
    startFrame: number;
    endFrame: number;
    fps: number;
    loop: boolean;
    blendMode: 'Alpha' | 'Additive' | string;
  };
  particles: {
    enabled: boolean;
    burstCount: number;
    lifetimeSeconds: number;
    speedMin: number;
    speedMax: number;
    sizeMin: number;
    sizeMax: number;
    spreadDegrees: number;
    gravityY: number;
    startColor: string;
    endColor: string;
  };
  hitbox: {
    shape: 'Circle' | 'AABB' | string;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    radius: number;
    projectileSpeed: number;
    rangePx: number;
    knockback: number;
  };
  damage: {
    baseDamage: number;
    formula: string;
    critRateBonus: number;
    hitDelaySeconds: number;
    screenShakePower: number;
    flashColor: string;
  };
  audio: {
    castSfxPath: string;
    impactSfxPath: string;
    volume: number;
  };
  triggerCommands: Array<{
    type: string;
    parameters: Record<string, string>;
  }>;
}


