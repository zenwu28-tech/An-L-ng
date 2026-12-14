import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudRain,
  Copy,
  Flame,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  ParticleBlendMode,
  ParticleEmitterMode,
  ParticlePresetCategory,
  ParticlePresetConfig,
  ParticleShape,
  ParticleSystemState,
} from '../types/engine';
import { ParticleRuntime } from '../utils/particleEngine';
import { mergeWeatherPresets } from '../utils/environmentPresets';
import { webAudioManager } from '../utils/audioManager';

interface ParticleSystemTabProps {
  particleSystem: ParticleSystemState;
  activeMapName: string;
  activeMapWeatherId: string;
  onChange: (next: ParticleSystemState) => void;
  onAssignMapWeather: (presetId: string) => void;
  onSaveProject?: () => void;
}

const CATEGORIES: Array<{ id: 'all' | ParticlePresetCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'fire', label: 'Fire' },
  { id: 'magic', label: 'Magic' },
  { id: 'shake', label: 'Shake' },
  { id: 'tint', label: 'Tint' },
  { id: 'transfer', label: 'Transfer' },
  { id: 'weather', label: 'Weather' },
  { id: 'custom', label: 'Combat / Custom' },
];

const CATEGORY_LABEL: Record<ParticlePresetCategory, string> = {
  fire: 'Fire',
  magic: 'Magic Spell',
  shake: 'Screen Shake',
  tint: 'Screen Tint',
  transfer: 'Map Transfer',
  weather: 'Weather',
  custom: 'Combat / Custom',
};

const SHAPES: Array<{ id: ParticleShape; label: string }> = [
  { id: 'circle', label: 'Circle' },
  { id: 'spark', label: 'Star Spark' },
  { id: 'ring', label: 'Ring' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'line', label: 'Rain Line' },
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'leaf', label: 'Leaf / Petal' },
];

const SFX_PRESETS = [
  '',
  'assets/audio/sfx/fire_cast.wav',
  'assets/audio/sfx/fireball.wav',
  'assets/audio/sfx/slash.wav',
  'assets/audio/sfx/hit.wav',
  'assets/audio/sfx/heal.wav',
  'assets/audio/sfx/dash.wav',
  'assets/audio/sfx/roar.wav',
  'assets/audio/sfx/coin.wav',
  'assets/audio/sfx/chime.wav',
  'assets/audio/sfx/chest_open.wav',
];

function createBlankPreset(index: number): ParticlePresetConfig {
  return {
    id: `fx_custom_${Date.now().toString(36).slice(-4)}`,
    name: `Custom Effect ${index}`,
    category: 'custom',
    description: 'Custom emitter preset.',
    emitterMode: 'point',
    emissionRate: 30,
    burstCount: 24,
    loop: false,
    duration: 1.0,
    maxParticles: 160,
    spawnRadius: 10,
    lifetimeMin: 0.4,
    lifetimeMax: 0.9,
    speedMin: 40,
    speedMax: 130,
    angleMin: 0,
    angleMax: 360,
    gravityX: 0,
    gravityY: 0,
    drag: 0.04,
    turbulence: 18,
    rotationSpeed: 2.0,
    shape: 'spark',
    blendMode: 'lighter',
    sizeStart: 8,
    sizeEnd: 2,
    alphaStart: 0.95,
    alphaEnd: 0,
    colorStart: '#fef08a',
    colorMid: '#38bdf8',
    colorEnd: '#1e3a8a',
    sfxPath: '',
    screenShake: { enabled: false, power: 5, speed: 24, duration: 0.25 },
    screenTint: { enabled: false, color: '#1e3a8a', intensity: 0.25, duration: 1.0 },
    screenFlash: { enabled: false, color: '#ffffff', intensity: 0.35, duration: 0.16 },
    transferEffect: { style: 'none', duration: 0.6, color: '#080d1a' },
  };
}

export const ParticleSystemTab: React.FC<ParticleSystemTabProps> = ({
  particleSystem,
  activeMapName,
  activeMapWeatherId,
  onChange,
  onAssignMapWeather,
  onSaveProject,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ParticlePresetCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(
    particleSystem.presets[0]?.id ?? ''
  );
  const [inspectorTab, setInspectorTab] = useState<'emitter' | 'visual' | 'screenfx'>('emitter');
  const [continuousPlay, setContinuousPlay] = useState<boolean>(true);
  const [showActorDummy, setShowActorDummy] = useState<boolean>(true);
  const [emitterPos, setEmitterPos] = useState<{ x: number; y: number }>({ x: 320, y: 225 });
  const [liveCount, setLiveCount] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeRef = useRef<ParticleRuntime>(new ParticleRuntime());
  const draggingRef = useRef<boolean>(false);

  const filteredPresets = useMemo(
    () =>
      categoryFilter === 'all'
        ? particleSystem.presets
        : particleSystem.presets.filter((p) => p.category === categoryFilter),
    [particleSystem.presets, categoryFilter]
  );

  const activePreset = useMemo(
    () =>
      particleSystem.presets.find((p) => p.id === selectedId) ??
      particleSystem.presets[0] ??
      null,
    [particleSystem.presets, selectedId]
  );

  const activePresetRef = useRef<ParticlePresetConfig | null>(activePreset);
  activePresetRef.current = activePreset;
  const continuousRef = useRef<boolean>(continuousPlay);
  continuousRef.current = continuousPlay;
  const emitterPosRef = useRef<{ x: number; y: number }>(emitterPos);
  emitterPosRef.current = emitterPos;
  const showActorRef = useRef<boolean>(showActorDummy);
  showActorRef.current = showActorDummy;

  const updateSelectedPreset = (updater: (p: ParticlePresetConfig) => ParticlePresetConfig) => {
    if (!activePreset) return;
    const updated = updater(activePreset);
    onChange({
      ...particleSystem,
      presets: particleSystem.presets.map((p) => (p.id === activePreset.id ? updated : p)),
    });
  };

  // Trigger preset preview cleanly whenever user clicks Play or selects another preset
  const firePreviewBurst = (preset: ParticlePresetConfig | null, x?: number, y?: number) => {
    if (!preset) return;
    const rt = runtimeRef.current;
    const cx = x ?? emitterPosRef.current.x;
    const cy = y ?? emitterPosRef.current.y;
    rt.triggerPreset(preset, cx, cy, 640, 420, {
      continuousLoop: false,
      skipTransfer: preset.category !== 'transfer',
    });
    if (preset.sfxPath) {
      webAudioManager.playSfx(preset.sfxPath, 0.8);
    }
  };

  useEffect(() => {
    const rt = runtimeRef.current;
    rt.clear();
    if (activePreset && (activePreset.loop || activePreset.emitterMode === 'area_fullscreen')) {
      if (activePreset.emitterMode === 'area_fullscreen') {
        rt.prewarmWeather(activePreset, 640, 420);
      } else {
        rt.triggerPreset(activePreset, emitterPosRef.current.x, emitterPosRef.current.y, 640, 420, {
          skipTransfer: true,
        });
      }
    } else if (activePreset) {
      rt.triggerPreset(activePreset, emitterPosRef.current.x, emitterPosRef.current.y, 640, 420, {
        skipTransfer: activePreset.category !== 'transfer',
      });
    }
  }, [activePreset?.id]);

  // Live 60fps preview loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let streamAccum = 0;
    let frameCounter = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const rt = runtimeRef.current;
      const preset = activePresetRef.current;
      const isContinuous = continuousRef.current;
      const { x: ex, y: ey } = emitterPosRef.current;

      // Keep continuous stream feeding when looping is active
      let weatherArg: ParticlePresetConfig | null = null;
      if (preset && isContinuous) {
        if (preset.emitterMode === 'area_fullscreen' || preset.loop) {
          if (preset.emitterMode === 'area_fullscreen') {
            weatherArg = preset;
          } else if (rt.particles.length < preset.maxParticles && preset.emissionRate > 0) {
            streamAccum += preset.emissionRate * dt;
            if (streamAccum >= 1) {
              streamAccum = 0;
              rt.triggerPreset(
                { ...preset, burstCount: 1, screenShake: { ...preset.screenShake, enabled: false }, screenFlash: { ...preset.screenFlash, enabled: false }, screenTint: { ...preset.screenTint, enabled: false }, transferEffect: { ...preset.transferEffect, style: 'none' } },
                ex,
                ey,
                640,
                420,
                { continuousLoop: false, skipTransfer: true }
              );
            }
          }
        }
      }

      rt.update(dt, 640, 420, weatherArg);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const w = 640;
        const h = 420;
        const shake = rt.getShakeOffset();

        ctx.save();
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, w, h);
        ctx.translate(shake.x, shake.y);

        // Reference tile grid (32px)
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= w; gx += 32) {
          ctx.beginPath();
          ctx.moveTo(gx + 0.5, 0);
          ctx.lineTo(gx + 0.5, h);
          ctx.stroke();
        }
        for (let gy = 0; gy <= h; gy += 32) {
          ctx.beginPath();
          ctx.moveTo(0, gy + 0.5);
          ctx.lineTo(w, gy + 0.5);
          ctx.stroke();
        }

        // Subtle scene props silhouette for scale context
        if (showActorRef.current) {
          ctx.fillStyle = 'rgba(30, 41, 59, 0.7)';
          ctx.fillRect(ex - 20, ey + 14, 40, 10);
          // Hero dummy silhouette
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.5;
          ctx.fillRect(ex - 12, ey - 14, 24, 28);
          ctx.strokeRect(ex - 12, ey - 14, 24, 28);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(ex - 7, ey - 9, 5, 5);
          ctx.fillRect(ex + 2, ey - 9, 5, 5);
        }

        // Emitter crosshair
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(4, preset?.spawnRadius ?? 8), 0, Math.PI * 2);
        ctx.stroke();

        rt.renderWorldParticles(ctx);
        if (preset?.emitLight) {
          const glowCol = preset.lightColor || preset.colorStart || '#fb923c';
          const rad = Math.max(24, preset.lightRadius || 90);
          const intensity = Math.max(0.1, Math.min(1.5, preset.lightIntensity ?? 0.6));
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const grad = ctx.createRadialGradient(ex, ey, 4, ex, ey, rad);
          grad.addColorStop(0, glowCol);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = Math.min(0.45, intensity * 0.35);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ex, ey, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        rt.renderScreenParticles(ctx);
        ctx.restore();

        rt.renderScreenOverlays(ctx, w, h);
      }

      frameCounter++;
      if (frameCounter % 6 === 0) {
        setLiveCount(rt.particles.length);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasPointer = (e: React.MouseEvent<HTMLCanvasElement>, fireBurst: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 640);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 420);
    setEmitterPos({ x: Math.max(0, Math.min(640, x)), y: Math.max(0, Math.min(420, y)) });
    if (fireBurst && activePreset) {
      firePreviewBurst(activePreset, x, y);
    }
  };

  const handleAddPreset = () => {
    const next = createBlankPreset(particleSystem.presets.length + 1);
    onChange({ ...particleSystem, presets: [...particleSystem.presets, next] });
    setSelectedId(next.id);
    setCategoryFilter('all');
  };

  const handleDuplicatePreset = (preset: ParticlePresetConfig) => {
    const copy: ParticlePresetConfig = {
      ...JSON.parse(JSON.stringify(preset)),
      id: `${preset.id}_${Date.now().toString(36).slice(-3)}`,
      name: `${preset.name} (Copy)`,
    };
    onChange({ ...particleSystem, presets: [...particleSystem.presets, copy] });
    setSelectedId(copy.id);
  };

  const handleDeletePreset = (id: string) => {
    if (particleSystem.presets.length <= 1) return;
    const remaining = particleSystem.presets.filter((p) => p.id !== id);
    onChange({
      ...particleSystem,
      presets: remaining,
      activeWeatherPresetId:
        particleSystem.activeWeatherPresetId === id ? '' : particleSystem.activeWeatherPresetId,
      transferPresetId:
        particleSystem.transferPresetId === id
          ? remaining[0]?.id ?? ''
          : particleSystem.transferPresetId,
    });
    if (selectedId === id && remaining[0]) {
      setSelectedId(remaining[0].id);
    }
  };

  const weatherOptions = mergeWeatherPresets(particleSystem.presets).filter(
    (p) => p.category === 'weather' || p.emitterMode === 'area_fullscreen'
  );
  const transferOptions = particleSystem.presets.filter(
    (p) => p.transferEffect.style !== 'none' || p.category === 'transfer'
  );

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-[#080D1A] text-slate-100">
      {/* LEFT SIDEBAR: PRESET LIBRARY & SCENE BINDINGS */}
      <aside className="flex w-72 shrink-0 flex-col border-r border-slate-800 bg-[#131B2E]">
        <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
          <div>
            <h2 className="text-xs font-semibold text-slate-100">Particle & VFX Library</h2>
            <p className="text-[11px] text-slate-400">
              {particleSystem.presets.length} presets available
            </p>
          </div>
          <div className="flex items-center gap-1">
            {onSaveProject && (
              <button
                type="button"
                onClick={onSaveProject}
                title="Save Particle Library to Project"
                className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
              >
                <Save className="h-3 w-3" />
                Save
              </button>
            )}
            <button
              type="button"
              onClick={handleAddPreset}
              className="flex items-center gap-1 rounded bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-500"
            >
              <Plus className="h-3 w-3" />
              New
            </button>
          </div>
        </div>

        {/* Category Filter Segmented Control */}
        <div className="flex flex-wrap gap-1 border-b border-slate-800 bg-[#0F172A] px-2.5 py-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Preset List */}
        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {filteredPresets.length === 0 ? (
            <div className="rounded border border-dashed border-slate-700 bg-[#0F172A] p-4 text-center text-xs text-slate-400">
              <p className="mb-2.5">No particle presets yet.</p>
              <button
                type="button"
                onClick={handleAddPreset}
                className="inline-flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3 w-3" />
                Create Effect Preset
              </button>
            </div>
          ) : (
            filteredPresets.map((preset) => {
              const selected = activePreset?.id === preset.id;
              return (
                <div
                  key={preset.id}
                  onClick={() => setSelectedId(preset.id)}
                  className={`group flex cursor-pointer items-center justify-between rounded border px-2.5 py-2 text-xs transition-colors ${
                    selected
                      ? 'border-blue-500/70 bg-blue-600/15 text-slate-100'
                      : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-medium">{preset.name}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span>{CATEGORY_LABEL[preset.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {preset.emissionRate > 0 ? `${preset.emissionRate}/s` : `Burst ${preset.burstCount}`}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      title="Duplicate preset"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDuplicatePreset(preset);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-slate-100"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete preset"
                      disabled={particleSystem.presets.length <= 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePreset(preset.id);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-rose-900/50 hover:text-rose-300 disabled:opacity-30"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Scene Weather & Map Transfer Binding */}
        <div className="space-y-3 border-t border-slate-800 bg-[#0F172A] p-3 text-xs">
          <div>
            <label className="mb-1 flex items-center gap-1.5 font-medium text-slate-300">
              <CloudRain className="h-3.5 w-3.5 text-sky-400" />
              Scene Weather ({activeMapName})
            </label>
            <select
              value={activeMapWeatherId}
              onChange={(e) => onAssignMapWeather(e.target.value)}
              className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 text-slate-100"
            >
              <option value="">Clear (No Weather Particles)</option>
              {weatherOptions.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 font-medium text-slate-300">
              <Layers className="h-3.5 w-3.5 text-cyan-400" />
              Map Transfer Transition VFX
            </label>
            <select
              value={particleSystem.transferPresetId}
              onChange={(e) =>
                onChange({ ...particleSystem, transferPresetId: e.target.value })
              }
              className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 text-slate-100"
            >
              <option value="">Default Fade Only</option>
              {transferOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.transferEffect.style})
                </option>
              ))}
            </select>
          </div>
        </div>
      </aside>

      {/* CENTER DOMINANT STAGE: LIVE CANVAS PREVIEW */}
      <main className="flex min-w-0 flex-1 flex-col bg-[#080D1A]">
        {/* Stage Playback Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0F172A] px-4 py-2.5 text-xs">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-100">
              {activePreset ? activePreset.name : 'No Preset Selected'}
            </h3>
            <p className="truncate text-[11px] text-slate-400">
              {activePreset?.description || 'Click or drag inside the viewport to spawn and reposition particles.'}
            </p>
          </div>

          {activePreset && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => firePreviewBurst(activePreset)}
                className="flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-500"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Trigger Effect
              </button>

              <button
                type="button"
                onClick={() => setContinuousPlay((v) => !v)}
                className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 font-medium transition-colors ${
                  continuousPlay
                    ? 'border-emerald-500/40 bg-emerald-600/20 text-emerald-300'
                    : 'border-slate-700 bg-[#131B2E] text-slate-300 hover:bg-slate-800'
                }`}
              >
                {continuousPlay ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {continuousPlay ? 'Stream On' : 'Stream Off'}
              </button>

              <button
                type="button"
                onClick={() => runtimeRef.current.clear()}
                className="flex items-center gap-1 rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 text-slate-300 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Live Canvas Container */}
        <div className="flex flex-1 flex-col items-center justify-center p-5 overflow-auto">
          <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#070B14] shadow-2xl">
            <canvas
              ref={canvasRef}
              width={640}
              height={420}
              onMouseDown={(e) => {
                draggingRef.current = true;
                handleCanvasPointer(e, true);
              }}
              onMouseMove={(e) => {
                if (draggingRef.current) handleCanvasPointer(e, false);
              }}
              onMouseUp={() => {
                draggingRef.current = false;
              }}
              onMouseLeave={() => {
                draggingRef.current = false;
              }}
              className="block max-h-[calc(100vh-230px)] max-w-full cursor-crosshair object-contain"
            />
          </div>

          <div className="mt-3 flex w-full max-w-[640px] flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span>Particles: {liveCount}</span>
              <span aria-hidden="true">·</span>
              <span>
                Origin: ({emitterPos.x}, {emitterPos.y})
              </span>
              {activePreset && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>ID: {activePreset.id}</span>
                </>
              )}
            </div>
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showActorDummy}
                onChange={(e) => setShowActorDummy(e.target.checked)}
                className="accent-blue-500"
              />
              Show Character Reference
            </label>
          </div>
        </div>
      </main>

      {/* RIGHT INSPECTOR PANEL */}
      {activePreset && (
        <aside className="flex w-[360px] shrink-0 flex-col border-l border-slate-800 bg-[#131B2E] text-xs">
          {/* Inspector Sub-Tabs */}
          <div className="grid grid-cols-3 border-b border-slate-800 bg-[#0F172A] p-1.5 gap-1">
            <button
              type="button"
              onClick={() => setInspectorTab('emitter')}
              className={`flex items-center justify-center gap-1 rounded py-1.5 font-medium transition-colors ${
                inspectorTab === 'emitter'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Physics
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('visual')}
              className={`flex items-center justify-center gap-1 rounded py-1.5 font-medium transition-colors ${
                inspectorTab === 'visual'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Appearance
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('screenfx')}
              className={`flex items-center justify-center gap-1 rounded py-1.5 font-medium transition-colors ${
                inspectorTab === 'screenfx'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              Screen FX
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {inspectorTab === 'emitter' && (
              <>
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-slate-400">Effect Name</label>
                      <input
                        type="text"
                        value={activePreset.name}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({ ...p, name: e.target.value }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Category</label>
                      <select
                        value={activePreset.category}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            category: e.target.value as ParticlePresetCategory,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-slate-100"
                      >
                        <option value="fire">Fire / Ember</option>
                        <option value="magic">Magic Spell</option>
                        <option value="shake">Screen Shake</option>
                        <option value="tint">Screen Tint</option>
                        <option value="transfer">Transfer Map</option>
                        <option value="weather">Weather</option>
                        <option value="custom">Custom</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-slate-400">Emitter Mode</label>
                    <select
                      value={activePreset.emitterMode}
                      onChange={(e) =>
                        updateSelectedPreset((p) => ({
                          ...p,
                          emitterMode: e.target.value as ParticleEmitterMode,
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="point">Point / Torch Emitter</option>
                      <option value="ring">Radial Ring Burst</option>
                      <option value="directional_cone">Directional Cone</option>
                      <option value="area_fullscreen">Fullscreen Weather / Ambient</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-800 pt-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-slate-400">Emission Rate (/s)</label>
                      <input
                        type="number"
                        min={0}
                        max={400}
                        value={activePreset.emissionRate}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            emissionRate: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Instant Burst Count</label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={activePreset.burstCount}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            burstCount: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-slate-400">Spawn Radius</label>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={activePreset.spawnRadius}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            spawnRadius: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Duration (s)</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.1}
                        max={30}
                        value={activePreset.duration}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            duration: Math.max(0.1, Number(e.target.value) || 0.5),
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <label className="mt-5 flex items-center gap-1.5 text-slate-200">
                      <input
                        type="checkbox"
                        checked={activePreset.loop}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({ ...p, loop: e.target.checked }))
                        }
                        className="accent-blue-500"
                      />
                      Loop
                    </label>
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-800 pt-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-slate-400">Lifetime Min (s)</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0.05}
                        value={activePreset.lifetimeMin}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            lifetimeMin: Math.max(0.05, Number(e.target.value) || 0.1),
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Lifetime Max (s)</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0.05}
                        value={activePreset.lifetimeMax}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            lifetimeMax: Math.max(0.05, Number(e.target.value) || 0.2),
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Speed Min (px/s)</label>
                      <input
                        type="number"
                        value={activePreset.speedMin}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            speedMin: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Speed Max (px/s)</label>
                      <input
                        type="number"
                        value={activePreset.speedMax}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            speedMax: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-slate-400">
                      <span>Spread Angles (deg)</span>
                      <div className="flex gap-1">
                        {[
                          { label: 'Up', a: -110, b: -70 },
                          { label: 'Down', a: 80, b: 105 },
                          { label: '360°', a: 0, b: 360 },
                        ].map((d) => (
                          <button
                            key={d.label}
                            type="button"
                            onClick={() =>
                              updateSelectedPreset((p) => ({ ...p, angleMin: d.a, angleMax: d.b }))
                            }
                            className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        value={activePreset.angleMin}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            angleMin: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                      <input
                        type="number"
                        value={activePreset.angleMax}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            angleMax: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-slate-400">Gravity X</label>
                      <input
                        type="number"
                        value={activePreset.gravityX}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            gravityX: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Gravity Y</label>
                      <input
                        type="number"
                        value={activePreset.gravityY}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            gravityY: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Turbulence</label>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={activePreset.turbulence}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            turbulence: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Drag (0-0.9)</label>
                      <input
                        type="number"
                        step={0.01}
                        min={0}
                        max={0.95}
                        value={activePreset.drag}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            drag: Math.max(0, Math.min(0.95, Number(e.target.value) || 0)),
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {inspectorTab === 'visual' && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-slate-400">Particle Shape</label>
                    <select
                      value={activePreset.shape}
                      onChange={(e) =>
                        updateSelectedPreset((p) => ({
                          ...p,
                          shape: e.target.value as ParticleShape,
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-slate-100"
                    >
                      {SHAPES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Blend Mode</label>
                    <select
                      value={activePreset.blendMode}
                      onChange={(e) =>
                        updateSelectedPreset((p) => ({
                          ...p,
                          blendMode: e.target.value as ParticleBlendMode,
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-slate-100"
                    >
                      <option value="lighter">Additive Glow</option>
                      <option value="normal">Standard Alpha</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 border-t border-slate-800 pt-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Size Start (px)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0.5}
                      value={activePreset.sizeStart}
                      onChange={(e) =>
                        updateSelectedPreset((p) => ({
                          ...p,
                          sizeStart: Math.max(0.5, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Size End (px)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      value={activePreset.sizeEnd}
                      onChange={(e) =>
                        updateSelectedPreset((p) => ({
                          ...p,
                          sizeEnd: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Alpha Start ({Math.round(activePreset.alphaStart * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activePreset.alphaStart}
                      onChange={(e) =>
                        updateSelectedPreset((p) => ({
                          ...p,
                          alphaStart: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Alpha End ({Math.round(activePreset.alphaEnd * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activePreset.alphaEnd}
                      onChange={(e) =>
                        updateSelectedPreset((p) => ({
                          ...p,
                          alphaEnd: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>

                {/* 3-Stop Color Ramp */}
                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <label className="block font-medium text-slate-300">
                    3-Stop Lifetime Color Ramp
                  </label>
                  <div
                    className="h-3 w-full rounded border border-slate-700"
                    style={{
                      background: `linear-gradient(to right, ${activePreset.colorStart}, ${activePreset.colorMid}, ${activePreset.colorEnd})`,
                    }}
                  />
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-400">Birth</span>
                      <input
                        type="color"
                        value={activePreset.colorStart}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({ ...p, colorStart: e.target.value }))
                        }
                        className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-400">Mid</span>
                      <input
                        type="color"
                        value={activePreset.colorMid}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({ ...p, colorMid: e.target.value }))
                        }
                        className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-400">Fade Out</span>
                      <input
                        type="color"
                        value={activePreset.colorEnd}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({ ...p, colorEnd: e.target.value }))
                        }
                        className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                      />
                    </div>
                  </div>
                </div>

                {/* 2D Light Emission */}
                <div className="space-y-2.5 border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 font-medium text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(activePreset.emitLight)}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            emitLight: e.target.checked,
                            lightColor: p.lightColor || p.colorStart,
                            lightRadius: p.lightRadius || 85,
                            lightIntensity: p.lightIntensity ?? 0.6,
                          }))
                        }
                        className="accent-amber-500"
                      />
                      Emit 2D Light (Lightmap Glow)
                    </label>
                  </div>
                  {activePreset.emitLight && (
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="mb-1 block text-[11px] text-slate-400">Light Color</span>
                        <input
                          type="color"
                          value={activePreset.lightColor || activePreset.colorStart}
                          onChange={(e) =>
                            updateSelectedPreset((p) => ({ ...p, lightColor: e.target.value }))
                          }
                          className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                        />
                      </div>
                      <div>
                        <span className="mb-1 block text-[11px] text-slate-400">Radius (px)</span>
                        <input
                          type="number"
                          min={16}
                          max={320}
                          value={activePreset.lightRadius ?? 85}
                          onChange={(e) =>
                            updateSelectedPreset((p) => ({
                              ...p,
                              lightRadius: Math.max(16, Number(e.target.value) || 85),
                            }))
                          }
                          className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-slate-100"
                        />
                      </div>
                      <div>
                        <span className="mb-1 block text-[11px] text-slate-400">Intensity</span>
                        <input
                          type="number"
                          step={0.05}
                          min={0.1}
                          max={1.5}
                          value={activePreset.lightIntensity ?? 0.6}
                          onChange={(e) =>
                            updateSelectedPreset((p) => ({
                              ...p,
                              lightIntensity: Math.max(
                                0.1,
                                Math.min(1.5, Number(e.target.value) || 0.6)
                              ),
                            }))
                          }
                          className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-slate-100"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Linked SFX */}
                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <label className="block font-medium text-slate-300">Linked Sound Effect</label>
                  <div className="flex items-center gap-2">
                    <select
                      value={activePreset.sfxPath ?? ''}
                      onChange={(e) =>
                        updateSelectedPreset((p) => ({ ...p, sfxPath: e.target.value }))
                      }
                      className="flex-1 rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-slate-100"
                    >
                      {SFX_PRESETS.map((s) => (
                        <option key={s || 'none'} value={s}>
                          {s ? s.split('/').pop() : 'None (Silent)'}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!activePreset.sfxPath}
                      onClick={() => activePreset.sfxPath && webAudioManager.playSfx(activePreset.sfxPath)}
                      className="flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-600/20 px-2.5 py-1.5 text-emerald-300 hover:bg-emerald-600/30 disabled:opacity-40"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Test
                    </button>
                  </div>
                </div>
              </>
            )}

            {inspectorTab === 'screenfx' && (
              <>
                {/* Screen Shake */}
                <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                  <div className="mb-2.5 flex items-center justify-between">
                    <label className="flex items-center gap-2 font-semibold text-slate-200">
                      <input
                        type="checkbox"
                        checked={activePreset.screenShake.enabled}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenShake: { ...p.screenShake, enabled: e.target.checked },
                          }))
                        }
                        className="accent-blue-500"
                      />
                      Camera Screen Shake
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        runtimeRef.current.triggerShake(
                          activePreset.screenShake.power,
                          activePreset.screenShake.speed,
                          activePreset.screenShake.duration
                        )
                      }
                      className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-800"
                    >
                      Test Shake
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Power (px)</label>
                      <input
                        type="number"
                        min={0}
                        max={48}
                        value={activePreset.screenShake.power}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenShake: {
                              ...p.screenShake,
                              power: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Speed</label>
                      <input
                        type="number"
                        min={4}
                        max={60}
                        value={activePreset.screenShake.speed}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenShake: {
                              ...p.screenShake,
                              speed: Math.max(4, Number(e.target.value) || 12),
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Duration (s)</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0.05}
                        value={activePreset.screenShake.duration}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenShake: {
                              ...p.screenShake,
                              duration: Math.max(0.05, Number(e.target.value) || 0.2),
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Screen Tint */}
                <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                  <div className="mb-2.5 flex items-center justify-between">
                    <label className="flex items-center gap-2 font-semibold text-slate-200">
                      <input
                        type="checkbox"
                        checked={activePreset.screenTint.enabled}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenTint: { ...p.screenTint, enabled: e.target.checked },
                          }))
                        }
                        className="accent-blue-500"
                      />
                      Screen Tint Overlay
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        runtimeRef.current.triggerTint(
                          activePreset.screenTint.color,
                          activePreset.screenTint.intensity,
                          activePreset.screenTint.duration
                        )
                      }
                      className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-800"
                    >
                      Test Tint
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Color</label>
                      <input
                        type="color"
                        value={activePreset.screenTint.color}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenTint: { ...p.screenTint, color: e.target.value },
                          }))
                        }
                        className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Intensity</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={0.95}
                        value={activePreset.screenTint.intensity}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenTint: {
                              ...p.screenTint,
                              intensity: Math.max(0, Math.min(0.95, Number(e.target.value) || 0)),
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Hold (s)</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.1}
                        value={activePreset.screenTint.duration}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenTint: {
                              ...p.screenTint,
                              duration: Math.max(0.1, Number(e.target.value) || 0.5),
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Screen Flash */}
                <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                  <div className="mb-2.5 flex items-center justify-between">
                    <label className="flex items-center gap-2 font-semibold text-slate-200">
                      <input
                        type="checkbox"
                        checked={activePreset.screenFlash.enabled}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenFlash: { ...p.screenFlash, enabled: e.target.checked },
                          }))
                        }
                        className="accent-blue-500"
                      />
                      Impact Screen Flash
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        runtimeRef.current.triggerFlash(
                          activePreset.screenFlash.color,
                          activePreset.screenFlash.intensity,
                          activePreset.screenFlash.duration
                        )
                      }
                      className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-800"
                    >
                      Test Flash
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Color</label>
                      <input
                        type="color"
                        value={activePreset.screenFlash.color}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenFlash: { ...p.screenFlash, color: e.target.value },
                          }))
                        }
                        className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Alpha</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={1}
                        value={activePreset.screenFlash.intensity}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenFlash: {
                              ...p.screenFlash,
                              intensity: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Fade (s)</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0.05}
                        value={activePreset.screenFlash.duration}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            screenFlash: {
                              ...p.screenFlash,
                              duration: Math.max(0.05, Number(e.target.value) || 0.15),
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Map Transfer Transition */}
                <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                      <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                      Map Transfer Effect
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const style =
                          activePreset.transferEffect.style === 'none'
                            ? 'iris_vortex'
                            : activePreset.transferEffect.style;
                        runtimeRef.current.triggerTransferOnly(
                          style,
                          activePreset.transferEffect.color,
                          activePreset.transferEffect.duration
                        );
                        runtimeRef.current.triggerPreset(
                          activePreset,
                          emitterPosRef.current.x,
                          emitterPosRef.current.y,
                          640,
                          420,
                          { skipTransfer: true }
                        );
                      }}
                      className="rounded border border-cyan-500/40 bg-cyan-600/20 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-600/30"
                    >
                      Test Transfer
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Transition Curtain Style
                      </label>
                      <select
                        value={activePreset.transferEffect.style}
                        onChange={(e) =>
                          updateSelectedPreset((p) => ({
                            ...p,
                            transferEffect: {
                              ...p.transferEffect,
                              style: e.target.value as ParticlePresetConfig['transferEffect']['style'],
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 text-slate-100"
                      >
                        <option value="none">None</option>
                        <option value="iris_vortex">Iris Vortex Portal</option>
                        <option value="fade_black">Fade Curtain (Custom Color)</option>
                        <option value="fade_white">Fade White Flash</option>
                        <option value="portal_flash">Radial Portal Bloom</option>
                        <option value="pixel_wipe">Vertical Pixel Wipe</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">
                          Duration (s)
                        </label>
                        <input
                          type="number"
                          step={0.05}
                          min={0.2}
                          value={activePreset.transferEffect.duration}
                          onChange={(e) =>
                            updateSelectedPreset((p) => ({
                              ...p,
                              transferEffect: {
                                ...p.transferEffect,
                                duration: Math.max(0.2, Number(e.target.value) || 0.6),
                              },
                            }))
                          }
                          className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">
                          Curtain Color
                        </label>
                        <input
                          type="color"
                          value={activePreset.transferEffect.color}
                          onChange={(e) =>
                            updateSelectedPreset((p) => ({
                              ...p,
                              transferEffect: { ...p.transferEffect, color: e.target.value },
                            }))
                          }
                          className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
