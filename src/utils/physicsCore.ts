import {
  BehaviorStateMachine,
  FsmStateNode,
  FsmTransition,
  GameplayGenreKitId,
  GameplayPhysicsMode,
  MapCameraConfig,
  MapData,
  PhysicsBodyConfig,
} from '../types/engine';

export interface GenrePluginKitDefinition {
  kitId: Exclude<GameplayGenreKitId, 'Custom'>;
  pluginId: string;
  name: string;
  inspiration: string;
  physicsMode: GameplayPhysicsMode;
  summary: string;
  mechanics: string[];
  mapPhysics: {
    mode: GameplayPhysicsMode;
    gravityX: number;
    gravityY: number;
    airDrag: number;
    zLaneThickness: number;
    floorY: number;
    enablePushboxes: boolean;
  };
  playerBodyPreset: Partial<PhysicsBodyConfig>;
  cameraPreset: Partial<MapCameraConfig>;
  controlsHint: string;
  parityStatus: 'Core Parity' | 'Partial Parity';
  webCapabilities: string;
  nativeCapabilities: string;
  knownGaps: string;
}

export const GENRE_PLUGIN_KITS: GenrePluginKitDefinition[] = [
  {
    kitId: 'ActionRPG_Zelda',
    pluginId: 'plugin_kit_arpg_zelda',
    name: 'Action RPG Kit',
    inspiration: 'Zelda / Alundra / Hyper Light',
    physicsMode: 'TopDown2D',
    summary:
      'Di chuyển 8 hướng, Y-Sort theo độ sâu chân, lộn né/dash i-frames, tương tác vật thể và đòn chém cận chiến.',
    mechanics: [
      'Di chuyển 8 hướng trên mặt phẳng XY + Y-Sort',
      'Melee Combo & Dash / Shield Guard',
      'Tương tác NPC/Rương/Cổng & Quái AI Chase/Patrol',
    ],
    mapPhysics: {
      mode: 'TopDown2D',
      gravityX: 0,
      gravityY: 0,
      airDrag: 0.92,
      zLaneThickness: 28,
      floorY: 0,
      enablePushboxes: false,
    },
    playerBodyPreset: {
      gravityScale: 0,
      jumpSpeed: 0,
      coyoteTime: 0,
      jumpBuffer: 0,
      maxAirJumps: 0,
      zLaneThickness: 28,
      groundShadow: false,
      pushboxWidth: 24,
      pushboxHeight: 24,
      pushable: false,
      allowFlipFacing: true,
      canGuardBack: false,
    },
    cameraPreset: {
      followTarget: 'player',
      deadzoneEnabled: true,
      deadzoneWidth: 80,
      deadzoneHeight: 60,
      smoothingEnabled: true,
      smoothingSpeed: 8,
    },
    controlsHint: 'WASD/Arrows: Di chuyển • J/F: Đánh • Shift: Dash • E: Tương tác',
    parityStatus: 'Core Parity',
    webCapabilities: '8-way movement, Y-Sort, dodge dash, melee combo & Visual FSM',
    nativeCapabilities: '8-way movement, Y-Sort, melee combo, enemy AI & C# plugins',
    knownGaps: 'Visual FSM stepping & ShieldBlock/SpinSlash kit labels apply to Web/Editor; Native runs Behavior pages & Combo Director.',
  },
  {
    kitId: 'Platformer_Castlevania',
    pluginId: 'plugin_kit_platformer_castlevania',
    name: 'Action Platformer Kit',
    inspiration: 'Castlevania / Mega Man / Hollow Knight',
    physicsMode: 'SidePlatformer2D',
    summary:
      'Trọng lực màn hình ngang, Coyote Time, Jump Buffer, Double Jump, lùi bật khi trúng đòn và nhảy đâm trên không.',
    mechanics: [
      'Trọng lực Side-View + Ground Tile Snap',
      'Coyote Time (0.12s) & Jump Buffer (0.12s) + Double Jump',
      'Đòn đánh trên không / dưới đất & Pushback sát thương',
    ],
    mapPhysics: {
      mode: 'SidePlatformer2D',
      gravityX: 0,
      gravityY: 1180,
      airDrag: 0.98,
      zLaneThickness: 32,
      floorY: 0,
      enablePushboxes: false,
    },
    playerBodyPreset: {
      gravityScale: 1,
      jumpSpeed: 470,
      coyoteTime: 0.12,
      jumpBuffer: 0.12,
      maxAirJumps: 1,
      oneWayDropThrough: true,
      groundShadow: false,
      pushboxWidth: 22,
      pushboxHeight: 28,
      pushable: false,
      allowFlipFacing: true,
      canGuardBack: false,
    },
    cameraPreset: {
      followTarget: 'player',
      deadzoneEnabled: true,
      deadzoneWidth: 96,
      deadzoneHeight: 110,
      smoothingEnabled: true,
      smoothingSpeed: 10,
      lookAheadX: 40,
      lookAheadY: 0,
    },
    controlsHint: 'A/D: Chạy • W/Space/K: Nhảy / Double Jump • J/F: Quất roi / Chém',
    parityStatus: 'Core Parity',
    webCapabilities: 'SidePlatformer2D gravity, coyote time, jump buffer, double jump & Visual FSM',
    nativeCapabilities: 'SidePlatformer2D gravity, coyote time, jump buffer, double jump & hitstun',
    knownGaps: 'Visual FSM stepping & GrantDoubleJump/SetCheckpoint preset labels are Editor/Web; Native reads Map Physics & Body Override.',
  },
  {
    kitId: 'RunAndGun_Contra',
    pluginId: 'plugin_kit_rungun_contra',
    name: 'Run & Gun Kit',
    inspiration: 'Contra / Metal Slug',
    physicsMode: 'SidePlatformer2D',
    summary:
      'Đi cảnh bắn súng màn hình ngang, ngắm bắn 8 hướng theo phím giữ, đạn liên thanh tốc độ cao và nhảy né đạn.',
    mechanics: [
      'Side Platformer + Nhảy né & Bắn liên thanh',
      'Ngắm bắn 8 hướng (Ngang, Chéo lên, Chéo xuống, Bắn thẳng lên)',
      'Đạn tốc độ cao xuyên không & Hit Spark tức thì',
    ],
    mapPhysics: {
      mode: 'SidePlatformer2D',
      gravityX: 0,
      gravityY: 1120,
      airDrag: 0.98,
      zLaneThickness: 32,
      floorY: 0,
      enablePushboxes: false,
    },
    playerBodyPreset: {
      gravityScale: 1,
      jumpSpeed: 485,
      coyoteTime: 0.1,
      jumpBuffer: 0.12,
      maxAirJumps: 0,
      oneWayDropThrough: true,
      groundShadow: false,
      pushboxWidth: 22,
      pushboxHeight: 28,
      pushable: false,
      allowFlipFacing: true,
      canGuardBack: false,
    },
    cameraPreset: {
      followTarget: 'player',
      deadzoneEnabled: true,
      deadzoneWidth: 70,
      deadzoneHeight: 90,
      smoothingEnabled: true,
      smoothingSpeed: 11,
      lookAheadX: 72,
      lookAheadY: 0,
    },
    controlsHint: 'A/D: Chạy • W/S+A/D: Ngắm 8 hướng • Space/K: Nhảy • J/F: Bắn súng',
    parityStatus: 'Partial Parity',
    webCapabilities: 'SidePlatformer2D, 8-way aim & rapid fire (0.14s), look-ahead camera, Visual FSM',
    nativeCapabilities: 'SidePlatformer2D, 8-way aim, rapid-fire Contra Round projectiles & hit damage',
    knownGaps: 'Weapon spread presets & projectile trail particles run on Web; Native spawns standard Contra Round projectiles via RuntimeWorld.',
  },
  {
    kitId: 'BeatEmUp_OpenBOR',
    pluginId: 'plugin_kit_beatemup_openbor',
    name: "2.5D Beat'em Up Kit",
    inspiration: 'Final Fight / Streets of Rage / Knights of the Round / OpenBOR',
    physicsMode: 'BeltScroller25D',
    summary:
      'Đi cảnh đánh đấm đường phố 2.5D: trục mặt đất XY kèm trục độ cao Z, bóng tròn dưới chân, lọc trúng đòn theo dải Z-Lane và hất tung.',
    mechanics: [
      'Di chuyển Belt-Scroller XY + Nhảy trục Z (Vz) tách biệt mặt đất',
      'Ground Shadow thu nhỏ theo độ cao Z & Y-Sort neo tại chân đất',
      'Z-Lane Hit Filter (chỉ trúng địch cùng làn Z) + Air Juggle Launch VZ',
    ],
    mapPhysics: {
      mode: 'BeltScroller25D',
      gravityX: 0,
      gravityY: 1150,
      airDrag: 0.95,
      zLaneThickness: 26,
      floorY: 0,
      enablePushboxes: false,
    },
    playerBodyPreset: {
      gravityScale: 1,
      jumpSpeed: 420,
      coyoteTime: 0,
      jumpBuffer: 0.1,
      maxAirJumps: 0,
      zLaneThickness: 26,
      groundShadow: true,
      pushboxWidth: 26,
      pushboxHeight: 24,
      pushable: false,
      allowFlipFacing: true,
      canGuardBack: false,
    },
    cameraPreset: {
      followTarget: 'player',
      deadzoneEnabled: true,
      deadzoneWidth: 110,
      deadzoneHeight: 160,
      smoothingEnabled: true,
      smoothingSpeed: 9,
      lookAheadX: 48,
      lookAheadY: 0,
    },
    controlsHint: 'WASD: Đi 4 hướng trên đường • K/Space: Nhảy trục Z • J/F: Đấm Combo',
    parityStatus: 'Core Parity',
    webCapabilities: 'BeltScroller25D XY+Z jump, ground shadow, Z-lane hitbox/projectile filter, air launch Vz',
    nativeCapabilities: 'BeltScroller25D XY+Z jump buffer (Space/K), ground shadow, Z-lane filter, launch Vz',
    knownGaps: 'Visual FSM & LockCameraZone/SpawnEnemyWave preset labels execute through Web/Event triggers rather than a standalone Kit_*.cs script.',
  },
  {
    kitId: 'Fighter_MUGEN',
    pluginId: 'plugin_kit_fighter_mugen',
    name: '2D Fighting Kit',
    inspiration: 'King of Fighters / Street Fighter / Samurai Shodown / M.U.G.E.N',
    physicsMode: 'ArenaFighter2D',
    summary:
      'Đối kháng 2D chuẩn M.U.G.E.N / Ikemen GO: tự xoay mặt đối thủ, Pushbox đẩy nhau, Hitstop, Hitstun, Đỡ đòn khi giữ lùi và Motion Command (236+J).',
    mechanics: [
      'Auto-Facing đối diện đối thủ + Pushbox tách nhân vật trên mặt đất',
      'Hold-Back-to-Guard (Giữ hướng lùi tự đỡ đòn & giảm sát thương / Blockstun)',
      'Motion Input Buffer (↓↘→ + J = 236+J, ↓↙← + J = 214+J, →↓↘ + J = 623+J) + Hitstop',
    ],
    mapPhysics: {
      mode: 'ArenaFighter2D',
      gravityX: 0,
      gravityY: 1380,
      airDrag: 0.99,
      zLaneThickness: 40,
      floorY: 0,
      enablePushboxes: true,
    },
    playerBodyPreset: {
      gravityScale: 1,
      jumpSpeed: 520,
      coyoteTime: 0,
      jumpBuffer: 0.08,
      maxAirJumps: 0,
      groundShadow: true,
      pushboxWidth: 28,
      pushboxHeight: 32,
      pushable: true,
      allowFlipFacing: true,
      canGuardBack: true,
    },
    cameraPreset: {
      followTarget: 'player',
      deadzoneEnabled: true,
      deadzoneWidth: 64,
      deadzoneHeight: 140,
      smoothingEnabled: true,
      smoothingSpeed: 12,
    },
    controlsHint:
      'A/D: Tiến / Lùi (Giữ lùi = Đỡ đòn) • W/Space: Nhảy • J: Đánh • ↓↘→ + J (236+J): Tuyệt kỹ',
    parityStatus: 'Partial Parity',
    webCapabilities: 'Auto-facing, pushboxes, back-guard, Hitstop, Motion Tracker (236+J/214+J/623+J) & Visual FSM',
    nativeCapabilities: 'Auto-facing, pushboxes, back-guard, Hitstop & Motion Tracker (236+J Hadouken / 214+J Strike)',
    knownGaps: '623+J Visual FSM transitions & TriggerSuperFreeze/ResetRound preset commands run on Web; Native executes core 236+J/214+J & Guard.',
  },
];

export function getGenreKitDefinition(
  kitId?: GameplayGenreKitId | string
): GenrePluginKitDefinition | undefined {
  if (!kitId || kitId === 'Custom') return undefined;
  return GENRE_PLUGIN_KITS.find((k) => k.kitId === kitId);
}

export function resolveMapPhysicsMode(map?: MapData | null): GameplayPhysicsMode {
  const mode = map?.physics?.mode;
  if (
    mode === 'TopDown2D' ||
    mode === 'SidePlatformer2D' ||
    mode === 'BeltScroller25D' ||
    mode === 'ArenaFighter2D'
  ) {
    return mode;
  }
  if ((map?.physics?.gravityY ?? 0) > 50) {
    return 'SidePlatformer2D';
  }
  return 'TopDown2D';
}

export function getPhysicsDefaultsForMode(mode: GameplayPhysicsMode): {
  mode: GameplayPhysicsMode;
  gravityX: number;
  gravityY: number;
  airDrag: number;
  zLaneThickness: number;
  floorY: number;
  enablePushboxes: boolean;
} {
  switch (mode) {
    case 'SidePlatformer2D':
      return {
        mode: 'SidePlatformer2D',
        gravityX: 0,
        gravityY: 1180,
        airDrag: 0.98,
        zLaneThickness: 32,
        floorY: 0,
        enablePushboxes: false,
      };
    case 'BeltScroller25D':
      return {
        mode: 'BeltScroller25D',
        gravityX: 0,
        gravityY: 1150,
        airDrag: 0.95,
        zLaneThickness: 26,
        floorY: 0,
        enablePushboxes: false,
      };
    case 'ArenaFighter2D':
      return {
        mode: 'ArenaFighter2D',
        gravityX: 0,
        gravityY: 1380,
        airDrag: 0.99,
        zLaneThickness: 40,
        floorY: 0,
        enablePushboxes: true,
      };
    case 'TopDown2D':
    default:
      return {
        mode: 'TopDown2D',
        gravityX: 0,
        gravityY: 0,
        airDrag: 0.92,
        zLaneThickness: 28,
        floorY: 0,
        enablePushboxes: false,
      };
  }
}

export interface PlatformerStepInput {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  airJumpsUsed: number;
  gravityY: number;
  gravityScale: number;
  jumpSpeed: number;
  coyoteDuration: number;
  jumpBufferDuration: number;
  maxAirJumps: number;
  jumpPressedThisFrame: boolean;
  jumpHeld: boolean;
  dropThroughHeld?: boolean;
  dt: number;
  collidesAt: (nx: number, ny: number) => boolean;
}

export interface PlatformerStepResult {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  airJumpsUsed: number;
  jumped: boolean;
  usedAirJump: boolean;
}

export function stepPlatformerBody(input: PlatformerStepInput): PlatformerStepResult {
  const dt = Math.max(0.0001, Math.min(0.05, input.dt));
  let { x, y, vx, vy, grounded, coyoteTimer, jumpBufferTimer, airJumpsUsed } = input;

  if (grounded) {
    coyoteTimer = Math.max(0, input.coyoteDuration);
    airJumpsUsed = 0;
  } else {
    coyoteTimer = Math.max(0, coyoteTimer - dt);
  }

  if (input.jumpPressedThisFrame) {
    jumpBufferTimer = Math.max(0.02, input.jumpBufferDuration || 0.08);
  } else {
    jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);
  }

  let jumped = false;
  let usedAirJump = false;

  if (jumpBufferTimer > 0 && input.jumpSpeed > 0) {
    if (grounded || coyoteTimer > 0) {
      vy = -Math.abs(input.jumpSpeed);
      grounded = false;
      coyoteTimer = 0;
      jumpBufferTimer = 0;
      jumped = true;
    } else if (airJumpsUsed < Math.max(0, input.maxAirJumps)) {
      vy = -Math.abs(input.jumpSpeed) * 0.92;
      airJumpsUsed += 1;
      jumpBufferTimer = 0;
      jumped = true;
      usedAirJump = true;
    }
  }

  // Variable jump height cut when player releases jump key while ascending
  if (!input.jumpHeld && vy < -120) {
    vy += input.gravityY * Math.max(0.25, input.gravityScale) * 1.45 * dt;
  }

  const effectiveGravity = Math.max(120, input.gravityY) * Math.max(0.1, input.gravityScale);
  vy = Math.min(920, vy + effectiveGravity * dt);

  // Horizontal move
  const nextX = x + vx * dt;
  if (!input.collidesAt(nextX, y)) {
    x = nextX;
  } else {
    vx = 0;
  }

  // Vertical move + ground detection
  const nextY = y + vy * dt;
  if (!input.collidesAt(x, nextY)) {
    y = nextY;
    // Check if resting just 1px above ground
    grounded = vy >= 0 && input.collidesAt(x, y + 1.5);
    if (grounded) {
      vy = 0;
      coyoteTimer = Math.max(0, input.coyoteDuration);
      airJumpsUsed = 0;
    }
  } else {
    if (vy >= 0) {
      // Binary step close to ground so entity lands cleanly
      let stepY = y;
      const dist = Math.max(0, nextY - y);
      const steps = Math.min(12, Math.max(1, Math.ceil(dist / 2)));
      const inc = dist / steps;
      for (let i = 0; i < steps; i++) {
        if (!input.collidesAt(x, stepY + inc)) {
          stepY += inc;
        } else {
          break;
        }
      }
      y = stepY;
      grounded = true;
      coyoteTimer = Math.max(0, input.coyoteDuration);
      airJumpsUsed = 0;
    }
    vy = 0;
  }

  return {
    x,
    y,
    vx,
    vy,
    grounded,
    coyoteTimer,
    jumpBufferTimer,
    airJumpsUsed,
    jumped,
    usedAirJump,
  };
}

export interface BeltScroller25DStepInput {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravityZ: number;
  jumpSpeed: number;
  jumpPressedThisFrame: boolean;
  dt: number;
  collidesGroundAt: (nx: number, ny: number) => boolean;
}

export interface BeltScroller25DStepResult {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  jumped: boolean;
}

export function stepBeltScroller25D(
  input: BeltScroller25DStepInput
): BeltScroller25DStepResult {
  const dt = Math.max(0.0001, Math.min(0.05, input.dt));
  let { x, y, z, vx, vy, vz } = input;
  let grounded = z <= 0.01 && vz <= 0;
  let jumped = false;

  if (input.jumpPressedThisFrame && grounded && input.jumpSpeed > 0) {
    vz = Math.abs(input.jumpSpeed);
    grounded = false;
    jumped = true;
  }

  const nextX = x + vx * dt;
  if (!input.collidesGroundAt(nextX, y)) {
    x = nextX;
  } else {
    vx = 0;
  }

  const nextY = y + vy * dt;
  if (!input.collidesGroundAt(x, nextY)) {
    y = nextY;
  } else {
    vy = 0;
  }

  const grav = Math.max(240, input.gravityZ || 1100);
  if (!grounded || vz > 0 || z > 0) {
    z += vz * dt;
    vz -= grav * dt;
    if (z <= 0) {
      z = 0;
      vz = 0;
      grounded = true;
    }
  }

  return { x, y, z, vx, vy, vz, grounded, jumped };
}

export function isWithinZLane(
  attackerGroundY: number,
  targetGroundY: number,
  zLaneThickness: number
): boolean {
  const tol = Math.max(8, zLaneThickness);
  return Math.abs(attackerGroundY - targetGroundY) <= tol;
}

export interface PushboxEntity {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  pushboxWidth?: number;
  pushboxHeight?: number;
  pushable?: boolean;
  isStatic?: boolean;
}

export function resolvePushboxes(
  entities: PushboxEntity[],
  clampX?: (ent: PushboxEntity, nx: number) => number
): void {
  for (let i = 0; i < entities.length; i++) {
    const a = entities[i];
    if (a.isStatic || a.pushable === false) continue;
    const aw = Math.max(12, a.pushboxWidth ?? a.width * 0.72);
    const ah = Math.max(12, a.pushboxHeight ?? a.height * 0.8);
    const axCenter = a.x + a.width * 0.5;
    const ayCenter = a.y + a.height * 0.5;

    for (let j = i + 1; j < entities.length; j++) {
      const b = entities[j];
      if (b.isStatic || b.pushable === false) continue;
      const bw = Math.max(12, b.pushboxWidth ?? b.width * 0.72);
      const bh = Math.max(12, b.pushboxHeight ?? b.height * 0.8);
      const bxCenter = b.x + b.width * 0.5;
      const byCenter = b.y + b.height * 0.5;

      const overlapX = (aw + bw) * 0.5 - Math.abs(axCenter - bxCenter);
      const overlapY = (ah + bh) * 0.5 - Math.abs(ayCenter - byCenter);
      if (overlapX > 0 && overlapY > 0) {
        const sign = axCenter <= bxCenter ? -1 : 1;
        const push = overlapX * 0.5 + 0.25;
        const nextAx = a.x + sign * push;
        const nextBx = b.x - sign * push;
        a.x = clampX ? clampX(a, nextAx) : nextAx;
        b.x = clampX ? clampX(b, nextBx) : nextBx;
      }
    }
  }
}

export type NumpadDirection = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';

export interface MotionInputSample {
  dir: NumpadDirection;
  time: number;
}

export interface ButtonInputSample {
  button: string;
  time: number;
}

export class MotionInputTracker {
  private dirs: MotionInputSample[] = [];
  private buttons: ButtonInputSample[] = [];
  private lastDir: NumpadDirection = '5';
  private windowSeconds: number;

  constructor(windowSeconds = 0.45) {
    this.windowSeconds = windowSeconds;
  }

  public static toRelativeNumpad(
    rawX: -1 | 0 | 1,
    rawY: -1 | 0 | 1,
    facingX: -1 | 1
  ): NumpadDirection {
    const forward = rawX * facingX;
    // rawY: -1 up, 0 neutral, +1 down
    if (rawY > 0) {
      if (forward < 0) return '1';
      if (forward > 0) return '3';
      return '2';
    }
    if (rawY < 0) {
      if (forward < 0) return '7';
      if (forward > 0) return '9';
      return '8';
    }
    if (forward < 0) return '4';
    if (forward > 0) return '6';
    return '5';
  }

  public recordDirection(
    rawX: -1 | 0 | 1,
    rawY: -1 | 0 | 1,
    facingX: -1 | 1,
    nowSeconds: number
  ): NumpadDirection {
    const dir = MotionInputTracker.toRelativeNumpad(rawX, rawY, facingX);
    if (dir !== this.lastDir) {
      this.dirs.push({ dir, time: nowSeconds });
      this.lastDir = dir;
    }
    this.prune(nowSeconds);
    return dir;
  }

  public recordButton(button: string, nowSeconds: number): void {
    const normalized = button.trim().toUpperCase();
    this.buttons.push({ button: normalized, time: nowSeconds });
    this.prune(nowSeconds);
  }

  private prune(nowSeconds: number): void {
    const cutoff = nowSeconds - Math.max(0.25, this.windowSeconds * 1.5);
    if (this.dirs.length > 24) {
      this.dirs = this.dirs.slice(-24);
    }
    this.dirs = this.dirs.filter((d) => d.time >= cutoff);
    this.buttons = this.buttons.filter((b) => b.time >= cutoff);
  }

  public getRecentSequenceString(limit = 8): string {
    return this.dirs
      .filter((d) => d.dir !== '5')
      .slice(-limit)
      .map((d) => d.dir)
      .join('');
  }

  public matchesCommand(pattern: string, nowSeconds: number): boolean {
    const trimmed = pattern.trim().toUpperCase();
    if (!trimmed) return false;
    const parts = trimmed.split('+');
    const dirSequence = parts[0].replace(/[^1-9]/g, '');
    const requiredButton = (parts[1] ?? '').trim();

    if (requiredButton) {
      const btn = this.buttons.find(
        (b) => b.button === requiredButton && nowSeconds - b.time <= 0.16
      );
      if (!btn) return false;
    }

    if (!dirSequence) return Boolean(requiredButton);

    const cutoff = nowSeconds - this.windowSeconds;
    const recentDirs = this.dirs.filter((d) => d.time >= cutoff && d.dir !== '5');
    if (recentDirs.length < dirSequence.length) return false;

    let seqIdx = 0;
    for (let i = 0; i < recentDirs.length; i++) {
      if (recentDirs[i].dir === dirSequence[seqIdx]) {
        seqIdx += 1;
        if (seqIdx === dirSequence.length) return true;
      }
    }
    return false;
  }

  public consumeButton(button: string): void {
    const norm = button.trim().toUpperCase();
    this.buttons = this.buttons.filter((b) => b.button !== norm);
  }

  public reset(): void {
    this.dirs = [];
    this.buttons = [];
    this.lastDir = '5';
  }
}

export interface FsmEvalContext {
  grounded: boolean;
  moving: boolean;
  animFinished: boolean;
  hitstunActive: boolean;
  guarding: boolean;
  hpPercent: number;
  pressedInputs: Set<string>;
  matchesMotion: (pattern: string) => boolean;
  localNumbers?: Record<string, number>;
}

export function evaluateFsmTransition(
  transition: FsmTransition,
  ctx: FsmEvalContext
): boolean {
  switch (transition.conditionType) {
    case 'Always':
      return true;
    case 'OnGround':
      return ctx.grounded;
    case 'InAir':
      return !ctx.grounded;
    case 'Moving':
      return ctx.moving;
    case 'AnimFinished':
      return ctx.animFinished;
    case 'HitstunActive':
      return ctx.hitstunActive;
    case 'Guarding':
      return ctx.guarding;
    case 'InputPressed': {
      const key = (transition.param ?? '').trim().toUpperCase();
      if (!key) return false;
      return ctx.pressedInputs.has(key);
    }
    case 'MotionCommand':
      return ctx.matchesMotion(transition.param ?? '');
    case 'HpBelowPercent':
      return ctx.hpPercent <= (transition.value ?? 50);
    case 'LocalVarCompare': {
      const val = ctx.localNumbers?.[transition.param ?? ''] ?? 0;
      const target = transition.value ?? 0;
      if (transition.compareOp === 'LessOrEqual') return val <= target;
      if (transition.compareOp === 'GreaterOrEqual') return val >= target;
      return val === target;
    }
  }
}

export function stepEntityFsm(
  fsm: BehaviorStateMachine,
  currentStateId: string | undefined,
  ctx: FsmEvalContext
): { nextState: FsmStateNode; transitioned: boolean; transition?: FsmTransition } {
  const states = fsm.states;
  if (!states || states.length === 0) {
    throw new Error('FSM has no states');
  }
  const current =
    states.find((s) => s.id === currentStateId) ??
    states.find((s) => s.id === fsm.entryStateId) ??
    states[0];

  const sortedTransitions = [...(current.transitions ?? [])].sort(
    (a, b) => (b.priority ?? 0) - (a.priority ?? 0)
  );

  for (const tr of sortedTransitions) {
    if (evaluateFsmTransition(tr, ctx)) {
      const target = states.find((s) => s.id === tr.toStateId);
      if (target && target.id !== current.id) {
        return { nextState: target, transitioned: true, transition: tr };
      }
    }
  }

  return { nextState: current, transitioned: false };
}

export function createGenreStateMachineTemplate(
  kitId: GameplayGenreKitId
): BehaviorStateMachine {
  if (kitId === 'Fighter_MUGEN') {
    return {
      enabled: true,
      entryStateId: 'st_idle',
      states: [
        {
          id: 'st_idle',
          name: 'Idle (0)',
          kind: 'Idle',
          x: 60,
          y: 160,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1,
          loops: true,
          transitions: [
            { id: 'tr_1', toStateId: 'st_hitstun', conditionType: 'HitstunActive', priority: 10 },
            { id: 'tr_2', toStateId: 'st_special_qcf', conditionType: 'MotionCommand', param: '236+J', priority: 9 },
            { id: 'tr_3', toStateId: 'st_attack', conditionType: 'InputPressed', param: 'J', priority: 7 },
            { id: 'tr_4', toStateId: 'st_guard', conditionType: 'Guarding', priority: 6 },
            { id: 'tr_5', toStateId: 'st_jump', conditionType: 'InAir', priority: 5 },
            { id: 'tr_6', toStateId: 'st_walk', conditionType: 'Moving', priority: 2 },
          ],
        },
        {
          id: 'st_walk',
          name: 'Walk (20)',
          kind: 'Move',
          x: 300,
          y: 70,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1,
          loops: true,
          transitions: [
            { id: 'tr_w1', toStateId: 'st_hitstun', conditionType: 'HitstunActive', priority: 10 },
            { id: 'tr_w2', toStateId: 'st_special_qcf', conditionType: 'MotionCommand', param: '236+J', priority: 9 },
            { id: 'tr_w3', toStateId: 'st_attack', conditionType: 'InputPressed', param: 'J', priority: 7 },
            { id: 'tr_w4', toStateId: 'st_guard', conditionType: 'Guarding', priority: 6 },
            { id: 'tr_w5', toStateId: 'st_jump', conditionType: 'InAir', priority: 5 },
          ],
        },
        {
          id: 'st_jump',
          name: 'Air / Jump (40)',
          kind: 'Jump',
          x: 300,
          y: 260,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1,
          loops: true,
          transitions: [
            { id: 'tr_j1', toStateId: 'st_hitstun', conditionType: 'HitstunActive', priority: 10 },
            { id: 'tr_j2', toStateId: 'st_idle', conditionType: 'OnGround', priority: 5 },
          ],
        },
        {
          id: 'st_attack',
          name: 'Light Slash (200)',
          kind: 'Attack',
          x: 560,
          y: 70,
          clipId: 'clip_player_slash',
          moveSpeedScale: 0.25,
          loops: false,
          transitions: [
            { id: 'tr_a1', toStateId: 'st_hitstun', conditionType: 'HitstunActive', priority: 10 },
            { id: 'tr_a2', toStateId: 'st_idle', conditionType: 'AnimFinished', priority: 3 },
          ],
        },
        {
          id: 'st_special_qcf',
          name: 'QCF Hadouken (1000)',
          kind: 'Special',
          x: 560,
          y: 190,
          clipId: 'clip_player_slash',
          moveSpeedScale: 0.15,
          loops: false,
          transitions: [
            { id: 'tr_sp1', toStateId: 'st_hitstun', conditionType: 'HitstunActive', priority: 10 },
            { id: 'tr_sp2', toStateId: 'st_idle', conditionType: 'AnimFinished', priority: 3 },
          ],
        },
        {
          id: 'st_guard',
          name: 'Guard Block (120)',
          kind: 'Guard',
          x: 300,
          y: 370,
          clipId: 'clip_player_idle',
          moveSpeedScale: 0.4,
          canGuard: true,
          loops: true,
          transitions: [
            { id: 'tr_g1', toStateId: 'st_hitstun', conditionType: 'HitstunActive', priority: 10 },
            { id: 'tr_g2', toStateId: 'st_idle', conditionType: 'OnGround', priority: 1 },
          ],
        },
        {
          id: 'st_hitstun',
          name: 'Hitstun (5000)',
          kind: 'Hitstun',
          x: 60,
          y: 370,
          clipId: 'clip_player_idle',
          moveSpeedScale: 0,
          loops: false,
          transitions: [
            { id: 'tr_h1', toStateId: 'st_idle', conditionType: 'OnGround', priority: 1 },
          ],
        },
      ],
    };
  }

  if (kitId === 'BeatEmUp_OpenBOR') {
    return {
      enabled: true,
      entryStateId: 'st_idle',
      states: [
        {
          id: 'st_idle',
          name: 'Stance',
          kind: 'Idle',
          x: 70,
          y: 150,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1,
          loops: true,
          transitions: [
            { id: 'tr_b1', toStateId: 'st_hitstun', conditionType: 'HitstunActive', priority: 10 },
            { id: 'tr_b2', toStateId: 'st_brawl', conditionType: 'InputPressed', param: 'J', priority: 8 },
            { id: 'tr_b3', toStateId: 'st_jump', conditionType: 'InAir', priority: 6 },
            { id: 'tr_b4', toStateId: 'st_walk', conditionType: 'Moving', priority: 2 },
          ],
        },
        {
          id: 'st_walk',
          name: 'Street Walk',
          kind: 'Move',
          x: 310,
          y: 70,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1,
          loops: true,
          transitions: [
            { id: 'tr_bw1', toStateId: 'st_brawl', conditionType: 'InputPressed', param: 'J', priority: 8 },
            { id: 'tr_bw2', toStateId: 'st_jump', conditionType: 'InAir', priority: 6 },
          ],
        },
        {
          id: 'st_jump',
          name: '2.5D Z-Jump',
          kind: 'Jump',
          x: 310,
          y: 250,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1.05,
          vzImpulse: 420,
          loops: true,
          transitions: [
            { id: 'tr_bj1', toStateId: 'st_brawl', conditionType: 'InputPressed', param: 'J', priority: 8 },
            { id: 'tr_bj2', toStateId: 'st_idle', conditionType: 'OnGround', priority: 4 },
          ],
        },
        {
          id: 'st_brawl',
          name: 'Brawl Combo',
          kind: 'Attack',
          x: 560,
          y: 150,
          clipId: 'clip_player_slash',
          moveSpeedScale: 0.35,
          loops: false,
          transitions: [
            { id: 'tr_ba1', toStateId: 'st_idle', conditionType: 'AnimFinished', priority: 3 },
          ],
        },
        {
          id: 'st_hitstun',
          name: 'Knockback',
          kind: 'Hitstun',
          x: 70,
          y: 320,
          clipId: 'clip_player_idle',
          moveSpeedScale: 0,
          loops: false,
          transitions: [
            { id: 'tr_bh1', toStateId: 'st_idle', conditionType: 'OnGround', priority: 2 },
          ],
        },
      ],
    };
  }

  if (kitId === 'Platformer_Castlevania' || kitId === 'RunAndGun_Contra') {
    const isShooter = kitId === 'RunAndGun_Contra';
    return {
      enabled: true,
      entryStateId: 'st_idle',
      states: [
        {
          id: 'st_idle',
          name: 'Stand',
          kind: 'Idle',
          x: 70,
          y: 150,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1,
          loops: true,
          transitions: [
            { id: 'tr_p1', toStateId: 'st_attack', conditionType: 'InputPressed', param: 'J', priority: 8 },
            { id: 'tr_p2', toStateId: 'st_jump', conditionType: 'InAir', priority: 6 },
            { id: 'tr_p3', toStateId: 'st_run', conditionType: 'Moving', priority: 2 },
          ],
        },
        {
          id: 'st_run',
          name: 'Run',
          kind: 'Move',
          x: 310,
          y: 70,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1.05,
          loops: true,
          transitions: [
            { id: 'tr_pr1', toStateId: 'st_attack', conditionType: 'InputPressed', param: 'J', priority: 8 },
            { id: 'tr_pr2', toStateId: 'st_jump', conditionType: 'InAir', priority: 6 },
          ],
        },
        {
          id: 'st_jump',
          name: 'Airborne',
          kind: 'Jump',
          x: 310,
          y: 250,
          clipId: 'clip_player_idle',
          moveSpeedScale: 1,
          loops: true,
          transitions: [
            { id: 'tr_pj1', toStateId: 'st_attack', conditionType: 'InputPressed', param: 'J', priority: 8 },
            { id: 'tr_pj2', toStateId: 'st_idle', conditionType: 'OnGround', priority: 4 },
          ],
        },
        {
          id: 'st_attack',
          name: isShooter ? '8-Way Fire' : 'Whip / Slash',
          kind: 'Attack',
          x: 560,
          y: 150,
          clipId: 'clip_player_slash',
          moveSpeedScale: isShooter ? 0.9 : 0.3,
          loops: false,
          transitions: [
            { id: 'tr_pa1', toStateId: 'st_idle', conditionType: 'AnimFinished', priority: 3 },
          ],
        },
      ],
    };
  }

  // ActionRPG_Zelda / Custom default
  return {
    enabled: true,
    entryStateId: 'st_idle',
    states: [
      {
        id: 'st_idle',
        name: 'Idle',
        kind: 'Idle',
        x: 80,
        y: 140,
        clipId: 'clip_player_idle',
        moveSpeedScale: 1,
        loops: true,
        transitions: [
          { id: 'tr_z1', toStateId: 'st_slash', conditionType: 'InputPressed', param: 'J', priority: 8 },
          { id: 'tr_z2', toStateId: 'st_move', conditionType: 'Moving', priority: 2 },
        ],
      },
      {
        id: 'st_move',
        name: 'Move 8-Way',
        kind: 'Move',
        x: 320,
        y: 70,
        clipId: 'clip_player_idle',
        moveSpeedScale: 1,
        loops: true,
        transitions: [
          { id: 'tr_zm1', toStateId: 'st_slash', conditionType: 'InputPressed', param: 'J', priority: 8 },
        ],
      },
      {
        id: 'st_slash',
        name: 'Sword Slash',
        kind: 'Attack',
        x: 560,
        y: 140,
        clipId: 'clip_player_slash',
        moveSpeedScale: 0.45,
        loops: false,
        transitions: [
          { id: 'tr_zs1', toStateId: 'st_idle', conditionType: 'AnimFinished', priority: 3 },
        ],
      },
    ],
  };
}
