export type FloatingCombatTextKind =
  | 'damage'
  | 'crit'
  | 'player_damage'
  | 'guard'
  | 'dot'
  | 'heal'
  | 'status'
  | 'evade'
  | 'immune'
  | 'resist';

export interface FloatingCombatText {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  kind: FloatingCombatTextKind;
  elapsed: number;
  duration: number;
  seed: number;
  shakeAmplitude: number;
  shakeDuration: number;
  colorOverride?: string;
  strokeColorOverride?: string;
  prefix?: string;
}

export interface FloatingCombatTextVisual {
  offsetX: number;
  offsetY: number;
  scale: number;
  alpha: number;
  fillColor: string;
  strokeColor: string;
  fontSize: number;
  prefix?: string;
}

export interface CreateFloatingCombatTextParams {
  x: number;
  y: number;
  text: string;
  kind: FloatingCombatTextKind;
  id?: number;
  seed?: number;
  colorOverride?: string;
  strokeColorOverride?: string;
  prefix?: string;
}

let nextFloatingTextId = 1;

export function createFloatingCombatText(
  params: CreateFloatingCombatTextParams
): FloatingCombatText {
  const seed = params.seed ?? Math.random() * Math.PI * 2;
  const jitterX = (Math.sin(seed * 3.7) * 8);

  let vy = -66;
  let duration = 0.92;
  let shakeAmplitude = 3.8;
  let shakeDuration = 0.28;

  switch (params.kind) {
    case 'crit':
      vy = -78;
      duration = 1.08;
      shakeAmplitude = 6.2;
      shakeDuration = 0.34;
      break;
    case 'player_damage':
      vy = -68;
      duration = 0.98;
      shakeAmplitude = 4.6;
      shakeDuration = 0.3;
      break;
    case 'guard':
      vy = -52;
      duration = 0.85;
      shakeAmplitude = 2.2;
      shakeDuration = 0.22;
      break;
    case 'evade':
      vy = -56;
      duration = 0.9;
      shakeAmplitude = 2.5;
      shakeDuration = 0.22;
      break;
    case 'immune':
      vy = -72;
      duration = 1.0;
      shakeAmplitude = 5.0;
      shakeDuration = 0.3;
      break;
    case 'resist':
      vy = -58;
      duration = 0.9;
      shakeAmplitude = 2.0;
      shakeDuration = 0.2;
      break;
    case 'dot':
      vy = -54;
      duration = 0.86;
      shakeAmplitude = 2.4;
      shakeDuration = 0.24;
      break;
    case 'heal':
      vy = -56;
      duration = 0.95;
      shakeAmplitude = 0;
      shakeDuration = 0;
      break;
    case 'status':
      vy = -58;
      duration = 0.94;
      shakeAmplitude = 3.2;
      shakeDuration = 0.24;
      break;
    case 'damage':
    default:
      vy = -64;
      duration = 0.9;
      shakeAmplitude = 3.6;
      shakeDuration = 0.28;
      break;
  }

  return {
    id: params.id ?? nextFloatingTextId++,
    x: params.x + jitterX,
    y: params.y,
    vy,
    text: params.text,
    kind: params.kind,
    elapsed: 0,
    duration,
    seed,
    shakeAmplitude,
    shakeDuration,
    colorOverride: params.colorOverride,
    strokeColorOverride: params.strokeColorOverride,
    prefix: params.prefix,
  };
}

export function stepFloatingCombatTexts(
  items: FloatingCombatText[],
  dt: number
): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const clampedDt = Math.min(dt, 0.05);

  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    item.elapsed += clampedDt;
    if (item.elapsed >= item.duration) {
      items.splice(i, 1);
      continue;
    }

    item.y += item.vy * clampedDt;
    // Ease upward velocity smoothly while maintaining upward drift
    const dampedVy = item.vy * Math.exp(-2.15 * clampedDt);
    item.vy = Math.min(dampedVy, -16);
  }
}

export function computeFloatingTextVisual(
  item: FloatingCombatText
): FloatingCombatTextVisual {
  const progress = Math.max(0, Math.min(1, item.elapsed / Math.max(0.01, item.duration)));

  // Subtle decaying micro-shake on impact
  let offsetX = 0;
  let offsetY = 0;
  if (item.shakeAmplitude > 0 && item.shakeDuration > 0 && item.elapsed < item.shakeDuration) {
    const shakeRatio = 1 - item.elapsed / item.shakeDuration;
    const decay = shakeRatio * shakeRatio;
    offsetX = Math.sin(item.elapsed * 64 + item.seed) * item.shakeAmplitude * decay;
    offsetY = Math.cos(item.elapsed * 52 + item.seed * 1.7) * item.shakeAmplitude * 0.45 * decay;
  }

  // Pop-in scale easing over the first 0.16s
  const popWindow = 0.16;
  const peakScale = item.kind === 'crit' ? 1.62 : item.kind === 'player_damage' ? 1.42 : 1.32;
  let scale = 1;
  if (item.elapsed < popWindow) {
    const t = item.elapsed / popWindow;
    const easeOut = 1 - (1 - t) * (1 - t);
    scale = peakScale - (peakScale - 1) * easeOut;
  }

  // Smooth fade-out in the final 35% of lifetime
  const fadeStart = 0.65;
  const alpha =
    progress <= fadeStart
      ? 1
      : Math.max(0, 1 - (progress - fadeStart) / (1 - fadeStart));

  switch (item.kind) {
    case 'crit':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: '#fde047',
        strokeColor: '#451a03',
        fontSize: 16,
        prefix: 'CRIT ',
      };
    case 'player_damage':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: '#fb7185',
        strokeColor: '#450a0a',
        fontSize: 14,
      };
    case 'guard':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: '#93c5fd',
        strokeColor: '#0f172a',
        fontSize: 12,
      };
    case 'evade':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: '#38bdf8',
        strokeColor: '#0f172a',
        fontSize: 13,
        prefix: '',
      };
    case 'immune':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: '#fde047',
        strokeColor: '#451a03',
        fontSize: 15,
        prefix: '',
      };
    case 'resist':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: '#c084fc',
        strokeColor: '#2e1065',
        fontSize: 12,
        prefix: '',
      };
    case 'dot':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: item.colorOverride || '#c084fc',
        strokeColor: item.strokeColorOverride || '#2e1065',
        fontSize: 12,
        prefix: item.prefix,
      };
    case 'status':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: item.colorOverride || '#facc15',
        strokeColor: item.strokeColorOverride || '#0f172a',
        fontSize: 12,
        prefix: item.prefix,
      };
    case 'heal':
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: item.colorOverride || '#4ade80',
        strokeColor: item.strokeColorOverride || '#052e16',
        fontSize: 13,
        prefix: item.prefix,
      };
    case 'damage':
    default:
      return {
        offsetX,
        offsetY,
        scale,
        alpha,
        fillColor: item.colorOverride || '#ffffff',
        strokeColor: item.strokeColorOverride || '#0f172a',
        fontSize: 13,
        prefix: item.prefix,
      };
  }
}

export function drawFloatingCombatTexts(
  ctx: CanvasRenderingContext2D,
  items: FloatingCombatText[]
): void {
  if (items.length === 0) return;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const visual = computeFloatingTextVisual(item);
    if (visual.alpha <= 0.01) continue;

    const drawX = item.x + visual.offsetX;
    const drawY = item.y + visual.offsetY;
    const label = visual.prefix ? `${visual.prefix}${item.text}` : item.text;

    ctx.save();
    ctx.globalAlpha = visual.alpha;
    ctx.translate(drawX, drawY);
    ctx.scale(visual.scale, visual.scale);
    ctx.font = `900 ${visual.fontSize}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = visual.strokeColor;
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = visual.fillColor;
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}
