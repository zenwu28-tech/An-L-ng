import { ParticlePresetConfig, TintBlendMode, TintPresetKind } from '../types/engine';

export interface TintPresetDefinition {
  preset: TintPresetKind;
  label: string;
  color: string;
  intensity: number;
  duration: number;
  blendMode: TintBlendMode;
  description: string;
}

export const TINT_LIGHTING_PRESETS: TintPresetDefinition[] = [
  {
    preset: 'Shine',
    label: 'Shine',
    color: '#fde68a',
    intensity: 0.42,
    duration: 0.8,
    blendMode: 'screen',
    description: 'Warm sunlit golden bloom and diagonal sunbeams.',
  },
  {
    preset: 'Night',
    label: 'Night',
    color: '#0b1536',
    intensity: 0.62,
    duration: 0.8,
    blendMode: 'multiply',
    description: 'Deep moonlit indigo darkness with subtle cool sheen.',
  },
  {
    preset: 'Sunset',
    label: 'Sunset',
    color: '#ea580c',
    intensity: 0.45,
    duration: 0.8,
    blendMode: 'normal',
    description: 'Warm amber-crimson dusk sky and horizon glow.',
  },
  {
    preset: 'Clear',
    label: 'Clear',
    color: '#000000',
    intensity: 0,
    duration: 0.6,
    blendMode: 'normal',
    description: 'Smoothly restore neutral daytime lighting.',
  },
];

export const BUILTIN_WEATHER_PRESETS: ParticlePresetConfig[] = [
  {
    id: 'fx_weather_wind',
    name: 'Wind',
    category: 'weather',
    description: 'Sweeping horizontal wind gusts with drifting leaves across the viewport.',
    emitterMode: 'area_fullscreen',
    emissionRate: 56,
    burstCount: 0,
    loop: true,
    duration: 2.5,
    maxParticles: 200,
    spawnRadius: 0,
    lifetimeMin: 1.1,
    lifetimeMax: 2.1,
    speedMin: 240,
    speedMax: 430,
    angleMin: 6,
    angleMax: 22,
    gravityX: 45,
    gravityY: 18,
    drag: 0.01,
    turbulence: 52,
    rotationSpeed: 3.4,
    shape: 'line',
    blendMode: 'normal',
    sizeStart: 16,
    sizeEnd: 8,
    alphaStart: 0.68,
    alphaEnd: 0.1,
    colorStart: '#e2e8f0',
    colorMid: '#cbd5e1',
    colorEnd: '#94a3b8',
    screenShake: { enabled: false, power: 0, speed: 12, duration: 0.1 },
    screenTint: { enabled: false, color: '#0f172a', intensity: 0.05, duration: 1.0 },
    screenFlash: { enabled: false, color: '#ffffff', intensity: 0.2, duration: 0.1 },
    transferEffect: { style: 'none', duration: 0.5, color: '#080d1a' },
  },
  {
    id: 'fx_weather_storm',
    name: 'Storm',
    category: 'weather',
    description: 'Heavy gale-driven downpour with dark storm clouds and periodic lightning flashes.',
    emitterMode: 'area_fullscreen',
    emissionRate: 210,
    burstCount: 0,
    loop: true,
    duration: 2.0,
    maxParticles: 420,
    spawnRadius: 0,
    lifetimeMin: 0.45,
    lifetimeMax: 0.78,
    speedMin: 520,
    speedMax: 720,
    angleMin: 106,
    angleMax: 118,
    gravityX: -85,
    gravityY: 220,
    drag: 0,
    turbulence: 18,
    rotationSpeed: 0,
    shape: 'line',
    blendMode: 'normal',
    sizeStart: 18,
    sizeEnd: 15,
    alphaStart: 0.78,
    alphaEnd: 0.22,
    colorStart: '#e0f2fe',
    colorMid: '#7dd3fc',
    colorEnd: '#1d4ed8',
    screenShake: { enabled: false, power: 0, speed: 14, duration: 0.1 },
    screenTint: { enabled: true, color: '#09152b', intensity: 0.34, duration: 1.0 },
    screenFlash: { enabled: false, color: '#e0f2fe', intensity: 0.52, duration: 0.22 },
    transferEffect: { style: 'none', duration: 0.5, color: '#080d1a' },
  },
  {
    id: 'fx_weather_rain',
    name: 'Rain',
    category: 'weather',
    description: 'Diagonal rainfall streaks across the viewport with cool storm-blue tint.',
    emitterMode: 'area_fullscreen',
    emissionRate: 135,
    burstCount: 0,
    loop: true,
    duration: 2.0,
    maxParticles: 340,
    spawnRadius: 0,
    lifetimeMin: 0.65,
    lifetimeMax: 1.05,
    speedMin: 410,
    speedMax: 560,
    angleMin: 98,
    angleMax: 105,
    gravityX: -25,
    gravityY: 140,
    drag: 0,
    turbulence: 0,
    rotationSpeed: 0,
    shape: 'line',
    blendMode: 'normal',
    sizeStart: 14,
    sizeEnd: 14,
    alphaStart: 0.65,
    alphaEnd: 0.15,
    colorStart: '#bae6fd',
    colorMid: '#7dd3fc',
    colorEnd: '#38bdf8',
    screenShake: { enabled: false, power: 0, speed: 12, duration: 0.1 },
    screenTint: { enabled: true, color: '#0f294a', intensity: 0.2, duration: 1.2 },
    screenFlash: { enabled: false, color: '#ffffff', intensity: 0.5, duration: 0.1 },
    transferEffect: { style: 'none', duration: 0.5, color: '#080d1a' },
  },
  {
    id: 'fx_weather_snow',
    name: 'Snow',
    category: 'weather',
    description: 'Soft drifting crystal snowflakes descending smoothly over the map.',
    emitterMode: 'area_fullscreen',
    emissionRate: 48,
    burstCount: 0,
    loop: true,
    duration: 3.0,
    maxParticles: 240,
    spawnRadius: 0,
    lifetimeMin: 2.4,
    lifetimeMax: 4.2,
    speedMin: 42,
    speedMax: 88,
    angleMin: 82,
    angleMax: 108,
    gravityX: 8,
    gravityY: 12,
    drag: 0.01,
    turbulence: 30,
    rotationSpeed: 1.4,
    shape: 'snowflake',
    blendMode: 'normal',
    sizeStart: 5.5,
    sizeEnd: 3.5,
    alphaStart: 0.9,
    alphaEnd: 0.25,
    colorStart: '#ffffff',
    colorMid: '#e0f2fe',
    colorEnd: '#bae6fd',
    screenShake: { enabled: false, power: 0, speed: 10, duration: 0.1 },
    screenTint: { enabled: true, color: '#1e3a5f', intensity: 0.1, duration: 1.5 },
    screenFlash: { enabled: false, color: '#ffffff', intensity: 0.2, duration: 0.1 },
    transferEffect: { style: 'none', duration: 0.5, color: '#080d1a' },
  },
];

export function mergeWeatherPresets(projectPresets: ParticlePresetConfig[]): ParticlePresetConfig[] {
  const byId = new Map<string, ParticlePresetConfig>();
  for (const preset of BUILTIN_WEATHER_PRESETS) {
    byId.set(preset.id, preset);
  }
  for (const preset of projectPresets) {
    byId.set(preset.id, preset);
  }
  return Array.from(byId.values());
}

export function resolveWeatherPresetById(
  id: string | undefined | null,
  projectPresets: ParticlePresetConfig[]
): ParticlePresetConfig | null {
  if (!id || id.toLowerCase() === 'none') return null;
  return (
    projectPresets.find((p) => p.id === id) ??
    BUILTIN_WEATHER_PRESETS.find((p) => p.id === id) ??
    null
  );
}
