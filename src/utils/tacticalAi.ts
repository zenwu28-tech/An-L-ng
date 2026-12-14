import {
  CombatAiClass,
  CompanionAiTactic,
  EnemyAiConfig,
  EnemyTacticStyle,
  EnemyTypeRole,
  GameCharacterConfig,
  PetCompanionConfig,
} from '../types/engine';
import { findAStarPath } from './aiPathfinding';

export interface EnemyTypeProfile {
  label: string;
  description: string;
  patch: Partial<EnemyAiConfig>;
}

export const ENEMY_TYPE_OPTIONS: { value: EnemyTypeRole; label: string }[] = [
  { value: 'Bruiser', label: 'Bruiser (Đấu sĩ cận chiến)' },
  { value: 'Skirmisher', label: 'Skirmisher (Sát thủ áp sát / Né)' },
  { value: 'Sniper', label: 'Sniper (Xạ thủ thả diều)' },
  { value: 'Caster', label: 'Caster (Pháp sư tầm xa)' },
  { value: 'Tank', label: 'Tank (Lá chắn phản công)' },
  { value: 'Support', label: 'Support (Hỗ trợ hồi máu đồng đội)' },
  { value: 'Boss', label: 'Boss (Trùm đa giai đoạn)' },
];

export const ENEMY_TACTIC_OPTIONS: { value: EnemyTacticStyle; label: string }[] = [
  { value: 'Aggressive', label: 'Aggressive (Áp sát chủ động)' },
  { value: 'Flank', label: 'Flank (Đi vòng đánh sườn)' },
  { value: 'Guard', label: 'Guard (Trấn giữ & đỡ đòn)' },
  { value: 'HitAndRun', label: 'Hit & Run (Đánh rồi rút)' },
  { value: 'Ambush', label: 'Ambush (Phục kích bất ngờ)' },
  { value: 'PackHunter', label: 'Pack Hunter (Gọi bầy & vây)' },
  { value: 'ProtectAllies', label: 'Protect Allies (Bảo kê / Hồi máu)' },
];

export const ENEMY_TYPE_PROFILES: Record<EnemyTypeRole, EnemyTypeProfile> = {
  Bruiser: {
    label: 'Bruiser',
    description: 'Cận chiến lì đòn, truy đuổi thẳng và phản kích khi trúng đòn.',
    patch: {
      enemyType: 'Bruiser',
      preset: 'Chase',
      tactic: 'Aggressive',
      visionRange: 175,
      moveSpeed: 84,
      chaseMethod: 'AStar',
      dodgeOnAttack: false,
      evadeCooldown: 2.5,
      retreatLowHpPercent: 0,
      callForHelpRadius: 110,
      counterOnHit: true,
      telegraphSeconds: 0.25,
    },
  },
  Skirmisher: {
    label: 'Skirmisher',
    description: 'Cơ động cao, hay đi vòng đánh sườn và né đòn khi người chơi ra chiêu.',
    patch: {
      enemyType: 'Skirmisher',
      preset: 'Chase',
      tactic: 'Flank',
      visionRange: 195,
      moveSpeed: 108,
      chaseMethod: 'AStar',
      dodgeOnAttack: true,
      evadeCooldown: 1.8,
      retreatLowHpPercent: 20,
      callForHelpRadius: 130,
      counterOnHit: false,
      telegraphSeconds: 0.16,
    },
  },
  Sniper: {
    label: 'Sniper',
    description: 'Giữ cự ly xa, thả diều né đạn và rút lui khi máu thấp.',
    patch: {
      enemyType: 'Sniper',
      preset: 'RangedKite',
      tactic: 'HitAndRun',
      visionRange: 255,
      moveSpeed: 76,
      kiteMinDistance: 120,
      kiteMaxDistance: 220,
      rangedAttackCooldown: 1.75,
      projectileSpeed: 285,
      dodgeOnAttack: true,
      evadeCooldown: 2.0,
      retreatLowHpPercent: 28,
      callForHelpRadius: 90,
      counterOnHit: false,
      telegraphSeconds: 0.22,
    },
  },
  Caster: {
    label: 'Caster',
    description: 'Tung phép tầm xa, đứng sau Tank và hỗ trợ đồng đội.',
    patch: {
      enemyType: 'Caster',
      preset: 'RangedKite',
      tactic: 'ProtectAllies',
      visionRange: 235,
      moveSpeed: 68,
      kiteMinDistance: 110,
      kiteMaxDistance: 205,
      rangedAttackCooldown: 2.1,
      projectileSpeed: 245,
      dodgeOnAttack: false,
      evadeCooldown: 2.6,
      retreatLowHpPercent: 25,
      callForHelpRadius: 140,
      counterOnHit: false,
      telegraphSeconds: 0.34,
    },
  },
  Tank: {
    label: 'Tank',
    description: 'Thủ chắc gần vị trí gác, giơ khiên giảm sát thương và phản kích.',
    patch: {
      enemyType: 'Tank',
      preset: 'Chase',
      tactic: 'Guard',
      visionRange: 150,
      moveSpeed: 58,
      patrolRadius: 96,
      dodgeOnAttack: false,
      evadeCooldown: 3.0,
      retreatLowHpPercent: 0,
      callForHelpRadius: 150,
      counterOnHit: true,
      telegraphSeconds: 0.3,
    },
  },
  Support: {
    label: 'Support',
    description: 'Ưu tiên hồi máu cho quái bị thương xung quanh và gọi chi viện.',
    patch: {
      enemyType: 'Support',
      preset: 'RangedKite',
      tactic: 'ProtectAllies',
      visionRange: 220,
      moveSpeed: 74,
      kiteMinDistance: 125,
      kiteMaxDistance: 210,
      rangedAttackCooldown: 2.5,
      projectileSpeed: 220,
      dodgeOnAttack: true,
      evadeCooldown: 2.2,
      retreatLowHpPercent: 35,
      callForHelpRadius: 185,
      counterOnHit: false,
      telegraphSeconds: 0.2,
    },
  },
  Boss: {
    label: 'Boss',
    description: 'Trùm có phản xạ né đạn, gọi đệ, phản kích và hóa cuồng Phase 2.',
    patch: {
      enemyType: 'Boss',
      preset: 'BossPhase',
      tactic: 'Aggressive',
      visionRange: 260,
      moveSpeed: 88,
      chaseMethod: 'AStar',
      dodgeOnAttack: true,
      evadeCooldown: 2.8,
      retreatLowHpPercent: 0,
      callForHelpRadius: 240,
      counterOnHit: true,
      telegraphSeconds: 0.38,
    },
  },
};

export function applyEnemyTypeProfile(
  current: EnemyAiConfig,
  enemyType: EnemyTypeRole
): EnemyAiConfig {
  const prof = ENEMY_TYPE_PROFILES[enemyType];
  return {
    ...current,
    ...prof.patch,
    enemyType,
  };
}

export function resolveEnemyAiSettings(ai: EnemyAiConfig): Required<
  Pick<
    EnemyAiConfig,
    | 'enemyType'
    | 'tactic'
    | 'dodgeOnAttack'
    | 'evadeCooldown'
    | 'retreatLowHpPercent'
    | 'callForHelpRadius'
    | 'counterOnHit'
    | 'telegraphSeconds'
  >
> {
  const fallbackType: EnemyTypeRole =
    ai.enemyType ??
    (ai.preset === 'BossPhase'
      ? 'Boss'
      : ai.preset === 'RangedKite'
        ? 'Sniper'
        : 'Bruiser');
  const fallbackTactic: EnemyTacticStyle =
    ai.tactic ??
    (ENEMY_TYPE_PROFILES[fallbackType]?.patch.tactic ?? 'Aggressive');
  return {
    enemyType: fallbackType,
    tactic: fallbackTactic,
    dodgeOnAttack: ai.dodgeOnAttack ?? false,
    evadeCooldown: Math.max(0.6, ai.evadeCooldown ?? 2.4),
    retreatLowHpPercent: Math.max(0, Math.min(75, ai.retreatLowHpPercent ?? 0)),
    callForHelpRadius: Math.max(0, ai.callForHelpRadius ?? 120),
    counterOnHit: ai.counterOnHit ?? false,
    telegraphSeconds: Math.max(0, ai.telegraphSeconds ?? 0.25),
  };
}

export interface TacticalEnemyActor {
  instanceId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  enemyAi: EnemyAiConfig;
  aiTimer: number;
  aiCooldown: number;
  aiTargetPos?: { x: number; y: number } | null;
  aiPhase2Active?: boolean;
  evadeCooldownTimer: number;
  evadeBurstTimer: number;
  evadeVx: number;
  evadeVy: number;
  retreatBurstTimer: number;
  telegraphTimer: number;
  ambushTriggered: boolean;
  aggroAlertTimer: number;
  counterTimer: number;
  flankSign: number;
  isAttacking: boolean;
}

export interface TacticalThreat {
  instanceId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isAttacking: boolean;
  isAllyOrPlayer: boolean;
}

export interface TacticalIncomingProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface TacticalEnemyStepResult {
  vx: number;
  vy: number;
  facingX: -1 | 1;
  isGuarding: boolean;
  isTelegraphing: boolean;
  triggeredEvade: boolean;
  triggeredAmbush: boolean;
  triggeredRangedShot: boolean;
  triggeredMeleeStrike: boolean;
  triggeredCounterStrike: boolean;
  healAllyId: string | null;
  healAllyAmount: number;
  alertedAllyIds: string[];
  nextAiTimer: number;
  nextAiCooldown: number;
  nextAiTargetPos: { x: number; y: number } | null;
  nextEvadeCooldownTimer: number;
  nextEvadeBurstTimer: number;
  nextEvadeVx: number;
  nextEvadeVy: number;
  nextRetreatBurstTimer: number;
  nextTelegraphTimer: number;
  nextAmbushTriggered: boolean;
  nextCounterTimer: number;
  statusBanner?: string;
}

export function stepEnemyTacticalAi(params: {
  enemy: TacticalEnemyActor;
  primaryTarget: TacticalThreat;
  nearbyEnemies: TacticalEnemyActor[];
  incomingProjectiles: TacticalIncomingProjectile[];
  collisionGrid: boolean[][];
  mapWidth: number;
  mapHeight: number;
  tileSize: number;
  dt: number;
  randomFn?: () => number;
}): TacticalEnemyStepResult {
  const {
    enemy,
    primaryTarget,
    nearbyEnemies,
    incomingProjectiles,
    collisionGrid,
    mapWidth,
    mapHeight,
    tileSize,
    dt,
    randomFn = Math.random,
  } = params;

  const ai = enemy.enemyAi;
  const resolved = resolveEnemyAiSettings(ai);
  const ecx = enemy.x + enemy.width * 0.5;
  const ecy = enemy.y + enemy.height * 0.5;
  const tcx = primaryTarget.x + primaryTarget.width * 0.5;
  const tcy = primaryTarget.y + primaryTarget.height * 0.5;

  const dx = tcx - ecx;
  const dy = tcy - ecy;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  const facingX: -1 | 1 = dx >= 0 ? 1 : -1;

  let nextAiCooldown = Math.max(0, enemy.aiCooldown - dt);
  let nextAiTimer = Math.max(0, enemy.aiTimer - dt);
  let nextAiTargetPos = enemy.aiTargetPos ?? null;
  let nextEvadeCooldownTimer = Math.max(0, enemy.evadeCooldownTimer - dt);
  let nextEvadeBurstTimer = Math.max(0, enemy.evadeBurstTimer - dt);
  let nextEvadeVx = enemy.evadeVx;
  let nextEvadeVy = enemy.evadeVy;
  let nextRetreatBurstTimer = Math.max(0, enemy.retreatBurstTimer - dt);
  let nextTelegraphTimer = Math.max(0, enemy.telegraphTimer - dt);
  let nextAmbushTriggered = enemy.ambushTriggered;
  let nextCounterTimer = Math.max(0, enemy.counterTimer - dt);

  const speedMult = enemy.aiPhase2Active ? Math.max(1, ai.bossPhase2SpeedMultiplier || 1.4) : 1;
  let currentSpeed = (ai.moveSpeed || 75) * speedMult;

  const hpPercent = (Math.max(0, enemy.hp) / Math.max(1, enemy.maxHp)) * 100;
  const isLowHpRetreating =
    resolved.retreatLowHpPercent > 0 && hpPercent <= resolved.retreatLowHpPercent;

  const effectiveVision =
    enemy.aggroAlertTimer > 0 ? Math.max(ai.visionRange, 280) : ai.visionRange;
  const seesTarget = dist <= effectiveVision;

  let triggeredEvade = false;
  let triggeredAmbush = false;
  let triggeredRangedShot = false;
  let triggeredMeleeStrike = false;
  let triggeredCounterStrike = false;
  let healAllyId: string | null = null;
  let healAllyAmount = 0;
  const alertedAllyIds: string[] = [];
  let isGuarding = false;
  let statusBanner: string | undefined;

  // 1. Pack / Call for Help when engaged
  if (seesTarget && resolved.callForHelpRadius > 0) {
    for (const ally of nearbyEnemies) {
      if (ally.instanceId === enemy.instanceId) continue;
      const adx = ally.x - enemy.x;
      const ady = ally.y - enemy.y;
      if (Math.hypot(adx, ady) <= resolved.callForHelpRadius && ally.aggroAlertTimer <= 0.1) {
        alertedAllyIds.push(ally.instanceId);
      }
    }
  }

  // PackHunter speed synergy
  if (resolved.tactic === 'PackHunter' && seesTarget) {
    let packCount = 0;
    for (const ally of nearbyEnemies) {
      if (ally.instanceId === enemy.instanceId) continue;
      const allyDist = Math.hypot(ally.x - enemy.x, ally.y - enemy.y);
      if (allyDist <= Math.max(140, resolved.callForHelpRadius)) packCount++;
    }
    if (packCount > 0) {
      currentSpeed *= 1 + Math.min(0.35, packCount * 0.14);
    }
  }

  // 2. Smart Reaction: Dodge Incoming Attack or Projectile
  if (
    resolved.dodgeOnAttack &&
    nextEvadeCooldownTimer <= 0 &&
    nextEvadeBurstTimer <= 0 &&
    seesTarget
  ) {
    let threatDirX = 0;
    let threatDirY = 0;
    let shouldEvade = false;

    for (const proj of incomingProjectiles) {
      const pdx = ecx - proj.x;
      const pdy = ecy - proj.y;
      const pDist = Math.hypot(pdx, pdy);
      if (pDist < 96) {
        const pLen = Math.hypot(proj.vx, proj.vy) || 1;
        const dot = (pdx / Math.max(1, pDist)) * (proj.vx / pLen) +
          (pdy / Math.max(1, pDist)) * (proj.vy / pLen);
        if (dot > 0.45) {
          shouldEvade = true;
          threatDirX = proj.vx / pLen;
          threatDirY = proj.vy / pLen;
          break;
        }
      }
    }

    if (!shouldEvade && primaryTarget.isAttacking && dist <= 84) {
      shouldEvade = true;
      threatDirX = nx;
      threatDirY = ny;
    }

    if (shouldEvade) {
      const perpSign = enemy.flankSign >= 0 ? 1 : -1;
      const evadeDx = -threatDirY * perpSign - threatDirX * 0.45;
      const evadeDy = threatDirX * perpSign - threatDirY * 0.45;
      const eLen = Math.hypot(evadeDx, evadeDy) || 1;
      const evadeSpeed = Math.max(150, currentSpeed * 2.15);
      nextEvadeVx = (evadeDx / eLen) * evadeSpeed;
      nextEvadeVy = (evadeDy / eLen) * evadeSpeed;
      nextEvadeBurstTimer = 0.24;
      nextEvadeCooldownTimer = resolved.evadeCooldown;
      triggeredEvade = true;
      statusBanner = 'Né đòn!';
    }
  }

  // Continue active evade dash
  if (nextEvadeBurstTimer > 0) {
    return {
      vx: nextEvadeVx,
      vy: nextEvadeVy,
      facingX,
      isGuarding: false,
      isTelegraphing: false,
      triggeredEvade,
      triggeredAmbush,
      triggeredRangedShot: false,
      triggeredMeleeStrike: false,
      triggeredCounterStrike: false,
      healAllyId: null,
      healAllyAmount: 0,
      alertedAllyIds,
      nextAiTimer,
      nextAiCooldown,
      nextAiTargetPos,
      nextEvadeCooldownTimer,
      nextEvadeBurstTimer,
      nextEvadeVx,
      nextEvadeVy,
      nextRetreatBurstTimer,
      nextTelegraphTimer,
      nextAmbushTriggered,
      nextCounterTimer,
      statusBanner,
    };
  }

  // 3. Support / ProtectAllies healing reaction
  if (
    (resolved.enemyType === 'Support' || resolved.tactic === 'ProtectAllies') &&
    nextAiCooldown <= 0
  ) {
    let injuredAlly: TacticalEnemyActor | null = null;
    let lowestRatio = 0.78;
    for (const ally of nearbyEnemies) {
      if (ally.instanceId === enemy.instanceId) continue;
      const d = Math.hypot(ally.x - enemy.x, ally.y - enemy.y);
      if (d > 220) continue;
      const ratio = ally.hp / Math.max(1, ally.maxHp);
      if (ratio < lowestRatio) {
        lowestRatio = ratio;
        injuredAlly = ally;
      }
    }
    if (injuredAlly) {
      healAllyId = injuredAlly.instanceId;
      healAllyAmount = Math.max(12, Math.round(injuredAlly.maxHp * 0.18));
      nextAiCooldown = Math.max(1.8, ai.rangedAttackCooldown || 2.2);
      statusBanner = `Hồi máu ${healAllyAmount}`;
    }
  }

  // 4. Counter-hit trigger
  if (resolved.counterOnHit && nextCounterTimer > 0 && dist <= Math.max(58, (ai.meleeRangePx ?? 48) * 1.25)) {
    triggeredCounterStrike = true;
    nextCounterTimer = 0;
    nextAiCooldown = Math.max(0.45, ai.meleeCooldown ?? 1.2);
    statusBanner = 'Phản kích!';
  }

  // 5. Combat Steering
  let vx = enemy.vx * 0.78;
  let vy = enemy.vy * 0.78;

  if (isLowHpRetreating && seesTarget) {
    // Low-HP Retreat: move away from threat toward nearest Tank/Support ally if present
    let retreatDx = -nx;
    let retreatDy = -ny;
    const protector = nearbyEnemies.find(
      (a) =>
        a.instanceId !== enemy.instanceId &&
        (a.enemyAi.enemyType === 'Tank' || a.enemyAi.enemyType === 'Support')
    );
    if (protector) {
      const pdx = protector.x - enemy.x;
      const pdy = protector.y - enemy.y;
      const pLen = Math.hypot(pdx, pdy) || 1;
      retreatDx = retreatDx * 0.65 + (pdx / pLen) * 0.35;
      retreatDy = retreatDy * 0.65 + (pdy / pLen) * 0.35;
    }
    const rLen = Math.hypot(retreatDx, retreatDy) || 1;
    vx = (retreatDx / rLen) * currentSpeed * 1.05;
    vy = (retreatDy / rLen) * currentSpeed * 1.05;
    if (ai.preset === 'RangedKite' && nextAiCooldown <= 0 && !healAllyId) {
      nextAiCooldown = Math.max(0.6, ai.rangedAttackCooldown || 2.0);
      triggeredRangedShot = true;
    }
  } else if (resolved.tactic === 'Ambush' && !nextAmbushTriggered) {
    const ambushTriggerRadius = Math.max(64, effectiveVision * 0.62);
    if (dist <= ambushTriggerRadius) {
      nextAmbushTriggered = true;
      triggeredAmbush = true;
      nextTelegraphTimer = Math.min(0.18, resolved.telegraphSeconds);
      vx = nx * currentSpeed * 1.65;
      vy = ny * currentSpeed * 1.65;
      statusBanner = 'Phục kích!';
    } else {
      vx = 0;
      vy = 0;
    }
  } else if (ai.preset === 'Patrol' && !seesTarget) {
    if (nextAiTimer <= 0) {
      const ang = randomFn() * Math.PI * 2;
      const r = randomFn() * (ai.patrolRadius || 96);
      nextAiTargetPos = {
        x: Math.max(32, Math.min(mapWidth * tileSize - 32, enemy.spawnX + Math.cos(ang) * r)),
        y: Math.max(32, Math.min(mapHeight * tileSize - 32, enemy.spawnY + Math.sin(ang) * r)),
      };
      nextAiTimer = (ai.patrolWaitSeconds || 1.2) + randomFn() * 0.8;
    }
    if (nextAiTargetPos) {
      const tdx = nextAiTargetPos.x - enemy.x;
      const tdy = nextAiTargetPos.y - enemy.y;
      const tdist = Math.hypot(tdx, tdy);
      if (tdist > 8) {
        vx = (tdx / tdist) * currentSpeed * 0.8;
        vy = (tdy / tdist) * currentSpeed * 0.8;
      } else {
        vx = 0;
        vy = 0;
      }
    }
  } else if (ai.preset === 'RangedKite') {
    if (seesTarget) {
      if (nextRetreatBurstTimer > 0 || dist < ai.kiteMinDistance) {
        vx = -nx * currentSpeed;
        vy = -ny * currentSpeed;
      } else if (dist > ai.kiteMaxDistance) {
        vx = nx * currentSpeed;
        vy = ny * currentSpeed;
      } else {
        // Strafe orthogonally
        const strafeSign = resolved.tactic === 'Flank' ? enemy.flankSign : 1;
        vx = -ny * strafeSign * currentSpeed * 0.55;
        vy = nx * strafeSign * currentSpeed * 0.55;
      }

      if (nextAiCooldown <= 0 && !healAllyId) {
        if (resolved.telegraphSeconds > 0 && nextTelegraphTimer <= 0 && enemy.telegraphTimer <= 0) {
          nextTelegraphTimer = Math.min(0.28, resolved.telegraphSeconds);
        } else if (nextTelegraphTimer <= 0) {
          nextAiCooldown = Math.max(0.5, ai.rangedAttackCooldown || 2.0);
          triggeredRangedShot = true;
          if (resolved.tactic === 'HitAndRun') {
            nextRetreatBurstTimer = 0.75;
          }
        }
      }
    }
  } else if (seesTarget) {
    const meleeRange = Math.max(18, ai.meleeRangePx ?? 44);
    const spawnDist = Math.hypot(enemy.x - enemy.spawnX, enemy.y - enemy.spawnY);
    const guardMaxTether = Math.max(90, (ai.patrolRadius || 96) * 1.45);

    if (resolved.tactic === 'Guard') {
      if (dist <= effectiveVision * 0.65 && primaryTarget.isAttacking) {
        isGuarding = true;
        vx = 0;
        vy = 0;
      } else if (spawnDist > guardMaxTether) {
        const sdx = enemy.spawnX - enemy.x;
        const sdy = enemy.spawnY - enemy.y;
        const sLen = Math.hypot(sdx, sdy) || 1;
        vx = (sdx / sLen) * currentSpeed * 0.9;
        vy = (sdy / sLen) * currentSpeed * 0.9;
      } else if (dist > meleeRange * 0.75) {
        isGuarding = dist <= meleeRange * 1.8 && !enemy.isAttacking;
        vx = nx * currentSpeed * (isGuarding ? 0.65 : 0.95);
        vy = ny * currentSpeed * (isGuarding ? 0.65 : 0.95);
      } else {
        vx = 0;
        vy = 0;
      }
    } else if (resolved.tactic === 'HitAndRun' && nextRetreatBurstTimer > 0) {
      vx = -nx * currentSpeed * 1.15;
      vy = -ny * currentSpeed * 1.15;
    } else if (resolved.tactic === 'Flank' && dist > 48 && dist < effectiveVision) {
      const fSign = enemy.flankSign >= 0 ? 1 : -1;
      const flankX = nx * 0.65 + -ny * fSign * 0.76;
      const flankY = ny * 0.65 + nx * fSign * 0.76;
      const fLen = Math.hypot(flankX, flankY) || 1;
      vx = (flankX / fLen) * currentSpeed * 1.08;
      vy = (flankY / fLen) * currentSpeed * 1.08;
    } else if (dist > 14) {
      if (ai.chaseMethod === 'AStar') {
        const path = findAStarPath(
          collisionGrid,
          mapWidth,
          mapHeight,
          tileSize,
          ecx,
          ecy,
          tcx,
          tcy
        );
        if (path.length > 0) {
          const wp = path[0];
          const wdx = wp.x - ecx;
          const wdy = wp.y - ecy;
          const wdist = Math.hypot(wdx, wdy) || 1;
          vx = (wdx / wdist) * currentSpeed;
          vy = (wdy / wdist) * currentSpeed;
        } else {
          vx = nx * currentSpeed;
          vy = ny * currentSpeed;
        }
      } else {
        vx = nx * currentSpeed;
        vy = ny * currentSpeed;
      }
    }

    if (dist <= meleeRange && nextAiCooldown <= 0 && !enemy.isAttacking) {
      if (resolved.telegraphSeconds > 0 && nextTelegraphTimer <= 0 && enemy.telegraphTimer <= 0) {
        nextTelegraphTimer = resolved.telegraphSeconds;
      } else if (nextTelegraphTimer <= 0) {
        nextAiCooldown = Math.max(0.35, ai.meleeCooldown ?? 1.4);
        triggeredMeleeStrike = true;
        if (resolved.tactic === 'HitAndRun') {
          nextRetreatBurstTimer = 0.85;
        }
      }
    }
  } else if (resolved.tactic === 'Guard') {
    const sdx = enemy.spawnX - enemy.x;
    const sdy = enemy.spawnY - enemy.y;
    const sdist = Math.hypot(sdx, sdy);
    if (sdist > 10) {
      vx = (sdx / sdist) * currentSpeed * 0.75;
      vy = (sdy / sdist) * currentSpeed * 0.75;
    } else {
      vx = 0;
      vy = 0;
    }
  }

  // Slight telegraph slow-down so player can read the windup
  if (nextTelegraphTimer > 0) {
    vx *= 0.25;
    vy *= 0.25;
  }

  return {
    vx,
    vy,
    facingX,
    isGuarding,
    isTelegraphing: nextTelegraphTimer > 0,
    triggeredEvade,
    triggeredAmbush,
    triggeredRangedShot,
    triggeredMeleeStrike,
    triggeredCounterStrike,
    healAllyId,
    healAllyAmount,
    alertedAllyIds,
    nextAiTimer,
    nextAiCooldown,
    nextAiTargetPos,
    nextEvadeCooldownTimer,
    nextEvadeBurstTimer,
    nextEvadeVx,
    nextEvadeVy,
    nextRetreatBurstTimer,
    nextTelegraphTimer,
    nextAmbushTriggered,
    nextCounterTimer,
    statusBanner,
  };
}

// =========================================================================
// Party Member & Pet Combat AI by Class
// =========================================================================

export interface CompanionClassProfile {
  label: string;
  isPet: boolean;
  defaultTactic: CompanionAiTactic;
  preferredRange: number;
  healThresholdPercent: number;
  skillCooldown: number;
  badgeColor: string;
}

export const COMPANION_CLASS_OPTIONS: { value: CombatAiClass; label: string }[] = [
  { value: 'Warrior', label: 'Warrior (Chiến binh cận chiến)' },
  { value: 'Guardian', label: 'Guardian (Hiệp sĩ khiên bảo kê)' },
  { value: 'Ranger', label: 'Ranger (Cung thủ bắn tỉa)' },
  { value: 'Mage', label: 'Mage (Pháp sư phép tầm xa)' },
  { value: 'Healer', label: 'Healer (Mục sư hồi máu & hỗ trợ)' },
  { value: 'Assassin', label: 'Assassin (Sát thủ đánh sườn bạo kích)' },
  { value: 'PetStriker', label: 'Pet Striker (Thú cưng lao cắn)' },
  { value: 'PetSupport', label: 'Pet Support (Thú cưng hồi phục)' },
  { value: 'PetTank', label: 'Pet Tank (Thú cưng hộ vệ)' },
  { value: 'PetMage', label: 'Pet Mage (Thú cưng bắn tia phép)' },
];

export const PET_CLASS_OPTIONS: {
  value: PetCompanionConfig['combatClass'];
  label: string;
}[] = [
  { value: 'PetStriker', label: 'Pet Striker (Lao vào cắn mục tiêu)' },
  { value: 'PetSupport', label: 'Pet Support (Hồi HP / hộ trợ)' },
  { value: 'PetTank', label: 'Pet Tank (Che chắn & đẩy lùi)' },
  { value: 'PetMage', label: 'Pet Mage (Bắn tia ma thuật)' },
];

export const COMPANION_TACTIC_OPTIONS: { value: CompanionAiTactic; label: string }[] = [
  { value: 'FollowAndAssist', label: 'Follow & Assist (Theo sát & hỗ trợ)' },
  { value: 'Aggressive', label: 'Aggressive (Chủ động săn quái)' },
  { value: 'Defensive', label: 'Defensive (Giữ đội hình gần thủ lĩnh)' },
  { value: 'ProtectLeader', label: 'Protect Leader (Chắn trước thủ lĩnh)' },
  { value: 'SupportOnly', label: 'Support Only (Chỉ hồi máu & né giao tranh)' },
];

export const COMPANION_CLASS_PROFILES: Record<CombatAiClass, CompanionClassProfile> = {
  Warrior: {
    label: 'Warrior',
    isPet: false,
    defaultTactic: 'Aggressive',
    preferredRange: 42,
    healThresholdPercent: 45,
    skillCooldown: 1.1,
    badgeColor: '#f97316',
  },
  Guardian: {
    label: 'Guardian',
    isPet: false,
    defaultTactic: 'ProtectLeader',
    preferredRange: 44,
    healThresholdPercent: 50,
    skillCooldown: 1.35,
    badgeColor: '#38bdf8',
  },
  Ranger: {
    label: 'Ranger',
    isPet: false,
    defaultTactic: 'FollowAndAssist',
    preferredRange: 165,
    healThresholdPercent: 45,
    skillCooldown: 1.25,
    badgeColor: '#22c55e',
  },
  Mage: {
    label: 'Mage',
    isPet: false,
    defaultTactic: 'FollowAndAssist',
    preferredRange: 175,
    healThresholdPercent: 55,
    skillCooldown: 1.55,
    badgeColor: '#a855f7',
  },
  Healer: {
    label: 'Healer',
    isPet: false,
    defaultTactic: 'SupportOnly',
    preferredRange: 145,
    healThresholdPercent: 72,
    skillCooldown: 1.85,
    badgeColor: '#10b981',
  },
  Assassin: {
    label: 'Assassin',
    isPet: false,
    defaultTactic: 'Aggressive',
    preferredRange: 38,
    healThresholdPercent: 40,
    skillCooldown: 0.9,
    badgeColor: '#f43f5e',
  },
  PetStriker: {
    label: 'Pet Striker',
    isPet: true,
    defaultTactic: 'FollowAndAssist',
    preferredRange: 36,
    healThresholdPercent: 50,
    skillCooldown: 1.15,
    badgeColor: '#fb923c',
  },
  PetSupport: {
    label: 'Pet Support',
    isPet: true,
    defaultTactic: 'SupportOnly',
    preferredRange: 115,
    healThresholdPercent: 75,
    skillCooldown: 2.1,
    badgeColor: '#34d399',
  },
  PetTank: {
    label: 'Pet Tank',
    isPet: true,
    defaultTactic: 'ProtectLeader',
    preferredRange: 40,
    healThresholdPercent: 50,
    skillCooldown: 1.4,
    badgeColor: '#60a5fa',
  },
  PetMage: {
    label: 'Pet Mage',
    isPet: true,
    defaultTactic: 'FollowAndAssist',
    preferredRange: 140,
    healThresholdPercent: 50,
    skillCooldown: 1.45,
    badgeColor: '#c084fc',
  },
};

export function resolveCompanionClassFromCharacter(ch: GameCharacterConfig): CombatAiClass {
  if (ch.combatClass && COMPANION_CLASS_PROFILES[ch.combatClass]) {
    return ch.combatClass;
  }
  const tc = (ch.titleClass || '').toLowerCase();
  if (tc.includes('heal') || tc.includes('cleric') || tc.includes('priest')) return 'Healer';
  if (tc.includes('mage') || tc.includes('scholar') || tc.includes('wizard') || tc.includes('arcane')) return 'Mage';
  if (tc.includes('rang') || tc.includes('arch') || tc.includes('sniper')) return 'Ranger';
  if (tc.includes('assass') || tc.includes('rogue') || tc.includes('ninja')) return 'Assassin';
  if (tc.includes('guard') || tc.includes('tank') || tc.includes('paladin')) return 'Guardian';
  return 'Warrior';
}

export interface CompanionRuntimeActor {
  instanceId: string;
  name: string;
  isPet: boolean;
  combatClass: CombatAiClass;
  tactic: CompanionAiTactic;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  atk: number;
  mat: number;
  spd: number;
  preferredRange: number;
  healThresholdPercent: number;
  skillCooldown: number;
  cooldownTimer: number;
  slotIndex: number;
}

export interface CompanionEnemyTarget {
  instanceId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
}

export interface CompanionAllySnapshot {
  id: string;
  kind: 'player' | 'ally';
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

export interface CompanionAiStepResult {
  vx: number;
  vy: number;
  facingX: -1 | 1;
  isGuarding: boolean;
  nextCooldownTimer: number;
  meleeStrike?: {
    targetId: string;
    damage: number;
    knockbackX: number;
    knockbackY: number;
    isCrit: boolean;
    label: string;
  };
  fireProjectile?: {
    vx: number;
    vy: number;
    damage: number;
    color: string;
    radius: number;
    label: string;
  };
  healAction?: {
    targetKind: 'player' | 'ally';
    targetId: string;
    amount: number;
    label: string;
  };
}

export function stepCompanionClassAi(params: {
  companion: CompanionRuntimeActor;
  leader: { x: number; y: number; width: number; height: number; hp: number; maxHp: number; facingX: number };
  allies: CompanionAllySnapshot[];
  enemies: CompanionEnemyTarget[];
  followDistance: number;
  dt: number;
}): CompanionAiStepResult {
  const { companion, leader, allies, enemies, followDistance, dt } = params;
  const profile = COMPANION_CLASS_PROFILES[companion.combatClass] ?? COMPANION_CLASS_PROFILES.Warrior;
  const tactic = companion.tactic ?? profile.defaultTactic;
  const moveSpeed = Math.max(75, 95 + companion.spd * 2.4);
  let nextCooldown = Math.max(0, companion.cooldownTimer - dt);

  const cx = companion.x + companion.width * 0.5;
  const cy = companion.y + companion.height * 0.5;
  const lx = leader.x + leader.width * 0.5;
  const ly = leader.y + leader.height * 0.5;

  // Formation slot near leader
  const angleOffset = ((companion.slotIndex + 1) * Math.PI * 0.55) + (leader.facingX < 0 ? 0.35 : Math.PI - 0.35);
  const fDist = Math.max(36, followDistance) * (companion.isPet ? 0.72 : 1.0);
  const formX = lx + Math.cos(angleOffset) * fDist;
  const formY = ly + Math.sin(angleOffset) * fDist;

  // 1. Healer / PetSupport checks injured leader or allies first
  const isHealerClass =
    companion.combatClass === 'Healer' || companion.combatClass === 'PetSupport';
  if (isHealerClass && nextCooldown <= 0) {
    let lowestTarget: CompanionAllySnapshot | null = null;
    let lowestPct = Math.max(15, Math.min(95, companion.healThresholdPercent));
    for (const a of allies) {
      if (a.maxHp <= 0 || a.hp <= 0) continue;
      const pct = (a.hp / a.maxHp) * 100;
      if (pct < lowestPct) {
        lowestPct = pct;
        lowestTarget = a;
      }
    }
    if (lowestTarget) {
      const healAmt = Math.max(12, Math.round(companion.mat * 1.1 + companion.atk * 0.4 + 14));
      nextCooldown = Math.max(0.8, companion.skillCooldown || profile.skillCooldown);
      const tdx = lowestTarget.x - cx;
      const tdy = lowestTarget.y - cy;
      const tdist = Math.hypot(tdx, tdy) || 1;
      return {
        vx: tdist > 96 ? (tdx / tdist) * moveSpeed : 0,
        vy: tdist > 96 ? (tdy / tdist) * moveSpeed : 0,
        facingX: tdx >= 0 ? 1 : -1,
        isGuarding: false,
        nextCooldownTimer: nextCooldown,
        healAction: {
          targetKind: lowestTarget.kind,
          targetId: lowestTarget.id,
          amount: healAmt,
          label: `${companion.name} hồi ${healAmt} HP cho ${lowestTarget.name}`,
        },
      };
    }
  }

  // 2. Select target enemy according to Tactic
  const engageRadius =
    tactic === 'Aggressive'
      ? 340
      : tactic === 'Defensive'
        ? 145
        : tactic === 'SupportOnly'
          ? 200
          : 245;

  let chosenEnemy: CompanionEnemyTarget | null = null;
  let bestScore = Infinity;
  for (const en of enemies) {
    if (en.hp <= 0) continue;
    const ex = en.x + en.width * 0.5;
    const ey = en.y + en.height * 0.5;
    const distToLeader = Math.hypot(ex - lx, ey - ly);
    const distToSelf = Math.hypot(ex - cx, ey - cy);
    if (distToLeader > engageRadius && distToSelf > engageRadius * 0.8) continue;

    const score =
      tactic === 'ProtectLeader'
        ? distToLeader * 0.85 + distToSelf * 0.15
        : distToSelf;
    if (score < bestScore) {
      bestScore = score;
      chosenEnemy = en;
    }
  }

  // If SupportOnly and no heal needed, stay in formation and optionally kite/shoot light bolt
  if (!chosenEnemy || (tactic === 'SupportOnly' && !isHealerClass)) {
    const fdx = formX - cx;
    const fdy = formY - cy;
    const fdist = Math.hypot(fdx, fdy);
    if (fdist > 14) {
      return {
        vx: (fdx / fdist) * moveSpeed * (fdist > 140 ? 1.2 : 0.95),
        vy: (fdy / fdist) * moveSpeed * (fdist > 140 ? 1.2 : 0.95),
        facingX: fdx >= 0 ? 1 : -1,
        isGuarding: false,
        nextCooldownTimer: nextCooldown,
      };
    }
    return {
      vx: 0,
      vy: 0,
      facingX: leader.facingX >= 0 ? 1 : -1,
      isGuarding: false,
      nextCooldownTimer: nextCooldown,
    };
  }

  const ex = chosenEnemy.x + chosenEnemy.width * 0.5;
  const ey = chosenEnemy.y + chosenEnemy.height * 0.5;
  const edx = ex - cx;
  const edy = ey - cy;
  const edist = Math.hypot(edx, edy) || 1;
  const enx = edx / edist;
  const eny = edy / edist;
  const facingX: -1 | 1 = edx >= 0 ? 1 : -1;

  const isRangedClass =
    companion.combatClass === 'Ranger' ||
    companion.combatClass === 'Mage' ||
    companion.combatClass === 'Healer' ||
    companion.combatClass === 'PetMage' ||
    companion.combatClass === 'PetSupport';
  const isTankClass =
    companion.combatClass === 'Guardian' || companion.combatClass === 'PetTank';
  const isAssassinClass = companion.combatClass === 'Assassin';

  // If SupportOnly Healer, stay near leader and fire light orb only if enemy gets close
  if (tactic === 'SupportOnly') {
    if (edist < 95) {
      return {
        vx: -enx * moveSpeed * 0.9,
        vy: -eny * moveSpeed * 0.9,
        facingX,
        isGuarding: false,
        nextCooldownTimer: nextCooldown,
      };
    }
    const fdx = formX - cx;
    const fdy = formY - cy;
    const fdist = Math.hypot(fdx, fdy);
    let fireProjectile: CompanionAiStepResult['fireProjectile'];
    if (edist <= 210 && nextCooldown <= 0) {
      nextCooldown = Math.max(0.8, companion.skillCooldown || profile.skillCooldown);
      fireProjectile = {
        vx: enx * 290,
        vy: eny * 290,
        damage: Math.max(8, Math.round(companion.mat * 0.95)),
        color: profile.badgeColor,
        radius: 6,
        label: `${companion.name} (Light Orb)`,
      };
    }
    return {
      vx: fdist > 18 ? (fdx / Math.max(1, fdist)) * moveSpeed * 0.85 : 0,
      vy: fdist > 18 ? (fdy / Math.max(1, fdist)) * moveSpeed * 0.85 : 0,
      facingX,
      isGuarding: false,
      nextCooldownTimer: nextCooldown,
      fireProjectile,
    };
  }

  if (isRangedClass) {
    const pref = Math.max(95, companion.preferredRange || profile.preferredRange);
    let vx = 0;
    let vy = 0;
    if (edist < pref * 0.65) {
      vx = -enx * moveSpeed;
      vy = -eny * moveSpeed;
    } else if (edist > pref * 1.15) {
      vx = enx * moveSpeed;
      vy = eny * moveSpeed;
    } else {
      // Orbit/strafe slightly while maintaining sight
      const sign = companion.slotIndex % 2 === 0 ? 1 : -1;
      vx = -eny * sign * moveSpeed * 0.45;
      vy = enx * sign * moveSpeed * 0.45;
    }

    let fireProjectile: CompanionAiStepResult['fireProjectile'];
    if (edist <= pref * 1.45 && nextCooldown <= 0) {
      nextCooldown = Math.max(0.5, companion.skillCooldown || profile.skillCooldown);
      const isMagic = companion.combatClass === 'Mage' || companion.combatClass === 'PetMage' || companion.combatClass === 'Healer';
      const pSpeed = companion.combatClass === 'Ranger' ? 370 : 300;
      const dmg = isMagic
        ? Math.max(10, Math.round(companion.mat * 1.35))
        : Math.max(10, Math.round(companion.atk * 1.2 + companion.spd * 0.35));
      fireProjectile = {
        vx: enx * pSpeed,
        vy: eny * pSpeed,
        damage: dmg,
        color: profile.badgeColor,
        radius: isMagic ? 7 : 5,
        label: `${companion.name} (${companion.combatClass})`,
      };
    }

    return {
      vx,
      vy,
      facingX,
      isGuarding: false,
      nextCooldownTimer: nextCooldown,
      fireProjectile,
    };
  }

  // Melee classes: Warrior, Guardian, Assassin, PetStriker, PetTank
  const meleeRange = Math.max(32, companion.preferredRange || profile.preferredRange);
  let targetX = ex;
  let targetY = ey;
  if (isAssassinClass && edist > meleeRange) {
    // Flank around the back/side of enemy
    const flankDir = companion.slotIndex % 2 === 0 ? 1 : -1;
    targetX = ex - enx * 18 + -eny * flankDir * 24;
    targetY = ey - eny * 18 + enx * flankDir * 24;
  } else if (isTankClass && tactic === 'ProtectLeader') {
    // Stand between leader and enemy
    const midX = lx + (ex - lx) * 0.55;
    const midY = ly + (ey - ly) * 0.55;
    if (Math.hypot(ex - lx, ey - ly) > meleeRange * 2.2) {
      targetX = midX;
      targetY = midY;
    }
  }

  const tdx = targetX - cx;
  const tdy = targetY - cy;
  const tdist = Math.hypot(tdx, tdy) || 1;
  const moveMult = isAssassinClass ? 1.25 : companion.isPet ? 1.15 : 1.0;
  const vx = tdist > meleeRange * 0.65 ? (tdx / tdist) * moveSpeed * moveMult : 0;
  const vy = tdist > meleeRange * 0.65 ? (tdy / tdist) * moveSpeed * moveMult : 0;

  let meleeStrike: CompanionAiStepResult['meleeStrike'];
  if (edist <= meleeRange + 10 && nextCooldown <= 0) {
    nextCooldown = Math.max(0.45, companion.skillCooldown || profile.skillCooldown);
    const isCrit = isAssassinClass;
    const mult = isCrit ? 1.55 : isTankClass ? 1.0 : 1.2;
    const dmg = Math.max(8, Math.round((companion.atk + companion.spd * 0.2) * mult));
    const kb = isTankClass ? 210 : 130;
    meleeStrike = {
      targetId: chosenEnemy.instanceId,
      damage: dmg,
      knockbackX: enx * kb,
      knockbackY: eny * kb,
      isCrit,
      label: `${companion.name} (${companion.combatClass})`,
    };
  }

  return {
    vx,
    vy,
    facingX,
    isGuarding: isTankClass && edist < meleeRange * 2.1,
    nextCooldownTimer: nextCooldown,
    meleeStrike,
  };
}
