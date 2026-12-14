import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  FileCode2,
  Film,
  Flame,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  SkipBack,
  SkipForward,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AnimationClipMeta,
  AnimationFrameEvent,
  AnimationLayerBlendMode,
  AnimationLayerConfig,
  AnimationLayerSlot,
  AnimationPosition,
  AnimationVfxCueConfig,
  FrameBoxRect,
  HitboxCueConfig,
  HitboxShape,
  ParticlePresetConfig,
  Sprite2DAsset,
  VfxFlashScope,
} from '../types/engine';
import { webAudioManager } from '../utils/audioManager';
import { apiFetch, fetchAuthenticatedObjectUrl } from '../utils/apiClient';
import {
  ANIMATION_BLEND_MODES,
  ANIMATION_LAYER_SLOTS,
  MAX_ANIMATION_LAYERS,
  RuntimeLayerState,
  createRuntimeLayerStates,
  stepRuntimeLayerStates,
  toCanvasCompositeOperation,
} from '../utils/combatSystem';
import { ParticleRuntime } from '../utils/particleEngine';
import {
  exportClipToRpgMakerMv,
  normalizeHueDegrees,
  parseRpgMakerMvAnimations,
} from '../utils/mvAnimationCompat';
import { BUILT_IN_VFX_SHEETS } from '../data/builtInVisualAssets';
import { TargetFilterEditor } from './TargetFilterEditor';

interface SpriteAnimationEditorProps {
  activeFolderName: string;
  sprite: Sprite2DAsset;
  clips: AnimationClipMeta[];
  particlePresets: ParticlePresetConfig[];
  onChangeClips: (next: AnimationClipMeta[]) => void;
  onUpdateSprite: (patch: Partial<Sprite2DAsset>) => void;
}

type InspectorSubTab = 'frames' | 'hitboxes' | 'layers' | 'vfx';

const MV_POSITIONS: AnimationPosition[] = ['Head', 'Center', 'Feet', 'Screen'];
const VFX_FLASH_SCOPES: VfxFlashScope[] = ['None', 'Target', 'Screen', 'HideTarget'];

const SAMPLE_MV_ANIMATION_JSON = JSON.stringify(
  {
    id: 1,
    name: 'Crimson Cross Slash',
    position: 1,
    animation1Name: 'SlashPhysical',
    animation1Hue: 25,
    frames: [[], [], [], [], [], [], [], []],
    timings: [
      {
        frame: 1,
        flashScope: 3,
        flashColor: [255, 255, 255, 180],
        flashDuration: 6,
        se: { name: 'dash', volume: 75, pitch: 115, pan: 0 },
      },
      {
        frame: 3,
        flashScope: 1,
        flashColor: [255, 96, 64, 220],
        flashDuration: 8,
        se: { name: 'slash', volume: 90, pitch: 105, pan: 0 },
      },
      {
        frame: 5,
        flashScope: 2,
        flashColor: [255, 220, 140, 140],
        flashDuration: 10,
        se: { name: 'fire_cast', volume: 85, pitch: 95, pan: 0 },
      },
    ],
  },
  null,
  2
);

const SFX_CHOICES = [
  '',
  'assets/audio/sfx/slash.wav',
  'assets/audio/sfx/hit.wav',
  'assets/audio/sfx/dash.wav',
  'assets/audio/sfx/fire_cast.wav',
  'assets/audio/sfx/fireball.wav',
  'assets/audio/sfx/heal.wav',
  'assets/audio/sfx/coin.wav',
  'assets/audio/sfx/roar.wav',
  'assets/audio/sfx/chime.wav',
];

export const SpriteAnimationEditor: React.FC<SpriteAnimationEditorProps> = ({
  activeFolderName,
  sprite,
  clips,
  particlePresets,
  onChangeClips,
  onUpdateSprite,
}) => {
  const [selectedClipId, setSelectedClipId] = useState<string>(
    () => clips.find((c) => c.spriteId === sprite.id)?.clipId ?? clips[0]?.clipId ?? ''
  );
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [animElapsed, setAnimElapsed] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [boxTool, setBoxTool] = useState<'hitbox' | 'hurtbox'>('hitbox');
  const [inspectorTab, setInspectorTab] = useState<InspectorSubTab>('frames');
  const [selectedCueId, setSelectedCueId] = useState<string>('');
  const [selectedVfxCueId, setSelectedVfxCueId] = useState<string>('');
  const [layerStates, setLayerStates] = useState<RuntimeLayerState[]>([]);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [showTargetDummy, setShowTargetDummy] = useState<boolean>(true);
  const [previewMuted, setPreviewMuted] = useState<boolean>(false);
  const [vfxTick, setVfxTick] = useState<number>(0);
  const [mvModalOpen, setMvModalOpen] = useState<boolean>(false);
  const [mvJsonInput, setMvJsonInput] = useState<string>(SAMPLE_MV_ANIMATION_JSON);
  const [mvStatus, setMvStatus] = useState<string>('');
  const [timelineZoom, setTimelineZoom] = useState<number>(1);
  const [dragRect, setDragRect] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetImgRef = useRef<HTMLImageElement | null>(null);
  const vfxRuntimeRef = useRef<ParticleRuntime>(new ParticleRuntime());
  const targetFlashRef = useRef<{ color: string; alpha: number; duration: number; age: number }>({
    color: '#ffffff',
    alpha: 0,
    duration: 0.15,
    age: 0,
  });
  const triggeredVfxIdsRef = useRef<Set<string>>(new Set());
  const triggeredHitboxIdsRef = useRef<Set<string>>(new Set());
  const [sheetLoadedToken, setSheetLoadedToken] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeClip = useMemo(
    () => clips.find((c) => c.clipId === selectedClipId) ?? clips[0] ?? null,
    [clips, selectedClipId]
  );

  // Keep selected clip synced when user switches sprites
  useEffect(() => {
    const match = clips.find((c) => c.spriteId === sprite.id);
    if (match && activeClip?.spriteId !== sprite.id) {
      setSelectedClipId(match.clipId);
      setCurrentFrame(match.startFrame);
      setAnimElapsed(0);
    }
  }, [sprite.id, clips, activeClip?.spriteId]);

  const sheetPath = activeClip?.sheetPath || sprite.sheetUrl || '';

  useEffect(() => {
    let cancelled = false;
    if (!sheetPath) {
      sheetImgRef.current = null;
      setSheetLoadedToken((t) => t + 1);
      return;
    }
    const load = async () => {
      const resolvedSrc = sheetPath.startsWith('assets/')
        ? await fetchAuthenticatedObjectUrl(
            `/api/projects/${encodeURIComponent(activeFolderName)}/${sheetPath}`,
            true
          )
        : sheetPath;
      if (cancelled || !resolvedSrc) {
        if (!cancelled) {
          sheetImgRef.current = null;
          setSheetLoadedToken((t) => t + 1);
        }
        return;
      }
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        sheetImgRef.current = img;
        setSheetLoadedToken((t) => t + 1);
      };
      img.onerror = () => {
        if (cancelled) return;
        sheetImgRef.current = null;
        setSheetLoadedToken((t) => t + 1);
      };
      img.src = resolvedSrc;
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [sheetPath, activeFolderName]);

  const frameW = Math.max(8, activeClip?.frameWidth || sprite.frameWidth || 32);
  const frameH = Math.max(8, activeClip?.frameHeight || sprite.frameHeight || 32);
  const cols = Math.max(1, activeClip?.columns || sprite.columns || 4);
  const rows = Math.max(1, activeClip?.rows || sprite.rows || 2);
  const startFrame = activeClip?.startFrame ?? 0;
  const endFrame = Math.max(startFrame, activeClip?.endFrame ?? 3);
  const fps = Math.max(1, activeClip?.fps || 6);
  const totalFramesCount = Math.max(1, endFrame - startFrame + 1);
  const clipDuration = totalFramesCount / fps;

  const layers = activeClip?.layers ?? [];
  const hitboxCues = activeClip?.hitboxCues ?? [];
  const vfxCues = activeClip?.vfxCues ?? [];

  const adjustTimelineZoom = (next: number) => {
    setTimelineZoom(Math.max(1, Math.min(8, Number(next.toFixed(2)))));
  };

  const handleScrubTimeline = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = Number((ratio * Math.max(0.05, clipDuration)).toFixed(3));
    setAnimElapsed(targetTime);
    setCurrentFrame(
      Math.min(endFrame, startFrame + Math.floor(targetTime * fps))
    );
    setIsPlaying(false);
  };

  const rulerSubTicks = useMemo(() => {
    const dur = Math.max(0.05, clipDuration);
    const step = timelineZoom >= 4 ? 0.02 : timelineZoom >= 2 ? 0.05 : 0.1;
    const ticks: { time: number; pct: number; major: boolean }[] = [];
    const count = Math.min(250, Math.floor(dur / step));
    for (let i = 0; i <= count; i++) {
      const t = Number((i * step).toFixed(3));
      const pct = Math.min(100, (t / dur) * 100);
      const major = i % 5 === 0;
      ticks.push({ time: t, pct, major });
    }
    return ticks;
  }, [clipDuration, timelineZoom]);

  const renderTimelineZoomControls = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-[#0B1120] px-2.5 py-1.5 text-[11px]">
      <div className="flex items-center gap-1.5">
        <span className="font-medium text-slate-300">Timeline Zoom</span>
        <button
          type="button"
          title="Zoom Out Timeline"
          onClick={() => adjustTimelineZoom(timelineZoom <= 2 ? timelineZoom - 0.5 : timelineZoom - 1)}
          disabled={timelineZoom <= 1}
          className="rounded border border-slate-700 bg-[#131B2E] p-1 text-slate-300 hover:text-white disabled:opacity-40"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <input
          type="range"
          min={1}
          max={8}
          step={0.25}
          value={timelineZoom}
          onChange={(e) => adjustTimelineZoom(Number(e.target.value))}
          aria-label="Timeline zoom level"
          className="w-20 accent-sky-500"
        />
        <button
          type="button"
          title="Zoom In Timeline"
          onClick={() => adjustTimelineZoom(timelineZoom < 2 ? timelineZoom + 0.5 : timelineZoom + 1)}
          disabled={timelineZoom >= 8}
          className="rounded border border-slate-700 bg-[#131B2E] p-1 text-slate-300 hover:text-white disabled:opacity-40"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <span className="w-10 text-center font-mono font-semibold tabular-nums text-sky-300">
          {timelineZoom.toFixed(timelineZoom % 1 === 0 ? 0 : 1)}x
        </span>
      </div>
      <div className="flex items-center gap-1">
        {[1, 2, 4, 8].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => adjustTimelineZoom(preset)}
            className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
              Math.abs(timelineZoom - preset) < 0.05
                ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-[#131B2E] text-slate-400 hover:text-white'
            }`}
          >
            {preset}x
          </button>
        ))}
        <button
          type="button"
          title="Reset Timeline Zoom"
          onClick={() => setTimelineZoom(1)}
          className="rounded border border-slate-700 bg-[#131B2E] p-1 text-slate-400 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
        <span className="ml-1 font-mono tabular-nums text-slate-400">
          {animElapsed.toFixed(2)}s / {clipDuration.toFixed(2)}s
        </span>
      </div>
    </div>
  );

  const renderPrecisionTimeRuler = () => (
    <div
      onClick={handleScrubTimeline}
      title="Click anywhere to scrub timeline to sub-frame precision"
      className="relative h-6 cursor-crosshair select-none border-b border-slate-800 bg-slate-950/90"
    >
      {rulerSubTicks.map((tk, i) => (
        <div
          key={i}
          style={{ left: `${tk.pct}%` }}
          className="pointer-events-none absolute top-0 bottom-0"
        >
          <div
            className={`w-px ${
              tk.major ? 'h-3.5 bg-slate-500' : 'h-2 bg-slate-700'
            }`}
          />
          {tk.major && (
            <span className="absolute top-2.5 left-0.5 font-mono text-[9px] tabular-nums text-slate-400">
              {tk.time.toFixed(2)}s
            </span>
          )}
        </div>
      ))}
      {Array.from({ length: totalFramesCount }).map((_, idx) => {
        const fLeft = (idx / totalFramesCount) * 100;
        return (
          <div
            key={`f_${idx}`}
            style={{ left: `${fLeft}%` }}
            className="pointer-events-none absolute top-0 border-l border-amber-500/45 pl-0.5 font-mono text-[9px] font-semibold text-amber-300/80"
          >
            F{startFrame + idx}
          </div>
        );
      })}
      <div
        className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-sky-400"
        style={{
          left: `${Math.min(100, (animElapsed / Math.max(0.05, clipDuration)) * 100)}%`,
        }}
      />
    </div>
  );

  const activeCue = useMemo(
    () => hitboxCues.find((c) => c.cueId === selectedCueId) ?? hitboxCues[0] ?? null,
    [hitboxCues, selectedCueId]
  );

  const activeVfxCue = useMemo(
    () => vfxCues.find((v) => v.cueId === selectedVfxCueId) ?? vfxCues[0] ?? null,
    [vfxCues, selectedVfxCueId]
  );

  // Sync runtime layer preview stack whenever clip or layer config updates
  useEffect(() => {
    if (!activeClip) {
      setLayerStates([]);
      return;
    }
    setLayerStates(createRuntimeLayerStates(activeClip));
  }, [activeClip]);

  const patchClip = (patch: Partial<AnimationClipMeta>) => {
    if (!activeClip) return;
    onChangeClips(
      clips.map((c) => (c.clipId === activeClip.clipId ? { ...c, ...patch } : c))
    );
  };

  const currentFrameEvent: AnimationFrameEvent = useMemo(() => {
    const found = activeClip?.frameEvents?.find((fe) => fe.frameIndex === currentFrame);
    return found ?? { frameIndex: currentFrame };
  }, [activeClip, currentFrame]);

  const patchFrameEvent = (patch: Partial<AnimationFrameEvent>) => {
    if (!activeClip) return;
    const existing = activeClip.frameEvents ?? [];
    const idx = existing.findIndex((fe) => fe.frameIndex === currentFrame);
    const merged: AnimationFrameEvent = {
      ...(idx >= 0 ? existing[idx] : { frameIndex: currentFrame }),
      ...patch,
      frameIndex: currentFrame,
    };
    const nextEvents =
      idx >= 0
        ? existing.map((fe, i) => (i === idx ? merged : fe))
        : [...existing, merged].sort((a, b) => a.frameIndex - b.frameIndex);
    patchClip({ frameEvents: nextEvents });
  };

  const canvasSize = 224;

  const getPreviewAnchor = (pos?: AnimationPosition, offXDelta = 0, offYDelta = 0) => {
    const scale = Math.min((canvasSize - 32) / frameW, (canvasSize - 32) / frameH);
    const drawW = frameW * scale;
    const drawH = frameH * scale;
    const offX = (canvasSize - drawW) / 2;
    const offY = (canvasSize - drawH) / 2;
    const targetCenterX = showTargetDummy ? offX + drawW * 0.72 : offX + drawW * 0.5;
    const resolvedPos = pos ?? activeClip?.mvPosition ?? 'Center';
    let ax = targetCenterX;
    let ay = offY + drawH * 0.5;
    if (resolvedPos === 'Head') ay = offY + drawH * 0.2;
    else if (resolvedPos === 'Feet') ay = offY + drawH * 0.85;
    else if (resolvedPos === 'Screen') {
      ax = canvasSize * 0.5;
      ay = canvasSize * 0.5;
    }
    return {
      x: ax + offXDelta,
      y: ay + offYDelta,
      scale,
      drawW,
      drawH,
      offX,
      offY,
    };
  };

  const fireVfxCuePreview = (vc: AnimationVfxCueConfig) => {
    const rt = vfxRuntimeRef.current;
    const anchor = getPreviewAnchor(
      activeClip?.mvPosition,
      vc.particleOffsetX ?? 0,
      vc.particleOffsetY ?? 0
    );
    if (vc.particlePresetId) {
      const preset = particlePresets.find((p) => p.id === vc.particlePresetId);
      if (preset) {
        rt.triggerPreset(preset, anchor.x, anchor.y, canvasSize, canvasSize, {
          screenSpace: activeClip?.mvPosition === 'Screen' ? true : undefined,
        });
      }
    }
    if (vc.flashScope === 'Screen' && (vc.flashIntensity ?? 0.7) > 0) {
      rt.triggerFlash(vc.flashColor || '#ffffff', vc.flashIntensity ?? 0.75, vc.duration || 0.16);
    } else if (vc.flashScope === 'Target') {
      targetFlashRef.current = {
        color: vc.flashColor || '#ffffff',
        alpha: Math.max(0.25, vc.flashIntensity ?? 0.8),
        duration: Math.max(0.08, vc.duration || 0.16),
        age: 0,
      };
    }
    if ((vc.shakePower ?? 0) > 0 && (vc.shakeDuration ?? 0) > 0) {
      rt.triggerShake(vc.shakePower, vc.shakeSpeed || 22, vc.shakeDuration);
    }
    if (!previewMuted && vc.sfxPath) {
      webAudioManager.playSfxWithPitch(vc.sfxPath, vc.sfxVolume ?? 0.85, vc.sfxPitch ?? 1.0);
    }
    setVfxTick((t) => t + 1);
  };

  const fireFrameEventPreview = (evt?: AnimationFrameEvent) => {
    if (!evt) return;
    if (!previewMuted && evt.sfxPath) {
      webAudioManager.playSfx(evt.sfxPath, evt.sfxVolume ?? 0.85);
    }
    if (evt.particlePresetId) {
      const preset = particlePresets.find((p) => p.id === evt.particlePresetId);
      if (preset) {
        const anchor = getPreviewAnchor(
          activeClip?.mvPosition,
          evt.particleOffsetX ?? 0,
          evt.particleOffsetY ?? 0
        );
        vfxRuntimeRef.current.triggerPreset(preset, anchor.x, anchor.y, canvasSize, canvasSize);
      }
    }
  };

  // Continuous lightweight VFX simulation ticker (runs during Play OR while particles/shake/flash remain active)
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      const rt = vfxRuntimeRef.current;
      const tf = targetFlashRef.current;
      const hasActiveFx =
        isPlaying ||
        rt.particles.length > 0 ||
        rt.shakeTimer > 0 ||
        rt.flashAlpha > 0.01 ||
        tf.alpha > 0.01;
      if (hasActiveFx) {
        rt.update(dt, canvasSize, canvasSize, null);
        if (tf.alpha > 0.01) {
          tf.age += dt;
          if (tf.age >= tf.duration) {
            tf.alpha = 0;
          }
        }
        setVfxTick((t) => (t + 1) % 100000);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Smooth playback timer advancing main elapsed, frame index, VFX cues, Hitbox cues, and up to 8 blend layers
  const lastTriggeredFrameRef = useRef<number>(startFrame - 1);
  useEffect(() => {
    if (!isPlaying || !activeClip) return;
    const stepMs = 33;
    const dt = stepMs / 1000;
    const interval = window.setInterval(() => {
      setAnimElapsed((prevElapsed) => {
        let nextElapsed = prevElapsed + dt;
        const maxCueEnd = Math.max(
          clipDuration,
          ...hitboxCues.map((c) => c.startTime + c.duration),
          ...vfxCues.map((v) => v.startTime + v.duration)
        );
        if (nextElapsed >= maxCueEnd) {
          if (activeClip.loop) {
            nextElapsed = nextElapsed % maxCueEnd;
            lastTriggeredFrameRef.current = startFrame - 1;
            triggeredVfxIdsRef.current.clear();
            triggeredHitboxIdsRef.current.clear();
          } else {
            nextElapsed = maxCueEnd;
            setIsPlaying(false);
          }
        }
        const localIdx = Math.min(
          totalFramesCount - 1,
          Math.floor((nextElapsed % Math.max(0.05, clipDuration)) * fps)
        );
        const resolvedFrame = startFrame + localIdx;
        setCurrentFrame(resolvedFrame);

        if (resolvedFrame !== lastTriggeredFrameRef.current) {
          lastTriggeredFrameRef.current = resolvedFrame;
          const evt = activeClip.frameEvents?.find(
            (fe) => fe.frameIndex === resolvedFrame
          );
          fireFrameEventPreview(evt);
        }

        // Fire VFX cues as playhead reaches startTime
        for (const vc of vfxCues) {
          if (
            nextElapsed >= vc.startTime &&
            !triggeredVfxIdsRef.current.has(vc.cueId)
          ) {
            triggeredVfxIdsRef.current.add(vc.cueId);
            fireVfxCuePreview(vc);
          }
        }

        // Fire Hitbox cues' optional SFX + Particles as playhead reaches startTime
        for (const hc of hitboxCues) {
          if (
            nextElapsed >= hc.startTime &&
            !triggeredHitboxIdsRef.current.has(hc.cueId)
          ) {
            triggeredHitboxIdsRef.current.add(hc.cueId);
            if (!previewMuted && hc.sfxPath) {
              webAudioManager.playSfx(hc.sfxPath, 0.85);
            }
            if (hc.particlePresetId) {
              const preset = particlePresets.find((p) => p.id === hc.particlePresetId);
              if (preset) {
                const anchor = getPreviewAnchor(activeClip.mvPosition);
                vfxRuntimeRef.current.triggerPreset(
                  preset,
                  anchor.x,
                  anchor.y,
                  canvasSize,
                  canvasSize
                );
              }
            }
          }
        }

        setLayerStates((prevLayers) =>
          stepRuntimeLayerStates(
            prevLayers,
            nextElapsed,
            clipDuration,
            activeClip,
            clips,
            dt
          )
        );

        return nextElapsed;
      });
    }, stepMs);
    return () => window.clearInterval(interval);
  }, [
    isPlaying,
    activeClip,
    clips,
    clipDuration,
    fps,
    startFrame,
    totalFramesCount,
    hitboxCues,
    vfxCues,
    previewMuted,
    particlePresets,
  ]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvasSize, canvasSize);

    // Checkerboard dark background
    const cell = 16;
    for (let y = 0; y < canvasSize; y += cell) {
      for (let x = 0; x < canvasSize; x += cell) {
        ctx.fillStyle = ((x / cell + y / cell) & 1) === 0 ? '#0b1120' : '#0f172a';
        ctx.fillRect(x, y, cell, cell);
      }
    }

    const scale = Math.min((canvasSize - 32) / frameW, (canvasSize - 32) / frameH);
    const drawW = frameW * scale;
    const drawH = frameH * scale;
    const offX = (canvasSize - drawW) / 2;
    const offY = (canvasSize - drawH) / 2;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(offX, offY, drawW, drawH);

    // Draw Sprite + Multi-Layer Blending + Target Dummy + VFX + Hitbox Cues
    const rt = vfxRuntimeRef.current;
    const shake = rt.getShakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);

    const activeVfxAtTime = vfxCues.filter(
      (v) => animElapsed >= v.startTime && animElapsed <= v.startTime + Math.max(0.05, v.duration)
    );
    const hideTargetActive =
      Boolean(activeClip?.hideTarget) ||
      activeVfxAtTime.some((v) => v.hideTarget || v.flashScope === 'HideTarget');
    const activeHue =
      activeVfxAtTime.find((v) => typeof v.hue === 'number')?.hue ?? activeClip?.hue ?? 0;

    // Optional Target Dummy placed in front of the actor so Target Flash, HideTarget & MV Anchor are clear
    if (showTargetDummy) {
      const tdSize = Math.min(drawW, drawH) * 0.62;
      const tdX = offX + drawW * 0.72 - tdSize * 0.5;
      const tdY = offY + drawH * 0.54 - tdSize * 0.5;
      ctx.save();
      if (hideTargetActive) {
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.strokeRect(tdX, tdY, tdSize, tdSize);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('HIDDEN', tdX + 4, tdY + tdSize * 0.55);
      } else {
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.fillRect(tdX, tdY, tdSize, tdSize);
        ctx.strokeRect(tdX, tdY, tdSize, tdSize);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(tdX + tdSize * 0.25, tdY + tdSize * 0.28, tdSize * 0.16, tdSize * 0.16);
        ctx.fillRect(tdX + tdSize * 0.58, tdY + tdSize * 0.28, tdSize * 0.16, tdSize * 0.16);
        const tf = targetFlashRef.current;
        if (tf.alpha > 0.01) {
          const fade = 1 - Math.min(1, tf.age / Math.max(0.05, tf.duration));
          ctx.fillStyle = tf.color;
          ctx.globalAlpha = Math.max(0, Math.min(1, tf.alpha * fade));
          ctx.fillRect(tdX, tdY, tdSize, tdSize);
        }
      }
      ctx.restore();
    }

    const drawVisualLayer = (
      frameIdx: number,
      opacity: number,
      blendMode: AnimationLayerBlendMode,
      tintColor?: string,
      layerOffX = 0,
      layerOffY = 0,
      slot?: AnimationLayerSlot
    ) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
      ctx.globalCompositeOperation = toCanvasCompositeOperation(blendMode);
      if (Math.abs(activeHue) >= 1) {
        ctx.filter = `hue-rotate(${Math.round(activeHue)}deg)`;
      }
      const lx = offX + layerOffX * scale;
      const ly = offY + layerOffY * scale;

      const img = sheetImgRef.current;
      if (img && img.naturalWidth > 0) {
        const col = frameIdx % cols;
        const row = Math.floor(frameIdx / cols);
        const srcCellW =
          sheetPath.startsWith('/src/assets/') || frameW * cols > img.naturalWidth
            ? img.naturalWidth / Math.max(1, cols)
            : frameW;
        const srcCellH =
          sheetPath.startsWith('/src/assets/') || frameH * rows > img.naturalHeight
            ? img.naturalHeight / Math.max(1, rows)
            : frameH;
        ctx.drawImage(
          img,
          col * srcCellW,
          row * srcCellH,
          srcCellW,
          srcCellH,
          lx,
          ly,
          drawW,
          drawH
        );
      } else {
        const bobY = frameIdx % 2 === 1 ? -scale * 1.2 : 0;
        const pw = drawW / Math.max(1, sprite.width);
        const ph = drawH / Math.max(1, sprite.height);
        for (let r = 0; r < sprite.height; r++) {
          if (slot === 'Upper' && r > sprite.height * 0.6) continue;
          if (slot === 'Lower' && r < sprite.height * 0.55) continue;
          for (let c = 0; c < sprite.width; c++) {
            const hex = sprite.pixels[r * sprite.width + c];
            if (!hex) continue;
            ctx.fillStyle = tintColor || hex;
            ctx.fillRect(
              lx + c * pw,
              ly + bobY + r * ph,
              Math.ceil(pw),
              Math.ceil(ph)
            );
          }
        }
        if (slot === 'Weapon' || (!slot && (currentFrameEvent.hitbox || hitboxCues.length > 0))) {
          ctx.strokeStyle = tintColor || 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(
            lx + drawW * 0.65,
            ly + drawH * 0.5,
            drawW * 0.42,
            -Math.PI * 0.42,
            Math.PI * 0.42
          );
          ctx.stroke();
        }
      }

      if ((activeClip?.tintIntensity ?? 0) > 0.01 && activeClip?.tintColor) {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = Math.max(0, Math.min(0.85, activeClip.tintIntensity ?? 0));
        ctx.fillStyle = activeClip.tintColor;
        ctx.fillRect(lx, ly, drawW, drawH);
      }
      ctx.restore();
    };

    if (layerStates.length > 0) {
      for (const ls of layerStates) {
        drawVisualLayer(
          ls.currentFrame,
          ls.config.opacity,
          ls.config.blendMode,
          ls.config.tintColor,
          ls.config.offsetX ?? 0,
          ls.config.offsetY ?? 0,
          ls.config.slot
        );
      }
    } else {
      drawVisualLayer(currentFrame, 1, 'Normal');
    }

    // Hurtbox (Cyan)
    if (currentFrameEvent.hurtbox) {
      const hb = currentFrameEvent.hurtbox;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(
        offX + hb.x * scale,
        offY + hb.y * scale,
        hb.width * scale,
        hb.height * scale
      );
      ctx.strokeRect(
        offX + hb.x * scale,
        offY + hb.y * scale,
        hb.width * scale,
        hb.height * scale
      );
    }

    // Per-frame legacy Hitbox (Rose)
    if (currentFrameEvent.hitbox && inspectorTab === 'frames') {
      const atk = currentFrameEvent.hitbox;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.fillRect(
        offX + atk.x * scale,
        offY + atk.y * scale,
        atk.width * scale,
        atk.height * scale
      );
      ctx.strokeRect(
        offX + atk.x * scale,
        offY + atk.y * scale,
        atk.width * scale,
        atk.height * scale
      );
    }

    // Multi-cue Hitbox Timeline shapes active at animElapsed (or selected cue)
    for (const cue of hitboxCues) {
      const endT = cue.startTime + Math.max(0.02, cue.duration);
      const isActiveAtTime = animElapsed >= cue.startTime && animElapsed <= endT;
      const isSelectedCue = cue.cueId === activeCue?.cueId && inspectorTab === 'hitboxes';
      if (!isActiveAtTime && !isSelectedCue) continue;

      ctx.save();
      if (cue.shape === 'Circle') {
        const cx = offX + cue.x * scale;
        const cy = offY + cue.y * scale;
        const rad = Math.max(4, cue.radius * scale);
        ctx.fillStyle = isActiveAtTime
          ? 'rgba(245, 158, 11, 0.26)'
          : 'rgba(245, 158, 11, 0.1)';
        ctx.strokeStyle = isSelectedCue ? '#fbbf24' : '#f59e0b';
        ctx.lineWidth = isSelectedCue ? 2.2 : 1.5;
        if (!isActiveAtTime) ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const rx = offX + cue.x * scale;
        const ry = offY + cue.y * scale;
        const rw = cue.width * scale;
        const rh = cue.height * scale;
        ctx.fillStyle = isActiveAtTime
          ? 'rgba(244, 63, 94, 0.28)'
          : 'rgba(244, 63, 94, 0.1)';
        ctx.strokeStyle = isSelectedCue ? '#fda4af' : '#f43f5e';
        ctx.lineWidth = isSelectedCue ? 2.2 : 1.5;
        if (!isActiveAtTime) ctx.setLineDash([4, 3]);
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      }
      ctx.restore();
    }

    // MV Position Anchor crosshair when inspecting VFX tab
    if (inspectorTab === 'vfx') {
      const anchor = getPreviewAnchor(activeClip?.mvPosition);
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(anchor.x - 6, anchor.y);
      ctx.lineTo(anchor.x + 6, anchor.y);
      ctx.moveTo(anchor.x, anchor.y - 6);
      ctx.lineTo(anchor.x, anchor.y + 6);
      ctx.stroke();
      ctx.restore();
    }

    // Render Live World + Screen Particles + Screen Flash/Tint Overlays inside Director Preview!
    rt.renderWorldParticles(ctx);
    rt.renderScreenParticles(ctx);
    rt.renderScreenOverlays(ctx, canvasSize, canvasSize);

    // Active drag box
    if (dragRect) {
      const rx = Math.min(dragRect.startX, dragRect.curX);
      const ry = Math.min(dragRect.startY, dragRect.curY);
      const rw = Math.abs(dragRect.curX - dragRect.startX);
      const rh = Math.abs(dragRect.curY - dragRect.startY);
      ctx.strokeStyle =
        inspectorTab === 'hitboxes'
          ? '#fbbf24'
          : boxTool === 'hitbox'
            ? '#f43f5e'
            : '#38bdf8';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }, [
    sprite,
    activeClip,
    currentFrame,
    currentFrameEvent,
    frameW,
    frameH,
    cols,
    dragRect,
    boxTool,
    sheetLoadedToken,
    layerStates,
    hitboxCues,
    vfxCues,
    activeCue,
    animElapsed,
    inspectorTab,
    showTargetDummy,
    vfxTick,
  ]);

  const toSpriteCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { sx: 0, sy: 0, cx: 0, cy: 0 };
    const rect = canvas.getBoundingClientRect();
    const cx = Math.max(0, Math.min(canvasSize, clientX - rect.left));
    const cy = Math.max(0, Math.min(canvasSize, clientY - rect.top));
    const scale = Math.min((canvasSize - 32) / frameW, (canvasSize - 32) / frameH);
    const drawW = frameW * scale;
    const drawH = frameH * scale;
    const offX = (canvasSize - drawW) / 2;
    const offY = (canvasSize - drawH) / 2;
    return {
      cx,
      cy,
      sx: Math.round((cx - offX) / scale),
      sy: Math.round((cy - offY) / scale),
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { cx, cy } = toSpriteCoords(e.clientX, e.clientY);
    setDragRect({ startX: cx, startY: cy, curX: cx, curY: cy });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragRect) return;
    const { cx, cy } = toSpriteCoords(e.clientX, e.clientY);
    setDragRect({ ...dragRect, curX: cx, curY: cy });
  };

  const updateCue = (cueId: string, patch: Partial<HitboxCueConfig>) => {
    patchClip({
      hitboxCues: hitboxCues.map((c) => (c.cueId === cueId ? { ...c, ...patch } : c)),
    });
  };

  const handleMouseUp = () => {
    if (!dragRect) return;
    const scale = Math.min((canvasSize - 32) / frameW, (canvasSize - 32) / frameH);
    const drawW = frameW * scale;
    const drawH = frameH * scale;
    const offX = (canvasSize - drawW) / 2;
    const offY = (canvasSize - drawH) / 2;

    const x1 = Math.round((Math.min(dragRect.startX, dragRect.curX) - offX) / scale);
    const y1 = Math.round((Math.min(dragRect.startY, dragRect.curY) - offY) / scale);
    const x2 = Math.round((Math.max(dragRect.startX, dragRect.curX) - offX) / scale);
    const y2 = Math.round((Math.max(dragRect.startY, dragRect.curY) - offY) / scale);
    setDragRect(null);

    const w = Math.max(4, x2 - x1);
    const h = Math.max(4, y2 - y1);

    if (inspectorTab === 'hitboxes' && activeCue) {
      if (activeCue.shape === 'Circle') {
        const cx = Math.round((x1 + x2) / 2);
        const cy = Math.round((y1 + y2) / 2);
        const rad = Math.max(6, Math.round(Math.max(w, h) / 2));
        updateCue(activeCue.cueId, { x: cx, y: cy, radius: rad });
      } else {
        updateCue(activeCue.cueId, { x: x1, y: y1, width: w, height: h });
      }
      return;
    }

    const rect: FrameBoxRect = { x: x1, y: y1, width: w, height: h };
    if (boxTool === 'hitbox') {
      patchFrameEvent({ hitbox: rect });
    } else {
      patchFrameEvent({ hurtbox: rect });
    }
  };

  const handleCreateClip = () => {
    const idx = clips.length + 1;
    const created: AnimationClipMeta = {
      clipId: `clip_${sprite.id}_${idx}`,
      name: `${sprite.name} Action ${idx}`,
      spriteId: sprite.id,
      sheetPath: activeClip?.sheetPath || sprite.sheetUrl,
      frameWidth: frameW,
      frameHeight: frameH,
      columns: cols,
      rows,
      startFrame: 0,
      endFrame: 3,
      fps: 10,
      loop: false,
      layers: [
        {
          id: 'layer_body',
          name: 'Base Body',
          slot: 'Body',
          clipId: `clip_${sprite.id}_${idx}`,
          enabled: true,
          opacity: 1,
          blendMode: 'Normal',
          playbackSpeed: 1,
          syncWithMain: true,
        },
      ],
      hitboxCues: [
        {
          cueId: `cue_${Date.now().toString(36)}`,
          name: 'Primary Hitbox',
          shape: 'AABB',
          startTime: 0.1,
          duration: 0.15,
          x: 20,
          y: 4,
          width: 24,
          height: 22,
          radius: 20,
          damage: 20,
          knockback: 180,
          targetFilter: {
            categories: ['Enemy'],
            selectionMode: 'AllInBounds',
            maxTargets: 4,
          },
        },
      ],
      frameEvents: [
        { frameIndex: 0, hurtbox: { x: 4, y: 2, width: 24, height: 28 } },
        {
          frameIndex: 2,
          hitbox: { x: 20, y: 4, width: 24, height: 22 },
          hurtbox: { x: 4, y: 2, width: 24, height: 28 },
          sfxPath: 'assets/audio/sfx/slash.wav',
          sfxVolume: 0.85,
          damageMultiplier: 1.0,
        },
      ],
    };
    onChangeClips([...clips, created]);
    setSelectedClipId(created.clipId);
    setCurrentFrame(0);
    setAnimElapsed(0);
  };

  const handleAddLayer = () => {
    if (!activeClip || layers.length >= MAX_ANIMATION_LAYERS) return;
    const slotOrder: AnimationLayerSlot[] = ['Body', 'Lower', 'Upper', 'Weapon', 'Overlay'];
    const slot = slotOrder[layers.length % slotOrder.length];
    const nextLayer: AnimationLayerConfig = {
      id: `layer_${Math.random().toString(36).slice(2, 7)}`,
      name: `${slot} Layer ${layers.length + 1}`,
      slot,
      clipId: activeClip.clipId,
      enabled: true,
      opacity: slot === 'Overlay' ? 0.65 : 1,
      blendMode: slot === 'Weapon' ? 'Additive' : slot === 'Overlay' ? 'Screen' : 'Normal',
      playbackSpeed: 1,
      syncWithMain: slot !== 'Overlay',
    };
    patchClip({ layers: [...layers, nextLayer] });
  };

  const updateLayer = (layerId: string, patch: Partial<AnimationLayerConfig>) => {
    patchClip({
      layers: layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
    });
  };

  const moveLayer = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= layers.length) return;
    const next = [...layers];
    [next[idx], next[target]] = [next[target], next[idx]];
    patchClip({ layers: next });
  };

  const handleAddHitboxCue = () => {
    if (!activeClip) return;
    const idx = hitboxCues.length + 1;
    const nextCue: HitboxCueConfig = {
      cueId: `cue_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name: `Hitbox Cue ${idx}`,
      shape: idx % 2 === 0 ? 'Circle' : 'AABB',
      startTime: Number(Math.min(clipDuration * 0.7, animElapsed).toFixed(2)),
      duration: 0.14,
      x: 20,
      y: 8,
      width: 24,
      height: 22,
      radius: 22,
      damage: 22,
      knockback: 185,
      targetFilter: {
        categories: ['Enemy'],
        selectionMode: 'AllInBounds',
        maxTargets: 4,
      },
    };
    patchClip({ hitboxCues: [...hitboxCues, nextCue] });
    setSelectedCueId(nextCue.cueId);
  };

  const handleAddVfxCue = () => {
    if (!activeClip) return;
    const idx = vfxCues.length + 1;
    const nextVfx: AnimationVfxCueConfig = {
      cueId: `vfx_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name: `VFX Cue ${idx}`,
      startTime: Number(Math.min(clipDuration * 0.7, animElapsed).toFixed(2)),
      duration: 0.16,
      flashScope: 'Target',
      flashColor: '#fde68a',
      flashIntensity: 0.78,
      shakePower: 4,
      shakeSpeed: 24,
      shakeDuration: 0.14,
      particlePresetId: particlePresets[0]?.id,
      particleOffsetX: 0,
      particleOffsetY: 0,
      sfxPath: 'assets/audio/sfx/slash.wav',
      sfxVolume: 0.85,
      sfxPitch: 1.0,
      hideTarget: false,
    };
    patchClip({ vfxCues: [...vfxCues, nextVfx] });
    setSelectedVfxCueId(nextVfx.cueId);
  };

  const updateVfxCue = (cueId: string, patch: Partial<AnimationVfxCueConfig>) => {
    patchClip({
      vfxCues: vfxCues.map((v) => (v.cueId === cueId ? { ...v, ...patch } : v)),
    });
  };

  const handleTriggerFullPreview = () => {
    if (!activeClip) return;
    vfxRuntimeRef.current.clear();
    triggeredVfxIdsRef.current.clear();
    triggeredHitboxIdsRef.current.clear();
    lastTriggeredFrameRef.current = startFrame - 1;
    setAnimElapsed(0);
    setCurrentFrame(startFrame);
    setLayerStates(createRuntimeLayerStates(activeClip));
    setIsPlaying(true);
    setVfxTick((t) => t + 1);
  };

  const handleUploadSheet = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || '');
      const base64Data = result.includes(',') ? result.split(',')[1] : result;
      try {
        setUploadStatus('Uploading PNG...');
        const res = await apiFetch(
          `/api/projects/${encodeURIComponent(activeFolderName)}/upload-sprite-sheet`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileName: file.name, base64Data }),
          }
        );
        const data = (await res.json()) as {
          ok: boolean;
          relativePath?: string;
          error?: string;
        };
        if (!data.ok || !data.relativePath) {
          setUploadStatus(data.error || 'Upload failed.');
          return;
        }
        onUpdateSprite({
          sheetUrl: data.relativePath,
          frameWidth: frameW,
          frameHeight: frameH,
          columns: cols,
          rows,
        });
        patchClip({ sheetPath: data.relativePath });
        setUploadStatus(`Saved ${data.relativePath}`);
      } catch (err) {
        setUploadStatus((err as Error).message);
      }
    };
    reader.readAsDataURL(file);
  };

  const frameIndices = useMemo(() => {
    const arr: number[] = [];
    for (let f = startFrame; f <= endFrame && arr.length < 32; f++) {
      arr.push(f);
    }
    return arr;
  }, [startFrame, endFrame]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[230px_1fr]">
        {/* Clip List */}
        <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-3 text-xs">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Film className="h-3.5 w-3.5 text-sky-400" />
              Animation Clips
            </span>
            <button
              type="button"
              onClick={handleCreateClip}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-500"
            >
              <Plus className="h-3 w-3" />
              Clip
            </button>
          </div>
          <div className="max-h-80 space-y-1 overflow-y-auto">
            {clips.map((c) => {
              const active = c.clipId === activeClip?.clipId;
              const lCount = c.layers?.length ?? 0;
              const hCount = c.hitboxCues?.length ?? 0;
              return (
                <div
                  key={c.clipId}
                  onClick={() => {
                    setSelectedClipId(c.clipId);
                    setCurrentFrame(c.startFrame);
                    setAnimElapsed(0);
                    setIsPlaying(false);
                  }}
                  className={`flex cursor-pointer items-center justify-between rounded px-2.5 py-2 transition-colors ${
                    active
                      ? 'bg-blue-600/20 text-blue-200 ring-1 ring-blue-500'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="font-mono text-[10px] tabular-nums text-slate-400">
                      F{c.startFrame}..{c.endFrame} · {c.fps} FPS
                      {lCount > 0 ? ` · ${lCount}L` : ''}
                      {hCount > 0 ? ` · ${hCount}H` : ''}
                    </div>
                  </div>
                  {clips.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChangeClips(clips.filter((x) => x.clipId !== c.clipId));
                      }}
                      className="rounded p-1 text-slate-500 hover:text-red-400"
                      title="Delete Clip"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Slicer + Canvas + Multi-Mode Inspector */}
        {activeClip && (
          <div className="space-y-4">
            {/* Sheet Slicer & Clip Timing */}
            <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-800 bg-[#0F172A] p-3 text-xs sm:grid-cols-4 lg:grid-cols-7">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] text-slate-400">Clip Name</label>
                <input
                  type="text"
                  value={activeClip.name}
                  onChange={(e) => patchClip({ name: e.target.value })}
                  className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Frame W</label>
                <input
                  type="number"
                  value={frameW}
                  onChange={(e) =>
                    patchClip({ frameWidth: Math.max(8, Number(e.target.value) || 32) })
                  }
                  className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Frame H</label>
                <input
                  type="number"
                  value={frameH}
                  onChange={(e) =>
                    patchClip({ frameHeight: Math.max(8, Number(e.target.value) || 32) })
                  }
                  className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Cols / Rows</label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    value={cols}
                    onChange={(e) =>
                      patchClip({ columns: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-1/2 rounded border border-slate-700 bg-[#131B2E] px-1.5 py-1 font-mono tabular-nums text-slate-100"
                  />
                  <input
                    type="number"
                    value={rows}
                    onChange={(e) =>
                      patchClip({ rows: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-1/2 rounded border border-slate-700 bg-[#131B2E] px-1.5 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Frames (Start-End)</label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    value={startFrame}
                    onChange={(e) =>
                      patchClip({ startFrame: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-1/2 rounded border border-slate-700 bg-[#131B2E] px-1.5 py-1 font-mono tabular-nums text-slate-100"
                  />
                  <input
                    type="number"
                    value={endFrame}
                    onChange={(e) =>
                      patchClip({
                        endFrame: Math.max(startFrame, Number(e.target.value) || startFrame),
                      })
                    }
                    className="w-1/2 rounded border border-slate-700 bg-[#131B2E] px-1.5 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">FPS & Loop</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={activeClip.fps}
                    onChange={(e) =>
                      patchClip({ fps: Math.max(1, Math.min(60, Number(e.target.value) || 6)) })
                    }
                    className="w-14 rounded border border-slate-700 bg-[#131B2E] px-1.5 py-1 font-mono tabular-nums text-slate-100"
                  />
                  <label className="flex items-center gap-1 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={activeClip.loop}
                      onChange={(e) => patchClip({ loop: e.target.checked })}
                      className="accent-blue-500"
                    />
                    Loop
                  </label>
                </div>
              </div>
            </div>

            {/* Canvas + Multi-Mode Inspector */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[248px_1fr]">
              <div className="flex flex-col items-center rounded-lg border border-slate-800 bg-[#0F172A] p-3">
                <div className="mb-2 flex w-full items-center justify-between text-[11px]">
                  <span className="font-mono font-semibold tabular-nums text-slate-200">
                    F#{currentFrame} · {animElapsed.toFixed(2)}s
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setBoxTool('hitbox')}
                      className={`flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 font-medium ${
                        boxTool === 'hitbox'
                          ? 'bg-rose-600 text-white'
                          : 'border border-slate-700 text-slate-300'
                      }`}
                    >
                      <Crosshair className="h-3 w-3" />
                      Hitbox
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoxTool('hurtbox')}
                      className={`flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 font-medium ${
                        boxTool === 'hurtbox'
                          ? 'bg-sky-600 text-white'
                          : 'border border-slate-700 text-slate-300'
                      }`}
                    >
                      <Shield className="h-3 w-3" />
                      Hurtbox
                    </button>
                  </div>
                </div>

                <canvas
                  ref={canvasRef}
                  width={canvasSize}
                  height={canvasSize}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={() => setDragRect(null)}
                  className="cursor-crosshair rounded border border-slate-700"
                />

                <div className="mt-2.5 flex w-full items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentFrame((f) => {
                          const nf = f <= startFrame ? endFrame : f - 1;
                          setAnimElapsed((nf - startFrame) / fps);
                          return nf;
                        });
                      }}
                      className="rounded border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                    >
                      <SkipBack className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isPlaying) {
                          const atEnd = animElapsed >= clipDuration;
                          if (atEnd) {
                            vfxRuntimeRef.current.clear();
                            triggeredVfxIdsRef.current.clear();
                            triggeredHitboxIdsRef.current.clear();
                            lastTriggeredFrameRef.current = startFrame - 1;
                            setAnimElapsed(0);
                            setCurrentFrame(startFrame);
                          }
                        }
                        setIsPlaying((p) => !p);
                      }}
                      className="flex items-center gap-1 whitespace-nowrap rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
                    >
                      {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      {isPlaying ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentFrame((f) => {
                          const nf = f >= endFrame ? startFrame : f + 1;
                          setAnimElapsed((nf - startFrame) / fps);
                          return nf;
                        });
                      }}
                      className="rounded border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                    >
                      <SkipForward className="h-3 w-3" />
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadSheet(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                  >
                    <Upload className="h-3 w-3" />
                    Sheet
                  </button>
                </div>

                {BUILT_IN_VFX_SHEETS.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const preset = BUILT_IN_VFX_SHEETS[0];
                      patchClip({
                        sheetPath: preset.sheetPath,
                        columns: preset.columns,
                        rows: preset.rows,
                        startFrame: preset.startFrame,
                        endFrame: preset.endFrame,
                        fps: preset.fps,
                        frameWidth: preset.frameWidth,
                        frameHeight: preset.frameHeight,
                      });
                      setCurrentFrame(preset.startFrame);
                      setAnimElapsed(0);
                      setUploadStatus(`Loaded ${preset.label}`);
                    }}
                    title={BUILT_IN_VFX_SHEETS[0].description}
                    className="mt-1.5 flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded border border-amber-500/40 bg-amber-600/15 px-2 py-1 text-[10px] font-medium text-amber-200 hover:bg-amber-600/25"
                  >
                    <Flame className="h-3 w-3" />
                    Load Built-in Slash VFX Sheet
                  </button>
                )}

                {/* Live VFX Preview Bar: Full VFX Play, Target Dummy Toggle, Sound Mute, MV I/O */}
                <div className="mt-2 grid w-full grid-cols-2 gap-1.5 text-[10px]">
                  <button
                    type="button"
                    onClick={handleTriggerFullPreview}
                    className="flex items-center justify-center gap-1 whitespace-nowrap rounded border border-violet-500/50 bg-violet-600/20 px-2 py-1 font-medium text-violet-200 hover:bg-violet-600/35"
                  >
                    <Sparkles className="h-3 w-3" />
                    Test Full VFX
                  </button>
                  <button
                    type="button"
                    onClick={() => setMvModalOpen(true)}
                    className="flex items-center justify-center gap-1 whitespace-nowrap rounded border border-amber-500/50 bg-amber-600/15 px-2 py-1 font-medium text-amber-200 hover:bg-amber-600/30"
                  >
                    <FileCode2 className="h-3 w-3" />
                    MV JSON I/O
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTargetDummy((s) => !s)}
                    className={`flex items-center justify-center gap-1 whitespace-nowrap rounded border px-2 py-1 font-medium ${
                      showTargetDummy
                        ? 'border-sky-500/50 bg-sky-600/15 text-sky-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {showTargetDummy ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    {showTargetDummy ? 'Dummy On' : 'Dummy Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMuted((m) => !m)}
                    className={`flex items-center justify-center gap-1 whitespace-nowrap rounded border px-2 py-1 font-medium ${
                      !previewMuted
                        ? 'border-emerald-500/50 bg-emerald-600/15 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {previewMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                    {previewMuted ? 'SFX Muted' : 'SFX On'}
                  </button>
                </div>

                {/* Scrubbable Time Bar */}
                <div className="mt-2.5 w-full space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Timeline Scrub</span>
                    <span className="font-mono tabular-nums">
                      {animElapsed.toFixed(2)}s / {clipDuration.toFixed(2)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0.05, clipDuration)}
                    step={0.01}
                    value={Math.min(clipDuration, animElapsed)}
                    onChange={(e) => {
                      const t = Number(e.target.value) || 0;
                      setIsPlaying(false);
                      setAnimElapsed(t);
                      const lf = Math.min(totalFramesCount - 1, Math.floor(t * fps));
                      setCurrentFrame(startFrame + lf);
                      setLayerStates(
                        stepRuntimeLayerStates(
                          createRuntimeLayerStates(activeClip),
                          t,
                          clipDuration,
                          activeClip,
                          clips,
                          0
                        )
                      );
                    }}
                    className="w-full accent-blue-500"
                  />
                </div>

                {(uploadStatus || sheetPath) && (
                  <div className="mt-1.5 w-full truncate font-mono text-[10px] text-slate-400">
                    {uploadStatus || sheetPath}
                  </div>
                )}
              </div>

              {/* Right Inspector with Segmented Sub-Tabs */}
              <div className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-[#0F172A] p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div className="flex flex-wrap items-center gap-1 rounded border border-slate-800 bg-[#0B1120] p-1">
                    <button
                      type="button"
                      onClick={() => setInspectorTab('frames')}
                      className={`whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        inspectorTab === 'frames'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Frame Events
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorTab('hitboxes')}
                      className={`flex items-center gap-1 whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        inspectorTab === 'hitboxes'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Target className="h-3 w-3" />
                      Hitbox ({hitboxCues.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorTab('vfx')}
                      className={`flex items-center gap-1 whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        inspectorTab === 'vfx'
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      VFX & MV ({vfxCues.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorTab('layers')}
                      className={`flex items-center gap-1 whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        inspectorTab === 'layers'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Layers className="h-3 w-3" />
                      Layers ({layers.length}/{MAX_ANIMATION_LAYERS})
                    </button>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {inspectorTab === 'hitboxes'
                      ? 'Drag canvas to position/size active Cue'
                      : inspectorTab === 'vfx'
                        ? 'Flash, Shake, Particle, Hue/Tint, HideTarget'
                        : inspectorTab === 'layers'
                          ? 'Stack up to 8 blended layers'
                          : `Drag canvas to draw ${boxTool === 'hitbox' ? 'Hitbox' : 'Hurtbox'}`}
                  </span>
                </div>

                {/* TAB 1: Legacy Frame-by-frame Triggers */}
                {inspectorTab === 'frames' && (
                  <div className="space-y-3">
                    <div className="rounded border border-slate-800 bg-[#131B2E] p-2.5">
                      <div className="mb-2 flex items-center justify-between">
                        <label className="flex items-center gap-2 font-medium text-rose-300">
                          <input
                            type="checkbox"
                            checked={Boolean(currentFrameEvent.hitbox)}
                            onChange={(e) =>
                              patchFrameEvent({
                                hitbox: e.target.checked
                                  ? { x: 20, y: 4, width: 24, height: 22 }
                                  : undefined,
                              })
                            }
                            className="accent-rose-500"
                          />
                          Frame #{currentFrame} Attack Hitbox
                        </label>
                        {currentFrameEvent.hitbox && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                            <span>DMG x</span>
                            <input
                              type="number"
                              step="0.1"
                              value={currentFrameEvent.damageMultiplier ?? 1}
                              onChange={(e) =>
                                patchFrameEvent({
                                  damageMultiplier: Math.max(0.1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-14 rounded border border-slate-700 bg-[#0F172A] px-1.5 py-0.5 font-mono tabular-nums text-slate-100"
                            />
                          </div>
                        )}
                      </div>
                      {currentFrameEvent.hitbox && (
                        <div className="grid grid-cols-4 gap-2 font-mono text-[11px]">
                          {(['x', 'y', 'width', 'height'] as const).map((k) => (
                            <div key={k}>
                              <span className="uppercase text-slate-400">{k}</span>
                              <input
                                type="number"
                                value={currentFrameEvent.hitbox![k]}
                                onChange={(e) =>
                                  patchFrameEvent({
                                    hitbox: {
                                      ...currentFrameEvent.hitbox!,
                                      [k]: Number(e.target.value) || 0,
                                    },
                                  })
                                }
                                className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 tabular-nums text-slate-100"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded border border-slate-800 bg-[#131B2E] p-2.5">
                      <label className="mb-2 flex items-center gap-2 font-medium text-sky-300">
                        <input
                          type="checkbox"
                          checked={Boolean(currentFrameEvent.hurtbox)}
                          onChange={(e) =>
                            patchFrameEvent({
                              hurtbox: e.target.checked
                                ? { x: 4, y: 2, width: 24, height: 28 }
                                : undefined,
                            })
                          }
                          className="accent-sky-500"
                        />
                        Custom Hurtbox (Vulnerable Body Bounds)
                      </label>
                      {currentFrameEvent.hurtbox && (
                        <div className="grid grid-cols-4 gap-2 font-mono text-[11px]">
                          {(['x', 'y', 'width', 'height'] as const).map((k) => (
                            <div key={k}>
                              <span className="uppercase text-slate-400">{k}</span>
                              <input
                                type="number"
                                value={currentFrameEvent.hurtbox![k]}
                                onChange={(e) =>
                                  patchFrameEvent({
                                    hurtbox: {
                                      ...currentFrameEvent.hurtbox!,
                                      [k]: Number(e.target.value) || 0,
                                    },
                                  })
                                }
                                className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 tabular-nums text-slate-100"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded border border-slate-800 bg-[#131B2E] p-2.5">
                        <div className="mb-1.5 flex items-center justify-between font-medium text-emerald-300">
                          <span className="flex items-center gap-1">
                            <Volume2 className="h-3.5 w-3.5" />
                            SFX Trigger
                          </span>
                          {currentFrameEvent.sfxPath && (
                            <button
                              type="button"
                              onClick={() =>
                                webAudioManager.playSfx(
                                  currentFrameEvent.sfxPath!,
                                  currentFrameEvent.sfxVolume ?? 0.85
                                )
                              }
                              className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-200 hover:bg-emerald-500/25"
                            >
                              Test SFX
                            </button>
                          )}
                        </div>
                        <select
                          value={currentFrameEvent.sfxPath ?? ''}
                          onChange={(e) =>
                            patchFrameEvent({ sfxPath: e.target.value || undefined })
                          }
                          className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-[11px] text-slate-100"
                        >
                          {SFX_CHOICES.map((p) => (
                            <option key={p || 'none'} value={p}>
                              {p || '(No SFX on this frame)'}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="rounded border border-slate-800 bg-[#131B2E] p-2.5">
                        <div className="mb-1.5 flex items-center gap-1 font-medium text-amber-300">
                          <Flame className="h-3.5 w-3.5" />
                          Particle Trigger
                        </div>
                        <select
                          value={currentFrameEvent.particlePresetId ?? ''}
                          onChange={(e) =>
                            patchFrameEvent({ particlePresetId: e.target.value || undefined })
                          }
                          className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-[11px] text-slate-100"
                        >
                          <option value="">(No Particle on this frame)</option>
                          {particlePresets.map((ps) => (
                            <option key={ps.id} value={ps.id}>
                              {ps.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: Multi-Hitbox Timeline Cues */}
                {inspectorTab === 'hitboxes' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium text-slate-200">
                          Multi-Cue Hitbox Timeline
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Independent activation windows, AABB/Circle shapes, knockback, target filters & per-cue deduplication
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddHitboxCue}
                        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-blue-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-blue-500"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Hitbox Cue
                      </button>
                    </div>

                    {renderTimelineZoomControls()}

                    {/* Visual Horizontal Cue Tracks (Zoomable & Scrollable) */}
                    <div className="overflow-x-auto rounded border border-slate-800 bg-[#0B1120] p-2.5">
                      {hitboxCues.length === 0 ? (
                        <div className="py-3 text-center text-[11px] text-slate-500">
                          No hitbox cues configured for this clip. Click &quot;Add Hitbox Cue&quot; to schedule staggered strikes.
                        </div>
                      ) : (
                        <div
                          className="space-y-1.5"
                          style={{ minWidth: `${timelineZoom * 100}%` }}
                        >
                          {renderPrecisionTimeRuler()}
                          {hitboxCues.map((cue) => {
                            const leftPct = Math.max(
                              0,
                              Math.min(98, (cue.startTime / Math.max(0.05, clipDuration)) * 100)
                            );
                            const widthPct = Math.max(
                              2,
                              Math.min(
                                100 - leftPct,
                                (cue.duration / Math.max(0.05, clipDuration)) * 100
                              )
                            );
                            const selected = cue.cueId === activeCue?.cueId;
                            return (
                              <div
                                key={cue.cueId}
                                onClick={() => {
                                  setSelectedCueId(cue.cueId);
                                  setAnimElapsed(cue.startTime);
                                }}
                                className={`cursor-pointer rounded border p-1.5 transition-colors ${
                                  selected
                                    ? 'border-blue-500 bg-slate-900'
                                    : 'border-slate-800 bg-[#131B2E] hover:border-slate-700'
                                }`}
                              >
                                <div className="mb-1 flex items-center justify-between text-[11px]">
                                  <span className="font-medium text-slate-200">
                                    {cue.name} · {cue.shape}
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-400">
                                    {cue.startTime.toFixed(2)}s → {(cue.startTime + cue.duration).toFixed(2)}s · {cue.damage} DMG
                                  </span>
                                </div>
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCueId(cue.cueId);
                                    handleScrubTimeline(e);
                                  }}
                                  className="relative h-3.5 w-full overflow-hidden rounded bg-slate-950"
                                >
                                  <div
                                    className={`absolute top-0 bottom-0 rounded ${
                                      cue.shape === 'Circle' ? 'bg-amber-500/75' : 'bg-rose-500/75'
                                    }`}
                                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                  />
                                  <div
                                    className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-sky-300"
                                    style={{
                                      left: `${Math.min(100, (animElapsed / Math.max(0.05, clipDuration)) * 100)}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {activeCue && (
                      <div className="space-y-3 rounded border border-slate-800 bg-[#131B2E] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-1 items-center gap-2">
                            <input
                              type="text"
                              value={activeCue.name}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, { name: e.target.value })
                              }
                              className="w-44 rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                            />
                            <select
                              value={activeCue.shape}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, {
                                  shape: e.target.value as HitboxShape,
                                })
                              }
                              className="rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                            >
                              <option value="AABB">AABB Box</option>
                              <option value="Circle">Circle Radius</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = hitboxCues.filter((c) => c.cueId !== activeCue.cueId);
                              patchClip({ hitboxCues: next });
                              setSelectedCueId(next[0]?.cueId ?? '');
                            }}
                            className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-red-400 hover:border-red-700"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete Cue
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
                          <div>
                            <label className="text-slate-400">Start Time (s)</label>
                            <input
                              type="number"
                              step={0.02}
                              min={0}
                              value={activeCue.startTime}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, {
                                  startTime: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Duration (s)</label>
                            <input
                              type="number"
                              step={0.02}
                              min={0.02}
                              value={activeCue.duration}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, {
                                  duration: Math.max(0.02, Number(e.target.value) || 0.05),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Damage</label>
                            <input
                              type="number"
                              min={0}
                              value={activeCue.damage}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, {
                                  damage: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Knockback</label>
                            <input
                              type="number"
                              min={0}
                              step={10}
                              value={activeCue.knockback}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, {
                                  knockback: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
                          <div>
                            <label className="text-slate-400">Offset X</label>
                            <input
                              type="number"
                              value={activeCue.x}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, { x: Number(e.target.value) || 0 })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Offset Y</label>
                            <input
                              type="number"
                              value={activeCue.y}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, { y: Number(e.target.value) || 0 })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          {activeCue.shape === 'Circle' ? (
                            <div className="col-span-2">
                              <label className="text-slate-400">Radius (px)</label>
                              <input
                                type="number"
                                min={4}
                                value={activeCue.radius}
                                onChange={(e) =>
                                  updateCue(activeCue.cueId, {
                                    radius: Math.max(4, Number(e.target.value) || 12),
                                  })
                                }
                                className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                              />
                            </div>
                          ) : (
                            <>
                              <div>
                                <label className="text-slate-400">Width</label>
                                <input
                                  type="number"
                                  min={4}
                                  value={activeCue.width}
                                  onChange={(e) =>
                                    updateCue(activeCue.cueId, {
                                      width: Math.max(4, Number(e.target.value) || 16),
                                    })
                                  }
                                  className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                                />
                              </div>
                              <div>
                                <label className="text-slate-400">Height</label>
                                <input
                                  type="number"
                                  min={4}
                                  value={activeCue.height}
                                  onChange={(e) =>
                                    updateCue(activeCue.cueId, {
                                      height: Math.max(4, Number(e.target.value) || 16),
                                    })
                                  }
                                  className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                                />
                              </div>
                            </>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                          <div>
                            <label className="text-slate-400">Hitstop Freeze (s)</label>
                            <input
                              type="number"
                              step={0.01}
                              min={0}
                              max={0.5}
                              value={activeCue.hitstopSeconds ?? 0.05}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, {
                                  hitstopSeconds: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Hitstun (s)</label>
                            <input
                              type="number"
                              step={0.02}
                              min={0}
                              max={2.0}
                              value={activeCue.hitstunSeconds ?? 0.25}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, {
                                  hitstunSeconds: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Launch VZ (2.5D)</label>
                            <input
                              type="number"
                              step={20}
                              min={0}
                              max={800}
                              value={activeCue.launchVz ?? 0}
                              onChange={(e) =>
                                updateCue(activeCue.cueId, {
                                  launchVz: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                        </div>

                        <TargetFilterEditor
                          title="Cue Target Filter (No repeated hits per cue)"
                          value={activeCue.targetFilter}
                          onChange={(nextFilter) =>
                            updateCue(activeCue.cueId, { targetFilter: nextFilter })
                          }
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: Animation Layer Blending (Up to 8 Layers) */}
                {inspectorTab === 'layers' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium text-slate-200">
                          Animation Layer Blending (Max {MAX_ANIMATION_LAYERS} Layers)
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Stack Body, Upper, Lower, Weapon & Overlay clips with opacity, blend mode, speed & sync
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={layers.length >= MAX_ANIMATION_LAYERS}
                        onClick={handleAddLayer}
                        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-blue-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Layer
                      </button>
                    </div>

                    {layers.length === 0 ? (
                      <div className="rounded border border-slate-800 bg-[#131B2E] p-4 text-center text-[11px] text-slate-400">
                        Using single base animation track. Add layers to blend Body, Lower, Upper, Weapon, or Overlay passes.
                      </div>
                    ) : (
                      <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                        {layers.map((layer, idx) => (
                          <div
                            key={layer.id}
                            className="space-y-2 rounded border border-slate-800 bg-[#131B2E] p-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={layer.enabled}
                                  onChange={(e) =>
                                    updateLayer(layer.id, { enabled: e.target.checked })
                                  }
                                  className="accent-blue-500"
                                />
                                <span className="font-mono text-[10px] tabular-nums text-slate-500">
                                  L{idx + 1}
                                </span>
                                <input
                                  type="text"
                                  value={layer.name}
                                  onChange={(e) =>
                                    updateLayer(layer.id, { name: e.target.value })
                                  }
                                  className="w-32 rounded border border-slate-700 bg-[#0F172A] px-2 py-0.5 text-[11px] text-slate-100"
                                />
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveLayer(idx, -1)}
                                  className="rounded border border-slate-700 p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
                                  title="Move Up"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === layers.length - 1}
                                  onClick={() => moveLayer(idx, 1)}
                                  className="rounded border border-slate-700 p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
                                  title="Move Down"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    patchClip({
                                      layers: layers.filter((l) => l.id !== layer.id),
                                    })
                                  }
                                  className="rounded border border-slate-700 p-1 text-slate-400 hover:text-red-400"
                                  title="Remove Layer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              <div>
                                <label className="mb-0.5 block text-[10px] text-slate-400">
                                  Slot
                                </label>
                                <select
                                  value={layer.slot}
                                  onChange={(e) =>
                                    updateLayer(layer.id, {
                                      slot: e.target.value as AnimationLayerSlot,
                                    })
                                  }
                                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 text-[11px] text-slate-100"
                                >
                                  {ANIMATION_LAYER_SLOTS.map((slot) => (
                                    <option key={slot} value={slot}>
                                      {slot}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="mb-0.5 block text-[10px] text-slate-400">
                                  Source Clip
                                </label>
                                <select
                                  value={layer.clipId}
                                  onChange={(e) =>
                                    updateLayer(layer.id, { clipId: e.target.value })
                                  }
                                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 text-[11px] text-slate-100"
                                >
                                  {clips.map((c) => (
                                    <option key={c.clipId} value={c.clipId}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="mb-0.5 block text-[10px] text-slate-400">
                                  Blend Mode
                                </label>
                                <select
                                  value={layer.blendMode}
                                  onChange={(e) =>
                                    updateLayer(layer.id, {
                                      blendMode: e.target.value as AnimationLayerBlendMode,
                                    })
                                  }
                                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 text-[11px] text-slate-100"
                                >
                                  {ANIMATION_BLEND_MODES.map((bm) => (
                                    <option key={bm} value={bm}>
                                      {bm}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="mb-0.5 block text-[10px] text-slate-400">
                                  Timing
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLayer(layer.id, { syncWithMain: !layer.syncWithMain })
                                  }
                                  className={`w-full whitespace-nowrap rounded border px-2 py-1 text-[11px] font-medium ${
                                    layer.syncWithMain
                                      ? 'border-sky-600/60 bg-sky-600/20 text-sky-200'
                                      : 'border-amber-600/60 bg-amber-600/20 text-amber-200'
                                  }`}
                                >
                                  {layer.syncWithMain ? 'Sync with Main' : 'Independent'}
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
                              <div>
                                <div className="flex justify-between text-[10px] text-slate-400">
                                  <span>Opacity</span>
                                  <span className="font-mono tabular-nums">
                                    {Math.round(layer.opacity * 100)}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  value={layer.opacity}
                                  onChange={(e) =>
                                    updateLayer(layer.id, {
                                      opacity: Number(e.target.value),
                                    })
                                  }
                                  className="w-full accent-blue-500"
                                />
                              </div>

                              <div>
                                <div className="flex justify-between text-[10px] text-slate-400">
                                  <span>Speed</span>
                                  <span className="font-mono tabular-nums">
                                    {layer.playbackSpeed.toFixed(2)}x
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0.2}
                                  max={3}
                                  step={0.05}
                                  value={layer.playbackSpeed}
                                  onChange={(e) =>
                                    updateLayer(layer.id, {
                                      playbackSpeed: Number(e.target.value),
                                    })
                                  }
                                  className="w-full accent-blue-500"
                                />
                              </div>

                              <div className="flex items-end gap-2">
                                <div className="flex-1">
                                  <label className="mb-0.5 block text-[10px] text-slate-400">
                                    Tint
                                  </label>
                                  <input
                                    type="text"
                                    value={layer.tintColor ?? ''}
                                    placeholder="#ffffff"
                                    onChange={(e) =>
                                      updateLayer(layer.id, {
                                        tintColor: e.target.value || undefined,
                                      })
                                    }
                                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-0.5 font-mono text-[11px] text-slate-100"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: VFX Cues, Hue/Tint, Hide Target & RPG Maker MV Compatibility */}
                {inspectorTab === 'vfx' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5 rounded border border-slate-800 bg-[#131B2E] p-2.5 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          MV Position Anchor
                        </label>
                        <select
                          value={activeClip.mvPosition ?? 'Center'}
                          onChange={(e) =>
                            patchClip({ mvPosition: e.target.value as AnimationPosition })
                          }
                          className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-[11px] text-slate-100"
                        >
                          {MV_POSITIONS.map((pos) => (
                            <option key={pos} value={pos}>
                              {pos}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                          <span>Hue Rotate</span>
                          <span className="font-mono tabular-nums text-violet-300">
                            {activeClip.hue ?? 0}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={5}
                          value={activeClip.hue ?? 0}
                          onChange={(e) =>
                            patchClip({ hue: normalizeHueDegrees(Number(e.target.value)) })
                          }
                          className="w-full accent-violet-500"
                        />
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                          <span>Tint Overlay</span>
                          <span className="font-mono tabular-nums">
                            {Math.round((activeClip.tintIntensity ?? 0) * 100)}%
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={activeClip.tintColor || '#ffffff'}
                            onChange={(e) => patchClip({ tintColor: e.target.value })}
                            className="h-6 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
                          />
                          <input
                            type="range"
                            min={0}
                            max={0.85}
                            step={0.05}
                            value={activeClip.tintIntensity ?? 0}
                            onChange={(e) =>
                              patchClip({ tintIntensity: Number(e.target.value) })
                            }
                            className="flex-1 accent-violet-500"
                          />
                        </div>
                      </div>

                      <div className="flex items-center pt-3">
                        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-200">
                          <input
                            type="checkbox"
                            checked={Boolean(activeClip.hideTarget)}
                            onChange={(e) => patchClip({ hideTarget: e.target.checked })}
                            className="accent-violet-500"
                          />
                          Hide Target (MV Scope 3)
                        </label>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium text-slate-200">
                          VFX Timeline Cues (Sound · Particle · Flash · Shake · Hide Target)
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Reused automatically across Skills, Events, Combos & Enemy AI
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddVfxCue}
                        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-violet-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-violet-500"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add VFX Cue
                      </button>
                    </div>

                    {renderTimelineZoomControls()}

                    <div className="overflow-x-auto rounded border border-slate-800 bg-[#0B1120] p-2.5">
                      {vfxCues.length === 0 ? (
                        <div className="py-3 text-center text-[11px] text-slate-500">
                          No VFX cues configured. Click &quot;Add VFX Cue&quot; or import an RPG Maker MV Animation JSON.
                        </div>
                      ) : (
                        <div
                          className="space-y-1.5"
                          style={{ minWidth: `${timelineZoom * 100}%` }}
                        >
                          {renderPrecisionTimeRuler()}
                          {vfxCues.map((vc) => {
                            const leftPct = Math.max(
                              0,
                              Math.min(98, (vc.startTime / Math.max(0.05, clipDuration)) * 100)
                            );
                            const widthPct = Math.max(
                              2,
                              Math.min(
                                100 - leftPct,
                                (vc.duration / Math.max(0.05, clipDuration)) * 100
                              )
                            );
                            const selected = vc.cueId === activeVfxCue?.cueId;
                            return (
                              <div
                                key={vc.cueId}
                                onClick={() => {
                                  setSelectedVfxCueId(vc.cueId);
                                  setAnimElapsed(vc.startTime);
                                }}
                                className={`cursor-pointer rounded border p-1.5 transition-colors ${
                                  selected
                                    ? 'border-violet-500 bg-slate-900'
                                    : 'border-slate-800 bg-[#131B2E] hover:border-slate-700'
                                }`}
                              >
                                <div className="mb-1 flex items-center justify-between text-[11px]">
                                  <span className="font-medium text-slate-200">
                                    {vc.name} · {vc.hideTarget || vc.flashScope === 'HideTarget' ? 'HideTarget' : vc.flashScope}
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-400">
                                    {vc.startTime.toFixed(2)}s ({vc.duration.toFixed(2)}s)
                                    {vc.shakePower > 0 ? ` · Shake ${vc.shakePower}px` : ''}
                                  </span>
                                </div>
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVfxCueId(vc.cueId);
                                    handleScrubTimeline(e);
                                  }}
                                  className="relative h-3.5 w-full overflow-hidden rounded bg-slate-950"
                                >
                                  <div
                                    className="absolute top-0 bottom-0 rounded bg-violet-500/80"
                                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                  />
                                  <div
                                    className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-sky-300"
                                    style={{
                                      left: `${Math.min(100, (animElapsed / Math.max(0.05, clipDuration)) * 100)}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {activeVfxCue && (
                      <div className="space-y-2.5 rounded border border-slate-800 bg-[#131B2E] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={activeVfxCue.name}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, { name: e.target.value })
                              }
                              className="w-44 rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                            />
                            <button
                              type="button"
                              onClick={() => fireVfxCuePreview(activeVfxCue)}
                              className="flex items-center gap-1 whitespace-nowrap rounded border border-violet-500/50 bg-violet-600/25 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-600/40"
                            >
                              <Sparkles className="h-3 w-3" />
                              Preview Cue
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = vfxCues.filter((v) => v.cueId !== activeVfxCue.cueId);
                              patchClip({ vfxCues: next });
                              setSelectedVfxCueId(next[0]?.cueId ?? '');
                            }}
                            className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-red-400 hover:border-red-700"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
                          <div>
                            <label className="text-slate-400">Start (s)</label>
                            <input
                              type="number"
                              step={0.02}
                              min={0}
                              value={activeVfxCue.startTime}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, {
                                  startTime: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Duration (s)</label>
                            <input
                              type="number"
                              step={0.02}
                              min={0.04}
                              value={activeVfxCue.duration}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, {
                                  duration: Math.max(0.04, Number(e.target.value) || 0.12),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Flash Scope</label>
                            <select
                              value={activeVfxCue.flashScope}
                              onChange={(e) => {
                                const sc = e.target.value as VfxFlashScope;
                                updateVfxCue(activeVfxCue.cueId, {
                                  flashScope: sc,
                                  hideTarget: sc === 'HideTarget' ? true : activeVfxCue.hideTarget,
                                });
                              }}
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                            >
                              {VFX_FLASH_SCOPES.map((sc) => (
                                <option key={sc} value={sc}>
                                  {sc}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-slate-400">Flash Color & Alpha</label>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <input
                                type="color"
                                value={activeVfxCue.flashColor || '#ffffff'}
                                onChange={(e) =>
                                  updateVfxCue(activeVfxCue.cueId, { flashColor: e.target.value })
                                }
                                className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-transparent"
                              />
                              <input
                                type="number"
                                min={0}
                                max={1}
                                step={0.05}
                                value={activeVfxCue.flashIntensity}
                                onChange={(e) =>
                                  updateVfxCue(activeVfxCue.cueId, {
                                    flashIntensity: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 tabular-nums text-slate-100"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
                          <div>
                            <label className="text-slate-400">Shake Power</label>
                            <input
                              type="number"
                              min={0}
                              max={24}
                              step={1}
                              value={activeVfxCue.shakePower}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, {
                                  shakePower: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">Shake Dur (s)</label>
                            <input
                              type="number"
                              min={0}
                              step={0.02}
                              value={activeVfxCue.shakeDuration}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, {
                                  shakeDuration: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 tabular-nums text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="text-slate-400">SFX Audio</label>
                            <select
                              value={activeVfxCue.sfxPath ?? ''}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, {
                                  sfxPath: e.target.value || undefined,
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 text-slate-100"
                            >
                              {SFX_CHOICES.map((p) => (
                                <option key={p || 'none'} value={p}>
                                  {p ? p.split('/').pop() : '(None)'}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-slate-400">
                              Pitch ({Math.round((activeVfxCue.sfxPitch ?? 1) * 100)}%)
                            </label>
                            <input
                              type="range"
                              min={0.5}
                              max={1.8}
                              step={0.05}
                              value={activeVfxCue.sfxPitch ?? 1.0}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, {
                                  sfxPitch: Number(e.target.value),
                                })
                              }
                              className="mt-2 w-full accent-emerald-500"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <div>
                            <label className="text-[11px] text-slate-400">Particle Preset</label>
                            <select
                              value={activeVfxCue.particlePresetId ?? ''}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, {
                                  particlePresetId: e.target.value || undefined,
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-[11px] text-slate-100"
                            >
                              <option value="">(None)</option>
                              {particlePresets.map((ps) => (
                                <option key={ps.id} value={ps.id}>
                                  {ps.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-400">Cue Hue Override</label>
                            <input
                              type="number"
                              min={-180}
                              max={180}
                              placeholder="Clip default"
                              value={activeVfxCue.hue ?? ''}
                              onChange={(e) =>
                                updateVfxCue(activeVfxCue.cueId, {
                                  hue:
                                    e.target.value === ''
                                      ? undefined
                                      : normalizeHueDegrees(Number(e.target.value)),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-[11px] text-slate-100"
                            />
                          </div>
                          <div className="flex items-end pb-1">
                            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-200">
                              <input
                                type="checkbox"
                                checked={
                                  Boolean(activeVfxCue.hideTarget) ||
                                  activeVfxCue.flashScope === 'HideTarget'
                                }
                                onChange={(e) =>
                                  updateVfxCue(activeVfxCue.cueId, {
                                    hideTarget: e.target.checked,
                                    flashScope: e.target.checked
                                      ? 'HideTarget'
                                      : activeVfxCue.flashScope === 'HideTarget'
                                        ? 'None'
                                        : activeVfxCue.flashScope,
                                  })
                                }
                                className="accent-violet-500"
                              />
                              Hide Target during Cue
                            </label>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Frame-by-Frame Timeline Strip */}
            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0F172A] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-200">
                  Animation Timeline Strip (Frames {startFrame}..{endFrame})
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  ATK = Hitbox · DEF = Hurtbox · SFX = Audio · VFX = Particle
                </span>
              </div>
              {renderTimelineZoomControls()}
              <div className="overflow-x-auto pb-1">
                <div
                  className="space-y-1.5"
                  style={{ minWidth: `${timelineZoom * 100}%` }}
                >
                  {renderPrecisionTimeRuler()}
                  <div className="flex gap-2">
                    {frameIndices.map((f, idx) => {
                      const evt = activeClip.frameEvents?.find((fe) => fe.frameIndex === f);
                      const selected = f === currentFrame;
                      const frameStartSec = (idx / fps).toFixed(2);
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => {
                            setCurrentFrame(f);
                            setAnimElapsed((f - startFrame) / fps);
                            setIsPlaying(false);
                          }}
                          style={{ minWidth: `${Math.round(82 * Math.min(3.5, timelineZoom))}px` }}
                          className={`flex flex-1 flex-col items-start rounded border px-2.5 py-2 text-left transition-colors ${
                            selected
                              ? 'border-blue-500 bg-blue-600/20 text-white'
                              : 'border-slate-800 bg-[#131B2E] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span className="font-mono text-[11px] font-semibold tabular-nums">
                              Frame {f}
                            </span>
                            <span className="font-mono text-[9px] tabular-nums text-slate-400">
                              {frameStartSec}s
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1 font-mono text-[9px]">
                            {evt?.hitbox && (
                              <span className="rounded bg-rose-500/25 px-1 text-rose-300">ATK</span>
                            )}
                            {evt?.hurtbox && (
                              <span className="rounded bg-sky-500/25 px-1 text-sky-300">DEF</span>
                            )}
                            {evt?.sfxPath && (
                              <span className="rounded bg-emerald-500/25 px-1 text-emerald-300">
                                SFX
                              </span>
                            )}
                            {evt?.particlePresetId && (
                              <span className="rounded bg-amber-500/25 px-1 text-amber-300">
                                VFX
                              </span>
                            )}
                            {!evt?.hitbox && !evt?.hurtbox && !evt?.sfxPath && !evt?.particlePresetId && (
                              <span className="text-slate-600">—</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RPG Maker MV Animations.json Import / Export Modal */}
      {mvModalOpen && activeClip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="flex w-full max-w-2xl flex-col gap-3 rounded-xl border border-slate-700 bg-[#0F172A] p-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                  <FileCode2 className="h-4 w-4 text-amber-400" />
                  RPG Maker MV Animations.json Compatibility
                </h3>
                <p className="text-[11px] text-slate-400">
                  Import/Export Position (Head/Center/Feet/Screen), Hue, FlashScope, HideTarget & SE Timings
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMvModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMvJsonInput(SAMPLE_MV_ANIMATION_JSON);
                  setMvStatus('Loaded sample MV Animation JSON.');
                }}
                className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
              >
                Load Sample MV JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  const exported = JSON.stringify(
                    exportClipToRpgMakerMv(activeClip, 1),
                    null,
                    2
                  );
                  setMvJsonInput(exported);
                  setMvStatus(`Exported "${activeClip.name}" to RPG Maker MV JSON.`);
                }}
                className="flex items-center gap-1 rounded border border-sky-600/50 bg-sky-600/20 px-2.5 py-1 text-[11px] text-sky-200 hover:bg-sky-600/35"
              >
                <Copy className="h-3 w-3" />
                Export Current Clip → MV JSON
              </button>
            </div>

            <textarea
              rows={12}
              value={mvJsonInput}
              onChange={(e) => setMvJsonInput(e.target.value)}
              className="w-full rounded border border-slate-700 bg-[#080D1A] p-2.5 font-mono text-[11px] text-slate-200"
            />

            {mvStatus && (
              <div className="rounded border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 font-mono text-[11px] text-amber-300">
                {mvStatus}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    const imported = parseRpgMakerMvAnimations(mvJsonInput, sprite.id);
                    const first = imported[0];
                    patchClip({
                      mvPosition: first.mvPosition,
                      hue: first.hue,
                      hideTarget: first.hideTarget,
                      vfxCues: first.vfxCues,
                    });
                    setMvStatus(
                      `Applied MV timings & hue (${first.vfxCues?.length ?? 0} cues) into "${activeClip.name}".`
                    );
                    setInspectorTab('vfx');
                  } catch (err) {
                    setMvStatus((err as Error).message);
                  }
                }}
                className="rounded border border-violet-500/60 bg-violet-600/25 px-3 py-1.5 text-[11px] font-medium text-violet-100 hover:bg-violet-600/40"
              >
                Merge into Current Clip
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    const imported = parseRpgMakerMvAnimations(mvJsonInput, sprite.id);
                    const nextClips = [...clips, ...imported];
                    onChangeClips(nextClips);
                    setSelectedClipId(imported[0].clipId);
                    setMvStatus(`Imported ${imported.length} new MV animation clip(s).`);
                    setInspectorTab('vfx');
                    setMvModalOpen(false);
                  } catch (err) {
                    setMvStatus((err as Error).message);
                  }
                }}
                className="rounded bg-emerald-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-500"
              >
                Import as New Clip(s)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
