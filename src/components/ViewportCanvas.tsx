import React, { useEffect, useRef, useState } from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import {
  AnimationClipMeta,
  AnimationPosition,
  BehaviorData,
  CommonEventData,
  CustomDatabaseData,
  DashPluginConfig,
  EditorMode,
  EntityInstanceData,
  EventCommand,
  ForegroundFogConfig,
  GameCharacterConfig,
  GameItemEntry,
  GameMenuSectionId,
  GameQuestEntry,
  GameSystemConfig,
  JsonScriptAsset,
  MapData,
  PREFAB_PALETTE,
  PaintTool,
  EnemyAiConfig,
  LootDropTable,
  ParallaxLayerConfig,
  ParticleSystemState,
  PhysicsBodyConfig,
  PluginsConfigState,
  PointLightConfig,
  RuntimeSaveSlot,
  SaveCheckpointRecord,
  SaveEntitySpawnRecord,
  SaveEntityStateRecord,
  SaveEquippedGear,
  Sprite2DAsset,
  SystemUiConfig,
  TermTypeConfig,
  TileItemConfig,
  TilesetData,
} from '../types/engine';
import { resolveTilesetImageSrc } from '../utils/tilesetHelpers';
import {
  DEFAULT_LOOT_TABLE,
  resolveFogLayer,
  resolveHudConfig,
  resolveMapAudio,
  resolveMapCamera,
  resolveMapLighting,
  resolveParticleSystem,
} from '../data/initialProject';
import { evaluateFormula } from '../utils/phase2Helpers';
import { webAudioManager } from '../utils/audioManager';
import { apiFetch } from '../utils/apiClient';
import { ParticleRuntime } from '../utils/particleEngine';
import { resolveWeatherPresetById } from '../utils/environmentPresets';
import { buildCollisionGrid, evaluateLootDrops, findAStarPath } from '../utils/aiPathfinding';
import {
  COMPANION_CLASS_PROFILES,
  TacticalEnemyActor,
  resolveCompanionClassFromCharacter,
  resolveEnemyAiSettings,
  stepCompanionClassAi,
  stepEnemyTacticalAi,
} from '../utils/tacticalAi';
import {
  evaluateIntegratedCombatHit,
  evaluateLootDropsWithFormulas,
  inferSkillTagsFromLegacySkill,
  resolveSkillTagScaling,
} from '../utils/skillTagSystem';
import {
  ActiveStatusInstance,
  CombatAiClass,
  CompanionAiTactic,
  SkillStatusApplication,
} from '../types/engine';
import {
  ComboDirectorState,
  RuntimeLayerState,
  WorldHitboxShape,
  createComboDirectorState,
  createRuntimeLayerStates,
  evaluateActiveHitboxCues,
  selectCombatTargets,
  stepComboDirector,
  stepRuntimeLayerStates,
  toCanvasCompositeOperation,
  triggerComboInput,
} from '../utils/combatSystem';
import {
  MotionInputTracker,
  resolveMapPhysicsMode,
  resolvePushboxes,
  stepBeltScroller25D,
  stepEntityFsm,
  stepPlatformerBody,
} from '../utils/physicsCore';
import {
  FloatingCombatText,
  FloatingCombatTextKind,
  createFloatingCombatText,
  drawFloatingCombatTexts,
  stepFloatingCombatTexts,
} from '../utils/floatingText';
import {
  addItemToInventory,
  executeCraftRecipe,
  resolveCraftableItemCatalog,
  resolveCraftingRecipeCatalog,
} from '../utils/craftingSystem';
import {
  attemptEquipmentEnchant,
  equipmentInstanceToItemEntry,
  formatEquipmentDisplayName,
  resolveCharacterCombatProfile,
  resolveEquipmentTemplateCatalog,
  rollEquipmentInstance,
} from '../utils/equipmentSystem';
import {
  constrainPlayerInRollingCamera,
  isScrollLoopAxisX,
  isScrollLoopAxisY,
  renderMapMinimap,
  stepMapCamera,
  wrapCoord,
} from '../utils/mapHelpers';
import {
  aggregateStatusModifiers,
  applyStatusEffect,
  breakStatusesOnDamage,
  cureStatusEffects,
  findStatusEffectDefinition,
  isStatusTriggerChanceHit,
  resolveStatusEffectCatalog,
  stepEntityStatusEffects,
} from '../utils/statusEffects';
import { CustomHudOverlay, InGameMenuOverlay, StartScreenOverlay } from './InGameOverlays';

export interface CanvasContextPayload {
  clientX: number;
  clientY: number;
  worldX: number;
  worldY: number;
  col: number;
  row: number;
  hitEntity: EntityInstanceData | null;
}

interface ViewportCanvasProps {
  map: MapData;
  allMaps: MapData[];
  behaviors: Record<string, BehaviorData>;
  commonEvents: CommonEventData[];
  jsonScripts: JsonScriptAsset[];
  database: CustomDatabaseData;
  tiles: TileItemConfig[];
  activeTileset?: TilesetData | null;
  sprites: Sprite2DAsset[];
  clips?: AnimationClipMeta[];
  systemUi: SystemUiConfig;
  gameSystem: GameSystemConfig;
  activeFolderName: string;
  terms: TermTypeConfig['terms'];
  dashPlugin: DashPluginConfig;
  pluginsConfig?: PluginsConfigState;
  particleSystem?: ParticleSystemState;
  mode: EditorMode;
  paintTool: PaintTool;
  selectedLayerIdx: number;
  selectedTileId: number;
  selectedPrefabId: string;
  selectedEntityId: string | null;
  isPlaying: boolean;
  onUpdateSystemUi: (patch: Partial<SystemUiConfig>) => void;
  onStopPlaytest: () => void;
  onPaintTile: (col: number, row: number, erase?: boolean) => void;
  onFloodFill: (col: number, row: number) => void;
  onSelectEntity: (id: string | null) => void;
  onPlaceEntity: (x: number, y: number) => void;
  onMoveEntity: (id: string, x: number, y: number) => void;
  onContextMenuCanvas: (payload: CanvasContextPayload) => void;
  onDoubleClickEntity: (entityId: string) => void;
  onDoubleClickScreen: () => void;
}

interface ActiveAnimPlayback {
  clip: AnimationClipMeta;
  elapsed: number;
  lastTriggeredFrame: number;
  hitIds: Set<string>;
  hitTargetsByCue: Map<string, Set<string>>;
  triggeredCues: Set<string>;
  triggeredVfxCues: Set<string>;
  layers: RuntimeLayerState[];
  activeCueShapes: WorldHitboxShape[];
  comboDamageMult: number;
  dirX: number;
  dirY: number;
  activeHitbox: { x: number; y: number; w: number; h: number } | null;
  hitboxTimer: number;
  positionOverride?: AnimationPosition;
  hueOverride?: number;
  dealDamage?: boolean;
  targetEntityId?: string;
}

interface RuntimeEnt {
  instanceId: string;
  name: string;
  prefabId: string;
  spriteId?: string;
  isRuntimeSpawned?: boolean;
  through?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  footOffset: number;
  pointLight?: PointLightConfig;
  enemyAi?: EnemyAiConfig;
  lootTable?: LootDropTable;
  aiTimer?: number;
  aiCooldown?: number;
  aiTargetPos?: { x: number; y: number } | null;
  aiPhase2Active?: boolean;
  aiEvadeCdTimer?: number;
  aiEvadeBurstTimer?: number;
  aiEvadeVx?: number;
  aiEvadeVy?: number;
  aiRetreatBurstTimer?: number;
  aiTelegraphTimer?: number;
  aiAmbushTriggered?: boolean;
  aiAggroAlertTimer?: number;
  aiCounterTimer?: number;
  aiFlankSign?: number;
  companionConfig?: {
    isPet: boolean;
    combatClass: CombatAiClass;
    tactic: CompanionAiTactic;
    preferredRange: number;
    healThresholdPercent: number;
    skillCooldown: number;
    atk: number;
    mat: number;
    spd: number;
    slotIndex: number;
    badgeColor: string;
  };
  hiddenByAnimTimer?: number;
  vfxFlashColor?: string;
  vfxFlashAlpha?: number;
  isSolid: boolean;
  isStatic: boolean;
  tags: string[];
  behaviorId: string;
  localVars: Record<string, number | string | boolean>;
  selfSwitches: Record<string, boolean>;
  cooldownReset: number;
  destroyed?: boolean;
  invulnTimer: number;
  moveQueue: { action: string; value: number }[];
  activeAnim?: ActiveAnimPlayback | null;
  z?: number;
  vz?: number;
  facingX?: -1 | 1;
  grounded?: boolean;
  coyoteTimer?: number;
  jumpBufferTimer?: number;
  airJumpsUsed?: number;
  hitstunTimer?: number;
  blockstunTimer?: number;
  isGuarding?: boolean;
  fsmStateId?: string;
  fsmElapsed?: number;
  physicsBody?: PhysicsBodyConfig;
  statuses?: ActiveStatusInstance[];
}

interface ExecutionFrame {
  commands: EventCommand[];
  pc: number;
  self: RuntimeEnt;
  other: RuntimeEnt | null;
  localArgs: Record<string, string>;
  labels: Record<string, number>;
  isLoop?: boolean;
  remainingLoops?: number;
}

interface LiveDebugSnapshot {
  mapId: string;
  mapName: string;
  camX: number;
  camY: number;
  switches: Record<string, boolean>;
  vars: Record<string, number>;
  entities: Array<{
    instanceId: string;
    name: string;
    x: number;
    y: number;
    tags: string[];
    selfSwitches: Record<string, boolean>;
  }>;
}

const MAX_CALL_STACK_DEPTH = 32;
const MAX_LOOP_ITERATIONS = 1000;

function computeAutoTileMask(
  tiles: number[],
  w: number,
  h: number,
  col: number,
  row: number,
  tileId: number
): number {
  const same = (c: number, r: number) =>
    c >= 0 && c < w && r >= 0 && r < h && tiles[r * w + c] === tileId;
  let mask = 0;
  if (same(col, row - 1)) mask |= 1;
  if (same(col + 1, row)) mask |= 2;
  if (same(col, row + 1)) mask |= 4;
  if (same(col - 1, row)) mask |= 8;
  return mask;
}

function drawSprite2D(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite2DAsset,
  x: number,
  y: number,
  w: number,
  h: number,
  flashWhite = false
) {
  const pw = w / sprite.width;
  const ph = h / sprite.height;
  for (let r = 0; r < sprite.height; r++) {
    for (let c = 0; c < sprite.width; c++) {
      const col = sprite.pixels[r * sprite.width + c];
      if (!col) continue;
      ctx.fillStyle = flashWhite ? '#ffffff' : col;
      ctx.fillRect(x + c * pw, y + r * ph, Math.ceil(pw), Math.ceil(ph));
    }
  }
}

function isConfinedJsonPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, '/').trim();
  if (!normalized || normalized.startsWith('/') || normalized.includes('..')) {
    return false;
  }
  return normalized.startsWith('data/') && normalized.endsWith('.json');
}

function parseHexColorRgb(hex: string): [number, number, number] {
  const clean = (hex || '#ffffff').replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  const full = clean.padEnd(6, 'f').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 255,
    Number.isFinite(g) ? g : 255,
    Number.isFinite(b) ? b : 255,
  ];
}

function rgbaStr(hex: string, alpha: number): string {
  const [r, g, b] = parseHexColorRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function drawParallaxBackdrop(
  ctx: CanvasRenderingContext2D,
  layers: ParallaxLayerConfig[] | undefined,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  elapsed: number
) {
  if (!layers || layers.length === 0) return;
  for (const px of layers) {
    if (!px.enabled) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0.02, Math.min(1, px.opacity));
    const scrollOffX = camX * px.scrollX + elapsed * px.autoScrollX;
    const scrollOffY = camY * px.scrollY + elapsed * px.autoScrollY + px.yOffset;
    const bandH = viewH * Math.max(0.35, Math.min(1.5, px.heightScale || 1));

    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, px.colorA || '#0b1623');
    grad.addColorStop(1, px.colorB || '#16352e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.fillStyle = px.colorB || '#16352e';
    if (px.style === 'Stars') {
      ctx.fillStyle = '#e2e8f0';
      for (let i = 0; i < 42; i++) {
        const sx = (((i * 97 - scrollOffX * 0.4) % viewW) + viewW) % viewW;
        const sy = (((i * 53 - scrollOffY * 0.2) % (bandH * 0.7)) + bandH * 0.7) % (bandH * 0.7);
        const tw = 1 + (Math.sin(elapsed * 2.5 + i) * 0.5 + 0.5) * 1.2;
        ctx.fillRect(sx, sy, tw, tw);
      }
    } else if (px.style === 'Clouds') {
      const span = 180;
      const start = Math.floor(scrollOffX / span) - 1;
      const count = Math.ceil(viewW / span) + 3;
      for (let i = 0; i < count; i++) {
        const cx = (start + i) * span - scrollOffX;
        const cy = 54 + ((start + i) % 3) * 34 - (scrollOffY % 40);
        ctx.beginPath();
        ctx.ellipse(cx + 60, cy, 56, 18, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 95, cy - 8, 38, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (px.style === 'Mountains') {
      const span = 160;
      const start = Math.floor(scrollOffX / span) - 1;
      const count = Math.ceil(viewW / span) + 3;
      ctx.beginPath();
      ctx.moveTo(0, viewH);
      for (let i = 0; i <= count; i++) {
        const idx = start + i;
        const x = idx * span - scrollOffX;
        const peak = viewH * 0.42 + (Math.abs((idx * 37) % 5) * 18);
        ctx.lineTo(x + span * 0.5, peak);
        ctx.lineTo(x + span, viewH * 0.76);
      }
      ctx.lineTo(viewW + span, viewH);
      ctx.closePath();
      ctx.fill();
    } else if (px.style === 'CavernMist') {
      const span = 128;
      const start = Math.floor(scrollOffX / span) - 1;
      const count = Math.ceil(viewW / span) + 3;
      for (let i = 0; i < count; i++) {
        const idx = start + i;
        const x = idx * span - scrollOffX;
        const wCol = 26 + Math.abs((idx * 19) % 18);
        ctx.fillRect(x, 0, wCol, viewH);
      }
    } else {
      // Forest canopy silhouettes
      const span = 84;
      const start = Math.floor(scrollOffX / span) - 1;
      const count = Math.ceil(viewW / span) + 3;
      for (let i = 0; i < count; i++) {
        const idx = start + i;
        const cx = idx * span - scrollOffX;
        const topY = viewH * 0.46 + (Math.abs((idx * 23) % 4) * 14);
        ctx.beginPath();
        ctx.moveTo(cx + span * 0.5, topY);
        ctx.lineTo(cx + span * 0.95, viewH);
        ctx.lineTo(cx + span * 0.05, viewH);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawTileCell(
  ctx: CanvasRenderingContext2D,
  def: TileItemConfig | undefined,
  px: number,
  py: number,
  ts: number,
  elapsed: number,
  layer: MapData['layers'][number],
  col: number,
  row: number,
  mapWidth: number,
  mapHeight: number,
  tileId: number,
  tilesetVisual?: { img: HTMLImageElement; tileSize: number; columns: number } | null
) {
  let drewImage = false;
  if (
    tilesetVisual &&
    tilesetVisual.img.complete &&
    tilesetVisual.img.naturalWidth > 0 &&
    tileId >= 0
  ) {
    const srcTs = Math.max(8, tilesetVisual.tileSize);
    const cols = Math.max(
      1,
      Math.floor(tilesetVisual.img.naturalWidth / srcTs) || tilesetVisual.columns || 1
    );
    const sx = (tileId % cols) * srcTs;
    const sy = Math.floor(tileId / cols) * srcTs;
    if (
      sx + srcTs <= tilesetVisual.img.naturalWidth &&
      sy + srcTs <= tilesetVisual.img.naturalHeight
    ) {
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tilesetVisual.img, sx, sy, srcTs, srcTs, px, py, ts, ts);
      ctx.imageSmoothingEnabled = prevSmooth;
      drewImage = true;
    }
  }

  if (!drewImage) {
    let fill = def?.color ?? '#475569';
    if (def?.animated) {
      const palette =
        def.animColors && def.animColors.length > 0
          ? def.animColors
          : [def.color, def.borderColor || def.color];
      const fps = Math.max(0.5, def.animFps ?? 3);
      const frameIdx = Math.floor(elapsed * fps) % palette.length;
      fill = palette[frameIdx] ?? def.color;
    }

    ctx.fillStyle = fill;
    ctx.fillRect(px, py, ts, ts);
  }

  if (def?.animated) {
    const waveShift = ((elapsed * 14 + col * 5 + row * 3) % Math.max(6, ts - 8));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(px + 3 + (waveShift % 6), py + ts * 0.35, Math.max(6, ts * 0.36), 2);
    ctx.fillRect(px + ts * 0.42 - (waveShift % 5), py + ts * 0.68, Math.max(5, ts * 0.3), 2);
  }

  if (layer.autoTileEnabled && def && !drewImage) {
    const mask = computeAutoTileMask(layer.tiles, mapWidth, mapHeight, col, row, tileId);
    ctx.fillStyle = def.borderColor;
    if ((mask & 1) === 0) ctx.fillRect(px, py, ts, 3);
    if ((mask & 2) === 0) ctx.fillRect(px + ts - 3, py, 3, ts);
    if ((mask & 4) === 0) ctx.fillRect(px, py + ts - 3, ts, 3);
    if ((mask & 8) === 0) ctx.fillRect(px, py, 3, ts);
  }
}

function drawForegroundFogLayer(
  ctx: CanvasRenderingContext2D,
  fogInput: ForegroundFogConfig | undefined,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  elapsed: number
) {
  const fog = resolveFogLayer(fogInput);
  if (!fog.enabled || fog.opacity <= 0.005) return;

  ctx.save();
  if (fog.style === 'Sunbeams') {
    ctx.globalCompositeOperation = 'lighter';
    const drift = (elapsed * fog.speedX - camX * 0.25) % 180;
    for (let i = -2; i < 6; i++) {
      const bx = i * 180 + drift;
      const g = ctx.createLinearGradient(bx, 0, bx + 110, viewH);
      g.addColorStop(0, rgbaStr(fog.color, fog.opacity * 0.75));
      g.addColorStop(1, rgbaStr(fog.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 76, 0);
      ctx.lineTo(bx + 210, viewH);
      ctx.lineTo(bx + 100, viewH);
      ctx.closePath();
      ctx.fill();
    }
  } else if (fog.style === 'CaveVignette') {
    const g = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.24,
      viewW * 0.5,
      viewH * 0.5,
      Math.hypot(viewW, viewH) * 0.58
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, rgbaStr(fog.color || '#020617', Math.min(0.88, fog.opacity * 1.45)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
  } else if (fog.style === 'RainHaze') {
    const g = ctx.createLinearGradient(0, 0, 0, viewH);
    g.addColorStop(0, rgbaStr(fog.color, fog.opacity * 0.65));
    g.addColorStop(1, rgbaStr(fog.color, fog.opacity * 0.2));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
  } else {
    // DriftingMist
    const span = 240;
    const dx = ((elapsed * fog.speedX - camX * 0.45) % span + span) % span;
    const dy = ((elapsed * fog.speedY - camY * 0.25) % 140 + 140) % 140;
    for (let r = -1; r < 5; r++) {
      for (let c = -1; c < 5; c++) {
        const cx = c * span + dx;
        const cy = r * 140 + dy;
        const rad = 115 * (fog.scale || 1);
        const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, rad);
        g.addColorStop(0, rgbaStr(fog.color, fog.opacity));
        g.addColorStop(1, rgbaStr(fog.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function render2DLightingPass(
  ctx: CanvasRenderingContext2D,
  lightCanvas: HTMLCanvasElement,
  map: MapData,
  lights: Array<{ x: number; y: number; color: string; radius: number; intensity: number }>,
  viewW: number,
  viewH: number
) {
  const lit = resolveMapLighting(map.lighting);
  if (!lit.enabled) return;

  if (lightCanvas.width !== viewW || lightCanvas.height !== viewH) {
    lightCanvas.width = Math.max(1, viewW);
    lightCanvas.height = Math.max(1, viewH);
  }
  const lctx = lightCanvas.getContext('2d');
  if (!lctx) return;

  lctx.save();
  lctx.clearRect(0, 0, viewW, viewH);
  if (lit.ambientAlpha > 0.01) {
    lctx.fillStyle = rgbaStr(lit.ambientColor, lit.ambientAlpha);
    lctx.fillRect(0, 0, viewW, viewH);

    // Cut radial light holes out of darkness lightmap
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const r = Math.max(12, l.radius);
      const grad = lctx.createRadialGradient(l.x, l.y, r * 0.08, l.x, l.y, r);
      grad.addColorStop(0, `rgba(0,0,0,${Math.max(0.15, Math.min(1, l.intensity))})`);
      grad.addColorStop(0.55, `rgba(0,0,0,${Math.max(0.08, Math.min(0.65, l.intensity * 0.5))})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(l.x, l.y, r, 0, Math.PI * 2);
      lctx.fill();
    }
  }
  lctx.restore();

  if (lit.ambientAlpha > 0.01) {
    ctx.drawImage(lightCanvas, 0, 0);
  }

  // Soft additive light bloom halos
  const bloom = lit.shaderGlowMultiplier ?? 1.0;
  if (bloom > 0.05 && lights.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const r = Math.max(16, l.radius * 0.92);
      const alpha = Math.min(0.45, l.intensity * 0.22 * bloom);
      if (alpha <= 0.008) continue;
      const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, r);
      g.addColorStop(0, rgbaStr(l.color, alpha));
      g.addColorStop(1, rgbaStr(l.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export const ViewportCanvas: React.FC<ViewportCanvasProps> = ({
  map,
  allMaps,
  behaviors,
  commonEvents,
  jsonScripts,
  database,
  tiles,
  activeTileset = null,
  sprites,
  clips = [],
  systemUi,
  gameSystem,
  activeFolderName,
  terms,
  dashPlugin,
  particleSystem,
  pluginsConfig,
  mode,
  paintTool,
  selectedTileId,
  selectedEntityId,
  isPlaying,
  onUpdateSystemUi,
  onStopPlaytest,
  onPaintTile,
  onFloodFill,
  onSelectEntity,
  onPlaceEntity,
  onMoveEntity,
  onContextMenuCanvas,
  onDoubleClickEntity,
  onDoubleClickScreen,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  if (!lightCanvasRef.current && typeof document !== 'undefined') {
    lightCanvasRef.current = document.createElement('canvas');
  }
  const [tilesetReadyTick, setTilesetReadyTick] = useState(0);
  const tilesetVisualRef = useRef<{
    img: HTMLImageElement;
    tileSize: number;
    columns: number;
  } | null>(null);

  const tilesetImageSrc = resolveTilesetImageSrc(activeFolderName, activeTileset);

  useEffect(() => {
    if (!tilesetImageSrc || typeof Image === 'undefined') {
      tilesetVisualRef.current = null;
      setTilesetReadyTick((v) => v + 1);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const srcTs = Math.max(8, activeTileset?.tileSize || 32);
      tilesetVisualRef.current = {
        img,
        tileSize: srcTs,
        columns: Math.max(1, Math.floor(img.naturalWidth / srcTs) || activeTileset?.columns || 1),
      };
      setTilesetReadyTick((v) => v + 1);
    };
    img.onerror = () => {
      if (!cancelled) {
        tilesetVisualRef.current = null;
        setTilesetReadyTick((v) => v + 1);
      }
    };
    img.src = tilesetImageSrc;
    return () => {
      cancelled = true;
    };
  }, [tilesetImageSrc, activeTileset?.tileSize, activeTileset?.columns]);

  const [hoverInfo, setHoverInfo] = useState<{
    col: number;
    row: number;
    x: number;
    y: number;
  } | null>(null);
  const isPointerDownRef = useRef(false);
  const draggingEntityRef = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const canvasW = map.width * map.tileSize;
  const canvasH = map.height * map.tileSize;
  const playViewW = isPlaying ? Math.min(800, canvasW) : canvasW;
  const playViewH = isPlaying ? Math.min(544, canvasH) : canvasH;

  const [playPhase, setPlayPhase] = useState<'title' | 'playing'>('title');
  const playPhaseRef = useRef<'title' | 'playing'>('title');
  playPhaseRef.current = playPhase;
  const [titleSubModal, setTitleSubModal] = useState<'load' | 'setting' | null>(null);
  const [inGameMenuOpen, setInGameMenuOpen] = useState(false);
  const [menuInitialTab, setMenuInitialTab] = useState<GameMenuSectionId>('character');
  const [craftingStationFilter, setCraftingStationFilter] = useState<string>('Any');
  const [skillCooldowns, setSkillCooldowns] = useState<Record<number, number>>({});
  const skillCooldownsRef = useRef<Record<number, number>>({});
  const [playResetSeq, setPlayResetSeq] = useState(0);
  const [runtimeCharacters, setRuntimeCharacters] = useState<GameCharacterConfig[]>(() =>
    JSON.parse(JSON.stringify(gameSystem.characters))
  );
  const [runtimeInventory, setRuntimeInventory] = useState<GameItemEntry[]>(() =>
    JSON.parse(JSON.stringify(gameSystem.startingItems))
  );
  const [runtimeQuests, setRuntimeQuests] = useState<GameQuestEntry[]>(() =>
    JSON.parse(JSON.stringify(gameSystem.quests))
  );
  const [textSpeed, setTextSpeed] = useState<'Normal' | 'Fast' | 'Instant'>(
    gameSystem.settingsConfig.defaultTextSpeed
  );
  const [saveSlots, setSaveSlots] = useState<(RuntimeSaveSlot | null)[]>([]);
  const saveSlotsRef = useRef<(RuntimeSaveSlot | null)[]>([]);
  saveSlotsRef.current = saveSlots;

  const [showDebugOverlay, setShowDebugOverlay] = useState(false);
  const showDebugOverlayRef = useRef(false);
  showDebugOverlayRef.current = showDebugOverlay;
  const [showMinimap, setShowMinimap] = useState(false);
  const showMinimapRef = useRef(false);
  showMinimapRef.current = showMinimap;
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportScrollRef = useRef<HTMLDivElement | null>(null);
  const playMinimapSnapshotRef = useRef<{
    map: MapData;
    entities: Array<{ x: number; y: number; width: number; height: number; tags: string[] }>;
    cameraRect: { x: number; y: number; w: number; h: number } | null;
  } | null>(null);
  const [minimapMeta, setMinimapMeta] = useState<{
    mapId: string;
    mapName: string;
    width: number;
    height: number;
  }>({ mapId: map.id, mapName: map.name, width: map.width, height: map.height });
  const [debugTab, setDebugTab] = useState<'switches' | 'vars' | 'entities'>('switches');
  const [debugSnapshot, setDebugSnapshot] = useState<LiveDebugSnapshot | null>(null);
  const [dbgNewSwitch, setDbgNewSwitch] = useState('door_opened');
  const [dbgNewVarKey, setDbgNewVarKey] = useState('bonus_score');
  const [dbgNewVarVal, setDbgNewVarVal] = useState('100');

  const hudConfig = resolveHudConfig(gameSystem.hud);

  const loadSaveSlotsFromStorage = () => {
    const slots: (RuntimeSaveSlot | null)[] = [];
    for (let i = 0; i < gameSystem.saveConfig.maxSlots; i++) {
      try {
        const raw = localStorage.getItem(`makerforge_save_${activeFolderName}_slot_${i}`);
        slots.push(raw ? (JSON.parse(raw) as RuntimeSaveSlot) : null);
      } catch {
        slots.push(null);
      }
    }
    setSaveSlots(slots);

    // Sync any native/disk saves from backend project saves/ directory
    apiFetch(`/api/projects/${encodeURIComponent(activeFolderName)}/saves`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { slots?: (RuntimeSaveSlot | null)[] } | null) => {
        if (!data?.slots || !Array.isArray(data.slots)) return;
        setSaveSlots((prev) =>
          Array.from({ length: gameSystem.saveConfig.maxSlots }, (_, idx) => {
            const diskSlot = data.slots?.[idx] ?? null;
            const localSlot = prev[idx] ?? null;
            if (!diskSlot) return localSlot;
            if (!localSlot) return diskSlot;
            return Date.parse(diskSlot.savedAt) >= Date.parse(localSlot.savedAt)
              ? diskSlot
              : localSlot;
          })
        );
      })
      .catch(() => {
        // Ignore offline/network sync failures cleanly
      });
  };

  useEffect(() => {
    webAudioManager.setMasterVolumes(systemUi.bgmVolume, systemUi.sfxVolume);
  }, [systemUi.bgmVolume, systemUi.sfxVolume]);

  useEffect(() => {
    return () => {
      webAudioManager.stopSceneAudio();
    };
  }, []);

  useEffect(() => {
    if (isPlaying) {
      webAudioManager.setActiveFolder(activeFolderName);
      webAudioManager.setMasterVolumes(systemUi.bgmVolume, systemUi.sfxVolume);
      const startTitle = gameSystem.startScreen.enabled;
      setPlayPhase(startTitle ? 'title' : 'playing');
      setTitleSubModal(null);
      setInGameMenuOpen(false);
      setMenuInitialTab(gameSystem.menuSections.find((s) => s.enabled)?.id ?? 'character');
      skillCooldownsRef.current = {};
      setSkillCooldowns({});
      const clonedChars = (JSON.parse(JSON.stringify(gameSystem.characters)) as GameCharacterConfig[]).map((c) => ({
        ...c,
        exp: c.exp ?? 0,
        nextLevelExp: c.nextLevelExp ?? Math.max(100, c.level * 100),
        accessoryName: c.accessoryName ?? 'None',
      }));
      setRuntimeCharacters(clonedChars);
      setRuntimeInventory(JSON.parse(JSON.stringify(gameSystem.startingItems)));
      setRuntimeQuests(JSON.parse(JSON.stringify(gameSystem.quests)));
      setTextSpeed(gameSystem.settingsConfig.defaultTextSpeed);
      loadSaveSlotsFromStorage();
      if (startTitle) {
        webAudioManager.stopBgs();
        webAudioManager.playBgm('assets/audio/bgm/title_theme.wav', 0.65, 0.5);
      } else {
        webAudioManager.applySceneAudio(resolveMapAudio(map.audio));
      }
    } else {
      webAudioManager.stopSceneAudio();
      setTitleSubModal(null);
      setInGameMenuOpen(false);
      setShowDebugOverlay(false);
      setDebugSnapshot(null);
    }
  }, [isPlaying]);

  const [hudState, setHudState] = useState({
    hp: systemUi.startingHp,
    maxHp: gameSystem.characters[0]?.maxHp ?? Math.max(100, systemUi.startingHp),
    mp: gameSystem.characters[0]?.mp ?? 45,
    maxMp: gameSystem.characters[0]?.maxMp ?? 45,
    gold: systemUi.startingGold,
    mapName: map.name,
    playSeconds: 0,
    dashUnlocked: dashPlugin.unlockedAtStart,
    dashCd: 0,
    timerVisible: false,
    timerSeconds: 0,
    log: '',
    statuses: [] as ActiveStatusInstance[],
  });

  const [dialogue, setDialogue] = useState<{
    speaker: string;
    text: string;
    shownChars: number;
    position: 'Top' | 'Middle' | 'Bottom';
  } | null>(null);
  const [choicesUi, setChoicesUi] = useState<{
    prompt: string;
    labels: string[];
    selectedIdx: number;
  } | null>(null);
  const [numberUi, setNumberUi] = useState<{
    varKey: string;
    digits: number;
    buffer: string;
  } | null>(null);
  const [scrollingText, setScrollingText] = useState<{
    text: string;
    y: number;
  } | null>(null);
  const [screenFx, setScreenFx] = useState<{
    flashColor: string;
    flashAlpha: number;
    tintColor: string;
    tintAlpha: number;
  }>({ flashColor: '#ffffff', flashAlpha: 0, tintColor: '#000000', tintAlpha: 0 });

  const playPausedRef = useRef(false);
  playPausedRef.current = playPhase === 'title' || inGameMenuOpen;

  const textSpeedRef = useRef<'Normal' | 'Fast' | 'Instant'>(textSpeed);
  textSpeedRef.current = textSpeed;

  const runtimeCharactersRef = useRef<GameCharacterConfig[]>(runtimeCharacters);
  runtimeCharactersRef.current = runtimeCharacters;
  const runtimeInventoryRef = useRef<GameItemEntry[]>(runtimeInventory);
  runtimeInventoryRef.current = runtimeInventory;
  const runtimeQuestsRef = useRef<GameQuestEntry[]>(runtimeQuests);
  runtimeQuestsRef.current = runtimeQuests;

  const uiBridgeRef = useRef<{
    advanceDialogue: () => void;
    chooseBranch: (idx: number) => void;
    submitNumber: (val: number) => void;
    dismissScrolling: () => void;
  } | null>(null);

  const runtimeActionsRef = useRef<{
    useItem: (itemId: string) => void;
    equipItem: (itemId: string, charIndex?: number) => { success: boolean; message: string };
    unequipSlot: (slot: 'weapon' | 'armor' | 'accessory', charIndex?: number) => void;
    enchantItem: (
      target:
        | { kind: 'bag'; itemId: string }
        | { kind: 'equipped'; slot: 'weapon' | 'armor' | 'accessory'; charIndex: number },
      opts?: { useProtectionSeal?: boolean; useBlessedScroll?: boolean }
    ) => { success: boolean; message: string };
    craftRecipe: (recipeId: string) => { success: boolean; message: string };
    castSkill: (skillId: string) => void;
    triggerSkillSlot: (slotIndex: number) => void;
    saveToSlot: (slotIdx: number) => void;
    loadFromSlot: (slot: RuntimeSaveSlot) => void;
    toggleGlobalSwitch: (key: string, nextVal?: boolean) => void;
    setGlobalVar: (key: string, val: number) => void;
    toggleSelfSwitch: (instanceId: string, key: 'A' | 'B' | 'C' | 'D') => void;
    moveEntity: (instanceId: string, x: number, y: number) => void;
    destroyEntity: (instanceId: string) => void;
    refreshDebugSnapshot: () => void;
  } | null>(null);

  // Editor render loop (supports Parallax, Animated Tiles, Y-Sort, Foreground Fog, and 2D Lighting live preview)
  useEffect(() => {
    if (isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const hasAnimatedTiles = tiles.some((t) => t.animated);
    const hasLiveAtmosphere =
      hasAnimatedTiles ||
      Boolean(map.fogLayer?.enabled) ||
      Boolean(map.lighting?.enabled) ||
      Boolean(map.parallaxLayers?.some((p) => p.enabled && Math.abs(p.autoScrollX) > 0.1));

    const drawEditorFrame = (elapsedSec: number) => {
      ctx.fillStyle = map.backgroundColor ?? '#0f1624';
      ctx.fillRect(0, 0, canvasW, canvasH);
      const ts = map.tileSize;

      drawParallaxBackdrop(ctx, map.parallaxLayers, 0, 0, canvasW, canvasH, elapsedSec);

      const drawSingleLayer = (layer: MapData['layers'][number]) => {
        for (let r = 0; r < map.height; r++) {
          for (let c = 0; c < map.width; c++) {
            const tileId = layer.tiles[r * map.width + c];
            if (tileId < 0) continue;
            const def = tiles.find((t) => t.id === tileId);
            const px = c * ts;
            const py = r * ts;
            drawTileCell(
              ctx,
              def,
              px,
              py,
              ts,
              elapsedSec,
              layer,
              c,
              r,
              map.width,
              map.height,
              tileId,
              tilesetVisualRef.current
            );
            if (mode === 'physics' && layer.hasCollision && def && !def.passable) {
              ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
              ctx.lineWidth = 1;
              ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2);
            }
          }
        }
      };

      const drawEditorEntity = (ent: EntityInstanceData) => {
        const pDef = PREFAB_PALETTE.find((p) => p.prefabId === ent.prefabId);
        const sprite = sprites.find((s) => s.id === ent.spriteId);
        const w = ent.physicsOverride.width;
        const h = ent.physicsOverride.height;

        if (sprite) {
          drawSprite2D(ctx, sprite, ent.x, ent.y, w, h);
        } else {
          ctx.fillStyle = pDef?.color ?? '#f97316';
          ctx.fillRect(ent.x, ent.y, w, h);
        }

        if (mode === 'physics') {
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(
            ent.x + ent.physicsOverride.offsetX,
            ent.y + ent.physicsOverride.offsetY,
            w,
            h
          );
        }

        if (ent.instanceId === selectedEntityId) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2;
          ctx.strokeRect(ent.x - 3, ent.y - 3, w + 6, h + 6);
        }

        if (ent.pointLight?.enabled) {
          ctx.fillStyle = ent.pointLight.color || '#fb923c';
          ctx.beginPath();
          ctx.arc(ent.x + w * 0.5 + ent.pointLight.offsetX, ent.y + h * 0.5 + ent.pointLight.offsetY, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(ent.name, ent.x, ent.y - 6);
      };

      const visibleLayers = map.layers.filter((l) => l.visible);
      const groundLayers = visibleLayers.filter((l) => (l.renderPass ?? 'Ground') === 'Ground');
      const ySortLayers = visibleLayers.filter((l) => l.renderPass === 'YSort');
      const overheadLayers = visibleLayers.filter((l) => l.renderPass === 'Overhead');

      for (const layer of groundLayers) drawSingleLayer(layer);

      if (map.ySortEnabled !== false && ySortLayers.length > 0) {
        const queue: Array<{ sortY: number; draw: () => void }> = [];
        for (const layer of ySortLayers) {
          const yBias = layer.ySortOffset ?? 0;
          for (let r = 0; r < map.height; r++) {
            for (let c = 0; c < map.width; c++) {
              const tileId = layer.tiles[r * map.width + c];
              if (tileId < 0) continue;
              const def = tiles.find((t) => t.id === tileId);
              const px = c * ts;
              const py = r * ts;
              queue.push({
                sortY: (r + 1) * ts + yBias,
                draw: () => {
                  drawTileCell(
                    ctx,
                    def,
                    px,
                    py,
                    ts,
                    elapsedSec,
                    layer,
                    c,
                    r,
                    map.width,
                    map.height,
                    tileId,
                    tilesetVisualRef.current
                  );
                  if (mode === 'physics' && layer.hasCollision && def && !def.passable) {
                    ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2);
                  }
                },
              });
            }
          }
        }
        for (const ent of map.entities) {
          queue.push({
            sortY: ent.y + ent.physicsOverride.height + (ent.footOffset ?? 0) + ent.layerOrder * 0.001,
            draw: () => drawEditorEntity(ent),
          });
        }
        queue.sort((a, b) => a.sortY - b.sortY);
        for (const item of queue) item.draw();
      } else {
        for (const layer of ySortLayers) drawSingleLayer(layer);
        const sortedEntities = [...map.entities].sort((a, b) =>
          map.ySortEnabled !== false
            ? a.y + a.physicsOverride.height + (a.footOffset ?? 0) - (b.y + b.physicsOverride.height + (b.footOffset ?? 0))
            : a.layerOrder - b.layerOrder
        );
        for (const ent of sortedEntities) drawEditorEntity(ent);
      }

      for (const layer of overheadLayers) drawSingleLayer(layer);

      drawForegroundFogLayer(ctx, map.fogLayer, 0, 0, canvasW, canvasH, elapsedSec);

      if (map.lighting?.enabled && lightCanvasRef.current) {
        const lit = resolveMapLighting(map.lighting);
        const edLights: Array<{ x: number; y: number; color: string; radius: number; intensity: number }> = [];
        const pl = map.entities.find((e) => e.tags.includes('player'));
        if (pl && lit.playerLight.enabled) {
          const flick =
            1 -
            Math.abs(Math.sin(elapsedSec * lit.playerLight.flickerSpeed)) *
              lit.playerLight.flickerAmount;
          edLights.push({
            x: pl.x + pl.physicsOverride.width * 0.5 + lit.playerLight.offsetX,
            y: pl.y + pl.physicsOverride.height * 0.5 + lit.playerLight.offsetY,
            color: lit.playerLight.color,
            radius: lit.playerLight.radius * flick,
            intensity: lit.playerLight.intensity,
          });
        }
        for (const ent of map.entities) {
          if (ent.pointLight?.enabled) {
            const plCfg = ent.pointLight;
            const flick =
              1 - Math.abs(Math.sin(elapsedSec * plCfg.flickerSpeed + ent.x)) * plCfg.flickerAmount;
            edLights.push({
              x: ent.x + ent.physicsOverride.width * 0.5 + plCfg.offsetX,
              y: ent.y + ent.physicsOverride.height * 0.5 + plCfg.offsetY,
              color: plCfg.color,
              radius: plCfg.radius * flick,
              intensity: plCfg.intensity,
            });
          }
        }
        render2DLightingPass(ctx, lightCanvasRef.current, map, edLights, canvasW, canvasH);
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      for (let c = 0; c <= map.width; c++) {
        ctx.beginPath();
        ctx.moveTo(c * ts + 0.5, 0);
        ctx.lineTo(c * ts + 0.5, canvasH);
        ctx.stroke();
      }
      for (let r = 0; r <= map.height; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * ts + 0.5);
        ctx.lineTo(canvasW, r * ts + 0.5);
        ctx.stroke();
      }

      if (hoverInfo && mode === 'map') {
        const def = tiles.find((t) => t.id === selectedTileId);
        ctx.strokeStyle = paintTool === 'eraser' ? '#ef4444' : def?.color ?? '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(hoverInfo.col * ts + 1, hoverInfo.row * ts + 1, ts - 2, ts - 2);
      }
    };

    if (!hasLiveAtmosphere) {
      drawEditorFrame(0);
      return;
    }

    let rafId = 0;
    const t0 = performance.now();
    let lastDraw = 0;
    const step = (now: number) => {
      if (now - lastDraw >= 32) {
        lastDraw = now;
        drawEditorFrame((now - t0) / 1000);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    map,
    tiles,
    sprites,
    mode,
    paintTool,
    selectedTileId,
    selectedEntityId,
    hoverInfo,
    isPlaying,
    canvasW,
    canvasH,
    tilesetReadyTick,
  ]);

  // Keep Editor / Playtest Minimap overlay updated cleanly
  useEffect(() => {
    if (!showMinimap) return;
    const mCanvas = minimapCanvasRef.current;
    const mCtx = mCanvas?.getContext('2d');
    if (!mCtx) return;

    if (isPlaying && playMinimapSnapshotRef.current) {
      const snap = playMinimapSnapshotRef.current;
      renderMapMinimap({
        ctx: mCtx,
        map: snap.map,
        tiles,
        tilesetVisual: tilesetVisualRef.current,
        entities: snap.entities,
        cameraRect: snap.cameraRect,
      });
      return;
    }

    setMinimapMeta((prev) =>
      prev.mapId === map.id &&
      prev.mapName === map.name &&
      prev.width === map.width &&
      prev.height === map.height
        ? prev
        : { mapId: map.id, mapName: map.name, width: map.width, height: map.height }
    );

    const scrollEl = viewportScrollRef.current;
    const drawEditorMinimap = () => {
      const camRect = scrollEl
        ? {
            x: scrollEl.scrollLeft,
            y: scrollEl.scrollTop,
            w: Math.min(canvasW, scrollEl.clientWidth || canvasW),
            h: Math.min(canvasH, scrollEl.clientHeight || canvasH),
          }
        : { x: 0, y: 0, w: canvasW, h: canvasH };

      renderMapMinimap({
        ctx: mCtx,
        map,
        tiles,
        tilesetVisual: tilesetVisualRef.current,
        entities: map.entities.map((ent) => ({
          x: ent.x,
          y: ent.y,
          width: ent.physicsOverride.width,
          height: ent.physicsOverride.height,
          tags: ent.tags,
          selected: ent.instanceId === selectedEntityId,
        })),
        cameraRect: camRect,
      });
    };

    drawEditorMinimap();
    if (!scrollEl) return;
    scrollEl.addEventListener('scroll', drawEditorMinimap, { passive: true });
    return () => scrollEl.removeEventListener('scroll', drawEditorMinimap);
  }, [
    showMinimap,
    isPlaying,
    map,
    tiles,
    selectedEntityId,
    canvasW,
    canvasH,
    tilesetReadyTick,
  ]);

  // Live Playtest Simulation + Stack-Based CoroutineInterpreter
  useEffect(() => {
    if (!isPlaying) {
      setDialogue(null);
      setChoicesUi(null);
      setNumberUi(null);
      setScrollingText(null);
      setScreenFx({ flashColor: '#ffffff', flashAlpha: 0, tintColor: '#000000', tintAlpha: 0 });
      return;
    }

    let activeMap = map;
    let initialEntityIds = new Set<string>(activeMap.entities.map((e) => e.instanceId));
    const destroyedInitialEntityIds = new Set<string>();

    const toRuntime = (m: MapData): RuntimeEnt[] => {
      initialEntityIds = new Set<string>(m.entities.map((e) => e.instanceId));
      destroyedInitialEntityIds.clear();
      return m.entities.map((e) => ({
        instanceId: e.instanceId,
        name: e.name,
        prefabId: e.prefabId,
        spriteId: e.spriteId,
        isRuntimeSpawned: false,
        through: false,
        x: e.x,
        y: e.y,
        vx: 0,
        vy: 0,
        width: e.physicsOverride.width,
        height: e.physicsOverride.height,
        offsetX: e.physicsOverride.offsetX,
        offsetY: e.physicsOverride.offsetY,
        footOffset: e.footOffset ?? 0,
        pointLight: e.pointLight ? { ...e.pointLight } : undefined,
        enemyAi: e.enemyAi ? { ...e.enemyAi } : undefined,
        lootTable: e.lootTable ? { ...e.lootTable } : undefined,
        aiTimer: 0,
        aiCooldown: 0,
        aiTargetPos: null,
        aiPhase2Active: false,
        aiEvadeCdTimer: 0,
        aiEvadeBurstTimer: 0,
        aiEvadeVx: 0,
        aiEvadeVy: 0,
        aiRetreatBurstTimer: 0,
        aiTelegraphTimer: 0,
        aiAmbushTriggered: false,
        aiAggroAlertTimer: 0,
        aiCounterTimer: 0,
        aiFlankSign: e.instanceId.charCodeAt(e.instanceId.length - 1) % 2 === 0 ? 1 : -1,
        isSolid: e.physicsOverride.isSolid,
        isStatic: e.physicsOverride.isStatic,
        tags: [...e.tags],
        behaviorId: e.behaviorId,
        localVars: {
          ...e.initialLocalVars,
          _spawnX: e.x,
          _spawnY: e.y,
        },
        selfSwitches: {},
        cooldownReset: Number(e.initialLocalVars.cooldown ?? 1.8) || 1.8,
        invulnTimer: 0,
        moveQueue: [],
        activeAnim: null,
        z: 0,
        vz: 0,
        facingX: 1,
        grounded: true,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        airJumpsUsed: 0,
        hitstunTimer: 0,
        blockstunTimer: 0,
        isGuarding: false,
        fsmStateId: behaviors[e.behaviorId]?.stateMachine?.entryStateId,
        fsmElapsed: 0,
        physicsBody: { ...e.physicsOverride },
      }));
    };

    const spawnPartyAndPetCompanions = (entities: RuntimeEnt[], m: MapData) => {
      const pl = entities.find((e) => e.tags.includes('player') && !e.destroyed);
      if (!pl) return;
      const partyCfg = gameSystem.partyAiConfig;
      const deployParty = partyCfg?.deployPartyCompanions !== false;
      const maxAllies = Math.max(0, partyCfg?.maxActiveAllies ?? 3);
      const followDist = Math.max(36, partyCfg?.followDistance ?? 54);
      const chars = runtimeCharactersRef.current.length > 0 ? runtimeCharactersRef.current : gameSystem.characters;
      let slotIndex = 0;

      if (deployParty && maxAllies > 0) {
        const allyChars = chars
          .filter((ch, idx) => (idx > 0 || ch.roleType === 'Ally') && ch.aiEnabled !== false)
          .slice(0, maxAllies);
        for (const ch of allyChars) {
          const cid = `ally_${ch.id}`;
          if (entities.some((e) => e.instanceId === cid)) continue;
          const combatClass = resolveCompanionClassFromCharacter(ch);
          const prof = COMPANION_CLASS_PROFILES[combatClass];
          const isPetRole = ch.roleType === 'Pet' || prof.isPet;
          const ang = (slotIndex + 1) * 1.4;
          const spawnX = Math.max(0, Math.min(m.width * m.tileSize - 28, pl.x + Math.cos(ang) * followDist));
          const spawnY = Math.max(0, Math.min(m.height * m.tileSize - 28, pl.y + Math.sin(ang) * followDist));
          entities.push({
            instanceId: cid,
            name: ch.name,
            prefabId: isPetRole ? 'prefab_pet' : 'prefab_ally',
            spriteId: ch.spriteId || pl.spriteId,
            isRuntimeSpawned: true,
            through: false,
            x: spawnX,
            y: spawnY,
            vx: 0,
            vy: 0,
            width: isPetRole ? 22 : 28,
            height: isPetRole ? 22 : 28,
            offsetX: 0,
            offsetY: 0,
            footOffset: 0,
            isSolid: false,
            isStatic: false,
            tags: isPetRole ? ['ally', 'pet'] : ['ally'],
            behaviorId: '',
            localVars: {
              hp: Math.max(1, ch.hp || ch.maxHp),
              max_hp: Math.max(1, ch.maxHp),
            },
            selfSwitches: {},
            cooldownReset: 0,
            invulnTimer: 0,
            moveQueue: [],
            activeAnim: null,
            aiCooldown: 0.4,
            z: 0,
            vz: 0,
            facingX: 1,
            grounded: true,
            physicsBody: {
              ...(pl.physicsBody ?? {
                colliderType: 'AABB',
                width: 28,
                height: 28,
                radius: 14,
                offsetX: 0,
                offsetY: 0,
                gravityScale: 1,
                isSolid: false,
                isStatic: false,
              }),
              isSolid: false,
              isStatic: false,
              width: isPetRole ? 22 : 28,
              height: isPetRole ? 22 : 28,
            },
            companionConfig: {
              isPet: isPetRole,
              combatClass,
              tactic: ch.aiTactic ?? prof.defaultTactic,
              preferredRange: ch.preferredRange ?? prof.preferredRange,
              healThresholdPercent: ch.healThresholdPercent ?? prof.healThresholdPercent,
              skillCooldown: ch.skillCooldown ?? prof.skillCooldown,
              atk: Math.max(4, ch.atk || 16),
              mat: Math.max(4, ch.mat || 16),
              spd: Math.max(4, ch.spd || 16),
              slotIndex,
              badgeColor: prof.badgeColor,
            },
          });
          slotIndex++;
        }
      }

      const pets = (gameSystem.pets ?? []).filter((p) => p.autoDeploy !== false);
      for (const pet of pets) {
        const pid = `pet_${pet.id}`;
        if (entities.some((e) => e.instanceId === pid)) continue;
        const prof = COMPANION_CLASS_PROFILES[pet.combatClass] ?? COMPANION_CLASS_PROFILES.PetStriker;
        const ang = (slotIndex + 1) * 1.65;
        const spawnX = Math.max(0, Math.min(m.width * m.tileSize - 22, pl.x + Math.cos(ang) * (followDist * 0.8)));
        const spawnY = Math.max(0, Math.min(m.height * m.tileSize - 22, pl.y + Math.sin(ang) * (followDist * 0.8)));
        entities.push({
          instanceId: pid,
          name: pet.name,
          prefabId: 'prefab_pet',
          spriteId: pet.spriteId || sprites[0]?.id,
          isRuntimeSpawned: true,
          through: false,
          x: spawnX,
          y: spawnY,
          vx: 0,
          vy: 0,
          width: 22,
          height: 22,
          offsetX: 0,
          offsetY: 0,
          footOffset: 0,
          isSolid: false,
          isStatic: false,
          tags: ['ally', 'pet'],
          behaviorId: '',
          localVars: {
            hp: Math.max(1, pet.hp || pet.maxHp || 80),
            max_hp: Math.max(1, pet.maxHp || 80),
          },
          selfSwitches: {},
          cooldownReset: 0,
          invulnTimer: 0,
          moveQueue: [],
          activeAnim: null,
          aiCooldown: 0.35,
          z: 0,
          vz: 0,
          facingX: 1,
          grounded: true,
          physicsBody: {
            ...(pl.physicsBody ?? {
              colliderType: 'AABB',
              width: 22,
              height: 22,
              radius: 11,
              offsetX: 0,
              offsetY: 0,
              gravityScale: 1,
              isSolid: false,
              isStatic: false,
            }),
            isSolid: false,
            isStatic: false,
            width: 22,
            height: 22,
          },
          companionConfig: {
            isPet: true,
            combatClass: pet.combatClass,
            tactic: pet.tactic ?? prof.defaultTactic,
            preferredRange: pet.preferredRange || prof.preferredRange,
            healThresholdPercent: pet.healThresholdPercent || prof.healThresholdPercent,
            skillCooldown: pet.skillCooldown || prof.skillCooldown,
            atk: Math.max(4, pet.atk || 16),
            mat: Math.max(4, pet.mat || 16),
            spd: Math.max(4, pet.spd || 22),
            slotIndex,
            badgeColor: prof.badgeColor,
          },
        });
        slotIndex++;
      }
    };

    let collisionGrid = buildCollisionGrid(activeMap);
    let runtimeEntities = toRuntime(activeMap);
    spawnPartyAndPetCompanions(runtimeEntities, activeMap);
    const jsonCache = new Map<string, JsonScriptAsset>();
    for (const s of jsonScripts) {
      if (isConfinedJsonPath(s.filePath)) jsonCache.set(s.filePath, s);
    }

    const globalSwitches: Record<string, boolean> = {};
    const initLeadProfile = resolveCharacterCombatProfile(
      runtimeCharactersRef.current[0] ?? gameSystem.characters[0]
    );
    let maxHpCap = Math.max(initLeadProfile.maxHp, systemUi.startingHp);
    let maxMpCap = initLeadProfile.maxMp;
    const globalVars: Record<string, number> = {
      player_hp: systemUi.startingHp,
      player_mp: gameSystem.characters[0]?.mp ?? 45,
      gold: systemUi.startingGold,
      dash_unlocked: dashPlugin.unlockedAtStart ? 1 : 0,
      dash_speed: dashPlugin.defaultSpeed,
      dash_cooldown: dashPlugin.defaultCooldown,
    };
    let playSeconds = 0;
    const startPlayer = runtimeEntities.find((e) => e.tags.includes('player'));
    let checkpoint: SaveCheckpointRecord | null = {
      mapId: activeMap.id,
      x: startPlayer?.x ?? 96,
      y: startPlayer?.y ?? 168,
    };

    const callStack: ExecutionFrame[] = [];
    let waitTimer = 0;
    let waitFrames = 0;
    let dialogueState: {
      speaker: string;
      text: string;
      progress: number;
      speed: number;
      position: 'Top' | 'Middle' | 'Bottom';
    } | null = null;
    let choiceState: {
      prompt: string;
      branches: { label: string; commands: EventCommand[] }[];
      selectedIdx: number;
      frame: ExecutionFrame;
    } | null = null;
    let inputState: { varKey: string; digits: number; buffer: string } | null = null;
    let scrollState: { text: string; y: number; speed: number } | null = null;
    let flashColor = '#ffffff';
    let flashAlpha = 0;
    let tintColor = '#000000';
    let tintAlpha = 0;
    let shakeTimer = 0;
    let shakePower = 0;
    let timerVisible = false;
    let timerRunning = false;
    let timerSeconds = 0;

    let dashTimer = 0;
    let dashActiveTimer = 0;
    let dashDirX = 1;
    let dashDirY = 0;
    let hitstopTimer = 0;
    let jumpQueued = false;
    let runGunCooldown = 0;
    const pressedInputsThisFrame = new Set<string>();
    const motionTracker = new MotionInputTracker(0.45);
    const comboState: ComboDirectorState = createComboDirectorState();
    let camX = 0;
    let camY = 0;
    let camTargetX = 0;
    let camTargetY = 0;

    const startEntityClipAnim = (
      ent: RuntimeEnt,
      clip: AnimationClipMeta,
      dirX: number,
      dirY: number,
      comboDamageMult = 1,
      opts?: {
        positionOverride?: AnimationPosition;
        hueOverride?: number;
        dealDamage?: boolean;
        targetEntityId?: string;
      }
    ) => {
      ent.activeAnim = {
        clip,
        elapsed: 0,
        lastTriggeredFrame: clip.startFrame - 1,
        hitIds: new Set<string>(),
        hitTargetsByCue: new Map<string, Set<string>>(),
        triggeredCues: new Set<string>(),
        triggeredVfxCues: new Set<string>(),
        layers: createRuntimeLayerStates(clip),
        activeCueShapes: [],
        comboDamageMult,
        dirX,
        dirY,
        activeHitbox: null,
        hitboxTimer: 0,
        positionOverride: opts?.positionOverride,
        hueOverride: opts?.hueOverride,
        dealDamage: opts?.dealDamage ?? true,
        targetEntityId: opts?.targetEntityId,
      };
    };

    const floatingTexts: FloatingCombatText[] = [];
    const spawnFloatingCombatText = (
      target: Pick<RuntimeEnt, 'x' | 'y' | 'width' | 'height'> | null | undefined,
      text: string,
      kind: FloatingCombatTextKind,
      opts?: { colorOverride?: string; strokeColorOverride?: string; prefix?: string }
    ) => {
      if (!target) return;
      floatingTexts.push(
        createFloatingCombatText({
          x: target.x + target.width * 0.5,
          y: target.y - 6,
          text,
          kind,
          colorOverride: opts?.colorOverride,
          strokeColorOverride: opts?.strokeColorOverride,
          prefix: opts?.prefix,
        })
      );
      if (floatingTexts.length > 96) {
        floatingTexts.splice(0, floatingTexts.length - 96);
      }
    };

    const statusCatalog = resolveStatusEffectCatalog(gameSystem, database);

    const getEntityStatuses = (ent: RuntimeEnt): ActiveStatusInstance[] => {
      if (!ent.statuses) ent.statuses = [];
      return ent.statuses;
    };

    const getEntityCombatStats = (ent: RuntimeEnt, fallbackAtk = 18, fallbackMat = 16) => {
      if (ent.tags.includes('player')) {
        const lead = gameSystem.characters[0];
        return {
          atk: lead?.atk ?? 22,
          mat: lead?.mat ?? 24,
          def: lead?.def ?? 12,
          hp: Math.max(0, Number(globalVars.player_hp ?? 100)),
          maxHp: Math.max(1, maxHpCap),
          level: lead?.level ?? 1,
        };
      }
      if (ent.companionConfig) {
        return {
          atk: ent.companionConfig.atk,
          mat: ent.companionConfig.mat,
          def: 10,
          hp: Math.max(1, Number(ent.localVars.hp ?? 80)),
          maxHp: Math.max(1, Number(ent.localVars.max_hp ?? 80)),
          level: gameSystem.characters[0]?.level ?? 1,
        };
      }
      const curHp = Math.max(0, Number(ent.localVars.hp ?? 80));
      const maxHp = Math.max(80, Number(ent.localVars.max_hp ?? curHp));
      return {
        atk: Number(ent.localVars.atk ?? fallbackAtk),
        mat: Number(ent.localVars.mat ?? fallbackMat),
        def: Number(ent.localVars.def ?? 8),
        hp: curHp,
        maxHp,
        level: Number(ent.localVars.level ?? 1),
      };
    };

    const defeatEnemyWithLoot = (target: RuntimeEnt) => {
      target.destroyed = true;
      const lead = runtimeCharactersRef.current[0] ?? gameSystem.characters[0];
      const leadProfile = resolveCharacterCombatProfile(lead);
      const rarityMult = target.enemyAi?.enemyType === 'Boss' ? 1.5 : 1.0;
      const loot = evaluateLootDropsWithFormulas(
        target.lootTable ?? DEFAULT_LOOT_TABLE,
        gameSystem.formulas,
        leadProfile.luk,
        lead?.level ?? 1,
        rarityMult
      );
      globalVars.gold = (globalVars.gold ?? 0) + loot.gold;
      if (loot.items.length > 0) {
        const itemCatalog = resolveCraftableItemCatalog(
          gameSystem,
          database,
          runtimeInventoryRef.current
        );
        const equipCatalog = resolveEquipmentTemplateCatalog(gameSystem, database);
        let nextInv = runtimeInventoryRef.current;
        for (const drop of loot.items) {
          const matchedTpl = equipCatalog.find((t) => t.id === drop.itemId);
          if (matchedTpl) {
            for (let q = 0; q < drop.quantity; q++) {
              const rolled = rollEquipmentInstance(matchedTpl, {
                initialEnchant: Math.random() < 0.25 ? 1 : 0,
              });
              nextInv = addItemToInventory(nextInv, equipmentInstanceToItemEntry(rolled), 1);
            }
          } else {
            const itemDef = itemCatalog.find((it) => it.id === drop.itemId) ?? {
              id: drop.itemId,
              name: drop.itemName,
              category: 'Consumable' as const,
              quantity: 1,
              healHp: 25,
              healMp: 0,
              price: 25,
              description: `Dropped by ${target.name}.`,
            };
            nextInv = addItemToInventory(nextInv, itemDef, drop.quantity);
          }
        }
        runtimeInventoryRef.current = nextInv;
        setRuntimeInventory(nextInv);
      }
      webAudioManager.playSfx('assets/audio/sfx/coin.wav', 0.85);
      const itemStr =
        loot.items.length > 0
          ? ` + [${loot.items.map((i) => `${i.quantity}x ${i.itemName}`).join(', ')}]`
          : '';
      lastLog = `Defeated ${target.name} (+${loot.gold} Gold${itemStr})`;
    };

    const inflictStatusOnEntity = (
      target: RuntimeEnt | null | undefined,
      statusId: string,
      opts?: {
        durationTurns?: number;
        stacks?: number;
        casterAtk?: number;
        casterMat?: number;
        casterLevel?: number;
      }
    ) => {
      if (!target || target.destroyed) return false;
      const needle = statusId.toLowerCase();
      const def =
        statusCatalog.find(
          (s) => s.id === statusId || s.name.toLowerCase() === needle
        ) ?? findStatusEffectDefinition(statusId, gameSystem, database);
      if (!def) return false;
      const nextStatuses = [...getEntityStatuses(target)];
      const res = applyStatusEffect(nextStatuses, def, {
        durationTurns: opts?.durationTurns,
        stacks: opts?.stacks ?? 1,
        casterAtk: opts?.casterAtk ?? 18,
        casterMat: opts?.casterMat ?? 16,
        casterLv: opts?.casterLevel ?? 1,
      });
      target.statuses = nextStatuses;
      if (res.applied) {
        target.vfxFlashColor = def.color;
        target.vfxFlashAlpha = Math.max(target.vfxFlashAlpha ?? 0, 0.45);
        spawnFloatingCombatText(target, `${def.name.toUpperCase()}!`, 'status', {
          colorOverride: def.color,
        });
        lastLog = `${target.name}: ${def.name} (${res.instance.remainingTurns}t)`;
      }
      return res.applied;
    };

    const getTargetResistance = (target: RuntimeEnt, element: string): number => {
      const key = (element || 'Physical').trim();
      if (target.tags.includes('player')) {
        const leadProfile = resolveCharacterCombatProfile(
          runtimeCharactersRef.current[0] ?? gameSystem.characters[0]
        );
        return leadProfile.resistances?.[key] ?? gameSystem.statusDisplay.resistances?.[key] ?? 0;
      }
      const enemyRes = target.localVars?.[`res_${key.toLowerCase()}`] ?? target.localVars?.resistance;
      if (typeof enemyRes === 'number') return enemyRes;
      return gameSystem.statusDisplay.resistances?.[key] ?? 0;
    };

    const applyStatusAppsToTarget = (
      target: RuntimeEnt | null | undefined,
      apps: SkillStatusApplication[] | undefined,
      casterAtk: number,
      casterMat: number,
      casterLevel: number,
      skillElement?: string
    ) => {
      if (!target || target.destroyed || !apps || apps.length === 0) return;
      for (const app of apps) {
        const def = findStatusEffectDefinition(app.statusId, gameSystem, database);
        const statusElem = skillElement || (def?.name.toLowerCase().includes('poison') ? 'Poison' : def?.name.toLowerCase().includes('burn') ? 'Fire' : def?.name.toLowerCase().includes('freeze') ? 'Cold' : def?.name.toLowerCase().includes('stun') ? 'Lightning' : 'Physical');
        const res = getTargetResistance(target, statusElem);
        if (res >= 100) {
          spawnFloatingCombatText(target, 'RESIST', 'resist');
          continue;
        }
        const effectiveChance = app.chancePercent * (1 - res / 100);
        if (!isStatusTriggerChanceHit(effectiveChance)) continue;
        const scaledTurns = Math.max(1, Math.round((app.durationTurns ?? 3) * (1 - res / 100)));
        inflictStatusOnEntity(target, app.statusId, {
          durationTurns: scaledTurns,
          stacks: app.stacks ?? 1,
          casterAtk,
          casterMat,
          casterLevel,
        });
        spawnFloatingCombatText(target, def ? def.badge : 'STS', 'status', { colorOverride: def?.color });
      }
    };

    const applyCombatDamageToTarget = (
      target: RuntimeEnt,
      dmg: number,
      kx: number,
      ky: number,
      sourceLabel: string,
      opts?: {
        hitstopSeconds?: number;
        hitstunSeconds?: number;
        blockstunSeconds?: number;
        launchVz?: number;
        isCrit?: boolean;
        onHitStatuses?: SkillStatusApplication[];
        attackerAtk?: number;
        attackerMat?: number;
        attackerLevel?: number;
        skipBreakStatus?: boolean;
        element?: string;
      }
    ) => {
      const modeNow = resolveMapPhysicsMode(activeMap);
      const isBlocking =
        Boolean(target.isGuarding) &&
        Boolean(target.physicsBody?.canGuardBack || modeNow === 'ArenaFighter2D');

      if (isBlocking) {
        const chipDmg = Math.max(1, Math.round(dmg * 0.2));
        target.invulnTimer = 0.14;
        target.blockstunTimer = Math.max(target.blockstunTimer ?? 0, opts?.blockstunSeconds ?? 0.16);
        if (target.tags.includes('player')) {
          globalVars.player_hp = Math.max(0, Number(globalVars.player_hp ?? 100) - chipDmg);
        } else {
          target.localVars.hp = Math.max(0, Number(target.localVars.hp ?? 80) - chipDmg);
        }
        if (!target.isStatic) {
          target.vx += kx * 0.4;
        }
        spawnFloatingCombatText(target, `-${chipDmg}`, 'guard');
        hitstopTimer = Math.max(hitstopTimer, 0.03);
        webAudioManager.playSfx('assets/audio/sfx/hit.wav', 0.6);
        lastLog = `GUARDED ${sourceLabel} (-${chipDmg} Chip DMG)`;
        return;
      }

      const damageElement = opts?.element ?? (/fire/i.test(sourceLabel) ? 'Fire' : /ice|cold/i.test(sourceLabel) ? 'Cold' : /lightning|shock/i.test(sourceLabel) ? 'Lightning' : /poison|toxin/i.test(sourceLabel) ? 'Poison' : 'Physical');
      const targetRes = getTargetResistance(target, damageElement);
      if (targetRes >= 100) {
        spawnFloatingCombatText(target, 'IMMUNE', 'immune');
        lastLog = `${target.name} is immune to ${damageElement}!`;
        return;
      }

      const enemyEvadeChance = Number(target.localVars.evasion ?? (target.enemyAi as any)?.evadeChance ?? 0);
      if (!target.tags.includes('player') && sourceLabel !== 'DoT' && enemyEvadeChance > 0 && Math.random() * 100 < enemyEvadeChance) {
        spawnFloatingCombatText(target, 'EVADE', 'evade');
        lastLog = `${target.name} evaded ${sourceLabel}!`;
        return;
      }

      const targetMods = aggregateStatusModifiers(getEntityStatuses(target));
      const resMitigatedDmg = Math.max(1, Math.round(dmg * (1 - targetRes / 100)));
      const scaledDmg = Math.max(1, Math.round(resMitigatedDmg * targetMods.damageTakenMultiplier));

      target.invulnTimer = 0.25;
      target.hitstunTimer = Math.max(target.hitstunTimer ?? 0, opts?.hitstunSeconds ?? 0.22);
      if ((opts?.hitstopSeconds ?? 0) > 0) {
        hitstopTimer = Math.max(hitstopTimer, opts!.hitstopSeconds!);
      } else if (modeNow === 'ArenaFighter2D' || modeNow === 'BeltScroller25D') {
        hitstopTimer = Math.max(hitstopTimer, 0.045);
      }
      if ((opts?.launchVz ?? 0) > 0 && modeNow === 'BeltScroller25D' && !target.isStatic) {
        target.vz = Math.max(target.vz ?? 0, opts!.launchVz!);
        target.grounded = false;
      }

      if (!opts?.skipBreakStatus && (target.statuses?.length ?? 0) > 0) {
        const nextStatuses = [...getEntityStatuses(target)];
        const brokenIds = breakStatusesOnDamage(nextStatuses);
        target.statuses = nextStatuses;
        if (brokenIds.length > 0) {
          spawnFloatingCombatText(target, 'BROKEN!', 'status', { colorOverride: '#f8fafc' });
        }
      }

      if (target.tags.includes('player')) {
        const leadProfile = resolveCharacterCombatProfile(
          runtimeCharactersRef.current[0] ?? gameSystem.characters[0]
        );
        if (
          sourceLabel !== 'DoT' &&
          leadProfile.evasionBonus > 0 &&
          Math.random() * 100 < leadProfile.evasionBonus
        ) {
          spawnFloatingCombatText(target, 'DODGE!', 'guard');
          lastLog = `Dodged ${sourceLabel}!`;
          return;
        }
        const mitigatedDmg = Math.max(
          1,
          Math.round(scaledDmg * (1 - leadProfile.damageReductionPercent / 100))
        );
        const curPlayerHp = Math.max(0, Number(globalVars.player_hp ?? 100));
        globalVars.player_hp = Math.max(0, curPlayerHp - mitigatedDmg);
        if (!target.isStatic) {
          target.vx += kx;
          target.vy += ky;
        }
        spawnFloatingCombatText(target, `-${mitigatedDmg}`, 'player_damage');
        lastLog = `${sourceLabel} hit Player (-${mitigatedDmg} HP)`;
        if (opts?.onHitStatuses && (globalVars.player_hp ?? 0) > 0) {
          applyStatusAppsToTarget(
            target,
            opts.onHitStatuses,
            opts.attackerAtk ?? 16,
            opts.attackerMat ?? 16,
            opts.attackerLevel ?? 1
          );
        }
        return;
      }
      const curHp = Number(target.localVars.hp ?? 80);
      const maxHp = Math.max(80, Number(target.localVars.max_hp ?? curHp));
      target.localVars.max_hp = maxHp;
      const nextHp = Math.max(0, curHp - scaledDmg);
      target.localVars.hp = nextHp;
      if (target.tags.includes('enemy') && target.enemyAi?.counterOnHit && nextHp > 0) {
        target.aiCounterTimer = 0.55;
      }
      if (!target.isStatic) {
        target.vx += kx;
        target.vy += ky;
      }
      if (target.tags.includes('ally')) {
        spawnFloatingCombatText(target, `-${scaledDmg}`, 'player_damage');
        if (nextHp <= 0) {
          target.localVars.hp = Math.max(15, Math.round(maxHp * 0.3));
          target.invulnTimer = 2.5;
          lastLog = `${target.name} bị choáng tạm thời!`;
        } else {
          lastLog = `${sourceLabel} -> ${target.name} (-${scaledDmg} HP)`;
          if (opts?.onHitStatuses) {
            applyStatusAppsToTarget(
              target,
              opts.onHitStatuses,
              opts.attackerAtk ?? 16,
              opts.attackerMat ?? 16,
              opts.attackerLevel ?? 1
            );
          }
        }
        return;
      }
      const popupKind: FloatingCombatTextKind =
        opts?.isCrit || /crit/i.test(sourceLabel)
          ? 'crit'
          : sourceLabel === 'DoT'
            ? 'dot'
            : 'damage';
      spawnFloatingCombatText(target, `-${scaledDmg}`, popupKind);
      if (nextHp <= 0) {
        defeatEnemyWithLoot(target);
      } else {
        lastLog = `${sourceLabel} hit ${target.name} (-${scaledDmg} HP)`;
        if (opts?.onHitStatuses) {
          applyStatusAppsToTarget(
            target,
            opts.onHitStatuses,
            opts.attackerAtk ?? 20,
            opts.attackerMat ?? 20,
            opts.attackerLevel ?? 1
          );
        }
      }
    };

    const getViewSize = () => ({
      viewW: Math.min(800, activeMap.width * activeMap.tileSize),
      viewH: Math.min(544, activeMap.height * activeMap.tileSize),
      mapPixelW: activeMap.width * activeMap.tileSize,
      mapPixelH: activeMap.height * activeMap.tileSize,
    });

    const resetCameraToPlayer = () => {
      const cfg = resolveMapCamera(activeMap.camera);
      const { viewW, viewH, mapPixelW, mapPixelH } = getViewSize();
      const loopX = isScrollLoopAxisX(cfg);
      const loopY = isScrollLoopAxisY(cfg);
      const pl = runtimeEntities.find((e) => e.tags.includes('player'));
      if (pl && cfg.followTarget === 'player') {
        camTargetX = pl.x + pl.width * 0.5 - viewW * 0.5;
        camTargetY = pl.y + pl.height * 0.5 - viewH * 0.5;
      } else {
        camTargetX = 0;
        camTargetY = 0;
      }
      if (cfg.clampToMapBounds) {
        if (!loopX) {
          camTargetX = Math.max(0, Math.min(Math.max(0, mapPixelW - viewW), camTargetX));
        }
        if (!loopY) {
          camTargetY = Math.max(0, Math.min(Math.max(0, mapPixelH - viewH), camTargetY));
        }
      }
      camX = camTargetX;
      camY = camTargetY;
    };

    const updateCamera = (dt: number) => {
      const cfg = resolveMapCamera(activeMap.camera);
      const { viewW, viewH, mapPixelW, mapPixelH } = getViewSize();
      const pl = runtimeEntities.find((e) => e.tags.includes('player'));
      const stepped = stepMapCamera({
        cfg,
        camX,
        camY,
        camTargetX,
        camTargetY,
        dt,
        viewW,
        viewH,
        mapPixelW,
        mapPixelH,
        playerTargetX: pl ? pl.x + pl.width * 0.5 + dashDirX * cfg.lookAheadX : undefined,
        playerTargetY: pl ? pl.y + pl.height * 0.5 + dashDirY * cfg.lookAheadY : undefined,
      });
      camX = stepped.camX;
      camY = stepped.camY;
      camTargetX = stepped.camTargetX;
      camTargetY = stepped.camTargetY;

      const loopX = isScrollLoopAxisX(cfg);
      const loopY = isScrollLoopAxisY(cfg);
      if (pl) {
        const constrained = constrainPlayerInRollingCamera({
          cfg,
          x: pl.x,
          y: pl.y,
          width: pl.width,
          height: pl.height,
          camX: stepped.renderCamX,
          camY: stepped.renderCamY,
          viewW,
          viewH,
        });
        pl.x = constrained.x;
        pl.y = constrained.y;
      }

      if (loopX && mapPixelW > 0 && (camX >= mapPixelW || camX < 0)) {
        const shiftX = Math.floor(camX / mapPixelW) * mapPixelW;
        camX -= shiftX;
        camTargetX -= shiftX;
        if (pl) pl.x -= shiftX;
      }
      if (loopY && mapPixelH > 0 && (camY >= mapPixelH || camY < 0)) {
        const shiftY = Math.floor(camY / mapPixelH) * mapPixelH;
        camY -= shiftY;
        camTargetY -= shiftY;
        if (pl) pl.y -= shiftY;
      }
    };

    resetCameraToPlayer();

    const resolvedPs = resolveParticleSystem(particleSystem);
    const particleRuntime = new ParticleRuntime();
    let weatherOverrideId: string | null = null;
    let weatherOverrideIntensity = 1;
    {
      const initWeatherId = activeMap.weatherPresetId || resolvedPs.activeWeatherPresetId;
      const initWeather = resolveWeatherPresetById(initWeatherId, resolvedPs.presets);
      if (initWeather) {
        const { viewW, viewH } = getViewSize();
        particleRuntime.prewarmWeather(initWeather, viewW, viewH);
      }
    }

    let lastLog = `${systemUi.gameTitle} — WASD to move, E/Space to interact`;
    const keys = new Set<string>();

    const resolveArgs = (text: string, args: Record<string, string>) => {
      let out = text;
      for (const [k, v] of Object.entries(args)) {
        out = out.replaceAll(`$${k}`, v);
      }
      return out;
    };

    const pushFrame = (
      commands: EventCommand[],
      self: RuntimeEnt,
      other: RuntimeEnt | null,
      args: Record<string, string> = {},
      isLoop = false,
      remainingLoops = -1
    ) => {
      if (callStack.length >= MAX_CALL_STACK_DEPTH) {
        lastLog = `Safety: Max call stack (${MAX_CALL_STACK_DEPTH}) reached`;
        return;
      }
      const parentArgs = callStack.length > 0 ? callStack[callStack.length - 1].localArgs : {};
      const labels: Record<string, number> = {};
      commands.forEach((c, idx) => {
        if (c.type === 'Label') labels[c.labelName] = idx;
      });
      callStack.push({
        commands,
        pc: 0,
        self,
        other,
        localArgs: { ...parentArgs, ...args },
        labels,
        isLoop,
        remainingLoops,
      });
    };

    const compareNum = (a: number, b: number, op: string) => {
      switch (op) {
        case 'Equals':
          return Math.abs(a - b) < 1e-4;
        case 'NotEquals':
          return Math.abs(a - b) >= 1e-4;
        case 'Greater':
          return a > b;
        case 'GreaterOrEqual':
          return a >= b - 1e-4;
        case 'Less':
          return a < b;
        case 'LessOrEqual':
          return a <= b + 1e-4;
        default:
          return false;
      }
    };

    const evalIf = (
      cmd: Extract<EventCommand, { type: 'IfCondition' }>,
      self: RuntimeEnt,
      args: Record<string, string>
    ) => {
      if (cmd.sourceType === 'Switch') {
        const val = Boolean(globalSwitches[cmd.key]);
        const exp = cmd.compareValue.toLowerCase() === 'true';
        return cmd.operator === 'NotEquals' ? val !== exp : val === exp;
      }
      if (cmd.sourceType === 'SelfSwitch') {
        const val = Boolean(self.selfSwitches[cmd.key]);
        const exp = cmd.compareValue.toLowerCase() === 'true';
        return cmd.operator === 'NotEquals' ? val !== exp : val === exp;
      }
      if (cmd.sourceType === 'Formula') {
        const res = evaluateFormula(cmd.key, {
          'a.atk': globalVars.atk ?? 25,
          'b.def': globalVars.def ?? 10,
          'a.mat': globalVars.mat ?? 18,
          ...globalVars,
        });
        const val = res.ok ? res.value : 0;
        return compareNum(val, Number(cmd.compareValue) || 0, cmd.operator);
      }
      const actual =
        self.localVars[cmd.key] !== undefined
          ? Number(self.localVars[cmd.key])
          : globalVars[cmd.key] ?? 0;
      const rhs = Number(resolveArgs(cmd.compareValue, args)) || 0;
      return compareNum(actual, rhs, cmd.operator);
    };

    const applyMath = (cur: number, v: number, op: string) => {
      switch (op) {
        case 'Set':
          return v;
        case 'Add':
          return cur + v;
        case 'Subtract':
          return cur - v;
        case 'Multiply':
          return cur * v;
        case 'Divide':
          return Math.abs(v) < 1e-6 ? cur : cur / v;
        case 'Mod':
          return Math.abs(v) < 1e-6 ? 0 : cur % v;
        default:
          return cur;
      }
    };

    const execImmediateSingle = (
      cmd: EventCommand,
      self: RuntimeEnt,
      other: RuntimeEnt | null,
      dt: number,
      elapsed: number,
      args: Record<string, string>
    ) => {
      switch (cmd.type) {
        case 'ControlSwitches': {
          const cur = Boolean(globalSwitches[cmd.switchKey]);
          globalSwitches[cmd.switchKey] =
            cmd.operation === 'On' ? true : cmd.operation === 'Off' ? false : !cur;
          break;
        }
        case 'ControlSelfSwitch': {
          const tgt =
            cmd.targetInstanceId === 'Self'
              ? self
              : runtimeEntities.find((e) => e.instanceId === cmd.targetInstanceId);
          if (tgt) tgt.selfSwitches[cmd.key] = cmd.value;
          break;
        }
        case 'ControlVariables': {
          let operand = 0;
          if (cmd.operandType === 'DeltaTime' || cmd.value === '$deltaTime') {
            operand = dt;
          } else if (cmd.operandType === 'Random') {
            const min = cmd.randomMin ?? 1;
            const max = cmd.randomMax ?? 10;
            operand = Math.floor(Math.random() * (max - min + 1)) + min;
          } else if (cmd.operandType === 'Variable') {
            operand = globalVars[cmd.value] ?? Number(self.localVars[cmd.value] ?? 0);
          } else if (cmd.operandType === 'Database') {
            const tbl = database.tables.find((t) => t.tableId === cmd.databaseTable);
            const row = tbl?.rows.find((r) => r.id === cmd.databaseRowId);
            operand = Number(row?.values[cmd.databaseField ?? ''] ?? 0) || 0;
          } else if (cmd.operandType === 'Arg') {
            operand = Number(resolveArgs(cmd.value, args)) || 0;
          } else {
            operand = Number(cmd.value) || 0;
          }
          const resolvedKey = resolveArgs(cmd.variableKey, args);
          if (self.localVars[resolvedKey] !== undefined) {
            const prevLocal = Number(self.localVars[resolvedKey]);
            const nextLocal = applyMath(prevLocal, operand, cmd.operation);
            self.localVars[resolvedKey] = nextLocal;
            if (resolvedKey === 'hp' && nextLocal !== prevLocal) {
              const delta = Math.round(nextLocal - prevLocal);
              if (delta < 0) spawnFloatingCombatText(self, `${delta}`, 'damage');
              else if (delta > 0) spawnFloatingCombatText(self, `+${delta}`, 'heal');
            }
          } else {
            const prevGlobal = globalVars[resolvedKey] ?? 0;
            const nextGlobal = applyMath(prevGlobal, operand, cmd.operation);
            globalVars[resolvedKey] = nextGlobal;
            if (resolvedKey === 'player_hp' && nextGlobal !== prevGlobal) {
              const pl = runtimeEntities.find((e) => e.tags.includes('player'));
              const delta = Math.round(nextGlobal - prevGlobal);
              if (delta < 0) spawnFloatingCombatText(pl, `${delta}`, 'player_damage');
              else if (delta > 0) spawnFloatingCombatText(pl, `+${delta}`, 'heal');
            }
          }
          break;
        }
        case 'ControlTimer':
          if (cmd.action === 'Start') {
            timerSeconds = cmd.seconds;
            timerRunning = true;
            timerVisible = true;
          } else if (cmd.action === 'Stop') {
            timerRunning = false;
          } else {
            timerRunning = false;
            timerVisible = false;
          }
          break;
        case 'SetVelocity': {
          const tgt =
            cmd.target === 'Other'
              ? other
              : cmd.target === 'Player'
                ? runtimeEntities.find((e) => e.tags.includes('player')) ?? null
                : self;
          if (tgt) {
            if (cmd.mode === 'Impulse') {
              tgt.vx += cmd.vx;
              tgt.vy += cmd.vy;
            } else {
              tgt.vx = cmd.vx;
              tgt.vy = cmd.vy;
            }
          }
          break;
        }
        case 'TransferPlayer': {
          const nextMap = allMaps.find((m) => m.id === cmd.targetMapId);
          if (nextMap) {
            activeMap = nextMap;
            collisionGrid = buildCollisionGrid(activeMap);
            runtimeEntities = toRuntime(nextMap);
            weatherOverrideId = null;
            weatherOverrideIntensity = 1;
            floatingTexts.length = 0;
            particleRuntime.clear();
            const nextWeatherId = activeMap.weatherPresetId || resolvedPs.activeWeatherPresetId;
            const nextWeather = resolveWeatherPresetById(nextWeatherId, resolvedPs.presets);
            if (nextWeather) {
              const { viewW, viewH } = getViewSize();
              particleRuntime.prewarmWeather(nextWeather, viewW, viewH);
            }
            webAudioManager.applySceneAudio(resolveMapAudio(activeMap.audio));
          }
          const pl = runtimeEntities.find((e) => e.tags.includes('player'));
          if (pl) {
            pl.x = cmd.targetX;
            pl.y = cmd.targetY;
          }
          spawnPartyAndPetCompanions(runtimeEntities, activeMap);
          checkpoint = { mapId: activeMap.id, x: cmd.targetX, y: cmd.targetY };
          resetCameraToPlayer();
          if (cmd.useFade) {
            const txPreset = resolvedPs.presets.find((p) => p.id === resolvedPs.transferPresetId);
            const { viewW, viewH } = getViewSize();
            if (txPreset) {
              particleRuntime.triggerPreset(
                txPreset,
                pl ? pl.x + pl.width * 0.5 : viewW * 0.5,
                pl ? pl.y + pl.height * 0.5 : viewH * 0.5,
                viewW,
                viewH
              );
              if (txPreset.sfxPath) webAudioManager.playSfx(txPreset.sfxPath, 0.75);
            } else {
              flashColor = '#000000';
              flashAlpha = 0.85;
            }
          }
          lastLog = `Transferred to ${cmd.targetMapId}`;
          break;
        }
        case 'SpawnEntity': {
          const vx = Number(args.speed ?? cmd.initialVelocityX) || cmd.initialVelocityX;
          runtimeEntities.push({
            instanceId: 'spawn_' + Math.random().toString(36).slice(2, 7),
            name: cmd.prefabId || 'SpawnedEntity',
            prefabId: cmd.prefabId,
            isRuntimeSpawned: true,
            through: false,
            x: self.x + cmd.spawnOffsetX,
            y: self.y + cmd.spawnOffsetY,
            vx,
            vy: cmd.initialVelocityY,
            width: 14,
            height: 14,
            offsetX: 0,
            offsetY: 0,
            footOffset: 0,
            isSolid: false,
            isStatic: false,
            tags: ['projectile', 'hazard'],
            behaviorId: '',
            localVars: {},
            selfSwitches: {},
            cooldownReset: 0,
            invulnTimer: 0,
            moveQueue: [],
          });
          break;
        }
        case 'PlayAnimation': {
          const clip =
            clips.find((c) => c.clipId === cmd.clipId) ??
            clips.find((c) => c.clipId === 'clip_hero_slash') ??
            clips[0];
          const tgt =
            cmd.targetInstanceId === 'Player'
              ? runtimeEntities.find((e) => e.tags.includes('player'))
              : cmd.targetInstanceId === 'Self'
                ? self
                : cmd.targetInstanceId === 'Other'
                  ? other ?? self
                  : runtimeEntities.find((e) => e.instanceId === cmd.targetInstanceId) ?? self;
          if (clip && tgt) {
            startEntityClipAnim(tgt, clip, dashDirX, dashDirY, 1, {
              positionOverride: cmd.positionOverride,
              hueOverride: cmd.hueOverride,
              dealDamage: cmd.dealDamage !== false,
              targetEntityId: tgt.instanceId,
            });
          }
          break;
        }
        case 'DestroyEntity': {
          const tgt =
            cmd.targetInstanceId === 'Self'
              ? self
              : cmd.targetInstanceId === 'Other'
                ? other
                : runtimeEntities.find((e) => e.instanceId === cmd.targetInstanceId);
          if (tgt) {
            tgt.destroyed = true;
            if (initialEntityIds.has(tgt.instanceId)) {
              destroyedInitialEntityIds.add(tgt.instanceId);
            }
          }
          break;
        }
        case 'PlayBGM':
          webAudioManager.playBgm(cmd.audioId, cmd.volume ?? 0.75, 0.25);
          lastLog = `PlayBGM: ${cmd.audioId}`;
          break;
        case 'PlaySE':
          webAudioManager.playSfx(cmd.audioId, cmd.volume ?? 0.9);
          lastLog = `PlaySE: ${cmd.audioId}`;
          break;
        case 'FadeOutBGM':
          webAudioManager.fadeOutBgm(cmd.duration ?? 1.0);
          lastLog = `FadeOutBGM (${cmd.duration}s)`;
          break;
        case 'TintScreen':
          tintColor = '#000000';
          tintAlpha = 0;
          particleRuntime.triggerTint(
            cmd.color,
            cmd.intensity,
            Math.max(0, cmd.duration ?? 0.6),
            {
              hold: true,
              preset: cmd.preset ?? 'Custom',
              blendMode: cmd.blendMode ?? 'normal',
            }
          );
          lastLog =
            cmd.preset && cmd.preset !== 'Custom'
              ? `Tint: ${cmd.preset}`
              : `Tint: ${cmd.color}`;
          break;
        case 'FlashScreen':
          flashColor = cmd.color;
          flashAlpha = 0.78;
          particleRuntime.triggerFlash(cmd.color, 0.78, cmd.duration);
          break;
        case 'ShakeScreen':
          shakePower = cmd.power;
          shakeTimer = cmd.duration;
          particleRuntime.triggerShake(cmd.power, cmd.speed || 22, cmd.duration);
          break;
        case 'PlayParticleEffect': {
          const fxPreset = resolvedPs.presets.find((p) => p.id === cmd.presetId);
          if (fxPreset) {
            const { viewW, viewH, mapPixelW, mapPixelH } = getViewSize();
            const pl = runtimeEntities.find((e) => e.tags.includes('player'));
            let ox = viewW * 0.5;
            let oy = viewH * 0.5;
            if (cmd.target === 'Player' && pl) {
              ox = pl.x + pl.width * 0.5;
              oy = pl.y + pl.height * 0.5;
            } else if (cmd.target === 'Self') {
              ox = self.x + self.width * 0.5;
              oy = self.y + self.height * 0.5;
            } else if (cmd.target === 'Center') {
              ox = mapPixelW * 0.5;
              oy = mapPixelH * 0.5;
            }
            particleRuntime.triggerPreset(
              fxPreset,
              ox + cmd.offsetX,
              oy + cmd.offsetY,
              viewW,
              viewH,
              { screenSpace: cmd.target === 'Screen' || fxPreset.emitterMode === 'area_fullscreen' }
            );
            if (fxPreset.sfxPath) webAudioManager.playSfx(fxPreset.sfxPath, 0.85);
            lastLog = `VFX: ${fxPreset.name}`;
          }
          break;
        }
        case 'SetMapWeather': {
          weatherOverrideId = cmd.presetId;
          weatherOverrideIntensity =
            typeof cmd.intensity === 'number' && cmd.intensity > 0 ? cmd.intensity : 1;
          const nextWeather = resolveWeatherPresetById(cmd.presetId, resolvedPs.presets);
          if (nextWeather) {
            const { viewW, viewH } = getViewSize();
            particleRuntime.prewarmWeather(nextWeather, viewW, viewH);
            lastLog = `Weather: ${nextWeather.name}`;
          } else {
            lastLog = 'Weather Cleared';
          }
          break;
        }
        case 'SaveGame': {
          const slotIdx =
            cmd.mode === 'QuickSave'
              ? 0
              : Math.max(0, Math.min(gameSystem.saveConfig.maxSlots - 1, cmd.slotIndex || 0));
          runtimeActionsRef.current?.saveToSlot(slotIdx);
          break;
        }
        case 'LoadGame': {
          const slotIdx =
            cmd.mode === 'QuickLoad'
              ? 0
              : Math.max(0, Math.min(gameSystem.saveConfig.maxSlots - 1, cmd.slotIndex || 0));
          const slot =
            saveSlotsRef.current[slotIdx] ??
            (() => {
              try {
                const raw = localStorage.getItem(`makerforge_save_${activeFolderName}_slot_${slotIdx}`);
                return raw ? (JSON.parse(raw) as RuntimeSaveSlot) : null;
              } catch {
                return null;
              }
            })();
          if (slot) {
            runtimeActionsRef.current?.loadFromSlot(slot);
          } else {
            lastLog = `Slot ${slotIdx + 1} is empty`;
          }
          break;
        }
        case 'RunPluginCommand':
          if (cmd.commandId === 'UnlockDash') {
            globalVars.dash_unlocked = 1;
            globalVars.dash_speed =
              Number(cmd.parameters.speed ?? dashPlugin.defaultSpeed) || 460;
            globalVars.dash_cooldown =
              Number(cmd.parameters.cooldown ?? dashPlugin.defaultCooldown) || 0.75;
            webAudioManager.playSfx('assets/audio/sfx/dash.wav', 0.85);
            lastLog = 'Plugin [DashAbilityPlugin]: Dash Unlocked! Hold Shift';
          }
          break;
        case 'ApplyStatusEffect': {
          const tgt =
            cmd.target === 'Other'
              ? other
              : cmd.target === 'Player'
                ? runtimeEntities.find((e) => e.tags.includes('player')) ?? null
                : self;
          const casterStats = getEntityCombatStats(self);
          inflictStatusOnEntity(tgt, cmd.statusId, {
            durationTurns: cmd.durationTurns,
            stacks: cmd.stacks ?? 1,
            casterAtk: casterStats.atk,
            casterMat: casterStats.mat,
            casterLevel: casterStats.level,
          });
          break;
        }
        case 'CureStatusEffect': {
          const tgt =
            cmd.target === 'Other'
              ? other
              : cmd.target === 'Player'
                ? runtimeEntities.find((e) => e.tags.includes('player')) ?? null
                : self;
          if (tgt) {
            const nextStatuses = [...getEntityStatuses(tgt)];
            const curedIds = cureStatusEffects(nextStatuses, cmd.statusId || 'ALL');
            tgt.statuses = nextStatuses;
            if (curedIds.length > 0) {
              spawnFloatingCombatText(tgt, 'CURED!', 'heal');
              lastLog = `${tgt.name}: Cured status`;
            }
          }
          break;
        }
        case 'OpenCraftingMenu': {
          keys.clear();
          setCraftingStationFilter(cmd.stationFilter || 'Any');
          setMenuInitialTab('crafting');
          setInGameMenuOpen(true);
          lastLog = cmd.title || 'Opened Crafting Bench';
          break;
        }
        case 'CraftItem': {
          const reps = Math.max(1, Math.min(20, Math.round(cmd.count ?? 1)));
          for (let ci = 0; ci < reps; ci++) {
            const res = runtimeActionsRef.current?.craftRecipe(cmd.recipeId);
            if (!res?.success) break;
          }
          break;
        }
        case 'GrantRandomEquipment': {
          const catalog = resolveEquipmentTemplateCatalog(gameSystem, database);
          const tpl = catalog.find((t) => t.id === cmd.templateId) ?? catalog[0];
          if (tpl) {
            const minE = Math.max(0, cmd.minEnchant ?? 0);
            const maxE = Math.max(minE, cmd.maxEnchant ?? minE);
            const startPlus =
              minE === maxE ? minE : minE + Math.floor(Math.random() * (maxE - minE + 1));
            const rolled = rollEquipmentInstance(tpl, {
              initialEnchant: startPlus,
              rulesetOverride: cmd.rulesetOverride,
            });
            const entry = equipmentInstanceToItemEntry(rolled);
            const nextInv = addItemToInventory(runtimeInventoryRef.current, entry, 1);
            runtimeInventoryRef.current = nextInv;
            setRuntimeInventory(nextInv);
            if (cmd.autoEquip) {
              runtimeActionsRef.current?.equipItem(entry.id, 0);
            }
            const pl = runtimeEntities.find((e) => e.tags.includes('player'));
            spawnFloatingCombatText(pl, `+ ${entry.name}`, 'heal');
            webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.85);
            lastLog = `Obtained ${entry.name}!`;
          }
          break;
        }
        case 'OpenEnchantMenu': {
          keys.clear();
          setMenuInitialTab('equipment');
          setInGameMenuOpen(true);
          lastLog = cmd.title || 'Opened Equipment & Enchant Anvil';
          break;
        }
        case 'RunCustomScript':
          if (cmd.scriptExpression.includes('Math.sin')) {
            self.vy = Math.sin(elapsed * 2.2) * 75;
          } else if (cmd.scriptExpression.includes('Math.cos')) {
            self.vx = Math.cos(elapsed * 2.0) * 110;
          }
          break;
      }
    };

    const runImmediateBlock = (
      cmds: EventCommand[],
      self: RuntimeEnt,
      other: RuntimeEnt | null,
      dt: number,
      elapsed: number,
      depth = 0,
      args: Record<string, string> = {}
    ) => {
      if (depth >= MAX_CALL_STACK_DEPTH) return;
      for (const cmd of cmds) {
        if (cmd.type === 'ExitEventProcessing') return;
        if (cmd.type === 'IfCondition') {
          const branch = evalIf(cmd, self, args) ? cmd.thenCommands : cmd.elseCommands;
          runImmediateBlock(branch, self, other, dt, elapsed, depth + 1, args);
        } else if (cmd.type === 'Loop') {
          const reps =
            cmd.repeatCount <= 0
              ? 1
              : Math.min(cmd.repeatCount, MAX_LOOP_ITERATIONS);
          for (let i = 0; i < reps; i++) {
            runImmediateBlock(cmd.commands, self, other, dt, elapsed, depth + 1, args);
          }
        } else if (cmd.type === 'CallJson') {
          if (!isConfinedJsonPath(cmd.filePath)) {
            lastLog = `Blocked invalid CallJson path: ${cmd.filePath}`;
            continue;
          }
          const script = jsonCache.get(cmd.filePath);
          if (script) {
            runImmediateBlock(
              script.commands,
              self,
              other,
              dt,
              elapsed,
              depth + 1,
              { ...script.parameters, ...args, ...cmd.parameters }
            );
          }
        } else {
          execImmediateSingle(cmd, self, other, dt, elapsed, args);
        }
      }
    };

    const resolveActivePage = (ent: RuntimeEnt) => {
      const beh = behaviors[ent.behaviorId];
      if (!beh || beh.pages.length === 0) return null;
      for (let i = beh.pages.length - 1; i >= 0; i--) {
        const page = beh.pages[i];
        const ok = page.conditions.every((cond) => {
          if (cond.scope === 'SelfSwitch') {
            return Boolean(ent.selfSwitches[cond.key]) === Boolean(cond.value);
          }
          if (cond.scope === 'GlobalSwitch') {
            return Boolean(globalSwitches[cond.key]) === Boolean(cond.value);
          }
          return true;
        });
        if (ok) return page;
      }
      return beh.pages[0];
    };

    uiBridgeRef.current = {
      advanceDialogue: () => {
        if (!dialogueState) return;
        if (dialogueState.progress < dialogueState.text.length) {
          dialogueState.progress = dialogueState.text.length;
        } else {
          dialogueState = null;
          setDialogue(null);
        }
      },
      chooseBranch: (idx: number) => {
        if (!choiceState) return;
        const chosen = choiceState.branches[idx];
        const parentFrame = choiceState.frame;
        choiceState = null;
        setChoicesUi(null);
        if (chosen && chosen.commands.length > 0) {
          pushFrame(
            chosen.commands,
            parentFrame.self,
            parentFrame.other,
            parentFrame.localArgs
          );
        }
      },
      submitNumber: (val: number) => {
        if (!inputState) return;
        globalVars[inputState.varKey] = val;
        inputState = null;
        setNumberUi(null);
      },
      dismissScrolling: () => {
        scrollState = null;
        setScrollingText(null);
      },
    };

    runtimeActionsRef.current = {
      useItem: (itemId: string) => {
        const curInv = runtimeInventoryRef.current;
        const target = curInv.find((it) => it.id === itemId && it.quantity > 0);
        if (!target) return;
        const pl = runtimeEntities.find((e) => e.tags.includes('player'));
        if (target.healHp > 0) {
          globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 0) + target.healHp);
          spawnFloatingCombatText(pl, `+${Math.round(target.healHp)}`, 'heal');
        }
        if (target.healMp > 0) {
          globalVars.player_mp = Math.min(maxMpCap, (globalVars.player_mp ?? 0) + target.healMp);
        }
        if (pl && target.cureStatusIds && target.cureStatusIds.length > 0) {
          const nextStatuses = [...getEntityStatuses(pl)];
          const curedIds: string[] = [];
          for (const cid of target.cureStatusIds) {
            curedIds.push(...cureStatusEffects(nextStatuses, cid));
          }
          pl.statuses = nextStatuses;
          if (curedIds.length > 0) {
            spawnFloatingCombatText(pl, 'CURED!', 'heal');
          }
        }
        if (pl && target.applyStatusEffects && target.applyStatusEffects.length > 0) {
          const plStats = getEntityCombatStats(pl);
          applyStatusAppsToTarget(pl, target.applyStatusEffects, plStats.atk, plStats.mat, plStats.level);
        }
        webAudioManager.playSfx('assets/audio/sfx/heal.wav', 0.85);
        const nextInv = curInv
          .map((it) => (it.id === itemId ? { ...it, quantity: it.quantity - 1 } : it))
          .filter((it) => it.quantity > 0);
        setRuntimeInventory(nextInv);
        lastLog = `Used ${target.name}`;
      },
      equipItem: (itemId: string, charIndex = 0) => {
        const curInv = runtimeInventoryRef.current;
        const item = curInv.find((it) => it.id === itemId && it.quantity > 0);
        if (!item) return { success: false, message: 'Equipment item not found in bag.' };
        const chars = [...runtimeCharactersRef.current];
        const idx = Math.max(0, Math.min(chars.length - 1, charIndex));
        const ch = chars[idx];
        if (!ch) return { success: false, message: 'No character available to equip.' };

        const eqData = item.equipmentData ?? {
          instanceId: `eq_${item.id}`,
          templateId: item.id,
          baseName: item.name,
          slot: 'Weapon' as const,
          subType: 'Gear',
          ruleset: 'Custom' as const,
          rarity: 'Common' as const,
          gradePercent: 75,
          enchantLevel: 0,
          maxEnchantLevel: 15,
          baseStats: { atk: Math.max(4, Math.round((item.price || 100) / 20)) },
          statGrowthPerLevel: { atk: 2 },
          affixes: [],
          enchantRule: {
            maxLevel: 15,
            safeLevel: 5,
            growthMode: 'Linear' as const,
            statGrowthPercentPerLevel: 10,
            critGrowthPerLevel: 0.5,
            statusChanceGrowthPerLevel: 1,
            baseSuccessPercent: 100,
            decayPercentPerLevel: 10,
            minSuccessPercent: 15,
            onFailBehavior: 'Downgrade1' as const,
            goldCostBase: 40,
            goldCostStep: 30,
            allowBlessedJump: false,
            materialItemId: 'item_ember_core',
            materialQtyBase: 1,
          },
        };

        const slotKey: 'weapon' | 'armor' | 'accessory' =
          eqData.slot === 'Armor'
            ? 'armor'
            : eqData.slot === 'Accessory'
              ? 'accessory'
              : 'weapon';

        let nextInv = curInv
          .map((it) => (it.id === itemId ? { ...it, quantity: it.quantity - 1 } : it))
          .filter((it) => it.quantity > 0);

        const prevEquipped = ch.equippedGear?.[slotKey];
        if (prevEquipped) {
          nextInv = addItemToInventory(nextInv, equipmentInstanceToItemEntry(prevEquipped), 1);
        }

        const displayName = formatEquipmentDisplayName(eqData);
        const updatedChar: GameCharacterConfig = {
          ...ch,
          equippedGear: {
            ...(ch.equippedGear ?? {}),
            [slotKey]: eqData,
          },
          weaponName: slotKey === 'weapon' ? displayName : ch.weaponName,
          armorName: slotKey === 'armor' ? displayName : ch.armorName,
          accessoryName: slotKey === 'accessory' ? displayName : ch.accessoryName,
        };
        chars[idx] = updatedChar;
        runtimeCharactersRef.current = chars;
        setRuntimeCharacters(chars);
        runtimeInventoryRef.current = nextInv;
        setRuntimeInventory(nextInv);

        if (idx === 0) {
          const prof = resolveCharacterCombatProfile(updatedChar);
          maxHpCap = Math.max(prof.maxHp, systemUi.startingHp);
          maxMpCap = prof.maxMp;
        }
        webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.75);
        lastLog = `${updatedChar.name} equipped ${displayName}`;
        return { success: true, message: lastLog };
      },
      unequipSlot: (slot: 'weapon' | 'armor' | 'accessory', charIndex = 0) => {
        const chars = [...runtimeCharactersRef.current];
        const idx = Math.max(0, Math.min(chars.length - 1, charIndex));
        const ch = chars[idx];
        if (!ch || !ch.equippedGear?.[slot]) return;
        const removed = ch.equippedGear[slot]!;
        const nextInv = addItemToInventory(
          runtimeInventoryRef.current,
          equipmentInstanceToItemEntry(removed),
          1
        );
        const nextGear = { ...(ch.equippedGear ?? {}) };
        delete nextGear[slot];
        const updatedChar: GameCharacterConfig = {
          ...ch,
          equippedGear: nextGear,
          weaponName: slot === 'weapon' ? 'None' : ch.weaponName,
          armorName: slot === 'armor' ? 'None' : ch.armorName,
          accessoryName: slot === 'accessory' ? 'None' : ch.accessoryName,
        };
        chars[idx] = updatedChar;
        runtimeCharactersRef.current = chars;
        setRuntimeCharacters(chars);
        runtimeInventoryRef.current = nextInv;
        setRuntimeInventory(nextInv);
        if (idx === 0) {
          const prof = resolveCharacterCombatProfile(updatedChar);
          maxHpCap = Math.max(prof.maxHp, systemUi.startingHp);
          maxMpCap = prof.maxMp;
          globalVars.player_hp = Math.min(maxHpCap, globalVars.player_hp ?? maxHpCap);
          globalVars.player_mp = Math.min(maxMpCap, globalVars.player_mp ?? maxMpCap);
        }
        lastLog = `Unequipped ${formatEquipmentDisplayName(removed)}`;
      },
      enchantItem: (
        target:
          | { kind: 'bag'; itemId: string }
          | { kind: 'equipped'; slot: 'weapon' | 'armor' | 'accessory'; charIndex: number },
        opts?: { useProtectionSeal?: boolean; useBlessedScroll?: boolean }
      ) => {
        const pl = runtimeEntities.find((e) => e.tags.includes('player'));
        let eqTarget = null as ReturnType<typeof rollEquipmentInstance> | null;
        if (target.kind === 'equipped') {
          eqTarget =
            runtimeCharactersRef.current[target.charIndex]?.equippedGear?.[target.slot] ?? null;
        } else {
          eqTarget =
            runtimeInventoryRef.current.find((it) => it.id === target.itemId)?.equipmentData ??
            null;
        }
        if (!eqTarget) {
          return { success: false, message: 'No enchantable equipment selected.' };
        }
        const matId = eqTarget.enchantRule.materialItemId;
        const matQty = Math.max(0, eqTarget.enchantRule.materialQtyBase ?? 0);
        if (matId && matQty > 0) {
          const ownedMat =
            runtimeInventoryRef.current.find((it) => it.id === matId)?.quantity ?? 0;
          if (ownedMat < matQty) {
            return {
              success: false,
              message: `Need ${matQty}x ${matId.replace(/^item_/, '')} to enchant!`,
            };
          }
        }
        const res = attemptEquipmentEnchant(eqTarget, globalVars.gold ?? 0, opts);
        if (!res.attempted) {
          return { success: false, message: res.message };
        }
        globalVars.gold = res.nextGold;
        let nextInv = [...runtimeInventoryRef.current];
        if (matId && matQty > 0) {
          nextInv = nextInv
            .map((it) => (it.id === matId ? { ...it, quantity: it.quantity - matQty } : it))
            .filter((it) => it.quantity > 0);
        }

        if (target.kind === 'equipped') {
          const chars = [...runtimeCharactersRef.current];
          const ch = chars[target.charIndex];
          if (ch) {
            const nextGear = { ...(ch.equippedGear ?? {}) };
            if (res.updatedEquipment) {
              nextGear[target.slot] = res.updatedEquipment;
            } else {
              delete nextGear[target.slot];
            }
            const nextName = res.updatedEquipment
              ? formatEquipmentDisplayName(res.updatedEquipment)
              : 'None';
            chars[target.charIndex] = {
              ...ch,
              equippedGear: nextGear,
              weaponName: target.slot === 'weapon' ? nextName : ch.weaponName,
              armorName: target.slot === 'armor' ? nextName : ch.armorName,
              accessoryName: target.slot === 'accessory' ? nextName : ch.accessoryName,
            };
            runtimeCharactersRef.current = chars;
            setRuntimeCharacters(chars);
          }
        } else {
          if (res.updatedEquipment) {
            const updatedEntry = equipmentInstanceToItemEntry(res.updatedEquipment);
            nextInv = nextInv.map((it) =>
              it.id === target.itemId ? { ...updatedEntry, id: it.id, quantity: it.quantity } : it
            );
          } else {
            nextInv = nextInv.filter((it) => it.id !== target.itemId);
          }
        }
        runtimeInventoryRef.current = nextInv;
        setRuntimeInventory(nextInv);

        const ok = res.outcome === 'Success' || res.outcome === 'BlessedJump';
        if (ok) {
          webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.9);
          spawnFloatingCombatText(pl, `+${res.newLevel}!`, 'heal');
        } else {
          webAudioManager.playSfx('assets/audio/sfx/hit.wav', 0.75);
          spawnFloatingCombatText(
            pl,
            res.outcome === 'Destroyed' ? 'SHATTERED!' : 'FAIL!',
            'status',
            { colorOverride: '#f87171' }
          );
        }
        lastLog = res.message;
        return { success: ok, message: res.message };
      },
      craftRecipe: (recipeId: string) => {
        const recipes = resolveCraftingRecipeCatalog(gameSystem, database);
        const recipe = recipes.find((r) => r.id === recipeId);
        if (!recipe) {
          return { success: false, message: `Recipe '${recipeId}' not found` };
        }
        const itemCatalog = resolveCraftableItemCatalog(
          gameSystem,
          database,
          runtimeInventoryRef.current
        );
        const equipCatalog = resolveEquipmentTemplateCatalog(gameSystem, database);
        const matchedEquipTpl = equipCatalog.find((t) => t.id === recipe.resultItemId);
        const res = executeCraftRecipe(
          recipe,
          runtimeInventoryRef.current,
          globalVars.gold ?? 0,
          itemCatalog
        );
        const pl = runtimeEntities.find((e) => e.tags.includes('player'));
        if (res.attempted) {
          globalVars.gold = res.nextGold;
          let finalInv = res.nextInventory;
          if (res.success && res.resultItem && matchedEquipTpl) {
            finalInv = finalInv
              .map((it) =>
                it.id === recipe.resultItemId
                  ? { ...it, quantity: Math.max(0, it.quantity - recipe.resultQuantity) }
                  : it
              )
              .filter((it) => it.quantity > 0);
            for (let q = 0; q < recipe.resultQuantity; q++) {
              const rolled = rollEquipmentInstance(matchedEquipTpl);
              finalInv = addItemToInventory(finalInv, equipmentInstanceToItemEntry(rolled), 1);
            }
          }
          runtimeInventoryRef.current = finalInv;
          setRuntimeInventory(finalInv);
          if (res.success && res.resultItem) {
            webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.85);
            spawnFloatingCombatText(
              pl,
              `+${res.resultItem.quantity} ${res.resultItem.name}!`,
              'heal'
            );
          } else {
            webAudioManager.playSfx('assets/audio/sfx/hit.wav', 0.65);
            spawnFloatingCombatText(pl, 'CRAFT FAILED!', 'status', {
              colorOverride: '#f87171',
            });
          }
        }
        lastLog = res.message;
        return { success: res.success, message: res.message };
      },
      castSkill: (skillId: string) => {
        const sk = gameSystem.skills.find((s) => s.id === skillId);
        if (!sk) return;
        const playerCast = runtimeEntities.find((e) => e.tags.includes('player'));
        if (playerCast) {
          const castMods = aggregateStatusModifiers(getEntityStatuses(playerCast));
          if (castMods.preventsAction) {
            spawnFloatingCombatText(playerCast, 'LOCKED!', 'status', {
              colorOverride: castMods.dominantColor ?? '#facc15',
            });
            lastLog = `${sk.name} blocked by status effect!`;
            return;
          }
        }
        const curMp = globalVars.player_mp ?? 0;
        if (curMp < sk.mpCost) {
          lastLog = `Not enough MP for ${sk.name}`;
          return;
        }
        globalVars.player_mp = curMp - sk.mpCost;
        const lead = runtimeCharactersRef.current[0] ?? gameSystem.characters[0];
        const leadProfile = resolveCharacterCombatProfile(lead);
        const casterAtk = leadProfile.atk;
        const casterMat = leadProfile.mat;
        const casterLv = lead?.level ?? 1;
        const combinedSkillStatuses = [
          ...(sk.statusEffects ?? []),
          ...leadProfile.onHitStatuses,
        ];
        const statusAtkMult = playerCast
          ? aggregateStatusModifiers(getEntityStatuses(playerCast)).attackMultiplier
          : 1;
        const skTags = inferSkillTagsFromLegacySkill(sk);
        const skScaling = resolveSkillTagScaling(skTags, sk.tagScaling);
        const elemColor = skTags.includes('Fire')
          ? '#f97316'
          : skTags.includes('Cold')
            ? '#38bdf8'
            : skTags.includes('Lightning')
              ? '#facc15'
              : skTags.includes('Chaos')
                ? '#c084fc'
                : skTags.includes('Recovery')
                  ? '#34d399'
                  : '#e2e8f0';

        const isRecovery =
          skTags.includes('Recovery') ||
          sk.name.toLowerCase().includes('heal') ||
          sk.name.toLowerCase().includes('mend');
        const isMovement =
          skTags.includes('Movement') ||
          sk.name.toLowerCase().includes('dash') ||
          sk.name.toLowerCase().includes('step');

        if (isRecovery) {
          const hitEval = evaluateIntegratedCombatHit({
            formulas: gameSystem.formulas,
            skill: sk,
            attacker: {
              atk: casterAtk,
              mat: casterMat,
              def: leadProfile.def,
              spd: leadProfile.spd,
              luk: leadProfile.luk,
              level: casterLv,
              critChanceBonus: leadProfile.critChanceBonus,
              critMultiplierBonus: leadProfile.critMultiplierBonus,
              leechBonusPercent: leadProfile.lifeStealPercent,
            },
            randomRoll: 0.99,
          });
          const healAmt = Math.max(20, hitEval.finalDamage);
          globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 0) + healAmt);
          const playerEntHeal = runtimeEntities.find((e) => e.tags.includes('player'));
          spawnFloatingCombatText(playerEntHeal, `+${healAmt}`, 'heal');
          if (playerEntHeal && sk.statusEffects && sk.statusEffects.length > 0) {
            applyStatusAppsToTarget(playerEntHeal, sk.statusEffects, casterAtk, casterMat, casterLv);
          }
          if (skTags.includes('AoE') || skTags.includes('Aura')) {
            const rad = Math.max(72, skScaling.aoeRadius || 96);
            if (playerEntHeal) {
              for (const ally of runtimeEntities) {
                if (ally.destroyed || !ally.tags.includes('ally')) continue;
                if (Math.hypot(ally.x - playerEntHeal.x, ally.y - playerEntHeal.y) <= rad) {
                  const ahp = Number(ally.localVars.hp ?? 60);
                  const amax = Math.max(60, Number(ally.localVars.max_hp ?? ahp));
                  ally.localVars.hp = Math.min(amax, ahp + healAmt);
                  spawnFloatingCombatText(ally, `+${healAmt}`, 'heal');
                  if (sk.statusEffects && sk.statusEffects.length > 0) {
                    applyStatusAppsToTarget(ally, sk.statusEffects, casterAtk, casterMat, casterLv);
                  }
                }
              }
            }
          }
          flashColor = '#10b981';
          flashAlpha = 0.28;
          webAudioManager.playSfx('assets/audio/sfx/heal.wav', 0.85);
          lastLog = `${sk.name} (+${healAmt} HP)`;
        } else if (isMovement) {
          dashActiveTimer = Math.max(0.16, (skScaling.dashDistance || 64) / 380);
          webAudioManager.playSfx('assets/audio/sfx/dash.wav', 0.85);
          const player = runtimeEntities.find((e) => e.tags.includes('player'));
          if (player && (skTags.includes('Attack') || skTags.includes('Melee'))) {
            const dashEval = evaluateIntegratedCombatHit({
              formulas: gameSystem.formulas,
              skill: sk,
              attacker: {
                atk: casterAtk,
                mat: casterMat,
                def: leadProfile.def,
                spd: leadProfile.spd,
                luk: leadProfile.luk,
                level: casterLv,
                critChanceBonus: leadProfile.critChanceBonus,
                critMultiplierBonus: leadProfile.critMultiplierBonus,
                leechBonusPercent: leadProfile.lifeStealPercent,
              },
              comboMultiplier: statusAtkMult,
            });
            for (const tgt of runtimeEntities) {
              if (tgt.destroyed || !tgt.tags.includes('enemy')) continue;
              if (Math.hypot(tgt.x - player.x, tgt.y - player.y) <= Math.max(72, skScaling.aoeRadius || 76)) {
                applyCombatDamageToTarget(
                  tgt,
                  dashEval.finalDamage,
                  dashDirX * 140,
                  dashDirY * 140,
                  dashEval.isCrit ? `${sk.name} CRIT!` : sk.name,
                  {
                    isCrit: dashEval.isCrit,
                    onHitStatuses: combinedSkillStatuses,
                    attackerAtk: casterAtk,
                    attackerMat: casterMat,
                    attackerLevel: casterLv,
                  }
                );
                if (dashEval.leechHeal > 0) {
                  globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 0) + dashEval.leechHeal);
                  spawnFloatingCombatText(player, `+${dashEval.leechHeal}`, 'heal');
                }
              }
            }
          }
          lastLog = `${sk.name}!`;
        } else {
          const player = runtimeEntities.find((e) => e.tags.includes('player'));
          if (player) {
            const comboTry = triggerComboInput(
              comboState,
              gameSystem.combos ?? [],
              '',
              sk.id
            );
            const comboMult = comboTry.accepted && comboTry.step ? comboTry.step.damageMultiplier : 1;
            const resolvedClipId =
              (comboTry.accepted && comboTry.step?.clipId) || sk.clipId || '';
            const skillClip = resolvedClipId
              ? clips.find((c) => c.clipId === resolvedClipId)
              : undefined;

            if (skillClip) {
              startEntityClipAnim(player, skillClip, dashDirX, dashDirY, comboMult * statusAtkMult);
            }

            const hitEval = evaluateIntegratedCombatHit({
              formulas: gameSystem.formulas,
              skill: sk,
              attacker: {
                atk: casterAtk,
                mat: casterMat,
                def: leadProfile.def,
                spd: leadProfile.spd,
                luk: leadProfile.luk,
                level: casterLv,
                critChanceBonus: leadProfile.critChanceBonus,
                critMultiplierBonus: leadProfile.critMultiplierBonus,
                leechBonusPercent: leadProfile.lifeStealPercent,
              },
              comboMultiplier: comboMult * statusAtkMult,
            });

            const firesProjectiles =
              skTags.includes('Projectile') || skTags.includes('Nova') || skTags.includes('Chain');

            if (skTags.includes('AoE') && !firesProjectiles) {
              const rad = Math.max(64, skScaling.aoeRadius || 92);
              const px = player.x + player.width * 0.5;
              const py = player.y + player.height * 0.5;
              let hitAny = 0;
              for (const tgt of runtimeEntities) {
                if (tgt.destroyed || !tgt.tags.includes('enemy')) continue;
                const tx = tgt.x + tgt.width * 0.5;
                const ty = tgt.y + tgt.height * 0.5;
                const dist = Math.hypot(tx - px, ty - py);
                if (dist <= rad) {
                  const nx = dist > 1 ? (tx - px) / dist : dashDirX;
                  const ny = dist > 1 ? (ty - py) / dist : dashDirY;
                  applyCombatDamageToTarget(
                    tgt,
                    hitEval.finalDamage,
                    nx * 145,
                    ny * 145,
                    hitEval.isCrit ? `${sk.name} CRIT!` : sk.name,
                    {
                      isCrit: hitEval.isCrit,
                      onHitStatuses: sk.statusEffects,
                      attackerAtk: casterAtk,
                      attackerMat: casterMat,
                      attackerLevel: casterLv,
                    }
                  );
                  if (hitEval.dotDps > 0 && !tgt.destroyed) {
                    tgt.localVars._dotDps = hitEval.dotDps;
                    tgt.localVars._dotTimer = Math.max(1, hitEval.dotDuration || 3.5);
                    tgt.localVars._dotTick = 0.5;
                  }
                  if (hitEval.leechHeal > 0) {
                    globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 0) + hitEval.leechHeal);
                    spawnFloatingCombatText(player, `+${hitEval.leechHeal}`, 'heal');
                  }
                  hitAny++;
                }
              }
              flashColor = elemColor;
              flashAlpha = 0.22;
              lastLog =
                hitAny > 0
                  ? `${sk.name} AoE hit ${hitAny} target(s)${hitEval.isCrit ? ' [CRIT!]' : ''}`
                  : `${sk.name} AoE cast!`;
            } else if (firesProjectiles || !skillClip || (skillClip.hitboxCues?.length ?? 0) === 0) {
              const hasExplicitTargetFilter = Boolean(
                !firesProjectiles &&
                  sk.targetFilter &&
                  (sk.targetFilter.selectionMode !== 'AllInBounds' ||
                    (sk.targetFilter.rangePx ?? 0) > 0 ||
                    sk.targetFilter.categories.some((c) => c !== 'Enemy'))
              );

              if (hasExplicitTargetFilter && !(skillClip?.hitboxCues && skillClip.hitboxCues.length > 0)) {
                const selected = selectCombatTargets(player, runtimeEntities, sk.targetFilter);
                if (selected.length === 0) {
                  lastLog = `${sk.name}: No targets in filter/range`;
                } else {
                  for (const tgt of selected) {
                    const dx = tgt.x - player.x;
                    const dy = tgt.y - player.y;
                    const dist = Math.hypot(dx, dy) || 1;
                    applyCombatDamageToTarget(
                      tgt,
                      hitEval.finalDamage,
                      (dx / dist) * 140,
                      (dy / dist) * 140,
                      hitEval.isCrit ? `${sk.name} CRIT!` : sk.name,
                      {
                        isCrit: hitEval.isCrit,
                        onHitStatuses: combinedSkillStatuses,
                        attackerAtk: casterAtk,
                        attackerMat: casterMat,
                        attackerLevel: casterLv,
                      }
                    );
                    if (hitEval.dotDps > 0 && !tgt.destroyed) {
                      tgt.localVars._dotDps = hitEval.dotDps;
                      tgt.localVars._dotTimer = Math.max(1, hitEval.dotDuration || 3.5);
                      tgt.localVars._dotTick = 0.5;
                    }
                    if (hitEval.leechHeal > 0) {
                      globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 0) + hitEval.leechHeal);
                      spawnFloatingCombatText(player, `+${hitEval.leechHeal}`, 'heal');
                    }
                  }
                }
              } else {
                const projCount = skTags.includes('Nova')
                  ? Math.max(8, skScaling.projectileCount || 8)
                  : Math.max(1, skScaling.projectileCount || 1);
                const projSpeed = Math.max(180, skScaling.projectileSpeed || 340);
                const baseAngle = Math.atan2(dashDirY, dashDirX);
                const statusAppsJson =
                  combinedSkillStatuses.length > 0
                    ? JSON.stringify(combinedSkillStatuses)
                    : '';
                for (let pi = 0; pi < projCount; pi++) {
                  const angle = skTags.includes('Nova')
                    ? baseAngle + (pi / projCount) * Math.PI * 2
                    : projCount === 1
                      ? baseAngle
                      : baseAngle + (pi - (projCount - 1) * 0.5) * 0.24;
                  const vxDir = Math.cos(angle);
                  const vyDir = Math.sin(angle);
                  runtimeEntities.push({
                    instanceId: 'pskill_' + Math.random().toString(36).slice(2, 7),
                    name: sk.name,
                    prefabId: 'prefab_fireball',
                    x: player.x + player.width * 0.5 - 7 + vxDir * 16,
                    y: player.y + player.height * 0.5 - 7 + vyDir * 16,
                    vx: vxDir * projSpeed,
                    vy: vyDir * projSpeed,
                    width: 14,
                    height: 14,
                    offsetX: 0,
                    offsetY: 0,
                    footOffset: 0,
                    isSolid: false,
                    isStatic: false,
                    tags: ['player_projectile'],
                    behaviorId: '',
                    localVars: {
                      _skillId: sk.id,
                      _comboMult: comboMult,
                      _flatDmg: hitEval.finalDamage,
                      _isCrit: hitEval.isCrit ? 1 : 0,
                      _leechPercent: skScaling.leechPercent + leadProfile.lifeStealPercent,
                      _dotDps: skScaling.dotDps,
                      _dotDuration: skScaling.dotDuration || 3.5,
                      _pierceLeft: skScaling.pierceCount,
                      _chainLeft: skScaling.chainCount,
                      _projColor: elemColor,
                      _statusAppsJson: statusAppsJson,
                      _casterAtk: casterAtk,
                      _casterMat: casterMat,
                      _casterLv: casterLv,
                      _hitIds: '',
                    },
                    selfSwitches: {},
                    cooldownReset: 0,
                    invulnTimer: 0,
                    moveQueue: [],
                  });
                }
              }
            }
            const spellFx = resolvedPs.presets.find((p) => p.category === 'magic' || p.id === 'fx_arcane_nova');
            if (spellFx) {
              const { viewW, viewH } = getViewSize();
              particleRuntime.triggerPreset(
                { ...spellFx, burstCount: Math.min(24, spellFx.burstCount || 18), screenShake: { ...spellFx.screenShake, enabled: false }, screenFlash: { ...spellFx.screenFlash, enabled: false } },
                player.x + player.width * 0.5,
                player.y + player.height * 0.5,
                viewW,
                viewH
              );
            }
          }
          webAudioManager.playSfx('assets/audio/sfx/fire_cast.wav', 0.85);
          if (!lastLog.includes('hit')) {
            lastLog = comboState.statusMessage ? comboState.statusMessage : `Cast ${sk.name}!`;
          }
        }
      },
      triggerSkillSlot: (slotIndex: number) => {
        const slot = hudConfig.skillSlots.find((s) => s.slotIndex === slotIndex);
        if (!slot) return;
        const curCd = skillCooldownsRef.current[slotIndex] ?? 0;
        if (curCd > 0) return;
        const sk = gameSystem.skills.find((s) => s.id === slot.skillId);
        if (!sk) return;
        if ((globalVars.player_mp ?? 0) < sk.mpCost) {
          lastLog = `Need ${sk.mpCost} MP for ${sk.name}`;
          return;
        }
        runtimeActionsRef.current?.castSkill(sk.id);
        skillCooldownsRef.current = {
          ...skillCooldownsRef.current,
          [slotIndex]: Math.max(0.25, sk.cooldown || 1),
        };
        setSkillCooldowns({ ...skillCooldownsRef.current });
      },
      saveToSlot: (slotIdx: number) => {
        const player = runtimeEntities.find((e) => e.tags.includes('player') && !e.destroyed);
        const px = Math.round(player?.x ?? 96);
        const py = Math.round(player?.y ?? 168);
        const liveHp = Math.round(globalVars.player_hp ?? systemUi.startingHp);
        const liveMp = Math.round(globalVars.player_mp ?? 45);
        const liveGold = Math.round(globalVars.gold ?? systemUi.startingGold);
        const playSecs = Math.round(playSeconds);

        const selfSwitchesSnapshot: Record<string, Record<string, boolean>> = {};
        const spawnedEntities: SaveEntitySpawnRecord[] = [];
        const entityStates: SaveEntityStateRecord[] = [];

        for (const ent of runtimeEntities) {
          if (ent.destroyed) continue;
          if (Object.keys(ent.selfSwitches).length > 0) {
            selfSwitchesSnapshot[ent.instanceId] = { ...ent.selfSwitches };
          }
          if (ent.tags.includes('player_projectile')) continue;

          const localNumbers: Record<string, number> = {};
          const localStrings: Record<string, string> = {};
          for (const [k, v] of Object.entries(ent.localVars)) {
            if (typeof v === 'number') localNumbers[k] = v;
            else if (typeof v === 'boolean') localNumbers[k] = v ? 1 : 0;
            else if (v !== undefined && v !== null) localStrings[k] = String(v);
          }

          const isSpawned = Boolean(ent.isRuntimeSpawned) || !initialEntityIds.has(ent.instanceId);
          if (isSpawned) {
            spawnedEntities.push({
              instanceId: ent.instanceId,
              name: ent.name,
              prefabId: ent.prefabId,
              spriteId: ent.spriteId,
              x: ent.x,
              y: ent.y,
              vx: ent.vx,
              vy: ent.vy,
              width: ent.width,
              height: ent.height,
              offsetX: ent.offsetX,
              offsetY: ent.offsetY,
              footOffset: ent.footOffset,
              isSolid: ent.isSolid,
              isStatic: ent.isStatic,
              through: Boolean(ent.through),
              tags: [...ent.tags],
              behaviorId: ent.behaviorId,
              selfSwitches: { ...ent.selfSwitches },
              localNumbers,
              localStrings,
              pointLight: ent.pointLight ? { ...ent.pointLight } : undefined,
              enemyAi: ent.enemyAi ? { ...ent.enemyAi } : undefined,
              lootTable: ent.lootTable ? { ...ent.lootTable } : undefined,
            });
          } else {
            entityStates.push({
              instanceId: ent.instanceId,
              x: ent.x,
              y: ent.y,
              vx: ent.vx,
              vy: ent.vy,
              through: Boolean(ent.through),
              aiPhase2Active: Boolean(ent.aiPhase2Active),
              selfSwitches: { ...ent.selfSwitches },
              localNumbers,
              localStrings,
            });
          }
        }

        const pluginDataSnapshot: Record<string, string> = {
          'plugin_dash_ability:unlocked': globalVars.dash_unlocked > 0 ? 'true' : 'false',
          'plugin_dash_ability:speed': String(globalVars.dash_speed ?? dashPlugin.defaultSpeed),
          'plugin_dash_ability:cooldown': String(dashTimer),
        };

        const charsSnapshot = runtimeCharactersRef.current.map((ch, idx) => ({
          id: ch.id,
          name: ch.name,
          titleClass: ch.titleClass,
          level: ch.level,
          exp: ch.exp ?? 0,
          nextLevelExp: ch.nextLevelExp ?? Math.max(100, ch.level * 100),
          hp: idx === 0 ? liveHp : ch.hp,
          maxHp: ch.maxHp,
          mp: idx === 0 ? liveMp : ch.mp,
          maxMp: ch.maxMp,
          atk: ch.atk,
          def: ch.def,
          mat: ch.mat,
          spd: ch.spd,
          luk: ch.luk,
          weaponName: ch.weaponName,
          armorName: ch.armorName,
          accessoryName: ch.accessoryName || 'None',
          equippedGear: ch.equippedGear ? JSON.parse(JSON.stringify(ch.equippedGear)) : undefined,
          spriteId: ch.spriteId,
          bio: ch.bio,
        }));

        const equippedByCharacter: Record<string, SaveEquippedGear> = {};
        for (const ch of charsSnapshot) {
          equippedByCharacter[ch.id] = {
            weaponName: ch.weaponName,
            armorName: ch.armorName,
            accessoryName: ch.accessoryName,
            equippedGear: ch.equippedGear,
          };
        }

        const invCopy: GameItemEntry[] = JSON.parse(JSON.stringify(runtimeInventoryRef.current));
        const questCopy: GameQuestEntry[] = JSON.parse(JSON.stringify(runtimeQuestsRef.current));
        const skillCds: Record<string, number> = {};
        for (const [k, v] of Object.entries(skillCooldownsRef.current)) {
          if (v > 0) skillCds[String(k)] = v;
        }

        const snapshot: RuntimeSaveSlot = {
          schemaVersion: 2,
          slotIndex: slotIdx,
          savedAt: new Date().toISOString(),
          mapId: activeMap.id,
          mapName: activeMap.name,
          playerX: px,
          playerY: py,
          hp: liveHp,
          mp: liveMp,
          gold: liveGold,
          level: charsSnapshot[0]?.level ?? 1,
          playSeconds: playSecs,
          inventory: invCopy,
          quests: questCopy,
          globalSwitches: { ...globalSwitches },
          globalVars: { ...globalVars },
          selfSwitches: selfSwitchesSnapshot,
          pluginData: pluginDataSnapshot,
          worldState: {
            mapId: activeMap.id,
            mapName: activeMap.name,
            playerX: px,
            playerY: py,
            facingX: dashDirX,
            facingY: dashDirY,
            globalVars: { ...globalVars },
          },
          entityState: {
            spawnedEntities,
            destroyedEntityIds: Array.from(destroyedInitialEntityIds),
            entityStates,
          },
          characterState: {
            partyOrder: charsSnapshot.map((c) => c.id),
            characters: charsSnapshot,
          },
          inventoryState: {
            items: invCopy,
            gold: liveGold,
            equippedByCharacter,
          },
          questState: {
            quests: questCopy,
          },
          eventState: {
            globalSwitches: { ...globalSwitches },
            selfSwitches: selfSwitchesSnapshot,
          },
          pluginState: {
            pluginData: { ...pluginDataSnapshot },
          },
          playState: {
            playSeconds: playSecs,
            timerVisible,
            timerSeconds,
            timerRunning,
            skillCooldowns: skillCds,
            checkpoint: checkpoint ? { ...checkpoint } : { mapId: activeMap.id, x: px, y: py },
            weatherOverrideId: weatherOverrideId ?? '',
          },
        };
        try {
          localStorage.setItem(
            `makerforge_save_${activeFolderName}_slot_${slotIdx}`,
            JSON.stringify(snapshot)
          );
        } catch {
          // Ignore quota errors
        }
        apiFetch(`/api/projects/${encodeURIComponent(activeFolderName)}/saves/${slotIdx}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(snapshot),
        }).catch(() => {
          // Non-blocking sync to saves/slot_*.json
        });
        setSaveSlots((prev) => {
          const next = [...prev];
          next[slotIdx] = snapshot;
          return next;
        });
        webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.75);
        lastLog = `Saved Slot ${slotIdx + 1} (v2)`;
      },
      loadFromSlot: (slot: RuntimeSaveSlot) => {
        const targetMapId = slot.worldState?.mapId ?? slot.mapId;
        const targetMap = allMaps.find((m) => m.id === targetMapId) ?? activeMap;
        activeMap = targetMap;
        collisionGrid = buildCollisionGrid(activeMap);
        runtimeEntities = toRuntime(activeMap);
        spawnPartyAndPetCompanions(runtimeEntities, activeMap);

        // 2. Restore Entity State (Destroyed, Modified, Dynamically Spawned)
        if (slot.entityState) {
          const deadSet = new Set(slot.entityState.destroyedEntityIds ?? []);
          for (const id of deadSet) destroyedInitialEntityIds.add(id);
          runtimeEntities = runtimeEntities.filter((e) => !deadSet.has(e.instanceId));

          for (const rec of slot.entityState.entityStates ?? []) {
            const ent = runtimeEntities.find((e) => e.instanceId === rec.instanceId);
            if (!ent) continue;
            ent.x = rec.x;
            ent.y = rec.y;
            ent.vx = rec.vx;
            ent.vy = rec.vy;
            ent.through = Boolean(rec.through);
            ent.aiPhase2Active = Boolean(rec.aiPhase2Active);
            ent.selfSwitches = { ...(rec.selfSwitches ?? {}) };
            ent.localVars = {
              ...(rec.localNumbers ?? {}),
              ...(rec.localStrings ?? {}),
            };
          }

          for (const sp of slot.entityState.spawnedEntities ?? []) {
            if (runtimeEntities.some((e) => e.instanceId === sp.instanceId)) continue;
            runtimeEntities.push({
              instanceId: sp.instanceId,
              name: sp.name,
              prefabId: sp.prefabId,
              spriteId: sp.spriteId,
              isRuntimeSpawned: true,
              through: Boolean(sp.through),
              x: sp.x,
              y: sp.y,
              vx: sp.vx,
              vy: sp.vy,
              width: sp.width > 0 ? sp.width : 14,
              height: sp.height > 0 ? sp.height : 14,
              offsetX: sp.offsetX ?? 0,
              offsetY: sp.offsetY ?? 0,
              footOffset: sp.footOffset ?? 0,
              isSolid: Boolean(sp.isSolid),
              isStatic: Boolean(sp.isStatic),
              tags: [...(sp.tags ?? [])],
              behaviorId: sp.behaviorId ?? '',
              selfSwitches: { ...(sp.selfSwitches ?? {}) },
              localVars: {
                ...(sp.localNumbers ?? {}),
                ...(sp.localStrings ?? {}),
                _spawnX: sp.x,
                _spawnY: sp.y,
              },
              pointLight: sp.pointLight ? { ...sp.pointLight } : undefined,
              enemyAi: sp.enemyAi ? { ...sp.enemyAi } : undefined,
              lootTable: sp.lootTable ? { ...sp.lootTable } : undefined,
              cooldownReset: 0,
              invulnTimer: 0,
              moveQueue: [],
            });
          }
        }

        const selfSwMap = slot.eventState?.selfSwitches ?? slot.selfSwitches;
        if (selfSwMap) {
          for (const ent of runtimeEntities) {
            const ss = selfSwMap[ent.instanceId];
            if (ss) ent.selfSwitches = { ...ss };
          }
        }

        // 1. Restore World State
        const player = runtimeEntities.find((e) => e.tags.includes('player'));
        if (player) {
          player.x = slot.worldState?.playerX ?? slot.playerX;
          player.y = slot.worldState?.playerY ?? slot.playerY;
        }
        if (slot.worldState) {
          const fx = slot.worldState.facingX ?? 1;
          const fy = slot.worldState.facingY ?? 0;
          if (Math.abs(fx) + Math.abs(fy) > 0.01) {
            dashDirX = fx;
            dashDirY = fy;
          }
        }

        Object.keys(globalSwitches).forEach((k) => delete globalSwitches[k]);
        Object.assign(globalSwitches, slot.eventState?.globalSwitches ?? slot.globalSwitches ?? {});

        Object.keys(globalVars).forEach((k) => delete globalVars[k]);
        Object.assign(globalVars, slot.worldState?.globalVars ?? slot.globalVars ?? {});
        if (globalVars.player_hp === undefined) globalVars.player_hp = slot.hp;
        if (globalVars.player_mp === undefined) globalVars.player_mp = slot.mp;
        if (globalVars.gold === undefined) globalVars.gold = slot.inventoryState?.gold ?? slot.gold;

        // 3. Restore Character State (Level, EXP, HP, MP, Stats, Gear, Party Order)
        let restoredChars: GameCharacterConfig[];
        if (slot.characterState?.characters && slot.characterState.characters.length > 0) {
          const order = slot.characterState.partyOrder ?? [];
          const ordered = [
            ...order
              .map((id) => slot.characterState!.characters.find((c) => c.id === id))
              .filter((c): c is NonNullable<typeof c> => Boolean(c)),
            ...slot.characterState.characters.filter((c) => !order.includes(c.id)),
          ];
          restoredChars = ordered.map((snap) => {
            const gear = slot.inventoryState?.equippedByCharacter?.[snap.id];
            return {
              id: snap.id,
              name: snap.name,
              titleClass: snap.titleClass,
              level: Math.max(1, snap.level),
              exp: Math.max(0, snap.exp ?? 0),
              nextLevelExp: snap.nextLevelExp > 0 ? snap.nextLevelExp : Math.max(100, snap.level * 100),
              hp: snap.hp,
              maxHp: Math.max(1, snap.maxHp),
              mp: snap.mp,
              maxMp: Math.max(0, snap.maxMp),
              atk: snap.atk,
              def: snap.def,
              mat: snap.mat,
              spd: snap.spd,
              luk: snap.luk,
              weaponName: gear?.weaponName ?? snap.weaponName,
              armorName: gear?.armorName ?? snap.armorName,
              accessoryName: gear?.accessoryName ?? snap.accessoryName ?? 'None',
              equippedGear: gear?.equippedGear ?? snap.equippedGear,
              spriteId: snap.spriteId,
              bio: snap.bio,
            };
          });
        } else {
          // Legacy v1 slot fallback: restore Level, HP, MP onto lead character
          restoredChars = (JSON.parse(JSON.stringify(gameSystem.characters)) as GameCharacterConfig[]).map((c, idx) =>
            idx === 0
              ? { ...c, level: Math.max(1, slot.level || c.level), hp: slot.hp, mp: slot.mp }
              : c
          );
        }
        runtimeCharactersRef.current = restoredChars;
        setRuntimeCharacters(restoredChars);
        const restoredLeadProfile = resolveCharacterCombatProfile(restoredChars[0]);
        maxHpCap = Math.max(restoredLeadProfile.maxHp, systemUi.startingHp);
        maxMpCap = restoredLeadProfile.maxMp;

        // 4 & 5. Restore Inventory & Quests
        const nextInv = JSON.parse(
          JSON.stringify(slot.inventoryState?.items ?? slot.inventory ?? gameSystem.startingItems)
        ) as GameItemEntry[];
        const nextQuests = JSON.parse(
          JSON.stringify(slot.questState?.quests ?? slot.quests ?? gameSystem.quests)
        ) as GameQuestEntry[];
        setRuntimeInventory(nextInv);
        setRuntimeQuests(nextQuests);

        // 7. Plugin State
        const pData = slot.pluginState?.pluginData ?? slot.pluginData;
        if (pData?.['plugin_dash_ability:unlocked'] !== undefined) {
          globalVars.dash_unlocked = pData['plugin_dash_ability:unlocked'] === 'true' ? 1 : 0;
        }
        if (pData?.['plugin_dash_ability:speed']) {
          globalVars.dash_speed = Number(pData['plugin_dash_ability:speed']) || dashPlugin.defaultSpeed;
        }
        if (pData?.['plugin_dash_ability:cooldown']) {
          dashTimer = Number(pData['plugin_dash_ability:cooldown']) || 0;
        }

        // 8. Play State
        playSeconds = slot.playState?.playSeconds ?? slot.playSeconds ?? 0;
        timerVisible = slot.playState?.timerVisible ?? false;
        timerSeconds = slot.playState?.timerSeconds ?? 0;
        timerRunning = slot.playState?.timerRunning ?? false;
        const nextCds: Record<number, number> = {};
        if (slot.playState?.skillCooldowns) {
          for (const [k, v] of Object.entries(slot.playState.skillCooldowns)) {
            const idx = Number(k);
            if (Number.isFinite(idx) && v > 0) nextCds[idx] = v;
          }
        }
        skillCooldownsRef.current = nextCds;
        setSkillCooldowns(nextCds);
        checkpoint = slot.playState?.checkpoint
          ? { ...slot.playState.checkpoint }
          : { mapId: activeMap.id, x: player?.x ?? slot.playerX, y: player?.y ?? slot.playerY };
        weatherOverrideId = slot.playState?.weatherOverrideId ? slot.playState.weatherOverrideId : null;
        weatherOverrideIntensity = 1;
        particleRuntime.clear();
        const activeWId =
          weatherOverrideId !== null
            ? weatherOverrideId
            : activeMap.weatherPresetId || resolvedPs.activeWeatherPresetId;
        const activeW = resolveWeatherPresetById(activeWId, resolvedPs.presets);
        if (activeW) {
          const { viewW, viewH } = getViewSize();
          particleRuntime.prewarmWeather(activeW, viewW, viewH);
        }

        setPlayPhase('playing');
        setTitleSubModal(null);
        setInGameMenuOpen(false);
        resetCameraToPlayer();
        webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.75);
        webAudioManager.applySceneAudio(resolveMapAudio(activeMap.audio));
        lastLog = `Loaded Slot ${slot.slotIndex + 1}`;
      },
      toggleGlobalSwitch: (key: string, nextVal?: boolean) => {
        globalSwitches[key] = nextVal !== undefined ? nextVal : !globalSwitches[key];
        pushDebugSnapshotNow();
      },
      setGlobalVar: (key: string, val: number) => {
        globalVars[key] = val;
        pushDebugSnapshotNow();
      },
      toggleSelfSwitch: (instanceId: string, key: 'A' | 'B' | 'C' | 'D') => {
        const ent = runtimeEntities.find((e) => e.instanceId === instanceId);
        if (ent) {
          ent.selfSwitches[key] = !ent.selfSwitches[key];
          pushDebugSnapshotNow();
        }
      },
      moveEntity: (instanceId: string, x: number, y: number) => {
        const ent = runtimeEntities.find((e) => e.instanceId === instanceId);
        if (ent) {
          ent.x = Math.max(0, Math.min(activeMap.width * activeMap.tileSize - ent.width, x));
          ent.y = Math.max(0, Math.min(activeMap.height * activeMap.tileSize - ent.height, y));
          pushDebugSnapshotNow();
        }
      },
      destroyEntity: (instanceId: string) => {
        const ent = runtimeEntities.find((e) => e.instanceId === instanceId);
        if (ent && !ent.tags.includes('player')) {
          ent.destroyed = true;
          if (initialEntityIds.has(ent.instanceId)) {
            destroyedInitialEntityIds.add(ent.instanceId);
          }
          pushDebugSnapshotNow();
        }
      },
      refreshDebugSnapshot: () => pushDebugSnapshotNow(),
    };

    const pushDebugSnapshotNow = () => {
      setDebugSnapshot({
        mapId: activeMap.id,
        mapName: activeMap.name,
        camX: Math.round(camX),
        camY: Math.round(camY),
        switches: { ...globalSwitches },
        vars: { ...globalVars },
        entities: runtimeEntities
          .filter((e) => !e.destroyed)
          .map((e) => ({
            instanceId: e.instanceId,
            name: e.name,
            x: Math.round(e.x),
            y: Math.round(e.y),
            tags: [...e.tags],
            selfSwitches: { ...e.selfSwitches },
          })),
      });
    };

    const triggerNearbyInteract = () => {
      if (callStack.length > 0) return;
      const player = runtimeEntities.find((e) => e.tags.includes('player'));
      if (!player) return;
      const px = player.x + player.width / 2;
      const py = player.y + player.height / 2;

      for (const other of runtimeEntities) {
        if (other === player || other.destroyed) continue;
        const ox = other.x + other.width / 2;
        const oy = other.y + other.height / 2;
        if (Math.hypot(px - ox, py - oy) <= activeMap.tileSize * 1.65) {
          const page = resolveActivePage(other);
          const trig = page?.triggers.find((t) => t.triggerType === 'OnInteract');
          if (trig && trig.commands.length > 0) {
            pushFrame(trig.commands, other, player);
            break;
          }
        }
      }
    };

    const getHotkey = (actionId: string) =>
      hudConfig.hotkeys.find((h) => h.actionId === actionId)?.keyCode;

    const onKeyDown = (ev: KeyboardEvent) => {
      const code = ev.code;
      if (code === 'F3' && !ev.repeat) {
        ev.preventDefault();
        setShowDebugOverlay((prev) => {
          const next = !prev;
          if (next) pushDebugSnapshotNow();
          return next;
        });
        return;
      }
      const openMenuCode = getHotkey('open_menu') ?? (gameSystem.menuKey === 'Escape' ? 'Escape' : 'KeyM');
      const openInvCode = getHotkey('open_inventory');
      const openSkillsCode = getHotkey('open_skills');
      const openQuestsCode = getHotkey('open_quests');
      const quickSaveCode = getHotkey('quick_save');
      const quickLoadCode = getHotkey('quick_load');
      const interactCode = getHotkey('interact') ?? 'KeyE';

      const inActivePlay =
        !ev.repeat &&
        !dialogueState &&
        !choiceState &&
        !inputState &&
        !scrollState &&
        playPhaseRef.current === 'playing';

      if (inActivePlay) {
        if (code === 'Escape' || code === openMenuCode) {
          ev.preventDefault();
          keys.clear();
          setCraftingStationFilter('Any');
          setMenuInitialTab(gameSystem.menuSections.find((s) => s.enabled)?.id ?? 'character');
          setInGameMenuOpen((open) => !open);
          return;
        }
        if (code === openInvCode) {
          ev.preventDefault();
          keys.clear();
          setMenuInitialTab('item');
          setInGameMenuOpen(true);
          return;
        }
        if (code === openSkillsCode) {
          ev.preventDefault();
          keys.clear();
          setMenuInitialTab('skill');
          setInGameMenuOpen(true);
          return;
        }
        if (code === openQuestsCode) {
          ev.preventDefault();
          keys.clear();
          setMenuInitialTab('quest');
          setInGameMenuOpen(true);
          return;
        }
        if (!playPausedRef.current && quickSaveCode && code === quickSaveCode) {
          ev.preventDefault();
          runtimeActionsRef.current?.saveToSlot(0);
          return;
        }
        if (!playPausedRef.current && quickLoadCode && code === quickLoadCode) {
          ev.preventDefault();
          try {
            const raw = localStorage.getItem(`makerforge_save_${activeFolderName}_slot_0`);
            if (raw) runtimeActionsRef.current?.loadFromSlot(JSON.parse(raw) as RuntimeSaveSlot);
          } catch {
            // ignore
          }
          return;
        }
        if (!playPausedRef.current) {
          const boundSlot = hudConfig.skillSlots.find((s) => s.hotkeyCode === code);
          if (boundSlot) {
            ev.preventDefault();
            runtimeActionsRef.current?.triggerSkillSlot(boundSlot.slotIndex);
            return;
          }
        }
      }
      if (playPausedRef.current) return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        ev.preventDefault();
      }
      if (choiceState && !ev.repeat) {
        if (code === 'ArrowUp' || code === 'KeyW') {
          choiceState.selectedIdx = Math.max(0, choiceState.selectedIdx - 1);
          return;
        }
        if (code === 'ArrowDown' || code === 'KeyS') {
          choiceState.selectedIdx = Math.min(
            choiceState.branches.length - 1,
            choiceState.selectedIdx + 1
          );
          return;
        }
        if (code === 'Space' || code === interactCode || code === 'Enter') {
          uiBridgeRef.current?.chooseBranch(choiceState.selectedIdx);
          return;
        }
      }
      if (inputState && !ev.repeat) {
        if (/^Digit[0-9]$/.test(code)) {
          const d = code.replace('Digit', '');
          inputState.buffer =
            inputState.buffer === '0'
              ? d
              : inputState.buffer.length < inputState.digits
                ? inputState.buffer + d
                : inputState.buffer;
          return;
        }
        if (code === 'Backspace') {
          inputState.buffer = inputState.buffer.slice(0, -1) || '0';
          return;
        }
        if (code === 'Enter' || code === 'Space') {
          uiBridgeRef.current?.submitNumber(Number(inputState.buffer) || 0);
          return;
        }
      }
      const pModeNow = resolveMapPhysicsMode(activeMap);
      const isJumpKey =
        code === 'KeyK' ||
        (code === 'Space' && pModeNow !== 'TopDown2D') ||
        ((code === 'KeyW' || code === 'ArrowUp') &&
          (pModeNow === 'SidePlatformer2D' || pModeNow === 'ArenaFighter2D'));
      if (isJumpKey && !ev.repeat && !dialogueState && !choiceState && !inputState && !scrollState) {
        const plJump = runtimeEntities.find((e) => e.tags.includes('player') && !e.destroyed);
        const jumpMods = plJump ? aggregateStatusModifiers(getEntityStatuses(plJump)) : null;
        if (!jumpMods?.preventsMovement) {
          jumpQueued = true;
          pressedInputsThisFrame.add('K');
          pressedInputsThisFrame.add('SPACE');
          motionTracker.recordButton('K', elapsed);
        }
      }

      if ((code === interactCode || code === 'KeyE' || (code === 'Space' && pModeNow === 'TopDown2D')) && !ev.repeat) {
        if (dialogueState) uiBridgeRef.current?.advanceDialogue();
        else if (scrollState) uiBridgeRef.current?.dismissScrolling();
        else triggerNearbyInteract();
      }
      if ((code === 'KeyJ' || code === 'KeyF') && !ev.repeat) {
        pressedInputsThisFrame.add('J');
        motionTracker.recordButton('J', elapsed);
        const pl = runtimeEntities.find((e) => e.tags.includes('player') && !e.destroyed);
        if (pl) {
          const plActionMods = aggregateStatusModifiers(getEntityStatuses(pl));
          if (plActionMods.preventsAction) {
            spawnFloatingCombatText(pl, 'LOCKED!', 'status', {
              colorOverride: plActionMods.dominantColor ?? '#facc15',
            });
            lastLog = 'Cannot act while controlled by status effect!';
            keys.add(code);
            return;
          }
          const activeKit = pluginsConfig?.activeGenreKit;
          const runGunActive =
            activeKit === 'RunAndGun_Contra' ||
            Boolean(pluginsConfig?.plugins.some((p) => p.id === 'plugin_kit_rungun_contra' && p.enabled));
          const qcfSpecial =
            (pModeNow === 'ArenaFighter2D' || activeKit === 'Fighter_MUGEN') &&
            motionTracker.matchesCommand('236+J', elapsed);

          if (qcfSpecial) {
            motionTracker.consumeButton('J');
            const fDir = pl.facingX ?? (dashDirX >= 0 ? 1 : -1);
            const spClip =
              clips.find((c) => c.clipId === 'clip_hero_slash') ??
              clips.find((c) => c.spriteId === pl.spriteId) ??
              clips[0];
            if (spClip) startEntityClipAnim(pl, spClip, fDir, 0, 1.65);
            runtimeEntities.push({
              instanceId: 'qcf_' + Math.random().toString(36).slice(2, 7),
              name: 'Hadouken Wave',
              prefabId: 'prefab_fireball',
              x: pl.x + pl.width * 0.5 + fDir * 18,
              y: pl.y + pl.height * 0.45 - 8,
              vx: fDir * 420,
              vy: 0,
              width: 18,
              height: 18,
              offsetX: 0,
              offsetY: 0,
              footOffset: 0,
              isSolid: false,
              isStatic: false,
              tags: ['player_projectile'],
              behaviorId: '',
              localVars: { _comboMult: 1.75 },
              selfSwitches: {},
              cooldownReset: 0,
              invulnTimer: 0,
              moveQueue: [],
              z: pl.z ?? 0,
              vz: 0,
              facingX: fDir,
            });
            webAudioManager.playSfx('assets/audio/sfx/fire_cast.wav', 0.9);
            lastLog = 'SPECIAL 236+J (QCF Hadouken)!';
          } else if (runGunActive && runGunCooldown <= 0) {
            runGunCooldown = 0.14;
            let aimX = 0;
            let aimY = 0;
            if (keys.has('KeyA') || keys.has('ArrowLeft')) aimX -= 1;
            if (keys.has('KeyD') || keys.has('ArrowRight')) aimX += 1;
            if (keys.has('KeyW') || keys.has('ArrowUp')) aimY -= 1;
            if (keys.has('KeyS') || keys.has('ArrowDown')) aimY += 1;
            if (aimX === 0 && aimY === 0) aimX = pl.facingX ?? (dashDirX >= 0 ? 1 : -1);
            const alen = Math.hypot(aimX, aimY) || 1;
            const bulletSpeed = Number(
              pluginsConfig?.plugins.find((p) => p.id === 'plugin_kit_rungun_contra')?.parameters
                ?.bulletSpeed ?? 520
            );
            runtimeEntities.push({
              instanceId: 'bullet_' + Math.random().toString(36).slice(2, 7),
              name: 'Contra Round',
              prefabId: 'prefab_fireball',
              x: pl.x + pl.width * 0.5 - 5 + (aimX / alen) * 14,
              y: pl.y + pl.height * 0.45 - 5 + (aimY / alen) * 14,
              vx: (aimX / alen) * bulletSpeed,
              vy: (aimY / alen) * bulletSpeed,
              width: 10,
              height: 10,
              offsetX: 0,
              offsetY: 0,
              footOffset: 0,
              isSolid: false,
              isStatic: false,
              tags: ['player_projectile'],
              behaviorId: '',
              localVars: { _comboMult: 0.9 },
              selfSwitches: {},
              cooldownReset: 0,
              invulnTimer: 0,
              moveQueue: [],
            });
            webAudioManager.playSfx('assets/audio/sfx/slash.wav', 0.7);
            lastLog = `8-Way Fire (${Math.round(aimX)},${Math.round(aimY)})`;
          } else {
            const comboTry = triggerComboInput(comboState, gameSystem.combos ?? [], code);
            if (comboTry.accepted && comboTry.step) {
              const stepSkill = gameSystem.skills.find((s) => s.id === comboTry.step!.skillId);
              const targetClipId = comboTry.step.clipId || stepSkill?.clipId || 'clip_hero_slash';
              const stepClip =
                clips.find((c) => c.clipId === targetClipId) ??
                clips.find((c) => c.spriteId === pl.spriteId) ??
                clips[0];
              if (stepClip) {
                startEntityClipAnim(pl, stepClip, dashDirX, dashDirY, comboTry.step.damageMultiplier);
                lastLog = comboState.statusMessage || `${comboTry.combo?.name}: ${stepSkill?.name ?? comboTry.step.skillId}`;
              }
            } else if (!comboState.activeComboId && comboState.finisherCooldownTimer <= 0) {
              const slashClip =
                clips.find((c) => c.clipId === 'clip_hero_slash') ??
                clips.find((c) => c.spriteId === pl.spriteId) ??
                clips[0];
              if (slashClip && !pl.activeAnim) {
                startEntityClipAnim(pl, slashClip, dashDirX, dashDirY, 1);
                lastLog = `Slash (${slashClip.name})!`;
              }
            } else {
              lastLog = comboTry.reason ?? 'Combo timing missed';
            }
          }
        }
      }
      keys.add(code);
    };
    const onKeyUp = (ev: KeyboardEvent) => keys.delete(ev.code);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const collidesTile = (ent: RuntimeEnt, testX: number, testY: number): boolean => {
      const ts = activeMap.tileSize;
      const cfg = resolveMapCamera(activeMap.camera);
      const loopX = isScrollLoopAxisX(cfg);
      const loopY = isScrollLoopAxisY(cfg);
      const left = testX + ent.offsetX;
      const top = testY + ent.offsetY;
      const right = left + ent.width - 1;
      const bottom = top + ent.height - 1;
      const minC = loopX ? Math.floor(left / ts) : Math.max(0, Math.floor(left / ts));
      const maxC = loopX ? Math.floor(right / ts) : Math.min(activeMap.width - 1, Math.floor(right / ts));
      const minR = loopY ? Math.floor(top / ts) : Math.max(0, Math.floor(top / ts));
      const maxR = loopY ? Math.floor(bottom / ts) : Math.min(activeMap.height - 1, Math.floor(bottom / ts));

      for (const layer of activeMap.layers) {
        if (!layer.hasCollision) continue;
        for (let r = minR; r <= maxR; r++) {
          const wr = loopY ? ((r % activeMap.height) + activeMap.height) % activeMap.height : r;
          for (let c = minC; c <= maxC; c++) {
            const wc = loopX ? ((c % activeMap.width) + activeMap.width) % activeMap.width : c;
            const tileId = layer.tiles[wr * activeMap.width + wc];
            if (tileId >= 0) {
              const def = tiles.find((t) => t.id === tileId);
              if (!def || !def.passable) return true;
            }
          }
        }
      }
      return false;
    };

    const stepCoroutineStack = (dt: number, elapsed: number) => {
      if (dialogueState || choiceState || inputState || scrollState) return;
      if (waitFrames > 0) {
        waitFrames--;
        return;
      }
      if (waitTimer > 0) {
        waitTimer = Math.max(0, waitTimer - dt);
        if (waitTimer > 0) return;
      }

      let ops = 0;
      while (callStack.length > 0 && ops < MAX_LOOP_ITERATIONS) {
        ops++;
        const frame = callStack[callStack.length - 1];
        if (frame.pc >= frame.commands.length) {
          if (frame.isLoop && (frame.remainingLoops === -1 || --frame.remainingLoops! > 0)) {
            frame.pc = 0;
            continue;
          }
          callStack.pop();
          continue;
        }

        const cmd = frame.commands[frame.pc++];
        if (cmd.type === 'Wait') {
          if (cmd.frames && cmd.frames > 0) waitFrames = cmd.frames;
          else waitTimer = Math.max(0, cmd.seconds);
          return;
        }
        if (cmd.type === 'TintScreen' && cmd.waitForCompletion && cmd.duration > 0) {
          execImmediateSingle(cmd, frame.self, frame.other, dt, elapsed, frame.localArgs);
          waitTimer = Math.max(0, cmd.duration);
          return;
        }
        if (cmd.type === 'ShowText') {
          dialogueState = {
            speaker: resolveArgs(cmd.speaker, frame.localArgs),
            text: resolveArgs(cmd.text, frame.localArgs),
            progress: 0,
            speed: Math.max(15, cmd.typewriterSpeed),
            position: cmd.position,
          };
          return;
        }
        if (cmd.type === 'ShowChoices') {
          choiceState = {
            prompt: resolveArgs(cmd.prompt, frame.localArgs),
            branches: cmd.branches,
            selectedIdx: 0,
            frame,
          };
          return;
        }
        if (cmd.type === 'InputNumber') {
          inputState = { varKey: cmd.variableKey, digits: cmd.digits, buffer: '0' };
          return;
        }
        if (cmd.type === 'ShowScrollingText') {
          scrollState = {
            text: resolveArgs(cmd.text, frame.localArgs),
            y: canvasH - 40,
            speed: cmd.scrollSpeed,
          };
          return;
        }
        if (cmd.type === 'IfCondition') {
          const next = evalIf(cmd, frame.self, frame.localArgs)
            ? cmd.thenCommands
            : cmd.elseCommands;
          if (next.length > 0) {
            pushFrame(next, frame.self, frame.other, frame.localArgs);
          }
          continue;
        }
        if (cmd.type === 'Loop') {
          if (cmd.commands.length > 0) {
            pushFrame(
              cmd.commands,
              frame.self,
              frame.other,
              frame.localArgs,
              true,
              cmd.repeatCount <= 0 ? -1 : cmd.repeatCount
            );
          }
          continue;
        }
        if (cmd.type === 'BreakLoop') {
          while (callStack.length > 0) {
            const popped = callStack.pop();
            if (popped?.isLoop) break;
          }
          continue;
        }
        if (cmd.type === 'JumpToLabel') {
          if (frame.labels[cmd.labelName] !== undefined) {
            frame.pc = frame.labels[cmd.labelName];
          }
          continue;
        }
        if (cmd.type === 'ExitEventProcessing') {
          callStack.length = 0;
          return;
        }
        if (cmd.type === 'CallCommonEvent') {
          const ce = commonEvents.find((c) => c.id === cmd.commonEventId);
          if (ce) pushFrame(ce.commands, frame.self, frame.other, frame.localArgs);
          continue;
        }
        if (cmd.type === 'CallEntityEvent') {
          const tgt = runtimeEntities.find(
            (e) =>
              !e.destroyed &&
              (e.instanceId === cmd.targetSelector || e.tags.includes(cmd.targetSelector))
          );
          if (tgt) {
            const pg = resolveActivePage(tgt);
            const tr = pg?.triggers.find((t) => t.triggerType === cmd.triggerType);
            if (tr && tr.commands.length > 0) {
              pushFrame(tr.commands, tgt, frame.self, frame.localArgs);
            }
          }
          continue;
        }
        if (cmd.type === 'CallJson') {
          if (!isConfinedJsonPath(cmd.filePath)) {
            lastLog = `Blocked invalid CallJson path: ${cmd.filePath}`;
            continue;
          }
          const script = jsonCache.get(cmd.filePath);
          if (script && script.commands.length > 0) {
            const resolvedParams: Record<string, string> = { ...script.parameters };
            for (const [k, v] of Object.entries(cmd.parameters)) {
              resolvedParams[k] = resolveArgs(v, frame.localArgs);
            }
            pushFrame(script.commands, frame.self, frame.other, resolvedParams);
          }
          continue;
        }
        if (cmd.type === 'SetMoveRoute') {
          const tgt =
            cmd.targetInstanceId === 'Self'
              ? frame.self
              : cmd.targetInstanceId === 'Player'
                ? runtimeEntities.find((e) => e.tags.includes('player'))
                : runtimeEntities.find((e) => e.instanceId === cmd.targetInstanceId);
          if (tgt) {
            tgt.moveQueue.push(...cmd.steps);
          }
          continue;
        }
        if (cmd.type === 'SaveGame' && cmd.mode === 'OpenMenu') {
          keys.clear();
          setMenuInitialTab('save');
          setInGameMenuOpen(true);
          return;
        }
        if (cmd.type === 'LoadGame' && cmd.mode === 'OpenMenu') {
          keys.clear();
          setMenuInitialTab('load');
          setInGameMenuOpen(true);
          return;
        }

        execImmediateSingle(cmd, frame.self, frame.other, dt, elapsed, frame.localArgs);
      }
    };

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastDebugSync = 0;
    let lastMinimapSync = 0;
    let lastMinimapMapId = '';

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (playPausedRef.current) {
        const pausedPl = runtimeEntities.find((e) => e.tags.includes('player') && !e.destroyed);
        setHudState({
          hp: Math.max(0, Math.round(globalVars.player_hp ?? 100)),
          maxHp: maxHpCap,
          mp: Math.max(0, Math.round(globalVars.player_mp ?? 45)),
          maxMp: maxMpCap,
          gold: Math.round(globalVars.gold ?? 0),
          mapName: activeMap.name,
          playSeconds: Math.round(playSeconds),
          dashUnlocked: dashPlugin.enabled && globalVars.dash_unlocked > 0,
          dashCd: Math.round(dashTimer * 10) / 10,
          timerVisible,
          timerSeconds: Math.ceil(timerSeconds),
          log: lastLog,
          statuses: pausedPl ? [...getEntityStatuses(pausedPl)] : [],
        });
        rafId = requestAnimationFrame(tick);
        return;
      }

      elapsed += dt;
      playSeconds += dt;

      if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 2.5);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (timerRunning && timerSeconds > 0) {
        timerSeconds = Math.max(0, timerSeconds - dt);
        if (timerSeconds <= 0) timerRunning = false;
      }

      if (dialogueState) {
        const speedMult =
          textSpeedRef.current === 'Instant'
            ? 9999
            : textSpeedRef.current === 'Fast'
              ? 2.2
              : 1;
        dialogueState.progress = Math.min(
          dialogueState.text.length,
          dialogueState.progress + dialogueState.speed * speedMult * dt
        );
        setDialogue({
          speaker: dialogueState.speaker,
          text: dialogueState.text,
          shownChars: Math.floor(dialogueState.progress),
          position: dialogueState.position,
        });
      } else {
        setDialogue(null);
      }

      if (choiceState) {
        setChoicesUi({
          prompt: choiceState.prompt,
          labels: choiceState.branches.map((b) => b.label),
          selectedIdx: choiceState.selectedIdx,
        });
      } else {
        setChoicesUi(null);
      }

      if (inputState) {
        setNumberUi({ ...inputState });
      } else {
        setNumberUi(null);
      }

      if (scrollState) {
        scrollState.y -= scrollState.speed * dt;
        if (scrollState.y < -120) {
          scrollState = null;
          setScrollingText(null);
        } else {
          setScrollingText({ text: scrollState.text, y: scrollState.y });
        }
      }

      setScreenFx({ flashColor, flashAlpha, tintColor, tintAlpha });

      const blocking = Boolean(dialogueState || choiceState || inputState || scrollState);
      if (!blocking && hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - dt);
        shakeTimer = Math.max(shakeTimer, 0.02);
      } else if (!blocking) {
        if (dashTimer > 0) dashTimer = Math.max(0, dashTimer - dt);
        if (dashActiveTimer > 0) dashActiveTimer = Math.max(0, dashActiveTimer - dt);
        if (runGunCooldown > 0) runGunCooldown = Math.max(0, runGunCooldown - dt);
        stepComboDirector(comboState, gameSystem.combos ?? [], dt);
        const cdKeys = Object.keys(skillCooldownsRef.current);
        if (cdKeys.length > 0) {
          let changed = false;
          const nextCds: Record<number, number> = {};
          for (const k of cdKeys) {
            const idx = Number(k);
            const rem = (skillCooldownsRef.current[idx] ?? 0) - dt;
            if (rem > 0.02) {
              nextCds[idx] = rem;
              changed = true;
            } else if ((skillCooldownsRef.current[idx] ?? 0) > 0) {
              changed = true;
            }
          }
          if (changed) {
            skillCooldownsRef.current = nextCds;
            setSkillCooldowns(nextCds);
          }
        }

        const physicsMode = resolveMapPhysicsMode(activeMap);
        const nearestEnemyForFacing = runtimeEntities.find(
          (e) => e.tags.includes('enemy') && !e.destroyed
        );

        for (const ent of runtimeEntities) {
          if (ent.invulnTimer > 0) ent.invulnTimer = Math.max(0, ent.invulnTimer - dt);
          if ((ent.hitstunTimer ?? 0) > 0) ent.hitstunTimer = Math.max(0, (ent.hitstunTimer ?? 0) - dt);
          if ((ent.blockstunTimer ?? 0) > 0) ent.blockstunTimer = Math.max(0, (ent.blockstunTimer ?? 0) - dt);

          if (ent.moveQueue.length > 0) {
            const st = ent.moveQueue.shift()!;
            if (st.action === 'MoveLeft') ent.x -= st.value;
            else if (st.action === 'MoveRight') ent.x += st.value;
            else if (st.action === 'MoveUp') ent.y -= st.value;
            else if (st.action === 'MoveDown') ent.y += st.value;
          }
          if (ent.tags.includes('player')) {
            const speed = Number(ent.localVars.speed ?? 165);
            let rawX: -1 | 0 | 1 = 0;
            let rawY: -1 | 0 | 1 = 0;
            if (keys.has('KeyA') || keys.has('ArrowLeft')) rawX = -1;
            if (keys.has('KeyD') || keys.has('ArrowRight')) rawX = rawX === -1 ? 0 : 1;
            if (keys.has('KeyW') || keys.has('ArrowUp')) rawY = -1;
            if (keys.has('KeyS') || keys.has('ArrowDown')) rawY = rawY === -1 ? 0 : 1;

            if (physicsMode === 'ArenaFighter2D' && nearestEnemyForFacing) {
              const pCx = ent.x + ent.width * 0.5;
              const eCx = nearestEnemyForFacing.x + nearestEnemyForFacing.width * 0.5;
              ent.facingX = eCx >= pCx ? 1 : -1;
              dashDirX = ent.facingX;
              dashDirY = 0;
              ent.isGuarding =
                rawX * ent.facingX < 0 &&
                !ent.activeAnim &&
                (ent.hitstunTimer ?? 0) <= 0;
            } else {
              if (rawX !== 0) ent.facingX = rawX;
              ent.isGuarding = false;
            }

            motionTracker.recordDirection(rawX, rawY, ent.facingX ?? 1, elapsed);

            // Evaluate Visual State Machine (FSM) if attached & enabled
            const playerBeh = behaviors[ent.behaviorId];
            let fsmSpeedScale = 1;
            if (playerBeh?.stateMachine?.enabled && playerBeh.stateMachine.states.length > 0) {
              const animDone = !ent.activeAnim;
              const fsmStep = stepEntityFsm(playerBeh.stateMachine, ent.fsmStateId, {
                grounded: ent.grounded ?? true,
                moving: rawX !== 0 || (physicsMode !== 'SidePlatformer2D' && physicsMode !== 'ArenaFighter2D' && rawY !== 0),
                animFinished: animDone,
                hitstunActive: (ent.hitstunTimer ?? 0) > 0,
                guarding: Boolean(ent.isGuarding),
                hpPercent:
                  maxHpCap > 0
                    ? Math.round(((globalVars.player_hp ?? 100) / maxHpCap) * 100)
                    : 100,
                pressedInputs: pressedInputsThisFrame,
                matchesMotion: (pat) => motionTracker.matchesCommand(pat, elapsed),
                localNumbers: Object.fromEntries(
                  Object.entries(ent.localVars).map(([k, v]) => [k, Number(v) || 0])
                ),
              });
              if (fsmStep.transitioned) {
                ent.fsmStateId = fsmStep.nextState.id;
                ent.fsmElapsed = 0;
                if ((fsmStep.nextState.vzImpulse ?? 0) > 0 && physicsMode === 'BeltScroller25D' && (ent.z ?? 0) <= 1) {
                  ent.vz = fsmStep.nextState.vzImpulse;
                  ent.grounded = false;
                }
                if (fsmStep.nextState.grantInvuln) {
                  ent.invulnTimer = Math.max(ent.invulnTimer, 0.25);
                }
                if (fsmStep.nextState.clipId && !ent.activeAnim && fsmStep.nextState.kind !== 'Idle' && fsmStep.nextState.kind !== 'Move') {
                  const stClip = clips.find((c) => c.clipId === fsmStep.nextState.clipId);
                  if (stClip) {
                    startEntityClipAnim(ent, stClip, ent.facingX ?? 1, 0, 1);
                  }
                }
              } else {
                ent.fsmElapsed = (ent.fsmElapsed ?? 0) + dt;
              }
              fsmSpeedScale = fsmStep.nextState.moveSpeedScale ?? 1;
            }

            const plStatusMods = aggregateStatusModifiers(getEntityStatuses(ent));
            let ix: number = plStatusMods.preventsMovement ? 0 : rawX;
            let iy: number =
              plStatusMods.preventsMovement ||
              physicsMode === 'SidePlatformer2D' ||
              physicsMode === 'ArenaFighter2D'
                ? 0
                : rawY;
            if (ix !== 0 && iy !== 0) {
              ix *= 0.7071;
              iy *= 0.7071;
            }
            if ((ix !== 0 || iy !== 0) && physicsMode !== 'ArenaFighter2D') {
              dashDirX = ix;
              dashDirY = iy;
            }

            const dashHotkey = getHotkey('dash') ?? 'ShiftLeft';
            if (
              !plStatusMods.preventsMovement &&
              dashPlugin.enabled &&
              globalVars.dash_unlocked > 0 &&
              dashTimer <= 0 &&
              (keys.has(dashHotkey) || keys.has('ShiftLeft') || keys.has('ShiftRight'))
            ) {
              dashTimer = globalVars.dash_cooldown || 0.75;
              dashActiveTimer = 0.14;
              webAudioManager.playSfx('assets/audio/sfx/dash.wav', 0.85);
              lastLog = 'Dash!';
            }

            if (plStatusMods.preventsMovement || (ent.hitstunTimer ?? 0) > 0 || (ent.blockstunTimer ?? 0) > 0) {
              ent.vx *= 0.8;
              if (physicsMode !== 'SidePlatformer2D' && physicsMode !== 'ArenaFighter2D') {
                ent.vy *= 0.8;
              }
            } else if (dashActiveTimer > 0) {
              const dSpeed = (globalVars.dash_speed || 460) * plStatusMods.moveSpeedMultiplier;
              ent.vx = dashDirX * dSpeed;
              if (physicsMode !== 'SidePlatformer2D' && physicsMode !== 'ArenaFighter2D') {
                ent.vy = dashDirY * dSpeed;
              }
            } else {
              const effSpeed = speed * fsmSpeedScale * plStatusMods.moveSpeedMultiplier;
              ent.vx = ix * effSpeed + ent.vx * 0.18;
              if (physicsMode !== 'SidePlatformer2D' && physicsMode !== 'ArenaFighter2D') {
                ent.vy = iy * effSpeed + ent.vy * 0.18;
              }
            }
          }
        }
        pressedInputsThisFrame.clear();

        const snapshot = [...runtimeEntities];
        for (const ent of snapshot) {
          if (ent.destroyed) continue;
          const page = resolveActivePage(ent);
          if (page) {
            for (const trig of page.triggers) {
              if (trig.triggerType === 'EveryFrame') {
                runImmediateBlock(trig.commands, ent, null, dt, elapsed);
              }
            }
          }
        }

        // Step Tactical Enemy AI (Enemy Type, Tactic, Smart Reactions: Evade, Pack Call, Guard, Telegraph, Counter, Retreat)
        const playerEnt = runtimeEntities.find((e) => e.tags.includes('player') && !e.destroyed);
        const liveAlliesAndPlayer = runtimeEntities.filter(
          (e) => !e.destroyed && (e.tags.includes('player') || e.tags.includes('ally'))
        );
        const liveEnemiesList = runtimeEntities.filter(
          (e) => !e.destroyed && e.tags.includes('enemy') && e.enemyAi?.enabled
        );
        const incomingPlayerProjs = runtimeEntities
          .filter((e) => !e.destroyed && e.tags.includes('player_projectile'))
          .map((p) => ({ x: p.x + p.width * 0.5, y: p.y + p.height * 0.5, vx: p.vx, vy: p.vy }));

        const toTacticalActor = (e: RuntimeEnt): TacticalEnemyActor => {
          const curHp = Number(e.localVars.hp ?? 100);
          const maxHp = Math.max(80, Number(e.localVars.max_hp ?? curHp));
          return {
            instanceId: e.instanceId,
            x: e.x,
            y: e.y,
            width: e.width,
            height: e.height,
            spawnX: Number(e.localVars._spawnX ?? e.x),
            spawnY: Number(e.localVars._spawnY ?? e.y),
            vx: e.vx,
            vy: e.vy,
            hp: curHp,
            maxHp,
            enemyAi: e.enemyAi!,
            aiTimer: e.aiTimer ?? 0,
            aiCooldown: e.aiCooldown ?? 0,
            aiTargetPos: e.aiTargetPos ?? null,
            aiPhase2Active: e.aiPhase2Active,
            evadeCooldownTimer: e.aiEvadeCdTimer ?? 0,
            evadeBurstTimer: e.aiEvadeBurstTimer ?? 0,
            evadeVx: e.aiEvadeVx ?? 0,
            evadeVy: e.aiEvadeVy ?? 0,
            retreatBurstTimer: e.aiRetreatBurstTimer ?? 0,
            telegraphTimer: e.aiTelegraphTimer ?? 0,
            ambushTriggered: Boolean(e.aiAmbushTriggered),
            aggroAlertTimer: e.aiAggroAlertTimer ?? 0,
            counterTimer: e.aiCounterTimer ?? 0,
            flankSign: e.aiFlankSign ?? 1,
            isAttacking: Boolean(e.activeAnim),
          };
        };

        const enemyActorsSnapshot = liveEnemiesList.map(toTacticalActor);

        for (let ei = 0; ei < liveEnemiesList.length; ei++) {
          const ent = liveEnemiesList[ei];
          if (ent.destroyed) continue;
          const eStatusMods = aggregateStatusModifiers(getEntityStatuses(ent));
          if (eStatusMods.preventsAction || eStatusMods.preventsMovement) {
            ent.vx *= 0.72;
            ent.vy *= 0.72;
            ent.isGuarding = false;
            continue;
          }
          const ai = ent.enemyAi!;
          if ((ent.aiAggroAlertTimer ?? 0) > 0) {
            ent.aiAggroAlertTimer = Math.max(0, (ent.aiAggroAlertTimer ?? 0) - dt);
          }

          if (!playerEnt) continue;
          // Choose nearest threat (Player or Tank/Guardian ally close by)
          let primaryThreat = playerEnt;
          let bestThreatDist = Math.hypot(
            playerEnt.x - ent.x,
            playerEnt.y - ent.y
          );
          for (const cand of liveAlliesAndPlayer) {
            const d = Math.hypot(cand.x - ent.x, cand.y - ent.y);
            const tauntBias =
              cand.companionConfig?.combatClass === 'Guardian' ||
              cand.companionConfig?.combatClass === 'PetTank'
                ? 0.72
                : 1.0;
            if (d * tauntBias < bestThreatDist) {
              bestThreatDist = d * tauntBias;
              primaryThreat = cand;
            }
          }

          const edx = primaryThreat.x + primaryThreat.width * 0.5 - (ent.x + ent.width * 0.5);
          const edy = primaryThreat.y + primaryThreat.height * 0.5 - (ent.y + ent.height * 0.5);
          const dist = Math.hypot(edx, edy) || 1;

          // Boss Phase 2 check
          if (ai.preset === 'BossPhase' || resolveEnemyAiSettings(ai).enemyType === 'Boss') {
            const curHp = Number(ent.localVars.hp ?? 100);
            const maxHp = Math.max(100, Number(ent.localVars.max_hp ?? curHp));
            const hpRatio = (curHp / maxHp) * 100;
            if (hpRatio <= ai.bossPhaseThresholdHpPercent && !ent.aiPhase2Active) {
              ent.aiPhase2Active = true;
              shakeTimer = 0.5;
              shakePower = 7;
              webAudioManager.playSfx('assets/audio/sfx/roar.wav', 0.95);
              lastLog = `⚠️ ${ent.name} Cuồng Nộ Phase 2!`;
              ent.pointLight = {
                enabled: true,
                color: ai.bossPhase2AuraColor || '#ef4444',
                radius: 130,
                intensity: 1.15,
                flickerSpeed: 15,
                flickerAmount: 0.35,
                offsetX: 0,
                offsetY: 0,
              };
              if (ai.phase2ClipId) {
                const p2Clip = clips.find((c) => c.clipId === ai.phase2ClipId);
                if (p2Clip) {
                  startEntityClipAnim(ent, p2Clip, edx / dist, edy / dist, ai.bossPhase2AttackBuff || 1.5, {
                    targetEntityId: primaryThreat.instanceId,
                  });
                }
              }
            }
          }

          const stepRes = stepEnemyTacticalAi({
            enemy: enemyActorsSnapshot[ei],
            primaryTarget: {
              instanceId: primaryThreat.instanceId,
              x: primaryThreat.x,
              y: primaryThreat.y,
              width: primaryThreat.width,
              height: primaryThreat.height,
              isAttacking: Boolean(primaryThreat.activeAnim),
              isAllyOrPlayer: true,
            },
            nearbyEnemies: enemyActorsSnapshot,
            incomingProjectiles: incomingPlayerProjs,
            collisionGrid,
            mapWidth: activeMap.width,
            mapHeight: activeMap.height,
            tileSize: activeMap.tileSize,
            dt,
          });

          ent.vx = stepRes.vx * eStatusMods.moveSpeedMultiplier;
          ent.vy = stepRes.vy * eStatusMods.moveSpeedMultiplier;
          ent.facingX = stepRes.facingX;
          ent.isGuarding = stepRes.isGuarding;
          ent.aiTimer = stepRes.nextAiTimer;
          ent.aiCooldown = stepRes.nextAiCooldown;
          ent.aiTargetPos = stepRes.nextAiTargetPos;
          ent.aiEvadeCdTimer = stepRes.nextEvadeCooldownTimer;
          ent.aiEvadeBurstTimer = stepRes.nextEvadeBurstTimer;
          ent.aiEvadeVx = stepRes.nextEvadeVx;
          ent.aiEvadeVy = stepRes.nextEvadeVy;
          ent.aiRetreatBurstTimer = stepRes.nextRetreatBurstTimer;
          ent.aiTelegraphTimer = stepRes.nextTelegraphTimer;
          ent.aiAmbushTriggered = stepRes.nextAmbushTriggered;
          ent.aiCounterTimer = stepRes.nextCounterTimer;

          if (stepRes.alertedAllyIds.length > 0) {
            for (const allyId of stepRes.alertedAllyIds) {
              const allyEnt = liveEnemiesList.find((e) => e.instanceId === allyId);
              if (allyEnt) allyEnt.aiAggroAlertTimer = 5.0;
            }
          }

          if (stepRes.triggeredEvade) {
            ent.vfxFlashColor = '#38bdf8';
            ent.vfxFlashAlpha = 0.55;
            webAudioManager.playSfx('assets/audio/sfx/dash.wav', 0.45);
            lastLog = `${ent.name}: ${stepRes.statusBanner ?? 'Né đòn!'}`;
          }
          if (stepRes.triggeredAmbush) {
            ent.vfxFlashColor = '#f59e0b';
            ent.vfxFlashAlpha = 0.6;
            lastLog = `${ent.name} phục kích!`;
          }
          if (stepRes.healAllyId && stepRes.healAllyAmount > 0) {
            const allyToHeal = liveEnemiesList.find((e) => e.instanceId === stepRes.healAllyId);
            if (allyToHeal) {
              const cur = Number(allyToHeal.localVars.hp ?? 80);
              const mx = Math.max(80, Number(allyToHeal.localVars.max_hp ?? cur));
              allyToHeal.localVars.hp = Math.min(mx, cur + stepRes.healAllyAmount);
              allyToHeal.vfxFlashColor = '#22c55e';
              allyToHeal.vfxFlashAlpha = 0.65;
              spawnFloatingCombatText(allyToHeal, `+${stepRes.healAllyAmount}`, 'heal');
              ent.vfxFlashColor = '#34d399';
              ent.vfxFlashAlpha = 0.45;
              webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.45);
              lastLog = `${ent.name} hồi +${stepRes.healAllyAmount} HP cho ${allyToHeal.name}`;
            }
          }
          const eCombatStats = getEntityCombatStats(ent, 14, 14);
          if (stepRes.triggeredCounterStrike || stepRes.triggeredMeleeStrike) {
            const buff =
              (ent.aiPhase2Active ? (ai.bossPhase2AttackBuff || 1.5) : 1) *
              (stepRes.triggeredCounterStrike ? 1.25 : 1) *
              eStatusMods.attackMultiplier;
            if (ai.attackClipId) {
              const atkClip = clips.find((c) => c.clipId === ai.attackClipId);
              if (atkClip) {
                startEntityClipAnim(ent, atkClip, edx / dist, edy / dist, buff, {
                  targetEntityId: primaryThreat.instanceId,
                });
              }
            } else {
              const dmg = Math.max(5, Math.round(10 * buff));
              if (primaryThreat.invulnTimer <= 0) {
                applyCombatDamageToTarget(
                  primaryThreat,
                  dmg,
                  (edx / dist) * 140,
                  (edy / dist) * 140,
                  stepRes.triggeredCounterStrike ? `${ent.name} (Phản kích)` : ent.name,
                  {
                    onHitStatuses: ai.onHitStatusEffects,
                    attackerAtk: eCombatStats.atk,
                    attackerMat: eCombatStats.mat,
                    attackerLevel: eCombatStats.level,
                  }
                );
              }
            }
          }
          if (stepRes.triggeredRangedShot) {
            const pSpeed = ai.projectileSpeed || 230;
            const enemyStatusJson =
              ai.onHitStatusEffects && ai.onHitStatusEffects.length > 0
                ? JSON.stringify(ai.onHitStatusEffects)
                : '';
            runtimeEntities.push({
              instanceId: `enemy_proj_${Date.now()}_${Math.random()}`,
              name: 'Enemy Shot',
              prefabId: ai.projectilePrefab || 'prefab_totem',
              x: ent.x + ent.width * 0.5 - 6,
              y: ent.y + ent.height * 0.5 - 6,
              vx: (edx / dist) * pSpeed,
              vy: (edy / dist) * pSpeed,
              width: 12,
              height: 12,
              offsetX: 0,
              offsetY: 0,
              footOffset: 0,
              isSolid: false,
              isStatic: false,
              tags: ['projectile'],
              behaviorId: '',
              localVars: {
                ttl: 2.5,
                _flatDmg: Math.max(6, Math.round(10 * eStatusMods.attackMultiplier)),
                _onHitStatusJson: enemyStatusJson,
                _attackerAtk: eCombatStats.atk,
                _attackerMat: eCombatStats.mat,
                _attackerLv: eCombatStats.level,
              },
              selfSwitches: {},
              cooldownReset: 0,
              invulnTimer: 0,
              moveQueue: [],
              activeAnim: null,
            });
            webAudioManager.playSfx('assets/audio/sfx/fireball.wav', 0.65);
            if (ai.attackClipId) {
              const atkClip = clips.find((c) => c.clipId === ai.attackClipId);
              if (atkClip) {
                startEntityClipAnim(ent, atkClip, edx / dist, edy / dist, 1, {
                  dealDamage: false,
                  targetEntityId: primaryThreat.instanceId,
                });
              }
            }
          }
        }

        // Step Party Member & Pet Combat AI by Class
        if (playerEnt) {
          const companionEnts = runtimeEntities.filter(
            (e) => !e.destroyed && e.tags.includes('ally') && e.companionConfig
          );
          const allySnapshots = [
            {
              id: playerEnt.instanceId,
              kind: 'player' as const,
              name: gameSystem.characters[0]?.name || playerEnt.name || 'Hero',
              x: playerEnt.x + playerEnt.width * 0.5,
              y: playerEnt.y + playerEnt.height * 0.5,
              hp: Math.max(0, Number(globalVars.player_hp ?? maxHpCap)),
              maxHp: Math.max(1, maxHpCap),
            },
            ...companionEnts.map((c) => ({
              id: c.instanceId,
              kind: 'ally' as const,
              name: c.name,
              x: c.x + c.width * 0.5,
              y: c.y + c.height * 0.5,
              hp: Math.max(1, Number(c.localVars.hp ?? 80)),
              maxHp: Math.max(1, Number(c.localVars.max_hp ?? 80)),
            })),
          ];
          const enemyTargetsForAllies = runtimeEntities
            .filter((e) => !e.destroyed && e.tags.includes('enemy'))
            .map((e) => ({
              instanceId: e.instanceId,
              x: e.x,
              y: e.y,
              width: e.width,
              height: e.height,
              hp: Number(e.localVars.hp ?? 80),
            }));
          const followDist = gameSystem.partyAiConfig?.followDistance ?? 54;

          for (const comp of companionEnts) {
            const compMods = aggregateStatusModifiers(getEntityStatuses(comp));
            if (compMods.preventsAction || compMods.preventsMovement) {
              comp.vx *= 0.72;
              comp.vy *= 0.72;
              comp.isGuarding = false;
              continue;
            }
            const cfg = comp.companionConfig!;
            const stepComp = stepCompanionClassAi({
              companion: {
                instanceId: comp.instanceId,
                name: comp.name,
                isPet: cfg.isPet,
                combatClass: cfg.combatClass,
                tactic: cfg.tactic,
                x: comp.x,
                y: comp.y,
                width: comp.width,
                height: comp.height,
                hp: Math.max(1, Number(comp.localVars.hp ?? 80)),
                maxHp: Math.max(1, Number(comp.localVars.max_hp ?? 80)),
                atk: cfg.atk,
                mat: cfg.mat,
                spd: cfg.spd,
                preferredRange: cfg.preferredRange,
                healThresholdPercent: cfg.healThresholdPercent,
                skillCooldown: cfg.skillCooldown,
                cooldownTimer: comp.aiCooldown ?? 0,
                slotIndex: cfg.slotIndex,
              },
              leader: {
                x: playerEnt.x,
                y: playerEnt.y,
                width: playerEnt.width,
                height: playerEnt.height,
                hp: Math.max(0, Number(globalVars.player_hp ?? maxHpCap)),
                maxHp: Math.max(1, maxHpCap),
                facingX: playerEnt.facingX ?? (dashDirX >= 0 ? 1 : -1),
              },
              allies: allySnapshots,
              enemies: enemyTargetsForAllies,
              followDistance: followDist,
              dt,
            });

            comp.vx = stepComp.vx * compMods.moveSpeedMultiplier;
            comp.vy = stepComp.vy * compMods.moveSpeedMultiplier;
            comp.facingX = stepComp.facingX;
            comp.isGuarding = stepComp.isGuarding;
            comp.aiCooldown = stepComp.nextCooldownTimer;

            if (stepComp.healAction) {
              const ha = stepComp.healAction;
              if (ha.targetKind === 'player') {
                globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 100) + ha.amount);
                playerEnt.vfxFlashColor = '#22c55e';
                playerEnt.vfxFlashAlpha = 0.65;
                spawnFloatingCombatText(playerEnt, `+${ha.amount}`, 'heal');
              } else {
                const allyEnt = runtimeEntities.find((e) => e.instanceId === ha.targetId);
                if (allyEnt) {
                  const mx = Math.max(1, Number(allyEnt.localVars.max_hp ?? 80));
                  allyEnt.localVars.hp = Math.min(mx, Number(allyEnt.localVars.hp ?? mx) + ha.amount);
                  allyEnt.vfxFlashColor = '#22c55e';
                  allyEnt.vfxFlashAlpha = 0.65;
                  spawnFloatingCombatText(allyEnt, `+${ha.amount}`, 'heal');
                }
              }
              comp.vfxFlashColor = '#34d399';
              comp.vfxFlashAlpha = 0.5;
              webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.55);
              lastLog = ha.label;
            }

            if (stepComp.meleeStrike) {
              const ms = stepComp.meleeStrike;
              const targetEn = runtimeEntities.find((e) => e.instanceId === ms.targetId && !e.destroyed);
              if (targetEn) {
                applyCombatDamageToTarget(targetEn, ms.damage, ms.knockbackX, ms.knockbackY, ms.label, {
                  isCrit: ms.isCrit,
                });
                comp.vfxFlashColor = ms.isCrit ? '#f43f5e' : '#facc15';
                comp.vfxFlashAlpha = 0.55;
                webAudioManager.playSfx('assets/audio/sfx/slash.wav', 0.55);
              }
            }

            if (stepComp.fireProjectile) {
              const fp = stepComp.fireProjectile;
              runtimeEntities.push({
                instanceId: `ally_proj_${Date.now()}_${Math.random()}`,
                name: fp.label,
                prefabId: 'prefab_fireball',
                x: comp.x + comp.width * 0.5 - fp.radius,
                y: comp.y + comp.height * 0.5 - fp.radius,
                vx: fp.vx,
                vy: fp.vy,
                width: fp.radius * 2,
                height: fp.radius * 2,
                offsetX: 0,
                offsetY: 0,
                footOffset: 0,
                isSolid: false,
                isStatic: false,
                tags: ['player_projectile', 'ally_projectile'],
                behaviorId: '',
                localVars: { ttl: 2.0, _flatDmg: fp.damage, _projColor: fp.color },
                selfSwitches: {},
                cooldownReset: 0,
                invulnTimer: 0,
                moveQueue: [],
                activeAnim: null,
              });
              webAudioManager.playSfx('assets/audio/sfx/fire_cast.wav', 0.45);
            }
          }
        }

        // Decay entity-level VFX flash & hide timers
        for (const ent of runtimeEntities) {
          if ((ent.hiddenByAnimTimer ?? 0) > 0) {
            ent.hiddenByAnimTimer = Math.max(0, (ent.hiddenByAnimTimer ?? 0) - dt);
          }
          if ((ent.vfxFlashAlpha ?? 0) > 0.005) {
            ent.vfxFlashAlpha = Math.max(0, (ent.vfxFlashAlpha ?? 0) - dt * 3.8);
          }
        }

        // Advance clip animations, blended animation layers (up to 8), VFX Cues & Hitbox Timeline
        for (const ent of runtimeEntities) {
          if (ent.destroyed || !ent.activeAnim) continue;
          const anim = ent.activeAnim;
          anim.elapsed += dt;
          if (anim.hitboxTimer > 0) {
            anim.hitboxTimer = Math.max(0, anim.hitboxTimer - dt);
            if (anim.hitboxTimer <= 0) anim.activeHitbox = null;
          }
          const fps = Math.max(1, anim.clip.fps || 10);
          const totalFrames = Math.max(1, anim.clip.endFrame - anim.clip.startFrame + 1);
          const mainDuration = totalFrames / fps;
          const rawOffset = Math.floor(anim.elapsed * fps);
          const curFrame = anim.clip.startFrame + Math.min(totalFrames - 1, rawOffset);

          const targetEnt = anim.targetEntityId
            ? runtimeEntities.find((e) => e.instanceId === anim.targetEntityId && !e.destroyed) ?? ent
            : ent;
          if (anim.clip.hideTarget) {
            targetEnt.hiddenByAnimTimer = Math.max(targetEnt.hiddenByAnimTimer ?? 0, 0.05);
          }

          anim.layers = stepRuntimeLayerStates(
            anim.layers,
            anim.elapsed,
            mainDuration,
            anim.clip,
            clips,
            dt
          );

          // Step Director VFX Cues (Sound + Pitch, Particle, Screen/Target Flash, Shake, Hide Target)
          for (const vc of anim.clip.vfxCues ?? []) {
            if (anim.elapsed >= vc.startTime && !anim.triggeredVfxCues.has(vc.cueId)) {
              anim.triggeredVfxCues.add(vc.cueId);
              const { viewW, viewH } = getViewSize();
              const pos = anim.positionOverride ?? anim.clip.mvPosition ?? 'Center';
              let ax = targetEnt.x + targetEnt.width * 0.5;
              let ay = targetEnt.y + targetEnt.height * 0.5;
              if (pos === 'Head') ay = targetEnt.y + targetEnt.height * 0.15;
              else if (pos === 'Feet') ay = targetEnt.y + targetEnt.height * 0.9;
              else if (pos === 'Screen') {
                ax = camX + viewW * 0.5;
                ay = camY + viewH * 0.5;
              }
              if (vc.sfxPath) {
                webAudioManager.playSfxWithPitch(
                  vc.sfxPath,
                  vc.sfxVolume ?? 0.85,
                  vc.sfxPitch ?? 1.0
                );
              }
              if (vc.particlePresetId) {
                const pPreset = resolvedPs.presets.find((p) => p.id === vc.particlePresetId);
                if (pPreset) {
                  particleRuntime.triggerPreset(
                    pPreset,
                    ax + (vc.particleOffsetX ?? 0),
                    ay + (vc.particleOffsetY ?? 0),
                    viewW,
                    viewH,
                    { screenSpace: pos === 'Screen' ? true : undefined }
                  );
                }
              }
              if (vc.flashScope === 'Screen' && (vc.flashIntensity ?? 0.7) > 0) {
                flashColor = vc.flashColor || '#ffffff';
                flashAlpha = Math.max(flashAlpha, vc.flashIntensity ?? 0.75);
                particleRuntime.triggerFlash(
                  vc.flashColor || '#ffffff',
                  vc.flashIntensity ?? 0.75,
                  vc.duration || 0.16
                );
              } else if (vc.flashScope === 'Target') {
                targetEnt.vfxFlashColor = vc.flashColor || '#ffffff';
                targetEnt.vfxFlashAlpha = Math.max(0.25, vc.flashIntensity ?? 0.85);
              }
              if (vc.hideTarget || vc.flashScope === 'HideTarget') {
                targetEnt.hiddenByAnimTimer = Math.max(
                  targetEnt.hiddenByAnimTimer ?? 0,
                  vc.duration || 0.16
                );
              }
              if ((vc.shakePower ?? 0) > 0 && (vc.shakeDuration ?? 0) > 0) {
                particleRuntime.triggerShake(
                  vc.shakePower,
                  vc.shakeSpeed || 22,
                  vc.shakeDuration
                );
              }
            }
          }

          while (anim.lastTriggeredFrame < curFrame) {
            anim.lastTriggeredFrame++;
            const fe = anim.clip.frameEvents?.find((f) => f.frameIndex === anim.lastTriggeredFrame);
            if (!fe) continue;
            if (fe.sfxPath) webAudioManager.playSfx(fe.sfxPath, fe.sfxVolume ?? 0.85);
            if (fe.particlePresetId) {
              const pPreset = resolvedPs.presets.find((p) => p.id === fe.particlePresetId);
              if (pPreset) {
                const { viewW, viewH } = getViewSize();
                const cx = ent.x + ent.width * 0.5 + anim.dirX * 18 + (fe.particleOffsetX ?? 0);
                const cy = ent.y + ent.height * 0.5 + anim.dirY * 18 + (fe.particleOffsetY ?? 0);
                particleRuntime.triggerPreset(pPreset, cx, cy, viewW, viewH);
              }
            }
            if (fe.hitbox && (!anim.clip.hitboxCues || anim.clip.hitboxCues.length === 0)) {
              const fw = anim.clip.frameWidth || 32;
              const fh = anim.clip.frameHeight || 32;
              const sx = ent.width / Math.max(16, fw);
              const sy = ent.height / Math.max(16, fh);
              const hbW = Math.max(14, fe.hitbox.width * sx);
              const hbH = Math.max(14, fe.hitbox.height * sy);
              const reachX = anim.dirX * (ent.width * 0.45 + hbW * 0.42);
              const reachY = anim.dirY * (ent.height * 0.45 + hbH * 0.42);
              const worldX = ent.x + ent.width * 0.5 + reachX - hbW * 0.5;
              const worldY = ent.y + ent.height * 0.5 + reachY - hbH * 0.5;
              anim.activeHitbox = { x: worldX, y: worldY, w: hbW, h: hbH };
              anim.hitboxTimer = Math.max(0.14, 1.3 / fps);
            }
          }

          if (anim.clip.hitboxCues && anim.clip.hitboxCues.length > 0) {
            const modeNow = resolveMapPhysicsMode(activeMap);
            const zBandTol =
              modeNow === 'BeltScroller25D'
                ? Math.max(8, activeMap.physics.zLaneThickness ?? 26)
                : undefined;
            const { activeShapes, hits } = evaluateActiveHitboxCues(
              ent,
              anim.clip,
              anim.elapsed,
              anim.dirX,
              anim.dirY,
              runtimeEntities,
              anim.hitTargetsByCue,
              anim.comboDamageMult,
              { zLaneThickness: zBandTol }
            );
            anim.activeCueShapes = activeShapes;

            for (const shape of activeShapes) {
              if (!anim.triggeredCues.has(shape.cue.cueId)) {
                anim.triggeredCues.add(shape.cue.cueId);
                if (shape.cue.sfxPath) webAudioManager.playSfx(shape.cue.sfxPath, 0.85);
                if (shape.cue.particlePresetId) {
                  const pPreset = resolvedPs.presets.find(
                    (p) => p.id === shape.cue.particlePresetId
                  );
                  if (pPreset) {
                    const { viewW, viewH } = getViewSize();
                    const fxX =
                      shape.shape === 'Circle' ? shape.x : shape.x + shape.width * 0.5;
                    const fxY =
                      shape.shape === 'Circle' ? shape.y : shape.y + shape.height * 0.5;
                    particleRuntime.triggerPreset(pPreset, fxX, fxY, viewW, viewH);
                  }
                }
              }
            }

            if (anim.dealDamage !== false) {
              const isPlayerAttacker = ent.tags.includes('player');
              const leadProfile = isPlayerAttacker
                ? resolveCharacterCombatProfile(
                    runtimeCharactersRef.current[0] ?? gameSystem.characters[0]
                  )
                : null;
              for (const hit of hits) {
                const critRollHit =
                  leadProfile &&
                  leadProfile.critChanceBonus > 0 &&
                  Math.random() * 100 < leadProfile.critChanceBonus;
                const finalMeleeDmg = leadProfile
                  ? Math.max(
                      1,
                      Math.round(
                        (hit.damage + Math.max(0, leadProfile.atk - (gameSystem.characters[0]?.atk ?? leadProfile.atk)) * 0.8) *
                          (critRollHit ? 1.5 + leadProfile.critMultiplierBonus : 1)
                      )
                    )
                  : hit.damage;
                applyCombatDamageToTarget(
                  hit.target,
                  finalMeleeDmg,
                  hit.knockbackX,
                  hit.knockbackY,
                  critRollHit ? `${hit.cue.name} CRIT!` : hit.cue.name,
                  {
                    isCrit: Boolean(critRollHit),
                    onHitStatuses: leadProfile?.onHitStatuses,
                    attackerAtk: leadProfile?.atk,
                    attackerMat: leadProfile?.mat,
                    attackerLevel: runtimeCharactersRef.current[0]?.level ?? 1,
                    hitstopSeconds: hit.cue.hitstopSeconds,
                    hitstunSeconds: hit.cue.hitstunSeconds,
                    blockstunSeconds: hit.cue.blockstunSeconds,
                    launchVz: hit.cue.launchVz,
                  }
                );
                if (leadProfile && leadProfile.lifeStealPercent > 0) {
                  const healAmt = Math.max(
                    1,
                    Math.round((finalMeleeDmg * leadProfile.lifeStealPercent) / 100)
                  );
                  globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 0) + healAmt);
                  spawnFloatingCombatText(ent, `+${healAmt}`, 'heal');
                }
              }
            }
          } else {
            anim.activeCueShapes = [];
            if (anim.activeHitbox && anim.dealDamage !== false) {
              const hb = anim.activeHitbox;
              const isPlayerAttacker = ent.tags.includes('player');
              const leadProfile = isPlayerAttacker
                ? resolveCharacterCombatProfile(
                    runtimeCharactersRef.current[0] ?? gameSystem.characters[0]
                  )
                : null;
              const leadAtk = leadProfile?.atk ?? gameSystem.characters[0]?.atk ?? 22;
              const dmgMult =
                anim.clip.frameEvents?.find((f) => f.frameIndex === curFrame && f.hitbox)?.damageMultiplier ?? 1;
              const critRollHit =
                leadProfile &&
                leadProfile.critChanceBonus > 0 &&
                Math.random() * 100 < leadProfile.critChanceBonus;
              const dmg = Math.max(
                1,
                Math.round(
                  leadAtk *
                    dmgMult *
                    anim.comboDamageMult *
                    (critRollHit && leadProfile ? 1.5 + leadProfile.critMultiplierBonus : 1)
                )
              );
              for (const target of runtimeEntities) {
                if (
                  target === ent ||
                  target.destroyed ||
                  target.tags.includes('player') ||
                  !target.tags.includes('enemy') ||
                  anim.hitIds.has(target.instanceId)
                ) {
                  continue;
                }
                const overlap =
                  hb.x < target.x + target.width &&
                  hb.x + hb.w > target.x &&
                  hb.y < target.y + target.height &&
                  hb.y + hb.h > target.y;
                if (overlap) {
                  anim.hitIds.add(target.instanceId);
                  applyCombatDamageToTarget(
                    target,
                    dmg,
                    anim.dirX * 180,
                    anim.dirY * 180,
                    critRollHit ? `${anim.clip.name} CRIT!` : anim.clip.name,
                    {
                      isCrit: Boolean(critRollHit),
                      onHitStatuses: leadProfile?.onHitStatuses,
                      attackerAtk: leadProfile?.atk,
                      attackerMat: leadProfile?.mat,
                      attackerLevel: runtimeCharactersRef.current[0]?.level ?? 1,
                    }
                  );
                  if (leadProfile && leadProfile.lifeStealPercent > 0) {
                    const healAmt = Math.max(
                      1,
                      Math.round((dmg * leadProfile.lifeStealPercent) / 100)
                    );
                    globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 0) + healAmt);
                    spawnFloatingCombatText(ent, `+${healAmt}`, 'heal');
                  }
                }
              }
            }
          }

          const maxHitCueEnd = (anim.clip.hitboxCues ?? []).reduce(
            (mx, c) => Math.max(mx, c.startTime + Math.max(0.02, c.duration)),
            0
          );
          const maxVfxCueEnd = (anim.clip.vfxCues ?? []).reduce(
            (mx, v) => Math.max(mx, v.startTime + Math.max(0.02, v.duration)),
            0
          );
          const maxCueEnd = Math.max(maxHitCueEnd, maxVfxCueEnd);
          const effectiveDone = rawOffset >= totalFrames && anim.elapsed >= maxCueEnd;
          if (effectiveDone) {
            if (anim.clip.loop) {
              anim.elapsed = 0;
              anim.lastTriggeredFrame = anim.clip.startFrame - 1;
              anim.hitIds.clear();
              anim.hitTargetsByCue.clear();
              anim.triggeredCues.clear();
              anim.triggeredVfxCues.clear();
            } else {
              ent.activeAnim = null;
            }
          }
        }

        stepCoroutineStack(dt, elapsed);

        const stepMode = resolveMapPhysicsMode(activeMap);
        const mapMaxW = activeMap.width * activeMap.tileSize;
        const mapMaxH = activeMap.height * activeMap.tileSize;
        const arenaFloorLimit =
          (activeMap.physics.floorY ?? 0) > 0
            ? activeMap.physics.floorY!
            : mapMaxH - activeMap.tileSize;
        const jumpHeld =
          keys.has('Space') ||
          keys.has('KeyK') ||
          ((stepMode === 'SidePlatformer2D' || stepMode === 'ArenaFighter2D') &&
            (keys.has('KeyW') || keys.has('ArrowUp')));

        for (const ent of runtimeEntities) {
          if (ent.destroyed || ent.isStatic) continue;
          const isProj =
            ent.tags.includes('projectile') || ent.tags.includes('player_projectile');

          if (isProj) {
            const nx = ent.x + ent.vx * dt;
            const ny = ent.y + ent.vy * dt;
            if (!collidesTile(ent, nx, ny)) {
              ent.x = nx;
              ent.y = ny;
            } else {
              ent.destroyed = true;
            }
          } else if (stepMode === 'SidePlatformer2D' || stepMode === 'ArenaFighter2D') {
            const isPl = ent.tags.includes('player');
            const pBody = ent.physicsBody;
            const res = stepPlatformerBody({
              x: ent.x,
              y: ent.y,
              vx: ent.vx,
              vy: ent.vy,
              width: ent.width,
              height: ent.height,
              grounded: ent.grounded ?? false,
              coyoteTimer: ent.coyoteTimer ?? 0,
              jumpBufferTimer: ent.jumpBufferTimer ?? 0,
              airJumpsUsed: ent.airJumpsUsed ?? 0,
              gravityY: activeMap.physics.gravityY || 1150,
              gravityScale: pBody?.gravityScale ?? 1,
              jumpSpeed: isPl ? (pBody?.jumpSpeed ?? 470) : 0,
              coyoteDuration: isPl ? (pBody?.coyoteTime ?? 0.12) : 0,
              jumpBufferDuration: isPl ? (pBody?.jumpBuffer ?? 0.12) : 0,
              maxAirJumps: isPl ? (pBody?.maxAirJumps ?? 0) : 0,
              jumpPressedThisFrame: isPl ? jumpQueued : false,
              jumpHeld: isPl ? jumpHeld : true,
              dt,
              collidesAt: (tx, ty) =>
                collidesTile(ent, tx, ty) || ty + ent.height > arenaFloorLimit,
            });
            ent.x = res.x;
            ent.y = res.y;
            ent.vx = res.vx;
            ent.vy = res.vy;
            ent.grounded = res.grounded;
            ent.coyoteTimer = res.coyoteTimer;
            ent.jumpBufferTimer = res.jumpBufferTimer;
            ent.airJumpsUsed = res.airJumpsUsed;
            if (isPl && res.jumped) {
              webAudioManager.playSfx('assets/audio/sfx/dash.wav', 0.55);
            }
          } else if (stepMode === 'BeltScroller25D') {
            const isPl = ent.tags.includes('player');
            const pBody = ent.physicsBody;
            const res = stepBeltScroller25D({
              x: ent.x,
              y: ent.y,
              z: ent.z ?? 0,
              vx: ent.vx,
              vy: ent.vy,
              vz: ent.vz ?? 0,
              gravityZ: activeMap.physics.gravityY || 1150,
              jumpSpeed: isPl ? (pBody?.jumpSpeed ?? 420) : 0,
              jumpPressedThisFrame: isPl ? jumpQueued : false,
              dt,
              collidesGroundAt: (tx, ty) => collidesTile(ent, tx, ty),
            });
            ent.x = res.x;
            ent.y = res.y;
            ent.z = res.z;
            ent.vx = res.vx;
            ent.vy = res.vy;
            ent.vz = res.vz;
            ent.grounded = res.grounded;
            if (isPl && res.jumped) {
              webAudioManager.playSfx('assets/audio/sfx/dash.wav', 0.55);
            }
          } else {
            const nx = ent.x + ent.vx * dt;
            if (!collidesTile(ent, nx, ent.y)) {
              ent.x = nx;
            } else {
              ent.vx = 0;
            }
            const ny = ent.y + ent.vy * dt;
            if (!collidesTile(ent, ent.x, ny)) {
              ent.y = ny;
            } else {
              ent.vy = 0;
            }
          }
          const camLoopCfg = resolveMapCamera(activeMap.camera);
          const loopXAxis = isScrollLoopAxisX(camLoopCfg);
          const loopYAxis = isScrollLoopAxisY(camLoopCfg);
          if (loopXAxis && mapMaxW > 0) {
            if (!ent.tags.includes('player') || !camLoopCfg.constrainPlayerInAutoScroll || camLoopCfg.autoScrollMode === 'none') {
              ent.x = wrapCoord(ent.x, mapMaxW);
            }
          } else {
            ent.x = Math.max(0, Math.min(mapMaxW - ent.width, ent.x));
          }
          if (loopYAxis && mapMaxH > 0) {
            if (!ent.tags.includes('player') || !camLoopCfg.constrainPlayerInAutoScroll || camLoopCfg.autoScrollMode === 'none') {
              ent.y = wrapCoord(ent.y, mapMaxH);
            }
          } else {
            ent.y = Math.max(0, Math.min(mapMaxH - ent.height, ent.y));
          }
        }
        jumpQueued = false;

        if (stepMode === 'ArenaFighter2D' || activeMap.physics.enablePushboxes) {
          const pushCandidates = runtimeEntities
            .filter(
              (e) =>
                !e.destroyed &&
                !e.isStatic &&
                !e.tags.includes('projectile') &&
                !e.tags.includes('player_projectile') &&
                (e.tags.includes('player') || e.tags.includes('enemy'))
            )
            .map((e) => ({
              id: e.instanceId,
              x: e.x,
              y: e.y,
              width: e.width,
              height: e.height,
              pushboxWidth: e.physicsBody?.pushboxWidth,
              pushboxHeight: e.physicsBody?.pushboxHeight,
              pushable: e.physicsBody?.pushable ?? true,
              isStatic: e.isStatic,
              _ref: e,
            }));
          resolvePushboxes(pushCandidates, (pb, nx) =>
            Math.max(0, Math.min(mapMaxW - pb.width, nx))
          );
          for (const pb of pushCandidates) {
            pb._ref.x = pb.x;
          }
        }

        // DoT ticks (Burn / Poison / Bleed from PoE DoT Tag)
        for (const ent of runtimeEntities) {
          if (ent.destroyed || !ent.tags.includes('enemy')) continue;
          const dotTimer = Number(ent.localVars._dotTimer ?? 0);
          const dotDps = Number(ent.localVars._dotDps ?? 0);
          if (dotTimer > 0 && dotDps > 0) {
            const nextDotTimer = Math.max(0, dotTimer - dt);
            let nextTick = Number(ent.localVars._dotTick ?? 0.5) - dt;
            ent.localVars._dotTimer = nextDotTimer;
            if (nextTick <= 0) {
              nextTick = 0.5;
              const tickDmg = Math.max(1, Math.round(dotDps * 0.5));
              applyCombatDamageToTarget(ent, tickDmg, 0, 0, 'DoT', { skipBreakStatus: true });
            }
            ent.localVars._dotTick = nextTick;
          }
        }

        // Custom Status Effects Tick & Turn Duration Stepper (Poison, Stun, Burn, Freeze, & Custom)
        for (const ent of runtimeEntities) {
          if (ent.destroyed || !ent.statuses || ent.statuses.length === 0) continue;
          const tStats = getEntityCombatStats(ent);
          const nextStatuses = [...ent.statuses];
          const stepStatus = stepEntityStatusEffects(nextStatuses, dt, {
            hp: tStats.hp,
            maxHp: tStats.maxHp,
            def: tStats.def,
            lv: tStats.level,
          });
          ent.statuses = nextStatuses;

          for (const tk of stepStatus.ticks) {
            const tickVal = Math.max(1, Math.round(Math.abs(tk.amount)));
            if (tk.isHeal) {
              if (ent.tags.includes('player')) {
                globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 100) + tickVal);
              } else {
                const cur = Number(ent.localVars.hp ?? 80);
                const mx = Math.max(80, Number(ent.localVars.max_hp ?? cur));
                ent.localVars.hp = Math.min(mx, cur + tickVal);
              }
              spawnFloatingCombatText(ent, `+${tickVal}`, 'heal', {
                colorOverride: tk.color,
              });
            } else {
              if (ent.tags.includes('player')) {
                globalVars.player_hp = Math.max(0, (globalVars.player_hp ?? 100) - tickVal);
                spawnFloatingCombatText(ent, `-${tickVal}`, 'dot', {
                  colorOverride: tk.color,
                });
              } else if (ent.tags.includes('ally')) {
                const cur = Number(ent.localVars.hp ?? 80);
                const mx = Math.max(80, Number(ent.localVars.max_hp ?? cur));
                const nextHp = Math.max(0, cur - tickVal);
                ent.localVars.hp = nextHp <= 0 ? Math.max(15, Math.round(mx * 0.3)) : nextHp;
                spawnFloatingCombatText(ent, `-${tickVal}`, 'dot', {
                  colorOverride: tk.color,
                });
              } else if (ent.tags.includes('enemy')) {
                const cur = Number(ent.localVars.hp ?? 80);
                const nextHp = Math.max(0, cur - tickVal);
                ent.localVars.hp = nextHp;
                spawnFloatingCombatText(ent, `-${tickVal}`, 'dot', {
                  colorOverride: tk.color,
                });
                if (nextHp <= 0) {
                  defeatEnemyWithLoot(ent);
                  break;
                }
              }
            }
          }
        }

        // Player skill projectiles hitting enemies
        for (const pProj of runtimeEntities) {
          if (pProj.destroyed || !pProj.tags.includes('player_projectile')) continue;
          const hitList = String(pProj.localVars._hitIds ?? '')
            .split(',')
            .filter(Boolean);
          for (const target of runtimeEntities) {
            if (
              target.destroyed ||
              target.tags.includes('player') ||
              target.tags.includes('player_projectile') ||
              !target.tags.includes('enemy') ||
              hitList.includes(target.instanceId)
            ) {
              continue;
            }
            const hit =
              pProj.x < target.x + target.width &&
              pProj.x + pProj.width > target.x &&
              pProj.y < target.y + target.height &&
              pProj.y + pProj.height > target.y;
            if (hit) {
              hitList.push(target.instanceId);
              pProj.localVars._hitIds = hitList.join(',');
              target.invulnTimer = 0.25;

              const lead = gameSystem.characters[0];
              const flatDmg = Number(pProj.localVars._flatDmg ?? 0);
              const skillId = String(pProj.localVars._skillId ?? '');
              const skObj = skillId ? gameSystem.skills.find((s) => s.id === skillId) : undefined;
              const evalHit =
                flatDmg > 0
                  ? null
                  : evaluateIntegratedCombatHit({
                      formulas: gameSystem.formulas,
                      skill: skObj,
                      attacker: {
                        atk: lead?.atk ?? 26,
                        mat: lead?.mat ?? 26,
                        def: lead?.def ?? 12,
                        spd: lead?.spd ?? 18,
                        luk: lead?.luk ?? 14,
                        level: lead?.level ?? 1,
                      },
                    });
              const rawDmg = flatDmg > 0 ? Math.round(flatDmg) : Math.max(1, evalHit?.finalDamage ?? 24);
              const targetMods = aggregateStatusModifiers(getEntityStatuses(target));
              const dmg = Math.max(1, Math.round(rawDmg * targetMods.damageTakenMultiplier));
              const isCrit = Boolean(Number(pProj.localVars._isCrit ?? 0) > 0 || evalHit?.isCrit);

              if ((target.statuses?.length ?? 0) > 0) {
                const nextStatuses = [...getEntityStatuses(target)];
                breakStatusesOnDamage(nextStatuses);
                target.statuses = nextStatuses;
              }

              const curHp = Number(target.localVars.hp ?? 80);
              const nextHp = Math.max(0, curHp - dmg);
              target.localVars.hp = nextHp;
              spawnFloatingCombatText(target, `-${dmg}`, isCrit ? 'crit' : 'damage');
              if (target.enemyAi?.counterOnHit && nextHp > 0) {
                target.aiCounterTimer = 0.55;
              }
              if (!target.isStatic) {
                target.vx += pProj.vx * 0.35;
                target.vy += pProj.vy * 0.35;
              }

              const leechPct = Number(pProj.localVars._leechPercent ?? 0);
              if (leechPct > 0) {
                const leechAmt = Math.max(1, Math.round((dmg * leechPct) / 100));
                globalVars.player_hp = Math.min(maxHpCap, (globalVars.player_hp ?? 0) + leechAmt);
                const plEnt = runtimeEntities.find((e) => e.tags.includes('player'));
                spawnFloatingCombatText(plEnt, `+${leechAmt}`, 'heal');
              }
              const dotDps = Number(pProj.localVars._dotDps ?? 0);
              if (dotDps > 0 && nextHp > 0) {
                target.localVars._dotDps = dotDps;
                target.localVars._dotTimer = Math.max(1, Number(pProj.localVars._dotDuration ?? 3.5));
                target.localVars._dotTick = 0.5;
              }
              const statusAppsRaw = String(pProj.localVars._statusAppsJson ?? '');
              if (statusAppsRaw && nextHp > 0) {
                try {
                  const apps = JSON.parse(statusAppsRaw) as SkillStatusApplication[];
                  applyStatusAppsToTarget(
                    target,
                    apps,
                    Number(pProj.localVars._casterAtk ?? lead?.atk ?? 22),
                    Number(pProj.localVars._casterMat ?? lead?.mat ?? 24),
                    Number(pProj.localVars._casterLv ?? lead?.level ?? 1)
                  );
                } catch {
                  // ignore malformed status payload
                }
              }

              if (nextHp <= 0) {
                defeatEnemyWithLoot(target);
              } else {
                lastLog = `${pProj.name || 'Skill'}${isCrit ? ' [CRIT!]' : ''} hit ${target.name} (-${dmg} HP)!`;
              }

              const pierceLeft = Number(pProj.localVars._pierceLeft ?? 0);
              const chainLeft = Number(pProj.localVars._chainLeft ?? 0);
              if (pierceLeft > 0) {
                pProj.localVars._pierceLeft = pierceLeft - 1;
              } else if (chainLeft > 0) {
                const nextChainTarget = runtimeEntities.find(
                  (cand) =>
                    !cand.destroyed &&
                    cand.tags.includes('enemy') &&
                    !hitList.includes(cand.instanceId) &&
                    Math.hypot(cand.x - target.x, cand.y - target.y) <= 190
                );
                if (nextChainTarget) {
                  pProj.localVars._chainLeft = chainLeft - 1;
                  const spd = Math.max(200, Math.hypot(pProj.vx, pProj.vy));
                  const cdx = nextChainTarget.x - target.x;
                  const cdy = nextChainTarget.y - target.y;
                  const clen = Math.hypot(cdx, cdy) || 1;
                  pProj.vx = (cdx / clen) * spd;
                  pProj.vy = (cdy / clen) * spd;
                } else {
                  pProj.destroyed = true;
                }
              } else {
                pProj.destroyed = true;
              }
              break;
            }
          }
        }

        // Enemy projectiles hitting Party Allies / Pets
        for (const eProj of runtimeEntities) {
          if (eProj.destroyed || !eProj.tags.includes('projectile') || eProj.tags.includes('player_projectile')) continue;
          for (const ally of runtimeEntities) {
            if (ally.destroyed || !ally.tags.includes('ally') || ally.invulnTimer > 0) continue;
            const hit =
              eProj.x < ally.x + ally.width &&
              eProj.x + eProj.width > ally.x &&
              eProj.y < ally.y + ally.height &&
              eProj.y + eProj.height > ally.y;
            if (hit) {
              eProj.destroyed = true;
              let projStatuses: SkillStatusApplication[] | undefined;
              const rawSt = String(eProj.localVars._onHitStatusJson ?? '');
              if (rawSt) {
                try {
                  projStatuses = JSON.parse(rawSt) as SkillStatusApplication[];
                } catch {
                  projStatuses = undefined;
                }
              }
              applyCombatDamageToTarget(
                ally,
                Number(eProj.localVars._flatDmg ?? 9) || 9,
                eProj.vx * 0.25,
                eProj.vy * 0.25,
                'Enemy Shot',
                {
                  onHitStatuses: projStatuses,
                  attackerAtk: Number(eProj.localVars._attackerAtk ?? 14),
                  attackerMat: Number(eProj.localVars._attackerMat ?? 14),
                  attackerLevel: Number(eProj.localVars._attackerLv ?? 1),
                }
              );
              break;
            }
          }
        }

        const player = runtimeEntities.find((e) => e.tags.includes('player'));
        if (player) {
          for (const other of runtimeEntities) {
            if (other === player || other.destroyed || other.tags.includes('player_projectile')) continue;
            const overlap =
              player.x < other.x + other.width &&
              player.x + player.width > other.x &&
              player.y < other.y + other.height &&
              player.y + player.height > other.y;
            if (overlap) {
              if (other.tags.includes('projectile')) {
                other.destroyed = true;
                if (player.invulnTimer <= 0) {
                  let projStatuses: SkillStatusApplication[] | undefined;
                  const rawSt = String(other.localVars._onHitStatusJson ?? '');
                  if (rawSt) {
                    try {
                      projStatuses = JSON.parse(rawSt) as SkillStatusApplication[];
                    } catch {
                      projStatuses = undefined;
                    }
                  }
                  applyCombatDamageToTarget(
                    player,
                    Number(other.localVars._flatDmg ?? 10) || 10,
                    other.vx * 0.18,
                    other.vy * 0.18,
                    'Enemy Shot',
                    {
                      onHitStatuses: projStatuses,
                      attackerAtk: Number(other.localVars._attackerAtk ?? 14),
                      attackerMat: Number(other.localVars._attackerMat ?? 14),
                      attackerLevel: Number(other.localVars._attackerLv ?? 1),
                    }
                  );
                  player.invulnTimer = 0.6;
                }
              } else if (player.invulnTimer <= 0) {
                const page = resolveActivePage(other);
                const colTrig = page?.triggers.find((t) => t.triggerType === 'OnCollide');
                if (colTrig) {
                  runImmediateBlock(colTrig.commands, other, player, dt, elapsed);
                  player.invulnTimer = 0.65;
                  lastLog = `Collided with ${other.name}`;
                }
              }
            }
          }
        }

        for (let i = runtimeEntities.length - 1; i >= 0; i--) {
          if (runtimeEntities[i].destroyed) {
            if (initialEntityIds.has(runtimeEntities[i].instanceId)) {
              destroyedInitialEntityIds.add(runtimeEntities[i].instanceId);
            }
            runtimeEntities.splice(i, 1);
          }
        }

        updateCamera(dt);

        const activeWeatherId =
          weatherOverrideId !== null
            ? weatherOverrideId
            : activeMap.weatherPresetId || resolvedPs.activeWeatherPresetId;
        const activeWeatherPreset = resolveWeatherPresetById(activeWeatherId, resolvedPs.presets);
        {
          const { viewW, viewH } = getViewSize();
          particleRuntime.update(
            dt,
            viewW,
            viewH,
            activeWeatherPreset,
            weatherOverrideIntensity
          );
          stepFloatingCombatTexts(floatingTexts, dt);
        }

        const hudPlayer = runtimeEntities.find((e) => e.tags.includes('player') && !e.destroyed);
        setHudState({
          hp: Math.max(0, Math.round(globalVars.player_hp ?? 100)),
          maxHp: maxHpCap,
          mp: Math.max(0, Math.round(globalVars.player_mp ?? 45)),
          maxMp: maxMpCap,
          gold: Math.round(globalVars.gold ?? 0),
          mapName: activeMap.name,
          playSeconds: Math.round(playSeconds),
          dashUnlocked: dashPlugin.enabled && globalVars.dash_unlocked > 0,
          dashCd: Math.round(dashTimer * 10) / 10,
          timerVisible,
          timerSeconds: Math.ceil(timerSeconds),
          log: lastLog,
          statuses: hudPlayer ? [...getEntityStatuses(hudPlayer)] : [],
        });

        if (showDebugOverlayRef.current && now - lastDebugSync > 120) {
          lastDebugSync = now;
          pushDebugSnapshotNow();
        }
      }

      // Draw frame with camera & shake offset
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const camCfg = resolveMapCamera(activeMap.camera);
        const loopX = isScrollLoopAxisX(camCfg);
        const loopY = isScrollLoopAxisY(camCfg);
        const { viewW, viewH, mapPixelW, mapPixelH } = getViewSize();
        let renderCamX = camX;
        let renderCamY = camY;
        if (camCfg.snapToGridEnabled && camCfg.snapGridSize > 1) {
          renderCamX = Math.round(renderCamX / camCfg.snapGridSize) * camCfg.snapGridSize;
          renderCamY = Math.round(renderCamY / camCfg.snapGridSize) * camCfg.snapGridSize;
        } else if (camCfg.pixelPerfect) {
          renderCamX = Math.round(renderCamX);
          renderCamY = Math.round(renderCamY);
        }
        if (camCfg.clampToMapBounds) {
          if (!loopX) {
            renderCamX = Math.max(0, Math.min(Math.max(0, mapPixelW - viewW), renderCamX));
          }
          if (!loopY) {
            renderCamY = Math.max(0, Math.min(Math.max(0, mapPixelH - viewH), renderCamY));
          }
        }

        const psShake = particleRuntime.getShakeOffset();
        const sx =
          (shakeTimer > 0 ? (Math.random() * 2 - 1) * shakePower : 0) + psShake.x;
        const sy =
          (shakeTimer > 0 ? (Math.random() * 2 - 1) * shakePower : 0) + psShake.y;

        ctx.save();
        ctx.fillStyle = activeMap.backgroundColor ?? '#0f1624';
        ctx.fillRect(0, 0, viewW, viewH);

        // 1. Parallax Backdrop Layers (screen-relative, behind tilemap)
        drawParallaxBackdrop(ctx, activeMap.parallaxLayers, renderCamX, renderCamY, viewW, viewH, elapsed);

        ctx.save();
        ctx.translate(-renderCamX + sx, -renderCamY + sy);

        const ts = activeMap.tileSize;
        const visLayers = activeMap.layers.filter((l) => l.visible);
        const groundLayers = visLayers.filter((l) => (l.renderPass ?? 'Ground') === 'Ground');
        const ySortLayers = visLayers.filter((l) => l.renderPass === 'YSort');
        const overheadLayers = visLayers.filter((l) => l.renderPass === 'Overhead');

        const drawStartCol = loopX ? Math.floor(renderCamX / ts) - 1 : 0;
        const drawEndCol = loopX ? Math.ceil((renderCamX + viewW) / ts) + 1 : activeMap.width - 1;
        const drawStartRow = loopY ? Math.floor(renderCamY / ts) - 1 : 0;
        const drawEndRow = loopY ? Math.ceil((renderCamY + viewH) / ts) + 1 : activeMap.height - 1;

        const drawPlayLayer = (layer: MapData['layers'][number]) => {
          for (let r = drawStartRow; r <= drawEndRow; r++) {
            const wr = loopY ? ((r % activeMap.height) + activeMap.height) % activeMap.height : r;
            if (wr < 0 || wr >= activeMap.height) continue;
            for (let c = drawStartCol; c <= drawEndCol; c++) {
              const wc = loopX ? ((c % activeMap.width) + activeMap.width) % activeMap.width : c;
              if (wc < 0 || wc >= activeMap.width) continue;
              const tileId = layer.tiles[wr * activeMap.width + wc];
              if (tileId < 0) continue;
              const def = tiles.find((t) => t.id === tileId);
              drawTileCell(
                ctx,
                def,
                c * ts,
                r * ts,
                ts,
                elapsed,
                layer,
                wc,
                wr,
                activeMap.width,
                activeMap.height,
                tileId,
                tilesetVisualRef.current
              );
            }
          }
        };

        const drawPlayEntity = (ent: RuntimeEnt) => {
          if ((ent.hiddenByAnimTimer ?? 0) > 0 && !ent.activeAnim) {
            return;
          }
          const zAlt = ent.z ?? 0;
          const drawY = ent.y - zAlt;
          if (ent.prefabId === 'prefab_fireball') {
            ctx.fillStyle = String(ent.localVars._projColor || '#fb7185');
            ctx.beginPath();
            ctx.arc(ent.x + ent.width * 0.5, drawY + ent.height * 0.5, Math.max(5, ent.width * 0.5), 0, Math.PI * 2);
            ctx.fill();
            return;
          }

          if ((ent.aiTelegraphTimer ?? 0) > 0) {
            ctx.save();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(
              ent.x + ent.width * 0.5,
              drawY + ent.height * 0.5,
              Math.max(ent.width, ent.height) * 0.72,
              0,
              Math.PI * 2
            );
            ctx.stroke();
            ctx.restore();
          }

          const renderMode = resolveMapPhysicsMode(activeMap);
          if (ent.physicsBody?.groundShadow || renderMode === 'BeltScroller25D' || zAlt > 1) {
            const shadowScale = Math.max(0.45, 1 - zAlt / 180);
            ctx.save();
            ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
            ctx.beginPath();
            ctx.ellipse(
              ent.x + ent.width * 0.5,
              ent.y + ent.height - 2,
              Math.max(8, ent.width * 0.44 * shadowScale),
              Math.max(3, 5.5 * shadowScale),
              0,
              0,
              Math.PI * 2
            );
            ctx.fill();
            ctx.restore();
          }

          const hiddenBody = (ent.hiddenByAnimTimer ?? 0) > 0;
          const sprite = sprites.find((s) => s.id === ent.spriteId);
          const flash = ent.invulnTimer > 0 && Math.floor(elapsed * 20) % 2 === 0;
          const hue = ent.activeAnim?.hueOverride ?? ent.activeAnim?.clip.hue ?? 0;
          const shouldFlipX =
            (ent.facingX ?? 1) < 0 &&
            ent.physicsBody?.allowFlipFacing !== false &&
            renderMode !== 'TopDown2D';

          if (!hiddenBody) {
            ctx.save();
            if (Math.abs(hue) >= 1) {
              ctx.filter = `hue-rotate(${Math.round(hue)}deg)`;
            }
            if (shouldFlipX) {
              ctx.translate(ent.x + ent.width * 0.5, 0);
              ctx.scale(-1, 1);
              ctx.translate(-(ent.x + ent.width * 0.5), 0);
            }
            if (sprite) {
              drawSprite2D(ctx, sprite, ent.x, drawY, ent.width, ent.height, flash);
            } else {
              const pDef = PREFAB_PALETTE.find((p) => p.prefabId === ent.prefabId);
              ctx.fillStyle = flash
                ? '#ffffff'
                : ent.companionConfig?.badgeColor ?? pDef?.color ?? '#f97316';
              ctx.fillRect(ent.x, drawY, ent.width, ent.height);
            }
            if ((ent.vfxFlashAlpha ?? 0) > 0.01) {
              ctx.fillStyle = ent.vfxFlashColor || '#ffffff';
              ctx.globalAlpha = Math.max(0, Math.min(0.95, ent.vfxFlashAlpha ?? 0));
              ctx.fillRect(ent.x, drawY, ent.width, ent.height);
            }
            ctx.restore();
          }

          if (ent.isGuarding) {
            ctx.save();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            const gX = ent.x + ent.width * 0.5 + (ent.facingX ?? 1) * (ent.width * 0.52);
            ctx.beginPath();
            ctx.moveTo(gX, drawY + 2);
            ctx.lineTo(gX, drawY + ent.height - 2);
            ctx.stroke();
            ctx.restore();
          }

          if (ent.activeAnim) {
            const angle = Math.atan2(ent.activeAnim.dirY, ent.activeAnim.dirX);
            const cx = ent.x + ent.width * 0.5;
            const cy = drawY + ent.height * 0.5;
            ctx.save();
            // Blended Animation Layers (Body / Upper / Lower / Weapon / Overlay)
            for (const layerState of ent.activeAnim.layers) {
              const lc = layerState.config;
              if (!lc.enabled || lc.opacity <= 0) continue;
              ctx.save();
              ctx.globalAlpha = Math.max(0.05, Math.min(1, lc.opacity));
              ctx.globalCompositeOperation = toCanvasCompositeOperation(lc.blendMode);
              const ox = (lc.offsetX ?? 0) + (lc.slot === 'Weapon' ? ent.activeAnim.dirX * 6 : 0);
              const oy = (lc.offsetY ?? 0) + (lc.slot === 'Weapon' ? ent.activeAnim.dirY * 6 : 0);
              if (lc.slot === 'Weapon') {
                ctx.strokeStyle = lc.tintColor || '#38bdf8';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(
                  cx + ox,
                  cy + oy,
                  Math.max(ent.width, 28) * 0.9,
                  angle - 0.75,
                  angle + 0.75
                );
                ctx.stroke();
              } else if (lc.slot === 'Overlay') {
                ctx.fillStyle = lc.tintColor || 'rgba(250, 204, 21, 0.35)';
                ctx.beginPath();
                ctx.arc(cx + ox, cy + oy, Math.max(ent.width, ent.height) * 0.55, 0, Math.PI * 2);
                ctx.fill();
              } else if (sprite) {
                drawSprite2D(ctx, sprite, ent.x + ox, drawY + oy, ent.width, ent.height, false);
              }
              ctx.restore();
            }

            ctx.strokeStyle =
              ent.activeAnim.activeCueShapes.length > 0 || ent.activeAnim.activeHitbox
                ? '#fb7185'
                : '#fef08a';
            ctx.lineWidth =
              ent.activeAnim.activeCueShapes.length > 0 || ent.activeAnim.activeHitbox ? 3 : 2;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(ent.width, 28) * 0.95, angle - 0.9, angle + 0.9);
            ctx.stroke();

            for (const shape of ent.activeAnim.activeCueShapes) {
              ctx.fillStyle =
                shape.shape === 'Circle'
                  ? 'rgba(245, 158, 11, 0.25)'
                  : 'rgba(251, 113, 133, 0.25)';
              ctx.strokeStyle = shape.shape === 'Circle' ? '#f59e0b' : '#fb7185';
              ctx.lineWidth = 1.5;
              if (shape.shape === 'Circle') {
                ctx.beginPath();
                ctx.arc(shape.x, shape.y - zAlt, shape.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              } else {
                ctx.fillRect(shape.x, shape.y - zAlt, shape.width, shape.height);
                ctx.strokeRect(shape.x, shape.y - zAlt, shape.width, shape.height);
              }
            }

            if (ent.activeAnim.activeHitbox && ent.activeAnim.activeCueShapes.length === 0) {
              const hb = ent.activeAnim.activeHitbox;
              ctx.fillStyle = 'rgba(251, 113, 133, 0.25)';
              ctx.fillRect(hb.x, hb.y - zAlt, hb.w, hb.h);
            }
            ctx.restore();
          }

          if ((ent.tags.includes('enemy') || ent.tags.includes('ally')) && ent.localVars.hp !== undefined) {
            const hp = Math.max(0, Number(ent.localVars.hp));
            const maxHp = Math.max(1, Number(ent.localVars.max_hp ?? 80));
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.fillRect(ent.x, drawY - 16, ent.width, 4);
            ctx.fillStyle = ent.tags.includes('ally') ? '#22c55e' : '#ef4444';
            ctx.fillRect(ent.x, drawY - 16, Math.round(ent.width * Math.min(1, hp / maxHp)), 4);
          }

          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = ent.companionConfig ? ent.companionConfig.badgeColor : '#f8fafc';
          const label = ent.companionConfig
            ? `${ent.name} [${ent.companionConfig.combatClass.replace('Pet', 'P·')}]`
            : ent.name;
          ctx.fillText(label, ent.x, drawY - 5);

          if (ent.statuses && ent.statuses.length > 0) {
            ctx.save();
            const entMods = aggregateStatusModifiers(ent.statuses);
            if (entMods.dominantColor) {
              ctx.strokeStyle = entMods.dominantColor;
              ctx.lineWidth = 2;
              ctx.globalAlpha = 0.55 + Math.sin(elapsed * 8) * 0.2;
              ctx.strokeRect(ent.x - 1, drawY - 1, ent.width + 2, ent.height + 2);
            }
            ctx.globalAlpha = 1;
            ctx.font = '700 9px ui-monospace, monospace';
            let bx = ent.x;
            const by = drawY - 30;
            for (const st of ent.statuses.slice(0, 3)) {
              const badgeTxt = `${st.badge || st.name.slice(0, 3).toUpperCase()} ${st.remainingTurns}t`;
              const bw = ctx.measureText(badgeTxt).width + 6;
              ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
              ctx.fillRect(bx, by, bw, 12);
              ctx.strokeStyle = st.color || '#facc15';
              ctx.lineWidth = 1;
              ctx.strokeRect(bx, by, bw, 12);
              ctx.fillStyle = st.color || '#facc15';
              ctx.fillText(badgeTxt, bx + 3, by + 9);
              bx += bw + 3;
            }
            ctx.restore();
          }
        };

        // 2. Ground layers
        for (const layer of groundLayers) drawPlayLayer(layer);

        const loopOffsetsX = loopX && mapPixelW > 0 ? [-mapPixelW, 0, mapPixelW] : [0];
        const loopOffsetsY = loopY && mapPixelH > 0 ? [-mapPixelH, 0, mapPixelH] : [0];
        const drawPlayEntityWrapped = (ent: RuntimeEnt) => {
          if (ent.tags.includes('player') || (!loopX && !loopY)) {
            drawPlayEntity(ent);
            return;
          }
          for (const ox of loopOffsetsX) {
            for (const oy of loopOffsetsY) {
              const wx = ent.x + ox;
              const wy = ent.y + oy;
              if (
                wx + ent.width < renderCamX - 64 ||
                wx > renderCamX + viewW + 64 ||
                wy + ent.height < renderCamY - 64 ||
                wy > renderCamY + viewH + 64
              ) {
                continue;
              }
              if (ox === 0 && oy === 0) {
                drawPlayEntity(ent);
              } else {
                ctx.save();
                ctx.translate(ox, oy);
                drawPlayEntity(ent);
                ctx.restore();
              }
            }
          }
        };

        // 3. Y-Sorted Tiles + Entities
        if (activeMap.ySortEnabled !== false && ySortLayers.length > 0) {
          const queue: Array<{ sortY: number; draw: () => void }> = [];
          for (const layer of ySortLayers) {
            const yBias = layer.ySortOffset ?? 0;
            for (let r = drawStartRow; r <= drawEndRow; r++) {
              const wr = loopY ? ((r % activeMap.height) + activeMap.height) % activeMap.height : r;
              if (wr < 0 || wr >= activeMap.height) continue;
              for (let c = drawStartCol; c <= drawEndCol; c++) {
                const wc = loopX ? ((c % activeMap.width) + activeMap.width) % activeMap.width : c;
                if (wc < 0 || wc >= activeMap.width) continue;
                const tileId = layer.tiles[wr * activeMap.width + wc];
                if (tileId < 0) continue;
                const def = tiles.find((t) => t.id === tileId);
                queue.push({
                  sortY: (r + 1) * ts + yBias,
                  draw: () =>
                    drawTileCell(
                      ctx,
                      def,
                      c * ts,
                      r * ts,
                      ts,
                      elapsed,
                      layer,
                      wc,
                      wr,
                      activeMap.width,
                      activeMap.height,
                      tileId,
                      tilesetVisualRef.current
                    ),
                });
              }
            }
          }
          for (const ent of runtimeEntities) {
            if (ent.destroyed) continue;
            queue.push({
              sortY: ent.y + ent.height + ent.footOffset,
              draw: () => drawPlayEntityWrapped(ent),
            });
          }
          queue.sort((a, b) => a.sortY - b.sortY);
          for (const item of queue) item.draw();
        } else {
          for (const layer of ySortLayers) drawPlayLayer(layer);
          const sortedEnts = [...runtimeEntities].sort((a, b) =>
            activeMap.ySortEnabled !== false
              ? a.y + a.height + a.footOffset - (b.y + b.height + b.footOffset)
              : 0
          );
          for (const ent of sortedEnts) {
            if (!ent.destroyed) drawPlayEntityWrapped(ent);
          }
        }

        // 4. Overhead tile layers & world particles
        for (const layer of overheadLayers) drawPlayLayer(layer);
        particleRuntime.renderWorldParticles(ctx);
        drawFloatingCombatTexts(ctx, floatingTexts);

        if (showDebugOverlayRef.current) {
          // Tile Coordinate Grid
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.lineWidth = 1;
          const minC = Math.max(0, Math.floor(renderCamX / ts));
          const maxC = Math.min(activeMap.width - 1, Math.ceil((renderCamX + viewW) / ts));
          const minR = Math.max(0, Math.floor(renderCamY / ts));
          const maxR = Math.min(activeMap.height - 1, Math.ceil((renderCamY + viewH) / ts));
          for (let c = minC; c <= maxC + 1; c++) {
            ctx.beginPath();
            ctx.moveTo(c * ts + 0.5, minR * ts);
            ctx.lineTo(c * ts + 0.5, (maxR + 1) * ts);
            ctx.stroke();
          }
          for (let r = minR; r <= maxR + 1; r++) {
            ctx.beginPath();
            ctx.moveTo(minC * ts, r * ts + 0.5);
            ctx.lineTo((maxC + 1) * ts, r * ts + 0.5);
            ctx.stroke();
          }
          ctx.font = '10px ui-monospace, monospace';
          ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
          for (let r = minR; r <= maxR; r += 2) {
            for (let c = minC; c <= maxC; c += 2) {
              ctx.fillText(`${c},${r}`, c * ts + 2, r * ts + 10);
            }
          }

          // Entity Hitbox / Hurtbox Colliders + Velocity vectors
          for (const ent of runtimeEntities) {
            if (ent.destroyed) continue;
            const hx = ent.x + ent.offsetX;
            const hy = ent.y + ent.offsetY;
            const isPlayer = ent.tags.includes('player');
            const isEnemy = ent.tags.includes('enemy') || ent.tags.includes('hazard');
            ctx.strokeStyle = isPlayer ? '#38bdf8' : isEnemy ? '#ef4444' : '#22c55e';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(hx, hy, ent.width, ent.height);
            if (Math.abs(ent.vx) > 1 || Math.abs(ent.vy) > 1) {
              const cx = hx + ent.width * 0.5;
              const cy = hy + ent.height * 0.5;
              ctx.strokeStyle = '#facc15';
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx + ent.vx * 0.16, cy + ent.vy * 0.16);
              ctx.stroke();
            }
            if (ent.activeAnim?.activeHitbox) {
              const hb = ent.activeAnim.activeHitbox;
              ctx.strokeStyle = '#fb7185';
              ctx.lineWidth = 2;
              ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
            }
            if (ent.activeAnim) {
              for (const shape of ent.activeAnim.activeCueShapes) {
                ctx.strokeStyle = shape.shape === 'Circle' ? '#f59e0b' : '#fb7185';
                ctx.lineWidth = 2;
                if (shape.shape === 'Circle') {
                  ctx.beginPath();
                  ctx.arc(shape.x, shape.y, shape.radius, 0, Math.PI * 2);
                  ctx.stroke();
                } else {
                  ctx.strokeRect(shape.x, shape.y, shape.width, shape.height);
                }
              }
            }
          }
        }

        ctx.restore();

        // 5. Foreground Fog Overlay
        drawForegroundFogLayer(ctx, activeMap.fogLayer, renderCamX, renderCamY, viewW, viewH, elapsed);

        // 6. Dynamic 2D Lighting & Shader Lightmap Pass
        if (activeMap.lighting?.enabled && lightCanvasRef.current) {
          const lit = resolveMapLighting(activeMap.lighting);
          const screenLights: Array<{
            x: number;
            y: number;
            color: string;
            radius: number;
            intensity: number;
          }> = [];
          const pl = runtimeEntities.find((e) => e.tags.includes('player') && !e.destroyed);
          if (pl && lit.playerLight.enabled) {
            const flick =
              1 -
              Math.abs(Math.sin(elapsed * lit.playerLight.flickerSpeed)) *
                lit.playerLight.flickerAmount;
            screenLights.push({
              x: pl.x + pl.width * 0.5 + lit.playerLight.offsetX - renderCamX + sx,
              y: pl.y + pl.height * 0.5 + lit.playerLight.offsetY - renderCamY + sy,
              color: lit.playerLight.color,
              radius: lit.playerLight.radius * flick,
              intensity: lit.playerLight.intensity,
            });
          }
          for (const ent of runtimeEntities) {
            if (!ent.destroyed && ent.pointLight?.enabled) {
              const plCfg = ent.pointLight;
              const flick =
                1 - Math.abs(Math.sin(elapsed * plCfg.flickerSpeed + ent.x)) * plCfg.flickerAmount;
              screenLights.push({
                x: ent.x + ent.width * 0.5 + plCfg.offsetX - renderCamX + sx,
                y: ent.y + ent.height * 0.5 + plCfg.offsetY - renderCamY + sy,
                color: plCfg.color,
                radius: plCfg.radius * flick,
                intensity: plCfg.intensity,
              });
            }
          }
          for (const pLight of particleRuntime.getWorldPointLights(48)) {
            screenLights.push({
              x: pLight.x - renderCamX + sx,
              y: pLight.y - renderCamY + sy,
              color: pLight.color,
              radius: pLight.radius,
              intensity: pLight.intensity,
            });
          }
          render2DLightingPass(ctx, lightCanvasRef.current, activeMap, screenLights, viewW, viewH);
        }

        particleRuntime.renderScreenParticles(ctx);
        particleRuntime.renderScreenOverlays(ctx, viewW, viewH);
        ctx.restore();

        if (showDebugOverlayRef.current && camCfg.deadzoneEnabled) {
          const dzW = Math.max(16, camCfg.deadzoneWidth);
          const dzH = Math.max(16, camCfg.deadzoneHeight);
          const dzX = viewW * 0.5 - dzW * 0.5;
          const dzY = viewH * 0.5 - dzH * 0.5;
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(dzX, dzY, dzW, dzH);
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(viewW * 0.5 - 8, viewH * 0.5);
          ctx.lineTo(viewW * 0.5 + 8, viewH * 0.5);
          ctx.moveTo(viewW * 0.5, viewH * 0.5 - 8);
          ctx.lineTo(viewW * 0.5, viewH * 0.5 + 8);
          ctx.stroke();
          ctx.font = '600 10px ui-monospace, monospace';
          ctx.fillStyle = '#facc15';
          ctx.fillText(`DEADZONE ${Math.round(dzW)}x${Math.round(dzH)}`, dzX + 4, dzY + 12);
          ctx.restore();
        }

        const mmEntities = runtimeEntities
          .filter((e) => !e.destroyed)
          .map((e) => ({
            x: e.x,
            y: e.y,
            width: e.width,
            height: e.height,
            tags: e.tags,
          }));
        const mmCamRect = { x: renderCamX, y: renderCamY, w: viewW, h: viewH };
        playMinimapSnapshotRef.current = {
          map: activeMap,
          entities: mmEntities,
          cameraRect: mmCamRect,
        };
        if (lastMinimapMapId !== activeMap.id) {
          lastMinimapMapId = activeMap.id;
          setMinimapMeta({
            mapId: activeMap.id,
            mapName: activeMap.name,
            width: activeMap.width,
            height: activeMap.height,
          });
        }
        if (showMinimapRef.current && now - lastMinimapSync >= 75) {
          lastMinimapSync = now;
          const mCtx = minimapCanvasRef.current?.getContext('2d');
          if (mCtx) {
            renderMapMinimap({
              ctx: mCtx,
              map: activeMap,
              tiles,
              tilesetVisual: tilesetVisualRef.current,
              entities: mmEntities,
              cameraRect: mmCamRect,
            });
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    isPlaying,
    playResetSeq,
    map,
    allMaps,
    behaviors,
    commonEvents,
    jsonScripts,
    database,
    tiles,
    sprites,
    clips,
    systemUi,
    gameSystem,
    dashPlugin,
    particleSystem,
    pluginsConfig,
    canvasW,
    canvasH,
  ]);

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, col: 0, row: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvasW / rect.width;
    const scaleY = canvasH / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    return {
      x,
      y,
      col: Math.floor(x / map.tileSize),
      row: Math.floor(y / map.tileSize),
    };
  };

  const findEntityAt = (x: number, y: number): EntityInstanceData | null =>
    [...map.entities]
      .reverse()
      .find(
        (ent) =>
          x >= ent.x &&
          x <= ent.x + ent.physicsOverride.width &&
          y >= ent.y &&
          y <= ent.y + ent.physicsOverride.height
      ) ?? null;

  const handlePointerDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPlaying || e.button !== 0) return;
    const { x, y, col, row } = getCanvasCoords(e);
    isPointerDownRef.current = true;
    if (mode === 'map') {
      if (paintTool === 'fill') onFloodFill(col, row);
      else onPaintTile(col, row, paintTool === 'eraser');
      return;
    }
    const hit = findEntityAt(x, y);
    if (hit) {
      onSelectEntity(hit.instanceId);
      draggingEntityRef.current = { id: hit.instanceId, dx: x - hit.x, dy: y - hit.y };
    } else if (mode === 'event') {
      onPlaceEntity(Math.round(x - 14), Math.round(y - 14));
    } else {
      onSelectEntity(null);
    }
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPlaying) return;
    const { x, y, col, row } = getCanvasCoords(e);
    setHoverInfo({ col, row, x: Math.round(x), y: Math.round(y) });
    if (!isPointerDownRef.current) return;
    if (mode === 'map' && paintTool !== 'fill') {
      onPaintTile(col, row, paintTool === 'eraser');
    } else if (draggingEntityRef.current) {
      onMoveEntity(
        draggingEntityRef.current.id,
        Math.max(0, Math.round(x - draggingEntityRef.current.dx)),
        Math.max(0, Math.round(y - draggingEntityRef.current.dy))
      );
    }
  };

  const handlePointerUp = () => {
    isPointerDownRef.current = false;
    draggingEntityRef.current = null;
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (isPlaying) return;
    const { x, y, col, row } = getCanvasCoords(e);
    const hit = findEntityAt(x, y);
    if (hit) onSelectEntity(hit.instanceId);
    onContextMenuCanvas({
      clientX: e.clientX,
      clientY: e.clientY,
      worldX: Math.round(x),
      worldY: Math.round(y),
      col,
      row,
      hitEntity: hit,
    });
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPlaying) return;
    const { x, y } = getCanvasCoords(e);
    const hit = findEntityAt(x, y);
    if (hit) {
      onSelectEntity(hit.instanceId);
      onDoubleClickEntity(hit.instanceId);
    } else {
      onDoubleClickScreen();
    }
  };

  const activeHeaderMapName = isPlaying ? minimapMeta.mapName : map.name;
  const activeHeaderCols = isPlaying ? minimapMeta.width : map.width;
  const activeHeaderRows = isPlaying ? minimapMeta.height : map.height;
  const modeDisplayLabel = isPlaying
    ? 'Playtest'
    : mode === 'map'
      ? 'Map Mode'
      : mode === 'event'
        ? 'Event Mode'
        : 'Physics Collider';

  const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPlaying) return;
    const mCanvas = minimapCanvasRef.current;
    const scrollEl = viewportScrollRef.current;
    if (!mCanvas || !scrollEl) return;
    const rect = mCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    scrollEl.scrollTo({
      left: Math.max(0, nx * canvasW - scrollEl.clientWidth * 0.5),
      top: Math.max(0, ny * canvasH - scrollEl.clientHeight * 0.5),
      behavior: 'smooth',
    });
  };

  return (
    <div
      ref={viewportScrollRef}
      className="relative flex flex-1 flex-col items-center justify-center overflow-auto bg-[#080D1A] p-4"
    >
      {/* Viewport Header */}
      <div className="mb-2 flex w-full max-w-[800px] shrink-0 items-center justify-between gap-3 rounded-md border border-slate-800/90 bg-[#0F172A]/95 px-3 py-1.5 text-xs text-slate-300 shadow-sm">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-semibold text-slate-100">{activeHeaderMapName}</span>
          <span className="font-mono text-[11px] tabular-nums text-slate-400">
            {activeHeaderCols}x{activeHeaderRows} tiles
          </span>
          <span className="rounded border border-slate-700/80 bg-[#131B2E] px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
            {modeDisplayLabel}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-pressed={showMinimap}
            onClick={() => setShowMinimap((prev) => !prev)}
            title="Toggle minimap overlay preview of the entire active map"
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
              showMinimap
                ? 'border-sky-500/80 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-[#131B2E] text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            {showMinimap ? 'Minimap: ON' : 'Minimap'}
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-md border border-slate-800 bg-[#0F1624] shadow-xl">
        <canvas
          ref={canvasRef}
          width={playViewW}
          height={playViewH}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onContextMenu={handleContextMenu}
          onDoubleClick={handleDoubleClick}
          onMouseLeave={() => {
            handlePointerUp();
            setHoverInfo(null);
          }}
          className="block max-h-[calc(100vh-175px)] max-w-full cursor-crosshair object-contain"
        />

        {isPlaying && screenFx.tintAlpha > 0.01 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundColor: screenFx.tintColor, opacity: screenFx.tintAlpha }}
          />
        )}

        {isPlaying && screenFx.flashAlpha > 0.01 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundColor: screenFx.flashColor, opacity: screenFx.flashAlpha }}
          />
        )}

        {isPlaying && playPhase === 'playing' && hudConfig.enabled && (
          <CustomHudOverlay
            hud={hudConfig}
            gameSystem={gameSystem}
            systemUi={systemUi}
            terms={terms}
            sprites={sprites}
            leadCharacter={runtimeCharacters[0]}
            hp={hudState.hp}
            maxHp={hudState.maxHp}
            mp={hudState.mp}
            maxMp={hudState.maxMp}
            gold={hudState.gold}
            mapName={hudState.mapName}
            timerVisible={hudState.timerVisible}
            timerSeconds={hudState.timerSeconds}
            dashUnlocked={hudState.dashUnlocked}
            dashCd={hudState.dashCd}
            skillCooldowns={skillCooldowns}
            activeStatuses={hudState.statuses}
            onTriggerSkillSlot={(slotIdx) => runtimeActionsRef.current?.triggerSkillSlot(slotIdx)}
            onOpenMenu={() => {
              setMenuInitialTab(gameSystem.menuSections.find((s) => s.enabled)?.id ?? 'character');
              setInGameMenuOpen(true);
            }}
          />
        )}

        {isPlaying && playPhase === 'playing' && !hudConfig.enabled && (
          <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between rounded border border-slate-700/80 bg-slate-950/85 px-3 py-1.5 text-xs">
            <div className="pointer-events-none flex flex-wrap items-center gap-4 font-mono tabular-nums">
              {systemUi.showHudHp && (
                <span className="text-emerald-400">
                  {terms.hpLabel}: {hudState.hp}
                </span>
              )}
              {systemUi.showHudGold && (
                <span className="text-amber-400">
                  {terms.currencyUnit}: {hudState.gold}
                </span>
              )}
              {hudState.statuses.length > 0 && (
                <span className="flex items-center gap-1">
                  {hudState.statuses.map((st) => (
                    <span
                      key={st.statusId}
                      style={{ borderColor: st.color, color: st.color }}
                      className="rounded border bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-bold"
                    >
                      {st.badge || st.name.slice(0, 3).toUpperCase()}
                      {st.stacks > 1 ? ` x${st.stacks}` : ''} · {st.remainingTurns}t
                    </span>
                  ))}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setInGameMenuOpen(true)}
              className="rounded border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
            >
              Menu [{gameSystem.menuKey}]
            </button>
          </div>
        )}

        {isPlaying && playPhase === 'title' && (
          <StartScreenOverlay
            gameSystem={gameSystem}
            hasAnySave={saveSlots.some(Boolean)}
            onStartNewGame={() => {
              const resetChars = (JSON.parse(JSON.stringify(gameSystem.characters)) as GameCharacterConfig[]).map((c) => ({
                ...c,
                exp: c.exp ?? 0,
                nextLevelExp: c.nextLevelExp ?? Math.max(100, c.level * 100),
                accessoryName: c.accessoryName ?? 'None',
              }));
              setRuntimeCharacters(resetChars);
              setRuntimeInventory(JSON.parse(JSON.stringify(gameSystem.startingItems)));
              setRuntimeQuests(JSON.parse(JSON.stringify(gameSystem.quests)));
              setPlayResetSeq((n) => n + 1);
              setPlayPhase('playing');
              webAudioManager.playSfx('assets/audio/sfx/chime.wav', 0.75);
              webAudioManager.applySceneAudio(resolveMapAudio(map.audio));
            }}
            onOpenContinue={() => setTitleSubModal('load')}
            onOpenSettings={() => setTitleSubModal('setting')}
            onExitGame={onStopPlaytest}
          />
        )}

        {isPlaying && playPhase === 'title' && titleSubModal && (
          <InGameMenuOverlay
            gameSystem={gameSystem}
            systemUi={systemUi}
            terms={terms}
            sprites={sprites}
            restrictSection={titleSubModal}
            liveHp={hudState.hp}
            liveMaxHp={hudState.maxHp}
            liveMp={hudState.mp}
            liveMaxMp={hudState.maxMp}
            liveGold={hudState.gold}
            liveMapName={hudState.mapName}
            playSeconds={hudState.playSeconds}
            inventory={runtimeInventory}
            quests={runtimeQuests}
            characters={runtimeCharacters}
            saveSlots={saveSlots}
            onLoadSlot={(slotIdx) => {
              const slot = saveSlots[slotIdx];
              if (slot) runtimeActionsRef.current?.loadFromSlot(slot);
            }}
            onUpdateSystemUi={onUpdateSystemUi}
            textSpeed={textSpeed}
            onTextSpeedChange={setTextSpeed}
            onClose={() => setTitleSubModal(null)}
          />
        )}

        {isPlaying && playPhase === 'playing' && inGameMenuOpen && (
          <InGameMenuOverlay
            key={menuInitialTab}
            initialSection={menuInitialTab}
            gameSystem={gameSystem}
            systemUi={systemUi}
            terms={terms}
            sprites={sprites}
            liveHp={hudState.hp}
            liveMaxHp={hudState.maxHp}
            liveMp={hudState.mp}
            liveMaxMp={hudState.maxMp}
            liveGold={hudState.gold}
            liveMapName={hudState.mapName}
            playSeconds={hudState.playSeconds}
            inventory={runtimeInventory}
            database={database}
            craftingStationFilter={craftingStationFilter}
            quests={runtimeQuests}
            characters={runtimeCharacters}
            saveSlots={saveSlots}
            onUseItem={(itemId) => runtimeActionsRef.current?.useItem(itemId)}
            onEquipItem={(itemId, charIdx) => runtimeActionsRef.current?.equipItem(itemId, charIdx)}
            onUnequipSlot={(slot, charIdx) => runtimeActionsRef.current?.unequipSlot(slot, charIdx)}
            onEnchantItem={(target, opts) => runtimeActionsRef.current?.enchantItem(target, opts)}
            onCraftRecipe={(recipeId) => runtimeActionsRef.current?.craftRecipe(recipeId)}
            onCastSkill={(skillId) => runtimeActionsRef.current?.castSkill(skillId)}
            onSaveSlot={(slotIdx) => runtimeActionsRef.current?.saveToSlot(slotIdx)}
            onLoadSlot={(slotIdx) => {
              const slot = saveSlots[slotIdx];
              if (slot) runtimeActionsRef.current?.loadFromSlot(slot);
            }}
            onUpdateSystemUi={onUpdateSystemUi}
            textSpeed={textSpeed}
            onTextSpeedChange={setTextSpeed}
            onReturnToTitle={() => {
              setInGameMenuOpen(false);
              setPlayPhase('title');
              webAudioManager.stopBgs();
              webAudioManager.playBgm('assets/audio/bgm/title_theme.wav', 0.65, 0.4);
            }}
            onClose={() => setInGameMenuOpen(false)}
          />
        )}

        {isPlaying && scrollingText && (
          <div
            onClick={() => uiBridgeRef.current?.dismissScrolling()}
            className="absolute inset-0 cursor-pointer bg-slate-950/75"
          >
            <div
              style={{ top: scrollingText.y }}
              className="absolute inset-x-12 whitespace-pre-line text-center text-sm font-medium text-slate-100"
            >
              {scrollingText.text}
            </div>
          </div>
        )}

        {isPlaying && dialogue && (
          <div
            onClick={() => uiBridgeRef.current?.advanceDialogue()}
            style={{
              backgroundColor: systemUi.windowBgColor,
              borderColor: systemUi.windowBorderColor,
              opacity: systemUi.windowOpacity / 100,
              color: systemUi.textColor,
            }}
            className={`absolute inset-x-6 cursor-pointer rounded-md border-2 p-4 shadow-2xl ${
              dialogue.position === 'Top'
                ? 'top-14'
                : dialogue.position === 'Middle'
                  ? 'top-1/2 -translate-y-1/2'
                  : 'bottom-5'
            }`}
          >
            <div style={{ color: systemUi.accentColor }} className="mb-1 text-xs font-semibold">
              {dialogue.speaker}
            </div>
            <div className="min-h-[20px] text-sm">
              {dialogue.text.slice(0, dialogue.shownChars)}
            </div>
            <div className="mt-2 text-right text-[11px] opacity-75">
              {terms.interactPrompt}
            </div>
          </div>
        )}

        {isPlaying && choicesUi && (
          <div
            style={{
              backgroundColor: systemUi.windowBgColor,
              borderColor: systemUi.windowBorderColor,
            }}
            className="absolute left-1/2 top-1/2 w-80 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 p-4 shadow-2xl"
          >
            <div className="mb-2 text-xs font-semibold text-sky-300">{choicesUi.prompt}</div>
            <div className="space-y-1.5">
              {choicesUi.labels.map((lbl, idx) => (
                <button
                  key={idx}
                  onClick={() => uiBridgeRef.current?.chooseBranch(idx)}
                  className={`flex w-full items-center rounded px-3 py-1.5 text-left text-xs font-medium ${
                    idx === choicesUi.selectedIdx
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {idx === choicesUi.selectedIdx ? '> ' : ''}
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        )}

        {isPlaying && numberUi && (
          <div className="absolute left-1/2 top-1/2 w-64 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-emerald-500 bg-[#0F172A] p-4 shadow-2xl">
            <div className="mb-2 text-xs text-slate-300">
              Enter value for <span className="font-mono text-emerald-400">{numberUi.varKey}</span>:
            </div>
            <div className="rounded bg-slate-950 px-3 py-2 font-mono text-lg text-emerald-400">
              {numberUi.buffer}
            </div>
            <div className="mt-2 text-[11px] text-slate-400">Type digits & press Enter</div>
          </div>
        )}

        {isPlaying && showDebugOverlay && debugSnapshot && (
          <div className="absolute right-2 top-14 z-30 flex max-h-[calc(100%-70px)] w-72 flex-col overflow-hidden rounded border border-slate-700 bg-[#0B1120]/95 text-[11px] text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-2.5 py-1.5">
              <span className="font-semibold text-amber-300">Live Debugger (F3)</span>
              <span className="font-mono tabular-nums text-[10px] text-slate-400">
                Cam {debugSnapshot.camX},{debugSnapshot.camY}
              </span>
            </div>
            <div className="grid grid-cols-3 border-b border-slate-800 bg-[#131B2E]">
              {(['switches', 'vars', 'entities'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setDebugTab(tab)}
                  className={`py-1.5 text-[11px] font-medium capitalize transition-colors ${
                    debugTab === tab
                      ? 'border-b-2 border-amber-400 text-amber-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab === 'vars' ? 'Variables' : tab}
                </button>
              ))}
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
              {debugTab === 'switches' && (
                <>
                  <div className="flex gap-1">
                    <input
                      value={dbgNewSwitch}
                      onChange={(e) => setDbgNewSwitch(e.target.value)}
                      placeholder="switch key"
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (dbgNewSwitch.trim()) {
                          runtimeActionsRef.current?.toggleGlobalSwitch(dbgNewSwitch.trim(), true);
                        }
                      }}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-medium text-emerald-300 hover:bg-slate-700 whitespace-nowrap"
                    >
                      + ON
                    </button>
                  </div>
                  <div className="space-y-1">
                    {Object.keys(debugSnapshot.switches).length === 0 ? (
                      <div className="text-slate-500">No global switches set yet.</div>
                    ) : (
                      Object.entries(debugSnapshot.switches).map(([k, v]) => (
                        <label
                          key={k}
                          className="flex cursor-pointer items-center justify-between rounded border border-slate-800 bg-slate-900/70 px-2 py-1"
                        >
                          <span className="truncate font-mono text-slate-200">{k}</span>
                          <input
                            type="checkbox"
                            checked={v}
                            onChange={() => runtimeActionsRef.current?.toggleGlobalSwitch(k)}
                            className="accent-amber-400"
                          />
                        </label>
                      ))
                    )}
                  </div>
                </>
              )}

              {debugTab === 'vars' && (
                <>
                  <div className="flex gap-1">
                    <input
                      value={dbgNewVarKey}
                      onChange={(e) => setDbgNewVarKey(e.target.value)}
                      placeholder="var key"
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-100"
                    />
                    <input
                      type="number"
                      value={dbgNewVarVal}
                      onChange={(e) => setDbgNewVarVal(e.target.value)}
                      className="w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 font-mono tabular-nums text-[11px] text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (dbgNewVarKey.trim()) {
                          runtimeActionsRef.current?.setGlobalVar(
                            dbgNewVarKey.trim(),
                            Number(dbgNewVarVal) || 0
                          );
                        }
                      }}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-medium text-sky-300 hover:bg-slate-700 whitespace-nowrap"
                    >
                      Set
                    </button>
                  </div>
                  <div className="space-y-1">
                    {Object.entries(debugSnapshot.vars).map(([k, val]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-slate-900/70 px-2 py-1"
                      >
                        <span className="truncate font-mono text-slate-300">{k}</span>
                        <input
                          type="number"
                          value={Math.round(val * 100) / 100}
                          onChange={(e) =>
                            runtimeActionsRef.current?.setGlobalVar(k, Number(e.target.value) || 0)
                          }
                          className="w-20 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-right font-mono tabular-nums text-amber-300"
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}

              {debugTab === 'entities' && (
                <div className="space-y-1.5">
                  {debugSnapshot.entities.map((ent) => (
                    <div
                      key={ent.instanceId}
                      className="rounded border border-slate-800 bg-slate-900/70 p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-100">{ent.name}</span>
                        <span className="font-mono tabular-nums text-[10px] text-slate-400">
                          {ent.x},{ent.y}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex gap-1">
                          {(['A', 'B', 'C', 'D'] as const).map((ss) => {
                            const on = Boolean(ent.selfSwitches[ss]);
                            return (
                              <button
                                key={ss}
                                type="button"
                                onClick={() =>
                                  runtimeActionsRef.current?.toggleSelfSwitch(ent.instanceId, ss)
                                }
                                className={`h-5 w-5 rounded border font-mono text-[10px] font-semibold ${
                                  on
                                    ? 'border-amber-500 bg-amber-600/30 text-amber-200'
                                    : 'border-slate-700 bg-slate-950 text-slate-500'
                                }`}
                              >
                                {ss}
                              </button>
                            );
                          })}
                        </div>
                        {!ent.tags.includes('player') && (
                          <button
                            type="button"
                            onClick={() => runtimeActionsRef.current?.destroyEntity(ent.instanceId)}
                            className="rounded border border-rose-800/70 bg-rose-950/60 px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-rose-900/60"
                          >
                            Destroy
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        {showMinimap && (
          <div
            className={`pointer-events-auto absolute top-2.5 z-30 flex flex-col rounded-md border border-slate-700/90 bg-[#0B1120]/90 p-2 shadow-2xl backdrop-blur-sm transition-all ${
              isPlaying && showDebugOverlay ? 'right-[300px]' : 'right-2.5'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-1.5">
                <MapIcon className="h-3 w-3 shrink-0 text-sky-400" />
                <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-200">
                  {activeHeaderMapName}
                </span>
                <span className="font-mono text-[9px] tabular-nums text-slate-400">
                  {activeHeaderCols}x{activeHeaderRows}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowMinimap(false)}
                title="Close minimap overlay"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            <canvas
              ref={minimapCanvasRef}
              onClick={handleMinimapClick}
              title={
                isPlaying
                  ? 'Full active map overview'
                  : 'Full active map overview (click to center view)'
              }
              className={`block rounded border border-slate-800 bg-[#070B14] ${
                isPlaying ? 'cursor-default' : 'cursor-pointer'
              }`}
            />
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[9px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-sky-400" />
                Player
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />
                Event
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-rose-500" />
                Enemy
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-2.5 border border-sky-400" />
                View
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="mt-2 flex w-full max-w-[800px] items-center justify-between gap-3 text-xs text-slate-400">
        <div className="truncate">
          {isPlaying
            ? `${map.physics?.mode && map.physics.mode !== 'TopDown2D' ? `[${map.physics.mode}] ` : ''}WASD move · Space Jump/Interact · J/K Attack · Shift Dash · ${gameSystem.menuKey}/Esc Menu · F3 Debug`
            : 'Right-click for context commands · Double-click object or screen for Properties'}
        </div>
        <div className="flex items-center gap-2">
          {isPlaying && (
            <button
              type="button"
              onClick={() => {
                setShowDebugOverlay((prev) => {
                  const next = !prev;
                  if (next) runtimeActionsRef.current?.refreshDebugSnapshot();
                  return next;
                });
              }}
              className={`rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                showDebugOverlay
                  ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {showDebugOverlay ? 'Debug F3: ON' : 'Debug F3'}
            </button>
          )}
          <div className="font-mono tabular-nums">
            {hoverInfo
              ? `px (${hoverInfo.x}, ${hoverInfo.y}) · tile [${hoverInfo.col}, ${hoverInfo.row}]`
              : `${canvasW}x${canvasH}px`}
          </div>
        </div>
      </div>
    </div>
  );
};
