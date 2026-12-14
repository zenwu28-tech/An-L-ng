import {
  ActiveStatusInstance,
  CustomDatabaseData,
  DatabaseFieldSchema,
  DatabaseRow,
  GameSystemConfig,
  StatusEffectCategory,
  StatusEffectConfig,
  StatusStackPolicy,
} from '../types/engine';
import { evaluateFormula } from './phase2Helpers';

export const STATUS_EFFECTS_TABLE_ID = 'StatusEffects';

export const STATUS_EFFECTS_TABLE_SCHEMA: DatabaseFieldSchema[] = [
  { fieldKey: 'name', label: 'Name', type: 'String', defaultValue: 'Poison' },
  { fieldKey: 'badge', label: 'Badge', type: 'String', defaultValue: 'PSN' },
  {
    fieldKey: 'category',
    label: 'Category',
    type: 'Enum',
    options: ['DoT', 'Control', 'Debuff', 'Buff'],
    defaultValue: 'DoT',
  },
  { fieldKey: 'description', label: 'Description', type: 'MultilineText', defaultValue: '' },
  { fieldKey: 'color', label: 'Color', type: 'Color', defaultValue: '#a855f7' },
  { fieldKey: 'durationTurns', label: 'Duration Turns', type: 'Int', defaultValue: '3' },
  { fieldKey: 'secondsPerTurn', label: 'Sec / Turn', type: 'Float', defaultValue: '2.0' },
  {
    fieldKey: 'tickDamageFormula',
    label: 'Tick Formula',
    type: 'Formula',
    defaultValue: 'max(4, round(target.maxHp * 0.06 * stacks))',
  },
  { fieldKey: 'tickIntervalSeconds', label: 'Tick Interval (s)', type: 'Float', defaultValue: '1.0' },
  { fieldKey: 'preventsMovement', label: 'Prevents Movement', type: 'Boolean', defaultValue: 'false' },
  { fieldKey: 'preventsAction', label: 'Prevents Action', type: 'Boolean', defaultValue: 'false' },
  { fieldKey: 'breaksOnDamage', label: 'Breaks On Damage', type: 'Boolean', defaultValue: 'false' },
  { fieldKey: 'moveSpeedMultiplier', label: 'Move Speed Mult', type: 'Float', defaultValue: '1.0' },
  { fieldKey: 'attackMultiplier', label: 'Attack Mult', type: 'Float', defaultValue: '1.0' },
  { fieldKey: 'damageTakenMultiplier', label: 'Dmg Taken Mult', type: 'Float', defaultValue: '1.0' },
  { fieldKey: 'maxStacks', label: 'Max Stacks', type: 'Int', defaultValue: '3' },
  {
    fieldKey: 'stackPolicy',
    label: 'Stack Policy',
    type: 'Enum',
    options: ['Refresh', 'Stack', 'Extend', 'Ignore'],
    defaultValue: 'Refresh',
  },
];

export const BUILTIN_STATUS_EFFECTS: StatusEffectConfig[] = [
  {
    id: 'status_poison',
    name: 'Poison',
    badge: 'PSN',
    category: 'DoT',
    description: 'Inflicts stacking toxic damage over time every 1.0s and weakens physical vigor.',
    color: '#a855f7',
    iconIndex: 2,
    durationTurns: 4,
    secondsPerTurn: 1.5,
    tickDamageFormula: 'max(4, round((target.maxHp * 0.05 + caster.mat * 0.12) * stacks))',
    tickIntervalSeconds: 1.0,
    preventsMovement: false,
    preventsAction: false,
    breaksOnDamage: false,
    moveSpeedMultiplier: 0.9,
    attackMultiplier: 0.9,
    damageTakenMultiplier: 1.05,
    maxStacks: 3,
    stackPolicy: 'Stack',
  },
  {
    id: 'status_stun',
    name: 'Stun',
    badge: 'STN',
    category: 'Control',
    description: 'Completely locks movement and attacks for the duration of the shock.',
    color: '#facc15',
    iconIndex: 46,
    durationTurns: 2,
    secondsPerTurn: 1.0,
    tickDamageFormula: '0',
    tickIntervalSeconds: 0,
    preventsMovement: true,
    preventsAction: true,
    breaksOnDamage: false,
    moveSpeedMultiplier: 0,
    attackMultiplier: 0,
    damageTakenMultiplier: 1.15,
    maxStacks: 1,
    stackPolicy: 'Refresh',
  },
  {
    id: 'status_burn',
    name: 'Burn',
    badge: 'BRN',
    category: 'DoT',
    description: 'Scorches the target for heavy fire damage ticks and reduces attack power.',
    color: '#f97316',
    iconIndex: 44,
    durationTurns: 3,
    secondsPerTurn: 1.5,
    tickDamageFormula: 'max(6, round((caster.mat * 0.35 + target.maxHp * 0.04) * stacks))',
    tickIntervalSeconds: 0.9,
    preventsMovement: false,
    preventsAction: false,
    breaksOnDamage: false,
    moveSpeedMultiplier: 1.0,
    attackMultiplier: 0.85,
    damageTakenMultiplier: 1.1,
    maxStacks: 2,
    stackPolicy: 'Stack',
  },
  {
    id: 'status_freeze',
    name: 'Freeze',
    badge: 'FRZ',
    category: 'Control',
    description: 'Encases the target in solid ice, preventing movement and actions while increasing shatter damage taken.',
    color: '#38bdf8',
    iconIndex: 17,
    durationTurns: 2,
    secondsPerTurn: 1.25,
    tickDamageFormula: 'max(3, round(caster.mat * 0.15))',
    tickIntervalSeconds: 1.25,
    preventsMovement: true,
    preventsAction: true,
    breaksOnDamage: false,
    moveSpeedMultiplier: 0,
    attackMultiplier: 0,
    damageTakenMultiplier: 1.25,
    maxStacks: 1,
    stackPolicy: 'Refresh',
  },
];

function parseBoolString(raw: string | undefined, fallback = false): boolean {
  if (!raw) return fallback;
  const s = raw.trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes';
}

function parseNumberString(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeCategory(raw: string | undefined): StatusEffectCategory {
  if (raw === 'DoT' || raw === 'Control' || raw === 'Debuff' || raw === 'Buff') return raw;
  return 'DoT';
}

function normalizeStackPolicy(raw: string | undefined): StatusStackPolicy {
  if (raw === 'Refresh' || raw === 'Stack' || raw === 'Extend' || raw === 'Ignore') return raw;
  return 'Refresh';
}

export function statusEffectToDatabaseRow(effect: StatusEffectConfig): DatabaseRow {
  return {
    id: effect.id,
    values: {
      name: effect.name,
      badge: effect.badge,
      category: effect.category,
      description: effect.description,
      color: effect.color,
      durationTurns: String(Math.max(1, Math.round(effect.durationTurns))),
      secondsPerTurn: String(Math.max(0.25, effect.secondsPerTurn)),
      tickDamageFormula: effect.tickDamageFormula || '0',
      tickIntervalSeconds: String(Math.max(0, effect.tickIntervalSeconds)),
      preventsMovement: String(Boolean(effect.preventsMovement)),
      preventsAction: String(Boolean(effect.preventsAction)),
      breaksOnDamage: String(Boolean(effect.breaksOnDamage)),
      moveSpeedMultiplier: String(effect.moveSpeedMultiplier),
      attackMultiplier: String(effect.attackMultiplier),
      damageTakenMultiplier: String(effect.damageTakenMultiplier),
      maxStacks: String(Math.max(1, Math.round(effect.maxStacks))),
      stackPolicy: effect.stackPolicy,
    },
  };
}

export function databaseRowToStatusEffect(row: DatabaseRow): StatusEffectConfig {
  const v = row.values || {};
  const name = (v.name || row.id || 'Status').trim();
  const badge = (v.badge || name.slice(0, 3).toUpperCase() || 'STS').trim().slice(0, 6);
  return {
    id: row.id,
    name,
    badge,
    category: normalizeCategory(v.category),
    description: v.description || '',
    color: v.color || '#a855f7',
    durationTurns: Math.max(1, Math.round(parseNumberString(v.durationTurns, 3))),
    secondsPerTurn: Math.max(0.25, parseNumberString(v.secondsPerTurn, 1.5)),
    tickDamageFormula: v.tickDamageFormula ?? '0',
    tickIntervalSeconds: Math.max(0, parseNumberString(v.tickIntervalSeconds, 1.0)),
    preventsMovement: parseBoolString(v.preventsMovement, false),
    preventsAction: parseBoolString(v.preventsAction, false),
    breaksOnDamage: parseBoolString(v.breaksOnDamage, false),
    moveSpeedMultiplier: Math.max(0, parseNumberString(v.moveSpeedMultiplier, 1.0)),
    attackMultiplier: Math.max(0, parseNumberString(v.attackMultiplier, 1.0)),
    damageTakenMultiplier: Math.max(0.1, parseNumberString(v.damageTakenMultiplier, 1.0)),
    maxStacks: Math.max(1, Math.round(parseNumberString(v.maxStacks, 1))),
    stackPolicy: normalizeStackPolicy(v.stackPolicy),
  };
}

/**
 * Merges StatusEffects database table rows + GameSystem.statusEffects + BUILTIN_STATUS_EFFECTS
 * fallback when explicitly referenced by ID. Database table rows take highest priority.
 */
export function resolveStatusEffectCatalog(
  gameSystem?: Pick<GameSystemConfig, 'statusEffects'> | null,
  database?: CustomDatabaseData | null
): StatusEffectConfig[] {
  const byId = new Map<string, StatusEffectConfig>();
  const systemList = Array.isArray(gameSystem?.statusEffects) ? gameSystem.statusEffects : [];
  for (const eff of systemList) {
    if (eff && eff.id) byId.set(eff.id, eff);
  }
  const dbTable = database?.tables?.find((t) => t.tableId === STATUS_EFFECTS_TABLE_ID);
  if (dbTable && Array.isArray(dbTable.rows)) {
    for (const row of dbTable.rows) {
      if (row && row.id) {
        const converted = databaseRowToStatusEffect(row);
        const existing = byId.get(row.id);
        byId.set(row.id, existing ? { ...existing, ...converted } : converted);
      }
    }
  }
  return Array.from(byId.values());
}

export function findStatusEffectDefinition(
  statusId: string,
  gameSystem?: Pick<GameSystemConfig, 'statusEffects'> | null,
  database?: CustomDatabaseData | null
): StatusEffectConfig | undefined {
  if (!statusId) return undefined;
  const catalog = resolveStatusEffectCatalog(gameSystem, database);
  const direct = catalog.find((s) => s.id === statusId || s.name.toLowerCase() === statusId.toLowerCase());
  if (direct) return direct;
  return BUILTIN_STATUS_EFFECTS.find(
    (s) => s.id === statusId || s.name.toLowerCase() === statusId.toLowerCase()
  );
}

export interface ApplyStatusEffectOptions {
  durationTurns?: number;
  stacks?: number;
  casterAtk?: number;
  casterMat?: number;
  casterLv?: number;
}

export interface ApplyStatusResult {
  applied: boolean;
  instance: ActiveStatusInstance;
  reason: 'applied' | 'refreshed' | 'stacked' | 'extended' | 'ignored';
}

export function applyStatusEffect(
  instances: ActiveStatusInstance[],
  def: StatusEffectConfig,
  opts: ApplyStatusEffectOptions = {}
): ApplyStatusResult {
  const turns = Math.max(1, Math.round(opts.durationTurns ?? def.durationTurns));
  const secondsPerTurn = Math.max(0.25, def.secondsPerTurn || 1.5);
  const totalSeconds = turns * secondsPerTurn;
  const incomingStacks = Math.max(1, Math.round(opts.stacks ?? 1));
  const maxStacks = Math.max(1, Math.round(def.maxStacks || 1));

  const existing = instances.find((inst) => inst.statusId === def.id);
  if (existing) {
    if (def.stackPolicy === 'Ignore') {
      return { applied: false, instance: existing, reason: 'ignored' };
    }
    if (def.stackPolicy === 'Extend') {
      existing.remainingTurns += turns;
      existing.remainingSeconds += totalSeconds;
      existing.casterAtk = Math.max(existing.casterAtk, opts.casterAtk ?? existing.casterAtk);
      existing.casterMat = Math.max(existing.casterMat, opts.casterMat ?? existing.casterMat);
      return { applied: true, instance: existing, reason: 'extended' };
    }
    if (def.stackPolicy === 'Stack') {
      existing.stacks = Math.min(maxStacks, existing.stacks + incomingStacks);
      existing.remainingTurns = Math.max(existing.remainingTurns, turns);
      existing.remainingSeconds = Math.max(existing.remainingSeconds, totalSeconds);
      existing.casterAtk = Math.max(existing.casterAtk, opts.casterAtk ?? existing.casterAtk);
      existing.casterMat = Math.max(existing.casterMat, opts.casterMat ?? existing.casterMat);
      return { applied: true, instance: existing, reason: 'stacked' };
    }
    // Refresh
    existing.remainingTurns = Math.max(existing.remainingTurns, turns);
    existing.remainingSeconds = Math.max(existing.remainingSeconds, totalSeconds);
    existing.tickTimer = 0;
    existing.casterAtk = opts.casterAtk ?? existing.casterAtk;
    existing.casterMat = opts.casterMat ?? existing.casterMat;
    return { applied: true, instance: existing, reason: 'refreshed' };
  }

  const created: ActiveStatusInstance = {
    statusId: def.id,
    name: def.name,
    badge: def.badge || def.name.slice(0, 3).toUpperCase(),
    category: def.category,
    color: def.color || '#a855f7',
    remainingTurns: turns,
    secondsPerTurn,
    remainingSeconds: totalSeconds,
    tickTimer: 0,
    tickIntervalSeconds: Math.max(0, def.tickIntervalSeconds || 0),
    stacks: Math.min(maxStacks, incomingStacks),
    casterAtk: opts.casterAtk ?? 12,
    casterMat: opts.casterMat ?? 10,
    casterLv: opts.casterLv ?? 1,
    preventsMovement: Boolean(def.preventsMovement),
    preventsAction: Boolean(def.preventsAction),
    breaksOnDamage: Boolean(def.breaksOnDamage),
    moveSpeedMultiplier: Number.isFinite(def.moveSpeedMultiplier) ? def.moveSpeedMultiplier : 1.0,
    attackMultiplier: Number.isFinite(def.attackMultiplier) ? def.attackMultiplier : 1.0,
    damageTakenMultiplier: Number.isFinite(def.damageTakenMultiplier) ? def.damageTakenMultiplier : 1.0,
    tickDamageFormula: def.tickDamageFormula || '0',
  };
  instances.push(created);
  return { applied: true, instance: created, reason: 'applied' };
}

export function cureStatusEffects(
  instances: ActiveStatusInstance[],
  statusIdOrAll: string
): string[] {
  const removed: string[] = [];
  if (!statusIdOrAll || statusIdOrAll.toUpperCase() === 'ALL') {
    for (const inst of instances) removed.push(inst.statusId);
    instances.length = 0;
    return removed;
  }
  const needle = statusIdOrAll.toLowerCase();
  for (let i = instances.length - 1; i >= 0; i--) {
    if (
      instances[i].statusId.toLowerCase() === needle ||
      instances[i].name.toLowerCase() === needle
    ) {
      removed.push(instances[i].statusId);
      instances.splice(i, 1);
    }
  }
  return removed;
}

export function breakStatusesOnDamage(instances: ActiveStatusInstance[]): string[] {
  const broken: string[] = [];
  for (let i = instances.length - 1; i >= 0; i--) {
    if (instances[i].breaksOnDamage) {
      broken.push(instances[i].statusId);
      instances.splice(i, 1);
    }
  }
  return broken;
}

export interface AggregatedStatusModifiers {
  preventsMovement: boolean;
  preventsAction: boolean;
  moveSpeedMultiplier: number;
  attackMultiplier: number;
  damageTakenMultiplier: number;
  dominantColor: string | null;
  dominantName: string | null;
}

export function aggregateStatusModifiers(
  instances: ActiveStatusInstance[] | undefined
): AggregatedStatusModifiers {
  if (!instances || instances.length === 0) {
    return {
      preventsMovement: false,
      preventsAction: false,
      moveSpeedMultiplier: 1,
      attackMultiplier: 1,
      damageTakenMultiplier: 1,
      dominantColor: null,
      dominantName: null,
    };
  }
  let preventsMovement = false;
  let preventsAction = false;
  let moveSpeedMultiplier = 1;
  let attackMultiplier = 1;
  let damageTakenMultiplier = 1;
  let dominantColor: string | null = null;
  let dominantName: string | null = null;

  for (const inst of instances) {
    if (inst.preventsMovement) preventsMovement = true;
    if (inst.preventsAction) preventsAction = true;
    moveSpeedMultiplier *= Math.max(0, inst.moveSpeedMultiplier);
    attackMultiplier *= Math.max(0, inst.attackMultiplier);
    damageTakenMultiplier *= Math.max(0.1, inst.damageTakenMultiplier);
    // Prioritize Control statuses visually, otherwise latest/first status
    if (!dominantColor || inst.category === 'Control') {
      dominantColor = inst.color;
      dominantName = inst.name;
    }
  }

  return {
    preventsMovement,
    preventsAction,
    moveSpeedMultiplier: Math.max(0, Math.min(3, moveSpeedMultiplier)),
    attackMultiplier: Math.max(0, Math.min(3, attackMultiplier)),
    damageTakenMultiplier: Math.max(0.1, Math.min(4, damageTakenMultiplier)),
    dominantColor,
    dominantName,
  };
}

export interface StatusTargetStats {
  maxHp: number;
  hp: number;
  def: number;
  lv?: number;
}

export interface StatusTickOutcome {
  statusId: string;
  name: string;
  badge: string;
  color: string;
  amount: number;
  isHeal: boolean;
  stacks: number;
}

export interface StatusStepResult {
  ticks: StatusTickOutcome[];
  expiredIds: string[];
}

export function evaluateStatusTickAmount(
  inst: ActiveStatusInstance,
  targetStats: StatusTargetStats
): number {
  const formula = (inst.tickDamageFormula || '').trim();
  if (!formula || formula === '0') return 0;
  const vars: Record<string, number> = {
    'target.maxHp': Math.max(1, targetStats.maxHp),
    'target.hp': Math.max(0, targetStats.hp),
    'target.def': Math.max(0, targetStats.def),
    'target.lv': Math.max(1, targetStats.lv ?? 1),
    'caster.atk': Math.max(0, inst.casterAtk),
    'caster.mat': Math.max(0, inst.casterMat),
    'caster.lv': Math.max(1, inst.casterLv),
    stacks: Math.max(1, inst.stacks),
    turns: Math.max(1, inst.remainingTurns),
  };
  const res = evaluateFormula(formula, vars);
  if (!res.ok) return 0;
  return Math.max(0, Math.round(res.value));
}

/**
 * Real-time Playtest frame stepper: advances timers, fires tick damage every
 * tickIntervalSeconds, updates remainingTurns proportionally to remainingSeconds,
 * and expires finished statuses.
 */
export function stepEntityStatusEffects(
  instances: ActiveStatusInstance[],
  dt: number,
  targetStats: StatusTargetStats
): StatusStepResult {
  const ticks: StatusTickOutcome[] = [];
  const expiredIds: string[] = [];
  if (!instances || instances.length === 0 || dt <= 0) {
    return { ticks, expiredIds };
  }

  const clampedDt = Math.min(dt, 0.1);
  for (let i = instances.length - 1; i >= 0; i--) {
    const inst = instances[i];
    inst.remainingSeconds = Math.max(0, inst.remainingSeconds - clampedDt);
    const turnLen = Math.max(0.25, inst.secondsPerTurn || 1.5);
    inst.remainingTurns = Math.max(0, Math.ceil(inst.remainingSeconds / turnLen));

    if (inst.tickIntervalSeconds > 0 && inst.tickDamageFormula && inst.tickDamageFormula.trim() !== '0') {
      inst.tickTimer += clampedDt;
      while (inst.tickTimer >= inst.tickIntervalSeconds) {
        inst.tickTimer -= inst.tickIntervalSeconds;
        const amount = evaluateStatusTickAmount(inst, targetStats);
        if (amount > 0) {
          ticks.push({
            statusId: inst.statusId,
            name: inst.name,
            badge: inst.badge,
            color: inst.color,
            amount,
            isHeal: inst.category === 'Buff',
            stacks: inst.stacks,
          });
        }
      }
    }

    if (inst.remainingSeconds <= 0.001) {
      expiredIds.push(inst.statusId);
      instances.splice(i, 1);
    }
  }

  return { ticks, expiredIds };
}

/**
 * Discrete Turn-Based stepper: advances every active status by 1 turn,
 * evaluates per-turn tick damage/heal, decrements remainingTurns, and expires
 * any status that reaches 0 turns.
 */
export function advanceStatusEffectsByTurn(
  instances: ActiveStatusInstance[],
  targetStats: StatusTargetStats
): StatusStepResult {
  const ticks: StatusTickOutcome[] = [];
  const expiredIds: string[] = [];
  if (!instances || instances.length === 0) {
    return { ticks, expiredIds };
  }

  for (let i = instances.length - 1; i >= 0; i--) {
    const inst = instances[i];
    if (inst.tickDamageFormula && inst.tickDamageFormula.trim() !== '0') {
      const amount = evaluateStatusTickAmount(inst, targetStats);
      if (amount > 0) {
        ticks.push({
          statusId: inst.statusId,
          name: inst.name,
          badge: inst.badge,
          color: inst.color,
          amount,
          isHeal: inst.category === 'Buff',
          stacks: inst.stacks,
        });
      }
    }
    inst.remainingTurns = Math.max(0, inst.remainingTurns - 1);
    inst.remainingSeconds = inst.remainingTurns * Math.max(0.25, inst.secondsPerTurn || 1.5);
    if (inst.remainingTurns <= 0) {
      expiredIds.push(inst.statusId);
      instances.splice(i, 1);
    }
  }

  return { ticks, expiredIds };
}

export function isStatusTriggerChanceHit(chancePercent: number, roll01?: number): boolean {
  const pct = Math.max(0, Math.min(100, chancePercent));
  if (pct >= 100) return true;
  if (pct <= 0) return false;
  const r = typeof roll01 === 'number' ? roll01 : Math.random();
  return r * 100 <= pct;
}
