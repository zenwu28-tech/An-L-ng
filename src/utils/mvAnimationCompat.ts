import {
  AnimationClipMeta,
  AnimationPosition,
  AnimationVfxCueConfig,
  VfxFlashScope,
} from '../types/engine';

export interface RpgMakerMvSe {
  name: string;
  volume?: number;
  pitch?: number;
  pan?: number;
}

export interface RpgMakerMvTiming {
  frame: number;
  flashScope?: number; // 0=None, 1=Target, 2=Screen, 3=Hide Target
  flashColor?: [number, number, number, number];
  flashDuration?: number; // in 60fps frames
  se?: RpgMakerMvSe | null;
}

export interface RpgMakerMvAnimation {
  id?: number;
  name: string;
  position?: number; // 0=Head, 1=Center, 2=Feet, 3=Screen
  animation1Name?: string;
  animation1Hue?: number;
  animation2Name?: string;
  animation2Hue?: number;
  frames?: unknown[][];
  timings?: RpgMakerMvTiming[];
}

export function mvPositionToEngine(pos?: number): AnimationPosition {
  switch (pos) {
    case 0:
      return 'Head';
    case 2:
      return 'Feet';
    case 3:
      return 'Screen';
    case 1:
    default:
      return 'Center';
  }
}

export function enginePositionToMv(pos?: AnimationPosition): number {
  switch (pos) {
    case 'Head':
      return 0;
    case 'Feet':
      return 2;
    case 'Screen':
      return 3;
    case 'Center':
    default:
      return 1;
  }
}

export function mvFlashScopeToEngine(scope?: number): VfxFlashScope {
  switch (scope) {
    case 1:
      return 'Target';
    case 2:
      return 'Screen';
    case 3:
      return 'HideTarget';
    case 0:
    default:
      return 'None';
  }
}

export function engineFlashScopeToMv(scope?: VfxFlashScope): number {
  switch (scope) {
    case 'Target':
      return 1;
    case 'Screen':
      return 2;
    case 'HideTarget':
      return 3;
    case 'None':
    default:
      return 0;
  }
}

export function normalizeHueDegrees(hue?: number): number {
  if (typeof hue !== 'number' || Number.isNaN(hue)) return 0;
  let wrapped = ((hue + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && hue > 0) wrapped = 180;
  return Math.round(wrapped);
}

function rgbTupleToHex(color?: [number, number, number, number]): { hex: string; intensity: number } {
  if (!Array.isArray(color) || color.length < 3) {
    return { hex: '#ffffff', intensity: 0.85 };
  }
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(Number(n) || 0)))
      .toString(16)
      .padStart(2, '0');
  const alpha = color.length >= 4 ? Math.max(0.05, Math.min(1, Number(color[3] ?? 255) / 255)) : 0.85;
  return {
    hex: `#${toHex(color[0])}${toHex(color[1])}${toHex(color[2])}`,
    intensity: Math.round(alpha * 100) / 100,
  };
}

function hexToRgbTuple(hex?: string, intensity = 0.85): [number, number, number, number] {
  const clean = (hex || '#ffffff').replace('#', '');
  const r = parseInt(clean.slice(0, 2) || 'ff', 16) || 255;
  const g = parseInt(clean.slice(2, 4) || 'ff', 16) || 255;
  const b = parseInt(clean.slice(4, 6) || 'ff', 16) || 255;
  const a = Math.max(0, Math.min(255, Math.round(intensity * 255)));
  return [r, g, b, a];
}

function mapMvSeToEnginePath(seName?: string): string | undefined {
  const clean = (seName || '').trim();
  if (!clean) return undefined;
  const lower = clean.toLowerCase();
  if (lower.includes('slash') || lower.includes('sword')) return 'assets/audio/sfx/slash.wav';
  if (lower.includes('fire') || lower.includes('flame') || lower.includes('burn')) {
    return 'assets/audio/sfx/fire_cast.wav';
  }
  if (lower.includes('heal') || lower.includes('cure') || lower.includes('recover')) {
    return 'assets/audio/sfx/heal.wav';
  }
  if (lower.includes('dash') || lower.includes('wind') || lower.includes('move')) {
    return 'assets/audio/sfx/dash.wav';
  }
  if (lower.includes('chime') || lower.includes('coin')) {
    return 'assets/audio/sfx/chime.wav';
  }
  if (clean.includes('/')) return clean;
  return `assets/audio/sfx/${clean.endsWith('.wav') || clean.endsWith('.ogg') || clean.endsWith('.mp3') ? clean : `${clean}.wav`}`;
}

function engineSfxToMvName(sfxPath?: string): string {
  if (!sfxPath) return '';
  const base = sfxPath.split('/').pop() || sfxPath;
  return base.replace(/\.(wav|ogg|mp3)$/i, '');
}

/**
 * Parses RPG Maker MV `Animations.json` (array with null index 0, or a single animation object)
 * into MakerForge `AnimationClipMeta` entries preserving MV position, hue, flash, hideTarget, and SE timings.
 */
export function parseRpgMakerMvAnimations(
  rawJson: string,
  fallbackSpriteId = 'spr_player'
): AnimationClipMeta[] {
  const parsed = JSON.parse(rawJson) as unknown;
  const rawList: RpgMakerMvAnimation[] = Array.isArray(parsed)
    ? parsed.filter((item): item is RpgMakerMvAnimation => Boolean(item && typeof item === 'object'))
    : parsed && typeof parsed === 'object'
      ? [parsed as RpgMakerMvAnimation]
      : [];

  if (rawList.length === 0) {
    throw new Error('Không tìm thấy dữ liệu Animation hợp lệ trong JSON RPG Maker MV.');
  }

  // Standard MV animation rate is 15 animation frames/sec (4 game frames per MV frame at 60fps)
  const mvFps = 15;

  return rawList.map((mv, idx) => {
    const idTag = mv.id ?? idx + 1;
    const frameCount = Array.isArray(mv.frames) && mv.frames.length > 0 ? mv.frames.length : 12;
    const endFrame = Math.max(0, frameCount - 1);
    const vfxCues: AnimationVfxCueConfig[] = [];
    let clipHasHideTarget = false;

    const timings = Array.isArray(mv.timings) ? mv.timings : [];
    timings.forEach((tm, tIdx) => {
      const startTime = Math.max(0, Math.round((Number(tm.frame || 0) / mvFps) * 1000) / 1000);
      const dur = Math.max(0.06, Math.round(((Number(tm.flashDuration || 5)) / 60) * 1000) / 1000);
      const flashScope = mvFlashScopeToEngine(tm.flashScope);
      const isHide = flashScope === 'HideTarget';
      if (isHide) clipHasHideTarget = true;
      const { hex, intensity } = rgbTupleToHex(tm.flashColor);
      const sePath = tm.se?.name ? mapMvSeToEnginePath(tm.se.name) : undefined;
      const seVol = tm.se?.volume !== undefined ? Math.max(0, Math.min(1, tm.se.volume / 100)) : 0.85;
      const sePitch = tm.se?.pitch !== undefined ? Math.max(0.5, Math.min(2.0, tm.se.pitch / 100)) : 1.0;

      vfxCues.push({
        cueId: `mv_cue_${idTag}_${tIdx + 1}`,
        name: tm.se?.name
          ? `${tm.se.name} (${flashScope})`
          : isHide
            ? `Hide Target @ f${tm.frame}`
            : `${flashScope} Flash @ f${tm.frame}`,
        startTime,
        duration: dur,
        flashScope,
        flashColor: hex,
        flashIntensity: flashScope === 'None' ? 0 : intensity,
        shakePower: flashScope === 'Screen' ? 5 : 0,
        shakeSpeed: 22,
        shakeDuration: flashScope === 'Screen' ? dur : 0,
        sfxPath: sePath,
        sfxVolume: seVol,
        sfxPitch: sePitch,
        hideTarget: isHide,
        particlePresetId: flashScope === 'Screen' ? 'fx_arcane_nova' : undefined,
      });
    });

    const rawName = (mv.name || `MV_Anim_${idTag}`).trim();
    const slug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || `mv_${idTag}`;

    return {
      clipId: `clip_mv_${slug}_${idTag}`,
      name: `${rawName} (MV)`,
      spriteId: fallbackSpriteId,
      sheetPath: mv.animation1Name ? `assets/animations/${mv.animation1Name}.png` : undefined,
      frameWidth: 192,
      frameHeight: 192,
      columns: 5,
      rows: 4,
      startFrame: 0,
      endFrame: Math.min(endFrame, 19),
      fps: mvFps,
      loop: false,
      mvPosition: mvPositionToEngine(mv.position),
      hue: normalizeHueDegrees(mv.animation1Hue ?? mv.animation2Hue ?? 0),
      tintColor: undefined,
      tintIntensity: 0,
      hideTarget: clipHasHideTarget,
      vfxCues,
      hitboxCues: [
        {
          cueId: `mv_hit_${idTag}`,
          name: `${rawName} Impact`,
          shape: 'Circle',
          startTime: vfxCues[0]?.startTime ?? 0.12,
          duration: 0.16,
          x: 24,
          y: 16,
          width: 32,
          height: 32,
          radius: 28,
          damage: 25,
          knockback: 180,
          targetFilter: {
            categories: ['Enemy'],
            selectionMode: 'AllInBounds',
            maxTargets: 4,
          },
          sfxPath: vfxCues.find((v) => v.sfxPath)?.sfxPath,
        },
      ],
      frameEvents: [],
    };
  });
}

/**
 * Converts a MakerForge AnimationClipMeta back into an RPG Maker MV Animations.json entry.
 */
export function exportClipToRpgMakerMv(clip: AnimationClipMeta, mvId = 1): RpgMakerMvAnimation {
  const fps = Math.max(1, clip.fps || 15);
  const frameCount = Math.max(1, (clip.endFrame ?? 3) - (clip.startFrame ?? 0) + 1);
  const frames: unknown[][] = Array.from({ length: frameCount }, () => []);
  const timings: RpgMakerMvTiming[] = [];

  for (const cue of clip.vfxCues ?? []) {
    const frame = Math.max(0, Math.round(cue.startTime * fps));
    const scope = cue.hideTarget ? 3 : engineFlashScopeToMv(cue.flashScope);
    timings.push({
      frame,
      flashScope: scope,
      flashColor: hexToRgbTuple(cue.flashColor, cue.flashIntensity ?? 0.85),
      flashDuration: Math.max(1, Math.round((cue.duration || 0.12) * 60)),
      se: cue.sfxPath
        ? {
            name: engineSfxToMvName(cue.sfxPath),
            volume: Math.round((cue.sfxVolume ?? 0.85) * 100),
            pitch: Math.round((cue.sfxPitch ?? 1.0) * 100),
            pan: 0,
          }
        : null,
    });
  }

  for (const fe of clip.frameEvents ?? []) {
    if (!fe.sfxPath) continue;
    const relFrame = Math.max(0, fe.frameIndex - (clip.startFrame ?? 0));
    timings.push({
      frame: relFrame,
      flashScope: 0,
      flashColor: [255, 255, 255, 0],
      flashDuration: 5,
      se: {
        name: engineSfxToMvName(fe.sfxPath),
        volume: Math.round((fe.sfxVolume ?? 0.85) * 100),
        pitch: 100,
        pan: 0,
      },
    });
  }

  timings.sort((a, b) => a.frame - b.frame);

  return {
    id: mvId,
    name: clip.name.replace(/\s*\(MV\)$/i, ''),
    position: enginePositionToMv(clip.mvPosition),
    animation1Name: clip.sheetPath ? engineSfxToMvName(clip.sheetPath) : clip.spriteId,
    animation1Hue: ((Math.round(clip.hue ?? 0) % 360) + 360) % 360,
    animation2Name: '',
    animation2Hue: 0,
    frames,
    timings,
  };
}
