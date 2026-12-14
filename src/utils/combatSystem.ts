import {
  AnimationClipMeta,
  AnimationLayerBlendMode,
  AnimationLayerConfig,
  AnimationLayerSlot,
  ComboChainConfig,
  ComboStepConfig,
  HitboxCueConfig,
  TargetCategory,
  TargetFilterConfig,
} from '../types/engine';

export const MAX_ANIMATION_LAYERS = 8;

export const ANIMATION_LAYER_SLOTS: AnimationLayerSlot[] = [
  'Body',
  'Lower',
  'Upper',
  'Weapon',
  'Overlay',
];

export const ANIMATION_BLEND_MODES: AnimationLayerBlendMode[] = [
  'Normal',
  'Additive',
  'Multiply',
  'Screen',
];

export interface RuntimeLayerState {
  config: AnimationLayerConfig;
  elapsed: number;
  currentFrame: number;
}

export function normalizeLayerStack(layers?: AnimationLayerConfig[]): AnimationLayerConfig[] {
  if (!Array.isArray(layers)) return [];
  return layers.slice(0, MAX_ANIMATION_LAYERS).map((l) => ({
    ...l,
    opacity: Math.max(0, Math.min(1, Number.isFinite(l.opacity) ? l.opacity : 1)),
    playbackSpeed: Math.max(0.1, Math.min(4, Number.isFinite(l.playbackSpeed) ? l.playbackSpeed : 1)),
    syncWithMain: l.syncWithMain ?? true,
    enabled: l.enabled ?? true,
  }));
}

export function createRuntimeLayerStates(clip: AnimationClipMeta): RuntimeLayerState[] {
  return normalizeLayerStack(clip.layers)
    .filter((l) => l.enabled)
    .map((config) => ({
      config,
      elapsed: 0,
      currentFrame: clip.startFrame,
    }));
}

export function stepRuntimeLayerStates(
  states: RuntimeLayerState[],
  mainElapsed: number,
  mainDuration: number,
  mainClip: AnimationClipMeta,
  allClips: AnimationClipMeta[],
  dt: number
): RuntimeLayerState[] {
  return states.map((st) => {
    const targetClip =
      allClips.find((c) => c.clipId === st.config.clipId) ?? mainClip;
    const start = Math.max(0, targetClip.startFrame);
    const end = Math.max(start, targetClip.endFrame);
    const totalFrames = Math.max(1, end - start + 1);
    const fps = Math.max(1, targetClip.fps || 6);
    const layerDuration = totalFrames / fps;
    const speed = Math.max(0.1, st.config.playbackSpeed || 1);

    let nextElapsed = st.elapsed;
    if (st.config.syncWithMain) {
      const normalized = mainDuration > 0 ? mainElapsed / mainDuration : 0;
      nextElapsed = normalized * layerDuration * speed;
    } else {
      nextElapsed = st.elapsed + dt * speed;
    }

    const rawFrame = Math.floor(nextElapsed * fps);
    const frameOffset = targetClip.loop || !st.config.syncWithMain
      ? ((rawFrame % totalFrames) + totalFrames) % totalFrames
      : Math.min(totalFrames - 1, Math.max(0, rawFrame));

    return {
      config: st.config,
      elapsed: nextElapsed,
      currentFrame: start + frameOffset,
    };
  });
}

export function toCanvasCompositeOperation(
  mode: AnimationLayerBlendMode
): GlobalCompositeOperation {
  switch (mode) {
    case 'Additive':
      return 'lighter';
    case 'Multiply':
      return 'multiply';
    case 'Screen':
      return 'screen';
    default:
      return 'source-over';
  }
}

export interface TargetableEntity {
  instanceId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  offsetX?: number;
  offsetY?: number;
  tags: string[];
  destroyed?: boolean;
}

export function classifyEntityCategory(tags: string[]): TargetCategory | null {
  if (tags.includes('projectile') || tags.includes('player_projectile')) return null;
  if (tags.includes('player')) return 'Player';
  if (tags.includes('enemy') || tags.includes('hazard')) return 'Enemy';
  return 'Object';
}

export function resolveTargetFilter(filter?: Partial<TargetFilterConfig>): TargetFilterConfig {
  return {
    categories:
      Array.isArray(filter?.categories) && filter!.categories.length > 0
        ? filter!.categories
        : ['Enemy'],
    selectionMode: filter?.selectionMode ?? 'AllInBounds',
    targetEntityId: filter?.targetEntityId ?? '',
    maxTargets: Math.max(1, Math.min(32, Number(filter?.maxTargets ?? 8) || 8)),
    rangePx: filter?.rangePx,
  };
}

export function selectCombatTargets<T extends TargetableEntity>(
  actor: T | null,
  candidates: T[],
  rawFilter?: Partial<TargetFilterConfig>,
  origin?: { x: number; y: number }
): T[] {
  const filter = resolveTargetFilter(rawFilter);
  const ox = origin?.x ?? (actor ? actor.x + actor.width * 0.5 : 0);
  const oy = origin?.y ?? (actor ? actor.y + actor.height * 0.5 : 0);

  const matching: Array<{ entity: T; distSq: number }> = [];

  for (const cand of candidates) {
    if (cand.destroyed) continue;
    if (actor && cand === actor) continue;

    if (filter.selectionMode === 'ByEntityId') {
      const targetId = (filter.targetEntityId ?? '').trim();
      if (!targetId || cand.instanceId !== targetId) continue;
    }

    const cat = classifyEntityCategory(cand.tags);
    if (!cat || !filter.categories.includes(cat)) continue;

    const cx = cand.x + (cand.offsetX ?? 0) + cand.width * 0.5;
    const cy = cand.y + (cand.offsetY ?? 0) + cand.height * 0.5;
    const dx = cx - ox;
    const dy = cy - oy;
    const distSq = dx * dx + dy * dy;

    if (filter.rangePx && filter.rangePx > 0 && distSq > filter.rangePx * filter.rangePx) {
      continue;
    }

    matching.push({ entity: cand, distSq });
  }

  matching.sort((a, b) => a.distSq - b.distSq);

  if (filter.selectionMode === 'Nearest' || filter.selectionMode === 'ByEntityId') {
    return matching.slice(0, filter.maxTargets).map((m) => m.entity);
  }

  return matching.slice(0, filter.maxTargets).map((m) => m.entity);
}

export interface WorldHitboxShape {
  cue: HitboxCueConfig;
  shape: 'AABB' | 'Circle';
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

export function computeWorldHitboxShape(
  cue: HitboxCueConfig,
  actor: { x: number; y: number; width: number; height: number },
  clip: AnimationClipMeta,
  dirX: number,
  dirY: number
): WorldHitboxShape {
  const fw = Math.max(16, clip.frameWidth || 32);
  const fh = Math.max(16, clip.frameHeight || 32);
  const sx = actor.width / fw;
  const sy = actor.height / fh;
  const acx = actor.x + actor.width * 0.5;
  const acy = actor.y + actor.height * 0.5;

  const absX = Math.abs(dirX);
  const absY = Math.abs(dirY);

  if (cue.shape === 'Circle') {
    const r = Math.max(8, (cue.radius || 20) * Math.max(sx, sy));
    const reach = Math.max(10, Math.abs(cue.x) * sx);
    const len = Math.hypot(dirX, dirY) || 1;
    const cx = acx + (dirX / len) * reach;
    const cy = acy + (dirY / len) * reach + (cue.y - fh * 0.5) * sy * 0.5;
    return { cue, shape: 'Circle', x: cx, y: cy, width: r * 2, height: r * 2, radius: r };
  }

  const w = Math.max(12, cue.width * sx);
  const h = Math.max(12, cue.height * sy);
  if (absX >= absY) {
    const sign = dirX >= 0 ? 1 : -1;
    const reach = Math.max(8, Math.abs(cue.x) * sx);
    const wx = sign >= 0 ? acx + reach - w * 0.25 : acx - reach - w * 0.75;
    const wy = acy + (cue.y - fh * 0.5) * sy;
    return { cue, shape: 'AABB', x: wx, y: wy, width: w, height: h, radius: 0 };
  } else {
    const sign = dirY >= 0 ? 1 : -1;
    const reach = Math.max(8, Math.abs(cue.x) * sy);
    const wx = acx - w * 0.5;
    const wy = sign >= 0 ? acy + reach - h * 0.25 : acy - reach - h * 0.75;
    return { cue, shape: 'AABB', x: wx, y: wy, width: w, height: h, radius: 0 };
  }
}

export function overlapsWorldHitbox(
  shape: WorldHitboxShape,
  target: TargetableEntity
): boolean {
  const tx = target.x + (target.offsetX ?? 0);
  const ty = target.y + (target.offsetY ?? 0);
  const tw = target.width;
  const th = target.height;

  if (shape.shape === 'Circle') {
    const closestX = Math.max(tx, Math.min(shape.x, tx + tw));
    const closestY = Math.max(ty, Math.min(shape.y, ty + th));
    const dx = shape.x - closestX;
    const dy = shape.y - closestY;
    return dx * dx + dy * dy <= shape.radius * shape.radius;
  }

  return (
    shape.x < tx + tw &&
    shape.x + shape.width > tx &&
    shape.y < ty + th &&
    shape.y + shape.height > ty
  );
}

export interface HitboxCueHitResult<T extends TargetableEntity> {
  cue: HitboxCueConfig;
  target: T;
  damage: number;
  knockbackX: number;
  knockbackY: number;
}

export function evaluateActiveHitboxCues<T extends TargetableEntity>(
  actor: T,
  clip: AnimationClipMeta,
  elapsed: number,
  dirX: number,
  dirY: number,
  candidates: T[],
  hitTargetsByCue: Map<string, Set<string>>,
  comboDamageMult = 1,
  options?: { zLaneThickness?: number }
): {
  activeShapes: WorldHitboxShape[];
  hits: HitboxCueHitResult<T>[];
} {
  const cues = clip.hitboxCues ?? [];
  const activeShapes: WorldHitboxShape[] = [];
  const hits: HitboxCueHitResult<T>[] = [];

  for (const cue of cues) {
    const end = cue.startTime + Math.max(0.02, cue.duration);
    if (elapsed < cue.startTime || elapsed > end) continue;

    const worldShape = computeWorldHitboxShape(cue, actor, clip, dirX, dirY);
    activeShapes.push(worldShape);

    let cueHitSet = hitTargetsByCue.get(cue.cueId);
    if (!cueHitSet) {
      cueHitSet = new Set<string>();
      hitTargetsByCue.set(cue.cueId, cueHitSet);
    }

    const filter = resolveTargetFilter(cue.targetFilter);
    if (cueHitSet.size >= filter.maxTargets) continue;

    const actorFootY = actor.y + actor.height;
    const zTol = cue.zDepthTolerance ?? options?.zLaneThickness;
    const overlapping = candidates.filter((c) => {
      if (c === actor || c.destroyed || cueHitSet!.has(c.instanceId)) return false;
      if (zTol && zTol > 0) {
        const targetFootY = c.y + c.height;
        if (Math.abs(actorFootY - targetFootY) > zTol) return false;
      }
      return overlapsWorldHitbox(worldShape, c);
    });
    if (overlapping.length === 0) continue;

    const remainingQuota = Math.max(0, filter.maxTargets - cueHitSet.size);
    const origin =
      worldShape.shape === 'Circle'
        ? { x: worldShape.x, y: worldShape.y }
        : { x: worldShape.x + worldShape.width * 0.5, y: worldShape.y + worldShape.height * 0.5 };

    const selected = selectCombatTargets(
      actor,
      overlapping,
      { ...filter, maxTargets: remainingQuota },
      origin
    );

    const len = Math.hypot(dirX, dirY) || 1;
    const kx = (dirX / len) * (cue.knockback || 0);
    const ky = (dirY / len) * (cue.knockback || 0);
    const dmg = Math.max(1, Math.round((cue.damage || 10) * Math.max(0.1, comboDamageMult)));

    for (const target of selected) {
      cueHitSet.add(target.instanceId);
      hits.push({
        cue,
        target,
        damage: dmg,
        knockbackX: kx,
        knockbackY: ky,
      });
    }
  }

  return { activeShapes, hits };
}

export interface ComboDirectorState {
  activeComboId: string | null;
  currentStepIndex: number;
  stepElapsed: number;
  finisherCooldownTimer: number;
  statusMessage: string;
}

export function createComboDirectorState(): ComboDirectorState {
  return {
    activeComboId: null,
    currentStepIndex: -1,
    stepElapsed: 0,
    finisherCooldownTimer: 0,
    statusMessage: '',
  };
}

export interface ComboTriggerOutcome {
  accepted: boolean;
  reason?: string;
  combo?: ComboChainConfig;
  step?: ComboStepConfig;
  startedFresh?: boolean;
  finishedCombo?: boolean;
}

export function triggerComboInput(
  state: ComboDirectorState,
  combos: ComboChainConfig[],
  triggerKey: string,
  requestedSkillId?: string
): ComboTriggerOutcome {
  if (state.finisherCooldownTimer > 0) {
    return {
      accepted: false,
      reason: `Finisher cooldown (${state.finisherCooldownTimer.toFixed(2)}s)`,
    };
  }

  if (!state.activeComboId) {
    const chain =
      combos.find((c) => c.steps.length > 0 && c.triggerInput === triggerKey) ??
      (requestedSkillId
        ? combos.find((c) => c.steps.length > 0 && c.steps[0].skillId === requestedSkillId)
        : undefined);
    if (!chain || chain.steps.length === 0) {
      return { accepted: false, reason: 'No matching combo chain' };
    }
    const first = chain.steps[0];
    state.activeComboId = chain.id;
    state.currentStepIndex = 0;
    state.stepElapsed = 0;
    state.statusMessage = `${chain.name} · Step 1/${chain.steps.length}`;
    const finishedNow = first.isFinisher || chain.steps.length === 1;
    if (finishedNow) {
      state.activeComboId = null;
      state.currentStepIndex = -1;
      state.finisherCooldownTimer = Math.max(0, chain.finisherCooldown || 0);
      state.statusMessage = `${chain.name} · Finisher Complete!`;
    }
    return {
      accepted: true,
      combo: chain,
      step: first,
      startedFresh: true,
      finishedCombo: finishedNow,
    };
  }

  const activeChain = combos.find((c) => c.id === state.activeComboId);
  if (!activeChain || activeChain.steps.length === 0) {
    state.activeComboId = null;
    state.currentStepIndex = -1;
    return { accepted: false, reason: 'Combo chain unavailable' };
  }

  const curStep = activeChain.steps[state.currentStepIndex];
  if (!curStep) {
    state.activeComboId = null;
    state.currentStepIndex = -1;
    return { accepted: false, reason: 'Invalid step' };
  }

  if (state.stepElapsed < curStep.inputWindowStart) {
    return {
      accepted: false,
      reason: `Input too early (window opens at ${curStep.inputWindowStart.toFixed(2)}s)`,
    };
  }

  if (state.stepElapsed > curStep.inputWindowEnd) {
    state.activeComboId = null;
    state.currentStepIndex = -1;
    state.statusMessage = `${activeChain.name} timed out`;
    return { accepted: false, reason: 'Combo input window missed' };
  }

  const nextIdx = state.currentStepIndex + 1;
  if (nextIdx >= activeChain.steps.length || curStep.isFinisher) {
    state.activeComboId = null;
    state.currentStepIndex = -1;
    state.finisherCooldownTimer = Math.max(0, activeChain.finisherCooldown || 0);
    return { accepted: false, reason: 'Combo already reached finisher' };
  }

  let nextStep = activeChain.steps[nextIdx];
  if (requestedSkillId) {
    const matchingStep = activeChain.steps
      .slice(nextIdx)
      .find((s) => s.skillId === requestedSkillId);
    if (!matchingStep) {
      return {
        accepted: false,
        reason: `Skill '${requestedSkillId}' is not part of remaining combo steps`,
      };
    }
    nextStep = matchingStep;
  }

  if (
    Array.isArray(curStep.allowedNextSkillIds) &&
    curStep.allowedNextSkillIds.length > 0 &&
    !curStep.allowedNextSkillIds.includes(nextStep.skillId)
  ) {
    return {
      accepted: false,
      reason: `Next skill '${nextStep.skillId}' is not allowed after step ${curStep.stepIndex + 1}`,
    };
  }

  const resolvedIdx = activeChain.steps.indexOf(nextStep);
  state.currentStepIndex = resolvedIdx;
  state.stepElapsed = 0;

  const isLastOrFinisher =
    nextStep.isFinisher || resolvedIdx >= activeChain.steps.length - 1;
  if (isLastOrFinisher) {
    state.activeComboId = null;
    state.currentStepIndex = -1;
    state.finisherCooldownTimer = Math.max(0, activeChain.finisherCooldown || 0);
    state.statusMessage = `${activeChain.name} · FINISHER!`;
  } else {
    state.statusMessage = `${activeChain.name} · Step ${resolvedIdx + 1}/${activeChain.steps.length}`;
  }

  return {
    accepted: true,
    combo: activeChain,
    step: nextStep,
    startedFresh: false,
    finishedCombo: isLastOrFinisher,
  };
}

export function stepComboDirector(
  state: ComboDirectorState,
  combos: ComboChainConfig[],
  dt: number
): void {
  if (state.finisherCooldownTimer > 0) {
    state.finisherCooldownTimer = Math.max(0, state.finisherCooldownTimer - dt);
  }
  if (!state.activeComboId) return;

  state.stepElapsed += dt;
  const activeChain = combos.find((c) => c.id === state.activeComboId);
  if (!activeChain) {
    state.activeComboId = null;
    state.currentStepIndex = -1;
    return;
  }

  const curStep = activeChain.steps[state.currentStepIndex];
  if (!curStep) {
    state.activeComboId = null;
    state.currentStepIndex = -1;
    return;
  }

  if (activeChain.autoResetOnTimeout && state.stepElapsed > curStep.inputWindowEnd) {
    if (curStep.isFinisher) {
      state.finisherCooldownTimer = Math.max(0, activeChain.finisherCooldown || 0);
    }
    state.activeComboId = null;
    state.currentStepIndex = -1;
    state.statusMessage = '';
  }
}
